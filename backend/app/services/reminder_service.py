import json
import re
from datetime import datetime, timezone, date, timedelta, time
from typing import List, Optional
from sqlalchemy.orm import Session
from fastapi import HTTPException, status

from app.models.user import User
from app.models.reminder import (
    MedicineReminder,
    ReminderLog,
    DoseStatus,
    MealRelation
)
from app.models.prescription import Prescription, PrescriptionStatus
from app.schemas.reminder import (
    ReminderCreate,
    ReminderUpdate,
    DoseLogCreate,
    ReminderLogResponse,
    ReminderResponse,
    AdherenceStatsResponse
)


def validate_time_format(time_str: str) -> bool:
    """Validate that string is in 24-hour HH:MM format."""
    return bool(re.match(r"^([01]\d|2[0-3]):([0-5]\d)$", time_str.strip()))


def calculate_next_dose(times_list: List[str]) -> Optional[str]:
    """Calculate the next upcoming dose time relative to current local time."""
    if not times_list:
        return None

    now = datetime.now()
    current_time_str = now.strftime("%H:%M")

    # Find the earliest time today that is greater than current_time_str
    sorted_times = sorted(times_list)
    for t in sorted_times:
        if t > current_time_str:
            return f"Today at {t}"

    # If all times today have passed, the next dose is the first time tomorrow
    return f"Tomorrow at {sorted_times[0]}"


def serialize_reminder(r: MedicineReminder) -> ReminderResponse:
    try:
        times_parsed = json.loads(r.reminder_times)
    except Exception:
        times_parsed = [r.reminder_times]

    recent_logs_out = []
    for l in r.logs[:5]:
        recent_logs_out.append(ReminderLogResponse.model_validate(l))

    return ReminderResponse(
        id=r.id,
        user_id=r.user_id,
        medicine_name=r.medicine_name,
        dosage=r.dosage,
        reminder_times=times_parsed,
        meal_relation=r.meal_relation,
        start_date=r.start_date,
        end_date=r.end_date,
        is_active=r.is_active,
        created_at=r.created_at,
        next_dose=calculate_next_dose(times_parsed) if r.is_active else "Schedule Paused",
        recent_logs=recent_logs_out
    )


def create_reminder(db: Session, user: User, req: ReminderCreate) -> ReminderResponse:
    """Create a new medication adherence reminder schedule."""
    # Validate reminder times
    for t in req.reminder_times:
        if not validate_time_format(t):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid time format '{t}'. Must be in 24-hour HH:MM format (e.g. '08:00', '20:30')."
            )

    # If linked to a prescription, verify prescription exists
    if req.prescription_id:
        rx = db.query(Prescription).filter(Prescription.id == req.prescription_id).first()
        if not rx:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Linked prescription not found.")

    times_json = json.dumps(sorted(list(set(req.reminder_times))))

    reminder = MedicineReminder(
        user_id=user.id,
        prescription_id=req.prescription_id,
        medicine_id=req.medicine_id,
        medicine_name=req.medicine_name.strip(),
        dosage=req.dosage.strip(),
        reminder_times=times_json,
        meal_relation=req.meal_relation,
        start_date=req.start_date,
        end_date=req.end_date,
        is_active=True
    )
    db.add(reminder)
    db.flush()

    # Seed initial pending dose log for today
    today_date = date.today()
    for t_str in sorted(list(set(req.reminder_times))):
        hh, mm = map(int, t_str.split(":"))
        scheduled_dt = datetime.combine(today_date, time(hh, mm))
        log = ReminderLog(
            reminder_id=reminder.id,
            scheduled_time=scheduled_dt,
            status=DoseStatus.PENDING.value
        )
        db.add(log)

    db.commit()
    db.refresh(reminder)
    return serialize_reminder(reminder)


def get_user_reminders(db: Session, user: User) -> List[ReminderResponse]:
    """Retrieve all adherence reminders for the patient."""
    reminders = (
        db.query(MedicineReminder)
        .filter(MedicineReminder.user_id == user.id)
        .order_by(MedicineReminder.is_active.desc(), MedicineReminder.created_at.desc())
        .all()
    )
    return [serialize_reminder(r) for r in reminders]


