import { EngineConfig, GeminiVoiceName, VoiceBreathLevel, VoicePreset, VoiceProvider } from '../types';
import { readJsonSafe, toCustomApiPayload } from './apiClient';

export const VOICE_PROVIDER_OPTIONS: Array<{
  id: VoiceProvider;
  label: string;
  desc: string;
}> = [
  { id: 'keyless', label: '免API即时男声', desc: '零配置直出 · 实时流畅' },
  { id: 'gemini', label: 'Gemini 原生男声', desc: '高拟真气声 · 需配置密钥' },
];

export const VOICE_PRESET_OPTIONS: Array<{
  id: VoicePreset;
  label: string;
  desc: string;
}> = [
  { id: 'soft_youth', label: '偏柔微病娇重力系青年音', desc: '青年音底色 · 偏柔低语 · 微病娇重力感' },
];

export const GEMINI_VOICE_OPTIONS: Array<{ id: GeminiVoiceName; label: string }> = [
  { id: 'Puck', label: 'Puck · 青年底色偏柔微病娇重力系' },
];

export const VOICE_BREATH_OPTIONS: Array<{ id: VoiceBreathLevel; label: string }> = [
  { id: 'off', label: '无气声' },
  { id: 'soft', label: '微气声' },
  { id: 'medium', label: '轻柔气声' },
  { id: 'whisper', label: '低回气声' },
];

const PRESET_DEFAULT_VOICE: Record<VoicePreset, GeminiVoiceName> = {
  extracted_ja_male: 'Puck',
  miyamura_izumi: 'Puck',
  yandere_whisper: 'Puck',
  soft_youth: 'Puck',
  lazy_teasing: 'Puck',
  cold_commanding: 'Puck',
  husky_low: 'Puck',
  fragile_clingy: 'Puck',
};

const ALLOWED_MALE_VOICES = new Set<GeminiVoiceName>(['Puck', 'Charon']);

const LEGACY_FEMALE_TO_MALE: Record<string, GeminiVoiceName> = {
  Zephyr: 'Puck',
  Aoede: 'Puck',
  Kore: 'Puck',
  Leda: 'Puck',
  Charon: 'Puck',
};

export function normalizeVoicePreset(_raw?: string): VoicePreset {
  return 'soft_youth';
}

export function defaultVoiceForPreset(preset: VoicePreset): GeminiVoiceName {
  return PRESET_DEFAULT_VOICE[normalizeVoicePreset(preset)] || 'Puck';
}

export function normalizeMaleVoiceName(voiceName?: string, preset?: string): GeminiVoiceName {
  const mapped = voiceName ? LEGACY_FEMALE_TO_MALE[voiceName] || voiceName : '';
  if (mapped && ALLOWED_MALE_VOICES.has(mapped as GeminiVoiceName)) {
    return mapped as GeminiVoiceName;
  }
  return defaultVoiceForPreset(normalizeVoicePreset(preset));
}

