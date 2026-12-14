import {
  CharacterCard,
  ChatMessage,
  CompanionOutfit,
  EngineConfig,
  MemoryItem,
  MomentsPost,
  UserLocationSnapshot,
  UserPersona,
  WeatherSnapshot,
  WishItem,
} from '../types';
import { readJsonSafe, toCustomApiPayload } from './apiClient';

interface PhotoPlanPayload {
  visualMode: 'load_scene' | 'still_life';
  sceneTitle: string;
  scenePromptEn: string;
  sceneDetailsZh: string;
  backdropKey: string;
  cameraAngle: string;
  timeMood: 'morning' | 'day' | 'dusk' | 'night' | 'rain';
  props: string[];
  stickyNoteText?: string;
}

const ALL_MOMENT_SCENES = [
  'cafe_window',
  'seaside_pier',
  'night_street',
  'rainy_window',
  'morning_desk',
  'park_bench',
  'convenience_store',
  'bookstore_corner',
  'rooftop_dusk',
  'living_room_sofa',
  'bedroom_morning',
  'balcony_laundry',
  'kitchen_counter',
  'subway_platform',
  'sunset_crosswalk',
  'study_notes',
] as const;

type MomentSceneKey = (typeof ALL_MOMENT_SCENES)[number];

interface ScenePalette {
  skyTop: string;
  skyMid: string;
  skyBot: string;
  accent: string;
  glow: string;
  dark: string;
}

