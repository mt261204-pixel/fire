import {Download, MapPin, Printer, ShieldAlert} from 'lucide-react';
import {ROOMS, ROOM_MAP} from '../data/schoolLayout';
import {VENTILATION_COEFF} from '../simulation/engine';
import type {AiAnalysisResult, SensorConfig, SimulationParams, TimeSnapshot} from '../types/lab';
import {EmergencyPhoneAlert} from './EmergencyPhoneAlert';

interface ExperimentReportViewProps {
  params: SimulationParams;
  sensors: SensorConfig[];
  snapshots: TimeSnapshot[];
  currentTime: number;
  aiAnalysis: AiAnalysisResult | null;
  aiAnalyzedAtSec: number | null;
}

const RECOMMENDED_SITES = [
  {
    name: '여수국가산업단지',
    region: '전남 여수시',
    reason: '국내 최대 석유화학 단지로 가연성·독성가스 취급이 가장 많아 선제 감지와 정화가 필수예요.',
  },
  {
    name: '광양·율촌산업단지',
    region: '전남 광양·순천',
    reason: '철강·이차전지 소재 공장이 밀집해 있어 정전·화재 시 유독가스 확산을 막아야 해요.',
  },
  {
    name: '대불국가산업단지',
    region: '전남 영암군',
    reason: '조선·도료·표면처리 작업이 많아 화재 및 질식·가스 누출 사고 예방 효과가 커요.',
  },
  {
    name: '하남·평동산업단지',
    region: '광주 광산구',
    reason: '광주 유해화학물질 사업장의 61.2%가 모여 있고 수완지구 등 아파트 단지와 가까워요.',
  },
  {
    name: '첨단과학산업단지',
    region: '광주 북구·광산구',
    reason: '연구시설·공장과 학교·주거지가 함께 있어 빠른 재난문자 알림이 매우 중요해요.',
  },
  {
    name: '지역 학교·체육관 모델',
    region: '목포·문태중학교 등',
    reason: '학교 실험실 화재와 인근 산단 가스 유입에 동시에 대비하는 대피 거점으로 좋아요.',
  },
];

