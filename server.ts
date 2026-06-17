import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local", override: true });
dotenv.config();

const app = express();
app.use(express.json({ limit: "25mb" }));

const DEFAULT_PORT = 3000;
const PORT = Number(process.env.PORT ?? DEFAULT_PORT);

// Lazy initialization of Gemini Client
let geminiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY" || apiKey.trim() === "") {
    return null;
  }
  if (!geminiClient) {
    geminiClient = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return geminiClient;
}

type AiGenerationOptions = {
  temperature?: number;
  json?: boolean;
  maxTokens?: number;
};

type AiProvider = "gemini" | "groq";

function shouldUseFallbackDemo(): boolean {
  const configuredProvider = process.env.AI_PROVIDER?.trim().toLowerCase();
  return ["fallback", "demo", "local", "off", "none"].includes(configuredProvider || "");
}

function getPreferredAiProvider(): AiProvider | null {
  if (shouldUseFallbackDemo()) return null;

  const configuredProvider = process.env.AI_PROVIDER?.trim().toLowerCase();
  const hasGroq = !!process.env.GROQ_API_KEY?.trim();
  const hasGemini = !!getGeminiClient();

  if (configuredProvider === "groq" && hasGroq) return "groq";
  if (configuredProvider === "gemini" && hasGemini) return "gemini";
  if (hasGemini) return "gemini";
  if (hasGroq) return "groq";
  return null;
}

