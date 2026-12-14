import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Lock,
  Unlock,
  ClipboardCheck,
  ShoppingBag,
  HandCoins,
  Camera,
  X,
  ReceiptText,
  FileSpreadsheet,
  CheckCircle2,
  AudioLines,
  Music,
  Mic,
  Square,
  Phone,
  Video,
  Unlink,
  ChevronRight,
  CloudSun,
  Mail,
  Send,
  Loader2,
  RotateCcw,
  UtensilsCrossed,
} from 'lucide-react';
import { BankServiceCardPayload, BubbleTheme, ChatCardPayload, ChatMessage } from '../../types';
import { StickerArtwork } from '../../data/wechatStickers';
import { AvatarImg } from '../AvatarImg';

interface ChatCardRendererProps {
  message: ChatMessage;
  recipientName: string;
  bubbleTheme?: BubbleTheme;
  playingVoiceMsgId?: string | null;
  loadingVoiceMsgId?: string | null;
  voiceErrorMsg?: string | null;
  onPlayVoiceCard?: (msgId: string, card: ChatCardPayload, forceRefresh?: boolean) => void;
  onOpenTimedLetter?: (msgId: string) => void;
  onSaveLetterReflection?: (msgId: string, reflection: string) => void;
  onRequestClaimCard?: (message: ChatMessage) => void;
  onClickRedialCard?: (mode: 'video' | 'audio') => void;
  currencySymbol?: string;
}

