from sqlalchemy import (
    Column, String, Text, Boolean, Integer, Float,
    ForeignKey, DateTime, Enum as SAEnum, ARRAY
)
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship, declarative_base
from sqlalchemy.sql import func
import uuid
import enum

Base = declarative_base()

def gen_uuid():
    return str(uuid.uuid4())

class UserRole(str, enum.Enum):
    entrepreneur = "entrepreneur"
    org_admin = "org_admin"
    platform_admin = "platform_admin"

class ResourceType(str, enum.Enum):
    infra = "infra"
    partner = "partner"
    problem = "problem"
    expert = "expert"

class BookingStatus(str, enum.Enum):
    pending = "pending"
    confirmed = "confirmed"
    rejected = "rejected"
    cancelled = "cancelled"
    completed = "completed"

class OrgStatus(str, enum.Enum):
    pending = "pending"
    verified = "verified"
    rejected = "rejected"

class User(Base):
    __tablename__ = "users"

    id = Column(UUID, primary_key=True, default=gen_uuid)
    email = Column(String(255), unique=True, nullable=False, index=True)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(255), nullable=False)
    role = Column(SAEnum(UserRole), default=UserRole.entrepreneur, nullable=False)
    city = Column(String(100), default="Ahmedabad")
    bio = Column(Text, nullable=True)
    avatar_initials = Column(String(4), nullable=True)
    avatar_color = Column(String(10), nullable=True)
    startup_name = Column(String(255), nullable=True)
    technology_focus = Column(ARRAY(String), default=list)
    trl_stage = Column(Integer, default=3)  # 1-9
    is_active = Column(Boolean, default=True)
    is_verified = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    organization_id = Column(UUID, ForeignKey("organizations.id"), nullable=True)
    organization = relationship("Organization", back_populates="members")
    bookings = relationship("Booking", back_populates="user", foreign_keys="Booking.user_id")
    sent_messages = relationship("Message", back_populates="sender", foreign_keys="Message.sender_id")
    received_messages = relationship("Message", back_populates="receiver", foreign_keys="Message.receiver_id")
    connections = relationship("Connection", back_populates="requester", foreign_keys="Connection.requester_id")

