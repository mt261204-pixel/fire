import {EDGES, ROOMS, ROOM_MAP} from '../data/schoolLayout';
import type {
  GasType,
  SensorConfig,
  SensorReading,
  SimulationParams,
  TimeSnapshot,
  VentilationLevel,
} from '../types/lab';

export const VENTILATION_COEFF: Record<VentilationLevel, {lambda: number; label: string; desc: string}> = {
  closed: {lambda: 0.0015, label: '밀폐(환기 최소화)', desc: '창문 닫힘 · λ = 0.0015 s⁻¹'},
  natural: {lambda: 0.0085, label: '자연환기(창문 개방)', desc: '교차 자연환기 · λ = 0.0085 s⁻¹'},
  mechanical: {lambda: 0.022, label: '기계환기(배기 팬)', desc: '강제 배기 작동 · λ = 0.0220 s⁻¹'},
};

export const DEFAULT_SENSORS: SensorConfig[] = [
  {
    id: 'S-CO-1',
    label: 'CO-01',
    roomId: 'F2_B_SCI1',
    gas: 'CO',
    enabled: true,
    baselineCurrentUa: 0.2,
    sensitivityUaPerPpm: 0.085,
    anomalyMode: 'none',
  },
  {
    id: 'S-SO2-1',
    label: 'SO₂-01',
    roomId: 'F2_B_SCI1',
    gas: 'SO2',
    enabled: true,
    baselineCurrentUa: 0.15,
    sensitivityUaPerPpm: 0.42,
    anomalyMode: 'none',
  },
  {
    id: 'S-CO-2',
    label: 'CO-02',
    roomId: 'F2_B_CORR',
    gas: 'CO',
    enabled: true,
    baselineCurrentUa: 0.2,
    sensitivityUaPerPpm: 0.085,
    anomalyMode: 'none',
  },
  {
    id: 'S-SO2-2',
    label: 'SO₂-02',
    roomId: 'F2_BRIDGE',
    gas: 'SO2',
    enabled: true,
    baselineCurrentUa: 0.15,
    sensitivityUaPerPpm: 0.42,
    anomalyMode: 'none',
  },
  {
    id: 'S-CO-3',
    label: 'CO-03',
    roomId: 'F3_B_CORR',
    gas: 'CO',
    enabled: true,
    baselineCurrentUa: 0.2,
    sensitivityUaPerPpm: 0.085,
    anomalyMode: 'none',
  },
  {
    id: 'S-SO2-3',
    label: 'SO₂-03',
    roomId: 'F2_C_CORR',
    gas: 'SO2',
    enabled: true,
    baselineCurrentUa: 0.15,
    sensitivityUaPerPpm: 0.42,
    anomalyMode: 'none',
  },
];

export const DEFAULT_PARAMS: SimulationParams = {
  fireRoomId: 'F2_B_SCI1',
  coEnabled: true,
  so2Enabled: true,
  // Scaled so gas spreads clearly in 0..45s, then visibly purifies to safe blue after treatment turns on!
  coGenRate: 1500,
  so2GenRate: 105,
  durationSec: 180,
  ventilation: 'natural',
  coWarnThreshold: 35,
  coDangerThreshold: 100,
  so2WarnThreshold: 2,
  so2DangerThreshold: 5,
  sensorNoiseEnabled: true,
  treatmentStartSec: 45,
  treatment: {
    coCatalystActive: true,
    coEfficiency: 0.9,
    coRateCoeff: 0.088,
    so2ScrubberActive: true,
    so2Efficiency: 0.92,
    so2RateCoeff: 0.095,
    so2AbsorbentMaxCapacity: 240,
    scope: 'all_floors',
  },
};

/** Deterministic micro-wave for reproducible sensor noise */
function pseudoNoise(t: number, sensorIndex: number): number {
  return Math.sin(t * 0.73 + sensorIndex * 2.17) * 0.6 + Math.sin(t * 1.91 + sensorIndex * 0.83) * 0.4;
}

