import { GoogleGenAI, Type } from "@google/genai";

type RequestBody = {
  action?: "humanize" | "detect" | "plagiarism" | "accuracy";
  content?: string;
  comparisonContent?: string;
  options?: {
    academicLevel?: "Undergraduate" | "Graduate" | "PhD" | "IEEE/Journal";
    tone?: "Formal" | "Analytical" | "Persuasive";
    deep?: boolean;
    trainingEpochs?: number;
    plagiarismFree?: boolean;
  };
};

type ApiRequest = {
  method?: string;
  body?: RequestBody;
  headers?: Record<string, string | string[] | undefined>;
};

type ApiResponse = {
  setHeader(name: string, value: string): void;
  status(code: number): ApiResponse;
  json(body: unknown): void;
};

const MODEL = "gemini-3-flash-preview";
const MAX_CONTENT_LENGTH = 30_000;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 30;

// Best-effort per-instance protection. For a multi-instance deployment, use a
// shared rate-limit store before exposing this endpoint to significant traffic.
const requestCounts = new Map<string, { count: number; resetAt: number }>();

function getClientKey(req: ApiRequest): string {
  const forwarded = req.headers?.["x-forwarded-for"];
  const ip = Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(",")[0];
  return (ip || "unknown").trim().slice(0, 100);
}

function isRateLimited(key: string): boolean {
  const now = Date.now();
  const current = requestCounts.get(key);
  if (!current || current.resetAt <= now) {
    requestCounts.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }
  current.count += 1;
  return current.count > RATE_LIMIT_MAX_REQUESTS;
}

function parseModelJson<T>(text: string | undefined, fallbackMessage: string): T {
  if (!text?.trim()) throw new Error(fallbackMessage);
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error("The AI service returned an invalid response. Please try again.");
  }
}

async function runHumanize(ai: GoogleGenAI, content: string, options: NonNullable<RequestBody["options"]>) {
  const systemInstruction = `
    You are a careful academic editor. Rewrite the supplied text to improve clarity, natural flow, and readability while preserving the author's original meaning, evidence, citations, and technical terminology.
    Do not invent facts, references, data, quotations, or personal experiences. Do not intentionally add grammatical errors or claim that the result will evade AI detectors. Keep an appropriate academic register.

    Academic Level: ${options.academicLevel || "Graduate"}
    Tone: ${options.tone || "Formal"}
    ${options.deep ? "Use a more substantial structural and sentence-level revision while preserving meaning." : "Make a moderate clarity and style revision."}
    ${options.plagiarismFree ? "Use original wording, but do not claim that paraphrasing guarantees originality or plagiarism-free status." : ""}
    Output only the revised text.
  `;

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: content,
    config: {
      systemInstruction,
      temperature: 0.7,
      topP: 0.95,
      topK: 40,
    },
  });

  const result = response.text?.trim();
  if (!result) throw new Error("The AI service returned an empty response. Please try a shorter passage.");
  return result;
}

async function runDetection(ai: GoogleGenAI, content: string) {
  const response = await ai.models.generateContent({
    model: MODEL,
    contents: content,
    config: {
      systemInstruction: `
        Assess the writing for linguistic patterns that may be associated with AI-generated text. This is an uncertain estimate, not proof of authorship. Do not infer authorship from formal academic language alone.
        Break the text into sentences. Return aiPercentage and humanPercentage as estimates from 0 to 100 that sum to 100, plus sentence-level segments with text, isAI, and probability (0 to 1).
        Return only valid JSON matching the supplied schema.
      `,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          aiPercentage: { type: Type.NUMBER },
          humanPercentage: { type: Type.NUMBER },
          segments: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                text: { type: Type.STRING },
                isAI: { type: Type.BOOLEAN },
                probability: { type: Type.NUMBER },
              },
              required: ["text", "isAI", "probability"],
            },
          },
        },
        required: ["aiPercentage", "humanPercentage", "segments"],
      },
    },
  });

  return parseModelJson<{
    aiPercentage: number;
    humanPercentage: number;
    segments: { text: string; isAI: boolean; probability: number }[];
  }>(response.text, "The AI detection service returned an empty response.");
}

async function runPlagiarismCheck(ai: GoogleGenAI, content: string) {
  const response = await ai.models.generateContent({
    model: MODEL,
    contents: `Check this text for possible textual overlap. Text:\n\n${content}`,
    config: {
      systemInstruction: `
        You are an assistant for preliminary plagiarism screening. Use available Google Search results to identify potentially similar sources. A search-based scan cannot establish originality or prove plagiarism, and coverage is incomplete. Clearly treat percentages as estimates, not definitive measurements.
        Return plagiarismPercentage, uniquePercentage, and sources containing url, title, snippet, and matchPercentage. Return only valid JSON matching the schema.
      `,
      tools: [{ googleSearch: {} }],
      temperature: 0.1,
    },
  });

  const raw = response.text || "";
  const first = raw.indexOf("{");
  const last = raw.lastIndexOf("}");
  const json = first >= 0 && last > first ? raw.slice(first, last + 1) : "";
  return parseModelJson<{
    plagiarismPercentage: number;
    uniquePercentage: number;
    sources: { url: string; title: string; snippet: string; matchPercentage: number }[];
  }>(json, "The plagiarism screening service returned an unreadable response.");
}

 