export const ChatCardRenderer: React.FC<ChatCardRendererProps> = ({
  message,
  recipientName,
  bubbleTheme = 'soft_lime',
  playingVoiceMsgId,
  loadingVoiceMsgId,
  voiceErrorMsg,
  onPlayVoiceCard,
  onOpenTimedLetter,
  onSaveLetterReflection,
  onRequestClaimCard,
  onClickRedialCard,
  currencySymbol = '¥',
}) => {
  const [letterModalOpen, setLetterModalOpen] = useState(false);
  const [envelopeFlapOpen, setEnvelopeFlapOpen] = useState(false);
  const [reflectionDraft, setReflectionDraft] = useState(message.card?.letterReflection || '');
  const [lockedShake, setLockedShake] = useState(false);
  const [previewPhotoOpen, setPreviewPhotoOpen] = useState(false);
  const card = message.card;
  useEffect(() => {
    setReflectionDraft(message.card?.letterReflection || '');
  }, [message.card?.letterReflection]);

  if (!card) return null;

  if (card.kind === 'transfer') {
    const accepted = card.status === 'accepted';
    const returned = card.status === 'returned' || card.status === 'rejected';
    const isUserSender = message.sender === 'user';

    if (isUserSender) {
      return (
        <div
          className={`w-[242px] rounded-2xl overflow-hidden text-zinc-900 border shadow-sm ${
            returned ? 'bg-zinc-100 border-zinc-200 opacity-85' : 'bg-white border-zinc-200'
          }`}
        >
          <div className="px-3.5 py-3 flex items-center gap-3">
            <div className="w-10 h-10 flex items-center justify-center shrink-0">
              <svg viewBox="0 0 40 40" className="w-9 h-9" aria-hidden="true">
                <path
                  d="M9 14 L8 5.5 L15.5 10.5 Q20 9.5 24.5 10.5 L32 5.5 L31 14 Q34.5 18 34 23.5 Q33.2 33 20 33.5 Q6.8 33 6 23.5 Q5.5 18 9 14 Z"
                  fill="#D4D4D8"
                />
              </svg>
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[17px] font-extrabold text-zinc-900 tabular-nums leading-tight">
                {currencySymbol}{(card.amount || 0).toFixed(2)}
              </div>
              <div className="text-xs text-zinc-500 truncate mt-0.5">
                {returned ? '已自动退回账户' : card.note || `转账给 ${recipientName}`}
              </div>
            </div>
          </div>
          <div className="px-3.5 py-1.5 bg-zinc-50 border-t border-zinc-100 text-[10.5px] text-zinc-500 flex items-center justify-between">
            <span>微信转账</span>
            <span>
              {returned
                ? '已退回'
                : accepted
                ? `${recipientName} 已收下`
                : `待 ${recipientName} 收下`}
            </span>
          </div>
        </div>
      );
    }

    const canClaim = !accepted && !returned && Boolean(onRequestClaimCard);
    return (
      <button
        type="button"
        disabled={!canClaim}
        onClick={(e) => {
          e.stopPropagation();
          if (canClaim) onRequestClaimCard?.(message);
        }}
        className={`w-[242px] text-left rounded-2xl overflow-hidden border shadow-md transition-transform ${
          returned
            ? 'bg-zinc-100 text-zinc-500 border-zinc-200'
            : accepted
            ? 'bg-[#FAF5FF] text-zinc-900 border-purple-200'
            : 'bg-[#F3E8FF] text-[#3B0764] border-[#D8B4FE] hover:brightness-[0.98] active:scale-[0.98] cursor-pointer'
        }`}
      >
        <div className="px-3.5 py-3 flex items-center gap-3">
          <div
            className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
              returned
                ? 'bg-zinc-200 text-zinc-500'
                : accepted
                ? 'bg-purple-100 text-purple-600'
                : 'bg-purple-200/80 text-purple-800'
            }`}
          >
            <ArrowLeftRight className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-lg font-extrabold tabular-nums leading-tight">
              {currencySymbol}{(card.amount || 0).toFixed(2)}
            </div>
            <div
              className={`text-xs truncate mt-0.5 ${
                returned ? 'text-zinc-500' : accepted ? 'text-purple-700/80' : 'text-purple-800/85'
              }`}
            >
              {card.note || `${recipientName} 向你转账`}
            </div>
          </div>
        </div>
        <div
          className={`px-3.5 py-1.5 text-[11px] flex items-center justify-between ${
            returned
              ? 'bg-zinc-50 text-zinc-500 border-t border-zinc-200'
              : accepted
              ? 'bg-white text-purple-700/80 border-t border-purple-100'
              : 'bg-purple-200/45 text-purple-900 font-semibold border-t border-purple-200/80'
          }`}
        >
          <span>{returned ? '已退回' : accepted ? '已收款' : '点击确认收款'}</span>
          <span>{returned ? '超时/拒收' : accepted ? '已存入零钱' : '待领取'}</span>
        </div>
      </button>
    );
  }

  if (card.kind === 'red_packet') {
    const accepted = card.status === 'accepted';
    const returned = card.status === 'returned' || card.status === 'rejected';
    const canClaim =
      message.sender === 'character' && !accepted && !returned && Boolean(onRequestClaimCard);
    return (
      <button
        type="button"
        disabled={!canClaim}
        onClick={(e) => {
          e.stopPropagation();
          if (canClaim) onRequestClaimCard?.(message);
        }}
        className={`w-[238px] text-left rounded-xl overflow-hidden shadow-md border transition-transform ${
          canClaim ? 'cursor-pointer active:scale-[0.98]' : 'cursor-default'
        } ${
          accepted || returned
            ? 'bg-zinc-100 border-zinc-200 text-zinc-600'
            : 'bg-zinc-200 border-zinc-300 text-zinc-900'
        }`}
      >
        <div className="px-3.5 py-3 flex items-center gap-3">
          <div
            className={`w-10 h-11 rounded-md flex flex-col items-center justify-center shrink-0 relative overflow-hidden border ${
              accepted || returned
                ? 'bg-zinc-200 border-zinc-300'
                : 'bg-zinc-300 border-zinc-400/70'
            }`}
          >
            <div className="w-full h-3.5 bg-zinc-400/20 rounded-b-full absolute top-0" />
            <span
              className={`w-4 h-4 rounded-full text-[9px] font-black flex items-center justify-center mt-1 ${
                accepted || returned
                  ? 'bg-white text-zinc-500 border border-zinc-300'
                  : 'bg-white text-zinc-700 border border-zinc-300'
              }`}
            >
              開
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <div
              className={`text-[13.5px] font-bold truncate leading-snug ${
                accepted || returned ? 'text-zinc-600' : 'text-zinc-900'
              }`}
            >
              {card.note || '恭喜发财，大吉大利'}
            </div>
            <div
              className={`text-[11px] mt-0.5 tabular-nums ${
                accepted || returned ? 'text-zinc-500' : 'text-zinc-700'
              }`}
            >
              {returned
                ? `已退回 · ${currencySymbol}${(card.amount || 0).toFixed(2)}`
                : accepted
                ? `已被领取 · ${currencySymbol}${(card.amount || 0).toFixed(2)}`
                : `${currencySymbol}${(card.amount || 0).toFixed(2)} · 待领取`}
            </div>
          </div>
        </div>
        <div className="px-3.5 py-1.5 bg-white text-[10.5px] text-zinc-500 flex items-center justify-between border-t border-zinc-200/70">
          <span>微信红包</span>
          <span>
            {returned
              ? '已退回'
              : accepted
              ? message.sender === 'character'
                ? '已收款'
                : `${recipientName} 已收下`
              : canClaim
              ? '点击确认收款'
              : '等待收下'}
          </span>
        </div>
      </button>
    );
  }

  if (card.kind === 'location') {
    const hasCoords =
      typeof card.locationLat === 'number' &&
      typeof card.locationLon === 'number' &&
      Number.isFinite(card.locationLat) &&
      Number.isFinite(card.locationLon);
    const lat = hasCoords ? (card.locationLat as number) : 25.033964;
    const lon = hasCoords ? (card.locationLon as number) : 121.564468;
    const zoom = 15;
    const n = Math.pow(2, zoom);
    const xFloat = ((lon + 180) / 360) * n;
    const latRad = (lat * Math.PI) / 180;
    const yFloat = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
    const tx = Math.floor(xFloat);
    const ty = Math.floor(yFloat);
    const fracX = xFloat - tx;
    const fracY = yFloat - ty;

    return (
      <div className="w-[238px] rounded-2xl overflow-hidden bg-white text-zinc-900 border border-zinc-200 shadow-sm">
        {card.reportImage ? (
          <div className="relative h-28 bg-zinc-100 overflow-hidden">
            <img
              src={card.reportImage}
              alt={card.locationName || '位置照片'}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        ) : (
          <div className="relative h-24 bg-[#F1F3F5] overflow-hidden">
            <div
              className="absolute left-1/2 top-1/2 pointer-events-none grid grid-cols-3"
              style={{
                width: '384px',
                height: '384px',
                transform: `translate(-${(1 + fracX) * 128}px, -${(1 + fracY) * 128}px)`,
                filter: 'saturate(0.72) brightness(1.06) contrast(0.92)',
              }}
            >
              {[-1, 0, 1].map((dy) =>
                [-1, 0, 1].map((dx) => (
                  <img
                    key={`${dx}_${dy}`}
                    src={`/api/map-tile/${zoom}/${tx + dx}/${ty + dy}?style=street`}
                    alt=""
                    className="w-[128px] h-[128px] object-cover block"
                    draggable={false}
                  />
                ))
              )}
            </div>
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-7 h-7 rounded-full bg-emerald-500/25 flex items-center justify-center">
                <div className="w-2.5 h-2.5 rounded-full bg-zinc-900 border-2 border-white shadow" />
              </div>
            </div>
          </div>
        )}
        <div className="px-3.5 py-2.5 border-t border-zinc-100">
          <div className="text-xs font-bold text-zinc-900 truncate">{card.locationName}</div>
          <div className="text-[11px] text-zinc-500 mt-0.5 truncate">
            {card.locationNote || '位置与现场'}
          </div>
        </div>
      </div>
    );
  }

  if (card.kind === 'weather_share') {
    return (
      <div className="w-[244px] rounded-2xl overflow-hidden bg-zinc-900 text-zinc-100 border border-zinc-800 shadow-md">
        <div className="px-3.5 py-2.5 bg-zinc-950 border-b border-zinc-800 flex items-center justify-between text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-bold text-sky-400">
            <CloudSun className="w-4 h-4" />
            <span>天气与温度</span>
          </span>
          <span className="text-zinc-400 truncate max-w-[100px]">{card.weatherCity || '当地'}</span>
        </div>
        <div className="p-3.5 space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold tabular-nums text-white">
              {typeof card.weatherTempC === 'number' ? `${card.weatherTempC}°C` : '--°C'}
            </span>
            <span className="text-xs font-semibold text-zinc-300">
              {card.weatherCondition || '微凉多云'}
              {typeof card.weatherHumidity === 'number' ? ` · 湿度 ${card.weatherHumidity}%` : ''}
            </span>
          </div>
          {card.weatherTip && (
            <div className="text-[11px] text-zinc-400 leading-snug">{card.weatherTip}</div>
          )}
        </div>
      </div>
    );
  }

  if (card.kind === 'timed_letter') {
    const unlockAt = card.unlockAt || message.timestamp;
    const isUnlocked = Date.now() >= unlockAt;
    const dt = new Date(unlockAt);
    const unlockDateLabel = `${dt.getFullYear()}年${dt.getMonth() + 1}月${dt.getDate()}日 ${String(
      dt.getHours()
    ).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;

    const openAnimatedLetter = () => {
      if (!isUnlocked) {
        setLockedShake(true);
        window.setTimeout(() => setLockedShake(false), 550);
        return;
      }
      onOpenTimedLetter?.(message.id);
      setEnvelopeFlapOpen(false);
      setLetterModalOpen(true);
      window.setTimeout(() => {
        setEnvelopeFlapOpen(true);
      }, 120);
    };

    return (
      <>
        <div
          className={`w-[252px] rounded-2xl bg-zinc-900 text-zinc-100 border p-3.5 shadow-md space-y-2 transition-transform ${
            lockedShake ? 'animate-shake border-rose-500/80' : 'border-zinc-800'
          }`}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openAnimatedLetter();
            }}
            className="w-full flex items-center gap-3 text-left"
          >
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border ${
                isUnlocked
                  ? 'bg-violet-950/70 border-violet-700/70 text-violet-300'
                  : 'bg-zinc-950 border-zinc-800 text-amber-400'
              }`}
            >
              {isUnlocked ? <Unlock className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-zinc-100 truncate">
                  {card.letterTitle || '上锁的时间胶囊信'}
                </span>
              </div>
              <div className="text-[11px] text-zinc-400 mt-0.5 tabular-nums leading-snug">
                {isUnlocked ? '已到解锁时间 · 点击拆开信封' : `可打开时间：${unlockDateLabel}`}
              </div>
            </div>
          </button>
          {!isUnlocked && (
            <div className="px-2.5 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800/80 text-[10.5px] text-zinc-400 flex items-center justify-between gap-2">
              <span>{lockedShake ? '未到开启时间，严禁提前拆开' : '封存上锁中，时间到才可查看'}</span>
              <Lock className="w-3 h-3 text-amber-400 shrink-0" />
            </div>
          )}
          {isUnlocked && card.letterReflection && (
            <div className="px-2.5 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-[10.5px] text-zinc-300 truncate">
              我的心得：{card.letterReflection}
            </div>
          )}
        </div>

        {/* Animated Envelope Opening + Full Letter + Reflection Modal */}
        {letterModalOpen && isUnlocked && (
          <div
            onClick={(e) => {
              e.stopPropagation();
              setLetterModalOpen(false);
            }}
            className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[356px] max-h-[86vh] flex flex-col bg-zinc-950 border border-zinc-800 rounded-[28px] shadow-2xl overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between bg-black shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <Mail className="w-4 h-4 text-violet-400 shrink-0" />
                  <span className="text-sm font-bold text-zinc-100 truncate">
                    {card.letterTitle || '时间胶囊信'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setLetterModalOpen(false)}
                  className="w-8 h-8 rounded-full bg-zinc-900 text-zinc-400 hover:text-white flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Envelope Top Flap Animation Visual */}
              <div className="relative h-20 bg-zinc-900/90 border-b border-zinc-800 flex items-center justify-center overflow-hidden shrink-0">
                <div className="relative w-44 h-14 bg-zinc-800 rounded-lg border border-zinc-700 flex items-center justify-center shadow-inner">
                  <div
                    className={`absolute inset-x-0 top-0 h-8 bg-zinc-700 border-b border-zinc-600 origin-top transition-transform duration-700 ${
                      envelopeFlapOpen ? 'animate-envelope-flap' : ''
                    }`}
                    style={{ clipPath: 'polygon(0 0, 100% 0, 50% 100%)' }}
                  />
                  <span className="text-[10.5px] font-bold text-violet-300 tracking-wider mt-2">
                    信封已开启 · {unlockDateLabel}
                  </span>
                </div>
              </div>

              {/* Letter Sheet Sliding Out */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4 phone-scroll animate-letter-slide">
                <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-zinc-400 border-b border-zinc-800 pb-2">
                    <span>
                      发信人：{message.sender === 'character' ? recipientName : '用户'}
                    </span>
                    <span className="tabular-nums">
                      全长 {(card.letterBody || '').length} 字
                    </span>
                  </div>
                  <p className="text-[13px] text-zinc-100 leading-[1.75] whitespace-pre-wrap break-words select-text">
                    {card.letterBody}
                  </p>
                </div>

                {/* Heartfelt Reflection Input */}
                <div className="rounded-2xl bg-zinc-900/80 border border-zinc-800 p-3.5 space-y-2">
                  <div className="text-xs font-bold text-zinc-200">写下读完这封信的心得</div>
                  <textarea
                    rows={3}
                    value={reflectionDraft}
                    onChange={(e) => setReflectionDraft(e.target.value)}
                    placeholder="看完这封等待已久的信，心里有什么感想？写下来保存给这段回忆…"
                    className="w-full px-3 py-2 rounded-xl bg-black border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-600 resize-none"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10.5px] text-zinc-500">
                      {card.letterReflection ? '已保存心得（可随时修改）' : '保存后将记录在信件档案中'}
                    </span>
                    <button
                      type="button"
                      disabled={!reflectionDraft.trim()}
                      onClick={() => {
                        if (!reflectionDraft.trim()) return;
                        onSaveLetterReflection?.(message.id, reflectionDraft.trim());
                        setLetterModalOpen(false);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-white disabled:opacity-40 text-black text-xs font-bold inline-flex items-center gap-1"
                    >
                      <Send className="w-3 h-3" />
                      <span>保存心得</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  if (card.kind === 'user_photo' && (card.reportImage || card.videoUrl)) {
    const isVideo = card.mediaType === 'video' && Boolean(card.videoUrl);
    return (
      <>
        <div className="w-[208px] rounded-2xl overflow-hidden bg-white border border-zinc-200/90 shadow-xs">
          {isVideo ? (
            <div className="relative bg-black">
              <video
                src={card.videoUrl}
                poster={card.reportImage || undefined}
                controls
                playsInline
                preload="metadata"
                onClick={(e) => e.stopPropagation()}
                className="w-full max-h-[250px] object-cover block bg-black"
              />
              <div className="px-2.5 py-1.5 bg-zinc-950/90 text-white/90 flex items-center justify-between gap-2 text-[10.5px]">
                <span className="inline-flex items-center gap-1 font-medium">
                  <Video className="w-3 h-3 text-emerald-400" />
                  <span>
                    影片{card.videoDurationSec ? ` · ${card.videoDurationSec}s` : ''}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPreviewPhotoOpen(true);
                  }}
                  className="text-zinc-300 hover:text-white underline underline-offset-2"
                >
                  放大播放
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setPreviewPhotoOpen(true);
              }}
              className="block w-full relative group focus:outline-none"
            >
              <img
                src={card.reportImage}
                alt={card.photoCaption || '发送的照片'}
                referrerPolicy="no-referrer"
                className="w-full max-h-[250px] object-cover block"
              />
              <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-black/55 text-[10px] font-medium text-white/95 opacity-90 group-hover:opacity-100">
                {card.mediaType === 'video' ? '影片封面' : '查看大图'}
              </span>
            </button>
          )}
          {card.photoCaption && (
            <div className="px-2.5 py-1.5 text-[11px] text-zinc-600 bg-white border-t border-zinc-100 leading-snug">
              {card.photoCaption}
            </div>
          )}
        </div>

        {previewPhotoOpen && (
          <div
            onClick={(e) => {
              e.stopPropagation();
              setPreviewPhotoOpen(false);
            }}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex flex-col items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-[340px] w-full rounded-2xl overflow-hidden bg-zinc-950 shadow-2xl border border-white/15"
            >
              <button
                type="button"
                aria-label={isVideo ? '关闭影片' : '关闭大图'}
                onClick={() => setPreviewPhotoOpen(false)}
                className="absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80"
              >
                <X className="w-4 h-4" />
              </button>
              {isVideo ? (
                <video
                  src={card.videoUrl}
                  poster={card.reportImage || undefined}
                  controls
                  autoPlay
                  playsInline
                  className="w-full max-h-[70vh] object-contain bg-black"
                />
              ) : (
                <img
                  src={card.reportImage}
                  alt={card.photoCaption || '照片大图'}
                  referrerPolicy="no-referrer"
                  className="w-full max-h-[70vh] object-contain bg-black"
                />
              )}
              {card.photoCaption && (
                <div className="px-4 py-2.5 text-xs text-zinc-200 bg-zinc-900/95">
                  {card.photoCaption}
                </div>
              )}
            </div>
          </div>
        )}
      </>
    );
  }

  if (card.kind === 'report') {
    const dt = new Date(message.timestamp);
    const timeLabel = `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
    if (card.isCharPhoto && card.reportImage) {
      return (
        <>
          <div className="w-[228px] rounded-[20px] overflow-hidden bg-white text-zinc-900 border border-zinc-200 shadow-sm">
            <div className="px-3 py-2 flex items-center justify-between text-[10.5px] border-b border-zinc-100 bg-zinc-50">
              <span className="inline-flex items-center gap-1.5 font-semibold tracking-wide text-amber-600">
                <Camera className="w-3.5 h-3.5" />
                <span>实时报备</span>
              </span>
              <span className="tabular-nums text-zinc-400">{timeLabel}</span>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setPreviewPhotoOpen(true);
              }}
              className="block w-full relative group focus:outline-none p-2 pb-1.5"
            >
              <div className="rounded-xl overflow-hidden border border-zinc-200/80 relative">
                <img
                  src={card.reportImage}
                  alt={card.photoCaption || 'Load 的拍照报备'}
                  referrerPolicy="no-referrer"
                  className="w-full aspect-[3/4] object-cover"
                />
                <span className="absolute bottom-2 left-2 right-2 px-2 py-1 rounded-lg bg-black/55 backdrop-blur-xs text-[10px] text-white/95 flex items-center justify-between gap-1.5">
                  <span className="truncate">{card.photoCaption || '现场抓拍'}</span>
                  <span className="text-amber-300 shrink-0">放大</span>
                </span>
              </div>
            </button>
            {card.reportDetail && (
              <div className="px-3 pb-2.5 pt-0.5 text-[11.5px] text-zinc-700 leading-snug">
                {card.reportDetail}
              </div>
            )}
          </div>

          {previewPhotoOpen && (
            <div
              onClick={(e) => {
                e.stopPropagation();
                setPreviewPhotoOpen(false);
              }}
              className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex flex-col items-center justify-center p-4"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="relative max-w-[340px] w-full rounded-2xl overflow-hidden bg-stone-950 shadow-2xl border border-white/15"
              >
                <button
                  type="button"
                  aria-label="关闭大图"
                  onClick={() => setPreviewPhotoOpen(false)}
                  className="absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full bg-black/55 text-white flex items-center justify-center hover:bg-black/80"
                >
                  <X className="w-4 h-4" />
                </button>
                <img
                  src={card.reportImage}
                  alt={card.photoCaption || 'Load 报备照片'}
                  referrerPolicy="no-referrer"
                  className="w-full max-h-[65vh] object-contain bg-black"
                />
                {(card.photoCaption || card.reportDetail) && (
                  <div className="px-4 py-3 text-xs text-stone-200 bg-stone-900/95 space-y-1">
                    {card.photoCaption && (
                      <div className="text-[11px] text-stone-400">{card.photoCaption}</div>
                    )}
                    {card.reportDetail && <div>{card.reportDetail}</div>}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      );
    }

    return (
      <div className="w-[248px] rounded-2xl overflow-hidden bg-white text-zinc-900 border border-zinc-200 shadow-sm">
        <div className="px-3.5 py-2.5 bg-zinc-50 border-b border-zinc-100 flex items-center justify-between">
          <div className="inline-flex items-center gap-2">
            <span className="w-5 h-5 rounded-md bg-zinc-900 text-white flex items-center justify-center">
              <ClipboardCheck className="w-3 h-3" />
            </span>
            <span className="text-[11.5px] font-extrabold text-zinc-900">
              {card.reportCategory || '日常报备'}
            </span>
          </div>
          <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-700 tabular-nums">
            已报备 · {timeLabel}
          </span>
        </div>
        <div className="p-3.5 space-y-2.5">
          {card.reportImage && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setPreviewPhotoOpen(true);
              }}
              className="block w-full rounded-xl overflow-hidden border border-zinc-200 relative group"
            >
              <img
                src={card.reportImage}
                alt="拍照报备附图"
                referrerPolicy="no-referrer"
                className="w-full h-36 object-cover"
              />
              <span className="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded bg-black/60 text-[10px] font-semibold text-white">
                查看大图
              </span>
            </button>
          )}
          <p className="text-[12px] text-zinc-700 leading-relaxed whitespace-pre-wrap">
            {card.reportDetail}
          </p>
        </div>

        {previewPhotoOpen && card.reportImage && (
          <div
            onClick={(e) => {
              e.stopPropagation();
              setPreviewPhotoOpen(false);
            }}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-[340px] w-full rounded-2xl overflow-hidden bg-zinc-950 border border-white/15 shadow-2xl"
            >
              <button
                type="button"
                aria-label="关闭大图"
                onClick={() => setPreviewPhotoOpen(false)}
                className="absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
              <img src={card.reportImage} alt="报备大图" className="w-full max-h-[65vh] object-contain" />
            </div>
          </div>
        )}
      </div>
    );
  }

  if (card.kind === 'shop_gift') {
    const isFromChar = Boolean(card.fromChar || card.payForMode === 'from_char');
    const usedUserPhone = Boolean(card.usedUserPhone);
    const accepted = card.status === 'accepted';
    const canClaim = isFromChar && !accepted && Boolean(onRequestClaimCard);

    // Order cards use crisp white surface with subtle light-gray header
    const cardToneClass = 'bg-white border-zinc-200 text-zinc-900';
    const headerToneClass = 'bg-zinc-50 border-zinc-100';
    const labelToneClass = 'text-zinc-800';

    return (
      <button
        type="button"
        disabled={!canClaim}
        onClick={(e) => {
          e.stopPropagation();
          if (canClaim) onRequestClaimCard?.(message);
        }}
        className={`w-[244px] text-left rounded-2xl overflow-hidden border shadow-sm transition-transform ${cardToneClass} ${
          canClaim
            ? 'hover:brightness-[0.99] active:scale-[0.98] cursor-pointer'
            : 'cursor-default'
        }`}
      >
        <div
          className={`px-3.5 py-2.5 border-b flex items-center justify-between text-[11px] ${headerToneClass}`}
        >
          <span className={`inline-flex items-center gap-1 font-bold ${labelToneClass}`}>
            <ShoppingBag className="w-3.5 h-3.5" />
            {isFromChar
              ? usedUserPhone
                ? `${recipientName} 用你手机下单`
                : `${recipientName} 下单送给你`
              : `送给 ${recipientName} 的礼物`}
          </span>
          <span className={`font-semibold ${labelToneClass}`}>
            {isFromChar ? (accepted ? '已签收' : '点击确认收货') : '已扣款'}
          </span>
        </div>
        <div className="p-3.5 space-y-1.5 bg-white">
          <div className="text-xs font-bold leading-snug text-zinc-900">{card.productName}</div>
          <div className="flex items-center justify-between text-xs pt-0.5">
            <span className="text-[11px] text-zinc-500">{card.productCategory || '虚拟商城'}</span>
            <span className={`font-bold tabular-nums ${labelToneClass}`}>
              {currencySymbol}{(card.productPrice || 0).toFixed(2)}
            </span>
          </div>
          {card.addressTitle && (
            <div className="text-[11px] text-zinc-500 truncate pt-1 border-t border-zinc-100">
              寄往：{card.addressTitle}
            </div>
          )}
        </div>
      </button>
    );
  }

  if (card.kind === 'takeout_gift') {
    const accepted = card.status === 'accepted';
    const canClaim = !accepted && Boolean(onRequestClaimCard);
    const titleText = card.takeoutFoodTitle || card.productName || '神秘暖心外卖';
    const shopText = card.takeoutShopName || card.productCategory || '外卖专送';
    const priceNum = card.takeoutPrice ?? card.productPrice ?? 0;

    return (
      <button
        type="button"
        disabled={!canClaim}
        onClick={(e) => {
          e.stopPropagation();
          if (canClaim) onRequestClaimCard?.(message);
        }}
        className={`w-[244px] text-left rounded-2xl overflow-hidden border shadow-sm transition-transform bg-white border-zinc-200 text-zinc-900 ${
          canClaim ? 'hover:brightness-[0.99] active:scale-[0.98] cursor-pointer' : 'cursor-default'
        }`}
      >
        <div className="px-3.5 py-2.5 bg-zinc-50 border-b border-zinc-100 flex items-center justify-between text-[11px]">
          <span className="inline-flex items-center gap-1 font-bold text-zinc-800">
            <UtensilsCrossed className="w-3.5 h-3.5" />
            {recipientName} 给你点了外卖
          </span>
          <span className="font-semibold text-zinc-800">
            {accepted ? '已签收' : '点击确认'}
          </span>
        </div>
        <div className="p-3.5 space-y-1.5 bg-white">
          <div className="text-xs font-bold leading-snug text-zinc-900">{titleText}</div>
          <div className="flex items-center justify-between text-xs pt-0.5">
            <span className="text-[11px] text-zinc-500 truncate pr-2">{shopText}</span>
            <span className="font-bold tabular-nums text-zinc-800 shrink-0">
              {currencySymbol}
              {priceNum.toFixed(2)}
            </span>
          </div>
          {card.addressTitle && (
            <div className="text-[11px] text-zinc-500 truncate pt-1 border-t border-zinc-100">
              送往：{card.addressTitle}
            </div>
          )}
        </div>
      </button>
    );
  }

  if (card.kind === 'pay_request') {
    const accepted = card.status === 'accepted';
    return (
      <div className="w-[244px] rounded-2xl overflow-hidden bg-white text-zinc-900 border border-zinc-200 shadow-sm">
        <div className="px-3.5 py-2.5 bg-zinc-50 border-b border-zinc-100 flex items-center justify-between text-[11px]">
          <span className="inline-flex items-center gap-1 font-bold text-zinc-800">
            <HandCoins className="w-3.5 h-3.5 text-zinc-700" />
            请 {recipientName} 代付
          </span>
          <span className={accepted ? 'text-zinc-900 font-semibold' : 'text-zinc-500'}>
            {accepted ? '已代付' : '等待买单'}
          </span>
        </div>
        <div className="p-3.5 space-y-1.5 bg-white">
          <div className="text-xs font-bold text-zinc-900 leading-snug">{card.productName}</div>
          <div className="flex items-center justify-between pt-0.5">
            <span className="text-[11px] text-zinc-500">{card.productCategory || '虚拟商城'}</span>
            <span className="text-base font-bold text-zinc-900 tabular-nums">
              {currencySymbol}{(card.productPrice || 0).toFixed(2)}
            </span>
          </div>
          {card.addressTitle && (
            <div className="text-[11px] text-zinc-500 truncate pt-1 border-t border-zinc-100">
              收货点：{card.addressTitle}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (card.kind === 'sticker') {
    if (card.stickerImage) {
      return (
        <div className="inline-flex flex-col items-center">
          <img
            src={card.stickerImage}
            alt={card.stickerDescription || card.stickerLabel || '表情贴图'}
            referrerPolicy="no-referrer"
            className="max-w-[124px] max-h-[124px] object-contain rounded-xl shadow-2xs"
          />
        </div>
      );
    }
    return (
      <StickerArtwork
        builtinKey={card.stickerBuiltinKey || 'meme_secret_watch'}
        label={card.stickerLabel}
        hideLabel
      />
    );
  }

  if (card.kind === 'voice') {
    const isPlaying = playingVoiceMsgId === message.id;
    const isLoading = loadingVoiceMsgId === message.id;
    const isMe = message.sender === 'user';
    const voiceKind = card.voiceKind || 'speech';
    const kindLabel =
      voiceKind === 'singing' ? '清唱' : voiceKind === 'recording' ? '录音' : '语音';
    const duration = card.voiceDurationSec || 5;
    const barWidth = Math.min(220, Math.max(146, 132 + duration * 6));

    return (
      <div
        style={{ width: `${barWidth}px` }}
        className={`rounded-2xl border px-3 py-2.5 shadow-2xs space-y-1.5 ${
          isMe
            ? 'bg-[#EAF8C6] border-[#d6e8ad] text-stone-900'
            : 'bg-white border-stone-200/80 text-stone-900'
        }`}
      >
        <button
          type="button"
          disabled={isLoading}
          onClick={(e) => {
            e.stopPropagation();
            if (isLoading) return;
            onPlayVoiceCard?.(message.id, card, Boolean(voiceErrorMsg));
          }}
          className="w-full flex items-center justify-between gap-2 text-left disabled:opacity-80"
        >
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <span
              className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                isLoading
                  ? 'bg-stone-800 text-white'
                  : isPlaying
                  ? 'bg-stone-900 text-white animate-pulse'
                  : isMe
                  ? 'bg-[#d6e8ad]/80 text-stone-800'
                  : 'bg-stone-100 text-stone-700'
              }`}
            >
              {isLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : isPlaying ? (
                <Square className="w-3 h-3" />
              ) : voiceKind === 'singing' ? (
                <Music className="w-3.5 h-3.5" />
              ) : voiceKind === 'recording' ? (
                <Mic className="w-3.5 h-3.5" />
              ) : (
                <AudioLines className="w-3.5 h-3.5" />
              )}
            </span>
            <span className="text-[11px] font-bold truncate">
              {card.voiceTitle || `${recipientName} 的${kindLabel}`}
            </span>
          </span>
          <span className="text-[11px] font-bold tabular-nums text-stone-500 shrink-0">
            {isLoading ? '加载中' : isPlaying ? '播放中' : `${duration}"`}
          </span>
        </button>

        {voiceErrorMsg && !isLoading && (
          <div className="flex items-center justify-between gap-1.5 rounded-lg bg-rose-50 border border-rose-200 px-2 py-1 text-[10px] text-rose-700">
            <span className="truncate">{voiceErrorMsg}</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPlayVoiceCard?.(message.id, card, true);
              }}
              className="inline-flex items-center gap-0.5 font-bold text-rose-600 hover:text-rose-800 shrink-0"
            >
              <RotateCcw className="w-2.5 h-2.5" />
              <span>重试</span>
            </button>
          </div>
        )}

        {card.voiceZhText && (
          <div className="pt-1 border-t border-stone-200/70 text-[11px] leading-snug">
            <div className="text-stone-600 break-words">{card.voiceZhText}</div>
          </div>
        )}
      </div>
    );
  }

  if (card.kind === 'call_summary') {
    const isMe = message.sender === 'user';
    const totalSec = Math.max(0, Math.round(card.callDurationSec || 0));
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    const durationText =
      mins > 0
        ? `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
        : `00:${String(secs).padStart(2, '0')}`;
    const isVideo = card.callMode === 'video';
    const isMissed =
      card.callStatus === 'missed' ||
      totalSec <= 0 ||
      message.text.includes('未接通') ||
      card.callEndedReason === '未接通';

    const chatBubbleStyle = isMe
      ? bubbleTheme === 'wechat'
        ? 'bg-[#95EC69] text-stone-900 rounded-2xl rounded-tr-xs shadow-2xs'
        : bubbleTheme === 'slate'
        ? 'bg-slate-700 text-white rounded-2xl rounded-tr-xs shadow-2xs'
        : bubbleTheme === 'mist'
        ? 'bg-stone-200 text-stone-900 rounded-2xl rounded-tr-xs shadow-2xs'
        : 'bg-[#EAF8C6] text-stone-900 rounded-2xl rounded-tr-xs border border-[#d6e8ad] shadow-2xs'
      : 'bg-white text-stone-900 rounded-2xl rounded-tl-xs border border-stone-200/80 shadow-xs';

    const subTextColor =
      isMe && bubbleTheme === 'slate' ? 'text-slate-200/90' : 'text-stone-600';
    const iconAccentColor =
      isMissed
        ? isMe && bubbleTheme === 'slate'
          ? 'text-rose-300'
          : 'text-rose-600'
        : isMe && bubbleTheme === 'slate'
        ? 'text-white'
        : 'text-stone-800';

    if (isMissed) {
      return (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClickRedialCard?.(card.callMode || 'audio');
          }}
          className={`text-left px-3.5 py-2.5 space-y-1 transition-all hover:brightness-[0.98] active:scale-[0.98] cursor-pointer ${chatBubbleStyle}`}
        >
          <div className="flex items-center gap-2 text-[13px] font-semibold">
            {isVideo ? (
              <Video className={`w-3.5 h-3.5 shrink-0 ${iconAccentColor}`} />
            ) : (
              <Phone className={`w-3.5 h-3.5 shrink-0 ${iconAccentColor}`} />
            )}
            <span>{isVideo ? '视频通话' : '语音通话'} · 未接通</span>
          </div>
          <div className={`text-[11px] ${subTextColor}`}>
            点击重新拨号
          </div>
        </button>
      );
    }

    return (
      <div className={`px-3.5 py-2.5 space-y-1 ${chatBubbleStyle}`}>
        <div className="flex items-center gap-2 text-[13px] font-medium">
          {isVideo ? (
            <Video className={`w-3.5 h-3.5 shrink-0 ${iconAccentColor}`} />
          ) : (
            <Phone className={`w-3.5 h-3.5 shrink-0 ${iconAccentColor}`} />
          )}
          <span>
            {isVideo ? '视频通话已结束' : '语音通话已结束'} · 通话时长 {durationText}
          </span>
        </div>
        {card.callEndedReason && (
          <div className={`text-[11px] leading-snug ${subTextColor}`}>
            挂断原因：{card.callEndedReason}
          </div>
        )}
      </div>
    );
  }

  if (card.kind === 'remark_screenshot') {
    const dt = new Date(card.screenshotCapturedAt || message.timestamp);
    const timeLabel = `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
    const remarkText = (card.screenshotRemark || '').trim() || card.screenshotUserName || '未设置备注';
    const origName = card.screenshotUserName || '你';
    const ownerName = card.screenshotOwnerName || recipientName;

    return (
      <div className="w-[238px] rounded-[20px] overflow-hidden bg-white text-zinc-900 border border-zinc-200 shadow-md select-none">
        {/* Mini mock phone screenshot status bar */}
        <div className="px-3 py-1.5 bg-[#F7F8FA] border-b border-zinc-200/80 flex items-center justify-between text-[10px] text-zinc-500">
          <span className="tabular-nums font-semibold text-zinc-700">{timeLabel}</span>
          <span className="inline-flex items-center gap-1 text-zinc-400">
            <Camera className="w-2.5 h-2.5" />
            <span>{ownerName} 的手机截屏</span>
          </span>
        </div>

        {/* Mock WeChat Contact Info Header */}
        <div className="px-3.5 py-2 border-b border-zinc-100 flex items-center justify-between text-[11px] text-zinc-500">
          <span>‹ 朋友资料</span>
          <span className="tracking-widest text-zinc-400">···</span>
        </div>

        {/* Profile Row */}
        <div className="px-3.5 py-3 flex items-center gap-3">
          <AvatarImg
            src={card.screenshotUserAvatar || ''}
            name={origName}
            sizeClass="w-12 h-12"
            roundedClass="rounded-xl"
          />
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="text-[14px] font-extrabold text-zinc-900 truncate">
              {remarkText}
            </div>
            <div className="text-[10.5px] text-zinc-500 truncate">
              昵称：{origName}
            </div>
            <div className="text-[10px] text-amber-600 font-semibold truncate">
              ★ 星标朋友
            </div>
          </div>
        </div>

        {/* Remark Detail Row */}
        <div className="mx-3.5 mb-3 rounded-xl bg-[#F7F8FA] border border-zinc-200/70 px-3 py-2 flex items-center justify-between text-[11px]">
          <span className="text-zinc-500">当前备注</span>
          <span className="font-bold text-zinc-900 truncate max-w-[125px]">{remarkText}</span>
        </div>
      </div>
    );
  }

  return null;
};

