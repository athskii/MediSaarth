import pytest
from app.models.user import DoctorVerificationStatus, UserRole


def test_patient_registration_flow(client):
    """Test patient registration endpoint returns 201 and JWT bearer token."""
    response = client.post(
        "/api/v1/auth/register/patient",
        json={
            "email": "priya.patel@example.com",
            "password": "SecurePassword123",
            "full_name": "Priya Patel",
            "phone_number": "+919876543211"
        }
    )
    assert response.status_code == 201
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"
    assert data["user"]["email"] == "priya.patel@example.com"
    assert data["user"]["role"] == "PATIENT"
    assert data["user"]["doctor_profile"] is None


def test_duplicate_email_registration_fails(client):
    """Test registering an existing email returns 400 Bad Request."""
    client.post(
        "/api/v1/auth/register/patient",
        json={
            "email": "duplicate@example.com",
            "password": "Password123",
            "full_name": "Original User"
        }
    )
    response = client.post(
        "/api/v1/auth/register/patient",
        json={
            "email": "duplicate@example.com",
            "password": "DifferentPassword456",
            "full_name": "Duplicate User"
        }
    )
    assert response.status_code == 400
    assert "already exists" in response.json()["detail"]


def test_doctor_registration_with_credentials(client):
    """Test doctor registration stores medical credentials and initializes with PENDING status."""
    response = client.post(
        "/api/v1/auth/register/doctor",
        json={
            "email": "dr.sharma@hospital.com",
            "password": "DocPassword123",
            "full_name": "Dr. Amit Sharma",
            "phone_number": "+919123456789",
            "registration_number": "MMC-2018-987654",
            "medical_council": "Maharashtra Medical Council",
            "specialization": "Internal Medicine",
            "hospital_affiliation": "Lilavati Hospital, Mumbai",
            "qualification": "MBBS, MD"
        }
    )
    assert response.status_code == 201
    data = response.json()
    assert data["user"]["role"] == "DOCTOR"
    assert data["user"]["doctor_profile"] is not None
    assert data["user"]["doctor_profile"]["verification_status"] == DoctorVerificationStatus.PENDING.value
    assert data["user"]["doctor_profile"]["registration_number"] == "MMC-2018-987654"


def test_duplicate_doctor_registration_number_fails(client):
    """Test that two doctors cannot register with the exact same council registration number."""
    client.post(
        "/api/v1/auth/register/doctor",
        json={
            "email": "doc1@example.com",
            "password": "Password123",
            "full_name": "Dr. First",
            "registration_number": "UNIQUE-REG-123",
            "medical_council": "Delhi Medical Council",
            "specialization": "Pediatrics",
            "qualification": "MBBS"
        }
    )
    response = client.post(
        "/api/v1/auth/register/doctor",
        json={
            "email": "doc2@example.com",
            "password": "Password123",
            "full_name": "Dr. Second",
            "registration_number": "UNIQUE-REG-123",
            "medical_council": "Delhi Medical Council",
            "specialization": "Cardiology",
            "qualification": "MBBS, MD"
        }
    )
    assert response.status_code == 400
    assert "medical registration number is already registered" in response.json()["detail"]


def test_user_login_success(client):
    """Test valid credentials login returns token and user object."""
    client.post(
        "/api/v1/auth/register/patient",
        json={
            "email": "login.test@example.com",
            "password": "LoginSecret456",
            "full_name": "Login Tester"
        }
    )
    response = client.post(
        "/api/v1/auth/login",
        json={
            "email": "login.test@example.com",
            "password": "LoginSecret456"
        }
    )
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["user"]["email"] == "login.test@example.com"


def test_user_login_invalid_password(client):
    """Test invalid credentials return 401 Unauthorized."""
    response = client.post(
        "/api/v1/auth/login",
        json={
            "email": "nonexistent@example.com",
            "password": "WrongPassword"
        }
    )
    assert response.status_code == 401
    assert "Invalid email or password" in response.json()["detail"]


def test_get_current_user_me(client, patient_token):
    """Test /auth/me returns the authenticated profile when bearer token is supplied."""
    token, patient = patient_token
    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["email"] == patient.email
    assert data["role"] == "PATIENT"


def test_unauthorized_access_fails(client):
    """Test protected endpoints fail when no token is passed."""
    response = client.get("/api/v1/auth/me")
    assert response.status_code == 401


def test_admin_doctor_verification_workflow(client, admin_token):
    """Test admin can view pending doctor queue and approve registration."""
    admin_tok, admin = admin_token

    # 1. Doctor registers
    doc_res = client.post(
        "/api/v1/auth/register/doctor",
        json={
            "email": "dr.verifyme@example.com",
            "password": "DocPassword123",
            "full_name": "Dr. Sunita Kulkarni",
            "registration_number": "MMC-778899",
            "medical_council": "Maharashtra Medical Council",
            "specialization": "Neurology",
            "qualification": "MBBS, DM"
        }
    )
    doc_id = doc_res.json()["user"]["id"]

    # 2. Admin retrieves pending queue
    queue_res = client.get(
        "/api/v1/admin/doctors/pending",
        headers={"Authorization": f"Bearer {admin_tok}"}
    )
    assert queue_res.status_code == 200
    pending_list = queue_res.json()
    matching = [d for d in pending_list if d["user_id"] == doc_id]
    assert len(matching) == 1
    assert matching[0]["registration_number"] == "MMC-778899"

    # 3. Admin verifies and approves doctor
    verify_res = client.post(
        f"/api/v1/admin/doctors/{doc_id}/verify",
        headers={"Authorization": f"Bearer {admin_tok}"},
        json={"status": "APPROVED"}
    )
    assert verify_res.status_code == 200
    assert verify_res.json()["verification_status"] == "APPROVED"


def test_rbac_patient_cannot_access_admin_endpoints(client, patient_token):
    """Test RBAC blocks patients from admin approval endpoints with 403 Forbidden."""
    tok, _ = patient_token
    response = client.get(
        "/api/v1/admin/doctors/pending",
        headers={"Authorization": f"Bearer {tok}"}
    )
    assert response.status_code == 403
    assert "Requires one of the following roles: ADMIN" in response.json()["detail"]
