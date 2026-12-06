import os
from datetime import datetime

from flask import Blueprint, g, jsonify, request, send_file
from fpdf import FPDF

from core import config
from core.auth import is_participant, login_required
from core.database import db
from core.email_service import send_email
from core.models import Appointment, Report
from core.notifications import send_notification

final_report_bp = Blueprint("final_report", __name__)

FIELDS = {
    # payload key -> Report column
    "consultation_summary": "doctor_notes",
    "symptoms_reported": "symptoms",
    "clinical_findings": "clinical_findings",
    "diagnosis": "final_diagnosis",
    "recommended_tests": "recommended_tests",
    "medications": "prescription",
    "lifestyle_advice": "lifestyle_advice",
    "follow_up_days": "follow_up_days",
}

_REPLACEMENTS = {
    "–": "-", "—": "-", "•": "*", "‘": "'", "’": "'", "“": '"',
    "”": '"', "≤": "<=", "≥": ">=", "µ": "u", "→": "->", "…": "...",
}


def pdf_text(text):
    """Core PDF fonts are Latin-1 only: replace common symbols instead of dropping them."""
    if not text:
        return "-"
    for k, v in _REPLACEMENTS.items():
        text = text.replace(k, v)
    return text.encode("latin-1", "replace").decode("latin-1")


def report_dict(r):
    return {payload: getattr(r, col) or "" for payload, col in FIELDS.items()} | {
        "id": r.id, "appointment_id": r.appointment_id,
        "created_at": r.created_at.isoformat() if r.created_at else None,
    }


def generate_pdf_report(appointment, report):
    pdf = FPDF()
    pdf.set_auto_page_break(auto=True, margin=15)
    pdf.add_page()

    pdf.set_font("helvetica", "B", 16)
    pdf.cell(0, 10, "NextOpinion - Medical Consultation Report", new_x="LMARGIN", new_y="NEXT", align="C")
    pdf.set_font("helvetica", size=9)
    pdf.cell(0, 6, f"Issued {datetime.now().strftime('%d %b %Y %H:%M')}", new_x="LMARGIN", new_y="NEXT", align="C")
    pdf.ln(4)

    pdf.set_font("helvetica", size=11)
    slot = appointment.slot
    info = [
        ("Patient", appointment.patient.name),
        ("Doctor", appointment.doctor.user.name),
        ("Speciality", appointment.doctor.speciality),
        ("Consultation", f"{slot.date or ''} {slot.start}-{slot.end}".strip() if slot else "-"),
        ("Appointment ID", str(appointment.id)),
    ]
    for label, value in info:
        pdf.cell(0, 7, pdf_text(f"{label}: {value}"), new_x="LMARGIN", new_y="NEXT")
    pdf.ln(3)

    sections = [
        ("Consultation Summary", report.doctor_notes),
        ("Symptoms Reported", report.symptoms),
        ("Clinical Findings", report.clinical_findings),
        ("Final Diagnosis / Impression", report.final_diagnosis),
        ("Recommended Tests", report.recommended_tests),
        ("Medications / Treatment Plan", report.prescription),
        ("Lifestyle Advice", report.lifestyle_advice),
        ("Follow-up", f"After {report.follow_up_days} days" if report.follow_up_days else None),
    ]
    for title, body in sections:
        if not body:
            continue
        pdf.set_font("helvetica", "B", 12)
        pdf.cell(0, 8, pdf_text(title), new_x="LMARGIN", new_y="NEXT")
        pdf.set_font("helvetica", size=11)
        pdf.multi_cell(0, 6, pdf_text(body), new_x="LMARGIN", new_y="NEXT")
        pdf.ln(2)

    pdf.ln(4)
    pdf.set_font("helvetica", "I", 9)
    pdf.multi_cell(0, 5, pdf_text(
        "This report reflects the consulting doctor's opinion based on a remote consultation and the "
        "documents provided. It does not replace an in-person examination. Any AI-generated analysis "
        "shown on the platform was preliminary; the conclusions above are the doctor's own. In an "
        "emergency, contact your local emergency services."))

    path = os.path.join(config.REPORTS_DIR, f"report_{appointment.id}.pdf")
    pdf.output(path)
    return path


