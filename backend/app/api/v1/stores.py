from typing import List, Optional, Dict, Any
import uuid
import random
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, Query, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import func, or_

from app.database import get_db
from app.services.store_service import (
    get_stores_for_medicine,
    PHARMACY_STORES,
    calculate_store_inventory_for_medicine
)
from app.models.medicine import Medicine
from app.models.store import Store, StoreReservation, ReservationStatus, StoreType
from app.models.order import Order, OrderItem, OrderStatus, PaymentStatus, PaymentMethod
from app.models.user import User, UserRole
from app.services.auth_service import get_current_user, require_roles
from app.utils.security import hash_password

router = APIRouter(prefix="/stores", tags=["Pharmacy & Jan Aushadhi Store Locator"])


# -------------------------------------------------------------------------
# PYDANTIC SCHEMAS
# -------------------------------------------------------------------------

class ReserveStockRequest(BaseModel):
    medicine_name: str
    quantity: int = 1
    patient_name: Optional[str] = "Patient"
    patient_phone: Optional[str] = "+91 98765 43210"
    is_doctor_referral: bool = False
    doctor_registration: Optional[str] = None
    doctor_name: Optional[str] = None


class StoreCreateRequest(BaseModel):
    name: str
    store_type: str = "JAN_AUSHADHI"
    license_number: str
    city: str
    locality: str
    address: str
    pincode: str = "400001"
    phone: str
    whatsapp: Optional[str] = None
    timings: str = "8:30 AM – 9:30 PM"
    manager_name: str
    manager_email: str
    password: str = "Store@123456"
    is_jan_aushadhi: bool = True
    is_24x7: bool = False
    home_delivery: bool = True
    discount_description: str = "Up to 80% subsidized Jan Aushadhi generic pricing"


class StoreCredentialsUpdateRequest(BaseModel):
    manager_name: Optional[str] = None
    manager_email: Optional[str] = None
    password: Optional[str] = None
    phone: Optional[str] = None
    is_active: Optional[bool] = None


class StoreOrderStatusUpdate(BaseModel):
    status: str
    tracking_number: Optional[str] = None
    notes: Optional[str] = None


# -------------------------------------------------------------------------
# PUBLIC STORE LOCATOR & INVENTORY ENDPOINTS
# -------------------------------------------------------------------------

@router.get("")
def list_stores_with_inventory(
    q: Optional[str] = Query(None, description="Medicine brand name, generic salt, or store query"),
    medicine_id: Optional[str] = Query(None, description="Specific medicine ID to check stock for"),
    city: Optional[str] = Query("All", description="Filter by city e.g. Mumbai, Pune, Delhi, Bengaluru"),
    store_type: Optional[str] = Query("ALL", description="Store type: ALL, JAN_AUSHADHI, RETAIL"),
    in_stock_only: bool = Query(False, description="Filter for in-stock pharmacies only"),
    db: Session = Depends(get_db)
):
    """Retrieve pharmacy stores and Jan Aushadhi Kendras with live stock, generic pricing and distances."""
    return get_stores_for_medicine(
        db=db,
        medicine_id=medicine_id,
        city=city,
        store_type=store_type,
        in_stock_only=in_stock_only,
        query=q
    )


@router.get("/medicine/{medicine_id}")
def get_stores_for_specific_medicine(
    medicine_id: str,
    city: Optional[str] = Query("All"),
    store_type: Optional[str] = Query("ALL"),
    in_stock_only: bool = Query(False),
    db: Session = Depends(get_db)
):
    """Retrieve all nearby Jan Aushadhi Kendras and retail pharmacies carrying stock for a given medicine ID."""
    medicine = db.query(Medicine).filter(Medicine.id == medicine_id).first()
    if not medicine:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Medicine ID '{medicine_id}' not found."
        )

    return get_stores_for_medicine(
        db=db,
        medicine_id=medicine_id,
        city=city,
        store_type=store_type,
        in_stock_only=in_stock_only
    )


# -------------------------------------------------------------------------
# ADMIN: STORE MANAGEMENT & STORE CREDENTIALS ENDPOINTS
# -------------------------------------------------------------------------

