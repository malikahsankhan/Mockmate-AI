import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { databaseService } from "../lib/databaseService";
import { Interview } from "../types";
import { 
  Plus, 
  Trash2, 
  Calendar, 
  ChevronRight, 
  Award, 
  Activity, 
  Play, 
  LogOut, 
  User, 
  Clock, 
  ShieldAlert,
  Loader2,
  Briefcase
} from "lucide-react";
import { motion } from "motion/react";

export default function Dashboard() {
  const { user, signOut } = useAuth();
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDeletingId, setIsDeletingId] = useState<string | null>(null);
  
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      loadInterviews();
    }
  }, [user]);

  const loadInterviews = async () => {
    if (!user) return;
    try {
      setLoading(true);
      const list = await databaseService.getInterviews(user.id);
      setInterviews(list);
    } catch (err) {
      console.error("Failed to load interviews:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!window.confirm("Are you sure you want to delete this interview record?")) return;

    try {
      setIsDeletingId(id);
      const success = await databaseService.deleteInterview(id);
      if (success) {
        setInterviews(prev => prev.filter(item => item.id !== id));
      }
    } catch (err) {
      console.error("Failed to delete:", err);
    } finally {
      setIsDeletingId(null);
    }
  };

  // Compute overall stats
  const completedInterviews = interviews.filter(i => i.total_score !== undefined);
  const totalCompleted = completedInterviews.length;
  const avgScore = totalCompleted > 0 
    ? Math.round(completedInterviews.reduce((acc, curr) => acc + (curr.total_score || 0), 0) / totalCompleted)
    : 0;

  // Aggregate sub-metrics for visual progression lines
  const avgMetrics = {
    technical: totalCompleted > 0 
      ? Math.round(completedInterviews.reduce((acc, curr) => acc + (curr.metrics?.technical || 0), 0) / totalCompleted)
      : 0,
    communication: totalCompleted > 0 
      ? Math.round(completedInterviews.reduce((acc, curr) => acc + (curr.metrics?.communication || 0), 0) / totalCompleted)
      : 0,
    problemSolving: totalCompleted > 0 
      ? Math.round(completedInterviews.reduce((acc, curr) => acc + (curr.metrics?.problemSolving || 0), 0) / totalCompleted)
      : 0
  };

  const getScoreColor = (score: number) => {
    if (score >= 85) return { bg: "bg-emerald-500/10", border: "border-emerald-500/20", text: "text-emerald-400" };
    if (score >= 70) return { bg: "bg-blue-500/10", border: "border-blue-500/20", text: "text-blue-400" };
    return { bg: "bg-amber-500/10", border: "border-amber-500/20", text: "text-amber-400" };
  };

  const handleLogout = async () => {
    await signOut();
    navigate("/login");
  };

  if (!user) return null;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans" id="dashboard-viewport">
      {/* Main Bar Navigation */}
      <nav className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-blue-600 to-blue-400 flex items-center justify-center">
              <Plus className="w-4 h-4 text-slate-950 stroke-[3]" />
            </div>
            <span className="font-bold tracking-tight text-white">MockMate AI</span>
          </div>

          <div className="flex items-center space-x-4">
            <Link 
              to="/profile" 
              className="px-3 py-1.5 text-xs font-semibold hover:bg-slate-900 rounded-lg text-slate-300 hover:text-white transition flex items-center space-x-1"
              id="navigation-profile-link"
            >
              <User className="w-3.5 h-3.5 text-slate-400" />
              <span>{user.full_name}</span>
            </Link>
            <button 
              onClick={handleLogout}
              className="px-3 py-1.5 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white rounded-lg transition flex items-center space-x-1.5 cursor-pointer"
              id="navigation-signout"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Log Out</span>
            </button>
          </div>
        </div>
      </nav>

      {/* Dashboard container */}
      <main className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        {/* Profile Card Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-slate-900/50 border border-slate-800 p-8 rounded-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-[300px] h-full bg-gradient-to-l from-blue-500/5 to-transparent pointer-events-none" />
          <div className="space-y-2">
            <div className="flex items-center space-x-2">
              <Briefcase className="w-4 h-4 text-blue-400" />
              <span className="text-xs font-bold text-blue-400 uppercase tracking-widest">{user.role || "Frontend Developer"} Specialization</span>
            </div>
            <h1 className="text-3xl font-sans tracking-tight text-white font-medium">Hello, {user.full_name || "Developer"}</h1>
            <p className="text-sm text-slate-400">Train with direct AI interview rooms to practice real software developer queries.</p>
          </div>
          <div>
            <Link 
              to="/setup" 
              className="inline-flex items-center space-x-2 px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl transition shadow-lg shadow-blue-900/20 w-fit"
              id="dashboard-cta-start"
            >
              <Play className="w-4 h-4 text-white fill-current" />
              <span>Start New Interview Simulation</span>
            </Link>
          </div>
        </div>

        {/* Stats and Metrics Bento Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Practice Summary Scorecard */}
          <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl flex flex-col justify-between">
            <div className="flex justify-between items-start">
              <span className="text-xs font-bold text-slate-400">Interview Sessions</span>
              <Award className="w-4 h-4 text-blue-400" />
            </div>
            <div className="my-4">
              <span className="text-4xl font-bold text-white">{totalCompleted}</span>
              <span className="text-xs text-slate-500 ml-1">completed / {interviews.length} total</span>
            </div>
            <p className="text-xs text-slate-400">Practice continuously to gather broader assessment metrics.</p>
          </div>

          {/* Average Performance Scorecard */}
          <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl flex flex-col justify-between">
            <div className="flex justify-between items-start">
              <span className="text-xs font-bold text-slate-400">Average Performance</span>
              <Activity className="w-4 h-4 text-blue-400" />
            </div>
            <div className="my-4 flex items-baseline">
              <span className="text-4xl font-bold text-white">{avgScore}%</span>
              <span className={`text-xs ml-2 px-2 py-0.5 rounded-full ${avgScore >= 80 ? "bg-emerald-500/10 text-emerald-400" : avgScore >= 60 ? "bg-blue-500/10 text-blue-400" : "bg-slate-800 text-slate-450"}`}>
                {avgScore >= 80 ? "Excellent" : avgScore >= 60 ? "Competent" : "Needs Review"}
              </span>
            </div>
            <p className="text-xs text-slate-400">Aggregated from all technical answers evaluated by Gemini.</p>
          </div>

          {/* Core Submetrics Breakdown */}
          <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">Aggregated Competencies</h3>
            
            <div className="space-y-3 pt-1">
              {/* Metric 1 */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-bold text-slate-300">
                  <span>Technical Foundations</span>
                  <span>{avgMetrics.technical}%</span>
                </div>
                <div className="w-full bg-slate-950 h-1.5 rounded-full">
                  <div className="bg-blue-500 h-1.5 rounded-full transition-all" style={{ width: `${avgMetrics.technical || 1}%` }} />
                </div>
              </div>

              {/* Metric 2 */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-bold text-slate-300">
                  <span>Communication Clarity</span>
                  <span>{avgMetrics.communication}%</span>
                </div>
                <div className="w-full bg-slate-950 h-1.5 rounded-full">
                  <div className="bg-blue-500 h-1.5 rounded-full transition-all" style={{ width: `${avgMetrics.communication || 1}%` }} />
                </div>
              </div>

              {/* Metric 3 */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-bold text-slate-300">
                  <span>Problem Solving Edge-cases</span>
                  <span>{avgMetrics.problemSolving}%</span>
                </div>
                <div className="w-full bg-slate-950 h-1.5 rounded-full">
                  <div className="bg-blue-500 h-1.5 rounded-full transition-all" style={{ width: `${avgMetrics.problemSolving || 1}%` }} />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* History List Table Component */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">Your Interview History</h2>
            <button 
              onClick={loadInterviews}
              className="text-xs text-blue-400 hover:text-blue-300 transition"
            >
              Refresh Table
            </button>
          </div>

          {loading ? (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-16 flex flex-col items-center justify-center space-y-2">
              <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
              <p className="text-xs text-slate-400 font-medium">Reconciling records...</p>
            </div>
          ) : interviews.length === 0 ? (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-16 text-center space-y-4">
              <div className="w-12 h-12 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center mx-auto text-slate-550">
                <Clock className="w-6 h-6" />
              </div>
              <div className="space-y-1 max-w-sm mx-auto">
                <h3 className="text-sm font-semibold text-white">No interviews completed yet</h3>
                <p className="text-xs text-slate-400 leading-relaxed">Prepare yourself for live tech queries by initiating your very first AI interview container.</p>
              </div>
              <Link 
                to="/setup" 
                className="inline-flex px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-lg transition"
                id="empty-state-cta"
              >
                Initiate First Interview
              </Link>
            </div>
          ) : (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden divide-y divide-slate-800/40">
              {interviews.map((item) => {
                const isConfiguredResult = item.total_score !== undefined;
                const matchColors = isConfiguredResult ? getScoreColor(item.total_score!) : null;

                return (
                  <Link 
                    key={item.id} 
                    to={isConfiguredResult ? `/result/${item.id}` : `/interview/${item.id}`}
                    className="block p-5 hover:bg-slate-900/40 transition group"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-start space-x-4">
                        <div className="p-2.5 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-center group-hover:border-blue-500/50 transition shadow-inner">
                          <Plus className="w-5 h-5 text-blue-400 stroke-[2]" />
                        </div>
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-white group-hover:text-amber-500 transition-colors duration-200">{item.role}</span>
                            <span className="text-[10px] uppercase tracking-wider bg-slate-950 border border-slate-800 px-2 py-0.5 rounded font-black text-slate-400">{item.difficulty}</span>
                          </div>
                          <div className="flex items-center space-x-3 text-xs text-slate-500">
                            <span className="flex items-center space-x-1">
                              <Calendar className="w-3.5 h-3.5 shrink-0" />
                              <span>{new Date(item.created_at).toLocaleDateString()}</span>
                            </span>
                            {!isConfiguredResult && (
                              <span className="text-amber-405 bg-amber-400/5 px-2 py-0.5 rounded text-[10px] font-bold animate-pulse">Session Ongoing</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-4 border-t border-slate-800/40 sm:border-0 pt-3 sm:pt-0">
                        {isConfiguredResult ? (
                          <div className="flex items-center space-x-3">
                            <div className={`px-3 py-1 rounded-lg border flex flex-col items-center ${matchColors?.bg} ${matchColors?.border}`}>
                              <span className={`text-md font-extrabold tracking-tight ${matchColors?.text}`}>{item.total_score}%</span>
                              <span className="text-[8px] uppercase tracking-wider text-slate-500">GEMINI SCORE</span>
                            </div>
                            <button 
                              onClick={(e) => handleDelete(item.id, e)}
                              disabled={isDeletingId === item.id}
                              className="p-1.5 text-slate-600 hover:text-rose-400 rounded hover:bg-rose-500/10 transition cursor-pointer"
                              title="Delete Record"
                            >
                              {isDeletingId === item.id ? (
                                <Loader2 className="w-4 h-4 animate-spin text-rose-400" />
                              ) : (
                                <Trash2 className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-blue-400 font-semibold group-hover:translate-x-1 transition flex items-center space-x-1">
                            <span>Resume Setup</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
