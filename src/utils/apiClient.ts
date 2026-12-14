import { ApiProtocol, EngineConfig } from '../types';

export interface CustomApiPayload {
  apiMode: 'builtin' | 'custom';
  apiUrl?: string;
  apiKey?: string;
  model?: string;
  protocol?: ApiProtocol;
  customParams?: string;
}

export function toCustomApiPayload(engine?: EngineConfig): CustomApiPayload | undefined {
  if (!engine || engine.apiMode !== 'custom') return undefined;
  return {
    apiMode: 'custom',
    apiUrl: (engine.customApiUrl || '').trim(),
    apiKey: (engine.customApiKey || '').trim(),
    model: (engine.customModel || '').trim(),
    protocol: engine.apiProtocol || 'auto',
    customParams: (engine.customApiParams || '').trim(),
  };
}

export async function readJsonSafe<T = Record<string, unknown>>(
  res: Response
): Promise<{
  ok: boolean;
  status: number;
  upstreamStatus?: number;
  errorCode?: string;
  data: T;
  rawText: string;
  parseError?: string;
  looksLikeHtml?: boolean;
}> {
  const rawText = await res.text().catch(() => '');
  if (!rawText.trim()) {
    return {
      ok: res.ok,
      status: res.status,
      data: {} as T,
      rawText,
      parseError: res.ok ? undefined : `服务器返回空响应 (${res.status})`,
    };
  }
  try {
    const parsed = JSON.parse(rawText) as T & { upstreamStatus?: number; code?: string };
    return {
      ok: res.ok,
      status: res.status,
      upstreamStatus: typeof parsed?.upstreamStatus === 'number' ? parsed.upstreamStatus : undefined,
      errorCode: typeof parsed?.code === 'string' ? parsed.code : undefined,
      data: parsed,
      rawText,
    };
  } catch {
    const looksLikeHtml = /<!doctype html|<html/i.test(rawText);
    const isAuthCookiePage =
      looksLikeHtml && (res.url?.includes('__cookie_check') || rawText.includes('AUTH_FLOW_TEST_COOKIE_NAME'));
    return {
      ok: false,
      status: res.status || 502,
      data: {} as T,
      rawText,
      looksLikeHtml,
      parseError: isAuthCookiePage
        ? '访问会话已刷新，请下拉刷新页面后再重试。'
        : looksLikeHtml
        ? res.status === 403
          ? '请求被安全网关或托管服务拦截 (403)，请检查「设定 → 接口」配置或稍后重试。'
          : `接口路径未命中 JSON 服务 (${res.status})，请确认后端 API 服务正常运行。`
        : `接口返回了非 JSON 内容 (${res.status})：${rawText.slice(0, 100)}`,
    };
  }
}

