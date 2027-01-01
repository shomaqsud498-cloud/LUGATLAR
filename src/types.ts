export type LanguageTrack = 'en' | 'ru' | 'uz';

export type ReviewStatus = 'new' | 'learning' | 'mastered';

export type WordSourceType = 'verified' | 'imported' | 'generated';

export type TabId = 'flashcards' | 'words' | 'quiz' | 'errors' | 'library' | 'settings';

export type ThemeMode = 'light' | 'dark';

export type ReaderTheme = 'day' | 'sepia' | 'night';

export type QuizMode = 'multiple' | 'typed';

export type MistakeType = 'typo' | 'wrong_translation' | 'accent_case';

export type BookGenre =
  | 'Badiiy'
  | 'Ilmiy-ommabop'
  | 'Tarix'
  | 'Texnika'
  | 'Qisqa hikoyalar';

export type BookSourceType = 'verified' | 'imported' | 'starter-catalog';

export type BookCoverTheme =
  | 'cobalt'
  | 'emerald'
  | 'amber'
  | 'indigo'
  | 'teal'
  | 'slate'
  | 'rose'
  | 'stone';

export interface MultiTranslations {
  en?: string;
  ru?: string;
  uz?: string;
}

export interface Deck {
  id: string;
  name: string;
  isDefault: boolean;
  createdAt: string;
}

export interface VocabWord {
  id: string;
  lang: LanguageTrack;
  deckId: string;
  word: string;
  translation: string; // Default primary Uzbek (or fallback) translation
  translations?: MultiTranslations; // Cross-language meanings for EN<->UZ, RU<->UZ, EN<->RU
  partOfSpeech: string;
  level: string; // A1-C2 or 1-sinf..11-sinf
  sourceType: WordSourceType;
  example: string;
  exampleTranslation?: string;
  status: ReviewStatus;
  difficult: boolean;
  reviewCount: number;
  correctCount: number;
  wrongCount: number;
  srsStage: number; // 0=new, 1=1d, 2=3d, 3=7d, 4=14d, 5=30d
  nextReviewAt?: string;
  mistakeStreakClear?: number;
  activeMistake?: boolean;
  lastReviewedAt?: string;
  createdAt: string;
}

export interface MistakeLog {
  id: string;
  wordId: string;
  word: string;
  lang: LanguageTrack;
  deckId: string;
  userAnswer: string;
  expectedAnswer: string;
  type: MistakeType;
  mode: QuizMode;
  timestamp: string;
}

export interface DailyProgress {
  date: string; // YYYY-MM-DD
  reviewed: number;
  quizCorrect: number;
  quizTotal: number;
  pagesRead?: number;
  readingMinutes?: number;
}

export interface ReaderPreferences {
  fontSize: number; // 15..24
  lineHeight: number; // 1.45 | 1.7 | 2.0
  theme: ReaderTheme;
}

export interface AppSettings {
  dailyGoal: number;
  autoSpeak: boolean;
  lastLang: LanguageTrack;
  targetLang: LanguageTrack;
  lastGrade?: string;
  readerPrefs?: ReaderPreferences;
}

export interface LightweightMetaState {
  dailyHistory: DailyProgress[];
  settings: AppSettings;
  updatedAt: string;
}

export interface AppData {
  version: number;
  decks: Deck[];
  words: VocabWord[];
  dailyHistory: DailyProgress[];
  mistakeLogs: MistakeLog[];
  settings: AppSettings;
  updatedAt: string;
}

export interface BookBookmark {
  id: string;
  page: number;
  label: string;
  quote?: string;
  createdAt: string;
}

export interface BookNote {
  id: string;
  bookId: string;
  bookTitle: string;
  page: number;
  quote: string;
  note: string;
  createdAt: string;
}

export interface ComprehensionQuestion {
  question: string;
  options: string[];
  correctIndex: number;
}

export interface BookItem {
  id: string;
  title: string;
  author: string;
  lang: LanguageTrack;
  grade: string; // 1-sinf..11-sinf
  gradeNum: number; // 1..11
  genre: BookGenre;
  tags: string[];
  estMinutes: number;
  sourceType: BookSourceType;
  description: string;
  summary?: string;
  chapters?: string[];
  excerpt?: string;
  coverTheme?: BookCoverTheme;
  readingMode?: 'standard' | 'early-reader';
  syllableText?: string;
  glossary?: Record<string, string>;
  comprehension?: ComprehensionQuestion[];
  hasFullText: boolean;
  totalPages: number;
  currentPage: number;
  progressPct: number;
  lastReadAt?: string;
  bookmarks: BookBookmark[];
  createdAt: string;
}

export interface BookContentRecord {
  bookId: string;
  content: string;
  format: 'txt' | 'md' | 'json' | 'epub_meta';
  updatedAt: string;
}

export const LANGUAGE_SHORT_LABELS: Record<LanguageTrack, string> = {
  en: 'Inglizcha',
  ru: 'Ruscha',
  uz: 'Oʻzbekcha',
};

export const LANGUAGE_CODES_UPPER: Record<LanguageTrack, string> = {
  en: 'EN',
  ru: 'RU',
  uz: 'UZ',
};

export const STATUS_LABELS: Record<ReviewStatus, string> = {
  new: 'Yangi',
  learning: 'Oʻrganilmoqda',
  mastered: 'Yodlandi',
};

export const SOURCE_TYPE_LABELS: Record<WordSourceType, string> = {
  verified: 'Tasdiqlangan',
  imported: 'Import',
  generated: 'Namuna',
};

export const BOOK_SOURCE_LABELS: Record<BookSourceType, string> = {
  verified: 'Toʻliq matn',
  imported: 'Yuklangan',
  'starter-catalog': 'Katalog/Namuna',
};

export const BOOK_GENRES: BookGenre[] = [
  'Badiiy',
  'Ilmiy-ommabop',
  'Tarix',
  'Texnika',
  'Qisqa hikoyalar',
];

export const MISTAKE_TYPE_LABELS: Record<MistakeType, string> = {
  typo: 'Imlo xatosi',
  wrong_translation: 'Notoʻgʻri tarjima',
  accent_case: 'Urgʻu / registr',
};

export const PART_OF_SPEECH_OPTIONS = [
  'Ot',
  'Feʼl',
  'Sifat',
  'Ravish',
  'Ibora',
  'Boshqa',
] as const;

export const CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;

export const GRADE_LEVELS = [
  '1-sinf',
  '2-sinf',
  '3-sinf',
  '4-sinf',
  '5-sinf',
  '6-sinf',
  '7-sinf',
  '8-sinf',
  '9-sinf',
  '10-sinf',
  '11-sinf',
] as const;

export const ALL_LEVELS = [...CEFR_LEVELS, ...GRADE_LEVELS] as const;

export const SRS_INTERVAL_DAYS = [0, 1, 3, 7, 14, 30] as const;

/**
 * Helper to resolve cross-language display translation for any study pair.
 * Example: Studying EN -> RU shows Russian meaning if present, else Uzbek translation.
 */
export function getTranslationForTarget(
  word: VocabWord,
  targetLang: LanguageTrack
): { text: string; isFallback: boolean } {
  if (targetLang === word.lang) {
    return { text: word.translation, isFallback: false };
  }
  const direct = word.translations?.[targetLang]?.trim();
  if (direct) return { text: direct, isFallback: false };
  if (targetLang === 'uz' && word.translation.trim()) {
    return { text: word.translation.trim(), isFallback: false };
  }
  return { text: word.translation.trim(), isFallback: targetLang !== 'uz' };
}
