import os
import io
import pytest
from PIL import Image
from app.models.user import DoctorVerificationStatus, UserRole


def create_dummy_prescription_image() -> bytes:
    img = Image.new("RGB", (300, 200), color=(255, 255, 255))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


@pytest.fixture
def verified_doctor_token(client, admin_token):
    admin_tok, _ = admin_token
    # 1. Register doctor
    doc_res = client.post(
        "/api/v1/auth/register/doctor",
        json={
            "email": "dr.verif@hospital.com",
            "password": "Password123",
            "full_name": "Dr. Sameer Joshi",
            "registration_number": "MMC-2016-554433",
            "medical_council": "Maharashtra Medical Council",
            "specialization": "General Physician",
            "hospital_affiliation": "Hinduja Hospital, Mumbai",
            "qualification": "MBBS, MD"
        }
    )
    doc_id = doc_res.json()["user"]["id"]

    # 2. Admin approves doctor
    client.post(
        f"/api/v1/admin/doctors/{doc_id}/verify",
        headers={"Authorization": f"Bearer {admin_tok}"},
        json={"status": "APPROVED"}
    )

    # 3. Doctor logins to get updated claims
    login_res = client.post(
        "/api/v1/auth/login",
        json={
            "email": "dr.verif@hospital.com",
            "password": "Password123"
        }
    )
    token = login_res.json()["access_token"]
    user = login_res.json()["user"]
    return token, user


def test_unverified_doctor_blocked_from_queue(client):
    """Test doctor whose credentials are still PENDING cannot access the clinical queue."""
    doc_res = client.post(
        "/api/v1/auth/register/doctor",
        json={
            "email": "dr.pending@hospital.com",
            "password": "Password123",
            "full_name": "Dr. Unverified",
            "registration_number": "PENDING-REG-999",
            "medical_council": "Medical Council",
            "specialization": "Pediatrics",
            "qualification": "MBBS"
        }
    )
    tok = doc_res.json()["access_token"]

    response = client.get(
        "/api/v1/doctor/queue",
        headers={"Authorization": f"Bearer {tok}"}
    )
    assert response.status_code == 403
    assert "pending administrator review" in response.json()["detail"].lower()


def test_approved_doctor_can_view_queue_and_ddi_alerts(client, patient_token, verified_doctor_token):
    """Test verified doctor can view pending prescription worklist with AI interaction risk alerts."""
    p_tok, _ = patient_token
    d_tok, _ = verified_doctor_token

    # Patient uploads prescription
    img_bytes = create_dummy_prescription_image()
    client.post(
        "/api/v1/prescriptions/upload",
        headers={"Authorization": f"Bearer {p_tok}"},
        files={"file": ("rx.png", img_bytes, "image/png")}
    )

    # Doctor inspects queue
    queue_res = client.get(
        "/api/v1/doctor/queue",
        headers={"Authorization": f"Bearer {d_tok}"}
    )
    assert queue_res.status_code == 200
    queue = queue_res.json()
    assert len(queue) >= 1

    first_item = queue[0]
    assert "prescription" in first_item
    assert "safety_interactions" in first_item
    assert first_item["pending_items"] >= 1


def test_doctor_claim_prescription(client, patient_token, verified_doctor_token):
    """Test doctor claiming a prescription for examination transitions status to IN_REVIEW."""
    p_tok, _ = patient_token
    d_tok, doc_user = verified_doctor_token

    img_bytes = create_dummy_prescription_image()
    upload_res = client.post(
        "/api/v1/prescriptions/upload",
        headers={"Authorization": f"Bearer {p_tok}"},
        files={"file": ("rx.png", img_bytes, "image/png")}
    )
    rx_id = upload_res.json()["id"]

    # Claim prescription
    claim_res = client.post(
        f"/api/v1/doctor/prescriptions/{rx_id}/claim",
        headers={"Authorization": f"Bearer {d_tok}"}
    )
    assert claim_res.status_code == 200
    data = claim_res.json()
    assert data["status"] == "IN_REVIEW"
    assert data["assigned_doctor_id"] == doc_user["id"]


def test_doctor_item_review_actions_and_substitutions(client, patient_token, verified_doctor_token):
    """Test doctor approving item 1, modifying item 2 dosage, and substituting item 3 with generic."""
    p_tok, _ = patient_token
    d_tok, _ = verified_doctor_token

    img_bytes = create_dummy_prescription_image()
    upload_res = client.post(
        "/api/v1/prescriptions/upload",
        headers={"Authorization": f"Bearer {p_tok}"},
        files={"file": ("rx.png", img_bytes, "image/png")}
    )
    rx_id = upload_res.json()["id"]
    items = upload_res.json()["items"]
    assert len(items) >= 3

    # Item 1: Approve
    app_res = client.put(
        f"/api/v1/doctor/prescriptions/{rx_id}/item/{items[0]['id']}",
        headers={"Authorization": f"Bearer {d_tok}"},
        json={
            "action": "APPROVED",
            "doctor_comment": "Approved as written."
        }
    )
    assert app_res.status_code == 200
    assert app_res.json()["verification_status"] == "APPROVED"

    # Item 2: Modify dosage & frequency
    mod_res = client.put(
        f"/api/v1/doctor/prescriptions/{rx_id}/item/{items[1]['id']}",
        headers={"Authorization": f"Bearer {d_tok}"},
        json={
            "action": "MODIFIED",
            "dosage": "40mg + 30mg SR",
            "frequency": "1-0-0 (Before Breakfast)",
            "doctor_comment": "Take strictly on empty stomach."
        }
    )
    assert mod_res.status_code == 200
    assert mod_res.json()["verification_status"] == "MODIFIED"

    # Item 3: Substitute brand (med-002 is Moxikind-CV 625)
    sub_res = client.put(
        f"/api/v1/doctor/prescriptions/{rx_id}/item/{items[2]['id']}",
        headers={"Authorization": f"Bearer {d_tok}"},
        json={
            "action": "MODIFIED",
            "substitute_medicine_id": "med-002",
            "doctor_comment": "Substituted with affordable equivalent brand."
        }
    )
    assert sub_res.status_code == 200
    assert sub_res.json()["verification_status"] == "MODIFIED"
    assert sub_res.json()["doctor_substitute_id"] == "med-002"