async function generateWithGroq(prompt: string, options: AiGenerationOptions = {}): Promise<string> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GROQ_API_KEY is not configured");
  }

  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.GROQ_MODEL?.trim() || "llama-3.3-70b-versatile",
      messages: [
        {
          role: "system",
          content: options.json
            ? "Return only valid JSON. Do not include markdown, code fences, or explanatory text."
            : "You are a helpful technical interview assistant.",
        },
        { role: "user", content: prompt },
      ],
      temperature: options.temperature ?? 0.7,
      max_completion_tokens: options.maxTokens ?? (options.json ? 1200 : 500),
      ...(options.json ? { response_format: { type: "json_object" } } : {}),
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Groq API error ${response.status}: ${errorText}`);
  }

  const body = await response.json();
  const content = body?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new Error("Groq API returned an empty response");
  }
  return content.trim();
}

async function generateAiText(prompt: string, options: AiGenerationOptions = {}): Promise<{ text: string; provider: AiProvider }> {
  const provider = getPreferredAiProvider();
  if (provider === "groq") {
    return { text: await generateWithGroq(prompt, options), provider };
  }

  if (!provider) {
    if (process.env.GROQ_API_KEY?.trim()) {
      return { text: await generateWithGroq(prompt, options), provider: "groq" };
    }
    throw new Error("No AI provider is configured");
  }

  const ai = getGeminiClient();
  if (!ai) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  try {
    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash",
      contents: prompt,
      config: {
        temperature: options.temperature ?? 0.7,
        ...(options.json ? { responseMimeType: "application/json" } : {}),
      }
    });

    const text = response.text?.trim();
    if (!text) throw new Error("Gemini returned an empty response");
    return { text, provider: "gemini" };
  } catch (error) {
    if (process.env.GROQ_API_KEY?.trim()) {
      console.warn("Gemini failed. Falling back to Groq.", error);
      return { text: await generateWithGroq(prompt, options), provider: "groq" };
    }
    throw error;
  }
}

function parseAiJson(text: string) {
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  return JSON.parse(cleaned || "{}");
}

// Fallback questions to make the app interactive even if their API key is missing
const FALLBACK_QUESTIONS: Record<string, string[]> = {
  "MERN Developer": [
    "Explain the role of Middleware in Express.js. How do you implement a global error-handling middleware?",
    "How does MongoDB's aggregation pipeline work? Can you write a simple example tracing $match and $group phases?",
    "What is the difference between client-side routing and server-side routing in a MERN application? How do you secure React routes?",
    "Explain React's 'Virtual DOM' and Virtual DOM reconciliation. How does React determine what needs to be re-rendered?"
  ],
  "Frontend Developer": [
    "What is Cross-Origin Resource Sharing (CORS)? How do you handle CORS issues when requesting a public API from a frontend?",
    "Explain the difference between 'debouncing' and 'throttling' in JavaScript. In what realistic UI scenarios would you apply each?",
    "Describe the CSS layout systems (Flexbox vs. CSS Grid). When is one layout approach more appropriate than the other?",
    "What is the purpose of 'useCallback' and 'useMemo' hooks in React? Avoid the standard explanation—why can they sometimes make performance worse?"
  ],
  "Backend Developer": [
    "Describe the key differences between SQL (Relational) and NoSQL databases. How do you decide which one to use for an e-commerce order system?",
    "What is connection pooling? Why is it important in database-heavy Node.js applications, and how do you configure it?",
    "Explain how JSON Web Tokens (JWT) are used for stateless auth. How do you securely handle token expiration and refresh tokens on the server?",
    "What are REST bottlenecks? How does GraphQL or gRPC address these issues, and what are their trade-offs?"
  ],
  "React Developer": [
    "Describe the React Fiber reconciliation algorithm. What is 'reconciliation' and how is it different from rendering?",
    "Explain the concept of React Server Components (RSC) vs. Client Components. What are the key architectural advantages?",
    "How does React's Context API compare to global state management libraries like Redux or Zustand? When would you migrate away from Context?",
    "What are clean patterns for handling data fetching, caching, and state synchronization in complex React apps without infinite render loops?"
  ],
  "Node.js Developer": [
    "Explain the Node.js Event Loop. What are the different phases (timers, poll, check, etc.), and what is the role of process.nextTick?",
    "How do Node.js Streams work? Can you describe a scenario where you would use a duplex or transform stream to process files or remote network payloads?",
    "What is the difference between worker threads, child processes, and clustering in Node.js? When are CPU-bound tasks better served by worker threads?",
    "Explain error handling patterns in asynchronous Node.js. How do you prevent uncaught exceptions and memory leaks when using async/await?"
  ]
};

// Fallback questions in Hindi for Hindi interview mode
const FALLBACK_QUESTIONS_HI: Record<string, string[]> = {
  "MERN Developer": [
    "Express.js में Middleware की क्या भूमिका है? आप ग्लोबल एरर-हैंडलिंग (global error-handling) मिडलवेयर कैसे लागू करेंगे?",
    "MongoDB का aggregation pipeline कैसे काम करता है? क्या आप $match और $group चरणों को स्पष्ट करते हुए एक सरल उदाहरण लिख सकते हैं?",
    "एक MERN एप्लीकेशन में client-side routing और server-side routing में क्या अंतर है? आप React रूट को कैसे सुरक्षित करेंगे?",
    "React के Virtual DOM और रीकॉन्सिलिएशन (reconciliation) की व्याख्या करें। React यह कैसे तय करता है कि किसे फिर से रेंडर करने की आवश्यकता है?"
  ],
  "Frontend Developer": [
    "Cross-Origin Resource Sharing (CORS) क्या है? जब आप फ्रंटएंड से किसी पब्लिक API से रिक्वेस्ट करते हैं तो CORS की समस्याओं को कैसे संभालते हैं?",
    "JavaScript में debouncing and throttling के बीच क्या अंतर है? किस व्यावहारिक यूआई (UI) परिदृश्य में आप दोनों में से किसे लागू करेंगे?",
    "CSS लेआउट सिस्टम (Flexbox बनाम CSS Grid) का वर्णन करें। कौन सा लेआउट दृष्टिकोण कब अधिक उपयुक्त होता है?",
    "React में 'useCallback' और 'useMemo' हुक का उद्देश्य क्या है? ये कब प्रदर्शन (performance) को बेहतर बनाने के बजाय खराब कर सकते हैं?"
  ],
  "Backend Developer": [
    "SQL (Relational) और NoSQL डेटाबेस के बीच मुख्य अंतर क्या हैं? आप एक ई-कॉमर्स ऑर्डर सिस्टम के लिए कौन सा डेटाबेस चुनेंगे?",
    "कनेक्शन पूलिंग (Connection Pooling) क्या है? डेटाबेस-गहन Node.js अनुप्रयोगों में यह क्यों महत्वपूर्ण है?",
    "JWT (JSON Web Tokens) स्टेटलेस ऑथेंटिकेशन के लिए कैसे काम करते हैं? सर्वर पर टोकन की समय सीमा (expiration) को कैसे संभाला जाता है?",
    "REST API की सीमाएं क्या हैं? GraphQL या gRPC इन मुद्दों को कैसे हल करते हैं?"
  ],
  "React Developer": [
    "React Fiber रीकॉन्सिलिएशन एल्गोरिथम का वर्णन करें। रीकॉन्सिलिएशन और रेंडरिंग के बीच क्या अंतर है?",
    "React Server Components (RSC) बनाम Client Components की अवधारणा की व्याख्या करें। इनके मुख्य व्यावहारिक लाभ क्या हैं?",
    "React का Context API अन्य ग्लोबल स्टेट मैनेजमेंट लाइब्रेरीज़ (जैसे Redux या Zustand) से कैसे भिन्न है? आप कब Context से माइग्रेट करेंगे?",
    "बिना अनंत रैंडर लूप (infinite render loop) के जटिल React एप्लिकेशन्स में डेटा फ़ेचिंग और स्टेट सिंक्रोनाइज़ेशन को संभालने के सर्वोत्तम तरीके क्या हैं?"
  ],
  "Node.js Developer": [
    "Node.js के Event Loop की व्याख्या करें। इसके विभिन्न चरण (timers, poll, check आदि) क्या हैं और process.nextTick की क्या भूमिका है?",
    "Node.js Streams कैसे काम करते हैं? क्या आप एक ऐसे परिदृश्य का वर्णन कर सकते हैं जहाँ आप बड़ी फ़ाइलों को संसाधित (process) करने के लिए duplex या transform stream का उपयोग करेंगे?",
    "Node.js में worker threads, child processes और clustering के बीच क्या अंतर है?",
    "Asynchronous Node.js में त्रुटि हैंडलिंग (error handling) पैटर्न की व्याख्या करें। आप async/await का उपयोग करते समय अनकैच अपवादों (uncaught exceptions) से कैसे बचते हैं?"
  ]
};

type InterviewLanguage = "en" | "hi" | "ur";

function normalizeLanguage(language: unknown): InterviewLanguage {
  return language === "hi" || language === "ur" ? language : "en";
}

function languageName(language: InterviewLanguage): string {
  if (language === "hi") return "Hindi";
  if (language === "ur") return "Urdu";
  return "English";
}

function questionLanguageInstruction(language: InterviewLanguage): string {
  if (language === "hi") {
    return "Write the question in natural Hindi using Devanagari script. Standard technical terms may remain in English where common.";
  }
  if (language === "ur") {
    return "Write the question in natural Urdu using Urdu Nastaliq/Arabic script. Do not use Latin/English letters for technical terms; transliterate them into Urdu script, for example JavaScript as جاوا اسکرپٹ and API as اے پی آئی.";
  }
  return "Write the question in clear English.";
}

function verbalQuestionStyleInstruction(role: string, difficulty: string, index?: number): string {
  const questionNumber = typeof index === "number" ? ` This is question number ${index + 1} of the interview.` : "";
  const focusAreas = [
    "browser rendering and performance",
    "state management and data flow",
    "API integration and error handling",
    "forms, validation, and UX edge cases",
    "debugging production UI issues",
    "security basics in frontend applications",
    "accessibility and responsive behavior",
    "React component lifecycle and hooks",
  ];
  const focusArea = focusAreas[Math.floor(Math.random() * focusAreas.length)];
  return `Generate one verbal technical interview question for a ${role} candidate at ${difficulty} difficulty.${questionNumber}
