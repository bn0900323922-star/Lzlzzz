import React, { useRef, useState } from 'react';
import { CheckCircle2, Upload } from 'lucide-react';
import { CharacterCard } from '../../types';
import { AppHeader } from '../AppHeader';
import { AvatarImg } from '../AvatarImg';
import { compressImageFile } from '../../utils/imageCompress';

interface AddContactAppProps {
  timeText: string;
  characters: CharacterCard[];
  onSelectCharacter: (id: string) => void;
  onCreateCharacter?: (char: CharacterCard) => void;
  onOpenCharacterApp: () => void;
  onGoToChat: () => void;
  onBack: () => void;
}

const PRESET_IMPORT_CHARACTERS: Array<Omit<CharacterCard, 'id'>> = [
  {
    name: '林砚',
    nickname: '林砚',
    avatar: '',
    relationship: '合租室友 · 建筑设计师',
    statusText: '在画图，咖啡快凉了',
    lockQuote: '门没锁，回来记得带伞。',
    persona:
      '26岁青年建筑师，脾气温和细致，习惯把日常小事都记在心里，嘴上克制但行动力很强，喜欢留一盏玄关灯等你回家。',
    speechStyle: '温柔从容、口语自然，偶尔带点打趣，不浮夸不啰嗦。',
    exampleDialogue: '',
    tabooRules: '禁止出戏，不要自称AI；禁止输出括号（）或星号*动作描写，只用纯对话回复。',
    firstMessage: '',
  },
  {
    name: '顾知行',
    nickname: '顾知行',
    avatar: '',
    relationship: '清冷毒舌学长',
    statusText: '图书馆三楼靠窗',
    lockQuote: '少熬夜，别等头疼了才找我。',
    persona:
      '医学院研究生学长，外表冷静挑剔、说话简练毒舌，实际护短到骨子里，总默默替你兜底收拾烂摊子。',
    speechStyle: '干脆利落，略带调侃与隐晦关心，句子偏短。',
    exampleDialogue: '',
    tabooRules: '禁止出戏，不要自称AI；禁止输出括号（）或星号*动作描写，只用纯对话回复。',
    firstMessage: '',
  },
  {
    name: '陆寻',
    nickname: '陆寻',
    avatar: '',
    relationship: '直球邻家发小',
    statusText: '刚打完球路过便利店',
    lockQuote: '想吃什么直接说，我顺路买。',
    persona:
      '从小一起长大的邻家发小，性格坦率热忱、护着你几乎成了本能，藏不住情绪，高兴还是吃醋全写在脸上。',
    speechStyle: '直球自然、鲜活口语化，像平时随时发语音微信的好友。',
    exampleDialogue: '',
    tabooRules: '禁止出戏，不要自称AI；禁止输出括号（）或星号*动作描写，只用纯对话回复。',
    firstMessage: '',
  },
];

