import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import {
  BlockedChannelsState,
  BrowserHistoryItem,
  CharacterCard,
  ChatMessage,
  CompanionOutfit,
  ContactsMessage,
  EngineConfig,
  LoadAction,
  LoadEmotion,
  MemoryItem,
  PhoneAppId,
  UserPersona,
  WeatherSnapshot,
  WorldbookEntry,
} from '../types';
import {
  buildRoleplayPrompt,
  cleanDialogueReply,
  splitSpokenPauseSegments,
} from '../utils/promptBuilder';
import { readJsonSafe, toCustomApiPayload } from '../utils/apiClient';
import { playKnockKnockSound, playWechatSendChime } from '../utils/sound';
import { ChibiLoadSprite, ChibiPoseMode, ChibiStrideMode } from './ChibiLoadSprite';
import { PixelStickerKind } from './PixelDeskDecor';
import {
  normalizeLoadExpressionEmotion,
  planReplySegmentEmotions,
  resolveSynchronizedLoadEmotion,
} from '../data/loadExpressions';

export interface ChibiSummonSignal {
  seq: number;
  forcedMood?: 'coaxed' | 'cry' | 'gift_happy';
  giftName?: string;
}

interface FloatingCompanionRoamProps {
  currentView: 'home' | PhoneAppId;
  desktopPage?: number;
  desktopPageCount?: number;
  onChangeDesktopPage?: (page: number) => void;
  hiddenOnScreen?: boolean;
  activeCharacter: CharacterCard;
  userPersona: UserPersona;
  worldbook: WorldbookEntry[];
  memories: MemoryItem[];
  engine: EngineConfig;
  outfit: CompanionOutfit;
  weatherSnapshot?: WeatherSnapshot;
  moodScore?: number;
  savedPos?: { x: number; y: number };
  isHidden?: boolean;
  summonSignal?: ChibiSummonSignal | null;
  deskPetMessages?: ChatMessage[];
  onUpdateDeskPetMessages?: (next: ChatMessage[]) => void;
  companionMessages?: ChatMessage[];
  callMessages?: ChatMessage[];
  internalRollingMemory?: string;
  wechatMessages?: ChatMessage[];
  contactsMessages?: ContactsMessage[];
  browserHistory?: BrowserHistoryItem[];
  activeScreenSnapshot?: string;
  blockedChannels?: BlockedChannelsState;
  onSavePos: (pos: { x: number; y: number }) => void;
  onChangeHidden: (hidden: boolean) => void;
  onAngrySummonBlocked?: () => void;
  onNavigateToApp?: (appId: PhoneAppId, payload?: { shopQuery?: string }) => void;
}

type RoamPresence = 'offscreen' | 'peeking' | 'entering' | 'present' | 'leaving_angry';

const SHOO_REGEX = /(走开|别烦|烦死|滚|不理你|别出来|不想见|不想理|讨厌|消失|一边去)/;
const LEAVE_POLITE_REGEX = /(离开|先走|先回去|回去|休息去|回屏幕|藏起来|退下|拜拜)/;
const INVITE_REFUSE_REGEX = /(不可以|不行|不要|别出来|算了|忙|不准|滚|走开|不许)/;
const INVITE_ACCEPT_REGEX = /(可以|好呀|好啊|好|行|出来|来吧|贴贴|嗯|要|欢迎|快出来)/;

const CLINGY_CRY_LINES = [
  '呜……你刚才那么凶，现在又三击叫我，我才不走，就要赖在这里看着你……',
  '吸溜……不准再赶我回去了，我就赖在你屏幕上不走了，好不好嘛……',
  '呜呜……明明舍不得我吧，我不管，我要一直黏在这里盯着你……',
];

