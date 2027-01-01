import {
  BOOK_GENRES,
  BookContentRecord,
  BookCoverTheme,
  BookGenre,
  BookItem,
  BookNote,
  BookSourceType,
  ComprehensionQuestion,
  GRADE_LEVELS,
  LanguageTrack,
} from '../types';
import { generateId } from '../storage';
import { parseCSVMatrix } from './bulkImport';

export interface BookPackManifest {
  packId: string;
  title: string;
  url: string;
  description: string;
}

export const AVAILABLE_BOOK_PACKS: BookPackManifest[] = [
  {
    packId: 'grade1-readers',
    title: '1-sinf oʻqish matnlari (UZ / EN / RU)',
    url: '/books/grade1-readers.json',
    description: '1-sinf uchun katta shriftli, boʻgʻinlab oʻqiladigan va ovozli 3 ta boshlangʻich matn.',
  },
  {
    packId: 'books-pack-1',
    title: 'Boʻsh vaqt oʻqishlari (Toʻliq matn)',
    url: '/books/pack-1.json',
    description: '8 ta oʻzbekcha, inglizcha va ruscha qisqa toʻliq matnli maʼrifiy oʻqish.',
  },
  {
    packId: 'catalog-part-1',
    title: '1–3-sinflar katalogi (60 ta kitob)',
    url: '/books/catalog-part-1.json',
    description: '1, 2 va 3-sinflar uchun oʻzbekcha, inglizcha va ruscha kitoblar katalogi.',
  },
  {
    packId: 'catalog-part-2',
    title: '4–6-sinflar katalogi (60 ta kitob)',
    url: '/books/catalog-part-2.json',
    description: '4, 5 va 6-sinflar uchun oʻzbekcha, inglizcha va ruscha kitoblar katalogi.',
  },
  {
    packId: 'catalog-part-3',
    title: '7–9-sinflar katalogi (60 ta kitob)',
    url: '/books/catalog-part-3.json',
    description: '7, 8 va 9-sinflar uchun oʻzbekcha, inglizcha va ruscha kitoblar katalogi.',
  },
  {
    packId: 'catalog-part-4',
    title: '10–11-sinflar katalogi (44 ta kitob)',
    url: '/books/catalog-part-4.json',
    description: '10 va 11-sinflar uchun oʻzbekcha, inglizcha va ruscha kitoblar katalogi.',
  },
];

const COVER_THEMES: BookCoverTheme[] = [
  'cobalt',
  'emerald',
  'amber',
  'indigo',
  'teal',
  'slate',
  'rose',
  'stone',
];

export function estimateReadingMinutes(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(2, Math.round(words / 160));
}

export function paginateBookText(content: string, wordsPerPage: number = 140): string[] {
  const clean = content.replace(/\r\n/g, '\n').trim();
  if (!clean) return [''];

  const paragraphs = clean.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const pages: string[] = [];
  let currentChunk: string[] = [];
  let currentWords = 0;

  for (const para of paragraphs) {
    const wc = para.split(/\s+/).filter(Boolean).length;
    if (currentWords > 0 && currentWords + wc > wordsPerPage) {
      pages.push(currentChunk.join('\n\n'));
      currentChunk = [para];
      currentWords = wc;
    } else {
      currentChunk.push(para);
      currentWords += wc;
    }
  }

  if (currentChunk.length > 0) {
    pages.push(currentChunk.join('\n\n'));
  }

  return pages.length > 0 ? pages : [clean];
}