export interface PlayLoadJapaneseVoiceOptions {
  text: string;
  japaneseText?: string;
  characterName?: string;
  emotion?: string;
  voiceMode?: 'speech' | 'singing' | 'recording';
  voiceProfile?: 'call' | 'companion' | 'desk_pet' | 'wechat';
  engine?: EngineConfig;
  dedupeKey?: string;
  forceRefresh?: boolean;
  onLoadingChange?: (loading: boolean) => void;
  onStart?: (resolvedJa: string, durationSec: number) => void;
  onProgress?: (ratio: number) => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

interface CachedTtsEntry {
  blobUrl: string;
  audioBytes: Uint8Array;
  decodedBuffer?: AudioBuffer;
  japaneseText: string;
  durationHintSec: number;
}

const SILENT_WAV_DATA_URL =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

const ttsClientCache = new Map<string, CachedTtsEntry>();
const ttsPrefetchInFlight = new Map<string, Promise<CachedTtsEntry>>();
let activeAudioEl: HTMLAudioElement | null = null;
let persistentAudioEl: HTMLAudioElement | null = null;
let persistentAudioUnlocked = false;
let activeAudioSource: AudioBufferSourceNode | null = null;
let activeRafId: number | null = null;
let activePlayToken = 0;
let activeInFlightKey: string | null = null;
let sharedAudioCtx: AudioContext | null = null;

function stopProgressLoop() {
  if (activeRafId !== null) {
    window.cancelAnimationFrame(activeRafId);
    activeRafId = null;
  }
}

function getOrCreateAudioContext(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtx();
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

export function unlockVoicePlayback(): void {
  try {
    const ctx = getOrCreateAudioContext();
    if (ctx) {
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      // Play a 1-sample silent buffer synchronously inside user gesture to permanently unlock WebAudio
      try {
        const silentBuf = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = silentBuf;
        src.connect(ctx.destination);
        src.start(0);
      } catch {
        // ignore silent buffer unlock failure
      }
    }
  } catch {
    // ignore WebAudio unlock issues
  }

  try {
    if (!persistentAudioEl && typeof Audio !== 'undefined') {
      persistentAudioEl = new Audio();
      persistentAudioEl.preload = 'auto';
    }
    if (persistentAudioEl && !persistentAudioUnlocked && !activeAudioEl) {
      persistentAudioUnlocked = true;
      const el = persistentAudioEl;
      el.muted = true;
      el.src = SILENT_WAV_DATA_URL;
      const p = el.play();
      if (p && typeof p.then === 'function') {
        void p
          .then(() => {
            if (!activeAudioEl) {
              el.pause();
              el.muted = false;
              el.volume = 1;
            }
          })
          .catch(() => {
            persistentAudioUnlocked = false;
            el.muted = false;
          });
      }
    }
  } catch {
    // ignore HTMLAudio unlock issues
  }
}

let globalAudioUnlockBound = false;
if (typeof window !== 'undefined' && !globalAudioUnlockBound) {
  globalAudioUnlockBound = true;
  const handleFirstInteraction = () => {
    unlockVoicePlayback();
    if (sharedAudioCtx && sharedAudioCtx.state === 'running' && persistentAudioUnlocked) {
      window.removeEventListener('pointerdown', handleFirstInteraction, true);
      window.removeEventListener('touchstart', handleFirstInteraction, true);
      window.removeEventListener('keydown', handleFirstInteraction, true);
    }
  };
  window.addEventListener('pointerdown', handleFirstInteraction, { capture: true, passive: true });
  window.addEventListener('touchstart', handleFirstInteraction, { capture: true, passive: true });
  window.addEventListener('keydown', handleFirstInteraction, { capture: true, passive: true });
}

export function stopLoadVoice(): void {
  activePlayToken += 1;
  activeInFlightKey = null;
  stopProgressLoop();
  if (activeAudioSource) {
    try {
      activeAudioSource.onended = null;
      activeAudioSource.stop();
      activeAudioSource.disconnect();
    } catch {
      // ignore stop errors
    }
    activeAudioSource = null;
  }
  if (activeAudioEl) {
    try {
      activeAudioEl.onended = null;
      activeAudioEl.onerror = null;
      activeAudioEl.onloadedmetadata = null;
      activeAudioEl.pause();
      if (activeAudioEl !== persistentAudioEl) {
        activeAudioEl.src = '';
      }
    } catch {
      // ignore pause errors
    }
    activeAudioEl = null;
  }
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // ignore speechSynthesis cancel issues
  }
}

function base64ToAudioAsset(
  audioBase64: string,
  mimeType: string
): { blobUrl: string; audioBytes: Uint8Array } {
  const binary = window.atob(audioBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType || 'audio/mpeg' });
  return {
    blobUrl: URL.createObjectURL(blob),
    audioBytes: bytes,
  };
}

function sanitizeClientTtsText(raw?: string): string {
  return String(raw || '')
    .replace(/\[[^\]\n]*\]/g, '')
    .replace(/\{[^}\n]*\}/g, '')
    .replace(/【[^】\n]*】/g, '')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE00}-\u{FE0F}\u{200D}♡♥❤❥★☆♪♫✨👉👈👆👇]/gu, '')
    .trim();
}

function buildTtsCacheParams(options: {
  text: string;
  japaneseText?: string;
  characterName?: string;
  emotion?: string;
  voiceMode?: 'speech' | 'singing' | 'recording';
  voiceProfile?: 'call' | 'companion' | 'desk_pet' | 'wechat';
  engine?: EngineConfig;
}) {
  const cleanText = sanitizeClientTtsText(options.text) || sanitizeClientTtsText(options.japaneseText);
  const rawJa = sanitizeClientTtsText(options.japaneseText);
  const cleanProvidedJa = rawJa && /[\u3040-\u30ff]/.test(rawJa) ? rawJa : undefined;
  const preset: VoicePreset = 'soft_youth';
  const voiceProvider = 'keyless' as const;
  const voiceName: GeminiVoiceName = 'Puck';
  const voiceBreathLevel: VoiceBreathLevel = 'whisper';
  const voiceProfile = options.voiceProfile || 'wechat';
  const voiceMode = options.voiceMode || 'speech';
  const cacheKey = `v23_load_youth_soft_yandere_gravity::${voiceProvider}::${voiceProfile}::${preset}::${voiceName}::${voiceBreathLevel}::${voiceMode}::${
    options.emotion || 'neutral'
  }::${cleanProvidedJa || cleanText}`;
  return {
    cleanText,
    cleanProvidedJa,
    preset,
    voiceProvider,
    voiceName,
    voiceBreathLevel,
    voiceProfile,
    voiceMode,
    cacheKey,
  };
}

