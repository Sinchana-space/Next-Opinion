import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import API, { errorMessage } from "../api";

export default function DoctorList() {
  const navigate = useNavigate();
  const last = (() => {
    try {
      return JSON.parse(sessionStorage.getItem("second_opinion_result") || "null");
    } catch {
      return null;
    }
  })();
  const [specialities, setSpecialities] = useState([]);
  const [filters, setFilters] = useState({
    speciality: last?.analysis?.matched_specialty || last?.analysis?.suggested_specialty || "",
    location: "",
    q: "",
  });
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const search = async (f = filters) => {
    setLoading(true);
    setError("");
    try {
      const res = await API.get("/doctors", { params: { ...f, limit: 60 } });
      setDoctors(res.data.doctors || []);
    } catch (err) {
      setError(errorMessage(err, "Could not load doctors."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    API.get("/doctors/specialities").then((r) => setSpecialities(r.data.specialities || [])).catch(() => {});
    search();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const input = "bg-gray-900 border border-gray-700 text-gray-200 p-2 rounded-lg";

  return (
    <div className="bg-gray-800 p-8 rounded-xl shadow-2xl mb-8 border border-blue-500/30 max-w-5xl mx-auto">
      <h2 className="text-3xl font-bold mb-2 text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-blue-400">
        Find a Specialist
      </h2>
      {last?.analysis?.suggested_specialty && (
        <p className="text-sm text-gray-400 mb-4">
          Based on your last report, the AI suggests a <b className="text-purple-300">{last.analysis.suggested_specialty}</b>.
        </p>
      )}

      <form
        className="flex flex-wrap gap-3 mb-6"
        onSubmit={(e) => {
          e.preventDefault();
          search();
        }}
      >
        <select className={input} value={filters.speciality} onChange={(e) => setFilters({ ...filters, speciality: e.target.value })}>
          <option value="">All specialities</option>
          {specialities.map((s) => <option key={s}>{s}</option>)}
        </select>
        <input className={input} placeholder="City" value={filters.location} onChange={(e) => setFilters({ ...filters, location: e.target.value })} />
        <input className={input} placeholder="Doctor name" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} />
        <button className="bg-blue-600 hover:bg-blue-500 px-5 py-2 rounded-lg font-semibold">Search</button>
      </form>

      {error && <p className="text-red-400 mb-4">{error}</p>}
      {loading ? (
        <p className="text-gray-400">Loading…</p>
      ) : doctors.length === 0 ? (
        <p className="text-gray-400 italic p-4 bg-gray-700/50 rounded-lg">No doctors match these filters.</p>
      ) : (
        <ul className="grid md:grid-cols-2 gap-4">
          {doctors.map((d) => (
            <li key={d.id} className="p-5 border border-gray-700 rounded-xl bg-gray-900/50 flex justify-between items-center gap-4">
              <div>
                <div className="font-bold text-lg text-white">{d.name}</div>
                <div className="text-blue-400">{d.speciality}</div>
                <div className="text-sm text-gray-400">📍 {d.location} · {d.experience || "?"} yrs · ⭐ {d.rating || "N/A"}</div>
              </div>
              <button
                onClick={() => navigate(`/doctor/${d.id}`)}
                className="bg-gradient-to-r from-blue-500 to-purple-600 text-white text-sm px-4 py-2 rounded-full font-semibold whitespace-nowrap"
              >
                View & Book
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