function normalizeBookLang(val: unknown): LanguageTrack {
  const s = String(val ?? '')
    .toLowerCase()
    .trim()
    .replace(/[ʻʼ’‘`']/g, '');
  if (s === 'en' || s === 'eng' || s === 'english' || s === 'inglizcha') return 'en';
  if (s === 'ru' || s === 'rus' || s === 'russian' || s === 'ruscha') return 'ru';
  return 'uz';
}

function normalizeGenre(val: unknown): BookGenre {
  const s = String(val ?? '').toLowerCase().trim();
  if (s.includes('ilmiy') || s.includes('science')) return 'Ilmiy-ommabop';
  if (s.includes('tarix') || s.includes('history')) return 'Tarix';
  if (s.includes('texnika') || s.includes('it') || s.includes('tech')) return 'Texnika';
  if (s.includes('hikoya') || s.includes('story')) return 'Qisqa hikoyalar';
  return 'Badiiy';
}

export function normalizeGradeInfo(val: unknown): { grade: string; gradeNum: number } {
  const s = String(val ?? '').trim();
  const numMatch = s.match(/(\d{1,2})/);
  const n = numMatch ? Math.min(11, Math.max(1, Number(numMatch[1]))) : 5;
  return { grade: `${n}-sinf`, gradeNum: n };
}

export function normalizeBookSourceType(
  val: unknown,
  hasFullText: boolean = false
): BookSourceType {
  const s = String(val ?? '').toLowerCase().trim();
  if (s === 'verified' || s === 'full_text') return 'verified';
  if (s === 'imported' || s === 'uploaded') return 'imported';
  if (s === 'starter-catalog' || s === 'catalog_sample') return 'starter-catalog';
  return hasFullText ? 'verified' : 'starter-catalog';
}

function normalizeCoverTheme(val: unknown, fallbackSeed: number): BookCoverTheme {
  const s = String(val ?? '').toLowerCase().trim() as BookCoverTheme;
  if (COVER_THEMES.includes(s)) return s;
  return COVER_THEMES[Math.abs(fallbackSeed) % COVER_THEMES.length];
}

function sanitizeComprehension(raw: unknown): ComprehensionQuestion[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const list: ComprehensionQuestion[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const question = String(obj.question ?? '').trim();
    const options = Array.isArray(obj.options)
      ? obj.options.map((o) => String(o).trim()).filter(Boolean)
      : [];
    if (!question || options.length < 2) continue;
    const idx = Math.max(0, Math.min(options.length - 1, Number(obj.correctIndex) || 0));
    list.push({ question, options, correctIndex: idx });
  }
  return list.length > 0 ? list : undefined;
}

function sanitizeGlossary(raw: unknown): Record<string, string> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const key = k.toLowerCase().trim();
    const val = String(v ?? '').trim();
    if (key && val) out[key] = val;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * Ensures any book loaded from IndexedDB (including legacy v1 records) conforms to the latest schema.
 */
export function normalizeBookItem(raw: BookItem, idx: number = 0): BookItem {
  const { grade, gradeNum } = normalizeGradeInfo(raw.gradeNum ?? raw.grade);
  const sourceType = normalizeBookSourceType(raw.sourceType, raw.hasFullText);
  const summary = raw.summary || raw.description || '';
  return {
    ...raw,
    grade,
    gradeNum,
    sourceType,
    summary,
    description: raw.description || summary,
    chapters: Array.isArray(raw.chapters) ? raw.chapters : [],
    coverTheme: normalizeCoverTheme(raw.coverTheme, idx + gradeNum),
    readingMode: raw.readingMode === 'early-reader' ? 'early-reader' : 'standard',
    syllableText: typeof raw.syllableText === 'string' ? raw.syllableText : undefined,
    glossary: sanitizeGlossary(raw.glossary),
    comprehension: sanitizeComprehension(raw.comprehension),
    bookmarks: Array.isArray(raw.bookmarks) ? raw.bookmarks : [],
    tags: Array.isArray(raw.tags) ? raw.tags : [],
  };
}

interface RawPackBook {
  id?: string;
  title?: string;
  author?: string;
  lang?: string;
  language?: string;
  grade?: string | number;
  gradeNum?: number;
  genre?: string;
  tags?: string[] | string;
  estMinutes?: number;
  estimatedMinutes?: number;
  sourceType?: string;
  description?: string;
  summary?: string;
  chapters?: string[];
  excerpt?: string;
  coverTheme?: string;
  readingMode?: string;
  syllableText?: string;
  glossary?: Record<string, string>;
  comprehension?: ComprehensionQuestion[];
  content?: string;
}

export async function fetchBookPack(
  url: string,
  existingBooks: BookItem[]
): Promise<{
  newBooks: BookItem[];
  newContents: BookContentRecord[];
  skipped: number;
  title: string;
}> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Kutubxona paketi yuklanmadi (${res.status})`);
  }
  const data = (await res.json()) as {
    title?: string;
    books?: RawPackBook[];
  };
  const items = Array.isArray(data.books) ? data.books : [];
  const existingIds = new Set(existingBooks.map((b) => b.id));
  const existingKeys = new Set(
    existingBooks.map((b) => `${b.lang}::${b.title.toLowerCase().trim()}`)
  );

  const now = new Date().toISOString();
  const newBooks: BookItem[] = [];
  const newContents: BookContentRecord[] = [];
  let skipped = 0;

  items.forEach((raw, idx) => {
    const title = (raw.title || '').trim();
    if (!title) return;
    const lang = normalizeBookLang(raw.lang ?? raw.language);
    const key = `${lang}::${title.toLowerCase()}`;
    if ((raw.id && existingIds.has(raw.id)) || existingKeys.has(key)) {
      skipped++;
      return;
    }

    const content = typeof raw.content === 'string' ? raw.content.trim() : '';
    const hasFullText = content.length > 0;
    const pages = hasFullText ? paginateBookText(content) : [];
    const bookId = raw.id || `book-${generateId()}`;
    existingIds.add(bookId);
    existingKeys.add(key);

    const { grade, gradeNum } = normalizeGradeInfo(raw.gradeNum ?? raw.grade);
    const genre = normalizeGenre(raw.genre);
    const tags = Array.isArray(raw.tags)
      ? raw.tags.map((t) => String(t).trim()).filter(Boolean)
      : typeof raw.tags === 'string'
      ? raw.tags.split(/[;,]/).map((t) => t.trim()).filter(Boolean)
      : [];

    const estMinutes = Math.max(
      5,
      Number(raw.estimatedMinutes ?? raw.estMinutes) ||
        (hasFullText ? estimateReadingMinutes(content) : 15)
    );
    const sourceType = normalizeBookSourceType(raw.sourceType, hasFullText);
    const summary =
      (raw.summary || raw.description || '').trim() ||
      (hasFullText
        ? 'Toʻliq oʻqish matni mavjud.'
        : 'Katalog/Namuna: Toʻliq matn qoʻshilmagan.');

    newBooks.push({
      id: bookId,
      title,
      author: (raw.author || 'Nomaʼlum muallif').trim(),
      lang,
      grade,
      gradeNum,
      genre,
      tags,
      estMinutes,
      sourceType,
      description: summary,
      summary,
      chapters: Array.isArray(raw.chapters)
        ? raw.chapters.map((c) => String(c).trim()).filter(Boolean)
        : [],
      excerpt: typeof raw.excerpt === 'string' ? raw.excerpt.trim() : undefined,
      coverTheme: normalizeCoverTheme(raw.coverTheme, idx + gradeNum),
      readingMode: raw.readingMode === 'early-reader' ? 'early-reader' : 'standard',
      syllableText: typeof raw.syllableText === 'string' ? raw.syllableText : undefined,
      glossary: sanitizeGlossary(raw.glossary),
      comprehension: sanitizeComprehension(raw.comprehension),
      hasFullText,
      totalPages: hasFullText ? pages.length : 1,
      currentPage: 1,
      progressPct: 0,
      bookmarks: [],
      createdAt: now,
    });

    if (hasFullText) {
      newContents.push({
        bookId,
        content,
        format: 'txt',
        updatedAt: now,
      });
    }
  });

  return {
    newBooks,
    newContents,
    skipped,
    title: data.title || 'Kitoblar paketi',
  };
}

