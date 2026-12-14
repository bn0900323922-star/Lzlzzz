import React, { useEffect, useState } from 'react';

interface AvatarImgProps {
  src?: string;
  name: string;
  sizeClass?: string;
  roundedClass?: string;
}

export const AvatarImg: React.FC<AvatarImgProps> = ({
  src,
  name,
  sizeClass = 'w-11 h-11',
  roundedClass = 'rounded-xl',
}) => {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [src]);
  const initial = (name || 'L').trim().slice(0, 1);

  if (src === 'svg:load') {
    return (
      <div
        className={`${sizeClass} ${roundedClass} bg-[#17171c] border border-black/15 flex items-center justify-center shrink-0 overflow-hidden select-none`}
        aria-label={name}
      >
        <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="loadBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1e1b29" />
              <stop offset="100%" stopColor="#111115" />
            </linearGradient>
            <linearGradient id="loadHair" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#d4d4dc" />
              <stop offset="100%" stopColor="#9496a6" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="url(#loadBg)" />
          {/* Academy blazer shoulders */}
          <path d="M10 64 C12 49 20 45 32 45 C44 45 52 49 54 64 Z" fill="#23232c" />
          <path d="M25 45 L32 54 L39 45" fill="#f4f4f6" opacity="0.9" />
          <path d="M30 50 L32 58 L34 50 Z" fill="#4c3f6e" />
          {/* Face */}
          <ellipse cx="32" cy="30" rx="11.5" ry="13.5" fill="#f3edea" />
          {/* Silver-gray hair down to ears */}
          <path
            d="M19 31 C18 20 24 12 32 12 C40 12 46 20 45 31 C44 26 42 22 39 20 C36 23 31 25 26 22 C23 24 21 27 19 31 Z"
            fill="url(#loadHair)"
          />
          <path d="M20 27 L19 35 L22 33 Z" fill="#a8aab8" />
          <path d="M44 27 L45 35 L42 33 Z" fill="#a8aab8" />
          {/* Violet eyes */}
          <ellipse cx="27.2" cy="31" rx="2.1" ry="1.8" fill="#6d4aff" />
          <ellipse cx="36.8" cy="31" rx="2.1" ry="1.8" fill="#6d4aff" />
          <circle cx="27.8" cy="30.4" r="0.65" fill="#ffffff" />
          <circle cx="37.4" cy="30.4" r="0.65" fill="#ffffff" />
          {/* Subtle obsidian earring on left ear */}
          <circle cx="20.2" cy="34.5" r="1.4" fill="#18181b" stroke="#e4e4e7" strokeWidth="0.7" />
          {/* Quiet gentle smile */}
          <path d="M29.5 37.2 Q32 38.6 34.5 37.2" fill="none" stroke="#8a6c6a" strokeWidth="1.1" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  if (!src || failed) {
    return (
      <div
        className={`${sizeClass} ${roundedClass} bg-stone-200 text-stone-700 font-semibold flex items-center justify-center shrink-0 select-none border border-stone-300/70`}
        aria-label={name}
      >
        {initial}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${sizeClass} ${roundedClass} object-cover object-top shrink-0 bg-stone-200 border border-black/5`}
    />
  );
};
