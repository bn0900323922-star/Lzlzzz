export type PhoneAppId =
  | 'chat'
  | 'schedule'
  | 'shop'
  | 'wallet'
  | 'browser'
  | 'forum'
  | 'location'
  | 'game'
  | 'character'
  | 'worldbook'
  | 'memory'
  | 'engine'
  | 'diary'
  | 'locks'
  | 'wish'
  | 'inspiration'
  | 'music'
  | 'moments'
  | 'contacts'
  | 'takeout'
  | 'xforum'
  | 'add_contact';

export interface CharacterCard {
  id: string;
  name: string;
  nickname: string;
  remark?: string;
  avatar: string;
  relationship: string;
  statusText: string;
  lockQuote: string;
  persona: string;
  speechStyle: string;
  exampleDialogue: string;
  tabooRules: string;
  firstMessage: string;
}

export interface UserPersona {
  name: string;
  wechatId?: string;
  avatar: string;
  description: string;
  updatedAt?: number;
}

export type WorldbookMode = 'always' | 'keyword';
export type WorldbookPosition = 'before_persona' | 'after_persona' | 'before_history';

export interface WorldbookEntry {
  id: string;
  characterId: string; // 'global' or specific character id
  title: string;
  keywords: string; // comma-separated
  content: string;
  mode: WorldbookMode;
  position: WorldbookPosition;
  priority: number;
  enabled: boolean;
}

export interface MemoryItem {
  id: string;
  characterId: string;
  title: string;
  content: string;
  pinned: boolean;
  enabled: boolean;
  createdAt: number;
  source: 'manual' | 'ai';
}

export interface MessageQuote {
  id: string;
  senderName: string;
  text: string;
}

export type ChatCardKind =
  | 'transfer'
  | 'red_packet'
  | 'report'
  | 'timed_letter'
  | 'location'
  | 'shop_gift'
  | 'takeout_gift'
  | 'pay_request'
  | 'sticker'
  | 'voice'
  | 'call_summary'
  | 'weather_share'
  | 'remark_screenshot'
  | 'user_photo';

export type ReportCategory = '饮食报备' | '刷视频记录' | '行程位置' | '截图自证' | '照片报备';

export interface ChatCardPayload {
  kind: ChatCardKind;
  // transfer & red_packet
  amount?: number;
  note?: string;
  status?: 'pending' | 'accepted' | 'rejected' | 'returned';
  ticketNo?: string;
  usedUserPhone?: boolean;
  usedFamilyCard?: boolean;
  // report
  reportCategory?: ReportCategory;
  reportDetail?: string;
  reportImage?: string;
  photoCaption?: string;
  isCharPhoto?: boolean;
  mediaType?: 'image' | 'video';
  videoUrl?: string;
  videoDurationSec?: number;
  // timed_letter
  letterTitle?: string;
  letterBody?: string;
  unlockAt?: number;
  opened?: boolean;
  letterReflection?: string;
  reflectedAt?: number;
  // weather_share
  weatherCity?: string;
  weatherCondition?: string;
  weatherTempC?: number;
  weatherTip?: string;
  weatherHumidity?: string;
  // location
  locationName?: string;
  locationNote?: string;
  locationLat?: number;
  locationLon?: number;
  // shop_gift & pay_request & takeout_gift
  orderId?: string;
  productId?: string;
  productName?: string;
  productPrice?: number;
  productCategory?: string;
  addressTitle?: string;
  payForMode?: 'gift' | 'proxy_pay' | 'from_char';
  fromChar?: boolean;
  takeoutOrderId?: string;
  takeoutShopName?: string;
  takeoutFoodTitle?: string;
  takeoutFoodPhoto?: string;
  takeoutPrice?: number;
  // check_phone invite
  phoneOfferReason?: string;
  // sticker (WeChat emoji & portable custom stickers)
  stickerId?: string;
  stickerLabel?: string;
  stickerDescription?: string;
  stickerImage?: string;
  stickerBuiltinKey?: string;
  // voice message card
  voiceKind?: 'speech' | 'singing' | 'recording';
  voiceJaText?: string;
  voiceZhText?: string;
  voiceDurationSec?: number;
  voiceTitle?: string;
  audioDataUrl?: string;
  // call_summary
  callMode?: 'audio' | 'video';
  callDurationSec?: number;
  callEndedReason?: string;
  callStatus?: 'connected' | 'missed';
  // remark_screenshot (Load sends screenshot of his WeChat remark for user)
  screenshotRemark?: string;
  screenshotUserName?: string;
  screenshotUserAvatar?: string;
  screenshotOwnerName?: string;
  screenshotCapturedAt?: number;
}

