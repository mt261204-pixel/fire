import {useState, type CSSProperties} from 'react';
import {Pause, Play, Wind, Droplets, Sparkles} from 'lucide-react';

interface PurificationStoryStageProps {
  fireRoomName: string;
  fireFloor: number;
  coEnabled: boolean;
  so2Enabled: boolean;
  coReductionPct: number;
  so2ReductionPct: number;
  coEfficiency: number;
  so2Efficiency: number;
  onUpdateCoEnabled: (v: boolean) => void;
  onUpdateSo2Enabled: (v: boolean) => void;
  onUpdateTreatmentEfficiency: (coEff: number, so2Eff: number) => void;
  onToggleTreatment: (active: boolean) => void;
  treatmentActive: boolean;
}

type FocusStep = 0 | 1 | 2 | 3 | 4;

const STEP_COPY: Record<FocusStep, {title: string; summary: string; detail: string}> = {
  0: {
    title: '전체 과정 보기',
    summary: '유독가스를 한곳으로 모아 센서로 찾고, 깨끗한 공기로 바꿔 내보내요.',
    detail: '아래 4단계 버튼을 누르거나 흡입 팬을 켜고 끄면서 가스 알갱이가 어떻게 바뀌는지 직접 확인해 보세요.',
  },
  1: {
    title: '1. 불 난 교실에 가스 발생',
    summary: '불이 나면 눈에 안 보이는 빨간 CO와 노란 SO₂가 퍼져요.',
    detail: '빨간 알갱이는 일산화탄소(CO), 노란 알갱이는 이산화황(SO₂)이에요. 그대로 두면 교실 전체에 쌓입니다.',
  },
  2: {
    title: '2. 한쪽으로 모으기',
    summary: '천장의 흡입 팬이 흩어진 가스를 한 통로로 쭉 빨아들여요.',
    detail: '여러 방으로 번지기 전에 한곳으로 모으면 훨씬 빠르고 안전하게 없앨 수 있어요.',
  },
  3: {
    title: '3. 전기로 찾기 (센서)',
    summary: '가스가 센서 막을 지나면 아주 작은 전기가 흘러요.',
    detail: '가스가 많을수록 전기가 세져서 위험 신호를 빠르게 울려 줍니다.',
  },
  4: {
    title: '4. 중화·정화해서 내보내기',
    summary: 'CO는 촉매로 CO₂로, SO₂는 염기성 물방울로 씻어내요.',
    detail: '두 가지를 거친 공기는 파란색 맑은 공기로 바뀌어 바깥으로 나갑니다.',
  },
};

