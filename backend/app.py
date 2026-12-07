from flask import Flask, jsonify
from flask_cors import CORS

from core import config
from core.database import db


def create_app(test_config=None):
    app = Flask(__name__)
    app.config["SQLALCHEMY_DATABASE_URI"] = config.DATABASE_URL
    app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
    app.config["SQLALCHEMY_ENGINE_OPTIONS"] = {"pool_pre_ping": True}
    app.config["MAX_CONTENT_LENGTH"] = config.MAX_UPLOAD_MB * 1024 * 1024
    if test_config:
        app.config.update(test_config)

    CORS(app, resources={r"/api/*": {"origins": config.FRONTEND_ORIGINS}})
    db.init_app(app)

    from routes.agora_routes import agora_bp
    from routes.appointments import appointments_bp
    from routes.auth import auth_bp
    from routes.doctor_dashboard import doctor_dashboard_bp
    from routes.doctors import doctors_bp
    from routes.final_report import final_report_bp
    from routes.second_opinion import second_opinion_bp

    app.register_blueprint(auth_bp, url_prefix="/api/auth")
    for bp in (second_opinion_bp, doctors_bp, doctor_dashboard_bp, appointments_bp,
               final_report_bp, agora_bp):
        app.register_blueprint(bp, url_prefix="/api")

    @app.route("/")
    def home():
        return "Next Opinion API is running"

    @app.errorhandler(413)
    def too_large(_):
        return jsonify({"error": f"Files are too large. The limit is {config.MAX_UPLOAD_MB} MB in total."}), 413

    with app.app_context():
        import core.models  # noqa: F401  (register models)
        db.create_all()

    return app


app = create_app() if __name__ == "__main__" else None

if __name__ == "__main__":
    app.run(debug=True)
