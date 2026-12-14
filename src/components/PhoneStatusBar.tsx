import React from 'react';
import { Wifi, BatteryMedium } from 'lucide-react';

interface PhoneStatusBarProps {
  timeText: string;
  tone?: 'light' | 'dark';
  rightLabel?: string;
  hideTime?: boolean;
}

export const PhoneStatusBar: React.FC<PhoneStatusBarProps> = ({
  timeText,
  tone = 'dark',
  rightLabel,
  hideTime = false,
}) => {
  const isLight = tone === 'light';
  return (
    <div
      className={`h-8 px-5 flex items-center justify-between text-xs font-semibold select-none shrink-0 z-20 ${
        isLight ? 'text-white/95' : 'text-[#7B808A]'
      }`}
    >
      {hideTime ? (
        <span aria-hidden="true" />
      ) : (
        <span className="tabular-nums tracking-tight">{timeText}</span>
      )}
      <div className="flex items-center gap-2">
        {rightLabel && (
          <span className={`text-[11px] font-normal ${isLight ? 'text-white/80' : 'text-[#9FA4AE]'}`}>
            {rightLabel}
          </span>
        )}
        <Wifi className="w-3.5 h-3.5" aria-hidden="true" />
        <BatteryMedium className="w-4 h-4" aria-hidden="true" />
      </div>
    </div>
  );
};
