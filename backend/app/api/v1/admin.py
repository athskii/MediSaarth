import io
import csv
import json
from datetime import datetime, date, timedelta, timezone
from typing import List, Optional, Any
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, status
from fastapi.responses import StreamingResponse
from sqlalchemy import func, or_, and_, desc, asc
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User, DoctorProfile, UserRole, DoctorVerificationStatus
from app.models.medicine import Medicine, MedicineBatch, MedicineAuditLog
from app.models.order import Order, OrderItem, OrderStatus, PaymentStatus, PaymentMethod
from app.schemas.auth import DoctorPendingItem, DoctorVerifyRequest, DoctorProfileResponse
from app.schemas.order import (
    OrderResponse,
    OrderListResponse,
    OrderStatusUpdate,
    OrderCreateRequest
)
from app.schemas.admin import (
    MedicineOverviewStats,
    AdminMedicineItem,
    AdminMedicineListResponse,
    AdminMedicineDetail,
    AdminMedicineCreate,
    AdminMedicineUpdate,
    AdminBatchItem,
    BatchCreateRequest,
    BatchUpdateRequest,
    MedicineAuditLogItem,
    CSVImportSummary
)
from app.services.auth_service import require_roles
from app.services.search_service import get_generic_alternatives

router = APIRouter(prefix="/admin", tags=["Administration & Medicine Management"])


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def record_audit(
    db: Session,
    admin_user: User,
    action: str,
    medicine_id: Optional[str] = None,
    medicine_name: Optional[str] = None,
    details: Optional[Any] = None
) -> MedicineAuditLog:
    """Helper to record an immutable administrative audit event."""
    details_str = json.dumps(details) if isinstance(details, (dict, list)) else (str(details) if details else None)
    log_entry = MedicineAuditLog(
        medicine_id=medicine_id,
        medicine_name=medicine_name,
        action=action,
        user_id=admin_user.id,
        user_email=admin_user.email,
        user_name=admin_user.full_name,
        details=details_str,
        created_at=utc_now()
    )
    db.add(log_entry)
    return log_entry


def build_batch_item(batch: MedicineBatch, today: date) -> AdminBatchItem:
    """Convert DB batch model to AdminBatchItem with calculated flags."""
    days_left = (batch.expiry_date - today).days
    is_exp = batch.expiry_date < today
    is_low = (batch.stock_quantity or 0) <= (batch.reorder_level or 20)
    is_near = (not is_exp) and (days_left <= 60)

    return AdminBatchItem(
        id=batch.id,
        medicine_id=batch.medicine_id,
        batch_number=batch.batch_number,
        gtin=batch.gtin,
        expiry_date=batch.expiry_date,
        manufacturing_date=batch.manufacturing_date,
        stock_quantity=batch.stock_quantity or 0,
        supplier=batch.supplier or "Direct Manufacturer",
        reorder_level=batch.reorder_level or 20,
        is_recalled=batch.is_recalled,
        recall_reason=batch.recall_reason,
        is_expired=is_exp,
        is_low_stock=is_low,
        is_nearing_expiry=is_near,
        days_until_expiry=days_left,
        created_at=batch.created_at
    )


def build_medicine_item(med: Medicine, today: date) -> AdminMedicineItem:
    """Calculate aggregated stock and batch flags for a medicine record."""
    total_stock = 0
    batch_count = 0
    has_low = False
    has_exp = False
    has_recall = False

    for b in med.batches:
        batch_count += 1
        qty = b.stock_quantity or 0
        total_stock += qty
        if qty <= (b.reorder_level or 20):
            has_low = True
        if b.expiry_date < today:
            has_exp = True
        if b.is_recalled:
            has_recall = True

    # If product has 0 batches, consider stock 0 and low stock
    if batch_count == 0:
        has_low = True

    return AdminMedicineItem(
        id=med.id,
        brand_name=med.brand_name,
        generic_name=med.generic_name,
        composition=med.composition,
        normalized_salt=med.normalized_salt,
        dosage_form=med.dosage_form,
        strength=med.strength,
        manufacturer=med.manufacturer,
        mrp=med.mrp,
        pack_size=med.pack_size,
        unit_price=med.unit_price,
        prescription_required=med.prescription_required,
        schedule_category=med.schedule_category,
        gtin=med.gtin,
        barcode=med.barcode,
        uses=med.uses,
        side_effects=med.side_effects,
        contraindications=med.contraindications,
        storage_instructions=med.storage_instructions,
        verification_status=med.verification_status or "VERIFIED",
        is_active=med.is_active,
        created_at=med.created_at,
        updated_at=getattr(med, "updated_at", med.created_at),
        total_stock=total_stock,
        batch_count=batch_count,
        has_low_stock=has_low,
        has_expired_batch=has_exp,
        has_recalled_batch=has_recall,
        alternatives_count=0
    )


# ============================================================================
# 1. MEDICINE OVERVIEW & METRICS (REAL DATABASE AGGREGATIONS)
# ============================================================================

