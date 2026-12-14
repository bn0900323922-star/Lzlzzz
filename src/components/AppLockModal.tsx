import React, { useEffect, useRef, useState } from 'react';
import { Lock, Unlock, Send, X, AlertCircle, Sparkles, Clock, MessageCircle } from 'lucide-react';
import {
  AppLockInfo,
  CharacterCard,
  ChatMessage,
  EngineConfig,
  MemoryItem,
  PhoneAppId,
  UserPersona,
  WorldbookEntry,
} from '../types';
import { buildRoleplayPrompt, cleanDialogueReply } from '../utils/promptBuilder';
import { readJsonSafe, toCustomApiPayload } from '../utils/apiClient';
import { playWechatSendChime } from '../utils/sound';
import { AvatarImg } from './AvatarImg';
import {
  getRecentLockLines,
  pickVariedCoaxFallback,
  pickVariedHardCoaxBlock,
  pickVariedRealLockReason,
  rememberLockLine,
} from '../utils/lockDialogue';

interface AppLockModalProps {
  appId: PhoneAppId;
  appLabel: string;
  lockInfo: AppLockInfo;
  activeCharacter: CharacterCard;
  userPersona: UserPersona;
  worldbook: WorldbookEntry[];
  memories: MemoryItem[];
  engine: EngineConfig;
  messages: ChatMessage[];
  onUnlockApp: (appId: PhoneAppId) => void;
  onConsumeHint?: (appId: PhoneAppId) => void;
  onGoToWechatUnlock?: (appId: PhoneAppId) => void;
  onOpenUnlockedApp: (appId: PhoneAppId) => void;
  onClose: () => void;
}

interface LockTurn {
  id: string;
  sender: 'character' | 'user';
  text: string;
}

function buildCoaxOpening(appLabel: string, reason: string): string {
  const clean = (reason || '').trim();
  const looksLikeOldQuiz =
    /[？?]/.test(clean) && /(猜猜|答对|答不出|答不上|第几|多少|编号|哪天)/.test(clean);
  if (clean && !looksLikeOldQuiz) {
    rememberLockLine(clean);
    return clean;
  }

  return pickVariedRealLockReason(appLabel);
}