class Organization(Base):
    __tablename__ = "organizations"

    id = Column(UUID, primary_key=True, default=gen_uuid)
    name = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    website = Column(String(500), nullable=True)
    org_type = Column(String(100), nullable=True)  # university, corporate, ngo, etc.
    city = Column(String(100), nullable=False)
    status = Column(SAEnum(OrgStatus), default=OrgStatus.pending)
    contact_email = Column(String(255), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    members = relationship("User", back_populates="organization")
    resources = relationship("Resource", back_populates="organization")

class Resource(Base):
    __tablename__ = "resources"

    id = Column(UUID, primary_key=True, default=gen_uuid)
    title = Column(String(500), nullable=False)
    description = Column(Text, nullable=False)
    resource_type = Column(SAEnum(ResourceType), nullable=False)
    city = Column(String(100), nullable=False, index=True)
    location_detail = Column(String(500), nullable=True)
    is_remote = Column(Boolean, default=False)
    tags = Column(ARRAY(String), default=list)
    capacity_description = Column(String(255), nullable=True)
    is_available = Column(Boolean, default=True)
    is_active = Column(Boolean, default=True)
    grant_amount = Column(String(100), nullable=True)  # for problems
    deadline = Column(DateTime(timezone=True), nullable=True)
    extra_data = Column(JSONB, default=dict)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    organization_id = Column(UUID, ForeignKey("organizations.id"), nullable=False)
    organization = relationship("Organization", back_populates="resources")
    bookings = relationship("Booking", back_populates="resource")

class Booking(Base):
    __tablename__ = "bookings"

    id = Column(UUID, primary_key=True, default=gen_uuid)
    preferred_date = Column(DateTime(timezone=True), nullable=False)
    time_slot = Column(String(100), nullable=True)
    commercialization_goal = Column(String(255), nullable=True)
    message = Column(Text, nullable=True)
    status = Column(SAEnum(BookingStatus), default=BookingStatus.pending)
    admin_notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    user_id = Column(UUID, ForeignKey("users.id"), nullable=False)
    resource_id = Column(UUID, ForeignKey("resources.id"), nullable=False)
    user = relationship("User", back_populates="bookings", foreign_keys=[user_id])
    resource = relationship("Resource", back_populates="bookings")

class Message(Base):
    __tablename__ = "messages"

    id = Column(UUID, primary_key=True, default=gen_uuid)
    content = Column(Text, nullable=False)
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    sender_id = Column(UUID, ForeignKey("users.id"), nullable=False)
    receiver_id = Column(UUID, ForeignKey("users.id"), nullable=False)
    sender = relationship("User", back_populates="sent_messages", foreign_keys=[sender_id])
    receiver = relationship("User", back_populates="received_messages", foreign_keys=[receiver_id])

class Connection(Base):
    __tablename__ = "connections"

    id = Column(UUID, primary_key=True, default=gen_uuid)
    status = Column(String(20), default="pending")  # pending, accepted, rejected
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    requester_id = Column(UUID, ForeignKey("users.id"), nullable=False)
    target_id = Column(UUID, ForeignKey("users.id"), nullable=False)
    requester = relationship("User", back_populates="connections", foreign_keys=[requester_id])


# ── Meeting Transcription Models ─────────────────────────────────────────────

class MeetingType(str, enum.Enum):
    phone_call = "phone_call"
    video_meeting = "video_meeting"
    in_person = "in_person"
    webinar = "webinar"

class MeetingSource(str, enum.Enum):
    phone = "phone"
    laptop = "laptop"
    upload = "upload"
    live = "live"

class MeetingStatus(str, enum.Enum):
    scheduled = "scheduled"
    recording = "recording"
    transcribing = "transcribing"
    summarizing = "summarizing"
    completed = "completed"
    failed = "failed"

class Meeting(Base):
    __tablename__ = "meetings"

    id = Column(UUID, primary_key=True, default=gen_uuid)
    title = Column(String(500), nullable=False)
    description = Column(Text, nullable=True)
    meeting_type = Column(SAEnum(MeetingType), default=MeetingType.video_meeting)
    source = Column(SAEnum(MeetingSource), default=MeetingSource.upload)
    status = Column(SAEnum(MeetingStatus), default=MeetingStatus.scheduled)

    # Audio & transcription
    audio_file_path = Column(String(1000), nullable=True)
    audio_file_name = Column(String(500), nullable=True)
    transcription_text = Column(Text, nullable=True)
    transcription_segments = Column(JSONB, default=list)  # [{start, end, text, speaker}]

    # AI-generated summary
    summary_text = Column(Text, nullable=True)
    action_items = Column(JSONB, default=list)  # [{task, assignee, due_date, completed}]
    key_topics = Column(ARRAY(String), default=list)
    decisions = Column(JSONB, default=list)  # [{decision, context}]
    sentiment = Column(String(50), nullable=True)  # positive, neutral, mixed, negative

    # Metadata
    duration_seconds = Column(Integer, nullable=True)
    meeting_date = Column(DateTime(timezone=True), nullable=True)
    language = Column(String(10), default="en")
    word_count = Column(Integer, nullable=True)
    speaker_count = Column(Integer, nullable=True)

    # Ownership
    created_by_id = Column(UUID, ForeignKey("users.id"), nullable=False)
    organization_id = Column(UUID, ForeignKey("organizations.id"), nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Relationships
    created_by = relationship("User", backref="meetings", foreign_keys=[created_by_id])
    organization = relationship("Organization", backref="meetings")
    participants = relationship("MeetingParticipant", back_populates="meeting", cascade="all, delete-orphan")
    shared_summaries = relationship("SharedSummary", back_populates="meeting", cascade="all, delete-orphan")


class ParticipantRole(str, enum.Enum):
    host = "host"
    participant = "participant"
    viewer = "viewer"

class MeetingParticipant(Base):
    __tablename__ = "meeting_participants"

    id = Column(UUID, primary_key=True, default=gen_uuid)
    meeting_id = Column(UUID, ForeignKey("meetings.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(UUID, ForeignKey("users.id"), nullable=True)  # null for external guests
    name = Column(String(255), nullable=True)  # for external participants
    email = Column(String(255), nullable=True)
    role = Column(SAEnum(ParticipantRole), default=ParticipantRole.participant)
    speaker_label = Column(String(50), nullable=True)  # "Speaker 1", "Speaker 2" from transcription
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    meeting = relationship("Meeting", back_populates="participants")
    user = relationship("User", backref="meeting_participations")


class SharedSummary(Base):
    __tablename__ = "shared_summaries"

    id = Column(UUID, primary_key=True, default=gen_uuid)
    meeting_id = Column(UUID, ForeignKey("meetings.id", ondelete="CASCADE"), nullable=False)
    shared_by_id = Column(UUID, ForeignKey("users.id"), nullable=False)
    shared_with_id = Column(UUID, ForeignKey("users.id"), nullable=False)
    message = Column(Text, nullable=True)  # optional note from sharer
    include_transcription = Column(Boolean, default=False)
    include_action_items = Column(Boolean, default=True)
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    meeting = relationship("Meeting", back_populates="shared_summaries")
    shared_by = relationship("User", foreign_keys=[shared_by_id], backref="shared_summaries_sent")
    shared_with = relationship("User", foreign_keys=[shared_with_id], backref="shared_summaries_received")
