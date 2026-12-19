export type GasType = 'CO' | 'SO2';
export type BuildingId = 'B' | 'C' | 'BRIDGE';
export type RoomCategory =
  | 'classroom'
  | 'lab'
  | 'admin'
  | 'special'
  | 'corridor'
  | 'stair'
  | 'bridge'
  | 'utility';

export interface RoomNode {
  id: string;
  building: BuildingId;
  floor: number; // 1..5
  name: string;
  category: RoomCategory;
  x: number;
  y: number;
  w: number;
  h: number;
  areaM2: number;
  volumeM3: number;
  /** Optional small note about room role */
  note?: string;
}

export interface RoomEdge {
  from: string;
  to: string;
  /** Base diffusive exchange coefficient (1/s) */
  conductance: number;
  /** Optional reverse coefficient for vertical buoyancy (stack effect) */
  reverseConductance?: number;
  kind: 'door' | 'bridge' | 'stair_access' | 'vertical_shaft' | 'wall_leak';
}

export interface SensorConfig {
  id: string;
  label: string;
  roomId: string;
  gas: GasType;
  enabled: boolean;
  /** Baseline dark/background current I0 (μA) */
  baselineCurrentUa: number;
  /** Virtual sensor sensitivity S (μA/ppm) */
  sensitivityUaPerPpm: number;
  /** Simulated fault/drift for anomaly detection experiments */
  anomalyMode: 'none' | 'drift_high' | 'noise_spike';
}

export interface SensorReading {
  sensorId: string;
  label: string;
  roomId: string;
  roomName: string;
  floor: number;
  gas: GasType;
  enabled: boolean;
  anomalyMode: 'none' | 'drift_high' | 'noise_spike';
  /** True concentration in room from diffusion engine (ppm) */
  truePpm: number;
  /** True baseline (no-treatment) concentration in room (ppm) */
  baselineTruePpm: number;
  /** Measured current signal I = I0 + S*C + fault (μA) */
  measuredCurrentUa: number;
  /** Expected ideal current without fault (μA) */
  idealCurrentUa: number;
  /** Inverse-calibrated concentration C_est = max(0, (I - I0)/S) (ppm) */
  estimatedPpm: number;
  /** Threshold status */
  status: 'inactive' | 'normal' | 'warn' | 'danger' | 'anomaly';
}

export type VentilationLevel = 'closed' | 'natural' | 'mechanical';
export type TreatmentScope = 'fire_zone' | 'all_floors';

export interface TreatmentConfig {
  /** CO catalytic oxidation: 2CO + O2 -> 2CO2 */
  coCatalystActive: boolean;
  coEfficiency: number; // 0.25 .. 0.95
  coRateCoeff: number; // 1/s base catalytic conversion rate

  /** SO2 alkaline absorption & neutralization: SO2 + 2NaOH -> Na2SO3 + H2O */
  so2ScrubberActive: boolean;
  so2Efficiency: number; // 0.30 .. 0.98
  so2RateCoeff: number; // 1/s base scrubber removal rate
  so2AbsorbentMaxCapacity: number; // virtual capacity units (ppm·room-eq)
  scope: TreatmentScope;
}

export interface SimulationParams {
  fireRoomId: string;
  coEnabled: boolean;
  so2Enabled: boolean;
  /** Virtual source emission strength (ppm·m³/s equivalent for CO) */
  coGenRate: number;
  /** Virtual source emission strength (ppm·m³/s equivalent for SO2) */
  so2GenRate: number;
  /** Simulation total duration in seconds */
  durationSec: number;
  /** Ambient ventilation setting */
  ventilation: VentilationLevel;
  /** Virtual hazard thresholds (user-configurable) */
  coWarnThreshold: number;
  coDangerThreshold: number;
  so2WarnThreshold: number;
  so2DangerThreshold: number;
  /** Random micro-noise toggle (deterministic seeded wave for reproducibility) */
  sensorNoiseEnabled: boolean;
  /** Time (s) when treatment system auto-activates (0 = immediate if toggled on) */
  treatmentStartSec: number;
  treatment: TreatmentConfig;
}

export interface TimeSnapshot {
  t: number;
  /** Current (treatment-enabled if active) room concentrations */
  co: Record<string, number>;
  so2: Record<string, number>;
  /** Parallel control-group (no treatment) room concentrations */
  baselineCo: Record<string, number>;
  baselineSo2: Record<string, number>;
  /** Cumulative CO2 generated from CO catalytic oxidation (ppm-eq sum weighted by room volume) */
  co2GeneratedRoomEq: number;
  /** Cumulative CO removed by catalytic oxidation */
  coRemovedRoomEq: number;
  /** Cumulative SO2 captured by alkaline absorber */
  so2CapturedRoomEq: number;
  /** Remaining alkaline absorbent capacity (%) */
  absorbentRemainingPct: number;
  /** Estimated alkaline solution pH (12.0 -> ~6.8 as depleted) */
  absorbentPh: number;
  /** Computed sensor readings at time t */
  sensors: Record<string, SensorReading>;
}

export interface AiAnalysisResult {
  overallAssessment: string;
  coTrend: string;
  so2Trend: string;
  criticalZonesAndBlindSpots: string;
  sensorIntegrity: string;
  treatmentAnalysis: string;
  evidences: string[];
  recommendedActions: string[];
  modelLimitationNote: string;
}

export type AppView = 'simulation' | 'sensor' | 'treatment' | 'report';