@router.get("/medicines/overview", response_model=MedicineOverviewStats)
def get_medicine_overview(
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_roles([UserRole.ADMIN]))
):
    """Admin-only: Aggregate real-time inventory statistics from database."""
    today = date.today()
    sixty_days = today + timedelta(days=60)

    total_meds = db.query(Medicine).count()
    available_meds = db.query(Medicine).filter(Medicine.is_active == True).count()
    unavailable_meds = db.query(Medicine).filter(Medicine.is_active == False).count()

    total_batches = db.query(MedicineBatch).count()
    total_stock = db.query(func.coalesce(func.sum(MedicineBatch.stock_quantity), 0)).scalar()

    # Expired batches (expiry_date < today)
    expired_batches = (
        db.query(MedicineBatch)
        .filter(MedicineBatch.expiry_date < today)
        .count()
    )

    # Nearing expiry batches (today <= expiry_date <= today + 60 days)
    nearing_expiry_batches = (
        db.query(MedicineBatch)
        .filter(
            MedicineBatch.expiry_date >= today,
            MedicineBatch.expiry_date <= sixty_days
        )
        .count()
    )

    # Low stock medicines: medicines with total stock <= 20 OR any batch <= reorder_level
    # Query distinct medicines that have low stock batches or zero stock
    low_stock_batch_med_ids = [
        row[0] for row in db.query(MedicineBatch.medicine_id)
        .filter(MedicineBatch.stock_quantity <= MedicineBatch.reorder_level)
        .distinct()
        .all()
    ]

    # Also count medicines that have 0 batches
    med_ids_with_batches = [
        row[0] for row in db.query(MedicineBatch.medicine_id).distinct().all()
    ]
    meds_without_batches = (
        db.query(Medicine.id)
        .filter(~Medicine.id.in_(med_ids_with_batches))
        .all()
    )
    for m in meds_without_batches:
        if m[0] not in low_stock_batch_med_ids:
            low_stock_batch_med_ids.append(m[0])

    return MedicineOverviewStats(
        total_medicines=total_meds,
        available_products=available_meds,
        unavailable_products=unavailable_meds,
        low_stock_products=len(low_stock_batch_med_ids),
        expired_batches=expired_batches,
        nearing_expiry_batches=nearing_expiry_batches,
        total_batches=total_batches,
        total_stock_units=int(total_stock or 0)
    )


# ============================================================================
# 2. MEDICINES LIST, SEARCH, FILTER & SORT
# ============================================================================

@router.get("/medicines", response_model=AdminMedicineListResponse)
def list_admin_medicines(
    q: Optional[str] = Query(None, description="Search brand name, generic name, composition, or manufacturer"),
    dosage_form: Optional[str] = Query(None, description="Filter by dosage form"),
    status: Optional[str] = Query("all", description="all, active, archived"),
    verification_status: Optional[str] = Query("all", description="all, VERIFIED, PENDING_VERIFICATION, REJECTED"),
    stock_status: Optional[str] = Query("all", description="all, low_stock, out_of_stock, expired"),
    sort_by: str = Query("brand_name", description="brand_name, unit_price, mrp, manufacturer, created_at, stock"),
    sort_dir: str = Query("asc", description="asc, desc"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_roles([UserRole.ADMIN]))
):
    """Admin-only: Retrieve searchable, filterable, sortable list of medicines."""
    today = date.today()
    query = db.query(Medicine)

    # 1. Text Search
    if q and q.strip():
        term = f"%{q.strip().lower()}%"
        query = query.filter(
            or_(
                func.lower(Medicine.brand_name).like(term),
                func.lower(Medicine.generic_name).like(term),
                func.lower(Medicine.composition).like(term),
                func.lower(Medicine.normalized_salt).like(term),
                func.lower(Medicine.manufacturer).like(term),
                func.lower(Medicine.gtin).like(term),
            )
        )

    # 2. Dosage Form Filter
    if dosage_form and dosage_form.strip() and dosage_form.lower() != "all":
        query = query.filter(func.lower(Medicine.dosage_form) == dosage_form.strip().lower())

    # 3. Active / Archived Status
    if status == "active":
        query = query.filter(Medicine.is_active == True)
    elif status == "archived":
        query = query.filter(Medicine.is_active == False)

    # 4. Verification Status Filter
    if verification_status and verification_status != "all":
        query = query.filter(Medicine.verification_status == verification_status)

    # Apply base ordering (except stock which is aggregated)
    order_col = getattr(Medicine, sort_by, Medicine.brand_name)
    if sort_by != "stock":
        query = query.order_by(desc(order_col) if sort_dir.lower() == "desc" else asc(order_col))

    all_matches = query.all()

    # Build medicine items with inventory aggregation
    items: List[AdminMedicineItem] = []
    for m in all_matches:
        item = build_medicine_item(m, today)

        # Stock status filter
        if stock_status == "low_stock" and not item.has_low_stock:
            continue
        elif stock_status == "out_of_stock" and item.total_stock > 0:
            continue
        elif stock_status == "expired" and not item.has_expired_batch:
            continue

        items.append(item)

    # If sorting by stock
    if sort_by == "stock":
        items.sort(key=lambda x: x.total_stock, reverse=(sort_dir.lower() == "desc"))

    # Pagination
    total_count = len(items)
    start_idx = (page - 1) * page_size
    paged_items = items[start_idx : start_idx + page_size]
    total_pages = max(1, (total_count + page_size - 1) // page_size)

    return AdminMedicineListResponse(
        items=paged_items,
        total=total_count,
        page=page,
        page_size=page_size,
        total_pages=total_pages
    )


# ============================================================================
# AUDIT LOGS, CSV IMPORT & EXPORT (Declared before {medicine_id} parameter)
# ============================================================================

@router.get("/medicines/audit-logs", response_model=List[MedicineAuditLogItem])
def get_medicine_audit_logs(
    medicine_id: Optional[str] = Query(None),
    action: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_roles([UserRole.ADMIN]))
):
    """Admin-only: Retrieve immutable audit trails of medicine creations and edits."""
    query = db.query(MedicineAuditLog)
    if medicine_id:
        query = query.filter(MedicineAuditLog.medicine_id == medicine_id)
    if action:
        query = query.filter(MedicineAuditLog.action == action.upper())

    logs = query.order_by(MedicineAuditLog.created_at.desc()).limit(limit).all()
    return [
        MedicineAuditLogItem(
            id=l.id,
            medicine_id=l.medicine_id,
            medicine_name=l.medicine_name,
            action=l.action,
            user_id=l.user_id,
            user_email=l.user_email,
            user_name=l.user_name,
            details=l.details,
            created_at=l.created_at
        )
        for l in logs
    ]


