import React, { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { databaseService } from "../lib/databaseService";
import { InterviewRole, InterviewDifficulty } from "../types";
import { InterviewLanguage } from "../lib/interviewLanguage";
import { 
  ArrowLeft, 
  Terminal, 
  Sparkles, 
  Volume2, 
  Mic, 
  Layers, 
  Database, 
  Cpu, 
  Play, 
  Loader2,
  AlertCircle,
  Globe
} from "lucide-react";
import { motion } from "motion/react";

export default function InterviewSetup() {
  const { user, demoMode } = useAuth();
  const navigate = useNavigate();

  // Pick track defaults matching user profile
  const [role, setRole] = useState<InterviewRole>(
    (user?.role as InterviewRole) || "Frontend Developer"
  );
  const [difficulty, setDifficulty] = useState<InterviewDifficulty>("Medium");
  const [useVoiceOutput, setUseVoiceOutput] = useState(true);
  const [useVoiceInput, setUseVoiceInput] = useState(true);
  const [language, setLanguage] = useState<InterviewLanguage>("en");
  const [aiStatus, setAiStatus] = useState<"checking" | "active" | "demo-mode">("checking");
  const [isLaunching, setIsLaunching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rolesList: { name: InterviewRole; icon: any; color: string; desc: string }[] = [
    { name: "Frontend Developer", icon: Sparkles, color: "from-blue-500/20 to-sky-500/10 text-blue-400", desc: "HTML/CSS, JS structures, framework states, and browser paint events." },
    { name: "Backend Developer", icon: Database, color: "from-amber-500/20 to-orange-500/10 text-amber-400", desc: "System structures, connection limits, relational DB architectures, and server loops." },
    { name: "MERN Developer", icon: Layers, color: "from-teal-500/20 to-emerald-500/10 text-teal-400", desc: "Express routing pipelines, MongoDB aggregates, and full-stack API integration." },
    { name: "React Developer", icon: Cpu, color: "from-cyan-500/20 to-sky-500/10 text-cyan-400", desc: "Fiber reconciliation, state hooks dependencies, Server Components, and memory." },
    { name: "Node.js Developer", icon: Terminal, color: "from-purple-500/20 to-fuchsia-500/10 text-purple-400", desc: "Asynchronous loops, backpressures, child threads, worker pools, and caching." }
  ];

  useEffect(() => {
    fetch("/api/config")
      .then((res) => res.json())
      .then((config) => setAiStatus(config.status === "active" || config.hasGemini || config.hasGroq ? "active" : "demo-mode"))
      .catch(() => setAiStatus("demo-mode"));
  }, []);

  const handleLaunch = async () => {
    if (!user) return;
    try {
      setError(null);
      setIsLaunching(true);

      // Create new interview session
      const interview = await databaseService.createInterview(user.id, role, difficulty);

      // Save voice and language preferences to localStorage so room picks them up
      localStorage.setItem(`voice_out_${interview.id}`, String(useVoiceOutput));
      localStorage.setItem(`voice_in_${interview.id}`, String(useVoiceInput));
      localStorage.setItem(`language_${interview.id}`, language);

      // Route directly to screen room
      navigate(`/interview/${interview.id}`);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to launch interview session. Please try again.");
      setIsLaunching(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans p-6 md:p-12 relative overflow-x-hidden">
      {/* Background neon blobs */}
      <div className="absolute top-10 right-10 w-[400px] h-[400px] bg-blue-500/5 rounded-full blur-[100px] pointer-events-none" />

      <div className="max-w-4xl mx-auto space-y-8 relative z-10" id="setup-container">
        {/* Navigation line */}
        <div className="flex items-center justify-between">
          <Link 
            to="/dashboard" 
            className="inline-flex items-center space-x-2 text-slate-400 hover:text-white text-xs font-semibold transition"
            id="setup-back-to-dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Dashboard</span>
          </Link>
          <div className="flex items-center gap-2">
            {demoMode && (
              <span className="text-[10px] uppercase font-black bg-blue-500/10 text-blue-400 tracking-wider px-2.5 py-1 rounded-full border border-blue-500/20">
                Interactive Demo Sandbox
              </span>
            )}
            <span className={`text-[10px] uppercase font-black tracking-wider px-2.5 py-1 rounded-full border ${
              aiStatus === "active"
                ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                : "bg-amber-500/10 text-amber-300 border-amber-500/20"
            }`}>
              {aiStatus === "checking" ? "Checking AI" : aiStatus === "active" ? "AI Active" : "Fallback Demo Mode"}
            </span>
          </div>
        </div>

        {/* Title area */}
        <div className="space-y-2">
          <h1 className="text-3xl font-sans tracking-tight text-white font-medium">Configure Simulation</h1>
          <p className="text-sm text-slate-400">Tailor the simulator's prompts to replicate target hiring conditions.</p>
        </div>

        {/* Display Error Card */}
        {error && (
          <div className="p-4 bg-rose-500/10 border border-rose-500/25 rounded-xl text-rose-300 text-sm flex items-center space-x-3">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Track / Role selection cards */}
        <div className="space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">Step 1: Select Your Interview Track</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {rolesList.map((item) => {
              const Icon = item.icon;
              const isSelected = role === item.name;

              return (
                <button
                  key={item.name}
                  onClick={() => setRole(item.name)}
                  className={`p-5 rounded-2xl border text-left flex flex-col justify-between space-y-4 transition-all duration-200 group relative overflow-hidden cursor-pointer ${
                    isSelected 
                      ? "bg-slate-900 border-blue-500 shadow-lg shadow-blue-900/5" 
                      : "bg-slate-900/35 border-slate-800 hover:bg-slate-900/60 hover:border-slate-700"
                  }`}
                  id={`role-btn-${item.name.replace(/\s+/g, "-").toLowerCase()}`}
                >
                  <div className="space-y-2">
                    <div className={`w-9 h-9 rounded-lg bg-gradient-to-tr ${item.color} flex items-center justify-center border border-blue-500/10`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <h4 className="font-bold text-sm text-white pt-1">{item.name}</h4>
                    <p className="text-[11px] text-slate-400 leading-normal font-light">{item.desc}</p>
                  </div>
                  {isSelected && (
                    <span className="absolute top-4 right-4 w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Difficulty Selection Column */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-4">
          {/* Difficulty Cards */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">Step 2: Select Difficulty Level</h3>
            
            <div className="grid grid-cols-3 gap-3">
              {(["Easy", "Medium", "Hard"] as InterviewDifficulty[]).map((level) => {
                const isSelected = difficulty === level;
                return (
                  <button
                    key={level}
                    onClick={() => setDifficulty(level)}
                    className={`py-3.5 px-2 rounded-xl text-xs font-semibold border transition cursor-pointer text-center ${
                      isSelected 
                        ? "bg-blue-600 text-white border-blue-500 shadow-md shadow-blue-900/10" 
                        : "bg-slate-900/40 border-slate-800 hover:bg-slate-900 hover:border-slate-700 text-slate-350"
                    }`}
                    id={`diff-btn-${level.toLowerCase()}`}
                  >
                    {level}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-slate-500 leading-relaxed font-light">
              {difficulty === "Easy" && "Focuses on common language trivia, core framework syntax, and simple API uses."}
              {difficulty === "Medium" && "Challenges your state patterns, layout triggers, connections, and basic system tradeoffs."}
              {difficulty === "Hard" && "Requires depth in runtime memory bounds, worker queues, stream optimizations, and architectural lifecycles."}
            </p>
          </div>

          {/* Voice Synthesis Configs */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">Step 3: Interactive Accessibility</h3>
            
            <div className="space-y-3 bg-slate-900/20 border border-slate-800 p-5 rounded-2xl">
              {/* Voice Output (SpeechSynthesis) */}
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <div className="flex items-center space-x-2">
                    <Volume2 className="w-4 h-4 text-slate-400" />
                    <span className="text-xs font-bold text-slate-200">Browser Voice Output</span>
                  </div>
                  <p className="text-[10px] text-slate-500 max-w-[240px]">AI asks queries aloud using SpeechSynthesis.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setUseVoiceOutput(!useVoiceOutput)}
                  className={`w-10 h-6.5 rounded-full p-1.5 transition-all duration-200 ${useVoiceOutput ? "bg-blue-600" : "bg-slate-800"}`}
                  id="toggle-voice-output"
                >
                  <div className={`w-3.5 h-3.5 bg-white rounded-full transition-all duration-200 ${useVoiceOutput ? "translate-x-3.5" : "translate-x-0"}`} />
                </button>
              </div>

              {/* Voice Input (SpeechRecognition) */}
              <div className="flex items-center justify-between border-t border-slate-800 pt-3">
                <div className="space-y-0.5">
                  <div className="flex items-center space-x-2">
                    <Mic className="w-4 h-4 text-slate-400" />
                    <span className="text-xs font-bold text-slate-200">Browser Voice Input</span>
                  </div>
                  <p className="text-[10px] text-slate-500 max-w-[240px]">Speak your answers aloud using SpeechRecognition.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setUseVoiceInput(!useVoiceInput)}
                  className={`w-10 h-6.5 rounded-full p-1.5 transition-all duration-200 ${useVoiceInput ? "bg-blue-600" : "bg-slate-800"}`}
                  id="toggle-voice-input"
                >
                  <div className={`w-3.5 h-3.5 bg-white rounded-full transition-all duration-200 ${useVoiceInput ? "translate-x-3.5" : "translate-x-0"}`} />
                </button>
              </div>

              {/* Language Selection */}
              <div className="flex items-center justify-between border-t border-slate-800 pt-3">
                <div className="space-y-0.5">
                  <div className="flex items-center space-x-2">
                    <Globe className="w-4 h-4 text-slate-400" />
                    <span className="text-xs font-bold text-slate-200">Interview Language</span>
                  </div>
                  <p className="text-[10px] text-slate-500 max-w-[240px]">Conduct interview and voice assessment in English, Hindi, or Urdu.</p>
                </div>
                <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800 shadow-inner">
                  <button
                    type="button"
                    onClick={() => setLanguage("en")}
                    className={`px-3 py-1.5 text-[10px] font-bold rounded-lg transition-all duration-150 cursor-pointer ${
                      language === "en" 
                        ? "bg-blue-600 text-white shadow-sm" 
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                    id="lang-btn-en"
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => setLanguage("hi")}
                    className={`px-3 py-1.5 text-[10px] font-bold rounded-lg transition-all duration-150 cursor-pointer ${
                      language === "hi" 
                        ? "bg-blue-600 text-white shadow-sm" 
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                    id="lang-btn-hi"
                  >
                    Hindi
                  </button>
                  <button
                    type="button"
                    onClick={() => setLanguage("ur")}
                    className={`px-3 py-1.5 text-[10px] font-bold rounded-lg transition-all duration-150 cursor-pointer ${
                      language === "ur"
                        ? "bg-blue-600 text-white shadow-sm"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                    id="lang-btn-ur"
                  >
                    Urdu
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Launch button */}
        <div className="pt-6 border-t border-slate-800 flex justify-end">
          <button
            onClick={handleLaunch}
            disabled={isLaunching}
            className="inline-flex items-center space-x-2.5 px-8 py-3.5 bg-blue-600 hover:bg-blue-500 disabled:bg-blue-700 text-white font-bold text-sm rounded-xl transition shadow-lg shadow-blue-900/20 cursor-pointer"
            id="launch-interview-button"
          >
            {isLaunching ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-white" />
                <span>Launching AI Sandbox Container...</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 text-white fill-current" />
                <span>Begin Simulator Session</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