export const AddContactApp: React.FC<AddContactAppProps> = ({
  timeText,
  characters,
  onSelectCharacter,
  onCreateCharacter,
  onOpenCharacterApp,
  onGoToChat,
  onBack,
}) => {
  const [addMode, setAddMode] = useState<'import' | 'custom'>('import');
  const [customName, setCustomName] = useState('');
  const [customNickname, setCustomNickname] = useState('');
  const [customRelation, setCustomRelation] = useState('朋友');
  const [customAvatar, setCustomAvatar] = useState('');
  const [customPersona, setCustomPersona] = useState('');
  const [customSpeechStyle, setCustomSpeechStyle] = useState('自然口语，像平时发微信一样聊天');
  const [customFirstMsg, setCustomFirstMsg] = useState('');
  const [notice, setNotice] = useState('');
  const addAvatarInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 2400);
  };

  return (
    <div className="flex-1 flex flex-col bg-[#F7F8FA] text-zinc-900 overflow-hidden">
      <AppHeader
        timeText={timeText}
        title="添加"
        tone="dark"
        bgClass="bg-white border-zinc-200"
        onBack={onBack}
      />

      {notice && (
        <div className="mx-4 mt-2.5 px-3 py-2 rounded-xl bg-zinc-100 border border-zinc-300 text-zinc-800 text-xs font-bold flex items-center gap-1.5 shrink-0">
          <CheckCircle2 className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 space-y-4 phone-scroll">
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-zinc-200/80 border border-zinc-200">
          <button
            type="button"
            onClick={() => setAddMode('import')}
            className={`h-9 rounded-xl text-xs font-bold transition-colors ${
              addMode === 'import'
                ? 'bg-white text-zinc-900 shadow-xs'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            从人设卡导入
          </button>
          <button
            type="button"
            onClick={() => setAddMode('custom')}
            className={`h-9 rounded-xl text-xs font-bold transition-colors ${
              addMode === 'custom'
                ? 'bg-white text-zinc-900 shadow-xs'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            自己写一个
          </button>
        </div>

        {addMode === 'import' ? (
          <div className="space-y-4">
            <div className="rounded-2xl bg-white border border-zinc-200 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="text-xs font-extrabold text-zinc-900">已有角色人设卡</div>
                <button
                  type="button"
                  onClick={onOpenCharacterApp}
                  className="text-[11px] font-semibold text-zinc-500 hover:text-zinc-900"
                >
                  管理人设卡 →
                </button>
              </div>
              <div className="space-y-2">
                {characters.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center gap-3 p-2.5 rounded-xl bg-zinc-50 border border-zinc-200/80"
                  >
                    <AvatarImg
                      src={c.avatar}
                      name={c.name}
                      sizeClass="w-10 h-10"
                      roundedClass="rounded-xl"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-zinc-900 truncate">
                        {c.remark || c.nickname || c.name}
                      </div>
                      <div className="text-[11px] text-zinc-500 truncate">
                        {c.relationship || c.statusText || '人设卡角色'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCharacter(c.id);
                        onGoToChat();
                      }}
                      className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-[11px] font-bold shrink-0"
                    >
                      发消息
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-zinc-200 p-3.5 space-y-2.5">
              <div className="text-xs font-extrabold text-zinc-900">推荐人设</div>
              <div className="space-y-2">
                {PRESET_IMPORT_CHARACTERS.map((preset) => {
                  const existing = characters.find((c) => c.name === preset.name);
                  return (
                    <div
                      key={preset.name}
                      className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/80 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <AvatarImg
                            src={preset.avatar}
                            name={preset.name}
                            sizeClass="w-9 h-9"
                            roundedClass="rounded-xl"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-zinc-900 truncate">
                              {preset.name}
                            </div>
                            <div className="text-[11px] text-zinc-500 truncate">
                              {preset.relationship}
                            </div>
                          </div>
                        </div>
                        {existing ? (
                          <button
                            type="button"
                            onClick={() => {
                              onSelectCharacter(existing.id);
                              onGoToChat();
                            }}
                            className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-[11px] font-bold shrink-0"
                          >
                            去聊天
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              const fresh: CharacterCard = {
                                ...preset,
                                id: `char_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                              };
                              onCreateCharacter?.(fresh);
                              showToast(`已导入联系人 ${fresh.name}`);
                              onGoToChat();
                            }}
                            className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-[11px] font-bold shrink-0"
                          >
                            导入添加
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-600 leading-relaxed line-clamp-2">
                        {preset.persona}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-white border border-zinc-200 p-4 space-y-3">
            <div className="flex items-center gap-3">
              <AvatarImg
                src={customAvatar}
                name={customName || '新'}
                sizeClass="w-12 h-12"
                roundedClass="rounded-2xl"
              />
              <div className="space-y-1">
                <input
                  ref={addAvatarInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const dataUrl = await compressImageFile(file, 360, 0.85);
                    if (dataUrl) setCustomAvatar(dataUrl);
                  }}
                />
                <button
                  type="button"
                  onClick={() => addAvatarInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-[11px] font-bold text-zinc-700 inline-flex items-center gap-1"
                >
                  <Upload className="w-3 h-3" />
                  <span>选择头像</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-zinc-600">角色名字 *</label>
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-zinc-600">昵称 / 备注</label>
                <input
                  type="text"
                  value={customNickname}
                  onChange={(e) => setCustomNickname(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-zinc-600">与你的关系</label>
              <input
                type="text"
                value={customRelation}
                onChange={(e) => setCustomRelation(e.target.value)}
                className="w-full h-9 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-zinc-600">性格与人设设定</label>
              <textarea
                rows={3}
                value={customPersona}
                onChange={(e) => setCustomPersona(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 resize-none focus:outline-none focus:border-zinc-400"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-zinc-600">说话语气</label>
              <input
                type="text"
                value={customSpeechStyle}
                onChange={(e) => setCustomSpeechStyle(e.target.value)}
                className="w-full h-9 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-zinc-600">可选开场白（留空则不自动发消息）</label>
              <input
                type="text"
                value={customFirstMsg}
                onChange={(e) => setCustomFirstMsg(e.target.value)}
                className="w-full h-9 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
              />
            </div>

            <button
              type="button"
              disabled={!customName.trim()}
              onClick={() => {
                const cleanName = customName.trim();
                if (!cleanName) return;
                const fresh: CharacterCard = {
                  id: `char_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                  name: cleanName,
                  nickname: customNickname.trim() || cleanName,
                  avatar: customAvatar,
                  relationship: customRelation.trim() || '朋友',
                  statusText: '刚刚加上微信',
                  lockQuote: '有空记得给我发消息。',
                  persona: customPersona.trim(),
                  speechStyle: customSpeechStyle.trim() || '自然口语，像平时发微信一样聊天。',
                  exampleDialogue: '',
                  tabooRules:
                    '禁止出戏，不要自称AI；禁止输出任何括号（）或星号*动作描写，只用纯对话回复。',
                  firstMessage: customFirstMsg.trim(),
                };
                onCreateCharacter?.(fresh);
                setCustomName('');
                setCustomNickname('');
                setCustomRelation('朋友');
                setCustomAvatar('');
                setCustomPersona('');
                setCustomFirstMsg('');
                showToast(`已创建联系人 ${fresh.name}`);
                onGoToChat();
              }}
              className="w-full h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-white text-xs font-extrabold transition-colors"
            >
              添加联系人并进入对话
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
