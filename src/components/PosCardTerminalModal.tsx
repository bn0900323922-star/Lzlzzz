import React, { useEffect, useState } from 'react';
import { Check, Wifi } from 'lucide-react';

interface PosCardTerminalStageProps {
  amount: number;
  phase?: 'tapping' | 'success';
  cardLabel?: string;
  variant?: 'blue' | 'white' | 'gray';
}

/**
 * Contactless EMV card (royal blue by default for POS swipe, or silver-gray for wallet secondary cards).
 */
export const WhitePuppyContactlessCard: React.FC<{
  className?: string;
  showPuppy?: boolean;
  variant?: 'blue' | 'white' | 'gray';
}> = ({ className = '', variant = 'blue' }) => {
  const isBlue = variant === 'blue';
  return (
    <div
      className={`relative rounded-[9px] overflow-hidden flex items-center justify-center ${
        isBlue
          ? 'border border-sky-400/50 bg-[#1D4ED8] shadow-lg'
          : 'border border-zinc-200 bg-[#F3F4F6] shadow-xs'
      } ${className}`}
    >
      <svg viewBox="0 0 180 112" className="w-full h-full" aria-hidden="true">
        <defs>
          <linearGradient id="flatCardChipGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFF5B8" />
            <stop offset="45%" stopColor="#ECCB5A" />
            <stop offset="100%" stopColor="#BA8B22" />
          </linearGradient>
          <linearGradient id="blueSwipeCardGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="48%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#1E3A8A" />
          </linearGradient>
        </defs>
        <rect
          x="0"
          y="0"
          width="180"
          height="112"
          fill={isBlue ? 'url(#blueSwipeCardGrad)' : '#F3F4F6'}
        />
        {isBlue && (
          <path
            d="M0 72 Q78 38 180 66 L180 112 L0 112 Z"
            fill="#1D4ED8"
            opacity="0.38"
          />
        )}
        <rect
          x="0"
          y="14"
          width="180"
          height="8"
          fill={isBlue ? '#0F172A' : '#E5E7EB'}
          opacity={isBlue ? '0.45' : '0.7'}
        />
        <g>
          <rect
            x="22"
            y="42"
            width="28"
            height="20"
            rx="4"
            fill="url(#flatCardChipGrad)"
            stroke="#C79928"
            strokeWidth="0.9"
          />
          <path
            d="M31.5 42.5v19M41 42.5v19M22.5 49h9M41 49h9M22.5 55.5h9M41 55.5h9"
            stroke="#855D12"
            strokeOpacity="0.45"
            strokeWidth="0.85"
          />
        </g>
        <path
          d="M146 61a6.5 6.5 0 0 0 0-10M151 64a10.5 10.5 0 0 0 0-16M156 67a14.5 14.5 0 0 0 0-22"
          fill="none"
          stroke={isBlue ? '#FFFFFF' : '#9CA3AF'}
          strokeOpacity={isBlue ? '0.92' : '1'}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
};

const KEYPAD_ROWS: Array<Array<{ main: string; sub?: string }>> = [
  [
    { main: '1', sub: '' },
    { main: '2', sub: 'ABC' },
    { main: '3', sub: 'DEF' },
  ],
  [
    { main: '4', sub: 'GHI' },
    { main: '5', sub: 'JKL' },
    { main: '6', sub: 'MNO' },
  ],
  [
    { main: '7', sub: 'PRS' },
    { main: '8', sub: 'TUV' },
    { main: '9', sub: 'WXY' },
  ],
  [
    { main: '·', sub: '' },
    { main: '0', sub: '' },
    { main: '⌫', sub: '' },
  ],
];

/**
 * Redesigned matte obsidian & brushed-titanium Smart NFC POS terminal.
 * - Contactless tap animation completes in 3s
 * - Terminal + card slide away cleanly (~960ms) before revealing success check
 */
export const PosCardTerminalStage: React.FC<PosCardTerminalStageProps> = ({
  amount,
  phase = 'tapping',
  cardLabel,
  variant = 'blue',
}) => {
  const isSuccess = phase === 'success';
  const [exitFinished, setExitFinished] = useState(false);

  useEffect(() => {
    if (!isSuccess) {
      setExitFinished(false);
      return;
    }
    setExitFinished(false);
    const tid = window.setTimeout(() => {
      setExitFinished(true);
    }, 960);
    return () => window.clearTimeout(tid);
  }, [isSuccess]);

  return (
    <div className="relative w-full h-[288px] rounded-2xl bg-gradient-to-b from-zinc-100 via-zinc-50 to-zinc-100 border border-zinc-200/90 overflow-hidden flex items-center justify-center select-none">
      {/* Strictly revealed ONLY after the terminal + card slide-out finishes */}
      {isSuccess && exitFinished && (
        <div className="flex flex-col items-center gap-2 animate-bubble-pop">
          <div className="w-13 h-13 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center shadow-sm">
            <Check className="w-6 h-6 stroke-[2.8]" />
          </div>
          <div className="text-[14px] font-extrabold text-zinc-900 tracking-tight">
            扣款成功
          </div>
          <div className="text-xs font-extrabold text-zinc-500 tabular-nums">
            ¥{amount.toFixed(2)}
          </div>
        </div>
      )}

      {/* Sleek Obsidian-Titanium Smart NFC POS Terminal + Card */}
      {!exitFinished && (
        <div
          className={`relative flex items-center justify-center ${
            isSuccess ? 'pos-stage-exit-down' : ''
          }`}
        >
          <div className="relative w-[152px] pt-2">
            {/* Top NFC Reader Arc Hood */}
            <div className="mx-auto w-[74px] h-[15px] rounded-t-xl bg-zinc-800 border border-b-0 border-zinc-700 flex items-center justify-center gap-1 -mb-[2px] relative z-10 shadow-xs">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isSuccess ? 'bg-emerald-400' : 'bg-sky-400 animate-pulse'
                }`}
              />
              <span className="text-[6px] font-bold tracking-[0.14em] text-zinc-300 uppercase">
                TAP · NFC
              </span>
            </div>

            {/* Brushed Titanium Outer Chassis */}
            <div className="relative rounded-[20px] bg-gradient-to-b from-zinc-700 via-zinc-800 to-zinc-950 p-[2.5px] shadow-[0_18px_36px_-10px_rgba(9,9,11,0.45)]">
              {/* Matte Obsidian Body */}
              <div className="rounded-[18px] bg-gradient-to-b from-zinc-900 to-zinc-950 px-2.5 pt-2.5 pb-3 flex flex-col gap-2.5 border border-white/10">
                {/* OLED Glass Display */}
                <div className="relative w-full rounded-[11px] bg-[#0B0F17] border border-zinc-700/80 px-2 pt-1.5 pb-2 flex flex-col gap-1.5 shadow-inner overflow-hidden">
                  {/* Subtle top screen reflection */}
                  <div className="absolute inset-x-0 top-0 h-5 bg-gradient-to-b from-white/[0.06] to-transparent pointer-events-none" />

                  <div className="flex items-center justify-between border-b border-zinc-800/90 pb-1">
                    <div className="flex items-center gap-1">
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          isSuccess ? 'bg-emerald-400' : 'bg-sky-400 animate-pulse'
                        }`}
                      />
                      <span className="text-[6px] font-bold tracking-wider text-zinc-300">
                        {isSuccess ? 'APPROVED' : 'CONTACTLESS'}
                      </span>
                    </div>
                    <Wifi className="w-2.5 h-2.5 text-sky-400/80 rotate-90" />
                  </div>

                  {/* NFC Zone + Live Amount */}
                  <div className="relative h-[68px] flex flex-col items-center justify-center gap-1">
                    {!isSuccess && (
                      <span className="absolute w-[64px] h-[64px] rounded-full border border-sky-400/35 animate-ping pointer-events-none" />
                    )}
                    <div
                      className={`w-[72px] h-[34px] rounded-full border flex items-center justify-center gap-1.5 relative ${
                        isSuccess
                          ? 'border-emerald-400/50 bg-emerald-500/10'
                          : 'border-sky-400/45 bg-sky-500/10'
                      }`}
                    >
                      <svg
                        viewBox="0 0 28 24"
                        className={`w-4 h-4 ${isSuccess ? 'text-emerald-400' : 'text-sky-400'}`}
                        fill="none"
                      >
                        <path
                          d="M5 15a4 4 0 0 0 0-6M9 17a7 7 0 0 0 0-10M13 19a10 10 0 0 0 0-14"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                      </svg>
                      <span
                        className={`text-[7.5px] font-bold tracking-wide ${
                          isSuccess ? 'text-emerald-300' : 'text-sky-200'
                        }`}
                      >
                        {isSuccess ? '已扣款' : '感应区'}
                      </span>
                    </div>
                    <div className="text-[11px] font-extrabold text-white tabular-nums tracking-tight leading-none mt-0.5">
                      ¥{amount.toFixed(2)}
                    </div>
                    {cardLabel && (
                      <div className="text-[5.5px] font-medium text-zinc-400 truncate max-w-[116px] leading-none">
                        {cardLabel}
                      </div>
                    )}
                  </div>
                </div>

                {/* Minimal Tactile Metallic Keypad */}
                <div className="px-0.5 space-y-[4px]">
                  {KEYPAD_ROWS.map((row, rowIdx) => (
                    <div key={rowIdx} className="grid grid-cols-3 gap-[4px]">
                      {row.map((btn) => (
                        <div
                          key={btn.main}
                          className="h-[15px] rounded-[4px] bg-zinc-800/95 border border-zinc-700/80 border-b-[1.5px] border-b-black/70 px-0.5 flex items-center justify-center gap-0.5 text-zinc-200"
                        >
                          <span className="text-[7.5px] font-extrabold leading-none">
                            {btn.main}
                          </span>
                          {btn.sub && (
                            <span className="text-[3.8px] font-semibold leading-none text-zinc-400">
                              {btn.sub}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  ))}

                  <div className="grid grid-cols-3 gap-[4px] pt-1">
                    <div className="h-[16px] rounded-[4px] bg-rose-500/20 border border-rose-400/35 flex items-center justify-center text-[6px] font-bold text-rose-300">
                      取消
                    </div>
                    <div className="h-[16px] rounded-[4px] bg-amber-500/20 border border-amber-400/35 flex items-center justify-center text-[6px] font-bold text-amber-300">
                      更正
                    </div>
                    <div className="h-[16px] rounded-[4px] bg-emerald-500/25 border border-emerald-400/45 flex items-center justify-center text-[6px] font-bold text-emerald-300">
                      确认
                    </div>
                  </div>
                </div>

                {/* Illuminated Card Insert / Dock Bar */}
                <div className="mx-3 mt-0.5 h-[4px] rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center overflow-hidden">
                  <div
                    className={`w-10 h-full rounded-full ${
                      isSuccess ? 'bg-emerald-400/80' : 'bg-sky-400/65 animate-pulse'
                    }`}
                  />
                </div>
              </div>
            </div>

            {/* Contactless Card Tapping onto OLED Reader */}
            <div
              className={`absolute left-1/2 -translate-x-1/2 top-[34px] z-20 pointer-events-none will-change-transform ${
                isSuccess ? 'pos-card-tapped' : 'pos-card-tap-anim'
              }`}
            >
              <WhitePuppyContactlessCard variant={variant} className="w-[98px] h-[60px]" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
