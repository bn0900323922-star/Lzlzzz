import React from 'react';

export interface WeChatMiniEmoji {
  code: string;
  label: string;
  mood:
    | 'smile'
    | 'smirk'
    | 'shy'
    | 'cry'
    | 'pout'
    | 'daze'
    | 'facepalm'
    | 'hug'
    | 'bonk'
    | 'angry'
    | 'hmph'
    | 'like'
    | 'heart'
    | 'melon'
    | 'sigh'
    | 'joycry';
}

export const WECHAT_MINI_EMOJIS: WeChatMiniEmoji[] = [
  { code: '[微笑]', label: '微笑', mood: 'smile' },
  { code: '[偷笑]', label: '偷笑', mood: 'smirk' },
  { code: '[害羞]', label: '害羞', mood: 'shy' },
  { code: '[委屈]', label: '委屈', mood: 'cry' },
  { code: '[撇嘴]', label: '撇嘴', mood: 'pout' },
  { code: '[发呆]', label: '发呆', mood: 'daze' },
  { code: '[捂脸]', label: '捂脸', mood: 'facepalm' },
  { code: '[拥抱]', label: '拥抱', mood: 'hug' },
  { code: '[敲打]', label: '敲打', mood: 'bonk' },
  { code: '[发怒]', label: '发怒', mood: 'angry' },
  { code: '[傲娇]', label: '傲娇', mood: 'hmph' },
  { code: '[点赞]', label: '点赞', mood: 'like' },
  { code: '[比心]', label: '比心', mood: 'heart' },
  { code: '[吃瓜]', label: '吃瓜', mood: 'melon' },
  { code: '[叹气]', label: '叹气', mood: 'sigh' },
  { code: '[破涕为笑]', label: '破涕为笑', mood: 'joycry' },
];

