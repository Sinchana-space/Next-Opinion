import re
from datetime import datetime

from flask import Blueprint, g, jsonify, request

from core.auth import login_required
from core.database import db
from core.models import Appointment, Doctor, Slot
from routes.appointments import serialize_appointment

doctor_dashboard_bp = Blueprint("doctor_dashboard", __name__)
TIME_RE = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def slot_dict(s):
    return {"id": s.id, "date": s.date, "start": s.start, "end": s.end, "is_booked": bool(s.is_booked)}


def slot_is_future(s):
    if not s.date:
        return True  # legacy slots without a date
    try:
        return datetime.strptime(f"{s.date} {s.start}", "%Y-%m-%d %H:%M") > datetime.now()
    except ValueError:
        return False


def _own_doctor(doctor_id):
    return g.doctor is not None and g.doctor.id == doctor_id


@doctor_dashboard_bp.route("/doctor/<int:doctor_id>", methods=["GET"])
def get_doctor_profile(doctor_id):
    from core.doctor_matcher import doctor_to_dict

    doctor = db.session.get(Doctor, doctor_id)
    if not doctor:
        return jsonify({"error": "Doctor not found"}), 404
    return jsonify(doctor_to_dict(doctor)), 200


@doctor_dashboard_bp.route("/doctor/<int:doctor_id>/slots", methods=["POST"])
@login_required(roles=("doctor",))
def add_slot(doctor_id):
    if not _own_doctor(doctor_id):
        return jsonify({"error": "You can only add slots to your own calendar"}), 403
    data = request.get_json(silent=True) or {}
    date, start, end = data.get("date", ""), data.get("start", ""), data.get("end", "")

    if not DATE_RE.match(date) or not TIME_RE.match(start) or not TIME_RE.match(end):
        return jsonify({"error": "Provide date (YYYY-MM-DD), start and end (HH:MM)"}), 400
    try:
        datetime.strptime(date, "%Y-%m-%d")
    except ValueError:
        return jsonify({"error": "Invalid date"}), 400
    if start >= end:
        return jsonify({"error": "End time must be after start time"}), 400
    slot = Slot(doctor_id=doctor_id, date=date, start=start, end=end, is_booked=False)
    if not slot_is_future(slot):
        return jsonify({"error": "Slot must be in the future"}), 400

    for other in Slot.query.filter_by(doctor_id=doctor_id, date=date).all():
        if start < other.end and other.start < end:
            return jsonify({"error": f"Overlaps an existing slot ({other.start}-{other.end})"}), 400

    db.session.add(slot)
    db.session.commit()
    return jsonify({"slot": slot_dict(slot)}), 201


@doctor_dashboard_bp.route("/doctor/<int:doctor_id>/slots", methods=["GET"])
def get_doctor_slots(doctor_id):
    """Public: upcoming free slots. With ?all=1 and the doctor's own token: every slot."""
    if request.args.get("all") == "1":
        return _all_slots(doctor_id)
    slots = Slot.query.filter_by(doctor_id=doctor_id, is_booked=False).all()
    slots = sorted((s for s in slots if slot_is_future(s)), key=lambda s: (s.date or "", s.start))
    return jsonify({"slots": [slot_dict(s) for s in slots]}), 200


@login_required(roles=("doctor",))
def _all_slots(doctor_id):
    if not _own_doctor(doctor_id):
        return jsonify({"error": "Forbidden"}), 403
    slots = Slot.query.filter_by(doctor_id=doctor_id).all()
    slots.sort(key=lambda s: (s.date or "", s.start))
    return jsonify({"slots": [slot_dict(s) for s in slots]}), 200


@doctor_dashboard_bp.route("/doctor/<int:doctor_id>/slots/<int:slot_id>", methods=["DELETE"])
@login_required(roles=("doctor",))
def delete_slot(doctor_id, slot_id):
    slot = db.session.get(Slot, slot_id)
    if not slot or slot.doctor_id != doctor_id or not _own_doctor(doctor_id):
        return jsonify({"error": "Slot not found"}), 404
    if slot.is_booked:
        return jsonify({"error": "This slot is booked. Cancel the appointment first."}), 400
    if Appointment.query.filter_by(slot_id=slot.id).first():
        return jsonify({"error": "This slot has appointment history and cannot be deleted"}), 400
    db.session.delete(slot)
    db.session.commit()
    return jsonify({"status": "deleted"})


@doctor_dashboard_bp.route("/doctor/<int:doctor_id>/appointments", methods=["GET"])
@login_required(roles=("doctor",))
def get_doctor_appointments(doctor_id):
    if not _own_doctor(doctor_id):
        return jsonify({"error": "Forbidden"}), 403
    appts = Appointment.query.filter_by(doctor_id=doctor_id).order_by(Appointment.created_at.desc()).all()
    return jsonify({"appointments": [serialize_appointment(a, for_doctor=True) for a in appts]}), 200
