import type {RoomEdge, RoomNode} from '../types/lab';

/**
 * 문태중학교 캠퍼스 항공 배치도(첨부 1: 건물 ①~⑤, 운동장, 미봉홀)를 참고하여 구성한
 * B동·C동 1~5층 교육용 단순화 평면 모델.
 *
 * 주의: 첨부된 이미지에는 B동·C동 내부 상세 CAD 도면이 포함되어 있지 않으므로,
 * 본 공간 명칭과 구획은 실제 학교 운영 구조를 반영한 교육용 가상 평면 데이터입니다.
 */

const CEILING_HEIGHT_M = 3.2;

interface RoomDef {
  suffix: string;
  building: 'B' | 'C' | 'BRIDGE';
  name: string;
  category: RoomNode['category'];
  x: number;
  y: number;
  w: number;
  h: number;
  areaM2: number;
  note?: string;
}

const FLOOR_TEMPLATES: Record<number, RoomDef[]> = {
  1: [
    // B동 북측 (y: 44..168)
    {suffix: 'B_STAIR_W', building: 'B', name: 'B동 서측 계단실', category: 'stair', x: 24, y: 44, w: 68, h: 124, areaM2: 26},
    {suffix: 'B_ADMIN', building: 'B', name: '행정실', category: 'admin', x: 96, y: 44, w: 124, h: 124, areaM2: 68},
    {suffix: 'B_HEALTH', building: 'B', name: '보건실', category: 'special', x: 224, y: 44, w: 108, h: 124, areaM2: 58},
    {suffix: 'B_STAFF', building: 'B', name: '교무실', category: 'admin', x: 336, y: 44, w: 152, h: 124, areaM2: 96},
    {suffix: 'B_STAIR_E', building: 'B', name: 'B동 동측 계단실', category: 'stair', x: 492, y: 44, w: 68, h: 124, areaM2: 28},
    // B동 복도 (y: 174..228)
    {suffix: 'B_CORR', building: 'B', name: 'B동 중앙 복도', category: 'corridor', x: 24, y: 174, w: 536, h: 54, areaM2: 112},
    // B동 남측 (y: 234..358)
    {suffix: 'B_MECH', building: 'B', name: '기계·전기실', category: 'utility', x: 24, y: 234, w: 104, h: 124, areaM2: 52, note: '배선·설비 구역'},
    {suffix: 'B_LOBBY', building: 'B', name: '중앙 현관', category: 'corridor', x: 132, y: 234, w: 122, h: 124, areaM2: 64},
    {suffix: 'B_COUNSEL', building: 'B', name: '상담실(Wee)', category: 'special', x: 258, y: 234, w: 110, h: 124, areaM2: 52},
    {suffix: 'B_BROADCAST', building: 'B', name: '방송실·서버실', category: 'utility', x: 372, y: 234, w: 116, h: 124, areaM2: 48},
    {suffix: 'B_WC', building: 'B', name: '화장실(남·여)', category: 'utility', x: 492, y: 234, w: 68, h: 124, areaM2: 34},
    // 연결통로
    {suffix: 'BRIDGE', building: 'BRIDGE', name: 'B-C 연결통로', category: 'bridge', x: 564, y: 174, w: 68, h: 54, areaM2: 24},
    // C동 북측
    {suffix: 'C_TECH', building: 'C', name: '기술·가정실', category: 'lab', x: 636, y: 44, w: 136, h: 124, areaM2: 84},
    {suffix: 'C_PREP', building: 'C', name: '실습 준비실', category: 'utility', x: 776, y: 44, w: 126, h: 124, areaM2: 52},
    {suffix: 'C_STAIR', building: 'C', name: 'C동 계단실', category: 'stair', x: 906, y: 44, w: 70, h: 124, areaM2: 28},
    // C동 복도
    {suffix: 'C_CORR', building: 'C', name: 'C동 복도', category: 'corridor', x: 636, y: 174, w: 340, h: 54, areaM2: 72},
    // C동 남측
    {suffix: 'C_CAREER', building: 'C', name: '진로활동실', category: 'special', x: 636, y: 234, w: 162, h: 124, areaM2: 76},
    {suffix: 'C_STORAGE', building: 'C', name: '교재·기자재실', category: 'utility', x: 802, y: 234, w: 100, h: 124, areaM2: 46},
    {suffix: 'C_WC', building: 'C', name: '화장실', category: 'utility', x: 906, y: 234, w: 70, h: 124, areaM2: 28},
  ],
  2: [
    {suffix: 'B_STAIR_W', building: 'B', name: 'B동 서측 계단실', category: 'stair', x: 24, y: 44, w: 68, h: 124, areaM2: 26},
    {suffix: 'B_SCI1', building: 'B', name: '제1과학실(화학)', category: 'lab', x: 96, y: 44, w: 148, h: 124, areaM2: 88, note: '시약·가스 실험 공간'},
    {suffix: 'B_SCI_PREP', building: 'B', name: '과학 준비실', category: 'utility', x: 248, y: 44, w: 96, h: 124, areaM2: 44},
    {suffix: 'B_SCI2', building: 'B', name: '제2과학실(물리·생명)', category: 'lab', x: 348, y: 44, w: 140, h: 124, areaM2: 84},
    {suffix: 'B_STAIR_E', building: 'B', name: 'B동 동측 계단실', category: 'stair', x: 492, y: 44, w: 68, h: 124, areaM2: 28},
    {suffix: 'B_CORR', building: 'B', name: 'B동 중앙 복도', category: 'corridor', x: 24, y: 174, w: 536, h: 54, areaM2: 112},
    {suffix: 'B_1_1', building: 'B', name: '1학년 1반', category: 'classroom', x: 24, y: 234, w: 112, h: 124, areaM2: 64},
    {suffix: 'B_1_2', building: 'B', name: '1학년 2반', category: 'classroom', x: 140, y: 234, w: 112, h: 124, areaM2: 64},
    {suffix: 'B_1_3', building: 'B', name: '1학년 3반', category: 'classroom', x: 256, y: 234, w: 112, h: 124, areaM2: 64},
    {suffix: 'B_1_4', building: 'B', name: '1학년 4반', category: 'classroom', x: 372, y: 234, w: 116, h: 124, areaM2: 64},
    {suffix: 'B_WC', building: 'B', name: '화장실(남·여)', category: 'utility', x: 492, y: 234, w: 68, h: 124, areaM2: 34},
    {suffix: 'BRIDGE', building: 'BRIDGE', name: 'B-C 연결통로', category: 'bridge', x: 564, y: 174, w: 68, h: 54, areaM2: 24},
    {suffix: 'C_LIB', building: 'C', name: '도서실(자료실)', category: 'special', x: 636, y: 44, w: 266, h: 124, areaM2: 132},
    {suffix: 'C_STAIR', building: 'C', name: 'C동 계단실', category: 'stair', x: 906, y: 44, w: 70, h: 124, areaM2: 28},
    {suffix: 'C_CORR', building: 'C', name: 'C동 복도', category: 'corridor', x: 636, y: 174, w: 340, h: 54, areaM2: 72},
    {suffix: 'C_ENG', building: 'C', name: '영어전용교실', category: 'special', x: 636, y: 234, w: 134, h: 124, areaM2: 68},
    {suffix: 'C_READ', building: 'C', name: '독서·토론실', category: 'special', x: 774, y: 234, w: 128, h: 124, areaM2: 58},
    {suffix: 'C_WC', building: 'C', name: '화장실', category: 'utility', x: 906, y: 234, w: 70, h: 124, areaM2: 28},
  ],
  3: [
    {suffix: 'B_STAIR_W', building: 'B', name: 'B동 서측 계단실', category: 'stair', x: 24, y: 44, w: 68, h: 124, areaM2: 26},
    {suffix: 'B_2_1', building: 'B', name: '2학년 1반', category: 'classroom', x: 96, y: 44, w: 128, h: 124, areaM2: 64},
    {suffix: 'B_2_2', building: 'B', name: '2학년 2반', category: 'classroom', x: 228, y: 44, w: 128, h: 124, areaM2: 64},
    {suffix: 'B_2_3', building: 'B', name: '2학년 3반', category: 'classroom', x: 360, y: 44, w: 128, h: 124, areaM2: 64},
    {suffix: 'B_STAIR_E', building: 'B', name: 'B동 동측 계단실', category: 'stair', x: 492, y: 44, w: 68, h: 124, areaM2: 28},
    {suffix: 'B_CORR', building: 'B', name: 'B동 중앙 복도', category: 'corridor', x: 24, y: 174, w: 536, h: 54, areaM2: 112},
    {suffix: 'B_2_4', building: 'B', name: '2학년 4반', category: 'classroom', x: 24, y: 234, w: 118, h: 124, areaM2: 64},
    {suffix: 'B_GRADE2', building: 'B', name: '2학년 교무실', category: 'admin', x: 146, y: 234, w: 112, h: 124, areaM2: 52},
    {suffix: 'B_HOMEBASE', building: 'B', name: '홈베이스(휴게)', category: 'special', x: 262, y: 234, w: 108, h: 124, areaM2: 56},
    {suffix: 'B_MEETING', building: 'B', name: '학생자치회실', category: 'special', x: 374, y: 234, w: 114, h: 124, areaM2: 54},
    {suffix: 'B_WC', building: 'B', name: '화장실(남·여)', category: 'utility', x: 492, y: 234, w: 68, h: 124, areaM2: 34},
    {suffix: 'BRIDGE', building: 'BRIDGE', name: 'B-C 연결통로', category: 'bridge', x: 564, y: 174, w: 68, h: 54, areaM2: 24},
    {suffix: 'C_COM', building: 'C', name: '컴퓨터·정보실', category: 'lab', x: 636, y: 44, w: 142, h: 124, areaM2: 78},
    {suffix: 'C_AI', building: 'C', name: 'AI·메이커실', category: 'lab', x: 782, y: 44, w: 120, h: 124, areaM2: 68},
    {suffix: 'C_STAIR', building: 'C', name: 'C동 계단실', category: 'stair', x: 906, y: 44, w: 70, h: 124, areaM2: 28},
    {suffix: 'C_CORR', building: 'C', name: 'C동 복도', category: 'corridor', x: 636, y: 174, w: 340, h: 54, areaM2: 72},
    {suffix: 'C_MULTI', building: 'C', name: '멀티미디어실', category: 'special', x: 636, y: 234, w: 158, h: 124, areaM2: 74},
    {suffix: 'C_STUDY', building: 'C', name: '동아리 활동실', category: 'special', x: 798, y: 234, w: 104, h: 124, areaM2: 52},
    {suffix: 'C_WC', building: 'C', name: '화장실', category: 'utility', x: 906, y: 234, w: 70, h: 124, areaM2: 28},
  ],
  4: [
    {suffix: 'B_STAIR_W', building: 'B', name: 'B동 서측 계단실', category: 'stair', x: 24, y: 44, w: 68, h: 124, areaM2: 26},
    {suffix: 'B_3_1', building: 'B', name: '3학년 1반', category: 'classroom', x: 96, y: 44, w: 128, h: 124, areaM2: 64},
    {suffix: 'B_3_2', building: 'B', name: '3학년 2반', category: 'classroom', x: 228, y: 44, w: 128, h: 124, areaM2: 64},
    {suffix: 'B_3_3', building: 'B', name: '3학년 3반', category: 'classroom', x: 360, y: 44, w: 128, h: 124, areaM2: 64},
    {suffix: 'B_STAIR_E', building: 'B', name: 'B동 동측 계단실', category: 'stair', x: 492, y: 44, w: 68, h: 124, areaM2: 28},
    {suffix: 'B_CORR', building: 'B', name: 'B동 중앙 복도', category: 'corridor', x: 24, y: 174, w: 536, h: 54, areaM2: 112},
    {suffix: 'B_3_4', building: 'B', name: '3학년 4반', category: 'classroom', x: 24, y: 234, w: 122, h: 124, areaM2: 64},
    {suffix: 'B_GRADE3', building: 'B', name: '3학년 교무실', category: 'admin', x: 150, y: 234, w: 116, h: 124, areaM2: 54},
    {suffix: 'B_MATH', building: 'B', name: '수학전용실', category: 'special', x: 270, y: 234, w: 108, h: 124, areaM2: 60},
    {suffix: 'B_SOC', building: 'B', name: '사회·역사실', category: 'special', x: 382, y: 234, w: 106, h: 124, areaM2: 58},
    {suffix: 'B_WC', building: 'B', name: '화장실(남·여)', category: 'utility', x: 492, y: 234, w: 68, h: 124, areaM2: 34},
    {suffix: 'BRIDGE', building: 'BRIDGE', name: 'B-C 연결통로', category: 'bridge', x: 564, y: 174, w: 68, h: 54, areaM2: 24},
    {suffix: 'C_ART', building: 'C', name: '미술실', category: 'lab', x: 636, y: 44, w: 146, h: 124, areaM2: 86},
    {suffix: 'C_ART_PREP', building: 'C', name: '미술 준비실', category: 'utility', x: 786, y: 44, w: 116, h: 124, areaM2: 44},
    {suffix: 'C_STAIR', building: 'C', name: 'C동 계단실', category: 'stair', x: 906, y: 44, w: 70, h: 124, areaM2: 28},
    {suffix: 'C_CORR', building: 'C', name: 'C동 복도', category: 'corridor', x: 636, y: 174, w: 340, h: 54, areaM2: 72},
    {suffix: 'C_MUSIC', building: 'C', name: '음악실', category: 'lab', x: 636, y: 234, w: 168, h: 124, areaM2: 88},
    {suffix: 'C_PRACTICE', building: 'C', name: '악기 연습실', category: 'special', x: 808, y: 234, w: 94, h: 124, areaM2: 42},
    {suffix: 'C_WC', building: 'C', name: '화장실', category: 'utility', x: 906, y: 234, w: 70, h: 124, areaM2: 28},
  ],
  5: [
    {suffix: 'B_STAIR_W', building: 'B', name: 'B동 서측 계단실', category: 'stair', x: 24, y: 44, w: 68, h: 124, areaM2: 26},
    {suffix: 'B_AV', building: 'B', name: '시청각실', category: 'special', x: 96, y: 44, w: 236, h: 124, areaM2: 128},
    {suffix: 'B_CONF', building: 'B', name: '대회의실', category: 'special', x: 336, y: 44, w: 152, h: 124, areaM2: 86},
    {suffix: 'B_STAIR_E', building: 'B', name: 'B동 동측 계단실', category: 'stair', x: 492, y: 44, w: 68, h: 124, areaM2: 28},
    {suffix: 'B_CORR', building: 'B', name: 'B동 중앙 복도', category: 'corridor', x: 24, y: 174, w: 536, h: 54, areaM2: 112},
    {suffix: 'B_CLUB1', building: 'B', name: '탐구·발명실', category: 'lab', x: 24, y: 234, w: 162, h: 124, areaM2: 78},
    {suffix: 'B_CLUB2', building: 'B', name: '환경·안전동아리실', category: 'lab', x: 190, y: 234, w: 162, h: 124, areaM2: 76},
    {suffix: 'B_ARCHIVE', building: 'B', name: '문서·기록보관실', category: 'utility', x: 356, y: 234, w: 132, h: 124, areaM2: 56},
    {suffix: 'B_WC', building: 'B', name: '화장실(남·여)', category: 'utility', x: 492, y: 234, w: 68, h: 124, areaM2: 34},
    {suffix: 'BRIDGE', building: 'BRIDGE', name: 'B-C 연결통로', category: 'bridge', x: 564, y: 174, w: 68, h: 54, areaM2: 24},
    {suffix: 'C_MULTI_HALL', building: 'C', name: '다목적 세미나실', category: 'special', x: 636, y: 44, w: 266, h: 124, areaM2: 118},
    {suffix: 'C_STAIR', building: 'C', name: 'C동 계단실', category: 'stair', x: 906, y: 44, w: 70, h: 124, areaM2: 28},
    {suffix: 'C_CORR', building: 'C', name: 'C동 복도', category: 'corridor', x: 636, y: 174, w: 340, h: 54, areaM2: 72},
    {suffix: 'C_HVAC', building: 'C', name: '공조·정화 설비실', category: 'utility', x: 636, y: 234, w: 158, h: 124, areaM2: 68, note: '옥상 배기 연계'},
    {suffix: 'C_ROOF_ACCESS', building: 'C', name: '옥상 출입 전실', category: 'stair', x: 798, y: 234, w: 104, h: 124, areaM2: 40},
    {suffix: 'C_WC', building: 'C', name: '화장실', category: 'utility', x: 906, y: 234, w: 70, h: 124, areaM2: 28},
  ],
};

