import React from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { 
  Sparkles, 
  Mic, 
  Volume2, 
  CheckCircle, 
  TrendingUp, 
  Terminal, 
  Layers, 
  Cpu, 
  Database,
  ArrowRight
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 overflow-x-hidden font-sans">
      {/* Background Gradient Orbs */}
      <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-blue-500/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute top-1/3 right-1/4 w-[400px] h-[400px] bg-emerald-500/5 rounded-full blur-[100px] pointer-events-none" />

      {/* Header */}
      <header className="relative border-b border-slate-800 bg-slate-950/80 backdrop-blur-md z-10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-blue-400 flex items-center justify-center shadow-lg shadow-blue-500/25">
              <Terminal className="w-5 h-5 text-slate-950 stroke-[2.5]" />
            </div>
            <span className="text-xl font-bold tracking-tight text-white">MockMate <span className="text-blue-400">AI</span></span>
          </div>
          <nav className="hidden md:flex items-center space-x-8 text-sm font-medium text-slate-450">
            <a href="#features" className="hover:text-white transition">Features</a>
            <a href="#supported-roles" className="hover:text-white transition">Supported Tracks</a>
            <a href="#how-it-works" className="hover:text-white transition">Workflow</a>
          </nav>
          <div className="flex items-center space-x-4">
            {user ? (
              <Link 
                to="/dashboard" 
                className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition shadow-lg shadow-blue-900/20"
                id="header-dashboard-link"
              >
                Go to Dashboard
              </Link>
            ) : (
              <>
                <Link to="/login" className="text-sm font-semibold text-slate-300 hover:text-white px-3 py-2 transition" id="header-login-link">
                  Log in
                </Link>
                <Link 
                  to="/signup" 
                  className="px-4 py-2 text-sm font-semibold text-slate-950 bg-white hover:bg-slate-100 rounded-lg transition"
                  id="header-signup-link"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative pt-20 pb-24 md:pt-32 md:pb-36 px-6 max-w-7xl mx-auto flex flex-col items-center text-center">
        {/* Banner Announcement */}
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-300 text-xs font-semibold mb-8"
        >
          <Sparkles className="w-3.5 h-3.5 text-blue-400" />
          <span>Real-time Speech Synthesis & Grading Enabled</span>
        </motion.div>

        <motion.h1 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="text-4xl md:text-6xl font-sans font-medium tracking-tight text-white max-w-4xl leading-tight"
        >
          Ace Your Next Technical Interview With <span className="bg-gradient-to-r from-blue-400 via-slate-200 to-blue-300 bg-clip-text text-transparent italic">MockMate AI</span>
        </motion.h1>

        <motion.p 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="mt-6 text-lg md:text-xl text-slate-400 max-w-2xl font-light"
        >
          The ultimate speech-enabled AI simulator that asks role-specific technical questions, listens to your voice answers, and gives you instant scores and actionable career reports.
        </motion.p>

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4 w-full sm:w-auto"
        >
          <Link 
            to={user ? "/dashboard" : "/signup"}
            className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-8 py-4 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-xl transition duration-200 shadow-xl shadow-blue-900/20"
            id="hero-cta-start"
          >
            <span>Practice For Free</span>
            <ArrowRight className="w-4 h-4 text-white" />
          </Link>
          <a
            href="#supported-roles"
            className="w-full sm:w-auto inline-flex items-center justify-center px-8 py-4 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-305 font-semibold rounded-xl transition"
          >
            Explore Active Tracks
          </a>
        </motion.div>
      </section>

      {/* Feature Bento Grid */}
      <section id="features" className="py-20 px-6 border-t border-slate-800 bg-slate-950/20 max-w-7xl mx-auto">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h2 className="text-xs font-bold uppercase tracking-widest text-blue-500">Intelligent Features</h2>
          <p className="text-3xl md:text-4xl font-sans mt-3 text-white tracking-tight">Everything you need to bypass interview anxiety</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Feature 1 */}
          <div className="md:col-span-2 p-8 rounded-2xl bg-slate-905 border border-slate-800 hover:border-blue-500/50 transition-all flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="space-y-4 max-w-md">
              <div className="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
                <Mic className="w-6 h-6 text-blue-400" />
              </div>
              <h3 className="text-xl font-bold text-white">Interactive Voice Inputs</h3>
              <p className="text-sm text-slate-400">Speak naturally! Our browser Speech Recognition API transcribes your answers as you talk, building realistic conversational stamina.</p>
            </div>
            <div className="p-4 bg-slate-950/50 border border-slate-800 rounded-xl space-y-2 w-full max-w-xs font-mono text-xs text-blue-300">
              <div className="flex items-center justify-between border-b border-slate-800 pb-1 text-[10px] text-slate-500 font-bold">
                <span>SPEECH STATE</span>
                <span className="text-emerald-400 animate-pulse">● RECORDING</span>
              </div>
              <p className="text-slate-300">"We use hooks like useEffect to synchronize external storage hooks..."</p>
            </div>
          </div>

          {/* Feature 2 */}
          <div className="p-8 rounded-2xl bg-slate-905 border border-slate-800 hover:border-blue-500/50 transition-all space-y-4">
            <div className="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
              <Volume2 className="w-6 h-6 text-blue-400" />
            </div>
            <h3 className="text-xl font-bold text-white">Speech Synthesis Sound</h3>
            <p className="text-sm text-slate-400">Listen to the AI Interviewer present technical queries out loud, mirroring live online panels precisely.</p>
          </div>

          {/* Feature 3 */}
          <div className="p-8 rounded-2xl bg-slate-905 border border-slate-800 hover:border-blue-500/50 transition-all space-y-4">
            <div className="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
              <TrendingUp className="w-6 h-6 text-blue-400" />
            </div>
            <h3 className="text-xl font-bold text-white">Intelligent Score grading</h3>
            <p className="text-sm text-slate-400">Get granular feedback with percentage scores, detailed breakdowns of missed keywords, and a bulleted model ideal answer.</p>
          </div>

          {/* Feature 4 */}
          <div className="md:col-span-2 p-8 rounded-2xl bg-slate-905 border border-slate-800 hover:border-blue-500/50 transition-all flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="space-y-4 max-w-md">
              <div className="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
                <Cpu className="w-6 h-6 text-blue-400" />
              </div>
              <h3 className="text-xl font-bold text-white">Full-Stack Career Insights</h3>
              <p className="text-sm text-slate-400">Obtain actionable skill summaries graded on Technical Foundation, Communication Accuracy, and Problem Solving. Read concrete advice to optimize your answers.</p>
            </div>
            <div className="p-4 bg-slate-950 border border-slate-803 rounded-xl space-y-3 w-full max-w-xs text-xs">
              <div className="flex justify-between items-center text-[10px] text-slate-500 font-bold">
                <span>SUB-METRICS</span><span>SCORE 84%</span>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-300">
                  <span>Technical Knowledge</span><span>88%</span>
                </div>
                <div className="w-full bg-slate-900 h-1 rounded-full"><div className="bg-blue-500 h-1 rounded-full" style={{ width: "88%" }}></div></div>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-300">
                  <span>Communication</span><span>80%</span>
                </div>
                <div className="w-full bg-slate-900 h-1 rounded-full"><div className="bg-blue-500 h-1 rounded-full" style={{ width: "80%" }}></div></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Supported Roles */}
      <section id="supported-roles" className="py-20 px-6 max-w-7xl mx-auto">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h2 className="text-xs font-bold uppercase tracking-widest text-blue-500">Interview Tracks</h2>
          <p className="text-3xl md:text-4xl mt-3 text-white tracking-tight">Tailored tracks for core software disciplines</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[
            { name: "MERN Developer", desc: "React, MongoDB, Node, Express integration flows.", icon: Layers },
            { name: "Frontend Developer", desc: "HTML/JS, client-state, performance, and CSS layouts.", icon: Sparkles },
            { name: "Backend Developer", desc: "System design, SQL vs NoSQL, connections, API scaling.", icon: Database },
            { name: "React Developer", desc: "Reconciliation, hooks, Server Components, and context.", icon: Cpu },
            { name: "Node.js Developer", desc: "Event loops, clusters, streams, and worker threads.", icon: Terminal }
          ].map((roleObj, i) => (
            <div key={i} className="p-6 rounded-xl bg-slate-900/50 border border-slate-800 hover:border-blue-500/50 transition flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="w-10 h-10 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
                  <roleObj.icon className="w-5 h-5 text-blue-400" />
                </div>
                <h4 className="font-semibold text-white pt-2">{roleObj.name}</h4>
                <p className="text-xs text-slate-400 leading-relaxed">{roleObj.desc}</p>
              </div>
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500">Active</span>
            </div>
          ))}
        </div>
      </section>

      {/* Workflow Timeline */}
      <section id="how-it-works" className="py-20 px-6 border-t border-slate-800 bg-slate-950/20 max-w-7xl mx-auto">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h2 className="text-xs font-bold uppercase tracking-widest text-blue-500">Simple Onboarding</h2>
          <p className="text-3xl md:text-4xl mt-3 text-white tracking-tight">How MockMate AI works</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {[
            { step: "01", title: "Formulate Profile", desc: "Sign up and select your target software track to direct the evaluation models." },
            { step: "02", title: "Select Difficulty", desc: "Configure your level from Easy, Medium or Hard to refine structural concepts." },
            { step: "03", title: "Interactive Room", desc: "Answer consecutive technical challenges via keyboard typing or direct voice recording." },
            { step: "04", title: "Scorecard Report", desc: "Whip up an interactive career feedback card detailing structural scores and advices." }
          ].map((flow, idx) => (
            <div key={idx} className="relative p-6 rounded-xl border border-slate-800 bg-slate-900/50 flex flex-col space-y-3 hover:border-blue-500/50 transition">
              <span className="font-mono text-3xl font-extrabold text-blue-500/20">{flow.step}</span>
              <h5 className="font-semibold text-white">{flow.title}</h5>
              <p className="text-xs text-slate-400 leading-relaxed">{flow.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800 py-12 px-6 text-center text-slate-500 text-xs">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center space-x-2">
            <div className="w-6 h-6 rounded-md bg-blue-600 flex items-center justify-center">
              <Terminal className="w-3.5 h-3.5 text-slate-950 stroke-[3]" />
            </div>
            <span className="font-semibold text-white">MockMate AI</span>
          </div>
          <p>© 2026 MockMate AI. Built natively for technical development preparation and engineering calibration.</p>
        </div>
      </footer>
    </div>
  );
}
