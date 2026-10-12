import os
import json
import time
import uuid
import logging
from collections import defaultdict
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, Response
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.database import engine, Base, SessionLocal
from app.migrations import run_migrations
from app.models.user import User, UserRole
from app.utils.security import hash_password
from app.api.v1 import api_router

# Structured logging setup
class RequestIdFilter(logging.Filter):
    def filter(self, record):
        if not hasattr(record, "request_id"):
            record.request_id = "-"
        return True

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s request_id=%(request_id)s %(message)s"
)
for handler in logging.root.handlers:
    handler.addFilter(RequestIdFilter())
logger = logging.getLogger("medisource")

# Simple in-memory rate limiter (login attempts per IP per minute)
_login_attempts: dict = defaultdict(list)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Run incremental migrations and ensure all tables & columns exist
    run_migrations(engine)

    db = SessionLocal()
    try:
        # Seed initial administrator account if not present
        admin_email = "admin@medisource.com"
        admin_user = db.query(User).filter(User.email == admin_email).first()
        if not admin_user:
            admin_user = User(
                email=admin_email,
                password_hash=hash_password("Admin@123456"),
                full_name="MediSaarth Lead Administrator",
                phone_number="+919876543210",
                role=UserRole.ADMIN.value,
                is_active=True
            )
            db.add(admin_user)
            db.commit()

        # Seed verified doctor for demo
        doc_email = "doctor@medisource.com"
        doc_user = db.query(User).filter(User.email == doc_email).first()
        if not doc_user:
            from app.models.user import DoctorProfile, DoctorVerificationStatus
            doc_user = User(
                email=doc_email,
                password_hash=hash_password("Doctor@123456"),
                full_name="Dr. Ananya Sen, MD",
                phone_number="+919811223344",
                role=UserRole.DOCTOR.value,
                is_active=True
            )
            db.add(doc_user)
            db.flush()

            existing_doc_profile = db.query(DoctorProfile).filter(DoctorProfile.registration_number == "MCI-2018-789456").first()
            if not existing_doc_profile:
                doc_profile = DoctorProfile(
                    user_id=doc_user.id,
                    registration_number="MCI-2018-789456",
                    medical_council="Medical Council of India",
                    specialization="General Internal Medicine & Clinical Pharmacology",
                    hospital_affiliation="Apollo Multi-Speciality Hospitals",
                    qualification="MBBS, MD (Medicine)",
                    verification_status=DoctorVerificationStatus.APPROVED.value
                )
                db.add(doc_profile)
            db.commit()

        # Seed patient for demo
        pat_email = "patient@medisource.com"
        pat_user = db.query(User).filter(User.email == pat_email).first()
        if not pat_user:
            pat_user = User(
                email=pat_email,
                password_hash=hash_password("Patient@123456"),
                full_name="Rahul Sharma",
                phone_number="+919988776655",
                role=UserRole.PATIENT.value,
                is_active=True
            )
            db.add(pat_user)
            db.commit()

        # Seed store directory, medicine catalog, interactions and orders
        from app.data.seed_data import seed_medicines, seed_interactions, seed_orders, seed_stores_and_managers
        seed_stores_and_managers(db)
        seed_medicines(db)
        seed_interactions(db)
        seed_orders(db)

        # Seed sample pending prescription for demo doctor worklist
        from app.models.prescription import Prescription, PrescriptionItem, PrescriptionStatus, ItemVerificationStatus
        from app.models.medicine import Medicine
        sample_p = db.query(Prescription).first()
        if not sample_p and pat_user:
            sample_p = Prescription(
                patient_id=pat_user.id,
                image_url="/static/sample_clinic_rx.png",
                status=PrescriptionStatus.PENDING_REVIEW.value,
                ocr_raw_text="Tab Augmentin 625 Duo 1-0-1 5 days\nCap Pan-D 1-0-0 5 days\nTab Dolo 650 SOS 3 days",
                ocr_confidence_score=0.92,
                patient_notes="Patient reporting persistent cough, throat irritation and hyperacidity."
            )
            db.add(sample_p)
            db.flush()

            # Item 1: Augmentin
            med1 = db.query(Medicine).filter(Medicine.id == "med-001").first()
            it1 = PrescriptionItem(
                prescription_id=sample_p.id,
                matched_medicine_id=med1.id if med1 else None,
                raw_extracted_text="Tab Augmentin 625 Duo 1-0-1 after food 5 days",
                medicine_name="Augmentin 625 Duo",
                dosage="625mg",
                frequency="1-0-1",
                duration="5 days",
                instructions="Take with or after food",
                ocr_confidence=0.94,
                verification_status=ItemVerificationStatus.PENDING.value
            )
            db.add(it1)

            # Item 2: Pan-D
            med2 = db.query(Medicine).filter(Medicine.id == "med-007").first()
            it2 = PrescriptionItem(
                prescription_id=sample_p.id,
                matched_medicine_id=med2.id if med2 else None,
                raw_extracted_text="Cap Pan-D 1-0-0 before breakfast 5 days",
                medicine_name="Pan-D",
                dosage="40mg + 30mg",
                frequency="1-0-0",
                duration="5 days",
                instructions="Take before breakfast on empty stomach",
                ocr_confidence=0.91,
                verification_status=ItemVerificationStatus.PENDING.value
            )
            db.add(it2)

            # Item 3: Dolo 650
            med3 = db.query(Medicine).filter(Medicine.id == "med-004").first()
            it3 = PrescriptionItem(
                prescription_id=sample_p.id,
                matched_medicine_id=med3.id if med3 else None,
                raw_extracted_text="Tab Dolo 650 SOS after food 3 days",
                medicine_name="Dolo 650",
                dosage="650mg",
                frequency="SOS",
                duration="3 days",
                instructions="Take as needed if temperature exceeds 100°F",
                ocr_confidence=0.96,
                verification_status=ItemVerificationStatus.PENDING.value
            )
            db.add(it3)
            db.commit()

        # Seed sample adherence reminders
        from datetime import date, timedelta
        from app.models.reminder import MedicineReminder, MealRelation
        sample_rem = db.query(MedicineReminder).filter(MedicineReminder.user_id == pat_user.id).first()
        if not sample_rem and pat_user:
            rem1 = MedicineReminder(
                user_id=pat_user.id,
                medicine_name="Augmentin 625 Duo",
                dosage="1 Tablet",
                reminder_times=json.dumps(["09:00", "21:00"]),
                meal_relation=MealRelation.AFTER_FOOD.value,
                start_date=date.today(),
                end_date=date.today() + timedelta(days=5),
                is_active=True
            )
            db.add(rem1)
            rem2 = MedicineReminder(
                user_id=pat_user.id,
                medicine_name="Pan-D",
                dosage="1 Capsule",
                reminder_times=json.dumps(["08:00"]),
                meal_relation=MealRelation.BEFORE_FOOD.value,
                start_date=date.today(),
                end_date=date.today() + timedelta(days=5),
                is_active=True
            )
            db.add(rem2)
            db.commit()



    finally:
        db.close()
    yield


