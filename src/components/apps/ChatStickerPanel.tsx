import React, { useRef, useState } from 'react';
import { ImagePlus, Trash2, Check, X } from 'lucide-react';
import { CustomStickerItem } from '../../types';
import {
  BUILTIN_WECHAT_STICKERS,
  StickerArtwork,
  WECHAT_MINI_EMOJIS,
  WeChatEmojiIcon,
} from '../../data/wechatStickers';

interface ChatStickerPanelProps {
  customStickers: CustomStickerItem[];
  onInsertEmojiCode: (code: string) => void;
  onSendSticker: (sticker: {
    label: string;
    description?: string;
    builtinKey?: string;
    imageData?: string;
    id: string;
  }) => void;
  onUpdateCustomStickers: (next: CustomStickerItem[]) => void;
}

interface PendingUploadSticker {
  tempId: string;
  imageData: string;
  description: string;
}

function compressStickerFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 220;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(48, Math.round(img.width * scale));
        const h = Math.max(48, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas unavailable'));
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => reject(new Error('Invalid image'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Read failed'));
    reader.readAsDataURL(file);
  });
}

export const ChatStickerPanel: React.FC<ChatStickerPanelProps> = ({
  customStickers,
  onInsertEmojiCode,
  onSendSticker,
  onUpdateCustomStickers,
}) => {
  const [tab, setTab] = useState<'builtin' | 'custom' | 'emoji'>('builtin');
  const [manageMode, setManageMode] = useState(false);
  const [pendingUploads, setPendingUploads] = useState<PendingUploadSticker[]>([]);
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const prepared: PendingUploadSticker[] = [];
    for (const file of files.slice(0, 6)) {
      try {
        const dataUrl = await compressStickerFile(file);
        prepared.push({
          tempId: `pending_stk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          imageData: dataUrl,
          description: '',
        });
      } catch {
        // skip unreadable image
      }
    }

    if (prepared.length > 0) {
      setUploadError('');
      setPendingUploads((prev) => [...prev, ...prepared]);
      setTab('custom');
    }
    e.target.value = '';
  };

  const handleConfirmPendingUploads = () => {
    const missing = pendingUploads.some((item) => !item.description.trim());
    if (missing) {
      setUploadError('请先填写上传的照片大概在描述什么，Load 才能准确理解并回复你');
      return;
    }
    const added: CustomStickerItem[] = pendingUploads.map((item, idx) => ({
      id: `stk_img_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
      label: '[ 贴图 ]',
      description: item.description.trim(),
      imageData: item.imageData,
      createdAt: Date.now() + idx,
    }));
    onUpdateCustomStickers([...added, ...customStickers]);
    setPendingUploads([]);
    setUploadError('');
  };

  // Shared sticker pack for both user and Load (uploaded stickers + built-in meme stickers)
  const visibleCustomStickers = customStickers.filter((s) => Boolean(s.imageData));

  return (
    <div className="mt-2 pt-2 border-t border-zinc-200 space-y-2">
      {/* Top Bar Tabs + Upload / Delete */}
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-0.5 p-0.5 rounded-xl bg-zinc-100 overflow-x-auto">
          {[
            { id: 'builtin' as const, label: '共用表情包' },
            {
              id: 'custom' as const,
              label:
                visibleCustomStickers.length > 0
                  ? `自添表情 (${visibleCustomStickers.length})`
                  : '自添表情',
            },
            { id: 'emoji' as const, label: '小表情' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                if (item.id !== 'custom' && manageMode) setManageMode(false);
              }}
              className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold whitespace-nowrap transition-colors ${
                tab === item.id
                  ? 'bg-zinc-900 text-white'
                  : 'text-zinc-500 hover:text-zinc-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleUploadFiles}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-2.5 py-1 rounded-lg bg-zinc-100 border border-zinc-200 text-[11px] font-bold text-zinc-700 hover:bg-zinc-200 flex items-center gap-1"
          >
            <ImagePlus className="w-3 h-3" />
            <span>加图</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setManageMode((v) => {
                const next = !v;
                if (next) setTab('custom');
                return next;
              });
            }}
            className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 ${
              manageMode
                ? 'bg-rose-600 text-white border-rose-600'
                : 'bg-zinc-100 border-zinc-200 text-zinc-700 hover:bg-zinc-200'
            }`}
          >
            <Trash2 className="w-3 h-3" />
            <span>{manageMode ? '完成' : '删除'}</span>
          </button>
        </div>
      </div>

      {/* Required Description Form After Selecting Photo(s) */}
      {pendingUploads.length > 0 && (
        <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-2.5 space-y-2 text-[11px]">
          <div className="flex items-center justify-between">
            <span className="font-bold text-zinc-900">
              填写贴图画面描述（发送名将固定显示为 [ 贴图 ]）
            </span>
            <button
              type="button"
              onClick={() => {
                setPendingUploads([]);
                setUploadError('');
              }}
              className="text-zinc-400 hover:text-zinc-900"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-2 max-h-[150px] overflow-y-auto phone-scroll pr-0.5">
            {pendingUploads.map((item) => (
              <div
                key={item.tempId}
                className="flex items-center gap-2 rounded-lg bg-white border border-zinc-200 p-1.5"
              >
                <img
                  src={item.imageData}
                  alt="待添加贴图"
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 object-contain rounded-md bg-zinc-50 shrink-0"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-[10px] font-bold text-zinc-500">
                    这张照片大概在描述什么？ *
                  </div>
                  <input
                    type="text"
                    value={item.description}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPendingUploads((prev) =>
                        prev.map((x) => (x.tempId === item.tempId ? { ...x, description: val } : x))
                      );
                      setUploadError('');
                    }}
                    placeholder="例：一只小猫委屈跺脚 / 竖起大拇指比赞…"
                    className="w-full h-7 px-2 rounded-md bg-zinc-50 border border-zinc-200 text-[11px] text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400"
                  />
                </div>
                <button
                  type="button"
                  aria-label="取消这张图片"
                  onClick={() =>
                    setPendingUploads((prev) => prev.filter((x) => x.tempId !== item.tempId))
                  }
                  className="p-1 text-zinc-400 hover:text-rose-600 shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
          {uploadError && (
            <div className="text-[10.5px] font-semibold text-rose-600">{uploadError}</div>
          )}
          <button
            type="button"
            onClick={handleConfirmPendingUploads}
            className="w-full py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-[11px] font-extrabold flex items-center justify-center gap-1"
          >
            <Check className="w-3.5 h-3.5" />
            <span>保存为 [ 贴图 ]</span>
          </button>
        </div>
      )}

      {/* Tab 1: Classic WeChat Mini Expressions */}
      {tab === 'emoji' ? (
        <div className="grid grid-cols-8 gap-1.5 max-h-[152px] overflow-y-auto phone-scroll py-1">
          {WECHAT_MINI_EMOJIS.map((item) => (
            <button
              key={item.code}
              type="button"
              title={item.label}
              onClick={() => onInsertEmojiCode(item.code)}
              className="h-9 rounded-xl bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 flex items-center justify-center active:scale-95 transition-transform"
            >
              <WeChatEmojiIcon mood={item.mood} size={22} />
            </button>
          ))}
        </div>
      ) : tab === 'custom' ? (
        /* Tab 2: User-Added Custom Stickers (Separate Category) */
        <div className="max-h-[196px] overflow-y-auto phone-scroll py-1 pr-0.5">
          {visibleCustomStickers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50/70 py-6 px-3 flex flex-col items-center justify-center text-center gap-2">
              <span className="text-[11px] text-zinc-500">还没有自己添加的表情包</span>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 rounded-lg bg-zinc-900 text-white text-[11px] font-bold hover:bg-zinc-800 inline-flex items-center gap-1"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>添加图片表情</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {visibleCustomStickers.map((stk) => (
                <div key={stk.id} className="relative group">
                  <button
                    type="button"
                    title={stk.description || stk.label || '自添贴图'}
                    onClick={() => {
                      if (manageMode) {
                        onUpdateCustomStickers(customStickers.filter((x) => x.id !== stk.id));
                        return;
                      }
                      onSendSticker({
                        id: stk.id,
                        label: stk.description || stk.label || '贴图',
                        description: stk.description || stk.label,
                        imageData: stk.imageData,
                      });
                    }}
                    className={`w-full rounded-xl bg-zinc-50 hover:bg-zinc-100 border p-1.5 flex flex-col items-center justify-center transition-transform active:scale-95 ${
                      manageMode ? 'border-rose-300 ring-1 ring-rose-200' : 'border-zinc-200'
                    }`}
                  >
                    <img
                      src={stk.imageData}
                      alt={stk.description || '贴图'}
                      referrerPolicy="no-referrer"
                      className="w-16 h-14 object-contain rounded-lg"
                    />
                    {stk.description && (
                      <span className="mt-1 text-[9.5px] text-zinc-500 truncate max-w-full">
                        {stk.description}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    aria-label="删除贴图"
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateCustomStickers(customStickers.filter((x) => x.id !== stk.id));
                    }}
                    className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-sm hover:bg-rose-700"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Tab 3: Built-in Shared Stickers (Shared Pool for both User & Load) */
        <div className="max-h-[196px] overflow-y-auto phone-scroll py-1 pr-0.5">
          <div className="grid grid-cols-3 gap-2">
            {BUILTIN_WECHAT_STICKERS.map((stk) => (
              <button
                key={stk.key}
                type="button"
                title={stk.label}
                onClick={() =>
                  onSendSticker({
                    id: `builtin_${stk.key}`,
                    label: stk.label,
                    description: stk.label,
                    builtinKey: stk.key,
                  })
                }
                className="w-full rounded-xl bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 p-1 flex flex-col items-center justify-center transition-transform active:scale-95 overflow-hidden"
              >
                <div className="scale-[0.86] origin-center -my-1">
                  <StickerArtwork builtinKey={stk.key} label={stk.label} />
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
