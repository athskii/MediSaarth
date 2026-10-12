from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field, ConfigDict
from app.schemas.medicine import MedicineResponse
from app.schemas.interaction import InteractionCheckResponse


class MedicineCompareRequest(BaseModel):
    medicine_ids: List[str] = Field(
        ...,
        min_length=2,
        max_length=4,
        description="List of 2 to 4 unique medicine IDs to compare side-by-side"
    )


class ComparisonMetric(BaseModel):
    metric_name: str
    category: str
    values: Dict[str, Any]
    has_difference: bool


class MedicineComparisonSummary(BaseModel):
    is_same_active_ingredient: bool
    is_same_strength: bool
    is_same_dosage_form: bool
    is_bioequivalent_substitutable: bool
    cheapest_medicine_id: str
    cheapest_brand_name: str
    cheapest_unit_price: float
    highest_price_medicine_id: str
    highest_price_brand_name: str
    highest_unit_price: float
    max_savings_percentage: float
    savings_per_unit: float
    key_differences: List[str]
    clinical_verdict: str


class MedicineCompareResponse(BaseModel):
    medicines: List[MedicineResponse]
    matrix: List[ComparisonMetric]
    summary: MedicineComparisonSummary
    interactions: InteractionCheckResponse
    disclaimer: str

    model_config = ConfigDict(from_attributes=True)
