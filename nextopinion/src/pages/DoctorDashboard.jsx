import React, { useEffect, useState } from "react";
import Logo from "../components/Logo";
import { useNavigate } from "react-router-dom";
import API, { downloadFile, errorMessage, formatSlot, getUser, logout } from "../api";
import AnalysisView from "../components/AnalysisView";
import Notifications from "../components/Notifications";

const STATUS = {
  accepted: "bg-green-600/30 text-green-400",
  rejected: "bg-red-600/30 text-red-400",
  cancelled: "bg-white/10 text-gray-300",
  completed: "bg-purple-600/30 text-purple-400",
};

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export default function DoctorDashboard() {
  const navigate = useNavigate();
  const user = getUser();
  const doctorId = user?.doctor_id;

  const [slots, setSlots] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [viewReport, setViewReport] = useState(null);
  const [newSlot, setNewSlot] = useState({ date: today(), start: "09:00", end: "09:30" });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [filter, setFilter] = useState("upcoming");

  const load = async () => {
    try {
      const [s, a] = await Promise.all([
        API.get(`/doctor/${doctorId}/slots`, { params: { all: 1 } }),
        API.get(`/doctor/${doctorId}/appointments`),
      ]);
      setSlots(s.data.slots || []);
      setAppointments(a.data.appointments || []);
    } catch (err) {
      setMessage(errorMessage(err, "Could not load your dashboard."));
    }
  };

  useEffect(() => {
    if (doctorId) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doctorId]);

  const addSlot = async (e) => {
    e.preventDefault();
    if (newSlot.start >= newSlot.end) return setMessage("End time must be after start time.");
    setLoading(true);
    try {
      await API.post(`/doctor/${doctorId}/slots`, newSlot);
      setMessage("Slot added.");
      load();
    } catch (err) {
      setMessage(errorMessage(err, "Error adding slot"));
    } finally {
      setLoading(false);
    }
  };

  const deleteSlot = async (slot) => {
    try {
      await API.delete(`/doctor/${doctorId}/slots/${slot.id}`);
      load();
    } catch (err) {
      setMessage(errorMessage(err));
    }
  };

  const decline = async (app) => {
    if (!window.confirm(`Decline the appointment with ${app.patient_name}? The patient will be emailed.`)) return;
    try {
      await API.post(`/appointment/${app.id}/cancel`);
      load();
    } catch (err) {
      setMessage(errorMessage(err));
    }
  };

  if (!doctorId) {
    return (
      <div className="min-h-screen app-bg text-white flex items-center justify-center">
        <p>This account has no doctor profile. Please contact the administrator.</p>
      </div>
    );
  }

  const shown = appointments.filter((a) =>
    filter === "upcoming" ? a.status === "accepted" : filter === "completed" ? a.status === "completed" : true
  );
  const upcomingSlots = slots.filter((s) => !s.date || s.date >= today());

  const input = "glass-inner border border-white/10 p-2 rounded-xl w-full";

  return (
    <div className="min-h-screen app-bg py-8 px-4 md:px-6 text-white">
      <header className="max-w-6xl mx-auto flex justify-between items-center pb-4 mb-6 border-b border-white/10">
        <div className="flex items-center gap-4"><Logo size={36} to="/doctor" /><span className="hidden md:inline text-sm text-gray-400 border-l border-white/10 pl-4">{user?.name}</span></div>
        <div className="flex items-center gap-3">
          <Notifications />
          <button onClick={logout} className="px-4 py-2 rounded-full border border-white/20 hover:bg-white/10 text-sm">Log out</button>
        </div>
      </header>
      {message && <p className="max-w-6xl mx-auto mb-4 text-sm text-blue-300">{message}</p>}

      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8">
        <section className="lg:col-span-2 glass rounded-2xl p-6 border border-white/10 shadow-xl">
          <div className="flex justify-between items-center mb-6 border-b border-white/10 pb-3">
            <h2 className="text-2xl font-bold">Appointments</h2>
            <select value={filter} onChange={(e) => setFilter(e.target.value)} className="glass-inner border border-white/10 p-1 rounded-xl text-sm">
              <option value="upcoming">Upcoming</option>
              <option value="completed">Completed</option>
              <option value="all">All</option>
            </select>
          </div>

          {shown.length === 0 ? (
            <p className="text-gray-500 italic">No appointments here.</p>
          ) : (
            <div className="space-y-4">
              {shown.map((app) => (
                <div key={app.id} className="glass-inner p-5 rounded-2xl border border-white/20">
                  <div className="flex justify-between items-start gap-4">
                    <div>
                      <p className="text-xl font-bold">{app.patient_name}</p>
                      <p className="text-gray-300 text-sm">{app.disease}</p>
                      <p className="text-blue-300 text-sm mt-1">{formatSlot(app.slot_date, app.slot_start, app.slot_end)}</p>
                      {app.analysis?.urgency && ["urgent", "emergency"].includes(app.analysis.urgency) && (
                        <p className="text-xs text-red-300 mt-1">⚠ AI flagged this report as {app.analysis.urgency}</p>
                      )}
                    </div>
                    <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${STATUS[app.status] || "bg-yellow-600/30 text-yellow-400"}`}>
                      {app.status}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2 mt-4 text-xs">
                    {(app.reports.length > 0 || app.analysis || app.ai_analysis?.length > 0) && (
                      <button className="bg-indigo-600 hover:bg-indigo-500 px-4 py-1.5 rounded-full" onClick={() => setViewReport(app)}>
                        View patient report
                      </button>
                    )}
                    {app.status === "accepted" && app.video_channel && (
                      <button
                        className="bg-gradient-to-r from-green-500 to-teal-600 px-4 py-1.5 rounded-full"
                        onClick={() => {
                          sessionStorage.setItem("activeAppointmentId", app.id);
                          navigate(`/call/${app.video_channel}`);
                        }}
                      >
                        Join call
                      </button>
                    )}
                    {["accepted", "completed"].includes(app.status) && (
                      <button className="bg-purple-600 hover:bg-purple-500 px-4 py-1.5 rounded-full" onClick={() => navigate(`/final-report/${app.id}`)}>
                        {app.has_final_report ? "Edit final report" : "Write final report"}
                      </button>
                    )}
                    {app.has_final_report && (
                      <button
                        className="bg-white/15 px-4 py-1.5 rounded-full"
                        onClick={() => downloadFile(`/appointments/${app.id}/final_report/pdf`, `report_${app.id}.pdf`).catch((e) => setMessage(errorMessage(e)))}
                      >
                        Download PDF
                      </button>
                    )}
                    {app.status === "accepted" && (
                      <button className="bg-red-700 px-4 py-1.5 rounded-full" onClick={() => decline(app)}>Decline</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-8">
          <div className="glass rounded-2xl p-6 border border-white/10 shadow-lg">
            <h2 className="text-xl font-bold mb-4">Add availability</h2>
            <form onSubmit={addSlot} className="space-y-3">
              <label className="block text-gray-400 text-sm">
                Date
                <input type="date" min={today()} required value={newSlot.date} onChange={(e) => setNewSlot({ ...newSlot, date: e.target.value })} className={input} />
              </label>
              <div className="flex gap-2">
                <label className="block text-gray-400 text-sm flex-1">
                  Start
                  <input type="time" step="900" required value={newSlot.start} onChange={(e) => setNewSlot({ ...newSlot, start: e.target.value })} className={input} />
                </label>
                <label className="block text-gray-400 text-sm flex-1">
                  End
                  <input type="time" step="900" required value={newSlot.end} onChange={(e) => setNewSlot({ ...newSlot, end: e.target.value })} className={input} />
                </label>
              </div>
              <button type="submit" disabled={loading} className="w-full bg-gradient-to-r from-blue-500 to-purple-600 py-2 rounded-xl font-semibold disabled:opacity-60">
                {loading ? "Adding…" : "Add slot"}
              </button>
            </form>
          </div>

          <div className="glass rounded-2xl p-6 border border-white/10 shadow-lg">
            <h2 className="text-xl font-bold mb-4">My upcoming slots</h2>
            {upcomingSlots.length === 0 ? (
              <p className="text-gray-500">No upcoming slots.</p>
            ) : (
              <ul className="space-y-2 max-h-96 overflow-y-auto">
                {upcomingSlots.map((slot) => (
                  <li key={slot.id} className="p-3 rounded-xl border border-white/10 glass-inner flex justify-between items-center text-sm">
                    <span>{formatSlot(slot.date, slot.start, slot.end)}</span>
                    {slot.is_booked ? (
                      <span className="text-red-400 text-xs">Booked</span>
                    ) : (
                      <button onClick={() => deleteSlot(slot)} className="text-xs text-gray-400 hover:text-red-400">Remove</button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {viewReport && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-md flex justify-center items-center z-50 p-4">
          <div className="glass w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 rounded-2xl border border-white/10 shadow-xl">
            <h2 className="text-xl font-bold text-purple-400 mb-4">{viewReport.patient_name} · uploaded reports & AI analysis</h2>

            {viewReport.reports.length > 0 && (
              <div className="mb-6">
                <h3 className="text-sm font-semibold text-blue-300 uppercase mb-2">Documents</h3>
                <ul className="space-y-1">
                  {viewReport.reports.map((f) => (
                    <li key={f.index}>
                      <button
                        className="text-blue-400 underline"
                        onClick={() => downloadFile(`/appointments/${viewReport.id}/files/${f.index}`, f.name).catch((e) => setMessage(errorMessage(e)))}
                      >
                        {f.name}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {viewReport.analysis ? (
              <AnalysisView analysis={viewReport.analysis} compact />
            ) : (
              viewReport.ai_analysis?.map((ai, i) => (
                <div key={i} className="glass-inner p-4 rounded-xl border border-white/10 mb-3">
                  <p className="font-bold text-sm">{ai.disease}</p>
                  <p className="text-gray-300 text-xs mt-2">{ai.explanation}</p>
                  <p className="text-purple-400 text-xs mt-1">{ai.risk}</p>
                </div>
              ))
            )}

            <button className="mt-6 w-full bg-white/10 hover:bg-white/10 py-2 rounded-xl font-bold" onClick={() => setViewReport(null)}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
