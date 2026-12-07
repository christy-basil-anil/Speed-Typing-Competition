export type CompetitionStatus = 'READY' | 'PLAYING' | 'FINISHED';

export type FinishReason = 'TIME_UP' | 'COMPLETED';

export interface WpmSample {
  second: number;
  wpm: number;
  accuracy: number;
}

export interface RoundResult {
  id: string;
  finishReason: FinishReason;
  elapsedMs: number;
  netWpm: number;
  grossWpm: number;
  accuracy: number;
  competitionScore: number;
  correctChars: number;
  incorrectChars: number;
  totalPassageChars: number;
  totalKeystrokes: number;
  correctKeystrokes: number;
  completionPercent: number;
  wpmHistory: WpmSample[];
  completedAt: string;
}
