# NextOpinion – AI-Powered Second Medical Opinion Platform

NextOpinion is a full-stack healthcare platform designed to help patients obtain **accurate second medical opinions** through AI-powered report analysis and real-time video consultations with certified doctors.

This system integrates:
- AI-based health report summarization  
- Automated disease risk analysis  
- Doctor appointment booking  
- Secure video consultations  
- Final medical report generation (PDF)  

The goal is to **simplify remote healthcare** and ensure patients receive trustworthy insights before proceeding with treatments.

---

## 🚀 Features

### 👤 **Patient Module**
- Upload medical reports (PDF/JPG/PNG)
- AI analysis of symptoms + risk estimation
- Automatic doctor recommendations
- Book appointment with specialists
- Join real-time video consultations
- Download final doctor-certified PDF report

### 👨‍⚕️ **Doctor Module**
- Manage availability slots
- View patient history and uploaded reports
- Access AI-generated health insights
- Conduct live video consultations
- Submit final medical opinion report (PDF auto-generated)

### 📞 **Video Consultation**
- Built using AGORA WebRTC SDK  
- Live audio + video + screen rendering  
- Auto-redirect to doctor final-report page after call  

### 🤖 **AI Analysis Engine**
- Extracts text from reports  
- Identifies potential diseases  
- Produces explanations, risk scores, and suggestions  

### 📄 **Report Generation**
- Final PDF includes:
  - Summary of consultation  
  - Final diagnosis  
  - Recommended tests  
  - Lifestyle advice  
  - Prescription  

---

## 🛠️ Tech Stack

### **Frontend**
- React.js (Vite)
- Tailwind CSS
- React Router DOM
- Axios
- Agora WebRTC SDK

### **Backend**
- Python Flask (REST API)
- SQLAlchemy ORM
- FPDF2 (PDF generation)
- smtplib (Email service)
- Google Gemini (google-genai SDK)
- PostgreSQL (pgAdmin)

### **Database**
- PostgreSQL – structured relational DB  
- Tables:
  - users  
  - doctors  
  - slots  
  - appointments  
  - reports  
  - user_reports  
  - ai_analyses  
  - notifications  

---


## ⚙️ Installation Guide