function resolvePalette(timeMood: PhotoPlanPayload['timeMood'], seed: number): ScenePalette {
  const shift = seed % 3;
  if (timeMood === 'night') {
    return {
      skyTop: shift === 0 ? '#0b1224' : shift === 1 ? '#11162a' : '#080e1c',
      skyMid: '#1a233a',
      skyBot: '#29324d',
      accent: shift === 0 ? '#ffd89c' : '#b8d7ff',
      glow: 'rgba(255, 224, 160, 0.32)',
      dark: '#0a0e18',
    };
  }
  if (timeMood === 'dusk') {
    return {
      skyTop: shift === 0 ? '#384673' : '#4a3d6e',
      skyMid: shift === 0 ? '#b9697b' : '#c97864',
      skyBot: '#f3b78b',
      accent: '#ffe3b3',
      glow: 'rgba(255, 198, 138, 0.4)',
      dark: '#1c1828',
    };
  }
  if (timeMood === 'rain') {
    return {
      skyTop: '#3e4d5e',
      skyMid: '#64768a',
      skyBot: '#94a6b8',
      accent: '#d6ecff',
      glow: 'rgba(186, 224, 255, 0.28)',
      dark: '#1f2732',
    };
  }
  if (timeMood === 'morning') {
    return {
      skyTop: '#7bb5e8',
      skyMid: '#bddcf2',
      skyBot: '#f8ead4',
      accent: '#fff6de',
      glow: 'rgba(255, 246, 210, 0.45)',
      dark: '#312c2a',
    };
  }
  return {
    skyTop: shift === 0 ? '#5c9cd9' : '#6ea8dc',
    skyMid: '#9ac8eb',
    skyBot: '#dfeffa',
    accent: '#ffffff',
    glow: 'rgba(255, 255, 255, 0.35)',
    dark: '#262b34',
  };
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const SCENE_FILM_POOL: Record<MomentSceneKey, string[]> = {
  cafe_window: [
    '/src/assets/images/painterly_cafe_window_1796838320821.jpg',
    '/src/assets/images/painterly_cafe_window_v2_1796841158109.jpg',
    '/src/assets/images/watercolor_cafe_window_1796826431328.jpg',
    '/src/assets/images/moment_vn_cafe_window_1796817838263.jpg',
  ],
  seaside_pier: [
    '/src/assets/images/moment_vn_seaside_pier_1796817837665.jpg',
    '/src/assets/images/icon_photo_night_sky_1796446275993.jpg',
    '/src/assets/images/secret_vn_sunset_1796820181924.jpg',
  ],
  night_street: [
    '/src/assets/images/secret_bg_overpass_vn_1796817835702.jpg',
    '/src/assets/images/secret_bg_slope_vn_1796817835892.jpg',
    '/src/assets/images/painterly_sunset_street_1796838319920.jpg',
    '/src/assets/images/watercolor_sunset_street_1796826403225.jpg',
  ],
  rainy_window: [
    '/src/assets/images/secret_bg_rainy_corridor_1796766038087.jpg',
    '/src/assets/images/secret_vn_corridor_1796820180603.jpg',
    '/src/assets/images/secret_bg_window_dusk_1796766036839.jpg',
  ],
  morning_desk: [
    '/src/assets/images/painterly_night_study_1796838321131.jpg',
    '/src/assets/images/watercolor_night_study_1796826431994.jpg',
    '/src/assets/images/ghibli_room_window_tea_1796549275481.jpg',
  ],
  park_bench: [
    '/src/assets/images/painterly_park_road_1796838321629.jpg',
    '/src/assets/images/painterly_park_road_v2_1796841156122.jpg',
    '/src/assets/images/watercolor_park_road_1796826401582.jpg',
    '/src/assets/images/icon_photo_cat_1796446274720.jpg',
  ],
  convenience_store: [
    '/src/assets/images/checkin_vn_arcade_alley_1796817837588.jpg',
    '/src/assets/images/painterly_sunset_street_1796838319920.jpg',
    '/src/assets/images/watercolor_sunset_street_1796826403225.jpg',
  ],
  bookstore_corner: [
    '/src/assets/images/icon_still_clover_book_1796446949643.jpg',
    '/src/assets/images/icon_ins_cream_diary_1796634932314.jpg',
    '/src/assets/images/icon_still_glass_bottle_1796446950069.jpg',
    '/src/assets/images/secret_bg_midnight_study_1796816888772.jpg',
  ],
  rooftop_dusk: [
    '/src/assets/images/secret_bg_rooftop_twilight_1796766037309.jpg',
    '/src/assets/images/secret_bg_moonlit_balcony_1796816891342.jpg',
    '/src/assets/images/secret_bg_window_dusk_1796766036839.jpg',
    '/src/assets/images/secret_vn_rooftop_1796820181818.jpg',
  ],
  living_room_sofa: [
    '/src/assets/images/painterly_living_room_1796838321842.jpg',
    '/src/assets/images/watercolor_living_room_1796826400980.jpg',
  ],
  bedroom_morning: [
    '/src/assets/images/painterly_bedroom_1796838319831.jpg',
    '/src/assets/images/watercolor_bedroom_daylight_1796826401521.jpg',
    '/src/assets/images/bedroom_interior_bg_1796875815184.jpg',
  ],
  balcony_laundry: [
    '/src/assets/images/icon_ins_white_window_1796634932582.jpg',
    '/src/assets/images/secret_vn_rooftop_1796820181818.jpg',
  ],
  kitchen_counter: [
    '/src/assets/images/icon_still_porcelain_cup_1796446951279.jpg',
    '/src/assets/images/cafe_window_bg_1796875814943.jpg',
  ],
  subway_platform: [
    '/src/assets/images/secret_vn_corridor_1796820180603.jpg',
    '/src/assets/images/secret_bg_overpass_vn_1796817835702.jpg',
  ],
  sunset_crosswalk: [
    '/src/assets/images/secret_vn_sunset_1796820181924.jpg',
    '/src/assets/images/painterly_sunset_street_1796838319920.jpg',
  ],
  study_notes: [
    '/src/assets/images/ghibli_room_twilight_study_1796549276678.jpg',
    '/src/assets/images/icon_still_film_camera_1796446950888.jpg',
  ],
};

function loadSceneImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    img.src = src;
  });
}

function getAssetBaseKey(url: string): string {
  const parts = url.split('/');
  return (parts[parts.length - 1] || url).replace(/\.[^.]+$/, '');
}

