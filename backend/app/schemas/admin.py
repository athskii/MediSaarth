from datetime import datetime, date
from typing import Optional, List, Any
from pydantic import BaseModel, Field, ConfigDict
from app.schemas.medicine import GenericAlternativeItem


class MedicineOverviewStats(BaseModel):
    total_medicines: int
    available_products: int
    unavailable_products: int
    low_stock_products: int
    expired_batches: int
    nearing_expiry_batches: int
    total_batches: int
    total_stock_units: int


class AdminBatchItem(BaseModel):
    id: str
    medicine_id: str
    batch_number: str
    gtin: str
    expiry_date: date
    manufacturing_date: date
    stock_quantity: int
    supplier: Optional[str] = "Direct Manufacturer"
    reorder_level: int = 20
    is_recalled: bool = False
    recall_reason: Optional[str] = None
    is_expired: bool = False
    is_low_stock: bool = False
    is_nearing_expiry: bool = False
    days_until_expiry: int = 0
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AdminMedicineItem(BaseModel):
    id: str
    brand_name: str
    generic_name: str
    composition: str
    normalized_salt: str
    dosage_form: str
    strength: str
    manufacturer: str
    mrp: float
    pack_size: str
    unit_price: float
    prescription_required: bool
    schedule_category: str
    gtin: Optional[str] = None
    barcode: Optional[str] = None
    uses: str
    side_effects: str
    contraindications: str
    storage_instructions: str
    verification_status: str = "VERIFIED"
    is_active: bool
    created_at: datetime
    updated_at: Optional[datetime] = None
    total_stock: int = 0
    batch_count: int = 0
    has_low_stock: bool = False
    has_expired_batch: bool = False
    has_recalled_batch: bool = False
    alternatives_count: int = 0

    model_config = ConfigDict(from_attributes=True)


class AdminMedicineListResponse(BaseModel):
    items: List[AdminMedicineItem]
    total: int
    page: int
    page_size: int
    total_pages: int


class MedicineAuditLogItem(BaseModel):
    id: str
    medicine_id: Optional[str] = None
    medicine_name: Optional[str] = None
    action: str
    user_id: Optional[str] = None
    user_email: Optional[str] = None
    user_name: Optional[str] = None
    details: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AdminMedicineDetail(BaseModel):
    medicine: AdminMedicineItem
    batches: List[AdminBatchItem] = []
    generic_alternatives: List[GenericAlternativeItem] = []
    recent_audit_logs: List[MedicineAuditLogItem] = []


class AdminMedicineCreate(BaseModel):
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
    verification_status: str = "VERIFIED"
    is_active: bool = True

    # Optional initial batch
    initial_batch_number: Optional[str] = None
    initial_stock_quantity: Optional[int] = 100
    initial_expiry_date: Optional[date] = None
    initial_supplier: Optional[str] = "Primary Manufacturer"


class AdminMedicineUpdate(BaseModel):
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
    verification_status: Optional[str] = None
    is_active: Optional[bool] = None


class BatchCreateRequest(BaseModel):
    batch_number: str = Field(..., max_length=50)
    gtin: Optional[str] = None
    expiry_date: date
    manufacturing_date: Optional[date] = None
    stock_quantity: int = Field(default=100, ge=0)
    supplier: Optional[str] = "Primary Manufacturer"
    reorder_level: int = Field(default=20, ge=0)
    is_recalled: bool = False
    recall_reason: Optional[str] = None


class BatchUpdateRequest(BaseModel):
    batch_number: Optional[str] = None
    gtin: Optional[str] = None
    expiry_date: Optional[date] = None
    manufacturing_date: Optional[date] = None
    stock_quantity: Optional[int] = Field(None, ge=0)
    supplier: Optional[str] = None
    reorder_level: Optional[int] = Field(None, ge=0)
    is_recalled: Optional[bool] = None
    recall_reason: Optional[str] = None


class CSVImportSummary(BaseModel):
    total_rows: int
    created_count: int
    updated_count: int
    skipped_count: int
    errors: List[str] = []
