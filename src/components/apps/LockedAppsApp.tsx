import React, { useEffect, useState } from 'react';
import {
  Lock,
  Unlock,
  Clock,
  User,
  MessageCircle,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react';
import { AppLockInfo, CharacterCard, PhoneAppId } from '../../types';
import { AppHeader } from '../AppHeader';

interface LockedAppsAppProps {
  timeText: string;
  lockedApps: Partial<Record<PhoneAppId, AppLockInfo>>;
  appLabels: Partial<Record<PhoneAppId, string>>;
  activeCharacter: CharacterCard;
  onBack: () => void;
  onGoWechatUnlock: (appId: PhoneAppId) => void;
  onAttemptDirectUnlock: (appId: PhoneAppId) => void;
  onForceSelfUnlock?: (appId: PhoneAppId) => void;
}

function formatClockTime(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function formatRemaining(unlockAt: number, nowMs: number): string {
  const diff = Math.max(0, unlockAt - nowMs);
  const totalSec = Math.ceil(diff / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const LockedAppsApp: React.FC<LockedAppsAppProps> = ({
  timeText,
  lockedApps,
  appLabels,
  activeCharacter,
  onBack,
  onGoWechatUnlock,
  onAttemptDirectUnlock,
  onForceSelfUnlock,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [confirmSelfUnlockApp, setConfirmSelfUnlockApp] = useState<PhoneAppId | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const displayName = activeCharacter.remark || activeCharacter.name;
  const virtualEntries = (
    Object.entries(lockedApps) as Array<[PhoneAppId, AppLockInfo | undefined]>
  ).filter((pair): pair is [PhoneAppId, AppLockInfo] => Boolean(pair[1] && pair[1].unlockAt > nowMs));

  return (
    <div className="relative flex-1 flex flex-col bg-[#F7F8FA] text-zinc-900 overflow-hidden">
      <AppHeader timeText={timeText} title="APP锁" onBack={onBack} />

      <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3 phone-scroll pb-6">
        {virtualEntries.length === 0 ? (
          <div className="rounded-2xl bg-white border border-zinc-200 py-12 px-5 flex flex-col items-center justify-center text-center space-y-2.5">
            <div className="w-12 h-12 rounded-2xl bg-zinc-100 text-zinc-500 flex items-center justify-center">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div className="text-sm font-extrabold text-zinc-900">当前没有被锁住的小手机软件</div>
            <p className="text-xs text-zinc-500">
              所有日常软件均处于可访问状态
            </p>
          </div>
        ) : (
          virtualEntries.map(([appId, info]) => {
            const label =
              appLabels[appId] ||
              (appId === 'forum' ? '陪伴' : appId === 'location' ? '位置' : appId);
            const lockerName = info.lockedByName || activeCharacter.name;
            const remainStr = formatRemaining(info.unlockAt, nowMs);
            const unlockTimeStr = formatClockTime(info.unlockAt);
            const lockedTimeStr = formatClockTime(info.lockedAt);

            return (
              <div
                key={appId}
                className="rounded-2xl bg-white border border-zinc-200 p-4 space-y-3 shadow-[0_2px_8px_rgba(0,0,0,0.03)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-zinc-100 text-zinc-700 border border-zinc-200 flex items-center justify-center shrink-0">
                      <Lock className="w-4.5 h-4.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold text-zinc-900 truncate">
                        「{label}」已上锁
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-zinc-500 mt-0.5">
                        <span className="inline-flex items-center gap-1">
                          <User className="w-3 h-3" />
                          锁定人：{lockerName}
                        </span>
                      </div>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-xl bg-zinc-100 text-zinc-700 border border-zinc-200 text-[11px] font-bold tabular-nums shrink-0">
                    剩 {remainStr}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-xl bg-zinc-50 border border-zinc-200/80 p-2.5 text-[11px]">
                  <div className="space-y-0.5">
                    <div className="text-zinc-500">上锁时长</div>
                    <div className="font-bold text-zinc-900 flex items-center gap-1 tabular-nums">
                      <Clock className="w-3 h-3 text-zinc-400" />
                      <span>
                        {info.durationMin} 分钟（{lockedTimeStr} 起）
                      </span>
                    </div>
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-zinc-500">预计自动解除</div>
                    <div className="font-bold text-zinc-900 tabular-nums">今日 {unlockTimeStr}</div>
                  </div>
                </div>

                {info.reason && (
                  <p className="text-xs text-zinc-700 bg-zinc-50 rounded-xl px-3 py-2 border border-zinc-200/80 leading-relaxed">
                    “{info.reason}”
                  </p>
                )}

                <div className="grid grid-cols-3 gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => onAttemptDirectUnlock(appId)}
                    className="h-10 rounded-xl border border-zinc-300 bg-zinc-100 hover:bg-zinc-200 text-xs font-bold text-zinc-800"
                  >
                    去哄哄TA
                  </button>
                  <button
                    type="button"
                    onClick={() => onGoWechatUnlock(appId)}
                    className="h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-extrabold flex items-center justify-center gap-1"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>去微信哄</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                  {onForceSelfUnlock && (
                    <button
                      type="button"
                      onClick={() => setConfirmSelfUnlockApp(appId)}
                      className="h-10 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-bold text-red-600 flex items-center justify-center gap-1"
                    >
                      <Unlock className="w-3.5 h-3.5" />
                      <span>自己解锁</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {confirmSelfUnlockApp && onForceSelfUnlock && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setConfirmSelfUnlockApp(null)}
          className="absolute inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[290px] rounded-[24px] bg-white border border-zinc-200 p-5 text-center space-y-3 shadow-2xl animate-bubble-pop"
          >
            <div className="text-[11px] font-bold text-zinc-500">
              {displayName} 正在盯着屏幕提醒你
            </div>
            <div className="pixel-lock-text text-2xl font-bold tracking-wider py-1">
              你确定吗？
            </div>
            <p className="text-xs text-zinc-600 leading-relaxed">
              现在直接自己解开「{appLabels[confirmSelfUnlockApp] || confirmSelfUnlockApp}」的话，{displayName}可能会有点闹脾气哦。
            </p>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmSelfUnlockApp(null)}
                className="h-10 rounded-xl border border-zinc-200 bg-zinc-100 hover:bg-zinc-200 text-xs font-bold text-zinc-700"
              >
                算了，再哄哄
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = confirmSelfUnlockApp;
                  setConfirmSelfUnlockApp(null);
                  onForceSelfUnlock(target);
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