### Prerequisites
- Python 3.10+ and Node.js 20+
- PostgreSQL (SQLite is used automatically if `DATABASE_URL` is not set, which is fine for local testing)
- A Google Gemini API key ([get one here](https://aistudio.google.com/apikey))
- Optional: an Agora project (video calls), a Gmail App Password (emails), and the Tesseract binary (extra OCR for images)

### 1️⃣ Clone the repository
```sh
git clone https://github.com/SameekshaMenda/Next-Opinion.git
cd Next-Opinion
```

## 🔧 Backend setup (Flask)

```sh
cd backend
python -m venv venv
venv\Scripts\activate        # Windows
source venv/bin/activate     # macOS / Linux
pip install -r requirements.txt
cp .env.example .env         # then fill in the values
```

`backend/.env` (see `.env.example`):
```sh
DATABASE_URL=postgresql://username:password@localhost:5432/nextopinion
SECRET_KEY=a-long-random-string
GEMINI_API_KEY=your_gemini_key
GEMINI_MODEL=gemini-3.8-flash
MAIL_USERNAME=your_email@gmail.com
MAIL_PASSWORD=your_gmail_app_password
AGORA_APP_ID=xxxx
AGORA_APP_CERTIFICATE=xxxx
FRONTEND_URL=http://localhost:5173
DOCTOR_DEFAULT_PASSWORD=choose-a-password
```

Create / upgrade the tables and import the doctors (each doctor logs in with the email in
`data/doctor_list.csv` and `DOCTOR_DEFAULT_PASSWORD`):
```sh
python create_tables.py
python import_doctors.py
python app.py                # http://localhost:5000
```

Run the backend tests:
```sh
python -m pytest tests
```

## 🎨 Frontend setup (React)
```sh
cd nextopinion
npm install
cp .env.example .env         # VITE_API_URL=http://localhost:5000/api
npm run dev                  # http://localhost:5173
```

---

## 🩺 How the AI analysis works (and its limits)

- Text is extracted from PDFs/TXT (and images via Tesseract if installed). The original PDF/image is also sent to Gemini so it can read tables and scans.
- Gemini returns **structured JSON** (fixed schema, temperature 0): key findings with values and reference ranges, up to 5 possible conditions **each with the evidence quoted from the report**, an urgency level (routine / soon / urgent / emergency), red flags, the specialist to see, and the analysis's limitations.
- The backend validates the output: conditions without evidence are dropped, specialties are mapped to a fixed list, and critical values can never be labelled "routine".
- Doctors are recommended only from doctors registered on the platform, filtered by the required specialty and ranked by keyword match, rating and experience. If no doctor of that specialty exists, General Physicians are shown and the patient is told why.
- If the AI is unavailable, the API returns an error. It never returns a made-up result.
- Every analysis shows a disclaimer: it is **not a diagnosis**, and the final opinion comes from the doctor's consultation report.

---
# 📡 API Reference

All endpoints are under `/api`. Endpoints marked 🔒 need `Authorization: Bearer <token>` from login.

## 🔐 Auth
| Method | Path | Description |
|---|---|---|
| POST | `/auth/register` | Register a patient (`name`, `email`, `password` ≥ 8 chars) |
| POST | `/auth/login` | Returns the user, `doctor_id` (for doctors) and a JWT `token` |
| GET 🔒 | `/auth/me` | Current user |

## 🧠 Reports & AI analysis (patient)
| Method | Path | Description |
|---|---|---|
| POST 🔒 | `/second_opinion` | Upload `files[]` (PDF/JPG/PNG/TXT, ≤ 15 MB). Returns `report_id`, `analysis`, recommended doctors |
| GET 🔒 | `/user_reports` | My uploads with their analyses |
| GET 🔒 | `/user_reports/:id` | One upload |

## 👨‍⚕️ Doctors & slots
| Method | Path | Description |
|---|---|---|
| GET | `/doctors?speciality=&location=&q=` | Search doctors |
| GET | `/doctors/specialities` | Specialty list |
| GET | `/doctors/:id` | Doctor profile |
| GET | `/doctor/:id/slots` | Upcoming free slots (`?all=1` 🔒 for the doctor's own full list) |
| POST 🔒 | `/doctor/:id/slots` | Add a slot `{date: "YYYY-MM-DD", start: "HH:MM", end: "HH:MM"}` (no past or overlapping slots) |
| DELETE 🔒 | `/doctor/:id/slots/:slotId` | Remove an unbooked slot |
| GET 🔒 | `/doctor/:id/appointments` | The doctor's appointments with AI analysis and file list |

## 📅 Appointments
| Method | Path | Description |
|---|---|---|
| POST 🔒 | `/appointment/request` | Book `{doctor_id, slot_id, user_report_id?, disease?}`. Emails both sides with the call link |
| GET 🔒 | `/patient/:id/appointments` | Patient's appointments |
| GET 🔒 | `/appointments/:id` | One appointment (patient or doctor of it) |
| GET 🔒 | `/appointments/:id/files/:index` | Download an uploaded report |
| POST 🔒 | `/appointment/:id/cancel` | Cancel (patient) or decline (doctor); frees the slot |
| POST 🔒 | `/appointment/:id/reschedule` | Move to `{new_slot_id}` |
| GET 🔒 | `/notifications` / POST `/notifications/read` | In-app notifications |

## 📞 Video call
| Method | Path | Description |
|---|---|---|
| POST 🔒 | `/generate_token` | `{channel_name}` → Agora token, uid and app id (only for that appointment's patient and doctor) |

## 📝 Final consultation report
| Method | Path | Description |
|---|---|---|
| POST 🔒 | `/appointments/:id/final_report_full` | Doctor saves/updates the report (`consultation_summary` and `diagnosis` required; also `symptoms_reported`, `clinical_findings`, `recommended_tests`, `medications`, `lifestyle_advice`, `follow_up_days`). Generates the PDF and emails it to the patient |
| GET 🔒 | `/appointments/:id/final_report` | Report fields |
| GET 🔒 | `/appointments/:id/final_report/pdf` | Download the PDF |
| GET 🔒 | `/patient/reports` | All of the patient's consultation reports |
