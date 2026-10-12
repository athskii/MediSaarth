import uuid
from datetime import datetime, timezone
from enum import Enum
from sqlalchemy import Column, String, Text, DateTime, Index
from app.database import Base


def generate_uuid() -> str:
    return str(uuid.uuid4())


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class InteractionSeverity(str, Enum):
    MINOR = "MINOR"
    MODERATE = "MODERATE"
    SEVERE = "SEVERE"
    CONTRAINDICATED = "CONTRAINDICATED"


class DrugInteraction(Base):
    __tablename__ = "drug_interactions"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    drug_a_salt = Column(String(150), index=True, nullable=False)
    drug_b_salt = Column(String(150), index=True, nullable=False)
    severity = Column(String(20), index=True, nullable=False)
    description = Column(Text, nullable=False)
    mechanism = Column(Text, nullable=True)
    management_advice = Column(Text, nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    __table_args__ = (
        Index("idx_drug_interaction_pair", "drug_a_salt", "drug_b_salt"),
    )
