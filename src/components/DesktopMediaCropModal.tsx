import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Crop, Film, Image as ImageIcon, Plus, RefreshCw, Sparkles, X } from 'lucide-react';
import {
  DesktopWidgetAspect,
  DesktopWidgetCrop,
  DesktopWidgetItem,
  DesktopWidgetMediaKind,
  DesktopWidgetSize,
} from '../types';
import { getWidgetSpanForSize } from '../utils/desktopLayout';
import {
  cropStaticImageToDataUrl,
  loadWidgetMediaObjectUrl,
  readFileAsDataUrl,
  saveWidgetMediaBlob,
} from '../utils/widgetMediaDb';

interface DesktopMediaCropModalProps {
  isOpen: boolean;
  initialFile?: File | null;
  editingWidget?: DesktopWidgetItem | null;
  pageCount: number;
  defaultPageIdx: number;
  onClose: () => void;
  onConfirm: (result: {
    widget: DesktopWidgetItem;
    targetPageIdx: number;
    isEdit: boolean;
  }) => void;
}

const ASPECT_OPTIONS: Array<{
  id: DesktopWidgetAspect;
  label: string;
  ratio: number | null;
}> = [
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '3:4', label: '3:4', ratio: 3 / 4 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
  { id: '9:16', label: '9:16', ratio: 9 / 16 },
  { id: 'free', label: '自由', ratio: null },
];

const SIZE_OPTIONS: Array<{
  id: DesktopWidgetSize;
  label: string;
  cols: 1 | 2 | 4;
  rows: 1 | 2;
}> = [
  { id: '1x1', label: '1×1 小格', cols: 1, rows: 1 },
  { id: '2x1', label: '2×1 横条', cols: 2, rows: 1 },
  { id: '2x2', label: '2×2 方窗', cols: 2, rows: 2 },
  { id: '4x1', label: '4×1 宽条', cols: 4, rows: 1 },
  { id: '4x2', label: '4×2 海报', cols: 4, rows: 2 },
];

function detectMediaKind(file: File): DesktopWidgetMediaKind {
  const mime = (file.type || '').toLowerCase();
  const name = (file.name || '').toLowerCase();
  if (mime.startsWith('video/') || /\.(mp4|mov|webm|m4v)$/.test(name)) {
    return 'video';
  }
  if (mime === 'image/gif' || /\.gif$/.test(name)) {
    return 'gif';
  }
  return 'image';
}

function getRatioNumeric(aspect: DesktopWidgetAspect): number | null {
  return ASPECT_OPTIONS.find((o) => o.id === aspect)?.ratio ?? null;
}

/**
 * Computes a centered crop box inside [0..1] respecting the target pixel aspect ratio
 * given the source media's natural dimensions.
 */
function buildCenteredCrop(
  natW: number,
  natH: number,
  aspect: DesktopWidgetAspect,
  coverage = 0.9
): DesktopWidgetCrop {
  const ratio = getRatioNumeric(aspect);
  const srcRatio = Math.max(0.05, natW / Math.max(1, natH));
  if (!ratio) {
    const side = Math.max(0.25, Math.min(1, coverage));
    return {
      x: (1 - side) / 2,
      y: (1 - side) / 2,
      w: side,
      h: side,
    };
  }
  // Normalized w/h ratio: (w * natW) / (h * natH) = ratio => w / h = ratio / srcRatio
  const normRatio = ratio / srcRatio;
  let w: number;
  let h: number;
  if (normRatio >= 1) {
    w = Math.min(1, coverage);
    h = w / normRatio;
    if (h > 1) {
      h = 1;
      w = h * normRatio;
    }
  } else {
    h = Math.min(1, coverage);
    w = h * normRatio;
    if (w > 1) {
      w = 1;
      h = w / normRatio;
    }
  }
  w = Math.max(0.15, Math.min(1, w));
  h = Math.max(0.15, Math.min(1, h));
  return {
    x: Math.max(0, Math.min(1 - w, (1 - w) / 2)),
    y: Math.max(0, Math.min(1 - h, (1 - h) / 2)),
    w,
    h,
  };
}

