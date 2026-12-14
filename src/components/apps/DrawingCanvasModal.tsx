import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BoxSelect,
  Check,
  Eraser,
  Eye,
  EyeOff,
  Layers,
  PaintBucket,
  Palette,
  PenTool,
  Plus,
  Send,
  Sparkles,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';

interface DrawingCanvasModalProps {
  isOpen: boolean;
  onClose: () => void;
  characterName: string;
  onSendDrawingToLinchuang: (
    dataUrl: string,
    usedColors: string[],
    coDrawnByLinchuang: boolean
  ) => void;
}

type ToolKind =
  | 'pen'
  | 'pencil'
  | 'marker'
  | 'watercolor'
  | 'crayon'
  | 'spray'
  | 'glow'
  | 'eraser'
  | 'bucket'
  | 'select';

interface LayerItem {
  id: string;
  name: string;
  visible: boolean;
  canvas: HTMLCanvasElement;
}

interface LayerSnapshot {
  layers: Array<{
    id: string;
    name: string;
    visible: boolean;
    imageData: ImageData;
  }>;
  activeLayerId: string;
}

interface SelectionRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const CANVAS_W = 480;
const CANVAS_H = 440;

const PRESET_COLORS: Array<{ hex: string; label: string }> = [
  { hex: '#1E293B', label: '炭黑' },
  { hex: '#38BDF8', label: '天蓝' },
  { hex: '#818CF8', label: '淡紫' },
  { hex: '#F472B6', label: '樱粉' },
  { hex: '#34D399', label: '薄荷' },
  { hex: '#FBBF24', label: '暖阳' },
  { hex: '#F87171', label: '绯红' },
  { hex: '#FFFFFF', label: '纯白' },
];

const BRUSH_OPTIONS: Array<{ id: ToolKind; label: string; group: 'brush' | 'util' }> = [
  { id: 'pen', label: '钢笔', group: 'brush' },
  { id: 'pencil', label: '铅笔', group: 'brush' },
  { id: 'marker', label: '马克笔', group: 'brush' },
  { id: 'watercolor', label: '水彩笔', group: 'brush' },
  { id: 'crayon', label: '蜡笔', group: 'brush' },
  { id: 'spray', label: '喷枪', group: 'brush' },
  { id: 'glow', label: '霓虹笔', group: 'brush' },
  { id: 'eraser', label: '橡皮', group: 'util' },
  { id: 'bucket', label: '油漆桶', group: 'util' },
  { id: 'select', label: '框选', group: 'util' },
];

function hexToRgba(hex: string): [number, number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [0, 0, 0, 255];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255, 255];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [210, 12, Math.round(l * 100)];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [Math.round(h * 60), Math.round(s * 100), Math.round(l * 100)];
}

function hslStr(h: number, s: number, l: number, a = 1): string {
  const hh = ((Math.round(h) % 360) + 360) % 360;
  const ss = Math.max(0, Math.min(100, Math.round(s)));
  const ll = Math.max(0, Math.min(100, Math.round(l)));
  return `hsla(${hh}, ${ss}%, ${ll}%, ${a})`;
}

interface LinchuangPalette {
  hue: number;
  sat: number;
  light: number;
  isWarmYellow: boolean;
  isPinkRed: boolean;
  highlight: string;
  wash: string;
  accent: string;
  shadow: string;
  glint: string;
}

function deriveLinchuangPalette(baseHex: string): LinchuangPalette {
  const [r, g, b] = hexToRgba(baseHex);
  const [h, s, l] = rgbToHsl(r, g, b);
  const isMono = s < 14 || l > 92;
  const effectiveH = isMono ? 205 : h;
  const effectiveS = isMono ? 68 : Math.max(46, Math.min(86, s));
  const isWarmYellow = !isMono && h >= 24 && h <= 68;
  const isPinkRed = !isMono && (h >= 315 || h <= 23);

  return {
    hue: effectiveH,
    sat: effectiveS,
    light: l,
    isWarmYellow,
    isPinkRed,
    highlight: hslStr(effectiveH + 8, Math.min(90, effectiveS + 8), Math.min(88, Math.max(72, l + 22)), 0.88),
    wash: hslStr(effectiveH - 18, Math.max(42, effectiveS - 10), Math.min(82, Math.max(66, l + 16)), 0.34),
    accent: hslStr(effectiveH + 26, Math.min(88, effectiveS), Math.max(48, Math.min(72, l)), 0.78),
    shadow: hslStr(isWarmYellow ? 228 : effectiveH + 34, 48, 52, 0.3),
    glint: hslStr(isPinkRed ? 345 : isWarmYellow ? 46 : 198, 86, 86, 0.92),
  };
}

interface CanvasRegionSummary {
  hasInk: boolean;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  cx: number;
  cy: number;
  w: number;
  h: number;
  avgR: number;
  avgG: number;
  avgB: number;
}

function scanCanvasActiveRegion(canvas: HTMLCanvasElement, isBaseLayer: boolean): CanvasRegionSummary {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      hasInk: false,
      minX: CANVAS_W * 0.3,
      maxX: CANVAS_W * 0.7,
      minY: CANVAS_H * 0.3,
      maxY: CANVAS_H * 0.7,
      cx: CANVAS_W / 2,
      cy: CANVAS_H / 2,
      w: 120,
      h: 120,
      avgR: 56,
      avgG: 189,
      avgB: 248,
    };
  }
  const img = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H).data;
  let minX = CANVAS_W;
  let maxX = 0;
  let minY = CANVAS_H;
  let maxY = 0;
  let sumX = 0;
  let sumY = 0;
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let count = 0;

  for (let y = 4; y < CANVAS_H - 4; y += 4) {
    for (let x = 4; x < CANVAS_W - 4; x += 4) {
      const idx = (y * CANVAS_W + x) * 4;
      const r = img[idx];
      const g = img[idx + 1];
      const b = img[idx + 2];
      const a = img[idx + 3];
      const isPainted = isBaseLayer ? a > 12 && (r < 245 || g < 245 || b < 245) : a > 20;
      if (!isPainted) continue;
      count += 1;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      sumX += x;
      sumY += y;
      sumR += r;
      sumG += g;
      sumB += b;
    }
  }

  if (count < 4) {
    return {
      hasInk: false,
      minX: CANVAS_W * 0.32,
      maxX: CANVAS_W * 0.68,
      minY: CANVAS_H * 0.32,
      maxY: CANVAS_H * 0.68,
      cx: CANVAS_W / 2,
      cy: CANVAS_H / 2,
      w: 110,
      h: 110,
      avgR: 56,
      avgG: 189,
      avgB: 248,
    };
  }

  return {
    hasInk: true,
    minX,
    maxX,
    minY,
    maxY,
    cx: sumX / count,
    cy: sumY / count,
    w: Math.max(12, maxX - minX),
    h: Math.max(12, maxY - minY),
    avgR: Math.round(sumR / count),
    avgG: Math.round(sumG / count),
    avgB: Math.round(sumB / count),
  };
}

