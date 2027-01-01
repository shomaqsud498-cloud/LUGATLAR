import {
  ALL_LEVELS,
  Deck,
  LanguageTrack,
  VocabWord,
  WordSourceType,
} from '../types';
import { generateId } from '../storage';
import { normalizeAnswer } from './matching';

export interface ExternalPackManifest {
  packId: string;
  title: string;
  url: string;
  description: string;
}

export const AVAILABLE_PACKS: ExternalPackManifest[] = [
  {
    packId: 'pack-1',
    title: 'Pack 1: Maktab va kundalik (A1–A2)',
    url: '/packs/pack-1.json',
    description: '15 ta tasdiqlangan EN, RU va UZ kesishgan lugʻat soʻzlari.',
  },
  {
    packId: 'pack-2',
    title: 'Pack 2: Sayohat, Texnika va B1–C1',
    url: '/packs/pack-2.json',
    description: '15 ta tasdiqlangan oʻrta va yuqori darajali EN, RU, UZ soʻzlar.',
  },
];

interface RawPackWord {
  language?: string;
  deck?: string;
  word?: string;
  translation?: string;
  translations?: { en?: string; ru?: string; uz?: string };
  partOfSpeech?: string;
  level?: string;
  example?: string;
  exampleTranslation?: string;
}