export const DesktopMediaCropModal: React.FC<DesktopMediaCropModalProps> = ({
  isOpen,
  initialFile,
  editingWidget,
  pageCount,
  defaultPageIdx,
  onClose,
  onConfirm,
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [mediaKind, setMediaKind] = useState<DesktopWidgetMediaKind>('image');
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({ w: 400, h: 400 });
  const [aspect, setAspect] = useState<DesktopWidgetAspect>('1:1');
  const [size, setSize] = useState<DesktopWidgetSize>('2x2');
  const [crop, setCrop] = useState<DesktopWidgetCrop>({ x: 0.05, y: 0.05, w: 0.9, h: 0.9 });
  const [targetPageIdx, setTargetPageIdx] = useState<number>(defaultPageIdx);
  const [saving, setSaving] = useState(false);
  const [errorText, setErrorText] = useState('');

  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const objectUrlToRevokeRef = useRef<string | null>(null);
  const dragModeRef = useRef<{
    type: 'move' | 'nw' | 'ne' | 'sw' | 'se';
    startX: number;
    startY: number;
    startCrop: DesktopWidgetCrop;
    stageW: number;
    stageH: number;
  } | null>(null);

  // Sync open / file / edit state
  useEffect(() => {
    if (!isOpen) return;
    setErrorText('');
    setSaving(false);
    setTargetPageIdx(Math.max(0, defaultPageIdx));

    if (objectUrlToRevokeRef.current) {
      URL.revokeObjectURL(objectUrlToRevokeRef.current);
      objectUrlToRevokeRef.current = null;
    }

    if (initialFile) {
      const kind = detectMediaKind(initialFile);
      setSelectedFile(initialFile);
      setMediaKind(kind);
      setAspect('1:1');
      setSize('2x2');
      const url = URL.createObjectURL(initialFile);
      objectUrlToRevokeRef.current = url;
      setPreviewUrl(url);
      return;
    }

    if (editingWidget) {
      setSelectedFile(null);
      setMediaKind(editingWidget.mediaKind);
      setAspect(editingWidget.aspect);
      setSize(editingWidget.size);
      setCrop(editingWidget.crop || { x: 0, y: 0, w: 1, h: 1 });
      if (editingWidget.localBlobId) {
        void loadWidgetMediaObjectUrl(editingWidget.localBlobId).then((url) => {
          setPreviewUrl(url || editingWidget.mediaUrl || '');
        });
      } else {
        setPreviewUrl(editingWidget.mediaUrl || '');
      }
    }
  }, [isOpen, initialFile, editingWidget, defaultPageIdx]);

  useEffect(() => {
    return () => {
      if (objectUrlToRevokeRef.current) {
        URL.revokeObjectURL(objectUrlToRevokeRef.current);
        objectUrlToRevokeRef.current = null;
      }
    };
  }, []);

  // Re-compute crop box when aspect ratio or natural media size changes for new uploads
  const initializedAspectRef = useRef(false);
  useEffect(() => {
    if (!isOpen) {
      initializedAspectRef.current = false;
      return;
    }
    if (initialFile && !initializedAspectRef.current && naturalSize.w > 1 && naturalSize.h > 1) {
      initializedAspectRef.current = true;
      setCrop(buildCenteredCrop(naturalSize.w, naturalSize.h, aspect, 0.9));
    }
  }, [isOpen, initialFile, naturalSize.w, naturalSize.h, aspect]);

  const handleSelectAspect = (nextAspect: DesktopWidgetAspect) => {
    setAspect(nextAspect);
    const curScale = Math.max(0.25, Math.min(1, Math.max(crop.w, crop.h)));
    setCrop(buildCenteredCrop(naturalSize.w, naturalSize.h, nextAspect, curScale));
  };

  const handlePickReplacementFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (objectUrlToRevokeRef.current) {
      URL.revokeObjectURL(objectUrlToRevokeRef.current);
      objectUrlToRevokeRef.current = null;
    }
    const kind = detectMediaKind(file);
    const url = URL.createObjectURL(file);
    objectUrlToRevokeRef.current = url;
    initializedAspectRef.current = false;
    setSelectedFile(file);
    setMediaKind(kind);
    setPreviewUrl(url);
  };

  // Compute displayed media box dimensions inside the stage so crop coordinates map 1:1 to displayed pixels
  const stageDisplayBox = useMemo(() => {
    const maxW = 304;
    const maxH = 210;
    const natW = Math.max(1, naturalSize.w);
    const natH = Math.max(1, naturalSize.h);
    const scale = Math.min(maxW / natW, maxH / natH);
    return {
      w: Math.max(80, Math.round(natW * scale)),
      h: Math.max(80, Math.round(natH * scale)),
    };
  }, [naturalSize.w, naturalSize.h]);

  const startCropPointer = (
    e: React.PointerEvent,
    type: 'move' | 'nw' | 'ne' | 'sw' | 'se'
  ) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    const rect = stageRef.current?.getBoundingClientRect();
    dragModeRef.current = {
      type,
      startX: e.clientX,
      startY: e.clientY,
      startCrop: { ...crop },
      stageW: rect?.width || stageDisplayBox.w,
      stageH: rect?.height || stageDisplayBox.h,
    };
  };

  const moveCropPointer = (e: React.PointerEvent) => {
    const d = dragModeRef.current;
    if (!d) return;
    e.stopPropagation();
    const dx = (e.clientX - d.startX) / Math.max(1, d.stageW);
    const dy = (e.clientY - d.startY) / Math.max(1, d.stageH);
    const s = d.startCrop;
    const minFrac = 0.16;

    if (d.type === 'move') {
      setCrop({
        x: Math.max(0, Math.min(1 - s.w, s.x + dx)),
        y: Math.max(0, Math.min(1 - s.h, s.y + dy)),
        w: s.w,
        h: s.h,
      });
      return;
    }

    const ratio = getRatioNumeric(aspect);
    const srcRatio = Math.max(0.05, naturalSize.w / Math.max(1, naturalSize.h));
    const normRatio = ratio ? ratio / srcRatio : null;

    let left = s.x;
    let top = s.y;
    let right = s.x + s.w;
    let bottom = s.y + s.h;

    if (d.type === 'nw' || d.type === 'sw') {
      left = Math.max(0, Math.min(right - minFrac, s.x + dx));
    } else {
      right = Math.min(1, Math.max(left + minFrac, s.x + s.w + dx));
    }

    if (d.type === 'nw' || d.type === 'ne') {
      top = Math.max(0, Math.min(bottom - minFrac, s.y + dy));
    } else {
      bottom = Math.min(1, Math.max(top + minFrac, s.y + s.h + dy));
    }

    let nextW = right - left;
    let nextH = bottom - top;

    if (normRatio) {
      // Lock width->height according to normRatio while keeping inside [0..1]
      const candidateH = nextW / normRatio;
      if (d.type === 'nw' || d.type === 'ne') {
        const nextTop = bottom - candidateH;
        if (nextTop >= 0 && candidateH >= minFrac) {
          top = nextTop;
          nextH = candidateH;
        } else {
          nextH = Math.max(minFrac, bottom);
          nextW = nextH * normRatio;
          if (d.type === 'nw') left = Math.max(0, right - nextW);
          else right = Math.min(1, left + nextW);
          top = bottom - nextH;
        }
      } else {
        const nextBottom = top + candidateH;
        if (nextBottom <= 1 && candidateH >= minFrac) {
          bottom = nextBottom;
          nextH = candidateH;
        } else {
          nextH = Math.max(minFrac, 1 - top);
          nextW = nextH * normRatio;
          if (d.type === 'sw') left = Math.max(0, right - nextW);
          else right = Math.min(1, left + nextW);
          bottom = top + nextH;
        }
      }
      // Final bounds guard if width exceeded [0..1]
      if (left < 0) {
        left = 0;
        nextW = Math.min(1, right - left);
        nextH = nextW / normRatio;
      }
      if (left + nextW > 1) {
        nextW = 1 - left;
        nextH = nextW / normRatio;
      }
      if (top < 0) {
        top = 0;
        nextH = Math.min(1, bottom - top);
        nextW = nextH * normRatio;
      }
      if (top + nextH > 1) {
        nextH = 1 - top;
        nextW = nextH * normRatio;
      }
    }

    setCrop({
      x: Math.max(0, Math.min(1 - minFrac, left)),
      y: Math.max(0, Math.min(1 - minFrac, top)),
      w: Math.max(minFrac, Math.min(1 - left, nextW)),
      h: Math.max(minFrac, Math.min(1 - top, nextH)),
    });
  };

  const endCropPointer = () => {
    dragModeRef.current = null;
  };

  const scaleSliderVal = useMemo(() => {
    return Math.round(Math.max(crop.w, crop.h) * 100);
  }, [crop.w, crop.h]);

  const handleScaleChange = (pct: number) => {
    const cov = Math.max(0.2, Math.min(1, pct / 100));
    const cx = crop.x + crop.w / 2;
    const cy = crop.y + crop.h / 2;
    const next = buildCenteredCrop(naturalSize.w, naturalSize.h, aspect, cov);
    setCrop({
      x: Math.max(0, Math.min(1 - next.w, cx - next.w / 2)),
      y: Math.max(0, Math.min(1 - next.h, cy - next.h / 2)),
      w: next.w,
      h: next.h,
    });
  };

  const handleConfirmSave = async () => {
    if (!previewUrl) return;
    setSaving(true);
    setErrorText('');
    try {
      const span = getWidgetSpanForSize(size);
      const widgetId = editingWidget?.id || `widget_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

      let finalMediaUrl = editingWidget?.mediaUrl || '';
      let finalBlobId = editingWidget?.localBlobId;
      let finalCrop: DesktopWidgetCrop = { ...crop };

      if (mediaKind === 'image') {
        // Bake crop into crisp compressed data URL (and persist compactly)
        const baked = await cropStaticImageToDataUrl(previewUrl, crop, 960, 0.88);
        finalMediaUrl = baked;
        finalBlobId = undefined;
        finalCrop = { x: 0, y: 0, w: 1, h: 1 };
      } else {
        // Animated GIF or Video: preserve full motion/frames inside IndexedDB blob + live CSS crop rect
        if (selectedFile) {
          const blobId = `wblob_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
          const objUrl = await saveWidgetMediaBlob(blobId, selectedFile);
          finalBlobId = blobId;
          if (selectedFile.size <= 750 * 1024) {
            finalMediaUrl = await readFileAsDataUrl(selectedFile).catch(() => objUrl || '');
          } else {
            finalMediaUrl = objUrl || '';
          }
        } else if (!finalMediaUrl && finalBlobId) {
          finalMediaUrl = (await loadWidgetMediaObjectUrl(finalBlobId)) || '';
        }
      }

      const widget: DesktopWidgetItem = {
        id: widgetId,
        mediaKind,
        mediaUrl: finalMediaUrl,
        ...(finalBlobId ? { localBlobId: finalBlobId } : {}),
        aspect,
        size,
        colSpan: span.colSpan,
        rowSpan: span.rowSpan,
        crop: finalCrop,
        createdAt: editingWidget?.createdAt || Date.now(),
      };

      onConfirm({
        widget,
        targetPageIdx,
        isEdit: Boolean(editingWidget),
      });
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : '裁切媒体失败，请重试');
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="absolute inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end justify-center p-2.5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-h-[92%] rounded-[24px] bg-white border border-zinc-200 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-zinc-200/80 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-xl bg-zinc-900 text-white flex items-center justify-center shrink-0">
              {mediaKind === 'video' ? (
                <Film className="w-3.5 h-3.5" />
              ) : mediaKind === 'gif' ? (
                <Sparkles className="w-3.5 h-3.5" />
              ) : (
                <Crop className="w-3.5 h-3.5" />
              )}
            </div>
            <div className="min-w-0">
              <h3 className="text-[13.5px] font-extrabold text-zinc-900 truncate">
                {editingWidget ? '调整桌面模组裁切与尺寸' : '裁切并添加桌面模组'}
              </h3>
              <p className="text-[10.5px] text-zinc-500 truncate">
                {mediaKind === 'video'
                  ? '影片模组 · 自动循环静音播放'
                  : mediaKind === 'gif'
                  ? '动态图模组 · 保留动态效果'
                  : '图片模组 · 拖拽裁切框调整画面'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => replaceInputRef.current?.click()}
              className="h-7 px-2.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-[10.5px] font-bold flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" />
              <span>换图/片</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-full bg-zinc-100 hover:bg-zinc-200 flex items-center justify-center text-zinc-600"
              aria-label="关闭"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <input
            ref={replaceInputRef}
            type="file"
            accept="image/*,video/*"
            onChange={handlePickReplacementFile}
            className="hidden"
          />
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 phone-scroll">
          {/* Interactive Crop Stage */}
          <div className="rounded-2xl bg-zinc-950 p-3 flex flex-col items-center justify-center min-h-[226px] relative overflow-hidden">
            {previewUrl ? (
              <div
                ref={stageRef}
                style={{ width: `${stageDisplayBox.w}px`, height: `${stageDisplayBox.h}px` }}
                className="relative select-none touch-none overflow-hidden rounded-lg bg-black"
              >
                {mediaKind === 'video' ? (
                  <video
                    src={previewUrl}
                    autoPlay
                    loop
                    muted
                    playsInline
                    onLoadedMetadata={(e) => {
                      const v = e.currentTarget;
                      if (v.videoWidth > 0 && v.videoHeight > 0) {
                        setNaturalSize({ w: v.videoWidth, h: v.videoHeight });
                      }
                    }}
                    className="w-full h-full object-fill pointer-events-none block"
                  />
                ) : (
                  <img
                    src={previewUrl}
                    alt="裁切预览"
                    onLoad={(e) => {
                      const im = e.currentTarget;
                      if (im.naturalWidth > 0 && im.naturalHeight > 0) {
                        setNaturalSize({ w: im.naturalWidth, h: im.naturalHeight });
                      }
                    }}
                    className="w-full h-full object-fill pointer-events-none block"
                  />
                )}

                {/* Outer Darkened Crop Mask */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background: 'transparent',
                  }}
                >
                  <div
                    className="absolute top-0 left-0 right-0 bg-black/58"
                    style={{ height: `${crop.y * 100}%` }}
                  />
                  <div
                    className="absolute bottom-0 left-0 right-0 bg-black/58"
                    style={{ height: `${Math.max(0, 1 - crop.y - crop.h) * 100}%` }}
                  />
                  <div
                    className="absolute left-0 bg-black/58"
                    style={{
                      top: `${crop.y * 100}%`,
                      height: `${crop.h * 100}%`,
                      width: `${crop.x * 100}%`,
                    }}
                  />
                  <div
                    className="absolute right-0 bg-black/58"
                    style={{
                      top: `${crop.y * 100}%`,
                      height: `${crop.h * 100}%`,
                      width: `${Math.max(0, 1 - crop.x - crop.w) * 100}%`,
                    }}
                  />
                </div>

                {/* Draggable & Resizable Crop Frame */}
                <div
                  onPointerDown={(e) => startCropPointer(e, 'move')}
                  onPointerMove={moveCropPointer}
                  onPointerUp={endCropPointer}
                  onPointerCancel={endCropPointer}
                  style={{
                    left: `${crop.x * 100}%`,
                    top: `${crop.y * 100}%`,
                    width: `${crop.w * 100}%`,
                    height: `${crop.h * 100}%`,
                  }}
                  className="absolute border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.35)] cursor-move touch-none"
                >
                  {/* 3x3 Rule-of-thirds Grid */}
                  <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                    {Array.from({ length: 9 }).map((_, idx) => (
                      <div key={idx} className="border border-white/25" />
                    ))}
                  </div>

                  {/* 4 Corner Resize Handles */}
                  {(['nw', 'ne', 'sw', 'se'] as const).map((corner) => (
                    <div
                      key={corner}
                      onPointerDown={(e) => startCropPointer(e, corner)}
                      onPointerMove={moveCropPointer}
                      onPointerUp={endCropPointer}
                      onPointerCancel={endCropPointer}
                      className={`absolute w-5 h-5 flex items-center justify-center touch-none ${
                        corner === 'nw'
                          ? '-top-2.5 -left-2.5 cursor-nwse-resize'
                          : corner === 'ne'
                          ? '-top-2.5 -right-2.5 cursor-nesw-resize'
                          : corner === 'sw'
                          ? '-bottom-2.5 -left-2.5 cursor-nesw-resize'
                          : '-bottom-2.5 -right-2.5 cursor-nwse-resize'
                      }`}
                    >
                      <span className="w-2.5 h-2.5 rounded-full bg-white border border-zinc-900 shadow-sm" />
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-zinc-400 text-xs flex flex-col items-center gap-1.5">
                <ImageIcon className="w-6 h-6" />
                <span>正在加载媒体…</span>
              </div>
            )}
          </div>

          {/* Crop Box Size Slider */}
          <div className="flex items-center gap-2.5 px-1">
            <span className="text-[11px] font-bold text-zinc-600 shrink-0">裁切范围</span>
            <input
              type="range"
              min={22}
              max={100}
              value={scaleSliderVal}
              onChange={(e) => handleScaleChange(Number(e.target.value))}
              className="flex-1 accent-zinc-900 h-1.5"
            />
            <span className="text-[10.5px] font-bold text-zinc-500 tabular-nums w-9 text-right">
              {scaleSliderVal}%
            </span>
          </div>

          {/* Aspect Ratio Selector */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-extrabold text-zinc-800">选择画面比例</div>
            <div className="grid grid-cols-6 gap-1.5">
              {ASPECT_OPTIONS.map((opt) => {
                const active = aspect === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectAspect(opt.id)}
                    className={`h-8 rounded-lg text-[11px] font-bold border transition-colors ${
                      active
                        ? 'bg-zinc-900 text-white border-zinc-900'
                        : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Desktop Grid Size Selector */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-extrabold text-zinc-800">选择桌面占用大小（4列×5排网格）</div>
            <div className="grid grid-cols-5 gap-1.5">
              {SIZE_OPTIONS.map((opt) => {
                const active = size === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSize(opt.id)}
                    className={`rounded-xl py-1.5 px-1 border flex flex-col items-center gap-1 transition-colors ${
                      active
                        ? 'bg-zinc-900 text-white border-zinc-900'
                        : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                    }`}
                  >
                    <div className="w-7 h-4 flex items-center justify-center">
                      <div
                        style={{
                          width: `${opt.cols * 6}px`,
                          height: `${opt.rows * 6}px`,
                        }}
                        className={`rounded-[3px] border ${
                          active
                            ? 'bg-white/25 border-white'
                            : 'bg-zinc-300/70 border-zinc-500/60'
                        }`}
                      />
                    </div>
                    <span className="text-[10px] font-bold whitespace-nowrap">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Target Page Selector */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-extrabold text-zinc-800">放到哪一页</div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 phone-scroll">
              {Array.from({ length: pageCount }).map((_, idx) => {
                const active = targetPageIdx === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setTargetPageIdx(idx)}
                    className={`h-7 px-2.5 rounded-lg text-[11px] font-bold border shrink-0 transition-colors ${
                      active
                        ? 'bg-zinc-900 text-white border-zinc-900'
                        : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                    }`}
                  >
                    第 {idx + 1} 页
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setTargetPageIdx(pageCount)}
                className={`h-7 px-2.5 rounded-lg text-[11px] font-bold border shrink-0 flex items-center gap-1 transition-colors ${
                  targetPageIdx >= pageCount
                    ? 'bg-zinc-900 text-white border-zinc-900'
                    : 'bg-zinc-100 text-zinc-700 border-zinc-200 hover:bg-zinc-200'
                }`}
              >
                <Plus className="w-3 h-3" />
                <span>新建第 {pageCount + 1} 页</span>
              </button>
            </div>
          </div>

          {errorText && (
            <div className="px-3 py-2 rounded-xl bg-zinc-100 border border-zinc-300 text-zinc-800 text-[11px] font-bold">
              {errorText}
            </div>
          )}
        </div>

        {/* Footer CTA */}
        <div className="px-4 py-3 border-t border-zinc-200/80 flex items-center gap-2 shrink-0 bg-white">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-bold"
          >
            取消
          </button>
          <button
            type="button"
            disabled={saving || !previewUrl}
            onClick={() => void handleConfirmSave()}
            className="flex-1 h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-45 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
          >
            <Check className="w-4 h-4" />
            <span>{saving ? '处理裁切中…' : editingWidget ? '保存模组调整' : '确认裁切并放到桌面'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
