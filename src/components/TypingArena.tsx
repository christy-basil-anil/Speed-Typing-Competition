import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { CompetitionStatus } from '../types/typing';
import { isCharMatch, splitPassageIntoParagraphs } from '../utils/scoring';
import { SmoothTimer } from './SmoothTimer';

interface TypingArenaProps {
  targetText: string;
  typedChars: string[];
  status: CompetitionStatus;
  startTimestamp: number | null;
  durationMs: number;
  liveWpm: number;
  liveAccuracy: number;
  errorCount: number;
  completionPercent: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onInputChange: (nextValue: string) => void;
  onStartRound: () => void;
  onRestartRound: () => void;
  onTimeUp: () => void;
  onSecondTick: (elapsedSeconds: number) => void;
  focusTrigger: number;
}

export function TypingArena({
  targetText,
  typedChars,
  status,
  startTimestamp,
  durationMs,
  liveWpm,
  liveAccuracy,
  errorCount,
  completionPercent,
  soundEnabled,
  onToggleSound,
  onInputChange,
  onStartRound,
  onRestartRound,
  onTimeUp,
  onSecondTick,
  focusTrigger,
}: TypingArenaProps) {
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const activeCharRef = useRef<HTMLSpanElement | null>(null);
  const [isFocused, setIsFocused] = useState(false);

  const paragraphs = useMemo(() => splitPassageIntoParagraphs(targetText), [targetText]);
  const cursorIndex = typedChars.length;

  const focusInput = () => {
    if (status !== 'PLAYING') return;
    inputRef.current?.focus({ preventScroll: true });
  };

  useEffect(() => {
    if (focusTrigger > 0 && status === 'PLAYING') {
      inputRef.current?.focus({ preventScroll: true });
    }
  }, [focusTrigger, status]);

  useEffect(() => {
    if (status === 'READY' && scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [status]);

  useEffect(() => {
    const container = scrollContainerRef.current;
    const activeEl = activeCharRef.current;
    if (!container || !activeEl || status !== 'PLAYING') return;

    const containerRect = container.getBoundingClientRect();
    const activeRect = activeEl.getBoundingClientRect();

    const relativeTop = activeRect.top - containerRect.top;
    const relativeBottom = activeRect.bottom - containerRect.top;

    if (relativeBottom > containerRect.height - 96) {
      container.scrollBy({
        top: relativeBottom - (containerRect.height - 110),
        behavior: 'smooth',
      });
    } else if (relativeTop < 24) {
      container.scrollBy({
        top: relativeTop - 40,
        behavior: 'smooth',
      });
    }
  }, [cursorIndex, status]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab' && status === 'PLAYING') {
      e.preventDefault();
    }
  };

  const handleStartClick = () => {
    onStartRound();
    setTimeout(() => {
      inputRef.current?.focus({ preventScroll: true });
    }, 0);
  };

  return (
    <section
      aria-label="Speed typing competition arena"
      className="bg-white border border-slate-200 rounded-xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden"
    >
      {/* Top Timer & Live Telemetry Strip */}
      <div className="px-6 sm:px-8 pt-6 pb-5 border-b border-slate-200/80 bg-slate-50/50">
        <SmoothTimer
          status={status}
          startTimestamp={startTimestamp}
          durationMs={durationMs}
          onTimeUp={onTimeUp}
          onSecondTick={onSecondTick}
        />

        {/* Workspace Telemetry & Controls */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-8 gap-y-2">
            <div>
              <div className="text-xs font-medium text-slate-500">Speed</div>
              <div className="font-mono tabular-nums text-xl font-semibold text-slate-900">
                {liveWpm} <span className="text-xs font-normal text-slate-500">WPM</span>
              </div>
            </div>

            <div className="h-7 w-px bg-slate-200 hidden sm:block" aria-hidden="true" />

            <div>
              <div className="text-xs font-medium text-slate-500">Accuracy</div>
              <div className="font-mono tabular-nums text-xl font-semibold text-slate-900">
                {liveAccuracy.toFixed(1)}
                <span className="text-xs font-normal text-slate-500">%</span>
              </div>
            </div>

            <div className="h-7 w-px bg-slate-200 hidden sm:block" aria-hidden="true" />

            <div>
              <div className="text-xs font-medium text-slate-500">Errors</div>
              <div
                className={`font-mono tabular-nums text-xl font-semibold ${
                  errorCount > 0 ? 'text-red-600' : 'text-slate-900'
                }`}
              >
                {errorCount}
              </div>
            </div>

            <div className="h-7 w-px bg-slate-200 hidden sm:block" aria-hidden="true" />

            <div>
              <div className="text-xs font-medium text-slate-500">Progress</div>
              <div className="font-mono tabular-nums text-xl font-semibold text-slate-900">
                {completionPercent.toFixed(0)}
                <span className="text-xs font-normal text-slate-500">%</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? 'Mute keystroke audio' : 'Enable keystroke audio'}
              className="inline-flex items-center gap-2 px-3 py-2 min-h-[40px] rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-400" aria-hidden="true" />
              )}
              <span>{soundEnabled ? 'Sound On' : 'Muted'}</span>
            </button>

            {status === 'PLAYING' && (
              <button
                type="button"
                onClick={onRestartRound}
                className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Restart</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Typing Stage */}
      {status === 'READY' ? (
        <div className="px-6 sm:px-8 py-14 sm:py-16 text-center">
          <div className="max-w-lg mx-auto">
            <h2 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
              Ready to Begin
            </h2>
            <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
              The competition text is hidden until you begin. Click start to reveal the
              passage and launch your 2-minute countdown timer.
            </p>

            {/* Score Formula Display */}
            <div className="mt-6 p-4 rounded-lg border border-slate-200 bg-slate-50/70 text-left">
              <div className="text-xs font-medium text-slate-500 mb-1.5">
                Competition Score Formula
              </div>
              <div className="font-mono text-sm sm:text-base font-semibold text-slate-900">
                Score = (WPM × 10) − (Errors × 1) + (Accuracy × 2)
              </div>
              <div className="mt-2 text-xs text-slate-500">
                Net WPM counts 5-character words per minute, each uncorrected error
                subtracts 1 point, and Accuracy is your keystroke precision percentage.
              </div>
            </div>

            <button
              type="button"
              onClick={handleStartClick}
              className="mt-6 inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[44px] rounded-lg bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-[#1E40AF] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
            >
              <Play className="w-4 h-4 fill-current" aria-hidden="true" />
              <span>Start Round</span>
            </button>
          </div>
        </div>
      ) : (
        <div
          onClick={focusInput}
          className="relative px-6 sm:px-8 py-6 sm:py-8 cursor-text"
        >
          {/* Hidden Input Capture */}
          <textarea
            ref={inputRef}
            value={typedChars.join('')}
            onChange={(e) => onInputChange(e.target.value)}
            onKeyDown={handleKeyDown}
            onPaste={(e) => e.preventDefault()}
            onCopy={(e) => e.preventDefault()}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            disabled={status !== 'PLAYING'}
            aria-label="Type the competition passage here"
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            className="absolute opacity-0 w-px h-px pointer-events-none resize-none"
          />

          {/* Scrollable Passage Container */}
          <div
            ref={scrollContainerRef}
            className={`relative h-[300px] sm:h-[330px] overflow-y-auto pr-2 font-mono text-[17px] sm:text-[19px] leading-[1.9] tracking-[-0.01em] select-none transition-opacity duration-200 ${
              status === 'PLAYING' && !isFocused ? 'opacity-45' : 'opacity-100'
            }`}
          >
            {paragraphs.map((para, pIdx) => {
              const isTitleLine = pIdx === 0;
              const breakGlobalIndex = para.startIndex + para.text.length;
              const isBreakTyped = breakGlobalIndex < typedChars.length;
              const isBreakCurrent = breakGlobalIndex === cursorIndex;
              const isBreakCorrect =
                isBreakTyped && isCharMatch('\n', typedChars[breakGlobalIndex]);

              return (
                <p
                  key={para.startIndex}
                  className={`${
                    isTitleLine
                      ? 'font-semibold mb-5'
                      : pIdx < paragraphs.length - 1
                      ? 'mb-5'
                      : 'mb-2'
                  }`}
                >
                  {para.text.split('').map((char, offset) => {
                    const globalIdx = para.startIndex + offset;
                    const isTyped = globalIdx < typedChars.length;
                    const isCurrent = globalIdx === cursorIndex;
                    const typedChar = typedChars[globalIdx];
                    const correct = isTyped && isCharMatch(char, typedChar);

                    let charClass = 'text-slate-400';
                    if (isTyped) {
                      if (correct) {
                        charClass = 'text-emerald-700';
                      } else {
                        charClass =
                          'text-red-700 bg-red-100/95 underline decoration-red-600 decoration-2 underline-offset-4 rounded-[2px]';
                      }
                    } else if (isCurrent) {
                      charClass = 'text-slate-800 bg-[#1D4ED8]/10 rounded-[2px]';
                    }

                    const displayChar =
                      isTyped && !correct && char === ' ' ? '·' : char;

                    return (
                      <span
                        key={globalIdx}
                        ref={isCurrent ? activeCharRef : undefined}
                        className={`relative inline ${charClass}`}
                      >
                        {isCurrent && (
                          <span
                            aria-hidden="true"
                            className={`typing-caret absolute -left-[1.5px] top-[3px] bottom-[3px] w-[2.5px] rounded-full ${
                              isFocused ? 'bg-[#1D4ED8]' : 'bg-slate-400'
                            }`}
                          />
                        )}
                        {displayChar}
                      </span>
                    );
                  })}

                  {para.hasBreakAfter && (
                    <span
                      ref={isBreakCurrent ? activeCharRef : undefined}
                      title="Press Enter for next paragraph"
                      className={`relative inline-flex items-center justify-center ml-1.5 px-1 text-xs align-middle rounded ${
                        isBreakTyped
                          ? isBreakCorrect
                            ? 'text-emerald-700 bg-emerald-50'
                            : 'text-red-700 bg-red-100 underline decoration-red-600'
                          : isBreakCurrent
                          ? 'text-[#1D4ED8] bg-[#1D4ED8]/12 font-semibold'
                          : 'text-slate-300'
                      }`}
                    >
                      {isBreakCurrent && (
                        <span
                          aria-hidden="true"
                          className="typing-caret absolute -left-[2px] top-[1px] bottom-[1px] w-[2.5px] bg-[#1D4ED8] rounded-full"
                        />
                      )}
                      ↵
                    </span>
                  )}
                </p>
              );
            })}
          </div>

          {/* Click-to-Resume Focus Prompt */}
          {status === 'PLAYING' && !isFocused && (
            <div className="absolute inset-0 flex items-center justify-center bg-white/35 backdrop-blur-[1.5px]">
              <button
                type="button"
                onClick={focusInput}
                className="px-5 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-semibold shadow-sm hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Click here to resume typing
              </button>
            </div>
          )}

          {/* Bottom Helper Bar */}
          <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
            <div>
              Press ↵ Enter at paragraph breaks. Green indicates correct characters; red
              indicates errors.
            </div>
            <div className="font-mono tabular-nums text-slate-400">
              {cursorIndex} / {targetText.length} chars
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
