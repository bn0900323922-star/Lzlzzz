import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Eye,
  EyeOff,
  Download,
  FileCode2,
  Upload,
  RotateCcw,
  Check,
  RefreshCw,
  ImagePlus,
} from 'lucide-react';
import {
  ApiProtocol,
  AppState,
  CharacterCard,
  ChatMessage,
  EngineConfig,
  MemoryItem,
  RpStyle,
  ThinkingPreset,
  UserPersona,
  WorldbookEntry,
} from '../../types';
import { buildRoleplayPrompt } from '../../utils/promptBuilder';
import { readJsonSafe, toCustomApiPayload } from '../../utils/apiClient';
import { generateSingleFileHtml } from '../../utils/singleFileExporter';
import { saveProtectedProxyConfig } from '../../utils/storage';
import { AppHeader } from '../AppHeader';
import { ChatBgPickerModal } from '../ChatBgPickerModal';
import { isImageWallpaper } from '../../utils/chatBackgrounds';

interface DiagnosticCheckItem {
  key: 'url' | 'auth' | 'models' | 'chat' | 'streaming';
  label: string;
  status: 'pass' | 'fail' | 'warn';
  detail: string;
  latencyMs?: number;
}

interface HealthTestResult {
  ok: boolean;
  configured: boolean;
  mode: 'builtin' | 'custom';
  protocol?: string;
  model?: string;
  statusCode?: string;
  message: string;
  probeReply?: string;
  discoveredModels?: Array<{ id: string; label?: string }>;
  modelsSupported?: boolean;
  compatibility?: {
    chat: boolean;
    streaming: boolean;
    modelsApi: boolean;
  };
  checks?: DiagnosticCheckItem[];
}

const PROTOCOL_OPTIONS: Array<{ value: ApiProtocol; label: string; hint: string }> = [
  {
    value: 'auto',
    label: '自动识别协议（推荐）',
    hint: '按 Base URL 与模型特征自动匹配 OpenAI / Claude / Gemini 协议',
  },
  {
    value: 'openai',
    label: 'OpenAI Chat Completions',
    hint: '兼容 OpenAI、DeepSeek、Groq、OpenRouter、Qwen、Kimi、GLM、xAI、Ollama 等',
  },
  {
    value: 'anthropic',
    label: 'Anthropic Messages (Claude)',
    hint: '使用 x-api-key + anthropic-version 协议请求 /v1/messages',
  },
  {
    value: 'gemini',
    label: 'Google Gemini 原生 API',
    hint: '使用 generateContent 原生多模态格式（支持图片与音频直传）',
  },
  {
    value: 'custom',
    label: '自定义通用接口',
    hint: '保留完整自定义路径与 JSON 字段覆盖，兼容非标网关服务',
  },
];

const STATUS_BADGE_MAP: Record<string, string> = {
  connected: '连接成功',
  invalid_key: 'API Key 无效',
  model_not_found: '模型不存在',
  permission_denied: '权限不足 / 额度不够',
  rate_limited: '请求限流 (429)',
  format_incompatible: 'API 格式不兼容',
  invalid_params: '请求参数错误',
  network_error: '网络连接错误',
  server_error: '服务端异常',
};

interface EngineAppProps {
  timeText: string;
  state: AppState;
  engine: EngineConfig;
  activeCharacter: CharacterCard;
  userPersona: UserPersona;
  worldbook: WorldbookEntry[];
  memories: MemoryItem[];
  messages: ChatMessage[];
  onBack: () => void;
  onSaveEngine: (engine: EngineConfig) => void;
  onImportState: (next: AppState) => void;
  onResetState: () => void;
  callVoiceEnabled?: boolean;
  onToggleCallVoice?: (next: boolean) => void;
  canReopenBlockOption?: boolean;
  onReopenBlockOption?: () => void;
  unifiedWallpaper?: string;
  onApplyUnifiedWallpaper?: (value: string) => void;
  userBirthday?: string;
  onUpdateUserBirthday?: (next: string) => void;
}

