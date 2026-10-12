import pytest
from app.models.order import Order, OrderItem, OrderStatus, PaymentStatus, PaymentMethod


def test_admin_orders_access_control(client, patient_token):
    """Test non-admin users cannot access order management routes."""
    tok, _ = patient_token

    # List orders
    res = client.get("/api/v1/admin/orders", headers={"Authorization": f"Bearer {tok}"})
    assert res.status_code == 403

    # Order stats
    res = client.get("/api/v1/admin/orders/stats", headers={"Authorization": f"Bearer {tok}"})
    assert res.status_code == 403

    # Create order
    res = client.post("/api/v1/admin/orders", headers={"Authorization": f"Bearer {tok}"}, json={})
    assert res.status_code == 403


def test_admin_order_lifecycle(client, admin_token, db_session):
    """Test full administrative lifecycle: create, list, filter, get detail, update status, and delete."""
    tok, _ = admin_token
    headers = {"Authorization": f"Bearer {tok}"}

    # 1. Create order
    payload = {
        "customer_name": "Kavita Rao",
        "customer_email": "kavita.rao@example.com",
        "customer_phone": "+91 98450 11223",
        "shipping_address": "402 Orchid Woods, Hennur Main Rd, Bengaluru 560077",
        "payment_method": "UPI",
        "payment_status": "PAID",
        "notes": "Please verify outer packaging seal before shipping.",
        "items": [
            {
                "medicine_name": "Augmentin 625 Duo",
                "dosage_form": "Tablet",
                "strength": "625mg",
                "batch_number": "BT-001-01",
                "quantity": 2,
                "unit_price": 201.50
            },
            {
                "medicine_name": "Dolo 650",
                "dosage_form": "Tablet",
                "strength": "650mg",
                "batch_number": "BT-004-01",
                "quantity": 1,
                "unit_price": 32.00
            }
        ]
    }
    create_res = client.post("/api/v1/admin/orders", headers=headers, json=payload)
    assert create_res.status_code == 201
    order_data = create_res.json()
    order_id = order_data["id"]
    assert order_data["customer_name"] == "Kavita Rao"
    assert order_data["total_amount"] == 435.0
    assert order_data["status"] == "PENDING"
    assert len(order_data["items"]) == 2

    # 2. Get order stats
    stats_res = client.get("/api/v1/admin/orders/stats", headers=headers)
    assert stats_res.status_code == 200
    stats = stats_res.json()
    assert stats["total_orders"] >= 1
    assert stats["pending_orders"] >= 1
    assert stats["total_revenue"] >= 435.0

    # 3. List orders with search filter
    list_res = client.get("/api/v1/admin/orders?search=Kavita", headers=headers)
    assert list_res.status_code == 200
    list_data = list_res.json()
    assert list_data["total"] >= 1
    found_order = next((o for o in list_data["items"] if o["id"] == order_id), None)
    assert found_order is not None

    # 4. Get order detail
    detail_res = client.get(f"/api/v1/admin/orders/{order_id}", headers=headers)
    assert detail_res.status_code == 200
    detail = detail_res.json()
    assert detail["id"] == order_id
    assert detail["customer_email"] == "kavita.rao@example.com"
    assert len(detail["items"]) == 2

    # 5. Update order status: move to DISPATCHED with tracking number
    status_update_res = client.put(
        f"/api/v1/admin/orders/{order_id}/status",
        headers=headers,
        json={
            "status": "DISPATCHED",
            "tracking_number": "DTDC-BLR-88992",
            "notes": "Handed over to DTDC express courier"
        }
    )
    assert status_update_res.status_code == 200
    updated_order = status_update_res.json()
    assert updated_order["status"] == "DISPATCHED"
    assert updated_order["tracking_number"] == "DTDC-BLR-88992"

    # 6. Invalid status rejection
    invalid_res = client.put(
        f"/api/v1/admin/orders/{order_id}/status",
        headers=headers,
        json={"status": "INVALID_STATE"}
    )
    assert invalid_res.status_code == 400

    # 7. Delete order
    del_res = client.delete(f"/api/v1/admin/orders/{order_id}", headers=headers)
    assert del_res.status_code == 200

    # 8. Verify order is deleted
    not_found_res = client.get(f"/api/v1/admin/orders/{order_id}", headers=headers)
    assert not_found_res.status_code == 404