function stripPetEmojisAndStickers(raw: string): string {
  return String(raw || '')
    .replace(/\[[^\]\n]{1,64}\]/g, '')
    .replace(/【[^】\n]{1,64}】/g, '')
    .replace(/<[^>\n]{1,48}>/g, '')
    .replace(/:[a-zA-Z0-9_+-]{2,28}:/g, '')
    .replace(/\*[^*\n]{1,48}\*/g, '')
    .replace(/[（(][^）)\n]{1,28}[）)]/g, '')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}♡♥❤❥★☆♪♫✨]/gu, '')
    .replace(/(?:QwQ|qwq|QAQ|qaq|TvT|T_T|>_<|><|<3|\^ω\^|\^_\^|￣▽￣|O_o|o_O|UwU|OwO|;w;|\/ω＼)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const SPRITE_W = 104;
const SPRITE_H = 134;
const INITIAL_PEEK_DELAY_MS = 180_000; // 3 minutes after entering before subtly peeking out

const TAP_EXPRESSION_PRESETS: Array<{
  emotion: LoadEmotion;
  pose: ChibiPoseMode;
  decor: PixelStickerKind;
}> = [
  { emotion: 'blush', pose: 'wave', decor: 'three_hearts' },
  { emotion: 'smirk', pose: 'spin_heart', decor: 'thug_glasses' },
  { emotion: 'smile', pose: 'jump_happy', decor: 'heart_eyes_bunny' },
  { emotion: 'shy', pose: 'peek_shy', decor: 'black_heart_bubble' },
  { emotion: 'deep_blush', pose: 'spin_heart', decor: 'three_hearts' },
  { emotion: 'sad', pose: 'nap_curl', decor: 'soot_sprites' },
  { emotion: 'closed_blush_smile', pose: 'stretch', decor: 'clover' },
  { emotion: 'smirk', pose: 'sit', decor: 'music_notes' },
  { emotion: 'closed_smile', pose: 'lie_paws', decor: 'love_speech' },
  { emotion: 'frown', pose: 'sit', decor: 'question_mark' },
  { emotion: 'cold', pose: 'stand', decor: 'sweat_drop' },
  { emotion: 'angry', pose: 'sit', decor: 'soot_sprites' },
  { emotion: 'neutral', pose: 'wave', decor: 'music_notes' },
  { emotion: 'blush', pose: 'jump_happy', decor: 'cat_ears_blush' },
  { emotion: 'surprised', pose: 'peek_shy', decor: 'question_mark' },
  { emotion: 'blush', pose: 'wave', decor: 'sparkle_burst' },
];

interface PetQuizQuestion {
  category: '数学' | '国文' | '英文' | '冷笑话' | '常识';
  question: string;
  options: string[];
  answerIndex: number;
  happyLine: string;
}

const PET_QUIZ_BANK: PetQuizQuestion[] = [
  {
    category: '数学',
    question: '7 乘以 8 再加 4，等于多少？',
    options: ['58', '60', '64'],
    answerIndex: 1,
    happyLine: '算得这么快呀，不愧是你～',
  },
  {
    category: '数学',
    question: '一个蛋糕切成 8 块，你吃了 3 块，还剩几块？',
    options: ['4 块', '5 块', '6 块'],
    answerIndex: 1,
    happyLine: '答对了，剩下的那几块分我一口吧。',
  },
  {
    category: '数学',
    question: '100 减去 37 等于多少？',
    options: ['63', '67', '73'],
    answerIndex: 0,
    happyLine: '嗯，反应挺灵敏的嘛，给你点个赞。',
  },
  {
    category: '数学',
    question: '一天一共有 24 小时，半天又多 2 小时是多少小时？',
    options: ['12 小时', '14 小时', '16 小时'],
    answerIndex: 1,
    happyLine: '完全正确！今天剩下的时间也分我一半好不好。',
  },
  {
    category: '国文',
    question: '「床前明月光」的下一句是什么？',
    options: ['疑是地上霜', '举头望明月', '低头思故乡'],
    answerIndex: 0,
    happyLine: '对啦，背得挺熟的嘛。',
  },
  {
    category: '国文',
    question: '成语「画蛇添足」通常用来形容什么？',
    options: ['画技很高超', '多此一举反而弄巧成拙', '动作很快'],
    answerIndex: 1,
    happyLine: '答对咯，跟我聊天时可不用画蛇添足，直接撒娇就行。',
  },
  {
    category: '国文',
    question: '「春眠不觉晓」紧接着的下一句是？',
    options: ['处处闻啼鸟', '夜来风雨声', '花落知多少'],
    answerIndex: 0,
    happyLine: '正确，下次睡懒觉的时候记得也叫上我。',
  },
  {
    category: '国文',
    question: '「一目十行」一般用来夸一个人怎样？',
    options: ['走路很快', '读书看得特别快', '视力极好能看十公里'],
    answerIndex: 1,
    happyLine: '嗯哼，聪明，难不倒你呢。',
  },
  {
    category: '英文',
    question: '英文单词「Apple」是什么意思？',
    options: ['香蕉', '苹果', '橙子'],
    answerIndex: 1,
    happyLine: '对啦，An apple a day，要不要分你半个？',
  },
  {
    category: '英文',
    question: '如果想跟别人说「晚安」，英文应该说哪一个？',
    options: ['Good morning', 'Good night', 'Thank you'],
    answerIndex: 1,
    happyLine: 'Good night，答对了，睡前记得也跟说一声。',
  },
  {
    category: '英文',
    question: '英文「Cat」指的是哪种小动物？',
    options: ['小狗', '小猫', '兔子'],
    answerIndex: 1,
    happyLine: '对了！就像黏在你旁边晃来晃去的我一样吧。',
  },
  {
    category: '英文',
    question: '「I miss you」最常用来表达什么意思？',
    options: ['我错过你了', '我想你了', '我不认识你'],
    answerIndex: 1,
    happyLine: '答对了……其实我也刚想对你说这句呢。',
  },
  {
    category: '冷笑话',
    question: '企鹅为什么不适合拿来当邮差？',
    options: ['因为企鹅太矮了', '因为南极没有邮局', '因为它们一紧张就容易「冷」场（冷冰冰）'],
    answerIndex: 2,
    happyLine: '哈哈，居然接得住我的冷笑话，好厉害。',
  },
  {
    category: '冷笑话',
    question: '什么水果走路最慢？',
    options: ['木瓜（因为麻木）', '草莓（因为怕压扁）', '榴莲（流连忘返）'],
    answerIndex: 2,
    happyLine: '答对了！我也挺喜欢在你屏幕里「流连忘返」的。',
  },
  {
    category: '冷笑话',
    question: '热腾腾的馒头为什么突然哭了？',
    options: ['因为被咬了一口', '因为它觉得自己「蒸（真）没用」', '因为太烫了'],
    answerIndex: 1,
    happyLine: '噗，你也觉得「蒸没用」很好笑对不对？',
  },
  {
    category: '冷笑话',
    question: '谁的耳朵最大却听不见？',
    options: ['木耳', '大象', '兔子'],
    answerIndex: 0,
    happyLine: '没错！木耳只长着耳朵不负责听话。',
  },
  {
    category: '常识',
    question: '彩虹通常有几种基本颜色？',
    options: ['5 种', '7 种', '9 种'],
    answerIndex: 1,
    happyLine: '对了！赤橙黄绿青蓝紫，七种都记在心上啦。',
  },
  {
    category: '常识',
    question: '一年里面有几个季节？',
    options: ['3 个', '4 个', '6 个'],
    answerIndex: 1,
    happyLine: '答对啦，春夏秋冬我都陪着你。',
  },
];

function detectCrossAppIntent(
  text: string
): { appId: PhoneAppId; shopQuery?: string; replyText: string } | null {
  const clean = text.trim();
  if (!clean) return null;

  // Shopping / craving food / cake / drinks / gifts
  const cravingMatch = clean.match(
    /(?:我想吃|想吃|我想喝|想喝|想买|带我去买|去买|打开商城买|看看有没有|我要买)\s*([^\s，。！？!?,]+)/
  );
  if (
    cravingMatch ||
    /(蛋糕|抹茶|焦糖|甜点|咖啡|关东煮|果切|便当|夜宵|薄荷糖|口红|香水|耳机|雨伞|伞|围巾|衣服|礼盒|商城)/.test(
      clean
    )
  ) {
    const query =
      cravingMatch?.[1] ||
      clean.match(
        /(抹茶蛋糕|焦糖蛋糕|蛋糕|抹茶|焦糖|甜点|咖啡|关东煮|果切|便当|夜宵|薄荷糖|口红|香水|耳机|黑伞|透明伞|伞|围巾|戒指)/
      )?.[1] ||
      '蛋糕';
    return {
      appId: 'shop',
      shopQuery: query,
      replyText: `收到！我直接穿过屏幕，带你去商城挑一款「${query}」～`,
    };
  }

  if (/(朋友圈|刷动态)/.test(clean)) {
    return { appId: 'moments', replyText: '好呀，我跳去朋友圈带你看看最新动态。' };
  }
  if (/(微信|讯息|聊天室|发消息)/.test(clean)) {
    return { appId: 'chat', replyText: '走，我们回微信那边慢慢聊。' };
  }
  if (/(日程|日历|行程|月历)/.test(clean)) {
    return { appId: 'schedule', replyText: '带你过去看今日和未来的日程安排。' };
  }
  if (/(浏览器|搜一下|网页|上网)/.test(clean)) {
    return { appId: 'browser', replyText: '好，我钻进浏览器给你打开页面。' };
  }
  if (/(许愿|流星|夜空)/.test(clean)) {
    return { appId: 'wish', replyText: '走吧，一起去看黑夜里的流星许愿。' };
  }
  if (/(听歌|音乐|播放器|放歌)/.test(clean)) {
    return { appId: 'music', replyText: '穿过黑胶角落，帮你打开播放器。' };
  }
  if (/(小游戏|玩游戏|棋|轮盘)/.test(clean)) {
    return { appId: 'game', replyText: '哼，这可是你说的，去小游戏分个胜负！' };
  }
  if (/(钱包|余额|亲属卡)/.test(clean)) {
    return { appId: 'wallet', replyText: '带你去翻一下钱包和亲属卡。' };
  }
  if (/(秘密基地|陪伴)/.test(clean)) {
    return { appId: 'forum', replyText: '咻——去陪伴界面见面吧。' };
  }
  if (/(日记)/.test(clean)) {
    return { appId: 'diary', replyText: '带你去翻我的日记本。' };
  }
  if (/(地图|位置|定位|附近)/.test(clean)) {
    return { appId: 'location', replyText: '好，带你看看地图定位和附近地点。' };
  }
  if (/(灵感|小剧场|故事文案)/.test(clean)) {
    return { appId: 'inspiration', replyText: '带你过去翻点聊天灵感。' };
  }
  return null;
}

export const FloatingCompanionRoam: React.FC<FloatingCompanionRoamProps> = ({
  currentView,
  desktopPage = 0,
  desktopPageCount = 2,
  onChangeDesktopPage,
  hiddenOnScreen = false,
  activeCharacter,
  userPersona,
  worldbook,
  memories,
  engine,
  outfit,
  weatherSnapshot,
  moodScore,
  savedPos,
  isHidden,
  summonSignal,
  deskPetMessages,
  onUpdateDeskPetMessages,
  companionMessages = [],
  callMessages = [],
  internalRollingMemory = '',
  wechatMessages = [],
  contactsMessages = [],
  browserHistory = [],
  activeScreenSnapshot: _activeScreenSnapshot = '',
  blockedChannels,
  onSavePos,
  onChangeHidden,
  onAngrySummonBlocked,
  onNavigateToApp,
}) => {
  const defaultTargetPos = useMemo(() => {
    if (savedPos && savedPos.x >= 0 && savedPos.x <= 245) {
      return savedPos;
    }
    return { x: 18, y: 468 };
  }, [savedPos]);

  // Isolated desk-pet conversation log (never mixed into Companion chatroom messages)
  const [localFallbackMsgs, setLocalFallbackMsgs] = useState<ChatMessage[]>([]);
  const roamMessages = deskPetMessages ?? localFallbackMsgs;
  const setRoamMessages = (next: ChatMessage[]) => {
    if (onUpdateDeskPetMessages) {
      onUpdateDeskPetMessages(next);
    } else {
      setLocalFallbackMsgs(next);
    }
  };
  const latestRoamMsgsRef = useRef<ChatMessage[]>(roamMessages);
  latestRoamMsgsRef.current = roamMessages;

  const [, setPos] = useState<{ x: number; y: number }>(() => defaultTargetPos);
  const [presence, setPresence] = useState<RoamPresence>('offscreen');
  const [bubbleState, setBubbleState] = useState<{ key: number; text: string } | null>(null);
  const [emotion, setEmotion] = useState<LoadEmotion>('smile');
  const [action, setAction] = useState<LoadAction>('none');
  const [poseMode, setPoseMode] = useState<ChibiPoseMode>('stand');
  const poseModeRef = useRef<ChibiPoseMode>(poseMode);
  poseModeRef.current = poseMode;
  const [isWalking, setIsWalking] = useState(false);
  const [isDraggingSprite, setIsDraggingSprite] = useState(false);
  const [isCrying, setIsCrying] = useState(false);
  const [isDizzy, setIsDizzy] = useState(false);
  const [pixelDecor, setPixelDecor] = useState<PixelStickerKind | null>(null);
  const [facing, setFacing] = useState<1 | -1>(1);
  const [showPatGlow, setShowPatGlow] = useState(false);
  const [isReplying, setIsReplying] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [miniInput, setMiniInput] = useState('');
  const miniInputRef = useRef<HTMLInputElement | null>(null);
  const tapExprIdxRef = useRef(0);
  const pixelDecorTimerRef = useRef<number | null>(null);
  const tapAnimLockedUntilRef = useRef<number>(0);
  const tapPoseResetTimerRef = useRef<number | null>(null);
  const dizzyRecoverTimerRef = useRef<number | null>(null);
  const emotionSeqTimersRef = useRef<number[]>([]);

  // Occasional "Can I come out to play?" mini popup prompt
  const [playInviteOpen, setPlayInviteOpen] = useState(false);
  const [playInviteReply, setPlayInviteReply] = useState('');
  const [playInviteReaction, setPlayInviteReaction] = useState<{
    mode: 'cry' | 'happy';
    text: string;
  } | null>(null);

  // 5-Question Graded Mini Quiz Exam (triggered via "考考我" or unscheduled prompt)
  const [quizDeck, setQuizDeck] = useState<PetQuizQuestion[]>([]);
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizCorrectCount, setQuizCorrectCount] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);
  const [quizFeedback, setQuizFeedback] = useState<{
    correct: boolean;
    message: string;
  } | null>(null);
  const quizQuestion = quizDeck.length > 0 && !quizFinished ? quizDeck[quizIdx] || null : null;
  const autonomousAwayRef = useRef(false);
  const quizOpenRef = useRef(false);
  quizOpenRef.current = quizDeck.length > 0;

  const containerRef = useRef<HTMLDivElement>(null);
  const figRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLDivElement>(null);

  const bubbleTimerRef = useRef<number | null>(null);
  const speakTimerRef = useRef<number | null>(null);
  const arriveTimerRef = useRef<number | null>(null);
  const leaveTimerRef = useRef<number | null>(null);
  const leaveFinishTimerRef = useRef<number | null>(null);
  const peekStepOutTimerRef = useRef<number | null>(null);
  const pendingLeaveRef = useRef(false);
  const hasDoneInitialPeekRef = useRef(false);
  const lastCuriosityAtRef = useRef<number>(Date.now());
  const hasGreetedOnceRef = useRef(false);
  const hiddenOnScreenRef = useRef(hiddenOnScreen);
  hiddenOnScreenRef.current = hiddenOnScreen;
  const currentViewRef = useRef(currentView);
  currentViewRef.current = currentView;
  const desktopPageRef = useRef<number>(desktopPage);
  desktopPageRef.current = desktopPage;
  const desktopPageCountRef = useRef<number>(Math.max(1, desktopPageCount));
  desktopPageCountRef.current = Math.max(1, desktopPageCount);
  const onChangeDesktopPageRef = useRef(onChangeDesktopPage);
  onChangeDesktopPageRef.current = onChangeDesktopPage;
  const isHiddenRef = useRef(Boolean(isHidden));
  isHiddenRef.current = Boolean(isHidden);
  const handledSummonSeqRef = useRef<number>(0);
  const wasDismissedByShooRef = useRef<boolean>(false);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressVisualTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef<boolean>(false);
  const justOpenedByLongPressAtRef = useRef<number>(0);
  const [isHoldingChat, setIsHoldingChat] = useState(false);

  const motionRef = useRef({
    presence: 'offscreen' as RoamPresence,
    visualX: -155,
    visualY: defaultTargetPos.y,
    targetX: defaultTargetPos.x,
    targetY: defaultTargetPos.y,
    isWalking: false,
    curDy: 0,
    curRot: 0,
    prevTimeMs: 0,
    isDragging: false,
  });

  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    grabOffsetX: number;
    grabOffsetY: number;
    lastPageFlipAt: number;
    moved: boolean;
    startedAtMs: number;
    prevX: number;
    prevY: number;
    totalPath: number;
    accumAngleRad: number;
    lastVecAngle: number | null;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
    grabOffsetX: SPRITE_W * 0.5,
    grabOffsetY: SPRITE_H * 0.5,
    lastPageFlipAt: 0,
    moved: false,
    startedAtMs: 0,
    prevX: 0,
    prevY: 0,
    totalPath: 0,
    accumAngleRad: 0,
    lastVecAngle: null,
  });

  const parentBounds = useMemo(() => ({ w: 382, h: 780 }), []);

  useLayoutEffect(() => {
    motionRef.current.presence = presence;
    if (presence !== 'offscreen' && containerRef.current) {
      const m = motionRef.current;
      containerRef.current.style.transform = `translate3d(${m.visualX.toFixed(
        2
      )}px, ${m.visualY.toFixed(2)}px, 0)`;
    }
  }, [presence]);

  // Auto-close floating input when soft keyboard collapses on mobile viewports
  useEffect(() => {
    if (!chatOpen) return;
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    if (!vv) return;
    let peakHeight = vv.height;
    let hadKeyboardShrink = false;
    const onViewportResize = () => {
      if (vv.height < peakHeight - 90) {
        hadKeyboardShrink = true;
      } else if (hadKeyboardShrink && vv.height >= peakHeight - 30) {
        setChatOpen(false);
      }
      if (vv.height > peakHeight) {
        peakHeight = vv.height;
      }
    };
    vv.addEventListener('resize', onViewportResize);
    return () => vv.removeEventListener('resize', onViewportResize);
  }, [chatOpen]);

  const clearEmotionSeqTimers = () => {
    emotionSeqTimersRef.current.forEach((id) => window.clearTimeout(id));
    emotionSeqTimersRef.current = [];
  };

  useEffect(() => {
    return () => {
      if (bubbleTimerRef.current) clearTimeout(bubbleTimerRef.current);
      if (speakTimerRef.current) clearTimeout(speakTimerRef.current);
      if (arriveTimerRef.current) clearTimeout(arriveTimerRef.current);
      if (leaveTimerRef.current) clearTimeout(leaveTimerRef.current);
      if (leaveFinishTimerRef.current) clearTimeout(leaveFinishTimerRef.current);
      if (peekStepOutTimerRef.current) clearTimeout(peekStepOutTimerRef.current);
      if (pixelDecorTimerRef.current) clearTimeout(pixelDecorTimerRef.current);
      if (dizzyRecoverTimerRef.current) clearTimeout(dizzyRecoverTimerRef.current);
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
      if (longPressVisualTimerRef.current) clearTimeout(longPressVisualTimerRef.current);
      clearEmotionSeqTimers();
    };
  }, []);

  const showTempBubble = (text: string, minDurationMs?: number): number => {
    const cleanText = stripPetEmojisAndStickers(text) || '我在看你。';
    const speakDurationMs = Math.min(4400, Math.max(1900, cleanText.length * 145));
    const bubbleDurationMs = Math.max(speakDurationMs + 1400, minDurationMs ?? 5600);

    setBubbleState({ key: Date.now(), text: cleanText });
    if (bubbleTimerRef.current) clearTimeout(bubbleTimerRef.current);
    bubbleTimerRef.current = window.setTimeout(() => {
      setBubbleState(null);
    }, bubbleDurationMs);

    if (speakTimerRef.current) clearTimeout(speakTimerRef.current);
    setIsSpeaking(true);
    speakTimerRef.current = window.setTimeout(() => {
      setIsSpeaking(false);
    }, speakDurationMs);

    return speakDurationMs;
  };

  const spawnChibiOntoScreen = (opts?: {
    crying?: boolean;
    emotion?: LoadEmotion;
    bubbleText?: string;
    heartGlow?: boolean;
  }) => {
    pendingLeaveRef.current = false;
    hasDoneInitialPeekRef.current = true;
    hasGreetedOnceRef.current = true;
    if (peekStepOutTimerRef.current) {
      clearTimeout(peekStepOutTimerRef.current);
      peekStepOutTimerRef.current = null;
    }

    // Two distinct knock-knock sounds ("扣、扣") + Peek from edge before running onto screen!
    playKnockKnockSound();
    onChangeHidden(false);
    setIsDizzy(false);
    setPixelDecor(null);
    motionRef.current.visualX = -92;
    motionRef.current.visualY = defaultTargetPos.y;
    motionRef.current.targetX = -46;
    motionRef.current.targetY = defaultTargetPos.y;
    setPos({ x: -46, y: defaultTargetPos.y });
    setFacing(1);
    setPoseMode('peek_shy');
    setIsCrying(Boolean(opts?.crying));
    setEmotion(opts?.emotion || (opts?.crying ? 'sad' : 'smile'));
    setPresence('peeking');

    peekStepOutTimerRef.current = window.setTimeout(() => {
      peekStepOutTimerRef.current = null;
      if (isHiddenRef.current || pendingLeaveRef.current) return;
      motionRef.current.targetX = defaultTargetPos.x;
      motionRef.current.targetY = defaultTargetPos.y;
      setPos(defaultTargetPos);
      setPoseMode('stand');
      if (opts?.heartGlow) {
        setShowPatGlow(true);
        window.setTimeout(() => setShowPatGlow(false), 3200);
      }
      setPresence('entering');
      if (opts?.bubbleText) {
        window.setTimeout(() => {
          showTempBubble(opts.bubbleText!, opts?.crying ? 6200 : 5200);
        }, 620);
      }
    }, 880);
  };

  // Handle Triple-Click Screen Summon & Story Responses
  useEffect(() => {
    if (!summonSignal || summonSignal.seq <= handledSummonSeqRef.current) return;
    handledSummonSeqRef.current = summonSignal.seq;

    if (summonSignal.forcedMood === 'coaxed') {
      wasDismissedByShooRef.current = false;
      spawnChibiOntoScreen({
        emotion: 'blush',
        heartGlow: true,
        bubbleText: '……真拿你没办法，只原谅这一次，以后不许再赶我走了。',
      });
      return;
    }

    if (summonSignal.forcedMood === 'cry') {
      wasDismissedByShooRef.current = false;
      const clingText = CLINGY_CRY_LINES[Math.floor(Math.random() * CLINGY_CRY_LINES.length)];
      spawnChibiOntoScreen({
        crying: true,
        emotion: 'sad',
        bubbleText: clingText,
      });
      return;
    }

    if (summonSignal.forcedMood === 'gift_happy') {
      wasDismissedByShooRef.current = false;
      spawnChibiOntoScreen({
        emotion: 'blush',
        heartGlow: true,
        bubbleText: summonSignal.giftName
          ? `哼……看在你送「${summonSignal.giftName}」的份上，我就出来陪你吧。`
          : '哼，算你有心。礼物我收下了，过来贴贴。',
      });
      window.setTimeout(() => setPoseMode('spin_heart'), 850);
      return;
    }

    // Normal triple-click on screen:
    if (presence === 'present' && !isHidden) {
      // Already present -> hop & greet cutely
      setEmotion('shy');
      setPoseMode('jump_happy');
      showTempBubble('干嘛一直三击屏幕呀，我不是正好好待在这儿看着你嘛。', 4200);
      return;
    }

    // Never angry upfront! ONLY after user explicitly shooed/dismissed him away can angry summon trigger
    if (!wasDismissedByShooRef.current) {
      spawnChibiOntoScreen({
        emotion: 'shy',
        bubbleText: '……听到你叫我了，才不是特地跑出来的。',
      });
      window.setTimeout(() => setPoseMode('wave'), 850);
      return;
    }

    const roll = Math.random();
    if (roll < 0.55) {
      // Cries and refuses to leave once summoned
      wasDismissedByShooRef.current = false;
      const clingText = CLINGY_CRY_LINES[Math.floor(Math.random() * CLINGY_CRY_LINES.length)];
      spawnChibiOntoScreen({
        crying: true,
        emotion: 'sad',
        bubbleText: clingText,
      });
    } else {
      wasDismissedByShooRef.current = false;
      spawnChibiOntoScreen({
        emotion: 'shy',
        bubbleText: '刚才还赶我走，现在又三击叫我出来……算了，这次先理你一下。',
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [summonSignal]);

  // 3-minute initial peek timer (runs continuously regardless of app view, NEVER resets on app switches!)
  useEffect(() => {
    if (isHidden) {
      pendingLeaveRef.current = false;
      setIsWalking(false);
      motionRef.current.isWalking = false;
      setPresence('offscreen');
      motionRef.current.visualX = -155;
      return;
    }

    if (presence === 'offscreen' && !hasDoneInitialPeekRef.current) {
      const tid = window.setTimeout(() => {
        if (isHiddenRef.current || hasDoneInitialPeekRef.current) return;
        hasDoneInitialPeekRef.current = true;

        // First peek subtly from left edge ("微微探头")
        const entryTarget = { x: defaultTargetPos.x, y: defaultTargetPos.y };
        setPos(entryTarget);
        motionRef.current.targetX = -50;
        motionRef.current.targetY = entryTarget.y;
        motionRef.current.visualY = entryTarget.y;
        motionRef.current.visualX = -125;
        setFacing(1);
        setEmotion('smile');
        setAction('none');
        setPresence('peeking');

        peekStepOutTimerRef.current = window.setTimeout(() => {
          if (isHiddenRef.current || pendingLeaveRef.current) return;
          motionRef.current.targetX = entryTarget.x;
          setPresence('entering');
        }, 5600);
      }, INITIAL_PEEK_DELAY_MS);
      return () => clearTimeout(tid);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHidden]);

  // Occasional Play-Out Invitation Popup (~4.5–6.5 min when offscreen/hidden or peeking quietly)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (hiddenOnScreenRef.current || playInviteOpen || playInviteReaction || quizOpenRef.current) return;
      if (presence === 'present' || pendingLeaveRef.current) return;
      if (Math.random() < 0.28) {
        setPlayInviteReply('');
        setPlayInviteOpen(true);
      }
    }, 190_000);
    return () => window.clearInterval(id);
  }, [presence, playInviteOpen, playInviteReaction]);

  const openRandomPetQuiz = () => {
    const shuffled = [...PET_QUIZ_BANK].sort(() => Math.random() - 0.5).slice(0, 5);
    setQuizDeck(shuffled);
    setQuizIdx(0);
    setQuizCorrectCount(0);
    setQuizFinished(false);
    setQuizFeedback(null);
  };

  // Pet can freely choose to temporarily leave OR proactively re-appear on desktop
  useEffect(() => {
    const id = window.setInterval(() => {
      if (hiddenOnScreenRef.current || pendingLeaveRef.current || chatOpen || quizOpenRef.current || playInviteOpen) {
        return;
      }
      if (presence === 'present' && !isReplying && !motionRef.current.isDragging) {
        // Freely decide whether to take a temporary break (~16% chance per 3.5m check)
        if (Math.random() < 0.16) {
          autonomousAwayRef.current = true;
          pendingLeaveRef.current = true;
          setEmotion('sad');
          setPoseMode('wave');
          const waitMs = showTempBubble('我先自己溜回去眯一会儿，过会儿再来找你玩～', 2800);
          leaveTimerRef.current = window.setTimeout(() => {
            setBubbleState(null);
            setPresence('leaving_angry');
            leaveFinishTimerRef.current = window.setTimeout(() => {
              pendingLeaveRef.current = false;
              setPresence('offscreen');
              onChangeHidden(true);
            }, 850);
          }, waitMs + 400);
        }
      } else if (presence === 'offscreen' && !wasDismissedByShooRef.current) {
        // Proactively come back out on screen (~38% chance per check when resting)
        if (Math.random() < 0.38 || autonomousAwayRef.current) {
          autonomousAwayRef.current = false;
          spawnChibiOntoScreen({
            emotion: 'shy',
            bubbleText: '我又自己溜出来陪你啦，在看什么呢？',
          });
          window.setTimeout(() => setPoseMode('wave'), 900);
        }
      }
    }, 210_000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presence, chatOpen, isReplying, playInviteOpen]);

  // Autonomous roaming walk + prone / box resting poses
  useEffect(() => {
    if (presence !== 'present') {
      setPoseMode('stand');
      setIsWalking(false);
      motionRef.current.isWalking = false;
      return;
    }

    let timeoutId = 0;
    const scheduleNextPatrol = () => {
      const delay = 4400 + Math.random() * 4400;
      timeoutId = window.setTimeout(() => {
        if (
          motionRef.current.isDragging ||
          pendingLeaveRef.current ||
          chatOpen
        ) {
          scheduleNextPatrol();
          return;
        }

        if (Math.random() < 0.62) {
          const parentEl = containerRef.current?.parentElement;
          const maxW = (parentEl ? parentEl.clientWidth : parentBounds.w) - SPRITE_W - 8;
          const maxH = (parentEl ? parentEl.clientHeight : parentBounds.h) - SPRITE_H - 12;

          const curX = motionRef.current.visualX;
          const curY = motionRef.current.visualY;

          let nx = 10 + Math.random() * Math.max(40, maxW - 10);
          if (currentViewRef.current === 'home' && onChangeDesktopPageRef.current) {
            if (desktopPageRef.current < desktopPageCountRef.current - 1 && Math.random() < 0.34) {
              nx = maxW + 22;
            } else if (desktopPageRef.current > 0 && Math.random() < 0.38) {
              nx = -18;
            } else if (Math.abs(nx - curX) < 55) {
              nx = curX < maxW * 0.5 ? Math.min(maxW, curX + 95) : Math.max(10, curX - 95);
            }
          } else if (Math.abs(nx - curX) < 55) {
            nx = curX < maxW * 0.5 ? Math.min(maxW, curX + 95) : Math.max(10, curX - 95);
          }
          const ny = Math.max(92, Math.min(maxH, curY + (Math.random() - 0.5) * 180));

          setPoseMode('stand');
          setFacing(nx < curX ? -1 : 1);
          motionRef.current.targetX = nx;
          motionRef.current.targetY = ny;
          motionRef.current.isWalking = true;
          setIsWalking(true);
        } else {
          motionRef.current.isWalking = false;
          setIsWalking(false);
          const restPool: ChibiPoseMode[] = [
            'lie_paws',
            'in_box',
            'sit',
            'wave',
            'jump_happy',
            'peek_shy',
            'spin_heart',
            'nap_curl',
            'stretch',
            'stand',
          ];
          const nextPose = restPool[Math.floor(Math.random() * restPool.length)];
          setPoseMode(nextPose);
          if (!isSpeaking && !isCrying && !isDizzy && Date.now() >= tapAnimLockedUntilRef.current) {
            const poseEmotionMap: Record<ChibiPoseMode, LoadEmotion> = {
              stand: 'neutral',
              lie_paws: 'closed_smile',
              in_box: 'shy',
              sit: 'smile',
              wave: 'smile',
              jump_happy: 'closed_blush_smile',
              peek_shy: 'shy',
              spin_heart: 'blush',
              nap_curl: 'closed_smile',
              stretch: 'smile',
            };
            setEmotion(poseEmotionMap[nextPose] || 'smile');
          }
        }

        scheduleNextPatrol();
      }, delay);
    };

    scheduleNextPatrol();
    return () => window.clearTimeout(timeoutId);
  }, [presence, chatOpen, isReplying, parentBounds]);

  const askMiniLoad = async (
    cueText: string,
    opts?: {
      forcedEmotion?: LoadEmotion;
      userSpoken?: string;
      allowInterrupt?: boolean;
      keepCrying?: boolean;
    }
  ): Promise<{ reply: string; speakDurationMs: number } | null> => {
    if (isReplying && !opts?.allowInterrupt) return null;
    if (pendingLeaveRef.current && !opts?.allowInterrupt) return null;

    clearEmotionSeqTimers();
    setIsReplying(true);

    let snapshot = latestRoamMsgsRef.current;
    if (opts?.userSpoken) {
      const userMsg: ChatMessage = {
        id: `roam_u_${Date.now()}`,
        characterId: activeCharacter.id,
        sender: 'user',
        text: opts.userSpoken,
        timestamp: Date.now(),
      };
      snapshot = [...snapshot, userMsg].slice(-40);
      setRoamMessages(snapshot);
    }

    const controller = new AbortController();
    const timerId = setTimeout(() => controller.abort(), 16000);

    try {
      const cleanCompanion = companionMessages.filter(
        (m) => !String(m.id || '').startsWith('roam_')
      );
      const assembled = buildRoleplayPrompt(
        activeCharacter,
        userPersona,
        worldbook,
        memories,
        wechatMessages,
        engine,
        '',
        {
          companionMode: 'chat',
          companionOutfit: outfit,
          moodScore,
          strictDialogueOnly: true,
          isChibiPet: true,
          weatherSnapshot,
          browserHistory,
          contactsMessages,
          companionMessages: cleanCompanion,
          callMessages,
          internalRollingMemory,
          blockedChannels,
        }
      );

      // Fetch any URLs explicitly sent by user in mini chat so Load answers concretely without 不知道
      const urlMatches = (opts?.userSpoken || '').match(/https?:\/\/[^\s<>"'）)]+/gi) || [];
      const linkSummaries: string[] = [];
      if (urlMatches.length > 0) {
        const fetched = await Promise.all(
          urlMatches.slice(0, 2).map(async (rawU) => {
            const targetUrl = rawU.replace(/[.,;!?，。；！？、]+$/, '');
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
                }${contentSnippet ? `｜正文：${contentSnippet.slice(0, 1000)}` : ''}`;
              }
            } catch {
              // ignore fetch failure
            }
            return `链接 ${targetUrl}`;
          })
        );
        linkSummaries.push(...fetched.filter(Boolean));
      }

      const recentWechatTail = wechatMessages
        .filter((m) => m.characterId === activeCharacter.id)
        .slice(-6)
        .map((m) => `${m.sender === 'character' ? activeCharacter.name : userPersona.name}: ${m.text}`)
        .join('\n');

      const recentDeskPetHistory = snapshot
        .filter((m) => m.characterId === activeCharacter.id)
        .slice(-6)
        .map((m) => ({
          role: (m.sender === 'character' ? 'model' : 'user') as 'model' | 'user',
          text: m.text,
        }));

      const linkBlock =
        linkSummaries.length > 0
          ? `\n[已读取用户提及的网页内容，请直接依据下面读到的网页内容回应，严禁说不知道或不清楚：\n${linkSummaries.join('\n')}\n]`
          : '';

      const historyPayload = [
        ...assembled.historyPayload.slice(-10),
        ...recentDeskPetHistory,
        {
          role: 'user' as const,
          text: `${cueText}${linkBlock}${
            recentWechatTail ? `\n[微信近期共同记忆参考：\n${recentWechatTail}\n]` : ''
          }`,
        },
      ];

      const res = await fetch('/api/chat', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: `${assembled.systemInstruction}\n【桌宠规则】当用户问到读过的网页或链接内容时，必须根据实际读到的网页标题与正文具体回答，严禁说“不知道”“不清楚”。`,
          history: historyPayload,
          thinkingLevel: 'LOW',
          structuredEmotion: true,
          customConfig: toCustomApiPayload(engine),
        }),
      });

      const parsed = await readJsonSafe<{
        reply?: string;
        emotion?: string;
        action?: string;
      }>(res);
      if (!parsed.ok) return null;
      const data = parsed.data;

      const reply = stripPetEmojisAndStickers(
        cleanDialogueReply(String(data.reply || '').replace(/\|\|\|/g, ' ').trim())
      );
      if (!reply) return null;

      const llmEmo = normalizeLoadExpressionEmotion(data.emotion);
      const primaryEmo =
        opts?.forcedEmotion ||
        resolveSynchronizedLoadEmotion({
          userText: opts?.userSpoken,
          replyText: reply,
          llmEmotion: llmEmo,
        });
      const segments = splitSpokenPauseSegments(reply, reply);
      const plannedEmotions = opts?.forcedEmotion
        ? [opts.forcedEmotion]
        : planReplySegmentEmotions(segments, opts?.userSpoken || '', primaryEmo, llmEmo);

      const act = (data.action as LoadAction) || 'none';
      if (!opts?.keepCrying) setIsCrying(false);
      setEmotion(plannedEmotions[0] || primaryEmo);
      setAction(act);
      window.setTimeout(() => setAction('none'), 2600);

      if (act === 'pat_head') {
        setShowPatGlow(true);
        window.setTimeout(() => setShowPatGlow(false), 2600);
      }

      const charMsg: ChatMessage = {
        id: `roam_c_${Date.now()}`,
        characterId: activeCharacter.id,
        sender: 'character',
        text: reply,
        emotion: plannedEmotions[0] || primaryEmo,
        timestamp: Date.now(),
      };

      const speakDurationMs = showTempBubble(reply);
      if (plannedEmotions.length > 1) {
        const stepMs = Math.max(700, Math.floor(speakDurationMs / plannedEmotions.length));
        for (let idx = 1; idx < plannedEmotions.length; idx += 1) {
          const nextEmo = plannedEmotions[idx];
          const tid = window.setTimeout(() => {
            if (!pendingLeaveRef.current && !isDizzy) {
              setEmotion(nextEmo);
            }
          }, idx * stepMs);
          emotionSeqTimersRef.current.push(tid);
        }
      }
      setRoamMessages([...snapshot, charMsg].slice(-40));

      return { reply, speakDurationMs };
    } catch {
      return null;
    } finally {
      clearTimeout(timerId);
      setIsReplying(false);
    }
  };

  // Unified 60fps 2D strolling & container sway
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    motionRef.current.prevTimeMs = t0;

    const tick = (now: number) => {
      const m = motionRef.current;
      const frameDt = Math.max(0.004, Math.min(0.045, (now - m.prevTimeMs) / 1000));
      m.prevTimeMs = now;
      const dt = (now - t0) / 1000;

      if (m.presence === 'peeking') {
        m.visualX += (m.targetX - m.visualX) * (1 - Math.exp(-3.5 * frameDt));
      } else if (m.presence === 'entering') {
        const diffX = m.targetX - m.visualX;
        if (Math.abs(diffX) < 0.8) {
          m.visualX = m.targetX;
          m.visualY = m.targetY;
          m.presence = 'present';
          setPresence('present');
          if (!hasGreetedOnceRef.current && !arriveTimerRef.current) {
            hasGreetedOnceRef.current = true;
            arriveTimerRef.current = window.setTimeout(() => {
              arriveTimerRef.current = null;
              if (pendingLeaveRef.current || hiddenOnScreenRef.current) return;
              lastCuriosityAtRef.current = Date.now();
              void askMiniLoad(
                '[主动跑来陪伴提示：你刚才探头看了半天后悄悄溜到屏幕上，主动跟她打个招呼或撒个娇。只说1句极简短自然的话（10~20字），不要窥探或提起她正在打开的界面或网页，严禁使用任何表情包、emoji 或颜文字]'
              );
            }, 420);
          }
        } else {
          m.visualX += diffX * (1 - Math.exp(-5.4 * frameDt));
        }
      } else if (m.presence === 'leaving_angry') {
        m.visualX += (-165 - m.visualX) * (1 - Math.exp(-3.6 * frameDt));
      } else if (m.presence === 'present' && !m.isDragging) {
        const dx = m.targetX - m.visualX;
        const dy = m.targetY - m.visualY;
        const dist = Math.hypot(dx, dy);

        if (m.isWalking && dist > 1.8) {
          const walkSpeed = 52;
          const step = Math.min(dist, walkSpeed * frameDt);
          m.visualX += (dx / dist) * step;
          m.visualY += (dy / dist) * step;

          // Cross-page walk onto Desktop Page 2 or back to Page 1 ("Q版人物也可以直接走到第二页了")
          if (currentViewRef.current === 'home' && onChangeDesktopPageRef.current) {
            const pWidth = containerRef.current?.parentElement?.clientWidth || parentBounds.w;
            const maxRight = pWidth - SPRITE_W - 8;
            if (desktopPageRef.current < desktopPageCountRef.current - 1 && m.visualX > maxRight + 10) {
              const nextP = desktopPageRef.current + 1;
              desktopPageRef.current = nextP;
              onChangeDesktopPageRef.current(nextP);
              m.visualX = 12;
              m.targetX = Math.min(maxRight - 24, 54);
              setFacing(1);
            } else if (desktopPageRef.current > 0 && m.visualX < -8) {
              const prevP = desktopPageRef.current - 1;
              desktopPageRef.current = prevP;
              onChangeDesktopPageRef.current(prevP);
              m.visualX = maxRight - 10;
              m.targetX = Math.max(24, maxRight - 56);
              setFacing(-1);
            }
          }
        } else {
          m.visualX += dx * (1 - Math.exp(-10 * frameDt));
          m.visualY += dy * (1 - Math.exp(-10 * frameDt));
          if (m.isWalking && dist <= 1.8) {
            m.visualX = m.targetX;
            m.visualY = m.targetY;
            m.isWalking = false;
            setIsWalking(false);
            setPos({ x: m.visualX, y: m.visualY });
          }
        }
      }

      if (containerRef.current) {
        containerRef.current.style.transform = `translate3d(${m.visualX.toFixed(
          2
        )}px, ${m.visualY.toFixed(2)}px, 0)`;
      }

      if (composerRef.current) {
        const pWidth = containerRef.current?.parentElement?.clientWidth || parentBounds.w;
        const cWidth = 210;
        const desiredRelLeft = SPRITE_W / 2 - cWidth / 2;
        const minRelLeft = 8 - m.visualX;
        const maxRelLeft = pWidth - cWidth - 8 - m.visualX;
        const clampedRelLeft = Math.max(minRelLeft, Math.min(maxRelLeft, desiredRelLeft));
        composerRef.current.style.left = `${clampedRelLeft.toFixed(1)}px`;
      }

      let targetDy = Math.sin(dt * 1.65) * 1.4;
      let targetRot = Math.sin(dt * 0.95) * 1.1;
      if (m.presence === 'entering') {
        targetDy = -(0.5 - 0.5 * Math.cos(dt * 11)) * 4.2;
        targetRot = 1.6;
      } else if (m.presence === 'leaving_angry') {
        targetDy = -(0.5 - 0.5 * Math.cos(dt * 10)) * 3.5;
        targetRot = -2.2;
      } else if (m.isWalking) {
        targetDy = -(0.5 - 0.5 * Math.cos(dt * 7.8)) * 3.2;
        targetRot = Math.sin(dt * 7.8) * 1.5;
      }
      const ease = 1 - Math.exp(-9.5 * frameDt);
      m.curDy += (targetDy - m.curDy) * ease;
      m.curRot += (targetRot - m.curRot) * ease;

      if (figRef.current) {
        figRef.current.style.transform = `translate3d(0, ${m.curDy.toFixed(
          2
        )}px, 0) rotate(${m.curRot.toFixed(2)}deg)`;
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Rare quiet check-in when idling quietly (>190s) without reading screens or webpages
  useEffect(() => {
    if (isHidden || hiddenOnScreen || presence !== 'present') return;
    const id = window.setInterval(() => {
      if (isReplying || chatOpen || bubbleState || pendingLeaveRef.current || hiddenOnScreenRef.current) return;
      if (Date.now() - lastCuriosityAtRef.current < 190_000) return;
      lastCuriosityAtRef.current = Date.now();
      void askMiniLoad(
        '[安静陪伴提示：好一会儿没说话了，你偶尔冒出1句简短黏人的日常关心，不超过20字，不要窥探或提及用户当前打开的界面或网页内容，禁止动作描写、严禁带表情包或emoji]'
      );
    }, 15000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHidden, hiddenOnScreen, presence, isReplying, chatOpen, bubbleState]);

  // Dismissal ONLY via shooing words in mini input!
  const handleShooAwayAngry = async () => {
    if (pendingLeaveRef.current) return;
    pendingLeaveRef.current = true;
    wasDismissedByShooRef.current = true;

    if (leaveTimerRef.current) clearTimeout(leaveTimerRef.current);
    if (leaveFinishTimerRef.current) clearTimeout(leaveFinishTimerRef.current);

    motionRef.current.isWalking = false;
    setIsWalking(false);
    setFacing(-1);
    setEmotion('sad');
    setIsCrying(true);
    setPoseMode('stand');
    setChatOpen(false);

    const res = await askMiniLoad(
      '[被赶走提示：用户刚才明确说烦你、叫你走开了！你心里既委屈又舍不得地小声抱怨一句再缩回屏幕外（10~22字，纯口语，禁止动作描写、严禁带表情包或emoji）]',
      { forcedEmotion: 'sad', allowInterrupt: true, keepCrying: true }
    );

    let waitSpeechMs = res?.speakDurationMs ?? 0;
    if (!res) {
      const fallbackText = '……行吧，不烦你就是了，想我的时候再三击叫我。';
      waitSpeechMs = showTempBubble(fallbackText, 2400);
    }

    const holdUntilWalkMs = waitSpeechMs + 850;
    leaveTimerRef.current = window.setTimeout(() => {
      setBubbleState(null);
      setPresence('leaving_angry');
      leaveFinishTimerRef.current = window.setTimeout(() => {
        pendingLeaveRef.current = false;
        setIsCrying(false);
        setPresence('offscreen');
        onChangeHidden(true);
      }, 950);
    }, holdUntilWalkMs);
  };

  const handlePoliteLeave = async () => {
    if (pendingLeaveRef.current) return;
    pendingLeaveRef.current = true;
    wasDismissedByShooRef.current = false;

    if (leaveTimerRef.current) clearTimeout(leaveTimerRef.current);
    if (leaveFinishTimerRef.current) clearTimeout(leaveFinishTimerRef.current);

    motionRef.current.isWalking = false;
    setIsWalking(false);
    setFacing(-1);
    setEmotion('shy');
    setIsCrying(false);
    setChatOpen(false);

    const mutterPool = [
      '嗯？现在要忙吗 行吧，那我先回去待着，有空记得叫我',
      '好啦知道了，真是拿你没办法 我先躲回旁边摸鱼去了',
      '行，先不打扰你 记得别熬太晚，想我再三击屏幕',
      '这么快就要赶我下班呀 算了，我先撤了，待会儿见',
    ];
    const fallbackText = mutterPool[Math.floor(Math.random() * mutterPool.length)];
    const waitSpeechMs = showTempBubble(fallbackText, 2800);

    leaveTimerRef.current = window.setTimeout(() => {
      setBubbleState(null);
      setPresence('leaving_angry');
      leaveFinishTimerRef.current = window.setTimeout(() => {
        pendingLeaveRef.current = false;
        setPresence('offscreen');
        onChangeHidden(true);
      }, 850);
    }, waitSpeechMs + 500);
  };

  const triggerDizzyFaint = () => {
    dragRef.current.active = false;
    motionRef.current.isDragging = false;
    setIsDraggingSprite(false);
    setIsWalking(false);
    motionRef.current.isWalking = false;
    setIsDizzy(true);
    setEmotion('sad');
    setPoseMode('lie_paws');
    setPixelDecor(null);
    showTempBubble('呜……转得我头好晕，眼前全是小星星……晕倒了啦。', 7800);
    if (dizzyRecoverTimerRef.current) clearTimeout(dizzyRecoverTimerRef.current);
    dizzyRecoverTimerRef.current = window.setTimeout(() => {
      setIsDizzy(false);
      setPoseMode('stand');
      setEmotion('blush');
      showTempBubble('缓过来了……下次别这样转我啦。', 3200);
    }, 8000);
  };

  const clearLongPressTimers = () => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    if (longPressVisualTimerRef.current) {
      window.clearTimeout(longPressVisualTimerRef.current);
      longPressVisualTimerRef.current = null;
    }
    setIsHoldingChat(false);
  };

  // Dragging Load by scruff of neck clothes (triggers dizzy faint on circle spin or >= 5s continuous drag),
  // or long-pressing for 2s without dragging to pop open the mini chat box.
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (pendingLeaveRef.current || isDizzy) return;
    if ((e.target as HTMLElement).closest('button, input')) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore pointer capture issues
    }
    clearLongPressTimers();
    longPressTriggeredRef.current = false;
    motionRef.current.isDragging = true;
    motionRef.current.isWalking = false;
    setIsWalking(false);
    if (poseModeRef.current === 'in_box' && tapPoseResetTimerRef.current) {
      clearTimeout(tapPoseResetTimerRef.current);
      tapPoseResetTimerRef.current = null;
      tapAnimLockedUntilRef.current = 0;
    }
    setPoseMode((prev) => (prev === 'in_box' ? 'in_box' : 'stand'));
    const parentRect = containerRef.current?.parentElement?.getBoundingClientRect();
    const grabOffsetX = parentRect
      ? e.clientX - parentRect.left - motionRef.current.visualX
      : SPRITE_W * 0.5;
    const grabOffsetY = parentRect
      ? e.clientY - parentRect.top - motionRef.current.visualY
      : SPRITE_H * 0.5;

    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: motionRef.current.visualX,
      origY: motionRef.current.visualY,
      grabOffsetX,
      grabOffsetY,
      lastPageFlipAt: 0,
      moved: false,
      startedAtMs: Date.now(),
      prevX: e.clientX,
      prevY: e.clientY,
      totalPath: 0,
      accumAngleRad: 0,
      lastVecAngle: null,
    };

    longPressVisualTimerRef.current = window.setTimeout(() => {
      if (dragRef.current.active && !dragRef.current.moved) {
        setIsHoldingChat(true);
      }
    }, 280);

    longPressTimerRef.current = window.setTimeout(() => {
      if (!dragRef.current.active || dragRef.current.moved || pendingLeaveRef.current) return;
      longPressTriggeredRef.current = true;
      justOpenedByLongPressAtRef.current = Date.now();
      dragRef.current.active = false;
      motionRef.current.isDragging = false;
      setIsDraggingSprite(false);
      clearLongPressTimers();

      const pHeight = containerRef.current?.parentElement?.clientHeight || parentBounds.h;
      const maxSafeY = Math.max(54, pHeight - SPRITE_H - 64);
      if (motionRef.current.visualY > maxSafeY) {
        motionRef.current.targetY = maxSafeY;
      }
      setChatOpen(true);
      window.setTimeout(() => miniInputRef.current?.focus(), 40);
    }, 1500);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.active) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.moved && Math.hypot(dx, dy) > 5) {
      d.moved = true;
      clearLongPressTimers();
      setIsDraggingSprite(true);
    }

    const stepDx = e.clientX - d.prevX;
    const stepDy = e.clientY - d.prevY;
    const stepLen = Math.hypot(stepDx, stepDy);
    d.prevX = e.clientX;
    d.prevY = e.clientY;
    if (stepLen > 3) {
      d.totalPath += stepLen;
      const curAngle = Math.atan2(stepDy, stepDx);
      if (d.lastVecAngle !== null) {
        let delta = curAngle - d.lastVecAngle;
        while (delta > Math.PI) delta -= Math.PI * 2;
        while (delta < -Math.PI) delta += Math.PI * 2;
        d.accumAngleRad += delta;
      }
      d.lastVecAngle = curAngle;
    }

    const heldMs = Date.now() - d.startedAtMs;
    const isCircleSpin = Math.abs(d.accumAngleRad) >= Math.PI * 3.0 && d.totalPath >= 220;
    const isDraggedTooLong = d.moved && heldMs >= 5000;

    if (isCircleSpin || isDraggedTooLong) {
      clearLongPressTimers();
      triggerDizzyFaint();
      return;
    }

    if (!d.moved) return;

    const parentEl = containerRef.current?.parentElement;
    const parentRect = parentEl?.getBoundingClientRect();
    const maxW = (parentEl ? parentEl.clientWidth : parentBounds.w) - SPRITE_W - 4;
    const maxH = (parentEl ? parentEl.clientHeight : parentBounds.h) - SPRITE_H - 8;

    let nx = parentRect ? e.clientX - parentRect.left - d.grabOffsetX : d.origX + dx;
    const ny = Math.max(
      54,
      Math.min(maxH, parentRect ? e.clientY - parentRect.top - d.grabOffsetY : d.origY + dy)
    );
    const nowFlip = Date.now();
    if (
      currentViewRef.current === 'home' &&
      onChangeDesktopPageRef.current &&
      nowFlip - d.lastPageFlipAt >= 520
    ) {
      if (desktopPageRef.current < desktopPageCountRef.current - 1 && nx > maxW + 14) {
        const nextP = desktopPageRef.current + 1;
        desktopPageRef.current = nextP;
        onChangeDesktopPageRef.current(nextP);
        d.lastPageFlipAt = nowFlip;
      } else if (desktopPageRef.current > 0 && nx < -14) {
        const prevP = desktopPageRef.current - 1;
        desktopPageRef.current = prevP;
        onChangeDesktopPageRef.current(prevP);
        d.lastPageFlipAt = nowFlip;
      }
    }
    nx = Math.max(4, Math.min(maxW, nx));

    motionRef.current.visualX = nx;
    motionRef.current.targetX = nx;
    motionRef.current.visualY = ny;
    motionRef.current.targetY = ny;
    setPos({ x: nx, y: ny });
  };

  const handlePointerUp = () => {
    clearLongPressTimers();
    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      window.setTimeout(() => miniInputRef.current?.focus(), 30);
      return;
    }
    const d = dragRef.current;
    if (!d.active) return;
    d.active = false;
    motionRef.current.isDragging = false;
    setIsDraggingSprite(false);

    if (!d.moved) {
      const now = Date.now();
      // Single-click animation lock: wait until current animation finishes before next click can switch
      if (now < tapAnimLockedUntilRef.current) {
        return;
      }

      const ANIM_DURATION_MS = 2800;
      tapAnimLockedUntilRef.current = now + ANIM_DURATION_MS;
      const preset = TAP_EXPRESSION_PRESETS[tapExprIdxRef.current % TAP_EXPRESSION_PRESETS.length];
      tapExprIdxRef.current += 1;
      setEmotion(preset.emotion);
      setPoseMode(preset.pose);
      setPixelDecor(preset.decor);
      if (pixelDecorTimerRef.current) clearTimeout(pixelDecorTimerRef.current);
      if (tapPoseResetTimerRef.current) clearTimeout(tapPoseResetTimerRef.current);
      pixelDecorTimerRef.current = window.setTimeout(() => {
        setPixelDecor(null);
      }, ANIM_DURATION_MS);
      tapPoseResetTimerRef.current = window.setTimeout(() => {
        tapAnimLockedUntilRef.current = 0;
        if (!pendingLeaveRef.current && !isDizzy && !motionRef.current.isDragging) {
          setPoseMode((prev) => (prev === 'in_box' ? prev : 'stand'));
          setEmotion((prev) => (poseModeRef.current === 'in_box' ? prev : 'smile'));
        }
      }, ANIM_DURATION_MS);
      return;
    }

    const parentEl = containerRef.current?.parentElement;
    const maxW = (parentEl ? parentEl.clientWidth : parentBounds.w) - SPRITE_W - 4;
    const maxH = (parentEl ? parentEl.clientHeight : parentBounds.h) - SPRITE_H - 8;
    const clampedX = Math.max(4, Math.min(maxW, motionRef.current.visualX));
    const clampedY = Math.max(54, Math.min(maxH, motionRef.current.visualY));
    const nextPos = { x: clampedX, y: clampedY };
    motionRef.current.visualX = clampedX;
    motionRef.current.targetX = clampedX;
    motionRef.current.visualY = clampedY;
    motionRef.current.targetY = clampedY;
    setPos(nextPos);
    onSavePos(nextPos);
  };

  const handleSendMiniReply = () => {
    const text = miniInput.trim();
    if (!text || isReplying || pendingLeaveRef.current) return;
    setMiniInput('');
    setChatOpen(false);
    playWechatSendChime();
    lastCuriosityAtRef.current = Date.now();

    if (text.includes('考考我')) {
      openRandomPetQuiz();
      return;
    }

    if (SHOO_REGEX.test(text)) {
      void handleShooAwayAngry();
      return;
    }

    if (LEAVE_POLITE_REGEX.test(text)) {
      void handlePoliteLeave();
      return;
    }

    const jumpIntent = detectCrossAppIntent(text);
    if (jumpIntent && onNavigateToApp) {
      setEmotion('blush');
      setPoseMode('jump_happy');
      setPixelDecor('heart_eyes_bunny');
      showTempBubble(jumpIntent.replyText, 4200);
      window.setTimeout(() => {
        onNavigateToApp(
          jumpIntent.appId,
          jumpIntent.shopQuery ? { shopQuery: jumpIntent.shopQuery } : undefined
        );
      }, 520);
      return;
    }

    void askMiniLoad(
      `[用户刚刚在桌面小浮窗里对你说：「${text}」。请用 1~2 句简短自然的口语直接回复（总共不超过 36 字），禁止动作描写、严禁带表情包或emoji；若对方在问某个网页或链接内容，请严格依据系统提供的网页信息正面回复，绝不能说不知道]` ,
      { userSpoken: text }
    );
  };

  const handleSubmitPlayInvite = () => {
    const ans = playInviteReply.trim();
    if (!ans) return;

    if (INVITE_REFUSE_REGEX.test(ans) && !INVITE_ACCEPT_REGEX.test(ans.replace(INVITE_REFUSE_REGEX, ''))) {
      wasDismissedByShooRef.current = true;
      setPlayInviteOpen(false);
      setPlayInviteReaction({
        mode: 'cry',
        text: '呜……被拒绝了。那好吧，我乖乖躲起来不吵你，想我的时候三击屏幕叫我出来哦……',
      });
      onChangeHidden(true);
      setPresence('offscreen');
      window.setTimeout(() => setPlayInviteReaction(null), 3800);
    } else {
      wasDismissedByShooRef.current = false;
      setPlayInviteOpen(false);
      spawnChibiOntoScreen({
        emotion: 'blush',
        heartGlow: true,
        bubbleText: '好耶！就知道你最宠我了，贴贴——',
      });
    }
  };

  const handleAnswerPetQuiz = (pickedIdx: number) => {
    if (!quizQuestion || quizFeedback) return;
    const isCorrect = pickedIdx === quizQuestion.answerIndex;
    const rightAns = quizQuestion.options[quizQuestion.answerIndex];
    const nextCorrect = isCorrect ? quizCorrectCount + 1 : quizCorrectCount;
    if (isCorrect) {
      setQuizCorrectCount(nextCorrect);
      setQuizFeedback({
        correct: true,
        message: quizQuestion.happyLine,
      });
    } else {
      setQuizFeedback({
        correct: false,
        message: `这题选「${rightAns}」才对哦，记好啦。`,
      });
    }
    window.setTimeout(() => {
      setQuizFeedback(null);
      if (quizIdx + 1 >= quizDeck.length) {
        setQuizFinished(true);
      } else {
        setQuizIdx((i) => i + 1);
      }
    }, 1500);
  };

  const showFloatingShell = !hiddenOnScreen;

  // Strictly viewport-clamped speech bubble coordinates
  const parentWidth = containerRef.current?.parentElement?.clientWidth || parentBounds.w;
  const parentHeight = containerRef.current?.parentElement?.clientHeight || parentBounds.h;
  const curSpriteX = Math.max(0, motionRef.current.visualX);
  const curSpriteY = motionRef.current.visualY;
  const placeBubbleLeft = curSpriteX > parentWidth * 0.45;
  const bubbleWidth = 178;
  const desiredBubbleLeft = placeBubbleLeft ? -bubbleWidth + 6 : SPRITE_W - 2;
  const absoluteBubbleLeft = curSpriteX + desiredBubbleLeft;
  const clampedAbsLeft = Math.max(8, Math.min(parentWidth - bubbleWidth - 8, absoluteBubbleLeft));
  const finalRelLeft = clampedAbsLeft - curSpriteX;

  const desiredBubbleTop = 4;
  const absTop = curSpriteY + desiredBubbleTop;
  const clampedAbsTop = Math.max(54, Math.min(parentHeight - 130, absTop));
  const finalRelTop = clampedAbsTop - curSpriteY;

  const strideMode: ChibiStrideMode =
    presence === 'peeking'
      ? 'peeking'
      : presence === 'entering'
      ? 'run_in'
      : presence === 'leaving_angry'
      ? 'run_out'
      : isWalking
      ? 'walk'
      : 'idle';

  const composerWidth = 210;
  const initialRelComposerLeft = Math.max(
    8 - curSpriteX,
    Math.min(parentWidth - composerWidth - 8 - curSpriteX, SPRITE_W / 2 - composerWidth / 2)
  );

  return (
    <div
      className={showFloatingShell ? 'pointer-events-none absolute inset-0 z-40' : 'hidden'}
      aria-hidden={!showFloatingShell}
    >
      {/* Draggable & Autonomously Strolling Chibi Body */}
      {presence !== 'offscreen' && (
        <div
          ref={containerRef}
          className="pointer-events-none absolute top-0 left-0 z-40 will-change-transform"
        >
          {showPatGlow && (
            <div
              aria-hidden="true"
              className="absolute -top-4 left-1/2 -translate-x-1/2 w-24 h-8 rounded-full blur-md bg-amber-200/75 animate-pulse"
            />
          )}

          {/* Strictly Viewport-Clamped Speech Bubble */}
          {bubbleState && (
            <div
              key={bubbleState.key}
              style={{
                left: `${finalRelLeft}px`,
                top: `${finalRelTop}px`,
                width: `${bubbleWidth}px`,
              }}
              className={`animate-bubble-pop pointer-events-auto absolute z-50 rounded-2xl bg-white/95 border border-zinc-200/90 text-zinc-800 px-3 py-2 text-[12px] font-bold leading-[1.45] shadow-[0_8px_24px_rgba(15,23,42,0.12)] ${
                placeBubbleLeft ? 'rounded-br-sm' : 'rounded-bl-sm'
              }`}
            >
              <p className="relative z-10 whitespace-pre-wrap break-words">{bubbleState.text}</p>
            </div>
          )}

          <div
            ref={figRef}
            data-no-dblclick="true"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{ width: `${SPRITE_W}px`, height: `${SPRITE_H}px` }}
            className="pointer-events-auto relative touch-none cursor-grab active:cursor-grabbing select-none"
          >
            {isHoldingChat && (
              <div className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 z-50 whitespace-nowrap rounded-full bg-zinc-900/90 border border-zinc-700 px-2 py-0.5 text-[10px] font-bold text-white shadow-md animate-pulse">
                长按 1.5 秒打开聊天…
              </div>
            )}
            <ChibiLoadSprite
              outfit={outfit}
              emotion={emotion}
              action={action}
              poseMode={strideMode === 'idle' || poseMode === 'in_box' ? poseMode : 'stand'}
              strideMode={poseMode === 'in_box' ? 'idle' : strideMode}
              facing={facing}
              isDragging={isDraggingSprite}
              isCrying={isCrying}
              isDizzy={isDizzy}
              pixelDecor={pixelDecor}
              isSpeaking={isSpeaking}
              isTypingByUser={chatOpen && miniInput.trim().length > 0}
              className="w-full h-full bg-transparent"
            />
          </div>

          {/* Fixed Directly Below Desk Pet (toggled by 1.5-second long-press) */}
          {chatOpen && !pendingLeaveRef.current && (
            <div
              ref={composerRef}
              data-no-dblclick="true"
              style={{
                left: `${initialRelComposerLeft}px`,
                top: `${SPRITE_H + 6}px`,
                width: `${composerWidth}px`,
              }}
              onPointerDown={(e) => e.stopPropagation()}
              onDoubleClick={(e) => e.stopPropagation()}
              className="animate-bubble-pop pointer-events-auto absolute z-50 flex items-center gap-1 rounded-2xl bg-white/95 backdrop-blur-md border border-zinc-200 p-1.5 shadow-[0_12px_32px_rgba(15,23,42,0.16)]"
            >
              <input
                ref={miniInputRef}
                type="text"
                autoFocus
                value={miniInput}
                onChange={(e) => setMiniInput(e.target.value)}
                onBlur={(e) => {
                  if (Date.now() - justOpenedByLongPressAtRef.current < 900) {
                    window.setTimeout(() => miniInputRef.current?.focus(), 30);
                    return;
                  }
                  const nextFocus = e.relatedTarget as HTMLElement | null;
                  if (nextFocus && composerRef.current?.contains(nextFocus)) return;
                  window.setTimeout(() => {
                    if (
                      document.activeElement &&
                      composerRef.current?.contains(document.activeElement)
                    ) {
                      return;
                    }
                    setChatOpen(false);
                  }, 160);
                }}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSendMiniReply();
                  } else if (e.key === 'Escape') {
                    setChatOpen(false);
                  }
                }}
                className="flex-1 min-w-0 h-8 px-2.5 rounded-xl bg-zinc-100 border border-zinc-200 text-[12px] font-bold text-zinc-900 focus:outline-none focus:border-zinc-400 cursor-text"
              />
              <button
                type="button"
                aria-label="发送"
                onMouseDown={(e) => e.preventDefault()}
                onPointerDown={(e) => e.preventDefault()}
                onClick={handleSendMiniReply}
                disabled={!miniInput.trim() || isReplying}
                className="w-8 h-8 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-35 text-white flex items-center justify-center shrink-0 transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* 5-Question Graded Mini Quiz Exam (isolated from desktop pet bubbles) */}
      {(quizQuestion || quizFinished) && (
        <div
          data-no-dblclick="true"
          className="pointer-events-auto absolute inset-0 z-50 bg-black/32 backdrop-blur-[2px] flex items-center justify-center p-5"
        >
          <div className="animate-bubble-pop w-full max-w-[300px] rounded-3xl bg-white border border-zinc-200 p-4 shadow-2xl space-y-3 text-center">
            {quizFinished ? (
              <>
                <div className="w-18 h-22 mx-auto">
                  <ChibiLoadSprite
                    outfit={outfit}
                    emotion={quizCorrectCount >= 4 ? 'closed_smile' : quizCorrectCount >= 3 ? 'smile' : 'smirk'}
                    poseMode={quizCorrectCount >= 4 ? 'jump_happy' : 'wave'}
                    pixelDecor={quizCorrectCount >= 3 ? 'three_hearts' : 'question_mark'}
                    className="w-full h-full"
                  />
                </div>
                <div className="space-y-1">
                  <div className="inline-block px-2 py-0.5 rounded bg-zinc-900 text-white text-[10px] font-extrabold">
                    小考试成绩单
                  </div>
                  <div className="text-2xl font-black text-zinc-900 pt-1 tabular-nums">
                    {quizCorrectCount * 20} 分
                  </div>
                  <p className="text-xs font-bold text-zinc-600">
                    一共 5 题，答对了 {quizCorrectCount} 题
                  </p>
                  <p className="text-[12px] text-zinc-700 leading-relaxed pt-1">
                    {quizCorrectCount === 5
                      ? '满分！全对也太厉害了吧，过来给你一个满分奖励抱抱。'
                      : quizCorrectCount === 4
                      ? '80 分，差一点就满分了呢，不过已经很棒啦。'
                      : quizCorrectCount === 3
                      ? '60 分刚刚及格，下次可要再认真一点哦。'
                      : '哎呀……才这点分，看来以后我得经常盯着你考考你才行。'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setQuizDeck([]);
                    setQuizFinished(false);
                    setQuizFeedback(null);
                  }}
                  className="w-full h-9 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-extrabold transition-colors"
                >
                  记下分数了
                </button>
              </>
            ) : (
              quizQuestion && (
                <>
                  <div className="w-18 h-22 mx-auto">
                    <ChibiLoadSprite
                      outfit={outfit}
                      emotion={
                        quizFeedback
                          ? quizFeedback.correct
                            ? 'blush'
                            : 'smirk'
                          : 'smile'
                      }
                      poseMode={
                        quizFeedback
                          ? quizFeedback.correct
                            ? 'jump_happy'
                            : 'peek_shy'
                          : 'wave'
                      }
                      pixelDecor={
                        quizFeedback
                          ? quizFeedback.correct
                            ? 'three_hearts'
                            : 'black_heart_bubble'
                          : 'question_mark'
                      }
                      className="w-full h-full"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="inline-block px-2 py-0.5 rounded bg-zinc-900 text-white text-[10px] font-extrabold">
                      {activeCharacter.name} 的小考试 · {quizIdx + 1} / {quizDeck.length}（{quizQuestion.category}）
                    </div>
                    <p className="text-[13px] font-bold text-zinc-900 leading-relaxed pt-1">
                      {quizQuestion.question}
                    </p>
                  </div>

                  {quizFeedback ? (
                    <div
                      className={`rounded-2xl p-3 text-xs font-semibold leading-relaxed border ${
                        quizFeedback.correct
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-zinc-100 border-zinc-300 text-zinc-800'
                      }`}
                    >
                      {quizFeedback.message}
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {quizQuestion.options.map((opt, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleAnswerPetQuiz(idx)}
                          className="w-full py-2 px-3 rounded-xl bg-zinc-100 hover:bg-zinc-900 hover:text-white border border-zinc-200 text-xs font-bold text-zinc-800 transition-colors"
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  )}

                  {!quizFeedback && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuizDeck([]);
                        setQuizFinished(false);
                        setQuizFeedback(null);
                      }}
                      className="text-[11px] font-semibold text-zinc-400 hover:text-zinc-700"
                    >
                      退出小考试
                    </button>
                  )}
                </>
              )
            )}
          </div>
        </div>
      )}

      {/* Play-Out Invite Modal */}
      {playInviteOpen && (
        <div
          data-no-dblclick="true"
          className="pointer-events-auto absolute inset-0 z-50 bg-black/28 backdrop-blur-[2px] flex items-center justify-center p-5"
        >
          <div className="animate-bubble-pop w-full max-w-[292px] rounded-3xl bg-white border border-stone-200 p-4 shadow-2xl space-y-3 text-center">
            <div className="w-20 h-24 mx-auto">
              <ChibiLoadSprite outfit={outfit} emotion="smile" className="w-full h-full" />
            </div>
            <div className="space-y-1">
              <div className="text-[14px] font-semibold text-[#464952]">
                {activeCharacter.name} 悄悄探出了小脑袋
              </div>
              <p className="text-[12.5px] text-[#7A7F89] leading-relaxed">
                “在手机外面待着有点闷……现在可以出来陪你玩一会儿吗？”
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={playInviteReply}
                onChange={(e) => setPlayInviteReply(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSubmitPlayInvite();
                  }
                }}
                placeholder="输入 可以 / 不可以…"
                className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-[#F4F5F7] border border-stone-200 text-[12.5px] text-[#464952] placeholder:text-[#A4A8B0] focus:outline-none"
              />
              <button
                type="button"
                disabled={!playInviteReply.trim()}
                onClick={handleSubmitPlayInvite}
                className="h-10 px-3.5 rounded-xl bg-[#464952] text-white text-xs font-medium disabled:opacity-40 shrink-0"
              >
                回答
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Refusal Crying Toast */}
      {playInviteReaction && (
        <div className="pointer-events-auto absolute bottom-20 inset-x-4 z-50 flex justify-center">
          <div className="animate-bubble-pop flex items-center gap-2.5 rounded-2xl bg-white/98 border border-stone-200 px-3.5 py-2.5 shadow-lg max-w-[310px]">
            <div className="w-12 h-14 shrink-0">
              <ChibiLoadSprite
                outfit={outfit}
                emotion="sad"
                isCrying={playInviteReaction.mode === 'cry'}
                className="w-full h-full"
              />
            </div>
            <p className="text-[12px] leading-relaxed text-[#6E737D]">{playInviteReaction.text}</p>
          </div>
        </div>
      )}
    </div>
  );
};
