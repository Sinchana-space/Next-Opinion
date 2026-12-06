import React, { useEffect, useState } from "react";
import API, { downloadFile, errorMessage } from "../api";
import AnalysisView from "./AnalysisView";

export default function PatientReports() {
  const [finals, setFinals] = useState([]);
  const [uploads, setUploads] = useState([]);
  const [open, setOpen] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    API.get("/patient/reports").then((r) => setFinals(r.data.reports || [])).catch((e) => setError(errorMessage(e)));
    API.get("/user_reports").then((r) => setUploads(r.data.reports || [])).catch(() => {});
  }, []);

  const selectForBooking = (rep) => {
    sessionStorage.setItem("second_opinion_result", JSON.stringify(rep));
    alert("This report will be shared when you book your next appointment.");
  };

  return (
    <div className="space-y-8 text-white">
      <section className="bg-gray-800 p-8 rounded-xl border border-blue-500/30">
        <h2 className="text-2xl font-bold mb-4">Doctor consultation reports</h2>
        {error && <p className="text-red-400">{error}</p>}
        {finals.length === 0 ? (
          <p className="text-gray-400 italic">No consultation reports yet. They appear here after your doctor submits them.</p>
        ) : (
          <div className="space-y-4">
            {finals.map((r) => (
              <div key={r.id} className="bg-gray-900 p-4 rounded-lg border border-gray-700">
                <p className="font-semibold">{r.doctor_name} <span className="text-gray-400 text-sm">· {r.doctor_speciality}</span></p>
                <p className="text-sm text-gray-400">{r.created_at ? new Date(r.created_at).toLocaleDateString() : ""} · {r.disease}</p>
                <p className="mt-2"><b>Diagnosis:</b> {r.diagnosis}</p>
                {r.recommended_tests && <p className="text-sm text-gray-300"><b>Tests:</b> {r.recommended_tests}</p>}
                {r.follow_up_days && <p className="text-sm text-gray-300"><b>Follow-up:</b> in {r.follow_up_days} days</p>}
                <button
                  onClick={() => downloadFile(`/appointments/${r.appointment_id}/final_report/pdf`, `NextOpinion_report_${r.appointment_id}.pdf`).catch((e) => setError(errorMessage(e)))}
                  className="mt-3 px-4 py-2 bg-purple-600 hover:bg-purple-500 rounded-lg text-sm"
                >
                  Download PDF
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="bg-gray-800 p-8 rounded-xl border border-blue-500/30">
        <h2 className="text-2xl font-bold mb-4">My uploaded reports & AI analyses</h2>
        {uploads.length === 0 ? (
          <p className="text-gray-400 italic">No uploads yet.</p>
        ) : (
          <div className="space-y-3">
            {uploads.map((u) => (
              <div key={u.report_id} className="bg-gray-900 p-4 rounded-lg border border-gray-700">
                <div className="flex justify-between items-center gap-4 flex-wrap">
                  <div>
                    <p className="font-semibold">{u.filenames.join(", ") || "Report"}</p>
                    <p className="text-xs text-gray-400">
                      {u.created_at ? new Date(u.created_at + "Z").toLocaleString() : ""}
                      {u.analysis ? ` · urgency: ${u.analysis.urgency}` : ""}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => setOpen(open === u.report_id ? null : u.report_id)} className="px-3 py-1 rounded-full bg-gray-700 text-sm">
                      {open === u.report_id ? "Hide" : "View analysis"}
                    </button>
                    <button onClick={() => selectForBooking(u)} className="px-3 py-1 rounded-full bg-blue-600 text-sm">Use for booking</button>
                  </div>
                </div>
                {open === u.report_id && <div className="mt-4"><AnalysisView analysis={u.analysis} /></div>}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