def test_doctor_verify_and_sign_generates_pdf_and_hash(client, patient_token, verified_doctor_token):
    """Test final 'Verify & Sign' produces SHA-256 digital signature and generates authenticated PDF on disk."""
    p_tok, _ = patient_token
    d_tok, doc_user = verified_doctor_token

    img_bytes = create_dummy_prescription_image()
    upload_res = client.post(
        "/api/v1/prescriptions/upload",
        headers={"Authorization": f"Bearer {p_tok}"},
        files={"file": ("rx.png", img_bytes, "image/png")}
    )
    rx_id = upload_res.json()["id"]

    # Doctor verifies and signs
    sign_res = client.post(
        f"/api/v1/doctor/prescriptions/{rx_id}/verify-and-sign",
        headers={"Authorization": f"Bearer {d_tok}"},
        json={
            "doctor_notes": "Prescription validated. Patient advised to complete full 5-day antibiotic course."
        }
    )
    assert sign_res.status_code == 200
    sign_data = sign_res.json()

    assert sign_data["prescription_id"] == rx_id
    assert sign_data["status"] in ["VERIFIED", "MODIFIED"]
    assert len(sign_data["signature_hash"]) == 64  # SHA-256 hex string length
    assert "uploads/signed_rx" in sign_data["signed_pdf_url"]
    assert sign_data["doctor_reg_no"] == "MMC-2016-554433"

    # Verify physical PDF file exists on disk
    pdf_path = sign_data["signed_pdf_url"]
    assert os.path.exists(pdf_path)
    assert os.path.getsize(pdf_path) > 1000

    # Test downloading the PDF via API
    download_res = client.get(
        f"/api/v1/doctor/prescriptions/{rx_id}/download-pdf",
        headers={"Authorization": f"Bearer {d_tok}"}
    )
    assert download_res.status_code == 200
    assert download_res.headers["content-type"] == "application/pdf"
    assert len(download_res.content) > 1000


def test_doctor_reject_prescription(client, patient_token, verified_doctor_token):
    """Test rejecting illegitimate or unreadable prescription marks state as REJECTED."""
    p_tok, _ = patient_token
    d_tok, _ = verified_doctor_token

    img_bytes = create_dummy_prescription_image()
    upload_res = client.post(
        "/api/v1/prescriptions/upload",
        headers={"Authorization": f"Bearer {p_tok}"},
        files={"file": ("rx.png", img_bytes, "image/png")}
    )
    rx_id = upload_res.json()["id"]

    reject_res = client.post(
        f"/api/v1/doctor/prescriptions/{rx_id}/reject",
        headers={"Authorization": f"Bearer {d_tok}"},
        json={
            "rejection_reason": "Image resolution is too blurry to safely confirm medication dosages."
        }
    )
    assert reject_res.status_code == 200
    data = reject_res.json()
    assert data["status"] == "REJECTED"
    assert "too blurry" in data["doctor_notes"]


def test_prescription_integrity_and_tamper_detection(client, patient_token, verified_doctor_token, db_session):
    """Test that verify-integrity endpoint validates untampered prescription and flags tampered prescription."""
    p_tok, _ = patient_token
    d_tok, _ = verified_doctor_token

    # 1. Upload & sign
    img_bytes = create_dummy_prescription_image()
    up_res = client.post(
        "/api/v1/prescriptions/upload",
        headers={"Authorization": f"Bearer {p_tok}"},
        files={"file": ("rx.png", img_bytes, "image/png")}
    )
    rx_id = up_res.json()["id"]

    client.post(
        f"/api/v1/doctor/prescriptions/{rx_id}/verify-and-sign",
        headers={"Authorization": f"Bearer {d_tok}"},
        json={"doctor_notes": "All medications verified accurately."}
    )

    # 2. Check untampered integrity
    integ_res = client.get(
        f"/api/v1/doctor/prescriptions/{rx_id}/verify-integrity",
        headers={"Authorization": f"Bearer {d_tok}"}
    )
    assert integ_res.status_code == 200
    integ_data = integ_res.json()
    assert integ_data["verified"] is True
    assert integ_data["tamper_detected"] is False
    assert integ_data["signing_algorithm"] == "Ed25519 + SHA-256 digest"

    # 3. Simulate unauthorized tamper directly in DB (e.g. modify line item dosage)
    from app.models.prescription import PrescriptionItem
    item = db_session.query(PrescriptionItem).filter(PrescriptionItem.prescription_id == rx_id).first()
    if item:
        item.dosage = "9999mg TAMPERED"
        db_session.commit()

        # 4. Check tampered integrity
        tamper_res = client.get(
            f"/api/v1/doctor/prescriptions/{rx_id}/verify-integrity",
            headers={"Authorization": f"Bearer {d_tok}"}
        )
        assert tamper_res.status_code == 200
        tamper_data = tamper_res.json()
        assert tamper_data["verified"] is False
        assert tamper_data["tamper_detected"] is True
        assert "MISMATCH" in tamper_data["reason"]

