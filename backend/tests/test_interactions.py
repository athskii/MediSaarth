import io
import pytest
from PIL import Image


def create_dummy_prescription_image() -> bytes:
    img = Image.new("RGB", (300, 200), color=(255, 255, 255))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_interaction_check_severe_atorvastatin_clarithromycin(client):
    """Test detecting SEVERE interaction between Atorvastatin and Clarithromycin."""
    response = client.post(
        "/api/v1/interactions/check",
        json={
            "salt_names": ["atorvastatin", "clarithromycin"]
        }
    )
    assert response.status_code == 200
    data = response.json()

    assert data["total_drugs_analyzed"] == 2
    assert data["total_interactions_found"] == 1
    assert data["highest_severity"] == "SEVERE"
    assert data["safety_status"] == "HIGH_RISK"

    interaction = data["interactions"][0]
    assert "rhabdomyolysis" in interaction["description"].lower() or "myopathy" in interaction["description"].lower()
    assert "cyp3a4" in interaction["mechanism"].lower()
    assert "HIGH-RISK INTERACTION" in data["clinical_advisory"]


def test_interaction_check_contraindicated_metformin_contrast(client):
    """Test detecting CONTRAINDICATED interaction between Metformin and Iodinated Radiocontrast."""
    response = client.post(
        "/api/v1/interactions/check",
        json={
            "salt_names": ["metformin", "iodinated radiocontrast"]
        }
    )
    assert response.status_code == 200
    data = response.json()

    assert data["highest_severity"] == "CONTRAINDICATED"
    assert data["safety_status"] == "CONTRAINDICATED"
    assert "lactic acidosis" in data["interactions"][0]["description"].lower()
    assert "CONTRAINDICATION ALERT" in data["clinical_advisory"]


def test_interaction_check_safe_pair(client):
    """Test that mutually safe medications pass screening with SAFE status and 0 interactions."""
    response = client.post(
        "/api/v1/interactions/check",
        json={
            "salt_names": ["paracetamol", "fexofenadine"]
        }
    )
    assert response.status_code == 200
    data = response.json()

    assert data["total_interactions_found"] == 0
    assert data["highest_severity"] is None
    assert data["safety_status"] == "SAFE"
    assert "Safety Screening Passed" in data["clinical_advisory"]


def test_interaction_check_by_catalog_medicine_ids(client):
    """Test DDI check combining catalog medicine ID (Lipitor 20) with active salt (Clarithromycin)."""
    # med-010 is Lipitor 20 (atorvastatin)
    response = client.post(
        "/api/v1/interactions/check",
        json={
            "medicine_ids": ["med-010"],
            "salt_names": ["clarithromycin"]
        }
    )
    assert response.status_code == 200
    data = response.json()

    assert data["total_interactions_found"] >= 1
    interaction = data["interactions"][0]
    assert "Lipitor 20" in [interaction["drug_a_name"], interaction["drug_b_name"]]
    assert interaction["severity"] == "SEVERE"


def test_compound_salt_decomposition(client):
    """Test compound formulation (Pantoprazole + Domperidone) decomposing into components
    and flagging domperidone QT prolongation risk with clarithromycin.
    """
    response = client.post(
        "/api/v1/interactions/check",
        json={
            "salt_names": ["pantoprazole + domperidone", "clarithromycin"]
        }
    )
    assert response.status_code == 200
    data = response.json()

    assert data["total_interactions_found"] >= 1
    interaction = data["interactions"][0]
    assert interaction["severity"] == "SEVERE"
    assert "qt" in interaction["description"].lower() or "ventricular" in interaction["description"].lower()


def test_pair_get_endpoint(client):
    """Test direct GET /interactions/pair endpoint."""
    response = client.get("/api/v1/interactions/pair?drug_a=telmisartan&drug_b=ibuprofen")
    assert response.status_code == 200
    data = response.json()

    assert data["total_interactions_found"] == 1
    assert data["interactions"][0]["severity"] == "MODERATE"
    assert "kidney" in data["interactions"][0]["description"].lower() or "antihypertensive" in data["interactions"][0]["description"].lower()


def test_prescription_ddi_evaluation_endpoint(client, patient_token):
    """Test evaluating all medicines inside an uploaded prescription for pairwise interactions."""
    tok, _ = patient_token
    img_bytes = create_dummy_prescription_image()

    # Upload prescription containing multiple extracted medicines
    upload_res = client.post(
        "/api/v1/prescriptions/upload",
        headers={"Authorization": f"Bearer {tok}"},
        files={"file": ("rx.png", img_bytes, "image/png")}
    )
    rx_id = upload_res.json()["id"]

    # Evaluate DDI for this prescription
    ddi_res = client.get(f"/api/v1/interactions/prescription/{rx_id}")
    assert ddi_res.status_code == 200
    data = ddi_res.json()
    assert "safety_status" in data
    assert data["total_drugs_analyzed"] >= 2


def test_interaction_check_insufficient_data(client):
    """Test that submitting fewer than 2 medicines returns INSUFFICIENT_DATA rather than misleading SAFE."""
    # 0 medicines
    res_zero = client.post("/api/v1/interactions/check", json={"salt_names": []})
    assert res_zero.status_code == 200
    data_zero = res_zero.json()
    assert data_zero["safety_status"] == "INSUFFICIENT_DATA"
    assert data_zero["total_drugs_analyzed"] == 0
    assert "dataset_version" in data_zero
    assert "dataset_source" in data_zero

    # 1 medicine
    res_one = client.post("/api/v1/interactions/check", json={"salt_names": ["paracetamol"]})
    assert res_one.status_code == 200
    data_one = res_one.json()
    assert data_one["safety_status"] == "INSUFFICIENT_DATA"
    assert data_one["total_drugs_analyzed"] == 1
    assert "requires at least two medications" in data_one["clinical_advisory"].lower()

