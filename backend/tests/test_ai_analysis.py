from core.ai_analysis import normalize_analysis, to_legacy_list
from core.specialties import normalize_specialty


def test_normalize_drops_conditions_without_evidence_and_sorts():
    raw = {
        "is_medical_document": True,
        "summary": "LDL is high.",
        "key_findings": [{"test": "LDL", "value": "190 mg/dL", "status": "HIGH"},
                         {"value": "no test name"}],
        "possible_conditions": [
            {"condition": "Guess", "likelihood": "high", "evidence": "", "explanation": "", "specialty": "X"},
            {"condition": "Low thing", "likelihood": "low", "evidence": "x", "explanation": "", "specialty": "Cardiology"},
            {"condition": "Hyperlipidemia", "likelihood": "high", "evidence": "LDL 190", "explanation": "e",
             "specialty": "Cardiologist"},
        ],
        "urgency": "weird",
        "red_flags": [],
        "suggested_specialty": "cardiology",
        "limitations": "single test",
    }
    a = normalize_analysis(raw)
    assert [c["condition"] for c in a["possible_conditions"]] == ["Hyperlipidemia", "Low thing"]
    assert a["possible_conditions"][1]["specialty"] == "Cardiologist"
    assert len(a["key_findings"]) == 1 and a["key_findings"][0]["status"] == "high"
    assert a["urgency"] == "routine"
    assert a["suggested_specialty"] == "Cardiologist"
    assert "not a diagnosis" in a["disclaimer"]
    assert to_legacy_list(a)[0]["risk"] == "High likelihood"


def test_critical_finding_raises_urgency():
    a = normalize_analysis({"key_findings": [{"test": "K", "value": "7.1", "status": "critical"}],
                            "possible_conditions": [], "urgency": "routine"})
    assert a["urgency"] == "urgent"


def test_specialty_aliases():
    assert normalize_specialty("Orthopedist") == "Orthopedic Specialist"
    assert normalize_specialty("Diabetologist") == "Endocrinologist"
    assert normalize_specialty("nonsense") == "General Physician"
    assert normalize_specialty(None) == "General Physician"