def update_reminder(db: Session, user: User, reminder_id: str, req: ReminderUpdate) -> ReminderResponse:
    """Update reminder schedule properties."""
    reminder = db.query(MedicineReminder).filter(
        MedicineReminder.id == reminder_id,
        MedicineReminder.user_id == user.id
    ).first()
    if not reminder:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reminder not found.")

    if req.dosage:
        reminder.dosage = req.dosage.strip()

    if req.reminder_times:
        for t in req.reminder_times:
            if not validate_time_format(t):
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Invalid time format '{t}'.")
        reminder.reminder_times = json.dumps(sorted(list(set(req.reminder_times))))

    if req.meal_relation:
        reminder.meal_relation = req.meal_relation

    if req.end_date is not None:
        reminder.end_date = req.end_date

    if req.is_active is not None:
        reminder.is_active = req.is_active

    db.commit()
    db.refresh(reminder)
    return serialize_reminder(reminder)


def delete_reminder(db: Session, user: User, reminder_id: str):
    """Delete a reminder schedule and its historical logs."""
    reminder = db.query(MedicineReminder).filter(
        MedicineReminder.id == reminder_id,
        MedicineReminder.user_id == user.id
    ).first()
    if not reminder:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reminder not found.")

    db.delete(reminder)
    db.commit()


def log_dose_action(db: Session, user: User, reminder_id: str, req: DoseLogCreate) -> ReminderLogResponse:
    """Record patient adherence action: dose TAKEN, SKIPPED, or MISSED."""
    reminder = db.query(MedicineReminder).filter(
        MedicineReminder.id == reminder_id,
        MedicineReminder.user_id == user.id
    ).first()
    if not reminder:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reminder not found.")

    status_val = req.status.upper().strip()
    if status_val not in [DoseStatus.TAKEN.value, DoseStatus.SKIPPED.value, DoseStatus.MISSED.value]:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Status must be TAKEN, SKIPPED, or MISSED.")

    sched_time = req.scheduled_time or datetime.now(timezone.utc)
    now_utc = datetime.now(timezone.utc)

    log = ReminderLog(
        reminder_id=reminder.id,
        scheduled_time=sched_time,
        status=status_val,
        responded_at=now_utc,
        notes=req.notes
    )
    db.add(log)
    db.commit()
    db.refresh(log)
    return ReminderLogResponse.model_validate(log)


def get_user_adherence_stats(db: Session, user: User) -> AdherenceStatsResponse:
    """Compute overall adherence compliance rates and patient score badge."""
    user_reminders = db.query(MedicineReminder).filter(MedicineReminder.user_id == user.id).all()
    reminder_ids = [r.id for r in user_reminders]

    active_cnt = sum(1 for r in user_reminders if r.is_active)

    if not reminder_ids:
        return AdherenceStatsResponse(
            total_doses_scheduled=0,
            total_taken=0,
            total_skipped=0,
            total_missed=0,
            adherence_rate_percentage=100.0,
            active_reminders_count=0,
            adherence_badge="EXCELLENT"
        )

    logs = db.query(ReminderLog).filter(ReminderLog.reminder_id.in_(reminder_ids)).all()

    taken = sum(1 for l in logs if l.status == DoseStatus.TAKEN.value)
    skipped = sum(1 for l in logs if l.status == DoseStatus.SKIPPED.value)
    missed = sum(1 for l in logs if l.status == DoseStatus.MISSED.value)
    evaluated = taken + skipped + missed

    adherence_pct = round((taken / evaluated) * 100, 1) if evaluated > 0 else 100.0

    if adherence_pct >= 90.0:
        badge = "EXCELLENT"
    elif adherence_pct >= 75.0:
        badge = "GOOD"
    elif adherence_pct >= 50.0:
        badge = "NEEDS_IMPROVEMENT"
    else:
        badge = "CRITICAL"

    return AdherenceStatsResponse(
        total_doses_scheduled=len(logs),
        total_taken=taken,
        total_skipped=skipped,
        total_missed=missed,
        adherence_rate_percentage=adherence_pct,
        active_reminders_count=active_cnt,
        adherence_badge=badge
    )
