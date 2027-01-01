import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Layers,
  BookOpen,
  ClipboardCheck,
  AlertTriangle,
  Settings,
  BookMarked,
  Sun,
  Moon,
} from 'lucide-react';
import { BookImportModal } from './components/BookImportModal';
import { BookReaderView } from './components/BookReaderView';
import { BulkImportModal } from './components/BulkImportModal';
import { ErrorsView } from './components/ErrorsView';
import { FlashcardsView } from './components/FlashcardsView';
import { LibraryView } from './components/LibraryView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { QuizView } from './components/QuizView';
import { SettingsView } from './components/SettingsView';
import { WordFormModal } from './components/WordFormModal';
import { WordsView } from './components/WordsView';
import {
  libBulkPutBooksChunked,
  libDeleteBook,
  libDeleteNote,
  libDeleteSampleBooks,
  libGetAllBooks,
  libGetAllNotes,
  libGetBookContent,
  libPutBook,
  libPutBookContent,
  libPutNote,
} from './db/libraryDB';
import {
  DB_STORES,
  dbBulkPutDecks,
  dbBulkPutMistakes,
  dbBulkPutWordsChunked,
  dbClearStore,
  dbDeleteDeck,
  dbDeleteGeneratedWords,
  dbDeleteWord,
  dbGetAllDecks,
  dbGetAllMistakeLogs,
  dbGetAllWords,
  dbPutDeck,
  dbPutMistakeLog,
  dbPutWord,
} from './db/vocabDB';
import {
  LEGACY_STORAGE_KEY,
  THEME_KEY,
  computeDailyStreak,
  createInitialData,
  generateId,
  getTodayKey,
  loadLightweightMeta,
  saveLightweightMeta,
  validateAppData,
} from './storage';
import {
  AppData,
  AppSettings,
  BookContentRecord,
  BookItem,
  BookNote,
  Deck,
  LanguageTrack,
  LightweightMetaState,
  MistakeLog,
  MultiTranslations,
  QuizMode,
  ReaderPreferences,
  TabId,
  ThemeMode,
  VocabWord,
} from './types';
import { ParsedImportRow } from './utils/bulkImport';
import { fetchAndBuildPack, generatePracticeWordsChunked } from './utils/datasetLoader';
import { classifyMistake } from './utils/errorAnalysis';
import {
  AVAILABLE_BOOK_PACKS,
  fetchBookPack,
  generateCatalogBooksChunked,
  normalizeBookItem,
  parseUploadedBookFile,
} from './utils/libraryLoader';
import { normalizeAnswer } from './utils/matching';
import { computeNextSRS } from './utils/srs';

interface ToastState {
  message: string;
  undoLabel?: string;
  onUndo?: () => void;
}

const NAV_ITEMS: Array<{
  id: TabId;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'flashcards', label: 'Kartalar', mobileLabel: 'Karta', icon: Layers },
  { id: 'words', label: 'Lugʻat', mobileLabel: 'Lugʻat', icon: BookOpen },
  { id: 'quiz', label: 'Sinov', mobileLabel: 'Sinov', icon: ClipboardCheck },
  { id: 'errors', label: 'Xatolar', mobileLabel: 'Xato', icon: AlertTriangle },
  { id: 'library', label: 'Kutubxona', mobileLabel: 'Kitob', icon: BookMarked },
  { id: 'settings', label: 'Sozlamalar', mobileLabel: 'Sozla', icon: Settings },
];

