from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, ConfigDict


class OrderItemResponse(BaseModel):
    id: str
    order_id: str
    medicine_id: Optional[str] = None
    medicine_name: str
    dosage_form: Optional[str] = None
    strength: Optional[str] = None
    batch_number: Optional[str] = None
    quantity: int
    unit_price: float
    total_price: float
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class OrderItemCreate(BaseModel):
    medicine_id: Optional[str] = None
    medicine_name: str
    dosage_form: Optional[str] = None
    strength: Optional[str] = None
    batch_number: Optional[str] = None
    quantity: int = 1
    unit_price: float


class OrderResponse(BaseModel):
    id: str
    order_number: str
    patient_id: Optional[str] = None
    customer_name: str
    customer_email: Optional[str] = None
    customer_phone: Optional[str] = None
    shipping_address: str
    prescription_id: Optional[str] = None
    store_id: Optional[str] = None
    store_name: Optional[str] = None
    doctor_id: Optional[str] = None
    doctor_name: Optional[str] = None
    doctor_registration: Optional[str] = None
    order_source: Optional[str] = "PATIENT"
    status: str
    payment_status: str
    payment_method: str
    total_amount: float
    tracking_number: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    items: List[OrderItemResponse] = []

    model_config = ConfigDict(from_attributes=True)


class OrderListResponse(BaseModel):
    items: List[OrderResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class OrderStatusUpdate(BaseModel):
    status: str
    tracking_number: Optional[str] = None
    notes: Optional[str] = None


class OrderCreateRequest(BaseModel):
    customer_name: str
    customer_email: Optional[str] = None
    customer_phone: Optional[str] = None
    shipping_address: str
    payment_method: str = "ONLINE"
    payment_status: str = "PAID"
    notes: Optional[str] = None
    prescription_id: Optional[str] = None
    store_id: Optional[str] = None
    store_name: Optional[str] = None
    doctor_id: Optional[str] = None
    doctor_name: Optional[str] = None
    doctor_registration: Optional[str] = None
    order_source: Optional[str] = "PATIENT"
    items: List[OrderItemCreate]
