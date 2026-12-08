import React from 'react';

interface BreadSvgProps {
  type: string;
  className?: string;
  size?: number;
}

export const BreadSvg: React.FC<BreadSvgProps> = ({ type, className = '', size = 80 }) => {
  const renderSvg = () => {
    switch (type) {
      case 'garlic':
        return (
          <svg viewBox="0 0 100 100" width={size} height={size} className={className}>
            <defs>
              <linearGradient id="garlicGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFFBEB" />
                <stop offset="60%" stopColor="#FCD34D" />
                <stop offset="100%" stopColor="#D97706" />
              </linearGradient>
              <linearGradient id="butterGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="100%" stopColor="#EAB308" />
              </linearGradient>
            </defs>
            {/* Baguette Slice Body */}
            <path
              d="M 20 50 C 20 25, 45 15, 75 25 C 85 30, 85 70, 75 75 C 45 85, 20 75, 20 50 Z"
              fill="url(#garlicGrad)"
              stroke="#92400E"
              strokeWidth="3.5"
            />
            {/* Inner toasted texture/butter smear */}
            <path
              d="M 30 50 C 30 35, 48 25, 68 32 C 75 35, 75 65, 68 68 C 48 75, 30 65, 30 50 Z"
              fill="url(#butterGrad)"
              opacity="0.8"
            />
            {/* Parsley flecks */}
            <circle cx="45" cy="35" r="2.5" fill="#15803D" />
            <circle cx="55" cy="40" r="2" fill="#15803D" />
            <circle cx="38" cy="55" r="2.5" fill="#15803D" />
            <circle cx="65" cy="58" r="2" fill="#15803D" />
            <circle cx="48" cy="65" r="3" fill="#15803D" />
            
            {/* Cute Face */}
            {/* Eyes */}
            <circle cx="45" cy="48" r="3" fill="#1E293B" />
            <circle cx="62" cy="50" r="3" fill="#1E293B" />
            {/* Cheeks */}
            <circle cx="40" cy="52" r="2.5" fill="#FDA4AF" />
            <circle cx="67" cy="54" r="2.5" fill="#FDA4AF" />
            {/* Smile */}
            <path d="M 50 52 Q 54 57, 57 53" fill="none" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
            {/* Garlic Bulb Icon badge on top-left */}
            <g transform="translate(15, 15) scale(0.6)">
              <circle cx="20" cy="20" r="16" fill="#F3F4F6" stroke="#9CA3AF" strokeWidth="1.5" />
              <path d="M 20 10 C 15 15, 12 22, 20 30 C 28 22, 25 15, 20 10 Z" fill="#E5E7EB" />
              <path d="M 20 10 C 17 15, 16 22, 20 30" fill="none" stroke="#9CA3AF" strokeWidth="1" />
              <path d="M 20 10 C 23 15, 24 22, 20 30" fill="none" stroke="#9CA3AF" strokeWidth="1" />
            </g>
          </svg>
        );

      case 'sausage':
        return (
          <svg viewBox="0 0 100 100" width={size} height={size} className={className}>
            <defs>
              <linearGradient id="bunGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FDE68A" />
                <stop offset="100%" stopColor="#D97706" />
              </linearGradient>
              <linearGradient id="sausageGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#F87171" />
                <stop offset="50%" stopColor="#EF4444" />
                <stop offset="100%" stopColor="#B91C1C" />
              </linearGradient>
            </defs>
            {/* Bun Background (Oval shape with slice in middle) */}
            <rect x="22" y="20" width="56" height="60" rx="28" fill="url(#bunGrad)" stroke="#78350F" strokeWidth="3" />
            
            {/* Red Sausage sitting inside */}
            <rect x="35" y="10" width="30" height="80" rx="15" fill="url(#sausageGrad)" stroke="#7F1D1D" strokeWidth="2.5" />
            
            {/* Ketchup zigzag */}
            <path
              d="M 50 18 Q 38 25, 50 32 T 50 46 T 50 60 T 50 74"
              fill="none"
              stroke="#DC2626"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Mustard zigzag (offset slightly) */}
            <path
              d="M 50 22 Q 62 29, 50 36 T 50 50 T 50 64 T 50 78"
              fill="none"
              stroke="#F59E0B"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Cute Face on the sausage */}
            <circle cx="44" cy="40" r="2.5" fill="#FFFFFF" />
            <circle cx="56" cy="40" r="2.5" fill="#FFFFFF" />
            <circle cx="44" cy="41" r="1.5" fill="#000" />
            <circle cx="56" cy="41" r="1.5" fill="#000" />
            {/* Blush */}
            <circle cx="41" cy="44" r="1.5" fill="#FDA4AF" />
            <circle cx="59" cy="44" r="1.5" fill="#FDA4AF" />
            {/* Mouth */}
            <path d="M 48 45 Q 50 48, 52 45" fill="none" stroke="#000" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        );

      case 'croissant':
        return (
          <svg viewBox="0 0 100 100" width={size} height={size} className={className}>
            <defs>
              <linearGradient id="croissantGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FDE68A" />
                <stop offset="40%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#B45309" />
              </linearGradient>
            </defs>
            {/* Crescent shape representing croissant layers */}
            {/* Back outermost crescent */}
            <path
              d="M 12 58 C 12 25, 88 25, 88 58 C 76 65, 24 65, 12 58 Z"
              fill="url(#croissantGrad)"
              stroke="#78350F"
              strokeWidth="3.5"
            />
            {/* Middle layer */}
            <path
              d="M 22 54 C 22 32, 78 32, 78 54 C 68 59, 32 59, 22 54 Z"
              fill="#F59E0B"
              stroke="#78350F"
              strokeWidth="2"
            />
            {/* Front layer */}
            <path
              d="M 32 50 C 32 38, 68 38, 68 50 C 60 54, 40 54, 32 50 Z"
              fill="#FCD34D"
              stroke="#78350F"
              strokeWidth="2"
            />
            
            {/* Cute Face on the front layer */}
            <circle cx="44" cy="45" r="2.5" fill="#1E293B" />
            <circle cx="56" cy="45" r="2.5" fill="#1E293B" />
            <circle cx="40" cy="48" r="2" fill="#FDA4AF" />
            <circle cx="60" cy="48" r="2" fill="#FDA4AF" />
            <path d="M 48 48 Q 50 51, 52 48" fill="none" stroke="#1E293B" strokeWidth="1.5" strokeLinecap="round" />
            
            {/* Little croissants rolls details */}
            <path d="M 22 42 A 16 16 0 0 1 30 46" fill="none" stroke="#78350F" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M 78 42 A 16 16 0 0 0 70 46" fill="none" stroke="#78350F" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        );

      case 'cream':
        return (
          <svg viewBox="0 0 100 100" width={size} height={size} className={className}>
            <defs>
              <linearGradient id="creamBunGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FFFDF5" />
                <stop offset="60%" stopColor="#FEF08A" />
                <stop offset="100%" stopColor="#CA8A04" />
              </linearGradient>
            </defs>
            {/* Round Bun split with cream oozing out */}
            {/* Bottom Half Bun */}
            <path d="M 15 50 C 15 75, 85 75, 85 50 Z" fill="url(#creamBunGrad)" stroke="#713F12" strokeWidth="3" />
            {/* Thick layer of delicious white cream in the middle */}
            <path
              d="M 10 44 C 10 44, 25 35, 35 44 C 45 52, 55 35, 65 44 C 75 52, 90 44, 90 44 C 90 44, 92 56, 85 56 C 55 56, 45 56, 15 56 C 8 56, 10 44, 10 44 Z"
              fill="#FFFFFF"
              stroke="#D1D5DB"
              strokeWidth="1.5"
            />
            {/* Top Half Bun */}
            <path d="M 15 44 C 15 15, 85 15, 85 44 Z" fill="url(#creamBunGrad)" stroke="#713F12" strokeWidth="3" />

            {/* Cute Cream Drop decoration on top */}
            <path d="M 50 18 C 50 18, 44 26, 50 30 C 56 26, 50 18, 50 18 Z" fill="#FFFFFF" stroke="#E5E7EB" strokeWidth="1" />

            {/* Cute Face on the upper bun */}
            <circle cx="43" cy="34" r="2.5" fill="#1E293B" />
            <circle cx="57" cy="34" r="2.5" fill="#1E293B" />
            <circle cx="39" cy="37" r="2" fill="#FDA4AF" />
            <circle cx="61" cy="37" r="2" fill="#FDA4AF" />
            <path d="M 48 37 Q 50 40, 52 37" fill="none" stroke="#1E293B" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        );

      case 'redbean':
        return (
          <svg viewBox="0 0 100 100" width={size} height={size} className={className}>
            <defs>
              <linearGradient id="redBeanBunGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#F9A8D4" />
                <stop offset="40%" stopColor="#9D174D" />
                <stop offset="100%" stopColor="#4D0721" />
              </linearGradient>
            </defs>
            {/* Round Bun Shape */}
            <circle cx="50" cy="50" r="38" fill="url(#redBeanBunGrad)" stroke="#500724" strokeWidth="3.5" />
            
            {/* Soft inner circle depicting glaze/crevice */}
            <circle cx="50" cy="50" r="26" fill="#FCE7F3" opacity="0.15" />

            {/* Black Sesame Seeds in the center */}
            <g transform="translate(50, 24) scale(0.9)">
              <ellipse cx="-6" cy="0" rx="1.5" ry="3.5" transform="rotate(-30 -6 0)" fill="#111827" />
              <ellipse cx="0" cy="-4" rx="1.5" ry="3.5" transform="rotate(15 0 -4)" fill="#111827" />
              <ellipse cx="6" cy="0" rx="1.5" ry="3.5" transform="rotate(45 6 0)" fill="#111827" />
              <ellipse cx="-3" cy="4" rx="1.5" ry="3.5" transform="rotate(-10 -3 4)" fill="#111827" />
              <ellipse cx="3" cy="4" rx="1.5" ry="3.5" transform="rotate(20 3 4)" fill="#111827" />
            </g>

            {/* Cute Face */}
            <circle cx="38" cy="52" r="3" fill="#FFF" />
            <circle cx="62" cy="52" r="3" fill="#FFF" />
            <circle cx="38" cy="52" r="1.8" fill="#1E293B" />
            <circle cx="62" cy="52" r="1.8" fill="#1E293B" />
            
            {/* Cheek blush */}
            <circle cx="32" cy="57" r="3.5" fill="#F472B6" />
            <circle cx="68" cy="57" r="3.5" fill="#F472B6" />
            
            {/* Happy open mouth */}
            <path d="M 46 56 Q 50 63, 54 56 Z" fill="#9D174D" stroke="#500724" strokeWidth="1.5" />
          </svg>
        );

      case 'soboro':
        return (
          <svg viewBox="0 0 100 100" width={size} height={size} className={className}>
            <defs>
              <linearGradient id="soboroGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFF9E6" />
                <stop offset="50%" stopColor="#D97706" />
                <stop offset="100%" stopColor="#78350F" />
              </linearGradient>
            </defs>
            {/* Crumby Soboro Bun Body with bumpy edges */}
            <path
              d="M 50 12 C 60 12, 65 15, 75 18 C 85 22, 88 32, 88 50 C 88 68, 82 78, 72 82 C 62 86, 38 86, 28 82 C 18 78, 12 68, 12 50 C 12 32, 15 22, 25 18 C 35 15, 40 12, 50 12 Z"
              fill="url(#soboroGrad)"
              stroke="#451A03"
              strokeWidth="3.5"
            />
            {/* Streusel Crumbs (Bumpy circles/patches sprinkled) */}
            <circle cx="30" cy="28" r="4.5" fill="#FCD34D" stroke="#78350F" strokeWidth="1" />
            <circle cx="45" cy="22" r="5" fill="#FEF08A" stroke="#78350F" strokeWidth="1" />
            <circle cx="62" cy="24" r="4" fill="#F59E0B" stroke="#78350F" strokeWidth="1" />
            <circle cx="74" cy="34" r="5.5" fill="#D97706" stroke="#451A03" strokeWidth="1" />
            <circle cx="20" cy="42" r="5.5" fill="#FEF08A" stroke="#78350F" strokeWidth="1" />
            <circle cx="78" cy="56" r="4" fill="#FCD34D" stroke="#78350F" strokeWidth="1" />
            <circle cx="26" cy="64" r="6" fill="#F59E0B" stroke="#78350F" strokeWidth="1" />
            <circle cx="42" cy="76" r="4.5" fill="#FEF08A" stroke="#78350F" strokeWidth="1" />
            <circle cx="60" cy="74" r="5" fill="#D97706" stroke="#451A03" strokeWidth="1" />
            <circle cx="72" cy="68" r="3.5" fill="#FCD34D" stroke="#78350F" strokeWidth="1" />
            
            {/* Cute Face in center */}
            <circle cx="43" cy="46" r="3" fill="#1E293B" />
            <circle cx="57" cy="46" r="3" fill="#1E293B" />
            <circle cx="38" cy="50" r="2.5" fill="#FDA4AF" />
            <circle cx="62" cy="50" r="2.5" fill="#FDA4AF" />
            <path d="M 48 51 Q 50 55, 52 51" fill="none" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
          </svg>
        );

      case 'baguette':
        return (
          <svg viewBox="0 0 100 100" width={size} height={size} className={className}>
            <defs>
              <linearGradient id="baguetteGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#78350F" />
                <stop offset="50%" stopColor="#D97706" />
                <stop offset="100%" stopColor="#FDE68A" />
              </linearGradient>
            </defs>
            {/* Slanted long Baguette body */}
            <path
              d="M 15 80 C 10 75, 10 65, 20 55 L 65 20 C 75 10, 85 10, 90 15 C 95 20, 95 30, 85 40 L 40 75 C 30 85, 20 85, 15 80 Z"
              fill="url(#baguetteGrad)"
              stroke="#451A03"
              strokeWidth="3.5"
            />
            {/* Diagonal bread slashes */}
            <path d="M 36 54 L 46 44 M 50 40 L 60 30 M 64 26 L 74 16" fill="none" stroke="#FEF08A" strokeWidth="4" strokeLinecap="round" />
            <path d="M 36 54 L 46 44 M 50 40 L 60 30 M 64 26 L 74 16" fill="none" stroke="#451A03" strokeWidth="1" strokeLinecap="round" opacity="0.3" />

            {/* Cute Face on the side */}
            <g transform="rotate(-15 50 50)">
              <circle cx="48" cy="56" r="2.5" fill="#1E293B" />
              <circle cx="58" cy="54" r="2.5" fill="#1E293B" />
              <circle cx="45" cy="58" r="1.5" fill="#FDA4AF" />
              <circle cx="61" cy="56" r="1.5" fill="#FDA4AF" />
              <path d="M 52 57 Q 54 59, 55 57" fill="none" stroke="#1E293B" strokeWidth="1.5" strokeLinecap="round" />
            </g>
          </svg>
        );

      case 'white':
        return (
          <svg viewBox="0 0 100 100" width={size} height={size} className={className}>
            <defs>
              <linearGradient id="crustGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#9A3412" />
                <stop offset="100%" stopColor="#7C2D12" />
              </linearGradient>
              <linearGradient id="crumbGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="100%" stopColor="#FEFEEB" />
              </linearGradient>
            </defs>
            {/* Toast Outer Crust */}
            <path
              d="M 20 30 Q 15 20, 32 20 Q 50 24, 68 20 Q 85 20, 80 30 L 80 75 Q 80 85, 70 85 L 30 85 Q 20 85, 20 75 Z"
              fill="url(#crustGrad)"
              stroke="#451A03"
              strokeWidth="3.5"
            />
            {/* Toast Inner Crumb / Soft Part */}
            <path
              d="M 25 33 Q 21 26, 34 26 Q 50 29, 66 26 Q 79 26, 75 33 L 75 72 Q 75 78, 68 78 L 32 78 Q 25 78, 25 72 Z"
              fill="url(#crumbGrad)"
              stroke="#9A3412"
              strokeWidth="1.5"
            />
            
            {/* Soft pat of melting butter */}
            <rect x="42" y="34" width="16" height="16" rx="3" fill="#FDE047" stroke="#CA8A04" strokeWidth="1" transform="rotate(15 50 42)" opacity="0.9" />

            {/* Cute Face */}
            <circle cx="41" cy="52" r="3" fill="#1E293B" />
            <circle cx="59" cy="52" r="3" fill="#1E293B" />
            {/* Blush */}
            <circle cx="35" cy="56" r="2.5" fill="#FDA4AF" />
            <circle cx="65" cy="56" r="2.5" fill="#FDA4AF" />
            {/* Smile */}
            <path d="M 47 57 Q 50 61, 53 57" fill="none" stroke="#1E293B" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
        );

      default:
        return (
          <div className="w-16 h-16 bg-amber-100 rounded-md flex items-center justify-center border border-amber-300">
            <span className="text-amber-800 text-xs font-bold">빵</span>
          </div>
        );
    }
  };

  return (
    <div className="flex items-center justify-center bg-transparent">
      {renderSvg()}
    </div>
  );
};
