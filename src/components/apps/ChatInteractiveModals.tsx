import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Delete,
  ChevronDown,
  Camera,
  MapPin,
  Clock,
  ClipboardCheck,
  Check,
  CreditCard,
  Loader2,
  AlertTriangle,
  Sparkles,
  Crosshair,
  RefreshCw,
  Image as ImageIcon,
} from 'lucide-react';
import { ChatCardPayload, EngineConfig, ReportCategory, UserLocationSnapshot } from '../../types';
import { readJsonSafe, toCustomApiPayload } from '../../utils/apiClient';
import { getBrowserCoords, getIpApproxCoords, resolveLocationFromCoords } from '../../utils/environment';
import { compressImageFile } from '../../utils/imageCompress';
import { playCardTapWaitTone, playPaymentSuccessChime } from '../../utils/sound';
import { PosCardTerminalStage } from '../PosCardTerminalModal';

export interface SimpleExtraCard {
  id: string;
  name: string;
  cardNumber: string;
  createdAt: number;
}

interface PaymentModalProps {
  mode: 'transfer' | 'red_packet';
  recipientName: string;
  balance: number;
  familyCardBound?: boolean;
  familyCardRemaining?: number;
  familyCardOwnerName?: string;
  allowFamilyCard?: boolean;
  extraCards?: SimpleExtraCard[];
  onAddExtraCard?: (name: string) => SimpleExtraCard | void;
  initialAmount?: number;
  initialNote?: string;
  skipAmountStep?: boolean;
  onTopUpBalance?: () => void;
  onClose: () => void;
  onConfirm: (payload: ChatCardPayload, usedFamilyCard?: boolean, cardLabel?: string) => void;
}

