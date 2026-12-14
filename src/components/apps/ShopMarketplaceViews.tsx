import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Eye,
  Heart,
  Link2,
  MapPin,
  MessageSquare,
  Package,
  Pencil,
  Plus,
  ReceiptText,
  Search,
  Send,
  Star,
  Store,
  Trash2,
  Truck,
  Upload,
  X,
} from 'lucide-react';
import { SHOP_CATALOG, SHOP_CATEGORIES, ShopProduct } from '../../data/shopCatalog';
import {
  BuyerOrderExtra,
  BuyerProfile,
  BuyerReview,
  ChatReceiptCard,
  MyShopState,
  NegotiatedOrderSheet,
  SellerInquiry,
  SellerOrder,
  SellerProduct,
  SellerReview,
  ShopAddress,
  ShopOrder,
  UserLocationSnapshot,
} from '../../types';
import { compressImageFile } from '../../utils/imageCompress';
import {
  loadProtectedBuyerOrderExtras,
  loadProtectedBuyerProfile,
  loadProtectedBuyerReviews,
  loadProtectedMyShopState,
  saveProtectedBuyerOrderExtras,
  saveProtectedBuyerProfile,
  saveProtectedBuyerReviews,
  saveProtectedMyShopState,
} from '../../utils/storage';
import { AvatarImg } from '../AvatarImg';

export type {
  BuyerOrderExtra,
  BuyerProfile,
  BuyerReview,
  ChatReceiptCard,
  MyShopState,
  SellerInquiry,
  SellerOrder,
  SellerProduct,
  SellerReview,
};

const ANON_SELLER_NAMES = [
  '匿名掌柜 · 雾岛杂货',
  '匿名卖家 · 南街手作',
  '匿名店主 · 晚风选物',
  '匿名卖家 · 白瓷小馆',
  '匿名掌柜 · 拾光仓',
  '匿名店主 · 晴日角落',
  '匿名卖家 · 浅巷百货',
  '匿名掌柜 · 纸鹤邮局',
  '匿名店主 · 旧木书屋',
  '匿名卖家 · 柠檬汽水铺',
  '匿名掌柜 · 星野集市',
  '匿名卖家 · 青苔生活馆',
];

const ANON_BUYER_NAMES = [
  '匿名买家',
  '白桃乌龙',
  '困困小熊',
  '橘子汽水',
  '芝士不加冰',
  '晚风散步中',
  '半糖去冰少奶',
  '路过的云朵',
  '奶油汽水糖',
  '今天也要早睡',
  '熬夜冠军选手',
  '可乐加双份冰',
  '旧街小猫控',
  '抹茶奶盖加倍',
];

const RANDOM_SURNAMES = ['林', '陈', '周', '黄', '吴', '许', '沈', '徐', '郑', '宋', '陆', '顾', '苏', '唐'];
const RANDOM_GIVEN = ['安安', '子墨', '念念', '知夏', '清晏', '星河', '嘉禾', '语桐', '明轩', '一诺', '思远', '晚晴'];

export function generateRandomRecipient(): { name: string; phone: string } {
  const s = RANDOM_SURNAMES[Math.floor(Math.random() * RANDOM_SURNAMES.length)];
  const g = RANDOM_GIVEN[Math.floor(Math.random() * RANDOM_GIVEN.length)];
  const mid = String(1000 + Math.floor(Math.random() * 9000));
  const tail = String(1000 + Math.floor(Math.random() * 9000));
  const prefixes = ['138', '139', '150', '158', '186', '188', '177'];
  const p = prefixes[Math.floor(Math.random() * prefixes.length)];
  return { name: `${s}${g}`, phone: `${p}${mid}${tail}` };
}

function buildUniqueSellerReply(
  productName: string,
  ratingLabel: '好评' | '中评' | '差评',
  stars: number,
  comment: string,
  usedAliases: string[],
  usedReplies: string[] = []
): { sellerAlias: string; sellerReply: string } {
  const available = ANON_SELLER_NAMES.filter((n) => !usedAliases.includes(n));
  const pool = available.length > 0 ? available : ANON_SELLER_NAMES;
  const sellerAlias = pool[Math.floor(Math.random() * pool.length)];
  const snippet = comment.trim().slice(0, 12);

  let templates: string[];
  if (ratingLabel === '好评' || stars >= 4) {
    templates = [
      `非常感谢亲的${stars}星好评！听到你对「${productName}」满意我们超开心，下次再来小店逛逛呀～`,
      `谢谢宝子的用心反馈${snippet ? `（「${snippet}」）` : ''}！每一件「${productName}」都是核验打包后寄出的，祝天天开心！`,
      `收到你的五星鼓励啦！「${productName}」能合你心意就是最大的动力，有任何需要随时私信我们～`,
      `哇谢谢青睐～看你喜欢「${productName}」我们也跟着嘴角上扬，记得关注店铺看下一波上新哦！`,
      `看到这句夸奖仓库小伙伴干劲都足了！「${productName}」后续日常用有任何小问题都能随时敲店主！`,
      `太开心「${productName}」能顺利送到你手上${snippet ? `，特别是看到你说「${snippet}」` : ''}，愿小物件每天带来好心情～`,
      `感恩遇到懂货的买家～这批「${productName}」选品时花了不少心思，以后还会继续挑高颜值好物！`,
      `多谢晒单好评！「${productName}」搭配本店同系列小物一起用也很出彩，欢迎随时回来看看～`,
    ];
  } else if (ratingLabel === '中评' || stars === 3) {
    templates = [
      `感谢亲对「${productName}」的真实评价，我们会认真记录你的建议并继续改进包装与细节！`,
      `谢谢反馈～「${productName}」若使用上有任何小疑问都可以私信我们，帮你排查处理。`,
      `收到中肯建议了！「${productName}」这一批的说明与防护垫我们会立刻复盘完善。`,
      `多谢如实说出使用感受，哪怕只有三颗星也是我们优化「${productName}」的重要参考！`,
    ];
  } else {
    templates = [
      `非常抱歉这次「${productName}」没能让你满意，你的意见已第一时间反馈给仓库，后续一定做得更好！`,
      `对不起给你带来了不太好的体验，感谢直率指正，我们会立刻复查「${productName}」的品控。`,
      `抱歉让你对「${productName}」失望了${snippet ? `（关于「${snippet}」）` : ''}，欢迎私聊沟通补发或售后方案。`,
    ];
  }

  const unused = templates.filter((t) => !usedReplies.includes(t));
  if (unused.length > 0) {
    return { sellerAlias, sellerReply: unused[Math.floor(Math.random() * unused.length)] };
  }
  const fallback = templates[Math.floor(Math.random() * templates.length)];
  const uniqueSuffix = `（回执码 #${String(Date.now()).slice(-4)}）`;
  return { sellerAlias, sellerReply: `${fallback}${uniqueSuffix}` };
}

const BUYER_INQUIRY_TEMPLATES = [
  (p: SellerProduct) => `老板你好～请问「${p.title}」现在还有现货吗？拍下大概多久可以发货呀？`,
  (p: SellerProduct) => `想问一下「${p.title}」的具体规格和尺寸是多少呢？平时用会不会偏大？`,
  (p: SellerProduct) => `你好！「${p.title}」支持货到付款吗？包装会不会压坏呀？`,
  (p: SellerProduct) => `刚刚收藏了你家的「${p.title}」，看着质感好好！请问今天下单明天能发出吗？`,
  (p: SellerProduct) => `请问「${p.title}」实物和照片颜色一样吗？还有多少库存呀，想囤两件～`,
];

const BUYER_FOLLOWUP_REPLIES = [
  '好的明白啦！谢谢老板耐心回复，我这就去看看下单～',
  '太好了有现货！那我放心拍了，麻烦帮我仔细打包一下哦！',
  '了解了解，尺寸刚好合适，谢谢店主！',
  '收到～发货这么快，好评预定！',
];

const BUYER_REVIEWS_5_STAR: Array<(title: string) => string> = [
  (t) => `刚拆完包裹，${t}比我想象中更有分量，颜色也没色差，直接留着自用`,
  (t) => `包装得超严实，里外包了两层泡泡纸，${t}完全没压到，老板很细心`,
  (t) => `出货速度很快欸，昨天才拍今天就到了，${t}细节做工很干净`,
  (t) => `观望好几天才入手的${t}，拿到手瞬间觉得值了，朋友看到还问链接`,
  (t) => `老板回消息超温柔又有耐心，问了一堆尺寸都认真答，${t}也很合心意`,
  (t) => `第二次来逛这间小铺啦，${t}品质一样稳，已经把店铺加收藏`,
  (t) => `收到${t}打开闻着没异味，摆在桌上质感直接拉满，满分推荐`,
  (t) => `本来还担心实物跟照片不一样，结果${t}本人更好看，光线底下很绝`,
  (t) => `CP值超高！这个价位买到这种质感的${t}真的很惊喜`,
  (t) => `买来送室友的小礼物，她看到${t}超开心，下次有上新再来`,
  (t) => `电子收据直接发在聊天室很清楚，${t}试了一下完全顺手`,
  (t) => `超快就收到啦～${t}摸起来手感很舒服，今天心情都被治愈了`,
  (t) => `随便滑到的宝藏小铺，${t}没有多余线头或瑕疵，推推`,
  (t) => `尺寸跟描述的一模一样，放进包包刚刚好，${t}很实用`,
  (t) => `货到付款很方便，取货马上拆开检查，${t}完好无缺给五星`,
  (t) => `连外箱都贴得整整齐齐的，感觉得到店主很用心在顾店，${t}大爱`,
];

const BUYER_REVIEWS_4_STAR: Array<(title: string) => string> = [
  (t) => `${t}整体很不错，颜色比照片略微深一点点，但还是耐看的`,
  (t) => `实物蛮好用的，就是外盒边角物流有点微压，里面${t}没问题，给四星鼓励`,
  (t) => `${t}质感对得起价格，希望之后能多出几个颜色可以挑`,
  (t) => `用起来蛮顺手，尺寸比预想稍微小巧一些，但日常够用啦`,
  (t) => `出货挺快的，${t}本人可爱，少一星怕老板骄傲哈哈`,
];

const BUYER_REVIEWS_3_STAR: Array<(title: string) => string> = [
  (t) => `${t}中规中矩，日常堪用，包装可以再加强一点会更好`,
  (t) => `还可以，跟心里预期差不多，没有特别惊艳但也没踩雷`,
];

const BUYER_REVIEWS_LOW: Array<(title: string) => string> = [
  (t) => `${t}有一点点小刮痕，虽然不影响使用但稍微可惜`,
];

function generateDiverseBuyerReview(
  title: string,
  recentComments: string[]
): { stars: number; comment: string } {
  // Mostly 5 stars (~82%), some 4 stars (~13%), rare 3 stars (~4%), very rare 2 stars (~1%)
  const roll = Math.random();
  const stars = roll < 0.82 ? 5 : roll < 0.95 ? 4 : roll < 0.99 ? 3 : 2;
  const pool =
    stars === 5
      ? BUYER_REVIEWS_5_STAR
      : stars === 4
      ? BUYER_REVIEWS_4_STAR
      : stars === 3
      ? BUYER_REVIEWS_3_STAR
      : BUYER_REVIEWS_LOW;

  const candidates = pool.map((fn) => fn(title)).filter((c) => !recentComments.includes(c));
  const finalPool = candidates.length > 0 ? candidates : pool.map((fn) => fn(title));
  const comment = finalPool[Math.floor(Math.random() * finalPool.length)];
  return { stars, comment };
}

export function loadMyShopState(): MyShopState {
  return (
    loadProtectedMyShopState() || {
      shopName: '我的小铺',
      shopAvatar: '',
      products: [],
      orders: [],
      inquiries: [],
      reviews: [],
    }
  );
}

export function saveMyShopState(next: MyShopState) {
  saveProtectedMyShopState(next);
}

