import uuid
from datetime import datetime, timezone
from enum import Enum
from sqlalchemy import Column, String, Float, DateTime, Text, ForeignKey, Index
from sqlalchemy.orm import relationship
from app.database import Base


def generate_uuid() -> str:
    return str(uuid.uuid4())


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class PrescriptionStatus(str, Enum):
    DRAFT = "DRAFT"
    PENDING_REVIEW = "PENDING_REVIEW"
    IN_REVIEW = "IN_REVIEW"
    VERIFIED = "VERIFIED"
    MODIFIED = "MODIFIED"
    REJECTED = "REJECTED"


class ItemVerificationStatus(str, Enum):
    PENDING = "PENDING"
    APPROVED = "APPROVED"
    MODIFIED = "MODIFIED"
    REJECTED = "REJECTED"


class Prescription(Base):
    __tablename__ = "prescriptions"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    patient_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    assigned_doctor_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), index=True, nullable=True)
    image_url = Column(String(500), nullable=False)
    status = Column(String(20), default=PrescriptionStatus.PENDING_REVIEW.value, index=True, nullable=False)
    ocr_raw_text = Column(Text, nullable=True)
    ocr_confidence_score = Column(Float, nullable=True)
    patient_notes = Column(Text, nullable=True)
    doctor_notes = Column(Text, nullable=True)
    signature_hash = Column(String(255), nullable=True)
    signed_pdf_url = Column(String(500), nullable=True)
    verified_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now, nullable=False)

    # Relationships
    patient = relationship("User", foreign_keys=[patient_id])
    assigned_doctor = relationship("User", foreign_keys=[assigned_doctor_id])
    items = relationship("PrescriptionItem", back_populates="prescription", cascade="all, delete-orphan", order_by="PrescriptionItem.created_at.asc()")
    audit_logs = relationship("PrescriptionAuditLog", back_populates="prescription", cascade="all, delete-orphan", order_by="PrescriptionAuditLog.timestamp.desc()")


class PrescriptionItem(Base):
    __tablename__ = "prescription_items"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    prescription_id = Column(String(36), ForeignKey("prescriptions.id", ondelete="CASCADE"), index=True, nullable=False)
    matched_medicine_id = Column(String(36), ForeignKey("medicines.id", ondelete="SET NULL"), index=True, nullable=True)
    raw_extracted_text = Column(String(255), nullable=False)
    medicine_name = Column(String(200), nullable=False)
    dosage = Column(String(100), nullable=False)
    frequency = Column(String(100), nullable=False)
    duration = Column(String(100), nullable=False)
    instructions = Column(String(255), nullable=True)
    ocr_confidence = Column(Float, nullable=True)
    verification_status = Column(String(20), default=ItemVerificationStatus.PENDING.value, nullable=False)
    doctor_substitute_id = Column(String(36), ForeignKey("medicines.id", ondelete="SET NULL"), nullable=True)
    doctor_comment = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    # Relationships
    prescription = relationship("Prescription", back_populates="items")
    matched_medicine = relationship("Medicine", foreign_keys=[matched_medicine_id])
    doctor_substitute = relationship("Medicine", foreign_keys=[doctor_substitute_id])


class PrescriptionAuditLog(Base):
    __tablename__ = "prescription_audit_logs"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    prescription_id = Column(String(36), ForeignKey("prescriptions.id", ondelete="CASCADE"), index=True, nullable=False)
    actor_id = Column(String(36), ForeignKey("users.id"), nullable=False)
    actor_role = Column(String(20), nullable=False)
    action = Column(String(100), nullable=False)  # UPLOAD, EDIT_ITEMS, SUBMIT, CLAIM, VERIFY_SIGN, REJECT
    previous_state = Column(Text, nullable=True)  # JSON snapshot
    new_state = Column(Text, nullable=True)       # JSON snapshot
    ip_address = Column(String(50), nullable=True)
    timestamp = Column(DateTime, default=utc_now, nullable=False, index=True)

    # Relationships
    prescription = relationship("Prescription", back_populates="audit_logs")
    actor = relationship("User")
