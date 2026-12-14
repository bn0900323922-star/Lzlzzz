import React, { useMemo } from 'react';
import { BookOpen, Brain, Calendar, Download, HeartHandshake, IdCard, Maximize2, MessageCircle, Minimize2 } from 'lucide-react';
import { AppState, PhoneAppId } from '../types';
import { buildRoleplayPrompt } from '../utils/promptBuilder';
import { AvatarImg } from './AvatarImg';

interface DesktopWorkbenchProps {
  state: AppState;
  currentView: 'home' | PhoneAppId;
  onSelectCharacter: (id: string) => void;
  onNavigatePhone: (view: 'home' | PhoneAppId) => void;
  onToggleDesktopMode: () => void;
  onDownloadSingleHtml: () => void;
}

export const DesktopWorkbench: React.FC<DesktopWorkbenchProps> = ({
  state,
  currentView,
  onSelectCharacter,
  onNavigatePhone,
  onToggleDesktopMode,
  onDownloadSingleHtml,
}) => {
  const activeCharacter =
    state.characters.find((c) => c.id === state.activeCharacterId) || state.characters[0];

  const promptSnapshot = useMemo(
    () =>
      buildRoleplayPrompt(
        activeCharacter,
        state.userPersona,
        state.worldbook,
        state.memories,
        state.messages,
        state.engine,
        '',
        {
          userBirthday: state.settings.userBirthday,
          companionMessages: (state.companionMessages || []).filter(
            (m) => !String(m.id || '').startsWith('roam_')
          ),
          callMessages: state.callHistoryMessages || [],
          internalRollingMemory:
            state.internalMemories?.[activeCharacter.id]?.rollingSummary || '',
        }
      ),
    [activeCharacter, state]
  );

  const charMessageCount = state.messages.filter(
    (m) => m.characterId === activeCharacter.id
  ).length;

  return (
    <aside className="hidden lg:flex flex-col w-[440px] xl:w-[480px] shrink-0 space-y-5 text-zinc-900">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-zinc-900">
            角色记忆与上下文台
          </h2>
          <p className="text-sm text-zinc-500 mt-1">
            所有数据实时存入本机浏览器，无需账号或服务器
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleDesktopMode}
          className="h-9 px-3 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-bold text-zinc-700 flex items-center gap-1.5 shrink-0 whitespace-nowrap shadow-2xs"
        >
          {state.settings.desktopMode === 'pure' ? (
            <>
              <Minimize2 className="w-3.5 h-3.5" />
              <span>显示工作台</span>
            </>
          ) : (
            <>
              <Maximize2 className="w-3.5 h-3.5" />
              <span>仅看小手机</span>
            </>
          )}
        </button>
      </div>

      {/* Character Quick Bar */}
      <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-zinc-500">当前在线角色</span>
          <span className="text-xs text-zinc-400 tabular-nums">
            共 {charMessageCount} 条记录
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {state.characters.map((c) => {
            const active = c.id === activeCharacter.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onSelectCharacter(c.id)}
                className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold transition-colors ${
                  active
                    ? 'bg-zinc-900 text-white border-zinc-900'
                    : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                }`}
              >
                <AvatarImg src={c.avatar} name={c.name} sizeClass="w-6 h-6" roundedClass="rounded-md" />
                <span>{c.name}</span>
              </button>
            );
          })}
        </div>

        <div className="pt-2 border-t border-zinc-100 grid grid-cols-6 gap-1.5">
          {[
            { id: 'chat' as const, label: '微信', Icon: MessageCircle },
            { id: 'schedule' as const, label: '日程', Icon: Calendar },
            { id: 'forum' as const, label: '陪伴', Icon: HeartHandshake },
            { id: 'character' as const, label: '人设卡', Icon: IdCard },
            { id: 'worldbook' as const, label: '世界书', Icon: BookOpen },
            { id: 'memory' as const, label: '记忆本', Icon: Brain },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onNavigatePhone(id)}
              className={`py-2 px-1 rounded-xl text-[11px] font-bold flex flex-col items-center gap-1 border transition-colors ${
                currentView === id
                  ? 'border-zinc-900 bg-zinc-900 text-white'
                  : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Live Memory & Worldbook Hit Monitor */}
      <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-zinc-900">下一次回复将携带的记忆</h3>
          <span className="text-xs text-zinc-400 tabular-nums">
            约 {promptSnapshot.estimatedChars} 字上下文
          </span>
        </div>

        <div className="space-y-2">
          <div className="text-xs text-zinc-500 font-semibold">
            世界书触发 ({promptSnapshot.triggeredEntries.length})
          </div>
          {promptSnapshot.triggeredEntries.length === 0 ? (
            <p className="text-xs text-zinc-400">当前对话未触发关键词词条</p>
          ) : (
            <div className="space-y-1.5">
              {promptSnapshot.triggeredEntries.map((item) => (
                <div
                  key={item.entry.id}
                  className="text-xs bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 flex items-center justify-between gap-2"
                >
                  <span className="font-bold text-zinc-900 truncate">{item.entry.title}</span>
                  <span className="text-[11px] text-emerald-600 shrink-0">
                    {item.matchedKeywords.join('·')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2 pt-2 border-t border-zinc-100">
          <div className="text-xs text-zinc-500 font-semibold">
            长期记忆本 ({promptSnapshot.activeMemories.length})
          </div>
          {promptSnapshot.activeMemories.length === 0 ? (
            <p className="text-xs text-zinc-400">暂无已生效的长期记忆</p>
          ) : (
            <div className="space-y-1.5 max-h-36 overflow-y-auto phone-scroll">
              {promptSnapshot.activeMemories.map((m) => (
                <div
                  key={m.id}
                  className="text-xs bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2"
                >
                  <div className="font-bold text-zinc-900">{m.title}</div>
                  <div className="text-zinc-500 mt-0.5 line-clamp-2">{m.content}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Standalone Single-File Download */}
      <button
        type="button"
        onClick={onDownloadSingleHtml}
        className="w-full h-11 rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-extrabold flex items-center justify-center gap-2 transition-colors shadow-xs"
      >
        <Download className="w-4 h-4" />
        <span>打包导出为单文件小手机 (.html)</span>
      </button>
    </aside>
  );
};
