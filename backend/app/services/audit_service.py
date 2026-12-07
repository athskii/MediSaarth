from datetime import datetime, timezone
from typing import Optional
from sqlalchemy.orm import Session
from app.models.audit import AuditLog


def record_audit_log(
    db: Session,
    action: str,
    user_id: Optional[str] = None,
    user_role: Optional[str] = None,
    entity_type: Optional[str] = None,
    entity_id: Optional[str] = None,
    metadata_summary: Optional[str] = None,
    commit: bool = False,
) -> AuditLog:
    """Append a non-sensitive audit log record to `audit_logs`.
    Never pass raw OCR text, patient notes, or medicine lists into metadata_summary.
    """
    entry = AuditLog(
        user_id=user_id,
        user_role=user_role,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        metadata_summary=(metadata_summary[:255] if metadata_summary else None),
        timestamp=datetime.now(timezone.utc),
    )
    db.add(entry)
    if commit:
        db.commit()
        db.refresh(entry)
    return entry