@router.get("/medicines/export/csv")
def export_medicines_csv(
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_roles([UserRole.ADMIN]))
):
    """Admin-only: Download full medicine catalog & stock records as CSV."""
    medicines = db.query(Medicine).order_by(Medicine.brand_name.asc()).all()

    output = io.StringIO()
    writer = csv.writer(output)

    # Headers
    headers = [
        "id", "brand_name", "generic_name", "composition", "normalized_salt",
        "dosage_form", "strength", "manufacturer", "mrp", "unit_price", "pack_size",
        "prescription_required", "schedule_category", "verification_status", "is_active",
        "total_stock", "batch_count", "gtin", "barcode", "storage_instructions"
    ]
    writer.writerow(headers)

    for med in medicines:
        total_stock = sum((b.stock_quantity or 0) for b in med.batches)
        writer.writerow([
            med.id,
            med.brand_name,
            med.generic_name,
            med.composition,
            med.normalized_salt,
            med.dosage_form,
            med.strength,
            med.manufacturer,
            med.mrp,
            med.unit_price,
            med.pack_size,
            "TRUE" if med.prescription_required else "FALSE",
            med.schedule_category,
            med.verification_status or "VERIFIED",
            "TRUE" if med.is_active else "FALSE",
            total_stock,
            len(med.batches),
            med.gtin or "",
            med.barcode or "",
            med.storage_instructions or ""
        ])

    output.seek(0)
    filename = f"medisaarth_medicines_{date.today().isoformat()}.csv"
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


