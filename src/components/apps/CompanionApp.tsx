import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  Volume2,
  VolumeX,
  MessageSquareText,
  Send,
  AlertCircle,
  Camera,
  Image as ImageIcon,
  SwitchCamera,
  Trash2,
  X,
  Smartphone,
  Copy,
  Check,
  Share,
  Guitar,
  Palette,
  Shirt,
  Lock,
} from 'lucide-react';
import { applyPwaModeHeadTags, usePWAInstall } from '../../hooks/usePWAInstall';
import {
  BlockedChannelsState,
  BrowserHistoryItem,
  CharacterCard,
  ChatMessage,
  CompanionArchiveNotice,
  CompanionDecor,
  CompanionOutfit,
  ContactsMessage,
  EngineConfig,
  LoadAction,
  LoadEmotion,
  MemoryItem,
  PhoneAppId,
  UserLocationSnapshot,
  UserPersona,
  VoicePreset,
  WeatherSnapshot,
  WorldbookEntry,
} from '../../types';
import {
  buildRoleplayPrompt,
  cleanStrictSpokenText,
  normalizeLiteralEscapes,
  splitActionAndSpokenDialogue,
  splitJaPauseSegments,
  splitSpokenPauseSegments,
} from '../../utils/promptBuilder';
import { postChatJsonWithFallback, readJsonSafe, toCustomApiPayload } from '../../utils/apiClient';
import { compressImageFile } from '../../utils/imageCompress';
import { playTypewriterTick, playWechatSendChime } from '../../utils/sound';
import {
  playLoadJapaneseVoice,
  prefetchLoadJapaneseVoice,
  stopLoadVoice,
  unlockVoicePlayback,
} from '../../utils/tts';
import { PhoneStatusBar } from '../PhoneStatusBar';
import { MoodStatusBar } from '../MoodStatusBar';
import {
  COMPANION_CHARACTER_OUTFITS,
  LoadLive2DStage,
  TouchInteractionZone,
  normalizeCompanionDecor,
} from './LoadLive2DStage';
import { GuitarActivityModal, GuitarSessionMode } from './GuitarActivityModal';
import { DrawingCanvasModal } from './DrawingCanvasModal';
import { normalizeVnEmotion } from '../../data/loadPatchManifest';
import {
  isEmotionValenceCompatible,
  pickLoadDifferentialSprite,
  planReplySegmentEmotions,
  resolveSynchronizedLoadEmotion,
} from '../../data/loadExpressions';

interface CompanionAppProps {
  timeText: string;
  characters?: CharacterCard[];
  activeCharacter: CharacterCard;
  onSelectCharacter?: (id: string) => void;
  companionOutfit?: CompanionOutfit;
  onChangeOutfit?: (outfit: CompanionOutfit) => void;
  removedCharIds?: string[];
  archiveNotice?: CompanionArchiveNotice | null;
  onDismissArchiveNotice?: () => void;
  crossCharacterLogs?: string;
  rivalInteractionHeat?: number;
  onRivalActivityTurn?: (charId: string, text?: string, weight?: number) => void;
  onLoadArchiveAction?: (action: 'remove' | 'restore') => void;
  userPersona: UserPersona;
  worldbook: WorldbookEntry[];
  memories: MemoryItem[];
  engine: EngineConfig;
  decor: CompanionDecor;
  defaultEmotion: LoadEmotion;
  companionMessages: ChatMessage[];
  weatherSnapshot?: WeatherSnapshot;
  gpsLocation?: UserLocationSnapshot;
  autoPlayVoice?: boolean;
  onToggleAutoPlayVoice?: () => void;
  onBack: () => void;
  onChangeDecor: (decor: CompanionDecor) => void;
  onChangeDefaultEmotion: (emotion: LoadEmotion) => void;
  onChangeVoicePreset?: (preset: VoicePreset) => void;
  onUpdateMessages: (next: ChatMessage[]) => void;
  onStartCall?: (mode: 'video' | 'audio') => void;
  onLockApp?: (appId: PhoneAppId, reason: string) => void;
  onCharBuyMallGift?: (query: string) => void;
  onCharOrderTakeout?: (query: string) => void;
  onCharIncomingCall?: (mode: 'video' | 'audio', openingLine: string) => void;
  onTriggerAngryIntrusion?: (line: string) => void;
  moodScore?: number;
  onUserSpoke?: (userText?: string) => void;
  onOpenLocks?: () => void;
  wechatMessages?: ChatMessage[];
  callMessages?: ChatMessage[];
  internalRollingMemory?: string;
  contactsMessages?: ContactsMessage[];
  browserHistory?: BrowserHistoryItem[];
  blockedChannels?: BlockedChannelsState;
  isStandaloneCompanionEntry?: boolean;
  userBirthday?: string;
  onSavePhotoToLoadAlbum?: (url: string, caption?: string) => void;
}

const HEAD_PAT_VARIETY_THEMES = [
  '耳尖发热装作镇定反客为主',
  '顺势偏头往掌心里轻蹭，顺便抱怨你手有点凉',
  '小声哼了一声，说只有你能这样碰他头发',
  '把你手腕反握住，问是不是刚惹了什么祸才来哄他',
  '提起之前梦里和猫耳有关的小事反过来逗你',
  '顺着你的指尖垂眼笑了一下，要你今晚哪也不准去',
  '一边让你摸，一边拿刚看到的天气或夜宵顺便叮嘱你两句',
  '反问你摸完之后打算怎么补偿他今天的等待',
  '装作很受用其实尾巴都要翘起来，提醒你手别停下',
  '故意靠近半步，说刚刚其实一直在看着屏幕那头的你',
];

function getCompanionDraftKey(characterId: string): string {
  return `companion_unsent_draft_v1_${characterId}`;
}

function readCompanionDraft(characterId: string): string {
  try {
    return localStorage.getItem(getCompanionDraftKey(characterId)) || '';
  } catch {
    return '';
  }
}

