import {
  CompanionDecor,
  CompanionOutfit,
  EngineConfig,
  UserLocationSnapshot,
  WeatherSnapshot,
} from '../types';
import { readJsonSafe, toCustomApiPayload } from './apiClient';
import { resolveLoadCheckinPhoto } from '../data/loadCheckinPhotos';

export interface RealtimeCheckinResult {
  imageUrl: string;
  captionZh: string;
  captionJa?: string;
  locationTag: string;
  photoKey: string;
}

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    img.src = src;
  });
}

const CHECKIN_BACKDROP_OPTIONS = [
  { key: 'park_bench', src: '/src/assets/images/checkin_vn_park_bench_1796817836759.jpg' },
  { key: 'arcade_alley', src: '/src/assets/images/checkin_vn_arcade_alley_1796817837588.jpg' },
  { key: 'painterly_living_room', src: '/src/assets/images/painterly_living_room_1796838321842.jpg' },
  { key: 'painterly_bedroom', src: '/src/assets/images/painterly_bedroom_1796838319831.jpg' },
  { key: 'painterly_cafe_window', src: '/src/assets/images/painterly_cafe_window_1796838320821.jpg' },
  { key: 'painterly_cafe_window_v2', src: '/src/assets/images/painterly_cafe_window_v2_1796841158109.jpg' },
  { key: 'painterly_park_road', src: '/src/assets/images/painterly_park_road_1796838321629.jpg' },
  { key: 'painterly_park_road_v2', src: '/src/assets/images/painterly_park_road_v2_1796841156122.jpg' },
  { key: 'painterly_night_study', src: '/src/assets/images/painterly_night_study_1796838321131.jpg' },
  { key: 'painterly_sunset_street', src: '/src/assets/images/painterly_sunset_street_1796838319920.jpg' },
  { key: 'bedroom_interior_bg', src: '/src/assets/images/bedroom_interior_bg_1796875815184.jpg' },
  { key: 'cafe_window_bg', src: '/src/assets/images/cafe_window_bg_1796875814943.jpg' },
];

function pickCheckinVnBackdrop(
  sceneQuery: string,
  weather?: WeatherSnapshot,
  sentKeys: string[] = []
): { key: string; src: string } {
  const q = sceneQuery.toLowerCase();
  const usedStr = sentKeys.join(' ');
  const freshPool = CHECKIN_BACKDROP_OPTIONS.filter((o) => !usedStr.includes(o.key));
  const pool = freshPool.length > 0 ? freshPool : CHECKIN_BACKDROP_OPTIONS;

  const preferTags: Array<{ match: boolean; keys: string[] }> = [
    { match: /客厅|沙发|家|休息|午后/.test(q), keys: ['painterly_living_room'] },
    { match: /卧室|睡|早|被窝|醒/.test(q), keys: ['painterly_bedroom', 'bedroom_interior_bg'] },
    { match: /书桌|学习|夜|灯|工作|文件/.test(q), keys: ['painterly_night_study'] },
    { match: /咖啡|窗|下午/.test(q), keys: ['painterly_cafe_window_v2', 'painterly_cafe_window', 'cafe_window_bg'] },
    { match: /傍晚|黄昏|回|下班|放学/.test(q), keys: ['painterly_sunset_street'] },
    { match: /街|商店|便利店|买|站/.test(q) || Boolean(weather?.isRainy), keys: ['arcade_alley'] },
    { match: /公园|树|散步|外|走/.test(q), keys: ['painterly_park_road_v2', 'painterly_park_road', 'park_bench'] },
  ];

  for (const rule of preferTags) {
    if (!rule.match) continue;
    const hit = pool.find((o) => rule.keys.includes(o.key));
    if (hit) return hit;
  }

  return pool[Math.floor(Math.random() * pool.length)];
}

function pickOutfitSprite(_outfit: CompanionOutfit): string {
  return '/assets/sprites/load_diff/load_7906.webp';
}

/**
 * Composes a real-time check-in snapshot using dedicated painterly VN backdrops
 * matching the soft visual-novel style of the reference backgrounds.
 */
