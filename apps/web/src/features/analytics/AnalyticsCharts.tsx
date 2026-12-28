import React from "react";
import type { AttemptTrendPointDto, SectionPerformanceDto } from "@MedPrep/api-contracts";

function masteryColor(pct: number): { stroke: string; bg: string; badge: string; label: string } {
  if (pct >= 75) {
    return {
      stroke: "#059669",
      bg: "bg-emerald-500",
      badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
      label: "Strong",
    };
  }
  if (pct >= 45) {
    return {
      stroke: "#d97706",
      bg: "bg-amber-500",
      badge: "bg-amber-50 text-amber-800 border-amber-200",
      label: "Moderate",
    };
  }
  return {
    stroke: "#e11d48",
    bg: "bg-rose-500",
    badge: "bg-rose-50 text-rose-700 border-rose-200",
    label: "Needs Focus",
  };
}

interface SectionRadarChartProps {
  sections: SectionPerformanceDto[];
  isNeet: boolean;
}

export const SectionRadarChart: React.FC<SectionRadarChartProps> = ({ sections, isNeet }) => {
  const strokeColor = isNeet ? "#059669" : "#2563eb";
  const fillColor = isNeet ? "rgba(5, 150, 105, 0.16)" : "rgba(37, 99, 235, 0.16)";

  if (sections.length < 3) {
    return (
      <div className="space-y-4 py-4">
        {sections.map((sec) => {
          const style = masteryColor(sec.accuracyPercentage);
          return (
            <div key={sec.sectionCode} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-slate-800">{sec.sectionLabel}</span>
                <span className="text-slate-900">{sec.accuracyPercentage}%</span>
              </div>
              <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden border border-slate-200">
                <div
                  className={`h-full rounded-full transition-all ${style.bg}`}
                  style={{ width: `${Math.max(4, sec.accuracyPercentage)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  const width = 340;
  const height = 295;
  const cx = width / 2;
  const cy = height / 2 + 8;
  const radius = 84;
  const count = sections.length;

  const getPoint = (index: number, pct: number, customRadius = radius) => {
    const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
    const r = (customRadius * Math.max(0, Math.min(100, pct))) / 100;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const rings = [25, 50, 75, 100];
  const dataPoints = sections.map((s, i) => getPoint(i, s.accuracyPercentage));
  const polygonPoints = dataPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full max-w-[340px] h-auto"
        role="img"
        aria-label="Section-wise accuracy radar chart"
      >
        {rings.map((ring) => {
          const pts = sections
            .map((_, i) => {
              const p = getPoint(i, ring);
              return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
            })
            .join(" ");
          return (
            <g key={ring}>
              <polygon
                points={pts}
                fill={ring === 100 ? "#f8fafc" : "none"}
                stroke="#e2e8f0"
                strokeWidth="1"
                strokeDasharray={ring === 100 ? undefined : "3 3"}
              />
              <text
                x={cx + 6}
                y={cy - (radius * ring) / 100 + 3}
                className="fill-slate-400 text-[8px] font-semibold"
              >
                {ring}%
              </text>
            </g>
          );
        })}

        {sections.map((sec, i) => {
          const outer = getPoint(i, 100);
          const labelPt = getPoint(i, 100, radius + 34);
          const shortName = sec.sectionLabel.split(" ")[0];
          const dotStyle = masteryColor(sec.accuracyPercentage);
          return (
            <g key={sec.sectionCode}>
              <line x1={cx} y1={cy} x2={outer.x} y2={outer.y} stroke="#cbd5e1" strokeWidth="1" />
              <text
                x={labelPt.x}
                y={labelPt.y - 6}
                textAnchor="middle"
                dominantBaseline="middle"
                className="fill-slate-800 text-[10px] font-black"
              >
                {shortName}
              </text>
              <text
                x={labelPt.x}
                y={labelPt.y + 7}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={dotStyle.stroke}
                className="text-[9px] font-black"
              >
                {sec.accuracyPercentage}%
              </text>
            </g>
          );
        })}

        <polygon points={polygonPoints} fill={fillColor} stroke={strokeColor} strokeWidth="2.5" />

        {dataPoints.map((pt, i) => {
          const dotStyle = masteryColor(sections[i].accuracyPercentage);
          return (
            <circle
              key={sections[i].sectionCode}
              cx={pt.x}
              cy={pt.y}
              r="5"
              fill={dotStyle.stroke}
              stroke="#ffffff"
              strokeWidth="2"
            />
          );
        })}
      </svg>
    </div>
  );
};

interface SectionMasteryBarChartProps {
  sections: SectionPerformanceDto[];
}

export const SectionMasteryBarChart: React.FC<SectionMasteryBarChartProps> = ({ sections }) => {
  const sorted = [...sections].sort((a, b) => a.accuracyPercentage - b.accuracyPercentage);

  return (
    <div className="space-y-3.5">
      {sorted.map((sec) => {
        const style = masteryColor(sec.accuracyPercentage);
        const isWeak = sec.accuracyPercentage < 45;
        return (
          <div key={sec.sectionCode} className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-black text-slate-900 truncate">{sec.sectionLabel}</span>
                <span
                  className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${style.badge}`}
                >
                  {isWeak ? "Priority Focus" : style.label}
                </span>
              </div>
              <div className="text-[11px] font-bold text-slate-600 shrink-0">
                <strong className="text-slate-900">{sec.accuracyPercentage}%</strong> accuracy &bull;{" "}
                {sec.rawScore}/{sec.maxScore} marks
              </div>
            </div>
            <div className="h-3.5 w-full rounded-full bg-slate-100 border border-slate-200 overflow-hidden p-0.5">
              <div
                className={`h-full rounded-full transition-all duration-500 ${style.bg}`}
                style={{ width: `${Math.max(sec.accuracyPercentage === 0 ? 2 : 4, sec.accuracyPercentage)}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500">
              <span>
                {sec.correctCount} correct &bull; {sec.incorrectCount} wrong &bull;{" "}
                {sec.unansweredCount} skipped
              </span>
              <span>Coverage: {sec.coveragePercentage}%</span>
            </div>
          </div>
        );
      })}
    </div>
  );
};

interface ResponseDonutChartProps {
  correct: number;
  incorrect: number;
  unanswered: number;
}

export const ResponseDonutChart: React.FC<ResponseDonutChartProps> = ({
  correct,
  incorrect,
  unanswered,
}) => {
  const total = Math.max(1, correct + incorrect + unanswered);
  const r = 42;
  const circumference = 2 * Math.PI * r;

  const correctLen = (correct / total) * circumference;
  const incorrectLen = (incorrect / total) * circumference;
  const unansweredLen = (unanswered / total) * circumference;

  const items = [
    {
      label: "Correct",
      count: correct,
      pct: Math.round((correct / total) * 100),
      dot: "bg-emerald-500",
      text: "text-emerald-700",
    },
    {
      label: "Incorrect",
      count: incorrect,
      pct: Math.round((incorrect / total) * 100),
      dot: "bg-rose-500",
      text: "text-rose-700",
    },
    {
      label: "Skipped",
      count: unanswered,
      pct: Math.round((unanswered / total) * 100),
      dot: "bg-slate-300",
      text: "text-slate-600",
    },
  ];

  return (
    <div className="flex flex-col sm:flex-row items-center justify-center gap-5 py-2">
      <div className="relative h-28 w-28 shrink-0">
        <svg viewBox="0 0 110 110" className="h-full w-full -rotate-90" role="img" aria-label="Question outcome donut chart">
          <circle cx="55" cy="55" r={r} fill="none" stroke="#f1f5f9" strokeWidth="14" />
          {correct > 0 && (
            <circle
              cx="55"
              cy="55"
              r={r}
              fill="none"
              stroke="#10b981"
              strokeWidth="14"
              strokeDasharray={`${correctLen} ${circumference}`}
              strokeDashoffset={0}
            />
          )}
          {incorrect > 0 && (
            <circle
              cx="55"
              cy="55"
              r={r}
              fill="none"
              stroke="#f43f5e"
              strokeWidth="14"
              strokeDasharray={`${incorrectLen} ${circumference}`}
              strokeDashoffset={-correctLen}
            />
          )}
          {unanswered > 0 && (
            <circle
              cx="55"
              cy="55"
              r={r}
              fill="none"
              stroke="#cbd5e1"
              strokeWidth="14"
              strokeDasharray={`${unansweredLen} ${circumference}`}
              strokeDashoffset={-(correctLen + incorrectLen)}
            />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-lg font-black text-slate-900 leading-none">
            {correct + incorrect + unanswered}
          </span>
          <span className="text-[9px] font-bold uppercase text-slate-400 mt-0.5">Questions</span>
        </div>
      </div>

      <div className="space-y-2 w-full sm:w-auto min-w-[140px]">
        {items.map((item) => (
          <div key={item.label} className="flex items-center justify-between gap-4 text-xs">
            <span className="flex items-center gap-2 font-semibold text-slate-700">
              <span className={`h-2.5 w-2.5 rounded-full ${item.dot}`} />
              {item.label}
            </span>
            <span className={`font-black ${item.text}`}>
              {item.count} ({item.pct}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

interface ScoreTrendChartProps {
  history: AttemptTrendPointDto[];
  isNeet: boolean;
}

export const ScoreTrendChart: React.FC<ScoreTrendChartProps> = ({ history, isNeet }) => {
  if (history.length === 0) return null;

  const recent = history.slice(-8);
  const stroke = isNeet ? "#059669" : "#2563eb";
  const fill = isNeet ? "rgba(16, 185, 129, 0.14)" : "rgba(37, 99, 235, 0.14)";
  const barColor = isNeet ? "bg-emerald-600" : "bg-blue-600";
  const accColor = isNeet ? "text-emerald-700" : "text-blue-700";

  const w = 520;
  const h = 150;
  const padX = 28;
  const padY = 18;
  const chartW = w - padX * 2;
  const chartH = h - padY * 2;

  const coords = recent.map((pt, i) => {
    const x =
      recent.length === 1
        ? w / 2
        : padX + (i / (recent.length - 1)) * chartW;
    const clamped = Math.max(0, Math.min(100, pt.percentage));
    const y = padY + chartH - (clamped / 100) * chartH;
    return { x, y, pt };
  });

  const linePath = coords.map((c, i) => `${i === 0 ? "M" : "L"} ${c.x} ${c.y}`).join(" ");
  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x} ${padY + chartH} L ${coords[0].x} ${padY + chartH} Z`
      : "";

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
        <div className="text-[11px] font-bold text-slate-500 mb-1">
          Score % Trend (Last {recent.length} {recent.length === 1 ? "Attempt" : "Attempts"})
        </div>
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto" role="img" aria-label="Score trend line chart">
          {[0, 50, 100].map((v) => {
            const y = padY + chartH - (v / 100) * chartH;
            return (
              <g key={v}>
                <line
                  x1={padX}
                  y1={y}
                  x2={w - padX}
                  y2={y}
                  stroke="#e2e8f0"
                  strokeDasharray={v === 0 ? undefined : "4 4"}
                />
                <text x={2} y={y + 3} className="fill-slate-400 text-[9px] font-bold">
                  {v}%
                </text>
              </g>
            );
          })}
          {areaPath && <path d={areaPath} fill={fill} />}
          {coords.length > 1 && (
            <path d={linePath} fill="none" stroke={stroke} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          )}
          {coords.map(({ x, y, pt }) => (
            <g key={pt.attemptId}>
              <circle cx={x} cy={y} r="5" fill={stroke} stroke="#ffffff" strokeWidth="2" />
              <text
                x={x}
                y={Math.max(10, y - 9)}
                textAnchor="middle"
                className="fill-slate-700 text-[9px] font-black"
              >
                {pt.percentage}%
              </text>
            </g>
          ))}
        </svg>
      </div>

      <div className="space-y-2.5">
        {recent.slice(-4).reverse().map((pt) => {
          const clampedPct = Math.max(0, Math.min(100, pt.percentage));
          return (
            <div
              key={pt.attemptId}
              className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-900 truncate">{pt.assessmentTitle}</span>
                <span className="text-[11px] font-semibold text-slate-500 shrink-0">
                  {new Date(pt.submittedAt).toLocaleDateString()}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-white border border-slate-200 overflow-hidden">
                <div
                  className={`h-full rounded-full ${barColor} transition-all`}
                  style={{ width: `${Math.max(4, clampedPct)}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                <span>
                  Score:{" "}
                  <strong className="text-slate-900">
                    {pt.rawScore} / {pt.maxPossibleScore}
                  </strong>{" "}
                  ({pt.percentage}%)
                </span>
                <span className={`font-bold ${accColor}`}>Accuracy: {pt.accuracyPercentage}%</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
