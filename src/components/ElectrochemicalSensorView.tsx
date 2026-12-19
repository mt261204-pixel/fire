import {useState, type CSSProperties} from 'react';
import {CalibrationLinePlot, ScientificLineChart} from './ScienceCharts';
import {ROOM_MAP} from '../data/schoolLayout';
import type {GasType, SensorConfig, SimulationParams, TimeSnapshot} from '../types/lab';

type StageKey = 1 | 2 | 3 | 4;

interface ElectrochemicalSensorViewProps {
  snapshots: TimeSnapshot[];
  currentTime: number;
  sensors: SensorConfig[];
  selectedSensorId: string;
  onSelectSensorId: (id: string) => void;
  onUpdateSensor: (id: string, patch: Partial<SensorConfig>) => void;
  params: SimulationParams;
}

export function ElectrochemicalSensorView({
  snapshots,
  currentTime,
  sensors,
  selectedSensorId,
  onSelectSensorId,
  onUpdateSensor,
  params,
}: ElectrochemicalSensorViewProps) {
  const [mode, setMode] = useState<'linked' | 'manual'>('linked');
  const [manualCoPpm, setManualCoPpm] = useState<number>(65);
  const [manualSo2Ppm, setManualSo2Ppm] = useState<number>(4.2);
  const [activeStage, setActiveStage] = useState<StageKey | null>(null);

  const selectedSensor = sensors.find((s) => s.id === selectedSensorId) ?? sensors[0];
  if (!selectedSensor) {
    return (
      <div className="border border-[#CBD5E1] bg-white p-6 text-sm text-[#475569]">
        설치된 가상 센서가 없습니다. ‘실험하기’ 탭에서 센서를 배치해 주세요.
      </div>
    );
  }

  const gas: GasType = selectedSensor.gas;
  const maxPpm = gas === 'CO' ? 300 : 20;
  const snap = snapshots[Math.min(snapshots.length - 1, Math.max(0, currentTime))];
  const reading = snap?.sensors[selectedSensor.id];
  const room = ROOM_MAP[selectedSensor.roomId];

  const activeTruePpm =
    mode === 'manual'
      ? gas === 'CO'
        ? manualCoPpm
        : manualSo2Ppm
      : (reading?.truePpm ?? 0);

  const idealUa = selectedSensor.baselineCurrentUa + selectedSensor.sensitivityUaPerPpm * activeTruePpm;

  const driftOffset =
    selectedSensor.anomalyMode === 'drift_high'
      ? (gas === 'CO' ? 2.4 : 1.1) + (mode === 'linked' ? currentTime * 0.025 : 1.2)
      : selectedSensor.anomalyMode === 'noise_spike'
        ? gas === 'CO'
          ? 4.0
          : 1.4
        : 0;

  const activeMeasuredUa =
    mode === 'manual'
      ? Math.max(0, idealUa + driftOffset)
      : (reading?.measuredCurrentUa ?? idealUa);

  const estimatedPpm = Math.max(
    0,
    (activeMeasuredUa - selectedSensor.baselineCurrentUa) / selectedSensor.sensitivityUaPerPpm,
  );

  const normConc = Math.min(1, Math.max(0, activeTruePpm / maxPpm));
  const maxRefUa = selectedSensor.baselineCurrentUa + selectedSensor.sensitivityUaPerPpm * maxPpm * 0.85;
  const normCurrent = Math.min(1, Math.max(0, activeMeasuredUa / Math.max(0.5, maxRefUa)));
  const moleculeCount = selectedSensor.enabled ? Math.min(12, Math.max(0, Math.round(normConc * 12))) : 0;

  // Data-driven animation speeds (slower when low concentration, faster when high!)
  const gasDropDur = Math.max(1.0, 2.8 - normConc * 1.7);
  const ionDur = Math.max(0.85, 2.4 - normCurrent * 1.45);
  const flowDur = Math.max(0.45, 2.2 - normCurrent * 1.65);

  const times = snapshots.map((s) => s.t);
  const currentSeries = snapshots.map((s) => s.sensors[selectedSensor.id]?.measuredCurrentUa ?? 0);
  const idealCurrentSeries = snapshots.map((s) => s.sensors[selectedSensor.id]?.idealCurrentUa ?? 0);
  const ppmSeries = snapshots.map((s) => s.sensors[selectedSensor.id]?.estimatedPpm ?? 0);
  const truePpmSeries = snapshots.map((s) => s.sensors[selectedSensor.id]?.truePpm ?? 0);

  const rxnWorking =
    gas === 'CO'
      ? 'CO + H₂O → CO₂ + 2H⁺ + 2e⁻'
      : 'SO₂ + 2H₂O → H₂SO₄ + 2H⁺ + 2e⁻';

  const stageDescriptions: Record<StageKey, {title: string; body: string}> = {
    1: {
      title: '1단계 · 가스가 센서 안으로 들어와요',
      body: `공기 중 ${gas === 'CO' ? '일산화탄소(CO)' : '이산화황(SO₂)'}가 얇은 막을 통과해 센서 안으로 들어옵니다. 농도(${activeTruePpm.toFixed(gas === 'CO' ? 1 : 2)} ppm)가 높을수록 들어오는 알갱이가 많아집니다.`,
    },
    2: {
      title: '2단계 · 전극에서 전자가 나와요 (산화 반응)',
      body: `작업전극 표면에서 화학 반응(${rxnWorking})이 일어나면서 수소 이온(H⁺)과 전자(e⁻)가 떨어져 나옵니다.`,
    },
    3: {
      title: '3단계 · 전자가 움직여 전류가 흘러요',
      body: `전자는 바깥 전선을 따라 움직이며 전류(${activeMeasuredUa.toFixed(3)} μA)를 만듭니다. 가스가 많을수록 전류도 커집니다!`,
    },
    4: {
      title: '4단계 · 전류로 가스 농도를 계산해요',
      body: `측정한 전류에서 기본 전류(${selectedSensor.baselineCurrentUa.toFixed(2)} μA)를 빼고 민감도(${selectedSensor.sensitivityUaPerPpm.toFixed(3)})로 나누면 농도 ${estimatedPpm.toFixed(gas === 'CO' ? 1 : 2)} ppm이 나옵니다.`,
    },
  };

  return (
    <div className="space-y-2.5 lab-view-enter">
      {/* Workbench Header */}
      <div className="border border-[#CBD5E1] rounded-xl bg-gradient-to-r from-[#EFF6FF] via-white to-[#F8FAFC] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
        <div>
          <h2 className="text-sm font-bold text-[#0F172A]">
            센서가 유독가스를 찾는 원리 (고1 통합과학)
          </h2>
          <p className="text-[11px] text-[#475569]">
            {room ? `설치된 방: ${room.floor}층 ${room.name}` : selectedSensor.roomId} · 가스가 들어오면 화학 반응으로 전류가 흘러 농도를 알 수 있어요.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="분석할 센서 선택"
            value={selectedSensor.id}
            onChange={(e) => onSelectSensorId(e.target.value)}
            className="border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-mono text-[#0F172A]"
          >
            {sensors.map((s) => {
              const rm = ROOM_MAP[s.roomId];
              return (
                <option key={s.id} value={s.id}>
                  {s.label} · {rm ? `${rm.floor}F ${rm.name}` : s.roomId} ({s.enabled ? '활성' : 'OFF'})
                </option>
              );
            })}
          </select>

          <div className="flex border border-[#CBD5E1]">
            <button
              type="button"
              onClick={() => setMode('linked')}
              className={`px-3 py-1.5 text-xs whitespace-nowrap ${
                mode === 'linked' ? 'bg-[#0F172A] text-white' : 'bg-white text-[#334155] hover:bg-[#F1F5F9]'
              }`}
            >
              시뮬레이션 연동
            </button>
            <button
              type="button"
              onClick={() => setMode('manual')}
              className={`px-3 py-1.5 text-xs whitespace-nowrap ${
                mode === 'manual' ? 'bg-[#0F172A] text-white' : 'bg-white text-[#334155] hover:bg-[#F1F5F9]'
              }`}
            >
              수동 농도 실험
            </button>
          </div>
        </div>
      </div>

      {/* Stage Stepper Selector */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {([1, 2, 3, 4] as StageKey[]).map((st) => {
          const isSelected = activeStage === st;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setActiveStage(isSelected ? null : st)}
              className={`text-left border px-3 py-2 text-xs transition-colors ${
                isSelected
                  ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1E3A8A]'
                  : 'border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F8FAFC]'
              }`}
            >
              <div className="font-semibold">
                {st === 1 && '1. 기체 유입'}
                {st === 2 && '2. 작업전극 반응'}
                {st === 3 && '3. 전자·전류 이동'}
                {st === 4 && '4. 농도 환산'}
              </div>
              <div className="font-mono tabular-nums text-[10.5px] mt-0.5 text-[#64748B]">
                {st === 1 && `${activeTruePpm.toFixed(gas === 'CO' ? 1 : 2)} ppm 확산`}
                {st === 2 && rxnWorking}
                {st === 3 && `I = ${activeMeasuredUa.toFixed(3)} μA`}
                {st === 4 && `C_est = ${estimatedPpm.toFixed(gas === 'CO' ? 1 : 2)} ppm`}
              </div>
            </button>
          );
        })}
      </div>

      {activeStage !== null && (
        <div className="border border-[#93C5FD] bg-[#EFF6FF] px-4 py-2.5 text-xs text-[#1E3A8A] leading-relaxed lab-view-enter">
          <strong className="mr-2">{stageDescriptions[activeStage].title}:</strong>
          {stageDescriptions[activeStage].body}
        </div>
      )}

      {/* Main Cross-Section + Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.55fr_1fr] gap-4">
        {/* Enlarged Animated Electrochemical Cross-Section */}
        <div className="border border-[#CBD5E1] bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <span className="text-xs font-semibold text-[#0F172A]">
              전기화학 셀 내부 단면 ({gas === 'CO' ? 'CO 산화 센서' : 'SO₂ 산화 센서'})
            </span>
            <span className="font-mono text-[11px] text-[#475569] tabular-nums">
              {selectedSensor.enabled ? (normConc > 0.01 ? '반응 진행 중' : '기체 미유입 (기준 전류 I₀)') : '센서 비활성'}
            </span>
          </div>

          <svg
            viewBox="0 0 700 310"
            className="w-full h-auto border border-[#E2E8F0] bg-[#FCFDFF]"
            role="img"
            aria-label="전기화학 가스 센서 내부 반응 애니메이션 단면도"
          >
            {/* Housing */}
            <rect x="44" y="76" width="400" height="184" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.2" />
            {/* Gas inlet aperture */}
            <rect x="118" y="69" width="144" height="14" fill="#FCFDFF" stroke="none" />
            <line x1="44" y1="76" x2="118" y2="76" stroke="#1E293B" strokeWidth="2.2" />
            <line x1="262" y1="76" x2="444" y2="76" stroke="#1E293B" strokeWidth="2.2" />

            {/* Stage highlight overlays */}
            {activeStage === 1 && (
              <rect x="108" y="14" width="164" height="84" fill="#DBEAFE" fillOpacity="0.45" stroke="#1D4ED8" strokeWidth="1.5" strokeDasharray="4 3" />
            )}
            {activeStage === 2 && (
              <rect x="86" y="116" width="212" height="36" fill="#FEE2E2" fillOpacity="0.4" stroke="#B91C1C" strokeWidth="1.5" strokeDasharray="4 3" />
            )}
            {activeStage === 3 && (
              <rect x="86" y="150" width="484" height="86" fill="#DBEAFE" fillOpacity="0.3" stroke="#1D4ED8" strokeWidth="1.5" strokeDasharray="4 3" />
            )}
            {activeStage === 4 && (
              <rect x="578" y="128" width="108" height="96" fill="#DBEAFE" fillOpacity="0.45" stroke="#1D4ED8" strokeWidth="1.5" strokeDasharray="4 3" />
            )}

            {/* Stage 1 Label & animated falling gas molecules */}
            <text x="190" y="26" fontSize="11.5" fontWeight="600" fill="#0F172A" textAnchor="middle">
              1. {gas === 'CO' ? 'CO' : 'SO₂'} 기체 유입 ({activeTruePpm.toFixed(gas === 'CO' ? 1 : 2)} ppm)
            </text>

            {/* Diffusion arrows */}
            {[150, 190, 230].map((x) => (
              <g key={x}>
                <line x1={x} y1={34} x2={x} y2={70} stroke="#1D4ED8" strokeWidth="1.3" strokeOpacity="0.55" />
                <polygon points={`${x - 3.5},66 ${x + 3.5},66 ${x},73`} fill="#1D4ED8" fillOpacity="0.6" />
              </g>
            ))}

            {/* Permeable diffusion membrane */}
            <rect x="108" y="84" width="164" height="14" fill="#E2E8F0" stroke="#64748B" strokeWidth="1" strokeDasharray="4 2" />
            <text x="190" y="110" fontSize="9.5" fill="#475569" textAnchor="middle">기체 투과막 (확산 제한층)</text>

            {/* Animated entering gas molecules */}
            {moleculeCount > 0 &&
              Array.from({length: moleculeCount}).map((_, i) => {
                const mx = 124 + (i % 6) * 26 + (Math.floor(i / 6) % 2) * 8;
                const delay = -(i * 0.24);
                return (
                  <g
                    key={i}
                    className="lab-gas-drop"
                    style={
                      {
                        '--drop-duration': `${gasDropDur.toFixed(2)}s`,
                        animationDelay: `${delay.toFixed(2)}s`,
                      } as CSSProperties
                    }
                  >
                    <circle cx={mx} cy={40} r={gas === 'CO' ? 3.8 : 4.2} fill={gas === 'CO' ? '#B91C1C' : '#B45309'} />
                    <circle cx={mx} cy={40} r="1.2" fill="#FFFFFF" fillOpacity="0.8" />
                  </g>
                );
              })}

            {/* Stage 2: Working Electrode (WE) */}
            <rect x="96" y="122" width="188" height="26" fill="#0F172A" stroke="#0F172A" strokeWidth="1.2" />
            {/* Reaction site pulses along WE surface */}
            {selectedSensor.enabled &&
              normConc > 0.01 &&
              [122, 156, 190, 224, 258].map((rx, idx) => (
                <circle
                  key={rx}
                  cx={rx}
                  cy={146}
                  r={3 + normConc * 2}
                  fill={gas === 'CO' ? '#EF4444' : '#F59E0B'}
                  className="lab-catalyst-pulse"
                  style={
                    {
                      '--cat-duration': `${Math.max(0.7, 1.8 - normConc * 1.0).toFixed(2)}s`,
                      animationDelay: `${(idx * 0.18).toFixed(2)}s`,
                    } as CSSProperties
                  }
                />
              ))}
            <text x="190" y="139" fontSize="10.5" fontWeight="600" fill="#FFFFFF" textAnchor="middle">
              2. 작업전극 (WE · 산화 촉매층)
            </text>

            {/* Electrolyte Chamber */}
            <rect x="86" y="148" width="208" height="68" fill="#EFF6FF" stroke="#93C5FD" strokeWidth="1" />
            <text x="190" y="176" fontSize="10.5" fontWeight="600" fill="#1E3A8A" textAnchor="middle">
              전해질 (H⁺ 이온 전달)
            </text>

            {/* Animated H+ ions migrating from WE to CE */}
            {selectedSensor.enabled &&
              [122, 156, 190, 224, 258].map((ix, idx) => (
                <g
                  key={ix}
                  className={normCurrent > 0.02 ? 'lab-ion-down' : ''}
                  style={
                    {
                      '--ion-duration': `${ionDur.toFixed(2)}s`,
                      animationDelay: `${-(idx * 0.35).toFixed(2)}s`,
                    } as CSSProperties
                  }
                >
                  <circle cx={ix} cy={156} r="7.5" fill="#FFFFFF" stroke="#1D4ED8" strokeWidth="1" />
                  <text x={ix} y={159} fontSize="7.5" fontFamily="IBM Plex Mono, monospace" fontWeight="600" fill="#1D4ED8" textAnchor="middle">
                    H⁺
                  </text>
                </g>
              ))}

            {/* Counter Electrode (CE) */}
            <rect x="96" y="216" width="188" height="26" fill="#334155" stroke="#0F172A" strokeWidth="1.2" />
            <text x="190" y="233" fontSize="10.5" fontWeight="600" fill="#FFFFFF" textAnchor="middle">
              상대전극 (CE · 환원 반응)
            </text>

            {/* Inline reaction formulas */}
            <text x="294" y="138" fontSize="9.5" fontFamily="IBM Plex Mono, monospace" fontWeight="500" fill="#0F172A">
              {rxnWorking}
            </text>
            <text x="294" y="232" fontSize="9.5" fontFamily="IBM Plex Mono, monospace" fill="#334155">
              ½O₂ + 2H⁺ + 2e⁻ → H₂O
            </text>

            {/* Stage 3: External Circuit Wire with animated electron flow */}
            <polyline points="284,135 516,135 516,154" fill="none" stroke="#CBD5E1" strokeWidth="4" />
            <polyline points="516,210 516,229 284,229" fill="none" stroke="#CBD5E1" strokeWidth="4" />
            {selectedSensor.enabled && (
              <>
                <polyline
                  points="284,135 516,135 516,154"
                  fill="none"
                  stroke="#1D4ED8"
                  strokeWidth={1.6 + normCurrent * 1.4}
                  className="lab-flow-dash"
                  style={{'--flow-duration': `${flowDur.toFixed(2)}s`} as CSSProperties}
                />
                <polyline
                  points="516,210 516,229 284,229"
                  fill="none"
                  stroke="#1D4ED8"
                  strokeWidth={1.6 + normCurrent * 1.4}
                  className="lab-flow-dash"
                  style={{'--flow-duration': `${flowDur.toFixed(2)}s`} as CSSProperties}
                />
              </>
            )}

            <text x="486" y="122" fontSize="10" fontWeight="600" fill="#1D4ED8" textAnchor="middle">
              3. 외부 회로 e⁻ 이동
            </text>

            {/* Precision Microammeter with live analog bar */}
            <rect x="466" y="154" width="100" height="56" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.8" />
            <text x="516" y="170" fontSize="9.5" fontWeight="600" fill="#475569" textAnchor="middle">
              전류계 I (μA)
            </text>
            <text x="516" y="189" fontSize="14" fontFamily="IBM Plex Mono, monospace" fontWeight="600" fill="#0F172A" textAnchor="middle">
              {activeMeasuredUa.toFixed(2)}
            </text>
            <rect x="476" y="196" width="80" height="6" fill="#E2E8F0" />
            <rect
              x="476"
              y="196"
              width={Math.max(2, Math.min(80, normCurrent * 80))}
              height="6"
              fill={selectedSensor.anomalyMode !== 'none' ? '#7C3AED' : normCurrent > 0.65 ? '#B91C1C' : '#1D4ED8'}
            />

            {/* Stage 4: Signal Converter */}
            <line x1="566" y1="182" x2="588" y2="182" stroke="#0F172A" strokeWidth="1.5" />
            <polygon points="585,178 585,186 592,182" fill="#0F172A" />
            <rect x="592" y="142" width="90" height="80" fill="#FFFFFF" stroke="#1D4ED8" strokeWidth="1.8" />
            <text x="637" y="160" fontSize="9.5" fontWeight="600" fill="#1D4ED8" textAnchor="middle">
              4. 농도 환산
            </text>
            <text x="637" y="175" fontSize="8.5" fontFamily="IBM Plex Mono, monospace" fill="#475569" textAnchor="middle">
              (I − I₀) / S
            </text>
            <text x="637" y="198" fontSize="14.5" fontFamily="IBM Plex Mono, monospace" fontWeight="600" fill="#0F172A" textAnchor="middle">
              {estimatedPpm.toFixed(gas === 'CO' ? 1 : 2)}
            </text>
            <text x="637" y="212" fontSize="9" fontFamily="IBM Plex Mono, monospace" fill="#64748B" textAnchor="middle">
              ppm
            </text>

            {/* Explanatory Footer */}
            <text x="350" y="286" fontSize="10" fill="#475569" textAnchor="middle">
              애니메이션 속도는 실제 계산 농도 및 전류 세기에 연동됩니다 · 분자/전자 크기는 이해를 돕기 위한 개념 표현입니다.
            </text>
          </svg>

          {/* Live formula cards */}
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs border-t border-[#E2E8F0] pt-3">
            <div className="bg-[#F8FAFC] border border-[#E2E8F0] p-2.5">
              <div className="text-[11px] font-semibold text-[#475569] mb-1">정방향 신호 생성 (가상 물리식)</div>
              <div className="font-mono tabular-nums text-[#0F172A]">I = I₀ + S × C</div>
              <div className="font-mono tabular-nums text-[#1D4ED8] mt-0.5">
                = {selectedSensor.baselineCurrentUa.toFixed(2)} + {selectedSensor.sensitivityUaPerPpm.toFixed(3)} × {activeTruePpm.toFixed(gas === 'CO' ? 1 : 2)} = {idealUa.toFixed(3)} μA
              </div>
              {selectedSensor.anomalyMode !== 'none' && (
                <div className="font-mono text-[#7C3AED] mt-0.5">
                  이상 편차 포함 측정값 = {activeMeasuredUa.toFixed(3)} μA
                </div>
              )}
            </div>

            <div className="bg-[#F8FAFC] border border-[#E2E8F0] p-2.5">
              <div className="text-[11px] font-semibold text-[#475569] mb-1">역방향 농도 환산 (측정기)</div>
              <div className="font-mono tabular-nums text-[#0F172A]">C_est = (I − I₀) / S</div>
              <div className="font-mono tabular-nums text-[#0F172A] mt-0.5">
                = ({activeMeasuredUa.toFixed(3)} − {selectedSensor.baselineCurrentUa.toFixed(2)}) / {selectedSensor.sensitivityUaPerPpm.toFixed(3)} = {estimatedPpm.toFixed(gas === 'CO' ? 1 : 2)} ppm
              </div>
              <div className="font-mono text-[#64748B] mt-0.5">
                이론 대비 오차: {(estimatedPpm - activeTruePpm >= 0 ? '+' : '') + (estimatedPpm - activeTruePpm).toFixed(gas === 'CO' ? 1 : 2)} ppm
              </div>
            </div>
            <div className="sm:col-span-2 bg-[#EFF6FF]/60 border border-[#BFDBFE] rounded-md px-3 py-1.5 text-[11px] text-[#1E3A8A]">
              <strong>기호 풀이:</strong> <strong>I</strong> = 전류(<strong>μA</strong>는 아주 작은 전류 단위) · <strong>I₀</strong> = 가스가 없을 때 기본 전류 · <strong>S</strong> = 센서 민감도 · <strong>C</strong> = 가스 농도(ppm)
            </div>
          </div>
        </div>

        {/* Sensor Parameter Controls & Calibration Curve */}
        <div className="border border-[#CBD5E1] bg-white p-4 space-y-4">
          <div className="text-xs font-semibold text-[#0F172A] border-b border-[#E2E8F0] pb-2 flex items-center justify-between">
            <span>가상 센서 매개변수 ({selectedSensor.label})</span>
            <label className="flex items-center gap-1.5 font-normal text-[#334155]">
              <input
                type="checkbox"
                checked={selectedSensor.enabled}
                onChange={(e) => onUpdateSensor(selectedSensor.id, {enabled: e.target.checked})}
                className="accent-[#0F172A]"
              />
              전원 ON
            </label>
          </div>

          {mode === 'manual' && (
            <div className="bg-[#EFF6FF] border border-[#93C5FD] p-3">
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="manual-ppm-slider" className="font-semibold text-[#1E3A8A]">
                  수동 입력 농도 ({gas === 'CO' ? 'CO' : 'SO₂'})
                </label>
                <span className="font-mono tabular-nums font-semibold text-[#1E3A8A]">
                  {activeTruePpm.toFixed(gas === 'CO' ? 0 : 1)} ppm
                </span>
              </div>
              <input
                id="manual-ppm-slider"
                type="range"
                min={0}
                max={maxPpm}
                step={gas === 'CO' ? 1 : 0.1}
                value={gas === 'CO' ? manualCoPpm : manualSo2Ppm}
                onChange={(e) =>
                  gas === 'CO'
                    ? setManualCoPpm(Number(e.target.value))
                    : setManualSo2Ppm(Number(e.target.value))
                }
                className="lab-slider w-full"
              />
              <p className="text-[11px] text-[#1E40AF] mt-1">
                슬라이더를 움직이면 유입 분자 수, 이온/전자 속도, 전류계(μA), 보정 직선 위치가 실시간으로 변합니다.
              </p>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <label htmlFor="i0-slider" className="text-[#334155]">기준 전류 I₀ (가상)</label>
              <span className="font-mono tabular-nums text-[#0F172A]">{selectedSensor.baselineCurrentUa.toFixed(2)} μA</span>
            </div>
            <input
              id="i0-slider"
              type="range"
              min={0}
              max={1.5}
              step={0.05}
              value={selectedSensor.baselineCurrentUa}
              onChange={(e) => onUpdateSensor(selectedSensor.id, {baselineCurrentUa: Number(e.target.value)})}
              className="lab-slider w-full"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <label htmlFor="s-slider" className="text-[#334155]">가상 센서 감도 S</label>
              <span className="font-mono tabular-nums text-[#0F172A]">{selectedSensor.sensitivityUaPerPpm.toFixed(3)} μA/ppm</span>
            </div>
            <input
              id="s-slider"
              type="range"
              min={gas === 'CO' ? 0.02 : 0.1}
              max={gas === 'CO' ? 0.25 : 1.0}
              step={gas === 'CO' ? 0.005 : 0.02}
              value={selectedSensor.sensitivityUaPerPpm}
              onChange={(e) => onUpdateSensor(selectedSensor.id, {sensitivityUaPerPpm: Number(e.target.value)})}
              className="lab-slider w-full"
            />
          </div>

          <div className="pt-2 border-t border-[#E2E8F0]">
            <div className="text-xs font-medium text-[#334155] mb-1.5">센서 고장(오차) 테스트</div>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  {id: 'none', label: '정상 작동'},
                  {id: 'drift_high', label: '영점 밀림'},
                  {id: 'noise_spike', label: '값 튐'},
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSensor(selectedSensor.id, {anomalyMode: opt.id})}
                  className={`px-2 py-1.5 text-[11px] border whitespace-nowrap ${
                    selectedSensor.anomalyMode === opt.id
                      ? 'bg-[#0F172A] text-white border-[#0F172A]'
                      : 'bg-white text-[#334155] border-[#CBD5E1] hover:bg-[#F1F5F9]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <CalibrationLinePlot
            gasLabel={gas === 'CO' ? 'CO' : 'SO₂'}
            baselineUa={selectedSensor.baselineCurrentUa}
            sensitivity={selectedSensor.sensitivityUaPerPpm}
            maxPpm={maxPpm}
            currentPpm={activeTruePpm}
            measuredUa={activeMeasuredUa}
            idealUa={idealUa}
          />
        </div>
      </div>

      {/* Side-by-side I(t) & C(t) curves */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ScientificLineChart
          title={`${selectedSensor.label} 센서 전류 변화`}
          unit="μA"
          times={times}
          currentTime={currentTime}
          series={[
            {id: 'measured-i', label: '측정 전류', color: '#0F172A', values: currentSeries},
            {id: 'ideal-i', label: '이상적 전류', color: '#64748B', dashed: true, values: idealCurrentSeries},
          ]}
          treatmentStartSec={params.treatmentStartSec}
          caption="반응이 많을수록 전류가 커져요"
        />
        <ScientificLineChart
          title={`${selectedSensor.label} 계산된 가스 농도`}
          unit="ppm"
          times={times}
          currentTime={currentTime}
          series={[
            {id: 'est-c', label: '센서가 읽은 농도', color: gas === 'CO' ? '#B91C1C' : '#B45309', values: ppmSeries},
            {id: 'true-c', label: '실제 농도', color: '#64748B', dashed: true, values: truePpmSeries},
          ]}
          thresholds={[
            {value: gas === 'CO' ? params.coWarnThreshold : params.so2WarnThreshold, label: '주의', color: '#B45309'},
            {value: gas === 'CO' ? params.coDangerThreshold : params.so2DangerThreshold, label: '위험', color: '#B91C1C'},
          ]}
          treatmentStartSec={params.treatmentStartSec}
          caption="전류를 농도로 바꾼 결과"
        />
      </div>
    </div>
  );
}
