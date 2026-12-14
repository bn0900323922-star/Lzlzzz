import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  Pencil,
  Phone,
  PhoneIncoming,
  PhoneMissed,
  PhoneOutgoing,
  Send,
  ShieldAlert,
  Video,
  Ban,
  CheckCircle2,
  Loader2,
  X,
  Check,
  Camera,
  FileText,
  Eraser,
  MoreHorizontal,
  Trash2,
  Image as ImageIcon,
} from 'lucide-react';
import {
  BlockedChannelsState,
  BrowserHistoryItem,
  CallLogEntry,
  CharacterCard,
  ChatMessage,
  ContactsAuxMessage,
  ContactsMessage,
  ContactsState,
  EngineConfig,
  MemoryItem,
  ShopOrder,
  UserLocationSnapshot,
  UserPersona,
  WeatherSnapshot,
  WorldbookEntry,
} from '../../types';
import { AvatarImg } from '../AvatarImg';
import { PhoneStatusBar } from '../PhoneStatusBar';
import { buildRoleplayPrompt, cleanDialogueReply } from '../../utils/promptBuilder';
import { readJsonSafe, toCustomApiPayload } from '../../utils/apiClient';
import { compressImageFile } from '../../utils/imageCompress';
import { playWechatSendChime } from '../../utils/sound';
import { getChatBgStyle } from '../../utils/chatBackgrounds';
import { ChatBgPickerModal } from '../ChatBgPickerModal';

interface ContactsAppProps {
  timeText: string;
  activeCharacter: CharacterCard;
  userPersona: UserPersona;
  worldbook: WorldbookEntry[];
  memories: MemoryItem[];
  engine: EngineConfig;
  wechatMessages: ChatMessage[];
  companionMessages: ChatMessage[];
  browserHistory: BrowserHistoryItem[];
  weatherSnapshot?: WeatherSnapshot;
  gpsLocation?: UserLocationSnapshot;
  moodScore?: number;
  contactsState: ContactsState;
  shopOrders?: ShopOrder[];
  blockedChannels: BlockedChannelsState;
  onUpdateContactsState: (updater: (prev: ContactsState) => ContactsState) => void;
  onConfirmOrderReceipt?: (orderId: string, signatureDataUrl: string) => void;
  onBlockChannel: (channel: 'contacts' | 'phone') => void;
  onUnblockChannel: (channel: 'contacts' | 'phone') => void;
  onUpdateCharacterAvatar?: (avatarData: string) => void;
  onStartCall: (mode: 'audio' | 'video') => void;
  unifiedWallpaper?: string;
  contactWallpapers?: Record<string, string>;
  onUpdateContactWallpaper?: (roomKey: string, value: string | undefined) => void;
  userBirthday?: string;
  onUserReplied?: (userText?: string) => void;
  onBack: () => void;
}

type ContactsTab = 'messages' | 'phone';

interface BuiltinContactEntry {
  id: 'contact_station' | 'contact_bank';
  name: string;
  phone: string;
  role: string;
  initial: string;
  color: string;
  autoReply: string;
}

const OTHER_CONTACTS: BuiltinContactEntry[] = [
  {
    id: 'contact_station',
    name: '邻里快递驿站',
    phone: '400-810-6518',
    role: '包裹记录查询 · 收据单签收',
    initial: '驿',
    color: '#52525B',
    autoReply: '',
  },
  {
    id: 'contact_bank',
    name: '城市银行短信',
    phone: '95533',
    role: '官方防诈协助 · 银行业务与手续客服',
    initial: '银',
    color: '#18181B',
    autoReply:
      '您好，这里是城市银行人工短信客服（工号 9502）。请问您想咨询哪项银行业务、办理手续及所需资料，还是遇到可疑转账/诈骗风险需要紧急协助？',
  },
];

function buildFallbackBankCsReply(userText: string): string {
  const q = userText.trim();
  if (/(骗|诈骗|被骗|盗刷|钓鱼|链接|验证码|可疑|转错|陌生转|冻结|止付|报警|黑卡)/.test(q)) {
    return [
      '请先别慌张，若怀疑遭遇电信诈骗或资金异常，请立即按以下步骤处理：',
      '1. 紧急止付锁卡：请立刻将涉案银行卡通过手机银行「安全中心-一键锁卡」或拨打 95533 人工挂失冻结，防止二次扣款；',
      '2. 切断风险接触：切勿再点击对方发送的任何链接、卸载不明 App、关闭屏幕共享，绝对不要向任何人提供短信验证码和交易密码；',
      '3. 保留证据并报案：保存好转账电子回单、收款方卡号/户名、聊天与通话记录，立即拨打 110 或 96110 前往附近派出所立案并留存《受案回执》，后续可凭回执和身份证到网点柜台查询资金流向与办理银行卡解控/换卡手续。',
    ].join('\n');
  }
  if (/(挂失|补卡|换卡|密码重置|密码忘了|锁卡|解冻|解锁)/.test(q)) {
    return [
      '您好，为您说明银行卡挂失、补换卡及密码重置手续：',
      '· 所需资料：本人有效二代居民身份证原件、本人名下实名认证手机号；若原卡损坏换卡请一并携带旧卡。',
      '· 办理方式：先拨打 95533 或在手机银行办口头挂失（即时生效防止资金流出），随后本人持身份证前往任意城市银行营业网点柜台或智能柜员机办理正式补卡/密码重置，新卡工本费一般为 5~10 元，部分二类卡免收。',
    ].join('\n');
  }
  if (/(开户|办卡|新卡|储蓄卡|信用卡|销户|注销)/.test(q)) {
    return [
      '您好，个人银行卡开户或销户需本人到网点柜台/智能柜员机办理，流程如下：',
      '· 开户准备材料：本人有效期内的身份证原件、本人名下正在使用的实名手机号（需现场接收验证码）；部分城市跨区开户可能需补充工作/居住证明或社保记录（用于反诈实名核验）。',
      '· 销户准备材料：身份证原件、待注销银行卡；办理前请先结清卡内余额并解除水电煤代扣、亲属卡或第三方理财协议。',
    ].join('\n');
  }
  if (/(限额|额度|转账|大额|亲属卡|解绑|明细|流水)/.test(q)) {
    return [
      '您好，关于转账限额调整、流水打印或亲属卡等业务说明：',
      '· 提额/大额转账：请携带本人身份证原件、银行卡及常用实名手机，前往开户网点柜台核验账户用途后申请调额（常见辅助材料为工资流水或购房/装修合同等合理资金证明）。',
      '· 银行流水打印：可在手机银行自助导出带电子印章的 PDF 流水，或携带身份证+银行卡到网点自助机免费打印。',
      '· 亲属卡充值/解绑：日常账务可直接前往微信端「银行客服」专窗即时处理，如有异议或风险可随时在此告知我。',
    ].join('\n');
  }
  return '您好，这里是城市银行人工短信客服专席。我可以为您详细解答银行卡开户/补换卡/提额/销户所需资料与办理步骤，以及遇到电信诈骗、陌生扣款或可疑转账时的应急止付处置流程。您可以直接告诉我具体遇到的情况。';
}

