import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Terminal, Lock, Mail, User, Briefcase, Loader2, Sparkles, AlertCircle } from "lucide-react";
import { InterviewRole } from "../types";
import { motion } from "motion/react";

export default function SignupPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<InterviewRole>("Frontend Developer");
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const { signUp, error: authError, demoMode } = useAuth();
  const navigate = useNavigate();

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (!fullName || !email || !password) {
      setLocalError("Please fill in all details to create an account.");
      return;
    }
    if (password.length < 6) {
      setLocalError("Password must be at least 6 characters.");
      return;
    }

    setIsSubmitting(true);
    const success = await signUp(email, password, fullName, role);
    setIsSubmitting(false);

    if (success) {
      navigate("/dashboard");
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center px-4 relative">
      {/* Background radial glow */}
      <div className="absolute w-[500px] h-[500px] rounded-full bg-blue-500/5 blur-[120px] pointer-events-none" />

      <div className="w-full max-w-md my-8" id="signup-container">
        {/* Brand logo header */}
        <div className="text-center mb-6">
          <Link to="/" className="inline-flex items-center space-x-2 mb-4">
            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
              <Terminal className="w-5 h-5 text-slate-950 stroke-[2.5]" />
            </div>
            <span className="text-xl font-bold tracking-tight text-white">MockMate AI</span>
          </Link>
          <h2 className="text-2xl font-bold text-white">Get started</h2>
          <p className="text-slate-400 text-sm mt-1">Unlock expert-graded video-ready interview sims</p>
        </div>

        {/* Demo Mode Notice Box */}
        {demoMode && (
          <div className="mb-5 p-4 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-start space-x-3 text-xs text-blue-300">
            <Sparkles className="w-4 h-4 text-blue-400 mt-0.5 shrink-0" />
            <div className="space-y-1">
              <span className="font-bold">Sandbox/Offline Signup</span>
              <p className="opacity-90">Creating an account here stores your profile locally in this browser so you can run sandbox reports instantly.</p>
            </div>
          </div>
        )}

        {/* Signup Card */}
        <motion.div 
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-slate-900 border border-slate-800 p-8 rounded-2xl shadow-xl space-y-5"
        >
          {/* Display Errors */}
          {(localError || authError) && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/25 rounded-lg text-rose-300 text-xs flex items-center space-x-2.5">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{localError || authError}</span>
            </div>
          )}

          <form onSubmit={handleRegister} className="space-y-4">
            {/* Full Name */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Full Name</label>
              <div className="relative">
                <input 
                  type="text" 
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Liam Smith"
                  className="w-full bg-slate-950 border border-slate-800 hover:border-slate-700 focus:border-blue-500 rounded-lg py-2.5 pl-10 pr-4 text-sm text-slate-200 placeholder-slate-600 outline-none transition"
                  id="signup-name-input"
                />
                <User className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-600" />
              </div>
            </div>

            {/* Email Address */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Email Address</label>
              <div className="relative">
                <input 
                  type="email" 
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full bg-slate-950 border border-slate-800 hover:border-slate-700 focus:border-blue-500 rounded-lg py-2.5 pl-10 pr-4 text-sm text-slate-200 placeholder-slate-600 outline-none transition"
                  id="signup-email-input"
                />
                <Mail className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-600" />
              </div>
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Password</label>
              <div className="relative">
                <input 
                  type="password" 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full bg-slate-950 border border-slate-800 hover:border-slate-700 focus:border-blue-500 rounded-lg py-2.5 pl-10 pr-4 text-sm text-slate-200 placeholder-slate-600 outline-none transition"
                  id="signup-password-input"
                />
                <Lock className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-600" />
              </div>
            </div>

            {/* Specialty Technical Track */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Target Tech Track</label>
              <div className="relative">
                <select 
                  value={role}
                  onChange={(e) => setRole(e.target.value as InterviewRole)}
                  className="w-full bg-slate-950 border border-slate-800 hover:border-slate-700 focus:border-blue-500 rounded-lg py-2.5 pl-10 pr-4 text-sm text-slate-200 outline-none transition appearance-none cursor-pointer"
                  id="signup-role-selector"
                >
                  <option value="MERN Developer">MERN Developer</option>
                  <option value="Frontend Developer">Frontend Developer</option>
                  <option value="Backend Developer">Backend Developer</option>
                  <option value="React Developer">React Developer</option>
                  <option value="Node.js Developer">Node.js Developer</option>
                </select>
                <Briefcase className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-600 pointer-events-none" />
                <div className="absolute right-3.5 top-4.5 w-0 h-0 border-l-4 border-l-transparent border-r-4 border-r-transparent border-t-4 border-t-slate-500 pointer-events-none" />
              </div>
            </div>

            {/* Submit Button */}
            <button 
              type="submit" 
              disabled={isSubmitting}
              className="w-full bg-blue-600 hover:bg-blue-500 disabled:bg-blue-700 text-white font-semibold py-2.5 rounded-lg text-sm transition flex items-center justify-center space-x-2 shadow-lg shadow-blue-900/20 mt-6 cursor-pointer"
              id="signup-submit-button"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                  <span>Provisioning workspace...</span>
                </>
              ) : (
                <span>Create Account</span>
              )}
            </button>
          </form>
        </motion.div>

        {/* Redirect */}
        <p className="text-center text-xs text-slate-500 mt-6 font-light">
          Already have an account?{" "}
          <Link to="/login" className="text-blue-400 hover:text-blue-300 transition font-semibold" id="toggle-to-login-link">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
