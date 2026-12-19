import type {CSSProperties} from 'react';
import {ROOM_MAP} from '../data/schoolLayout';
import {ScientificLineChart} from './ScienceCharts';
import type {SimulationParams, TimeSnapshot} from '../types/lab';

interface TreatmentModelViewProps {
  snapshots: TimeSnapshot[];
  currentTime: number;
  params: SimulationParams;
  onUpdateParams: (patch: Partial<SimulationParams>) => void;
  onUpdateTreatment: (patch: Partial<SimulationParams['treatment']>) => void;
}

export function TreatmentModelView({
  snapshots,
  currentTime,
  params,
  onUpdateParams,
  onUpdateTreatment,
}: TreatmentModelViewProps) {
  const times = snapshots.map((s) => s.t);
  const fireRoom = ROOM_MAP[params.fireRoomId];
  const snap = snapshots[Math.min(snapshots.length - 1, Math.max(0, currentTime))];

  const coTreated = snapshots.map((s) => s.co[params.fireRoomId] ?? 0);
  const coBaseline = snapshots.map((s) => s.baselineCo[params.fireRoomId] ?? 0);
  const co2Generated = snapshots.map((s) => s.co2GeneratedRoomEq);
  const coRemoved = snapshots.map((s) => s.coRemovedRoomEq);

  const so2Treated = snapshots.map((s) => s.so2[params.fireRoomId] ?? 0);
  const so2Baseline = snapshots.map((s) => s.baselineSo2[params.fireRoomId] ?? 0);
  const absorbentPct = snapshots.map((s) => s.absorbentRemainingPct);
  const absorbentPh = snapshots.map((s) => s.absorbentPh);

  const lastSnap = snapshots[snapshots.length - 1];
  const coPeakBase = Math.max(0.01, ...coBaseline);
  const coPeakTreat = Math.max(0, ...coTreated);
  const coReductionPct = Math.max(0, ((coPeakBase - coPeakTreat) / coPeakBase) * 100);

  const so2PeakBase = Math.max(0.01, ...so2Baseline);
  const so2PeakTreat = Math.max(0, ...so2Treated);
  const so2ReductionPct = Math.max(0, ((so2PeakBase - so2PeakTreat) / so2PeakBase) * 100);

  const curBaseCo = snap?.baselineCo[params.fireRoomId] ?? 0;
  const curTrtCo = snap?.co[params.fireRoomId] ?? 0;
  const curBaseSo2 = snap?.baselineSo2[params.fireRoomId] ?? 0;
  const curTrtSo2 = snap?.so2[params.fireRoomId] ?? 0;
  const curAbsPct = snap?.absorbentRemainingPct ?? 100;
  const curPh = snap?.absorbentPh ?? 12;

  const coOperating = params.treatment.coCatalystActive && currentTime >= params.treatmentStartSec;
  const so2Operating = params.treatment.so2ScrubberActive && currentTime >= params.treatmentStartSec && curAbsPct > 0.5;

  // Color of alkaline liquid shifts gradually from deep alkaline azure toward pale neutral slate as pH drops
  const sumpLiquidFill = curPh >= 10.5 ? '#BFDBFE' : curPh >= 8.5 ? '#DBEAFE' : '#E2E8F0';
  const sumpLiquidStroke = curPh >= 10.5 ? '#1D4ED8' : curPh >= 8.5 ? '#60A5FA' : '#64748B';
  const sumpLevelHeight = Math.max(8, (curAbsPct / 100) * 34);

  return (
    <div className="space-y-2.5 lab-view-enter">
      {/* Shared treatment controls */}
      <div className="border border-[#CBD5E1] rounded-xl bg-gradient-to-r from-[#F0FDFA] via-white to-[#EFF6FF] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
        <div>
          <h2 className="text-sm font-bold text-[#0F172A]">
            유독가스를 없애는 두 가지 화학 반응 (고1 통합과학)
          </h2>
          <p className="text-[11px] text-[#475569]">
            CO는 산소와 반응시켜 CO₂로 바꾸고, SO₂는 염기성(알칼리) 용액으로 중화해서 안전하게 줄여요.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div>
            <label htmlFor="treat-start" className="text-[#475569] mr-2">자동 가동 시점</label>
            <select
              id="treat-start"
              value={params.treatmentStartSec}
              onChange={(e) => onUpdateParams({treatmentStartSec: Number(e.target.value)})}
              className="border border-[#CBD5E1] px-2 py-1 font-mono bg-white"
            >
              <option value={0}>0초 (즉시)</option>
              <option value={30}>30초 후</option>
              <option value={45}>45초 후</option>
              <option value={60}>60초 후</option>
              <option value={90}>90초 후</option>
            </select>
          </div>
          <div className="flex border border-[#CBD5E1]">
            <button
              type="button"
              onClick={() => onUpdateTreatment({scope: 'fire_zone'})}
              className={`px-2.5 py-1 whitespace-nowrap ${
                params.treatment.scope === 'fire_zone'
                  ? 'bg-[#0F172A] text-white'
                  : 'bg-white text-[#334155] hover:bg-[#F1F5F9]'
              }`}
            >
              불 난 방 주변만
            </button>
            <button
              type="button"
              onClick={() => onUpdateTreatment({scope: 'all_floors'})}
              className={`px-2.5 py-1 whitespace-nowrap ${
                params.treatment.scope === 'all_floors'
                  ? 'bg-[#0F172A] text-white'
                  : 'bg-white text-[#334155] hover:bg-[#F1F5F9]'
              }`}
            >
              건물 전체 정화
            </button>
          </div>
        </div>
      </div>

      {/* Two distinct reactor schematics side-by-side */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* CO Catalytic Oxidation Reactor */}
        <section className="border border-[#CBD5E1] bg-white p-4 space-y-3">
          <div className="flex items-start justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
            <div>
              <h3 className="text-sm font-semibold text-[#0F172A]">
                CO 정화 · 촉매로 CO₂ 만들기 (산화 반응)
              </h3>
              <div className="font-mono text-xs text-[#0F766E] mt-0.5">
                2CO + O₂ → 2CO₂  (위험한 일산화탄소를 이산화탄소로 바꿔요)
              </div>
            </div>
            <label className="flex items-center gap-1.5 text-xs font-medium whitespace-nowrap">
              <input
                type="checkbox"
                checked={params.treatment.coCatalystActive}
                onChange={(e) => onUpdateTreatment({coCatalystActive: e.target.checked})}
                className="accent-[#0F766E]"
              />
              가동
            </label>
          </div>

          {/* Animated CO Honeycomb Reactor SVG */}
          <svg
            viewBox="0 0 500 185"
            className="w-full h-auto bg-[#FCFDFF] border border-[#E2E8F0]"
            role="img"
            aria-label="CO 촉매 산화 반응기 공정 애니메이션"
          >
            {/* Inlet duct */}
            <rect x="14" y="54" width="128" height="72" fill="#FEF2F2" stroke="#B91C1C" strokeWidth="1.2" />
            <text x="78" y="46" fontSize="10" fontWeight="600" fill="#991B1B" textAnchor="middle">
              유입 CO (처리 전)
            </text>
            <text x="78" y="142" fontSize="10.5" fontFamily="IBM Plex Mono, monospace" fontWeight="600" fill="#991B1B" textAnchor="middle">
              {curBaseCo.toFixed(1)} ppm
            </text>

            {/* Catalytic chamber outer housing */}
            <rect
              x="142"
              y="34"
              width="216"
              height="112"
              fill={coOperating ? '#F0FDFA' : '#F1F5F9'}
              stroke={coOperating ? '#0F766E' : '#64748B'}
              strokeWidth="2"
            />
            <text x="250" y="25" fontSize="10.5" fontWeight="600" fill="#0F172A" textAnchor="middle">
              {coOperating ? `촉매 장치 작동 중 (효율 ${Math.round(params.treatment.coEfficiency * 100)}%)` : '촉매 장치 대기 중'}
            </text>

            {/* Honeycomb catalyst bed cells */}
            {[0, 1, 2, 3].map((row) =>
              [0, 1, 2, 3, 4].map((col) => {
                const cx = 180 + col * 34;
                const cy = 54 + row * 21;
                return (
                  <rect
                    key={`${row}-${col}`}
                    x={cx}
                    y={cy}
                    width={24}
                    height={14}
                    fill={coOperating ? '#14B8A6' : '#CBD5E1'}
                    fillOpacity={coOperating ? 0.35 : 0.45}
                    stroke={coOperating ? '#0F766E' : '#94A3B8'}
                    strokeWidth="0.9"
                    className={coOperating && curBaseCo > 0.5 ? 'lab-catalyst-pulse' : ''}
                    style={
                      {
                        '--cat-duration': `${Math.max(0.7, 1.9 - params.treatment.coEfficiency * 0.9).toFixed(2)}s`,
                        animationDelay: `${((row + col) * 0.14).toFixed(2)}s`,
                      } as CSSProperties
                    }
                  />
                );
              }),
            )}

            {/* Outlet duct */}
            <rect x="358" y="54" width="128" height="72" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="1.2" />
            <text x="422" y="46" fontSize="10" fontWeight="600" fill="#1E3A8A" textAnchor="middle">
              배출 CO / 전환 CO₂
            </text>
            <text x="422" y="142" fontSize="10.5" fontFamily="IBM Plex Mono, monospace" fontWeight="600" fill="#1E3A8A" textAnchor="middle">
              {curTrtCo.toFixed(1)} ppm
            </text>

            {/* Flow dashes entering & exiting */}
            {curBaseCo > 0.2 && (
              <line
                x1="28"
                y1="90"
                x2="140"
                y2="90"
                stroke="#B91C1C"
                strokeWidth="2"
                className="lab-flow-dash"
                style={{'--flow-duration': '1.0s'} as CSSProperties}
              />
            )}
            {curBaseCo > 0.2 && (
              <line
                x1="360"
                y1="90"
                x2="474"
                y2="90"
                stroke={coOperating ? '#0F766E' : '#B91C1C'}
                strokeWidth="2"
                className="lab-flow-dash"
                style={{'--flow-duration': '1.0s'} as CSSProperties}
              />
            )}

            {/* Molecule dots illustrating conversion */}
            {[64, 78, 92, 106].map((y, idx) => (
              <circle
                key={`in-${y}`}
                cx={46 + idx * 24}
                cy={y}
                r="4"
                fill="#B91C1C"
                fillOpacity={curBaseCo > 0.5 ? 0.85 : 0.2}
                className={curBaseCo > 0.5 ? 'lab-particle' : ''}
                style={{'--drift-duration': `${(1.8 + idx * 0.2).toFixed(1)}s`} as CSSProperties}
              />
            ))}
            {[64, 78, 92, 106].map((y, idx) => {
              const converted = coOperating && idx < Math.round(params.treatment.coEfficiency * 4);
              return (
                <g key={`out-${y}`}>
                  <circle
                    cx={382 + idx * 24}
                    cy={y}
                    r="4.2"
                    fill={converted ? '#0F766E' : '#B91C1C'}
                    fillOpacity={curBaseCo > 0.5 ? 0.85 : 0.2}
                    className={curBaseCo > 0.5 ? 'lab-particle' : ''}
                    style={{'--drift-duration': `${(1.8 + idx * 0.2).toFixed(1)}s`} as CSSProperties}
                  />
                  <text
                    x={382 + idx * 24}
                    y={y + 12}
                    fontSize="7"
                    fontFamily="IBM Plex Mono, monospace"
                    fill={converted ? '#0F766E' : '#991B1B'}
                    textAnchor="middle"
                  >
                    {converted ? 'CO₂' : 'CO'}
                  </text>
                </g>
              );
            })}

            <text x="250" y="168" fontSize="9.5" fill="#475569" textAnchor="middle">
              2CO + O₂ → 2CO₂ · 촉매를 지나며 위험한 CO가 CO₂로 바뀝니다 (바꾼 양 +{(snap?.co2GeneratedRoomEq ?? 0).toFixed(0)})
            </text>
          </svg>

          {/* Before / After visual bar */}
          <div className="grid grid-cols-2 gap-3 text-xs bg-[#F8FAFC] border border-[#E2E8F0] p-2.5">
            <div>
              <div className="flex justify-between font-mono tabular-nums text-[11px] mb-1">
                <span className="font-sans text-[#475569]">정화 안 함</span>
                <span className="text-[#991B1B] font-semibold">{curBaseCo.toFixed(1)} ppm</span>
              </div>
              <div className="h-2 bg-[#E2E8F0]">
                <div
                  className="h-full bg-[#B91C1C] transition-all duration-200"
                  style={{width: `${Math.min(100, (curBaseCo / Math.max(10, coPeakBase)) * 100)}%`}}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between font-mono tabular-nums text-[11px] mb-1">
                <span className="font-sans text-[#475569]">정화 함</span>
                <span className="text-[#0F766E] font-semibold">{curTrtCo.toFixed(1)} ppm</span>
              </div>
              <div className="h-2 bg-[#E2E8F0]">
                <div
                  className="h-full bg-[#0F766E] transition-all duration-200"
                  style={{width: `${Math.min(100, (curTrtCo / Math.max(10, coPeakBase)) * 100)}%`}}
                />
              </div>
            </div>
          </div>

          {/* Sliders */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#F8FAFC] border border-[#E2E8F0] p-3">
            <div>
              <div className="flex justify-between mb-1">
                <label htmlFor="co-eff">정화 효율 (얼마나 바꿀지)</label>
                <span className="font-mono tabular-nums">{Math.round(params.treatment.coEfficiency * 100)}%</span>
              </div>
              <input
                id="co-eff"
                type="range"
                min={0.25}
                max={0.95}
                step={0.05}
                value={params.treatment.coEfficiency}
                onChange={(e) => onUpdateTreatment({coEfficiency: Number(e.target.value)})}
                className="lab-slider w-full"
              />
            </div>
            <div>
              <div className="flex justify-between mb-1">
                <label htmlFor="co-rate">정화 속도</label>
                <span className="font-mono tabular-nums">{params.treatment.coRateCoeff.toFixed(3)} /초</span>
              </div>
              <input
                id="co-rate"
                type="range"
                min={0.01}
                max={0.1}
                step={0.005}
                value={params.treatment.coRateCoeff}
                onChange={(e) => onUpdateTreatment({coRateCoeff: Number(e.target.value)})}
                className="lab-slider w-full"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums border-t border-b border-[#E2E8F0] py-2">
            <div>
              <div className="text-[10.5px] font-sans text-[#64748B]">최대 저감률</div>
              <div className="text-sm font-semibold text-[#0F766E]">{coReductionPct.toFixed(1)}%</div>
            </div>
            <div>
              <div className="text-[10.5px] font-sans text-[#64748B]">없앤 CO 양</div>
              <div className="text-sm font-semibold text-[#0F172A]">{(lastSnap?.coRemovedRoomEq ?? 0).toFixed(0)}</div>
            </div>
            <div>
              <div className="text-[10.5px] font-sans text-[#64748B]">생긴 CO₂ 양</div>
              <div className="text-sm font-semibold text-[#1D4ED8]">{(lastSnap?.co2GeneratedRoomEq ?? 0).toFixed(0)}</div>
            </div>
          </div>

          <ScientificLineChart
            title={`불 난 방(${fireRoom?.name ?? ''}) CO 농도 변화`}
            unit="ppm"
            times={times}
            currentTime={currentTime}
            series={[
              {id: 'co-treat', label: '정화 함', color: '#0F766E', values: coTreated},
              {id: 'co-base', label: '정화 안 함', color: '#64748B', dashed: true, values: coBaseline},
            ]}
            thresholds={[
              {value: params.coWarnThreshold, label: '주의', color: '#B45309'},
              {value: params.coDangerThreshold, label: '위험', color: '#B91C1C'},
            ]}
            treatmentStartSec={params.treatmentStartSec}
          />

          <ScientificLineChart
            title="줄어든 CO vs 새로 생긴 CO₂"
            unit="양"
            times={times}
            currentTime={currentTime}
            series={[
              {id: 'co2-gen', label: '생긴 CO₂', color: '#0F766E', values: co2Generated},
              {id: 'co-rem', label: '없앤 CO', color: '#64748B', dashed: true, values: coRemoved},
            ]}
            treatmentStartSec={params.treatmentStartSec}
            caption="두 선이 같으면 모두 CO₂로 바뀐 것"
          />
        </section>

        {/* SO2 Alkaline Wet Scrubber Tower */}
        <section className="border border-[#CBD5E1] bg-white p-4 space-y-3">
          <div className="flex items-start justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
            <div>
              <h3 className="text-sm font-semibold text-[#0F172A]">
                SO₂ 정화 · 염기성 액체로 없애기 (중화 반응)
              </h3>
              <div className="font-mono text-xs text-[#1D4ED8] mt-0.5">
                SO₂ + 2NaOH → Na₂SO₃ + H₂O  (산성 가스를 염기성 액체로 중화해요)
              </div>
            </div>
            <label className="flex items-center gap-1.5 text-xs font-medium whitespace-nowrap">
              <input
                type="checkbox"
                checked={params.treatment.so2ScrubberActive}
                onChange={(e) => onUpdateTreatment({so2ScrubberActive: e.target.checked})}
                className="accent-[#1D4ED8]"
              />
              가동
            </label>
          </div>

          {/* Animated SO2 Counter-Current Wet Scrubber SVG */}
          <svg
            viewBox="0 0 500 185"
            className="w-full h-auto bg-[#FCFDFF] border border-[#E2E8F0]"
            role="img"
            aria-label="SO2 알칼리 습식 중화 세정탑 애니메이션"
          >
            {/* Inlet SO2 bottom left */}
            <rect x="18" y="96" width="128" height="36" fill="#FEF3C7" stroke="#B45309" strokeWidth="1.2" />
            <text x="82" y="88" fontSize="10" fontWeight="600" fill="#92400E" textAnchor="middle">
              유입 SO₂ (처리 전)
            </text>
            <text x="82" y="118" fontSize="10.5" fontFamily="IBM Plex Mono, monospace" fontWeight="600" fill="#78350F" textAnchor="middle">
              {curBaseSo2.toFixed(2)} ppm
            </text>

            {/* Vertical scrubber tower */}
            <rect x="166" y="20" width="168" height="128" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2" />

            {/* Top alkali spray nozzle bar */}
            <line x1="184" y1="36" x2="316" y2="36" stroke="#1D4ED8" strokeWidth="2.4" />
            <text x="250" y="30" fontSize="8.8" fontWeight="600" fill="#1D4ED8" textAnchor="middle">
              염기성 액체(NaOH) 뿌리는 노즐
            </text>

            {/* Animated falling alkaline droplets */}
            {so2Operating &&
              [194, 218, 242, 266, 290, 306].map((sx, idx) => (
                <circle
                  key={`drop-${sx}`}
                  cx={sx}
                  cy={39}
                  r="2.8"
                  fill="#2563EB"
                  className="lab-spray-drop"
                  style={
                    {
                      '--spray-duration': `${Math.max(1.0, 2.0 - params.treatment.so2Efficiency * 0.7).toFixed(2)}s`,
                      animationDelay: `${-(idx * 0.27).toFixed(2)}s`,
                    } as CSSProperties
                  }
                />
              ))}

            {/* Packing layer grid (contact zone) */}
            <rect x="176" y="62" width="148" height="44" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1" strokeDasharray="3 2" />
            <text x="250" y="87" fontSize="9.2" fill="#475569" textAnchor="middle">
              중화 구역 (가스와 액체가 만나는 곳)
            </text>

            {/* Animated rising SO2 gas bubbles */}
            {curBaseSo2 > 0.03 &&
              [200, 228, 256, 284].map((gx, idx) => (
                <circle
                  key={`rise-${gx}`}
                  cx={gx}
                  cy={118}
                  r="3.4"
                  fill={so2Operating ? '#D97706' : '#B45309'}
                  fillOpacity="0.82"
                  className="lab-gas-rise"
                  style={
                    {
                      '--rise-duration': `${(1.8 + idx * 0.18).toFixed(2)}s`,
                      animationDelay: `${-(idx * 0.4).toFixed(2)}s`,
                    } as CSSProperties
                  }
                />
              ))}

            {/* Neutralized sump liquid at tower bottom (height & color track real remaining % and pH) */}
            <rect
              x="168"
              y={146 - sumpLevelHeight}
              width="164"
              height={sumpLevelHeight}
              fill={sumpLiquidFill}
              stroke={sumpLiquidStroke}
              strokeWidth="1"
            />
            <text x="250" y="139" fontSize="9.5" fontFamily="IBM Plex Mono, monospace" fontWeight="600" fill="#0F172A" textAnchor="middle">
              잔여 {curAbsPct.toFixed(0)}% · pH {curPh.toFixed(1)}
            </text>

            {/* Outlet top right */}
            <rect x="354" y="42" width="128" height="36" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="1.2" />
            <line x1="334" y1="60" x2="354" y2="60" stroke="#1D4ED8" strokeWidth="2" />
            <text x="418" y="34" fontSize="10" fontWeight="600" fill="#1E3A8A" textAnchor="middle">
              배출 SO₂ (처리 후)
            </text>
            <text x="418" y="64" fontSize="10.5" fontFamily="IBM Plex Mono, monospace" fontWeight="600" fill="#1E3A8A" textAnchor="middle">
              {curTrtSo2.toFixed(2)} ppm
            </text>

            {/* Inlet flow arrow */}
            {curBaseSo2 > 0.02 && (
              <line
                x1="146"
                y1="114"
                x2="166"
                y2="114"
                stroke="#B45309"
                strokeWidth="2"
                className="lab-flow-dash"
                style={{'--flow-duration': '1.0s'} as CSSProperties}
              />
            )}

            <text x="250" y="168" fontSize="9.5" fill="#475569" textAnchor="middle">
              위로 올라오는 SO₂가 염기성 액체와 만나 중화됩니다. pH 7보다 크면 염기성, 중화될수록 7에 가까워집니다.
            </text>
          </svg>

          {/* Before / After visual bar */}
          <div className="grid grid-cols-2 gap-3 text-xs bg-[#F8FAFC] border border-[#E2E8F0] p-2.5">
            <div>
              <div className="flex justify-between font-mono tabular-nums text-[11px] mb-1">
                <span className="font-sans text-[#475569]">정화 안 함</span>
                <span className="text-[#92400E] font-semibold">{curBaseSo2.toFixed(2)} ppm</span>
              </div>
              <div className="h-2 bg-[#E2E8F0]">
                <div
                  className="h-full bg-[#B45309] transition-all duration-200"
                  style={{width: `${Math.min(100, (curBaseSo2 / Math.max(0.5, so2PeakBase)) * 100)}%`}}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between font-mono tabular-nums text-[11px] mb-1">
                <span className="font-sans text-[#475569]">정화 함</span>
                <span className="text-[#1D4ED8] font-semibold">{curTrtSo2.toFixed(2)} ppm</span>
              </div>
              <div className="h-2 bg-[#E2E8F0]">
                <div
                  className="h-full bg-[#1D4ED8] transition-all duration-200"
                  style={{width: `${Math.min(100, (curTrtSo2 / Math.max(0.5, so2PeakBase)) * 100)}%`}}
                />
              </div>
            </div>
          </div>

          {/* Sliders */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#F8FAFC] border border-[#E2E8F0] p-3">
            <div>
              <div className="flex justify-between mb-1">
                <label htmlFor="so2-eff">중화 효율 (얼마나 없앨지)</label>
                <span className="font-mono tabular-nums">{Math.round(params.treatment.so2Efficiency * 100)}%</span>
              </div>
              <input
                id="so2-eff"
                type="range"
                min={0.3}
                max={0.98}
                step={0.02}
                value={params.treatment.so2Efficiency}
                onChange={(e) => onUpdateTreatment({so2Efficiency: Number(e.target.value)})}
                className="lab-slider w-full"
              />
            </div>
            <div>
              <div className="flex justify-between mb-1">
                <label htmlFor="so2-cap">염기성 액체 통 크기</label>
                <span className="font-mono tabular-nums">{params.treatment.so2AbsorbentMaxCapacity} 양</span>
              </div>
              <input
                id="so2-cap"
                type="range"
                min={40}
                max={400}
                step={20}
                value={params.treatment.so2AbsorbentMaxCapacity}
                onChange={(e) => onUpdateTreatment({so2AbsorbentMaxCapacity: Number(e.target.value)})}
                className="lab-slider w-full"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums border-t border-b border-[#E2E8F0] py-2">
            <div>
              <div className="text-[10.5px] font-sans text-[#64748B]">최대 저감률</div>
              <div className="text-sm font-semibold text-[#1D4ED8]">{so2ReductionPct.toFixed(1)}%</div>
            </div>
            <div>
              <div className="text-[10.5px] font-sans text-[#64748B]">없앤 SO₂ 양</div>
              <div className="text-sm font-semibold text-[#0F172A]">{(lastSnap?.so2CapturedRoomEq ?? 0).toFixed(1)}</div>
            </div>
            <div>
              <div className="text-[10.5px] font-sans text-[#64748B]">남은 액체 / pH</div>
              <div className="text-sm font-semibold text-[#B45309]">
                {(lastSnap?.absorbentRemainingPct ?? 100).toFixed(0)}% / {(lastSnap?.absorbentPh ?? 12).toFixed(1)}
              </div>
            </div>
          </div>

          <ScientificLineChart
            title={`불 난 방(${fireRoom?.name ?? ''}) SO₂ 농도 변화`}
            unit="ppm"
            times={times}
            currentTime={currentTime}
            series={[
              {id: 'so2-treat', label: '정화 함', color: '#1D4ED8', values: so2Treated},
              {id: 'so2-base', label: '정화 안 함', color: '#64748B', dashed: true, values: so2Baseline},
            ]}
            thresholds={[
              {value: params.so2WarnThreshold, label: '주의', color: '#B45309'},
              {value: params.so2DangerThreshold, label: '위험', color: '#B91C1C'},
            ]}
            treatmentStartSec={params.treatmentStartSec}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <ScientificLineChart
              title="남은 염기성 액체"
              unit="%"
              times={times}
              currentTime={currentTime}
              yMaxOverride={100}
              series={[{id: 'abs-pct', label: '남은 양', color: '#1D4ED8', values: absorbentPct}]}
              treatmentStartSec={params.treatmentStartSec}
              height={145}
            />
            <ScientificLineChart
              title="액체 pH 변화 (7=중성)"
              unit="pH"
              times={times}
              currentTime={currentTime}
              yMaxOverride={14}
              series={[{id: 'abs-ph', label: 'pH 값', color: '#0F766E', values: absorbentPh}]}
              thresholds={[{value: 7, label: '중성', color: '#64748B'}]}
              treatmentStartSec={params.treatmentStartSec}
              height={145}
            />
          </div>
        </section>
      </div>
    </div>
  );
}
