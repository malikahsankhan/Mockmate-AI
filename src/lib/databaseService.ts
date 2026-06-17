import { supabase, isSupabaseConfigured } from "./supabaseClient";
import { Interview, InterviewMessage, UserProfile, InterviewRole, InterviewDifficulty } from "../types";

// Simulated database helpers in LocalStorage for Demo Mode
const STORAGE_PREFIX = "mockmate_";

const loadLocal = <T>(key: string, defaultValue: T): T => {
  try {
    const item = localStorage.getItem(STORAGE_PREFIX + key);
    return item ? JSON.parse(item) : defaultValue;
  } catch (err) {
    console.error("Local storage read error:", err);
    return defaultValue;
  }
};

const saveLocal = <T>(key: string, val: T): void => {
  try {
    localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(val));
  } catch (err) {
    console.error("Local storage write error:", err);
  }
};

// Seed Local Data with a completed interview history so the dashboard looks beautiful instantly
const seedLocalDataIfEmpty = () => {
  const currentInterviews = loadLocal<Interview[]>("interviews", []);
  if (currentInterviews.length === 0) {
    const demoUser = loadLocal<UserProfile | null>("user_profile", null);
    const demoUserId = demoUser?.id || "demo-user-id";

    const demoInterviewId = "demo-interview-1";
    const pastInterviews: Interview[] = [
      {
        id: demoInterviewId,
        user_id: demoUserId,
        role: "Frontend Developer",
        difficulty: "Medium",
        total_score: 84,
        feedback: "Excellent performance. You demonstrated deep understanding of closures, layout performance, and optimization of render trees in React. Consider adding precise edge case handles in state managers.",
        metrics: {
          technical: 88,
          communication: 82,
          problemSolving: 82
        },
        recommendations: [
          "Study standard layout triggers and composite layers in Chrome Rendering pipeline.",
          "Describe React's double-buffering fiber mechanism to showcase advanced rendering understanding.",
          "Ensure hooks dependencies are minimal to avoid unnecessary allocations."
        ],
        created_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString() // 2 days ago
      },
      {
        id: "demo-interview-2",
        user_id: demoUserId,
        role: "Node.js Developer",
        difficulty: "Hard",
        total_score: 72,
        feedback: "Solid performance on asynchronous queueing. However, there were some gaps in explaining backpressure handling, worker thread configurations, and stream allocation bottlenecks.",
        metrics: {
          technical: 70,
          communication: 75,
          problemSolving: 71
        },
        recommendations: [
          "Construct sample worker pools mentally for node performance reviews.",
          "Practice pipeline syntax in stream operations to manage memory backpressure actively.",
          "Differentiate standard Child Processes from Cluster Mode allocations."
        ],
        created_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString() // 5 days ago
      }
    ];

    const pastMessages: InterviewMessage[] = [
      {
        id: "msg-1",
        interview_id: demoInterviewId,
        sender: "ai",
        message: "Welcome to MockMate! Let's kick off with React. Can you explain the difference between 'useCallback' and 'useMemo', and explain when you would actually want to avoid using them?",
        created_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000 + 1000).toISOString()
      },
      {
        id: "msg-2",
        interview_id: demoInterviewId,
        sender: "user",
        message: "useCallback memoizes functions to prevent unnecessary recreations, which is handy when passing functions to optimized child components. useMemo memoizes computed values. We should avoid them when calculations are trivial, because the cost of setting up comparisons and caching can exceed the cost of doing a standard recalculation.",
        score: 88,
        feedback: "Outstanding response. You accurately noted relative setup overheads vs execution thresholds.",
        model_answer: "useCallback caches function instances, useMemo caches values. Avoid to optimize basic inline calculations or operations with high-churn primitive dependency changes.",
        created_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000 + 60000).toISOString()
      },
      {
        id: "msg-3",
        interview_id: demoInterviewId,
        sender: "ai",
        message: "Great! Let's move to general browser performance. What is a 'forced synchronous layout' or 'layout thrashing', and how do modern frontend practices prevent it?",
        created_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000 + 120000).toISOString()
      },
      {
        id: "msg-4",
        interview_id: demoInterviewId,
        sender: "user",
        message: "Layout thrashing is when JS writes and reads DOM properties sequentially, forcing browsers to repeatedly recompute designs during the same execution frame. We prevent it by batching DOM reads and writes, or using helpers like requestAnimationFrame or Virtual DOM libraries.",
        score: 80,
        feedback: "Correct. Very clean description of sequential DOM manipulation cycles.",
        model_answer: "Forced synchronous layout or thrashing is writing and immediately reading layout dimensions sequentially. Prevented by strict batching using FastDOM or letting React manage re-render phases virtualized.",
        created_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000 + 180000).toISOString()
      }
    ];

    saveLocal("interviews", pastInterviews);
    saveLocal("interview_messages", pastMessages);
  }
};

