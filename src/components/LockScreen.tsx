import React, { useState } from 'react';
import { Lock, Pencil, Check, MessageCircle } from 'lucide-react';
import { CharacterCard, ChatMessage } from '../types';
import { PhoneStatusBar } from './PhoneStatusBar';
import { AvatarImg } from './AvatarImg';

interface LockScreenProps {
  timeText: string;
  dateText: string;
  wallpaper: string;
  quote: string;
  activeCharacter: CharacterCard;
  latestMessage?: ChatMessage;
  showPreview: boolean;
  onUnlock: (openChatDirectly?: boolean) => void;
  onUpdateQuote: (newQuote: string) => void;
}

function isLightLockWallpaper(wallpaper: string): boolean {
  if (!wallpaper || wallpaper === 'monochrome_ribbed_dark') return false;
  const lower = wallpaper.toLowerCase();
  return (
    lower.includes('#fff') ||
    lower.includes('#f8f9fb') ||
    lower.includes('#f4f5f7') ||
    lower.includes('#f5f') ||
    lower.includes('#faf') ||
    lower.includes('255, 255, 255')
  );
}

function getWallpaperStyle(wallpaper: string): React.CSSProperties {
  if (!wallpaper || wallpaper === 'monochrome_ribbed_dark') {
    return {
      backgroundColor: '#000000',
      backgroundImage: [
        'repeating-linear-gradient(90deg, rgba(255,255,255,0.065) 0px, rgba(255,255,255,0.065) 2px, rgba(0,0,0,0.58) 3.6px, rgba(72,72,78,0.14) 5.4px, rgba(0,0,0,0.42) 7px)',
        'radial-gradient(ellipse 68% 52% at 24% 25%, rgba(160,160,170,0.22) 0%, rgba(72,72,78,0.12) 46%, transparent 74%)',
        'radial-gradient(ellipse 56% 42% at 80% 34%, rgba(180,180,190,0.18) 0%, rgba(64,64,70,0.1) 50%, transparent 76%)',
        'radial-gradient(ellipse 84% 50% at 50% 78%, rgba(90,90,98,0.14) 0%, rgba(10,10,12,0.92) 66%, #000000 100%)',
      ].join(', '),
    };
  }
  if (wallpaper.includes('gradient')) {
    return { background: wallpaper };
  }
  return {
    backgroundImage: `url(${wallpaper})`,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
  };
}