export interface BankServiceCardPayload {
  kind:
    | 'bank_receipt'
    | 'bank_bill'
    | 'bank_transfer_list'
    | 'bank_purchase_list'
    | 'bank_unbind_confirm';
  // bank_receipt
  amount?: number;
  targetLabel?: string;
  invoiceNo?: string;
  orderNo?: string;
  paidAt?: number;
  dailyRemainingCount?: number;
  // bank_bill
  totalIncome?: number;
  totalExpense?: number;
  currentBalance?: number;
  recentItems?: Array<{
    title: string;
    subtitle: string;
    amount: number;
    type: 'income' | 'expense';
    timestamp: number;
  }>;
  // bank_transfer_list (transfers to Load)
  transferItems?: Array<{
    id: string;
    title: string;
    subtitle: string;
    amount: number;
    type: 'income' | 'expense';
    timestamp: number;
  }>;
  // bank_purchase_list (user mall purchases & gifts bought for Load)
  purchaseItems?: Array<{
    id: string;
    title: string;
    subtitle: string;
    categoryLabel: string;
    amount: number;
    timestamp: number;
  }>;
  // bank_unbind_confirm
  cooldownHours?: number;
  confirmResolved?: boolean;
  hasLargeExpenseOver30k?: boolean;
  largeExpenseAmount?: number;
}

export interface BankServiceMessage {
  id: string;
  sender: 'user' | 'service';
  text: string;
  timestamp: number;
  card?: BankServiceCardPayload;
}

export interface BankServiceState {
  dailyRechargeDate: string;
  dailyRechargeCount: number;
  messages: BankServiceMessage[];
  chatHiddenInList?: boolean;
}

export interface CustomStickerItem {
  id: string;
  label: string;
  description?: string;
  imageData?: string;
  builtinKey?: string;
  createdAt: number;
}

export interface ChatMessage {
  id: string;
  characterId: string;
  sender: 'user' | 'character' | 'system_event';
  text: string;
  jaText?: string;
  actionText?: string;
  imageUrl?: string;
  timestamp: number;
  emotion?: LoadEmotion;
  action?: LoadAction;
  quoteTo?: MessageQuote;
  card?: ChatCardPayload;
}

export interface DiaryEntry {
  id: string;
  characterId: string;
  author: 'character' | 'user';
  title: string;
  content: string;
  createdAt: number;
}

export type WalletTxType = 'income' | 'expense';

export interface WalletTransaction {
  id: string;
  title: string;
  subtitle: string;
  amount: number;
  type: WalletTxType;
  category: 'transfer' | 'shop' | 'gift' | 'init' | 'red_packet' | 'family_card' | 'recharge';
  timestamp: number;
}

export interface ShopAddress {
  id: string;
  recipient: string;
  phone: string;
  districtName: string;
  streetDetail: string;
  mapSeed: number;
  isManualOverride?: boolean;
  isDefault?: boolean;
}

export interface ShopOrder {
  id: string;
  productId: string;
  productName: string;
  category: string;
  price: number;
  quantity: number;
  mode: 'self' | 'gift_for_char' | 'char_pay' | 'char_gift_to_user';
  recipientCharId?: string;
  recipientCharName?: string;
  status: 'paid' | 'waiting_char_pay' | 'paid_by_char';
  address: ShopAddress;
  createdAt: number;
  deliverAt?: number;
  arrivedAt?: number;
  pickedUpAt?: number;
  confirmedAt?: number;
  signatureDataUrl?: string;
  shopName?: string;
  deliveredNotified?: boolean;
  pickupCode?: string;
  receiptNo?: string;
}

