import type { MediaEntry } from '../types/entry';

const DB_NAME = 'cinescale_local_v1';
const DB_VERSION = 1;
const STORE_NAME = 'entries';
const FALLBACK_KEY = 'cinescale_entries_fallback_v1';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB open error'));
  });
}

function readFallback(): MediaEntry[] {
  try {
    const raw = window.localStorage.getItem(FALLBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MediaEntry[]) : [];
  } catch {
    return [];
  }
}

function writeFallback(entries: MediaEntry[]): void {
  try {
    window.localStorage.setItem(FALLBACK_KEY, JSON.stringify(entries));
  } catch {
    // ignore storage quota in fallback
  }
}

export async function loadEntries(): Promise<MediaEntry[]> {
  try {
    const db = await openDB();
    return await new Promise<MediaEntry[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as MediaEntry[]) || []);
      req.onerror = () => reject(req.error ?? new Error('Read failed'));
    });
  } catch {
    return readFallback();
  }
}

export async function putEntry(entry: MediaEntry): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Write failed'));
    });
  } catch {
    const all = readFallback();
    const idx = all.findIndex((e) => e.id === entry.id);
    if (idx >= 0) all[idx] = entry;
    else all.push(entry);
    writeFallback(all);
  }
}

export async function removeEntry(id: string): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Delete failed'));
    });
  } catch {
    const all = readFallback().filter((e) => e.id !== id);
    writeFallback(all);
  }
}

export async function replaceAllEntries(entries: MediaEntry[]): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.clear();
      for (const item of entries) {
        store.put(item);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Import failed'));
    });
  } catch {
    writeFallback(entries);
  }
}
