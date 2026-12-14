import React, { useMemo, useState } from 'react';
import {
  Search,
  ShoppingBag,
  ShoppingCart,
  MapPin,
  User,
  Check,
  Gift,
  HandCoins,
  Plus,
  Trash2,
  Shuffle,
  X,
  PackageCheck,
  Store,
  Pencil,
  MessageSquare,
} from 'lucide-react';
import {
  FICTIONAL_DISTRICT_POOL,
  getShopCatalogForCycle,
  getShopFunAvatar,
  SHOP_CATEGORIES,
  SHOP_CATALOG,
  ShopCategory,
  ShopProduct,
} from '../../data/shopCatalog';
import {
  BuyerOrderExtra,
  BuyerProfile,
  BuyerReview,
  CharacterCard,
  FamilyCardInfo,
  MyShopState,
  ShopAddress,
  ShopNavTab,
  ShopOrder,
  UserLocationSnapshot,
  UserPersona,
} from '../../types';
import { AppHeader } from '../AppHeader';
import { ProductPhoto, ShippingAddressCard } from './ShopVisuals';
import { PaymentTicketModal } from './ChatInteractiveModals';
import { PosCardTerminalStage } from '../PosCardTerminalModal';
import { playCardTapWaitTone, playPaymentSuccessChime } from '../../utils/sound';
import {
  BuyerProfileView,
  MyShopView,
  loadMyShopState,
  saveMyShopState,
} from './ShopMarketplaceViews';

interface ShopAppProps {
  timeText: string;
  characters?: CharacterCard[];
  activeCharacter: CharacterCard;
  walletBalance: number;
  familyCard?: FamilyCardInfo;
  extraCards?: Array<{ id: string; name: string; cardNumber: string; createdAt: number }>;
  onAddExtraCard?: (name: string) => { id: string; name: string; cardNumber: string; createdAt: number } | void;
  userPersona?: UserPersona;
  cart: Array<{ productId: string; quantity: number }>;
  orders: ShopOrder[];
  addresses: ShopAddress[];
  pendingProductJump?: { query: string; seq: number } | null;
  navTab?: ShopNavTab;
  onChangeNavTab?: (next: ShopNavTab) => void;
  myShopState?: MyShopState;
  onUpdateMyShopState?: (updater: (prev: MyShopState) => MyShopState) => void;
  buyerProfile?: BuyerProfile;
  onUpdateBuyerProfile?: (next: BuyerProfile) => void;
  buyerOrderExtras?: Record<string, BuyerOrderExtra>;
  onUpdateBuyerOrderExtras?: (
    updater: (prev: Record<string, BuyerOrderExtra>) => Record<string, BuyerOrderExtra>
  ) => void;
  buyerReviews?: BuyerReview[];
  onUpdateBuyerReviews?: (next: BuyerReview[]) => void;
  onBack: () => void;
  onUpdateCart: (next: Array<{ productId: string; quantity: number }>) => void;
  onUpdateAddresses: (next: ShopAddress[]) => void;
  onUpdateOrderAddress?: (orderId: string, nextAddress: ShopAddress) => void;
  onSelfPurchase: (
    items: Array<{ product: ShopProduct; qty: number }>,
    address: ShopAddress,
    usedFamilyCard?: boolean
  ) => void;
  onGiftToCharacter: (
    product: ShopProduct,
    address: ShopAddress,
    usedFamilyCard?: boolean,
    recipientCharId?: string
  ) => void;
  onRequestProxyPay: (product: ShopProduct, address: ShopAddress) => void;
  onSellerIncome?: (amount: number, title: string, subtitle: string) => void;
  onTopUpBalance?: () => void;
  onGoToChat: () => void;
  gpsLocation?: UserLocationSnapshot;
  refreshCycle?: number;
  lastRefreshAt?: number;
  onRefreshCycle?: () => void;
}

