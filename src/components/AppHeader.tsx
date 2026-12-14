import React from 'react';
import { ChevronLeft } from 'lucide-react';
import { PhoneStatusBar } from './PhoneStatusBar';

interface AppHeaderProps {
  timeText: string;
  title: string;
  onBack: () => void;
  backLabel?: string;
  rightSlot?: React.ReactNode;
  bgClass?: string;
  tone?: 'light' | 'dark';
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  timeText,
  title,
  onBack,
  backLabel = '桌面',
  rightSlot,
  bgClass,
  tone = 'dark',
}) => {
  const isLightText = tone === 'light';
  const headerBg = bgClass
    ? isLightText
      ? bgClass
      : bgClass
          .replace(/bg-black|bg-zinc-950|bg-zinc-900|bg-\[#0A0F24\]/g, 'bg-white')
          .replace(/border-zinc-800|border-zinc-900/g, 'border-zinc-200')
    : isLightText
    ? 'bg-zinc-950 border-zinc-800'
    : 'bg-white border-zinc-200';

  return (
    <div className={`${headerBg} border-b shrink-0 z-20`}>
      <PhoneStatusBar timeText={timeText} tone={isLightText ? 'light' : 'dark'} />
      <div className="h-[50px] px-2 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label={`返回${backLabel}`}
          className={`min-w-[44px] min-h-[44px] px-2 flex items-center gap-0.5 text-sm font-bold rounded-xl transition-colors shrink-0 ${
            isLightText
              ? 'text-zinc-200 hover:text-white hover:bg-zinc-900'
              : 'text-zinc-700 hover:text-zinc-950 hover:bg-zinc-100'
          }`}
        >
          <ChevronLeft className="w-5 h-5" />
          <span>{backLabel}</span>
        </button>
        <h1
          className={`text-[15.5px] font-extrabold tracking-tight truncate text-center ${
            isLightText ? 'text-white' : 'text-zinc-900'
          }`}
        >
          {title}
        </h1>
        <div className="min-w-[44px] flex items-center justify-end shrink-0">
          {rightSlot}
        </div>
      </div>
    </div>
  );
};