export const LockScreen: React.FC<LockScreenProps> = ({
  timeText,
  dateText,
  wallpaper,
  quote,
  activeCharacter,
  latestMessage,
  showPreview,
  onUnlock,
  onUpdateQuote,
}) => {
  const [editingQuote, setEditingQuote] = useState(false);
  const [draftQuote, setDraftQuote] = useState(quote);
  const isLightBg = isLightLockWallpaper(wallpaper);

  const handleSaveQuote = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onUpdateQuote(draftQuote.trim() || activeCharacter.lockQuote || '今天也要好好聊天。');
    setEditingQuote(false);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="轻触进入桌面"
      onClick={() => {
        if (!editingQuote) onUnlock(false);
      }}
      onKeyDown={(e) => {
        if (!editingQuote && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onUnlock(false);
        }
      }}
      style={getWallpaperStyle(wallpaper)}
      className={`relative flex-1 flex flex-col justify-between select-none cursor-pointer overflow-hidden ${
        isLightBg ? 'text-[#6E737D]' : 'text-white'
      }`}
    >
      {/* Subtle scrim only for dark wallpapers */}
      {!isLightBg && (
        <div
          className="absolute inset-0 bg-gradient-to-b from-slate-950/60 via-slate-950/25 to-slate-950/75 pointer-events-none"
          aria-hidden="true"
        />
      )}

      <PhoneStatusBar
        timeText={timeText}
        tone={isLightBg ? 'dark' : 'light'}
        rightLabel="已锁定"
      />

      {/* Center-top: Big Time, Date, and One Short Quote */}
      <div className="relative z-10 flex-1 flex flex-col items-center pt-10 px-6 text-center">
        <Lock
          className={`w-4 h-4 mb-4 ${isLightBg ? 'text-[#AEB3BC]' : 'text-white/75'}`}
          aria-hidden="true"
        />
        <div
          className={`text-[68px] leading-none font-bold tracking-tight tabular-nums ${
            isLightBg ? 'text-[#6E737D]' : 'drop-shadow-sm text-white'
          }`}
        >
          {timeText}
        </div>
        <div
          className={`mt-2.5 text-[15px] font-medium tracking-wide ${
            isLightBg ? 'text-[#969BA5]' : 'text-white/90'
          }`}
        >
          {dateText}
        </div>

        {/* Short Lock Screen Quote */}
        <div
          className="mt-7 w-full max-w-[296px]"
          onClick={(e) => e.stopPropagation()}
        >
          {editingQuote ? (
            <form
              onSubmit={handleSaveQuote}
              className={`rounded-2xl p-2.5 flex items-center gap-2 border ${
                isLightBg
                  ? 'bg-[#F7F8FA] border-[#ECEEF2]'
                  : 'bg-black/45 backdrop-blur-md border-white/20'
              }`}
            >
              <input
                type="text"
                value={draftQuote}
                onChange={(e) => setDraftQuote(e.target.value)}
                maxLength={60}
                autoFocus
                placeholder="写一句锁屏短话…"
                className={`flex-1 bg-transparent text-sm focus:outline-none px-1.5 ${
                  isLightBg
                    ? 'text-[#6E737D] placeholder:text-[#B4B9C2]'
                    : 'text-white placeholder:text-white/50'
                }`}
              />
              <button
                type="submit"
                aria-label="保存锁屏短话"
                className={`min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center transition-colors ${
                  isLightBg
                    ? 'bg-[#464952] text-white hover:bg-[#383B43]'
                    : 'bg-white text-stone-900 hover:bg-stone-100'
                }`}
              >
                <Check className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <div
              className={`group relative inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-[13.5px] leading-relaxed border ${
                isLightBg
                  ? 'bg-[#F8F9FB] border-[#ECEEF2] text-[#7A7F89]'
                  : 'bg-black/30 backdrop-blur-md border-white/15 text-white/95'
              }`}
            >
              <span>{quote || activeCharacter.lockQuote}</span>
              <button
                type="button"
                aria-label="编辑锁屏短话"
                onClick={(e) => {
                  e.stopPropagation();
                  setDraftQuote(quote || activeCharacter.lockQuote);
                  setEditingQuote(true);
                }}
                className={`p-1 transition-colors shrink-0 ${
                  isLightBg
                    ? 'text-[#AEB3BC] hover:text-[#6E737D]'
                    : 'text-white/60 hover:text-white'
                }`}
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Optional latest message notification preview */}
        {showPreview && latestMessage && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onUnlock(true);
            }}
            className={`mt-auto mb-6 w-full text-left rounded-2xl p-3.5 flex items-center gap-3 transition-colors border ${
              isLightBg
                ? 'bg-white hover:bg-[#F8F9FB] border-[#ECEEF2] shadow-[0_6px_20px_rgba(15,23,42,0.04)]'
                : 'bg-white/15 hover:bg-white/20 backdrop-blur-md border-white/20'
            }`}
          >
            <AvatarImg
              src={activeCharacter.avatar}
              name={activeCharacter.name}
              sizeClass="w-10 h-10"
              roundedClass="rounded-xl"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-xs font-semibold truncate ${
                    isLightBg ? 'text-[#6E737D]' : 'text-white'
                  }`}
                >
                  {activeCharacter.nickname || activeCharacter.name}
                </span>
                <span
                  className={`text-[11px] flex items-center gap-1 shrink-0 ${
                    isLightBg ? 'text-[#A0A5AF]' : 'text-white/70'
                  }`}
                >
                  <MessageCircle className="w-3 h-3" />
                  微信
                </span>
              </div>
              <p
                className={`text-xs truncate mt-0.5 ${
                  isLightBg ? 'text-[#8C919B]' : 'text-white/85'
                }`}
              >
                {latestMessage.text}
              </p>
            </div>
          </button>
        )}
      </div>

      {/* Bottom Unlock Hint */}
      <div className="relative z-10 pb-7 pt-2 flex flex-col items-center gap-2.5">
        <span
          className={`text-xs font-medium tracking-wide ${
            isLightBg ? 'text-[#AEB3BC]' : 'text-white/85'
          }`}
        >
          轻触屏幕进入桌面
        </span>
        <div
          className={`w-28 h-1 rounded-full ${isLightBg ? 'bg-[#DDE1E8]' : 'bg-white/55'}`}
          aria-hidden="true"
        />
      </div>
    </div>
  );
};
