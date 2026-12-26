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

export interface AccuracyResult {
  score: number;
  meaningPreservationScore: number;
  detailRetentionScore: number;
  summary: string;
  omissions: string[];
  additions: string[];
  meaningChanges: string[];
  note: string;
}

export interface PlagiarismResult {
  plagiarismPercentage: number;
  uniquePercentage: number;
  sources: { url: string; title: string; snippet: string; matchPercentage: number }[];
  coverageNote?: string;
}

type ApiAction = 'humanize' | 'detect' | 'plagiarism' | 'accuracy';

async function callGemini<T>(
  action: ApiAction,
  content: string,
  options?: HumanizeOptions,
  comparisonContent?: string,
): Promise<T> {
  if (!content.trim()) {
    throw new Error('Please enter some text before starting this operation.');
  }

  let response: Response;
  try {
    response = await fetch('/api/gemini', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ action, content, options, comparisonContent }),
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'Network error';
    throw new Error(`Unable to reach the AI service: ${detail}`);
  }

  const payload = await response.json().catch(() => ({})) as {
    result?: T;
    error?: string;
  };

  if (!response.ok) {
    throw new Error(payload.error || `AI service request failed (HTTP ${response.status}).`);
  }
  if (payload.result === undefined || payload.result === null) {
    throw new Error('The AI service returned an empty response. Please try again.');
  }
  return payload.result;
}

export async function humanizeContent(
  content: string,
  options: HumanizeOptions,
  onProgress?: (pass: number, total: number) => void,
): Promise<string> {
  onProgress?.(1, 1);
  return callGemini<string>('humanize', content, options);
}

export function detectAI(content: string): Promise<AIDetectionResult> {
  return callGemini<AIDetectionResult>('detect', content);
}

export function checkPlagiarism(content: string): Promise<PlagiarismResult> {
  return callGemini<PlagiarismResult>('plagiarism', content);
}


export function checkAccuracy(original: string, revised: string): Promise<AccuracyResult> {
  if (!original.trim() || !revised.trim()) {
    throw new Error('Both the original and revised text are required for an accuracy check.');
  }
  return callGemini<AccuracyResult>('accuracy', original, undefined, revised);
}
