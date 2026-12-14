import React, { useEffect, useRef, useState } from 'react';
import {
  Send,
  X,
  CheckCircle2,
  Headset,
  ArrowLeftRight,
  ShoppingBag,
  Search,
  Globe,
  Loader2,
  CreditCard,
  Eraser,
  Check,
} from 'lucide-react';
import {
  BankServiceCardPayload,
  BankServiceMessage,
  BankServiceState,
  CurrencyConfig,
  ExtraCardItem,
  FamilyCardInfo,
  ShopOrder,
  WalletTransaction,
} from '../../types';
import {
  COUNTRY_CURRENCY_CATALOG,
  CountryCurrencyInfo,
  findCountryCurrency,
} from '../../utils/currency';
import { playDingDingChime, playWechatSendChime } from '../../utils/sound';
import { BankServiceCardRenderer } from './ChatCardRenderer';
import { AvatarImg } from '../AvatarImg';
import { getChatBgStyle } from '../../utils/chatBackgrounds';
import { ChatBgPickerModal } from '../ChatBgPickerModal';

export type RechargeTarget = 'wallet' | 'family_card' | 'self_card';

export interface SecondaryCardApplicationInput {
  amount: number;
  holderName: string;
  cardColor: string;
  phone: string;
  signatureDataUrl: string;
}

interface BankServicePanelProps {
  walletBalance: number;
  familyCard?: FamilyCardInfo;
  walletTransactions: WalletTransaction[];
  shopOrders?: ShopOrder[];
  loadDisplayName?: string;
  userAvatar?: string;
  userName?: string;
  bankService: BankServiceState;
  currencyConfig?: CurrencyConfig;
  onUpdateCurrencyConfig?: (next: CurrencyConfig, walletMultiplier: number) => void;
  onUpdateBankService: (next: BankServiceState) => void;
  onBankRecharge: (target: RechargeTarget, amount: number) => void;
  onBankUnbindFamilyCard: () => void;
  onBankRebindFamilyCard: () => void;
  onBankIssueSecondaryCard?: (payload: SecondaryCardApplicationInput) => ExtraCardItem | void;
  backgroundWallpaper?: string;
  unifiedWallpaper?: string;
  showBgPicker?: boolean;
  onCloseBgPicker?: () => void;
  onUpdateBackgroundWallpaper?: (value: string | undefined) => void;
}

const BANK_OPENING_TEXT =
  '你好，请问要办理什么业务呢？\n我们的服务有：充值、办理副卡、解绑亲属卡、查询转账记录、查询购买记录';

