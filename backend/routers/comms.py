from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_, and_, func
from typing import List, Optional
from database import get_db
from auth import get_current_user
import models, schemas

# ── Messages ──────────────────────────────────────────────────────────────────
messages_router = APIRouter(prefix="/api/messages", tags=["messages"])

@messages_router.post("", response_model=schemas.MessageOut, status_code=201)
def send_message(data: schemas.MessageCreate, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    if data.receiver_id == str(current_user.id):
        raise HTTPException(status_code=400, detail="Cannot message yourself")
    receiver = db.query(models.User).filter(models.User.id == data.receiver_id).first()
    if not receiver:
        raise HTTPException(status_code=404, detail="User not found")

    msg = models.Message(
        sender_id=str(current_user.id),
        receiver_id=data.receiver_id,
        content=data.content,
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)
    return msg

@messages_router.get("/conversations", response_model=List[schemas.ConversationOut])
def get_conversations(db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    uid = str(current_user.id)
    # Find all unique partners
    partners_q = db.query(
        func.coalesce(
            func.nullif(models.Message.sender_id, uid),
            models.Message.receiver_id
        ).label("partner_id")
    ).filter(
        or_(models.Message.sender_id == uid, models.Message.receiver_id == uid)
    ).distinct().all()

    conversations = []
    for row in partners_q:
        partner_id = str(row.partner_id)
        if partner_id == uid:
            continue
        partner = db.query(models.User).filter(models.User.id == partner_id).first()
        if not partner:
            continue

        last_msg = db.query(models.Message).filter(
            or_(
                and_(models.Message.sender_id == uid, models.Message.receiver_id == partner_id),
                and_(models.Message.sender_id == partner_id, models.Message.receiver_id == uid),
            )
        ).order_by(models.Message.created_at.desc()).first()

        unread = db.query(models.Message).filter(
            models.Message.sender_id == partner_id,
            models.Message.receiver_id == uid,
            models.Message.is_read == False,
        ).count()

        conversations.append(schemas.ConversationOut(
            partner=partner,
            last_message=last_msg.content if last_msg else None,
            last_message_time=last_msg.created_at if last_msg else None,
            unread_count=unread,
        ))

    return sorted(conversations, key=lambda c: c.last_message_time or "", reverse=True)

@messages_router.get("/thread/{partner_id}", response_model=List[schemas.MessageOut])
def get_thread(partner_id: str, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    uid = str(current_user.id)
    msgs = db.query(models.Message).filter(
        or_(
            and_(models.Message.sender_id == uid, models.Message.receiver_id == partner_id),
            and_(models.Message.sender_id == partner_id, models.Message.receiver_id == uid),
        )
    ).order_by(models.Message.created_at.asc()).all()

    # Mark as read
    db.query(models.Message).filter(
        models.Message.sender_id == partner_id,
        models.Message.receiver_id == uid,
        models.Message.is_read == False,
    ).update({"is_read": True})
    db.commit()

    return msgs

# ── Network ───────────────────────────────────────────────────────────────────
network_router = APIRouter(prefix="/api/network", tags=["network"])

@network_router.get("/people", response_model=List[schemas.NetworkUserOut])
def get_people(
    city: Optional[str] = None,
    role: Optional[models.UserRole] = None,
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    q = db.query(models.User).filter(
        models.User.is_active == True,
        models.User.id != current_user.id,
    )

    target_city = city or current_user.city
    q = q.filter(models.User.city == target_city)

    if role:
        q = q.filter(models.User.role == role)

    if search:
        term = f"%{search}%"
        q = q.filter(or_(
            models.User.full_name.ilike(term),
            models.User.startup_name.ilike(term),
            models.User.bio.ilike(term),
        ))

    return q.order_by(models.User.created_at.desc()).limit(50).all()

@network_router.post("/connect", status_code=201)
def connect(data: schemas.ConnectionCreate, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    existing = db.query(models.Connection).filter(
        models.Connection.requester_id == str(current_user.id),
        models.Connection.target_id == data.target_id,
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Connection already exists")

    conn = models.Connection(requester_id=str(current_user.id), target_id=data.target_id)
    db.add(conn)
    db.commit()
    return {"message": "Connection request sent"}

# ── Organizations ─────────────────────────────────────────────────────────────
orgs_router = APIRouter(prefix="/api/organizations", tags=["organizations"])

@orgs_router.post("", response_model=schemas.OrgOut, status_code=201)
def register_org(data: schemas.OrgCreate, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    org = models.Organization(**data.model_dump())
    db.add(org)
    db.flush()
    current_user.organization_id = str(org.id)
    current_user.role = models.UserRole.org_admin
    db.commit()
    db.refresh(org)
    return org

@orgs_router.get("/{org_id}", response_model=schemas.OrgOut)
def get_org(org_id: str, db: Session = Depends(get_db), _: models.User = Depends(get_current_user)):
    org = db.query(models.Organization).filter(models.Organization.id == org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    return org

# ── Admin ─────────────────────────────────────────────────────────────────────
admin_router = APIRouter(prefix="/api/admin", tags=["admin"])

@admin_router.get("/orgs/pending", response_model=List[schemas.OrgOut])
def pending_orgs(db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    if current_user.role != models.UserRole.platform_admin:
        raise HTTPException(status_code=403, detail="Platform admin only")
    return db.query(models.Organization).filter(models.Organization.status == models.OrgStatus.pending).all()

@admin_router.post("/orgs/{org_id}/verify")
def verify_org(org_id: str, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    if current_user.role != models.UserRole.platform_admin:
        raise HTTPException(status_code=403, detail="Platform admin only")
    org = db.query(models.Organization).filter(models.Organization.id == org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Not found")
    org.status = models.OrgStatus.verified
    db.commit()
    return {"message": "Organization verified"}

@admin_router.get("/stats")
def platform_stats(db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    if current_user.role != models.UserRole.platform_admin:
        raise HTTPException(status_code=403, detail="Platform admin only")
    return {
        "users": db.query(models.User).count(),
        "resources": db.query(models.Resource).filter(models.Resource.is_active == True).count(),
        "bookings": db.query(models.Booking).count(),
        "organizations": db.query(models.Organization).filter(models.Organization.status == models.OrgStatus.verified).count(),
    }
