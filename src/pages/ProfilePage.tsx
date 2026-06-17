import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { 
  ArrowLeft, 
  User, 
  Key, 
  Copy, 
  Check, 
  Database, 
  Info, 
  ShieldAlert, 
  Save, 
  Briefcase,
  ExternalLink,
  Sparkles,
  Loader2
} from "lucide-react";
import { InterviewRole } from "../types";
import { motion } from "motion/react";

export default function ProfilePage() {
  const { user, updateProfile, demoMode } = useAuth();

  const [fullName, setFullName] = useState(user?.full_name || "");
  const [role, setRole] = useState<InterviewRole>((user?.role as InterviewRole) || "Frontend Developer");
  
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName) return;

    try {
      setIsSaving(true);
      setSaveSuccess(false);
      const success = await updateProfile({ full_name: fullName, role });
      if (success) {
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 3000);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  const copyToClipboard = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const sqlDDLQuery = `-- Copy and paste this directly into your Supabase SQL Editor:

-- 1. Create User Profiles Table
CREATE TABLE IF NOT EXISTS users_profiles (
  id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  role TEXT NOT NULL DEFAULT 'Frontend Developer',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS for Profiles
ALTER TABLE users_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public profiles are viewable by everyone" ON users_profiles FOR SELECT USING (true);
CREATE POLICY "Users can update their own profile" ON users_profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can insert their own profile" ON users_profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- 2. Create Interviews Table
CREATE TABLE IF NOT EXISTS interviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users ON DELETE CASCADE NOT NULL,
  role TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  total_score INTEGER,
  feedback TEXT,
  metrics JSONB,
  recommendations TEXT[],
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS for Interviews
ALTER TABLE interviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can modify their own interviews" ON interviews 
  FOR ALL USING (auth.uid() = user_id);

-- 3. Create Interview Messages/Chat Table
CREATE TABLE IF NOT EXISTS interview_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  interview_id UUID REFERENCES interviews ON DELETE CASCADE NOT NULL,
  sender TEXT CHECK (sender IN ('user', 'ai')) NOT NULL,
  message TEXT NOT NULL,
  score INTEGER,
  feedback TEXT,
  model_answer TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS for Messages
ALTER TABLE interview_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can modify messages of their own interviews" ON interview_messages
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM interviews 
      WHERE interviews.id = interview_messages.interview_id 
      AND interviews.user_id = auth.uid()
    )
  );`;

  if (!user) return null;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans p-6 md:p-12 relative overflow-x-hidden">
      {/* Background neon orbs */}
      <div className="absolute top-1/4 right-0 w-[400px] h-[400px] bg-blue-500/5 rounded-full blur-[120px] pointer-events-none" />

      <div className="max-w-4xl mx-auto space-y-8 relative z-10" id="profile-container">
        {/* Navigation line */}
        <div className="flex items-center justify-between">
          <Link 
            to="/dashboard" 
            className="inline-flex items-center space-x-2 text-slate-400 hover:text-white text-xs font-semibold transition"
            id="profile-back-to-dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Dashboard</span>
          </Link>
          {demoMode ? (
            <span className="text-[10px] uppercase font-black bg-blue-500/10 text-blue-400 tracking-wider px-2.5 py-1 rounded-full border border-blue-500/20">
              Interactive Demo Mode
            </span>
          ) : (
            <span className="text-[10px] uppercase font-black bg-emerald-500/10 text-emerald-400 tracking-wider px-2.5 py-1 rounded-full border border-emerald-500/20">
              Supabase Cloud Linked
            </span>
          )}
        </div>

        {/* Title area */}
        <div className="space-y-1">
          <h1 className="text-3xl font-sans tracking-tight text-white font-medium">Developer Profile</h1>
          <p className="text-sm text-slate-400">Configure your professional identity settings and integrate database buckets.</p>
        </div>

        {/* Two-Column split: Form and Guide */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Profile form card */}
          <div className="lg:col-span-1 space-y-6">
            <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl space-y-5">
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400 flex items-center space-x-2">
                <User className="w-4 h-4 text-blue-400" />
                <span>Identity Settings</span>
              </h3>

              <form onSubmit={handleUpdate} className="space-y-4">
                {/* Full name field */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Candidate Name</label>
                  <input 
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 hover:border-slate-700 focus:border-blue-500 rounded-lg p-2.5 text-xs text-slate-200 outline-none transition"
                    id="profile-name-input"
                  />
                </div>

                {/* Email (Disabled/Locked) */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Authorized Email</label>
                  <input 
                    type="text"
                    value={user.email}
                    disabled
                    className="w-full bg-slate-950 border border-slate-950 rounded-lg p-2.5 text-xs text-slate-500 outline-none cursor-not-allowed select-all"
                  />
                </div>

                {/* Focus specialization selection */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Target Specialty</label>
                  <div className="relative">
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value as InterviewRole)}
                      className="w-full bg-slate-950 border border-slate-800 hover:border-slate-700 focus:border-blue-500 rounded-lg p-2.5 text-xs text-slate-200 outline-none transition appearance-none cursor-pointer"
                      id="profile-role-select"
                    >
                      <option value="Frontend Developer">Frontend Developer</option>
                      <option value="Backend Developer">Backend Developer</option>
                      <option value="MERN Developer">MERN Developer</option>
                      <option value="React Developer">React Developer</option>
                      <option value="Node.js Developer">Node.js Developer</option>
                    </select>
                    <Briefcase className="absolute right-3.5 top-3.5 w-3.5 h-3.5 text-slate-500 pointer-events-none" />
                  </div>
                </div>

                {/* Feedback flags */}
                {saveSuccess && (
                  <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs rounded-lg flex items-center space-x-2">
                    <Check className="w-3.5 h-3.5" />
                    <span>Profile updated successfully!</span>
                  </div>
                )}

                {/* Save button */}
                <button
                  type="submit"
                  disabled={isSaving || !fullName}
                  className="w-full bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 text-white font-bold rounded-lg text-xs py-2.5 flex items-center justify-center space-x-2 transition shadow-md shadow-blue-900/10 cursor-pointer"
                  id="profile-save-button"
                >
                  {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  <span>Save Profile</span>
                </button>
              </form>
            </div>
          </div>

          {/* Database Integration tutorial cards */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-slate-900 border border-slate-800 p-8 rounded-2xl space-y-6">
              <h3 className="text-sm font-semibold text-white flex items-center space-x-2">
                <Database className="w-4 h-4 text-blue-400" />
                <span>Supabase Cloud Connection Guide</span>
              </h3>
              
              <p className="text-xs text-slate-400 leading-relaxed font-light">
                Securely store all user profiles, interviews, and detailed question critiques in your own database. Connect live storage by following these steps:
              </p>

              {/* Instructions steps list */}
              <div className="space-y-4">
                {/* Step 1 */}
                <div className="flex gap-4">
                  <span className="font-mono text-sm font-extrabold text-blue-500 bg-blue-500/10 w-6 h-6 rounded-full flex items-center justify-center shrink-0">1</span>
                  <div className="space-y-1">
                    <h5 className="text-xs font-semibold text-white">Create a Spase/Supabase database project</h5>
                    <p className="text-[11px] text-slate-400 leading-normal">
                      Sign in to your{" "}
                      <a href="https://supabase.com" target="_blank" rel="noreferrer" className="text-blue-400 hover:underline inline-flex items-center space-x-0.5">
                        <span>Supabase Console</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>{" "}
                      and launch a brand new Postgres database.
                    </p>
                  </div>
                </div>

                {/* Step 2 */}
                <div className="flex gap-4">
                  <span className="font-mono text-sm font-extrabold text-blue-500 bg-blue-500/10 w-6 h-6 rounded-full flex items-center justify-center shrink-0">2</span>
                  <div className="space-y-2 w-full">
                    <h5 className="text-xs font-semibold text-white">Provision SQL tables via migration console</h5>
                    <p className="text-[11px] text-slate-400 leading-normal">
                      Open your Supabase **SQL Editor** panel, paste the structural queries shown below, and click **Run** to generate the required schema and Row Level Security policies.
                    </p>
                    
                    {/* Copyable SQL snippet */}
                    <div className="relative border border-slate-850 bg-slate-950 rounded-xl overflow-hidden mt-2">
                      <div className="flex justify-between items-center py-2 px-4 border-b border-slate-900 text-[10px] text-slate-500 bg-slate-950 font-black">
                        <span>SCHEMA STRUCTURES (SQL DDL)</span>
                        <button
                          onClick={() => copyToClipboard(sqlDDLQuery, 1)}
                          className="flex items-center space-x-1 hover:text-white transition text-[9px] font-bold cursor-pointer"
                        >
                          {copiedIndex === 1 ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedIndex === 1 ? "Copied" : "Copy SQL"}</span>
                        </button>
                      </div>
                      <pre className="p-4 text-[10px] text-slate-400 leading-relaxed overflow-x-auto font-mono max-h-48 text-left">
                        {sqlDDLQuery}
                      </pre>
                    </div>
                  </div>
                </div>

                {/* Step 3 */}
                <div className="flex gap-4">
                  <span className="font-mono text-sm font-extrabold text-blue-500 bg-blue-500/10 w-6 h-6 rounded-full flex items-center justify-center shrink-0">3</span>
                  <div className="space-y-1">
                    <h5 className="text-xs font-semibold text-white">Configure Secrets configurations in AI Studio</h5>
                    <p className="text-[11px] text-slate-400 leading-normal">
                      Copy your Project URL and Anon API key from Supabase's API settings, then navigate to Google AI Studio's **Settings (Gear Icon) &gt; Secrets** panel. Name the keys:
                    </p>
                    <ul className="text-[10px] text-slate-400 list-disc list-inside space-y-1 mt-1 font-mono hover:text-blue-300">
                      <li>VITE_SUPABASE_URL</li>
                      <li>VITE_SUPABASE_ANON_KEY</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
