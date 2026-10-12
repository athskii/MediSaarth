import pytest
from fastapi.testclient import TestClient


def test_list_stores_endpoint(client: TestClient):
    """Test retrieving pharmacy stores and Jan Aushadhi Kendras."""
    res = client.get("/api/v1/stores")
    assert res.status_code == 200
    data = res.json()
    assert "total_stores_found" in data
    assert "stores" in data
    assert data["total_stores_found"] > 0
    assert any(s["is_jan_aushadhi"] for s in data["stores"])


def test_filter_stores_by_city(client: TestClient):
    """Test filtering stores by city."""
    res = client.get("/api/v1/stores?city=Mumbai")
    assert res.status_code == 200
    data = res.json()
    assert len(data["stores"]) > 0
    assert all(s["city"] == "Mumbai" for s in data["stores"])


def test_filter_stores_jan_aushadhi_only(client: TestClient):
    """Test filtering strictly for PMBJP Jan Aushadhi Kendras."""
    res = client.get("/api/v1/stores?store_type=JAN_AUSHADHI")
    assert res.status_code == 200
    data = res.json()
    assert len(data["stores"]) > 0
    assert all(s["is_jan_aushadhi"] for s in data["stores"])


def test_stores_for_medicine_id(client: TestClient):
    """Test checking store availability for a specific medicine ID."""
    # Find a medicine first
    search_res = client.get("/api/v1/medicines/search?q=Augmentin")
    assert search_res.status_code == 200
    search_data = search_res.json()
    assert len(search_data["results"]) > 0
    med_id = search_data["results"][0]["medicine"]["id"]

    res = client.get(f"/api/v1/stores/medicine/{med_id}")
    assert res.status_code == 200
    data = res.json()
    assert data["medicine"]["id"] == med_id
    assert "in_stock_stores_count" in data
    assert len(data["stores"]) > 0
    # First store should have inventory details
    first_store = data["stores"][0]
    assert "inventory" in first_store
    assert "stock_status" in first_store["inventory"]
    assert "generic_price" in first_store["inventory"]


def test_reserve_medication_at_store(client: TestClient):
    """Test reserving medicine units at a store."""
    payload = {
        "medicine_name": "Augmentin 625 Duo",
        "quantity": 2,
        "patient_name": "Sahil Dhanawade",
        "patient_phone": "+91 98201 12345",
        "is_doctor_referral": False
    }
    res = client.post("/api/v1/stores/store-mum-01/reserve", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "CONFIRMED"
    assert "reservation_code" in data
    assert data["store_id"] == "store-mum-01"
    assert data["medicine_name"] == "Augmentin 625 Duo"