export interface BrowserHistoryItem {
  id: string;
  title: string;
  domain: string;
  category: string;
  visitedAt: number;
  durationLabel: string;
  summary: string;
  content: string;
}

export interface BrowserActivePageSnapshot {
  title: string;
  domain: string;
  category: string;
  summary: string;
  content: string;
}

export interface ForumReply {
  id: string;
  author: string;
  avatarStyle: 'classic' | 'cool' | 'pastel' | 'ink';
  avatarSeed: number;
  content: string;
  createdAt: number;
  replyTo?: string;
}

export interface ForumPost {
  id: string;
  board: '校园日常' | '深夜树洞' | '奇怪见闻' | '二手闲置';
  author: string;
  avatarSeed: number;
  title: string;
  content: string;
  likes: number;
  likedByMe?: boolean;
  createdAt: number;
  replies: ForumReply[];
}

export interface ForumProfile {
  nickname: string;
  avatarStyle: 'classic' | 'cool' | 'pastel' | 'ink';
  mood: 'casual' | 'warm';
  initialized: boolean;
}

export type ThinkingPreset = 'LOW' | 'MEDIUM' | 'HIGH';
export type RpStyle = 'wechat_casual' | 'hybrid_action' | 'literary_rp';
export type ApiMode = 'builtin' | 'custom';
export type ApiProtocol = 'auto' | 'openai' | 'anthropic' | 'gemini' | 'custom';
export type VoicePreset =
  | 'extracted_ja_male'
  | 'miyamura_izumi'
  | 'yandere_whisper'
  | 'soft_youth'
  | 'husky_low'
  | 'lazy_teasing'
  | 'fragile_clingy'
  | 'cold_commanding';
export type GeminiVoiceName =
  | 'Puck'
  | 'Fenrir'
  | 'Charon'
  | 'Zephyr'
  | 'Kore'
  | 'Orus'
  | 'Aoede'
  | 'Leda';
export type VoiceBreathLevel = 'off' | 'soft' | 'medium' | 'whisper';
export type VoiceProvider = 'keyless' | 'gemini';

export interface LoadActionIcons {
  wechat: string;
  call: string;
  companion: string;
}

export interface EngineConfig {
  thinkingLevel: ThinkingPreset;
  historyLimit: number;
  worldbookScanDepth: number;
  maxWorldbookEntries: number;
  splitBubbles: boolean;
  rpStyle: RpStyle;
  allowWechatActions?: boolean;
  allowCompanionCallActions?: boolean;
  loadActionIcons?: LoadActionIcons;
  customSystemTail: string;
  voiceProvider?: VoiceProvider;
  voicePreset?: VoicePreset;
  voiceName?: GeminiVoiceName;
  voiceBreathLevel?: VoiceBreathLevel;
  apiMode?: ApiMode;
  apiProtocol?: ApiProtocol;
  customApiUrl?: string;
  customApiKey?: string;
  customModel?: string;
  customApiParams?: string;
  customModelsCache?: string[];
}

export type BubbleTheme = 'soft_lime' | 'wechat' | 'slate' | 'mist';
export type DesktopTheme = 'dark_editorial' | 'light_cream';
export type CompanionMode = 'chat' | 'study' | 'work' | 'sleep';
export type CompanionOutfit = 'casual' | 'uniform' | 'outing';
export type CompanionDecor =
  | 'pure_black'
  | 'wc_park_road'
  | 'wc_bedroom'
  | 'wc_sunset_street'
  | 'wc_cafe_window'
  | 'wc_night_study';
