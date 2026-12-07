import { useMemo, useState } from 'react';
import { Award, RotateCcw } from 'lucide-react';
import { RoundResult } from '../types/typing';
import {
  computeScoreBreakdown,
  formatDurationMs,
  isCharMatch,
  splitPassageIntoParagraphs,
} from '../utils/scoring';

interface ResultsSummaryProps {
  result: RoundResult;
  targetText: string;
  typedChars: string[];
  onPlayAgain: () => void;
}

export function ResultsSummary({
  result,
  targetText,
  typedChars,
  onPlayAgain,
}: ResultsSummaryProps) {
  const [showPassageReview, setShowPassageReview] = useState(false);

  const paragraphs = useMemo(() => splitPassageIntoParagraphs(targetText), [targetText]);

  const breakdown = useMemo(
    () =>
      computeScoreBreakdown({
        netWpm: result.netWpm,
        accuracy: result.accuracy,
        errors: result.incorrectChars,
        correctChars: result.correctChars,
      }),
    [result]
  );

  const accuracyAdjustment = breakdown.accuracyScaledPoints - breakdown.speedBasePoints;
  const totalTypedChars = result.correctChars + result.incorrectChars;

  const chartData = useMemo(() => {
    const samples = result.wpmHistory;
    if (samples.length < 2) return null;

    const width = 560;
    const height = 130;
    const padX = 28;
    const padY = 16;

    const maxWpm = Math.max(40, ...samples.map((s) => s.wpm));
    const maxSec = Math.max(10, samples[samples.length - 1].second);

    const points = samples.map((s) => {
      const x = padX + (s.second / maxSec) * (width - padX * 2);
      const y = height - padY - (s.wpm / maxWpm) * (height - padY * 2);
      return { x, y, ...s };
    });

    const linePath = points
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');

    const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(
      height - padY
    ).toFixed(1)} L ${points[0].x.toFixed(1)} ${(height - padY).toFixed(1)} Z`;

    return { width, height, padX, padY, maxWpm, maxSec, points, linePath, areaPath };
  }, [result.wpmHistory]);

  return (
    <section
      aria-label="Final round score and breakdown"
      className="bg-white border border-slate-200 rounded-xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden"
    >
      {/* Header Result Banner */}
      <div className="px-6 sm:px-8 py-6 border-b border-slate-200 bg-slate-50/60 flex flex-wrap items-center justify-between gap-6">
        <div>
          <div className="text-xs font-medium text-[#1D4ED8] mb-1">
            {result.finishReason === 'COMPLETED'
              ? `Passage Completed · ${formatDurationMs(result.elapsedMs, true)} elapsed`
              : '2:00 Competition Round Complete'}
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Final Result
          </h2>
        </div>

        <div className="flex items-center gap-5">
          <div className="text-right">
            <div className="text-xs font-medium text-slate-500">Final Score</div>
            <div className="font-mono tabular-nums text-3xl sm:text-4xl font-bold text-[#1D4ED8]">
              {result.competitionScore.toLocaleString()}
              <span className="ml-1.5 text-sm font-medium text-slate-500">pts</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onPlayAgain}
            className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-lg bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-[#1E40AF] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Try Again</span>
          </button>
        </div>
      </div>

      {/* Primary Result Metrics: Final Score / Speed / Accuracy / Characters Typed / Errors */}
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 border-b border-slate-200">
        <div className="p-6">
          <div className="text-xs font-medium text-slate-500 mb-1">Speed</div>
          <div className="font-mono tabular-nums text-3xl font-bold text-slate-900">
            {result.netWpm}
            <span className="ml-1.5 text-sm font-medium text-slate-500">WPM</span>
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            Gross: {result.grossWpm} WPM
          </div>
        </div>

        <div className="p-6">
          <div className="text-xs font-medium text-slate-500 mb-1">Accuracy</div>
          <div className="font-mono tabular-nums text-3xl font-bold text-slate-900">
            {result.accuracy.toFixed(1)}
            <span className="ml-0.5 text-sm font-medium text-slate-500">%</span>
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {result.correctKeystrokes} / {result.totalKeystrokes} keys
          </div>
        </div>

        <div className="p-6">
          <div className="text-xs font-medium text-slate-500 mb-1">Characters Typed</div>
          <div className="font-mono tabular-nums text-3xl font-bold text-emerald-700">
            {totalTypedChars}
            <span className="ml-1 text-sm font-medium text-slate-500">
              / {result.totalPassageChars}
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {result.correctChars} correct ({result.completionPercent.toFixed(1)}%)
          </div>
        </div>

        <div className="p-6">
          <div className="text-xs font-medium text-slate-500 mb-1">Errors</div>
          <div
            className={`font-mono tabular-nums text-3xl font-bold ${
              result.incorrectChars > 0 ? 'text-red-600' : 'text-slate-900'
            }`}
          >
            {result.incorrectChars}
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {Math.max(0, result.totalKeystrokes - result.correctKeystrokes)} mistyped keys
          </div>
        </div>
      </div>

      {/* Score Breakdown (Speed, Accuracy, Errors) + Pace Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="lg:col-span-5 p-6 sm:p-8">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-4">
            <Award className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
            <span>Score Breakdown</span>
          </div>

          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-4 py-2 border-b border-slate-100">
              <div>
                <div className="font-medium text-slate-800">Speed</div>
                <div className="text-xs text-slate-500 font-mono tabular-nums">
                  {result.netWpm} WPM × 10
                </div>
              </div>
              <div className="font-mono tabular-nums font-semibold text-slate-900">
                +{breakdown.speedBasePoints} pts
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 py-2 border-b border-slate-100">
              <div>
                <div className="font-medium text-slate-800">Accuracy Scaling</div>
                <div className="text-xs text-slate-500 font-mono tabular-nums">
                  {result.accuracy.toFixed(1)}% keystroke accuracy
                </div>
              </div>
              <div
                className={`font-mono tabular-nums font-semibold ${
                  accuracyAdjustment < 0 ? 'text-amber-700' : 'text-emerald-700'
                }`}
              >
                {accuracyAdjustment >= 0 ? `+${accuracyAdjustment}` : accuracyAdjustment} pts
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 py-2 border-b border-slate-100">
              <div>
                <div className="font-medium text-slate-800">Error Penalty</div>
                <div className="text-xs text-slate-500 font-mono tabular-nums">
                  {result.incorrectChars}{' '}
                  {result.incorrectChars === 1 ? 'error' : 'errors'} × 10
                </div>
              </div>
              <div
                className={`font-mono tabular-nums font-semibold ${
                  breakdown.errorPenalty > 0 ? 'text-red-600' : 'text-slate-900'
                }`}
              >
                {breakdown.errorPenalty > 0 ? `-${breakdown.errorPenalty}` : '0'} pts
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 pt-2">
              <div className="font-semibold text-slate-900">Final Score</div>
              <div className="font-mono tabular-nums text-lg font-bold text-[#1D4ED8]">
                {result.competitionScore.toLocaleString()} pts
              </div>
            </div>
          </div>
        </div>

        {/* Pace Timeline & Passage Mistake Review */}
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div>
            <div className="flex items-center justify-between gap-4 mb-4">
              <div className="text-sm font-semibold text-slate-900">
                Speed Pace Over Round
              </div>
              <div className="text-xs text-slate-500 font-mono tabular-nums">
                1s intervals · WPM
              </div>
            </div>

            {chartData ? (
              <div className="border border-slate-200/80 rounded-lg bg-slate-50/50 p-3">
                <svg
                  viewBox={`0 0 ${chartData.width} ${chartData.height}`}
                  className="w-full h-36 overflow-visible"
                  role="img"
                  aria-label="Line chart showing typing speed in words per minute over the round"
                >
                  <defs>
                    <linearGradient id="paceFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.18" />
                      <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0.01" />
                    </linearGradient>
                  </defs>

                  {[0, 0.5, 1].map((t) => {
                    const y =
                      chartData.height -
                      chartData.padY -
                      t * (chartData.height - chartData.padY * 2);
                    const labelVal = Math.round(t * chartData.maxWpm);
                    return (
                      <g key={t}>
                        <line
                          x1={chartData.padX}
                          y1={y}
                          x2={chartData.width - chartData.padX}
                          y2={y}
                          stroke="#E2E8F0"
                          strokeDasharray="3 3"
                          strokeWidth="1"
                        />
                        <text
                          x={chartData.padX - 6}
                          y={y + 3}
                          textAnchor="end"
                          className="fill-slate-400 text-[10px] font-mono"
                        >
                          {labelVal}
                        </text>
                      </g>
                    );
                  })}

                  <path d={chartData.areaPath} fill="url(#paceFill)" />
                  <path
                    d={chartData.linePath}
                    fill="none"
                    stroke="#1D4ED8"
                    strokeWidth="2.25"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {(() => {
                    const last = chartData.points[chartData.points.length - 1];
                    return (
                      <circle
                        cx={last.x}
                        cy={last.y}
                        r="4"
                        fill="#1D4ED8"
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                    );
                  })()}
                </svg>
              </div>
            ) : (
              <div className="border border-slate-200/80 rounded-lg bg-slate-50/50 p-6 text-center text-xs text-slate-500">
                Complete at least 2 seconds of typing to display your pace timeline.
              </div>
            )}
          </div>

          {/* Toggle Passage Review */}
          <div className="pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between gap-4">
              <div className="text-xs text-slate-500">
                Inspect every character typed during this round
              </div>
              <button
                type="button"
                onClick={() => setShowPassageReview((prev) => !prev)}
                className="px-3.5 py-2 min-h-[38px] rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {showPassageReview ? 'Hide Keystroke Review' : 'Review Mistakes'}
              </button>
            </div>

            {showPassageReview && (
              <div className="mt-4 p-4 rounded-lg border border-slate-200 bg-slate-50/60 max-h-56 overflow-y-auto font-mono text-sm leading-relaxed">
                {paragraphs.map((para) => (
                  <p key={para.startIndex} className="mb-3 last:mb-0">
                    {para.text.split('').map((char, offset) => {
                      const idx = para.startIndex + offset;
                      const isTyped = idx < typedChars.length;
                      const correct = isTyped && isCharMatch(char, typedChars[idx]);

                      if (!isTyped) {
                        return (
                          <span key={idx} className="text-slate-400">
                            {char}
                          </span>
                        );
                      }
                      if (correct) {
                        return (
                          <span key={idx} className="text-emerald-700">
                            {char}
                          </span>
                        );
                      }
                      return (
                        <span
                          key={idx}
                          title={`Expected "${char}", typed "${typedChars[idx]}"`}
                          className="text-red-700 bg-red-100 underline decoration-red-600 decoration-2 underline-offset-2 rounded-[2px]"
                        >
                          {char === ' ' ? '·' : char}
                        </span>
                      );
                    })}
                  </p>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
