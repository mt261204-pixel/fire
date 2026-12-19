import {HelpCircle, X} from 'lucide-react';

interface QuickStartModalProps {
  open: boolean;
  onClose: () => void;
}

export function QuickStartModal({open, onClose}: QuickStartModalProps) {
  if (!open) return null;

  const steps = [
    {
      num: '1',
      title: '불 난 방을 고르세요',
      desc: '왼쪽 목록에서 화재 위치를 고르거나, 평면도 위에서 ‘불 지정’을 누른 뒤 원하는 방을 클릭하세요.',
      color: 'bg-[#FEF2F2] text-[#DC2626] border-[#FCA5A5]',
    },
    {
      num: '2',
      title: '시작 버튼을 눌러 보세요',
      desc: '상단의 파란색 ‘시작’ 버튼을 누르면 유독가스(CO, SO₂)가 복도와 계단을 따라 번지는 모습이 색과 연기로 보입니다.',
      color: 'bg-[#EFF6FF] text-[#2563EB] border-[#93C5FD]',
    },
    {
      num: '3',
      title: '불을 끄고 정화되는 과정을 보세요',
      desc: '정화 시간이 되면 불이 서서히 꺼지면서 청록색 정화 팬과 창문 환풍기가 작동해 위험(빨강)에서 안전(파랑)으로 돌아갑니다.',
      color: 'bg-[#F0FDFA] text-[#0D9488] border-[#5EEAD4]',
    },
    {
      num: '4',
      title: '‘원리 · 보고서’에서 한눈에 보기',
      desc: '유독가스를 한쪽으로 모아 맑은 공기로 바꾸는 애니메이션과 1분 센서 체험, 쉬운 결과 보고서를 한 번에 볼 수 있어요.',
      color: 'bg-[#FFFBEB] text-[#D97706] border-[#FCD34D]',
    },
  ];

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-title"
    >
      <div className="w-full max-w-lg bg-white rounded-3xl border border-[#DCE4EE] shadow-xl overflow-hidden lab-view-enter">
        <div className="px-6 py-4 bg-[#F8FAFD] border-b border-[#E6ECF3] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <HelpCircle className="w-5 h-5 text-[#0D9488]" />
            <div>
              <h2 id="guide-title" className="text-base font-bold text-[#0F172A]">
                시뮬레이터 사용법
              </h2>
              <p className="text-xs text-[#64748B]">
                4단계만 따라하면 누구나 쉽게 실험할 수 있어요.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="사용법 닫기"
            onClick={onClose}
            className="p-1 rounded-md text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          {steps.map((s) => (
            <div key={s.num} className="flex items-start gap-3">
              <div
                className={`w-7 h-7 rounded-full border font-mono font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 ${s.color}`}
              >
                {s.num}
              </div>
              <div>
                <div className="text-sm font-semibold text-[#0F172A]">{s.title}</div>
                <p className="text-xs text-[#475569] mt-0.5 leading-relaxed">{s.desc}</p>
              </div>
            </div>
          ))}

          <div className="mt-2 bg-[#EFF6FF]/70 border border-[#BFDBFE] rounded-lg px-3 py-2 text-[11px] text-[#1E3A8A] leading-relaxed">
            <strong>쉬운 단위 설명:</strong>{' '}
            <strong>ppm</strong> = 공기 100만 개 중 가스 개수 · <strong>μA</strong> = 아주 작은 전류 · <strong>pH</strong> = 산성(7 미만)·중성(7)·염기성(7 초과)
          </div>

          <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2 text-[11px] text-[#475569] leading-relaxed">
            이 시뮬레이터는 과학 원리를 쉽게 이해하기 위한 <strong>가상 실험 모델</strong>입니다. 언제든 오른쪽 위 <strong>사용법</strong> 버튼으로 다시 볼 수 있습니다.
          </div>
        </div>

        <div className="px-5 py-3 bg-[#F8FAFC] border-t border-[#E2E8F0] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#2563EB] text-white hover:bg-[#1D4ED8]"
          >
            실험 시작하기
          </button>
        </div>
      </div>
    </div>
  );
}
