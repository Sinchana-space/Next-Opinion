import os
import sys
import tempfile

import pytest

TMP = tempfile.mkdtemp()
os.environ["DATABASE_URL"] = "sqlite:///" + os.path.join(TMP, "test.db")
os.environ["UPLOAD_DIR"] = os.path.join(TMP, "uploads")
os.environ["REPORTS_DIR"] = os.path.join(TMP, "reports")
os.environ["SECRET_KEY"] = "test-secret"
os.environ["MAIL_USERNAME"] = ""
os.environ["AGORA_APP_ID"] = "test-app"
os.environ["AGORA_APP_CERTIFICATE"] = "0123456789abcdef0123456789abcdef"
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from werkzeug.security import generate_password_hash  # noqa: E402

from app import create_app  # noqa: E402
from core.database import db  # noqa: E402
from core.models import Doctor, User  # noqa: E402


@pytest.fixture()
def app():
    app = create_app({"TESTING": True})
    with app.app_context():
        db.drop_all()
        db.create_all()
        for name, email, spec, rating, exp in [
            ("Dr. Arjun Sharma", "arjunsharma@heartclinic.com", "Cardiologist", "4.7", "15"),
            ("Dr. Low Rated", "low@heart.com", "Cardiologist", "3.0", "2"),
            ("Dr. Gen Phys", "gp@clinic.com", "General Physician", "4.5", "10"),
        ]:
            u = User(name=name, email=email, role="doctor", password=generate_password_hash("doctorpass"))
            db.session.add(u)
            db.session.flush()
            db.session.add(Doctor(user_id=u.id, speciality=spec, rating=rating, experience=exp,
                                  location="Mumbai", email=email))
        db.session.commit()
    yield app


@pytest.fixture()
def client(app):
    return app.test_client()


def login(client, email, password):
    r = client.post("/api/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.get_json()
    u = r.get_json()["user"]
    return u, {"Authorization": f"Bearer {u['token']}"}


@pytest.fixture()
def patient(client):
    client.post("/api/auth/register", json={"name": "Pat", "email": "pat@example.com", "password": "patientpass"})
    return login(client, "pat@example.com", "patientpass")


@pytest.fixture()
def doctor(client):
    return login(client, "arjunsharma@heartclinic.com", "doctorpass")
