from datetime import datetime
from typing import Optional
from pydantic import BaseModel, EmailStr, Field, ConfigDict
from app.models.user import UserRole, DoctorVerificationStatus


class PatientRegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6, description="Minimum 6 characters password")
    full_name: str = Field(..., min_length=2, max_length=150)
    phone_number: Optional[str] = None


class DoctorRegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6)
    full_name: str = Field(..., min_length=2, max_length=150)
    phone_number: Optional[str] = None
    registration_number: str = Field(..., description="State or National Medical Council registration number")
    medical_council: str = Field(..., description="e.g. Maharashtra Medical Council, Medical Council of India")
    specialization: str = Field(..., description="e.g. General Medicine, Internal Medicine, Cardiology")
    hospital_affiliation: Optional[str] = None
    qualification: str = Field(..., description="e.g. MBBS, MD, MS")


class UserLoginRequest(BaseModel):
    email: EmailStr
    password: str


class DoctorProfileResponse(BaseModel):
    id: str
    registration_number: str
    medical_council: str
    specialization: str
    hospital_affiliation: Optional[str] = None
    qualification: str
    verification_status: str
    reviewed_at: Optional[datetime] = None
    rejection_reason: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class UserResponse(BaseModel):
    id: str
    email: str
    full_name: str
    phone_number: Optional[str] = None
    role: str
    is_active: bool
    created_at: datetime
    doctor_profile: Optional[DoctorProfileResponse] = None

    model_config = ConfigDict(from_attributes=True)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class DoctorVerifyRequest(BaseModel):
    status: DoctorVerificationStatus = Field(..., description="APPROVED or REJECTED")
    rejection_reason: Optional[str] = None


class DoctorPendingItem(BaseModel):
    doctor_profile_id: str
    user_id: str
    full_name: str
    email: str
    phone_number: Optional[str] = None
    registration_number: str
    medical_council: str
    specialization: str
    hospital_affiliation: Optional[str] = None
    qualification: str
    applied_at: datetime

    model_config = ConfigDict(from_attributes=True)
