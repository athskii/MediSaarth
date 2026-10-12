import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Float, Integer, Boolean, DateTime, Date, Text, ForeignKey, Index
from sqlalchemy.orm import relationship
from app.database import Base


def generate_uuid() -> str:
    return str(uuid.uuid4())


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Medicine(Base):
    __tablename__ = "medicines"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    brand_name = Column(String(200), index=True, nullable=False)
    generic_name = Column(String(255), index=True, nullable=False)
    composition = Column(String(255), index=True, nullable=False)
    normalized_salt = Column(String(255), index=True, nullable=False)
    dosage_form = Column(String(50), index=True, nullable=False)
    strength = Column(String(100), nullable=False)
    manufacturer = Column(String(200), nullable=False)
    mrp = Column(Float, nullable=False)
    pack_size = Column(String(50), nullable=False)
    unit_price = Column(Float, index=True, nullable=False)
    prescription_required = Column(Boolean, default=True, nullable=False)
    schedule_category = Column(String(50), default="Schedule H", nullable=False)
    gtin = Column(String(14), unique=True, index=True, nullable=True)
    barcode = Column(String(50), index=True, nullable=True)
    uses = Column(Text, nullable=False)
    side_effects = Column(Text, nullable=False)
    contraindications = Column(Text, nullable=False)
    storage_instructions = Column(String(255), default="Store below 25°C in a dry place", nullable=False)
    verification_status = Column(String(50), default="VERIFIED", index=True, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now, nullable=False)

    # Relationships
    batches = relationship("MedicineBatch", back_populates="medicine", cascade="all, delete-orphan")
    audit_logs = relationship("MedicineAuditLog", back_populates="medicine", cascade="all, delete-orphan")

    __table_args__ = (
        Index("idx_medicine_salt_strength_form", "normalized_salt", "strength", "dosage_form"),
    )


class MedicineBatch(Base):
    __tablename__ = "medicine_batches"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    medicine_id = Column(String(36), ForeignKey("medicines.id", ondelete="CASCADE"), index=True, nullable=False)
    batch_number = Column(String(50), index=True, nullable=False)
    gtin = Column(String(14), index=True, nullable=False)
    expiry_date = Column(Date, index=True, nullable=False)
    manufacturing_date = Column(Date, nullable=False)
    stock_quantity = Column(Integer, default=100, nullable=False)
    supplier = Column(String(200), default="Direct Manufacturer", nullable=True)
    reorder_level = Column(Integer, default=20, nullable=False)
    is_recalled = Column(Boolean, default=False, nullable=False)
    recall_reason = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    # Relationship
    medicine = relationship("Medicine", back_populates="batches")


class MedicineAuditLog(Base):
    __tablename__ = "medicine_audit_logs"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    medicine_id = Column(String(36), ForeignKey("medicines.id", ondelete="SET NULL"), nullable=True, index=True)
    medicine_name = Column(String(200), nullable=True)
    action = Column(String(50), nullable=False, index=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    user_email = Column(String(255), nullable=True)
    user_name = Column(String(255), nullable=True)
    details = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False, index=True)

    # Relationship
    medicine = relationship("Medicine", back_populates="audit_logs")

