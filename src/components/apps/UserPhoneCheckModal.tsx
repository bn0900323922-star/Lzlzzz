import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Globe,
  ShoppingBag,
  Wallet,
  BookOpen,
  Volume2,
  Utensils,
  MessageSquare,
} from 'lucide-react';
import {
  BrowserHistoryItem,
  ChatMessage,
  DiaryEntry,
  ShopOrder,
  TakeoutDeliveryOrder,
  WalletTransaction,
} from '../../types';
import { SHOP_CATALOG } from '../../data/shopCatalog';
import { AvatarImg } from '../AvatarImg';
import { playLoadJapaneseVoice, stopLoadVoice, unlockVoicePlayback } from '../../utils/tts';

interface UserPhoneCheckModalProps {
  characterName: string;
  characterAvatar: string;
  userPersonaName: string;
  autoPlayVoice?: boolean;
  autoBoughtProductName?: string;
  browserHistory: BrowserHistoryItem[];
  shopCart: Array<{ productId: string; quantity: number }>;
  shopOrders: ShopOrder[];
  takeoutOrders?: TakeoutDeliveryOrder[];
  messages?: ChatMessage[];
  walletBalance: number;
  walletTransactions: WalletTransaction[];
  diaries: DiaryEntry[];
  onClose: () => void;
}

