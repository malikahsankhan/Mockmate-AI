import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { databaseService } from "../lib/databaseService";
import { Interview, InterviewMessage } from "../types";
import {
  findVoiceForLanguage,
  formatTextForInterviewLanguage,
  getSpeechRecognitionLang,
  getSpeechSynthesisLang,
  getStoredInterviewLanguage,
  isSouthAsianLanguage,
} from "../lib/interviewLanguage";
import { 
  ArrowLeft, 
  Mic, 
  MicOff, 
  Volume2, 
  VolumeX, 
  Send, 
  Loader2, 
  CheckCircle, 
  ArrowRight, 
  Sparkles,
  AlertCircle,
  HelpCircle,
  Award,
  BookOpen,
  User,
  Terminal
} from "lucide-react";
import { motion } from "motion/react";

export default function InterviewRoom() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [interview, setInterview] = useState<Interview | null>(null);
  const [messages, setMessages] = useState<InterviewMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // States for active logic
  const [userAnswer, setUserAnswer] = useState("");
  const [currentQuestion, setCurrentQuestion] = useState("");
  const [questionCount, setQuestionCount] = useState(0); // 0 to 4 (5 questions)
  const [questionSource, setQuestionSource] = useState<"gemini" | "groq" | "fallback" | null>(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [evaluationResult, setEvaluationResult] = useState<{ score: number; feedback: string; modelAnswer: string } | null>(null);

  // Voice states
  const [voiceInputActive, setVoiceInputActive] = useState(false);
  const [voiceOutputOn, setVoiceOutputOn] = useState(true);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [isTranscribing, setIsTranscribing] = useState(false);

  // References
  const recognitionRef = useRef<any>(null);
  const voiceInputRequestedRef = useRef(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<BlobPart[]>([]);
  const recognitionBaseTextRef = useRef("");
  const committedTranscriptRef = useRef("");
  const liveTranscriptRef = useRef("");
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isEvaluating]);

  // Load sound and recognition flags on mount
  useEffect(() => {
    // Warm up/load SpeechSynthesis voices early
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.getVoices();
      if ("onvoiceschanged" in window.speechSynthesis) {
        window.speechSynthesis.onvoiceschanged = () => {
          window.speechSynthesis.getVoices();
        };
      }
    }

    // Check SpeechRecognition support
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (SpeechRecognition) {
      setSpeechSupported(true);
      const rec = new SpeechRecognition();
      rec.continuous = true;
      rec.interimResults = true;
      const savedLang = getStoredInterviewLanguage(id);
      rec.lang = getSpeechRecognitionLang(savedLang);

      rec.onstart = () => {
        setMicError(null);
        setVoiceInputActive(true);
      };

      rec.onresult = (e: any) => {
        let interimTranscript = "";
        for (let i = e.resultIndex; i < e.results.length; ++i) {
          const transcript = e.results[i][0].transcript.trim();
          if (!transcript) continue;

          if (e.results[i].isFinal) {
            committedTranscriptRef.current = `${committedTranscriptRef.current} ${transcript}`.trim();
          } else {
            interimTranscript = `${interimTranscript} ${transcript}`.trim();
          }
        }

        liveTranscriptRef.current = interimTranscript;
        const baseText = recognitionBaseTextRef.current.trim();
        const committedText = committedTranscriptRef.current.trim();
        const liveText = liveTranscriptRef.current.trim();
        setUserAnswer([baseText, committedText, liveText].filter(Boolean).join(" "));
      };

      rec.onerror = (e: any) => {
        console.error("Speech Recognition Error:", e);
        if (e.error === "not-allowed" || e.error === "service-not-allowed") {
          voiceInputRequestedRef.current = false;
          setMicError("Microphone permission is blocked. Allow mic access in the browser, then try again.");
        } else if (e.error === "audio-capture") {
          voiceInputRequestedRef.current = false;
          setMicError("No microphone was detected. Check your input device and Windows sound settings.");
        } else if (e.error === "network") {
          setMicError("Speech recognition service is unavailable. Try Chrome with an active internet connection.");
        } else if (e.error !== "no-speech") {
          setMicError("Mic recording stopped unexpectedly. Please try again.");
        }
        setVoiceInputActive(false);
      };

      rec.onend = () => {
        setVoiceInputActive(false);
        if (voiceInputRequestedRef.current) {
          window.setTimeout(() => {
            try {
              rec.start();
            } catch (err) {
              console.error("Speech Recognition restart failed:", err);
            }
          }, 350);
        }
      };

      recognitionRef.current = rec;
    }

    if (id) {
      // Pick voice configurations
      const outConfig = localStorage.getItem(`voice_out_${id}`);
      const inConfig = localStorage.getItem(`voice_in_${id}`);
      if (outConfig !== null) setVoiceOutputOn(outConfig === "true");
      
      loadInterviewSession();
    }

    return () => {
      // Cleanup synthesizers
      voiceInputRequestedRef.current = false;
      window.speechSynthesis.cancel();
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      stopAudioRecording();
    };
  }, [id]);

  const getRecentQuestionKey = (sessionData: Interview) =>
    `recent_questions_${sessionData.role}_${sessionData.difficulty}_${getStoredInterviewLanguage(id)}`;

  const getRecentQuestions = (sessionData: Interview): string[] => {
    try {
      const parsed = JSON.parse(localStorage.getItem(getRecentQuestionKey(sessionData)) || "[]");
      return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
    } catch {
      return [];
    }
  };

  const rememberQuestion = (sessionData: Interview, question: string) => {
    const cleanQuestion = question.trim();
    if (!cleanQuestion) return;
    const recentQuestions = getRecentQuestions(sessionData);
    const nextQuestions = [
      cleanQuestion,
      ...recentQuestions.filter((item) => item.toLowerCase() !== cleanQuestion.toLowerCase()),
    ].slice(0, 20);
    localStorage.setItem(getRecentQuestionKey(sessionData), JSON.stringify(nextQuestions));
  };

  const loadInterviewSession = async () => {
    if (!id) return;
    try {
      setLoading(true);
      const data = await databaseService.getInterviewById(id);
      if (!data) {
        setError("Interview session not found.");
        setLoading(false);
        return;
      }
      setInterview(data);

      // Fetch messages already saved (if resuming)
      const chats = await databaseService.getInterviewMessages(id);
      
      if (chats.length > 0) {
        setMessages(chats);
        // Deduce count of answered questions (user messages)
        const answeredCount = chats.filter(m => m.sender === "user").length;
        setQuestionCount(answeredCount);

        // Find the last AI question that hasn't been answered, or get next
        const aiMsgs = chats.filter(m => m.sender === "ai");
        const lastAiMsg = aiMsgs[aiMsgs.length - 1];

        if (answeredCount < aiMsgs.length) {
          // Current question is generated but unanswered
          setCurrentQuestion(lastAiMsg.message);
          speak(lastAiMsg.message);
        } else if (answeredCount < 5) {
          // All previous answered, trigger next
          await generateNextQuestion(answeredCount, data, chats);
        } else {
          // Already finished
          navigate(`/result/${id}`);
        }
      } else {
        // Brand new session, generate question 1
        await generateInitialQuestion(data);
      }
    } catch (err: any) {
      console.error(err);
      setError("Failed to initialize session: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  // --- SpeechSynthesis Text-to-Speech Helper ---
  const speak = (text: string) => {
    if (!voiceOutputOn) return;
    window.speechSynthesis.cancel(); // Stop current playing sound
    const savedLang = getStoredInterviewLanguage(id);
    const spokenText = formatTextForInterviewLanguage(text, savedLang);

    const speakWithVoices = (voices: SpeechSynthesisVoice[]) => {
      const utterance = new SpeechSynthesisUtterance(spokenText);
      utterance.rate = 1.0;
      utterance.volume = 1.0;
      utterance.lang = getSpeechSynthesisLang(savedLang);

      const selectedVoice = findVoiceForLanguage(voices, savedLang);
      if (selectedVoice) {
        utterance.voice = selectedVoice;
      } else if (savedLang === "ur") {
        console.warn("No Urdu speech synthesis voice found. Install an Urdu voice in your browser/Windows speech settings for full Urdu audio.");
      }

      window.speechSynthesis.speak(utterance);
    };

    let voices = window.speechSynthesis.getVoices();
    if (voices.length === 0) {
      window.speechSynthesis.onvoiceschanged = () => {
        speakWithVoices(window.speechSynthesis.getVoices());
      };
      setTimeout(() => speakWithVoices(window.speechSynthesis.getVoices()), 250);
      return;
    }

    speakWithVoices(voices);
  };

  // Switch sound synthesis off/on
  const toggleVoiceOutput = () => {
    const nextState = !voiceOutputOn;
    if (id) {
      localStorage.setItem(`voice_out_${id}`, String(nextState));
    }
    setVoiceOutputOn(nextState);
    if (!nextState) {
      window.speechSynthesis.cancel();
    } else if (currentQuestion) {
      speak(currentQuestion);
    }
  };

  const blobToBase64 = (blob: Blob) => new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      resolve(result.split(",")[1] || "");
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });

  const stopMediaStream = () => {
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    mediaStreamRef.current = null;
  };

  const transcribeAudioBlob = async (blob: Blob) => {
    if (blob.size < 1000) return;
    try {
      setIsTranscribing(true);
      setMicError(null);
      const savedLang = getStoredInterviewLanguage(id);
      const audioBase64 = await blobToBase64(blob);
      const res = await fetch("/api/transcribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audioBase64,
          mimeType: blob.type || "audio/webm",
          language: savedLang,
        }),
      });
      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        const rawResponse = await res.text();
        console.error("Unexpected transcription response:", rawResponse.slice(0, 300));
        throw new Error("Transcription endpoint is not available. Restart the dev server so /api/transcribe is loaded.");
      }

      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Failed to transcribe audio.");

      const transcript = typeof body.text === "string" ? body.text.trim() : "";
      if (transcript) {
        setUserAnswer((current) => [current.trim(), transcript].filter(Boolean).join(" ").trim());
      } else {
        setMicError("Audio was recorded, but no speech was detected. Please speak louder or type your answer.");
      }
    } catch (err: any) {
      console.error("Audio transcription failed:", err);
      setMicError(err.message || "Could not transcribe the recording. Please type your answer.");
    } finally {
      setIsTranscribing(false);
    }
  };

  const stopAudioRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    } else {
      stopMediaStream();
    }
  };

  // Toggle Voice Capture
  const handleToggleVoiceInput = async () => {
    const canRecordAudio = typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
    if ((!speechSupported || !recognitionRef.current) && !canRecordAudio) {
      alert("Microphone recording is not supported in this browser. Please use Chrome, Edge, or Safari.");
      return;
    }

    const isLocalhost =
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1" ||
      window.location.hostname === "::1";
    if (!window.isSecureContext && !isLocalhost) {
      setMicError("Phone browsers require HTTPS for microphone access. Open the app with an HTTPS tunnel or deploy URL, not a local network IP.");
      return;
    }

    if (voiceInputRequestedRef.current || voiceInputActive) {
      voiceInputRequestedRef.current = false;
      recognitionRef.current?.stop();
      stopAudioRecording();
      setVoiceInputActive(false);
    } else {
      setMicError(null);
      window.speechSynthesis.cancel();
      recognitionBaseTextRef.current = userAnswer.trim();
      committedTranscriptRef.current = "";
      liveTranscriptRef.current = "";

      if (canRecordAudio) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          mediaStreamRef.current = stream;
          audioChunksRef.current = [];
          const preferredMimeType =
            MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
              ? "audio/webm;codecs=opus"
              : MediaRecorder.isTypeSupported("audio/mp4")
                ? "audio/mp4"
                : "";
          const recorder = new MediaRecorder(stream, preferredMimeType ? { mimeType: preferredMimeType } : undefined);
          recorder.ondataavailable = (event) => {
            if (event.data.size > 0) audioChunksRef.current.push(event.data);
          };
          recorder.onstop = () => {
            const audioBlob = new Blob(audioChunksRef.current, { type: recorder.mimeType || "audio/webm" });
            audioChunksRef.current = [];
            stopMediaStream();
            void transcribeAudioBlob(audioBlob);
          };
          mediaRecorderRef.current = recorder;
          recorder.start();
        } catch (err) {
          console.error("Microphone permission error:", err);
          setMicError("Microphone access was not allowed. Click the lock icon in the address bar and allow microphone access.");
          return;
        }
      }

      voiceInputRequestedRef.current = true;
      setVoiceInputActive(true);

      if (recognitionRef.current) {
        try {
          const savedLang = getStoredInterviewLanguage(id);
          recognitionRef.current.lang = getSpeechRecognitionLang(savedLang);
          recognitionRef.current.start();
        } catch (err) {
          console.error(err);
          setMicError("Live transcription could not start, but audio will be transcribed after you stop recording.");
        }
      }
    }
  };

  // Generate initial question using the server API
  const generateInitialQuestion = async (sessionData: Interview) => {
    try {
      setIsEvaluating(true);

      const savedLang = getStoredInterviewLanguage(id);
      const previousQuestions = getRecentQuestions(sessionData);
      const res = await fetch("/api/interview/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          role: sessionData.role, 
          difficulty: sessionData.difficulty,
          language: savedLang,
          previousQuestions,
          sessionSeed: `${sessionData.id}-${sessionData.created_at || Date.now()}`
        })
      });
      const body = await res.json();
      const questionText = body.question;
      setQuestionSource(body.provider === "groq" || body.provider === "gemini" ? body.provider : "fallback");
      rememberQuestion(sessionData, questionText);

      // Save AI message to database
      const savedMsg = await databaseService.addInterviewMessage(sessionData.id, "ai", questionText);
      setMessages([savedMsg]);
      setCurrentQuestion(questionText);
      speak(questionText);
    } catch (err) {
      console.error(err);
      setError("Failed to create the starting interview question.");
    } finally {
      setIsEvaluating(false);
    }
  };

  // Generate next question
  const generateNextQuestion = async (count: number, sessionData: Interview, historyMessages: InterviewMessage[] = messages) => {
    try {
      setIsEvaluating(true);

      const savedLang = getStoredInterviewLanguage(id);
      const previousQuestions = historyMessages
        .filter((message) => message.sender === "ai")
        .map((message) => message.message);
      const recentQuestions = getRecentQuestions(sessionData);
      const res = await fetch("/api/interview/next", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          role: sessionData.role, 
          difficulty: sessionData.difficulty, 
          questionCount: count,
          language: savedLang,
          previousQuestions: [...previousQuestions, ...recentQuestions]
        })
      });
      const body = await res.json();
      const questionText = body.question;
      setQuestionSource(body.provider === "groq" || body.provider === "gemini" ? body.provider : "fallback");
      rememberQuestion(sessionData, questionText);

      const savedMsg = await databaseService.addInterviewMessage(sessionData.id, "ai", questionText);
      setMessages(prev => [...prev, savedMsg]);
      setCurrentQuestion(questionText);
      speak(questionText);
    } catch (err) {
      console.error(err);
      setError("Failed to load next query.");
    } finally {
      setIsEvaluating(false);
    }
  };

  // Submit User Answer for Evaluation
  const handleSubmitAnswer = async () => {
    if (!interview) return;
    const cleanAnswer = userAnswer.trim();
    if (!cleanAnswer) {
      if (voiceInputActive || voiceInputRequestedRef.current) {
        voiceInputRequestedRef.current = false;
        recognitionRef.current?.stop();
        stopAudioRecording();
        setVoiceInputActive(false);
        setMicError("Recording stopped. Transcribing your answer now...");
        return;
      }
      const savedLang = getStoredInterviewLanguage(id);
      alert(isSouthAsianLanguage(savedLang) ? "Please speak or type your answer in Hindi or Urdu to proceed." : "Please speak or type an answer to proceed.");
      return;
    }

    // Stop voice recorder
    if (voiceInputActive && recognitionRef.current) {
      voiceInputRequestedRef.current = false;
      recognitionRef.current?.stop();
      stopAudioRecording();
    }

    try {
      setIsEvaluating(true);
      setEvaluationResult(null);

      // Append user answer immediately to local messages list for instant visual rhythm
      const userPayload: InterviewMessage = {
        id: "temp-user-msg",
        interview_id: interview.id,
        sender: "user",
        message: cleanAnswer,
        created_at: new Date().toISOString()
      };
      setMessages(prev => [...prev, userPayload]);

      // Request server-side evaluation
      const savedLang = getStoredInterviewLanguage(id);
      const res = await fetch("/api/interview/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: interview.role,
          difficulty: interview.difficulty,
          question: currentQuestion,
          answer: cleanAnswer,
          language: savedLang
        })
      });

      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        const rawResponse = await res.text();
        console.error("Unexpected evaluation response:", rawResponse.slice(0, 300));
        throw new Error("Evaluation endpoint returned a page instead of JSON. Restart the dev server and try again.");
      }

      const result = await res.json();
      if (!res.ok) {
        throw new Error(result.error || "Failed to evaluate current answer.");
      }

      const normalizedScore = Number.isFinite(Number(result.score))
        ? Math.max(0, Math.min(100, Math.round(Number(result.score))))
        : 0;
      const normalizedFeedback = typeof result.feedback === "string"
        ? result.feedback
        : "Your answer was received, but the evaluator returned feedback in an unexpected format.";
      const normalizedModelAnswer = typeof result.modelAnswer === "string"
        ? result.modelAnswer
        : "A strong answer should clearly explain the concept, mention trade-offs, and connect it to a practical frontend scenario.";

      // Save user response with API score & feedback in database
      const savedUserMsg = await databaseService.addInterviewMessage(interview.id, "user", cleanAnswer, {
        score: normalizedScore,
        feedback: normalizedFeedback,
        model_answer: normalizedModelAnswer
      });

      // Update local messages lists replacing temp with database-backed message
      setMessages(prev => prev.map(m => m.id === "temp-user-msg" ? savedUserMsg : m));
      setEvaluationResult({
        score: normalizedScore,
        feedback: normalizedFeedback,
        modelAnswer: normalizedModelAnswer
      });

      setUserAnswer("");
    } catch (err: any) {
      console.error(err);
      alert("Failed to grade current answer: " + err.message);
    } finally {
      setIsEvaluating(false);
    }
  };

  // Handle click to progress to next question OR complete
  const handleProceed = async () => {
    if (!interview) return;
    setEvaluationResult(null);

    const nextCount = questionCount + 1;
    setQuestionCount(nextCount);

    if (nextCount < 5) {
      await generateNextQuestion(nextCount, interview);
    } else {
      // 5 questions answered, draft summary
      await handleCompleteInterview();
    }
  };

  // Execute overall summary report and redirect to scorecard
  const handleCompleteInterview = async () => {
    if (!interview) return;
    try {
      setIsCompleting(true);
      
      // Load modern graded chat history
      const finalMessages = await databaseService.getInterviewMessages(interview.id);

      // Post compilation API query
      const savedLang = getStoredInterviewLanguage(id);
      const res = await fetch("/api/interview/finish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: interview.role,
          difficulty: interview.difficulty,
          messages: finalMessages,
          language: savedLang
        })
      });

      const report = await res.json();

      // Update database row
      await databaseService.updateInterviewResult(
        interview.id,
        report.overallScore,
        report.feedbackReport,
        report.metrics,
        report.recommendations
      );

      navigate(`/result/${interview.id}`);
    } catch (err: any) {
      console.error(err);
      alert("Failed to compile final interview scorecard. " + err.message);
    } finally {
      setIsCompleting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-6 space-y-4">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
        <div className="text-center space-y-1">
          <p className="text-sm font-semibold text-white">Opening AI Interview Room Container...</p>
          <p className="text-xs text-slate-400">Loading configurations and preparing tech prompts.</p>
        </div>
      </div>
    );
  }

  if (error || !interview) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-6 space-y-4">
        <AlertCircle className="w-10 h-10 text-rose-500" />
        <div className="text-center max-w-sm space-y-2">
          <p className="text-md font-semibold text-white">{error || "Interview Not Found"}</p>
          <p className="text-xs text-slate-400 leading-normal">The requested interview container was not located or could not resolve databases.</p>
        </div>
        <Link to="/dashboard" className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs rounded-xl transition">
          Return to Dashboard
        </Link>
      </div>
    );
  }

  const currentPercent = Math.min((questionCount / 5) * 100, 100);
  const currentLanguage = getStoredInterviewLanguage(id);
  const showHindiUi = currentLanguage === "hi";

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans relative overflow-x-hidden">
      {/* Simulation Room Header */}
      <header className="border-b border-slate-900 bg-slate-950/80 backdrop-blur-md sticky top-0 z-40 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Link 
            to="/dashboard" 
            onClick={() => {
              if (window.confirm("You will pause this active interview session. You can resume later. Exit room?")) {
                navigate("/dashboard");
              }
            }}
            className="p-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-lg text-slate-400 hover:text-white transition"
            id="room-header-back-link"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="space-y-0.5">
            <div className="flex items-center space-x-2">
              <span className="font-semibold text-sm text-white">{interview.role}</span>
              <span className="text-[9px] font-black uppercase tracking-widest bg-slate-900 border border-slate-800 px-1.5 py-0.5 rounded text-blue-400">{interview.difficulty}</span>
              {questionSource && (
                <span className={`text-[9px] font-black uppercase tracking-widest border px-1.5 py-0.5 rounded ${
                  questionSource !== "fallback"
                    ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                    : "bg-amber-500/10 border-amber-500/20 text-amber-300"
                }`}>
                  {questionSource === "gemini" ? "Gemini AI" : questionSource === "groq" ? "Groq AI" : "Fallback Demo"}
                </span>
              )}
            </div>
            <p className="text-[10px] text-slate-400">Technical Assessment Session</p>
          </div>
        </div>

        {/* Top Sound Control Panel */}
        <div className="flex items-center space-x-3 text-xs">
          <button
            onClick={toggleVoiceOutput}
            className={`p-2 rounded-xl border transition cursor-pointer ${
              voiceOutputOn 
                ? "bg-blue-500/10 border-blue-500/20 text-blue-400 hover:bg-blue-500/25" 
                : "bg-slate-900 border-slate-800 text-slate-500 hover:text-slate-300"
            }`}
            title={voiceOutputOn ? "Mute Bot Voice" : "Unmute Bot Voice"}
            id="room-toggle-sound"
          >
            {voiceOutputOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          
          <button
            onClick={() => speak(currentQuestion)}
            disabled={!currentQuestion}
            className="px-3 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 text-slate-300 rounded-xl transition text-[10px] uppercase font-bold tracking-wider cursor-pointer"
            id="room-replay-sound"
          >
            Read Aloud
          </button>
        </div>
      </header>

      {/* Progress tracking gauge */}
      <div className="bg-slate-900/40 border-b border-slate-900/60 py-3 px-6">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-6">
          <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden">
            <div className="bg-blue-500 h-2 rounded-full transition-all duration-300" style={{ width: `${currentPercent}%` }} />
          </div>
          <span className="font-mono text-[11px] font-bold text-slate-400 shrink-0 select-none">
            QUESTION {Math.min(questionCount + 1, 5)} OF 5 ({currentPercent}%)
          </span>
        </div>
      </div>

      {/* Main chat window split screen style */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-6 flex flex-col justify-between space-y-6 overflow-y-auto">
        {/* Dialogue history timeline */}
        <div className="flex-1 space-y-6 pb-24">
          {messages.map((msg, i) => {
            const isUser = msg.sender === "user";
            
            return (
              <div 
                key={msg.id || i}
                className={`flex gap-4 max-w-2xl ${isUser ? "ml-auto flex-row-reverse" : "mr-auto"}`}
              >
                {/* Avatar Icon */}
                <div className={`w-8.5 h-8.5 rounded-xl flex items-center justify-center shrink-0 ${
                  isUser 
                    ? "bg-slate-900 border border-slate-800 text-slate-300" 
                    : "bg-blue-600 shadow-md shadow-blue-900/10 text-slate-950"
                }`}>
                  {isUser ? <User className="w-4 h-4" /> : <Terminal className="w-4 h-4 stroke-[2.5]" />}
                </div>

                {/* Message Content */}
                <div className="space-y-2">
                  <div className={`px-4.5 py-3 rounded-2xl text-sm leading-relaxed ${
                    isUser 
                      ? "bg-slate-900 text-slate-100 border border-slate-800" 
                      : "bg-slate-950 border border-slate-900 text-slate-250 italic"
                  }`}>
                    {msg.message}
                  </div>

                  {/* Immediate feedback render card for User response */}
                  {isUser && msg.score !== undefined && (
                    <div className="p-4 rounded-xl bg-blue-500/5 border border-blue-500/15 space-y-3 max-w-lg mt-1 shadow-inner">
                      <div className="flex items-center justify-between text-[10px] font-bold tracking-wider">
                        <span className="text-slate-400 flex items-center space-x-1.5">
                          <Award className="w-3.5 h-3.5 text-blue-400" />
                          <span>Gemini Calibration Graded</span>
                        </span>
                        <span className={`px-2 py-0.5 rounded ${Number(msg.score) >= 80 ? "bg-emerald-500/15 text-emerald-400" : "bg-blue-500/15 text-blue-400"}`}>
                          SCORE: {Number.isFinite(Number(msg.score)) ? Math.round(Number(msg.score)) : 0}%
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed font-light">{String(msg.feedback || "")}</p>
                      {msg.model_answer && (
                        <div className="pt-2 border-t border-slate-900 space-y-1">
                          <span className="text-[9px] uppercase tracking-wider font-extrabold text-blue-400 flex items-center space-x-1">
                            <BookOpen className="w-3 h-3" />
                            <span>Referential Model Answer</span>
                          </span>
                          <p className="text-[11px] text-slate-400 leading-normal bg-slate-950/40 p-2.5 rounded font-light border border-slate-900">{String(msg.model_answer)}</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {/* Evaluating loader */}
          {isEvaluating && (
            <div className="flex gap-4">
              <div className="w-8.5 h-8.5 rounded-xl bg-blue-600 flex items-center justify-center text-slate-950 animate-pulse">
                <Sparkles className="w-4 h-4 text-slate-900" />
              </div>
              <div className="px-5 py-3.5 rounded-2xl bg-slate-900/50 border border-slate-850 text-xs text-slate-400 flex items-center space-x-2 w-fit">
                <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
                <span>{showHindiUi ? "एआई मार्गदर्शक विश्लेषण कर रहा है..." : "AI Agent is drafting evaluation..."}</span>
              </div>
            </div>
          )}

          {/* Completing report overall block */}
          {isCompleting && (
            <div className="bg-gradient-to-b from-blue-600/10 to-transparent border border-blue-500/20 p-8 rounded-2xl text-center space-y-4 max-w-xl mx-auto">
              <Sparkles className="w-8 h-8 text-blue-400 animate-spin mx-auto" />
              <div className="space-y-1">
                <h3 className="text-md font-semibold text-white">
                  {showHindiUi ? "व्यावसायिक फीडबैक स्कोरकार्ड तैयार किया जा रहा है" : "Compiling Professional Feedback Scorecard"}
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {showHindiUi 
                    ? "जेमिनी एआई आपके सभी जवाबों के इतिहास का समग्र तकनीकी और संचार मूल्यांकन तैयार कर रहा है। कृपया प्रतीक्षा करें..." 
                    : "Gemini is analyzing the overall chat history to draft technical competencies, communication scores, and personalized structural optimizations. Please wait..."}
                </p>
              </div>
            </div>
          )}

          <div ref={chatEndRef} />
        </div>

        {/* Active response input panel positioned flat above spacing */}
        <div className="sticky bottom-6 left-0 right-0 max-w-4xl mx-auto w-full">
          {evaluationResult ? (
            /* Next Question Proceed Button overlay */
            <div className="bg-slate-900 border border-blue-500/30 p-5 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xl shadow-blue-900/5">
              <div className="flex items-center space-x-2 text-xs">
                <CheckCircle className="w-4.5 h-4.5 text-emerald-400" />
                <span className="font-semibold text-slate-200 text-sm">
                  {showHindiUi ? "उत्तर का मूल्यांकन पूरा! स्कोर:" : "Response Graded! Score:"} <span className="text-blue-400">{evaluationResult.score}%</span>
                </span>
              </div>
              <button
                onClick={handleProceed}
                className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-xs transition cursor-pointer"
                id="room-proceed-btn"
              >
                <span>
                  {questionCount >= 4 
                    ? (showHindiUi ? "समग्र रिपोर्ट की समीक्षा करें" : "Review Overall Scorecard") 
                    : (showHindiUi ? "अगले प्रश्न पर चलें" : "Proceed To Next Question")}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            /* Main Voice & Text Input Box container */
            !isCompleting && (
              <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl shadow-xl space-y-3">
                <div className="flex items-center space-x-2">
                  <textarea
                    value={userAnswer}
                    onChange={(e) => setUserAnswer(e.target.value)}
                    placeholder={
                      voiceInputActive 
                        ? (showHindiUi 
                            ? "सुन रहा हूँ... माइक में स्पष्ट बोलें और समाप्त होने पर सबमिट दबाएं।" 
                            : "Listening... speak clearly into your mic and click submit when finished.")
                        : (showHindiUi 
                            ? "अपना विस्तृत उत्तर हिन्दी या अंग्रेजी में टाइप करें, या आवाज रिकॉर्ड करने के लिए माइक दबाएं..." 
                            : "Type your detailed answer, explain concepts, give syntax, or click mic to record voice...")
                    }
                    className="w-full bg-slate-950 border border-slate-850 hover:border-slate-800 focus:border-blue-500 rounded-xl p-3 text-xs md:text-sm text-slate-200 placeholder-slate-600 outline-none transition resize-none h-24"
                    disabled={isEvaluating}
                    id="room-textarea-input"
                  />
                </div>

                <div className="flex items-center justify-between gap-4 border-t border-slate-950 pt-3">
                  {/* Speech Recording Switch */}
                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={handleToggleVoiceInput}
                      disabled={isEvaluating}
                      className={`p-3 rounded-full transition cursor-pointer flex items-center space-x-2 ${
                        voiceInputActive 
                          ? "bg-rose-600 text-white shadow-lg animate-pulse" 
                          : "bg-slate-950 border border-slate-850 text-slate-400 hover:text-white"
                      }`}
                      title={speechSupported ? (voiceInputActive ? "Pause Recording" : "Record Answer via Microphone") : "Microphone not supported"}
                      id="room-toggle-mic"
                    >
                      {voiceInputActive ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-blue-400" />}
                      <span className="text-[10px] uppercase font-bold tracking-wider font-mono pr-1 hidden sm:inline">
                        {voiceInputActive 
                          ? (showHindiUi ? "रिकॉर्डिंग जारी" : "Recording") 
                          : (showHindiUi ? "बोलकर उत्तर दें" : "Speak Answer")}
                      </span>
                    </button>
                    
                    {!speechSupported && (
                      <span className="text-[10px] text-slate-500">Mic works best in Chrome.</span>
                    )}
                    {micError && (
                      <span className="text-[10px] text-rose-300 max-w-xs leading-snug">{micError}</span>
                    )}
                    {isTranscribing && (
                      <span className="text-[10px] text-blue-300">Transcribing audio... your answer will appear in the box.</span>
                    )}
                    {voiceInputActive && !micError && (
                      <span className="text-[10px] text-emerald-300">Recording now. Stop when finished; transcript will appear here.</span>
                    )}
                  </div>

                  {/* Reply command action button */}
                  <button
                    onClick={handleSubmitAnswer}
                    disabled={isEvaluating || isTranscribing || (!userAnswer.trim() && !voiceInputActive)}
                    className="inline-flex items-center justify-center space-x-1.5 px-6 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 text-white disabled:text-slate-500 font-bold text-xs rounded-xl transition cursor-pointer"
                    id="room-submit-answer"
                  >
                    <span>{voiceInputActive && !userAnswer.trim() ? "Stop & Transcribe" : (showHindiUi ? "उत्तर सबमिट करें" : "Submit Answer")}</span>
                    <Send className="w-3 h-3" />
                  </button>
                </div>
              </div>
            )
          )}
        </div>
      </main>
    </div>
  );
}
