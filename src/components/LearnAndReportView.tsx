import {useMemo, useState, type CSSProperties} from 'react';
import {ROOM_MAP} from '../data/schoolLayout';
import {ExperimentReportView} from './ExperimentReportView';
import {PurificationStoryStage} from './PurificationStoryStage';
import type {AiAnalysisResult, SensorConfig, SimulationParams, TimeSnapshot} from '../types/lab';

interface LearnAndReportViewProps {
  snapshots: TimeSnapshot[];
  currentTime: number;
  params: SimulationParams;
  sensors: SensorConfig[];
  selectedSensorId: string;
  onSelectSensorId: (id: string) => void;
  onUpdateSensor: (id: string, patch: Partial<SensorConfig>) => void;
  onUpdateParams: (patch: Partial<SimulationParams>) => void;
  onUpdateTreatment: (patch: Partial<SimulationParams['treatment']>) => void;
  aiAnalysis: AiAnalysisResult | null;
  aiAnalyzedAtSec: number | null;
}

export function LearnAndReportView({
  snapshots,
  currentTime,
  params,
  sensors,
  onUpdateParams,
  onUpdateTreatment,
  aiAnalysis,
  aiAnalyzedAtSec,
}: LearnAndReportViewProps) {
  const [sensorTestLevel, setSensorTestLevel] = useState<number>(62);
  const [chemPreviewMode, setChemPreviewMode] = useState<'after' | 'before'>('after');

  const fireRoom = ROOM_MAP[params.fireRoomId];
  const treatmentActive = params.treatment.coCatalystActive || params.treatment.so2ScrubberActive;

  const {coReductionPct, so2ReductionPct} = useMemo(() => {
    const coBase = Math.max(0.01, ...snapshots.map((s) => s.baselineCo[params.fireRoomId] ?? 0));
    const coTrt = Math.max(0, ...snapshots.map((s) => s.co[params.fireRoomId] ?? 0));
    const so2Base = Math.max(0.01, ...snapshots.map((s) => s.baselineSo2[params.fireRoomId] ?? 0));
    const so2Trt = Math.max(0, ...snapshots.map((s) => s.so2[params.fireRoomId] ?? 0));
    return {
      coReductionPct: Math.max(0, ((coBase - coTrt) / coBase) * 100),
      so2ReductionPct: Math.max(0, ((so2Base - so2Trt) / so2Base) * 100),
    };
  }, [snapshots, params.fireRoomId]);

  // Sensor mini-simulator math (simple, instant feedback!)
  const dotCount = Math.round((sensorTestLevel / 100) * 10);
  const currentStrength = 0.2 + (sensorTestLevel / 100) * 8.4;
  const sensorRisk =
    sensorTestLevel >= 70
      ? {label: '위험', color: '#DC2626', bg: '#FEE2E2', msg: '가스가 아주 많아요! 전기가 세게 흘러 바로 경보가 울려요.'}
      : sensorTestLevel >= 35
        ? {label: '주의', color: '#D97706', bg: '#FEF3C7', msg: '가스가 조금씩 늘고 있어요. 창문을 열고 환기해야 해요.'}
        : {label: '안전', color: '#0284C7', bg: '#E0F2FE', msg: '공기가 깨끗해요. 아주 약한 기본 전기만 흘러요.'};

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({behavior: 'smooth', block: 'start'});
  };

  return (
    <div className="max-w-6xl mx-auto space-y-10 pb-14 px-1 lab-view-enter">
      {/* Quiet quick-jump bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 no-print">
        <div className="text-xs text-[#64748B]">
          문태중학교 화재 유독가스 시뮬레이션 <span aria-hidden="true">·</span> 중학생도 쉽게 보는 과학 원리
        </div>
        <div className="flex items-center gap-1 p-1 rounded-xl bg-white border border-[#DCE4EE]">
          <button
            type="button"
            onClick={() => scrollTo('stage-gather')}
            className="px-3 py-1.5 rounded-lg text-xs font-medium text-[#334155] hover:bg-[#F1F5F9] hover:text-[#0F172A] whitespace-nowrap"
          >
            모아 정화하기
          </button>
          <button
            type="button"
            onClick={() => scrollTo('stage-basics')}
            className="px-3 py-1.5 rounded-lg text-xs font-medium text-[#334155] hover:bg-[#F1F5F9] hover:text-[#0F172A] whitespace-nowrap"
          >
            센서 · 화학 원리
          </button>
          <button
            type="button"
            onClick={() => scrollTo('stage-report')}
            className="px-3 py-1.5 rounded-lg text-xs font-medium text-[#334155] hover:bg-[#F1F5F9] hover:text-[#0F172A] whitespace-nowrap"
          >
            한눈에 보고서
          </button>
        </div>
      </div>

      {/* HERO: Gather & Neutralize Interactive Cutaway Simulation */}
      <div id="stage-gather" className="scroll-mt-4">
        <PurificationStoryStage
          fireRoomName={fireRoom?.name ?? params.fireRoomId}
          fireFloor={fireRoom?.floor ?? 2}
          coEnabled={params.coEnabled}
          so2Enabled={params.so2Enabled}
          coReductionPct={coReductionPct}
          so2ReductionPct={so2ReductionPct}
          coEfficiency={params.treatment.coEfficiency}
          so2Efficiency={params.treatment.so2Efficiency}
          onUpdateCoEnabled={(v) => onUpdateParams({coEnabled: v})}
          onUpdateSo2Enabled={(v) => onUpdateParams({so2Enabled: v})}
          onUpdateTreatmentEfficiency={(coEff, so2Eff) =>
            onUpdateTreatment({coEfficiency: coEff, so2Efficiency: so2Eff})
          }
          onToggleTreatment={(active) =>
            onUpdateTreatment({coCatalystActive: active, so2ScrubberActive: active})
          }
          treatmentActive={treatmentActive}
        />
      </div>

      {/* 2 Simple Visual Mini-Labs (NO cluttered graphs!) */}
      <section id="stage-basics" className="scroll-mt-4 grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Left: 1-Slider Sensor Playground */}
        <div className="rounded-3xl bg-white border border-[#DCE4EE] p-6 flex flex-col justify-between shadow-[0_14px_40px_-30px_rgba(15,23,42,0.22)]">
          <div>
            <div className="text-xs font-medium text-[#2563EB] mb-1">원리 1 · 센서 체험</div>
            <h2 className="text-xl font-bold text-[#0F172A] tracking-tight">
              가스가 많으면 전기가 세져요
            </h2>
            <p className="text-sm text-[#64748B] mt-1 leading-relaxed">
              아래 막대를 움직여 가스 양을 바꿔 보세요. 전기가 어떻게 변하는지 바로 보입니다.
            </p>

            {/* Clean Visual Mini-Cutaway */}
            <svg
              viewBox="0 0 460 175"
              className="w-full h-auto mt-5 rounded-2xl bg-[#F8FAFD] border border-[#E6ECF3]"
              role="img"
              aria-label="가스 양에 따라 센서 전류가 변하는 간단한 모형"
            >
              {/* Sensor body */}
              <rect x="44" y="46" width="166" height="100" rx="18" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
              <rect x="74" y="74" width="106" height="16" rx="8" fill="#1E293B" />
              <text x="127" y="85.5" fontSize="9.5" fontWeight="600" fill="#FFFFFF" textAnchor="middle">
                반응 막
              </text>
              <rect x="74" y="102" width="106" height="28" rx="8" fill="#EFF6FF" />
              <text x="127" y="120" fontSize="10" fontWeight="600" fill="#1D4ED8" textAnchor="middle">
                전기 만드는 액체
              </text>

              {/* Animated entering gas dots scaled by slider */}
              {Array.from({length: dotCount}).map((_, i) => (
                <circle
                  key={i}
                  cx={76 + (i % 5) * 26}
                  cy={24}
                  r="5.5"
                  fill={sensorTestLevel >= 70 ? '#EF4444' : sensorTestLevel >= 35 ? '#F59E0B' : '#0EA5E9'}
                  className="lab-gas-drop"
                  style={
                    {
                      '--drop-duration': `${Math.max(0.8, 2.2 - (sensorTestLevel / 100) * 1.2).toFixed(2)}s`,
                      animationDelay: `${-(i * 0.22).toFixed(2)}s`,
                    } as CSSProperties
                  }
                />
              ))}

              {/* Flowing wire to meter */}
              <line x1="210" y1="96" x2="296" y2="96" stroke="#CBD5E1" strokeWidth="6" strokeLinecap="round" />
              <line
                x1="210"
                y1="96"
                x2="296"
                y2="96"
                stroke={sensorRisk.color}
                strokeWidth="3"
                className="lab-flow-dash"
                style={{'--flow-duration': `${Math.max(0.35, 1.8 - (sensorTestLevel / 100) * 1.3).toFixed(2)}s`} as CSSProperties}
              />

              {/* Simple Electric Gauge */}
              <rect x="296" y="42" width="132" height="108" rx="18" fill="#FFFFFF" stroke={sensorRisk.color} strokeWidth="2.2" />
              <text x="362" y="68" fontSize="11" fontWeight="600" fill="#64748B" textAnchor="middle">
                흐르는 전기
              </text>
              <text
                x="362"
                y="102"
                fontSize="26"
                fontWeight="800"
                fill={sensorRisk.color}
                textAnchor="middle"
                fontFamily="IBM Plex Mono, monospace"
              >
                {currentStrength.toFixed(1)}
              </text>
              <text x="362" y="118" fontSize="10" fill="#64748B" textAnchor="middle">
                아주 작은 전기(μA)
              </text>
              <rect x="318" y="128" width="88" height="8" rx="4" fill="#E2E8F0" />
              <rect
                x="318"
                y="128"
                width={Math.max(6, (sensorTestLevel / 100) * 88)}
                height="8"
                rx="4"
                fill={sensorRisk.color}
                className="transition-all duration-150"
              />
            </svg>
          </div>

          <div className="mt-5 space-y-3">
            <div className="flex items-center justify-between text-xs font-medium">
              <label htmlFor="easy-gas-slider" className="text-[#334155]">
                들여보낼 가스 양
              </label>
              <span className="font-semibold" style={{color: sensorRisk.color}}>
                {sensorRisk.label} ({sensorTestLevel}%)
              </span>
            </div>
            <input
              id="easy-gas-slider"
              type="range"
              min={5}
              max={100}
              value={sensorTestLevel}
              onChange={(e) => setSensorTestLevel(Number(e.target.value))}
              className="lab-slider w-full"
            />
            <div
              className="rounded-xl px-4 py-2.5 text-xs font-medium leading-relaxed"
              style={{backgroundColor: sensorRisk.bg, color: '#0F172A'}}
            >
              {sensorRisk.msg}
            </div>
          </div>
        </div>

        {/* Right: Two Purification Methods (Before / After Visual Toggle) */}
        <div className="rounded-3xl bg-white border border-[#DCE4EE] p-6 flex flex-col justify-between shadow-[0_14px_40px_-30px_rgba(15,23,42,0.22)]">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="text-xs font-medium text-[#0D9488] mb-1">원리 2 · 화학 정화</div>
                <h2 className="text-xl font-bold text-[#0F172A] tracking-tight">
                  두 가스를 각각 알맞게 없애요
                </h2>
              </div>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F1F5F9]">
                <button
                  type="button"
                  onClick={() => setChemPreviewMode('before')}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
                    chemPreviewMode === 'before' ? 'bg-white text-[#DC2626] font-semibold shadow-xs' : 'text-[#64748B]'
                  }`}
                >
                  정화 전
                </button>
                <button
                  type="button"
                  onClick={() => setChemPreviewMode('after')}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
                    chemPreviewMode === 'after' ? 'bg-white text-[#0F766E] font-semibold shadow-xs' : 'text-[#64748B]'
                  }`}
                >
                  정화 후
                </button>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              {/* CO Method */}
              <div className="rounded-2xl bg-[#F8FAFD] border border-[#E6ECF3] p-4">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="text-sm font-bold text-[#0F172A]">일산화탄소 (CO) 없애기</div>
                  <div className="text-xs font-medium text-[#0F766E]">산화 반응</div>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <div className="flex items-center gap-1.5">
                    <span className="w-7 h-7 rounded-full bg-[#EF4444] text-white text-[10px] font-bold flex items-center justify-center">
                      CO
                    </span>
                    <span className="text-[#94A3B8] text-sm font-bold">+</span>
                    <span className="w-7 h-7 rounded-full bg-[#38BDF8] text-white text-[10px] font-bold flex items-center justify-center">
                      O₂
                    </span>
                  </div>
                  <div className="text-xs font-bold text-[#64748B]">→ 촉매 통과 →</div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`w-9 h-9 rounded-full text-white text-[10px] font-bold flex items-center justify-center transition-transform duration-300 ${
                        chemPreviewMode === 'after' ? 'bg-[#0D9488] scale-105' : 'bg-[#CBD5E1] scale-95'
                      }`}
                    >
                      {chemPreviewMode === 'after' ? 'CO₂' : 'CO'}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-[#475569] leading-relaxed">
                  {chemPreviewMode === 'after'
                    ? '촉매 필터에서 산소와 만나 독성이 훨씬 적은 이산화탄소(CO₂)로 바뀌어요.'
                    : '불이 탈 때 생기는 위험한 가스예요. 냄새도 색도 없어서 센서가 꼭 필요해요.'}
                </p>
                <div className="mt-2 font-mono text-[11px] text-[#0F766E]">2CO + O₂ → 2CO₂</div>
              </div>

              {/* SO2 Method */}
              <div className="rounded-2xl bg-[#F8FAFD] border border-[#E6ECF3] p-4">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="text-sm font-bold text-[#0F172A]">이산화황 (SO₂) 없애기</div>
                  <div className="text-xs font-medium text-[#1D4ED8]">중화 반응</div>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <div className="flex items-center gap-1.5">
                    <span className="w-7 h-7 rounded-full bg-[#F59E0B] text-white text-[9.5px] font-bold flex items-center justify-center">
                      SO₂
                    </span>
                    <span className="text-[#94A3B8] text-sm font-bold">+</span>
                    <span className="w-7 h-7 rounded-full bg-[#2563EB] text-white text-[8.5px] font-bold flex items-center justify-center">
                      염기
                    </span>
                  </div>
                  <div className="text-xs font-bold text-[#64748B]">→ 물방울 샤워 →</div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`w-9 h-9 rounded-full text-white text-[10px] font-bold flex items-center justify-center transition-transform duration-300 ${
                        chemPreviewMode === 'after' ? 'bg-[#0284C7] scale-105' : 'bg-[#CBD5E1] scale-95'
                      }`}
                    >
                      {chemPreviewMode === 'after' ? '중화' : 'SO₂'}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-[#475569] leading-relaxed">
                  {chemPreviewMode === 'after'
                    ? '비눗물 같은 염기성 액체가 산성 가스를 중화시켜 물에 씻어 내려보내요.'
                    : '코와 목을 따갑게 하는 산성 가스예요. 그냥 마시면 아주 위험해요.'}
                </p>
                <div className="mt-2 font-mono text-[11px] text-[#1D4ED8]">SO₂ + 2NaOH → Na₂SO₃ + H₂O</div>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#EEF2F6] text-[11.5px] text-[#64748B] leading-relaxed">
            쉬운 용어: <strong className="text-[#334155]">ppm</strong>은 공기 100만 개 중 가스 개수 · <strong className="text-[#334155]">중화</strong>는 산성과 염기성이 만나 순해지는 것
          </div>
        </div>
      </section>

      {/* Clean, Visual, Chart-Free One-Page Report */}
      <section id="stage-report" className="scroll-mt-4">
        <ExperimentReportView
          params={params}
          sensors={sensors}
          snapshots={snapshots}
          currentTime={currentTime}
          aiAnalysis={aiAnalysis}
          aiAnalyzedAtSec={aiAnalyzedAtSec}
        />
      </section>
    </div>
  );
}