export type LoadEmotion =
  | 'neutral'
  | 'smile'
  | 'closed_smile'
  | 'closed_blush_smile'
  | 'shy'
  | 'blush'
  | 'deep_blush'
  | 'smirk'
  | 'angry'
  | 'frown'
  | 'cold'
  | 'surprised'
  | 'sad';

export type LoadAction =
  | 'none'
  | 'stretch'
  | 'pat_head'
  | 'lean_in'
  | 'head_tilt'
  | 'adjust_collar'
  | 'relax_sigh'
  | 'read_notes'
  | 'window_gaze';

export interface PhoneSettings {
  lockWallpaper: string;
  desktopWallpaper: string;
  chatWallpaper?: string;
  unifiedChatWallpaper?: string;
  contactWallpapers?: Record<string, string>;
  bankServiceWallpaper?: string;
  autoPlayVoice?: boolean;
  cameraMonitorEnabled?: boolean;
  lockQuote: string;
  desktopFooterText: string;
  showLockPreview: boolean;
  bubbleTheme: BubbleTheme;
  screenWatchEnabled?: boolean;
  cameraMonitorDefaultedV2?: boolean;
  companionVoiceDefaultedV2?: boolean;
  companionVoiceDefaultedV3?: boolean;
  companionDecorDefaultedPureBlack?: boolean;
  desktopTheme: DesktopTheme;
  desktopThemeCustomized?: boolean;
  gridColumns: 2 | 3;
  desktopMode: 'workbench' | 'pure';
  desktopGridOrder?: PhoneAppId[];
  desktopDockOrder?: PhoneAppId[];
  desktopPages?: DesktopPageData[];
  desktopFolders?: DesktopFolderItem[];
  desktopWidgets?: DesktopWidgetItem[];
  desktopPage2TimePos?: { x: number; y: number };
  desktopPage2MoodPos?: { x: number; y: number };
  desktopTimePage?: number;
  desktopTimeSlot?: 'top' | 'bottom';
  desktopMoodPage?: number;
  desktopMoodSlot?: 'top' | 'bottom';
  desktopHeaderOrder?: 'time_first' | 'mood_first';
  desktopMoodRestoredV1?: boolean;
  desktopPage3PrunedV1?: boolean;
  desktopLayoutUpdatedAt?: number;
  customAppIcons?: Partial<Record<PhoneAppId, string>>;
  disableLoadNotifications?: boolean;
  callVoiceEnabled?: boolean;
  surveillanceConsentAsked?: boolean;
  userBirthday?: string;
  birthdaySetupDone?: boolean;
}

export type DesktopWidgetAspect = '1:1' | '4:3' | '3:4' | '16:9' | '9:16' | 'free';
export type DesktopWidgetSize = '1x1' | '2x1' | '2x2' | '4x1' | '4x2';
export type DesktopWidgetMediaKind = 'image' | 'gif' | 'video';

export interface DesktopWidgetCrop {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  w: number; // normalized 0..1
  h: number; // normalized 0..1
}

export interface DesktopWidgetItem {
  id: string;
  mediaKind: DesktopWidgetMediaKind;
  mediaUrl: string;
  localBlobId?: string;
  aspect: DesktopWidgetAspect;
  size: DesktopWidgetSize;
  colSpan: 1 | 2 | 4;
  rowSpan: 1 | 2;
  crop: DesktopWidgetCrop;
  title?: string;
  createdAt: number;
}

export interface DesktopFolderItem {
  id: string;
  name: string;
  appIds: PhoneAppId[];
  createdAt: number;
}

export type DesktopGridItem =
  | { kind: 'app'; appId: PhoneAppId }
  | { kind: 'folder'; folderId: string }
  | { kind: 'widget'; widgetId: string };

export interface DesktopPageData {
  id: string;
  items: DesktopGridItem[];
}

export interface WishItem {
  id: string;
  text: string;
  createdAt: number;
  loadNote?: string;
}

export interface MomentsComment {
  id: string;
  authorType: 'user' | 'character';
  authorName: string;
  text: string;
  replyToName?: string;
  createdAt: number;
}

