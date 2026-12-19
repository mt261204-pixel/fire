import {useEffect, useMemo, useState} from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  StepBack,
  StepForward,
  Trash2,
  ArrowLeftRight,
  Wind,
  ShieldCheck,
  Sparkles,
  HelpCircle,
  Bell,
  X,
} from 'lucide-react';
import {AiAnalysisPanel} from './components/AiAnalysisPanel';
import {EmergencyPhoneAlert} from './components/EmergencyPhoneAlert';
import {FloorplanMap, type InteractionTool, type MapMode} from './components/FloorplanMap';
import {LearnAndReportView} from './components/LearnAndReportView';
import {QuickStartModal} from './components/QuickStartModal';
import {ScientificLineChart} from './components/ScienceCharts';
import {FLOORS, getRoomsByFloor, ROOMS, ROOM_MAP} from './data/schoolLayout';
import {
  classifyRoomRisk,
  DEFAULT_PARAMS,
  DEFAULT_SENSORS,
  getRiskLabelKo,
  runSimulation,
  VENTILATION_COEFF,
} from './simulation/engine';
import type {
  AiAnalysisResult,
  GasType,
  RoomNode,
  SensorConfig,
  SimulationParams,
  VentilationLevel,
} from './types/lab';

type SimpleTab = 'lab' | 'learn';

const GUIDE_STORAGE_KEY = 'school_safety_lab_guide_seen_v2';

function getStrengthLabel(value: number, low: number, high: number): string {
  if (value <= low) return '약함';
  if (value >= high) return '강함';
  return '보통';
}

