import pytest


def test_search_by_brand_exact(client):
    """Test exact and prefix brand name searching."""
    response = client.get("/api/v1/medicines/search?q=Augmentin&type=brand")
    assert response.status_code == 200
    data = response.json()
    assert data["total_results"] >= 1
    first_result = data["results"][0]
    assert "Augmentin" in first_result["medicine"]["brand_name"]
    assert first_result["match_score"] >= 85.0


def test_search_by_brand_fuzzy_tolerance(client):
    """Test fuzzy tolerance matching when patient misspells brand name (e.g. 'Augmntin')."""
    response = client.get("/api/v1/medicines/search?q=Augmntin&type=brand")
    assert response.status_code == 200
    data = response.json()
    assert data["total_results"] >= 1
    first_result = data["results"][0]
    assert "Augmentin" in first_result["medicine"]["brand_name"]
    assert first_result["match_type"] == "brand_fuzzy"


def test_search_by_generic_salt(client):
    """Test searching by active chemical ingredient / salt name."""
    response = client.get("/api/v1/medicines/search?q=amoxicillin&type=salt")
    assert response.status_code == 200
    data = response.json()
    assert data["total_results"] >= 2
    # Verify all returned drugs share the active salt
    for res in data["results"]:
        assert "amoxicillin" in res["medicine"]["normalized_salt"]


def test_search_by_symptom_indication(client):
    """Test semantic symptom searching (e.g., 'fever' maps to antipyretics like paracetamol)."""
    response = client.get("/api/v1/medicines/search?q=fever&type=symptom")
    assert response.status_code == 200
    data = response.json()
    assert data["total_results"] >= 1
    brand_names = [r["medicine"]["brand_name"] for r in data["results"]]
    assert any("Dolo" in b or "Calpol" in b or "Paracetamol" in b for b in brand_names)


def test_generic_bioequivalent_alternatives_and_price_comparison(client):
    """Test retrieving bioequivalent alternatives for branded Augmentin 625 Duo,
    verifying price ranking, cheapest generic identification, and savings calculation.
    """
    response = client.get("/api/v1/medicines/med-001/alternatives")
    assert response.status_code == 200
    data = response.json()

    # Reference drug assertions
    assert data["reference_medicine"]["id"] == "med-001"
    assert data["reference_medicine"]["unit_price"] == 20.45
    assert data["normalized_salt"] == "amoxicillin + clavulanic acid"
    assert data["strength"] == "625mg"

    # Alternatives assertions
    assert data["total_alternatives_found"] >= 2
    alt_brands = [a["brand_name"] for a in data["alternatives"]]
    assert "Moxikind-CV 625" in alt_brands
    assert "Generic Amoxy-Clav 625 (Jan Aushadhi)" in alt_brands

    # Verify cheapest alternative is correctly identified
    cheapest = data["cheapest_alternative"]
    assert cheapest is not None
    assert cheapest["brand_name"] == "Generic Amoxy-Clav 625 (Jan Aushadhi)"
    assert cheapest["unit_price"] == 5.85
    assert cheapest["is_cheaper"] is True

    # Verify maximum savings calculation: (20.45 - 5.85) / 20.45 = ~71.4%
    assert data["max_savings_percentage"] >= 70.0
    assert "Bioequivalent generic alternatives" in data["clinical_advisory"]


def test_search_highlights_cheaper_generic_available(client):
    """Test that search results automatically flag when a cheaper generic bioequivalent is available."""
    response = client.get("/api/v1/medicines/search?q=Augmentin")
    assert response.status_code == 200
    data = response.json()
    first_item = data["results"][0]
    assert first_item["has_cheaper_generic"] is True
    assert first_item["cheapest_unit_price"] == 5.85
    assert first_item["max_savings_percentage"] >= 70.0


def test_get_medicine_details_monograph(client):
    """Test fetching full pharmaceutical monograph and batch information."""
    response = client.get("/api/v1/medicines/med-001")
    assert response.status_code == 200
    med = response.json()
    assert med["brand_name"] == "Augmentin 625 Duo"
    assert med["composition"] == "Amoxicillin 500mg + Clavulanic Acid 125mg"
    assert med["dosage_form"] == "Tablet"
    assert "Bacterial infections" in med["uses"]
    assert "Penicillin allergy" in med["contraindications"]
    assert len(med["batches"]) >= 1


def test_nonexistent_medicine_returns_404(client):
    """Test invalid medicine ID returns 404 Not Found."""
    response = client.get("/api/v1/medicines/non-existent-id")
    assert response.status_code == 404
    assert "not found" in response.json()["detail"].lower()


def test_admin_can_create_medicine(client, admin_token):
    """Test administrator can add a new pharmaceutical product to the catalog."""
    tok, _ = admin_token
    new_med = {
        "brand_name": "Azithral 500",
        "generic_name": "Azithromycin Tablets IP",
        "composition": "Azithromycin 500mg",
        "normalized_salt": "azithromycin",
        "dosage_form": "Tablet",
        "strength": "500mg",
        "manufacturer": "Alembic Pharmaceuticals Ltd",
        "mrp": 120.00,
        "pack_size": "5 Tablets",
        "unit_price": 24.00,
        "prescription_required": True,
        "schedule_category": "Schedule H",
        "uses": "Upper respiratory tract infections, tonsillitis, pharyngitis.",
        "side_effects": "Nausea, diarrhea, abdominal pain.",
        "contraindications": "Hepatic dysfunction, known hypersensitivity to macrolides."
    }
    response = client.post(
        "/api/v1/medicines",
        headers={"Authorization": f"Bearer {tok}"},
        json=new_med
    )
    assert response.status_code == 201
    data = response.json()
    assert data["brand_name"] == "Azithral 500"
    assert data["unit_price"] == 24.00


def test_patient_cannot_create_medicine(client, patient_token):
    """Test RBAC prevents regular patients from modifying or adding medicine catalog entries."""
    tok, _ = patient_token
    response = client.post(
        "/api/v1/medicines",
        headers={"Authorization": f"Bearer {tok}"},
        json={"brand_name": "Unauthorized Medicine"}
    )
    assert response.status_code == 403
    assert "Requires one of the following roles: ADMIN" in response.json()["detail"]
