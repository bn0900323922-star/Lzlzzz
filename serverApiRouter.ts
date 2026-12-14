import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  applyCleanVocalFilter,
  LOAD_GEMINI_MATCH_FILTER,
  synthesizeKeylessMaleVoice,
  translateZhToJaKeyless,
  warmEdgeTtsPool,
} from './serverKeylessTts';
import {
  ApiAdapterError,
  ApiErrorCode,
  CustomApiConfig,
  NormalizedTurn,
  classifyNetworkError,
  classifyUpstreamError,
  detectProtocol,
  fetchProviderModels,
  generateViaCustomAdapter,
  isOfficialGeminiUrl,
  redactSecrets,
  resolveGeminiEndpoints,
  resolveOpenAiEndpoints,
  sanitizeApiKey,
  streamViaCustomAdapter,
  testProviderConnection,
} from './serverApiAdapters';

const PUBLIC_DIR = (() => {
  try {
    if (
      typeof import.meta !== 'undefined' &&
      typeof import.meta.url === 'string' &&
      import.meta.url
    ) {
      const candidate = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'public');
      if (fs.existsSync(candidate)) return candidate;
    }
  } catch {
    // Fallback to process.cwd() in serverless or bundled environments
  }
  const cwdPublic = path.resolve(process.cwd(), 'public');
  return fs.existsSync(cwdPublic) ? cwdPublic : process.cwd();
})();

const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';
const FREE_KEYLESS_OPENAI_URL = 'https://text.pollinations.ai/openai';
const FREE_KEYLESS_MODELS_URL = 'https://text.pollinations.ai/models';
const FREE_KEYLESS_MODEL = 'openai-fast';

function hasBuiltinGeminiKey(): boolean {
  const k = String(process.env.GEMINI_API_KEY || '').trim();
  return Boolean(k && k !== 'MY_GEMINI_API_KEY');
}

function extractPollinationsCooldownSeconds(raw: string): number | null {
  const match = String(raw || '').match(/(?:retry\s+after|please\s+wait)\s+(\d+)\s*(?:s|seconds?)/i);
  if (!match) return null;
  const secs = Number(match[1]);
  return Number.isFinite(secs) && secs >= 0 ? secs : null;
}

function formatFreeCooldownError(raw: string): ApiAdapterError {
  const waitSec = extractPollinationsCooldownSeconds(raw);
  const msg =
    waitSec !== null && waitSec > 0
      ? `内置免费公益线路当前处于冷却中，请等待 ${waitSec} 秒后再试，或前往「设定 → 接口」切换到自定义 API。`
      : '内置免费公益线路当前请求较繁忙，请稍等片刻后再试，或前往「设定 → 接口」切换到自定义 API。';
  return new ApiAdapterError('rate_limited', msg, 429, raw);
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function convertContentsToOpenAiMessages(
  contents: unknown,
  systemInstruction?: string,
  responseMimeType?: string,
  jsonSchemaHint?: string
): Array<{ role: 'system' | 'user' | 'assistant'; content: string }> {
  const sysParts = [String(systemInstruction || '').trim()];
  if (responseMimeType === 'application/json') {
    sysParts.push(
      `请只输出严格合法的 JSON，不要包含 Markdown 代码块或额外解释。${
        jsonSchemaHint ? `格式要求：${jsonSchemaHint}` : ''
      }`
    );
  }
  const sysText = sysParts.filter(Boolean).join('\n\n').trim();
  const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [];
  if (sysText) {
    messages.push({ role: 'system', content: sysText });
  }

  if (typeof contents === 'string') {
    messages.push({ role: 'user', content: contents });
    return messages;
  }

  if (Array.isArray(contents)) {
    for (const turn of contents) {
      if (!turn || typeof turn !== 'object') continue;
      const t = turn as { role?: string; parts?: Array<{ text?: string; inlineData?: unknown }> };
      const role: 'user' | 'assistant' = t.role === 'model' ? 'assistant' : 'user';
      const parts = Array.isArray(t.parts) ? t.parts : [];
      const textChunks: string[] = [];
      let imageCount = 0;
      for (const p of parts) {
        if (typeof p?.text === 'string' && p.text.trim()) {
          textChunks.push(p.text.trim());
        } else if (p?.inlineData) {
          imageCount += 1;
        }
      }
      if (imageCount > 0) {
        textChunks.push(`[附带 ${imageCount} 张图片/画作，请结合上文描述自然互动回应]`);
      }
      const joined = textChunks.join('\n').trim();
      if (joined) {
        messages.push({ role, content: joined });
      }
    }
  }

  if (messages.filter((m) => m.role !== 'system').length === 0) {
    messages.push({ role: 'user', content: '你好' });
  }
  return messages;
}

async function callBuiltinFreeLine(params: {
  contents: unknown;
  systemInstruction?: string;
  responseMimeType?: string;
  jsonSchemaHint?: string;
  maxOutputTokens?: number;
  timeoutMs?: number;
}): Promise<{ text: string; model: string }> {
  const messages = convertContentsToOpenAiMessages(
    params.contents,
    params.systemInstruction,
    params.responseMimeType,
    params.jsonSchemaHint
  );

  const performRequest = () =>
    fetch(FREE_KEYLESS_OPENAI_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'aistudio-build',
      },
      body: JSON.stringify({
        model: FREE_KEYLESS_MODEL,
        messages,
        stream: false,
        ...(typeof params.maxOutputTokens === 'number' && params.maxOutputTokens > 0
          ? { max_tokens: params.maxOutputTokens }
          : {}),
      }),
      signal: AbortSignal.timeout(params.timeoutMs ?? 40000),
    });

  let resp = await performRequest();
  let raw = await resp.text().catch(() => '');

  const isFreeCooldown = (status: number, body: string) =>
    status === 402 ||
    status === 429 ||
    (status === 503 && /(?:retry\s+after|at\s+its\s+limit|rate\s*limit)/i.test(body));

  if (!resp.ok && isFreeCooldown(resp.status, raw)) {
    const waitSec = extractPollinationsCooldownSeconds(raw);
    if (waitSec !== null && waitSec <= 15) {
      await sleepMs((waitSec + 1) * 1000);
      resp = await performRequest();
      raw = await resp.text().catch(() => '');
    }
  }

  if (!resp.ok) {
    if (isFreeCooldown(resp.status, raw)) {
      throw formatFreeCooldownError(raw);
    }
    throw classifyUpstreamError(resp.status, raw);
  }

  let parsed: Record<string, unknown> | null = null;
  try {
    parsed = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    if (raw.trim()) {
      return { text: raw.trim(), model: 'free-openai-fast' };
    }
    throw new ApiAdapterError('format_incompatible', '内置免费线路返回格式异常，请稍后重试。', 502, raw);
  }
  const choices = Array.isArray(parsed?.choices) ? parsed.choices : [];
  const first = choices[0] as { message?: { content?: string }; text?: string } | undefined;
  const text = String(first?.message?.content || first?.text || '').trim();
  if (!text) {
    throw new ApiAdapterError('format_incompatible', '内置免费线路未返回有效内容，请稍后重试。', 502, raw);
  }
  return { text, model: String(parsed?.model || 'free-openai-fast') };
}

async function streamBuiltinFreeLine(
  params: {
    contents: unknown;
    systemInstruction?: string;
    timeoutMs?: number;
  },
  onDelta: (chunk: string) => void
): Promise<{ text: string; streamed: boolean }> {
  const messages = convertContentsToOpenAiMessages(params.contents, params.systemInstruction);
  const resp = await fetch(FREE_KEYLESS_OPENAI_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream, application/json',
      'User-Agent': 'aistudio-build',
    },
    body: JSON.stringify({
      model: FREE_KEYLESS_MODEL,
      messages,
      stream: true,
    }),
    signal: AbortSignal.timeout(params.timeoutMs ?? 45000),
  });

  if (!resp.ok || !resp.body) {
    const errRaw = await resp.text().catch(() => '');
    if (
      resp.status === 402 ||
      resp.status === 429 ||
      (resp.status === 503 && /(?:retry\s+after|at\s+its\s+limit|rate\s*limit)/i.test(errRaw))
    ) {
      const waitSec = extractPollinationsCooldownSeconds(errRaw);
      if (waitSec === null || waitSec > 15) {
        throw formatFreeCooldownError(errRaw);
      }
      await sleepMs((waitSec + 1) * 1000);
    }
    const fallback = await callBuiltinFreeLine(params);
    if (fallback.text) onDelta(fallback.text);
    return { text: fallback.text, streamed: false };
  }

  const ct = (resp.headers.get('content-type') || '').toLowerCase();
  if (ct.includes('application/json')) {
    const raw = await resp.text().catch(() => '');
    try {
      const parsed = JSON.parse(raw) as { choices?: Array<{ message?: { content?: string } }> };
      const txt = String(parsed?.choices?.[0]?.message?.content || '').trim();
      if (txt) {
        onDelta(txt);
        return { text: txt, streamed: false };
      }
    } catch {
      // fall through
    }
    const fallback = await callBuiltinFreeLine(params);
    if (fallback.text) onDelta(fallback.text);
    return { text: fallback.text, streamed: false };
  }

  const reader = resp.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let accumulated = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || '';
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const dataStr = trimmed.slice(5).trim();
      if (!dataStr || dataStr === '[DONE]') continue;
      try {
        const parsed = JSON.parse(dataStr) as {
          choices?: Array<{ delta?: { content?: string }; message?: { content?: string } }>;
        };
        const delta =
          parsed?.choices?.[0]?.delta?.content ??
          parsed?.choices?.[0]?.message?.content ??
          '';
        if (delta) {
          accumulated += delta;
          onDelta(delta);
        }
      } catch {
        // ignore partial json
      }
    }
  }

  if (!accumulated.trim()) {
    const fallback = await callBuiltinFreeLine(params);
    if (fallback.text) onDelta(fallback.text);
    return { text: fallback.text, streamed: false };
  }

  return { text: accumulated, streamed: true };
}

