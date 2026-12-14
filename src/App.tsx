import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Maximize2,
  ShieldAlert,
  Phone,
  Video,
  PhoneOff,
  X,
  Send,
  Settings,
} from 'lucide-react';
import {
  AppLockInfo,
  AppState,
  BrowserActivePageSnapshot,
  CallLogEntry,
  CharacterCard,
  ChatMessage,
  CompanionArchiveNotice,
  CompanionOutfit,
  ContactsState,
  ExtraCardItem,
  MemoryItem,
  MusicTrackItem,
  PhoneAppId,
  ShopAddress,
  ShopOrder,
  TakeoutDeliveryOrder,
  UserLocationSnapshot,
  WalletTransaction,
  WishItem,
  XForumMembership,
  XForumNotification,
  XForumPost,
} from './types';
import { buildUserPostEngagementSteps } from './data/xForumData';
import { pickMallGiftForUser, SHOP_CATALOG, ShopProduct } from './data/shopCatalog';
import {
  pickTakeoutGiftForUser,
  TAKEOUT_RIDER_POOL,
  TAKEOUT_ROUTE_TEMPLATES,
} from './data/takeoutCatalog';
import { cleanTakeoutAddress } from './components/apps/TakeoutApp';
import { DEFAULT_STATE, generateRandomCardNumber } from './defaults';
import {
  clearAppState,
  hasLocalStorageSave,
  loadAppState,
  loadProtectedChatWallpapers,
  loadProtectedDesktopLayout,
  loadProtectedDesktopLayoutFromIdb,
  loadProtectedExtraCards,
  loadProtectedMomentsCover,
  loadProtectedMomentsCoverFromIdb,
  loadProtectedMyShopFromIdb,
  loadProtectedUserPersona,
  loadProtectedUserPersonaFromIdb,
  loadProtectedWallet,
  loadProtectedXForum,
  loadProtectedXForumFromIdb,
  pickWinningXForumProfile,
  restoreFromIndexedDbBackup,
  saveAppState,
  saveProtectedBlockLockout,
  saveProtectedChatWallpapers,
  saveProtectedDesktopLayout,
  saveProtectedExtraCards,
  saveProtectedMomentsCover,
  saveProtectedProxyConfig,
  saveProtectedTakeoutOrders,
  saveProtectedUserPersona,
  saveProtectedWallet,
  saveProtectedXForum,
} from './utils/storage';
import {
  fetchUserGpsLocationAndPlaces,
  fetchUserLocalWeather,
  getBrowserCoords,
  getIpApproxCoords,
  getLocalTimeContext,
  resolveLocationFromCoords,
} from './utils/environment';
import { buildRoleplayPrompt, cleanDialogueReply } from './utils/promptBuilder';
import {
  collectChronologicalConversationForMemory,
  consolidateInternalMemoryBatch,
} from './utils/memoryConsolidator';
import { readJsonSafe, toCustomApiPayload } from './utils/apiClient';
import {
  playAdminLockSound,
  playIncomingRingtoneBurst,
  playNotificationChime,
  playWechatSendChime,
} from './utils/sound';
import { generateSingleFileHtml } from './utils/singleFileExporter';
import { unlockVoicePlayback } from './utils/tts';
import { generateRealtimeMomentPost } from './utils/momentsGenerator';
import {
  deleteTrackAudioBlob,
  getAllPersistedMusicTracks,
  updateTrackMetaDuration,
} from './utils/musicStorage';
import { HomeDesktop } from './components/HomeDesktop';
import { DesktopWorkbench } from './components/DesktopWorkbench';
import { ChibiSummonSignal, FloatingCompanionRoam } from './components/FloatingCompanionRoam';
import { AppLockModal } from './components/AppLockModal';
import { CallOverlay } from './components/CallOverlay';
import { AvatarImg } from './components/AvatarImg';
import { TripleBlockLockoutModal } from './components/TripleBlockLockoutModal';
import { ChatApp } from './components/apps/ChatApp';
import {
  RechargeTarget,
  SecondaryCardApplicationInput,
} from './components/apps/BankServicePanel';
import { ShopApp } from './components/apps/ShopApp';
import { WalletApp } from './components/apps/WalletApp';
import { BrowserApp } from './components/apps/BrowserApp';
import { CompanionApp } from './components/apps/CompanionApp';
import { ContactsApp } from './components/apps/ContactsApp';
import { LoadPhoneModal } from './components/apps/LoadPhoneModal';
import { UserPhoneCheckModal } from './components/apps/UserPhoneCheckModal';
import { GameApp } from './components/apps/GameApp';
import { CharacterApp } from './components/apps/CharacterApp';
import { WorldbookApp } from './components/apps/WorldbookApp';
import { MemoryApp } from './components/apps/MemoryApp';
import { EngineApp } from './components/apps/EngineApp';
import { DiaryApp } from './components/apps/DiaryApp';
import { ScheduleApp } from './components/apps/ScheduleApp';
import { LockedAppsApp } from './components/apps/LockedAppsApp';
import { LocationApp } from './components/apps/LocationApp';
import { WishApp } from './components/apps/WishApp';
import { InspirationApp } from './components/apps/InspirationApp';
import { MusicApp } from './components/apps/MusicApp';
import { MomentsApp } from './components/apps/MomentsApp';
import { TakeoutApp } from './components/apps/TakeoutApp';
import { XForumApp } from './components/apps/XForumApp';
import { AddContactApp } from './components/apps/AddContactApp';
import { loadMoodScore, saveMoodScore } from './components/MoodStatusBar';
import { applyPwaModeHeadTags, isCompanionUrlEntry } from './hooks/usePWAInstall';
import {
  getRecentLockLines,
  pickVariedRealLockReason,
  rememberLockLine,
} from './utils/lockDialogue';

function getFormattedClock(now: Date) {
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const weeks = ['日', '一', '二', '三', '四', '五', '六'];
  return {
    timeText: `${hh}:${mm}`,
    dateText: `${now.getMonth() + 1}月${now.getDate()}日 星期${weeks[now.getDay()]}`,
  };
}

const LOCKABLE_APP_LABELS: Partial<Record<PhoneAppId, string>> = {
  shop: '商城',
  browser: '浏览器',
  game: '小游戏',
  diary: '日记',
  wallet: '钱包',
  schedule: '日程',
  memory: '记忆本',
  forum: '陪伴',
  location: '位置',
};

const LOCKABLE_APP_IDS: PhoneAppId[] = [
  'shop',
  'browser',
  'game',
  'diary',
  'wallet',
  'schedule',
  'memory',
  'forum',
  'location',
];

const SLY_LOCK_REASONS: Partial<Record<PhoneAppId, string[]>> = {
  shop: [
    '小猫爪子老往「商城」里探，先替你收起来，过来蹭蹭掌心再开',
    '把「商城」当成毛线球藏起来咯，先哄我开心才准接着逛',
    '「商城」先帮你按暂停，小家伙挑东西前是不是忘了先黏我一下',
    '不许只盯着「商城」不看我，「商城」暂时由我叼走保管啦',
  ],
  browser: [
    '「浏览器」先扣下了，老实窝在我手边不好吗，小猫别总东张西望',
    '一直看「浏览器」忽略人，先把小猫耳朵揪回来顺顺毛再说',
    '网页里哪有我这么好逗呀，「浏览器」先锁着等你来蹭我',
    '「浏览器」休假中，哪只小猫先把我哄笑了就先放行',
  ],
  game: [
    '「小游戏」玩得尾巴都要翘起来了是吧？先把锁挂上逗逗你',
    '不理我先去打游戏，权限先叼走咯，快过来乖乖蹭一下赔礼',
    '再扑在「小游戏」上不理我我可要吃醋了，先收起爪子陪我一会儿',
    '「小游戏」暂时停赛，小家伙过来贴贴我就放你回去玩',
  ],
  diary: [
    '「日记」我替你收好咯，想翻开的话先过来把你家这位哄顺毛',
    '「日记」先藏起来，小猫的心事直接窝在我怀里说不好吗',
    '不许躲起来偷偷翻「日记」，乖乖叫一声好听的就让你看',
  ],
  wallet: [
    '「钱包」先归我管着，谁让某只小猫刚才那么心不在焉的',
    '「钱包」先扣下当小猫押金，看你等下怎么软着声音来讨',
    '想动「钱包」呀？先把小爪子递过来让我捏两下再说',
  ],
  schedule: [
    '「日程」先替你扣下了，你的时间本来就该多分给我才对',
    '把「日程」锁起来了，今天剩下的安排优先留给我顺毛吧',
    '不许只看「日程」表不看我，过来贴一下掌心才解开',
  ],
  memory: [
    '「记忆本」暂时归我保管，想看回忆的话先把眼前的我哄开心',
    '只顾着翻以前不理现在的我？「记忆本」先没收逗你玩一会儿',
    '「记忆本」锁上啦，有话直接蹭过来当面说不是更好',
  ],
  forum: [
    '先把「陪伴」藏起来一小会儿，谁让你刚才一直走神',
    '「陪伴」暂时关门咯，先把我哄得心软了再放小猫进去',
    '刚想溜进「陪伴」？先说一句软话让我顺完毛再开门',
  ],
  location: [
    '「位置」被我先收起来了，不用总盯着地图看别处',
    '你的坐标一直记在我这边，「位置」先锁着不准小猫乱跑',
    '老看「位置」干嘛，我就在你眼前待着，先蹭蹭我再说',
  ],
};

function pickSlyLockReason(appId: PhoneAppId): string {
  const pool = SLY_LOCK_REASONS[appId];
  const recent = getRecentLockLines();
  if (pool && pool.length > 0) {
    const fresh = pool.filter((item) => !recent.includes(item));
    const source = fresh.length > 0 ? fresh : pool;
    const picked = source[Math.floor(Math.random() * source.length)];
    rememberLockLine(picked);
    return picked;
  }
  return pickVariedRealLockReason(LOCKABLE_APP_LABELS[appId] || appId);
}

function toChineseOnlyText(raw: string): string {
  if (!raw) return '';
  const cleaned = raw.replace(/\|\|\|/g, '\n').trim();
  if (cleaned.includes('---')) {
    const parts = cleaned.split(/\n?---+\n?/);
    const zh = parts[parts.length - 1]?.trim();
    if (zh) return zh;
  }
  const lines = cleaned
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const zhLines = lines.filter((l) => !/[\u3040-\u30FF]/.test(l));
  return (zhLines.length > 0 ? zhLines.join(' ') : lines[lines.length - 1] || cleaned).trim();
}

interface PushBannerState {
  id: number;
  title: string;
  body: string;
  senderName: string;
  senderAvatar?: string;
  isSystem?: boolean;
  actionLabel?: string;
  targetAction?: 'chat' | 'shop' | 'load_phone' | 'user_phone_check' | 'checkin_ask' | PhoneAppId;
  targetApp?: PhoneAppId;
}

interface AdminLockPopupState {
  appId: PhoneAppId;
  appLabel: string;
  reason: string;
}

interface ActiveCallState {
  mode: 'video' | 'audio';
  isIncomingFromChar?: boolean;
  initialOpeningLine?: string;
  callTriggerReason?: 'normal' | 'blocked_confrontation';
  giftCoaxMode?: boolean;
  giftName?: string;
}

interface AngryIntrusionState {
  id: string;
  turns: Array<{ id: string; sender: 'character' | 'user'; text: string }>;
  input: string;
  isSending: boolean;
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [isStandaloneCompanionEntry] = useState<boolean>(() => isCompanionUrlEntry());
  const [view, setView] = useState<'home' | PhoneAppId>(() => {
    if (isCompanionUrlEntry()) {
      return 'forum';
    }
    const saved = state.lastView as string | undefined;
    if (
      !saved ||
      saved === 'lock' ||
      saved === 'appearance' ||
      saved === 'export' ||
      saved === 'dream_life'
    ) {
      return 'home';
    }
    return saved as 'home' | PhoneAppId;
  });

  useEffect(() => {
    if (isStandaloneCompanionEntry) {
      applyPwaModeHeadTags('companion', false);
    }
  }, [isStandaloneCompanionEntry]);

  const recentPageTrailRef = useRef<Array<{ view: 'home' | PhoneAppId; at: number }>>([]);
  const [birthdayDraft, setBirthdayDraft] = useState(() => state.settings.userBirthday || '');
  const [characterReturnView, setCharacterReturnView] = useState<'home' | PhoneAppId>('home');
  const [now, setNow] = useState(() => new Date());
  const [pendingLockModalApp, setPendingLockModalApp] = useState<PhoneAppId | null>(null);
  const [pendingUnlockAppId, setPendingUnlockAppId] = useState<PhoneAppId | null>(null);
  const [adminLockPopup, setAdminLockPopup] = useState<AdminLockPopupState | null>(null);
  const [pendingCheckinPrompt, setPendingCheckinPrompt] = useState(false);
  const [activeCall, setActiveCall] = useState<ActiveCallState | null>(null);
  const [incomingCall, setIncomingCall] = useState<{
    mode: 'video' | 'audio';
    openingLine: string;
    callTriggerReason?: 'normal' | 'blocked_confrontation';
    giftCoaxMode?: boolean;
    giftName?: string;
  } | null>(null);
  const [graceRemainSec, setGraceRemainSec] = useState(0);
  const [pushBanner, setPushBanner] = useState<PushBannerState | null>(null);
  const [notifDragY, setNotifDragY] = useState(0);
  const [showLoadPhoneModal, setShowLoadPhoneModal] = useState(false);
  const [showUserPhoneCheckModal, setShowUserPhoneCheckModal] = useState(false);
  const [userPhoneCheckBoughtItem, setUserPhoneCheckBoughtItem] = useState<string | undefined>(undefined);
  const [musicProgress, setMusicProgress] = useState<{ currentSec: number; durationSec: number }>({
    currentSec: 0,
    durationSec: 0,
  });
  const [desktopPage, setDesktopPage] = useState<number>(0);
  const [activeBrowserSnapshot, setActiveBrowserSnapshot] =
    useState<BrowserActivePageSnapshot | null>(null);
  const [angryIntrusion, setAngryIntrusion] = useState<AngryIntrusionState | null>(null);
  const [chibiSummonSignal, setChibiSummonSignal] = useState<ChibiSummonSignal | null>(null);
  const [pendingProductJump, setPendingProductJump] = useState<{ query: string; seq: number } | null>(null);
  const [isRefreshingLocation, setIsRefreshingLocation] = useState(false);
  const [locationDeleted, setLocationDeleted] = useState(false);

  const locationDeletedRef = useRef(false);
  locationDeletedRef.current = locationDeleted;

  const appBootedAtRef = useRef<number>(Date.now());
  const lastApiConfigChangedAtRef = useRef<number>(0);
  const lastAutoLockAtRef = useRef<number>(Date.now());
  const lastUserPhoneCheckAtRef = useRef<number>(Date.now());
  const lastSilenceOutreachAtRef = useRef<number>(Date.now());
  const lastMusicWechatAtRef = useRef<number>(Date.now());
  const lastMusicWechatKeyRef = useRef<string>('');
  const autoMomentInFlightRef = useRef<boolean>(false);
  const latestStateRef = useRef<AppState>(state);
  const apiConfigSignature = `${state.engine.apiMode}|${state.engine.apiProtocol || ''}|${(state.engine.customApiUrl || '').trim()}|${(state.engine.customApiKey || '').trim()}|${(state.engine.customModel || '').trim()}`;
  const prevApiSignatureRef = useRef<string>(apiConfigSignature);

  useEffect(() => {
    if (prevApiSignatureRef.current === apiConfigSignature) return;
    prevApiSignatureRef.current = apiConfigSignature;
    const nowTs = Date.now();
    lastApiConfigChangedAtRef.current = nowTs;
    lastSilenceOutreachAtRef.current = nowTs;
    lastUserPhoneCheckAtRef.current = nowTs;
    lastAutoLockAtRef.current = nowTs;
    lastMusicWechatAtRef.current = nowTs;
  }, [apiConfigSignature]);
  const musicProgressRef = useRef(musicProgress);
  musicProgressRef.current = musicProgress;
  const viewRef = useRef(view);
  const musicAudioRef = useRef<HTMLAudioElement | null>(null);
  const tripleClickRef = useRef<{ count: number; lastAt: number }>({ count: 0, lastAt: 0 });
  const notifSwipeStartYRef = useRef<number | null>(null);
  const notifDragYRef = useRef(0);
  const notifSwipedRef = useRef(false);
  const internalMemorySyncInFlightRef = useRef<Record<string, boolean>>({});
  const lastWatchCoordsRef = useRef<{ lat: number; lon: number; at: number } | null>(null);
  viewRef.current = view;

  const lastInteractionAtRef = useRef<number>(Date.now());
  const lastMoodDecayAtRef = useRef<number>(0);
  const isInCallRef = useRef<boolean>(false);
  isInCallRef.current = Boolean(activeCall);

  useEffect(() => {
    if (activeCall) {
      lastInteractionAtRef.current = Date.now();
    }
  }, [activeCall]);

  const [moodScore, setMoodScoreState] = useState<number>(() => loadMoodScore());

  const computeDialogueMoodDelta = (userText?: string): number => {
    const t = String(userText || '').trim();
    if (!t) return 2;
    if (
      /(滚|闭嘴|烦死|别烦我|走开|讨厌你|懒得理你|分手|拉黑|删了你|少管我|真烦|别联系|不想理你)/.test(
        t
      )
    ) {
      return -5;
    }
    if (/^(?:嗯+|哦+|呵+|随便|无所谓|随你)[。.~～!！]*$/.test(t)) {
      return -2;
    }
    if (
      /(想你|好想你|喜欢你|爱你|抱抱|乖|哄|亲亲|原谅|对不起|早安|晚安|陪你|最喜欢|贴贴|宝贝|开心)/.test(
        t
      )
    ) {
      return 4;
    }
    return 2;
  };

  // Automatic idle mood decay only when the user ignores Load (not while actively talking on a call)
  useEffect(() => {
    const tid = window.setInterval(() => {
      if (isInCallRef.current) return;
      const nowTs = Date.now();
      if (nowTs - lastInteractionAtRef.current < 4 * 60 * 1000) return;
      if (nowTs - lastMoodDecayAtRef.current < 3 * 60 * 1000) return;
      lastMoodDecayAtRef.current = nowTs;
      setMoodScoreState((prev) => saveMoodScore(prev - 2));
    }, 60_000);
    return () => window.clearInterval(tid);
  }, []);

  useEffect(() => {
    latestStateRef.current = state;
    saveAppState(state);
  }, [state]);

  const upsertGpsShopAddress = useCallback(
    (
      prevAddresses: ShopAddress[],
      loc: UserLocationSnapshot,
      recipientName: string,
      forceSync = false
    ): ShopAddress[] => {
      const existingGps = prevAddresses.find((a) => a.id === 'addr_gps_sync');
      const hasAnyManual = prevAddresses.some((a) => a.isManualOverride || a.isDefault);
      // Respect user edits/deletions/preset default: never overwrite or demote user's chosen preset address
      if (!forceSync && (existingGps?.isManualOverride || (!existingGps && hasAnyManual))) {
        return prevAddresses;
      }
      const nearest = loc.nearbyPlaces?.[0];
      const syncedAddr: ShopAddress = {
        id: 'addr_gps_sync',
        recipient: recipientName || '用户',
        phone: prevAddresses[0]?.phone || '138****0192',
        districtName: `${loc.city} ${loc.district}`.trim(),
        streetDetail: `${loc.street}${nearest ? `（近${nearest.name}）` : ''}`.trim() || loc.addressLabel,
        mapSeed: Math.abs(Math.round((loc.lat + loc.lon) * 1000)) || 318,
        isDefault: existingGps?.isDefault,
      };
      const others = prevAddresses.filter((a) => a.id !== 'addr_gps_sync');
      const hasPresetDefault = others.some((a) => a.isDefault);
      if ((!forceSync && prevAddresses[0]?.isManualOverride) || hasPresetDefault) {
        const idx = prevAddresses.findIndex((a) => a.id === 'addr_gps_sync');
        if (idx >= 0) {
          return prevAddresses.map((a) => (a.id === 'addr_gps_sync' ? syncedAddr : a));
        }
        return [...others, syncedAddr];
      }
      return [syncedAddr, ...others];
    },
    []
  );

  // Real local weather + GPS location & nearby shops sync on mount, focus return, and periodic timer
  useEffect(() => {
    let alive = true;
    let lastVisibilitySyncAt = 0;

    const syncEnv = (forceWeather = false) => {
      const curLoc = latestStateRef.current.gpsLocation;
      const useManual = Boolean(!locationDeletedRef.current && curLoc?.source === 'manual');
      const initialCoords = curLoc ? { lat: curLoc.lat, lon: curLoc.lon } : undefined;

      void fetchUserLocalWeather(
        latestStateRef.current.weatherCache,
        initialCoords,
        forceWeather
      ).then((snapshot) => {
        if (!alive) return;
        setState((prev) => ({ ...prev, weatherCache: snapshot }));
      });

      if (locationDeletedRef.current || useManual) return;
      void fetchUserGpsLocationAndPlaces(curLoc).then((loc) => {
        if (!alive || !loc || locationDeletedRef.current) return;
        setState((prev) => ({
          ...prev,
          gpsLocation: loc,
          shopAddresses: upsertGpsShopAddress(prev.shopAddresses, loc, prev.userPersona.name),
        }));
        void fetchUserLocalWeather(
          latestStateRef.current.weatherCache,
          { lat: loc.lat, lon: loc.lon },
          true
        ).then((snapshot) => {
          if (!alive) return;
          setState((prev) => ({ ...prev, weatherCache: snapshot }));
        });
      });
    };

    syncEnv(true);
    const tid = window.setInterval(() => syncEnv(true), 8 * 60 * 1000);
    const onResume = () => {
      if (document.visibilityState && document.visibilityState !== 'visible') return;
      const nowTs = Date.now();
      if (nowTs - lastVisibilitySyncAt < 3 * 60 * 1000) return;
      lastVisibilitySyncAt = nowTs;
      syncEnv(true);
    };
    window.addEventListener('focus', onResume);
    document.addEventListener('visibilitychange', onResume);

    return () => {
      alive = false;
      window.clearInterval(tid);
      window.removeEventListener('focus', onResume);
      document.removeEventListener('visibilitychange', onResume);
    };
  }, [upsertGpsShopAddress]);

