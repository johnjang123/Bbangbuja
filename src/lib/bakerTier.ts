export interface BakerTier {
  level: number;
  title: string;
  badge: string;
  minCumulativeGold: number;
  description: string;
}

export const BAKER_TIERS: BakerTier[] = [
  {
    level: 1,
    title: '초보 제빵사',
    badge: '🥖',
    minCumulativeGold: 0,
    description: '이제 막 오븐을 켠 풋내기 제빵사입니다.',
  },
  {
    level: 2,
    title: '숙련된 제빵사',
    badge: '🥐',
    minCumulativeGold: 15,
    description: '반죽 치기와 밭 관리에 눈을 뜬 숙련자입니다.',
  },
  {
    level: 3,
    title: '수석 파티시에',
    badge: '🧑‍🍳',
    minCumulativeGold: 40,
    description: '동네에서 맛있는 빵으로 소문난 수석 파티시에입니다.',
  },
  {
    level: 4,
    title: '황금 오븐 장인',
    badge: '🌟',
    minCumulativeGold: 80,
    description: '완벽한 수확 타이밍을 꿰뚫고 있는 장인입니다.',
  },
  {
    level: 5,
    title: '전설의 제빵왕',
    badge: '👑✨',
    minCumulativeGold: 150,
    description: '전국 제빵사 리그를 지배하는 최고의 제빵왕입니다!',
  },
];

export function calculateBakerTier(cumulativeGold: number): BakerTier {
  let currentTier = BAKER_TIERS[0];
  for (const tier of BAKER_TIERS) {
    if (cumulativeGold >= tier.minCumulativeGold) {
      currentTier = tier;
    } else {
      break;
    }
  }
  return currentTier;
}

export function getCumulativeGold(username: string): number {
  if (!username) return 0;
  const historyKey = `BREAD_GAME_HISTORY_${username}`;
  try {
    const raw = localStorage.getItem(historyKey);
    if (raw) {
      const records = JSON.parse(raw);
      if (Array.isArray(records)) {
        return records.reduce((sum, r) => sum + (Number(r.gold) || 0), 0);
      }
    }
  } catch (e) {}
  
  // Fallback: check wallet gold or default base
  const walletKey = `BREAD_WALLET_${username}`;
  try {
    const rawWallet = localStorage.getItem(walletKey);
    if (rawWallet) {
      const wallet = JSON.parse(rawWallet);
      return (wallet.gold || 0) * 5 + (wallet.winStreak || 0) * 10;
    }
  } catch (e) {}

  return 0;
}

export function recordGameScore(username: string, gold: number): void {
  if (!username) return;
  const historyKey = `BREAD_GAME_HISTORY_${username}`;
  try {
    const raw = localStorage.getItem(historyKey);
    const records = raw ? JSON.parse(raw) : [];
    if (Array.isArray(records)) {
      records.push({ gold, timestamp: Date.now() });
      localStorage.setItem(historyKey, JSON.stringify(records));
    }
  } catch (e) {
    localStorage.setItem(historyKey, JSON.stringify([{ gold, timestamp: Date.now() }]));
  }
}
