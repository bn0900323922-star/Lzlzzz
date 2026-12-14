import React, { useEffect, useState } from 'react';
import { playReceiptPrinterSound } from '../utils/sound';

interface TakeoutReceiptPrinterModalProps {
  orderId: string;
  shopName: string;
  totalAmount: number;
  itemSummary?: string;
  children: React.ReactNode;
}

/**
 * Thermal receipt printer animation played once when a delivered takeout order arrives,
 * feeding out the paper slip with synthesized printer audio before revealing the real e-receipt.
 */
export const TakeoutReceiptPrinterModal: React.FC<TakeoutReceiptPrinterModalProps> = ({
  orderId,
  shopName,
  totalAmount,
  itemSummary,
  children,
}) => {
  const [stage, setStage] = useState<'printing' | 'ready'>('printing');

  useEffect(() => {
    setStage('printing');
    playReceiptPrinterSound();
    const timer = window.setTimeout(() => {
      setStage('ready');
    }, 1920);
    return () => window.clearTimeout(timer);
  }, [orderId]);

  if (stage === 'ready') {
    return <div className="w-full animate-bubble-pop">{children}</div>;
  }

  return (
    <div className="w-full max-w-[308px] mx-auto flex flex-col items-center select-none pt-1">
      {/* Matte dark countertop thermal receipt printer housing */}
      <div className="relative z-20 w-full rounded-[20px] bg-gradient-to-b from-[#34363B] via-[#232529] to-[#17181C] px-4 pt-3.5 pb-4 shadow-[0_18px_36px_rgba(0,0,0,0.48),inset_0_1px_1px_rgba(255,255,255,0.18)] border border-zinc-700/80">
        {/* Top lid seam & brand row */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399] animate-pulse" />
            <span className="w-1.5 h-1.5 rounded-full bg-amber-300/75" />
            <span className="text-[9.5px] font-bold tracking-[0.18em] text-zinc-300 uppercase ml-1">
              RECEIPT PRINTER
            </span>
          </div>
          <span className="text-[9px] font-semibold text-emerald-300/95 tracking-wide">
            列印中…
          </span>
        </div>

        {/* Recessed paper roll cover highlight */}
        <div className="h-6 rounded-xl bg-gradient-to-b from-zinc-700/40 to-zinc-900/70 border border-white/5 mb-3 flex items-center justify-end px-2.5">
          <span className="text-[8px] font-mono text-zinc-400 tracking-wider">FEED</span>
        </div>

        {/* Dark thermal output slot + jagged tear bar */}
        <div className="relative h-3.5 rounded-full bg-[#09090B] border-y border-zinc-600/45 shadow-inner overflow-hidden">
          <div
            aria-hidden="true"
            className="absolute inset-x-2 bottom-0 h-[3px] opacity-65"
            style={{
              backgroundImage:
                'repeating-linear-gradient(135deg, #a1a1aa 0 3px, transparent 3px 6px)',
            }}
          />
        </div>
      </div>

      {/* Masked paper chute underneath printer slot */}
      <div className="relative z-10 -mt-2 w-[84%] overflow-hidden rounded-b-xl pb-2">
        <div className="receipt-paper-feed-anim bg-[#FFFDF8] border-x border-b border-zinc-300 shadow-[0_12px_26px_rgba(0,0,0,0.24)] px-4 pt-4 pb-5 text-zinc-800 font-mono">
          <div className="text-center border-b border-dashed border-zinc-300 pb-2.5">
            <p className="text-[9px] tracking-[0.2em] text-zinc-400">DELIVERY RECEIPT</p>
            <p className="text-[13px] font-sans font-extrabold text-zinc-900 mt-0.5 truncate">
              {shopName}
            </p>
          </div>
          <div className="py-2.5 space-y-1.5 text-[10.5px] border-b border-dashed border-zinc-300">
            <div className="flex justify-between text-zinc-500">
              <span>状态</span>
              <span className="font-sans font-semibold text-zinc-800">已送达待签收</span>
            </div>
            {itemSummary && (
              <div className="text-[10px] font-sans text-zinc-600 truncate">{itemSummary}</div>
            )}
            <div className="flex justify-between font-bold text-zinc-900 pt-1">
              <span>合计</span>
              <span className="tabular-nums">¥{totalAmount.toFixed(2)}</span>
            </div>
          </div>
          {/* Minimal faux barcode lines emerging */}
          <div className="mt-3 flex items-center justify-center gap-[2px] h-7 opacity-80">
            {[2, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 2, 3, 1, 2, 1].map((w, idx) => (
              <span
                key={idx}
                className="h-full bg-zinc-900 inline-block"
                style={{ width: `${w}px` }}
              />
            ))}
          </div>
          <div className="mt-2 text-center text-[9px] text-zinc-400">
            #{orderId.slice(-6).toUpperCase()}
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setStage('ready')}
        className="mt-2 text-[11px] text-white/75 hover:text-white transition-colors"
      >
        直接查看收据
      </button>
    </div>
  );
};
