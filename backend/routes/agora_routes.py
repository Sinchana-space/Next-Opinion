import time

from flask import Blueprint, g, jsonify, request

from core import config
from core.auth import is_participant, login_required
from core.models import Appointment

agora_bp = Blueprint("agora_bp", __name__)


@agora_bp.route("/generate_token", methods=["POST"])
@login_required()
def generate_token():
    """Return an Agora RTC token for a call the current user takes part in."""
    data = request.get_json(silent=True) or {}
    channel_name = data.get("channel_name")
    appt = Appointment.query.filter_by(video_channel=channel_name).first() if channel_name else None
    if not appt or not is_participant(appt):
        return jsonify({"error": "You are not part of this consultation"}), 403
    if appt.status != "accepted":
        return jsonify({"error": f"This consultation is {appt.status}"}), 400
    if not config.AGORA_APP_ID:
        return jsonify({"error": "Video calls are not configured (AGORA_APP_ID missing)"}), 500

    uid = g.user.id
    token = None
    if config.AGORA_APP_CERTIFICATE:
        from agora_token_builder import RtcTokenBuilder

        token = RtcTokenBuilder.buildTokenWithUid(
            config.AGORA_APP_ID, config.AGORA_APP_CERTIFICATE, channel_name, uid, 1, int(time.time()) + 3600
        )
    # token=None works only for Agora projects in "testing mode" (no certificate).
    return jsonify({"token": token, "uid": uid, "channelName": channel_name,
                    "appId": config.AGORA_APP_ID, "appointmentId": appt.id})