The candidate should be able to answer by speaking, without writing code, designing a full endpoint, or completing an implementation task.
Prefer explain, compare, describe, reason-about, debugging approach, trade-off, or real-world usage questions.
Do not ask the candidate to "design", "implement", "build", "write an API", "write code", or produce a full architecture.
Use this focus area for variety: ${focusArea}.
Avoid repeating common trivia questions about null vs undefined, var vs let vs const, hoisting, closures, or simple definitions unless they are explicitly part of a broader debugging scenario.
Keep it concise, practical, and answerable in 1-2 minutes. Ask exactly ONE question. Do not include an answer, code snippet, or intro text.`;
}

function evaluationLanguageInstruction(language: InterviewLanguage): string {
  if (language === "hi") {
    return "The candidate may answer in Hindi, Roman Hindi, Hinglish, or English. Write feedback and modelAnswer in Hindi using Devanagari script.";
  }
  if (language === "ur") {
    return "The candidate may answer in Urdu, Roman Urdu, Hindi, Hinglish, or English. Write feedback and modelAnswer in Urdu using Urdu script.";
  }
  return "The candidate may answer in English. Write feedback and modelAnswer in English.";
}

const URDU_TECH_TERM_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\bJavaScript\b/gi, "جاوا اسکرپٹ"],
  [/\bTypeScript\b/gi, "ٹائپ اسکرپٹ"],
  [/\bReact\b/gi, "ری ایکٹ"],
  [/\bNode\.js\b/gi, "نوڈ جے ایس"],
  [/\bExpress\.js\b/gi, "ایکسپریس جے ایس"],
  [/\bMongoDB\b/gi, "مونگو ڈی بی"],
  [/\bMERN\b/gi, "مرن"],
  [/\bVirtual DOM\b/gi, "ورچوئل ڈوم"],
  [/\bDOM\b/g, "ڈوم"],
  [/\bAPI\b/g, "اے پی آئی"],
  [/\bREST\b/g, "ریسٹ"],
  [/\bGraphQL\b/gi, "گراف کیو ایل"],
  [/\bgRPC\b/g, "جی آر پی سی"],
  [/\bCORS\b/g, "کورس"],
  [/\bJWT\b/g, "جے ڈبلیو ٹی"],
  [/\bSQL\b/g, "ایس کیو ایل"],
  [/\bNoSQL\b/g, "نو ایس کیو ایل"],
  [/\bCSS\b/g, "سی ایس ایس"],
  [/\bHTML\b/g, "ایچ ٹی ایم ایل"],
  [/\bUI\b/g, "یو آئی"],
  [/\bRedux\b/gi, "ریڈکس"],
  [/\bZustand\b/gi, "زوسٹینڈ"],
  [/\bFlexbox\b/gi, "فلیکس باکس"],
  [/\bGrid\b/g, "گرڈ"],
  [/\basync\/await\b/gi, "اے سنک اویٹ"],
  [/\bdebouncing\b/gi, "ڈی باونسنگ"],
  [/\bthrottling\b/gi, "تھروٹلنگ"],
  [/\bmiddleware\b/gi, "مڈل ویئر"],
  [/\brouting\b/gi, "راوٹنگ"],
  [/\bcaching\b/gi, "کیشنگ"],
  [/\bscalability\b/gi, "اسکیل ایبلٹی"],
  [/\bperformance\b/gi, "پرفارمنس"],
];

function formatTextForInterviewLanguage(text: string, language: InterviewLanguage): string {
  if (language !== "ur") return text;
  return URDU_TECH_TERM_REPLACEMENTS.reduce(
    (value, [pattern, replacement]) => value.replace(pattern, replacement),
    text
  );
}

const FALLBACK_QUESTIONS_LOCALIZED: Record<InterviewLanguage, Record<string, string[]>> = {
  en: FALLBACK_QUESTIONS,
  hi: {
    "MERN Developer": [
      "Express.js में middleware की भूमिका क्या है, और आप global error-handling middleware कैसे लागू करेंगे?",
      "MongoDB aggregation pipeline कैसे काम करता है? $match और $group के साथ एक सरल उदाहरण समझाइए।",
      "MERN app में client-side routing और server-side routing में क्या अंतर है?",
      "React Virtual DOM और reconciliation को समझाइए। React कैसे तय करता है कि क्या re-render होना चाहिए?"
    ],
    "Frontend Developer": [
      "CORS क्या है, और frontend से public API call करते समय CORS issue कैसे संभालेंगे?",
      "JavaScript में debouncing और throttling में क्या अंतर है, और आप इन्हें कब इस्तेमाल करेंगे?",
      "Flexbox और CSS Grid में मुख्य अंतर क्या हैं? किस स्थिति में कौन सा बेहतर है?",
      "React में useCallback और useMemo कब performance बेहतर करने के बजाय खराब कर सकते हैं?"
    ],
    "Backend Developer": [
      "SQL और NoSQL databases में मुख्य अंतर क्या हैं, और e-commerce order system के लिए आप कैसे चुनेंगे?",
      "Connection pooling क्या है और database-heavy Node.js apps में यह क्यों जरूरी है?",
      "JWT stateless authentication में कैसे काम करता है, और token expiration/refresh को सुरक्षित तरीके से कैसे संभालेंगे?",
      "REST bottlenecks क्या हैं? GraphQL या gRPC इन्हें कैसे address करते हैं?"
    ],
    "React Developer": [
      "React Fiber reconciliation algorithm क्या है, और reconciliation rendering से कैसे अलग है?",
      "React Server Components और Client Components के practical फायदे क्या हैं?",
      "Context API की तुलना Redux या Zustand से कैसे करेंगे, और कब Context से migrate करेंगे?",
      "Complex React apps में data fetching, caching, और state synchronization को infinite render loop के बिना कैसे संभालेंगे?"
    ],
    "Node.js Developer": [
      "Node.js Event Loop के phases क्या हैं, और process.nextTick की भूमिका क्या है?",
      "Node.js Streams कैसे काम करते हैं? Duplex या transform stream का real use case बताइए।",
      "Worker threads, child processes, और clustering में क्या अंतर है?",
      "Async/await इस्तेमाल करते समय uncaught exceptions और memory leaks से कैसे बचेंगे?"
    ]
  },
  ur: {
    "MERN Developer": [
      "Express.js میں middleware کا کردار کیا ہے، اور آپ global error-handling middleware کیسے implement کریں گے؟",
      "MongoDB aggregation pipeline کیسے کام کرتی ہے؟ $match اور $group کے ساتھ ایک سادہ مثال سمجھائیں۔",
      "MERN application میں client-side routing اور server-side routing میں کیا فرق ہے؟",
      "React کے Virtual DOM اور reconciliation کو سمجھائیں۔ React کیسے فیصلہ کرتا ہے کہ کیا re-render ہونا ہے؟"
    ],
    "Frontend Developer": [
      "CORS کیا ہے، اور frontend سے public API request کرتے وقت CORS issues کیسے handle کریں گے؟",
      "JavaScript میں debouncing اور throttling میں کیا فرق ہے، اور آپ انہیں کن UI scenarios میں استعمال کریں گے؟",
      "Flexbox اور CSS Grid میں بنیادی فرق کیا ہے؟ کس situation میں کون سا layout بہتر ہے؟",
      "React میں useCallback اور useMemo کب performance بہتر کرنے کے بجائے خراب کر سکتے ہیں؟"
    ],
    "Backend Developer": [
      "SQL اور NoSQL databases میں اہم فرق کیا ہیں، اور e-commerce order system کے لیے آپ کیسے انتخاب کریں گے؟",
      "Connection pooling کیا ہے، اور database-heavy Node.js applications میں یہ کیوں ضروری ہے؟",
      "JWT stateless authentication میں کیسے استعمال ہوتا ہے، اور token expiration/refresh کو محفوظ طریقے سے کیسے handle کریں گے؟",
      "REST bottlenecks کیا ہوتے ہیں؟ GraphQL یا gRPC انہیں کیسے address کرتے ہیں؟"
    ],
    "React Developer": [
      "React Fiber reconciliation algorithm کیا ہے، اور reconciliation rendering سے کیسے مختلف ہے؟",
      "React Server Components اور Client Components کے practical advantages کیا ہیں؟",
      "Context API کا Redux یا Zustand سے موازنہ کیسے کریں گے، اور کب Context سے migrate کریں گے؟",
      "Complex React apps میں data fetching، caching، اور state synchronization کو infinite render loops کے بغیر کیسے manage کریں گے؟"
    ],
    "Node.js Developer": [
      "Node.js Event Loop کے phases کیا ہیں، اور process.nextTick کا کردار کیا ہے؟",
      "Node.js Streams کیسے کام کرتے ہیں؟ Duplex یا transform stream کا ایک real-world use case بتائیں۔",
      "Worker threads، child processes، اور clustering میں کیا فرق ہے؟",
      "Async/await استعمال کرتے ہوئے uncaught exceptions اور memory leaks سے کیسے بچیں گے؟"
    ]
  }
};

function getFallbackQuestions(role: string, language: InterviewLanguage): string[] {
  const questionsByRole = FALLBACK_QUESTIONS_LOCALIZED[language] || FALLBACK_QUESTIONS;
  return questionsByRole[role] || questionsByRole["Frontend Developer"] || FALLBACK_QUESTIONS["Frontend Developer"];
}

function normalizePreviousQuestions(previousQuestions: unknown): string[] {
  if (!Array.isArray(previousQuestions)) return [];
  return previousQuestions
    .filter((question): question is string => typeof question === "string")
    .map((question) => question.trim())
    .filter(Boolean);
}

function pickFallbackQuestion(role: string, language: InterviewLanguage, previousQuestions: string[] = [], index = 0): string {
  const questions = getFallbackQuestions(role, language);
  const normalizedPrevious = new Set(previousQuestions.map((question) => question.toLowerCase()));
  const availableQuestions = questions.filter((question) => !normalizedPrevious.has(question.toLowerCase()));
  if (availableQuestions.length > 0) {
    return formatTextForInterviewLanguage(availableQuestions[index % availableQuestions.length], language);
  }
  if (language === "hi") {
    return `${role} role में performance, scalability, और maintainability से जुड़े किसी real production problem को आप कैसे diagnose और solve करेंगे?`;
  }
  if (language === "ur") {
    return `${role} role میں performance، scalability، اور maintainability سے متعلق کسی real production problem کو آپ کیسے diagnose اور solve کریں گے؟`;
  }
  return `For a ${role} role, how would you diagnose and solve a real production issue involving performance, scalability, and maintainability?`;
}

// Endpoints
app.get("/api/config", (req, res) => {
  const provider = getPreferredAiProvider();
  res.json({
    hasGemini: provider === "gemini",
    hasGroq: provider === "groq",
    provider,
    status: provider ? "active" : "demo-mode",
    message: provider
      ? `${provider === "gemini" ? "Gemini" : "Groq"} API initialized successfully.`
      : "Running in interactive Demo Mode with local fallback questions and evaluation."
  });
});

app.post("/api/transcribe", async (req, res) => {
  const { audioBase64, mimeType, language } = req.body || {};
  const apiKey = process.env.GROQ_API_KEY?.trim();

  if (!apiKey) {
    return res.status(400).json({ error: "GROQ_API_KEY is required for voice transcription." });
  }
  if (typeof audioBase64 !== "string" || !audioBase64.trim()) {
    return res.status(400).json({ error: "Audio data is required." });
  }

  try {
    const audioBuffer = Buffer.from(audioBase64, "base64");
    const audioBlob = new Blob([audioBuffer], { type: typeof mimeType === "string" ? mimeType : "audio/webm" });
    const formData = new FormData();
    formData.append("file", audioBlob, "answer.webm");
    formData.append("model", process.env.GROQ_TRANSCRIPTION_MODEL?.trim() || "whisper-large-v3-turbo");
    if (language === "hi") formData.append("language", "hi");
    if (language === "ur") formData.append("language", "ur");

    const response = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: formData,
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Groq transcription error ${response.status}: ${errorText}`);
    }

    const result = await response.json();
    const text = typeof result?.text === "string" ? result.text.trim() : "";
    res.json({ text });
  } catch (err: any) {
    console.error("Transcription error:", err);
    res.status(500).json({ error: err.message || "Failed to transcribe audio." });
  }
});

