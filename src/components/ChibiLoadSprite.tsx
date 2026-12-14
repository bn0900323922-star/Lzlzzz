import React, { useEffect, useRef } from 'react';
import { CompanionOutfit, LoadAction, LoadEmotion } from '../types';
import { PixelDeskDecor, PixelStickerKind } from './PixelDeskDecor';

export type ChibiPoseMode =
  | 'stand'
  | 'lie_paws'
  | 'in_box'
  | 'sit'
  | 'wave'
  | 'jump_happy'
  | 'peek_shy'
  | 'spin_heart'
  | 'nap_curl'
  | 'stretch';
export type ChibiStrideMode = 'idle' | 'walk' | 'run_in' | 'run_out' | 'peeking';

export interface ChibiLoadSpriteProps {
  outfit: CompanionOutfit;
  emotion: LoadEmotion;
  action?: LoadAction;
  poseMode?: ChibiPoseMode;
  strideMode?: ChibiStrideMode;
  facing?: 1 | -1;
  isDragging?: boolean;
  isCrying?: boolean;
  isDizzy?: boolean;
  pixelDecor?: PixelStickerKind | null;
  isBlinking?: boolean;
  isSpeaking?: boolean;
  isTypingByUser?: boolean;
  isSleeping?: boolean;
  isReading?: boolean;
  gazeX?: number;
  className?: string;
}

/**
 * Natural cardboard box back & front flaps for the "钻进箱子里" pose
 * so the unaltered pixel sprite sits tucked behind the front flap.
 */
const CardboardBoxBack: React.FC = () => (
  <svg
    viewBox="0 0 104 134"
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 w-full h-full z-0"
  >
    {/* Soft floor shadow */}
    <ellipse cx="52" cy="124" rx="33" ry="5.5" fill="rgba(0,0,0,0.22)" />
    {/* Open top interior & back rim */}
    <path
      d="M17 80 L87 80 L84 118 L20 118 Z"
      fill="#735135"
      stroke="#3D2A1A"
      strokeWidth="2.1"
      strokeLinejoin="round"
    />
    <path d="M21 82 L83 82 L81 96 L23 96 Z" fill="#5D3F26" />
    {/* Back upward flaps */}
    <path
      d="M17 80 L25 71 L79 71 L87 80 Z"
      fill="#C59867"
      stroke="#3D2A1A"
      strokeWidth="1.9"
      strokeLinejoin="round"
    />
  </svg>
);

const CardboardBoxFront: React.FC = () => (
  <svg
    viewBox="0 0 104 134"
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 w-full h-full z-20 drop-shadow-[0_4px_8px_rgba(0,0,0,0.2)]"
  >
    {/* Front Open Side Flaps */}
    <path
      d="M17 86 L40 86 L36 96 L12 95 Z"
      fill="#E5BE8F"
      stroke="#3D2A1A"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <path
      d="M64 86 L87 86 L92 95 L68 96 Z"
      fill="#E5BE8F"
      stroke="#3D2A1A"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    {/* Front Wall */}
    <rect
      x="17"
      y="87"
      width="70"
      height="35"
      rx="3"
      fill="#CFA270"
      stroke="#3D2A1A"
      strokeWidth="2.1"
    />
    <rect x="18.2" y="88.2" width="67.6" height="5" fill="#BA8B59" />
    {/* Packing tape & little label */}
    <rect x="46.5" y="87" width="11" height="11" fill="#F1E6D4" opacity="0.92" />
    <rect x="37" y="102" width="30" height="14" rx="2" fill="#EBD7BC" stroke="#A6825C" strokeWidth="1.1" />
    <path
      d="M52 112.5 C47.8 109.2 46 106.5 48.2 104.8 C49.8 103.6 51.3 104.8 52 106 C52.7 104.8 54.2 103.6 55.8 104.8 C58 106.5 56.2 109.2 52 112.5 Z"
      fill="#8C6542"
    />
  </svg>
);

/**
 * Direct verbatim pixel desk pet rendering `/assets/sprites/chibi_load_pixel.png`
 * without any pixel edits, color shifts, or redraws. Supports natural box crawling,
 * walking bounce, prone cozy rest, and collar-lift drag sway.
 */
