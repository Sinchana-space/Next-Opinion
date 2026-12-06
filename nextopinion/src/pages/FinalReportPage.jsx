import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import API, { downloadFile, errorMessage, formatSlot } from "../api";
import AnalysisView from "../components/AnalysisView";

const FIELDS = [
  ["consultation_summary", "Summary of discussion *", 90],
  ["symptoms_reported", "Symptoms reported", 60],
  ["clinical_findings", "Clinical findings", 60],
  ["diagnosis", "Final diagnosis / impression *", 70],
  ["recommended_tests", "Recommended tests", 60],
  ["medications", "Medications / treatment plan", 70],
  ["lifestyle_advice", "Lifestyle advice", 60],
];

const EMPTY = Object.fromEntries([...FIELDS.map(([k]) => [k, ""]), ["follow_up_days", ""]]);

export default function FinalReportPage() {
  const { appointmentId } = useParams();
  const navigate = useNavigate();

  const [appointment, setAppointment] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [showAI, setShowAI] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const [a, r] = await Promise.all([
          API.get(`/appointments/${appointmentId}`),
          API.get(`/appointments/${appointmentId}/final_report`),
        ]);
        setAppointment(a.data.appointment);
        if (r.data.report) setForm((f) => ({ ...f, ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, r.data.report[k] || ""])) }));
      } catch (err) {
        setError(errorMessage(err, "Could not load this appointment."));
      }
    };
    load();
  }, [appointmentId]);

  const onChange = (e) => setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const submit = async () => {
    setError("");
    if (!form.consultation_summary.trim() || !form.diagnosis.trim()) {
      return setError("Summary and diagnosis are required.");
    }
    if (form.follow_up_days && !/^\d+$/.test(form.follow_up_days)) {
      return setError("Follow-up must be a whole number of days.");
    }
    setLoading(true);
    try {
      await API.post(`/appointments/${appointmentId}/final_report_full`, form);
      setSaved(true);
    } catch (err) {
      setError(errorMessage(err, "Failed to save the report."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 p-6 text-white">
      <div className="max-w-3xl mx-auto bg-gray-800 rounded-xl p-6 border border-gray-700 shadow-lg">
        <button onClick={() => navigate("/doctor")} className="text-sm text-gray-400 hover:text-white">← Dashboard</button>
        <h1 className="text-2xl font-bold mt-2 text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-400">
          Final Consultation Report
        </h1>
        {appointment && (
          <p className="text-sm text-gray-400 mt-2">
            {appointment.patient_name} · {appointment.disease} · {formatSlot(appointment.slot_date, appointment.slot_start, appointment.slot_end)}
          </p>
        )}

        {appointment?.analysis && (
          <div className="mt-4">
            <button onClick={() => setShowAI(!showAI)} className="text-sm text-indigo-300 underline">
              {showAI ? "Hide" : "Show"} the AI pre-analysis of the patient's report
            </button>
            {showAI && (
              <div className="mt-3 p-4 bg-gray-900 rounded-lg border border-gray-700">
                <AnalysisView analysis={appointment.analysis} compact />
              </div>
            )}
          </div>
        )}

        {saved ? (
          <div className="mt-8 space-y-4">
            <p className="text-green-400 font-semibold">Report saved. The patient has been notified and emailed the PDF.</p>
            <div className="flex gap-3">
              <button
                onClick={() => downloadFile(`/appointments/${appointmentId}/final_report/pdf`, `report_${appointmentId}.pdf`).catch((e) => setError(errorMessage(e)))}
                className="px-5 py-2 rounded-full bg-purple-600"
              >
                Download PDF
              </button>
              <button onClick={() => setSaved(false)} className="px-5 py-2 rounded-full bg-gray-700">Edit again</button>
              <button onClick={() => navigate("/doctor")} className="px-5 py-2 rounded-full bg-gray-700">Back to dashboard</button>
            </div>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {FIELDS.map(([name, label, h]) => (
              <label key={name} className="block text-sm text-gray-300">
                {label}
                <textarea
                  name={name}
                  value={form[name]}
                  onChange={onChange}
                  style={{ minHeight: h }}
                  className="mt-1 w-full p-3 rounded-lg bg-gray-900 border border-gray-700 text-gray-100"
                />
              </label>
            ))}
            <label className="block text-sm text-gray-300">
              Follow-up after (days)
              <input
                name="follow_up_days"
                value={form.follow_up_days}
                onChange={onChange}
                inputMode="numeric"
                placeholder="e.g. 14"
                className="mt-1 w-full p-3 rounded-lg bg-gray-900 border border-gray-700 text-gray-100"
              />
            </label>
            {error && <p className="text-red-400 text-sm">{error}</p>}
            <button
              onClick={submit}
              disabled={loading}
              className="px-6 py-2 rounded-full font-semibold bg-gradient-to-r from-purple-600 to-blue-500 disabled:opacity-60"
            >
              {loading ? "Saving…" : "Submit report & generate PDF"}
            </button>
          </div>
        )}
        {!appointment && error && <p className="text-red-400 mt-4">{error}</p>}
      </div>
    </div>
  );
}
