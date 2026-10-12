import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.interaction import DrugInteraction, InteractionSeverity


def test_compare_bioequivalent_medicines(client: TestClient):
    """Test side-by-side comparison of 3 bioequivalent amoxicillin-clavulanate formulations."""
    payload = {
        "medicine_ids": ["med-001", "med-002", "med-003"]
    }
    response = client.post("/api/v1/medicines/compare", json=payload)
    assert response.status_code == 200

    data = response.json()
    assert len(data["medicines"]) == 3
    assert len(data["matrix"]) > 0

    # Verify summary logic
    summary = data["summary"]
    assert summary["is_same_active_ingredient"] is True
    assert summary["is_same_strength"] is True
    assert summary["is_same_dosage_form"] is True
    assert summary["is_bioequivalent_substitutable"] is True
    assert summary["cheapest_brand_name"] == "Generic Amoxy-Clav 625 (Jan Aushadhi)"
    assert summary["highest_price_brand_name"] == "Augmentin 625 Duo"
    assert summary["cheapest_unit_price"] == 5.85
    assert summary["highest_unit_price"] == 20.45
    assert summary["max_savings_percentage"] > 70.0
    assert "bioequivalent generic substitutes" in summary["clinical_verdict"]

    # Verify matrix structure
    brand_row = next((m for m in data["matrix"] if m["metric_name"] == "Brand Name"), None)
    assert brand_row is not None
    assert brand_row["values"]["med-001"] == "Augmentin 625 Duo"
    assert brand_row["values"]["med-002"] == "Moxikind-CV 625"
    assert brand_row["has_difference"] is True

    # Active composition is identical across all 3
    salt_row = next((m for m in data["matrix"] if m["metric_name"] == "Generic / Salt Name"), None)
    assert salt_row is not None
    assert salt_row["has_difference"] is False

    # Medical disclaimer
    assert "MediSaarth Medical Disclaimer" in data["disclaimer"]


def test_compare_different_drug_classes(client: TestClient):
    """Test comparison of completely distinct therapeutic classes (antibiotic vs statin)."""
    payload = {
        "medicine_ids": ["med-001", "med-010"]
    }
    response = client.post("/api/v1/medicines/compare", json=payload)
    assert response.status_code == 200

    data = response.json()
    summary = data["summary"]
    assert summary["is_same_active_ingredient"] is False
    assert summary["is_bioequivalent_substitutable"] is False
    assert "not therapeutically interchangeable" in summary["clinical_verdict"]

    salt_row = next((m for m in data["matrix"] if m["metric_name"] == "Generic / Salt Name"), None)
    assert salt_row["has_difference"] is True


def test_compare_with_drug_interaction_detection(client: TestClient, db_session: Session):
    """Test that comparison engine flags dangerous drug-drug interactions between compared medications."""
    # Seed an interaction between pantoprazole+domperidone (med-007) and another salt
    interaction = DrugInteraction(
        drug_a_salt="pantoprazole + domperidone",
        drug_b_salt="atorvastatin",
        severity=InteractionSeverity.MODERATE.value,
        description="Increased gastrointestinal discomfort and altered statin metabolism.",
        mechanism="Hepatic competitive metabolic pathways.",
        management_advice="Separate administration times by at least 2 hours."
    )
    db_session.add(interaction)
    db_session.commit()

    payload = {
        "medicine_ids": ["med-007", "med-010"]  # Pan-D and Lipitor 20
    }
    response = client.post("/api/v1/medicines/compare", json=payload)
    assert response.status_code == 200

    data = response.json()
    interactions = data["interactions"]
    assert interactions["total_interactions_found"] >= 1
    assert any("atorvastatin" in i["drug_a_salt"] or "atorvastatin" in i["drug_b_salt"] for i in interactions["interactions"])


def test_compare_maximum_four_medicines(client: TestClient):
    """Test comparing exactly 4 medicines simultaneously."""
    payload = {
        "medicine_ids": ["med-010", "med-011", "med-012", "med-013"]
    }
    response = client.post("/api/v1/medicines/compare", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert len(data["medicines"]) == 4


def test_compare_validation_under_minimum(client: TestClient):
    """Test validation failure when fewer than 2 medicines are provided."""
    payload = {"medicine_ids": ["med-001"]}
    response = client.post("/api/v1/medicines/compare", json=payload)
    assert response.status_code == 422


def test_compare_validation_exceeds_maximum(client: TestClient):
    """Test validation failure when more than 4 medicines are provided."""
    payload = {
        "medicine_ids": ["med-001", "med-002", "med-003", "med-010", "med-011"]
    }
    response = client.post("/api/v1/medicines/compare", json=payload)
    assert response.status_code == 422


def test_compare_validation_duplicate_ids(client: TestClient):
    """Test rejection when same medicine ID is duplicated resulting in < 2 unique medicines."""
    payload = {"medicine_ids": ["med-001", "med-001"]}
    response = client.post("/api/v1/medicines/compare", json=payload)
    assert response.status_code == 400
    assert "at least 2 distinct medicine IDs" in response.json()["detail"]


def test_compare_nonexistent_medicine_id(client: TestClient):
    """Test 404 error response when medicine ID does not exist in catalog."""
    payload = {"medicine_ids": ["med-001", "med-nonexistent-999"]}
    response = client.post("/api/v1/medicines/compare", json=payload)
    assert response.status_code == 404
    assert "med-nonexistent-999" in response.json()["detail"]
