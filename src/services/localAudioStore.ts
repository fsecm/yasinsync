/**
 * LOCAL-ONLY AUDIO STORE (IndexedDB)
 * -----------------------------------------------------------------
 * English speaking practice recordings are stored strictly on this
 * device in IndexedDB. They are NEVER uploaded to Firestore or
 * Firebase Storage (keeps the app free on the Spark plan and private).
 */

export interface LocalAudioRecording {
  id: string;
  date: string; // yyyy-mm-dd
  topic: string;
  durationSec: number;
  mimeType: string;
  blob: Blob;
  kind?: 'practice' | 'monthlyCheck';
  monthKey?: string; // yyyy-mm
  createdAt: string;
}

const DB_NAME = 'yasinsync_local_audio_v1';
const DB_VERSION = 1;
const STORE_NAME = 'recordings';

function openAudioDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available on this device.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, {keyPath: 'id'});
        store.createIndex('createdAt', 'createdAt', {unique: false});
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open local audio DB.'));
  });
}

export async function saveLocalRecording(recording: LocalAudioRecording): Promise<void> {
  const db = await openAudioDB();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(recording);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to save recording locally.'));
    });
  } finally {
    db.close();
  }
}

export async function listLocalRecordings(): Promise<LocalAudioRecording[]> {
  const db = await openAudioDB();
  try {
    return await new Promise<LocalAudioRecording[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const rows = (req.result as LocalAudioRecording[]) ?? [];
        rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        resolve(rows);
      };
      req.onerror = () => reject(req.error ?? new Error('Failed to read local recordings.'));
    });
  } finally {
    db.close();
  }
}

export async function deleteLocalRecording(id: string): Promise<void> {
  const db = await openAudioDB();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to delete recording.'));
    });
  } finally {
    db.close();
  }
}

export async function clearAllLocalRecordings(): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  try {
    const db = await openAudioDB();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Failed to clear recordings.'));
      });
    } finally {
      db.close();
    }
  } catch {
    // Continue to deleteDatabase attempt even if opening failed
  }
  await new Promise<void>((resolve) => {
    try {
      const req = indexedDB.deleteDatabase(DB_NAME);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    } catch {
      resolve();
    }
  });
}