export const PaymentTicketModal: React.FC<PaymentModalProps> = ({
  mode,
  recipientName,
  balance,
  familyCardBound = false,
  familyCardRemaining = 0,
  familyCardOwnerName = 'Load',
  allowFamilyCard = true,
  extraCards = [],
  initialAmount,
  initialNote,
  skipAmountStep = false,
  onClose,
  onConfirm,
}) => {
  const [step, setStep] = useState<'amount' | 'pin' | 'swiping' | 'success'>(
    skipAmountStep ? 'pin' : 'amount'
  );
  const [paySource, setPaySource] = useState<string>(
    allowFamilyCard && familyCardBound ? 'family_card' : 'wallet'
  );
  const [amountInput, setAmountInput] = useState(
    typeof initialAmount === 'number' ? initialAmount.toFixed(2) : '52.00'
  );
  const [note, setNote] = useState(
    initialNote || (mode === 'transfer' ? `转账给 ${recipientName}` : '给你买杯冰美式')
  );
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [successNoticeVisible, setSuccessNoticeVisible] = useState(false);

  const hasSubmittedRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const parsedAmount = Math.max(0, Number(parseFloat(amountInput || '0').toFixed(2)));
  const useFamily = allowFamilyCard && familyCardBound && paySource === 'family_card';
  const selectedExtraCard = extraCards.find((c) => c.id === paySource) || null;
  const activeCardLabel = useFamily
    ? `${familyCardOwnerName}的亲属卡`
    : selectedExtraCard
    ? `${selectedExtraCard.name} (${selectedExtraCard.cardNumber.slice(-4)})`
    : '我的主卡';
  const activeLimit = useFamily ? familyCardRemaining : balance;
  const now = new Date();
  const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(now.getDate()).padStart(2, '0')}`;
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}`;

  const triggerSingleSwipePay = (currentPin: string) => {
    if (hasSubmittedRef.current) return;
    if (currentPin.length < 6) {
      setError('请输入完整的 6 位支付密码');
      return;
    }
    if (parsedAmount <= 0) {
      setError('请输入大于 0 的金额');
      return;
    }
    if (parsedAmount > activeLimit) {
      setError(useFamily ? '亲属卡额度不足' : '当前余额不足');
      setPin('');
      return;
    }
    hasSubmittedRef.current = true;
    setError('');
    setSuccessNoticeVisible(false);
    setStep('swiping');
    playCardTapWaitTone();

    const t1 = window.setTimeout(() => {
      setStep('success');
      const tNotice = window.setTimeout(() => {
        setSuccessNoticeVisible(true);
        playPaymentSuccessChime();
      }, 960);
      timersRef.current.push(tNotice);
      const t2 = window.setTimeout(() => {
        onConfirm(
          {
            kind: mode,
            amount: parsedAmount,
            note: note.trim() || (mode === 'transfer' ? `转账给 ${recipientName}` : '一点小心意'),
            status: 'pending',
            ticketNo: `EB${Date.now().toString().slice(-6)}`,
          },
          useFamily,
          activeCardLabel
        );
      }, 2050);
      timersRef.current.push(t2);
    }, 3000);
    timersRef.current.push(t1);
  };

  const goPinStep = () => {
    if (!parsedAmount || parsedAmount <= 0) {
      setError('请输入大于 0 的金额');
      return;
    }
    if (parsedAmount > activeLimit) {
      setError(useFamily ? '亲属卡本月剩余额度不足，可切回我的钱包' : '当前余额不足，可前往微信找银行客服充值');
      return;
    }
    setError('');
    setStep('pin');
  };

  const handleDigit = (d: string) => {
    if (hasSubmittedRef.current || pin.length >= 6) return;
    const next = pin + d;
    setPin(next);
    if (next.length === 6) {
      window.setTimeout(() => {
        triggerSingleSwipePay(next);
      }, 120);
    }
  };

  const handleBackspace = () => {
    if (hasSubmittedRef.current) return;
    setPin((prev) => prev.slice(0, -1));
  };

  const handlePaySubmit = () => {
    triggerSingleSwipePay(pin);
  };

  return (
    <div
      className="absolute inset-0 z-40 bg-black/45 backdrop-blur-sm flex items-end justify-center"
      onClick={step === 'swiping' || step === 'success' ? undefined : onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full bg-white text-zinc-900 rounded-t-[32px] px-5 pt-5 pb-6 shadow-2xl border-t border-zinc-200"
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between mb-4">
          <div>
            <div className="text-[11px] font-bold tracking-[0.16em] text-zinc-500">
              PAYMENT
            </div>
            <h2 className="text-lg font-bold text-zinc-900 mt-0.5">
              {step === 'swiping' || (step === 'success' && !successNoticeVisible)
                ? '感应刷卡处理中'
                : step === 'success'
                ? '付款完成'
                : step === 'amount'
                ? mode === 'transfer'
                  ? `转账给 ${recipientName}`
                  : `发红包给 ${recipientName}`
                : '确认付款'}
            </h2>
          </div>
          {step !== 'swiping' && step !== 'success' && (
            <button
              type="button"
              aria-label="关闭弹窗"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-500 flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {step === 'swiping' || step === 'success' ? (
          <div className="py-3 flex flex-col items-center justify-center text-center space-y-3">
            <PosCardTerminalStage
              amount={parsedAmount}
              phase={step === 'success' ? 'success' : 'tapping'}
              cardLabel={activeCardLabel}
              variant="blue"
            />
            {(step === 'swiping' || !successNoticeVisible) && (
              <p className="text-xs font-semibold text-zinc-500">
                {activeCardLabel} 感应刷卡中…
              </p>
            )}
          </div>
        ) : step === 'amount' ? (
          <div className="space-y-4">
            <div className="bg-zinc-100 border border-zinc-200 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>当前可用余额</span>
                <span className="font-bold text-zinc-900 tabular-nums">
                  ¥{balance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-400 mb-1">
                  金额（CNY）
                </label>
                <div className="flex items-baseline gap-1.5 border-b border-zinc-200 pb-2">
                  <span className="text-2xl font-bold text-zinc-900">¥</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    className="w-full text-3xl font-bold text-zinc-900 bg-transparent focus:outline-none tabular-nums"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5 mt-2.5">
                  {['52.00', '131.40', '20.00', '520.00'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAmountInput(preset)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border tabular-nums ${
                        amountInput === preset
                          ? 'bg-zinc-100 text-black border-zinc-100'
                          : 'bg-white text-zinc-700 border-zinc-200'
                      }`}
                    >
                      ¥{preset}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-400 mb-1">
                  备注 / 附言
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={32}
                  className="w-full px-3 py-2 text-sm bg-zinc-50 border border-zinc-200 rounded-xl text-zinc-900 focus:outline-none focus:border-zinc-600"
                />
              </div>
            </div>

            {error && <p className="text-xs text-rose-400 px-1">{error}</p>}

            <button
              type="button"
              onClick={goPinStep}
              className="w-full h-12 rounded-[20px] bg-zinc-100 hover:bg-white text-black text-sm font-bold transition-colors"
            >
              下一步 · 确认付款
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="relative bg-white text-zinc-900 border border-zinc-200 rounded-3xl p-4 overflow-hidden shadow-xs">
              <div className="absolute -left-2.5 top-[106px] w-5 h-5 rounded-full bg-white border-r border-zinc-200" />
              <div className="absolute -right-2.5 top-[106px] w-5 h-5 rounded-full bg-white border-l border-zinc-200" />

              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="text-[10px] tracking-[0.14em] text-zinc-500 font-bold">
                    ROUTE
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        useFamily ? 'bg-amber-400' : 'bg-zinc-400'
                      }`}
                    />
                    <span className="text-zinc-500 text-[10px]">FROM</span>
                    <span className="font-bold text-zinc-900 truncate tabular-nums">
                      {useFamily
                        ? `${familyCardOwnerName}的亲属卡 · 余 ¥${familyCardRemaining.toFixed(2)}`
                        : selectedExtraCard
                        ? `${selectedExtraCard.name} (${selectedExtraCard.cardNumber.slice(-4)}) · ¥${balance.toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                        : `我的余额 · ¥${balance.toLocaleString('en-US', { minimumFractionDigits: 2 })}`}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setPaySource('wallet');
                      }}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] font-semibold transition-colors ${
                        paySource === 'wallet'
                          ? 'bg-zinc-900 text-white border-zinc-900'
                          : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                      }`}
                    >
                      <CreditCard className="w-2.5 h-2.5" />
                      我的主卡
                    </button>
                    {extraCards.map((card) => (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => {
                          setError('');
                          setPaySource(card.id);
                        }}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] font-semibold transition-colors ${
                          paySource === card.id
                            ? 'bg-zinc-900 text-white border-zinc-900'
                            : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                        }`}
                      >
                        <CreditCard className="w-2.5 h-2.5" />
                        {card.name}
                      </button>
                    ))}
                    {allowFamilyCard && familyCardBound && (
                      <button
                        type="button"
                        onClick={() => {
                          setError('');
                          setPaySource('family_card');
                        }}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] font-semibold transition-colors ${
                          useFamily
                            ? 'bg-zinc-900 text-white border-zinc-900'
                            : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                        }`}
                      >
                        <CreditCard className="w-2.5 h-2.5" />
                        亲属卡
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="w-2 h-2 rounded-full border border-zinc-500 shrink-0" />
                    <span className="text-zinc-500 text-[10px]">TO</span>
                    <span className="font-bold text-zinc-900 truncate">
                      {mode === 'transfer' ? `向 ${recipientName} 付款` : `红包给 ${recipientName}`}
                    </span>
                  </div>
                </div>

                <div className="bg-white text-zinc-900 border border-zinc-200 rounded-2xl px-4 py-3 text-center min-w-[108px] shrink-0">
                  <div className="text-[10px] font-bold tracking-widest text-zinc-500">
                    TOTAL
                  </div>
                  <div className="text-xl font-bold tabular-nums leading-tight mt-0.5">
                    {parsedAmount.toFixed(2)}
                  </div>
                  <div className="text-[10px] font-semibold text-zinc-500 mt-0.5">CNY</div>
                </div>
              </div>

              <div className="my-3.5 border-t border-dashed border-zinc-200" />

              <div className="grid grid-cols-3 gap-2 text-[11px]">
                <div className="min-w-0">
                  <div className="text-[10px] text-zinc-500 tracking-wider">ITEM</div>
                  <div className="font-semibold text-zinc-700 truncate mt-0.5">
                    {note || (mode === 'transfer' ? `转账给 ${recipientName}` : '发红包')}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-500 tracking-wider">DATE</div>
                  <div className="font-semibold text-zinc-700 tabular-nums mt-0.5">{dateStr}</div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-zinc-500 tracking-wider">TIME</div>
                  <div className="font-semibold text-zinc-700 tabular-nums mt-0.5">{timeStr}</div>
                </div>
              </div>
            </div>

            <div className="text-center space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <button
                  type="button"
                  onClick={() => setStep('amount')}
                  className="text-xs text-zinc-400 hover:text-zinc-200"
                >
                  修改金额
                </button>
                <span className="text-xs text-zinc-400">输入支付密码</span>
                <span className="w-12" />
              </div>

              <div className="grid grid-cols-6 gap-2 max-w-[290px] mx-auto">
                {[0, 1, 2, 3, 4, 5].map((slot) => (
                  <div
                    key={slot}
                    className="h-11 rounded-xl bg-zinc-100 border border-zinc-200 flex items-center justify-center"
                  >
                    {pin[slot] ? (
                      <span className="w-2.5 h-2.5 rounded-full bg-zinc-400" />
                    ) : null}
                  </div>
                ))}
              </div>
              {error && <p className="text-xs text-rose-400">{error}</p>}
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handleDigit(digit)}
                  className="h-12 rounded-2xl bg-white hover:bg-zinc-50 active:scale-[0.98] text-lg font-bold text-zinc-400 border border-zinc-200 tabular-nums transition-transform"
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                aria-label="退格"
                onClick={handleBackspace}
                className="h-12 rounded-2xl bg-white hover:bg-zinc-50 active:scale-[0.98] text-zinc-400 border border-zinc-200 flex items-center justify-center transition-transform"
              >
                <Delete className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => handleDigit('0')}
                className="h-12 rounded-2xl bg-white hover:bg-zinc-50 active:scale-[0.98] text-lg font-bold text-zinc-400 border border-zinc-200 tabular-nums transition-transform"
              >
                0
              </button>
              <button
                type="button"
                disabled={pin.length < 6 || hasSubmittedRef.current}
                onClick={handlePaySubmit}
                className={`h-12 rounded-2xl text-sm font-bold transition-colors ${
                  pin.length === 6
                    ? 'bg-zinc-900 hover:bg-zinc-800 text-white'
                    : 'bg-zinc-100 text-zinc-400 border border-zinc-200'
                }`}
              >
                付款
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/* Priority Check-in Prompt Modal (Self-Designed) */
interface CheckinAskModalProps {
  recipientName: string;
  reason?: string;
  onConfirmReport: () => void;
  onRefuseReport: () => void;
}

export const CheckinAskModal: React.FC<CheckinAskModalProps> = ({
  recipientName,
  reason,
  onConfirmReport,
  onRefuseReport,
}) => {
  return (
    <div className="absolute inset-0 z-50 bg-black/45 backdrop-blur-md flex items-center justify-center p-5 animate-bubble-pop">
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[310px] bg-white rounded-[30px] px-6 py-7 shadow-2xl border border-zinc-200 text-center space-y-5"
      >
        <div className="w-14 h-14 rounded-2xl bg-zinc-100 border border-zinc-200 text-amber-400 mx-auto flex items-center justify-center">
          <Camera className="w-7 h-7" />
        </div>

        <div className="space-y-1.5">
          <div className="text-[10.5px] font-bold tracking-[0.18em] text-amber-400/90">
            报备通知 · {recipientName}
          </div>
          <h3 className="text-[17px] font-bold text-zinc-900 tracking-tight">
            {recipientName} 要你现在报备
          </h3>
          <p className="text-xs text-zinc-400 leading-relaxed">
            {reason || '拍张照或说清楚你现在在哪、在跟谁在一起。'}
          </p>
        </div>

        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={onConfirmReport}
            className="w-full h-12 rounded-[18px] bg-zinc-100 hover:bg-white text-black text-[13.5px] font-bold flex items-center justify-center gap-2 shadow-xs transition-colors"
          >
            <Camera className="w-4 h-4" />
            <span>立刻去报备</span>
          </button>
          <button
            type="button"
            onClick={onRefuseReport}
            className="w-full h-12 rounded-[18px] bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-zinc-300 text-[13.5px] font-bold transition-colors"
          >
            不要（拒绝报备）
          </button>
        </div>
      </div>
    </div>
  );
};

interface CameraShutterViewfinderProps {
  onCapture: (dataUrl: string) => void;
  onShutterPressed?: () => void;
  onCancel: () => void;
}

const CameraShutterViewfinder: React.FC<CameraShutterViewfinderProps> = ({
  onCapture,
  onShutterPressed,
  onCancel,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [ready, setReady] = useState(false);
  const [camError, setCamError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setReady(false);
    setCamError('');

    const stopCurrent = () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };

    const startCamera = async () => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCamError('当前环境不支持调用摄像头');
        return;
      }
      stopCurrent();
      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode },
            audio: false,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
          setReady(true);
        }
      } catch {
        if (!cancelled) {
          setCamError('未能打开摄像头，请检查相机权限或改用相册上传');
        }
      }
    };

    void startCamera();
    return () => {
      cancelled = true;
      stopCurrent();
    };
  }, [facingMode]);

  const handleShutterClick = () => {
    const video = videoRef.current;
    if (!video || !ready) return;
    const w = Math.min(720, video.videoWidth || 640);
    const h = Math.min(720, video.videoHeight || 480);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, w, h);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    onShutterPressed?.();
    onCapture(dataUrl);
  };

  return (
    <div className="relative rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-800">
      <div className="relative h-52 w-full bg-black flex items-center justify-center">
        <video
          ref={videoRef}
          muted
          playsInline
          className={`w-full h-full object-cover ${facingMode === 'user' ? 'scale-x-[-1]' : ''}`}
        />
        {!ready && !camError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-zinc-300 text-xs">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span>正在启动取景器…</span>
          </div>
        )}
        {camError && (
          <div className="absolute inset-0 p-4 flex flex-col items-center justify-center text-center gap-2 bg-zinc-950/90">
            <AlertTriangle className="w-5 h-5 text-amber-400" />
            <p className="text-xs text-zinc-200 leading-relaxed">{camError}</p>
          </div>
        )}
        <button
          type="button"
          onClick={onCancel}
          aria-label="退出相机"
          className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-black/65 text-[11px] font-semibold text-white hover:bg-black/80"
        >
          返回
        </button>
        <button
          type="button"
          onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
          aria-label="切换前后镜头"
          className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-black/65 text-white flex items-center justify-center hover:bg-black/80"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="py-2.5 px-4 bg-zinc-950 flex items-center justify-between">
        <span className="text-[10.5px] text-zinc-400">对准画面后按下快门</span>
        <button
          type="button"
          disabled={!ready}
          onClick={handleShutterClick}
          aria-label="按下快门"
          title="按下快门拍照"
          className="w-12 h-12 rounded-full border-2 border-white p-1 flex items-center justify-center disabled:opacity-40 active:scale-90 transition-transform"
        >
          <span className="w-full h-full rounded-full bg-white block" />
        </button>
        <span className="text-[10.5px] font-semibold text-zinc-300 w-20 text-right">
          快门拍摄
        </span>
      </div>
    </div>
  );
};