export async function renderRealtimeMomentPhotoCanvas(opts: {
  photoPlan: PhotoPlanPayload;
  outfit: CompanionOutfit;
  weather?: WeatherSnapshot;
  userName: string;
  usedMomentKeys?: string[];
}): Promise<{ dataUrl: string; assetKey: string }> {
  const { photoPlan, weather, usedMomentKeys = [] } = opts;
  const W = 800;
  const H = 600;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const seed = Math.floor(Math.random() * 999983) + 17;
  const rand = seededRand(seed);
  const sceneKey: MomentSceneKey = ALL_MOMENT_SCENES.includes(
    photoPlan.backdropKey as MomentSceneKey
  )
    ? (photoPlan.backdropKey as MomentSceneKey)
    : 'night_street';
  const mood: PhotoPlanPayload['timeMood'] =
    weather?.isRainy && Math.random() < 0.5 ? 'rain' : photoPlan.timeMood || 'day';
  const pal = resolvePalette(mood, seed);

  // Pick a non-repeating painterly scene asset strictly avoiding previously used base images
  const usedJoined = usedMomentKeys.join(' ');
  const scenePool = SCENE_FILM_POOL[sceneKey] || SCENE_FILM_POOL.night_street;
  const unusedInScene = scenePool.filter((u) => !usedJoined.includes(getAssetBaseKey(u)));
  const allAssets = Object.values(SCENE_FILM_POOL).flat();
  const unusedGlobal = allAssets.filter((u) => !usedJoined.includes(getAssetBaseKey(u)));
  const finalPool =
    unusedInScene.length > 0
      ? unusedInScene
      : unusedGlobal.length > 0
      ? unusedGlobal
      : scenePool;
  const chosenUrl = finalPool[Math.floor(rand() * finalPool.length)];
  const chosenAssetKey = getAssetBaseKey(chosenUrl);

  let loadedImg: HTMLImageElement | null = null;
  try {
    loadedImg = await loadSceneImage(chosenUrl);
  } catch {
    loadedImg = null;
  }

  if (loadedImg && loadedImg.naturalWidth > 0 && loadedImg.naturalHeight > 0) {
    // Relaxed painterly casual framing with varied crops so shots never look repetitive
    const zoom = 1.06 + rand() * 0.16;
    const scale = Math.max(W / loadedImg.naturalWidth, H / loadedImg.naturalHeight) * zoom;
    const drawW = loadedImg.naturalWidth * scale;
    const drawH = loadedImg.naturalHeight * scale;
    const maxOffsetX = Math.max(0, drawW - W);
    const maxOffsetY = Math.max(0, drawH - H);
    const dx = -maxOffsetX * (0.15 + rand() * 0.7);
    const dy = -maxOffsetY * (0.15 + rand() * 0.7);

    ctx.save();
    ctx.filter =
      mood === 'night'
        ? 'saturate(0.88) brightness(0.88) blur(0.4px)'
        : mood === 'dusk'
        ? 'sepia(0.1) saturate(1.04) brightness(0.97) blur(0.4px)'
        : mood === 'rain'
        ? 'saturate(0.84) brightness(0.94) blur(0.4px)'
        : 'saturate(0.95) brightness(0.99) blur(0.3px)';
    ctx.drawImage(loadedImg, dx, dy, drawW, drawH);
    ctx.restore();
  } else {
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, pal.skyTop);
    bg.addColorStop(0.55, pal.skyMid);
    bg.addColorStop(1, pal.dark);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    for (let i = 0; i < 24; i++) {
      const bx = rand() * W;
      const by = rand() * H;
      const br = 28 + rand() * 84;
      const bokeh = ctx.createRadialGradient(bx, by, 2, bx, by, br);
      bokeh.addColorStop(0, pal.glow);
      bokeh.addColorStop(0.6, 'rgba(255,255,255,0.08)');
      bokeh.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = bokeh;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Soft painterly light wash matching IMG_7815 / IMG_7810 aesthetic
  const leakX = rand() < 0.5 ? W * 0.14 : W * 0.86;
  const leakY = H * (0.18 + rand() * 0.35);
  const leak = ctx.createRadialGradient(leakX, leakY, 10, leakX, leakY, W * 0.65);
  leak.addColorStop(
    0,
    mood === 'night' || mood === 'rain' ? 'rgba(130, 175, 225, 0.14)' : 'rgba(255, 224, 176, 0.16)'
  );
  leak.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = leak;
  ctx.fillRect(0, 0, W, H);

  const vignette = ctx.createRadialGradient(W * 0.5, H * 0.5, W * 0.28, W * 0.5, H * 0.5, W * 0.74);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(16,18,22,0.28)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);

  return { dataUrl: canvas.toDataURL('image/jpeg', 0.88), assetKey: chosenAssetKey };
}

