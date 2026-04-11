"""
Meetings & Call Transcription Router
Granola.ai-like call transcription, AI summarization, and team sharing.
"""
import os
import json
import math
import tempfile
from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Query, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func, desc, or_

from database import get_db
from auth import get_current_user
import models
import schemas

router = APIRouter(prefix="/api/meetings", tags=["meetings"])

# ── Audio / Transcription config ─────────────────────────────────────────────
UPLOAD_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "uploads", "audio")
os.makedirs(UPLOAD_DIR, exist_ok=True)

ALLOWED_AUDIO_TYPES = {
    "audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav", "audio/ogg",
    "audio/webm", "audio/mp4", "audio/m4a", "audio/x-m4a", "audio/flac",
    "video/webm", "audio/aac",
}
MAX_FILE_SIZE = 200 * 1024 * 1024  # 200MB


def _get_openai_client():
    """Lazy-load OpenAI client only when needed."""
    try:
        from openai import OpenAI
        api_key = os.getenv("OPENAI_API_KEY")
        if not api_key:
            raise HTTPException(status_code=503, detail="OpenAI API key not configured. Set OPENAI_API_KEY environment variable.")
        return OpenAI(api_key=api_key)
    except ImportError:
        raise HTTPException(status_code=503, detail="OpenAI package not installed. Run: pip install openai")


def _transcribe_audio(file_path: str, language: str = "en") -> dict:
    """Transcribe audio file using OpenAI Whisper API."""
    client = _get_openai_client()
    kwargs = {
        "model": "whisper-1",
        "response_format": "verbose_json",
    }
    if language and language != "auto":
        kwargs["language"] = language

    with open(file_path, "rb") as audio_file:
        result = client.audio.transcriptions.create(file=audio_file, **kwargs)

    # Handle segments — can be list of dicts or objects depending on SDK version
    segments = []
    raw_segments = getattr(result, "segments", None) or (result.get("segments") if isinstance(result, dict) else None) or []
    for seg in raw_segments:
        def _get(obj, key):
            if isinstance(obj, dict):
                return obj.get(key)
            return getattr(obj, key, None)

        start = _get(seg, "start")
        end = _get(seg, "end")
        text = _get(seg, "text") or ""
        segments.append({
            "start": round(float(start), 2) if start is not None else None,
            "end": round(float(end), 2) if end is not None else None,
            "text": text.strip(),
            "speaker": None,
        })

    text = getattr(result, "text", None) or (result.get("text") if isinstance(result, dict) else "") or ""
    duration = getattr(result, "duration", None) or (result.get("duration") if isinstance(result, dict) else None)
    lang = getattr(result, "language", None) or (result.get("language") if isinstance(result, dict) else None) or language

    return {
        "text": text,
        "segments": segments,
        "duration": int(duration) if duration else None,
        "language": lang,
    }


def _generate_summary(transcription: str, title: str) -> dict:
    """Generate meeting summary, action items, topics, and decisions using GPT-4."""
    client = _get_openai_client()

    prompt = f"""You are a meeting assistant for Translation Endeavors, a DeepTech Commercialization Platform.
Analyze this meeting transcription and provide a structured summary.

Meeting Title: {title}

Transcription:
{transcription[:12000]}

Respond in valid JSON with these fields:
{{
  "summary": "A concise 3-5 paragraph summary of the key discussion points and outcomes",
  "action_items": [
    {{"task": "Description of action item", "assignee": "Person name or null", "due_date": "Date or null", "completed": false}}
  ],
  "key_topics": ["topic1", "topic2", "topic3"],
  "decisions": [
    {{"decision": "What was decided", "context": "Brief context for the decision"}}
  ],
  "sentiment": "positive|neutral|mixed|negative"
}}

Rules:
- Extract 3-8 key topics as short phrases
- Identify all action items with assignees where mentioned
- Note all decisions made during the meeting
- Keep the summary professional and actionable
- Assess overall meeting sentiment
"""

    response = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[
            {"role": "system", "content": "You are a professional meeting summarizer. Always respond with valid JSON only."},
            {"role": "user", "content": prompt},
        ],
        temperature=0.3,
        response_format={"type": "json_object"},
    )

    try:
        result = json.loads(response.choices[0].message.content)
    except (json.JSONDecodeError, IndexError):
        result = {
            "summary": "Summary generation failed. Please try again.",
            "action_items": [],
            "key_topics": [],
            "decisions": [],
            "sentiment": "neutral",
        }

    return result


