export type AiDifficulty = 'beginner' | 'intermediate' | 'advanced';
export type AiPersonality = 'aggressive' | 'conservative' | 'friendly';

export interface UserWallet {
  gold: number;
  silver: number;
  bronze: number;
  winStreak: number;
}

export interface UserAvatar {
  hat: string;        // 'none' | 'baker_cap' | 'gold_chef' | 'royal_crown'
  expression: string; // 'smile' | 'wink' | 'confident' | 'starry'
  background: string; // 'cream' | 'mint' | 'sunset' | 'aurora_gold'
  accessory: string;  // 'none' | 'wooden_spatula' | 'gold_whisk' | 'legendary_dough'
}

export type UiSizeOption = 'compact' | 'large' | 'xlarge';
export type BoardScaleOption = 'compact' | 'normal' | 'large';

export interface GameEnvSettings {
  chatSize: UiSizeOption;
  infoCardSize: UiSizeOption;
  boardScale: BoardScaleOption;
  customNickname: string;
}

export type DailyMissionType =
  | 'harvest_bread_cards'
  | 'harvest_gold_single'
  | 'complete_trades';

export interface DailyMission {
  id: string;
  dateKey: string;
  title: string;
  description: string;
  type: DailyMissionType;
  targetBreadId?: string;
  targetCount: number;
  currentProgress: number;
  bonusWalletGold: number;
  completed: boolean;
}

export interface BreadType {
  id: string;
  name: string;
  englishName: string;
  totalCards: number;
  harvestRatios: { cardsRequired: number; goldAwarded: number }[];
  color: string;       // main theme color
  bgColor: string;     // lighter bg color for cards
  textColor: string;   // text color for high readability
  borderColor: string; // border outline color
}

export interface Card {
  id: string;
  breadId: string;
}

export interface Field {
  breadId: string | null;
  cards: Card[];
}

export interface Player {
  id: number;
  name: string;
  hand: Card[];
  fields: Field[];
  gold: number;
  isAi: boolean;
  difficulty?: AiDifficulty;
  personality?: AiPersonality;
}

export interface ChatMessage {
  id: string;
  senderId: number; // -1 for system
  senderName: string;
  text: string;
  timestamp: string;
  type: 'system' | 'chat' | 'trade' | 'gift';
  tradeOffer?: TradeOffer;
}

export interface TradeOffer {
  id: string;
  proposerId: number;
  receiverId: number; // can be 0 (human) or another AI, or -1 (open offer)
  offeredCards: string[]; // breadId list
  requestedCards: string[]; // breadId list
  isGift: boolean;
  status: 'pending' | 'accepted' | 'declined' | 'countered';
}

export const BREAD_TYPES: BreadType[] = [
  {
    id: 'garlic',
    name: '갈릭빵',
    englishName: 'Garlic Bread',
    totalCards: 6,
    harvestRatios: [
      { cardsRequired: 1, goldAwarded: 1 },
      { cardsRequired: 2, goldAwarded: 2 },
      { cardsRequired: 3, goldAwarded: 3 }
    ],
    color: '#D97706', // Amber-600
    bgColor: '#FEF3C7', // Amber-100
    textColor: '#78350F', // Amber-900
    borderColor: '#F59E0B'
  },
  {
    id: 'sausage',
    name: '소세지빵',
    englishName: 'Sausage Bread',
    totalCards: 8,
    harvestRatios: [
      { cardsRequired: 2, goldAwarded: 1 },
      { cardsRequired: 3, goldAwarded: 2 },
      { cardsRequired: 4, goldAwarded: 3 },
      { cardsRequired: 5, goldAwarded: 4 }
    ],
    color: '#DC2626', // Red-600
    bgColor: '#FEE2E2', // Red-100
    textColor: '#7F1D1D', // Red-900
    borderColor: '#EF4444'
  },
  {
    id: 'croissant',
    name: '크로아상',
    englishName: 'Croissant',
    totalCards: 10,
    harvestRatios: [
      { cardsRequired: 2, goldAwarded: 1 },
      { cardsRequired: 3, goldAwarded: 2 },
      { cardsRequired: 5, goldAwarded: 3 },
      { cardsRequired: 6, goldAwarded: 4 }
    ],
    color: '#EA580C', // Orange-600
    bgColor: '#FFEDD5', // Orange-100
    textColor: '#7C2D12', // Orange-900
    borderColor: '#F97316'
  },
  {
    id: 'cream',
    name: '크림빵',
    englishName: 'Cream Bread',
    totalCards: 12,
    harvestRatios: [
      { cardsRequired: 2, goldAwarded: 1 },
      { cardsRequired: 4, goldAwarded: 2 },
      { cardsRequired: 6, goldAwarded: 3 },
      { cardsRequired: 7, goldAwarded: 4 }
    ],
    color: '#CA8A04', // Yellow-600
    bgColor: '#FEF9C3', // Yellow-100
    textColor: '#713F12', // Yellow-900
    borderColor: '#EAB308'
  },
  {
    id: 'redbean',
    name: '단팥빵',
    englishName: 'Red Bean Bread',
    totalCards: 14,
    harvestRatios: [
      { cardsRequired: 3, goldAwarded: 1 },
      { cardsRequired: 5, goldAwarded: 2 },
      { cardsRequired: 7, goldAwarded: 3 },
      { cardsRequired: 8, goldAwarded: 4 }
    ],
    color: '#9D174D', // Pink-800 (Red bean shade)
    bgColor: '#FCE7F3', // Pink-100
    textColor: '#500724', // Pink-950
    borderColor: '#DB2777'
  },
  {
    id: 'soboro',
    name: '소보루빵',
    englishName: 'Soboro Bread',
    totalCards: 16,
    harvestRatios: [
      { cardsRequired: 3, goldAwarded: 1 },
      { cardsRequired: 6, goldAwarded: 2 },
      { cardsRequired: 8, goldAwarded: 3 },
      { cardsRequired: 9, goldAwarded: 4 }
    ],
    color: '#854D0E', // Yellow-800 (Soboro shade)
    bgColor: '#FEF3C7', // Amber-100
    textColor: '#451A03', // Amber-950
    borderColor: '#9A3412'
  },
  {
    id: 'baguette',
    name: '바게트빵',
    englishName: 'Baguette',
    totalCards: 18,
    harvestRatios: [
      { cardsRequired: 3, goldAwarded: 1 },
      { cardsRequired: 6, goldAwarded: 2 },
      { cardsRequired: 9, goldAwarded: 3 },
      { cardsRequired: 11, goldAwarded: 4 }
    ],
    color: '#B45309', // Amber-700
    bgColor: '#FEF3C7', // Amber-100
    textColor: '#78350F', // Amber-900
    borderColor: '#D97706'
  },
  {
    id: 'white',
    name: '식빵',
    englishName: 'White Bread',
    totalCards: 20,
    harvestRatios: [
      { cardsRequired: 4, goldAwarded: 1 },
      { cardsRequired: 7, goldAwarded: 2 },
      { cardsRequired: 10, goldAwarded: 3 },
      { cardsRequired: 12, goldAwarded: 4 }
    ],
    color: '#16A34A', // Green-600
    bgColor: '#DCFCE7', // Green-100
    textColor: '#14532D', // Green-900
    borderColor: '#22C55E'
  }
];
