import json

from flask import Blueprint, g, jsonify, request

from core.ai_analysis import AIAnalysisError, analyze_report, to_legacy_list
from core.auth import login_required
from core.database import db
from core.doctor_matcher import match_doctors
from core.extract_text import allowed_file, save_and_extract
from core.models import AIAnalysis, UserReport

second_opinion_bp = Blueprint("second_opinion", __name__)

URGENCY_SCORE = {"routine": 20, "soon": 45, "urgent": 75, "emergency": 95}


def attach_doctors(analysis):
    """Add bookable doctor recommendations to each condition and overall."""
    for c in analysis["possible_conditions"]:
        docs, used = match_doctors(c["specialty"], f'{c["condition"]} {c["evidence"]}')
        c["recommended_doctors"] = docs
        c["matched_specialty"] = used
    docs, used = match_doctors(analysis["suggested_specialty"], analysis["summary"])
    analysis["recommended_doctors"] = docs
    analysis["matched_specialty"] = used
    return analysis


def serialize_user_report(rep):
    files = json.loads(rep.file_path or "[]")
    analysis = json.loads(rep.ai_analysis.full_analysis_json) if rep.ai_analysis else None
    return {
        "report_id": rep.id,
        "created_at": rep.created_at.isoformat() if rep.created_at else None,
        "filenames": [f["name"] for f in files],
        "analysis": analysis,
        "ai_result": to_legacy_list(analysis) if analysis else [],
    }


@second_opinion_bp.route("/second_opinion", methods=["POST"])
@login_required(roles=("user",))
def second_opinion():
    """Upload one or more reports (field files[] or file), or send JSON text, and get an AI review."""
    uploads = request.files.getlist("files[]") or request.files.getlist("file")
    uploads = [f for f in uploads if f and f.filename]

    saved, texts = [], []
    for f in uploads:
        if not allowed_file(f.filename):
            return jsonify({"error": f"{f.filename}: only PDF, JPG, PNG or TXT files are supported"}), 400
    for f in uploads:
        r = save_and_extract(f)
        saved.append(r)
        if r["text"]:
            texts.append(f"[{r['name']}]\n{r['text']}")

    if not uploads:
        payload = request.get_json(silent=True) or {}
        manual = "\n".join(payload.get(k, "") for k in ("lab_report", "prescription", "doctor_notes")).strip()
        if manual:
            texts.append(manual)

    has_readable_file = any(s["mime_type"] in ("application/pdf", "image/png", "image/jpeg") for s in saved)
    if not texts and not has_readable_file:
        return jsonify({"error": "No readable report content found"}), 400

    try:
        analysis = analyze_report("\n\n".join(texts), saved)
    except AIAnalysisError as e:
        return jsonify({"error": str(e)}), 502

    attach_doctors(analysis)

    rep = UserReport(user_id=g.user.id,
                     file_path=json.dumps([{"name": s["name"], "path": s["path"]} for s in saved]))
    db.session.add(rep)
    db.session.flush()
    db.session.add(AIAnalysis(
        report_id=rep.id,
        risk_score=URGENCY_SCORE[analysis["urgency"]],
        risk_category=analysis["urgency"],
        suggested_specialty=analysis["suggested_specialty"],
        full_analysis_json=json.dumps(analysis),
    ))
    db.session.commit()

    return jsonify({"status": "success", **serialize_user_report(rep)}), 200


@second_opinion_bp.route("/user_reports", methods=["GET"])
@login_required(roles=("user",))
def my_reports():
    reps = UserReport.query.filter_by(user_id=g.user.id).order_by(UserReport.created_at.desc()).all()
    return jsonify({"reports": [serialize_user_report(r) for r in reps]})


@second_opinion_bp.route("/user_reports/<int:report_id>", methods=["GET"])
@login_required(roles=("user",))
def my_report(report_id):
    rep = db.session.get(UserReport, report_id)
    if not rep or rep.user_id != g.user.id:
        return jsonify({"error": "Report not found"}), 404
    return jsonify(serialize_user_report(rep))