/** Electrochemical sensor linear model: I = I0 + S * C (+ optional noise/fault) */
export function computeSensorReading(
  sensor: SensorConfig,
  sensorIndex: number,
  t: number,
  coMap: Record<string, number>,
  so2Map: Record<string, number>,
  baselineCoMap: Record<string, number>,
  baselineSo2Map: Record<string, number>,
  params: SimulationParams,
): SensorReading {
  const room = ROOM_MAP[sensor.roomId];
  const truePpm = sensor.gas === 'CO' ? (coMap[sensor.roomId] ?? 0) : (so2Map[sensor.roomId] ?? 0);
  const baselineTruePpm =
    sensor.gas === 'CO' ? (baselineCoMap[sensor.roomId] ?? 0) : (baselineSo2Map[sensor.roomId] ?? 0);

  const idealCurrentUa = sensor.baselineCurrentUa + sensor.sensitivityUaPerPpm * truePpm;

  if (!sensor.enabled) {
    return {
      sensorId: sensor.id,
      label: sensor.label,
      roomId: sensor.roomId,
      roomName: room ? room.name : sensor.roomId,
      floor: room ? room.floor : 0,
      gas: sensor.gas,
      enabled: false,
      anomalyMode: sensor.anomalyMode,
      truePpm,
      baselineTruePpm,
      measuredCurrentUa: 0,
      idealCurrentUa,
      estimatedPpm: 0,
      status: 'inactive',
    };
  }

  let noiseUa = 0;
  if (params.sensorNoiseEnabled) {
    const scale = sensor.gas === 'CO' ? 0.08 : 0.06;
    noiseUa = pseudoNoise(t, sensorIndex) * scale;
  }

  let faultUa = 0;
  if (sensor.anomalyMode === 'drift_high') {
    faultUa = (sensor.gas === 'CO' ? 2.4 : 1.1) + t * 0.025;
  } else if (sensor.anomalyMode === 'noise_spike') {
    faultUa = t % 18 < 4 ? (sensor.gas === 'CO' ? 6.5 : 2.1) : 0;
  }

  const measuredCurrentUa = Math.max(0, idealCurrentUa + noiseUa + faultUa);
  const estimatedPpm = Math.max(0, (measuredCurrentUa - sensor.baselineCurrentUa) / sensor.sensitivityUaPerPpm);

  const warn = sensor.gas === 'CO' ? params.coWarnThreshold : params.so2WarnThreshold;
  const danger = sensor.gas === 'CO' ? params.coDangerThreshold : params.so2DangerThreshold;

  const deviation = Math.abs(estimatedPpm - truePpm);
  const anomalyThreshold = sensor.gas === 'CO' ? 18 : 1.4;

  let status: SensorReading['status'] = 'normal';
  if (sensor.anomalyMode !== 'none' && deviation > anomalyThreshold) {
    status = 'anomaly';
  } else if (estimatedPpm >= danger) {
    status = 'danger';
  } else if (estimatedPpm >= warn) {
    status = 'warn';
  }

  return {
    sensorId: sensor.id,
    label: sensor.label,
    roomId: sensor.roomId,
    roomName: room ? room.name : sensor.roomId,
    floor: room ? room.floor : 0,
    gas: sensor.gas,
    enabled: true,
    anomalyMode: sensor.anomalyMode,
    truePpm,
    baselineTruePpm,
    measuredCurrentUa,
    idealCurrentUa,
    estimatedPpm,
    status,
  };
}

function getFireNeighborSet(fireRoomId: string): Set<string> {
  const set = new Set<string>([fireRoomId]);
  for (const edge of EDGES) {
    if (edge.kind === 'wall_leak') continue;
    if (edge.from === fireRoomId) set.add(edge.to);
    if (edge.to === fireRoomId) set.add(edge.from);
  }
  return set;
}

/**
 * Full deterministic simulation run (t = 0 .. durationSec)
 * Runs TWO parallel coupled ODE systems:
 *  - baselineCo / baselineSo2 (정화 안 함 · 비교 기준)
 *  - co / so2 (화재 진압 및 기체별 정화 가동)
 */
