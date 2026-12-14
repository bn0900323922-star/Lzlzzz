import { MusicTrackItem } from '../types';

const MUSIC_DB_NAME = 'xiaoshouji_music_blob_store_v1';
const MUSIC_DB_VERSION = 2;
const MUSIC_STORE_NAME = 'mp3_tracks';
const MUSIC_META_STORE_NAME = 'mp3_meta';
const CUSTOM_TRACKS_LS_KEY = 'xiaoshouji_custom_mp3_meta_v1';
const ACTIVE_TRACK_LS_KEY = 'xiaoshouji_active_track_v1';

function openMusicDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      const req = indexedDB.open(MUSIC_DB_NAME, MUSIC_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(MUSIC_STORE_NAME)) {
          db.createObjectStore(MUSIC_STORE_NAME);
        }
        if (!db.objectStoreNames.contains(MUSIC_META_STORE_NAME)) {
          db.createObjectStore(MUSIC_META_STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function loadProtectedCustomTracksMeta(): MusicTrackItem[] {
  try {
    const raw = localStorage.getItem(CUSTOM_TRACKS_LS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((t): t is MusicTrackItem => Boolean(t && typeof t === 'object' && typeof t.id === 'string'))
      .map((t) => ({ ...t, audioUrl: '' }));
  } catch {
    return [];
  }
}

export function saveProtectedCustomTracksMeta(tracks: MusicTrackItem[]): void {
  try {
    const customOnly = tracks
      .filter((t) => Boolean(t.isCustom || t.localBlobId))
      .map((t) => ({
        ...t,
        audioUrl: '',
      }));
    localStorage.setItem(CUSTOM_TRACKS_LS_KEY, JSON.stringify(customOnly));
  } catch {
    // ignore storage errors
  }
}

export function loadProtectedActiveTrackId(): string {
  try {
    return localStorage.getItem(ACTIVE_TRACK_LS_KEY) || '';
  } catch {
    return '';
  }
}

export function saveProtectedActiveTrackId(trackId: string): void {
  try {
    if (trackId) {
      localStorage.setItem(ACTIVE_TRACK_LS_KEY, trackId);
    } else {
      localStorage.removeItem(ACTIVE_TRACK_LS_KEY);
    }
  } catch {
    // ignore
  }
}

export function clearProtectedMusicKeys(): void {
  try {
    localStorage.removeItem(CUSTOM_TRACKS_LS_KEY);
    localStorage.removeItem(ACTIVE_TRACK_LS_KEY);
  } catch {
    // ignore
  }
}

export async function putTrackAudioBlob(
  trackId: string,
  blob: Blob,
  meta?: MusicTrackItem
): Promise<void> {
  try {
    const db = await openMusicDb();
    if (!db) return;
    await new Promise<void>((resolve) => {
      const storeNames = db.objectStoreNames.contains(MUSIC_META_STORE_NAME)
        ? [MUSIC_STORE_NAME, MUSIC_META_STORE_NAME]
        : [MUSIC_STORE_NAME];
      const tx = db.transaction(storeNames, 'readwrite');
      tx.objectStore(MUSIC_STORE_NAME).put(blob, trackId);
      if (meta && db.objectStoreNames.contains(MUSIC_META_STORE_NAME)) {
        tx.objectStore(MUSIC_META_STORE_NAME).put({
          ...meta,
          audioUrl: '',
          localBlobId: meta.localBlobId || trackId,
          isCustom: true,
        });
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    // ignore storage failures
  }
}

export async function updateTrackMetaDuration(
  trackId: string,
  durationLabel: string
): Promise<void> {
  try {
    const db = await openMusicDb();
    if (!db || !db.objectStoreNames.contains(MUSIC_META_STORE_NAME)) {
      db?.close();
      return;
    }
    await new Promise<void>((resolve) => {
      const tx = db.transaction(MUSIC_META_STORE_NAME, 'readwrite');
      const store = tx.objectStore(MUSIC_META_STORE_NAME);
      const getReq = store.get(trackId);
      getReq.onsuccess = () => {
        const existing = getReq.result as MusicTrackItem | undefined;
        if (existing && typeof existing === 'object') {
          store.put({ ...existing, durationLabel });
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    // ignore
  }
}

export async function getTrackAudioBlobUrl(trackId: string): Promise<string | null> {
  try {
    const db = await openMusicDb();
    if (!db) return null;
    const blob = await new Promise<Blob | null>((resolve) => {
      const tx = db.transaction(MUSIC_STORE_NAME, 'readonly');
      const req = tx.objectStore(MUSIC_STORE_NAME).get(trackId);
      req.onsuccess = () => {
        resolve(req.result instanceof Blob ? req.result : null);
      };
      req.onerror = () => resolve(null);
    });
    db.close();
    if (!blob) return null;
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

export async function getAllPersistedMusicTracks(): Promise<
  Array<{ meta?: MusicTrackItem; id: string; blobUrl: string }>
> {
  try {
    const db = await openMusicDb();
    if (!db) return [];

    const hasMeta = db.objectStoreNames.contains(MUSIC_META_STORE_NAME);
    const results = await new Promise<Array<{ meta?: MusicTrackItem; id: string; blobUrl: string }>>(
      (resolve) => {
        const storeNames = hasMeta ? [MUSIC_STORE_NAME, MUSIC_META_STORE_NAME] : [MUSIC_STORE_NAME];
        const tx = db.transaction(storeNames, 'readonly');
        const blobStore = tx.objectStore(MUSIC_STORE_NAME);
        const metaMap = new Map<string, MusicTrackItem>();
        const blobMap = new Map<string, Blob>();

        if (hasMeta) {
          const metaReq = tx.objectStore(MUSIC_META_STORE_NAME).getAll();
          metaReq.onsuccess = () => {
            const rows = Array.isArray(metaReq.result) ? metaReq.result : [];
            for (const row of rows) {
              if (row && typeof row.id === 'string') {
                metaMap.set(row.id, row as MusicTrackItem);
              }
            }
          };
        }

        const keysReq = blobStore.getAllKeys();
        const valsReq = blobStore.getAll();
        tx.oncomplete = () => {
          const keys = Array.isArray(keysReq.result) ? keysReq.result : [];
          const vals = Array.isArray(valsReq.result) ? valsReq.result : [];
          for (let i = 0; i < keys.length; i++) {
            const key = String(keys[i] || '');
            const val = vals[i];
            if (key && val instanceof Blob) {
              blobMap.set(key, val);
            }
          }
          const list: Array<{ meta?: MusicTrackItem; id: string; blobUrl: string }> = [];
          for (const [id, blob] of blobMap.entries()) {
            list.push({
              id,
              meta: metaMap.get(id),
              blobUrl: URL.createObjectURL(blob),
            });
          }
          resolve(list);
        };
        tx.onerror = () => resolve([]);
      }
    );

    db.close();
    return results;
  } catch {
    return [];
  }
}

export async function deleteTrackAudioBlob(trackId: string): Promise<void> {
  try {
    const db = await openMusicDb();
    if (!db) return;
    await new Promise<void>((resolve) => {
      const storeNames = db.objectStoreNames.contains(MUSIC_META_STORE_NAME)
        ? [MUSIC_STORE_NAME, MUSIC_META_STORE_NAME]
        : [MUSIC_STORE_NAME];
      const tx = db.transaction(storeNames, 'readwrite');
      tx.objectStore(MUSIC_STORE_NAME).delete(trackId);
      if (db.objectStoreNames.contains(MUSIC_META_STORE_NAME)) {
        tx.objectStore(MUSIC_META_STORE_NAME).delete(trackId);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    // ignore
  }
}

export async function probeAudioDurationLabel(srcUrl: string): Promise<string> {
  return await new Promise<string>((resolve) => {
    if (typeof Audio === 'undefined') {
      resolve('MP3');
      return;
    }
    const probe = new Audio();
    probe.preload = 'metadata';
    const done = (label: string) => {
      probe.onloadedmetadata = null;
      probe.onerror = null;
      probe.removeAttribute('src');
      resolve(label);
    };
    const timer = window.setTimeout(() => done('MP3'), 2500);
    probe.onloadedmetadata = () => {
      window.clearTimeout(timer);
      const dur = Number.isFinite(probe.duration) ? Math.round(probe.duration) : 0;
      if (dur > 0) {
        const m = Math.floor(dur / 60);
        const s = dur % 60;
        done(`${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`);
      } else {
        done('MP3');
      }
    };
    probe.onerror = () => {
      window.clearTimeout(timer);
      done('MP3');
    };
    probe.src = srcUrl;
  });
}
