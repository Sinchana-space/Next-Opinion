import io
import json
from datetime import date, timedelta

from core import ai_analysis

FAKE = {
    "is_medical_document": True,
    "document_type": "Lipid profile",
    "summary": "Cholesterol values are above the recommended range.",
    "key_findings": [{"test": "LDL", "value": "190 mg/dL", "reference_range": "<100", "status": "high"}],
    "possible_conditions": [{"condition": "Hypercholesterolemia", "likelihood": "high",
                             "evidence": "LDL 190 mg/dL", "explanation": "High LDL.",
                             "specialty": "Cardiologist"}],
    "urgency": "soon",
    "red_flags": [],
    "suggested_specialty": "Cardiologist",
    "limitations": "Single measurement.",
}


class FakeResp:
    text = json.dumps(FAKE)


class FakeClient:
    class models:
        @staticmethod
        def generate_content(**kw):
            FakeClient.last = kw
            return FakeResp()


TOMORROW = (date.today() + timedelta(days=1)).isoformat()


def upload(client, headers, monkeypatch):
    monkeypatch.setattr(ai_analysis, "_client", lambda: FakeClient)
    data = {"files[]": (io.BytesIO(b"LDL 190 mg/dL (ref <100)"), "../../etc/lipid.txt")}
    return client.post("/api/second_opinion", data=data, headers=headers, content_type="multipart/form-data")


def test_auth_required(client):
    assert client.post("/api/second_opinion").status_code == 401
    assert client.get("/api/patient/1/appointments").status_code == 401


def test_register_validation(client):
    r = client.post("/api/auth/register", json={"name": "a", "email": "bad", "password": "longenough"})
    assert r.status_code == 400
    r = client.post("/api/auth/register", json={"name": "a", "email": "a@b.co", "password": "short"})
    assert r.status_code == 400


def test_ai_not_configured_returns_error(client, patient, monkeypatch):
    monkeypatch.setattr(ai_analysis.config, "GEMINI_API_KEY", None)
    _, h = patient
    r = client.post("/api/second_opinion", data={"files[]": (io.BytesIO(b"LDL 190"), "a.txt")},
                    headers=h, content_type="multipart/form-data")
    assert r.status_code == 502