export const ROOMS: RoomNode[] = Object.entries(FLOOR_TEMPLATES).flatMap(([floorStr, defs]) => {
  const floor = Number(floorStr);
  return defs.map((def) => ({
    id: `F${floor}_${def.suffix}`,
    building: def.building,
    floor,
    name: def.name,
    category: def.category,
    x: def.x,
    y: def.y,
    w: def.w,
    h: def.h,
    areaM2: def.areaM2,
    volumeM3: Math.round(def.areaM2 * CEILING_HEIGHT_M),
    note: def.note,
  }));
});

export const ROOM_MAP: Record<string, RoomNode> = Object.fromEntries(ROOMS.map((r) => [r.id, r]));

export const FLOORS = [1, 2, 3, 4, 5] as const;

export function getRoomsByFloor(floor: number): RoomNode[] {
  return ROOMS.filter((r) => r.floor === floor);
}

/**
 * 네트워크 확산 그래프 간선 생성
 * - 문(door): 교실/특별실 ↔ 같은 층 복도
 * - 계단 접근(stair_access): 계단실 ↔ 같은 층 복도
 * - 연결통로(bridge): B동 복도 ↔ 연결통로 ↔ C동 복도
 * - 수직 샤프트(vertical_shaft): 동일 위치 계단실 간 상·하층 연결 (부력 효과 반영: 상승 > 하강)
 * - 인접 벽체 누설(wall_leak): 동일 건물·동일 열에서 가로로 맞닿은 공간 간 미세 이동
 */
