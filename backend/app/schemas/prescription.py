from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field, ConfigDict
from app.schemas.medicine import MedicineResponse


class PrescriptionItemBase(BaseModel):
    medicine_name: str
    dosage: str
    frequency: str
    duration: str
    instructions: Optional[str] = None


class PrescriptionItemUpdate(BaseModel):
    id: str
    medicine_name: str
    dosage: str
    frequency: str
    duration: str
    instructions: Optional[str] = None
    matched_medicine_id: Optional[str] = None


class PrescriptionItemResponse(PrescriptionItemBase):
    id: str
    prescription_id: str
    matched_medicine_id: Optional[str] = None
    raw_extracted_text: str
    ocr_confidence: Optional[float] = None
    verification_status: str
    doctor_substitute_id: Optional[str] = None
    doctor_comment: Optional[str] = None
    matched_medicine: Optional[MedicineResponse] = None
    top_candidates: List[Dict[str, Any]] = []

    model_config = ConfigDict(from_attributes=True)


class PrescriptionUploadResponse(BaseModel):
    id: str
    patient_id: str
    patient_name: Optional[str] = None
    patient_email: Optional[str] = None
    image_url: str
    status: str
    ocr_raw_text: Optional[str] = None
    ocr_confidence_score: Optional[float] = None
    patient_notes: Optional[str] = None
    items: List[PrescriptionItemResponse] = []
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class PrescriptionResponse(BaseModel):
    id: str
    patient_id: str
    patient_name: str
    patient_email: str
    assigned_doctor_id: Optional[str] = None
    assigned_doctor_name: Optional[str] = None
    image_url: str
    status: str
    ocr_raw_text: Optional[str] = None
    ocr_confidence_score: Optional[float] = None
    patient_notes: Optional[str] = None
    doctor_notes: Optional[str] = None
    signature_hash: Optional[str] = None
    signed_pdf_url: Optional[str] = None
    verified_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    items: List[PrescriptionItemResponse] = []

    model_config = ConfigDict(from_attributes=True)


class PrescriptionItemBatchUpdateRequest(BaseModel):
    items: List[PrescriptionItemUpdate]
    patient_notes: Optional[str] = None