def test_full_flow(client, patient, doctor, monkeypatch):
    p_user, ph = patient
    d_user, dh = doctor
    did = d_user["doctor_id"]

    # Analysis + matching
    r = upload(client, ph, monkeypatch)
    assert r.status_code == 200, r.get_json()
    body = r.get_json()
    assert body["filenames"] == ["etc_lipid.txt"]  # sanitized filename
    recs = body["analysis"]["possible_conditions"][0]["recommended_doctors"]
    assert [d["name"] for d in recs][0] == "Dr. Arjun Sharma"
    assert all(d["speciality"] == "Cardiologist" for d in recs)
    report_id = body["report_id"]
    assert client.get("/api/user_reports", headers=ph).get_json()["reports"][0]["report_id"] == report_id

    # Slots
    assert client.post(f"/api/doctor/{did}/slots", json={"date": TOMORROW, "start": "10:00", "end": "10:30"},
                       headers=ph).status_code == 403
    r = client.post(f"/api/doctor/{did}/slots", json={"date": TOMORROW, "start": "10:00", "end": "10:30"}, headers=dh)
    assert r.status_code == 201
    slot_id = r.get_json()["slot"]["id"]
    assert client.post(f"/api/doctor/{did}/slots", json={"date": TOMORROW, "start": "10:15", "end": "10:45"},
                       headers=dh).status_code == 400  # overlap
    assert client.post(f"/api/doctor/{did}/slots", json={"date": "2000-01-01", "start": "10:00", "end": "11:00"},
                       headers=dh).status_code == 400  # past
    slot2 = client.post(f"/api/doctor/{did}/slots", json={"date": TOMORROW, "start": "11:00", "end": "11:30"},
                        headers=dh).get_json()["slot"]["id"]
    assert len(client.get(f"/api/doctor/{did}/slots").get_json()["slots"]) == 2

    # Book
    r = client.post("/api/appointment/request", headers=ph,
                    json={"doctor_id": did, "slot_id": slot_id, "user_report_id": report_id})
    assert r.status_code == 200, r.get_json()
    appt_id = r.get_json()["appointment_id"]
    channel = r.get_json()["video_channel"]
    assert client.post("/api/appointment/request", headers=ph,
                       json={"doctor_id": did, "slot_id": slot_id}).status_code == 400  # double booking

    # Doctor sees it with AI + files and can download the file
    appts = client.get(f"/api/doctor/{did}/appointments", headers=dh).get_json()["appointments"]
    assert appts[0]["disease"] == "Hypercholesterolemia"
    assert appts[0]["analysis"]["urgency"] == "soon"
    assert appts[0]["reports"] == [{"index": 0, "name": "etc_lipid.txt"}]
    r = client.get(f"/api/appointments/{appt_id}/files/0", headers=dh)
    assert r.status_code == 200 and b"LDL 190" in r.data

    # Another patient cannot see or join
    client.post("/api/auth/register", json={"name": "Eve", "email": "eve@example.com", "password": "evepassword"})
    eh = {"Authorization": "Bearer " + client.post("/api/auth/login", json={
        "email": "eve@example.com", "password": "evepassword"}).get_json()["user"]["token"]}
    assert client.get(f"/api/appointments/{appt_id}/files/0", headers=eh).status_code == 404
    assert client.post("/api/generate_token", json={"channel_name": channel}, headers=eh).status_code == 403
    assert client.get(f"/api/patient/{p_user['id']}/appointments", headers=eh).status_code == 403

    # Video token for participants
    r = client.post("/api/generate_token", json={"channel_name": channel}, headers=ph)
    assert r.status_code == 200 and r.get_json()["token"]

    # Reschedule
    r = client.post(f"/api/appointment/{appt_id}/reschedule", json={"new_slot_id": slot2}, headers=ph)
    assert r.status_code == 200
    free = [s["id"] for s in client.get(f"/api/doctor/{did}/slots").get_json()["slots"]]
    assert free == [slot_id]

    # Final report
    assert client.post(f"/api/appointments/{appt_id}/final_report_full", json={"diagnosis": "x"},
                       headers=dh).status_code == 400
    r = client.post(f"/api/appointments/{appt_id}/final_report_full", headers=dh, json={
        "consultation_summary": "Discussed lipid results — advised follow-up.",
        "diagnosis": "Primary hypercholesterolemia", "medications": "Atorvastatin 20 mg",
        "recommended_tests": "Repeat lipid profile in 3 months", "follow_up_days": "90"})
    assert r.status_code == 200, r.get_json()
    pdf = client.get(f"/api/appointments/{appt_id}/final_report/pdf", headers=ph)
    assert pdf.status_code == 200 and pdf.data[:4] == b"%PDF"
    reports = client.get("/api/patient/reports", headers=ph).get_json()["reports"]
    assert reports[0]["diagnosis"] == "Primary hypercholesterolemia"
    assert reports[0]["recommended_tests"] == "Repeat lipid profile in 3 months"

    # Completed appointments can't be cancelled; notifications exist
    assert client.post(f"/api/appointment/{appt_id}/cancel", headers=ph).status_code == 400
    assert client.get("/api/notifications", headers=ph).get_json()["notifications"]


def test_cancel_frees_slot(client, patient, doctor):
    _, ph = patient
    d_user, dh = doctor
    did = d_user["doctor_id"]
    sid = client.post(f"/api/doctor/{did}/slots", json={"date": TOMORROW, "start": "09:00", "end": "09:30"},
                      headers=dh).get_json()["slot"]["id"]
    appt = client.post("/api/appointment/request", headers=ph, json={"doctor_id": did, "slot_id": sid}).get_json()
    assert client.post(f"/api/appointment/{appt['appointment_id']}/cancel", headers=ph).get_json()["status"] == "cancelled"
    assert [s["id"] for s in client.get(f"/api/doctor/{did}/slots").get_json()["slots"]] == [sid]


def test_doctor_search(client):
    r = client.get("/api/doctors?speciality=cardiology").get_json()
    assert r["count"] == 2
    assert client.get("/api/doctors?q=gen").get_json()["doctors"][0]["name"] == "Dr. Gen Phys"