export default function App() {
  const [activeTab, setActiveTab] = useState<SimpleTab>('lab');
  const [params, setParams] = useState<SimulationParams>(DEFAULT_PARAMS);
  const [sensors, setSensors] = useState<SensorConfig[]>(DEFAULT_SENSORS);
  const [currentFloor, setCurrentFloor] = useState<number>(2);
  const [selectedRoomId, setSelectedRoomId] = useState<string>('F2_B_SCI1');
  const [mapMode, setMapMode] = useState<MapMode>('COMBINED');
  const [interactionTool, setInteractionTool] = useState<InteractionTool>('inspect');
  const [placeSensorGas, setPlaceSensorGas] = useState<GasType>('CO');
  const [movingSensorId, setMovingSensorId] = useState<string | null>(null);
  const [showBaselineOnMap, setShowBaselineOnMap] = useState<boolean>(false);

  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(3);

  const [guideOpen, setGuideOpen] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(GUIDE_STORAGE_KEY) !== '1';
    } catch {
      return true;
    }
  });

  const [aiDrawerOpen, setAiDrawerOpen] = useState<boolean>(false);
  const [alertPhoneOpen, setAlertPhoneOpen] = useState<boolean>(false);
  const [aiAnalysis, setAiAnalysis] = useState<AiAnalysisResult | null>(null);
  const [aiAnalyzedAtSec, setAiAnalyzedAtSec] = useState<number | null>(null);
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const [chartGasTab, setChartGasTab] = useState<GasType>('CO');
  const [selectedSensorId, setSelectedSensorId] = useState<string>(DEFAULT_SENSORS[0].id);

  const closeGuide = () => {
    setGuideOpen(false);
    try {
      window.localStorage.setItem(GUIDE_STORAGE_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  const snapshots = useMemo(() => runSimulation(params, sensors), [params, sensors]);

  useEffect(() => {
    if (currentTime > params.durationSec) {
      setCurrentTime(params.durationSec);
    }
  }, [params.durationSec, currentTime]);

  useEffect(() => {
    if (!isPlaying) return;
    const interval = window.setInterval(() => {
      setCurrentTime((prev) => {
        if (prev >= params.durationSec) {
          setIsPlaying(false);
          return params.durationSec;
        }
        return Math.min(params.durationSec, prev + playbackSpeed);
      });
    }, 220);
    return () => window.clearInterval(interval);
  }, [isPlaying, playbackSpeed, params.durationSec]);

  const currentSnapshot = snapshots[Math.min(snapshots.length - 1, Math.max(0, currentTime))];
  const prevSnapshot = snapshots[Math.max(0, currentTime - 10)];
  const times = useMemo(() => snapshots.map((s) => s.t), [snapshots]);

  const selectedRoom = ROOM_MAP[selectedRoomId] ?? ROOMS[0];
  const fireRoom = ROOM_MAP[params.fireRoomId] ?? ROOMS[0];
  const treatmentBothOn = params.treatment.coCatalystActive || params.treatment.so2ScrubberActive;

  // Live high-school-level story narration explaining EXACTLY what is happening right now!
  const maxCoNow = Math.max(...ROOMS.map((r) => currentSnapshot.co[r.id] ?? 0));
  const maxSo2Now = Math.max(...ROOMS.map((r) => currentSnapshot.so2[r.id] ?? 0));
  const isDangerNow = maxCoNow >= params.coDangerThreshold || maxSo2Now >= params.so2DangerThreshold;
  const story = useMemo(() => {
    if (currentTime === 0) {
      return {
        stage: '준비',
        tone: 'bg-[#EFF6FF] border-[#93C5FD] text-[#1E3A8A]',
        text: `시작 버튼을 눌러보세요! ${fireRoom.floor}층 ${fireRoom.name}에서 불이 나고, ${params.treatmentStartSec}초부터 진압·정화 장치가 가동됩니다.`,
      };
    }
    if (!treatmentBothOn) {
      return {
        stage: '정화 꺼짐',
        tone: 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]',
        text: `정화 장치가 꺼져 있어요! 유독가스가 계속 쌓이고 있습니다. 위쪽 ‘정화 꺼짐’ 버튼을 눌러 변화를 비교해 보세요.`,
      };
    }
    if (currentTime < params.treatmentStartSec) {
      return {
        stage: '1단계 · 화재 확산',
        tone: 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]',
        text: `${fireRoom.floor}층 ${fireRoom.name}에서 불이 나 가스가 복도·계단으로 퍼지는 중이에요! (${params.treatmentStartSec}초에 정화 시작)`,
      };
    }
    if (maxCoNow < params.coWarnThreshold * 0.65 && maxSo2Now < params.so2WarnThreshold * 0.65) {
      return {
        stage: '3단계 · 안전 회복!',
        tone: 'bg-[#ECFDF5] border-[#6EE7B7] text-[#065F46]',
        text: `유독가스가 대부분 정화되고 창문·환풍기로 빠져나갔어요! 아래 그래프에서 ‘정화 안 함(점선)’과 비교해 보세요.`,
      };
    }
    return {
      stage: '2단계 · 진압 및 정화 중',
      tone: 'bg-[#F0FDFA] border-[#5EEAD4] text-[#115E59]',
      text: `불을 끄면서 CO(촉매 산화)·SO₂(중화) 정화 장치가 돌아가고 있어요! 붉은 구름이 점점 옅어지며 파랑(안전)으로 바뀝니다.`,
    };
  }, [currentTime, fireRoom, params, treatmentBothOn, maxCoNow, maxSo2Now]);

  const updateParams = (patch: Partial<SimulationParams>) => {
    setParams((prev) => ({...prev, ...patch}));
  };

  const updateTreatment = (patch: Partial<SimulationParams['treatment']>) => {
    setParams((prev) => ({...prev, treatment: {...prev.treatment, ...patch}}));
  };

  const updateSensor = (id: string, patch: Partial<SensorConfig>) => {
    setSensors((prev) => prev.map((s) => (s.id === id ? {...s, ...patch} : s)));
  };

  const addSensorToRoom = (roomId: string, gas: GasType) => {
    const existingCount = sensors.filter((s) => s.gas === gas).length + 1;
    const id = `S-${gas}-${Date.now().toString(36).slice(-3)}-${existingCount}`;
    const label = `${gas === 'CO' ? 'CO' : 'SO₂'}-${String(existingCount).padStart(2, '0')}`;
    setSensors((prev) => [
      ...prev,
      {
        id,
        label,
        roomId,
        gas,
        enabled: true,
        baselineCurrentUa: gas === 'CO' ? 0.2 : 0.15,
        sensitivityUaPerPpm: gas === 'CO' ? 0.085 : 0.42,
        anomalyMode: 'none',
      },
    ]);
  };

  const removeSensor = (id: string) => {
    setSensors((prev) => prev.filter((s) => s.id !== id));
    if (movingSensorId === id) setMovingSensorId(null);
  };

  const handleRoomClick = (room: RoomNode) => {
    setSelectedRoomId(room.id);
    if (movingSensorId) {
      updateSensor(movingSensorId, {roomId: room.id});
      setMovingSensorId(null);
      setInteractionTool('inspect');
      return;
    }
    if (interactionTool === 'set_fire') {
      updateParams({fireRoomId: room.id});
      setCurrentFloor(room.floor);
      return;
    }
    if (interactionTool === 'place_sensor') {
      addSensorToRoom(room.id, placeSensorGas);
    }
  };

  const handleResetAll = () => {
    setIsPlaying(false);
    setParams(DEFAULT_PARAMS);
    setSensors(DEFAULT_SENSORS);
    setCurrentFloor(2);
    setSelectedRoomId('F2_B_SCI1');
    setCurrentTime(0);
    setMovingSensorId(null);
    setInteractionTool('inspect');
    setAiAnalysis(null);
    setAiAnalyzedAtSec(null);
    setAiError(null);
  };

  const blindSpotRooms = useMemo(() => {
    return ROOMS.filter((r) => {
      const hasEnabledSensor = sensors.some((s) => s.roomId === r.id && s.enabled);
      if (hasEnabledSensor) return false;
      const co = currentSnapshot.co[r.id] ?? 0;
      const so2 = currentSnapshot.so2[r.id] ?? 0;
      return co >= params.coWarnThreshold || so2 >= params.so2WarnThreshold;
    });
  }, [sensors, currentSnapshot, params.coWarnThreshold, params.so2WarnThreshold]);

  const anomalySensorLabels = useMemo(() => {
    return sensors
      .filter((s) => currentSnapshot.sensors[s.id]?.status === 'anomaly')
      .map((s) => s.label);
  }, [sensors, currentSnapshot]);

  const handleRunAiAnalysis = async () => {
    setAiDrawerOpen(true);
    setAiLoading(true);
    setAiError(null);

    try {
      const topCoRooms = [...ROOMS]
        .map((r) => ({
          roomName: r.name,
          floor: r.floor,
          ppm: Number((currentSnapshot.co[r.id] ?? 0).toFixed(2)),
          baselinePpm: Number((currentSnapshot.baselineCo[r.id] ?? 0).toFixed(2)),
          deltaPpm: Number(((currentSnapshot.co[r.id] ?? 0) - (prevSnapshot.co[r.id] ?? 0)).toFixed(2)),
          hasSensor: sensors.some((s) => s.roomId === r.id && s.enabled && s.gas === 'CO'),
        }))
        .sort((a, b) => b.ppm - a.ppm)
        .slice(0, 6);

      const topSo2Rooms = [...ROOMS]
        .map((r) => ({
          roomName: r.name,
          floor: r.floor,
          ppm: Number((currentSnapshot.so2[r.id] ?? 0).toFixed(3)),
          baselinePpm: Number((currentSnapshot.baselineSo2[r.id] ?? 0).toFixed(3)),
          deltaPpm: Number(((currentSnapshot.so2[r.id] ?? 0) - (prevSnapshot.so2[r.id] ?? 0)).toFixed(3)),
          hasSensor: sensors.some((s) => s.roomId === r.id && s.enabled && s.gas === 'SO2'),
        }))
        .sort((a, b) => b.ppm - a.ppm)
        .slice(0, 6);

      const floorAverages = FLOORS.map((f) => {
        const fRooms = getRoomsByFloor(f);
        return {
          floor: f,
          coPpm: Number((fRooms.reduce((a, r) => a + (currentSnapshot.co[r.id] ?? 0), 0) / fRooms.length).toFixed(2)),
          so2Ppm: Number((fRooms.reduce((a, r) => a + (currentSnapshot.so2[r.id] ?? 0), 0) / fRooms.length).toFixed(3)),
          baselineCoPpm: Number(
            (fRooms.reduce((a, r) => a + (currentSnapshot.baselineCo[r.id] ?? 0), 0) / fRooms.length).toFixed(2),
          ),
          baselineSo2Ppm: Number(
            (fRooms.reduce((a, r) => a + (currentSnapshot.baselineSo2[r.id] ?? 0), 0) / fRooms.length).toFixed(3),
          ),
        };
      });

      const payload = {
        simTimeSec: currentSnapshot.t,
        prevTimeSec: prevSnapshot.t,
        fireRoomName: fireRoom.name,
        fireFloor: fireRoom.floor,
        coEnabled: params.coEnabled,
        so2Enabled: params.so2Enabled,
        coGenRate: params.coGenRate,
        so2GenRate: params.so2GenRate,
        ventilationLevel: VENTILATION_COEFF[params.ventilation].label,
        thresholds: {
          coWarn: params.coWarnThreshold,
          coDanger: params.coDangerThreshold,
          so2Warn: params.so2WarnThreshold,
          so2Danger: params.so2DangerThreshold,
        },
        topCoRooms,
        topSo2Rooms,
        blindSpotHighRisk: blindSpotRooms.slice(0, 6).map((r) => ({
          roomName: r.name,
          floor: r.floor,
          coPpm: Number((currentSnapshot.co[r.id] ?? 0).toFixed(2)),
          so2Ppm: Number((currentSnapshot.so2[r.id] ?? 0).toFixed(3)),
        })),
        sensors: sensors.map((s) => {
          const r = currentSnapshot.sensors[s.id];
          const pr = prevSnapshot.sensors[s.id];
          return {
            id: s.label,
            label: s.label,
            roomName: r?.roomName ?? s.roomId,
            floor: r?.floor ?? 0,
            gas: s.gas,
            enabled: s.enabled,
            anomalyInjected: s.anomalyMode !== 'none',
            truePpm: Number((r?.truePpm ?? 0).toFixed(3)),
            measuredCurrentUa: Number((r?.measuredCurrentUa ?? 0).toFixed(3)),
            baselineCurrentUa: s.baselineCurrentUa,
            sensitivityUaPerPpm: s.sensitivityUaPerPpm,
            estimatedPpm: Number((r?.estimatedPpm ?? 0).toFixed(3)),
            prevEstimatedPpm: Number((pr?.estimatedPpm ?? 0).toFixed(3)),
            deltaPpm: Number(((r?.estimatedPpm ?? 0) - (pr?.estimatedPpm ?? 0)).toFixed(3)),
            status: r?.status ?? 'inactive',
          };
        }),
        treatment: {
          coCatalystActive: params.treatment.coCatalystActive && currentSnapshot.t >= params.treatmentStartSec,
          coEfficiency: params.treatment.coEfficiency,
          coTotalRemovedPpmEq: Number(currentSnapshot.coRemovedRoomEq.toFixed(1)),
          co2TotalGeneratedPpmEq: Number(currentSnapshot.co2GeneratedRoomEq.toFixed(1)),
          so2ScrubberActive: params.treatment.so2ScrubberActive && currentSnapshot.t >= params.treatmentStartSec,
          so2Efficiency: params.treatment.so2Efficiency,
          so2TotalCapturedPpmEq: Number(currentSnapshot.so2CapturedRoomEq.toFixed(2)),
          absorbentRemainingPct: Number(currentSnapshot.absorbentRemainingPct.toFixed(1)),
          estimatedPh: Number(currentSnapshot.absorbentPh.toFixed(2)),
          scope: params.treatment.scope === 'all_floors' ? '건물 전체' : '불 난 곳 주변',
        },
        floorAverages,
      };

      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(payload),
      });

      const body = await res.json();
      if (!res.ok) {
        throw new Error(body.error || 'AI 분석 서버 응답 오류');
      }

      setAiAnalysis(body.analysis);
      setAiAnalyzedAtSec(body.analyzedAtSec);
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : '알 수 없는 오류가 발생했습니다.');
    } finally {
      setAiLoading(false);
    }
  };

  const activeTabSensor =
    sensors.find((s) => s.gas === chartGasTab && s.roomId === selectedRoomId) ??
    sensors.find((s) => s.gas === chartGasTab && s.enabled) ??
    sensors.find((s) => s.gas === chartGasTab);

  const selectedRoomCo = currentSnapshot.co[selectedRoomId] ?? 0;
  const selectedRoomSo2 = currentSnapshot.so2[selectedRoomId] ?? 0;
  const selectedRoomBaseCo = currentSnapshot.baselineCo[selectedRoomId] ?? 0;
  const selectedRoomBaseSo2 = currentSnapshot.baselineSo2[selectedRoomId] ?? 0;
  const selectedRoomRisk = classifyRoomRisk(selectedRoomCo, selectedRoomSo2, params, 'COMBINED');

  return (
    <div className="min-h-screen lg:h-screen flex flex-col lg:overflow-hidden bg-[#F4F7FB] text-[#0F172A]">
      {/* Clean Award-Grade 2-Tab Header */}
      <header className="no-print shrink-0 bg-white/95 backdrop-blur-xs border-b border-[#E2E8F0] px-5 h-14 flex items-center justify-between gap-4 z-20">
        <button
          type="button"
          onClick={() => setActiveTab('lab')}
          className="text-[15px] font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0"
        >
          School Safety Lab
        </button>

        <nav className="flex items-center gap-1 bg-[#F1F5F9] p-1 rounded-xl" aria-label="실험실 메뉴">
          <button
            type="button"
            onClick={() => setActiveTab('lab')}
            className={`px-4 py-1.5 text-xs rounded-lg whitespace-nowrap transition-all ${
              activeTab === 'lab'
                ? 'bg-white text-[#0F172A] font-bold shadow-xs'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            실험하기
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('learn')}
            className={`px-4 py-1.5 text-xs rounded-lg whitespace-nowrap transition-all ${
              activeTab === 'learn'
                ? 'bg-white text-[#0F766E] font-bold shadow-xs'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            원리 · 보고서
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="px-3 py-1.5 rounded-xl text-xs font-medium text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] whitespace-nowrap flex items-center gap-1 transition-colors"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            사용법
          </button>
          <button
            type="button"
            onClick={() => void handleRunAiAnalysis()}
            disabled={aiLoading}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#0F172A] text-white hover:bg-[#1E293B] disabled:opacity-50 whitespace-nowrap flex items-center gap-1.5 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {aiLoading ? '정리 중...' : 'AI 해설'}
          </button>
        </div>
      </header>

      {/* Playback & Action Strip (shown on 실험하기 only so 원리·보고서 stays serene and uncluttered) */}
      {activeTab === 'lab' && (
      <div className="no-print shrink-0 bg-white/95 border-b border-[#E2E8F0] px-4 py-1.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (currentTime >= params.durationSec) setCurrentTime(0);
              setIsPlaying((p) => !p);
            }}
            className={`px-3 py-1 rounded-md text-xs font-semibold text-white flex items-center gap-1 whitespace-nowrap shadow-2xs ${
              isPlaying ? 'bg-[#D97706] hover:bg-[#B45309]' : 'bg-[#2563EB] hover:bg-[#1D4ED8]'
            }`}
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isPlaying ? '멈추기' : '시작'}
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setCurrentTime((t) => Math.max(0, t - 10));
            }}
            className="px-2 py-1 rounded-md text-xs border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9]"
            title="10초 뒤로"
          >
            <StepBack className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setCurrentTime((t) => Math.min(params.durationSec, t + 10));
            }}
            className="px-2 py-1 rounded-md text-xs border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9]"
            title="10초 앞으로"
          >
            <StepForward className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleResetAll}
            className="px-2 py-1 rounded-md text-xs border border-[#CBD5E1] bg-white text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] flex items-center gap-1 whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3" />
            처음으로
          </button>
        </div>

        <div className="flex-1 min-w-[180px] max-w-md flex items-center gap-2">
          <span className="font-mono tabular-nums text-xs font-bold text-[#1D4ED8] whitespace-nowrap w-12">
            {currentTime}초
          </span>
          <input
            type="range"
            aria-label="시간 이동"
            min={0}
            max={params.durationSec}
            step={1}
            value={currentTime}
            onChange={(e) => {
              setIsPlaying(false);
              setCurrentTime(Number(e.target.value));
            }}
            className="lab-slider flex-1"
          />
          <span className="font-mono tabular-nums text-[11px] text-[#64748B] whitespace-nowrap">
            / {params.durationSec}초
          </span>
          <select
            aria-label="속도"
            value={playbackSpeed}
            onChange={(e) => setPlaybackSpeed(Number(e.target.value))}
            className="border border-[#CBD5E1] rounded-sm bg-white px-1 py-0.5 text-[11px]"
          >
            <option value={1}>천천히</option>
            <option value={3}>보통</option>
            <option value={6}>빠르게</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              const order: VentilationLevel[] = ['closed', 'natural', 'mechanical'];
              const next = order[(order.indexOf(params.ventilation) + 1) % order.length];
              updateParams({ventilation: next});
            }}
            className={`px-2.5 py-1 rounded-md text-xs font-semibold border flex items-center gap-1 whitespace-nowrap transition-colors ${
              params.ventilation === 'mechanical'
                ? 'bg-[#0D9488] text-white border-[#0D9488]'
                : params.ventilation === 'natural'
                  ? 'bg-[#E0F2FE] text-[#0369A1] border-[#38BDF8]'
                  : 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]'
            }`}
          >
            <Wind className="w-3.5 h-3.5" />
            {params.ventilation === 'mechanical'
              ? '환풍기 켜짐'
              : params.ventilation === 'natural'
                ? '창문 열림'
                : '창문 닫힘'}
          </button>

          <button
            type="button"
            onClick={() =>
              updateTreatment({
                coCatalystActive: !treatmentBothOn,
                so2ScrubberActive: !treatmentBothOn,
              })
            }
            className={`px-2.5 py-1 rounded-md text-xs font-semibold border flex items-center gap-1 whitespace-nowrap transition-colors ${
              treatmentBothOn
                ? 'bg-[#0F766E] text-white border-[#0F766E]'
                : 'bg-white text-[#475569] border-[#CBD5E1] hover:bg-[#F1F5F9]'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            {treatmentBothOn ? '정화 장치 켜짐' : '정화 장치 꺼짐'}
          </button>
        </div>
      </div>
      )}

      {/* Main Workspace */}
      <main className={`flex-1 min-h-0 p-2.5 lg:p-3 ${activeTab === 'learn' ? 'overflow-y-auto' : 'lg:overflow-hidden overflow-y-auto'}`}>
        {activeTab === 'lab' && (
          <div className="h-full min-h-0 grid grid-cols-1 lg:grid-cols-[238px_1fr] gap-2.5 lab-view-enter">
            {/* Simple Left Settings */}
            <aside className="border border-[#DCE4EE] bg-white rounded-2xl overflow-hidden flex flex-col min-h-0 shadow-[0_12px_32px_-24px_rgba(15,23,42,0.2)]">
              <div className="px-3.5 py-2.5 bg-gradient-to-r from-[#F8FAFD] to-[#EFF6FF]/60 border-b border-[#E6ECF3] shrink-0">
                <h2 className="text-xs font-bold text-[#0F172A]">실험 설정</h2>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-[#F1F5F9] text-xs">
                <div className="p-3 space-y-1.5">
                  <div className="font-bold text-[#0F172A]">1. 불 난 곳</div>
                  <select
                    aria-label="불 난 곳"
                    value={params.fireRoomId}
                    onChange={(e) => {
                      const id = e.target.value;
                      updateParams({fireRoomId: id});
                      const r = ROOM_MAP[id];
                      if (r) {
                        setCurrentFloor(r.floor);
                        setSelectedRoomId(r.id);
                      }
                    }}
                    className="w-full border border-[#CBD5E1] rounded-md bg-white px-2 py-1.5 text-xs"
                  >
                    {FLOORS.map((f) => (
                      <optgroup key={f} label={`${f}층`}>
                        {getRoomsByFloor(f).map((r) => (
                          <option key={r.id} value={r.id}>
                            {f}층 · {r.name}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>

                <div className="p-3 space-y-2.5">
                  <div className="font-bold text-[#0F172A]">2. 가스 세기</div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="flex items-center gap-1.5 font-semibold text-[#B91C1C]">
                        <input
                          type="checkbox"
                          checked={params.coEnabled}
                          onChange={(e) => updateParams({coEnabled: e.target.checked})}
                          className="accent-[#DC2626]"
                        />
                        일산화탄소 (CO)
                      </label>
                      <span className="text-[11px] font-semibold text-[#B91C1C]">
                        {params.coEnabled ? getStrengthLabel(params.coGenRate, 800, 2000) : '없음'}
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label="일산화탄소 세기"
                      disabled={!params.coEnabled}
                      min={200}
                      max={3000}
                      step={100}
                      value={params.coGenRate}
                      onChange={(e) => updateParams({coGenRate: Number(e.target.value)})}
                      className="lab-slider w-full disabled:opacity-40"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="flex items-center gap-1.5 font-semibold text-[#B45309]">
                        <input
                          type="checkbox"
                          checked={params.so2Enabled}
                          onChange={(e) => updateParams({so2Enabled: e.target.checked})}
                          className="accent-[#D97706]"
                        />
                        이산화황 (SO₂)
                      </label>
                      <span className="text-[11px] font-semibold text-[#B45309]">
                        {params.so2Enabled ? getStrengthLabel(params.so2GenRate, 50, 150) : '없음'}
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label="이산화황 세기"
                      disabled={!params.so2Enabled}
                      min={10}
                      max={250}
                      step={5}
                      value={params.so2GenRate}
                      onChange={(e) => updateParams({so2GenRate: Number(e.target.value)})}
                      className="lab-slider w-full disabled:opacity-40"
                    />
                  </div>
                </div>

                <div className="p-3 space-y-1.5">
                  <div className="font-bold text-[#0F172A]">3. 진압·정화 시작</div>
                  <select
                    aria-label="정화 시작 시간"
                    value={params.treatmentStartSec}
                    onChange={(e) => updateParams({treatmentStartSec: Number(e.target.value)})}
                    className="w-full border border-[#CBD5E1] rounded-md px-2 py-1 text-[11.5px] bg-white"
                  >
                    <option value={0}>불 나자마자 바로 (0초)</option>
                    <option value={30}>30초 뒤 시작</option>
                    <option value={45}>45초 뒤 시작 (추천)</option>
                    <option value={60}>60초 뒤 시작</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setActiveTab('learn')}
                    className="w-full mt-1 py-1 text-[11px] font-semibold text-[#0F766E] bg-[#F0FDFA] border border-[#99F6E4] rounded-md hover:bg-[#CCFBF1]"
                  >
                    정화 화학 반응 자세히 보기 →
                  </button>
                </div>

                <div className="p-3 space-y-1.5">
                  <div className="font-bold text-[#0F172A]">4. 센서 ({sensors.length}개)</div>
                  <div className="space-y-1">
                    {sensors.map((s) => {
                      const reading = currentSnapshot.sensors[s.id];
                      const room = ROOM_MAP[s.roomId];
                      const statusColor = !s.enabled
                        ? 'text-[#64748B]'
                        : reading?.status === 'anomaly'
                          ? 'text-[#7C3AED]'
                          : reading?.status === 'danger'
                            ? 'text-[#DC2626]'
                            : reading?.status === 'warn'
                              ? 'text-[#D97706]'
                              : 'text-[#2563EB]';
                      return (
                        <div
                          key={s.id}
                          className="px-2 py-1 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-1"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={s.enabled}
                              aria-label={`${s.label} 켜기/끄기`}
                              onChange={(e) => updateSensor(s.id, {enabled: e.target.checked})}
                              className="accent-[#2563EB]"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (room) {
                                  setCurrentFloor(room.floor);
                                  setSelectedRoomId(room.id);
                                }
                              }}
                              className="font-mono font-semibold text-[11px] text-[#0F172A] hover:text-[#2563EB] truncate"
                            >
                              {s.label}
                            </button>
                            <span className={`text-[10px] font-mono tabular-nums font-semibold shrink-0 ${statusColor}`}>
                              {s.enabled ? `${(reading?.estimatedPpm ?? 0).toFixed(s.gas === 'CO' ? 0 : 1)}` : '꺼짐'}
                            </span>
                          </div>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              title="다른 방으로 옮기기"
                              onClick={() => {
                                setMovingSensorId(s.id);
                                setInteractionTool('place_sensor');
                              }}
                              className="p-0.5 text-[#64748B] hover:text-[#2563EB]"
                            >
                              <ArrowLeftRight className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              title="삭제"
                              onClick={() => removeSensor(s.id)}
                              className="p-0.5 text-[#64748B] hover:text-[#DC2626]"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </aside>

            {/* Right Single-Viewport Stage */}
            <div className="flex flex-col gap-2 min-w-0 min-h-0">
              {/* Live Plain-Korean Story Narration Banner + Emergency Phone Alert Trigger! */}
              <div className={`shrink-0 border rounded-2xl px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs shadow-[0_6px_20px_-16px_rgba(15,23,42,0.18)] ${story.tone}`}>
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-bold whitespace-nowrap">{story.stage}</span>
                  <span className="truncate">{story.text}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setAlertPhoneOpen(true)}
                    className={`px-3 py-1 rounded-xl text-[11px] font-bold flex items-center gap-1 whitespace-nowrap transition-all shadow-xs ${
                      isDangerNow
                        ? 'bg-[#DC2626] text-white hover:bg-[#B91C1C]'
                        : 'bg-white text-[#B91C1C] border border-[#FCA5A5] hover:bg-[#FEF2F2]'
                    }`}
                  >
                    <Bell className="w-3 h-3" />
                    경보 문자 · 사이렌
                  </button>
                </div>
              </div>

              {/* Interactive Floorplan */}
              <div className="flex-1 min-h-[290px] lg:min-h-0">
                <FloorplanMap
                  floor={currentFloor}
                  onFloorChange={setCurrentFloor}
                  snapshot={currentSnapshot}
                  params={params}
                  sensors={sensors}
                  selectedRoomId={selectedRoomId}
                  onRoomClick={handleRoomClick}
                  mapMode={mapMode}
                  onMapModeChange={setMapMode}
                  interactionTool={interactionTool}
                  onInteractionToolChange={setInteractionTool}
                  placeSensorGas={placeSensorGas}
                  onPlaceSensorGasChange={setPlaceSensorGas}
                  showBaselineOnMap={showBaselineOnMap}
                  onToggleBaselineOnMap={() => setShowBaselineOnMap((v) => !v)}
                  movingSensorId={movingSensorId}
                  onCancelMove={() => setMovingSensorId(null)}
                  onStartMoveSensor={(sensorId) => setMovingSensorId(sensorId)}
                  onToggleSensorEnabled={(sensorId, enabled) => updateSensor(sensorId, {enabled})}
                  onOpenSensorInLab={(sensorId) => {
                    setSelectedSensorId(sensorId);
                    setActiveTab('learn');
                    window.setTimeout(() => {
                      document.getElementById('stage-basics')?.scrollIntoView({behavior: 'smooth'});
                    }, 80);
                  }}
                />
              </div>

              {/* Compact Bottom Charts + Selected Room */}
              <div className="lg:h-[164px] shrink-0 grid grid-cols-1 md:grid-cols-3 lg:grid-cols-[1fr_1fr_268px] gap-2.5">
                <ScientificLineChart
                  compact
                  height={116}
                  title={`${selectedRoom.name} · 정화 함 vs 안 함 (${chartGasTab === 'CO' ? 'CO' : 'SO₂'})`}
                  unit="ppm"
                  times={times}
                  currentTime={currentTime}
                  series={[
                    {
                      id: 'c-treat',
                      label: '정화 함 (파랑→안전)',
                      color: '#0D9488',
                      values: snapshots.map((s) =>
                        chartGasTab === 'CO' ? (s.co[selectedRoomId] ?? 0) : (s.so2[selectedRoomId] ?? 0),
                      ),
                    },
                    {
                      id: 'c-base',
                      label: '정화 안 함',
                      color: '#DC2626',
                      dashed: true,
                      values: snapshots.map((s) =>
                        chartGasTab === 'CO'
                          ? (s.baselineCo[selectedRoomId] ?? 0)
                          : (s.baselineSo2[selectedRoomId] ?? 0),
                      ),
                    },
                  ]}
                  thresholds={[
                    {
                      value: chartGasTab === 'CO' ? params.coDangerThreshold : params.so2DangerThreshold,
                      label: '위험선',
                      color: '#DC2626',
                    },
                  ]}
                  treatmentStartSec={params.treatmentStartSec}
                />

                <ScientificLineChart
                  compact
                  height={116}
                  title={`센서 속 전류 크기 (${activeTabSensor?.label ?? chartGasTab})`}
                  unit="μA"
                  times={times}
                  currentTime={currentTime}
                  series={
                    activeTabSensor
                      ? [
                          {
                            id: 'i-meas',
                            label: '센서 전류',
                            color: '#2563EB',
                            values: snapshots.map((s) => s.sensors[activeTabSensor.id]?.measuredCurrentUa ?? 0),
                          },
                        ]
                      : []
                  }
                  treatmentStartSec={params.treatmentStartSec}
                  caption="가스가 줄면 전류도 함께 내려가요"
                />

                <div className="border border-[#DCE4EE] bg-white rounded-2xl p-3 flex flex-col justify-between shadow-[0_10px_28px_-22px_rgba(15,23,42,0.2)]">
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-[#0F172A] truncate">
                        {selectedRoom.floor}층 {selectedRoom.name}
                      </span>
                      <span
                        className={`text-[10.5px] font-bold px-1.5 py-0.5 rounded-sm shrink-0 ${
                          selectedRoomRisk === 'danger'
                            ? 'bg-[#FEE2E2] text-[#B91C1C]'
                            : selectedRoomRisk === 'warn'
                              ? 'bg-[#FEF3C7] text-[#B45309]'
                              : 'bg-[#E0F2FE] text-[#0369A1]'
                        }`}
                      >
                        {getRiskLabelKo(selectedRoomRisk)}
                      </span>
                    </div>

                    <div className="mt-1.5 grid grid-cols-2 gap-1.5 font-mono tabular-nums text-[11px]">
                      <button
                        type="button"
                        onClick={() => setChartGasTab('CO')}
                        className={`text-left px-2 py-1 rounded-md border ${
                          chartGasTab === 'CO'
                            ? 'bg-[#FEF2F2] border-[#FCA5A5]'
                            : 'bg-[#F8FAFC] border-[#E2E8F0]'
                        }`}
                      >
                        <div className="text-[9.5px] font-sans text-[#64748B]">CO 농도</div>
                        <div className="font-bold text-[#B91C1C]">{selectedRoomCo.toFixed(1)} ppm</div>
                        <div className="text-[9px] text-[#64748B]">미정화 {selectedRoomBaseCo.toFixed(0)}</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setChartGasTab('SO2')}
                        className={`text-left px-2 py-1 rounded-md border ${
                          chartGasTab === 'SO2'
                            ? 'bg-[#FFFBEB] border-[#FCD34D]'
                            : 'bg-[#F8FAFC] border-[#E2E8F0]'
                        }`}
                      >
                        <div className="text-[9.5px] font-sans text-[#64748B]">SO₂ 농도</div>
                        <div className="font-bold text-[#B45309]">{selectedRoomSo2.toFixed(2)} ppm</div>
                        <div className="text-[9px] text-[#64748B]">미정화 {selectedRoomBaseSo2.toFixed(1)}</div>
                      </button>
                    </div>
                  </div>

                  <div className="mt-1.5 flex items-center justify-between gap-1 text-[10.5px]">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => updateParams({fireRoomId: selectedRoom.id})}
                        className="px-2 py-1 rounded-sm border border-[#FCA5A5] text-[#B91C1C] bg-[#FEF2F2] hover:bg-[#FEE2E2] whitespace-nowrap"
                      >
                        여기에 불 내기
                      </button>
                      <button
                        type="button"
                        onClick={() => addSensorToRoom(selectedRoom.id, chartGasTab)}
                        className="px-2 py-1 rounded-sm border border-[#93C5FD] text-[#1D4ED8] bg-[#EFF6FF] hover:bg-[#DBEAFE] whitespace-nowrap"
                      >
                        센서 놓기
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('learn')}
                      className="text-[10px] font-semibold text-[#0F766E] hover:underline whitespace-nowrap"
                    >
                      원리 보기 →
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'learn' && (
          <LearnAndReportView
            snapshots={snapshots}
            currentTime={currentTime}
            params={params}
            sensors={sensors}
            selectedSensorId={selectedSensorId}
            onSelectSensorId={setSelectedSensorId}
            onUpdateSensor={updateSensor}
            onUpdateParams={updateParams}
            onUpdateTreatment={updateTreatment}
            aiAnalysis={aiAnalysis}
            aiAnalyzedAtSec={aiAnalyzedAtSec}
          />
        )}
      </main>

      {/* First-Time Quick Start Guide */}
      <QuickStartModal open={guideOpen} onClose={closeGuide} />

      {/* Interactive Korean Emergency Alert Smartphone Modal with Siren */}
      <EmergencyPhoneAlert
        modal
        open={alertPhoneOpen}
        onClose={() => setAlertPhoneOpen(false)}
        locationLabel={`${fireRoom.floor}층 ${fireRoom.name}`}
        shelterLabel="운동장 · 미봉홀 방향 (바람 반대쪽 대피소)"
        coPpm={maxCoNow > 1 ? maxCoNow : 45}
        so2Ppm={maxSo2Now > 0.1 ? maxSo2Now : 2.6}
        isDanger={isDangerNow}
        autoStartSiren={true}
      />

      {/* Slide-over AI Analysis Drawer */}
      {aiDrawerOpen && (
        <div className="no-print fixed inset-0 z-40 flex justify-end bg-slate-900/25 backdrop-blur-[1px]">
          <div className="w-full max-w-xl bg-white h-full shadow-xl border-l border-[#CBD5E1] flex flex-col lab-view-enter">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#E2E8F0] bg-gradient-to-r from-[#EFF6FF] to-white">
              <div className="text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#2563EB]" />
                AI 실험 결과 해설
              </div>
              <button
                type="button"
                aria-label="닫기"
                onClick={() => setAiDrawerOpen(false)}
                className="p-1 rounded-md text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3">
              <AiAnalysisPanel
                analysis={aiAnalysis}
                analyzedAtSec={aiAnalyzedAtSec}
                currentTime={currentTime}
                loading={aiLoading}
                error={aiError}
                onRunAnalysis={() => void handleRunAiAnalysis()}
                blindSpotNames={blindSpotRooms.map((r) => `${r.floor}F ${r.name}`)}
                anomalySensorLabels={anomalySensorLabels}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
