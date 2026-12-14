import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CompanionDecor, CompanionOutfit, LoadAction, LoadEmotion } from '../../types';
import {
  LOAD_DEFAULT_SPRITE_SRC,
  LOAD_SPRITE_ASPECT_RATIO,
  pickLoadDifferentialSprite,
  preloadCoreLoadDiffSprites,
  preloadSingleLoadSprite,
  resolveSynchronizedLoadEmotion,
} from '../../data/loadExpressions';

export type TouchInteractionZone = 'pet_head' | 'poke_cheek' | 'caught_peek' | 'touch_outfit';

export interface CompanionOutfitFrame {
  id: CompanionOutfit;
  label: string;
  sprite: string;
  aspectRatio: number;
  heightPct: number;
  topOffsetPct: number;
}

export const COMPANION_CHARACTER_OUTFITS: Record<string, CompanionOutfitFrame[]> = {
  char_zuojian: [
    {
      id: 'casual',
      label: '居家服（狗狗服）',
      sprite: '/assets/aistudio/0F5673FC3F82A46D351BFFA61E54CCD6_d3a967a4.png',
      aspectRatio: 0.5929,
      heightPct: 148,
      topOffsetPct: -1,
    },
    {
      id: 'outing',
      label: '外出服（黑皮衣）',
      sprite: '/assets/aistudio/D2935F714E7CC320EF021D84A63C893C_ac688367.png',
      aspectRatio: 0.5716,
      heightPct: 152,
      topOffsetPct: -3,
    },
  ],
  char_linchuang: [
    {
      id: 'uniform',
      label: '校服（白色）',
      sprite: '/assets/aistudio/D9FDDF33497952013400C4CD1D9D0109_c9caec7e.png',
      aspectRatio: 0.6949,
      heightPct: 130,
      topOffsetPct: -4,
    },
    {
      id: 'outing',
      label: '外出服（条纹衬衫）',
      sprite: '/assets/aistudio/B3BA56DB7DD833E198DCCF664035512D_b3acb590.png',
      aspectRatio: 0.5547,
      heightPct: 155,
      topOffsetPct: -2,
    },
  ],
};

export function pickCompanionOutfitFrame(
  characterId?: string,
  outfit?: CompanionOutfit
): CompanionOutfitFrame | null {
  if (!characterId) return null;
  const list = COMPANION_CHARACTER_OUTFITS[characterId];
  if (!list || list.length === 0) return null;
  return list.find((item) => item.id === outfit) || list[0];
}

export function pickCompanionCharacterSprite(characterId?: string, outfit?: CompanionOutfit): string | null {
  return pickCompanionOutfitFrame(characterId, outfit)?.sprite ?? null;
}

export const DECOR_OPTIONS: Array<{ id: CompanionDecor; label: string }> = [
  { id: 'pure_black', label: '浅灰白渐变' },
];

export function normalizeCompanionDecor(_decor?: CompanionDecor | string): CompanionDecor {
  return 'pure_black';
}

export interface LoadDifferentialFigureProps {
  characterId?: string;
  outfit?: CompanionOutfit;
  emotion: LoadEmotion;
  action?: LoadAction;
  actionSeq?: number;
  isCharacterSpeaking?: boolean;
  characterName: string;
  replyText?: string;
  userText?: string;
  speechKey?: string;
  headAnchorRef?: React.RefObject<HTMLDivElement | null>;
  disableMotion?: boolean;
}

/**
 * Unified 2D differential sprite renderer shared by both Companion (陪伴) and Video Call (视讯).
 * Uses a persistent dual-slot decoded image crossfader so expression transitions NEVER flash white.
 */