export const ChibiLoadSprite: React.FC<ChibiLoadSpriteProps> = ({
  emotion,
  action = 'none',
  poseMode = 'stand',
  strideMode = 'idle',
  facing = 1,
  isDragging = false,
  isCrying = false,
  isDizzy = false,
  pixelDecor = null,
  isSpeaking = false,
  isSleeping = false,
  className = 'w-full h-full',
}) => {
  const rigRef = useRef<HTMLDivElement>(null);

  const animRef = useRef({
    poseMode,
    strideMode,
    action,
    isDragging,
    isDizzy,
    isSpeaking,
    isSleeping,
    emotion,
    facing,
    prevMs: 0,
    smoothY: 0,
    smoothRot: 0,
    smoothScaleX: 1,
    smoothScaleY: 1,
    boxEnteredAtMs: 0,
    wasInBox: false,
  });

  animRef.current.poseMode = poseMode;
  animRef.current.strideMode = strideMode;
  animRef.current.action = action;
  animRef.current.isDragging = isDragging;
  animRef.current.isDizzy = isDizzy;
  animRef.current.isSpeaking = isSpeaking;
  animRef.current.isSleeping = isSleeping;
  animRef.current.emotion = emotion;
  animRef.current.facing = facing;

  const showBox = poseMode === 'in_box' && !isDizzy && strideMode === 'idle';

  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    animRef.current.prevMs = t0;

    const tick = (now: number) => {
      const s = animRef.current;
      const dt = Math.max(0.004, Math.min(0.045, (now - s.prevMs) / 1000));
      s.prevMs = now;
      const t = (now - t0) / 1000;

      const currentlyInBox = s.poseMode === 'in_box' && s.strideMode === 'idle';
      if (currentlyInBox && !s.wasInBox) {
        s.wasInBox = true;
        s.boxEnteredAtMs = now;
      } else if (!currentlyInBox && s.wasInBox) {
        s.wasInBox = false;
      }

      let targetY = Math.sin(t * 2.1) * 1.4;
      let targetRot = Math.sin(t * 1.35) * 1.4;
      let targetScaleX = 1;
      let targetScaleY = 1 + Math.sin(t * 2.1) * 0.012;

      if (s.isDizzy && !s.isDragging) {
        // Fainted sideways collapse with tiny shudder
        targetY = 24 + Math.sin(t * 2.6) * 0.8;
        targetRot = -86 + Math.sin(t * 14) * 1.4;
        targetScaleX = 1.03;
        targetScaleY = 0.94;
      } else if (currentlyInBox) {
        // Stay tucked inside box even when dragged/moved — never switch pose mid-drag
        const sinceEnter = (now - s.boxEnteredAtMs) / 1000;
        const hopPhase = sinceEnter < 0.42 ? -Math.sin((sinceEnter / 0.42) * Math.PI) * 9 : 0;
        targetY = 19 + hopPhase + Math.sin(t * 1.75) * 1.3;
        targetRot = s.isDragging ? Math.sin(t * 4.2) * 3.0 : Math.sin(t * 1.2) * 1.8;
        targetScaleX = 0.94;
        targetScaleY = 0.94;
      } else if (s.isDragging) {
        targetY = -2 + Math.sin(t * 6.5) * 1.5;
        targetRot = Math.sin(t * 6.0) * 8.2;
        targetScaleX = 0.96;
        targetScaleY = 1.04;
      } else if (s.poseMode === 'lie_paws') {
        targetY = 9 + Math.sin(t * 1.4) * 1.0;
        targetRot = 6 + Math.sin(t * 1.1) * 1.2;
        targetScaleX = 1.03;
        targetScaleY = 0.94;
      } else if (s.poseMode === 'sit') {
        targetY = 6 + Math.sin(t * 2.4) * 0.9;
        targetRot = Math.sin(t * 1.6) * 2.2;
        targetScaleX = 1.02;
        targetScaleY = 0.95;
      } else if (s.poseMode === 'wave') {
        targetY = -Math.abs(Math.sin(t * 5.2)) * 3.0;
        targetRot = Math.sin(t * 7.6) * 6.5;
      } else if (s.poseMode === 'jump_happy') {
        const hop = Math.abs(Math.sin(t * 6.8));
        targetY = -hop * 12;
        targetRot = Math.sin(t * 3.4) * 4.5;
        targetScaleX = 1 - hop * 0.05;
        targetScaleY = 1 + hop * 0.06;
      } else if (s.poseMode === 'peek_shy') {
        targetY = 2 + Math.sin(t * 2.0) * 1.2;
        targetRot = -8 + Math.sin(t * 2.6) * 3.5;
        targetScaleX = 0.97;
      } else if (s.poseMode === 'spin_heart') {
        targetY = -Math.abs(Math.sin(t * 4.8)) * 6.5;
        targetRot = Math.sin(t * 4.8) * 11;
        targetScaleX = Math.cos(t * 4.2) >= 0 ? 1 : -1;
        targetScaleY = 1.03;
      } else if (s.poseMode === 'nap_curl') {
        targetY = 10 + Math.sin(t * 1.1) * 0.8;
        targetRot = 11 + Math.sin(t * 1.1) * 1.1;
        targetScaleX = 1.04;
        targetScaleY = 0.91;
      } else if (s.poseMode === 'stretch') {
        const str = 0.5 + 0.5 * Math.sin(t * 2.2);
        targetY = -5.5 * str;
        targetScaleX = 0.94;
        targetScaleY = 1.08 * (1 + str * 0.04);
      } else if (s.strideMode === 'peeking') {
        targetY = Math.sin(t * 1.8) * 1.3;
        targetRot = 9 + Math.sin(t * 1.2) * 1.4;
      } else if (s.strideMode === 'walk' || s.strideMode === 'run_in' || s.strideMode === 'run_out') {
        const speed = s.strideMode === 'walk' ? 8.8 : 12.2;
        targetY = -Math.abs(Math.sin(t * speed)) * 4.2;
        targetRot = Math.sin(t * speed) * 3.0;
        targetScaleX = 1 + Math.sin(t * speed * 2) * 0.015;
        targetScaleY = 1 - Math.sin(t * speed * 2) * 0.015;
      } else if (s.isSpeaking || s.action === 'pat_head') {
        targetY = -Math.abs(Math.sin(t * 7.8)) * 2.1;
        targetRot = Math.sin(t * 4.2) * 2.8;
      } else if (s.isSleeping) {
        targetY = 2.5 + Math.sin(t * 1.0) * 1.0;
        targetRot = 4 + Math.sin(t * 1.0) * 1.5;
      } else if (s.emotion === 'angry') {
        targetRot = -3.2 + Math.sin(t * 14) * 0.9;
      } else if (s.emotion === 'frown') {
        targetRot = -2.4;
        targetY = 2.0 + Math.sin(t * 1.5) * 0.8;
      } else if (s.emotion === 'cold') {
        targetRot = 0.8;
        targetScaleY = 1.015;
      } else if (s.emotion === 'sad') {
        targetY = 3.2 + Math.sin(t * 1.2) * 0.8;
        targetRot = -3.6;
        targetScaleY = 0.96;
      } else if (s.emotion === 'surprised') {
        targetY = -4.0 + Math.sin(t * 5.2) * 1.1;
        targetScaleX = 1.02;
        targetScaleY = 1.04;
      } else if (s.emotion === 'smirk') {
        targetRot = 3.8 + Math.sin(t * 1.8) * 1.4;
      } else if (s.emotion === 'shy' || s.emotion === 'deep_blush') {
        targetRot = -4.2 + Math.sin(t * 2.4) * 1.8;
        targetY = s.emotion === 'deep_blush' ? Math.sin(t * 4.2) * 1.9 : 1.4 + Math.sin(t * 1.8) * 1.1;
      } else if (s.emotion === 'closed_smile' || s.emotion === 'closed_blush_smile') {
        targetRot = Math.sin(t * 1.65) * 2.2;
        targetY = Math.sin(t * 2.2) * 1.6;
      }

      const ease = 1 - Math.exp(-11.5 * dt);
      s.smoothY += (targetY - s.smoothY) * ease;
      s.smoothRot += (targetRot - s.smoothRot) * ease;
      s.smoothScaleX += (targetScaleX - s.smoothScaleX) * ease;
      s.smoothScaleY += (targetScaleY - s.smoothScaleY) * ease;

      if (rigRef.current) {
        const flip = s.facing === -1 ? -1 : 1;
        rigRef.current.style.transformOrigin = s.isDragging
          ? '50% 34%'
          : currentlyInBox
          ? '50% 72%'
          : '50% 88%';
        rigRef.current.style.transform = `translate3d(0, ${s.smoothY.toFixed(
          2
        )}px, 0) rotate(${s.smoothRot.toFixed(2)}deg) scale(${(flip * s.smoothScaleX).toFixed(
          3
        )}, ${s.smoothScaleY.toFixed(3)})`;
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const showDeepBlush = emotion === 'deep_blush';
  const showStrongBlush =
    emotion === 'blush' ||
    emotion === 'shy' ||
    emotion === 'deep_blush' ||
    emotion === 'closed_blush_smile' ||
    action === 'pat_head' ||
    poseMode === 'spin_heart' ||
    poseMode === 'jump_happy';
  const showAngry = emotion === 'angry';
  const showFrown = emotion === 'frown';
  const showCold = emotion === 'cold';
  const showSurprised = emotion === 'surprised';
  const showSadEmotion = emotion === 'sad' || isCrying;
  const showSmirk = emotion === 'smirk';
  const showWarmSmile = emotion === 'smile' || emotion === 'closed_smile';
  const showSleep = isSleeping || poseMode === 'nap_curl';
  const showSparkle =
    poseMode === 'wave' ||
    poseMode === 'jump_happy' ||
    poseMode === 'stretch' ||
    showSmirk ||
    showWarmSmile;
  const showProneShadow =
    (poseMode === 'lie_paws' || poseMode === 'nap_curl' || poseMode === 'sit') &&
    !isDragging &&
    strideMode === 'idle';

  return (
    <div
      className={`${className} relative select-none pointer-events-none bg-transparent flex items-center justify-center overflow-visible`}
      aria-label="Load 桌宠"
    >
      {showBox && <CardboardBoxBack />}

      {showProneShadow && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[4%] left-[18%] right-[18%] h-2.5 rounded-full bg-black/14 blur-[2px] z-0"
        />
      )}

      {/* When inside the box, gently clip bottom torso behind the front rim */}
      <div
        className={`relative w-full h-full flex items-center justify-center z-10 ${
          showBox ? 'overflow-hidden' : 'overflow-visible'
        }`}
        style={
          showBox
            ? {
                clipPath: 'polygon(0% 0%, 100% 0%, 100% 72%, 0% 72%)',
              }
            : undefined
        }
      >
        <div
          ref={rigRef}
          className="relative w-full h-full bg-transparent flex items-center justify-center will-change-transform"
        >
          <img
            src="/assets/sprites/chibi_load_pixel.png"
            alt="Load 像素桌宠"
            draggable={false}
            style={{ imageRendering: 'pixelated' }}
            className="w-[96%] h-[96%] object-contain object-bottom select-none pointer-events-none drop-shadow-[0_4px_8px_rgba(0,0,0,0.18)]"
          />
          {/* Subtle rosy cheek flush synced to Companion blush/shy expressions */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute top-[56.5%] left-[25.5%] w-2.5 h-1 rounded-full bg-rose-400/65 blur-[1px] transition-opacity duration-300 ${
              showStrongBlush && !isDizzy ? (showDeepBlush ? 'opacity-95' : 'opacity-70') : 'opacity-0'
            }`}
          />
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute top-[56.5%] right-[25.5%] w-2.5 h-1 rounded-full bg-rose-400/65 blur-[1px] transition-opacity duration-300 ${
              showStrongBlush && !isDizzy ? (showDeepBlush ? 'opacity-95' : 'opacity-70') : 'opacity-0'
            }`}
          />
        </div>
      </div>

      {showBox && <CardboardBoxFront />}

      {/* Pixel-Art Emotion Badges Outside Sprite (strictly non-overlapping anchor slots) */}
      {(() => {
        const isGlasses = pixelDecor === 'thug_glasses';
        const isCenterDecor =
          pixelDecor === 'three_hearts' ||
          pixelDecor === 'love_speech' ||
          pixelDecor === 'game_over' ||
          pixelDecor === 'dizzy_stars';
        const hasRightDecor = Boolean(pixelDecor && !isGlasses && !isCenterDecor);
        const topRightKind:
          | 'decor'
          | 'deep_blush'
          | 'blush'
          | 'surprised'
          | 'frown'
          | 'cold'
          | 'sleep'
          | null = isDizzy
          ? null
          : hasRightDecor
          ? 'decor'
          : showDeepBlush
          ? 'deep_blush'
          : showStrongBlush
          ? 'blush'
          : showSurprised
          ? 'surprised'
          : showFrown
          ? 'frown'
          : showCold
          ? 'cold'
          : showSleep
          ? 'sleep'
          : null;
        const topLeftKind: 'angry' | 'sparkle' | null = isDizzy
          ? null
          : showAngry
          ? 'angry'
          : showSparkle && !showSadEmotion && topRightKind !== 'blush' && topRightKind !== 'deep_blush'
          ? 'sparkle'
          : null;

        return (
          <>
            {isDizzy && (
              <div className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1">
                <div className="animate-dizzy-orbit">
                  <PixelDeskDecor kind="dizzy_stars" className="w-10 h-4 drop-shadow" />
                </div>
                <PixelDeskDecor kind="game_over" className="" />
              </div>
            )}

            {!isDizzy && isCenterDecor && pixelDecor && (
              <div className="pointer-events-none animate-bounce absolute -top-5 left-1/2 -translate-x-1/2 z-30 drop-shadow transition-all duration-200">
                <PixelDeskDecor
                  kind={pixelDecor}
                  className={pixelDecor === 'three_hearts' ? 'w-11 h-4' : 'w-10 h-4'}
                />
              </div>
            )}

            {!isDizzy && isGlasses && (
              <div className="pointer-events-none absolute top-[47%] left-1/2 -translate-x-1/2 z-30 drop-shadow">
                <PixelDeskDecor kind="thug_glasses" className="w-12 h-3.5" />
              </div>
            )}

            {topRightKind === 'decor' && pixelDecor && (
              <div className="pointer-events-none animate-bounce absolute -top-3.5 -right-2 z-30 drop-shadow transition-all duration-200">
                <PixelDeskDecor
                  kind={pixelDecor}
                  className={pixelDecor === 'sweat_drop' ? 'w-5 h-6' : 'w-7 h-7'}
                />
              </div>
            )}

            {topRightKind === 'deep_blush' && (
              <div className="pointer-events-none absolute -top-3 -right-1.5 z-30 animate-bounce drop-shadow transition-all duration-200">
                <PixelDeskDecor kind="three_hearts" className="w-9 h-3.5" />
              </div>
            )}

            {topRightKind === 'blush' && (
              <svg
                viewBox="0 0 9 8"
                aria-hidden="true"
                shapeRendering="crispEdges"
                className="pointer-events-none absolute -top-2 -right-0.5 z-30 w-4.5 h-4 animate-bounce drop-shadow transition-all duration-200"
              >
                <rect x="1" y="1" width="2" height="1" fill="#F43F5E" />
                <rect x="5" y="1" width="2" height="1" fill="#F43F5E" />
                <rect x="0" y="2" width="4" height="2" fill="#FB7185" />
                <rect x="4" y="2" width="4" height="2" fill="#F43F5E" />
                <rect x="1" y="4" width="6" height="1" fill="#F43F5E" />
                <rect x="2" y="5" width="4" height="1" fill="#E11D48" />
                <rect x="3" y="6" width="2" height="1" fill="#E11D48" />
                <rect x="1" y="2" width="1" height="1" fill="#FFE4E6" />
              </svg>
            )}

            {topRightKind === 'surprised' && (
              <svg
                viewBox="0 0 7 10"
                aria-hidden="true"
                shapeRendering="crispEdges"
                className="pointer-events-none absolute -top-3 right-0 z-30 w-3.5 h-5 animate-bounce drop-shadow transition-all duration-200"
              >
                <rect x="2" y="0" width="3" height="5" fill="#FACC15" />
                <rect x="3" y="1" width="1" height="3" fill="#FEF08A" />
                <rect x="2" y="7" width="3" height="2" fill="#FACC15" />
              </svg>
            )}

            {topRightKind === 'frown' && (
              <svg
                viewBox="0 0 11 9"
                aria-hidden="true"
                shapeRendering="crispEdges"
                className="pointer-events-none absolute -top-2.5 -right-0.5 z-30 w-5 h-4 drop-shadow transition-all duration-200"
              >
                <rect x="1" y="2" width="2" height="1" fill="#71717A" />
                <rect x="3" y="1" width="2" height="1" fill="#52525B" />
                <rect x="5" y="2" width="2" height="1" fill="#71717A" />
                <rect x="7" y="1" width="2" height="1" fill="#52525B" />
                <rect x="2" y="5" width="2" height="1" fill="#52525B" />
                <rect x="4" y="4" width="2" height="1" fill="#71717A" />
                <rect x="6" y="5" width="2" height="1" fill="#52525B" />
              </svg>
            )}

            {topRightKind === 'cold' && (
              <svg
                viewBox="0 0 9 9"
                aria-hidden="true"
                shapeRendering="crispEdges"
                className="pointer-events-none absolute -top-2.5 -right-0.5 z-30 w-4 h-4 drop-shadow transition-all duration-200"
              >
                <rect x="4" y="0" width="1" height="9" fill="#93C5FD" />
                <rect x="0" y="4" width="9" height="1" fill="#93C5FD" />
                <rect x="2" y="2" width="1" height="1" fill="#BAE6FD" />
                <rect x="6" y="2" width="1" height="1" fill="#BAE6FD" />
                <rect x="2" y="6" width="1" height="1" fill="#BAE6FD" />
                <rect x="6" y="6" width="1" height="1" fill="#BAE6FD" />
                <rect x="3" y="3" width="3" height="3" fill="#E0F2FE" />
              </svg>
            )}

            {topRightKind === 'sleep' && (
              <svg
                viewBox="0 0 12 9"
                aria-hidden="true"
                shapeRendering="crispEdges"
                className="pointer-events-none absolute -top-2.5 -right-1 z-30 w-5.5 h-4 drop-shadow transition-all duration-200"
              >
                <rect x="0" y="4" width="4" height="1" fill="#7C3AED" />
                <rect x="2" y="5" width="1" height="1" fill="#7C3AED" />
                <rect x="1" y="6" width="1" height="1" fill="#7C3AED" />
                <rect x="0" y="7" width="4" height="1" fill="#7C3AED" />
                <rect x="6" y="1" width="5" height="1" fill="#8B5CF6" />
                <rect x="9" y="2" width="1" height="1" fill="#8B5CF6" />
                <rect x="7" y="3" width="1" height="1" fill="#8B5CF6" />
                <rect x="6" y="4" width="5" height="1" fill="#8B5CF6" />
              </svg>
            )}

            {topLeftKind === 'angry' && (
              <svg
                viewBox="0 0 9 9"
                aria-hidden="true"
                shapeRendering="crispEdges"
                className="pointer-events-none absolute -top-2 -left-1 z-30 w-4 h-4 drop-shadow transition-all duration-200"
              >
                <rect x="1" y="2" width="2" height="1" fill="#E11D48" />
                <rect x="3" y="1" width="1" height="2" fill="#E11D48" />
                <rect x="5" y="1" width="1" height="2" fill="#E11D48" />
                <rect x="6" y="2" width="2" height="1" fill="#E11D48" />
                <rect x="1" y="6" width="2" height="1" fill="#E11D48" />
                <rect x="3" y="6" width="1" height="2" fill="#E11D48" />
                <rect x="5" y="6" width="1" height="2" fill="#E11D48" />
                <rect x="6" y="6" width="2" height="1" fill="#E11D48" />
              </svg>
            )}

            {topLeftKind === 'sparkle' && (
              <svg
                viewBox="0 0 9 9"
                aria-hidden="true"
                shapeRendering="crispEdges"
                className="pointer-events-none absolute -top-2 -left-1 z-30 w-4 h-4 animate-pulse drop-shadow transition-all duration-200"
              >
                <rect x="4" y="0" width="1" height="9" fill="#FACC15" />
                <rect x="0" y="4" width="9" height="1" fill="#FACC15" />
                <rect x="3" y="3" width="3" height="3" fill="#FEF08A" />
              </svg>
            )}

            {showSadEmotion && !isDizzy && (
              <svg
                viewBox="0 0 7 9"
                aria-hidden="true"
                shapeRendering="crispEdges"
                className="pointer-events-none absolute top-[46%] left-0.5 z-30 w-3.5 h-4.5 animate-pulse drop-shadow transition-all duration-200"
              >
                <rect x="3" y="0" width="1" height="2" fill="#38BDF8" />
                <rect x="2" y="2" width="3" height="2" fill="#38BDF8" />
                <rect x="1" y="4" width="5" height="3" fill="#0EA5E9" />
                <rect x="2" y="7" width="3" height="1" fill="#0284C7" />
                <rect x="2" y="4" width="1" height="2" fill="#BAE6FD" />
              </svg>
            )}
          </>
        );
      })()}
    </div>
  );
};
