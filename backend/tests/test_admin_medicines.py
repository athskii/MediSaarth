import io
from datetime import date, timedelta
import pytest
from app.models.medicine import Medicine, MedicineBatch, MedicineAuditLog


def test_admin_access_control(client, patient_token):
    """Test non-admin users receive 403 Forbidden on admin medicine endpoints."""
    tok, _ = patient_token

    # Overview endpoint
    res = client.get("/api/v1/admin/medicines/overview", headers={"Authorization": f"Bearer {tok}"})
    assert res.status_code == 403

    # List endpoint
    res = client.get("/api/v1/admin/medicines", headers={"Authorization": f"Bearer {tok}"})
    assert res.status_code == 403

    # Create endpoint
    res = client.post("/api/v1/admin/medicines", headers={"Authorization": f"Bearer {tok}"}, json={"brand_name": "Test"})
    assert res.status_code == 403


def test_admin_medicine_overview_stats(client, admin_token):
    """Test real database aggregations for medicine inventory overview."""
    tok, _ = admin_token

    res = client.get("/api/v1/admin/medicines/overview", headers={"Authorization": f"Bearer {tok}"})
    assert res.status_code == 200
    data = res.json()

    assert "total_medicines" in data
    assert "available_products" in data
    assert "unavailable_products" in data
    assert "low_stock_products" in data
    assert "expired_batches" in data
    assert "nearing_expiry_batches" in data
    assert "total_stock_units" in data
    assert data["total_medicines"] > 0
    assert data["total_stock_units"] >= 0


def test_admin_medicine_crud_and_audit(client, admin_token, db_session):
    """Test full CRUD lifecycle for a medicine formulation and audit trail logging."""
    tok, admin_user = admin_token

    # 1. CREATE
    payload = {
        "brand_name": "Glucophage 500",
        "generic_name": "Metformin Hydrochloride",
        "composition": "Metformin Hydrochloride IP 500mg",
        "normalized_salt": "metformin",
        "dosage_form": "Tablet",
        "strength": "500mg",
        "manufacturer": "Merck S.A.S.",
        "mrp": 45.0,
        "pack_size": "10 Tablets",
        "unit_price": 4.5,
        "prescription_required": True,
        "schedule_category": "Schedule H",
        "uses": "Type 2 Diabetes Mellitus management",
        "side_effects": "Mild GI distress, metallic taste",
        "contraindications": "Severe renal impairment (eGFR < 30)",
        "storage_instructions": "Store below 30°C",
        "verification_status": "VERIFIED",
        "is_active": True,
        "initial_batch_number": "GLU-2026-01",
        "initial_stock_quantity": 250,
        "initial_supplier": "Merck Supply Chain"
    }

    create_res = client.post(
        "/api/v1/admin/medicines",
        headers={"Authorization": f"Bearer {tok}"},
        json=payload
    )
    assert create_res.status_code == 201
    created_data = create_res.json()
    med_id = created_data["medicine"]["id"]
    assert created_data["medicine"]["brand_name"] == "Glucophage 500"
    assert len(created_data["batches"]) == 1
    assert created_data["batches"][0]["stock_quantity"] == 250

    # Verify audit log recorded creation
    audit_logs = db_session.query(MedicineAuditLog).filter(MedicineAuditLog.medicine_id == med_id).all()
    assert len(audit_logs) >= 1
    assert any(log.action == "CREATE" for log in audit_logs)

    # 2. READ (Detail)
    get_res = client.get(
        f"/api/v1/admin/medicines/{med_id}",
        headers={"Authorization": f"Bearer {tok}"}
    )
    assert get_res.status_code == 200
    assert get_res.json()["medicine"]["brand_name"] == "Glucophage 500"

    # 3. UPDATE
    update_res = client.put(
        f"/api/v1/admin/medicines/{med_id}",
        headers={"Authorization": f"Bearer {tok}"},
        json={"mrp": 48.0, "unit_price": 4.8, "storage_instructions": "Store at 25°C"}
    )
    assert update_res.status_code == 200
    assert update_res.json()["medicine"]["mrp"] == 48.0
    assert update_res.json()["medicine"]["unit_price"] == 4.8

    # Verify audit log recorded update
    audit_update = db_session.query(MedicineAuditLog).filter(
        MedicineAuditLog.medicine_id == med_id,
        MedicineAuditLog.action == "UPDATE"
    ).first()
    assert audit_update is not None

    # 4. TOGGLE ARCHIVE (Soft Delete)
    archive_res = client.patch(
        f"/api/v1/admin/medicines/{med_id}/archive",
        headers={"Authorization": f"Bearer {tok}"}
    )
    assert archive_res.status_code == 200
    assert archive_res.json()["is_active"] is False

    # 5. RESTORE
    restore_res = client.patch(
        f"/api/v1/admin/medicines/{med_id}/archive",
        headers={"Authorization": f"Bearer {tok}"}
    )
    assert restore_res.status_code == 200
    assert restore_res.json()["is_active"] is True

    # 6. VERIFICATION STATUS CHANGE
    verify_res = client.patch(
        f"/api/v1/admin/medicines/{med_id}/verification?status=UNDER_REVIEW",
        headers={"Authorization": f"Bearer {tok}"}
    )
    assert verify_res.status_code == 200
    assert verify_res.json()["verification_status"] == "UNDER_REVIEW"


