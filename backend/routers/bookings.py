from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from database import get_db
from auth import get_current_user, require_org_admin
import models, schemas

router = APIRouter(prefix="/api/bookings", tags=["bookings"])

@router.post("", response_model=schemas.BookingOut, status_code=201)
def create_booking(
    data: schemas.BookingCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    resource = db.query(models.Resource).filter(
        models.Resource.id == data.resource_id,
        models.Resource.is_active == True
    ).first()
    if not resource:
        raise HTTPException(status_code=404, detail="Resource not found")
    if not resource.is_available:
        raise HTTPException(status_code=400, detail="Resource is not currently available")

    # Check for duplicate pending booking
    existing = db.query(models.Booking).filter(
        models.Booking.user_id == current_user.id,
        models.Booking.resource_id == data.resource_id,
        models.Booking.status == models.BookingStatus.pending,
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="You already have a pending booking for this resource")

    booking = models.Booking(
        user_id=str(current_user.id),
        resource_id=data.resource_id,
        preferred_date=data.preferred_date,
        time_slot=data.time_slot,
        commercialization_goal=data.commercialization_goal,
        message=data.message,
    )
    db.add(booking)
    db.commit()
    db.refresh(booking)
    return booking

@router.get("/my", response_model=List[schemas.BookingOut])
def my_bookings(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    return (
        db.query(models.Booking)
        .filter(models.Booking.user_id == current_user.id)
        .order_by(models.Booking.preferred_date.asc())
        .all()
    )

@router.get("/{booking_id}", response_model=schemas.BookingOut)
def get_booking(booking_id: str, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    booking = db.query(models.Booking).filter(models.Booking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    if str(booking.user_id) != str(current_user.id) and current_user.role not in [models.UserRole.org_admin, models.UserRole.platform_admin]:
        raise HTTPException(status_code=403, detail="Not your booking")
    return booking

@router.patch("/{booking_id}/cancel", response_model=schemas.BookingOut)
def cancel_booking(booking_id: str, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    booking = db.query(models.Booking).filter(models.Booking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Not found")
    if str(booking.user_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="Not your booking")
    if booking.status not in [models.BookingStatus.pending, models.BookingStatus.confirmed]:
        raise HTTPException(status_code=400, detail="Cannot cancel this booking")
    booking.status = models.BookingStatus.cancelled
    db.commit()
    db.refresh(booking)
    return booking

# Org admin: manage incoming bookings for their resources
@router.get("/org/incoming", response_model=List[schemas.BookingOut])
def org_incoming_bookings(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_org_admin),
):
    if not current_user.organization_id:
        raise HTTPException(status_code=400, detail="Not part of an organization")
    resource_ids = [
        r.id for r in db.query(models.Resource).filter(
            models.Resource.organization_id == current_user.organization_id
        ).all()
    ]
    return (
        db.query(models.Booking)
        .filter(models.Booking.resource_id.in_(resource_ids))
        .order_by(models.Booking.created_at.desc())
        .all()
    )

@router.patch("/{booking_id}/status", response_model=schemas.BookingOut)
def update_booking_status(
    booking_id: str,
    data: schemas.BookingStatusUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_org_admin),
):
    booking = db.query(models.Booking).filter(models.Booking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Not found")
    # Verify ownership through org
    resource = db.query(models.Resource).filter(models.Resource.id == booking.resource_id).first()
    if str(resource.organization_id) != str(current_user.organization_id):
        raise HTTPException(status_code=403, detail="Not your resource")
    booking.status = data.status
    if data.admin_notes:
        booking.admin_notes = data.admin_notes
    db.commit()
    db.refresh(booking)
    return booking