function normalizeBigrams(s: string): Set<string> {
  const clean = s.replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, '');
  const out = new Set<string>();
  for (let i = 0; i < clean.length - 1; i++) {
    out.add(clean.slice(i, i + 2));
  }
  return out;
}

function isCaptionTooSimilar(candidate: string, historyCaptions: string[]): boolean {
  const cClean = candidate.replace(/\s+/g, '');
  if (!cClean) return true;
  if (cClean.includes('刚切好苹果') || cClean.includes('窗外有点凉')) return true;
  const cGrams = normalizeBigrams(cClean);
  for (const old of historyCaptions) {
    const oClean = old.replace(/\s+/g, '');
    if (!oClean) continue;
    if (cClean === oClean) return true;
    const oGrams = normalizeBigrams(oClean);
    if (cGrams.size < 3 || oGrams.size < 3) continue;
    let shared = 0;
    cGrams.forEach((g) => {
      if (oGrams.has(g)) shared += 1;
    });
    const ratio = shared / Math.min(cGrams.size, oGrams.size);
    if (ratio >= 0.55) return true;
  }
  return false;
}

export async function generateRealtimeMomentPost(opts: {
  character: CharacterCard;
  userPersona: UserPersona;
  weather?: WeatherSnapshot;
  gpsLocation?: UserLocationSnapshot;
  outfit: CompanionOutfit;
  recentMessages: ChatMessage[];
  memories: MemoryItem[];
  wishes: WishItem[];
  recentMoments: MomentsPost[];
  engine: EngineConfig;
  mode?: 'auto' | 'text' | 'photo';
  topicFocus?: 'auto' | 'daily' | 'about_user';
  excludeCheckinKeys?: string[];
  usedMomentKeys?: string[];
}): Promise<MomentsPost & { photoKey?: string }> {
  const {
    character,
    userPersona,
    weather,
    outfit,
    recentMessages,
    memories,
    wishes,
    recentMoments,
    engine,
    mode = 'auto',
    topicFocus = 'auto',
    excludeCheckinKeys = [],
    usedMomentKeys = [],
  } = opts;

  const customConfig = toCustomApiPayload(engine);
  const recentChatSummary = recentMessages
    .filter((m) => m.characterId === character.id && m.sender !== 'system_event')
    .slice(-8)
    .map((m) => `${m.sender === 'user' ? userPersona.name : character.name}: ${m.text.slice(0, 80)}`)
    .join('\n');

  const avoidCaptions = recentMoments
    .slice(0, 15)
    .map((p) => p.text.trim())
    .filter(Boolean);

  const recentMomentsSummaries = recentMoments
    .slice(0, 8)
    .map((p) => `- ${p.text.slice(0, 56)}`)
    .join('\n');

  const avoidPhotoThemes = Array.from(
    new Set([...excludeCheckinKeys, ...usedMomentKeys])
  ).slice(-20);

  const avoidImageDescriptions = recentMoments
    .slice(0, 12)
    .map((p) => (p.imageDescription || '').trim())
    .filter(Boolean);

  const planRes = await fetch('/api/moments/plan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      characterName: character.name,
      characterPersona: character.persona,
      userName: userPersona.name,
      userDesc: userPersona.description,
      weatherText: weather ? `${weather.conditionText} ${weather.tempC}°C` : undefined,
      outfit,
      recentChatSummary,
      recentMemories: memories
        .filter((m) => m.enabled && m.characterId === character.id)
        .slice(0, 5)
        .map((m) => `${m.title}: ${m.content.slice(0, 60)}`)
        .join('\n'),
      recentWishes: wishes
        .slice(0, 3)
        .map((w) => w.text)
        .join('；'),
      recentMomentsSummaries,
      avoidCaptions,
      avoidPhotoThemes,
      avoidImageDescriptions,
      mode,
      topicFocus,
      customConfig,
    }),
  });

  const parsedPlan = await readJsonSafe<Record<string, unknown> & { error?: string }>(planRes);
  if (!parsedPlan.ok) {
    throw new Error(parsedPlan.data?.error || parsedPlan.parseError || '生成朋友圈内容失败');
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const planData = parsedPlan.data as any;

  const topicKind: 'daily' | 'about_user' =
    planData.topicKind === 'about_user' ? 'about_user' : 'daily';

  if (!planData.hasPhoto) {
    let textOnly = String(planData.text || '').trim();
    if (!textOnly || isCaptionTooSimilar(textOnly, avoidCaptions)) {
      textOnly =
        topicKind === 'about_user'
          ? `路过车站那排自动贩卖机的时候多看了两眼，下次见你给你捎两罐热饮。`
          : `刚刚把书架最上面一层清理出来，外面的光线比中午暗了一点。`;
    }
    return {
      id: `mom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      characterId: character.id,
      authorType: 'character',
      authorName: character.remark || character.nickname || character.name,
      authorAvatar: character.avatar,
      text: textOnly,
      topicKind,
      likedByUser: false,
      likedByChar: false,
      comments: [],
      createdAt: Date.now(),
    };
  }

  let imageUrl = planData.customImageUrl ? String(planData.customImageUrl) : '';
  const photoPlan: PhotoPlanPayload = planData.photoPlan;

  // Ensure scene never repeats the most recent photo scenes
  const recentSceneKeys = usedMomentKeys.slice(-ALL_MOMENT_SCENES.length + 1);
  if (photoPlan) {
    const isValid = ALL_MOMENT_SCENES.includes(photoPlan.backdropKey as MomentSceneKey);
    const recentlyUsed = recentSceneKeys.some((k) => k.includes(photoPlan.backdropKey));
    if (!isValid || recentlyUsed) {
      const fresh = ALL_MOMENT_SCENES.filter((s) => !recentSceneKeys.some((k) => k.includes(s)));
      const pool = fresh.length > 0 ? fresh : [...ALL_MOMENT_SCENES];
      photoPlan.backdropKey = pool[Math.floor(Math.random() * pool.length)];
    }
    photoPlan.visualMode = 'still_life';
    photoPlan.stickyNoteText = undefined;
  }

  let canvasAssetKey = '';
  if (!imageUrl && photoPlan) {
    const rendered = await renderRealtimeMomentPhotoCanvas({
      photoPlan,
      outfit,
      weather,
      userName: userPersona.name,
      usedMomentKeys: [...excludeCheckinKeys, ...usedMomentKeys],
    });
    imageUrl = rendered.dataUrl;
    canvasAssetKey = rendered.assetKey;
  }

  const resolvedPhotoKey = photoPlan
    ? `moment_vn_${photoPlan.backdropKey}_${photoPlan.timeMood}${canvasAssetKey ? `_${canvasAssetKey}` : ''}_${Date.now()}`
    : `moment_rt_${Date.now()}`;

  let finalText = String(planData.textDraft || '').trim();
  const base64Idx = imageUrl.indexOf(',');
  const imageBase64 = imageUrl.startsWith('data:image/') && base64Idx > 0 ? imageUrl.slice(base64Idx + 1) : '';
  const imageMimeType = imageUrl.startsWith('data:image/png') ? 'image/png' : 'image/jpeg';

  // If custom AI image was generated directly from textDraft and textDraft is fresh, keep/polish it; otherwise align caption to rendered image
  if (!planData.customImageUrl || !finalText || isCaptionTooSimilar(finalText, avoidCaptions)) {
    try {
      const capRes = await fetch('/api/moments/caption', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          characterName: character.name,
          characterPersona: character.persona,
          userName: userPersona.name,
          topicKind,
          weatherText: weather ? `${weather.conditionText} ${weather.tempC}°C` : undefined,
          sceneDetailsZh: photoPlan?.sceneDetailsZh || photoPlan?.sceneTitle || '',
          textDraft: finalText || undefined,
          avoidCaptions,
          imageBase64: imageBase64 || undefined,
          imageMimeType,
          customConfig,
        }),
      });
      const parsedCap = await readJsonSafe<{ text?: string }>(capRes);
      if (parsedCap.ok && parsedCap.data?.text) {
        finalText = String(parsedCap.data.text).trim();
      }
    } catch {
      // Keep textDraft if caption refinement fails
    }
  }

  if (!finalText || isCaptionTooSimilar(finalText, avoidCaptions)) {
    const fallbackNote = photoPlan?.sceneDetailsZh || photoPlan?.sceneTitle || '此刻的光影';
    finalText =
      topicKind === 'about_user'
        ? `看「${fallbackNote}」的时候走了下神，顺手拍下来发给你看看。`
        : `刚好停在「${fallbackNote}」这一幕，光线挺舒服的，留一张。`;
  }

  return {
    id: `mom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    characterId: character.id,
    authorType: 'character',
    authorName: character.remark || character.nickname || character.name,
    authorAvatar: character.avatar,
    text: finalText,
    imageUrl: imageUrl || undefined,
    imageDescription: photoPlan?.sceneDetailsZh || photoPlan?.sceneTitle,
    topicKind,
    likedByUser: false,
    likedByChar: false,
    comments: [],
    createdAt: Date.now(),
    photoKey: resolvedPhotoKey,
  };
}

export async function generateMomentCommentReply(opts: {
  character: CharacterCard;
  userPersona: UserPersona;
  post: MomentsPost;
  engine: EngineConfig;
}): Promise<string> {
  const res = await fetch('/api/moments/comment-reply', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      characterName: opts.character.name,
      characterPersona: opts.character.persona,
      userName: opts.userPersona.name,
      postAuthorType: opts.post.authorType,
      postText: opts.post.text,
      postImageDescription: opts.post.imageDescription,
      comments: opts.post.comments.map((c) => ({ authorName: c.authorName, text: c.text })),
      customConfig: toCustomApiPayload(opts.engine),
    }),
  });
  const parsed = await readJsonSafe<{ reply?: string; error?: string }>(res);
  if (!parsed.ok) {
    throw new Error(parsed.data?.error || parsed.parseError || '回复评论失败');
  }
  return String(parsed.data?.reply || '').trim() || '看见你的评论了。';
}

