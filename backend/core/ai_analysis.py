"""AI analysis of medical reports with Google Gemini.

Accuracy rules applied here:
  * The model must only use what is in the report, and must quote the evidence it used.
  * Structured JSON output with a fixed schema, temperature 0.
  * Specialty must come from a fixed list so it maps to real doctors.
  * The output is validated and normalized; anything invalid is dropped, never invented.
  * If the AI is unavailable we return an error instead of a made-up result.
"""
import json
import time

from core import config
from core.specialties import CANONICAL_SPECIALTIES, normalize_specialty

DISCLAIMER = (
    "This AI analysis is for information only and is not a diagnosis. It can be wrong or "
    "incomplete. Please discuss it with a qualified doctor before making any health decision. "
    "If you have severe symptoms such as chest pain, difficulty breathing, fainting, sudden "
    "weakness or heavy bleeding, seek emergency care immediately."
)

LIKELIHOODS = ["low", "moderate", "high"]
URGENCIES = ["routine", "soon", "urgent", "emergency"]
FINDING_STATUSES = ["normal", "high", "low", "abnormal", "critical"]

RESPONSE_SCHEMA = {
    "type": "object",
    "properties": {
        "is_medical_document": {"type": "boolean"},
        "document_type": {"type": "string"},
        "summary": {"type": "string"},
        "key_findings": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "test": {"type": "string"},
                    "value": {"type": "string"},
                    "reference_range": {"type": "string"},
                    "status": {"type": "string", "enum": FINDING_STATUSES},
                    "note": {"type": "string"},
                },
                "required": ["test", "value", "status"],
            },
        },
        "possible_conditions": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "condition": {"type": "string"},
                    "likelihood": {"type": "string", "enum": LIKELIHOODS},
                    "evidence": {"type": "string"},
                    "explanation": {"type": "string"},
                    "specialty": {"type": "string", "enum": CANONICAL_SPECIALTIES},
                },
                "required": ["condition", "likelihood", "evidence", "explanation", "specialty"],
            },
        },
        "urgency": {"type": "string", "enum": URGENCIES},
        "red_flags": {"type": "array", "items": {"type": "string"}},
        "suggested_specialty": {"type": "string", "enum": CANONICAL_SPECIALTIES},
        "questions_for_doctor": {"type": "array", "items": {"type": "string"}},
        "limitations": {"type": "string"},
    },
    "required": [
        "is_medical_document", "summary", "key_findings", "possible_conditions",
        "urgency", "red_flags", "suggested_specialty", "limitations",
    ],
}

SYSTEM_INSTRUCTION = f"""You are a careful clinical assistant that prepares a preliminary review of a
patient's medical report for a second-opinion service. A licensed doctor will review your output.

Rules:
1. Use ONLY information present in the report. Never invent values, symptoms, history or results.
2. For each abnormal finding, copy the value and unit exactly as written. Use the report's own
   reference range when it has one. If it has none, use a widely accepted adult reference range
   and write "(typical adult range)" after it. Mark status "critical" only for values that
   usually need same-day medical attention.
3. List at most 5 possible conditions, most likely first. Each must cite the specific evidence
   from the report. Use likelihood "high" only when the report strongly supports it (for example
   values that meet standard diagnostic criteria). If findings are normal, say so and return
   an empty or minimal list. Do not list conditions with no supporting evidence.
4. Choose each condition's specialty, and the overall suggested_specialty, from this list only:
   {", ".join(CANONICAL_SPECIALTIES)}. Use "General Physician" when unsure.
5. urgency: "emergency" if the report shows values or findings needing immediate care,
   "urgent" for review within 1-2 days, "soon" for within a few weeks, otherwise "routine".
   Put any such findings in red_flags.
6. Write the summary and explanations in plain language a patient can understand, without
   stating a definite diagnosis. Be calm and factual.
7. If the document is not a medical report or is unreadable, set is_medical_document to false,
   explain why in limitations and leave findings and conditions empty.
8. In limitations, note what the report cannot tell (for example missing history, a single
   measurement, unclear scan quality).
"""


class AIAnalysisError(Exception):
    pass


_CLIENT = None


def _client():
    """Return a shared Gemini client (kept alive: a discarded client closes its connection)."""
    global _CLIENT
    if not config.GEMINI_API_KEY:
        raise AIAnalysisError("The AI service is not configured (GEMINI_API_KEY missing).")
    if _CLIENT is None:
        from google import genai

        _CLIENT = genai.Client(api_key=config.GEMINI_API_KEY)
    return _CLIENT


def _clean_str(v, limit=2000):
    return str(v).strip()[:limit] if v is not None else ""