@router.get("/admin/all")
def list_all_stores_admin(
    search: Optional[str] = Query(None),
    city: Optional[str] = Query(None),
    store_type: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_roles([UserRole.ADMIN]))
):
    """Admin-only: Retrieve all partner stores with login accounts, manager info, and order stats."""
    query = db.query(Store)
    if city and city.lower() != "all":
        query = query.filter(func.lower(Store.city) == city.lower().strip())
    if store_type and store_type.upper() != "ALL":
        if store_type.upper() == "JAN_AUSHADHI":
            query = query.filter(Store.is_jan_aushadhi == True)
        elif store_type.upper() == "RETAIL":
            query = query.filter(Store.is_jan_aushadhi == False)
    if search and search.strip():
        term = f"%{search.strip().lower()}%"
        query = query.filter(
            or_(
                func.lower(Store.name).like(term),
                func.lower(Store.city).like(term),
                func.lower(Store.locality).like(term),
                func.lower(Store.license_number).like(term),
                func.lower(Store.manager_name).like(term),
                func.lower(Store.manager_email).like(term),
            )
        )

    stores = query.order_by(Store.city.asc(), Store.name.asc()).all()
    results = []
    for s in stores:
        # Count orders for this store
        total_orders = db.query(func.count(Order.id)).filter(Order.store_id == s.id).scalar() or 0
        doctor_orders = db.query(func.count(Order.id)).filter(
            Order.store_id == s.id,
            Order.order_source == "DOCTOR"
        ).scalar() or 0
        patient_orders = db.query(func.count(Order.id)).filter(
            Order.store_id == s.id,
            Order.order_source == "PATIENT"
        ).scalar() or 0
        reservations_count = db.query(func.count(StoreReservation.id)).filter(StoreReservation.store_id == s.id).scalar() or 0

        # Linked user info
        user_active = True
        if s.user:
            user_active = s.user.is_active

        results.append({
            "id": s.id,
            "name": s.name,
            "store_type": s.store_type,
            "is_jan_aushadhi": s.is_jan_aushadhi,
            "license_number": s.license_number,
            "city": s.city,
            "locality": s.locality,
            "address": s.address,
            "pincode": s.pincode,
            "phone": s.phone,
            "timings": s.timings,
            "is_active": s.is_active,
            "user_id": s.user_id,
            "manager_name": s.manager_name,
            "manager_email": s.manager_email,
            "login_active": user_active,
            "has_login_account": bool(s.user_id),
            "stats": {
                "total_orders": total_orders,
                "doctor_orders": doctor_orders,
                "patient_orders": patient_orders,
                "reservations": reservations_count,
            }
        })

    return {
        "total_stores": len(results),
        "stores": results
    }


@router.post("/admin/create")
def create_store_admin(
    req: StoreCreateRequest,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_roles([UserRole.ADMIN]))
):
    """Admin-only: Create a new pharmacy / Jan Aushadhi Kendra with automated manager login credentials."""
    # Check if manager email is already taken
    email_clean = req.manager_email.strip().lower()
    existing_user = db.query(User).filter(User.email == email_clean).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"An account with email '{email_clean}' already exists."
        )

    # 1. Create User account for the store manager
    store_user = User(
        email=email_clean,
        password_hash=hash_password(req.password),
        full_name=req.manager_name.strip(),
        phone_number=req.phone.strip(),
        role=UserRole.STORE.value,
        is_active=True
    )
    db.add(store_user)
    db.flush()

    # 2. Create Store entry
    store_id = f"store-{req.city.strip().lower()[:3]}-{random.randint(10, 99)}"
    new_store = Store(
        id=store_id,
        name=req.name.strip(),
        store_type=req.store_type.strip(),
        is_jan_aushadhi=req.is_jan_aushadhi,
        is_24x7=req.is_24x7,
        license_number=req.license_number.strip(),
        rating=4.8,
        reviews_count=50,
        city=req.city.strip(),
        locality=req.locality.strip(),
        address=req.address.strip(),
        pincode=req.pincode.strip(),
        phone=req.phone.strip(),
        whatsapp=req.whatsapp.strip() if req.whatsapp else None,
        timings=req.timings.strip(),
        home_delivery=req.home_delivery,
        discount_description=req.discount_description.strip(),
        generic_stock_ratio=0.95 if req.is_jan_aushadhi else 0.70,
        is_active=True,
        user_id=store_user.id,
        manager_name=req.manager_name.strip(),
        manager_email=email_clean
    )
    db.add(new_store)
    db.commit()
    db.refresh(new_store)

    return {
        "message": f"Store '{new_store.name}' registered successfully with manager login '{email_clean}'.",
        "store": {
            "id": new_store.id,
            "name": new_store.name,
            "manager_name": new_store.manager_name,
            "manager_email": new_store.manager_email,
            "user_id": store_user.id
        }
    }


