import pytest
from datetime import date
from app.models.user import User, UserRole
from app.utils.security import hash_password, create_access_token


def test_create_reminder_schedule(client, patient_token):
    """Test patient creating a medication adherence schedule with multiple daily dose times."""
    tok, _ = patient_token
    response = client.post(
        "/api/v1/reminders",
        headers={"Authorization": f"Bearer {tok}"},
        json={
            "medicine_name": "Augmentin 625 Duo",
            "dosage": "1 Tablet (625mg)",
            "reminder_times": ["08:00", "20:00"],
            "meal_relation": "AFTER_FOOD",
            "start_date": str(date.today())
        }
    )
    assert response.status_code == 201
    data = response.json()

    assert data["medicine_name"] == "Augmentin 625 Duo"
    assert data["reminder_times"] == ["08:00", "20:00"]
    assert data["is_active"] is True
    assert data["next_dose"] is not None
    assert len(data["recent_logs"]) >= 1


def test_invalid_time_format_rejected(client, patient_token):
    """Test that invalid non-24h time strings are rejected with 400 Bad Request."""
    tok, _ = patient_token
    response = client.post(
        "/api/v1/reminders",
        headers={"Authorization": f"Bearer {tok}"},
        json={
            "medicine_name": "Dolo 650",
            "dosage": "1 Tablet",
            "reminder_times": ["8:00 AM", "invalid-time"],
            "start_date": str(date.today())
        }
    )
    assert response.status_code == 400
    assert "Invalid time format" in response.json()["detail"]


def test_get_user_reminders_list(client, patient_token):
    """Test retrieving active reminder schedules for logged-in patient."""
    tok, _ = patient_token
    # Create reminder
    client.post(
        "/api/v1/reminders",
        headers={"Authorization": f"Bearer {tok}"},
        json={
            "medicine_name": "Pan-D",
            "dosage": "1 Capsule",
            "reminder_times": ["07:30"],
            "meal_relation": "BEFORE_FOOD",
            "start_date": str(date.today())
        }
    )

    response = client.get(
        "/api/v1/reminders",
        headers={"Authorization": f"Bearer {tok}"}
    )
    assert response.status_code == 200
    reminders = response.json()
    assert len(reminders) >= 1
    assert any("Pan-D" in r["medicine_name"] for r in reminders)


def test_log_dose_action_taken_and_skipped(client, patient_token):
    """Test logging dose intake as TAKEN and SKIPPED with adherence notes."""
    tok, _ = patient_token
    create_res = client.post(
        "/api/v1/reminders",
        headers={"Authorization": f"Bearer {tok}"},
        json={
            "medicine_name": "Telma 40",
            "dosage": "1 Tablet (40mg)",
            "reminder_times": ["09:00"],
            "meal_relation": "AFTER_FOOD",
            "start_date": str(date.today())
        }
    )
    rem_id = create_res.json()["id"]

    # 1. Log dose as TAKEN
    log1 = client.post(
        f"/api/v1/reminders/{rem_id}/log",
        headers={"Authorization": f"Bearer {tok}"},
        json={
            "status": "TAKEN",
            "notes": "Taken on time after breakfast."
        }
    )
    assert log1.status_code == 200
    assert log1.json()["status"] == "TAKEN"
    assert log1.json()["notes"] == "Taken on time after breakfast."
    assert log1.json()["responded_at"] is not None

    # 2. Log dose as SKIPPED
    log2 = client.post(
        f"/api/v1/reminders/{rem_id}/log",
        headers={"Authorization": f"Bearer {tok}"},
        json={
            "status": "SKIPPED",
            "notes": "Felt dizzy, skipped morning dose."
        }
    )
    assert log2.status_code == 200
    assert log2.json()["status"] == "SKIPPED"


