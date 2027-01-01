import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileUp,
  Minus,
  Plus,
  Square,
  StickyNote,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  BOOK_SOURCE_LABELS,
  BookItem,
  BookNote,
  LANGUAGE_SHORT_LABELS,
  ReaderPreferences,
  ReaderTheme,
} from '../types';
import {
  exportReadingNotesMarkdown,
  paginateBookText,
} from '../utils/libraryLoader';
import { speakTextWithFallback, stopSpeech } from '../utils/speech';

interface BookReaderViewProps {
  book: BookItem;
  content: string | null;
  notes: BookNote[];
  readerPrefs: ReaderPreferences;
  onUpdatePrefs: (patch: Partial<ReaderPreferences>) => void;
  onClose: () => void;
  onPageChange: (bookId: string, page: number, totalPages: number) => void;
  onToggleBookmark: (bookId: string, page: number, label: string) => void;
  onAddNote: (bookId: string, bookTitle: string, page: number, quote: string, note: string) => void;
  onDeleteNote: (noteId: string) => void;
  onAttachFileToBook: (book: BookItem, file: File) => Promise<void>;
}

const THEME_STYLES: Record<
  ReaderTheme,
  {
    root: string;
    bar: string;
    panel: string;
    text: string;
    muted: string;
    border: string;
    chip: string;
    chipActive: string;
  }
> = {
  day: {
    root: 'bg-[#fcfcfd] text-slate-900',
    bar: 'bg-white/95 border-slate-200',
    panel: 'bg-white border-slate-200',
    text: 'text-slate-900',
    muted: 'text-slate-500',
    border: 'border-slate-200',
    chip: 'border-slate-200 text-slate-700 hover:bg-slate-50',
    chipActive: 'border-blue-600 bg-blue-50 text-blue-800',
  },
  sepia: {
    root: 'bg-[#f4ecd8] text-[#3d3020]',
    bar: 'bg-[#efe4ca]/95 border-[#dccba8]',
    panel: 'bg-[#faf4e4] border-[#dccba8]',
    text: 'text-[#3d3020]',
    muted: 'text-[#7a6548]',
    border: 'border-[#dccba8]',
    chip: 'border-[#d3c09b] text-[#4e3e28] hover:bg-[#e8dcc0]',
    chipActive: 'border-[#8a5a19] bg-[#e6d5b2] text-[#3b270d]',
  },
  night: {
    root: 'bg-[#0e141e] text-slate-100',
    bar: 'bg-[#0b1018]/95 border-[#222e3d]',
    panel: 'bg-[#131b26] border-[#222e3d]',
    text: 'text-slate-100',
    muted: 'text-slate-400',
    border: 'border-[#222e3d]',
    chip: 'border-[#2b384a] text-slate-300 hover:bg-slate-800/80',
    chipActive: 'border-blue-500 bg-blue-950/70 text-blue-300',
  },
};