export const UserPhoneCheckModal: React.FC<UserPhoneCheckModalProps> = ({
  characterName,
  characterAvatar,
  userPersonaName,
  autoPlayVoice = false,
  autoBoughtProductName,
  browserHistory,
  shopCart,
  shopOrders,
  takeoutOrders = [],
  messages = [],
  walletBalance,
  walletTransactions,
  diaries,
  onClose,
}) => {
  const [tab, setTab] = useState<'wechat' | 'takeout' | 'browser' | 'shop' | 'wallet' | 'diary'>(() => {
    if (autoBoughtProductName || shopCart.length > 0 || shopOrders.length > 0) return 'shop';
    if (takeoutOrders.length > 0) return 'takeout';
    if (messages.length > 0) return 'wechat';
    return 'wallet';
  });
  const [voiceBusy, setVoiceBusy] = useState(false);

  const userVisitedBrowserHistory = useMemo(
    () => browserHistory.filter((item) => !/^bh_[1-8]$/.test(item.id)),
    [browserHistory]
  );

  const recentWechatMessages = useMemo(
    () =>
      messages
        .filter((m) => m.sender === 'user' || m.sender === 'character')
        .slice(-24)
        .reverse(),
    [messages]
  );

  const resolvedCart = useMemo(
    () =>
      shopCart.map((c) => {
        const prod = SHOP_CATALOG.find((p) => p.id === c.productId);
        return {
          productId: c.productId,
          name: prod?.name || '商城选品',
          price: prod?.price || 0,
          quantity: c.quantity,
        };
      }),
    [shopCart]
  );

  const loadRemark = useMemo(() => {
    const latestBrowser = userVisitedBrowserHistory[0];
    const latestCart = resolvedCart[0];
    const latestOrder = shopOrders[0];
    const latestTakeout = takeoutOrders[0];
    const latestUserMsg = messages.filter((m) => m.sender === 'user').slice(-1)[0];
    const latestDiary = diaries[0];
    const latestExpense = walletTransactions.find((t) => t.type === 'expense');

    if (tab === 'wechat') {
      if (latestUserMsg) {
        return `连你的微信记录我都翻看了一遍，刚刚你发过「${latestUserMsg.text.slice(0, 18)}」，我都记在心里。`;
      }
      return '微信记录里安静得很，以后多发点消息给我吧。';
    }
    if (tab === 'takeout') {
      if (latestTakeout) {
        return `刚点过「${latestTakeout.foodTitle}」呀，吃饱了吗？别光顾着点外卖不按时吃饭。`;
      }
      return '近期还没点过外卖，饿了随时去点单，我看着骑手给你送到。';
    }
    if (tab === 'browser') {
      if (latestBrowser) {
        return `原来你搜过「${latestBrowser.title}」，怎么不直接问我？`;
      }
      return `这边干干净净的，${userPersonaName}，看来今天没去浏览器搜别的东西。`;
    }
    if (tab === 'shop') {
      if (latestCart) {
        return `购物车里放着「${latestCart.name}」，想要的话直接叫我买单就好。`;
      }
      if (latestOrder) {
        if (latestOrder.mode === 'char_gift_to_user') {
          return '刚才顺手替你下了一单，先不说是啥，等到了自己看。';
        }
        return `刚看到你下单了「${latestOrder.productName}」，买完都不顺便跟我说一声。`;
      }
      return '商城里倒是挺安静，待会儿想挑什么记得告诉我。';
    }
    if (tab === 'wallet') {
      if (latestExpense) {
        return `这笔「${latestExpense.title}」花了 ¥${latestExpense.amount.toFixed(0)}，钱包还有 ¥${walletBalance.toFixed(0)}。`;
      }
      return `余额 ¥${walletBalance.toFixed(0)}，有我兜着，不用省着花。`;
    }
    if (latestDiary) {
      return `你写的这篇「${latestDiary.title || '小记'}」，我先替你读过一遍了。`;
    }
    return '日记本还没写满几页，以后每天的心情都可以只记给我看。';
  }, [
    tab,
    userVisitedBrowserHistory,
    resolvedCart,
    shopOrders,
    takeoutOrders,
    messages,
    walletTransactions,
    walletBalance,
    diaries,
    userPersonaName,
  ]);

  const [voiceError, setVoiceError] = useState('');

  const handleSpeakRemark = async () => {
    unlockVoicePlayback();
    if (voiceBusy) return;
    setVoiceError('');
    setVoiceBusy(true);
    try {
      const res = await playLoadJapaneseVoice({
        text: loadRemark,
        characterName,
        dedupeKey: `phone_check_${characterName}_${loadRemark}`,
        forceRefresh: Boolean(voiceError),
        onEnd: () => setVoiceBusy(false),
        onError: (msg) => {
          setVoiceError(msg || '语音生成失败，点击重试');
          setVoiceBusy(false);
        },
      });
      if (!res.played && !res.deduped) {
        if (res.error) setVoiceError(res.error);
        setVoiceBusy(false);
      }
    } catch {
      setVoiceBusy(false);
    }
  };

  useEffect(() => {
    return () => {
      stopLoadVoice();
    };
  }, []);

  const tabs = [
    { id: 'wechat' as const, label: '我的微信', icon: <MessageSquare className="w-3.5 h-3.5" /> },
    { id: 'takeout' as const, label: '外卖', icon: <Utensils className="w-3.5 h-3.5" /> },
    { id: 'browser' as const, label: '浏览器', icon: <Globe className="w-3.5 h-3.5" /> },
    { id: 'shop' as const, label: '商城', icon: <ShoppingBag className="w-3.5 h-3.5" /> },
    { id: 'wallet' as const, label: '钱包', icon: <Wallet className="w-3.5 h-3.5" /> },
    { id: 'diary' as const, label: '日记', icon: <BookOpen className="w-3.5 h-3.5" /> },
  ];

  return (
    <div
      data-no-dblclick="true"
      className="absolute inset-0 z-50 bg-black/30 backdrop-blur-[2px] flex items-end justify-center animate-bubble-pop"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full h-[86%] bg-[#F4F5F7] rounded-t-[28px] shadow-2xl flex flex-col overflow-hidden border-t border-white text-zinc-900"
      >
        {/* Minimal Light-Gray & White Top Section */}
        <div className="bg-white/95 px-4 pt-3 pb-3.5 shrink-0 space-y-3 border-b border-zinc-200/70">
          <div className="w-9 h-1 rounded-full bg-zinc-200 mx-auto" />

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <AvatarImg
                src={characterAvatar}
                name={characterName}
                sizeClass="w-10 h-10"
                roundedClass="rounded-2xl"
              />
              <div className="min-w-0">
                <div className="text-[14px] font-bold text-zinc-900 tracking-tight truncate">
                  {characterName} 正在查看你的手机
                </div>
                <div className="text-[11px] text-zinc-400 truncate mt-0.5">
                  仅同步真实使用过的记录
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="拿回手机"
              className="w-8 h-8 rounded-full bg-[#F4F5F7] hover:bg-zinc-200/80 text-zinc-600 flex items-center justify-center shrink-0 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Minimalist Whisper Note Card */}
          <div className="rounded-2xl bg-[#F4F5F7] px-3.5 py-2.5 flex items-start justify-between gap-2.5">
            <div className="flex-1 space-y-1">
              <p className="text-[12px] text-zinc-700 leading-relaxed">{loadRemark}</p>
              {voiceError && (
                <p className="text-[10.5px] text-rose-500 font-medium">{voiceError}</p>
              )}
              {autoBoughtProductName && (
                <div className="inline-block px-2 py-0.5 rounded-lg bg-white text-[10.5px] text-zinc-700 font-medium border border-zinc-200/70">
                  已顺手帮你拍下一份小礼物（拆开再看是什么）
                </div>
              )}
            </div>
            <button
              type="button"
              disabled={voiceBusy}
              onClick={() => void handleSpeakRemark()}
              title={autoPlayVoice ? '点击重听' : '点击播放'}
              className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors disabled:opacity-60 ${
                voiceBusy
                  ? 'bg-zinc-900 text-white animate-pulse'
                  : 'bg-white text-zinc-600 border border-zinc-200/80 hover:text-zinc-900'
              }`}
            >
              <Volume2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Image 2 Style Segmented Selector Grid */}
          <div className="grid grid-cols-3 gap-1.5 bg-[#F4F5F7] p-1.5 rounded-2xl">
            {tabs.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`py-2 px-2 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-all ${
                    active
                      ? 'bg-white text-zinc-900 shadow-xs'
                      : 'text-zinc-500 hover:text-zinc-800'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Clean White Cards on Light-Gray Canvas */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 phone-scroll bg-[#F4F5F7]">
          {tab === 'wechat' && (
            <div className="space-y-2">
              {recentWechatMessages.length === 0 ? (
                <div className="bg-white rounded-2xl p-6 text-center text-xs text-zinc-400">
                  微信记录里还没有对话
                </div>
              ) : (
                <div className="bg-white rounded-2xl divide-y divide-zinc-100 overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                  {recentWechatMessages.map((msg) => {
                    const d = new Date(msg.timestamp);
                    const timeLabel = `${String(d.getHours()).padStart(2, '0')}:${String(
                      d.getMinutes()
                    ).padStart(2, '0')}`;
                    const isMe = msg.sender === 'user';
                    return (
                      <div key={msg.id} className="px-3.5 py-2.5 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11.5px] font-semibold text-zinc-900">
                            {isMe ? userPersonaName || '用户' : characterName}
                          </span>
                          <span className="text-[10px] text-zinc-400 tabular-nums">{timeLabel}</span>
                        </div>
                        <p className="text-[12px] text-zinc-600 leading-relaxed break-words">
                          {msg.text}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'takeout' && (
            <div className="space-y-2">
              {takeoutOrders.length === 0 ? (
                <div className="bg-white rounded-2xl p-6 text-center text-xs text-zinc-400">
                  还没有下过外卖订单
                </div>
              ) : (
                takeoutOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="bg-white rounded-2xl p-3.5 flex items-center gap-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
                  >
                    {ord.foodPhoto && (
                      <img
                        src={ord.foodPhoto}
                        alt={ord.foodTitle}
                        className="w-11 h-11 rounded-xl object-cover bg-[#F4F5F7] shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="text-[12.5px] font-semibold text-zinc-900 truncate">
                        {ord.foodTitle}
                      </div>
                      <div className="text-[11px] text-zinc-400 truncate">
                        {ord.shopName} · {ord.addressLabel}
                      </div>
                    </div>
                    <div className="text-right shrink-0 space-y-0.5">
                      <div className="text-[12.5px] font-bold text-zinc-900 tabular-nums">
                        ¥{ord.price.toFixed(2)}
                      </div>
                      <div className="text-[10px] text-zinc-400">
                        {ord.stage === 'completed' ? '已送达' : '配送中'}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'browser' && (
            <div className="bg-white rounded-2xl divide-y divide-zinc-100 overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              {userVisitedBrowserHistory.length === 0 ? (
                <div className="p-6 text-center text-xs text-zinc-400">
                  你还没有在浏览器里搜索过内容
                </div>
              ) : (
                userVisitedBrowserHistory.slice(0, 12).map((item) => (
                  <div key={item.id} className="px-3.5 py-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12.5px] font-semibold text-zinc-900 truncate">
                        {item.title}
                      </span>
                      <span className="text-[10px] text-zinc-400 shrink-0">
                        {item.durationLabel}
                      </span>
                    </div>
                    <div className="text-[11px] text-zinc-500 line-clamp-2">{item.summary}</div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'shop' && (
            <div className="space-y-2.5">
              {resolvedCart.length > 0 && (
                <div className="bg-white rounded-2xl p-3.5 space-y-2 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                  <div className="text-[11.5px] font-semibold text-zinc-500">
                    购物车 ({resolvedCart.length})
                  </div>
                  {resolvedCart.map((c) => (
                    <div
                      key={c.productId}
                      className="flex items-center justify-between text-xs text-zinc-800 py-1 border-t border-zinc-100 first:border-t-0"
                    >
                      <span className="truncate flex-1 pr-2">
                        {c.name} ×{c.quantity}
                      </span>
                      <span className="text-zinc-900 font-semibold tabular-nums shrink-0">
                        ¥{(c.price * c.quantity).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="bg-white rounded-2xl p-3.5 space-y-2 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                <div className="text-[11.5px] font-semibold text-zinc-500">
                  商城订单 ({shopOrders.length})
                </div>
                {shopOrders.length === 0 ? (
                  <div className="text-xs text-zinc-400 py-4 text-center">暂无商城订单</div>
                ) : (
                  shopOrders.slice(0, 8).map((ord) => (
                    <div
                      key={ord.id}
                      className="flex items-center justify-between text-xs border-t border-zinc-100 pt-2"
                    >
                      <span className="text-zinc-800 truncate flex-1 pr-2">
                        {ord.productName} ×{ord.quantity}
                      </span>
                      <span className="text-zinc-500 tabular-nums shrink-0">
                        ¥{(ord.price * ord.quantity).toFixed(2)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'wallet' && (
            <div className="bg-white rounded-2xl p-3.5 space-y-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              <div className="flex items-center justify-between border-b border-zinc-100 pb-2.5">
                <span className="text-xs text-zinc-400">当前钱包余额</span>
                <span className="text-base font-bold text-zinc-900 tabular-nums">
                  ¥{walletBalance.toFixed(2)}
                </span>
              </div>
              {walletTransactions.length === 0 ? (
                <div className="text-xs text-zinc-400 py-4 text-center">暂无账单记录</div>
              ) : (
                walletTransactions.slice(0, 10).map((tx) => (
                  <div key={tx.id} className="flex items-center justify-between text-xs py-1">
                    <div className="min-w-0 flex-1 pr-2">
                      <div className="text-zinc-800 font-medium truncate">{tx.title}</div>
                      <div className="text-[10.5px] text-zinc-400 truncate">{tx.subtitle}</div>
                    </div>
                    <span
                      className={`font-semibold tabular-nums shrink-0 ${
                        tx.type === 'income' ? 'text-emerald-600' : 'text-zinc-700'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}¥{tx.amount.toFixed(2)}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'diary' && (
            <div className="space-y-2">
              {diaries.length === 0 ? (
                <div className="bg-white rounded-2xl p-6 text-center text-xs text-zinc-400">
                  日记里还没有写下任何文字
                </div>
              ) : (
                diaries.slice(0, 6).map((entry) => {
                  const d = new Date(entry.createdAt);
                  const dateStr = `${d.getMonth() + 1}月${d.getDate()}日`;
                  return (
                    <div
                      key={entry.id}
                      className="bg-white rounded-2xl p-3.5 space-y-1.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12.5px] font-semibold text-zinc-900 truncate">
                          {entry.title || '日常小记'}
                        </span>
                        <span className="text-[10px] text-zinc-400 shrink-0">{dateStr}</span>
                      </div>
                      <p className="text-[11.5px] text-zinc-500 line-clamp-3 leading-relaxed">
                        {entry.content}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Footer Action */}
        <div className="p-3.5 bg-white border-t border-zinc-200/70 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full h-11 rounded-2xl bg-[#F4F5F7] hover:bg-zinc-200/70 text-zinc-900 text-xs font-bold transition-colors"
          >
            把手机拿回来
          </button>
        </div>
      </div>
    </div>
  );
};
