from typing import Optional, List
from pydantic import BaseModel, Field, ConfigDict
from app.models.interaction import InteractionSeverity


class InteractionCheckRequest(BaseModel):
    medicine_ids: Optional[List[str]] = Field(default=[], description="List of medicine catalog IDs")
    salt_names: Optional[List[str]] = Field(default=[], description="List of active pharmaceutical salt names")


class PairInteractionResult(BaseModel):
    drug_a_name: str
    drug_b_name: str
    drug_a_salt: str
    drug_b_salt: str
    severity: str
    description: str
    mechanism: Optional[str] = None
    management_advice: str

    model_config = ConfigDict(from_attributes=True)


class InteractionCheckResponse(BaseModel):
    total_drugs_analyzed: int
    total_interactions_found: int
    highest_severity: Optional[str] = None
    safety_status: str  # SAFE | CAUTION | HIGH_RISK | CONTRAINDICATED | INSUFFICIENT_DATA
    interactions: List[PairInteractionResult] = []
    clinical_advisory: str
    dataset_version: Optional[str] = None
    dataset_source: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

