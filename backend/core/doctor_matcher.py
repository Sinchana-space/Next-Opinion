"""Recommend doctors registered on the platform for a condition and specialty.

Only doctors that exist in the database are returned, so every recommendation can be booked.
Ranking: specialty is a hard filter; then keyword overlap between the condition/evidence and the
doctor's listed keywords and treated diseases, then rating and experience."""
import re

from sqlalchemy import func

from core.data_loader import KEYWORDS_BY_EMAIL
from core.models import Doctor
from core.specialties import FALLBACK_SPECIALTY, db_specialities_for, normalize_specialty

STOPWORDS = {
    "disease", "risk", "syndrome", "increased", "possible", "of", "or", "and", "the", "a", "an",
    "disorder", "condition", "problem", "illness", "issue", "health", "with", "in", "to", "level",
    "levels", "high", "low", "mild", "moderate", "severe", "chronic", "acute",
}


def _tokens(text):
    return {t for t in re.findall(r"[a-z]+", (text or "").lower()) if len(t) > 2 and t not in STOPWORDS}


def _num(v, default=0.0):
    try:
        return float(v)
    except (TypeError, ValueError):
        return default


def doctor_to_dict(doc, score=None):
    d = {
        "id": doc.id,
        "user_id": doc.user_id,
        "name": doc.user.name if doc.user else "Doctor",
        "speciality": doc.speciality,
        "location": doc.location,
        "experience": doc.experience,
        "rating": doc.rating,
        "email": doc.email,
        "phone": doc.phone,
    }
    if score is not None:
        d["score"] = round(score, 3)
    return d


def match_doctors(specialty, condition_text="", top_n=3):
    """Return (doctors, specialty_used). Falls back to General Physician when the platform has
    no doctor in the requested specialty."""
    canonical = normalize_specialty(specialty)
    names = [n.lower() for n in db_specialities_for(canonical)]
    candidates = Doctor.query.filter(func.lower(Doctor.speciality).in_(names)).all()
    used = canonical
    if not candidates and canonical != FALLBACK_SPECIALTY:
        used = FALLBACK_SPECIALTY
        names = [n.lower() for n in db_specialities_for(FALLBACK_SPECIALTY)]
        candidates = Doctor.query.filter(func.lower(Doctor.speciality).in_(names)).all()

    wanted = _tokens(condition_text)
    scored = []
    for doc in candidates:
        kw = _tokens(KEYWORDS_BY_EMAIL.get((doc.email or "").lower(), ""))
        overlap = len(wanted & kw) / len(wanted) if wanted else 0.0
        score = 0.5 * overlap + 0.3 * min(_num(doc.rating), 5) / 5 + 0.2 * min(_num(doc.experience), 30) / 30
        scored.append((score, doc))
    scored.sort(key=lambda x: x[0], reverse=True)
    return [doctor_to_dict(d, s) for s, d in scored[:top_n]], used
