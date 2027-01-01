import { Deck, LanguageTrack, MultiTranslations, VocabWord } from '../types';
import { normalizeAnswer } from './matching';

export interface ParsedImportRow {
  rowNumber: number;
  lang: LanguageTrack;
  deckName: string;
  word: string;
  translation: string;
  translations?: MultiTranslations;
  partOfSpeech: string;
  level: string;
  example: string;
  exampleTranslation: string;
  status: 'valid' | 'duplicate' | 'invalid';
  reason?: string;
}

export interface RawImportItem {
  rowNumber: number;
  language: string;
  deck: string;
  word: string;
  translation: string;
  translations?: MultiTranslations;
  partOfSpeech: string;
  level?: string;
  example: string;
  exampleTranslation?: string;
}

export interface StarterPack {
  id: string;
  title: string;
  description: string;
  langLabel: string;
  items: Array<{
    language: LanguageTrack;
    deck: string;
    word: string;
    translation: string;
    translations?: MultiTranslations;
    partOfSpeech: string;
    level: string;
    example: string;
    exampleTranslation?: string;
  }>;
}

export const STARTER_PACKS: StarterPack[] = [
  {
    id: 'en-a1-a2',
    title: 'Inglizcha A1–A2',
    description: 'Kundalik suhbat, oʻqish va sayohatda eng koʻp uchraydigan 10 ta soʻz.',
    langLabel: 'EN ↔ UZ/RU',
    items: [
      {
        language: 'en',
        deck: 'Kundalik',
        word: 'Breakfast',
        translation: 'Nonushta',
        translations: { uz: 'Nonushta', ru: 'Завтрак' },
        partOfSpeech: 'Ot',
        level: 'A1',
        example: 'We eat breakfast together every morning.',
        exampleTranslation: 'Biz har kuni ertalab birga nonushta qilamiz.',
      },
      {
        language: 'en',
        deck: 'Kundalik',
        word: 'Neighbor',
        translation: 'Qoʻshni',
        translations: { uz: 'Qoʻshni', ru: 'Сосед' },
        partOfSpeech: 'Ot',
        level: 'A2',
        example: 'Our neighbor helped us carry the boxes.',
        exampleTranslation: 'Qoʻshnimiz qutilarni koʻtarishga yordam berdi.',
      },
      {
        language: 'en',
        deck: 'Kundalik',
        word: 'Remember',
        translation: 'Eslamoq, yodda tutmoq',
        translations: { uz: 'Eslamoq', ru: 'Помнить' },
        partOfSpeech: 'Feʼl',
        level: 'A1',
        example: 'Please remember to bring your notebook.',
        exampleTranslation: 'Iltimos, daftaringizni olib kelishni unutmang.',
      },
      {
        language: 'en',
        deck: 'Maktab',
        word: 'Library',
        translation: 'Kutubxona',
        translations: { uz: 'Kutubxona', ru: 'Библиотека' },
        partOfSpeech: 'Ot',
        level: 'A1',
        example: 'The school library is quiet and bright.',
        exampleTranslation: 'Maktab kutubxonasi tinch va yorugʻ.',
      },
      {
        language: 'en',
        deck: 'Maktab',
        word: 'Mistake',
        translation: 'Xato',
        translations: { uz: 'Xato', ru: 'Ошибка' },
        partOfSpeech: 'Ot',
        level: 'A2',
        example: 'Every mistake teaches us something useful.',
        exampleTranslation: 'Har bir xato bizga foydali saboq beradi.',
      },
      {
        language: 'en',
        deck: 'Sayohat',
        word: 'Weather',
        translation: 'Ob-havo',
        translations: { uz: 'Ob-havo', ru: 'Погода' },
        partOfSpeech: 'Ot',
        level: 'A1',
        example: 'Check the weather before leaving home.',
        exampleTranslation: 'Uydan chiqishdan oldin ob-havoni tekshiring.',
      },
      {
        language: 'en',
        deck: 'Sayohat',
        word: 'Bridge',
        translation: 'Koʻprik',
        translations: { uz: 'Koʻprik', ru: 'Мост' },
        partOfSpeech: 'Ot',
        level: 'A2',
        example: 'Walk across the bridge to reach the park.',
        exampleTranslation: 'Bogʻga yetish uchun koʻprikdan oʻting.',
      },
      {
        language: 'en',
        deck: 'Kundalik',
        word: 'Usually',
        translation: 'Odatda',
        translations: { uz: 'Odatda', ru: 'Обычно' },
        partOfSpeech: 'Ravish',
        level: 'A1',
        example: 'I usually study for thirty minutes after school.',
        exampleTranslation: 'Men odatda maktabdan keyin oʻttiz daqiqa oʻqiyman.',
      },
      {
        language: 'en',
        deck: 'Kundalik',
        word: 'Friendly',
        translation: 'Doʻstona, samimiy',
        translations: { uz: 'Doʻstona', ru: 'Дружелюбный' },
        partOfSpeech: 'Sifat',
        level: 'A1',
        example: 'Everyone in the group was very friendly.',
        exampleTranslation: 'Guruhdagi hamma juda samimiy edi.',
      },
      {
        language: 'en',
        deck: 'Kundalik',
        word: 'Enough',
        translation: 'Yetarli',
        translations: { uz: 'Yetarli', ru: 'Достаточно' },
        partOfSpeech: 'Sifat',
        level: 'A2',
        example: 'We have enough time to review all cards.',
        exampleTranslation: 'Barcha kartalarni takrorlash uchun yetarli vaqtimiz bor.',
      },
    ],
  },
  {
    id: 'ru-daily',
    title: 'Ruscha Kundalik',
    description: 'Doʻkon, koʻcha va kundalik muloqot uchun 10 ta foydali ruscha soʻz.',
    langLabel: 'RU ↔ UZ/EN',
    items: [
      {
        language: 'ru',
        deck: 'Kundalik',
        word: 'Погода',
        translation: 'Ob-havo',
        translations: { uz: 'Ob-havo', en: 'Weather' },
        partOfSpeech: 'Ot',
        level: 'A1',
        example: 'Сегодня очень тёплая и ясная погода.',
        exampleTranslation: 'Bugun juda iliq va ochiq ob-havo.',
      },
      {
        language: 'ru',
        deck: 'Kundalik',
        word: 'Встреча',
        translation: 'Uchrashuv',
        translations: { uz: 'Uchrashuv', en: 'Meeting' },
        partOfSpeech: 'Ot',
        level: 'A2',
        example: 'Наша встреча начнётся в три часа.',
        exampleTranslation: 'Uchrashuvimiz soat uchda boshlanadi.',
      },
      {
        language: 'ru',
        deck: 'Kundalik',
        word: 'Помочь',
        translation: 'Yordam bermoq',
        translations: { uz: 'Yordam bermoq', en: 'Help' },
        partOfSpeech: 'Feʼl',
        level: 'A1',
        example: 'Могу ли я помочь вам с переводом?',
        exampleTranslation: 'Tarjimada sizga yordam bera olamanmi?',
      },
      {
        language: 'ru',
        deck: 'Doʻkon',
        word: 'Скидка',
        translation: 'Chegirma',
        translations: { uz: 'Chegirma', en: 'Discount' },
        partOfSpeech: 'Ot',
        level: 'A2',
        example: 'На эти книги сейчас действует скидка.',
        exampleTranslation: 'Bu kitoblarga hozir chegirma amal qilmoqda.',
      },
      {
        language: 'ru',
        deck: 'Doʻkon',
        word: 'Цена',
        translation: 'Narx',
        translations: { uz: 'Narx', en: 'Price' },
        partOfSpeech: 'Ot',
        level: 'A1',
        example: 'Подскажите, пожалуйста, какая цена у тетради?',
        exampleTranslation: 'Ayting-chi, daftarning narxi qancha?',
      },
      {
        language: 'ru',
        deck: 'Kundalik',
        word: 'Обычно',
        translation: 'Odatda',
        translations: { uz: 'Odatda', en: 'Usually' },
        partOfSpeech: 'Ravish',
        level: 'A1',
        example: 'Я обычно учу новые слова утром.',
        exampleTranslation: 'Men odatda yangi soʻzlarni ertalab oʻrganaman.',
      },
      {
        language: 'ru',
        deck: 'Kundalik',
        word: 'Объяснить',
        translation: 'Tushuntirmoq',
        translations: { uz: 'Tushuntirmoq', en: 'Explain' },
        partOfSpeech: 'Feʼl',
        level: 'B1',
        example: 'Учитель помог объяснить сложное правило.',
        exampleTranslation: 'Oʻqituvchi murakkab qoidani tushuntirishga yordam berdi.',
      },
      {
        language: 'ru',
        deck: 'Sayohat',
        word: 'Остановка',
        translation: 'Bekat',
        translations: { uz: 'Bekat', en: 'Stop, station' },
        partOfSpeech: 'Ot',
        level: 'A2',
        example: 'Следующая остановка находится возле парка.',
        exampleTranslation: 'Keyingi bekat bogʻning yonida joylashgan.',
      },
      {
        language: 'ru',
        deck: 'Kundalik',
        word: 'Письмо',
        translation: 'Xat, maktub',
        translations: { uz: 'Xat, maktub', en: 'Letter' },
        partOfSpeech: 'Ot',
        level: 'A1',
        example: 'Я получил короткое письмо от друга.',
        exampleTranslation: 'Men doʻstimdan qisqa xat oldim.',
      },
      {
        language: 'ru',
        deck: 'Kundalik',
        word: 'Семья',
        translation: 'Oila',
        translations: { uz: 'Oila', en: 'Family' },
        partOfSpeech: 'Ot',
        level: 'A1',
        example: 'Моя семья всегда поддерживает меня.',
        exampleTranslation: 'Oilam meni doim qoʻllab-quvvatlaydi.',
      },
    ],
  },
  {
    id: 'tri-school',
    title: '3 tilli Maktab va IT',
    description: 'Inglizcha, ruscha va oʻzbekcha kesishgan 9 ta foydali soʻz.',
    langLabel: 'EN · RU · UZ',
    items: [
      {
        language: 'en',
        deck: 'Texnika',
        word: 'Backup',
        translation: 'Zaxira nusxa',
        translations: { uz: 'Zaxira nusxa', ru: 'Резервная копия' },
        partOfSpeech: 'Ot',
        level: 'B1',
        example: 'Keep a backup of your vocabulary list.',
        exampleTranslation: 'Lugʻat roʻyxatingizning zaxira nusxasini saqlang.',
      },
      {
        language: 'en',
        deck: 'Texnika',
        word: 'Keyboard',
        translation: 'Klaviatura',
        translations: { uz: 'Klaviatura', ru: 'Клавиатура' },
        partOfSpeech: 'Ot',
        level: 'A2',
        example: 'Use keyboard shortcuts to review faster.',
        exampleTranslation: 'Tezroq takrorlash uchun klaviatura tugmalaridan foydalaning.',
      },
      {
        language: 'en',
        deck: 'Texnika',
        word: 'Offline',
        translation: 'Oflayn, internetsiz',
        translations: { uz: 'Oflayn', ru: 'Офлайн' },
        partOfSpeech: 'Ravish',
        level: 'A2',
        example: 'The app works completely offline.',
        exampleTranslation: 'Ilova toʻliq oflayn ishlaydi.',
      },
      {
        language: 'ru',
        deck: 'Texnika',
        word: 'Папка',
        translation: 'Jild, papka',
        translations: { uz: 'Jild, papka', en: 'Folder' },
        partOfSpeech: 'Ot',
        level: 'A2',
        example: 'Сохраните файл в отдельную папку.',
        exampleTranslation: 'Faylni alohida jildga saqlang.',
      },
      {
        language: 'ru',
        deck: 'Texnika',
        word: 'Файл',
        translation: 'Fayl',
        translations: { uz: 'Fayl', en: 'File' },
        partOfSpeech: 'Ot',
        level: 'A1',
        example: 'Загрузите CSV-файл с новыми словами.',
        exampleTranslation: 'Yangi soʻzlar bilan CSV faylni yuklang.',
      },
      {
        language: 'ru',
        deck: 'Texnika',
        word: 'Ошибка',
        translation: 'Xato',
        translations: { uz: 'Xato', en: 'Error, mistake' },
        partOfSpeech: 'Ot',
        level: 'A2',
        example: 'Исправьте ошибку в четвёртой строке.',
        exampleTranslation: 'Toʻrtinchi qatordagi xatoni tuzating.',
      },
      {
        language: 'uz',
        deck: 'Maktab',
        word: 'Kutubxona',
        translation: 'Library / Библиотека',
        translations: { en: 'Library', ru: 'Библиотека' },
        partOfSpeech: 'Ot',
        level: '2-sinf',
        example: 'Kutubxonadan yangi kitob oldim.',
        exampleTranslation: 'I borrowed a new book from the library.',
      },
      {
        language: 'uz',
        deck: 'Texnika',
        word: 'Klaviatura',
        translation: 'Keyboard / Клавиатура',
        translations: { en: 'Keyboard', ru: 'Клавиатура' },
        partOfSpeech: 'Ot',
        level: '5-sinf',
        example: 'Klaviatura orqali tez yozish mumkin.',
        exampleTranslation: 'You can type fast using a keyboard.',
      },
      {
        language: 'uz',
        deck: 'Sayohat',
        word: 'Koʻprik',
        translation: 'Bridge / Мост',
        translations: { en: 'Bridge', ru: 'Мост' },
        partOfSpeech: 'Ot',
        level: '3-sinf',
        example: 'Daryo ustida uzun koʻprik bor.',
        exampleTranslation: 'There is a long bridge over the river.',
      },
    ],
  },
];

