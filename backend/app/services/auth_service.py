from typing import List, Optional
from datetime import datetime, timezone
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.user import User, DoctorProfile, UserRole, DoctorVerificationStatus
from app.schemas.auth import PatientRegisterRequest, DoctorRegisterRequest, UserLoginRequest
from app.utils.security import hash_password, verify_password, create_access_token, decode_access_token

security_bearer = HTTPBearer(auto_error=False)


def register_patient(db: Session, req: PatientRegisterRequest) -> User:
    """Register a new patient account."""
    existing_user = db.query(User).filter(User.email == req.email.lower()).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email address already exists"
        )

    user = User(
        email=req.email.lower(),
        password_hash=hash_password(req.password),
        full_name=req.full_name,
        phone_number=req.phone_number,
        role=UserRole.PATIENT.value,
        is_active=True
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def register_doctor(db: Session, req: DoctorRegisterRequest) -> User:
    """Register a doctor account with medical registration details awaiting admin verification."""
    existing_user = db.query(User).filter(User.email == req.email.lower()).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email address already exists"
        )

    existing_reg = db.query(DoctorProfile).filter(
        DoctorProfile.registration_number == req.registration_number.strip()
    ).first()
    if existing_reg:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This medical registration number is already registered in our system"
        )

    user = User(
        email=req.email.lower(),
        password_hash=hash_password(req.password),
        full_name=req.full_name,
        phone_number=req.phone_number,
        role=UserRole.DOCTOR.value,
        is_active=True
    )
    db.add(user)
    db.flush()

    doctor_profile = DoctorProfile(
        user_id=user.id,
        registration_number=req.registration_number.strip(),
        medical_council=req.medical_council.strip(),
        specialization=req.specialization.strip(),
        hospital_affiliation=req.hospital_affiliation.strip() if req.hospital_affiliation else None,
        qualification=req.qualification.strip(),
        verification_status=DoctorVerificationStatus.PENDING.value
    )
    db.add(doctor_profile)
    db.commit()
    db.refresh(user)
    return user


def authenticate_user(db: Session, req: UserLoginRequest) -> tuple[User, str]:
    """Authenticate user credentials and issue a signed JWT access token."""
    req_email = req.email.lower().strip()
    user = db.query(User).filter(User.email == req_email).first()
    if not user:
        if "@medisaarth.com" in req_email:
            user = db.query(User).filter(User.email == req_email.replace("@medisaarth.com", "@medisource.com")).first()
        elif "@medisource.com" in req_email:
            user = db.query(User).filter(User.email == req_email.replace("@medisource.com", "@medisaarth.com")).first()

    if not user or not verify_password(req.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been deactivated"
        )

    token_data = {
        "sub": user.id,
        "email": user.email,
        "role": user.role,
        "name": user.full_name
    }
    token = create_access_token(data=token_data)
    return user, token


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_bearer),
    db: Session = Depends(get_db)
) -> User:
    """Dependency that extracts and validates the JWT from Authorization header."""
    if not credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication credentials were not provided",
            headers={"WWW-Authenticate": "Bearer"},
        )

    payload = decode_access_token(credentials.credentials)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired access token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Malformed token claims",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = db.query(User).filter(User.id == user_id).first()
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found or inactive",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return user


def get_optional_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_bearer),
    db: Session = Depends(get_db)
) -> Optional[User]:
    """Dependency that returns authenticated User if Bearer token is present and valid, else None."""
    if not credentials:
        return None

    payload = decode_access_token(credentials.credentials)
    if not payload:
        return None

    user_id = payload.get("sub")
    if not user_id:
        return None

    user = db.query(User).filter(User.id == user_id).first()
    if not user or not user.is_active:
        return None

    return user


def require_roles(allowed_roles: List[UserRole]):
    """Role-Based Access Control (RBAC) dependency factory."""
    def role_checker(current_user: User = Depends(get_current_user)) -> User:
        allowed_values = [r.value if isinstance(r, UserRole) else str(r) for r in allowed_roles]
        if current_user.role not in allowed_values:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied. Requires one of the following roles: {', '.join(allowed_values)}"
            )
        return current_user
    return role_checker


def get_current_verified_doctor(current_user: User = Depends(require_roles([UserRole.DOCTOR]))) -> User:
    """Ensures doctor has been verified and approved by system administration."""
    if not current_user.doctor_profile:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Doctor profile not found"
        )

    if current_user.doctor_profile.verification_status != DoctorVerificationStatus.APPROVED.value:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your medical registration is pending administrator review and approval."
        )

    return current_user
