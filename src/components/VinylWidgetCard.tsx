import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { CharacterCard, DesktopTheme } from '../types';

interface VinylWidgetCardProps {
  character: CharacterCard;
  theme: DesktopTheme;
  onOpenChat: () => void;
}

const VINYL_TRACKS = [
  { title: '雨夜电台 · 轻吟', freqs: [220, 277.18, 329.63] },
  { title: '学生会室 · 午后', freqs: [196, 246.94, 293.66] },
  { title: '樱花林 · 晚风', freqs: [261.63, 329.63, 392] },
];

/**
 * Horizontal stretched bottom audio player strip with spinning mini vinyl disc.
 */
export const VinylWidgetCard: React.FC<VinylWidgetCardProps> = ({
  character,
  theme,
  onOpenChat,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [trackIndex, setTrackIndex] = useState(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const intervalRef = useRef<number | null>(null);

  const stopAmbientAudio = () => {
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  const playSoftChord = (freqs: number[]) => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const now = ctx.currentTime;
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + idx * 0.14);
        gain.gain.setValueAtTime(0.0001, now + idx * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.018, now + idx * 0.14 + 0.18);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 2.2);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.14);
        osc.stop(now + idx * 0.14 + 2.3);
      });
    } catch {
      // ignore headless Web Audio blocks
    }
  };

  useEffect(() => {
    stopAmbientAudio();
    if (isPlaying) {
      playSoftChord(VINYL_TRACKS[trackIndex].freqs);
      intervalRef.current = window.setInterval(() => {
        playSoftChord(VINYL_TRACKS[trackIndex].freqs);
      }, 2800);
    }
    return () => stopAmbientAudio();
  }, [isPlaying, trackIndex]);

  useEffect(() => {
    return () => {
      stopAmbientAudio();
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  const currentTrack = VINYL_TRACKS[trackIndex];
  void theme;

  return (
    <div className="w-full rounded-[22px] px-3 py-2 flex items-center justify-between gap-2.5 backdrop-blur-xl transition-colors bg-black/80 border border-white/15 shadow-[0_10px_24px_rgba(0,0,0,0.45)]">
      {/* Left: Spinning Mini Disc + Track Info */}
      <button
        type="button"
        onClick={onOpenChat}
        aria-label={`进入与 ${character.name} 的对话`}
        className="flex items-center gap-2.5 min-w-0 flex-1 text-left group"
      >
        <div
          className={`w-10 h-10 rounded-full shrink-0 border border-white/25 flex items-center justify-center relative ${
            isPlaying ? 'animate-[spin_8s_linear_infinite]' : ''
          }`}
          style={{
            background:
              'repeating-radial-gradient(circle at center, rgba(18,18,22,0.85) 0px, rgba(18,18,22,0.85) 1.5px, rgba(255,255,255,0.14) 2.3px, rgba(18,18,22,0.7) 3px)',
          }}
        >
          <div className="w-5 h-5 rounded-full overflow-hidden border border-[#9e1d23]/70 bg-stone-900">
            <img
              src={character.avatar}
              alt={character.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-top"
            />
          </div>
          <span className="absolute w-1.5 h-1.5 rounded-full bg-white/85 ring-1 ring-black/25" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="text-[12.5px] font-extrabold leading-tight truncate text-white">
            {currentTrack.title}
          </div>
          <div className="text-[10.5px] leading-tight truncate mt-0.5 text-zinc-400">
            {character.name} · {isPlaying ? '正在播放' : '轻触进入对话'}
          </div>
        </div>
      </button>

      {/* Right: Stretched Compact Playback Controls */}
      <div className="flex items-center gap-0.5 shrink-0 text-white">
        <button
          type="button"
          aria-label="上一首"
          onClick={() =>
            setTrackIndex((prev) => (prev - 1 + VINYL_TRACKS.length) % VINYL_TRACKS.length)
          }
          className="w-8 h-8 rounded-full flex items-center justify-center active:scale-90 transition hover:bg-white/15"
        >
          <SkipBack className="w-3.5 h-3.5 fill-current" />
        </button>
        <button
          type="button"
          aria-label={isPlaying ? '暂停唱片' : '播放唱片'}
          onClick={() => setIsPlaying((prev) => !prev)}
          className="w-9 h-9 rounded-full flex items-center justify-center active:scale-90 transition bg-white/15 hover:bg-white/25 text-white"
        >
          {isPlaying ? (
            <Pause className="w-4 h-4 fill-current" />
          ) : (
            <Play className="w-4 h-4 fill-current translate-x-[0.5px]" />
          )}
        </button>
        <button
          type="button"
          aria-label="下一首"
          onClick={() => setTrackIndex((prev) => (prev + 1) % VINYL_TRACKS.length)}
          className="w-8 h-8 rounded-full flex items-center justify-center active:scale-90 transition hover:bg-white/15"
        >
          <SkipForward className="w-3.5 h-3.5 fill-current" />
        </button>
      </div>
    </div>
  );
};