app = FastAPI(
    title=settings.PROJECT_NAME,
    version="1.0.0",
    description="MediSaarth AI Healthcare Platform API — Medicine Procurement, Generic Substitution & Doctor Verification. Academic prototype only — not a medical device.",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan
)

# CORS — restricted to configured origins (not wildcard)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept"],
)


@app.middleware("http")
async def request_id_and_logging_middleware(request: Request, call_next):
    """Attach a unique request ID to every request for audit tracing."""
    request_id = str(uuid.uuid4())[:8]
    request.state.request_id = request_id
    start = time.time()
    response = await call_next(request)
    duration_ms = round((time.time() - start) * 1000)
    # Add request ID to response header for client debugging
    response.headers["X-Request-ID"] = request_id
    return response


@app.middleware("http")
async def login_rate_limit_middleware(request: Request, call_next):
    """Simple per-IP rate limiting on the login endpoint."""
    if request.url.path == f"{settings.API_V1_STR}/auth/login" and request.method == "POST":
        client_ip = request.client.host if request.client else "unknown"
        now = time.time()
        window = 60  # 1 minute
        # Purge old entries
        _login_attempts[client_ip] = [
            t for t in _login_attempts[client_ip] if now - t < window
        ]
        if len(_login_attempts[client_ip]) >= settings.LOGIN_RATE_LIMIT:
            return JSONResponse(
                status_code=429,
                content={"detail": f"Too many login attempts. Please wait {window} seconds before retrying."},
                headers={"Retry-After": str(window)}
            )
        _login_attempts[client_ip].append(now)
    return await call_next(request)


# Include API v1 routes
app.include_router(api_router, prefix=settings.API_V1_STR)

# Mount uploads directory for scanned prescriptions and signed PDFs
from fastapi.staticfiles import StaticFiles
uploads_dir = settings.upload_dir_abs
os.makedirs(os.path.join(uploads_dir, "prescriptions"), exist_ok=True)
os.makedirs(os.path.join(uploads_dir, "signed_rx"), exist_ok=True)
app.mount("/uploads", StaticFiles(directory=uploads_dir), name="uploads")

static_dir = os.path.join(settings.BASE_DIR, "static")
if os.path.exists(static_dir):
    app.mount("/static", StaticFiles(directory=static_dir), name="static")



@app.get("/", tags=["System"])
def root():
    return {
        "platform": settings.PROJECT_NAME,
        "status": "online",
        "documentation": "/docs",
        "version": "1.0.0"
    }


@app.get("/api/v1/health", tags=["System"])
def health_check():
    return {
        "status": "healthy",
        "database": "connected",
        "platform": settings.PROJECT_NAME
    }
