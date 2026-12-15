const DB_NAME = 'evoverse_db';
const STORE_NAME = 'saves';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveToIndexedDB(slotKey: string, payload: unknown): Promise<void> {
  const serialized = JSON.stringify(payload);
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(serialized, slotKey);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    localStorage.setItem(`evoverse_${slotKey}`, serialized);
  }
}

export async function loadFromIndexedDB<T>(slotKey: string): Promise<T | null> {
  try {
    const db = await openDb();
    const raw = await new Promise<string | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(slotKey);
      req.onsuccess = () => resolve(req.result as string | undefined);
      req.onerror = () => reject(req.error);
    });
    if (raw) return JSON.parse(raw) as T;
  } catch {
    // Fallback below
  }
  const fallback = localStorage.getItem(`evoverse_${slotKey}`);
  return fallback ? (JSON.parse(fallback) as T) : null;
}

export async function syncSaveToBackend(
  slotKey: string,
  payload: unknown,
  token?: string
): Promise<boolean> {
  if (!token) return false;
  try {
    const res = await fetch('/api/saves', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ slot_key: slotKey, data: payload }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
