import React, { useState } from 'react';
import { AiDifficulty, AiPersonality } from '../types';

interface AiConfigFormProps {
  onStartGame: (config: {
    ai1: { name: string; difficulty: AiDifficulty; personality: AiPersonality };
    ai2: { name: string; difficulty: AiDifficulty; personality: AiPersonality };
  }) => void;
}

export const AiConfigForm: React.FC<AiConfigFormProps> = ({ onStartGame }) => {
  const [ai1Name, setAi1Name] = useState('민우 Minwoo');
  const [ai1Diff, setAi1Diff] = useState<AiDifficulty>('intermediate');
  const [ai1Pers, setAi1Pers] = useState<AiPersonality>('friendly');

  const [ai2Name, setAi2Name] = useState('서연 Seoyeon');
  const [ai2Diff, setAi2Diff] = useState<AiDifficulty>('intermediate');
  const [ai2Pers, setAi2Pers] = useState<AiPersonality>('conservative');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onStartGame({
      ai1: { name: ai1Name, difficulty: ai1Diff, personality: ai1Pers },
      ai2: { name: ai2Name, difficulty: ai2Diff, personality: ai2Pers },
    });
  };

  return (
    <div className="max-w-2xl mx-auto my-8 p-6 bg-amber-50 rounded-2xl border-4 border-amber-900 shadow-xl" id="ai-config-form">
      <div className="text-center mb-6">
        <h1 className="text-3xl font-extrabold text-amber-950 tracking-tight">🍞 빵부자 (Bbangbuja) 🥖</h1>
        <p className="text-amber-800 font-medium mt-1">Bbangbuja — 3-Player Bread Planting & Trading Card Game</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* AI 1 Config */}
          <div className="p-5 bg-white rounded-xl border-2 border-amber-300 shadow-sm space-y-4">
            <h3 className="text-lg font-bold text-amber-900 border-b pb-2 flex items-center gap-2">
              🤖 제1 제빵사 (AI 1)
            </h3>
            
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-amber-800 mb-1">이름 Name</label>
                <input
                  type="text"
                  value={ai1Name}
                  onChange={(e) => setAi1Name(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-amber-50 border border-amber-200 rounded-lg text-amber-950 focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-amber-800 mb-1">난이도 Difficulty</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['beginner', 'intermediate', 'advanced'] as AiDifficulty[]).map((diff) => (
                    <button
                      key={diff}
                      type="button"
                      onClick={() => setAi1Diff(diff)}
                      className={`py-1.5 px-2 text-xs font-bold rounded-lg capitalize border-2 ${
                        ai1Diff === diff
                          ? 'bg-amber-600 text-white border-amber-700'
                          : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                      }`}
                    >
                      {diff === 'beginner' ? '초급' : diff === 'intermediate' ? '중급' : '고급'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-amber-800 mb-1">성격 Personality</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['friendly', 'conservative', 'aggressive'] as AiPersonality[]).map((pers) => (
                    <button
                      key={pers}
                      type="button"
                      onClick={() => setAi1Pers(pers)}
                      className={`py-1.5 px-2 text-xs font-bold rounded-lg capitalize border-2 ${
                        ai1Pers === pers
                          ? 'bg-amber-600 text-white border-amber-700'
                          : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                      }`}
                    >
                      {pers === 'friendly' ? '친절함' : pers === 'conservative' ? '보수적' : '공격적'}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-amber-700 mt-1 italic font-medium">
                  {ai1Pers === 'friendly' && '🤝 거래를 매우 잘 받아들이고 남는 카드를 선물하기도 합니다.'}
                  {ai1Pers === 'conservative' && '🔒 자신의 밭을 지키며 꼭 필요한 거래만 소극적으로 응합니다.'}
                  {ai1Pers === 'aggressive' && '🔥 자신에게 매우 유리하고 이득이 큰 거래만 고집합니다.'}
                </p>
              </div>
            </div>
          </div>

          {/* AI 2 Config */}
          <div className="p-5 bg-white rounded-xl border-2 border-amber-300 shadow-sm space-y-4">
            <h3 className="text-lg font-bold text-amber-900 border-b pb-2 flex items-center gap-2">
              🤖 제2 제빵사 (AI 2)
            </h3>
            
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-amber-800 mb-1">이름 Name</label>
                <input
                  type="text"
                  value={ai2Name}
                  onChange={(e) => setAi2Name(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-amber-50 border border-amber-200 rounded-lg text-amber-950 focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-amber-800 mb-1">난이도 Difficulty</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['beginner', 'intermediate', 'advanced'] as AiDifficulty[]).map((diff) => (
                    <button
                      key={diff}
                      type="button"
                      onClick={() => setAi2Diff(diff)}
                      className={`py-1.5 px-2 text-xs font-bold rounded-lg capitalize border-2 ${
                        ai2Diff === diff
                          ? 'bg-amber-600 text-white border-amber-700'
                          : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                      }`}
                    >
                      {diff === 'beginner' ? '초급' : diff === 'intermediate' ? '중급' : '고급'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-amber-800 mb-1">성격 Personality</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['friendly', 'conservative', 'aggressive'] as AiPersonality[]).map((pers) => (
                    <button
                      key={pers}
                      type="button"
                      onClick={() => setAi2Pers(pers)}
                      className={`py-1.5 px-2 text-xs font-bold rounded-lg capitalize border-2 ${
                        ai2Pers === pers
                          ? 'bg-amber-600 text-white border-amber-700'
                          : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                      }`}
                    >
                      {pers === 'friendly' ? '친절함' : pers === 'conservative' ? '보수적' : '공격적'}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-amber-700 mt-1 italic font-medium">
                  {ai2Pers === 'friendly' && '🤝 거래를 매우 잘 받아들이고 남는 카드를 선물하기도 합니다.'}
                  {ai2Pers === 'conservative' && '🔒 자신의 밭을 지키며 꼭 필요한 거래만 소극적으로 응합니다.'}
                  {ai2Pers === 'aggressive' && '🔥 자신에게 매우 유리하고 이득이 큰 거래만 고집합니다.'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Rules Summary */}
        <div className="p-4 bg-amber-100 rounded-xl text-xs text-amber-950 border border-amber-200 space-y-1">
          <p className="font-bold">⚠️ 핵심 규칙 (보난자 룰 완벽 적용):</p>
          <ul className="list-disc list-inside space-y-0.5 text-amber-900 font-medium">
            <li><strong>손패 순서 변경 절대 금지!</strong> 항상 들어온 순서대로(왼쪽에서 오른쪽) 플레이하고 드로우합니다.</li>
            <li><strong>밭 보호 규칙 적용:</strong> 카드가 1장만 심어진 밭은, 다른 밭에 2장 이상 심겨 있을 경우 수확할 수 없습니다.</li>
            <li><strong>단계별 턴 구성:</strong> 1단계: 강제 심기 (손패 맨 앞 1~2장) ➔ 2단계: 마켓 오픈 및 채팅 거래 ➔ 3단계: 거래된 빵 전부 심기 ➔ 4단계: 빵 2장 드로우 (손패 맨 뒤로).</li>
            <li>카드를 수확하여 골드를 얻으면, 골드만큼의 카드가 게임에서 제외되어 덱이 점차 얇아집니다!</li>
            <li>전체 덱이 <strong>3번</strong> 소진되어 재셔플이 끝나는 순간 게임이 종료되며, 골드가 가장 많은 플레이어가 우승합니다!</li>
          </ul>
        </div>

        <button
          type="submit"
          className="w-full py-4 bg-amber-700 hover:bg-amber-800 text-white text-lg font-black rounded-xl border-b-4 border-amber-900 shadow-md transition-transform active:translate-y-0.5"
        >
          🥖 베이커리 개장하기 (게임 시작!) 🍞
        </button>
      </form>
    </div>
  );
};
