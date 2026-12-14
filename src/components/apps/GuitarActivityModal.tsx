import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Guitar,
  Headphones,
  Music2,
  Play,
  Send,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import {
  GUITAR_CHORDS,
  GUITAR_STRINGS_STANDARD,
  INSTRUMENT_OPTIONS,
  MusicInstrumentType,
  playGuitarChord,
  playGuitarNote,
  playZuojianGuitarPattern,
} from '../../utils/sound';

export type GuitarSessionMode = 'together' | 'listen' | 'play_for';

interface GuitarActivityModalProps {
  isOpen: boolean;
  onClose: () => void;
  characterName: string;
  onSendGuitarPerformance: (summaryText: string, mode: GuitarSessionMode) => void;
}

const CHORD_LIST = Object.values(GUITAR_CHORDS);

export const GuitarActivityModal: React.FC<GuitarActivityModalProps> = ({
  isOpen,
  onClose,
  characterName,
  onSendGuitarPerformance,
}) => {
  const [mode, setMode] = useState<GuitarSessionMode>('together');
  const [instrument, setInstrument] = useState<MusicInstrumentType>('acoustic');
  const [activeChordId, setActiveChordId] = useState<string>('Am');
  const [vibratingStrings, setVibratingStrings] = useState<Record<number, boolean>>({});
  const [zuojianJamActive, setZuojianJamActive] = useState(false);
  const [listenPlayingId, setListenPlayingId] = useState<string | null>(null);
  const [listenProgress, setListenProgress] = useState<number>(0);
  const [listenCurrentChord, setListenCurrentChord] = useState<string>('');
  const [lastZuojianStyle, setLastZuojianStyle] = useState<string>('');

  const playedNotesRef = useRef<string[]>([]);
  const jamTimerRef = useRef<number | null>(null);
  const listenStopRef = useRef<(() => void) | null>(null);
  const fretboardRef = useRef<HTMLDivElement | null>(null);
  const isStrummingRef = useRef<boolean>(false);
  const lastStrummedStringRef = useRef<number | null>(null);

  const stopListenPlayback = () => {
    if (listenStopRef.current) {
      listenStopRef.current();
      listenStopRef.current = null;
    }
    setListenPlayingId(null);
    setListenProgress(0);
    setListenCurrentChord('');
  };

  const stopAllPlayback = () => {
    if (jamTimerRef.current) {
      window.clearInterval(jamTimerRef.current);
      jamTimerRef.current = null;
    }
    setZuojianJamActive(false);
    stopListenPlayback();
  };

  useEffect(() => {
    if (!isOpen) {
      stopAllPlayback();
      return;
    }
    playedNotesRef.current = [];
    setLastZuojianStyle('');
  }, [isOpen]);

  useEffect(() => {
    return () => {
      stopAllPlayback();
    };
  }, []);

  if (!isOpen) return null;

  const instrumentLabel =
    INSTRUMENT_OPTIONS.find((opt) => opt.id === instrument)?.label || '木吉他';

  const recordToken = (token: string) => {
    playedNotesRef.current = [...playedNotesRef.current.slice(-15), token];
  };

  const triggerStringVibration = (stringNo: number) => {
    setVibratingStrings((prev) => ({ ...prev, [stringNo]: true }));
    window.setTimeout(() => {
      setVibratingStrings((prev) => {
        if (!prev[stringNo]) return prev;
        const copy = { ...prev };
        delete copy[stringNo];
        return copy;
      });
    }, 280);
  };

  const getChordFreqForStringIdx = (idxFromTop: number): number => {
    // GUITAR_STRINGS_STANDARD renders String 6 (idx 0) -> String 1 (idx 5)
    const spec = GUITAR_CHORDS[activeChordId];
    if (spec && spec.freqs[idxFromTop]) {
      return spec.freqs[idxFromTop];
    }
    return GUITAR_STRINGS_STANDARD[idxFromTop]?.freq || 220;
  };

  const pluckStringAtIdx = (idxFromTop: number) => {
    const st = GUITAR_STRINGS_STANDARD[idxFromTop];
    if (!st) return;
    const freq = getChordFreqForStringIdx(idxFromTop);
    triggerStringVibration(st.stringNo);
    playGuitarNote(freq, 1.4, instrument);
    recordToken(`${activeChordId}:${st.stringNo}弦`);

    if (mode === 'together' && !zuojianJamActive) {
      const spec = GUITAR_CHORDS[activeChordId];
      if (spec && spec.freqs[0]) {
        window.setTimeout(() => {
          playGuitarNote(spec.freqs[0], 0.9, 'bass', 0.04);
        }, 160);
      }
    }
  };

  const handleSelectChord = (chordId: string) => {
    setActiveChordId(chordId);
    playGuitarChord(chordId, 'down', instrument);
    GUITAR_STRINGS_STANDARD.forEach((st, idx) => {
      window.setTimeout(() => triggerStringVibration(st.stringNo), idx * 24);
    });
    recordToken(chordId);
  };

  const handleStrumSweep = (dir: 'down' | 'up') => {
    playGuitarChord(activeChordId, dir, instrument);
    const list =
      dir === 'up' ? [...GUITAR_STRINGS_STANDARD].reverse() : GUITAR_STRINGS_STANDARD;
    list.forEach((st, idx) => {
      window.setTimeout(() => triggerStringVibration(st.stringNo), idx * 26);
    });
    recordToken(`${activeChordId}${dir === 'down' ? '↓' : '↑'}`);
  };

  const getHoveredStringIdx = (clientY: number): number | null => {
    const box = fretboardRef.current;
    if (!box) return null;
    const rect = box.getBoundingClientRect();
    if (clientY < rect.top - 6 || clientY > rect.bottom + 6) return null;
    const rel = Math.max(0, Math.min(0.999, (clientY - rect.top) / Math.max(1, rect.height)));
    return Math.floor(rel * GUITAR_STRINGS_STANDARD.length);
  };

  const handleFretboardPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    isStrummingRef.current = true;
    const idx = getHoveredStringIdx(e.clientY);
    if (idx !== null) {
      lastStrummedStringRef.current = idx;
      pluckStringAtIdx(idx);
    }
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleFretboardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isStrummingRef.current) return;
    const idx = getHoveredStringIdx(e.clientY);
    if (idx !== null && idx !== lastStrummedStringRef.current) {
      // If pointer jumped over an intermediate string quickly, pluck passed strings smoothly
      const prev = lastStrummedStringRef.current;
      if (prev !== null && Math.abs(idx - prev) > 1) {
        const step = idx > prev ? 1 : -1;
        for (let k = prev + step; k !== idx + step; k += step) {
          pluckStringAtIdx(k);
        }
      } else {
        pluckStringAtIdx(idx);
      }
      lastStrummedStringRef.current = idx;
    }
  };

  const handleFretboardPointerUp = () => {
    isStrummingRef.current = false;
    lastStrummedStringRef.current = null;
  };

  const handleTriggerZuojianPlay = (style: 'fingerpick' | 'rock' | 'gentle' | 'ballad') => {
    if (listenPlayingId === style) {
      stopListenPlayback();
      return;
    }
    stopListenPlayback();
    setListenPlayingId(style);
    setListenProgress(6);

    const info = playZuojianGuitarPattern(style, instrument, {
      onChordStep: (ch, pct) => {
        setListenCurrentChord(ch);
        setListenProgress(pct);
      },
      onDone: () => {
        setListenPlayingId(null);
        setListenProgress(100);
        setListenCurrentChord('');
      },
    });
    listenStopRef.current = info.stop;
    setLastZuojianStyle(`${info.title}（${info.progression}）`);
  };

  const toggleTogetherBacking = () => {
    if (zuojianJamActive) {
      if (jamTimerRef.current) {
        window.clearInterval(jamTimerRef.current);
        jamTimerRef.current = null;
      }
      setZuojianJamActive(false);
      return;
    }
    setZuojianJamActive(true);
    const backingLoop = ['Am', 'F', 'C', 'G', 'Dm', 'E7'];
    let idx = 0;
    const playBeat = () => {
      const ch = backingLoop[idx % backingLoop.length];
      setActiveChordId(ch);
      playGuitarChord(ch, idx % 2 === 0 ? 'down' : 'up', instrument);
      idx += 1;
    };
    playBeat();
    jamTimerRef.current = window.setInterval(playBeat, 1450);
  };

  const handleCompleteSend = () => {
    stopAllPlayback();

    const sequence =
      playedNotesRef.current.length > 0 ? playedNotesRef.current.join(' → ') : activeChordId;

    if (mode === 'listen') {
      const styleDesc = lastZuojianStyle || '天台深夜指弹长曲（Am → F → C → G）';
      onSendGuitarPerformance(
        `[和左见弹吉他 · 听左见弹] 我选了用「${instrumentLabel}」让${characterName}弹奏长段「${styleDesc}」，认真听完了整段旋律和尾音。`,
        'listen'
      );
    } else if (mode === 'play_for') {
      onSendGuitarPerformance(
        `[和左见弹吉他 · 我弹给左见听] 我切换成「${instrumentLabel}」，亲手拨弦弹了一段「${sequence}」给${characterName}听，看看他怎么评价。`,
        'play_for'
      );
    } else {
      onSendGuitarPerformance(
        `[和左见弹吉他 · 一起合奏] 我和${characterName}一起用「${instrumentLabel}」拨弦合奏了「${sequence}」，旋律自然叠在了一起。`,
        'together'
      );
    }
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="absolute inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end justify-center p-2"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[384px] rounded-[26px] bg-[#17171B] text-zinc-100 border border-zinc-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-zinc-800/90 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-rose-500/15 border border-rose-400/30 text-rose-400 flex items-center justify-center shrink-0">
              <Guitar className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[13.5px] font-bold text-white truncate">
                和 {characterName} 拨弦合奏
              </div>
              <div className="text-[10.5px] text-zinc-400 truncate">
                按住和弦滑动手指拨弄琴弦，或换不同乐器听他弹整段长曲
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭吉他"
            className="w-8 h-8 rounded-xl text-zinc-400 hover:bg-zinc-800 hover:text-white flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3.5 space-y-3 overflow-y-auto">
          {/* Mode Tabs */}
          <div className="grid grid-cols-3 gap-1.5 bg-zinc-900 p-1 rounded-2xl border border-zinc-800">
            {[
              { id: 'together' as const, label: '一起合奏', icon: <Music2 className="w-3.5 h-3.5" /> },
              { id: 'listen' as const, label: '听他弹', icon: <Headphones className="w-3.5 h-3.5" /> },
              { id: 'play_for' as const, label: '我弹给他听', icon: <Sparkles className="w-3.5 h-3.5" /> },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`h-8 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 transition-colors ${
                  mode === tab.id
                    ? 'bg-rose-500 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          {/* Diverse Instruments Selector */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10.5px] text-zinc-400">
              <span>切换乐器音色</span>
              {mode === 'together' && (
                <button
                  type="button"
                  onClick={toggleTogetherBacking}
                  className={`px-2.5 py-0.5 rounded-lg text-[10.5px] font-bold flex items-center gap-1 border transition-colors ${
                    zuojianJamActive
                      ? 'bg-rose-500/20 border-rose-400 text-rose-300'
                      : 'bg-zinc-900 border-zinc-700 text-zinc-200 hover:bg-zinc-800'
                  }`}
                >
                  <Play className="w-2.5 h-2.5" />
                  <span>{zuojianJamActive ? '暂停左见伴奏' : '左见打节奏伴奏'}</span>
                </button>
              )}
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {INSTRUMENT_OPTIONS.map((inst) => (
                <button
                  key={inst.id}
                  type="button"
                  onClick={() => setInstrument(inst.id)}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border shrink-0 transition-colors ${
                    instrument === inst.id
                      ? 'bg-rose-500 border-rose-400 text-white'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {inst.label}
                </button>
              ))}
            </div>
          </div>

          {/* Listen Mode: Longer Multi-Section Zuojian Songs */}
          {mode === 'listen' ? (
            <div className="space-y-2.5 bg-zinc-900/90 border border-zinc-800 rounded-2xl p-3">
              <div className="flex items-center justify-between">
                <span className="text-[11.5px] font-semibold text-zinc-300">
                  选一首让 {characterName} 完整弹给你听（约 15 秒长段）
                </span>
                {listenPlayingId && (
                  <button
                    type="button"
                    onClick={stopListenPlayback}
                    className="px-2 py-0.5 rounded-lg bg-rose-500/20 text-rose-300 text-[10px] font-bold flex items-center gap-1"
                  >
                    <Square className="w-2.5 h-2.5 fill-current" />
                    <span>停止</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2">
                {[
                  {
                    id: 'fingerpick' as const,
                    title: '天台深夜指弹长曲（9小节完整版）',
                    sub: 'Am → F → C → G → Am → Dm → F → E7',
                  },
                  {
                    id: 'rock' as const,
                    title: '乐队排练室摇滚扫弦（9小节燃段）',
                    sub: 'Em → C → G → E7 → Em → Dm → C → E7',
                  },
                  {
                    id: 'gentle' as const,
                    title: '靠在一起听的民谣长段（9小节）',
                    sub: 'C → Dsus2 → Am → G → F → C → Dm → G',
                  },
                  {
                    id: 'ballad' as const,
                    title: '凌晨窗边慢板抒情曲（10小节）',
                    sub: 'Dm → G → C → Am → Dm → E7 → Am',
                  },
                ].map((pat) => {
                  const isPlaying = listenPlayingId === pat.id;
                  return (
                    <button
                      key={pat.id}
                      type="button"
                      onClick={() => handleTriggerZuojianPlay(pat.id)}
                      className={`w-full text-left px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2 transition-colors ${
                        isPlaying
                          ? 'bg-rose-500/15 border-rose-400/60'
                          : 'bg-zinc-800/80 hover:bg-zinc-800 border-zinc-700/80'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[12px] font-bold text-white">{pat.title}</div>
                        <div className="text-[10px] text-zinc-400 truncate mt-0.5">{pat.sub}</div>
                      </div>
                      {isPlaying ? (
                        <Square className="w-4 h-4 text-rose-400 fill-rose-400 shrink-0" />
                      ) : (
                        <Play className="w-4 h-4 text-rose-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {(listenPlayingId || lastZuojianStyle) && (
                <div className="space-y-1.5 bg-zinc-950/60 border border-zinc-800 rounded-xl px-2.5 py-2">
                  <div className="flex items-center justify-between text-[10.5px]">
                    <span className="text-rose-300 font-semibold truncate">
                      {listenPlayingId
                        ? `正在演奏${listenCurrentChord ? ` · 和弦 ${listenCurrentChord}` : ''}`
                        : `已播完：${lastZuojianStyle}`}
                    </span>
                    <span className="text-zinc-400 font-mono">{listenProgress}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full bg-rose-500 transition-all duration-300"
                      style={{ width: `${listenProgress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Chord Hold Pads */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-zinc-400">
                  <span>1. 先点选左手按住的和弦（决定琴弦音高）</span>
                  <span className="text-rose-300 font-bold">当前：{activeChordId}</span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {CHORD_LIST.map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => handleSelectChord(ch.id)}
                      className={`py-1.5 rounded-xl border text-center transition-all active:scale-95 ${
                        activeChordId === ch.id
                          ? 'bg-rose-500/25 border-rose-400 text-white'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                      }`}
                    >
                      <div className="text-[12px] font-extrabold">{ch.label}</div>
                      <div className="text-[9px] text-zinc-400 truncate px-1">{ch.mood}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Plucking / Strumming Interactive Fretboard */}
              <div className="rounded-2xl bg-[#221D1A] border border-zinc-800 p-3 space-y-2">
                <div className="flex items-center justify-between text-[10.5px] text-zinc-300">
                  <span>2. 拨弄区 · 手指在弦上上下滑动或点按拨响</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleStrumSweep('down')}
                      className="px-2 py-0.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-rose-300 font-bold flex items-center gap-0.5"
                    >
                      <ArrowDown className="w-3 h-3" />
                      <span>下扫</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStrumSweep('up')}
                      className="px-2 py-0.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-rose-300 font-bold flex items-center gap-0.5"
                    >
                      <ArrowUp className="w-3 h-3" />
                      <span>回扫</span>
                    </button>
                  </div>
                </div>

                <div
                  ref={fretboardRef}
                  onPointerDown={handleFretboardPointerDown}
                  onPointerMove={handleFretboardPointerMove}
                  onPointerUp={handleFretboardPointerUp}
                  onPointerCancel={handleFretboardPointerUp}
                  className="relative rounded-xl bg-gradient-to-b from-[#1B1613] via-[#27201C] to-[#1A1512] border border-amber-900/30 py-1.5 px-2 select-none touch-none cursor-grab active:cursor-grabbing"
                >
                  {/* Vertical fret wire lines */}
                  <div className="pointer-events-none absolute inset-y-1 left-[28%] w-px bg-zinc-500/20" />
                  <div className="pointer-events-none absolute inset-y-1 left-[56%] w-px bg-zinc-500/20" />
                  <div className="pointer-events-none absolute inset-y-1 left-[82%] w-px bg-zinc-500/20" />

                  <div className="space-y-1">
                    {GUITAR_STRINGS_STANDARD.map((st) => {
                      const isActive = Boolean(vibratingStrings[st.stringNo]);
                      return (
                        <div
                          key={st.stringNo}
                          className="w-full h-7 flex items-center gap-2.5"
                        >
                          <span className="w-9 text-[9.5px] font-mono font-bold text-zinc-400 text-right shrink-0">
                            {st.note}
                          </span>
                          <div className="relative flex-1 flex items-center">
                            <span
                              className={`w-full rounded-full transition-all duration-150 ${
                                isActive
                                  ? 'bg-rose-400 scale-y-150 shadow-[0_0_10px_rgba(251,113,133,0.95)]'
                                  : 'bg-amber-200/80'
                              }`}
                              style={{
                                height: `${Math.max(1.5, st.stringNo * 0.45)}px`,
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Footer Action Button Only (removed bottom "已弹" text) */}
          <div className="flex items-center justify-end gap-2 pt-0.5">
            <button
              type="button"
              onClick={handleCompleteSend}
              className="w-full h-10 px-4 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-[12.5px] font-bold flex items-center justify-center gap-1.5 transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>
                {mode === 'listen'
                  ? '听完了，和左见聊聊'
                  : mode === 'play_for'
                  ? '把刚才弹的送给左见听'
                  : '结束合奏，听左见反应'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
