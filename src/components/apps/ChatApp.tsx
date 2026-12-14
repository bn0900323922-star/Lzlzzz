import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  MoreHorizontal,
  Send,
  RotateCcw,
  Pencil,
  Trash2,
  Reply,
  Hand,
  CornerDownRight,
  X,
  Check,
  Users,
  Plus,
  ArrowLeftRight,
  Gift,
  ClipboardCheck,
  Clock,
  MapPin,
  Smile,
  Phone,
  Video,
  Smartphone,
  Lock,
  Headset,
  Upload,
  Image as ImageIcon,
  Mic,
  Tag,
  Aperture,
  MessageCircle,
  CloudSun,
  Heart,
  User,
  Bell,
  BellOff,
  Wallet,
  ChevronRight,
  Ban,
  ShieldCheck,
  QrCode,
  Camera,
  Pin,
  LogOut,
} from 'lucide-react';
import {
  AppLockInfo,
  BankServiceState,
  BlockedChannelsState,
  BrowserHistoryItem,
  BubbleTheme,
  CharacterCard,
  ChatCardPayload,
  ChatMessage,
  CompanionDecor,
  CompanionOutfit,
  ContactsMessage,
  CurrencyConfig,
  CustomStickerItem,
  EngineConfig,
  ExtraCardItem,
  FamilyCardInfo,
  FixedRoutineItem,
  GroupChatMessage,
  HeartVoiceState,
  MemoryItem,
  MessageQuote,
  MomentsPost,
  PhoneAppId,
  ScheduleItem,
  ShopOrder,
  UserLocationSnapshot,
  UserPersona,
  WalletTransaction,
  WeatherSnapshot,
  WishItem,
  WorldbookEntry,
} from '../../types';
import { BUILTIN_WECHAT_STICKERS, renderWeChatInlineText } from '../../data/wechatStickers';
import { generateRealtimeCheckinPhoto } from '../../utils/checkinCompositor';
import { buildRoleplayPrompt, cleanDialogueReply } from '../../utils/promptBuilder';
import {
  postChatJsonWithFallback,
  postChatWithStreamFallback,
  readJsonSafe,
  toCustomApiPayload,
} from '../../utils/apiClient';
import { playWechatSendChime } from '../../utils/sound';
import { compressImageFile } from '../../utils/imageCompress';
import { playLoadJapaneseVoice, stopLoadVoice, unlockVoicePlayback } from '../../utils/tts';
import { PhoneStatusBar } from '../PhoneStatusBar';
import { AvatarImg } from '../AvatarImg';
import { ChatCardRenderer } from './ChatCardRenderer';
import { ChatStickerPanel } from './ChatStickerPanel';
import {
  BankServicePanel,
  RechargeTarget,
  SecondaryCardApplicationInput,
} from './BankServicePanel';
import { MomentsPanel } from './MomentsPanel';
import {
  CheckinAskModal,
  DailyReportModal,
  LocationShareModal,
  PaymentTicketModal,
  QuickCameraModal,
  TimedLetterModal,
} from './ChatInteractiveModals';

interface ChatAppProps {
  timeText: string;
  dateText: string;
  walletBalance: number;
  familyCard?: FamilyCardInfo;
  weatherSnapshot?: WeatherSnapshot;
  gpsLocation?: UserLocationSnapshot;
  companionOutfit?: CompanionOutfit;
  companionDecor?: CompanionDecor;
  schedules?: ScheduleItem[];
  fixedRoutines?: FixedRoutineItem[];
  pendingCheckinPrompt?: boolean;
  onClearPendingCheckinPrompt?: () => void;
  sentCheckinPhotoKeys?: string[];
  loadPhoneUnlocked?: boolean;
  characters: CharacterCard[];
  activeCharacter: CharacterCard;
  userPersona: UserPersona;
  worldbook: WorldbookEntry[];
  memories: MemoryItem[];
  allMessages: ChatMessage[];
  engine: EngineConfig;
  bubbleTheme: BubbleTheme;
  customStickers: CustomStickerItem[];
  onBack: () => void;
  onSelectCharacter: (id: string) => void;
  onCreateCharacter?: (char: CharacterCard) => void;
  onUpdateMessages: (nextAllMessages: ChatMessage[]) => void;
  onUpdateCustomStickers: (next: CustomStickerItem[]) => void;
  onUpdateBalance: (nextBalance: number) => void;
  onSpendFamilyCard?: (amount: number) => void;
  onRefundTransfer?: (amount: number, usedFamilyCard: boolean, reason: string) => void;
  onRecordWalletTx?: (tx: Omit<WalletTransaction, 'id' | 'timestamp'>) => void;
  onAcceptProxyOrders?: (orderIds: string[]) => void;
  onOpenApp: (appId: 'character' | 'worldbook' | 'memory' | 'engine' | 'wallet') => void;
  onStartCall?: (mode: 'video' | 'audio') => void;
  onLockApp?: (appId: PhoneAppId, reason: string) => void;
  onMarkPhotoSent?: (photoKey: string) => void;
  onCharBuyMallGift?: (query: string) => void;
  onCharOrderTakeout?: (query: string) => void;
  onCharRequestCheckinNotice?: (reason: string) => void;
  onCharIncomingCall?: (mode: 'video' | 'audio', openingLine: string) => void;
  onUnlockLoadPhone?: () => void;
  onOpenLoadPhone?: () => void;
  pendingUnlockAppId?: PhoneAppId | null;
  pendingUnlockLockInfo?: AppLockInfo | null;
  pendingUnlockAppLabel?: string;
  onClearPendingUnlock?: () => void;
  onUnlockApp?: (appId: PhoneAppId) => void;
  onConsumeHint?: (appId: PhoneAppId) => void;
  onMarkMessagesSeen?: () => void;
  onUserReplied?: (userText?: string) => void;
  onUpdateUserPersona: (next: UserPersona) => void;
  bankService: BankServiceState;
  walletTransactions: WalletTransaction[];
  onUpdateBankService: (next: BankServiceState) => void;
  onBankRecharge: (target: RechargeTarget, amount: number) => void;
  onBankUnbindFamilyCard: () => void;
  onBankRebindFamilyCard: () => void;
  onBankIssueSecondaryCard?: (payload: SecondaryCardApplicationInput) => ExtraCardItem | void;
  chatWallpaper?: string;
  unifiedWallpaper?: string;
  bankServiceWallpaper?: string;
  onUpdateChatWallpaper?: (next: string) => void;
  onUpdateBankServiceWallpaper?: (next: string | undefined) => void;
  extraCards?: ExtraCardItem[];
  onAddExtraCard?: (name: string) => ExtraCardItem | void;
  autoPlayVoice?: boolean;
  onToggleAutoPlayVoice?: () => void;
  shopOrders?: ShopOrder[];
  wishes?: WishItem[];
  disableLoadNotifications?: boolean;
  onToggleDisableLoadNotifications?: () => void;
  listeningMusic?: {
    title: string;
    artist: string;
    isPlaying: boolean;
    currentTimeSec?: number;
    durationSec?: number;
  };
  userRemarkByChar?: string;
  onUpdateCharacterRemark?: (charId: string, remark: string) => void;
  onUpdateUserRemarkByChar?: (charId: string, remark: string) => void;
  onUpdateCharacterAvatar?: (charId: string, nextAvatar: string) => void;
  moments?: MomentsPost[];
  momentsCoverImage?: string;
  loadMomentsCoverImage?: string;
  onUpdateMoments?: (next: MomentsPost[]) => void;
  onUpdateMomentsCoverImage?: (nextCover: string) => void;
  onUpdateLoadMomentsCoverImage?: (nextCover: string) => void;
  onOpenMoments?: () => void;
  heartVoice?: HeartVoiceState;
  onUpdateHeartVoice?: (next: HeartVoiceState) => void;
  usedMomentPhotoKeys?: string[];
  onMarkMomentPhotoUsed?: (photoKey: string) => void;
  moodScore?: number;
  browserHistory?: BrowserHistoryItem[];
  contactsMessages?: ContactsMessage[];
  companionMessages?: ChatMessage[];
  callMessages?: ChatMessage[];
  internalRollingMemory?: string;
  blockedChannels?: BlockedChannelsState;
  onBlockChannel?: (channel: 'wechat' | 'contacts' | 'phone') => void;
  onUnblockChannel?: (channel: 'wechat' | 'contacts' | 'phone') => void;
  currencyConfig?: CurrencyConfig;
  onUpdateCurrencyConfig?: (next: CurrencyConfig, walletMultiplier: number) => void;
  userBirthday?: string;
  onSavePhotoToLoadAlbum?: (url: string, caption?: string) => void;
  groupChatMessages?: GroupChatMessage[];
  onUpdateGroupChatMessages?: (next: GroupChatMessage[]) => void;
  groupChatExited?: boolean;
  groupChatName?: string;
  groupChatAvatar?: string;
  onUpdateGroupChatMeta?: (nextName: string, nextAvatar: string) => void;
  onLeaveGroupChat?: () => void;
  onRejoinGroupChat?: () => void;
  pinnedChatIds?: string[];
  onTogglePinChat?: (chatId: string) => void;
  crossCharacterLogs?: string;
  companionRemovedCharIds?: string[];
  rivalInteractionHeat?: number;
  onLoadArchiveAction?: (action: 'remove' | 'restore') => void;
  onRivalWechatTurn?: (charId: string, text?: string, weight?: number) => void;
}

const CHAT_WALLPAPER_PRESETS: Array<{ id: string; label: string; value: string; thumb?: string }> = [
  {
    id: 'star_light',
    label: '浅灰白星星',
    value: '/assets/aistudio/IMG_7888_8fcc13cf.jpeg',
    thumb: '/assets/aistudio/IMG_7888_8fcc13cf.jpeg',
  },
];

function formatMessageTime(ts: number): string {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const now = new Date();
  const isToday =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (isToday) return `${hh}:${mm}`;
  return `${d.getMonth() + 1}月${d.getDate()}日 ${hh}:${mm}`;
}

function findBuiltinSticker(rawLabel: string) {
  const clean = rawLabel.trim();
  const exact = BUILTIN_WECHAT_STICKERS.find(
    (b) => b.label === clean || b.key === clean
  );
  if (exact) return exact;
  const fuzzy = BUILTIN_WECHAT_STICKERS.find(
    (b) => b.label.includes(clean) || clean.includes(b.label)
  );
  if (fuzzy) return fuzzy;
  if (clean.includes('盯')) return BUILTIN_WECHAT_STICKERS.find((b) => b.key === 'meme_stare')!;
  if (clean.includes('忍') || clean.includes('无语'))
    return BUILTIN_WECHAT_STICKERS.find((b) => b.key === 'meme_hold_back')!;
  if (clean.includes('委屈')) return BUILTIN_WECHAT_STICKERS.find((b) => b.key === 'wronged')!;
  if (clean.includes('摸')) return BUILTIN_WECHAT_STICKERS.find((b) => b.key === 'pat_head')!;
  if (clean.includes('猫')) return BUILTIN_WECHAT_STICKERS.find((b) => b.key === 'meme_cat_sigh')!;
  if (clean.includes('晚安') || clean.includes('睡'))
    return BUILTIN_WECHAT_STICKERS.find((b) => b.key === 'goodnight')!;
  if (clean.includes('观察') || clean.includes('偷看'))
    return BUILTIN_WECHAT_STICKERS.find((b) => b.key === 'meme_secret_watch')!;
  return BUILTIN_WECHAT_STICKERS[0];
}

function splitBilingualWechatBubble(
  rawText: string,
  _explicitJa?: string,
  preserveActionParens = false
): {
  jaText?: string;
  zhText: string;
} {
  const cleanedRaw = cleanDialogueReply(rawText, preserveActionParens) || rawText.trim();
  const hasKana = (s: string) => /[\u3040-\u30ff]/.test(s);
  const hasHanzi = (s: string) => /[\u4e00-\u9fa5]/.test(s);

  const parts = cleanedRaw
    .split(/\r?\n\s*-{3,}\s*\r?\n|\s+-{3,}\s+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 2) {
    const zhOnly =
      [...parts].reverse().find((p) => hasHanzi(p) && !hasKana(p)) ||
      parts[parts.length - 1];
    return { zhText: zhOnly.replace(/[\u3040-\u30ff]+/g, '').trim() || cleanedRaw };
  }

  const lines = cleanedRaw
    .split(/\r?\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length >= 2) {
    const zhLines = lines.filter((l) => hasHanzi(l) && !hasKana(l));
    if (zhLines.length > 0 && lines.some(hasKana)) {
      return { zhText: zhLines.join('\n') };
    }
  }

  return { zhText: cleanedRaw.replace(/[\u3040-\u30ff]+/g, '').trim() || cleanedRaw };
}

const WECHAT_MAX_BUBBLE_CHARS = 40;
const WECHAT_MESSAGE_INTERVAL_MS = 1500;

const SEMANTIC_CONJUNCTIONS = [
  '不过',
  '但是',
  '可是',
  '然后',
  '而且',
  '所以',
  '因为',
  '顺便',
  '另外',
  '对了',
  '其实',
  '不然',
  '要不然',
  '免得',
  '否则',
  '如果',
  '要是',
  '等一下',
  '待会儿',
  '刚才',
  '结果',
  '后来',
  '反正',
  '至少',
  '还好',
  '难怪',
];

function splitClauseByContentMaxLen(text: string, maxLen = WECHAT_MAX_BUBBLE_CHARS): string[] {
  const clean = text.trim();
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];

  const results: string[] = [];
  let remaining = clean;

  while (remaining.length > maxLen) {
    const windowStr = remaining.slice(0, maxLen + 1);
    const targetMid = Math.min(maxLen - 4, Math.floor(remaining.length / 2));

    // 1. Prefer natural semantic clause punctuation inside [6, maxLen]
    const punctCandidates: number[] = [];
    for (let i = 6; i <= maxLen && i < remaining.length; i += 1) {
      const ch = remaining[i];
      if (ch === '，' || ch === ',' || ch === '：' || ch === ':' || ch === '—' || ch === '、') {
        punctCandidates.push(i);
      }
    }

    let splitAt = -1;
    let keepSplitCharOnLeft = false;

    if (punctCandidates.length > 0) {
      // Pick punctuation split that keeps both clauses balanced & meaningful
      let bestScore = Infinity;
      for (const idx of punctCandidates) {
        const leftLen = remaining.slice(0, idx).trim().length;
        const rightLen = remaining.slice(idx + 1).trim().length;
        if (leftLen < 6 || rightLen < 4) continue;
        // Favor balanced split near half if remaining <= 2 * maxLen, or fuller natural clause (~24-36) if very long
        const ideal = remaining.length <= maxLen * 1.85 ? targetMid : Math.min(maxLen - 4, 34);
        const score = Math.abs(leftLen - ideal);
        if (score < bestScore) {
          bestScore = score;
          splitAt = idx;
        }
      }
      if (splitAt < 0) {
        splitAt = punctCandidates[punctCandidates.length - 1];
      }
    }

    // 2. If no punctuation found, split right before a semantic conjunction/transition word
    if (splitAt < 0) {
      let bestConjIdx = -1;
      let bestConjScore = Infinity;
      const ideal = remaining.length <= maxLen * 1.85 ? targetMid : Math.min(maxLen - 4, 34);
      for (const word of SEMANTIC_CONJUNCTIONS) {
        let searchFrom = 6;
        while (searchFrom <= maxLen) {
          const idx = windowStr.indexOf(word, searchFrom);
          if (idx < 0 || idx > maxLen) break;
          if (idx >= 6 && remaining.length - idx >= 4) {
            const score = Math.abs(idx - ideal);
            if (score < bestConjScore) {
              bestConjScore = score;
              bestConjIdx = idx;
            }
          }
          searchFrom = idx + word.length;
        }
      }
      if (bestConjIdx >= 6) {
        splitAt = bestConjIdx;
        keepSplitCharOnLeft = true;
      }
    }

    // 3. Fallback: split on whitespace within range, or at a safe character boundary <= maxLen
    if (splitAt < 0) {
      const spaceIdx = remaining.lastIndexOf(' ', maxLen);
      if (spaceIdx >= 8) {
        splitAt = spaceIdx;
      } else {
        splitAt = maxLen;
        keepSplitCharOnLeft = true;
      }
    }

    const leftRaw = keepSplitCharOnLeft
      ? remaining.slice(0, splitAt)
      : remaining.slice(0, splitAt);
    const rightRaw = keepSplitCharOnLeft
      ? remaining.slice(splitAt)
      : remaining.slice(splitAt + 1);

    const leftPiece = leftRaw.replace(/[，,、；;：:—\s]+$/, '').trim();
    const nextRemaining = rightRaw.replace(/^[，,、；;：:—\s]+/, '').trim();

    if (leftPiece) {
      results.push(leftPiece);
    }
    if (!nextRemaining || nextRemaining === remaining) {
      break;
    }
    remaining = nextRemaining;
  }

  if (remaining) {
    results.push(remaining);
  }
  return results.filter(Boolean);
}

function splitSingleSentences(text: string): string[] {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];
  const lines = normalized
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  const results: string[] = [];
  for (const line of lines) {
    const actionTokens: string[] = [];
    const maskedLine = line.replace(/（[^）]{1,80}）/g, (m) => {
      const idx = actionTokens.length;
      actionTokens.push(m);
      return `\uE000A${idx}\uE001`;
    });
    const unmask = (s: string) =>
      s.replace(/\uE000A(\d+)\uE001/g, (_, idxStr) => actionTokens[Number(idxStr)] || '');

    const matches = maskedLine.match(/(?:[^。！？!?；;]*[。！？!?；;]+[」』”）】~～…]*)|(?:[^。！？!?；;]+$)/g);
    const sentences = matches && matches.length > 0 ? matches : [maskedLine];
    for (const m of sentences) {
      const trimmedMasked = m.trim();
      if (!trimmedMasked) continue;
      const unmasked = unmask(trimmedMasked);
      if (unmasked.length <= WECHAT_MAX_BUBBLE_CHARS) {
        results.push(unmasked);
      } else {
        const leadAction = trimmedMasked.match(/^(\uE000A\d+\uE001)\s*(.+)$/);
        if (leadAction) {
          results.push(unmask(leadAction[1]));
          const restUnmasked = unmask(leadAction[2].trim());
          if (restUnmasked.length <= WECHAT_MAX_BUBBLE_CHARS) {
            results.push(restUnmasked);
          } else {
            for (const piece of splitClauseByContentMaxLen(leadAction[2].trim(), WECHAT_MAX_BUBBLE_CHARS)) {
              results.push(unmask(piece));
            }
          }
        } else {
          for (const piece of splitClauseByContentMaxLen(trimmedMasked, WECHAT_MAX_BUBBLE_CHARS)) {
            results.push(unmask(piece));
          }
        }
      }
    }
  }
  return results;
}

function expandWechatTextToSingleSentenceBubbles(
  rawChunk: string,
  preserveActionParens = false
): Array<{ zhText: string; jaText?: string }> {
  const parsed = splitBilingualWechatBubble(rawChunk, undefined, preserveActionParens);
  const zhSents = splitSingleSentences(parsed.zhText);
  return (zhSents.length > 0 ? zhSents : splitClauseByContentMaxLen(parsed.zhText, WECHAT_MAX_BUBBLE_CHARS))
    .map((zh) => zh.trim())
    .filter(Boolean)
    .map((zh) => ({ zhText: zh }));
}

