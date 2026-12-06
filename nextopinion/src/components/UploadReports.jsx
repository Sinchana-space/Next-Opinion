import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import API, { errorMessage } from "../api";
import AnalysisView from "./AnalysisView";

const MAX_MB = 15;

export default function UploadReports() {
  const [files, setFiles] = useState([]);
  const [result, setResult] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem("second_opinion_result") || "null");
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!files.length) return setError("Please choose at least one report.");
    const totalMb = files.reduce((s, f) => s + f.size, 0) / 1024 / 1024;
    if (totalMb > MAX_MB) return setError(`Files are too large (${totalMb.toFixed(1)} MB). The limit is ${MAX_MB} MB.`);

    const formData = new FormData();
    files.forEach((file) => formData.append("files[]", file));

    setLoading(true);
    try {
      const res = await API.post("/second_opinion", formData);
      const store = {
        report_id: res.data.report_id,
        analysis: res.data.analysis,
        ai_result: res.data.ai_result,
        filenames: res.data.filenames,
      };
      sessionStorage.setItem("second_opinion_result", JSON.stringify(store));
      setResult(store);
    } catch (err) {
      setError(errorMessage(err, "Error analyzing the report."));
    } finally {
      setLoading(false);
    }
  };

  const doctorsFor = (c) => (
    <div className="bg-gray-700/30 p-3 rounded-lg border border-gray-600">
      <div className="text-sm font-medium text-blue-300 mb-2">
        Recommended {c.matched_specialty || c.specialty}s
      </div>
      {c.matched_specialty && c.matched_specialty !== c.specialty && (
        <p className="text-xs text-yellow-300 mb-2">
          No {c.specialty} is on NextOpinion yet. Showing {c.matched_specialty}s who can review and refer you.
        </p>
      )}
      <div className="space-y-2">
        {(c.recommended_doctors || []).length === 0 && (
          <p className="text-xs text-gray-400">No doctors available for this specialty yet.</p>
        )}
        {(c.recommended_doctors || []).map((doc) => (
          <div key={doc.id} className="flex items-center justify-between bg-gray-800 p-2 rounded-md">
            <div>
              <div className="font-bold text-sm text-white">{doc.name}</div>
              <div className="text-xs text-gray-400">{doc.speciality} • {doc.location} • ⭐ {doc.rating}</div>
            </div>
            <button
              className="bg-purple-600 hover:bg-purple-500 text-white text-xs px-3 py-1 rounded-full"
              onClick={() => navigate(`/doctor/${doc.id}`)}
            >
              Book
            </button>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="bg-gray-800 p-8 rounded-xl shadow-2xl mb-8 max-w-6xl mx-auto border border-blue-500/30">
      <h2 className="text-3xl font-bold mb-2 text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-400">
        Upload Medical Report(s)
      </h2>
      <p className="text-sm text-gray-400 mb-6">
        Lab results, scan reports or prescriptions as PDF, JPG, PNG or TXT (up to {MAX_MB} MB in total).
        Upload all pages of the same report together.
      </p>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center gap-4">
          <input
            type="file"
            multiple
            accept=".pdf,.jpg,.jpeg,.png,.txt"
            onChange={(e) => setFiles(Array.from(e.target.files))}
            className="flex-1 text-white text-sm bg-gray-700/50 border border-gray-600 rounded-lg p-3
                       file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm
                       file:font-semibold file:bg-blue-600 file:text-white hover:file:bg-blue-700"
          />
          <button
            type="submit"
            disabled={loading}
            className="bg-gradient-to-r from-blue-500 to-purple-600 text-white px-6 py-3 rounded-full font-semibold shadow-lg disabled:opacity-60"
          >
            {loading ? "Analyzing… this can take a minute" : "Upload & Analyze"}
          </button>
        </div>
        {error && <p className="text-red-400 text-sm">{error}</p>}
      </form>

      {result?.analysis && (
        <div className="mt-10 pt-6 border-t border-gray-700">
          <h3 className="text-xl font-semibold mb-1 text-blue-300">AI analysis</h3>
          <p className="text-xs text-gray-400 mb-5">Files: {(result.filenames || []).join(", ")}</p>
          <AnalysisView analysis={result.analysis} renderDoctors={doctorsFor} />
        </div>
      )}
    </div>
  );
}
