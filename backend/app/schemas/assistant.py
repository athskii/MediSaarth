from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field, ConfigDict


class SourceCitation(BaseModel):
    chunk_id: str
    drug_name: str
    generic_salt: str
    therapeutic_class: str
    relevance_score: float
    excerpt: str


class ChatMessageCreate(BaseModel):
    content: Optional[str] = None
    message: Optional[str] = None
    session_id: Optional[str] = None
    gemini_api_key: Optional[str] = None


class ChatMessageResponse(BaseModel):
    id: str
    session_id: str
    role: str
    content: str
    cited_sources: List[SourceCitation] = []
    disclaimer_included: bool = True
    created_at: datetime
    message: Optional[dict] = None

    model_config = ConfigDict(from_attributes=True)


class ChatSessionResponse(BaseModel):
    id: str
    title: str
    created_at: datetime
    updated_at: datetime
    message_count: int

    model_config = ConfigDict(from_attributes=True)


class ChatSessionDetailResponse(BaseModel):
    id: str
    title: str
    created_at: datetime
    updated_at: datetime
    messages: List[ChatMessageResponse]

    model_config = ConfigDict(from_attributes=True)