const PRESET_API_MODELS: Array<{ group: string; models: string[] }> = [
  {
    group: 'OpenAI',
    models: ['gpt-4o', 'gpt-4o-mini', 'gpt-4.1', 'gpt-4.1-mini', 'o3-mini', 'o4-mini'],
  },
  {
    group: 'Anthropic Claude',
    models: ['claude-sonnet-4-20250514', 'claude-3-7-sonnet-20250219', 'claude-3-5-sonnet-20241022', 'claude-3-5-haiku-20241022'],
  },
  {
    group: 'Google Gemini',
    models: ['gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-2.0-flash'],
  },
  {
    group: 'DeepSeek / xAI / 国产主流',
    models: ['deepseek-chat', 'deepseek-reasoner', 'grok-3', 'grok-3-mini', 'qwen-max', 'qwen-plus', 'glm-4-plus', 'moonshot-v1-32k', 'doubao-1.5-pro-32k'],
  },
];

const ALL_PRESET_MODEL_IDS = PRESET_API_MODELS.flatMap((g) => g.models);

export const EngineApp: React.FC<EngineAppProps> = ({
  timeText,
  state,
  engine,
  activeCharacter,
  userPersona,
  worldbook,
  memories,
  messages,
  onBack,
  onSaveEngine,
  onImportState,
  onResetState,
  callVoiceEnabled = true,
  onToggleCallVoice,
  canReopenBlockOption = false,
  onReopenBlockOption,
  unifiedWallpaper = '',
  onApplyUnifiedWallpaper,
  userBirthday = '',
  onUpdateUserBirthday,
}) => {
  const [activeTab, setActiveTab] = useState<'api' | 'dialogue' | 'appearance' | 'backup'>('api');
  const [blockReopenTip, setBlockReopenTip] = useState('');
  const [showUnifiedBgPicker, setShowUnifiedBgPicker] = useState(false);
  const [unifiedBgTip, setUnifiedBgTip] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [healthState, setHealthState] = useState<'idle' | 'checking' | 'ok' | 'error'>('idle');
  const [healthMessage, setHealthMessage] = useState('');
  const [healthResult, setHealthResult] = useState<HealthTestResult | null>(null);
  const [modelsFetching, setModelsFetching] = useState(false);
  const [modelsNotice, setModelsNotice] = useState<{
    tone: 'ok' | 'warn' | 'error';
    text: string;
  } | null>(null);
  const [backupNotice, setBackupNotice] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const currentProtocol: ApiProtocol = engine.apiProtocol || 'auto';
  const availableModels = useMemo(() => {
    const list = Array.isArray(engine.customModelsCache) ? engine.customModelsCache : [];
    const cur = (engine.customModel || '').trim();
    if (cur && !list.includes(cur)) {
      return [cur, ...list];
    }
    return list;
  }, [engine.customModelsCache, engine.customModel]);

  // Retain runtime prompt assembly hook in code without displaying a preview panel
  void buildRoleplayPrompt;
  void activeCharacter;
  void userPersona;
  void worldbook;
  void memories;
  void messages;

  const triggerBackupNotice = (msg: string) => {
    setBackupNotice(msg);
    window.setTimeout(() => setBackupNotice(''), 2600);
  };

  const updateEngineSafe = (next: EngineConfig) => {
    saveProtectedProxyConfig(next);
    onSaveEngine(next);
  };

  const handleFetchModels = async () => {
    setModelsFetching(true);
    setModelsNotice(null);
    try {
      const res = await fetch('/api/models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customConfig: toCustomApiPayload(engine),
        }),
      });
      const parsed = await readJsonSafe<{
        ok?: boolean;
        supported?: boolean;
        protocol?: string;
        models?: Array<{ id: string; label?: string }>;
        warning?: string;
        error?: string;
      }>(res);

      if (!parsed.ok) {
        throw new Error(parsed.data?.error || parsed.parseError || '获取模型列表失败');
      }

      const list = Array.isArray(parsed.data.models)
        ? parsed.data.models.map((m) => String(m.id || '').trim()).filter(Boolean)
        : [];

      if (list.length > 0) {
        const nextModel = (engine.customModel || '').trim() || list[0];
        updateEngineSafe({
          ...engine,
          customModel: nextModel,
          customModelsCache: list,
        });
        setModelsNotice({
          tone: 'ok',
          text: `已自动获取 ${list.length} 个可用模型（可下拉选择，也可手动改写任意模型名）`,
        });
      } else if (parsed.data.supported === false) {
        setModelsNotice({
          tone: 'warn',
          text:
            parsed.data.warning ||
            '该服务商未提供标准 /models 列表接口，不影响直接使用上方输入框手动填写模型名称。',
        });
      } else {
        setModelsNotice({
          tone: 'warn',
          text: '接口连通成功，但未返回模型列表，请直接手动输入模型名称。',
        });
      }
    } catch (err) {
      setModelsNotice({
        tone: 'error',
        text: err instanceof Error ? err.message : '无法拉取模型列表（仍可手动填写模型测试连通）',
      });
    } finally {
      setModelsFetching(false);
    }
  };

  const handleTestConnection = async () => {
    setHealthState('checking');
    setHealthMessage('');
    setHealthResult(null);
    try {
      const res = await fetch('/api/health', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customConfig: toCustomApiPayload(engine),
        }),
      });
      const parsed = await readJsonSafe<HealthTestResult & { error?: string }>(res);
      const data = parsed.data;
      if (!data || typeof data !== 'object' || (!data.message && !data.error && parsed.parseError)) {
        throw new Error(parsed.parseError || '接口返回异常，无法解析检测结果');
      }

      const discoveredIds = Array.isArray(data.discoveredModels)
        ? data.discoveredModels.map((m) => String(m.id || '').trim()).filter(Boolean)
        : [];
      const isCustomActive = engine.apiMode === 'custom';
      if (isCustomActive && discoveredIds.length > 0) {
        updateEngineSafe({
          ...engine,
          apiMode: 'custom',
          customModelsCache: discoveredIds,
          customModel: (engine.customModel || '').trim() || discoveredIds[0] || '',
        });
      }

      const isOk = Boolean(parsed.ok && (data.ok ?? data.configured));
      setHealthResult({
        ok: isOk,
        configured: Boolean(data.configured),
        mode: data.mode === 'builtin' ? 'builtin' : isCustomActive ? 'custom' : 'builtin',
        protocol: data.protocol,
        model: data.model,
        statusCode: data.statusCode,
        message: data.message || data.error || (isOk ? '连接成功' : '连接检测未通过'),
        probeReply: data.probeReply,
        discoveredModels: data.discoveredModels,
        modelsSupported: data.modelsSupported,
        compatibility: data.compatibility,
        checks: Array.isArray(data.checks) ? data.checks : undefined,
      });
      setHealthState(isOk ? 'ok' : 'error');
      setHealthMessage(
        data.message ||
          data.error ||
          (isOk ? `已连通 · 模型 ${data.model || ''}` : '连接检测未通过，请查看详情')
      );
    } catch (err) {
      setHealthState('error');
      setHealthMessage(err instanceof Error ? err.message : '无法连接到接口服务');
    }
  };

  const handleDownloadSingleHtml = () => {
    const html = generateSingleFileHtml(state);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'xiaoshouji-offline.html';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    triggerBackupNotice('已打包生成单文件 xiaoshouji-offline.html');
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `xiaoshouji-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    triggerBackupNotice('已导出 JSON 完整存档');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}')) as AppState;
        if (!Array.isArray(parsed.characters) || parsed.characters.length === 0) {
          throw new Error('存档格式不正确');
        }
        onImportState(parsed);
        triggerBackupNotice('存档导入成功，所有角色与记忆已恢复');
      } catch {
        triggerBackupNotice('导入失败：请确认选择的是正确的 JSON 备份文件');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="flex-1 flex flex-col bg-[#F7F8FA] text-zinc-900 overflow-hidden">
      <AppHeader timeText={timeText} title="设定" onBack={onBack} />

      <div className="px-4 pt-2.5 pb-2 bg-white border-b border-zinc-200 shrink-0">
        <div className="grid grid-cols-4 gap-1 bg-zinc-100 border border-zinc-200 p-1 rounded-xl">
          {(
            [
              { id: 'api', label: '接口' },
              { id: 'dialogue', label: '对话' },
              { id: 'appearance', label: '外观' },
              { id: 'backup', label: '备份' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`h-8 rounded-lg text-xs font-bold transition-colors ${
                activeTab === tab.id
                  ? 'bg-zinc-900 text-white shadow-xs'
                  : 'text-zinc-500 hover:text-zinc-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 phone-scroll pb-6 bg-[#F7F8FA]">
        {activeTab === 'api' && (
          <>
            {/* Connection & Custom API Config */}
            <div className="bg-white border border-zinc-200/80 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-extrabold text-zinc-900">API 接口设定</p>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    默认即享内置免费 API（免设置直接用），也可随时切换自定义接口
                  </p>
                </div>
                <button
                  type="button"
                  disabled={healthState === 'checking'}
                  onClick={handleTestConnection}
                  className="h-8 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-60 text-white text-xs font-extrabold shrink-0 transition-colors"
                >
                  {healthState === 'checking' ? '实测中…' : '测试连通'}
                </button>
              </div>

              {/* API Source Mode Switch: Built-in Free (Zero Config) vs Custom */}
              <div className="grid grid-cols-2 gap-1.5 bg-[#F4F5F7] border border-zinc-200 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setHealthState('idle');
                    setHealthMessage('');
                    setHealthResult(null);
                    updateEngineSafe({ ...engine, apiMode: 'builtin' });
                  }}
                  className={`py-2 px-2.5 rounded-lg text-left transition-all ${
                    engine.apiMode !== 'custom'
                      ? 'bg-zinc-900 text-white shadow-xs'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  <div className="text-xs font-extrabold">内置免费 API</div>
                  <div
                    className={`text-[10px] mt-0.5 ${
                      engine.apiMode !== 'custom' ? 'text-zinc-300' : 'text-zinc-400'
                    }`}
                  >
                    无需手动设置，开箱即用
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setHealthState('idle');
                    setHealthMessage('');
                    setHealthResult(null);
                    updateEngineSafe({ ...engine, apiMode: 'custom' });
                  }}
                  className={`py-2 px-2.5 rounded-lg text-left transition-all ${
                    engine.apiMode === 'custom'
                      ? 'bg-zinc-900 text-white shadow-xs'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  <div className="text-xs font-extrabold">自定义 API</div>
                  <div
                    className={`text-[10px] mt-0.5 ${
                      engine.apiMode === 'custom' ? 'text-zinc-300' : 'text-zinc-400'
                    }`}
                  >
                    自由填写地址、模型与密钥
                  </div>
                </button>
              </div>

              {engine.apiMode !== 'custom' ? (
                <div className="space-y-2.5 pt-2 border-t border-zinc-200/80">
                  <div className="rounded-xl bg-[#F4F5F7] border border-zinc-200 p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-zinc-900">
                        内置免费高速线路已就绪
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-zinc-900 text-white">
                        免配置
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-600 leading-relaxed">
                      无需填写 API Base URL、模型名称或密钥，直接支持微信对话、陪伴互动、语音翻译、点外卖下单与读取当前画面。
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 pt-2 border-t border-zinc-200/80">
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                      API 协议类型
                    </label>
                    <select
                      value={currentProtocol}
                      onChange={(e) =>
                        updateEngineSafe({
                          ...engine,
                          apiMode: 'custom',
                          apiProtocol: e.target.value as ApiProtocol,
                        })
                      }
                      className="w-full px-3 py-2 text-xs bg-[#F4F5F7] border border-zinc-200 rounded-xl text-zinc-900 font-semibold focus:outline-none"
                    >
                      {PROTOCOL_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <p className="text-[11px] text-zinc-400 mt-1">
                      {PROTOCOL_OPTIONS.find((o) => o.value === currentProtocol)?.hint}
                    </p>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                      API Base URL（自由填写任意平台或自建接口地址）
                    </label>
                    <input
                      type="text"
                      value={engine.customApiUrl ?? ''}
                      onChange={(e) =>
                        updateEngineSafe({ ...engine, apiMode: 'custom', customApiUrl: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs bg-[#F4F5F7] border border-zinc-200 rounded-xl text-zinc-900 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                      API Key（仅在服务端代理中携带，本地接口如 Ollama 可留空）
                    </label>
                    <div className="relative flex items-center">
                      <input
                        type={showApiKey ? 'text' : 'password'}
                        value={engine.customApiKey ?? ''}
                        onChange={(e) =>
                          updateEngineSafe({ ...engine, apiMode: 'custom', customApiKey: e.target.value })
                        }
                        className="w-full pl-3 pr-9 py-2 text-xs bg-[#F4F5F7] border border-zinc-200 rounded-xl text-zinc-900 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowApiKey((v) => !v)}
                        aria-label={showApiKey ? '隐藏密钥' : '显示密钥'}
                        className="absolute right-2.5 text-zinc-400 hover:text-zinc-700"
                      >
                        {showApiKey ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="block text-[11px] font-bold text-zinc-500">
                        模型名称（请自行填写或点击右侧拉取）
                      </label>
                      <button
                        type="button"
                        disabled={modelsFetching}
                        onClick={handleFetchModels}
                        className="h-6 px-2 rounded-lg bg-[#F4F5F7] hover:bg-zinc-200 border border-zinc-200 text-[11px] font-bold text-zinc-700 flex items-center gap-1 disabled:opacity-60"
                      >
                        <RefreshCw
                          className={`w-3 h-3 ${modelsFetching ? 'animate-spin' : ''}`}
                        />
                        <span>{modelsFetching ? '拉取中…' : '获取模型列表'}</span>
                      </button>
                    </div>

                    <input
                      type="text"
                      value={engine.customModel ?? ''}
                      onChange={(e) =>
                        updateEngineSafe({ ...engine, apiMode: 'custom', customModel: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs bg-[#F4F5F7] border border-zinc-200 rounded-xl text-zinc-900 focus:outline-none"
                    />

                    <div className="space-y-1.5 pt-0.5">
                      <select
                        value={
                          availableModels.includes((engine.customModel || '').trim()) ||
                          ALL_PRESET_MODEL_IDS.includes((engine.customModel || '').trim())
                            ? (engine.customModel || '').trim()
                            : ''
                        }
                        onChange={(e) => {
                          if (e.target.value) {
                            updateEngineSafe({ ...engine, apiMode: 'custom', customModel: e.target.value });
                          }
                        }}
                        className="w-full px-2.5 py-1.5 text-[11px] bg-[#F4F5F7] border border-zinc-200 rounded-lg text-zinc-700 focus:outline-none"
                      >
                        <option value="">
                          {availableModels.length > 0
                            ? `选择已拉取模型（${availableModels.length} 个）或预设 API 模型`
                            : '快速选择常用预设 API 模型'}
                        </option>
                        {availableModels.length > 0 && (
                          <optgroup label={`接口已拉取模型（${availableModels.length}）`}>
                            {availableModels.map((m) => (
                              <option key={`fetched_${m}`} value={m}>
                                {m}
                              </option>
                            ))}
                          </optgroup>
                        )}
                        {PRESET_API_MODELS.map((grp) => (
                          <optgroup key={grp.group} label={grp.group}>
                            {grp.models.map((m) => (
                              <option key={`preset_${m}`} value={m}>
                                {m}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                    </div>

                    {modelsNotice && (
                      <p className="text-[11px] rounded-lg px-2.5 py-1.5 border bg-zinc-100 text-zinc-800 border-zinc-300">
                        {modelsNotice.text}
                      </p>
                    )}
                  </div>

                  <p className="text-[11px] text-zinc-600 bg-[#F4F5F7] border border-zinc-200 rounded-lg px-2.5 py-1.5">
                    已开启独立持久化保护：刷新、切页或重置存档均不会清除您填入的 API 地址、模型与密钥。
                  </p>
                </div>
              )}

              {(healthMessage || healthResult) && (
                <div className="text-xs px-3 py-2.5 rounded-xl border space-y-2 bg-zinc-100 text-zinc-800 border-zinc-300">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-1.5">
                      {healthState === 'ok' ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-zinc-600" />
                      ) : (
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-zinc-600" />
                      )}
                      <span className="font-semibold leading-snug">{healthMessage}</span>
                    </div>
                    {healthResult?.statusCode && (
                      <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-md border bg-zinc-200 text-zinc-800 border-zinc-300">
                        {STATUS_BADGE_MAP[healthResult.statusCode] || healthResult.statusCode}
                      </span>
                    )}
                  </div>

                  {healthResult?.compatibility && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md border bg-white text-zinc-700 border-zinc-300">
                        对话生成：{healthResult.compatibility.chat ? '支持' : '未通过'}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md border bg-white text-zinc-700 border-zinc-300">
                        Streaming 串流：{healthResult.compatibility.streaming ? '支持' : '自动降级兼容'}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md border bg-white text-zinc-700 border-zinc-300">
                        模型列表：{healthResult.compatibility.modelsApi ? '支持' : '手动填写'}
                      </span>
                    </div>
                  )}

                  {Array.isArray(healthResult?.checks) && healthResult.checks.length > 0 && (
                    <div className="space-y-1 pt-1 border-t border-black/10">
                      {healthResult.checks.map((c) => (
                        <div key={c.key} className="flex items-start gap-1.5 text-[11px] leading-snug">
                          {c.status === 'pass' ? (
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-zinc-600" />
                          ) : c.status === 'warn' ? (
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-zinc-600" />
                          ) : (
                            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-zinc-600" />
                          )}
                          <div>
                            <span className="font-bold">{c.label}：</span>
                            <span>{c.detail}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {activeTab === 'dialogue' && (
          <>
            {/* Context & RP Assembly Controls */}
            <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-4">
              <div>
                <label className="block text-xs font-bold text-zinc-500 mb-1.5">
                  思考深度（入戏细腻度）
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['LOW', 'MEDIUM', 'HIGH'] as ThinkingPreset[]).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => updateEngineSafe({ ...engine, thinkingLevel: lvl })}
                      className={`py-2 text-xs font-bold rounded-xl border transition-colors ${
                        engine.thinkingLevel === lvl
                          ? 'bg-zinc-900 text-white border-zinc-900'
                          : 'bg-zinc-100 text-zinc-500 border-zinc-200 hover:bg-zinc-200'
                      }`}
                    >
                      {lvl === 'LOW' ? '快速响应' : lvl === 'MEDIUM' ? '均衡入戏' : '深度推演'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-500 mb-1.5">
                  语C 回复风格
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'wechat_casual', label: '纯对话无动作' },
                      { id: 'hybrid_action', label: '极简神态' },
                      { id: 'literary_rp', label: '文字RP描写' },
                    ] as Array<{ id: RpStyle; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateEngineSafe({ ...engine, rpStyle: opt.id })}
                      className={`py-2 px-1 text-xs font-bold rounded-xl border transition-colors ${
                        engine.rpStyle === opt.id
                          ? 'bg-zinc-900 text-white border-zinc-900'
                          : 'bg-zinc-100 text-zinc-500 border-zinc-200 hover:bg-zinc-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>


              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-xs font-bold text-zinc-500 mb-1">
                    携带历史消息条数
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={120}
                    value={engine.historyLimit}
                    onChange={(e) =>
                      updateEngineSafe({ ...engine, historyLimit: Number(e.target.value) || 60 })
                    }
                    className="w-full px-3 py-2 text-sm bg-zinc-100 border border-zinc-200 rounded-xl text-zinc-900 tabular-nums focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-500 mb-1">
                    世界书扫描深度
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={engine.worldbookScanDepth}
                    onChange={(e) =>
                      updateEngineSafe({ ...engine, worldbookScanDepth: Number(e.target.value) || 6 })
                    }
                    className="w-full px-3 py-2 text-sm bg-zinc-100 border border-zinc-200 rounded-xl text-zinc-900 tabular-nums focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-500 mb-1">
                  附加全局指令（Prompt 末尾微调）
                </label>
                <textarea
                  rows={2}
                  value={engine.customSystemTail}
                  onChange={(e) => updateEngineSafe({ ...engine, customSystemTail: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-zinc-100 border border-zinc-200 rounded-xl text-zinc-900 focus:outline-none"
                />
              </div>
            </div>

            {/* Action Description Switches + Call Voice Controls */}
            <div className="bg-white border border-zinc-200/80 rounded-2xl p-4 space-y-3">
              <div>
                <p className="text-sm font-extrabold text-zinc-900">动作描写与通话设定</p>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  分别控制微信与陪伴/通话的动作描写开关与声音设置
                </p>
              </div>

              <label className="flex items-center justify-between gap-3 rounded-xl bg-[#F4F5F7] border border-zinc-200/80 px-3 py-2.5 cursor-pointer">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-zinc-900">在微信中添加动作</div>
                  <div className="text-[10.5px] text-zinc-500 mt-0.5">
                    开启后，微信回复里的动作或神态描写都会放在（）里面
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(engine.allowWechatActions)}
                  onChange={(e) =>
                    updateEngineSafe({ ...engine, allowWechatActions: e.target.checked })
                  }
                  className="accent-zinc-900 w-4 h-4 shrink-0"
                />
              </label>

              <label className="flex items-center justify-between gap-3 rounded-xl bg-[#F4F5F7] border border-zinc-200/80 px-3 py-2.5 cursor-pointer">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-zinc-900">在陪伴和语音中添加动作</div>
                  <div className="text-[10.5px] text-zinc-500 mt-0.5">
                    开启后，会在屏幕上气泡位置用 &quot; 动作 &quot; 独立显示；视频时可随你的镜头反应但不会触碰你的物品
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(engine.allowCompanionCallActions)}
                  onChange={(e) =>
                    updateEngineSafe({ ...engine, allowCompanionCallActions: e.target.checked })
                  }
                  className="accent-zinc-900 w-4 h-4 shrink-0"
                />
              </label>

              <label className="flex items-center justify-between gap-3 rounded-xl bg-[#F4F5F7] border border-zinc-200/80 px-3 py-2.5 cursor-pointer">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-zinc-900">打电话时播放语音声音</div>
                  <div className="text-[10.5px] text-zinc-500 mt-0.5">
                    关闭后在语音或视频通话期间只显示字幕气泡，不播放声音
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={callVoiceEnabled}
                  onChange={(e) => onToggleCallVoice?.(e.target.checked)}
                  className="accent-zinc-900 w-4 h-4 shrink-0"
                />
              </label>

              <div className="rounded-xl bg-[#F4F5F7] border border-zinc-200/80 px-3 py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-zinc-900">拉黑剧情选项开关</div>
                  <div className="text-[10.5px] text-zinc-500 mt-0.5">
                    {canReopenBlockOption
                      ? '此前拉黑剧情已锁定按钮，点击右侧可重新打开拉黑选项'
                      : '当前微信、联系人与电话的拉黑选项处于开启状态'}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!canReopenBlockOption}
                  onClick={() => {
                    onReopenBlockOption?.();
                    setBlockReopenTip('已重新打开拉黑选项');
                    window.setTimeout(() => setBlockReopenTip(''), 2500);
                  }}
                  className="h-8 px-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:bg-zinc-200 disabled:text-zinc-500 text-white text-[11px] font-bold shrink-0 transition-colors"
                >
                  {canReopenBlockOption ? '重新打开' : '已开启'}
                </button>
              </div>
              {blockReopenTip && (
                <div className="text-[11px] font-bold text-zinc-800 bg-zinc-100 border border-zinc-300 rounded-lg px-2.5 py-1.5">
                  {blockReopenTip}
                </div>
              )}
            </div>

          </>
        )}

        {activeTab === 'appearance' && (
          <>
            {/* Unified Chat Background Setting */}
            {onApplyUnifiedWallpaper && (
              <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-zinc-900">统一聊天背景图</p>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      一键同步微信、联系人短信与银行客服的聊天背景，各对话仍可在右上角单独修改
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowUnifiedBgPicker(true)}
                    className="h-9 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-xs font-bold text-white flex items-center gap-1.5 shrink-0 transition-colors"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>设置背景</span>
                  </button>
                </div>

                {unifiedWallpaper && (
                  <div className="flex items-center justify-between gap-2.5 rounded-xl bg-zinc-50 border border-zinc-200 px-3 py-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {isImageWallpaper(unifiedWallpaper) ? (
                        <img
                          src={unifiedWallpaper}
                          alt="统一聊天背景预览"
                          referrerPolicy="no-referrer"
                          className="w-8 h-8 rounded-lg object-cover border border-zinc-200 shrink-0"
                        />
                      ) : (
                        <span
                          className="w-8 h-8 rounded-lg border border-zinc-200 shrink-0"
                          style={{ background: unifiedWallpaper }}
                        />
                      )}
                      <span className="text-[11.5px] font-semibold text-zinc-700 truncate">
                        已启用统一背景
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onApplyUnifiedWallpaper('');
                        setUnifiedBgTip('已恢复全部对话为默认背景');
                        window.setTimeout(() => setUnifiedBgTip(''), 2500);
                      }}
                      className="text-[11px] font-semibold text-zinc-500 hover:text-zinc-900 shrink-0"
                    >
                      恢复默认
                    </button>
                  </div>
                )}

                {unifiedBgTip && (
                  <div className="text-[11px] font-bold text-zinc-800 bg-zinc-100 border border-zinc-300 rounded-lg px-2.5 py-1.5">
                    {unifiedBgTip}
                  </div>
                )}
              </div>
            )}

            {onUpdateUserBirthday && (
              <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-2.5">
                <div>
                  <p className="text-sm font-extrabold text-zinc-900">我的生日</p>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {activeCharacter.remark || activeCharacter.name} 会牢记前4位出生年份、第5-6位月份与最后2位日期
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={userBirthday}
                    onChange={(e) => onUpdateUserBirthday(e.target.value)}
                    placeholder="例：20050721"
                    aria-label="我的生日"
                    className="w-[176px] h-8 px-2.5 rounded-lg bg-zinc-100 border border-zinc-200 text-[11.5px] font-semibold text-zinc-900 text-center placeholder:text-center placeholder:text-zinc-400 tabular-nums focus:outline-none focus:border-zinc-400"
                  />
                  {userBirthday && (
                    <button
                      type="button"
                      onClick={() => onUpdateUserBirthday('')}
                      className="h-8 px-2.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-[11px] font-bold text-zinc-700 shrink-0"
                    >
                      清空
                    </button>
                  )}
                </div>
              </div>
            )}

            <ChatBgPickerModal
              open={showUnifiedBgPicker}
              title="设置统一聊天背景"
              currentValue={unifiedWallpaper}
              onSelect={(val) => {
                onApplyUnifiedWallpaper?.(val);
                setUnifiedBgTip(val ? '已统一应用到全部聊天与客服背景' : '已恢复全部对话为默认背景');
                window.setTimeout(() => setUnifiedBgTip(''), 2500);
              }}
              onClose={() => setShowUnifiedBgPicker(false)}
            />
          </>
        )}

        {activeTab === 'backup' && (
          <>
            {backupNotice && (
              <div className="text-xs font-bold text-zinc-800 bg-zinc-100 border border-zinc-300 rounded-xl px-3 py-2 flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 shrink-0 text-zinc-600" />
                <span>{backupNotice}</span>
              </div>
            )}

            <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-zinc-100 text-zinc-900 border border-zinc-200 flex items-center justify-center shrink-0">
                  <FileCode2 className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-zinc-900">
                    导出单文件小手机（.html）
                  </h2>
                  <p className="text-xs text-zinc-500 leading-relaxed mt-1">
                    把当前所有角色人设卡、世界书、长期记忆、聊天记录、壁纸和界面打包成单个 HTML 文件，存进手机本地即可离线打开。
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleDownloadSingleHtml}
                className="w-full h-11 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-extrabold flex items-center justify-center gap-2 transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>下载单文件小手机 (.html)</span>
              </button>
            </div>

            <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3">
              <h2 className="text-sm font-extrabold text-zinc-900">本地数据存档</h2>
              <p className="text-xs text-zinc-500 leading-relaxed">
                所有对话、事件、记忆都会持久保留在本机浏览器和 IndexedDB 中，刷新或关闭网页均不会丢失。建议更换设备前导出 JSON 备份。
              </p>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleDownloadJson}
                  className="h-10 rounded-xl border border-zinc-200 bg-zinc-100 hover:bg-zinc-200 text-xs font-bold text-zinc-800 flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>导出 JSON</span>
                </button>

                <label className="h-10 rounded-xl border border-zinc-200 bg-zinc-100 hover:bg-zinc-200 text-xs font-bold text-zinc-800 flex items-center justify-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>导入存档</span>
                  <input
                    type="file"
                    accept="application/json"
                    onChange={handleImportJson}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-2.5">
              <h2 className="text-sm font-extrabold text-zinc-900">恢复初始数据</h2>
              {confirmReset ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="flex-1 h-10 rounded-xl border border-zinc-200 text-xs font-bold text-zinc-500"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetState();
                      setConfirmReset(false);
                      triggerBackupNotice('已恢复初始角色与预设数据');
                    }}
                    className="flex-1 h-10 rounded-xl bg-rose-600 text-white text-xs font-bold"
                  >
                    确认清空并重置
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="w-full h-10 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-950/40 text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>重置所有本地数据</span>
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
