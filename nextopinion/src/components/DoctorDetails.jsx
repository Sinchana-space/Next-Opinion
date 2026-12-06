import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import API, { errorMessage, formatSlot } from "../api";

export default function DoctorDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [doctor, setDoctor] = useState(null);
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [booking, setBooking] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const [attachReport, setAttachReport] = useState(true);
  const [reason, setReason] = useState("");

  const last = (() => {
    try {
      return JSON.parse(sessionStorage.getItem("second_opinion_result") || "null");
    } catch {
      return null;
    }
  })();

  useEffect(() => {
    if (last?.analysis?.possible_conditions?.[0]) setReason(last.analysis.possible_conditions[0].condition);
    const load = async () => {
      try {
        const [docRes, slotRes] = await Promise.all([API.get(`/doctors/${id}`), API.get(`/doctor/${id}/slots`)]);
        setDoctor(docRes.data);
        setSlots(slotRes.data.slots || []);
      } catch (err) {
        setError(errorMessage(err, "Error loading doctor."));
      } finally {
        setLoading(false);
      }
    };
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const confirmBooking = async () => {
    setBooking(true);
    setError("");
    try {
      await API.post("/appointment/request", {
        doctor_id: Number(id),
        slot_id: selected.id,
        disease: reason,
        user_report_id: attachReport && last?.report_id ? last.report_id : null,
      });
      navigate("/user?view=appointments&booked=1");
    } catch (err) {
      setError(errorMessage(err, "This slot is no longer available."));
      setSelected(null);
      const slotRes = await API.get(`/doctor/${id}/slots`).catch(() => null);
      if (slotRes) setSlots(slotRes.data.slots || []);
    } finally {
      setBooking(false);
    }
  };

  if (loading) return <p className="text-center pt-10 text-white bg-gray-900 min-h-screen">Loading…</p>;
  if (!doctor) return <p className="text-center text-red-400 pt-10 bg-gray-900 min-h-screen">{error || "Doctor not found."}</p>;

  return (
    <div className="min-h-screen bg-gray-900 flex justify-center items-start p-6 md:p-10 text-white">
      <div className="bg-gray-800 shadow-2xl rounded-xl p-8 max-w-4xl w-full space-y-8 border border-purple-500/30">
        <button onClick={() => navigate(-1)} className="text-sm text-gray-400 hover:text-white">← Back</button>

        <div className="text-center border-b border-gray-700 pb-6 space-y-2">
          <h2 className="text-4xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-400">{doctor.name}</h2>
          <p className="text-blue-400 text-lg">{doctor.speciality}</p>
          <p className="text-gray-300">{doctor.experience || "?"} years experience · ⭐ {doctor.rating || "N/A"} · {doctor.location}</p>
        </div>

        <h3 className="text-xl font-bold text-center">Available appointment slots</h3>
        {error && <p className="text-center text-red-400">{error}</p>}

        {slots.length === 0 ? (
          <p className="text-center text-gray-400 p-4 bg-gray-700/50 rounded-lg">No upcoming slots. Please check back later or choose another doctor.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {slots.map((slot) => (
              <button
                key={slot.id}
                onClick={() => setSelected(slot)}
                className={`p-3 rounded-xl font-semibold transition-all border ${
                  selected?.id === slot.id ? "bg-purple-600 border-purple-400" : "bg-gray-900 border-gray-600 hover:border-purple-400"
                }`}
              >
                {formatSlot(slot.date, slot.start, slot.end)}
              </button>
            ))}
          </div>
        )}

        {selected && (
          <div className="bg-gray-900 p-5 rounded-xl border border-gray-700 space-y-4">
            <p>
              Booking <b>{formatSlot(selected.date, selected.start, selected.end)}</b> with <b>{doctor.name}</b>
            </p>
            <label className="block text-sm text-gray-300">
              Reason for consultation
              <input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Second opinion on lipid report"
                className="mt-1 w-full bg-gray-800 border border-gray-700 p-2 rounded-lg"
              />
            </label>
            {last?.report_id ? (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={attachReport} onChange={(e) => setAttachReport(e.target.checked)} />
                Share my latest report ({(last.filenames || []).join(", ")}) and its AI analysis with the doctor
              </label>
            ) : (
              <p className="text-xs text-gray-400">Tip: upload your report first so the doctor can review it before the call.</p>
            )}
            <div className="flex gap-3">
              <button
                disabled={booking}
                onClick={confirmBooking}
                className="bg-gradient-to-r from-blue-500 to-purple-600 px-6 py-2 rounded-full font-semibold disabled:opacity-60"
              >
                {booking ? "Booking…" : "Confirm booking"}
              </button>
              <button onClick={() => setSelected(null)} className="px-4 py-2 rounded-full border border-gray-600">Cancel</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
