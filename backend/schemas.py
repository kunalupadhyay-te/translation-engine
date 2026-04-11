from pydantic import BaseModel, EmailStr, field_validator
from typing import Optional, List
from datetime import datetime
from models import (
    UserRole, ResourceType, BookingStatus, OrgStatus,
    MeetingType, MeetingSource, MeetingStatus, ParticipantRole,
)
import re

# ── Auth ──────────────────────────────────────────────────────────────────────

class UserRegister(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    city: str = "Ahmedabad"
    startup_name: Optional[str] = None
    role: UserRole = UserRole.entrepreneur

    @field_validator("password")
    @classmethod
    def password_strength(cls, v):
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        return v

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: "UserOut"

class UserOut(BaseModel):
    id: str
    email: str
    full_name: str
    role: UserRole
    city: str
    bio: Optional[str]
    avatar_initials: Optional[str]
    avatar_color: Optional[str]
    startup_name: Optional[str]
    technology_focus: List[str] = []
    trl_stage: int
    is_verified: bool
    organization_id: Optional[str]
    created_at: datetime

    class Config:
        from_attributes = True

class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    city: Optional[str] = None
    bio: Optional[str] = None
    startup_name: Optional[str] = None
    technology_focus: Optional[List[str]] = None
    trl_stage: Optional[int] = None

# ── Organizations ─────────────────────────────────────────────────────────────

class OrgCreate(BaseModel):
    name: str
    description: Optional[str] = None
    website: Optional[str] = None
    org_type: Optional[str] = None
    city: str
    contact_email: EmailStr

class OrgOut(BaseModel):
    id: str
    name: str
    description: Optional[str]
    website: Optional[str]
    org_type: Optional[str]
    city: str
    status: OrgStatus
    contact_email: str
    created_at: datetime

    class Config:
        from_attributes = True

# ── Resources ─────────────────────────────────────────────────────────────────

class ResourceCreate(BaseModel):
    title: str
    description: str
    resource_type: ResourceType
    city: str
    location_detail: Optional[str] = None
    is_remote: bool = False
    tags: List[str] = []
    capacity_description: Optional[str] = None
    grant_amount: Optional[str] = None
    extra_data: dict = {}

class ResourceUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    city: Optional[str] = None
    location_detail: Optional[str] = None
    is_remote: Optional[bool] = None
    tags: Optional[List[str]] = None
    capacity_description: Optional[str] = None
    is_available: Optional[bool] = None
    grant_amount: Optional[str] = None

class ResourceOut(BaseModel):
    id: str
    title: str
    description: str
    resource_type: ResourceType
    city: str
    location_detail: Optional[str]
    is_remote: bool
    tags: List[str]
    capacity_description: Optional[str]
    is_available: bool
    grant_amount: Optional[str]
    extra_data: dict
    organization_id: str
    organization: OrgOut
    created_at: datetime

    class Config:
        from_attributes = True

# ── Bookings ──────────────────────────────────────────────────────────────────

class BookingCreate(BaseModel):
    resource_id: str
    preferred_date: datetime
    time_slot: Optional[str] = None
    commercialization_goal: Optional[str] = None
    message: Optional[str] = None

class BookingOut(BaseModel):
    id: str
    preferred_date: datetime
    time_slot: Optional[str]
    commercialization_goal: Optional[str]
    message: Optional[str]
    status: BookingStatus
    admin_notes: Optional[str]
    resource: ResourceOut
    created_at: datetime

    class Config:
        from_attributes = True

class BookingStatusUpdate(BaseModel):
    status: BookingStatus
    admin_notes: Optional[str] = None

# ── Messages ──────────────────────────────────────────────────────────────────

class MessageCreate(BaseModel):
    receiver_id: str
    content: str

class MessageOut(BaseModel):
    id: str
    content: str
    is_read: bool
    sender_id: str
    receiver_id: str
    sender: UserOut
    created_at: datetime

    class Config:
        from_attributes = True

class ConversationOut(BaseModel):
    partner: UserOut
    last_message: Optional[str]
    last_message_time: Optional[datetime]
    unread_count: int

# ── Network ───────────────────────────────────────────────────────────────────

class ConnectionCreate(BaseModel):
    target_id: str

class NetworkUserOut(BaseModel):
    id: str
    full_name: str
    role: UserRole
    city: str
    bio: Optional[str]
    avatar_initials: Optional[str]
    avatar_color: Optional[str]
    startup_name: Optional[str]
    technology_focus: List[str] = []
    organization: Optional[OrgOut]
    is_verified: bool

    class Config:
        from_attributes = True

# ── Pagination ────────────────────────────────────────────────────────────────

class PaginatedResources(BaseModel):
    items: List[ResourceOut]
    total: int
    page: int
    per_page: int
    pages: int

# ── Meetings & Transcription ─────────────────────────────────────────────────

class MeetingParticipantCreate(BaseModel):
    user_id: Optional[str] = None
    name: Optional[str] = None
    email: Optional[str] = None
    role: ParticipantRole = ParticipantRole.participant

class MeetingParticipantOut(BaseModel):
    id: str
    user_id: Optional[str]
    name: Optional[str]
    email: Optional[str]
    role: ParticipantRole
    speaker_label: Optional[str]
    user: Optional[UserOut] = None

    class Config:
        from_attributes = True

class MeetingCreate(BaseModel):
    title: str
    description: Optional[str] = None
    meeting_type: MeetingType = MeetingType.video_meeting
    source: MeetingSource = MeetingSource.upload
    meeting_date: Optional[datetime] = None
    language: str = "en"
    participants: List[MeetingParticipantCreate] = []

class MeetingUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    meeting_type: Optional[MeetingType] = None
    meeting_date: Optional[datetime] = None
    language: Optional[str] = None

class ActionItemOut(BaseModel):
    task: str
    assignee: Optional[str] = None
    due_date: Optional[str] = None
    completed: bool = False

class DecisionOut(BaseModel):
    decision: str
    context: Optional[str] = None

class TranscriptionSegmentOut(BaseModel):
    start: Optional[float] = None
    end: Optional[float] = None
    text: str
    speaker: Optional[str] = None

class MeetingOut(BaseModel):
    id: str
    title: str
    description: Optional[str]
    meeting_type: MeetingType
    source: MeetingSource
    status: MeetingStatus
    audio_file_name: Optional[str]
    transcription_text: Optional[str]
    summary_text: Optional[str]
    action_items: list = []
    key_topics: List[str] = []
    decisions: list = []
    sentiment: Optional[str]
    duration_seconds: Optional[int]
    meeting_date: Optional[datetime]
    language: str = "en"
    word_count: Optional[int]
    speaker_count: Optional[int]
    created_by: UserOut
    participants: List[MeetingParticipantOut] = []
    created_at: datetime
    updated_at: Optional[datetime]

    class Config:
        from_attributes = True

class MeetingListOut(BaseModel):
    id: str
    title: str
    meeting_type: MeetingType
    source: MeetingSource
    status: MeetingStatus
    duration_seconds: Optional[int]
    meeting_date: Optional[datetime]
    key_topics: List[str] = []
    sentiment: Optional[str]
    speaker_count: Optional[int]
    word_count: Optional[int]
    created_by: UserOut
    participant_count: int = 0
    shared_count: int = 0
    has_summary: bool = False
    has_transcription: bool = False
    created_at: datetime

    class Config:
        from_attributes = True

class SharedSummaryCreate(BaseModel):
    meeting_id: str
    shared_with_ids: List[str]
    message: Optional[str] = None
    include_transcription: bool = False
    include_action_items: bool = True

class SharedSummaryOut(BaseModel):
    id: str
    meeting_id: str
    shared_by: UserOut
    shared_with: UserOut
    message: Optional[str]
    include_transcription: bool
    include_action_items: bool
    is_read: bool
    meeting: MeetingListOut
    created_at: datetime

    class Config:
        from_attributes = True

class TranscriptionUploadResponse(BaseModel):
    meeting_id: str
    status: MeetingStatus
    transcription_text: Optional[str]
    word_count: Optional[int]
    duration_seconds: Optional[int]

class SummaryResponse(BaseModel):
    meeting_id: str
    summary_text: str
    action_items: list = []
    key_topics: List[str] = []
    decisions: list = []
    sentiment: Optional[str]

class MeetingStats(BaseModel):
    total_meetings: int
    total_duration_minutes: int
    meetings_this_week: int
    meetings_with_summaries: int
    shared_summaries_count: int
    top_topics: List[str] = []

class PaginatedMeetings(BaseModel):
    items: List[MeetingListOut]
    total: int
    page: int
    per_page: int
    pages: int

Token.model_rebuild()
