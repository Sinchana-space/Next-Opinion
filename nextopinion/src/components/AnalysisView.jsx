import React from "react";

const URGENCY = {
  routine: { label: "Routine", cls: "bg-green-600/20 text-green-300 border-green-600", text: "No urgent findings. Discuss at a routine visit." },
  soon: { label: "See a doctor soon", cls: "bg-yellow-600/20 text-yellow-300 border-yellow-600", text: "Book a consultation within the next few weeks." },
  urgent: { label: "Urgent", cls: "bg-orange-600/20 text-orange-300 border-orange-500", text: "Please see a doctor within 1–2 days." },
  emergency: { label: "Emergency", cls: "bg-red-600/30 text-red-300 border-red-500", text: "Some findings may need immediate care. Contact emergency services or go to the nearest emergency department now." },
};

const STATUS = {
  normal: "text-green-400",
  high: "text-orange-300",
  low: "text-sky-300",
  abnormal: "text-yellow-300",
  critical: "text-red-400 font-bold",
};

const LIKELIHOOD = {
  high: "bg-red-600/20 text-red-300",
  moderate: "bg-yellow-600/20 text-yellow-300",
  low: "bg-gray-600/30 text-gray-300",
};

/** Renders a structured AI analysis. `renderDoctors(condition)` lets callers add booking UI. */
export default function AnalysisView({ analysis, renderDoctors, compact = false }) {
  if (!analysis) return null;
  const u = URGENCY[analysis.urgency] || URGENCY.routine;

  if (analysis.is_medical_document === false) {
    return (
      <div className="p-5 rounded-xl border border-yellow-600 bg-yellow-600/10 text-yellow-200">
        <p className="font-semibold">This doesn't look like a readable medical report.</p>
        <p className="text-sm mt-2">{analysis.limitations}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 text-left">
      <div className={`p-4 rounded-xl border ${u.cls}`}>
        <p className="font-bold uppercase text-xs tracking-wider">AI urgency estimate: {u.label}</p>
        <p className="text-sm mt-1">{u.text}</p>
        {analysis.red_flags?.length > 0 && (
          <ul className="list-disc ml-5 mt-2 text-sm">
            {analysis.red_flags.map((r, i) => <li key={i}>{r}</li>)}
          </ul>
        )}
      </div>

      {analysis.summary && (
        <div>
          <h4 className="text-sm font-semibold text-blue-300 uppercase tracking-wide mb-1">
            Summary{analysis.document_type ? ` · ${analysis.document_type}` : ""}
          </h4>
          <p className="text-gray-200">{analysis.summary}</p>
        </div>
      )}

      {analysis.key_findings?.length > 0 && (
        <div className="overflow-x-auto">
          <h4 className="text-sm font-semibold text-blue-300 uppercase tracking-wide mb-2">Key findings</h4>
          <table className="min-w-full text-sm">
            <thead className="text-gray-400 text-xs uppercase">
              <tr>
                <th className="text-left py-1 pr-4">Test</th>
                <th className="text-left py-1 pr-4">Result</th>
                <th className="text-left py-1 pr-4">Reference</th>
                <th className="text-left py-1">Status</th>
              </tr>
            </thead>
            <tbody>
              {analysis.key_findings.map((f, i) => (
                <tr key={i} className="border-t border-gray-700 align-top">
                  <td className="py-2 pr-4 text-white">{f.test}</td>
                  <td className="py-2 pr-4">{f.value}</td>
                  <td className="py-2 pr-4 text-gray-400">{f.reference_range || "—"}</td>
                  <td className={`py-2 capitalize ${STATUS[f.status] || ""}`}>
                    {f.status}
                    {f.note && <div className="text-xs text-gray-400 normal-case">{f.note}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div>
        <h4 className="text-sm font-semibold text-blue-300 uppercase tracking-wide mb-2">Possible conditions to discuss</h4>
        {analysis.possible_conditions?.length ? (
          <div className="space-y-4">
            {analysis.possible_conditions.map((c, i) => (
              <div key={i} className="border border-gray-700 rounded-xl p-4 bg-gray-900/50">
                <div className={`flex ${compact ? "flex-col" : "flex-col lg:flex-row"} gap-4`}>
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="text-lg font-bold text-white">{c.condition}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full capitalize ${LIKELIHOOD[c.likelihood] || ""}`}>
                        {c.likelihood} likelihood
                      </span>
                    </div>
                    <p className="text-sm text-gray-300">{c.explanation}</p>
                    <p className="text-xs text-gray-400"><b>Evidence in report:</b> {c.evidence}</p>
                    <p className="text-xs text-purple-300">Specialist: {c.specialty}</p>
                  </div>
                  {renderDoctors && <div className="lg:w-80">{renderDoctors(c)}</div>}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-gray-400 text-sm">The AI did not find evidence for a specific condition in this report.</p>
        )}
      </div>

      {analysis.questions_for_doctor?.length > 0 && !compact && (
        <div>
          <h4 className="text-sm font-semibold text-blue-300 uppercase tracking-wide mb-1">Questions to ask your doctor</h4>
          <ul className="list-disc ml-5 text-sm text-gray-300">
            {analysis.questions_for_doctor.map((q, i) => <li key={i}>{q}</li>)}
          </ul>
        </div>
      )}

      {analysis.limitations && (
        <p className="text-xs text-gray-400"><b>Limitations:</b> {analysis.limitations}</p>
      )}
      <p className="text-xs text-gray-400 border-t border-gray-700 pt-3">{analysis.disclaimer}</p>
    </div>
  );
}
