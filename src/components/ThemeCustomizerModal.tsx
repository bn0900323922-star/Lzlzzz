import React, { useState } from 'react';
import { X, Upload, RotateCcw, Image as ImageIcon, Check, Palette } from 'lucide-react';
import { DesktopTheme, PhoneAppId } from '../types';
import { WALLPAPER_PRESETS } from '../defaults';
import { compressImageFile } from '../utils/imageCompress';
import { HomeAppIconArt } from './HomeIcons';

interface ThemeCustomizerModalProps {
  desktopWallpaper: string;
  chatWallpaper: string;
  desktopTheme: DesktopTheme;
  customAppIcons: Partial<Record<PhoneAppId, string>>;
  onUpdateDesktopWallpaper: (val: string) => void;
  onUpdateChatWallpaper: (val: string) => void;
  onUpdateCustomAppIcon: (appId: PhoneAppId, iconDataUrl: string | null) => void;
  onClose: () => void;
}

const APP_ITEMS: Array<{ id: PhoneAppId; label: string }> = [
  { id: 'forum', label: '陪伴' },
  { id: 'chat', label: '微信' },
  { id: 'contacts', label: '联系人' },
  { id: 'moments', label: '朋友圈' },
  { id: 'wish', label: '许愿' },
  { id: 'inspiration', label: '灵感' },
  { id: 'music', label: '播放器' },
  { id: 'wallet', label: '钱包' },
  { id: 'shop', label: '商城' },
  { id: 'location', label: '位置' },
  { id: 'schedule', label: '日程' },
  { id: 'game', label: '小游戏' },
  { id: 'browser', label: '浏览器' },
  { id: 'locks', label: '锁记录' },
  { id: 'memory', label: '记忆本' },
  { id: 'diary', label: '日记' },
  { id: 'character', label: '人设卡' },
  { id: 'worldbook', label: '世界书' },
  { id: 'engine', label: '设定' },
];

