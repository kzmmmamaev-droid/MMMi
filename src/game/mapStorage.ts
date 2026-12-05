import { CustomMapConfig } from './types';

const DB_NAME = 'bloodreach_map_storage';
const STORE_NAME = 'default_map';
const RECORD_KEY = 'active_standard_map';

interface StoredMapRecord {
  config: CustomMapConfig;
  mapBlob?: Blob;
  envMapBlob?: Blob;
}

function openMapDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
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

export async function saveDefaultMapRecord(
  config: CustomMapConfig,
  mapBlob?: Blob,
  envMapBlob?: Blob
): Promise<void> {
  try {
    const db = await openMapDb();
    // Preserve existing blobs if caller only updated transform/environment metadata
    let existing: StoredMapRecord | undefined;
    if (!mapBlob || (!envMapBlob && config.envMapUrl)) {
      existing = await new Promise<StoredMapRecord | undefined>((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const getReq = tx.objectStore(STORE_NAME).get(RECORD_KEY);
        getReq.onsuccess = () => resolve(getReq.result as StoredMapRecord | undefined);
        getReq.onerror = () => resolve(undefined);
      });
    }

    const sanitizedConfig: CustomMapConfig = {
      ...config,
      url: config.sourceType === 'file' ? '' : config.url,
      envMapUrl: config.envMapUrl?.startsWith('blob:') ? '' : config.envMapUrl,
    };

    const record: StoredMapRecord = {
      config: sanitizedConfig,
      mapBlob: config.sourceType === 'file' ? (mapBlob ?? existing?.mapBlob) : undefined,
      envMapBlob: config.envMapUrl ? (envMapBlob ?? existing?.envMapBlob) : undefined,
    };

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const putReq = tx.objectStore(STORE_NAME).put(record, RECORD_KEY);
      putReq.onsuccess = () => resolve();
      putReq.onerror = () => reject(putReq.error);
    });
    db.close();
  } catch (err) {
    console.warn('Failed to persist default map in IndexedDB:', err);
  }
}

export async function loadDefaultMapRecord(): Promise<{
  config: CustomMapConfig;
  hasMapBlob: boolean;
} | null> {
  try {
    const db = await openMapDb();
    const record = await new Promise<StoredMapRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(RECORD_KEY);
      req.onsuccess = () => resolve(req.result as StoredMapRecord | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();

    if (!record || !record.config) return null;

    const restoredConfig: CustomMapConfig = { ...record.config };
    let hasMapBlob = false;

    if (restoredConfig.sourceType === 'file' && record.mapBlob) {
      restoredConfig.url = URL.createObjectURL(record.mapBlob);
      hasMapBlob = true;
    } else if (restoredConfig.sourceType === 'url' && restoredConfig.url) {
      hasMapBlob = true;
    }

    if (record.envMapBlob) {
      restoredConfig.envMapUrl = URL.createObjectURL(record.envMapBlob);
    }

    if (!hasMapBlob && !restoredConfig.envMapUrl) {
      return null;
    }

    return { config: restoredConfig, hasMapBlob };
  } catch (err) {
    console.warn('Failed to load default map from IndexedDB:', err);
    return null;
  }
}

export async function clearDefaultMapRecord(): Promise<void> {
  try {
    const db = await openMapDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const req = tx.objectStore(STORE_NAME).delete(RECORD_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    db.close();
  } catch (err) {
    console.warn('Failed to clear default map from IndexedDB:', err);
  }
}