export function runSimulation(params: SimulationParams, sensors: SensorConfig[]): TimeSnapshot[] {
  const dt = 1.0;
  const subSteps = 2;
  const h = dt / subSteps;
  const lambdaVent = VENTILATION_COEFF[params.ventilation].lambda;
  const fireZoneSet = getFireNeighborSet(params.fireRoomId);

  const co: Record<string, number> = {};
  const so2: Record<string, number> = {};
  const baselineCo: Record<string, number> = {};
  const baselineSo2: Record<string, number> = {};

  for (const r of ROOMS) {
    co[r.id] = 0;
    so2[r.id] = 0;
    baselineCo[r.id] = 0;
    baselineSo2[r.id] = 0;
  }

  let co2GeneratedRoomEq = 0;
  let coRemovedRoomEq = 0;
  let so2CapturedRoomEq = 0;
  let absorbentRemaining = params.treatment.so2AbsorbentMaxCapacity;

  const snapshots: TimeSnapshot[] = [];

  const captureSnapshot = (t: number) => {
    const capPct =
      params.treatment.so2AbsorbentMaxCapacity > 0
        ? Math.max(0, Math.min(100, (absorbentRemaining / params.treatment.so2AbsorbentMaxCapacity) * 100))
        : 0;
    const absorbentPh = 6.5 + 5.5 * (capPct / 100);

    const sensorReadings: Record<string, SensorReading> = {};
    sensors.forEach((s, idx) => {
      sensorReadings[s.id] = computeSensorReading(s, idx, t, co, so2, baselineCo, baselineSo2, params);
    });

    snapshots.push({
      t,
      co: {...co},
      so2: {...so2},
      baselineCo: {...baselineCo},
      baselineSo2: {...baselineSo2},
      co2GeneratedRoomEq,
      coRemovedRoomEq,
      so2CapturedRoomEq,
      absorbentRemainingPct: capPct,
      absorbentPh,
      sensors: sensorReadings,
    });
  };

  captureSnapshot(0);

  const anyTreatmentConfigured = params.treatment.coCatalystActive || params.treatment.so2ScrubberActive;

  for (let t = 1; t <= params.durationSec; t++) {
    const treatmentActiveNow = t >= params.treatmentStartSec;

    for (let step = 0; step < subSteps; step++) {
      const dCo: Record<string, number> = {};
      const dSo2: Record<string, number> = {};
      const dBaseCo: Record<string, number> = {};
      const dBaseSo2: Record<string, number> = {};

      for (const r of ROOMS) {
        dCo[r.id] = -lambdaVent * co[r.id];
        dSo2[r.id] = -lambdaVent * so2[r.id];
        dBaseCo[r.id] = -lambdaVent * baselineCo[r.id];
        dBaseSo2[r.id] = -lambdaVent * baselineSo2[r.id];
      }

      // Source term in selected fire room:
      // Baseline keeps burning slowly to show what happens WITHOUT response;
      // Experiment group tapers fire down after treatment starts (화재 진압 + 정화 과정!)
      const fireRoom = ROOM_MAP[params.fireRoomId];
      if (fireRoom) {
        const rampUp = Math.min(1, t / 10);
        const suppressionFactor =
          treatmentActiveNow && anyTreatmentConfigured
            ? Math.max(0, 1 - (t - params.treatmentStartSec) / 28)
            : 1;

        if (params.coEnabled) {
          const baseSrcCo = (params.coGenRate / fireRoom.volumeM3) * rampUp;
          dBaseCo[fireRoom.id] += baseSrcCo;
          dCo[fireRoom.id] += baseSrcCo * suppressionFactor;
        }
        if (params.so2Enabled) {
          const baseSrcSo2 = (params.so2GenRate / fireRoom.volumeM3) * rampUp;
          dBaseSo2[fireRoom.id] += baseSrcSo2;
          dSo2[fireRoom.id] += baseSrcSo2 * suppressionFactor;
        }
      }

      // Network diffusive exchange along edges
      for (const edge of EDGES) {
        const volA = ROOM_MAP[edge.from].volumeM3;
        const volB = ROOM_MAP[edge.to].volumeM3;

        if (edge.reverseConductance !== undefined) {
          // Directed buoyancy flow (stairwells)
          const fluxUpCo = edge.conductance * Math.max(0, co[edge.from] - co[edge.to] * 0.65);
          const fluxDownCo = edge.reverseConductance * Math.max(0, co[edge.to] - co[edge.from]);
          dCo[edge.from] += (fluxDownCo - fluxUpCo) * (volB / volA);
          dCo[edge.to] += fluxUpCo - fluxDownCo;

          const fluxUpBaseCo =
            edge.conductance * Math.max(0, baselineCo[edge.from] - baselineCo[edge.to] * 0.65);
          const fluxDownBaseCo = edge.reverseConductance * Math.max(0, baselineCo[edge.to] - baselineCo[edge.from]);
          dBaseCo[edge.from] += (fluxDownBaseCo - fluxUpBaseCo) * (volB / volA);
          dBaseCo[edge.to] += fluxUpBaseCo - fluxDownBaseCo;

          const fluxUpSo2 = edge.conductance * Math.max(0, so2[edge.from] - so2[edge.to] * 0.65);
          const fluxDownSo2 = edge.reverseConductance * Math.max(0, so2[edge.to] - so2[edge.from]);
          dSo2[edge.from] += (fluxDownSo2 - fluxUpSo2) * (volB / volA);
          dSo2[edge.to] += fluxUpSo2 - fluxDownSo2;

          const fluxUpBaseSo2 =
            edge.conductance * Math.max(0, baselineSo2[edge.from] - baselineSo2[edge.to] * 0.65);
          const fluxDownBaseSo2 = edge.reverseConductance * Math.max(0, baselineSo2[edge.to] - baselineSo2[edge.from]);
          dBaseSo2[edge.from] += (fluxDownBaseSo2 - fluxUpBaseSo2) * (volB / volA);
          dBaseSo2[edge.to] += fluxUpBaseSo2 - fluxDownBaseSo2;
        } else {
          // Symmetric Fick-like network exchange
          const diffCo = co[edge.to] - co[edge.from];
          dCo[edge.from] += edge.conductance * diffCo;
          dCo[edge.to] -= edge.conductance * diffCo * (volA / volB);

          const diffBaseCo = baselineCo[edge.to] - baselineCo[edge.from];
          dBaseCo[edge.from] += edge.conductance * diffBaseCo;
          dBaseCo[edge.to] -= edge.conductance * diffBaseCo * (volA / volB);

          const diffSo2 = so2[edge.to] - so2[edge.from];
          dSo2[edge.from] += edge.conductance * diffSo2;
          dSo2[edge.to] -= edge.conductance * diffSo2 * (volA / volB);

          const diffBaseSo2 = baselineSo2[edge.to] - baselineSo2[edge.from];
          dBaseSo2[edge.from] += edge.conductance * diffBaseSo2;
          dBaseSo2[edge.to] -= edge.conductance * diffBaseSo2 * (volA / volB);
        }
      }

      // Chemical treatment models (applied ONLY to experiment group, NOT baseline)
      if (treatmentActiveNow) {
        const {coCatalystActive, coEfficiency, coRateCoeff, so2ScrubberActive, so2Efficiency, so2RateCoeff, scope} =
          params.treatment;

        for (const r of ROOMS) {
          const inScope = scope === 'all_floors' || fireZoneSet.has(r.id);
          if (!inScope) continue;

          // CO Catalytic Oxidation: 2CO + O2 -> 2CO2 (1:1 molar CO -> CO2)
          if (coCatalystActive && co[r.id] > 0) {
            const removalRate = coEfficiency * coRateCoeff * co[r.id];
            const removed = Math.min(co[r.id], removalRate * h);
            dCo[r.id] -= removed / h;
            coRemovedRoomEq += removed;
            co2GeneratedRoomEq += removed; // Stoichiometric 2:2 = 1:1
          }

          // SO2 Alkaline Absorption & Neutralization: SO2 + 2NaOH -> Na2SO3 + H2O
          if (so2ScrubberActive && so2[r.id] > 0 && absorbentRemaining > 0.001) {
            const capacityFactor = Math.max(
              0.15,
              Math.min(1, absorbentRemaining / Math.max(1, params.treatment.so2AbsorbentMaxCapacity)),
            );
            const captureRate = so2Efficiency * so2RateCoeff * capacityFactor * so2[r.id];
            const captured = Math.min(so2[r.id], captureRate * h, absorbentRemaining);
            dSo2[r.id] -= captured / h;
            so2CapturedRoomEq += captured;
            absorbentRemaining = Math.max(0, absorbentRemaining - captured * 0.45);
          }
        }
      }

      // Euler integration step
      for (const r of ROOMS) {
        co[r.id] = Math.max(0, Math.min(1200, co[r.id] + dCo[r.id] * h));
        so2[r.id] = Math.max(0, Math.min(120, so2[r.id] + dSo2[r.id] * h));
        baselineCo[r.id] = Math.max(0, Math.min(1200, baselineCo[r.id] + dBaseCo[r.id] * h));
        baselineSo2[r.id] = Math.max(0, Math.min(120, baselineSo2[r.id] + dBaseSo2[r.id] * h));
      }
    }

    captureSnapshot(t);
  }

  return snapshots;
}