// 1. Start / Generate initial interview question
app.post("/api/interview/start", async (req, res) => {
  const { role, difficulty, language, previousQuestions, sessionSeed } = req.body;
  const interviewLanguage = normalizeLanguage(language);
  const previousQuestionList = normalizePreviousQuestions(previousQuestions);
  if (!role || !difficulty) {
    return res.status(400).json({ error: "Role and difficulty are required" });
  }

  const aiProvider = getPreferredAiProvider();
  if (!aiProvider) {
    // Return a random high quality fallback question
    const seedOffset = typeof sessionSeed === "string"
      ? [...sessionSeed].reduce((total, char) => total + char.charCodeAt(0), 0)
      : Math.floor(Math.random() * 1000);
    const question = pickFallbackQuestion(role, interviewLanguage, previousQuestionList, seedOffset);
    return res.json({ question, hasGemini: false });
  }

  try {
    let prompt = interviewLanguage === "hi"
      ? `Generate an engaging, single technical interview question in Hindi language (Devanagari script) for a candidate interviewing for a ${role} position at a ${difficulty} difficulty level. 
      The question should be concise, specific, and assess practical knowledge. Do not ask multiple questions. Ask exactly ONE clear technical question.
      Write the question in high-quality Hindi (देवनागरी लिपि). You can use standard technical terms in English inside parentheses, e.g., 'Virtual DOM' or 'Middleware'. 
      Do not provide answers, code snippets, or conversational intro (like "Sure, here is your question:"). Just give the Hindi question text directly.`
      : `Generate an engaging, single technical interview question for a candidate interviewing for a ${role} position at a ${difficulty} difficulty level. 
      The question should be concise, specific, and assess practical knowledge. Do not ask multiple questions. Ask exactly ONE clear technical question. Do not provide answers, code snippets, or conversational intro (like "Sure, here is your question:"). Just give the question text directly.`;
    if (interviewLanguage === "ur") {
      prompt = `Generate an engaging, single technical interview question in Urdu script for a candidate interviewing for a ${role} position at a ${difficulty} difficulty level.
      The question should be concise, specific, and assess practical knowledge. Do not ask multiple questions. Ask exactly ONE clear technical question.
      Write in natural Urdu using Urdu Nastaliq/Arabic script. Do not use Latin/English letters for technical terms; transliterate them into Urdu script, for example JavaScript as جاوا اسکرپٹ, React as ری ایکٹ, and API as اے پی آئی.
      Do not provide answers, code snippets, or conversational intro. Just give the Urdu question text directly.`;
    }
    prompt = `${verbalQuestionStyleInstruction(role, difficulty)}
${questionLanguageInstruction(interviewLanguage)}`;
    if (typeof sessionSeed === "string" && sessionSeed.trim()) {
      prompt += `\nThis is a new interview session with uniqueness seed "${sessionSeed.trim()}". Use the seed only to choose a fresh topic and wording; do not mention it.`;
    }
    if (previousQuestionList.length > 0) {
      prompt += `\nDo not repeat or closely paraphrase any of these previous questions:\n${previousQuestionList.map((question) => `- ${question}`).join("\n")}`;
    }

    const response = await generateAiText(prompt, { temperature: 0.95 });
    const question = formatTextForInterviewLanguage(
      response.text || "Could you explain the difference between state and props in React?",
      interviewLanguage
    );
    res.json({ question, hasGemini: response.provider === "gemini", provider: response.provider });
  } catch (err: any) {
    console.error("AI provider error in start endpoint:", err);
    // Graceful fallback
    res.json({ question: pickFallbackQuestion(role, interviewLanguage, previousQuestionList, Math.floor(Math.random() * 1000)), hasGemini: false, error: err.message });
  }
});