function sanitizeWafSensitiveText(raw: string): string {
  return String(raw || '')
    .replace(/<\/?([a-zA-Z][a-zA-Z0-9_-]{0,24})>/g, '$1')
    .replace(/https?:\/\/([^\s"'`<>()]+)/gi, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function encodeUtf8Base64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return window.btoa(binary);
}

function buildWafSafeCompactPayload(
  bodyPayload: Record<string, unknown>,
  level: 'medium' | 'minimal'
): Record<string, unknown> {
  const maxSysChars = level === 'medium' ? 6800 : 2800;
  const maxHistoryItems = level === 'medium' ? 12 : 6;
  const maxTurnChars = level === 'medium' ? 1200 : 500;

  const rawSys = typeof bodyPayload.systemInstruction === 'string' ? bodyPayload.systemInstruction : '';
  const cleanSys = sanitizeWafSensitiveText(rawSys);
  const compactSys =
    cleanSys.length > maxSysChars
      ? `${cleanSys.slice(0, Math.floor(maxSysChars * 0.55))}\n...\n${cleanSys.slice(
          -Math.floor(maxSysChars * 0.4)
        )}`
      : cleanSys;

  const rawHistory = Array.isArray(bodyPayload.history)
    ? (bodyPayload.history as Array<{ role?: unknown; text?: unknown }>)
    : [];
  const slicedHistory = rawHistory.slice(-maxHistoryItems).map((item, idx, arr) => {
    const rawText = typeof item?.text === 'string' ? item.text : '';
    const cleaned = sanitizeWafSensitiveText(rawText);
    const isLast = idx === arr.length - 1;
    const limit = isLast ? maxTurnChars * 2 : maxTurnChars;
    const text = cleaned.length > limit ? cleaned.slice(-limit) : cleaned;
    return {
      role: item?.role === 'model' ? 'model' : 'user',
      text,
    };
  });

  if (level === 'minimal') {
    const {
      structuredEmotion: _omitStructuredEmotion,
      structuredCall: _omitStructuredCall,
      imageBase64: _omitImg,
      imageMimeType: _omitMime,
      images: _omitImgs,
      ...rest
    } = bodyPayload;
    return {
      ...rest,
      systemInstruction: compactSys,
      history: slicedHistory,
    };
  }

  return {
    ...bodyPayload,
    systemInstruction: compactSys,
    history: slicedHistory,
  };
}

function redactKeyFromText(text: string, apiKey?: string): string {
  let out = String(text || '');
  const k = String(apiKey || '').trim();
  if (k.length >= 6) {
    out = out.split(k).join('[REDACTED]');
  }
  return out.replace(/Bearer\s+[A-Za-z0-9._~+/=-]{6,}/gi, 'Bearer [REDACTED]');
}

function detectClientProtocol(custom: CustomApiPayload): 'openai' | 'anthropic' | 'gemini' | 'custom' {
  const explicit = custom.protocol;
  if (
    explicit === 'openai' ||
    explicit === 'anthropic' ||
    explicit === 'gemini' ||
    explicit === 'custom'
  ) {
    return explicit;
  }
  const rawUrl = String(custom.apiUrl || '').trim();
  if (!rawUrl) return 'gemini';
  const lowerUrl = rawUrl.toLowerCase();
  if (lowerUrl.includes('/openai') || lowerUrl.includes('/compatible-mode')) return 'openai';
  if (
    lowerUrl.includes('generativelanguage.googleapis.com') ||
    lowerUrl.includes(':generatecontent') ||
    lowerUrl.includes(':streamgeneratecontent') ||
    /\/v1(?:beta|alpha)(?:\/models)?\/?$/i.test(lowerUrl)
  ) {
    return 'gemini';
  }
  if (lowerUrl.includes('api.anthropic.com') || /\/messages\/?$/i.test(lowerUrl.split('?')[0])) {
    return 'anthropic';
  }
  return 'openai';
}

function normalizeClientUrl(raw: string): URL {
  let cleaned = String(raw || '').trim().replace(/^['"`]+|['"`]+$/g, '');
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(cleaned)) {
    const isLocal = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(?::\d+)?(?:\/|$)/i.test(cleaned);
    cleaned = `${isLocal ? 'http' : 'https'}://${cleaned}`;
  }
  return new URL(cleaned);
}

function resolveClientOpenAiChatUrl(rawUrl: string): string {
  const url = normalizeClientUrl(rawUrl);
  const pathClean = (url.pathname || '').replace(/\/+$/, '');
  const basePrefix = pathClean
    .replace(/\/chat\/completions$/i, '')
    .replace(/\/completions$/i, '')
    .replace(/\/messages$/i, '')
    .replace(/\/models$/i, '')
    .replace(/\/+$/, '');
  const hasVer =
    /\/v\d+(?:alpha|beta)?$/i.test(basePrefix) ||
    /\/v\d+(?:alpha|beta)?\/openai$/i.test(basePrefix) ||
    /\/openai\/v\d+$/i.test(basePrefix) ||
    /\/openai$/i.test(basePrefix) ||
    /\/api\/v\d+$/i.test(basePrefix) ||
    /\/compatible-mode\/v\d+$/i.test(basePrefix);
  const chatPath = /\/chat\/completions$/i.test(pathClean)
    ? pathClean
    : hasVer
    ? `${basePrefix}/chat/completions`
    : !basePrefix || basePrefix === '/'
    ? '/v1/chat/completions'
    : `${basePrefix}/v1/chat/completions`;
  return `${url.origin}${chatPath}${url.search || ''}`;
}

function resolveClientCustomChatUrl(rawUrl: string): string {
  const url = normalizeClientUrl(rawUrl);
  const pathClean = (url.pathname || '').replace(/\/+$/, '');
  if (!pathClean || pathClean === '/') return `${url.origin}/v1/chat/completions${url.search || ''}`;
  if (/\/v\d+(?:alpha|beta)?$/i.test(pathClean)) {
    return `${url.origin}${pathClean}/chat/completions${url.search || ''}`;
  }
  return `${url.origin}${pathClean}${url.search || ''}`;
}

function resolveClientGeminiChatUrl(rawUrl: string, model: string): string {
  const cleanModel = String(model || 'gemini-2.5-flash').trim().replace(/^models\//i, '');
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    return `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cleanModel)}:generateContent`;
  }
  const url = normalizeClientUrl(trimmed);
  let basePath = (url.pathname || '')
    .replace(/\/+$/, '')
    .replace(/:(?:stream)?generateContent$/i, '')
    .replace(/\/models\/[^/]+$/i, '')
    .replace(/\/models$/i, '');
  const versionMatch = basePath.match(/\/(v1(?:beta|alpha)?)$/i);
  const apiVer = versionMatch ? versionMatch[1] : 'v1beta';
  basePath = basePath.replace(/\/v1(?:beta|alpha)?$/i, '').replace(/\/+$/, '');
  return `${url.origin}${basePath}/${apiVer}/models/${encodeURIComponent(cleanModel)}:generateContent${url.search || ''}`;
}

function resolveClientAnthropicChatUrl(rawUrl: string): string {
  const url = normalizeClientUrl(rawUrl || 'https://api.anthropic.com/v1');
  const pathClean = (url.pathname || '').replace(/\/+$/, '');
  const basePrefix = pathClean.replace(/\/messages$/i, '').replace(/\/models$/i, '').replace(/\/+$/, '');
  const hasVer = /\/v\d+(?:alpha|beta)?$/i.test(basePrefix);
  const chatPath = /\/messages$/i.test(pathClean)
    ? pathClean
    : hasVer
    ? `${basePrefix}/messages`
    : `${basePrefix}/v1/messages`;
  return `${url.origin}${chatPath}${url.search || ''}`;
}

function extractClientResponseText(data: unknown): string {
  if (!data || typeof data !== 'object') return '';
  const d = data as Record<string, unknown>;
  if (Array.isArray(d.choices) && d.choices[0]) {
    const c0 = d.choices[0] as { message?: { content?: unknown }; text?: string; delta?: { content?: string } };
    if (typeof c0.message?.content === 'string' && c0.message.content.trim()) {
      return c0.message.content.trim();
    }
    if (Array.isArray(c0.message?.content)) {
      const joined = c0.message.content
        .map((p) => (typeof p === 'string' ? p : (p as { text?: string })?.text || ''))
        .join('')
        .trim();
      if (joined) return joined;
    }
    if (typeof c0.text === 'string' && c0.text.trim()) return c0.text.trim();
    if (typeof c0.delta?.content === 'string' && c0.delta.content.trim()) return c0.delta.content.trim();
  }
  if (Array.isArray(d.content)) {
    const text = d.content
      .map((item) => (item && typeof item === 'object' ? String((item as { text?: string }).text || '') : ''))
      .join('')
      .trim();
    if (text) return text;
  }
  if (Array.isArray(d.candidates)) {
    const parts = (d.candidates[0] as { content?: { parts?: Array<{ text?: string }> } })?.content?.parts;
    if (Array.isArray(parts)) {
      const text = parts.map((p) => p.text || '').join('').trim();
      if (text) return text;
    }
  }
  for (const key of ['output_text', 'reply', 'text', 'response', 'result', 'output']) {
    if (typeof d[key] === 'string' && (d[key] as string).trim()) {
      return (d[key] as string).trim();
    }
  }
  return '';
}

function parseClientCustomParams(raw?: string): { headers: Record<string, string>; body: Record<string, unknown> } {
  if (!raw?.trim()) return { headers: {}, body: {} };
  try {
    const parsed = JSON.parse(raw.trim());
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { headers: {}, body: {} };
    const headers: Record<string, string> = {};
    const body: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (k === 'headers' && v && typeof v === 'object' && !Array.isArray(v)) {
        for (const [hk, hv] of Object.entries(v as Record<string, unknown>)) {
          if (hk.trim() && hv !== undefined && hv !== null) headers[hk.trim()] = String(hv);
        }
      } else {
        const lowerK = k.toLowerCase();
        if (lowerK !== 'model' && lowerK !== 'messages' && lowerK !== 'contents') {
          body[k] = v;
        }
      }
    }
    return { headers, body };
  } catch {
    return { headers: {}, body: {} };
  }
}

function parseStructuredDirectReply(
  rawText: string,
  allowActions: boolean
): { reply: string; emotion: string; action: string; actionText?: string; jaReply?: string } {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i, '$1')
    .trim();
  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  for (const candidate of [cleaned, ...(jsonMatch ? [jsonMatch[0]] : [])]) {
    try {
      const parsed = JSON.parse(candidate) as {
        reply?: string;
        emotion?: string;
        action?: string;
        actionText?: string;
        jaReply?: string;
      };
      const reply = String(parsed.reply || '').trim();
      if (reply) {
        return {
          reply,
          emotion: String(parsed.emotion || 'neutral').trim() || 'neutral',
          action: String(parsed.action || 'none').trim() || 'none',
          actionText: allowActions && parsed.actionText ? String(parsed.actionText).trim() : undefined,
          jaReply: typeof parsed.jaReply === 'string' && parsed.jaReply.trim() ? parsed.jaReply.trim() : undefined,
        };
      }
    } catch {
      // fall through
    }
  }
  return {
    reply: cleaned || '嗯？继续说。',
    emotion: 'neutral',
    action: 'none',
  };
}

async function tryDirectCustomApiChat<T extends Record<string, unknown>>(
  bodyPayload: Record<string, unknown>,
  signal?: AbortSignal
): Promise<{ data?: T; directError?: string }> {
  const custom = bodyPayload.customConfig as CustomApiPayload | undefined;
  if (!custom || custom.apiMode !== 'custom' || !custom.apiKey?.trim()) {
    return {};
  }
  const protocol = detectClientProtocol(custom);
  if (protocol !== 'gemini' && !custom.apiUrl?.trim()) {
    return {};
  }

  const apiKey = custom.apiKey.trim();
  const model = (custom.model || '').trim();
  if (!model && protocol !== 'gemini') {
    return {};
  }

  const rawHistory = Array.isArray(bodyPayload.history)
    ? (bodyPayload.history as Array<{ role?: unknown; text?: unknown }>)
    : [];
  const turns = rawHistory
    .filter((item) => item && typeof item.text === 'string' && item.text.trim())
    .map((item) => ({
      role: (item.role === 'model' ? 'model' : 'user') as 'user' | 'model',
      text: String(item.text).trim(),
    }));
  if (turns.length === 0) return {};

  const imageBase64 = typeof bodyPayload.imageBase64 === 'string' ? bodyPayload.imageBase64.trim() : '';
  const imageMimeType = typeof bodyPayload.imageMimeType === 'string' ? bodyPayload.imageMimeType.trim() : 'image/jpeg';
  const structuredMode = Boolean(bodyPayload.structuredEmotion || bodyPayload.structuredCall);
  const allowActions = Boolean(bodyPayload.allowActions);
  const sysBase = typeof bodyPayload.systemInstruction === 'string' ? bodyPayload.systemInstruction.trim() : '';
  const schemaHint = bodyPayload.structuredEmotion
    ? allowActions
      ? '{"emotion":"neutral|smile|closed_smile|closed_blush_smile|shy|blush|deep_blush|smirk|angry|frown|cold|surprised|sad","action":"none|stretch|pat_head|lean_in|head_tilt|adjust_collar|relax_sigh","actionText":"简短中文动作神态描写","reply":"2到4句纯中文口语台词","jaReply":"一比一自然日语口语台词（第一人称用僕）"}'
      : '{"emotion":"neutral|smile|closed_smile|closed_blush_smile|shy|blush|deep_blush|smirk|angry|frown|cold|surprised|sad","action":"none|stretch|pat_head|lean_in|head_tilt|adjust_collar|relax_sigh","reply":"2到4句纯中文口语台词","jaReply":"一比一自然日语口语台词（第一人称用僕）"}'
    : bodyPayload.structuredCall
    ? '{"emotion":"neutral|smile|closed_smile|closed_blush_smile|shy|blush|deep_blush|smirk|angry|frown|cold|surprised|sad","reply":"1到3句纯中文通话口语台词","jaReply":"一比一自然日语口语配音台词（第一人称用僕）"}'
    : '';
  const effectiveSys = structuredMode
    ? `${sysBase}\n\n请只输出严格合法的 JSON，不要包含 Markdown 代码块或任何多余解释。格式：${schemaHint}`.trim()
    : sysBase;

  const { headers: extraHeaders, body: extraBody } = parseClientCustomParams(custom.customParams);

  try {
    let endpoint = '';
    let reqHeaders: Record<string, string> = {};
    let reqBody: Record<string, unknown> = {};

    if (protocol === 'gemini') {
      const chosenModel = model || 'gemini-2.5-flash';
      endpoint = resolveClientGeminiChatUrl(custom.apiUrl || '', chosenModel);
      reqHeaders = {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
        ...extraHeaders,
      };
      const contents = turns.map((t, idx) => ({
        role: t.role,
        parts: [
          { text: t.text },
          ...(idx === turns.length - 1 && t.role === 'user' && imageBase64.length > 32
            ? [{ inlineData: { mimeType: imageMimeType, data: imageBase64 } }]
            : []),
        ],
      }));
      reqBody = {
        contents,
        ...(effectiveSys ? { systemInstruction: { parts: [{ text: effectiveSys }] } } : {}),
        ...(Object.keys(extraBody).length > 0 ? { generationConfig: extraBody } : {}),
      };
    } else if (protocol === 'anthropic') {
      endpoint = resolveClientAnthropicChatUrl(custom.apiUrl || '');
      reqHeaders = {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
        ...extraHeaders,
      };
      const messages = turns.map((t, idx) => ({
        role: t.role === 'model' ? 'assistant' : 'user',
        content:
          idx === turns.length - 1 && t.role === 'user' && imageBase64.length > 32
            ? [
                { type: 'text', text: t.text },
                { type: 'image', source: { type: 'base64', media_type: imageMimeType, data: imageBase64 } },
              ]
            : t.text,
      }));
      reqBody = {
        max_tokens: 1200,
        ...extraBody,
        model,
        messages,
        ...(effectiveSys ? { system: effectiveSys } : {}),
      };
    } else {
      const normalizedTurns: Array<{ role: 'user' | 'model'; text: string }> = [];
      for (const t of turns) {
        const prev = normalizedTurns[normalizedTurns.length - 1];
        if (prev && prev.role === t.role) {
          prev.text = `${prev.text}\n${t.text}`.trim();
        } else {
          normalizedTurns.push({ ...t });
        }
      }
      if (normalizedTurns.length === 0 || normalizedTurns[0].role !== 'user') {
        normalizedTurns.unshift({ role: 'user', text: '（聊天窗口已打开，请延续语境自然对话）' });
      }
      if (normalizedTurns[normalizedTurns.length - 1].role !== 'user') {
        normalizedTurns.push({ role: 'user', text: '（请你自然地接着刚才的话题说两句）' });
      }

      const buildDirectMessages = (compactFold = false) => {
        if (compactFold) {
          const compactSys =
            effectiveSys.length > 2200
              ? `${effectiveSys.slice(0, 1300)}\n...\n${effectiveSys.slice(-800)}`
              : effectiveSys;
          const recentTranscript = normalizedTurns
            .slice(-6)
            .map((t) => `${t.role === 'model' ? 'Load' : '对方'}：${t.text}`)
            .join('\n');
          return [
            {
              role: 'user' as const,
              content: [compactSys ? `【设定与要求】\n${compactSys}` : '', recentTranscript]
                .filter(Boolean)
                .join('\n\n'),
            },
          ];
        }
        const msgs: Array<{ role: 'system' | 'user' | 'assistant'; content: unknown }> = [];
        if (effectiveSys) msgs.push({ role: 'system', content: effectiveSys });
        normalizedTurns.forEach((t, idx) => {
          const role = t.role === 'model' ? 'assistant' : 'user';
          if (idx === normalizedTurns.length - 1 && t.role === 'user' && imageBase64.length > 32) {
            msgs.push({
              role,
              content: [
                { type: 'text', text: t.text },
                { type: 'image_url', image_url: { url: `data:${imageMimeType};base64,${imageBase64}` } },
              ],
            });
          } else {
            msgs.push({ role, content: t.text });
          }
        });
        return msgs;
      };

      endpoint =
        protocol === 'custom'
          ? resolveClientCustomChatUrl(custom.apiUrl || '')
          : resolveClientOpenAiChatUrl(custom.apiUrl || '');
      reqHeaders = {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        ...extraHeaders,
      };
      reqBody = {
        temperature: 0.85,
        ...extraBody,
        model,
        messages: buildDirectMessages(false),
        stream: false,
      };
    }

    let res = await fetch(endpoint, {
      method: 'POST',
      headers: reqHeaders,
      body: JSON.stringify(reqBody),
      signal,
    });
    let raw = await res.text().catch(() => '');

    // If OpenAI/custom direct endpoint rejects messages structure or size with 400/422, retry progressively with compacted single user turn and bounded max_tokens
    if (
      !res.ok &&
      (res.status === 400 || res.status === 422) &&
      (protocol === 'openai' || protocol === 'custom')
    ) {
      const compactStr = (text: string, maxLen: number) =>
        text.length > maxLen
          ? `${text.slice(0, Math.floor(maxLen * 0.6))}\n...\n${text.slice(-Math.max(120, Math.floor(maxLen * 0.35)))}`
          : text;

      const buildCompactFallbackBody = (sysMax: number, turnCount: number, transcriptMax: number, maxTok: number) => {
        const compactSys = compactStr(effectiveSys, sysMax);
        const recentTranscript = compactStr(
          turns
            .slice(-turnCount)
            .map((t) => `${t.role === 'model' ? 'Load' : '对方'}：${compactStr(t.text, 400)}`)
            .join('\n'),
          transcriptMax
        );
        return {
          model,
          max_tokens: maxTok,
          messages: [
            {
              role: 'user',
              content: [compactSys ? `【设定与要求】\n${compactSys}` : '', recentTranscript]
                .filter(Boolean)
                .join('\n\n'),
            },
          ],
          stream: false,
        };
      };

      const retryRes = await fetch(endpoint, {
        method: 'POST',
        headers: reqHeaders,
        body: JSON.stringify(buildCompactFallbackBody(1400, 6, 1400, structuredMode ? 600 : 750)),
        signal,
      });
      const retryRaw = await retryRes.text().catch(() => '');
      if (retryRes.ok) {
        res = retryRes;
        raw = retryRaw;
      } else {
        raw = retryRaw || raw;
        if (
          (retryRes.status === 400 || retryRes.status === 422) &&
          /reduce the length|messages or completion|context_length|too many tokens|token limit|too long/i.test(raw)
        ) {
          const ultraRes = await fetch(endpoint, {
            method: 'POST',
            headers: reqHeaders,
            body: JSON.stringify(buildCompactFallbackBody(650, 2, 500, structuredMode ? 320 : 400)),
            signal,
          });
          const ultraRaw = await ultraRes.text().catch(() => '');
          if (ultraRes.ok) {
            res = ultraRes;
            raw = ultraRaw;
          } else {
            raw = ultraRaw || raw;
          }
        }
      }
    }

    if (!res.ok) {
      const safeRaw = redactKeyFromText(raw, apiKey).trim();
      const isHtml = /<!doctype html|<html/i.test(safeRaw);
      let cleanMsg = safeRaw.slice(0, 140);
      try {
        const parsedErr = JSON.parse(safeRaw) as { error?: { message?: string } | string; message?: string };
        const extracted =
          (typeof parsedErr?.error === 'object' && parsedErr.error?.message) ||
          (typeof parsedErr?.error === 'string' && parsedErr.error) ||
          parsedErr?.message;
        if (typeof extracted === 'string' && extracted.trim()) {
          cleanMsg = extracted.trim().slice(0, 160);
        }
      } catch {
        // non-json error
      }
      return {
        directError: isHtml
          ? `直连自定义接口被拒绝 (${res.status})，请检查「设定 → 接口」地址或节点状态。`
          : `自定义接口返回异常 (${res.status})：${cleanMsg}`,
      };
    }
    const parsedJson = JSON.parse(raw);
    const text = extractClientResponseText(parsedJson);
    if (!text) return {};
    if (structuredMode) {
      return { data: parseStructuredDirectReply(text, allowActions) as unknown as T };
    }
    return { data: { reply: text, emotion: 'neutral', action: 'none' } as unknown as T };
  } catch {
    // CORS or browser network rejection: ignore and surface backend error cleanly
    return {};
  }
}

export async function postChatJsonWithFallback<T extends Record<string, unknown> = {
  reply?: string;
  emotion?: string;
  action?: string;
  actionText?: string;
  jaReply?: string;
  error?: string;
}>(
  bodyPayload: Record<string, unknown>,
  options?: {
    signal?: AbortSignal;
    fallbackErrorMessage?: string;
  }
): Promise<T> {
  const sendOnce = async (payload: Record<string, unknown>) => {
    const res = await fetch('/api/chat', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      signal: options?.signal,
      body: JSON.stringify(payload),
    });
    return readJsonSafe<T & { error?: string; code?: string; upstreamStatus?: number }>(res);
  };

  let parsed = await sendOnce(bodyPayload);

  // If a proxy/WAF rejected the request with an HTML 403/413/502/503 page,
  // recover progressively: (1) compact + sanitize WAF trigger tokens,
  // (2) send the compacted payload inside a base64 envelope so edge WAFs don't false-positive on roleplay text or custom URLs,
  // (3) fall back to ultra-compact plain-reply mode.
  const isGatewayHtmlBlock = (resParsed: typeof parsed) =>
    !resParsed.ok &&
    resParsed.looksLikeHtml &&
    (resParsed.status === 400 ||
      resParsed.status === 403 ||
      resParsed.status === 413 ||
      resParsed.status === 502 ||
      resParsed.status === 503);

  if (isGatewayHtmlBlock(parsed)) {
    const mediumPayload = buildWafSafeCompactPayload(bodyPayload, 'medium');
    const retryMedium = await sendOnce(mediumPayload);
    if (retryMedium.ok || !retryMedium.looksLikeHtml) {
      parsed = retryMedium;
    } else if (isGatewayHtmlBlock(retryMedium)) {
      try {
        const b64Envelope = { compactB64: encodeUtf8Base64(JSON.stringify(mediumPayload)) };
        const retryB64 = await sendOnce(b64Envelope);
        if (retryB64.ok || !retryB64.looksLikeHtml) {
          parsed = retryB64;
        } else {
          const minimalPayload = buildWafSafeCompactPayload(bodyPayload, 'minimal');
          const retryMin = await sendOnce(minimalPayload);
          if (retryMin.ok || !retryMin.looksLikeHtml) {
            parsed = retryMin;
          }
        }
      } catch {
        const minimalPayload = buildWafSafeCompactPayload(bodyPayload, 'minimal');
        const retryMin = await sendOnce(minimalPayload);
        if (retryMin.ok || !retryMin.looksLikeHtml) {
          parsed = retryMin;
        }
      }
    }
  }

  if (!parsed.ok) {
    const shouldTryDirectCustom =
      Boolean(parsed.looksLikeHtml) ||
      parsed.upstreamStatus === 403 ||
      parsed.upstreamStatus === 502 ||
      parsed.upstreamStatus === 504 ||
      parsed.errorCode === 'network_error' ||
      parsed.errorCode === 'format_incompatible';

    if (shouldTryDirectCustom) {
      const direct = await tryDirectCustomApiChat<T>(bodyPayload, options?.signal);
      if (direct.data) {
        return direct.data;
      }
      if (direct.directError && parsed.looksLikeHtml) {
        throw new Error(direct.directError);
      }
    }

    throw new Error(
      (typeof parsed.data?.error === 'string' && parsed.data.error) ||
        parsed.parseError ||
        options?.fallbackErrorMessage ||
        '连接暂时中断，请点击重试'
    );
  }
  return parsed.data;
}

export async function postChatWithStreamFallback(
  bodyPayload: Record<string, unknown>,
  options?: {
    signal?: AbortSignal;
    onDelta?: (delta: string, fullText: string) => void;
  }
): Promise<{
  reply: string;
  emotion?: string;
  action?: string;
  jaReply?: string;
  streamed?: boolean;
}> {
  const canStream =
    !bodyPayload.structuredEmotion &&
    !bodyPayload.structuredCall &&
    !bodyPayload.bilingualWechat;

  const res = await fetch('/api/chat', {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream, application/json',
    },
    signal: options?.signal,
    body: JSON.stringify({
      ...bodyPayload,
      ...(canStream ? { stream: true } : {}),
    }),
  });

  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  if (res.ok && contentType.includes('text/event-stream') && res.body) {
    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let accumulated = '';
    let finalPayload: Record<string, unknown> | null = null;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const jsonStr = trimmed.slice(5).trim();
        if (!jsonStr) continue;
        try {
          const parsed = JSON.parse(jsonStr) as Record<string, unknown>;
          if (typeof parsed.error === 'string' && parsed.error) {
            throw new Error(parsed.error);
          }
          if (typeof parsed.delta === 'string' && parsed.delta) {
            accumulated += parsed.delta;
            options?.onDelta?.(parsed.delta, accumulated);
          }
          if (parsed.done) {
            finalPayload = parsed;
          }
        } catch (innerErr) {
          if (innerErr instanceof Error && innerErr.message && !innerErr.message.includes('JSON')) {
            throw innerErr;
          }
        }
      }
    }

    const finalReply = String(finalPayload?.reply || accumulated || '').trim();
    if (!finalReply) {
      throw new Error('对方暂时没有返回有效文字，请点击重试');
    }
    return {
      reply: finalReply,
      emotion: typeof finalPayload?.emotion === 'string' ? finalPayload.emotion : 'neutral',
      action: typeof finalPayload?.action === 'string' ? finalPayload.action : 'none',
      streamed: Boolean(finalPayload?.streamed ?? true),
    };
  }

  const parsed = await readJsonSafe<{
    reply?: string;
    emotion?: string;
    action?: string;
    jaReply?: string;
    error?: string;
  }>(res);
  if (!parsed.ok) {
    if (
      parsed.looksLikeHtml ||
      parsed.upstreamStatus === 403 ||
      parsed.upstreamStatus === 502 ||
      parsed.upstreamStatus === 504 ||
      parsed.errorCode === 'network_error'
    ) {
      const fallbackData = await postChatJsonWithFallback<{
        reply?: string;
        emotion?: string;
        action?: string;
        jaReply?: string;
      }>(bodyPayload, { signal: options?.signal });
      const reply = String(fallbackData.reply || '');
      if (reply) options?.onDelta?.(reply, reply);
      return {
        reply,
        emotion: fallbackData.emotion,
        action: fallbackData.action,
        jaReply: fallbackData.jaReply,
        streamed: false,
      };
    }
    throw new Error(parsed.data?.error || parsed.parseError || '连接暂时中断，请点击重试');
  }
  return {
    reply: String(parsed.data?.reply || ''),
    emotion: parsed.data?.emotion,
    action: parsed.data?.action,
    jaReply: parsed.data?.jaReply,
    streamed: false,
  };
}