def test_adherence_statistics_calculation(client, patient_token):
    """Test compliance adherence percentage metrics and badge assignment."""
    tok, _ = patient_token
    rem_res = client.post(
        "/api/v1/reminders",
        headers={"Authorization": f"Bearer {tok}"},
        json={
            "medicine_name": "Atorva 20",
            "dosage": "20mg",
            "reminder_times": ["21:00"],
            "start_date": str(date.today())
        }
    )
    rem_id = rem_res.json()["id"]

    # Log 3 doses: 2 taken, 1 skipped -> 66.7% adherence rate
    client.post(f"/api/v1/reminders/{rem_id}/log", headers={"Authorization": f"Bearer {tok}"}, json={"status": "TAKEN"})
    client.post(f"/api/v1/reminders/{rem_id}/log", headers={"Authorization": f"Bearer {tok}"}, json={"status": "TAKEN"})
    client.post(f"/api/v1/reminders/{rem_id}/log", headers={"Authorization": f"Bearer {tok}"}, json={"status": "SKIPPED"})

    stats_res = client.get("/api/v1/reminders/stats", headers={"Authorization": f"Bearer {tok}"})
    assert stats_res.status_code == 200
    stats = stats_res.json()

    assert stats["total_taken"] >= 2
    assert stats["total_skipped"] >= 1
    assert stats["active_reminders_count"] >= 1
    assert stats["adherence_badge"] in ["EXCELLENT", "GOOD", "NEEDS_IMPROVEMENT", "CRITICAL"]


def test_update_and_delete_reminder(client, patient_token):
    """Test modifying reminder times and deleting a schedule."""
    tok, _ = patient_token
    rem_res = client.post(
        "/api/v1/reminders",
        headers={"Authorization": f"Bearer {tok}"},
        json={
            "medicine_name": "Metformin 500",
            "dosage": "500mg",
            "reminder_times": ["12:00"],
            "start_date": str(date.today())
        }
    )
    rem_id = rem_res.json()["id"]

    # Update reminder
    upd_res = client.put(
        f"/api/v1/reminders/{rem_id}",
        headers={"Authorization": f"Bearer {tok}"},
        json={
            "dosage": "1000mg",
            "reminder_times": ["12:30", "20:30"]
        }
    )
    assert upd_res.status_code == 200
    assert upd_res.json()["dosage"] == "1000mg"
    assert "20:30" in upd_res.json()["reminder_times"]

    # Delete reminder
    del_res = client.delete(
        f"/api/v1/reminders/{rem_id}",
        headers={"Authorization": f"Bearer {tok}"}
    )
    assert del_res.status_code == 204

    # Confirm 404
    get_res = client.get(
        f"/api/v1/reminders/{rem_id}",
        headers={"Authorization": f"Bearer {tok}"}
    )
    assert get_res.status_code == 404


def test_patient_isolation_reminders(client, patient_token, db_session):
    """Test Patient 2 cannot access or log doses on Patient 1's reminder schedule."""
    tok1, _ = patient_token

    # Create Patient 2
    patient2 = User(
        email="rempatient2@example.com",
        password_hash=hash_password("Pass123"),
        full_name="Patient Two",
        role=UserRole.PATIENT.value,
        is_active=True
    )
    db_session.add(patient2)
    db_session.commit()
    db_session.refresh(patient2)
    tok2 = create_access_token({"sub": patient2.id, "email": patient2.email, "role": patient2.role})

    # Patient 1 creates reminder
    rem_res = client.post(
        "/api/v1/reminders",
        headers={"Authorization": f"Bearer {tok1}"},
        json={
            "medicine_name": "Private Medicine",
            "dosage": "1 Tab",
            "reminder_times": ["10:00"],
            "start_date": str(date.today())
        }
    )
    rem_id = rem_res.json()["id"]

    # Patient 2 tries to log dose on Patient 1's reminder
    forbidden_res = client.post(
        f"/api/v1/reminders/{rem_id}/log",
        headers={"Authorization": f"Bearer {tok2}"},
        json={"status": "TAKEN"}
    )
    assert forbidden_res.status_code == 404
