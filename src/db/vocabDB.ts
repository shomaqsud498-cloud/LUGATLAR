import { Deck, MistakeLog, VocabWord } from '../types';

const DB_NAME = 'lugat_kartalari_db';
const DB_VERSION = 1;

const STORE_WORDS = 'words';
const STORE_DECKS = 'decks';
const STORE_MISTAKES = 'mistakeLogs';

let dbPromise: Promise<IDBDatabase> | null = null;

export function openVocabDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB qoʻllab-quvvatlanmaydi'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_WORDS)) {
        const wordStore = db.createObjectStore(STORE_WORDS, { keyPath: 'id' });
        wordStore.createIndex('by_lang', 'lang', { unique: false });
        wordStore.createIndex('by_deck', 'deckId', { unique: false });
        wordStore.createIndex('by_level', 'level', { unique: false });
        wordStore.createIndex('by_status', 'status', { unique: false });
        wordStore.createIndex('by_source', 'sourceType', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_DECKS)) {
        db.createObjectStore(STORE_DECKS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_MISTAKES)) {
        const mistakeStore = db.createObjectStore(STORE_MISTAKES, { keyPath: 'id' });
        mistakeStore.createIndex('by_timestamp', 'timestamp', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('IndexedDB ochilmadi'));
    };
  });

  return dbPromise;
}

export async function dbGetAll<T>(storeName: string): Promise<T[]> {
  const db = await openVocabDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) || []);
    req.onerror = () => reject(req.error);
  });
}

export async function dbGetAllWords(): Promise<VocabWord[]> {
  return dbGetAll<VocabWord>(STORE_WORDS);
}

export async function dbGetAllDecks(): Promise<Deck[]> {
  return dbGetAll<Deck>(STORE_DECKS);
}

export async function dbGetAllMistakeLogs(): Promise<MistakeLog[]> {
  const logs = await dbGetAll<MistakeLog>(STORE_MISTAKES);
  return logs.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

export async function dbPutWord(word: VocabWord): Promise<void> {
  const db = await openVocabDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_WORDS, 'readwrite');
    tx.objectStore(STORE_WORDS).put(word);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function dbDeleteWord(id: string): Promise<void> {
  const db = await openVocabDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_WORDS, 'readwrite');
    tx.objectStore(STORE_WORDS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function dbPutDeck(deck: Deck): Promise<void> {
  const db = await openVocabDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DECKS, 'readwrite');
    tx.objectStore(STORE_DECKS).put(deck);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function dbDeleteDeck(id: string): Promise<void> {
  const db = await openVocabDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DECKS, 'readwrite');
    tx.objectStore(STORE_DECKS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function dbPutMistakeLog(log: MistakeLog): Promise<void> {
  const db = await openVocabDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MISTAKES, 'readwrite');
    tx.objectStore(STORE_MISTAKES).put(log);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function dbClearStore(storeName: string): Promise<void> {
  const db = await openVocabDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export const DB_STORES = {
  words: STORE_WORDS,
  decks: STORE_DECKS,
  mistakes: STORE_MISTAKES,
} as const;

function yieldToUI(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/**
 * Non-blocking chunked bulk insert/update into IndexedDB so 10,000+ entries
 * never freeze the browser main thread.
 */
export async function dbBulkPutWordsChunked(
  words: VocabWord[],
  chunkSize: number = 250,
  onProgress?: (done: number, total: number) => void
): Promise<void> {
  if (words.length === 0) return;
  const db = await openVocabDB();
  const total = words.length;

  for (let start = 0; start < total; start += chunkSize) {
    const slice = words.slice(start, start + chunkSize);
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_WORDS, 'readwrite');
      const store = tx.objectStore(STORE_WORDS);
      for (let i = 0; i < slice.length; i++) {
        store.put(slice[i]);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    const done = Math.min(total, start + slice.length);
    onProgress?.(done, total);
    if (done < total) {
      await yieldToUI();
    }
  }
}

export async function dbBulkPutDecks(decks: Deck[]): Promise<void> {
  if (decks.length === 0) return;
  const db = await openVocabDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DECKS, 'readwrite');
    const store = tx.objectStore(STORE_DECKS);
    decks.forEach((d) => store.put(d));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function dbBulkPutMistakes(logs: MistakeLog[]): Promise<void> {
  if (logs.length === 0) return;
  const db = await openVocabDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MISTAKES, 'readwrite');
    const store = tx.objectStore(STORE_MISTAKES);
    logs.forEach((l) => store.put(l));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function dbDeleteGeneratedWords(): Promise<number> {
  const db = await openVocabDB();
  const all = await dbGetAllWords();
  const toDelete = all.filter((w) => w.sourceType === 'generated').map((w) => w.id);
  if (toDelete.length === 0) return 0;

  const chunkSize = 400;
  for (let i = 0; i < toDelete.length; i += chunkSize) {
    const slice = toDelete.slice(i, i + chunkSize);
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_WORDS, 'readwrite');
      const store = tx.objectStore(STORE_WORDS);
      slice.forEach((id) => store.delete(id));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    if (i + chunkSize < toDelete.length) {
      await yieldToUI();
    }
  }
  return toDelete.length;
}