@router.post("/medicines/import/csv", response_model=CSVImportSummary)
async def import_medicines_csv(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_roles([UserRole.ADMIN]))
):
    """Admin-only: Upload CSV file to bulk import or update medicine formulations."""
    if not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only .csv files are supported.")

    content = await file.read()
    try:
        text_content = content.decode("utf-8-sig")
    except UnicodeDecodeError:
        text_content = content.decode("latin-1")

    reader = csv.DictReader(io.StringIO(text_content))
    if not reader.fieldnames:
        raise HTTPException(status_code=400, detail="Empty or invalid CSV file.")

    required_fields = {"brand_name", "generic_name", "composition", "unit_price"}
    missing = required_fields - {f.strip().lower() for f in reader.fieldnames}
    if missing:
        raise HTTPException(
            status_code=400,
            detail=f"CSV missing mandatory columns: {', '.join(missing)}"
        )

    created_count = 0
    updated_count = 0
    skipped_count = 0
    errors: List[str] = []
    row_num = 1

    for row in reader:
        row_num += 1
        clean_row = {k.strip().lower(): (v.strip() if v else "") for k, v in row.items()}
        brand = clean_row.get("brand_name")
        if not brand:
            skipped_count += 1
            continue

        try:
            mrp = float(clean_row.get("mrp") or clean_row.get("unit_price") or 10.0)
            unit_price = float(clean_row.get("unit_price") or mrp)
            salt = clean_row.get("normalized_salt") or clean_row.get("generic_name", "").lower()
            form = clean_row.get("dosage_form") or "Tablet"
            strength = clean_row.get("strength") or "Standard"
            mfr = clean_row.get("manufacturer") or "Generic Pharmaceuticals"
            pack = clean_row.get("pack_size") or "10 Tablets"
            rx_req = clean_row.get("prescription_required", "true").lower() in ("true", "1", "yes")

            # Check if medicine exists by ID or (brand_name + strength)
            med_id = clean_row.get("id")
            existing = None
            if med_id:
                existing = db.query(Medicine).filter(Medicine.id == med_id).first()
            if not existing:
                existing = db.query(Medicine).filter(
                    func.lower(Medicine.brand_name) == brand.lower(),
                    func.lower(Medicine.strength) == strength.lower()
                ).first()

            if existing:
                existing.generic_name = clean_row.get("generic_name") or existing.generic_name
                existing.composition = clean_row.get("composition") or existing.composition
                existing.normalized_salt = salt.lower().strip()
                existing.dosage_form = form
                existing.manufacturer = mfr
                existing.mrp = mrp
                existing.unit_price = unit_price
                existing.pack_size = pack
                existing.prescription_required = rx_req
                if "verification_status" in clean_row and clean_row["verification_status"]:
                    existing.verification_status = clean_row["verification_status"].upper()
                existing.updated_at = utc_now()
                updated_count += 1
            else:
                new_med = Medicine(
                    brand_name=brand,
                    generic_name=clean_row.get("generic_name", brand),
                    composition=clean_row.get("composition", brand),
                    normalized_salt=salt.lower().strip(),
                    dosage_form=form,
                    strength=strength,
                    manufacturer=mfr,
                    mrp=mrp,
                    pack_size=pack,
                    unit_price=unit_price,
                    prescription_required=rx_req,
                    schedule_category=clean_row.get("schedule_category", "Schedule H"),
                    gtin=clean_row.get("gtin") or None,
                    barcode=clean_row.get("barcode") or None,
                    uses=clean_row.get("uses", "Common therapeutic indication"),
                    side_effects=clean_row.get("side_effects", "Nausea, headache, mild dizziness"),
                    contraindications=clean_row.get("contraindications", "Hypersensitivity to active molecule"),
                    storage_instructions=clean_row.get("storage_instructions", "Store below 25°C in a dry place"),
                    verification_status=clean_row.get("verification_status", "VERIFIED").upper(),
                    is_active=True,
                    created_at=utc_now(),
                    updated_at=utc_now()
                )
                db.add(new_med)
                created_count += 1

        except Exception as e:
            errors.append(f"Row {row_num} ('{brand}'): {str(e)}")

    db.commit()

    record_audit(
        db=db,
        admin_user=admin_user,
        action="CSV_IMPORT",
        details={
            "filename": file.filename,
            "created": created_count,
            "updated": updated_count,
            "errors_count": len(errors)
        }
    )
    db.commit()

    return CSVImportSummary(
        total_rows=row_num - 1,
        created_count=created_count,
        updated_count=updated_count,
        skipped_count=skipped_count,
        errors=errors[:10]
    )


# ============================================================================
# 3. GET MEDICINE DETAILS (COMPLETE WITH BATCHES & GENERIC ALTERNATIVES)
# ============================================================================

@router.get("/medicines/{medicine_id}", response_model=AdminMedicineDetail)
def get_admin_medicine_detail(
    medicine_id: str,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_roles([UserRole.ADMIN]))
):
    """Admin-only: Retrieve comprehensive medicine record, batches, generic alternatives, and audit log."""
    medicine = db.query(Medicine).filter(Medicine.id == medicine_id).first()
    if not medicine:
        raise HTTPException(status_code=404, detail="Medicine not found.")

    today = date.today()
    med_item = build_medicine_item(medicine, today)

    # Build batch items
    batches = [build_batch_item(b, today) for b in medicine.batches]

    # Fetch bioequivalent alternatives
    alternatives = []
    try:
        alt_response = get_generic_alternatives(db=db, medicine_id=medicine_id)
        alternatives = alt_response.alternatives
        med_item.alternatives_count = len(alternatives)
    except Exception:
        pass

    # Fetch recent audit logs
    audit_logs_db = (
        db.query(MedicineAuditLog)
        .filter(MedicineAuditLog.medicine_id == medicine_id)
        .order_by(MedicineAuditLog.created_at.desc())
        .limit(20)
        .all()
    )
    audit_logs = [
        MedicineAuditLogItem(
            id=log.id,
            medicine_id=log.medicine_id,
            medicine_name=log.medicine_name,
            action=log.action,
            user_id=log.user_id,
            user_email=log.user_email,
            user_name=log.user_name,
            details=log.details,
            created_at=log.created_at
        )
        for log in audit_logs_db
    ]

    return AdminMedicineDetail(
        medicine=med_item,
        batches=batches,
        generic_alternatives=alternatives,
        recent_audit_logs=audit_logs
    )


# ============================================================================
# 4. CREATE MEDICINE & OPTIONAL INITIAL BATCH
# ============================================================================

