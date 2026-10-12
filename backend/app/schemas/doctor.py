from datetime import datetime
from typing import Optional, Dict
from pydantic import BaseModel, Field, ConfigDict
from app.models.prescription import ItemVerificationStatus
from app.schemas.prescription import PrescriptionResponse
from app.schemas.interaction import InteractionCheckResponse


class ItemReviewActionRequest(BaseModel):
    action: str = Field(..., description="APPROVED, MODIFIED, or REJECTED")
    doctor_comment: Optional[str] = None
    substitute_medicine_id: Optional[str] = None
    doctor_substitute_id: Optional[str] = None
    dosage: Optional[str] = None
    frequency: Optional[str] = None
    duration: Optional[str] = None
    instructions: Optional[str] = None


class VerifyAndSignRequest(BaseModel):
    doctor_notes: Optional[str] = Field(None, description="Clinical summary and advice for patient")
    seal_notes: Optional[str] = Field(None, description="Alternative alias for doctor notes")



class RejectPrescriptionRequest(BaseModel):
    rejection_reason: str = Field(..., min_length=5, description="Clinical explanation for prescription rejection")


class DoctorQueueItemResponse(BaseModel):
    prescription: PrescriptionResponse
    safety_interactions: InteractionCheckResponse
    pending_items: int
    approved_items: int
    modified_items: int
    rejected_items: int

    model_config = ConfigDict(from_attributes=True)


class VerifyAndSignResponse(BaseModel):
    prescription_id: str
    status: str
    signature_hash: str
    verified_at: datetime
    signed_pdf_url: str
    doctor_name: str
    doctor_reg_no: str

    model_config = ConfigDict(from_attributes=True)
