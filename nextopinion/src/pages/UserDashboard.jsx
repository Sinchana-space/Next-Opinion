import React from "react";
import Logo from "../components/Logo";
import { useSearchParams } from "react-router-dom";
import UploadReports from "../components/UploadReports";
import DoctorList from "../components/DoctorList";
import AppointmentList from "../components/AppointmentList";
import PatientReports from "../components/PatientReports";
import Notifications from "../components/Notifications";
import { getUser, logout } from "../api";

const VIEWS = [
  { key: "appointments", label: "🗓️ My Appointments" },
  { key: "upload", label: "📤 Upload New Report" },
  { key: "doctors", label: "🧑‍⚕️ Find Specialists" },
  { key: "reports", label: "📄 My Reports" },
];

export default function UserDashboard() {
  const [params, setParams] = useSearchParams();
  const activeView = params.get("view") || "appointments";
  const user = getUser();

  const content = {
    upload: <UploadReports />,
    doctors: <DoctorList />,
    reports: <PatientReports />,
    appointments: <AppointmentList justBooked={params.get("booked") === "1"} />,
  }[activeView] || <AppointmentList />;

  return (
    <div className="min-h-screen app-bg text-white font-sans">
      <header className="sticky top-0 z-30 p-3 md:p-4">
        <div className="glass rounded-3xl px-4 md:px-6 py-3 flex justify-between items-center">
        <div className="flex items-center gap-4"><Logo size={36} to="/user" /><span className="hidden md:inline text-sm text-gray-400 border-l border-white/10 pl-4">Patient</span></div>
        <div className="flex items-center gap-3">
          <span className="text-gray-300 hidden sm:inline">{user?.name}</span>
          <Notifications />
          <button onClick={logout} className="px-4 py-2 rounded-full border border-white/20 hover:bg-white/10 text-sm">Log out</button>
        </div>
        </div>
      </header>

      <div className="flex flex-col md:flex-row gap-4 px-3 md:px-4 pb-6">
        <nav className="md:w-64 shrink-0 glass rounded-3xl p-4 space-y-2 h-fit md:sticky md:top-24">
          {VIEWS.map((v) => (
            <button
              key={v.key}
              onClick={() => setParams({ view: v.key })}
              className={`w-full text-left py-3 px-4 rounded-xl font-medium transition-all ${
                activeView === v.key ? "bg-gradient-to-r from-sky-500/80 to-violet-500/80 text-white shadow-lg shadow-indigo-500/30" : "text-gray-300 hover:bg-white/10"
              }`}
            >
              {v.label}
            </button>
          ))}
        </nav>
        <main className="flex-1 min-w-0">
          <div className="max-w-7xl mx-auto">{content}</div>
        </main>
      </div>
    </div>
  );
}