@router.post("/medicines", response_model=AdminMedicineDetail, status_code=status.HTTP_201_CREATED)
def create_admin_medicine(
    med_in: AdminMedicineCreate,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_roles([UserRole.ADMIN]))
):
    """Admin-only: Add a new pharmaceutical formulation and register initial inventory."""
    # Check if duplicate GTIN exists
    if med_in.gtin:
        existing_gtin = db.query(Medicine).filter(Medicine.gtin == med_in.gtin.strip()).first()
        if existing_gtin:
            raise HTTPException(status_code=400, detail=f"A medicine with GTIN '{med_in.gtin}' already exists.")

    new_med = Medicine(
        brand_name=med_in.brand_name.strip(),
        generic_name=med_in.generic_name.strip(),
        composition=med_in.composition.strip(),
        normalized_salt=med_in.normalized_salt.lower().strip(),
        dosage_form=med_in.dosage_form.strip(),
        strength=med_in.strength.strip(),
        manufacturer=med_in.manufacturer.strip(),
        mrp=float(med_in.mrp),
        pack_size=med_in.pack_size.strip(),
        unit_price=float(med_in.unit_price),
        prescription_required=med_in.prescription_required,
        schedule_category=med_in.schedule_category,
        gtin=med_in.gtin.strip() if med_in.gtin else None,
        barcode=med_in.barcode.strip() if med_in.barcode else None,
        uses=med_in.uses.strip(),
        side_effects=med_in.side_effects.strip(),
        contraindications=med_in.contraindications.strip(),
        storage_instructions=med_in.storage_instructions.strip(),
        verification_status=med_in.verification_status or "VERIFIED",
        is_active=med_in.is_active,
        created_at=utc_now(),
        updated_at=utc_now()
    )
    db.add(new_med)
    db.flush()

    # Optional initial batch creation
    if med_in.initial_batch_number and med_in.initial_batch_number.strip():
        exp_date = med_in.initial_expiry_date or (date.today() + timedelta(days=540))
        batch = MedicineBatch(
            medicine_id=new_med.id,
            batch_number=med_in.initial_batch_number.strip(),
            gtin=new_med.gtin or f"8901{new_med.id[-9:]}",
            expiry_date=exp_date,
            manufacturing_date=date.today() - timedelta(days=30),
            stock_quantity=med_in.initial_stock_quantity or 100,
            supplier=med_in.initial_supplier or new_med.manufacturer,
            reorder_level=20,
            is_recalled=False,
            created_at=utc_now()
        )
        db.add(batch)

    # Record Audit
    record_audit(
        db=db,
        admin_user=admin_user,
        action="CREATE",
        medicine_id=new_med.id,
        medicine_name=new_med.brand_name,
        details={
            "brand_name": new_med.brand_name,
            "unit_price": new_med.unit_price,
            "manufacturer": new_med.manufacturer,
            "initial_batch": med_in.initial_batch_number
        }
    )

    db.commit()
    db.refresh(new_med)
    return get_admin_medicine_detail(new_med.id, db, admin_user)


# ============================================================================
# 5. UPDATE MEDICINE RECORD
# ============================================================================

@router.put("/medicines/{medicine_id}", response_model=AdminMedicineDetail)
def update_admin_medicine(
    medicine_id: str,
    med_in: AdminMedicineUpdate,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_roles([UserRole.ADMIN]))
):
    """Admin-only: Modify medicine formulation details and maintain audit trail."""
    medicine = db.query(Medicine).filter(Medicine.id == medicine_id).first()
    if not medicine:
        raise HTTPException(status_code=404, detail="Medicine not found.")

    update_dict = med_in.model_dump(exclude_unset=True)
    changed_fields = {}

    for field, new_val in update_dict.items():
        if new_val is not None:
            old_val = getattr(medicine, field, None)
            if field == "normalized_salt" and isinstance(new_val, str):
                new_val = new_val.lower().strip()
            elif isinstance(new_val, str):
                new_val = new_val.strip()

            if old_val != new_val:
                changed_fields[field] = {"old": str(old_val), "new": str(new_val)}
                setattr(medicine, field, new_val)

    if changed_fields:
        medicine.updated_at = utc_now()
        record_audit(
            db=db,
            admin_user=admin_user,
            action="UPDATE",
            medicine_id=medicine.id,
            medicine_name=medicine.brand_name,
            details=changed_fields
        )

    db.commit()
    db.refresh(medicine)
    return get_admin_medicine_detail(medicine.id, db, admin_user)


# ============================================================================
# 6. ARCHIVE / RESTORE & STATUS MANAGEMENT
# ============================================================================

@router.patch("/medicines/{medicine_id}/archive", response_model=AdminMedicineItem)
def toggle_archive_medicine(
    medicine_id: str,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_roles([UserRole.ADMIN]))
):
    """Admin-only: Toggle availability/archive status of medicine."""
    medicine = db.query(Medicine).filter(Medicine.id == medicine_id).first()
    if not medicine:
        raise HTTPException(status_code=404, detail="Medicine not found.")

    new_status = not medicine.is_active
    medicine.is_active = new_status
    medicine.updated_at = utc_now()

    action = "RESTORE" if new_status else "ARCHIVE"
    record_audit(
        db=db,
        admin_user=admin_user,
        action=action,
        medicine_id=medicine.id,
        medicine_name=medicine.brand_name,
        details={"is_active": new_status}
    )

    db.commit()
    db.refresh(medicine)
    return build_medicine_item(medicine, date.today())


