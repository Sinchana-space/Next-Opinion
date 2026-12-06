"""Loads the doctor CSV once. It supplies keywords / treated diseases used for matching,
joined to database doctors by email."""
import pandas as pd

from core import config

doctor_data = pd.read_csv(config.DOCTOR_CSV)
doctor_data.columns = [c.strip().lower() for c in doctor_data.columns]

KEYWORDS_BY_EMAIL = {}
for _, row in doctor_data.iterrows():
    email = str(row.get("email", "")).strip().lower()
    if email:
        KEYWORDS_BY_EMAIL[email] = " ".join(
            str(row.get(c, "")) for c in ("keywords", "treated_diseases") if pd.notna(row.get(c))
        )
