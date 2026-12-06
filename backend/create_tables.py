"""Create all tables and add columns introduced after the first release.

Run once after pulling this version:  python create_tables.py
Safe to run repeatedly."""
from sqlalchemy import inspect, text

from app import create_app
from core.database import db

app = create_app()

with app.app_context():
    db.create_all()
    insp = inspect(db.engine)
    dialect = db.engine.dialect.name

    def add_column(table, column, ddl):
        cols = {c["name"] for c in insp.get_columns(table)}
        if column not in cols:
            db.session.execute(text(f"ALTER TABLE {table} ADD COLUMN {column} {ddl}"))
            print(f"Added {table}.{column}")

    add_column("slots", "date", "VARCHAR(10)")
    for col in ("symptoms", "clinical_findings", "recommended_tests", "lifestyle_advice"):
        add_column("reports", col, "TEXT")
    add_column("reports", "follow_up_days", "VARCHAR(20)")
    add_column("reports", "pdf_path", "VARCHAR(1024)")
    add_column("appointments", "final_report_path", "TEXT")
    add_column("appointments", "video_channel", "VARCHAR(255)")
    if dialect == "postgresql":
        db.session.execute(text("ALTER TABLE user_reports ALTER COLUMN file_path TYPE TEXT"))
    db.session.commit()
    print("Database is up to date.")
