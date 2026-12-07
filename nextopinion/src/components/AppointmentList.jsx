import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import API, { downloadFile, errorMessage, formatSlot, getUser } from "../api";

const STATUS = {
  accepted: "bg-green-600/30 text-green-400 border-green-600",
  rejected: "bg-red-600/30 text-red-400 border-red-600",
  cancelled: "bg-white/10 text-gray-300 border-white/20",
  completed: "bg-purple-600/30 text-purple-400 border-purple-600",
};
const LABEL = { accepted: "confirmed", rejected: "declined by doctor" };

export default function AppointmentList({ justBooked }) {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState(justBooked ? "Appointment booked. A confirmation email is on its way." : "");
  const [resched, setResched] = useState(null); // {appt, slots}
  const navigate = useNavigate();
  const patientId = getUser()?.id;

  const load = async () => {
    try {
      const res = await API.get(`/patient/${patientId}/appointments`);
      setAppointments(res.data.appointments || []);
    } catch (err) {
      setMessage(errorMessage(err, "Could not load appointments."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (patientId) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patientId]);

  const cancel = async (app) => {
    if (!window.confirm(`Cancel your appointment with ${app.doctor_name}?`)) return;
    try {
      await API.post(`/appointment/${app.id}/cancel`);
      setMessage("Appointment cancelled.");
      load();
    } catch (err) {
      setMessage(errorMessage(err));
    }
  };

  const openReschedule = async (app) => {
    try {
      const res = await API.get(`/doctor/${app.doctor_id}/slots`);
      setResched({ appt: app, slots: res.data.slots || [] });
    } catch (err) {
      setMessage(errorMessage(err));
    }
  };

  const reschedule = async (slotId) => {
    try {
      await API.post(`/appointment/${resched.appt.id}/reschedule`, { new_slot_id: slotId });
      setResched(null);
      setMessage("Appointment rescheduled.");
      load();
    } catch (err) {
      setMessage(errorMessage(err));
    }
  };

  const btn = "px-3 py-1 rounded-full text-xs shadow-md";

  return (
    <div className="glass p-8 rounded-2xl shadow-2xl mb-8 border border-blue-500/30 text-white w-full overflow-x-auto">
      <h2 className="text-3xl font-bold mb-6 text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-400">
        Your Appointments
      </h2>
      {message && <p className="mb-4 text-sm text-blue-300">{message}</p>}

      {loading ? (
        <p className="text-gray-400">Loading…</p>
      ) : !appointments.length ? (
        <p className="text-gray-400 text-lg italic p-4 glass-inner rounded-xl">
          You have no appointments yet. Upload a report or find a specialist to book one.
        </p>
      ) : (
        <table className="min-w-full text-sm border-separate border-spacing-y-2">
          <thead className="text-left text-gray-400 uppercase tracking-wider text-xs">
            <tr>
              <th className="px-4 py-2">Doctor</th>
              <th className="px-4 py-2">Reason</th>
              <th className="px-4 py-2">Slot</th>
              <th className="px-4 py-2">Status</th>
              <th className="px-4 py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {appointments.map((app) => (
              <tr key={app.id} className="glass-inner">
                <td className="p-4 font-semibold">
                  {app.doctor_name}
                  <div className="text-xs text-gray-400 font-normal">{app.doctor_speciality}</div>
                </td>
                <td className="p-4 text-gray-300">{app.disease}</td>
                <td className="p-4 text-blue-300">{formatSlot(app.slot_date, app.slot_start, app.slot_end)}</td>
                <td className="p-4">
                  <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase border ${STATUS[app.status] || "border-yellow-600 text-yellow-400"}`}>
                    {LABEL[app.status] || app.status}
                  </span>
                </td>
                <td className="p-4">
                  <div className="flex flex-wrap gap-2">
                    {app.status === "accepted" && app.video_channel && (
                      <>
                        <button
                          className={`${btn} bg-gradient-to-r from-green-500 to-teal-600`}
                          onClick={() => {
                            sessionStorage.setItem("activeAppointmentId", app.id);
                            navigate(`/call/${app.video_channel}`);
                          }}
                        >
                          Join call
                        </button>
                        <button className={`${btn} bg-white/10`} onClick={() => openReschedule(app)}>Reschedule</button>
                        <button className={`${btn} bg-red-700`} onClick={() => cancel(app)}>Cancel</button>
                      </>
                    )}
                    {app.has_final_report && (
                      <button
                        className={`${btn} bg-purple-600 hover:bg-purple-500`}
                        onClick={() => downloadFile(`/appointments/${app.id}/final_report/pdf`, `NextOpinion_report_${app.id}.pdf`).catch((e) => setMessage(errorMessage(e)))}
                      >
                        Download report
                      </button>
                    )}
                    {app.status === "completed" && !app.has_final_report && <span className="text-gray-500 text-xs">Report pending</span>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {resched && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-md flex items-center justify-center z-50 p-4">
          <div className="glass rounded-2xl p-6 w-full max-w-md border border-white/10">
            <h3 className="text-lg font-bold mb-4">Choose a new time with {resched.appt.doctor_name}</h3>
            {resched.slots.length === 0 ? (
              <p className="text-gray-400">No other free slots right now.</p>
            ) : (
              <div className="grid gap-2 max-h-80 overflow-y-auto">
                {resched.slots.map((s) => (
                  <button key={s.id} onClick={() => reschedule(s.id)} className="p-3 rounded-xl glass-inner border border-white/20 hover:border-purple-400 text-left">
                    {formatSlot(s.date, s.start, s.end)}
                  </button>
                ))}
              </div>
            )}
            <button onClick={() => setResched(null)} className="mt-4 w-full py-2 rounded-xl bg-white/10">Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