export default function App() {
  const [meta, setMeta] = useState<LightweightMetaState>(() => loadLightweightMeta());
  const [decks, setDecks] = useState<Deck[]>([]);
  const [words, setWords] = useState<VocabWord[]>([]);
  const [mistakeLogs, setMistakeLogs] = useState<MistakeLog[]>([]);
  const [dbReady, setDbReady] = useState(false);

  const [activeTab, setActiveTab] = useState<TabId>('flashcards');
  const [selectedLang, setSelectedLang] = useState<LanguageTrack>(
    () => meta.settings.lastLang
  );
  const [targetLang, setTargetLang] = useState<LanguageTrack>(
    () => meta.settings.targetLang
  );
  const [selectedDeckId, setSelectedDeckId] = useState<string>('all');
  const [onlyDifficult, setOnlyDifficult] = useState(false);

  // Forced mistake practice session
  const [forcedMistakeWords, setForcedMistakeWords] = useState<VocabWord[] | null>(null);

  const [theme, setTheme] = useState<ThemeMode>(() => {
    if (
      typeof document !== 'undefined' &&
      document.documentElement.classList.contains('dark')
    ) {
      return 'dark';
    }
    return 'light';
  });

  const [books, setBooks] = useState<BookItem[]>([]);
  const [bookNotes, setBookNotes] = useState<BookNote[]>([]);
  const [activeBookId, setActiveBookId] = useState<string | null>(null);
  const [activeBookContent, setActiveBookContent] = useState<string | null>(null);
  const [bookImportOpen, setBookImportOpen] = useState(false);

  // Modals
  const [wordModalOpen, setWordModalOpen] = useState(false);
  const [editingWord, setEditingWord] = useState<VocabWord | null>(null);
  const [defaultModalDeckId, setDefaultModalDeckId] = useState<string>('');
  const [bulkImportOpen, setBulkImportOpen] = useState(false);

  // Toast
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, onUndo?: () => void) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({
      message,
      undoLabel: onUndo ? 'Qaytarish' : undefined,
      onUndo,
    });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, onUndo ? 5000 : 2800);
  }, []);

  // Persist lightweight settings + dailyHistory/streak to localStorage only
  useEffect(() => {
    saveLightweightMeta(meta);
  }, [meta]);

  // Hydrate heavy datasets (words, decks, mistakeLogs) from IndexedDB on boot
  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      try {
        const [storedDecks, storedWords, storedLogs] = await Promise.all([
          dbGetAllDecks(),
          dbGetAllWords(),
          dbGetAllMistakeLogs(),
        ]);

        if (cancelled) return;

        if (storedDecks.length > 0 || storedWords.length > 0) {
          setDecks(storedDecks);
          setWords(storedWords);
          setMistakeLogs(storedLogs);
          setDbReady(true);
          return;
        }

        // First boot: check legacy localStorage v1 for seamless migration
        let seed: AppData | null = null;
        try {
          const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
          if (legacyRaw) {
            seed = validateAppData(JSON.parse(legacyRaw));
          }
        } catch {
          seed = null;
        }
        if (!seed) {
          seed = createInitialData();
        }

        await Promise.all([
          dbBulkPutDecks(seed.decks),
          dbBulkPutWordsChunked(seed.words),
          dbBulkPutMistakes(seed.mistakeLogs),
        ]);

        if (cancelled) return;
        setDecks(seed.decks);
        setWords(seed.words);
        setMistakeLogs(seed.mistakeLogs);
        setMeta((prev) => ({
          ...prev,
          dailyHistory:
            seed!.dailyHistory.length > 0 ? seed!.dailyHistory : prev.dailyHistory,
        }));
      } catch {
        // Fallback cleanly to in-memory seed if IndexedDB is blocked in private iframe
        const fallback = createInitialData();
        if (!cancelled) {
          setDecks(fallback.decks);
          setWords(fallback.words);
          setMistakeLogs(fallback.mistakeLogs);
        }
      } finally {
        if (!cancelled) setDbReady(true);
      }
    }

    async function hydrateLibrary() {
      try {
        const [rawStoredBooks, storedNotes] = await Promise.all([
          libGetAllBooks(),
          libGetAllNotes(),
        ]);
        if (cancelled) return;
        setBookNotes(storedNotes);

        const storedBooks = rawStoredBooks.map((b, i) => normalizeBookItem(b, i));
        const hasGrade1Pack = storedBooks.some(
          (b) => b.id === 'g1-uz-quyosh-va-mushukcha'
        );

        // If user already has the full 200+ catalog AND the Grade 1 starter pack, show immediately
        if (storedBooks.length >= 200 && hasGrade1Pack) {
          setBooks(storedBooks);
          return;
        }

        // First boot or upgrade: merge missing chunked JSON packs cleanly without losing progress/bookmarks.
        const mergedBooks: BookItem[] = [...storedBooks];
        const newBooksOnly: BookItem[] = [];
        const newContentsOnly: BookContentRecord[] = [];
        const packsToCheck =
          storedBooks.length >= 200
            ? AVAILABLE_BOOK_PACKS.filter((p) => p.packId === 'grade1-readers')
            : AVAILABLE_BOOK_PACKS;
        for (const pack of packsToCheck) {
          try {
            const res = await fetchBookPack(pack.url, mergedBooks);
            if (res.newBooks.length > 0) {
              mergedBooks.push(...res.newBooks);
              newBooksOnly.push(...res.newBooks);
              newContentsOnly.push(...res.newContents);
            }
          } catch {
            // Ignore pack fetch error offline
          }
        }
        if (cancelled) return;
        if (newBooksOnly.length > 0) {
          await libBulkPutBooksChunked(newBooksOnly, 100).catch(() => {});
          for (const rec of newContentsOnly) {
            await libPutBookContent(rec).catch(() => {});
          }
        }
        setBooks(mergedBooks);
      } catch {
        // Keep app usable even if library IDB is unavailable
      }
    }

    hydrate();
    hydrateLibrary();
    return () => {
      cancelled = true;
    };
  }, []);

  const applyTheme = useCallback((next: ThemeMode) => {
    setTheme(next);
    const root = document.documentElement;
    if (next === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // ignore
    }
    const metaTag = document.querySelector('meta[name="theme-color"]');
    if (metaTag) {
      metaTag.setAttribute('content', next === 'dark' ? '#0b111a' : '#1d4ed8');
    }
  }, []);

  const handleLangChange = useCallback((lang: LanguageTrack) => {
    setSelectedLang(lang);
    setMeta((prev) => ({
      ...prev,
      settings: { ...prev.settings, lastLang: lang },
    }));
  }, []);

  const handleTargetLangChange = useCallback((nextTarget: LanguageTrack) => {
    setTargetLang(nextTarget);
    setMeta((prev) => ({
      ...prev,
      settings: { ...prev.settings, targetLang: nextTarget },
    }));
  }, []);

  const handleSwapPair = useCallback(() => {
    setSelectedLang(targetLang);
    setTargetLang(selectedLang);
    setMeta((prev) => ({
      ...prev,
      settings: { ...prev.settings, lastLang: targetLang, targetLang: selectedLang },
    }));
  }, [selectedLang, targetLang]);

  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    setMeta((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  // Derived metrics
  const todayKey = getTodayKey();
  const todayProgress = meta.dailyHistory.find((h) => h.date === todayKey);
  const dailyReviewed = todayProgress?.reviewed ?? 0;
  const todayPagesRead = todayProgress?.pagesRead ?? 0;
  const todayReadingMinutes = todayProgress?.readingMinutes ?? 0;
  const streak = useMemo(
    () => computeDailyStreak(meta.dailyHistory),
    [meta.dailyHistory]
  );

  const readerPrefs: ReaderPreferences = meta.settings.readerPrefs ?? {
    fontSize: 18,
    lineHeight: 1.7,
    theme: 'day',
  };

  const handleUpdateReaderPrefs = useCallback((patch: Partial<ReaderPreferences>) => {
    setMeta((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        readerPrefs: {
          fontSize: prev.settings.readerPrefs?.fontSize ?? 18,
          lineHeight: prev.settings.readerPrefs?.lineHeight ?? 1.7,
          theme: prev.settings.readerPrefs?.theme ?? 'day',
          ...patch,
        },
      },
    }));
  }, []);

  const bumpReadingProgress = useCallback(
    (pagesDelta: number, minutesDelta: number) => {
      setMeta((prev) => {
        const exists = prev.dailyHistory.some((h) => h.date === todayKey);
        const dailyHistory = exists
          ? prev.dailyHistory.map((h) =>
              h.date === todayKey
                ? {
                    ...h,
                    pagesRead: (h.pagesRead ?? 0) + pagesDelta,
                    readingMinutes: (h.readingMinutes ?? 0) + minutesDelta,
                  }
                : h
            )
          : [
              ...prev.dailyHistory,
              {
                date: todayKey,
                reviewed: 0,
                quizCorrect: 0,
                quizTotal: 0,
                pagesRead: pagesDelta,
                readingMinutes: minutesDelta,
              },
            ];
        return { ...prev, dailyHistory };
      });
    },
    [todayKey]
  );

  // Library handlers
  const handleOpenBook = useCallback(async (book: BookItem) => {
    setActiveBookId(book.id);
    setActiveBookContent(null);
    if (book.hasFullText) {
      const rec = await libGetBookContent(book.id).catch(() => null);
      setActiveBookContent(rec?.content ?? null);
    }
  }, []);

  const handleBookPageChange = useCallback(
    (bookId: string, page: number, totalPages: number) => {
      const now = new Date().toISOString();
      const progressPct = Math.round((page / Math.max(1, totalPages)) * 100);
      let updated: BookItem | null = null;
      let pageMoved = false;

      setBooks((prev) =>
        prev.map((b) => {
          if (b.id !== bookId) return b;
          if (page !== b.currentPage) pageMoved = true;
          updated = {
            ...b,
            currentPage: page,
            totalPages,
            progressPct,
            lastReadAt: now,
          };
          return updated;
        })
      );

      if (updated) libPutBook(updated).catch(() => {});
      if (pageMoved) bumpReadingProgress(1, 2);
    },
    [bumpReadingProgress]
  );

  const handleToggleBookBookmark = useCallback(
    (bookId: string, page: number, label: string) => {
      let updated: BookItem | null = null;
      let added = false;
      setBooks((prev) =>
        prev.map((b) => {
          if (b.id !== bookId) return b;
          const exists = b.bookmarks.some((bm) => bm.page === page);
          added = !exists;
          const bookmarks = exists
            ? b.bookmarks.filter((bm) => bm.page !== page)
            : [
                ...b.bookmarks,
                { id: generateId(), page, label, createdAt: new Date().toISOString() },
              ].sort((x, y) => x.page - y.page);
          updated = { ...b, bookmarks };
          return updated;
        })
      );
      if (updated) libPutBook(updated).catch(() => {});
      showToast(added ? `${page}-sahifaga xatchoʻp qoʻyildi` : 'Xatchoʻp olib tashlandi');
    },
    [showToast]
  );

  const handleAddBookNote = useCallback(
    (bookId: string, bookTitle: string, page: number, quote: string, note: string) => {
      const newNote: BookNote = {
        id: generateId(),
        bookId,
        bookTitle,
        page,
        quote,
        note,
        createdAt: new Date().toISOString(),
      };
      setBookNotes((prev) => [newNote, ...prev]);
      libPutNote(newNote).catch(() => {});
      showToast('Qayd saqlandi');
    },
    [showToast]
  );

  const handleDeleteBookNote = useCallback(
    (noteId: string) => {
      setBookNotes((prev) => prev.filter((n) => n.id !== noteId));
      libDeleteNote(noteId).catch(() => {});
      showToast('Qayd oʻchirildi');
    },
    [showToast]
  );

  const handleImportBooks = useCallback(
    async (
      incomingBooks: BookItem[],
      incomingContents: BookContentRecord[],
      notice?: string
    ) => {
      await libBulkPutBooksChunked(incomingBooks).catch(() => {});
      for (const rec of incomingContents) {
        await libPutBookContent(rec).catch(() => {});
      }
      setBooks((prev) => [...incomingBooks, ...prev]);
      showToast(
        notice ||
          `${incomingBooks.length.toLocaleString()} ta kitob kutubxonaga qoʻshildi`
      );
    },
    [showToast]
  );

  const handleAttachFileToBook = useCallback(
    async (book: BookItem, file: File) => {
      const parsed = await parseUploadedBookFile(file, {
        lang: book.lang,
        grade: book.grade,
        genre: book.genre,
      });
      if (!parsed.content) {
        showToast('Bu fayldan toʻliq matn ajratib olinmadi.');
        return;
      }
      const updatedBook: BookItem = {
        ...book,
        sourceType: 'imported',
        hasFullText: true,
        totalPages: parsed.book.totalPages,
        currentPage: 1,
        progressPct: 0,
        estMinutes: parsed.book.estMinutes,
        description: parsed.book.description,
        summary: parsed.book.summary ?? book.summary,
        chapters:
          parsed.book.chapters && parsed.book.chapters.length > 0
            ? parsed.book.chapters
            : book.chapters,
      };
      const record: BookContentRecord = {
        ...parsed.content,
        bookId: book.id,
      };
      await Promise.all([
        libPutBook(updatedBook),
        libPutBookContent(record),
      ]).catch(() => {});
      setBooks((prev) => prev.map((b) => (b.id === book.id ? updatedBook : b)));
      if (activeBookId === book.id) {
        setActiveBookContent(record.content);
      }
      showToast(`«${book.title}» matni biriktirildi!`);
    },
    [activeBookId, showToast]
  );

  const handleExpandLibraryCatalog = useCallback(
    async (targetTotal: number) => {
      const added = await generateCatalogBooksChunked(targetTotal, books);
      if (added.length === 0) {
        showToast('Katalog allaqachon toʻlgan.');
        return;
      }
      await libBulkPutBooksChunked(added, 100).catch(() => {});
      setBooks((prev) => [...prev, ...added]);
      showToast(`${added.length} ta «Katalog/Namuna» yozuv qoʻshildi.`);
    },
    [books, showToast]
  );

  const handleClearSampleBooks = useCallback(async () => {
    const removed = await libDeleteSampleBooks().catch(() => 0);
    setBooks((prev) => prev.filter((b) => b.sourceType !== 'starter-catalog'));
    showToast(
      removed > 0
        ? `${removed} ta namuna katalog yozuvi oʻchirildi.`
        : 'Namuna yozuvlar topilmadi.'
    );
  }, [showToast]);

  const handleDeleteBook = useCallback(
    (id: string) => {
      setBooks((prev) => prev.filter((b) => b.id !== id));
      libDeleteBook(id).catch(() => {});
      showToast('Kitob oʻchirildi');
    },
    [showToast]
  );

  const handleLoadBookPacks = useCallback(async () => {
    const collectedBooks: BookItem[] = [];
    const collectedContents: BookContentRecord[] = [];
    for (const pack of AVAILABLE_BOOK_PACKS) {
      try {
        const res = await fetchBookPack(pack.url, [...books, ...collectedBooks]);
        collectedBooks.push(...res.newBooks);
        collectedContents.push(...res.newContents);
      } catch {
        // continue
      }
    }
    if (collectedBooks.length > 0) {
      await libBulkPutBooksChunked(collectedBooks).catch(() => {});
      for (const rec of collectedContents) {
        await libPutBookContent(rec).catch(() => {});
      }
      setBooks((prev) => [...collectedBooks, ...prev]);
      showToast(`${collectedBooks.length} ta toʻplam kitobi yuklandi.`);
    } else {
      showToast('Barcha paket kitoblari allaqachon mavjud.');
    }
  }, [books, showToast]);

  const totalAccuracyPct = useMemo(() => {
    const total = meta.dailyHistory.reduce((s, h) => s + h.quizTotal, 0);
    const correct = meta.dailyHistory.reduce((s, h) => s + h.quizCorrect, 0);
    if (total === 0) return null;
    return Math.round((correct / total) * 100);
  }, [meta.dailyHistory]);

  const activeMistakeCount = useMemo(
    () => words.filter((w) => w.activeMistake || (w.wrongCount > 0 && w.difficult)).length,
    [words]
  );

  const bumpDailyHistory = useCallback(
    (reviewedDelta: number, quizCorrectDelta: number, quizTotalDelta: number) => {
      setMeta((prev) => {
        const exists = prev.dailyHistory.some((h) => h.date === todayKey);
        const dailyHistory = exists
          ? prev.dailyHistory.map((h) =>
              h.date === todayKey
                ? {
                    ...h,
                    reviewed: h.reviewed + reviewedDelta,
                    quizCorrect: h.quizCorrect + quizCorrectDelta,
                    quizTotal: h.quizTotal + quizTotalDelta,
                  }
                : h
            )
          : [
              ...prev.dailyHistory,
              {
                date: todayKey,
                reviewed: reviewedDelta,
                quizCorrect: quizCorrectDelta,
                quizTotal: quizTotalDelta,
              },
            ];
        return { ...prev, dailyHistory };
      });
    },
    [todayKey]
  );

  // Confidence rating on flashcard with SRS intervals (1, 3, 7, 14, 30 days)
  const handleRateWord = useCallback(
    (wordId: string, confidence: 1 | 2 | 3) => {
      const now = new Date().toISOString();
      let updatedWord: VocabWord | null = null;
      let clearedWordName: string | null = null;

      setWords((prev) =>
        prev.map((w) => {
          if (w.id !== wordId) return w;
          const srs = computeNextSRS(w.srsStage, confidence);

          if (confidence === 1) {
            updatedWord = {
              ...w,
              status: 'learning',
              difficult: true,
              activeMistake: true,
              mistakeStreakClear: 0,
              srsStage: srs.stage,
              nextReviewAt: srs.nextReviewAt,
              reviewCount: w.reviewCount + 1,
              wrongCount: w.wrongCount + 1,
              lastReviewedAt: now,
            };
            return updatedWord;
          }
          if (confidence === 2) {
            updatedWord = {
              ...w,
              status: 'learning',
              srsStage: srs.stage,
              nextReviewAt: srs.nextReviewAt,
              reviewCount: w.reviewCount + 1,
              correctCount: w.correctCount + 1,
              lastReviewedAt: now,
            };
            return updatedWord;
          }
          const nextClear = (w.mistakeStreakClear ?? 0) + 1;
          const shouldClear = (w.activeMistake || w.difficult) && nextClear >= 2;
          if (shouldClear && w.activeMistake) {
            clearedWordName = w.word;
          }
          updatedWord = {
            ...w,
            status: 'mastered',
            difficult: false,
            activeMistake: false,
            mistakeStreakClear: Math.max(nextClear, 2),
            srsStage: srs.stage,
            nextReviewAt: srs.nextReviewAt,
            reviewCount: w.reviewCount + 1,
            correctCount: w.correctCount + 1,
            lastReviewedAt: now,
          };
          return updatedWord;
        })
      );

      if (updatedWord) {
        dbPutWord(updatedWord).catch(() => {});
      }
      bumpDailyHistory(1, 0, 0);

      if (clearedWordName) {
        showToast(`«${clearedWordName}» xatolar roʻyxatidan chiqarildi!`);
      }
    },
    [bumpDailyHistory, showToast]
  );

  // Quiz answer tracking + Mistake Logging + SRS + 2x-streak clearing
  const handleRecordQuizAnswer = useCallback(
    (
      wordId: string,
      correct: boolean,
      userAnswer: string,
      mode: QuizMode,
      expectedAnswer: string
    ) => {
      const now = new Date().toISOString();
      const targetWord = words.find((w) => w.id === wordId);
      let updatedWord: VocabWord | null = null;
      let clearedName: string | null = null;

      setWords((prev) =>
        prev.map((w) => {
          if (w.id !== wordId) return w;
          const srs = computeNextSRS(w.srsStage, correct ? 2 : 1);

          if (correct) {
            const nextCorrect = w.correctCount + 1;
            const nextClear = (w.mistakeStreakClear ?? 0) + 1;
            const wasActiveMistake = Boolean(
              w.activeMistake || (w.wrongCount > 0 && w.difficult)
            );
            const clearedNow = wasActiveMistake && nextClear >= 2;
            if (clearedNow) clearedName = w.word;

            const nextStatus =
              clearedNow || (nextCorrect >= 2 && w.status !== 'mastered')
                ? ('mastered' as const)
                : w.status === 'new'
                ? ('learning' as const)
                : w.status;

            updatedWord = {
              ...w,
              status: nextStatus,
              difficult: clearedNow ? false : w.difficult,
              activeMistake: clearedNow ? false : w.activeMistake,
              mistakeStreakClear: nextClear,
              srsStage: srs.stage,
              nextReviewAt: srs.nextReviewAt,
              reviewCount: w.reviewCount + 1,
              correctCount: nextCorrect,
              lastReviewedAt: now,
            };
            return updatedWord;
          }

          updatedWord = {
            ...w,
            status: 'learning' as const,
            difficult: true,
            activeMistake: true,
            mistakeStreakClear: 0,
            srsStage: srs.stage,
            nextReviewAt: srs.nextReviewAt,
            reviewCount: w.reviewCount + 1,
            wrongCount: w.wrongCount + 1,
            lastReviewedAt: now,
          };
          return updatedWord;
        })
      );

      if (updatedWord) {
        dbPutWord(updatedWord).catch(() => {});
      }

      if (!correct && targetWord) {
        const expected = expectedAnswer || targetWord.translation;
        const mistakeType = classifyMistake(
          userAnswer,
          expected,
          mode === 'multiple'
        );
        const newLog: MistakeLog = {
          id: generateId(),
          wordId: targetWord.id,
          word: targetWord.word,
          lang: targetWord.lang,
          deckId: targetWord.deckId,
          userAnswer: userAnswer.trim(),
          expectedAnswer: expected,
          type: mistakeType,
          mode,
          timestamp: now,
        };
        setMistakeLogs((prev) => [newLog, ...prev].slice(0, 300));
        dbPutMistakeLog(newLog).catch(() => {});
      }

      bumpDailyHistory(1, correct ? 1 : 0, 1);

      if (clearedName) {
        showToast(`Barakalla! «${clearedName}» 2/2 toʻgʻri topildi va tozalandi.`);
      }
    },
    [words, bumpDailyHistory, showToast]
  );

  const handleToggleWordDifficult = useCallback((wordId: string) => {
    let updated: VocabWord | null = null;
    setWords((prev) =>
      prev.map((w) => {
        if (w.id !== wordId) return w;
        updated = { ...w, difficult: !w.difficult };
        return updated;
      })
    );
    if (updated) {
      dbPutWord(updated).catch(() => {});
    }
  }, []);

  // Single Word CRUD
  const handleSaveWord = useCallback(
    (
      payload: {
        lang: LanguageTrack;
        deckId: string;
        word: string;
        translation: string;
        translations?: MultiTranslations;
        partOfSpeech: string;
        level: string;
        example: string;
        exampleTranslation: string;
        difficult: boolean;
      },
      editingId?: string
    ) => {
      if (editingId) {
        let updated: VocabWord | null = null;
        setWords((prev) =>
          prev.map((w) => {
            if (w.id !== editingId) return w;
            updated = { ...w, ...payload };
            return updated;
          })
        );
        if (updated) dbPutWord(updated).catch(() => {});
        showToast('Soʻz yangilandi');
      } else {
        const next: VocabWord = {
          ...payload,
          id: generateId(),
          sourceType: 'verified',
          status: 'new',
          reviewCount: 0,
          correctCount: 0,
          wrongCount: 0,
          srsStage: 0,
          activeMistake: false,
          mistakeStreakClear: 0,
          createdAt: new Date().toISOString(),
        };
        setWords((prev) => [next, ...prev]);
        dbPutWord(next).catch(() => {});
        handleLangChange(payload.lang);
        showToast('Yangi soʻz qoʻshildi');
      }
    },
    [handleLangChange, showToast]
  );

  const handleDeleteWord = useCallback(
    (id: string) => {
      const target = words.find((w) => w.id === id);
      if (!target) return;
      setWords((prev) => prev.filter((w) => w.id !== id));
      dbDeleteWord(id).catch(() => {});
      showToast(`"${target.word}" oʻchirildi`, () => {
        setWords((prev) => [target, ...prev]);
        dbPutWord(target).catch(() => {});
      });
    },
    [words, showToast]
  );

  // Fast Chunked Bulk Import (JSON / CSV + Starter Packs)
  const handleConfirmBulkImport = useCallback(
    async (
      rows: ParsedImportRow[],
      duplicateMode: 'skip' | 'update',
      onProgress?: (done: number, total: number) => void
    ) => {
      const now = new Date().toISOString();
      const nextDecks = [...decks];
      const createdDecks: Deck[] = [];

      const findOrCreateDeckId = (deckName: string): string => {
        const clean = deckName.trim() || 'Umumiy';
        const existing = nextDecks.find(
          (d) => d.name.toLowerCase() === clean.toLowerCase()
        );
        if (existing) return existing.id;
        const created: Deck = {
          id: `deck-${generateId()}`,
          name: clean,
          isDefault: false,
          createdAt: now,
        };
        nextDecks.push(created);
        createdDecks.push(created);
        return created.id;
      };

      const existingMap = new Map<string, VocabWord>();
      words.forEach((w) => {
        existingMap.set(`${w.lang}::${normalizeAnswer(w.word)}`, w);
      });

      const toPersist: VocabWord[] = [];
      const newlyAdded: VocabWord[] = [];
      const updatedById = new Map<string, VocabWord>();
      let addedCount = 0;
      let updatedCount = 0;

      for (const row of rows) {
        if (row.status === 'invalid') continue;
        const key = `${row.lang}::${normalizeAnswer(row.word)}`;
        const deckId = findOrCreateDeckId(row.deckName);
        const existing = existingMap.get(key);

        if (existing) {
          if (duplicateMode === 'update') {
            const updated: VocabWord = {
              ...existing,
              deckId,
              word: row.word,
              translation: row.translation,
              translations: row.translations ?? existing.translations,
              partOfSpeech: row.partOfSpeech || existing.partOfSpeech,
              level: row.level || existing.level,
              example: row.example || existing.example,
              exampleTranslation:
                row.exampleTranslation || existing.exampleTranslation,
            };
            existingMap.set(key, updated);
            updatedById.set(updated.id, updated);
            toPersist.push(updated);
            updatedCount++;
          }
        } else {
          const newWord: VocabWord = {
            id: generateId(),
            lang: row.lang,
            deckId,
            word: row.word,
            translation: row.translation,
            translations: row.translations,
            partOfSpeech: row.partOfSpeech || 'Ot',
            level: row.level || 'A1',
            sourceType: 'imported',
            example: row.example,
            exampleTranslation: row.exampleTranslation,
            status: 'new',
            difficult: false,
            reviewCount: 0,
            correctCount: 0,
            wrongCount: 0,
            srsStage: 0,
            activeMistake: false,
            mistakeStreakClear: 0,
            createdAt: now,
          };
          existingMap.set(key, newWord);
          newlyAdded.push(newWord);
          toPersist.push(newWord);
          addedCount++;
        }
      }

      if (createdDecks.length > 0) {
        await dbBulkPutDecks(createdDecks).catch(() => {});
        setDecks(nextDecks);
      }

      if (toPersist.length > 0) {
        await dbBulkPutWordsChunked(toPersist, 250, onProgress).catch(() => {});
        setWords((prev) => [
          ...newlyAdded.reverse(),
          ...prev.map((w) => updatedById.get(w.id) ?? w),
        ]);
      }

      const parts: string[] = [];
      if (addedCount > 0) parts.push(`${addedCount.toLocaleString()} ta qoʻshildi`);
      if (updatedCount > 0) parts.push(`${updatedCount.toLocaleString()} ta yangilandi`);
      showToast(
        parts.length > 0 ? `Import yakunlandi: ${parts.join(', ')}` : 'Oʻzgarish kiritilmadi'
      );
    },
    [decks, words, showToast]
  );

  // External JSON pack loader (/packs/pack-1.json, /packs/pack-2.json)
  const handleLoadExternalPack = useCallback(
    async (url: string, title: string) => {
      try {
        const result = await fetchAndBuildPack(url, decks, words);
        if (result.newDecks.length > 0) {
          await dbBulkPutDecks(result.newDecks).catch(() => {});
          setDecks((prev) => [...prev, ...result.newDecks]);
        }
        if (result.newWords.length > 0) {
          await dbBulkPutWordsChunked(result.newWords, 250).catch(() => {});
          setWords((prev) => [...result.newWords, ...prev]);
          showToast(
            `${title}: ${result.newWords.length} ta yangi soʻz yuklandi` +
              (result.skippedDuplicates > 0
                ? ` (${result.skippedDuplicates} ta dublikat oʻtkazildi)`
                : '')
          );
        } else {
          showToast(`${title}: barcha soʻzlar allaqachon bazada mavjud.`);
        }
      } catch {
        showToast('Paketni yuklashda xatolik yuz berdi.');
      }
    },
    [decks, words, showToast]
  );

  // Deterministic 10,000-entry practice dataset expander
  const handleExpandPracticeDataset = useCallback(
    async (
      targetTotal: number,
      onProgress: (stage: string, done: number, total: number) => void
    ) => {
      const { generatedWords, newDecks } = await generatePracticeWordsChunked(
        targetTotal,
        words,
        decks,
        (done, total) => onProgress('Namuna soʻzlar yaratilmoqda...', done, total)
      );

      if (newDecks.length > 0) {
        await dbBulkPutDecks(newDecks).catch(() => {});
        setDecks((prev) => [...prev, ...newDecks]);
      }

      if (generatedWords.length > 0) {
        await dbBulkPutWordsChunked(generatedWords, 300, (done, total) => {
          onProgress('IndexedDB bazasiga yozilmoqda...', done, total);
        }).catch(() => {});
        setWords((prev) => [...prev, ...generatedWords]);
        showToast(
          `${generatedWords.length.toLocaleString()} ta «Namuna» mashq soʻzi qoʻshildi.`
        );
      } else {
        showToast('Maqsadli son allaqachon toʻlgan.');
      }
    },
    [words, decks, showToast]
  );

  const handleClearGeneratedWords = useCallback(async () => {
    const removed = await dbDeleteGeneratedWords().catch(() => 0);
    setWords((prev) => prev.filter((w) => w.sourceType !== 'generated'));
    showToast(
      removed > 0
        ? `${removed.toLocaleString()} ta «Namuna» yozuv oʻchirildi.`
        : '«Namuna» yozuvlar topilmadi.'
    );
  }, [showToast]);

  // Deck CRUD
  const handleAddDeck = useCallback(
    (name: string) => {
      const next: Deck = {
        id: `deck-${generateId()}`,
        name,
        isDefault: false,
        createdAt: new Date().toISOString(),
      };
      setDecks((prev) => [...prev, next]);
      dbPutDeck(next).catch(() => {});
      showToast(`"${name}" toʻplami yaratildi`);
    },
    [showToast]
  );

  const handleDeleteDeck = useCallback(
    (id: string) => {
      const fallbackDeck = decks.find((d) => d.id !== id);
      if (!fallbackDeck) {
        showToast('Kamida bitta toʻplam qolishi kerak.');
        return;
      }
      const movedWords: VocabWord[] = [];
      setDecks((prev) => prev.filter((d) => d.id !== id));
      setWords((prev) =>
        prev.map((w) => {
          if (w.deckId !== id) return w;
          const updated = { ...w, deckId: fallbackDeck.id };
          movedWords.push(updated);
          return updated;
        })
      );
      dbDeleteDeck(id).catch(() => {});
      if (movedWords.length > 0) {
        dbBulkPutWordsChunked(movedWords).catch(() => {});
      }
      if (selectedDeckId === id) setSelectedDeckId('all');
      showToast(`Toʻplam oʻchirildi. Soʻzlar "${fallbackDeck.name}" ga koʻchirildi.`);
    },
    [decks, selectedDeckId, showToast]
  );

  // Practice Mistakes Launcher
  const handlePracticeMistakes = useCallback(
    (mode: 'flashcards' | 'quiz', mistakeWords: VocabWord[]) => {
      if (mistakeWords.length === 0) return;
      if (mode === 'quiz') {
        setForcedMistakeWords(mistakeWords);
        setActiveTab('quiz');
      } else {
        handleLangChange(mistakeWords[0].lang);
        setSelectedDeckId('all');
        setOnlyDifficult(true);
        setActiveTab('flashcards');
        showToast('Qiyin va xato soʻzlar filtrlandi.');
      }
    },
    [handleLangChange, showToast]
  );

  const handleClearMistakeLogs = useCallback(() => {
    setMistakeLogs([]);
    dbClearStore(DB_STORES.mistakes).catch(() => {});
    showToast('Xatolar jurnali tozalandi');
  }, [showToast]);

  // Full Backup Import / Reset / Clear
  const handleImportData = useCallback(
    async (incoming: AppData, mode: 'replace' | 'merge') => {
      if (mode === 'replace') {
        await Promise.all([
          dbClearStore(DB_STORES.decks),
          dbClearStore(DB_STORES.words),
          dbClearStore(DB_STORES.mistakes),
        ]).catch(() => {});
        await Promise.all([
          dbBulkPutDecks(incoming.decks),
          dbBulkPutWordsChunked(incoming.words),
          dbBulkPutMistakes(incoming.mistakeLogs),
        ]).catch(() => {});
        setDecks(incoming.decks);
        setWords(incoming.words);
        setMistakeLogs(incoming.mistakeLogs);
        setMeta({
          dailyHistory: incoming.dailyHistory,
          settings: incoming.settings,
          updatedAt: new Date().toISOString(),
        });
        setSelectedLang(incoming.settings.lastLang);
        setTargetLang(incoming.settings.targetLang);
        showToast('Maʼlumotlar toʻliq tiklandi');
      } else {
        const deckIds = new Set(decks.map((d) => d.id));
        const wordIds = new Set(words.map((w) => w.id));
        const logIds = new Set(mistakeLogs.map((l) => l.id));

        const addedDecks = incoming.decks.filter((d) => !deckIds.has(d.id));
        const addedWords = incoming.words.filter((w) => !wordIds.has(w.id));
        const addedLogs = incoming.mistakeLogs.filter((l) => !logIds.has(l.id));

        await Promise.all([
          dbBulkPutDecks(addedDecks),
          dbBulkPutWordsChunked(addedWords),
          dbBulkPutMistakes(addedLogs),
        ]).catch(() => {});

        setDecks((prev) => [...prev, ...addedDecks]);
        setWords((prev) => [...addedWords, ...prev]);
        setMistakeLogs((prev) => [...addedLogs, ...prev]);
        setMeta((prev) => {
          const historyMap = new Map(prev.dailyHistory.map((h) => [h.date, { ...h }]));
          incoming.dailyHistory.forEach((h) => {
            const existing = historyMap.get(h.date);
            if (!existing || h.reviewed > existing.reviewed) {
              historyMap.set(h.date, { ...h });
            }
          });
          return { ...prev, dailyHistory: Array.from(historyMap.values()) };
        });
        showToast('Yangi soʻz va toʻplamlar qoʻshildi');
      }
    },
    [decks, words, mistakeLogs, showToast]
  );

  const handleResetSampleData = useCallback(async () => {
    const fresh = createInitialData();
    await Promise.all([
      dbClearStore(DB_STORES.decks),
      dbClearStore(DB_STORES.words),
      dbClearStore(DB_STORES.mistakes),
    ]).catch(() => {});
    await Promise.all([
      dbBulkPutDecks(fresh.decks),
      dbBulkPutWordsChunked(fresh.words),
      dbBulkPutMistakes(fresh.mistakeLogs),
    ]).catch(() => {});
    setDecks(fresh.decks);
    setWords(fresh.words);
    setMistakeLogs(fresh.mistakeLogs);
    setMeta({
      dailyHistory: fresh.dailyHistory,
      settings: fresh.settings,
      updatedAt: new Date().toISOString(),
    });
    setSelectedDeckId('all');
    setOnlyDifficult(false);
    setSelectedLang('en');
    setTargetLang('uz');
    showToast('Boshlangʻich 36 ta EN/RU/UZ soʻz tiklandi');
  }, [showToast]);

  const handleClearAllData = useCallback(async () => {
    const defaultDeck: Deck = {
      id: 'deck-umumiy',
      name: 'Umumiy',
      isDefault: true,
      createdAt: new Date().toISOString(),
    };
    await Promise.all([
      dbClearStore(DB_STORES.decks),
      dbClearStore(DB_STORES.words),
      dbClearStore(DB_STORES.mistakes),
    ]).catch(() => {});
    await dbPutDeck(defaultDeck).catch(() => {});
    setDecks([defaultDeck]);
    setWords([]);
    setMistakeLogs([]);
    setMeta((prev) => ({ ...prev, dailyHistory: [] }));
    setSelectedDeckId('all');
    setOnlyDifficult(false);
    showToast('Barcha maʼlumotlar tozalandi');
  }, [showToast]);

  const combinedData: AppData = useMemo(
    () => ({
      version: 2,
      decks,
      words,
      dailyHistory: meta.dailyHistory,
      mistakeLogs,
      settings: { ...meta.settings, lastLang: selectedLang, targetLang },
      updatedAt: meta.updatedAt,
    }),
    [decks, words, meta, mistakeLogs, selectedLang, targetLang]
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f7f9] dark:bg-[#0b111a] text-slate-900 dark:text-slate-100">
      {/* Top Bar — 3-zone contract */}
      <header className="sticky top-0 z-30 h-14 md:h-16 bg-white/90 dark:bg-[#0b111a]/90 backdrop-blur-md border-b border-slate-200 dark:border-[#222e3d]">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4 md:gap-8">
          {/* Zone 1: Single-element brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('flashcards')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 rounded"
          >
            Lugʻat Kartalari
          </button>

          {/* Zone 2: Desktop clean single-line navigation */}
          <nav
            aria-label="Asosiy boʻlimlar"
            className="hidden md:flex items-center gap-6"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative h-16 px-0.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                    active
                      ? 'text-blue-700 dark:text-blue-400'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.id === 'errors' && activeMistakeCount > 0 && (
                    <span className="font-mono tabular-nums text-xs text-amber-700 dark:text-amber-400">
                      {activeMistakeCount}
                    </span>
                  )}
                  {active && (
                    <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-700 dark:bg-blue-400 rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Optional PWA install + theme switch */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:block">
              <PWAInstallButton variant="compact" />
            </div>
            <button
              type="button"
              onClick={() => applyTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label={
                theme === 'dark' ? 'Yorugʻ rejimga oʻtish' : 'Qorongʻi rejimga oʻtish'
              }
              title={theme === 'dark' ? 'Yorugʻ rejim' : 'Qorongʻi rejim'}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-slate-50 dark:hover:bg-slate-800/80 transition-colors"
            >
              {theme === 'dark' ? (
                <Sun className="w-[18px] h-[18px]" />
              ) : (
                <Moon className="w-[18px] h-[18px]" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 pb-24 md:pb-12">
        {!dbReady ? (
          <div className="min-h-[300px] flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
            Yuklanmoqda...
          </div>
        ) : (
          <>
            {activeTab === 'flashcards' && (
              <FlashcardsView
                words={words}
                decks={decks}
                lang={selectedLang}
                targetLang={targetLang}
                selectedDeckId={selectedDeckId}
                onlyDifficult={onlyDifficult}
                dailyReviewed={dailyReviewed}
                dailyGoal={meta.settings.dailyGoal}
                streak={streak}
                autoSpeak={meta.settings.autoSpeak}
                onLangChange={handleLangChange}
                onTargetLangChange={handleTargetLangChange}
                onSwapPair={handleSwapPair}
                onDeckChange={setSelectedDeckId}
                onToggleDifficultFilter={() => setOnlyDifficult((v) => !v)}
                onRateWord={handleRateWord}
                onToggleWordDifficult={handleToggleWordDifficult}
                onOpenAddWord={() => {
                  setEditingWord(null);
                  setDefaultModalDeckId(
                    selectedDeckId === 'all' ? decks[0]?.id || '' : selectedDeckId
                  );
                  setWordModalOpen(true);
                }}
                onOpenQuiz={() => setActiveTab('quiz')}
                onNotify={(msg) => showToast(msg)}
              />
            )}

            {activeTab === 'words' && (
              <WordsView
                words={words}
                decks={decks}
                lang={selectedLang}
                onLangChange={handleLangChange}
                onOpenAddWord={(deckId) => {
                  setEditingWord(null);
                  setDefaultModalDeckId(deckId || decks[0]?.id || '');
                  setWordModalOpen(true);
                }}
                onOpenBulkImport={() => setBulkImportOpen(true)}
                onOpenEditWord={(word) => {
                  setEditingWord(word);
                  setDefaultModalDeckId(word.deckId);
                  setWordModalOpen(true);
                }}
                onDeleteWord={handleDeleteWord}
                onToggleDifficult={handleToggleWordDifficult}
                onAddDeck={handleAddDeck}
                onDeleteDeck={handleDeleteDeck}
                onNotify={(msg) => showToast(msg)}
              />
            )}

            {activeTab === 'quiz' && (
              <QuizView
                words={words}
                decks={decks}
                lang={selectedLang}
                targetLang={targetLang}
                dailyReviewed={dailyReviewed}
                dailyGoal={meta.settings.dailyGoal}
                streak={streak}
                totalAccuracyPct={totalAccuracyPct}
                forcedMistakeWords={forcedMistakeWords}
                onExitForcedPractice={() => setForcedMistakeWords(null)}
                onLangChange={handleLangChange}
                onTargetLangChange={handleTargetLangChange}
                onSwapPair={handleSwapPair}
                onRecordAnswer={handleRecordQuizAnswer}
                onNotify={(msg) => showToast(msg)}
              />
            )}

            {activeTab === 'errors' && (
              <ErrorsView
                words={words}
                decks={decks}
                mistakeLogs={mistakeLogs}
                onPracticeMistakes={handlePracticeMistakes}
                onClearMistakeLogs={handleClearMistakeLogs}
              />
            )}

            {activeTab === 'library' && (
              <LibraryView
                books={books}
                notes={bookNotes}
                streak={streak}
                todayReadingMinutes={todayReadingMinutes}
                todayPagesRead={todayPagesRead}
                selectedGrade={meta.settings.lastGrade ?? 'all'}
                onGradeChange={(grade) => handleUpdateSettings({ lastGrade: grade })}
                onOpenBook={handleOpenBook}
                onOpenImport={() => setBookImportOpen(true)}
                onAttachFileToBook={handleAttachFileToBook}
                onExpandCatalog={handleExpandLibraryCatalog}
                onClearSampleBooks={handleClearSampleBooks}
                onDeleteBook={handleDeleteBook}
                onLoadPacks={handleLoadBookPacks}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsView
                data={combinedData}
                theme={theme}
                onThemeChange={applyTheme}
                onUpdateSettings={handleUpdateSettings}
                onOpenBulkImport={() => setBulkImportOpen(true)}
                onLoadExternalPack={handleLoadExternalPack}
                onExpandPracticeDataset={handleExpandPracticeDataset}
                onClearGeneratedWords={handleClearGeneratedWords}
                onImportData={handleImportData}
                onResetSampleData={handleResetSampleData}
                onClearAllData={handleClearAllData}
                onNotify={(msg) => showToast(msg)}
              />
            )}
          </>
        )}
      </main>

      {/* Quiet Desktop Footer */}
      <footer className="hidden md:block border-t border-slate-200/70 dark:border-[#222e3d] py-5">
        <div className="max-w-6xl mx-auto px-6 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>Lugʻat Kartalari</span>
          <span>EN · RU · UZ · IndexedDB orqali qurilmangizda saqlanadi</span>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Thumb Navigation Bar */}
      <nav
        aria-label="Mobil menyu"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#0b111a]/95 backdrop-blur-md border-t border-slate-200 dark:border-[#222e3d] pb-safe"
      >
        <div className="grid grid-cols-6 h-16">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors ${
                  active
                    ? 'text-blue-700 dark:text-blue-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" />
                <span className="text-[10px] font-medium leading-none whitespace-nowrap">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      <WordFormModal
        open={wordModalOpen}
        editingWord={editingWord}
        defaultLang={selectedLang}
        defaultDeckId={defaultModalDeckId}
        decks={decks}
        onClose={() => setWordModalOpen(false)}
        onSave={handleSaveWord}
      />

      <BulkImportModal
        open={bulkImportOpen}
        existingWords={words}
        onClose={() => setBulkImportOpen(false)}
        onConfirmImport={handleConfirmBulkImport}
      />

      <BookImportModal
        open={bookImportOpen}
        onClose={() => setBookImportOpen(false)}
        onImportBooks={handleImportBooks}
      />

      {/* Fullscreen Distraction-Free Reader */}
      {activeBookId && (() => {
        const openedBook = books.find((b) => b.id === activeBookId);
        if (!openedBook) return null;
        return (
          <BookReaderView
            book={openedBook}
            content={activeBookContent}
            notes={bookNotes}
            readerPrefs={readerPrefs}
            onUpdatePrefs={handleUpdateReaderPrefs}
            onClose={() => {
              setActiveBookId(null);
              setActiveBookContent(null);
            }}
            onPageChange={handleBookPageChange}
            onToggleBookmark={handleToggleBookBookmark}
            onAddNote={handleAddBookNote}
            onDeleteNote={handleDeleteBookNote}
            onAttachFileToBook={handleAttachFileToBook}
          />
        );
      })()}

      {/* Offline Banner */}
      <OfflineIndicator />

      {/* Toast Notification with optional Undo */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 right-4 left-4 sm:left-auto sm:max-w-sm z-50 flex items-center justify-between gap-3 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-3 text-sm shadow-xl"
        >
          <span className="leading-snug">{toast.message}</span>
          {toast.onUndo && toast.undoLabel && (
            <button
              type="button"
              onClick={() => {
                toast.onUndo?.();
                setToast(null);
              }}
              className="text-xs font-semibold text-blue-300 dark:text-blue-700 hover:underline whitespace-nowrap shrink-0"
            >
              {toast.undoLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
