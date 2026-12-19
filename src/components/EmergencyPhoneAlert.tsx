import {useEffect, useRef, useState} from 'react';
import {AlertTriangle, Bell, BellOff, MapPin, ShieldAlert, Volume2, VolumeX, X} from 'lucide-react';

interface EmergencyPhoneAlertProps {
  /** If true, renders as a centered modal overlay; otherwise embeds inline */
  modal?: boolean;
  open?: boolean;
  onClose?: () => void;
  locationLabel: string;
  shelterLabel?: string;
  coPpm: number;
  so2Ppm: number;
  isDanger: boolean;
  /** Optional: auto-start siren when user explicitly opens the test modal */
  autoStartSiren?: boolean;
}

/**
 * Realistic Korean Emergency Alert (위급재난문자) smartphone preview
 * with synthesized Web Audio API siren sound controlled explicitly by the user.
 */
export function EmergencyPhoneAlert({
  modal = false,
  open = true,
  onClose,
  locationLabel,
  shelterLabel = '운동장 · 미봉홀 방향 (바람 반대쪽)',
  coPpm,
  so2Ppm,
  isDanger,
  autoStartSiren = false,
}: EmergencyPhoneAlertProps) {
  const [sirenOn, setSirenOn] = useState<boolean>(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);

  const stopSiren = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setSirenOn(false);
  };

  const playSirenPulse = (ctx: AudioContext) => {
    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    // Classic dual-tone emergency cell broadcast alert chord (subtle comfortable volume)
    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(853, now);
    osc2.frequency.setValueAtTime(960, now);

    // Gentle alternating rise/drop for unmistakable siren feel
    osc1.frequency.linearRampToValueAtTime(1040, now + 0.35);
    osc1.frequency.linearRampToValueAtTime(853, now + 0.7);
    osc2.frequency.linearRampToValueAtTime(1160, now + 0.35);
    osc2.frequency.linearRampToValueAtTime(960, now + 0.7);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.04);
    gain.gain.setValueAtTime(0.08, now + 0.62);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.76);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.78);
    osc2.stop(now + 0.78);
  };

  const startSiren = () => {
    try {
      stopSiren();
      const AudioCtx = window.AudioContext || (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      setSirenOn(true);
      playSirenPulse(ctx);
      timerRef.current = window.setInterval(() => {
        if (audioCtxRef.current && audioCtxRef.current.state === 'running') {
          playSirenPulse(audioCtxRef.current);
        }
      }, 950);
    } catch {
      setSirenOn(false);
    }
  };

  useEffect(() => {
    if (modal && open && autoStartSiren) {
      startSiren();
    }
    if (!open) {
      stopSiren();
    }
    return () => {
      stopSiren();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modal, open]);

  if (modal && !open) return null;

  const now = new Date();
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const dateStr = `${now.getMonth() + 1}월 ${now.getDate()}일 금요일`;

  const phoneBody = (
    <div
      className={`relative w-[292px] sm:w-[308px] rounded-[42px] bg-[#0F172A] p-[11px] shadow-[0_28px_70px_-20px_rgba(15,23,42,0.55)] border border-[#334155] select-none ${
        sirenOn ? 'lab-phone-shake' : ''
      }`}
    >
      {/* Dynamic Island Notch */}
      <div className="absolute top-[19px] left-1/2 -translate-x-1/2 w-24 h-6 rounded-full bg-black z-20 flex items-center justify-end pr-2">
        <span className={`w-2 h-2 rounded-full ${sirenOn ? 'bg-[#EF4444]' : 'bg-[#1E293B]'}`} />
      </div>

      {/* Screen */}
      <div className="relative rounded-[32px] overflow-hidden bg-gradient-to-b from-[#1E293B] via-[#271C24] to-[#0F172A] text-white min-h-[500px] flex flex-col justify-between p-4 pt-9">
        {/* Soft crimson alert glow inside screen */}
        <div
          className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${
            sirenOn || isDanger ? 'opacity-100' : 'opacity-50'
          }`}
          style={{
            background:
              'radial-gradient(circle at 50% 28%, rgba(239,68,68,0.34), rgba(239,68,68,0.06) 55%, transparent 75%)',
          }}
        />

        {/* Status bar & clock */}
        <div className="relative z-10">
          <div className="flex items-center justify-between text-[10px] font-semibold text-white/85 px-1">
            <span>{timeStr}</span>
            <span>5G · 92%</span>
          </div>

          <div className="mt-5 text-center">
            <div className="text-[11px] text-white/75">{dateStr}</div>
            <div className="text-4xl font-bold tracking-tight font-mono tabular-nums mt-0.5">
              {timeStr}
            </div>
          </div>

          {/* Emergency Cell Broadcast Alert Card */}
          <div
            className={`mt-5 rounded-2xl bg-white/95 text-[#0F172A] p-3.5 shadow-xl border-2 transition-colors ${
              sirenOn ? 'border-[#EF4444]' : 'border-[#FCA5A5]'
            }`}
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#FEE2E2]">
              <div className="flex items-center gap-1.5">
                <span className="w-6 h-6 rounded-lg bg-[#DC2626] text-white flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-3.5 h-3.5" />
                </span>
                <div>
                  <div className="text-[11px] font-extrabold text-[#B91C1C] leading-none">
                    위급재난문자
                  </div>
                  <div className="text-[9.5px] text-[#64748B] mt-0.5">재난안전대책본부 · 방금 전</div>
                </div>
              </div>
              {sirenOn && (
                <span className="text-[9.5px] font-bold text-[#DC2626] flex items-center gap-0.5">
                  <Volume2 className="w-3 h-3" />
                  사이렌
                </span>
              )}
            </div>

            <div className="mt-2.5 text-[12px] font-bold text-[#0F172A] leading-snug">
              [{locationLabel}] 유독가스(CO·SO₂) 위험 감지!
            </div>
            <p className="mt-1.5 text-[11px] text-[#334155] leading-relaxed">
              지금 즉시 <strong className="text-[#B91C1C]">젖은 수건으로 입과 코를 막고</strong> 가까운{' '}
              <strong className="text-[#0F766E]">대피소로 당장 대피하세요.</strong> 창문을 닫고 환풍기·에어컨은 끄세요.
            </p>

            <div className="mt-2.5 pt-2 border-t border-[#F1F5F9] flex items-center justify-between text-[10px] font-mono tabular-nums text-[#475569]">
              <span>CO {coPpm.toFixed(1)} ppm</span>
              <span>SO₂ {so2Ppm.toFixed(2)} ppm</span>
            </div>
          </div>

          {/* Nearest Shelter Direction Mini-Card */}
          <div className="mt-2.5 rounded-xl bg-white/12 backdrop-blur-xs border border-white/15 px-3 py-2 flex items-center gap-2 text-[10.5px]">
            <MapPin className="w-3.5 h-3.5 text-[#5EEAD4] shrink-0" />
            <div className="min-w-0">
              <div className="text-white/70 text-[9.5px]">가까운 안전 대피소</div>
              <div className="font-semibold text-white truncate">{shelterLabel}</div>
            </div>
          </div>
        </div>

        {/* Bottom interactive siren controls inside phone */}
        <div className="relative z-10 mt-4 space-y-2">
          <button
            type="button"
            onClick={() => (sirenOn ? stopSiren() : startSiren())}
            className={`w-full py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all shadow-md ${
              sirenOn
                ? 'bg-[#DC2626] text-white hover:bg-[#B91C1C]'
                : 'bg-white text-[#0F172A] hover:bg-[#F1F5F9]'
            }`}
          >
            {sirenOn ? (
              <>
                <VolumeX className="w-3.5 h-3.5" />
                사이렌 끄기
              </>
            ) : (
              <>
                <Bell className="w-3.5 h-3.5 text-[#DC2626]" />
                사이렌 울려보기
              </>
            )}
          </button>

          {modal && onClose && (
            <button
              type="button"
              onClick={() => {
                stopSiren();
                onClose();
              }}
              className="w-full py-2 rounded-xl text-[11px] font-medium bg-white/10 text-white/90 hover:bg-white/20 flex items-center justify-center gap-1"
            >
              <BellOff className="w-3 h-3" />
              확인 · 경보 닫기
            </button>
          )}
          <div className="w-24 h-1 rounded-full bg-white/40 mx-auto mt-1" />
        </div>
      </div>
    </div>
  );

  if (!modal) return phoneBody;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-[3px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label="위급재난문자 경보 체험"
    >
      <div className="relative flex flex-col items-center gap-3 lab-view-enter">
        <button
          type="button"
          onClick={() => {
            stopSiren();
            onClose?.();
          }}
          aria-label="닫기"
          className="absolute -top-2 -right-2 z-30 w-8 h-8 rounded-full bg-white text-[#0F172A] shadow-lg flex items-center justify-center hover:bg-[#F1F5F9]"
        >
          <X className="w-4 h-4" />
        </button>

        {phoneBody}

        <div className="flex items-center gap-1.5 text-xs text-white/90 bg-slate-900/75 px-3.5 py-1.5 rounded-full">
          <ShieldAlert className="w-3.5 h-3.5 text-[#FCA5A5]" />
          가상 재난문자 체험 화면입니다 (소리가 안 나면 ‘사이렌 울려보기’를 눌러주세요)
        </div>
      </div>
    </div>
  );
}
