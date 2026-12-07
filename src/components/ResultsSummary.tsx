import { useMemo } from 'react';
import { Award, RotateCcw } from 'lucide-react';
import { RoundResult } from '../types/typing';
import {
  computeScoreBreakdown,
  formatDurationMs,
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
  onPlayAgain,
}: ResultsSummaryProps) {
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

      {/* Primary Result Metrics */}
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
          <div className="font-mono tabular-nums text-3xl font-bold text-slate-900">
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
          <div className="font-mono tabular-nums text-3xl font-bold text-slate-900">
            {result.incorrectChars}
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {Math.max(0, result.totalKeystrokes - result.correctKeystrokes)} mistyped keys
          </div>
        </div>
      </div>

      {/* Score Breakdown + Pace Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 border-b border-slate-200">
        <div className="lg:col-span-5 p-6 sm:p-8">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-2">
            <Award className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
            <span>Score Breakdown</span>
          </div>
          <div className="text-xs font-mono text-slate-500 mb-4">
            Score = (WPM × 10) − (Errors × 1) + (Accuracy × 2)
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
                +{breakdown.speedPoints} pts
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 py-2 border-b border-slate-100">
              <div>
                <div className="font-medium text-slate-800">Errors</div>
                <div className="text-xs text-slate-500 font-mono tabular-nums">
                  {result.incorrectChars}{' '}
                  {result.incorrectChars === 1 ? 'error' : 'errors'} × 1
                </div>
              </div>
              <div
                className={`font-mono tabular-nums font-semibold ${
                  breakdown.errorPoints > 0 ? 'text-red-600' : 'text-slate-900'
                }`}
              >
                {breakdown.errorPoints > 0 ? `-${breakdown.errorPoints}` : '0'} pts
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 py-2 border-b border-slate-100">
              <div>
                <div className="font-medium text-slate-800">Accuracy</div>
                <div className="text-xs text-slate-500 font-mono tabular-nums">
                  {result.accuracy.toFixed(1)}% × 2
                </div>
              </div>
              <div className="font-mono tabular-nums font-semibold text-slate-900">
                +{breakdown.accuracyPoints} pts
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

        {/* Pace Timeline */}
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center">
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
      </div>

      {/* Clean Paragraph Display (without correct/mistake highlighting) */}
      <div className="p-6 sm:p-8 bg-slate-50/30">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Competition Paragraph
          </h3>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {totalTypedChars} / {result.totalPassageChars} characters typed
          </span>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6 text-sm sm:text-[15px] leading-relaxed text-slate-700 space-y-4">
          {paragraphs.map((para, idx) => (
            <p
              key={para.startIndex}
              className={idx === 0 ? 'font-semibold text-slate-900' : ''}
            >
              {para.text}
            </p>
          ))}
        </div>
      </div>
    </section>
  );
}
