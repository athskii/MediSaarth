from datetime import date, datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field, ConfigDict
from app.schemas.medicine import MedicineResponse, MedicineBatchResponse


class ScanPayloadRequest(BaseModel):
    payload: str = Field(..., min_length=2, description="Scanned barcode string, GS1 DataMatrix payload, or URL")
    format: Optional[str] = Field(None, description="e.g. DATA_MATRIX, QR_CODE, EAN_13, CODE_128")


class ScanLookupResponse(BaseModel):
    payload_type: str
    raw_payload: str
    gtin: Optional[str] = None
    batch_number: Optional[str] = None
    expiry_date: Optional[date] = None
    serial_number: Optional[str] = None
    medicine: Optional[MedicineResponse] = None
    batch: Optional[MedicineBatchResponse] = None
    safety_status: str  # VALID, EXPIRING_SOON, EXPIRED, RECALLED, UNREGISTERED
    verification_classification: str = "INCONCLUSIVE"  # VALID, EXPIRED, RECALLED, INCONCLUSIVE
    counterfeit_risk: str  # LOW_AUTHENTIC, OFFICIAL_RECALL, HIGH_UNKNOWN_CODE
    safety_alert: str
    is_expired: bool = False
    days_until_expiry: Optional[int] = None
    action_shortcuts: Dict[str, Any] = {}

    model_config = ConfigDict(from_attributes=True)


class RxPublicVerificationResponse(BaseModel):
    prescription_id: str
    is_valid: bool
    status: str
    patient_name: str
    doctor_name: str
    doctor_reg_no: str
    doctor_specialization: str
    doctor_hospital: Optional[str] = None
    verified_at: Optional[datetime] = None
    signature_hash: Optional[str] = None
    medicines: List[str] = []
    verification_message: str

    model_config = ConfigDict(from_attributes=True)
