import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  CornerUpLeft,
  CornerUpRight,
  CreditCard,
  MapPin,
  MessageSquare,
  Minus,
  Navigation,
  PackageCheck,
  Phone,
  PhoneCall,
  Plus,
  ReceiptText,
  Search,
  Send,
  ShoppingBag,
  Star,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import { ShopAddress, TakeoutDeliveryOrder, UserLocationSnapshot } from '../../types';
import { PhoneStatusBar } from '../PhoneStatusBar';
import { playReceiptSignBeep } from '../../utils/sound';
import { PaymentTicketModal } from './ChatInteractiveModals';
import { PosCardTerminalStage } from '../PosCardTerminalModal';
import { TakeoutReceiptPrinterModal } from '../TakeoutReceiptPrinterModal';
import {
  buildTakeoutShopsForCycle,
  computeThresholdDiscount,
  getShopDiscountSummaryBadge,
  getTakeoutShopById,
  getTakeoutShopByName,
  TAKEOUT_RIDER_POOL,
  TAKEOUT_ROUTE_TEMPLATES,
  TakeoutMenuDish,
  TakeoutRoutePoint,
  TakeoutShop,
} from '../../data/takeoutCatalog';

interface TakeoutAppProps {
  timeText: string;
  recipientDefaultName: string;
  addresses: ShopAddress[];
  gpsLocation?: UserLocationSnapshot;
  walletBalance: number;
  extraCards?: Array<{ id: string; name: string; cardNumber: string; createdAt: number }>;
  onAddExtraCard?: (name: string) => { id: string; name: string; cardNumber: string; createdAt: number } | void;
  takeoutOrders: TakeoutDeliveryOrder[];
  refreshCycle?: number;
  lastRefreshAt?: number;
  onRefreshCycle?: () => void;
  onUpdateTakeoutOrders: (updater: (prev: TakeoutDeliveryOrder[]) => TakeoutDeliveryOrder[]) => void;
  onDeductWallet: (amount: number, title: string, subtitle: string) => void;
  onCancelOrder?: (order: TakeoutDeliveryOrder) => void;
  onBack: () => void;
}

interface DishCustomOption {
  id: string;
  category: string;
  label: string;
  deltaPrice: number;
}

interface CartLineItem {
  key: string;
  dishId: string;
  title: string;
  basePrice: number;
  extrasPrice: number;
  unitPrice: number;
  qty: number;
  photo: string;
  spiceLevel?: SpiceLevel;
  customizations: string[];
}

const SPICE_LEVELS = ['不要辣', '小辣', '中辣', '特辣'] as const;
type SpiceLevel = (typeof SPICE_LEVELS)[number];

function analyzeDishCustomizationOptions(foodTitle: string): DishCustomOption[] {
  const t = foodTitle.trim();
  if (/牛肉面|牛腩面|牛杂|捞面|拉面|汤面|面条|米线|米粉|河粉|粉丝|意面|面/.test(t)) {
    const hasBeef = /牛/.test(t);
    return [
      { id: 'opt_noodle_more', category: '面量与主食', label: '面多一点', deltaPrice: 4 },
      { id: 'opt_noodle_less', category: '面量与主食', label: '面少一点', deltaPrice: 0 },
      { id: 'opt_meat_more', category: '加料加菜', label: hasBeef ? '料多一点（加牛肉）' : '料多一点', deltaPrice: 8 },
      { id: 'opt_egg', category: '加料加菜', label: '加溏心卤蛋', deltaPrice: 3 },
      { id: 'opt_veg_more', category: '加料加菜', label: '青菜加量', deltaPrice: 2 },
      { id: 'opt_soup_less', category: '汤底与口味', label: '汤少一点', deltaPrice: 0 },
      { id: 'opt_soup_more', category: '汤底与口味', label: '高汤多一点', deltaPrice: 0 },
      { id: 'opt_no_garlic', category: '忌口偏好', label: '不要蒜', deltaPrice: 0 },
      { id: 'opt_no_scallion', category: '忌口偏好', label: '不要葱花', deltaPrice: 0 },
      { id: 'opt_no_coriander', category: '忌口偏好', label: '不要香菜', deltaPrice: 0 },
    ];
  }
  if (/猪排|蛋包|盖饭|拌饭|炒饭|便当|烤肉饭|定食|焗饭|秋刀鱼|饭|鸡/.test(t)) {
    return [
      { id: 'opt_rice_more', category: '主食份量', label: '米饭多一点', deltaPrice: 2 },
      { id: 'opt_rice_less', category: '主食份量', label: '少饭', deltaPrice: 0 },
      { id: 'opt_main_more', category: '加料加菜', label: '料多一点（加主肉）', deltaPrice: 9 },
      { id: 'opt_egg', category: '加料加菜', label: '加滑蛋/太阳蛋', deltaPrice: 3 },
      { id: 'opt_sauce_more', category: '汤汁与口味', label: '酱汁多一点', deltaPrice: 0 },
      { id: 'opt_less_oil', category: '汤汁与口味', label: '少油清淡', deltaPrice: 0 },
      { id: 'opt_no_garlic', category: '忌口偏好', label: '不要蒜', deltaPrice: 0 },
      { id: 'opt_no_scallion', category: '忌口偏好', label: '不要葱花', deltaPrice: 0 },
      { id: 'opt_no_carrot', category: '忌口偏好', label: '不要胡萝卜', deltaPrice: 0 },
    ];
  }
  if (/关东煮|麻辣烫|砂锅|米糕|火锅|冒菜|寿喜锅|虾饺|烧卖|叉烧|章鱼|烤|串|寿司|刺/.test(t)) {
    return [
      { id: 'opt_beef_roll', category: '加料加菜', label: '料多一点（加肥牛卷）', deltaPrice: 9 },
      { id: 'opt_balls', category: '加料加菜', label: '加手打丸子', deltaPrice: 6 },
      { id: 'opt_radish', category: '加料加菜', label: '加煮白萝卜/时蔬', deltaPrice: 3 },
      { id: 'opt_soup_less', category: '汤底与口味', label: '汤少一点', deltaPrice: 0 },
      { id: 'opt_soup_more', category: '汤底与口味', label: '汤底/蘸酱多一点', deltaPrice: 0 },
      { id: 'opt_no_garlic', category: '忌口偏好', label: '不要蒜', deltaPrice: 0 },
      { id: 'opt_no_scallion', category: '忌口偏好', label: '不要葱花', deltaPrice: 0 },
      { id: 'opt_no_coriander', category: '忌口偏好', label: '不要香菜', deltaPrice: 0 },
    ];
  }
  if (/苏打|拿铁|咖啡|奶茶|果茶|鲜饮|冷萃|抹茶|茶|美式|奶/.test(t)) {
    return [
      { id: 'opt_hot', category: '温度与冰度', label: '改做热饮', deltaPrice: 0 },
      { id: 'opt_less_ice', category: '温度与冰度', label: '少冰', deltaPrice: 0 },
      { id: 'opt_no_ice', category: '温度与冰度', label: '去冰', deltaPrice: 0 },
      { id: 'opt_half_sugar', category: '甜度选择', label: '五分半糖', deltaPrice: 0 },
      { id: 'opt_less_sugar', category: '甜度选择', label: '三分微糖', deltaPrice: 0 },
      { id: 'opt_no_sugar', category: '甜度选择', label: '不另外加糖', deltaPrice: 0 },
      { id: 'opt_boba', category: '加料升级', label: '料多一点（加脆波波）', deltaPrice: 3 },
      { id: 'opt_cream_top', category: '加料升级', label: '加厚芝士奶盖', deltaPrice: 4 },
    ];
  }
  if (/蛋糕|千层|甜品|烘焙|吐司|布丁|面包|蛋糕卷|冰粉|果切|果杯|沙拉|碗/.test(t)) {
    return [
      { id: 'opt_cut', category: '规格与分切', label: '帮忙分切小块', deltaPrice: 0 },
      { id: 'opt_cutlery', category: '规格与分切', label: '多配一套叉勺', deltaPrice: 0 },
      { id: 'opt_cream_more', category: '加料加味', label: '料多一点（奶油/酱汁）', deltaPrice: 4 },
      { id: 'opt_nuts', category: '加料加味', label: '加烤坚果碎', deltaPrice: 3 },
      { id: 'opt_less_sweet', category: '口味偏好', label: '少糖微甜', deltaPrice: 0 },
      { id: 'opt_no_fruit', category: '忌口偏好', label: '不要果干/糖粉装饰', deltaPrice: 0 },
    ];
  }
  return [
    { id: 'opt_portion_more', category: '份量调整', label: '料多一点', deltaPrice: 7 },
    { id: 'opt_noodle_more', category: '份量调整', label: '主食多一点', deltaPrice: 4 },
    { id: 'opt_soup_less', category: '汤汁调味', label: '汤少一点', deltaPrice: 0 },
    { id: 'opt_no_garlic', category: '忌口偏好', label: '不要蒜', deltaPrice: 0 },
    { id: 'opt_no_scallion', category: '忌口偏好', label: '不要葱花', deltaPrice: 0 },
    { id: 'opt_no_coriander', category: '忌口偏好', label: '不要香菜', deltaPrice: 0 },
  ];
}

const RIDER_POOL = TAKEOUT_RIDER_POOL;
type RoutePoint = TakeoutRoutePoint;
const ROUTE_TEMPLATES = TAKEOUT_ROUTE_TEMPLATES;

/**
 * Strip all parenthetical notes and truncate cleanly at "号" (no parentheses or extra unit text).
 */
export function cleanTakeoutAddress(raw: string): string {
  const withoutParens = String(raw || '')
    .replace(/（[^）]*）/g, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/[·•]/g, ' ')
    .replace(/\s+/g, '')
    .trim();
  if (!withoutParens) return '半山林荫道19号';
  const haoIdx = withoutParens.indexOf('号');
  if (haoIdx !== -1) {
    return withoutParens.slice(0, haoIdx + 1);
  }
  return withoutParens;
}

function buildUniqueTakeoutSellerReply(
  shopName: string,
  foodTitle: string,
  ratingLabel: '好评' | '中评' | '差评',
  stars: number,
  comment: string,
  usedReplies: string[]
): { sellerAlias: string; sellerReply: string } {
  const sellerAlias = `${shopName || '本店'} · 掌柜`;
  const snippet = comment.trim().slice(0, 14);
  let pool: string[];

  if (ratingLabel === '好评' || stars >= 4) {
    pool = [
      `感谢点选「${foodTitle}」，后厨今天现做现装送出，合胃口就是「${shopName}」最大的动力。`,
      `感谢您的${stars}星认可${snippet ? `（「${snippet}」）` : ''}，保温封口我们每单都会认真核对，欢迎下次再来品尝。`,
      `看到食客喜欢「${foodTitle}」十分开心，后厨师傅今天专门调好了火候，祝用餐愉快。`,
      `感谢五星鼓励，每份「${foodTitle}」出餐前均已复称配菜与汤量，欢迎常来。`,
      `谢谢支持「${shopName}」，能够将热乎的「${foodTitle}」稳妥送到您手里就放心了。`,
      `已收到好评反馈，下次如有忌口或加料需求，直接在规格里勾选即可。`,
      `很高兴「${foodTitle}」正合您的口味，配菜与主食都是当日现配，祝每天都有好胃口。`,
      `多谢细致评价${snippet ? `，尤其感谢提到「${snippet}」` : ''}，欢迎下次继续尝试店内其他菜品。`,
    ];
  } else if (ratingLabel === '中评' || stars === 3) {
    pool = [
      `感谢对「${foodTitle}」的坦诚反馈，出餐火候和包装保温我们会对照本单复盘优化。`,
      `感谢中肯建议，若这次「${foodTitle}」咸淡或分装未完全合口，下次下单勾选规格备注即可微调。`,
      `抱歉本次仅获得三星体验，店长已记录您对「${foodTitle}」的建议，马上核查打包流程。`,
    ];
  } else {
    pool = [
      `非常抱歉这次「${foodTitle}」未能让您满意，已记录对应班次核查备餐细节。`,
      `抱歉带来不佳体验${snippet ? `（关于「${snippet}」）` : ''}，「${shopName}」立即整改汤汁分装与交接时效。`,
      `十分抱歉此次餐品体验欠佳，您的意见会原封不动转交后厨班长改进。`,
    ];
  }

  const unused = pool.filter((r) => !usedReplies.includes(r));
  if (unused.length > 0) {
    return { sellerAlias, sellerReply: unused[Math.floor(Math.random() * unused.length)] };
  }
  const fallback = pool[Math.floor(Math.random() * pool.length)];
  return { sellerAlias, sellerReply: `${fallback}（回执 #${String(Date.now()).slice(-4)}）` };
}