export type RiskLevel = 'normal' | 'warn' | 'danger';

export function classifyRoomRisk(
  coPpm: number,
  so2Ppm: number,
  params: SimulationParams,
  mode: 'CO' | 'SO2' | 'COMBINED' = 'COMBINED',
): RiskLevel {
  const coRisk: RiskLevel =
    coPpm >= params.coDangerThreshold ? 'danger' : coPpm >= params.coWarnThreshold ? 'warn' : 'normal';
  const so2Risk: RiskLevel =
    so2Ppm >= params.so2DangerThreshold ? 'danger' : so2Ppm >= params.so2WarnThreshold ? 'warn' : 'normal';

  if (mode === 'CO') return coRisk;
  if (mode === 'SO2') return so2Risk;
  if (coRisk === 'danger' || so2Risk === 'danger') return 'danger';
  if (coRisk === 'warn' || so2Risk === 'warn') return 'warn';
  return 'normal';
}

export function getRiskLabelKo(level: RiskLevel): string {
  if (level === 'danger') return '가상 위험';
  if (level === 'warn') return '주의';
  return '정상';
}

export function getConcentrationFill(
  value: number,
  warn: number,
  danger: number,
): {bg: string; text: string; border: string} {
  if (value <= 0.05) {
    return {bg: '#F8FAFC', text: '#334155', border: '#CBD5E1'};
  }
  if (value < warn * 0.4) {
    return {bg: '#EFF6FF', text: '#1E3A8A', border: '#93C5FD'};
  }
  if (value < warn) {
    return {bg: '#DBEAFE', text: '#1E40AF', border: '#60A5FA'};
  }
  if (value < danger) {
    return {bg: '#FEF3C7', text: '#92400E', border: '#D97706'};
  }
  const intensity = Math.min(1, (value - danger) / Math.max(1, danger * 1.5));
  if (intensity < 0.45) {
    return {bg: '#FEE2E2', text: '#991B1B', border: '#DC2626'};
  }
  return {bg: '#FECACA', text: '#7F1D1D', border: '#991B1B'};
}

export function formatGasUnit(gas: GasType): string {
  return gas === 'CO' ? 'CO' : 'SO₂';
}

export function isFireNeighbor(fireRoomId: string, roomId: string): boolean {
  if (fireRoomId === roomId) return true;
  return EDGES.some(
    (e) =>
      e.kind !== 'wall_leak' &&
      ((e.from === fireRoomId && e.to === roomId) || (e.to === fireRoomId && e.from === roomId)),
  );
}
