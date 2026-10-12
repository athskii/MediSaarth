import uuid
from datetime import datetime, timezone
from enum import Enum
from sqlalchemy import Column, String, Boolean, DateTime, ForeignKey, Text, Float, Integer
from sqlalchemy.orm import relationship
from app.database import Base


def generate_uuid() -> str:
    return str(uuid.uuid4())


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class StoreType(str, Enum):
    JAN_AUSHADHI = "JAN_AUSHADHI"
    RETAIL_PHARMACY = "RETAIL_PHARMACY"
    HOSPITAL_PHARMACY = "HOSPITAL_PHARMACY"


class ReservationStatus(str, Enum):
    PENDING = "PENDING"
    DISPENSED = "DISPENSED"
    CANCELLED = "CANCELLED"
    EXPIRED = "EXPIRED"


class Store(Base):
    __tablename__ = "stores"

    id = Column(String(60), primary_key=True, default=generate_uuid)
    name = Column(String(200), nullable=False)
    store_type = Column(String(50), default=StoreType.JAN_AUSHADHI.value, nullable=False)
    is_jan_aushadhi = Column(Boolean, default=True, nullable=False)
    is_24x7 = Column(Boolean, default=False, nullable=False)
    license_number = Column(String(100), nullable=False)
    rating = Column(Float, default=4.8, nullable=False)
    reviews_count = Column(Integer, default=120, nullable=False)
    city = Column(String(100), nullable=False)
    locality = Column(String(150), nullable=False)
    address = Column(Text, nullable=False)
    pincode = Column(String(20), default="400001", nullable=False)
    phone = Column(String(50), nullable=False)
    whatsapp = Column(String(50), nullable=True)
    timings = Column(String(100), default="8:30 AM – 9:30 PM", nullable=False)
    latitude = Column(Float, default=19.0760, nullable=False)
    longitude = Column(Float, default=72.8777, nullable=False)
    distance_km = Column(Float, default=1.0, nullable=False)
    discount_description = Column(String(255), default="Up to 80% subsidized Jan Aushadhi generic pricing", nullable=False)
    home_delivery = Column(Boolean, default=True, nullable=False)
    generic_stock_ratio = Column(Float, default=0.95, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)

    # Manager / Login linkage
    user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    manager_name = Column(String(150), default="Licensed Pharmacist", nullable=False)
    manager_email = Column(String(255), nullable=True)

    created_at = Column(DateTime, default=utc_now, nullable=False)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now, nullable=False)

    # Relationships
    user = relationship("User", foreign_keys=[user_id])
    reservations = relationship("StoreReservation", back_populates="store", cascade="all, delete-orphan")
    inventories = relationship("StoreInventory", back_populates="store", cascade="all, delete-orphan")


class StoreReservation(Base):
    __tablename__ = "store_reservations"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    store_id = Column(String(60), ForeignKey("stores.id", ondelete="CASCADE"), nullable=False)
    reservation_code = Column(String(30), unique=True, index=True, nullable=False)
    medicine_name = Column(String(200), nullable=False)
    quantity = Column(Integer, default=1, nullable=False)
    patient_name = Column(String(150), default="Patient", nullable=False)
    patient_phone = Column(String(50), default="+91 98765 43210", nullable=False)
    status = Column(String(30), default=ReservationStatus.PENDING.value, nullable=False)
    is_doctor_referral = Column(Boolean, default=False, nullable=False)
    doctor_registration = Column(String(100), nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)
    dispensed_at = Column(DateTime, nullable=True)

    store = relationship("Store", back_populates="reservations")


class StoreInventory(Base):
    __tablename__ = "store_inventories"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    store_id = Column(String(60), ForeignKey("stores.id", ondelete="CASCADE"), nullable=False)
    medicine_id = Column(String(36), ForeignKey("medicines.id", ondelete="CASCADE"), nullable=True)
    medicine_name = Column(String(200), nullable=False)
    stock_quantity = Column(Integer, default=50, nullable=False)
    stock_status = Column(String(30), default="IN_STOCK", nullable=False)
    batch_number = Column(String(100), default="CDSCO-2026-X1", nullable=False)
    unit_price = Column(Float, default=30.0, nullable=False)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now, nullable=False)

    store = relationship("Store", back_populates="inventories")
