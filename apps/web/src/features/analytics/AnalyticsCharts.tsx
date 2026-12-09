import React from "react";
import type { AttemptTrendPointDto, SectionPerformanceDto } from "@MedPrep/api-contracts";

interface SectionRadarChartProps {
  sections: SectionPerformanceDto[];
  isNeet: boolean;
}

export const SectionRadarChart: React.FC<SectionRadarChartProps> = ({ sections, isNeet }) => {
  const strokeColor = isNeet ? "#059669" : "#2563eb";
  const fillColor = isNeet ? "rgba(5, 150, 105, 0.18)" : "rgba(37, 99, 235, 0.18)";

  // Use polygon radar when 3+ sections exist; otherwise render clean proportional comparison bars
  if (sections.length < 3) {
    return (
      <div className="space-y-4 py-4">
        {sections.map((sec) => (
          <div key={sec.sectionCode} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-slate-800">{sec.sectionLabel}</span>
              <span className="text-slate-900">{sec.accuracyPercentage}% accuracy</span>
            </div>
            <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden border border-slate-200">
              <div
                className={`h-full rounded-full transition-all ${
                  isNeet ? "bg-emerald-600" : "bg-blue-600"
                }`}
                style={{ width: `${Math.max(4, sec.accuracyPercentage)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    );
  }

  const size = 280;
  const center = size / 2;
  const radius = 92;
  const count = sections.length;

  const getPoint = (index: number, pct: number) => {
    const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
    const r = (radius * Math.max(0, Math.min(100, pct))) / 100;
    return {
      x: center + r * Math.cos(angle),
      y: center + r * Math.sin(angle),
    };
  };

  const rings = [25, 50, 75, 100];
  const dataPoints = sections.map((s, i) => getPoint(i, s.accuracyPercentage));
  const polygonPoints = dataPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="w-full max-w-[280px] h-auto"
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
            <polygon
              key={ring}
              points={pts}
              fill="none"
              stroke="#e2e8f0"
              strokeWidth="1"
              strokeDasharray={ring === 100 ? undefined : "3 3"}
            />
          );
        })}

        {sections.map((sec, i) => {
          const outer = getPoint(i, 100);
          const labelPt = getPoint(i, 122);
          return (
            <g key={sec.sectionCode}>
              <line
                x1={center}
                y1={center}
                x2={outer.x}
                y2={outer.y}
                stroke="#cbd5e1"
                strokeWidth="1"
              />
              <text
                x={labelPt.x}
                y={labelPt.y}
                textAnchor="middle"
                dominantBaseline="middle"
                className="fill-slate-600 text-[9px] font-bold"
              >
                {sec.sectionLabel.split(" ")[0]}
              </text>
            </g>
          );
        })}

        <polygon points={polygonPoints} fill={fillColor} stroke={strokeColor} strokeWidth="2.5" />

        {dataPoints.map((pt, i) => (
          <circle
            key={sections[i].sectionCode}
            cx={pt.x}
            cy={pt.y}
            r="4"
            fill={strokeColor}
            stroke="#ffffff"
            strokeWidth="1.5"
          />
        ))}
      </svg>
    </div>
  );
};

interface ScoreTrendChartProps {
  history: AttemptTrendPointDto[];
  isNeet: boolean;
}

export const ScoreTrendChart: React.FC<ScoreTrendChartProps> = ({ history, isNeet }) => {
  if (history.length === 0) return null;

  const barColor = isNeet ? "bg-emerald-600" : "bg-blue-600";
  const accColor = isNeet ? "text-emerald-700" : "text-blue-700";

  return (
    <div className="space-y-3">
      {history.slice(-6).map((pt) => {
        const clampedPct = Math.max(0, Math.min(100, pt.percentage));
        return (
          <div
            key={pt.attemptId}
            className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-900 truncate">{pt.assessmentTitle}</span>
              <span className="text-[11px] font-semibold text-slate-500 shrink-0">
                {new Date(pt.submittedAt).toLocaleDateString()}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-white border border-slate-200 overflow-hidden">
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
  );
};
