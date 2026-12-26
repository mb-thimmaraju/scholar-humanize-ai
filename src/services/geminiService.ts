import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export interface HumanizeOptions {
  academicLevel: 'Undergraduate' | 'Graduate' | 'PhD' | 'IEEE/Journal';
  tone: 'Formal' | 'Analytical' | 'Persuasive';
  deep?: boolean;
  trainingEpochs?: number;
  plagiarismFree?: boolean;
}

export interface AIDetectionResult {
  aiPercentage: number;
  humanPercentage: number;
  segments: { text: string; isAI: boolean; probability: number }[];
}

export interface PlagiarismResult {
  plagiarismPercentage: number;
  uniquePercentage: number;
  sources: { url: string; title: string; snippet: string; matchPercentage: number }[];
}

export async function checkPlagiarism(content: string): Promise<PlagiarismResult> {
  const model = "gemini-3-flash-preview";
  
  const systemInstruction = `
    You are a plagiarism detection assistant. Your task is to analyze the provided text and identify potential matches from the web.
    
    1. Use the provided Google Search results to find content that matches or is highly similar to the input text.
    2. Calculate an overall plagiarism percentage (0-100).
    3. Identify specific sources where the content might have originated.
    4. For each source, provide the URL, title, a brief snippet of the matching text, and an estimated match percentage.
    
    Return a JSON object with:
    - plagiarismPercentage: Overall percentage of the text that appears plagiarized.
    - uniquePercentage: Overall percentage of the text that appears unique.
    - sources: Array of { url: string, title: string, snippet: string, matchPercentage: number }.
  `;

  const response = await ai.models.generateContent({
    model,
    contents: `Check this text for plagiarism: ${content}`,
    config: {
      systemInstruction,
      tools: [{ googleSearch: {} }],
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          plagiarismPercentage: { type: Type.NUMBER },
          uniquePercentage: { type: Type.NUMBER },
          sources: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                url: { type: Type.STRING },
                title: { type: Type.STRING },
                snippet: { type: Type.STRING },
                matchPercentage: { type: Type.NUMBER }
              },
              required: ["url", "title", "snippet", "matchPercentage"]
            }
          }
        },
        required: ["plagiarismPercentage", "uniquePercentage", "sources"]
      }
    },
  });

  try {
    return JSON.parse(response.text || "{}");
  } catch (e) {
    console.error("Failed to parse plagiarism result", e);
    return { plagiarismPercentage: 0, uniquePercentage: 100, sources: [] };
  }
}

export async function detectAI(content: string): Promise<AIDetectionResult> {
  const model = "gemini-3-flash-preview";
  
  const systemInstruction = `
    You are a sophisticated AI detection engine designed to distinguish between robotic, predictable AI text and nuanced, varied human writing.
    
    Detection Criteria:
    - AI text often has uniform sentence length, perfect grammar, and predictable transitions (e.g., "Furthermore", "In conclusion").
    - Human text has "burstiness" (varied sentence lengths) and "perplexity" (unpredictable word choices).
    
    Analyze the given text and identify segments that are likely AI-generated.
    Break the text into full sentences.
    For each sentence, determine the probability (0-1) that it is AI-generated.
    
    CRITICAL: High-quality academic writing by humans can be formal. Do not flag text as AI just because it uses complex vocabulary. Look for the "soul" of the writing—the unpredictable flow, the varied sentence structures, and the unique way of connecting ideas.
    
    Return a JSON object with:
    - aiPercentage: Overall percentage of the text that is AI-generated (0-100).
    - humanPercentage: Overall percentage of the text that is human-written (0-100).
    - segments: Array of { text: string, isAI: boolean, probability: number }.
    
    A segment is considered AI if probability > 0.7. Be careful not to flag high-quality human academic writing as AI just because it is formal.
  `;

  const response = await ai.models.generateContent({
    model,
    contents: content,
    config: {
      systemInstruction,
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
                probability: { type: Type.NUMBER }
              },
              required: ["text", "isAI", "probability"]
            }
          }
        },
        required: ["aiPercentage", "humanPercentage", "segments"]
      }
    },
  });

  try {
    return JSON.parse(response.text || "{}");
  } catch (e) {
    console.error("Failed to parse AI detection result", e);
    return { aiPercentage: 0, humanPercentage: 100, segments: [{ text: content, isAI: false, probability: 0 }] };
  }
}

