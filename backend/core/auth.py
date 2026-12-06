"""JWT helpers and route decorators."""
import datetime
from functools import wraps

import jwt
from flask import g, jsonify, request

from core import config
from core.database import db
from core.models import Doctor, User


def create_token(user):
    payload = {
        "user_id": user.id,
        "role": user.role,
        "exp": datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=8),
    }
    return jwt.encode(payload, config.SECRET_KEY, algorithm="HS256")


def _load_user_from_request():
    header = request.headers.get("Authorization", "")
    if not header.startswith("Bearer "):
        return None
    try:
        payload = jwt.decode(header[7:], config.SECRET_KEY, algorithms=["HS256"])
    except jwt.PyJWTError:
        return None
    return db.session.get(User, payload.get("user_id"))


def login_required(roles=None):
    """Require a valid token. `roles` limits access to e.g. ("doctor",)."""

    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            user = _load_user_from_request()
            if not user:
                return jsonify({"error": "Please log in again."}), 401
            if roles and user.role not in roles:
                return jsonify({"error": "You do not have access to this."}), 403
            g.user = user
            g.doctor = Doctor.query.filter_by(user_id=user.id).first() if user.role == "doctor" else None
            return fn(*args, **kwargs)

        return wrapper

    return decorator


def is_participant(appointment):
    """True if the current user is the patient or the doctor of this appointment."""
    if appointment.patient_id == g.user.id:
        return True
    return g.doctor is not None and appointment.doctor_id == g.doctor.id