// 2. Next question
app.post("/api/interview/next", async (req, res) => {
  const { role, difficulty, questionCount, language, previousQuestions } = req.body;
  const interviewLanguage = normalizeLanguage(language);
  const previousQuestionList = normalizePreviousQuestions(previousQuestions);
  if (!role || !difficulty) {
    return res.status(400).json({ error: "Role and difficulty are required" });
  }

  const index = questionCount || 1;
  const isLastQuestion = index >= 4; // 5 questions total (0 to 4)

  const aiProvider = getPreferredAiProvider();
  if (!aiProvider) {
    const question = pickFallbackQuestion(role, interviewLanguage, previousQuestionList, index);
    return res.json({ question, isLastQuestion, hasGemini: false });
  }

  try {
    let prompt = interviewLanguage === "hi"
      ? `Generate the next technical interview question in Hindi language (Devanagari script) for a ${role} interview at ${difficulty} difficulty. 
      This is question number ${index + 1} of the interview. It should cover a different topic from previous common technical themes (like database, state, asynchronous tasks, system architecture).
      Make it exactly ONE clear, concise question in Hindi (देवनागरी लिपि) without introductory words or solutions. Feel free to use English technical words in brackets where relevant.`
      : `Generate the next technical interview question for a ${role} interview at ${difficulty} difficulty. 
      This is question number ${index + 1} of the interview. It should cover a different topic from previous common technical themes (like database, state, asynchronous tasks, system architecture).
      Make it exactly ONE clear, concise question without introductory words or solutions.`;
    if (interviewLanguage === "ur") {
      prompt = `Generate the next technical interview question in Urdu script for a ${role} interview at ${difficulty} difficulty.
      This is question number ${index + 1} of the interview. It should cover a different topic from previous common technical themes like database, state, asynchronous tasks, or system architecture.
      Make it exactly ONE clear, concise question in natural Urdu using Urdu script, without introductory words or solutions. Do not use Latin/English letters for technical terms; transliterate them into Urdu script, for example JavaScript as جاوا اسکرپٹ, React as ری ایکٹ, and API as اے پی آئی.`;
    }
    prompt = `${verbalQuestionStyleInstruction(role, difficulty, index)}
It should cover a different topic from previous common technical themes.
${questionLanguageInstruction(interviewLanguage)}`;
    if (previousQuestionList.length > 0) {
      prompt += `\nDo not repeat or closely paraphrase any of these previous questions from this interview:\n${previousQuestionList.map((question) => `- ${question}`).join("\n")}`;
    }

    const response = await generateAiText(prompt, { temperature: 0.8 });
    const question = formatTextForInterviewLanguage(response.text || "", interviewLanguage);
    res.json({ question, isLastQuestion, hasGemini: response.provider === "gemini", provider: response.provider });
  } catch (err: any) {
    console.error("AI provider error in next endpoint:", err);
    res.json({ question: pickFallbackQuestion(role, interviewLanguage, previousQuestionList, index), isLastQuestion, hasGemini: false });
  }
});