export interface MomentsPost {
  id: string;
  characterId: string;
  authorType: 'character' | 'user';
  authorName: string;
  authorAvatar: string;
  text: string;
  imageUrl?: string;
  imageDescription?: string;
  topicKind: 'daily' | 'about_user';
  location?: string;
  likedByUser: boolean;
  likedByChar: boolean;
  comments: MomentsComment[];
  createdAt: number;
  photoKey?: string;
}

export interface MusicTrackItem {
  id: string;
  title: string;
  artist: string;
  durationLabel: string;
  accentFrom: string;
  accentTo: string;
  audioUrl?: string;
  localBlobId?: string;
  isCustom?: boolean;
}

export interface AppLockInfo {
  lockedAt: number;
  unlockAt: number;
  durationMin: number;
  reason: string;
  question?: string;
  characterId: string;
  lockedByName: string;
  maxHints: 1 | 2;
  hintsUsed: number;
  hardCoax?: boolean;
}

export interface FamilyCardInfo {
  bound: boolean;
  characterId: string;
  cardNumber: string;
  monthlyLimit: number;
  monthlySpent: number;
  boundAt?: number;
  unboundAt?: number;
  unboundViaService?: boolean;
}

export interface ExtraCardItem {
  id: string;
  name: string;
  cardNumber: string;
  createdAt: number;
  amount?: number;
  holderName?: string;
  cardColor?: string;
  phone?: string;
  signatureDataUrl?: string;
}

export interface NearbyPlaceItem {
  id: string;
  placeId?: string;
  name: string;
  category: 'restaurant' | 'convenience' | 'cafe' | 'park';
  lat: number;
  lon: number;
  distanceM: number;
  street?: string;
  formattedAddress?: string;
  googleMapsUri?: string;
}

export interface UserLocationSnapshot {
  lat: number;
  lon: number;
  city: string;
  district: string;
  street: string;
  addressLabel: string;
  source: 'gps' | 'manual' | 'fallback';
  nearbyPlaces: NearbyPlaceItem[];
  updatedAt: number;
}

export interface WeatherSnapshot {
  tempC: number;
  conditionText: string;
  isRainy: boolean;
  isCold: boolean;
  isDay: boolean;
  source: 'gps' | 'fallback';
  fetchedAt: number;
}

export interface ScheduleItem {
  id: string;
  characterId: string;
  dateStr: string;
  startTime: string;
  durationMin: number;
  title: string;
  location?: string;
  monologue?: string;
  importance?: 'normal' | 'important';
  iconKind?: 'sleep' | 'work' | 'meal' | 'leisure' | 'study';
  source?: 'ai' | 'manual';
}

export interface FixedRoutineItem {
  id: string;
  characterId: string;
  title: string;
  startTime: string;
  endTime: string;
  kind: 'sleep' | 'activity';
}

export interface UserScheduleItem {
  id: string;
  dateStr: string;
  startTime: string;
  endTime: string;
  location: string;
  title: string;
  createdAt: number;
}

export interface HeartVoiceState {
  text: string;
  updatedAt: number;
  characterId: string;
}

export type ShopNavTab = 'mall' | 'orders' | 'my_shop' | 'messages' | 'mine' | 'cart';

export interface BuyerProfile {
  nickname: string;
  avatar: string;
  bio: string;
}

export interface BuyerOrderExtra {
  stage: 'to_ship' | 'shipped' | 'to_pickup' | 'received';
  paid: boolean;
  paymentMethod: '刷卡支付' | '货到付款' | '亲属卡';
  shippedAt?: number;
  receivedAt?: number;
  receiptNo?: string;
}

export interface BuyerReview {
  id: string;
  orderId: string;
  productName: string;
  stars: number;
  ratingLabel: '好评' | '中评' | '差评';
  comment: string;
  createdAt: number;
  sellerAlias: string;
  sellerReply: string;
}