export const ShopApp: React.FC<ShopAppProps> = ({
  timeText,
  characters,
  activeCharacter,
  walletBalance,
  familyCard,
  extraCards = [],
  onAddExtraCard,
  cart,
  orders,
  addresses,
  pendingProductJump,
  navTab: controlledNavTab,
  onChangeNavTab,
  myShopState: controlledShopState,
  onUpdateMyShopState,
  buyerProfile,
  onUpdateBuyerProfile,
  buyerOrderExtras,
  onUpdateBuyerOrderExtras,
  buyerReviews,
  onUpdateBuyerReviews,
  onBack,
  onUpdateCart,
  onUpdateAddresses,
  onUpdateOrderAddress,
  onSelfPurchase,
  onGiftToCharacter,
  onRequestProxyPay,
  onSellerIncome,
  onGoToChat,
  gpsLocation,
  refreshCycle = 0,
  lastRefreshAt = 0,
  onRefreshCycle,
}) => {
  const catalogProducts = useMemo(
    () => getShopCatalogForCycle(refreshCycle),
    [refreshCycle]
  );

  React.useEffect(() => {
    if (!onRefreshCycle || !lastRefreshAt) return;
    if (Date.now() - lastRefreshAt >= 24 * 60 * 60 * 1000) {
      onRefreshCycle();
      setDeductToast('商城店铺与商品已按 24 小时实时刷新');
      window.setTimeout(() => setDeductToast(''), 3000);
    }
  }, [lastRefreshAt, onRefreshCycle]);

  const [localNavTab, setLocalNavTab] = useState<ShopNavTab>('mall');
  const navTab = controlledNavTab || localNavTab;
  const [localShopState, setLocalShopState] = useState<MyShopState>(() => loadMyShopState());
  const shopState = controlledShopState || localShopState;
  const [category, setCategory] = useState<'全部' | ShopCategory>('全部');
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'latest' | 'hot'>('latest');
  const [visibleLimit, setVisibleLimit] = useState(60);
  const [selectedProduct, setSelectedProduct] = useState<ShopProduct | null>(null);
  const [selectedAddressId, setSelectedAddressId] = useState(
    () => addresses.find((a) => a.isDefault)?.id || addresses[0]?.id || ''
  );
  const [paySheetMode, setPaySheetMode] = useState<
    null | { kind: 'self_single' | 'gift' | 'cart'; product?: ShopProduct; recipientCharId?: string }
  >(null);
  const [giftRecipientId, setGiftRecipientId] = useState<string>(activeCharacter.id);
  const giftableChars = useMemo(
    () => (characters && characters.length > 0 ? characters : [activeCharacter]),
    [characters, activeCharacter]
  );
  const giftRecipientChar =
    giftableChars.find((c) => c.id === giftRecipientId) || activeCharacter;
  const [deductToast, setDeductToast] = useState('');
  const [cardSwipeAnim, setCardSwipeAnim] = useState<null | {
    amount: number;
    cardLabel: string;
    itemTitle: string;
    phase: 'waiting' | 'done';
    paidAt: number;
  }>(null);
  const swipeTimerRef = React.useRef<number | null>(null);
  const swipeDoneTimerRef = React.useRef<number | null>(null);
  const [activeStoreName, setActiveStoreName] = useState<string | null>(null);
  const [storeTab, setStoreTab] = useState<'items' | 'chat' | 'reviews'>('items');
  const [storeViewBoost, setStoreViewBoost] = useState<Record<string, number>>({});
  const [storeChatByShop, setStoreChatByShop] = useState<
    Record<
      string,
      Array<{
        sender: 'buyer' | 'seller';
        text: string;
        at: number;
        agreedPrice?: number;
        productId?: string;
        recommendedProductIds?: string[];
      }>
    >
  >({});
  const [unreadStoreChats, setUnreadStoreChats] = useState<Record<string, boolean>>({});
  const [storeChatInput, setStoreChatInput] = useState('');
  const [storeChatProduct, setStoreChatProduct] = useState<ShopProduct | null>(null);
  const [editingAddress, setEditingAddress] = useState(false);
  const [editingTargetId, setEditingTargetId] = useState<string | null>(null);
  const [newRecipient, setNewRecipient] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newDistrict, setNewDistrict] = useState(FICTIONAL_DISTRICT_POOL[0]);
  const [newStreet, setNewStreet] = useState('');

  const [editingOrderTarget, setEditingOrderTarget] = useState<ShopOrder | null>(null);
  const [orderAddrRecipient, setOrderAddrRecipient] = useState('');
  const [orderAddrPhone, setOrderAddrPhone] = useState('');
  const [orderAddrDistrict, setOrderAddrDistrict] = useState('');
  const [orderAddrStreet, setOrderAddrStreet] = useState('');

  const handleUpdateShopState = (updater: (prev: MyShopState) => MyShopState) => {
    if (onUpdateMyShopState) {
      onUpdateMyShopState(updater);
      return;
    }
    setLocalShopState((prev) => {
      const next = updater(prev);
      saveMyShopState(next);
      return next;
    });
  };

  const markMessagesRead = React.useCallback(() => {
    setUnreadStoreChats((prev) => (Object.keys(prev).length > 0 ? {} : prev));
    if (shopState.inquiries.some((i) => i.unread)) {
      handleUpdateShopState((prev) => ({
        ...prev,
        inquiries: prev.inquiries.map((i) => (i.unread ? { ...i, unread: false } : i)),
      }));
    }
  }, [shopState.inquiries]);

  const setNavTab = (next: ShopNavTab) => {
    if (next === 'messages') {
      markMessagesRead();
    }
    if (onChangeNavTab) {
      onChangeNavTab(next);
    } else {
      setLocalNavTab(next);
    }
  };

  React.useEffect(() => {
    if (navTab === 'messages') {
      markMessagesRead();
    }
  }, [navTab, markMessagesRead]);

  React.useEffect(() => {
    return () => {
      if (swipeTimerRef.current) window.clearTimeout(swipeTimerRef.current);
      if (swipeDoneTimerRef.current) window.clearTimeout(swipeDoneTimerRef.current);
    };
  }, []);

  const openStoreModal = (shopName: string, productContext?: ShopProduct, initialTab: 'items' | 'chat' | 'reviews' = 'items') => {
    setStoreViewBoost((prev) => ({ ...prev, [shopName]: (prev[shopName] || 0) + 1 }));
    if (productContext) setStoreChatProduct(productContext);
    if (initialTab === 'chat') {
      setUnreadStoreChats((prev) => {
        if (!prev[shopName]) return prev;
        const copy = { ...prev };
        delete copy[shopName];
        return copy;
      });
    }
    setStoreTab(initialTab);
    setActiveStoreName(shopName);
  };

  // Deduplicate products inside a single store by imageUrl and id
  const activeStoreProducts = useMemo(() => {
    if (!activeStoreName) return [];
    const seenImgs = new Set<string>();
    const list: ShopProduct[] = [];
    for (const p of catalogProducts) {
      if (p.shopName !== activeStoreName) continue;
      if (p.imageUrl && seenImgs.has(p.imageUrl)) continue;
      if (p.imageUrl) seenImgs.add(p.imageUrl);
      list.push(p);
    }
    return list;
  }, [activeStoreName, catalogProducts]);

  const activeStoreMetrics = useMemo(() => {
    if (!activeStoreName) {
      return { views: 0, paidBuyers: 0, rating: 4.5, followers: 1200, onlineText: '在线中 · 刚刚活跃', avatarBg: '#E4E4E7' };
    }
    const baseSold = activeStoreProducts.reduce((s, p) => s + p.soldCount, 0);
    const seed = Array.from(activeStoreName).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const views = baseSold * 9 + (seed % 180) + (storeViewBoost[activeStoreName] || 0);
    const paidBuyers = baseSold + (seed % 40);
    const ratingsPool = [4.2, 4.4, 4.6, 4.7, 4.8, 4.3, 4.5, 4.9];
    const rating = ratingsPool[seed % ratingsPool.length];
    const followers = 680 + (seed % 4200);
    const palette = ['#E4E4E7', '#E5E7EB', '#D4D4D8', '#F4F4F5', '#E7E5E4', '#E2E8F0', '#DCDCDC'];
    const onlineStates = ['在线中 · 刚刚活跃', '在线中 · 通常5分钟内回复', '在线中 · 店铺客服'];
    return {
      views,
      paidBuyers,
      rating,
      followers,
      onlineText: onlineStates[seed % onlineStates.length],
      avatarBg: palette[seed % palette.length],
    };
  }, [activeStoreName, activeStoreProducts, storeViewBoost]);

  const activeStoreReviews = useMemo(() => {
    if (!activeStoreName) return [];
    const seed =
      Array.from(activeStoreName).reduce((acc, ch, i) => acc + ch.charCodeAt(0) * (i + 3), 0) +
      refreshCycle * 29;
    const p0 = activeStoreProducts[0]?.name || '招牌单品';
    const p1 = activeStoreProducts[1]?.name || p0;
    const p2 = activeStoreProducts[2]?.name || p1;
    const buyerNames = [
      '芝士不加冰', '白桃气泡水', '南街听雨声', '奶油汽水糖', '半糖去冰少奶',
      '晚风散步中', '旧街小猫控', '今天也要早睡', '可乐加双份冰', '晴天收件人',
      '柠檬薄荷茶', '夜班回笼觉', '浅灰毛线团', '周末逛菜场', '橘子海日落',
    ];
    const builders: Array<{
      stars: number;
      makeText: (a: string, b: string, c: string, sName: string) => string;
      makeReply: (a: string, b: string, c: string, sName: string) => string;
    }> = [
      {
        stars: 5,
        makeText: (a, _b, _c, sName) => `在「${sName}」挑的 ${a} 刚拆封，实物手感和细节比详情图还要干净，第3天顺丰就到了。`,
        makeReply: (a) => `谢谢把「${a}」带回家，这批仓内都有重新核对过边缘与封装，欢迎常来逛。`,
      },
      {
        stars: 4,
        makeText: (_a, b) => `${b}整体挺顺眼的，唯独外箱角在路上有轻微磕碰，好在里面减震垫厚实没影响使用。`,
        makeReply: (_a, b) => `感谢如实反馈，外箱护角我们会加厚处理，后续给「${b}」升级双层瓦楞箱。`,
      },
      {
        stars: 5,
        makeText: (_a, _b, c) => `纠结好几天还是拍了 ${c}，刚才问客服尺码和颜色也是秒回，拿到手完全没有踩雷。`,
        makeReply: (_a, _b, c) => `感谢认可，「${c}」本身也是近期咨询最多的款式，有任何养护疑问随时联系客服。`,
      },
      {
        stars: 3,
        makeText: (a) => `${a}样子不差，但比我原本想象得小巧一些，下单前建议先拿尺子比一下尺寸再买。`,
        makeReply: (a) => `谢谢中肯提醒，我们会在「${a}」主图补一张实拍参照对比图方便参考尺寸。`,
      },
      {
        stars: 5,
        makeText: (a, b) => `趁活动一起带了 ${a} 和 ${b}，两件分开用独立气泡袋包的，拆起来挺解压，自用很划算。`,
        makeReply: (_a, b) => `一次收两件很有眼光，希望「${b}」能陪伴您日常使用，后续上新见。`,
      },
      {
        stars: 4,
        makeText: (_a, b) => `物流比预计慢了半天，不过 ${b} 打开没一点异味，摆在房间里调性一下就出来了。`,
        makeReply: (_a, b, _c, sName) => `抱歉快递慢了半拍让您久等，很高兴「${b}」合您风格，「${sName}」会继续盯紧发出时效。`,
      },
    ];

    const reviewCount = 2 + (seed % 4);
    const picked: Array<{ buyer: string; stars: number; text: string; sellerReply: string }> = [];
    for (let i = 0; i < reviewCount; i++) {
      const idx = (seed + i * 3) % builders.length;
      const bIdx = (seed + i * 5) % buyerNames.length;
      const item = builders[idx];
      picked.push({
        buyer: i === 1 && seed % 2 === 0 ? '匿名买家' : buyerNames[bIdx],
        stars: item.stars,
        text: item.makeText(p0, p1, p2, activeStoreName),
        sellerReply: item.makeReply(p0, p1, p2, activeStoreName),
      });
    }
    return picked;
  }, [activeStoreName, activeStoreProducts, refreshCycle]);

  const selectedProductReviews = useMemo(() => {
    if (!selectedProduct) return [];
    const p = selectedProduct;
    const seed =
      Array.from(p.id + p.name).reduce((acc, ch, i) => acc + ch.charCodeAt(0) * (i + 2), 0) +
      refreshCycle * 19;
    const buyers = ['薄荷汽水', '匿名买家', '周末不想起', '浅滩拾贝壳', '黑糖玛奇朵', '风吹书页响'];
    const templates = [
      {
        stars: 5,
        text: `${p.name} 刚签收试用了下，¥${p.price.toFixed(0)} 的做工比预期扎实不少，没有多余毛刺。`,
        reply: `感谢肯定「${p.name}」，出仓前每件都会单独核对边角，用着顺手就好。`,
      },
      {
        stars: 4,
        text: `属于「${p.category}」里很耐看的一款，唯一小遗憾是没附赠替换袋，不过本体确实好用。`,
        reply: `收到您的建议，后续「${p.name}」补货我们会评估附赠收纳小袋。`,
      },
      {
        stars: 5,
        text: `被「${p.tagLabel || p.shopName}」吸引下单的，${p.name} 光看摆拍就挺有氛围感，发货也利落。`,
        reply: `谢谢喜欢，「${p.shopName}」一直尽量当天核单发出，祝您每日愉快。`,
      },
      {
        stars: 3,
        text: `${p.name} 实用性在线，快递放驿站没发取件短信自己翻APP才看见，东西本身没问题。`,
        reply: `让您费心查询物流实在抱歉，已反馈给合作网点要求加强派前通知。`,
      },
    ];
    const count = 2 + (seed % 3);
    return Array.from({ length: count }, (_, offset) => {
      const t = templates[(seed + offset * 2) % templates.length];
      return {
        buyer: buyers[(seed + offset * 2) % buyers.length],
        stars: t.stars,
        text: t.text,
        sellerReply: t.reply,
      };
    });
  }, [selectedProduct, refreshCycle]);

  const handleSendStoreChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStoreName) return;
    const text = storeChatInput.trim();
    if (!text) return;
    const targetProd = storeChatProduct || activeStoreProducts[0];
    const now = Date.now();
    const buyerMsg = { sender: 'buyer' as const, text, at: now };

    const cleanQ = text.toLowerCase();
    const keywordMatches = activeStoreProducts.filter((p) => {
      const hay = `${p.name} ${p.description} ${p.tagLabel || ''} ${p.category}`.toLowerCase();
      return cleanQ
        .split(/[\s,，。？！?!]+/)
        .filter((w) => w.length >= 2)
        .some((w) => hay.includes(w));
    });
    const primaryRec = keywordMatches[0] || targetProd || activeStoreProducts[0];
    const secondaryRec =
      keywordMatches.find((p) => p.id !== primaryRec?.id) ||
      activeStoreProducts.find((p) => p.id !== primaryRec?.id);
    const recIds = [primaryRec?.id, secondaryRec?.id].filter((id): id is string => Boolean(id));

    let replyText = '';
    let agreedPrice: number | undefined;

    const numMatch = text.match(/(\d+(?:\.\d{1,2})?)/);
    if (targetProd && (/(便宜|讲价|砍价|优惠|少点|能少|包邮|打折|块|元|预算)/.test(text) || numMatch)) {
      const floorPrice = Number((targetProd.price * 0.78).toFixed(2));
      if (numMatch) {
        const offered = Number(parseFloat(numMatch[1]).toFixed(2));
        if (offered >= floorPrice && offered < targetProd.price) {
          agreedPrice = offered;
          replyText = `「${targetProd.name}」可直接按 ¥${offered.toFixed(2)} 改价成交，现货 2~4 天送达。${
            secondaryRec
              ? `顺便推荐店内搭配款「${secondaryRec.name}」（¥${secondaryRec.price.toFixed(2)}，${secondaryRec.tagLabel || '高性价比'}），可一起加购省心凑单。`
              : ''
          }`;
        } else if (offered < floorPrice) {
          const counter = Number((targetProd.price * 0.85).toFixed(2));
          agreedPrice = counter;
          replyText = `¥${offered.toFixed(2)} 低于成本底价了，最低可按 ¥${counter.toFixed(2)} 包邮直发（2~4 天送达）。若需要更实惠档位，也可参考下方「${
            secondaryRec?.name || targetProd.name
          }」。`;
        } else {
          agreedPrice = targetProd.price;
          replyText = `¥${offered.toFixed(2)} 预算充足，推荐直接拍下「${targetProd.name}」（现价 ¥${targetProd.price.toFixed(2)}），现货当天打包 2~4 天送达。`;
        }
      } else {
        const discount = Number((targetProd.price * 0.88).toFixed(2));
        agreedPrice = discount;
        replyText = `「${targetProd.name}」目前可给您专属直降价 ¥${discount.toFixed(2)}（原价 ¥${targetProd.price.toFixed(2)}），下单 2~4 天送达。${
          secondaryRec ? `店内「${secondaryRec.name}」也是热销款，可点下方一并选购。` : ''
        }`;
      }
    } else if (/(发货|几天|多久|送达|快递|物流|现货|有货)/.test(text)) {
      replyText = `本店「${primaryRec?.name || '所咨询商品'}」均为仓库现货，拍下 24 小时内发出、预计 2~4 天送达。目前「${primaryRec?.name}」（¥${primaryRec?.price.toFixed(2)}）库存充足，建议直接下单锁定现货。`;
    } else if (/(质量|正品|色差|尺寸|规格|材质|成分|怎么用|用途|适合|参数|大小)/.test(text)) {
      replyText = primaryRec
        ? `关于「${primaryRec.name}」：${primaryRec.description} 现价 ¥${primaryRec.price.toFixed(2)}，发货前质检密封发出。${
            secondaryRec ? `若您还考虑同类用途，也可看下方「${secondaryRec.name}」（¥${secondaryRec.price.toFixed(2)}）。` : ''
          }`
        : `本店所售商品均按详情页标准质检包装发货，支持放心拍下。`;
    } else if (/(推荐|买什么|送礼|礼物|选哪|热门|爆款|哪个好|介绍)/.test(text)) {
      replyText = primaryRec
        ? `优先为您推荐本店口碑款「${primaryRec.name}」（¥${primaryRec.price.toFixed(2)}）：${primaryRec.description}${
            secondaryRec ? ` 另外「${secondaryRec.name}」（¥${secondaryRec.price.toFixed(2)}）销量也很稳，可直接点下方查看或加购。` : ''
          }`
        : `本店多款现货热销中，欢迎直接点击下方商品卡挑选。`;
    } else {
      replyText = primaryRec
        ? `已收到您的咨询，直接为您介绍本店主力现货「${primaryRec.name}」（¥${primaryRec.price.toFixed(2)}）：${primaryRec.description} 下单 2~4 天送达，点击下方商品卡片即可查看参数或直接加购。`
        : `本店现货直发，2~4 天送达，欢迎直接点击下方商品卡了解选购。`;
    }

    const sellerMsg = {
      sender: 'seller' as const,
      text: replyText,
      at: now + 300,
      agreedPrice,
      productId: primaryRec?.id,
      recommendedProductIds: recIds,
    };

    setStoreChatByShop((prev) => ({
      ...prev,
      [activeStoreName]: [...(prev[activeStoreName] || []), buyerMsg, sellerMsg],
    }));
    setStoreChatInput('');
  };

  const unreadShopBadge = useMemo(() => {
    const unreadInq = shopState.inquiries.filter((i) => i.unread).length;
    const pendingShip = shopState.orders.filter((o) => o.status === 'to_ship').length;
    return unreadInq + pendingShip;
  }, [shopState.inquiries, shopState.orders]);

  const unreadBuyerMessageCount = useMemo(() => {
    if (navTab === 'messages') return 0;
    const unreadStoreCount = Object.values(unreadStoreChats).filter(Boolean).length;
    const unreadInq = shopState.inquiries.filter((i) => i.unread).length;
    return unreadStoreCount + unreadInq;
  }, [navTab, unreadStoreChats, shopState.inquiries]);

  const currentAddress =
    addresses.find((a) => a.id === selectedAddressId) ||
    addresses.find((a) => a.isDefault) ||
    addresses[0];

  const lastHandledJumpSeqRef = React.useRef(0);

  React.useEffect(() => {
    if (addresses.length > 0 && !addresses.some((a) => a.id === selectedAddressId)) {
      const def = addresses.find((a) => a.isDefault) || addresses[0];
      setSelectedAddressId(def.id);
    }
  }, [addresses, selectedAddressId]);

  React.useEffect(() => {
    if (!pendingProductJump || pendingProductJump.seq <= lastHandledJumpSeqRef.current) return;
    lastHandledJumpSeqRef.current = pendingProductJump.seq;

    const rawQ = String(pendingProductJump.query || '').trim().toLowerCase();
    setNavTab('mall');
    setPaySheetMode(null);
    if (!rawQ) return;

    const tokens = rawQ
      .replace(/(我想吃|想吃|想要|想喝|买|带我去|帮我挑|看看|一个|一份|随机)/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
    const searchTerm = tokens[0] || rawQ;

    const matches = SHOP_CATALOG.filter((p) => {
      const hay = `${p.name} ${p.category} ${p.description} ${p.tagLabel || ''}`.toLowerCase();
      if (hay.includes(searchTerm)) return true;
      if (searchTerm.includes('果') || searchTerm.includes('苹果') || searchTerm.includes('草莓')) {
        return p.category === '生鲜食材';
      }
      if (searchTerm.includes('喝') || searchTerm.includes('水') || searchTerm.includes('饮')) {
        return hay.includes('咖啡') || hay.includes('气泡') || hay.includes('茶') || hay.includes('保温');
      }
      if (searchTerm.includes('饿') || searchTerm.includes('吃') || searchTerm.includes('食材')) {
        return p.category === '生鲜食材';
      }
      return false;
    });

    const pool = matches.length > 0 ? matches : SHOP_CATALOG;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    if (picked) {
      setCategory(picked.category);
      setQuery('');
      setSelectedProduct(picked);
      setDeductToast(`Load 穿梭为你挑了「${picked.name}」`);
      window.setTimeout(() => setDeductToast(''), 3200);
    }
  }, [pendingProductJump]);

  const hotProducts = useMemo(
    () => catalogProducts.filter((p) => p.hot).slice(0, 10),
    [catalogProducts]
  );

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const excludeSpotlightIds =
      category === '全部' && !q
        ? new Set(hotProducts.map((p) => p.id))
        : null;

    const list = catalogProducts.filter((p) => {
      if (excludeSpotlightIds && excludeSpotlightIds.has(p.id)) return false;
      if (category !== '全部' && p.category !== category) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.shopName.toLowerCase().includes(q)
      );
    });
    if (sortBy === 'hot') {
      return [...list].sort((a, b) => b.soldCount - a.soldCount);
    }
    return list;
  }, [category, query, sortBy, hotProducts, catalogProducts]);

  const cartItems = useMemo(
    () =>
      cart
        .map((c) => ({
          qty: c.quantity,
          product:
            catalogProducts.find((p) => p.id === c.productId) ||
            SHOP_CATALOG.find((p) => p.id === c.productId),
        }))
        .filter((x): x is { qty: number; product: ShopProduct } => Boolean(x.product)),
    [cart, catalogProducts]
  );

  const cartTotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.product.price * item.qty, 0),
    [cartItems]
  );

  const cartTotalCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const showToast = (msg: string) => {
    setDeductToast(msg);
    setTimeout(() => setDeductToast(''), 3200);
  };

  const addToCart = (productId: string) => {
    const existing = cart.find((c) => c.productId === productId);
    if (existing) {
      onUpdateCart(
        cart.map((c) => (c.productId === productId ? { ...c, quantity: c.quantity + 1 } : c))
      );
    } else {
      onUpdateCart([...cart, { productId, quantity: 1 }]);
    }
    showToast('已加入购物车');
  };

  const handleRandomDistrict = () => {
    const idx = Math.floor(Math.random() * FICTIONAL_DISTRICT_POOL.length);
    setNewDistrict(FICTIONAL_DISTRICT_POOL[idx]);
  };

  const handleOpenNewAddress = () => {
    setEditingTargetId(null);
    setNewRecipient('');
    setNewPhone('');
    setNewDistrict(FICTIONAL_DISTRICT_POOL[0]);
    setNewStreet('');
    setEditingAddress(true);
  };

  const handleStartEditAddress = (addr: ShopAddress) => {
    setEditingTargetId(addr.id);
    setNewRecipient(addr.recipient);
    setNewPhone(addr.phone);
    setNewDistrict(addr.districtName);
    setNewStreet(addr.streetDetail);
    setEditingAddress(true);
  };

  const handleSaveNewAddress = () => {
    if (!newRecipient.trim() || !newStreet.trim()) return;
    if (editingTargetId) {
      const updated = addresses.map((a) =>
        a.id === editingTargetId
          ? {
              ...a,
              recipient: newRecipient.trim(),
              phone: newPhone.trim() || a.phone,
              districtName: newDistrict.trim() || a.districtName,
              streetDetail: newStreet.trim(),
              isManualOverride: true,
            }
          : a
      );
      onUpdateAddresses(updated);
      setSelectedAddressId(editingTargetId);
      setEditingTargetId(null);
      setEditingAddress(false);
      setNewRecipient('');
      setNewPhone('');
      setNewStreet('');
      showToast('收货地址已修改');
      return;
    }

    const addr: ShopAddress = {
      id: `addr_${Date.now()}`,
      recipient: newRecipient.trim(),
      phone: newPhone.trim() || '139****' + String(Math.floor(1000 + Math.random() * 9000)),
      districtName: newDistrict.trim() || FICTIONAL_DISTRICT_POOL[0],
      streetDetail: newStreet.trim(),
      mapSeed: Math.floor(Math.random() * 900) + 100,
      isManualOverride: true,
    };
    onUpdateAddresses([addr, ...addresses]);
    setSelectedAddressId(addr.id);
    setEditingTargetId(null);
    setEditingAddress(false);
    setNewRecipient('');
    setNewPhone('');
    setNewStreet('');
    showToast('已保存新收货地址');
  };

  const handleSelectActiveAddress = (addrId: string) => {
    setSelectedAddressId(addrId);
    const picked = addresses.find((a) => a.id === addrId);
    if (picked && addresses[0]?.id !== addrId) {
      onUpdateAddresses([picked, ...addresses.filter((a) => a.id !== addrId)]);
    }
  };

  const handleSetDefaultAddress = (addrId: string) => {
    const picked = addresses.find((a) => a.id === addrId);
    if (!picked) return;
    const updated = [
      { ...picked, isDefault: true, isManualOverride: true },
      ...addresses
        .filter((a) => a.id !== addrId)
        .map((a) => ({ ...a, isDefault: false })),
    ];
    onUpdateAddresses(updated);
    setSelectedAddressId(addrId);
    showToast(`已将「${picked.districtName}」设为预设收货地址`);
  };

  const handleStartEditOrderAddress = (ord: ShopOrder) => {
    setEditingOrderTarget(ord);
    setOrderAddrRecipient(ord.address.recipient);
    setOrderAddrPhone(ord.address.phone);
    setOrderAddrDistrict(ord.address.districtName);
    setOrderAddrStreet(ord.address.streetDetail);
  };

  const handleSaveOrderAddress = (customAddr?: ShopAddress) => {
    if (!editingOrderTarget) return;
    const nextAddress: ShopAddress = customAddr || {
      ...editingOrderTarget.address,
      recipient: orderAddrRecipient.trim() || editingOrderTarget.address.recipient,
      phone: orderAddrPhone.trim() || editingOrderTarget.address.phone,
      districtName: orderAddrDistrict.trim() || editingOrderTarget.address.districtName,
      streetDetail: orderAddrStreet.trim() || editingOrderTarget.address.streetDetail,
      isManualOverride: true,
    };
    onUpdateOrderAddress?.(editingOrderTarget.id, nextAddress);
    setEditingOrderTarget(null);
    showToast('订单收货地址已更新');
  };

  const handleDeleteAddress = (addrId: string) => {
    if (addresses.length <= 1) {
      showToast('至少保留一个默认收货地址');
      return;
    }
    const next = addresses.filter((a) => a.id !== addrId);
    onUpdateAddresses(next);
    if (selectedAddressId === addrId && next[0]) {
      setSelectedAddressId(next[0].id);
    }
    if (editingTargetId === addrId) {
      setEditingAddress(false);
      setEditingTargetId(null);
    }
    showToast('已删除该收货地址');
  };

  const handleTopBack = () => {
    if (paySheetMode) {
      setPaySheetMode(null);
      return;
    }
    if (selectedProduct) {
      setSelectedProduct(null);
      return;
    }
    if (editingAddress) {
      setEditingAddress(false);
      setEditingTargetId(null);
      return;
    }
    if (navTab !== 'mall') {
      setNavTab('mall');
      return;
    }
    onBack();
  };

  return (
    <div className="flex-1 flex flex-col bg-[#F7F8FA] text-zinc-900 overflow-hidden relative">
      <AppHeader
        timeText={timeText}
        title={
          navTab === 'cart'
            ? '购物车'
            : navTab === 'orders'
            ? '地址与订单'
            : navTab === 'my_shop'
            ? '我的小铺'
            : navTab === 'messages'
            ? '消息'
            : navTab === 'mine'
            ? '买家主页'
            : '商城'
        }
        backLabel={
          !paySheetMode && !selectedProduct && !editingAddress && navTab === 'mall'
            ? '桌面'
            : '返回'
        }
        onBack={handleTopBack}
        rightSlot={
          <button
            type="button"
            aria-label={`打开购物车，当前 ${cartTotalCount} 件商品`}
            onClick={() => setNavTab('cart')}
            className={`relative min-w-[44px] min-h-[44px] px-2 flex items-center justify-center rounded-xl transition-colors ${
              navTab === 'cart'
                ? 'bg-rose-50 text-rose-600'
                : 'text-zinc-700 hover:bg-zinc-100'
            }`}
          >
            <ShoppingCart className="w-5 h-5" />
            {cartTotalCount > 0 && (
              <span className="absolute top-1.5 right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold tabular-nums flex items-center justify-center leading-none">
                {cartTotalCount > 99 ? '99+' : cartTotalCount}
              </span>
            )}
          </button>
        }
      />

      {deductToast && (
        <div className="mx-3 mt-2 px-3.5 py-2.5 rounded-xl bg-zinc-100 border border-zinc-300 text-zinc-800 text-xs font-bold flex items-center justify-between gap-2 shadow-sm z-30 shrink-0">
          <span className="flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
            {deductToast}
          </span>
          <button
            type="button"
            onClick={() => setDeductToast('')}
            className="text-zinc-500 hover:text-zinc-900"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {navTab === 'mall' && (
        <>
          {/* Category Tabs */}
          <div className="bg-white border-b border-zinc-200 px-3 pt-2 pb-1.5 overflow-x-auto flex items-center gap-4 shrink-0">
            {SHOP_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setCategory(cat);
                  setVisibleLimit(40);
                }}
                className={`pb-1.5 text-xs font-bold whitespace-nowrap border-b-2 transition-colors shrink-0 ${
                  category === cat
                    ? 'text-zinc-900 border-zinc-900'
                    : 'text-zinc-400 border-transparent hover:text-zinc-700'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Search Input */}
          <div className="bg-white px-3 py-2 border-b border-zinc-100 shrink-0">
            <div className="flex items-center gap-2 bg-zinc-100 border border-zinc-200 rounded-xl px-3 py-1.5">
              <Search className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜点想买的东西…"
                className="flex-1 bg-transparent text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4 phone-scroll pb-4 bg-[#F7F8FA]">
            {category === '全部' && !query.trim() && (
              <>
                {/* 特色小铺街区 · 点击直接进店逛逛 */}
                <section className="space-y-2">
                  <div className="flex items-center justify-between px-0.5">
                    <h2 className="text-sm font-extrabold text-zinc-900">精选小铺</h2>
                    <span className="text-[11px] text-zinc-400">
                      共 {Array.from(new Set(catalogProducts.map((p) => p.shopName))).length} 家店
                    </span>
                  </div>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {Array.from(new Set(catalogProducts.map((p) => p.shopName))).map((sName) => {
                      const items = catalogProducts.filter((p) => p.shopName === sName);
                      const cover = items[0];
                      const funAvatar = getShopFunAvatar(sName);
                      return (
                        <button
                          key={`shop_chip_${sName}`}
                          type="button"
                          onClick={() => openStoreModal(sName, cover, 'items')}
                          className="w-[104px] shrink-0 bg-white rounded-2xl border border-zinc-200 p-2 text-center shadow-xs hover:border-zinc-400 transition-colors flex flex-col items-center gap-1.5"
                        >
                          <div
                            style={{ backgroundColor: funAvatar.bgTint }}
                            className="w-14 h-14 rounded-full p-0.5 border border-zinc-200 shadow-2xs overflow-hidden shrink-0"
                          >
                            <img
                              src={funAvatar.avatarUrl}
                              alt={`${sName} 店主头像`}
                              referrerPolicy="no-referrer"
                              className="w-full h-full rounded-full object-cover"
                            />
                          </div>
                          <div className="text-[11px] font-extrabold text-zinc-900 truncate w-full">
                            {sName}
                          </div>
                          <div className="text-[9.5px] text-zinc-400 truncate w-full">
                            {items.length} 件商品
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="space-y-2">
                  <div className="flex items-center justify-between px-0.5">
                    <h2 className="text-sm font-extrabold text-zinc-900">热门好物</h2>
                    <span className="text-[11px] text-zinc-400">支持代付 / 送礼</span>
                  </div>
                  <div className="flex gap-2.5 overflow-x-auto pb-1">
                    {hotProducts.map((p) => (
                      <button
                        key={`hot_${p.id}`}
                        type="button"
                        onClick={() => setSelectedProduct(p)}
                        className="group relative w-[136px] aspect-square shrink-0 bg-white rounded-2xl border border-zinc-200 overflow-hidden text-left shadow-xs hover:border-zinc-400 transition-colors"
                      >
                        <ProductPhoto
                          imageUrl={p.imageUrl}
                          alt={p.name}
                          productId={p.id}
                          shape={p.shape}
                          tagLabel={p.tagLabel}
                          accentColor={p.accentColor}
                          bgTint={p.bgTint}
                          className="w-full h-full"
                        />
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/45 to-transparent pt-7 pb-2 px-2.5">
                          <div className="text-[11px] font-bold text-white truncate leading-tight">
                            {p.name}
                          </div>
                          <div className="mt-0.5 flex items-baseline justify-between gap-1">
                            <span className="text-xs font-extrabold text-white tabular-nums">
                              ¥{p.price.toFixed(2)}
                            </span>
                            <span className="text-[9.5px] text-white/75 truncate">
                              {p.shopName}
                            </span>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              </>
            )}

            <section className="space-y-2.5">
              <div className="flex items-center justify-between px-0.5">
                <h2 className="text-sm font-extrabold text-zinc-900">
                  {category === '全部' ? '全部商品' : category} ({filteredProducts.length})
                </h2>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSortBy('latest')}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                      sortBy === 'latest'
                        ? 'bg-zinc-900 text-white'
                        : 'text-zinc-500 hover:text-zinc-800'
                    }`}
                  >
                    最新
                  </button>
                  <button
                    type="button"
                    onClick={() => setSortBy('hot')}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                      sortBy === 'hot'
                        ? 'bg-zinc-900 text-white'
                        : 'text-zinc-500 hover:text-zinc-800'
                    }`}
                  >
                    最热
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {filteredProducts.slice(0, visibleLimit).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedProduct(p)}
                    className="group relative aspect-square w-full bg-white rounded-2xl border border-zinc-200 overflow-hidden text-left shadow-xs hover:border-zinc-400 transition-colors"
                  >
                    <ProductPhoto
                      imageUrl={p.imageUrl}
                      alt={p.name}
                      productId={p.id}
                      shape={p.shape}
                      tagLabel={p.tagLabel}
                      accentColor={p.accentColor}
                      bgTint={p.bgTint}
                      className="w-full h-full"
                    />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/45 to-transparent pt-8 pb-2.5 px-2.5">
                      <div className="text-[11.5px] font-bold text-white truncate leading-tight">
                        {p.name}
                      </div>
                      <div className="mt-0.5 flex items-baseline justify-between gap-1.5">
                        <span className="text-xs font-extrabold text-white tabular-nums shrink-0">
                          ¥{p.price.toFixed(2)}
                        </span>
                        <span className="text-[9.5px] text-white/80 truncate">
                          {p.shopName}
                        </span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>

              {visibleLimit < filteredProducts.length && (
                <button
                  type="button"
                  onClick={() => setVisibleLimit((prev) => prev + 60)}
                  className="w-full h-10 rounded-xl bg-white border border-zinc-200 text-xs font-bold text-zinc-700 hover:bg-zinc-50"
                >
                  加载更多商品（剩余 {filteredProducts.length - visibleLimit} 件）
                </button>
              )}
            </section>
          </div>
        </>
      )}

      {navTab === 'orders' && (
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3 phone-scroll bg-[#F7F8FA]">
          <div className="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-2.5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-900 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-zinc-500" />
                收货地址 ({addresses.length})
              </span>
              <button
                type="button"
                onClick={() => {
                  if (editingAddress) {
                    setEditingAddress(false);
                    setEditingTargetId(null);
                  } else {
                    handleOpenNewAddress();
                  }
                }}
                className="text-xs font-bold text-zinc-700 underline underline-offset-2"
              >
                {editingAddress ? '取消' : '新增地址'}
              </button>
            </div>

            {editingAddress && (
              <div className="p-3 bg-zinc-50 border border-zinc-200 rounded-xl space-y-2">
                <div className="text-[11px] font-bold text-zinc-600">
                  {editingTargetId ? '修改收货地址' : '新增收货地址'}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    value={newRecipient}
                    onChange={(e) => setNewRecipient(e.target.value)}
                    placeholder="收件人称呼（如：我 / Load）"
                    className="w-full px-3 py-2 text-xs bg-white border border-zinc-300 rounded-lg text-zinc-900 placeholder:text-zinc-400"
                  />
                  <input
                    type="text"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="联系电话（选填）"
                    className="w-full px-3 py-2 text-xs bg-white border border-zinc-300 rounded-lg text-zinc-900 placeholder:text-zinc-400"
                  />
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newDistrict}
                    onChange={(e) => setNewDistrict(e.target.value)}
                    placeholder="城市/片区/路名"
                    className="flex-1 px-3 py-2 text-xs bg-white border border-zinc-300 rounded-lg text-zinc-900"
                  />
                  <button
                    type="button"
                    onClick={handleRandomDistrict}
                    className="px-2.5 rounded-lg bg-white border border-zinc-300 text-xs text-zinc-700 flex items-center gap-1 shrink-0 hover:bg-zinc-100"
                  >
                    <Shuffle className="w-3 h-3" />
                    随机
                  </button>
                </div>
                <input
                  type="text"
                  value={newStreet}
                  onChange={(e) => setNewStreet(e.target.value)}
                  placeholder="详细街道与门牌号（如：7栋 302室）"
                  className="w-full px-3 py-2 text-xs bg-white border border-zinc-300 rounded-lg text-zinc-900 placeholder:text-zinc-400"
                />
                <button
                  type="button"
                  onClick={handleSaveNewAddress}
                  className="w-full h-9 rounded-lg bg-zinc-900 text-white text-xs font-extrabold"
                >
                  {editingTargetId ? '保存修改' : '保存收货地址'}
                </button>
              </div>
            )}

            {addresses.map((addr) => {
              const isCurrent = currentAddress?.id === addr.id;
              return (
                <div
                  key={addr.id}
                  onClick={() => handleSelectActiveAddress(addr.id)}
                  className={`p-3 rounded-xl border space-y-2 cursor-pointer transition-colors ${
                    isCurrent
                      ? 'border-zinc-900 bg-zinc-50'
                      : 'border-zinc-200 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-bold text-zinc-900 flex items-center gap-1.5 min-w-0 truncate">
                      <span className="truncate">
                        {addr.recipient} · {addr.phone}
                      </span>
                      {addr.isDefault && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold shrink-0">
                          预设
                        </span>
                      )}
                      {addr.id === 'addr_gps_sync' && !addr.isManualOverride && (
                        <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-600 border border-sky-200 text-[10px] font-bold shrink-0">
                          定位同步
                        </span>
                      )}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSetDefaultAddress(addr.id);
                        }}
                        className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold transition-colors ${
                          addr.isDefault
                            ? 'bg-emerald-600 text-white'
                            : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-700'
                        }`}
                      >
                        {addr.isDefault ? '已设预设' : '设为预设'}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleStartEditAddress(addr);
                        }}
                        className="px-2 py-0.5 rounded-md bg-zinc-100 hover:bg-zinc-200 text-[10.5px] font-bold text-zinc-700 inline-flex items-center gap-1"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>修改</span>
                      </button>
                      {addresses.length > 1 && (
                        <button
                          type="button"
                          aria-label="删除地址"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteAddress(addr.id);
                          }}
                          className="p-1 text-zinc-400 hover:text-rose-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-[11.5px] text-zinc-600 leading-snug break-words">
                    收货地址：{addr.districtName} {addr.streetDetail}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-bold text-zinc-500 px-1">
              订单记录 ({orders.length})
            </h3>
            {orders.length === 0 ? (
              <div className="bg-white border border-zinc-200 rounded-2xl p-6 text-center text-xs text-zinc-400">
                暂无下单记录，去商城挑点东西吧
              </div>
            ) : (
              orders.map((ord) => (
                <div
                  key={ord.id}
                  className="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-2 shadow-xs"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-zinc-900 flex items-center gap-1">
                      <PackageCheck className="w-3.5 h-3.5 text-emerald-500" />
                      {ord.mode === 'char_gift_to_user'
                        ? `${activeCharacter.name} 从商城买给你的礼物`
                        : ord.mode === 'gift_for_char'
                        ? `送给 ${activeCharacter.name}`
                        : ord.mode === 'char_pay'
                        ? `请 ${activeCharacter.name} 代付`
                        : '商城订单'}
                    </span>
                    <span className="text-[11px] text-zinc-500">
                      {ord.status === 'paid_by_char'
                        ? `${activeCharacter.name} 已代付`
                        : ord.status === 'waiting_char_pay'
                        ? '待对方回复确认'
                        : '已扣款 · 备货中'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs text-zinc-900 font-bold truncate">
                      {ord.productName} × {ord.quantity}
                    </div>
                    <span className="text-xs font-extrabold text-zinc-900 tabular-nums shrink-0">
                      ¥{(ord.price * ord.quantity).toFixed(2)}
                    </span>
                  </div>
                  <div className="rounded-xl bg-zinc-50 border border-zinc-200/80 px-2.5 py-2 flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-0.5 text-[11px]">
                      <div className="font-bold text-zinc-800 truncate">
                        收货人：{ord.address.recipient} · {ord.address.phone}
                      </div>
                      <div className="text-zinc-500 break-words leading-snug">
                        收货地址：{ord.address.districtName} {ord.address.streetDetail}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleStartEditOrderAddress(ord)}
                      className="px-2 py-1 rounded-lg bg-white hover:bg-zinc-100 border border-zinc-200 text-[10.5px] font-bold text-zinc-700 inline-flex items-center gap-1 shrink-0"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>改地址</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {navTab === 'cart' && (
        <div className="flex-1 flex flex-col overflow-hidden bg-[#F7F8FA]">
          <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5 phone-scroll">
            {cartItems.length === 0 ? (
              <div className="bg-white border border-zinc-200 rounded-2xl p-8 text-center text-xs text-zinc-400">
                购物车还是空的，去商城逛逛吧
              </div>
            ) : (
              cartItems.map(({ product, qty }) => (
                <div
                  key={product.id}
                  className="bg-white border border-zinc-200 rounded-2xl p-3 flex items-center gap-3 shadow-xs"
                >
                  <ProductPhoto
                    imageUrl={product.imageUrl}
                    alt={product.name}
                    productId={product.id}
                    shape={product.shape}
                    tagLabel={product.tagLabel}
                    accentColor={product.accentColor}
                    bgTint={product.bgTint}
                    className="w-16 h-16 rounded-xl shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-zinc-900 truncate">
                      {product.name}
                    </div>
                    <div className="text-xs font-extrabold text-zinc-600 tabular-nums mt-1">
                      ¥{product.price.toFixed(2)} × {qty}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="移出购物车"
                    onClick={() =>
                      onUpdateCart(cart.filter((c) => c.productId !== product.id))
                    }
                    className="p-2 text-zinc-400 hover:text-rose-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>

          {cartItems.length > 0 && (
            <div className="bg-white border-t border-zinc-200 p-3 flex items-center justify-between gap-3 shrink-0">
              <div>
                <div className="text-[11px] text-zinc-400">虚拟合计</div>
                <div className="text-base font-extrabold text-zinc-900 tabular-nums">
                  ¥{cartTotal.toFixed(2)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPaySheetMode({ kind: 'cart' })}
                className="h-10 px-5 rounded-full bg-zinc-900 text-white text-xs font-extrabold"
              >
                去付款 ({cartItems.length})
              </button>
            </div>
          )}
        </div>
      )}

      {navTab === 'my_shop' && (
        <MyShopView
          shopState={shopState}
          gpsLocation={gpsLocation}
          defaultAddress={currentAddress}
          onUpdateShopState={handleUpdateShopState}
          onSellerIncome={(amount, title, subtitle) => {
            onSellerIncome?.(amount, title, subtitle);
          }}
          onOpenCatalogProduct={(catalogId) => {
            const matched = SHOP_CATALOG.find((p) => p.id === catalogId);
            if (!matched) {
              showToast('未找到对应的商城商品');
              return;
            }
            setNavTab('mall');
            setSelectedProduct(matched);
          }}
          onShowToast={showToast}
        />
      )}

      {navTab === 'messages' && (
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5 phone-scroll bg-[#F7F8FA]">
          {/* Active Store Conversations */}
          {Object.keys(storeChatByShop).length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-bold text-zinc-500 px-1">近期店家消息</div>
              {Object.entries(storeChatByShop).map(([sName, msgs]) => {
                const last = msgs[msgs.length - 1];
                return (
                  <button
                    key={sName}
                    type="button"
                    onClick={() => openStoreModal(sName, undefined, 'chat')}
                    className="w-full bg-white border border-zinc-200 rounded-2xl p-3 flex items-center gap-3 text-left hover:border-zinc-400 transition-colors shadow-2xs"
                  >
                    <div className="w-11 h-11 rounded-full bg-zinc-200 border border-zinc-300/70 text-zinc-800 font-extrabold text-sm flex items-center justify-center shrink-0">
                      {sName.slice(0, 1)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-zinc-900 truncate">{sName}</span>
                        <span className="text-[10px] text-zinc-500 font-bold shrink-0">在线中</span>
                      </div>
                      <p className="text-[11px] text-zinc-500 truncate mt-0.5">
                        {last?.text || '点击继续咨询店家'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* My Shop Buyer Messages shortcut */}
          <div className="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-2 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-zinc-900">我的小铺 · 买家消息</span>
              <button
                type="button"
                onClick={() => setNavTab('my_shop')}
                className="text-[11px] font-bold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 px-2 py-0.5 rounded-lg"
              >
                去查看 ({shopState.inquiries.length})
              </button>
            </div>
            {shopState.inquiries.length === 0 ? (
              <p className="text-[11px] text-zinc-400">暂无买家私信，去「我的小铺」上架商品就会收到买家消息。</p>
            ) : (
              shopState.inquiries.slice(0, 3).map((inq) => (
                <button
                  key={inq.id}
                  type="button"
                  onClick={() => setNavTab('my_shop')}
                  className="w-full rounded-xl bg-zinc-50 border border-zinc-200/70 px-3 py-2 text-left flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-bold text-zinc-900 truncate">{inq.buyerAlias}</div>
                    <div className="text-[10.5px] text-zinc-500 truncate">
                      {inq.messages[inq.messages.length - 1]?.text || inq.productTitle}
                    </div>
                  </div>
                  {inq.unread && <span className="w-2 h-2 rounded-full bg-zinc-400 shrink-0" />}
                </button>
              ))
            )}
          </div>

          {/* Recommended stores to chat directly */}
          <div className="space-y-2">
            <div className="text-[11px] font-bold text-zinc-500 px-1">推荐商家小铺 · 点击发起消息</div>
            {Array.from(new Set(SHOP_CATALOG.map((p) => p.shopName)))
              .map((sName) => {
                const sample = SHOP_CATALOG.find((p) => p.shopName === sName);
                const funAvatar = getShopFunAvatar(sName);
                return (
                  <button
                    key={sName}
                    type="button"
                    onClick={() => openStoreModal(sName, sample, 'chat')}
                    className="w-full bg-white border border-zinc-200 rounded-2xl p-3 flex items-center gap-3 text-left hover:border-zinc-400 transition-colors shadow-2xs"
                  >
                    <div
                      style={{ backgroundColor: funAvatar.bgTint }}
                      className="w-10 h-10 rounded-full border border-zinc-200 overflow-hidden shrink-0"
                    >
                      <img
                        src={funAvatar.avatarUrl}
                        alt={`${sName} 店主头像`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-extrabold text-zinc-900 truncate">{sName}</span>
                        <span className="inline-flex items-center gap-1 text-[9.5px] font-bold text-emerald-600 shrink-0">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          在线
                        </span>
                      </div>
                      <div className="text-[10.5px] text-zinc-500 truncate mt-0.5">
                        热卖中：{sample?.name || '店内精选好物'}
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-zinc-100 text-[10.5px] font-bold text-zinc-700 shrink-0">
                      消息
                    </span>
                  </button>
                );
              })}
          </div>
        </div>
      )}

      {navTab === 'mine' && (
        <BuyerProfileView
          orders={orders}
          sellerOrders={shopState.orders}
          addresses={addresses}
          profile={buyerProfile}
          orderExtras={buyerOrderExtras}
          reviews={buyerReviews}
          onUpdateProfile={onUpdateBuyerProfile}
          onUpdateOrderExtras={onUpdateBuyerOrderExtras}
          onUpdateOrderAddress={onUpdateOrderAddress}
          onUpdateReviews={onUpdateBuyerReviews}
          onGoToMyShop={() => setNavTab('my_shop')}
          onShowToast={showToast}
        />
      )}

      {/* Bottom Tab Bar (底栏：商城 | 地址与单 | 我的小铺 | 消息 | 买家主页) */}
      <div className="bg-white border-t border-zinc-200 grid grid-cols-5 h-14 shrink-0">
        {[
          { id: 'mall' as const, label: '商城', icon: <ShoppingBag className="w-4 h-4" />, badge: 0 },
          { id: 'orders' as const, label: '地址与单', icon: <MapPin className="w-4 h-4" />, badge: 0 },
          {
            id: 'my_shop' as const,
            label: '我的小铺',
            icon: <Store className="w-4 h-4" />,
            badge: unreadShopBadge,
          },
          {
            id: 'messages' as const,
            label: '消息',
            icon: <MessageSquare className="w-4 h-4" />,
            badge: unreadBuyerMessageCount,
          },
          { id: 'mine' as const, label: '买家主页', icon: <User className="w-4 h-4" />, badge: 0 },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setNavTab(tab.id)}
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-bold transition-colors ${
              navTab === tab.id ? 'text-zinc-900' : 'text-zinc-400 hover:text-zinc-700'
            }`}
          >
            <span className="relative">
              {tab.icon}
              {tab.badge > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center leading-none">
                  {tab.badge > 9 ? '9+' : tab.badge}
                </span>
              )}
            </span>
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Product Detail Bottom Sheet */}
      {selectedProduct && currentAddress && (
        <div
          className="absolute inset-0 z-30 bg-black/45 backdrop-blur-xs flex items-end justify-center"
          onClick={() => setSelectedProduct(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-h-[88%] bg-white border-t border-zinc-200 rounded-t-[28px] flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="overflow-y-auto p-4 space-y-3.5 phone-scroll">
              <div className="relative rounded-2xl overflow-hidden border border-zinc-200">
                <ProductPhoto
                  imageUrl={selectedProduct.imageUrl}
                  alt={selectedProduct.name}
                  productId={selectedProduct.id}
                  shape={selectedProduct.shape}
                  tagLabel={selectedProduct.tagLabel}
                  accentColor={selectedProduct.accentColor}
                  bgTint={selectedProduct.bgTint}
                  className="w-full aspect-square"
                />
                <button
                  type="button"
                  onClick={() => setSelectedProduct(null)}
                  className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-black/55 text-white flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-2">
                    <span className="text-xl font-extrabold text-zinc-900 tabular-nums">
                      ¥{selectedProduct.price.toFixed(2)}
                    </span>
                    <span className="text-[11px] font-bold text-zinc-400">
                      明码标价 · 虚拟免运费
                    </span>
                  </div>
                  <span className="text-[11px] text-zinc-400">
                    已售 {selectedProduct.soldCount}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 mt-1.5">
                  <span className="text-[11px] text-zinc-500">
                    {selectedProduct.category} · {selectedProduct.shopName}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const prod = selectedProduct;
                        setSelectedProduct(null);
                        openStoreModal(prod.shopName, prod, 'chat');
                      }}
                      className="px-2 py-0.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-[10.5px] font-bold text-zinc-800 inline-flex items-center gap-1 shrink-0"
                    >
                      <MessageSquare className="w-3 h-3" />
                      <span>消息</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const prod = selectedProduct;
                        setSelectedProduct(null);
                        openStoreModal(prod.shopName, prod, 'items');
                      }}
                      className="px-2 py-0.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-[10.5px] font-bold text-zinc-800 inline-flex items-center gap-1 shrink-0"
                    >
                      <Store className="w-3 h-3" />
                      <span>进店逛逛</span>
                    </button>
                  </div>
                </div>
                <h3 className="text-base font-extrabold text-zinc-900 mt-1">
                  {selectedProduct.name}
                </h3>
                <p className="text-xs text-zinc-600 leading-relaxed mt-1">
                  {selectedProduct.description}
                </p>
              </div>

              {selectedProductReviews.length > 0 && (
                <div className="bg-zinc-50 border border-zinc-200 rounded-2xl p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-zinc-800">商品实拍与评价</span>
                    <span className="text-[10.5px] text-zinc-500">已购买家真实反馈</span>
                  </div>
                  <div className="space-y-2">
                    {selectedProductReviews.map((rv, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl bg-white border border-zinc-200/80 p-2.5 space-y-1.5"
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-zinc-800">{rv.buyer}</span>
                          <span className="text-amber-500">
                            {'★'.repeat(rv.stars)}
                            <span className="text-zinc-300">{'★'.repeat(Math.max(0, 5 - rv.stars))}</span>
                          </span>
                        </div>
                        <p className="text-[11.5px] text-zinc-600 leading-relaxed">{rv.text}</p>
                        <div className="rounded-lg bg-zinc-50 border border-zinc-200/70 px-2 py-1.5 text-[10.5px] text-zinc-600 leading-relaxed">
                          <span className="font-bold text-zinc-800">商家回复：</span>
                          {rv.sellerReply}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="bg-zinc-50 border border-zinc-200 rounded-2xl p-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-zinc-800 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-zinc-500" />
                    收货地址
                  </span>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        handleStartEditAddress(currentAddress);
                        setSelectedProduct(null);
                        setNavTab('orders');
                      }}
                      className="text-zinc-600 font-semibold underline underline-offset-2"
                    >
                      修改当前地址
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedProduct(null);
                        setNavTab('orders');
                      }}
                      className="text-zinc-500 underline underline-offset-2"
                    >
                      切换/新增
                    </button>
                  </div>
                </div>
                <ShippingAddressCard
                  recipient={currentAddress.recipient}
                  phone={currentAddress.phone}
                  districtName={currentAddress.districtName}
                  streetDetail={currentAddress.streetDetail}
                  isGpsSynced={currentAddress.id === 'addr_gps_sync' && !currentAddress.isManualOverride}
                  compact
                />
                {addresses.length > 1 && (
                  <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                    {addresses.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => handleSelectActiveAddress(a.id)}
                        className={`px-2 py-1 rounded-lg text-[10.5px] font-semibold border whitespace-nowrap shrink-0 transition-colors ${
                          a.id === currentAddress.id
                            ? 'bg-zinc-900 text-white border-zinc-900'
                            : 'bg-white text-zinc-600 border-zinc-200 hover:border-zinc-400'
                        }`}
                      >
                        {a.recipient} · {a.districtName}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="p-3 border-t border-zinc-200 bg-white space-y-2 shrink-0">
              {giftableChars.length > 1 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  <span className="text-[10.5px] font-bold text-zinc-500 shrink-0">买给谁：</span>
                  {giftableChars.map((ch) => {
                    const selected = ch.id === giftRecipientChar.id;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => setGiftRecipientId(ch.id)}
                        className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold border whitespace-nowrap shrink-0 transition-colors ${
                          selected
                            ? 'bg-zinc-900 text-white border-zinc-900'
                            : 'bg-zinc-50 text-zinc-600 border-zinc-200 hover:bg-zinc-100'
                        }`}
                      >
                        {ch.name}
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPaySheetMode({
                      kind: 'gift',
                      product: selectedProduct,
                      recipientCharId: giftRecipientChar.id,
                    });
                    setSelectedProduct(null);
                  }}
                  className="h-10 rounded-xl border border-zinc-300 text-zinc-800 text-xs font-bold flex items-center justify-center gap-1 hover:bg-zinc-50"
                >
                  <Gift className="w-3.5 h-3.5" />
                  <span>帮 {giftRecipientChar.name} 买</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onRequestProxyPay(selectedProduct, currentAddress);
                    showToast(`已向 ${activeCharacter.name} 发送代付请求`);
                    setSelectedProduct(null);
                    onGoToChat();
                  }}
                  className="h-10 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1"
                >
                  <HandCoins className="w-3.5 h-3.5" />
                  <span>请 {activeCharacter.name} 代付</span>
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => addToCart(selectedProduct.id)}
                  className="col-span-1 h-10 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-zinc-800 text-xs font-bold flex items-center justify-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>加购</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPaySheetMode({ kind: 'self_single', product: selectedProduct });
                    setSelectedProduct(null);
                  }}
                  className="col-span-2 h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-extrabold"
                >
                  立即购买（¥{selectedProduct.price.toFixed(2)}）
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {paySheetMode && currentAddress && (
        <PaymentTicketModal
          mode="transfer"
          recipientName={
            paySheetMode.kind === 'gift'
              ? `送给 ${
                  giftableChars.find((c) => c.id === paySheetMode.recipientCharId)?.name ||
                  giftRecipientChar.name
                } · 虚拟商城`
              : '虚拟商城订单'
          }
          balance={walletBalance}
          familyCardBound={Boolean(familyCard?.bound)}
          familyCardRemaining={
            familyCard
              ? Math.max(0, familyCard.monthlyLimit - familyCard.monthlySpent)
              : 0
          }
          familyCardOwnerName={activeCharacter.nickname || activeCharacter.name}
          extraCards={extraCards}
          onAddExtraCard={onAddExtraCard}
          initialAmount={
            paySheetMode.kind === 'cart'
              ? cartTotal
              : paySheetMode.product?.price || 0
          }
          initialNote={
            paySheetMode.kind === 'cart'
              ? `商城结算 ${cartItems.length} 件商品`
              : paySheetMode.product?.name || '商品购买'
          }
          skipAmountStep
          onClose={() => setPaySheetMode(null)}
          onConfirm={(_payload, usedFamilyCard, chosenCardLabel) => {
            const snapshotMode = paySheetMode;
            const snapshotAddr = currentAddress;
            const snapshotCart = [...cartItems];
            const snapshotCartTotal = cartTotal;
            const payViaLabel = usedFamilyCard
              ? `${activeCharacter.name} 的亲属卡已买单`
              : chosenCardLabel
              ? `${chosenCardLabel}已扣款`
              : '已从钱包扣款';

            setPaySheetMode(null);
            if (swipeTimerRef.current) window.clearTimeout(swipeTimerRef.current);
            if (swipeDoneTimerRef.current) window.clearTimeout(swipeDoneTimerRef.current);
            setCardSwipeAnim(null);

            const etaDays = 2 + Math.floor(Math.random() * 3);
            if (snapshotMode.kind === 'cart') {
              onSelfPurchase(snapshotCart, snapshotAddr, usedFamilyCard);
              showToast(`${payViaLabel} ¥${snapshotCartTotal.toFixed(2)}，预计 ${etaDays} 天内送达 ${snapshotAddr.districtName}`);
              onUpdateCart([]);
            } else if (snapshotMode.kind === 'self_single' && snapshotMode.product) {
              onSelfPurchase([{ product: snapshotMode.product, qty: 1 }], snapshotAddr, usedFamilyCard);
              showToast(
                `${payViaLabel} ¥${snapshotMode.product.price.toFixed(2)}，预计 ${etaDays} 天内送达 ${snapshotAddr.districtName}`
              );
            } else if (snapshotMode.kind === 'gift' && snapshotMode.product) {
              const targetId = snapshotMode.recipientCharId || giftRecipientChar.id;
              const targetName =
                giftableChars.find((c) => c.id === targetId)?.name || giftRecipientChar.name;
              onGiftToCharacter(snapshotMode.product, snapshotAddr, usedFamilyCard, targetId);
              showToast(
                `${payViaLabel} ¥${snapshotMode.product.price.toFixed(2)}，送给 ${targetName} 的礼物已发到微信对话`
              );
            }
          }}
        />
      )}

      {/* Store Detail Modal (浅灰买家消息与门店面板 / 混合星级网名口碑 / 零重复商品图) */}
      {activeStoreName && currentAddress && (
        <div
          onClick={() => setActiveStoreName(null)}
          className="absolute inset-0 z-40 bg-black/50 backdrop-blur-xs flex items-end justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full h-[88%] bg-white rounded-t-[28px] border-t border-zinc-200 flex flex-col overflow-hidden shadow-2xl"
          >
            {/* Light Gray Store Banner Header */}
            <div className="px-4 py-3.5 bg-zinc-100 border-b border-zinc-200 text-zinc-900">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    style={{ backgroundColor: getShopFunAvatar(activeStoreName).bgTint }}
                    className="relative w-12 h-12 rounded-full border-2 border-white flex items-center justify-center shrink-0 shadow-xs"
                  >
                    <img
                      src={getShopFunAvatar(activeStoreName).avatarUrl}
                      alt={`${activeStoreName} 店主头像`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full rounded-full object-cover"
                    />
                    <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="px-1.5 py-0.5 rounded bg-zinc-200 text-zinc-800 text-[9px] font-black tracking-wide shrink-0">
                        优选
                      </span>
                      <h3 className="text-sm font-extrabold text-zinc-900 truncate">{activeStoreName}</h3>
                    </div>
                    <div className="text-[10.5px] text-zinc-600 flex items-center gap-1.5 mt-0.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
                      <span className="truncate">{activeStoreMetrics.onlineText}</span>
                    </div>
                    <div className="text-[10px] text-zinc-500 flex items-center gap-2 mt-0.5 tabular-nums">
                      <span>★ {activeStoreMetrics.rating}</span>
                      <span>· 粉丝 {activeStoreMetrics.followers}</span>
                      <span>· 已售 {activeStoreMetrics.paidBuyers}</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveStoreName(null)}
                  className="p-1.5 rounded-full bg-zinc-200 hover:bg-zinc-300 text-zinc-700 shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="px-3 pt-2 pb-1.5 grid grid-cols-3 gap-1.5 border-b border-zinc-100 shrink-0 bg-white">
              {[
                { id: 'items' as const, label: `店铺商品 (${activeStoreProducts.length})` },
                { id: 'chat' as const, label: '消息' },
                { id: 'reviews' as const, label: '评价口碑' },
              ].map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    setStoreTab(st.id);
                    if (st.id === 'chat' && activeStoreName) {
                      setUnreadStoreChats((prev) => {
                        if (!prev[activeStoreName]) return prev;
                        const copy = { ...prev };
                        delete copy[activeStoreName];
                        return copy;
                      });
                    }
                  }}
                  className={`py-1.5 rounded-xl text-[11px] font-bold transition-colors ${
                    storeTab === st.id
                      ? 'bg-zinc-200 text-zinc-900'
                      : 'bg-zinc-100/70 text-zinc-500 hover:bg-zinc-100'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            {storeTab === 'items' && (
              <div className="flex-1 overflow-y-auto p-3 grid grid-cols-2 gap-2.5 phone-scroll bg-[#F7F8FA] content-start">
                {activeStoreProducts.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveStoreName(null);
                      setSelectedProduct(item);
                    }}
                    className="group relative aspect-square bg-white border border-zinc-200 rounded-2xl overflow-hidden text-left hover:border-zinc-400 transition-colors shadow-2xs"
                  >
                    <ProductPhoto
                      imageUrl={item.imageUrl}
                      alt={item.name}
                      productId={item.id}
                      shape={item.shape}
                      tagLabel={item.tagLabel}
                      accentColor={item.accentColor}
                      bgTint={item.bgTint}
                      className="w-full h-full"
                    />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/82 via-black/48 to-transparent pt-8 pb-2 px-2.5">
                      <div className="text-[11.5px] font-bold text-white truncate leading-tight">
                        {item.name}
                      </div>
                      <div className="flex items-baseline justify-between mt-0.5 gap-1">
                        <span className="text-xs font-extrabold text-white tabular-nums">
                          ¥{item.price.toFixed(2)}
                        </span>
                        <span className="text-[9.5px] text-white/75 shrink-0">
                          已售 {item.soldCount}
                        </span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {storeTab === 'chat' && (
              <div className="flex-1 flex flex-col overflow-hidden bg-[#F7F8FA]">
                <div className="px-3 py-2 bg-zinc-100/90 border-b border-zinc-200 flex items-center justify-between text-[11px] text-zinc-600">
                  <span className="truncate">
                    当前咨询：{(storeChatProduct || activeStoreProducts[0])?.name}（¥
                    {(storeChatProduct || activeStoreProducts[0])?.price.toFixed(2)}）
                  </span>
                  <span className="text-zinc-600 font-bold shrink-0">在线客服</span>
                </div>
                <div className="flex-1 overflow-y-auto p-3 space-y-2.5 phone-scroll">
                  <div className="flex justify-start">
                    <div className="max-w-[85%] px-3 py-2 rounded-2xl rounded-tl-sm bg-zinc-100 border border-zinc-200 text-xs text-zinc-800 space-y-1.5">
                      <div>
                        欢迎咨询「{activeStoreName}」。请直接说明您需要了解的商品、规格、发货时效或心理价位，为您直接推荐合适现货。
                      </div>
                    </div>
                  </div>
                  {(storeChatByShop[activeStoreName] || []).map((m, idx) => {
                    const matched = SHOP_CATALOG.find((p) => p.id === m.productId) || activeStoreProducts[0];
                    const recProducts = (m.recommendedProductIds || [])
                      .map((rid) => SHOP_CATALOG.find((p) => p.id === rid))
                      .filter((p): p is ShopProduct => Boolean(p));
                    return (
                      <div key={idx} className={`flex ${m.sender === 'buyer' ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`max-w-[86%] px-3 py-2 rounded-2xl text-xs space-y-2 ${
                            m.sender === 'buyer'
                              ? 'bg-zinc-200 text-zinc-900 border border-zinc-300/70 rounded-tr-sm'
                              : 'bg-zinc-100 border border-zinc-200 text-zinc-800 rounded-tl-sm'
                          }`}
                        >
                          <div className="leading-relaxed">{m.text}</div>
                          {typeof m.agreedPrice === 'number' && matched && (
                            <button
                              type="button"
                              onClick={() => {
                                const discountedProd: ShopProduct = {
                                  ...matched,
                                  price: m.agreedPrice!,
                                };
                                setActiveStoreName(null);
                                setPaySheetMode({ kind: 'self_single', product: discountedProd });
                              }}
                              className="w-full py-1.5 px-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-[11px] font-extrabold"
                            >
                              按协商价 ¥{m.agreedPrice.toFixed(2)} 立即下单
                            </button>
                          )}
                          {m.sender === 'seller' && recProducts.length > 0 && (
                            <div className="space-y-1.5 pt-1 border-t border-zinc-100">
                              <div className="text-[10px] font-bold text-zinc-500">店内推荐现货</div>
                              {recProducts.map((rp) => (
                                <div
                                  key={rp.id}
                                  className="rounded-xl bg-zinc-50 border border-zinc-200 p-1.5 flex items-center gap-2"
                                >
                                  <ProductPhoto
                                    imageUrl={rp.imageUrl}
                                    alt={rp.name}
                                    productId={rp.id}
                                    shape={rp.shape}
                                    tagLabel={rp.tagLabel}
                                    accentColor={rp.accentColor}
                                    bgTint={rp.bgTint}
                                    className="w-10 h-10 rounded-lg border border-zinc-200 shrink-0"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="text-[11px] font-bold text-zinc-900 truncate">{rp.name}</div>
                                    <div className="text-[10.5px] font-extrabold text-zinc-700 tabular-nums">
                                      ¥{rp.price.toFixed(2)}
                                    </div>
                                  </div>
                                  <div className="flex flex-col gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActiveStoreName(null);
                                        setSelectedProduct(rp);
                                      }}
                                      className="px-2 py-0.5 rounded-md bg-zinc-200 hover:bg-zinc-300 text-zinc-800 text-[10px] font-bold"
                                    >
                                      看详情
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => addToCart(rp.id)}
                                      className="px-2 py-0.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-white text-[10px] font-bold"
                                    >
                                      加购
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <form onSubmit={handleSendStoreChat} className="p-2.5 bg-white border-t border-zinc-200 flex items-center gap-2">
                  <input
                    type="text"
                    value={storeChatInput}
                    onChange={(e) => setStoreChatInput(e.target.value)}
                    placeholder="问规格、发货或预算（例：推荐礼物 / 能便宜点吗 35）"
                    className="flex-1 h-9 px-3 rounded-xl bg-zinc-100 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
                  />
                  <button
                    type="submit"
                    disabled={!storeChatInput.trim()}
                    className="h-9 px-3.5 rounded-xl bg-zinc-200 hover:bg-zinc-300 disabled:opacity-40 text-zinc-900 text-xs font-bold shrink-0"
                  >
                    发送
                  </button>
                </form>
              </div>
            )}

            {storeTab === 'reviews' && (
              <div className="flex-1 overflow-y-auto p-3 space-y-2 phone-scroll bg-[#F7F8FA]">
                <div className="bg-white border border-zinc-200 rounded-2xl px-3.5 py-2.5 flex items-center justify-between text-xs">
                  <span className="font-bold text-zinc-700">综合买家评分</span>
                  <span className="font-extrabold text-zinc-900 tabular-nums">
                    ★ {activeStoreMetrics.rating} / 5.0
                  </span>
                </div>
                {activeStoreReviews.map((rv, i) => (
                  <div key={i} className="bg-white border border-zinc-200 rounded-2xl p-3 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-zinc-800">{rv.buyer}</span>
                      <span className="text-amber-500">
                        {'★'.repeat(rv.stars)}
                        <span className="text-zinc-300">{'★'.repeat(Math.max(0, 5 - rv.stars))}</span>
                      </span>
                    </div>
                    <p className="text-xs text-zinc-600 leading-relaxed">{rv.text}</p>
                    <div className="rounded-xl bg-zinc-50 border border-zinc-200/80 px-2.5 py-1.5 text-[11px] text-zinc-600 leading-relaxed">
                      <span className="font-bold text-zinc-800">{activeStoreName} 回复：</span>
                      {rv.sellerReply}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* NFC Reader Machine + Contactless Card Tap Animation */}
      {cardSwipeAnim && (
        <div className="absolute inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-5">
          <div className="w-full max-w-[300px] rounded-[28px] bg-white border border-zinc-200 p-5 shadow-2xl text-center space-y-4">
            <PosCardTerminalStage
              amount={cardSwipeAnim.amount}
              phase={cardSwipeAnim.phase === 'done' ? 'success' : 'tapping'}
              cardLabel={cardSwipeAnim.cardLabel}
              variant="blue"
            />
            {cardSwipeAnim.phase === 'waiting' ? (
              <div className="space-y-1">
                <div className="text-sm font-extrabold text-zinc-900">
                  卡片已贴放 NFC 感应读卡机…
                </div>
                <div className="text-[11px] text-zinc-500">
                  正在感应扣款，请稍候
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setCardSwipeAnim(null)}
                className="w-full h-10 rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-extrabold"
              >
                完成
              </button>
            )}
          </div>
        </div>
      )}
      {/* Edit Order Shipping Address Modal */}
      {editingOrderTarget && (
        <div
          onClick={() => setEditingOrderTarget(null)}
          className="absolute inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[330px] rounded-[24px] bg-white border border-zinc-200 p-4 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold text-zinc-900">修改订单收货地址</span>
              <button type="button" onClick={() => setEditingOrderTarget(null)}>
                <X className="w-4 h-4 text-zinc-400" />
              </button>
            </div>
            <div className="text-[11px] text-zinc-500 truncate">
              商品：{editingOrderTarget.productName} × {editingOrderTarget.quantity}
            </div>

            {addresses.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-zinc-500">快速选用已存收货地址</div>
                <div className="max-h-28 overflow-y-auto space-y-1 pr-0.5">
                  {addresses.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() =>
                        handleSaveOrderAddress({
                          ...a,
                          isManualOverride: true,
                        })
                      }
                      className="w-full text-left px-2.5 py-2 rounded-xl border border-zinc-200 hover:border-zinc-900 hover:bg-zinc-50 text-[11px] transition-colors"
                    >
                      <div className="font-bold text-zinc-900 truncate">
                        {a.recipient} · {a.phone}
                      </div>
                      <div className="text-zinc-500 truncate">
                        {a.districtName} {a.streetDetail}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2 pt-1 border-t border-zinc-100">
              <div className="text-[11px] font-bold text-zinc-500">或直接编辑本单收货地址</div>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  value={orderAddrRecipient}
                  onChange={(e) => setOrderAddrRecipient(e.target.value)}
                  placeholder="收件人"
                  className="w-full px-2.5 py-2 text-xs bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-900"
                />
                <input
                  type="text"
                  value={orderAddrPhone}
                  onChange={(e) => setOrderAddrPhone(e.target.value)}
                  placeholder="联系电话"
                  className="w-full px-2.5 py-2 text-xs bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-900"
                />
              </div>
              <input
                type="text"
                value={orderAddrDistrict}
                onChange={(e) => setOrderAddrDistrict(e.target.value)}
                placeholder="城市/区/街道片区"
                className="w-full px-2.5 py-2 text-xs bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-900"
              />
              <input
                type="text"
                value={orderAddrStreet}
                onChange={(e) => setOrderAddrStreet(e.target.value)}
                placeholder="详细地址与门牌"
                className="w-full px-2.5 py-2 text-xs bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-900"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setEditingOrderTarget(null)}
                className="h-9 rounded-xl bg-zinc-100 text-zinc-700 text-xs font-bold"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => handleSaveOrderAddress()}
                className="h-9 rounded-xl bg-zinc-900 text-white text-xs font-extrabold"
              >
                保存收货地址
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
