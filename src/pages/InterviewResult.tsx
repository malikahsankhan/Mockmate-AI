import React, { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { databaseService } from "../lib/databaseService";
import { Interview, InterviewMessage } from "../types";
import { 
  ArrowLeft, 
  Award, 
  HelpCircle, 
  TrendingUp, 
  CheckCircle, 
  RefreshCw, 
  Share2, 
  Layers, 
  Clock, 
  BookOpen, 
  Loader2,
  AlertCircle
} from "lucide-react";
import { motion } from "motion/react";

export default function InterviewResult() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [interview, setInterview] = useState<Interview | null>(null);
  const [messages, setMessages] = useState<InterviewMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (id) {
      loadResultSession();
    }
  }, [id]);

  const loadResultSession = async () => {
    if (!id) return;
    try {
      setLoading(true);
      const data = await databaseService.getInterviewById(id);
      if (!data) {
        setError("Result report database entry not located.");
        setLoading(false);
        return;
      }
      setInterview(data);

      const list = await databaseService.getInterviewMessages(id);
      setMessages(list);
    } catch (err: any) {
      console.error(err);
      setError("Failed to load result payload: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 85) return { text: "text-emerald-400", border: "border-emerald-500/20", bg: "bg-emerald-500/5", glow: "shadow-emerald-500/10" };
    if (score >= 70) return { text: "text-blue-400", border: "border-blue-500/20", bg: "bg-blue-500/10", glow: "shadow-blue-500/10" };
    return { text: "text-amber-400", border: "border-amber-500/20", bg: "bg-amber-500/5", glow: "shadow-amber-500/10" };
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-955 text-slate-100 flex flex-col items-center justify-center p-6 space-y-4">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
        <div className="text-center space-y-1">
          <p className="text-sm font-semibold text-white">Compiling Graded Performance Report...</p>
          <p className="text-xs text-slate-400">Loading metrics, recommendations, and conversational transcript logs.</p>
        </div>
      </div>
    );
  }

  if (error || !interview) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-6 space-y-4">
        <AlertCircle className="w-10 h-10 text-rose-500" />
        <p className="text-sm font-semibold text-white">{error || "Report not found"}</p>
        <Link to="/dashboard" className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs rounded-xl transition">
          Return to Dashboard
        </Link>
      </div>
    );
  }

  const overallScore = interview.total_score || 0;
  const colors = getScoreColor(overallScore);

  // Filter messages into QA sets
  const userAnswers = messages.filter(m => m.sender === "user");
  const aiQuestions = messages.filter(m => m.sender === "ai");

  return (
    <div className="min-h-screen bg-slate-955 text-slate-100 font-sans p-6 md:p-12 relative overflow-x-hidden">
      {/* Background orbs */}
      <div className="absolute top-0 left-1/3 w-[500px] h-[500px] bg-blue-500/5 rounded-full blur-[140px] pointer-events-none" />

      <div className="max-w-5xl mx-auto space-y-8 relative z-10" id="result-container">
        {/* Back Link Row */}
        <div className="flex items-center justify-between">
          <Link 
            to="/dashboard" 
            className="inline-flex items-center space-x-2 text-slate-400 hover:text-white text-xs font-bold transition"
            id="result-back-to-dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Dashboard</span>
          </Link>
          <button 
            onClick={() => window.print()}
            className="px-3.5 py-1.5 text-xs font-semibold bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white rounded-lg transition shrink-0 cursor-pointer"
          >
            Export/Print Report
          </button>
        </div>

        {/* Title Block Header */}
        <div className="space-y-1">
          <span className="text-[10px] uppercase font-bold tracking-widest text-blue-500">Gemini Competency Assessment</span>
          <h1 className="text-3xl font-sans tracking-tight text-white font-medium">Evaluation Scorecard</h1>
          <p className="text-xs text-slate-400">Completed on {new Date(interview.created_at).toLocaleDateString()} for the {interview.role} track.</p>
        </div>

        {/* Main Score & Metrics Split Box Card */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Big Circular Score Display */}
          <div className={`p-8 rounded-2xl border ${colors.bg} ${colors.border} flex flex-col items-center justify-center text-center shadow-lg ${colors.glow}`}>
            <Award className={`w-10 h-10 ${colors.text} mb-3`} />
            <span className="text-[10px] tracking-wider uppercase font-extrabold text-slate-400">CALIBRANT GRADE</span>
            <span className={`text-6xl font-extrabold tracking-tight my-2 ${colors.text}`}>{overallScore}%</span>
            <div className={`mt-2 px-3 py-1.5 rounded-full font-bold text-xs ${colors.text} bg-slate-950/60 border ${colors.border}`}>
              {overallScore >= 85 ? "Distinguished" : overallScore >= 70 ? "Proficient" : "Requires Prep"}
            </div>
          </div>

          {/* Submetrics Breakdown Grid */}
          <div className="md:col-span-2 p-8 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col justify-between">
            <h3 className="font-semibold text-white text-sm flex items-center space-x-2 border-b border-slate-950 pb-3">
              <TrendingUp className="w-4 h-4 text-blue-400" />
              <span>Competency Breakdown</span>
            </h3>

            <div className="space-y-4 pt-4">
              {/* Metric 1 */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-semibold text-slate-300">Technical Knowledge (Depth & Accuracy)</span>
                  <span className="font-bold text-slate-200">{interview.metrics?.technical || 0}%</span>
                </div>
                <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden">
                  <div className="bg-blue-500 h-2 rounded-full transition-all duration-300" style={{ width: `${interview.metrics?.technical || 0}%` }} />
                </div>
              </div>

              {/* Metric 2 */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-semibold text-slate-300">Communication Accuracy (Syntax Articulation)</span>
                  <span className="font-bold text-slate-200">{interview.metrics?.communication || 0}%</span>
                </div>
                <div className="w-full bg-slate-955 h-2 rounded-full overflow-hidden">
                  <div className="bg-blue-500 h-2 rounded-full transition-all duration-300" style={{ width: `${interview.metrics?.communication || 0}%` }} />
                </div>
              </div>

              {/* Metric 3 */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-semibold text-slate-300">Problem Solving Approaches (Handling Edge Cases)</span>
                  <span className="font-bold text-slate-200">{interview.metrics?.problemSolving || 0}%</span>
                </div>
                <div className="w-full bg-slate-955 h-2 rounded-full overflow-hidden">
                  <div className="bg-blue-500 h-2 rounded-full transition-all duration-300" style={{ width: `${interview.metrics?.problemSolving || 0}%` }} />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Executive Summary Area Card */}
        <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
          <h3 className="font-semibold text-white text-sm">AI Agent Executive Summary</h3>
          <p className="text-sm leading-relaxed text-slate-300 font-light">{interview.feedback || "Your complete evaluation scorecard metrics are drafted. Prepare extensively based on the recommendations shown below."}</p>
        </div>

        {/* Actionable Recommendations Columns */}
        {interview.recommendations && interview.recommendations.length > 0 && (
          <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
            <h3 className="font-semibold text-white text-sm">Actionable Technical Recommendations</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {interview.recommendations.map((recText, idx) => (
                <div key={idx} className="p-5 rounded-xl bg-slate-950 border border-slate-900 hover:border-slate-800 transition relative overflow-hidden flex flex-col justify-between">
                  <div className="font-mono text-xs font-black text-blue-500/20 mb-2">REC #{idx + 1}</div>
                  <p className="text-xs text-slate-300 leading-relaxed font-light">{recText}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Detailed Transcript Review Accordion */}
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-white pt-4">Question-by-Question Transcript Review</h2>
          
          <div className="space-y-6">
            {userAnswers.map((uAnswer, idx) => {
              const question = aiQuestions[idx];
              if (!question) return null;

              return (
                <div key={idx} className="bg-slate-900 border border-slate-800 p-6 rounded-2xl space-y-4">
                  {/* Q & Score row */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-950 pb-3">
                    <span className="font-mono text-xs font-bold text-slate-400 uppercase tracking-wider">Question #{idx + 1} ({interview.role})</span>
                    <span className="text-xs px-2 py-0.5 rounded bg-blue-500/10 border border-blue-500/20 text-blue-400 font-bold w-fit">
                      RESPONSE SCORE: {uAnswer.score}%
                    </span>
                  </div>

                  {/* Question Prompt */}
                  <div className="space-y-1">
                    <span className="text-[10px] uppercase font-bold text-slate-500">The Question Placed</span>
                    <p className="text-xs text-slate-300 italic font-light font-sans">{question.message}</p>
                  </div>

                  {/* Your response details */}
                  <div className="space-y-1.5 pt-1">
                    <span className="text-[10px] uppercase font-bold text-blue-400">Your Transcribed Response</span>
                    <p className="text-xs text-slate-200 bg-slate-950 p-4 rounded-xl border border-slate-950 leading-relaxed font-light">{uAnswer.message}</p>
                  </div>

                  {/* Grading Feedback commentary details */}
                  <div className="space-y-1 pt-1">
                    <span className="text-[10px] uppercase font-bold text-slate-500">Calibrant Assessor Critique</span>
                    <p className="text-xs text-slate-400 leading-normal font-light">{uAnswer.feedback}</p>
                  </div>

                  {/* Referential Answer Details */}
                  {uAnswer.model_answer && (
                    <div className="p-4 bg-slate-950 rounded-xl border border-blue-500/10 space-y-1.5">
                      <span className="text-[9px] uppercase tracking-wider font-extrabold text-blue-400 flex items-center space-x-1.5">
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Referential Ideal Model Answer</span>
                      </span>
                      <p className="text-xs text-slate-400 leading-relaxed font-light">{uAnswer.model_answer}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Action Bottom CTA Row */}
        <div className="pt-8 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-slate-500 text-xs text-center sm:text-left">
            <span>Feeling ready to test another specialty category? Select a different track.</span>
          </div>
          <div className="flex gap-3 w-full sm:w-auto">
            <Link 
              to="/setup"
              className="w-full sm:w-auto text-center px-6 py-3.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl transition shadow-lg shadow-blue-900/10 cursor-pointer"
              id="result-another-simulation"
            >
              Start Another Simulation
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