const TOPIC_SEEDS: Record<LanguageTrack, Record<BookGenre, string[]>> = {
  uz: {
    Badiiy: [
      'Qishki maktublar',
      'Tonggi yoʻl',
      'Kichik bogʻbon',
      'Oydin oqshom',
      'Daraxtlar siri',
      'Yoʻldagi uchrashuv',
    ],
    'Ilmiy-ommabop': [
      'Tabiat qonunlari',
      'Osmon sirlari',
      'Suv aylanishi',
      'Inson xotirasi',
      'Yorugʻlik olami',
      'Foydali odatlar',
    ],
    Tarix: [
      'Qadimgi shaharlar',
      'Hunarmandlik merosi',
      'Sayohat xatolari',
      'Madaniyat izlari',
      'Tarixiy obidalar',
      'Kutubxonalar tarixi',
    ],
    Texnika: [
      'Aqlli qurilmalar',
      'Maʼlumotlar xavfsizligi',
      'Dasturlash asoslari',
      'Algoritmlar olami',
      'Robototexnika qadamlari',
      'Internet qanday ishlaydi',
    ],
    'Qisqa hikoyalar': [
      'Yaxshilik qaytadi',
      'Bir daqiqalik saboq',
      'Sinfdagi hamkorlik',
      'Kutilmagan doʻstlik',
      'Qishki taʼtil hikoyasi',
      'Soat va sabr',
    ],
  },
  en: {
    Badiiy: [
      'Letters from Autumn',
      'The Quiet Garden',
      'Across the River',
      'Morning Train',
      'The Blue Notebook',
      'Evening Harbor',
    ],
    'Ilmiy-ommabop': [
      'How Memory Works',
      'Wonders of Weather',
      'Energy in Nature',
      'Light and Sound',
      'Ocean Currents',
      'Everyday Chemistry',
    ],
    Tarix: [
      'Routes of the Silk Road',
      'Early Printing Presses',
      'Bridges Through Time',
      'Ancient Maps',
      'Clocks and Calendars',
      'Historic Markets',
    ],
    Texnika: [
      'Basics of Algorithms',
      'Digital Safety Guide',
      'How Networks Connect',
      'Sensors Around Us',
      'Simple Automation',
      'Building Good Habits with Tech',
    ],
    'Qisqa hikoyalar': [
      'The Lost Key',
      'A Helpful Neighbor',
      'Rainy Day Reading',
      'The Paper Boat',
      'Five Minutes Early',
      'The Borrowed Umbrella',
    ],
  },
  ru: {
    Badiiy: [
      'Письма из осени',
      'Тихий двор',
      'Утренний поезд',
      'Синяя тетрадь',
      'Старый мост',
      'Зимняя прогулка',
    ],
    'Ilmiy-ommabop': [
      'Как работает память',
      'Тайны погоды',
      'Свет и звук',
      'Природа вокруг нас',
      'Энергия солнца',
      'Мир растений',
    ],
    Tarix: [
      'Города Великого пути',
      'История библиотек',
      'Древние карты',
      'Время и календари',
      'Ремесленное наследие',
      'Путешествия прошлого',
    ],
    Texnika: [
      'Основы алгоритмов',
      'Безопасность в сети',
      'Как устроены сети',
      'Умные датчики',
      'Логика и код',
      'Цифровая грамотность',
    ],
    'Qisqa hikoyalar': [
      'Маленькая помощь',
      'Потерянный ключ',
      'Дождливый вечер',
      'Бумажный кораблик',
      'Встреча на остановке',
      'Добрый совет',
    ],
  },
};

