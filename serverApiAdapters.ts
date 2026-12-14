export type ApiProtocol = 'auto' | 'openai' | 'anthropic' | 'gemini' | 'custom';
export type ResolvedApiProtocol = 'openai' | 'anthropic' | 'gemini' | 'custom';

export type ApiErrorCode =
  | 'connected'
  | 'invalid_key'
  | 'model_not_found'
  | 'permission_denied'
  | 'rate_limited'
  | 'format_incompatible'
  | 'invalid_params'
  | 'network_error'
  | 'server_error';

export interface CustomApiConfig {
  apiMode?: 'builtin' | 'custom';
  apiUrl?: string;
  apiKey?: string;
  model?: string;
  protocol?: ApiProtocol;
  customParams?: string | Record<string, unknown>;
}

export interface NormalizedPart {
  text?: string;
  inlineData?: {
    mimeType: string;
    data: string;
  };
}

export interface NormalizedTurn {
  role: 'user' | 'model';
  parts: NormalizedPart[];
}

export interface ProviderModelItem {
  id: string;
  label?: string;
  ownedBy?: string;
}

export interface ConnectionCheckStep {
  key: 'url' | 'auth' | 'models' | 'chat' | 'streaming';
  label: string;
  status: 'pass' | 'warn' | 'fail' | 'skipped';
  detail: string;
  latencyMs?: number;
}

export interface ConnectionTestResult {
  ok: boolean;
  configured: boolean;
  mode: 'builtin' | 'custom';
  protocol: ResolvedApiProtocol | 'builtin';
  model: string;
  statusCode: ApiErrorCode;
  message: string;
  probeReply?: string;
  discoveredModels: ProviderModelItem[];
  modelsSupported: boolean;
  compatibility: {
    chat: boolean;
    streaming: boolean;
    modelsApi: boolean;
    jsonMode?: boolean;
  };
  checks: ConnectionCheckStep[];
  timestamp: string;
}

export class ApiAdapterError extends Error {
  status: number;
  code: ApiErrorCode;
  detail?: string;

  constructor(code: ApiErrorCode, message: string, status = 500, detail?: string) {
    super(message);
    this.name = 'ApiAdapterError';
    this.code = code;
    this.status = status;
    this.detail = detail;
  }
}

export function redactSecrets(input: string, extraSecrets: string[] = []): string {
  let out = String(input || '');
  for (const s of extraSecrets) {
    const trimmed = String(s || '').trim();
    if (trimmed.length >= 6) {
      out = out.split(trimmed).join('[REDACTED_KEY]');
    }
  }
  out = out
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]{6,}/gi, 'Bearer [REDACTED_KEY]')
    .replace(/\b(?:sk|rk|pk|ak)-[A-Za-z0-9_-]{8,}\b/g, '[REDACTED_KEY]')
    .replace(/\bAIza[0-9A-Za-z_-]{10,}\b/g, '[REDACTED_KEY]')
    .replace(/([?&](?:api_?key|key|token)=)[^&\s]+/gi, '$1[REDACTED_KEY]');
  return out;
}