function writeCompanionDraft(characterId: string, value: string): void {
  try {
    const key = getCompanionDraftKey(characterId);
    if (value.trim().length > 0) {
      localStorage.setItem(key, value);
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // ignore
  }
}

export const CompanionApp: React.FC<CompanionAppProps> = ({
  timeText,
  characters,
  activeCharacter,
  onSelectCharacter,
  companionOutfit = 'casual',
  onChangeOutfit,
  removedCharIds = [],
  archiveNotice = null,
  onDismissArchiveNotice,
  crossCharacterLogs = '',
  rivalInteractionHeat = 0,
  onRivalActivityTurn,
  onLoadArchiveAction,
  userPersona,
  worldbook,
  memories,
  engine,
  decor,
  defaultEmotion,
  companionMessages,
  weatherSnapshot,
  gpsLocation,
  autoPlayVoice = true,
  onToggleAutoPlayVoice,
  onBack,
  onUpdateMessages,
  onLockApp,
  onCharBuyMallGift,
  onCharOrderTakeout,
  onCharIncomingCall,
  onTriggerAngryIntrusion,
  moodScore,
  onUserSpoke,
  onOpenLocks,
  wechatMessages = [],
  callMessages = [],
  internalRollingMemory = '',
  contactsMessages = [],
  browserHistory = [],
  blockedChannels,
  isStandaloneCompanionEntry = false,
  userBirthday,
  onSavePhotoToLoadAlbum,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [copiedCompanionLink, setCopiedCompanionLink] = useState(false);
  const [installTip, setInstallTip] = useState('');
  const [guitarModalOpen, setGuitarModalOpen] = useState(false);
  const [drawingModalOpen, setDrawingModalOpen] = useState(false);
  const [localArchiveHint, setLocalArchiveHint] = useState('');

  const [input, setInput] = useState(() => readCompanionDraft(activeCharacter.id));
  const [isReplying, setIsReplying] = useState(false);
  const [isSpeakingLip, setIsSpeakingLip] = useState(false);
  const [isLoadingVoice, setIsLoadingVoice] = useState(false);
  const [isPlayingVoice, setIsPlayingVoice] = useState(false);
  const [voiceErrorMsg, setVoiceErrorMsg] = useState('');
  const [errorBanner, setErrorBanner] = useState('');
  const [failedSnapshot, setFailedSnapshot] = useState<ChatMessage[] | null>(null);
  const [failedCue, setFailedCue] = useState<string | undefined>(undefined);
  const [failedIsProactive, setFailedIsProactive] = useState(false);
  const [failedPhoto, setFailedPhoto] = useState<{
    base64: string;
    mimeType: string;
    imageCue?: string;
  } | null>(null);
  const [pendingPhoto, setPendingPhoto] = useState<{
    dataUrl: string;
    base64: string;
    mimeType: string;
  } | null>(null);
  const [sentPhotoPreview, setSentPhotoPreview] = useState<string | null>(null);
  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const [albumPickerOpen, setAlbumPickerOpen] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [clearChoiceOpen, setClearChoiceOpen] = useState(false);
  const [selectDeleteMode, setSelectDeleteMode] = useState(false);
  const [selectedDeleteIds, setSelectedDeleteIds] = useState<string[]>([]);
  const historyEndRef = useRef<HTMLDivElement | null>(null);
  const cameraVideoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const cameraCaptureInputRef = useRef<HTMLInputElement | null>(null);
  const albumInputRef = useRef<HTMLInputElement | null>(null);

  const [currentEmotion, setCurrentEmotion] = useState<LoadEmotion>(() =>
    normalizeVnEmotion(defaultEmotion)
  );
  const [currentAction, setCurrentAction] = useState<LoadAction>('none');
  const [actionSeq, setActionSeq] = useState(0);

  const [stageSpeech, setStageSpeech] = useState<{
    id: string;
    segments: string[];
    jaSegments?: string[];
    activeIndex: number;
    actionText?: string;
  } | null>(null);
  const [visibleSpeechChars, setVisibleSpeechChars] = useState(0);
  const speechTypeTimerRef = useRef<number | null>(null);

  const lastUserSpeechRef = useRef<string>('');
  const committedUserSpeechRef = useRef<string>('');
  const recentUtterancesRef = useRef<string[]>([]);
  const patCountRef = useRef<number>(0);

  const lipTimerRef = useRef<number | null>(null);
  const playbackSeqRef = useRef<number>(0);
  const activeChatAbortRef = useRef<AbortController | null>(null);
  const unmountedRef = useRef<boolean>(false);
  const autoPlayVoiceRef = useRef<boolean>(autoPlayVoice);
  autoPlayVoiceRef.current = autoPlayVoice;

  const companionMessagesRef = useRef<ChatMessage[]>(companionMessages);
  companionMessagesRef.current = companionMessages;

  const activeCharIdRef = useRef<string>(activeCharacter.id);
  const inputValueRef = useRef<string>(input);
  inputValueRef.current = input;
  const isComposingRef = useRef<boolean>(false);
  const isInputFocusedRef = useRef<boolean>(false);
  const inputActivelyHeldRef = useRef<boolean>(false);
  const pendingUserReplyRef = useRef<boolean>(false);
  const pendingBatchBaseSnapshotRef = useRef<ChatMessage[] | null>(null);
  const pendingBatchTextsRef = useRef<string[]>([]);
  const pendingBatchPhotoRef = useRef<{
    dataUrl: string;
    base64: string;
    mimeType: string;
  } | null>(null);
  const lastSentAtRef = useRef<number>(0);
  const replyDelayTimerRef = useRef<number | null>(null);

  const lastActivityAtRef = useRef<number>(Date.now());
  const nextProactiveDelayRef = useRef<number>(140000 + Math.random() * 80000);
  const consecutiveProactiveRef = useRef<number>(0);

  const normalizedDecor = normalizeCompanionDecor(decor);

  const charMessages = useMemo(
    () =>
      companionMessages.filter(
        (m) => m.characterId === activeCharacter.id && !String(m.id || '').startsWith('roam_')
      ),
    [companionMessages, activeCharacter.id]
  );

  const latestCharacterMsg = useMemo(
    () => [...charMessages].reverse().find((m) => m.sender === 'character') || null,
    [charMessages]
  );

  useEffect(() => {
    if (!historyOpen) return;
    const raf = window.requestAnimationFrame(() => {
      historyEndRef.current?.scrollIntoView({ block: 'end' });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [historyOpen, charMessages.length]);

  const rememberUtterance = (line: string) => {
    const clean = line.trim();
    if (!clean) return;
    recentUtterancesRef.current = [...recentUtterancesRef.current.slice(-17), clean];
  };

  const stopTypeStepper = () => {
    if (speechTypeTimerRef.current) {
      window.clearInterval(speechTypeTimerRef.current);
      speechTypeTimerRef.current = null;
    }
  };

  const startTypeStepper = (
    speechId: string,
    activeIndex: number,
    segText: string,
    durMs?: number
  ) => {
    stopTypeStepper();
    const total = segText.length;
    if (total <= 0) {
      setVisibleSpeechChars(0);
      return;
    }
    const startChars = Math.min(total, 2);
    setVisibleSpeechChars(startChars);
    playTypewriterTick(0);
    if (total <= startChars) return;

    const remaining = total - startChars;
    const targetRevealMs = durMs
      ? Math.min(2200, Math.max(260, Math.round(durMs * 0.7)))
      : Math.min(920, Math.max(200, remaining * 22));
    const charsPerStep = remaining > 42 && !durMs ? 2 : 1;
    const steps = Math.max(1, Math.ceil(remaining / charsPerStep));
    const stepMs = Math.max(14, Math.min(90, Math.floor(targetRevealMs / steps)));
    speechTypeTimerRef.current = window.setInterval(() => {
      setStageSpeech((curr) => {
        if (!curr || curr.id !== speechId || curr.activeIndex !== activeIndex) {
          stopTypeStepper();
          return curr;
        }
        return curr;
      });
      setVisibleSpeechChars((prev) => {
        if (prev >= total) {
          stopTypeStepper();
          return prev;
        }
        const next = Math.min(total, prev + charsPerStep);
        playTypewriterTick(next - 1);
        if (next >= total) {
          stopTypeStepper();
        }
        return next;
      });
    }, stepMs);
  };

  useEffect(() => {
    const prevCharId = activeCharIdRef.current;
    if (prevCharId !== activeCharacter.id) {
      writeCompanionDraft(prevCharId, inputValueRef.current);
      if (
        pendingBatchBaseSnapshotRef.current !== null &&
        (pendingUserReplyRef.current || activeChatAbortRef.current !== null)
      ) {
        onUpdateMessages(pendingBatchBaseSnapshotRef.current);
        const restored = [pendingBatchTextsRef.current.join(' ').trim(), inputValueRef.current.trim()]
          .filter(Boolean)
          .join(' ')
          .trim();
        if (restored) writeCompanionDraft(prevCharId, restored);
      }
      pendingBatchBaseSnapshotRef.current = null;
      pendingBatchTextsRef.current = [];
      pendingBatchPhotoRef.current = null;
      pendingUserReplyRef.current = false;
      activeChatAbortRef.current?.abort();
      activeChatAbortRef.current = null;

      activeCharIdRef.current = activeCharacter.id;
      const nextDraft = readCompanionDraft(activeCharacter.id);
      inputValueRef.current = nextDraft;
      setInput(nextDraft);
    }

    unmountedRef.current = false;
    playbackSeqRef.current += 1;
    stopLoadVoice();
    stopTypeStepper();
    setStageSpeech(null);
    setVisibleSpeechChars(0);
    setIsPlayingVoice(false);
    setIsLoadingVoice(false);
    setIsSpeakingLip(false);
    if (charMessages.length === 0) {
      setCurrentEmotion('neutral');
    } else {
      const lastChar = [...charMessages].reverse().find((m) => m.sender === 'character');
      const lastUsr = [...charMessages].reverse().find((m) => m.sender === 'user');
      lastUserSpeechRef.current = lastUsr?.text || '';
      committedUserSpeechRef.current = lastUsr?.text || '';
      setCurrentEmotion(
        lastChar?.text
          ? resolveSynchronizedLoadEmotion({
              userText: lastUsr?.text,
              replyText: lastChar.text,
              llmEmotion: lastChar.emotion,
            })
          : normalizeVnEmotion(lastChar?.emotion)
      );
      recentUtterancesRef.current = charMessages
        .filter((m) => m.sender === 'character')
        .slice(-10)
        .map((m) => m.text);
    }
    lastActivityAtRef.current = Date.now();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCharacter.id]);

  useEffect(() => {
    return () => {
      unmountedRef.current = true;
      const charId = activeCharIdRef.current;
      if (
        pendingBatchBaseSnapshotRef.current !== null &&
        (pendingUserReplyRef.current || activeChatAbortRef.current !== null)
      ) {
        onUpdateMessages(pendingBatchBaseSnapshotRef.current);
        const mergedUnsent = [
          pendingBatchTextsRef.current.join(' ').trim(),
          inputValueRef.current.trim(),
        ]
          .filter(Boolean)
          .join(' ')
          .trim();
        writeCompanionDraft(charId, mergedUnsent);
        pendingBatchBaseSnapshotRef.current = null;
        pendingBatchTextsRef.current = [];
        pendingBatchPhotoRef.current = null;
      } else {
        writeCompanionDraft(charId, inputValueRef.current);
      }

      playbackSeqRef.current += 1;
      activeChatAbortRef.current?.abort();
      if (replyDelayTimerRef.current) clearTimeout(replyDelayTimerRef.current);
      stopLoadVoice();
      if (lipTimerRef.current) clearTimeout(lipTimerRef.current);
      stopTypeStepper();
      if (cameraStreamRef.current) {
        cameraStreamRef.current.getTracks().forEach((t) => t.stop());
        cameraStreamRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const markUserActivity = () => {
    lastActivityAtRef.current = Date.now();
    consecutiveProactiveRef.current = 0;
    nextProactiveDelayRef.current = 140000 + Math.random() * 80000;
  };

  const clearDeferredReplyTimer = () => {
    if (replyDelayTimerRef.current) {
      window.clearTimeout(replyDelayTimerRef.current);
      replyDelayTimerRef.current = null;
    }
  };

  const scheduleDeferredReplyCheck = (delayMs = 3000) => {
    clearDeferredReplyTimer();
    if (!pendingUserReplyRef.current) return;
    if (isComposingRef.current || inputValueRef.current.trim().length > 0) {
      return;
    }
    replyDelayTimerRef.current = window.setTimeout(() => {
      replyDelayTimerRef.current = null;
      if (unmountedRef.current || !pendingUserReplyRef.current) return;
      // Only defer while the user is actively composing or has typed non-empty text for a follow-up bubble.
      if (isComposingRef.current || inputValueRef.current.trim().length > 0) {
        return;
      }
      const elapsed = Date.now() - lastSentAtRef.current;
      if (elapsed < 2950) {
        scheduleDeferredReplyCheck(Math.max(200, 3000 - elapsed));
        return;
      }
      pendingUserReplyRef.current = false;
      inputActivelyHeldRef.current = false;
      const latestSnapshot = companionMessagesRef.current;
      void requestCompanionReply(latestSnapshot, {
        saveToRecord: true,
      });
    }, delayMs);
  };

  const toggleStageVoiceAutoPlay = () => {
    unlockVoicePlayback();
    markUserActivity();
    if (autoPlayVoice) {
      stopLoadVoice();
      setIsLoadingVoice(false);
      setIsPlayingVoice(false);
      setIsSpeakingLip(false);
      onToggleAutoPlayVoice?.();
      return;
    }
    onToggleAutoPlayVoice?.();
    const pendingText = cleanStrictSpokenText(
      stageSpeech?.segments.join('\n') || latestCharacterMsg?.text || ''
    ).trim();
    if (pendingText) {
      void handleReplayStageVoice(false);
    }
  };

  const playStageSegmentsSynced = async (opts: {
    msgId: string;
    zhSegments: string[];
    jaSegments?: string[];
    emotion: LoadEmotion;
    action: LoadAction;
    actionText?: string;
    snapshot?: ChatMessage[];
    saveToRecord?: boolean;
  }) => {
    const mySeq = ++playbackSeqRef.current;
    stopLoadVoice();
    stopTypeStepper();
    if (lipTimerRef.current) {
      clearTimeout(lipTimerRef.current);
      lipTimerRef.current = null;
    }

    const segments = opts.zhSegments.filter(Boolean).slice(0, 6);
    if (segments.length === 0) return;
    setIsReplying(false);

    const primaryReplyEmotion = resolveSynchronizedLoadEmotion({
      userText: lastUserSpeechRef.current,
      replyText: segments[0],
      llmEmotion: opts.emotion,
    });
    const plannedSegEmotions = planReplySegmentEmotions(
      segments,
      lastUserSpeechRef.current,
      primaryReplyEmotion,
      opts.emotion
    );

    // Prefetch ALL segments (0..N) in parallel for Load only
    const useLoadVoice = activeCharacter.id === 'char_load';
    if (useLoadVoice && autoPlayVoiceRef.current && segments.length > 0) {
      for (let p = 0; p < segments.length; p += 1) {
        const pSegText = segments[p];
        const pJaChunk =
          opts.jaSegments && opts.jaSegments.length === segments.length
            ? opts.jaSegments[p]
            : undefined;
        void prefetchLoadJapaneseVoice({
          text: pSegText,
          japaneseText: pJaChunk,
          characterName: activeCharacter.name,
          emotion: plannedSegEmotions[p] || primaryReplyEmotion,
          engine,
          voiceProfile: 'companion',
        });
      }
    }

    let activeReplyEmotion = primaryReplyEmotion;
    let lastEmotionSwitchAt = Date.now();
    const usedEmotionsInReply = new Set<LoadEmotion>();

    // Show Load's reactive expression & action immediately once LLM responds
    committedUserSpeechRef.current = lastUserSpeechRef.current;
    usedEmotionsInReply.add(primaryReplyEmotion);
    setCurrentEmotion((prev) => (prev === primaryReplyEmotion ? prev : primaryReplyEmotion));
    setCurrentAction(opts.action);
    setActionSeq((s) => s + 1);

    setVoiceErrorMsg('');

    const accumulatedJa: string[] = [];

    for (let i = 0; i < segments.length; i += 1) {
      if (unmountedRef.current || playbackSeqRef.current !== mySeq) return;

      const isLastSeg = i + 1 >= segments.length;
      const segText = segments[i];
      const jaChunk =
        opts.jaSegments && opts.jaSegments.length === segments.length
          ? opts.jaSegments[i]
          : undefined;
      const targetSegEmotion = plannedSegEmotions[i] || activeReplyEmotion;
      const segEmotion = targetSegEmotion;
      const revealedSegments = segments.slice(0, i + 1);
      const accumulatedZh = revealedSegments.join('\n');

      const commitBubbleForSeg = (
        durOverrideMs?: number,
        resolvedJa?: string,
        syncAudioOnly = false
      ) => {
        if (unmountedRef.current || playbackSeqRef.current !== mySeq) return;
        if (resolvedJa) {
          accumulatedJa[i] = resolvedJa;
        } else if (jaChunk) {
          accumulatedJa[i] = jaChunk;
        }
        const combinedJa = accumulatedJa.filter(Boolean).join(' ||| ').trim() || undefined;
        setIsReplying(false);

        if (syncAudioOnly) {
          setStageSpeech((prev) =>
            prev && prev.id === opts.msgId
              ? { ...prev, jaSegments: [...accumulatedJa] }
              : prev
          );
          if (lipTimerRef.current) clearTimeout(lipTimerRef.current);
          const ms = durOverrideMs ?? Math.min(7200, Math.max(1600, segText.length * 60));
          setIsSpeakingLip(true);
          lipTimerRef.current = window.setTimeout(() => {
            if (playbackSeqRef.current !== mySeq) return;
            stopTypeStepper();
            setVisibleSpeechChars(segText.length);
            if (isLastSeg) {
              setIsSpeakingLip(false);
            }
            lipTimerRef.current = null;
          }, ms + 140);
          if (opts.saveToRecord && opts.snapshot && combinedJa) {
            const replyMsg: ChatMessage = {
              id: opts.msgId,
              characterId: activeCharacter.id,
              sender: 'character',
              text: accumulatedZh,
              jaText: combinedJa,
              actionText: opts.actionText || undefined,
              emotion: opts.emotion,
              timestamp: Date.now(),
            };
            const updated = [...opts.snapshot, replyMsg];
            companionMessagesRef.current = updated;
            onUpdateMessages(updated);
          }
          return;
        }

        if (i > 0 &&
          segEmotion !== activeReplyEmotion &&
          (!isEmotionValenceCompatible(segEmotion, activeReplyEmotion) ||
            (!usedEmotionsInReply.has(segEmotion) &&
              usedEmotionsInReply.size < 4 &&
              (Date.now() - lastEmotionSwitchAt >= 2400 ||
                (isLastSeg && Date.now() - lastEmotionSwitchAt >= 1500))))
        ) {
          activeReplyEmotion = segEmotion;
          lastEmotionSwitchAt = Date.now();
          usedEmotionsInReply.add(segEmotion);
          setCurrentEmotion((prev) => (prev === segEmotion ? prev : segEmotion));
        }
        setStageSpeech({
          id: opts.msgId,
          segments: revealedSegments,
          jaSegments: [...accumulatedJa],
          activeIndex: i,
          actionText: opts.actionText,
        });
        startTypeStepper(opts.msgId, i, segText, durOverrideMs);

        if (durOverrideMs !== 0) {
          if (lipTimerRef.current) clearTimeout(lipTimerRef.current);
          const ms = durOverrideMs ?? Math.min(7200, Math.max(1600, segText.length * 60));
          setIsSpeakingLip(true);
          lipTimerRef.current = window.setTimeout(() => {
            if (playbackSeqRef.current !== mySeq) return;
            stopTypeStepper();
            setVisibleSpeechChars(segText.length);
            if (isLastSeg) {
              setIsSpeakingLip(false);
            }
            lipTimerRef.current = null;
          }, ms + 140);
        }

        if (opts.saveToRecord && opts.snapshot) {
          const replyMsg: ChatMessage = {
            id: opts.msgId,
            characterId: activeCharacter.id,
            sender: 'character',
            text: accumulatedZh,
            jaText: combinedJa,
            actionText: opts.actionText || undefined,
            emotion: opts.emotion,
            timestamp: Date.now(),
          };
          const updated = [...opts.snapshot, replyMsg];
          companionMessagesRef.current = updated;
          onUpdateMessages(updated);
        }
      };

      if (activeCharacter.id === 'char_load' && autoPlayVoiceRef.current) {
        let lastPlayError = '';
        const tryPlayPrimary = async (
          forceRefresh = false
        ): Promise<'played' | 'aborted' | 'blocked' | 'failed'> => {
          let startedThis = false;
          if (i === 0) setIsLoadingVoice(true);
          const res = await playLoadJapaneseVoice({
            text: segText,
            japaneseText: jaChunk,
            characterName: activeCharacter.name,
            emotion: segEmotion,
            engine,
            voiceProfile: 'companion',
            dedupeKey: `${opts.msgId}_seg_${i}${forceRefresh ? '_r' : ''}`,
            forceRefresh,
            onLoadingChange: (loading) => {
              if (playbackSeqRef.current === mySeq) setIsLoadingVoice(loading);
            },
            onStart: (resolvedJa, durSec) => {
              if (unmountedRef.current || playbackSeqRef.current !== mySeq) return;
              startedThis = true;
              setIsLoadingVoice(false);
              setIsPlayingVoice(true);
              const ms = durSec && durSec > 0.35 ? Math.ceil(durSec * 1000) : undefined;
              commitBubbleForSeg(ms, resolvedJa, false);
            },
            onEnd: () => {
              if (playbackSeqRef.current !== mySeq) return;
              if (lipTimerRef.current) {
                clearTimeout(lipTimerRef.current);
                lipTimerRef.current = null;
              }
              stopTypeStepper();
              setVisibleSpeechChars(segText.length);
              setIsLoadingVoice(false);
              if (isLastSeg) {
                setIsPlayingVoice(false);
                setIsSpeakingLip(false);
              }
            },
            onError: () => {
              if (playbackSeqRef.current !== mySeq) return;
              setIsLoadingVoice(false);
              if (isLastSeg) {
                setIsPlayingVoice(false);
                setIsSpeakingLip(false);
              }
            },
          });

          if (unmountedRef.current || playbackSeqRef.current !== mySeq || res.deduped) {
            return 'aborted';
          }
          if (res.played || startedThis) {
            return 'played';
          }
          lastPlayError = String(res.error || '');
          if (lastPlayError.includes('自动播放')) {
            return 'blocked';
          }
          return 'failed';
        };

        let status = await tryPlayPrimary(false);
        if (
          status === 'failed' &&
          !lastPlayError.includes('阻止') &&
          !lastPlayError.includes('缺少') &&
          !lastPlayError.includes('不可用')
        ) {
          status = await tryPlayPrimary(true);
        }

        if (status === 'aborted') return;

        if (status === 'blocked' || status === 'failed') {
          if (playbackSeqRef.current === mySeq) {
            setIsLoadingVoice(false);
            if (isLastSeg) setIsPlayingVoice(false);
            setVoiceErrorMsg(
              status === 'blocked' ? '点击文字即可播放日语语音' : '日语音档暂时不可用，点击重试'
            );
            const fallbackMs = Math.min(2800, Math.max(1100, segText.length * 105 + 350));
            commitBubbleForSeg(fallbackMs);
            await new Promise((r) => window.setTimeout(r, fallbackMs));
          }
        }
      } else {
        const readMs = Math.min(2800, Math.max(1100, segText.length * 105 + 350));
        commitBubbleForSeg(readMs);
        await new Promise((r) => window.setTimeout(r, readMs));
      }

      if (unmountedRef.current || playbackSeqRef.current !== mySeq) return;
    }

    if (playbackSeqRef.current === mySeq) {
      setIsLoadingVoice(false);
      setIsPlayingVoice(false);
      setIsSpeakingLip(false);
    }
  };

  const requestCompanionReply = async (
    snapshot: ChatMessage[],
    options?: {
      isProactive?: boolean;
      hiddenCue?: string;
      imageCue?: string;
      saveToRecord?: boolean;
      liveDraftOverride?: string;
      erasedDraftOverride?: string;
      cameraBase64?: string;
      cameraMimeType?: string;
    }
  ) => {
    const isProactive = Boolean(options?.isProactive);
    const saveToRecord = options?.saveToRecord !== false;
    const reqSeq = ++playbackSeqRef.current;
    activeChatAbortRef.current?.abort();
    stopLoadVoice();

    setIsReplying(true);
    setStageSpeech(null);
    setVisibleSpeechChars(0);
    setVoiceErrorMsg('');
    setErrorBanner('');
    setFailedSnapshot(null);
    setFailedCue(options?.hiddenCue);
    setFailedIsProactive(isProactive);
    setFailedPhoto(
      options?.cameraBase64
        ? {
            base64: options.cameraBase64,
            mimeType: options.cameraMimeType || 'image/jpeg',
            imageCue: options.imageCue,
          }
        : null
    );

    const controller = new AbortController();
    activeChatAbortRef.current = controller;
    const timeoutId = setTimeout(() => controller.abort(), options?.cameraBase64 ? 60000 : 50000);

    try {
      if (
        engine.apiMode === 'custom' &&
        (!engine.customApiKey?.trim() ||
          (engine.apiProtocol !== 'gemini' && !engine.customApiUrl?.trim()))
      ) {
        throw new Error('请先前往「设定 → 接口」填写 API 地址、模型与密钥后再与 Load 对话');
      }

      const cleanCompSnapshot = snapshot.filter(
        (m) => !String(m.id || '').startsWith('roam_')
      );
      const recentWechatWindow = wechatMessages
        .filter((m) => m.characterId === activeCharacter.id)
        .slice(-6);
      const assembled = buildRoleplayPrompt(
        activeCharacter,
        userPersona,
        worldbook,
        memories,
        [...recentWechatWindow, ...cleanCompSnapshot].sort(
          (a, b) => (a.timestamp || 0) - (b.timestamp || 0)
        ),
        engine,
        '',
        {
          companionMode: 'chat',
          companionOutfit,
          strictDialogueOnly: true,
          isProactiveBeat: isProactive,
          weatherSnapshot,
          gpsLocation,
          moodScore,
          browserHistory,
          contactsMessages,
          companionMessages: cleanCompSnapshot,
          callMessages,
          internalRollingMemory,
          blockedChannels,
          userBirthday,
          crossCharacterLogs: activeCharacter.id === 'char_load' ? crossCharacterLogs : undefined,
          companionRemovedCharIds: activeCharacter.id === 'char_load' ? removedCharIds : undefined,
          rivalInteractionHeat: activeCharacter.id === 'char_load' ? rivalInteractionHeat : undefined,
        }
      );

      const antiRepeatBlock =
        recentUtterancesRef.current.length > 0
          ? `\n【避免重复】勿重复以下刚说过的句子：\n${recentUtterancesRef.current
              .slice(-5)
              .map((line, i) => `${i + 1}. ${line}`)
              .join('\n')}`
          : '';

      const actionRuleCue = engine.allowCompanionCallActions
        ? '\n【动作】神态动作单独写进 "actionText"（无引号括号）；reply 里严禁任何动作、括号、星号或引号描写。'
        : '\n【禁动作】严禁任何动作描写、括号或星号。';

      const lengthCue = `\n【口语格式】自然说出 2 到 4 句口语短句，句间换行或用。？！隔开，绝不输出字面 "\\n"。${actionRuleCue}`;

      // Collect consecutive trailing user messages since the last character line so multi-message turns are fully read.
      const charFiltered = snapshot.filter((m) => m.characterId === activeCharacter.id);
      const trailingUserLines: string[] = [];
      for (let i = charFiltered.length - 1; i >= 0; i -= 1) {
        if (charFiltered[i].sender === 'character') break;
        if (charFiltered[i].sender === 'user' && charFiltered[i].text.trim()) {
          trailingUserLines.unshift(charFiltered[i].text.trim());
        }
      }
      const trailingCombined = trailingUserLines.join('').replace(/\s+/g, '');
      const isUltraShortUserTurn =
        !options?.hiddenCue && !isProactive && trailingCombined.length >= 1 && trailingCombined.length <= 2;
      const shortUtteranceCue = isUltraShortUserTurn
        ? `\n【极短单字/短词思考回应】对方刚刚只说了极短的「${trailingCombined}」（仅 ${trailingCombined.length} 个字）。就算她只说了一个字或一个标点，也请你先结合前文对话、当下气氛、她此刻可能的心情与停顿潜台词认真思考后再自然接话（例如体察她的情绪、顺着这个字轻声猜她在想什么、温和逗她一下或自然引出一个好接的话题）；绝不要敷衍只回一两个字，也绝不要用“我在听，怎么了”这类机械套话。`
        : '';
      const multiTurnBatchCue =
        !options?.hiddenCue && !isProactive && trailingUserLines.length >= 2
          ? `\n【连续发话读取提示】对方刚刚连续发了 ${trailingUserLines.length} 句话（按顺序：\n${trailingUserLines
              .map((line, idx) => `${idx + 1}. 「${line}」`)
              .join('\n')}）。请完整消化她每一句话的意思，再顺着整段话自然地一起接话回应，不要遗漏任何重点，也不要机械复述。`
          : '';

      // Fetch any URLs shared in trailing user messages so Load answers strictly from read webpage content
      const compUrlSet = new Set<string>();
      for (const line of trailingUserLines) {
        const matches = line.match(/https?:\/\/[^\s<>"'）)]+/gi) || [];
        for (const rawU of matches) {
          const cleanU = rawU.replace(/[.,;!?，。；！？、]+$/, '');
          if (cleanU.length > 10) compUrlSet.add(cleanU);
          if (compUrlSet.size >= 2) break;
        }
        if (compUrlSet.size >= 2) break;
      }
      const compLinkSummaries: string[] = [];
      if (compUrlSet.size > 0) {
        const fetchedLinks = await Promise.all(
          Array.from(compUrlSet).map(async (targetUrl) => {
            try {
              const resp = await fetch('/api/fetch-url', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                signal: controller.signal,
                body: JSON.stringify({ url: targetUrl }),
              });
              const parsed = await readJsonSafe<{
                ok?: boolean;
                title?: string;
                description?: string;
                contentSnippet?: string;
              }>(resp);
              if (parsed.ok && parsed.data?.ok) {
                const { title, description, contentSnippet } = parsed.data;
                return `链接 ${targetUrl}｜标题：${title || '无标题'}${
                  description ? `｜简介：${description}` : ''
                }${contentSnippet ? `｜正文摘要：${contentSnippet.slice(0, 1200)}` : ''}`;
              }
            } catch {
              // ignore fetch failure
            }
            return `链接 ${targetUrl}（页面暂时无法抓取正文，请结合 URL 路径与主题直接判断回应，严禁回答不知道）`;
          })
        );
        compLinkSummaries.push(...fetchedLinks.filter(Boolean));
      }

      let historyPayload =
        assembled.historyPayload.length > 0
          ? [...assembled.historyPayload]
          : [{ role: 'user' as const, text: '我推门走进来坐在你身边。' }];

      const linkContextCue =
        compLinkSummaries.length > 0
          ? `\n[系统已代为点开用户发来的链接并读取网页内容，请你务必严格依据下面读到的网页标题、简介与正文内容直接回答，严禁说「不知道」「不清楚」]\n${compLinkSummaries.join('\n')}`
          : '';

      if (options?.hiddenCue) {
        historyPayload = [
          ...historyPayload,
          {
            role: 'user' as const,
            text: `${options.hiddenCue}${linkContextCue}${lengthCue}${antiRepeatBlock}`,
          },
        ];
      } else if (isProactive) {
        const proactiveScenarios = [
          '[场景契机：页面安静了挺久，你主动偏过头跟她找个新鲜话题聊聊，顺口问她是不是在发呆或忙别的，语气松弛自然。]',
          '[场景契机：你看了眼窗外天气或手边小物，随口跟她搭句话，顺便提醒她喝口水或别累着，带一点熟稔的亲近。]',
          '[场景契机：你动了动肩膀，见她一直待在陪伴界面里没出声，笑着轻声喊她一声，挑件日常好玩的小事问她的看法。]',
        ];
        historyPayload = [
          ...historyPayload,
          {
            role: 'user' as const,
            text: `${
              proactiveScenarios[Math.floor(Math.random() * proactiveScenarios.length)]
            }${lengthCue}${antiRepeatBlock}`,
          },
        ];
      } else {
        const imageCueBlock = options?.imageCue ? `\n${options.imageCue}` : '';
        const lastIdx = historyPayload.length - 1;
        if (lastIdx >= 0 && historyPayload[lastIdx].role === 'user') {
          historyPayload[lastIdx] = {
            ...historyPayload[lastIdx],
            text: `${historyPayload[lastIdx].text}\n（${imageCueBlock}${linkContextCue}${shortUtteranceCue}${multiTurnBatchCue}${lengthCue}${antiRepeatBlock}）`,
          };
        } else {
          historyPayload = [
            ...historyPayload,
            {
              role: 'user' as const,
              text: `${imageCueBlock || '（请你顺着刚才的语境自然接着说两句）'}${linkContextCue}${shortUtteranceCue}${multiTurnBatchCue}${lengthCue}${antiRepeatBlock}`,
            },
          ];
        }
      }

      const effectiveThinkingLevel = engine.thinkingLevel || 'LOW';
      const effectiveImageBase64 = options?.cameraBase64;
      const effectiveImageMimeType = options?.cameraMimeType || 'image/jpeg';

      const data = await postChatJsonWithFallback<{
        reply?: string;
        emotion?: string;
        action?: string;
        actionText?: string;
        jaReply?: string;
        error?: string;
      }>(
        {
          systemInstruction: `${assembled.systemInstruction}\n【陪伴铁律】结合上下文直觉接话，严禁“我在听，怎么了/不知道/不清楚”等敷衍；若用户询问读过的网页或发来的链接内容，必须严格根据实际读到的网页标题与正文内容正面作答，绝不允许说不知道；带真实情绪起伏；日常闲聊严禁乱脸红。`,
          history: historyPayload,
          thinkingLevel: effectiveThinkingLevel,
          structuredEmotion: true,
          allowActions: Boolean(engine.allowCompanionCallActions),
          customConfig: toCustomApiPayload(engine),
          ...(effectiveImageBase64
            ? {
                imageBase64: effectiveImageBase64,
                imageMimeType: effectiveImageMimeType,
              }
            : {}),
        },
        {
          signal: controller.signal,
          fallbackErrorMessage: '连接暂时中断，请点击重试',
        }
      );

      const rawWithLock = normalizeLiteralEscapes(String(data.reply || '').trim());
      const lockMatch = rawWithLock.match(/\[锁App[:：]([a-zA-Z_]+)[:：]([^\]]+)\]/);
      if (lockMatch && onLockApp) {
        const targetApp = lockMatch[1].trim().toLowerCase() as PhoneAppId;
        const reason = lockMatch[2].trim();
        if (['shop', 'browser', 'game', 'diary', 'wallet', 'schedule', 'memory', 'forum'].includes(targetApp)) {
          onLockApp(targetApp, reason || '先锁起来，好好陪我一会儿。');
        }
      }
      const giftMatch = rawWithLock.match(/\[买礼物[:：]([^\]]+)\]/);
      if (giftMatch && onCharBuyMallGift) {
        onCharBuyMallGift(giftMatch[1].trim());
      }
      const takeoutMatch = rawWithLock.match(/\[点外卖[:：]([^\]]+)\]/);
      if (takeoutMatch && onCharOrderTakeout) {
        onCharOrderTakeout(takeoutMatch[1].trim());
      }
      const wantsVideoCall = /\[发起视频\]/.test(rawWithLock);
      const wantsAudioCall = /\[发起语音\]/.test(rawWithLock);
      if (activeCharacter.id === 'char_load' && onLoadArchiveAction) {
        if (/\[移除档案\]/.test(rawWithLock)) {
          onLoadArchiveAction('remove');
        } else if (/\[重装档案\]/.test(rawWithLock)) {
          onLoadArchiveAction('restore');
        }
      }

      let rawReply = rawWithLock
        .replace(/\[锁App[:：][^\]]+\]/g, '')
        .replace(/\[买礼物[:：][^\]]+\]/g, '')
        .replace(/\[点外卖[:：][^\]]+\]/g, '')
        .replace(/\[(?:移除档案|重装档案)\]/g, '')
        .replace(/\[(?:贴纸|照片|发语音|要报备|催回|改备注|挂断电话|拍一拍)[:：]?[^\]]*\]/g, '')
        .replace(/\[发起(?:视频|语音)\]/g, '')
        .trim();

      const extractedAction = splitActionAndSpokenDialogue(
        rawReply,
        data.actionText,
        Boolean(engine.allowCompanionCallActions)
      );
      const actionText = extractedAction.actionText;
      rawReply = extractedAction.spokenReply
        .replace(/我在听(?:呢|着)?[，,、。.\s]*怎么了[？?！!。.\s]*/g, '')
        .trim();

      if (!rawReply) {
        rawReply = '嗯？继续说。';
      }

      const zhSegments = splitSpokenPauseSegments(rawReply, '嗯？继续说。');
      const pureDialogue = zhSegments.join('\n');
      if (!pureDialogue) {
        throw new Error('没有收到有效回复，请点击重试');
      }

      if ((wantsVideoCall || wantsAudioCall) && onCharIncomingCall) {
        window.setTimeout(() => {
          onCharIncomingCall(wantsVideoCall ? 'video' : 'audio', pureDialogue);
        }, 700);
      }

      const latestUserLine = trailingUserLines.join(' ') || lastUserSpeechRef.current;
      if (latestUserLine) lastUserSpeechRef.current = latestUserLine;
      const nextEmotion = resolveSynchronizedLoadEmotion({
        userText: latestUserLine,
        replyText: pureDialogue,
        llmEmotion: data.emotion,
      });
      const nextAction = (data.action as LoadAction) || 'head_tilt';
      const jaSegments = splitJaPauseSegments(
        typeof data.jaReply === 'string' ? data.jaReply : undefined,
        zhSegments.length
      );
      const msgId = `comp_char_${Date.now()}`;
      rememberUtterance(pureDialogue);

      if (unmountedRef.current || playbackSeqRef.current !== reqSeq) {
        return;
      }

      if (
        onTriggerAngryIntrusion &&
        (nextEmotion === 'angry' || (nextEmotion === 'sad' && Math.random() < 0.35)) &&
        Math.random() < 0.14
      ) {
        onTriggerAngryIntrusion(pureDialogue);
      }

      clearTimeout(timeoutId);
      if (
        pendingUserReplyRef.current ||
        isComposingRef.current ||
        inputValueRef.current.trim().length > 0
      ) {
        // User queued/began another non-empty thought while request ran; don't play stale speech over their typing
        setIsReplying(false);
        return;
      }
      pendingBatchBaseSnapshotRef.current = null;
      pendingBatchTextsRef.current = [];
      pendingBatchPhotoRef.current = null;
      await playStageSegmentsSynced({
        msgId,
        zhSegments,
        jaSegments,
        emotion: nextEmotion,
        action: nextAction,
        actionText: actionText || undefined,
        snapshot,
        saveToRecord,
      });
      lastActivityAtRef.current = Date.now();
    } catch (err) {
      if (
        err instanceof Error &&
        err.name === 'AbortError' &&
        (pendingUserReplyRef.current || activeChatAbortRef.current !== controller)
      ) {
        return;
      }
      const isTimeout = err instanceof Error && err.name === 'AbortError';
      setErrorBanner(
        isTimeout
          ? '响应超时，请点击右侧重试'
          : err instanceof Error
          ? err.message
          : '发送失败，请稍后重试'
      );
      if (
        !isProactive &&
        !options?.hiddenCue &&
        !options?.cameraBase64 &&
        pendingBatchBaseSnapshotRef.current !== null &&
        !pendingBatchPhotoRef.current &&
        !unmountedRef.current
      ) {
        const baseSnapshot = pendingBatchBaseSnapshotRef.current;
        companionMessagesRef.current = baseSnapshot;
        onUpdateMessages(baseSnapshot);
        const restoredText = pendingBatchTextsRef.current.join(' ').trim();
        const currentTyped = inputValueRef.current.trim();
        const mergedInput = [restoredText, currentTyped].filter(Boolean).join(' ').trim();
        if (mergedInput) {
          inputValueRef.current = mergedInput;
          setInput(mergedInput);
          writeCompanionDraft(activeCharacter.id, mergedInput);
        }
        pendingBatchBaseSnapshotRef.current = null;
        pendingBatchTextsRef.current = [];
        pendingBatchPhotoRef.current = null;
        setFailedSnapshot(null);
      } else {
        setFailedSnapshot(snapshot);
      }
    } finally {
      clearTimeout(timeoutId);
      if (activeChatAbortRef.current === controller) {
        activeChatAbortRef.current = null;
      }
      if (playbackSeqRef.current === reqSeq) {
        setIsReplying(false);
      }
    }
  };

  // Proactive check-ins when quiet and user has zero pending messages or input focus (10% probability)
  useEffect(() => {
    lastActivityAtRef.current = Date.now();
  }, [engine.apiMode, engine.apiProtocol, engine.customApiUrl, engine.customApiKey, engine.customModel]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (
        isReplying ||
        isSpeakingLip ||
        isPlayingVoice ||
        isLoadingVoice ||
        pendingUserReplyRef.current ||
        inputActivelyHeldRef.current ||
        isInputFocusedRef.current ||
        input.trim().length > 0 ||
        Boolean(errorBanner) ||
        consecutiveProactiveRef.current >= 2
      ) {
        return;
      }
      const elapsed = Date.now() - lastActivityAtRef.current;
      if (elapsed >= nextProactiveDelayRef.current) {
        lastActivityAtRef.current = Date.now();
        nextProactiveDelayRef.current = 150000 + Math.random() * 80000;
        if (Math.random() >= 0.10) return;
        consecutiveProactiveRef.current += 1;
        void requestCompanionReply(companionMessagesRef.current, {
          isProactive: true,
          saveToRecord: false,
        });
      }
    }, 5000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReplying, isSpeakingLip, isPlayingVoice, isLoadingVoice, input, errorBanner]);

  const openCompanionInstallModal = () => {
    unlockVoicePlayback();
    applyPwaModeHeadTags('companion', true);
    setInstallTip('');
    setCopiedCompanionLink(false);
    setInstallModalOpen(true);
  };

  const stopCameraStream = () => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((t) => t.stop());
      cameraStreamRef.current = null;
    }
    if (cameraVideoRef.current) {
      cameraVideoRef.current.srcObject = null;
    }
  };

  const closeLiveCamera = () => {
    stopCameraStream();
    setCameraModalOpen(false);
    setCameraError('');
  };

  const attachDataUrlAsPhoto = (dataUrl: string) => {
    const trimmed = dataUrl.trim();
    const match = trimmed.match(/^data:(image\/[^;]+);base64,(.+)$/);
    if (!match || match[2].length < 32) {
      setErrorBanner('图片读取失败，请重新拍照或选择图片');
      return;
    }
    setErrorBanner('');
    setPendingPhoto({
      dataUrl: trimmed,
      mimeType: match[1] || 'image/jpeg',
      base64: match[2],
    });
    markUserActivity();
  };

  const openLiveCamera = async (facing: 'environment' | 'user' = cameraFacing) => {
    unlockVoicePlayback();
    setCameraFacing(facing);
    setCameraError('');

    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      cameraCaptureInputRef.current?.click();
      return;
    }

    stopCameraStream();
    setCameraModalOpen(true);
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facing },
            width: { ideal: 1280 },
            height: { ideal: 1280 },
          },
          audio: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      if (unmountedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      cameraStreamRef.current = stream;
      const attachVideo = () => {
        const video = cameraVideoRef.current;
        if (!video) return;
        video.srcObject = stream;
        void video.play().catch(() => {});
      };
      window.requestAnimationFrame(attachVideo);
    } catch {
      stopCameraStream();
      setCameraModalOpen(false);
      // Gracefully fall back to native mobile camera / file picker if live viewfinder permission is unavailable
      cameraCaptureInputRef.current?.click();
    }
  };

  const handleFlipCamera = () => {
    const nextFacing = cameraFacing === 'environment' ? 'user' : 'environment';
    void openLiveCamera(nextFacing);
  };

  const handleCaptureLiveFrame = () => {
    const video = cameraVideoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setCameraError('画面尚未就绪，请稍后再拍');
      return;
    }
    const maxDim = 1280;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const scale = Math.min(1, maxDim / Math.max(vw, vh));
    const tw = Math.max(1, Math.round(vw * scale));
    const th = Math.max(1, Math.round(vh * scale));
    const canvas = document.createElement('canvas');
    canvas.width = tw;
    canvas.height = th;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setCameraError('无法截取照片，请重试');
      return;
    }
    if (cameraFacing === 'user') {
      ctx.translate(tw, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, tw, th);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    closeLiveCamera();
    attachDataUrlAsPhoto(dataUrl);
  };

  const handlePhotoFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    // Keep up to 1280px resolution so nested images, screens, polaroids, cards, and small text inside photos remain sharp
    const compressed = await compressImageFile(file, 1280, 0.88);
    if (!compressed) {
      setErrorBanner('图片读取失败，请重试');
      return;
    }
    attachDataUrlAsPhoto(compressed);
  };

  const sendUserSpeech = (rawText: string) => {
    unlockVoicePlayback();
    const text = rawText.trim();
    const attachedPhoto = pendingPhoto;
    if (!text && !attachedPhoto) return;

    // Interrupt any active previous turn cleanly so the user can keep sending messages uninterrupted
    activeChatAbortRef.current?.abort();
    clearDeferredReplyTimer();
    playbackSeqRef.current += 1;
    stopLoadVoice();
    stopTypeStepper();
    setIsReplying(false);
    setIsPlayingVoice(false);
    setIsLoadingVoice(false);
    setIsSpeakingLip(false);
    setErrorBanner('');

    const displayUserText = attachedPhoto
      ? text
        ? `[照片] ${text}`
        : '[发送了一张照片给你看]'
      : text;

    markUserActivity();
    onUserSpoke?.(displayUserText);
    if (activeCharacter.id !== 'char_load') {
      onRivalActivityTurn?.(activeCharacter.id, displayUserText, 1);
    }
    playWechatSendChime();

    // Record user input without changing Load's expression early — wait until Load actually replies
    lastUserSpeechRef.current = displayUserText;

    if (pendingBatchBaseSnapshotRef.current === null) {
      pendingBatchBaseSnapshotRef.current = companionMessagesRef.current;
      pendingBatchTextsRef.current = [];
      pendingBatchPhotoRef.current = null;
    }
    if (text) {
      pendingBatchTextsRef.current = [...pendingBatchTextsRef.current, text];
    }
    if (attachedPhoto) {
      pendingBatchPhotoRef.current = attachedPhoto;
    }

    const userMsg: ChatMessage = {
      id: `comp_user_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      characterId: activeCharacter.id,
      sender: 'user',
      text: displayUserText,
      imageUrl: attachedPhoto?.dataUrl,
      timestamp: Date.now(),
    };
    const nextSnapshot = [...companionMessagesRef.current, userMsg];
    companionMessagesRef.current = nextSnapshot;
    onUpdateMessages(nextSnapshot);

    setInput('');
    inputValueRef.current = '';
    writeCompanionDraft(activeCharacter.id, '');
    isComposingRef.current = false;
    inputActivelyHeldRef.current = false;
    lastSentAtRef.current = Date.now();

    if (attachedPhoto) {
      onSavePhotoToLoadAlbum?.(attachedPhoto.dataUrl, text || '在陪伴里拍给你看的照片');
      // Commit sent photo permanently to chat history & album; never let failed-turn rollback delete it
      pendingBatchBaseSnapshotRef.current = null;
      pendingBatchTextsRef.current = [];
      pendingBatchPhotoRef.current = null;
      setPendingPhoto(null);
      setSentPhotoPreview(attachedPhoto.dataUrl);
      pendingUserReplyRef.current = false;
      const imageCue = `[用户刚刚亲手给你拍了一张照片/发来一张图片${
        text ? `，并附言：「${text}」` : ''
      }。请非常仔细地观察整张画面里的真实内容——尤其如果照片里还包含其他图片、照片、拍立得、手机或电脑屏幕里的画面、海报、画作、卡面、贴纸或文字，请务必仔细辨认清楚“图片中的图片”具体呈现了什么内容，不要忽略嵌套画面，也绝不要凭空编造未出现的元素。请直接利用你真实看到的图片细节（以及她的附言）自然、具体地回复她。]`;
      void requestCompanionReply(nextSnapshot, {
        cameraBase64: attachedPhoto.base64,
        cameraMimeType: attachedPhoto.mimeType,
        imageCue,
        saveToRecord: true,
      });
      return;
    }

    // Wait 3 seconds after sending a text bubble so the user can send consecutive follow-up messages before Load replies
    pendingUserReplyRef.current = true;
    scheduleDeferredReplyCheck(3000);
  };

  const triggerUniqueHeadPat = () => {
    unlockVoicePlayback();
    if (isReplying) return;
    markUserActivity();
    patCountRef.current += 1;
    const count = patCountRef.current;
    const theme = HEAD_PAT_VARIETY_THEMES[(count - 1) % HEAD_PAT_VARIETY_THEMES.length];

    setCurrentEmotion('closed_smile');
    setCurrentAction('pat_head');
    setActionSeq((s) => s + 1);

    requestCompanionReply(companionMessages, {
      hiddenCue: `[第 ${count} 次摸头互动提示：用户刚刚又抬手温柔地摸了摸你的头。本次请围绕「${theme}」来反应，不要和前面任何一次摸头说一样的话！]`,
      saveToRecord: false,
    });
  };

  const handleTouchInteraction = (zone: TouchInteractionZone) => {
    unlockVoicePlayback();
    if (isReplying) return;
    if (zone === 'pet_head') {
      triggerUniqueHeadPat();
      return;
    }
    markUserActivity();
    if (zone === 'poke_cheek') {
      setCurrentEmotion('surprised');
      setCurrentAction('head_tilt');
    } else if (zone === 'caught_peek') {
      setCurrentEmotion('smirk');
      setCurrentAction('lean_in');
    } else {
      setCurrentEmotion('smile');
      setCurrentAction('adjust_collar');
    }
    setActionSeq((s) => s + 1);
    const silentCueByZone: Record<Exclude<TouchInteractionZone, 'pet_head'>, string> = {
      caught_peek:
        '[静默触碰提示：用户发现你一直在看她并点了过来，你唇角微微扬起一点，自然地用两句温柔的话回应并反逗她。]',
      poke_cheek:
        '[静默触碰提示：用户伸手轻轻戳了戳你的脸颊，你耳尖泛红地偏头看她，顺势握住她指尖说几句宠溺的话。]',
      touch_outfit:
        '[静默触碰提示：用户轻轻拉了拉你的衣袖，你把她拉近一点，低声回应她的撒娇。]',
    };
    requestCompanionReply(companionMessages, {
      hiddenCue: silentCueByZone[zone],
      saveToRecord: false,
    });
  };

  const handleDeleteSelectedMessages = () => {
    if (selectedDeleteIds.length === 0) return;
    markUserActivity();
    const idSet = new Set(selectedDeleteIds);
    const next = companionMessagesRef.current.filter((m) => !idSet.has(m.id));
    companionMessagesRef.current = next;
    onUpdateMessages(next);
    if (stageSpeech?.id && idSet.has(stageSpeech.id)) {
      playbackSeqRef.current += 1;
      stopLoadVoice();
      stopTypeStepper();
      setIsPlayingVoice(false);
      setIsLoadingVoice(false);
      setIsSpeakingLip(false);
      setStageSpeech(null);
      setVisibleSpeechChars(0);
    }
    setSelectedDeleteIds([]);
    setSelectDeleteMode(false);
    setClearChoiceOpen(false);
  };

  const handleClearAllHistory = () => {
    markUserActivity();
    playbackSeqRef.current += 1;
    stopLoadVoice();
    stopTypeStepper();
    setIsLoadingVoice(false);
    setIsPlayingVoice(false);
    setIsSpeakingLip(false);
    setVoiceErrorMsg('');
    const others = companionMessagesRef.current.filter((m) => m.characterId !== activeCharacter.id);
    companionMessagesRef.current = others;
    onUpdateMessages(others);
    recentUtterancesRef.current = [];
    lastUserSpeechRef.current = '';
    committedUserSpeechRef.current = '';
    pendingBatchBaseSnapshotRef.current = null;
    pendingBatchTextsRef.current = [];
    pendingBatchPhotoRef.current = null;
    pendingUserReplyRef.current = false;
    setStageSpeech(null);
    setVisibleSpeechChars(0);
    setErrorBanner('');
    setFailedSnapshot(null);
    setFailedPhoto(null);
    setSentPhotoPreview(null);
    setClearChoiceOpen(false);
    setSelectDeleteMode(false);
    setSelectedDeleteIds([]);
  };

  const handleReplayStageVoice = async (forceRefresh = false) => {
    unlockVoicePlayback();
    if (isLoadingVoice) return;
    if (isPlayingVoice && !forceRefresh) {
      playbackSeqRef.current += 1;
      stopLoadVoice();
      setIsPlayingVoice(false);
      setIsSpeakingLip(false);
      return;
    }
    const rawSpeech = stageSpeech?.segments.join('\n') || latestCharacterMsg?.text || '';
    const speechId = stageSpeech?.id || latestCharacterMsg?.id || 'stage_latest';
    const zhSegments = splitSpokenPauseSegments(rawSpeech);
    if (zhSegments.length === 0) return;
    const cachedJaText =
      (stageSpeech?.jaSegments && stageSpeech.jaSegments.join(' ||| ')) ||
      latestCharacterMsg?.jaText ||
      undefined;
    const jaSegments = splitJaPauseSegments(cachedJaText, zhSegments.length);

    await playStageSegmentsSynced({
      msgId: speechId,
      zhSegments,
      jaSegments,
      emotion: currentEmotion,
      action: currentAction,
      actionText: stageSpeech?.actionText || latestCharacterMsg?.actionText,
      saveToRecord: false,
    });
  };

  const activeSegments = useMemo(() => {
    if (isReplying) return [];
    if (stageSpeech && stageSpeech.segments.length > 0) {
      return stageSpeech.segments;
    }
    if (latestCharacterMsg?.text) {
      return splitSpokenPauseSegments(latestCharacterMsg.text);
    }
    return [];
  }, [isReplying, stageSpeech, latestCharacterMsg?.text]);

  // Single-bubble sequential display: only show the current active sentence bubble;
  // when the next sentence begins appearing, the previous sentence bubble disappears.
  const currentBubble = useMemo(() => {
    if (activeSegments.length === 0) return null;
    if (!stageSpeech) {
      const lastIdx = activeSegments.length - 1;
      const lastSeg = activeSegments[lastIdx] || '';
      if (!lastSeg) return null;
      return {
        key: `${latestCharacterMsg?.id || 'hist'}_seg_${lastIdx}`,
        text: lastSeg,
      };
    }
    const safeIdx = Math.min(Math.max(0, stageSpeech.activeIndex), activeSegments.length - 1);
    const seg = activeSegments[safeIdx] || '';
    if (!seg) return null;
    const limit = Math.max(Math.min(seg.length, 2), visibleSpeechChars);
    return {
      key: `${stageSpeech.id}_seg_${safeIdx}`,
      text: seg.slice(0, limit),
    };
  }, [activeSegments, stageSpeech, visibleSpeechChars, latestCharacterMsg?.id]);

  const hasSpeechVisible = Boolean(currentBubble && currentBubble.text.length > 0);
  const isThinkingOrPreparing =
    isReplying || (autoPlayVoice && isLoadingVoice && !hasSpeechVisible);

  return (
    <div
      onPointerDownCapture={() => unlockVoicePlayback()}
      onKeyDownCapture={() => unlockVoicePlayback()}
      className="flex-1 flex flex-col bg-[#F5F4F0] text-stone-900 overflow-hidden relative select-none"
    >

      {/* Minimal Clean Top Bar */}
      <div
        className={`relative z-30 shrink-0 bg-white/95 backdrop-blur-md border-b border-zinc-200/80 ${
          isStandaloneCompanionEntry ? 'pt-[env(safe-area-inset-top)]' : ''
        }`}
      >
        {!isStandaloneCompanionEntry && <PhoneStatusBar timeText={timeText} tone="dark" />}
        <div className="h-[42px] px-2 flex items-center justify-between gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (isStandaloneCompanionEntry) {
                applyPwaModeHeadTags('default', true);
              }
              onBack();
            }}
            aria-label={isStandaloneCompanionEntry ? '打开完整小手机' : '返回桌面'}
            className="min-w-[44px] min-h-[40px] px-2 flex items-center gap-0.5 text-[13px] font-bold text-zinc-700 hover:text-zinc-900 rounded-xl whitespace-nowrap shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
            <span>{isStandaloneCompanionEntry ? '完整手机' : '返回'}</span>
          </button>

          <span className="text-[13px] font-bold text-zinc-900 truncate">
            陪伴 · {activeCharacter.name}
          </span>

          <div className="flex items-center shrink-0">
            {(!isInstalled || !isStandaloneCompanionEntry) && (
              <button
                type="button"
                onClick={openCompanionInstallModal}
                aria-label="将陪伴模式单独添加到真实手机"
                title="单独添加到我的真实手机"
                className="min-w-[36px] min-h-[38px] flex items-center justify-center rounded-xl text-stone-600 hover:bg-stone-100 hover:text-stone-900 transition-colors"
              >
                <Smartphone className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={toggleStageVoiceAutoPlay}
              aria-label={autoPlayVoice ? '关闭语音播报' : '开启语音播报'}
              title={autoPlayVoice ? '语音默认开启（点击静音）' : '语音已静音（点击开启）'}
              className={`min-w-[36px] min-h-[38px] flex items-center justify-center rounded-xl transition-colors ${
                autoPlayVoice ? 'text-stone-900 bg-stone-100' : 'text-stone-500 hover:bg-stone-100'
              }`}
            >
              {autoPlayVoice ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                markUserActivity();
                setHistoryOpen(true);
              }}
              aria-label="查看聊天记录"
              title="聊天记录"
              className={`min-w-[36px] min-h-[38px] flex items-center justify-center rounded-xl transition-colors ${
                historyOpen
                  ? 'text-stone-900 bg-stone-100'
                  : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
              }`}
            >
              <MessageSquareText className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Character Switcher + Outfit + Guitar / Drawing Activity Bar */}
        {(() => {
          const availableChars =
            characters && characters.length > 0 ? characters : [activeCharacter];
          const outfitChoices = COMPANION_CHARACTER_OUTFITS[activeCharacter.id] || [];
          const currentOutfitMeta =
            outfitChoices.find((o) => o.id === companionOutfit) || outfitChoices[0];
          const nextOutfitMeta =
            outfitChoices.length > 1
              ? outfitChoices[(outfitChoices.findIndex((o) => o.id === currentOutfitMeta?.id) + 1) % outfitChoices.length]
              : null;

          return (
            <div className="px-2.5 py-1.5 bg-zinc-50/95 border-t border-zinc-200/70 flex items-center justify-between gap-1.5 overflow-x-auto no-scrollbar">
              <div className="flex items-center gap-1 shrink-0">
                {availableChars.map((ch) => {
                  const isActive = ch.id === activeCharacter.id;
                  const isRemoved = ch.id !== 'char_load' && removedCharIds.includes(ch.id);
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => {
                        if (isRemoved) {
                          setLocalArchiveHint(`「${ch.name}」的陪伴档案已被 Load 移出`);
                          window.setTimeout(() => setLocalArchiveHint(''), 4200);
                          return;
                        }
                        onSelectCharacter?.(ch.id);
                      }}
                      className={`h-7 px-2.5 rounded-full text-[11px] font-bold flex items-center gap-1 transition-colors whitespace-nowrap ${
                        isRemoved
                          ? 'bg-zinc-200/80 text-zinc-400 border border-zinc-200'
                          : isActive
                          ? 'bg-zinc-900 text-white shadow-xs'
                          : 'bg-white text-zinc-700 border border-zinc-200 hover:bg-zinc-100'
                      }`}
                    >
                      {isRemoved && <Lock className="w-3 h-3 shrink-0" />}
                      <span>{ch.name}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {nextOutfitMeta && onChangeOutfit && (
                  <button
                    type="button"
                    onClick={() => onChangeOutfit(nextOutfitMeta.id)}
                    title={`切换为 ${nextOutfitMeta.label}`}
                    className="h-7 px-2 rounded-full bg-white hover:bg-zinc-100 border border-zinc-200 text-[10.5px] font-bold text-zinc-700 flex items-center gap-1 whitespace-nowrap"
                  >
                    <Shirt className="w-3 h-3 text-zinc-500" />
                    <span>{currentOutfitMeta?.label.split('（')[0] || '换装'}</span>
                  </button>
                )}

                {activeCharacter.id === 'char_zuojian' && (
                  <button
                    type="button"
                    onClick={() => {
                      markUserActivity();
                      setGuitarModalOpen(true);
                    }}
                    className="h-7 px-2.5 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[10.5px] font-bold text-rose-700 flex items-center gap-1 whitespace-nowrap"
                  >
                    <Guitar className="w-3 h-3" />
                    <span>弹吉他</span>
                  </button>
                )}

                {activeCharacter.id === 'char_linchuang' && (
                  <button
                    type="button"
                    onClick={() => {
                      markUserActivity();
                      setDrawingModalOpen(true);
                    }}
                    className="h-7 px-2.5 rounded-full bg-sky-50 hover:bg-sky-100 border border-sky-200 text-[10.5px] font-bold text-sky-700 flex items-center gap-1 whitespace-nowrap"
                  >
                    <Palette className="w-3 h-3" />
                    <span>一起画画</span>
                  </button>
                )}
              </div>
            </div>
          );
        })()}
      </div>

      {/* Main Stage + Visual Novel Dialogue Box */}
      <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
        <LoadLive2DStage
          characterId={activeCharacter.id}
          outfit={companionOutfit}
          decor={normalizedDecor}
          emotion={currentEmotion}
          action={currentAction}
          actionSeq={actionSeq}
          isTypingByUser={false}
          isCharacterSpeaking={isSpeakingLip}
          characterName={activeCharacter.name}
          replyText={
            stageSpeech
              ? stageSpeech.segments[stageSpeech.activeIndex] || ''
              : latestCharacterMsg?.text
              ? splitSpokenPauseSegments(latestCharacterMsg.text).slice(-1)[0] || latestCharacterMsg.text
              : ''
          }
          userText={committedUserSpeechRef.current}
          speechKey={
            stageSpeech
              ? `${stageSpeech.id}_seg_${stageSpeech.activeIndex}`
              : latestCharacterMsg?.id || ''
          }
          onInteract={handleTouchInteraction}
        />

        {/* Load Archive Removal / Restoration Prompt Banner */}
        {(archiveNotice || localArchiveHint) && (
          <div className="pointer-events-auto absolute top-2.5 inset-x-3 z-30">
            <div
              className={`rounded-2xl px-3.5 py-2.5 shadow-lg border flex items-start justify-between gap-2 text-[11.5px] leading-snug ${
                archiveNotice?.kind === 'restored'
                  ? 'bg-white/95 border-zinc-200 text-zinc-900'
                  : 'bg-zinc-900/95 border-zinc-700 text-white'
              }`}
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                {archiveNotice ? (
                  <>
                    <div className="font-bold">{archiveNotice.title}</div>
                    <div className="opacity-90">{archiveNotice.message}</div>
                  </>
                ) : (
                  <div className="font-medium">{localArchiveHint}</div>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setLocalArchiveHint('');
                  onDismissArchiveNotice?.();
                }}
                aria-label="关闭档案提示"
                className="p-1 rounded-lg opacity-70 hover:opacity-100 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Top-left Mini Mood Progress Bar */}
        {typeof moodScore === 'number' && !archiveNotice && !localArchiveHint && (
          <div className="pointer-events-none absolute top-2.5 left-3 z-20 flex items-start">
            <div className="pointer-events-auto shrink-0">
              <MoodStatusBar
                score={moodScore}
                characterName={activeCharacter.remark || activeCharacter.name}
                mini
                onClickCard={onOpenLocks}
              />
            </div>
          </div>
        )}

        {/* Bottom gradient scrim for crisp white text contrast without glowing text edges */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 z-10 bg-gradient-to-t from-black/55 via-black/22 to-transparent" />

        {/* Bottom Dialogue / Thinking & Banners directly above the input bar */}
        {(isThinkingOrPreparing || hasSpeechVisible || voiceErrorMsg || errorBanner || sentPhotoPreview) && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 px-3 pb-3 flex flex-col items-center gap-2">
            {errorBanner && (
              <div className="pointer-events-auto w-full overflow-hidden rounded-xl bg-white border border-zinc-200 px-3 py-2 text-xs text-zinc-700 flex items-center justify-between gap-2.5 shadow-xs">
                <div className="flex items-start gap-1.5 min-w-0 flex-1 overflow-hidden">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 text-zinc-500 mt-0.5" />
                  <span className="min-w-0 flex-1 leading-snug break-all [overflow-wrap:anywhere]">{errorBanner}</span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {(failedSnapshot || input.trim() || pendingPhoto) && (
                    <button
                      type="button"
                      onClick={() => {
                        if (failedSnapshot) {
                          void requestCompanionReply(failedSnapshot, {
                            isProactive: failedIsProactive,
                            hiddenCue: failedCue,
                            cameraBase64: failedPhoto?.base64,
                            cameraMimeType: failedPhoto?.mimeType,
                            imageCue: failedPhoto?.imageCue,
                            saveToRecord: !failedIsProactive && !failedCue,
                          });
                        } else {
                          sendUserSpeech(inputValueRef.current || input);
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg bg-zinc-800 text-white font-semibold shrink-0"
                    >
                      重试
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setErrorBanner('')}
                    aria-label="关闭提示"
                    className="p-1 rounded-lg text-zinc-400 hover:text-zinc-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {sentPhotoPreview && (
              <div className="pointer-events-auto w-full flex justify-end pr-0.5">
                <div className="relative rounded-2xl overflow-hidden bg-white p-1 border border-zinc-200/90 shadow-md">
                  <img
                    src={sentPhotoPreview}
                    alt="已发送给 Load 的照片"
                    className="w-20 h-20 object-cover rounded-xl block"
                  />
                  <button
                    type="button"
                    onClick={() => setSentPhotoPreview(null)}
                    aria-label="收起照片预览"
                    className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-zinc-900/75 text-white flex items-center justify-center hover:bg-zinc-900"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              </div>
            )}

            {(isThinkingOrPreparing || hasSpeechVisible || voiceErrorMsg) && (
              <div className="w-full flex flex-col items-center text-center gap-1">
                {isThinkingOrPreparing ? (
                  <div
                    aria-label="思考中"
                    className="text-[18px] leading-none font-semibold tracking-[0.14em] text-white whitespace-pre"
                  >
                    {'『 ⋯⋯ 』'}
                  </div>
                ) : (
                  <>
                    {engine.allowCompanionCallActions &&
                      (stageSpeech?.actionText || (!stageSpeech && latestCharacterMsg?.actionText)) && (
                        <div className="max-w-[90%] px-2 text-[12px] font-medium text-white/85">
                          {`" ${
                            (stageSpeech?.actionText || latestCharacterMsg?.actionText || '')
                              .replace(/^[“"＂]+|[”"＂]+$/g, '')
                              .trim()
                          } "`}
                        </div>
                      )}

                    {currentBubble && (
                      <div
                        key={currentBubble.key}
                        onClick={() => {
                          if (autoPlayVoice && !isPlayingVoice && !isLoadingVoice) {
                            void handleReplayStageVoice(false);
                          }
                        }}
                        className="pointer-events-auto max-w-[92%] px-2 text-center text-[14.5px] font-medium leading-[1.6] text-white select-text break-words whitespace-pre-wrap cursor-pointer"
                      >
                        {`『 ${
                          currentBubble.text
                            .replace(/^[“"＂「『\s]+|[”"＂」』\s]+$/g, '')
                            .trim() || currentBubble.text
                        } 』`}
                      </div>
                    )}

                    {voiceErrorMsg && !isLoadingVoice && !isPlayingVoice && (
                      <button
                        type="button"
                        onClick={() => void handleReplayStageVoice(true)}
                        className="pointer-events-auto mt-0.5 text-[11px] font-semibold text-white/90 hover:text-white underline underline-offset-2"
                      >
                        点击重试日语语音
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Hidden native camera & album inputs */}
      <input
        ref={cameraCaptureInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handlePhotoFileSelected}
        className="hidden"
      />
      <input
        ref={albumInputRef}
        type="file"
        accept="image/*"
        onChange={handlePhotoFileSelected}
        className="hidden"
      />

      {/* Simple Clean Bottom Input Bar */}
      <div className="relative z-30 shrink-0 bg-white/95 border-t border-stone-200/80 px-3 py-2.5">
        {pendingPhoto && (
          <div className="mb-2 flex items-center gap-2.5 rounded-xl bg-stone-100/90 border border-stone-200/80 p-1.5 pr-2.5">
            <img
              src={pendingPhoto.dataUrl}
              alt="待发送照片"
              className="w-12 h-12 rounded-lg object-cover shrink-0 border border-stone-200"
            />
            <span className="flex-1 text-[11.5px] text-stone-600 leading-snug">
              已附加照片，可直接发送或附一句话
            </span>
            <button
              type="button"
              onClick={() => setPendingPhoto(null)}
              aria-label="移除待发送照片"
              className="w-6 h-6 rounded-full bg-stone-200 text-stone-600 hover:bg-stone-300 flex items-center justify-center shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              unlockVoicePlayback();
              markUserActivity();
              void openLiveCamera('environment');
            }}
            aria-label="拍照发送"
            title="拍照给 Load 看"
            className="w-10 h-10 rounded-xl border bg-stone-100 text-stone-700 border-stone-200/80 hover:bg-stone-200 flex items-center justify-center shrink-0 transition-colors"
          >
            <Camera className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              unlockVoicePlayback();
              markUserActivity();
              setAlbumPickerOpen(true);
            }}
            aria-label="发送照片"
            title="选择相册发送照片"
            className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
              pendingPhoto
                ? 'bg-stone-900 text-white border-stone-900'
                : 'bg-stone-100 text-stone-700 border-stone-200/80 hover:bg-stone-200'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
          </button>

          <input
            type="text"
            value={input}
            onPointerDown={() => {
              markUserActivity();
              if (inputValueRef.current.trim().length > 0 || isComposingRef.current) {
                inputActivelyHeldRef.current = true;
                clearDeferredReplyTimer();
              }
            }}
            onFocus={() => {
              markUserActivity();
              isInputFocusedRef.current = true;
              if (inputValueRef.current.trim().length > 0 || isComposingRef.current) {
                inputActivelyHeldRef.current = true;
                clearDeferredReplyTimer();
              }
            }}
            onBlur={() => {
              isInputFocusedRef.current = false;
              isComposingRef.current = false;
              if (inputValueRef.current.trim().length === 0) {
                inputActivelyHeldRef.current = false;
                if (pendingUserReplyRef.current) {
                  const elapsed = Date.now() - lastSentAtRef.current;
                  const waitLeft = Math.max(200, 3000 - elapsed);
                  scheduleDeferredReplyCheck(waitLeft);
                }
              }
            }}
            onCompositionStart={() => {
              isComposingRef.current = true;
              markUserActivity();
              inputActivelyHeldRef.current = true;
              clearDeferredReplyTimer();
            }}
            onCompositionEnd={(e) => {
              isComposingRef.current = false;
              markUserActivity();
              const nextVal = e.currentTarget.value;
              inputValueRef.current = nextVal;
              setInput(nextVal);
              writeCompanionDraft(activeCharacter.id, nextVal);
              if (nextVal.trim().length > 0) {
                inputActivelyHeldRef.current = true;
                clearDeferredReplyTimer();
              } else {
                inputActivelyHeldRef.current = false;
                if (pendingUserReplyRef.current) {
                  scheduleDeferredReplyCheck(3000);
                }
              }
            }}
            onChange={(e) => {
              markUserActivity();
              const nextVal = e.target.value;
              inputValueRef.current = nextVal;
              setInput(nextVal);
              writeCompanionDraft(activeCharacter.id, nextVal);
              if (nextVal.trim().length > 0) {
                inputActivelyHeldRef.current = true;
                clearDeferredReplyTimer();
              } else {
                inputActivelyHeldRef.current = false;
                if (pendingUserReplyRef.current && !isComposingRef.current) {
                  scheduleDeferredReplyCheck(3000);
                }
              }
            }}
            onKeyDown={(e) => {
              if (isComposingRef.current || e.nativeEvent.isComposing || e.keyCode === 229) {
                markUserActivity();
                inputActivelyHeldRef.current = true;
                clearDeferredReplyTimer();
                return;
              }
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendUserSpeech(inputValueRef.current || input);
                return;
              }
              if (e.key.length === 1) {
                markUserActivity();
                inputActivelyHeldRef.current = true;
                clearDeferredReplyTimer();
              }
            }}
            placeholder={pendingPhoto ? '想对这张照片说点什么（可选）' : '请输入'}
            className="flex-1 min-h-[40px] px-3.5 py-1.5 rounded-xl bg-stone-100 border border-stone-200/80 text-[13px] text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-stone-400"
          />
          <button
            type="button"
            disabled={!input.trim() && !pendingPhoto}
            onClick={() => {
              const pending = inputValueRef.current || input;
              if (!pending.trim() && !pendingPhoto) return;
              isComposingRef.current = false;
              sendUserSpeech(pending);
            }}
            aria-label="发送消息"
            className="w-10 h-10 rounded-xl bg-stone-900 text-white hover:bg-stone-800 disabled:opacity-35 flex items-center justify-center shrink-0 transition-colors"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* In-App Live Camera Viewfinder Overlay */}
      {cameraModalOpen && (
        <div className="absolute inset-0 z-50 bg-black flex flex-col">
          <div className="shrink-0 px-3 pt-10 pb-3 flex items-center justify-between text-white">
            <button
              type="button"
              onClick={closeLiveCamera}
              aria-label="关闭相机"
              className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
            <span className="text-[13px] font-semibold tracking-wide">拍给 {activeCharacter.name} 看</span>
            <button
              type="button"
              onClick={handleFlipCamera}
              aria-label="切换前后镜头"
              className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center"
            >
              <SwitchCamera className="w-4 h-4" />
            </button>
          </div>

          <div className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden bg-zinc-950">
            <video
              ref={cameraVideoRef}
              autoPlay
              playsInline
              muted
              className={`w-full h-full object-cover ${cameraFacing === 'user' ? '-scale-x-100' : ''}`}
            />
            {cameraError && (
              <div className="absolute bottom-4 inset-x-4 rounded-xl bg-black/75 text-white text-xs px-3 py-2 text-center">
                {cameraError}
              </div>
            )}
          </div>

          <div className="shrink-0 py-6 px-6 bg-black flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                closeLiveCamera();
                albumInputRef.current?.click();
              }}
              className="w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
              aria-label="从相册选图"
            >
              <ImageIcon className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={handleCaptureLiveFrame}
              aria-label="快门拍照"
              className="w-16 h-16 rounded-full border-4 border-white p-1 flex items-center justify-center active:scale-95 transition-transform"
            >
              <span className="w-full h-full rounded-full bg-white block" />
            </button>
            <div className="w-11 h-11" />
          </div>
        </div>
      )}
      {/* Album-only Picker Sheet opened by Photo Icon */}
      {albumPickerOpen && (
        <div
          onClick={() => setAlbumPickerOpen(false)}
          className="absolute inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[330px] rounded-2xl bg-white border border-zinc-200 p-3 shadow-2xl space-y-2 text-zinc-900 animate-bubble-pop"
          >
            <div className="flex items-center justify-between px-1 pb-1 border-b border-zinc-100">
              <span className="text-[12.5px] font-bold text-zinc-800">发送照片</span>
              <button
                type="button"
                onClick={() => setAlbumPickerOpen(false)}
                aria-label="关闭相册选项"
                className="w-7 h-7 rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setAlbumPickerOpen(false);
                albumInputRef.current?.click();
              }}
              className="w-full h-11 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-[13px] font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <ImageIcon className="w-4 h-4" />
              <span>选择相册</span>
            </button>
          </div>
        </div>
      )}
      {/* Chat History Overlay */}
      {historyOpen && (
        <div className="absolute inset-0 z-40 flex flex-col bg-[#F2F3F5]">
          <div className="shrink-0 bg-white/95 border-b border-zinc-200/80">
            <PhoneStatusBar timeText={timeText} tone="dark" />
            <div className="h-[42px] px-3 flex items-center justify-between gap-2">
              <div className="flex items-baseline gap-1.5 min-w-0">
                <span className="text-[13.5px] font-bold text-zinc-900 truncate">聊天记录</span>
                <span className="text-[11px] font-medium text-zinc-400 tabular-nums shrink-0">
                  {charMessages.length} 条
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {charMessages.length > 0 && !clearChoiceOpen && !selectDeleteMode && (
                  <button
                    type="button"
                    onClick={() => setClearChoiceOpen(true)}
                    className="h-8 px-2.5 mr-2 rounded-xl text-[11.5px] font-semibold text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 inline-flex items-center gap-1 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>清空</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setClearChoiceOpen(false);
                    setSelectDeleteMode(false);
                    setSelectedDeleteIds([]);
                    setHistoryOpen(false);
                  }}
                  aria-label="关闭聊天记录"
                  className="w-8 h-8 rounded-xl text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 flex items-center justify-center transition-colors shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            {clearChoiceOpen && !selectDeleteMode && (
              <div className="px-3 py-2 bg-zinc-50 border-t border-zinc-200/80 flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-semibold text-zinc-700">选择清理方式</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setClearChoiceOpen(false)}
                    className="px-2.5 py-1 rounded-lg bg-white border border-zinc-200 text-[11px] font-semibold text-zinc-600 hover:bg-zinc-50"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setClearChoiceOpen(false);
                      setSelectDeleteMode(true);
                      setSelectedDeleteIds([]);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-zinc-900 text-white text-[11px] font-semibold hover:bg-zinc-800"
                  >
                    选取删除
                  </button>
                  <button
                    type="button"
                    onClick={handleClearAllHistory}
                    className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-semibold hover:bg-rose-700"
                  >
                    全部删除
                  </button>
                </div>
              </div>
            )}
            {selectDeleteMode && (
              <div className="px-3 py-2 bg-zinc-100/95 border-t border-zinc-200/80 flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-semibold text-zinc-700">
                  已选 {selectedDeleteIds.length} 条
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedDeleteIds.length === charMessages.length) {
                        setSelectedDeleteIds([]);
                      } else {
                        setSelectedDeleteIds(charMessages.map((m) => m.id));
                      }
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white border border-zinc-200 text-[11px] font-semibold text-zinc-700"
                  >
                    {selectedDeleteIds.length === charMessages.length ? '取消全选' : '全选'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectDeleteMode(false);
                      setSelectedDeleteIds([]);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white border border-zinc-200 text-[11px] font-semibold text-zinc-600"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    disabled={selectedDeleteIds.length === 0}
                    onClick={handleDeleteSelectedMessages}
                    className="px-2.5 py-1 rounded-lg bg-rose-600 disabled:opacity-40 text-white text-[11px] font-semibold"
                  >
                    删除选中
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto bg-[#FAFAFA] px-3 py-3 space-y-2.5 select-text">
            {charMessages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-6 text-zinc-400 gap-2">
                <MessageSquareText className="w-7 h-7 opacity-45" />
                <p className="text-[12.5px]">
                  还没有聊天记录，先和 {activeCharacter.remark || activeCharacter.name} 说句话吧
                </p>
              </div>
            ) : (
              charMessages.map((msg, idx) => {
                const isUser = msg.sender === 'user';
                const isSystem = msg.sender === 'system_event';
                const d = new Date(msg.timestamp);
                const dateLabel = `${d.getMonth() + 1}月${d.getDate()}日`;
                const prev = idx > 0 ? new Date(charMessages[idx - 1].timestamp) : null;
                const prevDateLabel = prev ? `${prev.getMonth() + 1}月${prev.getDate()}日` : '';
                const showDate = dateLabel !== prevDateLabel;
                const hh = String(d.getHours()).padStart(2, '0');
                const mm = String(d.getMinutes()).padStart(2, '0');
                const timeLabel = `${hh}:${mm}`;
                const isSelected = selectedDeleteIds.includes(msg.id);
                const toggleSelect = () => {
                  if (!selectDeleteMode) return;
                  setSelectedDeleteIds((prevIds) =>
                    prevIds.includes(msg.id)
                      ? prevIds.filter((id) => id !== msg.id)
                      : [...prevIds, msg.id]
                  );
                };
                const displayBodyText = msg.imageUrl
                  ? msg.text === '[发送了一张照片给你看]'
                    ? ''
                    : msg.text.replace(/^\[照片\]\s*/, '')
                  : msg.text;

                return (
                  <React.Fragment key={msg.id}>
                    {showDate && (
                      <div className="flex justify-center py-1">
                        <span className="px-2.5 py-0.5 rounded-full bg-zinc-200/75 text-[10.5px] font-medium text-zinc-500">
                          {dateLabel}
                        </span>
                      </div>
                    )}
                    {isSystem ? (
                      <div
                        onClick={toggleSelect}
                        className={`flex items-center justify-center gap-2 rounded-xl px-2 py-1 ${
                          selectDeleteMode ? 'cursor-pointer hover:bg-zinc-100' : ''
                        }`}
                      >
                        {selectDeleteMode && (
                          <span
                            className={`w-4 h-4 rounded-full border flex items-center justify-center text-[10px] font-bold shrink-0 ${
                              isSelected
                                ? 'bg-zinc-900 border-zinc-900 text-white'
                                : 'bg-white border-zinc-300 text-transparent'
                            }`}
                          >
                            ✓
                          </span>
                        )}
                        <span className="max-w-[82%] text-center text-[11px] text-zinc-400">
                          {msg.text}
                        </span>
                      </div>
                    ) : (
                      <div
                        onClick={toggleSelect}
                        className={`flex items-start gap-2 rounded-2xl transition-colors ${
                          selectDeleteMode ? 'cursor-pointer p-1 hover:bg-zinc-100/80' : ''
                        } ${isSelected ? 'bg-rose-50/70' : ''}`}
                      >
                        {selectDeleteMode && (
                          <span
                            className={`mt-5 w-4 h-4 rounded-full border flex items-center justify-center text-[10px] font-bold shrink-0 ${
                              isSelected
                                ? 'bg-zinc-900 border-zinc-900 text-white'
                                : 'bg-white border-zinc-300 text-transparent'
                            }`}
                          >
                            ✓
                          </span>
                        )}
                        <div className={`flex-1 min-w-0 flex flex-col gap-0.5 ${isUser ? 'items-end' : 'items-start'}`}>
                          <div
                            className={`flex items-center gap-1.5 px-1 text-[10px] text-zinc-400 ${
                              isUser ? 'flex-row-reverse' : 'flex-row'
                            }`}
                          >
                            <span className="font-semibold text-zinc-500">
                              {isUser ? userPersona.name || '用户' : activeCharacter.remark || activeCharacter.name}
                            </span>
                            <span className="tabular-nums">{timeLabel}</span>
                          </div>
                          <div className={`flex flex-col gap-1.5 w-full ${isUser ? 'items-end' : 'items-start'}`}>
                            {msg.imageUrl && (
                              <div
                                className={`max-w-[76%] rounded-2xl overflow-hidden border shadow-2xs ${
                                  isUser
                                    ? 'border-zinc-300/80 rounded-tr-md bg-white'
                                    : 'border-zinc-200/85 rounded-tl-md bg-white'
                                }`}
                              >
                                <img
                                  src={msg.imageUrl}
                                  alt="聊天图片"
                                  referrerPolicy="no-referrer"
                                  className="block max-w-[200px] max-h-[220px] w-auto h-auto object-cover"
                                />
                              </div>
                            )}
                            {!isUser && engine.allowCompanionCallActions && msg.actionText && (
                              <div className="px-1 text-[11.5px] font-medium text-zinc-500">
                                {`" ${msg.actionText.replace(/^[“"＂]+|[”"＂]+$/g, '').trim()} "`}
                              </div>
                            )}
                            {displayBodyText &&
                              splitSpokenPauseSegments(
                                splitActionAndSpokenDialogue(displayBodyText, undefined, false).spokenReply ||
                                  displayBodyText,
                                displayBodyText
                              ).map((sentence, sIdx) => {
                                const cleanSentence = sentence
                                  .replace(/^[“"＂「『\s]+|[”"＂」』\s]+$/g, '')
                                  .trim();
                                const formattedSentence = !isUser
                                  ? `『 ${cleanSentence || sentence} 』`
                                  : sentence;
                                return (
                                  <div
                                    key={`${msg.id}_s_${sIdx}`}
                                    className={`max-w-[84%] px-3 py-2 text-[13px] leading-[1.55] break-words whitespace-pre-wrap shadow-2xs ${
                                      isUser
                                        ? 'bg-zinc-200/85 border border-zinc-300/65 text-zinc-900 rounded-2xl rounded-tr-md'
                                        : 'bg-zinc-100 border border-zinc-200/85 text-zinc-800 rounded-2xl rounded-tl-md'
                                    }`}
                                  >
                                    {formattedSentence}
                                  </div>
                                );
                              })}
                          </div>
                        </div>
                      </div>
                    )}
                  </React.Fragment>
                );
              })
            )}
            <div ref={historyEndRef} />
          </div>
        </div>
      )}
      {/* Standalone Companion Mode Real-Phone Install Modal */}
      {installModalOpen && (
        <div className="absolute inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-[330px] rounded-2xl bg-white border border-zinc-200 p-4 shadow-2xl space-y-3.5 text-zinc-900">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src="/companion-192x192.png"
                  alt="Load陪伴"
                  className="w-11 h-11 rounded-xl border border-zinc-200 object-cover shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-[14px] font-bold text-zinc-900 truncate">
                    单独添加到我的真实手机
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    在手机桌面生成独立的「Load陪伴」图标
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInstallModalOpen(false)}
                aria-label="关闭安装引导"
                className="p-1 rounded-lg text-zinc-400 hover:text-zinc-700 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isInstallable ? (
              <button
                type="button"
                onClick={async () => {
                  const ok = await install();
                  setInstallTip(ok ? '已添加到手机桌面，点开「Load陪伴」即可直接进入' : '你也可以从浏览器菜单选择「添加到主屏幕」');
                }}
                className="w-full h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-[13px] font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                <Smartphone className="w-4 h-4" />
                <span>一键添加到手机桌面</span>
              </button>
            ) : isIOS ? (
              <div className="rounded-xl bg-zinc-50 border border-zinc-200/80 p-3 text-[12px] leading-relaxed text-zinc-700 space-y-1.5">
                <div className="font-bold text-zinc-900 flex items-center gap-1.5">
                  <Share className="w-3.5 h-3.5" />
                  <span>iPhone / iPad 添加说明：</span>
                </div>
                <p>1. 点击 Safari 底部或右上角的「分享」→「添加到主屏幕」，桌面上就会出现独立「Load陪伴」图标。</p>
                <p>2. <span className="font-semibold text-zinc-900">iPad：</span>从 Dock 栏拖动「Load陪伴」到屏幕侧边，即可开启侧拉浮窗或台前调度陪你聊天。</p>
              </div>
            ) : (
              <div className="rounded-xl bg-zinc-50 border border-zinc-200/80 p-3 text-[12px] leading-relaxed text-zinc-700 space-y-1">
                <div className="font-bold text-zinc-900">Android / 浏览器添加步骤：</div>
                <p>打开当前浏览器右上角「⋮」菜单，选择「添加到主屏幕」或「安装应用」，即可把当前独立的陪伴模式添加到手机桌面。</p>
              </div>
            )}

            <button
              type="button"
              onClick={async () => {
                const companionUrl = `${window.location.origin}/?mode=companion`;
                try {
                  await navigator.clipboard.writeText(companionUrl);
                  setCopiedCompanionLink(true);
                  window.setTimeout(() => setCopiedCompanionLink(false), 2200);
                } catch {
                  setInstallTip(`独立链接：${companionUrl}`);
                }
              }}
              className="w-full h-9 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-[12px] font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              {copiedCompanionLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCompanionLink ? '已复制独立陪伴链接' : '复制独立陪伴模式链接'}</span>
            </button>

            {installTip && (
              <div className="text-[11px] leading-snug text-zinc-600 break-all">{installTip}</div>
            )}
          </div>
        </div>
      )}

      <GuitarActivityModal
        isOpen={guitarModalOpen}
        onClose={() => setGuitarModalOpen(false)}
        characterName={activeCharacter.name}
        onSendGuitarPerformance={(summaryText: string, mode: GuitarSessionMode) => {
          markUserActivity();
          onUserSpoke?.(summaryText);
          onRivalActivityTurn?.(activeCharacter.id, summaryText, 2);
          const userMsg: ChatMessage = {
            id: `comp_guitar_${Date.now()}`,
            characterId: activeCharacter.id,
            sender: 'user',
            text: summaryText,
            timestamp: Date.now(),
          };
          const nextSnapshot = [...companionMessagesRef.current, userMsg];
          companionMessagesRef.current = nextSnapshot;
          onUpdateMessages(nextSnapshot);
          const modeCue =
            mode === 'listen'
              ? '[吉他互动提示：你刚刚给对方弹了一段吉他，请顺着琴弦余音和她的反应自然说话，带一点你的痞气或隐藏的温柔。]'
              : mode === 'play_for'
              ? '[吉他互动提示：对方刚刚在陪伴界面亲手拨弦弹了吉他给你听，请认真评价她弹的节奏和音色，真诚夸她或轻轻指导一下。]'
              : '[吉他互动提示：你们刚刚一起合奏了一段吉他，旋律慢慢叠在一起，气氛很好，自然接话。]';
          void requestCompanionReply(nextSnapshot, {
            hiddenCue: `${summaryText}\n${modeCue}`,
            saveToRecord: true,
          });
        }}
      />

      <DrawingCanvasModal
        isOpen={drawingModalOpen}
        onClose={() => setDrawingModalOpen(false)}
        characterName={activeCharacter.name}
        onSendDrawingToLinchuang={(dataUrl, usedColors, coDrawnByLinchuang) => {
          markUserActivity();
          const colorText = usedColors.length > 0 ? usedColors.join('、') : '天蓝';
          const summaryText = coDrawnByLinchuang
            ? `[和林创一起画画] 我选了 ${colorText} 画画，林创也跟着我在画纸上添了几笔。`
            : `[画给林创看] 我用 ${colorText} 画了一张图拿给林创看。`;
          onUserSpoke?.(summaryText);
          onRivalActivityTurn?.(activeCharacter.id, summaryText, 2);
          const commaIdx = dataUrl.indexOf(',');
          const mimeType = commaIdx > 5 ? dataUrl.slice(5, commaIdx).split(';')[0] || 'image/png' : 'image/png';
          const base64 = commaIdx > 0 ? dataUrl.slice(commaIdx + 1) : '';
          const userMsg: ChatMessage = {
            id: `comp_draw_${Date.now()}`,
            characterId: activeCharacter.id,
            sender: 'user',
            text: summaryText,
            imageUrl: dataUrl,
            timestamp: Date.now(),
          };
          const nextSnapshot = [...companionMessagesRef.current, userMsg];
          companionMessagesRef.current = nextSnapshot;
          onUpdateMessages(nextSnapshot);
          setSentPhotoPreview(dataUrl);
          void requestCompanionReply(nextSnapshot, {
            cameraBase64: base64 || undefined,
            cameraMimeType: mimeType,
            imageCue: `${summaryText} 请你用美术生温和细致的眼光认真看这张画布上的笔触、配色与留白，具体夸奖或温柔点评你们一起完成的画面。`,
            saveToRecord: true,
          });
        }}
      />
    </div>
  );
};
