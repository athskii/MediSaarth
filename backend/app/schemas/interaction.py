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
    dataset_source: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class DuplicateIngredientWarning(BaseModel):
    salt_name: str
    medicines: List[str]
    warning: str


class UnmatchedPairReport(BaseModel):
    drug_a_name: str
    drug_b_name: str
    status: str = "No interaction found in dataset"


class InteractionCheckResponse(BaseModel):
    total_drugs_analyzed: int
    evaluated_pairs_count: int = 0
    total_interactions_found: int
    highest_severity: Optional[str] = None
    safety_status: str  # SAFE | CAUTION | HIGH_RISK | CONTRAINDICATED | INSUFFICIENT_DATA
    interactions: List[PairInteractionResult] = []
    duplicate_ingredients: List[DuplicateIngredientWarning] = []
    unmatched_pairs: List[UnmatchedPairReport] = []
    clinical_advisory: str
    dataset_version: Optional[str] = None
    dataset_source: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

