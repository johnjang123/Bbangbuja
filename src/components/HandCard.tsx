import React from 'react';
import { Card, BREAD_TYPES } from '../types';
import { BreadSvg } from './BreadSvg';

interface HandCardProps {
  card: Card;
  index?: number;
  isClickable?: boolean;
  onClick?: () => void;
  showOrderBadge?: boolean;
  isSelected?: boolean;
}

export const HandCard: React.FC<HandCardProps> = ({
  card,
  index,
  isClickable = false,
  onClick,
  showOrderBadge = false,
  isSelected = false
}) => {
  const bread = BREAD_TYPES.find(b => b.id === card.breadId);
  if (!bread) return null;

  return (
    <div
      role={isClickable ? 'button' : undefined}
      tabIndex={isClickable ? 0 : undefined}
      aria-pressed={isClickable ? isSelected : undefined}
      onClick={isClickable ? onClick : undefined}
      onKeyDown={
        isClickable && onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={`relative flex-shrink-0 w-24 h-36 md:w-28 md:h-40 rounded-xl border-2 md:border-3 bg-white p-1.5 flex flex-col justify-between transition-all ${
        isClickable ? 'cursor-pointer hover:-translate-y-1 hover:shadow-md focus:outline-none focus:ring-4 focus:ring-amber-500' : ''
      } ${
        isSelected
          ? 'border-amber-600 ring-4 ring-amber-500 shadow-xl scale-105 z-10'
          : 'border-amber-800'
      }`}
      style={{
        borderColor: bread.color,
        backgroundColor: bread.bgColor,
        boxShadow: isSelected ? 'none' : '0 2px 4px -1px rgba(0,0,0,0.08), 0 1px 2px -1px rgba(0,0,0,0.04)'
      }}
      id={`hand-card-${card.id}`}
    >
      {/* Card Header */}
      <div className="flex justify-between items-center border-b pb-0.5" style={{ borderColor: `${bread.color}25` }}>
        <span className="text-[10px] md:text-xs font-black text-slate-800 tracking-tight" style={{ color: bread.textColor }}>
          {bread.name}
        </span>
        <span className="text-[8px] md:text-[9px] px-1 py-0.2 rounded-full font-extrabold text-white" style={{ backgroundColor: bread.color }}>
          {bread.totalCards}
        </span>
      </div>

      {/* Card Body with SVG Illustration */}
      <div className="flex-grow flex items-center justify-center py-1 relative">
        <BreadSvg type={card.breadId} size={42} />
      </div>

      {/* Card Footer with Harvest Ratio Guide */}
      <div className="border-t pt-0.5 flex flex-col items-center justify-center text-[7px] md:text-[8px] font-extrabold text-slate-700" style={{ borderColor: `${bread.color}25`, color: bread.textColor }}>
        <div className="flex gap-0.5 md:gap-1 justify-center flex-wrap max-w-full text-center">
          {bread.harvestRatios.map((ratio, rIdx) => (
            <span key={rIdx} className="whitespace-nowrap leading-none">
              {ratio.cardsRequired}➔{ratio.goldAwarded}🪙
            </span>
          ))}
        </div>
      </div>

      {/* Order Badge for Hand Constraint */}
      {showOrderBadge && typeof index === 'number' && (
        <span
          className={`absolute -top-2.5 -left-1 text-[8px] md:text-[9px] font-black px-1.5 py-0.2 rounded-full border shadow-xs whitespace-nowrap ${
            index === 0
              ? 'bg-red-500 text-white border-red-600 animate-bounce'
              : index === 1
              ? 'bg-orange-500 text-white border-orange-600'
              : 'bg-amber-100 text-amber-900 border-amber-300'
          }`}
        >
          {index === 0 ? '1순위 (필수)' : index === 1 ? '2순위 (선택)' : `${index + 1}순위`}
        </span>
      )}
    </div>
  );
};
