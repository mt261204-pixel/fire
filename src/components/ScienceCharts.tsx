import {useState} from 'react';

export interface ChartSeries {
  id: string;
  label: string;
  color: string;
  dashed?: boolean;
  values: number[];
}

interface LineChartProps {
  title: string;
  unit: string;
  times: number[];
  currentTime: number;
  series: ChartSeries[];
  height?: number;
  yMaxOverride?: number;
  thresholds?: Array<{value: number; label: string; color: string}>;
  treatmentStartSec?: number;
  caption?: string;
  compact?: boolean;
}

export function ScientificLineChart({
  title,
  unit,
  times,
  currentTime,
  series,
  height = 160,
  yMaxOverride,
  thresholds = [],
  treatmentStartSec,
  caption,
  compact = false,
}: LineChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 460;
  const pad = compact
    ? {top: 12, right: 12, bottom: 20, left: 38}
    : {top: 16, right: 16, bottom: 24, left: 42};
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const maxTime = Math.max(1, times[times.length - 1] ?? 1);
  const allVals = series.flatMap((s) => s.values);
  const thrMax = thresholds.length ? Math.max(...thresholds.map((t) => t.value)) : 0;
  const rawMax = Math.max(1, ...allVals, thrMax * 1.1);
  const yMax = yMaxOverride ?? rawMax * 1.12;

  const xScale = (t: number) => pad.left + (t / maxTime) * innerW;
  const yScale = (v: number) => pad.top + innerH - (Math.min(yMax, Math.max(0, v)) / yMax) * innerH;

  const yTicks = [0, 0.5, 1].map((r) => r * yMax);
  const xTicks = [0, Math.round(maxTime / 2), maxTime];

  const formatTick = (v: number) => {
    if (yMax < 10) return v.toFixed(1);
    return Math.round(v).toString();
  };

  const buildPath = (values: number[]) => {
    if (!values.length) return '';
    return values
      .map((val, i) => `${i === 0 ? 'M' : 'L'} ${xScale(times[i]).toFixed(1)} ${yScale(val).toFixed(1)}`)
      .join(' ');
  };

  const buildAreaPath = (values: number[]) => {
    if (!values.length) return '';
    const line = buildPath(values);
    const lastX = xScale(times[times.length - 1]).toFixed(1);
    const firstX = xScale(times[0]).toFixed(1);
    const baseY = (pad.top + innerH).toFixed(1);
    return `${line} L ${lastX} ${baseY} L ${firstX} ${baseY} Z`;
  };

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const tRatio = (relX - pad.left) / innerW;
    if (tRatio < 0 || tRatio > 1) {
      setHoverIdx(null);
      return;
    }
    const idx = Math.min(times.length - 1, Math.max(0, Math.round(tRatio * (times.length - 1))));
    setHoverIdx(idx);
  };

  const activeIdx = hoverIdx !== null ? hoverIdx : Math.min(times.length - 1, Math.max(0, currentTime));
  const activeTime = times[activeIdx] ?? 0;

  return (
    <div className={`border border-[#CBD5E1] bg-white rounded-lg flex flex-col justify-between ${compact ? 'p-2.5 h-full' : 'p-3'}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-1 mb-1">
        <div className="text-[11.5px] font-semibold text-[#0F172A] truncate">{title}</div>
        <div className="font-mono tabular-nums text-[10px] text-[#475569] shrink-0">
          {activeTime}s
          {series[0] && (
            <span className="ml-1.5 font-semibold" style={{color: series[0].color}}>
              {(series[0].values[activeIdx] ?? 0).toFixed(yMax < 15 ? 2 : 1)} {unit}
            </span>
          )}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className={`w-full cursor-crosshair ${compact ? 'flex-1 min-h-0' : 'h-auto'}`}
        preserveAspectRatio={compact ? 'none' : 'xMidYMid meet'}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoverIdx(null)}
        role="img"
        aria-label={title}
      >
        {yTicks.map((tick, i) => {
          const y = yScale(tick);
          return (
            <g key={i}>
              <line x1={pad.left} y1={y} x2={width - pad.right} y2={y} stroke="#E2E8F0" strokeWidth="1" />
              <text
                x={pad.left - 5}
                y={y + 3}
                fontSize="9.5"
                fontFamily="IBM Plex Mono, monospace"
                fill="#64748B"
                textAnchor="end"
              >
                {formatTick(tick)}
              </text>
            </g>
          );
        })}

        {xTicks.map((t, i) => {
          const x = xScale(t);
          return (
            <text
              key={i}
              x={x}
              y={height - 4}
              fontSize="9.5"
              fontFamily="IBM Plex Mono, monospace"
              fill="#64748B"
              textAnchor="middle"
            >
              {t}s
            </text>
          );
        })}

        <line x1={pad.left} y1={pad.top} x2={pad.left} y2={pad.top + innerH} stroke="#94A3B8" strokeWidth="1" />
        <line x1={pad.left} y1={pad.top + innerH} x2={width - pad.right} y2={pad.top + innerH} stroke="#94A3B8" strokeWidth="1" />

        {treatmentStartSec !== undefined && treatmentStartSec > 0 && treatmentStartSec < maxTime && (
          <g>
            <line
              x1={xScale(treatmentStartSec)}
              y1={pad.top}
              x2={xScale(treatmentStartSec)}
              y2={pad.top + innerH}
              stroke="#0D9488"
              strokeWidth="1.2"
              strokeDasharray="3 3"
            />
            <text x={xScale(treatmentStartSec) + 3} y={pad.top + 9} fontSize="8.5" fill="#0F766E" fontWeight="600">
              정화 시작
            </text>
          </g>
        )}

        {thresholds.map((thr) => {
          if (thr.value > yMax) return null;
          const y = yScale(thr.value);
          return (
            <g key={thr.label}>
              <line
                x1={pad.left}
                y1={y}
                x2={width - pad.right}
                y2={y}
                stroke={thr.color}
                strokeWidth="1"
                strokeDasharray="4 3"
                strokeOpacity="0.65"
              />
              <text x={width - pad.right - 2} y={y - 2} fontSize="8" fill={thr.color} textAnchor="end">
                {thr.label}
              </text>
            </g>
          );
        })}

        {/* Soft fill under primary series for nicer school-friendly readability */}
        {series[0] && (
          <path d={buildAreaPath(series[0].values)} fill={series[0].color} fillOpacity="0.09" />
        )}

        {series.map((s) => (
          <path
            key={s.id}
            d={buildPath(s.values)}
            fill="none"
            stroke={s.color}
            strokeWidth={s.dashed ? 1.6 : 2.3}
            strokeDasharray={s.dashed ? '5 3' : undefined}
          />
        ))}

        {/* Current playback time marker */}
        <line
          x1={xScale(currentTime)}
          y1={pad.top}
          x2={xScale(currentTime)}
          y2={pad.top + innerH}
          stroke="#2563EB"
          strokeWidth="1.3"
          strokeOpacity="0.7"
        />

        {series[0] && (
          <circle
            cx={xScale(activeTime)}
            cy={yScale(series[0].values[activeIdx] ?? 0)}
            r="3.5"
            fill={series[0].color}
            stroke="#FFFFFF"
            strokeWidth="1.3"
          />
        )}
      </svg>

      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#475569]">
        <div className="flex flex-wrap items-center gap-2.5">
          {series.map((s) => (
            <span key={s.id} className="flex items-center gap-1">
              <svg width="13" height="6" aria-hidden="true">
                <line
                  x1="0"
                  y1="3"
                  x2="13"
                  y2="3"
                  stroke={s.color}
                  strokeWidth={s.dashed ? 1.5 : 2.2}
                  strokeDasharray={s.dashed ? '3 2' : undefined}
                />
              </svg>
              {s.label}
            </span>
          ))}
        </div>
        {caption && <span className="text-[#64748B] truncate">{caption}</span>}
      </div>
    </div>
  );
}

interface CalibrationPlotProps {
  gasLabel: string;
  baselineUa: number;
  sensitivity: number;
  maxPpm: number;
  currentPpm: number;
  measuredUa: number;
  idealUa: number;
}

export function CalibrationLinePlot({
  gasLabel,
  baselineUa,
  sensitivity,
  maxPpm,
  currentPpm,
  measuredUa,
  idealUa,
}: CalibrationPlotProps) {
  const width = 380;
  const height = 178;
  const pad = {top: 16, right: 16, bottom: 28, left: 44};
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const maxUa = Math.max(measuredUa * 1.15, baselineUa + sensitivity * maxPpm);
  const xScale = (c: number) => pad.left + (Math.min(maxPpm, Math.max(0, c)) / maxPpm) * innerW;
  const yScale = (i: number) => pad.top + innerH - (Math.min(maxUa, Math.max(0, i)) / maxUa) * innerH;

  return (
    <div className="border border-[#CBD5E1] bg-[#F8FAFC] rounded-lg p-2.5">
      <div className="flex items-baseline justify-between mb-1">
        <span className="text-[11.5px] font-semibold text-[#0F172A]">
          {gasLabel} 보정 직선 (I = I₀ + S × C)
        </span>
        <span className="font-mono text-[10px] text-[#2563EB]">가상 매개변수</span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto" role="img" aria-label={`${gasLabel} 전류-농도 보정 직선`}>
        {[0, 0.5, 1].map((r) => {
          const y = pad.top + innerH * (1 - r);
          const x = pad.left + innerW * r;
          return (
            <g key={r}>
              <line x1={pad.left} y1={y} x2={width - pad.right} y2={y} stroke="#E2E8F0" strokeWidth="1" />
              <line x1={x} y1={pad.top} x2={x} y2={pad.top + innerH} stroke="#E2E8F0" strokeWidth="1" />
              <text x={pad.left - 5} y={y + 3} fontSize="9.5" fontFamily="IBM Plex Mono, monospace" fill="#64748B" textAnchor="end">
                {(maxUa * r).toFixed(1)}
              </text>
              <text x={x} y={height - 11} fontSize="9.5" fontFamily="IBM Plex Mono, monospace" fill="#64748B" textAnchor="middle">
                {Math.round(maxPpm * r)}
              </text>
            </g>
          );
        })}
        <line x1={pad.left} y1={pad.top} x2={pad.left} y2={pad.top + innerH} stroke="#64748B" strokeWidth="1" />
        <line x1={pad.left} y1={pad.top + innerH} x2={width - pad.right} y2={pad.top + innerH} stroke="#64748B" strokeWidth="1" />

        <line
          x1={xScale(0)}
          y1={yScale(baselineUa)}
          x2={xScale(maxPpm)}
          y2={yScale(baselineUa + sensitivity * maxPpm)}
          stroke="#2563EB"
          strokeWidth="2.2"
        />
        <line
          x1={xScale(currentPpm)}
          y1={yScale(measuredUa)}
          x2={xScale(currentPpm)}
          y2={pad.top + innerH}
          stroke="#DC2626"
          strokeWidth="1"
          strokeDasharray="3 2"
        />
        <line
          x1={pad.left}
          y1={yScale(measuredUa)}
          x2={xScale(currentPpm)}
          y2={yScale(measuredUa)}
          stroke="#DC2626"
          strokeWidth="1"
          strokeDasharray="3 2"
        />
        <circle cx={xScale(currentPpm)} cy={yScale(idealUa)} r="3.5" fill="#2563EB" />
        <circle cx={xScale(currentPpm)} cy={yScale(measuredUa)} r="4.5" fill="#DC2626" stroke="#FFFFFF" strokeWidth="1.3" />
        <text x={width / 2} y={height - 1} fontSize="9.5" fill="#475569" textAnchor="middle">
          농도 C (ppm)
        </text>
      </svg>
      <div className="mt-0.5 flex flex-wrap items-center justify-between text-[10px] font-mono tabular-nums text-[#475569]">
        <span className="text-[#1D4ED8]">이론 {idealUa.toFixed(2)} μA</span>
        <span className="text-[#DC2626]">측정 {measuredUa.toFixed(2)} μA</span>
      </div>
    </div>
  );
}