function buildShopDinerReviews(shop: TakeoutShop, cycle = 0) {
  const seed =
    Array.from(shop.id + shop.name).reduce((acc, ch, i) => acc + ch.charCodeAt(0) * (i + 3), 0) +
    cycle * 37;
  const d0 = shop.dishes[0]?.title || '招牌主食';
  const d1 = shop.dishes[1]?.title || d0;
  const d2 = shop.dishes[2]?.title || d1;
  const diners = [
    '加冰绿茶控',
    '今晚点个夜宵',
    '匿名食客',
    '半糖去珍珠',
    '加班回魂饭',
    '路口煎饼侠',
    '早八咖啡党',
    '米饭干饭王',
    '不放香菜联盟',
  ];
  const templates = [
    {
      stars: 5,
      text: (a: string) => `${a} 送到还是热乎的，封口严实一滴汤都没洒出来，分量刚好。`,
      reply: (a: string, _b: string, _c: string, s: string) =>
        `感谢肯定，「${a}」采用加厚防漏扣盖打包，「${s}」欢迎常来点单。`,
    },
    {
      stars: 4,
      text: (_a: string, b: string) => `${b} 味道挺在线，配的小碟蘸料略微偏少，不过整体很香。`,
      reply: (_a: string, b: string) =>
        `已记下您的建议，后续出餐「${b}」会多配一小盒蘸料，谢谢提醒。`,
    },
    {
      stars: 5,
      text: (_a: string, _b: string, c: string) => `连着两天点 ${c}，备注不要蒜和香菜都准确照做了，很省心。`,
      reply: (_a: string, _b: string, c: string) =>
        `感谢回头客支持，「${c}」的忌口小票我们每单都会高亮标出。`,
    },
    {
      stars: 3,
      text: (a: string) => `${a} 口味不错，晚高峰出餐比预估多等了七八分钟，勉强赶上饭点。`,
      reply: (a: string, _b: string, _c: string, s: string) =>
        `晚高峰让您久等实在抱歉，「${s}」已增派人手提前备齐「${a}」配料。`,
    },
    {
      stars: 5,
      text: (_a: string, b: string) => `选了面多一点和汤少一点，${b} 泡着吃正合适，没有坨掉。`,
      reply: (_a: string, b: string) =>
        `感谢反馈，「${b}」选用现煮分装盒，就是为了保证送到依然劲道。`,
    },
    {
      stars: 4,
      text: (_a: string, _b: string, c: string) => `${c} 配料挺扎实，骑手提前五分钟送到门口了。`,
      reply: (_a: string, _b: string, c: string) =>
        `谢谢点赞，后厨一直按标准克重出餐「${c}」，祝您用餐愉快。`,
    },
  ];
  const reviewCount = 2 + (seed % 5); // Variable review count: 2..6 per shop
  return Array.from({ length: reviewCount }, (_, i) => {
    const t = templates[(seed + i * 2) % templates.length];
    return {
      buyer: diners[(seed + i * 3) % diners.length],
      stars: t.stars,
      text: t.text(d0, d1, d2),
      sellerReply: t.reply(d0, d1, d2, shop.name),
    };
  });
}

function computePointAlongPolyline(
  points: RoutePoint[],
  progress: number
): { x: number; y: number; angleDeg: number; activeStepIdx: number } {
  if (points.length < 2) {
    return { x: points[0]?.x || 0, y: points[0]?.y || 0, angleDeg: 0, activeStepIdx: 0 };
  }
  const segLens: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const dx = points[i + 1].x - points[i].x;
    const dy = points[i + 1].y - points[i].y;
    const len = Math.hypot(dx, dy);
    segLens.push(len);
    totalLen += len;
  }
  if (totalLen <= 0) {
    return { x: points[0].x, y: points[0].y, angleDeg: 0, activeStepIdx: 0 };
  }
  const clamped = Math.max(0, Math.min(1, progress));
  let targetDist = clamped * totalLen;
  for (let i = 0; i < segLens.length; i++) {
    const segLen = segLens[i];
    if (targetDist <= segLen || i === segLens.length - 1) {
      const ratio = segLen > 0 ? Math.min(1, Math.max(0, targetDist / segLen)) : 0;
      const a = points[i];
      const b = points[i + 1];
      const x = a.x + (b.x - a.x) * ratio;
      const y = a.y + (b.y - a.y) * ratio;
      const angleDeg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
      return {
        x,
        y,
        angleDeg,
        activeStepIdx: ratio > 0.72 && i + 1 < points.length ? i + 1 : i,
      };
    }
    targetDist -= segLen;
  }
  const last = points[points.length - 1];
  return { x: last.x, y: last.y, angleDeg: 0, activeStepIdx: points.length - 1 };
}

/** High-contrast, complete & sharp Light-Gray Electronic Receipt Barcode SVG */
const TakeoutReceiptBarcode: React.FC<{ code: string }> = ({ code }) => {
  const seedStr = code || 'TK-884129-703';
  const bars = useMemo(() => {
    const list: Array<{ x: number; w: number; h: number }> = [];
    let cursor = 14;
    list.push({ x: cursor, w: 2.2, h: 42 });
    cursor += 4.2;
    list.push({ x: cursor, w: 2.2, h: 42 });
    cursor += 5.0;

    for (let i = 0; i < 42; i++) {
      const ch = seedStr.charCodeAt(i % seedStr.length);
      const pattern = (ch * (i + 3)) % 4;
      const width = pattern === 0 ? 3.2 : pattern === 1 ? 2.2 : pattern === 2 ? 1.6 : 2.6;
      const gap = (ch + i) % 3 === 0 ? 2.4 : 1.7;
      if (cursor + width > 236) break;
      list.push({
        x: cursor,
        w: width,
        h: i === 20 || i === 21 ? 42 : 36,
      });
      cursor += width + gap;
    }

    list.push({ x: 240, w: 2.2, h: 42 });
    list.push({ x: 244.4, w: 2.2, h: 42 });
    return list;
  }, [seedStr]);

  return (
    <div className="pt-3 border-t border-dashed border-zinc-300 flex flex-col items-center">
      <div className="w-full rounded-xl bg-white border border-zinc-300/90 px-2.5 py-2 flex flex-col items-center">
        <svg viewBox="0 0 260 48" className="w-full h-12 block" shapeRendering="crispEdges">
          <rect width="260" height="48" fill="#FFFFFF" />
          {bars.map((b, idx) => (
            <rect key={idx} x={b.x} y={3} width={b.w} height={b.h} fill="#18181B" />
          ))}
        </svg>
        <div className="text-[11px] font-mono font-bold tracking-[0.24em] text-zinc-800 mt-1 tabular-nums">
          {seedStr}
        </div>
      </div>
    </div>
  );
};

