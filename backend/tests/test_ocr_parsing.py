import io
import pytest
from PIL import Image
from app.services.ocr_service import (
    parse_prescription_line_entities,
    fuzzy_match_medicine
)
from app.models.user import UserRole, User
from app.utils.security import hash_password, create_access_token


def create_dummy_prescription_image() -> bytes:
    """Helper to create a small valid in-memory PNG image."""
    img = Image.new("RGB", (300, 200), color=(255, 255, 255))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_parse_prescription_line_entities_variations():
    """Unit test for regex entity extraction on varied clinical prescription lines."""
    # Line 1: Standard line with dosage, frequency, and instructions
    line1 = "1. Tab Augmentin 625 Duo - 1-0-1 - 5 days - After food"
    p1 = parse_prescription_line_entities(line1)
    assert p1 is not None
    assert "Augmentin" in p1["candidate_name"]
    assert "1-0-1" in p1["frequency"]
    assert p1["duration"] == "5 days"
    assert "After food" in p1["instructions"]

    # Line 2: Capsule with before food instructions
    line2 = "2. Cap Pan-D 40mg + 30mg - 1-0-0 - 10 days - Before breakfast"
    p2 = parse_prescription_line_entities(line2)
    assert p2 is not None
    assert "Pan" in p2["candidate_name"]
    assert "40mg + 30mg" in p2["dosage"]
    assert "1-0-0" in p2["frequency"]
    assert p2["duration"] == "10 days"
    assert "Before food" in p2["instructions"]

    # Line 3: TDS Latin abbreviation with SOS
    line3 = "3. Tab Dolo 650mg - TDS - 3 days - SOS fever"
    p3 = parse_prescription_line_entities(line3)
    assert p3 is not None
    assert "Dolo" in p3["candidate_name"]
    assert "650mg" in p3["dosage"]
    assert "TDS" in p3["frequency"]
    assert p3["duration"] == "3 days"


def test_fuzzy_match_medicine_catalog(client, db_session):
    """Test RapidFuzz matching extracted OCR strings with catalog medicines."""
    # Test typo 'Augmntin' matches 'Augmentin 625 Duo'
    med, brand_name, score = fuzzy_match_medicine(db_session, "Augmntin")
    assert med is not None
    assert "Augmentin" in brand_name
    assert score >= 70.0

    # Test 'Dolo' matches 'Dolo 650'
    med_dolo, brand_dolo, score_dolo = fuzzy_match_medicine(db_session, "Dolo")
    assert med_dolo is not None
    assert "Dolo 650" in brand_dolo
    assert score_dolo >= 75.0


def test_prescription_upload_endpoint(client, patient_token):
    """Test multipart prescription image upload, OCR extraction, and item creation."""
    tok, patient = patient_token
    img_bytes = create_dummy_prescription_image()

    response = client.post(
        "/api/v1/prescriptions/upload",
        headers={"Authorization": f"Bearer {tok}"},
        files={"file": ("prescription_scan.png", img_bytes, "image/png")},
        data={"patient_notes": "Prescribed by Dr. Verma for acute bronchitis."}
    )
    assert response.status_code == 201
    data = response.json()

    assert data["patient_id"] == patient.id
    assert data["status"] == "PENDING_REVIEW"
    assert "uploads/prescriptions" in data["image_url"]
    assert len(data["items"]) >= 3

    # Check extracted items are linked with database medicines
    item_names = [it["medicine_name"] for it in data["items"]]
    assert any("Augmentin" in name for name in item_names)
    assert any("Pan-D" in name or "Pan" in name for name in item_names)
    assert any("Dolo" in name for name in item_names)

    first_item = data["items"][0]
    assert first_item["matched_medicine_id"] is not None
    assert first_item["matched_medicine"]["brand_name"] is not None


def test_patient_can_edit_items_before_verification(client, patient_token):
    """Test patient correcting OCR errors before submitting to doctor."""
    tok, _ = patient_token
    img_bytes = create_dummy_prescription_image()

    # Upload
    upload_res = client.post(
        "/api/v1/prescriptions/upload",
        headers={"Authorization": f"Bearer {tok}"},
        files={"file": ("prescription.png", img_bytes, "image/png")}
    )
    rx_id = upload_res.json()["id"]
    item_id = upload_res.json()["items"][0]["id"]

    # Edit item
    update_res = client.put(
        f"/api/v1/prescriptions/{rx_id}/items",
        headers={"Authorization": f"Bearer {tok}"},
        json={
            "items": [
                {
                    "id": item_id,
                    "medicine_name": "Augmentin 625 Duo",
                    "dosage": "625mg",
                    "frequency": "1-0-1 (After Food)",
                    "duration": "7 days",
                    "instructions": "Take with full glass of water"
                }
            ],
            "patient_notes": "Corrected duration from 5 to 7 days based on verbal advice."
        }
    )
    assert update_res.status_code == 200
    updated_items = update_res.json()["items"]
    matching_item = next(it for it in updated_items if it["id"] == item_id)
    assert matching_item["duration"] == "7 days"
    assert matching_item["instructions"] == "Take with full glass of water"


def test_patient_isolation_unauthorized_access(client, patient_token, db_session):
    """Test that a patient cannot view or edit another patient's prescription."""
    tok1, patient1 = patient_token

    # Create second patient
    patient2 = User(
        email="otherpatient@example.com",
        password_hash=hash_password("Pass123"),
        full_name="Other Patient",
        role=UserRole.PATIENT.value,
        is_active=True
    )
    db_session.add(patient2)
    db_session.commit()
    db_session.refresh(patient2)
    tok2 = create_access_token({"sub": patient2.id, "email": patient2.email, "role": patient2.role})

    # Patient 1 uploads
    img_bytes = create_dummy_prescription_image()
    upload_res = client.post(
        "/api/v1/prescriptions/upload",
        headers={"Authorization": f"Bearer {tok1}"},
        files={"file": ("rx.png", img_bytes, "image/png")}
    )
    rx_id = upload_res.json()["id"]

    # Patient 2 tries to access Patient 1's prescription
    forbidden_res = client.get(
        f"/api/v1/prescriptions/{rx_id}",
        headers={"Authorization": f"Bearer {tok2}"}
    )
    assert forbidden_res.status_code == 403
    assert "Access denied" in forbidden_res.json()["detail"]


def test_prescription_upload_mime_validation_rejects_non_image(client, patient_token):
    """Test that uploading a fake non-image payload is rejected with HTTP 400."""
    tok, _ = patient_token
    fake_bytes = b"Hello world, this is a plain text file pretending to be an image! " * 5

    response = client.post(
        "/api/v1/prescriptions/upload",
        headers={"Authorization": f"Bearer {tok}"},
        files={"file": ("malicious.png", fake_bytes, "image/png")}
    )
    assert response.status_code == 400
    assert "Invalid file" in response.json()["detail"]


def test_prescription_ocr_source_disclosure(client, patient_token):
    """Test that OCR source provenance is disclosed in prescription metadata."""
    tok, _ = patient_token
    img_bytes = create_dummy_prescription_image()

    response = client.post(
        "/api/v1/prescriptions/upload",
        headers={"Authorization": f"Bearer {tok}"},
        files={"file": ("rx.png", img_bytes, "image/png")},
        data={"patient_notes": "Followup consultation"}
    )
    assert response.status_code == 201
    data = response.json()
    assert "patient_notes" in data
    assert "[OCR Source:" in data["patient_notes"]