interface BankServiceCardRendererProps {
  card: BankServiceCardPayload;
  onOpenCardDetail?: (card: BankServiceCardPayload) => void;
  onConfirmUnbindCard?: (confirmed: boolean) => void;
}

export const BankServiceCardRenderer: React.FC<BankServiceCardRendererProps> = ({
  card,
  onOpenCardDetail,
  onConfirmUnbindCard,
}) => {
  const [confirmClicked, setConfirmClicked] = useState(false);

  if (card.kind === 'bank_receipt') {
    const dt = new Date(card.paidAt || Date.now());
    const dateStr = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
      dt.getDate()
    ).padStart(2, '0')} ${String(dt.getHours()).padStart(2, '0')}:${String(
      dt.getMinutes()
    ).padStart(2, '0')}:${String(dt.getSeconds()).padStart(2, '0')}`;

    return (
      <div className="w-[248px] rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-800 shadow-md text-zinc-100">
        <div className="px-3.5 py-2.5 bg-zinc-900 border-b border-zinc-800 text-white flex items-center justify-between text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-bold">
            <ReceiptText className="w-3.5 h-3.5 text-emerald-400" />
            <span>电子发票 · 充值确认截图</span>
          </span>
          <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[9.5px] font-bold">
            入账成功
          </span>
        </div>

        <div className="p-3.5 space-y-2.5 bg-zinc-950">
          <div className="text-center py-2 border-b border-dashed border-zinc-800">
            <div className="text-[10.5px] text-zinc-400">充值入账金额（人民币）</div>
            <div className="text-2xl font-extrabold tabular-nums text-emerald-400 mt-0.5">
              +¥{(card.amount || 0).toFixed(2)}
            </div>
          </div>

          <div className="space-y-1 text-[11px]">
            <div className="flex justify-between gap-2">
              <span className="text-zinc-400">收款账户</span>
              <span className="font-bold text-white">{card.targetLabel || '零钱包'}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-zinc-400">发票编号</span>
              <span className="font-mono text-[10.5px] text-zinc-300">{card.invoiceNo}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-zinc-400">交易单号</span>
              <span className="font-mono text-[10.5px] text-zinc-300 truncate max-w-[140px]">
                {card.orderNo}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-zinc-400">入账时间</span>
              <span className="tabular-nums text-[10.5px] text-zinc-300">{dateStr}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setConfirmClicked(true)}
            className={`w-full py-1.5 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 border transition-colors ${
              confirmClicked
                ? 'bg-emerald-950/60 border-emerald-700/60 text-emerald-300'
                : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-700 text-zinc-200'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{confirmClicked ? '本人已确认到账截图' : '确认金额与发票无误'}</span>
          </button>
        </div>
      </div>
    );
  }

  if (card.kind === 'bank_bill') {
    return (
      <div className="w-[248px] rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-800 shadow-md text-zinc-100">
        <div className="px-3.5 py-2.5 bg-zinc-900 border-b border-zinc-800 text-white flex items-center justify-between text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-bold">
            <FileSpreadsheet className="w-3.5 h-3.5 text-sky-400" />
            <span>个人账目汇总图卡</span>
          </span>
          <span className="text-[10px] text-zinc-400">银行直出</span>
        </div>

        <div className="p-3.5 space-y-2.5">
          <div className="grid grid-cols-3 gap-1.5 bg-zinc-900 border border-zinc-800 rounded-xl p-2 text-center">
            <div>
              <div className="text-[9.5px] text-zinc-400">总入账</div>
              <div className="text-[11px] font-extrabold text-emerald-400 tabular-nums">
                +¥{(card.totalIncome || 0).toFixed(0)}
              </div>
            </div>
            <div>
              <div className="text-[9.5px] text-zinc-400">总支出</div>
              <div className="text-[11px] font-extrabold text-rose-400 tabular-nums">
                -¥{(card.totalExpense || 0).toFixed(0)}
              </div>
            </div>
            <div>
              <div className="text-[9.5px] text-zinc-400">当前余额</div>
              <div className="text-[11px] font-extrabold text-white tabular-nums">
                ¥{(card.currentBalance || 0).toFixed(0)}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[10.5px] font-bold text-zinc-400">近期流水明细</div>
            {(card.recentItems || []).length === 0 ? (
              <div className="text-[11px] text-zinc-500">暂无账目明细</div>
            ) : (
              (card.recentItems || []).map((item, idx) => (
                <div
                  key={`${item.title}_${idx}`}
                  className="flex items-center justify-between gap-2 text-[11px] border-b border-zinc-800 pb-1 last:border-none last:pb-0"
                >
                  <div className="min-w-0">
                    <div className="text-white font-bold truncate">{item.title}</div>
                    <div className="text-[9.5px] text-zinc-400 truncate">{item.subtitle}</div>
                  </div>
                  <span
                    className={`font-bold tabular-nums shrink-0 ${
                      item.type === 'income' ? 'text-emerald-400' : 'text-zinc-300'
                    }`}
                  >
                    {item.type === 'income' ? '+' : '-'}¥{item.amount.toFixed(2)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    );
  }

  if (card.kind === 'bank_transfer_list') {
    const items = card.transferItems || [];
    const total = items.reduce((acc, t) => acc + t.amount, 0);
    return (
      <button
        type="button"
        onClick={() => onOpenCardDetail?.(card)}
        className="w-[248px] text-left rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-800 shadow-md text-zinc-100 hover:border-zinc-600 transition-colors"
      >
        <div className="px-3.5 py-2.5 bg-zinc-900 border-b border-zinc-800 text-white flex items-center justify-between text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-bold">
            <ArrowLeftRight className="w-3.5 h-3.5 text-amber-300" />
            <span>转给 Load 的转账记录</span>
          </span>
          <span className="text-[10px] text-zinc-400">{items.length} 笔</span>
        </div>

        <div className="p-3.5 space-y-2">
          <div className="flex items-center justify-between text-[11px] px-2.5 py-1.5 rounded-xl bg-amber-950/40 border border-amber-800/50">
            <span className="text-zinc-300">累计转出金额</span>
            <span className="font-extrabold tabular-nums text-rose-400">¥{total.toFixed(2)}</span>
          </div>

          <div className="space-y-1.5">
            {items.slice(0, 3).map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-2 text-[11px] rounded-lg px-2 py-1.5 bg-zinc-900"
              >
                <div className="min-w-0">
                  <div className="font-bold text-white truncate">{t.title}</div>
                  <div className="text-[9.5px] text-zinc-400 truncate">{t.subtitle}</div>
                </div>
                <span className="font-bold tabular-nums shrink-0 text-rose-400">
                  -¥{t.amount.toFixed(2)}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-1 flex items-center justify-end gap-0.5 text-[10.5px] font-bold text-zinc-300">
            <span>点击查看完整记录明细</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </div>
        </div>
      </button>
    );
  }

  if (card.kind === 'bank_purchase_list') {
    const items = card.purchaseItems || [];
    const total = items.reduce((acc, t) => acc + t.amount, 0);
    return (
      <button
        type="button"
        onClick={() => onOpenCardDetail?.(card)}
        className="w-[248px] text-left rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-800 shadow-md text-zinc-100 hover:border-zinc-600 transition-colors"
      >
        <div className="px-3.5 py-2.5 bg-zinc-900 border-b border-zinc-800 text-white flex items-center justify-between text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-bold">
            <ShoppingBag className="w-3.5 h-3.5 text-sky-400" />
            <span>购买商品与代买记录</span>
          </span>
          <span className="text-[10px] text-zinc-400">{items.length} 笔</span>
        </div>

        <div className="p-3.5 space-y-2">
          <div className="flex items-center justify-between text-[11px] px-2.5 py-1.5 rounded-xl bg-sky-950/40 border border-sky-800/50">
            <span className="text-zinc-300">消费总金额</span>
            <span className="font-extrabold tabular-nums text-white">¥{total.toFixed(2)}</span>
          </div>

          <div className="space-y-1.5">
            {items.slice(0, 3).map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 text-[11px] rounded-lg px-2 py-1.5 bg-zinc-900"
              >
                <div className="min-w-0">
                  <div className="font-bold text-white truncate">{item.title}</div>
                  <div className="text-[9.5px] text-zinc-400 truncate">{item.categoryLabel}</div>
                </div>
                <span className="font-bold tabular-nums shrink-0 text-white">
                  -¥{item.amount.toFixed(2)}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-1 flex items-center justify-end gap-0.5 text-[10.5px] font-bold text-zinc-300">
            <span>点击查看完整购买明细</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </div>
        </div>
      </button>
    );
  }

  if (card.kind === 'bank_unbind_confirm') {
    const resolved = Boolean(card.confirmResolved);
    return (
      <div className="w-[248px] rounded-2xl overflow-hidden bg-zinc-950 border border-rose-800/60 shadow-md text-zinc-100">
        <div className="px-3.5 py-2.5 bg-rose-600 text-white flex items-center justify-between text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-bold">
            <Unlink className="w-3.5 h-3.5" />
            <span>解绑亲属卡二次确认</span>
          </span>
        </div>
        <div className="p-3.5 space-y-2.5">
          <div className="text-[11.5px] text-zinc-200 leading-relaxed">
            确定要解除绑定亲属卡吗？解绑后将进入{' '}
            <span className="font-bold text-rose-400">
              {card.cooldownHours || 48} 小时（2天）
            </span>{' '}
            冷却期，期间无法重新绑定。
          </div>
          {!resolved ? (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onConfirmUnbindCard?.(false)}
                className="py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 text-[11px] font-bold"
              >
                暂不解绑
              </button>
              <button
                type="button"
                onClick={() => onConfirmUnbindCard?.(true)}
                className="py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold"
              >
                确认解绑
              </button>
            </div>
          ) : (
            <div className="text-center py-1 rounded-xl bg-zinc-900 text-[11px] text-zinc-400">
              已处理本次确认
            </div>
          )}
        </div>
      </div>
    );
  }

  return null;
};