export async function fetchAndBuildPack(
  url: string,
  existingDecks: Deck[],
  existingWords: VocabWord[]
): Promise<{
  newWords: VocabWord[];
  newDecks: Deck[];
  skippedDuplicates: number;
  title: string;
}> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Toʻplam yuklanmadi (${res.status})`);
  }
  const json = (await res.json()) as {
    title?: string;
    sourceType?: WordSourceType;
    words?: RawPackWord[];
  };
  const items = Array.isArray(json.words) ? json.words : [];
  const now = new Date().toISOString();

  const decksCopy = [...existingDecks];
  const createdDecks: Deck[] = [];
  const findOrCreateDeck = (name: string) => {
    const clean = (name || 'Umumiy').trim();
    const match = decksCopy.find((d) => d.name.toLowerCase() === clean.toLowerCase());
    if (match) return match.id;
    const created: Deck = {
      id: `deck-${generateId()}`,
      name: clean,
      isDefault: false,
      createdAt: now,
    };
    decksCopy.push(created);
    createdDecks.push(created);
    return created.id;
  };

  const existingKeys = new Set(
    existingWords.map((w) => `${w.lang}::${normalizeAnswer(w.word)}`)
  );
  const newWords: VocabWord[] = [];
  let skippedDuplicates = 0;

  for (const item of items) {
    const rawLang = (item.language || 'en').toLowerCase();
    const lang: LanguageTrack =
      rawLang === 'ru' ? 'ru' : rawLang === 'uz' ? 'uz' : 'en';
    const word = (item.word || '').trim();
    const translation = (item.translation || '').trim();
    if (!word || !translation) continue;

    const key = `${lang}::${normalizeAnswer(word)}`;
    if (existingKeys.has(key)) {
      skippedDuplicates++;
      continue;
    }
    existingKeys.add(key);

    const deckId = findOrCreateDeck(item.deck || 'Umumiy');
    newWords.push({
      id: generateId(),
      lang,
      deckId,
      word,
      translation,
      translations: item.translations,
      partOfSpeech: (item.partOfSpeech || 'Ot').trim(),
      level: (item.level || 'A1').trim(),
      sourceType: json.sourceType === 'generated' ? 'generated' : 'verified',
      example: (item.example || '').trim(),
      exampleTranslation: (item.exampleTranslation || '').trim(),
      status: 'new',
      difficult: false,
      reviewCount: 0,
      correctCount: 0,
      wrongCount: 0,
      srsStage: 0,
      activeMistake: false,
      mistakeStreakClear: 0,
      createdAt: now,
    });
  }

  return {
    newWords,
    newDecks: createdDecks,
    skippedDuplicates,
    title: json.title || 'Lugʻat toʻplami',
  };
}

// Clean base vocabulary roots for deterministic starter/generated expansion.
// Clearly tagged as sourceType: 'generated' so users never confuse them with verified definitions.
const GEN_BASES: Array<{
  en: string;
  ru: string;
  uz: string;
  pos: string;
  deck: string;
}> = [
  { en: 'book', ru: 'книга', uz: 'kitob', pos: 'Ot', deck: 'Maktab' },
  { en: 'lesson', ru: 'урок', uz: 'dars', pos: 'Ot', deck: 'Maktab' },
  { en: 'road', ru: 'дорога', uz: 'yoʻl', pos: 'Ot', deck: 'Sayohat' },
  { en: 'city', ru: 'город', uz: 'shahar', pos: 'Ot', deck: 'Sayohat' },
  { en: 'screen', ru: 'экран', uz: 'ekran', pos: 'Ot', deck: 'Texnika' },
  { en: 'signal', ru: 'сигнал', uz: 'signal', pos: 'Ot', deck: 'Texnika' },
  { en: 'memory', ru: 'память', uz: 'xotira', pos: 'Ot', deck: 'Texnika' },
  { en: 'friend', ru: 'друг', uz: 'doʻst', pos: 'Ot', deck: 'Kundalik' },
  { en: 'morning', ru: 'утро', uz: 'tong', pos: 'Ot', deck: 'Kundalik' },
  { en: 'time', ru: 'время', uz: 'vaqt', pos: 'Ot', deck: 'Kundalik' },
  { en: 'plan', ru: 'план', uz: 'reja', pos: 'Ot', deck: 'Maktab' },
  { en: 'goal', ru: 'цель', uz: 'maqsad', pos: 'Ot', deck: 'Maktab' },
  { en: 'guide', ru: 'гид', uz: 'yoʻlboshchi', pos: 'Ot', deck: 'Sayohat' },
  { en: 'station', ru: 'станция', uz: 'bekat', pos: 'Ot', deck: 'Sayohat' },
  { en: 'code', ru: 'код', uz: 'kod', pos: 'Ot', deck: 'Texnika' },
  { en: 'system', ru: 'система', uz: 'tizim', pos: 'Ot', deck: 'Texnika' },
  { en: 'bright', ru: 'светлый', uz: 'yorugʻ', pos: 'Sifat', deck: 'Kundalik' },
  { en: 'fast', ru: 'быстрый', uz: 'tezkor', pos: 'Sifat', deck: 'Texnika' },
  { en: 'clear', ru: 'ясный', uz: 'aniq', pos: 'Sifat', deck: 'Maktab' },
  { en: 'calm', ru: 'спокойный', uz: 'tinch', pos: 'Sifat', deck: 'Kundalik' },
  { en: 'build', ru: 'строить', uz: 'qurmoq', pos: 'Feʼl', deck: 'Texnika' },
  { en: 'learn', ru: 'учить', uz: 'oʻrganmoq', pos: 'Feʼl', deck: 'Maktab' },
  { en: 'write', ru: 'писать', uz: 'yozmoq', pos: 'Feʼl', deck: 'Maktab' },
  { en: 'travel', ru: 'ехать', uz: 'bormoq', pos: 'Feʼl', deck: 'Sayohat' },
];

const GEN_MODIFIERS: Array<{ en: string; ru: string; uz: string }> = [
  { en: 'daily', ru: 'ежедневный', uz: 'kundalik' },
  { en: 'modern', ru: 'современный', uz: 'zamonaviy' },
  { en: 'simple', ru: 'простой', uz: 'oddiy' },
  { en: 'smart', ru: 'умный', uz: 'aqlli' },
  { en: 'active', ru: 'активный', uz: 'faol' },
  { en: 'steady', ru: 'устойчивый', uz: 'barqaror' },
  { en: 'early', ru: 'ранний', uz: 'erta' },
  { en: 'useful', ru: 'полезный', uz: 'foydali' },
  { en: 'local', ru: 'местный', uz: 'mahalliy' },
  { en: 'global', ru: 'общий', uz: 'umumiy' },
  { en: 'open', ru: 'открытый', uz: 'ochiq' },
  { en: 'safe', ru: 'надёжный', uz: 'xavfsiz' },
  { en: 'direct', ru: 'прямой', uz: 'toʻgʻridan-toʻgʻri' },
  { en: 'fresh', ru: 'свежий', uz: 'yangi' },
  { en: 'main', ru: 'главный', uz: 'asosiy' },
  { en: 'short', ru: 'короткий', uz: 'qisqa' },
  { en: 'full', ru: 'полный', uz: 'toʻliq' },
  { en: 'exact', ru: 'точный', uz: 'aniq' },
  { en: 'basic', ru: 'базовый', uz: 'boshlangʻich' },
  { en: 'core', ru: 'основной', uz: 'tayanch' },
  { en: 'wide', ru: 'широкий', uz: 'keng' },
  { en: 'deep', ru: 'глубокий', uz: 'chuqur' },
  { en: 'quiet', ru: 'тихий', uz: 'sokin' },
  { en: 'ready', ru: 'готовый', uz: 'tayyor' },
];

/**
 * Generates deterministic EN/RU/UZ practice entries up to a target count in non-blocking chunks.
 * Every entry is explicitly tagged with sourceType: 'generated'.
 */
export async function generatePracticeWordsChunked(
  targetTotal: number,
  existingWords: VocabWord[],
  existingDecks: Deck[],
  onProgress?: (done: number, total: number) => void
): Promise<{ generatedWords: VocabWord[]; newDecks: Deck[] }> {
  const needed = Math.max(0, targetTotal - existingWords.length);
  if (needed === 0) return { generatedWords: [], newDecks: [] };

  const now = new Date().toISOString();
  const decksCopy = [...existingDecks];
  const createdDecks: Deck[] = [];

  const getDeckId = (deckName: string) => {
    const found = decksCopy.find(
      (d) => d.name.toLowerCase() === deckName.toLowerCase()
    );
    if (found) return found.id;
    const created: Deck = {
      id: `deck-${generateId()}`,
      name: deckName,
      isDefault: false,
      createdAt: now,
    };
    decksCopy.push(created);
    createdDecks.push(created);
    return created.id;
  };

  const existingKeys = new Set(
    existingWords.map((w) => `${w.lang}::${normalizeAnswer(w.word)}`)
  );

  const generatedWords: VocabWord[] = [];
  const langs: LanguageTrack[] = ['en', 'ru', 'uz'];
  let seed = 0;

  while (generatedWords.length < needed && seed < needed * 3 + 5000) {
    const lang = langs[seed % 3];
    const base = GEN_BASES[Math.floor(seed / 3) % GEN_BASES.length];
    const mod =
      GEN_MODIFIERS[
        Math.floor(seed / (3 * GEN_BASES.length)) % GEN_MODIFIERS.length
      ];
    const seriesNum =
      Math.floor(seed / (3 * GEN_BASES.length * GEN_MODIFIERS.length)) + 1;
    const level = ALL_LEVELS[seed % ALL_LEVELS.length];
    seed++;

    const suffix = seriesNum > 1 ? ` #${seriesNum}` : '';
    const enPhrase = `${mod.en} ${base.en}${suffix}`;
    const ruPhrase = `${mod.ru} ${base.ru}${suffix}`;
    const uzPhrase = `${mod.uz} ${base.uz}${suffix}`;

    const primaryWord =
      lang === 'en' ? enPhrase : lang === 'ru' ? ruPhrase : uzPhrase;
    const key = `${lang}::${normalizeAnswer(primaryWord)}`;
    if (existingKeys.has(key)) continue;
    existingKeys.add(key);

    const translation =
      lang === 'uz'
        ? `${enPhrase} / ${ruPhrase}`
        : uzPhrase;

    generatedWords.push({
      id: `gen-${lang}-${seed}`,
      lang,
      deckId: getDeckId(base.deck),
      word: primaryWord,
      translation,
      translations: { en: enPhrase, ru: ruPhrase, uz: uzPhrase },
      partOfSpeech: base.pos,
      level,
      sourceType: 'generated',
      example:
        lang === 'en'
          ? `Practice phrase (${level}): "${enPhrase}".`
          : lang === 'ru'
          ? `Учебная фраза (${level}): «${ruPhrase}».`
          : `Mashq namunasi (${level}): «${uzPhrase}».`,
      exampleTranslation:
        lang === 'uz'
          ? `Inglizcha: ${enPhrase} · Ruscha: ${ruPhrase}`
          : `[Namuna — tekshirilmagan mashq yozuvi]`,
      status: 'new',
      difficult: false,
      reviewCount: 0,
      correctCount: 0,
      wrongCount: 0,
      srsStage: 0,
      activeMistake: false,
      mistakeStreakClear: 0,
      createdAt: now,
    });

    if (generatedWords.length % 250 === 0) {
      onProgress?.(generatedWords.length, needed);
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  onProgress?.(generatedWords.length, needed);
  return { generatedWords, newDecks: createdDecks };
}