@router.put("/admin/{store_id}/credentials")
def update_store_credentials(
    store_id: str,
    req: StoreCredentialsUpdateRequest,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_roles([UserRole.ADMIN]))
):
    """Admin-only: Update store manager credentials, reset password, or toggle active status."""
    store = db.query(Store).filter(Store.id == store_id).first()
    if not store:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Store '{store_id}' not found.")

    user = None
    if store.user_id:
        user = db.query(User).filter(User.id == store.user_id).first()

    if not user and req.manager_email:
        user = db.query(User).filter(User.email == req.manager_email.strip().lower()).first()

    # If no linked user exists yet, create one
    if not user:
        email_clean = (req.manager_email or store.manager_email or f"store.{store_id.replace('-', '.')}@medisaarth.com").strip().lower()
        pwd = req.password or "Store@123456"
        user = User(
            email=email_clean,
            password_hash=hash_password(pwd),
            full_name=req.manager_name or store.manager_name or "Store Pharmacist",
            phone_number=req.phone or store.phone,
            role=UserRole.STORE.value,
            is_active=True if req.is_active is None else req.is_active
        )
        db.add(user)
        db.flush()
        store.user_id = user.id
    else:
        # Update existing user
        if req.manager_email:
            user.email = req.manager_email.strip().lower()
            store.manager_email = user.email
        if req.manager_name:
            user.full_name = req.manager_name.strip()
            store.manager_name = user.full_name
        if req.phone:
            user.phone_number = req.phone.strip()
            store.phone = req.phone.strip()
        if req.password:
            user.password_hash = hash_password(req.password)
        if req.is_active is not None:
            user.is_active = req.is_active
            store.is_active = req.is_active

    db.commit()
    return {
        "message": f"Login credentials for store '{store.name}' updated successfully.",
        "manager_email": store.manager_email,
        "manager_name": store.manager_name,
        "is_active": store.is_active
    }


# -------------------------------------------------------------------------
# STORE USER / MANAGER PORTAL ENDPOINTS
# -------------------------------------------------------------------------

