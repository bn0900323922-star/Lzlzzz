import React, { useState } from 'react';
import { Plus, Sparkles, Trash2, Loader2 } from 'lucide-react';
import {
  CharacterCard,
  ChatMessage,
  DiaryEntry,
  EngineConfig,
  MemoryItem,
  UserPersona,
  WorldbookEntry,
} from '../../types';
import { buildRoleplayPrompt } from '../../utils/promptBuilder';
import { readJsonSafe, toCustomApiPayload } from '../../utils/apiClient';
import { AppHeader } from '../AppHeader';

interface DiaryAppProps {
  timeText: string;
  activeCharacter: CharacterCard;
  userPersona: UserPersona;
  worldbook: WorldbookEntry[];
  memories: MemoryItem[];
  messages: ChatMessage[];
  engine: EngineConfig;
  diaries: DiaryEntry[];
  onBack: () => void;
  onSaveDiaries: (diaries: DiaryEntry[]) => void;
}

export const DiaryApp: React.FC<DiaryAppProps> = ({
  timeText,
  activeCharacter,
  userPersona,
  worldbook,
  memories,
  messages,
  engine,
  diaries,
  onBack,
  onSaveDiaries,
}) => {
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const scopedDiaries = diaries
    .filter((d) => d.characterId === activeCharacter.id)
    .sort((a, b) => b.createdAt - a.createdAt);

  const handleGenerateCharDiary = async () => {
    setGenerating(true);
    setErrorMsg('');
    try {
      const assembled = buildRoleplayPrompt(
        activeCharacter,
        userPersona,
        worldbook,
        memories,
        messages,
        engine
      );
      const recentTranscript = messages
        .filter((m) => m.characterId === activeCharacter.id)
        .slice(-16)
        .map((m) => `${m.sender === 'character' ? activeCharacter.name : userPersona.name}：${m.text}`)
        .join('\n');

      const res = await fetch('/api/diary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: assembled.systemInstruction,
          recentTranscript,
          characterName: activeCharacter.name,
          userName: userPersona.name,
          customConfig: toCustomApiPayload(engine),
        }),
      });
      const parsed = await readJsonSafe<{ entry?: string; error?: string }>(res);
      if (!parsed.ok) {
        throw new Error(parsed.data?.error || parsed.parseError || '生成日记失败');
      }
      const data = parsed.data;
      const now = new Date();
      const entry: DiaryEntry = {
        id: `diary_${Date.now()}`,
        characterId: activeCharacter.id,
        author: 'character',
        title: `${now.getMonth() + 1}月${now.getDate()}日 · ${activeCharacter.name}的备忘`,
        content: String(data.entry || '').trim(),
        createdAt: Date.now(),
      };
      if (!entry.content) throw new Error('未能写出有效内容');
      onSaveDiaries([entry, ...diaries]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '生成失败');
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveManual = () => {
    if (!content.trim()) return;
    const entry: DiaryEntry = {
      id: `diary_${Date.now()}`,
      characterId: activeCharacter.id,
      author: 'user',
      title: title.trim() || '我的随手记',
      content: content.trim(),
      createdAt: Date.now(),
    };
    onSaveDiaries([entry, ...diaries]);
    setTitle('');
    setContent('');
    setShowAdd(false);
  };

  return (
    <div className="flex-1 flex flex-col bg-[#F7F8FA] text-zinc-900 overflow-hidden">
      <AppHeader
        timeText={timeText}
        title="日记本"
        onBack={onBack}
        rightSlot={
          <button
            type="button"
            onClick={() => setShowAdd(!showAdd)}
            className="min-h-[40px] px-2.5 flex items-center gap-1 text-xs font-bold text-zinc-800 hover:bg-zinc-100 rounded-xl"
          >
            <Plus className="w-4 h-4" />
            <span>写一篇</span>
          </button>
        }
      />

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 phone-scroll pb-6">
        <div className="bg-white border border-zinc-200 rounded-2xl p-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-zinc-900">
                查看 {activeCharacter.name} 的今日内心日记
              </p>
              <p className="text-xs text-zinc-500 mt-0.5">
                根据最近聊过的话，让 TA 悄悄写一篇今天没发出来的想法
              </p>
            </div>
            <button
              type="button"
              disabled={generating}
              onClick={handleGenerateCharDiary}
              className="shrink-0 h-10 px-3.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-60 text-white text-xs font-extrabold flex items-center gap-1.5"
            >
              {generating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>{generating ? '书写中' : '让TA写'}</span>
            </button>
          </div>
          {errorMsg && <p className="mt-2 text-xs text-rose-600">{errorMsg}</p>}
        </div>

        {showAdd && (
          <div className="bg-white border border-zinc-300 rounded-2xl p-4 space-y-2.5">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="日记标题（可选）"
              className="w-full px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-500 bg-zinc-100 border border-zinc-200 rounded-xl focus:outline-none"
            />
            <textarea
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="记录一段日记、心情或给角色的小纸条…"
              className="w-full px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-500 bg-zinc-100 border border-zinc-200 rounded-xl leading-relaxed focus:outline-none"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="flex-1 h-10 rounded-xl border border-zinc-200 bg-zinc-100 text-xs font-bold text-zinc-700"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleSaveManual}
                className="flex-1 h-10 rounded-xl bg-zinc-900 text-white text-xs font-extrabold"
              >
                保存日记
              </button>
            </div>
          </div>
        )}

        {scopedDiaries.length === 0 ? (
          <div className="bg-white border border-zinc-200 rounded-2xl p-6 text-center text-sm text-zinc-500">
            还没有日记记录。
          </div>
        ) : (
          <div className="space-y-3">
            {scopedDiaries.map((d) => {
              const dt = new Date(d.createdAt);
              const dateLabel = `${dt.getMonth() + 1}月${dt.getDate()}日 ${String(
                dt.getHours()
              ).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
              return (
                <article
                  key={d.id}
                  className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-extrabold text-zinc-900">{d.title}</h2>
                      <div className="mt-0.5 text-[11px] text-zinc-500 tabular-nums">
                        {d.author === 'character' ? activeCharacter.name : userPersona.name} ·{' '}
                        {dateLabel}
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label="删除日记"
                      onClick={() => onSaveDiaries(diaries.filter((x) => x.id !== d.id))}
                      className="min-w-[34px] min-h-[34px] flex items-center justify-center text-zinc-500 hover:text-rose-400 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-[13px] text-zinc-700 leading-relaxed whitespace-pre-wrap">
                    {d.content}
                  </p>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
