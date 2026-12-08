"""Notification endpoints — unread finding counts, powering the sidebar bell."""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.models.user import User
from app.schemas.notification import UnreadCount
from app.services.notification_service import NotificationService

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("/unread-count", response_model=UnreadCount)
def unread_count(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return UnreadCount(unread_count=NotificationService(db).unread_count(current_user))


@router.post("/mark-all-read", status_code=204)
def mark_all_read(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    NotificationService(db).mark_all_read(current_user)
