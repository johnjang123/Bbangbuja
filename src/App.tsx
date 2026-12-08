import React, { useState, useEffect, useRef } from 'react';
import { Card, Field, Player, ChatMessage, TradeOffer, BREAD_TYPES, BreadType, UserAvatar, UserWallet, GameEnvSettings, DailyMission } from './types';
import { calculateFieldGold, canHarvestField, chooseFieldToHarvest } from './lib/aiEngine';
import { loadOrCreateDailyMission, saveDailyMissionState, applyHarvestToMission, applyTradeToMission } from './lib/dailyMission';
import { AiConfigForm } from './components/AiConfigForm';
import { HandCard } from './components/HandCard';
import { FieldCard } from './components/FieldCard';
import { ChatWindow } from './components/ChatWindow';
import { TradeModal } from './components/TradeModal';
import { BreadSvg } from './components/BreadSvg';
import { HelpCircle, RefreshCw, Trophy, RotateCcw, AlertCircle, Sparkles, Scale, Heart, Sliders, CheckCircle2 } from 'lucide-react';
import { AuthAndOnboarding } from './components/AuthAndOnboarding';
import { FireworksCanvas } from './components/FireworksCanvas';
import { AvatarAndWalletSettings } from './components/AvatarAndWalletSettings';
import { GameEnvSettingsModal } from './components/GameEnvSettingsModal';
import { DailyMissionAchievedModal } from './components/DailyMissionAchievedModal';
import { soundFx } from './lib/soundEffects';
import { evaluateAiAiTrade } from './lib/aiNegotiation';
import { calculateBakerTier, getCumulativeGold, recordGameScore } from './lib/bakerTier';
import { bakeryBgm } from './lib/bakeryBgm';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import { doc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';

const DEFAULT_GAME_ENV_SETTINGS: GameEnvSettings = {
  chatSize: 'large',
  infoCardSize: 'large',
  boardScale: 'normal',
  customNickname: '',
};

export default function App() {
  // Game Setup & Configurations
  const [gameStarted, setGameStarted] = useState(false);
  const [gameEnded, setGameEnded] = useState(false);
  const [aiConfig, setAiConfig] = useState<any>(null);

  // Authentication & Onboarding state
  const [currentUser, setCurrentUser] = useState<string | null>(() => {
    return localStorage.getItem('BREAD_BAKERY_LOGGED_IN_USER') || null;
  });

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isEnvSettingsOpen, setIsEnvSettingsOpen] = useState(false);
  const [envSettings, setEnvSettings] = useState<GameEnvSettings>(() => {
    const loggedIn = localStorage.getItem('BREAD_BAKERY_LOGGED_IN_USER');
    if (loggedIn) {
      const saved = localStorage.getItem(`BREAD_ENV_SETTINGS_${loggedIn}`);
      if (saved) {
        try {
          return { ...DEFAULT_GAME_ENV_SETTINGS, ...JSON.parse(saved) };
        } catch (e) {}
      }
    }
    return DEFAULT_GAME_ENV_SETTINGS;
  });

  const [userAvatar, setUserAvatar] = useState<UserAvatar>(() => {
    const defaultAvatar: UserAvatar = { hat: 'none_hat', expression: 'smile', background: 'cream', accessory: 'none_acc' };
    const loggedIn = localStorage.getItem('BREAD_BAKERY_LOGGED_IN_USER');
    if (loggedIn) {
      const saved = localStorage.getItem(`BREAD_AVATAR_${loggedIn}`);
      if (saved) {
        try { return JSON.parse(saved); } catch (e) {}
      }
    }
    return defaultAvatar;
  });

  // Synchronize avatar & per-user environment settings when user changes
  useEffect(() => {
    if (currentUser) {
      const saved = localStorage.getItem(`BREAD_AVATAR_${currentUser}`);
      if (saved) {
        try { setUserAvatar(JSON.parse(saved)); } catch (e) {}
      } else {
        setUserAvatar({ hat: 'none_hat', expression: 'smile', background: 'cream', accessory: 'none_acc' });
      }

      const savedEnv = localStorage.getItem(`BREAD_ENV_SETTINGS_${currentUser}`);
      if (savedEnv) {
        try {
          setEnvSettings({ ...DEFAULT_GAME_ENV_SETTINGS, ...JSON.parse(savedEnv) });
        } catch (e) {
          setEnvSettings(DEFAULT_GAME_ENV_SETTINGS);
        }
      } else {
        setEnvSettings(DEFAULT_GAME_ENV_SETTINGS);
      }
    }
  }, [currentUser]);

  const activeNickname = (envSettings.customNickname || '').trim() || currentUser || '나';

  const handleSaveEnvSettings = (newSettings: GameEnvSettings) => {
    setEnvSettings(newSettings);
    if (currentUser) {
      localStorage.setItem(`BREAD_ENV_SETTINGS_${currentUser}`, JSON.stringify(newSettings));
    }
    const nextNickname = (newSettings.customNickname || '').trim() || currentUser || '나';
    setPlayers(prev =>
      prev.map((p, idx) => (idx === 0 ? { ...p, name: `${nextNickname} 제빵사` } : p))
    );
  };

  const getAvatarEmojis = (avatarObj: UserAvatar) => {
    const hatEmoji = avatarObj.hat === 'baker_cap' ? '🧢' : avatarObj.hat === 'gold_chef' ? '👑' : avatarObj.hat === 'royal_crown' ? '👑✨' : '';
    const exprEmoji = avatarObj.expression === 'wink' ? '😉' : avatarObj.expression === 'confident' ? '😎' : avatarObj.expression === 'starry' ? '🤩' : '😊';
    const accEmoji = avatarObj.accessory === 'wooden_spatula' ? '🪵' : avatarObj.accessory === 'gold_whisk' ? '🌪️' : avatarObj.accessory === 'legendary_dough' ? '🥐✨' : '';
    return { hatEmoji, exprEmoji, accEmoji };
  };

  // Mediator Trade Confirmation state
  const [mediatorTradeConfirm, setMediatorTradeConfirm] = useState<{
    proposerId: number;
    receiverId: number;
    offeredCards: string[];
    requestedCards: string[];
    isGift: boolean;
    onConfirm: () => void;
  } | null>(null);

  // AI Rematch request state
  const [showAiRematchOffer, setShowAiRematchOffer] = useState<boolean>(false);
  const [aiRematchProposer, setAiRematchProposer] = useState<string>('');

  // Core Game State
  const [deck, setDeck] = useState<Card[]>([]);
  const [discard, setDiscard] = useState<Card[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [activePlayerIndex, setActivePlayerIndex] = useState<number>(0);
  const [phase, setPhase] = useState<number>(1); // Phases 1, 2, 3, 4
  const [reshuffleCount, setReshuffleCount] = useState<number>(0);

  // Phase Specific States
  const [marketCards, setMarketCards] = useState<Card[]>([]);
  const [acquiredCards, setAcquiredCards] = useState<{ [playerId: number]: Card[] }>({
    0: [], 1: [], 2: []
  });
  
  // Phase 1 planting state for human
  const [plantedFirstCard, setPlantedFirstCard] = useState<boolean>(false);
  const [hasPlantedOptionalCard, setHasPlantedOptionalCard] = useState<boolean>(false);
  
  // Active card being planted (e.g. from hand, acquired, or market)
  const [selectedPlantCard, setSelectedPlantCard] = useState<{ card: Card; source: 'hand' | 'acquired' | 'market'; index: number } | null>(null);

  // Trading & Chat
  const [chatLog, setChatLog] = useState<ChatMessage[]>([]);
  const [activeTradeProposal, setActiveTradeProposal] = useState<ChatMessage | null>(null);
  const [isTradeModalOpen, setIsTradeModalOpen] = useState(false);
  const [tradeStats, setTradeStats] = useState<{ [breadId: string]: number }>({});

  // Secret Daily Mission (hidden until achieved) & Fireworks State
  const [dailyMission, setDailyMission] = useState<DailyMission | null>(null);
  const [achievedMissionNotice, setAchievedMissionNotice] = useState<DailyMission | null>(null);
  const [achievedDuringThisMatch, setAchievedDuringThisMatch] = useState<boolean>(false);
  const [fireworksBurstKey, setFireworksBurstKey] = useState<number>(0);
  const walletSyncQueueRef = useRef<Promise<void>>(Promise.resolve());

  // AI Autoplay Controls
  const [isAutoPlayEnabled, setIsAutoPlayEnabled] = useState<boolean>(true);
  const [gameSpeed, setGameSpeed] = useState<number>(1.0);
  const [aiOfferedThisTurn, setAiOfferedThisTurn] = useState<boolean>(false);
  const aiActionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const turnTokenRef = useRef<number>(0);
  const [aiThinkingText, setAiThinkingText] = useState<string>('');

  // Rules Modal
  const [showRules, setShowRules] = useState(false);

  // --- Initialize Game ---
  const handleStartGame = (config: any) => {
    setAiConfig(config);
    
    // Create Deck
    const initialDeck: Card[] = [];
    BREAD_TYPES.forEach(bread => {
      for (let i = 0; i < bread.totalCards; i++) {
        initialDeck.push({
          id: `card-${bread.id}-${i}-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
          breadId: bread.id
        });
      }
    });

    // Shuffle Deck (Fisher-Yates)
    const shuffledDeck = [...initialDeck];
    for (let i = shuffledDeck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffledDeck[i], shuffledDeck[j]] = [shuffledDeck[j], shuffledDeck[i]];
    }

    // Deal 5 cards to each player
    const p0Hand = shuffledDeck.splice(0, 5);
    const p1Hand = shuffledDeck.splice(0, 5);
    const p2Hand = shuffledDeck.splice(0, 5);

    // Initial Players Setup
    const initialPlayers: Player[] = [
      {
        id: 0,
        name: `${activeNickname} 제빵사`,
        hand: p0Hand,
        fields: [
          { breadId: null, cards: [] },
          { breadId: null, cards: [] },
          { breadId: null, cards: [] }
        ],
        gold: 0,
        isAi: false
      },
      {
        id: 1,
        name: config.ai1.name,
        hand: p1Hand,
        fields: [
          { breadId: null, cards: [] },
          { breadId: null, cards: [] },
          { breadId: null, cards: [] }
        ],
        gold: 0,
        isAi: true,
        difficulty: config.ai1.difficulty,
        personality: config.ai1.personality
      },
      {
        id: 2,
        name: config.ai2.name,
        hand: p2Hand,
        fields: [
          { breadId: null, cards: [] },
          { breadId: null, cards: [] },
          { breadId: null, cards: [] }
        ],
        gold: 0,
        isAi: true,
        difficulty: config.ai2.difficulty,
        personality: config.ai2.personality
      }
    ];

    setDeck(shuffledDeck);
    setDiscard([]);
    setPlayers(initialPlayers);
    setActivePlayerIndex(0);
    setPhase(1);
    setReshuffleCount(0);
    setMarketCards([]);
    setAcquiredCards({ 0: [], 1: [], 2: [] });
    setPlantedFirstCard(false);
    setHasPlantedOptionalCard(false);
    setSelectedPlantCard(null);
    setActiveTradeProposal(null);
    setTradeStats({});
    const todayMission = currentUser ? loadOrCreateDailyMission(currentUser) : null;
    setDailyMission(todayMission);
    setAchievedMissionNotice(null);
    setAchievedDuringThisMatch(false);
    setGameEnded(false);
    setGameStarted(true);

    // Initial Chat messages
    const welcomeMsgs: ChatMessage[] = [
      {
        id: 'system-welcome',
        senderId: -1,
        senderName: 'System',
        text: '🍞 빵부자 (Bbangbuja) 게임에 오신 것을 환영합니다! 보난자 규칙이 적용됩니다.',
        timestamp: getFormattedTime(),
        type: 'system'
      },
      {
        id: 'system-welcome-2',
        senderId: -1,
        senderName: 'System',
        text: '모든 플레이어가 5장의 손패와 3개의 밭을 받았습니다. 손패 순서는 절대 바꿀 수 없습니다!',
        timestamp: getFormattedTime(),
        type: 'system'
      },
      {
        id: 'system-turn-0',
        senderId: -1,
        senderName: 'System',
        text: '🧑‍🍳 당신의 차례입니다! 1단계: 손패 가장 앞에 있는 빵을 필수로 심어주세요.',
        timestamp: getFormattedTime(),
        type: 'system'
      }
    ];
    setChatLog(welcomeMsgs);
  };

  const getFormattedTime = () => {
    const now = new Date();
    return now.toTimeString().split(' ')[0].slice(0, 5);
  };

  const addSystemMessage = (text: string) => {
    setChatLog(prev => [
      ...prev,
      {
        id: `sys-${Date.now()}-${Math.random()}`,
        senderId: -1,
        senderName: 'System',
        text,
        timestamp: getFormattedTime(),
        type: 'system'
      }
    ]);
  };

  const addChatMessage = (senderId: number, senderName: string, text: string, type: 'chat' | 'trade' | 'gift' = 'chat', tradeOffer?: TradeOffer) => {
    setChatLog(prev => [
      ...prev,
      {
        id: `msg-${Date.now()}-${Math.random()}`,
        senderId,
        senderName,
        text,
        timestamp: getFormattedTime(),
        type,
        tradeOffer
      }
    ]);
  };

  // --- Deck Drawing Helper with Reshuffle Logic ---
  const drawFromDeck = (count: number, currentDeckState: Card[], currentDiscardState: Card[]): { drawn: Card[], nextDeck: Card[], nextDiscard: Card[], reshuffleIncremented: boolean } => {
    let nextDeck = [...currentDeckState];
    let nextDiscard = [...currentDiscardState];
    const drawn: Card[] = [];
    let reshuffleIncremented = false;

    for (let i = 0; i < count; i++) {
      if (nextDeck.length === 0) {
        // Reshuffle discard pile
        if (nextDiscard.length === 0) {
          // Both deck and discard empty, game must end
          break;
        }
        
        // Shuffle discard to form new deck
        const newDeck = [...nextDiscard];
        for (let k = newDeck.length - 1; k > 0; k--) {
          const j = Math.floor(Math.random() * (k + 1));
          [newDeck[k], newDeck[j]] = [newDeck[j], newDeck[k]];
        }
        nextDeck = newDeck;
        nextDiscard = [];
        reshuffleIncremented = true;
      }

      if (nextDeck.length > 0) {
        drawn.push(nextDeck.shift()!);
      }
    }

    return { drawn, nextDeck, nextDiscard, reshuffleIncremented };
  };

  // --- Harvesting Field ---
  const handleHarvestField = (playerId: number, fieldIndex: number) => {
    soundFx.playHarvest();
    const targetPlayer = players[playerId];
    if (!targetPlayer) return;
    const field = targetPlayer.fields[fieldIndex];
    if (!field || !field.breadId || field.cards.length === 0) return;

    const count = field.cards.length;
    const goldEarned = calculateFieldGold(field.breadId, count);
    const breadName = BREAD_TYPES.find(b => b.id === field.breadId)?.name || '';
    const toDiscard = field.cards.slice(goldEarned);
    const playerName = playerId === 0 ? '나' : targetPlayer.name;

    let completedMission: DailyMission | null = null;
    if (playerId === 0 && dailyMission && !dailyMission.completed && currentUser) {
      const { nextMission, newlyCompleted } = applyHarvestToMission(dailyMission, field.breadId, count, goldEarned);
      if (nextMission) {
        setDailyMission(nextMission);
        saveDailyMissionState(currentUser, nextMission);
        if (newlyCompleted) {
          completedMission = nextMission;
        }
      }
    }

    setPlayers(prev =>
      prev.map((pl, idx) => {
        if (idx !== playerId) return pl;
        return {
          ...pl,
          gold: pl.gold + goldEarned,
          fields: pl.fields.map((f, fIdx) =>
            fIdx === fieldIndex ? { breadId: null, cards: [] } : f
          )
        };
      })
    );

    if (toDiscard.length > 0) {
      setDiscard(prevDisc => [...prevDisc, ...toDiscard]);
    }
    addSystemMessage(`🌾 ${playerName} 제빵사가 [${breadName}] 밭을 수확했습니다! (${count}장 수확 ➔ 골드 ${goldEarned}🪙 획득)`);
    if (completedMission) {
      void awardDailyMissionWalletGold(completedMission);
    }
  };

  // --- Planting Card ---
  const handleSelectPlantCard = (card: Card, source: 'hand' | 'acquired', index: number) => {
    setSelectedPlantCard({ card, source, index });
  };

  const handlePlantAtField = (fieldIndex: number) => {
    if (!selectedPlantCard) return;

    const { card, source, index } = selectedPlantCard;
    const player = players[0];
    const field = player.fields[fieldIndex];

    const breadName = BREAD_TYPES.find(b => b.id === card.breadId)?.name || '';

    // Check if field is empty or matching
    if (field.breadId !== null && field.breadId !== card.breadId) {
      alert(`[오류] 밭 ${fieldIndex + 1}에는 이미 다른 빵(${BREAD_TYPES.find(b => b.id === field.breadId)?.name})이 심겨 있습니다. 먼저 이 밭을 수확하거나 다른 빈 밭을 선택해 주세요.`);
      return;
    }

    // Perform plant
    setPlayers(prev =>
      prev.map((pl, plIdx) => {
        if (plIdx !== 0) return pl;

        const updatedFields = pl.fields.map((f, fIdx) => {
          if (fIdx !== fieldIndex) return f;
          if (f.cards.some(c => c.id === card.id)) return f;
          return {
            ...f,
            breadId: card.breadId,
            cards: [...f.cards, card]
          };
        });

        const updatedHand = source === 'hand'
          ? pl.hand.filter(c => c.id !== card.id)
          : pl.hand;

        return {
          ...pl,
          fields: updatedFields,
          hand: updatedHand
        };
      })
    );

    // Remove card from acquired or market outside updater
    if (source === 'acquired') {
      setAcquiredCards(prevAcq => ({
        ...prevAcq,
        0: (prevAcq[0] || []).filter(c => c.id !== card.id)
      }));
    } else if (source === 'market') {
      setMarketCards(prevMarket => prevMarket.filter(c => c.id !== card.id));
    }

    addSystemMessage(`🌱 내가 밭 ${fieldIndex + 1}에 [${breadName}]을 심었습니다.`);
    soundFx.playPlant();
    setSelectedPlantCard(null);

    // If planting hand card in Phase 1
    if (phase === 1 && source === 'hand') {
      if (!plantedFirstCard) {
        setPlantedFirstCard(true);
        // Prompt optional second plant
        addSystemMessage('🌱 1단계 필수 심기 완료! 두 번째 빵도 추가로 심으시겠습니까? (선택)');
      } else {
        setHasPlantedOptionalCard(true);
        // Force move to phase 2
        handleGoToPhase2();
      }
    }
  };

  const handleSkipOptionalPlant = () => {
    setHasPlantedOptionalCard(true);
    handleGoToPhase2();
  };

  // --- Phase Transitions ---
  const handleGoToPhase2 = () => {
    soundFx.playMarketOpen();
    setPhase(2);
    setPlantedFirstCard(false);
    setHasPlantedOptionalCard(false);
    setSelectedPlantCard(null);

    // Draw 2 cards to market
    const { drawn, nextDeck, nextDiscard, reshuffleIncremented } = drawFromDeck(2, deck, discard);
    setDeck(nextDeck);
    setDiscard(nextDiscard);
    setMarketCards(drawn);

    if (reshuffleIncremented) {
      handleReshuffleHappened();
    }

    const marketNames = drawn.map(c => BREAD_TYPES.find(b => b.id === c.breadId)?.name || '').join(', ');
    addSystemMessage(`📦 2단계: 마켓 오픈! 덱에서 빵 2장이 공개되었습니다: [${marketNames}]`);
    
    // Clear trade proposals
    setActiveTradeProposal(null);

    // Trigger AI trade proposal thoughts
    if (activePlayerIndex === 0) {
      triggerAiTradeProposalThoughts(drawn);
    }
  };

  const handleReshuffleHappened = () => {
    const nextCount = reshuffleCount + 1;
    setReshuffleCount(nextCount);
    addSystemMessage(` 알림: 버린 카드 더미를 재셔플하여 새 드로우 덱을 만들었습니다! (총 ${nextCount}/3회 재셔플 완료)`);
    if (nextCount >= 3) {
      addSystemMessage(`🚨 3번째 재셔플 완료! 이번 드로우 더미가 다 떨어지면 즉시 게임이 최종 종료됩니다.`);
    }
  };

  const handleFinishPhase2 = () => {
    turnTokenRef.current += 1;
    if (aiActionTimeoutRef.current) {
      clearTimeout(aiActionTimeoutRef.current);
      aiActionTimeoutRef.current = null;
    }
    setAiThinkingText('');
    setPhase(3);
    setSelectedPlantCard(null);
    setActiveTradeProposal(null);

    addSystemMessage('🌾 3단계: 이제 마켓에 남은 카드와 거래로 획득한 카드들을 전부 밭에 심어야 합니다.');

    // If there are acquired cards or market cards for active player
    const activePlayerAcquired = acquiredCards[activePlayerIndex] || [];
    const activePlayerId = activePlayerIndex;

    if (activePlayerId !== 0) {
      // AI automatically plants their remaining market cards and acquired cards!
      // This is handled in the AI autoplay engine
    } else {
      // For human:
      // If no acquired cards AND no remaining market cards, we can proceed to Phase 4
      if (activePlayerAcquired.length === 0 && marketCards.length === 0) {
        // auto skip or let them click
      }
    }
  };

  const handleGoToPhase4 = () => {
    setPhase(4);
    setSelectedPlantCard(null);

    // Active player draws 2 cards to the VERY BACK of their hand
    const activePlayer = players[activePlayerIndex];
    const { drawn, nextDeck, nextDiscard, reshuffleIncremented } = drawFromDeck(2, deck, discard);
    
    setDeck(nextDeck);
    setDiscard(nextDiscard);

    if (reshuffleIncremented) {
      handleReshuffleHappened();
    }

    setPlayers(prev =>
      prev.map((p, idx) => {
        if (idx !== activePlayerIndex) return p;
        const existingIds = new Set(p.hand.map(c => c.id));
        const uniqueDrawn = drawn.filter(c => !existingIds.has(c.id));
        return {
          ...p,
          hand: [...p.hand, ...uniqueDrawn]
        };
      })
    );

    const playerName = activePlayerIndex === 0 ? '나' : activePlayer.name;
    addSystemMessage(`📦 4단계: ${playerName} 제빵사가 카드 2장을 새로 받아 손패 맨 뒤에 넣었습니다.`);

    const effectiveReshuffleCount = reshuffleCount + (reshuffleIncremented ? 1 : 0);

    // End Turn & Pass to next player
    setTimeout(() => {
      // Check for Game End conditions (deck is empty and reshuffleCount >= 3)
      if (nextDeck.length === 0 && effectiveReshuffleCount >= 3) {
        endGame();
        return;
      }

      turnTokenRef.current += 1;
      const nextPlayerIdx = (activePlayerIndex + 1) % 3;
      setActivePlayerIndex(nextPlayerIdx);
      setPhase(1);
      
      // Reset variables
      setMarketCards([]);
      setAcquiredCards({ 0: [], 1: [], 2: [] });
      setPlantedFirstCard(false);
      setHasPlantedOptionalCard(false);
      setAiOfferedThisTurn(false);

      const nextPlayer = players[nextPlayerIdx];
      const nextPlayerName = nextPlayerIdx === 0 ? '나' : nextPlayer.name;
      addSystemMessage(`🔄 턴 전환: 이제 [${nextPlayerName}] 제빵사의 차례입니다.`);

      if (nextPlayerIdx === 0) {
        addSystemMessage('🧑‍🍳 당신의 차례입니다! 1단계: 손패 맨 앞의 빵을 심어주세요.');
      }
    }, 1500 / gameSpeed);
  };

  const handleSendUserChatMessage = (text: string) => {
    const playerName = activeNickname;
    // Add human message to chat log with their customized registered username!
    addChatMessage(0, playerName, text);

    const cleanText = text.trim();
    if (!cleanText) return;

    const p1 = players[1];
    const p2 = players[2];
    if (!p1 || !p2) return;

    const humanPlayer = players[0];
    const humanFieldsDesc = humanPlayer
      ? humanPlayer.fields.map(f => f.breadId ? `${BREAD_TYPES.find(b => b.id === f.breadId)?.name} ${f.cards.length}장` : '비어있음')
      : [];

    // Helper to get Gemini API response for an AI player
    const fetchAiReply = async (aiPlayer: Player) => {
      try {
        const response = await fetch('/api/gemini/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            playerName,
            nickname: activeNickname,
            aiName: aiPlayer.name,
            aiPersonality: aiPlayer.personality,
            userMessage: cleanText,
            aiHand: aiPlayer.hand.map(c => BREAD_TYPES.find(b => b.id === c.breadId)?.name || c.breadId),
            aiFields: aiPlayer.fields.map(f => f.breadId ? `${BREAD_TYPES.find(b => b.id === f.breadId)?.name} ${f.cards.length}장` : '비어있음'),
            humanFields: humanFieldsDesc,
            history: chatLog.slice(-4).map(msg => ({ sender: msg.senderId === 0 ? playerName : msg.senderName, text: msg.text }))
          })
        });
        const data = await response.json();
        if (!response.ok) {
          return { error: data.error || 'AI 채팅 응답 중 오류가 발생했습니다.' };
        }
        return { text: data.text as string };
      } catch (e: any) {
        console.error("Gemini API proxy chat error:", e);
        return { error: '서버와의 AI 채팅 연결에 실패했습니다.' };
      }
    };

    // Stagger AI player replies
    setTimeout(async () => {
      const res1 = await fetchAiReply(p1);
      if (res1.text) {
        addChatMessage(1, p1.name, res1.text);
      } else if (res1.error) {
        addSystemMessage(`⚠️ [${p1.name}] 채팅 오류: ${res1.error}`);
      }
    }, 800 / gameSpeed);

    setTimeout(async () => {
      const res2 = await fetchAiReply(p2);
      if (res2.text) {
        addChatMessage(2, p2.name, res2.text);
      } else if (res2.error) {
        addSystemMessage(`⚠️ [${p2.name}] 채팅 오류: ${res2.error}`);
      }
    }, 1800 / gameSpeed);
  };

  // --- AI Proactive Trading Proposals (Gemini-powered, varied every turn) ---
  const triggerAiTradeProposalThoughts = (currentMarket: Card[]) => {
    if (currentMarket.length === 0) return;

    const capturedToken = ++turnTokenRef.current;
    setAiThinkingText('상대 제빵사 AI가 마켓과 패를 분석해 거래 전략을 고민 중입니다...');

    const timeout = setTimeout(async () => {
      aiActionTimeoutRef.current = null;
      if (turnTokenRef.current !== capturedToken) return;

      const aiList = players.filter(p => p.isAi).map(p => ({
        id: p.id,
        name: p.name,
        personality: p.personality,
        difficulty: p.difficulty,
        gold: p.gold,
        hand: p.hand.map(c => c.breadId),
        fields: p.fields.map(f => ({ breadId: f.breadId, count: f.cards.length }))
      }));

      const humanPlayer = players[0];
      const recentProposalTexts = chatLog
        .filter(m => m.type === 'trade' || m.type === 'gift')
        .slice(-6)
        .map(m => `${m.senderName}: ${m.text}`);

      try {
        const response = await fetch('/api/gemini/propose-trade', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'human_turn_market',
            playerName: activeNickname,
            nickname: activeNickname,
            aiPlayers: aiList,
            humanFields: (humanPlayer?.fields || []).map(f => ({ breadId: f.breadId, count: f.cards.length })),
            humanHandCount: humanPlayer?.hand.length || 0,
            marketBreads: currentMarket.map(c => c.breadId),
            previousProposals: recentProposalTexts
          })
        });

        const data = await response.json();
        if (turnTokenRef.current !== capturedToken) return;

        if (!response.ok) {
          addSystemMessage(`⚠️ AI 거래 제안 오류: ${data.error || 'Gemini API 호출 실패'}`);
          return;
        }

        const sender = players.find(p => p.id === data.proposerId) || players[1];
        if (!sender) return;

        if (data.shouldPropose && Array.isArray(data.offeredCards) && data.offeredCards.length > 0) {
          const proposalMsg: ChatMessage = {
            id: `prop-${Date.now()}`,
            senderId: sender.id,
            senderName: sender.name,
            text: data.message,
            timestamp: getFormattedTime(),
            type: data.isGift ? 'gift' : 'trade',
            tradeOffer: {
              id: `to-${Date.now()}`,
              proposerId: sender.id,
              receiverId: 0,
              offeredCards: data.offeredCards,
              requestedCards: data.isGift ? [] : (data.requestedCards || []),
              isGift: Boolean(data.isGift),
              status: 'pending'
            }
          };

          setChatLog(prev => [...prev, proposalMsg]);
          setActiveTradeProposal(proposalMsg);
        } else if (data.message) {
          addChatMessage(sender.id, sender.name, data.message);
        }
      } catch (e) {
        console.error('Gemini API propose-trade error:', e);
        if (turnTokenRef.current === capturedToken) {
          addSystemMessage('⚠️ AI 거래 제안 서버 연결에 실패했습니다.');
        }
      } finally {
        if (turnTokenRef.current === capturedToken) {
          setAiThinkingText('');
        }
      }
    }, 1200 / gameSpeed);

    if (aiActionTimeoutRef.current) clearTimeout(aiActionTimeoutRef.current);
    aiActionTimeoutRef.current = timeout;
  };

  // --- Human Proposing Trade to AI ---
  const handleOpenTradeModal = () => {
    setIsTradeModalOpen(true);
  };

  const handleSendTradeOffer = async (targetId: number, offeredBreadIds: string[], requestedBreadIds: string[], isGift: boolean) => {
    setIsTradeModalOpen(false);

    const targetPlayer = players[targetId];
    if (!targetPlayer) return;

    const offNames = offeredBreadIds.map(id => BREAD_TYPES.find(b => b.id === id)?.name || id).join(', ');
    const reqNames = requestedBreadIds.map(id => BREAD_TYPES.find(b => b.id === id)?.name || id).join(', ');

    // Send chat bubble from human
    const offerText = isGift
      ? `선물로 [${offNames}]을 드릴게요! 제 손패 정리를 도와주세요.`
      : `제가 [${offNames}]을 드릴 테니, [${reqNames}]이랑 거래하실래요?`;

    addChatMessage(0, '나', offerText);

    // AI evaluates using Gemini API
    setAiThinkingText(`${targetPlayer.name} 제빵사 AI가 거래 조건을 심사 중입니다...`);

    try {
      const response = await fetch('/api/gemini/evaluate-trade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerName: activeNickname,
          nickname: activeNickname,
          targetPlayer: {
            id: targetPlayer.id,
            name: targetPlayer.name,
            personality: targetPlayer.personality,
            difficulty: targetPlayer.difficulty,
            gold: targetPlayer.gold,
            hand: targetPlayer.hand.map(c => c.breadId),
            fields: targetPlayer.fields.map(f => ({ breadId: f.breadId, count: f.cards.length }))
          },
          offeredBreadIds,
          requestedBreadIds,
          isGift
        })
      });

      const data = await response.json();
      if (!response.ok) {
        addSystemMessage(`⚠️ [${targetPlayer.name}] 거래 판단 오류: ${data.error || 'Gemini API 호출 실패'}`);
        return;
      }

      addChatMessage(targetPlayer.id, targetPlayer.name, data.reason);

      if (data.accept) {
        triggerMediatorReview(0, targetId, offeredBreadIds, requestedBreadIds, isGift, () => {
          executeTrade(0, targetId, offeredBreadIds, requestedBreadIds, isGift);
        });
      }
    } catch (e) {
      console.error('Gemini API evaluate-trade error:', e);
      addSystemMessage('⚠️ 거래 판단 서버 연결에 실패했습니다.');
    } finally {
      setAiThinkingText('');
    }
  };

  // --- Mediator AI Fair Trade Intercept ---
  const triggerMediatorReview = (
    proposerId: number,
    receiverId: number,
    offeredCards: string[],
    requestedCards: string[],
    isGift: boolean,
    onConfirm: () => void
  ) => {
    const proposerName = proposerId === 0 ? (currentUser ? `${currentUser}` : '나') : players[proposerId].name;
    const receiverName = receiverId === 0 ? (currentUser ? `${currentUser}` : '나') : players[receiverId].name;
    
    const offNames = offeredCards.map(id => BREAD_TYPES.find(b => b.id === id)?.name || id).join(', ');
    const reqNames = requestedCards.map(id => BREAD_TYPES.find(b => b.id === id)?.name || id).join(', ');

    const text = isGift
      ? `⚖️ [중개인 베이키]: [${proposerName}] 제빵사님이 [${receiverName}] 제빵사님에게 [${offNames}]을 선물하려고 합니다. 중개 공정 거래 심사를 진행합니다. 정말로 승인하십니까?`
      : `⚖️ [중개인 베이키]: [${proposerName}] 제빵사님의 [${offNames}] ➔ [${receiverName}] 제빵사님의 [${reqNames}] 교환 제안이 상호 합의되었습니다. 중개 공정 거래 심사를 진행합니다. 정말로 승인하십니까?`;

    // Add mediator message to chat log
    const mediatorMsg: ChatMessage = {
      id: `mediator-${Date.now()}`,
      senderId: -1, // Mediator identifier
      senderName: '중개인 베이키 ⚖️',
      text: text,
      timestamp: getFormattedTime(),
      type: 'system'
    };

    setChatLog(prev => [...prev, mediatorMsg]);

    setMediatorTradeConfirm({
      proposerId,
      receiverId,
      offeredCards,
      requestedCards,
      isGift,
      onConfirm
    });
  };

  // --- Executing Trade Swap ---
  const executeTrade = (proposerId: number, receiverId: number, offeredBreads: string[], requestedBreads: string[], isGift: boolean) => {
    const nextMarket = [...marketCards];
    const propAcquired: Card[] = [];
    const recAcquired: Card[] = [];

    const nextPlayers = players.map(p => ({
      ...p,
      hand: [...p.hand],
      fields: p.fields.map(f => ({ ...f, cards: [...f.cards] }))
    }));

    const prop = nextPlayers[proposerId];
    const rec = nextPlayers[receiverId];

    if (prop && rec) {
      // 1. Move offered cards (from market if proposer is active player, or from proposer hand)
      offeredBreads.forEach(bId => {
        let cardToMove: Card | null = null;
        if (proposerId === activePlayerIndex) {
          const mIdx = nextMarket.findIndex(c => c.breadId === bId);
          if (mIdx !== -1) {
            cardToMove = nextMarket[mIdx];
            nextMarket.splice(mIdx, 1);
          }
        }

        if (!cardToMove) {
          const hIdx = prop.hand.findIndex(c => c.breadId === bId);
          if (hIdx !== -1) {
            cardToMove = prop.hand[hIdx];
            prop.hand.splice(hIdx, 1);
          }
        }

        if (cardToMove) {
          recAcquired.push(cardToMove);
        }
      });

      // 2. Move requested cards (from market if receiver is active player, or from receiver hand)
      if (!isGift) {
        requestedBreads.forEach(bId => {
          let cardToMove: Card | null = null;
          if (receiverId === activePlayerIndex) {
            const mIdx = nextMarket.findIndex(c => c.breadId === bId);
            if (mIdx !== -1) {
              cardToMove = nextMarket[mIdx];
              nextMarket.splice(mIdx, 1);
            }
          }

          if (!cardToMove) {
            const hIdx = rec.hand.findIndex(c => c.breadId === bId);
            if (hIdx !== -1) {
              cardToMove = rec.hand[hIdx];
              rec.hand.splice(hIdx, 1);
            }
          }

          if (cardToMove) {
            propAcquired.push(cardToMove);
          }
        });
      }
    }

    let completedMission: DailyMission | null = null;
    if ((proposerId === 0 || receiverId === 0) && dailyMission && !dailyMission.completed && currentUser) {
      const { nextMission, newlyCompleted } = applyTradeToMission(dailyMission);
      if (nextMission) {
        setDailyMission(nextMission);
        saveDailyMissionState(currentUser, nextMission);
        if (newlyCompleted) {
          completedMission = nextMission;
        }
      }
    }

    setPlayers(nextPlayers);
    setMarketCards(nextMarket);

    // Add to acquired lists (deduplicated by card.id)
    setAcquiredCards(prevAcq => {
      const existingPropIds = new Set((prevAcq[proposerId] || []).map(c => c.id));
      const existingRecIds = new Set((prevAcq[receiverId] || []).map(c => c.id));
      return {
        ...prevAcq,
        [proposerId]: [
          ...(prevAcq[proposerId] || []),
          ...propAcquired.filter(c => !existingPropIds.has(c.id))
        ],
        [receiverId]: [
          ...(prevAcq[receiverId] || []),
          ...recAcquired.filter(c => !existingRecIds.has(c.id))
        ]
      };
    });

    // Update trade statistics
    setTradeStats(prev => {
      const next = { ...prev };
      offeredBreads.forEach(bId => {
        next[bId] = (next[bId] || 0) + 1;
      });
      if (!isGift) {
        requestedBreads.forEach(bId => {
          next[bId] = (next[bId] || 0) + 1;
        });
      }
      return next;
    });

    const pName = proposerId === 0 ? '나' : players[proposerId]?.name || `AI ${proposerId}`;
    const rName = receiverId === 0 ? '나' : players[receiverId]?.name || `AI ${receiverId}`;
    soundFx.playTradeSuccess();
    addSystemMessage(`🤝 거래 완료! [${pName}]과 [${rName}] 제빵사의 빵 교환이 이루어졌습니다.`);
    if (completedMission) {
      void awardDailyMissionWalletGold(completedMission);
    }
  };

  // --- Human response to AI offers ---
  const handleAcceptProposal = (proposalId: string) => {
    if (!activeTradeProposal || !activeTradeProposal.tradeOffer) return;
    const offer = activeTradeProposal.tradeOffer;

    if (!offer.isGift && offer.requestedCards.length > 0) {
      const availablePool = [
        ...(activePlayerIndex === 0 ? marketCards.map(c => c.breadId) : []),
        ...(players[0]?.hand.map(c => c.breadId) || [])
      ];
      const missingBreads: string[] = [];
      for (const reqId of offer.requestedCards) {
        const idx = availablePool.indexOf(reqId);
        if (idx !== -1) {
          availablePool.splice(idx, 1);
        } else {
          missingBreads.push(BREAD_TYPES.find(b => b.id === reqId)?.name || reqId);
        }
      }
      if (missingBreads.length > 0) {
        addSystemMessage(`⚠️ 요청받은 빵([${missingBreads.join(', ')}])이 내 손패(또는 마켓)에 없어 그대로 수락할 수 없습니다. '역제안' 버튼을 눌러 다른 빵을 제안해 보세요!`);
        return;
      }
    }

    setActiveTradeProposal(null);
    addChatMessage(0, '나', '좋습니다! 그 조건으로 거래하시죠. 🥐');

    // Route AI-to-Human offer acceptance through Mediator AI
    triggerMediatorReview(offer.proposerId, 0, offer.offeredCards, offer.requestedCards, offer.isGift, () => {
      executeTrade(offer.proposerId, 0, offer.offeredCards, offer.requestedCards, offer.isGift);
    });
  };

  const handleDeclineProposal = (proposalId: string) => {
    setActiveTradeProposal(null);
    addChatMessage(0, '나', '죄송합니다, 이번 제안은 거절할게요.');
  };

  const handleCounterProposal = (proposalId: string) => {
    if (!activeTradeProposal || !activeTradeProposal.tradeOffer) return;
    const offer = activeTradeProposal.tradeOffer;

    // Open Trade Modal with preset target
    setActiveTradeProposal(null);
    setIsTradeModalOpen(true);
    addChatMessage(0, '나', '조건을 다시 조율해 봐요. 역제안을 보냅니다!');
  };

  // --- AI Autoplay Loop ---
  useEffect(() => {
    if (!gameStarted || gameEnded || activePlayerIndex === 0) return;

    // AI Autoplay is triggered if enabled
    if (isAutoPlayEnabled) {
      const timeoutId = runAiTurnStep();
      return () => {
        if (timeoutId) clearTimeout(timeoutId);
      };
    }
  }, [gameStarted, gameEnded, activePlayerIndex, phase, isAutoPlayEnabled]);

  const runAiTurnStep = () => {
    const ai = players[activePlayerIndex];
    if (!ai) return null;
    if (aiActionTimeoutRef.current) {
      clearTimeout(aiActionTimeoutRef.current);
    }
    setAiThinkingText(`${ai.name} 제빵사가 행동을 취하고 있습니다...`);

    const timeout = setTimeout(() => {
      aiActionTimeoutRef.current = null;
      setAiThinkingText('');

      if (phase === 1) {
        // AI Phase 1: Mandatory Plant front card
        if (ai.hand.length > 0) {
          const frontCard = ai.hand[0];
          const breadName = BREAD_TYPES.find(b => b.id === frontCard.breadId)?.name || '';

          const clonedHand = [...ai.hand];
          const clonedFields = ai.fields.map(f => ({ ...f, cards: [...f.cards] }));
          let nextGold = ai.gold;
          const discardedCards: Card[] = [];
          const phase1Logs: string[] = [];

          const tempPlayer: Player = {
            ...ai,
            hand: clonedHand,
            fields: clonedFields,
            gold: nextGold
          };

          // AI tries to find a matching field or empty field
          let fieldIdx = clonedFields.findIndex(f => f.breadId === frontCard.breadId);
          if (fieldIdx === -1) {
            fieldIdx = clonedFields.findIndex(f => f.breadId === null);
          }

          // If no matching or empty fields, force harvest
          if (fieldIdx === -1) {
            const harvestIdx = chooseFieldToHarvest(tempPlayer);
            const field = clonedFields[harvestIdx];
            const count = field.cards.length;
            const goldEarned = calculateFieldGold(field.breadId!, count);
            const harvestBreadName = BREAD_TYPES.find(b => b.id === field.breadId)?.name || '';

            nextGold += goldEarned;
            discardedCards.push(...field.cards.slice(goldEarned));

            clonedFields[harvestIdx] = { breadId: null, cards: [] };
            phase1Logs.push(`🌾 ${ai.name} 제빵사가 공간 마련을 위해 [${harvestBreadName}] 밭을 수확했습니다! (${count}장 ➔ 골드 ${goldEarned}🪙)`);

            fieldIdx = harvestIdx;
          }

          // Plant front card
          clonedFields[fieldIdx] = {
            breadId: frontCard.breadId,
            cards: [...clonedFields[fieldIdx].cards, frontCard]
          };
          clonedHand.shift();
          phase1Logs.push(`🌱 ${ai.name} 제빵사가 밭 ${fieldIdx + 1}에 [${breadName}]을 필수 심기 했습니다.`);

          // Optional 2nd card plant for AI
          if (clonedHand.length > 0) {
            const secondCard = clonedHand[0];
            const secondMatchIdx = clonedFields.findIndex(f => f.breadId === secondCard.breadId);
            const secondEmptyIdx = clonedFields.findIndex(f => f.breadId === null);

            if (secondMatchIdx !== -1) {
              clonedFields[secondMatchIdx] = {
                ...clonedFields[secondMatchIdx],
                cards: [...clonedFields[secondMatchIdx].cards, secondCard]
              };
              clonedHand.shift();
              phase1Logs.push(`🌱 [선택 심기] ${ai.name} 제빵사가 기존 [${BREAD_TYPES.find(b => b.id === secondCard.breadId)?.name}] 밭에 추가로 심었습니다.`);
            } else if (secondEmptyIdx !== -1) {
              clonedFields[secondEmptyIdx] = {
                breadId: secondCard.breadId,
                cards: [secondCard]
              };
              clonedHand.shift();
              phase1Logs.push(`🌱 [선택 심기] ${ai.name} 제빵사가 새 빈 밭에 [${BREAD_TYPES.find(b => b.id === secondCard.breadId)?.name}]을 심었습니다.`);
            }
          }

          setPlayers(prev =>
            prev.map((pl, idx) =>
              idx === activePlayerIndex
                ? { ...pl, hand: clonedHand, fields: clonedFields, gold: nextGold }
                : pl
            )
          );
          if (discardedCards.length > 0) {
            setDiscard(prevD => [...prevD, ...discardedCards]);
          }
          phase1Logs.forEach(msg => addSystemMessage(msg));
        }

        // Move to Phase 2
        setPhase(2);
        soundFx.playMarketOpen();
        const { drawn, nextDeck, nextDiscard, reshuffleIncremented } = drawFromDeck(2, deck, discard);
        setDeck(nextDeck);
        setDiscard(nextDiscard);
        setMarketCards(drawn);

        if (reshuffleIncremented) {
          handleReshuffleHappened();
        }

        const marketNames = drawn.map(c => BREAD_TYPES.find(b => b.id === c.breadId)?.name || '').join(', ');
        addSystemMessage(`📦 2단계: ${ai.name} 제빵사가 덱에서 빵 2장을 열었습니다: [${marketNames}]`);

      } else if (phase === 2) {
        // Evaluate AI-to-AI autonomous trade first
        const otherAis = players.filter(p => p.isAi && p.id !== ai.id);
        if (otherAis.length > 0 && Math.random() < 0.6) {
          const partnerAi = otherAis[Math.floor(Math.random() * otherAis.length)];
          void (async () => {
            const aiAiResult = await evaluateAiAiTrade(ai, partnerAi, marketCards);
            if (aiAiResult && aiAiResult.shouldTrade) {
              addChatMessage(ai.id, ai.name, aiAiResult.message);
              soundFx.playTradeSuccess();
              executeTrade(aiAiResult.proposerId, aiAiResult.receiverId, aiAiResult.offeredCards, aiAiResult.requestedCards, false);
            }
          })();
        }

        if (aiOfferedThisTurn) {
          // Already proposed once this turn, skip directly to Phase 3
          handleFinishPhase2();
        } else {
          // AI Phase 2: Gemini-powered varied trade proposal
          const capturedToken = ++turnTokenRef.current;
          setAiOfferedThisTurn(true);
          setAiThinkingText(`${ai.name} 제빵사 AI가 이번 차례 거래 제안을 구상 중입니다...`);

          const humanPlayer = players[0];
          const recentProposalTexts = chatLog
            .filter(m => m.type === 'trade' || m.type === 'gift')
            .slice(-6)
            .map(m => `${m.senderName}: ${m.text}`);

          void (async () => {
            try {
              const response = await fetch('/api/gemini/propose-trade', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  mode: 'ai_turn_market',
                  playerName: activeNickname,
                  nickname: activeNickname,
                  aiPlayers: [
                    {
                      id: ai.id,
                      name: ai.name,
                      personality: ai.personality,
                      difficulty: ai.difficulty,
                      gold: ai.gold,
                      hand: ai.hand.map(c => c.breadId),
                      fields: ai.fields.map(f => ({ breadId: f.breadId, count: f.cards.length }))
                    }
                  ],
                  humanFields: (humanPlayer?.fields || []).map(f => ({ breadId: f.breadId, count: f.cards.length })),
                  humanHandCount: humanPlayer?.hand.length || 0,
                  marketBreads: marketCards.map(c => c.breadId),
                  previousProposals: recentProposalTexts
                })
              });

              const data = await response.json();
              if (turnTokenRef.current !== capturedToken) return;

              if (!response.ok) {
                addSystemMessage(`⚠️ [${ai.name}] 거래 제안 오류: ${data.error || 'Gemini API 호출 실패'}`);
                handleFinishPhase2();
                return;
              }

              if (data.shouldPropose && Array.isArray(data.offeredCards) && data.offeredCards.length > 0) {
                const proposalMsg: ChatMessage = {
                  id: `prop-${Date.now()}`,
                  senderId: activePlayerIndex,
                  senderName: ai.name,
                  text: data.message,
                  timestamp: getFormattedTime(),
                  type: data.isGift ? 'gift' : 'trade',
                  tradeOffer: {
                    id: `to-${Date.now()}`,
                    proposerId: activePlayerIndex,
                    receiverId: 0,
                    offeredCards: data.offeredCards,
                    requestedCards: data.isGift ? [] : (data.requestedCards || []),
                    isGift: Boolean(data.isGift),
                    status: 'pending'
                  }
                };

                setChatLog(prev => [...prev, proposalMsg]);
                setActiveTradeProposal(proposalMsg);

                // Pause autoplay to let human respond
                setIsAutoPlayEnabled(false);
                addSystemMessage(`📢 알림: ${ai.name} 제빵사의 거래 제안으로 자동 진행이 일시정지되었습니다.`);
              } else {
                if (data.message) {
                  addChatMessage(ai.id, ai.name, data.message);
                }
                handleFinishPhase2();
              }
            } catch (e) {
              console.error('Gemini API AI-turn propose-trade error:', e);
              if (turnTokenRef.current === capturedToken) {
                addSystemMessage(`⚠️ [${ai.name}] 거래 제안 서버 연결에 실패해 3단계로 넘어갑니다.`);
                handleFinishPhase2();
              }
            } finally {
              if (turnTokenRef.current === capturedToken) {
                setAiThinkingText('');
              }
            }
          })();
        }

      } else if (phase === 3) {
        // AI Phase 3: Plant acquired cards and remaining market cards
        const acq = acquiredCards[activePlayerIndex] || [];
        const toPlant = [...acq, ...marketCards];
        const clonedFields = ai.fields.map(f => ({ ...f, cards: [...f.cards] }));
        let nextGold = ai.gold;
        const discardedCards: Card[] = [];
        const phase3Logs: string[] = [];

        const tempPlayer: Player = {
          ...ai,
          fields: clonedFields,
          gold: nextGold
        };

        toPlant.forEach(card => {
          let fIdx = clonedFields.findIndex(f => f.breadId === card.breadId);
          if (fIdx === -1) {
            fIdx = clonedFields.findIndex(f => f.breadId === null);
          }

          if (fIdx === -1) {
            const harvestIdx = chooseFieldToHarvest(tempPlayer);
            const field = clonedFields[harvestIdx];
            const count = field.cards.length;
            const goldEarned = calculateFieldGold(field.breadId!, count);
            const harvestBreadName = BREAD_TYPES.find(b => b.id === field.breadId)?.name || '';

            nextGold += goldEarned;
            tempPlayer.gold = nextGold;
            discardedCards.push(...field.cards.slice(goldEarned));

            clonedFields[harvestIdx] = { breadId: null, cards: [] };
            phase3Logs.push(`🌾 ${ai.name} 제빵사가 마켓 빵 수령을 위해 [${harvestBreadName}] 밭을 수확했습니다! (골드 +${goldEarned}🪙)`);

            fIdx = harvestIdx;
          }

          clonedFields[fIdx] = {
            breadId: card.breadId,
            cards: [...clonedFields[fIdx].cards, card]
          };
          phase3Logs.push(`🌱 ${ai.name} 제빵사가 밭 ${fIdx + 1}에 획득한 [${BREAD_TYPES.find(b => b.id === card.breadId)?.name}]을 심었습니다.`);
        });

        setPlayers(prev =>
          prev.map((pl, idx) =>
            idx === activePlayerIndex
              ? { ...pl, fields: clonedFields, gold: nextGold }
              : pl
          )
        );
        if (discardedCards.length > 0) {
          setDiscard(prevD => [...prevD, ...discardedCards]);
        }
        setMarketCards([]);
        setAcquiredCards(prevAcq => ({ ...prevAcq, [activePlayerIndex]: [] }));
        phase3Logs.forEach(msg => addSystemMessage(msg));

        // Go to Phase 4
        handleGoToPhase4();
      }

    }, 2000 / gameSpeed);

    aiActionTimeoutRef.current = timeout;
    return timeout;
  };

  const handleForceNextAiStep = () => {
    if (aiActionTimeoutRef.current) {
      clearTimeout(aiActionTimeoutRef.current);
      aiActionTimeoutRef.current = null;
    }
    setAiThinkingText('');
    runAiTurnStep();
  };

  const handleResumeAutoPlay = () => {
    setIsAutoPlayEnabled(true);
    addSystemMessage('📢 알림: 거래 응답이 접수되어 AI 자동 진행을 재개합니다.');
  };

  // --- Secret Daily Mission Immediate Avatar Gold Reward ---
  const awardDailyMissionWalletGold = (mission: DailyMission) => {
    setAchievedDuringThisMatch(true);
    setAchievedMissionNotice(mission);
    addSystemMessage(`🎉 [오늘의 비밀 미션 달성!] "${mission.title}" 완료 — 아바타 상점에서 사용 가능한 금화 +${mission.bonusWalletGold}개 🪙가 지급되었습니다!`);

    if (!currentUser) return;
    walletSyncQueueRef.current = walletSyncQueueRef.current.then(async () => {
      const walletKey = `BREAD_WALLET_${currentUser}`;
      const savedWallet = localStorage.getItem(walletKey);
      let currentWallet: UserWallet = { gold: 1, silver: 5, bronze: 10, winStreak: 0 };
      if (savedWallet) {
        try { currentWallet = JSON.parse(savedWallet); } catch (e) {}
      }

      if (auth.currentUser) {
        const userPath = `users/${auth.currentUser.uid}`;
        try {
          const snap = await getDoc(doc(db, 'users', auth.currentUser.uid));
          if (snap.exists() && snap.data()?.wallet) {
            currentWallet = { ...currentWallet, ...snap.data().wallet };
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, userPath);
        }
      }

      currentWallet.gold = (currentWallet.gold || 0) + mission.bonusWalletGold;
      localStorage.setItem(walletKey, JSON.stringify(currentWallet));

      if (auth.currentUser) {
        const userPath = `users/${auth.currentUser.uid}`;
        try {
          await updateDoc(doc(db, 'users', auth.currentUser.uid), {
            wallet: currentWallet,
            updatedAt: serverTimestamp()
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, userPath);
        }
      }
    });
  };

  // --- End of Game ---
  const endGame = () => {
    setGameEnded(true);
    setFireworksBurstKey(prev => prev + 1);

    let workingMission = dailyMission;
    let newlyCompletedAtEnd: DailyMission | null = null;

    // Auto harvest all fields at the end to maximize final scores (pure immutable compute)
    const harvestedPlayers = players.map((player) => {
      let addedGold = 0;
      player.fields.forEach((field) => {
        if (field.breadId && field.cards.length > 0) {
          const fieldGold = calculateFieldGold(field.breadId, field.cards.length);
          addedGold += fieldGold;

          if (player.id === 0 && workingMission && !workingMission.completed) {
            const { nextMission, newlyCompleted } = applyHarvestToMission(
              workingMission,
              field.breadId,
              field.cards.length,
              fieldGold
            );
            workingMission = nextMission;
            if (newlyCompleted && nextMission) {
              newlyCompletedAtEnd = nextMission;
            }
          }
        }
      });

      return {
        ...player,
        gold: player.gold + addedGold,
        fields: [
          { breadId: null, cards: [] },
          { breadId: null, cards: [] },
          { breadId: null, cards: [] }
        ] as Field[]
      };
    });

    if (workingMission && currentUser) {
      setDailyMission(workingMission);
      saveDailyMissionState(currentUser, workingMission);
    }
    setPlayers(harvestedPlayers);
    addSystemMessage('🏁 게임이 드디어 최종 종료되었습니다! 모든 남아있던 밭의 수확을 마치고 최종 골드를 산출합니다.');
    if (newlyCompletedAtEnd) {
      awardDailyMissionWalletGold(newlyCompletedAtEnd);
    }

    // Schedule AI Rematch Proactive Challenge if Human won!
    setTimeout(() => {
      if (harvestedPlayers.length === 0) return;
      let winner = harvestedPlayers[0];
      let isTie = false;

      for (let i = 1; i < harvestedPlayers.length; i++) {
        if (harvestedPlayers[i].gold > winner.gold) {
          winner = harvestedPlayers[i];
          isTie = false;
        } else if (harvestedPlayers[i].gold === winner.gold) {
          isTie = true;
        }
      }

      const overallDifficulty = harvestedPlayers[1]?.difficulty || 'intermediate';
      const isHumanWinner = winner.id === 0 && !isTie;

      // Record score for Baker Tier calculation
      if (currentUser && harvestedPlayers[0]) {
        recordGameScore(currentUser, harvestedPlayers[0].gold);
      }

      // Award match completion wallet currency
      rewardGameCompletion(isHumanWinner, overallDifficulty);

      if (winner.id === 0 && !isTie) {
        const sortedAis = [...harvestedPlayers].filter(p => p.isAi).sort((a, b) => a.gold - b.gold);
        if (sortedAis.length > 0) {
          const loserAi = sortedAis[0];
          setAiRematchProposer(loserAi.name);
          setShowAiRematchOffer(true);

          const nickname = currentUser || '나';
          addChatMessage(
            loserAi.id,
            loserAi.name,
            `으윽... 완전히 패배했습니다! 😭 저의 최종 골드는 ${loserAi.gold}🪙이군요... [${nickname}] 제빵사님, 정말 엄청난 수확 타이밍이었습니다! 이대로 물러설 순 없죠. 복수전을 요청합니다! 재시합 도전장을 수락해 주세요! ✉️`
          );
        }
      }
    }, 2000 / gameSpeed);
  };

  const rewardGameCompletion = (isWin: boolean, difficulty: string) => {
    if (!currentUser) return;
    walletSyncQueueRef.current = walletSyncQueueRef.current.then(async () => {
      const walletKey = `BREAD_WALLET_${currentUser}`;
      const savedWallet = localStorage.getItem(walletKey);
      let currentWallet: UserWallet = { gold: 1, silver: 5, bronze: 10, winStreak: 0 };
      if (savedWallet) {
        try { currentWallet = JSON.parse(savedWallet); } catch (e) {}
      }

      if (auth.currentUser) {
        const userPath = `users/${auth.currentUser.uid}`;
        try {
          const snap = await getDoc(doc(db, 'users', auth.currentUser.uid));
          if (snap.exists() && snap.data()?.wallet) {
            currentWallet = { ...currentWallet, ...snap.data().wallet };
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, userPath);
        }
      }

      let gAdd = 0;
      let sAdd = 0;
      let bAdd = 0;
      let streakText = "";

      if (isWin) {
        // Add streak
        currentWallet.winStreak = (currentWallet.winStreak || 0) + 1;
        
        if (difficulty === 'beginner') {
          gAdd = 1;
        } else if (difficulty === 'advanced') {
          gAdd = 3;
          sAdd = 7;
        } else { // intermediate
          gAdd = 2;
          sAdd = 5;
        }

        // Streak bonus: 1 gold per streak level
        if (currentWallet.winStreak > 1) {
          gAdd += (currentWallet.winStreak - 1);
          streakText = ` (연승 보너스! 🔥 +${currentWallet.winStreak - 1} 금화 포함)`;
        }
      } else {
        // Reset streak
        currentWallet.winStreak = 0;
        bAdd = 5; // comfort bonus
      }

      currentWallet.gold += gAdd;
      currentWallet.silver += sAdd;
      currentWallet.bronze += bAdd;

      localStorage.setItem(walletKey, JSON.stringify(currentWallet));

      if (auth.currentUser) {
        const userPath = `users/${auth.currentUser.uid}`;
        try {
          await updateDoc(doc(db, 'users', auth.currentUser.uid), {
            wallet: currentWallet,
            updatedAt: serverTimestamp()
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, userPath);
        }
      }

      if (isWin) {
        addSystemMessage(`🎉 축하합니다! ${currentUser} 제빵사님이 우승했습니다!`);
        addSystemMessage(`🪙 보상 획득: 금화 ${gAdd}개 🪙, 은화 ${sAdd}개 🥈를 지갑에 수령했습니다.${streakText}`);
      } else {
        addSystemMessage(`🥲 아쉽지만 우승을 놓쳤습니다! 위로의 보상으로 동화 5개 🥉가 지갑에 지급되었습니다.`);
      }
    });
  };

  const getWinner = () => {
    if (players.length === 0) return null;
    let winner = players[0];
    let isTie = false;

    for (let i = 1; i < players.length; i++) {
      if (players[i].gold > winner.gold) {
        winner = players[i];
        isTie = false;
      } else if (players[i].gold === winner.gold) {
        isTie = true;
      }
    }

    return { winner, isTie };
  };

  const restartEntireGame = () => {
    setGameStarted(false);
    setGameEnded(false);
    setAiConfig(null);
    setAchievedMissionNotice(null);
    setAchievedDuringThisMatch(false);
  };

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-orange-50/20 text-slate-800 font-sans pb-12">
        {/* Simple beautiful header */}
        <header className="bg-amber-900 border-b-4 border-amber-950 text-amber-50 px-6 py-4 flex justify-between items-center shadow-md">
          <div className="flex items-center gap-3">
            <span className="text-3xl animate-bounce">🥐</span>
            <div>
              <h1 className="text-xl font-black tracking-tight">🥖 빵부자 (Bbangbuja)</h1>
              <p className="text-[10px] text-amber-200 font-extrabold tracking-wide">전국 제빵사들이 모여 겨루는 수확과 심리 리그</p>
            </div>
          </div>
        </header>
        <main className="max-w-7xl mx-auto px-4 mt-6">
          <AuthAndOnboarding
            onAuthSuccess={(username) => {
              setCurrentUser(username);
              localStorage.setItem('BREAD_BAKERY_LOGGED_IN_USER', username);
            }}
          />
        </main>
      </div>
    );
  }

  const currentBakerTier = calculateBakerTier(getCumulativeGold(currentUser));
  const [isBgmPlaying, setIsBgmPlaying] = useState<boolean>(false);

  return (
    <div className="min-h-screen bg-orange-50/20 text-slate-800 font-sans pb-12 relative">
      {/* Instantaneous celebratory fireworks burst whenever the game ends */}
      {gameEnded && (
        <FireworksCanvas
          isVictory={Boolean(getWinner()?.winner.id === 0 && !getWinner()?.isTie)}
          burstKey={fireworksBurstKey}
        />
      )}

      {/* Navbar Header */}
      <header className="bg-amber-900 border-b-4 border-amber-950 text-amber-50 px-6 py-4 flex justify-between items-center shadow-md">
        <div className="flex items-center gap-3">
          <span className="text-3xl animate-pulse">🍞</span>
          <div>
            <h1 className="text-xl font-black tracking-tight">🥖 빵부자 (Bbangbuja)</h1>
            <p className="text-[10px] text-amber-200 font-extrabold tracking-wide flex items-center gap-2">
              <span>🧑‍🍳 {currentUser} 제빵사의 작업실</span>
              <span className="inline-flex items-center gap-1 bg-amber-950/60 px-2 py-0.5 rounded-full border border-amber-700 text-xs font-black text-amber-300" title={`누적 점수 제빵사 등급: ${currentBakerTier.title}`}>
                <span>{currentBakerTier.badge}</span>
                <span>{currentBakerTier.title}</span>
              </span>
              <span className="inline-flex bg-amber-950/50 px-1.5 py-0.5 rounded border border-amber-800 text-sm" title="장착된 마이 아바타">
                {getAvatarEmojis(userAvatar).hatEmoji} {getAvatarEmojis(userAvatar).exprEmoji} {getAvatarEmojis(userAvatar).accEmoji}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {gameStarted && !gameEnded && (
            <div className="flex items-center gap-1 bg-amber-950/50 p-1 rounded-lg border border-amber-750 text-amber-50 mr-2 shadow-inner">
              <span className="text-[9px] font-black px-1.5 uppercase tracking-wider text-amber-300">진행 속도</span>
              {[1.0, 2.0, 3.0].map((speed) => (
                <button
                  key={speed}
                  onClick={() => setGameSpeed(speed)}
                  className={`px-2 py-0.5 text-[10px] font-black rounded-md transition-all ${
                    gameSpeed === speed
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'hover:bg-amber-900/40 text-amber-200'
                  }`}
                >
                  x{speed.toFixed(1)}
                </button>
              ))}
            </div>
          )}

          {/* Avatar and Wallet Settings Button */}
          <button
            onClick={() => setIsSettingsOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-black bg-amber-600 hover:bg-amber-550 text-white rounded-lg border border-amber-500 shadow-sm transition-transform active:scale-95 animate-pulse"
            id="nav-settings-btn"
          >
            ⚙️ 아바타 & 환전 설정
          </button>

          {/* Bakery BGM Toggle Button */}
          <button
            onClick={() => {
              soundFx.playClick();
              const playing = bakeryBgm.toggle();
              setIsBgmPlaying(playing);
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-black rounded-lg border shadow-sm transition-transform active:scale-95 ${
              isBgmPlaying
                ? 'bg-amber-500 hover:bg-amber-400 text-amber-950 border-amber-300 animate-pulse'
                : 'bg-amber-850 hover:bg-amber-800 text-amber-100 border-amber-700'
            }`}
            id="nav-bgm-toggle-btn"
          >
            <span>{isBgmPlaying ? '🎶 BGM ON' : '🔇 BGM OFF'}</span>
          </button>

          {/* Per-user Game Environment Settings Button */}
          <button
            onClick={() => {
              soundFx.playClick();
              setIsEnvSettingsOpen(true);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-black bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg border border-emerald-500 shadow-sm transition-transform active:scale-95"
            id="nav-env-settings-btn"
          >
            <Sliders size={14} />
            게임 환경 설정
          </button>

          <button
            onClick={() => {
              soundFx.playClick();
              setShowRules(true);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-black bg-amber-800 hover:bg-amber-750 text-white rounded-lg border border-amber-700 shadow-sm transition-transform active:scale-95"
          >
            <HelpCircle size={14} />
            게임 룰 도움말
          </button>
          
          {gameStarted && !gameEnded && (
            <button
              onClick={endGame}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-black bg-purple-700 hover:bg-purple-800 text-white rounded-lg border border-purple-600 shadow-sm transition-transform active:scale-95"
              title="게임 종료 화면을 테스트하기 위해 즉시 게임을 종료합니다."
            >
              🏁 게임 즉시 종료 (테스트)
            </button>
          )}

          {gameStarted && !gameEnded && (
            <button
              onClick={restartEntireGame}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-black bg-rose-800 hover:bg-rose-750 text-white rounded-lg border border-rose-700 shadow-sm transition-transform active:scale-95"
            >
              <RotateCcw size={14} />
              새로고침
            </button>
          )}

          <button
            onClick={() => {
              localStorage.removeItem('BREAD_BAKERY_LOGGED_IN_USER');
              setCurrentUser(null);
              setGameStarted(false);
              setGameEnded(false);
              setAiConfig(null);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-black bg-slate-850 hover:bg-slate-800 text-white rounded-lg border border-slate-700 shadow-sm transition-transform active:scale-95"
            id="nav-logout-btn"
          >
            로그아웃
          </button>
        </div>
      </header>

      <main className="max-w-[1440px] mx-auto px-4 mt-6">
        {!gameStarted ? (
          <AiConfigForm onStartGame={handleStartGame} />
        ) : gameEnded ? (
          /* Game Ended Screen */
          <div className="max-w-xl mx-auto my-12 p-8 bg-white/95 rounded-2xl border-4 border-amber-900 shadow-2xl text-center space-y-6 relative z-10 backdrop-blur-md">
            <Trophy size={64} className="mx-auto text-amber-500 animate-bounce" />
            <h2 className="text-3xl font-black text-amber-950">🏆 제빵왕 탄생! 🏆</h2>
            <p className="text-slate-600 font-bold">덱의 3차 재셔플 더미가 모두 소진되어 게임이 완료되었습니다.</p>

            <div className="bg-amber-50 p-6 rounded-xl border border-amber-200 space-y-3">
              <h3 className="font-extrabold text-amber-900 text-lg border-b pb-1.5">최종 점수 집계</h3>
              {players.map((p) => (
                <div key={p.id} className="flex justify-between items-center font-black text-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{p.id === 0 ? '🧑‍🍳' : p.id === 1 ? '🦊' : '🐰'}</span>
                    <span>{p.id === 0 ? `${currentUser} (나)` : p.name} {p.isAi && `(${p.personality === 'friendly' ? '친절함' : p.personality === 'conservative' ? '보수적' : '공격적'})`}</span>
                  </div>
                  <span className="text-xl text-amber-700">{p.gold} 골드 🪙</span>
                </div>
              ))}
            </div>

            {/* Trade Statistics Summary */}
            <div className="bg-amber-50 p-6 rounded-xl border border-amber-200 space-y-3 text-left">
              <h3 className="font-extrabold text-amber-900 text-lg border-b pb-1.5 flex items-center justify-between">
                <span>📊 교환된 빵 통계 요약</span>
                <span className="text-xs font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">
                  총 {Object.values(tradeStats).reduce((a: number, b: number) => a + b, 0)}건 교환
                </span>
              </h3>
              {Object.keys(tradeStats).length === 0 ? (
                <p className="text-xs text-slate-500 font-bold text-center py-2">게임 중 성사된 거래가 없습니다.</p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {Object.entries(tradeStats)
                    .sort((a, b) => (b[1] as number) - (a[1] as number))
                    .map(([bId, count]) => {
                      const bread = BREAD_TYPES.find(b => b.id === bId);
                      if (!bread) return null;
                      return (
                        <div key={bId} className="flex justify-between items-center bg-white p-2.5 rounded-lg border border-amber-100 shadow-3xs">
                          <div className="flex items-center gap-2">
                            <BreadSvg type={bId} size={22} />
                            <span className="font-black text-slate-800 text-xs" style={{ color: bread.textColor }}>{bread.name}</span>
                          </div>
                          <span className="text-xs font-black bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full">
                            {count}회 교환됨
                          </span>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>

            {/* Reveal Daily Mission outcome ONLY if achieved during this match */}
            {achievedDuringThisMatch && dailyMission && (
              <div className="p-5 rounded-xl border bg-emerald-50 border-emerald-300 text-left space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={18} className="text-emerald-700 shrink-0" />
                    <h3 className="font-extrabold text-sm text-emerald-950">
                      오늘의 비밀 데일리 미션 달성 · {dailyMission.title}
                    </h3>
                  </div>
                  <span className="text-xs font-black tabular-nums text-emerald-700">
                    아바타 금화 +{dailyMission.bonusWalletGold}개 지급 완료
                  </span>
                </div>
                <p className="text-xs font-medium text-emerald-800">{dailyMission.description}</p>
              </div>
            )}

            {getWinner() && (
              <div className="text-xl font-black text-amber-950 p-4 bg-amber-100 border border-amber-200 rounded-xl">
                {getWinner()?.isTie ? (
                  "🤝 공동 제빵 우승입니다! 동점이 기록되었습니다."
                ) : (
                  <>
                    🎉 우승자는 <strong className="text-amber-700 text-2xl">{getWinner()?.winner.id === 0 ? `${currentUser} (나)` : getWinner()?.winner.name}</strong> 제빵사입니다! 🎉
                  </>
                )}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => setFireworksBurstKey(prev => prev + 1)}
                className="sm:w-auto px-5 py-4 bg-amber-100 hover:bg-amber-200 text-amber-950 font-black text-sm rounded-xl border border-amber-300 transition-colors whitespace-nowrap shrink-0"
              >
                🎆 폭죽 다시 터뜨리기
              </button>
              <button
                onClick={restartEntireGame}
                className="flex-1 py-4 bg-amber-700 hover:bg-amber-800 text-white font-black text-lg rounded-xl border-b-4 border-amber-900 shadow-md transition-transform active:translate-y-0.5"
              >
                {getWinner()?.winner.id === 0 ? '한 판 더 우승하기! 🔄' : '재시합 요청하기 (복수전!) ⚔️'}
              </button>
            </div>
          </div>
        ) : (
          /* Game Play Interface */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            
            {/* LEFT / CENTER COLUMN: Player areas & Game board */}
            <div className={`${
              envSettings.infoCardSize === 'compact'
                ? 'lg:col-span-8'
                : envSettings.infoCardSize === 'xlarge'
                ? 'lg:col-span-6'
                : 'lg:col-span-7'
            } ${
              envSettings.boardScale === 'compact'
                ? 'space-y-4'
                : envSettings.boardScale === 'large'
                ? 'space-y-7'
                : 'space-y-6'
            }`}>
              
              {/* AI PLAYERS PANEL */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {players.filter(p => p.isAi).map((ai) => {
                  const isActive = activePlayerIndex === ai.id;
                  return (
                    <div
                      key={ai.id}
                      className={`p-4 rounded-xl border-3 bg-white space-y-3 transition-all ${
                        isActive
                          ? 'border-amber-600 ring-4 ring-amber-200 shadow-lg scale-[1.01]'
                          : 'border-slate-300'
                      }`}
                      id={`ai-panel-${ai.id}`}
                    >
                      {/* AI Profile Header */}
                      <div className="flex justify-between items-center border-b pb-2 border-slate-100">
                        <div className="flex items-center gap-2">
                          <span className="text-2xl">{ai.id === 1 ? '🦊' : '🐰'}</span>
                          <div>
                            <div className="font-extrabold text-slate-800 flex items-center gap-1.5">
                              {ai.name}
                              {isActive && (
                                <span className="text-[10px] bg-amber-600 text-white font-black px-1.5 py-0.5 rounded-full animate-pulse">
                                  수행 중
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-500 font-bold">
                              {ai.difficulty === 'beginner' ? '초급' : ai.difficulty === 'intermediate' ? '중급' : '고급'} | {ai.personality === 'friendly' ? '친절함 🤝' : ai.personality === 'conservative' ? '보수적 🔒' : '공격적 🔥'}
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-xs font-black text-slate-700">손패: <strong className="text-amber-800 font-extrabold">{ai.hand.length}장</strong></div>
                          <div className="text-xs font-black text-amber-700 flex items-center gap-0.5 justify-end">
                            골드: <strong>{ai.gold}🪙</strong>
                          </div>
                        </div>
                      </div>

                      {/* AI Fields */}
                      <div className="grid grid-cols-3 gap-2">
                        {ai.fields.map((field, idx) => (
                          <FieldCard
                            key={idx}
                            field={field}
                            index={idx}
                            allFields={ai.fields}
                            isOwnerHuman={false}
                            onHarvest={() => {}}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* GAME BOARD: Common Area / Deck / Market */}
              <div className="bg-amber-900/10 border-2 border-amber-800/20 p-4 rounded-2xl space-y-4">
                <div className="flex flex-col md:flex-row justify-between items-center gap-4">
                  {/* Deck stats */}
                  <div className="flex items-center gap-4 bg-white p-3 rounded-xl border border-amber-800/10 shadow-xs w-full md:w-auto justify-around">
                    <div className="text-center">
                      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">남은 덱</div>
                      <div className="text-xl font-black text-amber-900">{deck.length}장</div>
                    </div>
                    <div className="h-8 w-px bg-slate-200"></div>
                    <div className="text-center">
                      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">재셔플 횟수</div>
                      <div className="text-xl font-black text-slate-700">{reshuffleCount}/3 회</div>
                    </div>
                    <div className="h-8 w-px bg-slate-200"></div>
                    <div className="text-center">
                      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">버린 빵</div>
                      <div className="text-xl font-black text-slate-600">{discard.length}장</div>
                    </div>
                  </div>

                  {/* AI Autoplay Controls */}
                  {activePlayerIndex !== 0 && (
                    <div className="flex items-center gap-2 bg-amber-50 p-2 rounded-xl border border-amber-200 shadow-xs w-full md:w-auto justify-between">
                      <span className="text-xs font-bold text-amber-900 flex items-center gap-1">
                        <AlertCircle size={14} className="text-amber-700 animate-bounce" />
                        AI 턴 진행 중입니다...
                      </span>
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            if (isAutoPlayEnabled) {
                              setIsAutoPlayEnabled(false);
                            } else {
                              handleResumeAutoPlay();
                            }
                          }}
                          className={`py-1.5 px-3 text-xs font-black rounded-lg transition-colors ${
                            isAutoPlayEnabled
                              ? 'bg-amber-600 hover:bg-amber-700 text-white'
                              : 'bg-slate-700 hover:bg-slate-800 text-white animate-pulse'
                          }`}
                        >
                          {isAutoPlayEnabled ? '⏸️ 일시정지' : '▶️ 자동 진행'}
                        </button>
                        <button
                          onClick={handleForceNextAiStep}
                          className="py-1.5 px-3 bg-slate-800 hover:bg-slate-900 text-white text-xs font-black rounded-lg transition-colors"
                        >
                          ⚡ 빠른 실행
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Market Area (Phase 2 & 3) */}
                <div className="bg-white p-4 rounded-xl border-2 border-amber-800/10 shadow-xs space-y-2">
                  <div className="flex justify-between items-center border-b pb-1.5 border-slate-100">
                    <span className="text-xs font-black text-slate-700 flex items-center gap-1">
                      📦 [{players[activePlayerIndex]?.name || '활성 제빵사'}]의 마켓 카드 (Phase 2-3)
                    </span>
                    <span className="text-[10px] text-slate-400 font-bold">마켓 카드는 활성 제빵사의 소유이며, 거래하거나 의무적으로 심어야 합니다.</span>
                  </div>

                  {marketCards.length === 0 ? (
                    <div className="h-28 border-2 border-dashed border-slate-200 rounded-lg flex items-center justify-center text-slate-400 text-xs font-bold bg-slate-50">
                      현재 마켓이 비어 있습니다.
                    </div>
                  ) : (
                    <div className="flex gap-3 overflow-x-auto py-1">
                      {marketCards.map((card) => {
                        const isSelected = selectedPlantCard?.source === 'market' && selectedPlantCard.card.id === card.id;
                        return (
                          <div key={card.id} className="relative">
                            <HandCard
                              card={card}
                              isClickable={activePlayerIndex === 0 && phase === 3}
                              isSelected={isSelected}
                              onClick={() => {
                                if (activePlayerIndex === 0 && phase === 3) {
                                  // Human active planting remaining market cards in phase 3
                                  setSelectedPlantCard({
                                    card,
                                    source: 'market',
                                    index: marketCards.findIndex(c => c.id === card.id)
                                  });
                                }
                              }}
                            />
                            {activePlayerIndex === 0 && phase === 3 && (
                              <span className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 bg-amber-700 text-white text-[9px] font-black px-2 py-0.5 rounded-full shadow-xs whitespace-nowrap">
                                클릭해서 심기
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* HUMAN PLAYER AREA */}
              <div className={`bg-white ${
                envSettings.boardScale === 'compact'
                  ? 'p-3.5 space-y-3'
                  : envSettings.boardScale === 'large'
                  ? 'p-6 space-y-5'
                  : 'p-5 space-y-4'
              } rounded-2xl border-4 border-amber-900/60 shadow-md`} id="human-area">
                <div className="flex justify-between items-center border-b pb-2 border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="text-3xl">🧑‍🍳</span>
                    <div>
                      <h3 className="font-extrabold text-slate-800 text-base">내 베이커리 밭 & 손패</h3>
                      <div className="text-[10px] text-amber-800 font-bold">손패 순서를 유지하며 영리하게 밭을 꾸리세요!</div>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-xs font-bold text-slate-500 mr-4">골드 점수:</span>
                    <span className="text-2xl font-black text-amber-700">{players[0]?.gold} 🪙</span>
                  </div>
                </div>

                {/* Human Fields */}
                <div className="space-y-2">
                  <span className="text-xs font-black text-slate-700 block">🌱 내 밭 (총 3개)</span>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {players[0]?.fields.map((field, idx) => {
                      const canPlant = selectedPlantCard !== null;
                      return (
                        <FieldCard
                          key={idx}
                          field={field}
                          index={idx}
                          allFields={players[0].fields}
                          isOwnerHuman={true}
                          onHarvest={(fIdx) => handleHarvestField(0, fIdx)}
                          canPlantHere={canPlant}
                          onPlantHere={(fIdx) => handlePlantAtField(fIdx)}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Hand Cards */}
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-black text-slate-700">👋 내 손패 (왼쪽이 맨 앞 / 오른쪽이 맨 뒤)</span>
                    {phase === 1 && activePlayerIndex === 0 && (
                      <div className="flex gap-2">
                        {!plantedFirstCard ? (
                          <span className="text-xs font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200 animate-pulse">
                            가장 왼쪽 1순위 카드를 클릭하여 밭에 심어야 합니다 (필수!)
                          </span>
                        ) : (
                          <div className="flex gap-2">
                            <button
                              onClick={handleSkipOptionalPlant}
                              className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white font-black text-xs rounded-lg transition-transform active:scale-95 border-b-2 border-amber-800 shadow-xs"
                            >
                              🙅 추가 심기 없이 패스
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className={`flex gap-3 overflow-x-auto py-3 px-1 bg-slate-50 rounded-xl border border-slate-200/60 ${
                    envSettings.boardScale === 'compact'
                      ? 'min-h-[200px]'
                      : envSettings.boardScale === 'large'
                      ? 'min-h-[250px]'
                      : 'min-h-[220px]'
                  }`}>
                    {players[0]?.hand.length === 0 ? (
                      <div className="w-full flex items-center justify-center text-slate-400 text-xs font-bold italic">
                        손패가 완전히 비어 있습니다.
                      </div>
                    ) : (
                      players[0].hand.map((card, idx) => {
                        // Human can only click and plant card at index 0 during Phase 1
                        const isClickable = activePlayerIndex === 0 && phase === 1 && idx === 0;
                        const isSelected = selectedPlantCard?.source === 'hand' && selectedPlantCard.card.id === card.id;

                        return (
                          <HandCard
                            key={card.id}
                            card={card}
                            index={idx}
                            showOrderBadge={true}
                            isClickable={isClickable}
                            isSelected={isSelected}
                            onClick={() => {
                              if (isClickable) {
                                handleSelectPlantCard(card, 'hand', idx);
                              }
                            }}
                          />
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Human Acquired cards pile to plant (Phase 3) */}
                {activePlayerIndex === 0 && phase === 3 && (acquiredCards[0]?.length > 0 || marketCards.length > 0) && (
                  <div className="p-4 bg-emerald-50 rounded-xl border-2 border-emerald-500/30 space-y-2">
                    <span className="text-xs font-black text-emerald-950 block">🎉 이번 차례에 획득하여 반드시 심어야 할 빵 더미</span>
                    <p className="text-[11px] text-emerald-800 font-bold">카드를 하나씩 클릭한 후, 내 밭 중 한 곳을 클릭하여 모두 심어주세요.</p>
                    
                    <div className="flex gap-2 overflow-x-auto py-1">
                      {acquiredCards[0]?.map((card, idx) => {
                        const isSelected = selectedPlantCard?.source === 'acquired' && selectedPlantCard.card.id === card.id && selectedPlantCard.index === idx;
                        return (
                          <div key={card.id} className="relative">
                            <HandCard
                              card={card}
                              isClickable={true}
                              isSelected={isSelected}
                              onClick={() => handleSelectPlantCard(card, 'acquired', idx)}
                            />
                            <span className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 bg-emerald-700 text-white text-[9px] font-black px-2 py-0.5 rounded-full shadow-xs whitespace-nowrap">
                              클릭해서 심기
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {acquiredCards[0]?.length === 0 && marketCards.length === 0 && (
                      <span className="text-xs text-emerald-800 font-bold italic block">모두 심었습니다!</span>
                    )}

                    {acquiredCards[0]?.length === 0 && marketCards.length === 0 && (
                      <button
                        onClick={handleGoToPhase4}
                        className="w-full mt-2 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-lg border-b-2 border-emerald-800 shadow-sm transition-transform active:translate-y-0.5"
                      >
                        심기 완료 ➔ 카드 2장 뽑고 턴 종료하기
                      </button>
                    )}
                  </div>
                )}

                {/* When human has finished planting acquired cards */}
                {activePlayerIndex === 0 && phase === 3 && acquiredCards[0]?.length === 0 && marketCards.length === 0 && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex justify-between items-center">
                    <span className="text-xs font-bold text-slate-600">수령하거나 획득한 빵이 없습니다. 턴을 마무리하세요.</span>
                    <button
                      onClick={handleGoToPhase4}
                      className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white font-black text-xs rounded-xl border-b-2 border-slate-950 shadow-sm transition-transform active:translate-y-0.5"
                    >
                      심기 완료 ➔ 카드 2장 뽑고 턴 종료하기
                    </button>
                  </div>
                )}
              </div>

            </div>

            {/* RIGHT COLUMN: Chat / Trade Interactions */}
            <div className={`${
              envSettings.infoCardSize === 'compact'
                ? 'lg:col-span-4 space-y-4'
                : envSettings.infoCardSize === 'xlarge'
                ? 'lg:col-span-6 space-y-5'
                : 'lg:col-span-5 space-y-5'
            }`}>
              
              {/* CURRENT TURN STATUS */}
              <div className={`bg-white rounded-2xl border-3 border-amber-800/40 shadow-sm ${
                envSettings.infoCardSize === 'compact'
                  ? 'p-3.5 space-y-2 text-xs'
                  : envSettings.infoCardSize === 'xlarge'
                  ? 'p-6 space-y-4 text-base'
                  : 'p-5 space-y-3 text-sm'
              }`}>
                <div className="flex items-center gap-2 border-b pb-2 border-slate-100">
                  <Sparkles size={envSettings.infoCardSize === 'compact' ? 16 : 20} className="text-amber-600" />
                  <span className={`font-black text-slate-800 ${
                    envSettings.infoCardSize === 'compact'
                      ? 'text-sm'
                      : envSettings.infoCardSize === 'xlarge'
                      ? 'text-lg'
                      : 'text-base'
                  }`}>현재 베이커리 턴 상황</span>
                </div>
                
                <div className="grid grid-cols-2 gap-3">
                  <div className={`bg-amber-50 rounded-xl border border-amber-200/60 ${
                    envSettings.infoCardSize === 'compact' ? 'p-2' : 'p-3'
                  }`}>
                    <span className="text-slate-500 font-extrabold text-[11px] block uppercase">차례 제빵사</span>
                    <span className={`font-black text-amber-950 ${
                      envSettings.infoCardSize === 'compact'
                        ? 'text-sm'
                        : envSettings.infoCardSize === 'xlarge'
                        ? 'text-lg'
                        : 'text-base'
                    }`}>
                      {activePlayerIndex === 0 ? `🧑‍🍳 ${activeNickname} (나)` : players[activePlayerIndex]?.name}
                    </span>
                  </div>
                  <div className={`bg-amber-50 rounded-xl border border-amber-200/60 ${
                    envSettings.infoCardSize === 'compact' ? 'p-2' : 'p-3'
                  }`}>
                    <span className="text-slate-500 font-extrabold text-[11px] block uppercase">현재 단계</span>
                    <span className={`font-black text-amber-950 ${
                      envSettings.infoCardSize === 'compact'
                        ? 'text-sm'
                        : envSettings.infoCardSize === 'xlarge'
                        ? 'text-lg'
                        : 'text-base'
                    }`}>
                      Phase {phase}/4
                    </span>
                  </div>
                </div>

                <div className={`bg-slate-50 rounded-xl border border-slate-200 font-bold leading-relaxed text-slate-700 ${
                  envSettings.infoCardSize === 'compact'
                    ? 'p-2.5 text-xs'
                    : envSettings.infoCardSize === 'xlarge'
                    ? 'p-3.5 text-sm md:text-base'
                    : 'p-3 text-xs md:text-sm'
                }`}>
                  {phase === 1 && '1단계: 차례인 제빵사는 반드시 자신의 손패 첫 번째 빵을 심어야 합니다.'}
                  {phase === 2 && '2단계: 마켓에 2장을 오픈하고 다른 제빵사들과 자율 거래 및 선물을 보냅니다.'}
                  {phase === 3 && '3단계: 획득하거나 남은 마켓 빵들을 모두 밭에 의무적으로 심습니다.'}
                  {phase === 4 && '4단계: 차례를 마치고 덱에서 새로운 빵 2장을 받아 손패 맨 뒤에 추가합니다.'}
                </div>

                {aiThinkingText && (
                  <div className="flex items-center justify-center gap-2 py-2 px-3 bg-amber-50 rounded-xl text-amber-800 font-black animate-pulse text-xs md:text-sm">
                    <RefreshCw className="animate-spin" size={15} />
                    <span>{aiThinkingText}</span>
                  </div>
                )}
              </div>

              {/* SIMULATED CHAT WINDOW & ACTIONS */}
              <ChatWindow
                chatLog={chatLog}
                players={players}
                activeTradeProposal={activeTradeProposal}
                onAcceptProposal={handleAcceptProposal}
                onDeclineProposal={handleDeclineProposal}
                onCounterProposal={handleCounterProposal}
                onProposeTradeClick={handleOpenTradeModal}
                onFinishPhase2={handleFinishPhase2}
                phase={phase}
                activePlayerIndex={activePlayerIndex}
                onSendUserChatMessage={handleSendUserChatMessage}
                chatSize={envSettings.chatSize}
              />

              {/* BREAD DICTIONARY CARD INFO BANNER */}
              <div className={`bg-amber-50/60 rounded-2xl border-2 border-amber-900/15 shadow-xs ${
                envSettings.infoCardSize === 'compact'
                  ? 'p-3.5 space-y-2'
                  : envSettings.infoCardSize === 'xlarge'
                  ? 'p-6 space-y-4'
                  : 'p-5 space-y-3'
              }`}>
                <span className={`font-black text-amber-950 block ${
                  envSettings.infoCardSize === 'compact'
                    ? 'text-xs'
                    : envSettings.infoCardSize === 'xlarge'
                    ? 'text-base'
                    : 'text-sm'
                }`}>🥖 전체 빵 등급 정보</span>
                <div className={`grid grid-cols-2 ${
                  envSettings.infoCardSize === 'compact'
                    ? 'gap-1.5 text-[10px]'
                    : envSettings.infoCardSize === 'xlarge'
                    ? 'gap-2.5 text-sm'
                    : 'gap-2 text-xs'
                }`}>
                  {BREAD_TYPES.map((b) => (
                    <div
                      key={b.id}
                      className={`flex items-center bg-white rounded-xl border border-amber-200/70 shadow-3xs ${
                        envSettings.infoCardSize === 'compact'
                          ? 'gap-1.5 p-1.5'
                          : envSettings.infoCardSize === 'xlarge'
                          ? 'gap-3 p-3'
                          : 'gap-2 p-2.5'
                      }`}
                      style={{ color: b.textColor }}
                    >
                      <BreadSvg
                        type={b.id}
                        size={envSettings.infoCardSize === 'compact' ? 18 : envSettings.infoCardSize === 'xlarge' ? 28 : 24}
                      />
                      <div className="font-bold leading-snug">
                        <div>{b.name} <strong className="opacity-75">({b.totalCards}장)</strong></div>
                        <div className={`${
                          envSettings.infoCardSize === 'compact'
                            ? 'text-[9px]'
                            : envSettings.infoCardSize === 'xlarge'
                            ? 'text-xs'
                            : 'text-[11px]'
                        } font-semibold opacity-85`}>
                          최대 수확: {b.harvestRatios[b.harvestRatios.length-1].cardsRequired}장➔{b.harvestRatios[b.harvestRatios.length-1].goldAwarded}🪙
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </div>

          </div>
        )}
      </main>

      {/* CUSTOM TRADE MODAL */}
      {isTradeModalOpen && (
        <TradeModal
          players={players}
          marketCards={marketCards}
          handCards={players[0].hand}
          onClose={() => setIsTradeModalOpen(false)}
          onSendTradeOffer={handleSendTradeOffer}
        />
      )}

      {/* GAME RULES HELP DIALOG */}
      {showRules && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-3xs flex items-center justify-center z-50 p-4 animate-fade-in" id="rules-modal">
          <div className="bg-white rounded-2xl border-4 border-amber-950 max-w-lg w-full max-h-[85vh] flex flex-col shadow-2xl">
            <div className="bg-amber-900 text-amber-50 px-6 py-4 flex justify-between items-center">
              <h3 className="text-lg font-black">🍞 빵부자 (Bbangbuja) 상세 규칙</h3>
              <button
                onClick={() => setShowRules(false)}
                className="w-8 h-8 rounded-full bg-amber-850 hover:bg-amber-800 text-white font-black flex items-center justify-center"
              >
                ✕
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto space-y-4 text-xs font-medium text-slate-700 leading-relaxed">
              <div className="space-y-1">
                <h4 className="font-black text-amber-950 text-sm">💡 게임 개요 및 손패 규칙</h4>
                <p>본 게임은 3인용 보드게임 '보난자'를 빵집 테마로 재구성한 카드 게임입니다. 플레이어는 각각 <strong>3개의 밭</strong>과 <strong>5장의 손패</strong>를 가지고 시작하며, <strong>손패의 순서는 결코 바꿀 수 없습니다.</strong> 반드시 먼저 들어온 왼쪽 카드부터 심어야 합니다!</p>
              </div>

              <div className="space-y-1">
                <h4 className="font-black text-amber-950 text-sm">1단계: 강제 심기 Phase</h4>
                <p>자신의 차례가 되면, 손패의 가장 맨 앞(첫 번째) 빵을 내 밭 중 하나에 <strong>반드시 강제로 심어야 합니다.</strong> 그 후, 두 번째에 있는 빵은 원할 경우 추가로 심을 수 있습니다(선택).</p>
              </div>

              <div className="space-y-1">
                <h4 className="font-black text-amber-950 text-sm">2단계: 마켓 오픈 및 채팅 거래 Phase</h4>
                <p>덱에서 빵 2장을 공개합니다. 차례인 플레이어는 마켓 카드 및 자신의 손패 카드를 활용해 AI 제빵사들과 채팅 단톡방을 통해 자유롭게 <strong>빵 거래(교환) 및 선물</strong>을 주고받을 수 있습니다. 거래를 통해 받은 카드는 따로 보관되며 손패에 섞이지 않습니다.</p>
              </div>

              <div className="space-y-1">
                <h4 className="font-black text-amber-950 text-sm">3단계: 수령 카드 강제 심기 Phase</h4>
                <p>거래나 마켓에서 가져온 모든 빵들은 이번 단계에서 <strong>전부 의무적으로 밭에 심어야 합니다.</strong> 심을 밭이 부족할 경우, 기존 밭 중 하나를 수확해 자리를 마련해야 합니다.</p>
              </div>

              <div className="space-y-1">
                <h4 className="font-black text-amber-950 text-sm">4단계: 드로우 Phase</h4>
                <p>차례를 종료하며 덱에서 새로운 빵 2장을 추가해 <strong>자신의 손패 맨 뒤(오른쪽)에 차례로 넣습니다.</strong></p>
              </div>

              <div className="space-y-1">
                <h4 className="font-black text-amber-950 text-sm">🌾 밭 수확 및 보호 규칙</h4>
                <p>밭은 언제든지 수확하여 골드를 캐싱할 수 있습니다. 단, <strong>밭 보호 규칙</strong>이 적용됩니다. 카드가 1장만 심어진 밭은, 다른 밭에 2장 이상 심겨진 밭이 단 하나라도 있다면 <strong>수확할 수 없습니다.</strong> 즉, 1장짜리 밭은 보호됩니다.</p>
              </div>

              <div className="space-y-1">
                <h4 className="font-black text-amber-950 text-sm">🎯 오늘의 비밀 데일리 미션</h4>
                <p>매일 10가지 비밀 목표 중 1개가 무작위로 지정되며, 목표 내용은 <strong>달성하기 전까지 누구에게도 공개되지 않습니다.</strong> 게임 중 숨겨진 조건을 달성하면 별도 달성 알림과 함께 아바타 상점에서 사용할 수 있는 <strong>금화</strong>가 즉시 지급됩니다!</p>
              </div>

              <div className="space-y-2">
                <h4 className="font-black text-amber-950 text-sm">🥖 빵 종류별 카드 장수 구성 (총 104장)</h4>
                <div className="grid grid-cols-2 gap-1.5 bg-amber-50/70 p-2.5 rounded-xl border border-amber-200 text-xs font-bold text-amber-950">
                  <div>• 식빵 (White): <strong>20장</strong></div>
                  <div>• 바게트빵 (Baguette): <strong>18장</strong></div>
                  <div>• 소보루빵 (Soboro): <strong>16장</strong></div>
                  <div>• 단팥빵 (Red Bean): <strong>14장</strong></div>
                  <div>• 크림빵 (Cream): <strong>12장</strong></div>
                  <div>• 크로아상 (Croissant): <strong>10장</strong></div>
                  <div>• 소세지빵 (Sausage): <strong>8장</strong></div>
                  <div>• 갈릭빵 (Garlic): <strong>6장</strong></div>
                </div>
              </div>

              <div className="space-y-1">
                <h4 className="font-black text-amber-950 text-sm">🏁 게임 종료 조건</h4>
                <p>드로우 덱이 바닥나면, 버린 카드 더미를 다시 섞어 덱을 채웁니다(재셔플). <strong>총 3번의 재셔플</strong>이 완료되고 마지막 덱까지 바닥나는 순간 즉시 게임이 끝나며, 모든 밭을 수확한 후 가장 골드가 많은 제빵사가 우승합니다!</p>
              </div>
            </div>

            <div className="bg-slate-50 px-6 py-3 border-t text-right">
              <button
                onClick={() => setShowRules(false)}
                className="px-4 py-2 bg-amber-900 text-white font-black rounded-lg text-xs"
              >
                이해했습니다
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MEDIATOR AI FAIR TRADE CONFIRMATION MODAL */}
      {mediatorTradeConfirm && (
        <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in" id="mediator-confirm-modal">
          <div className="bg-white rounded-2xl border-4 border-amber-950 max-w-md w-full shadow-2xl overflow-hidden animate-scale-up">
            <div className="bg-amber-950 text-amber-50 px-6 py-4 flex items-center gap-2">
              <Scale className="text-amber-400 shrink-0" size={24} />
              <div>
                <h3 className="font-black text-base">중개인 베이키의 공정 심사 ⚖️</h3>
                <p className="text-[10px] text-amber-200 font-extrabold tracking-wide">Bakey's Fair Trade Audit</p>
              </div>
            </div>
            
            <div className="p-6 space-y-5">
              <div className="text-center text-xs font-bold text-slate-500 leading-relaxed bg-slate-50 p-3 rounded-lg border">
                {mediatorTradeConfirm.isGift ? (
                  <>
                    <span className="text-amber-800 font-black">
                      {mediatorTradeConfirm.proposerId === 0 ? (currentUser || '나') : players[mediatorTradeConfirm.proposerId]?.name}
                    </span>
                    님이 
                    <span className="text-amber-800 font-black">
                      {mediatorTradeConfirm.receiverId === 0 ? (currentUser || '나') : players[mediatorTradeConfirm.receiverId]?.name}
                    </span>
                    님에게 빵 선물을 보냈습니다!
                  </>
                ) : (
                  <>
                    <span className="text-amber-800 font-black">
                      {mediatorTradeConfirm.proposerId === 0 ? (currentUser || '나') : players[mediatorTradeConfirm.proposerId]?.name}
                    </span>
                    님과 
                    <span className="text-amber-800 font-black">
                      {mediatorTradeConfirm.receiverId === 0 ? (currentUser || '나') : players[mediatorTradeConfirm.receiverId]?.name}
                    </span>
                    님 간의 자율 거래 계약을 공정하게 집행하겠습니다.
                  </>
                )}
              </div>

              {/* Visual bread mapping */}
              <div className="grid grid-cols-5 gap-2 items-center bg-amber-50/50 p-4 rounded-xl border border-amber-900/10">
                <div className="col-span-2 text-center space-y-1">
                  <div className="text-[10px] font-black text-slate-500">주는 제빵사</div>
                  <div className="text-xs font-extrabold text-amber-950 truncate">
                    {mediatorTradeConfirm.proposerId === 0 ? (currentUser || '나') : players[mediatorTradeConfirm.proposerId]?.name}
                  </div>
                  <div className="flex flex-wrap justify-center gap-1 mt-1">
                    {mediatorTradeConfirm.offeredCards.map((bId, idx) => (
                      <span key={idx} className="inline-flex items-center gap-0.5 bg-white px-2 py-0.5 rounded border text-[9px] font-black animate-scale-up" style={{ color: BREAD_TYPES.find(b => b.id === bId)?.textColor }}>
                        <BreadSvg type={bId} size={12} />
                        {BREAD_TYPES.find(b => b.id === bId)?.name}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="col-span-1 text-center font-black text-amber-800 text-lg">
                  ➔
                </div>

                <div className="col-span-2 text-center space-y-1">
                  <div className="text-[10px] font-black text-slate-500">받는 제빵사</div>
                  <div className="text-xs font-extrabold text-amber-950 truncate">
                    {mediatorTradeConfirm.receiverId === 0 ? (currentUser || '나') : players[mediatorTradeConfirm.receiverId]?.name}
                  </div>
                  <div className="flex flex-wrap justify-center gap-1 mt-1">
                    {mediatorTradeConfirm.isGift ? (
                      <span className="text-[9px] font-black text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100">
                        🎁 기프트 선물
                      </span>
                    ) : (
                      mediatorTradeConfirm.requestedCards.map((bId, idx) => (
                        <span key={idx} className="inline-flex items-center gap-0.5 bg-white px-2 py-0.5 rounded border text-[9px] font-black animate-scale-up" style={{ color: BREAD_TYPES.find(b => b.id === bId)?.textColor }}>
                          <BreadSvg type={bId} size={12} />
                          {BREAD_TYPES.find(b => b.id === bId)?.name}
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </div>

              <div className="text-xs font-black text-center text-slate-600">
                ⚖️ 정말로 이 교환 승인을 허가하시겠습니까?
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => {
                    mediatorTradeConfirm.onConfirm();
                    setMediatorTradeConfirm(null);
                  }}
                  className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm rounded-xl border-b-4 border-emerald-800 shadow-md transition-all active:scale-98"
                  id="mediator-approve-btn"
                >
                  승인 및 교환 집행 👍
                </button>
                <button
                  onClick={() => {
                    setMediatorTradeConfirm(null);
                    addSystemMessage('⚖️ 중개인 베이키가 거래를 기각하여 카드가 교환되지 않고 반려되었습니다.');
                  }}
                  className="flex-1 py-3 bg-rose-600 hover:bg-rose-750 text-white font-black text-sm rounded-xl border-b-4 border-rose-800 shadow-md transition-all active:scale-98"
                  id="mediator-reject-btn"
                >
                  기각 및 거래 반려 ❌
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* AI PROACTIVE REMATCH CHALLENGE OVERLAY CARD */}
      {showAiRematchOffer && (
        <div className="fixed bottom-4 right-4 max-w-sm w-full bg-white rounded-2xl border-4 border-amber-900 shadow-2xl p-5 z-50 animate-slide-in" id="ai-rematch-modal">
          <div className="flex gap-3 items-start">
            <span className="text-4xl animate-bounce">✉️</span>
            <div className="space-y-1 flex-1">
              <span className="bg-amber-100 text-amber-800 text-[9px] font-black px-2 py-0.5 rounded-full uppercase">
                복수전 도전장 도착
              </span>
              <h4 className="font-black text-slate-800 text-sm">{aiRematchProposer} 제빵사의 도전!</h4>
              <p className="text-xs text-slate-600 leading-relaxed font-bold">
                "이대로 끝낼 순 없어요! [{currentUser}] 제빵사님, 저와 바로 한 판 더 복수전(Rematch)을 하시겠습니까?"
              </p>
              
              <div className="flex gap-2 pt-2">
                <button
                  onClick={() => {
                    setShowAiRematchOffer(false);
                    // Reset game but preserve config & logged-in user
                    setGameEnded(false);
                    setGameStarted(false);
                    // Auto-start game with current config
                    setTimeout(() => {
                      handleStartGame(aiConfig);
                      addSystemMessage(`⚔️ ${aiRematchProposer} 제빵사와의 불꽃 튀는 복수전(재시합)이 바로 성립되었습니다!`);
                    }, 100);
                  }}
                  className="px-3.5 py-1.5 bg-amber-700 hover:bg-amber-800 text-white text-xs font-black rounded-lg border-b-2 border-amber-900 active:scale-95"
                >
                  도전 수락! ⚔️
                </button>
                <button
                  onClick={() => setShowAiRematchOffer(false)}
                  className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-black rounded-lg active:scale-95"
                >
                  거절하기
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* AVATAR & COIN WALLET SHOP SETTINGS MODAL */}
      {isSettingsOpen && currentUser && (
        <AvatarAndWalletSettings
          username={currentUser}
          onClose={() => setIsSettingsOpen(false)}
          onAvatarUpdate={(newAvatar) => setUserAvatar(newAvatar)}
        />
      )}

      {/* PER-USER GAME ENVIRONMENT SETTINGS MODAL */}
      {isEnvSettingsOpen && currentUser && (
        <GameEnvSettingsModal
          username={currentUser}
          settings={envSettings}
          defaultSettings={DEFAULT_GAME_ENV_SETTINGS}
          onSave={handleSaveEnvSettings}
          onClose={() => setIsEnvSettingsOpen(false)}
        />
      )}

      {/* SECRET DAILY MISSION ACHIEVED SEPARATE NOTIFICATION */}
      {achievedMissionNotice && (
        <DailyMissionAchievedModal
          mission={achievedMissionNotice}
          onClose={() => setAchievedMissionNotice(null)}
          onOpenAvatarShop={() => setIsSettingsOpen(true)}
        />
      )}

    </div>
  );
}
