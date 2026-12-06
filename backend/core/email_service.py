import os
import smtplib
from email.mime.application import MIMEApplication
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

from core import config

SMTP_SERVER = "smtp.gmail.com"
SMTP_PORT = 587


def send_email(to, subject, body, attachments=None):
    """Send a plain-text email. attachments: list of (path, filename). Failures are logged and
    never break the request that triggered them. Returns True on success."""
    if not config.MAIL_USERNAME or not config.MAIL_PASSWORD:
        print(f"Email not sent to {to} (MAIL_USERNAME / MAIL_PASSWORD not set): {subject}")
        return False
    if not to:
        return False
    try:
        msg = MIMEMultipart()
        msg["From"] = config.MAIL_USERNAME
        msg["To"] = to
        msg["Subject"] = subject
        msg.attach(MIMEText(body, "plain", "utf-8"))

        for path, filename in attachments or []:
            if not path or not os.path.exists(path):
                continue
            with open(path, "rb") as f:
                part = MIMEApplication(f.read(), Name=filename)
            part.add_header("Content-Disposition", "attachment", filename=filename)
            msg.attach(part)

        with smtplib.SMTP(SMTP_SERVER, SMTP_PORT, timeout=20) as server:
            server.starttls()
            server.login(config.MAIL_USERNAME, config.MAIL_PASSWORD)
            server.sendmail(config.MAIL_USERNAME, [to], msg.as_string())
        return True
    except Exception as e:
        print("Email sending failed:", e)
        return False