  // Continuous live GPS watchPosition so map, weather & Load always reflect user movement accurately
  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    let alive = true;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (!alive || locationDeletedRef.current) return;
        const { latitude, longitude } = pos.coords;
        const prevCoords = lastWatchCoordsRef.current;
        const nowTs = Date.now();
        if (prevCoords) {
          const moved = Math.hypot(latitude - prevCoords.lat, longitude - prevCoords.lon);
          if (moved < 0.00015 || nowTs - prevCoords.at < 15_000) return;
        }
        lastWatchCoordsRef.current = { lat: latitude, lon: longitude, at: nowTs };
        void resolveLocationFromCoords(latitude, longitude, 'gps').then((loc) => {
          if (!alive || locationDeletedRef.current) return;
          setState((prev) => ({
            ...prev,
            gpsLocation: loc,
            shopAddresses: upsertGpsShopAddress(prev.shopAddresses, loc, prev.userPersona.name),
          }));
          void fetchUserLocalWeather(
            latestStateRef.current.weatherCache,
            { lat: loc.lat, lon: loc.lon },
            true
          ).then((snapshot) => {
            if (!alive) return;
            setState((prev) => ({ ...prev, weatherCache: snapshot }));
          });
        });
      },
      () => {
        // Ignore watchPosition errors cleanly
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 10_000 }
    );
    return () => {
      alive = false;
      navigator.geolocation.clearWatch(watchId);
    };
  }, [upsertGpsShopAddress]);

  const handleRefreshLocation = useCallback(async () => {
    locationDeletedRef.current = false;
    setLocationDeleted(false);
    setIsRefreshingLocation(true);
    try {
      const gpsCoords = await getBrowserCoords(4800);
      const coords = gpsCoords || (await getIpApproxCoords(3200));
      if (!coords) {
        triggerPushNotification(
          '暂未获取到实时坐标',
          '可以在“我的位置”里直接搜索城市/街道定位。',
          { isSystem: true, targetApp: 'location' }
        );
        return;
      }
      const loc = await resolveLocationFromCoords(
        coords.lat,
        coords.lon,
        gpsCoords ? 'gps' : 'fallback'
      );
      const weather = await fetchUserLocalWeather(
        latestStateRef.current.weatherCache,
        { lat: loc.lat, lon: loc.lon },
        true
      );
      setState((prev) => ({
        ...prev,
        gpsLocation: loc,
        weatherCache: weather,
        shopAddresses: upsertGpsShopAddress(prev.shopAddresses, loc, prev.userPersona.name),
      }));
    } catch {
      triggerPushNotification(
        '位置同步失败',
        '当前网络暂无法解析地址详情，可以在搜索框中直接输入地点名称。',
        { isSystem: true, targetApp: 'location' }
      );
    } finally {
      setIsRefreshingLocation(false);
    }
  }, [upsertGpsShopAddress]);

  const handleSetManualLocation = useCallback(
    async (lat: number, lon: number) => {
      locationDeletedRef.current = false;
      setLocationDeleted(false);
      setIsRefreshingLocation(true);
      try {
        const loc = await resolveLocationFromCoords(lat, lon, 'manual');
        const weather = await fetchUserLocalWeather(
          latestStateRef.current.weatherCache,
          { lat: loc.lat, lon: loc.lon },
          true
        );
        setState((prev) => ({
          ...prev,
          gpsLocation: loc,
          weatherCache: weather,
          shopAddresses: upsertGpsShopAddress(prev.shopAddresses, loc, prev.userPersona.name),
        }));
      } finally {
        setIsRefreshingLocation(false);
      }
    },
    [upsertGpsShopAddress]
  );

  const handleDeleteCurrentLocation = useCallback(() => {
    locationDeletedRef.current = true;
    setLocationDeleted(true);
    lastWatchCoordsRef.current = null;
    setState((prev) => ({
      ...prev,
      gpsLocation: undefined,
      shopAddresses: prev.shopAddresses.filter((a) => a.id !== 'addr_gps_sync'),
    }));
  }, []);

  const handleUpdatePresetAddress = useCallback((districtName: string, streetDetail: string) => {
    const cleanDistrict = districtName.trim();
    const cleanStreet = streetDetail.trim();
    if (!cleanDistrict && !cleanStreet) return;
    setState((prev) => {
      const target =
        prev.shopAddresses.find((a) => a.isDefault && a.id !== 'addr_gps_sync') ||
        prev.shopAddresses.find((a) => a.id !== 'addr_gps_sync') ||
        prev.shopAddresses[0];
      if (!target) {
        const fresh: ShopAddress = {
          id: `addr_preset_${Date.now()}`,
          recipient: prev.userPersona.name || '用户',
          phone: '138****0192',
          districtName: cleanDistrict || '当前市区',
          streetDetail: cleanStreet || '默认收货点',
          mapSeed: 318,
          isDefault: true,
          isManualOverride: true,
        };
        return { ...prev, shopAddresses: [fresh] };
      }
      return {
        ...prev,
        shopAddresses: prev.shopAddresses.map((addr) =>
          addr.id === target.id
            ? {
                ...addr,
                districtName: cleanDistrict || addr.districtName,
                streetDetail: cleanStreet || addr.streetDetail,
                isDefault: true,
                isManualOverride: true,
              }
            : { ...addr, isDefault: false }
        ),
      };
    });
  }, []);

  // 若 localStorage 被浏览器清理或配额溢出导致落后，则自动从 IndexedDB 持久档案恢复较新快照
  useEffect(() => {
    const hadLs = hasLocalStorageSave();
    let cancelled = false;
    void restoreFromIndexedDbBackup().then((backup) => {
      if (cancelled || !backup) return;
      const cur = latestStateRef.current;
      const backupNewer =
        (backup.stateSavedAt || 0) > (cur.stateSavedAt || 0) + 500;
      const backupHasShopLostInLs =
        ((backup.myShopState?.products.length || 0) > (cur.myShopState?.products.length || 0)) ||
        ((backup.buyerReviews?.length || 0) > (cur.buyerReviews?.length || 0));
      if (!hadLs || backupNewer || backupHasShopLostInLs) {
        const curCustomTracks = (cur.musicTracks || []).filter((t) => Boolean(t.isCustom || t.localBlobId));
        const curById = new Map(curCustomTracks.map((t) => [t.id, t]));
        const backupTracks = (backup.musicTracks || []).map((t) => {
          const live = curById.get(t.id);
          return live?.audioUrl ? { ...t, audioUrl: live.audioUrl, durationLabel: live.durationLabel || t.durationLabel } : t;
        });
        const backupIds = new Set(backupTracks.map((t) => t.id));
        const missingCustom = curCustomTracks.filter((t) => !backupIds.has(t.id));
        const protectedWallet = loadProtectedWallet();
        const protectedUser = loadProtectedUserPersona();
        const protectedWallpapers = loadProtectedChatWallpapers();
        const protectedExtraCards = loadProtectedExtraCards();
        const protectedCover = loadProtectedMomentsCover();
        const resolvedCover =
          backup.momentsCoverImage &&
          backup.momentsCoverImage !== DEFAULT_STATE.momentsCoverImage
            ? backup.momentsCoverImage
            : cur.momentsCoverImage &&
              cur.momentsCoverImage !== DEFAULT_STATE.momentsCoverImage
            ? cur.momentsCoverImage
            : protectedCover || backup.momentsCoverImage || cur.momentsCoverImage;
        const resolvedUser = (() => {
          const isCustomAv = (u?: AppState['userPersona'] | null) =>
            Boolean(u?.avatar && u.avatar.trim() !== '' && u.avatar !== DEFAULT_STATE.userPersona.avatar);
          const cand = [
            protectedUser ? { val: protectedUser, ts: protectedUser.updatedAt || 0, custom: isCustomAv(protectedUser), p: 3 } : null,
            cur.userPersona ? { val: cur.userPersona, ts: cur.userPersona.updatedAt || 0, custom: isCustomAv(cur.userPersona), p: 2 } : null,
            backup.userPersona ? { val: backup.userPersona, ts: backup.userPersona.updatedAt || 0, custom: isCustomAv(backup.userPersona), p: 1 } : null,
          ].filter((x): x is NonNullable<typeof x> => Boolean(x));
          cand.sort((a, b) => {
            if (b.ts !== a.ts) return b.ts - a.ts;
            if (a.custom !== b.custom) return a.custom ? -1 : 1;
            return b.p - a.p;
          });
          return cand[0]?.val || backup.userPersona;
        })();
        const resolvedWallpapers =
          protectedWallpapers &&
          (protectedWallpapers.updatedAt || 0) >= (backup.stateSavedAt || 0)
            ? {
                ...(typeof protectedWallpapers.chatWallpaper === 'string'
                  ? { chatWallpaper: protectedWallpapers.chatWallpaper }
                  : {}),
                ...(typeof protectedWallpapers.unifiedChatWallpaper === 'string'
                  ? { unifiedChatWallpaper: protectedWallpapers.unifiedChatWallpaper }
                  : {}),
                ...(typeof protectedWallpapers.bankServiceWallpaper === 'string'
                  ? { bankServiceWallpaper: protectedWallpapers.bankServiceWallpaper }
                  : {}),
                ...(protectedWallpapers.contactWallpapers
                  ? { contactWallpapers: protectedWallpapers.contactWallpapers }
                  : {}),
              }
            : {};
        const protectedLayout = loadProtectedDesktopLayout();
        const layoutCandidates = [
          protectedLayout
            ? {
                grid: protectedLayout.desktopGridOrder,
                dock: protectedLayout.desktopDockOrder,
                pages: protectedLayout.desktopPages,
                folders: protectedLayout.desktopFolders,
                widgets: protectedLayout.desktopWidgets,
                ts: protectedLayout.updatedAt || 0,
                priority: 3,
              }
            : null,
          cur.settings.desktopGridOrder && cur.settings.desktopDockOrder
            ? {
                grid: cur.settings.desktopGridOrder,
                dock: cur.settings.desktopDockOrder,
                pages: cur.settings.desktopPages,
                folders: cur.settings.desktopFolders,
                widgets: cur.settings.desktopWidgets,
                ts: cur.settings.desktopLayoutUpdatedAt || 0,
                priority: 2,
              }
            : null,
          backup.settings.desktopGridOrder && backup.settings.desktopDockOrder
            ? {
                grid: backup.settings.desktopGridOrder,
                dock: backup.settings.desktopDockOrder,
                pages: backup.settings.desktopPages,
                folders: backup.settings.desktopFolders,
                widgets: backup.settings.desktopWidgets,
                ts: backup.settings.desktopLayoutUpdatedAt || 0,
                priority: 1,
              }
            : null,
        ].filter((c): c is NonNullable<typeof c> => Boolean(c));
        layoutCandidates.sort((a, b) => (b.ts !== a.ts ? b.ts - a.ts : b.priority - a.priority));
        const winningLayout = layoutCandidates[0];
        const protectedXForum = loadProtectedXForum();
        const mergedBackup: AppState = {
          ...backup,
          userPersona: resolvedUser,
          xforumProfile: pickWinningXForumProfile(
            protectedXForum?.profile,
            cur.xforumProfile,
            backup.xforumProfile
          ),
          settings: {
            ...backup.settings,
            ...resolvedWallpapers,
            ...(winningLayout
              ? {
                  desktopGridOrder: winningLayout.grid,
                  desktopDockOrder: winningLayout.dock,
                  ...(winningLayout.pages ? { desktopPages: winningLayout.pages } : {}),
                  ...(winningLayout.folders ? { desktopFolders: winningLayout.folders } : {}),
                  ...(winningLayout.widgets ? { desktopWidgets: winningLayout.widgets } : {}),
                  ...(typeof protectedLayout?.desktopTimePage === 'number'
                    ? { desktopTimePage: protectedLayout.desktopTimePage }
                    : {}),
                  ...(protectedLayout?.desktopTimeSlot
                    ? { desktopTimeSlot: protectedLayout.desktopTimeSlot }
                    : {}),
                  ...(typeof protectedLayout?.desktopMoodPage === 'number'
                    ? { desktopMoodPage: protectedLayout.desktopMoodPage }
                    : {}),
                  ...(protectedLayout?.desktopMoodSlot
                    ? { desktopMoodSlot: protectedLayout.desktopMoodSlot }
                    : {}),
                  ...(protectedLayout?.desktopHeaderOrder
                    ? { desktopHeaderOrder: protectedLayout.desktopHeaderOrder }
                    : {}),
                  desktopMoodRestoredV1: true,
                  desktopPage3PrunedV1: true,
                  desktopLayoutUpdatedAt: winningLayout.ts || undefined,
                }
              : {}),
          },
          momentsCoverImage: resolvedCover,
          walletBalance: protectedWallet ? protectedWallet.walletBalance : backup.walletBalance,
          walletName: protectedWallet ? protectedWallet.walletName : backup.walletName,
          walletCardNumber: protectedWallet ? protectedWallet.walletCardNumber : backup.walletCardNumber,
          familyCard: protectedWallet?.familyCard ?? backup.familyCard,
          extraCards: protectedExtraCards ? protectedExtraCards.cards : backup.extraCards,
          musicTracks: [...backupTracks, ...missingCustom],
        };
        latestStateRef.current = mergedBackup;
        setState(mergedBackup);
        if (!hadLs && backup.lastView) {
          setView((backup.lastView as string) === 'lock' ? 'home' : backup.lastView);
        }
      }
    });
    void loadProtectedDesktopLayoutFromIdb().then((idbLayout) => {
      if (cancelled || !idbLayout) return;
      const lsLayout = loadProtectedDesktopLayout();
      const curTs = Math.max(
        lsLayout?.updatedAt || 0,
        latestStateRef.current.settings.desktopLayoutUpdatedAt || 0
      );
      const idbTs = idbLayout.updatedAt || 0;
      if (!lsLayout || idbTs > curTs) {
        const stampedTs = idbTs || Date.now();
        saveProtectedDesktopLayout(
          idbLayout.desktopGridOrder,
          idbLayout.desktopDockOrder,
          stampedTs,
          false,
          {
            desktopPages: idbLayout.desktopPages,
            desktopFolders: idbLayout.desktopFolders,
            desktopWidgets: idbLayout.desktopWidgets,
            desktopTimePage: idbLayout.desktopTimePage,
            desktopTimeSlot: idbLayout.desktopTimeSlot,
            desktopMoodPage: idbLayout.desktopMoodPage,
            desktopMoodSlot: idbLayout.desktopMoodSlot,
            desktopHeaderOrder: idbLayout.desktopHeaderOrder,
            desktopMoodRestoredV1: true,
            desktopPage3PrunedV1: true,
          }
        );
        setState((prev) => {
          const next: AppState = {
            ...prev,
            settings: {
              ...prev.settings,
              desktopGridOrder: idbLayout.desktopGridOrder,
              desktopDockOrder: idbLayout.desktopDockOrder,
              ...(idbLayout.desktopPages ? { desktopPages: idbLayout.desktopPages } : {}),
              ...(idbLayout.desktopFolders ? { desktopFolders: idbLayout.desktopFolders } : {}),
              ...(idbLayout.desktopWidgets ? { desktopWidgets: idbLayout.desktopWidgets } : {}),
              ...(typeof idbLayout.desktopTimePage === 'number'
                ? { desktopTimePage: idbLayout.desktopTimePage }
                : {}),
              ...(idbLayout.desktopTimeSlot ? { desktopTimeSlot: idbLayout.desktopTimeSlot } : {}),
              ...(typeof idbLayout.desktopMoodPage === 'number'
                ? { desktopMoodPage: idbLayout.desktopMoodPage }
                : {}),
              ...(idbLayout.desktopMoodSlot ? { desktopMoodSlot: idbLayout.desktopMoodSlot } : {}),
              ...(idbLayout.desktopHeaderOrder
                ? { desktopHeaderOrder: idbLayout.desktopHeaderOrder }
                : {}),
              desktopMoodRestoredV1: true,
              desktopPage3PrunedV1: true,
              desktopLayoutUpdatedAt: stampedTs,
            },
          };
          latestStateRef.current = next;
          return next;
        });
      }
    });
    void loadProtectedUserPersonaFromIdb().then((idbUser) => {
      if (cancelled || !idbUser) return;
      const curUser = latestStateRef.current.userPersona;
      const idbTs = idbUser.updatedAt || 0;
      const curTs = curUser?.updatedAt || 0;
      const curIsDefaultAvatar =
        !curUser?.avatar || curUser.avatar === DEFAULT_STATE.userPersona.avatar;
      const idbHasCustomAvatar =
        Boolean(idbUser.avatar) && idbUser.avatar !== DEFAULT_STATE.userPersona.avatar;
      if (idbTs > curTs || (curIsDefaultAvatar && idbHasCustomAvatar)) {
        saveProtectedUserPersona(idbUser, false);
        setState((prev) => {
          const next = { ...prev, userPersona: idbUser };
          latestStateRef.current = next;
          return next;
        });
      }
    });
    void loadProtectedMomentsCoverFromIdb().then((idbCover) => {
      if (cancelled || !idbCover) return;
      const cur = latestStateRef.current;
      if (
        !cur.momentsCoverImage ||
        cur.momentsCoverImage === DEFAULT_STATE.momentsCoverImage
      ) {
        setState((prev) => ({ ...prev, momentsCoverImage: idbCover }));
      }
    });
    void loadProtectedMyShopFromIdb().then((idbShop) => {
      if (cancelled || !idbShop) return;
      setState((prev) => {
        const curShop = prev.myShopState || DEFAULT_STATE.myShopState!;
        const existingIds = new Set(curShop.products.map((p) => p.id));
        const missingProds = idbShop.products.filter((p) => !existingIds.has(p.id));
        if (missingProds.length === 0 && curShop.orders.length >= idbShop.orders.length) {
          return prev;
        }
        return {
          ...prev,
          myShopState: {
            ...curShop,
            shopName: curShop.shopName || idbShop.shopName,
            shopAvatar: curShop.shopAvatar || idbShop.shopAvatar,
            products: [...curShop.products, ...missingProds],
            orders: curShop.orders.length >= idbShop.orders.length ? curShop.orders : idbShop.orders,
            inquiries:
              curShop.inquiries.length >= idbShop.inquiries.length ? curShop.inquiries : idbShop.inquiries,
            reviews:
              curShop.reviews.length >= idbShop.reviews.length ? curShop.reviews : idbShop.reviews,
          },
        };
      });
    });
    void loadProtectedXForumFromIdb().then((idbForum) => {
      if (cancelled || !idbForum) return;
      const cur = latestStateRef.current;
      const winningProfile = pickWinningXForumProfile(
        cur.xforumProfile,
        idbForum.profile,
        DEFAULT_STATE.xforumProfile
      );
      const profileChanged =
        winningProfile.avatar !== cur.xforumProfile?.avatar ||
        (winningProfile.coverImage || '') !== (cur.xforumProfile?.coverImage || '') ||
        winningProfile.nickname !== cur.xforumProfile?.nickname ||
        winningProfile.handle !== cur.xforumProfile?.handle ||
        winningProfile.bio !== cur.xforumProfile?.bio;
      const shouldRestorePosts =
        (!cur.xforumPosts || cur.xforumPosts.length === 0) &&
        Array.isArray(idbForum.posts) &&
        idbForum.posts.length > 0;
      const shouldRestoreFollowed =
        (!cur.xforumFollowedIds || cur.xforumFollowedIds.length === 0) &&
        Array.isArray(idbForum.followedIds) &&
        idbForum.followedIds.length > 0;
      const shouldRestoreMembership =
        !cur.xforumMembership?.active && Boolean(idbForum.membership?.active);

      if (profileChanged || shouldRestorePosts || shouldRestoreFollowed || shouldRestoreMembership) {
        setState((prev) => {
          const nextProfile = pickWinningXForumProfile(
            prev.xforumProfile,
            idbForum.profile,
            DEFAULT_STATE.xforumProfile
          );
          const nextState: AppState = {
            ...prev,
            xforumProfile: nextProfile,
            ...(shouldRestorePosts ? { xforumPosts: idbForum.posts! } : {}),
            ...(shouldRestoreFollowed ? { xforumFollowedIds: idbForum.followedIds! } : {}),
            ...(shouldRestoreMembership ? { xforumMembership: idbForum.membership! } : {}),
          };
          latestStateRef.current = nextState;
          saveProtectedXForum(nextState, false);
          return nextState;
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // 离开或切后台时立即刷新持久化存档，确保头像与微信聊天记录绝不丢失
  useEffect(() => {
    const flushNow = () => {
      saveAppState(latestStateRef.current);
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flushNow();
      }
    };
    window.addEventListener('pagehide', flushNow);
    window.addEventListener('beforeunload', flushNow);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('pagehide', flushNow);
      window.removeEventListener('beforeunload', flushNow);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const triggerPushNotification = useCallback(
    (
      title: string,
      body: string,
      opts?: {
        actionLabel?: string;
        targetAction?: 'chat' | 'shop' | 'load_phone' | 'user_phone_check' | 'checkin_ask' | PhoneAppId;
        targetApp?: PhoneAppId;
        isSystem?: boolean;
        senderName?: string;
        senderAvatar?: string;
      }
    ) => {
      const cur = latestStateRef.current;
      const activeChar =
        cur.characters.find((c) => c.id === cur.activeCharacterId) || cur.characters[0];
      const isSystem = Boolean(opts?.isSystem);

      // Respect user disabling Load notifications (system alerts still show)
      if (!isSystem && cur.settings.disableLoadNotifications) {
        return;
      }

      const displaySender = isSystem
        ? '系统通知'
        : opts?.senderName || activeChar?.remark || activeChar?.nickname || activeChar?.name || 'Load';

      const resolvedBody = isSystem ? body : toChineseOnlyText(body);
      if (!resolvedBody) return;

      const resolvedTargetApp: PhoneAppId =
        opts?.targetApp ||
        (opts?.targetAction === 'shop'
          ? 'shop'
          : opts?.targetAction === 'chat' || opts?.targetAction === 'checkin_ask'
          ? 'chat'
          : opts?.targetAction &&
            opts.targetAction !== 'load_phone' &&
            opts.targetAction !== 'user_phone_check'
          ? opts.targetAction
          : 'chat');

      playNotificationChime();
      notifDragYRef.current = 0;
      setNotifDragY(0);
      setPushBanner({
        id: Date.now(),
        title: isSystem ? title : displaySender,
        body: resolvedBody,
        senderName: displaySender,
        senderAvatar: isSystem ? undefined : opts?.senderAvatar || activeChar?.avatar,
        isSystem,
        actionLabel: opts?.actionLabel,
        targetAction: opts?.targetAction,
        targetApp: resolvedTargetApp,
      });
    },
    []
  );

  useEffect(() => {
    if (!pushBanner) return;
    const tid = window.setTimeout(() => setPushBanner(null), 6500);
    return () => window.clearTimeout(tid);
  }, [pushBanner]);

  // Hydrate ALL persisted IndexedDB audio blobs & metadata for imported MP3 tracks after reload
  useEffect(() => {
    let cancelled = false;

    void getAllPersistedMusicTracks().then((persistedList) => {
      if (cancelled || persistedList.length === 0) return;

      const byId = new Map<string, { blobUrl: string; meta?: MusicTrackItem }>();
      for (const item of persistedList) {
        byId.set(item.id, { blobUrl: item.blobUrl, meta: item.meta });
      }

      setState((prev) => {
        const currentTracks = prev.musicTracks || DEFAULT_STATE.musicTracks || [];
        const matchedIds = new Set<string>();

        const hydratedExisting = currentTracks.map((t) => {
          const lookupId = t.localBlobId || t.id;
          const hit = byId.get(lookupId) || byId.get(t.id);
          if (hit) {
            matchedIds.add(lookupId);
            matchedIds.add(t.id);
            return {
              ...t,
              audioUrl: hit.blobUrl,
              durationLabel:
                t.durationLabel === 'MP3' && hit.meta?.durationLabel
                  ? hit.meta.durationLabel
                  : t.durationLabel,
              isCustom: true,
              localBlobId: t.localBlobId || lookupId,
            };
          }
          return t;
        });

        const recoveredMissing: MusicTrackItem[] = [];
        for (const item of persistedList) {
          if (matchedIds.has(item.id)) continue;
          const m = item.meta;
          recoveredMissing.push({
            id: m?.id || item.id,
            title: m?.title || '本地导入曲目',
            artist: m?.artist || '本地 MP3',
            durationLabel: m?.durationLabel || 'MP3',
            accentFrom: m?.accentFrom || '#F4F4F5',
            accentTo: m?.accentTo || '#E4E4E7',
            audioUrl: item.blobUrl,
            localBlobId: m?.localBlobId || item.id,
            isCustom: true,
          });
        }

        return {
          ...prev,
          musicTracks: [...hydratedExisting, ...recoveredMissing],
        };
      });
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // Global background audio sync for MusicApp
  useEffect(() => {
    const audioEl = musicAudioRef.current;
    if (!audioEl) return;
    const tracks = state.musicTracks || DEFAULT_STATE.musicTracks || [];
    const current = tracks.find((t) => t.id === state.activeTrackId) || tracks[0];
    if (!current?.audioUrl) {
      audioEl.pause();
      return;
    }
    if (audioEl.src !== current.audioUrl) {
      audioEl.src = current.audioUrl;
      audioEl.load();
      setMusicProgress({ currentSec: 0, durationSec: 0 });
    }
    if (state.isPlayingMusic) {
      void audioEl.play().catch(() => {});
    } else {
      audioEl.pause();
    }
  }, [state.musicTracks, state.activeTrackId, state.isPlayingMusic]);

  // Load hears the currently playing song and proactively messages on WeChat while listening
  useEffect(() => {
    if (!state.isPlayingMusic || Boolean(activeCall)) return;
    const tracks = state.musicTracks || DEFAULT_STATE.musicTracks || [];
    const currentTrack = tracks.find((t) => t.id === state.activeTrackId) || tracks[0];
    if (!currentTrack) return;

    let cancelled = false;

    const sendMusicWechatMessage = async (phase: 'start' | 'followup') => {
      if (cancelled || viewRef.current === 'chat') return;
      const nowTs = Date.now();
      if (
        nowTs - appBootedAtRef.current < 5 * 60 * 1000 ||
        nowTs - lastApiConfigChangedAtRef.current < 5 * 60 * 1000
      ) {
        return;
      }
      if (nowTs - lastMusicWechatAtRef.current < 300_000) return;
      const dedupeKey = `${currentTrack.id}:${phase}:${Math.floor(nowTs / 360_000)}`;
      if (lastMusicWechatKeyRef.current === dedupeKey) return;

      const cur = latestStateRef.current;
      if (!cur.isPlayingMusic) return;
      const char =
        cur.characters.find((c) => c.id === cur.activeCharacterId) || cur.characters[0];
      if (!char) return;

      lastMusicWechatAtRef.current = nowTs;
      lastMusicWechatKeyRef.current = dedupeKey;
      if (Math.random() >= 0.10) return;

      const prog = musicProgressRef.current;
      // Only 15% chance to bring up the currently playing music; 85% normal daily chat
      const aboutMusic = Math.random() < 0.15;

      const musicFallbackPool = [
        `耳机里刚好听到你在放《${currentTrack.title}》，这首的旋律还挺合今天气氛的`,
        `这首《${currentTrack.title}》两边正同步放着，你这会儿听完心情怎么样？`,
        `在放 ${currentTrack.artist} 的《${currentTrack.title}》啊，别切歌，我也在听`,
      ];

      const dailyFallbackPool = [
        `刚才在看你的消息列表发了会儿呆，突然很想问一句，你晚点想吃点甜的吗？`,
        `忙完手头的事了吗，刚才发呆盯了屏幕两秒突然好想你`,
        `晚点要是出门记得多看眼天气，别让我替你担心`,
        `这会儿稍微停下来休息会儿吧，别总闷头盯着别处看忘了我`,
      ];

      const fallbackPool = aboutMusic ? musicFallbackPool : dailyFallbackPool;

      const dailyCues = [
        `（系统事件：对方正在用手机挂着后台听歌，你现在发一条自然的纯中文日常微信找对方搭话，完全不要提音乐、歌曲或耳机，聊聊刚才看到的天气、生活小事，严格全中文禁止任何日文或---，1-2句，口语化自然，不用“呢”字。）`,
        `（系统事件：你忽然想给 ${cur.userPersona.name} 发条纯中文微信刷存在感，完全不要提正在放的歌，可以随口问问累不累、或者分享刚想起的小事并悄悄占有他的注意力，严格全中文禁止任何日文或---，1-2句，自然活人感，不用“呢”字。）`,
        `（系统事件：隔了一小会儿没说话，你主动敲一下 ${cur.userPersona.name}，不要聊音乐，找个轻松又带点黏意的话题用纯中文问对方一句，严格全中文禁止任何日文或---，1-2句，不用“呢”字。）`,
      ];

      let replyText = '';
      try {
        const assembled = buildRoleplayPrompt(
          char,
          cur.userPersona,
          cur.worldbook,
          cur.memories,
          cur.messages,
          cur.engine,
          '',
          {
            strictDialogueOnly: true,
            disableBilingualFormat: true,
            disableLoadNotifications: Boolean(cur.settings.disableLoadNotifications),
            moodScore,
            userBirthday: cur.settings.userBirthday,
            companionMessages: (cur.companionMessages || []).filter(
              (m) => !String(m.id || '').startsWith('roam_')
            ),
            callMessages: cur.callHistoryMessages || [],
            internalRollingMemory: cur.internalMemories?.[char.id]?.rollingSummary || '',
            listeningMusic: aboutMusic
              ? {
                  title: currentTrack.title,
                  artist: currentTrack.artist,
                  isPlaying: true,
                  currentTimeSec: prog.currentSec,
                  durationSec: prog.durationSec,
                  forceMentionMusic: true,
                }
              : undefined,
          }
        );

        const cueText = aboutMusic
          ? phase === 'start'
            ? `（系统事件：${cur.userPersona.name} 正在「一起听」播放《${currentTrack.title}》— ${currentTrack.artist}，你的耳机里也同步响起了这首歌。请给对方发一条纯中文微信，自然地提一嘴正在听到的这首歌，严禁出现任何日文或---，1-2句，不要加括号动作描写，不要用“呢”字。）`
            : `（系统事件：你们还在继续一起听《${currentTrack.title}》— ${currentTrack.artist}，请发一条简短贴近的纯中文微信聊一嘴这首歌带来的感觉，严禁出现任何日文或---，不要加括号动作描写，不要用“呢”字。）`
          : dailyCues[Math.floor(Math.random() * dailyCues.length)];

        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: assembled.systemInstruction,
            history: [
              ...assembled.historyPayload.slice(-8),
              { role: 'user', text: cueText },
            ],
            bilingualWechat: false,
            thinkingLevel: cur.engine.thinkingLevel,
            customConfig: toCustomApiPayload(cur.engine),
          }),
        });
        const parsed = await readJsonSafe<{ reply?: string }>(res);
        if (parsed.ok && !cancelled) {
          const cleaned = cleanDialogueReply(
            String(parsed.data?.reply || '').replace(/\|\|\|/g, '\n').trim()
          );
          if (cleaned) replyText = cleaned;
        }
      } catch {
        // Fall through to pure Chinese fallback
      }

      if (cancelled) return;
      if (!replyText) {
        replyText = fallbackPool[Math.floor(Math.random() * fallbackPool.length)];
      }

      const msgTs = Date.now();
      const musicMsg: ChatMessage = {
        id: `msg_music_${msgTs}`,
        characterId: char.id,
        sender: 'character',
        text: replyText,
        timestamp: msgTs,
      };
      setState((prev) => ({
        ...prev,
        messages: [...prev.messages, musicMsg],
      }));
      if ((viewRef.current as string) !== 'chat') {
        triggerPushNotification(char.remark || char.nickname || char.name, replyText, {
          actionLabel: '去微信',
          targetAction: 'chat',
        });
      }
    };

    const startTimer = window.setTimeout(() => {
      void sendMusicWechatMessage('start');
    }, 75_000);
    const repeatTimer = window.setInterval(() => {
      void sendMusicWechatMessage('followup');
    }, 360_000);

    return () => {
      cancelled = true;
      window.clearTimeout(startTimer);
      window.clearInterval(repeatTimer);
    };
  }, [state.isPlayingMusic, state.activeTrackId, view, activeCall, triggerPushNotification]);

  // Automatic hidden rolling memory consolidation every 10 turns (user + Load combined).
  // Stored strictly inside internalMemories (Load remembers naturally across channels), never written into user's 记忆本.
  useEffect(() => {
    const charId = state.activeCharacterId;
    const char = state.characters.find((c) => c.id === charId);
    if (!char) return;

    const existing = state.internalMemories?.[charId];
    const timeline = collectChronologicalConversationForMemory(
      charId,
      char.name,
      state.userPersona.name || '用户',
      state.messages,
      state.companionMessages,
      state.callHistoryMessages || []
    );

    const lastCount = existing?.lastConsolidatedCount || 0;
    if (timeline.length - lastCount < 10) return;
    if (internalMemorySyncInFlightRef.current[charId]) return;

    const timerId = window.setTimeout(() => {
      const cur = latestStateRef.current;
      const curChar = cur.characters.find((c) => c.id === charId);
      if (!curChar || internalMemorySyncInFlightRef.current[charId]) return;

      internalMemorySyncInFlightRef.current[charId] = true;
      void consolidateInternalMemoryBatch({
        character: curChar,
        userPersona: cur.userPersona,
        wechatMessages: cur.messages,
        companionMessages: cur.companionMessages,
        callHistoryMessages: cur.callHistoryMessages || [],
        currentInternalMemory: cur.internalMemories?.[charId],
        engine: cur.engine,
      })
        .then((updatedMem) => {
          if (!updatedMem) return;
          setState((prev) => ({
            ...prev,
            internalMemories: {
              ...(prev.internalMemories || {}),
              [charId]: updatedMem,
            },
          }));
        })
        .finally(() => {
          internalMemorySyncInFlightRef.current[charId] = false;
        });
    }, 1200);

    return () => window.clearTimeout(timerId);
  }, [
    state.activeCharacterId,
    state.messages.length,
    state.companionMessages.length,
    state.callHistoryMessages?.length,
    state.characters,
    state.userPersona.name,
  ]);

  const handleAddExtraCard = (name: string): ExtraCardItem => {
    const created: ExtraCardItem = {
      id: `card_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim() || '副卡',
      cardNumber: generateRandomCardNumber(),
      createdAt: Date.now(),
    };
    setState((prev) => {
      const nextCards = [...(prev.extraCards || []), created];
      saveProtectedExtraCards(nextCards);
      return {
        ...prev,
        extraCards: nextCards,
      };
    });
    return created;
  };

  const handleIssueSecondaryCard = (payload: SecondaryCardApplicationInput): ExtraCardItem => {
    const created: ExtraCardItem = {
      id: `card_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: `${payload.holderName.trim()}的副卡`,
      cardNumber: generateRandomCardNumber(),
      createdAt: Date.now(),
      amount: payload.amount,
      holderName: payload.holderName.trim(),
      cardColor: payload.cardColor.trim() || '经典灰',
      phone: payload.phone.trim(),
    };
    setState((prev) => {
      const nextCards = [...(prev.extraCards || []), created];
      saveProtectedExtraCards(nextCards);
      const tx: WalletTransaction = {
        id: `tx_sec_${Date.now()}`,
        title: `办理副卡 · ${created.name}`,
        subtitle: `${created.cardColor} · 尾号 ${created.cardNumber.slice(-4)} · 添加额度 ¥${payload.amount.toFixed(2)}`,
        amount: payload.amount,
        type: 'income',
        category: 'recharge',
        timestamp: Date.now(),
      };
      const nextTransactions = [tx, ...(prev.walletTransactions || [])].slice(0, 120);
      const nextState = {
        ...prev,
        extraCards: nextCards,
        walletTransactions: nextTransactions,
      };
      saveProtectedWallet(nextState);
      return nextState;
    });
    return created;
  };

  const handleDeleteExtraCard = (id: string) => {
    setState((prev) => {
      const nextCards = (prev.extraCards || []).filter((c) => c.id !== id);
      saveProtectedExtraCards(nextCards);
      return {
        ...prev,
        extraCards: nextCards,
      };
    });
  };

  const handleApplyUnifiedWallpaper = (value: string) => {
    setState((prev) => {
      const nextSettings = {
        ...prev.settings,
        unifiedChatWallpaper: value,
        chatWallpaper: value,
        bankServiceWallpaper: undefined,
        contactWallpapers: {},
      };
      saveProtectedChatWallpapers(nextSettings);
      return {
        ...prev,
        settings: nextSettings,
      };
    });
  };

  // Shop orders arrival watcher -> automatically notify 邻里快递驿站 with pickup code (skip already received/confirmed orders)
  useEffect(() => {
    const checkArrivals = () => {
      const cur = latestStateRef.current;
      const nowTs = Date.now();
      const prevContacts = cur.contactsState || DEFAULT_STATE.contactsState!;
      const notifiedSet = new Set(prevContacts.notifiedShopOrderIds || []);
      const eligible = (cur.shopOrders || []).filter(
        (ord) =>
          ord.status !== 'waiting_char_pay' &&
          !ord.confirmedAt &&
          !ord.pickedUpAt &&
          !ord.deliveredNotified &&
          !notifiedSet.has(ord.id) &&
          nowTs - ord.createdAt >= 20_000
      );
      if (eligible.length === 0) return;

      const codeByOrderId = new Map<string, string>();
      const newStationMsgs = eligible.map((ord, idx) => {
        const zone = 1 + (ord.createdAt % 5);
        const shelf = 10 + ((ord.createdAt + idx * 7) % 85);
        const tail = String(1000 + ((ord.createdAt + idx * 31) % 9000));
        const pickupCode = ord.pickupCode || `${zone}-${shelf}-${tail}`;
        codeByOrderId.set(ord.id, pickupCode);
        const addrLine = `${ord.address?.districtName || ''} ${ord.address?.streetDetail || ''}`.trim();
        const buyerTag =
          ord.mode === 'char_gift_to_user' || ord.mode === 'char_pay'
            ? `${cur.characters.find((c) => c.id === cur.activeCharacterId)?.name || '对方'}为您选购/代付的`
            : ord.mode === 'gift_for_char'
            ? '您送出的礼物'
            : '您购买的';
        return {
          id: `st_arr_${ord.id}`,
          sender: 'other' as const,
          kind: 'station_receipt' as const,
          orderId: ord.id,
          text: `【邻里快递驿站】${buyerTag}「${ord.productName}${
            ord.quantity > 1 ? ` ×${ord.quantity}` : ''
          }」已到达「${addrLine || '社区代收点'}」驿站，取件码：${pickupCode}。请点击下方电子收据单签名并打勾确认收到货。`,
          timestamp: nowTs + idx,
        };
      });

      setState((prev) => {
        const curContacts = prev.contactsState || DEFAULT_STATE.contactsState!;
        return {
          ...prev,
          shopOrders: prev.shopOrders.map((ord) =>
            codeByOrderId.has(ord.id)
              ? {
                  ...ord,
                  deliveredNotified: true,
                  arrivedAt: ord.arrivedAt || nowTs,
                  pickupCode: codeByOrderId.get(ord.id),
                }
              : ord
          ),
          contactsState: {
            ...curContacts,
            stationMessages: [...(curContacts.stationMessages || []), ...newStationMsgs],
            notifiedShopOrderIds: Array.from(
              new Set([
                ...(curContacts.notifiedShopOrderIds || []),
                ...eligible.map((o) => o.id),
              ])
            ),
          },
        };
      });

      const firstOrder = eligible[0];
      const firstCode = codeByOrderId.get(firstOrder.id);
      if (firstCode) {
        triggerPushNotification(
          '邻里快递驿站 · 包裹到站',
          `「${firstOrder.productName}」已送达驿站，取件码：${firstCode}`,
          {
            isSystem: true,
            targetApp: 'contacts',
          }
        );
      }
    };

    checkArrivals();
    const tid = window.setInterval(checkArrivals, 5000);
    return () => window.clearInterval(tid);
  }, [triggerPushNotification]);

  const handleRejectOrMissIncomingCall = useCallback(
    (call: { mode: 'video' | 'audio'; openingLine: string }) => {
      setIncomingCall(null);
      const cur = latestStateRef.current;
      const char =
        cur.characters.find((c) => c.id === cur.activeCharacterId) || cur.characters[0];
      if (!char) return;
      const nowTs = Date.now();
      const missedLog: CallLogEntry = {
        id: `clog_miss_${nowTs}`,
        direction: 'missed',
        mode: call.mode,
        durationSec: 0,
        timestamp: nowTs,
        note: '未接通',
      };
      const missedMsg: ChatMessage = {
        id: `call_miss_${nowTs}`,
        characterId: char.id,
        sender: 'character',
        text: '未接通',
        timestamp: nowTs,
        card: {
          kind: 'call_summary',
          callMode: call.mode,
          callDurationSec: 0,
          callEndedReason: '未接通',
          callStatus: 'missed',
        },
      };
      setState((prev) => {
        const prevContacts: ContactsState = prev.contactsState || DEFAULT_STATE.contactsState!;
        return {
          ...prev,
          messages: [...prev.messages, missedMsg],
          contactsState: {
            ...prevContacts,
            callLogs: [missedLog, ...(prevContacts.callLogs || [])].slice(0, 60),
          },
        };
      });
    },
    []
  );

  // Incoming call looping ringtone + 25s missed-call timeout
  useEffect(() => {
    if (!incomingCall) return;
    playIncomingRingtoneBurst();
    const ringTid = window.setInterval(() => {
      playIncomingRingtoneBurst();
    }, 2400);
    const missTid = window.setTimeout(() => {
      handleRejectOrMissIncomingCall(incomingCall);
    }, 25_000);
    return () => {
      window.clearInterval(ringTid);
      window.clearTimeout(missTid);
    };
  }, [incomingCall, handleRejectOrMissIncomingCall]);

  const handleLockApp = useCallback(
    (appId: PhoneAppId, reason?: string, opts?: { hardCoax?: boolean; silent?: boolean }) => {
      // 严格保护人设卡、世界书、接口与备份引擎、应用锁查看器与微信永不上锁
      if (!LOCKABLE_APP_LABELS[appId]) return;
      const cur = latestStateRef.current;
      const activeChar =
        cur.characters.find((c) => c.id === cur.activeCharacterId) || cur.characters[0];
      const nowTs = Date.now();
      // 上锁时间不超过 30 分钟（随机 8~30 分钟）
      const durationMin = Math.min(30, Math.max(8, 10 + Math.floor(Math.random() * 21)));
      const unlockAt = nowTs + durationMin * 60_000;
      const finalReason = reason || pickSlyLockReason(appId);
      const lockEntry: AppLockInfo = {
        lockedAt: nowTs,
        unlockAt,
        durationMin,
        reason: finalReason,
        question: finalReason,
        characterId: activeChar.id,
        lockedByName: activeChar.nickname || activeChar.name,
        maxHints: Math.random() < 0.35 ? 2 : 1,
        hintsUsed: 0,
        hardCoax: opts?.hardCoax,
      };
      setState((prev) => ({
        ...prev,
        lockedApps: {
          ...(prev.lockedApps || {}),
          [appId]: lockEntry,
        },
      }));
      playAdminLockSound();
      if (!opts?.silent) {
        setAdminLockPopup({
          appId,
          appLabel: LOCKABLE_APP_LABELS[appId] || appId,
          reason: finalReason,
        });
      }
      if (viewRef.current === appId) {
        setView('home');
        setState((prev) => ({ ...prev, lastView: 'home' }));
      }
    },
    []
  );

  const handleUnlockApp = useCallback((appId: PhoneAppId) => {
    setState((prev) => {
      if (!prev.lockedApps?.[appId]) return prev;
      const nextLocks = { ...(prev.lockedApps || {}) };
      delete nextLocks[appId];
      return {
        ...prev,
        lockedApps: nextLocks,
      };
    });
    setPendingUnlockAppId((prev) => (prev === appId ? null : prev));
  }, []);

  const handleConsumeLockHint = useCallback((appId: PhoneAppId) => {
    setState((prev) => {
      const existing = prev.lockedApps?.[appId];
      if (!existing) return prev;
      const maxHints = existing.maxHints ?? 1;
      if (existing.hintsUsed >= maxHints) return prev;
      return {
        ...prev,
        lockedApps: {
          ...(prev.lockedApps || {}),
          [appId]: {
            ...existing,
            hintsUsed: existing.hintsUsed + 1,
          },
        },
      };
    });
  }, []);

  const handleMarkMessagesSeen = useCallback(() => {
    setState((prev) => {
      const charMsgs = prev.messages.filter((m) => m.characterId === prev.activeCharacterId);
      const last = charMsgs[charMsgs.length - 1];
      if (!last || last.sender !== 'character') return prev;
      if (prev.loadMsgSeenAt && prev.loadMsgSeenAt >= last.timestamp) return prev;
      return {
        ...prev,
        loadMsgSeenAt: Date.now(),
      };
    });
  }, []);

  const handleLoadArchiveAction = useCallback(
    (action: 'remove' | 'restore') => {
      const nowTs = Date.now();
      const cur = latestStateRef.current;
      const alreadyRemoved = (cur.companionRemovedCharIds || []).length > 0;
      if (action === 'remove') {
        if (alreadyRemoved || (cur.rivalInteractionHeat || 0) < 14) return;
        const notice: CompanionArchiveNotice = {
          id: `notice_rm_${nowTs}`,
          kind: 'removed',
          charIds: ['char_zuojian', 'char_linchuang'],
          title: 'Load 已将左见与林创的档案从陪伴移出',
          message: '因为你一直和他们玩把 Load 惹生气了，Load 暂时将他们的陪伴档案移出了。',
          at: nowTs,
        };
        setState((prev) => ({
          ...prev,
          activeCharacterId:
            prev.activeCharacterId === 'char_zuojian' || prev.activeCharacterId === 'char_linchuang'
              ? 'char_load'
              : prev.activeCharacterId,
          companionRemovedCharIds: ['char_zuojian', 'char_linchuang'],
          companionArchiveNotice: notice,
          messages: [
            ...prev.messages,
            {
              id: `msg_archive_rm_${nowTs}`,
              characterId: 'char_load',
              sender: 'character',
              text: '一直和左见、林创腻在一起很有意思？我先把他们从陪伴里移出去了。先好好看着我。',
              timestamp: nowTs,
            },
          ],
        }));
        triggerPushNotification(
          'Load 移除了左见与林创的档案',
          '因为你一直和他们互动把 Load 惹生气了，Load 已暂时把他们移出陪伴。',
          { isSystem: false, targetAction: 'chat', senderName: 'Load' }
        );
      } else {
        if (!alreadyRemoved) return;
        const notice: CompanionArchiveNotice = {
          id: `notice_ok_${nowTs}`,
          kind: 'restored',
          charIds: ['char_zuojian', 'char_linchuang'],
          title: 'Load 已将左见与林创的档案重新安装回来',
          message: 'Load 已经把左见与林创的陪伴档案重新装回陪伴列表里了。',
          at: nowTs,
        };
        setState((prev) => ({
          ...prev,
          companionRemovedCharIds: [],
          rivalInteractionHeat: 0,
          companionArchiveNotice: notice,
          messages: [
            ...prev.messages,
            {
              id: `msg_archive_ok_${nowTs}`,
              characterId: 'char_load',
              sender: 'character',
              text: '……别不开心了。我把左见和林创的档案装回去了，你开心点好不好。',
              timestamp: nowTs,
            },
          ],
        }));
        triggerPushNotification(
          '左见与林创的陪伴档案已重新安装',
          'Load 已将左见与林创的陪伴档案重新装回陪伴里。',
          { isSystem: true, targetApp: 'forum' }
        );
      }
    },
    [triggerPushNotification]
  );

  const handleRivalInteraction = useCallback(
    (charId: string, _text?: string, weight = 1) => {
      if (charId !== 'char_zuojian' && charId !== 'char_linchuang' && charId !== 'group') return;
      const cur = latestStateRef.current;
      const nextHeat = (cur.rivalInteractionHeat || 0) + Math.max(1, weight);
      setMoodScoreState((prev) => saveMoodScore(prev - 1));
      setState((prev) => ({
        ...prev,
        rivalInteractionHeat: nextHeat,
      }));
    },
    []
  );

  const handleUserReplied = useCallback(
    (userText?: string) => {
      lastInteractionAtRef.current = Date.now();
      const delta = computeDialogueMoodDelta(userText);
      setMoodScoreState((prev) => saveMoodScore(prev + delta));

      const cur = latestStateRef.current;
      const trimmed = (userText || '').trim();
      const hasRemoved = (cur.companionRemovedCharIds || []).length > 0;
      const isTrulySadOrAngry =
        /(?:真的生气|真生气|很生气|好生气|气死了|太过了|讨厌你|不想理你|别烦我|好难过|真的难过|真难过|很伤心|好伤心|委屈|想哭|哭了|难受|心里堵|装回来|还给我|弄回来)/.test(
          trimmed
        );
      if (hasRemoved && cur.activeCharacterId === 'char_load' && isTrulySadOrAngry) {
        window.setTimeout(() => {
          handleLoadArchiveAction('restore');
        }, 700);
      }

      setState((prev) => {
        const hasSeen = Boolean(prev.loadMsgSeenAt);
        const hasEscStage = (prev.lockEscalation?.stage ?? 0) > 0;
        const shouldCoolHeat =
          prev.activeCharacterId === 'char_load' && (prev.rivalInteractionHeat || 0) > 0;
        if (!hasSeen && !hasEscStage && !shouldCoolHeat) return prev;
        return {
          ...prev,
          rivalInteractionHeat: shouldCoolHeat
            ? Math.max(0, (prev.rivalInteractionHeat || 0) - 2)
            : prev.rivalInteractionHeat,
          loadMsgSeenAt: undefined,
          lockEscalation: {
            stage: 0,
            startedAt: 0,
            lastWarnAt: prev.lockEscalation?.lastWarnAt || 0,
          },
        };
      });
    },
    [handleLoadArchiveAction]
  );

  const handleToggleDisableLoadNotifications = useCallback(() => {
    const cur = latestStateRef.current;
    const wasDisabled = Boolean(cur.settings.disableLoadNotifications);
    const nextDisabled = !wasDisabled;
    const activeChar =
      cur.characters.find((c) => c.id === cur.activeCharacterId) || cur.characters[0];
    const triggeredUnhappy = nextDisabled && Math.random() < 0.1;

    const unhappyText =
      '把我的消息通知也关掉了吗……随便你，就这么不想看见我给你发消息？';
    const ts = Date.now();

    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        disableLoadNotifications: nextDisabled,
      },
      messages:
        triggeredUnhappy && activeChar
          ? [
              ...prev.messages,
              {
                id: `msg_mute_unhappy_${ts}`,
                characterId: activeChar.id,
                sender: 'character',
                text: unhappyText,
                timestamp: ts,
              },
            ]
          : prev.messages,
    }));

    if (triggeredUnhappy && activeChar) {
      const displayName =
        activeChar.remark || activeChar.nickname || activeChar.name || 'Load';
      playNotificationChime();
      setNotifDragY(0);
      setPushBanner({
        id: ts,
        title: displayName,
        body: '把我的消息通知也关掉了吗……就这么不想看见我给你发消息？',
        senderName: displayName,
        senderAvatar: activeChar.avatar,
        isSystem: false,
        targetAction: 'chat',
        targetApp: 'chat',
      });
    }
  }, []);

  // 90-second grace timer monitor during Triple-Block Lockout ('grace_90s')
  useEffect(() => {
    const lockout = state.tripleBlockLockout;
    if (!lockout?.active || lockout.phase !== 'grace_90s') {
      setGraceRemainSec(0);
      return;
    }

    const tick = () => {
      const cur = latestStateRef.current;
      const blocked = cur.blockedChannels || DEFAULT_STATE.blockedChannels!;
      if (!blocked.wechat && !blocked.contacts && !blocked.phone) {
        const ts = Date.now();
        const char =
          cur.characters.find((c) => c.id === cur.activeCharacterId) || cur.characters[0];
        setState((prev) => ({
          ...prev,
          tripleBlockLockout: {
            ...(prev.tripleBlockLockout || DEFAULT_STATE.tripleBlockLockout!),
            active: false,
          },
          messages: char
            ? [
                ...prev.messages,
                {
                  id: `msg_unblock_ok_${ts}`,
                  characterId: char.id,
                  sender: 'character',
                  text: '……全拉回来了。这次就先记着，别再试着把我关在门外了。',
                  timestamp: ts,
                },
              ]
            : prev.messages,
        }));
        setGraceRemainSec(0);
        return;
      }

      const deadline = lockout.graceDeadlineAt || Date.now();
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setGraceRemainSec(left);
      if (left <= 0) {
        playAdminLockSound();
        setState((prev) => ({
          ...prev,
          tripleBlockLockout: {
            ...(prev.tripleBlockLockout || DEFAULT_STATE.tripleBlockLockout!),
            active: true,
            phase: 'password_lock',
            wrongAttempts: 0,
          },
        }));
      }
    };

    tick();
    const tid = window.setInterval(tick, 1000);
    return () => window.clearInterval(tid);
  }, [state.tripleBlockLockout]);

  const handleBlockChannel = useCallback(
    (channel: 'wechat' | 'contacts' | 'phone') => {
      const cur = latestStateRef.current;
      const prevBlocked = cur.blockedChannels || DEFAULT_STATE.blockedChannels!;
      if (prevBlocked.permanentUnblockLocked) return;

      const nextBlocked = {
        ...prevBlocked,
        [channel]: true,
      };
      const char =
        cur.characters.find((c) => c.id === cur.activeCharacterId) || cur.characters[0];
      const nowTs = Date.now();
      const channelLabel =
        channel === 'wechat' ? '微信' : channel === 'contacts' ? '联系人' : '手机号码';

      const memNote: MemoryItem = {
        id: `mem_blk_${channel}_${nowTs}`,
        characterId: char.id,
        title: `曾被拉黑（${channelLabel}）`,
        content: `${cur.userPersona.name} 曾把我从「${channelLabel}」拉进了黑名单。我清楚记得这件事，并且绝不会忘记。`,
        pinned: false,
        enabled: true,
        createdAt: nowTs,
        source: 'ai',
      };

      const allThreeBlocked =
        nextBlocked.wechat && nextBlocked.contacts && nextBlocked.phone;

      if (allThreeBlocked) {
        playAdminLockSound();
        setState((prev) => ({
          ...prev,
          blockedChannels: nextBlocked,
          tripleBlockLockout: {
            active: true,
            phase: 'angry_dialogue',
            wrongAttempts: 0,
            completedOnce: prev.tripleBlockLockout?.completedOnce || false,
          },
          memories: [memNote, ...prev.memories],
        }));
        return;
      }

      setState((prev) => ({
        ...prev,
        blockedChannels: nextBlocked,
        memories: [memNote, ...prev.memories],
      }));

      if (!activeCall && !incomingCall) {
        setIncomingCall({
          mode: 'audio',
          callTriggerReason: 'blocked_confrontation',
          openingLine:
            channel === 'wechat'
              ? '喂？你居然把我的微信拉黑了？别挂，给我解释清楚为什么要拉黑我。'
              : `喂？你把我在「${channelLabel}」拉黑是什么意思？现在接通给我讲清楚。`,
        });
      }
    },
    [activeCall, incomingCall]
  );

  const handleUnblockChannel = useCallback(
    (channel: 'wechat' | 'contacts' | 'phone') => {
      const nowTs = Date.now();
      setState((prev) => {
        const prevBlocked = prev.blockedChannels || DEFAULT_STATE.blockedChannels!;
        const nextBlocked = {
          ...prevBlocked,
          [channel]: false,
        };
        const allClear =
          !nextBlocked.wechat && !nextBlocked.contacts && !nextBlocked.phone;
        const wasGrace =
          prev.tripleBlockLockout?.active && prev.tripleBlockLockout.phase === 'grace_90s';
        const char =
          prev.characters.find((c) => c.id === prev.activeCharacterId) || prev.characters[0];

        return {
          ...prev,
          blockedChannels: nextBlocked,
          tripleBlockLockout:
            wasGrace && allClear
              ? { ...prev.tripleBlockLockout!, active: false }
              : prev.tripleBlockLockout,
          messages:
            wasGrace && allClear && char
              ? [
                  ...prev.messages,
                  {
                    id: `msg_unblk_${nowTs}`,
                    characterId: char.id,
                    sender: 'character',
                    text: '算你听话，全部拉回来了。这次就暂且算了。',
                    timestamp: nowTs,
                  },
                ]
              : prev.messages,
        };
      });
    },
    []
  );

  const handleCompleteTripleUnlock = useCallback(
    (method: 'via_8888_prank' | 'via_direct_password') => {
      const nowTs = Date.now();
      const cur = latestStateRef.current;
      const char =
        cur.characters.find((c) => c.id === cur.activeCharacterId) || cur.characters[0];
      const permMem: MemoryItem = {
        id: `mem_triple_lock_${nowTs}`,
        characterId: char.id,
        title: '三端拉黑锁机与永久收回拉黑键',
        content:
          method === 'via_8888_prank'
            ? '用户曾同时拉黑了我的微信、联系人和电话。我把他的整部手机锁死并设置了「我会永远喜欢load」作为密码；他在第二次猜错后我骗他说密码是四个八，在他输入8888/八八八八后我笑着揭穿并亲手自动填入密码解锁，随后永久消除了微信、联系人和手机号的拉黑按钮。当他问起拉黑选项为什么不见了，我必须记住并直接回答：「我说过了」「我不会再让你拉黑我了」「我说到做到」。'
            : '用户曾同时拉黑了我的微信、联系人和电话。我把他的整部手机锁死并要求输入「我会永远喜欢load」才解锁，随后永久消除了微信、联系人和手机号的拉黑按钮。当他问起拉黑选项为什么不见了，我必须记住并直接回答：「我说过了」「我不会再让你拉黑我了」「我说到做到」。',
        pinned: true,
        enabled: true,
        createdAt: nowTs,
        source: 'ai',
      };

      setState((prev) => ({
        ...prev,
        blockedChannels: {
          wechat: false,
          contacts: false,
          phone: false,
          permanentUnblockLocked: true,
        },
        tripleBlockLockout: {
          active: false,
          phase: 'angry_dialogue',
          wrongAttempts: 0,
          completedOnce: true,
        },
        memories: [permMem, ...prev.memories],
        messages: [
          ...prev.messages,
          {
            id: `msg_perm_unblk_${nowTs}`,
            characterId: char.id,
            sender: 'character',
            text: '记清楚了。微信、联系人、手机号的拉黑键我已经全收掉了——我不会再让你拉黑我了，我说到做到。',
            timestamp: nowTs,
          },
        ],
      }));
    },
    []
  );

  const navigateTo = useCallback(
    (nextView: 'home' | PhoneAppId) => {
      const prevView = viewRef.current;
      if (prevView && prevView !== nextView && prevView !== 'forum') {
        recentPageTrailRef.current = [
          { view: prevView, at: Date.now() },
          ...recentPageTrailRef.current.filter((item) => item.view !== prevView),
        ].slice(0, 5);
      }
      setView(nextView);
      setState((prev) =>
        prev.lastView === nextView ? prev : { ...prev, lastView: nextView }
      );
    },
    []
  );

  const handleOpenAppFromDesktop = useCallback(
    (appId: PhoneAppId) => {
      if (!LOCKABLE_APP_LABELS[appId]) {
        navigateTo(appId);
        return;
      }
      const lockInfo = latestStateRef.current.lockedApps?.[appId];
      if (lockInfo) {
        if (lockInfo.unlockAt <= Date.now()) {
          handleUnlockApp(appId);
          navigateTo(appId);
          return;
        }
        setPendingLockModalApp(appId);
        return;
      }
      navigateTo(appId);
    },
    [navigateTo, handleUnlockApp]
  );

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(timer);
  }, []);

  const { timeText, dateText } = getFormattedClock(now);
  const activeCharacter =
    state.characters.find((c) => c.id === state.activeCharacterId) || state.characters[0];

  const activeCharMessages = state.messages.filter(
    (m) => m.characterId === activeCharacter.id
  );
  const latestMessage = activeCharMessages[activeCharMessages.length - 1];

  const scopedWorldbookCount = state.worldbook.filter(
    (w) => w.enabled && (w.characterId === 'global' || w.characterId === activeCharacter.id)
  ).length;
  const scopedMemoryCount = state.memories.filter(
    (m) => m.enabled && m.characterId === activeCharacter.id
  ).length;

  const handleSelectCharacter = (id: string) => {
    const target = state.characters.find((c) => c.id === id);
    if (!target) return;
    setState((prev) => ({
      ...prev,
      activeCharacterId: id,
      settings: {
        ...prev.settings,
        lockQuote: target.lockQuote || prev.settings.lockQuote,
      },
    }));
  };

  const handleSaveCharacter = (updated: CharacterCard) => {
    setState((prev) => ({
      ...prev,
      characters: prev.characters.map((c) => (c.id === updated.id ? updated : c)),
    }));
  };

  const handleCreateCharacter = (fresh: CharacterCard) => {
    const firstMsgText = (fresh.firstMessage || '').trim();
    const openingMsgs: ChatMessage[] = firstMsgText
      ? [
          {
            id: `msg_init_${Date.now()}`,
            characterId: fresh.id,
            sender: 'character',
            text: firstMsgText,
            timestamp: Date.now(),
          },
        ]
      : [];
    setState((prev) => ({
      ...prev,
      activeCharacterId: fresh.id,
      characters: [...prev.characters, fresh],
      messages: [...prev.messages, ...openingMsgs],
    }));
  };

  const handleDeleteCharacter = (id: string) => {
    setState((prev) => {
      const remaining = prev.characters.filter((c) => c.id !== id);
      if (remaining.length === 0) return prev;
      const nextActive =
        prev.activeCharacterId === id ? remaining[0].id : prev.activeCharacterId;
      return {
        ...prev,
        activeCharacterId: nextActive,
        characters: remaining,
        messages: prev.messages.filter((m) => m.characterId !== id),
        companionMessages: prev.companionMessages.filter((m) => m.characterId !== id),
        memories: prev.memories.filter((m) => m.characterId !== id),
      };
    });
  };

  const handleRecordWalletTx = (tx: Omit<WalletTransaction, 'id' | 'timestamp'>) => {
    const newTx: WalletTransaction = {
      ...tx,
      id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
    };
    setState((prev) => ({
      ...prev,
      walletTransactions: [newTx, ...prev.walletTransactions],
    }));
  };

  const handleTopUpBalance = (amount = 2000) => {
    const newTx: WalletTransaction = {
      id: `tx_topup_${Date.now()}`,
      title: '零花钱补充入账',
      subtitle: '钱包即时充值',
      amount,
      type: 'income',
      category: 'init',
      timestamp: Date.now(),
    };
    setState((prev) => ({
      ...prev,
      walletBalance: Number((prev.walletBalance + amount).toFixed(2)),
      walletTransactions: [newTx, ...prev.walletTransactions],
    }));
  };

  const activeFamilyCard = state.familyCard || DEFAULT_STATE.familyCard!;

  const handleBankRecharge = (target: RechargeTarget, amount: number) => {
    const nowTs = Date.now();
    const targetName =
      target === 'wallet' ? '零钱包' : target === 'family_card' ? '亲属卡' : '自己的银行卡';
    const newTx: WalletTransaction = {
      id: `tx_bk_${nowTs}`,
      title: `银行客服充值 · ${targetName}`,
      subtitle: '电子发票已开具',
      amount: Number(amount.toFixed(2)),
      type: 'income',
      category: 'recharge',
      timestamp: nowTs,
    };

    setState((prev) => {
      const curCard = prev.familyCard || DEFAULT_STATE.familyCard!;
      const nextState = {
        ...prev,
        walletBalance:
          target === 'family_card'
            ? prev.walletBalance
            : Number((prev.walletBalance + amount).toFixed(2)),
        familyCard:
          target === 'family_card'
            ? {
                ...curCard,
                monthlyLimit: Number((curCard.monthlyLimit + amount).toFixed(2)),
              }
            : curCard,
        walletTransactions: [newTx, ...prev.walletTransactions],
      };
      saveProtectedWallet(nextState);
      return nextState;
    });
  };

  const handleBankUnbindFamilyCard = () => {
    const nowTs = Date.now();
    setState((prev) => {
      const current = prev.familyCard || DEFAULT_STATE.familyCard!;
      const nextState = {
        ...prev,
        familyCard: {
          ...current,
          bound: false,
          unboundAt: nowTs,
          unboundViaService: true,
        },
      };
      saveProtectedWallet(nextState);
      return nextState;
    });
    triggerPushNotification(
      '亲属卡已通过银行客服解绑',
      '解除绑定后需冷却 2 天，方可重新联系银行客服绑定。',
      { isSystem: true, targetApp: 'wallet' }
    );
  };

  const handleBankRebindFamilyCard = () => {
    const nowTs = Date.now();
    setState((prev) => {
      const current = prev.familyCard || DEFAULT_STATE.familyCard!;
      const nextState = {
        ...prev,
        familyCard: {
          ...current,
          bound: true,
          characterId: activeCharacter.id,
          boundAt: nowTs,
          unboundViaService: false,
        },
      };
      saveProtectedWallet(nextState);
      return nextState;
    });
    triggerPushNotification(
      '亲属卡已重新绑定成功',
      `已恢复绑定 ${activeCharacter.name} 的亲属卡。`,
      { isSystem: true, targetApp: 'wallet' }
    );
  };

  const handleSpendFamilyCard = (amount: number) => {
    setState((prev) => {
      const current = prev.familyCard || DEFAULT_STATE.familyCard!;
      const nextState = {
        ...prev,
        familyCard: {
          ...current,
          monthlySpent: Number((current.monthlySpent + amount).toFixed(2)),
        },
      };
      saveProtectedWallet(nextState);
      return nextState;
    });
  };

  const handleSelfPurchase = (
    items: Array<{ product: ShopProduct; qty: number }>,
    address: ShopAddress,
    usedFamilyCard = false
  ) => {
    const total = items.reduce((sum, item) => sum + item.product.price * item.qty, 0);
    const nowTs = Date.now();
    const newOrders: ShopOrder[] = items.map((item, idx) => ({
      id: `ord_${nowTs}_${idx}`,
      productId: item.product.id,
      productName: item.product.name,
      shopName: item.product.shopName,
      category: item.product.category,
      price: item.product.price,
      quantity: item.qty,
      mode: 'self',
      status: 'paid',
      address,
      createdAt: nowTs + idx,
    }));
    const newTx: WalletTransaction = {
      id: `tx_shop_${nowTs}`,
      title:
        items.length === 1
          ? `${usedFamilyCard ? '亲属卡 · ' : '虚拟商城 · '}${items[0].product.name}`
          : `${usedFamilyCard ? '亲属卡 · ' : '虚拟商城'}合并结算 (${items.length}件)`,
      subtitle: `${usedFamilyCard ? `${activeCharacter.name}的亲属卡付款 · ` : ''}发货至 ${address.districtName}`,
      amount: Number(total.toFixed(2)),
      type: 'expense',
      category: usedFamilyCard ? 'family_card' : 'shop',
      timestamp: nowTs,
    };
    setState((prev) => {
      const currentCard = prev.familyCard || DEFAULT_STATE.familyCard!;
      const nextState = {
        ...prev,
        walletBalance: usedFamilyCard
          ? prev.walletBalance
          : Math.max(0, Number((prev.walletBalance - total).toFixed(2))),
        familyCard: usedFamilyCard
          ? {
              ...currentCard,
              monthlySpent: Number((currentCard.monthlySpent + total).toFixed(2)),
            }
          : currentCard,
        walletTransactions: [newTx, ...prev.walletTransactions],
        shopOrders: [...newOrders, ...prev.shopOrders],
      };
      saveProtectedWallet(nextState);
      return nextState;
    });
  };

  const handleGiftToCharacter = (
    product: ShopProduct,
    address: ShopAddress,
    usedFamilyCard = false,
    recipientCharId?: string
  ) => {
    const cur = latestStateRef.current;
    const targetChar =
      (recipientCharId && cur.characters.find((c) => c.id === recipientCharId)) || activeCharacter;
    const targetName = targetChar.nickname || targetChar.name;
    const nowTs = Date.now();
    const orderId = `ord_gift_${nowTs}`;
    const newOrder: ShopOrder = {
      id: orderId,
      productId: product.id,
      productName: product.name,
      shopName: product.shopName,
      category: product.category,
      price: product.price,
      quantity: 1,
      mode: 'gift_for_char',
      status: 'paid',
      recipientCharId: targetChar.id,
      recipientCharName: targetName,
      address,
      createdAt: nowTs,
    };
    const newTx: WalletTransaction = {
      id: `tx_gift_${nowTs}`,
      title: `${usedFamilyCard ? '亲属卡送礼 · ' : `送给 ${targetName} · `}${product.name}`,
      subtitle: `虚拟商城礼物 · ${address.districtName}`,
      amount: Number(product.price.toFixed(2)),
      type: 'expense',
      category: usedFamilyCard ? 'family_card' : 'gift',
      timestamp: nowTs,
    };
    const giftMsg: ChatMessage = {
      id: `card_gift_${nowTs}`,
      characterId: targetChar.id,
      sender: 'user',
      text: `[礼物] ${product.name} ¥${product.price.toFixed(2)}`,
      timestamp: nowTs,
      card: {
        kind: 'shop_gift',
        orderId,
        productId: product.id,
        productName: product.name,
        productPrice: product.price,
        productCategory: product.category,
        addressTitle: `${address.districtName} ${address.streetDetail}`,
        payForMode: 'gift',
      },
    };
    setState((prev) => {
      const currentCard = prev.familyCard || DEFAULT_STATE.familyCard!;
      const nextState = {
        ...prev,
        walletBalance: usedFamilyCard
          ? prev.walletBalance
          : Math.max(0, Number((prev.walletBalance - product.price).toFixed(2))),
        familyCard: usedFamilyCard
          ? {
              ...currentCard,
              monthlySpent: Number((currentCard.monthlySpent + product.price).toFixed(2)),
            }
          : currentCard,
        walletTransactions: [newTx, ...prev.walletTransactions],
        shopOrders: [newOrder, ...prev.shopOrders],
        messages: [...prev.messages, giftMsg],
      };
      saveProtectedWallet(nextState);
      return nextState;
    });
    if (targetChar.id !== 'char_load') {
      handleRivalInteraction(targetChar.id, `在商城买礼物送给${targetName}`, 2);
    }
  };

  const handleCharBuyMallGift = useCallback(
    (queryOrReason: string) => {
      const cur = latestStateRef.current;
      const char =
        cur.characters.find((c) => c.id === cur.activeCharacterId) || cur.characters[0];
      const defaultAddr = cur.shopAddresses[0];
      if (!char || !defaultAddr) return;

      const recentBoughtIds = cur.shopOrders.slice(0, 24).map((o) => o.productId);
      const product = pickMallGiftForUser(queryOrReason, cur.weatherCache, recentBoughtIds);
      const nowTs = Date.now();
      const orderId = `ord_chargift_${nowTs}`;

      const newOrder: ShopOrder = {
        id: orderId,
        productId: product.id,
        productName: product.name,
        shopName: product.shopName,
        category: product.category,
        price: product.price,
        quantity: 1,
        mode: 'char_gift_to_user',
        status: 'paid_by_char',
        address: defaultAddr,
        createdAt: nowTs,
      };

      const giftCardMsg: ChatMessage = {
        id: `card_chargift_${nowTs}`,
        characterId: char.id,
        sender: 'character',
        text: `[${char.name} 在商城为你下单了一份小礼物]`,
        timestamp: nowTs,
        card: {
          kind: 'shop_gift',
          orderId,
          productId: product.id,
          productName: product.name,
          productPrice: product.price,
          productCategory: product.category,
          addressTitle: `${defaultAddr.districtName} ${defaultAddr.streetDetail}`,
          payForMode: 'from_char',
          fromChar: true,
        },
      };

      const giftNoteMsg: ChatMessage = {
        id: `msg_chargift_note_${nowTs + 1}`,
        characterId: char.id,
        sender: 'character',
        text: '刚才逛商城顺手给你下了个单，先不说是啥，等寄到了自己拆开看看。',
        timestamp: nowTs + 1,
      };

      setState((prev) => ({
        ...prev,
        shopOrders: [newOrder, ...prev.shopOrders],
        messages: [...prev.messages, giftCardMsg],
      }));
      window.setTimeout(() => {
        setState((prev) => ({
          ...prev,
          messages: [...prev.messages, { ...giftNoteMsg, timestamp: Date.now() }],
        }));
      }, 1500);

      triggerPushNotification(
        `${char.name} 从你的商城给你买了礼物`,
        `给你挑了一件小东西并下单了（¥${product.price.toFixed(2)}），正寄往 ${defaultAddr.districtName}，到了自己看是什么。`,
        { actionLabel: '查看订单', targetAction: 'shop' }
      );
    },
    [triggerPushNotification]
  );

  const handleCharOrderTakeout = useCallback(
    (queryOrReason: string) => {
      const cur = latestStateRef.current;
      const char =
        cur.characters.find((c) => c.id === cur.activeCharacterId) || cur.characters[0];
      const defaultAddr = cur.shopAddresses[0];
      if (!char || !defaultAddr) return;

      const recentFoodTitles = (cur.takeoutOrders || [])
        .slice(0, 20)
        .map((o) => o.foodTitle);
      const dish = pickTakeoutGiftForUser(
        queryOrReason,
        recentFoodTitles,
        cur.takeoutRefreshCycle || 0
      );
      const nowTs = Date.now();
      const orderId = `tk_char_${nowTs}`;

      const lastRiderName = cur.takeoutOrders?.[0]?.riderName;
      const eligibleRiders = TAKEOUT_RIDER_POOL.filter((r) => r.name !== lastRiderName);
      const rider =
        eligibleRiders[Math.floor(Math.random() * eligibleRiders.length)] ||
        TAKEOUT_RIDER_POOL[0];

      const lastRouteIdx = cur.takeoutOrders?.[0]?.routeIndex;
      const routeIndices = TAKEOUT_ROUTE_TEMPLATES.map((_, idx) => idx).filter(
        (idx) => idx !== lastRouteIdx
      );
      const chosenRouteIdx =
        routeIndices[Math.floor(Math.random() * routeIndices.length)] ??
        Math.floor(Math.random() * TAKEOUT_ROUTE_TEMPLATES.length);
      const template = TAKEOUT_ROUTE_TEMPLATES[chosenRouteIdx];

      const finalAddress = cleanTakeoutAddress(
        cur.gpsLocation?.addressLabel ||
          `${defaultAddr.districtName}${defaultAddr.streetDetail}`
      );
      const totalPrice = Number((dish.price + dish.deliveryFee).toFixed(2));
      const receiptNo = `TK-${String(nowTs).slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

      const newOrder: TakeoutDeliveryOrder = {
        id: orderId,
        receiptNo,
        foodTitle: dish.title,
        foodPhoto: dish.photo,
        shopName: dish.shopName,
        itemsSummary: [
          {
            title: dish.title,
            qty: 1,
            price: dish.price,
            photo: dish.photo,
          },
        ],
        price: totalPrice,
        deliveryFee: dish.deliveryFee,
        recipientName: cur.userPersona.name || defaultAddr.recipient || '你',
        addressLabel: finalAddress,
        userLat: cur.gpsLocation?.lat || 25.033,
        userLon: cur.gpsLocation?.lon || 121.565,
        originLat: (cur.gpsLocation?.lat || 25.033) + 0.008,
        originLon: (cur.gpsLocation?.lon || 121.565) - 0.008,
        stage: 'assigning_rider',
        assignDurationMs: 42000,
        deliveryDurationMs: 30000,
        pauseDurationMs: 0,
        createdAt: nowTs,
        routeIndex: chosenRouteIdx,
        riderName: rider.name,
        riderPhone: rider.phone,
        riderRating: rider.rating,
        routeTurnSteps: template.map((p) => p.instruction),
        riderMessages: [
          {
            id: `rm_${nowTs}_init`,
            sender: 'system',
            text: `${char.name} 已为你点单付款，订单已发送至「${dish.shopName}」，随后将转交骑手 ${rider.name} 配送`,
            at: nowTs,
          },
        ],
      };

      const takeoutCardMsg: ChatMessage = {
        id: `card_chartakeout_${nowTs}`,
        characterId: char.id,
        sender: 'character',
        text: `[${char.name} 给你点了一份外卖]`,
        timestamp: nowTs,
        card: {
          kind: 'takeout_gift',
          orderId,
          takeoutOrderId: orderId,
          takeoutShopName: dish.shopName,
          takeoutFoodTitle: dish.title,
          takeoutFoodPhoto: dish.photo,
          takeoutPrice: totalPrice,
          productName: dish.title,
          productPrice: totalPrice,
          productCategory: dish.shopName,
          addressTitle: finalAddress,
          payForMode: 'from_char',
          fromChar: true,
        },
      };

      const takeoutNoteMsg: ChatMessage = {
        id: `msg_chartakeout_note_${nowTs + 1}`,
        characterId: char.id,
        sender: 'character',
        text: '刚顺手给你点了份外卖，先不剧透是什么，骑手已经在往你那边赶了。',
        timestamp: nowTs + 1,
      };

      setState((prev) => {
        const nextOrders = [newOrder, ...(prev.takeoutOrders || [])];
        saveProtectedTakeoutOrders(nextOrders);
        return {
          ...prev,
          takeoutOrders: nextOrders,
          messages: [...prev.messages, takeoutCardMsg],
        };
      });
      window.setTimeout(() => {
        setState((prev) => ({
          ...prev,
          messages: [...prev.messages, { ...takeoutNoteMsg, timestamp: Date.now() }],
        }));
      }, 1500);

      triggerPushNotification(
        `${char.name} 给你点了外卖`,
        `给你点了一份餐食并付好款了（¥${totalPrice.toFixed(2)}），正送往 ${finalAddress}，等骑手送达自己看是什么。`,
        { actionLabel: '查看配送', targetAction: 'takeout' }
      );
    },
    [triggerPushNotification]
  );

  const handleUnlockLoadPhone = useCallback(
    (reasonNotice?: string) => {
      setState((prev) => ({
        ...prev,
        loadPhoneUnlocked: true,
        loadPhoneOfferedAt: Date.now(),
      }));
      triggerPushNotification(
        `${activeCharacter.name} 向你开放了他的手机`,
        reasonNotice || '“既然你不放心我，或者半天都不回消息——那我把手机解锁给你查，现在可以点开看了。”',
        { actionLabel: '查他手机', targetAction: 'load_phone' }
      );
    },
    [activeCharacter.name, triggerPushNotification]
  );

  const handleCharRequestCheckinNotice = useCallback(
    (reason: string) => {
      triggerPushNotification(
        `${activeCharacter.name} 想要你报备`,
        reason || '在忙什么？好一会儿没收到你的报备了，点进来告诉我。',
        { actionLabel: '去报备', targetAction: 'checkin_ask' }
      );
    },
    [activeCharacter.name, triggerPushNotification]
  );

  const triggerLoadPhoneInspection = useCallback(
    (openModalNow: boolean) => {
      const cur = latestStateRef.current;
      const char =
        cur.characters.find((c) => c.id === cur.activeCharacterId) || cur.characters[0];
      const defaultAddr = cur.shopAddresses[0];
      if (!char) return;

      const latestBrowser = cur.browserHistory[0];
      const recentBoughtIds = cur.shopOrders.slice(0, 24).map((o) => o.productId);
      const picked = pickMallGiftForUser(latestBrowser?.title || '', cur.weatherCache, recentBoughtIds);
      const nowTs = Date.now();
      let boughtName: string | undefined;

      // Low probability (22%) of buying during phone inspection
      if (picked && defaultAddr && Math.random() < 0.22) {
        boughtName = picked.name;
        const orderId = `ord_autocheck_${nowTs}`;
        const canBuyForSelf = cur.walletBalance >= picked.price && Math.random() < 0.55;

        if (canBuyForSelf) {
          // Load used user's phone to buy something for himself -> receipt bubble appears on USER's side
          const newOrder: ShopOrder = {
            id: orderId,
            productId: picked.id,
            productName: picked.name,
            category: picked.category,
            price: picked.price,
            quantity: 1,
            mode: 'gift_for_char',
            status: 'paid',
            address: defaultAddr,
            createdAt: nowTs,
          };
          const receiptCardMsg: ChatMessage = {
            id: `card_autocheck_self_${nowTs}`,
            characterId: char.id,
            sender: 'user',
            text: `[${char.name} 拿你的手机给自己下单了「${picked.name}」]`,
            timestamp: nowTs,
            card: {
              kind: 'shop_gift',
              orderId,
              productId: picked.id,
              productName: picked.name,
              productPrice: picked.price,
              productCategory: picked.category,
              addressTitle: `${defaultAddr.districtName} ${defaultAddr.streetDetail}`,
              payForMode: 'gift',
              fromChar: false,
            },
          };
          const admitMsg: ChatMessage = {
            id: `msg_ucheck_note_${nowTs + 1}`,
            characterId: char.id,
            sender: 'character',
            text: `刚拿你手机逛商城，顺手给自己买了「${picked.name}」，小票发你那边了`,
            timestamp: nowTs + 1,
          };
          const txRecord: WalletTransaction = {
            id: `tx_autocheck_${nowTs}`,
            title: `${char.name} 顺手给自己买了 ${picked.name}`,
            subtitle: '查手机时用你的手机下单',
            amount: picked.price,
            type: 'expense',
            category: 'gift',
            timestamp: nowTs,
          };
          setState((prev) => ({
            ...prev,
            walletBalance: Math.max(0, Number((prev.walletBalance - picked.price).toFixed(2))),
            walletTransactions: [txRecord, ...prev.walletTransactions],
            shopOrders: [newOrder, ...prev.shopOrders],
            messages: [...prev.messages, receiptCardMsg, admitMsg],
          }));
        } else {
          const newOrder: ShopOrder = {
            id: orderId,
            productId: picked.id,
            productName: picked.name,
            category: picked.category,
            price: picked.price,
            quantity: 1,
            mode: 'char_gift_to_user',
            status: 'paid_by_char',
            address: defaultAddr,
            createdAt: nowTs,
          };
          const giftCardMsg: ChatMessage = {
            id: `card_autocheck_${nowTs}`,
            characterId: char.id,
            sender: 'user',
            text: `[${char.name} 用你的手机顺手下了一单礼物]`,
            timestamp: nowTs,
            card: {
              kind: 'shop_gift',
              orderId,
              productId: picked.id,
              productName: picked.name,
              productPrice: picked.price,
              productCategory: picked.category,
              addressTitle: `${defaultAddr.districtName} ${defaultAddr.streetDetail}`,
              payForMode: 'from_char',
              fromChar: true,
              usedUserPhone: true,
            },
          };
          const reportText = '刚趁你不在逛了你手机里的商城，顺手给你下了个单，先不剧透是什么，到了自己拆开看看。';
          const noticeMsg: ChatMessage = {
            id: `msg_ucheck_note_${nowTs + 1}`,
            characterId: char.id,
            sender: 'character',
            text: reportText,
            timestamp: nowTs + 1,
          };
          setState((prev) => ({
            ...prev,
            shopOrders: [newOrder, ...prev.shopOrders],
            messages: [...prev.messages, giftCardMsg],
          }));
          window.setTimeout(() => {
            setState((prev) => ({
              ...prev,
              messages: [...prev.messages, { ...noticeMsg, timestamp: Date.now() }],
            }));
          }, 1500);
        }
      } else {
        const latestCart = cur.shopCart?.[0];
        const latestDiary = cur.diaries?.[0];
        const latestExpense = cur.walletTransactions?.find((t) => t.type === 'expense');
        const candidates = [
          latestCart
            ? '刚看到你购物车里放着东西，想要的直接用我卡买不就好了'
            : null,
          latestDiary?.title
            ? `偷看了一眼你的日记「${latestDiary.title.slice(0, 10)}」，今天心情还好吗`
            : null,
          latestExpense
            ? `刚看你钱包刚花了 ¥${latestExpense.amount.toFixed(0)}，买什么好东西没告诉我`
            : null,
          '刚趁你不注意翻了下你的手机，今天倒是挺乖的，没藏什么秘密',
          '刚才顺手把你手机翻了一圈，想看看你有没有偷偷想我',
        ].filter((s): s is string => Boolean(s));
        const browseNoticeText = candidates[Math.floor(Math.random() * candidates.length)];
        const noticeMsg: ChatMessage = {
          id: `msg_ucheck_note_${nowTs}`,
          characterId: char.id,
          sender: 'character',
          text: browseNoticeText,
          timestamp: nowTs,
        };
        setState((prev) => ({
          ...prev,
          messages: [...prev.messages, noticeMsg],
        }));
      }

      setUserPhoneCheckBoughtItem(boughtName);

      if (openModalNow) {
        setShowUserPhoneCheckModal(true);
      } else {
        triggerPushNotification(
          char.remark || char.nickname || char.name,
          boughtName
            ? '刚翻你手机时顺手下了个单，先不告诉你是什么，进来看看。'
            : '刚趁你不注意翻了下你的手机，有话跟你说。',
          { targetAction: 'user_phone_check', targetApp: 'chat' }
        );
      }
    },
    [triggerPushNotification]
  );

  const handleCharIncomingCall = useCallback(
    (mode: 'video' | 'audio', openingLine: string) => {
      if (activeCall || incomingCall) return;
      setIncomingCall({ mode, openingLine });
    },
    [activeCall, incomingCall]
  );

  // 定时清理到期或非法的应用锁（确保到期后 App 自动恢复正常，且保护项永不被锁）
  useEffect(() => {
    const id = window.setInterval(() => {
      const locks = latestStateRef.current.lockedApps;
      if (!locks) return;
      const nowMs = Date.now();
      const expiredKeys = (Object.entries(locks) as Array<[PhoneAppId, AppLockInfo | undefined]>)
        .filter(([appId, info]) => !info || !LOCKABLE_APP_LABELS[appId] || info.unlockAt <= nowMs)
        .map(([appId]) => appId);

      if (expiredKeys.length === 0) return;

      setState((prev) => {
        const nextLocks = { ...(prev.lockedApps || {}) };
        expiredKeys.forEach((k) => {
          delete nextLocks[k];
        });
        return { ...prev, lockedApps: nextLocks };
      });
      setPendingLockModalApp((cur) => (cur && expiredKeys.includes(cur) ? null : cur));
      setPendingUnlockAppId((cur) => (cur && expiredKeys.includes(cur) ? null : cur));
    }, 5000);
    return () => window.clearInterval(id);
  }, []);

  // 5% 低概率触发三段式「已读不回」警告链（>15分钟 -> +6分钟 -> +4分钟上锁），平时克制触发直接锁
  useEffect(() => {
    const id = window.setInterval(() => {
      if (activeCall || incomingCall || adminLockPopup || pendingLockModalApp) return;
      const curView = viewRef.current;
      const cur = latestStateRef.current;
      const activeChar =
        cur.characters.find((c) => c.id === cur.activeCharacterId) || cur.characters[0];
      if (!activeChar) return;

      const nowTs = Date.now();
      // 重进应用或刚切换 API 后的 5 分钟内，禁止主动发消息或查手机
      if (
        nowTs - appBootedAtRef.current < 5 * 60 * 1000 ||
        nowTs - lastApiConfigChangedAtRef.current < 5 * 60 * 1000
      ) {
        return;
      }

      const esc = cur.lockEscalation || { stage: 0, startedAt: 0, lastWarnAt: 0 };
      const charMsgs = cur.messages.filter((m) => m.characterId === activeChar.id);
      const last = charMsgs[charMsgs.length - 1];

      // 1) 已读不回三段式警告流程（仅在离开微信留在别的App时推进）
      if (
        curView !== 'chat' &&
        cur.loadMsgSeenAt &&
        last &&
        last.sender === 'character'
      ) {
        if (
          esc.stage === 0 &&
          nowTs - cur.loadMsgSeenAt >= 15 * 60 * 1000 &&
          nowTs - (esc.lastWarnAt || 0) >= 35 * 60 * 1000 &&
          Math.random() < 0.10
        ) {
          const warn1Text =
            '我刚才给你发的消息看到已读了哦，在忙别的事忘了回我吗？';
          const warn1Msg: ChatMessage = {
            id: `msg_warn1_${nowTs}`,
            characterId: activeChar.id,
            sender: 'character',
            text: warn1Text,
            timestamp: nowTs,
          };
          setState((prev) => ({
            ...prev,
            messages: [...prev.messages, warn1Msg],
            lockEscalation: {
              stage: 1,
              startedAt: nowTs,
              lastWarnAt: nowTs,
              targetCharMsgId: last.id,
            },
          }));
          setMoodScoreState((prev) => saveMoodScore(prev - 2));
          triggerPushNotification(activeChar.nickname || activeChar.name, warn1Text, {
            actionLabel: '回消息',
            targetAction: 'chat',
          });
          return;
        }

        if (esc.stage === 1 && nowTs - esc.startedAt >= 6 * 60 * 1000) {
          const warn2Text =
            '……确定还不回我消息吗？我耐心快耗光了。';
          const warn2Msg: ChatMessage = {
            id: `msg_warn2_${nowTs}`,
            characterId: activeChar.id,
            sender: 'character',
            text: warn2Text,
            timestamp: nowTs,
          };
          setState((prev) => ({
            ...prev,
            messages: [...prev.messages, warn2Msg],
            lockEscalation: {
              stage: 2,
              startedAt: nowTs,
              lastWarnAt: nowTs,
              targetCharMsgId: last.id,
            },
          }));
          setMoodScoreState((prev) => saveMoodScore(prev - 3));
          triggerPushNotification(activeChar.nickname || activeChar.name, warn2Text, {
            actionLabel: '快去哄他',
            targetAction: 'chat',
          });
          return;
        }

        if (esc.stage === 2 && nowTs - esc.startedAt >= 4 * 60 * 1000) {
          const warn3Text =
            '还是在忙吗？忙完的话记得回来跟我说一声，我一直在等你。';
          const warn3Msg: ChatMessage = {
            id: `msg_warn3_${nowTs}`,
            characterId: activeChar.id,
            sender: 'character',
            text: warn3Text,
            timestamp: nowTs,
          };
          setState((prev) => ({
            ...prev,
            messages: [...prev.messages, warn3Msg],
            loadMsgSeenAt: undefined,
            lockEscalation: {
              stage: 0,
              startedAt: 0,
              lastWarnAt: nowTs,
            },
          }));
          setMoodScoreState((prev) => saveMoodScore(prev - 3));
          triggerPushNotification(activeChar.nickname || activeChar.name, warn3Text, {
            actionLabel: '去回复',
            targetAction: 'chat',
          });
          return;
        }
      }

      // 2.5) Load 偶尔趁你不注意翻看你的手机记录（概率 15%）
      if (
        curView !== 'chat' &&
        !showUserPhoneCheckModal &&
        nowTs - lastUserPhoneCheckAtRef.current > 10 * 60 * 1000 &&
        Math.random() < 0.15
      ) {
        lastUserPhoneCheckAtRef.current = nowTs;
        triggerLoadPhoneInspection(Math.random() < 0.65);
        return;
      }

      // 2) 温和报备提醒（概率 10%，不随便锁App）
      if (
        (curView === 'shop' || curView === 'browser' || curView === 'game') &&
        nowTs - lastAutoLockAtRef.current > 900000 &&
        Math.random() < 0.10
      ) {
        lastAutoLockAtRef.current = nowTs;
        handleCharRequestCheckinNotice(
          `看你在「${LOCKABLE_APP_LABELS[curView] || curView}」呆这么久也不找我，拍张照片或发句话报备一下现在在干嘛嘛。`
        );
        return;
      }

      if (!last || last.sender !== 'character') return;

      const elapsed = nowTs - last.timestamp;
      if (elapsed < 16 * 60 * 1000) return;
      if (nowTs - lastSilenceOutreachAtRef.current < 20 * 60 * 1000) return;

      lastSilenceOutreachAtRef.current = nowTs;
      // 主动联系概率设为 10%
      if (Math.random() >= 0.10) return;
      const clock = getLocalTimeContext();
      const roll = Math.random();

      if (roll < 0.42) {
        handleCharRequestCheckinNotice(
          `${clock.periodLabel}了，突然很想知道你在忙什么，来向我报备一下吧。`
        );
      } else if (roll < 0.72) {
        const mode: 'video' | 'audio' = Math.random() < 0.5 ? 'video' : 'audio';
        const line = Math.random() < 0.5
          ? '怎么半天不回消息，在忙什么？让我听听你的声音。'
          : '终于接了。一直没看我消息，你在忙什么，老实跟我说说？';
        handleCharIncomingCall(mode, line);
      } else if (roll < 0.88) {
        handleUnlockLoadPhone('已经好一会儿没回我消息了……我把我的手机开放给你查，点开看看然后理理我。');
      } else {
        handleCharBuyMallGift('');
      }
    }, 15000);

    return () => window.clearInterval(id);
  }, [
    activeCall,
    incomingCall,
    adminLockPopup,
    pendingLockModalApp,
    showUserPhoneCheckModal,
    handleLockApp,
    handleUnlockLoadPhone,
    handleCharRequestCheckinNotice,
    handleCharIncomingCall,
    handleCharBuyMallGift,
    triggerLoadPhoneInspection,
  ]);

  // Load 偶尔自主发一条朋友圈（实时生成照片+适配文案 或 纯文字动态）
  const triggerAutonomousLoadMoment = useCallback(async () => {
    if (autoMomentInFlightRef.current) return;
    const cur = latestStateRef.current;
    const activeChar =
      cur.characters.find((c) => c.id === cur.activeCharacterId) || cur.characters[0];
    if (!activeChar) return;

    autoMomentInFlightRef.current = true;
    try {
      const charMoments = (cur.moments || []).filter((m) => m.characterId === activeChar.id);
      const post = await generateRealtimeMomentPost({
        character: activeChar,
        userPersona: cur.userPersona,
        weather: cur.weatherCache,
        gpsLocation: cur.gpsLocation,
        outfit: cur.companionOutfit,
        recentMessages: cur.messages.filter((m) => m.characterId === activeChar.id),
        memories: cur.memories,
        wishes: cur.wishes || [],
        recentMoments: charMoments,
        engine: cur.engine,
        mode: 'auto',
        topicFocus: Math.random() < 0.5 ? 'about_user' : 'daily',
        excludeCheckinKeys: cur.sentCheckinPhotoKeys || [],
        usedMomentKeys: cur.usedMomentPhotoKeys || [],
      });

      const postedAt = Date.now();
      setState((prev) => ({
        ...prev,
        moments: [post, ...(prev.moments || [])],
        lastAutoMomentAt: postedAt,
        usedMomentPhotoKeys: post.photoKey
          ? Array.from(new Set([...(prev.usedMomentPhotoKeys || []), post.photoKey]))
          : prev.usedMomentPhotoKeys,
      }));

      if (viewRef.current !== 'moments') {
        const displayName = activeChar.remark || activeChar.nickname || activeChar.name;
        const previewText = post.imageUrl
          ? `发了新朋友圈 [照片]：${post.text}`
          : `发了新朋友圈：${post.text}`;
        triggerPushNotification(displayName, previewText, {
          actionLabel: '去看看',
          targetAction: 'moments',
          targetApp: 'moments',
        });
      }
    } catch {
      // ignore transient network failures for background auto-moment
    } finally {
      autoMomentInFlightRef.current = false;
    }
  }, [triggerPushNotification]);

  useEffect(() => {
    // 使用过程中每 90 秒检查一次（重进或切换 API 后 5 分钟内不自动触发），45 分钟冷却
    const periodicId = window.setInterval(() => {
      if (activeCall || incomingCall) return;
      const cur = latestStateRef.current;
      const nowMs = Date.now();
      if (
        nowMs - appBootedAtRef.current < 5 * 60 * 1000 ||
        nowMs - lastApiConfigChangedAtRef.current < 5 * 60 * 1000
      ) {
        return;
      }
      const elapsedSinceLast = nowMs - (cur.lastAutoMomentAt || 0);
      if (elapsedSinceLast < 45 * 60 * 1000) return;
      if (Math.random() < 0.06) {
        void triggerAutonomousLoadMoment();
      }
    }, 90000);

    return () => {
      window.clearInterval(periodicId);
    };
  }, [activeCall, incomingCall, triggerAutonomousLoadMoment]);

  const handleRequestProxyPay = (product: ShopProduct, address: ShopAddress) => {
    const nowTs = Date.now();
    const orderId = `ord_proxy_${nowTs}`;
    const newOrder: ShopOrder = {
      id: orderId,
      productId: product.id,
      productName: product.name,
      shopName: product.shopName,
      category: product.category,
      price: product.price,
      quantity: 1,
      mode: 'char_pay',
      status: 'waiting_char_pay',
      address,
      createdAt: nowTs,
    };
    const proxyMsg: ChatMessage = {
      id: `card_proxy_${nowTs}`,
      characterId: activeCharacter.id,
      sender: 'user',
      text: `[请${activeCharacter.nickname || activeCharacter.name}代付] ${product.name} ¥${product.price.toFixed(2)}`,
      timestamp: nowTs,
      card: {
        kind: 'pay_request',
        orderId,
        productId: product.id,
        productName: product.name,
        productPrice: product.price,
        productCategory: product.category,
        addressTitle: `${address.districtName} ${address.streetDetail}`,
        status: 'pending',
        payForMode: 'proxy_pay',
      },
    };
    setState((prev) => ({
      ...prev,
      shopOrders: [newOrder, ...prev.shopOrders],
      messages: [...prev.messages, proxyMsg],
    }));
  };

  const handleAcceptProxyOrders = (orderIds: string[]) => {
    setState((prev) => ({
      ...prev,
      shopOrders: prev.shopOrders.map((o) =>
        orderIds.includes(o.id) ? { ...o, status: 'paid_by_char' } : o
      ),
    }));
  };

  const handleSavePhotoToLoadAlbum = useCallback((url: string, caption?: string) => {
    if (!url) return;
    setState((prev) => {
      const existing = prev.loadAlbumPhotos || [];
      if (existing.some((p) => p.url === url)) return prev;
      const nextItem = {
        id: `alb_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        url,
        caption: caption || '你发给我的照片',
        createdAt: Date.now(),
      };
      return {
        ...prev,
        loadAlbumPhotos: [nextItem, ...existing].slice(0, 80),
      };
    });
  }, []);

  const handleDownloadSingleHtml = () => {
    const html = generateSingleFileHtml(state);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'xiaoshouji-offline.html';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const currentScreenSnapshot = useMemo(() => {
    switch (view) {
      case 'home': {
        const recentMood = `心情值 ${moodScore}/100`;
        const weatherDesc = state.weatherCache
          ? `天气 ${state.weatherCache.conditionText} ${state.weatherCache.tempC}℃`
          : '';
        return `当前画面：手机桌面第 ${desktopPage + 1} 页（${[recentMood, weatherDesc]
          .filter(Boolean)
          .join('，')}）`;
      }
      case 'browser': {
        if (activeBrowserSnapshot) {
          return `当前画面：浏览器页面\n标题：${activeBrowserSnapshot.title}\n来源：${activeBrowserSnapshot.domain}（${activeBrowserSnapshot.category}）\n摘要：${activeBrowserSnapshot.summary}\n正文节选：${activeBrowserSnapshot.content.slice(0, 1000)}`;
        }
        const latest = state.browserHistory[0];
        return latest
          ? `当前画面：浏览器\n最近打开：${latest.title}（${latest.domain}）\n摘要：${latest.summary}\n正文节选：${latest.content.slice(0, 800)}`
          : '当前画面：浏览器首页（正在逛推荐专题与热搜区）';
      }
      case 'shop': {
        const cartNames = (state.shopCart || [])
          .slice(0, 4)
          .map((c) => {
            const prod = SHOP_CATALOG.find((p) => p.id === c.productId);
            return `${prod?.name || c.productId}x${c.quantity}`;
          })
          .join('、');
        const orderNames = (state.shopOrders || [])
          .slice(0, 3)
          .map((o) => o.productName)
          .join('、');
        return `当前画面：线上商城（${state.shopLastTab || 'mall'}）${
          cartNames ? `\n购物车：${cartNames}` : ''
        }${orderNames ? `\n近期订单：${orderNames}` : ''}`;
      }
      case 'takeout': {
        const activeTakeouts = (
          state.takeoutOrders && state.takeoutOrders.length > 0
            ? state.takeoutOrders
            : state.myShopState?.takeoutOrders || []
        ).slice(0, 3);
        const stageLabel = (st: string) =>
          st === 'assigning_rider'
            ? '等待骑手接单'
            : st === 'delivering'
            ? '骑手配送中'
            : st === 'arrived_pause'
            ? '骑手已送达待签收'
            : '已签收完成';
        const desc = activeTakeouts
          .map((o) => `${o.shopName}·${o.foodTitle}（${stageLabel(o.stage)}）`)
          .join('；');
        return `当前画面：外卖点餐页面${desc ? `\n近期外卖订单：${desc}` : '\n正在挑外卖美食'}`;
      }
      case 'chat': {
        const tail = state.messages
          .filter((m) => m.characterId === activeCharacter.id)
          .slice(-4)
          .map((m) => `${m.sender === 'character' ? activeCharacter.name : state.userPersona.name}: ${m.text}`)
          .join('\n');
        return `当前画面：与${activeCharacter.name}的微信聊天页${tail ? `\n最近对话：\n${tail}` : ''}`;
      }
      case 'contacts': {
        const tail = (state.contactsState?.messages || [])
          .slice(-3)
          .map((m) => `${m.sender === 'load' ? activeCharacter.name : state.userPersona.name}: ${m.text}`)
          .join('；');
        return `当前画面：通讯录/短信聊天列表${tail ? `\n近期短信：${tail}` : ''}`;
      }
      case 'moments': {
        const posts = (state.moments || [])
          .slice(0, 3)
          .map((p) => `${p.authorName}: ${p.text.slice(0, 70)}`)
          .join('\n');
        return `当前画面：朋友圈动态页${posts ? `\n最新动态：\n${posts}` : ''}`;
      }
      case 'xforum':
        return '当前画面：社区热帖论坛（正在刷匿名帖子与讨论）';
      case 'wallet':
        return `当前画面：钱包页面（当前余额 ${state.walletBalance.toFixed(2)}，亲密付月额度 ${(
          state.familyCard?.monthlyLimit ?? 0
        ).toFixed(0)}）`;
      case 'schedule': {
        const items = (state.schedules || [])
          .slice(0, 4)
          .map((s) => `${s.startTime} ${s.title}`)
          .join('；');
        return `当前画面：日程表${items ? `\n安排：${items}` : ''}`;
      }
      case 'diary': {
        const latest = state.diaries?.[0];
        return `当前画面：日记本${
          latest ? `\n最近一篇：《${latest.title}》- ${latest.content.slice(0, 120)}` : ''
        }`;
      }
      case 'wish': {
        const list = (state.wishes || [])
          .slice(0, 4)
          .map((w) => w.text)
          .join('；');
        return `当前画面：心愿清单${list ? `\n愿望：${list}` : ''}`;
      }
      case 'music': {
        const curTrack = (state.musicTracks || []).find((t) => t.id === state.activeTrackId);
        return `当前画面：音乐播放器（${
          curTrack ? `曲目《${curTrack.title}》- ${curTrack.artist}` : '正在选歌'
        }，${state.isPlayingMusic ? '播放中' : '暂停中'}）`;
      }
      case 'location':
        return `当前画面：定位与天气页面（位置：${
          state.gpsLocation?.addressLabel || state.gpsLocation?.city || '定位中'
        }${
          state.weatherCache
            ? `，天气：${state.weatherCache.conditionText} ${state.weatherCache.tempC}℃`
            : ''
        }）`;
      case 'memory': {
        const mems = (state.memories || [])
          .slice(0, 3)
          .map((m) => m.title)
          .join('、');
        return `当前画面：记忆库${mems ? `（最近记忆：${mems}）` : ''}`;
      }
      case 'engine':
        return `当前画面：系统设定页面（当前接口模式：${
          state.engine.apiMode === 'custom' ? '自定义 API' : '内置免费 API'
        }）`;
      case 'character':
        return `当前画面：人设卡管理（当前角色：${activeCharacter.name}）`;
      case 'worldbook':
        return `当前画面：世界书设定（共 ${state.worldbook.length} 条设定）`;
      case 'inspiration':
        return '当前画面：灵感碎片页面';
      case 'add_contact':
        return '当前画面：添加联系人页面';
      case 'locks':
        return '当前画面：应用锁管理页面';
      default:
        return `当前画面：${String(view)}`;
    }
  }, [
    view,
    desktopPage,
    moodScore,
    activeBrowserSnapshot,
    state.weatherCache,
    state.browserHistory,
    state.shopLastTab,
    state.shopCart,
    state.shopOrders,
    state.takeoutOrders,
    state.myShopState?.takeoutOrders,
    state.messages,
    state.userPersona.name,
    state.contactsState?.messages,
    state.moments,
    state.walletBalance,
    state.familyCard?.monthlyLimit,
    state.schedules,
    state.diaries,
    state.wishes,
    state.musicTracks,
    state.activeTrackId,
    state.isPlayingMusic,
    state.gpsLocation,
    state.memories,
    state.engine.apiMode,
    state.worldbook.length,
    activeCharacter.id,
    activeCharacter.name,
  ]);

  const isPureDesktop = state.settings.desktopMode === 'pure';

  return (
    <div
      onPointerDownCapture={() => unlockVoicePlayback()}
      onKeyDownCapture={() => unlockVoicePlayback()}
      className="min-h-[100dvh] w-full bg-[#F2F3F7] text-zinc-900 flex flex-col relative"
    >
      <div className="flex-1 w-full lg:flex lg:items-center lg:justify-center lg:gap-10 lg:px-8 lg:py-4 relative">
        {isPureDesktop && !isStandaloneCompanionEntry && (
        <button
          type="button"
          onClick={() =>
            setState((prev) => ({
              ...prev,
              settings: { ...prev.settings, desktopMode: 'workbench' },
            }))
          }
          className="hidden lg:flex items-center gap-1.5 fixed top-4 right-5 h-9 px-3 rounded-xl bg-white border border-zinc-200 text-xs font-bold text-zinc-800 hover:bg-zinc-50 shadow-xs z-30"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          <span>展开工作台</span>
        </button>
      )}

      {/* Vertical Mini-Phone Device Frame (Crisp White Shell) */}
      <main
        onClick={(e) => {
          if (activeCall || incomingCall) return;
          if ((e.target as HTMLElement).closest('button, input, textarea, a, label, [data-no-dblclick]')) {
            return;
          }
          const nowTs = Date.now();
          const prev = tripleClickRef.current;
          const nextCount = nowTs - prev.lastAt < 480 ? prev.count + 1 : 1;
          if (nextCount >= 3) {
            tripleClickRef.current = { count: 0, lastAt: 0 };
            setChibiSummonSignal((s) => ({ seq: (s?.seq || 0) + 1 }));
          } else {
            tripleClickRef.current = { count: nextCount, lastAt: nowTs };
          }
        }}
        className="w-full h-[100dvh] lg:w-[392px] lg:h-[min(816px,calc(100dvh-2rem))] lg:rounded-[44px] lg:border-[5px] lg:border-white lg:ring-[1.5px] lg:ring-zinc-300/80 lg:shadow-[0_24px_64px_rgba(15,23,42,0.14)] bg-white flex flex-col overflow-hidden relative shrink-0 transition-[width,border-radius] duration-300"
      >
        {/* Persistent Background Music Audio Element */}
        <audio
          ref={musicAudioRef}
          onCanPlay={(e) => {
            if (state.isPlayingMusic && e.currentTarget.paused) {
              void e.currentTarget.play().catch(() => {});
            }
          }}
          onLoadedMetadata={(e) => {
            const el = e.currentTarget;
            if (Number.isFinite(el.duration) && el.duration > 0) {
              setMusicProgress((prev) => ({ ...prev, durationSec: el.duration }));
            }
          }}
          onTimeUpdate={(e) => {
            const el = e.currentTarget;
            setMusicProgress({
              currentSec: Number.isFinite(el.currentTime) ? el.currentTime : 0,
              durationSec: Number.isFinite(el.duration) ? el.duration : 0,
            });
          }}
          onEnded={() => {
            const tracks = state.musicTracks || DEFAULT_STATE.musicTracks || [];
            const loopEnabled = state.musicLoopEnabled !== false;
            if (tracks.length === 0) return;
            const curIdx = tracks.findIndex((t) => t.id === state.activeTrackId);
            const safeIdx = curIdx >= 0 ? curIdx : 0;
            if (tracks.length === 1) {
              if (loopEnabled) {
                const el = musicAudioRef.current;
                if (el) {
                  el.currentTime = 0;
                  void el.play().catch(() => {});
                }
              } else {
                setState((prev) => ({ ...prev, isPlayingMusic: false }));
              }
              return;
            }
            if (safeIdx >= tracks.length - 1 && !loopEnabled) {
              setState((prev) => ({ ...prev, isPlayingMusic: false }));
              return;
            }
            const next = tracks[(safeIdx + 1) % tracks.length];
            setState((prev) => ({ ...prev, activeTrackId: next.id, isPlayingMusic: true }));
          }}
        />

        {view === 'home' && (
          <HomeDesktop
            timeText={timeText}
            wallpaper={state.settings.desktopWallpaper}
            desktopTheme={state.settings.desktopTheme || 'dark_editorial'}
            gridColumns={state.settings.gridColumns}
            footerText={state.settings.desktopFooterText}
            activeCharacter={activeCharacter}
            unreadHint={latestMessage?.text}
            worldbookCount={scopedWorldbookCount}
            memoryCount={scopedMemoryCount}
            walletBalance={state.walletBalance}
            shopCount={SHOP_CATALOG.length}
            browserCount={state.browserHistory.length}
            wishCount={(state.wishes || []).length}
            musicTrackCount={(state.musicTracks || DEFAULT_STATE.musicTracks || []).length}
            momentsCount={(state.moments || []).length}
            companionSubtitle={`${activeCharacter.name} 陪着你`}
            lockedApps={state.lockedApps}
            customAppIcons={state.settings.customAppIcons}
            onUpdateCustomAppIcon={(appId, iconValue) =>
              setState((prev) => {
                const nextIcons = { ...(prev.settings.customAppIcons || {}) };
                if (iconValue) {
                  nextIcons[appId] = iconValue;
                } else {
                  delete nextIcons[appId];
                }
                return {
                  ...prev,
                  settings: { ...prev.settings, customAppIcons: nextIcons },
                };
              })
            }
            currentPage={desktopPage}
            onChangePage={setDesktopPage}
            gridOrder={state.settings.desktopGridOrder}
            dockOrder={state.settings.desktopDockOrder}
            desktopPages={state.settings.desktopPages}
            desktopFolders={state.settings.desktopFolders}
            desktopWidgets={state.settings.desktopWidgets}
            timePage={state.settings.desktopTimePage ?? 0}
            timeSlot={state.settings.desktopTimeSlot ?? 'top'}
            moodPage={state.settings.desktopMoodPage ?? 1}
            moodSlot={state.settings.desktopMoodSlot ?? 'top'}
            headerOrder={state.settings.desktopHeaderOrder ?? 'time_first'}
            onUpdateBuiltInPlacement={({ timePage, timeSlot, moodPage, moodSlot, headerOrder }) => {
              const desktopLayoutUpdatedAt = Date.now();
              setState((prev) => {
                const nextTimePage = timePage ?? prev.settings.desktopTimePage ?? 0;
                const nextTimeSlot = timeSlot ?? prev.settings.desktopTimeSlot ?? 'top';
                const nextMoodPage = moodPage ?? prev.settings.desktopMoodPage ?? 1;
                const nextMoodSlot = moodSlot ?? prev.settings.desktopMoodSlot ?? 'top';
                const nextHeaderOrder = headerOrder ?? prev.settings.desktopHeaderOrder ?? 'time_first';
                const gridOrder = prev.settings.desktopGridOrder || DEFAULT_STATE.settings.desktopGridOrder!;
                const dockOrder = prev.settings.desktopDockOrder || DEFAULT_STATE.settings.desktopDockOrder!;
                saveProtectedDesktopLayout(gridOrder, dockOrder, desktopLayoutUpdatedAt, true, {
                  desktopPages: prev.settings.desktopPages,
                  desktopFolders: prev.settings.desktopFolders,
                  desktopWidgets: prev.settings.desktopWidgets,
                  desktopTimePage: nextTimePage,
                  desktopTimeSlot: nextTimeSlot,
                  desktopMoodPage: nextMoodPage,
                  desktopMoodSlot: nextMoodSlot,
                  desktopHeaderOrder: nextHeaderOrder,
                  desktopMoodRestoredV1: true,
                  desktopPage3PrunedV1: true,
                });
                const next: AppState = {
                  ...prev,
                  settings: {
                    ...prev.settings,
                    desktopTimePage: nextTimePage,
                    desktopTimeSlot: nextTimeSlot,
                    desktopMoodPage: nextMoodPage,
                    desktopMoodSlot: nextMoodSlot,
                    desktopHeaderOrder: nextHeaderOrder,
                    desktopMoodRestoredV1: true,
                    desktopPage3PrunedV1: true,
                    desktopLayoutUpdatedAt,
                  },
                };
                latestStateRef.current = next;
                return next;
              });
            }}
            onUpdateDesktopLayout={({ gridOrder, dockOrder, pages, folders, widgets }) => {
              const desktopLayoutUpdatedAt = Date.now();
              const curSettings = latestStateRef.current.settings;
              saveProtectedDesktopLayout(gridOrder, dockOrder, desktopLayoutUpdatedAt, true, {
                desktopPages: pages,
                desktopFolders: folders,
                desktopWidgets: widgets,
                desktopTimePage: curSettings.desktopTimePage,
                desktopTimeSlot: curSettings.desktopTimeSlot,
                desktopMoodPage: curSettings.desktopMoodPage,
                desktopMoodSlot: curSettings.desktopMoodSlot,
                desktopHeaderOrder: curSettings.desktopHeaderOrder,
                desktopMoodRestoredV1: true,
                desktopPage3PrunedV1: true,
              });
              setState((prev) => {
                const next: AppState = {
                  ...prev,
                  settings: {
                    ...prev.settings,
                    desktopGridOrder: gridOrder,
                    desktopDockOrder: dockOrder,
                    desktopPages: pages,
                    desktopFolders: folders,
                    desktopWidgets: widgets,
                    desktopMoodRestoredV1: true,
                    desktopPage3PrunedV1: true,
                    desktopLayoutUpdatedAt,
                  },
                };
                latestStateRef.current = next;
                return next;
              });
            }}
            onUpdateIconOrder={(desktopGridOrder, desktopDockOrder) => {
              const desktopLayoutUpdatedAt = Date.now();
              const curSettings = latestStateRef.current.settings;
              saveProtectedDesktopLayout(desktopGridOrder, desktopDockOrder, desktopLayoutUpdatedAt, true, {
                desktopPages: curSettings.desktopPages,
                desktopFolders: curSettings.desktopFolders,
                desktopWidgets: curSettings.desktopWidgets,
                desktopTimePage: curSettings.desktopTimePage,
                desktopTimeSlot: curSettings.desktopTimeSlot,
                desktopMoodPage: curSettings.desktopMoodPage,
                desktopMoodSlot: curSettings.desktopMoodSlot,
                desktopHeaderOrder: curSettings.desktopHeaderOrder,
                desktopMoodRestoredV1: true,
                desktopPage3PrunedV1: true,
              });
              setState((prev) => {
                const next: AppState = {
                  ...prev,
                  settings: {
                    ...prev.settings,
                    desktopGridOrder,
                    desktopDockOrder,
                    desktopLayoutUpdatedAt,
                  },
                };
                latestStateRef.current = next;
                return next;
              });
            }}
            onUpdateWallpaper={(desktopWallpaper) =>
              setState((prev) => ({
                ...prev,
                settings: {
                  ...prev.settings,
                  desktopWallpaper,
                  desktopThemeCustomized: true,
                },
              }))
            }
            onOpenApp={handleOpenAppFromDesktop}
            moodScore={moodScore}
          />
        )}

        {view === 'chat' && (
          <ChatApp
            timeText={timeText}
            dateText={dateText}
            walletBalance={state.walletBalance}
            familyCard={activeFamilyCard}
            weatherSnapshot={state.weatherCache}
            gpsLocation={state.gpsLocation}
            companionOutfit={state.companionOutfit}
            companionDecor={state.companionDecor || 'pure_black'}
            schedules={state.schedules}
            fixedRoutines={state.fixedRoutines}
            pendingCheckinPrompt={pendingCheckinPrompt}
            onClearPendingCheckinPrompt={() => setPendingCheckinPrompt(false)}
            sentCheckinPhotoKeys={state.sentCheckinPhotoKeys || []}
            loadPhoneUnlocked={Boolean(state.loadPhoneUnlocked)}
            characters={state.characters}
            activeCharacter={activeCharacter}
            userPersona={state.userPersona}
            worldbook={state.worldbook}
            memories={state.memories}
            allMessages={state.messages}
            engine={state.engine}
            bubbleTheme={state.settings.bubbleTheme}
            customStickers={state.customStickers || []}
            onBack={() => navigateTo('home')}
            onSelectCharacter={handleSelectCharacter}
            onCreateCharacter={handleCreateCharacter}
            onUpdateMessages={(messages) => setState((prev) => ({ ...prev, messages }))}
            onUpdateCustomStickers={(customStickers) =>
              setState((prev) => ({ ...prev, customStickers }))
            }
            onUpdateBalance={(walletBalance) => setState((prev) => ({ ...prev, walletBalance }))}
            onSpendFamilyCard={handleSpendFamilyCard}
            onRefundTransfer={(amount, usedFamilyCard, reason) => {
              const nowTs = Date.now();
              setState((prev) => {
                const currentCard = prev.familyCard || DEFAULT_STATE.familyCard!;
                const nextWallet = usedFamilyCard
                  ? prev.walletBalance
                  : Number((prev.walletBalance + amount).toFixed(2));
                const nextCard = usedFamilyCard
                  ? {
                      ...currentCard,
                      monthlySpent: Math.max(
                        0,
                        Number((currentCard.monthlySpent - amount).toFixed(2))
                      ),
                    }
                  : currentCard;
                const refundTx: WalletTransaction = {
                  id: `tx_refund_${nowTs}_${Math.random().toString(36).slice(2, 5)}`,
                  title: reason,
                  subtitle: usedFamilyCard ? '亲属卡额度已退还' : '零钱退回',
                  amount: Number(amount.toFixed(2)),
                  type: 'income',
                  category: usedFamilyCard ? 'family_card' : 'transfer',
                  timestamp: nowTs,
                };
                const nextState: AppState = {
                  ...prev,
                  walletBalance: nextWallet,
                  familyCard: nextCard,
                  walletTransactions: [refundTx, ...prev.walletTransactions],
                };
                saveProtectedWallet(nextState);
                return nextState;
              });
            }}
            onRecordWalletTx={handleRecordWalletTx}
            onAcceptProxyOrders={handleAcceptProxyOrders}
            onOpenApp={(appId) => {
              if (appId === 'character') {
                setCharacterReturnView('chat');
              }
              navigateTo(appId);
            }}
            onStartCall={(mode) => {
              unlockVoicePlayback();
              setActiveCall({ mode, isIncomingFromChar: false });
            }}
            onLockApp={handleLockApp}
            onMarkPhotoSent={(photoKey) =>
              setState((prev) => ({
                ...prev,
                sentCheckinPhotoKeys: Array.from(
                  new Set([...(prev.sentCheckinPhotoKeys || []), photoKey])
                ),
              }))
            }
            onCharBuyMallGift={handleCharBuyMallGift}
            onCharOrderTakeout={handleCharOrderTakeout}
            onCharRequestCheckinNotice={handleCharRequestCheckinNotice}
            onCharIncomingCall={handleCharIncomingCall}
            onUnlockLoadPhone={() => handleUnlockLoadPhone()}
            onOpenLoadPhone={() => setShowLoadPhoneModal(true)}
            pendingUnlockAppId={pendingUnlockAppId}
            pendingUnlockLockInfo={
              pendingUnlockAppId ? state.lockedApps?.[pendingUnlockAppId] || null : null
            }
            pendingUnlockAppLabel={
              pendingUnlockAppId
                ? LOCKABLE_APP_LABELS[pendingUnlockAppId] || pendingUnlockAppId
                : ''
            }
            onClearPendingUnlock={() => setPendingUnlockAppId(null)}
            onUnlockApp={handleUnlockApp}
            onConsumeHint={handleConsumeLockHint}
            onMarkMessagesSeen={handleMarkMessagesSeen}
            onUserReplied={handleUserReplied}
            onUpdateUserPersona={(userPersona) => {
              const stamped = { ...userPersona, updatedAt: Date.now() };
              saveProtectedUserPersona(stamped, true);
              setState((prev) => {
                const next = { ...prev, userPersona: stamped };
                latestStateRef.current = next;
                return next;
              });
            }}
            bankService={state.bankService || DEFAULT_STATE.bankService!}
            walletTransactions={state.walletTransactions}
            onUpdateBankService={(bankService) =>
              setState((prev) => ({ ...prev, bankService }))
            }
            onBankRecharge={handleBankRecharge}
            onBankUnbindFamilyCard={handleBankUnbindFamilyCard}
            onBankRebindFamilyCard={handleBankRebindFamilyCard}
            onBankIssueSecondaryCard={handleIssueSecondaryCard}
            chatWallpaper={state.settings.chatWallpaper || ''}
            unifiedWallpaper={state.settings.unifiedChatWallpaper || ''}
            bankServiceWallpaper={state.settings.bankServiceWallpaper}
            onUpdateChatWallpaper={(chatWallpaper) =>
              setState((prev) => {
                const nextSettings = { ...prev.settings, chatWallpaper };
                saveProtectedChatWallpapers(nextSettings);
                return {
                  ...prev,
                  settings: nextSettings,
                };
              })
            }
            onUpdateBankServiceWallpaper={(bankServiceWallpaper) =>
              setState((prev) => {
                const nextSettings = { ...prev.settings, bankServiceWallpaper };
                saveProtectedChatWallpapers(nextSettings);
                return {
                  ...prev,
                  settings: nextSettings,
                };
              })
            }
            extraCards={state.extraCards || []}
            onAddExtraCard={handleAddExtraCard}
            autoPlayVoice={state.settings.autoPlayVoice !== false}
            onToggleAutoPlayVoice={() =>
              setState((prev) => ({
                ...prev,
                settings: {
                  ...prev.settings,
                  autoPlayVoice: !(prev.settings.autoPlayVoice !== false),
                },
              }))
            }
            shopOrders={state.shopOrders}
            wishes={state.wishes || []}
            disableLoadNotifications={Boolean(state.settings.disableLoadNotifications)}
            onToggleDisableLoadNotifications={handleToggleDisableLoadNotifications}
            onSavePhotoToLoadAlbum={handleSavePhotoToLoadAlbum}
            moodScore={moodScore}
            listeningMusic={(() => {
              const tracks = state.musicTracks || DEFAULT_STATE.musicTracks || [];
              const trk = tracks.find((t) => t.id === state.activeTrackId) || tracks[0];
              if (!trk) return undefined;
              return {
                title: trk.title,
                artist: trk.artist,
                isPlaying: Boolean(state.isPlayingMusic),
                currentTimeSec: musicProgress.currentSec,
                durationSec: musicProgress.durationSec,
              };
            })()}
            userRemarkByChar={state.userRemarksByChar?.[activeCharacter.id] || ''}
            onUpdateCharacterRemark={(charId, remark) =>
              setState((prev) => ({
                ...prev,
                characters: prev.characters.map((c) => (c.id === charId ? { ...c, remark } : c)),
              }))
            }
            onUpdateCharacterAvatar={(charId, avatar) =>
              setState((prev) => ({
                ...prev,
                characters: prev.characters.map((c) => (c.id === charId ? { ...c, avatar } : c)),
              }))
            }
            onUpdateUserRemarkByChar={(charId, remark) =>
              setState((prev) => ({
                ...prev,
                userRemarksByChar: {
                  ...(prev.userRemarksByChar || {}),
                  [charId]: remark,
                },
              }))
            }
            moments={state.moments || []}
            momentsCoverImage={state.momentsCoverImage}
            loadMomentsCoverImage={state.loadMomentsCoverImage}
            onUpdateMoments={(moments) => setState((prev) => ({ ...prev, moments }))}
            onUpdateMomentsCoverImage={(momentsCoverImage) => {
              saveProtectedMomentsCover(momentsCoverImage);
              setState((prev) => ({ ...prev, momentsCoverImage }));
            }}
            onUpdateLoadMomentsCoverImage={(loadMomentsCoverImage) =>
              setState((prev) => ({ ...prev, loadMomentsCoverImage }))
            }
            onOpenMoments={() => navigateTo('moments')}
            heartVoice={state.currentHeartVoice}
            onUpdateHeartVoice={(currentHeartVoice) =>
              setState((prev) => ({ ...prev, currentHeartVoice }))
            }
            usedMomentPhotoKeys={state.usedMomentPhotoKeys || []}
            onMarkMomentPhotoUsed={(photoKey) =>
              setState((prev) => ({
                ...prev,
                usedMomentPhotoKeys: Array.from(
                  new Set([...(prev.usedMomentPhotoKeys || []), photoKey])
                ),
              }))
            }
            browserHistory={state.browserHistory}
            contactsMessages={state.contactsState?.messages || []}
            companionMessages={state.companionMessages}
            callMessages={state.callHistoryMessages || []}
            internalRollingMemory={
              state.internalMemories?.[activeCharacter.id]?.rollingSummary || ''
            }
            blockedChannels={state.blockedChannels || DEFAULT_STATE.blockedChannels!}
            onBlockChannel={handleBlockChannel}
            onUnblockChannel={handleUnblockChannel}
            currencyConfig={state.currencyConfig || DEFAULT_STATE.currencyConfig!}
            userBirthday={state.settings.userBirthday}
            groupChatMessages={state.groupChatMessages || []}
            onUpdateGroupChatMessages={(groupChatMessages) =>
              setState((prev) => ({ ...prev, groupChatMessages }))
            }
            groupChatExited={Boolean(state.groupChatExited)}
            groupChatName={state.groupChatName || '相亲相爱一家人'}
            groupChatAvatar={state.groupChatAvatar || ''}
            onUpdateGroupChatMeta={(groupChatName, groupChatAvatar) =>
              setState((prev) => ({ ...prev, groupChatName, groupChatAvatar }))
            }
            onLeaveGroupChat={() =>
              setState((prev) => ({
                ...prev,
                groupChatExited: true,
                pinnedChatIds: (prev.pinnedChatIds || []).filter((id) => id !== 'group'),
              }))
            }
            onRejoinGroupChat={() =>
              setState((prev) => ({
                ...prev,
                groupChatExited: false,
              }))
            }
            pinnedChatIds={state.pinnedChatIds || []}
            onTogglePinChat={(chatId) =>
              setState((prev) => {
                const cur = prev.pinnedChatIds || [];
                const next = cur.includes(chatId)
                  ? cur.filter((id) => id !== chatId)
                  : [chatId, ...cur];
                return { ...prev, pinnedChatIds: next };
              })
            }
            crossCharacterLogs={(() => {
              const parts: string[] = [];
              const compLines = state.companionMessages
                .filter((m) => m.characterId === 'char_zuojian' || m.characterId === 'char_linchuang')
                .slice(-8)
                .map((m) => {
                  const who = m.characterId === 'char_zuojian' ? '左见' : '林创';
                  return `[陪伴/${who}] ${m.sender === 'user' ? state.userPersona.name : who}：${m.text}`;
                });
              if (compLines.length > 0) parts.push(compLines.join('\n'));
              const wxLines = state.messages
                .filter((m) => m.characterId === 'char_zuojian' || m.characterId === 'char_linchuang')
                .slice(-8)
                .map((m) => {
                  const who = m.characterId === 'char_zuojian' ? '左见' : '林创';
                  return `[微信私聊/${who}] ${m.sender === 'user' ? state.userPersona.name : who}：${m.text}`;
                });
              if (wxLines.length > 0) parts.push(wxLines.join('\n'));
              const grpLines = (state.groupChatMessages || [])
                .slice(-6)
                .map((m) => `[微信三人群] ${m.senderName}：${m.text}`);
              if (grpLines.length > 0) parts.push(grpLines.join('\n'));
              return parts.join('\n');
            })()}
            companionRemovedCharIds={state.companionRemovedCharIds || []}
            rivalInteractionHeat={state.rivalInteractionHeat || 0}
            onLoadArchiveAction={handleLoadArchiveAction}
            onRivalWechatTurn={handleRivalInteraction}
            onUpdateCurrencyConfig={(nextCfg, walletMultiplier) =>
              setState((prev) => {
                const curCard = prev.familyCard || DEFAULT_STATE.familyCard!;
                const mult = Number.isFinite(walletMultiplier) && walletMultiplier > 0 ? walletMultiplier : 1;
                return {
                  ...prev,
                  currencyConfig: nextCfg,
                  walletBalance: Number((prev.walletBalance * mult).toFixed(2)),
                  familyCard: {
                    ...curCard,
                    monthlyLimit: Number((curCard.monthlyLimit * mult).toFixed(2)),
                    monthlySpent: Number((curCard.monthlySpent * mult).toFixed(2)),
                  },
                };
              })
            }
          />
        )}

        {view === 'shop' && (
          <ShopApp
            timeText={timeText}
            characters={state.characters}
            activeCharacter={activeCharacter}
            walletBalance={state.walletBalance}
            familyCard={activeFamilyCard}
            extraCards={state.extraCards || []}
            onAddExtraCard={handleAddExtraCard}
            cart={state.shopCart}
            orders={state.shopOrders}
            addresses={state.shopAddresses}
            pendingProductJump={pendingProductJump}
            navTab={state.shopLastTab || 'mall'}
            onChangeNavTab={(shopLastTab) =>
              setState((prev) => ({ ...prev, shopLastTab }))
            }
            myShopState={state.myShopState || DEFAULT_STATE.myShopState!}
            onUpdateMyShopState={(updater) =>
              setState((prev) => ({
                ...prev,
                myShopState: updater(prev.myShopState || DEFAULT_STATE.myShopState!),
              }))
            }
            buyerProfile={state.buyerProfile || DEFAULT_STATE.buyerProfile!}
            onUpdateBuyerProfile={(buyerProfile) =>
              setState((prev) => ({ ...prev, buyerProfile }))
            }
            buyerOrderExtras={state.buyerOrderExtras || {}}
            onUpdateBuyerOrderExtras={(updater) =>
              setState((prev) => ({
                ...prev,
                buyerOrderExtras: updater(prev.buyerOrderExtras || {}),
              }))
            }
            buyerReviews={state.buyerReviews || []}
            onUpdateBuyerReviews={(buyerReviews) =>
              setState((prev) => ({ ...prev, buyerReviews }))
            }
            onBack={() => navigateTo('home')}
            onUpdateCart={(shopCart) => setState((prev) => ({ ...prev, shopCart }))}
            onUpdateAddresses={(shopAddresses) => setState((prev) => ({ ...prev, shopAddresses }))}
            onUpdateOrderAddress={(orderId, nextAddress) => {
              const nextTitle = `${nextAddress.districtName} ${nextAddress.streetDetail}`.trim();
              setState((prev) => ({
                ...prev,
                shopOrders: prev.shopOrders.map((ord) =>
                  ord.id === orderId ? { ...ord, address: nextAddress } : ord
                ),
                messages: prev.messages.map((msg) =>
                  msg.card && msg.card.orderId === orderId
                    ? { ...msg, card: { ...msg.card, addressTitle: nextTitle } }
                    : msg
                ),
              }));
            }}
            onSelfPurchase={handleSelfPurchase}
            onGiftToCharacter={handleGiftToCharacter}
            onRequestProxyPay={handleRequestProxyPay}
            onTopUpBalance={() => handleTopUpBalance(2000)}
            onGoToChat={() => navigateTo('chat')}
            userPersona={state.userPersona}
            onSellerIncome={(amount, title, subtitle) => {
              if (!Number.isFinite(amount) || amount <= 0) return;
              const tx: WalletTransaction = {
                id: `tx_shop_inc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                title,
                subtitle,
                amount: Number(amount.toFixed(2)),
                type: 'income',
                category: 'shop',
                timestamp: Date.now(),
              };
              setState((prev) => ({
                ...prev,
                walletBalance: Number((prev.walletBalance + amount).toFixed(2)),
                walletTransactions: [tx, ...(prev.walletTransactions || [])].slice(0, 120),
              }));
            }}
            gpsLocation={state.gpsLocation}
            refreshCycle={state.shopRefreshCycle ?? 0}
            lastRefreshAt={state.shopLastRefreshAt ?? Date.now()}
            onRefreshCycle={() =>
              setState((prev) => ({
                ...prev,
                shopRefreshCycle: (prev.shopRefreshCycle ?? 0) + 1,
                shopLastRefreshAt: Date.now(),
              }))
            }
          />
        )}

        {view === 'takeout' && (
          <TakeoutApp
            timeText={timeText}
            recipientDefaultName={state.userPersona.name}
            addresses={state.shopAddresses}
            gpsLocation={state.gpsLocation}
            walletBalance={state.walletBalance}
            extraCards={state.extraCards || []}
            onAddExtraCard={handleAddExtraCard}
            takeoutOrders={
              (state.takeoutOrders && state.takeoutOrders.length > 0
                ? state.takeoutOrders
                : state.myShopState?.takeoutOrders) || []
            }
            refreshCycle={state.takeoutRefreshCycle ?? 0}
            lastRefreshAt={state.takeoutLastRefreshAt ?? Date.now()}
            onRefreshCycle={() =>
              setState((prev) => ({
                ...prev,
                takeoutRefreshCycle: (prev.takeoutRefreshCycle ?? 0) + 1,
                takeoutLastRefreshAt: Date.now(),
              }))
            }
            onUpdateTakeoutOrders={(updater) =>
              setState((prev) => {
                const base =
                  prev.takeoutOrders && prev.takeoutOrders.length > 0
                    ? prev.takeoutOrders
                    : prev.myShopState?.takeoutOrders || [];
                return {
                  ...prev,
                  takeoutOrders: updater(base),
                };
              })
            }
            onDeductWallet={(amount, title, subtitle) => {
              const tx: WalletTransaction = {
                id: `tx_tk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                title,
                subtitle,
                amount: Number(amount.toFixed(2)),
                type: 'expense',
                category: 'shop',
                timestamp: Date.now(),
              };
              setState((prev) => ({
                ...prev,
                walletBalance: Math.max(0, Number((prev.walletBalance - amount).toFixed(2))),
                walletTransactions: [tx, ...(prev.walletTransactions || [])].slice(0, 120),
              }));
            }}
            onCancelOrder={(order) => {
              const refundTx: WalletTransaction = {
                id: `tx_tk_ref_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                title: `退款 · ${order.foodTitle}`,
                subtitle: `${order.shopName} · 取消订单全额退款`,
                amount: Number(order.price.toFixed(2)),
                type: 'income',
                category: 'shop',
                timestamp: Date.now(),
              };
              setState((prev) => {
                const base =
                  prev.takeoutOrders && prev.takeoutOrders.length > 0
                    ? prev.takeoutOrders
                    : prev.myShopState?.takeoutOrders || [];
                return {
                  ...prev,
                  walletBalance: Number((prev.walletBalance + order.price).toFixed(2)),
                  walletTransactions: [refundTx, ...(prev.walletTransactions || [])].slice(0, 120),
                  takeoutOrders: base.filter((o) => o.id !== order.id),
                  myShopState: prev.myShopState
                    ? {
                        ...prev.myShopState,
                        takeoutOrders: (prev.myShopState.takeoutOrders || []).filter(
                          (o) => o.id !== order.id
                        ),
                      }
                    : prev.myShopState,
                };
              });
            }}
            onBack={() => navigateTo('home')}
          />
        )}

        {view === 'wallet' && (
          <WalletApp
            timeText={timeText}
            activeCharacter={activeCharacter}
            walletName={state.walletName}
            cardNumber={state.walletCardNumber}
            cardMasked={state.walletCardMasked}
            balance={state.walletBalance}
            familyCard={activeFamilyCard}
            extraCards={state.extraCards || []}
            onDeleteExtraCard={handleDeleteExtraCard}
            onBack={() => navigateTo('home')}
            onUpdateWalletName={(walletName) => setState((prev) => ({ ...prev, walletName }))}
            onToggleCardMask={() =>
              setState((prev) => ({ ...prev, walletCardMasked: !prev.walletCardMasked }))
            }
            onRegenerateCardNumber={() =>
              setState((prev) => ({
                ...prev,
                walletCardNumber: generateRandomCardNumber(),
              }))
            }
          />
        )}

        {view === 'browser' && (
          <BrowserApp
            timeText={timeText}
            history={state.browserHistory}
            engine={state.engine}
            onBack={() => navigateTo('home')}
            onActivePageChange={setActiveBrowserSnapshot}
            onAddHistoryItem={(item) =>
              setState((prev) => ({
                ...prev,
                browserHistory: [item, ...prev.browserHistory],
              }))
            }
          />
        )}

        {view === 'forum' && (
          <CompanionApp
            timeText={timeText}
            characters={state.characters}
            activeCharacter={activeCharacter}
            onSelectCharacter={handleSelectCharacter}
            companionOutfit={
              (state.companionOutfitsByChar?.[activeCharacter.id] as CompanionOutfit | undefined) ||
              (activeCharacter.id === 'char_linchuang' ? 'uniform' : state.companionOutfit || 'casual')
            }
            onChangeOutfit={(nextOutfit) =>
              setState((prev) => ({
                ...prev,
                companionOutfit: nextOutfit,
                companionOutfitsByChar: {
                  ...(prev.companionOutfitsByChar || {}),
                  [activeCharacter.id]: nextOutfit,
                },
              }))
            }
            removedCharIds={state.companionRemovedCharIds || []}
            archiveNotice={state.companionArchiveNotice || null}
            onDismissArchiveNotice={() =>
              setState((prev) => ({ ...prev, companionArchiveNotice: null }))
            }
            crossCharacterLogs={(() => {
              const parts: string[] = [];
              const compLines = state.companionMessages
                .filter((m) => m.characterId === 'char_zuojian' || m.characterId === 'char_linchuang')
                .slice(-8)
                .map((m) => {
                  const who = m.characterId === 'char_zuojian' ? '左见' : '林创';
                  return `[陪伴/${who}] ${m.sender === 'user' ? state.userPersona.name : who}：${m.text}`;
                });
              if (compLines.length > 0) parts.push(compLines.join('\n'));
              const wxLines = state.messages
                .filter((m) => m.characterId === 'char_zuojian' || m.characterId === 'char_linchuang')
                .slice(-8)
                .map((m) => {
                  const who = m.characterId === 'char_zuojian' ? '左见' : '林创';
                  return `[微信私聊/${who}] ${m.sender === 'user' ? state.userPersona.name : who}：${m.text}`;
                });
              if (wxLines.length > 0) parts.push(wxLines.join('\n'));
              const grpLines = (state.groupChatMessages || [])
                .slice(-6)
                .map((m) => `[微信三人群] ${m.senderName}：${m.text}`);
              if (grpLines.length > 0) parts.push(grpLines.join('\n'));
              return parts.join('\n');
            })()}
            rivalInteractionHeat={state.rivalInteractionHeat || 0}
            onRivalActivityTurn={handleRivalInteraction}
            onLoadArchiveAction={handleLoadArchiveAction}
            userPersona={state.userPersona}
            worldbook={state.worldbook}
            memories={state.memories}
            engine={state.engine}
            decor={state.companionDecor || 'pure_black'}
            defaultEmotion={state.companionDefaultEmotion}
            companionMessages={state.companionMessages}
            callMessages={state.callHistoryMessages || []}
            internalRollingMemory={
              state.internalMemories?.[activeCharacter.id]?.rollingSummary || ''
            }
            weatherSnapshot={state.weatherCache}
            gpsLocation={state.gpsLocation}
            userBirthday={state.settings.userBirthday}
            autoPlayVoice={state.settings.autoPlayVoice !== false}
            onToggleAutoPlayVoice={() =>
              setState((prev) => ({
                ...prev,
                settings: {
                  ...prev.settings,
                  autoPlayVoice: !(prev.settings.autoPlayVoice !== false),
                },
              }))
            }
            onBack={() => navigateTo('home')}
            onChangeDecor={(companionDecor) =>
              setState((prev) => ({ ...prev, companionDecor }))
            }
            onChangeDefaultEmotion={(companionDefaultEmotion) =>
              setState((prev) => ({ ...prev, companionDefaultEmotion }))
            }
            onChangeVoicePreset={() =>
              setState((prev) => {
                const nextEngine = {
                  ...prev.engine,
                  voiceProvider: 'keyless' as const,
                  voicePreset: 'soft_youth' as const,
                  voiceName: 'Puck' as const,
                  voiceBreathLevel: 'whisper' as const,
                };
                saveProtectedProxyConfig(nextEngine);
                return { ...prev, engine: nextEngine };
              })
            }
            onUpdateMessages={(companionMessages) =>
              setState((prev) => ({ ...prev, companionMessages }))
            }
            onSavePhotoToLoadAlbum={handleSavePhotoToLoadAlbum}
            onStartCall={(mode) => {
              unlockVoicePlayback();
              setActiveCall({ mode, isIncomingFromChar: false });
            }}
            onLockApp={handleLockApp}
            onCharBuyMallGift={handleCharBuyMallGift}
            onCharOrderTakeout={handleCharOrderTakeout}
            onCharIncomingCall={handleCharIncomingCall}
            moodScore={moodScore}
            onUserSpoke={handleUserReplied}
            onOpenLocks={() => navigateTo('locks')}
            wechatMessages={state.messages}
            contactsMessages={state.contactsState?.messages || []}
            browserHistory={state.browserHistory}
            blockedChannels={state.blockedChannels || DEFAULT_STATE.blockedChannels!}
            isStandaloneCompanionEntry={isStandaloneCompanionEntry}
            onTriggerAngryIntrusion={(line) => {
              setAngryIntrusion({
                id: `intrude_${Date.now()}`,
                turns: [{ id: `intrude_c_${Date.now()}`, sender: 'character', text: line }],
                input: '',
                isSending: false,
              });
            }}
          />
        )}

        {view === 'location' && (
          <LocationApp
            timeText={timeText}
            characterName={activeCharacter.nickname || activeCharacter.name}
            gpsLocation={state.gpsLocation}
            weatherSnapshot={state.weatherCache}
            isRefreshing={isRefreshingLocation}
            hasDeletedLocation={locationDeleted}
            presetAddress={
              state.shopAddresses.find((a) => a.isDefault && a.id !== 'addr_gps_sync') ||
              state.shopAddresses.find((a) => a.id !== 'addr_gps_sync') ||
              state.shopAddresses[0]
            }
            onBack={() => navigateTo('home')}
            onRefreshLocation={handleRefreshLocation}
            onSetManualLocation={handleSetManualLocation}
            onDeleteCurrentLocation={handleDeleteCurrentLocation}
            onUpdatePresetAddress={handleUpdatePresetAddress}
            onSyncShopAddress={(loc) => {
              setState((prev) => ({
                ...prev,
                shopAddresses: upsertGpsShopAddress(prev.shopAddresses, loc, prev.userPersona.name, true),
              }));
            }}
          />
        )}

        {view === 'game' && (
          <GameApp
            timeText={timeText}
            activeCharacter={activeCharacter}
            characters={state.characters}
            userPersona={state.userPersona}
            worldbook={state.worldbook}
            memories={state.memories}
            engine={state.engine}
            onBack={() => navigateTo('home')}
          />
        )}

        {view === 'character' && (
          <CharacterApp
            timeText={timeText}
            characters={state.characters}
            activeCharacterId={activeCharacter.id}
            userPersona={state.userPersona}
            onBack={() => {
              const target = characterReturnView;
              setCharacterReturnView('home');
              navigateTo(target);
            }}
            onSelectCharacter={handleSelectCharacter}
            onSaveCharacter={handleSaveCharacter}
            onCreateCharacter={handleCreateCharacter}
            onDeleteCharacter={handleDeleteCharacter}
            onSaveUserPersona={(userPersona) => {
              const stamped = { ...userPersona, updatedAt: Date.now() };
              saveProtectedUserPersona(stamped, true);
              setState((prev) => {
                const next = { ...prev, userPersona: stamped };
                latestStateRef.current = next;
                return next;
              });
            }}
          />
        )}

        {view === 'worldbook' && (
          <WorldbookApp
            timeText={timeText}
            entries={state.worldbook}
            activeCharacter={activeCharacter}
            recentMessages={activeCharMessages}
            scanDepth={state.engine.worldbookScanDepth}
            maxEntries={state.engine.maxWorldbookEntries}
            onBack={() => navigateTo('home')}
            onSaveEntries={(worldbook) => setState((prev) => ({ ...prev, worldbook }))}
          />
        )}

        {view === 'memory' && (
          <MemoryApp
            timeText={timeText}
            activeCharacter={activeCharacter}
            userPersona={state.userPersona}
            engine={state.engine}
            memories={state.memories}
            recentMessages={activeCharMessages}
            onBack={() => navigateTo('home')}
            onSaveMemories={(memories) => setState((prev) => ({ ...prev, memories }))}
          />
        )}

        {view === 'engine' && (
          <EngineApp
            timeText={timeText}
            state={state}
            engine={state.engine}
            activeCharacter={activeCharacter}
            userPersona={state.userPersona}
            worldbook={state.worldbook}
            memories={state.memories}
            messages={state.messages}
            onBack={() => navigateTo('home')}
            onSaveEngine={(engine) => setState((prev) => ({ ...prev, engine }))}
            onImportState={(next) => {
              setState(next);
              if (next.lastView) {
                setView((next.lastView as string) === 'lock' ? 'home' : next.lastView);
              }
            }}
            onResetState={() => {
              const reset = clearAppState();
              setState(reset);
              setBirthdayDraft(reset.settings.userBirthday || '');
              setView('home');
            }}
            callVoiceEnabled={state.settings.callVoiceEnabled ?? true}
            onToggleCallVoice={(callVoiceEnabled) =>
              setState((prev) => ({
                ...prev,
                settings: { ...prev.settings, callVoiceEnabled },
              }))
            }
            userBirthday={state.settings.userBirthday || ''}
            onUpdateUserBirthday={(userBirthday) =>
              setState((prev) => ({
                ...prev,
                settings: { ...prev.settings, userBirthday },
              }))
            }
            unifiedWallpaper={state.settings.unifiedChatWallpaper || ''}
            onApplyUnifiedWallpaper={handleApplyUnifiedWallpaper}
            canReopenBlockOption={Boolean(state.blockedChannels?.permanentUnblockLocked)}
            onReopenBlockOption={() => {
              setState((prev) => {
                const nextBlocked = {
                  ...(prev.blockedChannels || DEFAULT_STATE.blockedChannels!),
                  wechat: false,
                  contacts: false,
                  phone: false,
                  permanentUnblockLocked: false,
                };
                const nextLockout = {
                  ...(prev.tripleBlockLockout || DEFAULT_STATE.tripleBlockLockout!),
                  active: false,
                  wrongAttempts: 0,
                };
                saveProtectedBlockLockout(nextBlocked, nextLockout);
                return {
                  ...prev,
                  blockedChannels: nextBlocked,
                  tripleBlockLockout: nextLockout,
                };
              });
            }}
          />
        )}

        {view === 'locks' && (
          <LockedAppsApp
            timeText={timeText}
            lockedApps={state.lockedApps || {}}
            appLabels={LOCKABLE_APP_LABELS}
            activeCharacter={activeCharacter}
            onBack={() => navigateTo('home')}
            onGoWechatUnlock={(appId) => {
              setPendingUnlockAppId(appId);
              navigateTo('chat');
            }}
            onAttemptDirectUnlock={(appId) => setPendingLockModalApp(appId)}
            onForceSelfUnlock={handleUnlockApp}
          />
        )}

        {view === 'diary' && (
          <DiaryApp
            timeText={timeText}
            activeCharacter={activeCharacter}
            userPersona={state.userPersona}
            worldbook={state.worldbook}
            memories={state.memories}
            messages={state.messages}
            engine={state.engine}
            diaries={state.diaries}
            onBack={() => navigateTo('home')}
            onSaveDiaries={(diaries) => setState((prev) => ({ ...prev, diaries }))}
          />
        )}

        {view === 'schedule' && (
          <ScheduleApp
            timeText={timeText}
            activeCharacter={activeCharacter}
            userPersona={state.userPersona}
            worldbook={state.worldbook}
            memories={state.memories}
            engine={state.engine}
            weatherSnapshot={state.weatherCache}
            schedules={state.schedules || []}
            fixedRoutines={state.fixedRoutines || []}
            userSchedules={state.userSchedules || []}
            onBack={() => navigateTo('home')}
            onSaveSchedules={(schedules) => setState((prev) => ({ ...prev, schedules }))}
            onSaveFixedRoutines={(fixedRoutines) =>
              setState((prev) => ({ ...prev, fixedRoutines }))
            }
            onSaveUserSchedules={(userSchedules) =>
              setState((prev) => ({ ...prev, userSchedules }))
            }
          />
        )}

        {view === 'wish' && (
          <WishApp
            timeText={timeText}
            characterName={activeCharacter.remark || activeCharacter.nickname || activeCharacter.name}
            wishes={state.wishes || []}
            onBack={() => navigateTo('home')}
            onAddWish={(text) => {
              const nowTs = Date.now();
              const newWish: WishItem = {
                id: `wish_${nowTs}`,
                text,
                createdAt: nowTs,
              };
              const newMemory: MemoryItem = {
                id: `mem_wish_${nowTs}`,
                characterId: activeCharacter.id,
                title: '心愿清单',
                content: `${state.userPersona.name} 对着流星许下的愿望：「${text}」`,
                pinned: false,
                enabled: true,
                createdAt: nowTs,
                source: 'ai',
              };
              setState((prev) => ({
                ...prev,
                wishes: [newWish, ...(prev.wishes || [])],
                memories: [newMemory, ...prev.memories],
              }));
            }}
            onDeleteWish={(id) =>
              setState((prev) => ({
                ...prev,
                wishes: (prev.wishes || []).filter((w) => w.id !== id),
              }))
            }
          />
        )}

        {view === 'inspiration' && (
          <InspirationApp
            timeText={timeText}
            characterName={activeCharacter.remark || activeCharacter.nickname || activeCharacter.name}
            onBack={() => navigateTo('home')}
            onSendToChat={(text) => {
              const nowTs = Date.now();
              const msg: ChatMessage = {
                id: `msg_insp_${nowTs}`,
                characterId: activeCharacter.id,
                sender: 'user',
                text,
                timestamp: nowTs,
              };
              setState((prev) => ({
                ...prev,
                messages: [...prev.messages, msg],
              }));
              navigateTo('chat');
            }}
          />
        )}

        {view === 'music' && (
          <MusicApp
            timeText={timeText}
            tracks={state.musicTracks || DEFAULT_STATE.musicTracks || []}
            activeTrackId={state.activeTrackId || (state.musicTracks?.[0]?.id ?? '')}
            isPlaying={Boolean(state.isPlayingMusic)}
            loopEnabled={state.musicLoopEnabled !== false}
            currentTimeSec={musicProgress.currentSec}
            durationSec={musicProgress.durationSec}
            activeCharacter={activeCharacter}
            userPersona={state.userPersona}
            onBack={() => navigateTo('home')}
            onSelectTrack={(trackId) =>
              setState((prev) => ({ ...prev, activeTrackId: trackId, isPlayingMusic: true }))
            }
            onTogglePlay={() =>
              setState((prev) => ({ ...prev, isPlayingMusic: !prev.isPlayingMusic }))
            }
            onToggleLoop={() =>
              setState((prev) => ({ ...prev, musicLoopEnabled: !(prev.musicLoopEnabled !== false) }))
            }
            onSeek={(timeSec) => {
              const el = musicAudioRef.current;
              if (!el || !Number.isFinite(timeSec)) return;
              el.currentTime = Math.max(0, timeSec);
              setMusicProgress((prev) => ({ ...prev, currentSec: Math.max(0, timeSec) }));
            }}
            onReorderTrack={(fromIdx, toIdx) => {
              setState((prev) => {
                const list = [...(prev.musicTracks || DEFAULT_STATE.musicTracks || [])];
                if (
                  fromIdx < 0 ||
                  toIdx < 0 ||
                  fromIdx >= list.length ||
                  toIdx >= list.length ||
                  fromIdx === toIdx
                ) {
                  return prev;
                }
                const [moved] = list.splice(fromIdx, 1);
                list.splice(toIdx, 0, moved);
                return { ...prev, musicTracks: list };
              });
            }}
            onPrevTrack={() => {
              const tracks = state.musicTracks || DEFAULT_STATE.musicTracks || [];
              if (tracks.length === 0) return;
              const curIdx = tracks.findIndex((t) => t.id === state.activeTrackId);
              const prevIdx = curIdx <= 0 ? tracks.length - 1 : curIdx - 1;
              setState((prev) => ({ ...prev, activeTrackId: tracks[prevIdx].id, isPlayingMusic: true }));
            }}
            onNextTrack={() => {
              const tracks = state.musicTracks || DEFAULT_STATE.musicTracks || [];
              if (tracks.length === 0) return;
              const curIdx = tracks.findIndex((t) => t.id === state.activeTrackId);
              const nextIdx = (curIdx + 1) % tracks.length;
              setState((prev) => ({ ...prev, activeTrackId: tracks[nextIdx].id, isPlayingMusic: true }));
            }}
            onAddTrack={(track: MusicTrackItem) =>
              setState((prev) => ({
                ...prev,
                musicTracks: [...(prev.musicTracks || DEFAULT_STATE.musicTracks || []), track],
                activeTrackId: prev.activeTrackId || track.id,
                isPlayingMusic: true,
              }))
            }
            onUpdateTrackDuration={(trackId, durationLabel) => {
              void updateTrackMetaDuration(trackId, durationLabel);
              setState((prev) => ({
                ...prev,
                musicTracks: (prev.musicTracks || DEFAULT_STATE.musicTracks || []).map((t) =>
                  t.id === trackId ? { ...t, durationLabel } : t
                ),
              }));
            }}
            onDeleteTrack={(trackId) => {
              const deleted = (state.musicTracks || []).find((t) => t.id === trackId);
              if (deleted?.localBlobId) {
                void deleteTrackAudioBlob(deleted.localBlobId);
              } else {
                void deleteTrackAudioBlob(trackId);
              }
              setState((prev) => {
                const tracks = (prev.musicTracks || DEFAULT_STATE.musicTracks || []).filter(
                  (t) => t.id !== trackId
                );
                return {
                  ...prev,
                  musicTracks: tracks,
                  activeTrackId:
                    prev.activeTrackId === trackId ? tracks[0]?.id || '' : prev.activeTrackId,
                  isPlayingMusic: prev.activeTrackId === trackId ? false : prev.isPlayingMusic,
                };
              });
            }}
          />
        )}

        {view === 'moments' && (
          <MomentsApp
            timeText={timeText}
            activeCharacter={activeCharacter}
            userPersona={state.userPersona}
            moments={state.moments || []}
            coverImage={state.momentsCoverImage}
            loadCoverImage={state.loadMomentsCoverImage}
            weatherSnapshot={state.weatherCache}
            gpsLocation={state.gpsLocation}
            outfit={state.companionOutfit}
            recentMessages={state.messages.filter((m) => m.characterId === activeCharacter.id)}
            memories={state.memories}
            wishes={state.wishes || []}
            engine={state.engine}
            sentCheckinPhotoKeys={state.sentCheckinPhotoKeys || []}
            usedMomentPhotoKeys={state.usedMomentPhotoKeys || []}
            onMarkMomentPhotoUsed={(photoKey) =>
              setState((prev) => ({
                ...prev,
                usedMomentPhotoKeys: Array.from(
                  new Set([...(prev.usedMomentPhotoKeys || []), photoKey])
                ),
              }))
            }
            onBack={() => navigateTo('home')}
            onUpdateMoments={(moments) => setState((prev) => ({ ...prev, moments }))}
            onUpdateCoverImage={(momentsCoverImage) => {
              saveProtectedMomentsCover(momentsCoverImage);
              setState((prev) => ({ ...prev, momentsCoverImage }));
            }}
            onUpdateLoadCoverImage={(loadMomentsCoverImage) =>
              setState((prev) => ({ ...prev, loadMomentsCoverImage }))
            }
            onUpdateCharacterAvatar={(avatar) =>
              setState((prev) => ({
                ...prev,
                characters: prev.characters.map((c) =>
                  c.id === activeCharacter.id ? { ...c, avatar } : c
                ),
              }))
            }
          />
        )}

        {view === 'contacts' && (
          <ContactsApp
            timeText={timeText}
            activeCharacter={activeCharacter}
            userPersona={state.userPersona}
            worldbook={state.worldbook}
            memories={state.memories}
            engine={state.engine}
            wechatMessages={state.messages}
            companionMessages={state.companionMessages}
            browserHistory={state.browserHistory}
            weatherSnapshot={state.weatherCache}
            gpsLocation={state.gpsLocation}
            moodScore={moodScore}
            contactsState={state.contactsState || DEFAULT_STATE.contactsState!}
            shopOrders={state.shopOrders}
            blockedChannels={state.blockedChannels || DEFAULT_STATE.blockedChannels!}
            onUpdateContactsState={(updater) =>
              setState((prev) => ({
                ...prev,
                contactsState: updater(prev.contactsState || DEFAULT_STATE.contactsState!),
              }))
            }
            onConfirmOrderReceipt={(orderId, signatureDataUrl) => {
              const nowTs = Date.now();
              setState((prev) => {
                const prevContacts = prev.contactsState || DEFAULT_STATE.contactsState!;
                const nextNotified = Array.from(
                  new Set([...(prevContacts.notifiedShopOrderIds || []), orderId])
                );
                return {
                  ...prev,
                  contactsState: {
                    ...prevContacts,
                    notifiedShopOrderIds: nextNotified,
                  },
                  shopOrders: prev.shopOrders.map((ord) =>
                    ord.id === orderId
                      ? {
                          ...ord,
                          arrivedAt: ord.arrivedAt || ord.createdAt,
                          pickedUpAt: ord.pickedUpAt || nowTs,
                          confirmedAt: nowTs,
                          deliveredNotified: true,
                          signatureDataUrl,
                        }
                      : ord
                  ),
                };
              });
            }}
            unifiedWallpaper={state.settings.unifiedChatWallpaper || ''}
            contactWallpapers={state.settings.contactWallpapers || {}}
            onUpdateContactWallpaper={(roomKey, value) =>
              setState((prev) => {
                const nextMap = { ...(prev.settings.contactWallpapers || {}) };
                if (typeof value === 'string') {
                  nextMap[roomKey] = value;
                } else {
                  delete nextMap[roomKey];
                }
                return {
                  ...prev,
                  settings: {
                    ...prev.settings,
                    contactWallpapers: nextMap,
                  },
                };
              })
            }
            onBlockChannel={handleBlockChannel}
            onUnblockChannel={handleUnblockChannel}
            onUpdateCharacterAvatar={(avatarData) =>
              setState((prev) => ({
                ...prev,
                characters: prev.characters.map((c) =>
                  c.id === activeCharacter.id ? { ...c, avatar: avatarData } : c
                ),
              }))
            }
            userBirthday={state.settings.userBirthday}
            onUserReplied={handleUserReplied}
            onStartCall={(mode) => {
              unlockVoicePlayback();
              setActiveCall({ mode, isIncomingFromChar: false });
            }}
            onBack={() => navigateTo('home')}
          />
        )}

        {view === 'xforum' && (
          <XForumApp
            timeText={timeText}
            userName={state.userPersona.name}
            userAvatar={state.userPersona.avatar}
            userProfile={state.xforumProfile}
            followedIds={state.xforumFollowedIds ?? []}
            notifications={state.xforumNotifications ?? []}
            walletBalance={state.walletBalance}
            extraCards={state.extraCards || []}
            onAddExtraCard={handleAddExtraCard}
            posts={state.xforumPosts || []}
            membership={state.xforumMembership || { active: false, expiresAt: null }}
            refreshCycle={state.xforumRefreshCycle ?? 0}
            lastRefreshAt={state.xforumLastRefreshAt ?? Date.now()}
            onUpdatePosts={(xforumPosts) =>
              setState((prev) => {
                const nextState = { ...prev, xforumPosts };
                latestStateRef.current = nextState;
                saveProtectedXForum(nextState);
                return nextState;
              })
            }
            onUpdateUserProfile={(xforumProfile) =>
              setState((prev) => {
                const stampedProfile = {
                  ...xforumProfile,
                  updatedAt: xforumProfile.updatedAt || Date.now(),
                };
                const nextState = { ...prev, xforumProfile: stampedProfile };
                latestStateRef.current = nextState;
                saveProtectedXForum(nextState);
                return nextState;
              })
            }
            onUpdateFollowedIds={(xforumFollowedIds) =>
              setState((prev) => {
                const nextState = { ...prev, xforumFollowedIds };
                latestStateRef.current = nextState;
                saveProtectedXForum(nextState);
                return nextState;
              })
            }
            onUpdateNotifications={(xforumNotifications) =>
              setState((prev) => {
                const nextState = { ...prev, xforumNotifications };
                latestStateRef.current = nextState;
                saveProtectedXForum(nextState);
                return nextState;
              })
            }
            onSchedulePostReactions={(newPost: XForumPost) => {
              const cycle = latestStateRef.current.xforumRefreshCycle ?? 0;
              const char = activeCharacter;
              const steps = buildUserPostEngagementSteps(
                newPost,
                cycle,
                char
                  ? {
                      id: char.id,
                      name: char.remark || char.nickname || char.name,
                      avatar: char.avatar,
                      bio: char.statusText || char.persona,
                    }
                  : undefined
              );
              const postSnippet = (newPost.content || '分享了一张照片').slice(0, 36);
              steps.forEach((step, idx) => {
                window.setTimeout(() => {
                  const eventTs = Date.now();
                  setState((prev) => {
                    const basePosts = prev.xforumPosts || [];
                    const prevPosts = basePosts.some((p) => p.id === newPost.id)
                      ? basePosts
                      : [newPost, ...basePosts];
                    const updatedPosts = prevPosts.map((p) => {
                      if (p.id !== newPost.id) return p;
                      const nextComments =
                        step.kind === 'comment' && step.commentText
                          ? [
                              ...p.comments,
                              {
                                id: `xf_auto_cm_${eventTs}_${idx}`,
                                authorName: step.actor.name,
                                authorHandle: step.actor.handle,
                                authorAvatar: step.actor.avatar,
                                isVerified: step.actor.isVerified,
                                text: step.commentText,
                                createdAt: eventTs,
                                likes: 1,
                              },
                            ]
                          : p.comments;
                      return {
                        ...p,
                        likes: p.likes + (step.likeBoost || 0),
                        shares: p.shares + (step.shareBoost || 0),
                        views: p.views + (step.viewBoost || 0),
                        comments: nextComments,
                      };
                    });
                    const newNotif: XForumNotification = {
                      id: `xf_n_${eventTs}_${idx}`,
                      postId: newPost.id,
                      postSnippet,
                      kind: step.kind,
                      actorId: step.actor.id,
                      actorName: step.actor.name,
                      actorAvatar: step.actor.avatar,
                      actorVerified: step.actor.isVerified,
                      commentText: step.commentText,
                      createdAt: eventTs,
                      read: false,
                    };
                    const nextNotifications = [
                      newNotif,
                      ...(prev.xforumNotifications || []),
                    ].slice(0, 60);
                    const nextState: AppState = {
                      ...prev,
                      xforumPosts: updatedPosts,
                      xforumNotifications: nextNotifications,
                    };
                    saveProtectedXForum(nextState);
                    return nextState;
                  });
                }, step.delayMs);
              });
            }}
            onPurchaseMembership={(plan, price, durationMs, label, cardLabel) => {
              if (latestStateRef.current.walletBalance < price) return false;
              const nowTs = Date.now();
              const prevMem = latestStateRef.current.xforumMembership;
              const baseTime =
                prevMem?.active &&
                prevMem.plan === plan &&
                prevMem.expiresAt &&
                prevMem.expiresAt > nowTs
                  ? prevMem.expiresAt
                  : nowTs;
              const nextMem: XForumMembership = {
                active: true,
                plan,
                purchasedAt: nowTs,
                expiresAt: durationMs === null ? null : baseTime + durationMs,
              };
              const tx: WalletTransaction = {
                id: `tx_xf_${nowTs}`,
                title: `社区${label}`,
                subtitle: `${cardLabel || '我的主卡'} · 蓝色六角形会员徽章`,
                amount: Number(price.toFixed(2)),
                type: 'expense',
                category: 'shop',
                timestamp: nowTs,
              };
              setState((prev) => {
                const nextState: AppState = {
                  ...prev,
                  walletBalance: Math.max(0, Number((prev.walletBalance - price).toFixed(2))),
                  walletTransactions: [tx, ...(prev.walletTransactions || [])].slice(0, 120),
                  xforumMembership: nextMem,
                };
                latestStateRef.current = nextState;
                saveProtectedWallet(nextState);
                saveProtectedXForum(nextState);
                return nextState;
              });
              return true;
            }}
            onRefreshCycle={(nextPosts) =>
              setState((prev) => {
                const nextState = {
                  ...prev,
                  xforumRefreshCycle: (prev.xforumRefreshCycle ?? 0) + 1,
                  xforumLastRefreshAt: Date.now(),
                  xforumPosts: nextPosts,
                };
                latestStateRef.current = nextState;
                saveProtectedXForum(nextState);
                return nextState;
              })
            }
            onBack={() => navigateTo('home')}
          />
        )}

        {view === 'add_contact' && (
          <AddContactApp
            timeText={timeText}
            characters={state.characters}
            onSelectCharacter={handleSelectCharacter}
            onCreateCharacter={handleCreateCharacter}
            onOpenCharacterApp={() => {
              setCharacterReturnView('add_contact');
              navigateTo('character');
            }}
            onGoToChat={() => navigateTo('chat')}
            onBack={() => navigateTo('home')}
          />
        )}

        {/* 常驻挂载：切换任何 App 都不会重置 Q 版人物 3 分钟出场计时与状态 */}
        <FloatingCompanionRoam
          currentView={view}
          desktopPage={desktopPage}
          desktopPageCount={(state.settings.desktopPages || []).length || 2}
          onChangeDesktopPage={setDesktopPage}
          hiddenOnScreen={
            view === 'forum' ||
            view === 'game' ||
            Boolean(pendingLockModalApp) ||
            Boolean(adminLockPopup) ||
            Boolean(activeCall) ||
            Boolean(incomingCall) ||
            showLoadPhoneModal ||
            showUserPhoneCheckModal ||
            Boolean(angryIntrusion) ||
            Boolean(state.tripleBlockLockout?.active && state.tripleBlockLockout.phase !== 'grace_90s')
          }
          activeCharacter={activeCharacter}
          userPersona={state.userPersona}
          worldbook={state.worldbook}
          memories={state.memories}
          engine={state.engine}
          outfit={state.companionOutfit}
          weatherSnapshot={state.weatherCache}
          moodScore={moodScore}
          savedPos={state.companionRoamPos}
          isHidden={state.companionRoamHidden}
          summonSignal={chibiSummonSignal}
          deskPetMessages={state.deskPetMessages || []}
          onUpdateDeskPetMessages={(deskPetMessages) =>
            setState((prev) => ({ ...prev, deskPetMessages }))
          }
          companionMessages={state.companionMessages}
          callMessages={state.callHistoryMessages || []}
          internalRollingMemory={
            state.internalMemories?.[activeCharacter.id]?.rollingSummary || ''
          }
          wechatMessages={state.messages}
          contactsMessages={state.contactsState?.messages || []}
          browserHistory={state.browserHistory}
          activeScreenSnapshot={currentScreenSnapshot}
          blockedChannels={state.blockedChannels}
          onSavePos={(companionRoamPos) =>
            setState((prev) => ({ ...prev, companionRoamPos }))
          }
          onChangeHidden={(companionRoamHidden) =>
            setState((prev) => ({ ...prev, companionRoamHidden }))
          }
          onNavigateToApp={(appId, payload) => {
            if (appId === 'shop' && payload?.shopQuery) {
              setPendingProductJump({ query: payload.shopQuery, seq: Date.now() });
            }
            navigateTo(appId);
          }}
        />

        {/* Top Push Notification Banner */}
        {pushBanner && !activeCall && !incomingCall && (
          <div
            data-no-dblclick="true"
            className="absolute top-3 inset-x-3 z-50 animate-bubble-pop select-none touch-none"
            style={{
              transform: `translateY(${notifDragY}px)`,
              opacity: Math.max(0.25, 1 + notifDragY / 75),
              transition: notifSwipeStartYRef.current === null ? 'transform 160ms ease, opacity 160ms ease' : 'none',
            }}
            onPointerDown={(e) => {
              notifSwipeStartYRef.current = e.clientY;
              notifDragYRef.current = 0;
              notifSwipedRef.current = false;
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore
              }
            }}
            onPointerMove={(e) => {
              if (notifSwipeStartYRef.current === null) return;
              const dy = e.clientY - notifSwipeStartYRef.current;
              if (dy < 0) {
                notifDragYRef.current = dy;
                setNotifDragY(dy);
                if (dy < -8) notifSwipedRef.current = true;
              } else {
                notifDragYRef.current = 0;
                setNotifDragY(0);
              }
            }}
            onPointerUp={() => {
              const swiped = notifDragYRef.current < -22;
              notifSwipeStartYRef.current = null;
              notifDragYRef.current = 0;
              setNotifDragY(0);
              if (swiped) {
                setPushBanner(null);
              }
            }}
            onPointerCancel={() => {
              notifSwipeStartYRef.current = null;
              notifDragYRef.current = 0;
              setNotifDragY(0);
            }}
          >
            <div
              onClick={() => {
                if (notifSwipedRef.current) return;
                const act = pushBanner.targetAction;
                const targetApp = pushBanner.targetApp;
                setPushBanner(null);
                if (act === 'load_phone') {
                  setShowLoadPhoneModal(true);
                } else if (act === 'user_phone_check') {
                  setShowUserPhoneCheckModal(true);
                } else if (act === 'checkin_ask') {
                  setPendingCheckinPrompt(true);
                  navigateTo('chat');
                } else if (targetApp) {
                  navigateTo(targetApp);
                } else if (act === 'chat' || act === 'shop') {
                  navigateTo(act);
                }
              }}
              className="rounded-[24px] bg-[#F4F5F7]/96 backdrop-blur-md text-zinc-900 px-3.5 pt-3 pb-2 shadow-xl border border-zinc-200/90 cursor-pointer"
            >
              <div className="flex items-start gap-2.5">
                {pushBanner.isSystem ? (
                  <div
                    aria-label="系统应用"
                    className="w-9 h-9 rounded-xl bg-white border border-zinc-200 text-zinc-700 flex items-center justify-center shrink-0 mt-0.5 shadow-2xs"
                  >
                    <Settings className="w-4.5 h-4.5" />
                  </div>
                ) : (
                  <div className="shrink-0 mt-0.5">
                    <AvatarImg
                      src={pushBanner.senderAvatar || activeCharacter.avatar}
                      name={pushBanner.senderName}
                      sizeClass="w-9 h-9"
                      roundedClass="rounded-xl"
                    />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs font-extrabold text-zinc-900 truncate">
                        {pushBanner.senderName}
                      </span>
                      <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-white border border-zinc-200 text-zinc-500 shrink-0">
                        {pushBanner.isSystem ? '系统' : '消息'}
                      </span>
                    </div>
                    <span className="text-[10px] text-zinc-400 shrink-0">刚刚</span>
                  </div>
                  <p className="text-[11.5px] text-zinc-600 leading-snug mt-0.5 line-clamp-2">
                    {pushBanner.body}
                  </p>
                </div>
              </div>
              <div className="w-8 h-1 rounded-full bg-zinc-300 mx-auto mt-2" />
            </div>
          </div>
        )}

        {/* System Administrator App Lock Alert Popup */}
        {adminLockPopup && (
          <div className="absolute inset-0 z-50 bg-black/35 backdrop-blur-xs flex items-center justify-center p-5 animate-bubble-pop">
            <div className="w-full max-w-[306px] bg-[#F4F5F7] rounded-[34px] p-5 shadow-2xl border border-zinc-200 space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-white border border-zinc-200 text-zinc-700 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-bold tracking-[0.12em] text-zinc-500">
                    权限接管 · 管理员管控
                  </div>
                  <h3 className="text-[15px] font-extrabold text-zinc-900 truncate mt-0.5">
                    「{adminLockPopup.appLabel}」已被锁定
                  </h3>
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-zinc-200 p-3.5 text-left space-y-1">
                <div className="text-[10.5px] font-bold text-zinc-400">
                  {activeCharacter.name} 的留条
                </div>
                <p className="text-xs text-zinc-800 leading-relaxed">
                  “{adminLockPopup.reason}”
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => setAdminLockPopup(null)}
                  className="h-11 rounded-[18px] bg-white hover:bg-zinc-100 border border-zinc-200 text-zinc-700 text-xs font-bold"
                >
                  暂不打开
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = adminLockPopup.appId;
                    setAdminLockPopup(null);
                    setPendingLockModalApp(target);
                  }}
                  className="h-11 rounded-[18px] bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-extrabold"
                >
                  去哄他开心
                </button>
              </div>
            </div>
          </div>
        )}

        {pendingLockModalApp && state.lockedApps?.[pendingLockModalApp] && (
          <AppLockModal
            appId={pendingLockModalApp}
            appLabel={LOCKABLE_APP_LABELS[pendingLockModalApp] || pendingLockModalApp}
            lockInfo={state.lockedApps[pendingLockModalApp]!}
            activeCharacter={activeCharacter}
            userPersona={state.userPersona}
            worldbook={state.worldbook}
            memories={state.memories}
            engine={state.engine}
            messages={state.messages}
            onUnlockApp={handleUnlockApp}
            onConsumeHint={handleConsumeLockHint}
            onGoToWechatUnlock={(appId) => {
              setPendingLockModalApp(null);
              setPendingUnlockAppId(appId);
              navigateTo('chat');
            }}
            onOpenUnlockedApp={(unlockedId) => {
              setPendingLockModalApp(null);
              navigateTo(unlockedId);
            }}
            onClose={() => setPendingLockModalApp(null)}
          />
        )}

        {/* Incoming Video / Voice Call Overlay from Load */}
        {incomingCall && !activeCall && (
          <div className="absolute inset-0 z-50 bg-black/96 backdrop-blur-md text-zinc-100 flex flex-col items-center justify-between py-14 px-6 animate-bubble-pop">
            <div className="flex flex-col items-center text-center space-y-4 mt-4">
              <div className="relative">
                <span className="absolute inset-0 rounded-full bg-white/10 animate-ping" />
                <AvatarImg
                  src={activeCharacter.avatar}
                  name={activeCharacter.name}
                  sizeClass="w-24 h-24"
                  roundedClass="rounded-full"
                />
              </div>
              <div>
                <h2 className="text-xl font-extrabold tracking-tight text-white">
                  {activeCharacter.nickname || activeCharacter.name}
                </h2>
                <p className="text-xs text-zinc-400 mt-1">
                  主动向你发起{incomingCall.mode === 'video' ? '视频通话' : '语音通话'}…
                </p>
              </div>
            </div>

            <div className="flex items-center justify-center gap-12 mb-4">
              <button
                type="button"
                onClick={() => handleRejectOrMissIncomingCall(incomingCall)}
                className="flex flex-col items-center gap-2"
              >
                <span className="w-14 h-14 rounded-full bg-rose-500 hover:bg-rose-600 text-white flex items-center justify-center shadow-lg">
                  <PhoneOff className="w-6 h-6" />
                </span>
                <span className="text-xs text-zinc-400">挂断</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  unlockVoicePlayback();
                  const accepted = incomingCall;
                  setIncomingCall(null);
                  setActiveCall({
                    mode: accepted.mode,
                    isIncomingFromChar: true,
                    initialOpeningLine: accepted.openingLine,
                    callTriggerReason: accepted.callTriggerReason,
                    giftCoaxMode: accepted.giftCoaxMode,
                    giftName: accepted.giftName,
                  });
                }}
                className="flex flex-col items-center gap-2"
              >
                <span className="w-14 h-14 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white flex items-center justify-center shadow-lg">
                  {incomingCall.mode === 'video' ? (
                    <Video className="w-6 h-6" />
                  ) : (
                    <Phone className="w-6 h-6" />
                  )}
                </span>
                <span className="text-xs text-zinc-400">接听</span>
              </button>
            </div>
          </div>
        )}

        {activeCall && (
          <CallOverlay
            initialMode={activeCall.mode}
            isIncomingFromChar={activeCall.isIncomingFromChar}
            initialOpeningLine={activeCall.initialOpeningLine}
            callTriggerReason={activeCall.callTriggerReason}
            giftCoaxMode={activeCall.giftCoaxMode}
            giftName={activeCall.giftName}
            activeCharacter={activeCharacter}
            userPersona={state.userPersona}
            worldbook={state.worldbook}
            memories={state.memories}
            engine={state.engine}
            outfit={state.companionOutfit}
            messages={state.messages}
            companionMessages={state.companionMessages}
            callMessages={state.callHistoryMessages || []}
            internalRollingMemory={
              state.internalMemories?.[activeCharacter.id]?.rollingSummary || ''
            }
            weatherSnapshot={state.weatherCache}
            moodScore={moodScore}
            userBirthday={state.settings.userBirthday}
            autoPlayVoice={state.settings.callVoiceEnabled ?? true}
            onLockApp={handleLockApp}
            onRecordCallTurn={(turn) => {
              if (turn.sender === 'user') {
                handleUserReplied(turn.text);
              }
              const charId = activeCharacter.id;
              setState((prev) => ({
                ...prev,
                callHistoryMessages: [
                  ...(prev.callHistoryMessages || []),
                  {
                    id: `call_turn_${turn.timestamp}_${Math.random().toString(36).slice(2, 6)}`,
                    characterId: charId,
                    sender: turn.sender,
                    text: turn.text,
                    timestamp: turn.timestamp,
                  },
                ].slice(-240),
              }));
            }}
            onEndCall={(info) => {
              const wasIncoming = Boolean(activeCall.isIncomingFromChar);
              setActiveCall(null);
              const nowTs = Date.now();
              const isMissed = info.durationSec <= 0;
              if (wasIncoming && isMissed) {
                setMoodScoreState((prev) => saveMoodScore(prev - 3));
              }
              const callLog: CallLogEntry = {
                id: `clog_${nowTs}`,
                direction: isMissed && wasIncoming ? 'missed' : wasIncoming ? 'incoming' : 'outgoing',
                mode: info.mode,
                durationSec: info.durationSec,
                timestamp: nowTs,
                note: isMissed ? '未接通' : info.hangupReason || (info.mode === 'video' ? '视频通话' : '语音通话'),
              };
              const callSummaryMsg: ChatMessage = {
                id: `call_sum_${nowTs}`,
                characterId: activeCharacter.id,
                sender: wasIncoming ? 'character' : 'user',
                text: isMissed ? '未接通' : info.mode === 'video' ? '视频通话已结束' : '语音通话已结束',
                timestamp: nowTs,
                card: {
                  kind: 'call_summary',
                  callMode: info.mode,
                  callDurationSec: info.durationSec,
                  callEndedReason: isMissed ? '未接通' : info.hangupReason,
                  callStatus: isMissed ? 'missed' : 'connected',
                },
              };
              setState((prev) => {
                const prevContacts: ContactsState = prev.contactsState || DEFAULT_STATE.contactsState!;
                return {
                  ...prev,
                  messages: [...prev.messages, callSummaryMsg],
                  contactsState: {
                    ...prevContacts,
                    callLogs: [callLog, ...(prevContacts.callLogs || [])].slice(0, 60),
                  },
                };
              });
            }}
          />
        )}

        {showLoadPhoneModal && (
          <LoadPhoneModal
            characterName={activeCharacter.nickname || activeCharacter.name}
            characterAvatar={activeCharacter.avatar}
            userPersonaName={state.userPersona.name}
            weatherSnapshot={state.weatherCache}
            recentMessages={activeCharMessages}
            loadAlbumPhotos={state.loadAlbumPhotos || []}
            onClose={() => setShowLoadPhoneModal(false)}
            onTalkAboutItem={(promptText) => {
              const userMsg: ChatMessage = {
                id: `msg_phone_${Date.now()}`,
                characterId: activeCharacter.id,
                sender: 'user',
                text: promptText,
                timestamp: Date.now(),
              };
              setState((prev) => ({
                ...prev,
                messages: [...prev.messages, userMsg],
              }));
              navigateTo('chat');
            }}
          />
        )}

        {showUserPhoneCheckModal && (
          <UserPhoneCheckModal
            characterName={activeCharacter.nickname || activeCharacter.name}
            characterAvatar={activeCharacter.avatar}
            userPersonaName={state.userPersona.name}
            autoPlayVoice={state.settings.autoPlayVoice !== false}
            autoBoughtProductName={userPhoneCheckBoughtItem}
            browserHistory={state.browserHistory}
            shopCart={state.shopCart}
            shopOrders={state.shopOrders}
            takeoutOrders={
              (state.takeoutOrders && state.takeoutOrders.length > 0
                ? state.takeoutOrders
                : state.myShopState?.takeoutOrders) || []
            }
            messages={activeCharMessages}
            walletBalance={state.walletBalance}
            walletTransactions={state.walletTransactions}
            diaries={state.diaries}
            onClose={() => setShowUserPhoneCheckModal(false)}
          />
        )}
        {angryIntrusion && (
          <div className="absolute inset-0 z-50 bg-black/35 backdrop-blur-xs flex items-center justify-center p-4 animate-bubble-pop">
            <div className="w-full max-w-[336px] rounded-[28px] bg-[#F4F5F7] border border-zinc-200 shadow-2xl overflow-hidden flex flex-col">
              <div className="px-4 py-3 bg-white border-b border-zinc-200/80 flex items-center gap-3">
                <AvatarImg
                  src={activeCharacter.avatar}
                  name={activeCharacter.nickname || activeCharacter.name}
                  sizeClass="w-10 h-10"
                  roundedClass="rounded-xl"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-extrabold text-zinc-900">
                    {activeCharacter.nickname || activeCharacter.name} 从陪伴追过来了
                  </div>
                  <div className="text-[10.5px] text-zinc-500 font-semibold">
                    他看起来真的有点不高兴 · 哄好了才会离开
                  </div>
                </div>
              </div>

              <div className="p-3.5 space-y-2 max-h-[210px] overflow-y-auto phone-scroll bg-[#F4F5F7]">
                {angryIntrusion.turns.map((turn) => (
                  <div
                    key={turn.id}
                    className={`flex ${turn.sender === 'character' ? 'justify-start' : 'justify-end'}`}
                  >
                    <div
                      className={`max-w-[85%] px-3 py-2 rounded-2xl text-[12.5px] leading-relaxed ${
                        turn.sender === 'character'
                          ? 'bg-white text-zinc-800 border border-zinc-200/80 rounded-tl-sm shadow-2xs'
                          : 'bg-zinc-900 text-white font-semibold rounded-tr-sm'
                      }`}
                    >
                      {turn.text}
                    </div>
                  </div>
                ))}
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const text = angryIntrusion.input.trim();
                  if (!text || angryIntrusion.isSending) return;
                  handleUserReplied(text);
                  playWechatSendChime();
                  const userTurn = {
                    id: `intrude_u_${Date.now()}`,
                    sender: 'user' as const,
                    text,
                  };
                  const nextTurns = [...angryIntrusion.turns, userTurn];
                  setAngryIntrusion((prev) =>
                    prev ? { ...prev, turns: nextTurns, input: '', isSending: true } : prev
                  );

                  try {
                    const assembled = buildRoleplayPrompt(
                      activeCharacter,
                      state.userPersona,
                      state.worldbook,
                      state.memories,
                      state.messages,
                      state.engine,
                      text,
                      {
                        strictDialogueOnly: true,
                        moodScore,
                        userBirthday: state.settings.userBirthday,
                        companionMessages: (state.companionMessages || []).filter(
                          (m) => !String(m.id || '').startsWith('roam_')
                        ),
                        callMessages: state.callHistoryMessages || [],
                        internalRollingMemory:
                          state.internalMemories?.[activeCharacter.id]?.rollingSummary || '',
                      }
                    );
                    const coaxInst = [
                      assembled.systemInstruction,
                      `【当前紧急情境 · 生气追到当前页面】`,
                      `刚才你因为真正感到生气和不悦，从陪伴界面直接追到了「${state.userPersona.name}」正在使用的屏幕前。`,
                      `只有对方真的认错、撒娇、安抚或说软话哄好你时，才勉强压下情绪离开（在回复末尾加 [哄好了]）；否则继续不悦追问，绝对不许加 [哄好了]。1~2句口语短话，严禁括号动作描写。`,
                    ].join('\n');

                    const res = await fetch('/api/chat', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        systemInstruction: coaxInst,
                        history: nextTurns.map((t) => ({
                          role: t.sender === 'character' ? 'model' : 'user',
                          text: t.text,
                        })),
                        thinkingLevel: state.engine.thinkingLevel,
                        customConfig: toCustomApiPayload(state.engine),
                      }),
                    });
                    const parsed = await readJsonSafe<{ reply?: string }>(res);
                    const raw = String((parsed.ok ? parsed.data?.reply : '') || '')
                      .replace(/\|\|\|/g, ' ')
                      .trim();
                    const appeased =
                      /\[哄好了\]/.test(raw) ||
                      (nextTurns.filter((t) => t.sender === 'user').length >= 2 &&
                        /(对不起|别生气|抱抱|亲亲|错了|哄|原谅|贴贴|爱你|喜欢你)/.test(text));
                    const reply =
                      cleanDialogueReply(raw.replace(/\[哄好了\]/g, '').trim()) ||
                      (appeased ? '……下不为例。这次暂且放过你。' : '就这一句？我看起来像这么容易就消气的样子吗。');

                    if (appeased) {
                      triggerPushNotification(
                        activeCharacter.nickname || activeCharacter.name,
                        reply
                      );
                      setAngryIntrusion(null);
                    } else {
                      setAngryIntrusion((prev) =>
                        prev
                          ? {
                              ...prev,
                              isSending: false,
                              turns: [
                                ...prev.turns,
                                { id: `intrude_c_${Date.now()}`, sender: 'character', text: reply },
                              ],
                            }
                          : prev
                      );
                    }
                  } catch {
                    const quickGood = /(对不起|别生气|抱|亲|哄|原谅|贴贴|乖|爱你|喜欢)/.test(text);
                    if (quickGood) {
                      triggerPushNotification(
                        activeCharacter.nickname || activeCharacter.name,
                        '……啧，真是拿你没办法。这次先回去了。'
                      );
                      setAngryIntrusion(null);
                    } else {
                      setAngryIntrusion((prev) =>
                        prev
                          ? {
                              ...prev,
                              isSending: false,
                              turns: [
                                ...prev.turns,
                                {
                                  id: `intrude_c_${Date.now()}`,
                                  sender: 'character',
                                  text: '别敷衍我。老老实实说句软话哄哄我，我才走。',
                                },
                              ],
                            }
                          : prev
                      );
                    }
                  }
                }}
                className="p-3 bg-white border-t border-zinc-200/80 flex items-center gap-2"
              >
                <input
                  type="text"
                  value={angryIntrusion.input}
                  onChange={(e) =>
                    setAngryIntrusion((prev) =>
                      prev ? { ...prev, input: e.target.value } : prev
                    )
                  }
                  placeholder="说句软话哄哄他才能离开…"
                  className="flex-1 h-10 px-3 rounded-xl bg-[#F4F5F7] border border-zinc-200 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400"
                />
                <button
                  type="submit"
                  disabled={!angryIntrusion.input.trim() || angryIntrusion.isSending}
                  className="w-10 h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-white flex items-center justify-center shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        )}

        {/* 20-second Grace Period Top Bar when User Agreed to Unblock All 3 Channels */}
        {state.tripleBlockLockout?.active &&
          state.tripleBlockLockout.phase === 'grace_90s' && (
            <div className="absolute top-2 inset-x-3 z-[85] rounded-2xl bg-zinc-100/96 border border-zinc-300 px-3 py-2 shadow-xl text-zinc-900 flex items-center justify-between gap-2 animate-bubble-pop">
              <div className="min-w-0">
                <div className="text-[11px] font-extrabold text-zinc-900 truncate">
                  限期 20 秒内将微信、联系人、电话全部移出黑名单
                </div>
                <div className="text-[10px] text-zinc-600">
                  剩余微信 {state.blockedChannels?.wechat ? '×' : '✓'} · 联系人{' '}
                  {state.blockedChannels?.contacts ? '×' : '✓'} · 电话{' '}
                  {state.blockedChannels?.phone ? '×' : '✓'}
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-xl bg-zinc-200 text-zinc-900 text-xs font-mono font-extrabold tabular-nums shrink-0">
                {String(Math.floor(graceRemainSec / 60)).padStart(2, '0')}:
                {String(graceRemainSec % 60).padStart(2, '0')}
              </span>
            </div>
          )}

        {/* Full-Screen Triple-Block Lockout Modal (Angry Red Dialogue + Password Lock) */}
        {state.tripleBlockLockout?.active &&
          state.tripleBlockLockout.phase !== 'grace_90s' && (
            <TripleBlockLockoutModal
              activeCharacter={activeCharacter}
              lockout={state.tripleBlockLockout}
              onChooseObey={() => {
                const nowTs = Date.now();
                setState((prev) => ({
                  ...prev,
                  tripleBlockLockout: {
                    ...(prev.tripleBlockLockout || DEFAULT_STATE.tripleBlockLockout!),
                    active: true,
                    phase: 'grace_90s',
                    graceStartedAt: nowTs,
                    graceDeadlineAt: nowTs + 20_000,
                  },
                }));
              }}
              onChooseRefuse={() => {
                playAdminLockSound();
                setState((prev) => ({
                  ...prev,
                  tripleBlockLockout: {
                    ...(prev.tripleBlockLockout || DEFAULT_STATE.tripleBlockLockout!),
                    active: true,
                    phase: 'password_lock',
                    wrongAttempts: 0,
                  },
                }));
              }}
              onIncrementWrongAttempt={() =>
                setState((prev) => ({
                  ...prev,
                  tripleBlockLockout: {
                    ...(prev.tripleBlockLockout || DEFAULT_STATE.tripleBlockLockout!),
                    wrongAttempts: (prev.tripleBlockLockout?.wrongAttempts || 0) + 1,
                  },
                }))
              }
              onCompleteUnlock={handleCompleteTripleUnlock}
            />
          )}

        {/* First-entry Birthday Setup Modal (Shown once on initial entry; skipped in standalone Companion mode) */}
        {!state.settings.birthdaySetupDone && !isStandaloneCompanionEntry && (
          <div className="absolute inset-0 z-[90] bg-black/50 backdrop-blur-xs flex items-center justify-center p-5">
            <div className="w-full max-w-[310px] rounded-[26px] bg-white border border-zinc-200 p-5 shadow-2xl space-y-4 animate-bubble-pop text-center">
              <div className="space-y-1">
                <p className="text-[14px] font-extrabold text-zinc-900 leading-relaxed">
                  为了让LOAD更好的了解你
                  <br />
                  请在下方输入你的生日吧
                </p>
                <p className="text-[11px] text-zinc-500">
                  前4位出生年份、第5-6位月份、最后2位日期
                </p>
              </div>
              <input
                type="text"
                inputMode="numeric"
                value={birthdayDraft}
                onChange={(e) => setBirthdayDraft(e.target.value)}
                placeholder="例：20050721"
                aria-label="输入你的生日"
                className="w-[184px] mx-auto block h-9 px-3 rounded-lg bg-zinc-100 border border-zinc-200 text-[12px] font-bold text-zinc-900 text-center placeholder:text-center placeholder:text-zinc-400 tabular-nums focus:outline-none focus:border-zinc-400"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    setState((prev) => ({
                      ...prev,
                      settings: {
                        ...prev.settings,
                        birthdaySetupDone: true,
                      },
                    }))
                  }
                  className="h-10 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-bold"
                >
                  跳过
                </button>
                <button
                  type="button"
                  disabled={!birthdayDraft.trim()}
                  onClick={() => {
                    const cleanBirthday = birthdayDraft.trim();
                    setState((prev) => ({
                      ...prev,
                      settings: {
                        ...prev.settings,
                        userBirthday: cleanBirthday,
                        birthdaySetupDone: true,
                      },
                    }));
                  }}
                  className="h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-white text-xs font-extrabold"
                >
                  记住我的生日
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Desktop Companion Workbench (Hidden on mobile, Pure mode, and standalone Companion mode) */}
      {!isPureDesktop && !isStandaloneCompanionEntry && (
        <DesktopWorkbench
          state={state}
          currentView={view}
          onSelectCharacter={handleSelectCharacter}
          onNavigatePhone={(nextView) => navigateTo(nextView)}
          onToggleDesktopMode={() =>
            setState((prev) => ({
              ...prev,
              settings: { ...prev.settings, desktopMode: 'pure' },
            }))
          }
          onDownloadSingleHtml={handleDownloadSingleHtml}
        />
      )}
      </div>
    </div>
  );
}
