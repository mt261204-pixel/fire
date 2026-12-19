import {Loader2} from 'lucide-react';
import type {AiAnalysisResult} from '../types/lab';

interface AiAnalysisPanelProps {
  analysis: AiAnalysisResult | null;
  analyzedAtSec: number | null;
  currentTime: number;
  loading: boolean;
  error: string | null;
  onRunAnalysis: () => void;
  blindSpotNames: string[];
  anomalySensorLabels: string[];
}

export function AiAnalysisPanel({
  analysis,
  analyzedAtSec,
  currentTime,
  loading,
  error,
  onRunAnalysis,
  blindSpotNames,
  anomalySensorLabels,
}: AiAnalysisPanelProps) {
  const isStale = analysis !== null && analyzedAtSec !== null && analyzedAtSec !== currentTime;

  return (
    <section className="border border-[#CBD5E1] rounded-xl bg-white overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] px-4 py-2.5 bg-[#F8FAFC]">
        <div>
          <h3 className="text-xs font-bold text-[#0F172A]">
            AI 실험 결과 정리 (고1 눈높이 해설)
          </h3>
          <p className="text-[11px] text-[#64748B]">
            숫자 계산은 시뮬레이터가 하고, AI는 그 결과를 쉽게 풀이해 줍니다.
          </p>
        </div>

        <button
          type="button"
          onClick={onRunAnalysis}
          disabled={loading}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#2563EB] text-white hover:bg-[#1D4ED8] disabled:opacity-50 whitespace-nowrap flex items-center gap-1.5"
        >
          {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          {loading ? '정리 중...' : `${currentTime}초 결과 분석`}
        </button>
      </div>

      <div className="p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-[#E2E8F0] pb-2 text-[11px] text-[#475569]">
          <span className="font-semibold text-[#0F172A]">자동 확인:</span>
          <span>
            센서 없는 위험 구역:{' '}
            <strong className={blindSpotNames.length > 0 ? 'text-[#D97706]' : 'text-[#0D9488]'}>
              {blindSpotNames.length > 0 ? `${blindSpotNames.length}곳` : '없음'}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            오차 의심 센서:{' '}
            <strong className={anomalySensorLabels.length > 0 ? 'text-[#7C3AED]' : 'text-[#0D9488]'}>
              {anomalySensorLabels.length > 0 ? anomalySensorLabels.join(', ') : '없음'}
            </strong>
          </span>
        </div>

        {error && (
          <div className="border border-[#FCA5A5] rounded-lg bg-[#FEF2F2] p-3 text-[#991B1B] leading-relaxed" role="alert">
            {error}
          </div>
        )}

        {!analysis && !loading && !error && (
          <div className="border border-dashed border-[#CBD5E1] rounded-lg bg-[#F8FAFC] p-4 text-[#475569] leading-relaxed">
            시뮬레이션을 실행한 뒤 <strong className="text-[#0F172A]">‘결과 분석’</strong> 버튼을 누르면,
            지금까지 측정된 CO·SO₂ 농도와 센서 전류, 정화 효과를 고1 과학 수준으로 쉽게 정리해 드립니다.
          </div>
        )}

        {analysis && (
          <div className="space-y-3">
            {isStale && (
              <div className="text-[11px] rounded-md text-[#92400E] bg-[#FEF3C7]/70 border border-[#FCD34D] px-2.5 py-1.5">
                이 분석은 {analyzedAtSec}초 시점 기준입니다. 현재({currentTime}초) 기준으로 다시 눌러 볼 수 있어요.
              </div>
            )}

            <div className="leading-relaxed text-[#0F172A] bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg p-3">
              <div className="text-[11px] font-bold text-[#1D4ED8] mb-1">한눈에 요약</div>
              {analysis.overallAssessment}
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              <div className="border border-[#E2E8F0] rounded-lg p-3 leading-relaxed">
                <div className="text-[11px] font-bold text-[#DC2626] mb-0.5">일산화탄소(CO) 변화</div>
                <p className="text-[#334155]">{analysis.coTrend}</p>
              </div>
              <div className="border border-[#E2E8F0] rounded-lg p-3 leading-relaxed">
                <div className="text-[11px] font-bold text-[#D97706] mb-0.5">이산화황(SO₂) 변화</div>
                <p className="text-[#334155]">{analysis.so2Trend}</p>
              </div>
              <div className="border border-[#E2E8F0] rounded-lg p-3 leading-relaxed">
                <div className="text-[11px] font-bold text-[#0F172A] mb-0.5">위험한 곳과 센서 사각지대</div>
                <p className="text-[#334155]">{analysis.criticalZonesAndBlindSpots}</p>
              </div>
              <div className="border border-[#E2E8F0] rounded-lg p-3 leading-relaxed">
                <div className="text-[11px] font-bold text-[#2563EB] mb-0.5">센서는 정상 작동했나요?</div>
                <p className="text-[#334155]">{analysis.sensorIntegrity}</p>
              </div>
              <div className="border border-[#E2E8F0] rounded-lg p-3 leading-relaxed">
                <div className="text-[11px] font-bold text-[#0D9488] mb-0.5">정화 장치 효과</div>
                <p className="text-[#334155]">{analysis.treatmentAnalysis}</p>
              </div>
            </div>

            <div className="border border-[#E2E8F0] rounded-lg p-3">
              <div className="text-[11px] font-bold text-[#0F172A] mb-1">판단 근거 (측정 숫자)</div>
              <ul className="list-disc pl-4 space-y-1 text-[#334155] leading-snug">
                {analysis.evidences.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="border border-[#E2E8F0] rounded-lg p-3">
              <div className="text-[11px] font-bold text-[#0F172A] mb-1">다음에 해볼 실험 제안</div>
              <ul className="list-disc pl-4 space-y-1 text-[#334155] leading-snug">
                {analysis.recommendedActions.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>

            <p className="text-[11px] text-[#64748B] border-t border-[#E2E8F0] pt-2">
              안내: {analysis.modelLimitationNote}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