export interface SellerProduct {
  id: string;
  title: string;
  price: number;
  stock: number;
  specs: string;
  description: string;
  imageData: string;
  linkedCatalogId?: string;
  linkedShopName?: string;
  linkedCatalogPrice?: number;
  buyerCount: number;
  favoriteCount: number;
  viewCount: number;
  createdAt: number;
}

export interface SellerOrder {
  id: string;
  productId: string;
  productTitle: string;
  price: number;
  qty: number;
  total: number;
  buyerName: string;
  paymentMethod: 'card' | 'cod';
  paid: boolean;
  status: 'to_ship' | 'shipped' | 'received';
  recipientName: string;
  recipientPhone: string;
  createdAt: number;
  shippedAt?: number;
  deliverAt?: number;
  receivedAt?: number;
  receiptSent?: boolean;
  receiptNo?: string;
}

export interface ChatReceiptCard {
  receiptNo: string;
  shopName: string;
  productTitle: string;
  spec?: string;
  qty: number;
  total: number;
  paymentMethod: 'card' | 'cod';
  recipientName: string;
  recipientPhone: string;
  address?: string;
  expectedDeliveryDate?: string;
  issuedAt: number;
}

export interface NegotiatedOrderSheet {
  id: string;
  inquiryId: string;
  productTitle: string;
  spec: string;
  negotiatedPrice: number;
  recipientName: string;
  address: string;
  expectedDeliveryDate: string;
  paymentMethod: 'card' | 'cod';
  status: 'pending_buyer' | 'submitted_paid' | 'submitted_cod';
  receiptNo?: string;
  createdAt: number;
}

export interface TakeoutDeliveryOrder {
  id: string;
  receiptNo?: string;
  foodTitle: string;
  foodPhoto?: string;
  shopName: string;
  foodNote?: string;
  riderNote?: string;
  spiceLevel?: string;
  dishCustomizations?: string[];
  discountAmount?: number;
  addons?: Array<{
    id: string;
    title: string;
    price: number;
    qty: number;
    photo?: string;
  }>;
  itemsSummary?: Array<{
    id?: string;
    title: string;
    qty: number;
    price: number;
    photo: string;
    spiceLevel?: string;
    dishCustomizations?: string[];
    foodNote?: string;
  }>;
  price: number;
  deliveryFee?: number;
  recipientName: string;
  addressLabel: string;
  userLat: number;
  userLon: number;
  originLat: number;
  originLon: number;
  stage: 'assigning_rider' | 'delivering' | 'arrived_pause' | 'completed';
  assignDurationMs: number;
  deliveryDurationMs?: number;
  pauseDurationMs: number;
  createdAt: number;
  assignedAt?: number;
  arrivedPauseAt?: number;
  completedAt?: number;
  signedAt?: number;
  arrivalPopupShown?: boolean;
  routeIndex?: number;
  riderName?: string;
  riderPhone?: string;
  riderRating?: string;
  routeTurnSteps?: string[];
  riderMessages?: Array<{
    id: string;
    sender: 'rider' | 'user' | 'system';
    text: string;
    at: number;
  }>;
  review?: {
    stars: number;
    ratingLabel: '好评' | '中评' | '差评';
    comment: string;
    createdAt: number;
    sellerAlias: string;
    sellerReply: string;
  };
}

export interface SellerInquiry {
  id: string;
  productId: string;
  productTitle: string;
  buyerAlias: string;
  messages: Array<{
    sender: 'buyer' | 'seller';
    text: string;
    at: number;
    receipt?: ChatReceiptCard;
    orderSheet?: NegotiatedOrderSheet;
  }>;
  unread: boolean;
  createdAt: number;
}

export interface SellerReview {
  id: string;
  productId: string;
  productTitle: string;
  buyerAlias: string;
  stars: number;
  comment: string;
  createdAt: number;
  sellerReply?: string;
  repliedAt?: number;
}

export interface MyShopState {
  shopName: string;
  shopAvatar: string;
  products: SellerProduct[];
  orders: SellerOrder[];
  inquiries: SellerInquiry[];
  reviews: SellerReview[];
  takeoutOrders?: TakeoutDeliveryOrder[];
}

