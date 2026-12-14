import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Trash2,
  Music,
  Upload,
  Headphones,
  Image as ImageIcon,
  Heart,
  RotateCcw,
  Repeat,
  ArrowUp,
  ArrowDown,
  X,
} from 'lucide-react';
import { CharacterCard, MusicTrackItem, UserPersona } from '../../types';
import { AppHeader } from '../AppHeader';
import { AvatarImg } from '../AvatarImg';
import { compressImageFile } from '../../utils/imageCompress';
import {
  probeAudioDurationLabel,
  putTrackAudioBlob,
  updateTrackMetaDuration,
} from '../../utils/musicStorage';

interface MusicAppProps {
  timeText: string;
  tracks: MusicTrackItem[];
  activeTrackId: string;
  isPlaying: boolean;
  loopEnabled?: boolean;
  currentTimeSec?: number;
  durationSec?: number;
  activeCharacter?: CharacterCard;
  userPersona?: UserPersona;
  onBack: () => void;
  onSelectTrack: (trackId: string) => void;
  onTogglePlay: () => void;
  onToggleLoop?: () => void;
  onSeek?: (timeSec: number) => void;
  onReorderTrack?: (fromIndex: number, toIndex: number) => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onAddTrack: (track: MusicTrackItem) => void;
  onUpdateTrackDuration?: (trackId: string, durationLabel: string) => void;
  onDeleteTrack: (trackId: string) => void;
}

const ACCENT_PALETTES = [
  { from: '#F4F4F5', to: '#E4E4E7' },
  { from: '#FEF2F2', to: '#FEE2E2' },
  { from: '#EFF6FF', to: '#DBEAFE' },
  { from: '#F5F3FF', to: '#EDE9FE' },
  { from: '#ECFDF5', to: '#D1FAE5' },
];

const LISTEN_BG_KEY = 'xiaoshouji_listen_together_bg_v2';
const EARBUD_LABELS_KEY = 'xiaoshouji_earbud_labels_v1';

const PRESET_LISTEN_BGS: Array<{ id: string; label: string; css: string; darkText: boolean }> = [
  {
    id: 'minimal_gray',
    label: '静谧高级灰',
    css: 'linear-gradient(165deg, #D4D4D8 0%, #E4E4E7 48%, #CBD5E1 100%)',
    darkText: true,
  },
  {
    id: 'smoke_charcoal',
    label: '深灰夜雾',
    css: 'linear-gradient(165deg, #27272A 0%, #3F3F46 52%, #52525B 100%)',
    darkText: false,
  },
  {
    id: 'cloud_white',
    label: '极简灰白',
    css: 'linear-gradient(165deg, #F4F4F5 0%, #E4E4E7 55%, #D4D4D8 100%)',
    darkText: true,
  },
  {
    id: 'lavender_mist',
    label: '浅紫雾空',
    css: 'linear-gradient(160deg, #F3E8FF 0%, #E9D5FF 42%, #DDD6FE 100%)',
    darkText: true,
  },
  {
    id: 'rainy_slate',
    label: '雨夜蓝灰',
    css: 'linear-gradient(165deg, #0F172A 0%, #1E293B 50%, #334155 100%)',
    darkText: false,
  },
];

interface SavedListenBg {
  presetId: string;
  customImage?: string;
}

interface EarbudLabels {
  left: string;
  right: string;
}

function loadListenBg(): SavedListenBg {
  try {
    const raw = localStorage.getItem(LISTEN_BG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedListenBg>;
      return {
        presetId: parsed.presetId || 'minimal_gray',
        customImage: parsed.customImage || undefined,
      };
    }
  } catch {
    // ignore
  }
  return { presetId: 'minimal_gray' };
}

