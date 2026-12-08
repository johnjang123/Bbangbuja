import React from 'react';
import { DailyMission } from '../types';
import { BreadSvg } from './BreadSvg';
import { Award, CheckCircle2, Coins, X } from 'lucide-react';

interface DailyMissionAchievedModalProps {
  mission: DailyMission;
  onClose: () => void;
  onOpenAvatarShop: () => void;
}

export const DailyMissionAchievedModal: React.FC<DailyMissionAchievedModalProps> = ({
  mission,
  onClose,
  onOpenAvatarShop,
}) => {
  return (
    <div
      id="daily-mission-achieved-modal"
      className="fixed bottom-5 left-1/2 -translate-x-1/2 sm:left-auto sm:right-6 sm:translate-x-0 max-w-sm w-[calc(100%-2rem)] bg-white rounded-2xl border-2 border-amber-500 shadow-2xl p-5 z-50"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-amber-100 border border-amber-300 flex items-center justify-center shrink-0">
            {mission.targetBreadId ? (
              <BreadSvg type={mission.targetBreadId} size={26} />
            ) : (
              <Award size={22} className="text-amber-700" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-1.5 text-emerald-700 text-xs font-black">
              <CheckCircle2 size={14} />
              <span>오늘의 비밀 데일리 미션 달성!</span>
            </div>
            <h4 className="font-black text-slate-900 text-sm mt-0.5">{mission.title}</h4>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="text-slate-400 hover:text-slate-700 p-1 rounded-lg transition-colors"
          aria-label="알림 닫기"
        >
          <X size={16} />
        </button>
      </div>

      <p className="text-xs font-medium text-slate-600 mt-2.5 leading-relaxed">
        {mission.description}
      </p>

      <div className="mt-3 px-3 py-2.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-black text-amber-950">
          <Coins size={15} className="text-amber-600" />
          <span>아바타 사용 가능 금화 지급</span>
        </div>
        <span className="text-sm font-black text-amber-700 tabular-nums">
          +{mission.bonusWalletGold} 금화 🪙
        </span>
      </div>

      <div className="mt-3.5 flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenAvatarShop();
          }}
          className="flex-1 py-2 px-3 bg-amber-700 hover:bg-amber-800 text-white text-xs font-black rounded-lg transition-colors whitespace-nowrap"
        >
          아바타 상점 가기
        </button>
        <button
          type="button"
          onClick={onClose}
          className="py-2 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition-colors whitespace-nowrap"
        >
          확인
        </button>
      </div>
    </div>
  );
};
