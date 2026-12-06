import React from "react";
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
    <div className="min-h-screen bg-gray-900 text-white font-sans">
      <header className="p-4 bg-gray-900 border-b border-gray-700 shadow-md flex justify-between items-center">
        <h1 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-400">
          Patient Dashboard
        </h1>
        <div className="flex items-center gap-3">
          <span className="text-gray-300 hidden sm:inline">{user?.name}</span>
          <Notifications />
          <button onClick={logout} className="px-4 py-2 rounded-full border border-gray-600 hover:bg-gray-800 text-sm">Log out</button>
        </div>
      </header>

      <div className="flex flex-col md:flex-row">
        <nav className="md:w-64 bg-gray-800 p-6 space-y-3 shadow-xl md:min-h-[calc(100vh-77px)] border-r border-gray-700">
          {VIEWS.map((v) => (
            <button
              key={v.key}
              onClick={() => setParams({ view: v.key })}
              className={`w-full text-left py-3 px-4 rounded-lg font-medium transition-all ${
                activeView === v.key ? "bg-blue-600 text-white shadow-lg shadow-blue-500/30" : "text-gray-300 hover:bg-gray-700/50"
              }`}
            >
              {v.label}
            </button>
          ))}
        </nav>
        <main className="flex-1 p-4 md:p-8">
          <div className="max-w-7xl mx-auto">{content}</div>
        </main>
      </div>
    </div>
  );
}
