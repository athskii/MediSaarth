import os
from typing import List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.models.prescription import Prescription
from app.schemas.prescription import PrescriptionResponse, PrescriptionItemResponse
from app.schemas.doctor import (
    DoctorQueueItemResponse,
    ItemReviewActionRequest,
    VerifyAndSignRequest,
    VerifyAndSignResponse,
    RejectPrescriptionRequest
)
from app.services.auth_service import get_current_verified_doctor, get_current_user
from app.services.verification_service import (
    get_doctor_queue,
    claim_prescription,
    review_prescription_item,
    verify_and_sign_prescription,
    reject_entire_prescription,
    serialize_prescription,
    verify_prescription_signature
)

router = APIRouter(prefix="/doctor", tags=["Doctor Portal (Prescription Verification)"])



@router.get("/queue", response_model=List[DoctorQueueItemResponse])
def get_verification_queue(
    db: Session = Depends(get_db),
    doctor: User = Depends(get_current_verified_doctor)
):
    """Retrieve queue of pending prescriptions awaiting review.
    Displays side-by-side original prescription metadata alongside AI drug interaction risk alerts.
    """
    return get_doctor_queue(db=db, doctor=doctor)


@router.post("/prescriptions/{prescription_id}/claim", response_model=PrescriptionResponse)
def claim_prescription_endpoint(
    prescription_id: str,
    db: Session = Depends(get_db),
    doctor: User = Depends(get_current_verified_doctor)
):
    """Assign an open prescription to the authenticated doctor for examination."""
    return claim_prescription(db=db, doctor=doctor, prescription_id=prescription_id)


@router.get("/prescriptions/{prescription_id}/review", response_model=PrescriptionResponse)
def get_prescription_review_endpoint(
    prescription_id: str,
    db: Session = Depends(get_db),
    doctor: User = Depends(get_current_verified_doctor)
):
    """Retrieve full prescription details for doctor clinical verification."""
    prescription = db.query(Prescription).filter(Prescription.id == prescription_id).first()
    if not prescription:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Prescription not found.")
    return serialize_prescription(prescription)


@router.post("/items/{item_id}/review", response_model=PrescriptionItemResponse)
def review_item_standalone_endpoint(
    item_id: str,
    req: ItemReviewActionRequest,
    db: Session = Depends(get_db),
    doctor: User = Depends(get_current_verified_doctor)
):
    """Review prescription item directly by item ID."""
    from app.models.prescription import PrescriptionItem
    item = db.query(PrescriptionItem).filter(PrescriptionItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Prescription item not found.")
    return review_item_endpoint(
        prescription_id=item.prescription_id,
        item_id=item_id,
        req=req,
        db=db,
        doctor=doctor
    )


@router.put("/prescriptions/{prescription_id}/item/{item_id}", response_model=PrescriptionItemResponse)
def review_item_endpoint(
    prescription_id: str,
    item_id: str,
    req: ItemReviewActionRequest,
    db: Session = Depends(get_db),
    doctor: User = Depends(get_current_verified_doctor)
):

    """Execute itemized doctor action: Approve, Modify (dosage/frequency/substitute), or Reject."""
    item = review_prescription_item(
        db=db,
        doctor=doctor,
        prescription_id=prescription_id,
        item_id=item_id,
        req=req
    )

    from app.schemas.medicine import MedicineResponse
    matched_med = None
    if item.matched_medicine:
        matched_med = MedicineResponse.model_validate(item.matched_medicine)

    return PrescriptionItemResponse(
        id=item.id,
        prescription_id=item.prescription_id,
        matched_medicine_id=item.matched_medicine_id,
        raw_extracted_text=item.raw_extracted_text,
        medicine_name=item.medicine_name,
        dosage=item.dosage,
        frequency=item.frequency,
        duration=item.duration,
        instructions=item.instructions,
        ocr_confidence=item.ocr_confidence,
        verification_status=item.verification_status,
        doctor_substitute_id=item.doctor_substitute_id,
        doctor_comment=item.doctor_comment,
        matched_medicine=matched_med
    )


@router.post("/prescriptions/{prescription_id}/verify-and-sign", response_model=VerifyAndSignResponse)
def verify_and_sign_endpoint(
    prescription_id: str,
    req: VerifyAndSignRequest,
    db: Session = Depends(get_db),
    doctor: User = Depends(get_current_verified_doctor)
):
    """Final clinical sign-off: marks prescription as VERIFIED / MODIFIED, computes
    SHA-256 digital signature seal, renders doctor-certified PDF with QR code, and logs immutable audit.
    """
    return verify_and_sign_prescription(
        db=db,
        doctor=doctor,
        prescription_id=prescription_id,
        req=req
    )


@router.post("/prescriptions/{prescription_id}/reject", response_model=PrescriptionResponse)
def reject_prescription_endpoint(
    prescription_id: str,
    req: RejectPrescriptionRequest,
    db: Session = Depends(get_db),
    doctor: User = Depends(get_current_verified_doctor)
):
    """Reject illegitimate, illegible, or unsafe prescription with clinical remarks."""
    return reject_entire_prescription(
        db=db,
        doctor=doctor,
        prescription_id=prescription_id,
        reason=req.rejection_reason
    )


@router.get("/prescriptions/{prescription_id}/download-pdf")
def download_certified_pdf(
    prescription_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Download certified, doctor-signed prescription PDF stamped with verification QR code."""
    prescription = db.query(Prescription).filter(Prescription.id == prescription_id).first()
    if not prescription:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Prescription not found.")

    if not prescription.signed_pdf_url:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Prescription has not yet been verified and digitally signed by a doctor."
        )

    file_path = prescription.signed_pdf_url
    if not os.path.exists(file_path):
        alt_path = os.path.join(settings.BASE_DIR, file_path)
        if os.path.exists(alt_path):
            file_path = alt_path
        else:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Signed PDF file not found on disk.")

    return FileResponse(
        path=file_path,
        filename=f"MediSaarth_Prescription_{prescription_id[:8]}.pdf",
        media_type="application/pdf"
    )


@router.get("/prescriptions/{prescription_id}/verify-integrity")
def verify_prescription_integrity(
    prescription_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Perform tamper detection on a signed prescription by recomputing the canonical payload
    digest and comparing it against the stored SHA-256 hash. Reports whether the prescription
    content has been modified since the doctor's digital signature was applied.
    
    Returns:
        verified (bool): True if content digest matches signed hash
        tamper_detected (bool): True if mismatch detected
        signing_algorithm: Algorithm used (Ed25519 + SHA-256 or fallback)
        public_key_b64: Ed25519 public key for independent verification
    """
    result = verify_prescription_signature(db=db, prescription_id=prescription_id)
    return result
