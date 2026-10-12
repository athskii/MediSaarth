from datetime import date, datetime
from typing import Optional, List
from pydantic import BaseModel, Field, ConfigDict


class ReminderCreate(BaseModel):
    medicine_name: str = Field(..., min_length=2, max_length=200)
    dosage: str = Field(..., min_length=1, max_length=100)
    reminder_times: List[str] = Field(..., min_length=1, description="Array of 24h format times, e.g. ['08:00', '20:00']")
    meal_relation: str = Field("AFTER_FOOD", description="BEFORE_FOOD, AFTER_FOOD, WITH_FOOD, EMPTY_STOMACH")
    start_date: date
    end_date: Optional[date] = None
    medicine_id: Optional[str] = None
    prescription_id: Optional[str] = None


class ReminderUpdate(BaseModel):
    dosage: Optional[str] = None
    reminder_times: Optional[List[str]] = None
    meal_relation: Optional[str] = None
    end_date: Optional[date] = None
    is_active: Optional[bool] = None


class DoseLogCreate(BaseModel):
    status: str = Field("TAKEN", description="TAKEN, SKIPPED, or MISSED")
    notes: Optional[str] = None
    scheduled_time: Optional[datetime] = None


class ReminderLogResponse(BaseModel):
    id: str
    scheduled_time: datetime
    status: str
    responded_at: Optional[datetime] = None
    notes: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class ReminderResponse(BaseModel):
    id: str
    user_id: str
    medicine_name: str
    dosage: str
    reminder_times: List[str]
    meal_relation: str
    start_date: date
    end_date: Optional[date] = None
    is_active: bool
    created_at: datetime
    next_dose: Optional[str] = None
    recent_logs: List[ReminderLogResponse] = []

    model_config = ConfigDict(from_attributes=True)


class AdherenceStatsResponse(BaseModel):
    total_doses_scheduled: int
    total_taken: int
    total_skipped: int
    total_missed: int
    adherence_rate_percentage: float
    active_reminders_count: int
    adherence_badge: str  # EXCELLENT (>=90%), GOOD (>=75%), NEEDS_IMPROVEMENT (>=50%), CRITICAL (<50%)

    model_config = ConfigDict(from_attributes=True)