@router.patch("/medicines/{medicine_id}/verification", response_model=AdminMedicineItem)
def update_medicine_verification(
    medicine_id: str,
    status: str = Query(..., description="VERIFIED, PENDING_VERIFICATION, REJECTED"),
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_roles([UserRole.ADMIN]))
):
    """Admin-only: Update regulatory verification status of medicine."""
    medicine = db.query(Medicine).filter(Medicine.id == medicine_id).first()
    if not medicine:
        raise HTTPException(status_code=404, detail="Medicine not found.")

    old_status = medicine.verification_status
    medicine.verification_status = status.upper().strip()
    medicine.updated_at = utc_now()

    record_audit(
        db=db,
        admin_user=admin_user,
        action="VERIFICATION_STATUS_CHANGE",
        medicine_id=medicine.id,
        medicine_name=medicine.brand_name,
        details={"old_status": old_status, "new_status": medicine.verification_status}
    )

    db.commit()
    db.refresh(medicine)
    return build_medicine_item(medicine, date.today())


@router.delete("/medicines/{medicine_id}")
def delete_or_archive_medicine(
    medicine_id: str,
    hard: bool = Query(False, description="Permanent deletion if true"),
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_roles([UserRole.ADMIN]))
):
    """Admin-only: Archive or permanently delete a medicine record."""
    medicine = db.query(Medicine).filter(Medicine.id == medicine_id).first()
    if not medicine:
        raise HTTPException(status_code=404, detail="Medicine not found.")

    med_name = medicine.brand_name
    if hard:
        record_audit(
            db=db,
            admin_user=admin_user,
            action="HARD_DELETE",
            medicine_id=medicine_id,
            medicine_name=med_name,
            details="Permanent database deletion"
        )
        db.delete(medicine)
        db.commit()
        return {"message": f"Medicine '{med_name}' permanently deleted.", "id": medicine_id}
    else:
        medicine.is_active = False
        medicine.updated_at = utc_now()
        record_audit(
            db=db,
            admin_user=admin_user,
            action="ARCHIVE",
            medicine_id=medicine_id,
            medicine_name=med_name,
            details="Soft deleted / archived"
        )
        db.commit()
        return {"message": f"Medicine '{med_name}' archived.", "id": medicine_id}


# ============================================================================
# 7. INVENTORY MANAGEMENT & BATCH CRUD
# ============================================================================

@router.get("/batches", response_model=List[AdminBatchItem])
def list_inventory_batches(
    medicine_id: Optional[str] = Query(None),
    low_stock_only: bool = Query(False),
    expired_only: bool = Query(False),
    nearing_expiry_only: bool = Query(False),
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_roles([UserRole.ADMIN]))
):
    """Admin-only: Global inventory batch view with stock thresholds and expiry tracking."""
    today = date.today()
    query = db.query(MedicineBatch)

    if medicine_id:
        query = query.filter(MedicineBatch.medicine_id == medicine_id)

    if expired_only:
        query = query.filter(MedicineBatch.expiry_date < today)
    elif nearing_expiry_only:
        sixty_days = today + timedelta(days=60)
        query = query.filter(MedicineBatch.expiry_date >= today, MedicineBatch.expiry_date <= sixty_days)

    if low_stock_only:
        query = query.filter(MedicineBatch.stock_quantity <= MedicineBatch.reorder_level)

    batches = query.order_by(MedicineBatch.expiry_date.asc()).all()
    return [build_batch_item(b, today) for b in batches]


@router.post("/medicines/{medicine_id}/batches", response_model=AdminBatchItem, status_code=status.HTTP_201_CREATED)
def create_medicine_batch(
    medicine_id: str,
    batch_in: BatchCreateRequest,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_roles([UserRole.ADMIN]))
):
    """Admin-only: Add a new manufacturing batch to a medicine."""
    medicine = db.query(Medicine).filter(Medicine.id == medicine_id).first()
    if not medicine:
        raise HTTPException(status_code=404, detail="Medicine not found.")

    mfg_date = batch_in.manufacturing_date or (date.today() - timedelta(days=60))
    batch = MedicineBatch(
        medicine_id=medicine.id,
        batch_number=batch_in.batch_number.strip(),
        gtin=batch_in.gtin or medicine.gtin or f"8901{medicine.id[-9:]}",
        expiry_date=batch_in.expiry_date,
        manufacturing_date=mfg_date,
        stock_quantity=batch_in.stock_quantity,
        supplier=batch_in.supplier or medicine.manufacturer,
        reorder_level=batch_in.reorder_level,
        is_recalled=batch_in.is_recalled,
        recall_reason=batch_in.recall_reason,
        created_at=utc_now()
    )
    db.add(batch)

    record_audit(
        db=db,
        admin_user=admin_user,
        action="BATCH_ADD",
        medicine_id=medicine.id,
        medicine_name=medicine.brand_name,
        details={
            "batch_number": batch.batch_number,
            "stock_quantity": batch.stock_quantity,
            "expiry_date": str(batch.expiry_date)
        }
    )

    db.commit()
    db.refresh(batch)
    return build_batch_item(batch, date.today())


