"""Notification schemas — surfaces newly-discovered findings the user hasn't seen yet."""
from pydantic import BaseModel


class UnreadCount(BaseModel):
    unread_count: int