const EST_BUCKETS = [5, 10, 15, 20, 30, 45];

export async function generateCatalogBooksChunked(
  targetTotal: number,
  existingBooks: BookItem[],
  onProgress?: (done: number, total: number) => void
): Promise<BookItem[]> {
  const needed = Math.max(0, targetTotal - existingBooks.length);
  if (needed === 0) return [];

  const existingIds = new Set(existingBooks.map((b) => b.id));
  const langs: LanguageTrack[] = ['uz', 'en', 'ru'];
  const now = new Date().toISOString();
  const created: BookItem[] = [];
  let idx = 0;

  while (created.length < needed && idx < needed * 3 + 500) {
    const lang = langs[idx % 3];
    const genre = BOOK_GENRES[Math.floor(idx / 3) % BOOK_GENRES.length];
    const grade = GRADE_LEVELS[Math.floor(idx / 15) % GRADE_LEVELS.length];
    const { gradeNum } = normalizeGradeInfo(grade);
    const list = TOPIC_SEEDS[lang][genre];
    const baseTitle = list[Math.floor(idx / 7) % list.length];
    const part = Math.floor(idx / (list.length * 3)) + 1;
    const estMinutes = EST_BUCKETS[idx % EST_BUCKETS.length];
    const id = `sample-book-${lang}-${idx + 1}`;
    idx++;

    if (existingIds.has(id)) continue;
    existingIds.add(id);

    const title = part > 1 ? `${baseTitle} (${part}-boʻlim)` : baseTitle;
    const summary =
      'Katalog/Namuna: Faqat katalog yozuvi. Toʻliq matn qoʻshilmagan — oʻqish uchun .txt, .md yoki .json faylini yuklang.';

    created.push({
      id,
      title,
      author:
        lang === 'uz'
          ? 'Maktab katalogi'
          : lang === 'en'
          ? 'School Catalog'
          : 'Школьный каталог',
      lang,
      grade,
      gradeNum,
      genre,
      tags: [grade, genre.toLowerCase(), lang, `${estMinutes} daq`],
      estMinutes,
      sourceType: 'starter-catalog',
      description: summary,
      summary,
      chapters: [`1-bob: ${title}`, '2-bob: Asosiy fikrlar', '3-bob: Xulosa'],
      coverTheme: normalizeCoverTheme(undefined, idx + gradeNum),
      hasFullText: false,
      totalPages: Math.max(4, Math.round(estMinutes * 0.8)),
      currentPage: 1,
      progressPct: 0,
      bookmarks: [],
      createdAt: now,
    });

    if (created.length % 50 === 0) {
      onProgress?.(created.length, needed);
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  onProgress?.(created.length, needed);
  return created;
}

/**
 * Safely extracts plain text from a JSON book file ({ content, text, chapters } or array of strings).
 */
function extractTextFromJsonBook(raw: string): {
  content: string;
  title?: string;
  author?: string;
  chapters?: string[];
} {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === 'string') return { content: parsed.trim() };
    if (Array.isArray(parsed)) {
      return {
        content: parsed
          .map((x) => (typeof x === 'string' ? x : JSON.stringify(x)))
          .join('\n\n')
          .trim(),
      };
    }
    if (parsed && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>;
      const title = typeof obj.title === 'string' ? obj.title.trim() : undefined;
      const author = typeof obj.author === 'string' ? obj.author.trim() : undefined;
      let content = '';
      let chapters: string[] | undefined;

      if (typeof obj.content === 'string' && obj.content.trim()) {
        content = obj.content.trim();
      } else if (typeof obj.text === 'string' && obj.text.trim()) {
        content = obj.text.trim();
      } else if (Array.isArray(obj.chapters)) {
        const chTexts: string[] = [];
        const chTitles: string[] = [];
        for (const ch of obj.chapters) {
          if (typeof ch === 'string') {
            chTexts.push(ch);
          } else if (ch && typeof ch === 'object') {
            const c = ch as Record<string, unknown>;
            const ct = typeof c.title === 'string' ? c.title.trim() : '';
            const body =
              typeof c.content === 'string'
                ? c.content.trim()
                : typeof c.text === 'string'
                ? c.text.trim()
                : '';
            if (ct) chTitles.push(ct);
            if (ct || body) chTexts.push([ct, body].filter(Boolean).join('\n\n'));
          }
        }
        content = chTexts.join('\n\n').trim();
        if (chTitles.length > 0) chapters = chTitles;
      } else if (typeof obj.excerpt === 'string' && obj.excerpt.trim()) {
        content = obj.excerpt.trim();
      }

      return { content, title, author, chapters };
    }
  } catch {
    // Fallback to raw text below
  }
  return { content: raw.trim() };
}

