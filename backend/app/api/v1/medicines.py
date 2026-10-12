from typing import List, Optional
from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User, UserRole
from app.models.medicine import Medicine
from app.schemas.medicine import (
    MedicineResponse,
    MedicineCreate,
    MedicineUpdate,
    GenericAlternativesResponse,
    SearchResponse
)
from app.schemas.comparison import MedicineCompareRequest, MedicineCompareResponse
from app.services.auth_service import require_roles
from app.services.search_service import (
    search_medicines,
    get_generic_alternatives
)
from app.services.comparison_service import compare_medicines

router = APIRouter(prefix="/medicines", tags=["Medicines & Generic Search"])


@router.post("/compare", response_model=MedicineCompareResponse)
def compare_medicines_endpoint(
    req: MedicineCompareRequest,
    db: Session = Depends(get_db)
):
    """Side-by-side comparison of 2 to 4 medicines across pharmacology, economics, and drug interaction risks."""
    return compare_medicines(db=db, medicine_ids=req.medicine_ids)



@router.get("/search", response_model=SearchResponse)
def search_medicines_endpoint(
    q: str = Query("", description="Search term (brand name, salt name, composition, or symptom)"),
    type: str = Query("all", description="Search type: 'all', 'brand', 'salt', 'symptom'"),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db)
):
    """Semantic and fuzzy multi-modal search across brand names, generic salts, and symptoms."""
    return search_medicines(db=db, query=q, search_type=type, limit=limit)


@router.get("/{medicine_id}", response_model=MedicineResponse)
def get_medicine_by_id(medicine_id: str, db: Session = Depends(get_db)):
    """Retrieve comprehensive pharmaceutical monograph, uses, side effects, and precautions."""
    medicine = db.query(Medicine).filter(Medicine.id == medicine_id).first()
    if not medicine:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Medicine with ID '{medicine_id}' not found."
        )
    return MedicineResponse.model_validate(medicine)


@router.get("/{medicine_id}/alternatives", response_model=GenericAlternativesResponse)
def get_generic_alternatives_endpoint(medicine_id: str, db: Session = Depends(get_db)):
    """Retrieve bioequivalent generic alternatives with price comparison and savings analysis."""
    return get_generic_alternatives(db=db, medicine_id=medicine_id)


@router.get("/salt/{normalized_salt}", response_model=List[MedicineResponse])
def get_medicines_by_salt(normalized_salt: str, db: Session = Depends(get_db)):
    """Retrieve all brand and generic formulations containing a specific active salt."""
    meds = (
        db.query(Medicine)
        .filter(
            Medicine.is_active == True,
            Medicine.normalized_salt == normalized_salt.lower().strip()
        )
        .order_by(Medicine.unit_price.asc())
        .all()
    )
    return [MedicineResponse.model_validate(m) for m in meds]


@router.post("", response_model=MedicineResponse, status_code=status.HTTP_201_CREATED)
def create_medicine(
    med_in: MedicineCreate,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_roles([UserRole.ADMIN]))
):
    """Admin-only: Add a new pharmaceutical formulation to the official catalog."""
    medicine = Medicine(
        brand_name=med_in.brand_name.strip(),
        generic_name=med_in.generic_name.strip(),
        composition=med_in.composition.strip(),
        normalized_salt=med_in.normalized_salt.lower().strip(),
        dosage_form=med_in.dosage_form.strip(),
        strength=med_in.strength.strip(),
        manufacturer=med_in.manufacturer.strip(),
        mrp=med_in.mrp,
        pack_size=med_in.pack_size.strip(),
        unit_price=med_in.unit_price,
        prescription_required=med_in.prescription_required,
        schedule_category=med_in.schedule_category,
        gtin=med_in.gtin,
        barcode=med_in.barcode,
        uses=med_in.uses,
        side_effects=med_in.side_effects,
        contraindications=med_in.contraindications,
        storage_instructions=med_in.storage_instructions,
        is_active=True
    )
    db.add(medicine)
    db.commit()
    db.refresh(medicine)
    return MedicineResponse.model_validate(medicine)


@router.put("/{medicine_id}", response_model=MedicineResponse)
def update_medicine(
    medicine_id: str,
    med_in: MedicineUpdate,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_roles([UserRole.ADMIN]))
):
    """Admin-only: Update pharmaceutical catalog entry."""
    medicine = db.query(Medicine).filter(Medicine.id == medicine_id).first()
    if not medicine:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Medicine with ID '{medicine_id}' not found."
        )

    update_data = med_in.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        if field == "normalized_salt" and value:
            value = value.lower().strip()
        setattr(medicine, field, value)

    db.commit()
    db.refresh(medicine)
    return MedicineResponse.model_validate(medicine)
