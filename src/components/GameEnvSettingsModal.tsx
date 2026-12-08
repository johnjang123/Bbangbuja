import React, { useState } from 'react';
import { GameEnvSettings, UiSizeOption, BoardScaleOption } from '../types';
import { Sliders, RotateCcw, Check, X, MessageSquare, LayoutGrid, Maximize2, UserCheck } from 'lucide-react';

interface GameEnvSettingsModalProps {
  username: string;
  settings: GameEnvSettings;
  defaultSettings: GameEnvSettings;
  onSave: (newSettings: GameEnvSettings) => void;
  onClose: () => void;
}

export const GameEnvSettingsModal: React.FC<GameEnvSettingsModalProps> = ({
  username,
  settings,
  defaultSettings,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState<GameEnvSettings>(settings);

  const chatOptions: { value: UiSizeOption; label: string; desc: string }[] = [
    { value: 'compact', label: '보통 (작게)', desc: '380px · 기본 컴팩트' },
    { value: 'large', label: '크게 (기본값)', desc: '540px · 넓은 대화창' },
    { value: 'xlarge', label: '매우 크게', desc: '680px · 풀 협상 뷰' },
  ];

  const infoOptions: { value: UiSizeOption; label: string; desc: string }[] = [
    { value: 'compact', label: '보통 (작게)', desc: '4열 비율 · 컴팩트' },
    { value: 'large', label: '크게 (기본값)', desc: '5열 비율 · 큰 글씨' },
    { value: 'xlarge', label: '매우 크게', desc: '6열 비율 · 최대 가독성' },
  ];

  const boardOptions: { value: BoardScaleOption; label: string; desc: string }[] = [
    { value: 'compact', label: '작게', desc: '조밀한 보드 간격' },
    { value: 'normal', label: '보통 (기본값)', desc: '균형 잡힌 배치' },
    { value: 'large', label: '크게', desc: '여유로운 카드·밭 공간' },
  ];

  const previewNickname = (draft.customNickname || '').trim() || username;

  const handleSave = () => {
    onSave({
      ...draft,
      customNickname: draft.customNickname.trim(),
    });
    onClose();
  };

  const handleReset = () => {
    setDraft({
      ...defaultSettings,
      customNickname: '',
    });
  };

  return (
    <div
      className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in"
      id="game-env-settings-modal"
    >
      <div className="bg-white rounded-2xl border-4 border-amber-950 max-w-xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="bg-amber-900 text-amber-50 px-6 py-4 flex justify-between items-center border-b-4 border-amber-950">
          <div className="flex items-center gap-2.5">
            <Sliders size={22} className="text-amber-300" />
            <div>
              <h3 className="text-lg font-black">🎛️ 게임 환경 설정</h3>
              <p className="text-[11px] text-amber-200 font-bold">
                [{username}] 계정에만 개별 적용되며 다른 계정에 영향을 주지 않습니다.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-amber-800 hover:bg-amber-700 text-white font-black flex items-center justify-center"
            aria-label="닫기"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 text-xs">
          {/* Chat Size */}
          <div className="space-y-2">
            <label className="font-black text-slate-800 text-sm flex items-center gap-1.5">
              <MessageSquare size={16} className="text-amber-700" />
              채팅 영역 크기
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {chatOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDraft((prev) => ({ ...prev, chatSize: opt.value }))}
                  className={`p-3 rounded-xl border-2 text-left transition-all ${
                    draft.chatSize === opt.value
                      ? 'bg-amber-600 text-white border-amber-800 shadow-md'
                      : 'bg-amber-50/50 text-slate-800 border-amber-200 hover:bg-amber-100/70'
                  }`}
                >
                  <div className="font-black text-xs">{opt.label}</div>
                  <div
                    className={`text-[10px] mt-0.5 font-bold ${
                      draft.chatSize === opt.value ? 'text-amber-100' : 'text-slate-500'
                    }`}
                  >
                    {opt.desc}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Info Cards Size */}
          <div className="space-y-2">
            <label className="font-black text-slate-800 text-sm flex items-center gap-1.5">
              <LayoutGrid size={16} className="text-amber-700" />
              정보 안내 카드 및 우측 패널 크기
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {infoOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDraft((prev) => ({ ...prev, infoCardSize: opt.value }))}
                  className={`p-3 rounded-xl border-2 text-left transition-all ${
                    draft.infoCardSize === opt.value
                      ? 'bg-amber-600 text-white border-amber-800 shadow-md'
                      : 'bg-amber-50/50 text-slate-800 border-amber-200 hover:bg-amber-100/70'
                  }`}
                >
                  <div className="font-black text-xs">{opt.label}</div>
                  <div
                    className={`text-[10px] mt-0.5 font-bold ${
                      draft.infoCardSize === opt.value ? 'text-amber-100' : 'text-slate-500'
                    }`}
                  >
                    {opt.desc}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Game Board Size */}
          <div className="space-y-2">
            <label className="font-black text-slate-800 text-sm flex items-center gap-1.5">
              <Maximize2 size={16} className="text-amber-700" />
              게임 보드·밭 영역 크기
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {boardOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDraft((prev) => ({ ...prev, boardScale: opt.value }))}
                  className={`p-3 rounded-xl border-2 text-left transition-all ${
                    draft.boardScale === opt.value
                      ? 'bg-amber-600 text-white border-amber-800 shadow-md'
                      : 'bg-amber-50/50 text-slate-800 border-amber-200 hover:bg-amber-100/70'
                  }`}
                >
                  <div className="font-black text-xs">{opt.label}</div>
                  <div
                    className={`text-[10px] mt-0.5 font-bold ${
                      draft.boardScale === opt.value ? 'text-amber-100' : 'text-slate-500'
                    }`}
                  >
                    {opt.desc}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Custom AI Call Nickname */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <label className="font-black text-slate-800 text-sm flex items-center gap-1.5">
              <UserCheck size={16} className="text-amber-700" />
              AI 채팅·거래 호칭 닉네임 (나에게만 적용)
            </label>
            <input
              type="text"
              maxLength={20}
              value={draft.customNickname}
              onChange={(e) => setDraft((prev) => ({ ...prev, customNickname: e.target.value }))}
              placeholder={`비워두면 로그인 이름(${username}) 사용`}
              className="w-full px-3 py-2.5 border-2 border-slate-200 rounded-xl focus:border-amber-700 focus:outline-none text-sm font-bold text-slate-800 bg-slate-50"
              id="env-custom-nickname-input"
            />
            <p className="text-[11px] font-bold text-amber-800 bg-amber-50 px-3 py-2 rounded-lg border border-amber-200">
              💬 AI 제빵사들이 채팅 및 거래 제안 시 호칭을 <strong>"{previewNickname} 님"</strong>으로 불러줍니다.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="bg-slate-50 px-6 py-4 border-t border-slate-200 flex justify-between items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-black text-xs rounded-xl flex items-center gap-1.5"
          >
            <RotateCcw size={14} />
            기본값 복원
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 font-black text-xs rounded-xl"
            >
              취소
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl border-b-2 border-emerald-800 flex items-center gap-1.5 shadow-sm"
              id="env-settings-save-btn"
            >
              <Check size={14} />
              내 설정 적용
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