export interface CurrencyConfig {
  code: string;
  symbol: string;
  countryName: string;
  rateFromCny: number;
  updatedAt?: number;
}

export interface ContactsMessage {
  id: string;
  sender: 'user' | 'load' | 'system';
  text: string;
  timestamp: number;
}

export interface CallLogEntry {
  id: string;
  direction: 'incoming' | 'outgoing' | 'missed';
  mode: 'audio' | 'video';
  durationSec: number;
  timestamp: number;
  note?: string;
}

export interface ContactsAuxMessage {
  id: string;
  sender: 'user' | 'other';
  text: string;
  timestamp: number;
  kind?: 'text' | 'station_receipt';
  orderId?: string;
}

export interface ContactsState {
  userPhone: string;
  loadPhone: string;
  messages: ContactsMessage[];
  callLogs: CallLogEntry[];
  bankMessages?: ContactsAuxMessage[];
  stationMessages?: ContactsAuxMessage[];
  notifiedShopOrderIds?: string[];
}

export interface BlockedChannelsState {
  wechat: boolean;
  contacts: boolean;
  phone: boolean;
  permanentUnblockLocked: boolean;
}

export interface TripleBlockLockoutState {
  active: boolean;
  phase: 'angry_dialogue' | 'grace_90s' | 'password_lock';
  graceStartedAt?: number;
  graceDeadlineAt?: number;
  wrongAttempts: number;
  completedOnce: boolean;
}

export interface WeChatBridgeConfig {
  enabled: boolean;
  webhookUrl: string;
  inboundSecret: string;
  contactRemark: string;
  autoForward?: boolean;
  lastSyncedAt?: number;
}

export interface XForumMembership {
  active: boolean;
  plan?: 'weekly' | 'monthly' | 'permanent';
  purchasedAt?: number;
  expiresAt: number | null;
}

export interface XForumUserProfile {
  nickname: string;
  handle: string;
  avatar: string;
  bio: string;
  coverImage?: string;
  updatedAt?: number;
}

export interface XForumCreator {
  id: string;
  name: string;
  handle: string;
  avatar: string;
  role: string;
  bio: string;
  isVerified: boolean;
  followersCount: number;
}

export interface XForumComment {
  id: string;
  authorName: string;
  authorHandle: string;
  authorAvatar: string;
  isVerified?: boolean;
  text: string;
  createdAt: number;
  likes: number;
}

export interface XForumPost {
  id: string;
  creatorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatar: string;
  authorRole: string;
  authorBio: string;
  authorVerified: boolean;
  content: string;
  topicTag?: string;
  images?: string[];
  createdAt: number;
  views: number;
  likes: number;
  shares: number;
  likedByMe?: boolean;
  sharedByMe?: boolean;
  comments: XForumComment[];
}

export interface XForumNotification {
  id: string;
  postId: string;
  postSnippet: string;
  kind: 'like' | 'share' | 'comment';
  actorId: string;
  actorName: string;
  actorAvatar: string;
  actorVerified?: boolean;
  commentText?: string;
  createdAt: number;
  read: boolean;
}

export interface InternalMemoryState {
  rollingSummary: string;
  lastConsolidatedCount: number;
  updatedAt: number;
}

export interface GroupChatMessage {
  id: string;
  senderType: 'user' | 'character' | 'system';
  characterId?: string;
  senderName: string;
  senderAvatar?: string;
  text: string;
  timestamp: number;
}

export interface CompanionArchiveNotice {
  id: string;
  kind: 'removed' | 'restored';
  charIds: string[];
  title: string;
  message: string;
  at: number;
}

