from pydantic import BaseModel, EmailStr, field_validator
from typing import Optional, List
from datetime import datetime
from models import UserRole, ResourceType, BookingStatus, OrgStatus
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

Token.model_rebuild()
