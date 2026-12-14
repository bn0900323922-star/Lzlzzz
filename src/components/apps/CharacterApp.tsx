import React, { useEffect, useRef, useState } from 'react';
import { Plus, Trash2, Check, UserCheck } from 'lucide-react';
import { CharacterCard, UserPersona } from '../../types';
import { compressImageFile } from '../../utils/imageCompress';
import { AppHeader } from '../AppHeader';
import { AvatarImg } from '../AvatarImg';

interface CharacterAppProps {
  timeText: string;
  characters: CharacterCard[];
  activeCharacterId: string;
  userPersona: UserPersona;
  onBack: () => void;
  onSelectCharacter: (id: string) => void;
  onSaveCharacter: (char: CharacterCard) => void;
  onCreateCharacter: (char: CharacterCard) => void;
  onDeleteCharacter: (id: string) => void;
  onSaveUserPersona: (user: UserPersona) => void;
}

export const CharacterApp: React.FC<CharacterAppProps> = ({
  timeText,
  characters,
  activeCharacterId,
  userPersona,
  onBack,
  onSelectCharacter,
  onSaveCharacter,
  onCreateCharacter,
  onDeleteCharacter,
  onSaveUserPersona,
}) => {
  const activeChar = characters.find((c) => c.id === activeCharacterId) || characters[0];
  const [tab, setTab] = useState<'char' | 'user' | 'list'>('char');
  const [draft, setDraft] = useState<CharacterCard>(activeChar);
  const [userDraft, setUserDraft] = useState<UserPersona>(userPersona);
  const [savedNotice, setSavedNotice] = useState('');
  const lastSavedCharIdRef = useRef<string>(activeChar.id);
  const latestDraftRef = useRef<CharacterCard>(draft);
  latestDraftRef.current = draft;

  // Only reset character draft when switching active character ID
  useEffect(() => {
    if (activeChar.id !== lastSavedCharIdRef.current) {
      lastSavedCharIdRef.current = activeChar.id;
      setDraft(activeChar);
    }
  }, [activeChar]);

  useEffect(() => {
    setUserDraft(userPersona);
  }, [userPersona]);

  // Flush character draft edits immediately & on unmount so nothing resets
  const updateCharDraft = (next: CharacterCard) => {
    setDraft(next);
    const cleaned: CharacterCard = {
      ...next,
      name: next.name.trim() || '未命名角色',
      nickname: next.nickname.trim() || next.name.trim() || '未命名角色',
    };
    onSaveCharacter(cleaned);
  };

  // Persist user persona edits immediately with zero debounce delay so name/avatar never reset
  const updateUserDraft = (next: UserPersona) => {
    setUserDraft(next);
    onSaveUserPersona(next);
  };

  useEffect(() => {
    return () => {
      const d = latestDraftRef.current;
      if (d.id === lastSavedCharIdRef.current) {
        onSaveCharacter({
          ...d,
          name: d.name.trim() || '未命名角色',
          nickname: d.nickname.trim() || d.name.trim() || '未命名角色',
        });
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const syncCharacterSelection = (char: CharacterCard) => {
    onSelectCharacter(char.id);
    setDraft(char);
    setTab('char');
  };

  const handleSave = () => {
    const cleaned: CharacterCard = {
      ...draft,
      name: draft.name.trim() || '未命名角色',
      nickname: draft.nickname.trim() || draft.name.trim() || '未命名角色',
    };
    onSaveCharacter(cleaned);
    setSavedNotice('人设卡已自动保存');
    setTimeout(() => setSavedNotice(''), 2000);
  };

  const handleCreateNew = () => {
    const id = `char_${Date.now()}`;
    const fresh: CharacterCard = {
      id,
      name: '新角色',
      nickname: '新角色',
      avatar: '',
      relationship: '朋友',
      statusText: '刚加上微信',
      lockQuote: '有空记得回我消息。',
      persona: '',
      speechStyle: '自然口语，像平时发微信一样聊天。',
      exampleDialogue: '',
      tabooRules: '禁止出戏，不要自称AI；禁止输出任何括号（）或星号*动作描写，只用纯对话回复。',
      firstMessage: '',
    };
    onCreateCharacter(fresh);
    setDraft(fresh);
    setTab('char');
  };

  const handleAvatarUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'char' | 'user'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const compressed = await compressImageFile(file, 256, 0.85);
    if (!compressed) return;
    if (target === 'char') {
      const nextChar: CharacterCard = {
        ...draft,
        avatar: compressed,
        name: draft.name.trim() || '未命名角色',
        nickname: draft.nickname.trim() || draft.name.trim() || '未命名角色',
      };
      setDraft(nextChar);
      onSaveCharacter(nextChar);
      setSavedNotice('角色头像已自动保存');
      setTimeout(() => setSavedNotice(''), 2000);
    } else {
      const nextUser: UserPersona = { ...userDraft, avatar: compressed };
      setUserDraft(nextUser);
      onSaveUserPersona(nextUser);
      setSavedNotice('我的头像已自动保存');
      setTimeout(() => setSavedNotice(''), 2000);
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-[#F7F8FA] text-zinc-900 overflow-hidden">
      <AppHeader
        timeText={timeText}
        title="人设卡"
        backLabel="返回"
        onBack={onBack}
        rightSlot={
          <button
            type="button"
            onClick={handleCreateNew}
            className="min-h-[40px] px-2.5 flex items-center gap-1 text-xs font-bold text-zinc-700 hover:bg-zinc-100 rounded-xl transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>新建</span>
          </button>
        }
      />

      {/* Segmented Tabs */}
      <div className="px-4 pt-3 pb-2 bg-white border-b border-zinc-200 shrink-0">
        <div className="grid grid-cols-3 gap-1 p-1 bg-zinc-100 border border-zinc-200 rounded-xl">
          <button
            type="button"
            onClick={() => {
              setDraft(activeChar);
              setTab('char');
            }}
            className={`py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
              tab === 'char'
                ? 'bg-zinc-900 text-white shadow-2xs'
                : 'text-zinc-500 hover:text-zinc-900'
            }`}
          >
            当前角色
          </button>
          <button
            type="button"
            onClick={() => setTab('list')}
            className={`py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
              tab === 'list'
                ? 'bg-zinc-900 text-white shadow-2xs'
                : 'text-zinc-500 hover:text-zinc-900'
            }`}
          >
            角色列表 ({characters.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('user')}
            className={`py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
              tab === 'user'
                ? 'bg-zinc-900 text-white shadow-2xs'
                : 'text-zinc-500 hover:text-zinc-900'
            }`}
          >
            我的设定
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 phone-scroll bg-[#F7F8FA]">
        {savedNotice && (
          <div className="text-xs font-bold text-zinc-700 bg-zinc-100 border border-zinc-200 rounded-xl px-3 py-2 flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5 text-zinc-600" />
            <span>{savedNotice}</span>
          </div>
        )}

        {tab === 'list' && (
          <div className="space-y-2.5">
            {characters.map((c) => {
              const isCurrent = c.id === activeCharacterId;
              return (
                <div
                  key={c.id}
                  className={`bg-white border rounded-2xl p-3.5 flex items-center gap-3 shadow-2xs ${
                    isCurrent ? 'border-zinc-900 ring-1 ring-zinc-900/15' : 'border-zinc-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => syncCharacterSelection(c)}
                    className="flex items-center gap-3 flex-1 min-w-0 text-left"
                  >
                    <AvatarImg src={c.avatar} name={c.name} sizeClass="w-11 h-11" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-extrabold text-zinc-900 truncate">
                          {c.name}
                        </span>
                        {isCurrent && (
                          <span className="text-[11px] font-bold text-emerald-600 inline-flex items-center gap-0.5">
                            <UserCheck className="w-3 h-3" />
                            当前使用
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-500 truncate mt-0.5">
                        {c.relationship || '未填写关系'}
                      </p>
                    </div>
                  </button>
                  {characters.length > 1 && (
                    <button
                      type="button"
                      aria-label={`删除角色 ${c.name}`}
                      onClick={() => onDeleteCharacter(c.id)}
                      className="min-w-[40px] min-h-[40px] flex items-center justify-center text-zinc-400 hover:text-rose-500 rounded-xl transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {tab === 'char' && (
          <div className="space-y-4 pb-6">
            <div className="bg-white border border-zinc-200 rounded-2xl p-4 flex items-center gap-3.5">
              <AvatarImg src={draft.avatar} name={draft.name} sizeClass="w-14 h-14" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-extrabold text-zinc-900 truncate">{draft.name}</p>
                <label className="mt-1.5 inline-flex items-center text-xs font-bold text-zinc-500 hover:text-zinc-950 cursor-pointer underline underline-offset-2">
                  更换角色头像
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleAvatarUpload(e, 'char')}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div className="space-y-3 bg-white border border-zinc-200 rounded-2xl p-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-zinc-500 mb-1">
                    角色姓名
                  </label>
                  <input
                    type="text"
                    value={draft.name}
                    onChange={(e) => updateCharDraft({ ...draft, name: e.target.value })}
                    className="w-full px-3 py-2 text-sm text-zinc-900 bg-zinc-100 border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-500 mb-1">
                    微信备注 / 昵称
                  </label>
                  <input
                    type="text"
                    value={draft.nickname}
                    onChange={(e) => updateCharDraft({ ...draft, nickname: e.target.value })}
                    className="w-full px-3 py-2 text-sm text-zinc-900 bg-zinc-100 border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-500 mb-1">
                  与我的关系
                </label>
                <input
                  type="text"
                  value={draft.relationship}
                  onChange={(e) => updateCharDraft({ ...draft, relationship: e.target.value })}
                  placeholder="例如：认识三年的合租邻居、暗恋的学长"
                  className="w-full px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-500 bg-zinc-100 border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-400"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-500 mb-1">
                  当前桌面状态
                </label>
                <input
                  type="text"
                  value={draft.statusText}
                  onChange={(e) => updateCharDraft({ ...draft, statusText: e.target.value })}
                  placeholder="显示在桌面卡片上的一句近况"
                  className="w-full px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-500 bg-zinc-100 border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-400"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-500 mb-1">
                  核心人设与经历
                </label>
                <textarea
                  rows={4}
                  value={draft.persona}
                  onChange={(e) => updateCharDraft({ ...draft, persona: e.target.value })}
                  placeholder="写清楚 TA 的年龄、职业、性格底色、对你的态度、过往共同经历…"
                  className="w-full px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-500 bg-zinc-100 border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-400 leading-relaxed"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-500 mb-1">
                  说话语气与发微信习惯（决定“像不像”）
                </label>
                <textarea
                  rows={3}
                  value={draft.speechStyle}
                  onChange={(e) => updateCharDraft({ ...draft, speechStyle: e.target.value })}
                  placeholder="例如：习惯短句连发、爱反问、很少用感叹号、口癖是什么…"
                  className="w-full px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-500 bg-zinc-100 border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-400 leading-relaxed"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-500 mb-1">
                  示例对话（Few-shot 锚定语感）
                </label>
                <textarea
                  rows={3}
                  value={draft.exampleDialogue}
                  onChange={(e) => updateCharDraft({ ...draft, exampleDialogue: e.target.value })}
                  placeholder="写 1~2 轮最典型的对话样本"
                  className="w-full px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-500 bg-zinc-100 border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-400 leading-relaxed"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-500 mb-1">
                  绝对禁止项 / OOC 红线
                </label>
                <textarea
                  rows={2}
                  value={draft.tabooRules}
                  onChange={(e) => updateCharDraft({ ...draft, tabooRules: e.target.value })}
                  className="w-full px-3 py-2 text-sm text-zinc-900 bg-zinc-100 border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-400 leading-relaxed"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-500 mb-1">
                  默认开场白
                </label>
                <input
                  type="text"
                  value={draft.firstMessage}
                  onChange={(e) => updateCharDraft({ ...draft, firstMessage: e.target.value })}
                  className="w-full px-3 py-2 text-sm text-zinc-900 bg-zinc-100 border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-400"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleSave}
              className="w-full h-11 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-extrabold transition-colors"
            >
              保存角色人设卡
            </button>
          </div>
        )}

        {tab === 'user' && (
          <div className="space-y-4 pb-6">
            <div className="bg-white border border-zinc-200 rounded-2xl p-4 flex items-center gap-3.5">
              <AvatarImg
                src={userDraft.avatar}
                name={userDraft.name}
                sizeClass="w-14 h-14"
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-extrabold text-zinc-900">{userDraft.name || '用户'}</p>
                <label className="mt-1.5 inline-flex items-center text-xs font-bold text-zinc-500 hover:text-zinc-950 cursor-pointer underline underline-offset-2">
                  更换我的头像
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleAvatarUpload(e, 'user')}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3">
              <div>
                <label className="block text-xs font-bold text-zinc-500 mb-1">
                  角色对我的称呼 / 我的名字
                </label>
                <input
                  type="text"
                  value={userDraft.name}
                  onChange={(e) => updateUserDraft({ ...userDraft, name: e.target.value })}
                  className="w-full px-3 py-2 text-sm text-zinc-900 bg-zinc-100 border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-500 mb-1">
                  微信号
                </label>
                <input
                  type="text"
                  value={userDraft.wechatId || 'load_user'}
                  onChange={(e) =>
                    updateUserDraft({
                      ...userDraft,
                      wechatId: e.target.value.replace(/\s+/g, '') || 'load_user',
                    })
                  }
                  placeholder="输入微信号…"
                  className="w-full px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-500 bg-zinc-100 border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-500 mb-1">
                  我的身份与自设（让 TA 知道你是谁）
                </label>
                <textarea
                  rows={5}
                  value={userDraft.description}
                  onChange={(e) => updateUserDraft({ ...userDraft, description: e.target.value })}
                  placeholder="写清楚你的职业、习惯、性格或你们之间的背景前提…"
                  className="w-full px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-500 bg-zinc-100 border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-400 leading-relaxed"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onSaveUserPersona(userDraft);
                setSavedNotice('个人自设已更新');
                setTimeout(() => setSavedNotice(''), 2000);
              }}
              className="w-full h-11 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-extrabold transition-colors"
            >
              保存我的设定
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
