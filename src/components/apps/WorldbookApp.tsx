import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Search, Pencil } from 'lucide-react';
import {
  CharacterCard,
  ChatMessage,
  WorldbookEntry,
  WorldbookMode,
  WorldbookPosition,
} from '../../types';
import { matchWorldbookEntries } from '../../utils/promptBuilder';
import { AppHeader } from '../AppHeader';

interface WorldbookAppProps {
  timeText: string;
  entries: WorldbookEntry[];
  activeCharacter: CharacterCard;
  recentMessages: ChatMessage[];
  scanDepth: number;
  maxEntries: number;
  onBack: () => void;
  onSaveEntries: (entries: WorldbookEntry[]) => void;
}

const POSITION_LABELS: Record<WorldbookPosition, string> = {
  before_persona: '人设之前',
  after_persona: '人设之后',
  before_history: '对话之前',
};

export const WorldbookApp: React.FC<WorldbookAppProps> = ({
  timeText,
  entries,
  activeCharacter,
  recentMessages,
  scanDepth,
  maxEntries,
  onBack,
  onSaveEntries,
}) => {
  const [editing, setEditing] = useState<WorldbookEntry | null>(null);
  const [testPhrase, setTestPhrase] = useState('');

  const liveMatches = useMemo(() => {
    const matched = matchWorldbookEntries(
      entries,
      activeCharacter.id,
      recentMessages,
      scanDepth,
      maxEntries,
      testPhrase
    );
    return new Map(matched.map((m) => [m.entry.id, m.matchedKeywords]));
  }, [entries, activeCharacter.id, recentMessages, scanDepth, maxEntries, testPhrase]);

  const scopedEntries = entries.filter(
    (e) => e.characterId === 'global' || e.characterId === activeCharacter.id
  );

  const handleStartNew = () => {
    setEditing({
      id: `wb_${Date.now()}`,
      characterId: activeCharacter.id,
      title: '',
      keywords: '',
      content: '',
      mode: 'keyword',
      position: 'after_persona',
      priority: 80,
      enabled: true,
    });
  };

  const handleSaveEntry = () => {
    if (!editing || !editing.title.trim() || !editing.content.trim()) return;
    const exists = entries.some((e) => e.id === editing.id);
    const next = exists
      ? entries.map((e) => (e.id === editing.id ? editing : e))
      : [editing, ...entries];
    onSaveEntries(next);
    setEditing(null);
  };

  const handleToggle = (id: string) => {
    onSaveEntries(entries.map((e) => (e.id === id ? { ...e, enabled: !e.enabled } : e)));
  };

  const handleDelete = (id: string) => {
    onSaveEntries(entries.filter((e) => e.id !== id));
    if (editing?.id === id) setEditing(null);
  };

  return (
    <div className="flex-1 flex flex-col bg-[#F7F8FA] text-zinc-900 overflow-hidden">
      <AppHeader
        timeText={timeText}
        title="世界书"
        onBack={onBack}
        rightSlot={
          <button
            type="button"
            onClick={handleStartNew}
            className="min-h-[40px] px-2.5 flex items-center gap-1 text-xs font-bold text-zinc-700 hover:bg-zinc-100 rounded-xl transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>词条</span>
          </button>
        }
      />

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 phone-scroll bg-[#F7F8FA]">
        {/* Live Keyword Trigger Simulator */}
        <div className="bg-white border border-zinc-200 rounded-2xl p-3.5">
          <label className="block text-xs font-bold text-zinc-500 mb-1.5">
            触发测试（输入一句话，测试哪些词条会被注入）
          </label>
          <div className="flex items-center gap-2 bg-zinc-100 border border-zinc-200 rounded-xl px-3 py-2">
            <Search className="w-4 h-4 text-zinc-500 shrink-0" />
            <input
              type="text"
              value={testPhrase}
              onChange={(e) => setTestPhrase(e.target.value)}
              placeholder={`试试输入“下雨”或“书店”测试 ${activeCharacter.name} 的词条`}
              className="flex-1 bg-transparent text-sm text-zinc-900 placeholder:text-zinc-500 focus:outline-none"
            />
          </div>
          <p className="mt-2 text-xs text-zinc-500">
            当前对话窗口 + 测试词共命中{' '}
            <span className="font-extrabold text-zinc-900 tabular-nums">
              {liveMatches.size}
            </span>{' '}
            条世界书设定
          </p>
        </div>

        {/* Editor Sheet Inline */}
        {editing && (
          <div className="bg-white border border-zinc-300 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold text-zinc-900">编辑世界书词条</span>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="text-xs font-bold text-zinc-500 hover:text-zinc-950"
              >
                取消
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-500 mb-1">词条标题</label>
              <input
                type="text"
                value={editing.title}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                placeholder="例如：半页旧书店 · 常用暗号"
                className="w-full px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-500 bg-zinc-100 border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-zinc-500 mb-1">作用域</label>
                <select
                  value={editing.characterId}
                  onChange={(e) => setEditing({ ...editing, characterId: e.target.value })}
                  className="w-full px-2.5 py-2 text-xs text-zinc-900 bg-zinc-100 border border-zinc-200 rounded-xl"
                >
                  <option value={activeCharacter.id}>仅 {activeCharacter.name}</option>
                  <option value="global">全局通用</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-500 mb-1">触发方式</label>
                <select
                  value={editing.mode}
                  onChange={(e) =>
                    setEditing({ ...editing, mode: e.target.value as WorldbookMode })
                  }
                  className="w-full px-2.5 py-2 text-xs text-zinc-900 bg-zinc-100 border border-zinc-200 rounded-xl"
                >
                  <option value="keyword">关键词触发</option>
                  <option value="always">常驻注入</option>
                </select>
              </div>
            </div>

            {editing.mode === 'keyword' && (
              <div>
                <label className="block text-xs font-bold text-zinc-500 mb-1">
                  触发关键词（用逗号分隔）
                </label>
                <input
                  type="text"
                  value={editing.keywords}
                  onChange={(e) => setEditing({ ...editing, keywords: e.target.value })}
                  placeholder="书店, 猫, 雨伞"
                  className="w-full px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-500 bg-zinc-100 border border-zinc-200 rounded-xl"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-zinc-500 mb-1">注入位置</label>
                <select
                  value={editing.position}
                  onChange={(e) =>
                    setEditing({ ...editing, position: e.target.value as WorldbookPosition })
                  }
                  className="w-full px-2.5 py-2 text-xs text-zinc-900 bg-zinc-100 border border-zinc-200 rounded-xl"
                >
                  <option value="before_persona">人设之前</option>
                  <option value="after_persona">人设之后</option>
                  <option value="before_history">对话之前</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-500 mb-1">优先级</label>
                <input
                  type="number"
                  value={editing.priority}
                  onChange={(e) =>
                    setEditing({ ...editing, priority: Number(e.target.value) || 50 })
                  }
                  className="w-full px-3 py-2 text-sm text-zinc-900 bg-zinc-100 border border-zinc-200 rounded-xl tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-500 mb-1">词条内容</label>
              <textarea
                rows={4}
                value={editing.content}
                onChange={(e) => setEditing({ ...editing, content: e.target.value })}
                placeholder="当聊到相关话题时，补充给角色的背景知识、地点细节、关系秘密…"
                className="w-full px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-500 bg-zinc-100 border border-zinc-200 rounded-xl leading-relaxed"
              />
            </div>

            <button
              type="button"
              onClick={handleSaveEntry}
              className="w-full h-10 rounded-xl bg-zinc-900 text-white text-sm font-extrabold hover:bg-zinc-800 transition-colors"
            >
              保存词条
            </button>
          </div>
        )}

        {/* Worldbook List */}
        {scopedEntries.length === 0 ? (
          <div className="bg-white border border-zinc-200 rounded-2xl p-6 text-center text-sm text-zinc-500">
            还没有世界书词条，点击右上角「词条」添加。
          </div>
        ) : (
          <div className="space-y-2.5 pb-6">
            {scopedEntries.map((entry) => {
              const matchedKeywords = liveMatches.get(entry.id);
              const isHit = Boolean(matchedKeywords && matchedKeywords.length > 0);
              return (
                <div
                  key={entry.id}
                  className={`bg-white border rounded-2xl p-3.5 transition-colors shadow-[0_1px_4px_rgba(0,0,0,0.02)] ${
                    isHit ? 'border-emerald-500/70' : 'border-zinc-200'
                  } ${!entry.enabled ? 'opacity-60' : ''}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setEditing(entry)}
                      className="text-left flex-1 min-w-0"
                    >
                      <div className="text-sm font-extrabold text-zinc-900 truncate">
                        {entry.title}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-zinc-500">
                        <span>{entry.characterId === 'global' ? '全局' : activeCharacter.name}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {entry.mode === 'always'
                            ? '常驻'
                            : `词条：${entry.keywords || '未设关键词'}`}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{POSITION_LABELS[entry.position]}</span>
                        {isHit && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-600 font-bold">
                              已命中 ({matchedKeywords?.join('、')})
                            </span>
                          </>
                        )}
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggle(entry.id)}
                        className={`px-2.5 py-1 text-xs font-bold rounded-lg border transition-colors ${
                          entry.enabled
                            ? 'bg-zinc-900 text-white border-zinc-900'
                            : 'bg-zinc-100 text-zinc-500 border-zinc-200'
                        }`}
                      >
                        {entry.enabled ? '已启用' : '停用'}
                      </button>
                      <button
                        type="button"
                        aria-label={`编辑词条 ${entry.title}`}
                        title="修改世界书"
                        onClick={() => setEditing(entry)}
                        className="min-w-[32px] min-h-[32px] flex items-center justify-center text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 rounded-lg transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`删除词条 ${entry.title}`}
                        onClick={() => handleDelete(entry.id)}
                        className="min-w-[32px] min-h-[32px] flex items-center justify-center text-zinc-500 hover:text-rose-400 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-zinc-500 leading-relaxed line-clamp-3">
                    {entry.content}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
