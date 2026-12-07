from typing import List, Optional
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, UploadFile, File, Form, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User, UserRole
from app.models.prescription import (
    Prescription,
    PrescriptionItem,
    PrescriptionAuditLog,
    PrescriptionStatus
)
from app.schemas.prescription import (
    PrescriptionUploadResponse,
    PrescriptionResponse,
    PrescriptionItemResponse,
    PrescriptionItemBatchUpdateRequest
)
from app.schemas.medicine import MedicineResponse
from app.services.auth_service import get_current_user
from app.services.ocr_service import process_prescription_ocr, fuzzy_match_medicine, fuzzy_match_medicine_candidates
from app.services.verification_service import serialize_prescription

router = APIRouter(prefix="/prescriptions", tags=["Prescription OCR & Patient Pipeline"])



@router.post("/upload", response_model=PrescriptionUploadResponse, status_code=status.HTTP_201_CREATED)
async def upload_prescription_endpoint(
    file: UploadFile = File(..., description="Prescription scan (PNG, JPG, or PDF image)"),
    patient_notes: Optional[str] = Form(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Upload prescription image, trigger image preprocessing, optical character recognition,
    regex entity extraction, and fuzzy matching to canonical pharmaceutical formulary.
    """
    contents = await file.read()
    if not contents or len(contents) < 100:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty or corrupted."
        )

    prescription = process_prescription_ocr(
        db=db,
        patient=current_user,
        image_bytes=contents,
        filename=file.filename or "prescription.jpg",
        patient_notes=patient_notes
    )

    items_out = []
    for it in prescription.items:
        matched_med = None
        if it.matched_medicine:
            matched_med = MedicineResponse.model_validate(it.matched_medicine)

        raw_candidates = fuzzy_match_medicine_candidates(db, it.medicine_name, top_k=3)
        top_candidates = [
            {
                "medicine_id": c["medicine_id"],
                "brand_name": c["brand_name"],
                "generic_name": c["generic_name"],
                "normalized_salt": c["normalized_salt"],
                "strength": c["strength"],
                "score": c["score"],
                "matched_field": c["matched_field"],
            }
            for c in raw_candidates
        ]

        items_out.append(PrescriptionItemResponse(
            id=it.id,
            prescription_id=it.prescription_id,
            matched_medicine_id=it.matched_medicine_id,
            raw_extracted_text=it.raw_extracted_text,
            medicine_name=it.medicine_name,
            dosage=it.dosage,
            frequency=it.frequency,
            duration=it.duration,
            instructions=it.instructions,
            ocr_confidence=it.ocr_confidence,
            verification_status=it.verification_status,
            doctor_substitute_id=it.doctor_substitute_id,
            doctor_comment=it.doctor_comment,
            matched_medicine=matched_med,
            top_candidates=top_candidates,
        ))

    return PrescriptionUploadResponse(
        id=prescription.id,
        patient_id=prescription.patient_id,
        patient_name=current_user.full_name,
        patient_email=current_user.email,
        image_url=prescription.image_url,
        status=prescription.status,
        ocr_raw_text=prescription.ocr_raw_text,
        ocr_confidence_score=prescription.ocr_confidence_score,
        patient_notes=prescription.patient_notes,
        items=items_out,
        created_at=prescription.created_at
    )


@router.get("", response_model=List[PrescriptionResponse])
def list_patient_prescriptions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieve all prescriptions uploaded by the logged-in patient."""
    prescriptions = (
        db.query(Prescription)
        .filter(Prescription.patient_id == current_user.id)
        .order_by(Prescription.created_at.desc())
        .all()
    )
    return [serialize_prescription(p) for p in prescriptions]


@router.get("/{prescription_id}", response_model=PrescriptionResponse)
def get_prescription_details(
    prescription_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieve specific prescription with extracted line items and verification status."""
    p = db.query(Prescription).filter(Prescription.id == prescription_id).first()
    if not p:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Prescription not found.")

    # Access control: patient owner, assigned doctor, or admin
    if current_user.role == UserRole.PATIENT.value and p.patient_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied to this prescription.")

    return serialize_prescription(p)


@router.put("/{prescription_id}/items", response_model=PrescriptionResponse)
def update_prescription_items_by_patient(
    prescription_id: str,
    req: PrescriptionItemBatchUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Allow patient to correct OCR extraction inaccuracies before submitting for doctor review."""
    p = db.query(Prescription).filter(
        Prescription.id == prescription_id,
        Prescription.patient_id == current_user.id
    ).first()
    if not p:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Prescription not found.")

    if p.status in [PrescriptionStatus.VERIFIED.value, PrescriptionStatus.MODIFIED.value]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot edit prescription items that have already been verified by a doctor."
        )

    for item_upd in req.items:
        item = db.query(PrescriptionItem).filter(
            PrescriptionItem.id == item_upd.id,
            PrescriptionItem.prescription_id == p.id
        ).first()
        if item:
            item.medicine_name = item_upd.medicine_name
            item.dosage = item_upd.dosage
            item.frequency = item_upd.frequency
            item.duration = item_upd.duration
            if item_upd.instructions is not None:
                item.instructions = item_upd.instructions

            # If user provided a specific matched medicine ID or name changed, re-evaluate fuzzy match
            if item_upd.matched_medicine_id:
                item.matched_medicine_id = item_upd.matched_medicine_id
            else:
                matched_med, _, score = fuzzy_match_medicine(db, item_upd.medicine_name)
                item.matched_medicine_id = matched_med.id if matched_med else None
                item.ocr_confidence = score

    if req.patient_notes is not None:
        p.patient_notes = req.patient_notes

    # Audit log
    audit = PrescriptionAuditLog(
        prescription_id=p.id,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="EDIT_ITEMS",
        new_state="Patient corrected OCR extracted medicine items",
        timestamp=datetime.now(timezone.utc)
    )
    db.add(audit)
    db.commit()
    db.refresh(p)
    return serialize_prescription(p)


@router.post("/{prescription_id}/submit", response_model=PrescriptionResponse)
def submit_prescription_for_doctor_review(
    prescription_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Transition prescription to PENDING_REVIEW state, making it visible in the Doctor Verification queue."""
    p = db.query(Prescription).filter(
        Prescription.id == prescription_id,
        Prescription.patient_id == current_user.id
    ).first()
    if not p:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Prescription not found.")

    p.status = PrescriptionStatus.PENDING_REVIEW.value
    audit = PrescriptionAuditLog(
        prescription_id=p.id,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="SUBMIT",
        new_state=f"Prescription submitted for doctor verification ({p.status})",
        timestamp=datetime.now(timezone.utc)
    )
    db.add(audit)
    db.commit()
    db.refresh(p)
    return serialize_prescription(p)
