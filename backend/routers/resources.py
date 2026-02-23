from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_
from typing import Optional
from database import get_db
from auth import get_current_user, require_org_admin
import models, schemas
import math

router = APIRouter(prefix="/api/resources", tags=["resources"])

SUPPORTED_CITIES = ["Ahmedabad", "Bangalore", "Delhi", "Pune", "Mumbai", "Chennai", "Hyderabad", "Kolkata"]

@router.get("", response_model=schemas.PaginatedResources)
def list_resources(
    city: Optional[str] = None,
    resource_type: Optional[models.ResourceType] = None,
    search: Optional[str] = None,
    tags: Optional[str] = None,
    available_only: bool = False,
    page: int = Query(default=1, ge=1),
    per_page: int = Query(default=12, ge=1, le=50),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    q = db.query(models.Resource).filter(models.Resource.is_active == True)

    # City filter — default to user's city
    target_city = city or current_user.city
    q = q.filter(or_(models.Resource.city == target_city, models.Resource.is_remote == True))

    if resource_type:
        q = q.filter(models.Resource.resource_type == resource_type)

    if search:
        term = f"%{search}%"
        q = q.filter(or_(
            models.Resource.title.ilike(term),
            models.Resource.description.ilike(term),
        ))

    if tags:
        tag_list = [t.strip() for t in tags.split(",")]
        for tag in tag_list:
            q = q.filter(models.Resource.tags.contains([tag]))

    if available_only:
        q = q.filter(models.Resource.is_available == True)

    total = q.count()
    items = q.order_by(models.Resource.created_at.desc()).offset((page - 1) * per_page).limit(per_page).all()

    return {
        "items": items,
        "total": total,
        "page": page,
        "per_page": per_page,
        "pages": math.ceil(total / per_page),
    }

@router.get("/{resource_id}", response_model=schemas.ResourceOut)
def get_resource(resource_id: str, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    resource = db.query(models.Resource).filter(
        models.Resource.id == resource_id,
        models.Resource.is_active == True
    ).first()
    if not resource:
        raise HTTPException(status_code=404, detail="Resource not found")
    return resource

@router.post("", response_model=schemas.ResourceOut, status_code=201)
def create_resource(
    data: schemas.ResourceCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_org_admin),
):
    if not current_user.organization_id:
        raise HTTPException(status_code=400, detail="You must belong to a verified organization to add resources")

    org = db.query(models.Organization).filter(models.Organization.id == current_user.organization_id).first()
    if not org or org.status != models.OrgStatus.verified:
        raise HTTPException(status_code=403, detail="Your organization must be verified before adding resources")

    resource = models.Resource(**data.model_dump(), organization_id=current_user.organization_id)
    db.add(resource)
    db.commit()
    db.refresh(resource)
    return resource

@router.patch("/{resource_id}", response_model=schemas.ResourceOut)
def update_resource(
    resource_id: str,
    data: schemas.ResourceUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_org_admin),
):
    resource = db.query(models.Resource).filter(models.Resource.id == resource_id).first()
    if not resource:
        raise HTTPException(status_code=404, detail="Resource not found")
    if str(resource.organization_id) != str(current_user.organization_id):
        raise HTTPException(status_code=403, detail="Not your organization's resource")

    for field, value in data.model_dump(exclude_none=True).items():
        setattr(resource, field, value)
    db.commit()
    db.refresh(resource)
    return resource

@router.delete("/{resource_id}", status_code=204)
def delete_resource(
    resource_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_org_admin),
):
    resource = db.query(models.Resource).filter(models.Resource.id == resource_id).first()
    if not resource:
        raise HTTPException(status_code=404, detail="Resource not found")
    if str(resource.organization_id) != str(current_user.organization_id):
        raise HTTPException(status_code=403, detail="Not your organization's resource")
    resource.is_active = False
    db.commit()

@router.get("/meta/cities")
def get_cities():
    return {"cities": SUPPORTED_CITIES}
