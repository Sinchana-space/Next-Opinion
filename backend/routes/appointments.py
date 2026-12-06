import json
import os
import uuid

from flask import Blueprint, g, jsonify, request, send_file

from core import config
from core.ai_analysis import to_legacy_list
from core.auth import is_participant, login_required
from core.database import db
from core.email_service import send_email
from core.models import Appointment, Doctor, Notification, Slot, UserReport
from core.notifications import send_notification

appointments_bp = Blueprint("appointments", __name__)

ACTIVE = ("requested", "accepted")


def slot_label(slot):
    if not slot:
        return "-"
    return f"{slot.date + ' ' if slot.date else ''}{slot.start} - {slot.end}"


def appointment_files(a):
    try:
        paths = json.loads(a.report_files) if a.report_files else []
        names = json.loads(a.report_names) if a.report_names else []
    except ValueError:
        return []
    return [{"index": i, "name": names[i] if i < len(names) else f"Report {i + 1}", "path": p}
            for i, p in enumerate(paths)]


def serialize_appointment(a, for_doctor=False):
    try:
        ai = json.loads(a.ai_analysis) if a.ai_analysis else []
    except ValueError:
        ai = []
    analysis = ai if isinstance(ai, dict) else None
    data = {
        "id": a.id,
        "doctor_id": a.doctor_id,
        "doctor_name": a.doctor.user.name if a.doctor and a.doctor.user else "Unknown",
        "doctor_speciality": a.doctor.speciality if a.doctor else None,
        "patient_id": a.patient_id,
        "patient_name": a.patient.name if a.patient else "Unknown",
        "disease": a.disease,
        "slot_id": a.slot_id,
        "slot_date": a.slot.date if a.slot else None,
        "slot_start": a.slot.start if a.slot else None,
        "slot_end": a.slot.end if a.slot else None,
        "status": a.status,
        "date": a.created_at.strftime("%Y-%m-%d") if a.created_at else None,
        "video_channel": a.video_channel if a.status == "accepted" else None,
        "has_final_report": bool(a.final_report_path),
        "reports": [{"index": f["index"], "name": f["name"]} for f in appointment_files(a)],
    }
    data["analysis"] = analysis
    data["ai_analysis"] = to_legacy_list(analysis) if analysis else (ai if isinstance(ai, list) else [])
    return data


def _get_for_participant(appt_id):
    appt = db.session.get(Appointment, appt_id)
    if not appt or not is_participant(appt):
        return None
    return appt


# -------------------------------------------------------------------
# Book: patient picks a slot; the appointment is confirmed immediately.
# -------------------------------------------------------------------
@appointments_bp.route("/appointment/request", methods=["POST"])
@login_required(roles=("user",))
def request_appointment():
    data = request.get_json(silent=True) or {}
    patient = g.user
    doctor = db.session.get(Doctor, data.get("doctor_id"))
    if not doctor:
        return jsonify({"error": "Doctor not found"}), 404

    slot = db.session.get(Slot, data.get("slot_id"))
    if not slot or slot.doctor_id != doctor.id:
        return jsonify({"error": "Slot not found for this doctor"}), 400
    from routes.doctor_dashboard import slot_is_future
    if slot.is_booked or not slot_is_future(slot):
        return jsonify({"error": "Slot unavailable"}), 400

    # Files and AI analysis come from the patient's own stored report, never from client paths.
    analysis, paths, names = None, [], []
    report_id = data.get("user_report_id")
    if report_id:
        rep = db.session.get(UserReport, report_id)
        if not rep or rep.user_id != patient.id:
            return jsonify({"error": "Report not found"}), 404
        files = json.loads(rep.file_path or "[]")
        paths = [f["path"] for f in files]
        names = [f["name"] for f in files]
        if rep.ai_analysis:
            analysis = json.loads(rep.ai_analysis.full_analysis_json)

    disease = (data.get("disease") or "").strip()[:255]
    if not disease and analysis and analysis.get("possible_conditions"):
        disease = analysis["possible_conditions"][0]["condition"]
    disease = disease or "Second opinion consultation"

    appt = Appointment(
        doctor_id=doctor.id,
        patient_id=patient.id,
        slot_id=slot.id,
        disease=disease,
        status="accepted",
        video_channel=f"channel_{uuid.uuid4().hex[:12]}",
        ai_analysis=json.dumps(analysis) if analysis else json.dumps([]),
        report_files=json.dumps(paths),
        report_names=json.dumps(names),
        user_report_id=report_id,
    )
    slot.is_booked = True
    db.session.add(appt)
    db.session.commit()

    call_link = f"{config.FRONTEND_URL}/call/{appt.video_channel}"
    when = slot_label(slot)

    summary = "No AI analysis was attached."
    if analysis:
        lines = [f"Urgency (AI estimate): {analysis.get('urgency', '-')}",
                 f"Summary: {analysis.get('summary', '')}", "", "Possible conditions (AI, unverified):"]
        for c in analysis.get("possible_conditions", []):
            lines.append(f"- {c['condition']} ({c['likelihood']} likelihood). Evidence: {c['evidence']}")
        if analysis.get("red_flags"):
            lines += ["", "Red flags: " + "; ".join(analysis["red_flags"])]
        summary = "\n".join(lines)

    send_email(
        to=doctor.email,
        subject=f"New second-opinion appointment: {patient.name} ({when})",
        body=(f"Hello {doctor.user.name},\n\nA patient has booked a second-opinion consultation.\n\n"
              f"Patient: {patient.name}\nReason: {disease}\nSlot: {when}\n\n{summary}\n\n"
              f"Join the video call: {call_link}\n\nThe patient's uploaded reports are attached and "
              f"also available on your dashboard.\n\nRegards,\nNextOpinion"),
        attachments=list(zip(paths, names)),
    )
    send_email(
        to=patient.email,
        subject="Your NextOpinion appointment is confirmed",
        body=(f"Hello {patient.name},\n\nYour appointment with {doctor.user.name} "
              f"({doctor.speciality}) is confirmed.\n\nSlot: {when}\nVideo call: {call_link}\n\n"
              f"You can also join from your dashboard.\n\nRegards,\nNextOpinion"),
    )
    send_notification(doctor.user_id, f"New appointment from {patient.name} on {when}.")

    return jsonify({"status": "success", "appointment_id": appt.id, "video_channel": appt.video_channel})


