import { DailyMission } from '../types';

interface MissionTemplate {
  id: string;
  title: string;
  description: string;
  type: DailyMission['type'];
  targetBreadId?: string;
  targetCount: number;
  bonusWalletGold: number;
}

export const DAILY_MISSIONS_POOL: MissionTemplate[] = [
  {
    id: 'mission-harvest-garlic',
    title: '갈릭빵 2장 수확하기',
    description: '밭에서 갈릭빵을 총 2장 이상 수확했습니다.',
    type: 'harvest_bread_cards',
    targetBreadId: 'garlic',
    targetCount: 2,
    bonusWalletGold: 2,
  },
  {
    id: 'mission-harvest-sausage',
    title: '소세지빵 3장 수확하기',
    description: '밭에서 소세지빵을 총 3장 이상 수확했습니다.',
    type: 'harvest_bread_cards',
    targetBreadId: 'sausage',
    targetCount: 3,
    bonusWalletGold: 2,
  },
  {
    id: 'mission-harvest-croissant',
    title: '크로아상 3장 수확하기',
    description: '밭에서 크로아상을 총 3장 이상 수확했습니다.',
    type: 'harvest_bread_cards',
    targetBreadId: 'croissant',
    targetCount: 3,
    bonusWalletGold: 1,
  },
  {
    id: 'mission-harvest-cream',
    title: '크림빵 3장 수확하기',
    description: '밭에서 크림빵을 총 3장 이상 수확했습니다.',
    type: 'harvest_bread_cards',
    targetBreadId: 'cream',
    targetCount: 3,
    bonusWalletGold: 1,
  },
  {
    id: 'mission-harvest-redbean',
    title: '단팥빵 4장 수확하기',
    description: '밭에서 단팥빵을 총 4장 이상 수확했습니다.',
    type: 'harvest_bread_cards',
    targetBreadId: 'redbean',
    targetCount: 4,
    bonusWalletGold: 1,
  },
  {
    id: 'mission-harvest-soboro',
    title: '소보루빵 4장 수확하기',
    description: '밭에서 소보루빵을 총 4장 이상 수확했습니다.',
    type: 'harvest_bread_cards',
    targetBreadId: 'soboro',
    targetCount: 4,
    bonusWalletGold: 1,
  },
  {
    id: 'mission-harvest-baguette',
    title: '바게트빵 5장 수확하기',
    description: '밭에서 바게트빵을 총 5장 이상 수확했습니다.',
    type: 'harvest_bread_cards',
    targetBreadId: 'baguette',
    targetCount: 5,
    bonusWalletGold: 1,
  },
  {
    id: 'mission-harvest-white',
    title: '식빵 5장 수확하기',
    description: '밭에서 식빵을 총 5장 이상 수확했습니다.',
    type: 'harvest_bread_cards',
    targetBreadId: 'white',
    targetCount: 5,
    bonusWalletGold: 1,
  },
  {
    id: 'mission-single-big-harvest',
    title: '단일 밭 3골드 대박 수확',
    description: '한 번의 밭 수확으로 3골드 이상을 획득했습니다.',
    type: 'harvest_gold_single',
    targetCount: 3,
    bonusWalletGold: 1,
  },
  {
    id: 'mission-complete-trades',
    title: '베이커리 거래 2회 성사',
    description: '상대 제빵사와 빵 교환 또는 선물을 총 2회 완료했습니다.',
    type: 'complete_trades',
    targetCount: 2,
    bonusWalletGold: 1,
  },
];

interface StoredDailyMission {
  dateKey: string;
  missionId: string;
  currentProgress: number;
  completed: boolean;
}

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function loadOrCreateDailyMission(username: string): DailyMission {
  const todayKey = getTodayDateKey();
  const storageKey = `BREAD_DAILY_MISSION_STATE_${username}`;

  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) {
      const parsed: StoredDailyMission = JSON.parse(raw);
      if (parsed.dateKey === todayKey) {
        const template = DAILY_MISSIONS_POOL.find((t) => t.id === parsed.missionId);
        if (template) {
          return {
            ...template,
            dateKey: todayKey,
            currentProgress: parsed.currentProgress || 0,
            completed: Boolean(parsed.completed),
          };
        }
      }
    }
  } catch (e) {}

  const chosen = DAILY_MISSIONS_POOL[Math.floor(Math.random() * DAILY_MISSIONS_POOL.length)];
  const initialRecord: StoredDailyMission = {
    dateKey: todayKey,
    missionId: chosen.id,
    currentProgress: 0,
    completed: false,
  };
  localStorage.setItem(storageKey, JSON.stringify(initialRecord));

  return {
    ...chosen,
    dateKey: todayKey,
    currentProgress: 0,
    completed: false,
  };
}

export function saveDailyMissionState(username: string, mission: DailyMission): void {
  const storageKey = `BREAD_DAILY_MISSION_STATE_${username}`;
  const record: StoredDailyMission = {
    dateKey: mission.dateKey,
    missionId: mission.id,
    currentProgress: mission.currentProgress,
    completed: mission.completed,
  };
  localStorage.setItem(storageKey, JSON.stringify(record));
}

export function applyHarvestToMission(
  mission: DailyMission | null,
  breadId: string,
  cardCount: number,
  goldEarned: number
): { nextMission: DailyMission | null; newlyCompleted: boolean } {
  if (!mission || mission.completed) {
    return { nextMission: mission, newlyCompleted: false };
  }

  let nextProgress = mission.currentProgress;

  if (mission.type === 'harvest_bread_cards' && mission.targetBreadId === breadId) {
    nextProgress = Math.min(mission.targetCount, mission.currentProgress + cardCount);
  } else if (mission.type === 'harvest_gold_single') {
    nextProgress = Math.min(mission.targetCount, Math.max(mission.currentProgress, goldEarned));
  }

  const nowCompleted = nextProgress >= mission.targetCount;

  return {
    nextMission: {
      ...mission,
      currentProgress: nextProgress,
      completed: nowCompleted,
    },
    newlyCompleted: nowCompleted,
  };
}

export function applyTradeToMission(
  mission: DailyMission | null
): { nextMission: DailyMission | null; newlyCompleted: boolean } {
  if (!mission || mission.completed || mission.type !== 'complete_trades') {
    return { nextMission: mission, newlyCompleted: false };
  }

  const nextProgress = Math.min(mission.targetCount, mission.currentProgress + 1);
  const nowCompleted = nextProgress >= mission.targetCount;

  return {
    nextMission: {
      ...mission,
      currentProgress: nextProgress,
      completed: nowCompleted,
    },
    newlyCompleted: nowCompleted,
  };
}
