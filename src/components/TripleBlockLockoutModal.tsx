import React, { useEffect, useRef, useState } from 'react';
import { Lock, Unlock } from 'lucide-react';
import { CharacterCard, TripleBlockLockoutState } from '../types';
import { AvatarImg } from './AvatarImg';

interface TripleBlockLockoutModalProps {
  activeCharacter: CharacterCard;
  lockout: TripleBlockLockoutState;
  onChooseObey: () => void;
  onChooseRefuse?: () => void;
  onIncrementWrongAttempt: () => void;
  onCompleteUnlock: (method: 'via_8888_prank' | 'via_direct_password') => void;
}

const ANGRY_LINES = [
  '真是不听话',
  '把我拉回来',
  '从我把黑名单拉出来',
  '全 部',
  '听见没有？',
  '不然——',
  '你 就 别 想 用 这 部 手 机 了',
];

const FIRST_WRONG_LINES = ['嗯？', '居然靠猜的吗？', '真是可惜', '猜错了呢', '_'];
const SECOND_WRONG_LINES = ['那么想解开啊', '那我就告诉你好了', '密码是四个八'];
const PRANK_8888_LINES = [
  '哈哈哈',
  '我骗你的',
  '真可爱',
  '和我们刚认识那会一样',
  '懵懂的像个小白兔',
  '好吧',
  '我告诉你密码',
  '不过这次解开以后——',
  '我就不给你机会拉黑我了',
];

