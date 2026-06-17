import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Terminal, Lock, Mail, Loader2, Sparkles, AlertCircle } from "lucide-react";
import { motion } from "motion/react";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const { signIn, error: authError, demoMode } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!email || !password) {
      setLocalError("Please enter both email and password.");
      return;
    }

    setIsSubmitting(true);
    const success = await signIn(email, password);
    setIsSubmitting(false);

    if (success) {
      navigate("/dashboard");
    }
  };

  const handleQuickDemoSession = async () => {
    setLocalError(null);
    setIsSubmitting(true);
    const success = await signIn("demo@mockmate.ai", "demopassword");
    setIsSubmitting(false);
    if (success) {
      navigate("/dashboard");
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center px-4 relative">
      {/* Background radial glow */}
      <div className="absolute w-[500px] h-[500px] rounded-full bg-blue-500/5 blur-[120px] pointer-events-none" />

      <div className="w-full max-w-md" id="login-container">
        {/* Brand logo header */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center space-x-2 mb-4">
            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
              <Terminal className="w-5 h-5 text-slate-950 stroke-[2.5]" />
            </div>
            <span className="text-xl font-bold tracking-tight text-white">MockMate AI</span>
          </Link>
          <h2 className="text-2xl font-bold text-white">Welcome back</h2>
          <p className="text-slate-400 text-sm mt-1">Authenticate to access your interview simulator</p>
        </div>

        {/* Demo Mode Notice Box */}
        {demoMode && (
          <div className="mb-6 p-4 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-start space-x-3 text-xs text-blue-300">
            <Sparkles className="w-4 h-4 text-blue-400 mt-0.5 shrink-0" />
            <div className="space-y-1">
              <span className="font-bold">Sandbox Mode Active</span>
              <p className="opacity-90">No real credentials needed. You can log in with any email, or click our Quick Access demo button below.</p>
            </div>
          </div>
        )}

        {/* Login Card */}
        <motion.div 
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-slate-900 border border-slate-800 p-8 rounded-2xl shadow-xl space-y-6"
        >
          {/* Output Errors */}
          {(localError || authError) && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/25 rounded-lg text-rose-300 text-xs flex items-center space-x-2.5">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{localError || authError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Email Field */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Email Address</label>
              <div className="relative">
                <input 
                  type="email" 
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full bg-slate-950 border border-slate-800 hover:border-slate-700 focus:border-blue-500 rounded-lg py-2.5 pl-10 pr-4 text-sm text-slate-200 placeholder-slate-600 outline-none transition"
                  id="login-email-input"
                />
                <Mail className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-600" />
              </div>
            </div>

            {/* Password Field */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <label className="text-xs font-semibold text-slate-300">Password</label>
              </div>
              <div className="relative">
                <input 
                  type="password" 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-slate-950 border border-slate-800 hover:border-slate-700 focus:border-blue-500 rounded-lg py-2.5 pl-10 pr-4 text-sm text-slate-200 placeholder-slate-600 outline-none transition"
                  id="login-password-input"
                />
                <Lock className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-600" />
              </div>
            </div>

            {/* Submit Button */}
            <button 
              type="submit" 
              disabled={isSubmitting}
              className="w-full bg-blue-600 hover:bg-blue-500 disabled:bg-blue-700 text-white font-semibold py-2.5 rounded-lg text-sm transition flex items-center justify-center space-x-2 shadow-lg shadow-blue-900/20 cursor-pointer"
              id="login-submit-button"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                  <span>Validating session...</span>
                </>
              ) : (
                <span>Log In</span>
              )}
            </button>
          </form>

          {/* Quick Access Demo Divider */}
          <div className="relative flex items-center justify-center my-4">
            <div className="w-full bg-slate-800 h-px"></div>
            <span className="absolute bg-slate-900 border border-slate-800 px-3 text-[10px] uppercase tracking-wider font-bold text-slate-500">Fast Sandbox Access</span>
          </div>

          <button 
            type="button"
            onClick={handleQuickDemoSession}
            disabled={isSubmitting}
            className="w-full bg-slate-950 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 text-blue-400 hover:text-blue-300 font-semibold py-2.5 rounded-lg text-xs transition flex items-center justify-center space-x-2 cursor-pointer"
            id="login-demo-button"
          >
            <Sparkles className="w-3.5 h-3.5 text-blue-400" />
            <span>Instant Demo Room (bypass credentials)</span>
          </button>
        </motion.div>

        {/* Footer info link */}
        <p className="text-center text-xs text-slate-500 mt-6 font-light">
          Don't have an account?{" "}
          <Link to="/signup" className="text-blue-400 hover:text-blue-300 transition font-semibold" id="toggle-to-signup-link">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