export function PurificationStoryStage({
  fireRoomName,
  fireFloor,
  coEnabled,
  so2Enabled,
  coReductionPct,
  so2ReductionPct,
  coEfficiency,
  so2Efficiency,
  onUpdateCoEnabled,
  onUpdateSo2Enabled,
  onUpdateTreatmentEfficiency,
  onToggleTreatment,
  treatmentActive,
}: PurificationStoryStageProps) {
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [suctionPower, setSuctionPower] = useState<'off' | 'normal' | 'strong'>('strong');
  const [focusStep, setFocusStep] = useState<FocusStep>(0);

  const gathering = suctionPower !== 'off' && treatmentActive;
  const speedScale = suctionPower === 'strong' ? 1 : 1.45;
  const fanDur = suctionPower === 'strong' ? '0.65s' : '1.35s';

  const coActive = coEnabled;
  const so2Active = so2Enabled;
  const anyGas = coActive || so2Active;

  // Easy-to-understand clean air output score tied directly to real simulation + suction switch
  const cleanPct = !treatmentActive || suctionPower === 'off'
    ? 12
    : Math.min(
        98,
        Math.round(
          ((coActive ? Math.max(coReductionPct, coEfficiency * 92) : 95) +
            (so2Active ? Math.max(so2ReductionPct, so2Efficiency * 94) : 95)) /
            2 *
            (suctionPower === 'strong' ? 1 : 0.82),
        ),
      );

  const activeInfo = STEP_COPY[focusStep];

  // Live animation speed modifier for CSS animations
  const pauseClass = isPlaying ? '' : 'lab-paused';

  return (
    <section className="rounded-3xl bg-white border border-[#DCE4EE] shadow-[0_18px_50px_-28px_rgba(15,23,42,0.22)] overflow-hidden">
      {/* Top Exhibit Header — Calm, Airy, Zero Clutter */}
      <div className="px-6 pt-6 pb-4 flex flex-wrap items-end justify-between gap-4 border-b border-[#EEF2F6]">
        <div className="max-w-xl">
          <div className="text-xs font-medium text-[#0D9488] tracking-normal mb-1">
            {fireFloor}층 {fireRoomName} 기준 · 한눈에 보는 정화 시뮬레이션
          </div>
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#0F172A] leading-tight [text-wrap:balance]">
            흩어진 유독가스를 한쪽으로 모아 맑은 공기로 바꿔요
          </h1>
        </div>

        {/* Simple Play & Suction Controls */}
        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#0F172A] text-white hover:bg-[#1E293B] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isPlaying ? '잠깐 멈춤' : '다시 재생'}
          </button>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F1F5F9]" role="group" aria-label="흡입 팬 세기">
            {(
              [
                {id: 'off', label: '팬 끄기'},
                {id: 'normal', label: '보통 흡입'},
                {id: 'strong', label: '강하게 모으기'},
              ] as const
            ).map((opt) => {
              const active = suctionPower === opt.id && (opt.id === 'off' ? true : treatmentActive);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setSuctionPower(opt.id);
                    if (opt.id === 'off') {
                      onToggleTreatment(false);
                    } else {
                      onToggleTreatment(true);
                      if (opt.id === 'strong') {
                        onUpdateTreatmentEfficiency(0.92, 0.94);
                      } else {
                        onUpdateTreatmentEfficiency(0.7, 0.72);
                      }
                    }
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
                    active
                      ? opt.id === 'off'
                        ? 'bg-white text-[#DC2626] font-semibold shadow-xs'
                        : 'bg-white text-[#0F766E] font-semibold shadow-xs'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Cutaway Animation Stage */}
      <div className="relative px-4 sm:px-6 pt-5 pb-4 bg-gradient-to-b from-[#F8FAFD] to-[#FFFFFF]">
        <svg
          viewBox="0 0 1000 390"
          className="w-full h-auto block select-none"
          role="img"
          aria-label="유독가스를 한쪽으로 모아 센서로 감지한 뒤 촉매 산화와 염기성 샤워로 중화 정화하는 애니메이션"
        >
          <defs>
            {/* Soft room gradients */}
            <linearGradient id="stageRoomFire" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFF7F5" />
              <stop offset="100%" stopColor="#FEEAE5" />
            </linearGradient>
            <linearGradient id="stageRoomSafe" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F4F9FF" />
              <stop offset="100%" stopColor="#E6F2FE" />
            </linearGradient>
            <linearGradient id="stageDuct" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#FEE2E2" stopOpacity={gathering ? '0.65' : '0.25'} />
              <stop offset="48%" stopColor="#FEF3C7" stopOpacity={gathering ? '0.45' : '0.15'} />
              <stop offset="100%" stopColor="#CCFBF1" stopOpacity={gathering ? '0.7' : '0.15'} />
            </linearGradient>
            <linearGradient id="stageTower" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F0FDFA" />
              <stop offset="52%" stopColor="#F8FAFC" />
              <stop offset="100%" stopColor="#EFF6FF" />
            </linearGradient>
            <linearGradient id="stageCleanZone" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#CCFBF1" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#E0F2FE" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="flameOuter" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#DC2626" />
              <stop offset="60%" stopColor="#F97316" />
              <stop offset="100%" stopColor="#FBBF24" />
            </linearGradient>
            <radialGradient id="smokeTrap" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#EF4444" stopOpacity="0.4" />
              <stop offset="65%" stopColor="#F59E0B" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
            </radialGradient>

            {/* Curved motion paths that physically gather scattered gas into one stream */}
            <path id="pathCoTop" d="M 105 245 C 125 140, 215 118, 305 128 C 395 138, 445 145, 515 145 C 585 145, 625 128, 668 128" />
            <path id="pathCoMid" d="M 162 252 C 185 165, 240 132, 315 138 C 400 145, 455 152, 520 152 C 588 152, 628 140, 672 140" />
            <path id="pathSo2Low" d="M 135 268 C 165 200, 230 165, 312 162 C 405 158, 450 172, 515 180 C 578 188, 610 245, 668 258" />
            <path id="pathSo2Deep" d="M 190 278 C 210 218, 255 180, 325 174 C 408 166, 455 184, 522 190 C 582 195, 614 260, 672 276" />
          </defs>

          {/* Subtle clean architectural floor baseline */}
          <line x1="28" y1="336" x2="972" y2="336" stroke="#CBD5E1" strokeWidth="1.5" />

          {/* STEP 1: Classroom with fire */}
          <g opacity={focusStep === 0 || focusStep === 1 ? 1 : 0.45} className="transition-opacity duration-200">
            <rect
              x="34"
              y="148"
              width="224"
              height="188"
              rx="18"
              fill={gathering ? 'url(#stageRoomSafe)' : 'url(#stageRoomFire)'}
              stroke={focusStep === 1 ? '#DC2626' : '#CBD5E1'}
              strokeWidth={focusStep === 1 ? 2.5 : 1.4}
            />
            {/* Classroom window panes */}
            <rect x="58" y="182" width="44" height="58" rx="6" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.2" />
            <line x1="80" y1="182" x2="80" y2="240" stroke="#CBD5E1" strokeWidth="1" />
            <line x1="58" y1="211" x2="102" y2="211" stroke="#CBD5E1" strokeWidth="1" />

            {/* Simple desks */}
            <rect x="192" y="290" width="44" height="6" rx="2" fill="#94A3B8" />
            <line x1="200" y1="296" x2="200" y2="336" stroke="#94A3B8" strokeWidth="2.5" />
            <line x1="228" y1="296" x2="228" y2="336" stroke="#94A3B8" strokeWidth="2.5" />

            {/* Overhead Suction Hood connecting classroom straight into gathering duct */}
            <path d="M 88 148 L 118 112 L 246 112 L 246 148 Z" fill="#F1F5F9" stroke="#64748B" strokeWidth="1.5" />
            <text x="166" y="135" fontSize="11" fontWeight="600" fill="#475569" textAnchor="middle">
              흡입 후드
            </text>

            {/* Smoke cloud trapped when fan is OFF */}
            {!gathering && anyGas && (
              <>
                <ellipse
                  cx="146"
                  cy="218"
                  rx="82"
                  ry="48"
                  fill="url(#smokeTrap)"
                  className={`lab-cloud ${pauseClass}`}
                  style={{'--cloud-duration': '2.4s'} as CSSProperties}
                />
                <ellipse
                  cx="148"
                  cy="192"
                  rx="62"
                  ry="30"
                  fill="url(#smokeTrap)"
                  className={`lab-cloud ${pauseClass}`}
                  style={{'--cloud-duration': '2.0s'} as CSSProperties}
                />
              </>
            )}

            {/* Animated flame inside classroom */}
            <g className={`lab-fire ${pauseClass}`}>
              <path
                d="M 118 334 C 110 308, 126 286, 134 268 C 142 284, 154 274, 156 260 C 170 282, 180 308, 170 334 Z"
                fill="url(#flameOuter)"
                opacity={gathering ? 0.65 : 1}
              />
              <path
                d="M 132 334 C 128 318, 138 302, 146 290 C 154 304, 162 318, 156 334 Z"
                fill="#FEF08A"
              />
            </g>

            {/* Trapped particles swirling inside room if fan is OFF */}
            {!gathering && coActive &&
              [
                [92, 200],
                [136, 182],
                [188, 206],
                [112, 232],
                [172, 238],
              ].map(([cx, cy], idx) => (
                <circle
                  key={`trap-co-${idx}`}
                  cx={cx}
                  cy={cy}
                  r="6"
                  fill="#EF4444"
                  opacity="0.88"
                  className={`lab-particle ${pauseClass}`}
                  style={{'--drift-duration': `${1.8 + idx * 0.25}s`} as CSSProperties}
                />
              ))}
            {!gathering && so2Active &&
              [
                [116, 195],
                [162, 190],
                [206, 224],
                [142, 246],
              ].map(([cx, cy], idx) => (
                <circle
                  key={`trap-so2-${idx}`}
                  cx={cx}
                  cy={cy}
                  r="6"
                  fill="#F59E0B"
                  opacity="0.88"
                  className={`lab-particle ${pauseClass}`}
                  style={{'--drift-duration': `${2.1 + idx * 0.22}s`} as CSSProperties}
                />
              ))}

            <text x="146" y="362" fontSize="13.5" fontWeight="700" fill="#0F172A" textAnchor="middle">
              1. 불 난 교실
            </text>
            <text x="146" y="380" fontSize="11" fill="#64748B" textAnchor="middle">
              {gathering ? '연기를 바로 위로 빨아들여요' : '팬이 꺼져 가스가 갇혀 있어요'}
            </text>
          </g>

          {/* STEP 2: Curved Gathering Funnel Duct */}
          <g opacity={focusStep === 0 || focusStep === 2 ? 1 : 0.45} className="transition-opacity duration-200">
            {/* Upper curved funnel duct body */}
            <path
              d="M 246 112 C 340 112, 390 124, 468 124 L 598 124 C 618 124, 628 112, 650 112 L 650 296 L 626 296 C 606 238, 578 198, 535 198 L 468 198 C 390 198, 330 192, 246 148 Z"
              fill="url(#stageDuct)"
              stroke={focusStep === 2 ? '#0D9488' : '#94A3B8'}
              strokeWidth={focusStep === 2 ? 2.5 : 1.5}
              strokeLinejoin="round"
            />
            {/* Splitting vane inside tower inlet sending CO up & SO2 down */}
            <path d="M 556 164 C 588 164, 616 184, 650 194" fill="none" stroke="#94A3B8" strokeWidth="1.5" strokeDasharray="5 4" />

            {/* Moving suction streamlines */}
            {gathering && anyGas && (
              <>
                <use
                  href="#pathCoTop"
                  fill="none"
                  stroke="#EF4444"
                  strokeOpacity="0.28"
                  strokeWidth="2.5"
                  className={`lab-flow-dash ${pauseClass}`}
                  style={{'--flow-duration': `${(0.75 * speedScale).toFixed(2)}s`} as CSSProperties}
                />
                <use
                  href="#pathSo2Low"
                  fill="none"
                  stroke="#F59E0B"
                  strokeOpacity="0.3"
                  strokeWidth="2.5"
                  className={`lab-flow-dash ${pauseClass}`}
                  style={{'--flow-duration': `${(0.85 * speedScale).toFixed(2)}s`} as CSSProperties}
                />
              </>
            )}

            {/* Spinning Suction Fan inside duct */}
            <g transform="translate(308, 152)">
              <circle r="24" fill="#FFFFFF" stroke={gathering ? '#0D9488' : '#94A3B8'} strokeWidth="2.2" />
              <g
                className={gathering && isPlaying ? 'lab-fan-spin' : ''}
                style={{'--fan-duration': fanDur} as CSSProperties}
              >
                <ellipse cx="0" cy="-10" rx="4.5" ry="9" fill={gathering ? '#0D9488' : '#94A3B8'} opacity="0.88" />
                <ellipse cx="0" cy="10" rx="4.5" ry="9" fill={gathering ? '#0D9488' : '#94A3B8'} opacity="0.88" />
                <ellipse cx="-10" cy="0" rx="9" ry="4.5" fill={gathering ? '#14B8A6' : '#CBD5E1'} opacity="0.88" />
                <ellipse cx="10" cy="0" rx="9" ry="4.5" fill={gathering ? '#14B8A6' : '#CBD5E1'} opacity="0.88" />
              </g>
              <circle r="4.5" fill="#0F172A" />
            </g>

            <text x="328" y="362" fontSize="13.5" fontWeight="700" fill="#0F172A" textAnchor="middle">
              2. 한쪽으로 모으기
            </text>
            <text x="328" y="380" fontSize="11" fill="#64748B" textAnchor="middle">
              {gathering ? '흡입 팬이 한 통로로 모아요' : '흡입 팬 멈춤'}
            </text>
          </g>

          {/* STEP 3: Simple glowing sensor gateway */}
          <g opacity={focusStep === 0 || focusStep === 3 ? 1 : 0.45} className="transition-opacity duration-200">
            {/* Sensor housing sitting above duct */}
            <rect
              x="420"
              y="54"
              width="102"
              height="62"
              rx="12"
              fill="#FFFFFF"
              stroke={focusStep === 3 ? '#2563EB' : gathering && anyGas ? '#2563EB' : '#94A3B8'}
              strokeWidth={focusStep === 3 ? 2.6 : 1.6}
            />
            <line x1="471" y1="116" x2="471" y2="128" stroke="#2563EB" strokeWidth="3" />
            {/* Sensor probe glow inside duct */}
            <circle cx="471" cy="134" r="7" fill={gathering && anyGas ? '#2563EB' : '#94A3B8'} />
            {gathering && anyGas && (
              <circle
                cx="471"
                cy="134"
                r="10"
                fill="none"
                stroke="#3B82F6"
                strokeWidth="2.2"
                className={`lab-sensor-ripple ${pauseClass}`}
                style={{'--ripple-duration': `${(1.1 * speedScale).toFixed(2)}s`} as CSSProperties}
              />
            )}
            <text x="471" y="79" fontSize="11" fontWeight="700" fill="#1D4ED8" textAnchor="middle">
              {gathering && anyGas ? '가스 감지됨!' : '감지 대기 중'}
            </text>
            {/* Tiny animated electric meter bar */}
            <rect x="436" y="90" width="70" height="10" rx="5" fill="#E2E8F0" />
            <rect
              x="436"
              y="90"
              width={gathering && anyGas ? (suctionPower === 'strong' ? 62 : 44) : 12}
              height="10"
              rx="5"
              fill={gathering && anyGas ? '#2563EB' : '#94A3B8'}
              className="transition-all duration-300"
            />
            <text x="471" y="362" fontSize="13.5" fontWeight="700" fill="#0F172A" textAnchor="middle">
              3. 센서로 찾기
            </text>
            <text x="471" y="380" fontSize="11" fill="#64748B" textAnchor="middle">
              전기가 커지면 바로 알아요
            </text>
          </g>

          {/* STEP 4: Dual Neutralization & Purification Tower */}
          <g opacity={focusStep === 0 || focusStep === 4 ? 1 : 0.45} className="transition-opacity duration-200">
            <rect
              x="650"
              y="72"
              width="210"
              height="264"
              rx="20"
              fill="url(#stageTower)"
              stroke={focusStep === 4 ? '#0D9488' : '#0F766E'}
              strokeWidth={focusStep === 4 ? 2.6 : 1.8}
            />

            {/* Upper chamber: CO Catalytic Filter */}
            <rect x="668" y="90" width="174" height="96" rx="14" fill="#FFFFFF" stroke="#99F6E4" strokeWidth="1.4" />
            <text x="755" y="110" fontSize="11.5" fontWeight="700" fill="#0F766E" textAnchor="middle">
              CO → CO₂ 촉매 필터
            </text>
            {/* Honeycomb catalyst tiles */}
            {[0, 1, 2, 3, 4].map((col) =>
              [0, 1].map((row) => (
                <rect
                  key={`honey-${col}-${row}`}
                  x={692 + col * 26}
                  y={122 + row * 22}
                  width="20"
                  height="15"
                  rx="4"
                  fill={gathering && coActive ? '#14B8A6' : '#CBD5E1'}
                  fillOpacity={gathering && coActive ? 0.55 : 0.45}
                  stroke={gathering && coActive ? '#0F766E' : '#94A3B8'}
                  strokeWidth="1"
                  className={gathering && coActive ? `lab-catalyst-pulse ${pauseClass}` : ''}
                  style={
                    {
                      '--cat-duration': `${(1.1 * speedScale).toFixed(2)}s`,
                      animationDelay: `${((col + row) * 0.14).toFixed(2)}s`,
                    } as CSSProperties
                  }
                />
              )),
            )}
            <text x="755" y="176" fontSize="10" fill="#475569" textAnchor="middle">
              산소와 만나 안전한 CO₂로!
            </text>

            {/* Lower chamber: SO2 Alkaline Rain Shower */}
            <rect x="668" y="202" width="174" height="118" rx="14" fill="#FFFFFF" stroke="#BFDBFE" strokeWidth="1.4" />
            <text x="755" y="222" fontSize="11.5" fontWeight="700" fill="#1D4ED8" textAnchor="middle">
              SO₂ 중화 샤워 (염기성)
            </text>
            {/* Showerhead bar */}
            <line x1="696" y1="234" x2="814" y2="234" stroke="#2563EB" strokeWidth="3" strokeLinecap="round" />
            {/* Falling neutralizing droplets */}
            {gathering && so2Active &&
              [704, 728, 755, 782, 806].map((dx, i) => (
                <circle
                  key={`rain-${dx}`}
                  cx={dx}
                  cy={240}
                  r="3.2"
                  fill="#38BDF8"
                  className={`lab-rain-drop ${pauseClass}`}
                  style={
                    {
                      '--rain-duration': `${(1.0 * speedScale).toFixed(2)}s`,
                      animationDelay: `${-(i * 0.2).toFixed(2)}s`,
                    } as CSSProperties
                  }
                />
              ))}
            {/* Calm water pool at bottom */}
            <rect x="670" y="294" width="170" height="24" rx="10" fill="#DBEAFE" />
            <text x="755" y="310" fontSize="10" fontWeight="600" fill="#1E40AF" textAnchor="middle">
              산성 가스를 중화해 씻어내요
            </text>

            <text x="755" y="362" fontSize="13.5" fontWeight="700" fill="#0F172A" textAnchor="middle">
              4. 중화 · 정화하기
            </text>
            <text x="755" y="380" fontSize="11" fill="#64748B" textAnchor="middle">
              두 가지 방법으로 깨끗이 없애요
            </text>
          </g>

          {/* Animated gathered gas particles flowing along the curved duct! */}
          {gathering && isPlaying && coActive &&
            [0, 1, 2, 3, 4].map((idx) => (
              <g key={`co-flow-${idx}`}>
                <circle r="6" fill="#EF4444" stroke="#FFFFFF" strokeWidth="1.2">
                  <animateMotion
                    dur={`${(2.7 * speedScale).toFixed(2)}s`}
                    begin={`${-(idx * 0.54 * speedScale).toFixed(2)}s`}
                    repeatCount="indefinite"
                  >
                    <mpath href={idx % 2 === 0 ? '#pathCoTop' : '#pathCoMid'} />
                  </animateMotion>
                </circle>
              </g>
            ))}

          {gathering && isPlaying && so2Active &&
            [0, 1, 2, 3, 4].map((idx) => (
              <g key={`so2-flow-${idx}`}>
                <circle r="6" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="1.2">
                  <animateMotion
                    dur={`${(3.0 * speedScale).toFixed(2)}s`}
                    begin={`${-(idx * 0.6 * speedScale).toFixed(2)}s`}
                    repeatCount="indefinite"
                  >
                    <mpath href={idx % 2 === 0 ? '#pathSo2Low' : '#pathSo2Deep'} />
                  </animateMotion>
                </circle>
              </g>
            ))}

          {/* Exit Vent: Serene Clean Air Stream */}
          <g opacity={focusStep === 0 || focusStep === 4 ? 1 : 0.45} className="transition-opacity duration-200">
            <rect x="860" y="160" width="22" height="82" rx="6" fill="#0D9488" />
            {gathering && (
              <rect x="882" y="138" width="100" height="126" rx="24" fill="url(#stageCleanZone)" />
            )}
            {gathering &&
              [174, 192, 210, 228].map((y, idx) => (
                <g
                  key={`exit-${y}`}
                  className={`lab-clean-exit ${pauseClass}`}
                  style={
                    {
                      '--exit-duration': `${(1.8 * speedScale).toFixed(2)}s`,
                      animationDelay: `${-(idx * 0.42).toFixed(2)}s`,
                    } as CSSProperties
                  }
                >
                  <circle cx="892" cy={y} r="6.5" fill={idx % 2 === 0 ? '#2DD4BF' : '#38BDF8'} opacity="0.9" />
                  <circle cx="890" cy={y - 2} r="1.8" fill="#FFFFFF" opacity="0.9" />
                </g>
              ))}

            <text x="928" y="148" fontSize="13" fontWeight="700" fill="#0F766E" textAnchor="middle">
              {gathering ? '맑은 공기!' : '배출 대기'}
            </text>
            <text
              x="928"
              y="286"
              fontSize="26"
              fontWeight="800"
              fill={gathering ? '#0D9488' : '#94A3B8'}
              textAnchor="middle"
              fontFamily="IBM Plex Mono, monospace"
            >
              {cleanPct}%
            </text>
            <text x="928" y="304" fontSize="10.5" fill="#64748B" textAnchor="middle">
              정화 정도
            </text>
          </g>

          {/* Super clear legend right at top-right */}
          <g transform="translate(650, 24)">
            <circle cx="0" cy="0" r="5" fill="#EF4444" />
            <text x="10" y="4" fontSize="11" fill="#334155">CO (일산화탄소)</text>
            <circle cx="108" cy="0" r="5" fill="#F59E0B" />
            <text x="118" y="4" fontSize="11" fill="#334155">SO₂ (이산화황)</text>
            <circle cx="212" cy="0" r="5" fill="#0EA5E9" />
            <text x="222" y="4" fontSize="11" fill="#334155">맑은 공기</text>
          </g>
        </svg>

        {/* Bottom Guided Strip — Click any step to spotlight & read in 1 sentence! */}
        <div className="mt-3 pt-4 border-t border-[#EEF2F6] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 max-w-xl">
            <div className="text-sm font-bold text-[#0F172A]">{activeInfo.title}</div>
            <p className="text-xs sm:text-[13px] text-[#475569] leading-relaxed">
              {activeInfo.summary} {activeInfo.detail}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            {/* Gas toggles */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F1F5F9]">
              <button
                type="button"
                onClick={() => onUpdateCoEnabled(!coEnabled)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-1.5 ${
                  coEnabled ? 'bg-white text-[#DC2626] shadow-xs' : 'text-[#64748B]'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-[#EF4444]" />
                CO {coEnabled ? '켜짐' : '꺼짐'}
              </button>
              <button
                type="button"
                onClick={() => onUpdateSo2Enabled(!so2Enabled)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-1.5 ${
                  so2Enabled ? 'bg-white text-[#B45309] shadow-xs' : 'text-[#64748B]'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-[#F59E0B]" />
                SO₂ {so2Enabled ? '켜짐' : '꺼짐'}
              </button>
            </div>

            {/* Step focus selector */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F1F5F9]">
              {(
                [
                  {id: 0, label: '전체', icon: Wind},
                  {id: 1, label: '1. 불남', icon: Sparkles},
                  {id: 2, label: '2. 모으기', icon: Wind},
                  {id: 3, label: '3. 센서', icon: Sparkles},
                  {id: 4, label: '4. 중화', icon: Droplets},
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setFocusStep(s.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
                    focusStep === s.id
                      ? 'bg-[#0F172A] text-white font-semibold'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