function getTodayDateStr(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatClock(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function formatFullDateTime(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(
    d.getMinutes()
  ).padStart(2, '0')}`;
}

const TARGET_LABELS: Record<RechargeTarget, string> = {
  wallet: '零钱包',
  family_card: '亲属卡',
  self_card: '自己的银行卡',
};

const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;
const QUERY_WAIT_MS = 7_000;

export const BankServicePanel: React.FC<BankServicePanelProps> = ({
  familyCard,
  walletTransactions,
  shopOrders = [],
  loadDisplayName = 'Load',
  userAvatar = '',
  userName = '用户',
  bankService,
  currencyConfig,
  onUpdateCurrencyConfig,
  onUpdateBankService,
  onBankRecharge,
  onBankUnbindFamilyCard,
  onBankRebindFamilyCard,
  onBankIssueSecondaryCard,
  backgroundWallpaper,
  unifiedWallpaper = '',
  showBgPicker = false,
  onCloseBgPicker,
  onUpdateBackgroundWallpaper,
}) => {
  const [input, setInput] = useState('');
  const [showRechargeModal, setShowRechargeModal] = useState(false);
  const [rechargeTarget, setRechargeTarget] = useState<RechargeTarget>('wallet');
  const [rechargeAmountStr, setRechargeAmountStr] = useState('');
  const [rechargeError, setRechargeError] = useState('');
  const [detailCard, setDetailCard] = useState<BankServiceCardPayload | null>(null);

  // Secondary Card ("办理副卡") Application Modal + 10s Processing
  const [showSecondaryModal, setShowSecondaryModal] = useState(false);
  const [secAmountStr, setSecAmountStr] = useState('500');
  const [secHolderName, setSecHolderName] = useState('');
  const [secCardColor, setSecCardColor] = useState('经典灰');
  const [secPhone, setSecPhone] = useState('');
  const [secError, setSecError] = useState('');
  const [hasSigStroke, setHasSigStroke] = useState(false);
  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingSigRef = useRef(false);
  const secBusyRef = useRef(false);
  const secTimersRef = useRef<{ interval: number | null; timeout: number | null }>({
    interval: null,
    timeout: null,
  });

  // Currency Change ("更改货币") Modal
  const [showCurrencyModal, setShowCurrencyModal] = useState(false);
  const [currencySearch, setCurrencySearch] = useState('');
  const [manualCountryInput, setManualCountryInput] = useState('');
  const [currencyLoading, setCurrencyLoading] = useState(false);
  const [currencyError, setCurrencyError] = useState('');

  // Currency Converter ("货币换算") Modal
  const [showFxModal, setShowFxModal] = useState(false);
  const [fxFromCode, setFxFromCode] = useState('CNY');
  const [fxToCode, setFxToCode] = useState('JPY');
  const [fxAmountInput, setFxAmountInput] = useState('100');
  const [fxRates, setFxRates] = useState<Record<string, number> | null>(null);
  const [fxLoading, setFxLoading] = useState(false);
  const [fxUpdatedAt, setFxUpdatedAt] = useState('');

  const listEndRef = useRef<HTMLDivElement>(null);
  const latestBankRef = useRef(bankService);
  latestBankRef.current = bankService;
  const latestTxRef = useRef(walletTransactions);
  latestTxRef.current = walletTransactions;
  const latestOrdersRef = useRef(shopOrders);
  latestOrdersRef.current = shopOrders;

  const purchaseTimerRef = useRef<number | null>(null);
  const transferTimerRef = useRef<number | null>(null);
  const queryBusyRef = useRef<{ transfer: boolean; purchase: boolean }>({
    transfer: false,
    purchase: false,
  });

  const todayStr = getTodayDateStr();
  const todayUsedCount =
    bankService.dailyRechargeDate === todayStr ? bankService.dailyRechargeCount : 0;
  const remainingToday = Math.max(0, 2 - todayUsedCount);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [bankService.messages.length]);

  // Seed opening message strictly ONCE if messages array is empty
  useEffect(() => {
    if (bankService.messages.length === 0) {
      onUpdateBankService({
        ...bankService,
        messages: [
          {
            id: 'bank_init_0',
            sender: 'service',
            text: BANK_OPENING_TEXT,
            timestamp: Date.now(),
          },
        ],
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      if (purchaseTimerRef.current) window.clearTimeout(purchaseTimerRef.current);
      if (transferTimerRef.current) window.clearTimeout(transferTimerRef.current);
      if (secTimersRef.current.interval) window.clearInterval(secTimersRef.current.interval);
      if (secTimersRef.current.timeout) window.clearTimeout(secTimersRef.current.timeout);
    };
  }, []);

  useEffect(() => {
    if (!showSecondaryModal) return;
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = '#18181B';
    setHasSigStroke(false);
  }, [showSecondaryModal]);

  const getSigCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * canvas.width) / Math.max(1, rect.width),
      y: ((e.clientY - rect.top) * canvas.height) / Math.max(1, rect.height),
    };
  };

  const clearSigCanvas = () => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSigStroke(false);
  };

  const appendMessages = (
    msgs: BankServiceMessage[],
    extra?: Partial<Pick<BankServiceState, 'dailyRechargeDate' | 'dailyRechargeCount'>>
  ) => {
    const cur = latestBankRef.current;
    const next: BankServiceState = {
      dailyRechargeDate: extra?.dailyRechargeDate ?? cur.dailyRechargeDate,
      dailyRechargeCount: extra?.dailyRechargeCount ?? cur.dailyRechargeCount,
      messages: [...cur.messages, ...msgs],
    };
    latestBankRef.current = next;
    onUpdateBankService(next);
  };

  const handleConfirmRecharge = () => {
    setRechargeError('');
    const amt = Number(rechargeAmountStr);
    if (!Number.isFinite(amt) || amt <= 0) {
      setRechargeError('请输入大于 0 的有效金额。');
      return;
    }
    if (amt > 150000) {
      setRechargeError('单次充值金额不能超过 ¥150,000.00（15万）。');
      return;
    }
    if (todayUsedCount >= 2) {
      setRechargeError('今日转账/充值次数已达上限（2次/天），请明日再试。');
      return;
    }

    const rounded = Number(amt.toFixed(2));
    const nextCount = todayUsedCount + 1;
    const remAfter = Math.max(0, 2 - nextCount);
    const nowTs = Date.now();
    const targetLabel = TARGET_LABELS[rechargeTarget];

    onBankRecharge(rechargeTarget, rounded);
    playDingDingChime();
    setShowRechargeModal(false);
    setRechargeAmountStr('');

    const invoiceNo = `INV${String(nowTs).slice(-8)}`;
    const orderNo = `BK${nowTs}`;

    const userMsg: BankServiceMessage = {
      id: `bk_u_${nowTs}`,
      sender: 'user',
      text: `充值 ¥${rounded.toFixed(2)} 到「${targetLabel}」`,
      timestamp: nowTs,
    };

    const replyText =
      remAfter === 1
        ? `您的「${targetLabel}」已成功充值 ¥${rounded.toFixed(2)}，今日还剩余 1 次转账机会。`
        : `您的「${targetLabel}」已成功充值 ¥${rounded.toFixed(2)}，今日 2 次转账机会已使用完毕。`;

    const serviceMsg: BankServiceMessage = {
      id: `bk_s_${nowTs + 1}`,
      sender: 'service',
      text: replyText,
      timestamp: nowTs + 1,
      card: {
        kind: 'bank_receipt',
        amount: rounded,
        targetLabel,
        invoiceNo,
        orderNo,
        paidAt: nowTs,
        dailyRemainingCount: remAfter,
      },
    };

    appendMessages([userMsg, serviceMsg], {
      dailyRechargeDate: todayStr,
      dailyRechargeCount: nextCount,
    });
  };

  const handleRequestUnbindAsk = (userText: string) => {
    playWechatSendChime();
    const nowTs = Date.now();
    if (!familyCard?.bound) {
      appendMessages([
        { id: `bk_u_${nowTs}`, sender: 'user', text: userText, timestamp: nowTs },
        {
          id: `bk_s_${nowTs + 1}`,
          sender: 'service',
          text: '您名下的亲属卡当前已是未绑定状态，无需重复解绑。',
          timestamp: nowTs + 1,
        },
      ]);
      return;
    }

    appendMessages([
      {
        id: `bk_u_unbind_ask_${nowTs}`,
        sender: 'user',
        text: userText,
        timestamp: nowTs,
      },
      {
        id: `bk_s_unbind_ask_${nowTs + 1}`,
        sender: 'service',
        text: '请确认是否要解绑当前亲属卡？注意：解绑后需要等待 48 小时（2天）冷却时间才可重新绑定。',
        timestamp: nowTs + 1,
        card: {
          kind: 'bank_unbind_confirm',
          cooldownHours: 48,
          confirmResolved: false,
        },
      },
    ]);
  };

  const handleConfirmUnbindCard = (msgId: string, confirmed: boolean) => {
    playWechatSendChime();
    const nowTs = Date.now();
    const updatedMessages = latestBankRef.current.messages.map((m) =>
      m.id === msgId && m.card?.kind === 'bank_unbind_confirm'
        ? { ...m, card: { ...m.card, confirmResolved: true } }
        : m
    );

    if (confirmed && familyCard?.bound) {
      onBankUnbindFamilyCard();
      const nextState: BankServiceState = {
        ...latestBankRef.current,
        messages: [
          ...updatedMessages,
          {
            id: `bk_u_unbind_yes_${nowTs}`,
            sender: 'user',
            text: '确认解绑亲属卡',
            timestamp: nowTs,
          },
          {
            id: `bk_s_unbind_yes_${nowTs + 1}`,
            sender: 'service',
            text: '亲属卡已为您解绑。解绑后需冷却 48 小时（2天），冷却结束后方可重新绑定。',
            timestamp: nowTs + 1,
          },
        ],
      };
      latestBankRef.current = nextState;
      onUpdateBankService(nextState);
    } else {
      const nextState: BankServiceState = {
        ...latestBankRef.current,
        messages: [
          ...updatedMessages,
          {
            id: `bk_u_unbind_no_${nowTs}`,
            sender: 'user',
            text: '先不解绑了',
            timestamp: nowTs,
          },
          {
            id: `bk_s_unbind_no_${nowTs + 1}`,
            sender: 'service',
            text: '已取消本次解绑操作，您的亲属卡可继续正常使用。',
            timestamp: nowTs + 1,
          },
        ],
      };
      latestBankRef.current = nextState;
      onUpdateBankService(nextState);
    }
  };

  const handleRebindAction = (userText: string) => {
    playWechatSendChime();
    const nowTs = Date.now();
    if (familyCard?.bound) {
      appendMessages([
        { id: `bk_u_${nowTs}`, sender: 'user', text: userText, timestamp: nowTs },
        {
          id: `bk_s_${nowTs + 1}`,
          sender: 'service',
          text: '您的亲属卡当前已是绑定状态。',
          timestamp: nowTs + 1,
        },
      ]);
      return;
    }

    const unboundAt = familyCard?.unboundAt || 0;
    const elapsed = nowTs - unboundAt;
    if (unboundAt > 0 && elapsed < TWO_DAYS_MS) {
      const remainMs = TWO_DAYS_MS - elapsed;
      const totalHours = Math.floor(remainMs / (60 * 60 * 1000));
      const days = Math.floor(totalHours / 24);
      const hours = totalHours % 24;
      const mins = Math.max(1, Math.ceil((remainMs % (60 * 60 * 1000)) / 60000));
      appendMessages([
        { id: `bk_u_rebind_${nowTs}`, sender: 'user', text: userText, timestamp: nowTs },
        {
          id: `bk_s_rebind_${nowTs + 1}`,
          sender: 'service',
          text: `亲属卡解绑后需冷却 48 小时（2天）才可重新绑定，当前仍剩余 ${days} 天 ${hours} 小时 ${mins} 分钟。`,
          timestamp: nowTs + 1,
        },
      ]);
      return;
    }

    onBankRebindFamilyCard();
    appendMessages([
      { id: `bk_u_rebind_${nowTs}`, sender: 'user', text: userText, timestamp: nowTs },
      {
        id: `bk_s_rebind_${nowTs + 1}`,
        sender: 'service',
        text: '您的亲属卡已重新绑定成功，当前可正常使用额度进行消费。',
        timestamp: nowTs + 1,
      },
    ]);
  };

  const handleStartTransferQuery = (userText: string) => {
    if (queryBusyRef.current.transfer) return;
    queryBusyRef.current.transfer = true;
    playWechatSendChime();
    const nowTs = Date.now();

    appendMessages([
      {
        id: `bk_u_trq_${nowTs}`,
        sender: 'user',
        text: userText,
        timestamp: nowTs,
      },
      {
        id: `bk_s_trq_wait_${nowTs + 1}`,
        sender: 'service',
        text: '请稍等，正在为你查询',
        timestamp: nowTs + 1,
      },
    ]);

    if (transferTimerRef.current) window.clearTimeout(transferTimerRef.current);
    transferTimerRef.current = window.setTimeout(() => {
      queryBusyRef.current.transfer = false;
      const doneTs = Date.now();
      const loadTransferItems = latestTxRef.current.filter((t) => {
        if (t.type !== 'expense') return false;
        const isTransferCat =
          t.category === 'transfer' ||
          t.category === 'red_packet' ||
          t.category === 'family_card';
        if (!isTransferCat) return false;
        const targetMatch =
          t.title.includes('Load') ||
          t.title.includes(loadDisplayName) ||
          t.subtitle.includes('Load') ||
          t.title.includes('转账给') ||
          t.title.includes('发红包给');
        return targetMatch;
      });

      if (loadTransferItems.length === 0) {
        appendMessages([
          {
            id: `bk_s_trq_empty_${doneTs}`,
            sender: 'service',
            text: '没有查询到转给 Load 的转账记录。',
            timestamp: doneTs,
          },
        ]);
        return;
      }

      const totalAmt = loadTransferItems.reduce((acc, t) => acc + t.amount, 0);
      appendMessages([
        {
          id: `bk_s_trq_card_${doneTs}`,
          sender: 'service',
          text: `已查询到 ${loadTransferItems.length} 笔转给 Load 的记录（合计 ¥${totalAmt.toFixed(
            2
          )}），点击下方记录卡片可展开查看明细。`,
          timestamp: doneTs,
          card: {
            kind: 'bank_transfer_list',
            transferItems: loadTransferItems.map((t) => ({
              id: t.id,
              title: t.title,
              subtitle: t.subtitle,
              amount: t.amount,
              type: t.type,
              timestamp: t.timestamp,
            })),
          },
        },
      ]);
    }, QUERY_WAIT_MS);
  };

  const handleStartPurchaseQuery = (userText: string) => {
    if (queryBusyRef.current.purchase) return;
    queryBusyRef.current.purchase = true;
    playWechatSendChime();
    const nowTs = Date.now();

    appendMessages([
      {
        id: `bk_u_buy_${nowTs}`,
        sender: 'user',
        text: userText,
        timestamp: nowTs,
      },
      {
        id: `bk_s_buy_wait_${nowTs + 1}`,
        sender: 'service',
        text: '请稍等，正在为你查询',
        timestamp: nowTs + 1,
      },
    ]);

    if (purchaseTimerRef.current) window.clearTimeout(purchaseTimerRef.current);
    purchaseTimerRef.current = window.setTimeout(() => {
      queryBusyRef.current.purchase = false;
      const doneTs = Date.now();

      const relevantOrders = latestOrdersRef.current.filter(
        (o) => o.mode === 'self' || o.mode === 'gift_for_char'
      );

      const purchaseItems = relevantOrders.map((o) => ({
        id: o.id,
        title: o.productName,
        subtitle: `${o.address.recipient} · ${o.address.districtName}`,
        categoryLabel: o.mode === 'gift_for_char' ? '帮 Load 买单' : '个人购入商品',
        amount: Number((o.price * o.quantity).toFixed(2)),
        timestamp: o.createdAt,
      }));

      if (purchaseItems.length === 0) {
        appendMessages([
          {
            id: `bk_s_buy_empty_${doneTs}`,
            sender: 'service',
            text: '没有查询到购买商品或帮 Load 买东西的记录。',
            timestamp: doneTs,
          },
        ]);
        return;
      }

      const totalSpent = purchaseItems.reduce((acc, item) => acc + item.amount, 0);
      appendMessages([
        {
          id: `bk_s_buy_card_${doneTs}`,
          sender: 'service',
          text: `已查询到 ${purchaseItems.length} 笔购买与代买记录（合计 ¥${totalSpent.toFixed(
            2
          )}），点击下方记录卡片可展开查看明细。`,
          timestamp: doneTs,
          card: {
            kind: 'bank_purchase_list',
            purchaseItems,
          },
        },
      ]);
    }, QUERY_WAIT_MS);
  };

  const openFxConverterModal = async () => {
    setShowFxModal(true);
    setFxLoading(true);
    try {
      const resp = await fetch('/api/exchange-rate?base=CNY');
      const data = await resp.json();
      if (resp.ok && data?.rates) {
        setFxRates(data.rates as Record<string, number>);
        setFxUpdatedAt(String(data.updatedAt || ''));
      }
    } catch {
      // handled in UI if fxRates null
    } finally {
      setFxLoading(false);
    }
  };

  const applyCountryCurrencySwitch = async (entryOverride?: CountryCurrencyInfo) => {
    const targetEntry = entryOverride || findCountryCurrency(manualCountryInput || currencySearch);
    if (!targetEntry) {
      setCurrencyError('未识别到该国家或地区，请确认输入正确的国家名称（例如：日本、美国、韩国、英国、中国台湾）。');
      return;
    }
    setCurrencyError('');
    setCurrencyLoading(true);
    try {
      const resp = await fetch('/api/exchange-rate?base=CNY');
      const data = await resp.json();
      if (!resp.ok || !data?.rates) {
        throw new Error(data?.error || '实时汇率获取失败，请稍后重试');
      }
      const rates = data.rates as Record<string, number>;
      const newRatePerCny = Number(rates[targetEntry.code]);
      if (!Number.isFinite(newRatePerCny) || newRatePerCny <= 0) {
        throw new Error(`暂不支持「${targetEntry.countryName}」的实时汇率`);
      }
      const prevRate = currencyConfig?.rateFromCny && currencyConfig.rateFromCny > 0 ? currencyConfig.rateFromCny : 1;
      const multiplier = newRatePerCny / prevRate;
      const nextCfg: CurrencyConfig = {
        countryName: targetEntry.countryName,
        code: targetEntry.code,
        symbol: targetEntry.symbol,
        rateFromCny: newRatePerCny,
        updatedAt: Date.now(),
      };
      onUpdateCurrencyConfig?.(nextCfg, multiplier);
      setShowCurrencyModal(false);
      setCurrencySearch('');
      setManualCountryInput('');
      playDingDingChime();
      const ts = Date.now();
      appendMessages([
        {
          id: `bk_u_cur_${ts}`,
          sender: 'user',
          text: `更改货币 · ${targetEntry.countryName}`,
          timestamp: ts,
        },
        {
          id: `bk_s_cur_${ts + 1}`,
          sender: 'service',
          text: `已按实时汇率切换为「${targetEntry.countryName} · ${targetEntry.code}（${targetEntry.symbol}）」（当前汇率 1 CNY ≈ ${newRatePerCny.toFixed(4)} ${targetEntry.code}），余额与标价已同步换算完成。`,
          timestamp: ts + 1,
        },
      ]);
    } catch (err) {
      setCurrencyError(err instanceof Error ? err.message : '汇率换算失败');
    } finally {
      setCurrencyLoading(false);
    }
  };

  const handleSubmitSecondaryCard = () => {
    setSecError('');
    if (secBusyRef.current) {
      setSecError('当前有一笔副卡申请正在制作中，请稍候几秒。');
      return;
    }
    const amt = Number(secAmountStr);
    if (!Number.isFinite(amt) || amt <= 0) {
      setSecError('请输入大于 0 的副卡添加金额。');
      return;
    }
    const cleanHolder = secHolderName.trim();
    if (!cleanHolder) {
      setSecError('请填写办理人名字。');
      return;
    }
    const cleanColor = secCardColor.trim() || '经典灰';
    const cleanPhone = secPhone.trim();
    if (!cleanPhone || cleanPhone.length < 7) {
      setSecError('请填写有效的联系电话。');
      return;
    }
    if (!hasSigStroke || !sigCanvasRef.current) {
      setSecError('请在下方签名区手写您的签名。');
      return;
    }

    const signatureDataUrl = sigCanvasRef.current.toDataURL('image/png');
    const roundedAmt = Number(amt.toFixed(2));
    secBusyRef.current = true;
    setShowSecondaryModal(false);
    playWechatSendChime();

    const nowTs = Date.now();
    const procMsgId = `bk_s_sec_proc_${nowTs + 1}`;

    appendMessages([
      {
        id: `bk_u_sec_${nowTs}`,
        sender: 'user',
        text: `申请办理副卡 · 办理人：${cleanHolder}\n添加金额：¥${roundedAmt.toFixed(2)}\n卡片颜色：${cleanColor}\n电话：${cleanPhone}\n（已手写签名确认）`,
        timestamp: nowTs,
      },
      {
        id: procMsgId,
        sender: 'service',
        text: '已收到您的副卡申请，正在审核制卡并写入卡面信息，请稍候…',
        timestamp: nowTs + 1,
      },
    ]);

    if (secTimersRef.current.interval) window.clearInterval(secTimersRef.current.interval);
    if (secTimersRef.current.timeout) window.clearTimeout(secTimersRef.current.timeout);

    secTimersRef.current.timeout = window.setTimeout(() => {
      secTimersRef.current.timeout = null;
      secBusyRef.current = false;

      const createdCard = onBankIssueSecondaryCard?.({
        amount: roundedAmt,
        holderName: cleanHolder,
        cardColor: cleanColor,
        phone: cleanPhone,
        signatureDataUrl: '',
      });

      const tail = createdCard?.cardNumber ? createdCard.cardNumber.slice(-4) : '8801';
      const doneTs = Date.now();
      playDingDingChime();

      const cur = latestBankRef.current;
      const next: BankServiceState = {
        ...cur,
        messages: [
          ...cur.messages.map((m) =>
            m.id === procMsgId
              ? {
                  ...m,
                  text: '已收到您的副卡申请，审核与制卡流程已全部完成 ✓',
                }
              : m
          ),
          {
            id: `bk_s_sec_done_${doneTs}`,
            sender: 'service',
            text: `副卡已办理完成！\n办理人：${cleanHolder}｜卡片颜色：${cleanColor}｜卡号尾号 ${tail}｜添加金额：¥${roundedAmt.toFixed(
              2
            )}\n请前往桌面「钱包」App 查看您的新副卡。`,
            timestamp: doneTs,
          },
        ],
      };
      latestBankRef.current = next;
      onUpdateBankService(next);
    }, 10_000);
  };

  const handleSendText = () => {
    const trimmed = input.trim();
    if (!trimmed) return;
    setInput('');

    if (/(办理副卡|办副卡|申请副卡|申办副卡|开副卡|副卡)/.test(trimmed)) {
      playWechatSendChime();
      setSecError('');
      setSecHolderName((prev) => prev || userName || '');
      setShowSecondaryModal(true);
      return;
    }

    if (/(更改货币|切换货币|更换货币|换货币)/.test(trimmed)) {
      playWechatSendChime();
      setCurrencyError('');
      setCurrencySearch('');
      setManualCountryInput('');
      setShowCurrencyModal(true);
      return;
    }

    if (/(货币换算|汇率换算|汇率计算)/.test(trimmed)) {
      playWechatSendChime();
      void openFxConverterModal();
      return;
    }

    if (/(充值|充钱|转入)/.test(trimmed)) {
      playWechatSendChime();
      setRechargeError('');
      setShowRechargeModal(true);
      return;
    }

    if (/解绑/.test(trimmed)) {
      handleRequestUnbindAsk(trimmed);
      return;
    }

    if (/(重绑|重新绑定|绑定)/.test(trimmed)) {
      handleRebindAction(trimmed);
      return;
    }

    if (/(查询转账|转账记录|转账)/.test(trimmed)) {
      handleStartTransferQuery(trimmed);
      return;
    }

    if (/(查询购买|购买记录|购买|账单|买东西)/.test(trimmed)) {
      handleStartPurchaseQuery(trimmed);
      return;
    }

    playWechatSendChime();
    const nowTs = Date.now();
    appendMessages([
      { id: `bk_u_${nowTs}`, sender: 'user', text: trimmed, timestamp: nowTs },
      {
        id: `bk_s_${nowTs + 1}`,
        sender: 'service',
        text: '请发送需要办理的业务关键词：充值、办理副卡、解绑亲属卡、查询转账记录、查询购买记录。',
        timestamp: nowTs + 1,
      },
    ]);
  };

  const effectiveWallpaper =
    typeof backgroundWallpaper === 'string' ? backgroundWallpaper : unifiedWallpaper;

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[#F7F8FA] text-zinc-900 relative">
      {/* Message List */}
      <div
        className="flex-1 overflow-y-auto px-3 py-3 space-y-3 phone-scroll bg-[#F7F8FA]"
        style={getChatBgStyle(effectiveWallpaper)}
      >
        {bankService.messages.map((msg) => {
          const isMe = msg.sender === 'user';
          const displayText =
            msg.id === 'bank_init_0' ? BANK_OPENING_TEXT : msg.text;
          return (
            <div
              key={msg.id}
              className={`flex items-start gap-2 ${isMe ? 'flex-row-reverse' : ''} animate-bubble-pop`}
            >
              {isMe ? (
                <AvatarImg
                  src={userAvatar}
                  name={userName || '用户'}
                  sizeClass="w-8 h-8"
                  roundedClass="rounded-lg"
                />
              ) : (
                <div className="w-8 h-8 rounded-lg bg-white border border-zinc-200 text-zinc-700 flex items-center justify-center shrink-0">
                  <Headset className="w-4 h-4" />
                </div>
              )}

              <div className={`max-w-[78%] flex flex-col ${isMe ? 'items-end' : 'items-start'} gap-1.5`}>
                <div
                  className={`px-3 py-1.5 rounded-[18px] text-[12.5px] leading-[1.5] whitespace-pre-wrap break-words ${
                    isMe
                      ? 'bg-zinc-200 text-zinc-900 border border-zinc-300/80'
                      : 'bg-zinc-100 text-zinc-900 border border-zinc-200/90 shadow-2xs'
                  }`}
                >
                  {displayText}
                </div>
                {msg.card && (
                  <BankServiceCardRenderer
                    card={msg.card}
                    onOpenCardDetail={(clickedCard) => setDetailCard(clickedCard)}
                    onConfirmUnbindCard={(confirmed) => handleConfirmUnbindCard(msg.id, confirmed)}
                  />
                )}
                <span className="text-[10px] text-zinc-500 tabular-nums px-1">
                  {formatClock(msg.timestamp)}
                </span>
              </div>
            </div>
          );
        })}

        <div ref={listEndRef} />
      </div>

      {/* Bottom Text Composer (No quick action buttons strip) */}
      <div className="px-2.5 py-2 bg-white border-t border-zinc-200 flex items-center gap-2 shrink-0">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSendText();
            }
          }}
          placeholder="请输入"
          className="flex-1 min-w-0 h-10 px-3.5 rounded-2xl bg-zinc-100 border border-zinc-200 text-[13px] text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400 focus:bg-white"
        />
        <button
          type="button"
          disabled={!input.trim()}
          onClick={handleSendText}
          className="h-10 px-3.5 rounded-2xl bg-zinc-100 hover:bg-zinc-200 disabled:opacity-40 text-zinc-900 text-xs font-extrabold flex items-center gap-1 shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
          <span>发送</span>
        </button>
      </div>

      <ChatBgPickerModal
        open={showBgPicker}
        title="更换客服聊天背景"
        currentValue={effectiveWallpaper}
        hasUnifiedFallback={Boolean(typeof backgroundWallpaper === 'string' && unifiedWallpaper)}
        onSelect={(val) => onUpdateBackgroundWallpaper?.(val)}
        onClearToUnified={() => onUpdateBackgroundWallpaper?.(undefined)}
        onClose={() => onCloseBgPicker?.()}
      />

      {/* Bank Recharge Modal */}
      {showRechargeModal && (
        <div className="absolute inset-0 z-40 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-[310px] rounded-[26px] bg-white border border-zinc-200 p-4 shadow-2xl space-y-3.5 animate-bubble-pop text-zinc-900">
            <div className="flex items-center justify-between">
              <div className="text-sm font-extrabold text-zinc-900">银行客服 · 账户充值</div>
              <button
                type="button"
                onClick={() => setShowRechargeModal(false)}
                className="p-1 text-zinc-500 hover:text-zinc-950"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-zinc-500">选择充值账户</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['wallet', 'family_card', 'self_card'] as RechargeTarget[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setRechargeTarget(t)}
                    className={`py-2 px-1 rounded-xl text-[11px] font-bold border transition-colors ${
                      rechargeTarget === t
                        ? 'bg-zinc-900 text-white border-zinc-900'
                        : 'bg-zinc-100 text-zinc-500 border-zinc-200'
                    }`}
                  >
                    {t === 'self_card' ? '自己的卡' : TARGET_LABELS[t]}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-zinc-500">
                <span>请输入充值金额（元）</span>
                <span className="tabular-nums">单笔上限 15万 · 今日剩 {remainingToday} 次</span>
              </div>
              <input
                type="number"
                min="1"
                max="150000"
                step="0.01"
                value={rechargeAmountStr}
                onChange={(e) => {
                  setRechargeError('');
                  setRechargeAmountStr(e.target.value);
                }}
                placeholder="输入 1 ~ 150000"
                className="w-full h-11 px-3 rounded-xl bg-zinc-100 border border-zinc-200 text-sm font-bold text-zinc-900 tabular-nums focus:outline-none focus:border-zinc-400"
              />
            </div>

            {rechargeError && (
              <div className="px-2.5 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-600">
                {rechargeError}
              </div>
            )}

            <button
              type="button"
              onClick={handleConfirmRecharge}
              className="w-full h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>确认充值并开具电子发票</span>
            </button>
          </div>
        </div>
      )}

      {/* Clickable Record Detail Modal (Transfer & Purchase) */}
      {detailCard && (
        <div
          onClick={() => setDetailCard(null)}
          className="absolute inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[330px] max-h-[80%] flex flex-col rounded-[26px] bg-white border border-zinc-200 shadow-2xl overflow-hidden animate-bubble-pop"
          >
            <div className="px-4 py-3 bg-zinc-100 border-b border-zinc-200 text-zinc-900 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2 text-xs font-extrabold">
                {detailCard.kind === 'bank_transfer_list' ? (
                  <>
                    <ArrowLeftRight className="w-4 h-4 text-amber-700" />
                    <span>转给 {loadDisplayName} 的全部记录</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-4 h-4 text-sky-600" />
                    <span>购买商品与代买记录明细</span>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => setDetailCard(null)}
                className="p-1 rounded-full hover:bg-white/10 text-zinc-500 hover:text-zinc-950"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-2 phone-scroll bg-[#F7F8FA]">
              {detailCard.kind === 'bank_transfer_list' &&
                (detailCard.transferItems || []).map((t) => (
                  <div
                    key={t.id}
                    className="p-2.5 rounded-xl bg-white border border-zinc-200 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-zinc-900 truncate">
                        {t.title}
                      </span>
                      <span className="text-xs font-extrabold tabular-nums text-rose-600 shrink-0">
                        -¥{t.amount.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[10.5px] text-zinc-500">
                      <span className="truncate">{t.subtitle}</span>
                      <span className="tabular-nums shrink-0">{formatFullDateTime(t.timestamp)}</span>
                    </div>
                  </div>
                ))}

              {detailCard.kind === 'bank_purchase_list' &&
                (detailCard.purchaseItems || []).map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-xl bg-white border border-zinc-200 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-zinc-900 truncate">
                        {item.title}
                      </span>
                      <span className="text-xs font-extrabold tabular-nums text-zinc-900 shrink-0">
                        -¥{item.amount.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[10.5px] text-zinc-500">
                      <span className="px-1.5 py-0.5 rounded bg-zinc-200 text-zinc-800 font-bold">
                        {item.categoryLabel}
                      </span>
                      <span className="tabular-nums shrink-0">{formatFullDateTime(item.timestamp)}</span>
                    </div>
                    {item.subtitle && (
                      <div className="text-[10.5px] text-zinc-500 truncate">{item.subtitle}</div>
                    )}
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Currency Switch Popup ("更改货币") */}
      {showCurrencyModal && (
        <div
          onClick={() => !currencyLoading && setShowCurrencyModal(false)}
          className="absolute inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[330px] max-h-[84%] flex flex-col rounded-[26px] bg-white border border-zinc-200 shadow-2xl overflow-hidden animate-bubble-pop text-zinc-900"
          >
            <div className="px-4 py-3 border-b border-zinc-200 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-1.5 text-sm font-extrabold">
                <Globe className="w-4 h-4 text-zinc-700" />
                <span>更改货币</span>
              </div>
              <button
                type="button"
                onClick={() => setShowCurrencyModal(false)}
                className="p-1 text-zinc-400 hover:text-zinc-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 space-y-3 overflow-y-auto phone-scroll">
              {/* Top country search */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={currencySearch}
                  onChange={(e) => {
                    setCurrencyError('');
                    setCurrencySearch(e.target.value);
                  }}
                  placeholder="搜索国家或地区…"
                  className="w-full h-9 pl-8 pr-3 rounded-xl bg-zinc-100 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-500"
                />
              </div>

              {/* Quick filtered country list */}
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto phone-scroll">
                {COUNTRY_CURRENCY_CATALOG.filter((c) => {
                  const q = currencySearch.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    c.countryName.toLowerCase().includes(q) ||
                    c.code.toLowerCase().includes(q) ||
                    c.aliases.some((a) => a.toLowerCase().includes(q))
                  );
                }).map((c) => (
                  <button
                    key={c.countryName}
                    type="button"
                    disabled={currencyLoading}
                    onClick={() => {
                      setManualCountryInput(c.countryName);
                      void applyCountryCurrencySwitch(c);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                      currencyConfig?.countryName === c.countryName
                        ? 'bg-zinc-900 text-white border-zinc-900'
                        : 'bg-zinc-50 hover:bg-zinc-100 text-zinc-800 border-zinc-200'
                    }`}
                  >
                    {c.countryName} · {c.code}
                  </button>
                ))}
              </div>

              {/* Centered manual country entry */}
              <div className="rounded-2xl bg-zinc-50 border border-zinc-200 p-3.5 space-y-2 text-center">
                <div className="text-[11px] font-bold text-zinc-500">或直接输入国家 / 地区</div>
                <input
                  type="text"
                  value={manualCountryInput}
                  onChange={(e) => {
                    setCurrencyError('');
                    setManualCountryInput(e.target.value);
                  }}
                  placeholder="例如：日本 / 韩国 / 美国 / 英国"
                  className="w-full h-10 px-3 rounded-xl bg-white border border-zinc-300 text-sm font-bold text-center text-zinc-900 focus:outline-none focus:border-zinc-900"
                />
                {currencyError && (
                  <p className="text-[11px] text-rose-600 font-semibold leading-snug">
                    {currencyError}
                  </p>
                )}
                <button
                  type="button"
                  disabled={currencyLoading || (!manualCountryInput.trim() && !currencySearch.trim())}
                  onClick={() => void applyCountryCurrencySwitch()}
                  className="w-full h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
                >
                  {currencyLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>按实时汇率更换货币</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Two-Country FX Converter Modal ("货币换算") */}
      {showFxModal && (
        <div
          onClick={() => setShowFxModal(false)}
          className="absolute inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[330px] rounded-[26px] bg-white border border-zinc-200 p-4 shadow-2xl space-y-3.5 animate-bubble-pop text-zinc-900"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-sm font-extrabold">
                <ArrowLeftRight className="w-4 h-4 text-zinc-700" />
                <span>实时货币换算</span>
              </div>
              <button
                type="button"
                onClick={() => setShowFxModal(false)}
                className="p-1 text-zinc-400 hover:text-zinc-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {fxLoading ? (
              <div className="py-8 flex flex-col items-center gap-2 text-xs text-zinc-500">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>正在获取实时汇率…</span>
              </div>
            ) : !fxRates ? (
              <div className="py-6 text-center space-y-2">
                <p className="text-xs text-rose-600">暂无法取得实时汇率</p>
                <button
                  type="button"
                  onClick={() => void openFxConverterModal()}
                  className="px-3 py-1.5 rounded-xl bg-zinc-900 text-white text-xs font-bold"
                >
                  重新加载
                </button>
              </div>
            ) : (
              (() => {
                const uniqueCountries = COUNTRY_CURRENCY_CATALOG.filter(
                  (c, idx, arr) => arr.findIndex((x) => x.code === c.code) === idx
                );
                const rFrom = fxRates[fxFromCode] || 1;
                const rTo = fxRates[fxToCode] || 1;
                const amt = Math.max(0, parseFloat(fxAmountInput || '0') || 0);
                const converted = (amt / rFrom) * rTo;
                const toEntry = uniqueCountries.find((c) => c.code === fxToCode);
                return (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10.5px] font-bold text-zinc-500">国家 / 币种 A</label>
                        <select
                          value={fxFromCode}
                          onChange={(e) => setFxFromCode(e.target.value)}
                          className="w-full h-9 mt-1 px-2 rounded-xl bg-zinc-100 border border-zinc-200 text-xs font-bold text-zinc-900"
                        >
                          {uniqueCountries.map((c) => (
                            <option key={`from_${c.code}`} value={c.code}>
                              {c.countryName} ({c.code})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[10.5px] font-bold text-zinc-500">国家 / 币种 B</label>
                        <select
                          value={fxToCode}
                          onChange={(e) => setFxToCode(e.target.value)}
                          className="w-full h-9 mt-1 px-2 rounded-xl bg-zinc-100 border border-zinc-200 text-xs font-bold text-zinc-900"
                        >
                          {uniqueCountries.map((c) => (
                            <option key={`to_${c.code}`} value={c.code}>
                              {c.countryName} ({c.code})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="text-[10.5px] font-bold text-zinc-500">输入金额 ({fxFromCode})</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={fxAmountInput}
                        onChange={(e) => setFxAmountInput(e.target.value)}
                        className="w-full h-10 mt-1 px-3 rounded-xl bg-zinc-100 border border-zinc-200 text-sm font-extrabold tabular-nums text-zinc-900"
                      />
                    </div>

                    <div className="rounded-2xl bg-zinc-900 text-white p-3.5 text-center space-y-1">
                      <div className="text-[10.5px] text-zinc-400">实时换算结果</div>
                      <div className="text-xl font-black tabular-nums">
                        {toEntry?.symbol || ''}
                        {converted.toFixed(fxToCode === 'JPY' || fxToCode === 'KRW' ? 0 : 2)}{' '}
                        <span className="text-xs font-bold text-zinc-300">{fxToCode}</span>
                      </div>
                      <div className="text-[10px] text-zinc-400 tabular-nums">
                        1 {fxFromCode} ≈ {(rTo / rFrom).toFixed(4)} {fxToCode}
                        {fxUpdatedAt ? ` · ${fxUpdatedAt.slice(0, 16)}` : ''}
                      </div>
                    </div>
                  </div>
                );
              })()
            )}
          </div>
        </div>
      )}
      {/* Secondary Card Application Modal ("办理副卡" - stays open on outside click) */}
      {showSecondaryModal && (
        <div
          className="absolute inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-2.5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[368px] max-h-[93%] flex flex-col rounded-[28px] bg-white border border-zinc-200 shadow-2xl overflow-hidden animate-bubble-pop text-zinc-900"
          >
            <div className="px-4 py-3 border-b border-zinc-200 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-1.5 text-sm font-extrabold">
                <CreditCard className="w-4 h-4 text-zinc-700" />
                <span>银行客服 · 办理副卡</span>
              </div>
              <button
                type="button"
                onClick={() => setShowSecondaryModal(false)}
                className="p-1 text-zinc-400 hover:text-zinc-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 phone-scroll">
              <div>
                <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                  副卡添加金额（元）
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  value={secAmountStr}
                  onChange={(e) => {
                    setSecError('');
                    setSecAmountStr(e.target.value);
                  }}
                  placeholder="请输入副卡添加金额"
                  className="w-full h-9 px-3 rounded-xl bg-zinc-100 border border-zinc-200 text-xs font-bold text-zinc-900 tabular-nums focus:outline-none focus:border-zinc-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                  办理人名字
                </label>
                <input
                  type="text"
                  maxLength={20}
                  value={secHolderName}
                  onChange={(e) => {
                    setSecError('');
                    setSecHolderName(e.target.value);
                  }}
                  placeholder="请输入办理人姓名"
                  className="w-full h-9 px-3 rounded-xl bg-zinc-100 border border-zinc-200 text-xs font-semibold text-zinc-900 focus:outline-none focus:border-zinc-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                  卡片颜色
                </label>
                <input
                  type="text"
                  maxLength={12}
                  value={secCardColor}
                  onChange={(e) => {
                    setSecError('');
                    setSecCardColor(e.target.value);
                  }}
                  placeholder="填写卡片颜色（如：经典灰）"
                  className="w-full h-9 px-3 rounded-xl bg-zinc-100 border border-zinc-200 text-xs font-semibold text-zinc-900 focus:outline-none focus:border-zinc-500"
                />
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {['经典灰', '浅雾灰', '银灰色', '炭灰'].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setSecCardColor(c)}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition-colors ${
                        secCardColor === c
                          ? 'bg-zinc-900 text-white border-zinc-900'
                          : 'bg-zinc-100 text-zinc-600 border-zinc-200 hover:bg-zinc-200'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                  电话
                </label>
                <input
                  type="tel"
                  maxLength={18}
                  value={secPhone}
                  onChange={(e) => {
                    setSecError('');
                    setSecPhone(e.target.value);
                  }}
                  placeholder="请输入联系电话"
                  className="w-full h-9 px-3 rounded-xl bg-zinc-100 border border-zinc-200 text-xs font-semibold text-zinc-900 tabular-nums focus:outline-none focus:border-zinc-500"
                />
              </div>

              <div className="space-y-1.5 pt-1 border-t border-zinc-100">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-zinc-600">
                    请签名后点击右侧确认办理
                  </span>
                  <button
                    type="button"
                    onClick={clearSigCanvas}
                    className="px-2 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-[10.5px] font-bold text-zinc-600 inline-flex items-center gap-1"
                  >
                    <Eraser className="w-3 h-3" />
                    <span>重写</span>
                  </button>
                </div>

                {/* 16:9 Electronic Signature Pad + Adjacent Checkmark Button (matches Contacts receipt) */}
                <div className="flex items-stretch gap-2.5">
                  <div className="flex-1 aspect-video rounded-xl border-2 border-dashed border-zinc-300 bg-white overflow-hidden relative touch-none">
                    <canvas
                      ref={sigCanvasRef}
                      width={480}
                      height={270}
                      onPointerDown={(e) => {
                        e.currentTarget.setPointerCapture(e.pointerId);
                        isDrawingSigRef.current = true;
                        const canvas = sigCanvasRef.current;
                        const ctx = canvas?.getContext('2d');
                        if (!canvas || !ctx) return;
                        const { x, y } = getSigCanvasPoint(e);
                        ctx.beginPath();
                        ctx.moveTo(x, y);
                        ctx.lineTo(x + 0.1, y + 0.1);
                        ctx.stroke();
                        setHasSigStroke(true);
                        setSecError('');
                      }}
                      onPointerMove={(e) => {
                        if (!isDrawingSigRef.current) return;
                        const canvas = sigCanvasRef.current;
                        const ctx = canvas?.getContext('2d');
                        if (!canvas || !ctx) return;
                        const { x, y } = getSigCanvasPoint(e);
                        ctx.lineTo(x, y);
                        ctx.stroke();
                      }}
                      onPointerUp={() => {
                        isDrawingSigRef.current = false;
                      }}
                      onPointerCancel={() => {
                        isDrawingSigRef.current = false;
                      }}
                      className="w-full h-full block cursor-crosshair"
                    />
                    {!hasSigStroke && (
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[11px] text-zinc-400">
                        在此处签下您的名字
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={!hasSigStroke}
                    onClick={handleSubmitSecondaryCard}
                    aria-label="确认办理副卡"
                    title="签名完成后点击打勾确认办理"
                    className="w-12 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:bg-zinc-200 disabled:text-zinc-400 text-white flex flex-col items-center justify-center gap-1 shrink-0 transition-colors shadow-xs"
                  >
                    <Check className="w-5 h-5" />
                    <span className="text-[10px] font-bold leading-none">办理</span>
                  </button>
                </div>
              </div>

              {secError && (
                <div className="px-2.5 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-600">
                  {secError}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