/**
 * Safely parses an uploaded .txt, .md, .json, or .epub file into a BookItem + optional full text content.
 */
export async function parseUploadedBookFile(
  file: File,
  defaults: { lang: LanguageTrack; grade: string; genre: BookGenre }
): Promise<{ book: BookItem; content?: BookContentRecord; notice?: string }> {
  const nameWithoutExt = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  const now = new Date().toISOString();
  const bookId = `upload-${generateId()}`;
  const { grade, gradeNum } = normalizeGradeInfo(defaults.grade);

  if (ext === 'epub') {
    let notice =
      'EPUB fayl metadata sifatida qoʻshildi. Toʻliq matnni oʻqish uchun .txt, .md yoki .json variantini ham yuklashingiz mumkin.';
    let detectedTitle = nameWithoutExt || 'Yuklangan EPUB kitob';
    let detectedAuthor = 'Foydalanuvchi fayli';

    try {
      const slice = file.slice(0, 64 * 1024);
      const rough = await slice.text();
      const titleMatch = rough.match(/<dc:title[^>]*>([^<]{2,120})<\/dc:title>/i);
      const authorMatch = rough.match(/<dc:creator[^>]*>([^<]{2,80})<\/dc:creator>/i);
      if (titleMatch?.[1]?.trim()) detectedTitle = titleMatch[1].trim();
      if (authorMatch?.[1]?.trim()) detectedAuthor = authorMatch[1].trim();
    } catch {
      // Keep filename defaults cleanly
    }

    const summary = `EPUB metadata (${Math.max(1, Math.round(file.size / 1024))} KB). ${notice}`;
    const book: BookItem = {
      id: bookId,
      title: detectedTitle,
      author: detectedAuthor,
      lang: defaults.lang,
      grade,
      gradeNum,
      genre: defaults.genre,
      tags: ['epub', grade, defaults.genre.toLowerCase()],
      estMinutes: 30,
      sourceType: 'imported',
      description: summary,
      summary,
      coverTheme: normalizeCoverTheme(undefined, gradeNum),
      hasFullText: false,
      totalPages: 1,
      currentPage: 1,
      progressPct: 0,
      bookmarks: [],
      createdAt: now,
    };

    return { book, notice };
  }

  const rawText = (await file.text()).replace(/^\uFEFF/, '').trim();
  const format: 'txt' | 'md' | 'json' =
    ext === 'md' ? 'md' : ext === 'json' ? 'json' : 'txt';

  let text = rawText;
  let title = nameWithoutExt || 'Yuklangan kitob';
  let author = 'Yuklangan fayl';
  let chapters: string[] | undefined;

  if (format === 'json') {
    const parsed = extractTextFromJsonBook(rawText);
    text = parsed.content;
    if (parsed.title) title = parsed.title;
    if (parsed.author) author = parsed.author;
    if (parsed.chapters) chapters = parsed.chapters;
  } else if (format === 'md') {
    const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines[0]?.startsWith('#')) {
      title = lines[0].replace(/^#+\s*/, '').slice(0, 120) || title;
    }
    const headings = lines
      .filter((l) => /^#{1,2}\s+/.test(l))
      .map((l) => l.replace(/^#{1,2}\s+/, '').trim())
      .slice(0, 12);
    if (headings.length > 0) chapters = headings;
  }

  const pages = paginateBookText(text);
  const estMinutes = estimateReadingMinutes(text);
  const summary = `Toʻliq matn yuklangan (${format.toUpperCase()}, ${Math.max(
    1,
    Math.round(file.size / 1024)
  )} KB, ${pages.length} sahifa).`;

  const book: BookItem = {
    id: bookId,
    title,
    author,
    lang: defaults.lang,
    grade,
    gradeNum,
    genre: defaults.genre,
    tags: [format, grade, defaults.genre.toLowerCase()],
    estMinutes,
    sourceType: 'imported',
    description: summary,
    summary,
    chapters,
    coverTheme: normalizeCoverTheme(undefined, gradeNum + pages.length),
    hasFullText: text.length > 0,
    totalPages: pages.length,
    currentPage: 1,
    progressPct: 0,
    bookmarks: [],
    createdAt: now,
  };

  return {
    book,
    content:
      text.length > 0
        ? {
            bookId,
            content: text,
            format,
            updatedAt: now,
          }
        : undefined,
  };
}

export function parseBookCatalogText(
  rawText: string,
  format: 'json' | 'csv'
): { books: BookItem[]; contents: BookContentRecord[]; error?: string } {
  const trimmed = rawText.replace(/^\uFEFF/, '').trim();
  if (!trimmed) return { books: [], contents: [] };
  const now = new Date().toISOString();

  if (format === 'json') {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      const list: unknown[] | null = Array.isArray(parsed)
        ? parsed
        : parsed &&
          typeof parsed === 'object' &&
          Array.isArray((parsed as { books?: unknown }).books)
        ? (parsed as { books: unknown[] }).books
        : null;
      if (!list) {
        return {
          books: [],
          contents: [],
          error: 'JSON formatida massiv ([...]) yoki "books" kaliti boʻlishi kerak.',
        };
      }

      const books: BookItem[] = [];
      const contents: BookContentRecord[] = [];

      list
        .filter((item): item is Record<string, unknown> => !!item && typeof item === 'object')
        .forEach((item, idx) => {
          const title = String(item.title ?? item.nomi ?? '').trim();
          if (!title) return;
          const id =
            typeof item.id === 'string' && item.id.trim()
              ? item.id
              : `cat-${generateId()}`;
          const { grade, gradeNum } = normalizeGradeInfo(
            item.gradeNum ?? item.grade ?? item.sinf
          );
          const genre = normalizeGenre(item.genre ?? item.janr);
          const lang = normalizeBookLang(item.lang ?? item.language ?? item.til);
          const tags = Array.isArray(item.tags)
            ? item.tags.map((t: unknown) => String(t).trim()).filter(Boolean)
            : typeof item.tags === 'string'
            ? item.tags.split(/[;,]/).map((t: string) => t.trim()).filter(Boolean)
            : [];
          const content =
            typeof item.content === 'string' && item.content.trim()
              ? item.content.trim()
              : typeof item.text === 'string' && item.text.trim()
              ? item.text.trim()
              : '';
          const hasFullText = content.length > 0;
          const pages = hasFullText ? paginateBookText(content) : [];
          const summary =
            String(item.summary ?? item.description ?? item.tavsif ?? '').trim() ||
            (hasFullText
              ? 'Toʻliq oʻqish matni mavjud.'
              : 'Katalog/Namuna: Toʻliq matn qoʻshilmagan.');
          const chapters = Array.isArray(item.chapters)
            ? item.chapters.map((c: unknown) => String(c).trim()).filter(Boolean)
            : undefined;
          const readingMode =
            item.readingMode === 'early-reader' ||
            (hasFullText && gradeNum === 1 && content.split(/\s+/).length <= 80)
              ? 'early-reader'
              : 'standard';

          books.push({
            id,
            title,
            author: String(item.author ?? item.muallif ?? 'Katalog').trim(),
            lang,
            grade,
            gradeNum,
            genre,
            tags,
            estMinutes: Math.max(
              2,
              Number(item.estimatedMinutes ?? item.estMinutes ?? item.minutes) ||
                (hasFullText ? estimateReadingMinutes(content) : 15)
            ),
            sourceType: normalizeBookSourceType(item.sourceType, hasFullText),
            description: summary,
            summary,
            chapters,
            excerpt:
              typeof item.excerpt === 'string' ? item.excerpt.trim() : undefined,
            coverTheme: normalizeCoverTheme(item.coverTheme, idx + gradeNum),
            readingMode,
            syllableText:
              typeof item.syllableText === 'string'
                ? item.syllableText.trim()
                : undefined,
            glossary: sanitizeGlossary(item.glossary),
            comprehension: sanitizeComprehension(item.comprehension),
            hasFullText,
            totalPages: hasFullText ? pages.length : 1,
            currentPage: 1,
            progressPct: 0,
            bookmarks: [],
            createdAt: now,
          });

          if (hasFullText) {
            contents.push({
              bookId: id,
              content,
              format: 'json',
              updatedAt: now,
            });
          }
        });

      return { books, contents };
    } catch {
      return { books: [], contents: [], error: 'JSON sintaksisi notoʻgʻri.' };
    }
  }

  // CSV catalog (also supports optional `content` and `syllableText` columns for 1-click Grade 1 bulk import)
  const matrix = parseCSVMatrix(trimmed);
  if (matrix.length === 0) return { books: [], contents: [] };
  const headers = matrix[0].map((h) => h.toLowerCase().trim());
  const hasHeader =
    headers.includes('title') || headers.includes('nomi') || headers.includes('author');
  const getCol = (aliases: string[], fb: number) => {
    const i = headers.findIndex((h) => aliases.includes(h));
    return i >= 0 ? i : fb;
  };
  const titleIdx = hasHeader ? getCol(['title', 'nomi'], 0) : 0;
  const authorIdx = hasHeader ? getCol(['author', 'muallif'], 1) : 1;
  const langIdx = hasHeader ? getCol(['lang', 'language', 'til'], 2) : 2;
  const gradeIdx = hasHeader ? getCol(['grade', 'gradenum', 'sinf', 'level'], 3) : 3;
  const genreIdx = hasHeader ? getCol(['genre', 'janr'], 4) : 4;
  const minsIdx = hasHeader
    ? getCol(['estimatedminutes', 'estminutes', 'minutes', 'daqiqa'], 5)
    : 5;
  const tagsIdx = hasHeader ? getCol(['tags', 'teglar'], 6) : 6;
  const summaryIdx = hasHeader ? getCol(['summary', 'description', 'tavsif'], 7) : -1;
  const coverIdx = hasHeader ? getCol(['covertheme', 'theme'], 8) : -1;
  const contentIdx = hasHeader ? getCol(['content', 'text', 'matn'], -1) : -1;
  const syllableIdx = hasHeader ? getCol(['syllabletext', 'bogin'], -1) : -1;

  const rows = hasHeader ? matrix.slice(1) : matrix;
  const books: BookItem[] = [];
  const contents: BookContentRecord[] = [];

  rows.forEach((cells, idx) => {
    const title = (cells[titleIdx] ?? '').trim();
    if (!title) return;
    const id = `cat-${generateId()}`;
    const { grade, gradeNum } = normalizeGradeInfo(cells[gradeIdx]);
    const content = contentIdx >= 0 ? (cells[contentIdx] ?? '').trim() : '';
    const hasFullText = content.length > 0;
    const pages = hasFullText ? paginateBookText(content) : [];
    const summary =
      (summaryIdx >= 0 ? cells[summaryIdx] : '')?.trim() ||
      (hasFullText
        ? 'Toʻliq oʻqish matni mavjud.'
        : 'Katalog/Namuna: Toʻliq matn qoʻshilmagan.');
    const readingMode =
      hasFullText && gradeNum === 1 && content.split(/\s+/).length <= 80
        ? 'early-reader'
        : 'standard';

    books.push({
      id,
      title,
      author: (cells[authorIdx] ?? 'Katalog').trim(),
      lang: normalizeBookLang(cells[langIdx]),
      grade,
      gradeNum,
      genre: normalizeGenre(cells[genreIdx]),
      estMinutes: Math.max(
        2,
        Number(cells[minsIdx]) || (hasFullText ? estimateReadingMinutes(content) : 15)
      ),
      tags: (cells[tagsIdx] ?? '')
        .split(/[;|]/)
        .map((t) => t.trim())
        .filter(Boolean),
      sourceType: hasFullText ? 'imported' : 'starter-catalog',
      description: summary,
      summary,
      coverTheme: normalizeCoverTheme(
        coverIdx >= 0 ? cells[coverIdx] : undefined,
        idx + gradeNum
      ),
      readingMode,
      syllableText:
        syllableIdx >= 0 && cells[syllableIdx]?.trim()
          ? cells[syllableIdx].trim()
          : undefined,
      hasFullText,
      totalPages: hasFullText ? pages.length : 1,
      currentPage: 1,
      progressPct: 0,
      bookmarks: [],
      createdAt: now,
    });

    if (hasFullText) {
      contents.push({
        bookId: id,
        content,
        format: 'txt',
        updatedAt: now,
      });
    }
  });

  return { books, contents };
}

export function downloadGrade1TemplateJSON(): void {
  const sample = {
    title: '1-sinf oʻqish matnlari (Namuna shablon)',
    books: [
      {
        title: 'Yangi 1-sinf hikoyasi',
        author: 'Oʻqituvchi',
        grade: '1-sinf',
        language: 'uz',
        genre: 'Qisqa hikoyalar',
        estimatedMinutes: 3,
        readingMode: 'early-reader',
        content: 'Quyosh charaqladi. Gullar ochildi. Bolalar bogʻda quvonib oʻynashdi.',
        syllableText: 'Qu-yosh cha-raq-la-di. Gul-lar o-chil-di. Bo-la-lar bogʻ-da qu-vo-nib oʻy-nash-di.',
        glossary: {
          quyosh: 'yorugʻlik va issiqlik manbai',
          gullar: 'chiroyli oʻsimliklar',
        },
        comprehension: [
          {
            question: 'Bolalar qayerda oʻynashdi?',
            options: ['Bogʻda', 'Daryoda', 'Uyda'],
            correctIndex: 0,
          },
        ],
      },
    ],
  };
  downloadFile(
    '1-sinf-matn-shabloni.json',
    JSON.stringify(sample, null, 2),
    'application/json;charset=utf-8'
  );
}

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeCSVField(value: string | number): string {
  const s = String(value ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportBookCatalogJSON(books: BookItem[]): void {
  const payload = {
    exportedAt: new Date().toISOString(),
    total: books.length,
    books: books.map((b) => ({
      id: b.id,
      title: b.title,
      author: b.author,
      grade: b.grade,
      gradeNum: b.gradeNum,
      language: b.lang,
      genre: b.genre,
      estimatedMinutes: b.estMinutes,
      summary: b.summary ?? b.description,
      chapters: b.chapters ?? [],
      excerpt: b.excerpt ?? '',
      tags: b.tags,
      sourceType: b.sourceType,
      coverTheme: b.coverTheme ?? 'cobalt',
      progressPct: b.progressPct,
    })),
  };
  downloadFile(
    `kutubxona-katalog-${new Date().toISOString().slice(0, 10)}.json`,
    JSON.stringify(payload, null, 2),
    'application/json;charset=utf-8'
  );
}

export function exportBookCatalogCSV(books: BookItem[]): void {
  const header = [
    'id',
    'title',
    'author',
    'language',
    'grade',
    'genre',
    'estimatedMinutes',
    'sourceType',
    'coverTheme',
    'tags',
    'summary',
  ];
  const rows = books.map((b) =>
    [
      b.id,
      b.title,
      b.author,
      b.lang,
      b.grade,
      b.genre,
      b.estMinutes,
      b.sourceType,
      b.coverTheme ?? 'cobalt',
      b.tags.join(';'),
      b.summary ?? b.description,
    ]
      .map(escapeCSVField)
      .join(',')
  );
  downloadFile(
    `kutubxona-katalog-${new Date().toISOString().slice(0, 10)}.csv`,
    [header.join(','), ...rows].join('\n'),
    'text/csv;charset=utf-8'
  );
}

export function exportReadingNotesMarkdown(notes: BookNote[]): void {
  const lines = [
    '# Oʻqish qaydlari va iqtiboslar',
    `Sana: ${new Date().toISOString().slice(0, 10)}`,
    '',
    ...notes.flatMap((n) => [
      `## ${n.bookTitle} (sahifa ${n.page})`,
      n.quote ? `> ${n.quote}` : '',
      n.note ? n.note : '',
      '',
    ]),
  ];
  downloadFile(
    `kutubxona-qaydlari-${new Date().toISOString().slice(0, 10)}.md`,
    lines.filter((l, i, arr) => !(l === '' && arr[i - 1] === '')).join('\n'),
    'text/markdown;charset=utf-8'
  );
}

export function exportReadingNotesJSON(notes: BookNote[]): void {
  downloadFile(
    `kutubxona-qaydlari-${new Date().toISOString().slice(0, 10)}.json`,
    JSON.stringify(notes, null, 2),
    'application/json;charset=utf-8'
  );
}
