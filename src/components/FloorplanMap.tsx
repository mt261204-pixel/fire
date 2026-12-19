import {useMemo, useState, type CSSProperties} from 'react';
import {ZoomIn, ZoomOut, X, Activity} from 'lucide-react';
import {CAMPUS_OVERVIEW_IMAGE, EDGES, FLOORS, getRoomsByFloor, ROOM_MAP} from '../data/schoolLayout';
import {classifyRoomRisk, getConcentrationFill, getRiskLabelKo, isFireNeighbor} from '../simulation/engine';
import type {GasType, RoomNode, SensorConfig, SimulationParams, TimeSnapshot} from '../types/lab';

export type MapMode = 'CO' | 'SO2' | 'COMBINED' | 'CAMPUS';
export type InteractionTool = 'inspect' | 'set_fire' | 'place_sensor';

interface FloorplanMapProps {
  floor: number;
  onFloorChange: (f: number) => void;
  snapshot: TimeSnapshot;
  params: SimulationParams;
  sensors: SensorConfig[];
  selectedRoomId: string;
  onRoomClick: (room: RoomNode) => void;
  mapMode: MapMode;
  onMapModeChange: (m: MapMode) => void;
  interactionTool: InteractionTool;
  onInteractionToolChange: (tool: InteractionTool) => void;
  placeSensorGas: GasType;
  onPlaceSensorGasChange: (g: GasType) => void;
  showBaselineOnMap: boolean;
  onToggleBaselineOnMap: () => void;
  movingSensorId: string | null;
  onCancelMove: () => void;
  onStartMoveSensor: (sensorId: string) => void;
  onToggleSensorEnabled: (sensorId: string, enabled: boolean) => void;
  onOpenSensorInLab: (sensorId: string) => void;
}

function seededRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function FloorplanMap({
  floor,
  onFloorChange,
  snapshot,
  params,
  sensors,
  selectedRoomId,
  onRoomClick,
  mapMode,
  onMapModeChange,
  interactionTool,
  onInteractionToolChange,
  placeSensorGas,
  onPlaceSensorGasChange,
  showBaselineOnMap,
  onToggleBaselineOnMap,
  movingSensorId,
  onCancelMove,
  onStartMoveSensor,
  onToggleSensorEnabled,
  onOpenSensorInLab,
}: FloorplanMapProps) {
  const [zoomedRoomId, setZoomedRoomId] = useState<string | null>(null);
  const [focusedSensorId, setFocusedSensorId] = useState<string | null>(null);
  const [showEffects, setShowEffects] = useState<boolean>(true);

  const floorRooms = useMemo(() => getRoomsByFloor(floor), [floor]);
  const coMap = showBaselineOnMap ? snapshot.baselineCo : snapshot.co;
  const so2Map = showBaselineOnMap ? snapshot.baselineSo2 : snapshot.so2;
  const treatmentActiveNow =
    !showBaselineOnMap &&
    snapshot.t >= params.treatmentStartSec &&
    (params.treatment.coCatalystActive || params.treatment.so2ScrubberActive);

  // Room-level gas venting intensity (natural / mechanical exhaust pulls gas out of exterior walls!)
  const ventActive = params.ventilation !== 'closed';
  const isMechanicalVent = params.ventilation === 'mechanical';

  // Live reduction % for current floor (shows real purification impact immediately!)
  const floorReductionPct = useMemo(() => {
    const baseSum = floorRooms.reduce((acc, r) => acc + (snapshot.baselineCo[r.id] ?? 0), 0);
    const curSum = floorRooms.reduce((acc, r) => acc + (snapshot.co[r.id] ?? 0), 0);
    if (baseSum < 2) return 0;
    return Math.max(0, ((baseSum - curSum) / baseSum) * 100);
  }, [floorRooms, snapshot.baselineCo, snapshot.co]);

  const viewBoxStr = useMemo(() => {
    const activeZoom = zoomedRoomId ? ROOM_MAP[zoomedRoomId] : null;
    if (!activeZoom || activeZoom.floor !== floor) {
      return '-10 0 1020 416';
    }
    const padX = Math.max(105, activeZoom.w * 0.65);
    const padY = Math.max(82, activeZoom.h * 0.68);
    const vx = Math.max(-10, Math.min(1010 - 340, activeZoom.x - padX));
    const vy = Math.max(0, Math.min(416 - 230, activeZoom.y - padY));
    const vw = Math.min(1010 - vx, activeZoom.w + padX * 2);
    const vh = Math.min(416 - vy, activeZoom.h + padY * 2);
    return `${vx.toFixed(0)} ${vy.toFixed(0)} ${vw.toFixed(0)} ${vh.toFixed(0)}`;
  }, [zoomedRoomId, floor]);

  // Concentration-gradient flow arrows across doors and bridge
  const activeFlowEdges = useMemo(() => {
    const roomIdSet = new Set(floorRooms.map((r) => r.id));
    return EDGES.filter(
      (e) => e.kind !== 'wall_leak' && e.kind !== 'vertical_shaft' && roomIdSet.has(e.from) && roomIdSet.has(e.to),
    )
      .map((e) => {
        const a = ROOM_MAP[e.from];
        const b = ROOM_MAP[e.to];
        const valA =
          mapMode === 'SO2'
            ? (so2Map[a.id] ?? 0) / Math.max(0.1, params.so2DangerThreshold)
            : mapMode === 'CO'
              ? (coMap[a.id] ?? 0) / Math.max(1, params.coDangerThreshold)
              : Math.max(
                  (coMap[a.id] ?? 0) / Math.max(1, params.coDangerThreshold),
                  (so2Map[a.id] ?? 0) / Math.max(0.1, params.so2DangerThreshold),
                );
        const valB =
          mapMode === 'SO2'
            ? (so2Map[b.id] ?? 0) / Math.max(0.1, params.so2DangerThreshold)
            : mapMode === 'CO'
              ? (coMap[b.id] ?? 0) / Math.max(1, params.coDangerThreshold)
              : Math.max(
                  (coMap[b.id] ?? 0) / Math.max(1, params.coDangerThreshold),
                  (so2Map[b.id] ?? 0) / Math.max(0.1, params.so2DangerThreshold),
                );
        const diff = valA - valB;
        if (Math.abs(diff) < 0.03) return null;

        const src = diff > 0 ? a : b;
        const dst = diff > 0 ? b : a;
        let x1 = src.x + src.w / 2;
        let y1 = src.y + src.h / 2;
        let x2 = dst.x + dst.w / 2;
        let y2 = dst.y + dst.h / 2;

        if (e.kind === 'bridge') {
          const left = src.x < dst.x ? src : dst;
          const right = src.x < dst.x ? dst : src;
          const dirRight = src.id === left.id;
          const mx = (left.x + left.w + right.x) / 2;
          const my = (left.y + left.h / 2 + right.y + right.h / 2) / 2;
          x1 = dirRight ? mx - 20 : mx + 20;
          x2 = dirRight ? mx + 20 : mx - 20;
          y1 = my;
          y2 = my;
        } else {
          const top = src.y < dst.y ? src : dst;
          const bot = src.y < dst.y ? dst : src;
          const dirDown = src.id === top.id;
          const mx = top.category === 'corridor' ? bot.x + bot.w / 2 : top.x + top.w / 2;
          const my = (top.y + top.h + bot.y) / 2;
          x1 = mx;
          x2 = mx;
          y1 = dirDown ? my - 16 : my + 16;
          y2 = dirDown ? my + 16 : my - 16;
        }

        return {
          key: `${e.from}-${e.to}`,
          x1,
          y1,
          x2,
          y2,
          magnitude: Math.min(1, Math.abs(diff)),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [floorRooms, mapMode, coMap, so2Map, params.coDangerThreshold, params.so2DangerThreshold]);

  const floorProfile = useMemo(() => {
    return [...FLOORS].reverse().map((f) => {
      const rooms = getRoomsByFloor(f);
      const maxCo = Math.max(...rooms.map((r) => coMap[r.id] ?? 0));
      const maxSo2 = Math.max(...rooms.map((r) => so2Map[r.id] ?? 0));
      const sensorCount = sensors.filter((s) => ROOM_MAP[s.roomId]?.floor === f && s.enabled).length;
      return {floor: f, maxCo, maxSo2, sensorCount};
    });
  }, [coMap, so2Map, sensors]);

  const getRoomFillStyle = (room: RoomNode) => {
    const coVal = coMap[room.id] ?? 0;
    const so2Val = so2Map[room.id] ?? 0;
    if (mapMode === 'CO') {
      return getConcentrationFill(coVal, params.coWarnThreshold, params.coDangerThreshold);
    }
    if (mapMode === 'SO2') {
      return getConcentrationFill(so2Val, params.so2WarnThreshold, params.so2DangerThreshold);
    }
    const coRatio = coVal / Math.max(1, params.coDangerThreshold);
    const so2Ratio = so2Val / Math.max(0.1, params.so2DangerThreshold);
    return so2Ratio >= coRatio
      ? getConcentrationFill(so2Val, params.so2WarnThreshold, params.so2DangerThreshold)
      : getConcentrationFill(coVal, params.coWarnThreshold, params.coDangerThreshold);
  };

  const focusedSensor = focusedSensorId ? sensors.find((s) => s.id === focusedSensorId) ?? null : null;
  const focusedReading = focusedSensor ? snapshot.sensors[focusedSensor.id] : null;
  const isZoomed = zoomedRoomId !== null && ROOM_MAP[zoomedRoomId]?.floor === floor;

  return (
    <div className="flex flex-col h-full min-h-0 border border-[#DCE4EE] bg-white rounded-2xl overflow-hidden shadow-[0_14px_38px_-26px_rgba(15,23,42,0.22)]">
      {/* Compact Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6ECF3] px-3.5 py-2 bg-gradient-to-r from-[#F8FAFD] via-[#EFF6FF]/65 to-[#F0FDFA]/65 shrink-0">
        <div className="flex items-center gap-1" role="tablist" aria-label="층 선택">
          {FLOORS.map((f) => {
            const hasFire = ROOM_MAP[params.fireRoomId]?.floor === f;
            const active = floor === f && mapMode !== 'CAMPUS';
            return (
              <button
                key={f}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  onFloorChange(f);
                  setZoomedRoomId(null);
                  if (mapMode === 'CAMPUS') onMapModeChange('COMBINED');
                }}
                className={`px-2.5 py-1 text-[11.5px] font-mono tabular-nums rounded-md border whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#2563EB] text-white border-[#2563EB] font-semibold'
                    : hasFire
                      ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FCA5A5] font-semibold hover:bg-[#FEE2E2]'
                      : 'bg-white text-[#334155] border-[#CBD5E1] hover:bg-[#F1F5F9]'
                }`}
              >
                {f}F{hasFire ? ' 불' : ''}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          {treatmentActiveNow && floorReductionPct > 0.5 && (
            <span className="text-[11px] font-mono tabular-nums font-semibold text-[#0F766E] bg-[#CCFBF1] border border-[#5EEAD4] px-2 py-0.5 rounded-md whitespace-nowrap">
              {floor}F 정화 저감 -{floorReductionPct.toFixed(0)}%
            </span>
          )}
          <div className="flex items-center gap-1 bg-[#F1F5F9] p-0.5 rounded-md">
            {(
              [
                {id: 'COMBINED', label: '통합'},
                {id: 'CO', label: 'CO'},
                {id: 'SO2', label: 'SO₂'},
                {id: 'CAMPUS', label: '캠퍼스'},
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onMapModeChange(item.id)}
                className={`px-2 py-0.5 text-[11.5px] rounded-sm whitespace-nowrap transition-colors ${
                  mapMode === item.id
                    ? 'bg-white text-[#1D4ED8] font-semibold shadow-2xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Interaction Strip */}
      {mapMode !== 'CAMPUS' && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] px-3 py-1 bg-white text-[11.5px] shrink-0">
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => {
                onCancelMove();
                onInteractionToolChange('inspect');
              }}
              className={`px-2 py-0.5 rounded-md border whitespace-nowrap ${
                interactionTool === 'inspect' && !movingSensorId
                  ? 'bg-[#0F172A] text-white border-[#0F172A]'
                  : 'bg-white text-[#334155] border-[#CBD5E1] hover:bg-[#F8FAFC]'
              }`}
            >
              조회·확대
            </button>
            <button
              type="button"
              onClick={() => {
                onCancelMove();
                onInteractionToolChange('set_fire');
              }}
              className={`px-2 py-0.5 rounded-md border whitespace-nowrap ${
                interactionTool === 'set_fire'
                  ? 'bg-[#DC2626] text-white border-[#DC2626]'
                  : 'bg-white text-[#B91C1C] border-[#FCA5A5] hover:bg-[#FEF2F2]'
              }`}
            >
              불 지정
            </button>
            <button
              type="button"
              onClick={() => onInteractionToolChange('place_sensor')}
              className={`px-2 py-0.5 rounded-md border whitespace-nowrap ${
                interactionTool === 'place_sensor' || movingSensorId
                  ? 'bg-[#2563EB] text-white border-[#2563EB]'
                  : 'bg-white text-[#1D4ED8] border-[#93C5FD] hover:bg-[#EFF6FF]'
              }`}
            >
              {movingSensorId ? '이동할 방 클릭' : '센서 배치'}
            </button>

            {interactionTool === 'place_sensor' && !movingSensorId && (
              <div className="flex items-center gap-0.5 ml-1 pl-1.5 border-l border-[#E2E8F0]">
                {(['CO', 'SO2'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => onPlaceSensorGasChange(g)}
                    className={`px-1.5 py-0.5 font-mono rounded-sm text-[11px] border ${
                      placeSensorGas === g
                        ? 'border-[#2563EB] bg-[#EFF6FF] font-semibold text-[#1D4ED8]'
                        : 'border-[#CBD5E1] text-[#64748B]'
                    }`}
                  >
                    {g === 'CO' ? 'CO' : 'SO₂'}
                  </button>
                ))}
              </div>
            )}

            {movingSensorId && (
              <button
                type="button"
                onClick={onCancelMove}
                className="px-1.5 py-0.5 text-[#64748B] underline hover:text-[#0F172A]"
              >
                취소
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-[#334155]">
            <label className="flex items-center gap-1 whitespace-nowrap select-none">
              <input
                type="checkbox"
                checked={showEffects}
                onChange={(e) => setShowEffects(e.target.checked)}
                className="accent-[#0D9488]"
              />
              연기·배출 효과
            </label>
            <label className="flex items-center gap-1 whitespace-nowrap select-none">
              <input
                type="checkbox"
                checked={showBaselineOnMap}
                onChange={onToggleBaselineOnMap}
                className="accent-[#2563EB]"
              />
              정화 전 보기
            </label>
            {isZoomed ? (
              <button
                type="button"
                onClick={() => setZoomedRoomId(null)}
                className="px-2 py-0.5 rounded-md border border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8] flex items-center gap-1 whitespace-nowrap"
              >
                <ZoomOut className="w-3 h-3" />
                전체 보기
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setZoomedRoomId(selectedRoomId)}
                className="px-2 py-0.5 rounded-md border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9] flex items-center gap-1 whitespace-nowrap"
              >
                <ZoomIn className="w-3 h-3" />
                확대
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main Stage (scales to fill remaining viewport height cleanly!) */}
      <div className="flex-1 min-h-0 grid grid-cols-1 xl:grid-cols-[1fr_160px] gap-0">
        {mapMode === 'CAMPUS' ? (
          <div className="p-3 bg-[#F8FAFC] flex flex-col justify-center min-h-0 overflow-hidden border-b xl:border-b-0 xl:border-r border-[#E2E8F0]">
            <div className="flex-1 min-h-0 border border-[#CBD5E1] rounded-lg bg-white overflow-hidden flex items-center justify-center">
              <img
                src={CAMPUS_OVERVIEW_IMAGE}
                alt="문태중학교 캠퍼스 외부 배치 항공 사진"
                className="max-w-full max-h-full object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
            <p className="mt-1.5 text-[11px] text-[#475569] shrink-0">
              첨부 원본: 문태중학교 캠퍼스 외부 배치도(①~⑤, 운동장, 미봉홀). B동·C동 내부 평면도는 교육용 단순화 모델입니다.
            </p>
          </div>
        ) : (
          <div className="relative flex flex-col min-h-0 bg-gradient-to-b from-[#F8FBFF] to-[#F1F5F9] border-b xl:border-b-0 xl:border-r border-[#E2E8F0] p-2">
            {/* Floating Sensor Inspector Badge */}
            {focusedSensor && focusedReading && (
              <div className="absolute top-3 left-3 right-3 z-10 border border-[#3B82F6] bg-white/95 backdrop-blur-xs shadow-sm rounded-lg px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs lab-view-enter">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                  <span className="font-mono font-bold text-[#1D4ED8]">{focusedSensor.label}</span>
                  <span className="text-[#334155]">
                    {focusedReading.floor}F {focusedReading.roomName}
                  </span>
                  <span className="font-mono tabular-nums text-[#0F172A]">
                    I={focusedReading.measuredCurrentUa.toFixed(2)} μA
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-[#0F172A]">
                    {focusedReading.estimatedPpm.toFixed(focusedSensor.gas === 'CO' ? 1 : 2)} ppm
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onOpenSensorInLab(focusedSensor.id)}
                    className="px-2 py-0.5 rounded-sm bg-[#2563EB] text-white hover:bg-[#1D4ED8] flex items-center gap-1 whitespace-nowrap"
                  >
                    <Activity className="w-3 h-3" />
                    센서 분석
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onStartMoveSensor(focusedSensor.id);
                      onInteractionToolChange('place_sensor');
                      setFocusedSensorId(null);
                    }}
                    className="px-2 py-0.5 rounded-sm border border-[#93C5FD] bg-[#EFF6FF] text-[#1D4ED8]"
                  >
                    이동
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleSensorEnabled(focusedSensor.id, !focusedSensor.enabled)}
                    className="px-2 py-0.5 rounded-sm border border-[#CBD5E1] bg-white text-[#334155]"
                  >
                    {focusedSensor.enabled ? '끄기' : '켜기'}
                  </button>
                  <button
                    type="button"
                    aria-label="닫기"
                    onClick={() => setFocusedSensorId(null)}
                    className="p-0.5 text-[#64748B] hover:text-[#0F172A]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* SVG Stage scaled smoothly to fill exact height */}
            <div className="flex-1 min-h-0 flex items-center justify-center overflow-hidden">
              <svg
                viewBox={viewBoxStr}
                className="w-full h-full max-h-full select-none"
                preserveAspectRatio="xMidYMid meet"
                role="img"
                aria-label={`${floor}층 B동·C동 유독가스 확산 및 배출 시뮬레이션 평면도`}
              >
                <defs>
                  <pattern id="stairHatch3" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                    <line x1="0" y1="0" x2="0" y2="8" stroke="#64748B" strokeWidth="1" strokeOpacity="0.35" />
                  </pattern>
                  <pattern id="draftGrid3" width="32" height="32" patternUnits="userSpaceOnUse">
                    <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#E2E8F0" strokeWidth="0.7" />
                  </pattern>
                  <radialGradient id="gasCloudRed" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#DC2626" stopOpacity="0.48" />
                    <stop offset="65%" stopColor="#EF4444" stopOpacity="0.2" />
                    <stop offset="100%" stopColor="#EF4444" stopOpacity="0" />
                  </radialGradient>
                  <radialGradient id="gasCloudAmber" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#D97706" stopOpacity="0.4" />
                    <stop offset="65%" stopColor="#F59E0B" stopOpacity="0.16" />
                    <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
                  </radialGradient>
                  <radialGradient id="gasCloudBlue" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#0284C7" stopOpacity="0.24" />
                    <stop offset="100%" stopColor="#0284C7" stopOpacity="0" />
                  </radialGradient>
                  <radialGradient id="fireGlowAura" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#EF4444" stopOpacity="0.45" />
                    <stop offset="60%" stopColor="#F97316" stopOpacity="0.16" />
                    <stop offset="100%" stopColor="#F97316" stopOpacity="0" />
                  </radialGradient>
                  <marker id="flowArrowRed" markerWidth="6" markerHeight="6" refX="4.5" refY="3" orient="auto">
                    <polygon points="0 0, 6 3, 0 6" fill="#DC2626" />
                  </marker>
                  <marker id="ventArrowTeal" markerWidth="6" markerHeight="6" refX="4.5" refY="3" orient="auto">
                    <polygon points="0 0, 6 3, 0 6" fill="#0D9488" />
                  </marker>
                </defs>

                {/* Crisp draft grid backdrop */}
                <rect x="-10" y="0" width="1020" height="416" fill="url(#draftGrid3)" />

                {/* Building structural shells (sleek rounded architectural look) */}
                <rect x="18" y="40" width="548" height="324" rx="14" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.2" />
                <rect x="21" y="43" width="542" height="318" rx="12" fill="none" stroke="#1E293B" strokeWidth="2" />
                <rect x="630" y="40" width="352" height="324" rx="14" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.2" />
                <rect x="633" y="43" width="346" height="318" rx="12" fill="none" stroke="#1E293B" strokeWidth="2" />
                <rect x="564" y="172" width="68" height="58" fill="#F8FAFC" stroke="#475569" strokeWidth="1.4" strokeDasharray="4 3" />

                {/* Header badges inside blueprint */}
                <text x="22" y="28" fontSize="13.5" fontWeight="700" fill="#0F172A">
                  B동 ({floor}층)
                </text>
                <text x="98" y="28" fontSize="10.5" fontWeight="500" fill="#475569">
                  {ventActive
                    ? isMechanicalVent
                      ? '기계환기 배기 가동 중 (유독가스 외부 배출)'
                      : '창문 자연환기 중 (외부 확산 배출)'
                    : '밀폐 상태 (외부 배출 차단)'}
                </text>
                <text x="598" y="164" fontSize="10" fontWeight="600" fill="#475569" textAnchor="middle">
                  연결통로
                </text>
                <text x="634" y="28" fontSize="13.5" fontWeight="700" fill="#0F172A">
                  C동 ({floor}층)
                </text>
                <text x="978" y="28" fontSize="11" fill="#2563EB" fontWeight="600" textAnchor="end" fontFamily="IBM Plex Mono, monospace">
                  {snapshot.t}초 · {showBaselineOnMap ? '정화 안 함' : treatmentActiveNow ? '정화 중' : '정화 함'}
                </text>

                {/* Rooms + Billowing Gas Clouds + Exhaust Streams + Clean Air Return */}
                {floorRooms.map((room) => {
                  const style = getRoomFillStyle(room);
                  const coVal = coMap[room.id] ?? 0;
                  const so2Val = so2Map[room.id] ?? 0;
                  const isSelected = selectedRoomId === room.id;
                  const isFire = params.fireRoomId === room.id;
                  const roomSensors = sensors.filter((s) => s.roomId === room.id);
                  const inTreatmentZone =
                    treatmentActiveNow &&
                    (params.treatment.scope === 'all_floors' || isFireNeighbor(params.fireRoomId, room.id));

                  const cx = room.x + room.w / 2;
                  const cy = room.y + room.h / 2;
                  const isCorridor = room.category === 'corridor' || room.category === 'bridge';
                  const isNorthWall = room.y <= 50;
                  const isSouthWall = room.y + room.h >= 345;

                  const normIntensity =
                    mapMode === 'SO2'
                      ? Math.min(1, so2Val / Math.max(0.2, params.so2DangerThreshold * 1.1))
                      : mapMode === 'CO'
                        ? Math.min(1, coVal / Math.max(2, params.coDangerThreshold * 1.1))
                        : Math.min(
                            1,
                            Math.max(
                              coVal / Math.max(2, params.coDangerThreshold * 1.1),
                              so2Val / Math.max(0.2, params.so2DangerThreshold * 1.1),
                            ),
                          );

                  const cloudGrad =
                    normIntensity >= 0.72 ? 'url(#gasCloudRed)' : normIntensity >= 0.28 ? 'url(#gasCloudAmber)' : 'url(#gasCloudBlue)';
                  const particleCount =
                    showEffects && normIntensity > 0.05
                      ? Math.min(10, Math.max(2, Math.round(normIntensity * 10)))
                      : 0;
                  const particleColor =
                    normIntensity >= 0.72 ? '#B91C1C' : normIntensity >= 0.28 ? '#B45309' : '#0284C7';

                  // Should this room show gas venting OUT through its exterior window?
                  const showExhaustOut = showEffects && ventActive && normIntensity > 0.06 && (isNorthWall || isSouthWall);

                  return (
                    <g key={room.id}>
                      <g
                        onClick={() => {
                          onRoomClick(room);
                          if (interactionTool === 'inspect' && !movingSensorId) {
                            setZoomedRoomId((prev) => (prev === room.id ? null : prev));
                          }
                        }}
                        className="cursor-pointer"
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onRoomClick(room);
                          }
                        }}
                        aria-label={`${floor}층 ${room.name}, CO ${coVal.toFixed(1)} ppm, SO₂ ${so2Val.toFixed(2)} ppm`}
                      >
                        <rect
                          x={room.x}
                          y={room.y}
                          width={room.w}
                          height={room.h}
                          rx="6"
                          fill={style.bg}
                          stroke={isSelected ? '#2563EB' : isFire ? '#DC2626' : style.border}
                          strokeWidth={isSelected ? 2.8 : isFire ? 2.2 : 1.1}
                        />
                        {isFire && showEffects && (
                          <ellipse
                            cx={cx}
                            cy={cy}
                            rx={room.w * 0.56}
                            ry={room.h * 0.56}
                            fill="url(#fireGlowAura)"
                            className="lab-cloud"
                            style={{'--cloud-duration': '1.6s'} as CSSProperties}
                            pointerEvents="none"
                          />
                        )}
                        {room.category === 'stair' && (
                          <rect
                            x={room.x + 2}
                            y={room.y + 2}
                            width={room.w - 4}
                            height={room.h - 4}
                            rx="4"
                            fill="url(#stairHatch3)"
                            pointerEvents="none"
                          />
                        )}

                        {/* Soft Translucent Gas Cloud Plume (immediately communicates gas presence!) */}
                        {showEffects && normIntensity > 0.06 && (
                          <ellipse
                            cx={cx}
                            cy={cy}
                            rx={room.w * (0.28 + normIntensity * 0.22)}
                            ry={room.h * (0.28 + normIntensity * 0.22)}
                            fill={cloudGrad}
                            className="lab-cloud"
                            style={{'--cloud-duration': `${Math.max(1.6, 3.2 - normIntensity * 1.3).toFixed(2)}s`} as CSSProperties}
                            pointerEvents="none"
                          />
                        )}

                        {/* Drifting Gas Particles */}
                        {particleCount > 0 && (
                          <g pointerEvents="none">
                            {Array.from({length: particleCount}).map((_, pIdx) => {
                              const px = room.x + 12 + seededRand(pIdx * 11 + room.x) * Math.max(8, room.w - 24);
                              const py = room.y + 14 + seededRand(pIdx * 17 + room.y) * Math.max(8, room.h - 28);
                              const dur = Math.max(1.3, 3.2 - normIntensity * 1.6);
                              return (
                                <circle
                                  key={pIdx}
                                  cx={px}
                                  cy={py}
                                  r={normIntensity > 0.65 ? 3 : 2.3}
                                  fill={particleColor}
                                  fillOpacity={0.35 + normIntensity * 0.45}
                                  className="lab-particle"
                                  style={
                                    {
                                      '--drift-duration': `${dur.toFixed(2)}s`,
                                      animationDelay: `${-(pIdx * 0.35).toFixed(2)}s`,
                                    } as CSSProperties
                                  }
                                />
                              );
                            })}
                          </g>
                        )}

                        {/* Active Purification Unit & Clean Air Return inside treated rooms! */}
                        {inTreatmentZone && (
                          <g pointerEvents="none">
                            <rect
                              x={room.x + 3.5}
                              y={room.y + 3.5}
                              width={room.w - 7}
                              height={room.h - 7}
                              fill="none"
                              stroke="#0D9488"
                              strokeWidth="1.2"
                              strokeDasharray="4 3"
                            />
                            {showEffects && !isCorridor && room.w >= 76 && (
                              <g transform={`translate(${room.x + room.w - 20}, ${room.y + 18})`}>
                                {/* Expanding clean air ring */}
                                <circle r="8" fill="#14B8A6" fillOpacity="0.35" className="lab-clean-puff" />
                                {/* Spinning purifier fan housing */}
                                <circle r="8.5" fill="#FFFFFF" stroke="#0D9488" strokeWidth="1.5" />
                                <g
                                  className="lab-fan-spin"
                                  style={{'--fan-duration': '1.2s'} as CSSProperties}
                                >
                                  <line x1="-5" y1="0" x2="5" y2="0" stroke="#0D9488" strokeWidth="1.8" />
                                  <line x1="0" y1="-5" x2="0" y2="5" stroke="#0D9488" strokeWidth="1.8" />
                                </g>
                              </g>
                            )}
                          </g>
                        )}

                        {/* Exterior Exhaust Venting Plumes (toxic gas leaving building!) */}
                        {showExhaustOut && isNorthWall && (
                          <g pointerEvents="none">
                            {/* Window opening bar */}
                            <rect x={cx - 16} y={room.y - 3} width={32} height={5} fill={isMechanicalVent ? '#0D9488' : '#38BDF8'} />
                            {/* Escaping arrows + gas wisps rising OUT north exterior */}
                            {[-8, 0, 8].map((dx, i) => (
                              <circle
                                key={i}
                                cx={cx + dx}
                                cy={room.y - 2}
                                r={isMechanicalVent ? 3.5 : 2.8}
                                fill={particleColor}
                                fillOpacity="0.7"
                                className="lab-vent-up"
                                style={
                                  {
                                    '--vent-duration': `${(isMechanicalVent ? 1.05 : 1.75).toFixed(2)}s`,
                                    animationDelay: `${-(i * 0.45).toFixed(2)}s`,
                                  } as CSSProperties
                                }
                              />
                            ))}
                            <line
                              x1={cx}
                              y1={room.y + 4}
                              x2={cx}
                              y2={room.y - (isMechanicalVent ? 24 : 16)}
                              stroke="#0D9488"
                              strokeWidth={isMechanicalVent ? 2.2 : 1.5}
                              markerEnd="url(#ventArrowTeal)"
                              className="lab-flow-dash"
                              style={{'--flow-duration': isMechanicalVent ? '0.6s' : '1.1s'} as CSSProperties}
                            />
                            {isMechanicalVent && (
                              <g transform={`translate(${cx}, ${room.y - 2})`}>
                                <circle r="5" fill="#CCFBF1" stroke="#0D9488" strokeWidth="1.1" />
                                <g className="lab-fan-spin" style={{'--fan-duration': '0.7s'} as CSSProperties}>
                                  <line x1="-3" y1="0" x2="3" y2="0" stroke="#0F766E" strokeWidth="1.3" />
                                  <line x1="0" y1="-3" x2="0" y2="3" stroke="#0F766E" strokeWidth="1.3" />
                                </g>
                              </g>
                            )}
                          </g>
                        )}

                        {showExhaustOut && isSouthWall && (
                          <g pointerEvents="none">
                            <rect x={cx - 16} y={room.y + room.h - 2} width={32} height={5} fill={isMechanicalVent ? '#0D9488' : '#38BDF8'} />
                            {[-8, 0, 8].map((dx, i) => (
                              <circle
                                key={i}
                                cx={cx + dx}
                                cy={room.y + room.h + 2}
                                r={isMechanicalVent ? 3.5 : 2.8}
                                fill={particleColor}
                                fillOpacity="0.7"
                                className="lab-vent-down"
                                style={
                                  {
                                    '--vent-duration': `${(isMechanicalVent ? 1.05 : 1.75).toFixed(2)}s`,
                                    animationDelay: `${-(i * 0.45).toFixed(2)}s`,
                                  } as CSSProperties
                                }
                              />
                            ))}
                            <line
                              x1={cx}
                              y1={room.y + room.h - 4}
                              x2={cx}
                              y2={room.y + room.h + (isMechanicalVent ? 24 : 16)}
                              stroke="#0D9488"
                              strokeWidth={isMechanicalVent ? 2.2 : 1.5}
                              markerEnd="url(#ventArrowTeal)"
                              className="lab-flow-dash"
                              style={{'--flow-duration': isMechanicalVent ? '0.6s' : '1.1s'} as CSSProperties}
                            />
                            {isMechanicalVent && (
                              <g transform={`translate(${cx}, ${room.y + room.h + 2})`}>
                                <circle r="5" fill="#CCFBF1" stroke="#0D9488" strokeWidth="1.1" />
                                <g className="lab-fan-spin" style={{'--fan-duration': '0.7s'} as CSSProperties}>
                                  <line x1="-3" y1="0" x2="3" y2="0" stroke="#0F766E" strokeWidth="1.3" />
                                  <line x1="0" y1="-3" x2="0" y2="3" stroke="#0F766E" strokeWidth="1.3" />
                                </g>
                              </g>
                            )}
                          </g>
                        )}

                        {/* Room Name */}
                        <text
                          x={cx}
                          y={isCorridor ? cy - 6 : cy - 14}
                          fontSize={room.w < 80 ? 9.5 : 11.5}
                          fontWeight="700"
                          fill={style.text}
                          textAnchor="middle"
                          pointerEvents="none"
                        >
                          {room.name.length > 9 && room.w < 88 ? room.name.slice(0, 6) + '…' : room.name}
                        </text>

                        {/* Numeric Readout */}
                        {!isCorridor ? (
                          <>
                            <text
                              x={cx}
                              y={cy + 4}
                              fontSize={11}
                              fontFamily="IBM Plex Mono, monospace"
                              fontWeight="700"
                              fill={style.text}
                              textAnchor="middle"
                              pointerEvents="none"
                            >
                              {mapMode === 'SO2'
                                ? `SO₂ ${so2Val.toFixed(2)}`
                                : mapMode === 'CO'
                                  ? `CO ${coVal.toFixed(1)}`
                                  : `CO ${coVal.toFixed(0)}`}
                            </text>
                            <text
                              x={cx}
                              y={cy + 18}
                              fontSize={9.5}
                              fontFamily="IBM Plex Mono, monospace"
                              fill={style.text}
                              fillOpacity={0.9}
                              textAnchor="middle"
                              pointerEvents="none"
                            >
                              {mapMode === 'COMBINED' ? `SO₂ ${so2Val.toFixed(2)} ppm` : 'ppm'}
                            </text>
                          </>
                        ) : (
                          <text
                            x={cx}
                            y={cy + 11}
                            fontSize={10.5}
                            fontFamily="IBM Plex Mono, monospace"
                            fontWeight="600"
                            fill={style.text}
                            textAnchor="middle"
                            pointerEvents="none"
                          >
                            CO {coVal.toFixed(1)} · SO₂ {so2Val.toFixed(2)} ppm
                          </text>
                        )}

                        {/* Fire Origin Marker */}
                        {isFire && (
                          <g pointerEvents="none">
                            <rect x={room.x + 6} y={room.y + 6} width={38} height={17} rx="5" fill="#DC2626" />
                            <text
                              x={room.x + 25}
                              y={room.y + 17.5}
                              fontSize="9.5"
                              fontWeight="700"
                              fill="#FFFFFF"
                              textAnchor="middle"
                            >
                              불 남
                            </text>
                          </g>
                        )}
                      </g>

                      {/* Clickable Sensor Markers */}
                      {roomSensors.slice(0, 4).map((s, idx) => {
                        const reading = snapshot.sensors[s.id];
                        const sensorColor = !s.enabled
                          ? '#64748B'
                          : reading?.status === 'anomaly'
                            ? '#7C3AED'
                            : reading?.status === 'danger'
                              ? '#DC2626'
                              : reading?.status === 'warn'
                                ? '#D97706'
                                : '#2563EB';
                        const isFocused = focusedSensorId === s.id;
                        const sx = isCorridor ? room.x + 10 + idx * 48 : room.x + 6 + (idx % 2) * 46;
                        const sy = isCorridor ? room.y + 5 : room.y + room.h - 20 - Math.floor(idx / 2) * 17;
                        return (
                          <g
                            key={s.id}
                            className="cursor-pointer"
                            onClick={(e) => {
                              e.stopPropagation();
                              onRoomClick(room);
                              setFocusedSensorId(isFocused ? null : s.id);
                            }}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                e.stopPropagation();
                                setFocusedSensorId(isFocused ? null : s.id);
                              }
                            }}
                            aria-label={`${s.label} 센서`}
                          >
                            <rect
                              x={sx}
                              y={sy}
                              width={42}
                              height={15}
                              rx="3"
                              fill={isFocused ? sensorColor : '#FFFFFF'}
                              stroke={sensorColor}
                              strokeWidth={isFocused ? 2 : 1.4}
                            />
                            <text
                              x={sx + 21}
                              y={sy + 10.5}
                              fontSize="8.5"
                              fontFamily="IBM Plex Mono, monospace"
                              fontWeight="700"
                              fill={isFocused ? '#FFFFFF' : sensorColor}
                              textAnchor="middle"
                            >
                              {s.label}
                            </text>
                          </g>
                        );
                      })}
                    </g>
                  );
                })}

                {/* Internal gas diffusion flow arrows */}
                {showEffects &&
                  activeFlowEdges.map((flow) => (
                    <line
                      key={flow.key}
                      x1={flow.x1}
                      y1={flow.y1}
                      x2={flow.x2}
                      y2={flow.y2}
                      stroke="#DC2626"
                      strokeOpacity={0.45 + flow.magnitude * 0.45}
                      strokeWidth={1.7 + flow.magnitude * 1.5}
                      markerEnd="url(#flowArrowRed)"
                      className="lab-flow-dash"
                      style={{'--flow-duration': `${Math.max(0.65, 1.8 - flow.magnitude * 1.0).toFixed(2)}s`} as CSSProperties}
                      pointerEvents="none"
                    />
                  ))}

                <text x="500" y="405" fontSize="10" fill="#475569" textAnchor="middle">
                  청록색 화살표·팬: 창문/기계환기 외부 배출 및 정화 가동 · 빨간색 화살표: 실내 확산 방향 (교육용 시각 표현)
                </text>
              </svg>
            </div>

            {/* Compact legend */}
            <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[#475569] shrink-0">
              <div className="flex flex-wrap items-center gap-3">
                <span className="flex items-center gap-1">
                  <span className="inline-block w-2.5 h-2.5 rounded-xs border border-[#60A5FA] bg-[#DBEAFE]" />
                  정상
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block w-2.5 h-2.5 rounded-xs border border-[#D97706] bg-[#FEF3C7]" />
                  주의
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block w-2.5 h-2.5 rounded-xs border border-[#DC2626] bg-[#FEE2E2]" />
                  위험
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block w-2.5 h-2.5 rounded-xs border border-[#0D9488] bg-[#CCFBF1]" />
                  배출·정화
                </span>
              </div>
              <span className="font-mono text-[#64748B]">남측(운동장 방향) · 클릭 시 확대</span>
            </div>
          </div>
        )}

        {/* Compact Vertical Floor Cross-Section (5F -> 1F) */}
        <div className="p-2.5 bg-[#F8FAFC] flex flex-col justify-between min-h-0 overflow-y-auto">
          <div>
            <div className="text-[11.5px] font-bold text-[#0F172A] mb-0.5">층별 확산 단면</div>
            <p className="text-[10px] text-[#64748B] mb-2">상층부 상승 비교</p>
            <div className="flex flex-col gap-1.5">
              {floorProfile.map((fp) => {
                const risk = classifyRoomRisk(fp.maxCo, fp.maxSo2, params, mapMode === 'CAMPUS' ? 'COMBINED' : mapMode);
                const riskLabel = getRiskLabelKo(risk);
                const active = fp.floor === floor && mapMode !== 'CAMPUS';
                const barPct =
                  mapMode === 'SO2'
                    ? Math.min(100, (fp.maxSo2 / Math.max(0.1, params.so2DangerThreshold * 1.5)) * 100)
                    : Math.min(100, (fp.maxCo / Math.max(1, params.coDangerThreshold * 1.5)) * 100);
                const barColor =
                  risk === 'danger' ? 'bg-[#DC2626]' : risk === 'warn' ? 'bg-[#D97706]' : 'bg-[#0284C7]';

                return (
                  <button
                    key={fp.floor}
                    type="button"
                    onClick={() => {
                      onFloorChange(fp.floor);
                      setZoomedRoomId(null);
                      if (mapMode === 'CAMPUS') onMapModeChange('COMBINED');
                    }}
                    className={`w-full text-left border rounded-md px-2 py-1.5 transition-all ${
                      active
                        ? 'bg-[#EFF6FF] border-[#2563EB] shadow-2xs'
                        : 'bg-white border-[#CBD5E1] hover:border-[#60A5FA]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-mono font-bold text-[#0F172A]">
                        {fp.floor}F{ROOM_MAP[params.fireRoomId]?.floor === fp.floor ? ' 화원' : ''}
                      </span>
                      <span
                        className={`text-[10px] font-semibold ${
                          risk === 'danger'
                            ? 'text-[#DC2626]'
                            : risk === 'warn'
                              ? 'text-[#D97706]'
                              : 'text-[#0284C7]'
                        }`}
                      >
                        {riskLabel}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full bg-[#E2E8F0] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-200 ${barColor}`}
                        style={{width: `${Math.max(barPct, 3)}%`}}
                      />
                    </div>
                    <div className="mt-0.5 flex items-center justify-between font-mono tabular-nums text-[9.5px] text-[#475569]">
                      <span>{fp.maxCo.toFixed(0)}/{fp.maxSo2.toFixed(1)}</span>
                      <span>S:{fp.sensorCount}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-2 pt-2 border-t border-[#E2E8F0] text-[10px] text-[#64748B] leading-snug">
            {isMechanicalVent
              ? '기계환기 팬으로 외부 배출 가속 중'
              : ventActive
                ? '창문을 통해 가스 서서히 배출 중'
                : '밀폐 상태 (배출 차단)'}
          </div>
        </div>
      </div>
    </div>
  );
}
