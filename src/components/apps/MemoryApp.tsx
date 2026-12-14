import React, { useState } from 'react';
import { Plus, Pin, Trash2, Sparkles, Loader2, Pencil } from 'lucide-react';
import { CharacterCard, ChatMessage, EngineConfig, MemoryItem, UserPersona } from '../../types';
import { readJsonSafe, toCustomApiPayload } from '../../utils/apiClient';
import { AppHeader } from '../AppHeader';

interface MemoryAppProps {
  timeText: string;
  activeCharacter: CharacterCard;
  userPersona: UserPersona;
  engine: EngineConfig;
  memories: MemoryItem[];
  recentMessages: ChatMessage[];
  onBack: () => void;
  onSaveMemories: (memories: MemoryItem[]) => void;
}

export const MemoryApp: React.FC<MemoryAppProps> = ({
  timeText,
  activeCharacter,
  userPersona,
  engine,
  memories,
  recentMessages,
  onBack,
  onSaveMemories,
}) => {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [summarizing, setSummarizing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');

  const charMemories = memories
    .filter((m) => m.characterId === activeCharacter.id)
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt - a.createdAt);

  const handleAdd = () => {
    if (!title.trim() || !content.trim()) return;
    const item: MemoryItem = {
      id: `mem_${Date.now()}`,
      characterId: activeCharacter.id,
      title: title.trim(),
      content: content.trim(),
      pinned: false,
      enabled: true,
      createdAt: Date.now(),
      source: 'manual',
    };
    onSaveMemories([item, ...memories]);
    setTitle('');
    setContent('');
    setShowAdd(false);
  };

  const handleAutoSummarize = async () => {
    if (recentMessages.length === 0) {
      setErrorMsg('当前角色还没有足够的聊天记录可供提炼。');
      return;
    }
    setSummarizing(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/summarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          characterName: activeCharacter.name,
          userName: userPersona.name,
          messages: recentMessages.map((m) => ({
            sender: m.sender === 'character' ? activeCharacter.name : userPersona.name,
            text: m.text,
          })),
          customConfig: toCustomApiPayload(engine),
        }),
      });
      const parsed = await readJsonSafe<{
        memories?: Array<{ title: string; content: string }>;
        error?: string;
      }>(res);
      if (!parsed.ok) {
        throw new Error(parsed.data?.error || parsed.parseError || '提炼记忆失败');
      }
      const data = parsed.data;
      const extracted = Array.isArray(data.memories) ? data.memories : [];
      if (extracted.length === 0) {
        setErrorMsg('近期对话暂未提炼出新的长期事实。');
        return;
      }
      const newItems: MemoryItem[] = extracted.map(
        (m: { title: string; content: string }, idx: number) => ({
          id: `mem_ai_${Date.now()}_${idx}`,
          characterId: activeCharacter.id,
          title: m.title || '对话记忆',
          content: m.content || '',
          pinned: false,
          enabled: true,
          createdAt: Date.now() + idx,
          source: 'ai',
        })
      );
      onSaveMemories([...newItems, ...memories]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '提炼失败，请稍后重试');
    } finally {
      setSummarizing(false);
    }
  };

  const togglePin = (id: string) => {
    onSaveMemories(memories.map((m) => (m.id === id ? { ...m, pinned: !m.pinned } : m)));
  };

  const toggleEnabled = (id: string) => {
    onSaveMemories(memories.map((m) => (m.id === id ? { ...m, enabled: !m.enabled } : m)));
  };

  const deleteMem = (id: string) => {
    onSaveMemories(memories.filter((m) => m.id !== id));
  };

  const startEdit = (m: MemoryItem) => {
    setEditingId(m.id);
    setEditTitle(m.title);
    setEditContent(m.content);
  };

  const saveEdit = () => {
    if (!editingId || !editTitle.trim() || !editContent.trim()) return;
    onSaveMemories(
      memories.map((m) =>
        m.id === editingId
          ? { ...m, title: editTitle.trim(), content: editContent.trim() }
          : m
      )
    );
    setEditingId(null);
  };

  return (
    <div className="flex-1 flex flex-col bg-[#F7F8FA] text-zinc-900 overflow-hidden">
      <AppHeader
        timeText={timeText}
        title="记忆本"
        onBack={onBack}
        rightSlot={
          <button
            type="button"
            onClick={() => setShowAdd(!showAdd)}
            className="min-h-[40px] px-2.5 flex items-center gap-1 text-xs font-bold text-zinc-700 hover:bg-zinc-100 rounded-xl transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>记一条</span>
          </button>
        }
      />

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 phone-scroll bg-[#F7F8FA]">
        {/* AI Auto-Extract Memory CTA */}
        <div className="bg-white border border-zinc-200 rounded-2xl p-3.5 shadow-[0_1px_4px_rgba(0,0,0,0.03)]">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-zinc-900">
                从最近对话提炼长期记忆
              </p>
              <p className="text-xs text-zinc-500 mt-0.5">
                每 5 段对话自动总结一次，把约定和细节存进「{activeCharacter.name}」的脑子里
              </p>
            </div>
            <button
              type="button"
              disabled={summarizing}
              onClick={handleAutoSummarize}
              className="shrink-0 h-10 px-3.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-60 text-white text-xs font-extrabold flex items-center gap-1.5 transition-colors"
            >
              {summarizing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>{summarizing ? '提炼中' : '总结记忆'}</span>
            </button>
          </div>
          {errorMsg && <p className="mt-2 text-xs text-rose-600">{errorMsg}</p>}
        </div>

        {showAdd && (
          <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-2.5 shadow-xs">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="记忆标题（例如：我对芒果过敏）"
              className="w-full px-3 py-2 text-sm bg-zinc-50 border border-zinc-200 rounded-xl text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400 focus:bg-white"
            />
            <textarea
              rows={3}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="具体细节，每次对话都会携带给角色…"
              className="w-full px-3 py-2 text-sm bg-zinc-50 border border-zinc-200 rounded-xl text-zinc-900 placeholder:text-zinc-400 leading-relaxed focus:outline-none focus:border-zinc-400 focus:bg-white"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="flex-1 h-10 rounded-xl border border-zinc-200 text-xs font-bold text-zinc-600 hover:bg-zinc-50"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleAdd}
                className="flex-1 h-10 rounded-xl bg-zinc-900 text-white text-xs font-extrabold hover:bg-zinc-800"
              >
                写入记忆本
              </button>
            </div>
          </div>
        )}

        {charMemories.length === 0 ? (
          <div className="bg-white border border-zinc-200 rounded-2xl p-6 text-center text-sm text-zinc-400">
            还没有为 {activeCharacter.name} 记录长期记忆。
          </div>
        ) : (
          <div className="space-y-2.5 pb-6">
            {charMemories.map((m) => (
              <div
                key={m.id}
                className={`bg-white border border-zinc-200 rounded-2xl p-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.02)] ${
                  !m.enabled ? 'opacity-55' : ''
                }`}
              >
                {editingId === m.id ? (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      placeholder="记忆标题"
                      className="w-full px-3 py-1.5 text-sm bg-zinc-50 border border-zinc-200 rounded-xl text-zinc-900 focus:outline-none focus:border-zinc-400"
                    />
                    <textarea
                      rows={4}
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      placeholder="记忆内容"
                      className="w-full px-3 py-1.5 text-xs bg-zinc-50 border border-zinc-200 rounded-xl text-zinc-900 leading-relaxed focus:outline-none focus:border-zinc-400"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="flex-1 h-8 rounded-lg border border-zinc-200 text-xs font-bold text-zinc-600 hover:bg-zinc-50"
                      >
                        取消
                      </button>
                      <button
                        type="button"
                        onClick={saveEdit}
                        className="flex-1 h-8 rounded-lg bg-zinc-900 text-white text-xs font-extrabold hover:bg-zinc-800"
                      >
                        保存修改
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-extrabold text-zinc-900">{m.title}</div>
                        <div className="mt-0.5 text-[11px] text-zinc-500 flex items-center gap-1.5">
                          <span>{m.source === 'ai' ? 'Load 主动记忆' : '手动记录'}</span>
                          {m.pinned && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-zinc-900 font-bold">已置顶</span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          aria-label="编辑记忆"
                          onClick={() => startEdit(m)}
                          className="min-w-[32px] min-h-[32px] flex items-center justify-center text-zinc-400 hover:text-zinc-900 rounded-lg"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="置顶记忆"
                          onClick={() => togglePin(m.id)}
                          className={`min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg transition-colors ${
                            m.pinned
                              ? 'bg-zinc-900 text-white'
                              : 'text-zinc-400 hover:text-zinc-700'
                          }`}
                        >
                          <Pin className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleEnabled(m.id)}
                          className={`px-2 py-1 text-xs font-bold rounded-lg border ${
                            m.enabled
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-zinc-100 text-zinc-500 border-zinc-200'
                          }`}
                        >
                          {m.enabled ? '已生效' : '停用'}
                        </button>
                        <button
                          type="button"
                          aria-label="删除记忆"
                          onClick={() => deleteMem(m.id)}
                          className="min-w-[32px] min-h-[32px] flex items-center justify-center text-zinc-400 hover:text-rose-600 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <p className="mt-2 text-xs text-zinc-600 leading-relaxed whitespace-pre-wrap">
                      {m.content}
                    </p>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
