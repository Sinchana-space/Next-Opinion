import re

from flask import Blueprint, g, jsonify, request
from werkzeug.security import check_password_hash, generate_password_hash

from core.auth import create_token, login_required
from core.database import db
from core.models import Doctor, User

auth_bp = Blueprint("auth", __name__)
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


@auth_bp.route("/register", methods=["POST"])
def register_user():
    """Patients register here. Doctor accounts are created by import_doctors.py."""
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    if not all([name, email, password]):
        return jsonify({"error": "All fields are required"}), 400
    if not EMAIL_RE.match(email):
        return jsonify({"error": "Please enter a valid email address"}), 400
    if len(password) < 8:
        return jsonify({"error": "Password must be at least 8 characters"}), 400
    if User.query.filter_by(email=email).first():
        return jsonify({"error": "Email already registered"}), 400

    db.session.add(User(name=name, email=email, password=generate_password_hash(password), role="user"))
    db.session.commit()
    return jsonify({"message": "Registration successful. Please log in."}), 201


@auth_bp.route("/login", methods=["POST"])
def login_user():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    user = User.query.filter_by(email=email).first()
    if not user or not check_password_hash(user.password, data.get("password") or ""):
        return jsonify({"error": "Invalid email or password"}), 401

    doctor = Doctor.query.filter_by(user_id=user.id).first() if user.role == "doctor" else None
    return jsonify({
        "status": "success",
        "user": {
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "role": user.role,
            "doctor_id": doctor.id if doctor else None,
            "token": create_token(user),
        },
    }), 200


@auth_bp.route("/me", methods=["GET"])
@login_required()
def me():
    u = g.user
    return jsonify({"id": u.id, "name": u.name, "email": u.email, "role": u.role,
                    "doctor_id": g.doctor.id if g.doctor else None})
