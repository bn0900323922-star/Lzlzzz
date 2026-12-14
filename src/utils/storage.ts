import { DEFAULT_STATE, generateRandomBankName } from '../defaults';
import {
  AppState,
  BlockedChannelsState,
  BuyerOrderExtra,
  BuyerProfile,
  BuyerReview,
  CompanionDecor,
  ContactsState,
  CurrencyConfig,
  InternalMemoryState,
  MusicTrackItem,
  MyShopState,
  PhoneAppId,
  ShopAddress,
  TakeoutDeliveryOrder,
  TripleBlockLockoutState,
  WeChatBridgeConfig,
  XForumUserProfile,
} from '../types';
import { normalizeVnEmotion } from '../data/loadPatchManifest';
import { normalizeFullDesktopLayout, pruneThirdDesktopPage } from './desktopLayout';
import {
  clearProtectedMusicKeys,
  loadProtectedActiveTrackId,
  loadProtectedCustomTracksMeta,
  saveProtectedActiveTrackId,
  saveProtectedCustomTracksMeta,
} from './musicStorage';

const STORAGE_KEY = 'xiaoshouji_rp_state_v5';
const PREV_STORAGE_KEY = 'xiaoshouji_rp_state_v4';
const API_PROXY_PERSIST_KEY = 'xiaoshouji_api_proxy_persist_v1';
const USER_PERSONA_PERSIST_KEY = 'xiaoshouji_user_persona_persist_v1';
const WALLET_PERSIST_KEY = 'xiaoshouji_wallet_persist_v1';
const DESKTOP_LAYOUT_PERSIST_KEY = 'xiaoshouji_desktop_layout_v1';
const BUYER_PROFILE_PERSIST_KEY = 'xiaoshouji_buyer_profile_v1';
const BUYER_EXTRAS_PERSIST_KEY = 'xiaoshouji_buyer_order_extras_v1';
const BUYER_REVIEWS_PERSIST_KEY = 'xiaoshouji_buyer_reviews_v1';
const MY_SHOP_PERSIST_KEY = 'xiaoshouji_my_shop_v1';
const MOMENTS_COVER_PERSIST_KEY = 'xiaoshouji_moments_cover_v1';
const CONTACTS_PERSIST_KEY = 'xiaoshouji_contacts_v1';
const BLOCK_LOCKOUT_PERSIST_KEY = 'xiaoshouji_block_lockout_v1';
const CURRENCY_PERSIST_KEY = 'xiaoshouji_currency_v1';
const SHOP_ADDRESSES_PERSIST_KEY = 'xiaoshouji_shop_addresses_v1';
const TAKEOUT_ORDERS_PERSIST_KEY = 'xiaoshouji_takeout_orders_v1';
const CHAT_WALLPAPERS_PERSIST_KEY = 'xiaoshouji_chat_wallpapers_v1';
const EXTRA_CARDS_PERSIST_KEY = 'xiaoshouji_extra_cards_v1';
const EXTRA_CARDS_SEEDED_KEY = 'xiaoshouji_extra_cards_seeded_v1';
const FC_5200_MIGRATED_KEY = 'xiaoshouji_fc_5200_migrated_v1';
const APPEARANCE_PERSIST_KEY = 'xiaoshouji_appearance_persist_v1';
const XFORUM_PERSIST_KEY = 'xiaoshouji_xforum_persist_v1';
const REFRESH_CYCLES_PERSIST_KEY = 'xiaoshouji_refresh_cycles_v1';
const INTERNAL_MEMORY_PERSIST_KEY = 'xiaoshouji_internal_mem_v1';
const IDB_NAME = 'xiaoshouji_persistent_archive';
const IDB_STORE = 'state_snapshots';
const IDB_KEY = 'latest_state';
const IDB_COVER_KEY = 'moments_cover_image';
const IDB_MY_SHOP_KEY = 'my_shop_state_backup';
const IDB_DESKTOP_LAYOUT_KEY = 'desktop_layout_backup';
const IDB_USER_PERSONA_KEY = 'user_persona_backup';
const IDB_XFORUM_KEY = 'xforum_bundle_backup';

export interface PersistedAppearance {
  desktopWallpaper?: string;
  loadMomentsCoverImage?: string;
  characterAvatars?: Record<string, string>;
  userBirthday?: string;
  birthdaySetupDone?: boolean;
  loadActionIcons?: AppState['engine']['loadActionIcons'];
  updatedAt?: number;
}

export function loadProtectedAppearance(): PersistedAppearance | null {
  try {
    const raw = localStorage.getItem(APPEARANCE_PERSIST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedAppearance>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      desktopWallpaper:
        typeof parsed.desktopWallpaper === 'string' && parsed.desktopWallpaper.trim()
          ? parsed.desktopWallpaper
          : undefined,
      loadMomentsCoverImage:
        typeof parsed.loadMomentsCoverImage === 'string' && parsed.loadMomentsCoverImage.trim()
          ? parsed.loadMomentsCoverImage
          : undefined,
      characterAvatars:
        parsed.characterAvatars && typeof parsed.characterAvatars === 'object'
          ? parsed.characterAvatars
          : undefined,
      userBirthday: typeof parsed.userBirthday === 'string' ? parsed.userBirthday : undefined,
      birthdaySetupDone:
        typeof parsed.birthdaySetupDone === 'boolean' ? parsed.birthdaySetupDone : undefined,
      loadActionIcons:
        parsed.loadActionIcons && typeof parsed.loadActionIcons === 'object'
          ? parsed.loadActionIcons
          : undefined,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : undefined,
    };
  } catch {
    return null;
  }
}

export function saveProtectedAppearance(state: Partial<AppState>): void {
  try {
    const prev = loadProtectedAppearance();
    const charAvatars: Record<string, string> = { ...(prev?.characterAvatars || {}) };
    if (Array.isArray(state.characters)) {
      state.characters.forEach((c) => {
        if (c?.id && typeof c.avatar === 'string' && c.avatar.trim()) {
          charAvatars[c.id] = c.avatar;
        }
      });
    }
    const payload: PersistedAppearance = {
      desktopWallpaper:
        typeof state.settings?.desktopWallpaper === 'string' && state.settings.desktopWallpaper.trim()
          ? state.settings.desktopWallpaper
          : prev?.desktopWallpaper,
      loadMomentsCoverImage:
        typeof state.loadMomentsCoverImage === 'string' && state.loadMomentsCoverImage.trim()
          ? state.loadMomentsCoverImage
          : prev?.loadMomentsCoverImage,
      characterAvatars: charAvatars,
      userBirthday:
        typeof state.settings?.userBirthday === 'string'
          ? state.settings.userBirthday
          : prev?.userBirthday,
      birthdaySetupDone:
        typeof state.settings?.birthdaySetupDone === 'boolean'
          ? state.settings.birthdaySetupDone
          : prev?.birthdaySetupDone,
      loadActionIcons: state.engine?.loadActionIcons || prev?.loadActionIcons,
      updatedAt: Date.now(),
    };
    localStorage.setItem(APPEARANCE_PERSIST_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

export interface PersistedXForumBundle {
  membership?: AppState['xforumMembership'];
  posts?: AppState['xforumPosts'];
  lastRefreshAt?: number;
  refreshCycle?: number;
  profile?: AppState['xforumProfile'];
  followedIds?: string[];
  notifications?: AppState['xforumNotifications'];
  updatedAt?: number;
}

export function normalizeXForumProfile(
  raw?: Partial<XForumUserProfile> | null
): XForumUserProfile {
  const def = DEFAULT_STATE.xforumProfile!;
  if (!raw || typeof raw !== 'object') return { ...def };
  return {
    nickname: typeof raw.nickname === 'string' && raw.nickname.trim() ? raw.nickname : def.nickname,
    handle: typeof raw.handle === 'string' && raw.handle.trim() ? raw.handle : def.handle,
    avatar: typeof raw.avatar === 'string' && raw.avatar.trim() ? raw.avatar : def.avatar,
    bio: typeof raw.bio === 'string' ? raw.bio : def.bio,
    coverImage: typeof raw.coverImage === 'string' ? raw.coverImage : '',
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : undefined,
  };
}

function hasCustomXForumMedia(p?: Partial<XForumUserProfile> | null): boolean {
  if (!p) return false;
  const defAvatar = DEFAULT_STATE.xforumProfile?.avatar || '';
  const hasCustomAvatar = Boolean(p.avatar && p.avatar.trim() && p.avatar !== defAvatar);
  const hasCustomCover = Boolean(p.coverImage && p.coverImage.trim());
  return hasCustomAvatar || hasCustomCover;
}

export function pickWinningXForumProfile(
  ...candidates: Array<Partial<XForumUserProfile> | null | undefined>
): XForumUserProfile {
  const valid = candidates
    .filter((c): c is Partial<XForumUserProfile> => Boolean(c && typeof c === 'object'))
    .map((c, idx) => ({
      val: normalizeXForumProfile(c),
      ts: typeof c.updatedAt === 'number' ? c.updatedAt : 0,
      hasMedia: hasCustomXForumMedia(c),
      order: idx,
    }));
  if (valid.length === 0) return normalizeXForumProfile(DEFAULT_STATE.xforumProfile);
  valid.sort((a, b) => {
    if (b.ts !== a.ts) return b.ts - a.ts;
    if (a.hasMedia !== b.hasMedia) return a.hasMedia ? -1 : 1;
    return a.order - b.order;
  });
  return valid[0].val;
}

let lastMirroredXForumJson = '';

async function writeProtectedXForumToIdb(serialized: string): Promise<void> {
  try {
    const db = await openArchiveDb();
    if (!db) return;
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(serialized, IDB_XFORUM_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    // ignore backup failures
  }
}

export async function loadProtectedXForumFromIdb(): Promise<PersistedXForumBundle | null> {
  try {
    const db = await openArchiveDb();
    if (!db) return null;
    const raw = await new Promise<string | null>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_XFORUM_KEY);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => resolve(null);
    });
    db.close();
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedXForumBundle;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      ...parsed,
      profile: parsed.profile ? normalizeXForumProfile(parsed.profile) : undefined,
    };
  } catch {
    return null;
  }
}

export function loadProtectedXForum(): PersistedXForumBundle | null {
  try {
    const raw = localStorage.getItem(XFORUM_PERSIST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedXForumBundle;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      ...parsed,
      profile: parsed.profile ? normalizeXForumProfile(parsed.profile) : undefined,
    };
  } catch {
    return null;
  }
}

export function saveProtectedXForum(
  state: Partial<AppState>,
  mirrorToIdb = true
): void {
  try {
    const prev = loadProtectedXForum() || {};
    const mergedProfile = state.xforumProfile
      ? pickWinningXForumProfile(state.xforumProfile, prev.profile)
      : prev.profile;
    const nextUpdatedAt = Math.max(
      Date.now(),
      mergedProfile?.updatedAt || 0,
      prev.updatedAt || 0
    );
    const payload: PersistedXForumBundle = {
      membership:
        state.xforumMembership !== undefined ? state.xforumMembership : prev.membership,
      posts: Array.isArray(state.xforumPosts) ? state.xforumPosts : prev.posts,
      lastRefreshAt:
        typeof state.xforumLastRefreshAt === 'number'
          ? state.xforumLastRefreshAt
          : prev.lastRefreshAt,
      refreshCycle:
        typeof state.xforumRefreshCycle === 'number'
          ? state.xforumRefreshCycle
          : prev.refreshCycle,
      profile: mergedProfile,
      followedIds: Array.isArray(state.xforumFollowedIds)
        ? state.xforumFollowedIds
        : prev.followedIds,
      notifications: Array.isArray(state.xforumNotifications)
        ? state.xforumNotifications
        : prev.notifications,
      updatedAt: nextUpdatedAt,
    };
    const serialized = JSON.stringify(payload);
    try {
      localStorage.setItem(XFORUM_PERSIST_KEY, serialized);
    } catch {
      // ignore localStorage quota errors; IndexedDB backup below still persists full data
    }
    if (mirrorToIdb && serialized && serialized !== lastMirroredXForumJson) {
      lastMirroredXForumJson = serialized;
      void writeProtectedXForumToIdb(serialized);
    }
  } catch {
    // ignore storage errors
  }
}

interface PersistedRefreshCycles {
  takeoutLastRefreshAt?: number;
  takeoutRefreshCycle?: number;
  shopLastRefreshAt?: number;
  shopRefreshCycle?: number;
}