@final_report_bp.route("/appointments/<int:appointment_id>/final_report_full", methods=["POST"])
@login_required(roles=("doctor",))
def submit_final_report_full(appointment_id):
    data = request.get_json(silent=True) or {}
    appointment = db.session.get(Appointment, appointment_id)
    if not appointment or not g.doctor or appointment.doctor_id != g.doctor.id:
        return jsonify({"error": "Appointment not found"}), 404
    if appointment.status not in ("accepted", "completed"):
        return jsonify({"error": f"Cannot write a report for a {appointment.status} appointment"}), 400
    if not (data.get("consultation_summary") or "").strip() or not (data.get("diagnosis") or "").strip():
        return jsonify({"error": "Consultation summary and diagnosis are required"}), 400
    fu = str(data.get("follow_up_days") or "").strip()
    if fu and not fu.isdigit():
        return jsonify({"error": "Follow-up must be a number of days"}), 400

    # One report per appointment: editing updates it.
    report = Report.query.filter_by(appointment_id=appointment_id).first() or Report(appointment_id=appointment_id)
    for payload_key, column in FIELDS.items():
        setattr(report, column, str(data.get(payload_key) or "").strip())
    db.session.add(report)
    db.session.flush()

    pdf_path = generate_pdf_report(appointment, report)
    report.pdf_path = pdf_path
    appointment.final_report_path = pdf_path
    first_time = appointment.status != "completed"
    appointment.status = "completed"
    db.session.commit()

    patient = appointment.patient
    send_email(
        to=patient.email,
        subject="Your NextOpinion consultation report" + ("" if first_time else " (updated)"),
        body=(f"Hello {patient.name},\n\n{appointment.doctor.user.name} has "
              f"{'shared' if first_time else 'updated'} your consultation report. It is attached and "
              f"also available in your dashboard.\n\nRegards,\nNextOpinion"),
        attachments=[(pdf_path, f"NextOpinion_report_{appointment.id}.pdf")],
    )
    send_notification(patient.id, f"Your consultation report from {appointment.doctor.user.name} is ready.")

    return jsonify({"message": "Report saved", "report_id": report.id, "appointment_id": appointment.id})


@final_report_bp.route("/appointments/<int:appointment_id>/final_report", methods=["GET"])
@login_required()
def get_final_report(appointment_id):
    appointment = db.session.get(Appointment, appointment_id)
    if not appointment or not is_participant(appointment):
        return jsonify({"error": "Appointment not found"}), 404
    report = Report.query.filter_by(appointment_id=appointment_id).first()
    if not report:
        return jsonify({"report": None})
    return jsonify({"report": report_dict(report)})


@final_report_bp.route("/appointments/<int:appointment_id>/final_report/pdf", methods=["GET"])
@login_required()
def download_final_report(appointment_id):
    appointment = db.session.get(Appointment, appointment_id)
    if not appointment or not is_participant(appointment):
        return jsonify({"error": "Appointment not found"}), 404
    path = appointment.final_report_path
    if not path or not os.path.exists(path):
        return jsonify({"error": "Report PDF not found"}), 404
    return send_file(path, as_attachment=True, download_name=f"NextOpinion_report_{appointment.id}.pdf")


@final_report_bp.route("/patient/reports", methods=["GET"])
@login_required(roles=("user",))
def my_final_reports():
    appts = (Appointment.query.filter_by(patient_id=g.user.id, status="completed")
             .order_by(Appointment.created_at.desc()).all())
    out = []
    for a in appts:
        r = Report.query.filter_by(appointment_id=a.id).first()
        if r:
            out.append(report_dict(r) | {
                "doctor_name": a.doctor.user.name if a.doctor and a.doctor.user else "",
                "doctor_speciality": a.doctor.speciality if a.doctor else "",
                "disease": a.disease,
            })
    return jsonify({"reports": out})