function formatDateTime(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(
    2,
    '0'
  )}`;
}

const ReceiptBarcodeSvg: React.FC<{ code: string }> = ({ code }) => {
  const clean = (code || 'RC000000').replace(/[^A-Z0-9]/gi, '').padEnd(10, '7');
  const bars: Array<{ x: number; w: number }> = [];
  let cursor = 4;
  for (let i = 0; i < 36; i++) {
    const ch = clean.charCodeAt(i % clean.length);
    const w = ((ch + i * 3) % 3) + 1;
    const gap = ((ch + i) % 2) + 1.5;
    if (cursor + w < 196) {
      bars.push({ x: cursor, w });
    }
    cursor += w + gap;
  }
  return (
    <div className="pt-2 border-t border-dashed border-zinc-200 flex flex-col items-center gap-1">
      <svg viewBox="0 0 200 32" className="w-full h-7 text-zinc-800" aria-label={`条形码 ${code}`}>
        {bars.map((b, idx) => (
          <rect key={idx} x={b.x} y={2} width={b.w} height={26} fill="currentColor" rx={0.4} />
        ))}
      </svg>
      <span className="font-mono text-[10px] tracking-[0.22em] text-zinc-500">{code}</span>
    </div>
  );
};

/* ==================== 1. BUYER PROFILE VIEW (买家主页) ==================== */

interface BuyerProfileViewProps {
  orders: ShopOrder[];
  sellerOrders: SellerOrder[];
  addresses?: ShopAddress[];
  profile?: BuyerProfile;
  orderExtras?: Record<string, BuyerOrderExtra>;
  reviews?: BuyerReview[];
  onUpdateProfile?: (next: BuyerProfile) => void;
  onUpdateOrderExtras?: (
    updater: (prev: Record<string, BuyerOrderExtra>) => Record<string, BuyerOrderExtra>
  ) => void;
  onUpdateOrderAddress?: (orderId: string, nextAddress: ShopAddress) => void;
  onUpdateReviews?: (next: BuyerReview[]) => void;
  onGoToMyShop: () => void;
  onShowToast: (msg: string) => void;
}

export const BuyerProfileView: React.FC<BuyerProfileViewProps> = ({
  orders,
  sellerOrders,
  addresses = [],
  profile: controlledProfile,
  orderExtras: controlledOrderExtras,
  reviews: controlledReviews,
  onUpdateProfile,
  onUpdateOrderExtras,
  onUpdateOrderAddress,
  onUpdateReviews,
  onGoToMyShop,
  onShowToast,
}) => {
  const [localProfile, setLocalProfile] = useState<BuyerProfile>(
    () =>
      controlledProfile ||
      loadProtectedBuyerProfile() || {
        nickname: '我的买家主页',
        avatar: '',
        bio: '喜欢慢慢挑好物的日常收藏家',
      }
  );
  const profile = controlledProfile || localProfile;

  const [editingProfile, setEditingProfile] = useState(false);
  const [draftName, setDraftName] = useState(profile.nickname);
  const [draftAvatar, setDraftAvatar] = useState(profile.avatar);
  const [draftBio, setDraftBio] = useState(profile.bio);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const [subTab, setSubTab] = useState<'to_ship' | 'shipped' | 'to_pickup' | 'received' | 'reviews'>(
    'to_ship'
  );

  const [localOrderExtras, setLocalOrderExtras] = useState<Record<string, BuyerOrderExtra>>(
    () => controlledOrderExtras || loadProtectedBuyerOrderExtras() || {}
  );
  const orderExtras = controlledOrderExtras || localOrderExtras;

  const [localReviews, setLocalReviews] = useState<BuyerReview[]>(
    () => controlledReviews || loadProtectedBuyerReviews() || []
  );
  const reviews = controlledReviews || localReviews;

  const [receiptModal, setReceiptModal] = useState<{
    receiptNo: string;
    productName: string;
    qty: number;
    amount: number;
    paid: boolean;
    paymentMethod: string;
    addressText: string;
    time: number;
  } | null>(null);

  const [reviewDraftOrder, setReviewDraftOrder] = useState<ShopOrder | null>(null);
  const [draftStars, setDraftStars] = useState(5);
  const [draftRatingLabel, setDraftRatingLabel] = useState<'好评' | '中评' | '差评'>('好评');
  const [draftComment, setDraftComment] = useState('');

  const [editingOrderAddr, setEditingOrderAddr] = useState<ShopOrder | null>(null);
  const [orderAddrRec, setOrderAddrRec] = useState('');
  const [orderAddrPhone, setOrderAddrPhone] = useState('');
  const [orderAddrDistrict, setOrderAddrDistrict] = useState('');
  const [orderAddrStreet, setOrderAddrStreet] = useState('');

  const openOrderAddrEditor = (ord: ShopOrder) => {
    setEditingOrderAddr(ord);
    setOrderAddrRec(ord.address.recipient);
    setOrderAddrPhone(ord.address.phone);
    setOrderAddrDistrict(ord.address.districtName);
    setOrderAddrStreet(ord.address.streetDetail);
  };

  const saveOrderAddrEdit = (pickedAddr?: ShopAddress) => {
    if (!editingOrderAddr) return;
    const nextAddress: ShopAddress = pickedAddr || {
      ...editingOrderAddr.address,
      recipient: orderAddrRec.trim() || editingOrderAddr.address.recipient,
      phone: orderAddrPhone.trim() || editingOrderAddr.address.phone,
      districtName: orderAddrDistrict.trim() || editingOrderAddr.address.districtName,
      streetDetail: orderAddrStreet.trim() || editingOrderAddr.address.streetDetail,
      isManualOverride: true,
    };
    onUpdateOrderAddress?.(editingOrderAddr.id, nextAddress);
    setEditingOrderAddr(null);
    onShowToast('订单收货地址已更新');
  };

  const getOrderExtra = (ord: ShopOrder): BuyerOrderExtra => {
    const existing = orderExtras[ord.id];
    if (existing) return existing;
    const isPaid = ord.status === 'paid' || ord.status === 'paid_by_char';
    // Deterministic initial stage: never auto-mutate stage by clock elapsed minutes
    return {
      stage: 'to_ship',
      paid: isPaid,
      paymentMethod: ord.status === 'paid_by_char' ? '亲属卡' : isPaid ? '刷卡支付' : '货到付款',
      receiptNo: `RC${ord.id.slice(-6).toUpperCase()}`,
    };
  };

  const updateOrderExtra = (orderId: string, patch: Partial<BuyerOrderExtra>, base: BuyerOrderExtra) => {
    if (onUpdateOrderExtras) {
      onUpdateOrderExtras((prev) => ({ ...prev, [orderId]: { ...base, ...patch } }));
      return;
    }
    setLocalOrderExtras((prev) => {
      const next = { ...prev, [orderId]: { ...base, ...patch } };
      saveProtectedBuyerOrderExtras(next);
      return next;
    });
  };

  const handleSaveProfile = () => {
    const next: BuyerProfile = {
      nickname: draftName.trim() || '我的买家主页',
      avatar: draftAvatar,
      bio: draftBio.trim() || '喜欢慢慢挑好物的日常收藏家',
    };
    if (onUpdateProfile) {
      onUpdateProfile(next);
    } else {
      setLocalProfile(next);
      saveProtectedBuyerProfile(next);
    }
    setEditingProfile(false);
    onShowToast('买家主页已锁定保存');
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 360, 0.85);
      if (compressed) {
        setDraftAvatar(compressed);
        return;
      }
    } catch {
      // ignore
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setDraftAvatar(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const enrichedOrders = orders.map((ord) => ({ ord, extra: getOrderExtra(ord) }));
  const pendingShopOrders = sellerOrders.filter((o) => o.status === 'to_ship');
  const toShipList = enrichedOrders.filter((x) => x.extra.stage === 'to_ship');
  const shippedList = enrichedOrders.filter((x) => x.extra.stage === 'shipped');
  const toPickupList = enrichedOrders.filter((x) => x.extra.stage === 'to_pickup');
  const receivedList = enrichedOrders.filter((x) => x.extra.stage === 'received');

  const submitReview = () => {
    if (!reviewDraftOrder || !draftComment.trim()) return;
    const usedAliases = reviews.map((r) => r.sellerAlias);
    const usedReplies = reviews.map((r) => r.sellerReply);
    const { sellerAlias, sellerReply } = buildUniqueSellerReply(
      reviewDraftOrder.productName,
      draftRatingLabel,
      draftStars,
      draftComment,
      usedAliases,
      usedReplies
    );
    const newRev: BuyerReview = {
      id: `brev_${Date.now()}`,
      orderId: reviewDraftOrder.id,
      productName: reviewDraftOrder.productName,
      stars: draftStars,
      ratingLabel: draftRatingLabel,
      comment: draftComment.trim(),
      createdAt: Date.now(),
      sellerAlias,
      sellerReply,
    };
    const next = [newRev, ...reviews];
    if (onUpdateReviews) {
      onUpdateReviews(next);
    } else {
      setLocalReviews(next);
      saveProtectedBuyerReviews(next);
    }
    setReviewDraftOrder(null);
    setDraftComment('');
    setDraftStars(5);
    setDraftRatingLabel('好评');
    onShowToast(`评价已发布，${sellerAlias} 回复了你`);
  };

  const tabs: Array<{ id: typeof subTab; label: string; count: number }> = [
    { id: 'to_ship', label: '待出货', count: toShipList.length + pendingShopOrders.length },
    { id: 'shipped', label: '已出货', count: shippedList.length },
    { id: 'to_pickup', label: '待收货', count: toPickupList.length },
    { id: 'received', label: '已收货', count: receivedList.length },
    { id: 'reviews', label: '评价', count: reviews.length },
  ];

  const renderPaidBadge = (paid: boolean, method?: string) => (
    <span
      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
        paid
          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
          : 'bg-amber-50 text-amber-700 border-amber-200'
      }`}
    >
      {paid ? `已付款${method ? ` · ${method}` : ''}` : `未付款${method ? ` · ${method}` : ''}`}
    </span>
  );

  return (
    <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3 phone-scroll bg-[#F7F8FA]">
      {/* Editable Buyer Profile Card (NO Virtual Account) */}
      <div className="bg-white border border-zinc-200 rounded-2xl p-4 shadow-2xs space-y-3">
        <div className="flex items-center gap-3">
          <AvatarImg
            src={profile.avatar}
            name={profile.nickname}
            sizeClass="w-14 h-14"
            roundedClass="rounded-2xl"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h3 className="text-[15px] font-extrabold text-zinc-900 truncate">
                {profile.nickname}
              </h3>
            </div>
            <p className="text-[11.5px] text-zinc-500 mt-0.5 line-clamp-2">{profile.bio}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setDraftName(profile.nickname);
              setDraftAvatar(profile.avatar);
              setDraftBio(profile.bio);
              setEditingProfile(true);
            }}
            className="px-2.5 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-[11px] font-bold text-zinc-700 flex items-center gap-1 shrink-0"
          >
            <Pencil className="w-3 h-3" />
            <span>编辑</span>
          </button>
        </div>

        <div className="grid grid-cols-5 gap-1 pt-2 border-t border-zinc-100">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`py-2 px-1 rounded-xl text-center transition-colors ${
                subTab === t.id
                  ? 'bg-zinc-900 text-white'
                  : 'bg-zinc-50 text-zinc-600 hover:bg-zinc-100'
              }`}
            >
              <div className="text-[13px] font-extrabold tabular-nums leading-tight">{t.count}</div>
              <div className="text-[10px] font-semibold mt-0.5 whitespace-nowrap">{t.label}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Sub-tab: 待出货 (linked to 我的小铺 + buyer to_ship orders) */}
      {subTab === 'to_ship' && (
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onGoToMyShop}
            className="w-full bg-white hover:bg-zinc-50 border border-zinc-200 rounded-2xl p-3.5 flex items-center justify-between text-left shadow-2xs"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
                <Store className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-zinc-900">
                  我的小铺待出货订单 ({pendingShopOrders.length})
                </div>
                <div className="text-[11px] text-zinc-500 truncate">
                  点击前往「我的小铺」查看买家订单并一键发货
                </div>
              </div>
            </div>
            <span className="text-[11px] font-bold text-amber-600 shrink-0">去发货 ›</span>
          </button>

          {pendingShopOrders.map((so) => (
            <div
              key={so.id}
              className="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-1.5 shadow-2xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-amber-700">小铺待发货 · 买家 {so.buyerName}</span>
                {renderPaidBadge(so.paid, so.paymentMethod === 'card' ? '刷卡支付' : '货到付款')}
              </div>
              <div className="text-xs font-bold text-zinc-900">
                {so.productTitle} × {so.qty}
              </div>
              <div className="flex items-center justify-between text-[11px] text-zinc-500">
                <span>¥{so.total.toFixed(2)}</span>
                <button
                  type="button"
                  onClick={onGoToMyShop}
                  className="px-2.5 py-1 rounded-lg bg-zinc-900 text-white font-bold text-[10.5px]"
                >
                  前往我的小铺发货
                </button>
              </div>
            </div>
          ))}

          {toShipList.length === 0 && pendingShopOrders.length === 0 ? (
            <div className="bg-white border border-zinc-200 rounded-2xl p-6 text-center text-xs text-zinc-400">
              暂无待出货订单
            </div>
          ) : (
            toShipList.map(({ ord, extra }) => (
              <div
                key={ord.id}
                className="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-2 shadow-2xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-zinc-900 truncate">{ord.productName}</span>
                  {renderPaidBadge(extra.paid, extra.paymentMethod)}
                </div>
                <div className="rounded-lg bg-zinc-50 border border-zinc-200/70 px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-zinc-600 truncate">
                    收货地址：{ord.address.recipient} · {ord.address.districtName} {ord.address.streetDetail}
                  </span>
                  {onUpdateOrderAddress && (
                    <button
                      type="button"
                      onClick={() => openOrderAddrEditor(ord)}
                      className="text-[10.5px] font-bold text-zinc-700 hover:text-zinc-900 underline underline-offset-2 shrink-0"
                    >
                      改地址
                    </button>
                  )}
                </div>
                <div className="flex items-center justify-between text-[11px] text-zinc-500">
                  <span>数量 × {ord.quantity} · ¥{(ord.price * ord.quantity).toFixed(2)}</span>
                  <button
                    type="button"
                    onClick={() => {
                      updateOrderExtra(ord.id, { stage: 'shipped', shippedAt: Date.now() }, extra);
                      onShowToast('卖家已标记出货');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-bold text-[10.5px]"
                  >
                    催发货 / 模拟出货
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Sub-tab: 已出货 */}
      {subTab === 'shipped' && (
        <div className="space-y-2.5">
          {shippedList.length === 0 ? (
            <div className="bg-white border border-zinc-200 rounded-2xl p-6 text-center text-xs text-zinc-400">
              暂无已出货包裹
            </div>
          ) : (
            shippedList.map(({ ord, extra }) => (
              <div
                key={ord.id}
                className="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-2 shadow-2xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-zinc-900 flex items-center gap-1.5 truncate">
                    <Truck className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                    <span className="truncate">{ord.productName}</span>
                  </span>
                  {renderPaidBadge(extra.paid, extra.paymentMethod)}
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-500">
                  <span className="truncate">
                    收货地址：{ord.address.recipient} · {ord.address.districtName} {ord.address.streetDetail}
                  </span>
                  {onUpdateOrderAddress && (
                    <button
                      type="button"
                      onClick={() => openOrderAddrEditor(ord)}
                      className="text-[10.5px] font-bold text-zinc-700 underline underline-offset-2 shrink-0"
                    >
                      改地址
                    </button>
                  )}
                </div>
                <div className="flex items-center justify-between text-[11px] pt-1 border-t border-zinc-100">
                  <span className="font-bold text-zinc-900 tabular-nums">
                    ¥{(ord.price * ord.quantity).toFixed(2)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      updateOrderExtra(ord.id, { stage: 'to_pickup' }, extra);
                      onShowToast('包裹已到达自提点，请及时取货');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200 text-sky-700 font-bold text-[10.5px]"
                  >
                    到达待取货
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Sub-tab: 待收货 (还没取货，标注有没有付钱) */}
      {subTab === 'to_pickup' && (
        <div className="space-y-2.5">
          {toPickupList.length === 0 ? (
            <div className="bg-white border border-zinc-200 rounded-2xl p-6 text-center text-xs text-zinc-400">
              暂无待取货包裹
            </div>
          ) : (
            toPickupList.map(({ ord, extra }) => (
              <div
                key={ord.id}
                className="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-2 shadow-2xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-zinc-900 truncate">
                    {ord.productName} × {ord.quantity}
                  </span>
                  {renderPaidBadge(extra.paid, extra.paymentMethod)}
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-500">
                  <span className="truncate">
                    收货地址：{ord.address.recipient} · {ord.address.districtName} {ord.address.streetDetail}
                  </span>
                  {onUpdateOrderAddress && (
                    <button
                      type="button"
                      onClick={() => openOrderAddrEditor(ord)}
                      className="text-[10.5px] font-bold text-zinc-700 underline underline-offset-2 shrink-0"
                    >
                      改地址
                    </button>
                  )}
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-zinc-100">
                  <span className="text-xs font-extrabold text-zinc-900 tabular-nums">
                    ¥{(ord.price * ord.quantity).toFixed(2)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const receiptNo = `ER${Date.now().toString().slice(-8)}`;
                      updateOrderExtra(
                        ord.id,
                        { stage: 'received', paid: true, receivedAt: Date.now(), receiptNo },
                        extra
                      );
                      setReceiptModal({
                        receiptNo,
                        productName: ord.productName,
                        qty: ord.quantity,
                        amount: ord.price * ord.quantity,
                        paid: true,
                        paymentMethod: extra.paymentMethod,
                        addressText: `${ord.address.recipient} · ${ord.address.districtName} ${ord.address.streetDetail}`,
                        time: Date.now(),
                      });
                      onShowToast('已确认取货，电子收据已生成');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-[11px] font-bold"
                  >
                    确认取货并领收据
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Sub-tab: 已收货 (给电子收据) */}
      {subTab === 'received' && (
        <div className="space-y-2.5">
          {receivedList.length === 0 ? (
            <div className="bg-white border border-zinc-200 rounded-2xl p-6 text-center text-xs text-zinc-400">
              暂无已收货订单
            </div>
          ) : (
            receivedList.map(({ ord, extra }) => {
              const hasReviewed = reviews.some((r) => r.orderId === ord.id);
              return (
                <div
                  key={ord.id}
                  className="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-2 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-zinc-900 flex items-center gap-1.5 truncate">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="truncate">{ord.productName} × {ord.quantity}</span>
                    </span>
                    {renderPaidBadge(true, extra.paymentMethod)}
                  </div>
                  <div className="text-[11px] text-zinc-500 truncate">
                    收货地址：{ord.address.recipient} · {ord.address.districtName} {ord.address.streetDetail}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-zinc-500">
                    <span>实付 ¥{(ord.price * ord.quantity).toFixed(2)}</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setReceiptModal({
                            receiptNo: extra.receiptNo || `ER${ord.id.slice(-8).toUpperCase()}`,
                            productName: ord.productName,
                            qty: ord.quantity,
                            amount: ord.price * ord.quantity,
                            paid: true,
                            paymentMethod: extra.paymentMethod,
                            addressText: `${ord.address.recipient} · ${ord.address.districtName} ${ord.address.streetDetail}`,
                            time: extra.receivedAt || ord.createdAt,
                          })
                        }
                        className="px-2.5 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-800 font-bold text-[10.5px] inline-flex items-center gap-1"
                      >
                        <ReceiptText className="w-3 h-3" />
                        <span>电子收据</span>
                      </button>
                      {!hasReviewed && (
                        <button
                          type="button"
                          onClick={() => {
                            setReviewDraftOrder(ord);
                            setDraftStars(5);
                            setDraftRatingLabel('好评');
                            setDraftComment('');
                          }}
                          className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 font-bold text-[10.5px]"
                        >
                          去评价
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Sub-tab: 评价 (bought items + unique anonymous seller replies) */}
      {subTab === 'reviews' && (
        <div className="space-y-3">
          {orders.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-bold text-zinc-500 px-1">我买过的商品</div>
              {orders.map((ord) => {
                const existingRev = reviews.find((r) => r.orderId === ord.id);
                return (
                  <div
                    key={ord.id}
                    className="bg-white border border-zinc-200 rounded-2xl p-3 flex items-center justify-between gap-2 shadow-2xs"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-zinc-900 truncate">{ord.productName}</div>
                      <div className="text-[10.5px] text-zinc-400 tabular-nums">
                        ¥{(ord.price * ord.quantity).toFixed(2)} · {formatDateTime(ord.createdAt)}
                      </div>
                    </div>
                    {existingRev ? (
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10.5px] font-bold shrink-0">
                        已评 {existingRev.stars}★
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setReviewDraftOrder(ord);
                          setDraftStars(5);
                          setDraftRatingLabel('好评');
                          setDraftComment('');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-zinc-900 text-white text-[11px] font-bold shrink-0"
                      >
                        写评价
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {reviews.length === 0 && orders.length === 0 && (
            <div className="bg-white border border-zinc-200 rounded-2xl p-6 text-center text-xs text-zinc-400">
              还没有购买过商品，下单后即可在这里写评价并收到匿名卖家回复
            </div>
          )}

          {reviews.length > 0 && (
            <div className="space-y-2.5">
              <div className="text-[11px] font-bold text-zinc-500 px-1">
                我的评价与卖家回复 ({reviews.length})
              </div>
              {reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-2 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-zinc-900 truncate">{rev.productName}</span>
                    <span className="text-[10.5px] font-bold text-amber-500 shrink-0">
                      {'★'.repeat(rev.stars)}{'☆'.repeat(5 - rev.stars)} · {rev.ratingLabel}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-700 leading-relaxed">{rev.comment}</p>
                  <div className="rounded-xl bg-[#F7F8FA] border border-zinc-200/80 p-2.5 space-y-1">
                    <div className="text-[10.5px] font-bold text-zinc-600">{rev.sellerAlias} 回复：</div>
                    <p className="text-[11.5px] text-zinc-600 leading-relaxed">{rev.sellerReply}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Edit Buyer Profile Modal */}
      {editingProfile && (
        <div
          onClick={() => setEditingProfile(false)}
          className="absolute inset-0 z-40 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[320px] rounded-[26px] bg-white border border-zinc-200 p-4 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-zinc-900">编辑买家主页</span>
              <button
                type="button"
                onClick={() => setEditingProfile(false)}
                className="p-1 text-zinc-400 hover:text-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center gap-3">
              <AvatarImg
                src={draftAvatar}
                name={draftName || '用户'}
                sizeClass="w-12 h-12"
                roundedClass="rounded-2xl"
              />
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                className="px-3 py-1.5 rounded-xl bg-zinc-100 border border-zinc-200 text-xs font-bold text-zinc-700 inline-flex items-center gap-1"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>更换头像</span>
              </button>
            </div>
            <input
              type="text"
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              placeholder="买家昵称"
              className="w-full h-10 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
            />
            <textarea
              rows={2}
              value={draftBio}
              onChange={(e) => setDraftBio(e.target.value)}
              placeholder="主页签名简介…"
              className="w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400 resize-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setEditingProfile(false)}
                className="h-10 rounded-xl bg-zinc-100 text-zinc-700 text-xs font-bold"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleSaveProfile}
                className="h-10 rounded-xl bg-zinc-900 text-white text-xs font-bold"
              >
                保存
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Electronic Receipt Modal */}
      {receiptModal && (
        <div
          onClick={() => setReceiptModal(null)}
          className="absolute inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[310px] rounded-[24px] bg-white border border-zinc-200 overflow-hidden shadow-2xl"
          >
            <div className="px-4 py-3 bg-zinc-900 text-white flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                <ReceiptText className="w-4 h-4 text-emerald-400" />
                <span>电子收据</span>
              </span>
              <button type="button" onClick={() => setReceiptModal(null)}>
                <X className="w-4 h-4 text-zinc-300" />
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs">
              <div className="text-center py-2 border-b border-dashed border-zinc-200">
                <div className="text-[11px] text-zinc-400">实付金额</div>
                <div className="text-2xl font-extrabold text-zinc-900 tabular-nums mt-0.5">
                  ¥{receiptModal.amount.toFixed(2)}
                </div>
                <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                  已收货 · 已付款
                </span>
              </div>
              <div className="space-y-1.5 text-[11.5px]">
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-400">收据编号</span>
                  <span className="font-mono text-zinc-800">{receiptModal.receiptNo}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-400">商品名称</span>
                  <span className="font-semibold text-zinc-900 text-right truncate max-w-[160px]">
                    {receiptModal.productName} × {receiptModal.qty}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-400">支付方式</span>
                  <span className="text-zinc-800">{receiptModal.paymentMethod}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-400">收货地址</span>
                  <span className="text-zinc-700 text-right truncate max-w-[160px]">
                    {receiptModal.addressText}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-400">签收时间</span>
                  <span className="text-zinc-700 tabular-nums">{formatDateTime(receiptModal.time)}</span>
                </div>
              </div>
              <ReceiptBarcodeSvg code={receiptModal.receiptNo} />
              <button
                type="button"
                onClick={() => setReceiptModal(null)}
                className="w-full h-9 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 font-bold text-xs"
              >
                关闭收据
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Order Address Editor Modal */}
      {editingOrderAddr && (
        <div
          onClick={() => setEditingOrderAddr(null)}
          className="absolute inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[320px] rounded-[24px] bg-white border border-zinc-200 p-4 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold text-zinc-900">修改订单收货地址</span>
              <button type="button" onClick={() => setEditingOrderAddr(null)}>
                <X className="w-4 h-4 text-zinc-400" />
              </button>
            </div>
            {addresses.length > 0 && (
              <div className="space-y-1 max-h-24 overflow-y-auto">
                {addresses.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => saveOrderAddrEdit({ ...a, isManualOverride: true })}
                    className="w-full text-left px-2.5 py-1.5 rounded-xl border border-zinc-200 hover:border-zinc-900 text-[11px]"
                  >
                    <div className="font-bold text-zinc-900 truncate">{a.recipient} · {a.phone}</div>
                    <div className="text-zinc-500 truncate">{a.districtName} {a.streetDetail}</div>
                  </button>
                ))}
              </div>
            )}
            <div className="space-y-1.5 pt-1 border-t border-zinc-100">
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  value={orderAddrRec}
                  onChange={(e) => setOrderAddrRec(e.target.value)}
                  placeholder="收件人"
                  className="px-2.5 py-1.5 text-xs bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-900"
                />
                <input
                  type="text"
                  value={orderAddrPhone}
                  onChange={(e) => setOrderAddrPhone(e.target.value)}
                  placeholder="电话"
                  className="px-2.5 py-1.5 text-xs bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-900"
                />
              </div>
              <input
                type="text"
                value={orderAddrDistrict}
                onChange={(e) => setOrderAddrDistrict(e.target.value)}
                placeholder="城市/片区"
                className="w-full px-2.5 py-1.5 text-xs bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-900"
              />
              <input
                type="text"
                value={orderAddrStreet}
                onChange={(e) => setOrderAddrStreet(e.target.value)}
                placeholder="详细街道与门牌"
                className="w-full px-2.5 py-1.5 text-xs bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-900"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setEditingOrderAddr(null)}
                className="h-9 rounded-xl bg-zinc-100 text-zinc-700 text-xs font-bold"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => saveOrderAddrEdit()}
                className="h-9 rounded-xl bg-zinc-900 text-white text-xs font-bold"
              >
                保存收货地址
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Write Review Modal */}
      {reviewDraftOrder && (
        <div
          onClick={() => setReviewDraftOrder(null)}
          className="absolute inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[320px] rounded-[26px] bg-white border border-zinc-200 p-4 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-zinc-900 truncate">
                评价「{reviewDraftOrder.productName}」
              </span>
              <button type="button" onClick={() => setReviewDraftOrder(null)}>
                <X className="w-4 h-4 text-zinc-400" />
              </button>
            </div>
            <div className="flex items-center justify-center gap-1.5 py-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    setDraftStars(n);
                    setDraftRatingLabel(n >= 4 ? '好评' : n === 3 ? '中评' : '差评');
                  }}
                  className="p-1"
                >
                  <Star
                    className={`w-6 h-6 ${
                      n <= draftStars ? 'fill-amber-400 text-amber-400' : 'text-zinc-300'
                    }`}
                  />
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['好评', '中评', '差评'] as const).map((lbl) => (
                <button
                  key={lbl}
                  type="button"
                  onClick={() => setDraftRatingLabel(lbl)}
                  className={`py-1.5 rounded-xl text-xs font-bold border ${
                    draftRatingLabel === lbl
                      ? 'bg-zinc-900 text-white border-zinc-900'
                      : 'bg-zinc-50 text-zinc-600 border-zinc-200'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              value={draftComment}
              onChange={(e) => setDraftComment(e.target.value)}
              placeholder="写下你的真实使用感受，发布后会有匿名卖家回复你哦…"
              className="w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400 resize-none"
            />
            <button
              type="button"
              disabled={!draftComment.trim()}
              onClick={submitReview}
              className="w-full h-10 rounded-xl bg-zinc-900 disabled:opacity-40 text-white text-xs font-bold"
            >
              发布评价
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

/* ==================== 2. MY SHOP VIEW (我的小铺) ==================== */

interface MyShopViewProps {
  shopState: MyShopState;
  gpsLocation?: UserLocationSnapshot;
  defaultAddress?: ShopAddress;
  onUpdateShopState: (updater: (prev: MyShopState) => MyShopState) => void;
  onSellerIncome: (amount: number, title: string, subtitle: string) => void;
  onShowToast: (msg: string) => void;
  onOpenCatalogProduct?: (productId: string) => void;
}

export const MyShopView: React.FC<MyShopViewProps> = ({
  shopState,
  onUpdateShopState,
  onSellerIncome,
  onShowToast,
  onOpenCatalogProduct,
}) => {
  const [tab, setTab] = useState<'products' | 'orders' | 'inquiries' | 'reviews'>('products');
  const [editingShop, setEditingShop] = useState(false);
  const [draftShopName, setDraftShopName] = useState(shopState.shopName);
  const [draftShopAvatar, setDraftShopAvatar] = useState(shopState.shopAvatar);
  const shopAvatarInputRef = useRef<HTMLInputElement>(null);

  const [addingProduct, setAddingProduct] = useState(false);
  const [pTitle, setPTitle] = useState('');
  const [pPrice, setPPrice] = useState('39.00');
  const [pStock, setPStock] = useState('10');
  const [pSpecs, setPSpecs] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pImage, setPImage] = useState('');
  const [pLinkedCatalog, setPLinkedCatalog] = useState<ShopProduct | null>(null);
  const [catalogPickerTarget, setCatalogPickerTarget] = useState<
    null | 'new_product' | { kind: 'link_existing'; productId: string } | { kind: 'order_sheet' }
  >(null);
  const [catalogQuery, setCatalogQuery] = useState('');
  const [catalogCategory, setCatalogCategory] = useState<string>('全部');

  const [shippingOrder, setShippingOrder] = useState<SellerOrder | null>(null);
  const [shipRecipient, setShipRecipient] = useState('');
  const [shipPhone, setShipPhone] = useState('');

  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [reviewReplyDrafts, setReviewReplyDrafts] = useState<Record<string, string>>({});
  const [receiptPreview, setReceiptPreview] = useState<SellerOrder | null>(null);

  // Generic negotiated purchase sheet modal (triggered by circular + button in inquiry chat)
  const [orderSheetTargetInq, setOrderSheetTargetInq] = useState<SellerInquiry | null>(null);
  const [sheetProductTitle, setSheetProductTitle] = useState('');
  const [sheetSpec, setSheetSpec] = useState('');
  const [sheetPrice, setSheetPrice] = useState('');
  const [sheetRecipient, setSheetRecipient] = useState('');
  const [sheetAddress, setSheetAddress] = useState('');
  const [sheetDeliveryDate, setSheetDeliveryDate] = useState('');
  const [sheetPayMethod, setSheetPayMethod] = useState<'card' | 'cod'>('card');

  const handleSellerImagePick = async (
    e: React.ChangeEvent<HTMLInputElement>,
    cb: (url: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 480, 0.72);
      if (compressed) {
        cb(compressed);
        return;
      }
    } catch {
      // fallback
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') cb(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const [nowTick, setNowTick] = useState(() => Date.now());
  const deliveredIdsRef = useRef<Set<string>>(new Set());

  const triggerOrganicBuyerEvent = () => {
    if (shopState.products.length === 0) return;
    const availableProducts = shopState.products.filter((p) => p.stock > 0);
    const pool = availableProducts.length > 0 ? availableProducts : shopState.products;
    const target = pool[Math.floor(Math.random() * pool.length)];
    const buyerAlias = ANON_BUYER_NAMES[Math.floor(Math.random() * ANON_BUYER_NAMES.length)];
    const roll = Math.random();

    if (roll < 0.42) {
      // Browse-only visitor (increases viewCount without buying)
      const addViews = Math.random() < 0.7 ? 1 : 2;
      onUpdateShopState((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.id === target.id ? { ...p, viewCount: (p.viewCount || 0) + addViews } : p
        ),
      }));
    } else if (roll < 0.62) {
      // Buyer browses & favorites
      onUpdateShopState((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.id === target.id
            ? { ...p, viewCount: (p.viewCount || 0) + 1, favoriteCount: p.favoriteCount + 1 }
            : p
        ),
      }));
      onShowToast(`买家 ${buyerAlias} 收藏了你的「${target.title}」`);
    } else if (roll < 0.81) {
      // Buyer browses & starts/continues a chat inquiry
      const tpl = BUYER_INQUIRY_TEMPLATES[Math.floor(Math.random() * BUYER_INQUIRY_TEMPLATES.length)];
      const now = Date.now();
      onUpdateShopState((prev) => {
        const existingIdx = prev.inquiries.findIndex((i) => i.buyerAlias === buyerAlias);
        const nextProducts = prev.products.map((p) =>
          p.id === target.id ? { ...p, viewCount: (p.viewCount || 0) + 1 } : p
        );
        if (existingIdx >= 0) {
          const updated = prev.inquiries.map((inq, idx) =>
            idx === existingIdx
              ? {
                  ...inq,
                  productId: target.id,
                  productTitle: target.title,
                  unread: true,
                  messages: [...inq.messages, { sender: 'buyer' as const, text: tpl(target), at: now }],
                }
              : inq
          );
          return { ...prev, products: nextProducts, inquiries: updated };
        }
        const newInq: SellerInquiry = {
          id: `sinq_${now}_${Math.random().toString(36).slice(2, 5)}`,
          productId: target.id,
          productTitle: target.title,
          buyerAlias,
          unread: true,
          createdAt: now,
          messages: [{ sender: 'buyer', text: tpl(target), at: now }],
        };
        return { ...prev, products: nextProducts, inquiries: [newInq, ...prev.inquiries] };
      });
      onShowToast(`买家 ${buyerAlias} 发来消息咨询「${target.title}」`);
    } else if (target.stock > 0) {
      // New buyer order (刷卡支付 enters wallet immediately; 货到付款 enters wallet AFTER delivery!)
      const isCard = Math.random() < 0.6;
      const qty = 1;
      const total = Number((target.price * qty).toFixed(2));
      const randRec = generateRandomRecipient();
      const now = Date.now();
      const newOrder: SellerOrder = {
        id: `sord_${now}_${Math.random().toString(36).slice(2, 5)}`,
        productId: target.id,
        productTitle: target.title,
        price: target.price,
        qty,
        total,
        buyerName: buyerAlias,
        paymentMethod: isCard ? 'card' : 'cod',
        paid: isCard,
        status: 'to_ship',
        recipientName: randRec.name,
        recipientPhone: randRec.phone,
        createdAt: now,
      };
      onUpdateShopState((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.id === target.id
            ? {
                ...p,
                viewCount: (p.viewCount || 0) + 1,
                buyerCount: p.buyerCount + 1,
                stock: Math.max(0, p.stock - qty),
              }
            : p
        ),
        orders: [newOrder, ...prev.orders],
      }));
      if (isCard) {
        onSellerIncome(
          total,
          `小铺收入 · ${target.title}`,
          `买家 ${buyerAlias} 提前刷卡支付`
        );
        onShowToast(`新订单！${buyerAlias} 刷卡购买「${target.title}」，+¥${total.toFixed(2)} 已入账`);
      } else {
        onShowToast(`新订单！${buyerAlias} 下单「${target.title}」（货到付款，签收后入账）`);
      }
    }
  };

  // Staggered automatic organic buyer traffic (ticks 1 single visitor/favorite/chat/order every 13~21s, never resetting user shop state)
  const triggerOrganicBuyerRef = useRef(triggerOrganicBuyerEvent);
  triggerOrganicBuyerRef.current = triggerOrganicBuyerEvent;
  const hasShopProducts = shopState.products.length > 0;

  useEffect(() => {
    if (!hasShopProducts) return;
    let cancelled = false;
    let timerId = 0;
    const scheduleNext = () => {
      const waitMs = 13000 + Math.floor(Math.random() * 8000);
      timerId = window.setTimeout(() => {
        if (cancelled) return;
        triggerOrganicBuyerRef.current();
        scheduleNext();
      }, waitMs);
    };
    scheduleNext();
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, [hasShopProducts]);

  const handlePublishProduct = () => {
    const price = Math.max(1, Number(parseFloat(pPrice || '0').toFixed(2)));
    const stock = Math.max(1, parseInt(pStock || '1', 10) || 1);
    const resolvedImage = pImage || pLinkedCatalog?.imageUrl || '';
    if (!pTitle.trim() || !resolvedImage) {
      onShowToast('请先拍照/上传商品图片并填写商品名称');
      return;
    }
    const item: SellerProduct = {
      id: `sprod_${Date.now()}`,
      title: pTitle.trim(),
      price,
      stock,
      specs: pSpecs.trim() || '均码 / 标准款',
      description: pDesc.trim() || '店主实拍好物，拍下尽快发出',
      imageData: resolvedImage,
      linkedCatalogId: pLinkedCatalog?.id,
      linkedShopName: pLinkedCatalog?.shopName,
      linkedCatalogPrice: pLinkedCatalog?.price,
      buyerCount: 0,
      favoriteCount: 0,
      viewCount: 0,
      createdAt: Date.now(),
    };
    onUpdateShopState((prev) => ({
      ...prev,
      products: [item, ...prev.products],
    }));
    setAddingProduct(false);
    setPTitle('');
    setPPrice('39.00');
    setPStock('10');
    setPSpecs('');
    setPDesc('');
    setPImage('');
    setPLinkedCatalog(null);
    onShowToast(`「${item.title}」已上架，买家会陆续前来浏览`);
  };

  const handleConfirmShip = () => {
    if (!shippingOrder) return;
    const orderId = shippingOrder.id;
    const now = Date.now();
    // Random delivery time strictly between 7s and 15s (7000ms ~ 15000ms)
    const deliveryDelayMs = 7000 + Math.floor(Math.random() * 8000);
    const deliverAt = now + deliveryDelayMs;
    const finalName = shipRecipient.trim() || shippingOrder.recipientName;
    const finalPhone = shipPhone.trim() || shippingOrder.recipientPhone;
    const targetBuyer = shippingOrder.buyerName;
    const targetTitle = shippingOrder.productTitle;
    const targetProdId = shippingOrder.productId;

    onUpdateShopState((prev) => {
      const shipMsg = {
        sender: 'seller' as const,
        text: `你好～你购买的「${targetTitle}」已安排出货，收件人 ${finalName}，请注意查收`,
        at: now,
      };
      const existingIdx = prev.inquiries.findIndex((i) => i.buyerAlias === targetBuyer);
      const nextInquiries =
        existingIdx >= 0
          ? prev.inquiries.map((inq, idx) =>
              idx === existingIdx
                ? { ...inq, productTitle: targetTitle, messages: [...inq.messages, shipMsg] }
                : inq
            )
          : [
              {
                id: `sinq_${now}_${Math.random().toString(36).slice(2, 5)}`,
                productId: targetProdId,
                productTitle: targetTitle,
                buyerAlias: targetBuyer,
                unread: false,
                createdAt: now,
                messages: [shipMsg],
              },
              ...prev.inquiries,
            ];

      return {
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: 'shipped',
                recipientName: finalName,
                recipientPhone: finalPhone,
                shippedAt: now,
                deliverAt,
              }
            : o
        ),
        inquiries: nextInquiries,
      };
    });
    setShippingOrder(null);
    onShowToast(`已发货给 ${finalName}，预计 ${Math.round(deliveryDelayMs / 1000)} 秒后送达`);
  };

  const handleMarkBuyerReceived = (order: SellerOrder) => {
    if (deliveredIdsRef.current.has(order.id)) return;
    deliveredIdsRef.current.add(order.id);

    const now = Date.now();
    const receiptNo = `SR${now.toString().slice(-8)}`;
    const recentComments = shopState.reviews.slice(0, 14).map((r) => r.comment);
    const { stars, comment } = generateDiverseBuyerReview(order.productTitle, recentComments);

    const newReview: SellerReview = {
      id: `srev_${now}_${Math.random().toString(36).slice(2, 4)}`,
      productId: order.productId,
      productTitle: order.productTitle,
      buyerAlias: order.buyerName,
      stars,
      comment,
      createdAt: now,
    };

    const receiptCard: ChatReceiptCard = {
      receiptNo,
      shopName: shopState.shopName,
      productTitle: order.productTitle,
      qty: order.qty,
      total: order.total,
      paymentMethod: order.paymentMethod,
      recipientName: order.recipientName,
      recipientPhone: order.recipientPhone,
      issuedAt: now,
    };

    const needsCodPayout = order.paymentMethod === 'cod' && !order.paid;
    onUpdateShopState((prev) => {
      const targetOrder = prev.orders.find((o) => o.id === order.id);
      if (!targetOrder || targetOrder.status === 'received') return prev;

      const buyerRecvMsg = {
        sender: 'buyer' as const,
        text: `我收到「${order.productTitle}」啦，谢谢老板！`,
        at: now,
      };
      const receiptMsg = {
        sender: 'seller' as const,
        text: `已发送本次交易的电子收据（${receiptNo}）`,
        at: now + 200,
        receipt: receiptCard,
      };
      const existingIdx = prev.inquiries.findIndex((i) => i.buyerAlias === order.buyerName);
      const nextInquiries =
        existingIdx >= 0
          ? prev.inquiries.map((inq, idx) =>
              idx === existingIdx
                ? {
                    ...inq,
                    unread: true,
                    productTitle: order.productTitle,
                    messages: [...inq.messages, buyerRecvMsg, receiptMsg],
                  }
                : inq
            )
          : [
              {
                id: `sinq_${now}_${Math.random().toString(36).slice(2, 5)}`,
                productId: order.productId,
                productTitle: order.productTitle,
                buyerAlias: order.buyerName,
                unread: true,
                createdAt: now,
                messages: [buyerRecvMsg, receiptMsg],
              },
              ...prev.inquiries,
            ];

      return {
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === order.id
            ? {
                ...o,
                status: 'received',
                paid: true,
                receivedAt: now,
                receiptSent: true,
                receiptNo,
              }
            : o
        ),
        inquiries: nextInquiries,
        reviews: [newReview, ...prev.reviews],
      };
    });

    if (needsCodPayout) {
      onSellerIncome(
        order.total,
        `货到付款入账 · ${order.productTitle}`,
        `买家 ${order.buyerName} 已签收付款`
      );
      onShowToast(
        `${order.buyerName} 已签收「${order.productTitle}」！电子收据已发到买家聊天，+¥${order.total.toFixed(2)} 已入账（${stars}★）`
      );
    } else {
      onShowToast(
        `${order.buyerName} 已签收「${order.productTitle}」！电子收据已发到买家聊天（${stars}★）`
      );
    }
  };

  // Auto-deliver shipped orders once their random 7–15s deliverAt timestamp arrives (survives tab switch / reload)
  const markReceivedRef = useRef(handleMarkBuyerReceived);
  markReceivedRef.current = handleMarkBuyerReceived;
  const ordersRef = useRef(shopState.orders);
  ordersRef.current = shopState.orders;

  useEffect(() => {
    const checkDue = () => {
      const now = Date.now();
      setNowTick(now);
      for (const ord of ordersRef.current) {
        if (ord.status === 'shipped') {
          const targetAt = ord.deliverAt ?? ((ord.shippedAt || ord.createdAt) + 10000);
          if (now >= targetAt) {
            markReceivedRef.current(ord);
          }
        }
      }
    };
    checkDue();
    const id = window.setInterval(checkDue, 1000);
    return () => window.clearInterval(id);
  }, []);

  const handleOpenNegotiatedSheet = (inq: SellerInquiry) => {
    const matchedProd = shopState.products.find((p) => p.id === inq.productId);
    const randRec = generateRandomRecipient();
    const inTwoDays = new Date(Date.now() + 2 * 86400_000);
    const etaStr = `${inTwoDays.getMonth() + 1}月${inTwoDays.getDate()}日送达`;
    setOrderSheetTargetInq(inq);
    setSheetProductTitle(inq.productTitle || matchedProd?.title || '');
    setSheetSpec(matchedProd?.specs || '标准规格 / 经典配色');
    setSheetPrice(String(matchedProd?.price ?? 35));
    setSheetRecipient(randRec.name);
    setSheetAddress('星城南路 108 号 3 栋');
    setSheetDeliveryDate(etaStr);
    setSheetPayMethod('card');
  };

  const handleSendNegotiatedSheet = () => {
    if (!orderSheetTargetInq) return;
    const priceNum = Math.max(1, Number(parseFloat(sheetPrice || '0').toFixed(2)));
    if (!sheetProductTitle.trim() || !sheetRecipient.trim() || !sheetAddress.trim()) {
      onShowToast('请完整填写商品名、收件人、地址与送达时间');
      return;
    }
    const targetInqId = orderSheetTargetInq.id;
    const targetProdId = orderSheetTargetInq.productId;
    const targetBuyer = orderSheetTargetInq.buyerAlias;
    const now = Date.now();
    const sheetId = `sheet_${now}`;
    const receiptNo = `NG${now.toString().slice(-8)}`;
    const sheet: NegotiatedOrderSheet = {
      id: sheetId,
      inquiryId: targetInqId,
      productTitle: sheetProductTitle.trim(),
      spec: sheetSpec.trim() || '标准规格',
      negotiatedPrice: priceNum,
      recipientName: sheetRecipient.trim(),
      address: sheetAddress.trim(),
      expectedDeliveryDate: sheetDeliveryDate.trim() || '预计 2~4 天送达',
      paymentMethod: sheetPayMethod,
      status: 'pending_buyer',
      createdAt: now,
    };

    onUpdateShopState((prev) => ({
      ...prev,
      inquiries: prev.inquiries.map((inq) =>
        inq.id === targetInqId
          ? {
              ...inq,
              messages: [
                ...inq.messages,
                {
                  sender: 'seller',
                  text: `给你发了谈拢的通用商品购买单子：${sheet.productTitle}（${sheet.spec}）¥${sheet.negotiatedPrice.toFixed(2)}`,
                  at: now,
                  orderSheet: sheet,
                },
              ],
            }
          : inq
      ),
    }));
    setOrderSheetTargetInq(null);
    onShowToast('已发送通用商品购买单子，等待买家填写确认');

    // Simulate buyer filling & completing payment ~1.8s later
    window.setTimeout(() => {
      const doneAt = Date.now();
      const randPhone = generateRandomRecipient().phone;
      const newOrder: SellerOrder = {
        id: `sord_neg_${doneAt}`,
        productId: targetProdId,
        productTitle: `${sheet.productTitle}（${sheet.spec}）`,
        price: priceNum,
        qty: 1,
        total: priceNum,
        buyerName: targetBuyer,
        paymentMethod: sheetPayMethod,
        paid: sheetPayMethod === 'card',
        status: 'to_ship',
        recipientName: sheet.recipientName,
        recipientPhone: randPhone,
        createdAt: doneAt,
        receiptNo,
      };
      const receiptCard: ChatReceiptCard = {
        receiptNo,
        shopName: shopState.shopName,
        productTitle: sheet.productTitle,
        spec: sheet.spec,
        qty: 1,
        total: priceNum,
        paymentMethod: sheetPayMethod,
        recipientName: sheet.recipientName,
        recipientPhone: randPhone,
        address: sheet.address,
        expectedDeliveryDate: sheet.expectedDeliveryDate,
        issuedAt: doneAt,
      };
      onUpdateShopState((prev) => ({
        ...prev,
        orders: [newOrder, ...prev.orders],
        inquiries: prev.inquiries.map((inq) =>
          inq.id === targetInqId
            ? {
                ...inq,
                unread: true,
                messages: [
                  ...inq.messages.map((m) =>
                    m.orderSheet?.id === sheetId
                      ? {
                          ...m,
                          orderSheet: {
                            ...m.orderSheet,
                            status:
                              sheetPayMethod === 'card'
                                ? ('submitted_paid' as const)
                                : ('submitted_cod' as const),
                            receiptNo,
                          },
                        }
                      : m
                  ),
                  {
                    sender: 'buyer' as const,
                    text: `填好单子并且${sheetPayMethod === 'card' ? '完成付款' : '选了货到付款'}啦！麻烦按「${sheet.expectedDeliveryDate}」安排发出哦～`,
                    at: doneAt,
                    receipt: receiptCard,
                  },
                ],
              }
            : inq
        ),
      }));
      if (sheetPayMethod === 'card') {
        onSellerIncome(
          priceNum,
          `讲价成交入账 · ${sheet.productTitle}`,
          `买家 ${targetBuyer} 已按单子付款`
        );
        onShowToast(`买家 ${targetBuyer} 已按购买单子付款 ¥${priceNum.toFixed(2)}！`);
      } else {
        onShowToast(`买家 ${targetBuyer} 已提交购买单子（货到付款）`);
      }
    }, 1800);
  };

  const handleReplyInquiry = (inqId: string) => {
    const text = (replyDrafts[inqId] || '').trim();
    if (!text) return;
    const isBargaining = /(优惠|便宜|少点|打折|抹零|可以|好|行|成交|拍|多少)/.test(text);
    const followup = isBargaining
      ? '太好了！那我就按这个价格和规格要啦，麻烦点一下旁边的加号发个商品单子给我填收件信息吧～'
      : BUYER_FOLLOWUP_REPLIES[Math.floor(Math.random() * BUYER_FOLLOWUP_REPLIES.length)];
    onUpdateShopState((prev) => ({
      ...prev,
      inquiries: prev.inquiries.map((inq) =>
        inq.id === inqId
          ? {
              ...inq,
              unread: false,
              messages: [
                ...inq.messages,
                { sender: 'seller', text, at: Date.now() },
                { sender: 'buyer', text: followup, at: Date.now() + 800 },
              ],
            }
          : inq
      ),
    }));
    setReplyDrafts((prev) => ({ ...prev, [inqId]: '' }));
    onShowToast('已回复买家消息');
  };

  const handleReplyBuyerReview = (reviewId: string) => {
    const text = (reviewReplyDrafts[reviewId] || '').trim();
    if (!text) return;
    onUpdateShopState((prev) => ({
      ...prev,
      reviews: prev.reviews.map((rev) =>
        rev.id === reviewId
          ? {
              ...rev,
              sellerReply: text,
              repliedAt: Date.now(),
            }
          : rev
      ),
    }));
    setReviewReplyDrafts((prev) => ({ ...prev, [reviewId]: '' }));
    onShowToast('已回复买家评价');
  };

  const totalEarned = shopState.orders
    .filter((o) => o.paid)
    .reduce((sum, o) => sum + o.total, 0);
  const totalBuyers = shopState.products.reduce((sum, p) => sum + p.buyerCount, 0);
  const totalViews = shopState.products.reduce((sum, p) => sum + (p.viewCount || 0), 0);
  const unreadInq = shopState.inquiries.filter((i) => i.unread).length;
  const toShipCount = shopState.orders.filter((o) => o.status === 'to_ship').length;

  return (
    <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3 phone-scroll bg-[#F7F8FA]">
      {/* Shop Profile Header Card */}
      <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3 shadow-2xs">
        <div className="flex items-center gap-3">
          <AvatarImg
            src={shopState.shopAvatar}
            name={shopState.shopName}
            sizeClass="w-13 h-13"
            roundedClass="rounded-2xl"
          />
          <div className="min-w-0 flex-1">
            <div className="text-[15px] font-extrabold text-zinc-900 truncate">
              {shopState.shopName}
            </div>
            <div className="text-[11px] text-zinc-500 mt-0.5 tabular-nums">
              在售 {shopState.products.length} · 浏览 {totalViews} · 成交 {totalBuyers} · 入账 ¥
              {totalEarned.toFixed(2)}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setDraftShopName(shopState.shopName);
              setDraftShopAvatar(shopState.shopAvatar);
              setEditingShop(true);
            }}
            className="px-2.5 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-[11px] font-bold text-zinc-700 inline-flex items-center gap-1 shrink-0"
          >
            <Pencil className="w-3 h-3" />
            <span>改店名</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAddingProduct(true)}
            className="flex-1 h-9 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>上架商品</span>
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1.5 pt-2 border-t border-zinc-100">
          {[
            { id: 'products' as const, label: '商品', count: shopState.products.length },
            { id: 'orders' as const, label: '订单', count: toShipCount },
            { id: 'inquiries' as const, label: '消息', count: unreadInq },
            { id: 'reviews' as const, label: '好评', count: shopState.reviews.length },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                if (item.id === 'inquiries' && shopState.inquiries.some((i) => i.unread)) {
                  onUpdateShopState((prev) => ({
                    ...prev,
                    inquiries: prev.inquiries.map((i) => (i.unread ? { ...i, unread: false } : i)),
                  }));
                }
              }}
              className={`py-1.5 px-1 rounded-xl text-[10.5px] font-bold transition-colors truncate ${
                tab === item.id
                  ? 'bg-zinc-900 text-white'
                  : 'bg-zinc-50 text-zinc-600 hover:bg-zinc-100'
              }`}
            >
              {item.label}
              {item.count > 0 ? `(${item.count})` : ''}
            </button>
          ))}
        </div>
      </div>

      {/* Tab: 商品列表（正方形商品照+价格卡片，支持链接商城商品） */}
      {tab === 'products' && (
        <div className="space-y-2.5">
          {shopState.products.length === 0 ? (
            <div className="bg-white border border-dashed border-zinc-300 rounded-2xl p-7 text-center space-y-2">
              <Camera className="w-7 h-7 text-zinc-400 mx-auto" />
              <div className="text-xs font-bold text-zinc-700">小铺还没有上架商品</div>
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                上传正方形商品照或直接链接商城商品上架后，买家会前来浏览、咨询、下单购买并留下好评（收入直接进入你的钱包）。
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {shopState.products.map((prod) => {
                const linkedItem = prod.linkedCatalogId
                  ? SHOP_CATALOG.find((c) => c.id === prod.linkedCatalogId)
                  : undefined;
                const displayImg =
                  prod.imageData ||
                  linkedItem?.imageUrl ||
                  '/src/assets/images/icon_still_porcelain_cup_1796446951279.jpg';
                return (
                  <div
                    key={prod.id}
                    className="bg-white border border-zinc-200 rounded-2xl overflow-hidden shadow-2xs flex flex-col"
                  >
                    <div className="relative aspect-square bg-zinc-50 overflow-hidden">
                      <img
                        src={displayImg}
                        alt={prod.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain object-center p-1"
                      />
                      <button
                        type="button"
                        aria-label="下架商品"
                        onClick={() =>
                          onUpdateShopState((prev) => ({
                            ...prev,
                            products: prev.products.filter((x) => x.id !== prod.id),
                          }))
                        }
                        className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/55 hover:bg-rose-600 text-white flex items-center justify-center backdrop-blur-xs transition-colors"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCatalogCategory('全部');
                          setCatalogQuery('');
                          setCatalogPickerTarget({ kind: 'link_existing', productId: prod.id });
                        }}
                        className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-lg bg-black/55 hover:bg-zinc-900 text-white text-[9.5px] font-bold inline-flex items-center gap-0.5 backdrop-blur-xs"
                      >
                        <Link2 className="w-2.5 h-2.5" />
                        <span>{linkedItem ? '换链' : '链接商城'}</span>
                      </button>
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/82 via-black/45 to-transparent pt-7 pb-2 px-2">
                        <div className="text-[11px] font-bold text-white truncate leading-tight">
                          {prod.title}
                        </div>
                        <div className="flex items-baseline justify-between gap-1 mt-0.5">
                          <span className="text-xs font-extrabold text-white tabular-nums">
                            ¥{prod.price.toFixed(2)}
                          </span>
                          <span className="text-[9.5px] text-white/75 tabular-nums">
                            库存 {prod.stock}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="px-2 py-1.5 flex items-center justify-between gap-1.5 text-[10px] text-zinc-500 border-t border-zinc-100">
                      {linkedItem ? (
                        <button
                          type="button"
                          onClick={() => onOpenCatalogProduct?.(linkedItem.id)}
                          className="min-w-0 flex-1 inline-flex items-center gap-1 text-sky-700 hover:text-sky-900 font-bold truncate text-left"
                        >
                          <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                          <span className="truncate">商城：{linkedItem.name}</span>
                        </button>
                      ) : (
                        <span className="truncate text-zinc-400">{prod.specs}</span>
                      )}
                      <span className="inline-flex items-center gap-1 shrink-0 tabular-nums text-zinc-400">
                        <Eye className="w-2.5 h-2.5" />
                        {prod.viewCount || 0}
                        <Heart className="w-2.5 h-2.5 text-rose-400 ml-0.5" />
                        {prod.favoriteCount}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab: 订单与发货 */}
      {tab === 'orders' && (
        <div className="space-y-2.5">
          {shopState.orders.length === 0 ? (
            <div className="bg-white border border-zinc-200 rounded-2xl p-6 text-center text-xs text-zinc-400">
              {shopState.products.length === 0
                ? '上架商品后才会出现买家订单'
                : '暂时还没有新订单，客流会自动陆续到访'}
            </div>
          ) : (
            shopState.orders.map((ord) => (
              <div
                key={ord.id}
                className="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-2 shadow-2xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-zinc-900">
                    买家：{ord.buyerName}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      ord.paid
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}
                  >
                    {ord.paid
                      ? `已付款 · ${ord.paymentMethod === 'card' ? '刷卡支付' : '货到付款'}`
                      : '未付款 · 货到付款'}
                  </span>
                </div>
                <div className="text-xs font-semibold text-zinc-800">
                  购买商品：{ord.productTitle} × {ord.qty}
                </div>
                <div className="text-[11px] text-zinc-500">
                  收件人：{ord.recipientName} · {ord.recipientPhone}
                </div>
                <div className="flex items-center justify-between pt-1.5 border-t border-zinc-100">
                  <span className="text-sm font-extrabold text-zinc-900 tabular-nums inline-flex items-center gap-1">
                    <CreditCard className="w-3.5 h-3.5 text-zinc-400" />
                    ¥{ord.total.toFixed(2)}
                  </span>
                  {ord.status === 'to_ship' ? (
                    <button
                      type="button"
                      onClick={() => {
                        const rand = generateRandomRecipient();
                        setShippingOrder(ord);
                        setShipRecipient(ord.recipientName || rand.name);
                        setShipPhone(ord.recipientPhone || rand.phone);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-[11px] font-bold inline-flex items-center gap-1"
                    >
                      <Truck className="w-3 h-3" />
                      <span>立即发货</span>
                    </button>
                  ) : ord.status === 'shipped' ? (
                    <span className="px-3 py-1.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-700 text-[11px] font-bold inline-flex items-center gap-1 tabular-nums">
                      <Truck className="w-3 h-3 animate-pulse" />
                      <span>
                        已出货 · 约{' '}
                        {Math.max(
                          1,
                          Math.ceil(
                            ((ord.deliverAt ?? ((ord.shippedAt || ord.createdAt) + 10000)) - nowTick) / 1000
                          )
                        )}{' '}
                        秒送达
                      </span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setReceiptPreview(ord)}
                      className="px-2.5 py-1 rounded-lg bg-zinc-100 text-zinc-700 text-[10.5px] font-bold inline-flex items-center gap-1"
                    >
                      <ReceiptText className="w-3 h-3 text-emerald-600" />
                      <span>已发电子收据</span>
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab: 买家询问 */}
      {tab === 'inquiries' && (
        <div className="space-y-2.5">
          {shopState.inquiries.length === 0 ? (
            <div className="bg-white border border-zinc-200 rounded-2xl p-6 text-center text-xs text-zinc-400">
              {shopState.products.length === 0
                ? '上架商品后才会有买家发来咨询消息'
                : '暂无买家咨询消息'}
            </div>
          ) : (
            shopState.inquiries.map((inq) => (
              <div
                key={inq.id}
                className="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-2.5 shadow-2xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-zinc-900 inline-flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-sky-600" />
                    <span>{inq.buyerAlias}</span>
                    {inq.unread && (
                      <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" />
                    )}
                  </span>
                  <span className="text-[10.5px] text-zinc-400 truncate max-w-[140px]">
                    咨询：{inq.productTitle}
                  </span>
                </div>
                <div className="space-y-2">
                  {inq.messages.map((m, idx) =>
                    m.receipt ? (
                      <div
                        key={idx}
                        className="ml-4 rounded-2xl border border-emerald-200 bg-white overflow-hidden shadow-2xs"
                      >
                        <div className="px-3 py-1.5 bg-emerald-600 text-white text-[10.5px] font-bold flex items-center justify-between">
                          <span className="inline-flex items-center gap-1">
                            <ReceiptText className="w-3 h-3" />
                            电子收据
                          </span>
                          <span className="font-mono opacity-90">{m.receipt.receiptNo}</span>
                        </div>
                        <div className="p-2.5 space-y-1 text-[11px]">
                          <div className="flex justify-between font-bold text-zinc-900">
                            <span className="truncate pr-2">
                              {m.receipt.productTitle} × {m.receipt.qty}
                            </span>
                            <span className="tabular-nums">¥{m.receipt.total.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between text-[10.5px] text-zinc-500">
                            <span>收件人：{m.receipt.recipientName}</span>
                            <span className="text-emerald-700 font-semibold">
                              {m.receipt.paymentMethod === 'card' ? '刷卡已付' : '货到已付'}
                            </span>
                          </div>
                          {m.receipt.expectedDeliveryDate && (
                            <div className="text-[10px] text-zinc-500">
                              预计送达：{m.receipt.expectedDeliveryDate} · {m.receipt.address}
                            </div>
                          )}
                          <ReceiptBarcodeSvg code={m.receipt.receiptNo} />
                        </div>
                      </div>
                    ) : m.orderSheet ? (
                      <div
                        key={idx}
                        className="ml-4 rounded-2xl border border-indigo-200 bg-indigo-50/70 overflow-hidden shadow-2xs p-2.5 space-y-1 text-[11px]"
                      >
                        <div className="flex items-center justify-between font-bold text-indigo-900">
                          <span>通用商品购买单子</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-white text-indigo-700 border border-indigo-200">
                            {m.orderSheet.status === 'pending_buyer'
                              ? '待买家填写确认'
                              : m.orderSheet.status === 'submitted_paid'
                              ? '已付款'
                              : '已选货到付款'}
                          </span>
                        </div>
                        <div className="text-zinc-800 font-semibold">
                          {m.orderSheet.productTitle}（{m.orderSheet.spec}）· 谈拢价 ¥
                          {m.orderSheet.negotiatedPrice.toFixed(2)}
                        </div>
                        <div className="text-[10px] text-zinc-600">
                          收件：{m.orderSheet.recipientName} · {m.orderSheet.address}
                        </div>
                        <div className="text-[10px] text-zinc-500">
                          预计送达：{m.orderSheet.expectedDeliveryDate}
                        </div>
                      </div>
                    ) : (
                      <div
                        key={idx}
                        className={`text-[11.5px] px-3 py-2 rounded-xl leading-relaxed ${
                          m.sender === 'buyer'
                            ? 'bg-[#F7F8FA] text-zinc-800 border border-zinc-200/70'
                            : 'bg-zinc-900 text-white ml-6'
                        }`}
                      >
                        <span className="font-bold mr-1">
                          {m.sender === 'buyer' ? `${inq.buyerAlias}：` : '我：'}
                        </span>
                        {m.text}
                      </div>
                    )
                  )}
                </div>
                <div className="flex items-center gap-1.5 pt-1">
                  <input
                    type="text"
                    value={replyDrafts[inq.id] || ''}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [inq.id]: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleReplyInquiry(inq.id);
                    }}
                    placeholder="回复讲价、规格或发货时间…"
                    className="flex-1 min-w-0 h-9 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
                  />
                  <button
                    type="button"
                    disabled={!(replyDrafts[inq.id] || '').trim()}
                    onClick={() => handleReplyInquiry(inq.id)}
                    className="h-9 px-3 rounded-xl bg-zinc-900 disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1 shrink-0"
                  >
                    <Send className="w-3 h-3" />
                    <span>回复</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenNegotiatedSheet(inq)}
                    title="发送通用商品购买单子"
                    aria-label="发送通用商品购买单子"
                    className="w-9 h-9 rounded-full bg-zinc-100 hover:bg-zinc-200 border border-zinc-300 text-zinc-800 flex items-center justify-center shrink-0 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab: 买家好评留言 (含店主回复功能) */}
      {tab === 'reviews' && (
        <div className="space-y-2.5">
          {shopState.reviews.length === 0 ? (
            <div className="bg-white border border-zinc-200 rounded-2xl p-6 text-center text-xs text-zinc-400">
              买家签收商品后会自动为你给予评价与留言，你也可以回复买家
            </div>
          ) : (
            shopState.reviews.map((rev) => (
              <div
                key={rev.id}
                className="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-2 shadow-2xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-zinc-900">{rev.buyerAlias}</span>
                  <span className="text-[11px] font-bold text-amber-500">
                    {'★'.repeat(rev.stars)}{'☆'.repeat(Math.max(0, 5 - rev.stars))}{' '}
                    {rev.stars >= 4 ? '好评' : rev.stars === 3 ? '中评' : '差评'}
                  </span>
                </div>
                <div className="text-[10.5px] text-zinc-400">商品：{rev.productTitle}</div>
                <p className="text-xs text-zinc-700 leading-relaxed">{rev.comment}</p>

                {rev.sellerReply && (
                  <div className="rounded-xl bg-[#F7F8FA] border border-zinc-200/80 p-2.5 space-y-0.5">
                    <div className="text-[10.5px] font-bold text-zinc-700">
                      {shopState.shopName || '我的小铺'}（店主）回复：
                    </div>
                    <p className="text-[11.5px] text-zinc-600 leading-relaxed">{rev.sellerReply}</p>
                  </div>
                )}

                <div className="flex items-center gap-1.5 pt-1">
                  <input
                    type="text"
                    value={reviewReplyDrafts[rev.id] || ''}
                    onChange={(e) =>
                      setReviewReplyDrafts((prev) => ({ ...prev, [rev.id]: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleReplyBuyerReview(rev.id);
                    }}
                    placeholder={rev.sellerReply ? '重新编辑回复内容…' : '回复这位买家的评价…'}
                    className="flex-1 min-w-0 h-8 px-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-[11.5px] text-zinc-900 focus:outline-none focus:border-zinc-400"
                  />
                  <button
                    type="button"
                    disabled={!(reviewReplyDrafts[rev.id] || '').trim()}
                    onClick={() => handleReplyBuyerReview(rev.id)}
                    className="h-8 px-3 rounded-xl bg-zinc-900 disabled:opacity-40 text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
                  >
                    <Send className="w-3 h-3" />
                    <span>回复</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Edit Shop Name & Avatar Modal */}
      {editingShop && (
        <div
          onClick={() => setEditingShop(false)}
          className="absolute inset-0 z-40 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[310px] rounded-[26px] bg-white border border-zinc-200 p-4 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-zinc-900">修改店铺信息</span>
              <button type="button" onClick={() => setEditingShop(false)}>
                <X className="w-4 h-4 text-zinc-400" />
              </button>
            </div>
            <div className="flex items-center gap-3">
              <AvatarImg
                src={draftShopAvatar}
                name={draftShopName || '店'}
                sizeClass="w-12 h-12"
                roundedClass="rounded-2xl"
              />
              <input
                ref={shopAvatarInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleSellerImagePick(e, setDraftShopAvatar)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => shopAvatarInputRef.current?.click()}
                className="px-3 py-1.5 rounded-xl bg-zinc-100 border border-zinc-200 text-xs font-bold text-zinc-700 inline-flex items-center gap-1"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>更换店标</span>
              </button>
            </div>
            <input
              type="text"
              value={draftShopName}
              onChange={(e) => setDraftShopName(e.target.value)}
              placeholder="输入店铺名称"
              className="w-full h-10 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
            />
            <button
              type="button"
              onClick={() => {
                onUpdateShopState((prev) => ({
                  ...prev,
                  shopName: draftShopName.trim() || '我的小铺',
                  shopAvatar: draftShopAvatar,
                }));
                setEditingShop(false);
                onShowToast('店铺名称与头像已保存');
              }}
              className="w-full h-10 rounded-xl bg-zinc-900 text-white text-xs font-bold"
            >
              保存店铺资料
            </button>
          </div>
        </div>
      )}

      {/* Publish New Product Modal */}
      {addingProduct && (
        <div
          onClick={() => setAddingProduct(false)}
          className="absolute inset-0 z-40 bg-black/45 backdrop-blur-xs flex items-end justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-h-[88%] overflow-y-auto phone-scroll rounded-t-[28px] bg-white border-t border-zinc-200 p-4 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-zinc-900">上架新商品</span>
              <button type="button" onClick={() => setAddingProduct(false)}>
                <X className="w-4 h-4 text-zinc-400" />
              </button>
            </div>

            <div className="flex flex-col items-center gap-2">
              <label className="relative block w-44 aspect-square rounded-2xl bg-zinc-50 border border-dashed border-zinc-300 cursor-pointer overflow-hidden shadow-2xs">
                {pImage ? (
                  <>
                    <img
                      src={pImage}
                      alt="商品预览"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-center"
                    />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-2.5 pb-2 pt-5 flex items-baseline justify-between text-white">
                      <span className="text-[10.5px] font-bold truncate pr-1">
                        {pTitle.trim() || '商品预览'}
                      </span>
                      <span className="text-xs font-extrabold tabular-nums shrink-0">
                        ¥{Math.max(1, Number(parseFloat(pPrice || '0') || 39)).toFixed(2)}
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-zinc-500 px-3 text-center">
                    <Camera className="w-6 h-6" />
                    <span className="text-[11px] font-bold">上传正方形商品照</span>
                  </div>
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleSellerImagePick(e, setPImage)}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  setCatalogCategory('全部');
                  setCatalogQuery('');
                  setCatalogPickerTarget('new_product');
                }}
                className="px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-[11px] font-bold text-zinc-800 inline-flex items-center gap-1.5"
              >
                <Link2 className="w-3.5 h-3.5 text-sky-600" />
                <span>{pLinkedCatalog ? '更换链接的商城商品' : '从商城选品并链接商品'}</span>
              </button>

              {pLinkedCatalog && (
                <div className="w-full rounded-xl bg-sky-50 border border-sky-200 px-2.5 py-2 flex items-center gap-2 text-[11px]">
                  <img
                    src={pLinkedCatalog.imageUrl}
                    alt={pLinkedCatalog.name}
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-lg object-contain bg-white shrink-0 border border-sky-200"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-sky-900 truncate">
                      已链接商城：{pLinkedCatalog.name}
                    </div>
                    <div className="text-[10px] text-sky-700 truncate">
                      {pLinkedCatalog.shopName} · ¥{pLinkedCatalog.price.toFixed(2)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPLinkedCatalog(null)}
                    className="text-sky-500 hover:text-sky-800 p-1 shrink-0"
                    title="解除链接"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            <input
              type="text"
              value={pTitle}
              onChange={(e) => setPTitle(e.target.value)}
              placeholder="商品名称（必填，如：手工奶油陶瓷杯）"
              className="w-full h-10 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
            />

            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                step="0.01"
                min="1"
                value={pPrice}
                onChange={(e) => setPPrice(e.target.value)}
                placeholder="价格（元）"
                className="h-10 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
              />
              <input
                type="number"
                min="1"
                value={pStock}
                onChange={(e) => setPStock(e.target.value)}
                placeholder="库存件数"
                className="h-10 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
              />
            </div>

            <input
              type="text"
              value={pSpecs}
              onChange={(e) => setPSpecs(e.target.value)}
              placeholder="规格 / 尺寸（如：350ml · 象牙白）"
              className="w-full h-10 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
            />

            <textarea
              rows={2}
              value={pDesc}
              onChange={(e) => setPDesc(e.target.value)}
              placeholder="商品文字介绍（成色、材质、发货时间等）"
              className="w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400 resize-none"
            />

            <button
              type="button"
              onClick={handlePublishProduct}
              className="w-full h-11 rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>确认上架</span>
            </button>
          </div>
        </div>
      )}

      {/* Shipping Confirmation Modal (auto-filled random recipient & phone) */}
      {shippingOrder && (
        <div
          onClick={() => setShippingOrder(null)}
          className="absolute inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[320px] rounded-[26px] bg-white border border-zinc-200 p-4 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-zinc-900">填写发货信息</span>
              <button type="button" onClick={() => setShippingOrder(null)}>
                <X className="w-4 h-4 text-zinc-400" />
              </button>
            </div>
            <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-2.5 space-y-1 text-[11px]">
              <div className="font-bold text-zinc-900">
                商品：{shippingOrder.productTitle} × {shippingOrder.qty}
              </div>
              <div className="text-zinc-600">
                付款状态：
                <span className={shippingOrder.paid ? 'text-emerald-600 font-bold' : 'text-amber-600 font-bold'}>
                  {shippingOrder.paid
                    ? '已付款（刷卡支付）'
                    : '未付款（货到付款，签收后入账）'}
                </span>
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-zinc-500">
                <span>收件人姓名（已自动填写）</span>
                <button
                  type="button"
                  onClick={() => {
                    const r = generateRandomRecipient();
                    setShipRecipient(r.name);
                    setShipPhone(r.phone);
                  }}
                  className="text-sky-600 font-bold"
                >
                  随机换一个
                </button>
              </div>
              <input
                type="text"
                value={shipRecipient}
                onChange={(e) => setShipRecipient(e.target.value)}
                className="w-full h-9 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900"
              />
              <label className="block text-[11px] text-zinc-500">收件人电话</label>
              <input
                type="text"
                value={shipPhone}
                onChange={(e) => setShipPhone(e.target.value)}
                className="w-full h-9 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 tabular-nums"
              />
            </div>
            <button
              type="button"
              onClick={handleConfirmShip}
              className="w-full h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold"
            >
              确认发货
            </button>
          </div>
        </div>
      )}

      {/* Auto-Sent Seller Electronic Receipt Modal */}
      {receiptPreview && (
        <div
          onClick={() => setReceiptPreview(null)}
          className="absolute inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[305px] rounded-[24px] bg-white border border-zinc-200 overflow-hidden shadow-2xl"
          >
            <div className="px-4 py-3 bg-emerald-600 text-white flex items-center justify-between text-xs font-bold">
              <span>电子收据</span>
              <button type="button" onClick={() => setReceiptPreview(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-2 text-[11.5px]">
              <div className="text-center pb-2 border-b border-dashed border-zinc-200">
                <div className="text-zinc-400 text-[10.5px]">{shopState.shopName}</div>
                <div className="text-2xl font-extrabold text-zinc-900 tabular-nums">
                  ¥{receiptPreview.total.toFixed(2)}
                </div>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">单号</span>
                <span className="font-mono text-zinc-800">{receiptPreview.receiptNo}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">商品</span>
                <span className="font-bold text-zinc-900">{receiptPreview.productTitle}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">收件人</span>
                <span className="text-zinc-800">
                  {receiptPreview.recipientName} ({receiptPreview.recipientPhone})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">结算方式</span>
                <span className="text-emerald-700 font-bold">
                  {receiptPreview.paymentMethod === 'card' ? '刷卡支付 · 已入账' : '货到付款 · 已签收入账'}
                </span>
              </div>
              <ReceiptBarcodeSvg code={receiptPreview.receiptNo || `SR${receiptPreview.id.slice(-8)}`} />
            </div>
          </div>
        </div>
      )}

      {/* Generic Negotiated Purchase Sheet Modal */}
      {orderSheetTargetInq && (
        <div
          onClick={() => setOrderSheetTargetInq(null)}
          className="absolute inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-h-[86%] overflow-y-auto phone-scroll rounded-t-[28px] bg-white border-t border-zinc-200 p-4 space-y-2.5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold text-zinc-900">
                发送通用商品购买单子 · {orderSheetTargetInq.buyerAlias}
              </span>
              <button type="button" onClick={() => setOrderSheetTargetInq(null)}>
                <X className="w-4 h-4 text-zinc-400" />
              </button>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-[11px] font-bold text-zinc-500">商品名字</label>
                <button
                  type="button"
                  onClick={() => {
                    setCatalogCategory('全部');
                    setCatalogQuery('');
                    setCatalogPickerTarget({ kind: 'order_sheet' });
                  }}
                  className="text-[11px] font-bold text-sky-600 hover:text-sky-800 inline-flex items-center gap-1"
                >
                  <Link2 className="w-3 h-3" />
                  <span>从商城选品</span>
                </button>
              </div>
              <input
                type="text"
                value={sheetProductTitle}
                onChange={(e) => setSheetProductTitle(e.target.value)}
                className="w-full h-9 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-zinc-900"
              />

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-500 mb-1">购买规格/颜色</label>
                  <input
                    type="text"
                    value={sheetSpec}
                    onChange={(e) => setSheetSpec(e.target.value)}
                    placeholder="如：米白色 M码"
                    className="w-full h-9 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-500 mb-1">谈拢后的价格（元）</label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    value={sheetPrice}
                    onChange={(e) => setSheetPrice(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-zinc-900 tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-500 mb-1">收件人</label>
                  <input
                    type="text"
                    value={sheetRecipient}
                    onChange={(e) => setSheetRecipient(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-500 mb-1">预计送达时间</label>
                  <input
                    type="text"
                    value={sheetDeliveryDate}
                    onChange={(e) => setSheetDeliveryDate(e.target.value)}
                    placeholder="例如：3月12日前送达"
                    className="w-full h-9 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-zinc-900"
                  />
                </div>
              </div>

              <label className="block text-[11px] font-bold text-zinc-500">收货地址</label>
              <input
                type="text"
                value={sheetAddress}
                onChange={(e) => setSheetAddress(e.target.value)}
                className="w-full h-9 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-zinc-900"
              />

              <div className="grid grid-cols-2 gap-2 pt-1">
                {(['card', 'cod'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setSheetPayMethod(m)}
                    className={`h-9 rounded-xl text-xs font-bold border ${
                      sheetPayMethod === m
                        ? 'bg-zinc-900 text-white border-zinc-900'
                        : 'bg-zinc-50 text-zinc-600 border-zinc-200'
                    }`}
                  >
                    {m === 'card' ? '刷卡立即付款' : '货到付款'}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleSendNegotiatedSheet}
              className="w-full h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-extrabold"
            >
              发送购买单子给买家
            </button>
          </div>
        </div>
      )}

      {/* Square Mall Product Link Picker Modal */}
      {catalogPickerTarget && (
        <div
          onClick={() => setCatalogPickerTarget(null)}
          className="absolute inset-0 z-[60] bg-black/50 backdrop-blur-xs flex items-end justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full h-[86%] rounded-t-[28px] bg-[#F7F8FA] border-t border-zinc-200 flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="px-4 py-3 bg-white border-b border-zinc-200 flex items-center justify-between shrink-0">
              <div>
                <div className="text-sm font-extrabold text-zinc-900">选择商城商品链接</div>
                <div className="text-[10.5px] text-zinc-400">正方形商品卡片展示商品照与价格，点击即可链接</div>
              </div>
              <button
                type="button"
                onClick={() => setCatalogPickerTarget(null)}
                className="p-1 text-zinc-400 hover:text-zinc-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-3 pt-2.5 pb-2 bg-white border-b border-zinc-200 space-y-2 shrink-0">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={catalogQuery}
                  onChange={(e) => setCatalogQuery(e.target.value)}
                  placeholder="搜索商城商品名称或店铺名…"
                  className="w-full h-8 pl-8 pr-3 rounded-xl bg-zinc-100 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
                />
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {SHOP_CATEGORIES.map((cat) => (
                  <button
                    key={`cat_pick_${cat}`}
                    type="button"
                    onClick={() => setCatalogCategory(cat)}
                    className={`px-2.5 py-1 rounded-xl text-[10.5px] font-bold whitespace-nowrap transition-colors ${
                      catalogCategory === cat
                        ? 'bg-zinc-900 text-white'
                        : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 grid grid-cols-2 gap-2.5 phone-scroll content-start">
              {SHOP_CATALOG.filter((cp) => {
                if (catalogCategory !== '全部' && cp.category !== catalogCategory) return false;
                const q = catalogQuery.trim().toLowerCase();
                if (!q) return true;
                return (
                  cp.name.toLowerCase().includes(q) ||
                  cp.shopName.toLowerCase().includes(q) ||
                  cp.category.toLowerCase().includes(q)
                );
              }).map((cp) => {
                const isSelected =
                  (catalogPickerTarget === 'new_product' && pLinkedCatalog?.id === cp.id) ||
                  (typeof catalogPickerTarget === 'object' &&
                    catalogPickerTarget.kind === 'link_existing' &&
                    shopState.products.find((sp) => sp.id === catalogPickerTarget.productId)
                      ?.linkedCatalogId === cp.id);
                return (
                  <button
                    key={`cpick_${cp.id}`}
                    type="button"
                    onClick={() => {
                      if (catalogPickerTarget === 'new_product') {
                        setPLinkedCatalog(cp);
                        if (!pImage || pImage.startsWith('/') || pImage.includes('assets')) {
                          setPImage(cp.imageUrl);
                        }
                        if (!pTitle.trim()) setPTitle(cp.name);
                        if (!pPrice || pPrice === '39.00') setPPrice(cp.price.toFixed(2));
                        if (!pSpecs.trim()) setPSpecs(cp.tagLabel || `${cp.category} · 标准规格`);
                        if (!pDesc.trim()) setPDesc(cp.description);
                        onShowToast(`已链接商城「${cp.name}」`);
                      } else if (catalogPickerTarget.kind === 'link_existing') {
                        const targetProdId = catalogPickerTarget.productId;
                        onUpdateShopState((prev) => ({
                          ...prev,
                          products: prev.products.map((sp) =>
                            sp.id === targetProdId
                              ? {
                                  ...sp,
                                  linkedCatalogId: cp.id,
                                  linkedShopName: cp.shopName,
                                  linkedCatalogPrice: cp.price,
                                }
                              : sp
                          ),
                        }));
                        onShowToast(`已将该商品链接到商城「${cp.name}」`);
                      } else if (catalogPickerTarget.kind === 'order_sheet') {
                        setSheetProductTitle(cp.name);
                        setSheetPrice(cp.price.toFixed(2));
                        setSheetSpec(cp.tagLabel || `${cp.category} · 标准规格`);
                        onShowToast(`已带入商城商品「${cp.name}」`);
                      }
                      setCatalogPickerTarget(null);
                    }}
                    className={`group relative aspect-square rounded-2xl bg-white overflow-hidden text-left shadow-xs border transition-colors ${
                      isSelected ? 'border-sky-600 ring-2 ring-sky-500/30' : 'border-zinc-200 hover:border-zinc-400'
                    }`}
                  >
                    <img
                      src={cp.imageUrl}
                      alt={cp.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300"
                    />
                    {isSelected && (
                      <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-sky-600 text-white flex items-center justify-center shadow">
                        <Check className="w-3 h-3" />
                      </span>
                    )}
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/48 to-transparent pt-7 pb-2 px-2">
                      <div className="text-[11px] font-bold text-white truncate leading-tight">
                        {cp.name}
                      </div>
                      <div className="flex items-baseline justify-between gap-1 mt-0.5">
                        <span className="text-xs font-extrabold text-white tabular-nums">
                          ¥{cp.price.toFixed(2)}
                        </span>
                        <span className="text-[9.5px] text-white/75 truncate">
                          {cp.shopName}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
