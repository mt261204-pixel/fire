import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI} from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const app = express();
app.use(express.json({limit: '1mb'}));

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
  });
}

interface SensorPayload {
  id: string;
  label: string;
  roomName: string;
  floor: number;
  gas: 'CO' | 'SO2';
  enabled: boolean;
  anomalyInjected: boolean;
  truePpm: number;
  measuredCurrentUa: number;
  baselineCurrentUa: number;
  sensitivityUaPerPpm: number;
  estimatedPpm: number;
  prevEstimatedPpm: number;
  deltaPpm: number;
  status: string;
}

interface AnalysisPayload {
  simTimeSec: number;
  prevTimeSec: number;
  fireRoomName: string;
  fireFloor: number;
  coEnabled: boolean;
  so2Enabled: boolean;
  coGenRate: number;
  so2GenRate: number;
  ventilationLevel: string;
  thresholds: {
    coWarn: number;
    coDanger: number;
    so2Warn: number;
    so2Danger: number;
  };
  topCoRooms: Array<{roomName: string; floor: number; ppm: number; baselinePpm: number; deltaPpm: number; hasSensor: boolean}>;
  topSo2Rooms: Array<{roomName: string; floor: number; ppm: number; baselinePpm: number; deltaPpm: number; hasSensor: boolean}>;
  blindSpotHighRisk: Array<{roomName: string; floor: number; coPpm: number; so2Ppm: number}>;
  sensors: SensorPayload[];
  treatment: {
    coCatalystActive: boolean;
    coEfficiency: number;
    coTotalRemovedPpmEq: number;
    co2TotalGeneratedPpmEq: number;
    so2ScrubberActive: boolean;
    so2Efficiency: number;
    so2TotalCapturedPpmEq: number;
    absorbentRemainingPct: number;
    estimatedPh: number;
    scope: string;
  };
  floorAverages: Array<{floor: number; coPpm: number; so2Ppm: number; baselineCoPpm: number; baselineSo2Ppm: number}>;
}

function isValidPayload(body: unknown): body is AnalysisPayload {
  if (!body || typeof body !== 'object') return false;
  const p = body as Record<string, unknown>;
  return (
    typeof p.simTimeSec === 'number' &&
    Number.isFinite(p.simTimeSec) &&
    typeof p.fireRoomName === 'string' &&
    typeof p.fireFloor === 'number' &&
    Array.isArray(p.sensors) &&
    Array.isArray(p.topCoRooms) &&
    Array.isArray(p.topSo2Rooms)
  );
}

const ANALYSIS_SCHEMA = {
  type: 'object',
  properties: {
    overallAssessment: {
      type: 'string',
      description: '현재 시뮬레이션 측정 데이터에 대한 간결하고 객관적인 종합 해석 (2~3문장).',
    },
    coTrend: {
      type: 'string',
      description: 'CO 농도 변화량, 이전 시점 대비 증감, 층간 확산 추세 해석.',
    },
    so2Trend: {
      type: 'string',
      description: 'SO₂ 농도 변화량, 이전 시점 대비 증감, 위험 임계값 대비 평가.',
    },
    criticalZonesAndBlindSpots: {
      type: 'string',
      description: '농도 상승이 두드러진 공간과 센서가 없는 사각지대(위험 추정 구역) 분석.',
    },
    sensorIntegrity: {
      type: 'string',
      description: '전기화학 센서의 전류(I = I0 + S×C) 환산값과 실제 시뮬레이션 농도의 일치 여부 및 이상/드리프트 센서 판별.',
    },
    treatmentAnalysis: {
      type: 'string',
      description: 'CO 촉매 산화(2CO + O2 → 2CO2)와 SO2 알칼리 흡수·중화 적용 전(대조군) vs 후(실험군) 정량 비교 해석.',
    },
    evidences: {
      type: 'array',
      items: {type: 'string'},
      description: '반드시 입력 데이터에 존재하는 구체적인 공간명, 시점(s), 농도(ppm), 전류(μA) 수치를 인용한 판단 근거 3~5개.',
    },
    recommendedActions: {
      type: 'array',
      items: {type: 'string'},
      description: '시뮬레이션 실험 관점에서의 후속 조치 또는 추가 검증 제안 2~3개 (예: 사각지대 센서 추가, 처리 효율 조정).',
    },
    modelLimitationNote: {
      type: 'string',
      description: '본 분석이 교육용 가상 매개변수 기반 단순화 시뮬레이션 데이터에 근거한다는 짧은 명시.',
    },
  },
  required: [
    'overallAssessment',
    'coTrend',
    'so2Trend',
    'criticalZonesAndBlindSpots',
    'sensorIntegrity',
    'treatmentAnalysis',
    'evidences',
    'recommendedActions',
    'modelLimitationNote',
  ],
};

app.post('/api/analyze', async (req, res) => {
  if (!isValidPayload(req.body)) {
    res.status(400).json({error: '시뮬레이션 분석 요청 데이터 형식이 올바르지 않습니다.'});
    return;
  }

  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: 'GEMINI_API_KEY가 서버 환경에 설정되지 않았습니다. Settings > Secrets 패널에서 API 키를 확인해 주세요.',
    });
    return;
  }

  const data = req.body;
  const prompt = [
    '아래는 학교 화재 유독가스 감지·정화 시뮬레이터에서 계산된 가상 실험 데이터입니다.',
    '대상 독자: 고등학교 1학년 (통합과학·기초 화학 수준).',
    '작성 규칙:',
    '1. 입력 데이터에 있는 숫자만 정확하게 인용하세요.',
    '2. 어려운 공학·대학 용어(화학양론, 드리프트, ODE, 유체역학 등)는 피하고, 쉬운 고1 과학 표현으로 설명하세요.',
    '3. CO(일산화탄소)는 촉매로 산소와 반응해 CO₂(이산화탄소)로 바꾸고, SO₂(이산화황)는 염기성(알칼리) 용액으로 중화해 없앤다는 원리를 쉽게 구분하세요.',
    '4. 센서 고장(오차)이 있으면 어떤 센서에서 실제값과 차이가 났는지 쉽게 알려 주세요.',
    '5. 이 데이터가 실제 화재가 아닌 교육용 가상 시뮬레이션 결과임을 한 줄로 분명히 알려 주세요.',
    '6. 이모지나 과장된 말투 없이 깔끔하고 이해하기 쉬운 한국어로 작성하세요.',
    '',
    '시뮬레이션 데이터 JSON:',
    JSON.stringify(data, null, 2),
  ].join('\n');

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        '당신은 고등학교 1학년 통합과학 수업용 안전 실험 도우미입니다. 시뮬레이터가 계산한 숫자만 바탕으로 쉽고 친절하며 정확한 과학 해석을 제공합니다.',
      input: prompt,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: ANALYSIS_SCHEMA,
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({error: '분석 응답이 비어 있습니다. 잠시 후 다시 시도해 주세요.'});
      return;
    }

    const parsed = JSON.parse(rawText);
    res.json({
      analysis: parsed,
      analyzedAtSec: data.simTimeSec,
      model: 'gemini-helium',
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '알 수 없는 API 오류';
    const statusCode =
      message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
        ? 429
        : message.includes('403') || message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')
          ? 403
          : 502;
    res.status(statusCode).json({
      error: `Gemini 분석 요청 실패: ${message}`,
    });
  }
});

app.get('/api/health', (_req, res) => {
  res.json({ok: true});
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname);
    const clientDist = fs.existsSync(path.join(distPath, 'index.html'))
      ? distPath
      : path.resolve(process.cwd(), 'dist');
    app.use(express.static(clientDist));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`School Safety Lab server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
