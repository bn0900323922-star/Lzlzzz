import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, Send, Trash2, Heart } from 'lucide-react';
import { WishItem } from '../../types';
import { AppHeader } from '../AppHeader';

interface WishAppProps {
  timeText: string;
  characterName: string;
  wishes: WishItem[];
  onBack: () => void;
  onAddWish: (text: string) => void;
  onDeleteWish: (id: string) => void;
}

interface StarPoint {
  nx: number;
  ny: number;
  r: number;
  baseAlpha: number;
  speed: number;
  phase: number;
  tint: string;
}

interface MeteorSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
}

interface RealisticMeteor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  tailLen: number;
  life: number;
  maxLife: number;
  brightness: number;
  thickness: number;
  isWishBurst: boolean;
  tintRgb: string;
}

export const WishApp: React.FC<WishAppProps> = ({
  timeText,
  characterName,
  wishes,
  onBack,
  onAddWish,
  onDeleteWish,
}) => {
  const [wishText, setWishText] = useState('');
  const [justWished, setJustWished] = useState(false);

  const skyBoxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const spawnWishMeteorRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const container = skyBoxRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = Math.max(320, container.clientWidth);
    let height = Math.max(220, container.clientHeight);
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = Math.max(320, container.clientWidth);
      height = Math.max(220, container.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const starTints = ['255,255,255', '235,242,255', '255,246,230', '224,228,236'];
    const stars: StarPoint[] = Array.from({ length: 135 }, () => {
      const bright = Math.random() > 0.88;
      return {
        nx: Math.random(),
        ny: Math.pow(Math.random(), 1.15) * 0.92,
        r: bright ? 1.05 + Math.random() * 0.55 : 0.38 + Math.random() * 0.65,
        baseAlpha: bright ? 0.65 + Math.random() * 0.3 : 0.18 + Math.random() * 0.45,
        speed: 0.7 + Math.random() * 2.1,
        phase: Math.random() * Math.PI * 2,
        tint: starTints[Math.floor(Math.random() * starTints.length)],
      };
    });

    const meteors: RealisticMeteor[] = [];
    const sparks: MeteorSpark[] = [];

    const createMeteor = (isWishBurst = false): RealisticMeteor => {
      // Natural upper-right -> lower-left or upper-left -> lower-right high-altitude trajectory
      const angleRad = isWishBurst
        ? (146 + Math.random() * 14) * (Math.PI / 180)
        : (140 + Math.random() * 22) * (Math.PI / 180);
      const speed = isWishBurst ? 620 + Math.random() * 160 : 480 + Math.random() * 260;
      const startX = isWishBurst
        ? width * (0.68 + Math.random() * 0.24)
        : width * (0.35 + Math.random() * 0.72);
      const startY = isWishBurst
        ? height * (0.04 + Math.random() * 0.12)
        : height * (-0.04 + Math.random() * 0.28);

      const tints = ['255,255,255', '238,246,255', '255,244,222'];
      return {
        x: startX,
        y: startY,
        vx: Math.cos(angleRad) * speed,
        vy: Math.sin(angleRad) * speed,
        tailLen: isWishBurst ? 135 : 75 + Math.random() * 75,
        life: 0,
        maxLife: isWishBurst ? 0.95 : 0.58 + Math.random() * 0.44,
        brightness: isWishBurst ? 1 : 0.68 + Math.random() * 0.32,
        thickness: isWishBurst ? 2.1 : 1.15 + Math.random() * 0.7,
        isWishBurst,
        tintRgb: isWishBurst ? '255,246,214' : tints[Math.floor(Math.random() * tints.length)],
      };
    };

    spawnWishMeteorRef.current = () => {
      meteors.push(createMeteor(true));
      window.setTimeout(() => {
        meteors.push(createMeteor(false));
      }, 1300);
    };

    // Launch 3 staggered meteors every 8 seconds (never crossing at the same time)
    const METEOR_CYCLE_MS = 8000;
    const STAGGER_OFFSETS_MS = [200, 2700, 5200];
    let cycleStartAt = performance.now();
    let cycleStepIdx = 0;
    let lastTime = performance.now();
    let rafId = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      // Pure deep black sky
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, width, height);

      // Subtle atmospheric dark-horizon haze (monochrome charcoal, zero blue)
      const horizonGrad = ctx.createLinearGradient(0, height * 0.55, 0, height);
      horizonGrad.addColorStop(0, 'rgba(0,0,0,0)');
      horizonGrad.addColorStop(1, 'rgba(18,18,22,0.55)');
      ctx.fillStyle = horizonGrad;
      ctx.fillRect(0, height * 0.55, width, height * 0.45);

      // Twinkling night starfield
      const tSec = now / 1000;
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const twinkle = 0.72 + 0.28 * Math.sin(tSec * s.speed + s.phase);
        const alpha = Math.max(0.08, Math.min(1, s.baseAlpha * twinkle));
        const sx = s.nx * width;
        const sy = s.ny * height;
        ctx.fillStyle = `rgba(${s.tint}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fill();

        if (s.r > 1.25 && alpha > 0.72) {
          ctx.fillStyle = `rgba(${s.tint}, ${(alpha * 0.22).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(sx, sy, s.r * 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Every 8s cycle: spawn 3 staggered ambient meteors one by one without simultaneous overlap
      const elapsedInCycle = now - cycleStartAt;
      if (elapsedInCycle >= METEOR_CYCLE_MS) {
        cycleStartAt = now;
        cycleStepIdx = 0;
      } else if (
        cycleStepIdx < STAGGER_OFFSETS_MS.length &&
        elapsedInCycle >= STAGGER_OFFSETS_MS[cycleStepIdx]
      ) {
        if (meteors.every((m) => m.life >= m.maxLife * 0.85)) {
          meteors.push(createMeteor(false));
        } else {
          window.setTimeout(() => {
            meteors.push(createMeteor(false));
          }, 950);
        }
        cycleStepIdx += 1;
      }

      // Update & draw sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const fade = 1 - p.life / p.maxLife;
        ctx.fillStyle = `rgba(255, 248, 232, ${(fade * 0.65).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * fade, 0, Math.PI * 2);
        ctx.fill();
      }

      // Update & draw realistic meteors
      for (let i = meteors.length - 1; i >= 0; i--) {
        const m = meteors[i];
        m.life += dt;
        if (m.life >= m.maxLife) {
          meteors.splice(i, 1);
          continue;
        }

        m.x += m.vx * dt;
        m.y += m.vy * dt;

        // Atmospheric entry -> peak glow -> burnout fade curve
        const p = m.life / m.maxLife;
        const env =
          p < 0.18
            ? p / 0.18
            : p > 0.65
            ? Math.max(0, 1 - (p - 0.65) / 0.35)
            : 1;
        const alpha = env * m.brightness;

        const speed = Math.hypot(m.vx, m.vy) || 1;
        const ux = m.vx / speed;
        const uy = m.vy / speed;
        const activeLen = m.tailLen * (0.45 + 0.55 * env);
        const tailX = m.x - ux * activeLen;
        const tailY = m.y - uy * activeLen;

        // Detached micro-ember sparks during peak burn
        if (env > 0.45 && Math.random() < (m.isWishBurst ? 0.55 : 0.22)) {
          sparks.push({
            x: m.x - ux * (4 + Math.random() * 14),
            y: m.y - uy * (4 + Math.random() * 14),
            vx: m.vx * 0.1 + (Math.random() - 0.5) * 18,
            vy: m.vy * 0.1 + (Math.random() - 0.5) * 18,
            life: 0,
            maxLife: 0.18 + Math.random() * 0.18,
            size: m.isWishBurst ? 1.2 : 0.85,
          });
        }

        // Tapered luminous tail polygon
        const perpX = -uy;
        const perpY = ux;
        const headHalf = m.thickness * (0.65 + 0.35 * env);

        const tailGrad = ctx.createLinearGradient(m.x, m.y, tailX, tailY);
        tailGrad.addColorStop(0, `rgba(255,255,255,${alpha.toFixed(3)})`);
        tailGrad.addColorStop(0.22, `rgba(${m.tintRgb},${(alpha * 0.68).toFixed(3)})`);
        tailGrad.addColorStop(0.65, `rgba(${m.tintRgb},${(alpha * 0.18).toFixed(3)})`);
        tailGrad.addColorStop(1, 'rgba(255,255,255,0)');

        ctx.fillStyle = tailGrad;
        ctx.beginPath();
        ctx.moveTo(m.x + perpX * headHalf, m.y + perpY * headHalf);
        ctx.lineTo(m.x - perpX * headHalf, m.y - perpY * headHalf);
        ctx.lineTo(tailX, tailY);
        ctx.closePath();
        ctx.fill();

        // Crisp glowing meteor coma head
        const haloRadius = m.isWishBurst ? 11 : 6.5;
        const halo = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, haloRadius);
        halo.addColorStop(0, `rgba(255,255,255,${alpha.toFixed(3)})`);
        halo.addColorStop(0.35, `rgba(${m.tintRgb},${(alpha * 0.52).toFixed(3)})`);
        halo.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(m.x, m.y, haloRadius, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      spawnWishMeteorRef.current = null;
    };
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = wishText.trim();
    if (!trimmed) return;
    onAddWish(trimmed);
    setWishText('');
    setJustWished(true);
    spawnWishMeteorRef.current?.();
    window.setTimeout(() => setJustWished(false), 2600);
  };

  return (
    <div className="flex-1 flex flex-col bg-[#F7F8FA] text-zinc-900 overflow-hidden">
      <AppHeader
        timeText={timeText}
        title="许愿夜空"
        onBack={onBack}
        tone="dark"
        bgClass="bg-white border-zinc-200"
      />

      {/* Top: Night Sky Card with Realistic Canvas Shooting Stars */}
      <div className="px-3.5 pt-3 shrink-0">
        <div
          ref={skyBoxRef}
          className="relative h-[200px] rounded-3xl overflow-hidden bg-[#0E1322] border border-zinc-200 shadow-sm"
        >
          <canvas
            ref={canvasRef}
            aria-hidden="true"
            className="absolute inset-0 w-full h-full pointer-events-none"
          />

          {/* Crescent Moon */}
          <div
            aria-hidden="true"
            className="absolute top-5 right-7 w-8 h-8 rounded-full bg-amber-50/95 shadow-[0_0_20px_rgba(255,255,255,0.35)] pointer-events-none"
          >
            <div className="absolute -top-1 -right-1 w-6.5 h-6.5 rounded-full bg-[#0E1322]" />
          </div>

          {/* Horizon Hills */}
          <svg
            viewBox="0 0 400 70"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="absolute bottom-0 inset-x-0 w-full h-12 pointer-events-none"
          >
            <path
              d="M0,45 Q90,15 190,42 T400,32 L400,70 L0,70 Z"
              fill="#151B2E"
            />
            <path
              d="M0,56 Q130,34 250,55 T400,48 L400,70 L0,70 Z"
              fill="#1B2238"
            />
          </svg>
        </div>
      </div>

      {/* Wish Input Card Placed Directly Below Meteor Shower */}
      <div className="px-3.5 pt-2.5 shrink-0">
        <div className="w-full rounded-2xl bg-white border border-zinc-200 shadow-xs p-3.5 space-y-2.5">
          <div className="flex items-center justify-center gap-1.5 text-zinc-900">
            <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
            <span className="text-[13.5px] font-extrabold tracking-wide">
              今天的你想要许什么愿望呢
            </span>
          </div>

          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={wishText}
              onChange={(e) => setWishText(e.target.value)}
              placeholder={`输入愿望，${characterName} 也会悄悄记下来…`}
              className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-zinc-100 border border-zinc-200 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400 focus:bg-white"
            />
            <button
              type="submit"
              disabled={!wishText.trim()}
              className="min-w-[44px] min-h-[40px] px-3.5 rounded-xl bg-zinc-900 text-white hover:bg-zinc-800 disabled:opacity-35 text-xs font-bold flex items-center justify-center gap-1 shrink-0 transition-all"
            >
              <Send className="w-3.5 h-3.5" />
              <span>许愿</span>
            </button>
          </form>

          {justWished && (
            <div className="text-[11px] text-amber-700 font-semibold text-center flex items-center justify-center gap-1">
              <Heart className="w-3 h-3 fill-rose-500 text-rose-500" />
              <span>流星已收下你的心愿，{characterName} 也悄悄记进心里了</span>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Half: Crisp White Wishes List */}
      <div className="flex-1 bg-[#F7F8FA] overflow-y-auto px-3.5 py-3.5 space-y-2.5 phone-scroll pb-6">
        <div className="flex items-center justify-between text-[11px] text-zinc-500 font-semibold px-1">
          <span>星夜心愿记录（{wishes.length}）</span>
          <span>{characterName} 随时都会记得你的愿望</span>
        </div>

        {wishes.length === 0 ? (
          <div className="rounded-2xl bg-white border border-zinc-200 p-6 text-center text-xs text-zinc-400 leading-relaxed shadow-xs">
            抬头看流星划过夜空吧，把今天想实现的心愿写下来。
          </div>
        ) : (
          wishes.map((w) => {
            const dt = new Date(w.createdAt);
            const dateStr = `${dt.getMonth() + 1}月${dt.getDate()}日 ${String(
              dt.getHours()
            ).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
            return (
              <div
                key={w.id}
                className="rounded-2xl bg-white border border-zinc-200 px-3.5 py-3 space-y-1.5 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[13px] font-semibold text-zinc-900 leading-relaxed break-words flex-1">
                    “{w.text}”
                  </p>
                  <button
                    type="button"
                    aria-label="删除愿望"
                    onClick={() => onDeleteWish(w.id)}
                    className="min-w-[32px] min-h-[32px] flex items-center justify-center text-zinc-400 hover:text-rose-500 rounded-lg shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex items-center justify-between text-[10.5px] text-zinc-400">
                  <span className="tabular-nums">{dateStr}</span>
                  <span>{characterName} 已记入记忆库</span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