def test_admin_batch_inventory_management(client, admin_token, db_session):
    """Test adding, modifying, and deleting batches with stock quantities and expiry."""
    tok, _ = admin_token

    # Create dummy medicine first
    med = Medicine(
        brand_name="Test Statin 10",
        generic_name="Atorvastatin",
        composition="Atorvastatin 10mg",
        normalized_salt="atorvastatin",
        dosage_form="Tablet",
        strength="10mg",
        manufacturer="Apex Pharma",
        mrp=90.0,
        pack_size="10 Tablets",
        unit_price=9.0,
        uses="Cholesterol",
        side_effects="Myalgia",
        contraindications="Liver disease",
        is_active=True
    )
    db_session.add(med)
    db_session.commit()
    db_session.refresh(med)

    # 1. ADD BATCH
    today = date.today()
    batch_payload = {
        "batch_number": "BAT-TEST-99",
        "expiry_date": (today + timedelta(days=400)).isoformat(),
        "manufacturing_date": (today - timedelta(days=60)).isoformat(),
        "stock_quantity": 500,
        "supplier": "Apex Logistics",
        "reorder_level": 50
    }

    add_res = client.post(
        f"/api/v1/admin/medicines/{med.id}/batches",
        headers={"Authorization": f"Bearer {tok}"},
        json=batch_payload
    )
    assert add_res.status_code == 201
    batch_data = add_res.json()
    batch_id = batch_data["id"]
    assert batch_data["stock_quantity"] == 500
    assert batch_data["is_low_stock"] is False

    # 2. UPDATE BATCH (e.g. low stock and recall)
    update_batch_res = client.put(
        f"/api/v1/admin/medicines/{med.id}/batches/{batch_id}",
        headers={"Authorization": f"Bearer {tok}"},
        json={
            "stock_quantity": 15,  # <= 50 reorder level
            "is_recalled": True,
            "recall_reason": "Labeling misprint"
        }
    )
    assert update_batch_res.status_code == 200
    updated_data = update_batch_res.json()
    assert updated_data["stock_quantity"] == 15
    assert updated_data["is_low_stock"] is True
    assert updated_data["is_recalled"] is True

    # 3. LIST BATCHES GLOBAL
    batches_res = client.get(
        f"/api/v1/admin/batches?medicine_id={med.id}",
        headers={"Authorization": f"Bearer {tok}"}
    )
    assert batches_res.status_code == 200
    assert len(batches_res.json()) >= 1

    # 4. DELETE BATCH
    del_res = client.delete(
        f"/api/v1/admin/medicines/{med.id}/batches/{batch_id}",
        headers={"Authorization": f"Bearer {tok}"}
    )
    assert del_res.status_code == 200

    # Verify batch is deleted
    assert db_session.query(MedicineBatch).filter(MedicineBatch.id == batch_id).first() is None


def test_admin_csv_export_and_import(client, admin_token):
    """Test bulk export and import of medicines via CSV."""
    tok, _ = admin_token

    # 1. EXPORT CSV
    export_res = client.get(
        "/api/v1/admin/medicines/export/csv",
        headers={"Authorization": f"Bearer {tok}"}
    )
    assert export_res.status_code == 200
    assert "text/csv" in export_res.headers.get("content-type", "")
    csv_text = export_res.text
    assert "brand_name" in csv_text
    assert "generic_name" in csv_text
    assert "unit_price" in csv_text

    # 2. IMPORT CSV
    csv_content = (
        "brand_name,generic_name,composition,normalized_salt,dosage_form,strength,manufacturer,mrp,unit_price,pack_size,prescription_required\n"
        "BulkMed Test A,Paracetamol,Paracetamol 500mg,paracetamol,Tablet,500mg,Bulk Pharma,25.0,2.5,10 Tabs,false\n"
        "BulkMed Test B,Amoxicillin,Amoxicillin 250mg,amoxicillin,Capsule,250mg,Bulk Pharma,80.0,8.0,10 Caps,true\n"
    )

    import_res = client.post(
        "/api/v1/admin/medicines/import/csv",
        headers={"Authorization": f"Bearer {tok}"},
        files={"file": ("bulk_test.csv", io.BytesIO(csv_content.encode("utf-8")), "text/csv")}
    )
    assert import_res.status_code == 200
    import_data = import_res.json()
    assert import_data["created_count"] == 2
    assert import_data["total_rows"] == 2


def test_admin_audit_logs_query(client, admin_token):
    """Test querying administrative audit logs with filtering."""
    tok, _ = admin_token

    res = client.get(
        "/api/v1/admin/medicines/audit-logs?limit=50",
        headers={"Authorization": f"Bearer {tok}"}
    )
    assert res.status_code == 200
    logs = res.json()
    assert isinstance(logs, list)
