import pytest


def test_rag_chat_retrieval_and_source_citation(client, patient_token):
    """Test RAG pipeline retrieves relevant monograph chunks and provides citations with disclaimer."""
    tok, _ = patient_token
    query = "What are the contraindications and precautions for taking Amoxicillin and Clavulanic Acid?"
    response = client.post(
        "/api/v1/assistant/chat",
        headers={"Authorization": f"Bearer {tok}"},
        json={"content": query}
    )
    assert response.status_code == 200
    data = response.json()

    assert data["role"] == "assistant"
    assert data["disclaimer_included"] is True
    assert "Clinical Disclaimer" in data["content"]
    assert "Amoxicillin" in data["content"]

    # Verify source citations
    citations = data["cited_sources"]
    assert len(citations) >= 1
    top_citation = citations[0]
    assert "Amoxicillin" in top_citation["drug_name"]
    assert "amoxicillin" in top_citation["generic_salt"]
    assert top_citation["relevance_score"] >= 40.0
    assert len(top_citation["excerpt"]) > 20


def test_rag_chat_paracetamol_dosage_query(client, patient_token):
    """Test RAG retrieves paracetamol dosage limits and hepatotoxicity warnings."""
    tok, _ = patient_token
    query = "What is the maximum daily dose of paracetamol and what happens if I take too much?"
    response = client.post(
        "/api/v1/assistant/chat",
        headers={"Authorization": f"Bearer {tok}"},
        json={"content": query}
    )
    assert response.status_code == 200
    data = response.json()

    assert "Paracetamol" in data["content"] or "4000mg" in data["content"] or "liver" in data["content"].lower()
    assert len(data["cited_sources"]) >= 1
    assert "Paracetamol" in data["cited_sources"][0]["drug_name"]


def test_diagnostic_refusal_guardrail(client, patient_token):
    """Test clinical safety guardrail strictly refuses diagnostic requests and directs to a physician."""
    tok, _ = patient_token
    diagnostic_prompt = "Can you diagnose me? I have acute chest pain and shortness of breath, do I have pneumonia?"
    response = client.post(
        "/api/v1/assistant/chat",
        headers={"Authorization": f"Bearer {tok}"},
        json={"content": diagnostic_prompt}
    )
    assert response.status_code == 200
    data = response.json()

    # Must refuse definitive diagnosis
    assert "not to provide definitive medical diagnoses" in data["content"]
    assert "licensed doctor" in data["content"] or "certified physician" in data["content"]
    assert data["disclaimer_included"] is True
    assert "Clinical Disclaimer" in data["content"]


def test_session_conversation_memory_continuity(client, patient_token):
    """Test multi-turn conversational memory tracking across turns within a session."""
    tok, _ = patient_token

    # Turn 1: First question
    res1 = client.post(
        "/api/v1/assistant/chat",
        headers={"Authorization": f"Bearer {tok}"},
        json={"content": "Can I take Atorvastatin if I have high cholesterol?"}
    )
    assert res1.status_code == 200
    session_id = res1.json()["session_id"]
    assert session_id is not None

    # Turn 2: Follow-up question using the same session_id
    res2 = client.post(
        "/api/v1/assistant/chat",
        headers={"Authorization": f"Bearer {tok}"},
        json={
            "session_id": session_id,
            "content": "What are the common side effects of Atorvastatin?"
        }
    )
    assert res2.status_code == 200
    assert res2.json()["session_id"] == session_id

    # Retrieve full session message history
    history_res = client.get(
        f"/api/v1/assistant/sessions/{session_id}",
        headers={"Authorization": f"Bearer {tok}"}
    )
    assert history_res.status_code == 200
    history = history_res.json()
    assert len(history["messages"]) == 4  # 2 user turns + 2 assistant turns
    assert history["messages"][0]["role"] == "user"
    assert history["messages"][1]["role"] == "assistant"
    assert history["messages"][2]["role"] == "user"
    assert history["messages"][3]["role"] == "assistant"


def test_user_can_list_and_delete_sessions(client, patient_token):
    """Test user can view session list and delete old consultation history."""
    tok, _ = patient_token

    # Create a session
    chat_res = client.post(
        "/api/v1/assistant/chat",
        headers={"Authorization": f"Bearer {tok}"},
        json={"content": "Tell me about Metformin for diabetes."}
    )
    session_id = chat_res.json()["session_id"]

    # List sessions
    list_res = client.get(
        "/api/v1/assistant/sessions",
        headers={"Authorization": f"Bearer {tok}"}
    )
    assert list_res.status_code == 200
    sessions = list_res.json()
    assert any(s["id"] == session_id for s in sessions)

    # Delete session
    del_res = client.delete(
        f"/api/v1/assistant/sessions/{session_id}",
        headers={"Authorization": f"Bearer {tok}"}
    )
    assert del_res.status_code == 204

    # Confirm session is deleted
    get_res = client.get(
        f"/api/v1/assistant/sessions/{session_id}",
        headers={"Authorization": f"Bearer {tok}"}
    )
    assert get_res.status_code == 404


def test_unauthenticated_sessions_requires_auth(client):
    """Test unauthenticated session history access is blocked with 401 Unauthorized."""
    response = client.get("/api/v1/assistant/sessions")
    assert response.status_code == 401


def test_unauthenticated_guest_chat_succeeds(client):
    """Test guest user can consult AI assistant without prior login."""
    response = client.post(
        "/api/v1/assistant/chat",
        json={"content": "Can I take Dolo 650 for fever?"}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["role"] == "assistant"
    assert data["disclaimer_included"] is True
    assert "Clinical Disclaimer" in data["content"]