export async function decideLoadReactionToUserMoment(opts: {
  character: CharacterCard;
  userPersona: UserPersona;
  post: MomentsPost;
  engine: EngineConfig;
}): Promise<{ like: boolean; shouldComment: boolean; comment?: string }> {
  const customConfig = toCustomApiPayload(opts.engine);
  const canCallAi = Boolean(opts.engine.apiMode === 'builtin' || customConfig?.apiUrl || customConfig?.apiKey);
  if (canCallAi) {
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: `你是「${opts.character.name}」。你的恋人「${opts.userPersona.name}」刚发了一条朋友圈动态。\n你可以自由选择要不要点赞、要不要留言（不需要每次都赞也不需要每次都留言，完全看这条动态有没有戳中你）。\n请只返回严格 JSON：{"like": true/false, "shouldComment": true/false, "comment": "如果要留言写一句简短自然中文，不带表情包，不用啦/呢/呀，不要留言则留空"}`,
          history: [],
          userMessage: `动态正文：${opts.post.text}${opts.post.imageUrl ? '（配了一张图片）' : ''}`,
          customConfig,
        }),
      });
      const parsed = await readJsonSafe<{ text?: string; reply?: string }>(res);
      const rawText = String(parsed.data?.text || parsed.data?.reply || '').trim();
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const obj = JSON.parse(jsonMatch[0]) as {
          like?: unknown;
          shouldComment?: unknown;
          comment?: unknown;
        };
        const like = typeof obj.like === 'boolean' ? obj.like : Math.random() < 0.72;
        const shouldComment =
          typeof obj.shouldComment === 'boolean' ? obj.shouldComment : Math.random() < 0.55;
        const commentText = typeof obj.comment === 'string' ? obj.comment.trim() : '';
        if (shouldComment && commentText) {
          return { like, shouldComment: true, comment: commentText };
        }
        return { like, shouldComment: false };
      }
    } catch {
      // fall back to local decision below
    }
  }

  const like = Math.random() < 0.74;
  const shouldComment = Math.random() < 0.58;
  if (!shouldComment) {
    return { like, shouldComment: false };
  }
  try {
    const replyText = await generateMomentCommentReply({
      character: opts.character,
      userPersona: opts.userPersona,
      post: opts.post,
      engine: opts.engine,
    });
    return { like, shouldComment: true, comment: replyText };
  } catch {
    const fallbackReplies = [
      '刚刷到这条。',
      '刚才在想你在忙什么，正好看见你发动态。',
      '留一张在这里看着挺好。',
      '等会儿忙完回消息给我。',
    ];
    return {
      like,
      shouldComment: true,
      comment: fallbackReplies[Math.floor(Math.random() * fallbackReplies.length)],
    };
  }
}
