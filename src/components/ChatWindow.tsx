import React, { useEffect, useRef, useState } from 'react';
import { ChatMessage, Player, BREAD_TYPES, UiSizeOption } from '../types';

interface ChatWindowProps {
  chatLog: ChatMessage[];
  players: Player[];
  activeTradeProposal: ChatMessage | null;
  onAcceptProposal: (proposalId: string) => void;
  onDeclineProposal: (proposalId: string) => void;
  onCounterProposal: (proposalId: string) => void;
  onProposeTradeClick: () => void;
  onFinishPhase2: () => void;
  phase: number;
  activePlayerIndex: number;
  onSendUserChatMessage: (text: string) => void;
  chatSize?: UiSizeOption;
}

export const ChatWindow: React.FC<ChatWindowProps> = ({
  chatLog,
  players,
  activeTradeProposal,
  onAcceptProposal,
  onDeclineProposal,
  onCounterProposal,
  onProposeTradeClick,
  onFinishPhase2,
  phase,
  activePlayerIndex,
  onSendUserChatMessage,
  chatSize = 'large'
}) => {
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [typedMessage, setTypedMessage] = useState('');

  const heightClass =
    chatSize === 'compact'
      ? 'h-[380px]'
      : chatSize === 'xlarge'
      ? 'h-[680px]'
      : 'h-[540px]';

  const bubbleTextClass =
    chatSize === 'compact'
      ? 'text-xs'
      : chatSize === 'xlarge'
      ? 'text-sm md:text-[15px]'
      : 'text-[13px] md:text-sm';

  // Auto-scroll to bottom of chat without scrolling the outer page
  useEffect(() => {
    const container = messagesContainerRef.current;
    if (container) {
      container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
    }
  }, [chatLog]);

  const handleSendMessage = () => {
    if (!typedMessage.trim()) {
      inputRef.current?.focus();
      return;
    }
    onSendUserChatMessage(typedMessage);
    setTypedMessage('');
    inputRef.current?.focus();
  };

  const getSenderAvatar = (senderId: number) => {
    if (senderId === 0) return '🧑‍🍳'; // Human
    if (senderId === 1) return '🦊'; // AI 1 Minwoo
    if (senderId === 2) return '🐰'; // AI 2 Seoyeon
    return '📢'; // System
  };

  const getBreadNames = (breadIds: string[]) => {
    return breadIds.map(id => BREAD_TYPES.find(b => b.id === id)?.name || id).join(', ');
  };

  const isHumanTurn = activePlayerIndex === 0;

  return (
    <div className={`flex flex-col ${heightClass} bg-slate-50 rounded-2xl border-2 border-slate-300 shadow-inner overflow-hidden transition-all`} id="chat-window">
      {/* Chat Header */}
      <div className="bg-slate-800 text-slate-100 px-4 py-3 flex justify-between items-center">
        <div className={`flex items-center gap-1.5 font-black ${chatSize === 'compact' ? 'text-sm' : 'text-base'}`}>
          <span>💬 베이커리 단톡방 (AI 협상 채팅)</span>
        </div>
        <span className="text-xs font-bold text-emerald-400 bg-slate-700 px-2.5 py-0.5 rounded-full">
          {phase === 2 ? '⚡ 실시간 협상 중...' : '대기 중'}
        </span>
      </div>

      {/* Messages Scroll Area */}
      <div ref={messagesContainerRef} className="flex-grow p-4 overflow-y-auto space-y-3">
        {chatLog.map((msg) => {
          const isSystem = msg.senderId === -1;
          const isHuman = msg.senderId === 0;
          
          return (
            <div
              key={msg.id}
              className={`flex gap-2 ${
                isSystem
                  ? 'justify-center'
                  : isHuman
                  ? 'flex-row-reverse'
                  : 'flex-row'
              }`}
            >
              {/* Avatar */}
              {!isSystem && (
                <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-lg border shadow-sm flex-shrink-0">
                  {getSenderAvatar(msg.senderId)}
                </div>
              )}

              {/* Bubble Content */}
              <div className={`max-w-[75%] flex flex-col ${isHuman ? 'items-end' : 'items-start'}`}>
                {/* Sender Name */}
                {!isSystem && (
                  <span className="text-[10px] font-black text-slate-500 mb-0.5 px-1">
                    {msg.senderName}
                  </span>
                )}
                
                {/* Message Bubble */}
                <div
                  className={`px-3.5 py-2.5 rounded-2xl ${bubbleTextClass} font-semibold shadow-sm leading-relaxed ${
                    isSystem
                      ? 'bg-amber-100 text-amber-950 border border-amber-200 rounded-lg text-center px-4 font-bold py-1.5'
                      : isHuman
                      ? 'bg-amber-600 text-white rounded-tr-none'
                      : 'bg-white text-slate-800 border border-slate-200 rounded-tl-none'
                  }`}
                >
                  {msg.text}
                </div>
                
                {/* Timestamp */}
                {!isSystem && (
                  <span className="text-[9px] text-slate-400 mt-0.5 px-1">
                    {msg.timestamp}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Interactive Trade Banner / Controls */}
      {phase === 2 && activeTradeProposal && activeTradeProposal.tradeOffer && (
        <div className="p-3 bg-amber-50 border-t border-b border-amber-200 shadow-md flex flex-col gap-2 animate-fade-in z-20">
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-base">🤝</span>
            <div className="font-bold text-slate-800">
              <strong className="text-amber-800">{activeTradeProposal.senderName}</strong>의 거래 제안:
            </div>
          </div>
          
          <div className="bg-white p-2.5 rounded-lg border border-amber-200 flex justify-between items-center text-xs shadow-sm">
            <div className="flex flex-col gap-0.5">
              <span className="text-slate-500 font-extrabold text-[10px]">나에게 주는 빵</span>
              <span className="font-black text-emerald-700">
                {activeTradeProposal.tradeOffer.offeredCards.length > 0
                  ? getBreadNames(activeTradeProposal.tradeOffer.offeredCards)
                  : '없음 (선물 요청)'}
              </span>
            </div>
            <div className="text-slate-400 font-bold">⇄</div>
            <div className="flex flex-col gap-0.5 text-right">
              <span className="text-slate-500 font-extrabold text-[10px]">내가 줘야 하는 빵</span>
              <span className="font-black text-rose-700">
                {activeTradeProposal.tradeOffer.requestedCards.length > 0
                  ? getBreadNames(activeTradeProposal.tradeOffer.requestedCards)
                  : '없음 (공짜 선물!)'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => onAcceptProposal(activeTradeProposal.tradeOffer!.id)}
              className="py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-lg border-b-2 border-emerald-800 shadow-sm transition-transform active:translate-y-0.5"
            >
              🤝 수락 Accept
            </button>
            <button
              onClick={() => onCounterProposal(activeTradeProposal.tradeOffer!.id)}
              className="py-2 bg-amber-500 hover:bg-amber-600 text-white font-black text-xs rounded-lg border-b-2 border-amber-700 shadow-sm transition-transform active:translate-y-0.5"
            >
              🔄 역제안 Counter
            </button>
            <button
              onClick={() => onDeclineProposal(activeTradeProposal.tradeOffer!.id)}
              className="py-2 bg-rose-600 hover:bg-rose-700 text-white font-black text-xs rounded-lg border-b-2 border-rose-800 shadow-sm transition-transform active:translate-y-0.5"
            >
              🙅 거절 Pass
            </button>
          </div>
        </div>
      )}

      {/* Chat Footer Actions */}
      <div className="bg-white p-2 border-t border-slate-200 flex flex-col gap-2">
        {phase === 2 ? (
          <div className="flex gap-2">
            <button
              onClick={onProposeTradeClick}
              disabled={!!activeTradeProposal}
              className={`flex-grow py-2 font-black text-xs rounded-lg border-b-2 shadow-xs transition-all flex items-center justify-center gap-1 ${
                activeTradeProposal
                  ? 'bg-slate-100 text-slate-400 border-slate-300 cursor-not-allowed'
                  : 'bg-amber-600 hover:bg-amber-700 text-white border-amber-800 active:translate-y-0.5'
              }`}
            >
              {activePlayerIndex === 0 ? '🤝 활성 제빵사와 거래 제안' : `🤝 ${players[activePlayerIndex]?.name || '활성 제빵사'}와 거래`}
            </button>
            {activePlayerIndex === 0 && (
              <button
                onClick={onFinishPhase2}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-900 text-white font-black text-xs rounded-lg border-b-2 border-slate-950 shadow-xs transition-transform active:translate-y-0.5 flex-shrink-0"
              >
                거래 종료 ➔
              </button>
            )}
          </div>
        ) : (
          <div className="w-full text-center text-[10px] font-extrabold text-slate-500 py-1 bg-slate-50 rounded-md">
            {phase === 1 && '🌱 1단계: 내 손패 맨 앞의 빵 심는 중'}
            {phase === 3 && '🌾 3단계: 획득한 빵 전부 밭에 심는 중'}
            {phase === 4 && '📦 4단계: 새로운 빵 2장 받는 중'}
          </div>
        )}

        {/* Real typed text chat message bar */}
        <div className="flex gap-2 border-t pt-2.5 mt-1">
          <input
            ref={inputRef}
            type="text"
            value={typedMessage}
            onChange={(e) => setTypedMessage(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                handleSendMessage();
              }
            }}
            placeholder={phase === 2 ? "제빵사들과 대화하기 (예: 크림빵 교환?)..." : "대화 나누기..."}
            className={`flex-grow px-3 py-2 ${chatSize === 'compact' ? 'text-xs' : 'text-sm'} bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-amber-500 font-semibold`}
          />
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleSendMessage}
            className={`px-4 py-2 bg-amber-700 hover:bg-amber-800 text-white font-black ${chatSize === 'compact' ? 'text-xs' : 'text-sm'} rounded-lg transition-transform active:scale-95 shadow-xs focus:outline-none focus:ring-2 focus:ring-amber-500`}
          >
            전송
          </button>
        </div>
      </div>
    </div>
  );
};
