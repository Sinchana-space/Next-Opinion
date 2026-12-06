"""Save uploaded reports safely and extract their text."""
import os
import uuid

from werkzeug.utils import secure_filename

from core import config

MIME_TYPES = {
    "pdf": "application/pdf",
    "png": "image/png",
    "jpg": "image/jpeg",
    "jpeg": "image/jpeg",
    "txt": "text/plain",
}


def file_extension(filename):
    return filename.rsplit(".", 1)[-1].lower() if "." in filename else ""


def allowed_file(filename):
    return file_extension(filename) in config.ALLOWED_EXTENSIONS


def _ocr_image(path):
    """OCR is optional: it needs the Tesseract binary. Gemini also reads the image directly."""
    try:
        import pytesseract
        from PIL import Image

        with Image.open(path) as img:
            return pytesseract.image_to_string(img)
    except Exception as e:  # Tesseract missing or unreadable image
        print(f"OCR skipped for {os.path.basename(path)}: {e}")
        return ""


def save_and_extract(file):
    """Store an uploaded file under UPLOAD_DIR with a unique name and extract its text.

    Returns dict(name, path, text, mime_type)."""
    original = secure_filename(file.filename or "") or "report"
    ext = file_extension(original)
    stored_name = f"{uuid.uuid4().hex}_{original}"
    path = os.path.join(config.UPLOAD_DIR, stored_name)
    file.save(path)

    text = ""
    try:
        if ext == "pdf":
            import pymupdf

            with pymupdf.open(path) as doc:
                text = "\n".join(page.get_text("text") for page in doc)
        elif ext in ("png", "jpg", "jpeg"):
            text = _ocr_image(path)
        elif ext == "txt":
            with open(path, "r", encoding="utf-8", errors="replace") as f:
                text = f.read()
    except Exception as e:
        print(f"Text extraction failed for {original}: {e}")

    return {"name": original, "path": path, "text": text.strip(), "mime_type": MIME_TYPES.get(ext)}
