import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, DateTime, ForeignKey
from app.database import Base


def generate_uuid() -> str:
    return str(uuid.uuid4())


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class AuditLog(Base):
    """System-wide immutable audit trail for security-critical events.
    Records user_id, action, entity_id, and timestamp across login, OCR upload,
    QR scan, and doctor review actions without logging raw sensitive medical text.
    """
    __tablename__ = "audit_logs"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    user_role = Column(String(20), nullable=True)
    action = Column(String(64), nullable=False, index=True)
    entity_type = Column(String(50), nullable=True)
    entity_id = Column(String(64), nullable=True, index=True)
    metadata_summary = Column(String(255), nullable=True)
    timestamp = Column(DateTime, default=utc_now, nullable=False, index=True)