@appointments_bp.route("/patient/<int:patient_id>/appointments", methods=["GET"])
@login_required(roles=("user",))
def get_patient_appointments(patient_id):
    if patient_id != g.user.id:
        return jsonify({"error": "Forbidden"}), 403
    appts = Appointment.query.filter_by(patient_id=patient_id).order_by(Appointment.created_at.desc()).all()
    return jsonify({"appointments": [serialize_appointment(a) for a in appts]})


@appointments_bp.route("/appointments/<int:appt_id>", methods=["GET"])
@login_required()
def get_appointment(appt_id):
    appt = _get_for_participant(appt_id)
    if not appt:
        return jsonify({"error": "Appointment not found"}), 404
    return jsonify({"appointment": serialize_appointment(appt, for_doctor=g.doctor is not None)})


@appointments_bp.route("/appointments/<int:appt_id>/files/<int:index>", methods=["GET"])
@login_required()
def download_appointment_file(appt_id, index):
    appt = _get_for_participant(appt_id)
    files = appointment_files(appt) if appt else []
    if index >= len(files) or not os.path.exists(files[index]["path"]):
        return jsonify({"error": "File not found"}), 404
    f = files[index]
    return send_file(f["path"], as_attachment=True, download_name=f["name"])


@appointments_bp.route("/appointment/<int:appt_id>/cancel", methods=["POST"])
@login_required()
def cancel_appointment(appt_id):
    appt = _get_for_participant(appt_id)
    if not appt:
        return jsonify({"error": "Appointment not found"}), 404
    if appt.status not in ACTIVE:
        return jsonify({"error": f"An appointment that is {appt.status} cannot be cancelled"}), 400

    if appt.slot:
        appt.slot.is_booked = False
    by_doctor = g.doctor is not None
    appt.status = "rejected" if by_doctor else "cancelled"
    db.session.commit()

    patient, doctor = appt.patient, appt.doctor
    who = f"{doctor.user.name}" if by_doctor else patient.name
    for person, email in ((patient.name, patient.email), (doctor.user.name, doctor.email)):
        send_email(to=email, subject="Appointment cancelled",
                   body=f"Hello {person},\n\nThe appointment on {slot_label(appt.slot)} between "
                        f"{patient.name} and {doctor.user.name} was cancelled by {who}.\n\nRegards,\nNextOpinion")
    other_user = patient.id if by_doctor else doctor.user_id
    send_notification(other_user, f"Appointment on {slot_label(appt.slot)} was cancelled by {who}.")
    return jsonify({"status": appt.status})


@appointments_bp.route("/appointment/<int:appt_id>/reschedule", methods=["POST"])
@login_required(roles=("user",))
def reschedule_appointment(appt_id):
    from routes.doctor_dashboard import slot_is_future

    appt = _get_for_participant(appt_id)
    if not appt:
        return jsonify({"error": "Appointment not found"}), 404
    if appt.status not in ACTIVE:
        return jsonify({"error": f"An appointment that is {appt.status} cannot be rescheduled"}), 400

    new_slot = db.session.get(Slot, (request.get_json(silent=True) or {}).get("new_slot_id"))
    if not new_slot or new_slot.doctor_id != appt.doctor_id:
        return jsonify({"error": "Slot not found for this doctor"}), 404
    if new_slot.is_booked or not slot_is_future(new_slot):
        return jsonify({"error": "This slot is not available"}), 400

    if appt.slot:
        appt.slot.is_booked = False
    appt.slot_id = new_slot.id
    new_slot.is_booked = True
    db.session.commit()
    db.session.refresh(appt)

    patient, doctor = appt.patient, appt.doctor
    when = slot_label(new_slot)
    for person, email in ((patient.name, patient.email), (doctor.user.name, doctor.email)):
        send_email(to=email, subject="Appointment rescheduled",
                   body=f"Hello {person},\n\nThe appointment between {patient.name} and "
                        f"{doctor.user.name} has moved to {when}.\n\nRegards,\nNextOpinion")
    send_notification(doctor.user_id, f"{patient.name} rescheduled to {when}.")
    return jsonify({"status": "rescheduled", "slot": when})


@appointments_bp.route("/notifications", methods=["GET"])
@login_required()
def list_notifications():
    items = (Notification.query.filter_by(user_id=g.user.id)
             .order_by(Notification.created_at.desc()).limit(30).all())
    return jsonify({"notifications": [
        {"id": n.id, "message": n.message, "is_read": n.is_read,
         "created_at": n.created_at.isoformat() if n.created_at else None} for n in items]})


@appointments_bp.route("/notifications/read", methods=["POST"])
@login_required()
def mark_notifications_read():
    Notification.query.filter_by(user_id=g.user.id, is_read=False).update({"is_read": True})
    db.session.commit()
    return jsonify({"status": "ok"})
