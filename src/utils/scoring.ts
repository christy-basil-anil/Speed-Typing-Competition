import { FinishReason, RoundResult, WpmSample } from '../types/typing';

export const ROUND_DURATION_MS = 120_000; // 2 minutes
export const PASSAGE_ASSET_PATH = `${import.meta.env.BASE_URL}assets/aistudio/stype_58f8cfac.txt`;

/**
 * Normalizes raw text from the competition .txt file:
 * - Converts CRLF/CR to LF
 * - Trims leading/trailing whitespace
 * - Collapses multi-line blank gaps into single '\n' paragraph transitions
 */
export function normalizePassageText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join('\n');
}

export interface PassageParagraph {
  text: string;
  startIndex: number;
  hasBreakAfter: boolean;
}

export function splitPassageIntoParagraphs(normalizedText: string): PassageParagraph[] {
  const lines = normalizedText.split('\n');
  const paragraphs: PassageParagraph[] = [];
  let cursor = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const hasBreakAfter = i < lines.length - 1;
    paragraphs.push({
      text: line,
      startIndex: cursor,
      hasBreakAfter,
    });
    cursor += line.length + (hasBreakAfter ? 1 : 0);
  }

  return paragraphs;
}

/**
 * Matches typed character against expected target character.
 * Accepts standard keyboard hyphen '-' for en-dash '–' / em-dash '—'
 * and straight quotes for curly quotes so standard keyboards are never penalized.
 */
export function isCharMatch(expected: string, typed: string): boolean {
  if (expected === typed) return true;
  if ((expected === '–' || expected === '—') && typed === '-') return true;
  if ((expected === '‘' || expected === '’') && typed === "'") return true;
  if ((expected === '“' || expected === '”') && typed === '"') return true;
  return false;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function computeLiveMetrics(params: {
  targetText: string;
  typedChars: string[];
  elapsedMs: number;
  totalKeystrokes: number;
  correctKeystrokes: number;
}) {
  const { targetText, typedChars, elapsedMs, totalKeystrokes, correctKeystrokes } = params;

  let correctChars = 0;
  let incorrectChars = 0;

  for (let i = 0; i < typedChars.length; i++) {
    if (isCharMatch(targetText[i], typedChars[i])) {
      correctChars++;
    } else {
      incorrectChars++;
    }
  }

  const safeElapsedMs = Math.max(elapsedMs, 500);
  const elapsedMinutes = safeElapsedMs / 60_000;

  const grossWpm = Math.round((typedChars.length / 5) / elapsedMinutes);
  const netWpm = Math.max(0, Math.round((correctChars / 5) / elapsedMinutes));

  const accuracy =
    totalKeystrokes > 0
      ? Math.round((correctKeystrokes / totalKeystrokes) * 1000) / 10
      : 100;

  const completionPercent =
    targetText.length > 0
      ? Math.min(100, Math.round((typedChars.length / targetText.length) * 1000) / 10)
      : 0;

  return {
    correctChars,
    incorrectChars,
    grossWpm,
    netWpm,
    accuracy,
    completionPercent,
  };
}

/**
 * Computes Total Points strictly from:
 * 1. Speed (Net WPM)
 * 2. Accuracy (%)
 * 3. Errors (Uncorrected errors penalty)
 */
export function computeScoreBreakdown(params: {
  netWpm: number;
  accuracy: number;
  errors: number;
  correctChars: number;
}) {
  const { netWpm, accuracy, errors, correctChars } = params;

  if (correctChars === 0) {
    return {
      speedBasePoints: 0,
      accuracyScaledPoints: 0,
      errorPenalty: errors * 10,
      competitionScore: 0,
    };
  }

  const speedBasePoints = netWpm * 10;
  const accuracyScaledPoints = Math.round(speedBasePoints * (accuracy / 100));
  const errorPenalty = errors * 10;
  const competitionScore = Math.max(0, accuracyScaledPoints - errorPenalty);

  return {
    speedBasePoints,
    accuracyScaledPoints,
    errorPenalty,
    competitionScore,
  };
}

export function computeFinalRoundResult(params: {
  targetText: string;
  typedChars: string[];
  elapsedMs: number;
  totalKeystrokes: number;
  correctKeystrokes: number;
  finishReason: FinishReason;
  wpmHistory: WpmSample[];
}): RoundResult {
  const {
    targetText,
    typedChars,
    elapsedMs,
    totalKeystrokes,
    correctKeystrokes,
    finishReason,
    wpmHistory,
  } = params;

  const clampedElapsedMs =
    finishReason === 'TIME_UP'
      ? ROUND_DURATION_MS
      : Math.min(ROUND_DURATION_MS, Math.max(250, elapsedMs));

  const metrics = computeLiveMetrics({
    targetText,
    typedChars,
    elapsedMs: clampedElapsedMs,
    totalKeystrokes,
    correctKeystrokes,
  });

  const { competitionScore } = computeScoreBreakdown({
    netWpm: metrics.netWpm,
    accuracy: metrics.accuracy,
    errors: metrics.incorrectChars,
    correctChars: metrics.correctChars,
  });

  return {
    id: `run_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    finishReason,
    elapsedMs: clampedElapsedMs,
    netWpm: metrics.netWpm,
    grossWpm: metrics.grossWpm,
    accuracy: metrics.accuracy,
    competitionScore,
    correctChars: metrics.correctChars,
    incorrectChars: metrics.incorrectChars,
    totalPassageChars: targetText.length,
    totalKeystrokes,
    correctKeystrokes,
    completionPercent: metrics.completionPercent,
    wpmHistory,
    completedAt: new Date().toISOString(),
  };
}

export function formatDurationMs(ms: number, includeTenths = true): string {
  const clamped = Math.max(0, ms);
  const totalTenths = Math.floor(clamped / 100);
  const tenths = totalTenths % 10;
  const totalSeconds = Math.floor(totalTenths / 10);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');

  return includeTenths ? `${mm}:${ss}.${tenths}` : `${mm}:${ss}`;
}
