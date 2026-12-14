import React, { useRef } from 'react';
import { Check, ImagePlus, RotateCcw, X } from 'lucide-react';
import { CHAT_BG_PRESETS, isImageWallpaper } from '../utils/chatBackgrounds';
import { compressImageFile } from '../utils/imageCompress';

interface ChatBgPickerModalProps {
  open: boolean;
  title?: string;
  currentValue?: string;
  hasUnifiedFallback?: boolean;
  onSelect: (value: string) => void;
  onClearToUnified?: () => void;
  onClose: () => void;
}

export const ChatBgPickerModal: React.FC<ChatBgPickerModalProps> = ({
  open,
  title = '更换聊天背景',
  currentValue = '',
  hasUnifiedFallback = false,
  onSelect,
  onClearToUnified,
  onClose,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, 900, 0.82);
      onSelect(dataUrl);
      onClose();
    } catch {
      // ignore invalid files
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/45 backdrop-blur-[2px] flex items-end justify-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[400px] rounded-t-[24px] bg-white border-t border-zinc-200 px-4 pt-3.5 pb-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-200" />
        <div className="flex items-center justify-between mb-3.5">
          <h3 className="text-[14px] font-bold text-zinc-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-zinc-100 text-zinc-500 hover:bg-zinc-200 flex items-center justify-center"
            aria-label="关闭"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileChange}
        />

        <div className="grid grid-cols-4 gap-2.5 mb-3.5">
          {CHAT_BG_PRESETS.map((preset) => {
            const active = currentValue === preset.value;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  onSelect(preset.value);
                  onClose();
                }}
                className="flex flex-col items-center gap-1 group"
              >
                <div
                  className={`relative w-full aspect-[4/5] rounded-xl border transition-all flex items-center justify-center ${
                    active
                      ? 'border-zinc-900 ring-2 ring-zinc-900/15 scale-[0.98]'
                      : 'border-zinc-200 group-hover:border-zinc-400'
                  }`}
                  style={{ background: preset.swatch }}
                >
                  {active && (
                    <span className="w-5 h-5 rounded-full bg-zinc-900 text-white flex items-center justify-center shadow">
                      <Check className="w-3 h-3 stroke-[3]" />
                    </span>
                  )}
                </div>
                <span className="text-[10.5px] text-zinc-600 font-medium truncate max-w-full">
                  {preset.label}
                </span>
              </button>
            );
          })}
        </div>

        {isImageWallpaper(currentValue) && (
          <div className="mb-3 flex items-center gap-2.5 rounded-xl bg-zinc-50 border border-zinc-200 px-2.5 py-2">
            <img
              src={currentValue}
              alt="当前背景"
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-lg object-cover border border-zinc-200 shrink-0"
            />
            <span className="text-[11.5px] text-zinc-700 font-medium flex-1 truncate">
              已使用自定义背景图片
            </span>
          </div>
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex-1 h-10 rounded-xl bg-zinc-900 text-white text-[12.5px] font-bold flex items-center justify-center gap-1.5 hover:bg-zinc-800 active:scale-[0.98] transition-all"
          >
            <ImagePlus className="w-4 h-4" />
            从相册上传背景
          </button>

          {onClearToUnified && hasUnifiedFallback ? (
            <button
              type="button"
              onClick={() => {
                onClearToUnified();
                onClose();
              }}
              className="h-10 px-3 rounded-xl bg-zinc-100 text-zinc-700 text-[12px] font-semibold flex items-center justify-center gap-1 hover:bg-zinc-200 transition-colors shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              跟随统一
            </button>
          ) : (
            currentValue && (
              <button
                type="button"
                onClick={() => {
                  onSelect('');
                  onClose();
                }}
                className="h-10 px-3 rounded-xl bg-zinc-100 text-zinc-700 text-[12px] font-semibold flex items-center justify-center gap-1 hover:bg-zinc-200 transition-colors shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                恢复默认
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
};
