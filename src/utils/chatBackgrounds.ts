import type React from 'react';

export interface ChatBgPreset {
  id: string;
  label: string;
  value: string;
  swatch: string;
}

export const CHAT_BG_PRESETS: ChatBgPreset[] = [
  {
    id: 'star_light',
    label: '浅灰白星星',
    value: '/assets/aistudio/IMG_7888_8fcc13cf.jpeg',
    swatch: 'url("/assets/aistudio/IMG_7888_8fcc13cf.jpeg") center / cover no-repeat',
  },
];

export function isImageWallpaper(value?: string): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  return (
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('blob:')
  );
}

export function getChatBgStyle(value?: string): React.CSSProperties | undefined {
  if (!value || !value.trim()) return undefined;
  const trimmed = value.trim();
  if (isImageWallpaper(trimmed)) {
    return {
      backgroundImage: `url("${trimmed}")`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      backgroundRepeat: 'no-repeat',
    };
  }
  return {
    background: trimmed,
  };
}