export const ThemeCustomizerModal: React.FC<ThemeCustomizerModalProps> = ({
  desktopWallpaper,
  chatWallpaper,
  desktopTheme,
  customAppIcons,
  onUpdateDesktopWallpaper,
  onUpdateChatWallpaper,
  onUpdateCustomAppIcon,
  onClose,
}) => {
  const [tab, setTab] = useState<'wallpaper' | 'chat_bg' | 'icons'>('wallpaper');
  const [notice, setNotice] = useState('');

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 2000);
  };

  const handleUploadDesktopBg = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const compressed = await compressImageFile(file, 900, 0.82);
    if (compressed) {
      onUpdateDesktopWallpaper(compressed);
      flash('桌布已更换并保存');
    }
  };

  const handleUploadChatBg = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const compressed = await compressImageFile(file, 900, 0.82);
    if (compressed) {
      onUpdateChatWallpaper(compressed);
      flash('聊天室背景图已更新');
    }
  };

  const handleUploadAppIcon = async (
    e: React.ChangeEvent<HTMLInputElement>,
    appId: PhoneAppId
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const compressed = await compressImageFile(file, 220, 0.88);
    if (compressed) {
      onUpdateCustomAppIcon(appId, compressed);
      flash('应用图标已更换');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="自定义手机外观"
      onClick={onClose}
      className="absolute inset-0 z-50 bg-black/35 backdrop-blur-xs flex items-end sm:items-center justify-center p-3"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[360px] max-h-[82%] rounded-[28px] bg-[#F4F5F7] border border-zinc-200 shadow-2xl flex flex-col overflow-hidden animate-bubble-pop text-zinc-900"
      >
        <div className="px-4 py-3 border-b border-zinc-200/80 flex items-center justify-between shrink-0 bg-white">
          <div className="flex items-center gap-2 text-sm font-extrabold text-zinc-900">
            <Palette className="w-4 h-4 text-zinc-600" />
            <span>个性化装扮中心</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="w-8 h-8 rounded-xl flex items-center justify-center text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 pt-2.5 pb-2 bg-[#F4F5F7] border-b border-zinc-200/80 shrink-0">
          <div className="grid grid-cols-3 gap-1 p-1 bg-zinc-200/75 border border-zinc-200 rounded-xl">
            {(
              [
                { id: 'wallpaper', label: '桌面桌布' },
                { id: 'chat_bg', label: '聊天背景图' },
                { id: 'icons', label: 'App 图标' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  tab === t.id ? 'bg-white text-zinc-900 shadow-2xs' : 'text-zinc-500 hover:text-zinc-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3 phone-scroll bg-[#F4F5F7]">
          {notice && (
            <div className="px-3 py-2 rounded-xl bg-white border border-zinc-200 text-zinc-700 text-xs font-bold flex items-center gap-1.5 shadow-2xs">
              <Check className="w-3.5 h-3.5 text-zinc-600" />
              <span>{notice}</span>
            </div>
          )}

          {tab === 'wallpaper' && (
            <div className="space-y-3">
              <label className="w-full h-11 rounded-2xl border border-dashed border-zinc-300 bg-white hover:bg-zinc-50 text-xs font-bold text-zinc-800 flex items-center justify-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4 text-zinc-600" />
                <span>从本地相册上传自定义桌布</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleUploadDesktopBg(e)}
                  className="hidden"
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                {WALLPAPER_PRESETS.map((preset) => {
                  const selected = desktopWallpaper === preset.value;
                  const bgStyle: React.CSSProperties =
                    preset.value === 'monochrome_ribbed_dark'
                      ? { background: '#F4F5F7' }
                      : preset.value.includes('gradient')
                      ? { background: preset.value }
                      : {
                          backgroundImage: `url(${preset.value})`,
                          backgroundSize: 'cover',
                          backgroundPosition: 'center',
                        };
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        onUpdateDesktopWallpaper(preset.value);
                        flash(`已切换桌布：${preset.label}`);
                      }}
                      className={`rounded-2xl overflow-hidden border text-left transition-all bg-white ${
                        selected ? 'border-zinc-800 ring-2 ring-zinc-300' : 'border-zinc-200'
                      }`}
                    >
                      <div className="h-20 w-full" style={bgStyle} />
                      <div className="px-2.5 py-1.5 bg-white text-[11px] font-bold text-zinc-700 flex items-center justify-between border-t border-zinc-100">
                        <span>{preset.label}</span>
                        {selected && <Check className="w-3.5 h-3.5 text-zinc-900" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'chat_bg' && (
            <div className="space-y-3">
              <label className="w-full h-11 rounded-2xl border border-dashed border-zinc-300 bg-white hover:bg-zinc-50 text-xs font-bold text-zinc-800 flex items-center justify-center gap-2 cursor-pointer">
                <ImageIcon className="w-4 h-4 text-zinc-600" />
                <span>上传微信聊天室背景图</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleUploadChatBg(e)}
                  className="hidden"
                />
              </label>

              {chatWallpaper && (
                <div className="rounded-2xl border border-zinc-200 overflow-hidden bg-white">
                  <img
                    src={chatWallpaper}
                    alt="当前聊天室背景图"
                    className="w-full h-36 object-cover"
                  />
                  <div className="p-2.5 flex items-center justify-between bg-white border-t border-zinc-100">
                    <span className="text-[11px] text-zinc-500">当前聊天室已启用背景图</span>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateChatWallpaper('');
                        flash('已恢复默认浅灰纯净背景');
                      }}
                      className="text-xs font-bold text-rose-500 hover:underline flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>清除</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: '浅灰白星星', val: '/assets/aistudio/IMG_7888_8fcc13cf.jpeg' },
                ].map((bg) => (
                  <button
                    key={bg.label}
                    type="button"
                    onClick={() => {
                      onUpdateChatWallpaper(bg.val);
                      flash(`已应用聊天背景：${bg.label}`);
                    }}
                    className={`rounded-2xl border overflow-hidden text-left bg-white ${
                      chatWallpaper === bg.val
                        ? 'border-zinc-800 ring-2 ring-zinc-300'
                        : 'border-zinc-200'
                    }`}
                  >
                    <div
                      className="h-14 w-full"
                      style={
                        bg.val.startsWith('/') || bg.val.startsWith('http') || bg.val.startsWith('data:')
                          ? { backgroundImage: `url(${bg.val})`, backgroundSize: 'cover', backgroundPosition: 'center' }
                          : { background: bg.val || '#F4F5F7' }
                      }
                    />
                    <div className="px-2.5 py-1.5 bg-white text-[11px] font-bold text-zinc-700 border-t border-zinc-100">
                      {bg.label}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {tab === 'icons' && (
            <div className="space-y-2">
              <p className="text-[11px] text-zinc-500">
                点击任意 App 右侧「换图」即可自由上传替换桌面图标。
              </p>
              {APP_ITEMS.map((item) => {
                const hasCustom = Boolean(customAppIcons[item.id]);
                return (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-white border border-zinc-200 px-3 py-2 flex items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-[11px] overflow-hidden shrink-0 border border-zinc-200">
                        <HomeAppIconArt
                          appId={item.id}
                          theme={desktopTheme}
                          customIcon={customAppIcons[item.id]}
                        />
                      </div>
                      <span className="text-xs font-bold text-zinc-900 truncate">{item.label}</span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {hasCustom && (
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateCustomAppIcon(item.id, null);
                            flash(`已还原「${item.label}」默认图标`);
                          }}
                          className="px-2 py-1 rounded-lg border border-zinc-200 bg-zinc-100 text-[11px] text-zinc-600 hover:text-rose-500"
                        >
                          还原
                        </button>
                      )}
                      <label className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-[11px] font-extrabold cursor-pointer">
                        换图
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => void handleUploadAppIcon(e, item.id)}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
