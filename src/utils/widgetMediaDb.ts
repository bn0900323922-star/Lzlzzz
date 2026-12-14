import { DesktopWidgetCrop } from '../types';

const WIDGET_DB_NAME = 'xiaoshouji_widget_media_v1';
const WIDGET_STORE_NAME = 'media_blobs';

const objectUrlCache = new Map<string, string>();
const blobPendingCache = new Map<string, Promise<string | null>>();

function openWidgetMediaDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(WIDGET_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(WIDGET_STORE_NAME)) {
          db.createObjectStore(WIDGET_STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveWidgetMediaBlob(blobId: string, blob: Blob): Promise<string | null> {
  const cachedOld = objectUrlCache.get(blobId);
  if (cachedOld) {
    URL.revokeObjectURL(cachedOld);
    objectUrlCache.delete(blobId);
  }
  const objUrl = URL.createObjectURL(blob);
  objectUrlCache.set(blobId, objUrl);

  const db = await openWidgetMediaDb();
  if (!db) return objUrl;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(WIDGET_STORE_NAME, 'readwrite');
      tx.objectStore(WIDGET_STORE_NAME).put(blob, blobId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
  db.close();
  return objUrl;
}

export async function loadWidgetMediaObjectUrl(blobId: string): Promise<string | null> {
  if (!blobId) return null;
  const cached = objectUrlCache.get(blobId);
  if (cached) return cached;

  const inflight = blobPendingCache.get(blobId);
  if (inflight) return inflight;

  const task = (async () => {
    const db = await openWidgetMediaDb();
    if (!db) return null;
    const blob = await new Promise<Blob | null>((resolve) => {
      try {
        const tx = db.transaction(WIDGET_STORE_NAME, 'readonly');
        const req = tx.objectStore(WIDGET_STORE_NAME).get(blobId);
        req.onsuccess = () => resolve(req.result instanceof Blob ? req.result : null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    db.close();
    if (!blob) return null;
    const url = URL.createObjectURL(blob);
    objectUrlCache.set(blobId, url);
    return url;
  })().finally(() => {
    blobPendingCache.delete(blobId);
  });

  blobPendingCache.set(blobId, task);
  return task;
}

export async function deleteWidgetMediaBlob(blobId: string): Promise<void> {
  if (!blobId) return;
  const cached = objectUrlCache.get(blobId);
  if (cached) {
    URL.revokeObjectURL(cached);
    objectUrlCache.delete(blobId);
  }
  const db = await openWidgetMediaDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(WIDGET_STORE_NAME, 'readwrite');
      tx.objectStore(WIDGET_STORE_NAME).delete(blobId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
  db.close();
}

export function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Failed to read media file'));
    };
    reader.onerror = () => reject(new Error('Failed to read media file'));
    reader.readAsDataURL(file);
  });
}

export async function cropStaticImageToDataUrl(
  sourceSrc: string,
  crop: DesktopWidgetCrop,
  maxOutputDim = 960,
  quality = 0.88
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const natW = img.naturalWidth || img.width || 1;
      const natH = img.naturalHeight || img.height || 1;
      const sx = Math.max(0, Math.min(natW - 1, Math.round(crop.x * natW)));
      const sy = Math.max(0, Math.min(natH - 1, Math.round(crop.y * natH)));
      const sw = Math.max(1, Math.min(natW - sx, Math.round(crop.w * natW)));
      const sh = Math.max(1, Math.min(natH - sy, Math.round(crop.h * natH)));

      const scale = Math.min(1, maxOutputDim / Math.max(sw, sh));
      const outW = Math.max(1, Math.round(sw * scale));
      const outH = Math.max(1, Math.round(sh * scale));

      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context unavailable'));
        return;
      }
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
      const isTransparentSource = sourceSrc.startsWith('data:image/png');
      const mime = isTransparentSource ? 'image/png' : 'image/jpeg';
      resolve(canvas.toDataURL(mime, quality));
    };
    img.onerror = () => reject(new Error('Failed to decode image for crop'));
    img.src = sourceSrc;
  });
}