export async function humanizeContent(
  content: string, 
  options: HumanizeOptions, 
  onProgress?: (pass: number, total: number) => void
) {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("Gemini API key is missing. Add GEMINI_API_KEY to your environment and restart the app.");
  }

  // Use the Flash model already used by this app's detection and plagiarism features.
  // It is a faster first-pass choice for interactive humanization requests.
  const model = "gemini-3-flash-preview";
  const epochs = options.trainingEpochs || 1;
  
  // Base instruction set
  const getSystemInstruction = (isRefinement = false, pass = 1) => `
    You are a world-class academic editor and human writer. Your goal is to take the provided ideas and express them completely in your own words, as if you are explaining them to a colleague in a high-stakes academic setting.
    
    ${isRefinement ? `REFINEMENT PASS ${pass}/${epochs}: You are reviewing a previous draft. Your goal is to identify any remaining "AI-like" patterns and eliminate them. Look for over-perfect grammar, predictable transitions, and lack of "burstiness."` : 'INITIAL TRANSFORMATION:'}

    STRICT HUMANIZATION PROTOCOLS:
    1. **Total Structural Overhaul**: Do NOT follow the original flow. If the original starts with a definition, you might start with a problem or a personal observation. Break the "AI rhythm."
    2. **Vocabulary De-robotization**: Avoid "AI-favored" words that scream "GPT": 
       - Instead of "paradigm," use "way of thinking" or "model."
       - Instead of "tethering," use "connecting" or "linking."
       - Instead of "unprecedented," use "new" or "rare."
       - Instead of "byproduct," use "side effect" or "result."
       - Avoid: "moreover," "furthermore," "in conclusion," "it is important to note," "delve," "comprehensive," "robust," "seamless."
    3. **Extreme Burstiness**: Humans don't write in balanced, rhythmic sentences. Mix 3-word sentences with 30-word sentences. Use parenthetical asides (like this one) to break the flow.
    4. **Intentional Imperfection**: Use slightly less "perfect" grammar where it feels natural. Use contractions (it's, don't) if appropriate for the tone. Use "I" or "we" to ground the text in human experience.
    5. **Concept Re-mapping**: Don't just rewrite the text. Think: "How would a tired but brilliant student explain this at 2 AM?" Use metaphors that aren't clichés.
    ${options.plagiarismFree ? `
    6. **PLAGIARISM-FREE PROTOCOL**: You must ensure the content is 100% original. Do not use phrases or sentence structures that are commonly found in online sources. Paraphrase all ideas using unique, idiosyncratic language. Avoid "copy-paste" logic at all costs.
    ` : ''}
    ${options.deep ? `
    7. **DEEP HUMANIZATION MODE**: You must be extremely aggressive. If the original text is too structured, tear it down completely. Use more idiosyncratic phrasing, varied sentence lengths, and non-linear logic. Avoid all "AI-like" symmetry.
    ` : ''}
    
    Academic Level: ${options.academicLevel}
    Tone: ${options.tone}
    
    Output ONLY the rewritten, humanized text. Do not include any meta-commentary.
  `;

  let currentContent = content;

  // Keep the interactive request to one reliable pass. The previous implementation
  // made up to five sequential model calls, multiplying latency and timeout risk.
  // trainingEpochs remains accepted for backward compatibility with existing UI settings.
  const actualPasses = 1;
  
  for (let i = 0; i < actualPasses; i++) {
    if (onProgress) onProgress(i + 1, actualPasses);
    
    try {
      const response = await ai.models.generateContent({
        model,
        contents: currentContent,
        config: {
          systemInstruction: getSystemInstruction(false, i + 1),
          temperature: 1.0,
          topP: 0.95,
          topK: 60,
        },
      });

      const generatedText = response.text?.trim();
      if (!generatedText) {
        throw new Error("Gemini returned an empty response. Please try again with a shorter passage.");
      }
      currentContent = generatedText;
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new Error(`Gemini humanization request failed: ${detail}`);
    }
  }

  return currentContent;
}
