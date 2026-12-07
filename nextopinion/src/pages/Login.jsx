import React, { useState } from "react";
import Logo from "../components/Logo";
import API, { errorMessage } from "../api";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { InteractiveNebulaShader } from "../ui/InteractiveNebulaShader"; // Import the Nebula Shader

export default function Login() {
  const [form, setForm] = useState({ email: "", password: "" });
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState("");

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      const res = await API.post("/auth/login", form);
      const userData = res.data.user;

      sessionStorage.clear();
      sessionStorage.setItem("user", JSON.stringify(userData));
      const home = userData.role === "doctor" ? "/doctor" : "/user";
      navigate(location.state?.from || home, { replace: true });
    } catch (err) {
      setError(errorMessage(err, "Login failed. Is the backend running?"));
    }
  };

  return (
    // 🌌 Dark Nebula Background Container
    <div className="flex items-center justify-center min-h-screen bg-black relative overflow-hidden p-4">

      {/* Nebula Background (Z-index 0) */}
      <div className="absolute inset-0 z-0">
        <InteractiveNebulaShader />
      </div>

      {/* Subtle Background Lighting Effect (now on top of nebula but still subtle) */}
      <div className="absolute top-0 left-0 w-80 h-80 bg-blue-500/10 rounded-full blur-3xl animate-pulse z-1"></div>
      <div className="absolute bottom-0 right-0 w-80 h-80 bg-purple-500/10 rounded-full blur-3xl animate-pulse delay-500 z-1"></div>

      {/* Login Card (Z-index 10 or higher to appear above nebula and subtle lights) */}
      <div className="relative z-20 glass-strong backdrop-blur-md p-10 rounded-3xl shadow-2xl w-full max-w-sm border border-white/10">

        {/* Header */}
        <div className="flex justify-center mb-6"><Logo size={44} /></div>
        <h2 className="text-3xl font-bold mb-8 text-center text-white">
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-400">
            Welcome Back
          </span>
        </h2>

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-6">
          
          {/* Email Input */}
          <input
            name="email"
            type="email"
            placeholder="Email Address"
            value={form.email}
            onChange={handleChange}
            className="w-full glass border border-white/10 text-gray-200 p-3 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all placeholder-gray-400"
            required
          />

          {/* Password Input */}
          <input
            name="password"
            type="password"
            placeholder="Password"
            value={form.password}
            onChange={handleChange}
            className="w-full glass border border-white/10 text-gray-200 p-3 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all placeholder-gray-400"
            required
          />

          {error && <p className="text-red-400 text-sm">{error}</p>}

          {/* Submit Button (Gradient Style) */}
          <button
            type="submit"
            className="w-full bg-gradient-to-r from-blue-500 to-purple-600 text-white py-3 rounded-full font-semibold shadow-lg shadow-purple-500/30 hover:scale-[1.02] transition-all duration-300"
          >
            Secure Login
          </button>
        </form>

        {/* Registration Link */}
        <p className="text-center text-sm text-gray-400 mt-6">
          Don't have an account?{" "}
          <Link 
            to="/register" 
            className="text-blue-400 hover:text-blue-300 transition-colors font-medium hover:underline"
          >
            Register here
          </Link>
        </p>
      </div>
    </div>
  );
}