export const BookReaderView: React.FC<BookReaderViewProps> = ({
  book,
  content,
  notes,
  readerPrefs,
  onUpdatePrefs,
  onClose,
  onPageChange,
  onToggleBookmark,
  onAddNote,
  onDeleteNote,
  onAttachFileToBook,
}) => {
  const attachRef = useRef<HTMLInputElement | null>(null);
  const [drawerOpen, setDrawerOpen] = useState<'bookmarks' | 'notes' | null>(null);
  const [quoteInput, setQuoteInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [attaching, setAttaching] = useState(false);

  // Early-reader / TTS / Word-tap / Comprehension state
  const isEarlyReader =
    book.readingMode === 'early-reader' || Boolean(book.comprehension?.length);
  const [syllableMode, setSyllableMode] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [ttsNotice, setTtsNotice] = useState<string | null>(null);
  const [tappedWord, setTappedWord] = useState<{
    display: string;
    meaning: string | null;
  } | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});

  useEffect(() => {
    setQuizAnswers({});
    setTappedWord(null);
    setTtsNotice(null);
    setIsSpeaking(false);
    setSyllableMode(false);
    return () => stopSpeech();
  }, [book.id]);

  const openNotesWithSelection = () => {
    const selected =
      typeof window !== 'undefined' ? window.getSelection()?.toString().trim() : '';
    if (selected) {
      setQuoteInput(selected.slice(0, 400));
    }
    setDrawerOpen((d) => (d === 'notes' && !selected ? null : 'notes'));
  };

  const handleToggleTTS = (textToSpeak: string) => {
    if (isSpeaking) {
      stopSpeech();
      setIsSpeaking(false);
      return;
    }
    setTtsNotice(null);
    const res = speakTextWithFallback(
      textToSpeak,
      book.lang,
      isEarlyReader ? 0.78 : 0.92
    );
    if (!res.ok) {
      setIsSpeaking(false);
      setTtsNotice(
        res.reason === 'no_uz_voice'
          ? 'Qurilmada oʻzbekcha ovoz paketi topilmadi.'
          : 'Ushbu brauzerda ovozli oʻqish qoʻllab-quvvatlanmaydi.'
      );
      return;
    }
    if (res.usedFallback) {
      setTtsNotice('Oʻzbekcha ovoz topilmadi — yaqin til ovozi ishlatilmoqda.');
    }
    setIsSpeaking(true);
    // Reset visual state softly once utterance likely completes
    const estMs = Math.max(2500, textToSpeak.split(/\s+/).length * 520);
    window.setTimeout(() => setIsSpeaking(false), estMs);
  };

  const handleWordTap = (rawToken: string) => {
    const cleaned = rawToken
      .replace(/^[«»"'“”„()[\]{}.,!?;:]+|[«»"'“”„()[\]{}.,!?;:]+$/g, '')
      .trim();
    if (!cleaned) return;
    const lookupKey = cleaned.replace(/-/g, '').toLowerCase();
    const lookupWithHyphen = cleaned.toLowerCase();
    const meaning =
      book.glossary?.[lookupKey] ?? book.glossary?.[lookupWithHyphen] ?? null;
    setTappedWord({ display: cleaned.replace(/-/g, ''), meaning });
    speakTextWithFallback(cleaned.replace(/-/g, ''), book.lang, 0.82);
  };

  const pages = useMemo(() => {
    if (!content) return [];
    return paginateBookText(content, 150);
  }, [content]);

  const totalPages = Math.max(1, pages.length || book.totalPages);
  const [page, setPage] = useState(() =>
    Math.min(totalPages, Math.max(1, book.currentPage || 1))
  );

  // Sync if content just loaded or book switched
  useEffect(() => {
    setPage(Math.min(totalPages, Math.max(1, book.currentPage || 1)));
  }, [book.id, totalPages]); // eslint-disable-line react-hooks/exhaustive-deps

  const theme = THEME_STYLES[readerPrefs.theme];
  const progressPct = content ? Math.round((page / totalPages) * 100) : book.progressPct;
  const isBookmarked = book.bookmarks.some((b) => b.page === page);
  const bookNotes = useMemo(
    () => notes.filter((n) => n.bookId === book.id),
    [notes, book.id]
  );

  const goToPage = (next: number) => {
    const clamped = Math.min(totalPages, Math.max(1, next));
    setPage(clamped);
    onPageChange(book.id, clamped, totalPages);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')
      ) {
        return;
      }
      if (e.key === 'Escape') {
        if (drawerOpen) setDrawerOpen(null);
        else onClose();
      } else if (content && e.key === 'ArrowRight') {
        e.preventDefault();
        goToPage(page + 1);
      } else if (content && e.key === 'ArrowLeft') {
        e.preventDefault();
        goToPage(page - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quoteInput.trim() && !noteInput.trim()) return;
    onAddNote(book.id, book.title, page, quoteInput.trim(), noteInput.trim());
    setQuoteInput('');
    setNoteInput('');
  };

  const handleAttach = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttaching(true);
    try {
      await onAttachFileToBook(book, file);
    } finally {
      setAttaching(false);
      e.target.value = '';
    }
  };

  const currentText = pages[page - 1] ?? '';

  return (
    <div className={`fixed inset-0 z-50 flex flex-col overflow-hidden ${theme.root}`}>
      {/* Top Distraction-Free Reader Toolbar */}
      <header className={`shrink-0 border-b backdrop-blur-md px-3 sm:px-6 h-14 flex items-center justify-between gap-2 ${theme.bar}`}>
        <button
          type="button"
          onClick={onClose}
          className={`min-h-[40px] inline-flex items-center gap-1.5 px-2.5 rounded-lg text-sm font-medium transition-colors shrink-0 ${theme.chip}`}
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="hidden sm:inline">Kutubxona</span>
        </button>

        <div className="min-w-0 text-center flex-1 px-2">
          <p className="text-sm font-semibold truncate">{book.title}</p>
          <p className={`text-[11px] font-mono tabular-nums ${theme.muted}`}>
            {content ? `${page} / ${totalPages} sahifa · ${progressPct}%` : BOOK_SOURCE_LABELS[book.sourceType]}
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {content && (
            <button
              type="button"
              onClick={() =>
                onToggleBookmark(
                  book.id,
                  page,
                  `${page}-sahifa`
                )
              }
              aria-pressed={isBookmarked}
              aria-label="Xatchoʻp qoʻyish"
              title="Xatchoʻp"
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border transition-colors ${
                isBookmarked ? theme.chipActive : theme.chip
              }`}
            >
              <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
            </button>
          )}
          <button
            type="button"
            onClick={openNotesWithSelection}
            aria-label="Qaydlar va iqtiboslar"
            title="Qaydlar (matnni belgilab bosing)"
            className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border transition-colors ${
              drawerOpen === 'notes' ? theme.chipActive : theme.chip
            }`}
          >
            <StickyNote className="w-4 h-4" />
          </button>
          {book.bookmarks.length > 0 && (
            <button
              type="button"
              onClick={() =>
                setDrawerOpen((d) => (d === 'bookmarks' ? null : 'bookmarks'))
              }
              className={`hidden sm:inline-flex min-h-[40px] items-center gap-1 px-2.5 rounded-lg border text-xs font-mono tabular-nums transition-colors ${
                drawerOpen === 'bookmarks' ? theme.chipActive : theme.chip
              }`}
            >
              {book.bookmarks.length}
            </button>
          )}
        </div>
      </header>

      {/* Thin Reading Progress Bar */}
      <div className="h-1 w-full bg-black/5 dark:bg-white/5 shrink-0">
        <div
          className="h-full bg-blue-600 transition-all duration-200"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Main Reader Scroll Body */}
      <div className="flex-1 overflow-y-auto relative">
        <div className="max-w-3xl mx-auto px-5 sm:px-8 py-6 sm:py-10 space-y-6">
          {/* Reader Appearance Controls */}
          <div className={`flex flex-wrap items-center justify-between gap-3 pb-4 border-b text-xs ${theme.border}`}>
            {/* Theme: Kunduz / Sepia / Tun */}
            <div className="inline-flex items-center gap-1">
              {(
                [
                  { id: 'day', label: 'Kunduz' },
                  { id: 'sepia', label: 'Sepia' },
                  { id: 'night', label: 'Tun' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onUpdatePrefs({ theme: t.id })}
                  className={`min-h-[34px] px-3 rounded-lg border font-medium transition-colors ${
                    readerPrefs.theme === t.id ? theme.chipActive : theme.chip
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Font Size & Line Spacing */}
            <div className="flex items-center gap-2">
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Shriftni kichiklashtirish"
                  onClick={() =>
                    onUpdatePrefs({ fontSize: Math.max(15, readerPrefs.fontSize - 1) })
                  }
                  className={`min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border ${theme.chip}`}
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono tabular-nums w-9 text-center">
                  {readerPrefs.fontSize}px
                </span>
                <button
                  type="button"
                  aria-label="Shriftni kattalashtirish"
                  onClick={() =>
                    onUpdatePrefs({ fontSize: Math.min(24, readerPrefs.fontSize + 1) })
                  }
                  className={`min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border ${theme.chip}`}
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <select
                aria-label="Qator oraligʻi"
                value={readerPrefs.lineHeight}
                onChange={(e) => onUpdatePrefs({ lineHeight: Number(e.target.value) })}
                className={`min-h-[34px] px-2 rounded-lg border bg-transparent text-xs font-mono ${theme.chip}`}
              >
                <option value={1.45}>1.45x</option>
                <option value={1.7}>1.7x</option>
                <option value={2.0}>2.0x</option>
              </select>
            </div>
          </div>

          {/* Book Content or Honest Metadata/Chapters Card */}
          {!content ? (
            <div className={`rounded-2xl border p-6 sm:p-8 space-y-5 ${theme.panel}`}>
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 font-medium">
                    {BOOK_SOURCE_LABELS[book.sourceType]}
                  </span>
                  <span className={theme.muted}>
                    {book.grade} · {LANGUAGE_SHORT_LABELS[book.lang]} · {book.genre} · ~
                    {book.estMinutes} daq
                  </span>
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold">{book.title}</h1>
                <p className={`text-sm ${theme.muted}`}>{book.author}</p>
              </div>

              <p className="text-sm leading-relaxed">{book.summary || book.description}</p>

              {book.excerpt && (
                <blockquote className={`rounded-xl border-l-4 border-blue-600/70 pl-4 pr-3 py-3 text-sm italic opacity-90 bg-black/[0.02] dark:bg-white/[0.03]`}>
                  {book.excerpt}
                </blockquote>
              )}

              {book.chapters && book.chapters.length > 0 && (
                <div className="space-y-2">
                  <h2 className={`text-xs font-semibold uppercase tracking-wide ${theme.muted}`}>
                    Boblar tuzilishi
                  </h2>
                  <ul className={`divide-y rounded-xl border ${theme.border}`}>
                    {book.chapters.map((ch, idx) => (
                      <li key={idx} className="px-4 py-2.5 text-sm flex items-center gap-3">
                        <span className={`font-mono text-xs tabular-nums ${theme.muted}`}>
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span>{ch}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="pt-1 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={attaching}
                  onClick={() => attachRef.current?.click()}
                  className="min-h-[44px] inline-flex items-center gap-2 px-5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium transition-colors disabled:opacity-50"
                >
                  <FileUp className="w-4 h-4" />
                  {attaching
                    ? 'Biriktirilmoqda...'
                    : 'Toʻliq matn yuklash (.txt / .md / .json)'}
                </button>
                <input
                  ref={attachRef}
                  type="file"
                  accept=".txt,.md,.json,text/plain,text/markdown,application/json"
                  className="hidden"
                  onChange={handleAttach}
                />
              </div>
            </div>
          ) : (
            <article className="space-y-6 min-h-[52vh]">
              {page === 1 && (
                <div className={`pb-4 border-b ${theme.border} space-y-2`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className={`text-xs ${theme.muted}`}>
                      {book.grade} · {LANGUAGE_SHORT_LABELS[book.lang]} · {book.genre} · ~
                      {book.estMinutes} daqiqa
                    </p>
                    {isEarlyReader && (
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300">
                        1-sinf · Katta shrift
                      </span>
                    )}
                  </div>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                    {book.title}
                  </h1>
                  <p className={`text-sm ${theme.muted}`}>{book.author}</p>

                  {/* Ovozli o'qish (TTS) + Syllable toggle bar */}
                  <div className="pt-2 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleTTS(currentText)}
                      className={`min-h-[40px] inline-flex items-center gap-2 px-4 rounded-xl text-xs sm:text-sm font-medium transition-colors ${
                        isSpeaking
                          ? 'bg-red-600 hover:bg-red-700 text-white'
                          : 'bg-blue-700 hover:bg-blue-800 text-white'
                      }`}
                    >
                      {isSpeaking ? (
                        <>
                          <Square className="w-3.5 h-3.5 fill-current" />
                          Toʻxtatish
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-4 h-4" />
                          Ovozli oʻqish
                        </>
                      )}
                    </button>

                    {book.syllableText && (
                      <button
                        type="button"
                        onClick={() => setSyllableMode((v) => !v)}
                        aria-pressed={syllableMode}
                        className={`min-h-[40px] px-3.5 rounded-xl border text-xs sm:text-sm font-medium transition-colors ${
                          syllableMode ? theme.chipActive : theme.chip
                        }`}
                      >
                        Boʻgʻinlab {syllableMode ? '✓' : ''}
                      </button>
                    )}
                  </div>

                  {ttsNotice && (
                    <p className={`text-xs ${theme.muted}`} role="status">
                      {ttsNotice}
                    </p>
                  )}
                </div>
              )}

              {/* Interactive Reading Text (Large print + clickable words for early readers) */}
              {isEarlyReader ? (
                <div className="space-y-4">
                  <p className={`text-xs ${theme.muted}`}>
                    Maslahat: istalgan soʻzni bosib talaffuzi va maʼnosini koʻring.
                  </p>
                  <div
                    className="space-y-4 font-sans"
                    style={{
                      fontSize: `${Math.max(22, readerPrefs.fontSize)}px`,
                      lineHeight: Math.max(1.85, readerPrefs.lineHeight),
                    }}
                  >
                    {(syllableMode && book.syllableText ? book.syllableText : currentText)
                      .split('\n')
                      .filter((l) => l.trim().length > 0)
                      .map((line, lineIdx) => (
                        <p key={lineIdx} className="leading-relaxed">
                          {line.split(/(\s+)/).map((tok, tokIdx) => {
                            if (/^\s+$/.test(tok)) return <span key={tokIdx}>{tok}</span>;
                            const cleanKey = tok
                              .replace(/^[«»"'“”„()[\]{}.,!?;:]+|[«»"'“”„()[\]{}.,!?;:]+$/g, '')
                              .replace(/-/g, '')
                              .toLowerCase();
                            const hasGloss = Boolean(book.glossary?.[cleanKey]);
                            return (
                              <button
                                key={tokIdx}
                                type="button"
                                onClick={() => handleWordTap(tok)}
                                className={`inline rounded-md px-0.5 transition-colors cursor-pointer ${
                                  hasGloss
                                    ? 'hover:bg-blue-500/15 focus-visible:bg-blue-500/20 underline decoration-dotted decoration-blue-500/50 underline-offset-4'
                                    : 'hover:bg-black/5 dark:hover:bg-white/10'
                                }`}
                              >
                                {tok}
                              </button>
                            );
                          })}
                        </p>
                      ))}
                  </div>

                  {/* Word-tap Definition / Translation Card */}
                  {tappedWord && (
                    <div
                      className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 ${theme.panel}`}
                      role="status"
                    >
                      <div className="min-w-0">
                        <p className="text-base font-bold">{tappedWord.display}</p>
                        <p className={`text-sm ${theme.muted}`}>
                          {tappedWord.meaning ?? 'Ushbu soʻz uchun qisqa izoh qoʻshilmagan.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTappedWord(null)}
                        aria-label="Izohni yopish"
                        className={`min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border shrink-0 ${theme.chip}`}
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div
                  className="space-y-5 font-sans"
                  style={{
                    fontSize: `${readerPrefs.fontSize}px`,
                    lineHeight: readerPrefs.lineHeight,
                  }}
                >
                  {currentText.split('\n\n').map((para, idx) => (
                    <p key={idx} className="whitespace-pre-wrap">
                      {para}
                    </p>
                  ))}
                </div>
              )}

              {/* Simple Comprehension Check Questions for Grade 1 Early Readers */}
              {book.comprehension && book.comprehension.length > 0 && page === totalPages && (
                <section className={`mt-8 pt-6 border-t space-y-4 ${theme.border}`}>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-bold">
                      Matnni tushundikmi? ({book.comprehension.length} ta savol)
                    </h2>
                    {Object.keys(quizAnswers).length === book.comprehension.length && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
                        <CheckCircle2 className="w-4 h-4" />
                        {book.comprehension.filter(
                          (q, qi) => quizAnswers[qi] === q.correctIndex
                        ).length}
                        /{book.comprehension.length}
                      </span>
                    )}
                  </div>

                  <div className="space-y-3">
                    {book.comprehension.map((q, qi) => {
                      const picked = quizAnswers[qi];
                      return (
                        <div
                          key={qi}
                          className={`rounded-2xl border p-4 space-y-3 ${theme.panel}`}
                        >
                          <p className="text-sm font-semibold">
                            {qi + 1}. {q.question}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {q.options.map((opt, oi) => {
                              const isPicked = picked === oi;
                              const isCorrect = oi === q.correctIndex;
                              let cls = theme.chip;
                              if (picked !== undefined) {
                                if (isCorrect) {
                                  cls =
                                    'border-emerald-600 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 font-semibold';
                                } else if (isPicked && !isCorrect) {
                                  cls =
                                    'border-red-500 bg-red-500/15 text-red-700 dark:text-red-300';
                                }
                              }
                              return (
                                <button
                                  key={oi}
                                  type="button"
                                  onClick={() => {
                                    setQuizAnswers((prev) => ({ ...prev, [qi]: oi }));
                                    if (oi === q.correctIndex) {
                                      onPageChange(book.id, totalPages, totalPages);
                                    }
                                  }}
                                  className={`min-h-[40px] px-4 rounded-xl border text-sm transition-colors ${cls}`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </article>
          )}
        </div>

        {/* Slide-over Drawer for Bookmarks or Notes */}
        {drawerOpen && (
          <div className="fixed inset-y-0 right-0 z-50 w-full max-w-sm shadow-2xl flex flex-col border-l overflow-hidden" style={{ backgroundColor: 'inherit' }}>
            <div className={`flex flex-col h-full ${theme.panel}`}>
              <div className={`px-4 h-14 border-b flex items-center justify-between ${theme.border}`}>
                <h2 className="text-sm font-semibold">
                  {drawerOpen === 'bookmarks'
                    ? `Xatchoʻplar (${book.bookmarks.length})`
                    : `Qaydlar va iqtiboslar (${bookNotes.length})`}
                </h2>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(null)}
                  className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg ${theme.chip}`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {drawerOpen === 'bookmarks' ? (
                  book.bookmarks.length === 0 ? (
                    <p className={`text-sm text-center py-8 ${theme.muted}`}>
                      Hali xatchoʻplar qoʻyilmagan.
                    </p>
                  ) : (
                    book.bookmarks.map((bm) => (
                      <div
                        key={bm.id}
                        className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${theme.border}`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            goToPage(bm.page);
                            setDrawerOpen(null);
                          }}
                          className="text-left flex-1 min-w-0"
                        >
                          <p className="text-sm font-medium">{bm.label}</p>
                          <p className={`text-xs font-mono tabular-nums ${theme.muted}`}>
                            {bm.page}-sahifa
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleBookmark(book.id, bm.page, bm.label)}
                          aria-label="Xatchoʻpni olib tashlash"
                          className={`p-2 rounded-lg ${theme.muted} hover:text-red-500`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))
                  )
                ) : (
                  <>
                    <form onSubmit={handleSaveNote} className="space-y-2.5">
                      <textarea
                        rows={2}
                        value={quoteInput}
                        onChange={(e) => setQuoteInput(e.target.value)}
                        placeholder="Yoqqan iqtibos (ixtiyoriy)..."
                        className={`w-full p-2.5 rounded-xl border bg-transparent text-sm resize-none ${theme.border}`}
                      />
                      <textarea
                        rows={2}
                        value={noteInput}
                        onChange={(e) => setNoteInput(e.target.value)}
                        placeholder="Oʻz fikringiz yoki qaydingiz..."
                        className={`w-full p-2.5 rounded-xl border bg-transparent text-sm resize-none ${theme.border}`}
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          className="flex-1 min-h-[40px] rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium"
                        >
                          {page}-sahifaga saqlash
                        </button>
                        {bookNotes.length > 0 && (
                          <button
                            type="button"
                            onClick={() => exportReadingNotesMarkdown(bookNotes)}
                            title="Qaydlarni yuklab olish (.md)"
                            className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border ${theme.chip}`}
                          >
                            <Download className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </form>

                    <div className="space-y-2.5 pt-2">
                      {bookNotes.length === 0 ? (
                        <p className={`text-xs text-center py-6 ${theme.muted}`}>
                          Ushbu kitob boʻyicha hali qaydlar yoʻq.
                        </p>
                      ) : (
                        bookNotes.map((n) => (
                          <div
                            key={n.id}
                            className={`p-3 rounded-xl border space-y-1.5 ${theme.border}`}
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <button
                                type="button"
                                onClick={() => {
                                  goToPage(n.page);
                                  setDrawerOpen(null);
                                }}
                                className="font-mono tabular-nums text-blue-600 hover:underline"
                              >
                                {n.page}-sahifa
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteNote(n.id)}
                                className={`${theme.muted} hover:text-red-500`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            {n.quote && (
                              <blockquote className={`text-xs italic opacity-85 border-l-2 pl-2.5 ${theme.border}`}>
                                “{n.quote}”
                              </blockquote>
                            )}
                            {n.note && <p className="text-sm">{n.note}</p>}
                          </div>
                        ))
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Pagination Footer */}
      {content && (
        <footer className={`shrink-0 border-t px-4 py-2.5 ${theme.bar}`}>
          <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => goToPage(page - 1)}
              className={`min-h-[42px] px-3.5 inline-flex items-center gap-1 rounded-xl border text-sm font-medium disabled:opacity-40 ${theme.chip}`}
            >
              <ChevronLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Oldingi</span>
            </button>

            <div className="flex-1 flex items-center gap-3 max-w-sm">
              <input
                type="range"
                min={1}
                max={totalPages}
                value={page}
                onChange={(e) => goToPage(Number(e.target.value))}
                aria-label="Sahifaga oʻtish"
                className="flex-1 accent-blue-600"
              />
              <span className="font-mono tabular-nums text-xs w-12 text-right shrink-0">
                {page}/{totalPages}
              </span>
            </div>

            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => goToPage(page + 1)}
              className={`min-h-[42px] px-3.5 inline-flex items-center gap-1 rounded-xl border text-sm font-medium disabled:opacity-40 ${theme.chip}`}
            >
              <span className="hidden sm:inline">Keyingi</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </footer>
      )}
    </div>
  );
};