function clampCanvas(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

type LinchuangBrushStep = (ctx: CanvasRenderingContext2D) => void;

interface LinchuangResponsePlan {
  note: string;
  steps: LinchuangBrushStep[];
}

function buildLinchuangPlan(
  points: Array<{ x: number; y: number }>,
  baseColor: string,
  activeCanvas: HTMLCanvasElement,
  isBaseLayer: boolean,
  brushSize: number
): LinchuangResponsePlan {
  const pal = deriveLinchuangPalette(baseColor);
  const strokeW = Math.max(1.8, Math.min(6, brushSize * 0.45));

  // If invoked via "让林创添几笔" without a fresh stroke, inspect the actual canvas artwork
  if (points.length < 2) {
    const region = scanCanvasActiveRegion(activeCanvas, isBaseLayer);
    if (!region.hasInk) {
      const cx = CANVAS_W / 2;
      const cy = CANVAS_H / 2;
      return {
        note: '林创见画纸还空着，先替你起了几笔浅蓝天际线的微风底稿。',
        steps: [
          (ctx) => {
            ctx.save();
            ctx.strokeStyle = pal.wash;
            ctx.lineWidth = 5;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(cx - 90, cy + 28);
            ctx.quadraticCurveTo(cx - 20, cy + 8, cx + 88, cy + 24);
            ctx.stroke();
            ctx.restore();
          },
          (ctx) => {
            ctx.save();
            ctx.strokeStyle = pal.accent;
            ctx.lineWidth = 2.2;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(cx - 52, cy - 36);
            ctx.quadraticCurveTo(cx - 28, cy - 58, cx, cy - 38);
            ctx.quadraticCurveTo(cx + 28, cy - 54, cx + 52, cy - 34);
            ctx.stroke();
            ctx.restore();
          },
          (ctx) => {
            ctx.save();
            ctx.fillStyle = pal.highlight;
            ctx.beginPath();
            ctx.arc(cx + 68, cy - 48, 3.2, 0, Math.PI * 2);
            ctx.arc(cx - 72, cy - 22, 2.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          },
        ],
      };
    }

    const rHex = `#${[region.avgR, region.avgG, region.avgB]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')}`;
    const artPal = deriveLinchuangPalette(rHex);
    const { minX, maxX, minY, maxY, cx, cy, w, h } = region;

    if (w > h * 1.6) {
      return {
        note: '林创看着你画好的横向构图，在上下方补了淡淡的光影过渡。',
        steps: [
          (ctx) => {
            ctx.save();
            ctx.strokeStyle = artPal.wash;
            ctx.lineWidth = 6;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(clampCanvas(minX + 8, 16, CANVAS_W - 16), clampCanvas(minY - 10, 16, CANVAS_H - 16));
            ctx.quadraticCurveTo(cx, clampCanvas(minY - 20, 12, CANVAS_H - 12), clampCanvas(maxX - 8, 16, CANVAS_W - 16), clampCanvas(minY - 10, 16, CANVAS_H - 16));
            ctx.stroke();
            ctx.restore();
          },
          (ctx) => {
            ctx.save();
            ctx.strokeStyle = artPal.shadow;
            ctx.lineWidth = 3.5;
            ctx.lineCap = 'round';
            for (let i = 0; i < 3; i += 1) {
              const y = clampCanvas(maxY + 8 + i * 7, 16, CANVAS_H - 12);
              const inset = i * 16;
              ctx.beginPath();
              ctx.moveTo(clampCanvas(minX + inset, 14, CANVAS_W - 14), y);
              ctx.lineTo(clampCanvas(maxX - inset, 14, CANVAS_W - 14), y);
              ctx.stroke();
            }
            ctx.restore();
          },
        ],
      };
    }

    return {
      note: '林创端详了一下你画的主体，顺着轮廓右上角添了高光与底部投影。',
      steps: [
        (ctx) => {
          ctx.save();
          ctx.strokeStyle = artPal.highlight;
          ctx.lineWidth = 2.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(cx, cy, clampCanvas(Math.max(w, h) * 0.44, 18, 95), -Math.PI * 0.72, -Math.PI * 0.12);
          ctx.stroke();
          ctx.restore();
        },
        (ctx) => {
          ctx.save();
          ctx.fillStyle = artPal.shadow;
          ctx.beginPath();
          ctx.ellipse(
            cx,
            clampCanvas(maxY + 10, 20, CANVAS_H - 14),
            clampCanvas(w * 0.42, 18, 110),
            6,
            0,
            0,
            Math.PI * 2
          );
          ctx.fill();
          ctx.restore();
        },
        (ctx) => {
          ctx.save();
          ctx.fillStyle = artPal.glint;
          const sx = clampCanvas(maxX + 10, 20, CANVAS_W - 20);
          const sy = clampCanvas(minY + 8, 20, CANVAS_H - 20);
          ctx.beginPath();
          ctx.arc(sx, sy, 2.8, 0, Math.PI * 2);
          ctx.arc(sx - 10, sy - 10, 1.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        },
      ],
    };
  }

  let minX = CANVAS_W;
  let maxX = 0;
  let minY = CANVAS_H;
  let maxY = 0;
  let pathLen = 0;
  for (let i = 0; i < points.length; i += 1) {
    const p = points[i];
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
    if (i > 0) {
      pathLen += Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y);
    }
  }
  const w = Math.max(1, maxX - minX);
  const h = Math.max(1, maxY - minY);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const first = points[0];
  const last = points[points.length - 1];
  const closureDist = Math.hypot(last.x - first.x, last.y - first.y);
  const maxDim = Math.max(w, h);

  // Sample smoothed direction reversals & sharp angles
  const sampled: Array<{ x: number; y: number }> = [points[0]];
  for (let i = 1; i < points.length; i += 1) {
    const tail = sampled[sampled.length - 1];
    if (Math.hypot(points[i].x - tail.x, points[i].y - tail.y) >= 8 || i === points.length - 1) {
      sampled.push(points[i]);
    }
  }
  let xRev = 0;
  let yRev = 0;
  let sharpTurns = 0;
  let prevDx = 0;
  let prevDy = 0;
  for (let i = 1; i < sampled.length; i += 1) {
    const dx = sampled[i].x - sampled[i - 1].x;
    const dy = sampled[i].y - sampled[i - 1].y;
    if (i >= 2) {
      if ((dx > 2 && prevDx < -2) || (dx < -2 && prevDx > 2)) xRev += 1;
      if ((dy > 2 && prevDy < -2) || (dy < -2 && prevDy > 2)) yRev += 1;
      const len1 = Math.hypot(prevDx, prevDy);
      const len2 = Math.hypot(dx, dy);
      if (len1 > 4 && len2 > 4) {
        const dot = (prevDx * dx + prevDy * dy) / (len1 * len2);
        if (dot < 0.42) sharpTurns += 1;
      }
    }
    if (Math.abs(dx) > 1.5 || Math.abs(dy) > 1.5) {
      prevDx = dx;
      prevDy = dy;
    }
  }

  // 1. Small dot / dab cluster
  if (pathLen < 22 || (w < 15 && h < 15)) {
    const rBase = clampCanvas(Math.max(8, brushSize * 0.9), 7, 18);
    return {
      note: '林创看着你点下的那一小点，在周围悄悄缀了几片小花瓣与微光。',
      steps: [
        (ctx) => {
          ctx.save();
          ctx.strokeStyle = pal.wash;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(cx, cy, rBase * 1.15, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        },
        (ctx) => {
          ctx.save();
          ctx.fillStyle = pal.highlight;
          for (let k = 0; k < 4; k += 1) {
            const ang = (Math.PI * 2 * k) / 4 + 0.35;
            const px = clampCanvas(cx + Math.cos(ang) * rBase * 1.35, 10, CANVAS_W - 10);
            const py = clampCanvas(cy + Math.sin(ang) * rBase * 1.35, 10, CANVAS_H - 10);
            ctx.beginPath();
            ctx.ellipse(px, py, 4.2, 2.3, ang, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        },
        (ctx) => {
          ctx.save();
          ctx.fillStyle = pal.glint;
          ctx.beginPath();
          ctx.arc(clampCanvas(cx + rBase * 1.8, 8, CANVAS_W - 8), clampCanvas(cy - rBase * 1.2, 8, CANVAS_H - 8), 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        },
      ],
    };
  }

  // Check heart signature: closed curve where top middle has cleft and lower third narrows
  const isClosed = closureDist < maxDim * 0.48 && maxDim >= 22;
  if (isClosed && w >= 24 && h >= 24) {
    const topMidPts = points.filter(
      (p) => Math.abs(p.x - cx) < w * 0.16 && p.y < cy
    );
    const botPts = points.filter((p) => p.y > minY + h * 0.72);
    const topMidMinY = topMidPts.length > 0 ? Math.min(...topMidPts.map((p) => p.y)) : minY;
    const botSpan =
      botPts.length > 1
        ? Math.max(...botPts.map((p) => p.x)) - Math.min(...botPts.map((p) => p.x))
        : w;
    const looksLikeHeart = topMidMinY > minY + h * 0.12 && botSpan < w * 0.56;

    if (looksLikeHeart) {
      return {
        note: '林创看你在画心形，轻轻在左上弧添了一道柔光和小星点。',
        steps: [
          (ctx) => {
            ctx.save();
            ctx.strokeStyle = pal.wash;
            ctx.lineWidth = Math.max(4, strokeW * 1.6);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(cx - w * 0.42, cy - h * 0.05);
            ctx.quadraticCurveTo(cx - w * 0.46, minY - 6, cx - w * 0.12, minY + h * 0.08);
            ctx.stroke();
            ctx.restore();
          },
          (ctx) => {
            ctx.save();
            ctx.strokeStyle = pal.highlight;
            ctx.lineWidth = 2.4;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(cx - w * 0.22, minY + h * 0.28, Math.max(7, w * 0.14), Math.PI * 1.05, Math.PI * 1.65);
            ctx.stroke();
            ctx.restore();
          },
          (ctx) => {
            ctx.save();
            ctx.fillStyle = pal.glint;
            const sx = clampCanvas(maxX + 12, 12, CANVAS_W - 12);
            const sy = clampCanvas(minY + h * 0.2, 12, CANVAS_H - 12);
            ctx.beginPath();
            ctx.arc(sx, sy, 3, 0, Math.PI * 2);
            ctx.arc(sx + 8, sy - 9, 1.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          },
        ],
      };
    }

    // 2. Circle / Orb / Sun / Moon / Bubble
    const aspect = w / h;
    if (aspect >= 0.56 && aspect <= 1.72) {
      const r = Math.max(12, (w + h) * 0.25);
      const isSkyOrb = cy < CANVAS_H * 0.46 || pal.isWarmYellow;
      if (isSkyOrb) {
        return {
          note: '林创看你在画暖融融的圆轮，顺手在周围添了一圈微光。',
          steps: [
            (ctx) => {
              ctx.save();
              ctx.strokeStyle = pal.wash;
              ctx.lineWidth = Math.max(5, r * 0.22);
              ctx.beginPath();
              ctx.arc(cx, cy, r + 7, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            },
            (ctx) => {
              ctx.save();
              ctx.strokeStyle = pal.highlight;
              ctx.lineWidth = 2.2;
              ctx.lineCap = 'round';
              for (let k = 0; k < 8; k += 1) {
                const ang = (Math.PI * 2 * k) / 8 + 0.2;
                const r1 = r + 11;
                const r2 = r + 18 + (k % 2) * 5;
                ctx.beginPath();
                ctx.moveTo(clampCanvas(cx + Math.cos(ang) * r1, 6, CANVAS_W - 6), clampCanvas(cy + Math.sin(ang) * r1, 6, CANVAS_H - 6));
                ctx.lineTo(clampCanvas(cx + Math.cos(ang) * r2, 6, CANVAS_W - 6), clampCanvas(cy + Math.sin(ang) * r2, 6, CANVAS_H - 6));
                ctx.stroke();
              }
              ctx.restore();
            },
            (ctx) => {
              ctx.save();
              ctx.strokeStyle = pal.glint;
              ctx.lineWidth = 2.4;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.arc(cx, cy, Math.max(6, r * 0.68), -Math.PI * 0.8, -Math.PI * 0.28);
              ctx.stroke();
              ctx.restore();
            },
          ],
        };
      }

      return {
        note: '林创顺着你画的圆弧，在内侧勾了高光并在底部扫出淡淡投影。',
        steps: [
          (ctx) => {
            ctx.save();
            ctx.strokeStyle = pal.highlight;
            ctx.lineWidth = 2.6;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(cx, cy, Math.max(6, r * 0.72), -Math.PI * 0.85, -Math.PI * 0.35);
            ctx.stroke();
            ctx.restore();
          },
          (ctx) => {
            ctx.save();
            ctx.strokeStyle = pal.accent;
            ctx.lineWidth = 1.8;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(cx, cy, r + 4, Math.PI * 0.12, Math.PI * 0.45);
            ctx.stroke();
            ctx.restore();
          },
          (ctx) => {
            ctx.save();
            ctx.fillStyle = pal.shadow;
            ctx.beginPath();
            ctx.ellipse(
              cx + 4,
              clampCanvas(maxY + 8, 14, CANVAS_H - 12),
              clampCanvas(r * 0.82, 12, 88),
              5,
              0,
              0,
              Math.PI * 2
            );
            ctx.fill();
            ctx.restore();
          },
        ],
      };
    }
  }

  // 3. Vertical stem / trunk / drop trail
  if (h > w * 2.05 && h >= 34) {
    const topPt = points.reduce((best, p) => (p.y < best.y ? p : best), points[0]);
    const botPt = points.reduce((best, p) => (p.y > best.y ? p : best), points[0]);
    const midY = (minY + maxY) / 2;
    const petalColor = pal.isPinkRed || pal.isWarmYellow ? pal.highlight : hslStr(342, 78, 80, 0.85);
    const leafColor = hslStr(145, 55, 62, 0.72);
    return {
      note: '林创顺着你竖着画的线条，在顶端添了几片舒展的花叶与地面阴影。',
      steps: [
        (ctx) => {
          ctx.save();
          ctx.fillStyle = petalColor;
          for (let k = 0; k < 5; k += 1) {
            const ang = (Math.PI * 2 * k) / 5 - Math.PI / 2;
            const px = clampCanvas(topPt.x + Math.cos(ang) * 11, 10, CANVAS_W - 10);
            const py = clampCanvas(topPt.y - 2 + Math.sin(ang) * 10, 10, CANVAS_H - 10);
            ctx.beginPath();
            ctx.ellipse(px, py, 6.5, 4, ang, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = hslStr(45, 90, 74, 0.92);
          ctx.beginPath();
          ctx.arc(topPt.x, topPt.y - 2, 3.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        },
        (ctx) => {
          ctx.save();
          ctx.fillStyle = leafColor;
          ctx.beginPath();
          ctx.ellipse(clampCanvas(cx + 10, 10, CANVAS_W - 10), midY, 9, 3.8, -0.45, 0, Math.PI * 2);
          ctx.ellipse(clampCanvas(cx - 10, 10, CANVAS_W - 10), midY + 9, 8.5, 3.5, 0.45, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        },
        (ctx) => {
          ctx.save();
          ctx.fillStyle = pal.shadow;
          ctx.beginPath();
          ctx.ellipse(botPt.x, clampCanvas(botPt.y + 4, 10, CANVAS_H - 8), 16, 4, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        },
      ],
    };
  }

  // 4. Wide horizontal horizon / ground line
  if (w > h * 2.4 && w >= 46 && yRev < 2) {
    return {
      note: '林创沿着你拉出的长横线，在上下方铺了一层柔光过渡与倒影。',
      steps: [
        (ctx) => {
          ctx.save();
          ctx.strokeStyle = pal.wash;
          ctx.lineWidth = 7;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(clampCanvas(minX + 6, 10, CANVAS_W - 10), clampCanvas(cy - 7, 10, CANVAS_H - 10));
          ctx.lineTo(clampCanvas(maxX - 6, 10, CANVAS_W - 10), clampCanvas(cy - 7, 10, CANVAS_H - 10));
          ctx.stroke();
          ctx.restore();
        },
        (ctx) => {
          ctx.save();
          ctx.strokeStyle = pal.accent;
          ctx.lineWidth = 2;
          ctx.lineCap = 'round';
          const span = Math.max(24, w * 0.28);
          ctx.beginPath();
          ctx.moveTo(clampCanvas(cx - span, 10, CANVAS_W - 10), clampCanvas(cy + 9, 10, CANVAS_H - 10));
          ctx.lineTo(clampCanvas(cx + span * 0.4, 10, CANVAS_W - 10), clampCanvas(cy + 9, 10, CANVAS_H - 10));
          ctx.moveTo(clampCanvas(cx - span * 0.5, 10, CANVAS_W - 10), clampCanvas(cy + 16, 10, CANVAS_H - 10));
          ctx.lineTo(clampCanvas(cx + span * 0.7, 10, CANVAS_W - 10), clampCanvas(cy + 16, 10, CANVAS_H - 10));
          ctx.stroke();
          ctx.restore();
        },
      ],
    };
  }

  // 5. Wave / oscillating curve (clouds above OR ripples below)
  if ((xRev >= 2 || yRev >= 2) && maxDim >= 34) {
    const upperHalf = cy < CANVAS_H * 0.48;
    if (upperHalf) {
      return {
        note: '林创看画布上方起伏的线条像云朵，顺势在上面勾了几缕飘云与风痕。',
        steps: [
          (ctx) => {
            ctx.save();
            ctx.strokeStyle = pal.wash;
            ctx.lineWidth = 5.5;
            ctx.lineCap = 'round';
            ctx.beginPath();
            sampled.forEach((pt, idx) => {
              const py = clampCanvas(pt.y - 8, 8, CANVAS_H - 8);
              if (idx === 0) ctx.moveTo(pt.x, py);
              else ctx.lineTo(pt.x, py);
            });
            ctx.stroke();
            ctx.restore();
          },
          (ctx) => {
            ctx.save();
            ctx.strokeStyle = pal.highlight;
            ctx.lineWidth = 2;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(clampCanvas(minX + w * 0.15, 10, CANVAS_W - 10), clampCanvas(minY - 12, 10, CANVAS_H - 10));
            ctx.quadraticCurveTo(cx, clampCanvas(minY - 22, 10, CANVAS_H - 10), clampCanvas(maxX - w * 0.1, 10, CANVAS_W - 10), clampCanvas(minY - 10, 10, CANVAS_H - 10));
            ctx.stroke();
            ctx.restore();
          },
        ],
      };
    }

    return {
      note: '林创顺着你的波浪线条，在下方跟着添了几道错落的水波纹。',
      steps: [
        (ctx) => {
          ctx.save();
          ctx.strokeStyle = pal.accent;
          ctx.lineWidth = 2.1;
          ctx.lineCap = 'round';
          ctx.beginPath();
          sampled.forEach((pt, idx) => {
            const py = clampCanvas(pt.y + 10, 8, CANVAS_H - 8);
            if (idx === 0) ctx.moveTo(pt.x, py);
            else ctx.lineTo(pt.x, py);
          });
          ctx.stroke();
          ctx.restore();
        },
        (ctx) => {
          ctx.save();
          ctx.strokeStyle = pal.wash;
          ctx.lineWidth = 3.2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          sampled.forEach((pt, idx) => {
            const py = clampCanvas(pt.y + 19, 8, CANVAS_H - 8);
            if (idx === 0) ctx.moveTo(pt.x + 6, py);
            else ctx.lineTo(pt.x + 6, py);
          });
          ctx.stroke();
          ctx.restore();
        },
      ],
    };
  }

  // 6. Angular ridge / mountain / roof / star corners
  if (sharpTurns >= 1 && w >= 24 && h >= 22) {
    const peak = points.reduce((best, p) => (p.y < best.y ? p : best), points[0]);
    return {
      note: '林创沿着你画的折角棱线，在右侧扫了一层冷调暗面，并在山尖点了一点亮光。',
      steps: [
        (ctx) => {
          ctx.save();
          ctx.fillStyle = pal.shadow;
          ctx.beginPath();
          ctx.moveTo(peak.x, peak.y);
          ctx.lineTo(clampCanvas(maxX, 8, CANVAS_W - 8), clampCanvas(maxY, 8, CANVAS_H - 8));
          ctx.lineTo(clampCanvas(peak.x + w * 0.08, 8, CANVAS_W - 8), clampCanvas(maxY, 8, CANVAS_H - 8));
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        },
        (ctx) => {
          ctx.save();
          ctx.strokeStyle = pal.highlight;
          ctx.lineWidth = 2.2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(clampCanvas(minX + 4, 8, CANVAS_W - 8), clampCanvas(maxY - 6, 8, CANVAS_H - 8));
          ctx.lineTo(peak.x, clampCanvas(peak.y - 3, 8, CANVAS_H - 8));
          ctx.stroke();
          ctx.restore();
        },
        (ctx) => {
          ctx.save();
          ctx.fillStyle = pal.glint;
          ctx.beginPath();
          ctx.arc(peak.x, clampCanvas(peak.y - 9, 8, CANVAS_H - 8), 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        },
      ],
    };
  }

  // 7. General curved/expressive freehand stroke -> follow the exact stroke contour with normals
  const normalOffsetPoints = (dist: number) =>
    sampled.map((p, idx) => {
      const prev = sampled[Math.max(0, idx - 1)];
      const next = sampled[Math.min(sampled.length - 1, idx + 1)];
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      const nx = -dy / len;
      const ny = dx / len;
      return {
        x: clampCanvas(p.x + nx * dist, 4, CANVAS_W - 4),
        y: clampCanvas(p.y + ny * dist, 4, CANVAS_H - 4),
      };
    });

  const washCurve = normalOffsetPoints(Math.max(6, brushSize * 0.75));
  const highlightCurve = normalOffsetPoints(-Math.max(5, brushSize * 0.55));
  const tailPt = sampled[sampled.length - 1];

  return {
    note: '林创顺着你的行笔弧度，紧贴着线条扫了一道半透明渲染与亮边。',
    steps: [
      (ctx) => {
        ctx.save();
        ctx.strokeStyle = pal.wash;
        ctx.lineWidth = Math.max(4.5, strokeW * 1.9);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        washCurve.forEach((p, idx) => {
          if (idx === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();
        ctx.restore();
      },
      (ctx) => {
        ctx.save();
        ctx.strokeStyle = pal.highlight;
        ctx.lineWidth = Math.max(1.8, strokeW * 0.75);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        highlightCurve.forEach((p, idx) => {
          if (idx === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();
        ctx.restore();
      },
      (ctx) => {
        ctx.save();
        ctx.fillStyle = pal.glint;
        ctx.beginPath();
        ctx.arc(clampCanvas(tailPt.x + 8, 8, CANVAS_W - 8), clampCanvas(tailPt.y - 6, 8, CANVAS_H - 8), 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      },
    ],
  };
}

function createLayerCanvas(fillWhite: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = CANVAS_W;
  c.height = CANVAS_H;
  if (fillWhite) {
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }
  }
  return c;
}

export const DrawingCanvasModal: React.FC<DrawingCanvasModalProps> = ({
  isOpen,
  onClose,
  characterName,
  onSendDrawingToLinchuang,
}) => {
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasBoxRef = useRef<HTMLDivElement | null>(null);

  const layersRef = useRef<LayerItem[]>([]);
  const [layerMetas, setLayerMetas] = useState<Array<{ id: string; name: string; visible: boolean }>>([]);
  const [activeLayerId, setActiveLayerId] = useState<string>('layer_1');
  const activeLayerIdRef = useRef<string>('layer_1');

  const [tool, setTool] = useState<ToolKind>('pen');
  const [brushColor, setBrushColor] = useState<string>('#38BDF8');
  const [brushSize, setBrushSize] = useState<number>(6);
  const [coDrawEnabled, setCoDrawEnabled] = useState<boolean>(true);
  const [coDrawnCount, setCoDrawnCount] = useState<number>(0);
  const [usedColors, setUsedColors] = useState<string[]>(['#38BDF8']);
  const [linchuangNote, setLinchuangNote] = useState<string>(
    '支持多图层、油漆桶、拖色填层、框选与两指轻点撤回'
  );
  const [selectionRect, setSelectionRect] = useState<SelectionRect | null>(null);
  const [isDragOverCanvas, setIsDragOverCanvas] = useState<boolean>(false);
  const [touchDragColor, setTouchDragColor] = useState<{
    hex: string;
    x: number;
    y: number;
  } | null>(null);
  const [undoCount, setUndoCount] = useState<number>(0);

  const isDrawingRef = useRef<boolean>(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const currentStrokePointsRef = useRef<Array<{ x: number; y: number }>>([]);
  const undoStackRef = useRef<LayerSnapshot[]>([]);
  const preStrokeSnapshotRef = useRef<LayerSnapshot | null>(null);
  const coDrawTimerRef = useRef<number | null>(null);
  const coDrawStepTimersRef = useRef<number[]>([]);

  // Selection move / draw state
  const selectionModeRef = useRef<'none' | 'creating' | 'moving'>('none');
  const selectionStartRef = useRef<{ x: number; y: number } | null>(null);
  const floatingSelectionCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const selectionMoveOriginRef = useRef<{
    pointerX: number;
    pointerY: number;
    rectX: number;
    rectY: number;
  } | null>(null);

  // Two-finger tap gesture tracking
  const twoFingerRef = useRef<{
    active: boolean;
    startAt: number;
    maxTouches: number;
    moved: boolean;
    starts: Record<number, { x: number; y: number }>;
  }>({
    active: false,
    startAt: 0,
    maxTouches: 0,
    moved: false,
    starts: {},
  });

  const syncLayerMetas = useCallback((nextActiveId?: string) => {
    setLayerMetas(
      layersRef.current.map((l) => ({
        id: l.id,
        name: l.name,
        visible: l.visible,
      }))
    );
    if (nextActiveId) {
      activeLayerIdRef.current = nextActiveId;
      setActiveLayerId(nextActiveId);
    }
  }, []);

  const renderComposite = useCallback(
    (overrideSelection?: SelectionRect | null) => {
      const display = displayCanvasRef.current;
      const dCtx = display?.getContext('2d');
      if (!display || !dCtx) return;

      dCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);
      // Light checkerboard hint if base layer is hidden
      dCtx.fillStyle = '#F8FAFC';
      dCtx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      const sel = overrideSelection !== undefined ? overrideSelection : selectionRect;

      for (const layer of layersRef.current) {
        if (!layer.visible) continue;
        dCtx.drawImage(layer.canvas, 0, 0);
        if (
          layer.id === activeLayerIdRef.current &&
          floatingSelectionCanvasRef.current &&
          sel
        ) {
          dCtx.drawImage(floatingSelectionCanvasRef.current, sel.x, sel.y);
        }
      }

      if (sel && sel.w > 2 && sel.h > 2) {
        dCtx.save();
        dCtx.strokeStyle = '#0284C7';
        dCtx.lineWidth = 1.8;
        dCtx.setLineDash([6, 4]);
        dCtx.strokeRect(sel.x, sel.y, sel.w, sel.h);
        dCtx.strokeStyle = 'rgba(255,255,255,0.85)';
        dCtx.lineDashOffset = 5;
        dCtx.strokeRect(sel.x, sel.y, sel.w, sel.h);
        dCtx.restore();
      }
    },
    [selectionRect]
  );

  const captureSnapshot = useCallback((): LayerSnapshot | null => {
    if (layersRef.current.length === 0) return null;
    try {
      return {
        activeLayerId: activeLayerIdRef.current,
        layers: layersRef.current.map((l) => {
          const ctx = l.canvas.getContext('2d');
          const img = ctx
            ? ctx.getImageData(0, 0, CANVAS_W, CANVAS_H)
            : new ImageData(CANVAS_W, CANVAS_H);
          return {
            id: l.id,
            name: l.name,
            visible: l.visible,
            imageData: img,
          };
        }),
      };
    } catch {
      return null;
    }
  }, []);

  const pushSnapshot = useCallback((snap: LayerSnapshot | null) => {
    if (!snap) return;
    undoStackRef.current = [...undoStackRef.current.slice(-19), snap];
    setUndoCount(undoStackRef.current.length);
  }, []);

  const commitFloatingSelection = useCallback(() => {
    const floatC = floatingSelectionCanvasRef.current;
    if (!floatC || !selectionRect) return;
    const active = layersRef.current.find((l) => l.id === activeLayerIdRef.current);
    const ctx = active?.canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(floatC, selectionRect.x, selectionRect.y);
    }
    floatingSelectionCanvasRef.current = null;
  }, [selectionRect]);

  const clearCoDrawTimers = useCallback(() => {
    if (coDrawTimerRef.current) {
      window.clearTimeout(coDrawTimerRef.current);
      coDrawTimerRef.current = null;
    }
    if (coDrawStepTimersRef.current.length > 0) {
      coDrawStepTimersRef.current.forEach((id) => window.clearTimeout(id));
      coDrawStepTimersRef.current = [];
    }
  }, []);

  const initFreshCanvas = useCallback(
    (recordUndo = false) => {
      clearCoDrawTimers();
      if (recordUndo) {
        commitFloatingSelection();
        pushSnapshot(captureSnapshot());
      } else {
        undoStackRef.current = [];
        setUndoCount(0);
      }
      floatingSelectionCanvasRef.current = null;
      setSelectionRect(null);

      const base: LayerItem = {
        id: 'layer_1',
        name: '底图',
        visible: true,
        canvas: createLayerCanvas(true),
      };
      layersRef.current = [base];
      syncLayerMetas('layer_1');
      if (!recordUndo) {
        setCoDrawnCount(0);
        setLinchuangNote('画布已备好 · 支持多图层、油漆桶、拖色填满与两指撤回');
      } else {
        setLinchuangNote('已一键清空画布，可以重新起笔了。');
      }
      window.requestAnimationFrame(() => renderComposite(null));
    },
    [captureSnapshot, clearCoDrawTimers, commitFloatingSelection, pushSnapshot, renderComposite, syncLayerMetas]
  );

  useEffect(() => {
    if (!isOpen) {
      clearCoDrawTimers();
      return;
    }
    const raf = window.requestAnimationFrame(() => {
      initFreshCanvas(false);
    });
    return () => {
      window.cancelAnimationFrame(raf);
      clearCoDrawTimers();
    };
  }, [isOpen, initFreshCanvas, clearCoDrawTimers]);

  useEffect(() => {
    renderComposite();
  }, [renderComposite, selectionRect, layerMetas, activeLayerId]);

  const handleUndo = useCallback(() => {
    clearCoDrawTimers();
    const stack = undoStackRef.current;
    if (stack.length === 0) return;
    const prev = stack[stack.length - 1];
    undoStackRef.current = stack.slice(0, -1);
    setUndoCount(undoStackRef.current.length);

    floatingSelectionCanvasRef.current = null;
    setSelectionRect(null);

    layersRef.current = prev.layers.map((snapLayer) => {
      const c = createLayerCanvas(false);
      const ctx = c.getContext('2d');
      if (ctx) ctx.putImageData(snapLayer.imageData, 0, 0);
      return {
        id: snapLayer.id,
        name: snapLayer.name,
        visible: snapLayer.visible,
        canvas: c,
      };
    });
    syncLayerMetas(prev.activeLayerId);
    setLinchuangNote('已返回上一步');
    window.requestAnimationFrame(() => renderComposite(null));
  }, [clearCoDrawTimers, renderComposite, syncLayerMetas]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, handleUndo]);

  const getActiveLayer = (): LayerItem | undefined =>
    layersRef.current.find((l) => l.id === activeLayerIdRef.current) || layersRef.current[0];

  const getCanvasPoint = (clientX: number, clientY: number) => {
    const canvas = displayCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(CANVAS_W, ((clientX - rect.left) / Math.max(1, rect.width)) * CANVAS_W)),
      y: Math.max(0, Math.min(CANVAS_H, ((clientY - rect.top) / Math.max(1, rect.height)) * CANVAS_H)),
    };
  };

  const floodFillActiveLayer = (startX: number, startY: number, hexColor: string) => {
    const layer = getActiveLayer();
    const ctx = layer?.canvas.getContext('2d');
    if (!layer || !ctx) return;

    const sx = Math.floor(Math.max(0, Math.min(CANVAS_W - 1, startX)));
    const sy = Math.floor(Math.max(0, Math.min(CANVAS_H - 1, startY)));

    const imgData = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
    const data = imgData.data;
    const startIdx = (sy * CANVAS_W + sx) * 4;
    const targetR = data[startIdx];
    const targetG = data[startIdx + 1];
    const targetB = data[startIdx + 2];
    const targetA = data[startIdx + 3];

    const [fillR, fillG, fillB, fillA] = hexToRgba(hexColor);
    if (
      Math.abs(targetR - fillR) <= 4 &&
      Math.abs(targetG - fillG) <= 4 &&
      Math.abs(targetB - fillB) <= 4 &&
      Math.abs(targetA - fillA) <= 4
    ) {
      return;
    }

    pushSnapshot(captureSnapshot());
    setUsedColors((prev) => (prev.includes(hexColor) ? prev : [...prev.slice(-7), hexColor]));

    const tolerance = 34;
    const visited = new Uint8Array(CANVAS_W * CANVAS_H);
    const stack: number[] = [sx, sy];

    const matches = (pixelPos: number) => {
      const idx = pixelPos * 4;
      const dr = Math.abs(data[idx] - targetR);
      const dg = Math.abs(data[idx + 1] - targetG);
      const db = Math.abs(data[idx + 2] - targetB);
      const da = Math.abs(data[idx + 3] - targetA);
      return dr <= tolerance && dg <= tolerance && db <= tolerance && da <= tolerance;
    };

    while (stack.length > 0) {
      const y = stack.pop()!;
      const x = stack.pop()!;
      let lx = x;
      while (lx >= 0 && !visited[y * CANVAS_W + lx] && matches(y * CANVAS_W + lx)) {
        lx -= 1;
      }
      lx += 1;
      let rx = x;
      while (rx < CANVAS_W && !visited[y * CANVAS_W + rx] && matches(y * CANVAS_W + rx)) {
        rx += 1;
      }
      rx -= 1;

      let spanAbove = false;
      let spanBelow = false;
      for (let cx = lx; cx <= rx; cx += 1) {
        const p = y * CANVAS_W + cx;
        visited[p] = 1;
        const idx = p * 4;
        data[idx] = fillR;
        data[idx + 1] = fillG;
        data[idx + 2] = fillB;
        data[idx + 3] = fillA;

        if (y > 0) {
          const up = (y - 1) * CANVAS_W + cx;
          const upMatch = !visited[up] && matches(up);
          if (!spanAbove && upMatch) {
            stack.push(cx, y - 1);
            spanAbove = true;
          } else if (spanAbove && !upMatch) {
            spanAbove = false;
          }
        }
        if (y < CANVAS_H - 1) {
          const down = (y + 1) * CANVAS_W + cx;
          const downMatch = !visited[down] && matches(down);
          if (!spanBelow && downMatch) {
            stack.push(cx, y + 1);
            spanBelow = true;
          } else if (spanBelow && !downMatch) {
            spanBelow = false;
          }
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
    renderComposite();
    setLinchuangNote('油漆桶已填色当前图层。');
  };

  const fillWholeActiveLayer = useCallback(
    (hexColor: string) => {
      const layer = getActiveLayer();
      const ctx = layer?.canvas.getContext('2d');
      if (!layer || !ctx) return;

      commitFloatingSelection();
      setSelectionRect(null);
      pushSnapshot(captureSnapshot());

      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = hexColor;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.restore();

      setBrushColor(hexColor);
      setUsedColors((prev) => (prev.includes(hexColor) ? prev : [...prev.slice(-7), hexColor]));
      setLinchuangNote(`已将颜色拖入并填满「${layer.name}」。`);
      renderComposite(null);
    },
    [captureSnapshot, commitFloatingSelection, pushSnapshot, renderComposite]
  );

  const handleAddLayer = () => {
    if (layersRef.current.length >= 6) {
      setLinchuangNote('最多可新建 6 个图层。');
      return;
    }
    commitFloatingSelection();
    setSelectionRect(null);
    pushSnapshot(captureSnapshot());

    const nextIdx = layersRef.current.length + 1;
    const newId = `layer_${Date.now()}_${nextIdx}`;
    layersRef.current = [
      ...layersRef.current,
      {
        id: newId,
        name: `图层 ${nextIdx}`,
        visible: true,
        canvas: createLayerCanvas(false),
      },
    ];
    syncLayerMetas(newId);
    setLinchuangNote(`已新增「图层 ${nextIdx}」，现在画的笔触不会弄乱底层。`);
    renderComposite(null);
  };

  const handleToggleLayerVisibility = (id: string) => {
    layersRef.current = layersRef.current.map((l) =>
      l.id === id ? { ...l, visible: !l.visible } : l
    );
    syncLayerMetas();
    renderComposite();
  };

  const handleDeleteLayer = (id: string) => {
    if (layersRef.current.length <= 1) return;
    commitFloatingSelection();
    setSelectionRect(null);
    pushSnapshot(captureSnapshot());
    layersRef.current = layersRef.current.filter((l) => l.id !== id);
    const nextActive =
      activeLayerIdRef.current === id
        ? layersRef.current[layersRef.current.length - 1].id
        : activeLayerIdRef.current;
    syncLayerMetas(nextActive);
    setLinchuangNote('已删除图层。');
    renderComposite(null);
  };

  const drawBrushSegment = (
    ctx: CanvasRenderingContext2D,
    from: { x: number; y: number },
    to: { x: number; y: number },
    activeTool: ToolKind,
    color: string,
    size: number,
    isBaseLayer: boolean
  ) => {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (activeTool === 'eraser') {
      if (isBaseLayer) {
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = '#FFFFFF';
      } else {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.strokeStyle = 'rgba(0,0,0,1)';
      }
      ctx.lineWidth = Math.max(4, size * 1.6);
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (activeTool === 'pen') {
      ctx.strokeStyle = color;
      ctx.lineWidth = size;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
    } else if (activeTool === 'pencil') {
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = Math.max(1, size * 0.55);
      for (let i = 0; i < 2; i += 1) {
        const jx = (Math.random() - 0.5) * 1.4;
        const jy = (Math.random() - 0.5) * 1.4;
        ctx.beginPath();
        ctx.moveTo(from.x + jx, from.y + jy);
        ctx.lineTo(to.x + jx, to.y + jy);
        ctx.stroke();
      }
    } else if (activeTool === 'marker') {
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.32;
      ctx.lineCap = 'square';
      ctx.lineWidth = Math.max(8, size * 2.1);
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
    } else if (activeTool === 'watercolor') {
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.14;
      ctx.shadowColor = color;
      ctx.shadowBlur = Math.max(4, size * 0.9);
      ctx.lineWidth = Math.max(6, size * 1.85);
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = Math.max(3, size * 0.95);
      ctx.stroke();
    } else if (activeTool === 'crayon') {
      ctx.fillStyle = color;
      const dist = Math.hypot(to.x - from.x, to.y - from.y);
      const steps = Math.max(1, Math.ceil(dist / 2));
      const radius = Math.max(2, size * 0.7);
      for (let s = 0; s <= steps; s += 1) {
        const t = s / steps;
        const px = from.x + (to.x - from.x) * t;
        const py = from.y + (to.y - from.y) * t;
        for (let g = 0; g < 6; g += 1) {
          const rx = px + (Math.random() - 0.5) * radius * 2;
          const ry = py + (Math.random() - 0.5) * radius * 2;
          ctx.globalAlpha = 0.3 + Math.random() * 0.45;
          ctx.fillRect(rx, ry, Math.max(1.5, size * 0.22), Math.max(1.5, size * 0.22));
        }
      }
    } else if (activeTool === 'spray') {
      ctx.fillStyle = color;
      const radius = Math.max(8, size * 1.9);
      const count = Math.max(14, Math.round(size * 2.4));
      for (let i = 0; i < count; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * radius;
        const px = to.x + Math.cos(angle) * r;
        const py = to.y + Math.sin(angle) * r;
        ctx.globalAlpha = 0.22 + Math.random() * 0.48;
        ctx.fillRect(px, py, 1.8, 1.8);
      }
    } else if (activeTool === 'glow') {
      ctx.strokeStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = Math.max(8, size * 1.8);
      ctx.lineWidth = Math.max(2, size * 0.9);
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.shadowBlur = 0;
      ctx.lineWidth = Math.max(1, size * 0.32);
      ctx.stroke();
    }

    ctx.restore();
  };

  const drawLinchuangFollowStroke = (
    strokePoints: Array<{ x: number; y: number }>,
    strokeColorUsed: string,
    strokeSizeUsed: number
  ) => {
    const layer = getActiveLayer();
    const ctx = layer?.canvas.getContext('2d');
    if (!layer || !ctx) return;

    clearCoDrawTimers();
    const isBaseLayer = layersRef.current[0]?.id === layer.id;
    const plan = buildLinchuangPlan(
      strokePoints,
      strokeColorUsed,
      layer.canvas,
      isBaseLayer,
      strokeSizeUsed
    );
    if (plan.steps.length === 0) return;

    pushSnapshot(captureSnapshot());
    setLinchuangNote(plan.note);
    setCoDrawnCount((n) => n + 1);

    plan.steps.forEach((stepFn, idx) => {
      const tId = window.setTimeout(() => {
        const curLayer = getActiveLayer();
        const curCtx = curLayer?.canvas.getContext('2d');
        if (!curCtx) return;
        stepFn(curCtx);
        renderComposite();
      }, idx * 145);
      coDrawStepTimersRef.current.push(tId);
    });
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length === 2) {
      // Cancel any accidental 1-finger stroke that started just milliseconds earlier
      if (isDrawingRef.current && preStrokeSnapshotRef.current) {
        const snap = preStrokeSnapshotRef.current;
        layersRef.current = snap.layers.map((sl) => {
          const c = createLayerCanvas(false);
          const ctx = c.getContext('2d');
          if (ctx) ctx.putImageData(sl.imageData, 0, 0);
          return { id: sl.id, name: sl.name, visible: sl.visible, canvas: c };
        });
        preStrokeSnapshotRef.current = null;
        isDrawingRef.current = false;
        lastPointRef.current = null;
        renderComposite();
      }
      const starts: Record<number, { x: number; y: number }> = {};
      Array.from(e.touches).forEach((t) => {
        starts[t.identifier] = { x: t.clientX, y: t.clientY };
      });
      twoFingerRef.current = {
        active: true,
        startAt: Date.now(),
        maxTouches: 2,
        moved: false,
        starts,
      };
    } else if (e.touches.length > 2) {
      twoFingerRef.current.maxTouches = e.touches.length;
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (!twoFingerRef.current.active) return;
    for (const t of Array.from(e.touches)) {
      const origin = twoFingerRef.current.starts[t.identifier];
      if (origin && Math.hypot(t.clientX - origin.x, t.clientY - origin.y) > 22) {
        twoFingerRef.current.moved = true;
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (!twoFingerRef.current.active) return;
    if (e.touches.length === 0) {
      const elapsed = Date.now() - twoFingerRef.current.startAt;
      const shouldUndo =
        twoFingerRef.current.maxTouches === 2 && !twoFingerRef.current.moved && elapsed < 480;
      twoFingerRef.current.active = false;
      if (shouldUndo) {
        handleUndo();
      }
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (twoFingerRef.current.active) return;
    const layer = getActiveLayer();
    const ctx = layer?.canvas.getContext('2d');
    if (!layer || !ctx) return;

    const pt = getCanvasPoint(e.clientX, e.clientY);

    if (tool === 'bucket') {
      commitFloatingSelection();
      setSelectionRect(null);
      floodFillActiveLayer(pt.x, pt.y, brushColor);
      return;
    }

    if (tool === 'select') {
      const sel = selectionRect;
      const isInsideExisting =
        sel &&
        sel.w > 4 &&
        sel.h > 4 &&
        pt.x >= sel.x &&
        pt.x <= sel.x + sel.w &&
        pt.y >= sel.y &&
        pt.y <= sel.y + sel.h;

      if (isInsideExisting && sel) {
        if (!floatingSelectionCanvasRef.current) {
          pushSnapshot(captureSnapshot());
          const floatC = document.createElement('canvas');
          floatC.width = Math.max(1, Math.round(sel.w));
          floatC.height = Math.max(1, Math.round(sel.h));
          const fCtx = floatC.getContext('2d');
          if (fCtx) {
            fCtx.drawImage(
              layer.canvas,
              sel.x,
              sel.y,
              sel.w,
              sel.h,
              0,
              0,
              floatC.width,
              floatC.height
            );
          }
          const isBase = layersRef.current[0]?.id === layer.id;
          ctx.save();
          if (isBase) {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(sel.x, sel.y, sel.w, sel.h);
          } else {
            ctx.clearRect(sel.x, sel.y, sel.w, sel.h);
          }
          ctx.restore();
          floatingSelectionCanvasRef.current = floatC;
        }
        selectionModeRef.current = 'moving';
        selectionMoveOriginRef.current = {
          pointerX: pt.x,
          pointerY: pt.y,
          rectX: sel.x,
          rectY: sel.y,
        };
      } else {
        commitFloatingSelection();
        selectionModeRef.current = 'creating';
        selectionStartRef.current = pt;
        setSelectionRect({ x: pt.x, y: pt.y, w: 0, h: 0 });
      }
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      return;
    }

    // Brush / eraser stroke
    clearCoDrawTimers();
    commitFloatingSelection();
    if (selectionRect) setSelectionRect(null);

    preStrokeSnapshotRef.current = captureSnapshot();
    isDrawingRef.current = true;
    lastPointRef.current = pt;
    currentStrokePointsRef.current = [pt];

    if (tool !== 'eraser') {
      setUsedColors((prev) => (prev.includes(brushColor) ? prev : [...prev.slice(-7), brushColor]));
    }

    const isBaseLayer = layersRef.current[0]?.id === layer.id;
    drawBrushSegment(ctx, pt, pt, tool, brushColor, brushSize, isBaseLayer);
    renderComposite();

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (twoFingerRef.current.active) return;
    const pt = getCanvasPoint(e.clientX, e.clientY);

    if (tool === 'select') {
      if (selectionModeRef.current === 'creating' && selectionStartRef.current) {
        const s = selectionStartRef.current;
        const nextRect: SelectionRect = {
          x: Math.min(s.x, pt.x),
          y: Math.min(s.y, pt.y),
          w: Math.abs(pt.x - s.x),
          h: Math.abs(pt.y - s.y),
        };
        setSelectionRect(nextRect);
        renderComposite(nextRect);
      } else if (
        selectionModeRef.current === 'moving' &&
        selectionMoveOriginRef.current &&
        selectionRect
      ) {
        const orig = selectionMoveOriginRef.current;
        const nextRect: SelectionRect = {
          ...selectionRect,
          x: orig.rectX + (pt.x - orig.pointerX),
          y: orig.rectY + (pt.y - orig.pointerY),
        };
        setSelectionRect(nextRect);
        renderComposite(nextRect);
      }
      return;
    }

    if (!isDrawingRef.current) return;
    const layer = getActiveLayer();
    const ctx = layer?.canvas.getContext('2d');
    const prevPt = lastPointRef.current;
    if (!layer || !ctx || !prevPt) return;

    const isBaseLayer = layersRef.current[0]?.id === layer.id;
    drawBrushSegment(ctx, prevPt, pt, tool, brushColor, brushSize, isBaseLayer);
    lastPointRef.current = pt;
    const prevRecorded = currentStrokePointsRef.current[currentStrokePointsRef.current.length - 1];
    if (!prevRecorded || Math.hypot(pt.x - prevRecorded.x, pt.y - prevRecorded.y) >= 3) {
      currentStrokePointsRef.current.push(pt);
    }
    renderComposite();
  };

  const handlePointerUp = () => {
    if (tool === 'select') {
      if (selectionModeRef.current === 'creating') {
        selectionModeRef.current = 'none';
        if (selectionRect && (selectionRect.w < 6 || selectionRect.h < 6)) {
          setSelectionRect(null);
          renderComposite(null);
        } else if (selectionRect) {
          setLinchuangNote('已框选区域 · 可拖动框内移动，或点下方填充/清空选区');
        }
      } else if (selectionModeRef.current === 'moving') {
        selectionModeRef.current = 'none';
      }
      return;
    }

    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    const strokePoints = currentStrokePointsRef.current.slice();
    currentStrokePointsRef.current = [];

    if (preStrokeSnapshotRef.current) {
      pushSnapshot(preStrokeSnapshotRef.current);
      preStrokeSnapshotRef.current = null;
    }

    if (coDrawEnabled && tool !== 'eraser') {
      clearCoDrawTimers();
      const colorSnapshot = brushColor;
      const sizeSnapshot = brushSize;
      coDrawTimerRef.current = window.setTimeout(() => {
        drawLinchuangFollowStroke(strokePoints, colorSnapshot, sizeSnapshot);
        coDrawTimerRef.current = null;
      }, 360);
    }
  };

  const handleFillSelection = () => {
    if (!selectionRect) return;
    const layer = getActiveLayer();
    const ctx = layer?.canvas.getContext('2d');
    if (!layer || !ctx) return;
    commitFloatingSelection();
    pushSnapshot(captureSnapshot());
    ctx.save();
    ctx.fillStyle = brushColor;
    ctx.fillRect(selectionRect.x, selectionRect.y, selectionRect.w, selectionRect.h);
    ctx.restore();
    setUsedColors((prev) => (prev.includes(brushColor) ? prev : [...prev.slice(-7), brushColor]));
    setLinchuangNote('已填充选区颜色。');
    renderComposite();
  };

  const handleClearSelection = () => {
    if (!selectionRect) return;
    const layer = getActiveLayer();
    const ctx = layer?.canvas.getContext('2d');
    if (!layer || !ctx) return;
    floatingSelectionCanvasRef.current = null;
    pushSnapshot(captureSnapshot());
    const isBase = layersRef.current[0]?.id === layer.id;
    ctx.save();
    if (isBase) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(selectionRect.x, selectionRect.y, selectionRect.w, selectionRect.h);
    } else {
      ctx.clearRect(selectionRect.x, selectionRect.y, selectionRect.w, selectionRect.h);
    }
    ctx.restore();
    setSelectionRect(null);
    setLinchuangNote('已清空选区内容。');
    renderComposite(null);
  };

  const handleFinishAndShow = () => {
    commitFloatingSelection();
    setSelectionRect(null);

    const outCanvas = createLayerCanvas(true);
    const outCtx = outCanvas.getContext('2d');
    if (outCtx) {
      for (const layer of layersRef.current) {
        if (layer.visible) outCtx.drawImage(layer.canvas, 0, 0);
      }
    }
    const dataUrl = outCanvas.toDataURL('image/png');
    onSendDrawingToLinchuang(dataUrl, usedColors, coDrawnCount > 0);
    onClose();
  };

  // Pointer-based touch drag-to-fill color onto canvas
  const startTouchColorDrag = (hex: string, e: React.PointerEvent) => {
    if (e.pointerType !== 'touch') return;
    const startX = e.clientX;
    const startY = e.clientY;
    let dragging = false;

    const onMove = (mv: PointerEvent) => {
      if (!dragging && Math.hypot(mv.clientX - startX, mv.clientY - startY) > 10) {
        dragging = true;
      }
      if (dragging) {
        setTouchDragColor({ hex, x: mv.clientX, y: mv.clientY });
      }
    };
    const onUp = (up: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      setTouchDragColor(null);
      if (dragging && canvasBoxRef.current) {
        const rect = canvasBoxRef.current.getBoundingClientRect();
        if (
          up.clientX >= rect.left &&
          up.clientX <= rect.right &&
          up.clientY >= rect.top &&
          up.clientY <= rect.bottom
        ) {
          fillWholeActiveLayer(hex);
        }
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="absolute inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end justify-center p-1.5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[396px] rounded-[24px] bg-white text-zinc-900 border border-zinc-200 shadow-2xl overflow-hidden flex flex-col max-h-[96vh]"
      >
        {/* Header */}
        <div className="px-3.5 py-2.5 border-b border-zinc-100 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-xl bg-sky-50 border border-sky-200 text-sky-600 flex items-center justify-center shrink-0">
              <Palette className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <div className="text-[13px] font-bold text-zinc-900 truncate">
                和 {characterName} 一起画画
              </div>
              <div className="text-[10px] text-zinc-500 truncate">{linchuangNote}</div>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleUndo}
              disabled={undoCount === 0}
              title="上一步（支持两指轻点画布撤回）"
              className="h-7 px-2 rounded-lg bg-zinc-100 hover:bg-zinc-200 disabled:opacity-40 text-zinc-700 text-[10.5px] font-bold flex items-center gap-1"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>撤回</span>
            </button>
            <button
              type="button"
              onClick={() => initFreshCanvas(true)}
              className="h-7 px-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-[10.5px] font-bold flex items-center gap-1"
            >
              <Trash2 className="w-3 h-3" />
              <span>一键清空</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭画板"
              className="w-7 h-7 rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-2.5 space-y-2 overflow-y-auto flex-1">
          {/* Larger Drawing Canvas + Drop-to-fill target */}
          <div
            ref={canvasBoxRef}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOverCanvas(true);
            }}
            onDragLeave={() => setIsDragOverCanvas(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragOverCanvas(false);
              const droppedHex = e.dataTransfer.getData('text/plain');
              if (/^#[0-9A-Fa-f]{3,6}$/.test(droppedHex)) {
                fillWholeActiveLayer(droppedHex);
              }
            }}
            className={`relative rounded-2xl border-2 overflow-hidden shadow-inner transition-colors ${
              isDragOverCanvas ? 'border-sky-500 ring-2 ring-sky-300' : 'border-zinc-200 bg-white'
            }`}
          >
            <canvas
              ref={displayCanvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              className={`w-full h-[300px] sm:h-[320px] object-contain block touch-none bg-white ${
                tool === 'bucket'
                  ? 'cursor-cell'
                  : tool === 'select'
                  ? 'cursor-crosshair'
                  : 'cursor-crosshair'
              }`}
            />
            {isDragOverCanvas && (
              <div className="pointer-events-none absolute inset-0 bg-sky-500/10 flex items-center justify-center">
                <span className="px-3 py-1 rounded-full bg-zinc-900/85 text-white text-[11px] font-bold">
                  松手用该颜色填满当前图层
                </span>
              </div>
            )}
          </div>

          {/* Selection Action Strip */}
          {selectionRect && selectionRect.w > 4 && (
            <div className="flex items-center justify-between gap-1.5 bg-sky-50 border border-sky-200 rounded-xl px-2.5 py-1.5 text-[10.5px]">
              <span className="font-bold text-sky-800 flex items-center gap-1">
                <BoxSelect className="w-3.5 h-3.5" />
                <span>框选就绪（框内拖动移动）</span>
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleFillSelection}
                  className="px-2 py-0.5 rounded-lg bg-sky-600 text-white font-bold"
                >
                  填充
                </button>
                <button
                  type="button"
                  onClick={handleClearSelection}
                  className="px-2 py-0.5 rounded-lg bg-rose-500 text-white font-bold"
                >
                  清空
                </button>
                <button
                  type="button"
                  onClick={() => {
                    commitFloatingSelection();
                    setSelectionRect(null);
                  }}
                  className="px-2 py-0.5 rounded-lg bg-white border border-sky-200 text-sky-700 font-bold flex items-center gap-0.5"
                >
                  <Check className="w-3 h-3" />
                  <span>完成</span>
                </button>
              </div>
            </div>
          )}

          {/* Layers Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <div className="flex items-center gap-1 text-[10.5px] font-bold text-zinc-500 shrink-0">
              <Layers className="w-3.5 h-3.5" />
              <span>图层</span>
            </div>
            {layerMetas.map((layer, idx) => {
              const isActive = layer.id === activeLayerId;
              return (
                <div
                  key={layer.id}
                  className={`flex items-center gap-1 px-2 py-1 rounded-xl border text-[10.5px] font-bold shrink-0 transition-colors ${
                    isActive
                      ? 'bg-zinc-900 text-white border-zinc-900'
                      : 'bg-zinc-50 text-zinc-700 border-zinc-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      commitFloatingSelection();
                      setSelectionRect(null);
                      activeLayerIdRef.current = layer.id;
                      setActiveLayerId(layer.id);
                    }}
                    className="truncate max-w-[64px]"
                  >
                    {layer.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleLayerVisibility(layer.id)}
                    aria-label="显示/隐藏图层"
                    className="opacity-75 hover:opacity-100"
                  >
                    {layer.visible ? (
                      <Eye className="w-3 h-3" />
                    ) : (
                      <EyeOff className="w-3 h-3" />
                    )}
                  </button>
                  {idx > 0 && (
                    <button
                      type="button"
                      onClick={() => handleDeleteLayer(layer.id)}
                      aria-label="删除图层"
                      className="opacity-70 hover:text-rose-400"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
            <button
              type="button"
              onClick={handleAddLayer}
              className="px-2 py-1 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-[10.5px] font-bold flex items-center gap-0.5 shrink-0"
            >
              <Plus className="w-3 h-3" />
              <span>新增图层</span>
            </button>
          </div>

          {/* Brushes & Tools Strip */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              {BRUSH_OPTIONS.map((opt) => {
                const active = tool === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      if (tool === 'select' && opt.id !== 'select') {
                        commitFloatingSelection();
                        setSelectionRect(null);
                      }
                      setTool(opt.id);
                    }}
                    className={`px-2 py-1 rounded-xl text-[10.5px] font-bold border shrink-0 flex items-center gap-1 transition-colors ${
                      active
                        ? opt.id === 'bucket' || opt.id === 'select'
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-zinc-900 text-white border-zinc-900'
                        : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                    }`}
                  >
                    {opt.id === 'eraser' ? (
                      <Eraser className="w-3 h-3" />
                    ) : opt.id === 'bucket' ? (
                      <PaintBucket className="w-3 h-3" />
                    ) : opt.id === 'select' ? (
                      <BoxSelect className="w-3 h-3" />
                    ) : opt.id === 'pen' ? (
                      <PenTool className="w-3 h-3" />
                    ) : null}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Custom Size Slider + Draggable Color Swatches */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-zinc-50 border border-zinc-200/80 rounded-2xl px-2.5 py-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                {PRESET_COLORS.map((c) => {
                  const selected =
                    tool !== 'eraser' && brushColor.toLowerCase() === c.hex.toLowerCase();
                  return (
                    <button
                      key={c.hex}
                      type="button"
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/plain', c.hex);
                      }}
                      onPointerDown={(e) => startTouchColorDrag(c.hex, e)}
                      aria-label={`${c.label}（可拖拽至画布填满图层）`}
                      title={`${c.label} · 拖拽到画布可填满当前图层`}
                      onClick={() => {
                        if (tool === 'eraser' || tool === 'select') setTool('pen');
                        setBrushColor(c.hex);
                      }}
                      className={`w-5 h-5 rounded-full border transition-transform cursor-grab active:cursor-grabbing ${
                        selected
                          ? 'scale-110 ring-2 ring-sky-500 ring-offset-1 border-zinc-300'
                          : 'border-zinc-300 hover:scale-105'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  );
                })}

                {/* Custom Color Picker + Draggable Current Color Pill */}
                <label
                  title="自定义色盘"
                  className="relative w-5 h-5 rounded-full border border-zinc-300 overflow-hidden cursor-pointer flex items-center justify-center bg-gradient-to-tr from-sky-300 via-violet-300 to-rose-300"
                >
                  <input
                    type="color"
                    value={brushColor}
                    onChange={(e) => {
                      if (tool === 'eraser' || tool === 'select') setTool('pen');
                      setBrushColor(e.target.value);
                    }}
                    className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                  />
                </label>

                <div
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', brushColor);
                  }}
                  onPointerDown={(e) => startTouchColorDrag(brushColor, e)}
                  title="把当前色块拖进画布即可填满当前图层"
                  className="px-1.5 py-0.5 rounded-lg bg-white border border-zinc-200 text-[9.5px] font-bold text-zinc-600 flex items-center gap-1 cursor-grab active:cursor-grabbing select-none"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-zinc-300"
                    style={{ backgroundColor: brushColor }}
                  />
                  <span>拖色填层</span>
                </div>
              </div>

              {/* Continuous Brush Thickness Slider */}
              <div className="flex items-center gap-2 w-full sm:w-auto flex-1 min-w-[140px]">
                <span className="text-[10.5px] font-semibold text-zinc-500 shrink-0">
                  粗细
                </span>
                <input
                  type="range"
                  min={1}
                  max={48}
                  value={brushSize}
                  onChange={(e) => setBrushSize(Number(e.target.value))}
                  className="flex-1 accent-zinc-900 h-1.5 cursor-pointer"
                />
                <span className="text-[10.5px] font-mono font-bold text-zinc-800 w-9 text-right shrink-0">
                  {brushSize}px
                </span>
              </div>
            </div>
          </div>

          {/* Footer: Linchuang Co-draw + Send */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCoDrawEnabled((v) => !v)}
                className={`h-8 px-2.5 rounded-xl text-[10.5px] font-bold border transition-colors ${
                  coDrawEnabled
                    ? 'bg-sky-50 border-sky-300 text-sky-700'
                    : 'bg-zinc-100 border-zinc-200 text-zinc-500'
                }`}
              >
                {coDrawEnabled ? '林创共绘: 开' : '林创共绘: 关'}
              </button>
              <button
                type="button"
                onClick={() =>
                  drawLinchuangFollowStroke([], brushColor, brushSize)
                }
                className="h-8 px-2.5 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-800 text-[10.5px] font-bold flex items-center gap-1 transition-colors"
              >
                <Sparkles className="w-3 h-3" />
                <span>让林创添几笔</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleFinishAndShow}
              className="h-8 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-[11px] font-bold flex items-center gap-1.5 shrink-0 transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>拿给林创看</span>
            </button>
          </div>
        </div>
      </div>

      {/* Floating swatch preview during touch drag-to-fill */}
      {touchDragColor && (
        <div
          className="fixed z-[90] pointer-events-none -translate-x-1/2 -translate-y-1/2 px-2.5 py-1 rounded-full shadow-lg border border-white text-[10px] font-bold text-white flex items-center gap-1.5"
          style={{
            left: touchDragColor.x,
            top: touchDragColor.y,
            backgroundColor: '#18181B',
          }}
        >
          <span
            className="w-3 h-3 rounded-full border border-white/70"
            style={{ backgroundColor: touchDragColor.hex }}
          />
          <span>拖入画布填满图层</span>
        </div>
      )}
    </div>
  );
};