export const LoadDifferentialFigure: React.FC<LoadDifferentialFigureProps> = ({
  characterId = 'char_load',
  outfit,
  emotion,
  action = 'none',
  actionSeq = 0,
  isCharacterSpeaking = false,
  characterName,
  replyText = '',
  userText = '',
  speechKey = '',
  headAnchorRef,
  disableMotion = false,
}) => {
  const customCharFrame = useMemo(
    () => pickCompanionOutfitFrame(characterId, outfit),
    [characterId, outfit]
  );
  const customCharSprite = customCharFrame?.sprite ?? null;
  const isCustomCharacter = Boolean(customCharSprite);
  const rigRef = useRef<HTMLDivElement>(null);
  const isSpeakingRef = useRef(isCharacterSpeaking);
  isSpeakingRef.current = isCharacterSpeaking;

  const actionPulseRef = useRef<{ kind: LoadAction; at: number }>({ kind: 'none', at: 0 });
  useEffect(() => {
    if (action && action !== 'none') {
      actionPulseRef.current = { kind: action, at: performance.now() };
    }
  }, [action, actionSeq]);

  useEffect(() => {
    if (!isCustomCharacter) {
      preloadCoreLoadDiffSprites();
    } else if (customCharSprite) {
      void preloadSingleLoadSprite(customCharSprite);
    }
  }, [isCustomCharacter, customCharSprite]);

  const currentReplyText = replyText || '';
  const syncedEmotion = useMemo(() => {
    const trimmed = currentReplyText.trim();
    if (!trimmed) return emotion;
    return resolveSynchronizedLoadEmotion({
      replyText: trimmed,
      llmEmotion: emotion,
    });
  }, [emotion, currentReplyText]);

  const stableSeedKey = `${syncedEmotion}::${speechKey || ''}`;

  const targetSpriteSrc = useMemo(() => {
    if (customCharSprite) return customCharSprite;
    return (
      pickLoadDifferentialSprite({
        emotion: syncedEmotion,
        isSpeaking: isCharacterSpeaking,
        mouthOpenPhase: isCharacterSpeaking,
        replyText: currentReplyText,
        userText,
        seedKey: stableSeedKey,
      }).src || LOAD_DEFAULT_SPRITE_SRC
    );
  }, [customCharSprite, syncedEmotion, isCharacterSpeaking, currentReplyText, userText, stableSeedKey]);

  const initialSrc = targetSpriteSrc;
  const [slotSrcs, setSlotSrcs] = useState<[string, string]>([initialSrc, initialSrc]);
  const [activeSlot, setActiveSlot] = useState<0 | 1>(0);
  const [incomingSlot, setIncomingSlot] = useState<0 | 1 | null>(null);
  const [incomingVisible, setIncomingVisible] = useState(false);

  const slotSrcsRef = useRef(slotSrcs);
  slotSrcsRef.current = slotSrcs;
  const activeSlotRef = useRef(activeSlot);
  activeSlotRef.current = activeSlot;
  const fadeTimerRef = useRef<number | null>(null);
  const swapRequestIdRef = useRef(0);

  useEffect(() => {
    return () => {
      if (fadeTimerRef.current) {
        window.clearTimeout(fadeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const nextSrc = targetSpriteSrc;
    const currentSrc = slotSrcsRef.current[activeSlotRef.current];
    if (nextSrc === currentSrc) return;

    const reqId = ++swapRequestIdRef.current;
    let cancelled = false;

    void preloadSingleLoadSprite(nextSrc).then(() => {
      if (cancelled || reqId !== swapRequestIdRef.current) return;
      const curActive = activeSlotRef.current;
      if (slotSrcsRef.current[curActive] === nextSrc) return;

      const nextSlot: 0 | 1 = curActive === 0 ? 1 : 0;
      if (fadeTimerRef.current) {
        window.clearTimeout(fadeTimerRef.current);
        fadeTimerRef.current = null;
      }

      setSlotSrcs((prev) =>
        nextSlot === 0 ? [nextSrc, prev[1]] : [prev[0], nextSrc]
      );
      setIncomingSlot(nextSlot);
      setIncomingVisible(false);

      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          if (cancelled || reqId !== swapRequestIdRef.current) return;
          setIncomingVisible(true);
          fadeTimerRef.current = window.setTimeout(() => {
            if (cancelled || reqId !== swapRequestIdRef.current) return;
            setActiveSlot(nextSlot);
            setIncomingSlot(null);
            setIncomingVisible(false);
            fadeTimerRef.current = null;
          }, 190);
        });
      });
    });

    return () => {
      cancelled = true;
    };
  }, [targetSpriteSrc]);

  // Subtle natural breathing + reaction micro-motion
  useEffect(() => {
    if (disableMotion && !isCustomCharacter) {
      if (rigRef.current) {
        rigRef.current.style.transform = 'none';
      }
      return;
    }
    let rafId = 0;
    const startMs = performance.now();

    const tick = (now: number) => {
      const t = (now - startMs) / 1000;
      let dy = Math.sin(t * 1.45) * 1.4 + (isSpeakingRef.current ? Math.sin(t * 3.1) * 0.45 : 0);
      let rot = Math.sin(t * 0.65) * 0.3;
      let scale = 1;

      const elapsedAct = (now - actionPulseRef.current.at) / 1000;
      if (elapsedAct >= 0 && elapsedAct < 1.1 && actionPulseRef.current.kind !== 'none') {
        const env = Math.sin((elapsedAct / 1.1) * Math.PI);
        const k = actionPulseRef.current.kind;
        if (k === 'head_tilt') rot += env * 1.15;
        else if (k === 'lean_in') scale += env * 0.016;
        else if (k === 'pat_head') dy -= env * 2.2;
        else if (k === 'relax_sigh' || k === 'stretch') dy += env * 1.8;
      }

      if (rigRef.current) {
        rigRef.current.style.transform = `translate3d(0px, ${dy.toFixed(2)}px, 0) rotate(${rot.toFixed(
          3
        )}deg) scale(${scale.toFixed(4)})`;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [disableMotion, isCustomCharacter]);

  const getSlotStyle = (slot: 0 | 1): React.CSSProperties => {
    const isCurrentBase = activeSlot === slot;
    const isFadingIn = incomingSlot === slot;
    if (isFadingIn) {
      return {
        zIndex: 20,
        opacity: incomingVisible ? 1 : 0,
        transition: 'opacity 180ms ease-out',
        willChange: 'opacity',
      };
    }
    if (isCurrentBase) {
      return {
        zIndex: 10,
        opacity: 1,
        transition: 'none',
      };
    }
    return {
      zIndex: 0,
      opacity: 0,
      transition: 'none',
    };
  };

  return (
    <div
      style={
        customCharFrame
          ? {
              height: `${customCharFrame.heightPct}%`,
              top: `${customCharFrame.topOffsetPct}%`,
            }
          : undefined
      }
      className={`relative flex items-start justify-center pointer-events-none ${
        customCharFrame ? '' : 'h-[156%] pt-[3%]'
      }`}
    >
      <div
        ref={rigRef}
        style={{
          aspectRatio: String(
            customCharFrame ? customCharFrame.aspectRatio : LOAD_SPRITE_ASPECT_RATIO
          ),
          transform: disableMotion && !isCustomCharacter ? 'none' : undefined,
        }}
        className={`relative h-full max-w-none origin-top pointer-events-auto${
          disableMotion && !isCustomCharacter ? '' : ' will-change-transform'
        }`}
      >
        <div ref={headAnchorRef} className="relative w-full h-full">
          <img
            src={slotSrcs[0]}
            alt={activeSlot === 0 ? characterName : ''}
            aria-hidden={activeSlot !== 0}
            draggable={false}
            decoding="sync"
            referrerPolicy="no-referrer"
            style={getSlotStyle(0)}
            className={`absolute inset-0 w-full h-full object-contain object-top select-none pointer-events-none ${
              isCustomCharacter ? 'mix-blend-multiply' : ''
            }`}
          />
          <img
            src={slotSrcs[1]}
            alt={activeSlot === 1 ? characterName : ''}
            aria-hidden={activeSlot !== 1}
            draggable={false}
            decoding="sync"
            referrerPolicy="no-referrer"
            style={getSlotStyle(1)}
            className={`absolute inset-0 w-full h-full object-contain object-top select-none pointer-events-none ${
              isCustomCharacter ? 'mix-blend-multiply' : ''
            }`}
          />
        </div>
      </div>
    </div>
  );
};

interface LoadLive2DStageProps {
  characterId?: string;
  outfit?: CompanionOutfit;
  decor: CompanionDecor;
  emotion: LoadEmotion;
  action: LoadAction;
  actionSeq: number;
  isTypingByUser: boolean;
  isCharacterSpeaking: boolean;
  characterName: string;
  replyText?: string;
  userText?: string;
  speechKey?: string;
  onInteract: (zone: TouchInteractionZone) => void;
}

const DecoratedBackdrop: React.FC<{ decor: CompanionDecor }> = () => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0"
      style={{
        background:
          'linear-gradient(180deg, #ffffff 0%, #f4f5f7 48%, #e4e6eb 82%, #d5d8e0 100%)',
      }}
    />
  );
};