export function ExperimentReportView({
  params,
  sensors,
  snapshots,
  currentTime,
  aiAnalysis,
  aiAnalyzedAtSec,
}: ExperimentReportViewProps) {
  const fireRoom = ROOM_MAP[params.fireRoomId];
  const curSnap = snapshots[Math.min(snapshots.length - 1, Math.max(0, currentTime))];

  const coPeakBase = Math.max(0.01, ...snapshots.map((s) => s.baselineCo[params.fireRoomId] ?? 0));
  const coPeakTreat = Math.max(0, ...snapshots.map((s) => s.co[params.fireRoomId] ?? 0));
  const coRedPct = Math.max(0, ((coPeakBase - coPeakTreat) / coPeakBase) * 100);

  const so2PeakBase = Math.max(0.01, ...snapshots.map((s) => s.baselineSo2[params.fireRoomId] ?? 0));
  const so2PeakTreat = Math.max(0, ...snapshots.map((s) => s.so2[params.fireRoomId] ?? 0));
  const so2RedPct = Math.max(0, ((so2PeakBase - so2PeakTreat) / so2PeakBase) * 100);

  const curCo = curSnap?.co[params.fireRoomId] ?? 0;
  const curSo2 = curSnap?.so2[params.fireRoomId] ?? 0;
  const isDanger = curCo >= params.coDangerThreshold || curSo2 >= params.so2DangerThreshold;
  const airStatus = isDanger
    ? {label: '위험', color: '#DC2626', bg: '#FEE2E2'}
    : curCo >= params.coWarnThreshold || curSo2 >= params.so2WarnThreshold
      ? {label: '주의', color: '#D97706', bg: '#FEF3C7'}
      : {label: '안전', color: '#0F766E', bg: '#CCFBF1'};

  const topRooms = ROOMS.map((r) => {
    const peakCo = Math.max(...snapshots.map((s) => s.co[r.id] ?? 0));
    const peakSo2 = Math.max(...snapshots.map((s) => s.so2[r.id] ?? 0));
    const hasSensor = sensors.some((s) => s.roomId === r.id && s.enabled);
    return {room: r, peakCo, peakSo2, hasSensor};
  })
    .filter((row) => row.peakCo >= 1 || row.peakSo2 >= 0.05 || row.room.id === params.fireRoomId)
    .sort((a, b) => b.peakCo - a.peakCo)
    .slice(0, 5);

  const handleDownloadCsv = () => {
    const headers = [
      'time_s',
      'fire_room_co_ppm',
      'fire_room_co_no_purify_ppm',
      'fire_room_so2_ppm',
      'fire_room_so2_no_purify_ppm',
      'absorbent_remaining_pct',
      'absorbent_ph',
    ];
    const rows = snapshots.map((s) =>
      [
        s.t,
        (s.co[params.fireRoomId] ?? 0).toFixed(2),
        (s.baselineCo[params.fireRoomId] ?? 0).toFixed(2),
        (s.so2[params.fireRoomId] ?? 0).toFixed(3),
        (s.baselineSo2[params.fireRoomId] ?? 0).toFixed(3),
        s.absorbentRemainingPct.toFixed(1),
        s.absorbentPh.toFixed(2),
      ].join(','),
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `school_safety_lab_${params.fireRoomId}_${params.durationSec}s.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      {/* Main 1-Page Visual Report */}
      <div className="rounded-3xl border border-[#DCE4EE] bg-white p-6 sm:p-8 space-y-8 shadow-[0_14px_40px_-30px_rgba(15,23,42,0.22)]">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E6ECF3] pb-5">
          <div>
            <div className="text-xs font-medium text-[#64748B] mb-1">
              한눈에 보는 실험 보고서 <span aria-hidden="true">·</span> 문태중학교 모델 <span aria-hidden="true">·</span> 김동하 · 장서원 · 기정한 · 김하율
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#0F172A] tracking-tight">
              {fireRoom ? `${fireRoom.floor}층 ${fireRoom.name}` : params.fireRoomId} 화재 정화 결과
            </h2>
            <p className="text-xs text-[#64748B] mt-1">
              환기: {VENTILATION_COEFF[params.ventilation].label} <span aria-hidden="true">·</span> 정화 시작: {params.treatmentStartSec}초 <span aria-hidden="true">·</span> 조회 시점: {currentTime}초
            </p>
          </div>

          <div className="flex items-center gap-2 no-print">
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="px-3.5 py-2 rounded-xl text-xs font-medium border border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F8FAFC] flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              표 저장 (CSV)
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#0F172A] text-white hover:bg-[#1E293B] flex items-center gap-1.5 whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              인쇄하기
            </button>
          </div>
        </div>

        {/* 3 Big Clean Numbers */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-[#F0FDFA] p-5">
            <div className="text-xs font-medium text-[#0F766E]">CO 줄어든 정도</div>
            <div className="mt-1 font-mono tabular-nums text-3xl font-extrabold text-[#0F766E]">
              -{coRedPct.toFixed(0)}%
            </div>
            <div className="text-[11.5px] text-[#115E59] mt-1">정화 안 했을 때보다 줄었어요</div>
          </div>
          <div className="rounded-2xl bg-[#EFF6FF] p-5">
            <div className="text-xs font-medium text-[#1D4ED8]">SO₂ 줄어든 정도</div>
            <div className="mt-1 font-mono tabular-nums text-3xl font-extrabold text-[#1D4ED8]">
              -{so2RedPct.toFixed(0)}%
            </div>
            <div className="text-[11.5px] text-[#1E40AF] mt-1">염기성 액체로 중화했어요</div>
          </div>
          <div className="rounded-2xl p-5" style={{backgroundColor: airStatus.bg}}>
            <div className="text-xs font-medium" style={{color: airStatus.color}}>
              지금 교실 공기 ({currentTime}초)
            </div>
            <div className="mt-1 text-3xl font-extrabold" style={{color: airStatus.color}}>
              {airStatus.label}
            </div>
            <div className="text-[11.5px] text-[#334155] mt-1 font-mono tabular-nums">
              CO {curCo.toFixed(1)} · SO₂ {curSo2.toFixed(2)} ppm
            </div>
          </div>
        </div>

        {/* Visual Before vs After Bars */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2.5">
            <div className="text-sm font-bold text-[#0F172A]">CO 가장 높았던 값 비교</div>
            <div className="space-y-2 text-xs">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-[#475569]">정화 안 함</span>
                  <span className="font-mono tabular-nums font-semibold text-[#DC2626]">{coPeakBase.toFixed(1)} ppm</span>
                </div>
                <div className="h-3 rounded-full bg-[#F1F5F9] overflow-hidden">
                  <div className="h-full rounded-full bg-[#EF4444]" style={{width: '100%'}} />
                </div>
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-[#475569]">정화 함</span>
                  <span className="font-mono tabular-nums font-semibold text-[#0F766E]">{coPeakTreat.toFixed(1)} ppm</span>
                </div>
                <div className="h-3 rounded-full bg-[#F1F5F9] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#0D9488] transition-all duration-300"
                    style={{width: `${Math.min(100, (coPeakTreat / Math.max(0.1, coPeakBase)) * 100)}%`}}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="text-sm font-bold text-[#0F172A]">SO₂ 가장 높았던 값 비교</div>
            <div className="space-y-2 text-xs">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-[#475569]">정화 안 함</span>
                  <span className="font-mono tabular-nums font-semibold text-[#B45309]">{so2PeakBase.toFixed(2)} ppm</span>
                </div>
                <div className="h-3 rounded-full bg-[#F1F5F9] overflow-hidden">
                  <div className="h-full rounded-full bg-[#F59E0B]" style={{width: '100%'}} />
                </div>
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-[#475569]">정화 함</span>
                  <span className="font-mono tabular-nums font-semibold text-[#1D4ED8]">{so2PeakTreat.toFixed(2)} ppm</span>
                </div>
                <div className="h-3 rounded-full bg-[#F1F5F9] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#2563EB] transition-all duration-300"
                    style={{width: `${Math.min(100, (so2PeakTreat / Math.max(0.01, so2PeakBase)) * 100)}%`}}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Compact Top-5 Rooms Summary */}
        <div>
          <h3 className="text-sm font-bold text-[#0F172A] mb-3">가스가 가장 많이 퍼진 방 TOP 5</h3>
          <div className="divide-y divide-[#EEF2F6] border-t border-b border-[#E6ECF3] text-xs sm:text-[13px]">
            {topRooms.map((row) => (
              <div key={row.room.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="font-medium text-[#0F172A]">
                  {row.room.floor}층 {row.room.name}
                  {row.room.id === params.fireRoomId && (
                    <span className="ml-2 text-xs text-[#DC2626] font-semibold">불 난 방</span>
                  )}
                </div>
                <div className="flex items-center gap-4 font-mono tabular-nums text-xs">
                  <span className="text-[#DC2626]">CO {row.peakCo.toFixed(1)} ppm</span>
                  <span className="text-[#B45309]">SO₂ {row.peakSo2.toFixed(2)} ppm</span>
                  <span className={`font-sans text-xs ${row.hasSensor ? 'text-[#0F766E]' : 'text-[#94A3B8]'}`}>
                    {row.hasSensor ? '센서 있음' : '센서 없음'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* AI Explanation Summary if present */}
        {aiAnalysis ? (
          <div className="rounded-2xl bg-[#F8FAFD] border border-[#E6ECF3] p-5 space-y-2 text-xs sm:text-[13px] text-[#334155] leading-relaxed">
            <div className="text-sm font-bold text-[#0F172A]">
              AI 쉬운 해설 {aiAnalyzedAtSec !== null ? `(${aiAnalyzedAtSec}초 기준)` : ''}
            </div>
            <p>{aiAnalysis.overallAssessment}</p>
            <p>{aiAnalysis.treatmentAnalysis}</p>
          </div>
        ) : (
          <p className="text-xs text-[#64748B]">
            오른쪽 위 <strong>AI 해설</strong> 버튼을 누르면 지금 실험 결과를 쉬운 말로 정리해 여기에 담아 드립니다.
          </p>
        )}
      </div>

      {/* Regional Deployment Feasibility & Live Emergency Phone Showcase */}
      <section className="rounded-3xl border border-[#DCE4EE] bg-white p-6 sm:p-8 shadow-[0_18px_50px_-30px_rgba(15,23,42,0.22)]">
        <div className="grid grid-cols-1 xl:grid-cols-[1.25fr_auto] gap-8 items-center">
          <div className="space-y-6">
            <div>
              <div className="text-xs font-medium text-[#0D9488] mb-1">
                왜 이 기술이 꼭 필요할까요? · 현장 적용 제안
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-[#0F172A] tracking-tight [text-wrap:balance]">
                전남·광주통합특별시 설치 추천 장소와 대피소 현황
              </h2>
              <p className="text-xs sm:text-sm text-[#475569] mt-2 leading-relaxed">
                유독가스는 냄새와 색이 없어 늦게 알면 피해가 커져요. 공장·학교에 이 시스템을 설치하면{' '}
                <strong className="text-[#0F172A]">감지 → 한쪽으로 모아 정화 → 핸드폰 경보 문자 발송</strong>까지 한 번에 이어집니다.
              </p>
            </div>

            {/* Real Grounded Regional Facts */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="rounded-2xl bg-[#F8FAFD] border border-[#E6ECF3] p-4">
                <div className="text-[11px] font-medium text-[#64748B]">광주 유해화학물질 사업장</div>
                <div className="mt-1 font-mono tabular-nums text-2xl font-extrabold text-[#0F172A]">
                  214곳
                </div>
                <div className="text-[11px] text-[#475569] mt-1">
                  광산구 131곳(61.2%) 집중 · 지정 대피장소 61곳
                </div>
              </div>
              <div className="rounded-2xl bg-[#F8FAFD] border border-[#E6ECF3] p-4">
                <div className="text-[11px] font-medium text-[#64748B]">전남 대피장소 수용 비율</div>
                <div className="mt-1 font-mono tabular-nums text-2xl font-extrabold text-[#0D9488]">
                  약 11.7%
                </div>
                <div className="text-[11px] text-[#475569] mt-1">
                  전국 1,500여 곳 중 인구 대비 상위권
                </div>
              </div>
              <div className="rounded-2xl bg-[#FEF2F2] border border-[#FECACA] p-4">
                <div className="text-[11px] font-medium text-[#B91C1C] flex items-center gap-1">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  현장의 아쉬운 점
                </div>
                <div className="mt-1 text-base font-extrabold text-[#991B1B] leading-snug">
                  전용 정화 대피소<br />공식 설치율 미공표
                </div>
                <div className="text-[11px] text-[#7F1D1D] mt-1">
                  대부분 학교·체육관 겸용 지정
                </div>
              </div>
            </div>

            {/* 6 Recommended Installation Sites */}
            <div>
              <h3 className="text-sm font-bold text-[#0F172A] mb-3 flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#2563EB]" />
                우선 설치하기 좋은 전남·광주통합특별시 주요 장소
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {RECOMMENDED_SITES.map((site) => (
                  <div
                    key={site.name}
                    className="rounded-2xl border border-[#E6ECF3] bg-[#FBFCFE] p-3.5 hover:border-[#93C5FD] transition-colors"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-bold text-[#0F172A]">{site.name}</span>
                      <span className="text-[11px] text-[#2563EB] font-medium whitespace-nowrap">
                        {site.region}
                      </span>
                    </div>
                    <p className="text-[11.5px] text-[#475569] mt-1 leading-relaxed">
                      {site.reason}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <p className="text-[11px] text-[#64748B] leading-relaxed">
              자료 안내: 광주권역 화학물질 안전관리 보고서(영업허가 사업장 214곳·대피장소 61곳), 환경부·화학물질안전원 공개 통계(전국 1,500여 곳, 전남 수용 비율 약 11.7%)를 참고했습니다. 공장 내부 유독가스 전용 정화·밀폐 대피소의 단일 전국 설치율(%) 공식 통계는 별도로 집계되지 않아 임의 수치를 만들지 않고 현황 그대로 표시했습니다.
            </p>
          </div>

          {/* Live Smartphone Emergency Alert + Siren Preview */}
          <div className="flex flex-col items-center gap-3 shrink-0 mx-auto">
            <div className="text-center">
              <div className="text-xs font-bold text-[#B91C1C]">실제 경보 화면 미리보기</div>
              <div className="text-[11px] text-[#64748B]">아래 버튼을 눌러 사이렌 소리를 들어보세요</div>
            </div>
            <EmergencyPhoneAlert
              locationLabel={fireRoom ? `${fireRoom.floor}층 ${fireRoom.name}` : '학교·인근 산단'}
              shelterLabel="운동장 · 가까운 지정 화학사고 대피소"
              coPpm={Math.max(curCo, 42)}
              so2Ppm={Math.max(curSo2, 2.4)}
              isDanger={true}
            />
          </div>
        </div>
      </section>

      <footer className="text-[11px] text-[#94A3B8] text-center leading-relaxed">
        안내: 실험 수치와 재난문자 화면은 과학 원리와 안전 대응을 쉽게 이해하기 위한 교육용 시뮬레이션입니다.
      </footer>
    </div>
  );
}
