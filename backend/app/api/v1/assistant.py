from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.models.chat import ChatSession
from app.schemas.assistant import (
    ChatMessageCreate,
    ChatMessageResponse,
    ChatSessionResponse,
    ChatSessionDetailResponse
)
from app.services.auth_service import get_current_user, get_optional_current_user
from app.services.rag_service import (
    process_chat_interaction,
    get_user_chat_sessions,
    get_session_details
)

router = APIRouter(prefix="/assistant", tags=["Conversational Health Assistant (RAG)"])


@router.post("/chat", response_model=ChatMessageResponse)
def chat_with_assistant(
    msg: ChatMessageCreate,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user)
):
    """Interact with the conversational RAG health assistant.
    Features:
    - Grounded answers from pharmaceutical drug monographs
    - Source chunk citations with relevance scores
    - Mandatory clinical disclaimer
    - Diagnostic refusal guardrail
    - Supports both authenticated and guest users
    """
    return process_chat_interaction(db=db, user=current_user, req=msg)


@router.get("/sessions", response_model=List[ChatSessionResponse])
def list_chat_sessions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """List all previous conversation consultation sessions for the logged-in user."""
    return get_user_chat_sessions(db=db, user=current_user)


@router.get("/sessions/{session_id}", response_model=ChatSessionDetailResponse)
def get_chat_session(
    session_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieve full conversation history, message turns, and citations for a specific session."""
    session_detail = get_session_details(db=db, user=current_user, session_id=session_id)
    if not session_detail:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Chat session with ID '{session_id}' not found."
        )
    return session_detail


@router.delete("/sessions/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_chat_session(
    session_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Delete a conversation consultation session and its history."""
    session = (
        db.query(ChatSession)
        .filter(ChatSession.id == session_id, ChatSession.user_id == current_user.id)
        .first()
    )
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Chat session with ID '{session_id}' not found."
        )
    db.delete(session)
    db.commit()
    return None