export const WeChatEmojiIcon: React.FC<{ mood: WeChatMiniEmoji['mood']; size?: number }> = ({
  mood,
  size = 20,
}) => {
  const faceFill = mood === 'angry' ? '#FDE2E1' : '#FBE395';
  const stroke = '#473D34';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className="inline-block align-text-bottom shrink-0"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10.2" fill={faceFill} stroke="#D5B863" strokeWidth="1" />
      {mood === 'shy' && (
        <>
          <ellipse cx="7.2" cy="13.8" rx="2" ry="1.1" fill="#F29B9B" opacity="0.7" />
          <ellipse cx="16.8" cy="13.8" rx="2" ry="1.1" fill="#F29B9B" opacity="0.7" />
        </>
      )}
      {mood === 'smile' && (
        <>
          <circle cx="8.5" cy="10" r="1.2" fill={stroke} />
          <circle cx="15.5" cy="10" r="1.2" fill={stroke} />
          <path d="M 8 14.2 Q 12 17.5 16 14.2" fill="none" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}
      {mood === 'smirk' && (
        <>
          <path d="M 7 10.5 Q 8.5 8.8 10 10.5" fill="none" stroke={stroke} strokeWidth="1.3" strokeLinecap="round" />
          <path d="M 14 10.5 Q 15.5 8.8 17 10.5" fill="none" stroke={stroke} strokeWidth="1.3" strokeLinecap="round" />
          <path d="M 9 14.5 Q 13 17 16.5 13.8" fill="none" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}
      {mood === 'shy' && (
        <>
          <path d="M 7.2 10.5 Q 8.6 9.2 10 10.5" fill="none" stroke={stroke} strokeWidth="1.3" strokeLinecap="round" />
          <path d="M 14 10.5 Q 15.4 9.2 16.8 10.5" fill="none" stroke={stroke} strokeWidth="1.3" strokeLinecap="round" />
          <path d="M 9.8 15 Q 12 16.6 14.2 15" fill="none" stroke={stroke} strokeWidth="1.3" strokeLinecap="round" />
        </>
      )}
      {mood === 'cry' && (
        <>
          <circle cx="8.5" cy="10.2" r="1.2" fill={stroke} />
          <circle cx="15.5" cy="10.2" r="1.2" fill={stroke} />
          <path d="M 8.2 11.8 L 8.2 14.5" stroke="#60A5FA" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M 8.5 16.2 Q 12 13.6 15.5 16.2" fill="none" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}
      {mood === 'pout' && (
        <>
          <line x1="7.2" y1="9.2" x2="10.2" y2="10.4" stroke={stroke} strokeWidth="1.3" strokeLinecap="round" />
          <line x1="16.8" y1="9.2" x2="13.8" y2="10.4" stroke={stroke} strokeWidth="1.3" strokeLinecap="round" />
          <circle cx="8.6" cy="11.2" r="1.1" fill={stroke} />
          <circle cx="15.4" cy="11.2" r="1.1" fill={stroke} />
          <path d="M 9.5 15.8 Q 12 14.2 14.5 15.8" fill="none" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}
      {mood === 'daze' && (
        <>
          <circle cx="8.5" cy="10.5" r="1.7" fill="#fff" stroke={stroke} strokeWidth="1.1" />
          <circle cx="8.5" cy="10.5" r="0.7" fill={stroke} />
          <circle cx="15.5" cy="10.5" r="1.7" fill="#fff" stroke={stroke} strokeWidth="1.1" />
          <circle cx="15.5" cy="10.5" r="0.7" fill={stroke} />
          <ellipse cx="12" cy="15.8" rx="1.6" ry="1.8" fill={stroke} />
        </>
      )}
      {mood === 'facepalm' && (
        <>
          <circle cx="8.5" cy="10.2" r="1.1" fill={stroke} />
          <path d="M 13.5 9.5 Q 15.5 11.5 17 9.5" fill="none" stroke={stroke} strokeWidth="1.3" />
          <path d="M 6.5 16 Q 9 11.5 12.2 13.5 L 11.2 17.5 Z" fill="#F6CA7B" stroke={stroke} strokeWidth="1.1" />
          <path d="M 13 15.6 Q 15 16.8 16.5 15" fill="none" stroke={stroke} strokeWidth="1.3" strokeLinecap="round" />
        </>
      )}
      {mood === 'hug' && (
        <>
          <path d="M 7.4 10 Q 8.8 8.5 10.2 10" fill="none" stroke={stroke} strokeWidth="1.3" strokeLinecap="round" />
          <path d="M 13.8 10 Q 15.2 8.5 16.6 10" fill="none" stroke={stroke} strokeWidth="1.3" strokeLinecap="round" />
          <path d="M 9 13.6 Q 12 16.4 15 13.6" fill="none" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
          <path d="M 4.5 14 Q 6.8 12.5 7.5 16.5" fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M 19.5 14 Q 17.2 12.5 16.5 16.5" fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
      {mood === 'bonk' && (
        <>
          <line x1="7" y1="9.5" x2="10" y2="11" stroke={stroke} strokeWidth="1.3" strokeLinecap="round" />
          <line x1="17" y1="9.5" x2="14" y2="11" stroke={stroke} strokeWidth="1.3" strokeLinecap="round" />
          <circle cx="8.5" cy="11.5" r="1.1" fill={stroke} />
          <circle cx="15.5" cy="11.5" r="1.1" fill={stroke} />
          <rect x="13" y="4" width="6" height="3.2" rx="1" transform="rotate(-25 13 4)" fill="#78716C" />
          <path d="M 9.2 16 Q 12 14.5 14.8 16" fill="none" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}
      {mood === 'angry' && (
        <>
          <line x1="6.8" y1="8.8" x2="10.4" y2="10.6" stroke="#9F1239" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="17.2" y1="8.8" x2="13.6" y2="10.6" stroke="#9F1239" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="8.8" cy="11.6" r="1.2" fill={stroke} />
          <circle cx="15.2" cy="11.6" r="1.2" fill={stroke} />
          <path d="M 8.5 16.2 Q 12 13.8 15.5 16.2" fill="none" stroke="#9F1239" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )}
      {mood === 'hmph' && (
        <>
          <path d="M 7.2 10.6 L 10.2 10.6" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
          <path d="M 13.8 10.6 L 16.8 10.6" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
          <path d="M 9.5 15 Q 13 15.6 15.8 14.2" fill="none" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}
      {mood === 'like' && (
        <path d="M 8 15 L 8 10.5 L 11.2 10.5 L 12 6.8 Q 13.6 6.8 13.4 9.8 L 16.2 9.8 Q 17 9.8 16.6 12.2 L 15.8 15.5 Q 15.5 16.5 14 16.5 L 8 16.5 Z" fill="#FFFFFF" stroke={stroke} strokeWidth="1.2" />
      )}
      {mood === 'heart' && (
        <path d="M 12 17.5 C 8 14.5 6.2 12.2 6.2 9.8 C 6.2 8 7.6 6.8 9.2 6.8 C 10.5 6.8 11.5 7.6 12 8.6 C 12.5 7.6 13.5 6.8 14.8 6.8 C 16.4 6.8 17.8 8 17.8 9.8 C 17.8 12.2 16 14.5 12 17.5 Z" fill="#E11D48" />
      )}
      {mood === 'melon' && (
        <>
          <circle cx="8.5" cy="9.4" r="1.1" fill={stroke} />
          <circle cx="15.5" cy="9.4" r="1.1" fill={stroke} />
          <path d="M 7 14 Q 12 19 17 14 Z" fill="#EF4444" stroke="#15803D" strokeWidth="1.6" />
        </>
      )}
      {mood === 'sigh' && (
        <>
          <path d="M 7.2 10.6 Q 8.6 11.6 10 10.6" fill="none" stroke={stroke} strokeWidth="1.3" strokeLinecap="round" />
          <path d="M 14 10.6 Q 15.4 11.6 16.8 10.6" fill="none" stroke={stroke} strokeWidth="1.3" strokeLinecap="round" />
          <line x1="9.5" y1="15.2" x2="14.5" y2="15.2" stroke={stroke} strokeWidth="1.3" strokeLinecap="round" />
        </>
      )}
      {mood === 'joycry' && (
        <>
          <path d="M 7 10.5 Q 8.5 8.5 10 10.5" fill="none" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
          <path d="M 14 10.5 Q 15.5 8.5 17 10.5" fill="none" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="6.2" cy="12.6" r="1.2" fill="#60A5FA" />
          <circle cx="17.8" cy="12.6" r="1.2" fill="#60A5FA" />
          <path d="M 8 14 Q 12 18.2 16 14 Z" fill="#F472B6" stroke={stroke} strokeWidth="1.1" />
        </>
      )}
    </svg>
  );
};

export interface BuiltinWeChatSticker {
  key: string;
  label: string;
  accent: string;
  category: 'meme';
}

export const BUILTIN_WECHAT_STICKERS: BuiltinWeChatSticker[] = [
  // 搞怪梗图表情包
  { key: 'meme_secret_watch', label: '暗中观察', accent: '#334155', category: 'meme' },
  { key: 'meme_real_or_fake', label: '尊嘟假嘟', accent: '#7C3AED', category: 'meme' },
  { key: 'meme_cpu_burn', label: 'CPU烧了', accent: '#EA580C', category: 'meme' },
  { key: 'meme_read_nonsense', label: '已读乱回', accent: '#18181B', category: 'meme' },
  { key: 'meme_hold_back', label: '我先忍了', accent: '#0F766E', category: 'meme' },
  { key: 'meme_fist_hard', label: '拳头硬了', accent: '#B91C1C', category: 'meme' },
  { key: 'meme_outrageous', label: '别太离谱', accent: '#D97706', category: 'meme' },
  { key: 'meme_stick_happy', label: '贴贴狂喜', accent: '#DB2777', category: 'meme' },
  { key: 'meme_stare', label: '盯——', accent: '#4F46E5', category: 'meme' },
  { key: 'meme_hooray', label: '好耶', accent: '#16A34A', category: 'meme' },
  { key: 'meme_sleep_now', label: '原地睡着', accent: '#64748B', category: 'meme' },
  { key: 'meme_cat_sigh', label: '默默叹气', accent: '#52525B', category: 'meme' },
];

const MemeStickerSvg: React.FC<{
  builtinKey: string;
  label: string;
  accent: string;
  hideLabel?: boolean;
}> = ({ builtinKey, label, accent, hideLabel = false }) => {
  // Crisp redesigned comedic & chibi meme reaction stickers with Load styling
  return (
    <div className="w-[108px] rounded-2xl bg-white border border-stone-300/90 p-1.5 flex flex-col items-center justify-center shadow-[0_3px_10px_rgba(28,25,23,0.08)] select-none">
      <svg viewBox="0 0 92 66" className="w-[88px] h-[60px]">
        <defs>
          <linearGradient id={`bg_${builtinKey}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FDFCFA" />
            <stop offset="100%" stopColor="#F3F1EC" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="88" height="62" rx="11" fill={`url(#bg_${builtinKey})`} stroke="#E4DFD5" strokeWidth="1" />

        {builtinKey === 'meme_secret_watch' && (
          <>
            {/* Brick wall on left + tiny ash-grey head peeking out */}
            <rect x="2" y="4" width="32" height="58" rx="4" fill="#D6D3D1" stroke="#57534E" strokeWidth="1.5" />
            <line x1="2" y1="22" x2="34" y2="22" stroke="#A8A29E" strokeWidth="1.2" />
            <line x1="2" y1="42" x2="34" y2="42" stroke="#A8A29E" strokeWidth="1.2" />
            <path d="M 30 16 Q 48 12 52 34 L 46 52 L 30 52 Z" fill="#8C8B91" stroke="#292524" strokeWidth="1.6" />
            <circle cx="40" cy="34" r="11" fill="#FAF7F2" stroke="#292524" strokeWidth="1.4" />
            <ellipse cx="44" cy="33" rx="3.2" ry="2.2" fill="#6D4CE6" />
            <circle cx="44.8" cy="33" r="1" fill="#18181B" />
            <path d="M 55 24 L 65 20 M 56 31 L 67 31" stroke="#4F46E5" strokeWidth="1.8" strokeLinecap="round" />
          </>
        )}

        {builtinKey === 'meme_real_or_fake' && (
          <>
            {/* Giant sparkling suspicious chibi eyes (no cat ears) */}
            <ellipse cx="46" cy="36" rx="22" ry="18" fill="#FFFDF9" stroke="#292524" strokeWidth="2" />
            <circle cx="37" cy="35" r="5.4" fill="#6D4CE6" stroke="#1E1B4B" strokeWidth="1.4" />
            <circle cx="55" cy="35" r="5.4" fill="#6D4CE6" stroke="#1E1B4B" strokeWidth="1.4" />
            <circle cx="35.5" cy="33.2" r="2" fill="#FFFFFF" />
            <circle cx="53.5" cy="33.2" r="2" fill="#FFFFFF" />
            <path d="M 42 45 Q 46 48 50 45" fill="none" stroke="#292524" strokeWidth="1.6" strokeLinecap="round" />
            <text x="72" y="22" fontSize="13" fontWeight="900" fill="#7C3AED">?</text>
          </>
        )}

        {builtinKey === 'meme_cpu_burn' && (
          <>
            {/* Dizzy overheating face + smoke puffs */}
            <circle cx="46" cy="38" r="17" fill="#FEF3C7" stroke="#292524" strokeWidth="2" />
            <path d="M 35 19 Q 31 11 39 8 Q 42 14 47 7 Q 54 11 50 19" fill="none" stroke="#EA580C" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M 35 34 L 41 38 L 35 42" fill="none" stroke="#292524" strokeWidth="2" strokeLinecap="round" />
            <path d="M 57 34 L 51 38 L 57 42" fill="none" stroke="#292524" strokeWidth="2" strokeLinecap="round" />
            <path d="M 38 48 Q 42 45 46 48 Q 50 51 54 48" fill="none" stroke="#DC2626" strokeWidth="2" strokeLinecap="round" />
            <text x="64" y="21" fontSize="9.5" fontWeight="900" fill="#EA580C">冒烟</text>
          </>
        )}

        {builtinKey === 'meme_read_nonsense' && (
          <>
            {/* Smug black-sunglasses meme face */}
            <circle cx="46" cy="36" r="18" fill="#FFFFFF" stroke="#18181B" strokeWidth="2.2" />
            <path d="M 28 29 L 44 29 L 42 38 L 30 38 Z" fill="#18181B" />
            <path d="M 48 29 L 64 29 L 62 38 L 50 38 Z" fill="#18181B" />
            <line x1="44" y1="31" x2="48" y2="31" stroke="#18181B" strokeWidth="2" />
            <line x1="31" y1="32" x2="36" y2="32" stroke="#FFFFFF" strokeWidth="1.2" />
            <line x1="51" y1="32" x2="56" y2="32" stroke="#FFFFFF" strokeWidth="1.2" />
            <path d="M 38 45 Q 48 51 56 43" fill="none" stroke="#18181B" strokeWidth="2" strokeLinecap="round" />
          </>
        )}

        {builtinKey === 'meme_hold_back' && (
          <>
            {/* Sipping teacup calmly while eye twitches */}
            <circle cx="42" cy="34" r="17" fill="#FAF7F2" stroke="#292524" strokeWidth="2" />
            <line x1="34" y1="31" x2="39" y2="31" stroke="#292524" strokeWidth="2" strokeLinecap="round" />
            <line x1="47" y1="31" x2="52" y2="31" stroke="#292524" strokeWidth="2" strokeLinecap="round" />
            <path d="M 55 21 L 58 24 L 61 21 M 55 26 L 58 23 L 61 26" stroke="#DC2626" strokeWidth="1.5" fill="none" />
            <rect x="46" y="38" width="17" height="16" rx="3" fill="#D1FAE5" stroke="#0F766E" strokeWidth="1.8" />
            <path d="M 52 34 Q 50 28 54 25" fill="none" stroke="#94A3B8" strokeWidth="1.5" strokeLinecap="round" />
          </>
        )}

        {builtinKey === 'meme_fist_hard' && (
          <>
            {/* Big comic clenched fist + twitching smiling face */}
            <circle cx="34" cy="34" r="15" fill="#FFFDF9" stroke="#292524" strokeWidth="2" />
            <path d="M 27 32 Q 30 29 33 32" fill="none" stroke="#292524" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M 37 32 Q 40 29 43 32" fill="none" stroke="#292524" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M 29 40 Q 34 44 40 40" fill="none" stroke="#292524" strokeWidth="1.8" strokeLinecap="round" />
            <rect x="54" y="25" width="22" height="20" rx="6" fill="#FEE2E2" stroke="#B91C1C" strokeWidth="2.2" />
            <line x1="60" y1="25" x2="60" y2="35" stroke="#B91C1C" strokeWidth="1.6" />
            <line x1="66" y1="25" x2="66" y2="35" stroke="#B91C1C" strokeWidth="1.6" />
            <line x1="71" y1="25" x2="71" y2="35" stroke="#B91C1C" strokeWidth="1.6" />
            <path d="M 74 14 L 78 19 M 79 14 L 74 19" stroke="#DC2626" strokeWidth="2" strokeLinecap="round" />
          </>
        )}

        {builtinKey === 'meme_outrageous' && (
          <>
            {/* Shocked hand-on-head meme */}
            <circle cx="46" cy="37" r="16.5" fill="#FFFDF9" stroke="#292524" strokeWidth="2" />
            <circle cx="39" cy="33" r="3" fill="#FFFFFF" stroke="#292524" strokeWidth="1.6" />
            <circle cx="39" cy="33" r="1" fill="#292524" />
            <circle cx="53" cy="33" r="3" fill="#FFFFFF" stroke="#292524" strokeWidth="1.6" />
            <circle cx="53" cy="33" r="1" fill="#292524" />
            <ellipse cx="46" cy="45" rx="4.2" ry="5" fill="#F87171" stroke="#292524" strokeWidth="1.6" />
            <path d="M 22 30 Q 26 20 34 22" fill="none" stroke="#292524" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M 70 30 Q 66 20 58 22" fill="none" stroke="#292524" strokeWidth="2.4" strokeLinecap="round" />
          </>
        )}

        {builtinKey === 'meme_stick_happy' && (
          <>
            {/* Heart shower blushing happy chibi */}
            <circle cx="46" cy="38" r="17" fill="#FFF1F2" stroke="#BE185D" strokeWidth="1.8" />
            <path d="M 35 35 Q 38 30 41 35" fill="none" stroke="#292524" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M 51 35 Q 54 30 57 35" fill="none" stroke="#292524" strokeWidth="1.8" strokeLinecap="round" />
            <ellipse cx="34" cy="41" rx="3.4" ry="1.8" fill="#FB7185" opacity="0.7" />
            <ellipse cx="58" cy="41" rx="3.4" ry="1.8" fill="#FB7185" opacity="0.7" />
            <path d="M 41 43 Q 46 49 51 43 Z" fill="#FB7185" stroke="#292524" strokeWidth="1.4" />
            <path d="M 20 18 C 17 15 15 18 20 22 C 25 18 23 15 20 18 Z" fill="#E11D48" />
            <path d="M 72 16 C 69 13 67 16 72 20 C 77 16 75 13 72 16 Z" fill="#E11D48" />
            <path d="M 69 44 C 66 41 64 44 69 48 C 74 44 72 41 69 44 Z" fill="#F43F5E" />
          </>
        )}

        {builtinKey === 'meme_stare' && (
          <>
            {/* Ultra close-up deadpan Load violet eyes crop */}
            <rect x="6" y="14" width="80" height="38" rx="8" fill="#ECEAE5" stroke="#292524" strokeWidth="1.8" />
            <path d="M 10 14 L 22 28 L 34 15 L 46 29 L 58 16 L 72 27 L 82 14 Z" fill="#8C8B91" />
            <rect x="18" y="30" width="20" height="10" rx="3" fill="#FFFFFF" stroke="#292524" strokeWidth="1.6" />
            <rect x="54" y="30" width="20" height="10" rx="3" fill="#FFFFFF" stroke="#292524" strokeWidth="1.6" />
            <line x1="17" y1="31" x2="39" y2="31" stroke="#18181B" strokeWidth="2.4" />
            <line x1="53" y1="31" x2="75" y2="31" stroke="#18181B" strokeWidth="2.4" />
            <circle cx="28" cy="36" r="3.8" fill="#6D4CE6" />
            <circle cx="64" cy="36" r="3.8" fill="#6D4CE6" />
            <circle cx="28" cy="36" r="1.4" fill="#18181B" />
            <circle cx="64" cy="36" r="1.4" fill="#18181B" />
          </>
        )}

        {builtinKey === 'meme_hooray' && (
          <>
            {/* Hands up cheering with confetti */}
            <circle cx="46" cy="39" r="15" fill="#FFFDF9" stroke="#292524" strokeWidth="2" />
            <path d="M 24 22 L 32 37 M 68 22 L 60 37" stroke="#292524" strokeWidth="3" strokeLinecap="round" />
            <path d="M 38 35 Q 40 31 43 35" fill="none" stroke="#292524" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M 49 35 Q 52 31 54 35" fill="none" stroke="#292524" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M 41 42 Q 46 48 51 42 Z" fill="#FB7185" stroke="#292524" strokeWidth="1.4" />
            <circle cx="18" cy="14" r="2.2" fill="#F59E0B" />
            <circle cx="74" cy="15" r="2.2" fill="#10B981" />
            <rect x="30" y="10" width="4" height="4" transform="rotate(20 30 10)" fill="#EC4899" />
            <rect x="60" y="9" width="4" height="4" transform="rotate(-15 60 9)" fill="#6366F1" />
          </>
        )}

        {builtinKey === 'meme_sleep_now' && (
          <>
            {/* Instant flopped on floor Zzz */}
            <ellipse cx="46" cy="49" rx="31" ry="7" fill="#E5E7EB" />
            <ellipse cx="38" cy="44" rx="18" ry="11" fill="#F3F4F6" stroke="#292524" strokeWidth="1.8" />
            <path d="M 21 39 Q 29 29 44 33 L 52 44 Z" fill="#8C8B91" />
            <path d="M 28 44 Q 32 46 35 44" fill="none" stroke="#292524" strokeWidth="1.6" strokeLinecap="round" />
            <text x="58" y="25" fontSize="11" fontWeight="800" fill="#64748B">Z</text>
            <text x="67" y="18" fontSize="9" fontWeight="800" fill="#94A3B8">z</text>
            <text x="74" y="13" fontSize="7" fontWeight="800" fill="#CBD5E1">z</text>
          </>
        )}

        {builtinKey === 'meme_cat_sigh' && (
          <>
            {/* Droopy round chibi sighing (no cat ears) */}
            <ellipse cx="46" cy="39" rx="18" ry="15.5" fill="#E5E5E5" stroke="#292524" strokeWidth="1.8" />
            <path d="M 35 37 Q 39 39 42 37" fill="none" stroke="#292524" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M 50 38 Q 53 40 57 38" fill="none" stroke="#292524" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M 44 44 L 48 44" stroke="#292524" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M 55 46 Q 66 47 71 42" fill="none" stroke="#94A3B8" strokeWidth="1.8" strokeDasharray="2.5 2" strokeLinecap="round" />
          </>
        )}
      </svg>
      {!hideLabel && (
        <span
          style={{ color: accent }}
          className="mt-1 text-[11.5px] font-extrabold tracking-tight leading-none text-center truncate max-w-full"
        >
          {label}
        </span>
      )}
    </div>
  );
};

export const StickerArtwork: React.FC<{
  builtinKey: string;
  label?: string;
  hideLabel?: boolean;
}> = ({ builtinKey, label, hideLabel = false }) => {
  const meta = BUILTIN_WECHAT_STICKERS.find((s) => s.key === builtinKey);
  if (meta) {
    return (
      <MemeStickerSvg
        builtinKey={meta.key}
        label={label || meta.label}
        accent={meta.accent}
        hideLabel={hideLabel}
      />
    );
  }

  return (
    <div className="px-3 py-2 rounded-xl bg-zinc-100 border border-zinc-200 text-[11px] font-bold text-zinc-500 select-none">
      [{label || '表情已移除'}]
    </div>
  );
};

/**
 * Renders text inline with classic WeChat [微笑] mini expression SVG icons.
 */
export function renderWeChatInlineText(text: string, actionIcon?: string): React.ReactNode {
  const parts = text.split(/(\[[^\]]{1,6}\]|[（(][^）)]{1,80}[）)])/g);
  const iconPrefix = (actionIcon ?? '').trim() || '✦';
  return parts.map((part, idx) => {
    if (/^[（(][^）)]{1,80}[）)]$/.test(part)) {
      const inner = part.slice(1, -1).trim();
      return (
        <span key={idx} className="inline-flex items-baseline gap-0.5 text-zinc-600 italic mx-0.5">
          <span className="not-italic text-[12px]">{iconPrefix}</span>
          <span>（{inner}）</span>
        </span>
      );
    }
    const match = WECHAT_MINI_EMOJIS.find((e) => e.code === part);
    if (match) {
      return (
        <span key={idx} className="inline-flex items-center mx-0.5 align-text-bottom">
          <WeChatEmojiIcon mood={match.mood} size={18} />
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}