/**
 * RFC-4180 compliant CSV parser supporting UTF-8, Cyrillic, quoted commas, and escaped quotes.
 */
export function parseCSVMatrix(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"') {
        if (next === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field.trim());
        field = '';
      } else if (ch === '\r') {
        if (next === '\n') i++;
        row.push(field.trim());
        if (row.some((cell) => cell.length > 0)) {
          rows.push(row);
        }
        row = [];
        field = '';
      } else if (ch === '\n') {
        row.push(field.trim());
        if (row.some((cell) => cell.length > 0)) {
          rows.push(row);
        }
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }

  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) {
    rows.push(row);
  }
  return rows;
}

function normalizeHeader(h: string): string {
  return h
    .toLowerCase()
    .trim()
    .replace(/^\uFEFF/, '')
    .replace(/[ʻʼ’‘`'_\s-]/g, '');
}

function normalizeLang(val: string): LanguageTrack | null {
  const clean = val
    .toLowerCase()
    .trim()
    .replace(/[ʻʼ’‘`']/g, '');
  if (clean === 'en' || clean === 'eng' || clean === 'english' || clean === 'inglizcha') {
    return 'en';
  }
  if (clean === 'ru' || clean === 'rus' || clean === 'russian' || clean === 'ruscha') {
    return 'ru';
  }
  if (
    clean === 'uz' ||
    clean === 'uzb' ||
    clean === 'uzbek' ||
    clean === 'ozbekcha' ||
    clean === 'ozbek'
  ) {
    return 'uz';
  }
  return null;
}

function normalizePartOfSpeech(val: string): string {
  const clean = (val || '').trim();
  if (!clean) return 'Ot';
  const low = clean.toLowerCase().replace(/[ʻʼ’‘`]/g, "'");
  if (low === 'noun' || low === 'n' || low === 'существительное' || low === 'сущ' || low === 'ot') {
    return 'Ot';
  }
  if (low === 'verb' || low === 'v' || low === 'глагол' || low === 'гл' || low === "fe'l" || low === 'fel') {
    return 'Feʼl';
  }
  if (
    low === 'adjective' ||
    low === 'adj' ||
    low === 'прилагательное' ||
    low === 'прил' ||
    low === 'sifat'
  ) {
    return 'Sifat';
  }
  if (low === 'adverb' || low === 'adv' || low === 'наречие' || low === 'нар' || low === 'ravish') {
    return 'Ravish';
  }
  if (low === 'phrase' || low === 'idiom' || low === 'фраза' || low === 'выражение' || low === 'ibora') {
    return 'Ibora';
  }
  if (low === 'other' || low === 'boshqa') {
    return 'Boshqa';
  }
  return clean.slice(0, 30);
}

function makeWordKey(lang: LanguageTrack, word: string): string {
  return `${lang}::${normalizeAnswer(word)}`;
}

function validateSingleItem(
  item: RawImportItem,
  existingKeys: Set<string>,
  seenInBatch: Set<string>
): ParsedImportRow {
  const lang = normalizeLang(item.language);
  const word = (item.word || '').trim().slice(0, 120);
  const translation = (item.translation || '').trim().slice(0, 180);
  const deckName = (item.deck || '').trim().slice(0, 50) || 'Umumiy';
  const partOfSpeech = normalizePartOfSpeech(item.partOfSpeech);
  const level = (item.level || '').trim().slice(0, 20) || 'A1';
  const example = (item.example || '').trim().slice(0, 300);
  const exampleTranslation = (item.exampleTranslation || '').trim().slice(0, 300);

  if (!lang) {
    return {
      rowNumber: item.rowNumber,
      lang: 'en',
      deckName,
      word,
      translation,
      translations: item.translations,
      partOfSpeech,
      level,
      example,
      exampleTranslation,
      status: 'invalid',
      reason: 'Til "en", "ru" yoki "uz" boʻlishi kerak',
    };
  }

  if (!word) {
    return {
      rowNumber: item.rowNumber,
      lang,
      deckName,
      word,
      translation,
      translations: item.translations,
      partOfSpeech,
      level,
      example,
      exampleTranslation,
      status: 'invalid',
      reason: 'Soʻz kiritilmagan',
    };
  }

  if (!translation) {
    return {
      rowNumber: item.rowNumber,
      lang,
      deckName,
      word,
      translation,
      translations: item.translations,
      partOfSpeech,
      level,
      example,
      exampleTranslation,
      status: 'invalid',
      reason: 'Tarjima kiritilmagan',
    };
  }

  const key = makeWordKey(lang, word);
  const inExisting = existingKeys.has(key);
  const inBatch = seenInBatch.has(key);
  if (inExisting || inBatch) {
    seenInBatch.add(key);
    return {
      rowNumber: item.rowNumber,
      lang,
      deckName,
      word,
      translation,
      translations: item.translations,
      partOfSpeech,
      level,
      example,
      exampleTranslation,
      status: 'duplicate',
      reason: inExisting ? 'Lugʻatda mavjud' : 'Fayl ichida takrorlangan',
    };
  }

  seenInBatch.add(key);
  return {
    rowNumber: item.rowNumber,
    lang,
    deckName,
    word,
    translation,
    translations: item.translations,
    partOfSpeech,
    level,
    example,
    exampleTranslation,
    status: 'valid',
  };
}

export function validateParsedRows(
  rawItems: RawImportItem[],
  existingWords: VocabWord[]
): ParsedImportRow[] {
  const existingKeys = new Set(existingWords.map((w) => makeWordKey(w.lang, w.word)));
  const seenInBatch = new Set<string>();
  return rawItems.map((item) => validateSingleItem(item, existingKeys, seenInBatch));
}

function extractRawItems(
  rawText: string,
  format: 'json' | 'csv'
): { rawItems: RawImportItem[]; parseError?: string } {
  const trimmed = rawText.replace(/^\uFEFF/, '').trim();
  if (!trimmed) {
    return { rawItems: [] };
  }

  if (format === 'json') {
    try {
      const parsed = JSON.parse(trimmed);
      let list: unknown[] | null = null;
      if (Array.isArray(parsed)) {
        list = parsed;
      } else if (
        parsed &&
        typeof parsed === 'object' &&
        Array.isArray((parsed as { words?: unknown[] }).words)
      ) {
        list = (parsed as { words: unknown[] }).words;
      }
      if (!list) {
        return {
          rawItems: [],
          parseError:
            'JSON formatida massiv ([...]) yoki "words" roʻyxati boʻlishi kerak.',
        };
      }

      const rawItems: RawImportItem[] = list.map((entry, idx) => {
        const obj =
          entry && typeof entry === 'object' ? (entry as Record<string, unknown>) : {};
        const trObj =
          obj.translations && typeof obj.translations === 'object'
            ? (obj.translations as Record<string, unknown>)
            : null;
        const translations: MultiTranslations | undefined =
          trObj || obj.en || obj.ru || obj.uz
            ? {
                en:
                  typeof (trObj?.en ?? obj.en) === 'string'
                    ? String(trObj?.en ?? obj.en).trim()
                    : undefined,
                ru:
                  typeof (trObj?.ru ?? obj.ru) === 'string'
                    ? String(trObj?.ru ?? obj.ru).trim()
                    : undefined,
                uz:
                  typeof (trObj?.uz ?? obj.uz) === 'string'
                    ? String(trObj?.uz ?? obj.uz).trim()
                    : undefined,
              }
            : undefined;
        return {
          rowNumber: idx + 1,
          language: String(obj.language ?? obj.lang ?? obj.til ?? ''),
          deck: String(obj.deck ?? obj.deckName ?? obj.toplam ?? 'Umumiy'),
          word: String(obj.word ?? obj.soz ?? ''),
          translation: String(obj.translation ?? obj.tarjima ?? ''),
          translations,
          partOfSpeech: String(
            obj.partOfSpeech ?? obj.part_of_speech ?? obj.pos ?? obj.turkum ?? 'Ot'
          ),
          level: String(obj.level ?? obj.daraja ?? obj.sinf ?? 'A1'),
          example: String(obj.example ?? obj.misol ?? ''),
          exampleTranslation: String(
            obj.exampleTranslation ?? obj.example_translation ?? ''
          ),
        };
      });

      return { rawItems };
    } catch {
      return {
        rawItems: [],
        parseError:
          'JSON sintaksisi notoʻgʻri. Qavslar va qoʻshtirnoqlarni tekshiring.',
      };
    }
  }

  // CSV mode
  const matrix = parseCSVMatrix(trimmed);
  if (matrix.length === 0) return { rawItems: [] };

  const headerCandidates = matrix[0].map(normalizeHeader);
  const hasHeader =
    headerCandidates.includes('language') ||
    headerCandidates.includes('lang') ||
    headerCandidates.includes('til') ||
    headerCandidates.includes('word') ||
    headerCandidates.includes('soz') ||
    headerCandidates.includes('translation') ||
    headerCandidates.includes('tarjima');

  const getIndex = (aliases: string[], fallback: number) => {
    const idx = headerCandidates.findIndex((h) => aliases.includes(h));
    return idx >= 0 ? idx : fallback;
  };
  const getOptionalIndex = (aliases: string[]) =>
    headerCandidates.findIndex((h) => aliases.includes(h));

  const langIdx = hasHeader ? getIndex(['language', 'lang', 'til'], 0) : 0;
  const deckIdx = hasHeader ? getIndex(['deck', 'deckname', 'toplam'], 1) : 1;
  const wordIdx = hasHeader ? getIndex(['word', 'soz', 'term'], 2) : 2;
  const transIdx = hasHeader ? getIndex(['translation', 'tarjima', 'meaning'], 3) : 3;
  const posIdx = hasHeader
    ? getIndex(['partofspeech', 'pos', 'turkum', 'sozturkumi'], 4)
    : 4;
  const exIdx = hasHeader ? getIndex(['example', 'misol', 'sentence'], 5) : 5;
  const exTrIdx = hasHeader
    ? getIndex(['exampletranslation', 'misoltarjima'], 6)
    : 6;
  const levelIdx = hasHeader ? getOptionalIndex(['level', 'daraja', 'sinf']) : -1;
  const enIdx = hasHeader ? getOptionalIndex(['en', 'english', 'inglizcha']) : -1;
  const ruIdx = hasHeader ? getOptionalIndex(['ru', 'russian', 'ruscha']) : -1;
  const uzIdx = hasHeader ? getOptionalIndex(['uz', 'uzbek', 'ozbekcha']) : -1;

  const dataRows = hasHeader ? matrix.slice(1) : matrix;
  const rawItems: RawImportItem[] = dataRows.map((cells, idx) => {
    const enVal = enIdx >= 0 ? (cells[enIdx] ?? '').trim() : '';
    const ruVal = ruIdx >= 0 ? (cells[ruIdx] ?? '').trim() : '';
    const uzVal = uzIdx >= 0 ? (cells[uzIdx] ?? '').trim() : '';
    const translations: MultiTranslations | undefined =
      enVal || ruVal || uzVal
        ? {
            en: enVal || undefined,
            ru: ruVal || undefined,
            uz: uzVal || undefined,
          }
        : undefined;

    return {
      rowNumber: idx + (hasHeader ? 2 : 1),
      language: cells[langIdx] ?? '',
      deck: cells[deckIdx] ?? 'Umumiy',
      word: cells[wordIdx] ?? '',
      translation: cells[transIdx] ?? '',
      translations,
      partOfSpeech: cells[posIdx] ?? 'Ot',
      level: levelIdx >= 0 ? cells[levelIdx] ?? 'A1' : 'A1',
      example: cells[exIdx] ?? '',
      exampleTranslation: cells[exTrIdx] ?? '',
    };
  });

  return { rawItems };
}

export function parseBulkInput(
  rawText: string,
  format: 'json' | 'csv',
  existingWords: VocabWord[]
): { rows: ParsedImportRow[]; parseError?: string } {
  const { rawItems, parseError } = extractRawItems(rawText, format);
  if (parseError || rawItems.length === 0) {
    return { rows: [], parseError };
  }
  return { rows: validateParsedRows(rawItems, existingWords) };
}

/**
 * Non-blocking chunked parser/validator for large CSV/JSON imports (10,000+ rows).
 * Yields to the browser event loop every 250 rows so the progress bar stays smooth.
 */
export async function parseBulkInputChunked(
  rawText: string,
  format: 'json' | 'csv',
  existingWords: VocabWord[],
  onProgress?: (done: number, total: number) => void
): Promise<{ rows: ParsedImportRow[]; parseError?: string }> {
  const { rawItems, parseError } = extractRawItems(rawText, format);
  if (parseError || rawItems.length === 0) {
    return { rows: [], parseError };
  }

  const existingKeys = new Set(existingWords.map((w) => makeWordKey(w.lang, w.word)));
  const seenInBatch = new Set<string>();
  const rows: ParsedImportRow[] = [];
  const total = rawItems.length;
  const chunkSize = 250;

  for (let start = 0; start < total; start += chunkSize) {
    const end = Math.min(total, start + chunkSize);
    for (let i = start; i < end; i++) {
      rows.push(validateSingleItem(rawItems[i], existingKeys, seenInBatch));
    }
    onProgress?.(end, total);
    if (end < total) {
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  return { rows };
}

function escapeCSVField(value: string): string {
  const s = value ?? '';
  if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildWordsCSV(words: VocabWord[], decks: Deck[]): string {
  const deckMap = new Map(decks.map((d) => [d.id, d.name]));
  const header = [
    'language',
    'deck',
    'word',
    'translation',
    'partOfSpeech',
    'level',
    'example',
    'exampleTranslation',
    'en',
    'ru',
    'uz',
  ];
  const lines = [
    header.join(','),
    ...words.map((w) =>
      [
        w.lang,
        deckMap.get(w.deckId) ?? 'Umumiy',
        w.word,
        w.translation,
        w.partOfSpeech,
        w.level || 'A1',
        w.example,
        w.exampleTranslation ?? '',
        w.translations?.en ?? '',
        w.translations?.ru ?? '',
        w.translations?.uz ?? '',
      ]
        .map(escapeCSVField)
        .join(',')
    ),
  ];
  return '\uFEFF' + lines.join('\r\n');
}

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportWordsCSV(words: VocabWord[], decks: Deck[]): void {
  const csv = buildWordsCSV(words, decks);
  triggerDownload(
    `lugat-kartalari-${new Date().toISOString().slice(0, 10)}.csv`,
    csv,
    'text/csv;charset=utf-8'
  );
}

export function downloadSampleCSV(): void {
  const sample = [
    'language,deck,word,translation,partOfSpeech,level,example,exampleTranslation,en,ru,uz',
    'en,Maktab,Notebook,"Daftar, bloknot",Ot,A1,"Write new words in your notebook.","Yangi soʻzlarni daftaringizga yozing.",Notebook,Тетрадь,Daftar',
    'ru,Sayohat,Улица,"Koʻcha, yoʻl",Ot,A1,"Эта тихая улица ведёт к вокзалу.","Bu tinch koʻcha vokzalga olib boradi.",Street,Улица,Koʻcha',
    'uz,Texnika,Klaviatura,"Keyboard / Клавиатура",Ot,5-sinf,"Klaviatura orqali tez yozish mumkin.","You can type fast using a keyboard.",Keyboard,Клавиатура,Klaviatura',
  ].join('\r\n');
  triggerDownload('lugat-shablon.csv', '\uFEFF' + sample, 'text/csv;charset=utf-8');
}

export function downloadSampleJSON(): void {
  const sample = [
    {
      language: 'en',
      deck: 'Maktab',
      word: 'Notebook',
      translation: 'Daftar, bloknot',
      translations: { uz: 'Daftar', ru: 'Тетрадь' },
      partOfSpeech: 'Ot',
      level: 'A1',
      example: 'Write new words in your notebook.',
    },
    {
      language: 'ru',
      deck: 'Sayohat',
      word: 'Улица',
      translation: 'Koʻcha',
      translations: { uz: 'Koʻcha', en: 'Street' },
      partOfSpeech: 'Ot',
      level: 'A1',
      example: 'Эта тихая улица ведёт к вокзалу.',
    },
    {
      language: 'uz',
      deck: 'Texnika',
      word: 'Klaviatura',
      translation: 'Keyboard / Клавиатура',
      translations: { en: 'Keyboard', ru: 'Клавиатура' },
      partOfSpeech: 'Ot',
      level: '5-sinf',
      example: 'Klaviatura orqali tez yozish mumkin.',
    },
  ];
  triggerDownload(
    'lugat-shablon.json',
    JSON.stringify(sample, null, 2),
    'application/json;charset=utf-8'
  );
}
