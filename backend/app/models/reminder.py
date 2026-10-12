import uuid
from datetime import datetime, timezone, date
from enum import Enum
from sqlalchemy import Column, String, Boolean, DateTime, Date, Text, ForeignKey, Index
from sqlalchemy.orm import relationship
from app.database import Base


def generate_uuid() -> str:
    return str(uuid.uuid4())


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class DoseStatus(str, Enum):
    PENDING = "PENDING"
    NOTIFIED = "NOTIFIED"
    TAKEN = "TAKEN"
    SKIPPED = "SKIPPED"
    MISSED = "MISSED"


class MealRelation(str, Enum):
    BEFORE_FOOD = "BEFORE_FOOD"
    AFTER_FOOD = "AFTER_FOOD"
    WITH_FOOD = "WITH_FOOD"
    EMPTY_STOMACH = "EMPTY_STOMACH"


class MedicineReminder(Base):
    __tablename__ = "medicine_reminders"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    prescription_id = Column(String(36), ForeignKey("prescriptions.id", ondelete="SET NULL"), index=True, nullable=True)
    medicine_id = Column(String(36), ForeignKey("medicines.id", ondelete="SET NULL"), nullable=True)
    medicine_name = Column(String(200), nullable=False)
    dosage = Column(String(100), nullable=False)
    reminder_times = Column(Text, nullable=False)  # JSON array e.g. ["08:00", "20:00"]
    meal_relation = Column(String(50), default=MealRelation.AFTER_FOOD.value, nullable=False)
    start_date = Column(Date, nullable=False)
    end_date = Column(Date, nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now, nullable=False)

    # Relationships
    user = relationship("User")
    prescription = relationship("Prescription")
    medicine = relationship("Medicine")
    logs = relationship("ReminderLog", back_populates="reminder", cascade="all, delete-orphan", order_by="ReminderLog.scheduled_time.desc()")


class ReminderLog(Base):
    __tablename__ = "reminder_logs"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    reminder_id = Column(String(36), ForeignKey("medicine_reminders.id", ondelete="CASCADE"), index=True, nullable=False)
    scheduled_time = Column(DateTime, nullable=False, index=True)
    status = Column(String(20), default=DoseStatus.PENDING.value, index=True, nullable=False)
    responded_at = Column(DateTime, nullable=True)
    notes = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    # Relationship
    reminder = relationship("MedicineReminder", back_populates="logs")