@router.put("/medicines/{medicine_id}/batches/{batch_id}", response_model=AdminBatchItem)
def update_medicine_batch(
    medicine_id: str,
    batch_id: str,
    batch_in: BatchUpdateRequest,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_roles([UserRole.ADMIN]))
):
    """Admin-only: Update batch inventory quantity, expiry, or recall status."""
    batch = db.query(MedicineBatch).filter(
        MedicineBatch.id == batch_id,
        MedicineBatch.medicine_id == medicine_id
    ).first()
    if not batch:
        raise HTTPException(status_code=404, detail="Batch not found.")

    update_dict = batch_in.model_dump(exclude_unset=True)
    changed = {}
    for f, val in update_dict.items():
        if val is not None:
            old_val = getattr(batch, f, None)
            if old_val != val:
                changed[f] = {"old": str(old_val), "new": str(val)}
                setattr(batch, f, val)

    if changed:
        record_audit(
            db=db,
            admin_user=admin_user,
            action="BATCH_UPDATE",
            medicine_id=medicine_id,
            medicine_name=batch.medicine.brand_name if batch.medicine else None,
            details={"batch_number": batch.batch_number, "changes": changed}
        )

    db.commit()
    db.refresh(batch)
    return build_batch_item(batch, date.today())


@router.delete("/medicines/{medicine_id}/batches/{batch_id}")
def delete_medicine_batch(
    medicine_id: str,
    batch_id: str,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_roles([UserRole.ADMIN]))
):
    """Admin-only: Delete an inventory batch."""
    batch = db.query(MedicineBatch).filter(
        MedicineBatch.id == batch_id,
        MedicineBatch.medicine_id == medicine_id
    ).first()
    if not batch:
        raise HTTPException(status_code=404, detail="Batch not found.")

    batch_num = batch.batch_number
    db.delete(batch)

    record_audit(
        db=db,
        admin_user=admin_user,
        action="BATCH_DELETE",
        medicine_id=medicine_id,
        medicine_name=batch.medicine.brand_name if batch.medicine else None,
        details={"deleted_batch_number": batch_num}
    )

    db.commit()
    return {"message": f"Batch '{batch_num}' deleted successfully.", "batch_id": batch_id}


# ============================================================================
# 8. GENERIC ALTERNATIVES EXPLORATION
# ============================================================================

@router.get("/medicines/{medicine_id}/alternatives")
def get_medicine_alternatives(
    medicine_id: str,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_roles([UserRole.ADMIN]))
):
    """Admin-only: View linked bioequivalent generics, price delta and evidence."""
    return get_generic_alternatives(db=db, medicine_id=medicine_id)


# ============================================================================
# 11. DOCTOR APPLICATION VERIFICATION (PRESERVED)
# ============================================================================

@router.get("/doctors/pending", response_model=List[DoctorPendingItem])
def list_pending_doctors(
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_roles([UserRole.ADMIN]))
):
    """Admin-only: Retrieve all doctor applications awaiting medical credential review."""
    pending_profiles = (
        db.query(DoctorProfile)
        .filter(DoctorProfile.verification_status == DoctorVerificationStatus.PENDING.value)
        .order_by(DoctorProfile.created_at.asc())
        .all()
    )

    results = []
    for dp in pending_profiles:
        results.append(DoctorPendingItem(
            doctor_profile_id=dp.id,
            user_id=dp.user_id,
            full_name=dp.user.full_name,
            email=dp.user.email,
            phone_number=dp.user.phone_number,
            registration_number=dp.registration_number,
            medical_council=dp.medical_council,
            specialization=dp.specialization,
            hospital_affiliation=dp.hospital_affiliation,
            qualification=dp.qualification,
            applied_at=dp.created_at
        ))
    return results


@router.post("/doctors/{doctor_id}/verify", response_model=DoctorProfileResponse)
def verify_doctor_credentials(
    doctor_id: str,
    req: DoctorVerifyRequest,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_roles([UserRole.ADMIN]))
):
    """Admin-only: Verify, approve, or reject a doctor's medical registration license."""
    doctor_profile = db.query(DoctorProfile).filter(
        (DoctorProfile.id == doctor_id) | (DoctorProfile.user_id == doctor_id)
    ).first()

    if not doctor_profile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Doctor profile not found"
        )

    doctor_profile.verification_status = req.status.value
    doctor_profile.reviewed_by_admin_id = admin_user.id
    doctor_profile.reviewed_at = utc_now()
    if req.status == DoctorVerificationStatus.REJECTED:
        doctor_profile.rejection_reason = req.rejection_reason or "Credentials could not be verified with the medical council."
    else:
        doctor_profile.rejection_reason = None

    db.commit()
    db.refresh(doctor_profile)
    return DoctorProfileResponse.model_validate(doctor_profile)


# -------------------------------------------------------------------------
# ORDER MANAGEMENT ENDPOINTS
# -------------------------------------------------------------------------