export const EDGES: RoomEdge[] = (() => {
  const edges: RoomEdge[] = [];

  for (const floor of FLOORS) {
    const bCorr = `F${floor}_B_CORR`;
    const cCorr = `F${floor}_C_CORR`;
    const bridge = `F${floor}_BRIDGE`;

    // Bridge connections
    edges.push({from: bCorr, to: bridge, conductance: 0.085, kind: 'bridge'});
    edges.push({from: bridge, to: cCorr, conductance: 0.085, kind: 'bridge'});

    const floorRooms = getRoomsByFloor(floor);
    for (const room of floorRooms) {
      if (room.building === 'BRIDGE') continue;
      const targetCorr = room.building === 'B' ? bCorr : cCorr;
      if (room.id === targetCorr) continue;

      if (room.category === 'stair') {
        edges.push({from: room.id, to: targetCorr, conductance: 0.12, kind: 'stair_access'});
      } else {
        edges.push({from: room.id, to: targetCorr, conductance: 0.095, kind: 'door'});
      }
    }

    // Subtle horizontal wall-leakage between adjacent rooms on the same row
    for (let i = 0; i < floorRooms.length; i++) {
      for (let j = i + 1; j < floorRooms.length; j++) {
        const a = floorRooms[i];
        const b = floorRooms[j];
        if (a.building !== b.building || a.category === 'corridor' || b.category === 'corridor') continue;
        const sameRow = Math.abs(a.y - b.y) < 10;
        const gap = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w));
        if (sameRow && gap >= 0 && gap <= 8) {
          edges.push({from: a.id, to: b.id, conductance: 0.011, kind: 'wall_leak'});
        }
      }
    }
  }

  // Vertical shaft connections (stairwells across floors 1..5)
  const stairSuffixes = ['B_STAIR_W', 'B_STAIR_E', 'C_STAIR'];
  for (let floor = 1; floor < 5; floor++) {
    for (const suffix of stairSuffixes) {
      edges.push({
        from: `F${floor}_${suffix}`,
        to: `F${floor + 1}_${suffix}`,
        // Buoyancy-driven upward flow is stronger than downward flow
        conductance: 0.095,
        reverseConductance: 0.025,
        kind: 'vertical_shaft',
      });
    }
  }

  return edges;
})();

export const CAMPUS_OVERVIEW_IMAGE = '/assets/aistudio/5_25253709.jpg';