# ── CRUD Endpoints ───────────────────────────────────────────────────────────

@router.post("", response_model=schemas.MeetingOut, status_code=201)
def create_meeting(
    data: schemas.MeetingCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Create a new meeting entry."""
    meeting = models.Meeting(
        title=data.title,
        description=data.description,
        meeting_type=data.meeting_type,
        source=data.source,
        meeting_date=data.meeting_date or datetime.utcnow(),
        language=data.language,
        created_by_id=str(current_user.id),
        organization_id=str(current_user.organization_id) if current_user.organization_id else None,
    )
    db.add(meeting)
    db.flush()

    # Add creator as host participant
    host = models.MeetingParticipant(
        meeting_id=str(meeting.id),
        user_id=str(current_user.id),
        name=current_user.full_name,
        email=current_user.email,
        role=models.ParticipantRole.host,
    )
    db.add(host)

    # Add other participants
    for p in data.participants:
        participant = models.MeetingParticipant(
            meeting_id=str(meeting.id),
            user_id=p.user_id,
            name=p.name,
            email=p.email,
            role=p.role,
        )
        db.add(participant)

    db.commit()
    db.refresh(meeting)
    return meeting


@router.get("", response_model=schemas.PaginatedMeetings)
def list_meetings(
    page: int = Query(1, ge=1),
    per_page: int = Query(12, ge=1, le=50),
    search: Optional[str] = None,
    status: Optional[str] = None,
    meeting_type: Optional[str] = None,
    source: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """List meetings the user created or was shared with."""
    # Base query: meetings I created OR meetings shared with me OR meetings I participate in
    shared_meeting_ids = (
        db.query(models.SharedSummary.meeting_id)
        .filter(models.SharedSummary.shared_with_id == str(current_user.id))
        .subquery()
    )
    participant_meeting_ids = (
        db.query(models.MeetingParticipant.meeting_id)
        .filter(models.MeetingParticipant.user_id == str(current_user.id))
        .subquery()
    )

    query = (
        db.query(models.Meeting)
        .options(joinedload(models.Meeting.created_by))
        .filter(
            or_(
                models.Meeting.created_by_id == str(current_user.id),
                models.Meeting.id.in_(shared_meeting_ids),
                models.Meeting.id.in_(participant_meeting_ids),
            )
        )
    )

    if search:
        query = query.filter(
            or_(
                models.Meeting.title.ilike(f"%{search}%"),
                models.Meeting.key_topics.any(search),
                models.Meeting.transcription_text.ilike(f"%{search}%"),
            )
        )
    if status:
        query = query.filter(models.Meeting.status == status)
    if meeting_type:
        query = query.filter(models.Meeting.meeting_type == meeting_type)
    if source:
        query = query.filter(models.Meeting.source == source)

    total = query.count()
    pages = math.ceil(total / per_page) if total > 0 else 1
    meetings = query.order_by(desc(models.Meeting.created_at)).offset((page - 1) * per_page).limit(per_page).all()

    items = []
    for m in meetings:
        participant_count = db.query(models.MeetingParticipant).filter(
            models.MeetingParticipant.meeting_id == str(m.id)
        ).count()
        shared_count = db.query(models.SharedSummary).filter(
            models.SharedSummary.meeting_id == str(m.id)
        ).count()

        items.append(schemas.MeetingListOut(
            id=str(m.id),
            title=m.title,
            meeting_type=m.meeting_type,
            source=m.source,
            status=m.status,
            duration_seconds=m.duration_seconds,
            meeting_date=m.meeting_date,
            key_topics=m.key_topics or [],
            sentiment=m.sentiment,
            speaker_count=m.speaker_count,
            word_count=m.word_count,
            created_by=m.created_by,
            participant_count=participant_count,
            shared_count=shared_count,
            has_summary=bool(m.summary_text),
            has_transcription=bool(m.transcription_text),
            created_at=m.created_at,
        ))

    return schemas.PaginatedMeetings(items=items, total=total, page=page, per_page=per_page, pages=pages)


@router.get("/stats", response_model=schemas.MeetingStats)
def meeting_stats(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Get meeting statistics for the current user."""
    my_meetings = db.query(models.Meeting).filter(
        models.Meeting.created_by_id == str(current_user.id)
    )

    total = my_meetings.count()
    total_duration = db.query(func.coalesce(func.sum(models.Meeting.duration_seconds), 0)).filter(
        models.Meeting.created_by_id == str(current_user.id)
    ).scalar()

    week_ago = datetime.utcnow() - timedelta(days=7)
    this_week = my_meetings.filter(models.Meeting.created_at >= week_ago).count()
    with_summaries = my_meetings.filter(models.Meeting.summary_text.isnot(None)).count()

    shared_count = db.query(models.SharedSummary).filter(
        models.SharedSummary.shared_by_id == str(current_user.id)
    ).count()

    # Top topics across all meetings
    all_topics = []
    meetings_with_topics = my_meetings.filter(models.Meeting.key_topics.isnot(None)).all()
    for m in meetings_with_topics:
        if m.key_topics:
            all_topics.extend(m.key_topics)

    # Count topic frequency
    topic_counts = {}
    for t in all_topics:
        topic_counts[t] = topic_counts.get(t, 0) + 1
    top_topics = sorted(topic_counts, key=topic_counts.get, reverse=True)[:8]

    return schemas.MeetingStats(
        total_meetings=total,
        total_duration_minutes=total_duration // 60 if total_duration else 0,
        meetings_this_week=this_week,
        meetings_with_summaries=with_summaries,
        shared_summaries_count=shared_count,
        top_topics=top_topics,
    )


@router.get("/{meeting_id}", response_model=schemas.MeetingOut)
def get_meeting(
    meeting_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Get meeting details. Must be creator, participant, or have a shared summary."""
    meeting = (
        db.query(models.Meeting)
        .options(
            joinedload(models.Meeting.created_by),
            joinedload(models.Meeting.participants).joinedload(models.MeetingParticipant.user),
        )
        .filter(models.Meeting.id == meeting_id)
        .first()
    )
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")

    # Access check
    is_creator = str(meeting.created_by_id) == str(current_user.id)
    is_participant = any(
        p.user_id and str(p.user_id) == str(current_user.id)
        for p in meeting.participants
    )
    is_shared = db.query(models.SharedSummary).filter(
        models.SharedSummary.meeting_id == meeting_id,
        models.SharedSummary.shared_with_id == str(current_user.id),
    ).first()

    if not (is_creator or is_participant or is_shared):
        raise HTTPException(status_code=403, detail="You don't have access to this meeting")

    return meeting


@router.patch("/{meeting_id}", response_model=schemas.MeetingOut)
def update_meeting(
    meeting_id: str,
    data: schemas.MeetingUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Update meeting metadata. Only the creator can update."""
    meeting = db.query(models.Meeting).filter(models.Meeting.id == meeting_id).first()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    if str(meeting.created_by_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="Only the meeting creator can update it")

    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(meeting, field, value)

    db.commit()
    db.refresh(meeting)
    return meeting


@router.delete("/{meeting_id}", status_code=204)
def delete_meeting(
    meeting_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Delete a meeting. Only the creator can delete."""
    meeting = db.query(models.Meeting).filter(models.Meeting.id == meeting_id).first()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    if str(meeting.created_by_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="Only the meeting creator can delete it")

    # Remove audio file if exists
    if meeting.audio_file_path and os.path.exists(meeting.audio_file_path):
        os.remove(meeting.audio_file_path)

    db.delete(meeting)
    db.commit()


# ── Transcription ────────────────────────────────────────────────────────────

@router.post("/{meeting_id}/transcribe", response_model=schemas.TranscriptionUploadResponse)
async def upload_and_transcribe(
    meeting_id: str,
    audio: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Upload audio file and transcribe it using Whisper."""
    meeting = db.query(models.Meeting).filter(models.Meeting.id == meeting_id).first()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    if str(meeting.created_by_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="Only the meeting creator can upload audio")

    # Validate file type
    content_type = audio.content_type or ""
    if content_type not in ALLOWED_AUDIO_TYPES and not audio.filename.endswith(
        (".mp3", ".wav", ".ogg", ".webm", ".m4a", ".flac", ".mp4", ".aac")
    ):
        raise HTTPException(status_code=400, detail=f"Unsupported audio format: {content_type}")

    # Save file
    ext = os.path.splitext(audio.filename)[1] if audio.filename else ".webm"
    file_path = os.path.join(UPLOAD_DIR, f"{meeting_id}{ext}")

    meeting.status = models.MeetingStatus.transcribing
    meeting.audio_file_name = audio.filename
    meeting.audio_file_path = file_path
    db.commit()

    try:
        content = await audio.read()
        if len(content) > MAX_FILE_SIZE:
            raise HTTPException(status_code=400, detail="File too large. Maximum size is 200MB.")

        with open(file_path, "wb") as f:
            f.write(content)

        # Transcribe
        result = _transcribe_audio(file_path, meeting.language or "en")

        meeting.transcription_text = result["text"]
        meeting.transcription_segments = result["segments"]
        meeting.duration_seconds = result["duration"]
        meeting.word_count = len(result["text"].split()) if result["text"] else 0
        meeting.status = models.MeetingStatus.completed
        db.commit()

        return schemas.TranscriptionUploadResponse(
            meeting_id=str(meeting.id),
            status=meeting.status,
            transcription_text=meeting.transcription_text,
            word_count=meeting.word_count,
            duration_seconds=meeting.duration_seconds,
        )

    except HTTPException:
        raise
    except Exception as e:
        meeting.status = models.MeetingStatus.failed
        db.commit()
        raise HTTPException(status_code=500, detail=f"Transcription failed: {str(e)}")


@router.post("/{meeting_id}/transcribe-text")
def submit_transcription_text(
    meeting_id: str,
    text: str = Form(...),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Submit transcription text directly (e.g., from live recording or manual entry)."""
    meeting = db.query(models.Meeting).filter(models.Meeting.id == meeting_id).first()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    if str(meeting.created_by_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="Only the meeting creator can submit transcription")

    meeting.transcription_text = text
    meeting.word_count = len(text.split()) if text else 0
    meeting.status = models.MeetingStatus.completed

    # Build simple segments from text paragraphs
    paragraphs = [p.strip() for p in text.split("\n") if p.strip()]
    segments = [{"start": None, "end": None, "text": p, "speaker": None} for p in paragraphs]
    meeting.transcription_segments = segments

    db.commit()
    db.refresh(meeting)
    return {"meeting_id": str(meeting.id), "status": meeting.status.value, "word_count": meeting.word_count}


# ── AI Summary ───────────────────────────────────────────────────────────────

@router.post("/{meeting_id}/summarize", response_model=schemas.SummaryResponse)
def generate_meeting_summary(
    meeting_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Generate an AI summary for a transcribed meeting."""
    meeting = db.query(models.Meeting).filter(models.Meeting.id == meeting_id).first()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")

    # Check access
    is_creator = str(meeting.created_by_id) == str(current_user.id)
    is_participant = db.query(models.MeetingParticipant).filter(
        models.MeetingParticipant.meeting_id == meeting_id,
        models.MeetingParticipant.user_id == str(current_user.id),
    ).first()
    if not (is_creator or is_participant):
        raise HTTPException(status_code=403, detail="Only the creator or participants can generate summaries")

    if not meeting.transcription_text:
        raise HTTPException(status_code=400, detail="Meeting has no transcription. Upload audio or text first.")

    meeting.status = models.MeetingStatus.summarizing
    db.commit()

    try:
        result = _generate_summary(meeting.transcription_text, meeting.title)

        meeting.summary_text = result.get("summary", "")
        meeting.action_items = result.get("action_items", [])
        meeting.key_topics = result.get("key_topics", [])
        meeting.decisions = result.get("decisions", [])
        meeting.sentiment = result.get("sentiment", "neutral")
        meeting.status = models.MeetingStatus.completed
        db.commit()

        return schemas.SummaryResponse(
            meeting_id=str(meeting.id),
            summary_text=meeting.summary_text,
            action_items=meeting.action_items,
            key_topics=meeting.key_topics,
            decisions=meeting.decisions,
            sentiment=meeting.sentiment,
        )

    except HTTPException:
        raise
    except Exception as e:
        meeting.status = models.MeetingStatus.failed
        db.commit()
        raise HTTPException(status_code=500, detail=f"Summary generation failed: {str(e)}")


# ── Sharing ──────────────────────────────────────────────────────────────────

@router.post("/{meeting_id}/share", status_code=201)
def share_meeting_summary(
    meeting_id: str,
    data: schemas.SharedSummaryCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Share a meeting summary with team members."""
    meeting = db.query(models.Meeting).filter(models.Meeting.id == meeting_id).first()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")

    is_creator = str(meeting.created_by_id) == str(current_user.id)
    is_participant = db.query(models.MeetingParticipant).filter(
        models.MeetingParticipant.meeting_id == meeting_id,
        models.MeetingParticipant.user_id == str(current_user.id),
    ).first()
    if not (is_creator or is_participant):
        raise HTTPException(status_code=403, detail="Only creators or participants can share meetings")

    shared = []
    for user_id in data.shared_with_ids:
        target = db.query(models.User).filter(models.User.id == user_id).first()
        if not target:
            continue

        # Don't share with self
        if str(target.id) == str(current_user.id):
            continue

        # Check if already shared
        existing = db.query(models.SharedSummary).filter(
            models.SharedSummary.meeting_id == meeting_id,
            models.SharedSummary.shared_with_id == user_id,
        ).first()
        if existing:
            continue

        share = models.SharedSummary(
            meeting_id=meeting_id,
            shared_by_id=str(current_user.id),
            shared_with_id=user_id,
            message=data.message,
            include_transcription=data.include_transcription,
            include_action_items=data.include_action_items,
        )
        db.add(share)
        shared.append(user_id)

    db.commit()
    return {"shared_with": shared, "count": len(shared)}


@router.get("/shared/with-me", response_model=list[schemas.SharedSummaryOut])
def get_shared_with_me(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Get summaries shared with the current user."""
    shares = (
        db.query(models.SharedSummary)
        .options(
            joinedload(models.SharedSummary.meeting).joinedload(models.Meeting.created_by),
            joinedload(models.SharedSummary.shared_by),
            joinedload(models.SharedSummary.shared_with),
        )
        .filter(models.SharedSummary.shared_with_id == str(current_user.id))
        .order_by(desc(models.SharedSummary.created_at))
        .all()
    )

    result = []
    for s in shares:
        m = s.meeting
        meeting_list = schemas.MeetingListOut(
            id=str(m.id),
            title=m.title,
            meeting_type=m.meeting_type,
            source=m.source,
            status=m.status,
            duration_seconds=m.duration_seconds,
            meeting_date=m.meeting_date,
            key_topics=m.key_topics or [],
            sentiment=m.sentiment,
            speaker_count=m.speaker_count,
            word_count=m.word_count,
            created_by=m.created_by,
            participant_count=0,
            shared_count=0,
            has_summary=bool(m.summary_text),
            has_transcription=bool(m.transcription_text),
            created_at=m.created_at,
        )
        result.append(schemas.SharedSummaryOut(
            id=str(s.id),
            meeting_id=str(s.meeting_id),
            shared_by=s.shared_by,
            shared_with=s.shared_with,
            message=s.message,
            include_transcription=s.include_transcription,
            include_action_items=s.include_action_items,
            is_read=s.is_read,
            meeting=meeting_list,
            created_at=s.created_at,
        ))

    return result


@router.patch("/shared/{share_id}/read")
def mark_shared_as_read(
    share_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Mark a shared summary as read."""
    share = db.query(models.SharedSummary).filter(
        models.SharedSummary.id == share_id,
        models.SharedSummary.shared_with_id == str(current_user.id),
    ).first()
    if not share:
        raise HTTPException(status_code=404, detail="Shared summary not found")

    share.is_read = True
    db.commit()
    return {"status": "read"}


# ── Participants ─────────────────────────────────────────────────────────────

@router.post("/{meeting_id}/participants", status_code=201)
def add_participant(
    meeting_id: str,
    data: schemas.MeetingParticipantCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Add a participant to a meeting."""
    meeting = db.query(models.Meeting).filter(models.Meeting.id == meeting_id).first()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    if str(meeting.created_by_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="Only the meeting creator can add participants")

    participant = models.MeetingParticipant(
        meeting_id=meeting_id,
        user_id=data.user_id,
        name=data.name,
        email=data.email,
        role=data.role,
    )
    db.add(participant)
    db.commit()
    db.refresh(participant)
    return {"id": str(participant.id), "status": "added"}


@router.delete("/{meeting_id}/participants/{participant_id}", status_code=204)
def remove_participant(
    meeting_id: str,
    participant_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Remove a participant from a meeting."""
    meeting = db.query(models.Meeting).filter(models.Meeting.id == meeting_id).first()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    if str(meeting.created_by_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="Only the meeting creator can remove participants")

    participant = db.query(models.MeetingParticipant).filter(
        models.MeetingParticipant.id == participant_id,
        models.MeetingParticipant.meeting_id == meeting_id,
    ).first()
    if not participant:
        raise HTTPException(status_code=404, detail="Participant not found")

    db.delete(participant)
    db.commit()


# ── Team members for sharing ────────────────────────────────────────────────

@router.get("/team/members")
def get_team_members(
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Get team members that the current user can share with."""
    query = db.query(models.User).filter(
        models.User.id != str(current_user.id),
        models.User.is_active == True,
    )

    # If user belongs to an org, show org members + connected users
    if current_user.organization_id:
        query = query.filter(
            or_(
                models.User.organization_id == str(current_user.organization_id),
                models.User.id.in_(
                    db.query(models.Connection.target_id).filter(
                        models.Connection.requester_id == str(current_user.id),
                        models.Connection.status == "accepted",
                    )
                ),
                models.User.id.in_(
                    db.query(models.Connection.requester_id).filter(
                        models.Connection.target_id == str(current_user.id),
                        models.Connection.status == "accepted",
                    )
                ),
            )
        )

    if search:
        query = query.filter(
            or_(
                models.User.full_name.ilike(f"%{search}%"),
                models.User.email.ilike(f"%{search}%"),
            )
        )

    users = query.limit(20).all()
    return [
        {
            "id": str(u.id),
            "full_name": u.full_name,
            "email": u.email,
            "role": u.role.value,
            "avatar_initials": u.avatar_initials,
            "avatar_color": u.avatar_color,
            "startup_name": u.startup_name,
        }
        for u in users
    ]


# ── Action Items ─────────────────────────────────────────────────────────────

@router.patch("/{meeting_id}/action-items/{item_index}/toggle")
def toggle_action_item(
    meeting_id: str,
    item_index: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Toggle an action item's completed status."""
    meeting = db.query(models.Meeting).filter(models.Meeting.id == meeting_id).first()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")

    items = meeting.action_items or []
    if item_index < 0 or item_index >= len(items):
        raise HTTPException(status_code=400, detail="Invalid action item index")

    items[item_index]["completed"] = not items[item_index].get("completed", False)
    meeting.action_items = items
    # Force SQLAlchemy to detect the change
    from sqlalchemy.orm.attributes import flag_modified
    flag_modified(meeting, "action_items")
    db.commit()

    return {"action_items": items}


# ── WebSocket for Live Transcription ─────────────────────────────────────────

class ConnectionManager:
    """Manages WebSocket connections for live transcription."""

    def __init__(self):
        self.active_connections: dict[str, list[WebSocket]] = {}

    async def connect(self, meeting_id: str, websocket: WebSocket):
        await websocket.accept()
        if meeting_id not in self.active_connections:
            self.active_connections[meeting_id] = []
        self.active_connections[meeting_id].append(websocket)

    def disconnect(self, meeting_id: str, websocket: WebSocket):
        if meeting_id in self.active_connections:
            self.active_connections[meeting_id].remove(websocket)
            if not self.active_connections[meeting_id]:
                del self.active_connections[meeting_id]

    async def broadcast(self, meeting_id: str, message: dict):
        if meeting_id in self.active_connections:
            for connection in self.active_connections[meeting_id]:
                try:
                    await connection.send_json(message)
                except Exception:
                    pass


manager = ConnectionManager()


@router.websocket("/{meeting_id}/live")
async def live_transcription(
    meeting_id: str,
    websocket: WebSocket,
):
    """WebSocket endpoint for live transcription.

    Receives audio chunks, transcribes them, and broadcasts to all connected clients.
    Also accepts text messages for manual live transcription input.
    """
    await manager.connect(meeting_id, websocket)

    try:
        while True:
            data = await websocket.receive()

            if "text" in data:
                # Text-based live transcription (manual or from another service)
                msg = json.loads(data["text"])
                if msg.get("type") == "transcript_chunk":
                    await manager.broadcast(meeting_id, {
                        "type": "transcript_chunk",
                        "text": msg.get("text", ""),
                        "speaker": msg.get("speaker"),
                        "timestamp": msg.get("timestamp"),
                    })
                elif msg.get("type") == "status":
                    await manager.broadcast(meeting_id, {
                        "type": "status",
                        "status": msg.get("status"),
                    })

            elif "bytes" in data:
                # Audio chunk - transcribe with Whisper
                try:
                    audio_bytes = data["bytes"]
                    # Save to temp file for Whisper
                    with tempfile.NamedTemporaryFile(suffix=".webm", delete=False) as tmp:
                        tmp.write(audio_bytes)
                        tmp_path = tmp.name

                    result = _transcribe_audio(tmp_path)
                    os.unlink(tmp_path)

                    if result["text"].strip():
                        await manager.broadcast(meeting_id, {
                            "type": "transcript_chunk",
                            "text": result["text"],
                            "speaker": None,
                            "timestamp": datetime.utcnow().isoformat(),
                        })
                except Exception as e:
                    await websocket.send_json({
                        "type": "error",
                        "message": f"Transcription error: {str(e)}",
                    })

    except WebSocketDisconnect:
        manager.disconnect(meeting_id, websocket)
    except Exception:
        manager.disconnect(meeting_id, websocket)
