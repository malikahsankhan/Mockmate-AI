import React, { createContext, useContext, useState, useEffect } from "react";
import { supabase, isSupabaseConfigured } from "../lib/supabaseClient";
import { UserProfile } from "../types";
import { databaseService } from "../lib/databaseService";

interface AuthContextType {
  user: UserProfile | null;
  loading: boolean;
  error: string | null;
  demoMode: boolean;
  signIn: (email: string, password: string) => Promise<boolean>;
  signUp: (email: string, password: string, fullName: string, role: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  updateProfile: (profile: Partial<UserProfile>) => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [demoMode, setDemoMode] = useState(() => {
    if (!isSupabaseConfigured) return true;
    const cached = localStorage.getItem("mockmate_user_profile");
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (parsed?.id?.startsWith("demo-")) return true;
      } catch (e) {}
    }
    return false;
  });

  // Monitor Supabase Auth changes if configured
  useEffect(() => {
    const cachedProfile = localStorage.getItem("mockmate_user_profile");
    let hasDemoUser = false;
    if (cachedProfile) {
      try {
        const parsedProfile = JSON.parse(cachedProfile);
        hasDemoUser = !!parsedProfile?.id?.startsWith("demo-");
      } catch (e) {}
    }

    if (isSupabaseConfigured && supabase && !hasDemoUser) {
      setDemoMode(false);
      // Fetch current session first
      supabase.auth.getSession().then(({ data: { session }, error: sessionError }) => {
        if (sessionError) {
          console.error("Session fetch error:", sessionError);
          setLoading(false);
          return;
        }
        if (session?.user) {
          fetchAndSetProfile(session.user.id, session.user.email || "");
        } else {
          setLoading(false);
        }
      });

      // Listen for updates
      const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
        console.log("Supabase Auth Event:", event);
        if (session?.user) {
          fetchAndSetProfile(session.user.id, session.user.email || "");
        } else {
          setUser(null);
          setLoading(false);
        }
      });

      return () => {
        subscription.unsubscribe();
      };
    } else {
      // Local demo mode setup
      setDemoMode(true);
      const cachedProfile = localStorage.getItem("mockmate_user_profile");
      if (cachedProfile) {
        setUser(JSON.parse(cachedProfile));
      } else {
        // Set a default demo profile so they don't even have to sign up if they don't want to
        const defaultProfile: UserProfile = {
          id: "demo-user-123",
          full_name: "Alex Miller",
          email: "alex.dev@mockmate.ai",
          role: "Frontend Developer"
        };
        localStorage.setItem("mockmate_user_profile", JSON.stringify(defaultProfile));
        setUser(defaultProfile);
      }
      setLoading(false);
    }
  }, []);

  const fetchAndSetProfile = async (uid: string, email: string) => {
    try {
      setLoading(true);
      const profile = await databaseService.getUserProfile(uid);
      if (profile) {
        setUser(profile);
      } else {
        // Create profile on the fly if auth exists but no profile table record
        const newProfile: UserProfile = {
          id: uid,
          full_name: email.split("@")[0],
          email: email,
          role: "Frontend Developer"
        };
        await databaseService.updateUserProfile(uid, newProfile);
        setUser(newProfile);
      }
    } catch (err: any) {
      console.error("Error loading profile:", err);
      setError(err.message || "Failed to load user profile");
    } finally {
      setLoading(false);
    }
  };

  // 1. Sign In
  const signIn = async (email: string, password: string): Promise<boolean> => {
    setError(null);
    setLoading(true);
    try {
      // Check if this is the instant demo user bypass
      if (email === "demo@mockmate.ai") {
        setDemoMode(true);
        let localProfile = localStorage.getItem("mockmate_user_profile");
        let profileObj: UserProfile;
        
        if (localProfile) {
          try {
            profileObj = JSON.parse(localProfile);
            if (profileObj.email !== email || !profileObj.id?.startsWith("demo-")) {
              profileObj = {
                id: "demo-user-" + Math.floor(Math.random() * 100000),
                full_name: "John Demo Candidate",
                email: "demo@mockmate.ai",
                role: "Frontend Developer"
              };
            }
          } catch (e) {
            profileObj = {
              id: "demo-user-" + Math.floor(Math.random() * 100000),
              full_name: "John Demo Candidate",
              email: "demo@mockmate.ai",
              role: "Frontend Developer"
            };
          }
        } else {
          profileObj = {
            id: "demo-user-" + Math.floor(Math.random() * 100000),
            full_name: "John Demo Candidate",
            email: "demo@mockmate.ai",
            role: "Frontend Developer"
          };
        }
        
        localStorage.setItem("mockmate_user_profile", JSON.stringify(profileObj));
        setUser(profileObj);
        setLoading(false);
        return true;
      }

      if (isSupabaseConfigured && supabase) {
        const { data, error: authError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (authError) throw authError;
        if (data?.user) {
          await fetchAndSetProfile(data.user.id, data.user.email || "");
        }
        return true;
      } else {
        // Simulated Local Auth
        const localCreds = localStorage.getItem("mockmate_auth_creds");
        let valid = false;

        if (localCreds) {
          const creds = JSON.parse(localCreds);
          if (creds.email === email && creds.password === password) {
            valid = true;
          }
        } else if (email === "demo@mockmate.ai" || email.includes("@")) {
          // Allow logging in with any format in demo mode for frictionless review
          valid = true;
        }

        if (valid) {
          // Restore local profile
          let localProfile = localStorage.getItem("mockmate_user_profile");
          let profileObj: UserProfile;
          if (localProfile) {
            try {
              profileObj = JSON.parse(localProfile);
              if (profileObj.email !== email) {
                profileObj = {
                  id: "demo-user-" + Math.floor(Math.random() * 100000),
                  full_name: email.split("@")[0].toUpperCase(),
                  email: email,
                  role: "Frontend Developer"
                };
              }
            } catch (e) {
              profileObj = {
                id: "demo-user-" + Math.floor(Math.random() * 100000),
                full_name: email.split("@")[0].toUpperCase(),
                email: email,
                role: "Frontend Developer"
              };
            }
          } else {
            profileObj = {
              id: "demo-user-" + Math.floor(Math.random() * 100000),
              full_name: "Alex Miller",
              email: email,
              role: "Frontend Developer"
            };
          }
          localStorage.setItem("mockmate_user_profile", JSON.stringify(profileObj));
          setUser(profileObj);
          setLoading(false);
          return true;
        } else {
          throw new Error("Invalid username or password in demo mode. (Try signing up or logging in with any email)");
        }
      }
    } catch (err: any) {
      setError(err.message || "Authentication failed.");
      setLoading(false);
      return false;
    }
  };

  // 2. Sign Up
  const signUp = async (email: string, password: string, fullName: string, role: string): Promise<boolean> => {
    setError(null);
    setLoading(true);
    try {
      if (isSupabaseConfigured && supabase) {
        const { data, error: registerError } = await supabase.auth.signUp({
          email,
          password,
        });
        if (registerError) throw registerError;
        if (data?.user) {
          // Immediately create user profile
          const profile: UserProfile = {
            id: data.user.id,
            full_name: fullName,
            email,
            role
          };
          try {
            await databaseService.updateUserProfile(data.user.id, profile);
          } catch (profileError: any) {
            console.error("Profile creation error during signup:", profileError);
            if (profileError.message?.includes("users_profiles") || profileError.message?.includes("relation")) {
              throw new Error("Unable to create user profile because the 'users_profiles' table does not exist in your Supabase database. Please copy and execute the SQL schema creation script from the database guide inside your Supabase SQL Editor first, then try again.");
            }
            throw profileError;
          }
          setUser(profile);
          return true;
        }
        return false;
      } else {
        // Simulated local registry
        const creds = { email, password };
        localStorage.setItem("mockmate_auth_creds", JSON.stringify(creds));

        const profile: UserProfile = {
          id: "demo-user-" + Math.floor(Math.random() * 100000),
          full_name: fullName,
          email,
          role
        };
        localStorage.setItem("mockmate_user_profile", JSON.stringify(profile));
        setUser(profile);
        setLoading(false);
        return true;
      }
    } catch (err: any) {
      setError(err.message || "Registration failed.");
      setLoading(false);
      return false;
    }
  };

  // 3. Sign Out
  const signOut = async () => {
    setLoading(true);
    try {
      if (isSupabaseConfigured && supabase && !user?.id?.startsWith("demo-")) {
        await supabase.auth.signOut();
      } else {
        // Demo sign out just wipes the user state and loads default
        setUser(null);
      }
    } catch (err) {
      console.error("Sign out error:", err);
    } finally {
      setUser(null);
      setLoading(false);
    }
  };

  // 4. Update Profile
  const updateProfile = async (profileData: Partial<UserProfile>): Promise<boolean> => {
    if (!user) return false;
    try {
      const updated = await databaseService.updateUserProfile(user.id, profileData);
      if (updated) {
        setUser(updated);
        return true;
      }
      return false;
    } catch (err: any) {
      setError(err.message || "Failed to update profile.");
      return false;
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, error, demoMode, signIn, signUp, signOut, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