export const LoadLive2DStage: React.FC<LoadLive2DStageProps> = ({
  characterId = 'char_load',
  outfit,
  decor,
  emotion,
  action,
  actionSeq,
  isCharacterSpeaking,
  characterName,
  replyText,
  userText,
  speechKey,
  onInteract,
}) => {
  const headAnchorRef = useRef<HTMLDivElement>(null);
  const lastTapRef = useRef<{ time: number; x: number; y: number }>({ time: 0, x: 0, y: 0 });
  const warmthTimerRef = useRef<number | null>(null);
  const [showPatWarmth, setShowPatWarmth] = useState(false);

  useEffect(() => {
    if (action === 'pat_head') {
      setShowPatWarmth(true);
      const t = window.setTimeout(() => setShowPatWarmth(false), 2200);
      return () => window.clearTimeout(t);
    }
  }, [action, actionSeq]);

  useEffect(() => {
    return () => {
      if (warmthTimerRef.current) {
        window.clearTimeout(warmthTimerRef.current);
      }
    };
  }, []);

  const classifyTouchZone = (clientY: number): TouchInteractionZone => {
    const rect = headAnchorRef.current?.getBoundingClientRect();
    if (!rect) return 'touch_outfit';
    const relY = (clientY - rect.top) / rect.height;
    if (relY < 0.16) return 'pet_head';
    if (relY < 0.265) return 'poke_cheek';
    return 'touch_outfit';
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = headAnchorRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;

    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;
    const hitHead = relX >= 0.3 && relX <= 0.7 && relY >= 0.02 && relY <= 0.28;
    const hitTorso = relX >= 0.22 && relX <= 0.78 && relY > 0.28 && relY <= 0.74;
    if (!hitHead && !hitTorso) {
      return;
    }

    const nowMs = Date.now();
    const prevTap = lastTapRef.current;
    const isDoubleTap =
      nowMs - prevTap.time <= 380 && Math.hypot(e.clientX - prevTap.x, e.clientY - prevTap.y) <= 44;
    if (!isDoubleTap) {
      lastTapRef.current = { time: nowMs, x: e.clientX, y: e.clientY };
      return;
    }
    lastTapRef.current = { time: 0, x: 0, y: 0 };

    const zone = classifyTouchZone(e.clientY);
    if (zone === 'pet_head') {
      setShowPatWarmth(true);
      if (warmthTimerRef.current) window.clearTimeout(warmthTimerRef.current);
      warmthTimerRef.current = window.setTimeout(() => {
        setShowPatWarmth(false);
        warmthTimerRef.current = null;
      }, 1800);
    }

    onInteract(zone);
  };

  return (
    <div
      onPointerDown={handlePointerDown}
      className="relative w-full h-full flex items-start justify-center overflow-hidden touch-none cursor-pointer"
    >
      <DecoratedBackdrop decor={decor} />

      {showPatWarmth && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[6%] left-[24%] right-[24%] z-20 flex justify-center"
        >
          <div
            className="w-28 h-12 rounded-full blur-xl opacity-75"
            style={{
              background:
                'radial-gradient(circle, rgba(245,194,142,0.5) 0%, rgba(244,174,146,0.2) 60%, transparent 100%)',
            }}
          />
        </div>
      )}

      <LoadDifferentialFigure
        characterId={characterId}
        outfit={outfit}
        emotion={emotion}
        action={action}
        actionSeq={actionSeq}
        isCharacterSpeaking={isCharacterSpeaking}
        characterName={characterName}
        replyText={replyText}
        userText={userText}
        speechKey={speechKey}
        headAnchorRef={headAnchorRef}
        disableMotion
      />
    </div>
  );
};