export const ChatApp: React.FC<ChatAppProps> = ({
  timeText,
  dateText,
  walletBalance,
  familyCard,
  weatherSnapshot,
  gpsLocation,
  companionOutfit = 'casual',
  companionDecor = 'pure_black',
  schedules = [],
  fixedRoutines = [],
  pendingCheckinPrompt = false,
  onClearPendingCheckinPrompt,
  sentCheckinPhotoKeys = [],
  loadPhoneUnlocked = false,
  characters,
  activeCharacter,
  userPersona,
  worldbook,
  memories,
  allMessages,
  engine,
  bubbleTheme,
  customStickers,
  onBack,
  onSelectCharacter,
  onCreateCharacter,
  onUpdateMessages,
  onUpdateCustomStickers,
  onUpdateBalance,
  onSpendFamilyCard,
  onRefundTransfer,
  onRecordWalletTx,
  onAcceptProxyOrders,
  onOpenApp,
  onStartCall,
  onLockApp,
  onMarkPhotoSent,
  onCharBuyMallGift,
  onCharOrderTakeout,
  onCharRequestCheckinNotice,
  onCharIncomingCall,
  onUnlockLoadPhone,
  onOpenLoadPhone,
  pendingUnlockAppId,
  pendingUnlockLockInfo,
  pendingUnlockAppLabel,
  onClearPendingUnlock,
  onUnlockApp,
  onMarkMessagesSeen,
  onUserReplied,
  onUpdateUserPersona,
  bankService,
  walletTransactions,
  onUpdateBankService,
  onBankRecharge,
  onBankUnbindFamilyCard,
  onBankRebindFamilyCard,
  onBankIssueSecondaryCard,
  chatWallpaper = '',
  unifiedWallpaper = '',
  bankServiceWallpaper,
  onUpdateChatWallpaper,
  onUpdateBankServiceWallpaper,
  extraCards = [],
  onAddExtraCard,
  shopOrders = [],
  wishes = [],
  disableLoadNotifications = false,
  onToggleDisableLoadNotifications,
  listeningMusic,
  userRemarkByChar = '',
  onUpdateCharacterRemark,
  onUpdateUserRemarkByChar,
  onUpdateCharacterAvatar,
  moments = [],
  momentsCoverImage,
  loadMomentsCoverImage,
  onUpdateMoments,
  onUpdateMomentsCoverImage,
  onUpdateLoadMomentsCoverImage,
  heartVoice,
  onUpdateHeartVoice,
  usedMomentPhotoKeys = [],
  onMarkMomentPhotoUsed,
  moodScore,
  browserHistory = [],
  contactsMessages = [],
  companionMessages = [],
  callMessages = [],
  internalRollingMemory = '',
  blockedChannels,
  onBlockChannel,
  onUnblockChannel,
  currencyConfig,
  onUpdateCurrencyConfig,
  userBirthday,
  onSavePhotoToLoadAlbum,
  groupChatMessages = [],
  onUpdateGroupChatMessages,
  groupChatExited = false,
  groupChatName = '相亲相爱一家人',
  groupChatAvatar = '',
  onUpdateGroupChatMeta,
  onLeaveGroupChat,
  onRejoinGroupChat,
  pinnedChatIds = [],
  onTogglePinChat,
  crossCharacterLogs = '',
  companionRemovedCharIds = [],
  rivalInteractionHeat = 0,
  onLoadArchiveAction,
  onRivalWechatTurn,
}) => {
  void onCreateCharacter;
  const displayGroupName = (groupChatName || '').trim() || '相亲相爱一家人';
  const [viewMode, setViewMode] = useState<'list' | 'moments' | 'profile' | 'thread'>('list');
  const [momentsTarget, setMomentsTarget] = useState<'me' | 'character'>('me');
  const momentsReturnModeRef = useRef<'thread' | 'list'>('list');
  const refundedCardIdsRef = useRef<Set<string>>(new Set());
  const [activeContact, setActiveContact] = useState<'character' | 'bank_service' | 'group'>('character');
  const [groupInput, setGroupInput] = useState('');
  const [isGroupReplying, setIsGroupReplying] = useState(false);
  const [groupError, setGroupError] = useState('');
  const groupMessagesRef = useRef<GroupChatMessage[]>(groupChatMessages);
  groupMessagesRef.current = groupChatMessages;
  const groupEndRef = useRef<HTMLDivElement | null>(null);
  const [showWallpaperModal, setShowWallpaperModal] = useState(false);
  const [showBankBgPicker, setShowBankBgPicker] = useState(false);
  const [showBankMenu, setShowBankMenu] = useState(false);
  const [showGroupMenu, setShowGroupMenu] = useState(false);
  const [confirmLeaveGroup, setConfirmLeaveGroup] = useState(false);
  const [showGroupEditModal, setShowGroupEditModal] = useState(false);
  const [draftGroupName, setDraftGroupName] = useState(displayGroupName);
  const [draftGroupAvatar, setDraftGroupAvatar] = useState(groupChatAvatar);
  const groupAvatarInputRef = useRef<HTMLInputElement>(null);
  const [showRemarkModal, setShowRemarkModal] = useState(false);
  const [draftCharRemark, setDraftCharRemark] = useState(activeCharacter.remark || '');
  const [playingVoiceMsgId, setPlayingVoiceMsgId] = useState<string | null>(null);
  const [loadingVoiceMsgId, setLoadingVoiceMsgId] = useState<string | null>(null);
  const [voiceErrors, setVoiceErrors] = useState<Record<string, string>>({});
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [voiceCancelPending, setVoiceCancelPending] = useState(false);
  const [voiceRecordSec, setVoiceRecordSec] = useState(0);
  const [liveVoiceTranscript, setLiveVoiceTranscript] = useState('');
  const voiceRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceStreamRef = useRef<MediaStream | null>(null);
  const voiceChunksRef = useRef<Blob[]>([]);
  const voiceRecordStartRef = useRef<number>(0);
  const voiceStartYRef = useRef<number>(0);
  const voiceCancelPendingRef = useRef<boolean>(false);
  const voiceDiscardedRef = useRef<boolean>(false);
  const voicePressActiveRef = useRef<boolean>(false);
  const voiceTimerRef = useRef<number | null>(null);
  const voiceTranscriptRef = useRef<string>('');
  const speechRecRef = useRef<any>(null);
  const userVoiceAudioRef = useRef<HTMLAudioElement | null>(null);
  const wallpaperInputRef = useRef<HTMLInputElement>(null);
  const [draftPersonaName, setDraftPersonaName] = useState(userPersona.name);
  const [draftPersonaWechatId, setDraftPersonaWechatId] = useState(
    userPersona.wechatId || 'load_user'
  );
  const [draftPersonaDescription, setDraftPersonaDescription] = useState(
    userPersona.description || ''
  );
  const [draftPersonaAvatar, setDraftPersonaAvatar] = useState(userPersona.avatar);
  const profileAvatarInputRef = useRef<HTMLInputElement>(null);
  const profileCoverInputRef = useRef<HTMLInputElement>(null);
  const [showProfileCoverAction, setShowProfileCoverAction] = useState(false);
  const [showAlbumUploadModal, setShowAlbumUploadModal] = useState(false);
  const [albumDraftPhotos, setAlbumDraftPhotos] = useState<string[]>([]);
  const charAvatarClickTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setDraftPersonaName(userPersona.name);
    setDraftPersonaWechatId(userPersona.wechatId || 'load_user');
    setDraftPersonaDescription(userPersona.description || '');
    setDraftPersonaAvatar(userPersona.avatar);
  }, [userPersona]);

  const displayCharName = activeCharacter.remark || activeCharacter.nickname || activeCharacter.name;

  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');
  const [failedSnapshot, setFailedSnapshot] = useState<ChatMessage[] | null>(null);
  const [quoteTo, setQuoteTo] = useState<MessageQuote | null>(null);
  const [selectedMsgId, setSelectedMsgId] = useState<string | null>(null);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [showMenu, setShowMenu] = useState(false);
  const [showCallPicker, setShowCallPicker] = useState(false);
  const [showCharSwitcher, setShowCharSwitcher] = useState(false);
  const [showPlusTray, setShowPlusTray] = useState(false);
  const [showStickerTray, setShowStickerTray] = useState(false);
  const [checkinAsk, setCheckinAsk] = useState<{ reason?: string } | null>(null);
  const [lastCheckinReason, setLastCheckinReason] = useState<string>('');
  const [activeModal, setActiveModal] = useState<
    null | 'transfer' | 'red_packet' | 'report' | 'timed_letter' | 'location' | 'camera_shutter'
  >(null);
  const [userNudgeText, setUserNudgeText] = useState<string>(() => {
    try {
      return localStorage.getItem('xiaoshouji_user_nudge_v1') || '';
    } catch {
      return '';
    }
  });
  const [showNudgeModal, setShowNudgeModal] = useState(false);
  const [draftUserNudge, setDraftUserNudge] = useState('');
  const [pendingBatchCount, setPendingBatchCount] = useState(0);
  const [claimConfirmMsg, setClaimConfirmMsg] = useState<ChatMessage | null>(null);
  const [receiptToast, setReceiptToast] = useState('');
  const [showMyCardModal, setShowMyCardModal] = useState(false);
  const [pendingRedialMode, setPendingRedialMode] = useState<'video' | 'audio' | null>(null);

  const listEndRef = useRef<HTMLDivElement>(null);
  const mountedAtRef = useRef<number>(Date.now());
  const lastActivityAtRef = useRef<number>(Date.now());
  const nextProactiveDelayMsRef = useRef<number>((30 + Math.random() * 25) * 60 * 1000);
  const proactiveCountRef = useRef<number>(0);
  const apiSig = `${engine.apiMode}|${engine.apiProtocol || ''}|${(engine.customApiUrl || '').trim()}|${(engine.customApiKey || '').trim()}|${(engine.customModel || '').trim()}`;
  const prevApiSigRef = useRef<string>(apiSig);

  useEffect(() => {
    if (prevApiSigRef.current === apiSig) return;
    prevApiSigRef.current = apiSig;
    const nowTs = Date.now();
    mountedAtRef.current = nowTs;
    lastActivityAtRef.current = nowTs;
    nextProactiveDelayMsRef.current = (30 + Math.random() * 25) * 60 * 1000;
  }, [apiSig]);

  // Settle pending user transfers / red packets:
  // - Never accept immediately on reply
  // - If Load refuses in reply -> mark 'returned' and refund immediately
  // - If Load replied without refusing -> accept around ~4s (4000ms) after sending
  // - If Load hasn't taken it after ~6s (6000ms) -> auto-return ('returned') and refund
  useEffect(() => {
    const hasPending = allMessages.some(
      (m) =>
        m.characterId === activeCharacter.id &&
        m.sender === 'user' &&
        (m.card?.kind === 'transfer' || m.card?.kind === 'red_packet') &&
        m.card?.status === 'pending'
    );
    if (!hasPending) return;

    const refuseRe =
      /(?:不收|拒收|不用转|不要你转|退回|收回去|别给我转|不用发红包|红包收回去|自己留着|不需要你转|我不收|别转给我|发回去)/;
    const negatedRefuseRe = /(?:怎么可能不收|哪会不收|怎么会不收|肯定收)/;

    const checkPendingCards = () => {
      const now = Date.now();
      const snapshot = allMessagesRef.current;
      let changed = false;

      const updated = snapshot.map((m) => {
        if (
          m.characterId !== activeCharacter.id ||
          m.sender !== 'user' ||
          !m.card ||
          (m.card.kind !== 'transfer' && m.card.kind !== 'red_packet') ||
          m.card.status !== 'pending'
        ) {
          return m;
        }

        const charRepliesAfter = snapshot.filter(
          (r) =>
            r.characterId === activeCharacter.id &&
            r.sender === 'character' &&
            r.timestamp >= m.timestamp
        );
        const replyCombined = charRepliesAfter.map((r) => r.text).join(' ');
        const refused =
          Boolean(replyCombined) &&
          refuseRe.test(replyCombined) &&
          !negatedRefuseRe.test(replyCombined);

        if (refused) {
          changed = true;
          if (!refundedCardIdsRef.current.has(m.id)) {
            refundedCardIdsRef.current.add(m.id);
            const amt = typeof m.card.amount === 'number' ? m.card.amount : 0;
            if (amt > 0) {
              onRefundTransfer?.(
                amt,
                Boolean(m.card.usedFamilyCard),
                m.card.kind === 'red_packet'
                  ? `${displayCharName} 未收红包退回`
                  : `${displayCharName} 未收转账退回`
              );
            }
          }
          return { ...m, card: { ...m.card, status: 'returned' as const } };
        }

        const elapsed = now - m.timestamp;
        if (charRepliesAfter.length > 0 && elapsed >= 4000) {
          changed = true;
          return { ...m, card: { ...m.card, status: 'accepted' as const } };
        }

        if (elapsed >= 6000) {
          changed = true;
          if (!refundedCardIdsRef.current.has(m.id)) {
            refundedCardIdsRef.current.add(m.id);
            const amt = typeof m.card.amount === 'number' ? m.card.amount : 0;
            if (amt > 0) {
              onRefundTransfer?.(
                amt,
                Boolean(m.card.usedFamilyCard),
                m.card.kind === 'red_packet' ? '红包超时未收自动退回' : '转账超时未收自动退回'
              );
            }
          }
          return { ...m, card: { ...m.card, status: 'returned' as const } };
        }

        return m;
      });

      if (changed) {
        allMessagesRef.current = updated;
        onUpdateMessages(updated);
      }
    };

    checkPendingCards();
    const tid = window.setInterval(checkPendingCards, 450);
    return () => window.clearInterval(tid);
  }, [allMessages, activeCharacter.id, displayCharName, onRefundTransfer, onUpdateMessages]);
  const heartVoiceTurnCounterRef = useRef<number>(0);
  const sessionSentPhotosRef = useRef<string[]>(sentCheckinPhotoKeys);
  sessionSentPhotosRef.current = sentCheckinPhotoKeys;

  const allMessagesRef = useRef<ChatMessage[]>(allMessages);
  allMessagesRef.current = allMessages;
  const isTypingRef = useRef<boolean>(isTyping);
  isTypingRef.current = isTyping;
  const unmountedRef = useRef<boolean>(false);
  const inputValueRef = useRef<string>(input);
  inputValueRef.current = input;
  const isWechatComposingRef = useRef<boolean>(false);
  const userPhotoInputRef = useRef<HTMLInputElement>(null);
  const pendingUnreadCountRef = useRef<number>(0);
  const replyDebounceTimerRef = useRef<number | null>(null);
  const avatarLongPressTimerRef = useRef<number | null>(null);
  const pendingUnlockBaselineRef = useRef<{ appId: PhoneAppId | null; userMsgCount: number }>({
    appId: null,
    userMsgCount: 0,
  });

  const charMessages = allMessages.filter((m) => m.characterId === activeCharacter.id);

  const clearReplyDebounce = () => {
    if (replyDebounceTimerRef.current) {
      window.clearTimeout(replyDebounceTimerRef.current);
      replyDebounceTimerRef.current = null;
    }
  };

  const scheduleReplyDebounce = (delayMs = 3000) => {
    clearReplyDebounce();
    if (pendingUnreadCountRef.current <= 0) return;
    if (isWechatComposingRef.current || inputValueRef.current.trim().length > 0) return;
    replyDebounceTimerRef.current = window.setTimeout(() => {
      replyDebounceTimerRef.current = null;
      if (isTypingRef.current || pendingUnreadCountRef.current <= 0) return;
      if (isWechatComposingRef.current || inputValueRef.current.trim().length > 0) return;
      const count = pendingUnreadCountRef.current;
      pendingUnreadCountRef.current = 0;
      setPendingBatchCount(0);
      const batchCue =
        count > 1
          ? `[提示：用户刚刚连续发了 ${count} 条消息给你，请你务必把这 ${count} 条消息的内容全部完整读完后再统一自然回应，不要漏掉任何一句！]`
          : undefined;
      void requestCharacterReply(allMessagesRef.current, batchCue);
    }, delayMs);
  };

  // Mark Load's latest message as seen whenever user views this chat window
  useEffect(() => {
    const last = charMessages[charMessages.length - 1];
    if (last && last.sender === 'character') {
      onMarkMessagesSeen?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [charMessages.length, activeCharacter.id]);

  useEffect(() => {
    if (viewMode === 'thread') {
      const raf = window.requestAnimationFrame(() => {
        listEndRef.current?.scrollIntoView({ behavior: 'auto' });
      });
      return () => window.cancelAnimationFrame(raf);
    }
  }, [viewMode, activeContact, activeCharacter.id]);

  useEffect(() => {
    if (viewMode === 'thread') {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [charMessages.length, isTyping, activeCharacter.id, viewMode]);

  useEffect(() => {
    if (pendingCheckinPrompt) {
      setActiveContact('character');
      setViewMode('thread');
      setCheckinAsk({ reason: '你刚才在忙什么？拍张照或简单描述给我看。' });
      onClearPendingCheckinPrompt?.();
    }
  }, [pendingCheckinPrompt, onClearPendingCheckinPrompt]);

  useEffect(() => {
    if (pendingUnlockAppId) {
      setActiveContact('character');
      setViewMode('thread');
      if (pendingUnlockBaselineRef.current.appId !== pendingUnlockAppId) {
        const baseCount = allMessagesRef.current.filter(
          (m) => m.characterId === activeCharacter.id && m.sender === 'user'
        ).length;
        pendingUnlockBaselineRef.current = {
          appId: pendingUnlockAppId,
          userMsgCount: baseCount,
        };
      }
    } else {
      pendingUnlockBaselineRef.current = { appId: null, userMsgCount: 0 };
    }
  }, [pendingUnlockAppId, activeCharacter.id]);

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      stopLoadVoice();
      if (replyDebounceTimerRef.current) {
        window.clearTimeout(replyDebounceTimerRef.current);
      }
      if (avatarLongPressTimerRef.current) {
        window.clearTimeout(avatarLongPressTimerRef.current);
      }
      if (charAvatarClickTimerRef.current) {
        window.clearTimeout(charAvatarClickTimerRef.current);
      }
      if (voiceTimerRef.current) {
        window.clearInterval(voiceTimerRef.current);
      }
      if (userVoiceAudioRef.current) {
        try {
          userVoiceAudioRef.current.pause();
          userVoiceAudioRef.current.src = '';
        } catch {
          // ignore
        }
      }
      if (speechRecRef.current) {
        try {
          speechRecRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (voiceRecorderRef.current && voiceRecorderRef.current.state !== 'inactive') {
        try {
          voiceRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (voiceStreamRef.current) {
        voiceStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const handlePlayVoiceCard = async (
    msgId: string,
    card: ChatCardPayload,
    forceRefresh = false
  ) => {
    unlockVoicePlayback();
    if (loadingVoiceMsgId === msgId) {
      return;
    }
    if (playingVoiceMsgId === msgId && !forceRefresh) {
      stopLoadVoice();
      if (userVoiceAudioRef.current) {
        try {
          userVoiceAudioRef.current.pause();
          userVoiceAudioRef.current.currentTime = 0;
        } catch {
          // ignore
        }
      }
      setPlayingVoiceMsgId(null);
      return;
    }

    if (card.audioDataUrl) {
      stopLoadVoice();
      if (userVoiceAudioRef.current) {
        try {
          userVoiceAudioRef.current.pause();
        } catch {
          // ignore
        }
      }
      const audio = new Audio(card.audioDataUrl);
      userVoiceAudioRef.current = audio;
      setPlayingVoiceMsgId(msgId);
      audio.onended = () => {
        setPlayingVoiceMsgId((curr) => (curr === msgId ? null : curr));
      };
      audio.onerror = () => {
        setPlayingVoiceMsgId((curr) => (curr === msgId ? null : curr));
        setVoiceErrors((prev) => ({ ...prev, [msgId]: '录音播放失败' }));
      };
      try {
        await audio.play();
      } catch {
        setPlayingVoiceMsgId((curr) => (curr === msgId ? null : curr));
      }
      return;
    }

    const ja = String(card.voiceJaText || '').trim();
    const zh = String(card.voiceZhText || '').trim();
    if (!ja && !zh) return;
    const validJa = /[\u3040-\u30ff]/.test(ja) ? ja : '';

    setVoiceErrors((prev) => {
      if (!prev[msgId]) return prev;
      const next = { ...prev };
      delete next[msgId];
      return next;
    });
    setLoadingVoiceMsgId(msgId);

    try {
      const res = await playLoadJapaneseVoice({
        text: zh || ja,
        japaneseText: validJa || undefined,
        voiceMode: card.voiceKind || 'speech',
        voiceProfile: 'wechat',
        characterName: activeCharacter.name,
        engine,
        dedupeKey: msgId,
        forceRefresh,
        onLoadingChange: (loading) => {
          setLoadingVoiceMsgId((curr) => (loading ? msgId : curr === msgId ? null : curr));
        },
        onStart: () => {
          setLoadingVoiceMsgId((curr) => (curr === msgId ? null : curr));
          setPlayingVoiceMsgId(msgId);
        },
        onEnd: () => {
          setLoadingVoiceMsgId((curr) => (curr === msgId ? null : curr));
          setPlayingVoiceMsgId((curr) => (curr === msgId ? null : curr));
        },
        onError: (errMsg) => {
          setLoadingVoiceMsgId((curr) => (curr === msgId ? null : curr));
          setPlayingVoiceMsgId((curr) => (curr === msgId ? null : curr));
          setVoiceErrors((prev) => ({
            ...prev,
            [msgId]: errMsg || '语音生成失败，请重试',
          }));
        },
      });
      if (!res.played && !res.deduped && res.error) {
        setVoiceErrors((prev) => ({
          ...prev,
          [msgId]: res.error || '语音生成失败，请重试',
        }));
      }
    } catch (err) {
      setPlayingVoiceMsgId((curr) => (curr === msgId ? null : curr));
      setVoiceErrors((prev) => ({
        ...prev,
        [msgId]: err instanceof Error ? err.message : '语音生成失败，请重试',
      }));
    } finally {
      setLoadingVoiceMsgId((curr) => (curr === msgId ? null : curr));
    }
  };

  useEffect(() => {
    setDraftPersonaName(userPersona.name);
    setDraftPersonaWechatId(userPersona.wechatId || 'load_user');
    setDraftPersonaAvatar(userPersona.avatar);
  }, [userPersona.name, userPersona.wechatId, userPersona.avatar]);

  const isOnline = true;

  const userBubbleClass =
    bubbleTheme === 'wechat'
      ? 'bg-[#95EC69] text-stone-900 rounded-2xl rounded-tr-xs px-3.5 py-2.5 shadow-2xs'
      : bubbleTheme === 'slate'
      ? 'bg-slate-700 text-white rounded-2xl rounded-tr-xs px-3.5 py-2.5 shadow-2xs'
      : bubbleTheme === 'mist'
      ? 'bg-stone-200 text-stone-900 rounded-2xl rounded-tr-xs px-3.5 py-2.5 shadow-2xs'
      : 'bg-[#EAF8C6] text-stone-900 rounded-2xl rounded-tr-xs px-3.5 py-2.5 border border-[#d6e8ad] shadow-2xs';

  const charBubbleClass =
    'bg-white text-stone-900 rounded-2xl rounded-tl-xs px-3.5 py-2.5 border border-stone-200/80 shadow-xs';

  const requestCharacterReply = async (
    messagesSnapshot: ChatMessage[],
    proactiveCue?: string
  ) => {
    setIsTyping(true);
    setErrorBanner('');
    setFailedSnapshot(null);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 25000);

    const coaxUserTurns =
      pendingUnlockAppId && pendingUnlockBaselineRef.current.appId === pendingUnlockAppId
        ? Math.max(
            0,
            messagesSnapshot.filter(
              (m) => m.characterId === activeCharacter.id && m.sender === 'user'
            ).length - pendingUnlockBaselineRef.current.userMsgCount
          )
        : 0;

    try {
      const lastUserTextCheck = [...messagesSnapshot]
        .reverse()
        .find((m) => m.characterId === activeCharacter.id && m.sender === 'user');
      const userExplicitVoiceRequest = Boolean(
        lastUserTextCheck &&
          (/(发语音|语音|清唱|哼一|唱一|念给我|说给我听|听声音)/.test(lastUserTextCheck.text) ||
            lastUserTextCheck.card?.kind === 'voice')
      );

      const assembled = buildRoleplayPrompt(
        activeCharacter,
        userPersona,
        worldbook,
        memories,
        messagesSnapshot,
        engine,
        '',
        {
          weatherSnapshot,
          gpsLocation,
          schedules,
          fixedRoutines,
          wishes,
          disableLoadNotifications,
          listeningMusic,
          moodScore,
          charRemarkForUser: userRemarkByChar,
          userRequestedVoice: userExplicitVoiceRequest,
          browserHistory,
          contactsMessages,
          companionMessages: companionMessages.filter(
            (m) => !String(m.id || '').startsWith('roam_')
          ),
          callMessages,
          internalRollingMemory,
          blockedChannels,
          customStickers,
          userBirthday,
          crossCharacterLogs: activeCharacter.id === 'char_load' ? crossCharacterLogs : undefined,
          companionRemovedCharIds: activeCharacter.id === 'char_load' ? companionRemovedCharIds : undefined,
          rivalInteractionHeat: activeCharacter.id === 'char_load' ? rivalInteractionHeat : undefined,
          pendingUnlockContext:
            pendingUnlockAppId && pendingUnlockLockInfo
              ? {
                  appLabel: pendingUnlockAppLabel || pendingUnlockAppId,
                  question: pendingUnlockLockInfo.question || pendingUnlockLockInfo.reason,
                  hintsRemaining: Math.max(
                    0,
                    pendingUnlockLockInfo.maxHints - pendingUnlockLockInfo.hintsUsed
                  ),
                  hardCoax: Boolean(pendingUnlockLockInfo.hardCoax),
                  coaxUserTurns,
                }
              : undefined,
        }
      );

      const baseHistory =
        assembled.historyPayload.length > 0
          ? assembled.historyPayload
          : [
              {
                role: 'user' as const,
                text: `（${userPersona.name} 刚刚点开了和你的微信聊天窗口）`,
              },
            ];

      const payloadHistory = proactiveCue
        ? [...baseHistory, { role: 'user' as const, text: proactiveCue }]
        : baseHistory;

      // Collect un-replied URLs and read page title/summary so Load can understand shared links
      const activeThread = messagesSnapshot.filter((m) => m.characterId === activeCharacter.id);
      const urlSet = new Set<string>();
      for (let i = activeThread.length - 1; i >= 0; i -= 1) {
        const msgItem = activeThread[i];
        if (msgItem.sender === 'character') break;
        if (msgItem.sender === 'user' && msgItem.text) {
          const matches = msgItem.text.match(/https?:\/\/[^\s<>"'）)]+/gi) || [];
          for (const rawU of matches) {
            const cleanU = rawU.replace(/[.,;!?，。；！？、]+$/, '');
            if (cleanU.length > 10) urlSet.add(cleanU);
            if (urlSet.size >= 2) break;
          }
        }
        if (urlSet.size >= 2) break;
      }

      const linkSummaries: string[] = [];
      if (urlSet.size > 0) {
        const fetched = await Promise.all(
          Array.from(urlSet).map(async (targetUrl) => {
            try {
              const resp = await fetch('/api/fetch-url', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                signal: controller.signal,
                body: JSON.stringify({ url: targetUrl }),
              });
              const parsed = await readJsonSafe<{
                ok?: boolean;
                url?: string;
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
              // ignore fetch failure for individual link
            }
            return `链接 ${targetUrl}（页面暂时无法抓取正文，请严格结合 URL 路径与域名主题直接作出具体判断或回应，严禁说不知道）`;
          })
        );
        linkSummaries.push(...fetched.filter(Boolean));
      }

      // Collect any un-replied photos or video keyframes sent by the user since Load's last message so Load can see them
      const pendingThreadImages: Array<{ base64: string; mimeType: string }> = [];
      let hasVideoAttachment = false;
      for (let i = activeThread.length - 1; i >= 0; i -= 1) {
        const msgItem = activeThread[i];
        if (msgItem.sender === 'character') break;
        if (msgItem.sender === 'user' && msgItem.card?.mediaType === 'video') {
          hasVideoAttachment = true;
        }
        const rawImg =
          msgItem.sender === 'user' && msgItem.card?.reportImage
            ? msgItem.card.reportImage
            : '';
        if (rawImg && rawImg.startsWith('data:image/')) {
          const commaIdx = rawImg.indexOf(',');
          if (commaIdx > 0) {
            const header = rawImg.slice(5, commaIdx);
            const mimeType = header.split(';')[0].trim() || 'image/jpeg';
            const base64 = rawImg.slice(commaIdx + 1).trim();
            if (base64.length > 32) {
              pendingThreadImages.unshift({ base64, mimeType });
            }
          }
        }
        if (pendingThreadImages.length >= 3) break;
      }

      const augmentedHistory = [...payloadHistory];
      if (linkSummaries.length > 0) {
        augmentedHistory.push({
          role: 'user' as const,
          text: `[系统已代为点开用户发来的链接并读取网页内容，请你务必严格依据下面读到的网页标题、简介与正文内容正面给出具体回应，严禁回答「不知道」「不清楚」「没看到」或装作没读懂]\n${linkSummaries.join('\n')}`,
        });
      }
      if (pendingThreadImages.length > 0) {
        augmentedHistory.push({
          role: 'user' as const,
          text: `[系统视觉提醒：对方刚才发送了${
            hasVideoAttachment ? '影片（此处已附上关键画面帧）或图片' : '图片'
          }。请务必记住：你和对方在现实中无法见面，若画面出现 Load、林创或左见，绝不能说“你拍的”，只能当作对方画的、做的、生成的或截图的]`,
        });
      }

      const data = await postChatWithStreamFallback(
        {
          systemInstruction: assembled.systemInstruction,
          history: augmentedHistory,
          thinkingLevel: engine.thinkingLevel,
          bilingualWechat: false,
          ...(pendingThreadImages.length > 0
            ? {
                images: pendingThreadImages,
                imageBase64: pendingThreadImages[pendingThreadImages.length - 1].base64,
                imageMimeType: pendingThreadImages[pendingThreadImages.length - 1].mimeType,
              }
            : {}),
          customConfig: toCustomApiPayload(engine),
        },
        { signal: controller.signal }
      );

      const rawReplyRaw = String(data.reply || '').trim();
      if (!rawReplyRaw) {
        throw new Error('对方没有发来有效文字，请点击重试');
      }

      const lockMatch = rawReplyRaw.match(/\[锁App[:：]([a-zA-Z_]+)[:：]([^\]]+)\]/);
      if (lockMatch && onLockApp) {
        const targetApp = lockMatch[1].trim().toLowerCase() as PhoneAppId;
        const reason = lockMatch[2].trim();
        if (['shop', 'browser', 'game', 'diary', 'wallet', 'schedule', 'memory', 'forum'].includes(targetApp)) {
          onLockApp(targetApp, reason || '先锁起来，乖乖来求我才给你开。');
        }
      }

      const shouldUnlockInWechat =
        Boolean(pendingUnlockAppId && onUnlockApp) &&
        (/\[解锁\]/.test(rawReplyRaw) || coaxUserTurns >= 3);
      if (shouldUnlockInWechat && pendingUnlockAppId && onUnlockApp) {
        onUnlockApp(pendingUnlockAppId);
        onClearPendingUnlock?.();
      }

      const giftMatch = rawReplyRaw.match(/\[买礼物[:：]([^\]]+)\]/);
      if (giftMatch && onCharBuyMallGift) {
        onCharBuyMallGift(giftMatch[1].trim());
      }

      const takeoutMatch = rawReplyRaw.match(/\[点外卖[:：]([^\]]+)\]/);
      if (takeoutMatch && onCharOrderTakeout) {
        onCharOrderTakeout(takeoutMatch[1].trim());
      }

      const reportNoticeMatch = rawReplyRaw.match(/\[要报备[:：]([^\]]+)\]/);
      if (reportNoticeMatch) {
        const askReason = reportNoticeMatch[1].trim();
        setLastCheckinReason(askReason || '拍张照或描述一下你现在的状态吧');
        setCheckinAsk({
          reason: askReason || '拍张照或描述一下你现在的状态吧',
        });
        onCharRequestCheckinNotice?.(askReason);
      }

      const wantsVideoCall = /\[发起视频\]/.test(rawReplyRaw);
      const wantsAudioCall = /\[发起语音\]/.test(rawReplyRaw);
      if (activeCharacter.id === 'char_load' && onLoadArchiveAction) {
        if (/\[移除档案\]/.test(rawReplyRaw)) {
          onLoadArchiveAction('remove');
        } else if (/\[重装档案\]/.test(rawReplyRaw)) {
          onLoadArchiveAction('restore');
        }
      }
      if (/\[给查手机\]/.test(rawReplyRaw)) {
        onUnlockLoadPhone?.();
      }

      const remarkMatch = rawReplyRaw.match(/\[改备注[:：]([^\]]+)\]/);
      const parsedNewRemark = remarkMatch ? remarkMatch[1].trim().slice(0, 24) : '';
      if (parsedNewRemark && onUpdateUserRemarkByChar) {
        onUpdateUserRemarkByChar(activeCharacter.id, parsedNewRemark);
      }

      const lastUserMsgInSnap = [...messagesSnapshot]
        .reverse()
        .find((m) => m.characterId === activeCharacter.id && m.sender === 'user');
      const userAskedRemarkScreenshot = Boolean(
        lastUserMsgInSnap?.text &&
          /(备注.*(截图|截个图|截屏|拍给我|发我看看)|(截图|截个图|截屏).*备注)/.test(
            lastUserMsgInSnap.text
          )
      );
      const wantsRemarkScreenshot = /\[备注截图\]/.test(rawReplyRaw) || userAskedRemarkScreenshot;
      const charNudgeMatch = rawReplyRaw.match(/\[拍一拍[:：](你|我|自己|用户)\]/);
      const charNudgeTarget = charNudgeMatch ? charNudgeMatch[1] : null;

      const avatarChangeMatch = rawReplyRaw.match(/\[换头像[:：]([^\]]+)\]/);
      const coverChangeMatch = rawReplyRaw.match(/\[换封面[:：]([^\]]+)\]/);
      const wallpaperChangeMatch = rawReplyRaw.match(/\[(?:换背景|换壁纸|换聊天背景)[:：]([^\]]+)\]/);
      const latestUserImageMsg = [...messagesSnapshot]
        .reverse()
        .find(
          (m) =>
            m.characterId === activeCharacter.id &&
            m.sender === 'user' &&
            Boolean(m.card?.reportImage)
        );
      const latestUserImageUrl = latestUserImageMsg?.card?.reportImage || '';
      const shouldUseLatestUserImage = (sceneTag: string) =>
        Boolean(latestUserImageUrl) &&
        (pendingThreadImages.length > 0 ||
          /(?:用户|对方|这张|那张|原图|发来|发的|发给|传给|照片|图片|头像图|背景图|封面图|user|photo|image|pic)/i.test(
            sceneTag
          ) ||
          /(?:这张|那张|刚才那|用我发|用这图|用这个|换上|拿去用|当头像|做头像|当背景|做背景|当封面|做封面|换头像|换背景|换封面)/.test(
            lastUserMsgInSnap?.text || ''
          ));

      if (avatarChangeMatch && onUpdateCharacterAvatar) {
        const avatarScene = avatarChangeMatch[1].trim();
        if (shouldUseLatestUserImage(avatarScene)) {
          onUpdateCharacterAvatar(activeCharacter.id, latestUserImageUrl);
        } else {
          void generateRealtimeCheckinPhoto({
            sceneQuery: avatarScene || '日常近景随手拍',
            outfit: companionOutfit,
            decor: companionDecor,
            weather: weatherSnapshot,
            gpsLocation,
            engine,
            sentKeys: sessionSentPhotosRef.current,
            excludeMomentKeys: usedMomentPhotoKeys,
          }).then((photo) => {
            onUpdateCharacterAvatar(activeCharacter.id, photo.imageUrl);
          });
        }
      }
      if (coverChangeMatch && (onUpdateLoadMomentsCoverImage || onUpdateMomentsCoverImage)) {
        const coverScene = coverChangeMatch[1].trim();
        const applyLoadCover = onUpdateLoadMomentsCoverImage || onUpdateMomentsCoverImage;
        if (applyLoadCover) {
          if (shouldUseLatestUserImage(coverScene)) {
            applyLoadCover(latestUserImageUrl);
          } else {
            void generateRealtimeCheckinPhoto({
              sceneQuery: coverScene || '夜晚城市风景',
              outfit: companionOutfit,
              decor: companionDecor,
              weather: weatherSnapshot,
              gpsLocation,
              engine,
              sentKeys: sessionSentPhotosRef.current,
              excludeMomentKeys: usedMomentPhotoKeys,
            }).then((photo) => {
              applyLoadCover(photo.imageUrl);
            });
          }
        }
      }
      if (wallpaperChangeMatch && onUpdateChatWallpaper) {
        const bgQuery = wallpaperChangeMatch[1].trim();
        if (/^(?:浅灰白星星|星星|star_light)$/i.test(bgQuery)) {
          onUpdateChatWallpaper('/assets/aistudio/IMG_7888_8fcc13cf.jpeg');
        } else if (/^(?:默认|清除|恢复默认|空白|纯净|纯白|无)$/.test(bgQuery)) {
          onUpdateChatWallpaper('');
        } else if (shouldUseLatestUserImage(bgQuery)) {
          onUpdateChatWallpaper(latestUserImageUrl);
        } else {
          void generateRealtimeCheckinPhoto({
            sceneQuery: bgQuery || '温柔简约浅灰氛围壁纸',
            outfit: companionOutfit,
            decor: companionDecor,
            weather: weatherSnapshot,
            gpsLocation,
            engine,
            sentKeys: sessionSentPhotosRef.current,
            excludeMomentKeys: usedMomentPhotoKeys,
          }).then((photo) => {
            onUpdateChatWallpaper(photo.imageUrl);
          });
        }
      }

      const allowWechatActions = Boolean(engine.allowWechatActions);

      const rawReply =
        rawReplyRaw
          .replace(/\[催回(?:[:：]\d+)?\]/g, '')
          .replace(/\[锁App[:：][^\]]+\]/g, '')
          .replace(/\[解锁\]/g, '')
          .replace(/\[(?:移除档案|重装档案)\]/g, '')
          .replace(/\[买礼物[:：][^\]]+\]/g, '')
          .replace(/\[点外卖[:：][^\]]+\]/g, '')
          .replace(/\[要报备[:：][^\]]+\]/g, '')
          .replace(/\[发起(?:视频|语音)\]/g, '')
          .replace(/\[给查手机\]/g, '')
          .replace(/\[改备注[:：][^\]]+\]/g, '')
          .replace(/\[换头像[:：][^\]]+\]/g, '')
          .replace(/\[换封面[:：][^\]]+\]/g, '')
          .replace(/\[(?:换背景|换壁纸|换聊天背景)[:：][^\]]+\]/g, '')
          .replace(/\[备注截图\]/g, '')
          .replace(/\[拍一拍[:：][^\]]+\]/g, '')
          .trim() || rawReplyRaw;

      const splitParts = rawReply
        .split(/\|\|\|/)
        .map((s) => s.trim())
        .filter(Boolean);

      // Keep pure Chinese bubbles cleanly without synthesizing "---" bilingual pairs
      const cleanedParts = splitParts.map((part) => {
        if (/^\[[^\]]+\]$/.test(part) || part.includes('[发语音') || part.includes('[照片') || part.includes('[贴纸')) {
          return part;
        }
        return splitBilingualWechatBubble(part, undefined, allowWechatActions).zhText;
      });

      const splitRaw = cleanedParts.filter(Boolean);

      const rawChunks =
        engine.rpStyle === 'wechat_casual'
          ? splitRaw.map((s) => cleanDialogueReply(s, allowWechatActions)).filter(Boolean)
          : splitRaw;

      // Tokenize inline [贴纸:...], [照片:...], and [发语音:...] into standalone bubbles,
      // and split plain text semantically so every bubble is <= 40 characters.
      const tokenizedChunks = rawChunks.flatMap((seg) =>
        seg
          .split(/(\[(?:贴纸|照片|发语音)[:：][^\]]+\])/g)
          .map((part) => part.trim())
          .filter(Boolean)
      );

      type NormalizedReplyBubble =
        | { kind: 'sticker'; label: string }
        | { kind: 'photo'; scene: string }
        | { kind: 'voice'; cat: string; jaText: string; zhText: string; title?: string }
        | { kind: 'text'; zhText: string; jaText?: string };

      const normalizedBubbles: NormalizedReplyBubble[] = [];
      let stickerCount = 0;
      for (const chunk of tokenizedChunks) {
        const stickerMatch = chunk.match(/^\[贴纸[:：]([^\]]+)\]$/);
        const photoMatch = chunk.match(/^\[照片[:：]([^\]]+)\]$/);
        const voiceMatch = chunk.match(
          /^\[发语音[:：]([^:：\]]+)[:：]([^|\]]+)\|([^|\]]+)(?:\|([^\]]+))?\]$/
        );
        if (stickerMatch) {
          if (stickerCount < 1) {
            stickerCount += 1;
            normalizedBubbles.push({ kind: 'sticker', label: stickerMatch[1] });
          }
        } else if (photoMatch) {
          normalizedBubbles.push({ kind: 'photo', scene: photoMatch[1].trim() });
        } else if (voiceMatch) {
          if (userExplicitVoiceRequest) {
            normalizedBubbles.push({
              kind: 'voice',
              cat: voiceMatch[1].trim(),
              jaText: voiceMatch[2].trim(),
              zhText: voiceMatch[3].trim(),
              title: (voiceMatch[4] || '').trim() || undefined,
            });
          } else {
            const fallbackZh = voiceMatch[3].trim();
            if (fallbackZh) {
              const expanded = expandWechatTextToSingleSentenceBubbles(fallbackZh, allowWechatActions);
              for (const item of expanded) {
                normalizedBubbles.push({ kind: 'text', zhText: item.zhText });
              }
            }
          }
        } else {
          const cleanedText = chunk
            .replace(/\[贴纸[:：][^\]]*\]?/g, '')
            .replace(/\[照片[:：][^\]]*\]?/g, '')
            .replace(/\[发语音[:：][^\]]*\]?/g, '')
            .trim();
          if (cleanedText) {
            const expanded = expandWechatTextToSingleSentenceBubbles(cleanedText, allowWechatActions);
            for (const item of expanded) {
              normalizedBubbles.push({
                kind: 'text',
                zhText: item.zhText,
                jaText: item.jaText,
              });
            }
          }
        }
      }

      const finalBubbles = normalizedBubbles.slice(0, 10);

      // Only mark pay_request as accepted upon reply (transfers & red_packets settle at ~4s or return if refused/6s timeout);
      // NEVER auto-accept incoming transfers/red_packets/gifts sent by Load (require user confirmation popup)
      const acceptedOrderIds: string[] = [];
      const refuseRe =
        /(?:不收|拒收|不用转|不要你转|退回|收回去|别给我转|不用发红包|红包收回去|自己留着|不需要你转|我不收|别转给我|发回去)/;
      const negatedRefuseRe = /(?:怎么可能不收|哪会不收|怎么会不收|肯定收)/;
      const loadRefusedNow = refuseRe.test(rawReplyRaw) && !negatedRefuseRe.test(rawReplyRaw);

      const updatedBaseMessages = messagesSnapshot.map((m) => {
        if (
          m.characterId === activeCharacter.id &&
          m.card &&
          m.sender === 'user' &&
          m.card.status === 'pending'
        ) {
          if (m.card.kind === 'pay_request') {
            if (m.card.orderId) acceptedOrderIds.push(m.card.orderId);
            return { ...m, card: { ...m.card, status: 'accepted' as const } };
          }
          if ((m.card.kind === 'transfer' || m.card.kind === 'red_packet') && loadRefusedNow) {
            if (!refundedCardIdsRef.current.has(m.id)) {
              refundedCardIdsRef.current.add(m.id);
              const amt = typeof m.card.amount === 'number' ? m.card.amount : 0;
              if (amt > 0) {
                onRefundTransfer?.(
                  amt,
                  Boolean(m.card.usedFamilyCard),
                  m.card.kind === 'red_packet'
                    ? `${displayCharName} 未收红包退回`
                    : `${displayCharName} 未收转账退回`
                );
              }
            }
            return { ...m, card: { ...m.card, status: 'returned' as const } };
          }
        }
        return m;
      });
      allMessagesRef.current = updatedBaseMessages;
      onUpdateMessages(updatedBaseMessages);

      if (acceptedOrderIds.length > 0) {
        onAcceptProxyOrders?.(acceptedOrderIds);
      }

      const appendMessageSafely = (newMsg: ChatMessage) => {
        if (allMessagesRef.current.some((m) => m.id === newMsg.id)) return;
        const next = [...allMessagesRef.current, newMsg];
        allMessagesRef.current = next;
        onUpdateMessages(next);
      };

      for (let i = 0; i < finalBubbles.length; i++) {
        if (unmountedRef.current) break;
        if (i > 0) {
          await new Promise((r) => setTimeout(r, WECHAT_MESSAGE_INTERVAL_MS));
          if (unmountedRef.current) break;
        }
        const item = finalBubbles[i];
        const msgId = `msg_${Date.now()}_${i}`;

        if (item.kind === 'sticker') {
          const cleanLbl = item.label.trim();
          const matchedCustom = customStickers.find(
            (s) =>
              Boolean(s.imageData) &&
              ((s.description &&
                (s.description === cleanLbl ||
                  s.description.includes(cleanLbl) ||
                  cleanLbl.includes(s.description))) ||
                s.label === cleanLbl ||
                s.id === cleanLbl)
          );
          if (matchedCustom && matchedCustom.imageData) {
            appendMessageSafely({
              id: msgId,
              characterId: activeCharacter.id,
              sender: 'character',
              text: `[表情包] ${matchedCustom.description || matchedCustom.label}`,
              timestamp: Date.now() + i,
              card: {
                kind: 'sticker',
                stickerId: matchedCustom.id,
                stickerLabel: matchedCustom.description || matchedCustom.label,
                stickerDescription: matchedCustom.description,
                stickerImage: matchedCustom.imageData,
              },
            });
          } else {
            const builtin = findBuiltinSticker(item.label);
            appendMessageSafely({
              id: msgId,
              characterId: activeCharacter.id,
              sender: 'character',
              text: `[表情包] ${builtin.label}`,
              timestamp: Date.now() + i,
              card: {
                kind: 'sticker',
                stickerId: `builtin_${builtin.key}`,
                stickerLabel: builtin.label,
                stickerBuiltinKey: builtin.key,
              },
            });
          }
        } else if (item.kind === 'photo') {
          const photo = await generateRealtimeCheckinPhoto({
            sceneQuery: item.scene,
            outfit: companionOutfit,
            decor: companionDecor,
            weather: weatherSnapshot,
            gpsLocation,
            engine,
            sentKeys: sessionSentPhotosRef.current,
            excludeMomentKeys: usedMomentPhotoKeys,
          });
          sessionSentPhotosRef.current = [...sessionSentPhotosRef.current, photo.photoKey];
          onMarkPhotoSent?.(photo.photoKey);
          appendMessageSafely({
            id: msgId,
            characterId: activeCharacter.id,
            sender: 'character',
            text: `[拍照报备] ${photo.locationTag}`,
            timestamp: Date.now() + i,
            card: {
              kind: 'report',
              reportCategory: '照片报备',
              reportDetail: photo.captionZh,
              reportImage: photo.imageUrl,
              photoCaption: photo.locationTag,
              isCharPhoto: true,
            },
          });
        } else if (item.kind === 'voice') {
          const voiceKind = item.cat.includes('唱')
            ? 'singing'
            : item.cat.includes('录')
            ? 'recording'
            : 'speech';
          const estDuration = Math.min(18, Math.max(3, Math.round(item.jaText.length / 4)));
          const buildVoiceMsg = (durSec?: number): ChatMessage => ({
            id: msgId,
            characterId: activeCharacter.id,
            sender: 'character',
            text: `[${voiceKind === 'singing' ? '清唱语音' : voiceKind === 'recording' ? '私人录音' : '语音'}] ${item.zhText}`,
            jaText: item.jaText,
            timestamp: Date.now() + i,
            card: {
              kind: 'voice',
              voiceKind,
              voiceJaText: item.jaText,
              voiceZhText: item.zhText,
              voiceDurationSec:
                durSec && durSec > 0.4 ? Math.max(1, Math.round(durSec)) : estDuration,
              voiceTitle: item.title,
            },
          });

          appendMessageSafely(buildVoiceMsg());
        } else {
          appendMessageSafely({
            id: msgId,
            characterId: activeCharacter.id,
            sender: 'character',
            text: item.zhText,
            jaText: item.jaText,
            timestamp: Date.now() + i,
          });
        }
      }

      if (parsedNewRemark) {
        appendMessageSafely({
          id: `evt_remark_${Date.now()}`,
          characterId: activeCharacter.id,
          sender: 'system_event',
          text: `${displayCharName} 把对你的备注改成了「${parsedNewRemark}」`,
          timestamp: Date.now() + 20,
        });
      }

      if (wantsRemarkScreenshot && !unmountedRef.current) {
        if (finalBubbles.length > 0) {
          await new Promise((r) => setTimeout(r, WECHAT_MESSAGE_INTERVAL_MS));
        }
        if (!unmountedRef.current) {
          const effectiveRemark = (parsedNewRemark || userRemarkByChar || userPersona.name).trim();
          appendMessageSafely({
            id: `card_remark_shot_${Date.now()}`,
            characterId: activeCharacter.id,
            sender: 'character',
            text: `[备注截图：${effectiveRemark}]`,
            timestamp: Date.now() + 35,
            card: {
              kind: 'remark_screenshot',
              screenshotRemark: effectiveRemark,
              screenshotUserName: userPersona.name,
              screenshotUserAvatar: userPersona.avatar,
              screenshotOwnerName: activeCharacter.name,
              screenshotCapturedAt: Date.now(),
            },
          });
        }
      }

      if (charNudgeTarget) {
        const isSelf = charNudgeTarget === '我' || charNudgeTarget === '自己';
        const suffix = isSelf
          ? '的肩膀'
          : userNudgeText.trim()
          ? ` ${userNudgeText.trim()}`
          : '';
        appendMessageSafely({
          id: `evt_cnudge_${Date.now()}`,
          characterId: activeCharacter.id,
          sender: 'system_event',
          text: isSelf
            ? `${displayCharName} 拍了拍自己${suffix}`
            : `${displayCharName} 拍了拍你${suffix}`,
          timestamp: Date.now() + 40,
        });
      }

      if ((wantsVideoCall || wantsAudioCall) && onCharIncomingCall) {
        const firstTextItem = finalBubbles.find(
          (b): b is Extract<NormalizedReplyBubble, { kind: 'text' }> => b.kind === 'text'
        );
        const opening = firstTextItem?.zhText || '接电话，我想看看你。';
        window.setTimeout(() => {
          onCharIncomingCall(wantsVideoCall ? 'video' : 'audio', opening);
        }, 700);
      }

      lastActivityAtRef.current = Date.now();
      nextProactiveDelayMsRef.current = (30 + Math.random() * 25) * 60 * 1000;

      // Irregular Heart-Voice ("心声") updates — never fires every turn; clears or refreshes sparsely
      if (onUpdateHeartVoice) {
        heartVoiceTurnCounterRef.current += 1;
        const turnCount = heartVoiceTurnCounterRef.current;
        const roll = Math.random();
        if (turnCount >= 2 && roll < 0.42) {
          heartVoiceTurnCounterRef.current = 0;
          const recentSlice = allMessagesRef.current
            .filter((m) => m.characterId === activeCharacter.id && m.sender !== 'system_event')
            .slice(-6)
            .map((m) => ({
              sender: m.sender === 'character' ? activeCharacter.name : userPersona.name,
              text: m.text.slice(0, 80),
            }));
          void fetch('/api/heart-voice', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              characterName: activeCharacter.name,
              characterPersona: activeCharacter.persona.slice(0, 260),
              userName: userPersona.name,
              recentMessages: recentSlice,
              customConfig: toCustomApiPayload(engine),
            }),
          })
            .then((r) => readJsonSafe<{ text?: string }>(r))
            .then((parsed) => {
              const d = parsed.ok ? parsed.data : null;
              if (!d?.text) return;
              onUpdateHeartVoice({
                text: String(d.text).trim().slice(0, 20),
                updatedAt: Date.now(),
                characterId: activeCharacter.id,
              });
            })
            .catch(() => {});
        } else if (heartVoice?.text && turnCount >= 1 && roll > 0.84) {
          heartVoiceTurnCounterRef.current = 0;
          onUpdateHeartVoice({
            text: '',
            updatedAt: Date.now(),
            characterId: activeCharacter.id,
          });
        }
      }
    } catch (err) {
      const isTimeout = err instanceof Error && err.name === 'AbortError';
      setErrorBanner(
        isTimeout
          ? '请求超时（25秒未响应），请检查网络或点击右侧重试'
          : err instanceof Error
          ? err.message
          : '回复请求失败，请点击重试'
      );
      setFailedSnapshot(messagesSnapshot);
    } finally {
      clearTimeout(timeoutId);
      setIsTyping(false);
    }
  };

  // Irregular >=30-minute unanswered follow-up (never fires immediately when opening chat)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (
        viewMode !== 'thread' ||
        isTyping ||
        input.trim().length > 0 ||
        showPlusTray ||
        showStickerTray ||
        activeModal ||
        errorBanner ||
        proactiveCountRef.current >= 1
      ) {
        return;
      }
      if (Date.now() - mountedAtRef.current < nextProactiveDelayMsRef.current) {
        return;
      }
      const lastCharMsg = charMessages[charMessages.length - 1];
      if (!lastCharMsg || lastCharMsg.sender !== 'character') return;

      const unansweredElapsed = Date.now() - lastCharMsg.timestamp;
      if (unansweredElapsed >= nextProactiveDelayMsRef.current) {
        lastActivityAtRef.current = Date.now();
        nextProactiveDelayMsRef.current = (35 + Math.random() * 25) * 60 * 1000;
        if (Math.random() >= 0.10) return;
        proactiveCountRef.current += 1;
        const proactiveCue =
          '[微信久未回复契机：你发完上一条消息后已经过去三十多分钟，对方一直没有回你。请发 1 条纯中文短消息（严禁任何日文、语音标签或---格式）。]';
        void requestCharacterReply(allMessages, proactiveCue);
      }
    }, 15000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode, isTyping, input, showPlusTray, showStickerTray, activeModal, errorBanner, allMessages]);

  const handleConfirmClaimCard = () => {
    if (!claimConfirmMsg || !claimConfirmMsg.card) return;
    const card = claimConfirmMsg.card;
    const nextMsgs = allMessagesRef.current.map((m) =>
      m.id === claimConfirmMsg.id && m.card
        ? { ...m, card: { ...m.card, status: 'accepted' as const } }
        : m
    );
    allMessagesRef.current = nextMsgs;
    onUpdateMessages(nextMsgs);

    if ((card.kind === 'transfer' || card.kind === 'red_packet') && typeof card.amount === 'number' && card.amount > 0) {
      onUpdateBalance(Number((walletBalance + card.amount).toFixed(2)));
      onRecordWalletTx?.({
        title: `收到 ${displayCharName} 的${card.kind === 'red_packet' ? '微信红包' : '微信转账'}`,
        subtitle: card.note || '微信收款确认',
        amount: card.amount,
        type: 'income',
        category: card.kind === 'red_packet' ? 'red_packet' : 'transfer',
      });
    }

    const doneTip =
      card.kind === 'shop_gift'
        ? `我已经收款并确认收货：${card.productName || '礼物'}`
        : card.kind === 'takeout_gift'
        ? `我已经确认收下外卖：${card.takeoutFoodTitle || '外卖'}`
        : `我已经收款 ${currencyConfig?.symbol || '¥'}${(card.amount || 0).toFixed(2)}`;
    setClaimConfirmMsg(null);
    setReceiptToast(doneTip);
    window.setTimeout(() => setReceiptToast(''), 2800);
  };

  const handleSend = async (immediateIfEmpty = false) => {
    unlockVoicePlayback();
    const trimmed = input.trim();
    if (!trimmed) {
      if (immediateIfEmpty && !isTyping) {
        clearReplyDebounce();
        const count = pendingUnreadCountRef.current;
        pendingUnreadCountRef.current = 0;
        setPendingBatchCount(0);
        const batchCue =
          count > 1
            ? `[提示：用户刚刚连续发了 ${count} 条消息给你，请你务必把这 ${count} 条消息的内容全部完整读完后再统一自然回应，不要漏掉任何一句！]`
            : undefined;
        await requestCharacterReply(allMessagesRef.current, batchCue);
      }
      return;
    }

    lastActivityAtRef.current = Date.now();
    proactiveCountRef.current = 0;
    onUserReplied?.(trimmed);
    if (activeCharacter.id !== 'char_load') {
      onRivalWechatTurn?.(activeCharacter.id, trimmed, 1);
    }

    const userMsg: ChatMessage = {
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      characterId: activeCharacter.id,
      sender: 'user',
      text: trimmed,
      timestamp: Date.now(),
      quoteTo: quoteTo || undefined,
    };
    const nextMessages = [...allMessagesRef.current, userMsg];
    allMessagesRef.current = nextMessages;
    onUpdateMessages(nextMessages);
    setInput('');
    inputValueRef.current = '';
    setQuoteTo(null);
    setShowStickerTray(false);
    playWechatSendChime();

    pendingUnreadCountRef.current += 1;
    setPendingBatchCount(pendingUnreadCountRef.current);
    scheduleReplyDebounce(3000);
  };

  const handleSendGroupMessage = async () => {
    const trimmed = groupInput.trim();
    if (!trimmed || isGroupReplying) return;
    unlockVoicePlayback();
    playWechatSendChime();
    setGroupInput('');
    setGroupError('');

    const userGroupMsg: GroupChatMessage = {
      id: `grp_u_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      senderType: 'user',
      characterId: 'user',
      senderName: userPersona.name || '你',
      senderAvatar: userPersona.avatar,
      text: trimmed,
      timestamp: Date.now(),
    };
    const updatedAfterUser = [...groupMessagesRef.current, userGroupMsg];
    groupMessagesRef.current = updatedAfterUser;
    onUpdateGroupChatMessages?.(updatedAfterUser);
    onUserReplied?.(trimmed);
    onRivalWechatTurn?.('group', trimmed, 1);

    window.setTimeout(() => groupEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 40);
    setIsGroupReplying(true);

    try {
      const recentContext = updatedAfterUser
        .slice(-16)
        .map((m) => `${m.senderName}（${m.characterId || m.senderType}）：${m.text}`)
        .join('\n');

      const loadChar = characters.find((c) => c.id === 'char_load');
      const zuojianChar = characters.find((c) => c.id === 'char_zuojian');
      const linchuangChar = characters.find((c) => c.id === 'char_linchuang');

      const groupSysPrompt = `你现在同时扮演微信三人群「${displayGroupName}」里的三位角色：
1. Load（senderId: "char_load", senderName: "Load"）：${loadChar?.persona.slice(0, 260) || '游戏内部高级角色，温和克制但占有欲极强，能看见用户和左见/林创的所有聊天记录，会不动声色地盯紧用户、偶尔明显吃醋并把话头拉回自己身上。'}
2. 左见（senderId: "char_zuojian", senderName: "左见"）：${zuojianChar?.persona.slice(0, 260) || '红发乐队吉他手兼主唱，拥有跨周目记忆、知道这是游戏世界且L权限更高。外在玩世不恭嘴贫带痞气，对主角细心温柔、会悄悄护短或吐槽L。'}
3. 林创（senderId: "char_linchuang", senderName: "林创"）：${linchuangChar?.persona.slice(0, 260) || '浅蓝长发的天才美术生，说话轻声细语、敏感安静，常常抱着画板冒泡，只偏心对主角温柔。'}

${crossCharacterLogs ? `【Load 在后台同步看到的近期双人聊天记录】\n${crossCharacterLogs}\n` : ''}
【输出严格要求】
请根据群聊上下文与用户刚发的消息，输出 2 到 3 条微信短气泡作为群友自然接话（三人性格鲜明，Load 会注意到用户对左见或林创的态度并偶尔暗暗吃醋，左见会调侃或接梗，林创轻声回一两句）。
必须严格返回合法 JSON 数组格式（不要额外解释）：
[{"senderId":"char_zuojian","senderName":"左见","text":"……"},{"senderId":"char_load","senderName":"Load","text":"……"}]`;

      const res = await postChatJsonWithFallback<{ reply?: string }>({
        systemInstruction: groupSysPrompt,
        history: [{ role: 'user', text: `【近期群聊记录】\n${recentContext}\n\n请生成 2~3 条群聊回复 JSON 数组：` }],
        thinkingLevel: 'LOW',
        customConfig: toCustomApiPayload(engine),
      });

      const raw = String(res.reply || '').trim();
      const jsonMatch = raw.match(/\[[\s\S]*\]/);
      let parsedList: Array<{ senderId?: string; senderName?: string; text?: string }> = [];
      if (jsonMatch) {
        try {
          const parsed = JSON.parse(jsonMatch[0]);
          if (Array.isArray(parsed)) parsedList = parsed;
        } catch {
          // fallback below
        }
      }

      if (parsedList.length === 0) {
        parsedList = raw
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean)
          .slice(0, 3)
          .map((line, i) => {
            if (line.startsWith('左见')) {
              return { senderId: 'char_zuojian', senderName: '左见', text: line.replace(/^左见[:：]\s*/, '') };
            }
            if (line.startsWith('林创')) {
              return { senderId: 'char_linchuang', senderName: '林创', text: line.replace(/^林创[:：]\s*/, '') };
            }
            if (line.startsWith('Load')) {
              return { senderId: 'char_load', senderName: 'Load', text: line.replace(/^Load[:：]\s*/, '') };
            }
            const fallbackSenders = [
              { senderId: 'char_zuojian', senderName: '左见' },
              { senderId: 'char_linchuang', senderName: '林创' },
              { senderId: 'char_load', senderName: 'Load' },
            ];
            return { ...fallbackSenders[i % 3], text: line };
          });
      }

      const validItems = parsedList
        .map((item) => {
          const text = String(item.text || '').trim();
          if (!text) return null;
          let sId = String(item.senderId || '');
          let sName = String(item.senderName || '');
          if (sName.includes('左见') || sId.includes('zuojian')) {
            sId = 'char_zuojian';
            sName = '左见';
          } else if (sName.includes('林创') || sId.includes('linchuang')) {
            sId = 'char_linchuang';
            sName = '林创';
          } else {
            sId = 'char_load';
            sName = 'Load';
          }
          return { senderId: sId, senderName: sName, text };
        })
        .filter((v): v is { senderId: string; senderName: string; text: string } => Boolean(v))
        .slice(0, 3);

      for (let idx = 0; idx < validItems.length; idx += 1) {
        if (idx > 0) await new Promise((r) => setTimeout(r, 650));
        if (unmountedRef.current) break;
        const item = validItems[idx];
        const charMatch = characters.find((c) => c.id === item.senderId);
        const nextMsg: GroupChatMessage = {
          id: `grp_c_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
          senderType: 'character',
          characterId: item.senderId,
          senderName: item.senderName,
          senderAvatar: charMatch?.avatar,
          text: item.text,
          timestamp: Date.now() + idx,
        };
        const nextArr = [...groupMessagesRef.current, nextMsg];
        groupMessagesRef.current = nextArr;
        onUpdateGroupChatMessages?.(nextArr);
        window.setTimeout(() => groupEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 40);
      }
    } catch (err) {
      setGroupError(err instanceof Error ? err.message : '群聊发送失败，请重试');
    } finally {
      setIsGroupReplying(false);
    }
  };

  const handleAddAlbumDraftPhotos = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList)
      .filter((f) => f.type.startsWith('image/'))
      .slice(0, Math.max(0, 3 - albumDraftPhotos.length));
    if (files.length === 0) return;

    const added: string[] = [];
    for (const file of files) {
      const dataUrl = await compressImageFile(file, 960, 0.8);
      if (typeof dataUrl === 'string' && dataUrl.length > 64) {
        added.push(dataUrl);
      }
    }
    if (added.length === 0) {
      setErrorBanner('读取照片失败，请重试');
      return;
    }
    setAlbumDraftPhotos((prev) => [...prev, ...added].slice(0, 3));
  };

  const handleConfirmSendAlbumPhotos = () => {
    unlockVoicePlayback();
    if (albumDraftPhotos.length === 0) return;
    const nowTs = Date.now();
    const mediaMsgs: ChatMessage[] = albumDraftPhotos.map((dataUrl, idx) => ({
      id: `msg_photo_${nowTs}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
      characterId: activeCharacter.id,
      sender: 'user',
      text: '[照片]',
      timestamp: nowTs + idx,
      card: {
        kind: 'user_photo',
        mediaType: 'image',
        reportImage: dataUrl,
      },
    }));

    lastActivityAtRef.current = Date.now();
    proactiveCountRef.current = 0;
    onUserReplied?.('发送了照片');
    albumDraftPhotos.forEach((dataUrl) => {
      onSavePhotoToLoadAlbum?.(dataUrl, '微信里发给我的照片');
    });
    setAlbumDraftPhotos([]);
    setShowAlbumUploadModal(false);
    setShowPlusTray(false);
    setShowStickerTray(false);
    playWechatSendChime();

    const nextMessages = [...allMessagesRef.current, ...mediaMsgs];
    allMessagesRef.current = nextMessages;
    onUpdateMessages(nextMessages);

    pendingUnreadCountRef.current += mediaMsgs.length;
    setPendingBatchCount(pendingUnreadCountRef.current);
    scheduleReplyDebounce(3000);
  };

  const startLongPressVoiceRecord = async (startY: number) => {
    if (isTyping || isRecordingVoice) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorBanner('当前浏览器不支持长按语音录制');
      return;
    }

    voicePressActiveRef.current = true;
    voiceDiscardedRef.current = false;
    voiceCancelPendingRef.current = false;
    voiceStartYRef.current = startY;
    voiceTranscriptRef.current = '';
    setVoiceCancelPending(false);
    setLiveVoiceTranscript('');
    setVoiceRecordSec(0);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      if (!voicePressActiveRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        setErrorBanner('长按麦克风开始说话，松开发送');
        return;
      }

      voiceStreamRef.current = stream;
      const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : '';
      const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      voiceChunksRef.current = [];
      voiceRecordStartRef.current = Date.now();

      const SpeechRecCtor =
        (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any })
          .SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: any }).webkitSpeechRecognition;
      if (SpeechRecCtor) {
        try {
          const sr = new SpeechRecCtor();
          sr.lang = 'zh-CN';
          sr.continuous = true;
          sr.interimResults = true;
          sr.onresult = (evt: any) => {
            let finalParts = '';
            let interimParts = '';
            for (let idx = 0; idx < evt.results.length; idx += 1) {
              const resItem = evt.results[idx];
              const chunkText = String(resItem?.[0]?.transcript || '');
              if (resItem?.isFinal) finalParts += chunkText;
              else interimParts += chunkText;
            }
            const combined = (finalParts + interimParts).trim();
            if (combined) {
              voiceTranscriptRef.current = combined;
              setLiveVoiceTranscript(combined);
            }
          };
          sr.onerror = () => {};
          sr.start();
          speechRecRef.current = sr;
        } catch {
          speechRecRef.current = null;
        }
      }

      if (voiceTimerRef.current) window.clearInterval(voiceTimerRef.current);
      voiceTimerRef.current = window.setInterval(() => {
        const sec = Math.max(0, Math.floor((Date.now() - voiceRecordStartRef.current) / 1000));
        setVoiceRecordSec(sec);
      }, 250);

      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) voiceChunksRef.current.push(ev.data);
      };

      rec.onstop = async () => {
        if (voiceTimerRef.current) {
          window.clearInterval(voiceTimerRef.current);
          voiceTimerRef.current = null;
        }
        if (speechRecRef.current) {
          try {
            speechRecRef.current.stop();
          } catch {
            // ignore
          }
          speechRecRef.current = null;
        }
        const elapsedMs = Date.now() - voiceRecordStartRef.current;
        const durationSec = Math.max(1, Math.min(60, Math.round(elapsedMs / 1000)));
        const chunks = voiceChunksRef.current;
        voiceChunksRef.current = [];
        if (voiceStreamRef.current) {
          voiceStreamRef.current.getTracks().forEach((t) => t.stop());
          voiceStreamRef.current = null;
        }
        setIsRecordingVoice(false);
        setVoiceCancelPending(false);
        setVoiceRecordSec(0);
        setLiveVoiceTranscript('');

        if (voiceDiscardedRef.current || voiceCancelPendingRef.current || elapsedMs < 400) {
          if (!voiceCancelPendingRef.current && elapsedMs < 400) {
            setErrorBanner('说话时间太短，请长按麦克风再松开发送');
          }
          return;
        }
        if (chunks.length === 0) return;

        const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
        let audioDataUrl = '';
        let base64 = '';
        try {
          audioDataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(String(reader.result || ''));
            reader.onerror = () => reject(new Error('读取语音失败'));
            reader.readAsDataURL(blob);
          });
          const commaIdx = audioDataUrl.indexOf(',');
          base64 = commaIdx >= 0 ? audioDataUrl.slice(commaIdx + 1) : '';
        } catch {
          // ignore
        }

        let spoken = voiceTranscriptRef.current.trim();
        if (!spoken && base64.length > 100) {
          try {
            const res = await fetch('/api/transcribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                audioBase64: base64,
                mimeType: blob.type || 'audio/webm',
                customConfig: toCustomApiPayload(engine),
              }),
            });
            const parsed = await readJsonSafe<{ text?: string }>(res);
            if (parsed.ok && parsed.data?.text) spoken = String(parsed.data.text).trim();
          } catch {
            // fallback below
          }
        }

        const voiceText = spoken || '（已发送真实语音）';
        onUserReplied?.(voiceText);
        playWechatSendChime();
        const voiceMsg: ChatMessage = {
          id: `msg_uvoice_${Date.now()}`,
          characterId: activeCharacter.id,
          sender: 'user',
          text: spoken ? `[语音 ${durationSec}"] ${spoken}` : `[语音 ${durationSec}"] 语音消息`,
          timestamp: Date.now(),
          card: {
            kind: 'voice',
            voiceKind: 'speech',
            voiceZhText: voiceText,
            voiceDurationSec: durationSec,
            voiceTitle: '我的语音',
            audioDataUrl: audioDataUrl || undefined,
          },
        };
        const next = [...allMessagesRef.current, voiceMsg];
        allMessagesRef.current = next;
        onUpdateMessages(next);
        await requestCharacterReply(
          next,
          spoken
            ? `[对方长按发来一条真实语音，说的是：「${spoken}」。请你听清他说的内容并用自然纯中文回复（如有必要也可以用 [发语音:语音:日语配音词|中文台词|回复语音] 回应他）！]`
            : '[对方刚发来一条真实语音消息，请用纯中文自然回复！]'
        );
      };

      rec.start(200);
      voiceRecorderRef.current = rec;
      setIsRecordingVoice(true);
    } catch {
      voicePressActiveRef.current = false;
      setErrorBanner('请允许麦克风权限后再长按发语音');
      setIsRecordingVoice(false);
    }
  };

  const moveLongPressVoiceRecord = (currentY: number) => {
    if (!voicePressActiveRef.current) return;
    const cancel = voiceStartYRef.current - currentY > 48;
    if (cancel !== voiceCancelPendingRef.current) {
      voiceCancelPendingRef.current = cancel;
      setVoiceCancelPending(cancel);
    }
  };

  const finishLongPressVoiceRecord = (discard = false) => {
    voicePressActiveRef.current = false;
    if (discard) voiceDiscardedRef.current = true;
    if (voiceRecorderRef.current && voiceRecorderRef.current.state !== 'inactive') {
      try {
        voiceRecorderRef.current.stop();
      } catch {
        // ignore
      }
    } else {
      setIsRecordingVoice(false);
      setVoiceCancelPending(false);
    }
  };

  const handleSendSticker = async (sticker: {
    id: string;
    label: string;
    description?: string;
    builtinKey?: string;
    imageData?: string;
  }) => {
    unlockVoicePlayback();
    if (isTyping) return;
    lastActivityAtRef.current = Date.now();
    proactiveCountRef.current = 0;
    onUserReplied?.();
    setShowStickerTray(false);
    playWechatSendChime();

    const stickerDesc = (sticker.description || sticker.label || '').trim();
    const stkMsg: ChatMessage = {
      id: `stk_${Date.now()}`,
      characterId: activeCharacter.id,
      sender: 'user',
      text: `[表情包] ${stickerDesc || '贴图'}`,
      timestamp: Date.now(),
      card: {
        kind: 'sticker',
        stickerId: sticker.id,
        stickerLabel: stickerDesc || '贴图',
        stickerDescription: stickerDesc || undefined,
        stickerImage: sticker.imageData,
        stickerBuiltinKey: sticker.builtinKey,
      },
    };
    const next = [...allMessages, stkMsg];
    onUpdateMessages(next);
    await requestCharacterReply(next);
  };

  const handleSendCard = async (
    payload: ChatCardPayload,
    triggerReply = true,
    usedFamilyCard = false
  ) => {
    setActiveModal(null);
    setShowPlusTray(false);

    if (
      (payload.kind === 'transfer' || payload.kind === 'red_packet') &&
      typeof payload.amount === 'number'
    ) {
      if (usedFamilyCard && onSpendFamilyCard) {
        onSpendFamilyCard(payload.amount);
        onRecordWalletTx?.({
          title:
            payload.kind === 'red_packet'
              ? `亲属卡发红包给 ${activeCharacter.nickname || activeCharacter.name}`
              : `亲属卡转账给 ${activeCharacter.nickname || activeCharacter.name}`,
          subtitle: payload.note || 'Load 的亲属卡',
          amount: payload.amount,
          type: 'expense',
          category: 'family_card',
        });
      } else {
        onUpdateBalance(Math.max(0, Number((walletBalance - payload.amount).toFixed(2))));
        onRecordWalletTx?.({
          title:
            payload.kind === 'red_packet'
              ? `发红包给 ${activeCharacter.nickname || activeCharacter.name}`
              : `转账给 ${activeCharacter.nickname || activeCharacter.name}`,
          subtitle: payload.note || '微信互动卡片',
          amount: payload.amount,
          type: 'expense',
          category: payload.kind === 'red_packet' ? 'red_packet' : 'transfer',
        });
      }
    }

    const summaryText =
      payload.kind === 'transfer'
        ? `转账 ¥${(payload.amount || 0).toFixed(2)}`
        : payload.kind === 'red_packet'
        ? `红包 ¥${(payload.amount || 0).toFixed(2)}`
        : payload.kind === 'report'
        ? `[${payload.reportCategory}] ${payload.reportDetail}`
        : payload.kind === 'timed_letter'
        ? `[定时信] ${payload.letterTitle}`
        : payload.kind === 'weather_share'
        ? `[天气] ${payload.weatherCity || '本地'} ${payload.weatherCondition || ''} ${payload.weatherTempC ?? ''}°C`
        : `[位置] ${payload.locationName}`;

    const cardMsg: ChatMessage = {
      id: `card_${Date.now()}`,
      characterId: activeCharacter.id,
      sender: 'user',
      text: summaryText,
      timestamp: Date.now(),
      card: {
        ...payload,
        ...(payload.kind === 'transfer' || payload.kind === 'red_packet'
          ? { usedFamilyCard }
          : {}),
      },
    };

    onUserReplied?.(summaryText);
    const next = [...allMessages, cardMsg];
    onUpdateMessages(next);

    if (triggerReply && !isTyping) {
      await requestCharacterReply(next);
    }
    return next;
  };

  const handleAvatarNudge = (target: 'char' | 'self') => {
    setShowMenu(false);
    setShowPlusTray(false);
    const charSuffix = '的头发';
    const text =
      target === 'char'
        ? `我 拍了拍「${displayCharName}」${charSuffix}`
        : `我 拍了拍自己${userNudgeText.trim() ? ` ${userNudgeText.trim()}` : ''}`;
    const nudgeMsg: ChatMessage = {
      id: `evt_${Date.now()}`,
      characterId: activeCharacter.id,
      sender: 'system_event',
      text,
      timestamp: Date.now(),
    };
    const next = [...allMessagesRef.current, nudgeMsg];
    allMessagesRef.current = next;
    onUpdateMessages(next);
    pendingUnreadCountRef.current += 1;
    setPendingBatchCount(pendingUnreadCountRef.current);
    scheduleReplyDebounce(3000);
  };

  const startOwnAvatarLongPress = () => {
    if (avatarLongPressTimerRef.current) {
      window.clearTimeout(avatarLongPressTimerRef.current);
    }
    avatarLongPressTimerRef.current = window.setTimeout(() => {
      avatarLongPressTimerRef.current = null;
      setDraftUserNudge(userNudgeText);
      setShowNudgeModal(true);
    }, 500);
  };

  const cancelOwnAvatarLongPress = () => {
    if (avatarLongPressTimerRef.current) {
      window.clearTimeout(avatarLongPressTimerRef.current);
      avatarLongPressTimerRef.current = null;
    }
  };

  const handleRegenerateFrom = async (msgId: string) => {
    setSelectedMsgId(null);
    if (isTyping) return;
    const globalIdx = allMessages.findIndex((m) => m.id === msgId);
    if (globalIdx < 0) return;

    const target = allMessages[globalIdx];
    const cutoff =
      target.sender === 'character'
        ? allMessages.filter((m, idx) => m.characterId !== activeCharacter.id || idx < globalIdx)
        : allMessages.filter((m, idx) => m.characterId !== activeCharacter.id || idx <= globalIdx);

    onUpdateMessages(cutoff);
    await requestCharacterReply(cutoff);
  };

  const handleDeleteMsg = (msgId: string) => {
    onUpdateMessages(allMessages.filter((m) => m.id !== msgId));
    setSelectedMsgId(null);
  };

  const handleSaveEdit = (msgId: string) => {
    const cleaned = editingText.trim();
    if (!cleaned) return;
    onUpdateMessages(
      allMessages.map((m) => (m.id === msgId ? { ...m, text: cleaned } : m))
    );
    setEditingMsgId(null);
    setEditingText('');
  };

  const handleClearCurrentChat = () => {
    const others = allMessages.filter((m) => m.characterId !== activeCharacter.id);
    onUpdateMessages(others);
    onUpdateHeartVoice?.({ text: '', updatedAt: Date.now(), characterId: activeCharacter.id });
    setShowMenu(false);
  };

  const handleOpenTimedLetter = (msgId: string) => {
    onUpdateMessages(
      allMessages.map((m) =>
        m.id === msgId && m.card ? { ...m, card: { ...m.card, opened: true } } : m
      )
    );
  };

  const handleSaveLetterReflection = async (msgId: string, reflection: string) => {
    const updated = allMessages.map((m) =>
      m.id === msgId && m.card
        ? {
            ...m,
            card: {
              ...m.card,
              opened: true,
              letterReflection: reflection,
              reflectedAt: Date.now(),
            },
          }
        : m
    );
    onUpdateMessages(updated);
    const targetMsg = updated.find((m) => m.id === msgId);
    if (targetMsg && targetMsg.sender === 'character' && !isTyping) {
      await requestCharacterReply(
        updated,
        `[用户刚刚拆开了你之前写给他的时间胶囊信件《${targetMsg.card?.letterTitle || '信'}》，并认真写下了读后心得：「${reflection}」。请你感动而克制地回应他的这段心得。]`
      );
    }
  };

  const handleRequestCharLetter = async (title: string, unlockAt: number) => {
    const recentSlice = charMessages
      .filter((m) => m.sender !== 'system_event')
      .slice(-8)
      .map((m) => ({
        sender: m.sender === 'character' ? activeCharacter.name : userPersona.name,
        text: m.text.slice(0, 80),
      }));

    const res = await fetch('/api/letter/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        characterName: activeCharacter.name,
        characterPersona: activeCharacter.persona.slice(0, 360),
        userName: userPersona.name,
        letterTitle: title,
        recentMessages: recentSlice,
        customConfig: toCustomApiPayload(engine),
      }),
    });
    const parsed = await readJsonSafe<{ title?: string; body?: string; error?: string }>(res);
    const data = parsed.data;
    if (!parsed.ok || !data?.body) {
      throw new Error(data?.error || parsed.parseError || '寄出定时信件失败，请重试');
    }
    const letterMsg: ChatMessage = {
      id: `card_cletter_${Date.now()}`,
      characterId: activeCharacter.id,
      sender: 'character',
      text: `[时间胶囊信] ${data.title || title}`,
      timestamp: Date.now(),
      card: {
        kind: 'timed_letter',
        letterTitle: String(data.title || title),
        letterBody: String(data.body),
        unlockAt,
        opened: false,
      },
    };
    const next = [...allMessages, letterMsg];
    onUpdateMessages(next);
    playWechatSendChime();
  };

  const handleSendWeatherShare = async () => {
    if (isTyping) return;
    setShowPlusTray(false);
    const city = gpsLocation?.city || '你所在的城市';
    const cond = weatherSnapshot?.conditionText || '微凉多云';
    const temp = weatherSnapshot?.tempC ?? 21;
    const tip = weatherSnapshot?.isRainy
      ? '外面正在飘雨，把这边的实时天色传给你看看。'
      : weatherSnapshot?.isCold
      ? '今天有点降温，记得注意保暖。'
      : '光线刚刚好，把此刻的天气也一并传给你。';
    await handleSendCard(
      {
        kind: 'weather_share',
        weatherCity: city,
        weatherCondition: cond,
        weatherTempC: temp,
        weatherTip: tip,
        weatherHumidity: weatherSnapshot?.isRainy ? '82%' : '54%',
      },
      true
    );
  };

  const wallpaperStyle: React.CSSProperties = chatWallpaper
    ? chatWallpaper.includes('gradient')
      ? { background: chatWallpaper }
      : {
          backgroundImage: `url(${chatWallpaper})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }
    : {
        background: 'linear-gradient(180deg, #F4F5F7 0%, #FFFFFF 100%)',
      };

  const lastBankMsg = bankService.messages[bankService.messages.length - 1];
  const isCharThread = viewMode === 'thread' && activeContact === 'character';
  const displayedHeartVoice =
    heartVoice && heartVoice.characterId === activeCharacter.id && heartVoice.text.trim()
      ? heartVoice.text.trim()
      : 'TA暂时还没有心声';

  return (
    <div
      onPointerDownCapture={() => unlockVoicePlayback()}
      className="flex-1 flex flex-col overflow-hidden relative bg-[#F4F5F7] text-zinc-900"
    >
      {/* Top Bar */}
      <div className="backdrop-blur-md shrink-0 z-20 relative border-b bg-white/95 border-zinc-200/80">
        <PhoneStatusBar timeText={timeText} tone="dark" />
        <div className="h-[46px] px-2 flex items-center justify-between gap-2">
          {viewMode === 'profile' ? (
            <div className="w-[44px] shrink-0" />
          ) : (
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setShowMenu(false);
                  setShowGroupMenu(false);
                  setConfirmLeaveGroup(false);
                  setShowBankMenu(false);
                  setShowCharSwitcher(false);
                  if (viewMode === 'thread') {
                    setViewMode('list');
                  } else if (viewMode === 'moments') {
                    setViewMode(momentsReturnModeRef.current || 'thread');
                  } else {
                    onBack();
                  }
                }}
                aria-label={
                  viewMode === 'thread' || viewMode === 'moments' ? '返回' : '返回桌面'
                }
                className="min-w-[44px] min-h-[44px] px-1.5 flex items-center gap-0.5 text-sm font-semibold rounded-xl shrink-0 text-zinc-700 hover:text-zinc-950"
              >
                <ChevronLeft className="w-5 h-5" />
                <span>{viewMode === 'thread' || viewMode === 'moments' ? '返回' : '桌面'}</span>
              </button>
            </div>
          )}

          {viewMode === 'list' ? (
            <div className="text-[15px] font-bold text-zinc-900 tracking-tight">微信</div>
          ) : viewMode === 'moments' ? (
            <div className="text-[15px] font-bold text-zinc-900 tracking-tight">
              {momentsTarget === 'character' ? `${displayCharName} 的朋友圈` : '朋友圈'}
            </div>
          ) : viewMode === 'profile' ? (
            <div className="text-[15px] font-bold text-zinc-900 tracking-tight">个人主页</div>
          ) : activeContact === 'group' ? (
            <div className="min-w-0 flex items-center gap-2 px-1 py-1">
              {groupChatAvatar ? (
                <img
                  src={groupChatAvatar}
                  alt={displayGroupName}
                  className="w-7 h-7 rounded-lg object-cover border border-zinc-200 shrink-0"
                />
              ) : (
                <div className="w-7 h-7 rounded-lg bg-zinc-100 border border-zinc-200 text-zinc-700 flex items-center justify-center shrink-0">
                  <Users className="w-4 h-4" />
                </div>
              )}
              <div className="text-left min-w-0">
                <div className="text-sm font-bold truncate leading-tight text-zinc-900">
                  {displayGroupName} (4)
                </div>
              </div>
            </div>
          ) : activeContact === 'bank_service' ? (
            <div className="min-w-0 flex items-center gap-2 px-2 py-1">
              <div className="w-7 h-7 rounded-lg bg-zinc-100 border border-zinc-200 text-zinc-700 flex items-center justify-center shrink-0">
                <Headset className="w-4 h-4" />
              </div>
              <div className="text-left min-w-0">
                <div className="text-sm font-bold truncate leading-tight text-zinc-900">
                  银行客服
                </div>
              </div>
            </div>
          ) : (
            <div className="min-w-0 flex items-center gap-2 px-1 py-1">
              <button
                type="button"
                onClick={() => {
                  setShowMenu(false);
                  setShowCallPicker(false);
                  setShowCharSwitcher(false);
                  momentsReturnModeRef.current = 'thread';
                  setMomentsTarget('character');
                  setViewMode('moments');
                }}
                title={`查看 ${displayCharName} 的朋友圈`}
                className="shrink-0 rounded-full focus:outline-none active:scale-95 transition-transform"
              >
                <AvatarImg
                  src={activeCharacter.avatar}
                  name={activeCharacter.name}
                  sizeClass="w-7 h-7"
                  roundedClass="rounded-full"
                />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (characters.length > 1) setShowCharSwitcher(!showCharSwitcher);
                }}
                className="min-w-0 text-left px-1 py-0.5 rounded-lg transition-colors hover:bg-zinc-100 flex items-center gap-1.5"
              >
                <span className="text-sm font-bold truncate max-w-[116px] leading-tight text-[#D99B00]">
                  {displayCharName}
                </span>
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    isOnline ? 'bg-emerald-500' : 'bg-zinc-400'
                  }`}
                />
              </button>
            </div>
          )}

          <div className="flex items-center shrink-0 relative">
            {viewMode === 'thread' && activeContact === 'character' && disableLoadNotifications && (
              <button
                type="button"
                aria-label="已关闭Load通知"
                title="已关闭 Load 通知（点击恢复）"
                onClick={() => onToggleDisableLoadNotifications?.()}
                className="min-w-[32px] min-h-[40px] px-1 flex items-center justify-center rounded-xl text-red-500 hover:bg-red-50 transition-colors"
              >
                <BellOff className="w-4 h-4" />
              </button>
            )}
            {viewMode === 'thread' && activeContact === 'character' && onStartCall && (
              <div className="relative">
                <button
                  type="button"
                  aria-label="发起通话"
                  title="选择语音或视频通话"
                  onClick={() => {
                    unlockVoicePlayback();
                    setShowCallPicker((v) => !v);
                    setShowMenu(false);
                  }}
                  className={`min-w-[32px] min-h-[40px] px-1 flex items-center justify-center rounded-xl transition-colors ${
                    showCallPicker ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-700 hover:bg-zinc-100'
                  }`}
                >
                  <Phone className="w-4 h-4" />
                </button>
                {showCallPicker && (
                  <div className="absolute right-0 top-[46px] z-40 w-36 rounded-2xl bg-white border border-zinc-200 shadow-xl p-1.5 text-xs space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        unlockVoicePlayback();
                        setShowCallPicker(false);
                        onStartCall('audio');
                      }}
                      className="w-full px-3 py-2 rounded-xl hover:bg-zinc-100 text-zinc-800 font-semibold flex items-center gap-2"
                    >
                      <Phone className="w-3.5 h-3.5 text-emerald-600" />
                      <span>语音通话</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        unlockVoicePlayback();
                        setShowCallPicker(false);
                        onStartCall('video');
                      }}
                      className="w-full px-3 py-2 rounded-xl hover:bg-zinc-100 text-zinc-800 font-semibold flex items-center gap-2"
                    >
                      <Video className="w-3.5 h-3.5 text-sky-600" />
                      <span>视频通话</span>
                    </button>
                  </div>
                )}
              </div>
            )}
            {viewMode === 'thread' && activeContact === 'character' && (
              <button
                type="button"
                aria-label="右上角聊天菜单"
                onClick={() => {
                  setShowMenu((v) => !v);
                  setShowCallPicker(false);
                }}
                className={`min-w-[32px] min-h-[40px] px-1 flex items-center justify-center rounded-xl transition-colors ${
                  showMenu ? 'bg-zinc-200 text-zinc-950' : 'text-zinc-700 hover:bg-zinc-100'
                }`}
              >
                <MoreHorizontal className="w-5 h-5" />
              </button>
            )}
            {viewMode === 'thread' && activeContact === 'group' && (
              <button
                type="button"
                aria-label="群聊设置菜单"
                onClick={() => {
                  setConfirmLeaveGroup(false);
                  setShowGroupMenu((v) => !v);
                }}
                className={`min-w-[32px] min-h-[40px] px-1 flex items-center justify-center rounded-xl transition-colors ${
                  showGroupMenu ? 'bg-zinc-200 text-zinc-950' : 'text-zinc-700 hover:bg-zinc-100'
                }`}
              >
                <MoreHorizontal className="w-5 h-5" />
              </button>
            )}
            {viewMode === 'thread' && activeContact === 'bank_service' && (
              <button
                type="button"
                aria-label="客服聊天菜单"
                title="更多选项"
                onClick={() => setShowBankMenu((v) => !v)}
                className={`min-w-[32px] min-h-[40px] px-1 flex items-center justify-center rounded-xl transition-colors ${
                  showBankMenu ? 'bg-zinc-200 text-zinc-950' : 'text-zinc-700 hover:bg-zinc-100'
                }`}
              >
                <MoreHorizontal className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {/* Heart-Voice ("心声") Bar inside Character Chat Room */}
        {isCharThread && (
          <div className="px-3.5 py-1.5 bg-[#F7F8FA] border-t border-zinc-200/80 flex items-center gap-1.5 text-[11.5px]">
            <Heart className="w-3 h-3 text-rose-500 fill-rose-500 shrink-0" />
            <span className="text-zinc-500 font-bold shrink-0">心声：</span>
            <span
              className={`truncate ${
                heartVoice?.characterId === activeCharacter.id && heartVoice.text.trim()
                  ? 'text-zinc-800 font-semibold'
                  : 'text-zinc-400'
              }`}
            >
              {displayedHeartVoice}
            </span>
          </div>
        )}
      </div>

      {/* Vertical Contact List (Pinned chats sorted to top; zero subtitle text under names) */}
      {viewMode === 'list' && (
        <div
          className="flex-1 overflow-y-auto bg-white divide-y divide-zinc-100 phone-scroll"
          onClick={() => {
            setShowMenu(false);
            setShowGroupMenu(false);
            setConfirmLeaveGroup(false);
          }}
        >
          {(() => {
            const getPinRank = (id: string) => {
              const idx = pinnedChatIds.indexOf(id);
              return idx >= 0 ? idx : Number.MAX_SAFE_INTEGER;
            };
            type ChatListRow =
              | { id: string; kind: 'character'; char: CharacterCard; baseOrder: number }
              | { id: 'group'; kind: 'group'; baseOrder: number }
              | { id: 'bank_service'; kind: 'bank_service'; baseOrder: number };

            const rows: ChatListRow[] = characters.map((c, idx) => ({
              id: c.id,
              kind: 'character' as const,
              char: c,
              baseOrder: idx,
            }));
            if (!groupChatExited) {
              rows.push({ id: 'group', kind: 'group', baseOrder: 100 });
            }
            if (!bankService.chatHiddenInList) {
              rows.push({ id: 'bank_service', kind: 'bank_service', baseOrder: 200 });
            }

            rows.sort((a, b) => {
              const pa = getPinRank(a.id);
              const pb = getPinRank(b.id);
              if (pa !== pb) return pa - pb;
              return a.baseOrder - b.baseOrder;
            });

            return rows.map((row) => {
              const isPinned = pinnedChatIds.includes(row.id);

              if (row.kind === 'character') {
                const c = row.char;
                const cMsgs = allMessages.filter((m) => m.characterId === c.id);
                const lastMsg = cMsgs[cMsgs.length - 1];
                return (
                  <div
                    key={c.id}
                    className={`w-full px-4 py-3.5 flex items-center gap-3 transition-colors ${
                      isPinned ? 'bg-amber-50/45 hover:bg-amber-50/75' : 'hover:bg-zinc-50 active:bg-zinc-100'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCharacter(c.id);
                        setActiveContact('character');
                        setViewMode('thread');
                      }}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left"
                    >
                      <div className="relative shrink-0">
                        <AvatarImg
                          src={c.avatar}
                          name={c.name}
                          sizeClass="w-12 h-12"
                          roundedClass="rounded-2xl"
                        />
                        <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white bg-emerald-500" />
                      </div>
                      <div className="min-w-0 flex-1 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-[14px] font-bold text-[#D99B00] truncate">
                            {c.remark || c.nickname || c.name}
                          </span>
                          {disableLoadNotifications && (
                            <BellOff
                              aria-label="已关掉通知"
                              className="w-3.5 h-3.5 text-red-500 shrink-0"
                            />
                          )}
                        </div>
                        <span className="text-[11px] text-zinc-400 tabular-nums shrink-0">
                          {lastMsg ? formatMessageTime(lastMsg.timestamp) : dateText.split(' ')[0]}
                        </span>
                      </div>
                    </button>
                    {onTogglePinChat && (
                      <button
                        type="button"
                        aria-label={isPinned ? '取消置顶' : '置顶聊天'}
                        title={isPinned ? '取消置顶' : '置顶聊天'}
                        onClick={(e) => {
                          e.stopPropagation();
                          onTogglePinChat(c.id);
                        }}
                        className={`p-1.5 rounded-lg transition-colors shrink-0 ${
                          isPinned
                            ? 'text-amber-500 bg-amber-100/70 hover:bg-amber-100'
                            : 'text-zinc-300 hover:text-zinc-600 hover:bg-zinc-100'
                        }`}
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              }

              if (row.kind === 'group') {
                const lastGrp = groupChatMessages[groupChatMessages.length - 1];
                const trio = characters.slice(0, 3);
                return (
                  <div
                    key="group"
                    className={`w-full px-4 py-3.5 flex items-center gap-3 transition-colors ${
                      isPinned ? 'bg-amber-50/45 hover:bg-amber-50/75' : 'hover:bg-zinc-50 active:bg-zinc-100'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveContact('group');
                        setViewMode('thread');
                        window.setTimeout(() => groupEndRef.current?.scrollIntoView({ behavior: 'auto' }), 40);
                      }}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left"
                    >
                      {groupChatAvatar ? (
                        <img
                          src={groupChatAvatar}
                          alt={displayGroupName}
                          className="w-12 h-12 rounded-2xl object-cover border border-zinc-200 shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-2xl bg-zinc-100 border border-zinc-200 p-1 grid grid-cols-2 gap-0.5 shrink-0 overflow-hidden">
                          {trio.map((c) => (
                            <img
                              key={c.id}
                              src={c.avatar}
                              alt={c.name}
                              className="w-full h-full object-cover rounded-[5px]"
                            />
                          ))}
                          <div className="w-full h-full rounded-[5px] bg-zinc-200 flex items-center justify-center text-[9px] font-bold text-zinc-600">
                            群
                          </div>
                        </div>
                      )}
                      <div className="min-w-0 flex-1 flex items-center justify-between gap-2">
                        <span className="text-[14px] font-bold text-zinc-900 truncate">
                          {displayGroupName} (4)
                        </span>
                        <span className="text-[11px] text-zinc-400 tabular-nums shrink-0">
                          {lastGrp ? formatMessageTime(lastGrp.timestamp) : '群聊'}
                        </span>
                      </div>
                    </button>
                    {onTogglePinChat && (
                      <button
                        type="button"
                        aria-label={isPinned ? '取消置顶群聊' : '置顶群聊'}
                        title={isPinned ? '取消置顶' : '置顶聊天'}
                        onClick={(e) => {
                          e.stopPropagation();
                          onTogglePinChat('group');
                        }}
                        className={`p-1.5 rounded-lg transition-colors shrink-0 ${
                          isPinned
                            ? 'text-amber-500 bg-amber-100/70 hover:bg-amber-100'
                            : 'text-zinc-300 hover:text-zinc-600 hover:bg-zinc-100'
                        }`}
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              }

              return (
                <div
                  key="bank_service"
                  className={`w-full px-4 py-3.5 flex items-center gap-3 transition-colors ${
                    isPinned ? 'bg-amber-50/45 hover:bg-amber-50/75' : 'hover:bg-zinc-50 active:bg-zinc-100'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveContact('bank_service');
                      setViewMode('thread');
                    }}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-zinc-100 border border-zinc-200 text-zinc-700 flex items-center justify-center shrink-0">
                      <Headset className="w-6 h-6" />
                    </div>
                    <div className="min-w-0 flex-1 flex items-center justify-between gap-2">
                      <span className="text-[14px] font-bold text-zinc-900">银行客服</span>
                      <span className="text-[11px] text-zinc-400 tabular-nums shrink-0">
                        {lastBankMsg ? formatMessageTime(lastBankMsg.timestamp) : '官方服务'}
                      </span>
                    </div>
                  </button>
                  {onTogglePinChat && (
                    <button
                      type="button"
                      aria-label={isPinned ? '取消置顶' : '置顶聊天'}
                      title={isPinned ? '取消置顶' : '置顶聊天'}
                      onClick={(e) => {
                        e.stopPropagation();
                        onTogglePinChat('bank_service');
                      }}
                      className={`p-1.5 rounded-lg transition-colors shrink-0 ${
                        isPinned
                          ? 'text-amber-500 bg-amber-100/70 hover:bg-amber-100'
                          : 'text-zinc-300 hover:text-zinc-600 hover:bg-zinc-100'
                      }`}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            });
          })()}

          {groupChatExited && onRejoinGroupChat && (
            <div className="px-4 py-3 flex justify-center">
              <button
                type="button"
                onClick={() => {
                  onRejoinGroupChat();
                  setActiveContact('group');
                  setViewMode('thread');
                }}
                className="text-[11.5px] font-medium text-zinc-400 hover:text-zinc-700 px-3 py-1 rounded-full hover:bg-zinc-100 transition-colors"
              >
                + 重新加入「{displayGroupName}」群聊
              </button>
            </div>
          )}

          {bankService.chatHiddenInList && (
            <div className="px-4 py-3 flex justify-center">
              <button
                type="button"
                onClick={() => {
                  onUpdateBankService({
                    ...bankService,
                    chatHiddenInList: false,
                  });
                  setActiveContact('bank_service');
                  setViewMode('thread');
                }}
                className="text-[11.5px] font-medium text-zinc-400 hover:text-zinc-700 px-3 py-1 rounded-full hover:bg-zinc-100 transition-colors"
              >
                + 重新添加「银行客服」对话
              </button>
            </div>
          )}
        </div>
      )}

      {/* Embedded WeChat Moments View (switched via WeChat bottom bar or tapping Load avatar) */}
      {viewMode === 'moments' && (
        <MomentsPanel
          activeCharacter={activeCharacter}
          userPersona={userPersona}
          moments={moments}
          coverImage={momentsCoverImage}
          loadCoverImage={loadMomentsCoverImage}
          weatherSnapshot={weatherSnapshot}
          gpsLocation={gpsLocation}
          outfit={companionOutfit}
          recentMessages={charMessages}
          memories={memories}
          wishes={wishes}
          engine={engine}
          sentCheckinPhotoKeys={sentCheckinPhotoKeys}
          usedMomentPhotoKeys={usedMomentPhotoKeys}
          onMarkMomentPhotoUsed={onMarkMomentPhotoUsed}
          onUpdateMoments={(next) => onUpdateMoments?.(next)}
          onUpdateCoverImage={onUpdateMomentsCoverImage}
          onUpdateLoadCoverImage={onUpdateLoadMomentsCoverImage}
          initialViewingTarget={momentsTarget}
          onUpdateCharacterAvatar={
            onUpdateCharacterAvatar
              ? (nextAv) => onUpdateCharacterAvatar(activeCharacter.id, nextAv)
              : undefined
          }
        />
      )}

      {/* Personal Profile View */}
      {viewMode === 'profile' && (
        <div className="flex-1 overflow-y-auto bg-[#F4F5F7] pb-6 phone-scroll">
          {/* Moments Cover Banner at Top -> tap cover to show "更换背景图", name + bio below avatar */}
          <div className="bg-white border-b border-zinc-200/70 pb-4">
            <div
              onClick={() => setShowProfileCoverAction((prev) => !prev)}
              className="relative h-36 bg-zinc-200 overflow-hidden cursor-pointer select-none"
            >
              <img
                src={momentsCoverImage || '/src/assets/images/painterly_living_room_1796838321842.jpg'}
                alt="朋友圈背景图"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
              {showProfileCoverAction && onUpdateMomentsCoverImage && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    profileCoverInputRef.current?.click();
                  }}
                  className="absolute right-3 bottom-3 px-2.5 py-1.5 rounded-full bg-black/55 hover:bg-black/75 text-white text-[11px] font-bold backdrop-blur-xs transition-colors"
                >
                  更换背景图
                </button>
              )}
              <input
                ref={profileCoverInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file || !onUpdateMomentsCoverImage) return;
                  const dataUrl = await compressImageFile(file, 960, 0.85);
                  if (dataUrl) {
                    onUpdateMomentsCoverImage(dataUrl);
                    setShowProfileCoverAction(false);
                  }
                }}
              />
            </div>

            <div className="px-5 -mt-8 relative z-10 flex items-end justify-between">
              <button
                type="button"
                onClick={() => setShowMyCardModal(true)}
                className="rounded-2xl p-0.5 bg-white shadow-sm focus:outline-none"
              >
                <AvatarImg
                  src={draftPersonaAvatar}
                  name={draftPersonaName || '用户'}
                  sizeClass="w-16 h-16"
                  roundedClass="rounded-xl"
                />
              </button>
              <button
                type="button"
                onClick={() => setShowMyCardModal(true)}
                className="mb-1 flex items-center gap-1 text-zinc-400 hover:text-zinc-700"
              >
                <QrCode className="w-4 h-4" />
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowMyCardModal(true)}
              className="w-full px-5 pt-2.5 text-left space-y-1 hover:bg-zinc-50/60 transition-colors"
            >
              <div className="text-[16px] font-extrabold text-zinc-900 truncate leading-tight">
                {draftPersonaName || '用户'}
              </div>
              <div className="text-[12px] text-zinc-500 leading-relaxed line-clamp-2">
                {userPersona.description?.trim() || '记录此刻日常。'}
              </div>
            </button>
          </div>

          <input
            ref={profileAvatarInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              const dataUrl = await compressImageFile(file, 360, 0.85);
              if (dataUrl) {
                setDraftPersonaAvatar(dataUrl);
                onUpdateUserPersona({
                  ...userPersona,
                  avatar: dataUrl,
                  updatedAt: Date.now(),
                });
              }
            }}
          />

          {/* WeChat Services / Wallet Row */}
          <div className="mt-2.5 bg-white border-y border-zinc-200/70">
            <button
              type="button"
              onClick={() => onOpenApp('wallet')}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-zinc-50 active:bg-zinc-100 transition-colors text-left"
            >
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-lg bg-[#07C160]/12 text-[#07C160] flex items-center justify-center shrink-0">
                  <Wallet className="w-4 h-4" />
                </div>
                <span className="text-[14px] font-semibold text-zinc-900">服务 · 钱包</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[13px] font-bold text-zinc-700 tabular-nums">
                  {currencyConfig?.symbol || '¥'}{walletBalance.toFixed(2)}
                </span>
                <ChevronRight className="w-4 h-4 text-zinc-400" />
              </div>
            </button>
          </div>

          {/* WeChat Grouped Settings Rows */}
          <div className="mt-2.5 bg-white border-y border-zinc-200/70 divide-y divide-zinc-100">
            <button
              type="button"
              onClick={() => setShowMyCardModal(true)}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-zinc-50 active:bg-zinc-100 transition-colors text-left"
            >
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-lg bg-emerald-500/12 text-emerald-600 flex items-center justify-center shrink-0">
                  <QrCode className="w-4 h-4" />
                </div>
                <span className="text-[14px] font-semibold text-zinc-900">我的名片</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[12px] text-zinc-400">头像、名字、微信号与简介</span>
                <ChevronRight className="w-4 h-4 text-zinc-400" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setDraftUserNudge(userNudgeText);
                setShowNudgeModal(true);
              }}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-zinc-50 active:bg-zinc-100 transition-colors text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-amber-500/12 text-amber-600 flex items-center justify-center shrink-0">
                  <Hand className="w-4 h-4" />
                </div>
                <span className="text-[14px] font-semibold text-zinc-900 shrink-0">拍一拍</span>
              </div>
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[12px] text-zinc-400 truncate max-w-[140px]">
                  {userNudgeText}
                </span>
                <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
              </div>
            </button>

            {onUpdateChatWallpaper && (
              <button
                type="button"
                onClick={() => setShowWallpaperModal(true)}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-zinc-50 active:bg-zinc-100 transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="w-7 h-7 rounded-lg bg-sky-500/12 text-sky-600 flex items-center justify-center shrink-0">
                    <ImageIcon className="w-4 h-4" />
                  </div>
                  <span className="text-[14px] font-semibold text-zinc-900">更换聊天背景</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[12px] text-zinc-400">浅灰白星星 / 自定义</span>
                  <ChevronRight className="w-4 h-4 text-zinc-400" />
                </div>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Bottom Tab Bar (Only outside chat room 'thread') */}
      {viewMode !== 'thread' && (
        <div className="h-[56px] bg-white border-t border-zinc-200 grid grid-cols-3 shrink-0 z-20">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-bold transition-colors ${
              viewMode === 'list' ? 'text-emerald-600' : 'text-zinc-400 hover:text-zinc-700'
            }`}
          >
            <MessageCircle className="w-4.5 h-4.5" />
            <span>微信</span>
          </button>
          <button
            type="button"
            onClick={() => {
              momentsReturnModeRef.current = 'list';
              setMomentsTarget('me');
              setViewMode('moments');
            }}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-bold transition-colors ${
              viewMode === 'moments' ? 'text-zinc-900' : 'text-zinc-400 hover:text-zinc-700'
            }`}
          >
            <Aperture className="w-4.5 h-4.5" />
            <span>朋友圈</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('profile')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-bold transition-colors ${
              viewMode === 'profile' ? 'text-zinc-900' : 'text-zinc-400 hover:text-zinc-700'
            }`}
          >
            <User className="w-4.5 h-4.5" />
            <span>个人主页</span>
          </button>
        </div>
      )}

      {/* Character Switcher Drawer (only when >1 character) */}
      {showCharSwitcher && characters.length > 1 && viewMode === 'thread' && (
        <div className="absolute top-[98px] left-3 right-3 z-30 bg-white border border-zinc-200 rounded-2xl shadow-xl p-2 space-y-1">
          <div className="px-2.5 py-1 text-[11px] font-bold text-zinc-500 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" />
            <span>切换聊天对象</span>
          </div>
          {characters.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                onSelectCharacter(c.id);
                setShowCharSwitcher(false);
              }}
              className={`w-full flex items-center gap-2.5 p-2 rounded-xl text-left transition-colors ${
                c.id === activeCharacter.id ? 'bg-[#F4F5F7]' : 'hover:bg-zinc-50'
              }`}
            >
              <AvatarImg src={c.avatar} name={c.name} sizeClass="w-8 h-8" roundedClass="rounded-lg" />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-zinc-900 truncate">{c.name}</div>
                <div className="text-[11px] text-zinc-500 truncate">{c.statusText}</div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Top-Right Three-Dots Menu for Character Chat */}
      {showMenu && viewMode === 'thread' && activeContact === 'character' && (
        <div className="absolute top-[98px] right-3 z-30 w-56 bg-white border border-zinc-200 rounded-2xl shadow-xl p-1.5 text-xs">
          {onTogglePinChat && (
            <button
              type="button"
              onClick={() => {
                onTogglePinChat(activeCharacter.id);
                setShowMenu(false);
              }}
              className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-zinc-100 text-zinc-800 font-semibold flex items-center justify-between gap-2"
            >
              <span className="inline-flex items-center gap-2">
                <Pin className={`w-3.5 h-3.5 ${pinnedChatIds.includes(activeCharacter.id) ? 'text-amber-500' : ''}`} />
                <span>{pinnedChatIds.includes(activeCharacter.id) ? '取消置顶聊天' : '置顶聊天'}</span>
              </span>
              {pinnedChatIds.includes(activeCharacter.id) && (
                <span className="text-[10px] font-bold text-amber-500">已置顶</span>
              )}
            </button>
          )}
          {onToggleDisableLoadNotifications && (
            <button
              type="button"
              onClick={() => {
                onToggleDisableLoadNotifications();
                setShowMenu(false);
              }}
              className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-zinc-100 text-zinc-800 font-semibold flex items-center justify-between gap-2"
            >
              <span className="inline-flex items-center gap-2">
                {disableLoadNotifications ? (
                  <BellOff className="w-3.5 h-3.5 text-red-500" />
                ) : (
                  <Bell className="w-3.5 h-3.5" />
                )}
                <span>{disableLoadNotifications ? '开启通知弹窗' : '关掉通知'}</span>
              </span>
              <span className={`text-[10px] font-bold ${disableLoadNotifications ? 'text-red-500' : 'text-emerald-600'}`}>
                {disableLoadNotifications ? '已关' : '开启中'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setShowMenu(false);
              setDraftCharRemark(activeCharacter.remark || '');
              setShowRemarkModal(true);
            }}
            className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-zinc-100 text-zinc-800 font-semibold flex items-center gap-2"
          >
            <Tag className="w-3.5 h-3.5" />
            <span>修改 {activeCharacter.name} 的备注</span>
          </button>
          {!blockedChannels?.permanentUnblockLocked && (onBlockChannel || onUnblockChannel) && (
            <button
              type="button"
              onClick={() => {
                setShowMenu(false);
                if (blockedChannels?.wechat) {
                  onUnblockChannel?.('wechat');
                } else {
                  onBlockChannel?.('wechat');
                }
              }}
              className={`w-full text-left px-3 py-2.5 rounded-xl font-bold flex items-center gap-2 ${
                blockedChannels?.wechat
                  ? 'hover:bg-emerald-50 text-emerald-700'
                  : 'hover:bg-rose-50 text-rose-600'
              }`}
            >
              {blockedChannels?.wechat ? (
                <>
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>将 {displayCharName} 移出黑名单</span>
                </>
              ) : (
                <>
                  <Ban className="w-3.5 h-3.5" />
                  <span>拉黑 {displayCharName}</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={handleClearCurrentChat}
            className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-rose-50 text-rose-600 font-semibold"
          >
            清空并重置本段对话
          </button>
        </div>
      )}

      {/* Top-Right Three-Dots Menu for Group Chat */}
      {showGroupMenu && viewMode === 'thread' && activeContact === 'group' && (
        <>
          <button
            type="button"
            aria-label="关闭群聊菜单"
            onClick={() => {
              setShowGroupMenu(false);
              setConfirmLeaveGroup(false);
            }}
            className="fixed inset-0 z-20 cursor-default"
          />
          <div className="absolute top-[98px] right-3 z-30 w-52 bg-white border border-zinc-200 rounded-2xl shadow-xl p-1.5 text-xs space-y-0.5">
            {onUpdateGroupChatMeta && (
              <button
                type="button"
                onClick={() => {
                  setDraftGroupName(displayGroupName);
                  setDraftGroupAvatar(groupChatAvatar || '');
                  setShowGroupMenu(false);
                  setConfirmLeaveGroup(false);
                  setShowGroupEditModal(true);
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-zinc-100 text-zinc-800 font-semibold flex items-center gap-2"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>修改群头像与名称</span>
              </button>
            )}
            {onTogglePinChat && (
              <button
                type="button"
                onClick={() => {
                  onTogglePinChat('group');
                  setShowGroupMenu(false);
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-zinc-100 text-zinc-800 font-semibold flex items-center justify-between gap-2"
              >
                <span className="inline-flex items-center gap-2">
                  <Pin className={`w-3.5 h-3.5 ${pinnedChatIds.includes('group') ? 'text-amber-500' : ''}`} />
                  <span>{pinnedChatIds.includes('group') ? '取消置顶群聊' : '置顶聊天'}</span>
                </span>
                {pinnedChatIds.includes('group') && (
                  <span className="text-[10px] font-bold text-amber-500">已置顶</span>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                groupMessagesRef.current = [];
                onUpdateGroupChatMessages?.([]);
                setGroupError('');
                setShowGroupMenu(false);
                setConfirmLeaveGroup(false);
              }}
              className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-rose-50 text-rose-600 font-semibold flex items-center gap-2"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>删除聊天记录</span>
            </button>
            {!confirmLeaveGroup ? (
              <button
                type="button"
                onClick={() => setConfirmLeaveGroup(true)}
                className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-rose-50 text-rose-600 font-bold flex items-center gap-2"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>退出群聊</span>
              </button>
            ) : (
              <div className="mt-1 p-2 rounded-xl bg-rose-50 border border-rose-200 space-y-2">
                <p className="text-[11px] font-bold text-rose-700 leading-snug">
                  确定退出「{displayGroupName}」群聊吗？
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmLeaveGroup(false)}
                    className="h-7 rounded-lg bg-white border border-zinc-200 text-zinc-700 text-[11px] font-semibold"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowGroupMenu(false);
                      setConfirmLeaveGroup(false);
                      onLeaveGroupChat?.();
                      setActiveContact('character');
                      setViewMode('list');
                    }}
                    className="h-7 rounded-lg bg-rose-600 text-white text-[11px] font-bold"
                  >
                    确认退群
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* Top-Right Three-Dots Menu for Bank Customer Service */}
      {showBankMenu && viewMode === 'thread' && activeContact === 'bank_service' && (
        <>
          <button
            type="button"
            aria-label="关闭客服菜单"
            onClick={() => setShowBankMenu(false)}
            className="fixed inset-0 z-20 cursor-default"
          />
          <div className="absolute top-[98px] right-3 z-30 w-48 bg-white border border-zinc-200 rounded-2xl shadow-xl p-1.5 text-xs space-y-0.5">
            {onTogglePinChat && (
              <button
                type="button"
                onClick={() => {
                  onTogglePinChat('bank_service');
                  setShowBankMenu(false);
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-zinc-100 text-zinc-800 font-semibold flex items-center justify-between gap-2"
              >
                <span className="inline-flex items-center gap-2">
                  <Pin className={`w-3.5 h-3.5 ${pinnedChatIds.includes('bank_service') ? 'text-amber-500' : ''}`} />
                  <span>{pinnedChatIds.includes('bank_service') ? '取消置顶' : '置顶聊天'}</span>
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setShowBankMenu(false);
                setShowBankBgPicker(true);
              }}
              className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-zinc-100 text-zinc-800 font-semibold flex items-center gap-2"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>更换客服聊天背景</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onUpdateBankService({
                  ...bankService,
                  messages: [],
                  chatHiddenInList: false,
                });
                setShowBankMenu(false);
              }}
              className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-rose-50 text-rose-600 font-semibold flex items-center gap-2"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>删除对话记录</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onUpdateBankService({
                  ...bankService,
                  messages: [],
                  chatHiddenInList: true,
                });
                setShowBankMenu(false);
                setActiveContact('character');
                setViewMode('list');
              }}
              className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-rose-50 text-rose-600 font-semibold flex items-center gap-2"
            >
              <Ban className="w-3.5 h-3.5" />
              <span>删除并移出聊天列表</span>
            </button>
          </div>
        </>
      )}

      {/* Bank Customer Service Container (kept mounted so active queries never drop) */}
      <div
        className={
          viewMode === 'thread' && activeContact === 'bank_service'
            ? 'flex-1 flex flex-col overflow-hidden relative z-10'
            : 'hidden'
        }
      >
        <BankServicePanel
          walletBalance={walletBalance}
          familyCard={familyCard}
          walletTransactions={walletTransactions}
          shopOrders={shopOrders}
          loadDisplayName={displayCharName}
          userAvatar={userPersona.avatar}
          userName={userPersona.name}
          bankService={bankService}
          currencyConfig={currencyConfig}
          onUpdateCurrencyConfig={onUpdateCurrencyConfig}
          onUpdateBankService={onUpdateBankService}
          onBankRecharge={onBankRecharge}
          onBankUnbindFamilyCard={onBankUnbindFamilyCard}
          onBankRebindFamilyCard={onBankRebindFamilyCard}
          onBankIssueSecondaryCard={onBankIssueSecondaryCard}
          backgroundWallpaper={bankServiceWallpaper}
          unifiedWallpaper={unifiedWallpaper}
          showBgPicker={showBankBgPicker}
          onCloseBgPicker={() => setShowBankBgPicker(false)}
          onUpdateBackgroundWallpaper={onUpdateBankServiceWallpaper}
        />
      </div>

      {/* Inline Lock Unlock Banner when coming from LockedAppsApp */}
      {viewMode === 'thread' && activeContact === 'character' && pendingUnlockAppId && pendingUnlockLockInfo && (
        <div className="shrink-0 z-20 px-3 py-2.5 bg-[#F4F5F7] border-b border-zinc-200 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <Lock className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
              <span className="text-xs font-bold text-zinc-900 truncate">
                正在哄他解锁「{pendingUnlockAppLabel || pendingUnlockAppId}」
              </span>
            </div>
            <button
              type="button"
              onClick={onClearPendingUnlock}
              className="text-[11px] text-zinc-500 hover:text-zinc-900 px-1.5 py-0.5 rounded"
            >
              收起
            </button>
          </div>
          <p className="text-[11.5px] text-zinc-600 leading-snug">
            {pendingUnlockLockInfo.reason}
          </p>
          <p className="text-[11px] text-zinc-500">
            不需要猜问题，说点贴心话把 {displayCharName} 哄开心，他消气了就会自动帮你开锁
          </p>
        </div>
      )}

      {/* Chat Stream */}
      <div
        style={wallpaperStyle}
        className={
          viewMode === 'thread' && activeContact === 'character'
            ? 'relative z-10 flex-1 overflow-y-auto px-3 py-3 space-y-3 phone-scroll'
            : 'hidden'
        }
        onClick={() => {
          setSelectedMsgId(null);
          setShowMenu(false);
          setShowCharSwitcher(false);
          setShowPlusTray(false);
          setShowStickerTray(false);
        }}
      >
        {charMessages.map((msg, index) => {
          const prev = charMessages[index - 1];
          const showTime = !prev || msg.timestamp - prev.timestamp > 1000 * 60 * 5;

          if (msg.sender === 'system_event') {
            return (
              <div key={msg.id} className="space-y-2">
                {showTime && (
                  <div className="text-center text-[11px] font-medium tabular-nums py-1 text-zinc-500">
                    {formatMessageTime(msg.timestamp)}
                  </div>
                )}
                <div className="text-center text-xs py-0.5 text-zinc-500">{msg.text}</div>
              </div>
            );
          }

          const isMe = msg.sender === 'user';
          const isSelected = selectedMsgId === msg.id;
          const isEditing = editingMsgId === msg.id;
          const isFresh = msg.timestamp >= mountedAtRef.current - 400;

          return (
            <div key={msg.id} className="space-y-2">
              {showTime && (
                <div className="text-center text-[11px] font-medium tabular-nums py-1 text-zinc-500">
                  {formatMessageTime(msg.timestamp)}
                </div>
              )}

              <div
                className={`flex items-start gap-2.5 ${isMe ? 'flex-row-reverse' : ''} ${
                  isFresh ? 'animate-bubble-pop' : ''
                }`}
              >
                <div
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isMe) return;
                    if (charAvatarClickTimerRef.current) {
                      window.clearTimeout(charAvatarClickTimerRef.current);
                    }
                    charAvatarClickTimerRef.current = window.setTimeout(() => {
                      charAvatarClickTimerRef.current = null;
                      setShowMenu(false);
                      setShowPlusTray(false);
                      setMomentsTarget('character');
                      setViewMode('moments');
                    }, 220);
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    if (charAvatarClickTimerRef.current) {
                      window.clearTimeout(charAvatarClickTimerRef.current);
                      charAvatarClickTimerRef.current = null;
                    }
                    handleAvatarNudge(isMe ? 'self' : 'char');
                  }}
                  onPointerDown={isMe ? startOwnAvatarLongPress : undefined}
                  onPointerUp={isMe ? cancelOwnAvatarLongPress : undefined}
                  onPointerLeave={isMe ? cancelOwnAvatarLongPress : undefined}
                  onPointerCancel={isMe ? cancelOwnAvatarLongPress : undefined}
                  title={
                    isMe
                      ? '双击拍一拍自己 · 长按自定义拍一拍'
                      : `单击查看 ${displayCharName} 朋友圈 · 双击拍一拍`
                  }
                  className="shrink-0 cursor-pointer select-none active:scale-95 transition-transform"
                >
                  <AvatarImg
                    src={isMe ? userPersona.avatar : activeCharacter.avatar}
                    name={isMe ? userPersona.name : activeCharacter.name}
                    sizeClass="w-8 h-8"
                    roundedClass="rounded-full"
                  />
                </div>

                <div className={`max-w-[74%] flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                  <div className={`flex items-end gap-1.5 ${isMe ? 'flex-row-reverse' : 'flex-row'}`}>
                    {msg.card ? (
                      <div
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedMsgId(isSelected ? null : msg.id);
                        }}
                      >
                        <ChatCardRenderer
                          message={msg}
                          recipientName={displayCharName}
                          bubbleTheme={bubbleTheme}
                          playingVoiceMsgId={playingVoiceMsgId}
                          loadingVoiceMsgId={loadingVoiceMsgId}
                          voiceErrorMsg={voiceErrors[msg.id] || null}
                          onPlayVoiceCard={handlePlayVoiceCard}
                          onOpenTimedLetter={handleOpenTimedLetter}
                          onSaveLetterReflection={(mId, ref) => void handleSaveLetterReflection(mId, ref)}
                          onRequestClaimCard={(m) => setClaimConfirmMsg(m)}
                          onClickRedialCard={(mode) => setPendingRedialMode(mode)}
                          currencySymbol={currencyConfig?.symbol || '¥'}
                        />
                      </div>
                    ) : isEditing ? (
                      <div
                        className="w-full min-w-[190px] bg-white border border-zinc-200 rounded-xl p-2 space-y-2 shadow-sm"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <textarea
                          rows={3}
                          value={editingText}
                          onChange={(e) => setEditingText(e.target.value)}
                          className="w-full text-xs text-zinc-900 bg-[#F4F5F7] border border-zinc-200 rounded-lg p-2 focus:outline-none"
                        />
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingMsgId(null)}
                            className="px-2.5 py-1 text-xs text-zinc-500 rounded-lg hover:bg-zinc-100"
                          >
                            取消
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(msg.id)}
                            className="px-2.5 py-1 text-xs bg-zinc-900 text-white font-bold rounded-lg flex items-center gap-1"
                          >
                            <Check className="w-3 h-3" />
                            <span>保存</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedMsgId(isSelected ? null : msg.id);
                        }}
                        className={`text-left text-[13px] font-medium leading-[1.48] whitespace-pre-wrap break-words transition-opacity ${
                          isMe ? userBubbleClass : charBubbleClass
                        }`}
                      >
                        {isMe ? (
                          renderWeChatInlineText(msg.text, engine.loadActionIcons?.wechat)
                        ) : (
                          renderWeChatInlineText(
                            splitBilingualWechatBubble(
                              msg.text,
                              msg.jaText,
                              Boolean(engine.allowWechatActions)
                            ).zhText,
                            engine.loadActionIcons?.wechat
                          )
                        )}
                      </button>
                    )}
                  </div>

                  {msg.quoteTo && (
                    <div className="mt-1 px-2.5 py-1 rounded-lg text-[11px] max-w-full truncate bg-white/90 border border-zinc-200 text-zinc-500">
                      {msg.quoteTo.senderName}：{msg.quoteTo.text}
                    </div>
                  )}

                  {isSelected && !isEditing && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="mt-1.5 flex items-center gap-1 bg-white border border-zinc-200 text-zinc-700 rounded-xl px-1.5 py-1 text-[11px] shadow-md"
                    >
                      {!msg.card && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setQuoteTo({
                                id: msg.id,
                                senderName: isMe ? userPersona.name : activeCharacter.name,
                                text: msg.text,
                              });
                              setSelectedMsgId(null);
                            }}
                            className="px-2 py-1 hover:bg-zinc-100 rounded-lg flex items-center gap-1"
                          >
                            <Reply className="w-3 h-3" />
                            <span>引用</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMsgId(msg.id);
                              setEditingText(msg.text);
                              setSelectedMsgId(null);
                            }}
                            className="px-2 py-1 hover:bg-zinc-100 rounded-lg flex items-center gap-1"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>编辑</span>
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRegenerateFrom(msg.id)}
                        className="px-2 py-1 hover:bg-zinc-100 rounded-lg flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>重回</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteMsg(msg.id)}
                        className="px-2 py-1 hover:bg-rose-50 text-rose-500 rounded-lg flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={listEndRef} />
      </div>

      {/* Error Bar with One-Tap Retry */}
      {viewMode === 'thread' && activeContact === 'character' && errorBanner && (
        <div className="px-3 py-2 bg-[#F4F5F7] border-t border-zinc-200 text-xs text-zinc-700 flex items-center justify-between gap-2 shrink-0">
          <span className="truncate flex-1">{errorBanner}</span>
          <div className="flex items-center gap-1.5 shrink-0">
            {failedSnapshot && !isTyping && (
              <button
                type="button"
                onClick={() => requestCharacterReply(failedSnapshot)}
                className="px-2.5 py-1 rounded-lg bg-zinc-900 text-white text-[11px] font-bold hover:bg-zinc-800 whitespace-nowrap"
              >
                重试
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setErrorBanner('');
                setFailedSnapshot(null);
              }}
              className="text-zinc-400 hover:text-zinc-800 p-1"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Quote Preview Bar */}
      {viewMode === 'thread' && activeContact === 'character' && quoteTo && (
        <div className="px-3 py-1.5 bg-zinc-50 border-t border-zinc-200 flex items-center justify-between gap-2 text-xs text-zinc-600 shrink-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <CornerDownRight className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
            <span className="truncate">
              回复 {quoteTo.senderName}：{quoteTo.text}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setQuoteTo(null)}
            className="p-1 text-zinc-400 hover:text-zinc-800"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Bottom Composer */}
      {viewMode === 'thread' && activeContact === 'character' && (
      <div className="relative z-20 px-2.5 py-2 shrink-0 border-t bg-white/95 border-zinc-200">
        {isRecordingVoice && (
          <div
            className={`mb-2 px-3 py-2 rounded-2xl border text-xs flex items-center justify-between gap-2 shadow-xs ${
              voiceCancelPending
                ? 'bg-rose-50 border-rose-200 text-rose-700'
                : 'bg-[#F4F5F7] border-zinc-200 text-zinc-800'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                  voiceCancelPending ? 'bg-rose-500' : 'bg-emerald-500 animate-pulse'
                }`}
              />
              <span className="font-bold truncate">
                {voiceCancelPending
                  ? '松开手指取消发送'
                  : liveVoiceTranscript
                  ? liveVoiceTranscript
                  : '正在录音，松开发送 · 上滑取消'}
              </span>
            </div>
            <span className="text-[11px] font-bold tabular-nums text-zinc-500 shrink-0">
              {voiceRecordSec}&quot;
            </span>
          </div>
        )}
        <div className="flex items-end gap-1.5">
          {/* Far-left: + button */}
          <button
            type="button"
            aria-label="更多互动功能"
            onClick={() => {
              setShowPlusTray(!showPlusTray);
              setShowStickerTray(false);
            }}
            className={`w-9 h-9 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
              showPlusTray
                ? 'bg-zinc-900 text-white border-zinc-900'
                : 'bg-[#F4F5F7] text-zinc-700 border-zinc-200 hover:bg-zinc-200'
            }`}
          >
            <Plus className="w-4 h-4" />
          </button>

          {/* Immediately right of +: Sticker / Emoji button */}
          <button
            type="button"
            aria-label="微信表情与表情包"
            onClick={() => {
              setShowStickerTray(!showStickerTray);
              setShowPlusTray(false);
            }}
            className={`w-9 h-9 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
              showStickerTray
                ? 'bg-zinc-900 text-white border-zinc-900'
                : 'bg-[#F4F5F7] text-zinc-700 border-zinc-200 hover:bg-zinc-200'
            }`}
          >
            <Smile className="w-4 h-4" />
          </button>

          {/* Long-press real voice recording button */}
          <button
            type="button"
            aria-label={isRecordingVoice ? '松开发送语音' : '长按说话发语音'}
            title="长按说话，松开发送（上滑取消）"
            disabled={isTyping}
            onPointerDown={(e) => {
              if (isTyping) return;
              e.preventDefault();
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore
              }
              void startLongPressVoiceRecord(e.clientY);
            }}
            onPointerMove={(e) => {
              if (voicePressActiveRef.current) {
                moveLongPressVoiceRecord(e.clientY);
              }
            }}
            onPointerUp={(e) => {
              if (voicePressActiveRef.current) {
                e.preventDefault();
                finishLongPressVoiceRecord(voiceCancelPendingRef.current);
              }
            }}
            onPointerCancel={() => {
              if (voicePressActiveRef.current) {
                finishLongPressVoiceRecord(true);
              }
            }}
            className={`w-9 h-9 rounded-full border flex items-center justify-center shrink-0 touch-none select-none transition-colors ${
              isRecordingVoice
                ? voiceCancelPending
                  ? 'bg-rose-500 text-white border-rose-500'
                  : 'bg-zinc-900 text-white border-zinc-900 animate-pulse'
                : 'bg-[#F4F5F7] text-zinc-700 border-zinc-200 hover:bg-zinc-200'
            }`}
          >
            <Mic className="w-4 h-4" />
          </button>

          <input
            ref={userPhotoInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              const files = e.target.files;
              void handleAddAlbumDraftPhotos(files);
              e.target.value = '';
            }}
          />

          <textarea
            rows={1}
            value={input}
            onFocus={() => {
              if (pendingUnreadCountRef.current > 0) {
                clearReplyDebounce();
                scheduleReplyDebounce(3000);
              }
            }}
            onClick={() => {
              if (pendingUnreadCountRef.current > 0) {
                clearReplyDebounce();
                scheduleReplyDebounce(3000);
              }
            }}
            onCompositionStart={() => {
              isWechatComposingRef.current = true;
              lastActivityAtRef.current = Date.now();
              if (pendingUnreadCountRef.current > 0) {
                clearReplyDebounce();
              }
            }}
            onCompositionEnd={(e) => {
              isWechatComposingRef.current = false;
              const nextVal = e.currentTarget.value;
              inputValueRef.current = nextVal;
              if (pendingUnreadCountRef.current > 0 && !nextVal.trim()) {
                scheduleReplyDebounce(3000);
              }
            }}
            onChange={(e) => {
              const nextVal = e.target.value;
              lastActivityAtRef.current = Date.now();
              proactiveCountRef.current = 0;
              setInput(nextVal);
              inputValueRef.current = nextVal;
              if (pendingUnreadCountRef.current > 0) {
                if (isWechatComposingRef.current || nextVal.trim().length > 0) {
                  clearReplyDebounce();
                } else {
                  scheduleReplyDebounce(3000);
                }
              }
            }}
            onBlur={() => {
              isWechatComposingRef.current = false;
              if (pendingUnreadCountRef.current > 0 && !inputValueRef.current.trim()) {
                scheduleReplyDebounce(3000);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSend(false);
                return;
              }
              if (pendingUnreadCountRef.current > 0 && !inputValueRef.current.trim()) {
                scheduleReplyDebounce(3000);
              }
            }}
            placeholder="请输入"
            className="flex-1 min-h-[38px] max-h-[96px] px-3.5 py-2 border rounded-[20px] text-sm resize-none focus:outline-none bg-zinc-100 border-zinc-200 text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:bg-white"
          />

          <button
            type="button"
            disabled={isTyping && !input.trim()}
            onClick={() => void handleSend(true)}
            className="h-[38px] px-3.5 rounded-[20px] disabled:opacity-50 text-xs font-bold flex items-center gap-1 shrink-0 whitespace-nowrap transition-colors bg-zinc-900 hover:bg-zinc-800 text-white"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{input.trim() ? '发送' : isTyping ? '输入中' : '回复'}</span>
          </button>
        </div>

        {/* Sticker & Portable Emoji Pack Tray */}
        {showStickerTray && (
          <ChatStickerPanel
            customStickers={customStickers}
            onInsertEmojiCode={(code) => {
              lastActivityAtRef.current = Date.now();
              setInput((prev) => `${prev}${code}`);
            }}
            onSendSticker={handleSendSticker}
            onUpdateCustomStickers={onUpdateCustomStickers}
          />
        )}

        {/* + Action Tray (WeChat Square Tiles + Album Photo + Weather Share + Load Phone Inspection) */}
        {showPlusTray && (
          <div className="mt-2.5 pt-2.5 border-t border-zinc-200 grid grid-cols-4 gap-2">
            {[
              {
                id: 'album_photo' as const,
                label: '从相册上传',
                icon: <ImageIcon className="w-5 h-5" />,
              },
              {
                id: 'camera_shutter' as const,
                label: '随手拍',
                icon: <Camera className="w-5 h-5" />,
              },
              {
                id: 'report' as const,
                label: '我来报备',
                icon: <ClipboardCheck className="w-5 h-5" />,
              },
              {
                id: 'timed_letter' as const,
                label: '上锁信件',
                icon: <Clock className="w-5 h-5" />,
              },
              {
                id: 'weather_share' as const,
                label: '传送天气',
                icon: <CloudSun className="w-5 h-5" />,
              },
              {
                id: 'location' as const,
                label: '位置与拍照',
                icon: <MapPin className="w-5 h-5" />,
              },
              {
                id: 'transfer' as const,
                label: '转账',
                icon: <ArrowLeftRight className="w-5 h-5" />,
              },
              {
                id: 'red_packet' as const,
                label: '发红包',
                icon: <Gift className="w-5 h-5" />,
              },
              ...(loadPhoneUnlocked && onOpenLoadPhone
                ? [
                    {
                      id: 'load_phone' as const,
                      label: '查手机',
                      icon: <Smartphone className="w-5 h-5 text-emerald-600" />,
                    },
                  ]
                : []),
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'album_photo') {
                    setShowPlusTray(false);
                    setAlbumDraftPhotos([]);
                    setShowAlbumUploadModal(true);
                  } else if (item.id === 'weather_share') {
                    void handleSendWeatherShare();
                  } else if (item.id === 'load_phone') {
                    setShowPlusTray(false);
                    onOpenLoadPhone?.();
                  } else {
                    setActiveModal(item.id);
                    setShowPlusTray(false);
                  }
                }}
                className="aspect-square flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 text-zinc-700 transition-colors"
              >
                {item.icon}
                <span className="text-[10.5px] font-semibold text-zinc-700">{item.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      )}

      {/* Multi-Character Group Chat Thread & Composer */}
      {viewMode === 'thread' && activeContact === 'group' && (
        <div className="flex-1 flex flex-col overflow-hidden relative z-10">
          <div
            style={wallpaperStyle}
            className="flex-1 overflow-y-auto px-3 py-3 space-y-3 phone-scroll"
          >
            {groupChatMessages.map((gm) => {
              const isMe = gm.senderType === 'user' || gm.characterId === 'user';
              const senderChar = characters.find((c) => c.id === gm.characterId);
              const senderAvatar = isMe
                ? userPersona.avatar
                : gm.senderAvatar || senderChar?.avatar || activeCharacter.avatar;
              return (
                <div
                  key={gm.id}
                  className={`flex items-start gap-2.5 ${isMe ? 'flex-row-reverse' : ''}`}
                >
                  <AvatarImg
                    src={senderAvatar}
                    name={gm.senderName}
                    sizeClass="w-8 h-8"
                    roundedClass="rounded-full"
                  />
                  <div className={`max-w-[74%] flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                    {!isMe && (
                      <span className="text-[10.5px] font-bold text-zinc-500 mb-0.5 px-1">
                        {gm.senderName}
                      </span>
                    )}
                    <div
                      className={`text-left text-[13px] font-medium leading-[1.48] whitespace-pre-wrap break-words ${
                        isMe ? userBubbleClass : charBubbleClass
                      }`}
                    >
                      {gm.text}
                    </div>
                  </div>
                </div>
              );
            })}
            {isGroupReplying && (
              <div className="text-[11px] text-zinc-400 px-2">Load / 左见 / 林创 正在打字…</div>
            )}
            <div ref={groupEndRef} />
          </div>

          {groupError && (
            <div className="px-3 py-1.5 bg-rose-50 border-t border-rose-200 text-xs text-rose-700 flex items-center justify-between">
              <span className="truncate">{groupError}</span>
              <button type="button" onClick={() => setGroupError('')} className="p-0.5">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="relative z-20 px-2.5 py-2 shrink-0 border-t bg-white/95 border-zinc-200 flex items-end gap-2">
            <textarea
              rows={1}
              value={groupInput}
              onChange={(e) => setGroupInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSendGroupMessage();
                }
              }}
              placeholder={`在${displayGroupName}里说点什么…`}
              className="flex-1 min-h-[38px] max-h-[96px] px-3.5 py-2 border rounded-[20px] text-sm resize-none focus:outline-none bg-zinc-100 border-zinc-200 text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:bg-white"
            />
            <button
              type="button"
              disabled={!groupInput.trim() || isGroupReplying}
              onClick={() => void handleSendGroupMessage()}
              className="h-[38px] px-3.5 rounded-[20px] disabled:opacity-50 text-xs font-bold flex items-center gap-1 shrink-0 whitespace-nowrap transition-colors bg-zinc-900 hover:bg-zinc-800 text-white"
            >
              <Send className="w-3.5 h-3.5" />
              <span>发送</span>
            </button>
          </div>
        </div>
      )}

      {/* Interactive Card Modals */}
      {(activeModal === 'transfer' || activeModal === 'red_packet') && (
        <PaymentTicketModal
          mode={activeModal}
          recipientName={displayCharName}
          balance={walletBalance}
          familyCardBound={Boolean(familyCard?.bound)}
          familyCardRemaining={
            familyCard
              ? Math.max(0, familyCard.monthlyLimit - familyCard.monthlySpent)
              : 0
          }
          familyCardOwnerName={displayCharName}
          allowFamilyCard={false}
          extraCards={extraCards}
          onAddExtraCard={onAddExtraCard}
          onTopUpBalance={() => onUpdateBalance(walletBalance + 2000)}
          onClose={() => setActiveModal(null)}
          onConfirm={(payload, usedFamily) => handleSendCard(payload, true, usedFamily)}
        />
      )}

      {checkinAsk && (
        <CheckinAskModal
          recipientName={displayCharName}
          reason={checkinAsk.reason}
          onConfirmReport={() => {
            setLastCheckinReason(checkinAsk.reason || '');
            setCheckinAsk(null);
            setActiveModal('report');
          }}
          onRefuseReport={() => {
            setCheckinAsk(null);
            const refuseEvt: ChatMessage = {
              id: `evt_refuse_${Date.now()}`,
              characterId: activeCharacter.id,
              sender: 'system_event',
              text: `${userPersona.name} 拒绝了 ${displayCharName} 的报备要求`,
              timestamp: Date.now(),
            };
            const next = [...allMessages, refuseEvt];
            onUpdateMessages(next);
            void requestCharacterReply(
              next,
              '[你向对方要报备，但对方直接点击了“不要”，明确拒绝给你报备！请立刻微怒又敏锐地质问他为什么不肯报备、在瞒着你干什么或和谁在一起。]'
            );
          }}
        />
      )}

      {activeModal === 'report' && (
        <DailyReportModal
          recipientName={displayCharName}
          promptHint={lastCheckinReason}
          engine={engine}
          onClose={() => setActiveModal(null)}
          onConfirm={async (payload, meta) => {
            const next = await handleSendCard(payload, false);
            if (!isTyping && next) {
              if (meta?.isTextOnly) {
                await requestCharacterReply(
                  next,
                  '[用户拒绝了拍照要求，只发了一段文字报备给你。你有点小生气，质问他为什么不拍照报备、是不是在敷衍你！]'
                );
              } else {
                await requestCharacterReply(
                  next,
                  `[用户发来了拍照报备并通过了你的审查（你的评语：${meta?.reviewReason || '过关'}），请自然回应一句。]`
                );
              }
            }
          }}
        />
      )}

      {activeModal === 'timed_letter' && (
        <TimedLetterModal
          recipientName={displayCharName}
          onClose={() => setActiveModal(null)}
          onConfirm={(payload) => handleSendCard(payload, true)}
          onRequestCharLetter={handleRequestCharLetter}
        />
      )}

      {activeModal === 'location' && (
        <LocationShareModal
          gpsLocation={gpsLocation}
          onClose={() => setActiveModal(null)}
          onConfirm={(payload) => handleSendCard(payload, true)}
        />
      )}

      {activeModal === 'camera_shutter' && (
        <QuickCameraModal
          recipientName={displayCharName}
          onClose={() => setActiveModal(null)}
          onSendPhoto={async (dataUrl, caption) => {
            await handleSendCard(
              {
                kind: 'report',
                reportCategory: '照片报备',
                reportDetail: caption || '刚按下快门随手拍了一张发给你。',
                reportImage: dataUrl,
              },
              true
            );
          }}
        />
      )}

      {/* Chat Wallpaper Picker Modal */}
      {showWallpaperModal && onUpdateChatWallpaper && (
        <div className="absolute inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-[324px] rounded-[28px] bg-white border border-zinc-200 p-4 shadow-2xl space-y-3.5 animate-bubble-pop text-zinc-900">
            <div className="flex items-center justify-between">
              <div className="text-sm font-bold text-zinc-900">自由更换聊天背景</div>
              <button
                type="button"
                onClick={() => setShowWallpaperModal(false)}
                className="p-1 text-zinc-400 hover:text-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {CHAT_WALLPAPER_PRESETS.map((preset) => {
                const selected = chatWallpaper === preset.value;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      onUpdateChatWallpaper(preset.value);
                      setShowWallpaperModal(false);
                    }}
                    className={`rounded-2xl p-1.5 border text-center transition-all ${
                      selected
                        ? 'border-zinc-900 bg-[#F4F5F7] ring-1 ring-zinc-900'
                        : 'border-zinc-200 hover:border-zinc-400'
                    }`}
                  >
                    <div
                      className="w-full aspect-square rounded-xl overflow-hidden border border-zinc-200 mb-1"
                      style={
                        preset.value
                          ? preset.value.includes('gradient')
                            ? { background: preset.value }
                            : {
                                backgroundImage: `url(${preset.value})`,
                                backgroundSize: 'cover',
                                backgroundPosition: 'center',
                              }
                          : { background: '#F4F5F7' }
                      }
                    />
                    <span className="text-[10.5px] font-semibold text-zinc-700 block truncate">
                      {preset.label}
                    </span>
                  </button>
                );
              })}
            </div>

            <input
              ref={wallpaperInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const dataUrl = await compressImageFile(file, 720, 0.85);
                if (dataUrl) {
                  onUpdateChatWallpaper(dataUrl);
                  setShowWallpaperModal(false);
                }
              }}
            />

            <button
              type="button"
              onClick={() => wallpaperInputRef.current?.click()}
              className="w-full h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>从相册自定义上传壁纸</span>
            </button>
          </div>
        </div>
      )}

      {/* Unidirectional Remark Modal: User can ONLY edit Load's remark; can request screenshot of Load's remark for user */}
      {showRemarkModal && activeContact === 'character' && (
        <div
          onClick={() => setShowRemarkModal(false)}
          className="absolute inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[315px] rounded-[26px] bg-white text-zinc-900 border border-zinc-200 p-4 shadow-2xl space-y-3.5 animate-bubble-pop"
          >
            <div className="flex items-center justify-between">
              <div className="text-sm font-bold text-zinc-900">修改备注</div>
              <button
                type="button"
                onClick={() => setShowRemarkModal(false)}
                className="p-1 text-zinc-400 hover:text-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-zinc-600">
                我给 {activeCharacter.name} 的备注名（留空则用原名）
              </label>
              <input
                type="text"
                value={draftCharRemark}
                onChange={(e) => setDraftCharRemark(e.target.value)}
                placeholder="例如：专属程序男友 / 小黑猫"
                className="w-full h-10 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400 focus:bg-white"
              />
            </div>

            <div className="rounded-xl bg-[#F7F8FA] border border-zinc-200/80 p-3 space-y-2">
              <div className="text-[11px] font-semibold text-zinc-700">
                {activeCharacter.name} 对我的备注
              </div>
              <p className="text-[11px] text-zinc-500 leading-relaxed">
                只有 {activeCharacter.name} 本人可以修改对你的备注，你无法直接更改或偷看。想知道的话可以让他截图发你。
              </p>
              <button
                type="button"
                disabled={isTyping}
                onClick={() => {
                  setShowRemarkModal(false);
                  const askText = `你微信里给我的备注是什么呀？截个图发我看看嘛。`;
                  const userMsg: ChatMessage = {
                    id: `msg_${Date.now()}`,
                    characterId: activeCharacter.id,
                    sender: 'user',
                    text: askText,
                    timestamp: Date.now(),
                  };
                  const nextMsgs = [...allMessages, userMsg];
                  onUpdateMessages(nextMsgs);
                  playWechatSendChime();
                  onUserReplied?.(askText);
                  void requestCharacterReply(nextMsgs);
                }}
                className="w-full h-9 rounded-xl bg-amber-50 hover:bg-amber-100 disabled:opacity-50 border border-amber-200 text-amber-700 text-[11.5px] font-bold transition-colors"
              >
                让 {activeCharacter.name} 截图给我看备注
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowRemarkModal(false)}
                className="h-10 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-zinc-700 text-xs font-semibold"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateCharacterRemark?.(activeCharacter.id, draftCharRemark.trim());
                  setShowRemarkModal(false);
                }}
                className="h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold"
              >
                保存备注
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Own Nudge Modal (Long-press own avatar) */}
      {showNudgeModal && (
        <div
          onClick={() => setShowNudgeModal(false)}
          className="absolute inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[310px] rounded-[26px] bg-white text-zinc-900 border border-zinc-200 p-4 shadow-2xl space-y-3.5 animate-bubble-pop"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-sm font-bold text-zinc-900">
                <Hand className="w-4 h-4 text-amber-500" />
                <span>自定义我的拍一拍</span>
              </div>
              <button
                type="button"
                onClick={() => setShowNudgeModal(false)}
                className="p-1 text-zinc-400 hover:text-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[11px] text-zinc-500 leading-relaxed">
              双击头像即可拍一拍。你只能修改自己的拍一拍文案，{displayCharName} 也无法修改你的设置。
            </p>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-zinc-600">
                朋友拍了拍我 ______
              </label>
              <input
                type="text"
                maxLength={24}
                value={draftUserNudge}
                onChange={(e) => setDraftUserNudge(e.target.value)}
                placeholder="例如：的脑袋说别熬夜 / 的小手"
                className="w-full h-10 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400 focus:bg-white"
              />
            </div>
            <div className="text-[11px] text-zinc-500 bg-zinc-50 border border-zinc-200/80 rounded-xl px-3 py-2">
              预览：{displayCharName} 拍了拍你{draftUserNudge.trim() ? ` ${draftUserNudge.trim()}` : ''}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setShowNudgeModal(false)}
                className="h-10 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-semibold"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  const clean = draftUserNudge.trim();
                  setUserNudgeText(clean);
                  try {
                    localStorage.setItem('xiaoshouji_user_nudge_v1', clean);
                  } catch {
                    // ignore
                  }
                  setShowNudgeModal(false);
                }}
                className="h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold"
              >
                保存
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Album Photo Upload Modal (Backdrop click does NOT dismiss; only closes after sending or explicit cancel) */}
      {showAlbumUploadModal && (
        <div className="absolute inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[316px] rounded-[26px] bg-white text-zinc-900 border border-zinc-200 p-4 shadow-2xl space-y-3.5 animate-bubble-pop"
          >
            <div className="flex items-center justify-between">
              <div className="text-sm font-extrabold text-zinc-900">从相册上传照片</div>
              <button
                type="button"
                onClick={() => {
                  setAlbumDraftPhotos([]);
                  setShowAlbumUploadModal(false);
                }}
                aria-label="取消上传"
                className="p-1 text-zinc-400 hover:text-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {albumDraftPhotos.length > 0 ? (
              <div className="grid grid-cols-3 gap-2">
                {albumDraftPhotos.map((imgUrl, idx) => (
                  <div
                    key={idx}
                    className="relative aspect-square rounded-xl overflow-hidden border border-zinc-200 bg-zinc-100"
                  >
                    <img
                      src={imgUrl}
                      alt={`待发送照片 ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setAlbumDraftPhotos((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label="移除该照片"
                      className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/65 text-white flex items-center justify-center"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
                {albumDraftPhotos.length < 3 && (
                  <button
                    type="button"
                    onClick={() => userPhotoInputRef.current?.click()}
                    className="aspect-square rounded-xl border border-dashed border-zinc-300 bg-zinc-50 hover:bg-zinc-100 text-zinc-500 flex flex-col items-center justify-center gap-1 text-[11px] font-semibold"
                  >
                    <Plus className="w-4 h-4" />
                    <span>继续添加</span>
                  </button>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => userPhotoInputRef.current?.click()}
                className="w-full h-28 rounded-2xl border border-dashed border-zinc-300 bg-zinc-50 hover:bg-zinc-100 text-zinc-600 flex flex-col items-center justify-center gap-1.5 text-xs font-bold"
              >
                <ImageIcon className="w-6 h-6 text-zinc-400" />
                <span>选择手机相册图片（最多 3 张）</span>
              </button>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => userPhotoInputRef.current?.click()}
                className="h-10 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-bold"
              >
                {albumDraftPhotos.length > 0 ? '重选/添加' : '挑选照片'}
              </button>
              <button
                type="button"
                disabled={albumDraftPhotos.length === 0}
                onClick={handleConfirmSendAlbumPhotos}
                className="h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-white text-xs font-extrabold"
              >
                发送照片 ({albumDraftPhotos.length})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Receipt Claim Confirmation Popup ("确认收款" -> "我已经收款") */}
      {claimConfirmMsg && claimConfirmMsg.card && (
        <div
          onClick={() => setClaimConfirmMsg(null)}
          className="absolute inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[300px] rounded-[28px] bg-white text-zinc-900 border border-zinc-200 p-5 shadow-2xl space-y-4 text-center animate-bubble-pop"
          >
            <div className="w-12 h-12 rounded-2xl bg-zinc-100 border border-zinc-300 text-zinc-700 mx-auto flex items-center justify-center">
              <ArrowLeftRight className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <div className="text-xs font-bold text-zinc-500">
                来自 {displayCharName} 的
                {claimConfirmMsg.card.kind === 'red_packet'
                  ? '红包'
                  : claimConfirmMsg.card.kind === 'shop_gift'
                  ? '礼物订单'
                  : claimConfirmMsg.card.kind === 'takeout_gift'
                  ? '外卖订单'
                  : '转账'}
              </div>
              <div className="text-2xl font-black text-zinc-900 tabular-nums">
                {currencyConfig?.symbol || '¥'}
                {(
                  claimConfirmMsg.card.amount ??
                  claimConfirmMsg.card.productPrice ??
                  claimConfirmMsg.card.takeoutPrice ??
                  0
                ).toFixed(2)}
              </div>
              <p className="text-xs text-zinc-500">
                {claimConfirmMsg.card.note ||
                  claimConfirmMsg.card.productName ||
                  claimConfirmMsg.card.takeoutFoodTitle ||
                  '点击下方按钮完成收款'}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setClaimConfirmMsg(null)}
                className="h-10 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-bold"
              >
                暂不收款
              </button>
              <button
                type="button"
                onClick={handleConfirmClaimCard}
                className="h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-extrabold"
              >
                确认收款
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmed Receipt Toast ("我已经收款") */}
      {receiptToast && (
        <div className="pointer-events-none absolute top-[112px] inset-x-4 z-50 flex justify-center">
          <div className="px-4 py-2 rounded-full bg-zinc-100 border border-zinc-300 text-zinc-800 text-xs font-bold shadow-md flex items-center gap-1.5 animate-bubble-pop">
            <Check className="w-3.5 h-3.5 text-zinc-600" />
            <span>{receiptToast}</span>
          </div>
        </div>
      )}

      {/* WeChat "我的名片" Modal (Name & WeChat ID live here) */}
      {showMyCardModal && (
        <div
          onClick={() => setShowMyCardModal(false)}
          className="absolute inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[318px] rounded-[26px] bg-white text-zinc-900 border border-zinc-200 p-4.5 shadow-2xl space-y-3.5 animate-bubble-pop"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold text-zinc-900">我的名片</span>
              <button
                type="button"
                onClick={() => setShowMyCardModal(false)}
                className="p-1 text-zinc-400 hover:text-zinc-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-zinc-50 border border-zinc-200 p-3.5 flex items-center gap-3">
              <button
                type="button"
                onClick={() => profileAvatarInputRef.current?.click()}
                className="relative group shrink-0 rounded-xl overflow-hidden focus:outline-none"
                title="点击更换头像"
              >
                <AvatarImg
                  src={draftPersonaAvatar}
                  name={draftPersonaName || '用户'}
                  sizeClass="w-12 h-12"
                  roundedClass="rounded-xl"
                />
                <span className="absolute inset-x-0 bottom-0 bg-black/55 text-white text-[9px] font-bold py-0.5 text-center">
                  换头像
                </span>
              </button>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-extrabold text-zinc-900 truncate">
                  {draftPersonaName || '用户'}
                </div>
                <div className="text-[11px] text-zinc-500 truncate mt-0.5">
                  微信号：{draftPersonaWechatId || 'load_user'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => profileAvatarInputRef.current?.click()}
                className="px-2.5 py-1.5 rounded-xl bg-white border border-zinc-200 text-[11px] font-bold text-zinc-700 hover:bg-zinc-100 shrink-0"
              >
                更换头像
              </button>
            </div>

            <div className="space-y-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-zinc-500">名字</label>
                <input
                  type="text"
                  value={draftPersonaName}
                  onChange={(e) => {
                    const nextName = e.target.value;
                    setDraftPersonaName(nextName);
                    onUpdateUserPersona({
                      ...userPersona,
                      name: nextName.trim() || '用户',
                      updatedAt: Date.now(),
                    });
                  }}
                  placeholder="输入名字"
                  className="w-full h-10 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs font-semibold text-zinc-900 focus:outline-none focus:border-zinc-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-zinc-500">微信号</label>
                <input
                  type="text"
                  value={draftPersonaWechatId}
                  onChange={(e) => {
                    const nextId = e.target.value.replace(/\s+/g, '');
                    setDraftPersonaWechatId(nextId);
                    onUpdateUserPersona({
                      ...userPersona,
                      wechatId: nextId.trim() || 'load_user',
                      updatedAt: Date.now(),
                    });
                  }}
                  placeholder="输入微信号"
                  className="w-full h-10 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs font-semibold text-zinc-900 focus:outline-none focus:border-zinc-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-zinc-500">简介</label>
                <textarea
                  rows={2}
                  value={draftPersonaDescription}
                  onChange={(e) => {
                    const nextDesc = e.target.value;
                    setDraftPersonaDescription(nextDesc);
                    onUpdateUserPersona({
                      ...userPersona,
                      description: nextDesc,
                      updatedAt: Date.now(),
                    });
                  }}
                  placeholder="填写个人简介"
                  className="w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs font-medium text-zinc-900 focus:outline-none focus:border-zinc-500 resize-none"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowMyCardModal(false)}
              className="w-full h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold"
            >
              完成
            </button>
          </div>
        </div>
      )}

      {/* Missed Call Redial Confirmation Modal */}
      {pendingRedialMode && (
        <div
          onClick={() => setPendingRedialMode(null)}
          className="absolute inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[292px] rounded-[24px] bg-white text-zinc-900 border border-zinc-200 p-4.5 shadow-2xl space-y-3.5 animate-bubble-pop"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-zinc-100 text-zinc-900 flex items-center justify-center shrink-0">
                {pendingRedialMode === 'video' ? (
                  <Video className="w-4 h-4" />
                ) : (
                  <Phone className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-zinc-900">要重新拨号吗？</div>
                <div className="text-[11px] text-zinc-500 mt-0.5">
                  回拨给 {displayCharName} 的{pendingRedialMode === 'video' ? '视频通话' : '语音通话'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPendingRedialMode(null)}
                className="h-9 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-bold"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetMode = pendingRedialMode;
                  setPendingRedialMode(null);
                  unlockVoicePlayback();
                  onStartCall?.(targetMode);
                }}
                className="h-9 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold"
              >
                重新拨号
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Group Chat Custom Avatar & Name Modal */}
      {showGroupEditModal && (
        <div
          onClick={() => setShowGroupEditModal(false)}
          className="absolute inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[310px] rounded-[24px] bg-white text-zinc-900 border border-zinc-200 p-4.5 shadow-2xl space-y-3.5 animate-bubble-pop"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold text-zinc-900">自定义群聊资料</span>
              <button
                type="button"
                onClick={() => setShowGroupEditModal(false)}
                className="p-1 text-zinc-400 hover:text-zinc-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <input
              ref={groupAvatarInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                try {
                  const dataUrl = await compressImageFile(file, 360, 0.84);
                  setDraftGroupAvatar(dataUrl);
                } catch {
                  // ignore image read errors
                }
              }}
            />

            <div className="rounded-2xl bg-zinc-50 border border-zinc-200 p-3 flex items-center gap-3">
              {draftGroupAvatar ? (
                <img
                  src={draftGroupAvatar}
                  alt={draftGroupName || '群头像'}
                  className="w-12 h-12 rounded-2xl object-cover border border-zinc-200 shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-2xl bg-zinc-100 border border-zinc-200 p-1 grid grid-cols-2 gap-0.5 shrink-0 overflow-hidden">
                  {characters.slice(0, 3).map((c) => (
                    <img
                      key={c.id}
                      src={c.avatar}
                      alt={c.name}
                      className="w-full h-full object-cover rounded-[5px]"
                    />
                  ))}
                  <div className="w-full h-full rounded-[5px] bg-zinc-200 flex items-center justify-center text-[9px] font-bold text-zinc-600">
                    群
                  </div>
                </div>
              )}
              <div className="min-w-0 flex-1 space-y-1.5">
                <button
                  type="button"
                  onClick={() => groupAvatarInputRef.current?.click()}
                  className="w-full h-8 rounded-xl bg-white border border-zinc-200 hover:bg-zinc-100 text-[11.5px] font-bold text-zinc-800 flex items-center justify-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>上传自定义群头像</span>
                </button>
                {draftGroupAvatar && (
                  <button
                    type="button"
                    onClick={() => setDraftGroupAvatar('')}
                    className="w-full h-7 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-[11px] font-semibold text-zinc-600"
                  >
                    恢复默认拼图头像
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-zinc-500">群聊名称</label>
              <input
                type="text"
                maxLength={24}
                value={draftGroupName}
                onChange={(e) => setDraftGroupName(e.target.value)}
                placeholder="输入群聊名称"
                className="w-full h-10 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs font-semibold text-zinc-900 focus:outline-none focus:border-zinc-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => setShowGroupEditModal(false)}
                className="h-9 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-bold"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  const cleanName = draftGroupName.trim() || '相亲相爱一家人';
                  onUpdateGroupChatMeta?.(cleanName, draftGroupAvatar);
                  setShowGroupEditModal(false);
                }}
                className="h-9 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold"
              >
                保存
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
