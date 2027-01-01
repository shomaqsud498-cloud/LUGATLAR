import { BookContentRecord, BookItem, BookNote } from '../types';

const LIB_DB_NAME = 'lugat_kutubxona_db';
const LIB_DB_VERSION = 1;

const STORE_BOOKS = 'books';
const STORE_CONTENTS = 'bookContents';
const STORE_NOTES = 'bookNotes';

let libPromise: Promise<IDBDatabase> | null = null;

export function openLibraryDB(): Promise<IDBDatabase> {
  if (libPromise) return libPromise;

  libPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB qoʻllab-quvvatlanmaydi'));
      return;
    }

    const req = indexedDB.open(LIB_DB_NAME, LIB_DB_VERSION);

    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_BOOKS)) {
        const s = db.createObjectStore(STORE_BOOKS, { keyPath: 'id' });
        s.createIndex('by_lang', 'lang', { unique: false });
        s.createIndex('by_grade', 'grade', { unique: false });
        s.createIndex('by_genre', 'genre', { unique: false });
        s.createIndex('by_source', 'sourceType', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_CONTENTS)) {
        db.createObjectStore(STORE_CONTENTS, { keyPath: 'bookId' });
      }
      if (!db.objectStoreNames.contains(STORE_NOTES)) {
        const ns = db.createObjectStore(STORE_NOTES, { keyPath: 'id' });
        ns.createIndex('by_book', 'bookId', { unique: false });
      }
    };

    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      libPromise = null;
      reject(req.error ?? new Error('Kutubxona bazasi ochilmadi'));
    };
  });

  return libPromise;
}

function yieldToUI(): Promise<void> {
  return new Promise((r) => setTimeout(r, 0));
}

export async function libGetAllBooks(): Promise<BookItem[]> {
  const db = await openLibraryDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_BOOKS, 'readonly');
    const req = tx.objectStore(STORE_BOOKS).getAll();
    req.onsuccess = () => resolve((req.result as BookItem[]) || []);
    req.onerror = () => reject(req.error);
  });
}

export async function libPutBook(book: BookItem): Promise<void> {
  const db = await openLibraryDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_BOOKS, 'readwrite');
    tx.objectStore(STORE_BOOKS).put(book);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function libDeleteBook(id: string): Promise<void> {
  const db = await openLibraryDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_BOOKS, STORE_CONTENTS], 'readwrite');
    tx.objectStore(STORE_BOOKS).delete(id);
    tx.objectStore(STORE_CONTENTS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function libBulkPutBooksChunked(
  books: BookItem[],
  chunkSize: number = 100,
  onProgress?: (done: number, total: number) => void
): Promise<void> {
  if (books.length === 0) return;
  const db = await openLibraryDB();
  const total = books.length;

  for (let start = 0; start < total; start += chunkSize) {
    const slice = books.slice(start, start + chunkSize);
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_BOOKS, 'readwrite');
      const store = tx.objectStore(STORE_BOOKS);
      slice.forEach((b) => store.put(b));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    const done = Math.min(total, start + slice.length);
    onProgress?.(done, total);
    if (done < total) await yieldToUI();
  }
}

export async function libGetBookContent(
  bookId: string
): Promise<BookContentRecord | null> {
  const db = await openLibraryDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CONTENTS, 'readonly');
    const req = tx.objectStore(STORE_CONTENTS).get(bookId);
    req.onsuccess = () => resolve((req.result as BookContentRecord) ?? null);
    req.onerror = () => reject(req.error);
  });
}

export async function libPutBookContent(record: BookContentRecord): Promise<void> {
  const db = await openLibraryDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CONTENTS, 'readwrite');
    tx.objectStore(STORE_CONTENTS).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function libGetAllNotes(): Promise<BookNote[]> {
  const db = await openLibraryDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NOTES, 'readonly');
    const req = tx.objectStore(STORE_NOTES).getAll();
    req.onsuccess = () => {
      const list = (req.result as BookNote[]) || [];
      resolve(list.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    };
    req.onerror = () => reject(req.error);
  });
}

export async function libPutNote(note: BookNote): Promise<void> {
  const db = await openLibraryDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NOTES, 'readwrite');
    tx.objectStore(STORE_NOTES).put(note);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function libDeleteNote(id: string): Promise<void> {
  const db = await openLibraryDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NOTES, 'readwrite');
    tx.objectStore(STORE_NOTES).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function libDeleteSampleBooks(): Promise<number> {
  const all = await libGetAllBooks();
  const toRemove = all
    .filter((b) => {
      const st = b.sourceType as string;
      return st === 'starter-catalog' || st === 'catalog_sample';
    })
    .map((b) => b.id);
  if (toRemove.length === 0) return 0;

  const db = await openLibraryDB();
  const chunkSize = 150;
  for (let i = 0; i < toRemove.length; i += chunkSize) {
    const slice = toRemove.slice(i, i + chunkSize);
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_BOOKS, STORE_CONTENTS], 'readwrite');
      const bs = tx.objectStore(STORE_BOOKS);
      const cs = tx.objectStore(STORE_CONTENTS);
      slice.forEach((id) => {
        bs.delete(id);
        cs.delete(id);
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    if (i + chunkSize < toRemove.length) await yieldToUI();
  }
  return toRemove.length;
}