async function runAccuracyCheck(ai: GoogleGenAI, original: string, revised: string) {
  const response = await ai.models.generateContent({
    model: MODEL,
    contents: `Compare the ORIGINAL text with the REVISED text. Evaluate how faithfully the revised text preserves the original information. Do not reward fluent writing if meaning or details have changed.

ORIGINAL:
${original}

REVISED:
${revised}`,
    config: {
      systemInstruction: `
        You are a strict academic text-fidelity reviewer. Assess only what can be judged by comparing these two passages.
        Score 0-100 based on meaning preservation, retention of key details, and absence of unsupported additions or contradictions.
        Use lower scores when important details are missing, changed, contradicted, or invented. Use high scores only when the revised text faithfully preserves the original. Do not default to or force any score range. Do not assume 90+.
        This is NOT external fact-checking: you cannot verify whether claims in either passage are true in the real world. Do not score citation validity or factual truth without sources.
        Provide a concise summary and concrete lists of omissions, additions, and meaning changes. If none are found, return empty arrays.
        Return only valid JSON matching the supplied schema. Scores must be integers from 0 to 100.
      `,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          score: { type: Type.INTEGER },
          meaningPreservationScore: { type: Type.INTEGER },
          detailRetentionScore: { type: Type.INTEGER },
          summary: { type: Type.STRING },
          omissions: { type: Type.ARRAY, items: { type: Type.STRING } },
          additions: { type: Type.ARRAY, items: { type: Type.STRING } },
          meaningChanges: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ["score", "meaningPreservationScore", "detailRetentionScore", "summary", "omissions", "additions", "meaningChanges"],
      },
      temperature: 0.1,
    },
  });

  const result = parseModelJson<{
    score: number;
    meaningPreservationScore: number;
    detailRetentionScore: number;
    summary: string;
    omissions: string[];
    additions: string[];
    meaningChanges: string[];
  }>(response.text, "The accuracy review returned an unreadable response.");

  const clampScore = (value: number) => Number.isFinite(value) ? Math.max(0, Math.min(100, Math.round(value))) : 0;
  return {
    ...result,
    score: clampScore(result.score),
    meaningPreservationScore: clampScore(result.meaningPreservationScore),
    detailRetentionScore: clampScore(result.detailRetentionScore),
    summary: String(result.summary || "Review completed."),
    omissions: Array.isArray(result.omissions) ? result.omissions.slice(0, 10) : [],
    additions: Array.isArray(result.additions) ? result.additions.slice(0, 10) : [],
    meaningChanges: Array.isArray(result.meaningChanges) ? result.meaningChanges.slice(0, 10) : [],
    note: "AI estimate of text fidelity only. It does not verify real-world facts, sources, or citations.",
  };
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed. Use POST." });
  }

  const key = getClientKey(req);
  if (isRateLimited(key)) {
    return res.status(429).json({ error: "Too many requests. Please wait a few minutes and try again." });
  }

  const { action, content, comparisonContent, options = {} } = req.body || {};
  if (!["humanize", "detect", "plagiarism", "accuracy"].includes(action || "")) {
    return res.status(400).json({ error: "Invalid AI action." });
  }
  if (typeof content !== "string" || !content.trim()) {
    return res.status(400).json({ error: "Please provide text to process." });
  }
  if (content.length > MAX_CONTENT_LENGTH) {
    return res.status(413).json({ error: `Text is too long. Please limit input to ${MAX_CONTENT_LENGTH.toLocaleString()} characters.` });
  }

  if (action === "accuracy" && (typeof comparisonContent !== "string" || !comparisonContent.trim())) {\n    return res.status(400).json({ error: "Please provide both the original and revised text for an accuracy check." });\n  }\n  if (action === "accuracy" && comparisonContent!.length > MAX_CONTENT_LENGTH) {\n    return res.status(413).json({ error: `Revised text is too long. Please limit it to ${MAX_CONTENT_LENGTH.toLocaleString()} characters.` });\n  }\n\n  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error("GEMINI_API_KEY is not configured for the server function.");
    return res.status(500).json({ error: "The AI service is not configured. Please contact the site administrator." });
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    let result: unknown;
    if (action === "humanize") result = await runHumanize(ai, content, options);
    else if (action === "detect") result = await runDetection(ai, content);
    else if (action === "plagiarism") result = await runPlagiarismCheck(ai, content);\n    else if (action === "accuracy") result = await runAccuracyCheck(ai, content, comparisonContent!);
    return res.status(200).json({ result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown AI service error";
    console.error("Gemini API request failed:", message);
    const status = /rate.?limit|quota|429/i.test(message) ? 429 : 502;
    return res.status(status).json({
      error: status === 429
        ? "The AI service is temporarily rate-limited. Please wait and try again."
        : `The AI request failed: ${message}`,
    });
  }
}
