export function compressImageFile(file: File, maxDimension = 256, quality = 0.85): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve('');
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawUrl) {
        resolve('');
        return;
      }

      const img = new Image();
      img.onerror = () => resolve(rawUrl);
      img.onload = () => {
        try {
          const w = img.naturalWidth || img.width;
          const h = img.naturalHeight || img.height;
          if (!w || !h) {
            resolve(rawUrl);
            return;
          }

          const scale = Math.min(1, maxDimension / Math.max(w, h));
          const targetW = Math.max(1, Math.round(w * scale));
          const targetH = Math.max(1, Math.round(h * scale));

          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(rawUrl);
            return;
          }

          ctx.drawImage(img, 0, 0, targetW, targetH);
          const compressed = canvas.toDataURL('image/jpeg', quality);
          resolve(compressed.length < rawUrl.length ? compressed : rawUrl);
        } catch {
          resolve(rawUrl);
        }
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

export interface ExtractedVideoUpload {
  videoUrl: string;
  posterDataUrl: string;
  durationSec: number;
}

export function extractVideoUploadPayload(
  file: File,
  maxDimension = 720,
  quality = 0.78
): Promise<ExtractedVideoUpload | null> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    let settled = false;
    const finish = (posterDataUrl: string, durationSec: number) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      const finalizeUrl = async () => {
        // Persist small videos (<= 750KB) as data URLs; keep larger videos as in-session ObjectURL
        if (file.size <= 750 * 1024) {
          const dataUrl = await new Promise<string>((res) => {
            const reader = new FileReader();
            reader.onerror = () => res(objectUrl);
            reader.onload = () => res(typeof reader.result === 'string' ? reader.result : objectUrl);
            reader.readAsDataURL(file);
          });
          if (dataUrl !== objectUrl) {
            URL.revokeObjectURL(objectUrl);
          }
          resolve({ videoUrl: dataUrl, posterDataUrl, durationSec });
          return;
        }
        resolve({ videoUrl: objectUrl, posterDataUrl, durationSec });
      };
      void finalizeUrl();
    };

    const timeoutId = window.setTimeout(() => {
      finish('', 0);
    }, 6000);

    video.onerror = () => {
      finish('', 0);
    };

    video.onloadedmetadata = () => {
      const dur = Number.isFinite(video.duration) ? Math.max(0, Math.round(video.duration)) : 0;
      const seekTarget = dur > 0 ? Math.min(0.35, Math.max(0.05, dur * 0.15)) : 0.1;
      try {
        video.currentTime = seekTarget;
      } catch {
        // Some codecs fail seek before first frame; fall back on loadeddata
      }
    };

    const captureFrame = () => {
      const dur = Number.isFinite(video.duration) ? Math.max(0, Math.round(video.duration)) : 0;
      const vw = video.videoWidth || 480;
      const vh = video.videoHeight || 640;
      const scale = Math.min(1, maxDimension / Math.max(vw, vh));
      const tw = Math.max(1, Math.round(vw * scale));
      const th = Math.max(1, Math.round(vh * scale));
      try {
        const canvas = document.createElement('canvas');
        canvas.width = tw;
        canvas.height = th;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, tw, th);
          const poster = canvas.toDataURL('image/jpeg', quality);
          finish(poster, dur);
          return;
        }
      } catch {
        // ignore canvas errors
      }
      finish('', dur);
    };

    video.onseeked = captureFrame;
    video.onloadeddata = () => {
      // Fallback if seeked never fires
      window.setTimeout(() => {
        if (!settled) captureFrame();
      }, 350);
    };

    video.src = objectUrl;
  });
}