async function fetchAndDecodeTtsEntry(options: {
  text: string;
  japaneseText?: string;
  characterName?: string;
  emotion?: string;
  voiceMode?: 'speech' | 'singing' | 'recording';
  voiceProfile?: 'call' | 'companion' | 'desk_pet' | 'wechat';
  engine?: EngineConfig;
  forceRefresh?: boolean;
}): Promise<CachedTtsEntry> {
  const params = buildTtsCacheParams(options);
  if (!params.cleanText) {
    throw new Error('没有可配音的台词内容');
  }

  if (!options.forceRefresh) {
    const cached = ttsClientCache.get(params.cacheKey);
    if (cached) {
      ttsClientCache.delete(params.cacheKey);
      ttsClientCache.set(params.cacheKey, cached);
      return cached;
    }
    const existingInFlight = ttsPrefetchInFlight.get(params.cacheKey);
    if (existingInFlight) return await existingInFlight;
  }

  const work = (async (): Promise<CachedTtsEntry> => {
    const ctrl = new AbortController();
    const timeoutId = window.setTimeout(() => ctrl.abort(), 16000);
    let res: Response;
    try {
      res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: ctrl.signal,
        body: JSON.stringify({
          text: params.cleanText,
          japaneseText: params.cleanProvidedJa,
          emotion: options.emotion,
          voiceMode: params.voiceMode,
          voiceProvider: params.voiceProvider,
          voicePreset: params.preset,
          voiceName: params.voiceName,
          voiceBreathLevel: params.voiceBreathLevel,
          voiceProfile: params.voiceProfile,
          characterName: options.characterName,
          customConfig: options.engine ? toCustomApiPayload(options.engine) : undefined,
        }),
      });
    } finally {
      window.clearTimeout(timeoutId);
    }

    const parsed = await readJsonSafe<{
      audioBase64?: string;
      mimeType?: string;
      byteLength?: number;
      japaneseText?: string;
      provider?: string;
      voiceName?: string;
      edgeVoice?: string;
      voicePackId?: string;
      error?: string;
    }>(res);
    const data = parsed.data;
    if (!parsed.ok || !data?.audioBase64) {
      throw new Error(String(data?.error || parsed.parseError || '日语语音合成失败'));
    }

    const validVoicePack = data.voicePackId === 'load_youth_soft_yandere_gravity_v1';
    const validProvider = data.provider === 'keyless' || data.provider === 'gemini';
    const validEngineVoice =
      data.edgeVoice === 'ja-JP-KeitaNeural' ||
      (data.provider === 'gemini' &&
        (data.edgeVoice === 'gemini-3.8-flash-tts' ||
          data.edgeVoice === 'gemini-3.8-flash-lite-tts'));
    if (
      !validProvider ||
      (data.voiceName !== 'Puck' && data.voiceName !== 'Charon') ||
      !validEngineVoice ||
      !validVoicePack
    ) {
      throw new Error('非指定日语男性语音包，已阻止替代音频播放');
    }

    const resolvedJa = sanitizeClientTtsText(String(data.japaneseText || params.cleanProvidedJa || ''));
    if (!resolvedJa || !/[\u3040-\u30ff]/.test(resolvedJa)) {
      throw new Error('未获取到有效日语音档，已阻止非日语输出');
    }

    if (ttsClientCache.size >= 96) {
      const oldest = ttsClientCache.keys().next().value;
      if (oldest) {
        const oldEntry = ttsClientCache.get(oldest);
        if (oldEntry) URL.revokeObjectURL(oldEntry.blobUrl);
        ttsClientCache.delete(oldest);
      }
    }

    const { blobUrl, audioBytes } = base64ToAudioAsset(
      String(data.audioBase64),
      String(data.mimeType || 'audio/mpeg')
    );
    const byteLen = Number(data.byteLength || audioBytes.length || 0);
    const durationHintSec = byteLen > 44 ? Math.max(0.8, byteLen / 12000) : 2.4;

    let decodedBuffer: AudioBuffer | undefined;
    try {
      const ctx = getOrCreateAudioContext();
      if (ctx) {
        const copied = audioBytes.buffer.slice(
          audioBytes.byteOffset,
          audioBytes.byteOffset + audioBytes.byteLength
        ) as ArrayBuffer;
        decodedBuffer = await ctx.decodeAudioData(copied);
      }
    } catch {
      decodedBuffer = undefined;
    }

    const entry: CachedTtsEntry = {
      blobUrl,
      audioBytes,
      decodedBuffer,
      japaneseText: resolvedJa,
      durationHintSec,
    };
    ttsClientCache.set(params.cacheKey, entry);
    return entry;
  })();

  if (!options.forceRefresh) {
    ttsPrefetchInFlight.set(params.cacheKey, work);
  }
  try {
    return await work;
  } finally {
    if (ttsPrefetchInFlight.get(params.cacheKey) === work) {
      ttsPrefetchInFlight.delete(params.cacheKey);
    }
  }
}

