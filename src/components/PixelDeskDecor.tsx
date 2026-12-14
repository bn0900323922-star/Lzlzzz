import React from 'react';

export type PixelStickerKind =
  | 'three_hearts'
  | 'heart_eyes_bunny'
  | 'thug_glasses'
  | 'black_heart_bubble'
  | 'soot_sprites'
  | 'clover'
  | 'music_notes'
  | 'love_speech'
  | 'game_over'
  | 'dizzy_stars'
  | 'question_mark'
  | 'sweat_drop'
  | 'sparkle_burst'
  | 'cat_ears_blush';

interface PixelDeskDecorProps {
  kind: PixelStickerKind;
  className?: string;
}

/**
 * Crisp edge-preserving pixel art SVG decorations inspired by the user's pixel sticker sheets.
 * Transparent background so every sticker renders cleanly on pure black & dark glass UIs.
 */
export const PixelDeskDecor: React.FC<PixelDeskDecorProps> = ({ kind, className = 'w-8 h-8' }) => {
  switch (kind) {
    case 'three_hearts':
      return (
        <svg viewBox="0 0 24 8" shapeRendering="crispEdges" className={className} aria-hidden="true">
          {/* Heart 1 filled */}
          <rect x="1" y="1" width="2" height="1" fill="#F43F5E" />
          <rect x="4" y="1" width="2" height="1" fill="#F43F5E" />
          <rect x="0" y="2" width="7" height="2" fill="#F43F5E" />
          <rect x="1" y="4" width="5" height="1" fill="#E11D48" />
          <rect x="2" y="5" width="3" height="1" fill="#E11D48" />
          <rect x="3" y="6" width="1" height="1" fill="#E11D48" />
          {/* Heart 2 filled white */}
          <rect x="9" y="1" width="2" height="1" fill="#FFFFFF" />
          <rect x="12" y="1" width="2" height="1" fill="#FFFFFF" />
          <rect x="8" y="2" width="7" height="2" fill="#FFFFFF" />
          <rect x="9" y="4" width="5" height="1" fill="#E4E4E7" />
          <rect x="10" y="5" width="3" height="1" fill="#E4E4E7" />
          <rect x="11" y="6" width="1" height="1" fill="#E4E4E7" />
          {/* Heart 3 half filled */}
          <rect x="17" y="1" width="2" height="1" fill="#FB7185" />
          <rect x="20" y="1" width="2" height="1" fill="#52525B" />
          <rect x="16" y="2" width="4" height="2" fill="#FB7185" />
          <rect x="20" y="2" width="3" height="2" fill="#52525B" />
          <rect x="17" y="4" width="3" height="1" fill="#FB7185" />
          <rect x="20" y="4" width="2" height="1" fill="#52525B" />
          <rect x="18" y="5" width="2" height="1" fill="#FB7185" />
          <rect x="20" y="5" width="1" height="1" fill="#52525B" />
          <rect x="19" y="6" width="1" height="1" fill="#FB7185" />
        </svg>
      );

    case 'heart_eyes_bunny':
      return (
        <svg viewBox="0 0 16 14" shapeRendering="crispEdges" className={className} aria-hidden="true">
          {/* Ears */}
          <rect x="3" y="0" width="3" height="1" fill="#18181B" />
          <rect x="10" y="0" width="3" height="1" fill="#18181B" />
          <rect x="2" y="1" width="1" height="3" fill="#18181B" />
          <rect x="6" y="1" width="1" height="2" fill="#18181B" />
          <rect x="9" y="1" width="1" height="2" fill="#18181B" />
          <rect x="13" y="1" width="1" height="3" fill="#18181B" />
          <rect x="3" y="1" width="3" height="3" fill="#FFFFFF" />
          <rect x="10" y="1" width="3" height="3" fill="#FFFFFF" />
          {/* Head */}
          <rect x="7" y="3" width="2" height="1" fill="#18181B" />
          <rect x="2" y="4" width="12" height="7" fill="#FFFFFF" />
          <rect x="1" y="5" width="1" height="5" fill="#18181B" />
          <rect x="14" y="5" width="1" height="5" fill="#18181B" />
          <rect x="2" y="11" width="12" height="1" fill="#18181B" />
          {/* Heart eyes */}
          <rect x="3" y="6" width="1" height="1" fill="#F43F5E" />
          <rect x="5" y="6" width="1" height="1" fill="#F43F5E" />
          <rect x="3" y="7" width="3" height="1" fill="#F43F5E" />
          <rect x="4" y="8" width="1" height="1" fill="#E11D48" />
          <rect x="10" y="6" width="1" height="1" fill="#F43F5E" />
          <rect x="12" y="6" width="1" height="1" fill="#F43F5E" />
          <rect x="10" y="7" width="3" height="1" fill="#F43F5E" />
          <rect x="11" y="8" width="1" height="1" fill="#E11D48" />
          {/* Blush & nose */}
          <rect x="2" y="9" width="2" height="1" fill="#FDA4AF" />
          <rect x="12" y="9" width="2" height="1" fill="#FDA4AF" />
          <rect x="7" y="9" width="2" height="1" fill="#18181B" />
        </svg>
      );

    case 'thug_glasses':
      return (
        <svg viewBox="0 0 22 6" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <rect x="0" y="0" width="22" height="1" fill="#09090B" />
          <rect x="2" y="1" width="8" height="4" fill="#09090B" />
          <rect x="12" y="1" width="8" height="4" fill="#09090B" />
          <rect x="3" y="5" width="6" height="1" fill="#09090B" />
          <rect x="13" y="5" width="6" height="1" fill="#09090B" />
          <rect x="3" y="1" width="2" height="2" fill="#FFFFFF" />
          <rect x="5" y="2" width="1" height="2" fill="#D4D4D8" />
          <rect x="13" y="1" width="2" height="2" fill="#FFFFFF" />
          <rect x="15" y="2" width="1" height="2" fill="#D4D4D8" />
        </svg>
      );

    case 'black_heart_bubble':
      return (
        <svg viewBox="0 0 18 14" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <rect x="2" y="0" width="14" height="1" fill="#18181B" />
          <rect x="1" y="1" width="16" height="8" fill="#FFFFFF" />
          <rect x="0" y="2" width="1" height="6" fill="#18181B" />
          <rect x="17" y="2" width="1" height="6" fill="#18181B" />
          <rect x="2" y="9" width="14" height="1" fill="#18181B" />
          <rect x="4" y="10" width="3" height="2" fill="#FFFFFF" />
          <rect x="3" y="10" width="1" height="3" fill="#18181B" />
          <rect x="7" y="10" width="1" height="1" fill="#18181B" />
          <rect x="4" y="12" width="2" height="1" fill="#18181B" />
          {/* Heart inside */}
          <rect x="6" y="3" width="2" height="1" fill="#09090B" />
          <rect x="10" y="3" width="2" height="1" fill="#09090B" />
          <rect x="5" y="4" width="8" height="2" fill="#09090B" />
          <rect x="6" y="6" width="6" height="1" fill="#09090B" />
          <rect x="7" y="7" width="4" height="1" fill="#09090B" />
          <rect x="8" y="8" width="2" height="1" fill="#09090B" />
        </svg>
      );

    case 'soot_sprites':
      return (
        <svg viewBox="0 0 16 14" shapeRendering="crispEdges" className={className} aria-hidden="true">
          {/* Big soot sprite */}
          <rect x="3" y="3" width="7" height="7" fill="#09090B" />
          <rect x="2" y="4" width="9" height="5" fill="#09090B" />
          <rect x="5" y="2" width="1" height="1" fill="#09090B" />
          <rect x="8" y="2" width="1" height="1" fill="#09090B" />
          <rect x="1" y="6" width="1" height="1" fill="#09090B" />
          <rect x="11" y="6" width="1" height="1" fill="#09090B" />
          <rect x="4" y="10" width="1" height="1" fill="#09090B" />
          <rect x="8" y="10" width="1" height="1" fill="#09090B" />
          <rect x="4" y="5" width="2" height="2" fill="#FFFFFF" />
          <rect x="7" y="5" width="2" height="2" fill="#FFFFFF" />
          <rect x="5" y="6" width="1" height="1" fill="#000000" />
          <rect x="8" y="6" width="1" height="1" fill="#000000" />
          {/* Little soot sprite */}
          <rect x="11" y="8" width="4" height="4" fill="#18181B" />
          <rect x="12" y="9" width="1" height="1" fill="#FFFFFF" />
          <rect x="14" y="9" width="1" height="1" fill="#FFFFFF" />
        </svg>
      );

    case 'clover':
      return (
        <svg viewBox="0 0 14 14" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <rect x="3" y="1" width="3" height="4" fill="#4ADE80" />
          <rect x="8" y="1" width="3" height="4" fill="#22C55E" />
          <rect x="1" y="3" width="4" height="3" fill="#4ADE80" />
          <rect x="9" y="3" width="4" height="3" fill="#22C55E" />
          <rect x="3" y="7" width="3" height="3" fill="#22C55E" />
          <rect x="8" y="7" width="3" height="3" fill="#16A34A" />
          <rect x="5" y="5" width="4" height="3" fill="#16A34A" />
          <rect x="7" y="8" width="1" height="4" fill="#15803D" />
          <rect x="8" y="12" width="1" height="1" fill="#15803D" />
        </svg>
      );

    case 'music_notes':
      return (
        <svg viewBox="0 0 16 12" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <rect x="4" y="1" width="7" height="2" fill="#F4F4F5" />
          <rect x="4" y="3" width="1" height="6" fill="#F4F4F5" />
          <rect x="10" y="3" width="1" height="5" fill="#F4F4F5" />
          <rect x="1" y="8" width="4" height="3" fill="#FFFFFF" />
          <rect x="7" y="7" width="4" height="3" fill="#FFFFFF" />
          <rect x="13" y="2" width="2" height="1" fill="#A1A1AA" />
          <rect x="13" y="3" width="1" height="4" fill="#A1A1AA" />
          <rect x="12" y="6" width="2" height="2" fill="#D4D4D8" />
        </svg>
      );

    case 'love_speech':
      return (
        <div className="px-2 py-1 rounded-lg bg-white text-black border-2 border-zinc-900 font-pixel text-[9px] font-bold tracking-wider shadow-[2px_2px_0_#000000] whitespace-nowrap">
          I LOVE YOU
        </div>
      );

    case 'game_over':
      return (
        <div className="px-2 py-1 rounded-lg bg-black text-white border-2 border-white/85 font-pixel text-[9px] font-bold tracking-widest shadow-[2px_2px_0_#ef4444] whitespace-nowrap">
          GAME OVER
        </div>
      );

    case 'dizzy_stars':
      return (
        <svg viewBox="0 0 24 10" shapeRendering="crispEdges" className={className} aria-hidden="true">
          {/* Yellow star 1 */}
          <rect x="3" y="1" width="1" height="5" fill="#FACC15" />
          <rect x="1" y="3" width="5" height="1" fill="#FACC15" />
          <rect x="2" y="2" width="3" height="3" fill="#FEF08A" />
          {/* White star 2 */}
          <rect x="12" y="0" width="1" height="5" fill="#FFFFFF" />
          <rect x="10" y="2" width="5" height="1" fill="#FFFFFF" />
          <rect x="11" y="1" width="3" height="3" fill="#E4E4E7" />
          {/* Yellow star 3 */}
          <rect x="20" y="3" width="1" height="5" fill="#FDE047" />
          <rect x="18" y="5" width="5" height="1" fill="#FDE047" />
          <rect x="19" y="4" width="3" height="3" fill="#FEF9C3" />
        </svg>
      );

    case 'question_mark':
      return (
        <svg viewBox="0 0 14 14" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <rect x="2" y="0" width="10" height="1" fill="#18181B" />
          <rect x="1" y="1" width="12" height="9" fill="#FFFFFF" />
          <rect x="0" y="2" width="1" height="7" fill="#18181B" />
          <rect x="13" y="2" width="1" height="7" fill="#18181B" />
          <rect x="2" y="10" width="10" height="1" fill="#18181B" />
          <rect x="4" y="11" width="2" height="2" fill="#FFFFFF" />
          <rect x="3" y="11" width="1" height="2" fill="#18181B" />
          <rect x="6" y="11" width="1" height="1" fill="#18181B" />
          <rect x="5" y="2" width="4" height="1" fill="#7C3AED" />
          <rect x="4" y="3" width="1" height="1" fill="#7C3AED" />
          <rect x="8" y="3" width="1" height="2" fill="#7C3AED" />
          <rect x="6" y="5" width="2" height="1" fill="#7C3AED" />
          <rect x="6" y="6" width="1" height="1" fill="#7C3AED" />
          <rect x="6" y="8" width="1" height="1" fill="#7C3AED" />
        </svg>
      );

    case 'sweat_drop':
      return (
        <svg viewBox="0 0 10 12" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <rect x="4" y="0" width="2" height="2" fill="#0284C7" />
          <rect x="3" y="2" width="4" height="2" fill="#38BDF8" />
          <rect x="2" y="4" width="6" height="4" fill="#38BDF8" />
          <rect x="3" y="8" width="4" height="2" fill="#0EA5E9" />
          <rect x="4" y="10" width="2" height="1" fill="#0284C7" />
          <rect x="3" y="4" width="1" height="3" fill="#E0F2FE" />
        </svg>
      );

    case 'sparkle_burst':
      return (
        <svg viewBox="0 0 14 14" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <rect x="6" y="1" width="1" height="7" fill="#FACC15" />
          <rect x="3" y="4" width="7" height="1" fill="#FACC15" />
          <rect x="5" y="3" width="3" height="3" fill="#FEF08A" />
          <rect x="6" y="4" width="1" height="1" fill="#FFFFFF" />
          <rect x="11" y="7" width="1" height="5" fill="#FDE047" />
          <rect x="9" y="9" width="5" height="1" fill="#FDE047" />
          <rect x="10" y="8" width="3" height="3" fill="#FEF9C3" />
        </svg>
      );

    case 'cat_ears_blush':
      return (
        <svg viewBox="0 0 16 12" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <rect x="2" y="1" width="3" height="1" fill="#18181B" />
          <rect x="11" y="1" width="3" height="1" fill="#18181B" />
          <rect x="1" y="2" width="1" height="4" fill="#18181B" />
          <rect x="5" y="2" width="1" height="3" fill="#18181B" />
          <rect x="10" y="2" width="1" height="3" fill="#18181B" />
          <rect x="14" y="2" width="1" height="4" fill="#18181B" />
          <rect x="2" y="2" width="3" height="4" fill="#27272A" />
          <rect x="11" y="2" width="3" height="4" fill="#27272A" />
          <rect x="3" y="3" width="1" height="2" fill="#FDA4AF" />
          <rect x="12" y="3" width="1" height="2" fill="#FDA4AF" />
          <rect x="6" y="7" width="4" height="3" fill="#F43F5E" />
          <rect x="7" y="10" width="2" height="1" fill="#E11D48" />
        </svg>
      );
  }
};
