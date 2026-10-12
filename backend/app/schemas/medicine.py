from datetime import datetime, date
from typing import Optional, List
from pydantic import BaseModel, Field, ConfigDict


class MedicineBase(BaseModel):
    brand_name: str = Field(..., max_length=200)
    generic_name: str = Field(..., max_length=255)
    composition: str = Field(..., max_length=255)
    normalized_salt: str = Field(..., max_length=255)
    dosage_form: str = Field(..., max_length=50)
    strength: str = Field(..., max_length=100)
    manufacturer: str = Field(..., max_length=200)
    mrp: float = Field(..., gt=0)
    pack_size: str = Field(..., max_length=50)
    unit_price: float = Field(..., gt=0)
    prescription_required: bool = True
    schedule_category: str = "Schedule H"
    gtin: Optional[str] = None
    barcode: Optional[str] = None
    uses: str
    side_effects: str
    contraindications: str
    storage_instructions: str = "Store below 25°C in a dry place"


class MedicineCreate(MedicineBase):
    pass


class MedicineUpdate(BaseModel):
    brand_name: Optional[str] = None
    generic_name: Optional[str] = None
    composition: Optional[str] = None
    normalized_salt: Optional[str] = None
    dosage_form: Optional[str] = None
    strength: Optional[str] = None
    manufacturer: Optional[str] = None
    mrp: Optional[float] = None
    pack_size: Optional[str] = None
    unit_price: Optional[float] = None
    prescription_required: Optional[bool] = None
    schedule_category: Optional[str] = None
    gtin: Optional[str] = None
    barcode: Optional[str] = None
    uses: Optional[str] = None
    side_effects: Optional[str] = None
    contraindications: Optional[str] = None
    storage_instructions: Optional[str] = None
    is_active: Optional[bool] = None


class MedicineBatchResponse(BaseModel):
    id: str
    batch_number: str
    gtin: str
    expiry_date: date
    manufacturing_date: date
    is_recalled: bool
    recall_reason: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class MedicineResponse(MedicineBase):
    id: str
    is_active: bool
    created_at: datetime
    batches: List[MedicineBatchResponse] = []

    model_config = ConfigDict(from_attributes=True)


class GenericAlternativeItem(BaseModel):
    id: str
    brand_name: str
    generic_name: str
    manufacturer: str
    mrp: float
    pack_size: str
    unit_price: float
    is_cheaper: bool
    savings_percentage: float
    savings_amount_per_unit: float
    prescription_required: bool
    schedule_category: str

    model_config = ConfigDict(from_attributes=True)


class GenericAlternativesResponse(BaseModel):
    reference_medicine: MedicineResponse
    normalized_salt: str
    strength: str
    dosage_form: str
    total_alternatives_found: int
    cheapest_alternative: Optional[GenericAlternativeItem] = None
    max_savings_percentage: float = 0.0
    alternatives: List[GenericAlternativeItem]
    clinical_advisory: str


class SearchItem(BaseModel):
    medicine: MedicineResponse
    match_type: str
    match_score: float
    has_cheaper_generic: bool
    cheapest_unit_price: Optional[float] = None
    max_savings_percentage: Optional[float] = None


class SearchResponse(BaseModel):
    query: str
    search_type: str
    total_results: int
    results: List[SearchItem]
