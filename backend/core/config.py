"""Central configuration. Values come from environment variables (backend/.env)."""
import os
from dotenv import load_dotenv

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
load_dotenv(os.path.join(BASE_DIR, ".env"))

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///" + os.path.join(BASE_DIR, "nextopinion.db"))
for _prefix in ("postgres://", "postgresql://"):
    if DATABASE_URL.startswith(_prefix):
        DATABASE_URL = "postgresql+psycopg2://" + DATABASE_URL[len(_prefix):]
        break
SECRET_KEY = os.getenv("SECRET_KEY") or "dev-only-insecure-key"
if SECRET_KEY == "dev-only-insecure-key":
    print("WARNING: SECRET_KEY is not set. Set it in backend/.env before deploying.")

# "Model" is accepted for backwards compatibility with the original .env name.
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY") or os.getenv("Model")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")

MAIL_USERNAME = os.getenv("MAIL_USERNAME")
MAIL_PASSWORD = os.getenv("MAIL_PASSWORD")

AGORA_APP_ID = os.getenv("AGORA_APP_ID", "")
AGORA_APP_CERTIFICATE = os.getenv("AGORA_APP_CERTIFICATE") or os.getenv("AGORA_CERTIFICATE", "")

# One or more comma-separated origins; the first is used in email links.
FRONTEND_ORIGINS = [o.strip().rstrip("/") for o in os.getenv("FRONTEND_URL", "http://localhost:5173").split(",") if o.strip()]
FRONTEND_URL = FRONTEND_ORIGINS[0]

UPLOAD_DIR = os.getenv("UPLOAD_DIR", os.path.join(BASE_DIR, "uploads"))
REPORTS_DIR = os.getenv("REPORTS_DIR", os.path.join(BASE_DIR, "generated_reports"))
DOCTOR_CSV = os.path.join(BASE_DIR, "data", "doctor_list.csv")

MAX_UPLOAD_MB = int(os.getenv("MAX_UPLOAD_MB", "15"))
ALLOWED_EXTENSIONS = {"pdf", "png", "jpg", "jpeg", "txt"}

os.makedirs(UPLOAD_DIR, exist_ok=True)
os.makedirs(REPORTS_DIR, exist_ok=True)
