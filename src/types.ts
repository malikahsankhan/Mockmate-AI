export type InterviewRole = 
  | "MERN Developer" 
  | "Frontend Developer" 
  | "Backend Developer" 
  | "React Developer" 
  | "Node.js Developer";

export type InterviewDifficulty = "Easy" | "Medium" | "Hard";

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  role: string;
  created_at?: string;
}

export interface Interview {
  id: string;
  user_id: string;
  role: InterviewRole;
  difficulty: InterviewDifficulty;
  total_score?: number;
  feedback?: string; // final overall feedback
  metrics?: {
    technical: number;
    communication: number;
    problemSolving: number;
  };
  recommendations?: string[];
  created_at: string;
  messages_count?: number;
}

export interface InterviewMessage {
  id: string;
  interview_id: string;
  sender: "ai" | "user";
  message: string;
  score?: number; // score for user answers
  feedback?: string; // feedback for user answers
  model_answer?: string; // model answer for questions
  created_at: string;
}
