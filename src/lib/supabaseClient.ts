import { createClient } from "@supabase/supabase-js";

const supabaseUrl = (import.meta as any).env.VITE_SUPABASE_URL || "";
const supabaseAnonKey = (import.meta as any).env.VITE_SUPABASE_ANON_KEY || "";

// Check if credentials are properly configured (and not placeholders)
export const isSupabaseConfigured = 
  supabaseUrl.trim() !== "" && 
  supabaseAnonKey.trim() !== "" && 
  !supabaseUrl.includes("your-supabase") &&
  !supabaseUrl.includes("YOUR_SUPABASE");

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

console.log("Supabase Configuration Status:", {
  configured: isSupabaseConfigured,
  url: supabaseUrl ? "Present" : "Missing",
  key: supabaseAnonKey ? "Present" : "Missing"
});
