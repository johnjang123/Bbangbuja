import React, { useState } from 'react';
import { Player, Card, BREAD_TYPES, BREAD_TYPES as BTypes } from '../types';

interface TradeModalProps {
  players: Player[];
  marketCards: Card[];
  handCards: Card[];
  onClose: () => void;
  onSendTradeOffer: (
    targetPlayerId: number,
    offeredBreadIds: string[],
    requestedBreadIds: string[],
    isGift: boolean
  ) => void;
}

export const TradeModal: React.FC<TradeModalProps> = ({
  players,
  marketCards,
  handCards,
  onClose,
  onSendTradeOffer
}) => {
  const [targetId, setTargetId] = useState<number>(1); // default AI 1
  const [selectedOfferHandCardIds, setSelectedOfferHandCardIds] = useState<string[]>([]);
  const [selectedOfferMarketCardIds, setSelectedOfferMarketCardIds] = useState<string[]>([]);
  const [requestedBreadIds, setRequestedBreadIds] = useState<string[]>([]);
  const [isGift, setIsGift] = useState<boolean>(false);

  const aiPlayers = players.filter(p => p.isAi);

  const handleToggleOfferHandCard = (cardId: string) => {
    setSelectedOfferHandCardIds(prev =>
      prev.includes(cardId) ? prev.filter(id => id !== cardId) : [...prev, cardId]
    );
  };

  const handleToggleOfferMarketCard = (cardId: string) => {
    setSelectedOfferMarketCardIds(prev =>
      prev.includes(cardId) ? prev.filter(id => id !== cardId) : [...prev, cardId]
    );
  };

  const handleToggleRequestBread = (breadId: string) => {
    setRequestedBreadIds(prev =>
      prev.includes(breadId) ? prev.filter(id => id !== breadId) : [...prev, breadId]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Map card objects back to breadIds
    const offeredHandBreadIds = selectedOfferHandCardIds.map(
      id => handCards.find(c => c.id === id)?.breadId || ''
    ).filter(Boolean);

    const offeredMarketBreadIds = selectedOfferMarketCardIds.map(
      id => marketCards.find(c => c.id === id)?.breadId || ''
    ).filter(Boolean);

    const allOfferedBreadIds = [...offeredHandBreadIds, ...offeredMarketBreadIds];

    onSendTradeOffer(targetId, allOfferedBreadIds, isGift ? [] : requestedBreadIds, isGift);
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in" id="trade-modal">
      <div className="bg-white rounded-2xl border-4 border-amber-900 shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="bg-amber-900 text-white px-6 py-4 flex justify-between items-center flex-shrink-0">
          <h2 className="text-xl font-black flex items-center gap-2">
            🍞 공동 제빵사에게 거래 제안하기
          </h2>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-amber-800 hover:bg-amber-700 flex items-center justify-center text-lg font-black transition-transform active:scale-95 text-white"
          >
            ✕
          </button>
        </div>

        {/* Modal Body / Scrollable Form */}
        <form onSubmit={handleSubmit} className="flex-grow p-6 overflow-y-auto space-y-6 text-sm">
          {/* 1. Target Selector */}
          <div className="space-y-2">
            <h3 className="font-black text-slate-800 text-sm border-b pb-1">1. 제안할 상대 제빵사 선택</h3>
            <div className="grid grid-cols-2 gap-3">
              {aiPlayers.map((ai) => (
                <button
                  key={ai.id}
                  type="button"
                  onClick={() => setTargetId(ai.id)}
                  className={`p-3 rounded-xl border-2 text-left flex items-center gap-3 transition-all ${
                    targetId === ai.id
                      ? 'border-amber-700 bg-amber-50/50 ring-2 ring-amber-400'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <span className="text-2xl">{ai.id === 1 ? '🦊' : '🐰'}</span>
                  <div>
                    <div className="font-extrabold text-slate-900">{ai.name}</div>
                    <div className="text-[11px] text-slate-500 font-bold">
                      성격: {ai.personality === 'friendly' ? '친절함 🤝' : ai.personality === 'conservative' ? '보수적 🔒' : '공격적 🔥'} | 골드: {ai.gold}🪙
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* 2. Trade Type Selector */}
          <div className="space-y-2">
            <h3 className="font-black text-slate-800 text-sm border-b pb-1">2. 거래 방식</h3>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setIsGift(false)}
                className={`py-2 px-4 rounded-lg font-black text-xs border-2 text-center transition-all ${
                  !isGift
                    ? 'bg-amber-600 text-white border-amber-700'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                🔄 등가교환 거래 (Swap Cards)
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsGift(true);
                  setRequestedBreadIds([]);
                }}
                className={`py-2 px-4 rounded-lg font-black text-xs border-2 text-center transition-all ${
                  isGift
                    ? 'bg-amber-600 text-white border-amber-700'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                🎁 선물 주기 (Gift Card)
              </button>
            </div>
          </div>

          {/* 3. My Offer Selection */}
          <div className="space-y-3">
            <h3 className="font-black text-slate-800 text-sm border-b pb-1">
              3. 내가 제안할 빵 선택 (내 마켓/손패)
            </h3>
            
            {/* Market Cards */}
            {marketCards.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-xs text-amber-800 font-bold block">📦 마켓 카드 (우선 거래 권장):</span>
                <div className="flex gap-2 flex-wrap">
                  {marketCards.map((card) => {
                    const bread = BREAD_TYPES.find(b => b.id === card.breadId);
                    const selected = selectedOfferMarketCardIds.includes(card.id);
                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => handleToggleOfferMarketCard(card.id)}
                        className={`px-3 py-1.5 rounded-full border text-xs font-black transition-all flex items-center gap-1.5 ${
                          selected
                            ? 'bg-amber-700 text-white border-amber-800 scale-105 shadow-sm'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                        style={{ color: selected ? undefined : bread?.textColor, backgroundColor: selected ? undefined : `${bread?.bgColor}80` }}
                      >
                        <span>{bread?.name}</span>
                        <span className="text-[10px] opacity-75">({bread?.totalCards})</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Hand Cards */}
            <div className="space-y-1.5">
              <span className="text-xs text-amber-800 font-bold block">👋 내 손패 카드 (순서 상관 없이 거래 가능):</span>
              {handCards.length === 0 ? (
                <span className="text-xs text-slate-400 italic font-bold">손패가 비어 있습니다.</span>
              ) : (
                <div className="flex gap-2 flex-wrap max-h-28 overflow-y-auto p-1 bg-slate-50 rounded-lg border border-slate-100">
                  {handCards.map((card) => {
                    const bread = BREAD_TYPES.find(b => b.id === card.breadId);
                    const selected = selectedOfferHandCardIds.includes(card.id);
                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => handleToggleOfferHandCard(card.id)}
                        className={`px-3 py-1.5 rounded-full border text-xs font-black transition-all flex items-center gap-1.5 ${
                          selected
                            ? 'bg-amber-700 text-white border-amber-800 scale-105 shadow-sm'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                        style={{ color: selected ? undefined : bread?.textColor, backgroundColor: selected ? undefined : `${bread?.bgColor}80` }}
                      >
                        <span>{bread?.name}</span>
                        <span className="text-[10px] opacity-75">({bread?.totalCards})</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* 4. Requested Selection (Hidden if gift) */}
          {!isGift && (
            <div className="space-y-2">
              <h3 className="font-black text-slate-800 text-sm border-b pb-1">
                4. 내가 상대에게 요구할 빵 선택
              </h3>
              <p className="text-[11px] text-slate-500 font-bold">상대의 손패에 있을 확률이 높은 빵이나 상대 밭에 있는 빵 위주로 골라보세요!</p>
              
              <div className="grid grid-cols-4 gap-2">
                {BTypes.map((bread) => {
                  const selected = requestedBreadIds.includes(bread.id);
                  return (
                    <button
                      key={bread.id}
                      type="button"
                      onClick={() => handleToggleRequestBread(bread.id)}
                      className={`p-2 rounded-lg border text-xs font-black text-center transition-all ${
                        selected
                          ? 'bg-amber-700 text-white border-amber-800 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                      style={{ color: selected ? undefined : bread.textColor, backgroundColor: selected ? undefined : `${bread.bgColor}80` }}
                    >
                      <div>{bread.name}</div>
                      <div className="text-[9px] font-bold opacity-75">{bread.totalCards}장</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </form>

        {/* Modal Footer */}
        <div className="bg-slate-50 px-6 py-4 border-t border-slate-100 flex justify-end gap-3 flex-shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-black text-slate-500 bg-white border border-slate-200 rounded-xl hover:bg-slate-50"
          >
            취소 Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={
              (!isGift && requestedBreadIds.length === 0) &&
              (selectedOfferHandCardIds.length === 0 && selectedOfferMarketCardIds.length === 0)
            }
            className={`px-5 py-2 text-xs font-black rounded-xl border-b-2 shadow-sm transition-transform active:translate-y-0.5 ${
              (!isGift && requestedBreadIds.length === 0) &&
              (selectedOfferHandCardIds.length === 0 && selectedOfferMarketCardIds.length === 0)
                ? 'bg-slate-100 text-slate-400 border-slate-300 cursor-not-allowed'
                : 'bg-amber-700 hover:bg-amber-800 text-white border-amber-900'
            }`}
          >
            {isGift ? '🎁 선물 제안 보내기' : '🤝 거래 제안 보내기'}
          </button>
        </div>
      </div>
    </div>
  );
};