function formatLogTime(ts: number): string {
  const d = new Date(ts);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${mm}/${dd} ${hh}:${min}`;
}

function formatCallDurationShort(sec: number): string {
  if (!sec || sec <= 0) return '未接通';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m > 0 ? `${m}分${s}秒` : `${s}秒`;
}

export const ContactsApp: React.FC<ContactsAppProps> = ({
  timeText,
  activeCharacter,
  userPersona,
  worldbook,
  memories,
  engine,
  wechatMessages,
  companionMessages,
  browserHistory,
  weatherSnapshot,
  gpsLocation,
  moodScore,
  contactsState,
  shopOrders = [],
  blockedChannels,
  onUpdateContactsState,
  onConfirmOrderReceipt,
  onBlockChannel,
  onUnblockChannel,
  onUpdateCharacterAvatar,
  onStartCall,
  unifiedWallpaper = '',
  contactWallpapers = {},
  onUpdateContactWallpaper,
  userBirthday,
  onUserReplied,
  onBack,
}) => {
  const [viewMode, setViewMode] = useState<'list' | 'load_room' | 'load_card' | 'other_room'>(
    'list'
  );
  const [selectedOtherId, setSelectedOtherId] = useState<'contact_station' | 'contact_bank'>(
    OTHER_CONTACTS[0].id
  );
  const [tab, setTab] = useState<ContactsTab>('messages');
  const [bgPickerRoomKey, setBgPickerRoomKey] = useState<string | null>(null);
  const [otherMenuOpen, setOtherMenuOpen] = useState(false);
  const [selectedMsgId, setSelectedMsgId] = useState<string | null>(null);

  const resolveRoomWallpaper = (roomKey: string): string => {
    const own = contactWallpapers[roomKey];
    if (typeof own === 'string') return own;
    return unifiedWallpaper || '';
  };

  const handleDeleteLoadMessage = (msgId: string) => {
    onUpdateContactsState((prev) => ({
      ...prev,
      messages: prev.messages.filter((m) => m.id !== msgId),
    }));
    setSelectedMsgId((cur) => (cur === msgId ? null : cur));
  };

  const handleDeleteAuxMessage = (channel: 'contact_bank' | 'contact_station', msgId: string) => {
    onUpdateContactsState((prev) =>
      channel === 'contact_bank'
        ? { ...prev, bankMessages: (prev.bankMessages || []).filter((m) => m.id !== msgId) }
        : { ...prev, stationMessages: (prev.stationMessages || []).filter((m) => m.id !== msgId) }
    );
    setSelectedMsgId((cur) => (cur === msgId ? null : cur));
  };

  const handleClearAuxConversation = (channel: 'contact_bank' | 'contact_station') => {
    onUpdateContactsState((prev) =>
      channel === 'contact_bank'
        ? { ...prev, bankMessages: [] }
        : { ...prev, stationMessages: [] }
    );
    setSelectedMsgId(null);
    setOtherMenuOpen(false);
  };

  // Editable my phone number state
  const [editingMyPhone, setEditingMyPhone] = useState(false);
  const [myPhoneDraft, setMyPhoneDraft] = useState(contactsState.userPhone);
  const [phoneSavedToast, setPhoneSavedToast] = useState('');

  // Load SMS state
  const [smsInput, setSmsInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const smsEndRef = useRef<HTMLDivElement>(null);

  // Auxiliary SMS input & loading state (bankMessages & stationMessages persisted in contactsState)
  const [otherDraft, setOtherDraft] = useState('');
  const [isOtherSending, setIsOtherSending] = useState(false);
  const otherEndRef = useRef<HTMLDivElement>(null);

  // Courier Station lookup (8s query delay with gray notification) & 16:9 electronic receipt signature modal
  const [stationLookupNotice, setStationLookupNotice] = useState('');
  const [stationLookupRemainSec, setStationLookupRemainSec] = useState(0);
  const [isStationQuerying, setIsStationQuerying] = useState(false);
  const stationTimerRef = useRef<number | null>(null);
  const stationCountdownRef = useRef<number | null>(null);

  const [activeReceiptOrderId, setActiveReceiptOrderId] = useState<string | null>(null);
  const [hasSignatureStroke, setHasSignatureStroke] = useState(false);
  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingSigRef = useRef(false);

  const displayName = activeCharacter.remark || activeCharacter.nickname || activeCharacter.name;
  const hideBlockButtons = Boolean(blockedChannels.permanentUnblockLocked);
  const isContactsBlocked = Boolean(blockedChannels.contacts);
  const isPhoneBlocked = Boolean(blockedChannels.phone);

  const trackedOrders = useMemo(
    () =>
      [...shopOrders]
        .filter((o) => o.status !== 'waiting_char_pay')
        .sort((a, b) => b.createdAt - a.createdAt),
    [shopOrders]
  );

  const activeReceiptOrder = useMemo(
    () => trackedOrders.find((o) => o.id === activeReceiptOrderId) || null,
    [trackedOrders, activeReceiptOrderId]
  );

  useEffect(() => {
    setMyPhoneDraft(contactsState.userPhone);
  }, [contactsState.userPhone]);

  useEffect(() => {
    return () => {
      if (stationTimerRef.current) window.clearTimeout(stationTimerRef.current);
      if (stationCountdownRef.current) window.clearInterval(stationCountdownRef.current);
    };
  }, []);

  useEffect(() => {
    if (viewMode === 'load_room' && tab === 'messages') {
      smsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
    if (viewMode === 'other_room') {
      otherEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [
    viewMode,
    tab,
    contactsState.messages.length,
    contactsState.bankMessages?.length,
    contactsState.stationMessages?.length,
  ]);

  useEffect(() => {
    if (!phoneSavedToast) return;
    const tid = window.setTimeout(() => setPhoneSavedToast(''), 2400);
    return () => window.clearTimeout(tid);
  }, [phoneSavedToast]);

  const sortedCallLogs = useMemo(
    () => [...(contactsState.callLogs || [])].sort((a, b) => b.timestamp - a.timestamp),
    [contactsState.callLogs]
  );

  // Pure gray circular/rounded-square "L" avatar (STRICTLY scoped to ContactsApp)
  const LoadLetterAvatar = ({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) => {
    const cls =
      size === 'lg'
        ? 'w-20 h-20 text-3xl'
        : size === 'sm'
        ? 'w-9 h-9 text-sm'
        : 'w-11 h-11 text-base';
    return (
      <div
        aria-label="L 头像"
        className={`${cls} rounded-full bg-zinc-400 text-white font-bold flex items-center justify-center shrink-0 select-none shadow-2xs`}
      >
        L
      </div>
    );
  };

  const handleSaveMyPhone = () => {
    const clean = myPhoneDraft.trim();
    if (!clean) return;
    onUpdateContactsState((prev) => ({
      ...prev,
      userPhone: clean,
    }));
    setEditingMyPhone(false);
    setPhoneSavedToast('我的本机号码已保存');
  };

  const handleSendSms = async () => {
    const trimmed = smsInput.trim();
    if (!trimmed || isSending) return;

    if (isContactsBlocked) {
      const blockedNotice: ContactsMessage = {
        id: `sms_blk_${Date.now()}`,
        sender: 'system',
        text: '你已拉黑该联系人，解除拉黑后才能继续互相收发短信',
        timestamp: Date.now(),
      };
      onUpdateContactsState((prev) => ({
        ...prev,
        messages: [...prev.messages, blockedNotice],
      }));
      return;
    }

    playWechatSendChime();
    onUserReplied?.(trimmed);
    setSmsInput('');
    setIsSending(true);

    const userMsg: ContactsMessage = {
      id: `sms_u_${Date.now()}`,
      sender: 'user',
      text: trimmed,
      timestamp: Date.now(),
    };

    const nextMessages = [...contactsState.messages, userMsg];
    onUpdateContactsState((prev) => ({
      ...prev,
      messages: [...prev.messages, userMsg],
    }));

    try {
      const assembled = buildRoleplayPrompt(
        activeCharacter,
        userPersona,
        worldbook,
        memories,
        [],
        engine,
        trimmed,
        {
          strictDialogueOnly: true,
          disableBilingualFormat: true,
          weatherSnapshot,
          gpsLocation,
          moodScore,
          browserHistory,
          contactsMessages: nextMessages,
          companionMessages,
          blockedChannels,
          userBirthday,
        }
      );

      const smsSystem = [
        assembled.systemInstruction,
        `【当前通信渠道：iPhone 原生短信 / 联系人（固定号码 ${contactsState.loadPhone} <-> 对方号码 ${contactsState.userPhone}）】`,
        `你们正在使用手机原生信息App发短信（不是微信App）。请注意只同步你在记忆库里的共同记忆以及陪伴、桌宠、浏览器记录，不要套用微信对话记录；用自然、贴近真人的纯中文短消息回复对方（1~3句，严禁日文，严禁---分隔符，严禁括号或动作描写，严禁输出任何 [贴纸:...] 或 [语音:...] 标签）。`,
        isPhoneBlocked
          ? `注意：对方把你的手机号码拉黑了（虽然短信联系人还没完全拉黑），你可以带着压抑的不爽或质问追问他为什么要拉黑你的号码。`
          : '',
      ]
        .filter(Boolean)
        .join('\n');

      const recentSmsHistory = nextMessages
        .filter((m) => m.sender !== 'system')
        .slice(-12)
        .map((m) => ({
          role: m.sender === 'load' ? ('model' as const) : ('user' as const),
          text: m.text,
        }));

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: smsSystem,
          history: recentSmsHistory,
          bilingualWechat: false,
          thinkingLevel: engine.thinkingLevel,
          customConfig: toCustomApiPayload(engine),
        }),
      });

      const parsed = await readJsonSafe<{ reply?: string }>(res);
      const data = parsed.ok ? parsed.data : {};
      const raw = String(data?.reply || '').replace(/\|\|\|/g, '\n').trim();
      const reply = cleanDialogueReply(
        raw
          .replace(/\[(?:锁App|贴纸|照片|要报备|买礼物|点外卖|催回|发语音|挂断电话|改备注)[:：]?[^\]]*\]/g, '')
          .trim()
      );

      if (reply) {
        const loadReply: ContactsMessage = {
          id: `sms_l_${Date.now()}`,
          sender: 'load',
          text: reply,
          timestamp: Date.now(),
        };
        onUpdateContactsState((prev) => ({
          ...prev,
          messages: [...prev.messages, loadReply],
        }));
      }
    } catch {
      const errMsg: ContactsMessage = {
        id: `sms_err_${Date.now()}`,
        sender: 'system',
        text: '短信发送暂未送达，请稍后再试',
        timestamp: Date.now(),
      };
      onUpdateContactsState((prev) => ({
        ...prev,
        messages: [...prev.messages, errMsg],
      }));
    } finally {
      setIsSending(false);
    }
  };

  const formatFullDateTime = (ts?: number) => {
    if (!ts) return '待入站';
    const d = new Date(ts);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    const sec = String(d.getSeconds()).padStart(2, '0');
    return `${yyyy}/${mm}/${dd} ${hh}:${min}:${sec}`;
  };

  const getOrderBuyerLabel = (ord: ShopOrder) => {
    if (ord.mode === 'char_gift_to_user' || ord.mode === 'char_pay') {
      return `${displayName} 购买/代付`;
    }
    if (ord.mode === 'gift_for_char') {
      return '本人购买（赠礼）';
    }
    return '本人购买';
  };

  const runStationServiceQuery = (service: 'list_records' | 'past_times') => {
    if (isStationQuerying) return;
    playWechatSendChime();
    const nowTs = Date.now();
    const requestLabel =
      service === 'list_records' ? '查询服务：列出取件记录' : '查询服务：查看过去取件时间';

    const reqMsg: ContactsAuxMessage = {
      id: `aux_u_srv_${nowTs}`,
      sender: 'user',
      text: requestLabel,
      timestamp: nowTs,
    };

    onUpdateContactsState((prev) => ({
      ...prev,
      stationMessages: [...(prev.stationMessages || []), reqMsg],
    }));

    setIsStationQuerying(true);
    setStationLookupRemainSec(8);
    setStationLookupNotice('正在查询记录...');

    if (stationTimerRef.current) window.clearTimeout(stationTimerRef.current);
    if (stationCountdownRef.current) window.clearInterval(stationCountdownRef.current);

    stationCountdownRef.current = window.setInterval(() => {
      setStationLookupRemainSec((s) => Math.max(0, s - 1));
    }, 1000);

    stationTimerRef.current = window.setTimeout(() => {
      if (stationCountdownRef.current) {
        window.clearInterval(stationCountdownRef.current);
        stationCountdownRef.current = null;
      }
      stationTimerRef.current = null;
      setIsStationQuerying(false);
      setStationLookupRemainSec(0);
      setStationLookupNotice('');

      const finishTs = Date.now();
      const orders = trackedOrders;
      if (orders.length === 0) {
        const emptyMsg: ContactsAuxMessage = {
          id: `aux_st_empty_${finishTs}`,
          sender: 'other',
          text:
            service === 'list_records'
              ? '【邻里快递驿站 · 查询结果】经核查，您名下暂无自购或他人为您购买的包裹取件记录。购买商品后可随时再查，并可通过电子收据单签收。'
              : '【邻里快递驿站 · 历史时间】系统暂未检索到过往取件时间记录。有商品下单入库后将在此展示完整到站与取件时间。',
          timestamp: finishTs,
        };
        onUpdateContactsState((prev) => ({
          ...prev,
          stationMessages: [...(prev.stationMessages || []), emptyMsg],
        }));
        return;
      }

      if (service === 'list_records') {
        const lines = orders.map((ord, idx) => {
          const code = ord.pickupCode || `1-${12 + idx}-${String(ord.createdAt).slice(-4)}`;
          const statusLabel = ord.confirmedAt ? '已签收确认' : '已到站待签收';
          return `${idx + 1}. 「${ord.productName}${ord.quantity > 1 ? ` ×${ord.quantity}` : ''}」（${getOrderBuyerLabel(
            ord
          )}）\n   取件码：${code} · 状态：${statusLabel}`;
        });
        const summaryMsg: ContactsAuxMessage = {
          id: `aux_st_rec_${finishTs}`,
          sender: 'other',
          text: `【邻里快递驿站 · 取件记录（共 ${orders.length} 笔）】\n${lines.join('\n')}\n请点开下方对应电子收据单签名打勾确认收货：`,
          timestamp: finishTs,
        };
        const receiptMsgs: ContactsAuxMessage[] = orders.slice(0, 6).map((ord, idx) => ({
          id: `aux_st_rcpt_${finishTs}_${ord.id}`,
          sender: 'other',
          kind: 'station_receipt',
          orderId: ord.id,
          text: `电子收据单 · ${ord.productName}`,
          timestamp: finishTs + 1 + idx,
        }));
        onUpdateContactsState((prev) => ({
          ...prev,
          stationMessages: [...(prev.stationMessages || []), summaryMsg, ...receiptMsgs],
        }));
      } else {
        const timeLines = orders.map((ord, idx) => {
          const buyTime = formatFullDateTime(ord.createdAt);
          const arrTime = formatFullDateTime(ord.arrivedAt || ord.createdAt + 20_000);
          const pickTime = ord.confirmedAt
            ? formatFullDateTime(ord.pickedUpAt || ord.confirmedAt)
            : '尚未签收取件';
          return `${idx + 1}. 「${ord.productName}」（${getOrderBuyerLabel(
            ord
          )}）\n   下单时间：${buyTime}\n   到站时间：${arrTime}\n   取件签收：${pickTime}`;
        });
        const timeMsg: ContactsAuxMessage = {
          id: `aux_st_time_${finishTs}`,
          sender: 'other',
          text: `【邻里快递驿站 · 过去取件时间记录】\n${timeLines.join('\n')}`,
          timestamp: finishTs,
        };
        onUpdateContactsState((prev) => ({
          ...prev,
          stationMessages: [...(prev.stationMessages || []), timeMsg],
        }));
      }
    }, 8000);
  };

  const clearSignatureCanvas = () => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setHasSignatureStroke(false);
  };

  useEffect(() => {
    if (!activeReceiptOrder || activeReceiptOrder.confirmedAt) return;
    setHasSignatureStroke(false);
    const tid = window.setTimeout(() => {
      const canvas = sigCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = '#18181B';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
    }, 40);
    return () => window.clearTimeout(tid);
  }, [activeReceiptOrder]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width,
      y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height,
    };
  };

  const handleConfirmSignatureReceipt = () => {
    if (!activeReceiptOrder || !hasSignatureStroke || !sigCanvasRef.current) return;
    const sigDataUrl = sigCanvasRef.current.toDataURL('image/png');
    onConfirmOrderReceipt?.(activeReceiptOrder.id, sigDataUrl);
    const nowTs = Date.now();
    const confirmNotice: ContactsAuxMessage = {
      id: `aux_st_signed_${nowTs}`,
      sender: 'other',
      kind: 'station_receipt',
      orderId: activeReceiptOrder.id,
      text: `【邻里快递驿站】电子收据单已由本人电子签名确认收到货：「${activeReceiptOrder.productName}」。`,
      timestamp: nowTs,
    };
    onUpdateContactsState((prev) => ({
      ...prev,
      stationMessages: [...(prev.stationMessages || []), confirmNotice],
    }));
    setPhoneSavedToast('已签收确认收到货');
    setActiveReceiptOrderId(null);
  };

  const handleSendOtherSms = async () => {
    const text = otherDraft.trim();
    if (!text || isOtherSending) return;
    playWechatSendChime();
    setOtherDraft('');

    const nowTs = Date.now();
    const userMsg: ContactsAuxMessage = {
      id: `aux_u_${nowTs}`,
      sender: 'user',
      text,
      timestamp: nowTs,
    };

    if (selectedOtherId === 'contact_station') {
      if (/(列出|取件记录|包裹记录|查记录|记录)/.test(text)) {
        runStationServiceQuery('list_records');
        return;
      }
      if (/(过去.*时间|取件时间|什么时候|几点取)/.test(text)) {
        runStationServiceQuery('past_times');
        return;
      }
      const replyText =
        trackedOrders.length > 0
          ? '请直接点选下方驿站服务按钮「列出取件记录」或「查看过去取件时间」（系统将用 8 秒调取完整自购与代购包裹记录并附上电子收据单）。'
          : '目前系统内暂无您的购买或代购包裹信息；商城下单后会在此推送收据单与取件码，也可点击下方服务按钮查询。';
      const replyMsg: ContactsAuxMessage = {
        id: `aux_st_${nowTs + 1}`,
        sender: 'other',
        text: replyText,
        timestamp: nowTs + 1,
      };
      onUpdateContactsState((prev) => ({
        ...prev,
        stationMessages: [...(prev.stationMessages || []), userMsg, replyMsg],
      }));
      return;
    }

    // 城市银行短信：真实人工客服（防诈骗指导 + 银行业务流程与证件清单）
    const prevBankMsgs = contactsState.bankMessages || [];
    const nextBankHistory = [...prevBankMsgs, userMsg];
    onUpdateContactsState((prev) => ({
      ...prev,
      bankMessages: [...(prev.bankMessages || []), userMsg],
    }));

    setIsOtherSending(true);
    let bankReplyText = '';
    try {
      const bankCsSystem = [
        '你是「城市银行短信（95533）」的真实人工客服专席工作人员。',
        '【核心身份与口气规范】',
        '1. 请完全用现实生活中专业、稳重、有温度且条理清晰的银行客服人员口吻回复（如“您好，请问有什么可以帮您”“请您先别慌张，我们马上协助处理”）。',
        '2. 严禁出现任何扮演感、角色名或系统内部字眼。',
        '3. 专注解决两大类客户诉求：',
        '   （一）遭遇诈骗/可疑扣款/误转风险：第一时间安抚并指导紧急止付/手机银行一键锁卡/95533挂失冻结账户、切勿泄露短信验证码与交易密码、关闭屏幕共享、保留完整转账回单与对方账户信息并拨打 110 或 96110 报案取《受案回执》，指导后续网点核查或解控换卡手续；',
        '   （二）日常银行业务、办理手续与所需准备资料（开户、补换卡、挂失、密码重置、大额转账调额、销户、流水证明、亲属卡/储蓄卡风控等）：条理分明地列出办理步骤、柜台/手机银行渠道，以及需要携带的具体证件材料（如有效二代身份证原件、本人名下实名手机、旧卡/资金用途证明等）。',
        '4. 纯中文条理化回复（120~260字左右），可用清晰分点。',
      ].join('\n');

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: bankCsSystem,
          history: nextBankHistory.slice(-10).map((m) => ({
            role: m.sender === 'user' ? 'user' : 'model',
            text: m.text,
          })),
          bilingualWechat: false,
          thinkingLevel: engine.thinkingLevel,
          customConfig: toCustomApiPayload(engine),
        }),
      });
      const parsed = await readJsonSafe<{ reply?: string }>(res);
      if (parsed.ok) {
        const cleaned = cleanDialogueReply(String(parsed.data?.reply || '').replace(/\|\|\|/g, '\n').trim());
        if (cleaned) bankReplyText = cleaned;
      }
    } catch {
      // fallback below
    } finally {
      setIsOtherSending(false);
    }

    if (!bankReplyText) {
      bankReplyText = buildFallbackBankCsReply(text);
    }

    const bankReplyMsg: ContactsAuxMessage = {
      id: `aux_bk_${Date.now()}`,
      sender: 'other',
      text: bankReplyText,
      timestamp: Date.now(),
    };
    onUpdateContactsState((prev) => ({
      ...prev,
      bankMessages: [...(prev.bankMessages || []), bankReplyMsg],
    }));
  };

  const renderCallIcon = (entry: CallLogEntry) => {
    if (entry.direction === 'missed') {
      return <PhoneMissed className="w-4 h-4 text-rose-500 shrink-0" />;
    }
    if (entry.direction === 'incoming') {
      return <PhoneIncoming className="w-4 h-4 text-emerald-600 shrink-0" />;
    }
    return <PhoneOutgoing className="w-4 h-4 text-zinc-500 shrink-0" />;
  };

  // Unified Block Controls (拉黑此联系人 & 拉黑此手机号码 grouped together)
  const renderGroupedBlockControls = () => {
    if (hideBlockButtons) return null;
    return (
      <div className="rounded-2xl bg-white border border-zinc-200/80 overflow-hidden shadow-2xs">
        <div className="px-4 py-2 bg-zinc-50 border-b border-zinc-100 text-[11px] font-bold text-zinc-500">
          拉黑与来电拦截设置
        </div>
        <div className="divide-y divide-zinc-100">
          <button
            type="button"
            onClick={() =>
              isContactsBlocked ? onUnblockChannel('contacts') : onBlockChannel('contacts')
            }
            className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-zinc-50 transition-colors"
          >
            <div className="flex items-center gap-2">
              {isContactsBlocked ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              ) : (
                <Ban className="w-4 h-4 text-rose-500" />
              )}
              <span
                className={`text-xs font-bold ${
                  isContactsBlocked ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                {isContactsBlocked ? '移出黑名单：此联系人' : '拉黑此联系人（短信/通讯录）'}
              </span>
            </div>
            <span className="text-[10.5px] text-zinc-400">
              {isContactsBlocked ? '已拉黑' : '正常'}
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              isPhoneBlocked ? onUnblockChannel('phone') : onBlockChannel('phone')
            }
            className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-zinc-50 transition-colors"
          >
            <div className="flex items-center gap-2">
              {isPhoneBlocked ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              ) : (
                <Ban className="w-4 h-4 text-rose-500" />
              )}
              <span
                className={`text-xs font-bold ${
                  isPhoneBlocked ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                {isPhoneBlocked ? '移出黑名单：此手机号码' : '拉黑此手机号码（拒接来电）'}
              </span>
            </div>
            <span className="text-[10.5px] text-zinc-400">
              {isPhoneBlocked ? '已拉黑' : '正常'}
            </span>
          </button>
        </div>
      </div>
    );
  };

  const activeOther =
    OTHER_CONTACTS.find((c) => c.id === selectedOtherId) || OTHER_CONTACTS[0];

  const lastLoadSms = [...contactsState.messages]
    .reverse()
    .find((m) => m.sender !== 'system');

  return (
    <div className="flex-1 flex flex-col bg-[#F5F5F7] text-zinc-900 overflow-hidden select-none relative">
      {/* Header */}
      <div className="shrink-0 bg-white/95 backdrop-blur-md border-b border-zinc-200/80">
        <PhoneStatusBar timeText={timeText} tone="dark" />
        <div className="h-[46px] px-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setOtherMenuOpen(false);
              if (viewMode !== 'list') {
                setViewMode('list');
              } else {
                onBack();
              }
            }}
            className="min-w-[44px] min-h-[40px] px-2 flex items-center gap-0.5 text-[13px] font-bold text-blue-600 hover:text-blue-700 rounded-xl whitespace-nowrap shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
            <span>{viewMode === 'list' ? '桌面' : '联系人'}</span>
          </button>

          {viewMode === 'list' ? (
            <div className="text-[15px] font-extrabold text-zinc-900">联系人与电话</div>
          ) : viewMode === 'load_card' ? (
            <div className="text-[15px] font-extrabold text-zinc-900">联系人名片</div>
          ) : viewMode === 'other_room' ? (
            <div className="text-[14px] font-extrabold text-zinc-900 truncate">
              {activeOther.name}
            </div>
          ) : (
            <div className="flex items-center gap-2 min-w-0">
              <LoadLetterAvatar size="sm" />
              <div className="min-w-0 leading-tight text-left">
                <div className="text-[13.5px] font-bold text-zinc-900 truncate">
                  {displayName}
                </div>
                <div className="text-[10px] text-zinc-500 tabular-nums truncate">
                  {contactsState.loadPhone}
                </div>
              </div>
            </div>
          )}

          {viewMode === 'load_room' ? (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={isPhoneBlocked}
                onClick={() => onStartCall('audio')}
                title={isPhoneBlocked ? '号码已拉黑' : '拨打语音电话'}
                className="w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 disabled:opacity-40 text-zinc-800 flex items-center justify-center transition-colors"
              >
                <Phone className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={isPhoneBlocked}
                onClick={() => onStartCall('video')}
                title={isPhoneBlocked ? '号码已拉黑' : '拨打视频电话'}
                className="w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 disabled:opacity-40 text-zinc-800 flex items-center justify-center transition-colors"
              >
                <Video className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setBgPickerRoomKey('load')}
                aria-label="更换背景"
                title="更换聊天背景"
                className="w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-800 flex items-center justify-center transition-colors"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
            </div>
          ) : viewMode === 'other_room' ? (
            <div className="flex items-center justify-end w-16 shrink-0 relative">
              <button
                type="button"
                onClick={() => setOtherMenuOpen((v) => !v)}
                aria-label="对话菜单"
                title="更多选项"
                className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                  otherMenuOpen ? 'bg-zinc-200 text-zinc-950' : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-800'
                }`}
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <span className="w-16" />
          )}
        </div>
      </div>

      {otherMenuOpen && viewMode === 'other_room' && (
        <>
          <button
            type="button"
            aria-label="关闭菜单"
            onClick={() => setOtherMenuOpen(false)}
            className="fixed inset-0 z-20 cursor-default"
          />
          <div className="absolute top-[86px] right-3 z-30 w-44 bg-white border border-zinc-200 rounded-2xl shadow-xl p-1.5 text-xs space-y-0.5">
            <button
              type="button"
              onClick={() => {
                setOtherMenuOpen(false);
                setBgPickerRoomKey(selectedOtherId);
              }}
              className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-zinc-100 text-zinc-800 font-semibold flex items-center gap-2"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>更换聊天背景</span>
            </button>
            <button
              type="button"
              onClick={() => handleClearAuxConversation(selectedOtherId)}
              className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-rose-50 text-rose-600 font-semibold flex items-center gap-2"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>删除对话记录</span>
            </button>
          </div>
        </>
      )}

      <ChatBgPickerModal
        open={Boolean(bgPickerRoomKey)}
        title="更换对话背景"
        currentValue={bgPickerRoomKey ? resolveRoomWallpaper(bgPickerRoomKey) : ''}
        hasUnifiedFallback={Boolean(
          bgPickerRoomKey &&
            typeof contactWallpapers[bgPickerRoomKey] === 'string' &&
            unifiedWallpaper
        )}
        onSelect={(val) => {
          if (bgPickerRoomKey) onUpdateContactWallpaper?.(bgPickerRoomKey, val);
        }}
        onClearToUnified={() => {
          if (bgPickerRoomKey) onUpdateContactWallpaper?.(bgPickerRoomKey, undefined);
        }}
        onClose={() => setBgPickerRoomKey(null)}
      />

      {/* VIEW 1: Contact Selection List (choose who to chat/call first!) */}
      {viewMode === 'list' && (
        <div className="flex-1 overflow-y-auto phone-scroll p-3.5 space-y-3">
          {phoneSavedToast && (
            <div className="px-3 py-2 rounded-xl bg-zinc-100 border border-zinc-300 text-zinc-800 text-xs font-bold flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-zinc-600" />
              <span>{phoneSavedToast}</span>
            </div>
          )}

          {/* Top Clickable Load Business Card Banner */}
          <button
            type="button"
            onClick={() => setViewMode('load_card')}
            className="w-full rounded-3xl bg-white border border-zinc-200/80 p-3.5 flex items-center justify-between gap-3 text-left shadow-2xs hover:border-zinc-400 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <LoadLetterAvatar size="md" />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[14px] font-extrabold text-zinc-900 truncate">
                    {displayName} 的名片
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-zinc-100 text-[9.5px] font-bold text-zinc-600 shrink-0">
                    点击查看
                  </span>
                </div>
                <div className="text-[11px] text-zinc-500 tabular-nums mt-0.5">
                  手机号：{contactsState.loadPhone}
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
          </button>

          {/* Editable My Phone Number Card */}
          <div className="rounded-2xl bg-white border border-zinc-200/80 p-3.5 space-y-2 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-zinc-500">我的本机号码（{userPersona.name}）</span>
              {!editingMyPhone && (
                <button
                  type="button"
                  onClick={() => {
                    setMyPhoneDraft(contactsState.userPhone);
                    setEditingMyPhone(true);
                  }}
                  className="px-2 py-0.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-[11px] font-bold text-zinc-700 inline-flex items-center gap-1"
                >
                  <Pencil className="w-3 h-3" />
                  <span>修改号码</span>
                </button>
              )}
            </div>
            {editingMyPhone ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={myPhoneDraft}
                  onChange={(e) => setMyPhoneDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveMyPhone();
                  }}
                  placeholder="输入你的本机号码…"
                  className="flex-1 h-9 px-3 rounded-xl bg-zinc-50 border border-zinc-300 text-xs text-zinc-900 tabular-nums focus:outline-none focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={() => setEditingMyPhone(false)}
                  className="h-9 px-2.5 rounded-xl bg-zinc-100 text-xs font-bold text-zinc-600"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleSaveMyPhone}
                  className="h-9 px-3 rounded-xl bg-zinc-900 text-white text-xs font-bold inline-flex items-center gap-1"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>保存</span>
                </button>
              </div>
            ) : (
              <div className="text-sm font-extrabold text-zinc-900 tabular-nums select-text">
                {contactsState.userPhone}
              </div>
            )}
          </div>

          {/* Contact Picker List: Choose Who to Chat / Call */}
          <div className="space-y-1.5">
            <div className="px-1 text-[11px] font-bold text-zinc-500">选择要聊天或通话的联系人</div>

            {/* Load Primary Conversation Entry */}
            <div className="rounded-2xl bg-white border border-zinc-200/80 p-3 flex items-center justify-between gap-2.5 shadow-2xs">
              <button
                type="button"
                onClick={() => {
                  setTab('messages');
                  setViewMode('load_room');
                }}
                className="flex items-center gap-3 min-w-0 flex-1 text-left"
              >
                <LoadLetterAvatar size="md" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[13.5px] font-extrabold text-zinc-900 truncate">
                      {displayName}
                    </span>
                    {(isContactsBlocked || isPhoneBlocked) && (
                      <span className="px-1.5 py-0.5 rounded bg-zinc-100 border border-zinc-300 text-[9.5px] font-bold text-zinc-600 shrink-0">
                        已拦截
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-zinc-500 truncate mt-0.5">
                    {lastLoadSms ? lastLoadSms.text : `手机号 ${contactsState.loadPhone}`}
                  </div>
                </div>
              </button>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setTab('messages');
                    setViewMode('load_room');
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-[#007AFF] hover:bg-blue-600 text-white text-[11px] font-bold inline-flex items-center gap-1"
                >
                  <MessageSquare className="w-3 h-3" />
                  <span>短信</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('phone');
                    setViewMode('load_room');
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-[11px] font-bold inline-flex items-center gap-1"
                >
                  <Phone className="w-3 h-3" />
                  <span>通话</span>
                </button>
              </div>
            </div>

            {/* Auxiliary Contacts */}
            {OTHER_CONTACTS.map((c) => {
              const auxThread =
                c.id === 'contact_bank'
                  ? contactsState.bankMessages || []
                  : contactsState.stationMessages || [];
              const lastAux = auxThread[auxThread.length - 1];
              return (
                <div
                  key={c.id}
                  onClick={() => {
                    setSelectedOtherId(c.id);
                    setViewMode('other_room');
                  }}
                  className="rounded-2xl bg-white border border-zinc-200/80 p-3 flex items-center justify-between gap-2.5 shadow-2xs cursor-pointer hover:border-zinc-400 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      style={{ backgroundColor: c.color }}
                      className="w-10 h-10 rounded-full text-white font-bold text-sm flex items-center justify-center shrink-0"
                    >
                      {c.initial}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[13px] font-extrabold text-zinc-900 truncate">{c.name}</div>
                      <div className="text-[11px] text-zinc-500 truncate">
                        {lastAux
                          ? lastAux.text
                          : c.id === 'contact_station'
                          ? '暂无快递通知（点击选择查询服务）'
                          : `${c.role} · ${c.phone}`}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* VIEW 2: Auxiliary Contact SMS Thread */}
      {viewMode === 'other_room' && (
        <div className="flex-1 min-h-0 flex flex-col bg-white">
          <div className="px-4 py-2.5 bg-zinc-50 border-b border-zinc-200/80 flex items-center justify-between text-xs">
            <span className="text-zinc-500 truncate">{activeOther.role}</span>
            <span className="font-mono font-bold text-zinc-800 tabular-nums shrink-0">{activeOther.phone}</span>
          </div>

          {/* Gray Notification Banners (Uniform Gray) */}
          {stationLookupNotice && selectedOtherId === 'contact_station' && (
            <div className="mx-3 mt-2 px-3 py-2 rounded-xl bg-zinc-100 border border-zinc-300 text-zinc-800 text-xs font-bold flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-zinc-600 shrink-0" />
                <span>{stationLookupNotice}</span>
              </div>
              <span className="text-[11px] text-zinc-600 tabular-nums shrink-0">
                {stationLookupRemainSec}s
              </span>
            </div>
          )}

          {phoneSavedToast && (
            <div className="mx-3 mt-2 px-3 py-2 rounded-xl bg-zinc-100 border border-zinc-300 text-zinc-800 text-xs font-bold flex items-center gap-1.5 shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
              <span>{phoneSavedToast}</span>
            </div>
          )}

          <div
            className="flex-1 overflow-y-auto phone-scroll px-3 py-3 space-y-2.5 bg-white"
            style={getChatBgStyle(resolveRoomWallpaper(activeOther.id))}
            onClick={() => setSelectedMsgId(null)}
          >
            {activeOther.id === 'contact_bank' && activeOther.autoReply && (
              <div className="flex items-end gap-2 justify-start">
                <div
                  style={{ backgroundColor: activeOther.color }}
                  className="w-8 h-8 rounded-full text-white font-bold text-xs flex items-center justify-center shrink-0"
                >
                  {activeOther.initial}
                </div>
                <div className="max-w-[78%] px-3.5 py-2 rounded-[18px] rounded-bl-sm bg-[#E9E9EB] text-zinc-900 text-[13px] leading-relaxed whitespace-pre-wrap">
                  {activeOther.autoReply}
                </div>
              </div>
            )}

            {activeOther.id === 'contact_station' &&
              (contactsState.stationMessages || []).length === 0 &&
              !isStationQuerying && (
                <div className="py-10 px-4 text-center space-y-2">
                  <div className="w-11 h-11 rounded-2xl bg-zinc-100 border border-zinc-200 mx-auto flex items-center justify-center text-zinc-500">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div className="text-xs font-bold text-zinc-700">当前暂无驿站消息</div>
                  <p className="text-[11px] text-zinc-500 leading-relaxed">
                    购买商品后驿站才会推送到站与收据单消息；您也可点击下方服务按钮查询自购或他人代购记录。
                  </p>
                </div>
              )}

            {(activeOther.id === 'contact_bank'
              ? contactsState.bankMessages || []
              : contactsState.stationMessages || []
            ).map((m) => {
              const linkedOrder =
                m.orderId ? trackedOrders.find((o) => o.id === m.orderId) || null : null;
              return (
                <div
                  key={m.id}
                  className={`flex items-end gap-2 ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {m.sender !== 'user' && (
                    <div
                      style={{ backgroundColor: activeOther.color }}
                      className="w-8 h-8 rounded-full text-white font-bold text-xs flex items-center justify-center shrink-0"
                    >
                      {activeOther.initial}
                    </div>
                  )}
                  <div className={`max-w-[80%] flex flex-col gap-1 ${m.sender === 'user' ? 'items-end' : 'items-start'}`}>
                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedMsgId((cur) => (cur === m.id ? null : m.id));
                      }}
                      className={`group relative px-3.5 py-2 rounded-[18px] text-[13px] leading-relaxed whitespace-pre-wrap select-text break-words cursor-pointer ${
                        m.sender === 'user'
                          ? activeOther.id === 'contact_bank'
                            ? 'bg-zinc-200 text-zinc-900 border border-zinc-300/70 rounded-br-sm'
                            : 'bg-[#007AFF] text-white rounded-br-sm'
                          : 'bg-[#E9E9EB]/95 text-zinc-900 rounded-bl-sm'
                      }`}
                    >
                      {m.text}
                    </div>
                    {selectedMsgId === m.id && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteAuxMessage(activeOther.id, m.id);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-zinc-900/85 text-white text-[10px] font-semibold hover:bg-rose-600 transition-colors"
                      >
                        <Trash2 className="w-2.5 h-2.5" />
                        删除短信
                      </button>
                    )}
                    {linkedOrder && (
                      <button
                        type="button"
                        onClick={() => setActiveReceiptOrderId(linkedOrder.id)}
                        className="text-left rounded-2xl bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 px-3 py-2.5 shadow-2xs transition-colors space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-zinc-900">
                            <FileText className="w-3.5 h-3.5 text-zinc-600" />
                            <span>电子收据单</span>
                          </span>
                          <span className="px-2 py-0.5 rounded bg-zinc-200 text-zinc-700 text-[10px] font-bold">
                            {linkedOrder.confirmedAt ? '已签名确认' : '点击签名收货'}
                          </span>
                        </div>
                        <div className="text-xs font-bold text-zinc-800 truncate">
                          {linkedOrder.productName} ×{linkedOrder.quantity} · ¥
                          {(linkedOrder.price * linkedOrder.quantity).toFixed(2)}
                        </div>
                        <div className="text-[10.5px] text-zinc-500">
                          {getOrderBuyerLabel(linkedOrder)} · 取件码{' '}
                          {linkedOrder.pickupCode || '待分配'}
                        </div>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {isOtherSending && activeOther.id === 'contact_bank' && (
              <div className="flex items-end gap-2 justify-start">
                <div
                  style={{ backgroundColor: activeOther.color }}
                  className="w-8 h-8 rounded-full text-white font-bold text-xs flex items-center justify-center shrink-0"
                >
                  {activeOther.initial}
                </div>
                <div className="px-3.5 py-2 rounded-[18px] rounded-bl-sm bg-[#E9E9EB] text-zinc-500 text-xs flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>客服专员正在核对回复…</span>
                </div>
              </div>
            )}
            <div ref={otherEndRef} />
          </div>

          {activeOther.id === 'contact_station' && (
            <div className="px-3 py-2 bg-zinc-50 border-t border-zinc-200/80 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-bold text-zinc-500">驿站查询服务</span>
                {trackedOrders.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveReceiptOrderId(trackedOrders[0].id)}
                    className="text-[10.5px] font-bold text-zinc-700 hover:text-zinc-900 underline"
                  >
                    打开最近收据单 ({trackedOrders.length})
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isStationQuerying}
                  onClick={() => runStationServiceQuery('list_records')}
                  className="h-9 rounded-xl bg-white hover:bg-zinc-100 disabled:opacity-45 border border-zinc-300 text-xs font-bold text-zinc-800"
                >
                  列出取件记录
                </button>
                <button
                  type="button"
                  disabled={isStationQuerying}
                  onClick={() => runStationServiceQuery('past_times')}
                  className="h-9 rounded-xl bg-white hover:bg-zinc-100 disabled:opacity-45 border border-zinc-300 text-xs font-bold text-zinc-800"
                >
                  查看过去取件时间
                </button>
              </div>
            </div>
          )}

          <div className="shrink-0 px-3 py-2.5 bg-white border-t border-zinc-200/80 flex items-center gap-2">
            <input
              type="text"
              value={otherDraft}
              onChange={(e) => setOtherDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleSendOtherSms();
                }
              }}
              placeholder={
                activeOther.id === 'contact_bank'
                  ? '输入银行问题或求助内容…'
                  : `给 ${activeOther.name} 发短信…`
              }
              className="flex-1 min-w-0 min-h-[38px] px-3.5 py-1.5 rounded-full bg-zinc-100 border border-zinc-200 text-[13px] text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-blue-400 focus:bg-white"
            />
            <button
              type="button"
              disabled={!otherDraft.trim() || isOtherSending || isStationQuerying}
              onClick={() => void handleSendOtherSms()}
              aria-label="发送短信"
              className="w-9 h-9 rounded-full bg-[#007AFF] hover:bg-blue-600 disabled:opacity-35 text-white flex items-center justify-center shrink-0 transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* VIEW 3: Load Detail Room (SMS / Phone / Contact) */}
      {viewMode === 'load_room' && (
        <>
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {tab === 'messages' && (
              <>
                {(isContactsBlocked || isPhoneBlocked) && (
                  <div className="px-3 py-2 bg-zinc-100 border-b border-zinc-300 flex items-center justify-between gap-2 text-[11px] text-zinc-700">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-zinc-600" />
                      <span className="truncate font-semibold">
                        {isContactsBlocked && isPhoneBlocked
                          ? '已拉黑该联系人与手机号'
                          : isContactsBlocked
                          ? '已拉黑此联系人（无法收发短信）'
                          : '已拉黑此手机号码（无法接通来电）'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setViewMode('load_card')}
                      className="px-2 py-0.5 rounded-lg bg-zinc-700 text-white text-[10px] font-bold shrink-0"
                    >
                      管理
                    </button>
                  </div>
                )}

                <div
                  className="flex-1 overflow-y-auto phone-scroll px-3 py-3 space-y-2.5 bg-white"
                  style={getChatBgStyle(resolveRoomWallpaper('load'))}
                  onClick={() => setSelectedMsgId(null)}
                >
                  <div className="text-center text-[10.5px] text-zinc-400 py-1">
                    <span className="px-2.5 py-0.5 rounded-full bg-white/75 backdrop-blur-xs">
                      iMessage · 号码 {contactsState.loadPhone}
                    </span>
                  </div>

                  {contactsState.messages.map((msg) => {
                    if (msg.sender === 'system') {
                      return (
                        <div key={msg.id} className="text-center py-1 flex flex-col items-center gap-1">
                          <span
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedMsgId((cur) => (cur === msg.id ? null : msg.id));
                            }}
                            className="inline-block px-3 py-1 rounded-full bg-zinc-100/90 text-[10.5px] text-zinc-500 cursor-pointer"
                          >
                            {msg.text}
                          </span>
                          {selectedMsgId === msg.id && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteLoadMessage(msg.id);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-zinc-900/85 text-white text-[10px] font-semibold hover:bg-rose-600 transition-colors"
                            >
                              <Trash2 className="w-2.5 h-2.5" />
                              删除
                            </button>
                          )}
                        </div>
                      );
                    }
                    const isMe = msg.sender === 'user';
                    return (
                      <div
                        key={msg.id}
                        className={`flex items-end gap-2 ${isMe ? 'justify-end' : 'justify-start'}`}
                      >
                        {!isMe && <LoadLetterAvatar size="sm" />}
                        <div className={`max-w-[74%] flex flex-col gap-1 ${isMe ? 'items-end' : 'items-start'}`}>
                          <div
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedMsgId((cur) => (cur === msg.id ? null : msg.id));
                            }}
                            className={`px-3.5 py-2 rounded-[18px] text-[13px] leading-relaxed select-text break-words cursor-pointer ${
                              isMe
                                ? 'bg-[#007AFF] text-white rounded-br-sm'
                                : 'bg-[#E9E9EB]/95 text-zinc-900 rounded-bl-sm'
                            }`}
                          >
                            {msg.text}
                          </div>
                          {selectedMsgId === msg.id && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteLoadMessage(msg.id);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-zinc-900/85 text-white text-[10px] font-semibold hover:bg-rose-600 transition-colors"
                            >
                              <Trash2 className="w-2.5 h-2.5" />
                              删除短信
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {isSending && (
                    <div className="flex items-end gap-2 justify-start">
                      <LoadLetterAvatar size="sm" />
                      <div className="px-3.5 py-2 rounded-[18px] rounded-bl-sm bg-[#E9E9EB] text-zinc-500 text-xs flex items-center gap-1.5">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>对方正在输入…</span>
                      </div>
                    </div>
                  )}

                  <div ref={smsEndRef} />
                </div>

                <div className="shrink-0 px-3 py-2 bg-white border-t border-zinc-200/80 flex items-center gap-2">
                  <input
                    type="text"
                    value={smsInput}
                    onChange={(e) => setSmsInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void handleSendSms();
                      }
                    }}
                    placeholder={isContactsBlocked ? '已拉黑此联系人' : `给 ${displayName} 发短信…`}
                    className="flex-1 min-h-[38px] px-3.5 py-1.5 rounded-full bg-zinc-100 border border-zinc-200 text-[13px] text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-blue-400"
                  />
                  <button
                    type="button"
                    disabled={!smsInput.trim() || isSending}
                    onClick={() => void handleSendSms()}
                    aria-label="发送短信"
                    className="w-9 h-9 rounded-full bg-[#007AFF] hover:bg-blue-600 disabled:opacity-35 text-white flex items-center justify-center shrink-0 transition-colors"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </>
            )}

            {tab === 'phone' && (
              <div className="flex-1 overflow-y-auto phone-scroll p-3.5 space-y-3">
                <div className="rounded-2xl bg-white border border-zinc-200/80 p-4 flex items-center justify-between gap-3 shadow-2xs">
                  <div className="flex items-center gap-3 min-w-0">
                    <LoadLetterAvatar size="md" />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-zinc-900 truncate">{displayName}</div>
                      <div className="text-xs text-zinc-500 tabular-nums mt-0.5">
                        {contactsState.loadPhone}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isPhoneBlocked}
                      onClick={() => onStartCall('audio')}
                      className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>呼叫</span>
                    </button>
                    <button
                      type="button"
                      disabled={isPhoneBlocked}
                      onClick={() => onStartCall('video')}
                      className="px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5"
                    >
                      <Video className="w-3.5 h-3.5" />
                      <span>视频</span>
                    </button>
                  </div>
                </div>

                {isPhoneBlocked && (
                  <div className="rounded-xl bg-zinc-100 border border-zinc-300 px-3 py-2 text-xs text-zinc-700 font-semibold flex items-center justify-between gap-2">
                    <span>手机号码 {contactsState.loadPhone} 当前处于黑名单中</span>
                    <button
                      type="button"
                      onClick={() => onUnblockChannel('phone')}
                      className="px-2.5 py-1 rounded-lg bg-white border border-zinc-300 text-zinc-700 text-[11px] font-bold"
                    >
                      移除黑名单
                    </button>
                  </div>
                )}

                <div className="rounded-2xl bg-white border border-zinc-200/80 overflow-hidden shadow-2xs">
                  <div className="px-3.5 py-2.5 border-b border-zinc-100 text-xs font-bold text-zinc-500">
                    最近通话（永久保存）
                  </div>
                  {sortedCallLogs.length === 0 ? (
                    <div className="py-8 text-center text-xs text-zinc-400">暂无通话记录</div>
                  ) : (
                    <div className="divide-y divide-zinc-100">
                      {sortedCallLogs.map((entry) => (
                        <div
                          key={entry.id}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {renderCallIcon(entry)}
                            <div className="min-w-0">
                              <div
                                className={`text-[13px] font-bold truncate ${
                                  entry.direction === 'missed' ? 'text-rose-600' : 'text-zinc-900'
                                }`}
                              >
                                {displayName}
                              </div>
                              <div className="text-[11px] text-zinc-500 truncate">
                                {entry.mode === 'video' ? '视频通话' : '语音通话'} ·{' '}
                                {formatCallDurationShort(entry.durationSec)}
                                {entry.note ? ` · ${entry.note}` : ''}
                              </div>
                            </div>
                          </div>
                          <span className="text-[11px] text-zinc-400 tabular-nums shrink-0">
                            {formatLogTime(entry.timestamp)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

          </div>

          {/* Bottom iPhone Tab Bar (Chat & Calls only — Business card is separated) */}
          <div className="shrink-0 bg-white/95 backdrop-blur-md border-t border-zinc-200/80 px-10 py-2 grid grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setTab('messages')}
              className={`flex flex-col items-center gap-0.5 py-1 rounded-xl transition-colors ${
                tab === 'messages' ? 'text-[#007AFF]' : 'text-zinc-400 hover:text-zinc-700'
              }`}
            >
              <MessageSquare className="w-5 h-5" />
              <span className="text-[10px] font-bold">信息</span>
            </button>

            <button
              type="button"
              onClick={() => setTab('phone')}
              className={`flex flex-col items-center gap-0.5 py-1 rounded-xl transition-colors ${
                tab === 'phone' ? 'text-[#007AFF]' : 'text-zinc-400 hover:text-zinc-700'
              }`}
            >
              <Phone className="w-5 h-5" />
              <span className="text-[10px] font-bold">电话</span>
            </button>
          </div>
        </>
      )}

      {/* VIEW 4: Standalone Load Business Card (Separated from Chat Room) */}
      {viewMode === 'load_card' && (
        <div className="flex-1 overflow-y-auto phone-scroll p-3.5 space-y-3.5">
          <div className="rounded-3xl bg-white border border-zinc-200/80 p-5 flex flex-col items-center text-center shadow-2xs">
            <div className="relative">
              <AvatarImg
                src={activeCharacter.avatar}
                name={displayName}
                sizeClass="w-20 h-20"
                roundedClass="rounded-2xl border border-zinc-200"
              />
              {onUpdateCharacterAvatar && (
                <label className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-zinc-900 text-white flex items-center justify-center shadow-md cursor-pointer hover:bg-zinc-800">
                  <Camera className="w-3.5 h-3.5" />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      const dataUrl = await compressImageFile(file, 256, 0.85);
                      if (dataUrl) onUpdateCharacterAvatar(dataUrl);
                    }}
                  />
                </label>
              )}
            </div>
            <h2 className="text-lg font-extrabold text-zinc-900 mt-3">{displayName}</h2>
            <p className="text-xs text-zinc-500 mt-0.5 tabular-nums">
              手机号码 · {contactsState.loadPhone}
            </p>
            {onUpdateCharacterAvatar && (
              <label className="mt-2 px-3 py-1 rounded-full bg-zinc-100 hover:bg-zinc-200 text-[11px] font-bold text-zinc-700 cursor-pointer inline-flex items-center gap-1">
                <Camera className="w-3 h-3" />
                <span>更换名片头像</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    const dataUrl = await compressImageFile(file, 256, 0.85);
                    if (dataUrl) onUpdateCharacterAvatar(dataUrl);
                  }}
                />
              </label>
            )}
            <div className="grid grid-cols-3 gap-2 w-full mt-4">
              <button
                type="button"
                onClick={() => {
                  setTab('messages');
                  setViewMode('load_room');
                }}
                className="py-2 rounded-2xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 flex flex-col items-center gap-1"
              >
                <MessageSquare className="w-4 h-4 text-blue-600" />
                <span className="text-[11px] font-semibold">信息</span>
              </button>
              <button
                type="button"
                disabled={isPhoneBlocked}
                onClick={() => onStartCall('audio')}
                className="py-2 rounded-2xl bg-zinc-100 hover:bg-zinc-200 disabled:opacity-40 text-zinc-800 flex flex-col items-center gap-1"
              >
                <Phone className="w-4 h-4 text-emerald-600" />
                <span className="text-[11px] font-semibold">呼叫</span>
              </button>
              <button
                type="button"
                disabled={isPhoneBlocked}
                onClick={() => onStartCall('video')}
                className="py-2 rounded-2xl bg-zinc-100 hover:bg-zinc-200 disabled:opacity-40 text-zinc-800 flex flex-col items-center gap-1"
              >
                <Video className="w-4 h-4 text-zinc-900" />
                <span className="text-[11px] font-semibold">视频</span>
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-zinc-200/80 divide-y divide-zinc-100 shadow-2xs">
            <div className="px-4 py-3 flex items-center justify-between">
              <span className="text-xs text-zinc-500">对方的号码</span>
              <span className="text-xs font-bold text-zinc-900 tabular-nums">
                {contactsState.loadPhone}
              </span>
            </div>
            <div className="px-4 py-3 flex items-center justify-between gap-2">
              <span className="text-xs text-zinc-500">我的本机号码</span>
              <button
                type="button"
                onClick={() => {
                  setViewMode('list');
                  setEditingMyPhone(true);
                }}
                className="text-xs font-bold text-blue-600 tabular-nums inline-flex items-center gap-1"
              >
                <span>{contactsState.userPhone}</span>
                <Pencil className="w-3 h-3" />
              </button>
            </div>
            <div className="px-4 py-3 flex items-center justify-between">
              <span className="text-xs text-zinc-500">我的姓名</span>
              <span className="text-xs font-bold text-zinc-900">{userPersona.name}</span>
            </div>
          </div>

          {renderGroupedBlockControls()}
        </div>
      )}

      {/* Courier Station Electronic Receipt Modal with 16:9 Signature Pad & Adjacent Checkmark Button */}
      {activeReceiptOrder && (
        <div
          onClick={() => setActiveReceiptOrderId(null)}
          className="absolute inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-h-[88%] overflow-y-auto phone-scroll rounded-t-[26px] bg-white border-t border-zinc-200 p-4 space-y-3.5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-zinc-800" />
                <span className="text-sm font-extrabold text-zinc-900">邻里快递驿站 · 电子收据单</span>
              </div>
              <button
                type="button"
                onClick={() => setActiveReceiptOrderId(null)}
                className="w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 flex items-center justify-center text-zinc-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {trackedOrders.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                {trackedOrders.map((ord) => (
                  <button
                    key={ord.id}
                    type="button"
                    onClick={() => setActiveReceiptOrderId(ord.id)}
                    className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold whitespace-nowrap shrink-0 border ${
                      ord.id === activeReceiptOrder.id
                        ? 'bg-zinc-900 text-white border-zinc-900'
                        : 'bg-zinc-100 text-zinc-600 border-zinc-200'
                    }`}
                  >
                    {ord.productName}
                  </button>
                ))}
              </div>
            )}

            <div className="rounded-2xl bg-zinc-50 border border-zinc-200 p-3 space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">单号</span>
                <span className="font-mono font-bold text-zinc-800">{activeReceiptOrder.id}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">商铺 / 来源</span>
                <span className="font-bold text-zinc-900">
                  {activeReceiptOrder.shopName || '心选生活小铺'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-zinc-500 shrink-0">商品名称</span>
                <span className="font-bold text-zinc-900 text-right">
                  {activeReceiptOrder.productName} ×{activeReceiptOrder.quantity}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">购买方式</span>
                <span className="font-bold text-zinc-800">{getOrderBuyerLabel(activeReceiptOrder)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">实付金额</span>
                <span className="font-extrabold text-zinc-900 tabular-nums">
                  ¥{(activeReceiptOrder.price * activeReceiptOrder.quantity).toFixed(2)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">取件码 / 时间</span>
                <span className="font-bold text-zinc-800 tabular-nums">
                  {activeReceiptOrder.pickupCode || '已入库'} ·{' '}
                  {formatFullDateTime(activeReceiptOrder.arrivedAt || activeReceiptOrder.createdAt)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">签收状态</span>
                <span className="px-2 py-0.5 rounded bg-zinc-200 text-zinc-800 text-[10.5px] font-bold">
                  {activeReceiptOrder.confirmedAt
                    ? `已确认收到货（${formatFullDateTime(activeReceiptOrder.confirmedAt)}）`
                    : '待本人签名确认收到货'}
                </span>
              </div>
            </div>

            {activeReceiptOrder.confirmedAt && activeReceiptOrder.signatureDataUrl ? (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-zinc-600">电子签名凭证（16:9）</div>
                <div className="w-full aspect-video rounded-xl border border-zinc-300 bg-white overflow-hidden">
                  <img
                    src={activeReceiptOrder.signatureDataUrl}
                    alt="电子签名确认凭证"
                    className="w-full h-full object-contain"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-zinc-700">
                    请在下方 16:9 签名处手写签名，再点右侧打勾确认收到货
                  </span>
                  <button
                    type="button"
                    onClick={clearSignatureCanvas}
                    className="px-2 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-[10.5px] font-bold text-zinc-600 inline-flex items-center gap-1"
                  >
                    <Eraser className="w-3 h-3" />
                    <span>重写</span>
                  </button>
                </div>

                {/* 16:9 Electronic Signature Pad + Adjacent Checkmark Button */}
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
                        const { x, y } = getCanvasPoint(e);
                        ctx.beginPath();
                        ctx.moveTo(x, y);
                        ctx.lineTo(x + 0.1, y + 0.1);
                        ctx.stroke();
                        setHasSignatureStroke(true);
                      }}
                      onPointerMove={(e) => {
                        if (!isDrawingSigRef.current) return;
                        const canvas = sigCanvasRef.current;
                        const ctx = canvas?.getContext('2d');
                        if (!canvas || !ctx) return;
                        const { x, y } = getCanvasPoint(e);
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
                    {!hasSignatureStroke && (
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[11px] text-zinc-400">
                        在此处签下您的名字
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={!hasSignatureStroke}
                    onClick={handleConfirmSignatureReceipt}
                    aria-label="确认收到货"
                    title="签名完成后点击打勾确认收到货"
                    className="w-12 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:bg-zinc-200 disabled:text-zinc-400 text-white flex flex-col items-center justify-center gap-1 shrink-0 transition-colors shadow-xs"
                  >
                    <Check className="w-5 h-5" />
                    <span className="text-[10px] font-bold leading-none">收货</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
