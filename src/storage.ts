import {
  AppData,
  AppSettings,
  DailyProgress,
  Deck,
  LanguageTrack,
  LightweightMetaState,
  MistakeLog,
  MistakeType,
  ReviewStatus,
  VocabWord,
  WordSourceType,
} from './types';

export const LEGACY_STORAGE_KEY = 'lugat_kartalari_v1';
export const META_STORAGE_KEY = 'lugat_kartalari_meta_v2';
export const THEME_KEY = 'lugat_kartalari_theme';

export function getTodayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computeDailyStreak(history: DailyProgress[]): number {
  const activeDates = new Set(
    history
      .filter(
        (h) =>
          h.reviewed > 0 ||
          h.quizTotal > 0 ||
          (h.pagesRead ?? 0) > 0 ||
          (h.readingMinutes ?? 0) > 0
      )
      .map((h) => h.date)
  );
  if (activeDates.size === 0) return 0;

  let streak = 0;
  const cursor = new Date();
  const todayKey = getTodayKey(cursor);

  if (!activeDates.has(todayKey)) {
    cursor.setDate(cursor.getDate() - 1);
    if (!activeDates.has(getTodayKey(cursor))) {
      return 0;
    }
  }

  while (activeDates.has(getTodayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export function getDefaultSettings(): AppSettings {
  return {
    dailyGoal: 20,
    autoSpeak: false,
    lastLang: 'en',
    targetLang: 'uz',
    lastGrade: 'all',
    readerPrefs: {
      fontSize: 18,
      lineHeight: 1.7,
      theme: 'day',
    },
  };
}

export function loadLightweightMeta(): LightweightMetaState {
  const now = new Date().toISOString();
  const today = getTodayKey();
  const yest = new Date();
  yest.setDate(yest.getDate() - 1);
  const yesterday = getTodayKey(yest);

  const fallback: LightweightMetaState = {
    dailyHistory: [
      { date: yesterday, reviewed: 12, quizCorrect: 8, quizTotal: 10, pagesRead: 3, readingMinutes: 10 },
      { date: today, reviewed: 6, quizCorrect: 4, quizTotal: 5, pagesRead: 0, readingMinutes: 0 },
    ],
    settings: getDefaultSettings(),
    updatedAt: now,
  };

  try {
    const raw = localStorage.getItem(META_STORAGE_KEY);
    if (!raw) {
      // Check legacy localStorage key for settings/history migration
      const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacyRaw) {
        const legacy = JSON.parse(legacyRaw);
        return {
          dailyHistory: Array.isArray(legacy?.dailyHistory)
            ? legacy.dailyHistory
            : fallback.dailyHistory,
          settings: {
            ...getDefaultSettings(),
            dailyGoal: Math.min(200, Math.max(5, Math.floor(Number(legacy?.settings?.dailyGoal) || 20))),
            autoSpeak: Boolean(legacy?.settings?.autoSpeak),
            lastLang:
              legacy?.settings?.lastLang === 'ru'
                ? 'ru'
                : legacy?.settings?.lastLang === 'uz'
                ? 'uz'
                : 'en',
            targetLang:
              legacy?.settings?.targetLang === 'en' || legacy?.settings?.targetLang === 'ru'
                ? legacy.settings.targetLang
                : 'uz',
          },
          updatedAt: now,
        };
      }
      return fallback;
    }
    const parsed = JSON.parse(raw);
    const rp = parsed?.settings?.readerPrefs;
    return {
      dailyHistory: Array.isArray(parsed?.dailyHistory) ? parsed.dailyHistory : [],
      settings: {
        dailyGoal: Math.min(200, Math.max(5, Math.floor(Number(parsed?.settings?.dailyGoal) || 20))),
        autoSpeak: Boolean(parsed?.settings?.autoSpeak),
        lastLang:
          parsed?.settings?.lastLang === 'ru'
            ? 'ru'
            : parsed?.settings?.lastLang === 'uz'
            ? 'uz'
            : 'en',
        targetLang:
          parsed?.settings?.targetLang === 'en'
            ? 'en'
            : parsed?.settings?.targetLang === 'ru'
            ? 'ru'
            : 'uz',
        lastGrade:
          typeof parsed?.settings?.lastGrade === 'string' && parsed.settings.lastGrade
            ? parsed.settings.lastGrade
            : 'all',
        readerPrefs: {
          fontSize: Math.min(24, Math.max(15, Number(rp?.fontSize) || 18)),
          lineHeight: rp?.lineHeight === 1.45 || rp?.lineHeight === 2.0 ? rp.lineHeight : 1.7,
          theme: rp?.theme === 'sepia' || rp?.theme === 'night' ? rp.theme : 'day',
        },
      },
      updatedAt: typeof parsed?.updatedAt === 'string' ? parsed.updatedAt : now,
    };
  } catch {
    return fallback;
  }
}

export function saveLightweightMeta(meta: LightweightMetaState): void {
  try {
    localStorage.setItem(
      META_STORAGE_KEY,
      JSON.stringify({ ...meta, updatedAt: new Date().toISOString() })
    );
  } catch {
    // ignore quota issues
  }
}

export function createInitialData(): AppData {
  const now = new Date().toISOString();
  const today = getTodayKey();
  const yest = new Date();
  yest.setDate(yest.getDate() - 1);
  const yesterday = getTodayKey(yest);

  const decks: Deck[] = [
    { id: 'deck-maktab', name: 'Maktab', isDefault: true, createdAt: now },
    { id: 'deck-sayohat', name: 'Sayohat', isDefault: true, createdAt: now },
    { id: 'deck-texnika', name: 'Texnika', isDefault: true, createdAt: now },
    { id: 'deck-kundalik', name: 'Kundalik', isDefault: true, createdAt: now },
  ];

  const seedWords: Array<{
    lang: LanguageTrack;
    deckId: string;
    word: string;
    translation: string;
    translations: { en?: string; ru?: string; uz?: string };
    partOfSpeech: string;
    level: string;
    example: string;
    exampleTranslation: string;
    status: ReviewStatus;
    difficult: boolean;
  }> = [
    // English (12 verified core words)
    {
      lang: 'en', deckId: 'deck-maktab', word: 'Knowledge', translation: 'Bilim',
      translations: { uz: 'Bilim', ru: 'Знание' }, partOfSpeech: 'Ot', level: 'A2',
      example: 'Knowledge grows when you share it with others.',
      exampleTranslation: 'Bilim boshqalar bilan boʻlishilganda ortadi.',
      status: 'mastered', difficult: false,
    },
    {
      lang: 'en', deckId: 'deck-maktab', word: 'Improve', translation: 'Yaxshilamoq',
      translations: { uz: 'Yaxshilamoq', ru: 'Улучшать' }, partOfSpeech: 'Feʼl', level: 'A2',
      example: 'Daily reading helps you improve your vocabulary.',
      exampleTranslation: 'Har kunlik mutolaa lugʻatingizni yaxshilaydi.',
      status: 'learning', difficult: false,
    },
    {
      lang: 'en', deckId: 'deck-maktab', word: 'Curiosity', translation: 'Qiziquvchanlik',
      translations: { uz: 'Qiziquvchanlik', ru: 'Любопытство' }, partOfSpeech: 'Ot', level: 'B1',
      example: 'Curiosity leads students to discover new ideas.',
      exampleTranslation: 'Qiziquvchanlik oʻquvchilarni yangi gʻoyalarga yetaklaydi.',
      status: 'learning', difficult: true,
    },
    {
      lang: 'en', deckId: 'deck-maktab', word: 'Schedule', translation: 'Jadval',
      translations: { uz: 'Jadval', ru: 'Расписание' }, partOfSpeech: 'Ot', level: 'A2',
      example: 'Check the lesson schedule for tomorrow morning.',
      exampleTranslation: 'Ertaga ertalabki dars jadvalini tekshiring.',
      status: 'new', difficult: false,
    },
    {
      lang: 'en', deckId: 'deck-sayohat', word: 'Journey', translation: 'Sayohat, safar',
      translations: { uz: 'Sayohat, safar', ru: 'Путешествие' }, partOfSpeech: 'Ot', level: 'A2',
      example: 'Our train journey to Samarkand took two hours.',
      exampleTranslation: 'Samarqandga poyezd safarimiz ikki soat davom etdi.',
      status: 'mastered', difficult: false,
    },
    {
      lang: 'en', deckId: 'deck-sayohat', word: 'Departure', translation: 'Joʻnash',
      translations: { uz: 'Joʻnash', ru: 'Отправление' }, partOfSpeech: 'Ot', level: 'B1',
      example: 'The departure time is printed on your ticket.',
      exampleTranslation: 'Joʻnash vaqti chiptangizda yozilgan.',
      status: 'learning', difficult: true,
    },
    {
      lang: 'en', deckId: 'deck-sayohat', word: 'Reliable', translation: 'Ishonchli',
      translations: { uz: 'Ishonchli', ru: 'Надёжный' }, partOfSpeech: 'Sifat', level: 'B1',
      example: 'She is a reliable friend.',
      exampleTranslation: 'U ishonchli doʻst.',
      status: 'learning', difficult: false,
    },
    {
      lang: 'en', deckId: 'deck-sayohat', word: 'Direction', translation: 'Yoʻnalish',
      translations: { uz: 'Yoʻnalish', ru: 'Направление' }, partOfSpeech: 'Ot', level: 'A2',
      example: 'We asked a local guide for the right direction.',
      exampleTranslation: 'Biz yoʻlboshchidan toʻgʻri yoʻnalishni soʻradik.',
      status: 'new', difficult: false,
    },
    {
      lang: 'en', deckId: 'deck-texnika', word: 'Device', translation: 'Qurilma',
      translations: { uz: 'Qurilma', ru: 'Устройство' }, partOfSpeech: 'Ot', level: 'A2',
      example: 'This app works smoothly on every mobile device.',
      exampleTranslation: 'Bu ilova har qanday qurilmada silliq ishlaydi.',
      status: 'mastered', difficult: false,
    },
    {
      lang: 'en', deckId: 'deck-texnika', word: 'Password', translation: 'Parol',
      translations: { uz: 'Parol', ru: 'Пароль' }, partOfSpeech: 'Ot', level: 'A1',
      example: 'Always create a strong password for your account.',
      exampleTranslation: 'Doim kuchli parol yarating.',
      status: 'new', difficult: false,
    },
    {
      lang: 'en', deckId: 'deck-kundalik', word: 'Breakfast', translation: 'Nonushta',
      translations: { uz: 'Nonushta', ru: 'Завтрак' }, partOfSpeech: 'Ot', level: 'A1',
      example: 'We eat breakfast together every morning.',
      exampleTranslation: 'Biz har ertalab birga nonushta qilamiz.',
      status: 'new', difficult: false,
    },
    {
      lang: 'en', deckId: 'deck-kundalik', word: 'Opportunity', translation: 'Imkoniyat',
      translations: { uz: 'Imkoniyat', ru: 'Возможность' }, partOfSpeech: 'Ot', level: 'B2',
      example: 'Every new language opens a new opportunity.',
      exampleTranslation: 'Har bir yangi til yangi imkoniyat ochadi.',
      status: 'new', difficult: false,
    },

    // Russian (12 verified core words)
    {
      lang: 'ru', deckId: 'deck-maktab', word: 'Знание', translation: 'Bilim',
      translations: { uz: 'Bilim', en: 'Knowledge' }, partOfSpeech: 'Ot', level: 'A2',
      example: 'Знание языков открывает новые возможности.',
      exampleTranslation: 'Tillarni bilish yangi imkoniyatlar ochadi.',
      status: 'mastered', difficult: false,
    },
    {
      lang: 'ru', deckId: 'deck-maktab', word: 'Учебник', translation: 'Darslik',
      translations: { uz: 'Darslik', en: 'Textbook' }, partOfSpeech: 'Ot', level: 'A1',
      example: 'Откройте учебник на десятой странице.',
      exampleTranslation: 'Darslikning oʻninchi sahifasini oching.',
      status: 'new', difficult: false,
    },
    {
      lang: 'ru', deckId: 'deck-maktab', word: 'Расписание', translation: 'Jadval',
      translations: { uz: 'Jadval', en: 'Schedule' }, partOfSpeech: 'Ot', level: 'A2',
      example: 'Завтра изменилось расписание уроков.',
      exampleTranslation: 'Ertaga dars jadvali oʻzgardi.',
      status: 'learning', difficult: true,
    },
    {
      lang: 'ru', deckId: 'deck-maktab', word: 'Повторять', translation: 'Takrorlamoq',
      translations: { uz: 'Takrorlamoq', en: 'Repeat, review' }, partOfSpeech: 'Feʼl', level: 'A2',
      example: 'Полезно повторять слова каждый день.',
      exampleTranslation: 'Soʻzlarni har kuni takrorlash foydali.',
      status: 'learning', difficult: false,
    },
    {
      lang: 'ru', deckId: 'deck-sayohat', word: 'Путешествие', translation: 'Sayohat',
      translations: { uz: 'Sayohat', en: 'Journey' }, partOfSpeech: 'Ot', level: 'A2',
      example: 'Путешествие по Хиве запомнится надолго.',
      exampleTranslation: 'Xiva boʻylab sayohat uzoq yodda qoladi.',
      status: 'mastered', difficult: false,
    },
    {
      lang: 'ru', deckId: 'deck-sayohat', word: 'Вокзал', translation: 'Vokzal, bekat',
      translations: { uz: 'Vokzal, bekat', en: 'Train station' }, partOfSpeech: 'Ot', level: 'A2',
      example: 'Поезд прибывает на вокзал в восемь.',
      exampleTranslation: 'Poyezd vokzalga sakkizda yetib keladi.',
      status: 'new', difficult: false,
    },
    {
      lang: 'ru', deckId: 'deck-sayohat', word: 'Билет', translation: 'Chipta',
      translations: { uz: 'Chipta', en: 'Ticket' }, partOfSpeech: 'Ot', level: 'A1',
      example: 'Проверьте билет перед входом.',
      exampleTranslation: 'Kirishdan oldin chiptani tekshiring.',
      status: 'new', difficult: false,
    },
    {
      lang: 'ru', deckId: 'deck-kundalik', word: 'Встреча', translation: 'Uchrashuv',
      translations: { uz: 'Uchrashuv', en: 'Meeting' }, partOfSpeech: 'Ot', level: 'A2',
      example: 'Завтра у нас встреча.',
      exampleTranslation: 'Ertaga bizda uchrashuv bor.',
      status: 'new', difficult: false,
    },
    {
      lang: 'ru', deckId: 'deck-kundalik', word: 'Надёжный', translation: 'Ishonchli',
      translations: { uz: 'Ishonchli', en: 'Reliable' }, partOfSpeech: 'Sifat', level: 'B1',
      example: 'Надёжный друг всегда поддержит.',
      exampleTranslation: 'Ishonchli doʻst doim qoʻllab-quvvatlaydi.',
      status: 'new', difficult: false,
    },
    {
      lang: 'ru', deckId: 'deck-texnika', word: 'Устройство', translation: 'Qurilma',
      translations: { uz: 'Qurilma', en: 'Device' }, partOfSpeech: 'Ot', level: 'B1',
      example: 'Сохраняйте данные на своём устройстве.',
      exampleTranslation: 'Maʼlumotlarni qurilmangizda saqlang.',
      status: 'learning', difficult: false,
    },
    {
      lang: 'ru', deckId: 'deck-texnika', word: 'Поиск', translation: 'Qidiruv',
      translations: { uz: 'Qidiruv', en: 'Search' }, partOfSpeech: 'Ot', level: 'A2',
      example: 'Быстрый поиск находит слово мгновенно.',
      exampleTranslation: 'Tezkor qidiruv soʻzni darhol topadi.',
      status: 'new', difficult: false,
    },
    {
      lang: 'ru', deckId: 'deck-texnika', word: 'Пароль', translation: 'Parol',
      translations: { uz: 'Parol', en: 'Password' }, partOfSpeech: 'Ot', level: 'A1',
      example: 'Используйте сложный пароль.',
      exampleTranslation: 'Murakkab paroldan foydalaning.',
      status: 'mastered', difficult: false,
    },

    // Uzbek (12 verified core words for UZ->EN / UZ->RU cross-study)
    {
      lang: 'uz', deckId: 'deck-maktab', word: 'Bilim', translation: 'Knowledge / Знание',
      translations: { en: 'Knowledge', ru: 'Знание' }, partOfSpeech: 'Ot', level: '2-sinf',
      example: 'Bilim olish har bir inson uchun muhim.',
      exampleTranslation: 'Gaining knowledge is important for everyone.',
      status: 'mastered', difficult: false,
    },
    {
      lang: 'uz', deckId: 'deck-maktab', word: 'Darslik', translation: 'Textbook / Учебник',
      translations: { en: 'Textbook', ru: 'Учебник' }, partOfSpeech: 'Ot', level: '1-sinf',
      example: 'Darslikdagi mashqlarni bajarib keldim.',
      exampleTranslation: 'I completed the exercises in the textbook.',
      status: 'new', difficult: false,
    },
    {
      lang: 'uz', deckId: 'deck-maktab', word: 'Jadval', translation: 'Schedule / Расписание',
      translations: { en: 'Schedule', ru: 'Расписание' }, partOfSpeech: 'Ot', level: '3-sinf',
      example: 'Bugungi dars jadvalini koʻrib chiqdim.',
      exampleTranslation: 'I checked today’s lesson schedule.',
      status: 'learning', difficult: false,
    },
    {
      lang: 'uz', deckId: 'deck-maktab', word: 'Qiziquvchanlik', translation: 'Curiosity / Любопытство',
      translations: { en: 'Curiosity', ru: 'Любопытство' }, partOfSpeech: 'Ot', level: '7-sinf',
      example: 'Qiziquvchanlik yangi kashfiyotlarga boshlaydi.',
      exampleTranslation: 'Curiosity leads to new discoveries.',
      status: 'new', difficult: false,
    },
    {
      lang: 'uz', deckId: 'deck-sayohat', word: 'Sayohat', translation: 'Journey / Путешествие',
      translations: { en: 'Journey', ru: 'Путешествие' }, partOfSpeech: 'Ot', level: '4-sinf',
      example: 'Yozgi sayohatimiz Samarqandda oʻtdi.',
      exampleTranslation: 'Our summer journey took place in Samarkand.',
      status: 'new', difficult: false,
    },
    {
      lang: 'uz', deckId: 'deck-sayohat', word: 'Chipta', translation: 'Ticket / Билет',
      translations: { en: 'Ticket', ru: 'Билет' }, partOfSpeech: 'Ot', level: '3-sinf',
      example: 'Poyezdga chipta oldindan sotib olindi.',
      exampleTranslation: 'The train ticket was bought in advance.',
      status: 'new', difficult: false,
    },
    {
      lang: 'uz', deckId: 'deck-sayohat', word: 'Yoʻnalish', translation: 'Direction / Направление',
      translations: { en: 'Direction', ru: 'Направление' }, partOfSpeech: 'Ot', level: '6-sinf',
      example: 'Xaritadan toʻgʻri yoʻnalishni topdik.',
      exampleTranslation: 'We found the right direction on the map.',
      status: 'new', difficult: false,
    },
    {
      lang: 'uz', deckId: 'deck-texnika', word: 'Qurilma', translation: 'Device / Устройство',
      translations: { en: 'Device', ru: 'Устройство' }, partOfSpeech: 'Ot', level: '5-sinf',
      example: 'Yangi qurilma juda tez ishlaydi.',
      exampleTranslation: 'The new device works very fast.',
      status: 'mastered', difficult: false,
    },
    {
      lang: 'uz', deckId: 'deck-texnika', word: 'Qidiruv', translation: 'Search / Поиск',
      translations: { en: 'Search', ru: 'Поиск' }, partOfSpeech: 'Ot', level: '6-sinf',
      example: 'Qidiruv orqali soʻzni soniyada topasiz.',
      exampleTranslation: 'You can find any word in a second using search.',
      status: 'new', difficult: false,
    },
    {
      lang: 'uz', deckId: 'deck-texnika', word: 'Parol', translation: 'Password / Пароль',
      translations: { en: 'Password', ru: 'Пароль' }, partOfSpeech: 'Ot', level: '8-sinf',
      example: 'Parolni xavfsiz joyda saqlang.',
      exampleTranslation: 'Keep your password in a safe place.',
      status: 'new', difficult: false,
    },
    {
      lang: 'uz', deckId: 'deck-kundalik', word: 'Nonushta', translation: 'Breakfast / Завтрак',
      translations: { en: 'Breakfast', ru: 'Завтрак' }, partOfSpeech: 'Ot', level: '2-sinf',
      example: 'Ertalab foydali nonushta qildim.',
      exampleTranslation: 'I had a healthy breakfast in the morning.',
      status: 'new', difficult: false,
    },
    {
      lang: 'uz', deckId: 'deck-kundalik', word: 'Imkoniyat', translation: 'Opportunity / Возможность',
      translations: { en: 'Opportunity', ru: 'Возможность' }, partOfSpeech: 'Ot', level: '9-sinf',
      example: 'Bu musobaqa yaxshi imkoniyat beradi.',
      exampleTranslation: 'This competition gives a great opportunity.',
      status: 'new', difficult: false,
    },
  ];

  const words: VocabWord[] = seedWords.map((w) => ({
    ...w,
    id: generateId(),
    sourceType: 'verified',
    reviewCount: w.status === 'mastered' ? 3 : w.status === 'learning' ? 1 : 0,
    correctCount: w.status === 'mastered' ? 3 : w.status === 'learning' ? 1 : 0,
    wrongCount: w.difficult ? 1 : 0,
    srsStage: w.status === 'mastered' ? 3 : w.status === 'learning' ? 1 : 0,
    activeMistake: w.difficult,
    mistakeStreakClear: 0,
    createdAt: now,
  }));

  const curiosityWord = words.find((w) => w.word === 'Curiosity');
  const departureWord = words.find((w) => w.word === 'Departure');
  const raspisanieWord = words.find((w) => w.word === 'Расписание');

  const mistakeLogs: MistakeLog[] = [
    ...(curiosityWord
      ? [
          {
            id: generateId(),
            wordId: curiosityWord.id,
            word: curiosityWord.word,
            lang: curiosityWord.lang,
            deckId: curiosityWord.deckId,
            userAnswer: 'Qiziquvchilik',
            expectedAnswer: curiosityWord.translation,
            type: 'typo' as MistakeType,
            mode: 'typed' as const,
            timestamp: now,
          },
        ]
      : []),
    ...(departureWord
      ? [
          {
            id: generateId(),
            wordId: departureWord.id,
            word: departureWord.word,
            lang: departureWord.lang,
            deckId: departureWord.deckId,
            userAnswer: 'Yetib kelish',
            expectedAnswer: departureWord.translation,
            type: 'wrong_translation' as MistakeType,
            mode: 'multiple' as const,
            timestamp: now,
          },
        ]
      : []),
    ...(raspisanieWord
      ? [
          {
            id: generateId(),
            wordId: raspisanieWord.id,
            word: raspisanieWord.word,
            lang: raspisanieWord.lang,
            deckId: raspisanieWord.deckId,
            userAnswer: 'jadval',
            expectedAnswer: raspisanieWord.translation,
            type: 'accent_case' as MistakeType,
            mode: 'typed' as const,
            timestamp: now,
          },
        ]
      : []),
  ];

  return {
    version: 2,
    decks,
    words,
    dailyHistory: [
      { date: yesterday, reviewed: 12, quizCorrect: 8, quizTotal: 10 },
      { date: today, reviewed: 6, quizCorrect: 4, quizTotal: 5 },
    ],
    mistakeLogs,
    settings: getDefaultSettings(),
    updatedAt: now,
  };
}

const VALID_STATUSES = new Set<ReviewStatus>(['new', 'learning', 'mastered']);
const VALID_SOURCES = new Set<WordSourceType>(['verified', 'imported', 'generated']);

export function validateAppData(input: unknown): AppData | null {
  if (!input || typeof input !== 'object') return null;
  const obj = input as Record<string, unknown>;
  if (!Array.isArray(obj.words) || !Array.isArray(obj.decks)) return null;

  const decks: Deck[] = obj.decks
    .filter((d): d is Record<string, unknown> => !!d && typeof d === 'object')
    .map((d) => ({
      id: typeof d.id === 'string' && d.id.trim() ? d.id : generateId(),
      name:
        typeof d.name === 'string' && d.name.trim()
          ? d.name.trim().slice(0, 50)
          : 'Toʻplam',
      isDefault: Boolean(d.isDefault),
      createdAt:
        typeof d.createdAt === 'string' ? d.createdAt : new Date().toISOString(),
    }));

  if (decks.length === 0) {
    decks.push({
      id: 'deck-umumiy',
      name: 'Umumiy',
      isDefault: true,
      createdAt: new Date().toISOString(),
    });
  }

  const validDeckIds = new Set(decks.map((d) => d.id));
  const fallbackDeckId = decks[0].id;

  const words: VocabWord[] = obj.words
    .filter((w): w is Record<string, unknown> => !!w && typeof w === 'object')
    .map((w) => {
      const status: ReviewStatus =
        typeof w.status === 'string' && VALID_STATUSES.has(w.status as ReviewStatus)
          ? (w.status as ReviewStatus)
          : 'new';
      const lang: LanguageTrack =
        w.lang === 'ru' ? 'ru' : w.lang === 'uz' ? 'uz' : 'en';
      const deckId =
        typeof w.deckId === 'string' && validDeckIds.has(w.deckId)
          ? w.deckId
          : fallbackDeckId;
      const sourceType: WordSourceType =
        typeof w.sourceType === 'string' && VALID_SOURCES.has(w.sourceType as WordSourceType)
          ? (w.sourceType as WordSourceType)
          : 'imported';
      const trObj =
        w.translations && typeof w.translations === 'object'
          ? (w.translations as Record<string, unknown>)
          : undefined;
      return {
        id: typeof w.id === 'string' && w.id.trim() ? w.id : generateId(),
        lang,
        deckId,
        word: typeof w.word === 'string' ? w.word.trim().slice(0, 120) : '',
        translation:
          typeof w.translation === 'string' ? w.translation.trim().slice(0, 180) : '',
        translations: trObj
          ? {
              en: typeof trObj.en === 'string' ? trObj.en : undefined,
              ru: typeof trObj.ru === 'string' ? trObj.ru : undefined,
              uz: typeof trObj.uz === 'string' ? trObj.uz : undefined,
            }
          : undefined,
        partOfSpeech:
          typeof w.partOfSpeech === 'string' && w.partOfSpeech.trim()
            ? w.partOfSpeech.trim().slice(0, 30)
            : 'Ot',
        level:
          typeof w.level === 'string' && w.level.trim()
            ? w.level.trim().slice(0, 20)
            : 'A1',
        sourceType,
        example: typeof w.example === 'string' ? w.example.trim().slice(0, 300) : '',
        exampleTranslation:
          typeof w.exampleTranslation === 'string'
            ? w.exampleTranslation.trim().slice(0, 300)
            : '',
        status,
        difficult: Boolean(w.difficult),
        reviewCount: Math.max(0, Math.floor(Number(w.reviewCount) || 0)),
        correctCount: Math.max(0, Math.floor(Number(w.correctCount) || 0)),
        wrongCount: Math.max(0, Math.floor(Number(w.wrongCount) || 0)),
        srsStage: Math.min(5, Math.max(0, Math.floor(Number(w.srsStage) || 0))),
        nextReviewAt:
          typeof w.nextReviewAt === 'string' ? w.nextReviewAt : undefined,
        mistakeStreakClear: Math.max(0, Math.floor(Number(w.mistakeStreakClear) || 0)),
        activeMistake:
          typeof w.activeMistake === 'boolean'
            ? w.activeMistake
            : Boolean(w.difficult && Number(w.wrongCount) > 0),
        lastReviewedAt:
          typeof w.lastReviewedAt === 'string' ? w.lastReviewedAt : undefined,
        createdAt:
          typeof w.createdAt === 'string' ? w.createdAt : new Date().toISOString(),
      };
    })
    .filter((w) => w.word.length > 0 && w.translation.length > 0);

  const rawHistory = Array.isArray(obj.dailyHistory) ? obj.dailyHistory : [];
  const dailyHistory: DailyProgress[] = rawHistory
    .filter((h): h is Record<string, unknown> => !!h && typeof h === 'object')
    .map((h) => ({
      date:
        typeof h.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(h.date)
          ? h.date
          : getTodayKey(),
      reviewed: Math.max(0, Math.floor(Number(h.reviewed) || 0)),
      quizCorrect: Math.max(0, Math.floor(Number(h.quizCorrect) || 0)),
      quizTotal: Math.max(0, Math.floor(Number(h.quizTotal) || 0)),
    }));

  const validMistakeTypes = new Set<MistakeType>([
    'typo',
    'wrong_translation',
    'accent_case',
  ]);
  const rawLogs = Array.isArray(obj.mistakeLogs) ? obj.mistakeLogs : [];
  const mistakeLogs: MistakeLog[] = rawLogs
    .filter((l): l is Record<string, unknown> => !!l && typeof l === 'object')
    .map((l) => ({
      id: typeof l.id === 'string' && l.id.trim() ? l.id : generateId(),
      wordId: typeof l.wordId === 'string' ? l.wordId : '',
      word: typeof l.word === 'string' ? l.word.slice(0, 120) : '',
      lang: (l.lang === 'ru' ? 'ru' : l.lang === 'uz' ? 'uz' : 'en') as LanguageTrack,
      deckId: typeof l.deckId === 'string' ? l.deckId : fallbackDeckId,
      userAnswer: typeof l.userAnswer === 'string' ? l.userAnswer.slice(0, 160) : '',
      expectedAnswer:
        typeof l.expectedAnswer === 'string' ? l.expectedAnswer.slice(0, 160) : '',
      type:
        typeof l.type === 'string' && validMistakeTypes.has(l.type as MistakeType)
          ? (l.type as MistakeType)
          : 'wrong_translation',
      mode: (l.mode === 'typed' ? 'typed' : 'multiple') as 'typed' | 'multiple',
      timestamp:
        typeof l.timestamp === 'string' ? l.timestamp : new Date().toISOString(),
    }))
    .filter((l) => l.word.length > 0);

  const rawSettings =
    obj.settings && typeof obj.settings === 'object'
      ? (obj.settings as Record<string, unknown>)
      : {};

  return {
    version: 2,
    decks,
    words,
    dailyHistory,
    mistakeLogs,
    settings: {
      dailyGoal: Math.min(200, Math.max(5, Math.floor(Number(rawSettings.dailyGoal) || 20))),
      autoSpeak: Boolean(rawSettings.autoSpeak),
      lastLang:
        rawSettings.lastLang === 'ru'
          ? 'ru'
          : rawSettings.lastLang === 'uz'
          ? 'uz'
          : 'en',
      targetLang:
        rawSettings.targetLang === 'en'
          ? 'en'
          : rawSettings.targetLang === 'ru'
          ? 'ru'
          : 'uz',
    },
    updatedAt: new Date().toISOString(),
  };
}

export function exportAppDataJSON(data: AppData): void {
  const payload = JSON.stringify(data, null, 2);
  const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `lugat-kartalari-${getTodayKey()}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
