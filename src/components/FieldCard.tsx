import React, { useRef } from 'react';
import { Field, BREAD_TYPES } from '../types';
import { calculateFieldGold, canHarvestField } from '../lib/aiEngine';
import { BreadSvg } from './BreadSvg';

interface FieldCardProps {
  field: Field;
  index: number;
  allFields: Field[];
  isOwnerHuman: boolean;
  onHarvest: (fieldIndex: number) => void;
  onPlantHere?: (fieldIndex: number) => void;
  canPlantHere?: boolean;
}

export const FieldCard: React.FC<FieldCardProps> = ({
  field,
  index,
  allFields,
  isOwnerHuman,
  onHarvest,
  onPlantHere,
  canPlantHere = false
}) => {
  const fieldRef = useRef<HTMLDivElement>(null);
  const isFieldEmpty = !field.breadId || field.cards.length === 0;
  const bread = isFieldEmpty ? null : BREAD_TYPES.find(b => b.id === field.breadId);
  const count = field.cards.length;
  const currentGold = isFieldEmpty ? 0 : calculateFieldGold(field.breadId!, count);
  
  // Calculate next gold threshold
  let nextGoldThresholdMessage = '';
  if (bread && field.breadId) {
    const nextGold = calculateFieldGold(field.breadId, count + 1);
    const maxGoldRatio = bread.harvestRatios[bread.harvestRatios.length - 1];
    
    if (currentGold >= maxGoldRatio.goldAwarded) {
      nextGoldThresholdMessage = '최대 골드 도달! 🎉';
    } else {
      // Find the next ratio that is higher than current gold
      const nextRatio = bread.harvestRatios.find(r => r.goldAwarded > currentGold);
      if (nextRatio) {
        const diff = nextRatio.cardsRequired - count;
        nextGoldThresholdMessage = `${diff}장 더 심으면 ➔ ${nextRatio.goldAwarded}🪙`;
      }
    }
  }

  const harvestAllowed = !isFieldEmpty && canHarvestField(allFields, index);

  return (
    <div
      ref={fieldRef}
      role={canPlantHere && onPlantHere ? 'button' : undefined}
      tabIndex={isOwnerHuman ? 0 : undefined}
      onClick={canPlantHere && onPlantHere ? () => onPlantHere(index) : undefined}
      onKeyDown={
        canPlantHere && onPlantHere
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onPlantHere(index);
              }
            }
          : undefined
      }
      className={`relative rounded-xl border-2 md:border-3 p-2 md:p-3 flex flex-col justify-between h-44 md:h-48 transition-all ${
        isOwnerHuman ? 'focus:outline-none focus:ring-4 focus:ring-amber-500' : ''
      } ${
        canPlantHere && onPlantHere ? 'cursor-pointer hover:border-amber-600 ring-2 ring-amber-300 ring-offset-2' : ''
      } ${
        isFieldEmpty
          ? 'border-dashed border-amber-300 bg-amber-50/40 flex items-center justify-center'
          : 'bg-white'
      }`}
      style={{
        borderColor: bread ? bread.color : undefined,
        boxShadow: 'inset 0 2px 4px 0 rgba(0,0,0,0.06)'
      }}
      id={`field-card-${index}`}
    >
      {/* Field Label / Header */}
      <div className="absolute top-1.5 left-2 flex items-center gap-1 z-10">
        <span className="text-[9px] md:text-xs bg-amber-900 text-amber-50 px-1.5 py-0.2 rounded-md font-black">
          밭 {index + 1}
        </span>
        {bread && (
          <span className="text-[10px] md:text-xs font-black" style={{ color: bread.textColor }}>
            {bread.name}
          </span>
        )}
      </div>

      {isFieldEmpty ? (
        /* Empty Field view */
        <div className="flex flex-col items-center justify-center text-center space-y-1 mt-3">
          <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center border-2 border-dashed border-amber-300 text-amber-500 text-sm">
            🌱
          </div>
          <span className="text-[10px] md:text-xs font-bold text-amber-700">빈 밭</span>
          {canPlantHere && isOwnerHuman && (
            <span className="text-[8px] md:text-[9px] bg-amber-600 text-white font-extrabold px-1.5 py-0.2 rounded-full animate-pulse">
              여기에 심기!
            </span>
          )}
        </div>
      ) : (
        /* Occupied Field view */
        <>
          {/* Card stack visualization */}
          <div className="flex-grow flex items-center justify-center relative mt-4 h-16">
            {/* Overlay stacked cards representation */}
            {Array.from({ length: Math.min(count, 4) }).map((_, i) => (
              <div
                key={i}
                className="absolute transition-all rounded-md border bg-white flex items-center justify-center shadow-xs"
                style={{
                  width: '40px',
                  height: '54px',
                  borderColor: bread!.color,
                  backgroundColor: bread!.bgColor,
                  transform: `translateX(${(i - Math.min(count, 4) / 2 + 0.5) * 8}px) translateY(${-i * 3}px) rotate(${(i - Math.min(count, 4) / 2 + 0.5) * 4}deg)`,
                  zIndex: i
                }}
              >
                <BreadSvg type={field.breadId!} size={24} />
              </div>
            ))}
            {/* Show +count if more than 4 cards */}
            {count > 4 && (
              <span className="absolute right-2 bottom-1 bg-amber-800 text-amber-50 text-[8px] md:text-[9px] font-black px-1 py-0.2 rounded-full z-10 shadow-xs">
                +{count - 4}
              </span>
            )}
          </div>

          {/* Stats & Info */}
          <div className="text-center space-y-0.5 mt-1">
            <div className="flex items-center justify-center gap-1">
              <span className="text-[10px] md:text-xs font-extrabold text-slate-700"><strong className="text-amber-900 font-black">{count}장</strong></span>
              <span className="text-[10px] md:text-xs font-extrabold text-amber-600 flex items-center">
                가치: <strong className="text-amber-700 font-black ml-0.5">{currentGold}🪙</strong>
              </span>
            </div>
            
            {isOwnerHuman && (
              <div className="text-[8px] md:text-[10px] text-slate-500 font-bold bg-amber-50/80 py-0.2 px-1 rounded-md line-clamp-1">
                {nextGoldThresholdMessage}
              </div>
            )}
          </div>

          {/* Harvest action button */}
          {isOwnerHuman && (
            <div className="mt-1 md:mt-1.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onHarvest(index);
                  fieldRef.current?.focus();
                }}
                disabled={!harvestAllowed}
                className={`w-full py-1 text-[9px] md:text-xs font-black rounded-md border-b-2 shadow-xs transition-all flex items-center justify-center gap-0.5 focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                  harvestAllowed
                    ? 'bg-amber-600 hover:bg-amber-700 text-white border-amber-800 active:translate-y-0.5'
                    : 'bg-slate-100 text-slate-400 border-slate-300 cursor-not-allowed'
                }`}
                title={!harvestAllowed ? '수확 보호 규칙: 1장짜리 밭은 다른 밭에 2장 이상이 있으면 수확할 수 없습니다.' : '이 밭의 카드를 수확하여 골드를 획득합니다.'}
              >
                {harvestAllowed ? '🌾 수확' : '🔒 보호됨'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