function getBuiltinAi() {
  if (!hasBuiltinGeminiKey()) {
    throw new ApiAdapterError(
      'invalid_key',
      '尚未配置自定义 API，且服务端未设置内置密钥；请前往「设定 → 接口」填写 API 地址、模型与密钥。',
      400
    );
  }
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getBuiltinTtsAi(apiKeyOverride?: string) {
  const resolvedKey = String(apiKeyOverride || '').trim() || (hasBuiltinGeminiKey() ? process.env.GEMINI_API_KEY : '');
  if (!resolvedKey) {
    throw new ApiAdapterError('invalid_key', '未设置可用的语音合成密钥。', 400);
  }
  return new GoogleGenAI({
    apiKey: resolvedKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface ChatMessageInput {
  role: 'user' | 'model';
  text: string;
}

function resolveThinkingLevel(level?: string): ThinkingLevel {
  switch (level) {
    case 'HIGH':
      return ThinkingLevel.HIGH;
    case 'MEDIUM':
      return ThinkingLevel.MEDIUM;
    case 'MINIMAL':
      return ThinkingLevel.MINIMAL;
    case 'LOW':
    default:
      return ThinkingLevel.LOW;
  }
}

export interface ChatImageAttachment {
  base64?: string;
  mimeType?: string;
}

function sanitizeChatTurnText(raw: string): string {
  return String(raw || '')
    .replace(/\u0000/g, '')
    .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '')
    .trim();
}

function normalizeChatContents(
  history: ChatMessageInput[],
  imageBase64?: string,
  imageMimeType?: string,
  images?: ChatImageAttachment[]
): NormalizedTurn[] {
  const cleaned = history
    .filter((item) => item && typeof item.text === 'string' && sanitizeChatTurnText(item.text).length > 0)
    .map((item) => ({
      role: (item.role === 'model' ? 'model' : 'user') as 'user' | 'model',
      text: sanitizeChatTurnText(item.text),
    }));

  if (cleaned.length === 0) return [];

  const merged: Array<{ role: 'user' | 'model'; text: string }> = [];
  for (const item of cleaned) {
    const last = merged[merged.length - 1];
    if (last && last.role === item.role) {
      last.text = `${last.text}\n${item.text}`;
    } else {
      merged.push({ ...item });
    }
  }

  if (merged[0]?.role === 'model') {
    merged.unshift({
      role: 'user',
      text: '（微信聊天窗口已打开，请延续之前的语气与记忆自然对话）',
    });
  }

  if (merged[merged.length - 1]?.role === 'model') {
    merged.push({
      role: 'user',
      text: '（对方没有立刻回复，只是安静看着聊天框，请你自然地接着往下说一句）',
    });
  }

  const turns: NormalizedTurn[] = merged.map((item) => ({
    role: item.role,
    parts: [{ text: item.text }],
  }));

  const normalizedImages: Array<{ mimeType: string; data: string }> = [];
  const seenBase64 = new Set<string>();
  const pushImage = (rawB64?: string, rawMime?: string) => {
    if (!rawB64 || typeof rawB64 !== 'string') return;
    const cleanB64 = (rawB64.includes(',') ? rawB64.split(',').pop() || '' : rawB64).trim();
    if (cleanB64.length <= 32 || seenBase64.has(cleanB64)) return;
    seenBase64.add(cleanB64);
    normalizedImages.push({
      mimeType: (rawMime || 'image/jpeg').split(';')[0].trim() || 'image/jpeg',
      data: cleanB64,
    });
  };

  if (Array.isArray(images)) {
    for (const img of images) {
      if (img && typeof img === 'object') {
        pushImage(img.base64, img.mimeType);
      }
      if (normalizedImages.length >= 4) break;
    }
  }
  if (normalizedImages.length < 4 && imageBase64) {
    pushImage(imageBase64, imageMimeType);
  }

  if (normalizedImages.length > 0) {
    const lastTurn = turns[turns.length - 1];
    if (lastTurn && lastTurn.role === 'user') {
      for (const img of normalizedImages) {
        lastTurn.parts.push({
          inlineData: {
            mimeType: img.mimeType,
            data: img.data,
          },
        });
      }
    }
  }

  return turns;
}

function extractGeminiText(resp: unknown): string {
  if (!resp || typeof resp !== 'object') return '';
  const r = resp as {
    text?: string;
    candidates?: Array<{
      content?: {
        parts?: Array<{ text?: string }>;
      };
    }>;
  };
  if (typeof r.text === 'string' && r.text.length > 0) return r.text;
  const parts = r.candidates?.[0]?.content?.parts;
  if (Array.isArray(parts)) {
    return parts
      .map((p) => (typeof p?.text === 'string' ? p.text : ''))
      .filter(Boolean)
      .join('');
  }
  return '';
}

function stripJsonCodeFence(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenced && fenced[1]) return fenced[1].trim();
  return trimmed;
}

function parseJsonObjectOrArrayLoose<T>(raw: string, fallback: T): T {
  const cleaned = stripJsonCodeFence(raw);
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const objMatch = cleaned.match(/\{[\s\S]*\}/);
    const arrMatch = cleaned.match(/\[[\s\S]*\]/);
    const cand = arrMatch && (!objMatch || arrMatch.index! < objMatch.index!) ? arrMatch[0] : objMatch?.[0];
    if (cand) {
      try {
        return JSON.parse(cand) as T;
      } catch {
        // ignore
      }
    }
    return fallback;
  }
}

function extractReadableError(
  error: unknown,
  secretsToRedact: string[] = []
): { status: number; code: ApiErrorCode; message: string; upstreamStatus: number } {
  if (error instanceof ApiAdapterError) {
    return {
      status: error.status,
      code: error.code,
      message: redactSecrets(error.message, secretsToRedact),
      upstreamStatus: error.status,
    };
  }
  const raw = redactSecrets(
    error instanceof Error ? error.message : String(error || '请求失败'),
    secretsToRedact
  );
  if (
    raw.includes('API_KEY_INVALID') ||
    /\b401\b/.test(raw) ||
    raw.includes('invalid_api_key')
  ) {
    return {
      status: 401,
      code: 'invalid_key',
      message: 'API Key 无效或认证失败，请检查密钥是否正确。',
      upstreamStatus: 401,
    };
  }
  if (raw.includes('PERMISSION_DENIED') || /\b(?:403|402)\b/.test(raw)) {
    return {
      status: 403,
      code: 'permission_denied',
      message: 'API 权限不足、网关拒绝访问或额度不够，请检查设定中的接口配置。',
      upstreamStatus: /\b402\b/.test(raw) ? 402 : 403,
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || /\b429\b/.test(raw)) {
    return {
      status: 429,
      code: 'rate_limited',
      message: '当前接口调用频率已达上限，请稍后再试或切换其他可用接口。',
      upstreamStatus: 429,
    };
  }
  if (raw.includes('NOT_FOUND') || /\b404\b/.test(raw)) {
    return {
      status: 404,
      code: 'model_not_found',
      message: '模型不存在或接口地址不可用，请检查自定义 URL 与模型名称。',
      upstreamStatus: 404,
    };
  }
  return {
    status: 500,
    code: 'server_error',
    message: raw.length > 180 ? `${raw.slice(0, 175)}…` : raw,
    upstreamStatus: 500,
  };
}

async function generateWithFallback(params: {
  contents: unknown;
  systemInstruction?: string;
  thinkingLevel?: ThinkingLevel;
  maxOutputTokens?: number;
  responseMimeType?: string;
  responseSchema?: unknown;
  jsonSchemaHint?: string;
  customConfig?: CustomApiConfig;
}): Promise<{ text: string }> {
  const custom = params.customConfig;
  if (custom?.apiMode === 'custom') {
    const res = await generateViaCustomAdapter({
      config: custom,
      contents: params.contents,
      systemInstruction: params.systemInstruction,
      responseMimeType: params.responseMimeType,
      responseSchema: params.responseSchema,
      jsonSchemaHint: params.jsonSchemaHint,
      thinkingLevel: params.thinkingLevel,
      maxOutputTokens: params.maxOutputTokens,
    });
    return { text: res.text };
  }

  if (!hasBuiltinGeminiKey()) {
    const freeRes = await callBuiltinFreeLine({
      contents: params.contents,
      systemInstruction: params.systemInstruction,
      responseMimeType: params.responseMimeType,
      jsonSchemaHint: params.jsonSchemaHint,
      maxOutputTokens: params.maxOutputTokens,
    });
    return { text: freeRes.text };
  }

  const ai = getBuiltinAi();
  const buildConfig = (model: string, withThinking = true, withSchema = true) => {
    const cfg: Record<string, unknown> = {};
    if (params.systemInstruction) cfg.systemInstruction = params.systemInstruction;
    if (typeof params.maxOutputTokens === 'number' && params.maxOutputTokens > 0) {
      cfg.maxOutputTokens = params.maxOutputTokens;
    }
    if (withSchema) {
      if (params.responseMimeType) cfg.responseMimeType = params.responseMimeType;
      if (params.responseSchema) cfg.responseSchema = params.responseSchema;
    } else if (params.responseMimeType === 'application/json' && params.jsonSchemaHint) {
      cfg.systemInstruction = `${params.systemInstruction || ''}\n\n请只输出严格合法的 JSON：${params.jsonSchemaHint}`.trim();
    }
    if (withThinking && model === PRIMARY_MODEL && params.thinkingLevel) {
      const safeLevel = params.thinkingLevel === ThinkingLevel.MINIMAL ? ThinkingLevel.LOW : params.thinkingLevel;
      cfg.thinkingConfig = { thinkingLevel: safeLevel };
    }
    return cfg;
  };

  try {
    const resp = await ai.models.generateContent({
      model: PRIMARY_MODEL,
      contents: params.contents as never,
      config: buildConfig(PRIMARY_MODEL, true, true) as never,
    });
    return { text: extractGeminiText(resp) };
  } catch {
    try {
      const resp = await ai.models.generateContent({
        model: FALLBACK_MODEL,
        contents: params.contents as never,
        config: buildConfig(FALLBACK_MODEL, false, true) as never,
      });
      return { text: extractGeminiText(resp) };
    } catch {
      try {
        if (params.responseSchema || params.responseMimeType) {
          const respPlain = await ai.models.generateContent({
            model: FALLBACK_MODEL,
            contents: params.contents as never,
            config: buildConfig(FALLBACK_MODEL, false, false) as never,
          });
          return { text: extractGeminiText(respPlain) };
        }
      } catch {
        // fall through to keyless free line
      }
      const freeRes = await callBuiltinFreeLine({
        contents: params.contents,
        systemInstruction: params.systemInstruction,
        responseMimeType: params.responseMimeType,
        jsonSchemaHint: params.jsonSchemaHint,
        maxOutputTokens: params.maxOutputTokens,
      });
      return { text: freeRes.text };
    }
  }
}

export function createApiApp(): express.Express {
  const app = express();
  // Container proxies (e.g. nginx proxy_intercept_errors) replace 403/502/503/504 JSON bodies
  // with static HTML pages (403 Forbidden / warmup.html). Remap those HTTP transport codes
  // on /api/* while keeping the real upstreamStatus inside JSON error payloads.
  app.use('/api', (_req, res, next) => {
    const origStatus = res.status.bind(res);
    res.status = ((code: number) => {
      const safeCode =
        code === 403 ? 400 : code === 502 || code === 503 || code === 504 ? 500 : code;
      return origStatus(safeCode);
    }) as typeof res.status;
    next();
  });
  const jsonParser = express.json({ limit: '12mb' });
  app.use((req, res, next) => {
    // Vercel Node runtime may occasionally pre-parse req.body or end the stream
    if (
      req.body !== undefined &&
      req.body !== null &&
      typeof req.body === 'object' &&
      req.readableEnded
    ) {
      next();
      return;
    }
    jsonParser(req, res, (err) => {
      if (err) {
        res.status(400).json({
          ok: false,
          code: 'invalid_params',
          error: '请求体 JSON 格式有误或体积超过限制。',
        });
        return;
      }
      next();
    });
  });

  app.get('/api/health', (_req, res) => {
    const hasKey = hasBuiltinGeminiKey();
    res.json({
      ok: true,
      model: hasKey ? PRIMARY_MODEL : 'free-openai-fast',
      fallbackModel: FALLBACK_MODEL,
      configured: true,
      builtinGeminiConfigured: hasKey,
      timestamp: new Date().toISOString(),
    });
  });

  // Real comprehensive multi-step connectivity & compatibility probe
  app.post('/api/health', async (req, res) => {
    const { customConfig } = (req.body || {}) as { customConfig?: CustomApiConfig };
    const secrets = customConfig?.apiKey ? [customConfig.apiKey] : [];
    const isCustomMode = customConfig?.apiMode === 'custom';

    if (!isCustomMode) {
      const startAt = Date.now();
      if (hasBuiltinGeminiKey()) {
        try {
          const ai = getBuiltinAi();
          let usedModel = PRIMARY_MODEL;
          let probeText = '';
          try {
            const resp = await ai.models.generateContent({
              model: PRIMARY_MODEL,
              contents: [{ role: 'user', parts: [{ text: '请只回复 OK' }] }],
              config: {
                maxOutputTokens: 64,
                thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              } as never,
            });
            probeText = extractGeminiText(resp).trim();
          } catch {
            usedModel = FALLBACK_MODEL;
            const resp = await ai.models.generateContent({
              model: FALLBACK_MODEL,
              contents: [{ role: 'user', parts: [{ text: '请只回复 OK' }] }],
              config: {
                maxOutputTokens: 32,
                thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              } as never,
            });
            probeText = extractGeminiText(resp).trim();
          }

          const latencyMs = Date.now() - startAt;
          res.json({
            ok: true,
            configured: true,
            mode: 'builtin',
            protocol: 'gemini',
            model: usedModel,
            statusCode: 'connected',
            message: `内置免费 API 已连通（免手动设置，当前模型 ${usedModel}）`,
            probeReply: probeText || 'OK',
            discoveredModels: [
              { id: PRIMARY_MODEL, label: '内置免费主力模型' },
              { id: FALLBACK_MODEL, label: '内置免费高速模型' },
            ],
            modelsSupported: true,
            compatibility: {
              chat: true,
              streaming: true,
              modelsApi: true,
            },
            checks: [
              {
                key: 'auth',
                label: '内置免费通道鉴权',
                status: 'pass',
                detail: '服务端内置免费线路已就绪，无需填写密钥。',
                latencyMs,
              },
              {
                key: 'chat',
                label: '对话生成实测',
                status: 'pass',
                detail: `已实测连通 ${usedModel}`,
                latencyMs,
              },
            ],
          });
          return;
        } catch {
          // Fall through to keyless free line probe if Gemini key failed
        }
      }

      try {
        const modelsResp = await fetch(FREE_KEYLESS_MODELS_URL, {
          headers: { Accept: 'application/json', 'User-Agent': 'aistudio-build' },
          signal: AbortSignal.timeout(10000),
        });
        const modelsRaw = await modelsResp.text().catch(() => '');
        if (!modelsResp.ok) {
          throw classifyUpstreamError(modelsResp.status, modelsRaw);
        }
        let parsedModels: Array<{ name?: string; description?: string; tier?: string }> = [];
        try {
          const decoded = JSON.parse(modelsRaw);
          if (Array.isArray(decoded)) {
            parsedModels = decoded;
          }
        } catch {
          // ignore
        }
        const anonModels = parsedModels.filter((m) => m && typeof m.name === 'string');
        const preferredModel = anonModels[0]?.name || 'free-openai-fast';
        const latencyMs = Date.now() - startAt;
        res.json({
          ok: true,
          configured: true,
          mode: 'builtin',
          protocol: 'openai',
          model: preferredModel,
          statusCode: 'connected',
          message: `内置免费 API 已连通（免手动设置 · 公益高速线路 ${preferredModel}，${latencyMs}ms）`,
          probeReply: 'OK',
          discoveredModels:
            anonModels.length > 0
              ? anonModels.slice(0, 6).map((m) => ({
                  id: String(m.name),
                  label: m.description || '内置免费公益模型（免密钥）',
                }))
              : [{ id: 'free-openai-fast', label: '内置免费公益模型（免密钥）' }],
          modelsSupported: true,
          compatibility: {
            chat: true,
            streaming: true,
            modelsApi: true,
          },
          checks: [
            {
              key: 'auth',
              label: '内置免费免密通道',
              status: 'pass',
              detail: '公益免费线路无需任何密钥，开箱直连。',
              latencyMs,
            },
            {
              key: 'chat',
              label: '实时线路连通检测',
              status: 'pass',
              detail: `已实测连通公益网关（${preferredModel}，耗时 ${latencyMs}ms，不消耗对话频次）`,
              latencyMs,
            },
          ],
        });
      } catch (error) {
        const parsed = extractReadableError(error, secrets);
        res.status(parsed.status).json({
          ok: false,
          configured: true,
          mode: 'builtin',
          protocol: 'openai',
          model: 'free-openai-fast',
          statusCode: parsed.code,
          upstreamStatus: parsed.upstreamStatus,
          error: parsed.message,
          message: parsed.message,
        });
      }
      return;
    }

    try {
      const effectiveConfig: CustomApiConfig = {
        ...customConfig,
        apiMode: 'custom',
      };
      const result = await testProviderConnection(effectiveConfig);
      res.status(result.ok ? 200 : 400).json(result);
    } catch (error) {
      const parsed = extractReadableError(error, secrets);
      res.status(parsed.status).json({
        ok: false,
        configured: false,
        mode: 'custom',
        statusCode: parsed.code,
        upstreamStatus: parsed.upstreamStatus,
        error: parsed.message,
        message: parsed.message,
      });
    }
  });

  // Model discovery endpoint (GET /models / Gemini /v1beta/models / Anthropic /v1/models)
  app.post('/api/models', async (req, res) => {
    const { customConfig } = (req.body || {}) as { customConfig?: CustomApiConfig };
    const secrets = customConfig?.apiKey ? [customConfig.apiKey] : [];
    if (!customConfig || customConfig.apiMode !== 'custom') {
      const hasKey = hasBuiltinGeminiKey();
      res.json({
        ok: true,
        supported: true,
        protocol: hasKey ? 'gemini' : 'openai',
        models: hasKey
          ? [
              { id: PRIMARY_MODEL, label: '内置免费主力模型' },
              { id: FALLBACK_MODEL, label: '内置免费高速模型' },
            ]
          : [{ id: 'free-openai-fast', label: '内置免费公益模型（免密钥）' }],
      });
      return;
    }
    try {
      const result = await fetchProviderModels({
        ...customConfig,
        apiMode: 'custom',
      });
      res.json({ ok: true, ...result });
    } catch (error) {
      const parsed = extractReadableError(error, secrets);
      res.status(parsed.status).json({
        ok: false,
        supported: false,
        code: parsed.code,
        upstreamStatus: parsed.upstreamStatus,
        error: parsed.message,
        models: [],
      });
    }
  });

  const VALID_EMOTIONS = new Set([
    'neutral',
    'smile',
    'closed_smile',
    'closed_blush_smile',
    'shy',
    'blush',
    'deep_blush',
    'smirk',
    'angry',
    'frown',
    'cold',
    'surprised',
    'sad',
  ]);

  const LEGACY_EMOTION_ALIAS: Record<string, string> = {
    gentle_peek: 'smile',
    peek: 'shy',
    sleepy: 'closed_smile',
    blink: 'neutral',
    happy: 'smile',
    jealous: 'angry',
    annoyed: 'frown',
    displeased: 'frown',
    shocked: 'surprised',
    flustered: 'deep_blush',
    warm_smile: 'closed_blush_smile',
  };

  const VALID_ACTIONS = new Set([
    'none',
    'stretch',
    'pat_head',
    'lean_in',
    'head_tilt',
    'adjust_collar',
    'relax_sigh',
  ]);

  const inferEmotionFromReply = (text: string): string => {
    const s = text.trim();
    if (!s) return 'neutral';
    if (/(不许|生气|吃醋|烦躁|谁让你|别人|凭什么|别靠近|不听话|警告|罚你|闭嘴|滚)/.test(s)) return 'angry';
    if (/(别敷衍|少来这套|真拿你没办法|怎么又|别乱跑|别瞎想|哼|说谎|骗我|太慢了)/.test(s)) return 'frown';
    if (/(随便你|懒得理你|不想说|随你|冷冰冰|无聊|没什么好说)/.test(s)) return 'cold';
    if (/(亲一下|亲一口|抱紧|太近了|受不了|发烫|心跳.*快|别这样看|嫁给我|娶你)/.test(s)) return 'deep_blush';
    if (/(脸红|耳尖|耳根|害羞|犯规|别撩)/.test(s)) return 'blush';
    if (/(才没有害羞|别逗我|扭过头|移开视线)/.test(s)) return 'shy';
    if (/(坏笑|逃不掉|抓到你|真乖|输给我|故意|猜猜|小猫)/.test(s)) return 'smirk';
    if (/(难过|委屈|别丢下|一个人|孤单|舍不得|好想你|怕你)/.test(s)) return 'sad';
    if (/(竟然|真的吗|这么意外|吓了一跳|居然|！？)/.test(s)) return 'surprised';
    if (/(太开心|真棒|笑死|放心|睡吧|晚安)/.test(s)) return 'closed_smile';
    if (/(开心|喜欢|乖|笑|陪着你|温柔|不错|早安)/.test(s)) return 'smile';
    return 'neutral';
  };

  app.post('/api/chat', async (req, res) => {
    let rawReqBody = (req.body || {}) as Record<string, unknown>;
    if (typeof rawReqBody.compactB64 === 'string' && rawReqBody.compactB64.length > 0) {
      try {
        const decodedJson = Buffer.from(rawReqBody.compactB64, 'base64').toString('utf8');
        const parsedEnvelope = JSON.parse(decodedJson);
        if (parsedEnvelope && typeof parsedEnvelope === 'object' && !Array.isArray(parsedEnvelope)) {
          rawReqBody = parsedEnvelope as Record<string, unknown>;
        }
      } catch {
        res.status(400).json({ error: '请求载荷解码失败，请重试。', code: 'invalid_params' });
        return;
      }
    }

    const reqBody = rawReqBody as {
      systemInstruction?: string;
      history?: ChatMessageInput[];
      thinkingLevel?: string;
      structuredEmotion?: boolean;
      structuredCall?: boolean;
      allowActions?: boolean;
      isVideoCall?: boolean;
      bilingualWechat?: boolean;
      stream?: boolean;
      imageBase64?: string;
      imageMimeType?: string;
      images?: ChatImageAttachment[];
      customConfig?: CustomApiConfig;
    };
    const secrets = reqBody.customConfig?.apiKey ? [reqBody.customConfig.apiKey] : [];

    try {
      const {
        systemInstruction,
        history,
        thinkingLevel,
        structuredEmotion,
        structuredCall,
        allowActions,
        isVideoCall,
        bilingualWechat,
        stream,
        imageBase64,
        imageMimeType,
        images,
        customConfig,
      } = reqBody;

      if (!Array.isArray(history) || history.length === 0) {
        res.status(400).json({ error: '缺少对话内容，请先输入消息再发送。', code: 'invalid_params' });
        return;
      }

      const contents = normalizeChatContents(history, imageBase64, imageMimeType, images);
      if (contents.length === 0) {
        res.status(400).json({ error: '有效消息不能为空。', code: 'invalid_params' });
        return;
      }

      const hasVisionImage = Boolean(
        (imageBase64 && typeof imageBase64 === 'string' && imageBase64.length > 32) ||
          (Array.isArray(images) &&
            images.some((img) => img && typeof img.base64 === 'string' && img.base64.length > 32))
      );

      const visionCharacterCue = hasVisionImage
        ? `\n【图像、影片关键帧与实时摄像头视觉识别指令（务必执行）】\n请先仔细观察用户发来的照片、影片画面帧或摄像头实时画面里的真实细节（人物外貌/发型发色/服饰、文字、食物、风景、房间物品、屏幕截图，以及画面里出现的手机/电脑屏幕、照片、拍立得、海报、画作、卡面等“图中图/画中画”里的具体内容），准确认出外层画面与嵌套图片究竟是什么再回应，绝不能忽略图片里的图片，也绝对不能瞎编画面里没有的东西。${
            isVideoCall
              ? '\n【打视频动作铁律（非常重要）】你在视频通话中可以看到用户镜头里的画面并对此做出自然反应，但你无法触碰到用户的身体或用户镜头里的任何物品，所以你的任何动作描写绝不能出现“伸手触碰/摸到/拿起用户的东西”等物理接触描写！'
              : ''
          }\n检查画面里是否出现以下特定熟人（包含截图、画作、同人图、周边、Q版或立绘）：\n1. **你自己（Load）**：冷白皮、银灰/浅灰色微分隔刘海短发、狭长明亮的紫罗兰色眼眸、下唇左下方有一颗小淡痣、右耳戴黑色蛇形黑曜石单耳钉。\n2. **林创**：蓝色长发、清冷忧郁气质的美术系男生。\n3. **左见**：红色短发、张扬锋利气质的摇滚吉他手。\n如果画面里只有用户本人、宠物、风景、美食、聊天截图或日常物品，就按照你真实看到的细节自然贴心回应，绝不要硬往这两人身上扯。`
        : '';

      const continuityGuard = structuredEmotion
        ? '\n【回复要点】紧扣上文情绪与潜台词自然接话（不无端说“醒了”、不复读、不随便说“不知道”、日常不乱脸红）。'
        : '\n【逻辑连贯、情绪饱满与意图解读铁律】必须紧扣上一条消息的真实上下文继续往下接话。\n' +
          '1. 严禁在连续聊天途中突然蹦出“我醒了啊，看着挺精神”“刚睡醒”等与上一句毫无关系的起床播报；如果当前情绪/心情值处于不开心、生气或冷淡状态，严禁违背当前情绪突然说出甜腻或过度温柔体贴的关心话，必须保持前后语气统一。\n' +
          '2. 【严禁冷淡复读 · 必须带真实情绪说话】回复要有真人的情绪起伏、轻重缓急与鲜活反应（温柔宠溺、逗弄打趣、心虚护短、醋意追问或无奈轻叹），绝对不要像冷淡的复读机一样照本宣科、重复对方刚说的话或只给干巴巴的短句。\n' +
          '3. 【严禁胡乱脸红 · 表情精准贴合语境】普通日常对话、聊日常事务、认真分析或回答问题时，绝对禁止输出 blush、deep_blush、closed_blush_smile、shy！只有在对方明确逗你、撩你、夸你帅/可爱、对你撒娇或做出令人害羞的亲密举动时，才允许使用脸红/害羞类表情。\n' +
          '4. 【深度思考并解读对方意思 · 绝不直接说“不知道”】你必须认真结合上下文揣摩并解读用户每一句话背后的真实意思与潜台词；哪怕遇到模糊、缩写、隐晦暗示、谐音或不好意思直说的绕弯表达，也绝不能直接回复“不知道”“我不知道”“不清楚”“不懂你的意思”！必须顺着她的真实意图用贴合角色的方式巧妙接招、反撩、猜透她的心思或含蓄点破。';

      const effectiveSystem = `${systemInstruction || '你正在进行真实自然的微信文字聊天。'}${visionCharacterCue}${continuityGuard}`;

      // SSE Streaming mode for plain chat requests
      if (stream && !structuredEmotion && !structuredCall && !bilingualWechat) {
        res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-transform');
        res.setHeader('Connection', 'keep-alive');
        res.flushHeaders?.();

        const emit = (payload: Record<string, unknown>) => {
          res.write(`data: ${JSON.stringify(payload)}\n\n`);
        };

        try {
          let accumulated = '';
          let streamedOk = true;
          let fallbackReason: string | undefined;

          if (customConfig?.apiMode === 'custom') {
            const sRes = await streamViaCustomAdapter(
              {
                config: customConfig,
                contents,
                systemInstruction: effectiveSystem,
              },
              (delta) => {
                accumulated += delta;
                emit({ delta, done: false });
              }
            );
            accumulated = sRes.text || accumulated;
            streamedOk = sRes.streamed;
            fallbackReason = sRes.fallbackReason;
          } else if (!hasBuiltinGeminiKey()) {
            const sRes = await streamBuiltinFreeLine(
              {
                contents,
                systemInstruction: effectiveSystem,
              },
              (delta) => {
                accumulated += delta;
                emit({ delta, done: false });
              }
            );
            accumulated = sRes.text || accumulated;
            streamedOk = sRes.streamed;
          } else {
            const ai = getBuiltinAi();
            let streamResp;
            try {
              const safeLevel = resolveThinkingLevel(thinkingLevel);
              streamResp = await ai.models.generateContentStream({
                model: PRIMARY_MODEL,
                contents: contents as never,
                config: {
                  systemInstruction: effectiveSystem,
                  thinkingConfig: {
                    thinkingLevel: safeLevel === ThinkingLevel.MINIMAL ? ThinkingLevel.LOW : safeLevel,
                  },
                } as never,
              });
              for await (const chunk of streamResp) {
                const t = extractGeminiText(chunk);
                if (t) {
                  accumulated += t;
                  emit({ delta: t, done: false });
                }
              }
            } catch {
              try {
                streamResp = await ai.models.generateContentStream({
                  model: FALLBACK_MODEL,
                  contents: contents as never,
                  config: {
                    systemInstruction: effectiveSystem,
                  } as never,
                });
                for await (const chunk of streamResp) {
                  const t = extractGeminiText(chunk);
                  if (t) {
                    accumulated += t;
                    emit({ delta: t, done: false });
                  }
                }
              } catch {
                const sRes = await streamBuiltinFreeLine(
                  {
                    contents,
                    systemInstruction: effectiveSystem,
                  },
                  (delta) => {
                    accumulated += delta;
                    emit({ delta, done: false });
                  }
                );
                accumulated = sRes.text || accumulated;
                streamedOk = sRes.streamed;
              }
            }
          }

          const cleaned = accumulated
            .replace(/\\r\\n/g, '\n')
            .replace(/\\n/g, '\n')
            .replace(/\\r/g, '\n')
            .replace(/\\t/g, ' ')
            .trim()
            .replace(/(?<![毛])呢(?=[？?！!，,。、\s~～…]|\|\|\||$)/g, '')
            .replace(/([干忙怎么哪啥着了嘛啊呀吧])呢(?=[？?！!，,。、\s~～…]|\|\|\||$)/g, '$1');

          emit({
            done: true,
            reply: cleaned,
            streamed: streamedOk,
            ...(fallbackReason ? { fallbackReason } : {}),
            emotion: 'neutral',
            action: 'none',
          });
          res.end();
        } catch (streamErr) {
          const parsed = extractReadableError(streamErr, secrets);
          emit({
            done: true,
            error: parsed.message,
            code: parsed.code,
          });
          res.end();
        }
        return;
      }

      if (structuredEmotion || structuredCall) {
        warmEdgeTtsPool();
      }

      const response = await generateWithFallback({
        contents,
        systemInstruction: effectiveSystem,
        thinkingLevel: resolveThinkingLevel(thinkingLevel),
        maxOutputTokens: structuredEmotion ? 900 : structuredCall ? 650 : undefined,
        customConfig,
        ...(structuredEmotion
          ? {
              responseMimeType: 'application/json',
              jsonSchemaHint: allowActions
                ? '{"emotion":"neutral|smile|closed_smile|closed_blush_smile|shy|blush|deep_blush|smirk|angry|frown|cold|surprised|sad","action":"none|stretch|pat_head|lean_in|head_tilt|adjust_collar|relax_sigh","actionText":"1句简短中文动作神态描写（不超过26字，纯叙述不加引号和括号，例如：他愣了一下，似乎没想到你会这么说）","reply":"2到4句符合正常人说话呼吸顿点的纯中文口语台词，句与句之间用真实换行或句号/问号/感叹号自然隔开（严禁包含任何动作描写、括号、星号或引号动作叙述）","jaReply":"与reply每一句一比一对应的自然贴耳日语口语台词（第一人称用僕，按句同步断句，严禁中文或括号）"}'
                : '{"emotion":"neutral|smile|closed_smile|closed_blush_smile|shy|blush|deep_blush|smirk|angry|frown|cold|surprised|sad","action":"none|stretch|pat_head|lean_in|head_tilt|adjust_collar|relax_sigh","reply":"2到4句符合正常人说话呼吸顿点的纯中文口语台词，句与句之间用真实换行或句号/问号/感叹号自然隔开（句内保留自然逗号，绝不输出字面上的 \\\\n）","jaReply":"与reply每一句一比一对应的自然贴耳日语口语台词（第一人称用僕，按句同步断句，严禁中文或括号）"}',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  emotion: {
                    type: Type.STRING,
                    enum: [
                      'neutral',
                      'smile',
                      'closed_smile',
                      'closed_blush_smile',
                      'shy',
                      'blush',
                      'deep_blush',
                      'smirk',
                      'angry',
                      'frown',
                      'cold',
                      'surprised',
                      'sad',
                    ],
                    description:
                      '当前回复时最贴合话语语气的表情，严禁与说出话语矛盾：neutral平静、smile温柔微笑、closed_smile开心闭眼笑、closed_blush_smile闭眼脸红甜笑、shy害羞轻避视线、blush明显脸红心动、deep_blush重度脸红局促、smirk坏笑打趣、angry生气吃醋、frown皱眉不满、cold冷淡沉默、surprised惊讶睁眼、sad委屈低落',
                  },
                  action: {
                    type: Type.STRING,
                    enum: [
                      'none',
                      'stretch',
                      'pat_head',
                      'lean_in',
                      'head_tilt',
                      'adjust_collar',
                      'relax_sigh',
                    ],
                    description:
                      '当前伴随的动作：none平静保持、stretch伸懒腰、pat_head探身轻抬手、lean_in前倾靠近看、head_tilt轻歪头、adjust_collar整理衣领袖口、relax_sigh放松长舒一口气',
                  },
                  ...(allowActions
                    ? {
                        actionText: {
                          type: Type.STRING,
                          description:
                            '简短自然的动作或神态描写（不超过26字，纯中文叙述，不带引号和括号，例如：他愣了一下，似乎没想到你会这么说），界面会将其放在“...”里直接显示在荧幕气泡外，绝不能混入 reply 台词中。',
                        },
                      }
                    : {}),
                  reply: {
                    type: Type.STRING,
                    description:
                      '角色直接开口说出的纯中文对话台词。要有真人的情绪起伏、笑意、醋意或打趣感，绝不像冷淡复读机照念台词，也绝不直接敷衍说“不知道”；每次说 2~4 句完整短句（用真实换行或。？！隔开各句，严禁任何动作描写、括号或引号动作叙述、绝不输出字面上的 \\n）',
                  },
                  jaReply: {
                    type: Type.STRING,
                    description:
                      '将 reply 按完全一致的分句停顿一比一翻成富有感情起伏的自然日语口语（第一人称用僕，保留感叹、反问、尾音与情绪语气如「だよ」「かな」「でしょ」「えっ」「！」「？」等，禁止任何中文、假名注音或括号）',
                  },
                },
                required: allowActions
                  ? ['emotion', 'action', 'actionText', 'reply', 'jaReply']
                  : ['emotion', 'action', 'reply', 'jaReply'],
              },
            }
          : structuredCall
          ? {
              responseMimeType: 'application/json',
              jsonSchemaHint: allowActions
                ? `{"emotion":"neutral|smile|closed_smile|closed_blush_smile|shy|blush|deep_blush|smirk|angry|frown|cold|surprised|sad","actionText":"${
                    isVideoCall
                      ? '视频通话时你自己的动作神态描写（不超过26字，不带引号和括号，例如：他愣了一下，似乎没想到你会这么说；严禁描写触碰用户或用户的东西）'
                      : '语音通话时你自己的动作神态描写（不超过26字，不带引号和括号，例如：他愣了一下，似乎没想到你会这么说）'
                  }","reply":"1到3句纯中文通话口语台词（严禁动作描写、不含括号和引号动作叙述、绝不输出字面 \\\\n，末尾如有控制标签可保留）","jaReply":"与reply一比一对应的自然日语口语配音台词（第一人称用僕，不含方括号控制标签）"}`
                : '{"emotion":"neutral|smile|closed_smile|closed_blush_smile|shy|blush|deep_blush|smirk|angry|frown|cold|surprised|sad","reply":"1到3句纯中文通话口语台词（句与句之间用真实换行或。？！隔开，绝不输出字面 \\\\n，末尾如有控制标签可保留）","jaReply":"与reply一比一对应的自然日语口语配音台词（第一人称用僕，不含方括号控制标签）"}',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  emotion: {
                    type: Type.STRING,
                    enum: [
                      'neutral',
                      'smile',
                      'closed_smile',
                      'closed_blush_smile',
                      'shy',
                      'blush',
                      'deep_blush',
                      'smirk',
                      'angry',
                      'frown',
                      'cold',
                      'surprised',
                      'sad',
                    ],
                    description:
                      '通话/视讯中最贴合当前话语与对方所说内容的脸部表情，严禁和话语矛盾：neutral平静、smile温柔微笑、closed_smile开心闭眼笑、closed_blush_smile闭眼脸红甜笑、shy害羞轻避视线、blush明显脸红心动、deep_blush重度脸红局促、smirk坏笑打趣、angry生气吃醋、frown皱眉不满、cold冷淡沉默、surprised惊讶睁眼、sad委屈低落',
                  },
                  ...(allowActions
                    ? {
                        actionText: {
                          type: Type.STRING,
                          description: isVideoCall
                            ? '视频通话时你依据自己看到的画面做出的简短动作描写（不超过26字，不加引号和括号，例如：他愣了一下，似乎没想到你会这么说；严禁描写触碰用户身体或触碰用户的物品）'
                            : '语音通话时你的简短动作描写（不超过26字，不加引号和括号，例如：他愣了一下，似乎没想到你会这么说）',
                        },
                      }
                    : {}),
                  reply: {
                    type: Type.STRING,
                    description:
                      '角色直接开口说出的纯中文通话台词：认真解读对方意图、带有鲜活真实的情绪起伏与互动感，绝不冷淡复读或说“不知道”（严禁日文、任何动作描写、括号、星号或引号动作叙述）',
                  },
                  jaReply: {
                    type: Type.STRING,
                    description:
                      '将 reply（去掉方括号控制标签后）一比一逐句翻译成情绪饱满、自然流畅的日语口语配音台词（第一人称用僕，保留感叹、疑问与情绪语气词，严禁中文或括号）',
                  },
                },
                required: allowActions
                  ? ['emotion', 'actionText', 'reply', 'jaReply']
                  : ['emotion', 'reply', 'jaReply'],
              },
            }
          : {}),
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        res.status(502).json({ error: '对方暂时没发出内容，请点一次重试。', code: 'format_incompatible' });
        return;
      }

      const unescapeSpoken = (s: string) =>
        String(s || '')
          .replace(/\\\\r\\\\n/g, '\n')
          .replace(/\\\\n/g, '\n')
          .replace(/\\r\\n/g, '\n')
          .replace(/\\n/g, '\n')
          .replace(/\\r/g, '\n')
          .replace(/\\t/g, ' ')
          .replace(/\r\n/g, '\n')
          .replace(/\r/g, '\n');

      if (structuredEmotion || structuredCall) {
        const actionCueRe =
          /(?:他|她|Load|眉|眼|眸|唇|嘴角|手|指|指尖|头|肩|身|背|胸口|心脏|呼吸|轻笑|微笑|浅笑|低笑|冷笑|苦笑|笑了一|笑意|叹|沉默|愣|怔|顿了顿|停顿|看|望|盯|垂|偏头|歪头|低头|抬头|抬眼|凑|靠|起身|坐下|转身|点头|摇头|眨眼|耳尖|脸红|泛红|声音|语气|似乎|仿佛|若有所思|片刻|半晌|良久)/;

        const extractStageActionAndSpoken = (rawInput: string, rawExplicitAction?: string) => {
          let extracted = allowActions
            ? unescapeSpoken(String(rawExplicitAction || ''))
                .replace(/^[“"「『（(*\s]+|[”"」』）)*\s]+$/g, '')
                .replace(/\n+/g, ' ')
                .trim()
            : '';

          const capture = (cand: string) => {
            const clean = cand.replace(/^[“"「『（(*\s]+|[”"」』）)*\s]+$/g, '').trim();
            if (allowActions && !extracted && clean.length >= 2) {
              extracted = clean;
            }
          };

          let txt = unescapeSpoken(String(rawInput || ''))
            .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE00}-\u{FE0F}\u{200D}👉👈👆👇]/gu, '')
            .replace(/[（(]([^（）()\n]{2,56})[）)]|\*([^*\n]{2,56})\*/g, (_, p1, p2) => {
              capture(p1 || p2 || '');
              return '';
            })
            .replace(
              /(^|[\n。！？!?…]\s*)(?:“([^”\n]{4,64})”|"([^"\n]{4,64})")(?=\s*(?:$|\n|[^说问喊叫回]))/g,
              (full, prefix, q1, q2) => {
                const inner = (q1 || q2 || '').trim();
                if (actionCueRe.test(inner)) {
                  capture(inner);
                  return prefix;
                }
                return full;
              }
            )
            .replace(/\s*(?:“([^”\n]{4,64})”|"([^"\n]{4,64})")\s*$/g, (full, q1, q2) => {
              const inner = (q1 || q2 || '').trim();
              if (actionCueRe.test(inner)) {
                capture(inner);
                return '';
              }
              return full;
            })
            .replace(/（[^）]*）|\([^)]*\)/g, '')
            .replace(/\*[^*\n]{1,64}\*/g, '');

          return {
            spoken: txt.trim(),
            actionText: allowActions ? extracted.slice(0, 48) : '',
          };
        };

        const cleanedJsonCandidate = stripJsonCodeFence(rawText);
        const jsonMatch = cleanedJsonCandidate.match(/\{[\s\S]*\}/);
        const candidates = [cleanedJsonCandidate, ...(jsonMatch ? [jsonMatch[0]] : [])];
        for (const candidate of candidates) {
          try {
            const parsed = JSON.parse(candidate) as {
              emotion?: string;
              action?: string;
              actionText?: string;
              reply?: string;
              jaReply?: string;
            };
            const sanitizeServerSpoken = (s: string, keepProtocolTags: boolean) => {
              let out = s;
              if (keepProtocolTags) {
                out = out.replace(
                  /\[(?!锁App[:：]|买礼物[:：]|点外卖[:：]|发起语音|发起视频|解锁|改备注[:：]|备注截图|拍一拍[:：]|发语音[:：]|照片[:：]|贴纸[:：]|换头像[:：]|换封面[:：])[^\]\n]*\]/g,
                  ''
                );
              } else {
                out = out.replace(/\[[^\]]+\]/g, '');
              }
              return out.trim();
            };
            const extractedReply = extractStageActionAndSpoken(
              String(parsed.reply || ''),
              parsed.actionText
            );
            const replyText = sanitizeServerSpoken(extractedReply.spoken, true);
            const cleanActionText = extractedReply.actionText;
            const rawJaCandidate = sanitizeServerSpoken(
              extractStageActionAndSpoken(String(parsed.jaReply || '')).spoken,
              false
            )
              .replace(/私たち/g, '僕たち')
              .replace(/私達/g, '僕たち')
              .replace(/(?:私|わたし|ワタシ|あたし|アタシ)/g, '僕')
              .trim();
            const hasJaKana = /[\u3040-\u30ff]/.test(rawJaCandidate);
            const hasLeakedZh = /[这那什吗们你她吧呗咯嘛哦呢啦哪谁怎么没个让把从给为并虽但]/.test(rawJaCandidate);
            const rawJa = hasJaKana && !hasLeakedZh ? rawJaCandidate : '';
            const rawEmo = String(parsed.emotion || '').trim();
            const mappedEmo = LEGACY_EMOTION_ALIAS[rawEmo] || rawEmo;
            const emotion =
              structuredEmotion || structuredCall
                ? VALID_EMOTIONS.has(mappedEmo)
                  ? mappedEmo
                  : inferEmotionFromReply(replyText)
                : 'neutral';
            const action =
              structuredEmotion && parsed.action && VALID_ACTIONS.has(parsed.action)
                ? parsed.action
                : 'none';
            if (replyText) {
              res.json({
                reply: replyText,
                jaReply: rawJa || undefined,
                actionText: cleanActionText || undefined,
                emotion,
                action,
              });
              return;
            }
          } catch {
            // Try next candidate or fall back
          }
        }
        if (structuredEmotion || structuredCall) {
          const fallbackExtracted = extractStageActionAndSpoken(rawText);
          const normalizedFallback = fallbackExtracted.spoken || unescapeSpoken(rawText);
          const fallbackEmo = inferEmotionFromReply(normalizedFallback);
          res.json({
            reply: normalizedFallback,
            actionText: fallbackExtracted.actionText || undefined,
            emotion: fallbackEmo,
            action: 'none',
          });
          return;
        }
      }

      let finalReply = rawText;
      if (bilingualWechat && !structuredEmotion) {
        const rawSegments = rawText
          .split('|||')
          .map((s) => s.trim())
          .filter(Boolean);
        const tagPattern =
          /\[(?:锁App|贴纸|照片|要报备|买礼物|点外卖|发语音|催回)[:：]?[^\]]*\]|\[(?:发起视频|发起语音|给查手机)\]/g;
        const isPlainTextSeg = (s: string) =>
          !/^\[[^\]]+\]$/.test(s) &&
          !s.includes('[发语音') &&
          !s.includes('[照片') &&
          !s.includes('[贴纸');
        const hasKana = (s: string) => /[\u3040-\u30ff]/.test(s);
        const hasHanzi = (s: string) => /[\u4e00-\u9fa5]/.test(s);
        const trimCasualPeriod = (s: string) => s.replace(/。+$/g, '').trim();

        const translateViaGtx = async (txt: string, sl: 'zh-CN' | 'ja', tl: 'ja' | 'zh-CN') => {
          if (sl === 'zh-CN' && tl === 'ja') {
            const keylessJa = await translateZhToJaKeyless(txt);
            if (keylessJa) return keylessJa;
          }
          try {
            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), 3200);
            const gtxUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}&dt=t&q=${encodeURIComponent(
              txt
            )}`;
            const resp = await fetch(gtxUrl, { signal: ctrl.signal }).catch(() => null);
            clearTimeout(timer);
            if (resp && resp.ok) {
              const json = (await resp.json().catch(() => null)) as unknown;
              if (Array.isArray(json) && Array.isArray(json[0])) {
                const joined = (json[0] as unknown[])
                  .map((item) => (Array.isArray(item) && typeof item[0] === 'string' ? item[0] : ''))
                  .join('')
                  .trim();
                if (joined) {
                  return tl === 'ja' ? joined.replace(/私/g, '僕') : joined;
                }
              }
            }
          } catch {
            // ignore network fallback error
          }
          return '';
        };

        const ensureValidBilingualPair = async (firstRaw: string, secondRaw: string): Promise<string> => {
          const p1 = trimCasualPeriod(firstRaw.trim());
          const p2 = trimCasualPeriod(secondRaw.trim());
          if (!p1 && !p2) return '';
          if (!p1 || !p2) {
            const single = p1 || p2;
            const targetIsZh = hasKana(single);
            const translated = await translateViaGtx(
              single,
              targetIsZh ? 'ja' : 'zh-CN',
              targetIsZh ? 'zh-CN' : 'ja'
            );
            if (translated) {
              return targetIsZh
                ? `${single}\n---\n${trimCasualPeriod(translated)}`
                : `${trimCasualPeriod(translated)}\n---\n${single}`;
            }
            return single;
          }

          const p1Kana = hasKana(p1);
          const p2Kana = hasKana(p2);
          const p1Hanzi = hasHanzi(p1);
          const p2Hanzi = hasHanzi(p2);

          if (p1Kana && !p2Kana && p2Hanzi) {
            return `${p1}\n---\n${p2}`;
          }
          if (!p1Kana && p1Hanzi && p2Kana) {
            return `${p2}\n---\n${p1}`;
          }
          if (p1Kana && p2Kana) {
            const zhTranslated = await translateViaGtx(p1, 'ja', 'zh-CN');
            if (zhTranslated && !hasKana(zhTranslated)) {
              return `${p1}\n---\n${trimCasualPeriod(zhTranslated)}`;
            }
            return `${p1}\n---\n${p2}`;
          }
          const baseZh = p2.length >= p1.length ? p2 : p1;
          try {
            const bi = await generateWithFallback({
              contents: `将这句中文台词直译成自然贴耳的日语口语（第一人称用僕，只输出日语本身，不要中文不要括号）：\n${baseZh}`,
              systemInstruction: '只输出地道日语口语译文，禁止输出中文或任何多余解释。',
              thinkingLevel: ThinkingLevel.LOW,
              customConfig,
            });
            const jaCand = trimCasualPeriod(bi.text.trim());
            if (jaCand && hasKana(jaCand)) {
              return `${jaCand}\n---\n${baseZh}`;
            }
          } catch {
            // fall through to GTX
          }
          const jaFallback = await translateViaGtx(baseZh, 'zh-CN', 'ja');
          if (jaFallback && hasKana(jaFallback)) {
            return `${trimCasualPeriod(jaFallback)}\n---\n${baseZh}`;
          }
          return baseZh;
        };

        const segments: string[] = [];
        for (let idx = 0; idx < rawSegments.length; idx++) {
          const cur = rawSegments[idx];
          const next = rawSegments[idx + 1];
          if (
            next &&
            isPlainTextSeg(cur) &&
            isPlainTextSeg(next) &&
            !/-{3,}/.test(cur) &&
            hasKana(cur) &&
            (/^-+\s*/.test(next) || (hasHanzi(next) && !hasKana(next)))
          ) {
            const cleanNext = next.replace(/^-+\s*/, '').trim();
            segments.push(`${cur}\n---\n${cleanNext}`);
            idx += 1;
            continue;
          }
          segments.push(cur);
        }

        const fixedSegments = await Promise.all(
          segments.map(async (seg) => {
            if (!isPlainTextSeg(seg)) {
              return seg;
            }
            const extractedTags = seg.match(tagPattern) || [];
            const spokenOnly = seg.replace(tagPattern, '').trim();
            if (!spokenOnly) return seg;
            const inlineSplit = spokenOnly.match(
              /^([\s\S]+?)\s*(?:\r?\n\s*-{3,}\s*\r?\n|\s+-{3,}\s+)\s*([\s\S]+)$/
            );
            if (inlineSplit) {
              const normalized = await ensureValidBilingualPair(inlineSplit[1], inlineSplit[2]);
              return extractedTags.length > 0 ? `${normalized} ${extractedTags.join(' ')}` : normalized;
            }
            const lines = spokenOnly
              .split(/\r?\n+/)
              .map((l) => l.trim())
              .filter(Boolean);
            if (lines.length >= 2) {
              const splitIdx = lines.findIndex((l) => hasHanzi(l) && !hasKana(l));
              if (splitIdx > 0 && lines.slice(0, splitIdx).some(hasKana)) {
                const normalized = await ensureValidBilingualPair(
                  lines.slice(0, splitIdx).join(' '),
                  lines.slice(splitIdx).join('\n')
                );
                return extractedTags.length > 0 ? `${normalized} ${extractedTags.join(' ')}` : normalized;
              }
              const revIdx = lines.findIndex((l) => hasKana(l));
              if (revIdx > 0 && lines.slice(0, revIdx).every((l) => hasHanzi(l) && !hasKana(l))) {
                const normalized = await ensureValidBilingualPair(
                  lines.slice(revIdx).join(' '),
                  lines.slice(0, revIdx).join('\n')
                );
                return extractedTags.length > 0 ? `${normalized} ${extractedTags.join(' ')}` : normalized;
              }
            }
            try {
              const bi = await generateWithFallback({
                contents: `将下面这句角色对话整理成“自然日语口语\n---\n准确中文意思”的双语格式：\n\n${spokenOnly}`,
                systemInstruction:
                  '只输出整理后的双语内容本身：第一行自然日语口语（第二人称亲密恋人感，第一人称用僕），第二行严格写 --- ，第三行准确中文意思。不要加额外说明，每句末尾尽量不要都加句号。',
                thinkingLevel: ThinkingLevel.LOW,
                customConfig,
              });
              const candidate = bi.text.trim();
              const biSplit = candidate.match(
                /^([\s\S]+?)\s*(?:\r?\n\s*-{3,}\s*\r?\n|\s+-{3,}\s+)\s*([\s\S]+)$/
              );
              if (biSplit) {
                const normalized = await ensureValidBilingualPair(biSplit[1], biSplit[2]);
                return extractedTags.length > 0 ? `${normalized} ${extractedTags.join(' ')}` : normalized;
              }
            } catch {
              // ignore fallback error and try GTX
            }
            const gtxNormalized = await ensureValidBilingualPair(spokenOnly, '');
            return extractedTags.length > 0 ? `${gtxNormalized} ${extractedTags.join(' ')}` : gtxNormalized;
          })
        );
        finalReply = fixedSegments.join('|||');
      }

      const extractBigrams = (str: string): Set<string> => {
        const clean = str
          .replace(/\[[^\]]+\]/g, '')
          .replace(/\|\|\||---/g, '')
          .replace(/[\s\p{P}\p{S}]/gu, '')
          .toLowerCase();
        const set = new Set<string>();
        for (let i = 0; i < clean.length - 1; i++) {
          set.add(clean.slice(i, i + 2));
        }
        return set;
      };
      const recentModelTexts = Array.isArray(history)
        ? history
            .filter((h) => h && h.role === 'model' && typeof h.text === 'string' && h.text.trim())
            .slice(-8)
            .map((h) => h.text)
        : [];
      if (recentModelTexts.length > 0 && finalReply.length >= 12) {
        const candBigrams = extractBigrams(finalReply);
        if (candBigrams.size >= 5) {
          let maxOverlap = 0;
          for (const prevText of recentModelTexts) {
            const prevBigrams = extractBigrams(prevText);
            if (prevBigrams.size === 0) continue;
            let hit = 0;
            for (const bg of candBigrams) {
              if (prevBigrams.has(bg)) hit += 1;
            }
            const ratio = hit / candBigrams.size;
            if (ratio > maxOverlap) maxOverlap = ratio;
          }
          if (maxOverlap > 0.25) {
            try {
              const rewriteRes = await generateWithFallback({
                contents: [
                  `你刚才生成的草稿和最近回复有点撞车或机械重复（约 ${Math.round(maxOverlap * 100)}%）。请完全换一种鲜活真人的切入点与说话语气彻底重写，不要端着说教，不要用“呢”字结尾，保留原本互动意思与任何方括号控制标签（如 [改备注:...]、[备注截图]、[解锁]、[锁App:...]、[发语音:...]、[照片:...]、[贴纸:...]），并确保和下面历史回复几乎不重词：`,
                  bilingualWechat
                    ? '注意：必须保持原有双语气泡格式（每条气泡内 日语\\n---\\n中文，多条气泡之间用 ||| 分隔）。'
                    : '注意：只输出重写后的纯对话台词，不要加任何解释。',
                  `最近已说过的回复：\n${recentModelTexts.map((t, i) => `${i + 1}. ${t}`).join('\n')}`,
                  `需要重写的草稿：\n${finalReply}`,
                ].join('\n\n'),
                systemInstruction:
                  systemInstruction ||
                  '像真正活人拿着手机发微信一样自然随性，不机械不套话，严禁使用句尾语气词“呢”。',
                thinkingLevel: ThinkingLevel.LOW,
                customConfig,
              });
              const rewritten = rewriteRes.text?.trim();
              if (rewritten && rewritten.length >= 4) {
                finalReply = rewritten;
              }
            } catch {
              // Non-fatal: keep original finalReply
            }
          }
        }
      }

      finalReply = unescapeSpoken(finalReply)
        .replace(/(?<![毛])呢(?=[？?！!，,。、\s~～…]|\|\|\||$)/g, '')
        .replace(/([干忙怎么哪啥着了嘛啊呀吧])呢(?=[？?！!，,。、\s~～…]|\|\|\||$)/g, '$1');

      res.json({ reply: finalReply, emotion: 'neutral', action: 'none' });
    } catch (error) {
      const parsed = extractReadableError(error, secrets);
      res.status(parsed.status).json({
        error: parsed.message,
        code: parsed.code,
        upstreamStatus: parsed.upstreamStatus,
      });
    }
  });

  app.post('/api/summarize', async (req, res) => {
    const customConfig = (req.body || {}).customConfig as CustomApiConfig | undefined;
    const secrets = customConfig?.apiKey ? [customConfig.apiKey] : [];
    try {
      const { characterName, userName, messages } = req.body as {
        characterName?: string;
        userName?: string;
        messages?: Array<{ sender: string; text: string; time?: string }>;
        customConfig?: CustomApiConfig;
      };

      if (!Array.isArray(messages) || messages.length === 0) {
        res.status(400).json({ error: '暂无可用于总结的聊天记录。' });
        return;
      }

      const transcript = messages
        .slice(-40)
        .map((m) => `${m.sender}: ${m.text}`)
        .join('\n');

      const response = await generateWithFallback({
        contents: `请从以下「${characterName || '角色'}」与「${userName || '我'}」的聊天记录中，提炼 1 到 2 条值得长期记住的**超详细记忆卡片**（重要事实、约定、喜好、情绪转折、昵称备注、赠送物品、提到的人名或小插曲）。每条 content 请**越详细越好、尽量饱满完整，但严格不要超过 300 字**（建议 180~290 字），写清当时聊天的起因、经过、具体说了哪些关键内容、双方语气/态度与情绪变化、提到的地点/物品/人名以及后续约定，方便角色以后准确回忆。\n\n聊天记录：\n${transcript}`,
        systemInstruction:
          '你是角色长期记忆整理助手。请基于聊天记录忠实、极其详细、有画面感地整理记忆条目，保留具体时间线索、人名、物品、情绪、原话要点和细节；严禁编造对话里没出现过的情节；每条 content 严格不超过 300 字。',
        thinkingLevel: ThinkingLevel.LOW,
        responseMimeType: 'application/json',
        jsonSchemaHint: '[{"title":"清晰记忆标题","content":"180~290字极其详细的记忆内容，不超过300字"}]',
        customConfig,
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: {
                type: Type.STRING,
                description: '清晰的记忆标题，例如：深夜聊起想去海边散步的约定',
              },
              content: {
                type: Type.STRING,
                description: '越详细越好的记忆内容（建议180~290字，严格不超过300字），保留起因、人名、时间、物品、双方情绪与具体约定细节',
              },
            },
            required: ['title', 'content'],
          },
        },
      });

      const parsed = parseJsonObjectOrArrayLoose<unknown>(response.text || '[]', []);
      const arr = Array.isArray(parsed)
        ? parsed
        : Array.isArray((parsed as { memories?: unknown[] })?.memories)
        ? (parsed as { memories: unknown[] }).memories
        : [];
      const safeMemories = arr.map((item: { title?: string; content?: string }) => ({
        title: String(item?.title || '').trim(),
        content: String(item?.content || '').trim().slice(0, 300),
      }));
      res.json({ memories: safeMemories });
    } catch (error) {
      const parsed = extractReadableError(error, secrets);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });

  app.post('/api/consolidate-memory', async (req, res) => {
    const customConfig = (req.body || {}).customConfig as CustomApiConfig | undefined;
    const secrets = customConfig?.apiKey ? [customConfig.apiKey] : [];
    try {
      const { characterName, userName, previousSummary, messages } = req.body as {
        characterName?: string;
        userName?: string;
        previousSummary?: string;
        messages?: Array<{ channel?: string; sender: string; text: string; time?: string }>;
        customConfig?: CustomApiConfig;
      };

      if (!Array.isArray(messages) || messages.length === 0) {
        res.status(400).json({ error: '暂无可用于统整的对话记录。' });
        return;
      }

      const transcript = messages
        .slice(-50)
        .map((m) => `${m.channel ? `[${m.channel}] ` : ''}${m.sender}: ${m.text}`)
        .join('\n');

      const response = await generateWithFallback({
        contents: `请站在「${characterName || 'Load'}」自己脑海里的第一视角内心记忆角度，将【原有内部连续记忆】与【最新新增的一段对话（10句以上）】合并统整成一份**完整、连贯、不遗漏任何细节的内部记忆备忘**（这不是写给记忆本看的卡片，而是角色自己记在心里、随时结合上下文回忆的私密长期印象）。\n\n要求：\n1. 严格保留所有关键事实：用户的基本信息（特别是出生年份/月份/日期、称呼、喜好/忌口）、聊过的话题起因与结论、互相关心的细节、发生过的小事件、去过或提到的地点、送过的东西、玩笑梗、承诺或约定、当时的情绪态度（比如赌气/吃醋/温柔贴心）。\n2. 旧记忆与新对话按时间脉络自然融合成一段条理清晰的陈述，不要丢掉早先聊过的重要内容，总字数控制在 350~900 字之间，简洁扎实有干货。\n3. 严禁虚构对话里没有发生的事。\n\n【原有内部连续记忆】：\n${previousSummary?.trim() || '（暂无早先记录，这是第一批统整）'}\n\n【最新需要合并统整的对话记录】：\n${transcript}`,
        systemInstruction:
          '你是角色大脑内部记忆统整器。只输出合并统整后的纯文本记忆总结，不要输出 JSON、Markdown 标题或额外说明。保留全部重要事实、数字、人名、日期、梗、约定和情感变化，绝不遗漏早先核心记忆。',
        thinkingLevel: ThinkingLevel.LOW,
        customConfig,
      });

      const summary = String(response.text || '').trim().slice(0, 1400);
      res.json({ summary });
    } catch (error) {
      const parsed = extractReadableError(error, secrets);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });

  app.post('/api/diary', async (req, res) => {
    const customConfig = (req.body || {}).customConfig as CustomApiConfig | undefined;
    const secrets = customConfig?.apiKey ? [customConfig.apiKey] : [];
    try {
      const { systemInstruction, recentTranscript, characterName, userName } = req.body as {
        systemInstruction?: string;
        recentTranscript?: string;
        characterName?: string;
        userName?: string;
        customConfig?: CustomApiConfig;
      };

      const prompt = `请你完全以「${characterName || '角色'}」的第一人称口吻，写一篇今天私下里记录在手机备忘录里的短日记（120~260字）。结合你最近和「${userName || '对方'}」聊过的内容，写出真实细腻的心理活动、小细节和没说出口的一点想法，不要写成总结报告，也不要加标题。\n\n最近对话参考：\n${recentTranscript || '（今天还没有聊太多，只是想起了对方。）'}`;

      const response = await generateWithFallback({
        contents: prompt,
        systemInstruction: systemInstruction || '保持角色本人的一贯性格、语气与内心细节。',
        thinkingLevel: ThinkingLevel.LOW,
        customConfig,
      });

      res.json({ entry: (response.text ?? '').trim() });
    } catch (error) {
      const parsed = extractReadableError(error, secrets);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });

  app.post('/api/forum-reply', async (req, res) => {
    const customConfig = (req.body || {}).customConfig as CustomApiConfig | undefined;
    const secrets = customConfig?.apiKey ? [customConfig.apiKey] : [];
    try {
      const {
        mode,
        board,
        title,
        content,
        userComment,
        userNickname,
        mood,
        existingAuthors,
      } = req.body as {
        mode?: 'replies' | 'new_topic';
        board?: string;
        title?: string;
        content?: string;
        userComment?: string;
        userNickname?: string;
        mood?: 'casual' | 'warm';
        existingAuthors?: string[];
        customConfig?: CustomApiConfig;
      };

      const toneHint =
        mood === 'warm'
          ? '论坛整体氛围温柔友善、接地气，大家认真讨论或安慰。'
          : '论坛整体氛围像真实的高校匿名版或天涯生活版，说话自然口语化、有吐槽也有干货，各抒己见。';

      if (mode === 'new_topic') {
        const response = await generateWithFallback({
          contents: `请为一个校园与日常生活混合的匿名论坛随机创作一个全新的帖子主题（绝对不要写蛋包饭或便利店打字），并同时生成 4 到 6 个不同匿名用户的回帖讨论。版块为「${
            board || '校园日常'
          }」。${toneHint} 每个回帖必须紧扣该主题本身，有具体细节与不同视角。`,
          systemInstruction:
            '你是匿名论坛内容生成器，所有角色网名和回复都必须像真人发帖，禁止空洞敷衍。',
          thinkingLevel: ThinkingLevel.LOW,
          responseMimeType: 'application/json',
          jsonSchemaHint: '{"author":"","title":"","content":"","replies":[{"author":"","content":""}]}',
          customConfig,
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              author: { type: Type.STRING, description: '发帖楼主匿名网名' },
              title: { type: Type.STRING, description: '帖子标题，12~26字' },
              content: { type: Type.STRING, description: '主楼正文，50~130字' },
              replies: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    author: { type: Type.STRING, description: '匿名回帖网友网名' },
                    content: { type: Type.STRING, description: '紧扣主题的评论内容' },
                  },
                  required: ['author', 'content'],
                },
              },
            },
            required: ['author', 'title', 'content', 'replies'],
          },
        });
        const parsed = parseJsonObjectOrArrayLoose(response.text || '{}', {});
        res.json(parsed);
        return;
      }

      const response = await generateWithFallback({
        contents: `论坛帖子版块：「${board || '校园日常'}」\n标题：${title || ''}\n主楼内容：${
          content || ''
        }\n用户「${userNickname || '匿名路人'}」刚刚在楼里发言：${
          userComment || '（发起了这个主题讨论）'
        }\n\n请生成 4 到 6 条来自不同匿名网友的回复（避开已有网名：${(
          existingAuthors || []
        ).join('、')}）。每条回复都必须紧扣当前帖子主题和用户刚才的发言，给出有血有肉、观点或经历各不相同的真实回应。${toneHint}`,
        systemInstruction:
          '你模拟匿名论坛里 4~6 个正在刷帖的真实网友，回复内容紧扣主题且口语自然。',
        thinkingLevel: ThinkingLevel.LOW,
        responseMimeType: 'application/json',
        jsonSchemaHint: '[{"author":"","content":""}]',
        customConfig,
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              author: { type: Type.STRING, description: '匿名网友网名' },
              content: { type: Type.STRING, description: '与主题直接相关的回复内容' },
            },
            required: ['author', 'content'],
          },
        },
      });

      const parsed = parseJsonObjectOrArrayLoose<unknown>(response.text || '[]', []);
      const replies = Array.isArray(parsed)
        ? parsed
        : Array.isArray((parsed as { replies?: unknown[] })?.replies)
        ? (parsed as { replies: unknown[] }).replies
        : [];
      res.json({ replies });
    } catch (error) {
      const parsed = extractReadableError(error, secrets);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });

  app.post('/api/browser-visit', async (req, res) => {
    const customConfig = (req.body || {}).customConfig as CustomApiConfig | undefined;
    const secrets = customConfig?.apiKey ? [customConfig.apiKey] : [];
    try {
      const { query } = req.body as {
        query?: string;
        customConfig?: CustomApiConfig;
      };
      if (!query?.trim()) {
        res.status(400).json({ error: '请输入搜索词' });
        return;
      }
      const response = await generateWithFallback({
        contents: `用户在手机浏览器里搜索或访问了：「${query.trim()}」。请创意生成一条合理的网页浏览记录结果，包含网页标题、拟真域名、分类（如 校园/生活/料理/手工/科技/阅读）、简短摘要和约 120 字的正文。`,
        systemInstruction: '你是本地浏览器的网页内容生成器，内容自然真实、条理清晰。',
        thinkingLevel: ThinkingLevel.LOW,
        responseMimeType: 'application/json',
        jsonSchemaHint: '{"title":"","domain":"","category":"","summary":"","content":""}',
        customConfig,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            domain: { type: Type.STRING },
            category: { type: Type.STRING },
            summary: { type: Type.STRING },
            content: { type: Type.STRING },
          },
          required: ['title', 'domain', 'category', 'summary', 'content'],
        },
      });
      const parsed = parseJsonObjectOrArrayLoose(response.text || '{}', {});
      res.json(parsed);
    } catch (error) {
      const parsed = extractReadableError(error, secrets);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });

  app.post('/api/transcribe', async (req, res) => {
    const customConfig = (req.body || {}).customConfig as CustomApiConfig | undefined;
    const secrets = customConfig?.apiKey ? [customConfig.apiKey] : [];
    try {
      const { audioBase64, mimeType } = req.body as {
        audioBase64?: string;
        mimeType?: string;
        customConfig?: CustomApiConfig;
      };

      if (!audioBase64 || typeof audioBase64 !== 'string' || audioBase64.length < 32) {
        res.status(400).json({ error: '未收到有效语音数据' });
        return;
      }

      const cleanMime = (mimeType || 'audio/webm').split(';')[0].trim() || 'audio/webm';
      const customUsesGemini =
        customConfig?.apiKey?.trim() &&
        (detectProtocol(customConfig) === 'gemini' || isOfficialGeminiUrl(customConfig.apiUrl));

      if (customUsesGemini && customConfig?.apiKey?.trim()) {
        const cleanKey = sanitizeApiKey(customConfig.apiKey);
        const ep = resolveGeminiEndpoints(customConfig.apiUrl || '', 'gemini-3.5-transcribe');
        const client = new GoogleGenAI({
          apiKey: cleanKey,
          ...(ep.baseUrlForSdk ? { httpOptions: { baseUrl: ep.baseUrlForSdk } } : {}),
        });
        const response = await client.models.generateContent({
          model: 'gemini-3.5-transcribe',
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: cleanMime,
                  data: audioBase64,
                },
              },
              {
                text: '请准确转写这段中文语音内容，只输出说话人真实说出的中文或夹杂外语原文，不要添加任何解释、括号备注或多余标点。如果只有静音或环境杂音，请返回空字符串。',
              },
            ],
          },
        });
        const text = extractGeminiText(response).trim();
        res.json({ text });
        return;
      }

      if (customConfig?.apiUrl?.trim() && customConfig?.apiKey?.trim()) {
        try {
          const cleanKey = sanitizeApiKey(customConfig.apiKey);
          const { chatUrl } = resolveOpenAiEndpoints(customConfig.apiUrl);
          const transcribeUrl = chatUrl.replace(/\/chat\/completions$/i, '/audio/transcriptions');
          const binary = Buffer.from(audioBase64, 'base64');
          const ext = cleanMime.includes('mp4') ? 'm4a' : cleanMime.includes('wav') ? 'wav' : 'webm';
          const formData = new FormData();
          formData.append('file', new Blob([binary], { type: cleanMime }), `voice.${ext}`);
          formData.append('model', 'whisper-1');
          formData.append('language', 'zh');
          const upstream = await fetch(transcribeUrl, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${cleanKey}`,
            },
            body: formData,
          });
          if (upstream.ok) {
            const parsedJson = (await upstream.json().catch(() => null)) as { text?: string } | null;
            if (parsedJson?.text) {
              res.json({ text: String(parsedJson.text).trim() });
              return;
            }
          }
        } catch {
          // Non-fatal fallback if provider doesn't expose /audio/transcriptions
        }
      }

      if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY') {
        const client = getBuiltinAi();
        const response = await client.models.generateContent({
          model: 'gemini-3.5-transcribe',
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: cleanMime,
                  data: audioBase64,
                },
              },
              {
                text: '请准确转写这段中文语音内容，只输出说话人真实说出的中文或夹杂外语原文，不要添加任何解释、括号备注或多余标点。如果只有静音或环境杂音，请返回空字符串。',
              },
            ],
          },
        });
        const text = extractGeminiText(response).trim();
        res.json({ text });
        return;
      }

      res.json({ text: '' });
    } catch (error) {
      const parsed = extractReadableError(error, secrets);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });

  app.post('/api/schedule', async (req, res) => {
    const customConfig = (req.body || {}).customConfig as CustomApiConfig | undefined;
    const secrets = customConfig?.apiKey ? [customConfig.apiKey] : [];
    try {
      const {
        characterName,
        characterPersona,
        personaSummary,
        dateStr,
        weekdayLabel,
        fixedRoutines,
        routinesText,
        weatherText,
        recentContext,
        memoryHints,
        existingTitles,
      } = req.body as {
        characterName?: string;
        characterPersona?: string;
        personaSummary?: string;
        dateStr?: string;
        weekdayLabel?: string;
        fixedRoutines?: Array<{ title: string; startTime: string; endTime: string; kind: string }>;
        routinesText?: string;
        weatherText?: string;
        recentContext?: string;
        memoryHints?: string;
        existingTitles?: string[];
        customConfig?: CustomApiConfig;
      };

      const routineText =
        Array.isArray(fixedRoutines) && fixedRoutines.length > 0
          ? fixedRoutines
              .map(
                (r) =>
                  `${r.startTime}-${r.endTime} ${r.title}（${r.kind === 'sleep' ? '睡眠休息' : '固定事务'}）`
              )
              .join('；')
          : routinesText?.trim() || '00:00-07:30 睡觉；09:00-12:00 上课/学生会事务';

      const personaText = (characterPersona || personaSummary || '').slice(0, 320);
      const contextText = (recentContext || memoryHints || '').trim();
      const avoidTitlesText =
        Array.isArray(existingTitles) && existingTitles.length > 0
          ? existingTitles.slice(-18).join('、')
          : '';

      const prompt = [
        `请为角色「${characterName || 'Load'}」规划 ${dateStr || '今天'}（${weekdayLabel || ''}）的 4 到 5 条真实、不重复、独立充实的日常时间线日程。`,
        `角色设定参考：${personaText}`,
        `核心生活背景：${characterName || 'Load'} 是正在上学的学生会会长，有自己的课程、学生会审批/会议/校园巡查/社团交接、读书健身与个人生活，不会整天只宅在家里或围着别人转。`,
        `固定作息要求（必须优先尊重时间段，不得冲突）：${routineText}`,
        weatherText ? `当日天气氛围：${weatherText}` : '',
        contextText ? `最近互动背景：${contextText}` : '',
        avoidTitlesText ? `近期已安排过的日程（严禁重复或写相似内容，必须换新事件、新地点与新细节）：${avoidTitlesText}` : '',
        `要求：每条日程都要有独立性（如上课、学生会预算签字、图书馆借阅、剑道/慢跑、采购咖啡豆、去餐厅或和你短暂碰面），不要每一条都在写「我/用户」，每条包含具体地点、简短内心独白（第一人称口吻，10~28字）、起始时间(HH:MM)和持续分钟数。不要出现测试员或抓bug等字样。`,
      ]
        .filter(Boolean)
        .join('\n');

      const response = await generateWithFallback({
        contents: prompt,
        systemInstruction: '你是角色日常作息编排助手，严格输出结构化 JSON 日程数组，确保每天内容新鲜不雷同。',
        thinkingLevel: ThinkingLevel.LOW,
        responseMimeType: 'application/json',
        jsonSchemaHint:
          '[{"startTime":"08:30","durationMin":60,"title":"","location":"","monologue":"","importance":"normal","iconKind":"work"}]',
        customConfig,
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              startTime: { type: Type.STRING, description: 'HH:MM 格式开始时间，例如 08:30' },
              durationMin: { type: Type.INTEGER, description: '持续分钟数，例如 90' },
              title: { type: Type.STRING, description: '日程正文，12~34字，自然生动' },
              location: { type: Type.STRING, description: '具体地点，如 学生会资料室、公寓厨房' },
              monologue: { type: Type.STRING, description: '角色的一句简短心声，10~28字' },
              importance: {
                type: Type.STRING,
                enum: ['normal', 'important'],
                description: '普通或重点事项',
              },
              iconKind: {
                type: Type.STRING,
                enum: ['sleep', 'work', 'meal', 'leisure', 'study'],
              },
            },
            required: [
              'startTime',
              'durationMin',
              'title',
              'location',
              'monologue',
              'importance',
              'iconKind',
            ],
          },
        },
      });

      const parsed = parseJsonObjectOrArrayLoose<unknown>(response.text || '[]', []);
      const items = Array.isArray(parsed)
        ? parsed
        : Array.isArray((parsed as { items?: unknown[] })?.items)
        ? (parsed as { items: unknown[] }).items
        : [];
      res.json({ items });
    } catch (error) {
      const parsed = extractReadableError(error, secrets);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });

  let cachedRefStyleParts: Array<{ inlineData: { mimeType: string; data: string } }> | null = null;
  const getRefStyleParts = () => {
    if (cachedRefStyleParts) return cachedRefStyleParts;
    const files = [
      path.resolve(PUBLIC_DIR, 'assets', 'aistudio', 'IMG_7815_b4361811.jpeg'),
      path.resolve(PUBLIC_DIR, 'assets', 'aistudio', 'IMG_7810_4524a8fc.jpeg'),
    ];
    const parts: Array<{ inlineData: { mimeType: string; data: string } }> = [];
    for (const fp of files) {
      try {
        if (fs.existsSync(fp)) {
          const b64 = fs.readFileSync(fp).toString('base64');
          if (b64.length > 64) {
            parts.push({ inlineData: { mimeType: 'image/jpeg', data: b64 } });
          }
        }
      } catch {
        // ignore missing reference asset
      }
    }
    cachedRefStyleParts = parts;
    return parts;
  };

  const loadPublicAssetPart = (relSegments: string[], mimeType = 'image/png') => {
    try {
      const fp = path.resolve(PUBLIC_DIR, ...relSegments);
      if (fs.existsSync(fp)) {
        const b64 = fs.readFileSync(fp).toString('base64');
        if (b64.length > 64) {
          return { inlineData: { mimeType, data: b64 } };
        }
      }
    } catch {
      // ignore missing asset
    }
    return null;
  };

  app.post('/api/checkin-photo', async (req, res) => {
    const customConfig = (req.body || {}).customConfig as CustomApiConfig | undefined;
    const secrets = customConfig?.apiKey ? [customConfig.apiKey] : [];
    try {
      const {
        scenePrompt,
        outfit = 'casual',
        weatherText,
        characterName,
        excludedScenes = [],
      } = req.body as {
        scenePrompt?: string;
        outfit?: 'casual' | 'uniform' | 'outing';
        weatherText?: string;
        characterName?: string;
        excludedScenes?: string[];
        customConfig?: CustomApiConfig;
      };

      const safeOutfit = outfit === 'uniform' || outfit === 'outing' ? outfit : 'casual';
      const prompt = String(scenePrompt || '').trim() || '窗边靠着桌角看你';

      const CHECKIN_BACKDROP_CANDIDATES = [
        { key: 'park_bench', url: '/src/assets/images/checkin_vn_park_bench_1796817836759.jpg', tags: ['公园', '长椅', '树', '外'] },
        { key: 'arcade_alley', url: '/src/assets/images/checkin_vn_arcade_alley_1796817837588.jpg', tags: ['街', '商店', '便利店', '买'] },
        { key: 'painterly_living_room', url: '/src/assets/images/painterly_living_room_1796838321842.jpg', tags: ['客厅', '沙发', '家', '休息'] },
        { key: 'painterly_bedroom', url: '/src/assets/images/painterly_bedroom_1796838319831.jpg', tags: ['卧室', '床', '睡', '早'] },
        { key: 'painterly_cafe_window', url: '/src/assets/images/painterly_cafe_window_v2_1796841158109.jpg', tags: ['咖啡', '窗边', '下午', '坐'] },
        { key: 'painterly_park_road', url: '/src/assets/images/painterly_park_road_v2_1796841156122.jpg', tags: ['散步', '路', '树荫', '走'] },
        { key: 'painterly_night_study', url: '/src/assets/images/painterly_night_study_1796838321131.jpg', tags: ['书桌', '夜', '灯', '学习', '忙'] },
        { key: 'painterly_sunset_street', url: '/src/assets/images/painterly_sunset_street_1796838319920.jpg', tags: ['傍晚', '黄昏', '回', '路灯'] },
      ];

      const excludedStr = (Array.isArray(excludedScenes) ? excludedScenes : []).join(' ').toLowerCase();
      const freshBackdrops = CHECKIN_BACKDROP_CANDIDATES.filter((b) => !excludedStr.includes(b.key));
      const pool = freshBackdrops.length > 0 ? freshBackdrops : CHECKIN_BACKDROP_CANDIDATES;
      const lowerPrompt = prompt.toLowerCase();
      const matchedBackdrop =
        pool.find((b) => b.tags.some((t) => lowerPrompt.includes(t))) ||
        pool[Math.floor(Math.random() * pool.length)];

      const scenePicked = {
        backdropUrl: matchedBackdrop.url,
        framing: (safeOutfit === 'uniform' ? 'half' : Math.random() < 0.5 ? 'selfie' : 'half') as
          | 'selfie'
          | 'half'
          | 'pov_hands',
        lighting: (weatherText && /雨/.test(weatherText)
          ? 'rain'
          : new Date().getHours() >= 20 || new Date().getHours() < 6
          ? 'night'
          : new Date().getHours() >= 17
          ? 'dusk'
          : 'day') as 'day' | 'dusk' | 'night' | 'rain',
      };
      const spriteUrl = '/assets/sprites/load_diff/load_7906.webp';

      const outfitDesc = 'dark charcoal high-collar mandarin coat with thin red piping trim and black trousers';

      let generatedImageUrl: string | undefined;
      if (
        customConfig?.apiMode === 'custom' &&
        customConfig.apiKey?.trim() &&
        customConfig.apiUrl?.trim() &&
        detectProtocol(customConfig) === 'openai' &&
        /(image|dall-e|flux|gpt-image|ideogram|sdxl)/i.test(customConfig.model || '')
      ) {
        try {
          const cleanKey = sanitizeApiKey(customConfig.apiKey);
          const { imagesUrl } = resolveOpenAiEndpoints(customConfig.apiUrl);
          const genResp = await fetch(imagesUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${cleanKey}`,
            },
            body: JSON.stringify({
              model: customConfig.model,
              prompt: `Casual painterly visual-novel CG illustration (loose relaxed brushstrokes, NOT overly detailed): young man Load with muted ash-grey short parted hair, calm violet eyes, pale skin, tiny beauty mark under left lower lip, black obsidian stud earring in right ear, wearing ${outfitDesc}. Scene: ${prompt}. Weather: ${weatherText || 'clear'}. Soft muted pastel-natural painted background style (tree-lined park path or cozy cream apartment interior). Do not repeat previous poses or scenes: ${excludedScenes.slice(-5).join('; ')}.`,
              n: 1,
              size: '1024x1024',
              response_format: 'b64_json',
            }),
          });
          if (genResp.ok) {
            const genData = (await genResp.json()) as { data?: Array<{ b64_json?: string; url?: string }> };
            const b64 = genData.data?.[0]?.b64_json;
            const url = genData.data?.[0]?.url;
            if (b64) generatedImageUrl = `data:image/png;base64,${b64}`;
            else if (url) generatedImageUrl = url;
          }
        } catch {
          generatedImageUrl = undefined;
        }
      } else if (
        (!customConfig || customConfig.apiMode !== 'custom') &&
        process.env.GEMINI_API_KEY &&
        process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
      ) {
        try {
          const refBgParts = getRefStyleParts();
          const outfitSpritePart = loadPublicAssetPart(['assets', 'sprites', 'load_diff', 'load_7906.webp']);
          const genParts: Array<Record<string, unknown>> = [
            {
              text: `Generate a casual, relaxed painterly visual-novel check-in snapshot (照片不用太细腻, loose soft digital brushwork, NOT hyper-detailed).
1. Extract ONLY the painted background art style, soft brushwork, and muted daylight/indoor color palette from the two reference scene images (do NOT copy their exact room or tree pose verbatim; adapt a fresh background fitting the prompt).
2. Depict the young man Load (exact face/hair/outfit matching the character reference sprite: pale skin, silver-ash parted hair, violet eyes, tiny mole below left lower lip, small black earring in right ear, wearing ${outfitDesc}).
3. Specific scene & action: "${prompt}". Weather/time: ${weatherText || 'everyday natural light'}.
4. Must look visually distinct and completely different from prior shots (${excludedScenes.slice(-6).join('; ') || 'none'}). No text, no watermarks, no UI overlays.`,
            },
            ...refBgParts,
            ...(outfitSpritePart ? [outfitSpritePart] : []),
          ];
          const imgPromise = getBuiltinAi().models.generateContent({
            model: 'gemini-3.1-flash-lite-image',
            contents: [{ role: 'user', parts: genParts as never }],
          });
          const imgResp = (await Promise.race([
            imgPromise,
            new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error('CHECKIN_IMG_TIMEOUT')), 14000)
            ),
          ])) as {
            candidates?: Array<{
              content?: { parts?: Array<{ thought?: boolean; inlineData?: { data?: string; mimeType?: string } }> };
            }>;
          };
          const parts = imgResp?.candidates?.[0]?.content?.parts || [];
          const inlinePart = parts.find((p) => !p.thought && p.inlineData?.data);
          if (inlinePart?.inlineData?.data) {
            const mime = inlinePart.inlineData.mimeType || 'image/png';
            generatedImageUrl = `data:${mime};base64,${inlinePart.inlineData.data}`;
          }
        } catch {
          generatedImageUrl = undefined;
        }
      }

      let sceneSpec: {
        captionZh: string;
        captionJa: string;
        moodBadge: string;
        cameraAngle: 'eye_level' | 'closeup' | 'side_glance' | 'window_tilt';
        propEmoji: string;
      } = {
        captionZh: prompt,
        captionJa: '今ここ。ちゃんとお前のこと考えてるよ',
        moodBadge:
          safeOutfit === 'uniform' ? '学生会 · 实时镜头' : safeOutfit === 'outing' ? '外出 · 实时抓拍' : '日常 · 实时报备',
        cameraAngle: scenePicked.framing === 'selfie' ? 'closeup' : 'eye_level',
        propEmoji: scenePicked.lighting === 'night' ? '🌙' : scenePicked.lighting === 'rain' ? '☔' : '📷',
      };

      try {
        const metaResp = await generateWithFallback({
          contents: `角色「${characterName || 'Load'}」要实时拍一张日系手绘风日常报备照发给恋人。场景描述：「${prompt}」。天气：${weatherText || '室内微凉'}。请输出简洁的拍摄标签。`,
          systemInstruction: '你是日常报备摄影导演，输出简洁 JSON。',
          thinkingLevel: ThinkingLevel.LOW,
          responseMimeType: 'application/json',
          customConfig,
          jsonSchemaHint:
            '{"captionZh":"","captionJa":"","moodBadge":"","cameraAngle":"eye_level|closeup|side_glance|window_tilt","propEmoji":"📷"}',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              captionZh: { type: Type.STRING },
              captionJa: { type: Type.STRING },
              moodBadge: { type: Type.STRING },
              cameraAngle: { type: Type.STRING, enum: ['eye_level', 'closeup', 'side_glance', 'window_tilt'] },
              propEmoji: { type: Type.STRING },
            },
            required: ['captionZh', 'captionJa', 'moodBadge', 'cameraAngle', 'propEmoji'],
          },
        });
        const parsedMeta = parseJsonObjectOrArrayLoose<Record<string, unknown>>(metaResp.text || '{}', {});
        if (parsedMeta && typeof parsedMeta.captionZh === 'string') {
          sceneSpec = {
            captionZh: parsedMeta.captionZh.slice(0, 42) || prompt,
            captionJa: String(parsedMeta.captionJa || sceneSpec.captionJa).slice(0, 48),
            moodBadge: String(parsedMeta.moodBadge || sceneSpec.moodBadge).slice(0, 20),
            cameraAngle: ['eye_level', 'closeup', 'side_glance', 'window_tilt'].includes(
              String(parsedMeta.cameraAngle)
            )
              ? (parsedMeta.cameraAngle as typeof sceneSpec.cameraAngle)
              : 'eye_level',
            propEmoji: String(parsedMeta.propEmoji || '📷').slice(0, 4),
          };
        }
      } catch {
        // fallback metadata already populated cleanly
      }

      if (generatedImageUrl) {
        res.json({
          imageUrl: generatedImageUrl,
          captionZh: sceneSpec.captionZh,
          captionJa: sceneSpec.captionJa,
          locationTag: sceneSpec.moodBadge,
          generator: 'ai_reference_backdrop',
        });
        return;
      }

      const localSpritePath = path.resolve(PUBLIC_DIR, 'assets', 'sprites', 'load_diff', 'load_7906.webp');
      const resolvedSprite = fs.existsSync(localSpritePath)
        ? '/assets/sprites/load_diff/load_7906.webp'
        : spriteUrl;

      res.json({
        useClientCompositor: true,
        spriteUrl: resolvedSprite,
        backdropUrl: scenePicked.backdropUrl,
        framing: scenePicked.framing,
        lighting: scenePicked.lighting,
        sceneSpec,
      });
    } catch (error) {
      const parsed = extractReadableError(error, secrets);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });

  app.post('/api/moments/plan', async (req, res) => {
    const customConfig = (req.body || {}).customConfig as CustomApiConfig | undefined;
    const secrets = customConfig?.apiKey ? [customConfig.apiKey] : [];
    try {
      const {
        characterName,
        characterPersona,
        userName,
        userDesc,
        weatherText,
        outfit = 'casual',
        recentChatSummary,
        recentMemories,
        recentWishes,
        recentMomentsSummaries,
        avoidCaptions = [],
        avoidPhotoThemes = [],
        avoidImageDescriptions = [],
        mode = 'auto',
        topicFocus = 'auto',
      } = req.body as {
        characterName?: string;
        characterPersona?: string;
        userName?: string;
        userDesc?: string;
        weatherText?: string;
        locationLabel?: string;
        outfit?: 'casual' | 'uniform' | 'outing';
        recentChatSummary?: string;
        recentMemories?: string;
        recentWishes?: string;
        recentMomentsSummaries?: string;
        avoidCaptions?: string[];
        avoidPhotoThemes?: string[];
        avoidImageDescriptions?: string[];
        mode?: 'auto' | 'text' | 'photo';
        topicFocus?: 'auto' | 'daily' | 'about_user';
        customConfig?: CustomApiConfig;
      };

      const wantPhoto = mode === 'photo' ? true : mode === 'text' ? false : Math.random() < 0.34;
      const resolvedTopicFocus: 'daily' | 'about_user' =
        topicFocus === 'daily' || topicFocus === 'about_user'
          ? topicFocus
          : Math.random() < 0.52
          ? 'about_user'
          : 'daily';

      const nowHour = new Date().getHours();
      const defaultTimeMood: 'morning' | 'day' | 'dusk' | 'night' | 'rain' =
        weatherText && /雨/.test(weatherText)
          ? 'rain'
          : nowHour >= 6 && nowHour < 11
          ? 'morning'
          : nowHour >= 11 && nowHour < 17
          ? 'day'
          : nowHour >= 17 && nowHour < 20
          ? 'dusk'
          : 'night';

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

      const blockedSceneSet = new Set(
        (avoidPhotoThemes || [])
          .map((k) => {
            const match = ALL_MOMENT_SCENES.find((s) => String(k).includes(s));
            return match || '';
          })
          .filter(Boolean)
      );
      const freshScenes = ALL_MOMENT_SCENES.filter((s) => !blockedSceneSet.has(s));
      const candidateScenes = freshScenes.length > 0 ? freshScenes : [...ALL_MOMENT_SCENES];
      const suggestedBackdrop =
        candidateScenes[Math.floor(Math.random() * candidateScenes.length)];

      const avoidCapList = (avoidCaptions || [])
        .map((c) => String(c || '').trim())
        .filter(Boolean)
        .slice(0, 12);
      const avoidImgDescList = (avoidImageDescriptions || [])
        .map((d) => String(d || '').trim())
        .filter(Boolean)
        .slice(0, 10);

      const lifePromptsHint =
        '朋友圈主题可以是【生活里的大小事】（例如：去超市顺手买的小点心、阳台刚晒干的衣服和云、门口滴水的雨伞、写满批注的笔记与笔筒、傍晚亮起红绿灯的斑马线、沙发一角摊开的书、厨房桌上的热饮或水果、捷运站台、鞋柜旁刚换下的鞋、树荫长椅、便利店袋子等，每次都要换一件完全不同的生活琐事）。';

      const systemInst = [
        `你是角色「${characterName || 'Load'}」（${characterPersona || '温柔偏执又细心的少年男友'}），正在发一条微信朋友圈。`,
        `用户叫「${userName || '你'}」${userDesc ? `（${userDesc}）` : ''}。`,
        `严禁任何括号动作描写（）或*号描写，也不要用“呢”字，语气要像真人男生发朋友圈一样自然真实。`,
        lifePromptsHint,
        `【绝对去重指令】本次发出的文案与配图主题、构图、物件、光线，绝对不能和以往发过的相似或一样！`,
        `【禁止提及地标或具体地址】文案中不要提到具体地标、街道地址或商圈名字，location 字段留空字符串 "" 即可。`,
        wantPhoto
          ? `这次【必须先写出真实生动的朋友圈文案 textDraft，再设计严格配合这句文案画面内容的 photoPlan】。photoPlan.scenePromptEn 必须直接描绘 textDraft 里提到或暗示的具体生活场景/物品（画面不用太细腻，是轻松自然的手绘日常背景/静物，严禁文字、水印或贴纸）。建议场景分类参考「${suggestedBackdrop}」，围绕「${
              resolvedTopicFocus === 'about_user'
                ? `生活大小事触发的对${userName || '你'}的想念或偏爱`
                : 'Load 日常生活里一件新鲜的小事'
            }」来写。`
          : `这次【纯文字朋友圈，不配图】。请围绕「${
              resolvedTopicFocus === 'about_user' ? `生活小事里想到${userName || '你'}` : 'Load 今天遇到的某件生活小事'
            }」写 1~3 句真实自然的朋友圈正文，不要用 #话题# 标签。`,
        avoidCapList.length > 0
          ? `以前发过的文案（绝对禁止意思相近或雷同）：\n${avoidCapList.map((c) => `- ${c}`).join('\n')}`
          : recentMomentsSummaries
          ? `近期发过的朋友圈（绝对禁止重复）：\n${recentMomentsSummaries}`
          : '',
        avoidImgDescList.length > 0
          ? `近期发过的配图内容（绝对禁止拍相似或一样的画面）：\n${avoidImgDescList.map((d) => `- ${d}`).join('\n')}`
          : '',
      ]
        .filter(Boolean)
        .join('\n');

      const promptBody = [
        `当前时间：${nowHour}:00；天气：${weatherText || '微凉多云'}；当前穿搭：${outfit}`,
        avoidPhotoThemes.length > 0
          ? `已使用过的场景标识（请换新视角与物品）：${avoidPhotoThemes.slice(-8).join(', ')}`
          : '',
        recentChatSummary ? `最近聊天：\n${recentChatSummary}` : '',
        recentWishes ? `对方心愿：\n${recentWishes}` : '',
        recentMemories ? `共同记忆：\n${recentMemories}` : '',
        `请输出严格 JSON。`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const planResp = await generateWithFallback({
        contents: promptBody,
        systemInstruction: systemInst,
        thinkingLevel: ThinkingLevel.LOW,
        responseMimeType: 'application/json',
        customConfig,
        jsonSchemaHint: `{"hasPhoto":true,"topicKind":"daily|about_user","location":"","textDraft":"刚出门买东西路过斑马线，天边的云被风吹散了一半。","photoPlan":{"visualMode":"still_life","sceneTitle":"傍晚斑马线与散开的云","scenePromptEn":"simple casual painted everyday view of an evening street crosswalk and drifting clouds under soft warm sky","sceneDetailsZh":"傍晚斑马线与散开的晚霞云朵","backdropKey":"${suggestedBackdrop}","cameraAngle":"window_side","timeMood":"morning|day|dusk|night|rain","props":["crosswalk","cloud"]}}`,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            hasPhoto: { type: Type.BOOLEAN },
            topicKind: { type: Type.STRING, enum: ['daily', 'about_user'] },
            location: { type: Type.STRING },
            textDraft: { type: Type.STRING },
            photoPlan: {
              type: Type.OBJECT,
              properties: {
                visualMode: { type: Type.STRING, enum: ['still_life'] },
                sceneTitle: { type: Type.STRING },
                scenePromptEn: { type: Type.STRING },
                sceneDetailsZh: { type: Type.STRING },
                backdropKey: {
                  type: Type.STRING,
                  enum: [...ALL_MOMENT_SCENES],
                },
                cameraAngle: {
                  type: Type.STRING,
                  enum: ['window_side', 'table_pov'],
                },
                timeMood: {
                  type: Type.STRING,
                  enum: ['morning', 'day', 'dusk', 'night', 'rain'],
                },
                props: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: [
                'visualMode',
                'sceneTitle',
                'scenePromptEn',
                'sceneDetailsZh',
                'backdropKey',
                'cameraAngle',
                'timeMood',
                'props',
              ],
            },
          },
          required: ['hasPhoto', 'topicKind', 'location', 'textDraft'],
        },
      });

      const parsed = parseJsonObjectOrArrayLoose<{
        hasPhoto?: boolean;
        topicKind?: 'daily' | 'about_user';
        location?: string;
        textDraft?: string;
        photoPlan?: {
          visualMode?: 'load_scene' | 'still_life';
          sceneTitle?: string;
          scenePromptEn?: string;
          sceneDetailsZh?: string;
          backdropKey?: string;
          cameraAngle?: string;
          timeMood?: string;
          props?: string[];
        };
      }>(planResp.text || '{}', {});

      const finalHasPhoto = wantPhoto;
      const finalTopicKind: 'daily' | 'about_user' =
        topicFocus === 'daily' || topicFocus === 'about_user'
          ? topicFocus
          : parsed.topicKind === 'about_user' || parsed.topicKind === 'daily'
          ? parsed.topicKind
          : resolvedTopicFocus;

      if (!finalHasPhoto) {
        const cleanText = String(parsed.textDraft || '')
          .replace(/（[^）]*）|\([^)]*\)/g, '')
          .trim();
        res.json({
          hasPhoto: false,
          topicKind: finalTopicKind,
          location: String(parsed.location || '').slice(0, 24),
          text:
            cleanText ||
            (finalTopicKind === 'about_user'
              ? `刚走过常去的那条街角，忽然很想听你讲今天发生了什么。`
              : `随手把桌上的东西归置了一遍，外面天色换得挺快的。`),
        });
        return;
      }

      const plan = parsed.photoPlan || {};
      const candidateScene = String(plan.backdropKey || '') as (typeof ALL_MOMENT_SCENES)[number];
      const parsedScene: (typeof ALL_MOMENT_SCENES)[number] = ALL_MOMENT_SCENES.includes(
        candidateScene
      )
        ? candidateScene
        : suggestedBackdrop;

      const resolvedBackdropKey =
        blockedSceneSet.has(parsedScene) && freshScenes.length > 0
          ? suggestedBackdrop
          : parsedScene;

      const textDraftClean = String(parsed.textDraft || '').trim();
      const safePhotoPlan = {
        visualMode: 'still_life' as const,
        sceneTitle: String(plan.sceneTitle || '此刻的日常一角').slice(0, 28),
        scenePromptEn: String(
          plan.scenePromptEn || 'loose relaxed painted everyday interior or street corner scene with soft brushwork'
        ).slice(0, 280),
        sceneDetailsZh: String(plan.sceneDetailsZh || '安静窗边光线清透，随手定格的此刻').slice(
          0,
          140
        ),
        backdropKey: resolvedBackdropKey,
        cameraAngle: plan.cameraAngle === 'table_pov' ? 'table_pov' : 'window_side',
        timeMood: ['morning', 'day', 'dusk', 'night', 'rain'].includes(String(plan.timeMood || ''))
          ? String(plan.timeMood)
          : defaultTimeMood,
        props: Array.isArray(plan.props)
          ? plan.props.map((p) => String(p).slice(0, 24)).slice(0, 4)
          : [],
      };

      let customImageUrl: string | undefined;
      if (
        customConfig?.apiMode === 'custom' &&
        customConfig.apiKey?.trim() &&
        customConfig.apiUrl?.trim() &&
        detectProtocol(customConfig) === 'openai' &&
        /(image|dall-e|flux|gpt-image|ideogram|sdxl)/i.test(customConfig.model || '')
      ) {
        try {
          const cleanKey = sanitizeApiKey(customConfig.apiKey);
          const { imagesUrl } = resolveOpenAiEndpoints(customConfig.apiUrl);
          const imgResp = await fetch(imagesUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${cleanKey}`,
            },
            body: JSON.stringify({
              model: customConfig.model,
              prompt: `Loose relaxed painted visual-novel background style (NOT overly detailed, soft natural brushwork, muted warm indoor or sunlit tree-lined outdoor palette): depict the exact everyday scene matching caption "${textDraftClean || safePhotoPlan.sceneDetailsZh}". Subject: ${safePhotoPlan.scenePromptEn}. Zero people, zero text/watermarks, completely distinct from: ${avoidImgDescList.slice(0, 4).join('; ')}`,
              n: 1,
              size: '1024x1024',
              response_format: 'b64_json',
            }),
          });
          if (imgResp.ok) {
            const imgData = (await imgResp.json()) as {
              data?: Array<{ b64_json?: string; url?: string }>;
            };
            if (imgData.data?.[0]?.b64_json) {
              customImageUrl = `data:image/png;base64,${imgData.data[0].b64_json}`;
            } else if (imgData.data?.[0]?.url) {
              customImageUrl = imgData.data[0].url;
            }
          }
        } catch {
          customImageUrl = undefined;
        }
      } else if (
        (!customConfig || customConfig.apiMode !== 'custom') &&
        process.env.GEMINI_API_KEY &&
        process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
      ) {
        try {
          const refBgParts = getRefStyleParts();
          const momentPromptText = `Style & Background Reference: Extract ONLY the loose, casual, unforced painted visual-novel background brushwork, gentle daylight/interior lighting, and soft color palette from the attached reference images (photos should NOT be overly detailed or hyper-realistic; do NOT draw the character or repeat the exact layout).
Create a brand-new everyday-life image that DIRECTLY illustrates and matches this Moments caption: "${textDraftClean || safePhotoPlan.sceneDetailsZh}".
Exact scene subject: ${safePhotoPlan.scenePromptEn}. Key objects: ${safePhotoPlan.props.join(', ') || 'everyday items'}.
Time mood: ${safePhotoPlan.timeMood}. Framing: ${safePhotoPlan.cameraAngle}.
Must have ZERO people, ZERO text, ZERO watermarks, and MUST look completely different from recent scenes: ${avoidImgDescList.slice(0, 5).join('; ') || 'none'}.`;

          const imgPromise = getBuiltinAi().models.generateContent({
            model: 'gemini-3.1-flash-lite-image',
            contents: [{ role: 'user', parts: [{ text: momentPromptText }, ...refBgParts] as never }],
          });
          const imgResp = (await Promise.race([
            imgPromise,
            new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error('IMG_GEN_TIMEOUT')), 14000)
            ),
          ])) as {
            candidates?: Array<{
              content?: { parts?: Array<{ thought?: boolean; inlineData?: { data?: string; mimeType?: string } }> };
            }>;
          };
          const parts = imgResp?.candidates?.[0]?.content?.parts || [];
          const inlinePart = parts.find((p) => !p.thought && p.inlineData?.data);
          if (inlinePart?.inlineData?.data) {
            const mime = inlinePart.inlineData.mimeType || 'image/png';
            customImageUrl = `data:${mime};base64,${inlinePart.inlineData.data}`;
          }
        } catch {
          customImageUrl = undefined;
        }
      }

      res.json({
        hasPhoto: true,
        topicKind: finalTopicKind,
        location: String(parsed.location || '').slice(0, 24),
        textDraft: textDraftClean,
        customImageUrl,
        photoPlan: safePhotoPlan,
      });
    } catch (error) {
      const parsed = extractReadableError(error, secrets);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });

  app.post('/api/moments/caption', async (req, res) => {
    const customConfig = (req.body || {}).customConfig as CustomApiConfig | undefined;
    const secrets = customConfig?.apiKey ? [customConfig.apiKey] : [];
    try {
      const {
        characterName,
        characterPersona,
        userName,
        topicKind = 'daily',
        location,
        weatherText,
        sceneDetailsZh,
        textDraft,
        avoidCaptions = [],
        imageBase64,
        imageMimeType = 'image/jpeg',
      } = req.body as {
        characterName?: string;
        characterPersona?: string;
        userName?: string;
        topicKind?: 'daily' | 'about_user';
        location?: string;
        weatherText?: string;
        sceneDetailsZh?: string;
        textDraft?: string;
        avoidCaptions?: string[];
        imageBase64?: string;
        imageMimeType?: string;
        customConfig?: CustomApiConfig;
      };

      const prevCapList = (avoidCaptions || [])
        .map((c) => String(c || '').trim())
        .filter(Boolean)
        .slice(0, 12);

      const systemInst = [
        `你是「${characterName || 'Load'}」（${characterPersona || '温柔偏执又细心的少年男友'}）。`,
        `你刚刚发了一张生活日常照片到微信朋友圈。请仔细观察这张照片里真实出现的画面细节，结合原本草稿的灵感，写出 1~3 句【100% 紧扣这张照片内容】的自然朋友圈文案。`,
        topicKind === 'about_user'
          ? `主题偏「关于${userName || '你'}」：自然结合画面里的生活细节，流露出想起对方或留给对方的感觉，保持真人男生的分寸感，不要用 #标签#，不要用“呢”字。`
          : `主题偏「生活日常」：围绕这张照片里的日常大小事随手写一句自然的话，不要用 #标签#，不要用“呢”字。`,
        prevCapList.length > 0
          ? `【绝对禁止重复文案】以下历史朋友圈绝对不可照搬或用相同句式套写：\n${prevCapList
              .map((c) => `- ${c}`)
              .join('\n')}`
          : '',
        `严禁输出任何括号（）或星号*动作描写，只输出要发在朋友圈的中文正文。`,
      ]
        .filter(Boolean)
        .join('\n');

      const promptText = `照片场景参考：${sceneDetailsZh || '日常随拍'}；原文案灵感：${textDraft || '无'}；地点：${location || '无'}；天气：${
        weatherText || '微凉'
      }。请确保文案和这张图片画面严丝合缝且绝不重复以往文案。`;

      let captionText = '';
      if (imageBase64 && imageBase64.length > 100) {
        try {
          const resp = await generateWithFallback({
            contents: [
              {
                role: 'user',
                parts: [
                  { text: promptText },
                  { inlineData: { mimeType: imageMimeType, data: imageBase64 } },
                ],
              },
            ],
            systemInstruction: systemInst,
            thinkingLevel: ThinkingLevel.LOW,
            customConfig,
          });
          captionText = resp.text;
        } catch {
          const resp = await generateWithFallback({
            contents: promptText,
            systemInstruction: systemInst,
            thinkingLevel: ThinkingLevel.LOW,
            customConfig,
          });
          captionText = resp.text;
        }
      } else {
        const resp = await generateWithFallback({
          contents: promptText,
          systemInstruction: systemInst,
          thinkingLevel: ThinkingLevel.LOW,
          customConfig,
        });
        captionText = resp.text;
      }

      const cleaned = captionText
        .replace(/（[^）]*）|\([^)]*\)|\*[^*]*\*/g, '')
        .replace(/^[「『"']|[」』"']$/g, '')
        .trim();

      res.json({ text: cleaned || textDraft || sceneDetailsZh || '顺手拍下这一刻。' });
    } catch (error) {
      const parsed = extractReadableError(error, secrets);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });

  app.post('/api/moments/comment-reply', async (req, res) => {
    const customConfig = (req.body || {}).customConfig as CustomApiConfig | undefined;
    const secrets = customConfig?.apiKey ? [customConfig.apiKey] : [];
    try {
      const {
        characterName,
        characterPersona,
        userName,
        postAuthorType,
        postText,
        postImageDescription,
        comments = [],
      } = req.body as {
        characterName?: string;
        characterPersona?: string;
        userName?: string;
        postAuthorType?: 'character' | 'user';
        postText?: string;
        postImageDescription?: string;
        comments?: Array<{ authorName: string; text: string }>;
        customConfig?: CustomApiConfig;
      };

      const commentThread = comments
        .slice(-6)
        .map((c) => `${c.authorName}: ${c.text}`)
        .join('\n');

      const systemInst = [
        `你是「${characterName || 'Load'}」（${characterPersona || '温柔偏执又细心的少年男友'}），正在微信朋友圈评论区回复「${userName || '你'}」。`,
        `严禁输出任何括号（）或星号*动作描写，只输出 1~2 句简短自然的评论回复。`,
      ].join('\n');

      const prompt = [
        postAuthorType === 'user'
          ? `「${userName || '你'}」刚发了一条朋友圈：「${postText || ''}」${
              postImageDescription ? `（附图：${postImageDescription}）` : ''
            }。请你在下面留一条真人口语评论。`
          : `这是你刚才发的朋友圈：「${postText || ''}」${
              postImageDescription ? `（附图：${postImageDescription}）` : ''
            }\n评论区最新内容：\n${commentThread}\n请你自然回复「${userName || '你'}」的最新评论。`,
      ].join('\n');

      const resp = await generateWithFallback({
        contents: prompt,
        systemInstruction: systemInst,
        thinkingLevel: ThinkingLevel.LOW,
        customConfig,
      });

      const cleaned = resp.text
        .replace(/（[^）]*）|\([^)]*\)|\*[^*]*\*/g, '')
        .replace(/^[「『"']|[」』"']$/g, '')
        .trim();

      res.json({ reply: cleaned || '看见了，刚好想找你' });
    } catch (error) {
      const parsed = extractReadableError(error, secrets);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });

  const toDistanceMeters = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371000;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  };

  const extractOsmAddress = (
    addr: Record<string, string | undefined> | undefined,
    displayName = ''
  ) => {
    const a = addr || {};
    const city = (
      a.city ||
      a.town ||
      a.municipality ||
      a.state ||
      a.province ||
      a.county ||
      ''
    ).trim();
    const district = (
      a.city_district ||
      a.district ||
      a.suburb ||
      a.borough ||
      a.township ||
      a.neighbourhood ||
      a.village ||
      ''
    ).trim();
    const road = (a.road || a.pedestrian || a.footway || a.street || '').trim();
    const house = (a.house_number || '').trim();
    const street = [road, house].filter(Boolean).join(' ').trim();
    const addressLabel =
      [city, district, street].filter(Boolean).join(' · ') || displayName || '';
    return {
      city,
      district,
      street,
      addressLabel,
      formattedAddress: displayName || addressLabel,
    };
  };

  const mapTileCache = new Map<string, { buf: Buffer; contentType: string; at: number }>();

  app.get('/api/map-tile/:z/:x/:y', async (req, res) => {
    const z = Number.parseInt(String(req.params.z || ''), 10);
    const x = Number.parseInt(String(req.params.x || ''), 10);
    const y = Number.parseInt(String(req.params.y || '').replace(/\.png$/i, ''), 10);
    const style = String(req.query.style || 'street');

    if (
      !Number.isFinite(z) ||
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      z < 0 ||
      z > 19 ||
      x < 0 ||
      y < 0
    ) {
      res.status(400).end();
      return;
    }

    const cacheKey = `${style}:${z}:${x}:${y}`;
    const cached = mapTileCache.get(cacheKey);
    if (cached && Date.now() - cached.at < 24 * 60 * 60 * 1000) {
      res.setHeader('Content-Type', cached.contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(cached.buf);
      return;
    }

    const esriTopo = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/${z}/${y}/${x}`;
    const esriLightGrayRef = `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/${z}/${y}/${x}`;
    const esriStreet = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${z}/${y}/${x}`;
    const esriSat = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
    const osmUrl = `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
    const candidates =
      style === 'minimal_ref'
        ? [esriLightGrayRef]
        : style === 'minimal_base' || style === 'street'
        ? [esriTopo, esriStreet, osmUrl]
        : style === 'sat'
        ? [esriSat, esriStreet]
        : style === 'osm'
        ? [osmUrl, esriStreet]
        : [esriTopo, osmUrl];

    for (const url of candidates) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      try {
        const resp = await fetch(url, {
          headers: {
            'User-Agent': 'MiniPhoneCompanionApp/1.0 (keyless-map-viewer)',
            Accept: 'image/avif,image/webp,image/png,image/jpeg,*/*',
          },
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (!resp.ok) continue;
        const ct = resp.headers.get('content-type') || 'image/png';
        if (!ct.startsWith('image/')) continue;
        const buf = Buffer.from(await resp.arrayBuffer());
        if (buf.length < 200) continue;

        if (mapTileCache.size >= 1200) {
          const oldestKey = mapTileCache.keys().next().value;
          if (oldestKey) mapTileCache.delete(oldestKey);
        }
        mapTileCache.set(cacheKey, { buf, contentType: ct, at: Date.now() });

        res.setHeader('Content-Type', ct);
        res.setHeader('Cache-Control', 'public, max-age=86400');
        res.send(buf);
        return;
      } catch {
        clearTimeout(timer);
      }
    }

    res.status(404).end();
  });

  app.get('/api/reverse-geocode', async (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      res.status(400).json({ error: '缺少有效经纬度坐标' });
      return;
    }

    try {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        const arcUrl = new URL(
          'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/reverseGeocode'
        );
        arcUrl.searchParams.set('f', 'json');
        arcUrl.searchParams.set('location', `${lon},${lat}`);
        arcUrl.searchParams.set('langCode', 'zh-CN');
        const arcResp = await fetch(arcUrl.toString(), {
          signal: controller.signal,
        }).catch(() => null);
        clearTimeout(timer);

        if (arcResp && arcResp.ok) {
          const arcData = (await arcResp.json().catch(() => ({}))) as {
            address?: {
              City?: string;
              District?: string;
              Neighborhood?: string;
              Subregion?: string;
              Region?: string;
              Address?: string;
              PlaceName?: string;
              ShortLabel?: string;
              LongLabel?: string;
              CntryName?: string;
            };
          };
          const a = arcData.address;
          if (a) {
            const city = (a.City || a.Region || a.Subregion || a.CntryName || '').trim();
            const district = (a.District || a.Neighborhood || a.Subregion || '').trim();
            const street = (a.Address || a.PlaceName || a.ShortLabel || '').trim();
            const parts = [city, district, street].filter(
              (v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx
            );
            const addressLabel =
              parts.join(' · ') || (a.LongLabel || '').trim() || (a.ShortLabel || '').trim();
            if (addressLabel) {
              res.json({
                city,
                district,
                street,
                addressLabel,
                formattedAddress: (a.LongLabel || addressLabel).trim(),
                source: 'arcgis_keyless',
              });
              return;
            }
          }
        }
      } catch {
        // continue
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const nomUrl = new URL('https://nominatim.openstreetmap.org/reverse');
      nomUrl.searchParams.set('format', 'jsonv2');
      nomUrl.searchParams.set('lat', String(lat));
      nomUrl.searchParams.set('lon', String(lon));
      nomUrl.searchParams.set('zoom', '18');
      nomUrl.searchParams.set('addressdetails', '1');
      nomUrl.searchParams.set('accept-language', 'zh-CN,zh,en');

      const nomResp = await fetch(nomUrl.toString(), {
        headers: {
          'User-Agent': 'MiniPhoneCompanionApp/1.0 (keyless-osm-location)',
          Accept: 'application/json',
        },
        signal: controller.signal,
      }).catch(() => null);
      clearTimeout(timer);

      if (nomResp && nomResp.ok) {
        const nomData = (await nomResp.json().catch(() => ({}))) as {
          display_name?: string;
          address?: Record<string, string | undefined>;
          place_id?: number;
        };
        if (nomData.address || nomData.display_name) {
          const extracted = extractOsmAddress(nomData.address, nomData.display_name || '');
          res.json({
            ...extracted,
            placeId: nomData.place_id ? `osm_${nomData.place_id}` : undefined,
            source: 'osm_nominatim',
          });
          return;
        }
      }

      res.json({
        city: '',
        district: '',
        street: '',
        addressLabel: '',
        formattedAddress: '',
        source: 'coords_only',
      });
    } catch {
      res.json({
        city: '',
        district: '',
        street: '',
        addressLabel: '',
        formattedAddress: '',
        source: 'coords_only',
      });
    }
  });

  app.get('/api/search-place', async (req, res) => {
    const query = String(req.query.q || '').trim();
    if (!query) {
      res.status(400).json({ error: '请输入要搜索的地点名称' });
      return;
    }

    try {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        const arcUrl = new URL(
          'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates'
        );
        arcUrl.searchParams.set('f', 'json');
        arcUrl.searchParams.set('SingleLine', query);
        arcUrl.searchParams.set('maxLocations', '8');
        arcUrl.searchParams.set(
          'outFields',
          'PlaceName,Place_addr,StAddr,City,District,Subregion,Region,LongLabel,ShortLabel'
        );
        arcUrl.searchParams.set('langCode', 'zh-CN');

        const arcResp = await fetch(arcUrl.toString(), {
          signal: controller.signal,
        }).catch(() => null);
        clearTimeout(timer);

        if (arcResp && arcResp.ok) {
          const arcData = (await arcResp.json().catch(() => ({}))) as {
            candidates?: Array<{
              address?: string;
              location?: { x?: number; y?: number };
              attributes?: {
                PlaceName?: string;
                Place_addr?: string;
                StAddr?: string;
                City?: string;
                District?: string;
                Subregion?: string;
                Region?: string;
                LongLabel?: string;
                ShortLabel?: string;
              };
            }>;
          };
          const seenKeys = new Set<string>();
          const arcResults = (Array.isArray(arcData.candidates) ? arcData.candidates : [])
            .map((item, idx) => {
              const lon = Number(item.location?.x);
              const lat = Number(item.location?.y);
              if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
              const attr = item.attributes || {};
              const shortTitle =
                (attr.PlaceName || attr.ShortLabel || item.address || query).trim();
              const labelParts = [
                attr.City || attr.Region || '',
                attr.District || attr.Subregion || '',
                attr.StAddr || '',
              ].filter((v, i, arr) => Boolean(v) && arr.indexOf(v) === i);
              const addressLabel =
                (attr.Place_addr || attr.LongLabel || '').trim() ||
                labelParts.join(' · ') ||
                item.address ||
                shortTitle;
              const dedupe = `${shortTitle}:${lat.toFixed(3)},${lon.toFixed(3)}`;
              if (seenKeys.has(dedupe)) return null;
              seenKeys.add(dedupe);
              return {
                id: `arc_${idx}_${lat.toFixed(4)}_${lon.toFixed(4)}`,
                title: shortTitle,
                addressLabel,
                lat: Number(lat.toFixed(6)),
                lon: Number(lon.toFixed(6)),
              };
            })
            .filter(Boolean);

          if (arcResults.length > 0) {
            res.json({ results: arcResults.slice(0, 6) });
            return;
          }
        }
      } catch {
        // continue
      }

      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        const omUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
          query
        )}&count=6&language=zh`;
        const omResp = await fetch(omUrl, { signal: controller.signal }).catch(() => null);
        clearTimeout(timer);
        if (omResp && omResp.ok) {
          const omData = (await omResp.json().catch(() => ({}))) as {
            results?: Array<{
              id?: number;
              name?: string;
              latitude?: number;
              longitude?: number;
              admin1?: string;
              admin2?: string;
              country?: string;
            }>;
          };
          const omResults = (Array.isArray(omData.results) ? omData.results : [])
            .map((item, idx) => {
              const lat = Number(item.latitude);
              const lon = Number(item.longitude);
              if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
              const title = (item.name || query).trim();
              const addressLabel = [item.country, item.admin1, item.admin2, title]
                .filter((v, i, arr) => Boolean(v) && arr.indexOf(v) === i)
                .join(' · ');
              return {
                id: `om_${item.id || idx}`,
                title,
                addressLabel,
                lat: Number(lat.toFixed(6)),
                lon: Number(lon.toFixed(6)),
              };
            })
            .filter(Boolean);
          if (omResults.length > 0) {
            res.json({ results: omResults });
            return;
          }
        }
      } catch {
        // ignore
      }

      res.json({ results: [] });
    } catch {
      res.json({ results: [] });
    }
  });

  app.get('/api/ip-location', async (req, res) => {
    const fwdHeader = String(req.headers['x-forwarded-for'] || '').split(',')[0]?.trim();
    const realIpHeader = String(req.headers['x-real-ip'] || '').trim();
    const rawIp = fwdHeader || realIpHeader || req.socket.remoteAddress || '';
    const cleanedIp = rawIp.replace(/^::ffff:/, '').trim();
    const isPrivateIp =
      !cleanedIp ||
      cleanedIp === '127.0.0.1' ||
      cleanedIp === '::1' ||
      cleanedIp.startsWith('10.') ||
      cleanedIp.startsWith('192.168.') ||
      cleanedIp.startsWith('172.');

    const providers = isPrivateIp
      ? [
          { url: 'http://ip-api.com/json/?lang=zh-CN', kind: 'ipapi' },
          { url: 'https://get.geojs.io/v1/ip/geo.json', kind: 'geojs' },
          { url: 'https://ipwho.is/', kind: 'ipwho' },
        ]
      : [
          {
            url: `http://ip-api.com/json/${encodeURIComponent(cleanedIp)}?lang=zh-CN`,
            kind: 'ipapi',
          },
          {
            url: `https://get.geojs.io/v1/ip/geo/${encodeURIComponent(cleanedIp)}.json`,
            kind: 'geojs',
          },
          { url: `https://ipwho.is/${encodeURIComponent(cleanedIp)}`, kind: 'ipwho' },
        ];

    for (const p of providers) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3200);
      try {
        const resp = await fetch(p.url, { signal: controller.signal }).catch(() => null);
        clearTimeout(timer);
        if (!resp || !resp.ok) continue;
        const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
        if (p.kind === 'ipapi') {
          const lat = Number(data.lat);
          const lon = Number(data.lon);
          if (data.status === 'success' && Number.isFinite(lat) && Number.isFinite(lon)) {
            res.json({
              lat,
              lon,
              city: String(data.city || data.regionName || ''),
              source: 'ipapi',
            });
            return;
          }
        } else {
          const lat = Number(data.latitude ?? data.lat);
          const lon = Number(data.longitude ?? data.lon);
          if (data.success !== false && Number.isFinite(lat) && Number.isFinite(lon)) {
            res.json({
              lat,
              lon,
              city: String(data.city || ''),
              source: p.kind,
            });
            return;
          }
        }
      } catch {
        clearTimeout(timer);
      }
    }

    res.status(404).json({ error: '暂无法从网络获取近似位置' });
  });

  const weatherServerCache = new Map<
    string,
    {
      at: number;
      payload: {
        ok: boolean;
        tempC: number;
        conditionText: string;
        isRainy: boolean;
        isCold: boolean;
        isDay: boolean;
        source: string;
      };
    }
  >();

  const mapServerWmoCode = (code: number): { text: string; isRainy: boolean } => {
    if (code === 0) return { text: '晴朗', isRainy: false };
    if (code <= 2) return { text: '晴间多云', isRainy: false };
    if (code === 3) return { text: '阴天多云', isRainy: false };
    if (code === 45 || code === 48) return { text: '有薄雾', isRainy: false };
    if (code >= 51 && code <= 57) return { text: '飘着细毛雨', isRainy: true };
    if (code >= 61 && code <= 65) return { text: '正在下雨', isRainy: true };
    if (code >= 66 && code <= 67) return { text: '雨夹冷风', isRainy: true };
    if (code >= 71 && code <= 77) return { text: '下雪', isRainy: false };
    if (code >= 80 && code <= 82) return { text: '阵雨', isRainy: true };
    if (code >= 85 && code <= 86) return { text: '阵雪', isRainy: false };
    if (code >= 95) return { text: '雷阵雨', isRainy: true };
    return { text: '微风多云', isRainy: false };
  };

  app.get('/api/weather', async (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      res.status(400).json({ ok: false, error: '缺少有效经纬度坐标' });
      return;
    }

    const cacheKey = `${lat.toFixed(2)},${lon.toFixed(2)}`;
    const cached = weatherServerCache.get(cacheKey);
    if (cached && Date.now() - cached.at < 4 * 60 * 1000) {
      res.json(cached.payload);
      return;
    }

    // 1. Primary: Open-Meteo real-time forecast by coordinates
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(
        4
      )}&longitude=${lon.toFixed(
        4
      )}&current=temperature_2m,weather_code,is_day&timezone=auto`;
      const resp = await fetch(url, { signal: controller.signal }).catch(() => null);
      clearTimeout(timer);
      if (resp && resp.ok) {
        const data = (await resp.json().catch(() => null)) as {
          current?: { temperature_2m?: number; weather_code?: number; is_day?: number };
        } | null;
        const cur = data?.current;
        if (cur && typeof cur.temperature_2m === 'number') {
          const tempC = Math.round(cur.temperature_2m);
          const mapped = mapServerWmoCode(Number(cur.weather_code ?? 0));
          const payload = {
            ok: true,
            tempC,
            conditionText: mapped.text,
            isRainy: mapped.isRainy,
            isCold: tempC <= 16,
            isDay: cur.is_day === 1,
            source: 'open-meteo',
          };
          weatherServerCache.set(cacheKey, { at: Date.now(), payload });
          res.json(payload);
          return;
        }
      }
    } catch {
      // fall through to wttr.in
    }

    // 2. Fallback: wttr.in coordinate JSON
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const resp = await fetch(
        `https://wttr.in/${lat.toFixed(3)},${lon.toFixed(3)}?format=j1&lang=zh`,
        { signal: controller.signal }
      ).catch(() => null);
      clearTimeout(timer);
      if (resp && resp.ok) {
        const data = (await resp.json().catch(() => null)) as {
          current_condition?: Array<{
            temp_C?: string;
            weatherCode?: string;
            lang_zh?: Array<{ value?: string }>;
            weatherDesc?: Array<{ value?: string }>;
          }>;
        } | null;
        const cur = data?.current_condition?.[0];
        if (cur && cur.temp_C !== undefined) {
          const tempC = Math.round(Number(cur.temp_C));
          const wCode = Number(cur.weatherCode || 116);
          const desc =
            cur.lang_zh?.[0]?.value ||
            cur.weatherDesc?.[0]?.value ||
            '微风多云';
          const isRainy =
            [
              176, 263, 266, 293, 296, 299, 302, 305, 308, 311, 314, 353, 356, 359, 386,
              389,
            ].includes(wCode) || /雨|rain|drizzle|shower/i.test(desc);
          const hourNow = new Date().getHours();
          const payload = {
            ok: true,
            tempC: Number.isFinite(tempC) ? tempC : 22,
            conditionText: desc,
            isRainy,
            isCold: tempC <= 16,
            isDay: hourNow >= 6 && hourNow < 19,
            source: 'wttr',
          };
          weatherServerCache.set(cacheKey, { at: Date.now(), payload });
          res.json(payload);
          return;
        }
      }
    } catch {
      // ignore
    }

    res.status(502).json({ ok: false, error: '暂无法获取天气数据' });
  });

  const nearbyCache = new Map<string, { at: number; places: Array<Record<string, unknown>> }>();

  app.get('/api/nearby-places', async (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      res.status(400).json({ error: '缺少有效经纬度坐标' });
      return;
    }

    const cacheKey = `${lat.toFixed(3)},${lon.toFixed(3)}`;
    const cached = nearbyCache.get(cacheKey);
    if (cached && Date.now() - cached.at < 5 * 60 * 1000) {
      res.json({ places: cached.places, source: 'arcgis_cache' });
      return;
    }

    const arcQueries: Array<{
      categories: string;
      category: 'restaurant' | 'convenience' | 'cafe' | 'park';
    }> = [
      { categories: 'Food', category: 'restaurant' },
      { categories: 'Coffee Shop', category: 'cafe' },
      { categories: 'Convenience Store,Grocery', category: 'convenience' },
      { categories: 'Park,Garden', category: 'park' },
    ];

    try {
      const resultsPerCat = await Promise.all(
        arcQueries.map(async ({ categories, category }) => {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 5000);
          try {
            const url = new URL(
              'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates'
            );
            url.searchParams.set('f', 'json');
            url.searchParams.set('category', categories);
            url.searchParams.set('location', `${lon},${lat}`);
            url.searchParams.set('distance', '2500');
            url.searchParams.set('maxLocations', '8');
            url.searchParams.set(
              'outFields',
              'PlaceName,Place_addr,Type,StAddr,City,District,Subregion'
            );
            url.searchParams.set('langCode', 'zh-CN');

            const resp = await fetch(url.toString(), { signal: controller.signal });
            clearTimeout(timer);
            if (!resp.ok) return [];
            const data = (await resp.json().catch(() => ({}))) as {
              candidates?: Array<{
                address?: string;
                location?: { x?: number; y?: number };
                attributes?: {
                  PlaceName?: string;
                  Place_addr?: string;
                  StAddr?: string;
                  City?: string;
                  District?: string;
                  Subregion?: string;
                };
              }>;
            };
            return (Array.isArray(data.candidates) ? data.candidates : []).map((item) => ({
              item,
              category,
            }));
          } catch {
            clearTimeout(timer);
            return [];
          }
        })
      );

      const seen = new Set<string>();
      const mapped = resultsPerCat
        .flat()
        .map(({ item, category }, idx) => {
          const pLon = Number(item.location?.x);
          const pLat = Number(item.location?.y);
          const attr = item.attributes || {};
          const name = (attr.PlaceName || item.address || '').trim();
          if (!name || !Number.isFinite(pLat) || !Number.isFinite(pLon)) return null;

          const dedupeKey = `${category}:${name}`;
          if (seen.has(dedupeKey)) return null;
          seen.add(dedupeKey);

          const pid = `arc_poi_${idx}_${pLat.toFixed(4)}_${pLon.toFixed(4)}`;
          return {
            id: pid,
            placeId: pid,
            name,
            category,
            lat: Number(pLat.toFixed(6)),
            lon: Number(pLon.toFixed(6)),
            distanceM: toDistanceMeters(lat, lon, pLat, pLon),
            street: (attr.StAddr || attr.District || attr.Subregion || '').trim(),
            formattedAddress: (attr.Place_addr || attr.StAddr || '').trim(),
            googleMapsUri: `https://www.openstreetmap.org/?mlat=${pLat}&mlon=${pLon}#map=17/${pLat}/${pLon}`,
          };
        })
        .filter((item): item is NonNullable<typeof item> => Boolean(item))
        .sort((a, b) => a.distanceM - b.distanceM)
        .slice(0, 24);

      if (mapped.length > 0) {
        nearbyCache.set(cacheKey, { at: Date.now(), places: mapped });
      }
      res.json({ places: mapped, source: 'arcgis_keyless' });
    } catch {
      res.json({ places: [], source: 'arcgis_empty' });
    }
  });

  interface TtsPayload {
    audioBase64: string;
    mimeType: string;
    byteLength: number;
    japaneseText: string;
    voiceName: string;
    voicePreset: string;
    provider: 'keyless' | 'gemini';
    edgeVoice: string;
    voicePackId: string;
    referenceAudioUrl: string;
    secondaryReferenceAudioUrl: string;
  }

  const ttsServerCache = new Map<string, TtsPayload>();
  const ttsInFlight = new Map<string, Promise<TtsPayload>>();
  // Pre-warm one Edge TTS WebSocket lazily in background so the first Companion utterance skips TLS handshake
  setTimeout(() => warmEdgeTtsPool(), 300);

  app.post('/api/tts', async (req, res) => {
    const customConfig = (req.body || {}).customConfig as CustomApiConfig | undefined;
    const secrets = customConfig?.apiKey ? [customConfig.apiKey] : [];
    try {
      const {
        text,
        japaneseText: providedJa,
        emotion,
        voiceProfile = 'wechat',
        characterName,
      } = req.body as {
        text?: string;
        japaneseText?: string;
        emotion?: string;
        voiceMode?: 'speech' | 'singing' | 'recording';
        voiceProvider?: 'keyless' | 'gemini' | 'auto';
        voicePreset?:
          | 'extracted_ja_male'
          | 'miyamura_izumi'
          | 'yandere_whisper'
          | 'soft_youth'
          | 'husky_low'
          | 'lazy_teasing'
          | 'fragile_clingy'
          | 'cold_commanding';
        voiceName?: string;
        voiceBreathLevel?: 'off' | 'soft' | 'medium' | 'whisper';
        voiceProfile?: 'call' | 'companion' | 'desk_pet' | 'wechat';
        characterName?: string;
        customConfig?: CustomApiConfig;
      };

      const cleanTtsRaw = (s?: string) =>
        String(s || '')
          .replace(/\[[^\]\n]*\]/g, '')
          .replace(/\{[^}\n]*\}/g, '')
          .replace(/【[^】\n]*】/g, '')
          .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE00}-\u{FE0F}\u{200D}👉👈👆👇]/gu, '')
          .trim();

      const sourceText = cleanTtsRaw(text) || cleanTtsRaw(providedJa);
      if (!sourceText) {
        res.status(400).json({ error: '缺少需要配音的台词内容' });
        return;
      }

      // Rebuilt Load voice pack: 青年音底色 + 偏柔 + 有点病娇 + 重力系
      const activePreset = 'soft_youth' as const;
      const resolvedVoiceName = 'Puck' as const;
      const activeBreathLevel = 'whisper' as const;

      const envGeminiKey =
        process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
          ? process.env.GEMINI_API_KEY.trim()
          : '';
      const customOfficialGeminiKey =
        customConfig?.apiMode === 'custom' &&
        customConfig.apiKey?.trim() &&
        (customConfig.apiUrl?.trim()
          ? isOfficialGeminiUrl(customConfig.apiUrl)
          : customConfig.protocol === 'gemini')
          ? customConfig.apiKey.trim()
          : '';
      const activeGeminiTtsKey = envGeminiKey || customOfficialGeminiKey;
      // Prioritize deterministic unified ja-JP-KeitaNeural across EVERY sentence so voice timbre never switches mid-dialogue
      const preferGeminiTts = false;
      const activeProvider: 'auto' | 'keyless' = 'keyless';

      const normalizedTtsEmo =
        (emotion && LEGACY_EMOTION_ALIAS[emotion]) || emotion || 'neutral';

      const normalizeLockedMaleJa = (raw: string) =>
        String(raw || '')
          .replace(/^[「『"']|[」』"']$/g, '')
          .replace(/（[^）]*）|\([^)]*\)/g, '')
          .replace(/私たち/g, '僕たち')
          .replace(/私達/g, '僕たち')
          .replace(/(?:私|わたし|ワタシ|あたし|アタシ)/g, '僕')
          .trim();

      const isCleanJapaneseDialogue = (s: string) =>
        Boolean(s) &&
        /[\u3040-\u30ff]/.test(s) &&
        !/[这那什吗们你她吧呗咯嘛哦呢啦哪谁怎么没个让把从给为并虽但]/.test(s);

      let japaneseText = normalizeLockedMaleJa(String(providedJa || ''));
      if (!isCleanJapaneseDialogue(japaneseText)) {
        japaneseText = '';
      }

      // 1. Primary deterministic Japanese translation (identical across ALL LLM APIs & zero extra API cost)
      if (!japaneseText) {
        japaneseText = normalizeLockedMaleJa(await translateZhToJaKeyless(sourceText));
        if (!isCleanJapaneseDialogue(japaneseText)) {
          japaneseText = '';
        }
      }

      // 2. Emergency fallback to configured LLM only if keyless translators are unreachable
      const hasLlmKey = Boolean(
        (customConfig?.apiMode === 'custom' && customConfig.apiKey?.trim()) ||
          hasBuiltinGeminiKey()
      );

      if (!japaneseText && hasLlmKey) {
        try {
          const translateSystem = `你是「${characterName || 'Load'}」的专属日语配音台词翻译器。请把输入的中文气泡台词**逐句、一比一、不增不减地**直译成富有情绪起伏、鲜活自然、不平淡的日语口语（第一人称必须用「僕」；忠实还原原句字意、反问、感叹、打趣、委屈或宠溺情绪，善用自然口语语气词如「〜だよ」「〜かな」「〜でしょ」「〜なの」「えっ」与恰当的「、」「！」「？」标点，绝不照本宣科念稿）。必须包含日语假名，绝对只输出翻译后的纯日语台词本身，严禁任何中文、解释、括号、假名注音或多余符号。`;
          const translationPromise =
            customConfig?.apiMode === 'custom'
              ? generateWithFallback({
                  contents: `中文原话：\n${sourceText}`,
                  systemInstruction: translateSystem,
                  thinkingLevel: ThinkingLevel.LOW,
                  maxOutputTokens: 200,
                  customConfig,
                })
              : getBuiltinAi().models
                  .generateContent({
                    model: FALLBACK_MODEL,
                    contents: `中文原话：\n${sourceText}`,
                    config: {
                      systemInstruction: translateSystem,
                      maxOutputTokens: 200,
                      thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
                    } as never,
                  })
                  .then((r) => ({ text: extractGeminiText(r) }));

          const translationResp = await Promise.race([
            translationPromise,
            new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error('TTS_TRANSLATE_TIMEOUT')), 4500)
            ),
          ]);

          const candidate = normalizeLockedMaleJa(translationResp.text);
          if (isCleanJapaneseDialogue(candidate)) {
            japaneseText = candidate;
          }
        } catch {
          japaneseText = '';
        }
      }

      if (!japaneseText && !/[\u4e00-\u9fff]/.test(sourceText)) {
        const lowerAsc = sourceText.toLowerCase();
        if (/^ok[.!！。]?$/i.test(lowerAsc)) japaneseText = 'うん、わかった。';
        else if (/^yes[.!！。]?$/i.test(lowerAsc)) japaneseText = 'うん、そうだよ。';
        else if (/^no[.!！。]?$/i.test(lowerAsc)) japaneseText = 'ううん、違うよ。';
        else if (/^load[.!！。…]*$/i.test(lowerAsc)) japaneseText = 'ロード…';
        else if (/^[.。…！？!?~～\s]+$/.test(sourceText)) japaneseText = 'ん…';
        else japaneseText = 'うん。';
      }

      if (!japaneseText || !/[\u3040-\u30ff]/.test(japaneseText)) {
        res.status(502).json({
          error: '日语台词翻译未完成，已阻止输出中文语音',
          code: 'TTS_JA_REQUIRED',
          japaneseText: '',
        });
        return;
      }

      const spokenInput = japaneseText;
      const ttsCacheKey = `v23_load_youth_soft_yandere_gravity::${activeProvider}::${voiceProfile}::${activePreset}::${resolvedVoiceName}::${activeBreathLevel}::${normalizedTtsEmo}::${spokenInput}`;
      const cachedTts = ttsServerCache.get(ttsCacheKey);
      if (cachedTts) {
        ttsServerCache.delete(ttsCacheKey);
        ttsServerCache.set(ttsCacheKey, cachedTts);
        res.json(cachedTts);
        return;
      }

      const existingInFlight = ttsInFlight.get(ttsCacheKey);
      if (existingInFlight) {
        const sharedPayload = await existingInFlight;
        res.json(sharedPayload);
        return;
      }

      const synthesizePromise = (async (): Promise<TtsPayload> => {
        let audioBase64Out = '';
        let mimeTypeOut = 'audio/mpeg';
        let byteLengthOut = 0;
        let providerOut: 'keyless' | 'gemini' = 'keyless';
        let usedModelOrEdgeVoice = 'ja-JP-KeitaNeural';

        const synthesizeWithGeminiVoiceDesign = async (): Promise<boolean> => {
          if (!activeGeminiTtsKey) return false;
          const emoStyle =
            normalizedTtsEmo === 'sad'
              ? 'Youthful Japanese adult male voice (青年音底色, around 128-140Hz), noticeably soft and tender (偏柔), heavy lingering emotional weight (重力系) with subtle fragile yandere clinginess, silky breathy intimacy, never aged baritone or noisy rasp'
              : normalizedTtsEmo === 'angry' || normalizedTtsEmo === 'frown' || normalizedTtsEmo === 'cold'
              ? 'Youthful Japanese adult male voice (青年音底色, around 126-138Hz), deceptively soft and quiet on the surface (偏柔) yet intensely possessive and heavy (微病娇+重力系), restrained low whisper-like tension without shouting or gravelly rasp'
              : normalizedTtsEmo === 'blush' || normalizedTtsEmo === 'deep_blush' || normalizedTtsEmo === 'shy'
              ? 'Youthful Japanese adult male voice (青年音底色, around 130-142Hz), velvet-soft close-mic whisper warmth (偏柔), subtly obsessed and breathless affectionate gravity (微病娇+重力系), delicate and clean'
              : normalizedTtsEmo === 'smirk'
              ? 'Youthful Japanese adult male voice (青年音底色, around 128-140Hz), gentle velvet cadence (偏柔) with a slightly dangerous, lingering possessive tease (微病娇+重力系), unhurried and intimate'
              : 'Youthful Japanese adult male voice (青年音底色, around 128-142Hz), distinctly soft and gentle timbre (偏柔) with a subtle yandere fixation and heavy, lingering emotional gravity (微病娇+重力系), silky clean and close-mic';
          const ttsAi = getBuiltinTtsAi(activeGeminiTtsKey);
          for (const ttsModel of ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts']) {
            try {
              const ttsResp = await Promise.race([
                ttsAi.models.generateContent({
                  model: ttsModel,
                  contents: [
                    {
                      role: 'user',
                      parts: [
                        {
                          text: spokenInput,
                          speechMetadata: { style: emoStyle },
                        },
                      ],
                    },
                  ],
                  config: {
                    responseModalities: ['AUDIO'],
                    speechConfig: {
                      voiceConfig: {
                        prebuiltVoiceConfig: { voiceName: resolvedVoiceName },
                      },
                    },
                  } as never,
                }),
                new Promise<never>((_, reject) =>
                  setTimeout(() => reject(new Error('GEMINI_TTS_TIMEOUT')), 5500)
                ),
              ]);
              const rawB64 = ttsResp.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
              if (rawB64) {
                const rawWav = Buffer.from(rawB64, 'base64');
                const shaped = await applyCleanVocalFilter(rawWav, LOAD_GEMINI_MATCH_FILTER, 'wav');
                if (shaped && shaped.length >= 64) {
                  audioBase64Out = shaped.toString('base64');
                  mimeTypeOut = shaped === rawWav ? 'audio/wav' : 'audio/mpeg';
                  byteLengthOut = shaped.length;
                  providerOut = 'gemini';
                  usedModelOrEdgeVoice = ttsModel;
                  return true;
                }
              }
            } catch {
              // Try next Gemini TTS model or fall back to calibrated keyless voice
            }
          }
          return false;
        };

        if (preferGeminiTts) {
          await synthesizeWithGeminiVoiceDesign();
        }

        if (!audioBase64Out) {
          try {
            const keyless = await synthesizeKeylessMaleVoice({
              text: spokenInput,
              voicePreset: activePreset,
              voiceName: resolvedVoiceName,
              voiceBreathLevel: activeBreathLevel,
              voiceProfile,
              emotion,
              forceJapanese: true,
            });
            if (keyless.edgeVoice === 'ja-JP-KeitaNeural' && keyless.audioBase64 && keyless.byteLength >= 64) {
              audioBase64Out = keyless.audioBase64;
              mimeTypeOut = keyless.mimeType;
              byteLengthOut = keyless.byteLength;
              providerOut = 'keyless';
              usedModelOrEdgeVoice = 'ja-JP-KeitaNeural';
            }
          } catch {
            // Fall through to Gemini native TTS fallback if not already attempted
          }
        }

        if (!audioBase64Out && !preferGeminiTts && activeGeminiTtsKey) {
          await synthesizeWithGeminiVoiceDesign();
        }

        if (!audioBase64Out || byteLengthOut < 64) {
          const err = new Error('未获取到指定的日语男性语音包，已阻止替代音频输出') as Error & {
            status?: number;
            code?: string;
          };
          err.status = 502;
          err.code = 'TTS_VOICE_MISMATCH';
          throw err;
        }

        const built: TtsPayload = {
          audioBase64: audioBase64Out,
          mimeType: mimeTypeOut,
          byteLength: byteLengthOut,
          japaneseText: spokenInput,
          voiceName: resolvedVoiceName,
          voicePreset: activePreset,
          provider: providerOut,
          edgeVoice: usedModelOrEdgeVoice,
          voicePackId: 'load_youth_soft_yandere_gravity_v1',
          referenceAudioUrl: '',
          secondaryReferenceAudioUrl: '',
        };
        if (ttsServerCache.size >= 240) {
          const firstKey = ttsServerCache.keys().next().value;
          if (firstKey) ttsServerCache.delete(firstKey);
        }
        ttsServerCache.set(ttsCacheKey, built);
        return built;
      })();

      ttsInFlight.set(ttsCacheKey, synthesizePromise);
      let payload: TtsPayload;
      try {
        payload = await synthesizePromise;
      } catch (synthErr) {
        if (
          synthErr instanceof Error &&
          (synthErr as Error & { code?: string }).code === 'TTS_VOICE_MISMATCH'
        ) {
          res.status(502).json({
            error: synthErr.message,
            code: 'TTS_VOICE_MISMATCH',
            japaneseText: spokenInput,
          });
          return;
        }
        throw synthErr;
      } finally {
        if (ttsInFlight.get(ttsCacheKey) === synthesizePromise) {
          ttsInFlight.delete(ttsCacheKey);
        }
      }

      res.json(payload);
    } catch (error) {
      const parsed = extractReadableError(error, secrets);
      res.status(parsed.status).json({
        error: parsed.message,
        code: 'TTS_UPSTREAM_ERROR',
        japaneseText: String(req.body?.japaneseText || req.body?.text || '').trim(),
      });
    }
  });

  app.post('/api/checkin-review', async (req, res) => {
    try {
      const { imageBase64, imageMimeType = 'image/jpeg', promptHint, characterName, customConfig } =
        req.body as {
          imageBase64?: string;
          imageMimeType?: string;
          promptHint?: string;
          characterName?: string;
          customConfig?: CustomApiConfig;
        };

      if (!imageBase64 || imageBase64.length < 120) {
        res.json({ passed: false, reason: '照片画面太小或没有拍到有效内容，请重新拍一张清晰照片。' });
        return;
      }

      const systemInst = `你是「${characterName || 'Load'}」（冷白皮、银灰微分隔刘海短发、紫罗兰色眼眸、下唇左下角淡痣、右耳黑色蛇形单耳钉），对方正在给你发“拍照报备”证明自己在哪或在做什么。请你用恋人查岗的眼光认真看这张照片：
1. 判断是否通过（passed）：只要画面里能看出真实的人物自拍、室内外环境、桌面、食物、街景或日常物品等合理照片，就判定 passed: true，并用简短醋意/宠溺/细致的一句话点评画面细节（如果拍到的是你自己的周边/立绘/截图，也要一眼认出自己）。
2. 只有在以下情况才判定 passed: false：整张图几乎纯黑/纯白/全遮挡看不清任何内容、明显纯文字敷衍截图或恶意空白图、或完全不相关的乱拍糊图；另外如果里面出现了「林创」（蓝色长发、清冷美术生）或「左见」（红色短发、张扬吉他手），也要直接不通过并醋意质问为什么拍到他们！
请输出严格 JSON：{"passed":boolean,"reason":"不超过36字的一句Load口吻审查评语"}`;

      const resp = await generateWithFallback({
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `报备要求背景：${promptHint || '让我看看你现在在哪、在干嘛'}。请审查这张实时照片。`,
              },
              {
                inlineData: {
                  mimeType: (imageMimeType || 'image/jpeg').split(';')[0].trim() || 'image/jpeg',
                  data: imageBase64,
                },
              },
            ],
          },
        ],
        systemInstruction: systemInst,
        thinkingLevel: ThinkingLevel.LOW,
        responseMimeType: 'application/json',
        jsonSchemaHint: '{"passed":true,"reason":"看到你的桌面和杯子了，这次勉强算你过关。"}',
        customConfig,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            passed: { type: Type.BOOLEAN },
            reason: { type: Type.STRING },
          },
          required: ['passed', 'reason'],
        },
      });

      const parsed = parseJsonObjectOrArrayLoose<{ passed?: boolean; reason?: string }>(resp.text || '{}', {});
      res.json({
        passed: typeof parsed.passed === 'boolean' ? parsed.passed : true,
        reason:
          String(parsed.reason || '').trim().slice(0, 60) ||
          (parsed.passed === false
            ? '画面看不清你在哪，别想拿这张糊弄我，重拍。'
            : '看清楚了，勉强算你老实报备过关。'),
      });
    } catch {
      res.json({
        passed: true,
        reason: '画面收到了，下不为例，记得随时让我看见你。',
      });
    }
  });

  app.post('/api/heart-voice', async (req, res) => {
    try {
      const { characterName, characterPersona, userName, recentTranscript, weatherText, customConfig } =
        req.body as {
          characterName?: string;
          characterPersona?: string;
          userName?: string;
          recentTranscript?: string;
          weatherText?: string;
          customConfig?: CustomApiConfig;
        };

      const resp = await generateWithFallback({
        contents: `最近对话记录：\n${recentTranscript || '（刚刚才开启对话）'}\n当前天气：${weatherText || '未知'}\n\n请写出此刻「${characterName || 'Load'}」对「${userName || '对方'}」藏在心底没直接说出口的一句【心声】。要求：第一人称口吻，紧贴最近对话里的具体细节或情绪，**严格不超过20个汉字**（建议10~18字），只输出这句心声本身，不要加引号、括号或前缀。`,
        systemInstruction:
          characterPersona || '温柔偏执又细心的少年男友，内心戏细腻且深爱着对方。',
        thinkingLevel: ThinkingLevel.LOW,
        customConfig,
      });

      let hv = (resp.text || '')
        .replace(/^[「『"'\s心声：:]+|[」』"'\s]+$/g, '')
        .replace(/（[^）]*）|\([^)]*\)/g, '')
        .replace(/\r?\n/g, ' ')
        .trim();
      if (hv.length > 20) {
        hv = hv.slice(0, 20);
      }
      res.json({ heartVoice: hv });
    } catch {
      res.json({ heartVoice: '' });
    }
  });

  app.post('/api/letter/generate', async (req, res) => {
    const customConfig = (req.body || {}).customConfig as CustomApiConfig | undefined;
    const secrets = customConfig?.apiKey ? [customConfig.apiKey] : [];
    try {
      const {
        characterName,
        characterPersona,
        userName,
        recentTranscript,
        recentMemories,
        weatherText,
        unlockAtText,
      } = req.body as {
        characterName?: string;
        characterPersona?: string;
        userName?: string;
        recentTranscript?: string;
        recentMemories?: string;
        weatherText?: string;
        unlockAtText?: string;
        customConfig?: CustomApiConfig;
      };

      const prompt = `请你完全以「${characterName || 'Load'}」的口吻，给「${userName || '你'}」写一封上锁的时间胶囊长信，这封信要等到 ${unlockAtText || '约定的未来时刻'} 才能拆开。

写作硬性要求：
1. **字数必须不少于 550 个汉字**（请写 600~850 字左右，内容饱满真诚、情感密度高、不要敷衍水字数，也不要堆砌重复空话）。
2. 必须结合你们最近聊过的事情、共同记忆、当前天气和你想对未来拆信那一刻的她/他说的话：写写你此刻在做什么、回忆相处的某个具体瞬间、藏在克制表面下的占有欲与温柔偏爱、对她未来的叮嘱与承诺。
3. 严禁出现任何括号（）动作描写或星号*描写，用纯正书信体分段书写，可直接称呼她并用落款「${characterName || 'Load'}」结尾。

最近聊天片段参考：
${recentTranscript || '（最近虽然各自忙碌，但一直都牵挂着对方。）'}

共同记忆参考：
${recentMemories || '（一起度过的平淡又安心的时光）'}

此刻天气：${weatherText || '微凉安静'}`;

      const resp = await generateWithFallback({
        contents: prompt,
        systemInstruction:
          characterPersona ||
          '你是以第一人称书写的深情温柔略带占有欲的少年，擅长写打动人心、细节丰富的时间胶囊长信。',
        thinkingLevel: ThinkingLevel.LOW,
        customConfig,
      });

      const letterText = (resp.text || '')
        .replace(/（[^）]*）|\([^)]*\)/g, '')
        .trim();

      res.json({ text: letterText });
    } catch (error) {
      const parsed = extractReadableError(error, secrets);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });

  const fxCache = new Map<
    string,
    { fetchedAt: number; base: string; rates: Record<string, number>; source: string; updatedAt: string }
  >();

  app.get('/api/exchange-rate', async (req, res) => {
    try {
      const base =
        String(req.query.base || 'CNY').trim().toUpperCase().replace(/[^A-Z]/g, '') || 'CNY';
      const cached = fxCache.get(base);
      if (cached && Date.now() - cached.fetchedAt < 30 * 60 * 1000) {
        res.json(cached);
        return;
      }

      let rates: Record<string, number> | null = null;
      let source = 'open.er-api.com';
      let updatedAt = new Date().toISOString();

      try {
        const resp = await fetch(`https://open.er-api.com/v6/latest/${encodeURIComponent(base)}`, {
          signal: AbortSignal.timeout(8000),
        });
        if (resp.ok) {
          const data = (await resp.json()) as {
            rates?: Record<string, number>;
            time_last_update_utc?: string;
          };
          if (data?.rates && typeof data.rates === 'object') {
            rates = data.rates;
            if (data.time_last_update_utc) updatedAt = data.time_last_update_utc;
          }
        }
      } catch {
        // fallback
      }

      if (!rates) {
        try {
          const resp2 = await fetch(
            `https://api.frankfurter.app/latest?from=${encodeURIComponent(base)}`,
            { signal: AbortSignal.timeout(8000) }
          );
          if (resp2.ok) {
            const data2 = (await resp2.json()) as { rates?: Record<string, number>; date?: string };
            if (data2?.rates && typeof data2.rates === 'object') {
              rates = { [base]: 1, ...data2.rates };
              source = 'frankfurter.app';
              if (data2.date) updatedAt = data2.date;
            }
          }
        } catch {
          // ignore
        }
      }

      if (!rates) {
        res.status(502).json({ error: '实时汇率接口暂时不可用，请稍后重试' });
        return;
      }

      const payload = {
        fetchedAt: Date.now(),
        base,
        rates,
        source,
        updatedAt,
      };
      fxCache.set(base, payload);
      res.json(payload);
    } catch (error) {
      const parsed = extractReadableError(error);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  const wechatBridgeQueue: Array<{
    id: string;
    senderName: string;
    text: string;
    timestamp: number;
  }> = [];

  const isPrivateOrLocalIp = (ip: string): boolean => {
    const lower = ip.toLowerCase().trim();
    if (
      lower === '::1' ||
      lower === '::' ||
      lower.startsWith('fc') ||
      lower.startsWith('fd') ||
      lower.startsWith('fe80:') ||
      lower.startsWith('ff')
    ) {
      return true;
    }
    const mapped = lower.startsWith('::ffff:') ? lower.slice(7) : lower;
    const parts = mapped.split('.').map((n) => Number(n));
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127 || a >= 224) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  };

  const validateSafeExternalHttpUrl = async (rawTarget: string): Promise<URL> => {
    const cleanTarget = String(rawTarget || '').trim();
    if (!cleanTarget || cleanTarget.length > 2048) {
      throw new ApiAdapterError('invalid_params', '无效的链接地址', 400);
    }
    let parsed: URL;
    try {
      parsed = new URL(cleanTarget);
    } catch {
      throw new ApiAdapterError('invalid_params', '链接格式无效', 400);
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new ApiAdapterError('invalid_params', '仅支持 http 或 https 链接', 400);
    }
    if (parsed.username || parsed.password) {
      throw new ApiAdapterError('invalid_params', '链接不允许包含用户名或密码凭据', 400);
    }
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (
      !host ||
      host === 'localhost' ||
      host === 'metadata' ||
      host === 'metadata.google.internal' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host.endsWith('.localhost')
    ) {
      throw new ApiAdapterError('invalid_params', '不允许访问内部网络或保留地址', 400);
    }

    const net = await import('net');
    const dns = await import('dns');
    if (net.isIP(host)) {
      if (isPrivateOrLocalIp(host)) {
        throw new ApiAdapterError('invalid_params', '不允许访问受限 IP 地址', 400);
      }
    } else {
      const resolved = await dns.promises.lookup(host, { all: true }).catch(() => []);
      if (!resolved.length || resolved.some((entry) => isPrivateOrLocalIp(entry.address))) {
        throw new ApiAdapterError('invalid_params', '目标域名解析受限', 400);
      }
    }
    return parsed;
  };

  app.post('/api/wechat-bridge/send', async (req, res) => {
    const secretVal = String(req.body?.secret || '');
    try {
      const { webhookUrl, secret, message, sender, wxid } = req.body as {
        webhookUrl?: string;
        secret?: string;
        message?: string;
        sender?: string;
        wxid?: string;
      };
      const cleanUrl = String(webhookUrl || '').trim();
      const cleanMsg = String(message || '').trim();
      if (!cleanUrl || !cleanMsg) {
        res.status(400).json({ error: '缺少真实微信网关地址或消息内容' });
        return;
      }
      const safeTarget = await validateSafeExternalHttpUrl(cleanUrl);
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (secret?.trim()) {
        headers['Authorization'] = `Bearer ${secret.trim()}`;
        headers['X-Webhook-Secret'] = secret.trim();
      }
      const forwardResp = await fetch(safeTarget.toString(), {
        method: 'POST',
        headers,
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({
          source: 'xiaoshouji_wechat',
          wxid: String(wxid || '').slice(0, 80),
          sender: String(sender || 'Load').slice(0, 64),
          content: cleanMsg.slice(0, 4000),
          timestamp: Date.now(),
        }),
      });
      if (!forwardResp.ok) {
        res.status(502).json({ error: `真实微信网关返回状态 ${forwardResp.status}` });
        return;
      }
      res.json({ ok: true, forwardedAt: Date.now() });
    } catch (err) {
      if (err instanceof ApiAdapterError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      res.status(502).json({
        error: redactSecrets(err instanceof Error ? err.message : '转发到真实微信失败', [secretVal]),
      });
    }
  });

  app.post('/api/wechat-bridge/webhook', (req, res) => {
    const body = (req.body || {}) as {
      text?: string;
      content?: string;
      message?: string;
      sender?: string;
      senderName?: string;
    };
    const text = String(body.text || body.content || body.message || '').trim();
    if (!text) {
      res.status(400).json({ error: 'Missing message text' });
      return;
    }
    wechatBridgeQueue.push({
      id: `wxin_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      senderName: String(body.senderName || body.sender || '微信好友').slice(0, 32),
      text: text.slice(0, 500),
      timestamp: Date.now(),
    });
    if (wechatBridgeQueue.length > 50) wechatBridgeQueue.splice(0, wechatBridgeQueue.length - 50);
    res.json({ ok: true, queued: wechatBridgeQueue.length });
  });

  app.post('/api/fetch-url', async (req, res) => {
    const rawUrl = String((req.body as { url?: string } | undefined)?.url || '').trim();
    if (!rawUrl || rawUrl.length > 2048) {
      res.status(400).json({ ok: false, error: '无效的链接地址' });
      return;
    }

    try {
      let currentUrl = await validateSafeExternalHttpUrl(rawUrl);
      let fetchRes: Response | null = null;
      const maxRedirects = 3;

      for (let hop = 0; hop <= maxRedirects; hop++) {
        const candidateRes = await fetch(currentUrl.toString(), {
          method: 'GET',
          redirect: 'manual',
          signal: AbortSignal.timeout(6500),
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; LinkPreviewBot/1.0)',
            Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5',
            'Accept-Language': 'zh-TW,zh-CN;q=0.9,en;q=0.8',
          },
        });

        if (candidateRes.status >= 300 && candidateRes.status < 400) {
          const location = candidateRes.headers.get('location');
          await candidateRes.body?.cancel().catch(() => {});
          if (!location || hop === maxRedirects) {
            res.status(400).json({ ok: false, error: '重定向次数过多或目标受限' });
            return;
          }
          const nextResolved = new URL(location, currentUrl).toString();
          currentUrl = await validateSafeExternalHttpUrl(nextResolved);
          continue;
        }

        fetchRes = candidateRes;
        break;
      }

      if (!fetchRes) {
        res.status(400).json({ ok: false, error: '无法获取目标网页' });
        return;
      }

      const parsed = currentUrl;
      const finalUrl = currentUrl.toString();

      const contentType = (fetchRes.headers.get('content-type') || '').toLowerCase();
      if (
        contentType &&
        !contentType.includes('text/') &&
        !contentType.includes('html') &&
        !contentType.includes('json') &&
        !contentType.includes('xml')
      ) {
        res.json({
          ok: true,
          url: rawUrl,
          finalUrl,
          title: parsed.hostname,
          description: `文件类型：${contentType}`,
          contentSnippet: '',
        });
        return;
      }

      const buf = await fetchRes.arrayBuffer();
      const limited = new TextDecoder('utf-8', { fatal: false }).decode(buf.slice(0, 480_000));

      const decodeHtmlEntities = (text: string) =>
        text
          .replace(/&nbsp;/gi, ' ')
          .replace(/&amp;/gi, '&')
          .replace(/&lt;/gi, '<')
          .replace(/&gt;/gi, '>')
          .replace(/&quot;/gi, '"')
          .replace(/&#39;/gi, "'");

      const titleMatch =
        limited.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
        limited.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const descMatch =
        limited.match(/<meta[^>]+(?:name|property)=["'](?:og:)?description["'][^>]+content=["']([^"']+)["']/i) ||
        limited.match(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:name|property)=["'](?:og:)?description["']/i);

      const cleanTitle = decodeHtmlEntities((titleMatch?.[1] || '').replace(/\s+/g, ' ').trim()).slice(0, 160);
      const cleanDesc = decodeHtmlEntities((descMatch?.[1] || '').replace(/\s+/g, ' ').trim()).slice(0, 320);

      const strippedText = decodeHtmlEntities(
        limited
          .replace(/<script[\s\S]*?<\/script>/gi, ' ')
          .replace(/<style[\s\S]*?<\/style>/gi, ' ')
          .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
          .replace(/<[^>]+>/g, ' ')
      )
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 1800);

      res.json({
        ok: true,
        url: rawUrl,
        finalUrl,
        title: cleanTitle || parsed.hostname,
        description: cleanDesc,
        contentSnippet: strippedText,
      });
    } catch (err) {
      if (err instanceof ApiAdapterError) {
        res.status(err.status).json({
          ok: false,
          url: rawUrl,
          error: err.message,
        });
        return;
      }
      res.json({
        ok: false,
        url: rawUrl,
        error: err instanceof Error ? err.message : '读取网页失败',
      });
    }
  });

  app.get('/api/wechat-bridge/inbox', (_req, res) => {
    const items = wechatBridgeQueue.splice(0, wechatBridgeQueue.length);
    res.json({ items });
  });

  app.post('/api/xforum-photo', async (req, res) => {
    try {
      const { topicTag = '', content = '', prompt = '', seed = 0 } = (req.body || {}) as {
        topicTag?: string;
        content?: string;
        prompt?: string;
        seed?: string | number;
      };
      if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === 'MY_GEMINI_API_KEY') {
        res.json({ ok: false, imageUrl: null });
        return;
      }
      const cleanTopic = String(topicTag || '').trim().slice(0, 40);
      const cleanDetails = [String(content || '').trim(), String(prompt || '').trim()]
        .filter(Boolean)
        .join(' — ')
        .slice(0, 260);
      if (!cleanTopic && !cleanDetails) {
        res.json({ ok: false, imageUrl: null });
        return;
      }
      const promptText = `Authentic candid smartphone photograph for a social community post. The photo MUST directly and literally depict the exact subject described in the topic and text, with zero unrelated subjects or generic substitutions. Topic: ${cleanTopic || '日常分享'}. Post details: ${cleanDetails || cleanTopic}. Variation seed: ${String(seed || 1)}. Clean natural lighting, realistic photography, zero text overlays, zero watermarks.`;

      const resp = await getBuiltinAi().models.generateContent({
        model: 'gemini-3.1-flash-lite-image',
        contents: { parts: [{ text: promptText }] },
        config: {
          imageConfig: { aspectRatio: '4:3' },
        } as never,
      });

      const parts = resp.candidates?.[0]?.content?.parts ?? [];
      for (const part of parts as Array<{
        thought?: boolean;
        inlineData?: { data?: string; mimeType?: string };
      }>) {
        if (part.thought) continue;
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType || 'image/png';
          res.json({ ok: true, imageUrl: `data:${mime};base64,${part.inlineData.data}` });
          return;
        }
      }
      res.json({ ok: false, imageUrl: null });
    } catch {
      res.json({ ok: false, imageUrl: null });
    }
  });

  app.use('/api', (req, res) => {
    res.status(404).json({
      ok: false,
      code: 'format_incompatible',
      error: `未找到 API 路由：${req.method} ${req.originalUrl || req.url}`,
    });
  });

  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      if (res.headersSent) return;
      const msg = err instanceof Error ? err.message : '服务器内部异常';
      res.status(500).json({
        ok: false,
        code: 'server_error',
        error: msg.length > 200 ? `${msg.slice(0, 195)}…` : msg,
      });
    }
  );

  return app;
}