export function prefetchLoadJapaneseVoice(options: {
  text: string;
  japaneseText?: string;
  characterName?: string;
  emotion?: string;
  voiceMode?: 'speech' | 'singing' | 'recording';
  voiceProfile?: 'call' | 'companion' | 'desk_pet' | 'wechat';
  engine?: EngineConfig;
}): Promise<boolean> {
  return fetchAndDecodeTtsEntry(options)
    .then(() => true)
    .catch(() => false);
}

export async function playLoadJapaneseVoice(
  options: PlayLoadJapaneseVoiceOptions
): Promise<{ played: boolean; deduped?: boolean; japaneseText?: string; error?: string }> {
  const { cleanText, cacheKey } = buildTtsCacheParams(options);
  if (!cleanText) {
    return { played: false, error: '没有可配音的台词内容' };
  }

  if (options.dedupeKey && activeInFlightKey === options.dedupeKey && !options.forceRefresh) {
    return { played: false, deduped: true };
  }

  stopLoadVoice();
  const playToken = activePlayToken;
  activeInFlightKey = options.dedupeKey || cacheKey;

  try {
    let entry = !options.forceRefresh ? ttsClientCache.get(cacheKey) : undefined;
    if (!entry) {
      options.onLoadingChange?.(true);
      try {
        entry = await fetchAndDecodeTtsEntry(options);
      } catch (err) {
        const msg = err instanceof Error ? err.message : '日语语音合成失败';
        if (playToken === activePlayToken) {
          options.onLoadingChange?.(false);
          options.onError?.(msg);
        }
        return { played: false, error: msg };
      }
    }

    if (playToken !== activePlayToken) {
      options.onLoadingChange?.(false);
      return { played: false, deduped: true };
    }

    options.onLoadingChange?.(false);

    // Primary path: play via already-unlocked WebAudio AudioContext (immune to HTMLAudio gesture expiration!)
    const ctx = getOrCreateAudioContext();
    if (ctx) {
      if (ctx.state === 'suspended') {
        try {
          await Promise.race([
            ctx.resume(),
            new Promise((r) => window.setTimeout(r, 260)),
          ]);
        } catch {
          // ignore resume failure
        }
      }
      if (playToken !== activePlayToken) {
        return { played: false, deduped: true };
      }
      if (ctx.state === 'running') {
        try {
          let audioBuffer = entry.decodedBuffer;
          if (!audioBuffer) {
            const copied = entry.audioBytes.buffer.slice(
              entry.audioBytes.byteOffset,
              entry.audioBytes.byteOffset + entry.audioBytes.byteLength
            ) as ArrayBuffer;
            audioBuffer = await ctx.decodeAudioData(copied);
            entry.decodedBuffer = audioBuffer;
          }
          if (playToken !== activePlayToken) {
            return { played: false, deduped: true };
          }

          return await new Promise((resolve) => {
            let settled = false;
            const src = ctx.createBufferSource();
            src.buffer = audioBuffer;
            src.connect(ctx.destination);
            activeAudioSource = src;

            const dur =
              Number.isFinite(audioBuffer.duration) && audioBuffer.duration > 0.05
                ? audioBuffer.duration
                : entry.durationHintSec;

            const finish = (played: boolean, errMsg?: string) => {
              if (settled) return;
              settled = true;
              stopProgressLoop();
              if (activeAudioSource === src) {
                activeAudioSource = null;
              }
              if (activeInFlightKey === (options.dedupeKey || cacheKey)) {
                activeInFlightKey = null;
              }
              if (playToken === activePlayToken) {
                if (errMsg) {
                  options.onError?.(errMsg);
                } else {
                  options.onProgress?.(1);
                  options.onEnd?.();
                }
              }
              resolve(errMsg ? { played: false, error: errMsg } : { played });
            };

            const startedAt = ctx.currentTime;
            src.onended = () => finish(true);
            src.start(0);
            options.onStart?.(entry.japaneseText, dur);

            const tick = () => {
              if (settled || playToken !== activePlayToken) return;
              const elapsed = Math.max(0, ctx.currentTime - startedAt);
              options.onProgress?.(Math.min(1, elapsed / Math.max(0.1, dur)));
              activeRafId = window.requestAnimationFrame(tick);
            };
            activeRafId = window.requestAnimationFrame(tick);
          });
        } catch {
          // Fall through to HTMLAudioElement if decodeAudioData fails
        }
      }
    }

    // Fallback path: reusable HTMLAudioElement
    const audio = persistentAudioEl || new Audio();
    persistentAudioEl = audio;
    audio.muted = false;
    audio.volume = 1;
    audio.src = entry.blobUrl;
    activeAudioEl = audio;

    return await new Promise((resolve) => {
      let started = false;
      let settled = false;

      const finish = (played: boolean, errMsg?: string) => {
        if (settled) return;
        settled = true;
        stopProgressLoop();
        if (activeAudioEl === audio) {
          activeAudioEl = null;
        }
        if (activeInFlightKey === (options.dedupeKey || cacheKey)) {
          activeInFlightKey = null;
        }
        if (playToken === activePlayToken) {
          if (errMsg) {
            options.onError?.(errMsg);
          } else {
            options.onProgress?.(1);
            options.onEnd?.();
          }
        }
        resolve(errMsg ? { played: false, error: errMsg } : { played });
      };

      const startLoop = () => {
        if (started || playToken !== activePlayToken) return;
        started = true;
        const dur =
          Number.isFinite(audio.duration) && audio.duration > 0.1
            ? audio.duration
            : entry.durationHintSec;
        options.onStart?.(entry.japaneseText, dur);

        const tick = () => {
          if (settled || playToken !== activePlayToken) return;
          const totalDur =
            Number.isFinite(audio.duration) && audio.duration > 0.1 ? audio.duration : dur;
          if (totalDur > 0) {
            options.onProgress?.(Math.min(1, audio.currentTime / totalDur));
          }
          activeRafId = window.requestAnimationFrame(tick);
        };
        activeRafId = window.requestAnimationFrame(tick);
      };

      audio.onloadedmetadata = () => {
        if (started && playToken === activePlayToken && Number.isFinite(audio.duration)) {
          options.onProgress?.(Math.min(1, audio.currentTime / Math.max(0.1, audio.duration)));
        }
      };

      audio.onplaying = () => {
        startLoop();
      };

      audio.onended = () => {
        audio.onplaying = null;
        finish(true);
      };
      audio.onerror = () => {
        audio.onplaying = null;
        finish(false, '音频播放失败');
      };

      void audio
        .play()
        .then(() => {
          if (playToken !== activePlayToken) {
            audio.onplaying = null;
            try {
              audio.pause();
            } catch {
              // ignore
            }
            finish(false);
            return;
          }
          // Fallback only if hardware started immediately before onplaying listener caught it
          window.setTimeout(() => {
            if (!started && !settled && !audio.paused && playToken === activePlayToken) {
              startLoop();
            }
          }, 45);
        })
        .catch(() => {
          audio.onplaying = null;
          finish(false, '浏览器拦截了自动播放，请点击重播');
        });
    });
  } catch (err) {
    if (activeInFlightKey === (options.dedupeKey || cacheKey)) {
      activeInFlightKey = null;
    }
    const msg = err instanceof Error ? err.message : '语音请求异常';
    if (playToken === activePlayToken) {
      options.onLoadingChange?.(false);
      options.onError?.(msg);
    }
    return { played: false, error: msg };
  }
}

export async function speakBrowserSpeechFallback(_opts: {
  text: string;
  japaneseText?: string;
  onStart?: (durSec: number) => void;
  onEnd?: () => void;
}): Promise<boolean> {
  // Strictly forbid substituting browser SpeechSynthesis voices for Load's extracted Japanese male voice pack
  return false;
}
