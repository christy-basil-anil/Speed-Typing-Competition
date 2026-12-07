import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ResultsSummary } from './components/ResultsSummary';
import { TypingArena } from './components/TypingArena';
import {
  CompetitionStatus,
  FinishReason,
  RoundResult,
  WpmSample,
} from './types/typing';
import {
  PASSAGE_ASSET_PATH,
  ROUND_DURATION_MS,
  computeFinalRoundResult,
  computeLiveMetrics,
  countWords,
  isCharMatch,
  normalizePassageText,
} from './utils/scoring';
import { playKeyClick, playRoundFinishChime } from './utils/sound';

export default function App() {
  const [targetText, setTargetText] = useState<string>('');
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadError, setLoadError] = useState<string>('');

  const [status, setStatus] = useState<CompetitionStatus>('READY');
  const [startTimestamp, setStartTimestamp] = useState<number | null>(null);
  const [typedChars, setTypedChars] = useState<string[]>([]);
  const [totalKeystrokes, setTotalKeystrokes] = useState(0);
  const [correctKeystrokes, setCorrectKeystrokes] = useState(0);
  const [tickSecond, setTickSecond] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [focusTrigger, setFocusTrigger] = useState(0);

  const [finalResult, setFinalResult] = useState<RoundResult | null>(null);

  const statusRef = useRef<CompetitionStatus>(status);
  statusRef.current = status;

  const targetTextRef = useRef<string>(targetText);
  targetTextRef.current = targetText;

  const typedCharsRef = useRef<string[]>(typedChars);
  typedCharsRef.current = typedChars;

  const startTimestampRef = useRef<number | null>(startTimestamp);
  startTimestampRef.current = startTimestamp;

  const keystrokesRef = useRef({ total: 0, correct: 0 });
  const wpmHistoryRef = useRef<WpmSample[]>([]);

  const fetchPassage = useCallback(async () => {
    setLoadState('loading');
    setLoadError('');
    try {
      const response = await fetch(PASSAGE_ASSET_PATH);
      if (!response.ok) {
        throw new Error(`Failed to load passage (${response.status})`);
      }
      const raw = await response.text();
      const normalized = normalizePassageText(raw);
      if (!normalized) {
        throw new Error('Competition passage file is empty.');
      }
      setTargetText(normalized);
      setLoadState('ready');
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Unable to load the competition passage.'
      );
      setLoadState('error');
    }
  }, []);

  useEffect(() => {
    fetchPassage();
  }, [fetchPassage]);

  const wordCount = useMemo(() => countWords(targetText), [targetText]);

  const liveElapsedMs = useMemo(() => {
    if (status === 'READY' || startTimestamp === null) return 0;
    if (status === 'FINISHED' && finalResult) return finalResult.elapsedMs;
    return Math.max(tickSecond * 1000, performance.now() - startTimestamp);
  }, [status, startTimestamp, tickSecond, finalResult]);

  const liveMetrics = useMemo(() => {
    return computeLiveMetrics({
      targetText,
      typedChars,
      elapsedMs: liveElapsedMs,
      totalKeystrokes,
      correctKeystrokes,
    });
  }, [targetText, typedChars, liveElapsedMs, totalKeystrokes, correctKeystrokes]);

  const finishRound = useCallback(
    (reason: FinishReason) => {
      if (statusRef.current === 'FINISHED') return;

      const startedAt = startTimestampRef.current ?? performance.now();
      const elapsedMs =
        reason === 'TIME_UP' ? ROUND_DURATION_MS : performance.now() - startedAt;

      const currentTyped = typedCharsRef.current;
      const currentTarget = targetTextRef.current;
      const ks = keystrokesRef.current;

      const finalMetrics = computeLiveMetrics({
        targetText: currentTarget,
        typedChars: currentTyped,
        elapsedMs,
        totalKeystrokes: ks.total,
        correctKeystrokes: ks.correct,
      });

      const finalSecond = Math.max(1, Math.round(elapsedMs / 1000));
      const history = [...wpmHistoryRef.current];
      const lastPoint = history[history.length - 1];
      if (!lastPoint || lastPoint.second < finalSecond) {
        history.push({
          second: finalSecond,
          wpm: finalMetrics.netWpm,
          accuracy: finalMetrics.accuracy,
        });
      }

      const result = computeFinalRoundResult({
        targetText: currentTarget,
        typedChars: currentTyped,
        elapsedMs,
        totalKeystrokes: ks.total,
        correctKeystrokes: ks.correct,
        finishReason: reason,
        wpmHistory: history,
      });

      statusRef.current = 'FINISHED';
      setStatus('FINISHED');
      setFinalResult(result);
      playRoundFinishChime(soundEnabled);
    },
    [soundEnabled]
  );

  const handleStartRound = useCallback(() => {
    if (statusRef.current === 'PLAYING' || !targetTextRef.current) return;
    const now = performance.now();
    startTimestampRef.current = now;
    statusRef.current = 'PLAYING';
    wpmHistoryRef.current = [{ second: 0, wpm: 0, accuracy: 100 }];

    setStartTimestamp(now);
    setStatus('PLAYING');
    setTickSecond(0);
    setFocusTrigger((n) => n + 1);
  }, []);

  const handleRestartRound = useCallback(() => {
    statusRef.current = 'READY';
    startTimestampRef.current = null;
    typedCharsRef.current = [];
    keystrokesRef.current = { total: 0, correct: 0 };
    wpmHistoryRef.current = [];

    setStatus('READY');
    setStartTimestamp(null);
    setTypedChars([]);
    setTotalKeystrokes(0);
    setCorrectKeystrokes(0);
    setTickSecond(0);
    setFinalResult(null);
  }, []);

  const handleTimeUp = useCallback(() => {
    finishRound('TIME_UP');
  }, [finishRound]);

  const handleSecondTick = useCallback((elapsedSeconds: number) => {
    setTickSecond(elapsedSeconds);

    const startedAt = startTimestampRef.current;
    if (!startedAt || statusRef.current !== 'PLAYING') return;

    const metrics = computeLiveMetrics({
      targetText: targetTextRef.current,
      typedChars: typedCharsRef.current,
      elapsedMs: elapsedSeconds * 1000,
      totalKeystrokes: keystrokesRef.current.total,
      correctKeystrokes: keystrokesRef.current.correct,
    });

    wpmHistoryRef.current.push({
      second: elapsedSeconds,
      wpm: metrics.netWpm,
      accuracy: metrics.accuracy,
    });
  }, []);

  const handleInputChange = useCallback(
    (rawNextValue: string) => {
      if (statusRef.current !== 'PLAYING' || !targetTextRef.current) return;

      const normalizedNext = rawNextValue.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
      const capped = normalizedNext.slice(0, targetTextRef.current.length);
      const nextChars = capped.split('');
      const prevChars = typedCharsRef.current;

      if (nextChars.length > prevChars.length) {
        let addedTotal = 0;
        let addedCorrect = 0;
        let lastWasCorrect = true;

        for (let i = prevChars.length; i < nextChars.length; i++) {
          addedTotal++;
          const ok = isCharMatch(targetTextRef.current[i], nextChars[i]);
          if (ok) addedCorrect++;
          lastWasCorrect = ok;
        }

        keystrokesRef.current = {
          total: keystrokesRef.current.total + addedTotal,
          correct: keystrokesRef.current.correct + addedCorrect,
        };

        setTotalKeystrokes(keystrokesRef.current.total);
        setCorrectKeystrokes(keystrokesRef.current.correct);
        playKeyClick(lastWasCorrect, soundEnabled);
      }

      typedCharsRef.current = nextChars;
      setTypedChars(nextChars);

      if (nextChars.length >= targetTextRef.current.length) {
        finishRound('COMPLETED');
      }
    },
    [finishRound, soundEnabled]
  );

  const handleHeaderCta = () => {
    if (status === 'READY') {
      handleStartRound();
    } else {
      handleRestartRound();
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] text-[#0F172A]">
      {/* Clean Top Bar */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#arena"
            className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D4ED8]"
          >
            TypeSprint
          </a>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handleHeaderCta}
              disabled={loadState !== 'ready'}
              className="px-4 py-2 min-h-[40px] rounded-lg bg-[#1D4ED8] text-white text-xs sm:text-sm font-semibold hover:bg-[#1E40AF] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
            >
              {status === 'READY'
                ? 'Start Round'
                : status === 'PLAYING'
                ? 'Restart Round'
                : 'New Round'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-8 sm:py-10">
        <section id="arena" className="scroll-mt-8">
          <div className="mb-6">
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight text-balance max-w-3xl">
              Speed Typing Competition
            </h1>
            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-sm text-slate-500">
              <span>2:00 Official Timer</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {loadState === 'ready' ? `${wordCount} Words` : 'Loading passage...'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {loadState === 'ready' ? `${targetText.length} Characters` : 'Official Prompt'}
              </span>
            </div>
          </div>

          {loadState === 'loading' && (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-500">
              Loading competition passage...
            </div>
          )}

          {loadState === 'error' && (
            <div className="bg-white border border-red-200 rounded-xl p-8 text-center">
              <p className="text-sm font-medium text-red-700">{loadError}</p>
              <button
                type="button"
                onClick={fetchPassage}
                className="mt-4 px-4 py-2 min-h-[40px] rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Retry Loading Passage
              </button>
            </div>
          )}

          {loadState === 'ready' && status !== 'FINISHED' && (
            <TypingArena
              targetText={targetText}
              typedChars={typedChars}
              status={status}
              startTimestamp={startTimestamp}
              durationMs={ROUND_DURATION_MS}
              liveWpm={liveMetrics.netWpm}
              liveAccuracy={liveMetrics.accuracy}
              errorCount={liveMetrics.incorrectChars}
              completionPercent={liveMetrics.completionPercent}
              soundEnabled={soundEnabled}
              onToggleSound={() => setSoundEnabled((prev) => !prev)}
              onInputChange={handleInputChange}
              onStartRound={handleStartRound}
              onRestartRound={handleRestartRound}
              onTimeUp={handleTimeUp}
              onSecondTick={handleSecondTick}
              focusTrigger={focusTrigger}
            />
          )}

          {loadState === 'ready' && status === 'FINISHED' && finalResult && (
            <ResultsSummary
              result={finalResult}
              targetText={targetText}
              typedChars={typedChars}
              onPlayAgain={handleRestartRound}
            />
          )}
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-5xl mx-auto px-6 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>TypeSprint Speed Typing Competition</span>
          <span>2-Minute Timed Passage Challenge</span>
        </div>
      </footer>
    </div>
  );
}