export function loadProtectedRefreshCycles(): PersistedRefreshCycles | null {
  try {
    const raw = localStorage.getItem(REFRESH_CYCLES_PERSIST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedRefreshCycles;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function saveProtectedRefreshCycles(state: Partial<AppState>): void {
  try {
    const prev = loadProtectedRefreshCycles() || {};
    const payload: PersistedRefreshCycles = {
      takeoutLastRefreshAt:
        typeof state.takeoutLastRefreshAt === 'number'
          ? state.takeoutLastRefreshAt
          : prev.takeoutLastRefreshAt,
      takeoutRefreshCycle:
        typeof state.takeoutRefreshCycle === 'number'
          ? state.takeoutRefreshCycle
          : prev.takeoutRefreshCycle,
      shopLastRefreshAt:
        typeof state.shopLastRefreshAt === 'number' ? state.shopLastRefreshAt : prev.shopLastRefreshAt,
      shopRefreshCycle:
        typeof state.shopRefreshCycle === 'number' ? state.shopRefreshCycle : prev.shopRefreshCycle,
    };
    localStorage.setItem(REFRESH_CYCLES_PERSIST_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

export interface PersistedChatWallpapers {
  chatWallpaper?: string;
  unifiedChatWallpaper?: string;
  bankServiceWallpaper?: string;
  contactWallpapers?: Record<string, string>;
  updatedAt?: number;
}

export interface PersistedExtraCards {
  cards: NonNullable<AppState['extraCards']>;
  updatedAt?: number;
}

export function loadProtectedChatWallpapers(): PersistedChatWallpapers | null {
  try {
    const raw = localStorage.getItem(CHAT_WALLPAPERS_PERSIST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedChatWallpapers>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      chatWallpaper: typeof parsed.chatWallpaper === 'string' ? parsed.chatWallpaper : undefined,
      unifiedChatWallpaper:
        typeof parsed.unifiedChatWallpaper === 'string' ? parsed.unifiedChatWallpaper : undefined,
      bankServiceWallpaper:
        typeof parsed.bankServiceWallpaper === 'string' ? parsed.bankServiceWallpaper : undefined,
      contactWallpapers:
        parsed.contactWallpapers && typeof parsed.contactWallpapers === 'object'
          ? parsed.contactWallpapers
          : undefined,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : undefined,
    };
  } catch {
    return null;
  }
}

export function saveProtectedChatWallpapers(settings?: Partial<AppState['settings']> | null): void {
  if (!settings) return;
  try {
    const prev = loadProtectedChatWallpapers();
    const payload: PersistedChatWallpapers = {
      chatWallpaper:
        typeof settings.chatWallpaper === 'string'
          ? settings.chatWallpaper
          : prev?.chatWallpaper,
      unifiedChatWallpaper:
        typeof settings.unifiedChatWallpaper === 'string'
          ? settings.unifiedChatWallpaper
          : prev?.unifiedChatWallpaper,
      bankServiceWallpaper:
        typeof settings.bankServiceWallpaper === 'string'
          ? settings.bankServiceWallpaper
          : prev?.bankServiceWallpaper,
      contactWallpapers:
        settings.contactWallpapers && typeof settings.contactWallpapers === 'object'
          ? settings.contactWallpapers
          : prev?.contactWallpapers,
      updatedAt: Date.now(),
    };
    localStorage.setItem(CHAT_WALLPAPERS_PERSIST_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

export function loadProtectedExtraCards(): PersistedExtraCards | null {
  try {
    const raw = localStorage.getItem(EXTRA_CARDS_PERSIST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedExtraCards>;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.cards)) return null;
    return {
      cards: parsed.cards.filter(
        (c) =>
          c &&
          c.id !== 'card_default_puppy' &&
          typeof c.id === 'string' &&
          typeof c.name === 'string' &&
          typeof c.cardNumber === 'string'
      ),
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : undefined,
    };
  } catch {
    return null;
  }
}

export function saveProtectedExtraCards(cards?: AppState['extraCards']): void {
  if (!Array.isArray(cards)) return;
  try {
    localStorage.setItem(EXTRA_CARDS_SEEDED_KEY, '1');
    localStorage.setItem(
      EXTRA_CARDS_PERSIST_KEY,
      JSON.stringify({ cards, updatedAt: Date.now() })
    );
  } catch {
    // ignore storage errors
  }
}

type PersistedProxyFields = Pick<
  AppState['engine'],
  | 'apiMode'
  | 'apiProtocol'
  | 'customApiUrl'
  | 'customApiKey'
  | 'customModel'
  | 'customApiParams'
  | 'customModelsCache'
>;

interface PersistedWalletFields {
  walletBalance: number;
  walletName: string;
  walletCardNumber: string;
  familyCard?: AppState['familyCard'];
  updatedAt?: number;
}

function normalizeBankName(raw?: string): string {
  const s = typeof raw === 'string' ? raw.trim() : '';
  if (!s || s === '我的微聊钱包') {
    return '';
  }
  return s;
}

export function loadProtectedWallet(): PersistedWalletFields | null {
  try {
    const raw = localStorage.getItem(WALLET_PERSIST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedWalletFields>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (typeof parsed.walletBalance !== 'number' || !Number.isFinite(parsed.walletBalance)) {
      return null;
    }
    let resolvedBankName = normalizeBankName(parsed.walletName);
    let needsPersist = false;
    if (!resolvedBankName) {
      resolvedBankName = generateRandomBankName();
      needsPersist = true;
    }
    const result: PersistedWalletFields = {
      walletBalance: parsed.walletBalance,
      walletName: resolvedBankName,
      walletCardNumber:
        typeof parsed.walletCardNumber === 'string' && /^\d{16}$/.test(parsed.walletCardNumber)
          ? parsed.walletCardNumber
          : DEFAULT_STATE.walletCardNumber,
      familyCard:
        parsed.familyCard && typeof parsed.familyCard === 'object'
          ? {
              ...DEFAULT_STATE.familyCard!,
              ...parsed.familyCard,
              monthlyLimit:
                typeof parsed.familyCard.monthlyLimit === 'number' && Number.isFinite(parsed.familyCard.monthlyLimit)
                  ? parsed.familyCard.monthlyLimit
                  : DEFAULT_STATE.familyCard!.monthlyLimit,
              monthlySpent:
                typeof parsed.familyCard.monthlySpent === 'number' && Number.isFinite(parsed.familyCard.monthlySpent)
                  ? parsed.familyCard.monthlySpent
                  : DEFAULT_STATE.familyCard!.monthlySpent,
              bound:
                typeof parsed.familyCard.bound === 'boolean'
                  ? parsed.familyCard.bound
                  : DEFAULT_STATE.familyCard!.bound,
            }
          : undefined,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : undefined,
    };
    if (needsPersist) {
      localStorage.setItem(WALLET_PERSIST_KEY, JSON.stringify({ ...result, updatedAt: Date.now() }));
    }
    return result;
  } catch {
    return null;
  }
}

export function saveProtectedWallet(state: Pick<AppState, 'walletBalance' | 'walletName' | 'walletCardNumber' | 'familyCard'>): void {
  try {
    if (typeof state.walletBalance !== 'number' || !Number.isFinite(state.walletBalance)) return;
    const resolvedName = normalizeBankName(state.walletName) || generateRandomBankName();
    const payload: PersistedWalletFields = {
      walletBalance: state.walletBalance,
      walletName: resolvedName,
      walletCardNumber: state.walletCardNumber || DEFAULT_STATE.walletCardNumber,
      familyCard: state.familyCard ? { ...state.familyCard } : undefined,
      updatedAt: Date.now(),
    };
    localStorage.setItem(WALLET_PERSIST_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

export interface PersistedDesktopLayout {
  desktopGridOrder: PhoneAppId[];
  desktopDockOrder: PhoneAppId[];
  desktopPages?: AppState['settings']['desktopPages'];
  desktopFolders?: AppState['settings']['desktopFolders'];
  desktopWidgets?: AppState['settings']['desktopWidgets'];
  desktopPage2TimePos?: { x: number; y: number };
  desktopPage2MoodPos?: { x: number; y: number };
  desktopTimePage?: number;
  desktopTimeSlot?: 'top' | 'bottom';
  desktopMoodPage?: number;
  desktopMoodSlot?: 'top' | 'bottom';
  desktopHeaderOrder?: 'time_first' | 'mood_first';
  desktopMoodRestoredV1?: boolean;
  desktopPage3PrunedV1?: boolean;
  updatedAt?: number;
}

export function normalizePersistedDesktopLayout(
  rawGrid?: PhoneAppId[],
  rawDock?: PhoneAppId[]
): { desktopGridOrder: PhoneAppId[]; desktopDockOrder: PhoneAppId[] } {
  const defaultDock = (DEFAULT_STATE.settings.desktopDockOrder || []).filter(
    (id, idx, arr) => id !== 'moments' && id !== 'locks' && arr.indexOf(id) === idx
  );
  const defaultGrid = (DEFAULT_STATE.settings.desktopGridOrder || []).filter(
    (id, idx, arr) =>
      id !== 'moments' && id !== 'locks' && !defaultDock.includes(id) && arr.indexOf(id) === idx
  );
  const canonicalAll: PhoneAppId[] = [...defaultGrid, ...defaultDock];
  if (!canonicalAll.includes('engine')) {
    canonicalAll.push('engine');
  }
  const validAllSet = new Set<PhoneAppId>(canonicalAll);

  let resolvedDock: PhoneAppId[];
  if (Array.isArray(rawDock)) {
    const cleanedDock = rawDock.filter(
      (id, idx, arr) =>
        id !== 'moments' && id !== 'locks' && validAllSet.has(id) && arr.indexOf(id) === idx
    );
    [...defaultDock, ...defaultGrid].forEach((id) => {
      if (cleanedDock.length < 3 && !cleanedDock.includes(id)) cleanedDock.push(id);
    });
    resolvedDock = cleanedDock.slice(0, 3);
  } else {
    resolvedDock = [...defaultDock];
  }

  const dockSet = new Set<PhoneAppId>(resolvedDock);
  let resolvedGrid: PhoneAppId[];
  if (Array.isArray(rawGrid)) {
    resolvedGrid = rawGrid.filter(
      (id, idx, arr) =>
        id !== 'moments' &&
        id !== 'locks' &&
        !dockSet.has(id) &&
        validAllSet.has(id) &&
        arr.indexOf(id) === idx
    );
  } else {
    resolvedGrid = defaultGrid.filter((id) => !dockSet.has(id));
  }

  canonicalAll.forEach((id) => {
    if (!dockSet.has(id) && !resolvedGrid.includes(id)) {
      resolvedGrid.push(id);
    }
  });

  return { desktopGridOrder: resolvedGrid, desktopDockOrder: resolvedDock };
}

export function loadProtectedDesktopLayout(): PersistedDesktopLayout | null {
  try {
    const raw = localStorage.getItem(DESKTOP_LAYOUT_PERSIST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedDesktopLayout>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (!Array.isArray(parsed.desktopGridOrder) || !Array.isArray(parsed.desktopDockOrder)) {
      return null;
    }
    const shouldPrunePage3 = !parsed.desktopPage3PrunedV1;
    const normalizer = shouldPrunePage3 ? pruneThirdDesktopPage : normalizeFullDesktopLayout;
    const normalized = normalizer({
      gridOrder: parsed.desktopGridOrder,
      dockOrder: parsed.desktopDockOrder,
      pages: parsed.desktopPages,
      folders: parsed.desktopFolders,
      widgets: parsed.desktopWidgets,
    });
    return {
      desktopGridOrder: normalized.gridOrder,
      desktopDockOrder: normalized.dockOrder,
      desktopPages: normalized.pages,
      desktopFolders: normalized.folders,
      desktopWidgets: normalized.widgets,
      desktopPage2TimePos: parsed.desktopPage2TimePos,
      desktopPage2MoodPos: parsed.desktopMoodRestoredV1 ? parsed.desktopPage2MoodPos : undefined,
      desktopTimePage: typeof parsed.desktopTimePage === 'number' ? parsed.desktopTimePage : 0,
      desktopTimeSlot: parsed.desktopTimeSlot === 'bottom' ? 'bottom' : 'top',
      desktopMoodPage: parsed.desktopMoodRestoredV1
        ? typeof parsed.desktopMoodPage === 'number'
          ? parsed.desktopMoodPage
          : 1
        : 1,
      desktopMoodSlot: parsed.desktopMoodRestoredV1 && parsed.desktopMoodSlot === 'bottom' ? 'bottom' : 'top',
      desktopHeaderOrder: parsed.desktopHeaderOrder === 'mood_first' ? 'mood_first' : 'time_first',
      desktopMoodRestoredV1: true,
      desktopPage3PrunedV1: true,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : undefined,
    };
  } catch {
    return null;
  }
}

async function writeProtectedDesktopLayoutToIdb(serialized: string): Promise<void> {
  try {
    const db = await openArchiveDb();
    if (!db) return;
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(serialized, IDB_DESKTOP_LAYOUT_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    // ignore backup failures
  }
}

export async function loadProtectedDesktopLayoutFromIdb(): Promise<PersistedDesktopLayout | null> {
  try {
    const db = await openArchiveDb();
    if (!db) return null;
    const raw = await new Promise<string | null>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_DESKTOP_LAYOUT_KEY);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => resolve(null);
    });
    db.close();
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedDesktopLayout>;
    if (!parsed || !Array.isArray(parsed.desktopGridOrder) || !Array.isArray(parsed.desktopDockOrder)) {
      return null;
    }
    const shouldPrunePage3 = !parsed.desktopPage3PrunedV1;
    const normalizer = shouldPrunePage3 ? pruneThirdDesktopPage : normalizeFullDesktopLayout;
    const normalized = normalizer({
      gridOrder: parsed.desktopGridOrder,
      dockOrder: parsed.desktopDockOrder,
      pages: parsed.desktopPages,
      folders: parsed.desktopFolders,
      widgets: parsed.desktopWidgets,
    });
    return {
      desktopGridOrder: normalized.gridOrder,
      desktopDockOrder: normalized.dockOrder,
      desktopPages: normalized.pages,
      desktopFolders: normalized.folders,
      desktopWidgets: normalized.widgets,
      desktopPage2TimePos: parsed.desktopPage2TimePos,
      desktopPage2MoodPos: parsed.desktopMoodRestoredV1 ? parsed.desktopPage2MoodPos : undefined,
      desktopTimePage: typeof parsed.desktopTimePage === 'number' ? parsed.desktopTimePage : 0,
      desktopTimeSlot: parsed.desktopTimeSlot === 'bottom' ? 'bottom' : 'top',
      desktopMoodPage: parsed.desktopMoodRestoredV1
        ? typeof parsed.desktopMoodPage === 'number'
          ? parsed.desktopMoodPage
          : 1
        : 1,
      desktopMoodSlot: parsed.desktopMoodRestoredV1 && parsed.desktopMoodSlot === 'bottom' ? 'bottom' : 'top',
      desktopHeaderOrder: parsed.desktopHeaderOrder === 'mood_first' ? 'mood_first' : 'time_first',
      desktopMoodRestoredV1: true,
      desktopPage3PrunedV1: true,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : undefined,
    };
  } catch {
    return null;
  }
}

export function saveProtectedDesktopLayout(
  desktopGridOrder: PhoneAppId[],
  desktopDockOrder: PhoneAppId[],
  updatedAt = Date.now(),
  mirrorToIdb = true,
  extra?: {
    desktopPages?: AppState['settings']['desktopPages'];
    desktopFolders?: AppState['settings']['desktopFolders'];
    desktopWidgets?: AppState['settings']['desktopWidgets'];
    desktopPage2TimePos?: { x: number; y: number };
    desktopPage2MoodPos?: { x: number; y: number };
    desktopTimePage?: number;
    desktopTimeSlot?: 'top' | 'bottom';
    desktopMoodPage?: number;
    desktopMoodSlot?: 'top' | 'bottom';
    desktopHeaderOrder?: 'time_first' | 'mood_first';
    desktopMoodRestoredV1?: boolean;
    desktopPage3PrunedV1?: boolean;
  }
): void {
  if (!Array.isArray(desktopGridOrder) || !Array.isArray(desktopDockOrder)) return;
  const existing = loadProtectedDesktopLayout();
  const normalized = normalizeFullDesktopLayout({
    gridOrder: desktopGridOrder,
    dockOrder: desktopDockOrder,
    pages: extra?.desktopPages,
    folders: extra?.desktopFolders,
    widgets: extra?.desktopWidgets,
  });
  const payload: PersistedDesktopLayout = {
    desktopGridOrder: normalized.gridOrder,
    desktopDockOrder: normalized.dockOrder,
    desktopPages: normalized.pages,
    desktopFolders: normalized.folders,
    desktopWidgets: normalized.widgets,
    desktopPage2TimePos: extra?.desktopPage2TimePos ?? existing?.desktopPage2TimePos,
    desktopPage2MoodPos: extra?.desktopPage2MoodPos ?? existing?.desktopPage2MoodPos,
    desktopTimePage: extra?.desktopTimePage ?? existing?.desktopTimePage ?? 0,
    desktopTimeSlot: extra?.desktopTimeSlot ?? existing?.desktopTimeSlot ?? 'top',
    desktopMoodPage: extra?.desktopMoodPage ?? existing?.desktopMoodPage ?? 1,
    desktopMoodSlot: extra?.desktopMoodSlot ?? existing?.desktopMoodSlot ?? 'top',
    desktopHeaderOrder: extra?.desktopHeaderOrder ?? existing?.desktopHeaderOrder ?? 'time_first',
    desktopMoodRestoredV1: extra?.desktopMoodRestoredV1 ?? true,
    desktopPage3PrunedV1: extra?.desktopPage3PrunedV1 ?? true,
    updatedAt,
  };
  let serialized = '';
  try {
    serialized = JSON.stringify(payload);
    localStorage.setItem(DESKTOP_LAYOUT_PERSIST_KEY, serialized);
  } catch {
    // ignore localStorage quota errors; IndexedDB mirror below still saves the layout
  }
  if (mirrorToIdb && serialized) {
    void writeProtectedDesktopLayoutToIdb(serialized);
  }
}

function normalizeProtectedUserPersona(
  parsed: Partial<AppState['userPersona']> | null | undefined
): AppState['userPersona'] | null {
  if (!parsed || typeof parsed !== 'object') return null;
  const rawName = typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim() : '';
  const resolvedName =
    rawName === '我' && typeof parsed.updatedAt !== 'number'
      ? '用户'
      : rawName || DEFAULT_STATE.userPersona.name;
  return {
    name: resolvedName,
    wechatId:
      typeof parsed.wechatId === 'string' && parsed.wechatId.trim()
        ? parsed.wechatId.trim()
        : DEFAULT_STATE.userPersona.wechatId,
    avatar: typeof parsed.avatar === 'string' ? parsed.avatar : DEFAULT_STATE.userPersona.avatar,
    description:
      typeof parsed.description === 'string' ? parsed.description : DEFAULT_STATE.userPersona.description,
    updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : undefined,
  };
}

function isUntouchedDefaultUserPersona(u: AppState['userPersona']): boolean {
  return (
    !u.updatedAt &&
    u.avatar === DEFAULT_STATE.userPersona.avatar &&
    u.name === DEFAULT_STATE.userPersona.name &&
    u.description === DEFAULT_STATE.userPersona.description &&
    (u.wechatId || 'load_user') === (DEFAULT_STATE.userPersona.wechatId || 'load_user')
  );
}

let lastMirroredUserPersonaJson = '';

async function writeProtectedUserPersonaToIdb(serialized: string): Promise<void> {
  try {
    const db = await openArchiveDb();
    if (!db) return;
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(serialized, IDB_USER_PERSONA_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    // ignore backup failures
  }
}

export async function loadProtectedUserPersonaFromIdb(): Promise<AppState['userPersona'] | null> {
  try {
    const db = await openArchiveDb();
    if (!db) return null;
    const raw = await new Promise<string | null>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_USER_PERSONA_KEY);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => resolve(null);
    });
    db.close();
    if (!raw) return null;
    return normalizeProtectedUserPersona(JSON.parse(raw) as Partial<AppState['userPersona']>);
  } catch {
    return null;
  }
}

export function loadProtectedUserPersona(): AppState['userPersona'] | null {
  try {
    const raw = localStorage.getItem(USER_PERSONA_PERSIST_KEY);
    if (!raw) return null;
    return normalizeProtectedUserPersona(JSON.parse(raw) as Partial<AppState['userPersona']>);
  } catch {
    return null;
  }
}

export function saveProtectedUserPersona(
  userPersona: AppState['userPersona'],
  mirrorToIdb = true
): void {
  if (isUntouchedDefaultUserPersona(userPersona)) {
    return;
  }
  const payload: AppState['userPersona'] = {
    ...userPersona,
    updatedAt: userPersona.updatedAt || Date.now(),
  };
  let serialized = '';
  try {
    serialized = JSON.stringify(payload);
    localStorage.setItem(USER_PERSONA_PERSIST_KEY, serialized);
  } catch {
    // ignore storage quota errors; IndexedDB mirror below still preserves the persona
  }
  if (mirrorToIdb && serialized && serialized !== lastMirroredUserPersonaJson) {
    lastMirroredUserPersonaJson = serialized;
    void writeProtectedUserPersonaToIdb(serialized);
  }
}

const VALID_API_PROTOCOLS = new Set(['auto', 'openai', 'anthropic', 'gemini', 'custom']);

const LEGACY_DEFAULT_API_URL = 'https://ai.hzfzlz.com/v1';
const LEGACY_DEFAULT_MODELS = new Set(['deepseek-v4.1-flash', 'deepseek-v4-pro']);

export function loadProtectedProxyConfig(): PersistedProxyFields | null {
  try {
    const raw = localStorage.getItem(API_PROXY_PERSIST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedProxyFields>;
    if (!parsed || typeof parsed !== 'object') return null;
    const rawUrl = typeof parsed.customApiUrl === 'string' ? parsed.customApiUrl : '';
    const rawModel = typeof parsed.customModel === 'string' ? parsed.customModel.trim() : '';
    const rawKey = typeof parsed.customApiKey === 'string' ? parsed.customApiKey : '';
    const hasKey = Boolean(rawKey.trim());
    const cleanedUrl = !hasKey && rawUrl.trim() === LEGACY_DEFAULT_API_URL ? '' : rawUrl;
    const cleanedModel = !hasKey && LEGACY_DEFAULT_MODELS.has(rawModel) ? '' : rawModel;
    const rawCache = Array.isArray(parsed.customModelsCache)
      ? parsed.customModelsCache.filter((m): m is string => typeof m === 'string' && Boolean(m.trim()))
      : undefined;
    const cleanedCache =
      !hasKey && rawCache && rawCache.every((m) => LEGACY_DEFAULT_MODELS.has(m)) ? [] : rawCache;
    const hasCustomEndpoint = Boolean(cleanedUrl.trim() || hasKey);
    const resolvedMode: 'builtin' | 'custom' =
      parsed.apiMode === 'builtin'
        ? 'builtin'
        : parsed.apiMode === 'custom' && hasCustomEndpoint
        ? 'custom'
        : 'builtin';
    return {
      apiMode: resolvedMode,
      apiProtocol:
        typeof parsed.apiProtocol === 'string' && VALID_API_PROTOCOLS.has(parsed.apiProtocol)
          ? (parsed.apiProtocol as PersistedProxyFields['apiProtocol'])
          : 'auto',
      customApiUrl: cleanedUrl,
      customApiKey: rawKey,
      customModel: cleanedModel,
      customApiParams: typeof parsed.customApiParams === 'string' ? parsed.customApiParams : '',
      customModelsCache: cleanedCache,
    };
  } catch {
    return null;
  }
}

export function saveProtectedProxyConfig(engine: Partial<PersistedProxyFields>): void {
  try {
    const existing = loadProtectedProxyConfig();
    const resolvedProtocol =
      typeof engine.apiProtocol === 'string' && VALID_API_PROTOCOLS.has(engine.apiProtocol)
        ? (engine.apiProtocol as PersistedProxyFields['apiProtocol'])
        : existing?.apiProtocol || 'auto';
    const resolvedMode: 'builtin' | 'custom' =
      engine.apiMode === 'builtin' || engine.apiMode === 'custom'
        ? engine.apiMode
        : existing?.apiMode || 'builtin';
    const payload: PersistedProxyFields = {
      apiMode: resolvedMode,
      apiProtocol: resolvedProtocol,
      customApiUrl:
        typeof engine.customApiUrl === 'string' ? engine.customApiUrl : existing?.customApiUrl || '',
      customApiKey:
        typeof engine.customApiKey === 'string' ? engine.customApiKey : existing?.customApiKey || '',
      customModel:
        typeof engine.customModel === 'string' ? engine.customModel : existing?.customModel || '',
      customApiParams:
        typeof engine.customApiParams === 'string'
          ? engine.customApiParams
          : existing?.customApiParams || '',
      customModelsCache: Array.isArray(engine.customModelsCache)
        ? engine.customModelsCache
        : existing?.customModelsCache,
    };
    localStorage.setItem(API_PROXY_PERSIST_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

export function normalizeMyShopState(raw?: Partial<MyShopState> | null): MyShopState {
  const fallback = DEFAULT_STATE.myShopState!;
  if (!raw || typeof raw !== 'object') return fallback;
  return {
    shopName: typeof raw.shopName === 'string' && raw.shopName.trim() ? raw.shopName : fallback.shopName,
    shopAvatar: typeof raw.shopAvatar === 'string' ? raw.shopAvatar : '',
    products: Array.isArray(raw.products)
      ? raw.products.map((p) => ({
          ...p,
          viewCount:
            typeof p.viewCount === 'number'
              ? p.viewCount
              : Math.max((p.buyerCount || 0) + (p.favoriteCount || 0), 0),
        }))
      : [],
    orders: Array.isArray(raw.orders) ? raw.orders : [],
    inquiries: Array.isArray(raw.inquiries) ? raw.inquiries : [],
    reviews: Array.isArray(raw.reviews) ? raw.reviews : [],
    takeoutOrders: Array.isArray(raw.takeoutOrders) ? raw.takeoutOrders : [],
  };
}

export function loadProtectedContactsState(): ContactsState | null {
  try {
    const raw = localStorage.getItem(CONTACTS_PERSIST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ContactsState>;
    if (!parsed || typeof parsed !== 'object') return null;
    const def = DEFAULT_STATE.contactsState!;
    return {
      userPhone:
        typeof parsed.userPhone === 'string' && parsed.userPhone.trim()
          ? parsed.userPhone.trim()
          : def.userPhone,
      loadPhone:
        typeof parsed.loadPhone === 'string' && parsed.loadPhone.trim()
          ? parsed.loadPhone.trim()
          : def.loadPhone,
      messages: Array.isArray(parsed.messages)
        ? parsed.messages.filter((m) => m.id !== 'sms_init_1')
        : def.messages,
      callLogs: Array.isArray(parsed.callLogs) ? parsed.callLogs : def.callLogs,
    };
  } catch {
    return null;
  }
}

export function saveProtectedContactsState(next: ContactsState): void {
  try {
    const def = DEFAULT_STATE.contactsState!;
    localStorage.setItem(
      CONTACTS_PERSIST_KEY,
      JSON.stringify({
        userPhone:
          typeof next.userPhone === 'string' && next.userPhone.trim()
            ? next.userPhone.trim()
            : def.userPhone,
        loadPhone:
          typeof next.loadPhone === 'string' && next.loadPhone.trim()
            ? next.loadPhone.trim()
            : def.loadPhone,
        messages: next.messages,
        callLogs: next.callLogs,
      })
    );
  } catch {
    // ignore
  }
}

export function loadProtectedBlockLockout(): {
  blockedChannels: BlockedChannelsState;
  tripleBlockLockout: TripleBlockLockoutState;
} | null {
  try {
    const raw = localStorage.getItem(BLOCK_LOCKOUT_PERSIST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<{
      blockedChannels: BlockedChannelsState;
      tripleBlockLockout: TripleBlockLockoutState;
    }>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      blockedChannels: {
        ...DEFAULT_STATE.blockedChannels!,
        ...(parsed.blockedChannels || {}),
      },
      tripleBlockLockout: {
        ...DEFAULT_STATE.tripleBlockLockout!,
        ...(parsed.tripleBlockLockout || {}),
      },
    };
  } catch {
    return null;
  }
}

export function saveProtectedBlockLockout(
  blockedChannels: BlockedChannelsState,
  tripleBlockLockout: TripleBlockLockoutState
): void {
  try {
    localStorage.setItem(
      BLOCK_LOCKOUT_PERSIST_KEY,
      JSON.stringify({ blockedChannels, tripleBlockLockout })
    );
  } catch {
    // ignore
  }
}

export function loadProtectedCurrencyConfig(): CurrencyConfig | null {
  try {
    const raw = localStorage.getItem(CURRENCY_PERSIST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CurrencyConfig>;
    if (!parsed || !parsed.code || typeof parsed.rateFromCny !== 'number') return null;
    return {
      ...DEFAULT_STATE.currencyConfig!,
      ...parsed,
    };
  } catch {
    return null;
  }
}

export function saveProtectedCurrencyConfig(cfg: CurrencyConfig): void {
  try {
    localStorage.setItem(CURRENCY_PERSIST_KEY, JSON.stringify(cfg));
  } catch {
    // ignore
  }
}

export function loadProtectedInternalMemories(): Record<string, InternalMemoryState> | null {
  try {
    const raw = localStorage.getItem(INTERNAL_MEMORY_PERSIST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, InternalMemoryState>;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveProtectedInternalMemories(
  next?: Record<string, InternalMemoryState>
): void {
  try {
    if (!next || typeof next !== 'object') return;
    localStorage.setItem(INTERNAL_MEMORY_PERSIST_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export function loadProtectedMyShopState(): MyShopState | null {
  try {
    const raw = localStorage.getItem(MY_SHOP_PERSIST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<MyShopState>;
    if (!parsed || typeof parsed !== 'object') return null;
    return normalizeMyShopState(parsed);
  } catch {
    return null;
  }
}

export function saveProtectedMyShopState(next: MyShopState): void {
  try {
    localStorage.setItem(MY_SHOP_PERSIST_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors; IndexedDB retains full snapshot
  }
  void writeIndexedDbMyShop(next);
}

export function loadProtectedShopAddresses(): ShopAddress[] | null {
  try {
    const raw = localStorage.getItem(SHOP_ADDRESSES_PERSIST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ShopAddress[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function saveProtectedShopAddresses(addresses: ShopAddress[]): void {
  try {
    if (!Array.isArray(addresses) || addresses.length === 0) return;
    localStorage.setItem(SHOP_ADDRESSES_PERSIST_KEY, JSON.stringify(addresses));
  } catch {
    // ignore
  }
}

export function loadProtectedTakeoutOrders(): TakeoutDeliveryOrder[] | null {
  try {
    const raw = localStorage.getItem(TAKEOUT_ORDERS_PERSIST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TakeoutDeliveryOrder[];
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveProtectedTakeoutOrders(orders: TakeoutDeliveryOrder[]): void {
  try {
    if (!Array.isArray(orders)) return;
    localStorage.setItem(TAKEOUT_ORDERS_PERSIST_KEY, JSON.stringify(orders));
  } catch {
    // ignore
  }
}

export function normalizeBuyerProfile(raw?: Partial<BuyerProfile> | null): BuyerProfile {
  const fallback = DEFAULT_STATE.buyerProfile!;
  if (!raw || typeof raw !== 'object') return fallback;
  return {
    nickname: typeof raw.nickname === 'string' && raw.nickname.trim() ? raw.nickname : fallback.nickname,
    avatar: typeof raw.avatar === 'string' ? raw.avatar : fallback.avatar,
    bio: typeof raw.bio === 'string' && raw.bio.trim() ? raw.bio : fallback.bio,
  };
}

export function loadProtectedBuyerProfile(): BuyerProfile | null {
  try {
    const raw = localStorage.getItem(BUYER_PROFILE_PERSIST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BuyerProfile>;
    if (!parsed || typeof parsed !== 'object') return null;
    return normalizeBuyerProfile(parsed);
  } catch {
    return null;
  }
}

export function saveProtectedBuyerProfile(profile: BuyerProfile): void {
  try {
    localStorage.setItem(BUYER_PROFILE_PERSIST_KEY, JSON.stringify(profile));
  } catch {
    // ignore quota errors
  }
}

export function loadProtectedBuyerOrderExtras(): Record<string, BuyerOrderExtra> | null {
  try {
    const raw = localStorage.getItem(BUYER_EXTRAS_PERSIST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, BuyerOrderExtra>;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveProtectedBuyerOrderExtras(extras: Record<string, BuyerOrderExtra>): void {
  try {
    localStorage.setItem(BUYER_EXTRAS_PERSIST_KEY, JSON.stringify(extras));
  } catch {
    // ignore quota errors
  }
}

export function loadProtectedBuyerReviews(): BuyerReview[] | null {
  try {
    const raw = localStorage.getItem(BUYER_REVIEWS_PERSIST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BuyerReview[];
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveProtectedBuyerReviews(reviews: BuyerReview[]): void {
  try {
    localStorage.setItem(BUYER_REVIEWS_PERSIST_KEY, JSON.stringify(reviews));
  } catch {
    // ignore quota errors
  }
}

function saveProtectedShopBundle(state: Partial<AppState>): void {
  if (state.myShopState) {
    saveProtectedMyShopState(state.myShopState);
  }
  if (state.shopAddresses) {
    saveProtectedShopAddresses(state.shopAddresses);
  }
  if (state.takeoutOrders) {
    saveProtectedTakeoutOrders(state.takeoutOrders);
  }
  if (state.buyerProfile) {
    saveProtectedBuyerProfile(state.buyerProfile);
  }
  if (state.buyerOrderExtras) {
    saveProtectedBuyerOrderExtras(state.buyerOrderExtras);
  }
  if (state.buyerReviews) {
    saveProtectedBuyerReviews(state.buyerReviews);
  }
}

export function loadProtectedMomentsCover(): string | null {
  try {
    const raw = localStorage.getItem(MOMENTS_COVER_PERSIST_KEY);
    if (!raw || !raw.trim()) return null;
    if (raw.includes('emptybox')) {
      return DEFAULT_STATE.momentsCoverImage || null;
    }
    return raw;
  } catch {
    return null;
  }
}

export function saveProtectedMomentsCover(coverImage?: string): void {
  if (typeof coverImage !== 'string' || !coverImage.trim()) return;
  try {
    localStorage.setItem(MOMENTS_COVER_PERSIST_KEY, coverImage);
  } catch {
    // ignore quota errors; IndexedDB retains full cover data
  }
  void writeIndexedDbCover(coverImage);
}

export async function loadProtectedMomentsCoverFromIdb(): Promise<string | null> {
  try {
    const db = await openArchiveDb();
    if (!db) return null;
    const raw = await new Promise<string | null>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_COVER_KEY);
      req.onsuccess = () => resolve(typeof req.result === 'string' && req.result.trim() ? req.result : null);
      req.onerror = () => resolve(null);
    });
    db.close();
    return raw;
  } catch {
    return null;
  }
}

const VALID_DECORS = new Set<CompanionDecor>([
  'pure_black',
  'wc_park_road',
  'wc_bedroom',
  'wc_sunset_street',
  'wc_cafe_window',
  'wc_night_study',
]);

export function mergeWithDefaults(parsed: Partial<AppState> | null | undefined): AppState {
  if (!parsed || typeof parsed !== 'object') return DEFAULT_STATE;
  const protectedWallet = loadProtectedWallet();
  const preferProtectedWallet = Boolean(
    protectedWallet &&
      ((typeof protectedWallet.updatedAt === 'number' &&
        protectedWallet.updatedAt >= (parsed.stateSavedAt || 0)) ||
        typeof parsed.walletBalance !== 'number' ||
        !Number.isFinite(parsed.walletBalance))
  );
  return {
    ...DEFAULT_STATE,
    ...parsed,
    hasRolledInitialOpening: Boolean(parsed.hasRolledInitialOpening),
    lastView: (() => {
      const lv = parsed.lastView as string | undefined;
      if (!lv || lv === 'lock' || lv === 'appearance' || lv === 'export' || lv === 'dream_life') {
        return 'home';
      }
      return lv as AppState['lastView'];
    })(),
    lockedApps: (() => {
      if (!parsed.lockedApps || typeof parsed.lockedApps !== 'object') {
        return DEFAULT_STATE.lockedApps;
      }
      const now = Date.now();
      const cleaned: AppState['lockedApps'] = {};
      for (const [k, rawInfo] of Object.entries(parsed.lockedApps)) {
        if (!rawInfo || typeof rawInfo !== 'object') continue;
        if (['character', 'worldbook', 'engine', 'chat', 'locks', 'appearance', 'export'].includes(k)) {
          continue;
        }
        const lockedAt = typeof rawInfo.lockedAt === 'number' ? rawInfo.lockedAt : now;
        const durationMin = Math.min(30, Math.max(5, typeof rawInfo.durationMin === 'number' ? rawInfo.durationMin : 20));
        const unlockAt =
          typeof rawInfo.unlockAt === 'number'
            ? Math.min(rawInfo.unlockAt, lockedAt + 30 * 60 * 1000)
            : lockedAt + durationMin * 60 * 1000;
        if (unlockAt <= now) continue;
        cleaned[k as keyof typeof cleaned] = {
          lockedAt,
          unlockAt,
          durationMin,
          reason: String(rawInfo.reason || '被暂时收走了权限'),
          question: typeof rawInfo.question === 'string' ? rawInfo.question : undefined,
          characterId: String(rawInfo.characterId || DEFAULT_STATE.activeCharacterId),
          lockedByName: String(rawInfo.lockedByName || 'Load'),
          maxHints: rawInfo.maxHints === 2 ? 2 : 1,
          hintsUsed: typeof rawInfo.hintsUsed === 'number' ? rawInfo.hintsUsed : 0,
          hardCoax: Boolean(rawInfo.hardCoax),
        };
      }
      return cleaned;
    })(),
    walletBalance: (() => {
      if (preferProtectedWallet && protectedWallet) {
        return protectedWallet.walletBalance;
      }
      if (typeof parsed.walletBalance === 'number' && Number.isFinite(parsed.walletBalance)) {
        return parsed.walletBalance;
      }
      return protectedWallet ? protectedWallet.walletBalance : DEFAULT_STATE.walletBalance;
    })(),
    walletName: (() => {
      if (preferProtectedWallet && protectedWallet?.walletName) {
        return protectedWallet.walletName;
      }
      const parsedName = normalizeBankName(parsed.walletName);
      if (parsedName) return parsedName;
      if (protectedWallet?.walletName) return protectedWallet.walletName;
      const fresh = generateRandomBankName();
      return fresh;
    })(),
    walletCardNumber: (() => {
      if (preferProtectedWallet && protectedWallet?.walletCardNumber) {
        return protectedWallet.walletCardNumber;
      }
      return typeof parsed.walletCardNumber === 'string' && /^\d{16}$/.test(parsed.walletCardNumber)
        ? parsed.walletCardNumber
        : protectedWallet?.walletCardNumber || DEFAULT_STATE.walletCardNumber;
    })(),
    walletCardMasked:
      typeof parsed.walletCardMasked === 'boolean'
        ? parsed.walletCardMasked
        : DEFAULT_STATE.walletCardMasked,
    extraCards: (() => {
      const protectedCards = loadProtectedExtraCards();
      const hasSeededFlag = (() => {
        try {
          return localStorage.getItem(EXTRA_CARDS_SEEDED_KEY) === '1';
        } catch {
          return false;
        }
      })();
      let resolved: NonNullable<AppState['extraCards']>;
      if (
        protectedCards &&
        ((typeof protectedCards.updatedAt === 'number' &&
          protectedCards.updatedAt >= (parsed.stateSavedAt || 0)) ||
          !Array.isArray(parsed.extraCards))
      ) {
        resolved = protectedCards.cards;
      } else if (Array.isArray(parsed.extraCards)) {
        resolved = parsed.extraCards;
      } else {
        resolved = protectedCards?.cards || DEFAULT_STATE.extraCards || [];
      }
      if (!hasSeededFlag && resolved.length === 0) {
        resolved = DEFAULT_STATE.extraCards || [];
        try {
          localStorage.setItem(EXTRA_CARDS_SEEDED_KEY, '1');
        } catch {
          // ignore
        }
      }
      return resolved.filter((c) => c && c.id !== 'card_default_puppy');
    })(),
    walletTransactions:
      Array.isArray(parsed.walletTransactions) && parsed.walletTransactions.length > 0
        ? parsed.walletTransactions
        : DEFAULT_STATE.walletTransactions,
    shopCart: Array.isArray(parsed.shopCart) ? parsed.shopCart : DEFAULT_STATE.shopCart,
    shopOrders: Array.isArray(parsed.shopOrders) ? parsed.shopOrders : DEFAULT_STATE.shopOrders,
    shopAddresses: (() => {
      const protectedAddrs = loadProtectedShopAddresses();
      const base =
        Array.isArray(parsed.shopAddresses) && parsed.shopAddresses.length > 0
          ? parsed.shopAddresses
          : protectedAddrs || DEFAULT_STATE.shopAddresses;
      const hasDefault = base.some((a) => a.isDefault);
      if (!hasDefault && base.length > 0) {
        return base.map((a, idx) => (idx === 0 ? { ...a, isDefault: true } : a));
      }
      return base;
    })(),
    myShopState: (() => {
      const protectedShop = loadProtectedMyShopState();
      if (parsed.myShopState && typeof parsed.myShopState === 'object') {
        const normalized = normalizeMyShopState(parsed.myShopState);
        if (protectedShop) {
          const mergedProducts =
            normalized.products.length > 0 ? normalized.products : protectedShop.products;
          const mergedOrders =
            normalized.orders.length > 0 ? normalized.orders : protectedShop.orders;
          const mergedInquiries =
            normalized.inquiries.length > 0 ? normalized.inquiries : protectedShop.inquiries;
          const mergedReviews =
            normalized.reviews.length > 0 ? normalized.reviews : protectedShop.reviews;
          return {
            ...normalized,
            shopName:
              normalized.shopName !== '我的小铺' ? normalized.shopName : protectedShop.shopName,
            shopAvatar: normalized.shopAvatar || protectedShop.shopAvatar,
            products: mergedProducts,
            orders: mergedOrders,
            inquiries: mergedInquiries,
            reviews: mergedReviews,
          };
        }
        return normalized;
      }
      return protectedShop || DEFAULT_STATE.myShopState;
    })(),
    takeoutOrders: (() => {
      const protectedTakeout = loadProtectedTakeoutOrders();
      const topOrders = Array.isArray(parsed.takeoutOrders) ? parsed.takeoutOrders : [];
      const legacyOrders = Array.isArray(parsed.myShopState?.takeoutOrders)
        ? parsed.myShopState!.takeoutOrders!
        : [];
      if (topOrders.length > 0) return topOrders;
      if (legacyOrders.length > 0) return legacyOrders;
      return protectedTakeout || [];
    })(),
    buyerProfile: (() => {
      const protectedProfile = loadProtectedBuyerProfile();
      if (parsed.buyerProfile && typeof parsed.buyerProfile === 'object') {
        const normalized = normalizeBuyerProfile(parsed.buyerProfile);
        const isPristine =
          normalized.nickname === DEFAULT_STATE.buyerProfile!.nickname &&
          !normalized.avatar &&
          normalized.bio === DEFAULT_STATE.buyerProfile!.bio;
        if (isPristine && protectedProfile) {
          return protectedProfile;
        }
        return normalized;
      }
      return protectedProfile || DEFAULT_STATE.buyerProfile;
    })(),
    buyerOrderExtras: (() => {
      const protectedExtras = loadProtectedBuyerOrderExtras();
      if (parsed.buyerOrderExtras && typeof parsed.buyerOrderExtras === 'object') {
        if (Object.keys(parsed.buyerOrderExtras).length === 0 && protectedExtras && Object.keys(protectedExtras).length > 0) {
          return protectedExtras;
        }
        return parsed.buyerOrderExtras;
      }
      return protectedExtras || DEFAULT_STATE.buyerOrderExtras;
    })(),
    buyerReviews: (() => {
      const protectedReviews = loadProtectedBuyerReviews();
      if (Array.isArray(parsed.buyerReviews)) {
        if (parsed.buyerReviews.length === 0 && protectedReviews && protectedReviews.length > 0) {
          return protectedReviews;
        }
        return parsed.buyerReviews;
      }
      return protectedReviews || DEFAULT_STATE.buyerReviews;
    })(),
    shopLastTab:
      parsed.shopLastTab === 'mall' ||
      parsed.shopLastTab === 'orders' ||
      parsed.shopLastTab === 'my_shop' ||
      parsed.shopLastTab === 'messages' ||
      parsed.shopLastTab === 'mine' ||
      parsed.shopLastTab === 'cart'
        ? parsed.shopLastTab
        : DEFAULT_STATE.shopLastTab,
    browserHistory: (() => {
      const legacySeedIds = new Set(['bh_1', 'bh_2', 'bh_3', 'bh_4', 'bh_5', 'bh_6', 'bh_7', 'bh_8']);
      return Array.isArray(parsed.browserHistory)
        ? parsed.browserHistory.filter((item) => item && !legacySeedIds.has(item.id))
        : DEFAULT_STATE.browserHistory;
    })(),
    forumProfile: { ...DEFAULT_STATE.forumProfile, ...(parsed.forumProfile || {}) },
    forumPosts:
      Array.isArray(parsed.forumPosts) && parsed.forumPosts.length > 0
        ? parsed.forumPosts
        : DEFAULT_STATE.forumPosts,
    companionMode:
      parsed.companionMode === 'chat' ||
      parsed.companionMode === 'study' ||
      parsed.companionMode === 'work' ||
      parsed.companionMode === 'sleep'
        ? parsed.companionMode
        : DEFAULT_STATE.companionMode,
    companionOutfit:
      parsed.companionOutfit === 'casual' ||
      parsed.companionOutfit === 'uniform' ||
      parsed.companionOutfit === 'outing'
        ? parsed.companionOutfit
        : DEFAULT_STATE.companionOutfit,
    companionOutfitsByChar: {
      ...(DEFAULT_STATE.companionOutfitsByChar || {}),
      ...(parsed.companionOutfitsByChar && typeof parsed.companionOutfitsByChar === 'object'
        ? parsed.companionOutfitsByChar
        : {}),
    },
    companionRemovedCharIds: Array.isArray(parsed.companionRemovedCharIds)
      ? parsed.companionRemovedCharIds.filter((id) => typeof id === 'string')
      : [],
    companionArchiveNotice:
      parsed.companionArchiveNotice && typeof parsed.companionArchiveNotice === 'object'
        ? parsed.companionArchiveNotice
        : null,
    rivalInteractionHeat:
      typeof parsed.rivalInteractionHeat === 'number' && Number.isFinite(parsed.rivalInteractionHeat)
        ? Math.max(0, parsed.rivalInteractionHeat)
        : 0,
    companionDecor: (() => {
      const rawDecor = String(parsed.companionDecor || 'pure_black');
      return VALID_DECORS.has(rawDecor as CompanionDecor)
        ? (rawDecor as CompanionDecor)
        : 'pure_black';
    })(),
    customStickers: Array.isArray(parsed.customStickers)
      ? parsed.customStickers
      : DEFAULT_STATE.customStickers,
    companionDefaultEmotion:
      typeof parsed.companionDefaultEmotion === 'string'
        ? normalizeVnEmotion(parsed.companionDefaultEmotion)
        : DEFAULT_STATE.companionDefaultEmotion,
    companionRoamHidden:
      typeof parsed.companionRoamHidden === 'boolean' ? parsed.companionRoamHidden : false,
    companionRoamPos:
      parsed.companionRoamPos &&
      typeof parsed.companionRoamPos.x === 'number' &&
      typeof parsed.companionRoamPos.y === 'number'
        ? parsed.companionRoamPos
        : undefined,
    companionMessages: Array.isArray(parsed.companionMessages)
      ? parsed.companionMessages.filter((m) => m && !String(m.id || '').startsWith('roam_'))
      : DEFAULT_STATE.companionMessages,
    groupChatMessages: Array.isArray(parsed.groupChatMessages)
      ? parsed.groupChatMessages
      : DEFAULT_STATE.groupChatMessages || [],
    groupChatExited: typeof parsed.groupChatExited === 'boolean' ? parsed.groupChatExited : false,
    groupChatName:
      typeof parsed.groupChatName === 'string' && parsed.groupChatName.trim()
        ? parsed.groupChatName.trim()
        : '相亲相爱一家人',
    groupChatAvatar:
      typeof parsed.groupChatAvatar === 'string' ? parsed.groupChatAvatar : '',
    pinnedChatIds: Array.isArray(parsed.pinnedChatIds)
      ? parsed.pinnedChatIds.filter((id): id is string => typeof id === 'string')
      : [],
    deskPetMessages: (() => {
      const existingDesk = Array.isArray(parsed.deskPetMessages) ? parsed.deskPetMessages : [];
      const legacyRoam = Array.isArray(parsed.companionMessages)
        ? parsed.companionMessages.filter((m) => m && String(m.id || '').startsWith('roam_'))
        : [];
      if (existingDesk.length > 0) return existingDesk;
      return legacyRoam;
    })(),
    callHistoryMessages: Array.isArray(parsed.callHistoryMessages)
      ? parsed.callHistoryMessages
      : DEFAULT_STATE.callHistoryMessages,
    internalMemories: (() => {
      const protectedMem = loadProtectedInternalMemories();
      const rawMem =
        parsed.internalMemories && typeof parsed.internalMemories === 'object'
          ? parsed.internalMemories
          : null;
      if (!protectedMem && !rawMem) return {};
      const out: Record<string, InternalMemoryState> = { ...(protectedMem || {}) };
      if (rawMem) {
        for (const [k, v] of Object.entries(rawMem)) {
          if (
            v &&
            typeof v.rollingSummary === 'string' &&
            (!out[k] || (v.lastConsolidatedCount || 0) >= (out[k].lastConsolidatedCount || 0))
          ) {
            out[k] = v;
          }
        }
      }
      return out;
    })(),
    userPersona: (() => {
      const protectedUser = loadProtectedUserPersona();
      const rawUser = parsed.userPersona;
      if (rawUser && typeof rawUser === 'object') {
        const rawTs = typeof rawUser.updatedAt === 'number' ? rawUser.updatedAt : 0;
        const protTs = typeof protectedUser?.updatedAt === 'number' ? protectedUser.updatedAt : 0;
        if (protectedUser && protTs > 0 && protTs >= rawTs) {
          return protectedUser;
        }
        const rawName = typeof rawUser.name === 'string' && rawUser.name.trim() ? rawUser.name.trim() : '';
        const migratedRawName =
          rawName === '我' && !rawTs && !protTs ? '用户' : rawName;
        const mergedName =
          migratedRawName || protectedUser?.name || DEFAULT_STATE.userPersona.name;
        const mergedWechatId =
          typeof rawUser.wechatId === 'string' && rawUser.wechatId.trim()
            ? rawUser.wechatId.trim()
            : protectedUser?.wechatId || DEFAULT_STATE.userPersona.wechatId;
        const rawAvatarIsCustom =
          typeof rawUser.avatar === 'string' &&
          rawUser.avatar.trim() !== '' &&
          rawUser.avatar !== DEFAULT_STATE.userPersona.avatar;
        const mergedAvatar = rawAvatarIsCustom
          ? rawUser.avatar
          : protectedUser?.avatar || rawUser.avatar || DEFAULT_STATE.userPersona.avatar;
        const mergedDesc =
          typeof rawUser.description === 'string' && rawUser.description.trim()
            ? rawUser.description
            : protectedUser?.description || DEFAULT_STATE.userPersona.description;
        return {
          name: mergedName,
          wechatId: mergedWechatId,
          avatar: mergedAvatar,
          description: mergedDesc,
          ...(rawTs || protTs ? { updatedAt: Math.max(rawTs, protTs) } : {}),
        };
      }
      return protectedUser || DEFAULT_STATE.userPersona;
    })(),
    engine: (() => {
      const rawEngine = parsed.engine;
      const base = { ...DEFAULT_STATE.engine, ...(rawEngine || {}) };
      const protectedProxy = loadProtectedProxyConfig();
      const resolvedKey =
        protectedProxy && typeof protectedProxy.customApiKey === 'string'
          ? protectedProxy.customApiKey
          : typeof rawEngine?.customApiKey === 'string'
          ? rawEngine.customApiKey
          : base.customApiKey || '';
      const hasKey = Boolean(resolvedKey.trim());
      const rawUrlCandidate =
        protectedProxy && typeof protectedProxy.customApiUrl === 'string'
          ? protectedProxy.customApiUrl
          : typeof rawEngine?.customApiUrl === 'string'
          ? rawEngine.customApiUrl
          : base.customApiUrl || '';
      const resolvedUrl =
        !hasKey && rawUrlCandidate.trim() === LEGACY_DEFAULT_API_URL ? '' : rawUrlCandidate;
      const rawModelCandidate =
        protectedProxy && typeof protectedProxy.customModel === 'string'
          ? protectedProxy.customModel
          : typeof rawEngine?.customModel === 'string'
          ? rawEngine.customModel
          : base.customModel || '';
      const resolvedModel =
        !hasKey && LEGACY_DEFAULT_MODELS.has(rawModelCandidate.trim()) ? '' : rawModelCandidate;
      const resolvedProtocol =
        protectedProxy?.apiProtocol ||
        (typeof rawEngine?.apiProtocol === 'string' && VALID_API_PROTOCOLS.has(rawEngine.apiProtocol)
          ? rawEngine.apiProtocol
          : base.apiProtocol || 'auto');
      const resolvedParams =
        protectedProxy && typeof protectedProxy.customApiParams === 'string'
          ? protectedProxy.customApiParams
          : typeof rawEngine?.customApiParams === 'string'
          ? rawEngine.customApiParams
          : base.customApiParams || '';
      const rawModelsCache = Array.isArray(protectedProxy?.customModelsCache)
        ? protectedProxy.customModelsCache
        : Array.isArray(rawEngine?.customModelsCache)
        ? rawEngine.customModelsCache
        : base.customModelsCache || [];
      const resolvedModelsCache =
        !hasKey && rawModelsCache.every((m) => LEGACY_DEFAULT_MODELS.has(m)) ? [] : rawModelsCache;

      const protectedAppearance = loadProtectedAppearance();
      const defaultActionIcons = DEFAULT_STATE.engine.loadActionIcons || {
        wechat: '✦',
        call: '◈',
        companion: '✧',
      };
      const resolvedActionIcons = {
        ...defaultActionIcons,
        ...(protectedAppearance?.loadActionIcons || {}),
        ...(rawEngine?.loadActionIcons || {}),
      };

      const hasCustomEndpoint = Boolean(resolvedUrl.trim() || resolvedKey.trim());
      const requestedMode = protectedProxy?.apiMode || rawEngine?.apiMode || 'builtin';
      const resolvedApiMode: 'builtin' | 'custom' =
        requestedMode === 'custom' && hasCustomEndpoint ? 'custom' : 'builtin';

      return {
        ...base,
        historyLimit:
          typeof rawEngine?.historyLimit === 'number' && rawEngine.historyLimit > 24
            ? rawEngine.historyLimit
            : Math.max(60, DEFAULT_STATE.engine.historyLimit),
        worldbookScanDepth:
          typeof rawEngine?.worldbookScanDepth === 'number' && rawEngine.worldbookScanDepth > 8
            ? rawEngine.worldbookScanDepth
            : Math.max(12, DEFAULT_STATE.engine.worldbookScanDepth),
        splitBubbles: true,
        allowWechatActions: Boolean(rawEngine?.allowWechatActions),
        allowCompanionCallActions: Boolean(rawEngine?.allowCompanionCallActions),
        loadActionIcons: resolvedActionIcons,
        voiceProvider: 'keyless',
        voicePreset: 'soft_youth',
        voiceName: 'Puck',
        voiceBreathLevel: 'whisper',
        apiMode: resolvedApiMode,
        apiProtocol: resolvedProtocol,
        customApiUrl: resolvedUrl,
        customApiKey: resolvedKey,
        customModel: resolvedModel,
        customApiParams: resolvedParams,
        customModelsCache: resolvedModelsCache,
      };
    })(),
    settings: (() => {
      const merged = { ...DEFAULT_STATE.settings, ...(parsed.settings || {}) };
      merged.cameraMonitorEnabled = false;
      merged.screenWatchEnabled = false;
      merged.cameraMonitorDefaultedV2 = true;
      if (!parsed.settings?.companionVoiceDefaultedV2) {
        merged.autoPlayVoice = true;
        merged.companionVoiceDefaultedV2 = true;
      }
      if (!parsed.settings?.companionVoiceDefaultedV3) {
        merged.autoPlayVoice = true;
        merged.callVoiceEnabled = true;
        merged.companionVoiceDefaultedV3 = true;
      }
      if (!parsed.settings?.companionDecorDefaultedPureBlack) {
        merged.companionDecorDefaultedPureBlack = true;
      }
      if (typeof merged.autoPlayVoice !== 'boolean') {
        merged.autoPlayVoice = true;
      }
      if (typeof merged.callVoiceEnabled !== 'boolean') {
        merged.callVoiceEnabled = true;
      }
      if (typeof merged.surveillanceConsentAsked !== 'boolean') {
        merged.surveillanceConsentAsked = false;
      }
      if ((merged.bubbleTheme as string) === 'rainy_night') {
        merged.bubbleTheme = 'soft_lime';
      }
      const protectedWallpapers = loadProtectedChatWallpapers();
      if (
        protectedWallpapers &&
        ((typeof protectedWallpapers.updatedAt === 'number' &&
          protectedWallpapers.updatedAt >= (parsed.stateSavedAt || 0)) ||
          typeof parsed.settings?.chatWallpaper !== 'string')
      ) {
        if (typeof protectedWallpapers.chatWallpaper === 'string') {
          merged.chatWallpaper = protectedWallpapers.chatWallpaper;
        }
        if (typeof protectedWallpapers.unifiedChatWallpaper === 'string') {
          merged.unifiedChatWallpaper = protectedWallpapers.unifiedChatWallpaper;
        }
        if (typeof protectedWallpapers.bankServiceWallpaper === 'string') {
          merged.bankServiceWallpaper = protectedWallpapers.bankServiceWallpaper;
        }
        if (protectedWallpapers.contactWallpapers) {
          merged.contactWallpapers = protectedWallpapers.contactWallpapers;
        }
      }
      if (typeof merged.chatWallpaper !== 'string' || merged.chatWallpaper.includes('emptybox')) {
        merged.chatWallpaper = DEFAULT_STATE.settings.chatWallpaper;
      }
      if (typeof merged.desktopFooterText === 'string' && merged.desktopFooterText.includes('秘密基地')) {
        merged.desktopFooterText = merged.desktopFooterText.replace(/秘密基地/g, '陪伴');
      }
      const whiteGradient = 'linear-gradient(180deg, #ffffff 0%, #f4f5f7 100%)';
      const protectedAppearance = loadProtectedAppearance();
      if (
        protectedAppearance?.desktopWallpaper &&
        (!parsed.settings?.desktopWallpaper ||
          parsed.settings.desktopWallpaper === whiteGradient ||
          parsed.settings.desktopWallpaper === 'monochrome_ribbed_dark')
      ) {
        merged.desktopWallpaper = protectedAppearance.desktopWallpaper;
      }
      if (!merged.desktopWallpaper || merged.desktopWallpaper === 'monochrome_ribbed_dark') {
        merged.desktopWallpaper = whiteGradient;
      }
      if (!parsed.settings?.desktopThemeCustomized) {
        merged.desktopTheme = 'light_cream';
      }
      if (typeof parsed.settings?.userBirthday === 'string' && parsed.settings.userBirthday) {
        merged.userBirthday = parsed.settings.userBirthday;
      } else if (protectedAppearance?.userBirthday) {
        merged.userBirthday = protectedAppearance.userBirthday;
      }
      if (typeof parsed.settings?.birthdaySetupDone === 'boolean') {
        merged.birthdaySetupDone = parsed.settings.birthdaySetupDone;
      } else if (typeof protectedAppearance?.birthdaySetupDone === 'boolean') {
        merged.birthdaySetupDone = protectedAppearance.birthdaySetupDone;
      }
      // Migrate old forced dark_editorial default to crisp white theme unless user uploaded a custom photo
      if (
        merged.desktopTheme === 'dark_editorial' &&
        !parsed.settings?.desktopWallpaper?.startsWith('data:')
      ) {
        merged.desktopTheme = 'light_cream';
        if (merged.desktopWallpaper === 'monochrome_ribbed_dark') {
          merged.desktopWallpaper = whiteGradient;
        }
        if (merged.lockWallpaper === 'monochrome_ribbed_dark') {
          merged.lockWallpaper = whiteGradient;
        }
      }
      const protectedLayout = loadProtectedDesktopLayout();
      const parsedLayoutTs =
        typeof parsed.settings?.desktopLayoutUpdatedAt === 'number'
          ? parsed.settings.desktopLayoutUpdatedAt
          : 0;
      const protectedLayoutTs =
        typeof protectedLayout?.updatedAt === 'number' ? protectedLayout.updatedAt : 0;
      const hasParsedLayout =
        Array.isArray(parsed.settings?.desktopGridOrder) &&
        Array.isArray(parsed.settings?.desktopDockOrder);
      const preferProtectedLayout = Boolean(
        protectedLayout && (!hasParsedLayout || protectedLayoutTs >= parsedLayoutTs)
      );
      const rawDockInput = preferProtectedLayout
        ? protectedLayout?.desktopDockOrder
        : parsed.settings?.desktopDockOrder;
      const rawGridInput = preferProtectedLayout
        ? protectedLayout?.desktopGridOrder
        : parsed.settings?.desktopGridOrder;
      const shouldPrunePage3 = !(
        preferProtectedLayout
          ? protectedLayout?.desktopPage3PrunedV1
          : parsed.settings?.desktopPage3PrunedV1
      );
      const layoutNormalizer = shouldPrunePage3 ? pruneThirdDesktopPage : normalizeFullDesktopLayout;
      const normalizedLayout = layoutNormalizer({
        gridOrder: rawGridInput,
        dockOrder: rawDockInput,
        pages: preferProtectedLayout
          ? protectedLayout?.desktopPages
          : parsed.settings?.desktopPages,
        folders: preferProtectedLayout
          ? protectedLayout?.desktopFolders
          : parsed.settings?.desktopFolders,
        widgets: preferProtectedLayout
          ? protectedLayout?.desktopWidgets
          : parsed.settings?.desktopWidgets,
      });
      merged.desktopDockOrder = normalizedLayout.dockOrder;
      merged.desktopGridOrder = normalizedLayout.gridOrder;
      merged.desktopPages = normalizedLayout.pages;
      merged.desktopFolders = normalizedLayout.folders;
      merged.desktopWidgets = normalizedLayout.widgets;
      merged.desktopPage2TimePos =
        (preferProtectedLayout
          ? protectedLayout?.desktopPage2TimePos
          : parsed.settings?.desktopPage2TimePos) ??
        parsed.settings?.desktopPage2TimePos ??
        protectedLayout?.desktopPage2TimePos;
      const moodRestored = Boolean(
        preferProtectedLayout
          ? protectedLayout?.desktopMoodRestoredV1
          : parsed.settings?.desktopMoodRestoredV1
      );
      merged.desktopPage2MoodPos = moodRestored
        ? (preferProtectedLayout
            ? protectedLayout?.desktopPage2MoodPos
            : parsed.settings?.desktopPage2MoodPos)
        : undefined;
      merged.desktopTimePage =
        (preferProtectedLayout ? protectedLayout?.desktopTimePage : parsed.settings?.desktopTimePage) ?? 0;
      merged.desktopTimeSlot =
        (preferProtectedLayout ? protectedLayout?.desktopTimeSlot : parsed.settings?.desktopTimeSlot) ??
        'top';
      merged.desktopMoodPage = moodRestored
        ? (preferProtectedLayout ? protectedLayout?.desktopMoodPage : parsed.settings?.desktopMoodPage) ?? 1
        : 1;
      merged.desktopMoodSlot = moodRestored
        ? (preferProtectedLayout ? protectedLayout?.desktopMoodSlot : parsed.settings?.desktopMoodSlot) ??
          'top'
        : 'top';
      merged.desktopHeaderOrder =
        (preferProtectedLayout
          ? protectedLayout?.desktopHeaderOrder
          : parsed.settings?.desktopHeaderOrder) ?? 'time_first';
      merged.desktopMoodRestoredV1 = true;
      merged.desktopPage3PrunedV1 = true;
      merged.desktopLayoutUpdatedAt = preferProtectedLayout
        ? protectedLayoutTs || undefined
        : parsedLayoutTs || undefined;
      return merged;
    })(),
    characters: (() => {
      const protectedAppearance = loadProtectedAppearance();
      const protectedAvatars = protectedAppearance?.characterAvatars || {};
      const baseCharsRaw =
        Array.isArray(parsed.characters) && parsed.characters.length > 0
          ? parsed.characters
          : DEFAULT_STATE.characters;
      const existingCharIds = new Set(baseCharsRaw.map((c) => c.id));
      const missingDefaults = DEFAULT_STATE.characters.filter(
        (dc) => !existingCharIds.has(dc.id)
      );
      const baseChars = [...baseCharsRaw, ...missingDefaults];
      return baseChars.map((c) => {
        let next =
          c.statusText === '今天窗外有点凉，刚切好苹果在等你'
            ? { ...c, statusText: '只看着你' }
            : c;
        if (
          protectedAvatars[next.id] &&
          (!next.avatar || next.avatar === DEFAULT_STATE.characters.find((dc) => dc.id === next.id)?.avatar)
        ) {
          next = { ...next, avatar: protectedAvatars[next.id] };
        }
        if (next.id === 'char_load') {
          const hasGravity = (next.persona || '').includes('重力系');
          if (!hasGravity) {
            next = {
              ...next,
              relationship: next.relationship.includes('重力系')
                ? next.relationship
                : '《Empty Box》学生会长 / 游戏管理员 · 重力系专属恋人',
              persona: `${next.persona || ''}\n\n【重力系核心特质】表面维持着冷静从容的温和姿态，骨子里却把全部视线与存在重心都沉甸甸押在你身上；极度害怕被冷落或抽离，会把隐忍的醋意、独占欲与毫无退路的偏爱，化作轻柔却让人无从逃避的专注与追问。`.trim(),
              speechStyle: (next.speechStyle || '').includes('重力系')
                ? next.speechStyle
                : `${next.speechStyle || ''}\n- 带着沉甸甸的「重力系」偏爱与专注：外表克制松弛，话里却藏着对你的强烈依恋与微凉醋意。`.trim(),
            };
          }
        }
        return next;
      });
    })(),
    worldbook: (() => {
      const baseWb = Array.isArray(parsed.worldbook) ? parsed.worldbook : DEFAULT_STATE.worldbook;
      const existingWbIds = new Set(baseWb.map((w) => w.id));
      const missingWb = DEFAULT_STATE.worldbook.filter(
        (dw) =>
          (dw.characterId === 'char_zuojian' || dw.characterId === 'char_linchuang') &&
          !existingWbIds.has(dw.id)
      );
      return [...baseWb, ...missingWb];
    })(),
    memories: Array.isArray(parsed.memories) ? parsed.memories : DEFAULT_STATE.memories,
    messages: Array.isArray(parsed.messages) ? parsed.messages : DEFAULT_STATE.messages,
    diaries: Array.isArray(parsed.diaries) ? parsed.diaries : DEFAULT_STATE.diaries,
    schedules: Array.isArray(parsed.schedules) ? parsed.schedules : DEFAULT_STATE.schedules,
    userSchedules: Array.isArray(parsed.userSchedules) ? parsed.userSchedules : [],
    currentHeartVoice:
      parsed.currentHeartVoice && typeof parsed.currentHeartVoice === 'object'
        ? {
            text: String(parsed.currentHeartVoice.text || ''),
            updatedAt: Number(parsed.currentHeartVoice.updatedAt || 0),
            characterId: String(parsed.currentHeartVoice.characterId || DEFAULT_STATE.activeCharacterId),
          }
        : DEFAULT_STATE.currentHeartVoice,
    fixedRoutines:
      Array.isArray(parsed.fixedRoutines) && parsed.fixedRoutines.length > 0
        ? parsed.fixedRoutines
        : DEFAULT_STATE.fixedRoutines,
    familyCard: (() => {
      const protectedCard = protectedWallet?.familyCard;
      const rawCard = parsed.familyCard;
      let resolvedCard = DEFAULT_STATE.familyCard!;
      if (preferProtectedWallet && protectedCard) {
        resolvedCard = protectedCard;
      } else if (rawCard && typeof rawCard === 'object') {
        const resolvedBound =
          typeof rawCard.bound === 'boolean'
            ? rawCard.bound
            : typeof protectedCard?.bound === 'boolean'
            ? protectedCard.bound
            : true;
        resolvedCard = {
          ...DEFAULT_STATE.familyCard!,
          ...(protectedCard || {}),
          ...rawCard,
          monthlyLimit:
            typeof rawCard.monthlyLimit === 'number' && Number.isFinite(rawCard.monthlyLimit)
              ? rawCard.monthlyLimit
              : protectedCard?.monthlyLimit ?? DEFAULT_STATE.familyCard!.monthlyLimit,
          monthlySpent:
            typeof rawCard.monthlySpent === 'number' && Number.isFinite(rawCard.monthlySpent)
              ? rawCard.monthlySpent
              : protectedCard?.monthlySpent ?? DEFAULT_STATE.familyCard!.monthlySpent,
          bound: resolvedBound,
        };
      } else if (protectedCard) {
        resolvedCard = protectedCard;
      }
      try {
        if (localStorage.getItem(FC_5200_MIGRATED_KEY) !== '1') {
          if (resolvedCard.monthlyLimit === 5000 && resolvedCard.monthlySpent === 0) {
            resolvedCard = { ...resolvedCard, monthlyLimit: 5200 };
          }
          localStorage.setItem(FC_5200_MIGRATED_KEY, '1');
        }
      } catch {
        // ignore storage errors
      }
      return resolvedCard;
    })(),
    bankService:
      parsed.bankService && typeof parsed.bankService === 'object'
        ? {
            dailyRechargeDate:
              typeof parsed.bankService.dailyRechargeDate === 'string'
                ? parsed.bankService.dailyRechargeDate
                : DEFAULT_STATE.bankService!.dailyRechargeDate,
            dailyRechargeCount:
              typeof parsed.bankService.dailyRechargeCount === 'number'
                ? parsed.bankService.dailyRechargeCount
                : 0,
            messages:
              Array.isArray(parsed.bankService.messages) && parsed.bankService.messages.length > 0
                ? parsed.bankService.messages.map((m) =>
                    m.id === 'bank_init_0'
                      ? {
                          ...m,
                          text: '你好，请问要办理什么业务呢？\n我们的服务有：充值、办理副卡、解绑亲属卡、查询转账记录、查询购买记录',
                        }
                      : m
                  )
                : DEFAULT_STATE.bankService!.messages,
          }
        : DEFAULT_STATE.bankService,
    wishes: Array.isArray(parsed.wishes) ? parsed.wishes : DEFAULT_STATE.wishes,
    moments: Array.isArray(parsed.moments) ? parsed.moments : DEFAULT_STATE.moments || [],
    momentsCoverImage: (() => {
      const protectedCover = loadProtectedMomentsCover();
      const parsedCover =
        typeof parsed.momentsCoverImage === 'string' && parsed.momentsCoverImage.trim()
          ? parsed.momentsCoverImage.includes('emptybox')
            ? DEFAULT_STATE.momentsCoverImage
            : parsed.momentsCoverImage
          : '';
      if (parsedCover && parsedCover !== DEFAULT_STATE.momentsCoverImage) {
        return parsedCover;
      }
      if (protectedCover && protectedCover !== DEFAULT_STATE.momentsCoverImage) {
        return protectedCover;
      }
      return parsedCover || protectedCover || DEFAULT_STATE.momentsCoverImage;
    })(),
    loadMomentsCoverImage: (() => {
      const protectedAppearance = loadProtectedAppearance();
      const parsedLoadCover =
        typeof parsed.loadMomentsCoverImage === 'string' &&
        parsed.loadMomentsCoverImage.trim() &&
        !parsed.loadMomentsCoverImage.includes('emptybox')
          ? parsed.loadMomentsCoverImage
          : '';
      if (parsedLoadCover && parsedLoadCover !== DEFAULT_STATE.momentsCoverImage) {
        return parsedLoadCover;
      }
      if (protectedAppearance?.loadMomentsCoverImage) {
        return protectedAppearance.loadMomentsCoverImage;
      }
      return DEFAULT_STATE.loadMomentsCoverImage;
    })(),
    musicTracks: (() => {
      const REMOVED_LEGACY_DEMO_IDS = new Set([
        'trk_rain_kt1',
        'trk_midnight_mint',
        'trk_obsidian_earring',
      ]);
      const baseList: MusicTrackItem[] = Array.isArray(parsed.musicTracks)
        ? parsed.musicTracks.filter((t) => !REMOVED_LEGACY_DEMO_IDS.has(t.id))
        : [];
      const sanitizedBase = baseList.map((t) =>
        t.localBlobId && t.audioUrl?.startsWith('blob:') ? { ...t, audioUrl: '' } : t
      );
      const existingIds = new Set(sanitizedBase.map((t) => t.id));
      const protectedCustom = loadProtectedCustomTracksMeta().filter((t) => !existingIds.has(t.id));
      return [...sanitizedBase, ...protectedCustom];
    })(),
    activeTrackId: (() => {
      const REMOVED_LEGACY_DEMO_IDS = new Set([
        'trk_rain_kt1',
        'trk_midnight_mint',
        'trk_obsidian_earring',
      ]);
      const protectedId = loadProtectedActiveTrackId();
      if (protectedId && !REMOVED_LEGACY_DEMO_IDS.has(protectedId)) return protectedId;
      const rawId = typeof parsed.activeTrackId === 'string' ? parsed.activeTrackId : '';
      return REMOVED_LEGACY_DEMO_IDS.has(rawId) ? '' : rawId;
    })(),
    isPlayingMusic: Boolean(parsed.isPlayingMusic),
    musicLoopEnabled: parsed.musicLoopEnabled !== false,
    loadAlbumPhotos: Array.isArray(parsed.loadAlbumPhotos)
      ? parsed.loadAlbumPhotos
      : DEFAULT_STATE.loadAlbumPhotos || [],
    userRemarksByChar:
      parsed.userRemarksByChar && typeof parsed.userRemarksByChar === 'object'
        ? parsed.userRemarksByChar
        : DEFAULT_STATE.userRemarksByChar,
    sentCheckinPhotoKeys: Array.isArray(parsed.sentCheckinPhotoKeys)
      ? parsed.sentCheckinPhotoKeys
      : DEFAULT_STATE.sentCheckinPhotoKeys,
    usedMomentPhotoKeys: Array.isArray(parsed.usedMomentPhotoKeys)
      ? parsed.usedMomentPhotoKeys
      : [],
    currencyConfig: (() => {
      const protectedCurr = loadProtectedCurrencyConfig();
      const raw = parsed.currencyConfig;
      if (raw && typeof raw === 'object' && raw.code && typeof raw.rateFromCny === 'number') {
        return { ...DEFAULT_STATE.currencyConfig!, ...raw };
      }
      return protectedCurr || DEFAULT_STATE.currencyConfig;
    })(),
    contactsState: (() => {
      const protectedContacts = loadProtectedContactsState();
      const def = DEFAULT_STATE.contactsState!;
      const raw = parsed.contactsState;
      if (raw && typeof raw === 'object') {
        const parsedMsgs = Array.isArray(raw.messages)
          ? raw.messages.filter((m) => m.id !== 'sms_init_1')
          : [];
        const parsedLogs = Array.isArray(raw.callLogs) ? raw.callLogs : [];
        const resolvedUserPhone =
          typeof raw.userPhone === 'string' && raw.userPhone.trim()
            ? raw.userPhone.trim()
            : protectedContacts?.userPhone || def.userPhone;
        const resolvedLoadPhone =
          typeof raw.loadPhone === 'string' && raw.loadPhone.trim()
            ? raw.loadPhone.trim()
            : protectedContacts?.loadPhone || def.loadPhone;
        const cleanProtectedMsgs = (protectedContacts?.messages || []).filter(
          (m) => m.id !== 'sms_init_1'
        );
        if (
          protectedContacts &&
          (cleanProtectedMsgs.length > parsedMsgs.length ||
            protectedContacts.callLogs.length > parsedLogs.length)
        ) {
          return {
            ...protectedContacts,
            messages: cleanProtectedMsgs,
            userPhone: resolvedUserPhone,
            loadPhone: resolvedLoadPhone,
          };
        }
        return {
          userPhone: resolvedUserPhone,
          loadPhone: resolvedLoadPhone,
          messages: parsedMsgs,
          callLogs: parsedLogs.length > 0 ? parsedLogs : def.callLogs,
        };
      }
      return protectedContacts || def;
    })(),
    blockedChannels: (() => {
      const protectedBlock = loadProtectedBlockLockout();
      if (parsed.blockedChannels && typeof parsed.blockedChannels === 'object') {
        return {
          ...DEFAULT_STATE.blockedChannels!,
          ...parsed.blockedChannels,
          permanentUnblockLocked:
            typeof parsed.blockedChannels.permanentUnblockLocked === 'boolean'
              ? parsed.blockedChannels.permanentUnblockLocked
              : Boolean(protectedBlock?.blockedChannels.permanentUnblockLocked),
        };
      }
      return protectedBlock?.blockedChannels || DEFAULT_STATE.blockedChannels;
    })(),
    tripleBlockLockout: (() => {
      const protectedBlock = loadProtectedBlockLockout();
      if (parsed.tripleBlockLockout && typeof parsed.tripleBlockLockout === 'object') {
        return {
          ...DEFAULT_STATE.tripleBlockLockout!,
          ...parsed.tripleBlockLockout,
        };
      }
      return protectedBlock?.tripleBlockLockout || DEFAULT_STATE.tripleBlockLockout;
    })(),
    wechatBridge:
      parsed.wechatBridge && typeof parsed.wechatBridge === 'object'
        ? ({ ...DEFAULT_STATE.wechatBridge!, ...parsed.wechatBridge } as WeChatBridgeConfig)
        : DEFAULT_STATE.wechatBridge,
    takeoutLastRefreshAt: (() => {
      const prot = loadProtectedRefreshCycles();
      return typeof parsed.takeoutLastRefreshAt === 'number'
        ? parsed.takeoutLastRefreshAt
        : prot?.takeoutLastRefreshAt ?? DEFAULT_STATE.takeoutLastRefreshAt;
    })(),
    takeoutRefreshCycle: (() => {
      const prot = loadProtectedRefreshCycles();
      return typeof parsed.takeoutRefreshCycle === 'number'
        ? parsed.takeoutRefreshCycle
        : prot?.takeoutRefreshCycle ?? 0;
    })(),
    shopLastRefreshAt: (() => {
      const prot = loadProtectedRefreshCycles();
      return typeof parsed.shopLastRefreshAt === 'number'
        ? parsed.shopLastRefreshAt
        : prot?.shopLastRefreshAt ?? DEFAULT_STATE.shopLastRefreshAt;
    })(),
    shopRefreshCycle: (() => {
      const prot = loadProtectedRefreshCycles();
      return typeof parsed.shopRefreshCycle === 'number'
        ? parsed.shopRefreshCycle
        : prot?.shopRefreshCycle ?? 0;
    })(),
    xforumLastRefreshAt: (() => {
      const prot = loadProtectedXForum();
      return typeof parsed.xforumLastRefreshAt === 'number'
        ? parsed.xforumLastRefreshAt
        : prot?.lastRefreshAt ?? DEFAULT_STATE.xforumLastRefreshAt;
    })(),
    xforumRefreshCycle: (() => {
      const prot = loadProtectedXForum();
      return typeof parsed.xforumRefreshCycle === 'number'
        ? parsed.xforumRefreshCycle
        : prot?.refreshCycle ?? 0;
    })(),
    xforumPosts: (() => {
      const prot = loadProtectedXForum();
      if (Array.isArray(parsed.xforumPosts) && parsed.xforumPosts.length > 0) {
        return parsed.xforumPosts;
      }
      return Array.isArray(prot?.posts) ? prot.posts : [];
    })(),
    xforumMembership: (() => {
      const prot = loadProtectedXForum();
      const m =
        parsed.xforumMembership !== undefined ? parsed.xforumMembership : prot?.membership ?? null;
      if (m && m.expiresAt !== null && Date.now() >= m.expiresAt) {
        return null;
      }
      return m;
    })(),
    xforumProfile: (() => {
      const prot = loadProtectedXForum();
      return pickWinningXForumProfile(
        parsed.xforumProfile,
        prot?.profile,
        DEFAULT_STATE.xforumProfile
      );
    })(),
    xforumFollowedIds: (() => {
      const prot = loadProtectedXForum();
      if (Array.isArray(parsed.xforumFollowedIds)) return parsed.xforumFollowedIds;
      if (Array.isArray(prot?.followedIds)) return prot.followedIds;
      return [];
    })(),
    xforumNotifications: (() => {
      const prot = loadProtectedXForum();
      if (Array.isArray(parsed.xforumNotifications)) return parsed.xforumNotifications;
      if (Array.isArray(prot?.notifications)) return prot.notifications;
      return [];
    })(),
  };
}

function openArchiveDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeIndexedDbCover(coverImage: string): Promise<void> {
  try {
    const db = await openArchiveDb();
    if (!db) return;
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(coverImage, IDB_COVER_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    // ignore backup failures
  }
}

async function writeIndexedDbMyShop(next: MyShopState): Promise<void> {
  try {
    const db = await openArchiveDb();
    if (!db) return;
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(JSON.stringify(next), IDB_MY_SHOP_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    // ignore backup failures
  }
}

export async function loadProtectedMyShopFromIdb(): Promise<MyShopState | null> {
  try {
    const db = await openArchiveDb();
    if (!db) return null;
    const raw = await new Promise<string | null>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_MY_SHOP_KEY);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => resolve(null);
    });
    db.close();
    if (!raw) return null;
    return normalizeMyShopState(JSON.parse(raw) as Partial<MyShopState>);
  } catch {
    return null;
  }
}

async function writeIndexedDbBackup(serialized: string): Promise<void> {
  try {
    const db = await openArchiveDb();
    if (!db) return;
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(serialized, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    // ignore backup failures
  }
}

export async function restoreFromIndexedDbBackup(): Promise<AppState | null> {
  try {
    const db = await openArchiveDb();
    if (!db) return null;
    const raw = await new Promise<string | null>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => resolve(null);
    });
    db.close();
    if (!raw) return null;
    return mergeWithDefaults(JSON.parse(raw) as Partial<AppState>);
  } catch {
    return null;
  }
}

export function hasLocalStorageSave(): boolean {
  try {
    return Boolean(localStorage.getItem(STORAGE_KEY) || localStorage.getItem(PREV_STORAGE_KEY));
  } catch {
    return false;
  }
}

export function loadAppState(): AppState {
  const protectedProxy = loadProtectedProxyConfig();
  const protectedUser = loadProtectedUserPersona();
  const protectedWallet = loadProtectedWallet();
  const protectedMyShop = loadProtectedMyShopState();
  const protectedShopAddresses = loadProtectedShopAddresses();
  const protectedTakeoutOrders = loadProtectedTakeoutOrders();
  const protectedBuyerProfile = loadProtectedBuyerProfile();
  const protectedBuyerExtras = loadProtectedBuyerOrderExtras();
  const protectedBuyerReviews = loadProtectedBuyerReviews();
  const fallbackWalletPatch = protectedWallet
    ? {
        walletBalance: protectedWallet.walletBalance,
        walletName: protectedWallet.walletName,
        walletCardNumber: protectedWallet.walletCardNumber,
        ...(protectedWallet.familyCard ? { familyCard: protectedWallet.familyCard } : {}),
      }
    : {};
  const fallbackShopPatch = {
    ...(protectedMyShop ? { myShopState: protectedMyShop } : {}),
    ...(protectedShopAddresses ? { shopAddresses: protectedShopAddresses } : {}),
    ...(protectedTakeoutOrders ? { takeoutOrders: protectedTakeoutOrders } : {}),
    ...(protectedBuyerProfile ? { buyerProfile: protectedBuyerProfile } : {}),
    ...(protectedBuyerExtras ? { buyerOrderExtras: protectedBuyerExtras } : {}),
    ...(protectedBuyerReviews ? { buyerReviews: protectedBuyerReviews } : {}),
  };
  const protectedCustomTracks = loadProtectedCustomTracksMeta();
  const protectedActiveTrack = loadProtectedActiveTrackId();
  const fallbackMusicTracks = [
    ...(DEFAULT_STATE.musicTracks || []),
    ...protectedCustomTracks.filter(
      (ct) => !(DEFAULT_STATE.musicTracks || []).some((dt) => dt.id === ct.id)
    ),
  ];
  const protectedMomentsCover = loadProtectedMomentsCover();
  const protectedWallpapers = loadProtectedChatWallpapers();
  const protectedExtraCards = loadProtectedExtraCards();
  const protectedLayout = loadProtectedDesktopLayout();
  const protectedAppearance = loadProtectedAppearance();
  const protectedXForum = loadProtectedXForum();
  const protectedCycles = loadProtectedRefreshCycles();
  const protectedInternalMem = loadProtectedInternalMemories();
  const fallbackSettingsPatch = {
    settings: {
      ...DEFAULT_STATE.settings,
      ...(protectedAppearance?.desktopWallpaper
        ? { desktopWallpaper: protectedAppearance.desktopWallpaper }
        : {}),
      ...(protectedAppearance?.userBirthday ? { userBirthday: protectedAppearance.userBirthday } : {}),
      ...(typeof protectedAppearance?.birthdaySetupDone === 'boolean'
        ? { birthdaySetupDone: protectedAppearance.birthdaySetupDone }
        : {}),
      ...(protectedWallpapers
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
        : {}),
      ...(protectedLayout
        ? {
            desktopGridOrder: protectedLayout.desktopGridOrder,
            desktopDockOrder: protectedLayout.desktopDockOrder,
            ...(protectedLayout.desktopPages ? { desktopPages: protectedLayout.desktopPages } : {}),
            ...(protectedLayout.desktopFolders ? { desktopFolders: protectedLayout.desktopFolders } : {}),
            ...(protectedLayout.desktopWidgets ? { desktopWidgets: protectedLayout.desktopWidgets } : {}),
            ...(protectedLayout.desktopPage2TimePos ? { desktopPage2TimePos: protectedLayout.desktopPage2TimePos } : {}),
            ...(protectedLayout.desktopPage2MoodPos ? { desktopPage2MoodPos: protectedLayout.desktopPage2MoodPos } : {}),
            desktopTimePage: protectedLayout.desktopTimePage ?? 0,
            desktopTimeSlot: protectedLayout.desktopTimeSlot ?? 'top',
            desktopMoodPage: protectedLayout.desktopMoodPage ?? 1,
            desktopMoodSlot: protectedLayout.desktopMoodSlot ?? 'top',
            desktopHeaderOrder: protectedLayout.desktopHeaderOrder ?? 'time_first',
            desktopMoodRestoredV1: true,
            desktopPage3PrunedV1: true,
            desktopLayoutUpdatedAt: protectedLayout.updatedAt,
          }
        : { desktopPage3PrunedV1: true }),
    },
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(PREV_STORAGE_KEY);
    if (!raw) {
      const freshState: AppState = {
        ...DEFAULT_STATE,
        ...fallbackSettingsPatch,
        musicTracks: fallbackMusicTracks,
        activeTrackId: protectedActiveTrack || DEFAULT_STATE.activeTrackId,
        ...fallbackWalletPatch,
        ...(protectedExtraCards ? { extraCards: protectedExtraCards.cards } : {}),
        ...fallbackShopPatch,
        ...(protectedMomentsCover ? { momentsCoverImage: protectedMomentsCover } : {}),
        ...(protectedAppearance?.loadMomentsCoverImage
          ? { loadMomentsCoverImage: protectedAppearance.loadMomentsCoverImage }
          : {}),
        ...(protectedAppearance?.characterAvatars
          ? {
              characters: DEFAULT_STATE.characters.map((c) =>
                protectedAppearance.characterAvatars?.[c.id]
                  ? { ...c, avatar: protectedAppearance.characterAvatars[c.id] }
                  : c
              ),
            }
          : {}),
        ...(protectedUser ? { userPersona: protectedUser } : {}),
        ...(protectedXForum
          ? {
              xforumMembership: protectedXForum.membership ?? null,
              xforumPosts: protectedXForum.posts ?? [],
              xforumLastRefreshAt: protectedXForum.lastRefreshAt ?? DEFAULT_STATE.xforumLastRefreshAt,
              xforumRefreshCycle: protectedXForum.refreshCycle ?? 0,
              xforumProfile: pickWinningXForumProfile(
                protectedXForum.profile,
                DEFAULT_STATE.xforumProfile
              ),
              xforumFollowedIds: Array.isArray(protectedXForum.followedIds)
                ? protectedXForum.followedIds
                : [],
              xforumNotifications: Array.isArray(protectedXForum.notifications)
                ? protectedXForum.notifications
                : [],
            }
          : {}),
        ...(protectedCycles
          ? {
              takeoutLastRefreshAt:
                protectedCycles.takeoutLastRefreshAt ?? DEFAULT_STATE.takeoutLastRefreshAt,
              takeoutRefreshCycle: protectedCycles.takeoutRefreshCycle ?? 0,
              shopLastRefreshAt: protectedCycles.shopLastRefreshAt ?? DEFAULT_STATE.shopLastRefreshAt,
              shopRefreshCycle: protectedCycles.shopRefreshCycle ?? 0,
            }
          : {}),
        ...(protectedInternalMem ? { internalMemories: protectedInternalMem } : {}),
        engine: {
          ...DEFAULT_STATE.engine,
          ...(protectedProxy || {}),
          ...(protectedAppearance?.loadActionIcons
            ? { loadActionIcons: protectedAppearance.loadActionIcons }
            : {}),
        },
      };
      saveProtectedWallet(freshState);
      return freshState;
    }
    const mergedState = mergeWithDefaults(JSON.parse(raw) as Partial<AppState>);
    saveProtectedWallet(mergedState);
    return mergedState;
  } catch {
    const fallbackState: AppState = {
      ...DEFAULT_STATE,
      ...fallbackSettingsPatch,
      musicTracks: fallbackMusicTracks,
      activeTrackId: protectedActiveTrack || DEFAULT_STATE.activeTrackId,
      ...fallbackWalletPatch,
      ...(protectedExtraCards ? { extraCards: protectedExtraCards.cards } : {}),
      ...fallbackShopPatch,
      ...(protectedMomentsCover ? { momentsCoverImage: protectedMomentsCover } : {}),
      ...(protectedAppearance?.loadMomentsCoverImage
        ? { loadMomentsCoverImage: protectedAppearance.loadMomentsCoverImage }
        : {}),
      ...(protectedUser ? { userPersona: protectedUser } : {}),
      engine: {
        ...DEFAULT_STATE.engine,
        ...(protectedProxy || {}),
        ...(protectedAppearance?.loadActionIcons
          ? { loadActionIcons: protectedAppearance.loadActionIcons }
          : {}),
      },
    };
    saveProtectedWallet(fallbackState);
    return fallbackState;
  }
}

export function saveAppState(state: AppState): void {
  // Always persist critical isolated keys first so quota errors on the monolithic state never drop them
  saveProtectedAppearance(state);
  saveProtectedXForum(state);
  saveProtectedRefreshCycles(state);
  if (state.engine) {
    saveProtectedProxyConfig(state.engine);
  }
  if (state.userPersona) {
    saveProtectedUserPersona(state.userPersona);
  }
  if (state.momentsCoverImage) {
    saveProtectedMomentsCover(state.momentsCoverImage);
  }
  if (state.settings) {
    saveProtectedChatWallpapers(state.settings);
  }
  if (Array.isArray(state.extraCards)) {
    saveProtectedExtraCards(state.extraCards);
  }
  saveProtectedWallet(state);
  if (state.settings?.desktopGridOrder && state.settings?.desktopDockOrder) {
    const existingLayout = loadProtectedDesktopLayout();
    const stateLayoutTs = state.settings.desktopLayoutUpdatedAt || 0;
    const existingTs = existingLayout?.updatedAt || 0;
    if (stateLayoutTs > 0 && stateLayoutTs > existingTs) {
      saveProtectedDesktopLayout(
        state.settings.desktopGridOrder,
        state.settings.desktopDockOrder,
        stateLayoutTs,
        true,
        {
          desktopPages: state.settings.desktopPages,
          desktopFolders: state.settings.desktopFolders,
          desktopWidgets: state.settings.desktopWidgets,
          desktopPage2TimePos: state.settings.desktopPage2TimePos,
          desktopPage2MoodPos: state.settings.desktopPage2MoodPos,
          desktopTimePage: state.settings.desktopTimePage,
          desktopTimeSlot: state.settings.desktopTimeSlot,
          desktopMoodPage: state.settings.desktopMoodPage,
          desktopMoodSlot: state.settings.desktopMoodSlot,
          desktopHeaderOrder: state.settings.desktopHeaderOrder,
          desktopMoodRestoredV1: state.settings.desktopMoodRestoredV1,
          desktopPage3PrunedV1: state.settings.desktopPage3PrunedV1,
        }
      );
    }
  }
  saveProtectedShopBundle(state);
  saveProtectedCustomTracksMeta(state.musicTracks || []);
  saveProtectedActiveTrackId(state.activeTrackId || '');
  if (state.contactsState) {
    saveProtectedContactsState(state.contactsState);
  }
  if (state.blockedChannels && state.tripleBlockLockout) {
    saveProtectedBlockLockout(state.blockedChannels, state.tripleBlockLockout);
  }
  if (state.currencyConfig) {
    saveProtectedCurrencyConfig(state.currencyConfig);
  }
  if (state.internalMemories) {
    saveProtectedInternalMemories(state.internalMemories);
  }

  let serialized = '';
  try {
    const sanitizedMusicTracks = (state.musicTracks || []).map((t) =>
      t.localBlobId ? { ...t, audioUrl: '' } : t
    );
    const stampedState: AppState = {
      ...state,
      musicTracks: sanitizedMusicTracks,
      stateSavedAt: Date.now(),
    };
    serialized = JSON.stringify(stampedState);
  } catch (err) {
    console.error('序列化本地数据失败:', err);
    return;
  }

  try {
    localStorage.setItem(STORAGE_KEY, serialized);
  } catch (err) {
    console.error('保存 localStorage 失败（已转存 IndexedDB）:', err);
  }

  if (serialized) {
    void writeIndexedDbBackup(serialized);
  }
}

export function clearAppState(): AppState {
  const protectedProxy = loadProtectedProxyConfig();
  const protectedUser = loadProtectedUserPersona();
  const protectedWallet = loadProtectedWallet();
  const protectedMyShop = loadProtectedMyShopState();
  const protectedBuyerProfile = loadProtectedBuyerProfile();
  const protectedBuyerExtras = loadProtectedBuyerOrderExtras();
  const protectedBuyerReviews = loadProtectedBuyerReviews();
  const protectedLayout = loadProtectedDesktopLayout();
  const protectedAppearance = loadProtectedAppearance();
  const protectedMomentsCover = loadProtectedMomentsCover();
  clearProtectedMusicKeys();
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(PREV_STORAGE_KEY);
  } catch {
    // ignore
  }
  return {
    ...DEFAULT_STATE,
    settings: {
      ...DEFAULT_STATE.settings,
      ...(protectedLayout
        ? {
            desktopGridOrder: protectedLayout.desktopGridOrder,
            desktopDockOrder: protectedLayout.desktopDockOrder,
            ...(protectedLayout.desktopPages ? { desktopPages: protectedLayout.desktopPages } : {}),
            ...(protectedLayout.desktopFolders ? { desktopFolders: protectedLayout.desktopFolders } : {}),
            ...(protectedLayout.desktopWidgets ? { desktopWidgets: protectedLayout.desktopWidgets } : {}),
            ...(protectedLayout.desktopPage2TimePos ? { desktopPage2TimePos: protectedLayout.desktopPage2TimePos } : {}),
            ...(protectedLayout.desktopPage2MoodPos ? { desktopPage2MoodPos: protectedLayout.desktopPage2MoodPos } : {}),
            desktopTimePage: protectedLayout.desktopTimePage ?? 0,
            desktopTimeSlot: protectedLayout.desktopTimeSlot ?? 'top',
            desktopMoodPage: protectedLayout.desktopMoodPage ?? 1,
            desktopMoodSlot: protectedLayout.desktopMoodSlot ?? 'top',
            desktopHeaderOrder: protectedLayout.desktopHeaderOrder ?? 'time_first',
            desktopMoodRestoredV1: true,
            desktopPage3PrunedV1: true,
            desktopLayoutUpdatedAt: protectedLayout.updatedAt,
          }
        : { desktopPage3PrunedV1: true }),
      ...(protectedAppearance?.desktopWallpaper
        ? { desktopWallpaper: protectedAppearance.desktopWallpaper }
        : {}),
      ...(protectedAppearance?.userBirthday ? { userBirthday: protectedAppearance.userBirthday } : {}),
      ...(typeof protectedAppearance?.birthdaySetupDone === 'boolean'
        ? { birthdaySetupDone: protectedAppearance.birthdaySetupDone }
        : {}),
    },
    ...(protectedWallet
      ? {
          walletBalance: protectedWallet.walletBalance,
          walletName: protectedWallet.walletName,
          walletCardNumber: protectedWallet.walletCardNumber,
          ...(protectedWallet.familyCard ? { familyCard: protectedWallet.familyCard } : {}),
        }
      : {}),
    ...(protectedMyShop ? { myShopState: protectedMyShop } : {}),
    ...(protectedBuyerProfile ? { buyerProfile: protectedBuyerProfile } : {}),
    ...(protectedBuyerExtras ? { buyerOrderExtras: protectedBuyerExtras } : {}),
    ...(protectedBuyerReviews ? { buyerReviews: protectedBuyerReviews } : {}),
    ...(protectedUser ? { userPersona: protectedUser } : {}),
    ...(protectedMomentsCover ? { momentsCoverImage: protectedMomentsCover } : {}),
    ...(protectedAppearance?.loadMomentsCoverImage
      ? { loadMomentsCoverImage: protectedAppearance.loadMomentsCoverImage }
      : {}),
    ...(protectedAppearance?.characterAvatars
      ? {
          characters: DEFAULT_STATE.characters.map((c) =>
            protectedAppearance.characterAvatars?.[c.id]
              ? { ...c, avatar: protectedAppearance.characterAvatars[c.id] }
              : c
          ),
        }
      : {}),
    engine: {
      ...DEFAULT_STATE.engine,
      ...(protectedProxy || {}),
      ...(protectedAppearance?.loadActionIcons
        ? { loadActionIcons: protectedAppearance.loadActionIcons }
        : {}),
    },
  };
}
