import React from "react";
import { Link } from "react-router-dom";
import { InteractiveNebulaShader } from "../ui/InteractiveNebulaShader";

export default function LandingPage() {
  return (
    <div className="min-h-screen font-sans relative overflow-hidden bg-black">

      {/* Nebula Background (Z-index 0) */}
      <div className="absolute inset-0 z-0">
        <InteractiveNebulaShader />
      </div>

      {/* Navbar (Z-index 20) */}
      <nav className="relative z-20 flex justify-between items-center px-8 py-6 max-w-7xl mx-auto">
        <div className="text-2xl font-extrabold text-white tracking-wide">NextOpinion</div>

        <div className="hidden md:flex space-x-8 text-gray-300 font-medium">
          <Link to="/" className="hover:text-blue-400 transition">Home</Link>
          <a href="#services" className="hover:text-blue-400 transition">Services</a>
          <a href="#about" className="hover:text-blue-400 transition">About</a>
          <a href="#contact" className="hover:text-blue-400 transition">Contact</a>
        </div>

        <div className="flex items-center space-x-4">
          <Link to="/login" className="text-gray-300 hover:text-white font-medium px-4 py-2 transition">Login</Link>

          <Link
            to="/register"
            className="bg-gradient-to-r from-blue-500 to-purple-600 text-white px-6 py-2.5 rounded-full font-semibold shadow-lg hover:scale-105 hover:shadow-blue-500/40 transition-all"
          >
            Register
          </Link>
        </div>
      </nav>

      {/* HERO SECTION (Z-index 20) */}
      <header className="relative z-20 max-w-7xl mx-auto px-8 mt-20 flex flex-col md:flex-row items-center gap-16 pb-20">

        {/* LEFT SIDE - Content */}
        <div className="md:w-1/2 space-y-8"> {/* Increased space-y for better vertical rhythm */}

          <div className="inline-block px-4 py-1.5 bg-white/10 backdrop-blur-md border border-white/20 text-blue-300 rounded-full text-sm font-semibold shadow">
            👋 Welcome to NextOpinion
          </div>

          <h1 className="text-5xl md:text-6xl font-extrabold text-white leading-tight">
            Your Health,<br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-400">
              Our Priority.
            </span>
          </h1>

          <p className="text-lg text-gray-300 leading-relaxed max-w-lg">
            Upload your medical reports, get a clear AI pre-analysis of what they show, and book a
            video consultation with a verified specialist for a <b className="text-white">second opinion</b>.
          </p>

          <div className="flex space-x-4 pt-4">
            <Link
              to="/register"
              className="px-8 py-3.5 text-lg rounded-full font-semibold 
              bg-gradient-to-r from-blue-500 to-purple-500 shadow-xl 
              hover:shadow-purple-500/40 hover:scale-105 transition-all text-white"
            >
              Get Started
            </Link>

            <a
              href="#services"
              className="px-8 py-3.5 text-lg rounded-full font-medium 
                border border-white/20 bg-white/10 backdrop-blur text-white 
                hover:bg-white/20 hover:scale-105 transition"
            >
              Learn More
            </a>
          </div>

          <div className="pt-6 flex items-center gap-10 text-gray-300 text-sm font-semibold tracking-wide">
            <div className="flex items-center gap-2"><span className="text-2xl text-blue-400">✓</span> Doctor-reviewed opinions</div>
            <div className="flex items-center gap-2"><span className="text-2xl text-blue-400">🔒</span> Private by design</div>
          </div>

        </div>

        {/* RIGHT SIDE - How it works card */}
        <div className="md:w-1/2 flex justify-center md:justify-end">
          <div className="w-full max-w-md rounded-3xl bg-gray-900/70 backdrop-blur-md border border-white/10 p-8 shadow-2xl shadow-blue-500/20 space-y-5">
            {[
              ["1", "Upload your report", "Lab results, scans or prescriptions as PDF or image."],
              ["2", "Understand it", "AI highlights abnormal values, possible conditions and urgency."],
              ["3", "Talk to a specialist", "Book a matched doctor and meet them on a secure video call."],
              ["4", "Get a written opinion", "Your doctor sends a signed-off PDF report."],
            ].map(([n, t, d]) => (
              <div key={n} className="flex gap-4">
                <div className="w-9 h-9 shrink-0 rounded-full bg-gradient-to-r from-blue-500 to-purple-600 flex items-center justify-center font-bold text-white">{n}</div>
                <div>
                  <p className="text-white font-semibold">{t}</p>
                  <p className="text-gray-400 text-sm">{d}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </header>

      <section id="services" className="relative z-20 max-w-7xl mx-auto px-8 py-16 grid md:grid-cols-3 gap-6">
        {[
          ["AI report analysis", "Key findings compared with reference ranges, possible conditions with the evidence behind them, and an urgency estimate."],
          ["Specialist matching", "Doctors are recommended by the specialty your report needs, then by experience and rating."],
          ["Video consultation & PDF report", "Meet the doctor online and receive a written consultation report you can keep and share."],
        ].map(([t, d]) => (
          <div key={t} className="bg-gray-900/70 backdrop-blur border border-white/10 rounded-2xl p-6">
            <h3 className="text-xl font-bold text-white mb-2">{t}</h3>
            <p className="text-gray-400">{d}</p>
          </div>
        ))}
      </section>

      <section id="about" className="relative z-20 max-w-4xl mx-auto px-8 pb-16 text-center text-gray-300 space-y-4">
        <h2 className="text-3xl font-bold text-white">About NextOpinion</h2>
        <p>
          NextOpinion helps patients understand their medical reports and get a second opinion from a qualified doctor
          before making treatment decisions.
        </p>
        <p className="text-sm text-gray-400">
          The AI analysis is informational and is not a diagnosis. Only your doctor can diagnose and treat you.
          In a medical emergency, call your local emergency number immediately.
        </p>
      </section>

      <footer id="contact" className="relative z-20 border-t border-white/10 py-8 text-center text-gray-500 text-sm">
        © {new Date().getFullYear()} NextOpinion
      </footer>
    </div>
  );
}