export const databaseService = {
  // Check if active connected backend is Supabase
  isSupabase: () => {
    if (!isSupabaseConfigured) return false;
    const cached = localStorage.getItem("mockmate_user_profile");
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (parsed?.id?.startsWith("demo-")) return false;
      } catch (e) {}
    }
    return true;
  },

  // --- Profile CRUD ---
  getUserProfile: async (userId: string): Promise<UserProfile | null> => {
    if (databaseService.isSupabase() && supabase) {
      const { data, error } = await supabase
        .from("users_profiles")
        .select("*")
        .eq("id", userId)
        .maybeSingle();
      if (error) {
        console.error("Supabase Profile Read Error:", error);
        return null;
      }
      return data;
    } else {
      seedLocalDataIfEmpty();
      return loadLocal<UserProfile | null>("user_profile", {
        id: userId,
        full_name: "John Demo Candidate",
        email: "demo@mockmate.ai",
        role: "Frontend Developer"
      });
    }
  },

  updateUserProfile: async (userId: string, profile: Partial<UserProfile>): Promise<UserProfile | null> => {
    if (databaseService.isSupabase() && supabase) {
      const payload = {
        ...profile,
        id: userId,
      };
      const { data, error } = await supabase
        .from("users_profiles")
        .upsert(payload, { onConflict: "id" })
        .select()
        .single();
      if (error) throw error;
      return data;
    } else {
      const existing = loadLocal<UserProfile | null>("user_profile", {
        id: userId,
        full_name: "John Demo Candidate",
        email: "demo@mockmate.ai",
        role: "Frontend Developer"
      });
      const updated = { ...existing, ...profile } as UserProfile;
      saveLocal("user_profile", updated);
      return updated;
    }
  },

  // --- Interviews Management ---
  getInterviews: async (userId: string): Promise<Interview[]> => {
    if (databaseService.isSupabase() && supabase) {
      const { data, error } = await supabase
        .from("interviews")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
      if (error) {
        console.error("Supabase getInterviews error:", error);
        return [];
      }
      return data || [];
    } else {
      seedLocalDataIfEmpty();
      const list = loadLocal<Interview[]>("interviews", []);
      return list.filter(i => i.user_id === userId).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    }
  },

  getInterviewById: async (interviewId: string): Promise<Interview | null> => {
    if (databaseService.isSupabase() && supabase) {
      const { data, error } = await supabase
        .from("interviews")
        .select("*")
        .eq("id", interviewId)
        .single();
      if (error) {
        console.error("Supabase getInterviewById error:", error);
        return null;
      }
      return data;
    } else {
      seedLocalDataIfEmpty();
      const list = loadLocal<Interview[]>("interviews", []);
      const match = list.find(i => i.id === interviewId);
      return match || null;
    }
  },

  createInterview: async (userId: string, role: string, difficulty: string): Promise<Interview> => {
    if (databaseService.isSupabase() && supabase) {
      const { data, error } = await supabase
        .from("interviews")
        .insert({
          user_id: userId,
          role,
          difficulty,
          created_at: new Date().toISOString()
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    } else {
      const newInterview: Interview = {
        id: "int-" + Math.floor(Math.random() * 1000000).toString(),
        user_id: userId,
        role: role as InterviewRole,
        difficulty: difficulty as InterviewDifficulty,
        created_at: new Date().toISOString()
      };
      const list = loadLocal<Interview[]>("interviews", []);
      list.unshift(newInterview);
      saveLocal("interviews", list);
      return newInterview;
    }
  },

  updateInterviewResult: async (
    interviewId: string, 
    totalScore: number, 
    feedbackSummary: string, 
    metrics: { technical: number; communication: number; problemSolving: number },
    recommendations: string[]
  ): Promise<Interview | null> => {
    if (databaseService.isSupabase() && supabase) {
      const { data, error } = await supabase
        .from("interviews")
        .update({
          total_score: totalScore,
          feedback: feedbackSummary,
          metrics,
          recommendations
        })
        .eq("id", interviewId)
        .select()
        .single();
      if (error) throw error;
      return data;
    } else {
      const list = loadLocal<Interview[]>("interviews", []);
      const idx = list.findIndex(i => i.id === interviewId);
      if (idx !== -1) {
        const item = { ...list[idx], total_score: totalScore, feedback: feedbackSummary, metrics, recommendations };
        list[idx] = item;
        saveLocal("interviews", list);
        return item;
      }
      return null;
    }
  },

  deleteInterview: async (interviewId: string): Promise<boolean> => {
    if (databaseService.isSupabase() && supabase) {
      const { error } = await supabase
        .from("interviews")
        .delete()
        .eq("id", interviewId);
      return !error;
    } else {
      let list = loadLocal<Interview[]>("interviews", []);
      list = list.filter(i => i.id !== interviewId);
      saveLocal("interviews", list);
      return true;
    }
  },

  // --- Messages / Conversation ---
  getInterviewMessages: async (interviewId: string): Promise<InterviewMessage[]> => {
    if (databaseService.isSupabase() && supabase) {
      const { data, error } = await supabase
        .from("interview_messages")
        .select("*")
        .eq("interview_id", interviewId)
        .order("created_at", { ascending: true });
      if (error) {
        console.error("Supabase getInterviewMessages error:", error);
        return [];
      }
      return data || [];
    } else {
      seedLocalDataIfEmpty();
      const list = loadLocal<InterviewMessage[]>("interview_messages", []);
      return list.filter(m => m.interview_id === interviewId).sort((a,b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
    }
  },

  addInterviewMessage: async (
    interviewId: string, 
    sender: "user" | "ai", 
    message: string, 
    evaluation?: { score?: number; feedback?: string; model_answer?: string }
  ): Promise<InterviewMessage> => {
    const payload = {
      interview_id: interviewId,
      sender,
      message,
      score: evaluation?.score,
      feedback: evaluation?.feedback,
      model_answer: evaluation?.model_answer,
      created_at: new Date().toISOString()
    };

    if (databaseService.isSupabase() && supabase) {
      const { data, error } = await supabase
        .from("interview_messages")
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return data;
    } else {
      const newMsg: InterviewMessage = {
        id: "msg-" + Math.floor(Math.random() * 1000000).toString(),
        ...payload
      };
      const list = loadLocal<InterviewMessage[]>("interview_messages", []);
      list.push(newMsg);
      saveLocal("interview_messages", list);
      return newMsg;
    }
  }
};
