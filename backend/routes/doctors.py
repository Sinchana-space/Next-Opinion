from flask import Blueprint, jsonify, request
from sqlalchemy import func, or_

from core.database import db
from core.doctor_matcher import doctor_to_dict
from core.models import Doctor, User
from core.specialties import db_specialities_for, normalize_specialty, CANONICAL_SPECIALTIES

doctors_bp = Blueprint("doctors", __name__)


@doctors_bp.route("/doctors", methods=["GET"])
def list_doctors():
    """Search registered doctors. Query params: speciality, location, q (name), limit."""
    speciality = request.args.get("speciality", "").strip()
    location = request.args.get("location", "").strip().lower()
    q = request.args.get("q", "").strip().lower()
    limit = min(int(request.args.get("limit", 50) or 50), 200)

    query = Doctor.query.join(User, Doctor.user_id == User.id)
    if speciality:
        names = [n.lower() for n in db_specialities_for(normalize_specialty(speciality))]
        query = query.filter(or_(func.lower(Doctor.speciality).in_(names),
                                 func.lower(Doctor.speciality).contains(speciality.lower())))
    if location:
        query = query.filter(func.lower(Doctor.location).contains(location))
    if q:
        query = query.filter(func.lower(User.name).contains(q))

    docs = query.order_by(Doctor.rating.desc()).limit(limit).all()
    return jsonify({"status": "success", "count": len(docs), "doctors": [doctor_to_dict(d) for d in docs]})


@doctors_bp.route("/doctors/specialities", methods=["GET"])
def specialities():
    return jsonify({"specialities": CANONICAL_SPECIALTIES})


@doctors_bp.route("/doctors/<int:doctor_id>", methods=["GET"])
def get_doctor_by_id(doctor_id):
    doctor = db.session.get(Doctor, doctor_id)
    if not doctor:
        return jsonify({"error": "Doctor not found"}), 404
    return jsonify(doctor_to_dict(doctor)), 200
