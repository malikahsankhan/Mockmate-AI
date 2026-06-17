export type InterviewLanguage = "en" | "hi" | "ur";

export const LANGUAGE_LABELS: Record<InterviewLanguage, string> = {
  en: "English",
  hi: "Hindi",
  ur: "Urdu",
};

export const normalizeInterviewLanguage = (value: string | null | undefined): InterviewLanguage => {
  return value === "hi" || value === "ur" ? value : "en";
};

export const getStoredInterviewLanguage = (id?: string): InterviewLanguage => {
  if (!id) return "en";
  return normalizeInterviewLanguage(localStorage.getItem(`language_${id}`));
};

export const isSouthAsianLanguage = (language: InterviewLanguage) => {
  return language === "hi" || language === "ur";
};

export const getSpeechRecognitionLang = (language: InterviewLanguage) => {
  if (language === "hi") return "hi-IN";
  if (language === "ur") return "ur-PK";
  return "en-US";
};

export const getSpeechSynthesisLang = getSpeechRecognitionLang;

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

export const formatTextForInterviewLanguage = (text: string, language: InterviewLanguage) => {
  if (language !== "ur") return text;
  return URDU_TECH_TERM_REPLACEMENTS.reduce(
    (value, [pattern, replacement]) => value.replace(pattern, replacement),
    text
  );
};

export const findVoiceForLanguage = (voices: SpeechSynthesisVoice[], language: InterviewLanguage) => {
  const preferred = getSpeechSynthesisLang(language).toLowerCase();
  const languageName = language === "hi" ? "hindi" : language === "ur" ? "urdu" : "english";
  return voices.find((voice) => {
    const lang = voice.lang.toLowerCase();
    const name = voice.name.toLowerCase();
    return lang === preferred || lang.startsWith(language) || name.includes(languageName);
  }) || null;
};