@router.get("/my-store")
def get_current_user_store(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieve the store profile and summary metrics for the currently authenticated store manager."""
    if current_user.role not in [UserRole.STORE.value, UserRole.PHARMACY.value, UserRole.ADMIN.value]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access restricted to authorized Store Managers and Administrators."
        )

    # Find store matching user_id or manager_email
    store = db.query(Store).filter(
        or_(
            Store.user_id == current_user.id,
            Store.manager_email == current_user.email
        )
    ).first()

    if not store:
        # If admin is checking, return first store as default demo preview
        if current_user.role == UserRole.ADMIN.value:
            store = db.query(Store).first()

    if not store:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No pharmacy store linked to this manager account."
        )

    return get_store_full_summary(db=db, store=store)


@router.get("/{store_id}/orders")
def get_store_orders(
    store_id: str,
    status_filter: Optional[str] = Query(None),
    source_filter: Optional[str] = Query(None),  # 'PATIENT' | 'DOCTOR' | 'ALL'
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieve all patient and doctor orders and reservations assigned to a specific store."""
    store = db.query(Store).filter(Store.id == store_id).first()
    if not store:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Store '{store_id}' not found.")

    return get_store_full_summary(
        db=db,
        store=store,
        status_filter=status_filter,
        source_filter=source_filter
    )


def get_store_full_summary(
    db: Session,
    store: Store,
    status_filter: Optional[str] = None,
    source_filter: Optional[str] = None
) -> Dict[str, Any]:
    """Helper: Package store details, order breakdown (doctor vs patient), and live KPIs."""
    order_query = db.query(Order).filter(Order.store_id == store.id)

    if status_filter and status_filter.upper() != "ALL":
        order_query = order_query.filter(Order.status == status_filter.upper().strip())

    if source_filter and source_filter.upper() != "ALL":
        order_query = order_query.filter(Order.order_source == source_filter.upper().strip())

    orders = order_query.order_by(Order.created_at.desc()).all()

    # Aggregate stats across ALL orders for this store
    all_store_orders = db.query(Order).filter(Order.store_id == store.id).all()
    total_orders_count = len(all_store_orders)
    patient_orders_count = sum(1 for o in all_store_orders if o.order_source == "PATIENT")
    doctor_orders_count = sum(1 for o in all_store_orders if o.order_source == "DOCTOR")
    pending_count = sum(1 for o in all_store_orders if o.status == OrderStatus.PENDING.value)
    processing_count = sum(1 for o in all_store_orders if o.status == OrderStatus.PROCESSING.value)
    dispatched_count = sum(1 for o in all_store_orders if o.status == OrderStatus.DISPATCHED.value)
    delivered_count = sum(1 for o in all_store_orders if o.status == OrderStatus.DELIVERED.value)
    total_revenue = sum(o.total_amount for o in all_store_orders if o.status != OrderStatus.CANCELLED.value)

    # Format orders
    serialized_orders = []
    for o in orders:
        items = []
        for it in o.items:
            items.append({
                "id": it.id,
                "medicine_name": it.medicine_name,
                "dosage_form": it.dosage_form,
                "strength": it.strength,
                "batch_number": it.batch_number,
                "quantity": it.quantity,
                "unit_price": it.unit_price,
                "total_price": it.total_price
            })
        serialized_orders.append({
            "id": o.id,
            "order_number": o.order_number,
            "order_source": o.order_source or "PATIENT",
            "is_doctor_referral": o.order_source == "DOCTOR",
            "doctor_name": o.doctor_name,
            "doctor_registration": o.doctor_registration,
            "customer_name": o.customer_name,
            "customer_email": o.customer_email,
            "customer_phone": o.customer_phone,
            "shipping_address": o.shipping_address,
            "status": o.status,
            "payment_status": o.payment_status,
            "payment_method": o.payment_method,
            "total_amount": o.total_amount,
            "tracking_number": o.tracking_number,
            "notes": o.notes,
            "created_at": o.created_at.isoformat() if o.created_at else None,
            "items": items
        })

    # Fetch reservations
    reservations = db.query(StoreReservation).filter(
        StoreReservation.store_id == store.id
    ).order_by(StoreReservation.created_at.desc()).all()

    serialized_reservations = []
    for r in reservations:
        serialized_reservations.append({
            "id": r.id,
            "reservation_code": r.reservation_code,
            "medicine_name": r.medicine_name,
            "quantity": r.quantity,
            "patient_name": r.patient_name,
            "patient_phone": r.patient_phone,
            "status": r.status,
            "is_doctor_referral": r.is_doctor_referral,
            "doctor_registration": r.doctor_registration,
            "created_at": r.created_at.isoformat() if r.created_at else None,
            "dispensed_at": r.dispensed_at.isoformat() if r.dispensed_at else None
        })

    return {
        "store": {
            "id": store.id,
            "name": store.name,
            "store_type": store.store_type,
            "is_jan_aushadhi": store.is_jan_aushadhi,
            "is_24x7": store.is_24x7,
            "license_number": store.license_number,
            "rating": store.rating,
            "city": store.city,
            "locality": store.locality,
            "address": store.address,
            "pincode": store.pincode,
            "phone": store.phone,
            "timings": store.timings,
            "manager_name": store.manager_name,
            "manager_email": store.manager_email
        },
        "stats": {
            "total_orders": total_orders_count,
            "patient_orders_count": patient_orders_count,
            "doctor_orders_count": doctor_orders_count,
            "pending_count": pending_count,
            "processing_count": processing_count,
            "dispatched_count": dispatched_count,
            "delivered_count": delivered_count,
            "total_revenue": round(total_revenue, 2),
            "reservations_count": len(reservations)
        },
        "orders": serialized_orders,
        "reservations": serialized_reservations
    }


@router.put("/{store_id}/orders/{order_id}/status")
def update_store_order_status(
    store_id: str,
    order_id: str,
    req: StoreOrderStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Store Manager updates fulfillment lifecycle of an order for their dispensary."""
    order = db.query(Order).filter(Order.id == order_id, Order.store_id == store_id).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found for this store.")

    valid_statuses = [s.value for s in OrderStatus]
    new_status = req.status.upper().strip()
    if new_status not in valid_statuses:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid status '{new_status}'."
        )

    order.status = new_status
    if req.tracking_number is not None:
        order.tracking_number = req.tracking_number.strip()
    if req.notes is not None:
        order.notes = req.notes.strip()

    order.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(order)

    return {
        "message": f"Order {order.order_number} marked as {order.status}.",
        "order_id": order.id,
        "status": order.status,
        "tracking_number": order.tracking_number
    }


@router.put("/{store_id}/reservations/{reservation_id}/dispense")
def dispense_store_reservation(
    store_id: str,
    reservation_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Store manager marks an in-store reservation code as successfully dispensed."""
    res = db.query(StoreReservation).filter(
        StoreReservation.id == reservation_id,
        StoreReservation.store_id == store_id
    ).first()
    if not res:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reservation not found for this store.")

    res.status = ReservationStatus.DISPENSED.value
    res.dispensed_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(res)

    return {
        "message": f"Reservation {res.reservation_code} marked as DISPENSED.",
        "reservation_code": res.reservation_code,
        "status": res.status
    }


# -------------------------------------------------------------------------
# RESERVATION & ORDER CREATION FROM LOCATOR (DOCTOR & PATIENT)
# -------------------------------------------------------------------------

@router.get("/{store_id}")
def get_store_details(store_id: str, db: Session = Depends(get_db)):
    """Retrieve complete profile, coordinates, timing, and contact for a specific pharmacy."""
    # Look in DB first
    store_db = db.query(Store).filter(Store.id == store_id).first()
    store_dict = None
    if store_db:
        store_dict = {
            "id": store_db.id,
            "name": store_db.name,
            "store_type": store_db.store_type,
            "is_jan_aushadhi": store_db.is_jan_aushadhi,
            "is_24x7": store_db.is_24x7,
            "license_number": store_db.license_number,
            "rating": store_db.rating,
            "reviews_count": store_db.reviews_count,
            "city": store_db.city,
            "locality": store_db.locality,
            "address": store_db.address,
            "pincode": store_db.pincode,
            "phone": store_db.phone,
            "whatsapp": store_db.whatsapp,
            "timings": store_db.timings,
            "latitude": store_db.latitude,
            "longitude": store_db.longitude,
            "distance_km": store_db.distance_km,
            "discount_description": store_db.discount_description,
            "home_delivery": store_db.home_delivery,
            "generic_stock_ratio": store_db.generic_stock_ratio,
            "manager_name": store_db.manager_name,
            "manager_email": store_db.manager_email
        }
    else:
        store_dict = next((s for s in PHARMACY_STORES if s["id"] == store_id), None)

    if not store_dict:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Pharmacy store '{store_id}' not found."
        )

    # Sample top 6 medicines stocked at this store
    sample_meds = db.query(Medicine).filter(Medicine.is_active == True).limit(6).all()
    inventory_items = []
    for med in sample_meds:
        inv = calculate_store_inventory_for_medicine(store_dict, med)
        inventory_items.append({
            "medicine_id": med.id,
            "brand_name": med.brand_name,
            "generic_name": med.generic_name,
            "composition": med.composition,
            "unit_price": med.unit_price,
            **inv
        })

    res = dict(store_dict)
    res["catalog_sample"] = inventory_items
    return res


@router.post("/{store_id}/reserve")
def reserve_medication_at_store(
    store_id: str,
    req: ReserveStockRequest,
    db: Session = Depends(get_db)
):
    """Reserve medication units at a selected Jan Aushadhi Kendra or retail pharmacy.
    Creates both a counter reservation code and a linked fulfillment order assigned to the store.
    """
    store = db.query(Store).filter(Store.id == store_id).first()
    store_name = store.name if store else f"Dispensary {store_id}"
    store_addr = store.address if store else "Local Counter"
    store_phone = store.phone if store else "+91 98201 00000"

    reservation_code = f"RES-{uuid.uuid4().hex[:6].upper()}"
    expiry_time = "Hold valid for 24 hours until store closing"

    # 1. Create database StoreReservation record
    db_res = StoreReservation(
        store_id=store_id,
        reservation_code=reservation_code,
        medicine_name=req.medicine_name.strip(),
        quantity=max(1, req.quantity),
        patient_name=req.patient_name.strip() if req.patient_name else "Patient",
        patient_phone=req.patient_phone.strip() if req.patient_phone else "+91 98765 43210",
        status=ReservationStatus.PENDING.value,
        is_doctor_referral=req.is_doctor_referral,
        doctor_registration=req.doctor_registration.strip() if req.doctor_registration else None
    )
    db.add(db_res)

    # 2. Also create a matching Order record so it appears in the store's order queue!
    order_num = f"ORD-{datetime.now().strftime('%Y%m%d')}-{random.randint(1000, 9999)}"
    med = db.query(Medicine).filter(Medicine.brand_name.ilike(f"%{req.medicine_name.strip()}%")).first()
    unit_price = float(med.unit_price if med else 45.0)
    total_price = round(unit_price * max(1, req.quantity), 2)

    db_order = Order(
        order_number=order_num,
        customer_name=req.patient_name.strip() if req.patient_name else "Patient",
        customer_phone=req.patient_phone.strip() if req.patient_phone else "+91 98765 43210",
        shipping_address=f"Store Pickup at {store_name} ({store_addr})",
        store_id=store_id,
        store_name=store_name,
        order_source="DOCTOR" if req.is_doctor_referral else "PATIENT",
        doctor_name=req.doctor_name.strip() if req.doctor_name else ("Dr. Ananya Sen, MD" if req.is_doctor_referral else None),
        doctor_registration=req.doctor_registration.strip() if req.doctor_registration else ("MCI-2018-789456" if req.is_doctor_referral else None),
        status=OrderStatus.PENDING.value,
        payment_status=PaymentStatus.PENDING.value,
        payment_method=PaymentMethod.COD.value,
        total_amount=total_price,
        notes=f"Pickup Hold Code: {reservation_code}. {'Referred by Doctor with clinical substitution consent.' if req.is_doctor_referral else 'Direct Patient Jan Aushadhi reservation.'}"
    )
    db.add(db_order)
    db.flush()

    order_item = OrderItem(
        order_id=db_order.id,
        medicine_id=med.id if med else None,
        medicine_name=req.medicine_name.strip(),
        dosage_form=med.dosage_form if med else "Tablet",
        strength=med.strength if med else "",
        batch_number="CDSCO-2026-X1",
        quantity=max(1, req.quantity),
        unit_price=unit_price,
        total_price=total_price
    )
    db.add(order_item)
    db.commit()

    return {
        "status": "CONFIRMED",
        "reservation_code": reservation_code,
        "order_number": order_num,
        "order_id": db_order.id,
        "store_id": store_id,
        "store_name": store_name,
        "store_address": store_addr,
        "store_phone": store_phone,
        "medicine_name": req.medicine_name,
        "quantity": req.quantity,
        "patient_name": req.patient_name,
        "is_doctor_referral": req.is_doctor_referral,
        "doctor_name": db_order.doctor_name,
        "doctor_registration": db_order.doctor_registration,
        "hold_validity": expiry_time,
        "pickup_instructions": f"Present reservation code '{reservation_code}' at {store_name} counter along with prescription if Schedule H drug.",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
