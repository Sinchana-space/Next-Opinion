from core.database import db
from core.models import Notification


def send_notification(user_id, message):
    """Store an in-app notification for a *user* id (not a doctor id)."""
    if not user_id:
        return
    db.session.add(Notification(user_id=user_id, message=message[:255]))
    db.session.commit()