export function sanitizeApiKey(raw?: string): string {
  const cleaned = String(raw || '')
    .replace(/[\u200B-\u200D\uFEFF\r\n]/g, '')
    .trim()
    .replace(/^['"`]+|['"`]+$/g, '')
    .trim();
  if (!cleaned) {
    throw new ApiAdapterError(
      'invalid_key',
      'API Key 为空，请先在接口设定中填写 API Key。',
      401
    );
  }
  if (/[^\x21-\x7E]/.test(cleaned)) {
    throw new ApiAdapterError(
      'invalid_key',
      'API Key 包含空格、换行或非英文字符，请检查是否误复制了多余符号。',
      400
    );
  }
  return cleaned;
}

export function normalizeBaseUrl(raw?: string): { url: URL; normalized: string } {
  let cleaned = String(raw || '')
    .replace(/[\u200B-\u200D\uFEFF\r\n]/g, '')
    .trim()
    .replace(/^['"`]+|['"`]+$/g, '')
    .trim();

  if (!cleaned) {
    throw new ApiAdapterError(
      'invalid_params',
      '请先填写 API 接口地址（或将协议设为 Gemini 官方模式）。',
      400
    );
  }

  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(cleaned)) {
    const isLocal = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(?::\d+)?(?:\/|$)/i.test(cleaned);
    cleaned = `${isLocal ? 'http' : 'https'}://${cleaned}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(cleaned);
  } catch {
    throw new ApiAdapterError(
      'invalid_params',
      'API Base URL 格式无效，请检查是否包含合法域名（例如 https://ai.hzfzlz.com/v1）。',
      400
    );
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new ApiAdapterError(
      'invalid_params',
      'API Base URL 仅支持 http:// 或 https:// 协议。',
      400
    );
  }

  const host = parsed.hostname.toLowerCase();
  const cleanHost = host.replace(/^\[|\]$/g, '');
  const isHostedRuntime = Boolean(
    process.env.VERCEL ||
      process.env.K_SERVICE ||
      process.env.AWS_LAMBDA_FUNCTION_NAME ||
      process.env.NODE_ENV === 'production'
  );
  const allowLocalOverride = process.env.ALLOW_LOCAL_API_URL === '1';

  const isMetadataOrInternalHost =
    cleanHost === '169.254.169.254' ||
    cleanHost === '100.100.100.200' ||
    cleanHost === 'metadata.google.internal' ||
    cleanHost === 'metadata' ||
    cleanHost === 'fd00:ec2::254' ||
    cleanHost.startsWith('169.254.') ||
    cleanHost.endsWith('.internal') ||
    cleanHost.endsWith('.local') ||
    cleanHost.endsWith('.localhost');

  if (isMetadataOrInternalHost) {
    throw new ApiAdapterError('invalid_params', '不支持访问内部元数据或内网保留地址。', 400);
  }

  const isLoopbackOrPrivateHost =
    cleanHost === 'localhost' ||
    cleanHost === '0.0.0.0' ||
    cleanHost === '::' ||
    cleanHost === '::1' ||
    cleanHost.startsWith('127.') ||
    cleanHost.startsWith('10.') ||
    cleanHost.startsWith('192.168.') ||
    /^172\.(?:1[6-9]|2\d|3[01])\./.test(cleanHost) ||
    /^100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(cleanHost) ||
    cleanHost.startsWith('fe80:') ||
    cleanHost.startsWith('fc') ||
    cleanHost.startsWith('fd');

  if (isLoopbackOrPrivateHost && isHostedRuntime && !allowLocalOverride) {
    throw new ApiAdapterError(
      'invalid_params',
      '云端服务端无法直接访问本机或局域网地址，请填写可公网访问的 HTTPS API 地址。',
      400
    );
  }

  return { url: parsed, normalized: parsed.toString() };
}

export function isOfficialGeminiUrl(rawUrl?: string): boolean {
  const trimmed = String(rawUrl || '').trim().toLowerCase();
  if (!trimmed) return true;
  if (trimmed.includes('/openai')) return false;
  return trimmed.includes('generativelanguage.googleapis.com');
}

export function detectProtocol(config?: CustomApiConfig): ResolvedApiProtocol {
  const explicit = config?.protocol;
  if (
    explicit === 'openai' ||
    explicit === 'anthropic' ||
    explicit === 'gemini' ||
    explicit === 'custom'
  ) {
    return explicit;
  }

  const rawUrl = String(config?.apiUrl || '').trim();
  if (!rawUrl) {
    return 'gemini';
  }

  const lowerUrl = rawUrl.toLowerCase();
  if (lowerUrl.includes('/openai') || lowerUrl.includes('/compatible-mode')) {
    return 'openai';
  }
  if (
    lowerUrl.includes('generativelanguage.googleapis.com') ||
    lowerUrl.includes(':generatecontent') ||
    lowerUrl.includes(':streamgeneratecontent') ||
    /\/v1(?:beta|alpha)(?:\/models)?\/?$/i.test(lowerUrl)
  ) {
    return 'gemini';
  }
  if (
    lowerUrl.includes('api.anthropic.com') ||
    /\/messages\/?$/i.test(lowerUrl.split('?')[0])
  ) {
    return 'anthropic';
  }

  return 'openai';
}

function stripTrailingSlashes(p: string): string {
  return p.replace(/\/+$/, '');
}

export function resolveOpenAiEndpoints(rawUrl: string): {
  chatUrl: string;
  modelsUrl: string;
  modelsFallbackUrl: string;
  imagesUrl: string;
} {
  const { url } = normalizeBaseUrl(rawUrl);
  const origin = url.origin;
  const search = url.search || '';
  const pathClean = stripTrailingSlashes(url.pathname || '');

  // Extract base prefix without terminal endpoint segments
  let basePrefix = pathClean
    .replace(/\/chat\/completions$/i, '')
    .replace(/\/completions$/i, '')
    .replace(/\/messages$/i, '')
    .replace(/\/models$/i, '');
  basePrefix = stripTrailingSlashes(basePrefix);

  const hasVersionSegment =
    /\/v\d+(?:alpha|beta)?$/i.test(basePrefix) ||
    /\/v\d+(?:alpha|beta)?\/openai$/i.test(basePrefix) ||
    /\/openai\/v\d+$/i.test(basePrefix) ||
    /\/openai$/i.test(basePrefix) ||
    /\/api\/v\d+$/i.test(basePrefix) ||
    /\/compatible-mode\/v\d+$/i.test(basePrefix);

  let chatPath: string;
  if (/\/chat\/completions$/i.test(pathClean)) {
    chatPath = pathClean;
  } else if (hasVersionSegment) {
    chatPath = `${basePrefix}/chat/completions`;
  } else if (!basePrefix || basePrefix === '/') {
    chatPath = '/v1/chat/completions';
  } else {
    // e.g., https://api.deepseek.com or https://proxy.example.com/openai -> append /v1/chat/completions
    chatPath = `${basePrefix}/v1/chat/completions`;
  }

  let modelsPath: string;
  let modelsFallbackPath: string;
  if (hasVersionSegment) {
    modelsPath = `${basePrefix}/models`;
    modelsFallbackPath = `${basePrefix.replace(/\/v\d+(?:alpha|beta)?$/i, '')}/v1/models`;
  } else if (!basePrefix || basePrefix === '/') {
    modelsPath = '/v1/models';
    modelsFallbackPath = '/models';
  } else {
    modelsPath = `${basePrefix}/v1/models`;
    modelsFallbackPath = `${basePrefix}/models`;
  }

  const imagesPath = hasVersionSegment
    ? `${basePrefix}/images/generations`
    : !basePrefix || basePrefix === '/'
    ? '/v1/images/generations'
    : `${basePrefix}/v1/images/generations`;

  return {
    chatUrl: `${origin}${chatPath}${search}`,
    modelsUrl: `${origin}${modelsPath}${search}`,
    modelsFallbackUrl: `${origin}${modelsFallbackPath}${search}`,
    imagesUrl: `${origin}${imagesPath}${search}`,
  };
}

export function resolveAnthropicEndpoints(rawUrl: string): {
  chatUrl: string;
  modelsUrl: string;
} {
  const { url } = normalizeBaseUrl(rawUrl || 'https://api.anthropic.com/v1');
  const origin = url.origin;
  const search = url.search || '';
  const pathClean = stripTrailingSlashes(url.pathname || '');

  const basePrefix = stripTrailingSlashes(
    pathClean.replace(/\/messages$/i, '').replace(/\/models$/i, '')
  );

  const hasVersionSegment = /\/v\d+(?:alpha|beta)?$/i.test(basePrefix);
  const chatPath = /\/messages$/i.test(pathClean)
    ? pathClean
    : hasVersionSegment
    ? `${basePrefix}/messages`
    : `${basePrefix}/v1/messages`;

  const modelsPath = hasVersionSegment ? `${basePrefix}/models` : `${basePrefix}/v1/models`;

  return {
    chatUrl: `${origin}${chatPath}${search}`,
    modelsUrl: `${origin}${modelsPath}${search}`,
  };
}

export function resolveGeminiEndpoints(rawUrl: string, model: string): {
  baseUrlForSdk?: string;
  modelsUrl: string;
  chatUrl: string;
  streamUrl: string;
  cleanModel: string;
} {
  const cleanModel = String(model || 'gemini-2.5-flash')
    .trim()
    .replace(/^models\//i, '');
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    return {
      baseUrlForSdk: undefined,
      modelsUrl: 'https://generativelanguage.googleapis.com/v1beta/models',
      chatUrl: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cleanModel)}:generateContent`,
      streamUrl: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cleanModel)}:streamGenerateContent?alt=sse`,
      cleanModel,
    };
  }

  const { url } = normalizeBaseUrl(trimmed);
  const origin = url.origin;
  const search = url.search || '';
  let basePath = stripTrailingSlashes(url.pathname || '')
    .replace(/:(?:stream)?generateContent$/i, '')
    .replace(/\/models\/[^/]+$/i, '')
    .replace(/\/models$/i, '');
  const versionMatch = basePath.match(/\/(v1(?:beta|alpha)?)$/i);
  const apiVer = versionMatch ? versionMatch[1] : 'v1beta';
  basePath = stripTrailingSlashes(basePath.replace(/\/v1(?:beta|alpha)?$/i, ''));

  const root = `${origin}${basePath}`;
  return {
    baseUrlForSdk: root,
    modelsUrl: `${root}/${apiVer}/models${search}`,
    chatUrl: `${root}/${apiVer}/models/${encodeURIComponent(cleanModel)}:generateContent${search}`,
    streamUrl: `${root}/${apiVer}/models/${encodeURIComponent(cleanModel)}:streamGenerateContent${search ? `${search}&alt=sse` : '?alt=sse'}`,
    cleanModel,
  };
}

export function resolveCustomEndpoints(rawUrl: string): {
  chatUrl: string;
  modelsUrl: string;
} {
  const { url } = normalizeBaseUrl(rawUrl);
  const origin = url.origin;
  const search = url.search || '';
  const pathClean = stripTrailingSlashes(url.pathname || '');

  // In custom mode, preserve full custom path if provided, only auto-append /chat/completions if it ends at /v1 or root
  if (!pathClean || pathClean === '/') {
    return {
      chatUrl: `${origin}/v1/chat/completions${search}`,
      modelsUrl: `${origin}/v1/models${search}`,
    };
  }
  if (/\/v\d+(?:alpha|beta)?$/i.test(pathClean)) {
    return {
      chatUrl: `${origin}${pathClean}/chat/completions${search}`,
      modelsUrl: `${origin}${pathClean}/models${search}`,
    };
  }
  const basePrefix = stripTrailingSlashes(
    pathClean.replace(/\/chat\/completions$/i, '').replace(/\/messages$/i, '')
  );
  return {
    chatUrl: `${origin}${pathClean}${search}`,
    modelsUrl: `${origin}${basePrefix}/models${search}`,
  };
}

export function parseCustomParams(raw?: string | Record<string, unknown>): {
  headers: Record<string, string>;
  body: Record<string, unknown>;
} {
  if (!raw) return { headers: {}, body: {} };
  let obj: Record<string, unknown>;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return { headers: {}, body: {} };
    try {
      const parsed = JSON.parse(trimmed);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Must be JSON object');
      }
      obj = parsed as Record<string, unknown>;
    } catch {
      throw new ApiAdapterError(
        'invalid_params',
        '自定义请求参数（JSON）格式不正确，请检查大括号、引号与逗号语法。',
        400
      );
    }
  } else if (typeof raw === 'object' && !Array.isArray(raw)) {
    obj = raw;
  } else {
    return { headers: {}, body: {} };
  }

  const headers: Record<string, string> = {};
  const body: Record<string, unknown> = {};
  const forbiddenHeaders = new Set([
    'host',
    'content-length',
    'transfer-encoding',
    'connection',
    'keep-alive',
    'upgrade',
    'te',
    'trailer',
    'cookie',
    'forwarded',
    'x-forwarded-for',
    'x-forwarded-host',
    'x-forwarded-proto',
    'x-real-ip',
    'proxy-authorization',
    'proxy-connection',
  ]);

  for (const [k, v] of Object.entries(obj)) {
    if (k === 'headers' && v && typeof v === 'object' && !Array.isArray(v)) {
      for (const [hk, hv] of Object.entries(v as Record<string, unknown>)) {
        const cleanKey = hk.replace(/[\r\n]/g, '').trim();
        const lowerKey = cleanKey.toLowerCase();
        const cleanVal = String(hv ?? '').replace(/[\r\n]/g, '').trim();
        if (
          cleanKey &&
          /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(cleanKey) &&
          !forbiddenHeaders.has(lowerKey) &&
          cleanVal &&
          !/[^\x20-\x7E]/.test(cleanVal)
        ) {
          headers[cleanKey] = cleanVal;
        }
      }
    } else {
      const lowerBodyKey = k.toLowerCase();
      if (lowerBodyKey !== 'model' && lowerBodyKey !== 'messages' && lowerBodyKey !== 'contents') {
        body[k] = v;
      }
    }
  }

  return { headers, body };
}

function sanitizeUtf8Text(input: string): string {
  // Strip NUL bytes and lone UTF-16 surrogates that strict JSON/tokenizer backends reject
  return String(input || '')
    .replace(/\u0000/g, '')
    .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '');
}

function extractCleanUpstreamErrorDetail(safeBody: string): string {
  if (!safeBody) return '';
  try {
    const parsed = JSON.parse(safeBody) as {
      error?: { message?: unknown } | string;
      message?: unknown;
      detail?: unknown;
      msg?: unknown;
    };
    const msg =
      (typeof parsed?.error === 'object' && parsed.error !== null && typeof parsed.error.message === 'string'
        ? parsed.error.message
        : undefined) ||
      (typeof parsed?.error === 'string' ? parsed.error : undefined) ||
      (typeof parsed?.message === 'string' ? parsed.message : undefined) ||
      (typeof parsed?.detail === 'string' ? parsed.detail : undefined) ||
      (typeof parsed?.msg === 'string' ? parsed.msg : undefined);
    if (msg && msg.trim()) {
      return msg.replace(/\s+/g, ' ').trim().slice(0, 180);
    }
  } catch {
    // Non-JSON body
  }
  return safeBody.replace(/\s+/g, ' ').trim().slice(0, 140);
}

export function classifyUpstreamError(
  status: number,
  rawBody: string,
  secretsToRedact: string[] = []
): ApiAdapterError {
  const safeBody = redactSecrets(rawBody || '', secretsToRedact).trim();
  const cleanDetail = extractCleanUpstreamErrorDetail(safeBody);
  const lower = safeBody.toLowerCase();
  const looksLikeHtml = /<!doctype html|<html/i.test(safeBody);
  const looksLikeWaf =
    looksLikeHtml ||
    /cloudflare|cf-ray|attention required|just a moment|access denied|web application firewall|sucuri|incapsula/i.test(
      lower
    );

  if (status === 403 && looksLikeWaf) {
    return new ApiAdapterError(
      'format_incompatible',
      '请求被目标 API 的网关或防火墙拦截 (403)，请确认接口地址、请求头或更换不被拦截的中转节点。',
      403,
      safeBody
    );
  }

  if (
    status === 401 ||
    lower.includes('invalid_api_key') ||
    lower.includes('incorrect api key') ||
    lower.includes('api_key_invalid') ||
    lower.includes('authentication_error') ||
    lower.includes('invalid x-api-key') ||
    lower.includes('unauthorized')
  ) {
    return new ApiAdapterError(
      'invalid_key',
      `API Key 无效或认证失败 (${status})${cleanDetail ? `：${cleanDetail}` : ''}`,
      401,
      safeBody
    );
  }

  if (
    status === 403 ||
    status === 402 ||
    lower.includes('insufficient_quota') ||
    lower.includes('insufficient_balance') ||
    lower.includes('permission_denied') ||
    lower.includes('billing') ||
    lower.includes('quota exceeded')
  ) {
    return new ApiAdapterError(
      'permission_denied',
      `账号权限不足、额度已耗尽或被服务端拒绝访问 (${status})${cleanDetail ? `：${cleanDetail}` : ''}`,
      status === 402 ? 402 : 403,
      safeBody
    );
  }

  if (status === 429 || lower.includes('rate_limit') || lower.includes('resource_exhausted')) {
    return new ApiAdapterError(
      'rate_limited',
      `服务商触发限流 (429)，请稍后再试${cleanDetail ? `：${cleanDetail}` : ''}`,
      429,
      safeBody
    );
  }

  if (
    lower.includes('model_not_found') ||
    lower.includes('does not exist') ||
    lower.includes('unknown model') ||
    lower.includes('no such model') ||
    lower.includes('model not found') ||
    (status === 404 && lower.includes('model'))
  ) {
    return new ApiAdapterError(
      'model_not_found',
      `模型不存在或当前密钥无权访问该模型 (${status})${cleanDetail ? `：${cleanDetail}` : ''}`,
      404,
      safeBody
    );
  }

  if (status === 404 || status === 405 || /<!doctype html|<html/i.test(safeBody)) {
    return new ApiAdapterError(
      'format_incompatible',
      `接口路径或协议格式不匹配 (${status})，请检查 Base URL 是否有多余或缺失路径，或切换 API 协议类型。`,
      status || 404,
      safeBody
    );
  }

  if (status === 400 || status === 422) {
    return new ApiAdapterError(
      'invalid_params',
      `请求参数或格式被服务商拒绝 (${status})${cleanDetail ? `：${cleanDetail}` : ''}`,
      status,
      safeBody
    );
  }

  if (status >= 500) {
    return new ApiAdapterError(
      'server_error',
      `服务商服务器暂时异常 (${status})${cleanDetail ? `：${cleanDetail}` : ''}`,
      status,
      safeBody
    );
  }

  return new ApiAdapterError(
    'server_error',
    `接口调用失败 (${status})${cleanDetail ? `：${cleanDetail}` : ''}`,
    status || 500,
    safeBody
  );
}

export function classifyNetworkError(err: unknown, secretsToRedact: string[] = []): ApiAdapterError {
  if (err instanceof ApiAdapterError) return err;
  const raw = err instanceof Error ? err.message : String(err || '网络请求失败');
  const safe = redactSecrets(raw, secretsToRedact);
  if (err instanceof Error && err.name === 'AbortError') {
    return new ApiAdapterError('network_error', '连接上游 API 超时，请检查网址可用性或网络状态。', 504, safe);
  }
  if (/ECONNREFUSED|ENOTFOUND|EAI_AGAIN|fetch failed|ETIMEDOUT|ECONNRESET|CERT_/i.test(safe)) {
    return new ApiAdapterError(
      'network_error',
      `无法连接到目标 API 地址（${safe.slice(0, 120)}），请确认域名、端口或网络连通性。`,
      502,
      safe
    );
  }
  return new ApiAdapterError('network_error', `网络或解析异常：${safe.slice(0, 150)}`, 502, safe);
}

function extractOpenAiContent(data: unknown): string {
  if (!data || typeof data !== 'object') return '';
  const d = data as Record<string, unknown>;

  if (Array.isArray(d.choices) && d.choices.length > 0) {
    const c0 = d.choices[0] as Record<string, unknown>;
    const msg = c0.message as Record<string, unknown> | undefined;
    if (msg) {
      if (typeof msg.content === 'string' && msg.content.trim()) {
        return msg.content.trim();
      }
      if (Array.isArray(msg.content)) {
        const joined = msg.content
          .map((part) => {
            if (typeof part === 'string') return part;
            if (part && typeof part === 'object' && typeof (part as { text?: string }).text === 'string') {
              return (part as { text: string }).text;
            }
            return '';
          })
          .join('')
          .trim();
        if (joined) return joined;
      }
    }
    if (typeof c0.text === 'string' && c0.text.trim()) {
      return c0.text.trim();
    }
    const delta = c0.delta as Record<string, unknown> | undefined;
    if (delta && typeof delta.content === 'string' && delta.content.trim()) {
      return delta.content.trim();
    }
  }

  // Anthropic fallback shape
  if (Array.isArray(d.content)) {
    const text = d.content
      .map((item) =>
        item && typeof item === 'object' && (item as { type?: string }).type === 'text'
          ? String((item as { text?: string }).text || '')
          : typeof (item as { text?: string })?.text === 'string'
          ? String((item as { text: string }).text)
          : ''
      )
      .join('')
      .trim();
    if (text) return text;
  }

  // Gemini fallback shape
  if (Array.isArray(d.candidates)) {
    const parts = (d.candidates[0] as { content?: { parts?: Array<{ text?: string }> } })?.content?.parts;
    if (Array.isArray(parts)) {
      const text = parts.map((p) => p.text || '').join('').trim();
      if (text) return text;
    }
  }

  // Generic custom response shapes
  for (const key of ['output_text', 'reply', 'text', 'response', 'result', 'output']) {
    if (typeof d[key] === 'string' && (d[key] as string).trim()) {
      return (d[key] as string).trim();
    }
  }

  return '';
}

function parseSseTextToFullContent(rawSse: string): string {
  const chunks: string[] = [];
  for (const line of rawSse.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('data:')) continue;
    const payload = trimmed.slice(5).trim();
    if (!payload || payload === '[DONE]') continue;
    try {
      const parsed = JSON.parse(payload) as Record<string, unknown>;
      // OpenAI delta
      const choices = parsed.choices as Array<{ delta?: { content?: string }; text?: string }> | undefined;
      if (Array.isArray(choices) && choices[0]) {
        if (typeof choices[0].delta?.content === 'string') {
          chunks.push(choices[0].delta.content);
          continue;
        }
        if (typeof choices[0].text === 'string') {
          chunks.push(choices[0].text);
          continue;
        }
      }
      // Anthropic SSE delta
      const delta = parsed.delta as { type?: string; text?: string } | undefined;
      if (delta?.type === 'text_delta' && typeof delta.text === 'string') {
        chunks.push(delta.text);
        continue;
      }
      // Gemini SSE candidate
      const cands = parsed.candidates as Array<{ content?: { parts?: Array<{ text?: string }> } }> | undefined;
      if (Array.isArray(cands) && cands[0]?.content?.parts) {
        chunks.push(cands[0].content.parts.map((p) => p.text || '').join(''));
      }
    } catch {
      // ignore non-json SSE comment/keepalive
    }
  }
  return chunks.join('').trim();
}

type OpenAiContentPart = { type: string; text?: string; image_url?: { url: string } };
type OpenAiMessageItem = {
  role: 'system' | 'user' | 'assistant';
  content: string | OpenAiContentPart[];
};

function compactTextHeadTail(text: string, maxChars: number): string {
  const cleaned = sanitizeUtf8Text(text).trim();
  if (maxChars <= 0 || cleaned.length <= maxChars) return cleaned;
  const headLen = Math.floor(maxChars * 0.6);
  const tailLen = Math.max(120, maxChars - headLen - 12);
  return `${cleaned.slice(0, headLen)}\n...\n${cleaned.slice(-tailLen)}`;
}

function isLengthLimitError(err: unknown): boolean {
  if (!(err instanceof ApiAdapterError)) return false;
  const txt = `${err.detail || ''} ${err.message || ''}`;
  return /reduce the length|messages or completion|context_length_exceeded|maximum context length|too many tokens|token limit|prompt is too long|input.*too long|exceeds.*context|max_tokens.*too large|上下文.*过长|长度超|token.*超/i.test(
    txt
  );
}

function buildOpenAiMessages(
  contents: unknown,
  systemInstruction?: string,
  responseMimeType?: string,
  jsonSchemaHint?: string,
  opts?: {
    foldSystemIntoUser?: boolean;
    flattenHistoryToSingleUser?: boolean;
    stripImages?: boolean;
    maxSystemChars?: number;
    maxHistoryTurns?: number;
    maxTotalHistoryChars?: number;
    maxTurnChars?: number;
    compactJsonSchemaHint?: boolean;
  }
): OpenAiMessageItem[] {
  const rawSys = sanitizeUtf8Text(systemInstruction || '').trim();
  const jsonHint =
    responseMimeType === 'application/json'
      ? opts?.compactJsonSchemaHint
        ? `请只输出合法 JSON，不要包含 Markdown 代码块。${
            jsonSchemaHint
              ? jsonSchemaHint.includes('jaReply')
                ? '{"emotion":"neutral|smile|shy|blush|smirk|angry|frown|cold|surprised|sad","action":"none","reply":"纯中文口语","jaReply":"一比一日语口语(僕)"}'
                : `格式：${compactTextHeadTail(jsonSchemaHint, 180)}`
              : ''
          }`
        : `请严格只输出合法 JSON，不要包含 Markdown 代码块或任何额外解释。${
            jsonSchemaHint ? `格式要求：${jsonSchemaHint}` : ''
          }`
      : '';

  const sysBudget =
    opts?.maxSystemChars && opts.maxSystemChars > 0
      ? jsonHint
        ? Math.max(180, opts.maxSystemChars - jsonHint.length - 4)
        : opts.maxSystemChars
      : 0;
  const cappedSys = sysBudget > 0 ? compactTextHeadTail(rawSys, sysBudget) : rawSys;
  const systemParts = [cappedSys, jsonHint].filter(Boolean);
  let sysText = sanitizeUtf8Text(systemParts.join('\n\n').trim());
  if (opts?.maxSystemChars && opts.maxSystemChars > 0 && sysText.length > opts.maxSystemChars) {
    sysText = cappedSys
      ? `${compactTextHeadTail(cappedSys, Math.max(120, opts.maxSystemChars - jsonHint.length - 4))}${jsonHint ? `\n\n${jsonHint}` : ''}`
      : compactTextHeadTail(sysText, opts.maxSystemChars);
  }

  const rawTurns: Array<{ role: 'user' | 'assistant'; content: string | OpenAiContentPart[] }> = [];

  const applyTurnCap = (txt: string) =>
    opts?.maxTurnChars && opts.maxTurnChars > 0 ? compactTextHeadTail(txt, opts.maxTurnChars) : txt;

  if (typeof contents === 'string') {
    const clean = applyTurnCap(sanitizeUtf8Text(contents).trim());
    if (clean) rawTurns.push({ role: 'user', content: clean });
  } else if (Array.isArray(contents)) {
    const sourceTurns =
      opts?.maxHistoryTurns && contents.length > opts.maxHistoryTurns
        ? (contents as NormalizedTurn[]).slice(-opts.maxHistoryTurns)
        : (contents as NormalizedTurn[]);
    for (const turn of sourceTurns) {
      const role = turn?.role === 'model' ? 'assistant' : 'user';
      const parts = Array.isArray(turn?.parts) ? turn.parts : [];
      const textOnly = applyTurnCap(
        sanitizeUtf8Text(
          parts
            .map((p) => (typeof p?.text === 'string' ? p.text : ''))
            .filter(Boolean)
            .join('\n')
        ).trim()
      );
      const validImages = opts?.stripImages
        ? []
        : parts.filter((p) => p?.inlineData?.data && p.inlineData.data.length > 32);

      if (validImages.length === 0) {
        if (textOnly) rawTurns.push({ role, content: textOnly });
      } else {
        const contentArr: OpenAiContentPart[] = [];
        if (textOnly) {
          contentArr.push({ type: 'text', text: textOnly });
        }
        for (const img of validImages) {
          if (img.inlineData) {
            contentArr.push({
              type: 'image_url',
              image_url: {
                url: `data:${img.inlineData.mimeType || 'image/jpeg'};base64,${img.inlineData.data}`,
              },
            });
          }
        }
        if (contentArr.length > 0) {
          rawTurns.push({ role, content: contentArr });
        }
      }
    }
  } else if (contents && typeof contents === 'object' && Array.isArray((contents as { parts?: unknown[] }).parts)) {
    const parts = (contents as { parts: NormalizedPart[] }).parts;
    const textOnly = applyTurnCap(
      sanitizeUtf8Text(
        parts
          .map((p) => (typeof p?.text === 'string' ? p.text : ''))
          .filter(Boolean)
          .join('\n')
      ).trim()
    );
    const validImages = opts?.stripImages
      ? []
      : parts.filter((p) => p?.inlineData?.data && p.inlineData.data.length > 32);
    if (validImages.length === 0) {
      if (textOnly) rawTurns.push({ role: 'user', content: textOnly });
    } else {
      const contentArr: OpenAiContentPart[] = [];
      if (textOnly) contentArr.push({ type: 'text', text: textOnly });
      for (const p of validImages) {
        if (p.inlineData) {
          contentArr.push({
            type: 'image_url',
            image_url: { url: `data:${p.inlineData.mimeType || 'image/jpeg'};base64,${p.inlineData.data}` },
          });
        }
      }
      if (contentArr.length > 0) rawTurns.push({ role: 'user', content: contentArr });
    }
  }

  // Merge consecutive same-role turns so strict OpenAI/Claude/Gemini-compat relays never reject role repetition
  let mergedTurns: Array<{ role: 'user' | 'assistant'; content: string | OpenAiContentPart[] }> = [];
  for (const turn of rawTurns) {
    const prev = mergedTurns[mergedTurns.length - 1];
    if (prev && prev.role === turn.role) {
      if (typeof prev.content === 'string' && typeof turn.content === 'string') {
        prev.content = applyTurnCap(`${prev.content}\n${turn.content}`.trim());
      } else {
        const prevArr: OpenAiContentPart[] =
          typeof prev.content === 'string' ? [{ type: 'text', text: prev.content }] : prev.content;
        const curArr: OpenAiContentPart[] =
          typeof turn.content === 'string' ? [{ type: 'text', text: turn.content }] : turn.content;
        prev.content = [...prevArr, ...curArr];
      }
    } else {
      mergedTurns.push({ role: turn.role, content: turn.content });
    }
  }

  // Enforce total history character budget from newest to oldest when compacting
  if (opts?.maxTotalHistoryChars && opts.maxTotalHistoryChars > 0 && mergedTurns.length > 0) {
    const getTurnLen = (t: { content: string | OpenAiContentPart[] }) =>
      typeof t.content === 'string'
        ? t.content.length
        : t.content.reduce((acc, p) => acc + (p.text ? p.text.length : 0), 0);

    const kept: typeof mergedTurns = [];
    let totalChars = 0;
    for (let i = mergedTurns.length - 1; i >= 0; i--) {
      const cur = mergedTurns[i];
      const len = getTurnLen(cur);
      if (kept.length === 0) {
        if (len > opts.maxTotalHistoryChars && typeof cur.content === 'string') {
          kept.unshift({
            role: cur.role,
            content: compactTextHeadTail(cur.content, opts.maxTotalHistoryChars),
          });
          totalChars = opts.maxTotalHistoryChars;
        } else {
          kept.unshift(cur);
          totalChars += len;
        }
      } else if (totalChars + len <= opts.maxTotalHistoryChars) {
        kept.unshift(cur);
        totalChars += len;
      } else {
        break;
      }
    }
    mergedTurns = kept;
  }

  // Guarantee non-empty conversation starting and ending with a user message
  if (mergedTurns.length === 0) {
    mergedTurns.push({ role: 'user', content: '你好，请自然回应我。' });
  }
  if (mergedTurns[0].role !== 'user') {
    mergedTurns.unshift({ role: 'user', content: '（聊天窗口已打开，请延续语境自然对话）' });
  }
  if (mergedTurns[mergedTurns.length - 1].role !== 'user') {
    mergedTurns.push({ role: 'user', content: '（请你自然地接着刚才的话题说两句）' });
  }

  if (opts?.flattenHistoryToSingleUser) {
    const transcript = mergedTurns
      .map((t) => {
        const textVal =
          typeof t.content === 'string'
            ? t.content
            : t.content
                .filter((p) => p.type === 'text' && p.text)
                .map((p) => p.text)
                .join('\n');
        return textVal ? `${t.role === 'assistant' ? 'Load' : '对方'}：${textVal}` : '';
      })
      .filter(Boolean)
      .join('\n');
    const cappedTranscript =
      opts?.maxTotalHistoryChars && opts.maxTotalHistoryChars > 0
        ? compactTextHeadTail(transcript, opts.maxTotalHistoryChars)
        : transcript;
    const combined = [sysText ? `【设定与要求】\n${sysText}` : '', cappedTranscript ? `【近期对话】\n${cappedTranscript}` : '']
      .filter(Boolean)
      .join('\n\n')
      .trim();
    return [{ role: 'user', content: combined || '你好，请自然回应我。' }];
  }

  const messages: OpenAiMessageItem[] = [];
  if (sysText) {
    if (opts?.foldSystemIntoUser) {
      const first = mergedTurns[0];
      const sysPrefix = `【系统设定与回复格式要求】\n${sysText}\n\n---\n\n`;
      if (typeof first.content === 'string') {
        first.content = `${sysPrefix}${first.content}`;
      } else {
        first.content = [{ type: 'text', text: sysPrefix }, ...first.content];
      }
    } else {
      messages.push({ role: 'system', content: sysText });
    }
  }

  for (const t of mergedTurns) {
    messages.push(t);
  }
  return messages;
}

function buildAnthropicMessages(
  contents: unknown
): Array<{
  role: 'user' | 'assistant';
  content: string | Array<Record<string, unknown>>;
}> {
  const rawTurns: Array<{ role: 'user' | 'assistant'; parts: NormalizedPart[] }> = [];
  if (typeof contents === 'string') {
    rawTurns.push({ role: 'user', parts: [{ text: contents }] });
  } else if (Array.isArray(contents)) {
    for (const t of contents as NormalizedTurn[]) {
      rawTurns.push({
        role: t.role === 'model' ? 'assistant' : 'user',
        parts: Array.isArray(t.parts) ? t.parts : [],
      });
    }
  } else if (contents && typeof contents === 'object' && Array.isArray((contents as { parts?: unknown[] }).parts)) {
    rawTurns.push({ role: 'user', parts: (contents as { parts: NormalizedPart[] }).parts });
  }

  const out: Array<{ role: 'user' | 'assistant'; content: string | Array<Record<string, unknown>> }> = [];
  for (const t of rawTurns) {
    const blocks: Array<Record<string, unknown>> = [];
    for (const p of t.parts) {
      const cleanText = typeof p.text === 'string' ? sanitizeUtf8Text(p.text).trim() : '';
      if (cleanText) {
        blocks.push({ type: 'text', text: cleanText });
      } else if (p.inlineData?.data && p.inlineData.data.length > 32) {
        blocks.push({
          type: 'image',
          source: {
            type: 'base64',
            media_type: p.inlineData.mimeType || 'image/jpeg',
            data: p.inlineData.data,
          },
        });
      }
    }
    if (blocks.length === 0) continue;

    const last = out[out.length - 1];
    if (last && last.role === t.role) {
      const prevBlocks = Array.isArray(last.content)
        ? last.content
        : [{ type: 'text', text: last.content }];
      last.content = [...prevBlocks, ...blocks];
    } else {
      out.push({
        role: t.role,
        content: blocks.length === 1 && blocks[0].type === 'text' ? String(blocks[0].text) : blocks,
      });
    }
  }

  if (out.length === 0 || out[0].role !== 'user') {
    out.unshift({ role: 'user', content: '你好，请自然回应我。' });
  }
  if (out[out.length - 1].role !== 'user') {
    out.push({ role: 'user', content: '（请你自然地接着刚才的话题说两句）' });
  }
  return out;
}

const DEFAULT_UPSTREAM_HEADERS: Record<string, string> = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
};

const ALT_API_UPSTREAM_HEADERS: Record<string, string> = {
  'User-Agent': 'OpenAI/JS 4.68.0',
};

const rejectedThinkingConfigCache = new Set<string>();
const rejectedReasoningEffortCache = new Set<string>();
const preferredAltHeadersUrls = new Set<string>();
const rejectedJsonFormatCache = new Set<string>();
const preferredOpenAiCompatCache = new Map<string, 'strip_params' | 'fold' | 'flatten'>();

export async function fetchProviderModels(
  config: CustomApiConfig,
  timeoutMs = 10000
): Promise<{
  supported: boolean;
  protocol: ResolvedApiProtocol;
  models: ProviderModelItem[];
  endpointTried: string;
  warning?: string;
  errorCode?: ApiErrorCode;
}> {
  const apiKey = sanitizeApiKey(config.apiKey);
  const protocol = detectProtocol(config);
  const { headers: extraHeaders } = parseCustomParams(config.customParams);

  let candidateUrls: string[] = [];
  let reqHeaders: Record<string, string> = { ...extraHeaders };

  if (protocol === 'anthropic') {
    const ep = resolveAnthropicEndpoints(config.apiUrl || 'https://api.anthropic.com/v1');
    candidateUrls = [ep.modelsUrl];
    reqHeaders = {
      ...(apiKey ? { 'x-api-key': apiKey } : {}),
      'anthropic-version': '2023-06-01',
      ...extraHeaders,
    };
  } else if (protocol === 'gemini') {
    const ep = resolveGeminiEndpoints(config.apiUrl || '', config.model || '');
    candidateUrls = [ep.modelsUrl];
    reqHeaders = {
      ...(apiKey ? { 'x-goog-api-key': apiKey } : {}),
      ...extraHeaders,
    };
  } else if (protocol === 'custom') {
    const ep = resolveCustomEndpoints(config.apiUrl || '');
    candidateUrls = [ep.modelsUrl];
    reqHeaders = {
      ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      ...extraHeaders,
    };
  } else {
    const ep = resolveOpenAiEndpoints(config.apiUrl || '');
    candidateUrls = Array.from(new Set([ep.modelsUrl, ep.modelsFallbackUrl]));
    reqHeaders = {
      ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      ...extraHeaders,
    };
  }

  let lastWarning = '';
  let lastErrorCode: ApiErrorCode | undefined;

  for (const endpoint of candidateUrls) {
    try {
      const resp = await fetch(endpoint, {
        method: 'GET',
        headers: {
          ...DEFAULT_UPSTREAM_HEADERS,
          Accept: 'application/json',
          ...reqHeaders,
        },
        signal: AbortSignal.timeout(timeoutMs),
      });
      const rawText = await resp.text().catch(() => '');

      if (!resp.ok) {
        const classified = classifyUpstreamError(resp.status, rawText, [apiKey]);
        if (classified.code === 'invalid_key' || classified.code === 'permission_denied') {
          throw classified;
        }
        lastWarning = classified.message;
        lastErrorCode = classified.code;
        continue;
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        lastWarning = '模型列表接口返回了非 JSON 数据，请手动输入模型名称。';
        lastErrorCode = 'format_incompatible';
        continue;
      }

      const rawList = Array.isArray((parsed as { data?: unknown[] })?.data)
        ? (parsed as { data: unknown[] }).data
        : Array.isArray((parsed as { models?: unknown[] })?.models)
        ? (parsed as { models: unknown[] }).models
        : Array.isArray(parsed)
        ? parsed
        : [];

      const seen = new Set<string>();
      const models: ProviderModelItem[] = [];
      for (const entry of rawList) {
        if (typeof entry === 'string') {
          const id = entry.replace(/^models\//i, '').trim();
          if (id && !seen.has(id)) {
            seen.add(id);
            models.push({ id });
          }
          continue;
        }
        if (entry && typeof entry === 'object') {
          const e = entry as { id?: string; name?: string; displayName?: string; owned_by?: string };
          const rawId = String(e.id || e.name || '').trim();
          const id = rawId.replace(/^models\//i, '');
          if (id && !seen.has(id)) {
            seen.add(id);
            models.push({
              id,
              label: e.displayName && e.displayName !== id ? `${id} (${e.displayName})` : id,
              ownedBy: e.owned_by,
            });
          }
        }
      }

      models.sort((a, b) => a.id.localeCompare(b.id));
      return {
        supported: true,
        protocol,
        models,
        endpointTried: endpoint,
      };
    } catch (err) {
      if (err instanceof ApiAdapterError && (err.code === 'invalid_key' || err.code === 'permission_denied')) {
        throw err;
      }
      const netErr = classifyNetworkError(err, [apiKey]);
      lastWarning = netErr.message;
      lastErrorCode = netErr.code;
    }
  }

  return {
    supported: false,
    protocol,
    models: [],
    endpointTried: candidateUrls[0] || '',
    warning: lastWarning || '此服务商未提供 /models 模型列表接口，请直接手动填写模型名称。',
    errorCode: lastErrorCode,
  };
}

export async function generateViaCustomAdapter(params: {
  config: CustomApiConfig;
  contents: unknown;
  systemInstruction?: string;
  responseMimeType?: string;
  responseSchema?: unknown;
  jsonSchemaHint?: string;
  thinkingLevel?: string;
  maxOutputTokens?: number;
  timeoutMs?: number;
}): Promise<{ text: string; protocol: ResolvedApiProtocol }> {
  const apiKey = sanitizeApiKey(params.config.apiKey);
  const protocol = detectProtocol(params.config);
  const model = String(params.config.model || '').trim();
  const { headers: extraHeaders, body: extraBody } = parseCustomParams(params.config.customParams);
  const timeoutMs = params.timeoutMs ?? 45000;
  const normalizedThinking = String(params.thinkingLevel || '').toUpperCase();

  if (!model && protocol !== 'gemini') {
    throw new ApiAdapterError(
      'model_not_found',
      '请先填写模型名称（例如 deepseek-v4-pro / gpt-4o-mini / claude-3-5-sonnet）。',
      400
    );
  }

  if (protocol === 'gemini') {
    const chosenModel = model || 'gemini-3.1-flash-lite';
    const ep = resolveGeminiEndpoints(params.config.apiUrl || '', chosenModel);
    const contentsArr = Array.isArray(params.contents)
      ? params.contents
      : [{ role: 'user', parts: [{ text: String(params.contents || '') }] }];

    const genCfg: Record<string, unknown> = { ...extraBody };
    if (params.responseMimeType) genCfg.responseMimeType = params.responseMimeType;
    if (params.responseSchema) genCfg.responseSchema = params.responseSchema;
    if (
      typeof params.maxOutputTokens === 'number' &&
      params.maxOutputTokens > 0 &&
      !('maxOutputTokens' in extraBody)
    ) {
      genCfg.maxOutputTokens = params.maxOutputTokens;
    }

    const thinkingCacheKey = `${ep.chatUrl}::${chosenModel}`;
    const shouldAttachThinking =
      !('thinkingConfig' in extraBody) &&
      !rejectedThinkingConfigCache.has(thinkingCacheKey) &&
      (normalizedThinking === 'MINIMAL' || normalizedThinking === 'LOW');

    if (shouldAttachThinking) {
      if (/gemini-2\.5/i.test(chosenModel)) {
        const isPro25 = /2\.5-pro/i.test(chosenModel);
        genCfg.thinkingConfig = {
          thinkingBudget:
            normalizedThinking === 'MINIMAL' ? (isPro25 ? 128 : 0) : isPro25 ? 256 : 256,
        };
      } else if (/gemini-(?:3|4)/i.test(chosenModel)) {
        genCfg.thinkingConfig = { thinkingLevel: normalizedThinking };
      }
    }

    const sendGemini = async (
      withJsonSchema: boolean,
      withThinking: boolean,
      useAltHeaders = false,
      compactMode = false
    ) => {
      const cfgCopy = { ...genCfg };
      if (!withJsonSchema) {
        delete cfgCopy.responseMimeType;
        delete cfgCopy.responseSchema;
      }
      if (!withThinking) {
        delete cfgCopy.thinkingConfig;
      }
      if (compactMode) {
        cfgCopy.maxOutputTokens = Math.min(Number(cfgCopy.maxOutputTokens) || 600, 520);
      }
      const rawSysText = [
        params.systemInstruction || '',
        !withJsonSchema && params.responseMimeType === 'application/json'
          ? `请只输出严格合法的 JSON。${params.jsonSchemaHint ? `格式要求：${params.jsonSchemaHint}` : ''}`
          : '',
      ]
        .filter(Boolean)
        .join('\n\n')
        .trim();
      const sysText = compactMode ? compactTextHeadTail(rawSysText, 1800) : rawSysText;
      const activeContents =
        compactMode && Array.isArray(contentsArr)
          ? (contentsArr as NormalizedTurn[]).slice(-6).map((t) => ({
              ...t,
              parts: Array.isArray(t?.parts)
                ? t.parts.map((p) =>
                    typeof p?.text === 'string'
                      ? { ...p, text: compactTextHeadTail(p.text, 400) }
                      : p
                  )
                : t?.parts,
            }))
          : contentsArr;

      const bodyPayload: Record<string, unknown> = {
        contents: activeContents,
        ...(sysText ? { systemInstruction: { parts: [{ text: sysText }] } } : {}),
        ...(Object.keys(cfgCopy).length > 0 ? { generationConfig: cfgCopy } : {}),
      };

      const resp = await fetch(ep.chatUrl, {
        method: 'POST',
        headers: {
          ...(useAltHeaders ? ALT_API_UPSTREAM_HEADERS : DEFAULT_UPSTREAM_HEADERS),
          Accept: 'application/json',
          'Content-Type': 'application/json',
          ...(apiKey ? { 'x-goog-api-key': apiKey } : {}),
          ...extraHeaders,
        },
        body: JSON.stringify(bodyPayload),
        signal: AbortSignal.timeout(timeoutMs),
      });

      const raw = await resp.text().catch(() => '');
      if (!resp.ok) {
        throw classifyUpstreamError(resp.status, raw, [apiKey]);
      }

      if (raw.trimStart().startsWith('data:')) {
        const sseText = parseSseTextToFullContent(raw);
        if (sseText) return { text: sseText, protocol };
      }

      try {
        const data = JSON.parse(raw);
        const text = extractOpenAiContent(data);
        if (!text) {
          throw new ApiAdapterError('format_incompatible', 'Gemini 接口未返回有效文本内容。', 502, raw);
        }
        return { text, protocol };
      } catch (err) {
        if (err instanceof ApiAdapterError) throw err;
        throw new ApiAdapterError('format_incompatible', 'Gemini 接口返回了非 JSON 响应。', 502, raw);
      }
    };

    try {
      try {
        return await sendGemini(true, shouldAttachThinking, false, false);
      } catch (err) {
        let useAlt = false;
        if (err instanceof ApiAdapterError && err.status === 403) {
          useAlt = true;
          try {
            return await sendGemini(false, false, true, false);
          } catch (altErr) {
            err = altErr;
          }
        }
        if (err instanceof ApiAdapterError && err.code === 'invalid_params') {
          if (isLengthLimitError(err)) {
            return await sendGemini(false, false, useAlt, true);
          }
          if (shouldAttachThinking && /thinking/i.test(err.detail || err.message || '')) {
            rejectedThinkingConfigCache.add(thinkingCacheKey);
            return await sendGemini(true, false, useAlt, false);
          }
          if (params.responseMimeType || params.responseSchema) {
            if (shouldAttachThinking) rejectedThinkingConfigCache.add(thinkingCacheKey);
            return await sendGemini(false, false, useAlt, false);
          }
          if (shouldAttachThinking) {
            rejectedThinkingConfigCache.add(thinkingCacheKey);
            return await sendGemini(true, false, useAlt, false);
          }
        }
        throw err;
      }
    } catch (err) {
      if (err instanceof ApiAdapterError) throw err;
      throw classifyNetworkError(err, [apiKey]);
    }
  }

  if (protocol === 'anthropic') {
    const ep = resolveAnthropicEndpoints(params.config.apiUrl || 'https://api.anthropic.com/v1');
    const anthropicMessages = buildAnthropicMessages(params.contents);
    const sysText = [
      params.systemInstruction || '',
      params.responseMimeType === 'application/json'
        ? `请严格只输出合法 JSON，不要包含 Markdown 代码块或任何额外解释。${
            params.jsonSchemaHint ? `格式要求：${params.jsonSchemaHint}` : ''
          }`
        : '',
    ]
      .filter(Boolean)
      .join('\n\n')
      .trim();

    const payload: Record<string, unknown> = {
      max_tokens: params.maxOutputTokens || 2048,
      ...extraBody,
      model,
      messages: anthropicMessages,
      ...(sysText ? { system: sysText } : {}),
    };

    const sendAnthropic = async (useAltHeaders = false, compactTier: 0 | 1 | 2 = 0) => {
      const activeSys =
        compactTier === 2
          ? compactTextHeadTail(sysText, 900)
          : compactTier === 1
          ? compactTextHeadTail(sysText, 2000)
          : sanitizeUtf8Text(sysText);
      const slicedContents =
        compactTier === 2 && Array.isArray(params.contents)
          ? params.contents.slice(-3)
          : compactTier === 1 && Array.isArray(params.contents)
          ? params.contents.slice(-6)
          : params.contents;
      const activeMsgs = compactTier > 0 ? buildAnthropicMessages(slicedContents) : anthropicMessages;
      const activePayload: Record<string, unknown> =
        compactTier === 2
          ? {
              max_tokens: Math.min(params.maxOutputTokens || 480, 480),
              model,
              messages: activeMsgs,
              ...(activeSys ? { system: activeSys } : {}),
            }
          : compactTier === 1
          ? {
              max_tokens: Math.min(params.maxOutputTokens || 800, 800),
              model,
              messages: activeMsgs,
              ...(activeSys ? { system: activeSys } : {}),
            }
          : {
              ...payload,
              ...(activeSys ? { system: activeSys } : {}),
            };

      const resp = await fetch(ep.chatUrl, {
        method: 'POST',
        headers: {
          ...(useAltHeaders ? ALT_API_UPSTREAM_HEADERS : DEFAULT_UPSTREAM_HEADERS),
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          ...extraHeaders,
        },
        body: JSON.stringify(activePayload),
        signal: AbortSignal.timeout(timeoutMs),
      });

      const rawText = await resp.text().catch(() => '');
      if (!resp.ok) {
        throw classifyUpstreamError(resp.status, rawText, [apiKey]);
      }

      if (rawText.trim().startsWith('event:') || rawText.trim().startsWith('data:')) {
        const sseText = parseSseTextToFullContent(rawText);
        if (sseText) return { text: sseText, protocol };
      }

      let data: unknown;
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new ApiAdapterError(
          'format_incompatible',
          'Anthropic 接口返回了非 JSON 格式响应，请确认接口地址是否支持 /v1/messages。',
          502,
          redactSecrets(rawText.slice(0, 120), [apiKey])
        );
      }
      const text = extractOpenAiContent(data);
      if (!text) {
        throw new ApiAdapterError('format_incompatible', 'Anthropic 接口未返回有效文本字段。', 502);
      }
      return { text, protocol };
    };

    try {
      let useAlt = false;
      try {
        return await sendAnthropic(false, 0);
      } catch (err) {
        if (err instanceof ApiAdapterError && err.status === 403) {
          useAlt = true;
          try {
            return await sendAnthropic(true, 0);
          } catch (altErr) {
            err = altErr;
          }
        }
        if (err instanceof ApiAdapterError && err.code === 'invalid_params') {
          try {
            return await sendAnthropic(useAlt, 1);
          } catch (c1Err) {
            if (isLengthLimitError(c1Err)) {
              return await sendAnthropic(useAlt, 2);
            }
            throw c1Err;
          }
        }
        throw err;
      }
    } catch (err) {
      if (err instanceof ApiAdapterError) throw err;
      throw classifyNetworkError(err, [apiKey]);
    }
  }

  // OpenAI Chat Completions or Custom Adapter
  const chatUrl =
    protocol === 'custom'
      ? resolveCustomEndpoints(params.config.apiUrl || '').chatUrl
      : resolveOpenAiEndpoints(params.config.apiUrl || '').chatUrl;

  const reasoningCacheKey = `${chatUrl}::${model}`;
  const isLikelyReasoningModel =
    /gemini-2\.5|gemini-3|gemini-4|^o[134](?:-|$)|gpt-5|deepseek-r|qwen3/i.test(model);
  const canUseReasoningEffort =
    isLikelyReasoningModel &&
    !('reasoning_effort' in extraBody) &&
    !rejectedReasoningEffortCache.has(reasoningCacheKey) &&
    (normalizedThinking === 'MINIMAL' || normalizedThinking === 'LOW');

  interface OpenAiSendOptions {
    withJsonFormat: boolean;
    withReasoningEffort: boolean;
    withMaxTokens: boolean;
    maxTokensOverride?: number;
    withTemperature: boolean;
    useAltHeaders: boolean;
    msgOpts?: {
      foldSystemIntoUser?: boolean;
      flattenHistoryToSingleUser?: boolean;
      stripImages?: boolean;
      maxSystemChars?: number;
      maxHistoryTurns?: number;
      maxTotalHistoryChars?: number;
      maxTurnChars?: number;
      compactJsonSchemaHint?: boolean;
    };
  }

  const sendRequest = async (opts: OpenAiSendOptions): Promise<{ text: string }> => {
    const messages = buildOpenAiMessages(
      params.contents,
      params.systemInstruction,
      params.responseMimeType,
      params.jsonSchemaHint,
      opts.msgOpts
    );

    const effectiveMaxTokens = opts.maxTokensOverride ?? params.maxOutputTokens;
    const sanitizedExtraBody = { ...extraBody };
    if (!opts.withMaxTokens || typeof opts.maxTokensOverride === 'number') {
      delete sanitizedExtraBody.max_tokens;
      delete sanitizedExtraBody.max_completion_tokens;
    }

    const bodyPayload: Record<string, unknown> = {
      ...(opts.withTemperature ? { temperature: 0.85 } : {}),
      ...sanitizedExtraBody,
      ...(opts.withMaxTokens && typeof effectiveMaxTokens === 'number' && effectiveMaxTokens > 0
        ? { max_tokens: effectiveMaxTokens }
        : {}),
      model,
      messages,
      stream: false,
    };
    if (opts.withJsonFormat && !('response_format' in extraBody)) {
      bodyPayload.response_format = { type: 'json_object' };
    }
    if (opts.withReasoningEffort && !('reasoning_effort' in extraBody)) {
      bodyPayload.reasoning_effort = 'low';
    }

    const resp = await fetch(chatUrl, {
      method: 'POST',
      headers: {
        ...(opts.useAltHeaders ? ALT_API_UPSTREAM_HEADERS : DEFAULT_UPSTREAM_HEADERS),
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        ...extraHeaders,
      },
      body: JSON.stringify(bodyPayload),
      signal: AbortSignal.timeout(timeoutMs),
    });

    const rawText = await resp.text().catch(() => '');
    if (!resp.ok) {
      throw classifyUpstreamError(resp.status, rawText, [apiKey]);
    }

    const trimmed = rawText.trim();
    if (trimmed.startsWith('data:')) {
      const sseText = parseSseTextToFullContent(trimmed);
      if (sseText) return { text: sseText };
    }

    let data: unknown;
    try {
      data = JSON.parse(trimmed);
    } catch {
      throw new ApiAdapterError(
        'format_incompatible',
        `接口返回了非 JSON 格式内容（前 80 字：${redactSecrets(trimmed.slice(0, 80), [apiKey])}），请确认接口 URL 与协议类型。`,
        502
      );
    }

    const content = extractOpenAiContent(data);
    if (!content) {
      throw new ApiAdapterError('format_incompatible', '上游 API 响应缺少可识别的文本内容字段。', 502);
    }
    return { text: content };
  };

  try {
    const wantsJsonFormat =
      params.responseMimeType === 'application/json' && !rejectedJsonFormatCache.has(reasoningCacheKey);
    let useAltHeaders = preferredAltHeadersUrls.has(chatUrl);
    const cachedCompatMode = preferredOpenAiCompatCache.get(reasoningCacheKey);

    const hasImageParts =
      Array.isArray(params.contents) &&
      (params.contents as NormalizedTurn[]).some(
        (t) => Array.isArray(t?.parts) && t.parts.some((p) => Boolean(p?.inlineData?.data))
      );

    const runWithCompatFallbacks = async (): Promise<{ text: string; protocol: ResolvedApiProtocol }> => {
      const initialMsgOpts =
        cachedCompatMode === 'fold' || (cachedCompatMode === 'flatten' && hasImageParts)
          ? {
              foldSystemIntoUser: true,
              maxSystemChars: 2200,
              maxHistoryTurns: 6,
              maxTotalHistoryChars: 2200,
            }
          : cachedCompatMode === 'flatten'
          ? {
              flattenHistoryToSingleUser: true,
              stripImages: true,
              maxSystemChars: 1500,
              maxHistoryTurns: 4,
              maxTotalHistoryChars: 1400,
            }
          : undefined;

      const initialMaxTokensOverride =
        cachedCompatMode === 'flatten'
          ? Math.min(params.maxOutputTokens || 700, 600)
          : cachedCompatMode === 'fold'
          ? Math.min(params.maxOutputTokens || 850, 750)
          : undefined;

      try {
        const res = await sendRequest({
          withJsonFormat: wantsJsonFormat && !cachedCompatMode,
          withReasoningEffort: canUseReasoningEffort && !cachedCompatMode,
          withMaxTokens: true,
          maxTokensOverride: initialMaxTokensOverride,
          withTemperature: cachedCompatMode !== 'fold' && cachedCompatMode !== 'flatten',
          useAltHeaders,
          msgOpts: initialMsgOpts,
        });
        return { text: res.text, protocol };
      } catch (err) {
        if (err instanceof ApiAdapterError && err.status === 403 && !useAltHeaders) {
          useAltHeaders = true;
          preferredAltHeadersUrls.add(chatUrl);
          try {
            const res = await sendRequest({
              withJsonFormat: false,
              withReasoningEffort: false,
              withMaxTokens: true,
              maxTokensOverride: initialMaxTokensOverride,
              withTemperature: cachedCompatMode !== 'fold' && cachedCompatMode !== 'flatten',
              useAltHeaders: true,
              msgOpts: initialMsgOpts,
            });
            return { text: res.text, protocol };
          } catch (altErr) {
            err = altErr;
          }
        }

        if (
          err instanceof ApiAdapterError &&
          (err.code === 'invalid_params' || err.code === 'format_incompatible')
        ) {
          const detailText = `${err.detail || ''} ${err.message || ''}`;
          const initialWasLengthError = isLengthLimitError(err);
          if (canUseReasoningEffort && /reasoning_effort|unsupported|unknown/i.test(detailText)) {
            rejectedReasoningEffortCache.add(reasoningCacheKey);
          }

          // Fallback 1: Strip optional generation parameters when rejection is not a message-length overflow
          if (
            !cachedCompatMode &&
            !initialWasLengthError &&
            (wantsJsonFormat || canUseReasoningEffort || params.maxOutputTokens)
          ) {
            try {
              const res = await sendRequest({
                withJsonFormat: false,
                withReasoningEffort: false,
                withMaxTokens: false,
                withTemperature: !/temperature/i.test(detailText),
                useAltHeaders,
              });
              rejectedJsonFormatCache.add(reasoningCacheKey);
              preferredOpenAiCompatCache.set(reasoningCacheKey, 'strip_params');
              return { text: res.text, protocol };
            } catch (f1Err) {
              err = f1Err;
            }
          }

          // Fallback 2: Moderate compaction + bounded max_tokens (keeps prompt + completion inside typical 4k/8k windows)
          if (
            err instanceof ApiAdapterError &&
            (err.code === 'invalid_params' || err.code === 'format_incompatible') &&
            cachedCompatMode !== 'flatten'
          ) {
            try {
              const res = await sendRequest({
                withJsonFormat: false,
                withReasoningEffort: false,
                withMaxTokens: true,
                maxTokensOverride: Math.min(params.maxOutputTokens || 700, 600),
                withTemperature: false,
                useAltHeaders,
                msgOpts: {
                  foldSystemIntoUser: true,
                  maxSystemChars: 1800,
                  maxHistoryTurns: 6,
                  maxTotalHistoryChars: 1800,
                  maxTurnChars: 500,
                },
              });
              rejectedJsonFormatCache.add(reasoningCacheKey);
              if (!initialWasLengthError) {
                preferredOpenAiCompatCache.set(reasoningCacheKey, 'fold');
              }
              return { text: res.text, protocol };
            } catch (f2Err) {
              err = f2Err;
            }
          }

          // Fallback 3: Tight single-user-message compaction + smaller max_tokens
          if (
            err instanceof ApiAdapterError &&
            (err.code === 'invalid_params' || err.code === 'format_incompatible')
          ) {
            try {
              const res = await sendRequest({
                withJsonFormat: false,
                withReasoningEffort: false,
                withMaxTokens: true,
                maxTokensOverride: Math.min(params.maxOutputTokens || 500, 450),
                withTemperature: false,
                useAltHeaders,
                msgOpts: {
                  flattenHistoryToSingleUser: true,
                  stripImages: true,
                  maxSystemChars: 1100,
                  maxHistoryTurns: 4,
                  maxTotalHistoryChars: 1000,
                  maxTurnChars: 350,
                  compactJsonSchemaHint: true,
                },
              });
              rejectedJsonFormatCache.add(reasoningCacheKey);
              if (!initialWasLengthError) {
                preferredOpenAiCompatCache.set(reasoningCacheKey, 'flatten');
              }
              return { text: res.text, protocol };
            } catch (f3Err) {
              err = f3Err;
            }
          }

          // Fallback 4: Ultra-compact emergency rescue for strict small-context (2k/4k) endpoints
          if (
            err instanceof ApiAdapterError &&
            (err.code === 'invalid_params' || err.code === 'format_incompatible')
          ) {
            try {
              const res = await sendRequest({
                withJsonFormat: false,
                withReasoningEffort: false,
                withMaxTokens: true,
                maxTokensOverride: Math.min(params.maxOutputTokens || 320, 320),
                withTemperature: false,
                useAltHeaders,
                msgOpts: {
                  flattenHistoryToSingleUser: true,
                  stripImages: true,
                  maxSystemChars: 550,
                  maxHistoryTurns: 2,
                  maxTotalHistoryChars: 450,
                  maxTurnChars: 240,
                  compactJsonSchemaHint: true,
                },
              });
              return { text: res.text, protocol };
            } catch (f4Err) {
              err = f4Err;
              // Fallback 5: If upstream rejects `max_tokens` field itself on the ultra-compact payload, retry once omitting `max_tokens`
              if (
                err instanceof ApiAdapterError &&
                err.code === 'invalid_params' &&
                !isLengthLimitError(err) &&
                /max_tokens|unsupported|unknown/i.test(`${err.detail || ''} ${err.message || ''}`)
              ) {
                const res = await sendRequest({
                  withJsonFormat: false,
                  withReasoningEffort: false,
                  withMaxTokens: false,
                  withTemperature: false,
                  useAltHeaders,
                  msgOpts: {
                    flattenHistoryToSingleUser: true,
                    stripImages: true,
                    maxSystemChars: 550,
                    maxHistoryTurns: 2,
                    maxTotalHistoryChars: 450,
                    maxTurnChars: 240,
                    compactJsonSchemaHint: true,
                  },
                });
                return { text: res.text, protocol };
              }
            }
          }
        }

        throw err;
      }
    };

    return await runWithCompatFallbacks();
  } catch (err) {
    if (err instanceof ApiAdapterError) throw err;
    throw classifyNetworkError(err, [apiKey]);
  }
}

export async function streamViaCustomAdapter(
  params: {
    config: CustomApiConfig;
    contents: unknown;
    systemInstruction?: string;
    timeoutMs?: number;
  },
  onDelta: (chunk: string) => void
): Promise<{ text: string; streamed: boolean; protocol: ResolvedApiProtocol; fallbackReason?: string }> {
  const apiKey = sanitizeApiKey(params.config.apiKey);
  const protocol = detectProtocol(params.config);
  const model = String(params.config.model || '').trim();
  const { headers: extraHeaders, body: extraBody } = parseCustomParams(params.config.customParams);
  const timeoutMs = params.timeoutMs ?? 45000;

  if (!model && protocol !== 'gemini') {
    throw new ApiAdapterError('model_not_found', '请先填写模型名称。', 400);
  }

  try {
    let endpoint = '';
    let reqHeaders: Record<string, string> = {};
    let reqBody: Record<string, unknown> = {};

    if (protocol === 'gemini') {
      const ep = resolveGeminiEndpoints(params.config.apiUrl || '', model || 'gemini-3.1-flash-lite');
      endpoint = ep.streamUrl;
      reqHeaders = {
        Accept: 'text/event-stream, application/json',
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
        ...extraHeaders,
      };
      const contentsArr = Array.isArray(params.contents)
        ? params.contents
        : [{ role: 'user', parts: [{ text: String(params.contents || '') }] }];
      reqBody = {
        contents: contentsArr,
        ...(params.systemInstruction
          ? { systemInstruction: { parts: [{ text: params.systemInstruction }] } }
          : {}),
        ...(Object.keys(extraBody).length > 0 ? { generationConfig: extraBody } : {}),
      };
    } else if (protocol === 'anthropic') {
      const ep = resolveAnthropicEndpoints(params.config.apiUrl || 'https://api.anthropic.com/v1');
      endpoint = ep.chatUrl;
      reqHeaders = {
        Accept: 'text/event-stream, application/json',
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        ...extraHeaders,
      };
      reqBody = {
        max_tokens: 2048,
        ...extraBody,
        model,
        messages: buildAnthropicMessages(params.contents),
        ...(params.systemInstruction ? { system: params.systemInstruction } : {}),
        stream: true,
      };
    } else {
      endpoint =
        protocol === 'custom'
          ? resolveCustomEndpoints(params.config.apiUrl || '').chatUrl
          : resolveOpenAiEndpoints(params.config.apiUrl || '').chatUrl;
      reqHeaders = {
        Accept: 'text/event-stream, application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        ...extraHeaders,
      };
      reqBody = {
        temperature: 0.85,
        ...extraBody,
        model,
        messages: buildOpenAiMessages(params.contents, params.systemInstruction),
        stream: true,
      };
    }

    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        ...DEFAULT_UPSTREAM_HEADERS,
        ...reqHeaders,
      },
      body: JSON.stringify(reqBody),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!resp.ok) {
      const errRaw = await resp.text().catch(() => '');
      const classified = classifyUpstreamError(resp.status, errRaw, [apiKey]);
      if (
        resp.status === 403 ||
        classified.code === 'invalid_params' ||
        classified.code === 'format_incompatible'
      ) {
        const fallback = await generateViaCustomAdapter({
          config: params.config,
          contents: params.contents,
          systemInstruction: params.systemInstruction,
          timeoutMs,
        });
        if (fallback.text) onDelta(fallback.text);
        return {
          text: fallback.text,
          streamed: false,
          protocol,
          fallbackReason: '服务商不支持 Streaming 串流，已自动降级为普通请求',
        };
      }
      throw classified;
    }

    const contentType = (resp.headers.get('content-type') || '').toLowerCase();
    if (!resp.body || contentType.includes('application/json')) {
      const rawJson = await resp.text().catch(() => '');
      try {
        const parsed = JSON.parse(rawJson);
        const text = extractOpenAiContent(parsed);
        if (text) {
          onDelta(text);
          return {
            text,
            streamed: false,
            protocol,
            fallbackReason: '服务商直接返回了完整 JSON（未开启 SSE 串流），已自动兼容解析',
          };
        }
      } catch {
        // fall through
      }
    }

    const reader = resp.body!.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let fullText = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith(':') || trimmed.startsWith('event:')) continue;
        const payload = trimmed.startsWith('data:') ? trimmed.slice(5).trim() : trimmed;
        if (!payload || payload === '[DONE]') continue;
        try {
          const parsed = JSON.parse(payload) as Record<string, unknown>;
          let deltaText = '';
          const choices = parsed.choices as Array<{ delta?: { content?: string }; text?: string; message?: { content?: string } }> | undefined;
          if (Array.isArray(choices) && choices[0]) {
            deltaText =
              choices[0].delta?.content ||
              choices[0].text ||
              choices[0].message?.content ||
              '';
          } else {
            const delta = parsed.delta as { type?: string; text?: string } | undefined;
            if (delta?.type === 'text_delta' && typeof delta.text === 'string') {
              deltaText = delta.text;
            } else {
              const cands = parsed.candidates as Array<{ content?: { parts?: Array<{ text?: string }> } }> | undefined;
              if (Array.isArray(cands) && cands[0]?.content?.parts) {
                deltaText = cands[0].content.parts.map((p) => p.text || '').join('');
              }
            }
          }
          if (deltaText) {
            fullText += deltaText;
            onDelta(deltaText);
          }
        } catch {
          // ignore non-json line
        }
      }
    }

    if (!fullText.trim()) {
      const fallback = await generateViaCustomAdapter({
        config: params.config,
        contents: params.contents,
        systemInstruction: params.systemInstruction,
        timeoutMs,
      });
      if (fallback.text) onDelta(fallback.text);
      return {
        text: fallback.text,
        streamed: false,
        protocol,
        fallbackReason: 'Streaming 未产生文本分片，已自动回退普通请求',
      };
    }

    return { text: fullText.trim(), streamed: true, protocol };
  } catch (err) {
    if (err instanceof ApiAdapterError) throw err;
    throw classifyNetworkError(err, [apiKey]);
  }
}

export async function testProviderConnection(config: CustomApiConfig): Promise<ConnectionTestResult> {
  const checks: ConnectionCheckStep[] = [];
  let protocol: ResolvedApiProtocol = 'openai';
  let discoveredModels: ProviderModelItem[] = [];
  let modelsSupported = false;
  const modelInput = String(config.model || '').trim();

  // Step 1: Validate URL & Params & Key syntax
  try {
    protocol = detectProtocol(config);
    sanitizeApiKey(config.apiKey);
    if (protocol !== 'gemini' || config.apiUrl?.trim()) {
      normalizeBaseUrl(config.apiUrl || 'https://generativelanguage.googleapis.com');
    }
    parseCustomParams(config.customParams);
    checks.push({
      key: 'url',
      label: '接口格式与参数解析',
      status: 'pass',
      detail: `已识别协议：${protocol.toUpperCase()}`,
    });
  } catch (err) {
    const adapterErr = classifyNetworkError(err, [config.apiKey || '']);
    checks.push({
      key: 'url',
      label: '接口格式与参数解析',
      status: 'fail',
      detail: adapterErr.message,
    });
    return {
      ok: false,
      configured: false,
      mode: 'custom',
      protocol,
      model: modelInput,
      statusCode: adapterErr.code,
      message: adapterErr.message,
      discoveredModels: [],
      modelsSupported: false,
      compatibility: { chat: false, streaming: false, modelsApi: false },
      checks,
      timestamp: new Date().toISOString(),
    };
  }

  // Step 2: Check Auth & Model discovery via GET /models
  const tModelsStart = Date.now();
  try {
    const mRes = await fetchProviderModels(config, 6000);
    const ms = Date.now() - tModelsStart;
    discoveredModels = mRes.models;
    modelsSupported = mRes.supported;

    if (mRes.supported) {
      checks.push({
        key: 'auth',
        label: 'API Key 鉴权与网络连通',
        status: 'pass',
        detail: `鉴权通过（${ms}ms）`,
        latencyMs: ms,
      });
      const matched = modelInput
        ? mRes.models.some((m) => m.id === modelInput)
        : false;
      checks.push({
        key: 'models',
        label: '模型列表接口 (GET /models)',
        status: 'pass',
        detail:
          mRes.models.length > 0
            ? modelInput
              ? matched
                ? `已获取 ${mRes.models.length} 个模型，目标模型「${modelInput}」在列表中`
                : `已获取 ${mRes.models.length} 个模型（「${modelInput}」未出现在列表中，将继续实测对话接口）`
              : `已获取 ${mRes.models.length} 个可用模型`
            : '接口连通成功，但未返回模型条目',
      });
    } else {
      checks.push({
        key: 'auth',
        label: '网络与模型列表探测',
        status: 'warn',
        detail: mRes.warning || '模型列表接口不可用，改用对话接口验证鉴权',
        latencyMs: ms,
      });
      checks.push({
        key: 'models',
        label: '模型列表接口 (GET /models)',
        status: 'warn',
        detail: '服务商未提供标准 /models 接口（不影响手动填写模型对话）',
      });
    }
  } catch (err) {
    const adapterErr = classifyNetworkError(err, [config.apiKey || '']);
    checks.push({
      key: 'auth',
      label: 'API Key 鉴权校验',
      status: 'fail',
      detail: adapterErr.message,
      latencyMs: Date.now() - tModelsStart,
    });
    return {
      ok: false,
      configured: false,
      mode: 'custom',
      protocol,
      model: modelInput,
      statusCode: adapterErr.code,
      message: adapterErr.message,
      discoveredModels: [],
      modelsSupported: false,
      compatibility: { chat: false, streaming: false, modelsApi: false },
      checks,
      timestamp: new Date().toISOString(),
    };
  }

  const effectiveModel = modelInput || discoveredModels[0]?.id || '';
  if (!effectiveModel) {
    return {
      ok: false,
      configured: false,
      mode: 'custom',
      protocol,
      model: '',
      statusCode: 'model_not_found',
      message: '已成功获取模型列表或连上接口，请先填写或选择一个模型名称后再测试对话。',
      discoveredModels,
      modelsSupported,
      compatibility: { chat: false, streaming: false, modelsApi: modelsSupported },
      checks,
      timestamp: new Date().toISOString(),
    };
  }

  // Step 3: Real Chat Completion test
  const tChatStart = Date.now();
  let probeReply = '';
  try {
    const chatRes = await generateViaCustomAdapter({
      config: { ...config, model: effectiveModel },
      contents: 'Reply with OK',
      systemInstruction: 'Connectivity test. Reply with OK.',
      timeoutMs: 9500,
    });
    probeReply = chatRes.text.slice(0, 60);
    checks.push({
      key: 'chat',
      label: '对话生成接口 (Chat Completions)',
      status: 'pass',
      detail: `模型 ${effectiveModel} 响应正常（${Date.now() - tChatStart}ms）`,
      latencyMs: Date.now() - tChatStart,
    });
  } catch (err) {
    const adapterErr = classifyNetworkError(err, [config.apiKey || '']);
    checks.push({
      key: 'chat',
      label: '对话生成接口 (Chat Completions)',
      status: 'fail',
      detail: adapterErr.message,
      latencyMs: Date.now() - tChatStart,
    });
    return {
      ok: false,
      configured: false,
      mode: 'custom',
      protocol,
      model: effectiveModel,
      statusCode: adapterErr.code,
      message: adapterErr.message,
      discoveredModels,
      modelsSupported,
      compatibility: { chat: false, streaming: false, modelsApi: modelsSupported },
      checks,
      timestamp: new Date().toISOString(),
    };
  }

  // Step 4: Real Streaming test
  const tStreamStart = Date.now();
  let streamOk = false;
  try {
    let chunks = 0;
    const streamRes = await streamViaCustomAdapter(
      {
        config: { ...config, model: effectiveModel },
        contents: 'Say OK',
        systemInstruction: 'Streaming test. Reply with OK.',
        timeoutMs: 6500,
      },
      () => {
        chunks += 1;
      }
    );
    streamOk = streamRes.streamed && chunks > 0;
    checks.push({
      key: 'streaming',
      label: 'Streaming 串流输出',
      status: streamOk ? 'pass' : 'warn',
      detail: streamOk
        ? `SSE 串流正常（收到 ${chunks} 个分片，${Date.now() - tStreamStart}ms）`
        : streamRes.fallbackReason || '未返回标准 SSE 串流，已验证非串流自动降级可用',
      latencyMs: Date.now() - tStreamStart,
    });
  } catch (err) {
    const sErr = classifyNetworkError(err, [config.apiKey || '']);
    checks.push({
      key: 'streaming',
      label: 'Streaming 串流输出',
      status: 'warn',
      detail: `串流探测未通过（将自动降级为普通请求）：${sErr.message}`,
      latencyMs: Date.now() - tStreamStart,
    });
  }

  return {
    ok: true,
    configured: true,
    mode: 'custom',
    protocol,
    model: effectiveModel,
    statusCode: 'connected',
    message: streamOk
      ? `连接成功（${protocol.toUpperCase()}）· 模型 ${effectiveModel} 支持对话与 Streaming 串流`
      : `连接成功（${protocol.toUpperCase()}）· 模型 ${effectiveModel} 对话可用（串流将自动降级兼容）`,
    probeReply,
    discoveredModels,
    modelsSupported,
    compatibility: {
      chat: true,
      streaming: streamOk,
      modelsApi: modelsSupported,
    },
    checks,
    timestamp: new Date().toISOString(),
  };
}
