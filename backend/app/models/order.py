import uuid
from datetime import datetime, timezone
from enum import Enum
from sqlalchemy import Column, String, Float, Integer, DateTime, Text, ForeignKey, Index
from sqlalchemy.orm import relationship
from app.database import Base


def generate_uuid() -> str:
    return str(uuid.uuid4())


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class OrderStatus(str, Enum):
    PENDING = "PENDING"
    PROCESSING = "PROCESSING"
    DISPATCHED = "DISPATCHED"
    DELIVERED = "DELIVERED"
    CANCELLED = "CANCELLED"


class PaymentStatus(str, Enum):
    PAID = "PAID"
    PENDING = "PENDING"
    REFUNDED = "REFUNDED"


class PaymentMethod(str, Enum):
    UPI = "UPI"
    ONLINE = "ONLINE"
    COD = "COD"
    INSURANCE = "INSURANCE"


class Order(Base):
    __tablename__ = "orders"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    order_number = Column(String(50), unique=True, index=True, nullable=False)
    patient_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), index=True, nullable=True)
    customer_name = Column(String(200), nullable=False)
    customer_email = Column(String(200), nullable=True)
    customer_phone = Column(String(50), nullable=True)
    shipping_address = Column(Text, nullable=False)
    prescription_id = Column(String(36), ForeignKey("prescriptions.id", ondelete="SET NULL"), nullable=True)

    # Store Linkage
    store_id = Column(String(60), ForeignKey("stores.id", ondelete="SET NULL"), index=True, nullable=True)
    store_name = Column(String(200), nullable=True)

    # Doctor Referral / Clinical Order Linkage
    doctor_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), index=True, nullable=True)
    doctor_name = Column(String(200), nullable=True)
    doctor_registration = Column(String(100), nullable=True)
    order_source = Column(String(50), default="PATIENT", nullable=False)  # "PATIENT", "DOCTOR", "ADMIN"

    status = Column(String(30), default=OrderStatus.PENDING.value, index=True, nullable=False)
    payment_status = Column(String(30), default=PaymentStatus.PAID.value, index=True, nullable=False)
    payment_method = Column(String(50), default=PaymentMethod.ONLINE.value, nullable=False)
    total_amount = Column(Float, default=0.0, nullable=False)
    tracking_number = Column(String(100), nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now, nullable=False)

    # Relationships
    patient = relationship("User", foreign_keys=[patient_id])
    prescription = relationship("Prescription", foreign_keys=[prescription_id])
    store = relationship("Store", foreign_keys=[store_id])
    doctor = relationship("User", foreign_keys=[doctor_id])
    items = relationship("OrderItem", back_populates="order", cascade="all, delete-orphan", order_by="OrderItem.created_at.asc()")


class OrderItem(Base):
    __tablename__ = "order_items"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    order_id = Column(String(36), ForeignKey("orders.id", ondelete="CASCADE"), index=True, nullable=False)
    medicine_id = Column(String(36), ForeignKey("medicines.id", ondelete="SET NULL"), nullable=True)
    medicine_name = Column(String(200), nullable=False)
    dosage_form = Column(String(50), nullable=True)
    strength = Column(String(50), nullable=True)
    batch_number = Column(String(100), nullable=True)
    quantity = Column(Integer, default=1, nullable=False)
    unit_price = Column(Float, default=0.0, nullable=False)
    total_price = Column(Float, default=0.0, nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    # Relationships
    order = relationship("Order", back_populates="items")
    medicine = relationship("Medicine", foreign_keys=[medicine_id])