export interface AppState {
  stateSavedAt?: number;
  activeCharacterId: string;
  hasRolledInitialOpening?: boolean;
  lastView?: 'home' | PhoneAppId;
  lockedApps?: Partial<Record<PhoneAppId, AppLockInfo>>;
  loadMsgSeenAt?: number;
  lockEscalation?: {
    stage: 0 | 1 | 2 | 3;
    startedAt: number;
    lastWarnAt: number;
    targetCharMsgId?: string;
  };
  familyCard?: FamilyCardInfo;
  bankService?: BankServiceState;
  sentCheckinPhotoKeys?: string[];
  weatherCache?: WeatherSnapshot;
  gpsLocation?: UserLocationSnapshot;
  loadPhoneUnlocked?: boolean;
  loadPhoneOfferedAt?: number;
  schedules?: ScheduleItem[];
  userSchedules?: UserScheduleItem[];
  fixedRoutines?: FixedRoutineItem[];
  currentHeartVoice?: HeartVoiceState;
  usedMomentPhotoKeys?: string[];
  walletBalance: number;
  walletName: string;
  walletCardNumber: string;
  walletCardMasked: boolean;
  extraCards?: ExtraCardItem[];
  walletTransactions: WalletTransaction[];
  shopCart: Array<{ productId: string; quantity: number }>;
  shopOrders: ShopOrder[];
  shopAddresses: ShopAddress[];
  myShopState?: MyShopState;
  takeoutOrders?: TakeoutDeliveryOrder[];
  buyerProfile?: BuyerProfile;
  buyerOrderExtras?: Record<string, BuyerOrderExtra>;
  buyerReviews?: BuyerReview[];
  shopLastTab?: ShopNavTab;
  browserHistory: BrowserHistoryItem[];
  forumProfile: ForumProfile;
  forumPosts: ForumPost[];
  companionMode: CompanionMode;
  companionOutfit: CompanionOutfit;
  companionOutfitsByChar?: Record<string, CompanionOutfit>;
  companionRemovedCharIds?: string[];
  companionArchiveNotice?: CompanionArchiveNotice | null;
  rivalInteractionHeat?: number;
  companionDecor?: CompanionDecor;
  companionDefaultEmotion: LoadEmotion;
  companionRoamHidden?: boolean;
  companionRoamPos?: { x: number; y: number };
  companionMessages: ChatMessage[];
  groupChatMessages?: GroupChatMessage[];
  groupChatExited?: boolean;
  groupChatName?: string;
  groupChatAvatar?: string;
  pinnedChatIds?: string[];
  deskPetMessages?: ChatMessage[];
  callHistoryMessages?: ChatMessage[];
  internalMemories?: Record<string, InternalMemoryState>;
  customStickers?: CustomStickerItem[];
  characters: CharacterCard[];
  userPersona: UserPersona;
  worldbook: WorldbookEntry[];
  memories: MemoryItem[];
  messages: ChatMessage[];
  diaries: DiaryEntry[];
  wishes?: WishItem[];
  moments?: MomentsPost[];
  momentsCoverImage?: string;
  loadMomentsCoverImage?: string;
  lastAutoMomentAt?: number;
  musicTracks?: MusicTrackItem[];
  activeTrackId?: string;
  isPlayingMusic?: boolean;
  musicLoopEnabled?: boolean;
  loadAlbumPhotos?: Array<{
    id: string;
    url: string;
    caption?: string;
    createdAt: number;
  }>;
  userRemarksByChar?: Record<string, string>;
  currencyConfig?: CurrencyConfig;
  contactsState?: ContactsState;
  blockedChannels?: BlockedChannelsState;
  tripleBlockLockout?: TripleBlockLockoutState;
  wechatBridge?: WeChatBridgeConfig;
  takeoutLastRefreshAt?: number;
  takeoutRefreshCycle?: number;
  shopLastRefreshAt?: number;
  shopRefreshCycle?: number;
  xforumLastRefreshAt?: number;
  xforumRefreshCycle?: number;
  xforumPosts?: XForumPost[];
  xforumMembership?: XForumMembership | null;
  xforumProfile?: XForumUserProfile;
  xforumFollowedIds?: string[];
  xforumNotifications?: XForumNotification[];
  engine: EngineConfig;
  settings: PhoneSettings;
}
