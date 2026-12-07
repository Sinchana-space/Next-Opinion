import React, { useState } from "react";
import Logo from "../components/Logo";
import API, { errorMessage } from "../api";
import { useNavigate, Link } from "react-router-dom"; // Import Link for navigation
import { InteractiveNebulaShader } from "../ui/InteractiveNebulaShader"; // Import the Nebula Shader

export default function Register() {
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const navigate = useNavigate();
  const [error, setError] = useState("");

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (form.password.length < 8) return setError("Password must be at least 8 characters.");
      await API.post("/auth/register", form);
      navigate("/login");
    } catch (err) {
      setError(errorMessage(err, "Registration failed. Please try again."));
    }
  };

  return (
    // 🌌 Dark Nebula Background Container
    <div className="flex items-center justify-center min-h-screen bg-black relative overflow-hidden p-4">

      {/* Nebula Background (Z-index 0) */}
      <div className="absolute inset-0 z-0">
        <InteractiveNebulaShader />
      </div>

      {/* Subtle Background Lighting Effect */}
      <div className="absolute top-0 left-0 w-80 h-80 bg-blue-500/10 rounded-full blur-3xl animate-pulse z-1"></div>
      <div className="absolute bottom-0 right-0 w-80 h-80 bg-purple-500/10 rounded-full blur-3xl animate-pulse delay-500 z-1"></div>

      {/* Register Card (Z-index 20) */}
      <div className="relative z-20 glass-strong backdrop-blur-md p-10 rounded-3xl shadow-2xl w-full max-w-sm border border-white/10">
        
        {/* Header (Gradient Style) */}
        <div className="flex justify-center mb-6"><Logo size={44} /></div>
        <h2 className="text-3xl font-bold mb-8 text-center text-white">
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-blue-400">
            Create Account
          </span>
        </h2>

        {/* Registration Form */}
        <form onSubmit={handleSubmit} className="space-y-6">
          
          {/* Full Name Input */}
          <input
            name="name"
            type="text"
            placeholder="Full Name"
            value={form.name}
            onChange={handleChange}
            className="w-full glass border border-white/10 text-gray-200 p-3 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all placeholder-gray-400"
            required
          />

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
            placeholder="Password (min. 8 characters)"
            minLength={8}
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
            Register Now
          </button>
        </form>

        {/* Login Link */}
        <p className="text-center text-sm text-gray-400 mt-6">
          Already have an account?{" "}
          <Link 
            to="/login" // Changed to Link and points to /login
            className="text-blue-400 hover:text-blue-300 transition-colors font-medium hover:underline"
          >
            Login here
          </Link>
        </p>
      </div>
    </div>
  );
}