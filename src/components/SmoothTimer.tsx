import { useEffect, useRef, useState } from 'react';
import { CompetitionStatus } from '../types/typing';
import { formatDurationMs } from '../utils/scoring';

interface SmoothTimerProps {
  status: CompetitionStatus;
  startTimestamp: number | null;
  durationMs: number;
  finalElapsedMs?: number;
  onTimeUp: () => void;
  onSecondTick?: (elapsedSeconds: number) => void;
}

export function SmoothTimer({
  status,
  startTimestamp,
  durationMs,
  finalElapsedMs,
  onTimeUp,
  onSecondTick,
}: SmoothTimerProps) {
  const timeTextRef = useRef<HTMLSpanElement | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);
  const [isUrgent, setIsUrgent] = useState(false);

  const onTimeUpRef = useRef(onTimeUp);
  onTimeUpRef.current = onTimeUp;

  const onSecondTickRef = useRef(onSecondTick);
  onSecondTickRef.current = onSecondTick;

  useEffect(() => {
    if (status === 'READY') {
      setIsUrgent(false);
      if (timeTextRef.current) {
        timeTextRef.current.textContent = formatDurationMs(durationMs, true);
      }
      if (barRef.current) {
        barRef.current.style.transform = 'scaleX(1)';
      }
      return;
    }

    if (status === 'FINISHED') {
      const remaining =
        finalElapsedMs !== undefined ? Math.max(0, durationMs - finalElapsedMs) : 0;
      setIsUrgent(false);
      if (timeTextRef.current) {
        timeTextRef.current.textContent = formatDurationMs(remaining, true);
      }
      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${Math.max(0, remaining / durationMs)})`;
      }
      return;
    }

    if (status !== 'PLAYING' || startTimestamp === null) {
      return;
    }

    let rafId = 0;
    let lastReportedSecond = 0;
    let ended = false;
    let urgentFlag = false;

    const tick = () => {
      const now = performance.now();
      const elapsed = Math.max(0, now - startTimestamp);
      const remaining = Math.max(0, durationMs - elapsed);
      const ratio = Math.max(0, Math.min(1, remaining / durationMs));

      if (timeTextRef.current) {
        timeTextRef.current.textContent = formatDurationMs(remaining, true);
      }
      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${ratio})`;
      }

      if (!urgentFlag && remaining <= 15_000 && remaining > 0) {
        urgentFlag = true;
        setIsUrgent(true);
      }

      const wholeElapsedSeconds = Math.floor(elapsed / 1000);
      if (wholeElapsedSeconds > lastReportedSecond) {
        lastReportedSecond = wholeElapsedSeconds;
        onSecondTickRef.current?.(wholeElapsedSeconds);
      }

      if (remaining <= 0 && !ended) {
        ended = true;
        onTimeUpRef.current();
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [status, startTimestamp, durationMs, finalElapsedMs]);

  return (
    <div className="w-full" role="timer" aria-live="off" aria-label="Competition countdown timer">
      <div className="flex items-baseline justify-between gap-4 mb-2">
        <div className="flex items-center gap-2.5 text-xs font-medium text-slate-500">
          <span>
            {status === 'READY'
              ? '2:00 Clock Armed'
              : status === 'FINISHED'
              ? 'Clock Stopped'
              : isUrgent
              ? 'Final 15 Seconds'
              : 'Time Remaining'}
          </span>
        </div>

        <span
          ref={timeTextRef}
          className={`font-mono tabular-nums text-2xl sm:text-3xl font-bold tracking-tight transition-colors duration-200 ${
            isUrgent && status === 'PLAYING'
              ? 'text-red-600'
              : status === 'FINISHED'
              ? 'text-slate-500'
              : 'text-slate-900'
          }`}
        >
          {formatDurationMs(durationMs, true)}
        </span>
      </div>

      <div className="h-2 w-full bg-slate-200/80 rounded-full overflow-hidden">
        <div
          ref={barRef}
          className={`h-full w-full origin-left will-change-transform transition-colors duration-200 ${
            isUrgent && status === 'PLAYING'
              ? 'bg-red-600'
              : status === 'FINISHED'
              ? 'bg-slate-400'
              : 'bg-[#1D4ED8]'
          }`}
          style={{ transform: 'scaleX(1)' }}
        />
      </div>
    </div>
  );
}
