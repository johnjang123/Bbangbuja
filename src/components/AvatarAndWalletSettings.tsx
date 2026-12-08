import React, { useState, useEffect } from 'react';
import { UserWallet, UserAvatar } from '../types';
import { Coins, X, Check, ArrowRightLeft, Smile, Sparkles } from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { doc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';

interface AvatarAndWalletSettingsProps {
  username: string;
  onClose: () => void;
  onAvatarUpdate: (newAvatar: UserAvatar) => void;
}

// PREMIUM ITEMS CONFIGURATION
interface ItemOption {
  id: string;
  name: string;
  emoji: string;
  cost: { gold?: number; silver?: number; bronze?: number } | null; // null = free
  category: 'hat' | 'expression' | 'background' | 'accessory';
}

const ITEMS: ItemOption[] = [
  // Hats
  { id: 'none_hat', name: '기본 헤어', emoji: '🧑‍🍳', cost: null, category: 'hat' },
  { id: 'baker_cap', name: '초보 파티시에 캡', emoji: '🧢', cost: { silver: 2 }, category: 'hat' },
  { id: 'gold_chef', name: '마스터 골드 모자', emoji: '👑', cost: { gold: 1 }, category: 'hat' },
  { id: 'royal_crown', name: '빵왕의 다이아 왕관', emoji: '👑✨', cost: { gold: 2 }, category: 'hat' },

  // Expressions
  { id: 'smile', name: '기본 미소', emoji: '😊', cost: null, category: 'expression' },
  { id: 'wink', name: '윙크 발랄', emoji: '😉', cost: { silver: 2 }, category: 'expression' },
  { id: 'confident', name: '자신만만', emoji: '😎', cost: { silver: 5 }, category: 'expression' },
  { id: 'starry', name: '초롱초롱 별빛눈', emoji: '🤩', cost: { gold: 1 }, category: 'expression' },

  // Backgrounds
  { id: 'cream', name: '크림베이지 (기본)', emoji: '🟡', cost: null, category: 'background' },
  { id: 'mint', name: '프레시 민트', emoji: '🟢', cost: { silver: 3 }, category: 'background' },
  { id: 'sunset', name: '석양 라즈베리', emoji: '🟠', cost: { silver: 8 }, category: 'background' },
  { id: 'aurora_gold', name: '오로라 황금빛', emoji: '✨', cost: { gold: 1 }, category: 'background' },

  // Accessories
  { id: 'none_acc', name: '맨손', emoji: '👐', cost: null, category: 'accessory' },
  { id: 'wooden_spatula', name: '나무 뒤집개', emoji: '🪵', cost: { silver: 4 }, category: 'accessory' },
  { id: 'gold_whisk', name: '황금 거품기', emoji: '🌪️', cost: { gold: 1 }, category: 'accessory' },
  { id: 'legendary_dough', name: '전설의 황금 반죽', emoji: '🥐✨', cost: { gold: 2 }, category: 'accessory' },
];

export const AvatarAndWalletSettings: React.FC<AvatarAndWalletSettingsProps> = ({
  username,
  onClose,
  onAvatarUpdate,
}) => {
  // Load persistent wallet & avatar
  const [wallet, setWallet] = useState<UserWallet>({ gold: 1, silver: 5, bronze: 10, winStreak: 0 });
  const [avatar, setAvatar] = useState<UserAvatar>({
    hat: 'none_hat',
    expression: 'smile',
    background: 'cream',
    accessory: 'none_acc',
  });

  const [unlockedItems, setUnlockedItems] = useState<string[]>(['none_hat', 'smile', 'cream', 'none_acc']);
  const [activeTab, setActiveTab] = useState<'avatar' | 'exchange'>('avatar');
  const [feedbackMsg, setFeedbackMsg] = useState<{ text: string; isError: boolean } | null>(null);

  useEffect(() => {
    const loadUserData = async () => {
      if (auth.currentUser) {
        try {
          const userDocRef = doc(db, 'users', auth.currentUser.uid);
          const snap = await getDoc(userDocRef);
          if (snap.exists()) {
            const data = snap.data();
            if (data.wallet) setWallet(data.wallet);
            if (data.avatar) setAvatar(data.avatar);
          }
        } catch (error) {
          console.error("Failed to load user data from Firestore", error);
        }
      } else {
        // Read from localStorage
        const savedWallet = localStorage.getItem(`BREAD_WALLET_${username}`);
        const savedAvatar = localStorage.getItem(`BREAD_AVATAR_${username}`);
        const savedUnlocked = localStorage.getItem(`BREAD_UNLOCKED_${username}`);

        if (savedWallet) {
          try { setWallet(JSON.parse(savedWallet)); } catch (e) {}
        }
        if (savedAvatar) {
          try { setAvatar(JSON.parse(savedAvatar)); } catch (e) {}
        }
        if (savedUnlocked) {
          try { setUnlockedItems(JSON.parse(savedUnlocked)); } catch (e) {}
        }
      }
    };
    loadUserData();
  }, [username]);

  const saveUserData = async (newWallet: UserWallet, newAvatar: UserAvatar) => {
    localStorage.setItem(`BREAD_WALLET_${username}`, JSON.stringify(newWallet));
    localStorage.setItem(`BREAD_AVATAR_${username}`, JSON.stringify(newAvatar));

    if (auth.currentUser) {
      try {
        const userDocRef = doc(db, 'users', auth.currentUser.uid);
        await updateDoc(userDocRef, {
          wallet: newWallet,
          avatar: newAvatar,
          updatedAt: serverTimestamp()
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${auth.currentUser.uid}`);
      }
    }
  };

  // Helper to trigger brief notifications
  const triggerFeedback = (text: string, isError = false) => {
    setFeedbackMsg({ text, isError });
    setTimeout(() => {
      setFeedbackMsg(null);
    }, 3000);
  };

  // Convert Coins
  // 1 gold = 10 silver
  // 1 silver = 10 bronze
  const handleExchange = (action: 'g2s' | 's2g' | 's2b' | 'b2s') => {
    const updated = { ...wallet };

    if (action === 'g2s') {
      if (updated.gold >= 1) {
        updated.gold -= 1;
        updated.silver += 10;
        triggerFeedback('🪙 금화 1개를 은화 10개로 환전했습니다! (+10 은화)');
      } else {
        triggerFeedback('❌ 환전할 금화가 부족합니다.', true);
        return;
      }
    } else if (action === 's2g') {
      if (updated.silver >= 10) {
        updated.silver -= 10;
        updated.gold += 1;
        triggerFeedback('🪙 은화 10개를 금화 1개로 환전했습니다! (+1 금화)');
      } else {
        triggerFeedback('❌ 은화가 최소 10개 필요합니다.', true);
        return;
      }
    } else if (action === 's2b') {
      if (updated.silver >= 1) {
        updated.silver -= 1;
        updated.bronze += 10;
        triggerFeedback('🥈 은화 1개를 동화 10개로 환전했습니다! (+10 동화)');
      } else {
        triggerFeedback('❌ 환전할 은화가 부족합니다.', true);
        return;
      }
    } else if (action === 'b2s') {
      if (updated.bronze >= 10) {
        updated.bronze -= 10;
        updated.silver += 1;
        triggerFeedback('🥈 동화 10개를 은화 1개로 환전했습니다! (+1 은화)');
      } else {
        triggerFeedback('❌ 동화가 최소 10개 필요합니다.', true);
        return;
      }
    }

    setWallet(updated);
    saveUserData(updated, avatar);
  };

  // Select or Purchase Item
  const handleItemSelect = (item: ItemOption) => {
    const isUnlocked = unlockedItems.includes(item.id) || item.cost === null;

    if (isUnlocked) {
      // Just equip
      const newAvatar = { ...avatar, [item.category]: item.id };
      setAvatar(newAvatar);
      saveUserData(wallet, newAvatar);
      onAvatarUpdate(newAvatar);
      triggerFeedback(`✨ ${item.name} 장비를 착용했습니다!`);
    } else {
      // Must purchase
      const cost = item.cost!;
      const goldCost = cost.gold || 0;
      const silverCost = cost.silver || 0;
      const bronzeCost = cost.bronze || 0;

      if (wallet.gold >= goldCost && wallet.silver >= silverCost && wallet.bronze >= bronzeCost) {
        // Deduct
        const newWallet = {
          ...wallet,
          gold: wallet.gold - goldCost,
          silver: wallet.silver - silverCost,
          bronze: wallet.bronze - bronzeCost,
        };
        const newUnlocked = [...unlockedItems, item.id];
        const newAvatar = { ...avatar, [item.category]: item.id };

        setWallet(newWallet);
        setUnlockedItems(newUnlocked);
        setAvatar(newAvatar);

        localStorage.setItem(`BREAD_UNLOCKED_${username}`, JSON.stringify(newUnlocked));
        saveUserData(newWallet, newAvatar);

        onAvatarUpdate(newAvatar);
        triggerFeedback(`🎉 구매 완료! [${item.name}]을(를) 영구 잠금 해제하여 장착했습니다!`);
      } else {
        triggerFeedback('❌ 코인이 부족합니다! 빵부자 리그를 더 우승하여 획득하세요.', true);
      }
    }
  };

  // Get active option emojis to render customized live avatar preview
  const currentHat = ITEMS.find(i => i.id === avatar.hat)?.emoji || '🧑‍🍳';
  const currentExpr = ITEMS.find(i => i.id === avatar.expression)?.emoji || '😊';
  const currentAcc = ITEMS.find(i => i.id === avatar.accessory)?.emoji || '👐';
  const currentBgId = avatar.background;

  let bgClass = 'bg-amber-100';
  if (currentBgId === 'mint') bgClass = 'bg-emerald-100 border-emerald-300';
  if (currentBgId === 'sunset') bgClass = 'bg-rose-100 border-rose-300';
  if (currentBgId === 'aurora_gold') bgClass = 'bg-amber-200 border-yellow-400 shadow-md shadow-yellow-200 animate-pulse';

  return (
    <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl border-4 border-amber-950 max-w-4xl w-full shadow-2xl overflow-hidden animate-scale-up flex flex-col md:flex-row h-[90vh] md:h-auto max-h-[90vh]">
        
        {/* Left Side: Avatar Live Viewer & Wallet Info */}
        <div className="w-full md:w-80 bg-amber-50 p-6 flex flex-col justify-between border-b md:border-b-0 md:border-r border-amber-900/10 shrink-0">
          <div className="space-y-6">
            <div>
              <h3 className="font-black text-amber-950 text-lg flex items-center gap-2">
                🧑‍🍳 제빵사 마이 아바타
              </h3>
              <p className="text-[10px] text-amber-800 font-extrabold uppercase tracking-wider">
                {username} 님의 개인 아바타 프로필
              </p>
            </div>

            {/* Avatar Canvas Render */}
            <div className={`w-40 h-40 mx-auto rounded-full border-4 border-amber-950 flex flex-col items-center justify-center relative shadow-inner overflow-hidden ${bgClass}`}>
              {/* Background sparkles if premium */}
              {avatar.background === 'aurora_gold' && (
                <div className="absolute inset-0 bg-radial from-amber-200/50 via-transparent to-transparent animate-pulse pointer-events-none" />
              )}
              
              {/* Hat layer */}
              <div className="text-4xl z-25 select-none -mb-1 filter drop-shadow">
                {currentHat}
              </div>

              {/* Face Layer */}
              <div className="text-5xl z-20 select-none filter drop-shadow relative">
                {currentExpr}
              </div>

              {/* Accessory Layer */}
              <div className="absolute bottom-2 right-4 text-3xl z-30 select-none animate-bounce filter drop-shadow">
                {currentAcc !== '👐' && currentAcc !== 'none' ? currentAcc : ''}
              </div>
            </div>

            {/* Wallet Display */}
            <div className="bg-white rounded-xl border border-amber-900/10 p-4 space-y-3 shadow-xs">
              <h4 className="text-xs font-black text-amber-950 flex items-center gap-1.5 border-b pb-1.5">
                <Coins size={14} className="text-amber-600" />
                보유 빵부자 코인 지갑
              </h4>
              
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-yellow-50 rounded-lg p-2 border border-yellow-200">
                  <div className="text-lg">🪙</div>
                  <div className="text-[10px] text-yellow-800 font-extrabold">금화 Gold</div>
                  <div className="text-base font-black text-amber-950 mt-0.5">{wallet.gold}개</div>
                </div>

                <div className="bg-slate-50 rounded-lg p-2 border border-slate-200">
                  <div className="text-lg">🥈</div>
                  <div className="text-[10px] text-slate-800 font-extrabold">은화 Silver</div>
                  <div className="text-base font-black text-amber-950 mt-0.5">{wallet.silver}개</div>
                </div>

                <div className="bg-orange-50 rounded-lg p-2 border border-orange-200">
                  <div className="text-lg">🥉</div>
                  <div className="text-[10px] text-orange-800 font-extrabold">동화 Bronze</div>
                  <div className="text-base font-black text-amber-950 mt-0.5">{wallet.bronze}개</div>
                </div>
              </div>

              <div className="text-[10px] text-amber-800 font-bold leading-relaxed text-center bg-amber-50 rounded p-1.5 border border-amber-100">
                ⭐ <strong className="text-amber-900">환전 정보</strong> : 금화 1개 = 은화 10개 / 은화 1개 = 동화 10개
                {wallet.winStreak > 0 && (
                  <div className="text-emerald-700 font-extrabold mt-1">🔥 현재 {wallet.winStreak}연승 달성 중! (+추가 금화 지급 대상)</div>
                )}
              </div>
            </div>
          </div>

          <div className="text-[11px] text-slate-500 font-bold text-center mt-4">
            * 빵부자 리그의 우승 난이도에 따라 금화와 은화가 지급됩니다.
          </div>
        </div>

        {/* Right Side: Tab Controls & Items Shop or Exchange Screen */}
        <div className="flex-1 flex flex-col min-h-0 bg-white">
          <div className="bg-amber-950 text-amber-50 px-6 py-4 flex justify-between items-center shrink-0">
            <div className="flex gap-4">
              <button
                onClick={() => setActiveTab('avatar')}
                className={`text-sm font-black pb-1 border-b-2 transition-all ${
                  activeTab === 'avatar' ? 'border-amber-400 text-amber-300' : 'border-transparent text-amber-200 hover:text-white'
                }`}
              >
                🧙‍♂️ 아바타 제작소
              </button>
              <button
                onClick={() => setActiveTab('exchange')}
                className={`text-sm font-black pb-1 border-b-2 transition-all ${
                  activeTab === 'exchange' ? 'border-amber-400 text-amber-300' : 'border-transparent text-amber-200 hover:text-white'
                }`}
              >
                🏦 코인 환전소
              </button>
            </div>
            
            <button
              onClick={onClose}
              className="text-amber-200 hover:text-white transition-colors"
            >
              <X size={20} />
            </button>
          </div>

          {/* Feedback popup inside modal */}
          {feedbackMsg && (
            <div className={`px-6 py-2.5 text-xs font-black text-center ${
              feedbackMsg.isError ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'
            }`}>
              {feedbackMsg.text}
            </div>
          )}

          {/* Main Content Area */}
          <div className="flex-1 overflow-y-auto p-6 min-h-0">
            {activeTab === 'avatar' ? (
              <div className="space-y-6">
                {/* Hats Category */}
                <div className="space-y-2">
                  <h4 className="text-xs font-black text-amber-950 uppercase tracking-wide border-l-3 border-amber-700 pl-2">
                    🎓 모자 / 헤어 코스튬
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {ITEMS.filter(i => i.category === 'hat').map(item => {
                      const isEquipped = avatar.hat === item.id;
                      const isUnlocked = unlockedItems.includes(item.id) || item.cost === null;
                      return (
                        <button
                          key={item.id}
                          onClick={() => handleItemSelect(item)}
                          className={`p-3 rounded-xl border-2 text-center relative transition-all ${
                            isEquipped
                              ? 'border-amber-600 bg-amber-50/50 shadow-xs'
                              : 'border-slate-200 hover:border-amber-300 hover:bg-slate-50'
                          }`}
                        >
                          <div className="text-3xl mb-1">{item.emoji}</div>
                          <div className="text-xs font-black text-slate-800 truncate">{item.name}</div>
                          
                          {/* Cost Badge */}
                          <div className="mt-1 flex justify-center text-[10px] font-black text-amber-950">
                            {isUnlocked ? (
                              <span className="text-emerald-600 flex items-center gap-0.5">
                                <Check size={10} /> 보유중
                              </span>
                            ) : (
                              <span className="bg-amber-100 px-1.5 py-0.5 rounded flex items-center gap-0.5">
                                {item.cost?.gold ? `🪙 ${item.cost.gold}개` : `🥈 ${item.cost?.silver}개`}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Expressions Category */}
                <div className="space-y-2">
                  <h4 className="text-xs font-black text-amber-950 uppercase tracking-wide border-l-3 border-amber-700 pl-2">
                    😊 얼굴 표정 디자인
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {ITEMS.filter(i => i.category === 'expression').map(item => {
                      const isEquipped = avatar.expression === item.id;
                      const isUnlocked = unlockedItems.includes(item.id) || item.cost === null;
                      return (
                        <button
                          key={item.id}
                          onClick={() => handleItemSelect(item)}
                          className={`p-3 rounded-xl border-2 text-center relative transition-all ${
                            isEquipped
                              ? 'border-amber-600 bg-amber-50/50'
                              : 'border-slate-200 hover:border-amber-300 hover:bg-slate-50'
                          }`}
                        >
                          <div className="text-3xl mb-1">{item.emoji}</div>
                          <div className="text-xs font-black text-slate-800 truncate">{item.name}</div>
                          <div className="mt-1 flex justify-center text-[10px] font-black">
                            {isUnlocked ? (
                              <span className="text-emerald-600 flex items-center gap-0.5">
                                <Check size={10} /> 보유중
                              </span>
                            ) : (
                              <span className="bg-amber-100 px-1.5 py-0.5 rounded flex items-center gap-0.5">
                                {item.cost?.gold ? `🪙 ${item.cost.gold}개` : `🥈 ${item.cost?.silver}개`}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Backgrounds Category */}
                <div className="space-y-2">
                  <h4 className="text-xs font-black text-amber-950 uppercase tracking-wide border-l-3 border-amber-700 pl-2">
                    🌅 포토 배경 컬러
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {ITEMS.filter(i => i.category === 'background').map(item => {
                      const isEquipped = avatar.background === item.id;
                      const isUnlocked = unlockedItems.includes(item.id) || item.cost === null;
                      return (
                        <button
                          key={item.id}
                          onClick={() => handleItemSelect(item)}
                          className={`p-3 rounded-xl border-2 text-center relative transition-all ${
                            isEquipped
                              ? 'border-amber-600 bg-amber-50/50'
                              : 'border-slate-200 hover:border-amber-300 hover:bg-slate-50'
                          }`}
                        >
                          <div className="text-3xl mb-1">{item.emoji}</div>
                          <div className="text-xs font-black text-slate-800 truncate">{item.name}</div>
                          <div className="mt-1 flex justify-center text-[10px] font-black">
                            {isUnlocked ? (
                              <span className="text-emerald-600 flex items-center gap-0.5">
                                <Check size={10} /> 보유중
                              </span>
                            ) : (
                              <span className="bg-amber-100 px-1.5 py-0.5 rounded flex items-center gap-0.5">
                                {item.cost?.gold ? `🪙 ${item.cost.gold}개` : `🥈 ${item.cost?.silver}개`}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Accessories Category */}
                <div className="space-y-2">
                  <h4 className="text-xs font-black text-amber-950 uppercase tracking-wide border-l-3 border-amber-700 pl-2">
                    🥖 제빵 도구 / 전설의 반죽
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {ITEMS.filter(i => i.category === 'accessory').map(item => {
                      const isEquipped = avatar.accessory === item.id;
                      const isUnlocked = unlockedItems.includes(item.id) || item.cost === null;
                      return (
                        <button
                          key={item.id}
                          onClick={() => handleItemSelect(item)}
                          className={`p-3 rounded-xl border-2 text-center relative transition-all ${
                            isEquipped
                              ? 'border-amber-600 bg-amber-50/50'
                              : 'border-slate-200 hover:border-amber-300 hover:bg-slate-50'
                          }`}
                        >
                          <div className="text-3xl mb-1">{item.emoji}</div>
                          <div className="text-xs font-black text-slate-800 truncate">{item.name}</div>
                          <div className="mt-1 flex justify-center text-[10px] font-black">
                            {isUnlocked ? (
                              <span className="text-emerald-600 flex items-center gap-0.5">
                                <Check size={10} /> 보유중
                              </span>
                            ) : (
                              <span className="bg-amber-100 px-1.5 py-0.5 rounded flex items-center gap-0.5">
                                {item.cost?.gold ? `🪙 ${item.cost.gold}개` : `🥈 ${item.cost?.silver}개`}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              /* Exchange Coins View */
              <div className="space-y-6 max-w-lg mx-auto py-4">
                <div className="text-center space-y-2">
                  <ArrowRightLeft size={44} className="mx-auto text-amber-700 animate-pulse" />
                  <h4 className="font-black text-amber-950 text-lg">코인 중앙 은행 환전소 🏦</h4>
                  <p className="text-xs text-slate-500 font-bold">
                    모은 은화나 동화를 다른 코인으로 편리하게 환전할 수 있습니다.
                  </p>
                </div>

                <div className="space-y-3">
                  {/* Gold to Silver */}
                  <div className="flex items-center justify-between p-4 bg-amber-50 rounded-xl border border-amber-200">
                    <div className="space-y-1">
                      <div className="text-xs font-extrabold text-amber-950">금화 ➔ 은화 환전</div>
                      <div className="text-[10px] text-slate-500 font-bold">금화 1개를 은화 10개로 바꿉니다.</div>
                    </div>
                    <button
                      onClick={() => handleExchange('g2s')}
                      className="px-4 py-2 bg-amber-700 hover:bg-amber-800 text-white font-black text-xs rounded-lg shadow active:scale-95 transition-transform"
                    >
                      환전하기 🪙➔🥈
                    </button>
                  </div>

                  {/* Silver to Gold */}
                  <div className="flex items-center justify-between p-4 bg-amber-50 rounded-xl border border-amber-200">
                    <div className="space-y-1">
                      <div className="text-xs font-extrabold text-amber-950">은화 ➔ 금화 환전</div>
                      <div className="text-[10px] text-slate-500 font-bold">은화 10개를 금화 1개로 바꿉니다.</div>
                    </div>
                    <button
                      onClick={() => handleExchange('s2g')}
                      className="px-4 py-2 bg-slate-700 hover:bg-slate-800 text-white font-black text-xs rounded-lg shadow active:scale-95 transition-transform"
                    >
                      환전하기 🥈➔🪙
                    </button>
                  </div>

                  {/* Silver to Bronze */}
                  <div className="flex items-center justify-between p-4 bg-amber-50 rounded-xl border border-amber-200">
                    <div className="space-y-1">
                      <div className="text-xs font-extrabold text-amber-950">은화 ➔ 동화 환전</div>
                      <div className="text-[10px] text-slate-500 font-bold">은화 1개를 동화 10개로 바꿉니다.</div>
                    </div>
                    <button
                      onClick={() => handleExchange('s2b')}
                      className="px-4 py-2 bg-amber-700 hover:bg-amber-800 text-white font-black text-xs rounded-lg shadow active:scale-95 transition-transform"
                    >
                      환전하기 🥈➔🥉
                    </button>
                  </div>

                  {/* Bronze to Silver */}
                  <div className="flex items-center justify-between p-4 bg-amber-50 rounded-xl border border-amber-200">
                    <div className="space-y-1">
                      <div className="text-xs font-extrabold text-amber-950">동화 ➔ 은화 환전</div>
                      <div className="text-[10px] text-slate-500 font-bold">동화 10개를 은화 1개로 바꿉니다.</div>
                    </div>
                    <button
                      onClick={() => handleExchange('b2s')}
                      className="px-4 py-2 bg-slate-700 hover:bg-slate-800 text-white font-black text-xs rounded-lg shadow active:scale-95 transition-transform"
                    >
                      환전하기 🥉➔🥈
                    </button>
                  </div>
                </div>

                <div className="p-4 bg-slate-50 rounded-xl border border-dashed text-[11px] text-slate-500 font-bold leading-relaxed">
                  💡 <strong>팁</strong>: 게임에서 승리하면 난이도별 금화 및 은화 보상이 지급됩니다. 지더라도 위로의 보상으로 동화 5개가 적립되니 포기하지 마세요!
                </div>
              </div>
            )}
          </div>

          <div className="bg-slate-100 p-4 border-t text-right shrink-0 flex justify-between items-center">
            <span className="text-xs text-slate-500 font-extrabold">
              🥖 빵부자 - 아바타를 소유하는 기쁨!
            </span>
            <button
              onClick={onClose}
              className="px-5 py-2 bg-amber-950 hover:bg-amber-900 text-white font-black text-xs rounded-lg transition-transform active:scale-95"
            >
              닫기 및 적용 완료
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