@router.get("/orders", response_model=OrderListResponse)
def list_orders(
    page: int = Query(1, ge=1),
    page_size: int = Query(15, ge=1, le=100),
    status: Optional[str] = Query(None),
    store_id: Optional[str] = Query(None),
    order_source: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_roles([UserRole.ADMIN]))
):
    """Admin-only: Retrieve paginated customer orders with status, store, order source and search filtering."""
    query = db.query(Order)
    if status and status.upper() != "ALL":
        query = query.filter(Order.status == status.upper().strip())
    if store_id and store_id.strip() and store_id.upper() != "ALL":
        query = query.filter(Order.store_id == store_id.strip())
    if order_source and order_source.strip() and order_source.upper() != "ALL":
        query = query.filter(Order.order_source == order_source.upper().strip())
    if search and search.strip():
        term = f"%{search.strip().lower()}%"
        query = query.filter(
            or_(
                func.lower(Order.order_number).like(term),
                func.lower(Order.customer_name).like(term),
                func.lower(Order.customer_email).like(term),
                func.lower(Order.store_name).like(term),
                func.lower(Order.doctor_name).like(term),
                func.lower(Order.tracking_number).like(term)
            )
        )
    total = query.count()
    total_pages = max(1, (total + page_size - 1) // page_size)
    orders = query.order_by(Order.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    return OrderListResponse(
        items=[OrderResponse.model_validate(o) for o in orders],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages
    )


@router.get("/orders/stats")
def get_order_stats(
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_roles([UserRole.ADMIN]))
):
    """Admin-only: Aggregate order metrics including pending fulfillment count and total gross revenue."""
    total = db.query(func.count(Order.id)).scalar() or 0
    pending = db.query(func.count(Order.id)).filter(Order.status == "PENDING").scalar() or 0
    processing = db.query(func.count(Order.id)).filter(Order.status == "PROCESSING").scalar() or 0
    dispatched = db.query(func.count(Order.id)).filter(Order.status == "DISPATCHED").scalar() or 0
    delivered = db.query(func.count(Order.id)).filter(Order.status == "DELIVERED").scalar() or 0
    cancelled = db.query(func.count(Order.id)).filter(Order.status == "CANCELLED").scalar() or 0
    total_revenue = db.query(func.sum(Order.total_amount)).filter(Order.status != "CANCELLED").scalar() or 0.0
    return {
        "total_orders": total,
        "pending_orders": pending,
        "processing_orders": processing,
        "dispatched_orders": dispatched,
        "delivered_orders": delivered,
        "cancelled_orders": cancelled,
        "total_revenue": round(total_revenue, 2)
    }


@router.get("/orders/{order_id}", response_model=OrderResponse)
def get_order_detail(
    order_id: str,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_roles([UserRole.ADMIN]))
):
    """Admin-only: Retrieve comprehensive order breakdown including item quantities and shipping details."""
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    return OrderResponse.model_validate(order)


@router.put("/orders/{order_id}/status", response_model=OrderResponse)
def update_order_status(
    order_id: str,
    req: OrderStatusUpdate,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_roles([UserRole.ADMIN]))
):
    """Admin-only: Update order lifecycle status and assign logistics tracking IDs."""
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    valid_statuses = [s.value for s in OrderStatus]
    new_status = req.status.upper().strip()
    if new_status not in valid_statuses:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid status '{new_status}'. Allowed statuses: {valid_statuses}"
        )
    order.status = new_status
    if req.tracking_number is not None:
        order.tracking_number = req.tracking_number.strip()
    if req.notes is not None:
        order.notes = req.notes.strip()
    order.updated_at = utc_now()
    db.commit()
    db.refresh(order)
    return OrderResponse.model_validate(order)


@router.post("/orders", response_model=OrderResponse, status_code=status.HTTP_201_CREATED)
def create_order(
    req: OrderCreateRequest,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_roles([UserRole.ADMIN]))
):
    """Admin-only: Create a pharmaceutical fulfillment order directly."""
    import random
    order_number = f"ORD-{datetime.now().strftime('%Y%m%d')}-{random.randint(1000, 9999)}"
    total_amount = sum(item.quantity * item.unit_price for item in req.items)
    order = Order(
        order_number=order_number,
        customer_name=req.customer_name.strip(),
        customer_email=req.customer_email.strip() if req.customer_email else None,
        customer_phone=req.customer_phone.strip() if req.customer_phone else None,
        shipping_address=req.shipping_address.strip(),
        store_id=req.store_id,
        store_name=req.store_name,
        doctor_id=req.doctor_id,
        doctor_name=req.doctor_name,
        doctor_registration=req.doctor_registration,
        order_source=req.order_source or "PATIENT",
        payment_method=req.payment_method.strip(),
        payment_status=req.payment_status.strip(),
        prescription_id=req.prescription_id,
        status=OrderStatus.PENDING.value,
        total_amount=round(total_amount, 2),
        notes=req.notes.strip() if req.notes else None
    )
    db.add(order)
    db.flush()
    for item_data in req.items:
        order_item = OrderItem(
            order_id=order.id,
            medicine_id=item_data.medicine_id,
            medicine_name=item_data.medicine_name.strip(),
            dosage_form=item_data.dosage_form,
            strength=item_data.strength,
            batch_number=item_data.batch_number,
            quantity=item_data.quantity,
            unit_price=item_data.unit_price,
            total_price=round(item_data.quantity * item_data.unit_price, 2)
        )
        db.add(order_item)
    db.commit()
    db.refresh(order)
    return OrderResponse.model_validate(order)


@router.delete("/orders/{order_id}")
def delete_order(
    order_id: str,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_roles([UserRole.ADMIN]))
):
    """Admin-only: Remove order and associated line items."""
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    db.delete(order)
    db.commit()
    return {"message": f"Order {order.order_number} successfully deleted", "id": order_id}