function saveListenBg(next: SavedListenBg) {
  try {
    localStorage.setItem(LISTEN_BG_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

function loadEarbudLabels(): EarbudLabels {
  try {
    const raw = localStorage.getItem(EARBUD_LABELS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<EarbudLabels>;
      return {
        left: String(parsed.left || 'L').slice(0, 8),
        right: String(parsed.right || 'R').slice(0, 8),
      };
    }
  } catch {
    // ignore
  }
  return { left: 'L', right: 'R' };
}

function saveEarbudLabels(next: EarbudLabels) {
  try {
    localStorage.setItem(EARBUD_LABELS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

/** Crisp Bluetooth Earbud SVG (Left / Right) with customizable text */
const BluetoothEarbudIcon: React.FC<{
  side: 'left' | 'right';
  label: string;
  light?: boolean;
  onClick?: () => void;
}> = ({ side, label, light = false, onClick }) => {
  const stroke = light ? '#FFFFFF' : '#3F3F46';
  const fill = light ? 'rgba(255,255,255,0.92)' : '#FFFFFF';
  const accent = light ? '#D4D4D8' : '#71717A';
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center gap-0.5 shrink-0 transition-transform active:scale-95 ${
        side === 'left' ? '-rotate-12' : 'rotate-12'
      }`}
      title="点击修改蓝牙耳机上的文字"
    >
      <svg
        viewBox="0 0 28 34"
        className="w-5 h-6 drop-shadow-sm"
        style={{ transform: side === 'right' ? 'scaleX(-1)' : undefined }}
        aria-hidden="true"
      >
        <path
          d="M16 4 C9.5 4 5 8 5 13 C5 17.5 8.5 20.5 13 20.5 L15 20.5 L15 29 C15 30.8 16.4 32 18 32 C19.6 32 21 30.8 21 29 L21 12 C21 7.2 19 4 16 4 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <ellipse cx="10.5" cy="12.5" rx="2.6" ry="3.4" fill={accent} />
        <line x1="18" y1="22" x2="18" y2="27.5" stroke={accent} strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      <span
        className={`text-[9px] font-extrabold leading-none max-w-[44px] truncate px-1 py-0.5 rounded ${
          light
            ? 'text-white/95 bg-white/15 hover:bg-white/25'
            : 'text-zinc-700 bg-white/70 hover:bg-white'
        }`}
      >
        {label || (side === 'left' ? 'L' : 'R')}
      </span>
    </button>
  );
};

function formatClockSec(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function parseMp3Metadata(filename: string): { title: string; artist: string } {
  const base = filename.replace(/\.[^/.]+$/, '').trim() || '本地 MP3 歌曲';
  if (base.includes(' - ')) {
    const [first, ...rest] = base.split(' - ').map((s) => s.trim()).filter(Boolean);
    if (first && rest.length > 0) {
      return { artist: first, title: rest.join(' - ') };
    }
  }
  return { title: base, artist: '本地 MP3' };
}

export const MusicApp: React.FC<MusicAppProps> = ({
  timeText,
  tracks,
  activeTrackId,
  isPlaying,
  loopEnabled = true,
  currentTimeSec = 0,
  durationSec = 0,
  activeCharacter,
  userPersona,
  onBack,
  onSelectTrack,
  onTogglePlay,
  onToggleLoop,
  onSeek,
  onReorderTrack,
  onPrevTrack,
  onNextTrack,
  onAddTrack,
  onUpdateTrackDuration,
  onDeleteTrack,
}) => {
  const [mode, setMode] = useState<'playlist' | 'together'>('together');
  const [importNotice, setImportNotice] = useState('');
  const [isSeeking, setIsSeeking] = useState(false);
  const [seekValueSec, setSeekValueSec] = useState(0);

  // Listen Together state
  const [listenBg, setListenBg] = useState<SavedListenBg>(() => loadListenBg());
  const [showBgPicker, setShowBgPicker] = useState(false);
  const [earbudLabels, setEarbudLabels] = useState<EarbudLabels>(() => loadEarbudLabels());
  const [showEarbudEditor, setShowEarbudEditor] = useState(false);
  const [earbudDraft, setEarbudDraft] = useState<EarbudLabels>(() => loadEarbudLabels());
  const [listenSec, setListenSec] = useState(0);
  const [heartPop, setHeartPop] = useState(false);
  const bgFileRef = useRef<HTMLInputElement>(null);
  const mp3FileRef = useRef<HTMLInputElement>(null);

  const activeTrack = tracks.find((t) => t.id === activeTrackId) || tracks[0];
  const charName = activeCharacter?.remark || activeCharacter?.name || 'Load';
  const userName = userPersona?.name || '用户';

  // Live listen-together timer
  useEffect(() => {
    if (mode !== 'together') return;
    const id = window.setInterval(() => {
      if (isPlaying) {
        setListenSec((s) => s + 1);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [mode, isPlaying]);

  const handleSelectBgPreset = (presetId: string) => {
    const next: SavedListenBg = { presetId, customImage: undefined };
    setListenBg(next);
    saveListenBg(next);
  };

  const handleUploadBgImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 900, 0.84);
      if (compressed) {
        const next: SavedListenBg = { presetId: listenBg.presetId, customImage: compressed };
        setListenBg(next);
        saveListenBg(next);
        setShowBgPicker(false);
        return;
      }
    } catch {
      // fallback below
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const next: SavedListenBg = { presetId: listenBg.presetId, customImage: reader.result };
        setListenBg(next);
        saveListenBg(next);
        setShowBgPicker(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePulseHeart = () => {
    setHeartPop(true);
    window.setTimeout(() => setHeartPop(false), 450);
  };

  const handleImportMp3Files = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    let firstAddedId = '';
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const trackId = `trk_mp3_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`;
      const { title, artist } = parseMp3Metadata(file.name);
      const palette = ACCENT_PALETTES[(tracks.length + i) % ACCENT_PALETTES.length];
      const blobUrl = URL.createObjectURL(file);

      const fresh: MusicTrackItem = {
        id: trackId,
        title,
        artist,
        durationLabel: 'MP3',
        accentFrom: palette.from,
        accentTo: palette.to,
        audioUrl: blobUrl,
        localBlobId: trackId,
        isCustom: true,
      };
      await putTrackAudioBlob(trackId, file, fresh);

      onAddTrack(fresh);
      if (!firstAddedId) firstAddedId = trackId;

      void probeAudioDurationLabel(blobUrl).then((durLabel) => {
        if (durLabel && durLabel !== 'MP3') {
          onUpdateTrackDuration?.(trackId, durLabel);
          void updateTrackMetaDuration(trackId, durLabel);
        }
      });
    }

    if (firstAddedId) {
      onSelectTrack(firstAddedId);
      setImportNotice(`已导入 ${files.length} 首 MP3 并自动开始播放`);
      window.setTimeout(() => setImportNotice(''), 3200);
    }
  };

  const activePreset =
    PRESET_LISTEN_BGS.find((p) => p.id === listenBg.presetId) || PRESET_LISTEN_BGS[0];
  const isLightOnBg = Boolean(listenBg.customImage) || !activePreset.darkText;
  const hasAudioPlayable = Boolean(activeTrack?.audioUrl);
  const effectiveDuration = durationSec > 0.5 ? durationSec : 0;
  const displayTimeSec = isSeeking ? seekValueSec : currentTimeSec;
  const progressRatio =
    effectiveDuration > 0 ? Math.min(1, Math.max(0, displayTimeSec / effectiveDuration)) : 0;

  return (
    <div className="flex-1 flex flex-col bg-[#F7F8FA] text-zinc-900 overflow-hidden relative">
      <AppHeader
        timeText={timeText}
        title={mode === 'together' ? '一起听' : '音乐播放器'}
        onBack={onBack}
        tone="dark"
        rightSlot={
          <div className="flex items-center gap-1">
            {mode === 'together' ? (
              <button
                type="button"
                onClick={() => setShowBgPicker((v) => !v)}
                className="min-h-[34px] px-2 flex items-center gap-1 text-[11px] font-bold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-xl transition-colors"
                title="自定义背景"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>背景</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => mp3FileRef.current?.click()}
                className="min-h-[34px] px-2.5 flex items-center gap-1 text-[11px] font-bold text-zinc-900 bg-zinc-100 hover:bg-zinc-200 rounded-xl transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>导入 MP3</span>
              </button>
            )}
          </div>
        }
      />

      {/* Hidden MP3 File Input (direct one-tap import & play) */}
      <input
        ref={mp3FileRef}
        type="file"
        accept=".mp3,audio/mpeg,audio/*"
        multiple
        onChange={(e) => void handleImportMp3Files(e)}
        className="hidden"
      />

      {/* Mode Switch Strip: 一起听 / 歌单 */}
      <div className="shrink-0 bg-white border-b border-zinc-200/80 px-4 py-1.5 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setMode('together')}
          className={`flex-1 h-8 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
            mode === 'together'
              ? 'bg-zinc-800 text-white shadow-2xs'
              : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/70'
          }`}
        >
          <Headphones className="w-3.5 h-3.5" />
          <span>一起听</span>
        </button>
        <button
          type="button"
          onClick={() => setMode('playlist')}
          className={`flex-1 h-8 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
            mode === 'playlist'
              ? 'bg-zinc-900 text-white shadow-2xs'
              : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/70'
          }`}
        >
          <Music className="w-3.5 h-3.5" />
          <span>歌单 ({tracks.length})</span>
        </button>
      </div>

      {/* ==================== TOGETHER VIEW ==================== */}
      {mode === 'together' ? (
        <div
          className="relative flex-1 flex flex-col justify-between overflow-hidden"
          style={
            listenBg.customImage
              ? {
                  backgroundImage: `url(${listenBg.customImage})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                }
              : { background: activePreset.css }
          }
        >
          {listenBg.customImage && (
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/38 via-black/25 to-black/55 backdrop-blur-[1.5px]" />
          )}

          {/* Top Paired Avatars (close together, zero lines) + Swapped User & Load Wireless Earbuds */}
          <div className="relative z-10 px-4 pt-4 pb-1 flex flex-col items-center gap-1.5">
            <div className="flex items-center justify-center gap-2">
              <BluetoothEarbudIcon
                side="right"
                label={earbudLabels.right}
                light={isLightOnBg}
                onClick={() => {
                  setEarbudDraft(earbudLabels);
                  setShowEarbudEditor(true);
                }}
              />

              <div className="relative flex items-center">
                {/* User Avatar */}
                <div className="flex flex-col items-center gap-1 -mr-1 z-10">
                  <div className="p-0.5 rounded-full bg-white shadow-md">
                    <AvatarImg
                      src={userPersona?.avatar}
                      name={userName}
                      sizeClass="w-12 h-12"
                      roundedClass="rounded-full"
                    />
                  </div>
                  <span
                    className={`text-[10px] font-bold max-w-[54px] truncate ${
                      isLightOnBg ? 'text-white drop-shadow' : 'text-zinc-800'
                    }`}
                  >
                    {userName}
                  </span>
                </div>

                {/* Heart badge nested tightly between avatars */}
                <button
                  type="button"
                  onClick={handlePulseHeart}
                  aria-label="发送心动"
                  className={`relative z-20 -mx-1 mb-4 w-6 h-6 rounded-full flex items-center justify-center shadow-sm border transition-transform ${
                    heartPop ? 'scale-125' : 'active:scale-95'
                  } ${
                    isLightOnBg
                      ? 'bg-white/90 border-white text-rose-500'
                      : 'bg-white border-zinc-200 text-rose-500'
                  }`}
                >
                  <Heart className="w-3 h-3 fill-current" />
                </button>

                {/* Character Avatar */}
                <div className="flex flex-col items-center gap-1 -ml-1 z-10">
                  <div className="p-0.5 rounded-full bg-white shadow-md">
                    <AvatarImg
                      src={activeCharacter?.avatar}
                      name={charName}
                      sizeClass="w-12 h-12"
                      roundedClass="rounded-full"
                    />
                  </div>
                  <span
                    className={`text-[10px] font-bold max-w-[54px] truncate ${
                      isLightOnBg ? 'text-white drop-shadow' : 'text-zinc-800'
                    }`}
                  >
                    {charName}
                  </span>
                </div>
              </div>

              <BluetoothEarbudIcon
                side="left"
                label={earbudLabels.left}
                light={isLightOnBg}
                onClick={() => {
                  setEarbudDraft(earbudLabels);
                  setShowEarbudEditor(true);
                }}
              />
            </div>

            <div className="flex items-center justify-center pt-1">
              <span
                className={`text-[22px] leading-none font-mono font-extrabold tracking-wider tabular-nums ${
                  isLightOnBg ? 'text-white drop-shadow' : 'text-zinc-800'
                }`}
              >
                {formatClockSec(listenSec)}
              </span>
            </div>
          </div>

          {/* Center Black Vinyl Disc with Grooves and Transparent Center Circle */}
          <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-5 py-2 min-h-0">
            <div className="relative flex items-center justify-center my-1">
              <div
                onClick={onTogglePlay}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') onTogglePlay();
                }}
                aria-label={isPlaying ? '暂停播放' : '开始播放'}
                className="relative w-30 h-30 rounded-full cursor-pointer flex items-center justify-center border-2 border-zinc-800 shadow-[0_14px_32px_rgba(0,0,0,0.34),inset_0_0_12px_rgba(255,255,255,0.08)]"
                style={{
                  background:
                    'radial-gradient(circle, #27272A 0%, #141417 58%, #09090B 100%)',
                  maskImage:
                    'radial-gradient(circle, transparent 0px, transparent 17px, black 18px)',
                  WebkitMaskImage:
                    'radial-gradient(circle, transparent 0px, transparent 17px, black 18px)',
                  animation: 'listenVinylSpin 5s linear infinite',
                  animationPlayState: isPlaying ? 'running' : 'paused',
                }}
              >
                {/* Delicate dark vinyl grooves */}
                <div className="pointer-events-none absolute inset-1.5 rounded-full border border-zinc-700/55" />
                <div className="pointer-events-none absolute inset-3.5 rounded-full border border-zinc-700/45" />
                <div className="pointer-events-none absolute inset-5.5 rounded-full border border-zinc-700/40" />
                <div className="pointer-events-none absolute inset-7.5 rounded-full border border-zinc-600/50" />

                {/* Asymmetric glossy vinyl sheen so rotation is unmistakably visible */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-full"
                  style={{
                    background:
                      'conic-gradient(from 25deg, rgba(255,255,255,0.28) 0deg, rgba(255,255,255,0.04) 55deg, rgba(255,255,255,0.01) 165deg, rgba(255,255,255,0.16) 215deg, rgba(255,255,255,0.02) 275deg, rgba(255,255,255,0.28) 360deg)',
                  }}
                />
                {/* Crisp vinyl index marker & groove arc for clear rotation feedback */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-white/80 shadow-[0_0_4px_rgba(255,255,255,0.7)]"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-4 rounded-full border-t-2 border-l border-white/25"
                />
              </div>
              {/* Subtle transparent center hole ring */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute w-9.5 h-9.5 rounded-full border border-zinc-700/80 bg-transparent"
              />
              {/* Minimalist turntable tonearm that engages when playing */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-2 -right-5 w-10 h-14 origin-[28px_8px] transition-transform duration-500 ease-out"
                style={{
                  transform: isPlaying ? 'rotate(18deg)' : 'rotate(-6deg)',
                }}
              >
                <div className="absolute right-2 top-1 w-3 h-3 rounded-full bg-zinc-200 border border-zinc-500 shadow-sm" />
                <div className="absolute right-[13px] top-3 w-[2.5px] h-9 rounded-full bg-zinc-300 shadow-xs" />
                <div className="absolute right-[11px] bottom-1 w-2 h-2.5 rounded-[2px] bg-zinc-700 border border-zinc-400 rotate-12" />
              </div>
            </div>

            {/* Song Title, Artist & Progress */}
            {activeTrack ? (
              <div className="mt-3 text-center max-w-full w-full space-y-1">
                <div
                  className={`text-[15px] font-extrabold truncate px-3 ${
                    isLightOnBg ? 'text-white drop-shadow' : 'text-zinc-900'
                  }`}
                >
                  {activeTrack.title}
                </div>
                <div
                  className={`text-xs truncate ${
                    isLightOnBg ? 'text-white/80 drop-shadow-xs' : 'text-zinc-600'
                  }`}
                >
                  {activeTrack.artist} · {activeTrack.durationLabel}
                </div>

                {hasAudioPlayable ? (
                  <div className="pt-2 px-6 space-y-1.5">
                    <div className="relative h-5 flex items-center">
                      <div
                        className={`w-full h-1.5 rounded-full overflow-hidden ${
                          isLightOnBg ? 'bg-white/25' : 'bg-white/75'
                        }`}
                      >
                        <div
                          className={`h-full rounded-full ${
                            isSeeking ? '' : 'transition-all duration-200'
                          } ${isLightOnBg ? 'bg-white' : 'bg-zinc-900'}`}
                          style={{ width: `${(progressRatio * 100).toFixed(2)}%` }}
                        />
                      </div>
                      <div
                        className={`pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full shadow-md border ${
                          isLightOnBg
                            ? 'bg-white border-zinc-300'
                            : 'bg-zinc-900 border-white'
                        }`}
                        style={{ left: `${(progressRatio * 100).toFixed(2)}%` }}
                      />
                      <input
                        type="range"
                        aria-label="拖动歌曲进度条"
                        min={0}
                        max={effectiveDuration > 0 ? effectiveDuration : 100}
                        step={0.2}
                        disabled={effectiveDuration <= 0}
                        value={
                          effectiveDuration > 0
                            ? Math.min(effectiveDuration, Math.max(0, displayTimeSec))
                            : 0
                        }
                        onPointerDown={() => {
                          setIsSeeking(true);
                          setSeekValueSec(currentTimeSec);
                        }}
                        onChange={(e) => {
                          const nextSec = Number(e.target.value);
                          setSeekValueSec(nextSec);
                          onSeek?.(nextSec);
                        }}
                        onPointerUp={() => setIsSeeking(false)}
                        onBlur={() => setIsSeeking(false)}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-default"
                      />
                    </div>
                    <div
                      className={`flex justify-between text-[12px] font-mono font-bold tabular-nums ${
                        isLightOnBg ? 'text-white/85' : 'text-zinc-600'
                      }`}
                    >
                      <span>{formatClockSec(displayTimeSec)}</span>
                      <span>
                        {effectiveDuration > 0
                          ? formatClockSec(effectiveDuration)
                          : activeTrack.durationLabel}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p
                    className={`pt-1 text-[11px] font-medium ${
                      isLightOnBg ? 'text-white/75' : 'text-zinc-500'
                    }`}
                  >
                    请前往「歌单」导入 MP3
                  </p>
                )}
              </div>
            ) : (
              <div className="mt-3 text-center max-w-full w-full space-y-1">
                <div
                  className={`text-[14px] font-extrabold ${
                    isLightOnBg ? 'text-white drop-shadow' : 'text-zinc-800'
                  }`}
                >
                  歌单暂未导入曲目
                </div>
                <p
                  className={`text-[11px] font-medium ${
                    isLightOnBg ? 'text-white/75' : 'text-zinc-600'
                  }`}
                >
                  请前往「歌单」导入本地 MP3 文件
                </p>
              </div>
            )}

            {importNotice && (
              <div className="mt-2 px-3 py-1 rounded-full bg-white/90 text-zinc-800 text-[11px] font-bold shadow-xs">
                {importNotice}
              </div>
            )}
          </div>

          {/* Bottom Playback Controls */}
          <div className="relative z-10 px-4 pb-5 pt-2 space-y-2">
            <div className="flex items-center justify-center gap-4">
              <div className="w-9 h-9 shrink-0" aria-hidden="true" />
              <button
                type="button"
                aria-label="上一首"
                onClick={onPrevTrack}
                className={`w-10 h-10 rounded-full backdrop-blur-md border flex items-center justify-center transition-colors ${
                  isLightOnBg
                    ? 'bg-white/20 hover:bg-white/30 border-white/35 text-white'
                    : 'bg-white/80 hover:bg-white border-zinc-300/80 text-zinc-800'
                }`}
              >
                <SkipBack className="w-4.5 h-4.5" />
              </button>
              <button
                type="button"
                aria-label={isPlaying ? '暂停' : '播放'}
                onClick={onTogglePlay}
                className={`w-13 h-13 rounded-full flex items-center justify-center shadow-lg transition-transform active:scale-95 ${
                  isLightOnBg
                    ? 'bg-white text-zinc-900 hover:bg-white/90'
                    : 'bg-zinc-900 hover:bg-zinc-800 text-white'
                }`}
              >
                {isPlaying ? (
                  <Pause className="w-5.5 h-5.5 fill-current" />
                ) : (
                  <Play className="w-5.5 h-5.5 fill-current ml-0.5" />
                )}
              </button>
              <button
                type="button"
                aria-label="下一首"
                onClick={onNextTrack}
                className={`w-10 h-10 rounded-full backdrop-blur-md border flex items-center justify-center transition-colors ${
                  isLightOnBg
                    ? 'bg-white/20 hover:bg-white/30 border-white/35 text-white'
                    : 'bg-white/80 hover:bg-white border-zinc-300/80 text-zinc-800'
                }`}
              >
                <SkipForward className="w-4.5 h-4.5" />
              </button>
              <button
                type="button"
                aria-label={loopEnabled ? '循环播放已开启，点击关闭' : '循环播放已关闭，点击开启'}
                title={loopEnabled ? '循环播放：已开启' : '循环播放：已关闭'}
                onClick={onToggleLoop}
                className={`w-9 h-9 rounded-full backdrop-blur-md border flex items-center justify-center transition-colors shrink-0 ${
                  loopEnabled
                    ? isLightOnBg
                      ? 'bg-white text-zinc-900 border-white shadow-sm'
                      : 'bg-zinc-900 text-white border-zinc-900 shadow-sm'
                    : isLightOnBg
                    ? 'bg-white/15 hover:bg-white/25 border-white/25 text-white/55'
                    : 'bg-white/60 hover:bg-white border-zinc-300/80 text-zinc-400'
                }`}
              >
                <Repeat className="w-4 h-4" />
              </button>
            </div>
            <div
              className={`text-center text-[10px] font-semibold ${
                isLightOnBg ? 'text-white/75' : 'text-zinc-500'
              }`}
            >
              {loopEnabled ? '循环播放已开启（单曲/列表自动循环）' : '循环播放已关闭（播完最后一首停止）'}
            </div>
          </div>

          {/* Bluetooth Earbud Text Editor Sheet */}
          {showEarbudEditor && (
            <div
              onClick={() => setShowEarbudEditor(false)}
              className="absolute inset-0 z-30 bg-black/35 backdrop-blur-[2px] flex items-end"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full rounded-t-3xl bg-white border-t border-zinc-200 p-4 space-y-3 shadow-2xl"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-zinc-900">自定义蓝牙耳机文字</span>
                  <button type="button" onClick={() => setShowEarbudEditor(false)}>
                    <X className="w-4 h-4 text-zinc-400" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                      右耳文字（我戴着）
                    </label>
                    <input
                      type="text"
                      maxLength={8}
                      value={earbudDraft.right}
                      onChange={(e) => setEarbudDraft((prev) => ({ ...prev, right: e.target.value }))}
                      placeholder="R"
                      className="w-full h-9 px-2.5 rounded-xl bg-zinc-100 border border-zinc-200 text-xs font-bold text-zinc-900 focus:outline-none focus:border-zinc-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                      左耳文字（{charName} 戴着）
                    </label>
                    <input
                      type="text"
                      maxLength={8}
                      value={earbudDraft.left}
                      onChange={(e) => setEarbudDraft((prev) => ({ ...prev, left: e.target.value }))}
                      placeholder="L"
                      className="w-full h-9 px-2.5 rounded-xl bg-zinc-100 border border-zinc-200 text-xs font-bold text-zinc-900 focus:outline-none focus:border-zinc-400"
                    />
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next: EarbudLabels = {
                        left: earbudDraft.left.trim() || 'L',
                        right: earbudDraft.right.trim() || 'R',
                      };
                      setEarbudLabels(next);
                      saveEarbudLabels(next);
                      setShowEarbudEditor(false);
                    }}
                    className="flex-1 h-9 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold"
                  >
                    保存文字
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const reset = { left: 'L', right: 'R' };
                      setEarbudDraft(reset);
                      setEarbudLabels(reset);
                      saveEarbudLabels(reset);
                    }}
                    className="h-9 px-3 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-bold"
                  >
                    恢复 L/R
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Custom Background Picker Sheet */}
          {showBgPicker && (
            <div
              onClick={() => setShowBgPicker(false)}
              className="absolute inset-0 z-30 bg-black/35 backdrop-blur-[2px] flex items-end"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full rounded-t-3xl bg-white border-t border-zinc-200 p-4 space-y-3 shadow-2xl"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-zinc-900">自定义一起听背景</span>
                  <button type="button" onClick={() => setShowBgPicker(false)}>
                    <X className="w-4 h-4 text-zinc-400" />
                  </button>
                </div>

                <div className="grid grid-cols-5 gap-2">
                  {PRESET_LISTEN_BGS.map((p) => {
                    const active = !listenBg.customImage && listenBg.presetId === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleSelectBgPreset(p.id)}
                        className="flex flex-col items-center gap-1"
                      >
                        <div
                          className={`w-full h-11 rounded-xl border-2 transition-transform ${
                            active ? 'border-purple-600 scale-105' : 'border-zinc-200'
                          }`}
                          style={{ background: p.css }}
                        />
                        <span className="text-[10px] text-zinc-600 font-medium truncate max-w-full">
                          {p.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => bgFileRef.current?.click()}
                    className="flex-1 h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>从相册上传背景图</span>
                  </button>
                  {listenBg.customImage && (
                    <button
                      type="button"
                      onClick={() => handleSelectBgPreset('lavender_mist')}
                      className="h-10 px-3 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-bold inline-flex items-center gap-1"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>还原</span>
                    </button>
                  )}
                </div>

                <input
                  ref={bgFileRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleUploadBgImage(e)}
                  className="hidden"
                />
              </div>
            </div>
          )}
        </div>
      ) : (
        /* ==================== PLAYLIST VIEW (歌单) ==================== */
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 phone-scroll pb-8">
          <button
            type="button"
            onClick={() => mp3FileRef.current?.click()}
            className="w-full h-12 rounded-2xl bg-white hover:bg-zinc-50 border border-dashed border-zinc-300 text-zinc-800 text-xs font-extrabold flex items-center justify-center gap-2 shadow-xs transition-colors"
          >
            <Upload className="w-4 h-4" />
            <span>选择本地 MP3 文件直接导入并播放</span>
          </button>

          {importNotice && (
            <div className="px-3 py-2 rounded-xl bg-zinc-100 border border-zinc-200 text-xs font-bold text-zinc-800 text-center">
              {importNotice}
            </div>
          )}

          {/* Playlist */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-bold text-zinc-500">
                全部曲目（{tracks.length}）
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleLoop}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10.5px] font-bold border transition-colors ${
                    loopEnabled
                      ? 'bg-zinc-900 text-white border-zinc-900'
                      : 'bg-white text-zinc-500 border-zinc-200'
                  }`}
                >
                  <Repeat className="w-3 h-3" />
                  <span>{loopEnabled ? '循环开' : '循环关'}</span>
                </button>
                <span className="text-[11px] text-zinc-400">可调整排序</span>
              </div>
            </div>
            {tracks.length === 0 ? (
              <div className="rounded-2xl border border-zinc-200 bg-white px-4 py-8 text-center space-y-1">
                <Music className="w-6 h-6 text-zinc-300 mx-auto" />
                <div className="text-xs font-bold text-zinc-700">暂无歌曲</div>
                <div className="text-[11px] text-zinc-400">
                  点击上方导入本地 MP3 文件即可加入歌单并自动播放
                </div>
              </div>
            ) : (
              tracks.map((trk, idx) => {
                const isCurrent = trk.id === activeTrack?.id;
                const isLocalMp3 = Boolean(trk.audioUrl || trk.localBlobId);
                return (
                  <div
                    key={trk.id}
                    className={`rounded-2xl border px-3 py-2.5 flex items-center gap-2 transition-colors shadow-xs ${
                      isCurrent
                        ? 'bg-zinc-100 border-zinc-400'
                        : 'bg-white border-zinc-200 hover:border-zinc-300'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectTrack(trk.id);
                        setMode('together');
                      }}
                      className="flex-1 min-w-0 flex items-center gap-2.5 text-left"
                    >
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold tabular-nums shrink-0 ${
                          isCurrent ? 'bg-zinc-900 text-white' : 'bg-zinc-100 text-zinc-600'
                        }`}
                      >
                        {isCurrent && isPlaying ? '▶' : idx + 1}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-zinc-900 truncate flex items-center gap-1.5">
                          <span className="truncate">{trk.title}</span>
                          {isLocalMp3 && (
                            <span className="px-1.5 py-0.2 rounded bg-zinc-200 text-zinc-700 text-[9px] font-bold shrink-0">
                              MP3
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-zinc-500 truncate">
                          {trk.artist} · {trk.durationLabel}
                        </div>
                      </div>
                    </button>
                    {tracks.length > 1 && (
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          aria-label="上移一首"
                          title="上移"
                          onClick={() => onReorderTrack?.(idx, idx - 1)}
                          className="w-7 h-7 flex items-center justify-center text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 disabled:opacity-25 rounded-lg"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === tracks.length - 1}
                          aria-label="下移一首"
                          title="下移"
                          onClick={() => onReorderTrack?.(idx, idx + 1)}
                          className="w-7 h-7 flex items-center justify-center text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 disabled:opacity-25 rounded-lg"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      aria-label="删除曲目"
                      onClick={() => onDeleteTrack(trk.id)}
                      className="min-w-[28px] min-h-[28px] flex items-center justify-center text-zinc-400 hover:text-rose-500 rounded-lg shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