function formatSec(totalSec: number): string {
  const clamped = Math.max(0, totalSec);
  const mm = Math.floor(clamped / 60);
  const ss = clamped % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export const AppLockModal: React.FC<AppLockModalProps> = ({
  appId,
  appLabel,
  lockInfo,
  activeCharacter,
  userPersona,
  worldbook,
  memories,
  engine,
  messages,
  onUnlockApp,
  onGoToWechatUnlock,
  onOpenUnlockedApp,
  onClose,
}) => {
  const displayName = activeCharacter.nickname || activeCharacter.name;
  const [turns, setTurns] = useState<LockTurn[]>(() => [
    {
      id: 'lock_reason_0',
      sender: 'character',
      text: buildCoaxOpening(appLabel, lockInfo.reason || lockInfo.question || ''),
    },
  ]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [confirmSelfUnlockOpen, setConfirmSelfUnlockOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [remainSec, setRemainSec] = useState(() =>
    Math.max(0, Math.ceil((lockInfo.unlockAt - Date.now()) / 1000))
  );
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const update = () => {
      const left = Math.max(0, Math.ceil((lockInfo.unlockAt - Date.now()) / 1000));
      setRemainSec(left);
      if (left <= 0 && !isUnlocked) {
        setIsUnlocked(true);
        onUnlockApp(appId);
      }
    };
    update();
    const tid = window.setInterval(update, 1000);
    return () => window.clearInterval(tid);
  }, [lockInfo.unlockAt, appId, isUnlocked, onUnlockApp]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [turns.length, isUnlocked]);

  const sendCoax = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isSending || isUnlocked) return;

    playWechatSendChime();
    setErrorMsg('');
    const userTurn: LockTurn = {
      id: `coax_u_${Date.now()}`,
      sender: 'user',
      text: trimmed,
    };
    const nextTurns = [...turns, userTurn];
    setTurns(nextTurns);
    setInput('');
    setIsSending(true);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 25000);

    try {
      const assembled = buildRoleplayPrompt(
        activeCharacter,
        userPersona,
        worldbook,
        memories,
        messages,
        engine,
        trimmed,
        { strictDialogueOnly: true, disableBilingualFormat: true }
      );

      const recentLines = Array.from(
        new Set([
          ...getRecentLockLines().slice(-6),
          ...turns.filter((t) => t.sender === 'character').map((t) => t.text),
        ])
      ).slice(-8);

      const userTurnCount = nextTurns.filter((t) => t.sender === 'user').length;
      const forceUnlockAtThree = userTurnCount >= 3;

      const lockInstruction = [
        assembled.systemInstruction,
        `【当前特殊情境 · 哄开心就解锁（第 ${userTurnCount}/3 句）】`,
        `你把「${userPersona.name}」手机里的「${appLabel}」锁住了（锁定时长 ${lockInfo.durationMin} 分钟，原因：“${lockInfo.reason}”）。`,
        `【语言铁律：100% 纯中文】哄他解锁期间你发的每一个字都必须全部是纯中文！绝对禁止出现任何日文、日语假名或 “---” 分隔线！`,
        `【说话语气铁律：像在逗小猫一样】你的回复要像在温柔又带点重量与促狭地逗一只自家小猫（宠溺、从容、顺毛轻哄，比如逗小猫蹭手心、垂耳朵、收爪子、乖乖黏过来等），绝对不要生硬说教或出考题。`,
        lockInfo.hardCoax && !forceUnlockAtThree
          ? `【前两句小傲娇状态】对方刚才惹你生气还不肯哄你，先用逗小猫的口吻端着哄他再撒娇一两句，不过最多哄满 3 句就一定要放行。`
          : `【纯粹逗猫哄人模式（严禁出题或提问考他）】这里没有任何需要回答的问题或暗号！`,
        `判断规则（务必严格执行）：`,
        `1. 严禁反问任何猜谜、密码或考题！哪怕还要再逗他一下，也只能用逗小猫的温柔口吻轻哄他多贴贴你。`,
        forceUnlockAtThree
          ? `2. 【第 3 句强制放行铁律】这已经是第 3 句了（最多哄 3 句就必须打开）！本次你【必须】被彻底哄软，用逗完小猫后的宠溺笑意答应放行，并在末尾加上 [解锁]！`
          : `2. 【最多哄 3 句必须打开】只要对方软甜撒娇（1~2 句也可直接放行），就用带着宠溺与轻笑的纯中文短话答应解锁，并在末尾加上隐藏标记 [解锁]。`,
        `3. 严禁输出任何括号或星号动作描写，只说纯中文台词，严禁任何日文。`,
        `4. 【严禁重复台词】每轮必须用全新措辞和情绪切入，禁止重复以下最近说过的句子或相似套话：\n${recentLines.map((s) => `- ${s}`).join('\n')}`,
      ].join('\n');

      const lockHistory = [
        ...assembled.historyPayload.slice(-6),
        ...nextTurns.map((t) => ({
          role: t.sender === 'character' ? ('model' as const) : ('user' as const),
          text: t.text,
        })),
      ];

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: lockInstruction,
          history: lockHistory,
          thinkingLevel: engine.thinkingLevel,
          customConfig: toCustomApiPayload(engine),
        }),
      });

      const parsed = await readJsonSafe<{ reply?: string; error?: string }>(res);
      if (!parsed.ok) {
        throw new Error(parsed.data?.error || parsed.parseError || '刚才走神了，再哄我一次试试');
      }
      const data = parsed.data;

      const raw = String(data.reply || '').replace(/\|\|\|/g, ' ').trim();
      const modelApproved = /\[解锁\]/.test(raw);
      const blockedByHardCoax =
        Boolean(lockInfo.hardCoax) && userTurnCount < 3 && Math.random() < 0.75;
      const shouldUnlock = forceUnlockAtThree || (modelApproved && !blockedByHardCoax);
      const stripJapaneseFromCoax = (txt: string) => {
        const parts = txt
          .split(/\r?\n?\s*-{3,}\s*\r?\n?/)
          .map((s) => s.trim())
          .filter(Boolean);
        const picked =
          parts.length > 1
            ? [...parts].reverse().find((s) => /[\u4e00-\u9fa5]/.test(s) && !/[\u3040-\u30ff]/.test(s)) ||
              parts[parts.length - 1]
            : txt;
        return cleanDialogueReply(picked.replace(/[\u3040-\u30ff]+/g, '').replace(/-{2,}/g, '').trim());
      };
      const cleaned =
        forceUnlockAtThree && !modelApproved
          ? pickVariedCoaxFallback('unlocked', appLabel)
          : blockedByHardCoax
          ? pickVariedHardCoaxBlock(appLabel)
          : stripJapaneseFromCoax(raw.replace(/\[解锁\]/g, '').trim());

      if (!cleaned) {
        throw new Error('没有听清，再哄一次试试');
      }

      rememberLockLine(cleaned);
      setTurns((prev) => [
        ...prev,
        { id: `coax_c_${Date.now()}`, sender: 'character', text: cleaned },
      ]);

      if (shouldUnlock) {
        setIsUnlocked(true);
        onUnlockApp(appId);
      }
    } catch (err) {
      const userTurnCount = nextTurns.filter((t) => t.sender === 'user').length;
      if (userTurnCount >= 3) {
        const unlockLine = pickVariedCoaxFallback('unlocked', appLabel);
        rememberLockLine(unlockLine);
        setTurns((prev) => [
          ...prev,
          { id: `coax_c_${Date.now()}`, sender: 'character', text: unlockLine },
        ]);
        setIsUnlocked(true);
        onUnlockApp(appId);
      } else {
        setErrorMsg(
          err instanceof Error && err.name === 'AbortError'
            ? '请求超时了，再试一次吧'
            : err instanceof Error
            ? err.message
            : '发送失败，请重试'
        );
      }
    } finally {
      window.clearTimeout(timeoutId);
      setIsSending(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${appLabel}已被${displayName}锁住`}
      className="absolute inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-[344px] max-h-[86%] rounded-[30px] bg-white text-zinc-900 border border-zinc-200 shadow-[0_20px_54px_rgba(0,0,0,0.18)] flex flex-col overflow-hidden animate-bubble-pop">
        {/* Header */}
        <div className="px-4 py-3 border-b border-zinc-200 bg-white flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                isUnlocked
                  ? 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                  : 'bg-rose-50 text-rose-600 border border-rose-200'
              }`}
            >
              {isUnlocked ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
            </div>
            <div className="min-w-0">
              <div
                className={`text-sm font-extrabold truncate ${
                  isUnlocked ? 'text-zinc-900' : 'text-rose-600'
                }`}
              >
                {isUnlocked ? `「${appLabel}」已解锁` : `「${appLabel}」已上锁 · 去哄哄TA`}
              </div>
              <div className="text-[11px] text-zinc-500 truncate flex items-center gap-1.5">
                <span>
                  {isUnlocked
                    ? `${displayName} 消气同意放行了`
                    : `锁定人：${lockInfo.lockedByName || displayName}`}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="暂不哄他"
            title="暂不哄他，等到时间结束自动解除"
            className="min-w-[38px] min-h-[38px] -mr-1 flex items-center justify-center rounded-xl text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Countdown & WeChat Coax Strip */}
        <div className="px-4 py-2 flex items-center justify-between gap-2 bg-zinc-50 border-b border-zinc-200 shrink-0">
          <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 tabular-nums">
            <Clock className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
            <span>
              {isUnlocked
                ? '锁定已解除'
                : `锁定时长 ${Math.min(30, lockInfo.durationMin)} 分 · 剩 ${formatSec(remainSec)}`}
            </span>
          </div>

          {!isUnlocked && (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmSelfUnlockOpen(true)}
                className="px-2 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-[10.5px] font-bold flex items-center gap-1"
              >
                <Unlock className="w-3 h-3" />
                <span>自己解锁</span>
              </button>
              {onGoToWechatUnlock && (
                <button
                  type="button"
                  onClick={() => onGoToWechatUnlock(appId)}
                  className="px-2 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-[10.5px] font-extrabold text-white flex items-center gap-1"
                >
                  <MessageCircle className="w-3 h-3" />
                  <span>去微信哄</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Character Badge */}
        <div className="px-4 pt-2.5 pb-2 flex items-center gap-2.5 bg-white border-b border-zinc-100 shrink-0">
          <AvatarImg
            src={activeCharacter.avatar}
            name={displayName}
            sizeClass="w-9 h-9"
            roundedClass="rounded-xl"
          />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-extrabold text-zinc-900">{displayName}</div>
            <div className="text-[11px] text-zinc-500 truncate">
              {isUnlocked
                ? '这次算被你哄好了，下不为例。'
                : `把 ${displayName} 哄开心就解锁，也可等倒计时结束。`}
            </div>
          </div>
        </div>

        {/* Coax Conversation */}
        <div className="flex-1 min-h-[150px] max-h-[250px] overflow-y-auto px-3.5 py-3 space-y-2.5 phone-scroll bg-[#F7F8FA]">
          {turns.map((turn) => {
            const isChar = turn.sender === 'character';
            return (
              <div
                key={turn.id}
                className={`flex ${isChar ? 'justify-start' : 'justify-end'} animate-bubble-pop`}
              >
                <div
                  className={`max-w-[84%] px-3.5 py-2 rounded-2xl text-[13px] leading-relaxed whitespace-pre-wrap break-words ${
                    isChar
                      ? 'bg-zinc-900 text-zinc-100 border border-zinc-800 rounded-tl-sm'
                      : 'bg-white text-black font-semibold border border-zinc-200 rounded-tr-sm'
                  }`}
                >
                  {turn.text}
                </div>
              </div>
            );
          })}
          <div ref={endRef} />
        </div>

        {errorMsg && (
          <div className="mx-3.5 mb-2 px-3 py-1.5 rounded-xl bg-zinc-100 border border-zinc-300 text-zinc-700 text-xs flex items-center gap-1.5 shrink-0">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 text-zinc-500" />
            <span className="truncate">{errorMsg}</span>
          </div>
        )}

        {/* Footer: Unlocked CTA OR Coax Composer */}
        {isUnlocked ? (
          <div className="p-3.5 border-t border-zinc-200 bg-white space-y-2 shrink-0">
            <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-zinc-700">
              <Sparkles className="w-3.5 h-3.5" />
              <span>哄好啦 · 权限已恢复</span>
            </div>
            <button
              type="button"
              onClick={() => onOpenUnlockedApp(appId)}
              className="w-full min-h-[42px] rounded-[18px] bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-extrabold transition-colors"
            >
              立即进入 {appLabel}
            </button>
          </div>
        ) : (
          <div className="p-3 border-t border-zinc-200 bg-white shrink-0">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void sendCoax(input);
                  }
                }}
                placeholder={`去哄哄 ${displayName} 吧…`}
                className="flex-1 min-h-[42px] px-3.5 py-2 rounded-[16px] bg-zinc-100 border border-zinc-200 text-[13px] text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400 focus:bg-white"
              />
              <button
                type="button"
                disabled={!input.trim() || isSending}
                onClick={() => void sendCoax(input)}
                aria-label="发送哄人话语"
                className="min-w-[42px] min-h-[42px] px-3 rounded-[16px] bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-white flex items-center justify-center shrink-0 transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {confirmSelfUnlockOpen && !isUnlocked && (
        <div
          onClick={() => setConfirmSelfUnlockOpen(false)}
          className="absolute inset-0 z-[60] bg-black/45 backdrop-blur-xs flex items-center justify-center p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[290px] rounded-[24px] bg-white border border-zinc-200 p-5 text-center space-y-3 shadow-2xl animate-bubble-pop"
          >
            <div className="text-[11px] font-bold text-zinc-500">
              {displayName} 的锁屏提示
            </div>
            <div className="pixel-lock-text text-2xl font-bold tracking-wider py-1">
              你确定吗？
            </div>
            <p className="text-xs text-zinc-600 leading-relaxed">
              不哄我就要自己强行打开「{appLabel}」吗？
            </p>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmSelfUnlockOpen(false)}
                className="h-10 rounded-xl border border-zinc-200 bg-zinc-100 hover:bg-zinc-200 text-xs font-bold text-zinc-700"
              >
                算了，再哄哄
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmSelfUnlockOpen(false);
                  setIsUnlocked(true);
                  onUnlockApp(appId);
                  onOpenUnlockedApp(appId);
                }}
                className="h-10 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold"
              >
                确认解锁
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
