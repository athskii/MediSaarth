from fastapi import APIRouter
from app.api.v1.auth import router as auth_router
from app.api.v1.admin import router as admin_router
from app.api.v1.medicines import router as medicines_router
from app.api.v1.assistant import router as assistant_router
from app.api.v1.prescriptions import router as prescriptions_router
from app.api.v1.interactions import router as interactions_router
from app.api.v1.doctor import router as doctor_router
from app.api.v1.scanner import router as scanner_router
from app.api.v1.reminders import router as reminders_router
from app.api.v1.stores import router as stores_router

api_router = APIRouter()
api_router.include_router(auth_router)
api_router.include_router(admin_router)
api_router.include_router(medicines_router)
api_router.include_router(assistant_router)
api_router.include_router(prescriptions_router)
api_router.include_router(interactions_router)
api_router.include_router(doctor_router)
api_router.include_router(scanner_router)
api_router.include_router(reminders_router)
api_router.include_router(stores_router)