// 3. Evaluate user answer
app.post("/api/interview/evaluate", async (req, res) => {
  const { role, difficulty, question, answer, language } = req.body;
  const interviewLanguage = normalizeLanguage(language);
  if (!question) {
    return res.status(400).json({ error: "Question is required to evaluate" });
  }

  const cleanAnswer = answer ? answer.trim() : "";
  if (!cleanAnswer) {
    if (interviewLanguage === "ur") {
      return res.json({
        score: 0,
        feedback: "کوئی جواب فراہم نہیں کیا گیا۔ نمبر حاصل کرنے کے لیے براہ کرم اپنا جواب لکھیں یا بولیں۔",
        modelAnswer: "ایک مکمل جواب جو پوچھے گئے بنیادی تکنیکی نکات کو واضح طور پر address کرے۔"
      });
    }
    if (interviewLanguage === "hi") {
      return res.json({
        score: 0,
        feedback: "कोई उत्तर प्रदान नहीं किया गया था। अंक प्राप्त करने के लिए उम्मीदवारों को उत्तर लिखना या बोलना होगा।",
        modelAnswer: "पूछे गए मुख्य विषयों का समाधान करने वाला एक संपूर्ण उत्तर।"
      });
    }
    return res.json({
      score: 0,
      feedback: "No answer was provided. Candidates must answer or speak to receive points.",
      modelAnswer: "A full response addressing the core concepts asked."
    });
  }

  const aiProvider = getPreferredAiProvider();
  if (!aiProvider) {
    // Generate static mock evaluation
    const score = Math.floor(Math.random() * 30) + 65; // random 65-95
    if (interviewLanguage === "ur") {
      return res.json({
        score,
        feedback: `(Local Evaluator Mode) آپ کا جواب موصول ہو گیا۔ آپ نے بنیادی requirements کو سمجھایا، مگر بہتر score کے لیے practical examples، syntax، اور edge cases پر مزید بات کریں۔`,
        modelAnswer: `اس ${role} topic کے لیے ایک مضبوط جواب میں lifecycle/architecture steps، scalability، caching، type safety یا production concerns کو واضح examples کے ساتھ explain کرنا چاہیے۔`,
        hasGemini: false
      });
    }
    if (interviewLanguage === "hi") {
      return res.json({
        score,
        feedback: `(लोकल मूल्यांकन मोड) आपका उत्तर प्राप्त हुआ। आपने मुख्य आवश्यकताओं को सफलतापूर्वक समझाया। उत्तर को अधिक उपयोगी उदाहरणों, व्यावहारिक सिंटैक्स और किनारों के मामलों (edge cases) पर चर्चा करके और बेहतर बनाया जा सकता था।`,
        modelAnswer: `इस ${role} विषय के लिए एक आदर्श प्रतिक्रिया में संरचनात्मक जीवन चक्र चरणों, सर्वर लोड, और टाइप सुरक्षा या स्केलेबिलिटी जैसी वास्तविक दुनिया की उत्पादन चिंताओं पर चर्चा की जानी चाहिए।`,
        hasGemini: false
      });
    }
    return res.json({
      score,
      feedback: `(Local Evaluator Mode) Your answer was parsed. You successfully explained the core requirements. However, your answer could benefit from deeper examples, practical syntax, and discussing edge cases.`,
      modelAnswer: `A comprehensive answer for this ${role} topic would explain structural lifecycle stages, optimal architectural choices, and cite production concerns like scalability, caching, or type safety.`,
      hasGemini: false
    });
  }

  try {
    let prompt = interviewLanguage === "hi"
      ? `Evaluate the candidate's answer to the technical interview question shown below.
    
    Role: ${role}
    Difficulty: ${difficulty}
    Question: ${question}
    Candidate's Answer: ${cleanAnswer}
    
    The candidate may have answered in Devanagari Hindi, Roman phonetic Hindi, or a mix of Hindi and English (Hinglish). Understand their answer and evaluate its technical correctness accurately.
    
    Write your "feedback" and "modelAnswer" strictly in neat, high-quality HINDI language (Devanagari script, देवनागरी लिपि). Standard technical English terms can be written in English characters or within parentheses where helpful.
    Make the feedback constructive, celebrating correct points, highlighting what was missed, and specifying how to optimize for hiring guidelines.
    
    Your response MUST be valid JSON with the exact fields: "score", "feedback", and "modelAnswer".`
      : `Evaluate the candidate's answer to the technical interview question shown below.
    
    Role: ${role}
    Difficulty: ${difficulty}
    Question: ${question}
    Candidate's Answer: ${cleanAnswer}
    
    Provide an accurate score (integer from 0 to 100), concise professional feedback (praising what went well, pointing out what was missing, and offering actionable tips to improve), and a concise "modelAnswer" (ideal solution).
    
    Your response MUST be valid JSON with the exact fields: "score", "feedback", and "modelAnswer".`;
    if (interviewLanguage === "ur") {
      prompt = `Evaluate the candidate's answer to the technical interview question shown below.

    Role: ${role}
    Difficulty: ${difficulty}
    Question: ${question}
    Candidate's Answer: ${cleanAnswer}

    The candidate may have answered in Urdu script, Roman Urdu, Hindi, Hinglish, or English. Understand their answer and evaluate its technical correctness accurately.
    Write your "feedback" and "modelAnswer" strictly in clear Urdu using Urdu script. Do not use Latin/English letters for technical terms; transliterate them into Urdu script, for example JavaScript as جاوا اسکرپٹ, React as ری ایکٹ, and API as اے پی آئی.
    Make the feedback constructive, praising correct points, explaining what was missing, and giving actionable improvement tips.

    Your response MUST be valid JSON with the exact fields: "score", "feedback", and "modelAnswer".`;
    }

    const response = await generateAiText(prompt, { temperature: 0.2, json: true, maxTokens: 1000 });
    const result = parseAiJson(response.text);
    res.json({
      ...result,
      feedback: typeof result.feedback === "string"
        ? formatTextForInterviewLanguage(result.feedback, interviewLanguage)
        : result.feedback,
      modelAnswer: typeof result.modelAnswer === "string"
        ? formatTextForInterviewLanguage(result.modelAnswer, interviewLanguage)
        : result.modelAnswer,
      hasGemini: response.provider === "gemini",
      provider: response.provider
    });
  } catch (err: any) {
    console.error("AI provider error in evaluate:", err);
    if (interviewLanguage === "ur") {
      res.json({
        score: 75,
        feedback: "آپ کا جواب evaluate ہو گیا۔ آپ نے basic technical familiarity دکھائی، مگر مزید examples اور edge cases شامل کرنے سے جواب مضبوط ہوگا۔",
        modelAnswer: "ایک ideal response میں production performance optimizations، trade-offs، اور practical implementation details واضح ہونے چاہئیں۔",
        hasGemini: false,
        error: err.message
      });
    } else if (interviewLanguage === "hi") {
      res.json({
        score: 75,
        feedback: "आपका उत्तर मूल्यवान था। आपने बुनियादी तकनीकी समझ का अच्छा प्रदर्शन किया है।",
        modelAnswer: "एक आदर्श प्रतिक्रिया में उत्पादन प्रदर्शन अनुकूलन (production performance optimizations) के बारे में विस्तार से बताया जाएगा।",
        hasGemini: false,
        error: err.message
      });
    } else {
      res.json({
        score: 75,
        feedback: "Your answer has been evaluated. You showed good basic technical familiarity with this role.",
        modelAnswer: "An ideal response would detail production performance optimizations.",
        hasGemini: false,
        error: err.message
      });
    }
  }
});

