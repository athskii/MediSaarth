from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.schemas.reminder import (
    ReminderCreate,
    ReminderUpdate,
    DoseLogCreate,
    ReminderResponse,
    ReminderLogResponse,
    AdherenceStatsResponse
)
from app.services.auth_service import get_current_user
from app.services.reminder_service import (
    create_reminder,
    get_user_reminders,
    update_reminder,
    delete_reminder,
    log_dose_action,
    get_user_adherence_stats,
    serialize_reminder
)
from app.models.reminder import MedicineReminder

router = APIRouter(prefix="/reminders", tags=["Medication Adherence Reminders"])


@router.post("", response_model=ReminderResponse, status_code=status.HTTP_201_CREATED)
def create_reminder_endpoint(
    req: ReminderCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Create a new medication adherence reminder schedule."""
    return create_reminder(db=db, user=current_user, req=req)


@router.get("", response_model=List[ReminderResponse])
def get_my_reminders(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieve all adherence reminders for the authenticated patient."""
    return get_user_reminders(db=db, user=current_user)


@router.get("/stats", response_model=AdherenceStatsResponse)
@router.get("/analytics/adherence", response_model=AdherenceStatsResponse)
def get_adherence_statistics(
    days: int = 30,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieve patient medication adherence compliance rates and patient score badge."""
    return get_user_adherence_stats(db=db, user=current_user)




@router.get("/{reminder_id}", response_model=ReminderResponse)
def get_reminder_by_id(
    reminder_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieve a specific reminder schedule and recent dose intake history."""
    reminder = db.query(MedicineReminder).filter(
        MedicineReminder.id == reminder_id,
        MedicineReminder.user_id == current_user.id
    ).first()
    if not reminder:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reminder not found.")
    return serialize_reminder(reminder)


@router.put("/{reminder_id}", response_model=ReminderResponse)
def update_reminder_endpoint(
    reminder_id: str,
    req: ReminderUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Update reminder schedule properties."""
    return update_reminder(db=db, user=current_user, reminder_id=reminder_id, req=req)


@router.delete("/{reminder_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_reminder_endpoint(
    reminder_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Delete a reminder schedule and its logs."""
    delete_reminder(db=db, user=current_user, reminder_id=reminder_id)
    return None


@router.post("/{reminder_id}/log", response_model=ReminderLogResponse)
def log_dose_endpoint(
    reminder_id: str,
    req: DoseLogCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Record adherence intake action (TAKEN, SKIPPED, or MISSED) with optional patient note."""
    return log_dose_action(db=db, user=current_user, reminder_id=reminder_id, req=req)