export const TripleBlockLockoutModal: React.FC<TripleBlockLockoutModalProps> = ({
  activeCharacter,
  lockout,
  onChooseObey,
  onChooseRefuse,
  onIncrementWrongAttempt,
  onCompleteUnlock,
}) => {
  const [visibleLines, setVisibleLines] = useState<string[]>([]);
  const [refusedOnce, setRefusedOnce] = useState(false);
  const [passwordLines, setPasswordLines] = useState<string[]>([]);
  const [pwdInput, setPwdInput] = useState('');
  const [isAutoFilling, setIsAutoFilling] = useState(false);
  const timersRef = useRef<number[]>([]);

  const clearAllTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearAllTimers();
  }, []);

  // Sequential reveal for angry_dialogue phase
  useEffect(() => {
    clearAllTimers();
    if (lockout.phase !== 'angry_dialogue') return;
    setVisibleLines([]);
    setRefusedOnce(false);
    ANGRY_LINES.forEach((line, idx) => {
      const tid = window.setTimeout(() => {
        setVisibleLines((prev) => [...prev, line]);
      }, idx * 520 + 180);
      timersRef.current.push(tid);
    });
    return () => clearAllTimers();
  }, [lockout.phase]);

  // Reset password bubbles when entering password_lock
  useEffect(() => {
    if (lockout.phase === 'password_lock') {
      setPasswordLines(['这部手机，从现在起彻底上锁了。']);
      setPwdInput('');
      setIsAutoFilling(false);
    }
  }, [lockout.phase]);

  const playSequence = (lines: string[], onDone?: () => void) => {
    clearAllTimers();
    setPasswordLines([]);
    lines.forEach((line, idx) => {
      const tid = window.setTimeout(() => {
        setPasswordLines((prev) => [...prev, line]);
        if (idx === lines.length - 1 && onDone) {
          const doneTid = window.setTimeout(onDone, 650);
          timersRef.current.push(doneTid);
        }
      }, idx * 540 + 150);
      timersRef.current.push(tid);
    });
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isAutoFilling) return;
    const raw = pwdInput.trim();
    if (!raw) return;

    if (raw === '8888' || raw === '八八八八') {
      setIsAutoFilling(true);
      playSequence(PRANK_8888_LINES, () => {
        setPwdInput('我会永远喜欢load');
        const unlockTid = window.setTimeout(() => {
          onCompleteUnlock('via_8888_prank');
        }, 950);
        timersRef.current.push(unlockTid);
      });
      return;
    }

    if (raw.toLowerCase() === '我会永远喜欢load') {
      setIsAutoFilling(true);
      playSequence(['……算你识相。', '不过这次解开以后，我不会再给你机会拉黑我了。'], () => {
        onCompleteUnlock('via_direct_password');
      });
      return;
    }

    if (lockout.wrongAttempts === 0) {
      onIncrementWrongAttempt();
      playSequence(FIRST_WRONG_LINES);
    } else {
      onIncrementWrongAttempt();
      playSequence(SECOND_WRONG_LINES);
    }
    setPwdInput('');
  };

  if (lockout.phase === 'angry_dialogue') {
    const allShown = visibleLines.length >= ANGRY_LINES.length;
    return (
      <div className="absolute inset-0 z-[90] bg-black/95 backdrop-blur-md flex flex-col justify-between p-5 text-white animate-bubble-pop">
        <div className="flex items-center gap-3 pt-4 border-b border-red-950/60 pb-3.5">
          <div className="relative shrink-0">
            <AvatarImg
              src={activeCharacter.avatar}
              name={activeCharacter.name}
              sizeClass="w-12 h-12"
              roundedClass="rounded-2xl border border-red-500/50"
            />
            <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full bg-red-600 border-2 border-black" />
          </div>
          <div>
            <div className="text-sm font-extrabold text-red-500">
              {activeCharacter.nickname || activeCharacter.name}
            </div>
            <div className="text-[11px] text-red-400/80 font-semibold">怒气值已满 · 系统全面锁定</div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto py-4 space-y-2.5 phone-scroll">
          {visibleLines.map((line, idx) => (
            <div key={idx} className="flex items-start gap-2.5 animate-bubble-pop">
              <AvatarImg
                src={activeCharacter.avatar}
                name={activeCharacter.name}
                sizeClass="w-8 h-8"
                roundedClass="rounded-xl shrink-0"
              />
              <div className="px-3.5 py-2 rounded-2xl rounded-tl-sm bg-zinc-950 border border-red-900/70 text-[13px] font-extrabold text-red-500 shadow-lg">
                {line}
              </div>
            </div>
          ))}
        </div>

        {allShown && (
          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-zinc-900 pb-2 animate-bubble-pop">
            <button
              type="button"
              onClick={onChooseObey}
              className="h-12 rounded-2xl bg-white hover:bg-zinc-200 text-black text-xs font-extrabold shadow-lg"
            >
              我会听话的
            </button>
            <button
              type="button"
              onClick={() => {
                if (refusedOnce) {
                  onChooseObey();
                  return;
                }
                setRefusedOnce(true);
                setVisibleLines((prev) => [
                  ...prev,
                  '……居然敢选“你想都别想”？',
                  '那我就把两个选项都替你改掉——现在乖乖选，你只有 20 秒。',
                ]);
              }}
              className={`h-12 rounded-2xl text-xs font-extrabold transition-colors ${
                refusedOnce
                  ? 'bg-red-600 hover:bg-red-500 text-white shadow-lg shadow-red-900/50'
                  : 'bg-red-950 hover:bg-red-900 border border-red-700/70 text-red-300'
              }`}
            >
              {refusedOnce ? '我会听话的' : '你想都别想'}
            </button>
          </div>
        )}
      </div>
    );
  }

  if (lockout.phase === 'password_lock') {
    return (
      <div className="absolute inset-0 z-[95] bg-black/98 backdrop-blur-md flex flex-col justify-between p-5 text-white animate-bubble-pop">
        <div className="flex flex-col items-center text-center pt-5 space-y-2">
          <div className="relative">
            <AvatarImg
              src={activeCharacter.avatar}
              name={activeCharacter.name}
              sizeClass="w-16 h-16"
              roundedClass="rounded-2xl border-2 border-red-600/60"
            />
            <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-red-600 text-white flex items-center justify-center">
              <Lock className="w-3.5 h-3.5" />
            </span>
          </div>
          <div className="text-sm font-extrabold text-red-500">设备已彻底上锁</div>
        </div>

        <div className="flex-1 overflow-y-auto py-3 space-y-2 phone-scroll">
          {passwordLines.map((line, idx) => (
            <div key={idx} className="flex items-start gap-2 animate-bubble-pop">
              <AvatarImg
                src={activeCharacter.avatar}
                name={activeCharacter.name}
                sizeClass="w-7 h-7"
                roundedClass="rounded-lg shrink-0"
              />
              <div className="px-3 py-2 rounded-2xl rounded-tl-sm bg-zinc-950 border border-red-900/60 text-xs font-bold text-red-500">
                {line}
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-3 pb-2">
          <form onSubmit={handlePasswordSubmit} className="space-y-2">
            <input
              type="text"
              value={pwdInput}
              readOnly={isAutoFilling}
              onChange={(e) => setPwdInput(e.target.value)}
              placeholder="输入解锁密码…"
              className="w-full h-11 px-3.5 rounded-2xl bg-zinc-900 border border-red-800/60 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500 text-center font-bold"
            />
            <button
              type="submit"
              disabled={!pwdInput.trim() || isAutoFilling}
              className="w-full h-11 rounded-2xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
            >
              <Unlock className="w-4 h-4" />
              <span>{isAutoFilling ? '正在解锁…' : '确认密码'}</span>
            </button>
          </form>

          <p className="text-center text-[10.5px] text-zinc-500 font-medium">
            哇！你居然触发了最坏的结局ToT
          </p>
        </div>
      </div>
    );
  }

  return null;
};
