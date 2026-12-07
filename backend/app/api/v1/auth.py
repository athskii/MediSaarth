from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.user import User
from app.services.audit_service import record_audit_log
from app.schemas.auth import (
    PatientRegisterRequest,
    DoctorRegisterRequest,
    UserLoginRequest,
    UserResponse,
    TokenResponse
)
from app.services.auth_service import (
    register_patient,
    register_doctor,
    authenticate_user,
    get_current_user
)

router = APIRouter(prefix="/auth", tags=["Authentication & Accounts"])


@router.post("/register/patient", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register_patient_endpoint(req: PatientRegisterRequest, db: Session = Depends(get_db)):
    """Register a new patient account and issue an initial access token."""
    user = register_patient(db, req)
    login_req = UserLoginRequest(email=req.email, password=req.password)
    user, token = authenticate_user(db, login_req)
    return TokenResponse(access_token=token, user=UserResponse.model_validate(user))


@router.post("/register/doctor", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register_doctor_endpoint(req: DoctorRegisterRequest, db: Session = Depends(get_db)):
    """Register a doctor account with medical registration details awaiting admin approval."""
    user = register_doctor(db, req)
    login_req = UserLoginRequest(email=req.email, password=req.password)
    user, token = authenticate_user(db, login_req)
    return TokenResponse(access_token=token, user=UserResponse.model_validate(user))


@router.post("/login", response_model=TokenResponse)
def login_endpoint(req: UserLoginRequest, db: Session = Depends(get_db)):
    """Authenticate with email and password to receive a JWT access token."""
    try:
        user, token = authenticate_user(db, req)
    except HTTPException as exc:
        record_audit_log(
            db,
            action="LOGIN_FAILED",
            entity_type="USER",
            metadata_summary=f"status={exc.status_code}",
            commit=True,
        )
        raise
    record_audit_log(
        db,
        action="LOGIN_SUCCESS",
        user_id=user.id,
        user_role=user.role,
        entity_type="USER",
        entity_id=user.id,
        metadata_summary="JWT issued",
        commit=True,
    )
    return TokenResponse(access_token=token, user=UserResponse.model_validate(user))


@router.get("/me", response_model=UserResponse)
def get_current_user_profile(current_user: User = Depends(get_current_user)):
    """Retrieve currently authenticated user profile including verification status."""
    return UserResponse.model_validate(current_user)