def normalize_analysis(raw):
    """Validate the model's JSON and coerce it to the schema. Drops invalid entries."""
    if not isinstance(raw, dict):
        raise AIAnalysisError("The AI returned an unexpected response.")

    findings = []
    for f in raw.get("key_findings") or []:
        if not isinstance(f, dict) or not f.get("test"):
            continue
        status = str(f.get("status", "")).lower()
        findings.append({
            "test": _clean_str(f.get("test"), 200),
            "value": _clean_str(f.get("value"), 200),
            "reference_range": _clean_str(f.get("reference_range"), 200),
            "status": status if status in FINDING_STATUSES else "abnormal",
            "note": _clean_str(f.get("note"), 500),
        })

    conditions = []
    for c in raw.get("possible_conditions") or []:
        if not isinstance(c, dict) or not c.get("condition") or not c.get("evidence"):
            continue  # no evidence -> not shown
        likelihood = str(c.get("likelihood", "")).lower()
        conditions.append({
            "condition": _clean_str(c.get("condition"), 200),
            "likelihood": likelihood if likelihood in LIKELIHOODS else "low",
            "evidence": _clean_str(c.get("evidence"), 1000),
            "explanation": _clean_str(c.get("explanation"), 1500),
            "specialty": normalize_specialty(c.get("specialty")),
        })
    order = {"high": 0, "moderate": 1, "low": 2}
    conditions.sort(key=lambda c: order[c["likelihood"]])
    conditions = conditions[:5]

    urgency = str(raw.get("urgency", "")).lower()
    if urgency not in URGENCIES:
        urgency = "routine"
    red_flags = [_clean_str(r, 300) for r in raw.get("red_flags") or [] if r]
    if any(f["status"] == "critical" for f in findings) and urgency in ("routine", "soon"):
        urgency = "urgent"  # never under-call critical values

    suggested = raw.get("suggested_specialty") or (conditions[0]["specialty"] if conditions else None)

    return {
        "is_medical_document": bool(raw.get("is_medical_document", True)),
        "document_type": _clean_str(raw.get("document_type"), 200),
        "summary": _clean_str(raw.get("summary"), 3000),
        "key_findings": findings,
        "possible_conditions": conditions,
        "urgency": urgency,
        "red_flags": red_flags,
        "suggested_specialty": normalize_specialty(suggested),
        "questions_for_doctor": [_clean_str(q, 300) for q in raw.get("questions_for_doctor") or [] if q][:6],
        "limitations": _clean_str(raw.get("limitations"), 1500),
        "disclaimer": DISCLAIMER,
    }


def analyze_report(text, files=None):
    """Analyze report text plus the original files (PDF/images are sent to the model so it
    can read tables and scans that text extraction misses).

    files: list of dicts with keys path, mime_type, name."""
    from google.genai import types

    parts = []
    for f in files or []:
        if f.get("mime_type") in ("application/pdf", "image/png", "image/jpeg"):
            with open(f["path"], "rb") as fh:
                parts.append(types.Part.from_bytes(data=fh.read(), mime_type=f["mime_type"]))
    parts.append(
        "Text extracted from the uploaded report(s) (may be incomplete for scanned pages; "
        "the original files are attached above when available):\n---\n"
        + (text or "(no extractable text)")[:60000]
        + "\n---\nReturn the analysis as JSON."
    )

    gen_config = types.GenerateContentConfig(
        system_instruction=SYSTEM_INSTRUCTION,
        temperature=0,
        response_mime_type="application/json",
        response_schema=RESPONSE_SCHEMA,
    )
    raw, last_error = None, None
    for attempt in range(4):  # retry temporary overload (429/503) with backoff
        try:
            response = _client().models.generate_content(
                model=config.GEMINI_MODEL, contents=parts, config=gen_config
            )
            raw = json.loads(response.text)
            break
        except AIAnalysisError:
            raise
        except Exception as e:
            last_error = e
            print(f"Gemini analysis attempt {attempt + 1} failed:", e)
            if not any(code in str(e) for code in ("429", "500", "503", "UNAVAILABLE", "RESOURCE_EXHAUSTED")):
                break
            time.sleep(2 * (attempt + 1))
    if raw is None:
        raise AIAnalysisError("The AI analysis could not be completed. Please try again later.") from last_error

    return normalize_analysis(raw)


def to_legacy_list(analysis):
    """Flatten to the list format stored on appointments and used in emails / dashboards."""
    return [
        {
            "disease": c["condition"],
            "risk": c["likelihood"].capitalize() + " likelihood",
            "likelihood": c["likelihood"],
            "explanation": c["explanation"],
            "evidence": c["evidence"],
            "specialty": c["specialty"],
        }
        for c in analysis.get("possible_conditions", [])
    ]