interface DailyReportModalProps {
  recipientName: string;
  promptHint?: string;
  engine?: EngineConfig;
  onShutterPressed?: () => void;
  onClose: () => void;
  onConfirm: (payload: ChatCardPayload, meta?: { isTextOnly?: boolean; reviewReason?: string }) => void;
}

export const DailyReportModal: React.FC<DailyReportModalProps> = ({
  recipientName,
  promptHint,
  engine,
  onShutterPressed,
  onClose,
  onConfirm,
}) => {
  void onShutterPressed;
  const [tab, setTab] = useState<'photo' | 'text'>('photo');
  const [category, setCategory] = useState<ReportCategory>('饮食报备');
  const [detail, setDetail] = useState('');
  const [imageData, setImageData] = useState('');
  const [reviewPhase, setReviewPhase] = useState<'compose' | 'reviewing' | 'pass' | 'fail'>('compose');
  const [reviewProgress, setReviewProgress] = useState(0);
  const [reviewReason, setReviewReason] = useState('');
  const reviewTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (reviewTimerRef.current) window.clearInterval(reviewTimerRef.current);
    };
  }, []);

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 720, 0.82);
      if (compressed) {
        setImageData(compressed);
        return;
      }
    } catch {
      // fall back to FileReader
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageData(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const canSubmit = tab === 'photo' ? Boolean(imageData) : Boolean(detail.trim());

  const startPhotoReview = async () => {
    if (!imageData) return;
    setReviewPhase('reviewing');
    setReviewProgress(2);
    setReviewReason('');

    const startedAt = Date.now();
    const REVIEW_MS = 8000;

    if (reviewTimerRef.current) window.clearInterval(reviewTimerRef.current);
    reviewTimerRef.current = window.setInterval(() => {
      const pct = Math.min(99, Math.floor(((Date.now() - startedAt) / REVIEW_MS) * 100));
      setReviewProgress(pct);
    }, 80);

    const commaIdx = imageData.indexOf(',');
    const base64 = commaIdx >= 0 ? imageData.slice(commaIdx + 1) : imageData;
    const mimeMatch = imageData.match(/^data:([^;]+);/);
    const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';

    let apiPassed = true;
    let apiReason = '画面很清楚，算你老实过关。';

    const reviewPromise = fetch('/api/checkin-review', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageBase64: base64,
        imageMimeType: mimeType,
        promptHint: promptHint || detail.trim() || '查看当前位置与状态',
        characterName: recipientName,
        customConfig: engine ? toCustomApiPayload(engine) : undefined,
      }),
    })
      .then((r) => readJsonSafe<{ passed?: boolean; reason?: string }>(r))
      .then((parsed) => {
        if (!parsed.ok) return;
        const d = parsed.data;
        if (typeof d.passed === 'boolean') apiPassed = d.passed;
        if (d.reason) apiReason = d.reason;
      })
      .catch(() => {
        // Keep safe pass fallback if offline
      });

    await Promise.all([
      reviewPromise,
      new Promise<void>((resolve) => {
        const remaining = Math.max(0, REVIEW_MS - (Date.now() - startedAt));
        window.setTimeout(resolve, remaining);
      }),
    ]);

    if (reviewTimerRef.current) {
      window.clearInterval(reviewTimerRef.current);
      reviewTimerRef.current = null;
    }
    setReviewProgress(100);
    setReviewReason(apiReason);

    if (apiPassed) {
      setReviewPhase('pass');
      playPaymentSuccessChime();
      window.setTimeout(() => {
        onConfirm(
          {
            kind: 'report',
            reportCategory: '照片报备',
            reportDetail:
              detail.trim() || `发给 ${recipientName} 一张实时拍照报备（审查通过）。`,
            reportImage: imageData,
          },
          { isTextOnly: false, reviewReason: apiReason }
        );
      }, 1350);
    } else {
      setReviewPhase('fail');
    }
  };

  const handleSubmit = () => {
    if (!canSubmit) return;
    if (tab === 'photo') {
      void startPhotoReview();
      return;
    }
    onConfirm(
      {
        kind: 'report',
        reportCategory: category,
        reportDetail: detail.trim(),
      },
      { isTextOnly: true }
    );
  };

  return (
    <div
      className="absolute inset-0 z-50 bg-black/45 backdrop-blur-md flex items-center justify-center p-4 animate-bubble-pop"
      onClick={reviewPhase === 'compose' && !imageData ? onClose : undefined}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[336px] bg-white text-zinc-900 rounded-[30px] p-5 space-y-4 shadow-2xl border border-zinc-200"
      >
        {reviewPhase === 'reviewing' ? (
          <div className="py-8 text-center space-y-5">
            <div className="w-14 h-14 rounded-2xl bg-zinc-100 border border-zinc-200 mx-auto flex items-center justify-center text-violet-400">
              <Loader2 className="w-7 h-7 animate-spin" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-zinc-900">{recipientName} 审查中…</h3>
              <p className="text-xs text-zinc-400">正在仔细核对照片画面与周围细节</p>
            </div>
            <div className="space-y-1.5 px-2">
              <div className="w-full h-2.5 rounded-full bg-zinc-100 border border-zinc-200 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-violet-500 to-emerald-400 transition-all duration-100"
                  style={{ width: `${reviewProgress}%` }}
                />
              </div>
              <div className="text-[11px] font-bold tabular-nums text-zinc-400">
                {reviewProgress}%
              </div>
            </div>
          </div>
        ) : reviewPhase === 'pass' ? (
          <div className="py-8 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-500/15 border border-emerald-500/40 mx-auto flex items-center justify-center">
              <svg viewBox="0 0 36 36" className="w-9 h-9 text-emerald-400" fill="none">
                <path
                  d="M8 18.5L15 25.5L28 11"
                  stroke="currentColor"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray="48"
                  className="animate-check-draw"
                />
              </svg>
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-emerald-400">审查通过</h3>
              <p className="text-xs text-zinc-700 leading-relaxed">{reviewReason}</p>
            </div>
          </div>
        ) : reviewPhase === 'fail' ? (
          <div className="py-6 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-rose-500/15 border border-rose-500/40 mx-auto flex items-center justify-center text-rose-400">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-rose-400">审查失败 · 不通过</h3>
              <p className="text-xs text-zinc-700 leading-relaxed">{reviewReason}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setImageData('');
                setReviewPhase('compose');
                setReviewProgress(0);
              }}
              className="w-full h-11 rounded-[18px] bg-zinc-100 hover:bg-white text-black text-xs font-bold"
            >
              重新拍照报备
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <div>
                <div className="text-[10px] font-bold tracking-[0.18em] text-zinc-400">
                  CHECK-IN REPORT
                </div>
                <h2 className="text-[16px] font-extrabold text-zinc-900 mt-0.5">
                  给 {recipientName} 报备
                </h2>
              </div>
              <button
                type="button"
                aria-label="关闭报备弹窗"
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 flex items-center justify-center text-zinc-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-zinc-100 border border-zinc-200">
              <button
                type="button"
                onClick={() => setTab('photo')}
                className={`h-10 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all ${
                  tab === 'photo'
                    ? 'bg-zinc-200 text-zinc-900 border border-zinc-300/70 shadow-2xs'
                    : 'text-zinc-500 hover:text-zinc-800'
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                <span>拍照报备</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('text')}
                className={`h-10 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all ${
                  tab === 'text'
                    ? 'bg-zinc-200 text-zinc-900 border border-zinc-300/70 shadow-2xs'
                    : 'text-zinc-500 hover:text-zinc-800'
                }`}
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                <span>文字报备</span>
              </button>
            </div>

            {tab === 'photo' ? (
              <div className="relative">
                {imageData ? (
                  <div className="relative w-full h-44 rounded-2xl overflow-hidden border border-zinc-200 bg-zinc-50">
                    <img
                      src={imageData}
                      alt="报备照片预览"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setImageData('')}
                      className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-black/65 text-[10.5px] font-bold text-white"
                    >
                      重选 / 重拍
                    </button>
                  </div>
                ) : (
                  <label className="w-full h-40 rounded-2xl bg-zinc-50 border-2 border-dashed border-zinc-200 hover:border-zinc-400 cursor-pointer flex flex-col items-center justify-center gap-2 transition-colors px-3">
                    <div className="w-11 h-11 rounded-2xl bg-white border border-zinc-200 flex items-center justify-center shadow-2xs">
                      <ImageIcon className="w-5 h-5 text-zinc-700" />
                    </div>
                    <span className="text-xs font-bold text-zinc-700">图片上传或拍照</span>
                    <span className="text-[10px] text-zinc-400 text-center">发给 {recipientName} 查验</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImagePick}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-1.5">
                {(['饮食报备', '刷视频记录', '行程位置', '截图自证'] as ReportCategory[]).map(
                  (cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`py-2 px-1 rounded-xl text-[10.5px] font-bold border transition-colors ${
                        category === cat
                          ? 'bg-zinc-900 text-white border-zinc-900'
                          : 'bg-zinc-50 text-zinc-600 border-zinc-200 hover:bg-zinc-100'
                      }`}
                    >
                      {cat}
                    </button>
                  )
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-zinc-500">报备说明</div>
              <textarea
                rows={2}
                value={detail}
                onChange={(e) => setDetail(e.target.value)}
                placeholder={tab === 'photo' ? '补充一句话（可选）…' : '写出你现在在做什么、在哪里…'}
                className="w-full px-3.5 py-2.5 text-sm bg-zinc-50 border border-zinc-200 rounded-2xl text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-500 resize-none"
              />
            </div>

            <button
              type="button"
              disabled={!canSubmit}
              onClick={handleSubmit}
              className="w-full h-11 rounded-2xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-white text-xs font-extrabold transition-colors"
            >
              {tab === 'photo' ? `发送照片报备给 ${recipientName}` : '发送文字报备'}
            </button>
          </>
        )}
      </div>
    </div>
  );
};

function toDatetimeLocalValue(ts: number): string {
  const d = new Date(ts);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

interface TimedLetterModalProps {
  recipientName: string;
  onClose: () => void;
  onConfirm: (payload: ChatCardPayload) => void;
  onRequestCharLetter?: (title: string, unlockAt: number) => Promise<void>;
}

export const TimedLetterModal: React.FC<TimedLetterModalProps> = ({
  recipientName,
  onClose,
  onConfirm,
  onRequestCharLetter,
}) => {
  const [senderRole, setSenderRole] = useState<'user' | 'char'>('user');
  const [title, setTitle] = useState('写给未来时刻的信');
  const [body, setBody] = useState('');
  const [unlockDatetime, setUnlockDatetime] = useState(() =>
    toDatetimeLocalValue(Date.now() + 10 * 60 * 1000)
  );
  const [isGeneratingChar, setIsGeneratingChar] = useState(false);

  const charCount = body.replace(/\s+/g, '').length;
  const parsedUnlockMs = new Date(unlockDatetime).getTime();
  const validUnlockMs =
    Number.isFinite(parsedUnlockMs) && parsedUnlockMs > Date.now() + 30000
      ? parsedUnlockMs
      : Date.now() + 60 * 1000;

  const applyOffsetPreset = (offsetMs: number, hourTarget?: number) => {
    const d = new Date(Date.now() + offsetMs);
    if (typeof hourTarget === 'number') {
      d.setHours(hourTarget, 0, 0, 0);
      if (d.getTime() <= Date.now()) {
        d.setDate(d.getDate() + 1);
      }
    }
    setUnlockDatetime(toDatetimeLocalValue(d.getTime()));
  };

  return (
    <div
      className="absolute inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-end justify-center"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-h-[88vh] overflow-y-auto phone-scroll bg-white text-zinc-900 rounded-t-[32px] p-5 space-y-4 shadow-2xl border-t border-zinc-200"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-violet-400" />
            <h2 className="text-base font-bold text-zinc-900">时间胶囊上锁信件</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sender Toggle: User writes to Load OR Load writes to User */}
        {onRequestCharLetter && (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSenderRole('user')}
              className={`py-2 rounded-xl text-xs font-bold border transition-colors ${
                senderRole === 'user'
                  ? 'bg-zinc-100 text-black border-zinc-100'
                  : 'bg-zinc-100 text-zinc-400 border-zinc-200'
              }`}
            >
              我写给 {recipientName}
            </button>
            <button
              type="button"
              onClick={() => setSenderRole('char')}
              className={`py-2 rounded-xl text-xs font-bold border transition-colors ${
                senderRole === 'char'
                  ? 'bg-zinc-100 text-black border-zinc-100'
                  : 'bg-zinc-100 text-zinc-400 border-zinc-200'
              }`}
            >
              让 {recipientName} 写给我
            </button>
          </div>
        )}

        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="信件标题"
          className="w-full px-3.5 py-2.5 text-sm bg-zinc-100 border border-zinc-200 rounded-2xl text-zinc-900 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500"
        />

        {senderRole === 'user' ? (
          <div className="space-y-1.5">
            <textarea
              rows={6}
              value={body}
              onChange={(e) => setBody(e.target.value.replace(/\s+/g, ''))}
              placeholder={`自由写下想说的心里话（无字数限制）…在解锁时间到来之前，${recipientName} 也无法提前看到这封信。`}
              className="w-full px-3.5 py-2.5 text-sm bg-zinc-50 border border-zinc-200 rounded-2xl text-zinc-900 placeholder:text-zinc-400 leading-relaxed focus:outline-none focus:border-zinc-400"
            />
            <div className="flex items-center justify-between text-[11px] px-1">
              <span className="text-zinc-500">未到时间前双方均不可提前查看 · 无字数限制</span>
              <span className="font-bold tabular-nums text-zinc-700">
                当前 {charCount} 字
              </span>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-zinc-50 border border-zinc-200 p-4 space-y-2 text-xs text-zinc-700 leading-relaxed">
            <div className="flex items-center gap-1.5 text-violet-600 font-bold">
              <Sparkles className="w-4 h-4" />
              <span>{recipientName} 将为你撰写一封上锁信件</span>
            </div>
            <p className="text-zinc-500">
              信件会结合你们最近的聊天与记忆封存，发送至微信聊天室，必须等到下方你设定的开启时间到了才能拆开信封阅读并写心得。
            </p>
          </div>
        )}

        <div className="space-y-2">
          <label className="block text-xs font-bold text-zinc-600">
            自由设定可打开时间
          </label>
          <input
            type="datetime-local"
            value={unlockDatetime}
            min={toDatetimeLocalValue(Date.now() + 60 * 1000)}
            onChange={(e) => setUnlockDatetime(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm bg-zinc-50 border border-zinc-200 rounded-2xl text-zinc-900 focus:outline-none focus:border-zinc-400"
          />
          <div className="grid grid-cols-4 gap-1.5">
            {[
              { label: '2分钟后', onClick: () => applyOffsetPreset(2 * 60 * 1000) },
              { label: '1小时后', onClick: () => applyOffsetPreset(60 * 60 * 1000) },
              { label: '今晚 22:00', onClick: () => applyOffsetPreset(0, 22) },
              { label: '明早 08:00', onClick: () => applyOffsetPreset(0, 8) },
            ].map((opt) => (
              <button
                key={opt.label}
                type="button"
                onClick={opt.onClick}
                className="py-1.5 text-[11px] font-bold rounded-xl border bg-zinc-50 hover:bg-zinc-100 text-zinc-700 border-zinc-200"
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          disabled={
            senderRole === 'user' ? charCount === 0 : isGeneratingChar
          }
          onClick={async () => {
            if (senderRole === 'char' && onRequestCharLetter) {
              setIsGeneratingChar(true);
              try {
                await onRequestCharLetter(title.trim() || '给你的时间胶囊信', validUnlockMs);
                onClose();
              } finally {
                setIsGeneratingChar(false);
              }
              return;
            }
            if (charCount === 0) return;
            onConfirm({
              kind: 'timed_letter',
              letterTitle: title.trim() || '一封上锁的信',
              letterBody: body.replace(/\s+/g, ''),
              unlockAt: validUnlockMs,
              opened: false,
            });
          }}
          className="w-full h-12 rounded-[20px] bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-white text-sm font-bold flex items-center justify-center gap-2"
        >
          {isGeneratingChar ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{recipientName} 正在认真写信封存…</span>
            </>
          ) : senderRole === 'char' ? (
            <span>让 {recipientName} 封存寄出</span>
          ) : charCount === 0 ? (
            <span>请先写点内容再封存</span>
          ) : (
            <span>上锁并寄到聊天室</span>
          )}
        </button>
      </div>
    </div>
  );
};

interface LocationModalProps {
  gpsLocation?: UserLocationSnapshot;
  onShutterPressed?: () => void;
  onClose: () => void;
  onConfirm: (payload: ChatCardPayload) => void;
}

function latLonToTileCoords(lat: number, lon: number, zoom = 15) {
  const n = Math.pow(2, zoom);
  const xFloat = ((lon + 180) / 360) * n;
  const latRad = (lat * Math.PI) / 180;
  const yFloat = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  const tx = Math.floor(xFloat);
  const ty = Math.floor(yFloat);
  return {
    tx,
    ty,
    zoom,
    fracX: xFloat - tx,
    fracY: yFloat - ty,
  };
}

export const LocationShareModal: React.FC<LocationModalProps> = ({
  gpsLocation,
  onShutterPressed,
  onClose,
  onConfirm,
}) => {
  const [name, setName] = useState(gpsLocation?.addressLabel || '');
  const [note, setNote] = useState(gpsLocation?.street || '');
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(
    gpsLocation ? { lat: gpsLocation.lat, lon: gpsLocation.lon } : null
  );
  const [isLocating, setIsLocating] = useState(false);
  const [photoData, setPhotoData] = useState('');
  const [cameraOpen, setCameraOpen] = useState(false);

  const handleKeylessLocate = async () => {
    if (isLocating) return;
    setIsLocating(true);
    try {
      const c = (await getBrowserCoords(2800)) || (await getIpApproxCoords(3000));
      if (c) {
        setCoords(c);
        const loc = await resolveLocationFromCoords(c.lat, c.lon, 'gps');
        setName(loc.addressLabel || `${c.lat.toFixed(4)}, ${c.lon.toFixed(4)}`);
        if (!note.trim()) {
          setNote(loc.district || loc.city || '实时位置');
        }
      }
    } finally {
      setIsLocating(false);
    }
  };

  useEffect(() => {
    if (!coords) {
      void handleKeylessLocate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePhotoPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 720, 0.82);
      if (compressed) {
        setPhotoData(compressed);
        return;
      }
    } catch {
      // fallback
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPhotoData(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const previewCoords = coords || { lat: 25.033964, lon: 121.564468 };
  const tile = latLonToTileCoords(previewCoords.lat, previewCoords.lon, 15);

  return (
    <div
      className="absolute inset-0 z-40 bg-black/50 backdrop-blur-sm flex items-end justify-center"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full bg-white text-zinc-900 rounded-t-[32px] p-5 space-y-3.5 shadow-2xl border-t border-zinc-200"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-emerald-600" />
            <h2 className="text-base font-bold text-zinc-900">共享当前位置与照片</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-500 hover:text-zinc-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Keyless Minimalist Map Preview */}
        <div className="relative h-28 rounded-2xl overflow-hidden bg-[#F1F3F5] border border-zinc-200">
          <div
            className="absolute left-1/2 top-1/2 pointer-events-none grid grid-cols-3"
            style={{
              width: '480px',
              height: '480px',
              transform: `translate(-${(1 + tile.fracX) * 160}px, -${(1 + tile.fracY) * 160}px)`,
              filter: 'saturate(0.72) brightness(1.06) contrast(0.92)',
            }}
          >
            {[-1, 0, 1].map((dy) =>
              [-1, 0, 1].map((dx) => (
                <img
                  key={`${dx}_${dy}`}
                  src={`/api/map-tile/${tile.zoom}/${tile.tx + dx}/${tile.ty + dy}?style=street`}
                  alt=""
                  className="w-[160px] h-[160px] object-cover block"
                  draggable={false}
                />
              ))
            )}
          </div>
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-7 h-7 rounded-full bg-emerald-500/25 flex items-center justify-center">
              <div className="w-3 h-3 rounded-full bg-zinc-900 border-2 border-white shadow" />
            </div>
          </div>
          <button
            type="button"
            disabled={isLocating}
            onClick={() => void handleKeylessLocate()}
            className="absolute right-2 bottom-2 px-2.5 py-1 rounded-xl bg-white/95 hover:bg-white border border-zinc-200 shadow-xs text-[10.5px] font-bold text-zinc-800 flex items-center gap-1 disabled:opacity-50"
          >
            <Crosshair className={`w-3 h-3 ${isLocating ? 'animate-spin' : ''}`} />
            <span>{isLocating ? '定位中…' : '免API定位'}</span>
          </button>
        </div>

        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="填写你现在的位置（例如：楼下咖啡店 / 房间书桌旁）"
          className="w-full px-3.5 py-2.5 text-sm bg-zinc-50 border border-zinc-200 rounded-2xl text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400"
        />

        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="补充说明（可选）"
          className="w-full px-3.5 py-2.5 text-sm bg-zinc-50 border border-zinc-200 rounded-2xl text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400"
        />

        <div className="relative">
          {photoData ? (
            <div className="relative w-full h-28 rounded-2xl overflow-hidden border border-zinc-200 bg-zinc-50">
              <img
                src={photoData}
                alt="现场照片预览"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setPhotoData('')}
                className="absolute top-2 right-2 px-2.5 py-1 rounded-full bg-white/90 border border-zinc-200 text-[10.5px] font-bold text-zinc-700 shadow-xs"
              >
                移除照片
              </button>
            </div>
          ) : cameraOpen ? (
            <CameraShutterViewfinder
              onShutterPressed={onShutterPressed}
              onCapture={(url) => {
                setPhotoData(url);
                setCameraOpen(false);
              }}
              onCancel={() => setCameraOpen(false)}
            />
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCameraOpen(true)}
                className="h-24 rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-white flex flex-col items-center justify-center gap-1.5 transition-colors"
              >
                <Camera className="w-4.5 h-4.5" />
                <span className="text-[11px] font-bold">相机快门实拍</span>
              </button>
              <label className="h-24 rounded-2xl bg-zinc-50 border border-dashed border-zinc-300 hover:border-zinc-400 cursor-pointer flex flex-col items-center justify-center gap-1.5 text-zinc-600 transition-colors">
                <ImageIcon className="w-4.5 h-4.5" />
                <span className="text-[11px] font-semibold">从相册上传（可选）</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoPick}
                  className="hidden"
                />
              </label>
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={!name.trim() && !photoData}
          onClick={() => {
            if (!name.trim() && !photoData) return;
            onConfirm({
              kind: 'location',
              locationName: name.trim() || '当前实时位置',
              locationNote: note.trim() || undefined,
              locationLat: coords?.lat,
              locationLon: coords?.lon,
              reportImage: photoData || undefined,
            });
          }}
          className="w-full h-11 rounded-[20px] bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-white text-sm font-bold"
        >
          发送位置卡片
        </button>
      </div>
    </div>
  );
};

interface QuickCameraModalProps {
  recipientName: string;
  onShutterPressed?: () => void;
  onClose: () => void;
  onSendPhoto: (dataUrl: string, caption: string) => void;
}

export const QuickCameraModal: React.FC<QuickCameraModalProps> = ({
  recipientName,
  onShutterPressed,
  onClose,
  onSendPhoto,
}) => {
  const [capturedUrl, setCapturedUrl] = useState('');
  const [caption, setCaption] = useState('');

  return (
    <div
      className="absolute inset-0 z-50 bg-black/55 backdrop-blur-md flex items-center justify-center p-4 animate-bubble-pop"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[336px] bg-white text-zinc-900 rounded-[28px] p-4 space-y-3.5 shadow-2xl border border-zinc-200"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Camera className="w-4 h-4 text-zinc-900" />
            <h2 className="text-sm font-extrabold text-zinc-900">随手拍 · 相机快门</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭相机"
            className="w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 flex items-center justify-center text-zinc-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {capturedUrl ? (
          <div className="space-y-3">
            <div className="relative h-56 rounded-2xl overflow-hidden border border-zinc-200 bg-zinc-100">
              <img
                src={capturedUrl}
                alt="刚刚拍下的照片"
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setCapturedUrl('')}
                className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-black/65 text-[10.5px] font-bold text-white"
              >
                重拍
              </button>
            </div>
            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="加一句说明（可选）"
              className="w-full px-3.5 py-2.5 text-xs bg-zinc-50 border border-zinc-200 rounded-xl text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400"
            />
            <button
              type="button"
              onClick={() => onSendPhoto(capturedUrl, caption.trim())}
              className="w-full h-11 rounded-[18px] bg-zinc-900 hover:bg-black text-white text-xs font-bold"
            >
              发给 {recipientName}
            </button>
          </div>
        ) : (
          <CameraShutterViewfinder
            onShutterPressed={onShutterPressed}
            onCapture={(url) => setCapturedUrl(url)}
            onCancel={onClose}
          />
        )}
      </div>
    </div>
  );
};