async function composeEmptyBoxPhotoCanvas(opts: {
  backdropSrc: string;
  spriteSrc: string;
  cameraAngle?: string;
  moodBadge?: string;
  locationTag?: string;
  weather?: WeatherSnapshot;
}): Promise<string> {
  const W = 540;
  const H = 720;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const [bgImg, spriteImg] = await Promise.all([
    loadImg(opts.backdropSrc),
    loadImg(opts.spriteSrc),
  ]);

  const jitterX = (Math.random() - 0.5) * 44;
  const zoom = 1.05 + Math.random() * 0.1;
  const bgAspect = bgImg.width / Math.max(1, bgImg.height);
  const canvasAspect = W / H;
  let drawW = W * zoom;
  let drawH = H * zoom;
  if (bgAspect > canvasAspect) {
    drawH = H * zoom;
    drawW = drawH * bgAspect;
  } else {
    drawW = W * zoom;
    drawH = drawW / bgAspect;
  }
  const drawX = Math.min(0, Math.max(W - drawW, (W - drawW) / 2 + jitterX));
  const drawY = (H - drawH) / 2;
  ctx.drawImage(bgImg, drawX, drawY, drawW, drawH);

  // Subtle ambient time-of-day atmospheric tint without dulling bright painterly tones
  const hour = new Date().getHours();
  if (hour >= 21 || hour < 5) {
    ctx.fillStyle = 'rgba(22, 30, 56, 0.22)';
    ctx.fillRect(0, 0, W, H);
  } else if (hour >= 17 && hour < 20) {
    ctx.fillStyle = 'rgba(245, 168, 108, 0.12)';
    ctx.fillRect(0, 0, W, H);
  }

  // Framing variations while keeping Load crisp & naturally integrated
  const angle = opts.cameraAngle || 'half_body';
  let spriteScale = 1.02;
  let offsetX = 0;
  let offsetY = 62;
  if (angle === 'close_selfie' || angle === 'closeup') {
    spriteScale = 1.26;
    offsetX = 18;
    offsetY = 38;
  } else if (angle === 'window_side' || angle === 'side_glance') {
    spriteScale = 1.08;
    offsetX = -34;
    offsetY = 52;
  } else if (angle === 'street_walk' || angle === 'window_tilt') {
    spriteScale = 0.96;
    offsetX = 16;
    offsetY = 74;
  }

  const spAspect = spriteImg.width / Math.max(1, spriteImg.height);
  const spH = H * spriteScale;
  const spW = spH * spAspect;
  const spX = (W - spW) / 2 + offsetX;
  const spY = offsetY;

  ctx.save();
  ctx.shadowColor = 'rgba(15, 18, 32, 0.2)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 6;
  ctx.drawImage(spriteImg, spX, spY, spW, spH);
  ctx.restore();

  // Rain streaks overlay if current weather is rainy
  if (opts.weather?.isRainy) {
    ctx.save();
    ctx.strokeStyle = 'rgba(225, 240, 255, 0.36)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 28; i++) {
      const rx = ((i * 73 + Date.now()) % W);
      const ry = ((i * 119 + 41) % H);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 8, ry + 26);
      ctx.stroke();
    }
    ctx.restore();
  }

  return canvas.toDataURL('image/jpeg', 0.9);
}

/**
 * Generates a real-time check-in photo using reference painterly VN backdrops.
 */
export async function generateRealtimeCheckinPhoto(opts: {
  sceneQuery: string;
  outfit: CompanionOutfit;
  decor?: CompanionDecor;
  weather?: WeatherSnapshot;
  gpsLocation?: UserLocationSnapshot;
  engine: EngineConfig;
  sentKeys?: string[];
  excludeMomentKeys?: string[];
}): Promise<RealtimeCheckinResult> {
  const {
    sceneQuery,
    outfit,
    decor,
    weather,
    gpsLocation,
    engine,
    sentKeys = [],
    excludeMomentKeys = [],
  } = opts;
  const combinedExcluded = [...sentKeys, ...excludeMomentKeys];
  const fallbackMeta = resolveLoadCheckinPhoto(sceneQuery, sentKeys);
  const backdrop = pickCheckinVnBackdrop(sceneQuery, weather, combinedExcluded);
  const spriteSrc = pickOutfitSprite(outfit);
  const uniquePhotoKey = `checkin_bg_${backdrop.key}_${outfit}_${Date.now()}`;

  try {
    const res = await fetch('/api/checkin-photo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        scenePrompt: sceneQuery,
        outfit,
        decor,
        weatherText: weather ? `${weather.conditionText} ${weather.tempC}°C` : undefined,
        gpsLocation,
        excludedScenes: combinedExcluded.slice(-12),
        customConfig: toCustomApiPayload(engine),
      }),
    });

    const parsed = await readJsonSafe<Record<string, unknown>>(res);
    if (parsed.ok) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const data = parsed.data as any;
      if (data.imageUrl) {
        return {
          imageUrl: String(data.imageUrl),
          captionZh: String(data.captionZh || fallbackMeta.defaultCaption),
          captionJa: data.captionJa ? String(data.captionJa) : undefined,
          locationTag: String(data.locationTag || fallbackMeta.locationTag),
          photoKey: uniquePhotoKey,
        };
      }

      const spec = data.sceneSpec || {};
      const resolvedAngle = spec.cameraAngle || 'close_selfie';
      const composedUrl = await composeEmptyBoxPhotoCanvas({
        backdropSrc: String(data.backdropUrl || backdrop.src),
        spriteSrc: spec.spriteSrc || spriteSrc,
        cameraAngle: resolvedAngle,
        moodBadge: spec.moodBadge || '实时报备',
        locationTag: spec.locationTag,
        weather,
      });

      return {
        imageUrl: composedUrl,
        captionZh: String(spec.captionZh || fallbackMeta.defaultCaption),
        captionJa: spec.captionJa ? String(spec.captionJa) : undefined,
        locationTag: String(spec.locationTag || gpsLocation?.district || fallbackMeta.locationTag),
        photoKey: `checkin_bg_${backdrop.key}_${resolvedAngle}_${Date.now()}`,
      };
    }
  } catch {
    // compose locally below
  }

  try {
    const composedUrl = await composeEmptyBoxPhotoCanvas({
      backdropSrc: backdrop.src,
      spriteSrc,
      cameraAngle: sceneQuery.includes('自拍') ? 'close_selfie' : 'window_side',
      moodBadge: fallbackMeta.label,
      locationTag: fallbackMeta.locationTag,
      weather,
    });
    return {
      imageUrl: composedUrl,
      captionZh: fallbackMeta.defaultCaption,
      locationTag: fallbackMeta.locationTag,
      photoKey: uniquePhotoKey,
    };
  } catch {
    return {
      imageUrl: fallbackMeta.imageUrl,
      captionZh: fallbackMeta.defaultCaption,
      locationTag: fallbackMeta.locationTag,
      photoKey: fallbackMeta.key,
    };
  }
}
