"""Canonical medical specialties used by the AI and by doctor matching.

The AI must pick one of CANONICAL_SPECIALTIES. Each maps to the speciality strings that
appear in the doctor data (data/doctor_list.csv), so the recommendation always resolves to
real doctors when the platform has them.
"""

SPECIALTY_ALIASES = {
    "General Physician": ["General Physician", "Physician", "Preventive Medicine Specialist"],
    "Cardiologist": ["Cardiologist", "Cardiology"],
    "Dermatologist": ["Dermatologist", "Cosmetic Surgeon"],
    "Neurologist": ["Neurologist"],
    "Gynecologist": ["Gynecologist", "Reproductive Endocrinologist"],
    "Pediatrician": ["Pediatrician", "Developmental Pediatrician"],
    "Ophthalmologist": ["Ophthalmologist"],
    "Gastroenterologist": ["Gastroenterologist"],
    "Urologist": ["Urologist"],
    "Orthopedic Specialist": ["Orthopedic Surgeon", "Orthopedist", "Sports Medicine Physician"],
    "Endocrinologist": ["Endocrinologist", "Diabetologist"],
    "ENT Specialist": ["ENT Specialist"],
    "Pulmonologist": ["Pulmonologist", "Sleep Specialist"],
    "Psychiatrist": ["Psychiatrist", "Clinical Psychologist"],
    "Oncologist": ["Oncologist"],
    "Hematologist": ["Hematologist"],
    "Nephrologist": ["Nephrologist"],
    "Rheumatologist": ["Rheumatologist"],
    "Infectious Disease Specialist": ["Infectious Disease"],
    "Allergist / Immunologist": ["Allergist", "Clinical Immunologist"],
    "Geriatrician": ["Geriatrician"],
    "Dentist": ["Dentist"],
    "Emergency Medicine": ["Emergency Medicine"],
}

CANONICAL_SPECIALTIES = list(SPECIALTY_ALIASES.keys())
FALLBACK_SPECIALTY = "General Physician"


def normalize_specialty(name):
    """Map any specialty text to a canonical specialty (or the fallback)."""
    if not name:
        return FALLBACK_SPECIALTY
    low = name.strip().lower()
    for canonical, aliases in SPECIALTY_ALIASES.items():
        if low == canonical.lower() or low in (a.lower() for a in aliases):
            return canonical
    for canonical, aliases in SPECIALTY_ALIASES.items():
        if any(a.lower() in low or low in a.lower() for a in [canonical, *aliases]):
            return canonical
    return FALLBACK_SPECIALTY


def db_specialities_for(canonical):
    return SPECIALTY_ALIASES.get(canonical, [canonical])