// 4. Finish all interview questions - generate complete score report
app.post("/api/interview/finish", async (req, res) => {
  const { role, difficulty, messages, language } = req.body;
  const interviewLanguage = normalizeLanguage(language);
  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: "Messages array is required" });
  }

  const ai = getGeminiClient();
  if (!ai) {
    if (interviewLanguage === "ur") {
      return res.json({
        overallScore: 82,
        feedbackReport: "مجموعی طور پر اچھی performance رہی۔ آپ نے modern web development، backend structures، اور technical concepts کی مناسب understanding دکھائی۔ مزید مضبوط جواب کے لیے code examples اور trade-offs کو واضح انداز میں بیان کریں۔",
        metrics: {
          technical: 84,
          communication: 80,
          problemSolving: 82
        },
        recommendations: [
          "Technical answers میں practical code examples یا algorithmic steps شامل کریں۔",
          "Database اور architecture questions میں trade-offs کو step-by-step explain کرنے کی practice کریں۔",
          "Runtime complexity، memory limits، caching، اور streaming patterns پر مزید گہرائی پیدا کریں۔"
        ],
        hasGemini: false
      });
    }
    if (interviewLanguage === "hi") {
      return res.json({
        overallScore: 82,
        feedbackReport: "कुल मिलाकर उत्कृष्ट प्रदर्शन। आपने मॉडर्न घटक जीवनचक्र, बैकएंड संरचनाओं और बुनियादी प्रणालियों की ठोस बुनियादी समझ का प्रदर्शन किया। तकनीकी प्रश्नों में डिजाइन पैटर्न और कोड उदाहरणों को और अधिक मजबूती से उजागर करने पर विचार करें।",
        metrics: {
          technical: 84,
          communication: 80,
          problemSolving: 82
        },
        recommendations: [
          "तकनीकी स्पष्टीकरण में व्यावहारिक संरचनात्मक कोड या एल्गोरिदम का उल्लेख करें।",
          "डेटाबेस प्रश्नों में जटिल डेटा संरचनाओं और क्वेरी अनुकूलन रणनीतियों का क्रमबद्ध वर्णन करने का अभ्यास करें।",
          "मेमोरी लोड, रनटाइम जटिलताओं और स्ट्रीमिंग प्रतिमानों (streaming paradigms) से अपनी परिचितता को और गहरा करें।"
        ],
        hasGemini: false
      });
    }
    // Generate a beautiful structured mock finish report
    return res.json({
      overallScore: 82,
      feedbackReport: "Excellent performance overall. You demonstrated sound foundations in modern component lifecycles, backend structures, and state paradigms. Consider highlighting structural design patterns more strongly in structural architecture questions.",
      metrics: {
        technical: 84,
        communication: 80,
        problemSolving: 82
      },
      recommendations: [
        "Incorporate architectural code examples into verbal responses.",
        "Practice outlining complex database designs step-by-step.",
        "Deepen your familiarity with runtime complexities, memory limits, and streaming paradigms."
      ],
      hasGemini: false
    });
  }

  try {
    const interviewHistoryText = messages
      .map((msg: any) => `${msg.sender === "user" ? "Candidate" : "Interviewer"}: ${msg.message} ${msg.score ? `[Score: ${msg.score}/100, Feedback: ${msg.feedback}]` : ""}`)
      .join("\n\n");

    let prompt = interviewLanguage === "hi"
      ? `You are a Senior Technical Recruiter and Interview Grader. Review the following complete technical interview chat history for a ${role} position at ${difficulty} difficulty.
    
    ${interviewHistoryText}
    
    Conduct a highly useful, objective assessment of the candidate's performance. 
    1. Assess the "overallScore" (0-100) based on all answers.
    2. Provide a well-written "feedbackReport" strictly IN HINDI LANGUAGE written in Devanagari script (देवनागरी लिपि), highlighting core technical competencies and areas of evaluation.
    3. Provide scores (0-100) for three key sub-metrics: "technical" (knowledge/accuracy), "communication" (structure, clarity, syntax articulation), and "problemSolving" (approach to edge cases/performance).
    4. Provide 3 highly specific, technical "recommendations" (actionable improvements) as an array of strings IN HINDI (Devanagari script).
    
    Your response MUST be valid JSON with the exact fields: "overallScore", "feedbackReport", "metrics" (with "technical", "communication", "problemSolving" as integers), and "recommendations" (as an array of strings).`
      : `You are a Senior Technical Recruiter and Interview Grader. Review the following complete technical interview chat history for a ${role} position at ${difficulty} difficulty.
    
    ${interviewHistoryText}
    
    Conduct a highly useful, objective assessment of the candidate's performance. 
    1. Assess the "overallScore" (0-100) based on all answers.
    2. Provide a well-written "feedbackReport" (detailed executive summary, highlighting core competencies and performance across topics).
    3. Provide scores (0-100) for three key sub-metrics: "technical" (knowledge/accuracy), "communication" (structure, clarity, syntax articulation), and "problemSolving" (approach to edge cases/performance).
    4. Provide 3 highly specific, technical "recommendations" (actionable improvements) as an array of strings.
    
    Your response MUST be valid JSON with the exact fields: "overallScore", "feedbackReport", "metrics" (with "technical", "communication", "problemSolving" as integers), and "recommendations" (as an array of strings).`;
    if (interviewLanguage === "ur") {
      prompt = `You are a Senior Technical Recruiter and Interview Grader. Review the following complete technical interview chat history for a ${role} position at ${difficulty} difficulty.

    ${interviewHistoryText}

    Conduct a highly useful, objective assessment of the candidate's performance.
    1. Assess the "overallScore" (0-100) based on all answers.
    2. Provide a well-written "feedbackReport" strictly in Urdu using Urdu script, highlighting core technical competencies and areas for improvement.
    3. Provide scores (0-100) for three key sub-metrics: "technical", "communication", and "problemSolving".
    4. Provide 3 highly specific, technical "recommendations" as an array of strings in Urdu script.
    5. Do not use Latin/English letters for technical terms inside feedbackReport or recommendations; transliterate them into Urdu script, for example JavaScript as جاوا اسکرپٹ, React as ری ایکٹ, and API as اے پی آئی.

    Your response MUST be valid JSON with the exact fields: "overallScore", "feedbackReport", "metrics" (with "technical", "communication", "problemSolving" as integers), and "recommendations" (as an array of strings).`;
    }

    const response = await generateAiText(prompt, { temperature: 0.3, json: true, maxTokens: 1400 });
    const result = parseAiJson(response.text);
    res.json({
      ...result,
      feedbackReport: typeof result.feedbackReport === "string"
        ? formatTextForInterviewLanguage(result.feedbackReport, interviewLanguage)
        : result.feedbackReport,
      recommendations: Array.isArray(result.recommendations)
        ? result.recommendations.map((recommendation: unknown) =>
            typeof recommendation === "string"
              ? formatTextForInterviewLanguage(recommendation, interviewLanguage)
              : recommendation
          )
        : result.recommendations,
      hasGemini: response.provider === "gemini",
      provider: response.provider
    });
  } catch (err: any) {
    console.error("AI provider error in finish:", err);
    if (interviewLanguage === "ur") {
      res.json({
        overallScore: 80,
        feedbackReport: "آپ نے interview session مکمل کر لیا۔ آپ کی technical foundation اچھی ہے، مگر جواب کو مزید strong بنانے کے لیے practical examples، edge cases، اور architecture trade-offs واضح کریں۔",
        metrics: {
          technical: 78,
          communication: 82,
          problemSolving: 80
        },
        recommendations: [
          "جواب دیتے وقت coding flow کو step-by-step explain کریں۔",
          "Runtime complexity، memory usage، اور query optimization پر مزید practice کریں۔",
          "مختلف technical approaches کے trade-offs کا واضح موازنہ کریں۔"
        ],
        hasGemini: false,
        error: err.message
      });
    } else if (interviewLanguage === "hi") {
      res.json({
        overallScore: 80,
        feedbackReport: "आपने साक्षात्कार सत्र सफलतापूर्वक पूरा कर लिया है। आपने मानक साधनों और वास्तुशिल्प प्रथाओं का मजबूत ज्ञान प्रदर्शित किया है।",
        metrics: {
          technical: 78,
          communication: 82,
          problemSolving: 80
        },
        recommendations: [
          "क्रमबद्ध विवरण के साथ कोडिंग फ्लो को समझाने का प्रयास करें।",
          "मेमोरी लोड, रनटाइम आवश्यकताओं और क्वेरी अनुकूलन का गंभीर अध्ययन करें।",
          "विभिन्न विकल्पों के बीच व्यावहारिक तुलनात्मक विश्लेषण प्रस्तुत करने की आदत विकसित करें।"
        ],
        hasGemini: false,
        error: err.message
      });
    } else {
      res.json({
        overallScore: 80,
        feedbackReport: "You completed the interview session successfully. You displayed robust knowledge of standard tools, core web capabilities, and architectural practices. With further preparation on code samples, your delivery will be highly polished.",
        metrics: {
          technical: 78,
          communication: 82,
          problemSolving: 80
        },
        recommendations: [
          "Illustrate answers with step-by-step algorithmic steps.",
          "Study internal runtime complexities and query optimization strategies.",
          "Enhance explanations by explaining the system's structural trade-offs explicitly."
        ],
        hasGemini: false,
        error: err.message
      });
    }
  }
});

// Setup Vite on Express development environment
async function startServer() {
  const projectRoot = process.cwd();

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      root: projectRoot,
      configFile: path.join(projectRoot, "vite.config.ts"),
      envDir: projectRoot,
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const listen = (port: number) => {
    const server = app.listen(port, "0.0.0.0", () => {
      console.log(`Server running on http://localhost:${port}`);
    });

    server.on("error", (error: NodeJS.ErrnoException) => {
      if (error.code === "EADDRINUSE" && !process.env.PORT) {
        const nextPort = port + 1;
        console.warn(`Port ${port} is already in use. Trying ${nextPort}...`);
        listen(nextPort);
        return;
      }

      if (error.code === "EADDRINUSE") {
        console.error(`Port ${port} is already in use. Set PORT to a free port and try again.`);
      } else {
        console.error(error);
      }
      process.exit(1);
    });
  };

  listen(PORT);
}

startServer();
