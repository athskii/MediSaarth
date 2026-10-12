import io
import pytest
from datetime import date
from PIL import Image
from app.utils.gs1_parser import parse_gs1_payload


def create_dummy_prescription_image() -> bytes:
    img = Image.new("RGB", (300, 200), color=(255, 255, 255))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_gs1_bracketed_datamatrix_parsing():
    """Unit test for parsing GS1 Application Identifiers from 2D DataMatrix strings."""
    raw = "(01)08901030010014(17)280430(10)BT-001-01(21)SN987654"
    parsed = parse_gs1_payload(raw)

    assert parsed["payload_type"] == "GS1_DATAMATRIX_BRACKETED"
    assert parsed["gtin"] == "08901030010014"
    assert parsed["batch_number"] == "BT-001-01"
    assert parsed["serial_number"] == "SN987654"
    assert parsed["expiry_date"] == date(2028, 4, 30)


def test_scan_lookup_authentic_valid_medicine(client):
    """Test scanning authentic medicine GTIN and valid batch returns full monograph and action shortcuts."""
    payload = "(01)08901030010014(17)280430(10)BT-001-01"
    response = client.post(
        "/api/v1/scanner/lookup",
        json={"payload": payload}
    )
    assert response.status_code == 200
    data = response.json()

    assert data["gtin"] == "08901030010014"
    assert data["medicine"] is not None
    assert data["medicine"]["brand_name"] == "Augmentin 625 Duo"
    assert data["safety_status"] == "VALID"
    assert data["is_expired"] is False
    assert data["counterfeit_risk"] == "LOW_AUTHENTIC"

    # Verify action shortcuts
    shortcuts = data["action_shortcuts"]
    assert "add_to_medicines" in shortcuts
    assert "set_reminder" in shortcuts
    assert "check_interactions" in shortcuts
    assert "ask_ai" in shortcuts


def test_scan_lookup_near_expiry_batch_alert(client):
    """Test scanning a blister strip nearing expiration triggers EXPIRING_SOON warning alert."""
    payload = "(01)08901030010014(10)AUG-NEAR-EXP"
    response = client.post(
        "/api/v1/scanner/lookup",
        json={"payload": payload}
    )
    assert response.status_code == 200
    data = response.json()

    assert data["safety_status"] == "EXPIRING_SOON"
    assert data["days_until_expiry"] is not None
    assert data["days_until_expiry"] <= 60
    assert "EXPIRING SOON" in data["safety_alert"]


def test_scan_lookup_expired_batch_alert(client):
    """Test scanning an expired medicine blister pack triggers EXPIRED alert."""
    payload = "(01)08901030020013(10)DOLO-EXP-001"
    response = client.post(
        "/api/v1/scanner/lookup",
        json={"payload": payload}
    )
    assert response.status_code == 200
    data = response.json()

    assert data["safety_status"] == "EXPIRED"
    assert data["is_expired"] is True
    assert "EXPIRED MEDICATION" in data["safety_alert"]


def test_scan_lookup_recalled_batch_alert(client):
    """Test scanning a recalled batch triggers RECALLED status and displays manufacturer reason."""
    payload = "(01)08901030010014(10)AUG-RECALLED-99"
    response = client.post(
        "/api/v1/scanner/lookup",
        json={"payload": payload}
    )
    assert response.status_code == 200
    data = response.json()

    assert data["safety_status"] == "RECALLED"
    assert data["counterfeit_risk"] == "OFFICIAL_RECALL"
    assert "Class II voluntary" in data["safety_alert"] or "recall" in data["safety_alert"].lower()


def test_scan_lookup_unregistered_barcode_counterfeit_warning(client):
    """Test scanning an unknown/unregistered barcode flags counterfeit warning."""
    payload = "99999999999999"
    response = client.post(
        "/api/v1/scanner/lookup",
        json={"payload": payload}
    )
    assert response.status_code == 200
    data = response.json()

    assert data["safety_status"] == "UNREGISTERED"
    assert data["counterfeit_risk"] == "HIGH_UNKNOWN_CODE"
    assert "UNREGISTERED PRODUCT" in data["safety_alert"]
    assert data["medicine"] is None


def test_public_verify_prescription_qr(client, patient_token, admin_token):
    """Test public endpoint verifying authentic doctor-verified digital prescription."""
    p_tok, _ = patient_token
    a_tok, _ = admin_token

    # 1. Register and approve doctor
    doc_res = client.post(
        "/api/v1/auth/register/doctor",
        json={
            "email": "dr.scanverify@hospital.com",
            "password": "Password123",
            "full_name": "Dr. Pradeep Nair",
            "registration_number": "KMC-2019-112233",
            "medical_council": "Karnataka Medical Council",
            "specialization": "Cardiology",
            "qualification": "MBBS, MD, DM"
        }
    )
    doc_id = doc_res.json()["user"]["id"]
    client.post(
        f"/api/v1/admin/doctors/{doc_id}/verify",
        headers={"Authorization": f"Bearer {a_tok}"},
        json={"status": "APPROVED"}
    )

    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "dr.scanverify@hospital.com", "password": "Password123"}
    )
    d_tok = login_res.json()["access_token"]

    # 2. Upload prescription
    img_bytes = create_dummy_prescription_image()
    up_res = client.post(
        "/api/v1/prescriptions/upload",
        headers={"Authorization": f"Bearer {p_tok}"},
        files={"file": ("rx.png", img_bytes, "image/png")}
    )
    rx_id = up_res.json()["id"]

    # 3. Doctor signs prescription
    client.post(
        f"/api/v1/doctor/prescriptions/{rx_id}/verify-and-sign",
        headers={"Authorization": f"Bearer {d_tok}"},
        json={"doctor_notes": "Cardiac clearance confirmed."}
    )

    # 4. Public QR verification
    verify_res = client.get(f"/api/v1/scanner/verify-rx/{rx_id}")
    assert verify_res.status_code == 200
    verify_data = verify_res.json()

    assert verify_data["is_valid"] is True
    assert "Dr. Pradeep Nair" in verify_data["doctor_name"]
    assert verify_data["doctor_reg_no"] == "KMC-2019-112233"
    assert verify_data["signature_hash"] is not None
    assert "Authentic Doctor-Certified Prescription" in verify_data["verification_message"]
    # Ensure patient medicine list is not leaked publicly (data minimization / privacy)
    assert len(verify_data.get("medicines", [])) == 0