/** Light-Gray Takeout Electronic Receipt Card with Sign-off Beep ("滴滴") */
const LightGrayElectronicReceipt: React.FC<{
  order: TakeoutDeliveryOrder;
  onSignReceipt?: (orderId: string) => void;
  onOpenReview?: (order: TakeoutDeliveryOrder) => void;
}> = ({ order, onSignReceipt, onOpenReview }) => {
  const deliveryFee = typeof order.deliveryFee === 'number' ? order.deliveryFee : 3;
  const addonsTotal = (order.addons || []).reduce((acc, a) => acc + a.price * a.qty, 0);
  const discountAmount = typeof order.discountAmount === 'number' ? order.discountAmount : 0;
  const itemsList =
    order.itemsSummary && order.itemsSummary.length > 0 ? order.itemsSummary : null;
  const foodPrice = Math.max(
    0,
    Number((order.price + discountAmount - deliveryFee - addonsTotal).toFixed(2))
  );
  const receiptCode = order.receiptNo || `TK-${order.id.slice(-8).toUpperCase()}`;
  const cleanAddr = cleanTakeoutAddress(order.addressLabel);
  const isSigned = Boolean(order.signedAt);

  return (
    <div className="rounded-[22px] bg-[#ECEEEF] border border-zinc-300 text-zinc-800 shadow-xs overflow-hidden">
      <div className="px-4 py-3 bg-[#E1E4E8] border-b border-dashed border-zinc-300 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[#D3D7DD] text-zinc-700 flex items-center justify-center shrink-0">
            <ReceiptText className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[12px] font-extrabold text-zinc-800 tracking-wide truncate">
              外卖电子收据
            </div>
            <div className="text-[9.5px] font-mono text-zinc-500 uppercase tracking-wider">
              TAKEOUT E-RECEIPT
            </div>
          </div>
        </div>
        <span
          className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold shrink-0 border ${
            isSigned
              ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
              : 'bg-[#F4F5F7] border-zinc-300 text-zinc-600'
          }`}
        >
          {isSigned ? '已签收 ✓' : '待签收'}
        </span>
      </div>

      <div className="px-4 py-3 bg-[#F3F4F6] space-y-2.5 text-[11px]">
        <div className="flex items-center justify-between text-zinc-500">
          <span>商户餐厅</span>
          <span className="font-bold text-zinc-800">{order.shopName}</span>
        </div>
        <div className="flex items-center justify-between text-zinc-500">
          <span>收餐人</span>
          <span className="font-semibold text-zinc-700">{order.recipientName}</span>
        </div>
        <div className="flex items-start justify-between gap-3 text-zinc-500">
          <span className="shrink-0">送餐地址</span>
          <span className="font-semibold text-zinc-800 text-right leading-snug">{cleanAddr}</span>
        </div>
        <div className="flex items-center justify-between text-zinc-500">
          <span>专送骑手</span>
          <span className="font-semibold text-zinc-700">
            {order.riderName || '林家豪'}（{order.riderPhone || '136-8419-2074'}）
          </span>
        </div>

        <div className="pt-2 border-t border-dashed border-zinc-300 space-y-1.5">
          {itemsList ? (
            itemsList.map((it, idx) => (
              <div key={idx} className="space-y-0.5">
                <div className="flex items-center justify-between font-bold text-zinc-900">
                  <span className="truncate pr-2">
                    {it.title} × {it.qty}
                  </span>
                  <span className="tabular-nums shrink-0">
                    ¥{(it.price * it.qty).toFixed(2)}
                  </span>
                </div>
                {(it.spiceLevel || (it.dishCustomizations && it.dishCustomizations.length > 0)) && (
                  <div className="text-[10px] text-zinc-500 pl-1">
                    {[it.spiceLevel, ...(it.dishCustomizations || [])].filter(Boolean).join(' / ')}
                  </div>
                )}
              </div>
            ))
          ) : (
            <div className="flex items-center justify-between font-bold text-zinc-900">
              <span className="truncate pr-2">{order.foodTitle} × 1</span>
              <span className="tabular-nums shrink-0">¥{foodPrice.toFixed(2)}</span>
            </div>
          )}

          {!itemsList &&
            (order.spiceLevel || (order.dishCustomizations && order.dishCustomizations.length > 0)) && (
              <div className="text-[10.5px] text-zinc-600 bg-zinc-200/70 rounded-lg px-2 py-1">
                口味配菜：
                {[order.spiceLevel, ...(order.dishCustomizations || [])]
                  .filter(Boolean)
                  .join(' / ')}
              </div>
            )}
          {order.foodNote && (
            <div className="text-[10.5px] text-zinc-600 bg-zinc-200/70 rounded-lg px-2 py-1">
              食物备注：{order.foodNote}
            </div>
          )}
          {(order.addons || []).map((ad) => (
            <div key={ad.id} className="flex items-center justify-between text-zinc-600">
              <span className="truncate pr-2">
                加购 · {ad.title} × {ad.qty}
              </span>
              <span className="tabular-nums shrink-0">¥{(ad.price * ad.qty).toFixed(2)}</span>
            </div>
          ))}
          {order.riderNote && (
            <div className="text-[10.5px] text-zinc-600 bg-zinc-200/70 rounded-lg px-2 py-1">
              骑手备注：{order.riderNote}
            </div>
          )}
          <div className="flex items-center justify-between text-zinc-500">
            <span>城市专送费 & 保温包装</span>
            <span className="tabular-nums">¥{deliveryFee.toFixed(2)}</span>
          </div>
          {discountAmount > 0 && (
            <div className="flex items-center justify-between text-emerald-700 font-bold">
              <span>满额立减优惠</span>
              <span className="tabular-nums">-¥{discountAmount.toFixed(2)}</span>
            </div>
          )}
        </div>

        <div className="pt-2 border-t border-zinc-300/80 flex items-center justify-between">
          <span className="text-[11.5px] font-extrabold text-zinc-700">实付总额</span>
          <span className="text-base font-black text-zinc-900 tabular-nums">
            ¥{order.price.toFixed(2)}
          </span>
        </div>

        <div className="flex items-center justify-between text-[10px] text-zinc-400">
          <span>下单时间</span>
          <span className="tabular-nums">
            {new Date(order.createdAt).toLocaleString('zh-CN', {
              month: '2-digit',
              day: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })}
          </span>
        </div>

        <TakeoutReceiptBarcode code={receiptCode} />

        {order.review && (
          <div className="rounded-xl bg-white border border-zinc-200 p-2.5 space-y-1.5">
            <div className="flex items-center justify-between text-[10.5px]">
              <span className="font-bold text-zinc-900">我的外卖评价</span>
              <span className="font-bold text-amber-500">
                {'★'.repeat(order.review.stars)}{'☆'.repeat(Math.max(0, 5 - order.review.stars))} ·{' '}
                {order.review.ratingLabel}
              </span>
            </div>
            <p className="text-[11px] text-zinc-700 leading-relaxed">{order.review.comment}</p>
            <div className="rounded-lg bg-zinc-50 border border-zinc-200/70 px-2 py-1.5 text-[10.5px] text-zinc-600 leading-relaxed">
              <span className="font-bold text-zinc-800">{order.review.sellerAlias}：</span>
              {order.review.sellerReply}
            </div>
          </div>
        )}

        <div className="flex items-center gap-2 pt-0.5">
          {!isSigned && onSignReceipt && (
            <button
              type="button"
              onClick={() => onSignReceipt(order.id)}
              className="flex-1 h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-transform"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>签收电子收据</span>
            </button>
          )}
          {order.stage === 'completed' && !order.review && onOpenReview && (
            <button
              type="button"
              onClick={() => onOpenReview(order)}
              className="flex-1 h-10 rounded-xl bg-white hover:bg-zinc-100 border border-zinc-300 text-zinc-900 text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-2xs"
            >
              <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
              <span>去评价</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export const TakeoutApp: React.FC<TakeoutAppProps> = ({
  timeText,
  recipientDefaultName,
  addresses,
  gpsLocation,
  walletBalance,
  extraCards = [],
  onAddExtraCard,
  takeoutOrders,
  refreshCycle = 0,
  lastRefreshAt = 0,
  onRefreshCycle,
  onUpdateTakeoutOrders,
  onDeductWallet,
  onCancelOrder,
  onBack,
}) => {
  const [activeTab, setActiveTab] = useState<'order' | 'track' | 'receipts'>(() =>
    takeoutOrders.some((o) => o.stage !== 'completed') ? 'track' : 'order'
  );
  const [tabBeforeReceipts, setTabBeforeReceipts] = useState<'order' | 'track'>('order');
  const [selectedAddressId, setSelectedAddressId] = useState<string>(() => {
    const def = addresses.find((a) => a.isDefault) || addresses[0];
    return def?.id || '';
  });

  // Shop-first browsing & multi-item shop cart
  const [selectedShopId, setSelectedShopId] = useState<string | null>(null);
  const [shopSearchQuery, setShopSearchQuery] = useState('');
  const [dishCategoryFilter, setDishCategoryFilter] = useState<string>('全部');
  const [cartsByShopId, setCartsByShopId] = useState<Record<string, CartLineItem[]>>({});

  // Dish spec modal (customize before adding to shop cart)
  const [specDishModal, setSpecDishModal] = useState<{
    shop: TakeoutShop;
    dish: TakeoutMenuDish;
  } | null>(null);
  const [specOptionIds, setSpecOptionIds] = useState<string[]>([]);
  const [specSpiceLevel, setSpecSpiceLevel] = useState<SpiceLevel>('不要辣');

  // Checkout Modal State (Cart/Note -> Rider Note & Address -> Payment with Add-ons & Photos -> NFC Card Swipe)
  const [checkoutShopId, setCheckoutShopId] = useState<string | null>(null);
  const [checkoutStep, setCheckoutStep] = useState<'addons' | 'rider_note' | 'payment'>('addons');
  const [foodNoteDraft, setFoodNoteDraft] = useState('');
  const [riderNoteDraft, setRiderNoteDraft] = useState('');
  const [addonQtyMap, setAddonQtyMap] = useState<Record<string, number>>({});
  const [editableAddress, setEditableAddress] = useState(() => {
    const def = addresses.find((a) => a.isDefault) || addresses[0];
    return def ? cleanTakeoutAddress(`${def.districtName} ${def.streetDetail}`) : '半山林荫道19号';
  });
  const [cardSwipePhase, setCardSwipePhase] = useState<'idle' | 'waiting' | 'success'>('idle');
  const [showPinPayModal, setShowPinPayModal] = useState(false);

  const [nowTick, setNowTick] = useState(() => Date.now());
  const [toast, setToast] = useState('');
  const [activeChatOrderId, setActiveChatOrderId] = useState<string | null>(null);
  const [riderChatDraft, setRiderChatDraft] = useState('');
  const [activeReceiptOrderId, setActiveReceiptOrderId] = useState<string | null>(null);
  const [arrivalPopupOrderId, setArrivalPopupOrderId] = useState<string | null>(null);
  const [simulatedCallInfo, setSimulatedCallInfo] = useState<{
    riderName: string;
    riderPhone: string;
    note: string;
  } | null>(null);
  const [reviewOrderTarget, setReviewOrderTarget] = useState<TakeoutDeliveryOrder | null>(null);
  const [reviewStars, setReviewStars] = useState(5);
  const [reviewLabel, setReviewLabel] = useState<'好评' | '中评' | '差评'>('好评');
  const [reviewComment, setReviewComment] = useState('');

  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const tid = window.setTimeout(() => setToast(''), 2400);
    return () => window.clearTimeout(tid);
  }, [toast]);

  const activeAddress = useMemo(() => {
    return (
      addresses.find((a) => a.id === selectedAddressId) ||
      addresses.find((a) => a.isDefault) ||
      addresses[0]
    );
  }, [addresses, selectedAddressId]);

  const deliveryAddressLabel = useMemo(() => {
    if (activeAddress) {
      return cleanTakeoutAddress(`${activeAddress.districtName} ${activeAddress.streetDetail}`);
    }
    if (gpsLocation?.addressLabel) {
      return cleanTakeoutAddress(gpsLocation.addressLabel);
    }
    return '半山林荫道19号';
  }, [activeAddress, gpsLocation]);

  const deliveryRecipient = activeAddress?.recipient || recipientDefaultName || '用户';

  const hasOngoing = takeoutOrders.some((o) => o.stage !== 'completed');
  useEffect(() => {
    if (!hasOngoing) return;
    const tid = window.setInterval(() => {
      setNowTick(Date.now());
    }, 200);
    return () => window.clearInterval(tid);
  }, [hasOngoing]);

  // Automatic delivery stage progression
  useEffect(() => {
    if (!hasOngoing) return;
    const now = nowTick;
    let needsUpdate = false;
    let newlyArrivedId: string | null = null;

    const nextOrders = takeoutOrders.map((tk) => {
      const assignMs = tk.assignDurationMs || 42000;
      const deliveryMs = tk.deliveryDurationMs || 30000;

      if (tk.stage === 'assigning_rider' && now - tk.createdAt >= assignMs) {
        needsUpdate = true;
        return {
          ...tk,
          stage: 'delivering' as const,
          assignedAt: tk.assignedAt || now,
          riderMessages: [
            ...(tk.riderMessages || []),
            {
              id: `rm_${now}_pickup`,
              sender: 'rider' as const,
              text: `你好，我是骑手${tk.riderName || '林家豪'}，商家已制作打包完毕并交接给我了，正沿街区路线赶往「${cleanTakeoutAddress(tk.addressLabel)}」！`,
              at: now,
            },
          ],
        };
      }

      if (tk.stage === 'delivering' && tk.assignedAt && now - tk.assignedAt >= deliveryMs) {
        needsUpdate = true;
        newlyArrivedId = tk.id;
        return {
          ...tk,
          stage: 'completed' as const,
          completedAt: now,
          arrivalPopupShown: true,
          riderMessages: [
            ...(tk.riderMessages || []),
            {
              id: `rm_${now}_arrive`,
              sender: 'rider' as const,
              text: `您的外卖已送达「${cleanTakeoutAddress(tk.addressLabel)}」，请在弹出收据上点击签收哦～`,
              at: now,
            },
          ],
        };
      }

      if (tk.stage === 'arrived_pause') {
        needsUpdate = true;
        newlyArrivedId = tk.id;
        return {
          ...tk,
          stage: 'completed' as const,
          completedAt: now,
          arrivalPopupShown: true,
        };
      }

      return tk;
    });

    if (needsUpdate) {
      onUpdateTakeoutOrders(() => nextOrders);
      if (newlyArrivedId) {
        setArrivalPopupOrderId(newlyArrivedId);
      }
    }
  }, [nowTick, hasOngoing, takeoutOrders, onUpdateTakeoutOrders]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeChatOrderId, takeoutOrders]);

  const activeShops = useMemo(() => buildTakeoutShopsForCycle(refreshCycle), [refreshCycle]);

  useEffect(() => {
    if (!onRefreshCycle || !lastRefreshAt) return;
    if (Date.now() - lastRefreshAt >= 24 * 60 * 60 * 1000) {
      onRefreshCycle();
      showToast('外卖店铺与菜品已按 24 小时实时刷新');
    }
  }, [lastRefreshAt, onRefreshCycle]);

  // Derived active shop & search filtering
  const selectedShop = useMemo(
    () => (selectedShopId ? getTakeoutShopById(selectedShopId, activeShops) || null : null),
    [selectedShopId, activeShops]
  );

  const shopDishCategories = useMemo(() => {
    if (!selectedShop) return ['全部'];
    const seen = new Set<string>();
    const list = ['全部'];
    for (const d of selectedShop.dishes) {
      if (!seen.has(d.category)) {
        seen.add(d.category);
        list.push(d.category);
      }
    }
    return list;
  }, [selectedShop]);

  const filteredShops = useMemo(() => {
    const q = shopSearchQuery.trim().toLowerCase();
    if (!q) return activeShops;
    return activeShops.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.cuisine.toLowerCase().includes(q) ||
        s.tagline.toLowerCase().includes(q) ||
        s.dishes.some((d) => d.title.toLowerCase().includes(q))
    );
  }, [shopSearchQuery, activeShops]);

  const matchedDishesQuickList = useMemo(() => {
    const q = shopSearchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{ shop: TakeoutShop; dish: TakeoutMenuDish }> = [];
    for (const s of activeShops) {
      for (const d of s.dishes) {
        if (d.title.toLowerCase().includes(q)) {
          results.push({ shop: s, dish: d });
          if (results.length >= 12) return results;
        }
      }
    }
    return results;
  }, [shopSearchQuery, activeShops]);

  const openShopPage = (shop: TakeoutShop) => {
    setSelectedShopId(shop.id);
    setDishCategoryFilter('全部');
  };

  // Cart manipulation helpers
  const addLineItemToShopCart = (
    shopId: string,
    item: Omit<CartLineItem, 'qty'> & { qty?: number }
  ) => {
    const delta = item.qty ?? 1;
    setCartsByShopId((prev) => {
      const existing = prev[shopId] || [];
      const idx = existing.findIndex((x) => x.key === item.key);
      if (idx >= 0) {
        const next = existing.map((x, i) =>
          i === idx ? { ...x, qty: x.qty + delta } : x
        );
        return { ...prev, [shopId]: next };
      }
      return {
        ...prev,
        [shopId]: [...existing, { ...item, qty: delta }],
      };
    });
  };

  const updateCartLineQty = (shopId: string, lineKey: string, delta: number) => {
    setCartsByShopId((prev) => {
      const existing = prev[shopId] || [];
      const next = existing
        .map((x) => (x.key === lineKey ? { ...x, qty: x.qty + delta } : x))
        .filter((x) => x.qty > 0);
      return { ...prev, [shopId]: next };
    });
  };

  const quickAddDefaultDish = (shop: TakeoutShop, dish: TakeoutMenuDish) => {
    const key = `${dish.id}__default`;
    addLineItemToShopCart(shop.id, {
      key,
      dishId: dish.id,
      title: dish.title,
      basePrice: dish.price,
      extrasPrice: 0,
      unitPrice: dish.price,
      photo: dish.photo,
      customizations: [],
    });
  };

  const openDishSpecModal = (shop: TakeoutShop, dish: TakeoutMenuDish) => {
    setSpecDishModal({ shop, dish });
    setSpecOptionIds([]);
    setSpecSpiceLevel('不要辣');
  };

  const specOptionsList = useMemo(
    () => (specDishModal ? analyzeDishCustomizationOptions(specDishModal.dish.title) : []),
    [specDishModal]
  );

  const groupedSpecOptions = useMemo(() => {
    const groups: Array<{ category: string; items: DishCustomOption[] }> = [];
    const indexMap = new Map<string, number>();
    for (const opt of specOptionsList) {
      let idx = indexMap.get(opt.category);
      if (idx === undefined) {
        idx = groups.length;
        indexMap.set(opt.category, idx);
        groups.push({ category: opt.category, items: [] });
      }
      groups[idx].items.push(opt);
    }
    return groups;
  }, [specOptionsList]);

  const confirmAddSpecDishToCart = () => {
    if (!specDishModal) return;
    const { shop, dish } = specDishModal;
    const picked = specOptionsList.filter((o) => specOptionIds.includes(o.id));
    const extrasPrice = picked.reduce((sum, o) => sum + o.deltaPrice, 0);
    const customizations = [
      ...(specSpiceLevel !== '不要辣' ? [specSpiceLevel] : []),
      ...picked.map((o) => (o.deltaPrice > 0 ? `${o.label}(+¥${o.deltaPrice})` : o.label)),
    ];
    const sortedKey = [...specOptionIds].sort().join(',');
    const key = `${dish.id}__${specSpiceLevel}__${sortedKey}`;
    addLineItemToShopCart(shop.id, {
      key,
      dishId: dish.id,
      title: dish.title,
      basePrice: dish.price,
      extrasPrice,
      unitPrice: Number((dish.price + extrasPrice).toFixed(2)),
      photo: dish.photo,
      spiceLevel: specSpiceLevel,
      customizations,
    });
    setSpecDishModal(null);
    showToast(`已将「${dish.title}」加入购物袋`);
  };

  const startCheckoutForShop = (shop: TakeoutShop) => {
    const cart = cartsByShopId[shop.id] || [];
    if (cart.length === 0) {
      showToast('请先在店内选购餐品');
      return;
    }
    setCheckoutShopId(shop.id);
    setCheckoutStep('addons');
    setFoodNoteDraft('');
    setRiderNoteDraft('');
    setAddonQtyMap({});
    setEditableAddress(deliveryAddressLabel);
    setCardSwipePhase('idle');
  };

  // Active checkout derivations
  const checkoutShop = useMemo(
    () =>
      checkoutShopId
        ? getTakeoutShopById(checkoutShopId, activeShops) || getTakeoutShopByName(checkoutShopId, activeShops) || null
        : null,
    [checkoutShopId, activeShops]
  );

  const checkoutCartItems = useMemo(
    () => (checkoutShop ? cartsByShopId[checkoutShop.id] || [] : []),
    [cartsByShopId, checkoutShop]
  );

  const currentShopAddons = useMemo(
    () => (checkoutShop ? checkoutShop.addons : []),
    [checkoutShop]
  );

  const selectedAddonsList = useMemo(() => {
    return currentShopAddons
      .filter((a) => (addonQtyMap[a.id] || 0) > 0)
      .map((a) => ({
        id: a.id,
        title: a.title,
        price: a.price,
        qty: addonQtyMap[a.id] || 0,
        photo: a.photo,
      }));
  }, [addonQtyMap, currentShopAddons]);

  const checkoutDishesSum = useMemo(
    () =>
      Number(
        checkoutCartItems.reduce((sum, item) => sum + item.unitPrice * item.qty, 0).toFixed(2)
      ),
    [checkoutCartItems]
  );

  const checkoutAddonsSum = useMemo(
    () =>
      Number(selectedAddonsList.reduce((sum, a) => sum + a.price * a.qty, 0).toFixed(2)),
    [selectedAddonsList]
  );

  const goodsSubtotal = Number((checkoutDishesSum + checkoutAddonsSum).toFixed(2));

  const discountInfo = useMemo(
    () => computeThresholdDiscount(checkoutShop?.name || '', goodsSubtotal, activeShops),
    [checkoutShop?.name, goodsSubtotal, activeShops]
  );

  const checkoutTotal = checkoutShop
    ? Math.max(
        0.5,
        Number((goodsSubtotal + checkoutShop.deliveryFee - discountInfo.discount).toFixed(2))
      )
    : 0;

  const finalizeTakeoutOrder = () => {
    if (!checkoutShop || checkoutCartItems.length === 0) return;
    const now = Date.now();
    const lastRiderName = takeoutOrders[0]?.riderName;
    const eligibleRiders = RIDER_POOL.filter((r) => r.name !== lastRiderName);
    const rider = eligibleRiders[Math.floor(Math.random() * eligibleRiders.length)] || RIDER_POOL[0];

    const lastRouteIdx = takeoutOrders[0]?.routeIndex;
    const routeIndices = ROUTE_TEMPLATES.map((_, idx) => idx).filter((idx) => idx !== lastRouteIdx);
    const chosenRouteIdx =
      routeIndices[Math.floor(Math.random() * routeIndices.length)] ??
      Math.floor(Math.random() * ROUTE_TEMPLATES.length);
    const template = ROUTE_TEMPLATES[chosenRouteIdx];

    const receiptNo = `TK-${String(now).slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
    const finalAddress = cleanTakeoutAddress(editableAddress || deliveryAddressLabel);

    const totalDishCount = checkoutCartItems.reduce((s, it) => s + it.qty, 0);
    const firstItem = checkoutCartItems[0];
    const foodTitle =
      checkoutCartItems.length === 1 && firstItem.qty === 1
        ? firstItem.title
        : `${firstItem.title} 等${totalDishCount}件`;

    const allCustomizations = Array.from(
      new Set(checkoutCartItems.flatMap((it) => it.customizations))
    );

    const newOrder: TakeoutDeliveryOrder = {
      id: `tk_${now}_${Math.random().toString(36).slice(2, 5)}`,
      receiptNo,
      foodTitle,
      foodPhoto: firstItem.photo,
      shopName: checkoutShop.name,
      spiceLevel: firstItem.spiceLevel,
      dishCustomizations: allCustomizations.length > 0 ? allCustomizations : undefined,
      itemsSummary: checkoutCartItems.map((it) => ({
        title: it.title,
        qty: it.qty,
        price: it.unitPrice,
        photo: it.photo,
        customizations: it.customizations.length > 0 ? it.customizations : undefined,
      })),
      discountAmount: discountInfo.discount,
      foodNote: foodNoteDraft.trim() || undefined,
      riderNote: riderNoteDraft.trim() || undefined,
      addons: selectedAddonsList.length > 0 ? selectedAddonsList : undefined,
      price: checkoutTotal,
      deliveryFee: checkoutShop.deliveryFee,
      recipientName: deliveryRecipient,
      addressLabel: finalAddress,
      userLat: gpsLocation?.lat || 25.033,
      userLon: gpsLocation?.lon || 121.565,
      originLat: (gpsLocation?.lat || 25.033) + 0.008,
      originLon: (gpsLocation?.lon || 121.565) - 0.008,
      stage: 'assigning_rider',
      assignDurationMs: 42000,
      deliveryDurationMs: 30000,
      pauseDurationMs: 0,
      createdAt: now,
      routeIndex: chosenRouteIdx,
      riderName: rider.name,
      riderPhone: rider.phone,
      riderRating: rider.rating,
      routeTurnSteps: template.map((p) => p.instruction),
      riderMessages: [
        {
          id: `rm_${now}_init`,
          sender: 'system',
          text: `订单已发送至「${checkoutShop.name}」，商家正在制作打包，随后将转交骑手 ${rider.name} 配送`,
          at: now,
        },
      ],
    };

    onDeductWallet(checkoutTotal, `外卖 · ${foodTitle}`, `${checkoutShop.name} · 送往 ${finalAddress}`);
    onUpdateTakeoutOrders((prev) => [newOrder, ...prev]);

    const clearedId = checkoutShop.id;
    setCartsByShopId((prev) => {
      const copy = { ...prev };
      delete copy[clearedId];
      return copy;
    });
    setCheckoutShopId(null);
    setCardSwipePhase('idle');
    setActiveTab('track');
    setActiveReceiptOrderId(newOrder.id);
  };

  const handleConfirmCardSwipePay = () => {
    if (!checkoutShop || checkoutCartItems.length === 0) return;
    if (walletBalance < checkoutTotal) {
      showToast(`钱包余额不足 ¥${checkoutTotal.toFixed(2)}`);
      return;
    }
    setShowPinPayModal(true);
  };

  const handleSignReceipt = (orderId: string) => {
    playReceiptSignBeep();
    onUpdateTakeoutOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              signedAt: o.signedAt || Date.now(),
              stage: o.stage === 'arrived_pause' ? 'completed' : o.stage,
            }
          : o
      )
    );
    showToast('滴滴 · 电子收据已签收');
    if (arrivalPopupOrderId === orderId) {
      setArrivalPopupOrderId(null);
    }
  };

  const openOrderReviewModal = (order: TakeoutDeliveryOrder) => {
    setReviewOrderTarget(order);
    setReviewStars(5);
    setReviewLabel('好评');
    setReviewComment('');
  };

  const handleSubmitOrderReview = () => {
    if (!reviewOrderTarget || !reviewComment.trim()) return;
    const usedReplies = takeoutOrders
      .map((o) => o.review?.sellerReply)
      .filter((r): r is string => Boolean(r));
    const { sellerAlias, sellerReply } = buildUniqueTakeoutSellerReply(
      reviewOrderTarget.shopName,
      reviewOrderTarget.foodTitle,
      reviewLabel,
      reviewStars,
      reviewComment,
      usedReplies
    );
    const revObj = {
      stars: reviewStars,
      ratingLabel: reviewLabel,
      comment: reviewComment.trim(),
      createdAt: Date.now(),
      sellerAlias,
      sellerReply,
    };
    const targetId = reviewOrderTarget.id;
    onUpdateTakeoutOrders((prev) =>
      prev.map((o) => (o.id === targetId ? { ...o, review: revObj } : o))
    );
    setReviewOrderTarget(null);
    setReviewComment('');
    showToast(`评价已发布，${sellerAlias} 回复了你`);
  };

  const handleCancelTakeoutOrder = (order: TakeoutDeliveryOrder) => {
    if (order.stage === 'completed') return;
    if (onCancelOrder) {
      onCancelOrder(order);
    } else {
      onUpdateTakeoutOrders((prev) => prev.filter((o) => o.id !== order.id));
    }
    if (activeReceiptOrderId === order.id) setActiveReceiptOrderId(null);
    if (activeChatOrderId === order.id) setActiveChatOrderId(null);
    showToast(`已取消「${order.foodTitle}」，¥${order.price.toFixed(2)} 已原路退回`);
  };

  const handleSendRiderMessage = (orderId: string, overrideText?: string) => {
    const text = (overrideText ?? riderChatDraft).trim();
    if (!text) return;
    const target = takeoutOrders.find((o) => o.id === orderId);
    if (!target) return;

    const now = Date.now();
    let riderReply = '收到收到，我这边注意到了，马上按您的要求处理！';
    if (/门口|桌|外卖柜|门外/.test(text)) {
      riderReply = '好的没问题！到了我直接轻拿轻放放在指定位置，然后发消息通知您～';
    } else if (/电话|敲门|别按门铃|静音/.test(text)) {
      riderReply = '明白！我到门牌位置就不按门铃了，到了第一时间给您消息提醒。';
    } else if (/下楼|上来|马上/.test(text)) {
      riderReply =
        target.stage === 'completed'
          ? '我已经送到这边交接了，您看方便拿一下。'
          : '好的，前面顺着路转弯过来，到了马上通知您。';
    } else if (/快|到哪|多久/.test(text)) {
      riderReply =
        target.stage === 'delivering'
          ? '正在按街区导航路线转弯直行过去，餐品放在保温箱里很稳，很快到！'
          : target.stage === 'assigning_rider'
          ? '商家还在加紧制作打包中，一拿到餐我马上出发！'
          : '已经送达，记得查看电子收据签收。';
    }

    onUpdateTakeoutOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              riderMessages: [
                ...(o.riderMessages || []),
                { id: `rm_u_${now}`, sender: 'user', text, at: now },
                { id: `rm_r_${now + 1}`, sender: 'rider', text: riderReply, at: now + 600 },
              ],
            }
          : o
      )
    );
    if (!overrideText) setRiderChatDraft('');
  };

  const handleSimulateRiderCall = (order: TakeoutDeliveryOrder) => {
    const note =
      order.stage === 'completed'
        ? `“您好，这单外卖已经送到「${cleanTakeoutAddress(order.addressLabel)}」，请趁热享用。”`
        : order.stage === 'assigning_rider'
        ? `“您好我是骑手${order.riderName || '林家豪'}，正在商家这边等出餐打包，拿上餐品立刻出发。”`
        : `“您好我是骑手${order.riderName || '林家豪'}，正顺着路线转弯往您这边赶。”`;
    setSimulatedCallInfo({
      riderName: order.riderName || '林家豪',
      riderPhone: order.riderPhone || '136-8419-2074',
      note,
    });
  };

  // Current active shop cart metrics
  const currentShopCart = selectedShop ? cartsByShopId[selectedShop.id] || [] : [];
  const currentShopCartCount = currentShopCart.reduce((s, it) => s + it.qty, 0);
  const currentShopCartSubtotal = Number(
    currentShopCart.reduce((s, it) => s + it.unitPrice * it.qty, 0).toFixed(2)
  );
  const currentShopCartDiscount = selectedShop
    ? computeThresholdDiscount(selectedShop.name, currentShopCartSubtotal, activeShops)
    : null;
  const currentShopEstimatedTotal = selectedShop
    ? Math.max(
        0,
        Number(
          (
            currentShopCartSubtotal +
            selectedShop.deliveryFee -
            (currentShopCartDiscount?.discount || 0)
          ).toFixed(2)
        )
      )
    : 0;

  const ongoingCount = takeoutOrders.filter((o) => o.stage !== 'completed').length;
  const activeChatOrder = takeoutOrders.find((o) => o.id === activeChatOrderId) || null;
  const activeReceiptOrder = takeoutOrders.find((o) => o.id === activeReceiptOrderId) || null;
  const arrivalPopupOrder = takeoutOrders.find((o) => o.id === arrivalPopupOrderId) || null;

  return (
    <div className="flex-1 flex flex-col bg-[#F6F7F9] text-zinc-900 overflow-hidden relative">
      <PhoneStatusBar timeText={timeText} tone="dark" />

      {/* Top Navigation */}
      <div className="px-3.5 py-2.5 bg-white border-b border-zinc-200/80 flex items-center justify-between gap-2 shrink-0">
        {activeTab === 'receipts' ? (
          <button
            type="button"
            onClick={() => setActiveTab(tabBeforeReceipts)}
            className="h-8 px-2.5 rounded-full bg-[#F4F5F7] hover:bg-zinc-200 flex items-center gap-1 text-zinc-800 text-xs font-bold shrink-0"
            aria-label="返回"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>返回</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              if (activeTab === 'order' && selectedShop) {
                setSelectedShopId(null);
              } else {
                onBack();
              }
            }}
            className="w-8 h-8 rounded-full bg-[#F4F5F7] hover:bg-zinc-200 flex items-center justify-center text-zinc-700 shrink-0"
            aria-label={activeTab === 'order' && selectedShop ? '返回店铺列表' : '返回桌面'}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
        )}
        <div className="text-center min-w-0 flex-1">
          <div className="text-[14px] font-extrabold text-zinc-900 leading-tight truncate max-w-[185px] mx-auto">
            {activeTab === 'receipts'
              ? '电子收据'
              : activeTab === 'order' && selectedShop
              ? selectedShop.name
              : '专送外卖'}
          </div>
          <div className="text-[10px] text-zinc-500 truncate max-w-[185px] mx-auto">
            配送至：{deliveryAddressLabel}
          </div>
        </div>
        {activeTab !== 'receipts' ? (
          <button
            type="button"
            onClick={() => {
              setTabBeforeReceipts(activeTab === 'track' ? 'track' : 'order');
              setActiveTab('receipts');
            }}
            className="h-8 px-2.5 rounded-full bg-[#F4F5F7] hover:bg-zinc-200 flex items-center gap-1 text-zinc-700 text-[11px] font-bold shrink-0"
            aria-label="电子收据"
          >
            <ReceiptText className="w-3.5 h-3.5" />
            <span>电子收据</span>
          </button>
        ) : (
          <div className="w-14 shrink-0" />
        )}
      </div>

      {/* Sub Tabs (点餐 / 配送动态) */}
      {activeTab !== 'receipts' && (
        <div className="px-3 pt-2.5 pb-1.5 bg-white border-b border-zinc-200/70 shrink-0">
          <div className="grid grid-cols-2 gap-1.5 bg-[#F4F5F7] p-1 rounded-xl">
            {[
              { id: 'order' as const, label: selectedShop ? '店铺点餐' : '精选店铺' },
              {
                id: 'track' as const,
                label: ongoingCount > 0 ? `配送中(${ongoingCount})` : '配送动态',
              },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`h-8 rounded-lg text-[11.5px] font-bold transition-colors ${
                  activeTab === tab.id
                    ? 'bg-white text-zinc-900 shadow-xs'
                    : 'text-zinc-500 hover:text-zinc-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Toast Feedback */}
      {toast && (
        <div className="mx-3 mt-2 px-3 py-2 rounded-xl bg-zinc-100 border border-zinc-300 text-zinc-800 text-[11px] font-bold flex items-center gap-1.5 shadow-sm animate-bubble-pop shrink-0">
          <CheckCircle2 className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
          <span className="truncate">{toast}</span>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3 phone-scroll">
        {/* TAB 1: 点外卖 (先选店铺 -> 点进店铺选商品) */}
        {activeTab === 'order' && !selectedShop && (
          <>
            {/* Preset Delivery Address Strip */}
            <div className="bg-white border border-zinc-200 rounded-2xl p-3 space-y-2 shadow-2xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <MapPin className="w-4 h-4 text-zinc-900 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-extrabold text-zinc-900 truncate">
                      {deliveryRecipient} · {deliveryAddressLabel}
                    </div>
                    <div className="text-[10px] text-zinc-400">
                      共 {activeShops.length} 家认证外卖店铺 · 点击店铺进店选餐
                    </div>
                  </div>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-700 shrink-0">
                  余额 ¥{walletBalance.toFixed(0)}
                </span>
              </div>
              {addresses.length > 1 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 phone-scroll">
                  {addresses.map((addr) => {
                    const selected = addr.id === activeAddress?.id;
                    const cleanLabel = cleanTakeoutAddress(addr.districtName);
                    return (
                      <button
                        key={addr.id}
                        type="button"
                        onClick={() => setSelectedAddressId(addr.id)}
                        className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold border shrink-0 transition-colors ${
                          selected
                            ? 'bg-zinc-900 text-white border-zinc-900'
                            : 'bg-zinc-50 text-zinc-600 border-zinc-200'
                        }`}
                      >
                        {addr.isDefault ? '预设 · ' : ''}
                        {cleanLabel}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Search Shops & Dishes */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={shopSearchQuery}
                onChange={(e) => setShopSearchQuery(e.target.value)}
                placeholder={`搜索 ${activeShops.length} 家店铺名、菜系或餐品`}
                className="w-full h-9 pl-8 pr-8 rounded-xl bg-white border border-zinc-200 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400"
              />
              {shopSearchQuery && (
                <button
                  type="button"
                  onClick={() => setShopSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Optional quick dish search matches */}
            {matchedDishesQuickList.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-extrabold text-zinc-700 px-0.5">
                  相关餐品（点击进入所属店铺）
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {matchedDishesQuickList.map(({ shop, dish }) => (
                    <button
                      key={dish.id}
                      type="button"
                      onClick={() => openShopPage(shop)}
                      className="w-full text-left bg-white border border-zinc-200 hover:border-zinc-400 rounded-xl p-2 flex items-center gap-2.5 transition-colors"
                    >
                      <img
                        src={dish.photo}
                        alt={dish.title}
                        className="w-11 h-11 rounded-lg object-cover border border-zinc-200 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-extrabold text-zinc-900 truncate">
                          {dish.title}
                        </div>
                        <div className="text-[10px] text-zinc-500 truncate">
                          {shop.name} · ¥{dish.price}
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 20 Takeout Shops List */}
            <div className="space-y-2">
              <div className="flex items-center justify-between px-0.5">
                <div className="text-xs font-extrabold text-zinc-800 flex items-center gap-1.5">
                  <Store className="w-3.5 h-3.5 text-zinc-700" />
                  <span>周边人气店铺（进店选餐）</span>
                </div>
                <span className="text-[10.5px] text-zinc-400">
                  共 {filteredShops.length} 家店铺
                </span>
              </div>

              {filteredShops.length === 0 ? (
                <div className="bg-white border border-zinc-200 rounded-2xl p-6 text-center text-xs text-zinc-400">
                  没有找到匹配的店铺或餐品
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredShops.map((shop) => {
                    const promoBadge = getShopDiscountSummaryBadge(shop.name, activeShops);
                    const shopCartCount = (cartsByShopId[shop.id] || []).reduce(
                      (s, it) => s + it.qty,
                      0
                    );
                    return (
                      <button
                        key={shop.id}
                        type="button"
                        onClick={() => openShopPage(shop)}
                        className="w-full text-left bg-white border border-zinc-200 hover:border-zinc-400 rounded-2xl p-3 flex items-center gap-3 shadow-2xs active:scale-[0.99] transition-all"
                      >
                        <div className="relative shrink-0">
                          <img
                            src={shop.coverPhoto}
                            alt={shop.name}
                            referrerPolicy="no-referrer"
                            className="w-20 h-20 rounded-full object-cover border border-zinc-200 bg-zinc-100"
                          />
                          {shopCartCount > 0 && (
                            <span className="absolute top-0 right-0 min-w-[20px] h-5 px-1 rounded-full bg-zinc-900 text-white text-[10px] font-extrabold flex items-center justify-center shadow-sm border border-white">
                              {shopCartCount}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <div className="text-[13.5px] font-extrabold text-zinc-900 truncate">
                              {shop.name}
                            </div>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-600 font-bold shrink-0">
                              {shop.cuisine}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-[10.5px] text-zinc-500">
                            <span className="inline-flex items-center gap-0.5 font-bold text-amber-600">
                              <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                              {shop.rating}
                            </span>
                            <span>·</span>
                            <span>{shop.etaMinutes}分钟送达</span>
                            <span>·</span>
                            <span>{shop.dishes.length}款餐品</span>
                          </div>
                          <div className="text-[10px] text-zinc-500 truncate">{shop.tagline}</div>
                          <div className="flex items-center justify-between gap-1.5 pt-0.5">
                            <span className="text-[10.5px] font-semibold text-zinc-600 tabular-nums">
                              起送 ¥{shop.minOrder} · 配送 ¥{shop.deliveryFee}
                            </span>
                            {promoBadge && (
                              <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200/80 font-bold truncate max-w-[130px]">
                                {promoBadge}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}

        {/* TAB 1 - IN-SHOP MENU VIEW */}
        {activeTab === 'order' && selectedShop && (
          <div className="space-y-3 pb-16">
            {/* Back to Shops + Shop Hero Header */}
            <div className="bg-white border border-zinc-200 rounded-2xl p-3 space-y-2.5 shadow-2xs">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedShopId(null)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-[11px] font-bold"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>返回店铺列表</span>
                </button>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-700">
                  余额 ¥{walletBalance.toFixed(0)}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <img
                  src={selectedShop.coverPhoto}
                  alt={selectedShop.name}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-full object-cover border border-zinc-200 shrink-0 bg-zinc-100"
                />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <h2 className="text-[14px] font-extrabold text-zinc-900 truncate">
                      {selectedShop.name}
                    </h2>
                    <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-600 font-bold shrink-0">
                      {selectedShop.cuisine}
                    </span>
                  </div>
                  <div className="text-[10.5px] text-zinc-500 flex items-center gap-2">
                    <span className="inline-flex items-center gap-0.5 font-bold text-amber-600">
                      <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                      {selectedShop.rating}
                    </span>
                    <span>约 {selectedShop.etaMinutes} 分钟</span>
                    <span>配送费 ¥{selectedShop.deliveryFee}</span>
                  </div>
                  <div className="text-[10px] text-zinc-400 truncate">{selectedShop.tagline}</div>
                </div>
              </div>

              {selectedShop.discountTiers && selectedShop.discountTiers.length > 0 ? (
                <div className="rounded-xl bg-amber-50/80 border border-amber-200/80 px-2.5 py-1.5 text-[10.5px] font-bold text-amber-900 flex items-center justify-between gap-2">
                  <span>店内满减：{getShopDiscountSummaryBadge(selectedShop.name, activeShops)}</span>
                  <span className="text-[9.5px] font-normal text-amber-700 shrink-0">结算自动立减</span>
                </div>
              ) : (
                <div className="rounded-xl bg-zinc-50 border border-zinc-200/80 px-2.5 py-1.5 text-[10.5px] text-zinc-500 flex items-center justify-between">
                  <span>本店主打单品直配</span>
                  <span className="text-[9.5px] text-zinc-400">暂无满减</span>
                </div>
              )}
            </div>

            {/* Category Filter inside Shop */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 phone-scroll">
              {shopDishCategories.map((cat) => {
                const active = dishCategoryFilter === cat;
                const count =
                  cat === '全部'
                    ? selectedShop.dishes.length
                    : selectedShop.dishes.filter((d) => d.category === cat).length;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setDishCategoryFilter(cat)}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border shrink-0 transition-colors ${
                      active
                        ? 'bg-zinc-900 text-white border-zinc-900'
                        : 'bg-white text-zinc-600 border-zinc-200 hover:border-zinc-400'
                    }`}
                  >
                    {cat} ({count})
                  </button>
                );
              })}
            </div>

            {/* Shop Dishes (>= 17 unique items) */}
            <div className="space-y-2">
              {selectedShop.dishes
                .filter((d) => dishCategoryFilter === '全部' || d.category === dishCategoryFilter)
                .map((dish) => {
                  const dishCartTotalQty = currentShopCart
                    .filter((it) => it.dishId === dish.id)
                    .reduce((s, it) => s + it.qty, 0);
                  const defaultLineKey = `${dish.id}__default`;
                  const defaultLine = currentShopCart.find((it) => it.key === defaultLineKey);

                  return (
                    <div
                      key={dish.id}
                      className="bg-white border border-zinc-200 rounded-2xl p-2.5 flex items-center gap-2.5 shadow-2xs"
                    >
                      <img
                        src={dish.photo}
                        alt={dish.title}
                        className="w-16 h-16 rounded-xl object-cover border border-zinc-200/80 shrink-0 bg-zinc-100"
                      />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-600 font-bold shrink-0">
                            {dish.category}
                          </span>
                          {dishCartTotalQty > 0 && (
                            <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-zinc-900 text-white font-bold shrink-0">
                              已选 {dishCartTotalQty}
                            </span>
                          )}
                        </div>
                        <div className="text-[12.5px] font-extrabold text-zinc-900 truncate">
                          {dish.title}
                        </div>
                        <div className="text-[10px] text-zinc-500 truncate">{dish.prepHint}</div>
                        <div className="text-[12px] font-extrabold text-zinc-900 tabular-nums pt-0.5">
                          ¥{dish.price.toFixed(2).replace(/\.00$/, '')}
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <div className="flex items-center gap-1">
                          {defaultLine && defaultLine.qty > 0 && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  updateCartLineQty(selectedShop.id, defaultLineKey, -1)
                                }
                                className="w-7 h-7 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-700 flex items-center justify-center"
                                aria-label="减少数量"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="w-5 text-center text-xs font-extrabold tabular-nums">
                                {defaultLine.qty}
                              </span>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => quickAddDefaultDish(selectedShop, dish)}
                            className="w-7 h-7 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white flex items-center justify-center active:scale-95 transition-transform"
                            aria-label="加入购物袋"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => openDishSpecModal(selectedShop, dish)}
                          className="px-2 py-0.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-[10px] font-bold text-zinc-700"
                        >
                          选规格
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>

            {/* Shop Diner Reviews + Variable Count + Merchant Replies */}
            {(() => {
              const shopReviews = buildShopDinerReviews(selectedShop, refreshCycle);
              return (
                <div className="bg-white border border-zinc-200 rounded-2xl p-3 space-y-2 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <div className="text-[11.5px] font-extrabold text-zinc-900 flex items-center gap-1.5">
                      <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
                      <span>食客真实评价 ({selectedShop.rating}分)</span>
                    </div>
                    <span className="text-[10px] text-zinc-400">{shopReviews.length}条 · 含商家回复</span>
                  </div>
                  <div className="space-y-2">
                    {shopReviews.map((rv, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl bg-zinc-50 border border-zinc-200/80 p-2.5 space-y-1.5"
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-zinc-800">{rv.buyer}</span>
                          <span className="text-amber-500">
                            {'★'.repeat(rv.stars)}
                            <span className="text-zinc-300">{'★'.repeat(Math.max(0, 5 - rv.stars))}</span>
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-700 leading-relaxed">{rv.text}</p>
                        <div className="rounded-lg bg-white border border-zinc-200/70 px-2 py-1.5 text-[10.5px] text-zinc-600 leading-relaxed">
                          <span className="font-bold text-zinc-800">{selectedShop.name} 回复：</span>
                          {rv.sellerReply}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* TAB 2: 配送动态 */}
        {activeTab === 'track' && (
          <div className="space-y-3">
            {takeoutOrders.length === 0 ? (
              <div className="bg-white border border-zinc-200 rounded-2xl p-8 text-center space-y-2">
                <Navigation className="w-7 h-7 text-zinc-300 mx-auto" />
                <div className="text-xs font-bold text-zinc-700">还没有进行中的外卖订单</div>
                <button
                  type="button"
                  onClick={() => setActiveTab('order')}
                  className="px-4 py-2 rounded-xl bg-zinc-900 text-white text-xs font-bold"
                >
                  去逛逛外卖店铺
                </button>
              </div>
            ) : (
              takeoutOrders.map((tk, orderIdx) => {
                const routeIdx =
                  typeof tk.routeIndex === 'number'
                    ? tk.routeIndex % ROUTE_TEMPLATES.length
                    : orderIdx % ROUTE_TEMPLATES.length;
                const routePoints = ROUTE_TEMPLATES[routeIdx];
                const assignMs = tk.assignDurationMs || 42000;
                const deliveryMs = tk.deliveryDurationMs || 30000;

                const assignElapsed = Math.max(0, nowTick - tk.createdAt);
                const assignPct =
                  tk.stage === 'assigning_rider'
                    ? Math.min(99, Math.max(5, (assignElapsed / assignMs) * 100))
                    : 100;
                const isHandoffSubStage =
                  tk.stage === 'assigning_rider' && assignElapsed >= assignMs * 0.52;

                const travelElapsed = tk.assignedAt ? nowTick - tk.assignedAt : 0;
                const travelPct =
                  tk.stage === 'delivering'
                    ? Math.min(1, Math.max(0.01, travelElapsed / deliveryMs))
                    : tk.stage === 'completed' || tk.stage === 'arrived_pause'
                    ? 1
                    : 0;

                const pos = computePointAlongPolyline(routePoints, travelPct);
                const currentStep =
                  routePoints[pos.activeStepIdx] || routePoints[routePoints.length - 1];
                const stepInstruction =
                  tk.stage === 'completed'
                    ? '已完成配送 · 餐品已送达'
                    : currentStep.instruction;

                const polylineAttr = routePoints.map((p) => `${p.x},${p.y}`).join(' ');
                const unreadMsgs = (tk.riderMessages || []).length;
                const cleanAddr = cleanTakeoutAddress(tk.addressLabel);

                return (
                  <div
                    key={tk.id}
                    className="bg-white border border-zinc-200 rounded-[22px] p-3.5 space-y-2.5 shadow-2xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {tk.foodPhoto && (
                          <img
                            src={tk.foodPhoto}
                            alt={tk.foodTitle}
                            className="w-11 h-11 rounded-xl object-cover border border-zinc-200 shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="text-[13px] font-extrabold text-zinc-900 truncate">
                            {tk.foodTitle}
                          </div>
                          <div className="text-[10.5px] text-zinc-500 truncate">
                            {tk.shopName} · 送往 {cleanAddr}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                          tk.stage === 'completed'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : tk.stage === 'assigning_rider'
                            ? isHandoffSubStage
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : 'bg-zinc-100 text-zinc-700 border border-zinc-200'
                            : 'bg-sky-50 text-sky-700 border border-sky-200'
                        }`}
                      >
                        {tk.stage === 'assigning_rider'
                          ? isHandoffSubStage
                            ? '交接骑手中'
                            : '商家制作中'
                          : tk.stage === 'delivering'
                          ? '骑手配送中'
                          : '已送达 ✓'}
                      </span>
                    </div>

                    {tk.stage === 'assigning_rider' && (
                      <div className="space-y-1.5 py-1.5 px-3 rounded-xl bg-zinc-50 border border-zinc-200/80">
                        <div className="flex items-center justify-between text-[11px] text-zinc-700">
                          <span className="inline-flex items-center gap-1.5 font-bold">
                            <Clock className="w-3.5 h-3.5 text-zinc-700 animate-spin" />
                            <span>
                              {isHandoffSubStage
                                ? `已打包好 · 正交接给骑手 ${tk.riderName || '林家豪'}…`
                                : '商家正在制作并细致打包中…'}
                            </span>
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-zinc-200 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-zinc-900 transition-all duration-300"
                            style={{ width: `${assignPct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[9.5px] text-zinc-400">
                          <span className={!isHandoffSubStage ? 'text-zinc-800 font-bold' : ''}>
                            1. 商家制作打包
                          </span>
                          <span className={isHandoffSubStage ? 'text-zinc-800 font-bold' : ''}>
                            2. 分配并交接骑手
                          </span>
                          <span>3. 骑手配送送达</span>
                        </div>
                      </div>
                    )}

                    {tk.stage !== 'assigning_rider' && (
                      <div className="rounded-2xl border border-zinc-200 bg-[#F0F4F8] p-2.5 space-y-2">
                        <div className="rounded-xl bg-zinc-900 text-white px-2.5 py-2 flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                            {currentStep.turnType === 'right' ? (
                              <CornerUpRight className="w-4 h-4 text-emerald-300" />
                            ) : currentStep.turnType === 'left' ? (
                              <CornerUpLeft className="w-4 h-4 text-sky-300" />
                            ) : (
                              <ArrowUp className="w-4 h-4 text-white" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] font-bold leading-snug truncate">
                              {stepInstruction}
                            </div>
                            <div className="text-[9.5px] text-zinc-400">
                              {tk.stage === 'delivering'
                                ? `骑手 ${tk.riderName} 正在沿路线稳速派送`
                                : '全程配送完毕 · 已送达买家地址'}
                            </div>
                          </div>
                        </div>

                        <svg
                          viewBox="0 0 264 140"
                          className="w-full h-36 rounded-xl bg-[#F8FAFC] border border-zinc-200/80"
                        >
                          <rect x="38" y="14" width="44" height="24" rx="4" fill="#E2E8F0" opacity="0.65" />
                          <rect x="122" y="14" width="44" height="24" rx="4" fill="#E2E8F0" opacity="0.65" />
                          <rect x="38" y="54" width="60" height="24" rx="4" fill="#E2E8F0" opacity="0.65" />
                          <rect x="122" y="58" width="62" height="24" rx="4" fill="#E2E8F0" opacity="0.65" />
                          <rect x="206" y="64" width="44" height="58" rx="4" fill="#E2E8F0" opacity="0.55" />
                          <rect x="38" y="98" width="146" height="28" rx="4" fill="#E2E8F0" opacity="0.55" />

                          <g stroke="#CBD5E1" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none">
                            <path d="M 10 28 H 254" />
                            <path d="M 10 74 H 254" />
                            <path d="M 10 120 H 254" />
                            <path d="M 26 10 V 134" />
                            <path d="M 110 10 V 134" />
                            <path d="M 196 10 V 134" />
                          </g>

                          <polyline
                            points={polylineAttr}
                            fill="none"
                            stroke="#94A3B8"
                            strokeWidth="4.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            opacity="0.45"
                          />
                          <polyline
                            points={polylineAttr}
                            fill="none"
                            stroke="#0284C7"
                            strokeWidth="3"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeDasharray="6 4"
                          />

                          {routePoints.slice(1, -1).map((pt, idx) => (
                            <circle
                              key={idx}
                              cx={pt.x}
                              cy={pt.y}
                              r="2.4"
                              fill="#FFFFFF"
                              stroke="#0284C7"
                              strokeWidth="1.4"
                            />
                          ))}

                          <circle cx={routePoints[0].x} cy={routePoints[0].y} r="6" fill="#18181B" />
                          <text
                            x={Math.min(220, Math.max(30, routePoints[0].x + 18))}
                            y={routePoints[0].y + 11}
                            textAnchor="middle"
                            fontSize="7.5"
                            fontWeight="bold"
                            fill="#334155"
                          >
                            商家取餐
                          </text>

                          {(() => {
                            const end = routePoints[routePoints.length - 1];
                            return (
                              <>
                                <circle cx={end.x} cy={end.y} r="11" fill="#10B981" fillOpacity="0.2" />
                                <circle
                                  cx={end.x}
                                  cy={end.y}
                                  r="5.5"
                                  fill="#10B981"
                                  stroke="#FFFFFF"
                                  strokeWidth="1.6"
                                />
                                <text
                                  x={Math.min(254, end.x + 8)}
                                  y={end.y + 15}
                                  textAnchor="end"
                                  fontSize="7.5"
                                  fontWeight="bold"
                                  fill="#047857"
                                >
                                  买家地址
                                </text>
                              </>
                            );
                          })()}

                          <g
                            transform={`translate(${pos.x.toFixed(1)}, ${pos.y.toFixed(
                              1
                            )}) rotate(${pos.angleDeg.toFixed(1)})`}
                          >
                            <circle r="9.5" fill="#F59E0B" fillOpacity="0.26" />
                            <circle r="5.8" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="1.5" />
                            <polygon points="4,-2.5 8,0 4,2.5" fill="#FFFFFF" />
                          </g>
                        </svg>
                      </div>
                    )}

                    <div className="rounded-xl bg-zinc-50 border border-zinc-200/80 p-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[11.5px] font-extrabold text-zinc-900 truncate">
                          骑手 {tk.riderName || '林家豪'}
                        </div>
                        <div className="text-[10px] text-zinc-500 truncate">
                          {tk.riderRating || '4.9分 · 专送骑士'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleSimulateRiderCall(tk)}
                          className="h-8 px-2.5 rounded-lg bg-white border border-zinc-200 hover:bg-zinc-100 text-zinc-700 text-[11px] font-bold inline-flex items-center gap-1"
                        >
                          <Phone className="w-3 h-3" />
                          <span>打电话</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveChatOrderId(tk.id)}
                          className="h-8 px-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-[11px] font-bold inline-flex items-center gap-1"
                        >
                          <MessageSquare className="w-3 h-3" />
                          <span>联系骑手{unreadMsgs > 1 ? `(${unreadMsgs})` : ''}</span>
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1 border-t border-zinc-100 text-[11px] gap-1.5">
                      <span className="font-extrabold text-zinc-900 tabular-nums shrink-0">
                        实付 ¥{tk.price.toFixed(2)}
                      </span>
                      <div className="flex items-center gap-1.5 flex-wrap justify-end">
                        {tk.stage !== 'completed' && (
                          <button
                            type="button"
                            onClick={() => handleCancelTakeoutOrder(tk)}
                            className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 font-bold inline-flex items-center gap-1"
                          >
                            <X className="w-3 h-3" />
                            <span>取消订单</span>
                          </button>
                        )}
                        {tk.stage === 'completed' && !tk.signedAt && (
                          <button
                            type="button"
                            onClick={() => handleSignReceipt(tk.id)}
                            className="px-2.5 py-1 rounded-lg bg-zinc-900 text-white font-bold inline-flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                            <span>签收收据</span>
                          </button>
                        )}
                        {tk.stage === 'completed' && !tk.review && (
                          <button
                            type="button"
                            onClick={() => openOrderReviewModal(tk)}
                            className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 font-bold inline-flex items-center gap-1"
                          >
                            <Star className="w-3 h-3 text-amber-500 fill-amber-400" />
                            <span>去评价</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setActiveReceiptOrderId(tk.id)}
                          className="px-2.5 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-bold inline-flex items-center gap-1"
                        >
                          <ReceiptText className="w-3 h-3 text-zinc-600" />
                          <span>电子收据</span>
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {tk.review && (
                      <div className="rounded-xl bg-zinc-50 border border-zinc-200/80 p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-zinc-900">我的评价</span>
                          <span className="font-bold text-amber-500">
                            {'★'.repeat(tk.review.stars)}
                            {'☆'.repeat(Math.max(0, 5 - tk.review.stars))} · {tk.review.ratingLabel}
                          </span>
                        </div>
                        <p className="text-[11.5px] text-zinc-700 leading-relaxed">
                          {tk.review.comment}
                        </p>
                        <div className="rounded-lg bg-white border border-zinc-200/80 px-2.5 py-1.5 text-[11px] text-zinc-600 leading-relaxed">
                          <span className="font-bold text-zinc-800">{tk.review.sellerAlias}：</span>
                          {tk.review.sellerReply}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* TAB 3: 电子收据 */}
        {activeTab === 'receipts' && (
          <div className="space-y-3">
            {takeoutOrders.length === 0 ? (
              <div className="bg-white border border-zinc-200 rounded-2xl p-8 text-center space-y-2">
                <ReceiptText className="w-7 h-7 text-zinc-300 mx-auto" />
                <div className="text-xs font-bold text-zinc-600">暂无外卖电子收据</div>
              </div>
            ) : (
              takeoutOrders.map((ord) => (
                <LightGrayElectronicReceipt
                  key={ord.id}
                  order={ord}
                  onSignReceipt={handleSignReceipt}
                  onOpenReview={openOrderReviewModal}
                />
              ))
            )}
          </div>
        )}
      </div>

      {/* Sticky Shop Cart Bar inside selected shop */}
      {activeTab === 'order' && selectedShop && currentShopCartCount > 0 && !checkoutShop && !specDishModal && (
        <div className="absolute bottom-3 left-3 right-3 z-30">
          <div className="rounded-2xl bg-zinc-900 text-white px-3.5 py-2.5 shadow-xl border border-zinc-700/80 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <ShoppingBag className="w-4 h-4 text-white" />
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-white text-zinc-900 text-[10px] font-black flex items-center justify-center">
                  {currentShopCartCount}
                </span>
              </div>
              <div className="min-w-0">
                <div className="text-sm font-black tabular-nums leading-tight">
                  预估 ¥{currentShopEstimatedTotal.toFixed(2)}
                </div>
                <div className="text-[10px] text-zinc-300 truncate">
                  {currentShopCartDiscount?.discount
                    ? `已享满减 -¥${currentShopCartDiscount.discount}`
                    : `含配送费 ¥${selectedShop.deliveryFee}`}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  setCartsByShopId((prev) => {
                    const next = { ...prev };
                    delete next[selectedShop.id];
                    return next;
                  })
                }
                className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-zinc-300"
                title="清空本店购物袋"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => startCheckoutForShop(selectedShop)}
                className="h-9 px-4 rounded-xl bg-white text-zinc-900 hover:bg-zinc-100 text-xs font-extrabold active:scale-95 transition-transform"
              >
                去结算
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dish Spec / Customization Modal */}
      {specDishModal && (
        <div
          onClick={() => setSpecDishModal(null)}
          className="absolute inset-0 z-40 bg-black/50 backdrop-blur-xs flex items-end justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-h-[84%] rounded-t-[26px] bg-white border-t border-zinc-200 flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="px-4 py-3 border-b border-zinc-200 flex items-center justify-between shrink-0">
              <div className="text-[13.5px] font-extrabold text-zinc-900">选择口味与配菜规格</div>
              <button
                type="button"
                onClick={() => setSpecDishModal(null)}
                className="w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 flex items-center justify-center text-zinc-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4 phone-scroll">
              <div className="rounded-2xl bg-zinc-50 border border-zinc-200 p-3 flex items-center gap-3">
                <img
                  src={specDishModal.dish.photo}
                  alt={specDishModal.dish.title}
                  className="w-14 h-14 rounded-xl object-cover border border-zinc-200 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-[10.5px] font-bold text-zinc-500">
                    {specDishModal.shop.name}
                  </div>
                  <div className="text-[13px] font-extrabold text-zinc-900 truncate">
                    {specDishModal.dish.title}
                  </div>
                  <div className="text-xs font-extrabold text-zinc-900 tabular-nums mt-0.5">
                    ¥{specDishModal.dish.price.toFixed(2)}
                  </div>
                </div>
              </div>

              {groupedSpecOptions.map((grp) => (
                <div
                  key={grp.category}
                  className="rounded-2xl bg-zinc-50 border border-zinc-200/80 p-3.5 space-y-2.5"
                >
                  <div className="text-[11.5px] font-extrabold text-zinc-800 tracking-wide">
                    {grp.category}
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    {grp.items.map((opt) => {
                      const active = specOptionIds.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setSpecOptionIds((prev) =>
                              prev.includes(opt.id)
                                ? prev.filter((id) => id !== opt.id)
                                : [...prev, opt.id]
                            )
                          }
                          className={`px-3.5 py-2 rounded-xl text-[11px] font-bold border transition-colors ${
                            active
                              ? 'bg-zinc-900 text-white border-zinc-900'
                              : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                          }`}
                        >
                          {opt.label}
                          {opt.deltaPrice > 0 ? ` +¥${opt.deltaPrice}` : ''}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div className="rounded-2xl bg-zinc-50 border border-zinc-200/80 p-3.5 space-y-2.5">
                <div className="text-[11.5px] font-extrabold text-zinc-800">辣度选择（单选）</div>
                <div className="grid grid-cols-4 gap-2.5">
                  {SPICE_LEVELS.map((lvl) => {
                    const selected = specSpiceLevel === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setSpecSpiceLevel(lvl)}
                        className={`h-9 rounded-xl text-xs font-bold border transition-colors ${
                          selected
                            ? 'bg-rose-600 text-white border-rose-600'
                            : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                        }`}
                      >
                        {lvl}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="p-3.5 bg-white border-t border-zinc-200 shrink-0">
              <button
                type="button"
                onClick={confirmAddSpecDishToCart}
                className="w-full h-11 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>
                  加入购物袋（¥
                  {(
                    specDishModal.dish.price +
                    specOptionsList
                      .filter((o) => specOptionIds.includes(o.id))
                      .reduce((s, o) => s + o.deltaPrice, 0)
                  ).toFixed(2)}
                  ）
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Multi-Step Checkout Modal: Cart Review & Food Note -> Rider Note & Address -> Payment Page (with Add-ons & Photos) -> NFC Card Swipe */}
      {checkoutShop && checkoutCartItems.length > 0 && (
        <div
          onClick={() => {
            if (cardSwipePhase === 'idle') setCheckoutShopId(null);
          }}
          className="absolute inset-0 z-40 bg-black/50 backdrop-blur-xs flex items-end justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-h-[88%] rounded-t-[26px] bg-white border-t border-zinc-200 flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="px-4 py-3 border-b border-zinc-200 flex items-center justify-between shrink-0">
              <div className="text-[13.5px] font-extrabold text-zinc-900">
                {checkoutStep === 'addons'
                  ? `${checkoutShop.name} · 确认餐品`
                  : checkoutStep === 'rider_note'
                  ? '确认地址'
                  : '付款页面 · 加购与刷卡结算'}
              </div>
              {cardSwipePhase === 'idle' && (
                <button
                  type="button"
                  onClick={() => setCheckoutShopId(null)}
                  className="w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 flex items-center justify-center text-zinc-600"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3.5 phone-scroll">
              {/* Step 1: Cart Items Review + Food Note */}
              {checkoutStep === 'addons' && (
                <>
                  <div className="space-y-2">
                    {checkoutCartItems.map((it) => (
                      <div
                        key={it.key}
                        className="rounded-2xl bg-zinc-50 border border-zinc-200 p-2.5 flex items-center gap-2.5"
                      >
                        <img
                          src={it.photo}
                          alt={it.title}
                          className="w-12 h-12 rounded-xl object-cover border border-zinc-200 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-extrabold text-zinc-900 truncate">
                            {it.title}
                          </div>
                          {it.customizations.length > 0 && (
                            <div className="text-[10px] text-zinc-500 truncate">
                              {it.customizations.join(' / ')}
                            </div>
                          )}
                          <div className="text-[11px] font-extrabold text-zinc-900 tabular-nums mt-0.5">
                            ¥{(it.unitPrice * it.qty).toFixed(2)}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => updateCartLineQty(checkoutShop.id, it.key, -1)}
                            className="w-7 h-7 rounded-lg bg-white border border-zinc-200 text-zinc-700 flex items-center justify-center"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-5 text-center text-xs font-extrabold tabular-nums">
                            {it.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartLineQty(checkoutShop.id, it.key, 1)}
                            className="w-7 h-7 rounded-lg bg-zinc-900 text-white flex items-center justify-center"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Selective discount info */}
                  {discountInfo.hasPromo ? (
                    <div className="rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-[11px] bg-zinc-100 border-zinc-300 text-zinc-800">
                      <span className="font-extrabold">{discountInfo.tierLabel}</span>
                      <span className="font-semibold shrink-0 text-zinc-600">{discountInfo.nextHint}</span>
                    </div>
                  ) : (
                    <div className="rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-[11px] bg-zinc-50 border-zinc-200 text-zinc-500">
                      <span>本店暂无满减活动</span>
                      <span>支持单点直配</span>
                    </div>
                  )}

                  {/* Bottom Food Note Input (STRICTLY NO placeholder attribute) */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-extrabold text-zinc-800">食物备注</label>
                    <input
                      type="text"
                      value={foodNoteDraft}
                      onChange={(e) => setFoodNoteDraft(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
                    />
                  </div>
                </>
              )}

              {/* Step 2: Address & Rider Note */}
              {checkoutStep === 'rider_note' && (
                <>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-extrabold text-zinc-800">
                      收餐地址
                    </label>
                    <input
                      type="text"
                      value={editableAddress}
                      onChange={(e) => setEditableAddress(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-extrabold text-zinc-800">给骑手备注</label>
                    <input
                      type="text"
                      value={riderNoteDraft}
                      onChange={(e) => setRiderNoteDraft(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
                    />
                  </div>

                  <div className="rounded-2xl bg-zinc-50 border border-zinc-200 p-3 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between text-zinc-600">
                      <span>餐品合计</span>
                      <span className="tabular-nums font-bold text-zinc-900">
                        ¥{goodsSubtotal.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-zinc-600">
                      <span>专送配送费</span>
                      <span className="tabular-nums">¥{checkoutShop.deliveryFee.toFixed(2)}</span>
                    </div>
                    {discountInfo.discount > 0 && (
                      <div className="flex items-center justify-between text-emerald-700 font-bold">
                        <span>满额折扣</span>
                        <span className="tabular-nums">-¥{discountInfo.discount.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="pt-1.5 border-t border-zinc-200 flex items-center justify-between font-extrabold text-zinc-900">
                      <span>待付款总额</span>
                      <span className="text-sm tabular-nums">¥{checkoutTotal.toFixed(2)}</span>
                    </div>
                  </div>
                </>
              )}

              {/* Step 3: Payment Page (INCLUDES Add-on Options with Photos!) */}
              {checkoutStep === 'payment' && (
                <div className="space-y-3.5">
                  {cardSwipePhase === 'idle' && (
                    <>
                      {/* Ordered Dishes Summary with Photos */}
                      <div className="rounded-2xl bg-zinc-50 border border-zinc-200 p-3 space-y-2">
                        <div className="text-[11px] font-extrabold text-zinc-600">
                          已点餐品（{checkoutShop.name}）
                        </div>
                        <div className="space-y-1.5">
                          {checkoutCartItems.map((it) => (
                            <div key={it.key} className="flex items-center gap-2 text-xs">
                              <img
                                src={it.photo}
                                alt={it.title}
                                className="w-9 h-9 rounded-lg object-cover border border-zinc-200 shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="font-bold text-zinc-900 truncate">
                                  {it.title} × {it.qty}
                                </div>
                                {it.customizations.length > 0 && (
                                  <div className="text-[10px] text-zinc-500 truncate">
                                    {it.customizations.join(' / ')}
                                  </div>
                                )}
                              </div>
                              <span className="font-bold text-zinc-900 tabular-nums shrink-0">
                                ¥{(it.unitPrice * it.qty).toFixed(2)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Add-on Options right on Payment Page (with Product Images!) */}
                      {currentShopAddons.length > 0 && (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="text-xs font-extrabold text-zinc-800 flex items-center gap-1.5">
                              <ShoppingBag className="w-3.5 h-3.5 text-zinc-700" />
                              <span>加购选项（超值顺手带）</span>
                            </div>
                            {discountInfo.hasPromo && (
                              <span className="text-[10px] text-zinc-500">
                                {discountInfo.nextHint}
                              </span>
                            )}
                          </div>
                          <div className="space-y-2">
                            {currentShopAddons.map((ad) => {
                              const qty = addonQtyMap[ad.id] || 0;
                              return (
                                <div
                                  key={ad.id}
                                  className={`rounded-xl border p-2.5 flex items-center gap-2.5 transition-colors ${
                                    qty > 0
                                      ? 'border-zinc-900 bg-zinc-50'
                                      : 'border-zinc-200 bg-white'
                                  }`}
                                >
                                  <img
                                    src={ad.photo}
                                    alt={ad.title}
                                    className="w-12 h-12 rounded-lg object-cover border border-zinc-200 shrink-0 bg-zinc-100"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="text-xs font-bold text-zinc-900 truncate">
                                      {ad.title}
                                    </div>
                                    <div className="text-[10.5px] font-semibold text-zinc-500">
                                      ¥{ad.price.toFixed(2)}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {qty > 0 && (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setAddonQtyMap((prev) => ({
                                              ...prev,
                                              [ad.id]: Math.max(0, (prev[ad.id] || 0) - 1),
                                            }))
                                          }
                                          className="w-7 h-7 rounded-lg bg-zinc-200 text-zinc-800 flex items-center justify-center"
                                        >
                                          <Minus className="w-3.5 h-3.5" />
                                        </button>
                                        <span className="w-5 text-center text-xs font-extrabold tabular-nums">
                                          {qty}
                                        </span>
                                      </>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setAddonQtyMap((prev) => ({
                                          ...prev,
                                          [ad.id]: (prev[ad.id] || 0) + 1,
                                        }))
                                      }
                                      className="w-7 h-7 rounded-lg bg-zinc-900 text-white flex items-center justify-center"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Final Payment Breakdown */}
                      <div className="rounded-2xl bg-zinc-50 border border-zinc-200 p-3.5 space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-zinc-500">配送地址</span>
                          <span className="font-semibold text-zinc-800">
                            {cleanTakeoutAddress(editableAddress)}
                          </span>
                        </div>
                        {foodNoteDraft.trim() && (
                          <div className="flex items-center justify-between">
                            <span className="text-zinc-500">食物备注</span>
                            <span className="font-semibold text-zinc-800">{foodNoteDraft}</span>
                          </div>
                        )}
                        {riderNoteDraft.trim() && (
                          <div className="flex items-center justify-between">
                            <span className="text-zinc-500">骑手备注</span>
                            <span className="font-semibold text-zinc-800">{riderNoteDraft}</span>
                          </div>
                        )}
                        <div className="flex items-center justify-between text-zinc-600">
                          <span>餐品与加购小计</span>
                          <span className="tabular-nums font-bold text-zinc-900">
                            ¥{goodsSubtotal.toFixed(2)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-zinc-600">
                          <span>专送配送费</span>
                          <span className="tabular-nums">¥{checkoutShop.deliveryFee.toFixed(2)}</span>
                        </div>
                        {discountInfo.discount > 0 && (
                          <div className="flex items-center justify-between text-emerald-700 font-bold">
                            <span>{discountInfo.tierLabel}</span>
                            <span className="tabular-nums">-¥{discountInfo.discount.toFixed(2)}</span>
                          </div>
                        )}
                        <div className="pt-2 border-t border-zinc-200 flex items-center justify-between">
                          <span className="font-extrabold text-zinc-900">应付金额</span>
                          <span className="text-lg font-black text-zinc-900 tabular-nums">
                            ¥{checkoutTotal.toFixed(2)}
                          </span>
                        </div>
                      </div>
                      <div className="text-[11px] text-zinc-500 text-center">
                        点击下方按钮输入 6 位支付密码后将触发感应刷卡扣款 ¥{checkoutTotal.toFixed(2)}
                      </div>
                    </>
                  )}

                  {cardSwipePhase === 'waiting' && (
                    <div className="space-y-3 text-center">
                      <PosCardTerminalStage amount={checkoutTotal} phase="tapping" variant="blue" />
                      <div className="text-xs font-extrabold text-zinc-900">
                        卡片已放置于 NFC 读卡机，正在感应扣款…
                      </div>
                    </div>
                  )}

                  {cardSwipePhase === 'success' && (
                    <div className="space-y-3 text-center">
                      <PosCardTerminalStage amount={checkoutTotal} phase="success" variant="blue" />
                    </div>
                  )}
                </div>
              )}
            </div>

            {cardSwipePhase === 'idle' && (
              <div className="p-3.5 bg-white border-t border-zinc-200 flex items-center gap-2 shrink-0">
                {checkoutStep === 'addons' && (
                  <button
                    type="button"
                    onClick={() => setCheckoutStep('rider_note')}
                    className="w-full h-11 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
                  >
                    <span>下一步：填写骑手备注（小计 ¥{checkoutTotal.toFixed(2)}）</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                )}

                {checkoutStep === 'rider_note' && (
                  <>
                    <button
                      type="button"
                      onClick={() => setCheckoutStep('addons')}
                      className="h-11 px-4 rounded-xl bg-zinc-100 text-zinc-700 text-xs font-bold"
                    >
                      上一步
                    </button>
                    <button
                      type="button"
                      onClick={() => setCheckoutStep('payment')}
                      className="flex-1 h-11 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
                    >
                      <span>前往付款页面（¥{checkoutTotal.toFixed(2)}）</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </>
                )}

                {checkoutStep === 'payment' && (
                  <>
                    <button
                      type="button"
                      onClick={() => setCheckoutStep('rider_note')}
                      className="h-11 px-4 rounded-xl bg-zinc-100 text-zinc-700 text-xs font-bold"
                    >
                      返回
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmCardSwipePay}
                      className="flex-1 h-11 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
                    >
                      <CreditCard className="w-4 h-4" />
                      <span>立即刷卡付款 ¥{checkoutTotal.toFixed(2)}</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {showPinPayModal && checkoutShop && (
        <PaymentTicketModal
          mode="transfer"
          recipientName={`${checkoutShop.name} · 外卖结算`}
          balance={walletBalance}
          allowFamilyCard={false}
          extraCards={extraCards}
          onAddExtraCard={onAddExtraCard}
          initialAmount={checkoutTotal}
          initialNote={`${checkoutShop.name} 外卖订单`}
          skipAmountStep
          onClose={() => setShowPinPayModal(false)}
          onConfirm={() => {
            setShowPinPayModal(false);
            finalizeTakeoutOrder();
          }}
        />
      )}

      {/* Auto-Popup Arrival Notification Modal with Thermal Receipt Printer Animation */}
      {arrivalPopupOrder && (
        <div
          onClick={() => setArrivalPopupOrderId(null)}
          className="absolute inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[332px] space-y-3"
          >
            <TakeoutReceiptPrinterModal
              orderId={arrivalPopupOrder.id}
              shopName={arrivalPopupOrder.shopName || '外卖专送'}
              totalAmount={arrivalPopupOrder.price}
              itemSummary={arrivalPopupOrder.foodTitle}
            >
              <div className="w-full rounded-[26px] bg-white border border-zinc-200 p-4 shadow-2xl space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center shrink-0">
                      <PackageCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-sm font-extrabold text-zinc-900">外卖已送达！</div>
                      <div className="text-[11px] text-zinc-500">
                        骑手 {arrivalPopupOrder.riderName || '林家豪'} 已送至{' '}
                        {cleanTakeoutAddress(arrivalPopupOrder.addressLabel)}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setArrivalPopupOrderId(null)}
                    className="p-1 text-zinc-400 hover:text-zinc-900"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <LightGrayElectronicReceipt
                  order={arrivalPopupOrder}
                  onSignReceipt={handleSignReceipt}
                />
              </div>
            </TakeoutReceiptPrinterModal>
          </div>
        </div>
      )}

      {/* Rider Contact Chat Modal */}
      {activeChatOrder && (
        <div
          onClick={() => setActiveChatOrderId(null)}
          className="absolute inset-0 z-40 bg-black/45 backdrop-blur-xs flex items-end justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full h-[78%] rounded-t-[26px] bg-white border-t border-zinc-200 flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="px-4 py-3 border-b border-zinc-200 flex items-center justify-between shrink-0">
              <div className="min-w-0">
                <div className="text-[13.5px] font-extrabold text-zinc-900 truncate">
                  联络骑手 · {activeChatOrder.riderName || '林家豪'}
                </div>
                <div className="text-[10.5px] text-zinc-500 truncate">
                  {activeChatOrder.foodTitle} ·{' '}
                  {activeChatOrder.stage === 'assigning_rider'
                    ? '商家打包交接中'
                    : activeChatOrder.stage === 'delivering'
                    ? '专送派送中'
                    : '已送达'}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleSimulateRiderCall(activeChatOrder)}
                  className="w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 flex items-center justify-center text-zinc-700"
                  title="拨打骑手电话"
                >
                  <PhoneCall className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveChatOrderId(null)}
                  className="w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 flex items-center justify-center text-zinc-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 bg-[#F6F7F9] phone-scroll">
              {(activeChatOrder.riderMessages || []).map((m) =>
                m.sender === 'system' ? (
                  <div key={m.id} className="text-center text-[10px] text-zinc-400 px-3 py-1">
                    {m.text}
                  </div>
                ) : (
                  <div
                    key={m.id}
                    className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[78%] px-3 py-2 rounded-2xl text-xs leading-relaxed ${
                        m.sender === 'user'
                          ? 'bg-zinc-900 text-white rounded-br-sm'
                          : 'bg-white border border-zinc-200 text-zinc-800 rounded-bl-sm shadow-2xs'
                      }`}
                    >
                      {m.text}
                    </div>
                  </div>
                )
              )}
              <div ref={chatBottomRef} />
            </div>

            <div className="p-3 bg-white border-t border-zinc-200 space-y-2 shrink-0">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 phone-scroll">
                {['放门口就好', '到了发消息告诉我', '我现在去拿餐', '麻烦别敲门'].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => handleSendRiderMessage(activeChatOrder.id, chip)}
                    className="px-2.5 py-1 rounded-full bg-zinc-100 hover:bg-zinc-200 text-[10.5px] font-bold text-zinc-700 shrink-0"
                  >
                    {chip}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={riderChatDraft}
                  onChange={(e) => setRiderChatDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSendRiderMessage(activeChatOrder.id);
                  }}
                  className="flex-1 min-w-0 h-9 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
                />
                <button
                  type="button"
                  disabled={!riderChatDraft.trim()}
                  onClick={() => handleSendRiderMessage(activeChatOrder.id)}
                  className="h-9 px-3 rounded-xl bg-zinc-900 disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1 shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>发送</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Light-Gray Receipt Modal Preview (with top-left 返回 button) */}
      {activeReceiptOrder && (
        <div
          onClick={() => setActiveReceiptOrderId(null)}
          className="absolute inset-0 z-40 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-[336px] space-y-2.5">
            <div className="flex items-center justify-start">
              <button
                type="button"
                onClick={() => setActiveReceiptOrderId(null)}
                className="px-3 py-1.5 rounded-full bg-white hover:bg-zinc-100 text-zinc-800 text-xs font-extrabold border border-zinc-200 shadow-sm inline-flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>返回</span>
              </button>
            </div>
            <LightGrayElectronicReceipt
              order={activeReceiptOrder}
              onSignReceipt={handleSignReceipt}
              onOpenReview={(ord) => {
                setActiveReceiptOrderId(null);
                openOrderReviewModal(ord);
              }}
            />
          </div>
        </div>
      )}

      {/* Simulated Rider Phone Call Overlay */}
      {simulatedCallInfo && (
        <div
          onClick={() => setSimulatedCallInfo(null)}
          className="absolute inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[290px] rounded-[26px] bg-zinc-900 text-white p-5 space-y-3.5 text-center shadow-2xl border border-zinc-800"
          >
            <div className="w-12 h-12 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-400 flex items-center justify-center mx-auto animate-pulse">
              <PhoneCall className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-extrabold">{simulatedCallInfo.riderName}</div>
              <div className="text-[11px] text-zinc-400 font-mono mt-0.5">
                {simulatedCallInfo.riderPhone} · 通话中
              </div>
            </div>
            <p className="text-xs text-zinc-200 leading-relaxed bg-zinc-800/80 rounded-xl p-3">
              {simulatedCallInfo.note}
            </p>
            <button
              type="button"
              onClick={() => setSimulatedCallInfo(null)}
              className="w-full h-10 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold"
            >
              挂断电话
            </button>
          </div>
        </div>
      )}
      {/* Takeout Order Review Modal ("外卖评价") */}
      {reviewOrderTarget && (
        <div
          onClick={() => setReviewOrderTarget(null)}
          className="absolute inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[325px] rounded-[26px] bg-white border border-zinc-200 p-4 space-y-3 shadow-2xl animate-bubble-pop"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold text-zinc-900">评价这单外卖</span>
              <button
                type="button"
                onClick={() => setReviewOrderTarget(null)}
                className="p-1 text-zinc-400 hover:text-zinc-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs font-bold text-zinc-700 truncate">
              {reviewOrderTarget.shopName} · {reviewOrderTarget.foodTitle}
            </div>

            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    setReviewStars(n);
                    setReviewLabel(n >= 4 ? '好评' : n === 3 ? '中评' : '差评');
                  }}
                  className="p-1"
                  aria-label={`${n}星`}
                >
                  <Star
                    className={`w-6 h-6 ${
                      n <= reviewStars ? 'fill-amber-400 text-amber-400' : 'text-zinc-200'
                    }`}
                  />
                </button>
              ))}
              <span className="ml-auto text-xs font-extrabold text-amber-600">{reviewLabel}</span>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(['好评', '中评', '差评'] as const).map((lbl) => (
                <button
                  key={lbl}
                  type="button"
                  onClick={() => {
                    setReviewLabel(lbl);
                    setReviewStars(lbl === '好评' ? 5 : lbl === '中评' ? 3 : 1);
                  }}
                  className={`py-1.5 rounded-xl text-xs font-bold border ${
                    reviewLabel === lbl
                      ? 'bg-zinc-900 text-white border-zinc-900'
                      : 'bg-zinc-50 text-zinc-600 border-zinc-200'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {['热乎新鲜味道稳', '包装严实没洒汤', '分量很足送得快', '按备注少辣不放葱'].map(
                (chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() =>
                      setReviewComment((prev) => (prev.trim() ? `${prev.trim()}，${chip}` : chip))
                    }
                    className="px-2 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-[10.5px] font-semibold text-zinc-700"
                  >
                    + {chip}
                  </button>
                )
              )}
            </div>

            <textarea
              rows={3}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="说说菜品口味、包装和骑手配送体验吧…"
              className="w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400 resize-none"
            />

            <button
              type="button"
              disabled={!reviewComment.trim()}
              onClick={handleSubmitOrderReview}
              className="w-full h-10 rounded-xl bg-zinc-900 disabled:opacity-40 text-white text-xs font-extrabold"
            >
              提交外卖评价
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
