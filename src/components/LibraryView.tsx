import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileUp,
  Flame,
  GraduationCap,
  Layers,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  BOOK_GENRES,
  BOOK_SOURCE_LABELS,
  BookCoverTheme,
  BookGenre,
  BookItem,
  BookNote,
  BookSourceType,
  GRADE_LEVELS,
  LANGUAGE_CODES_UPPER,
  LANGUAGE_SHORT_LABELS,
  LanguageTrack,
} from '../types';
import {
  exportBookCatalogCSV,
  exportBookCatalogJSON,
  exportReadingNotesJSON,
  exportReadingNotesMarkdown,
} from '../utils/libraryLoader';

interface LibraryViewProps {
  books: BookItem[];
  notes: BookNote[];
  streak: number;
  todayReadingMinutes: number;
  todayPagesRead: number;
  selectedGrade: string;
  onGradeChange: (grade: string) => void;
  onOpenBook: (book: BookItem) => void;
  onOpenImport: () => void;
  onAttachFileToBook: (book: BookItem, file: File) => Promise<void>;
  onExpandCatalog: (targetTotal: number) => Promise<void>;
  onClearSampleBooks: () => Promise<void>;
  onDeleteBook: (id: string) => void;
  onLoadPacks: () => Promise<void>;
}

const GENRE_ACCENT: Record<BookGenre, string> = {
  Badiiy: 'bg-blue-700/10 text-blue-800 dark:bg-blue-500/15 dark:text-blue-300',
  'Ilmiy-ommabop':
    'bg-emerald-700/10 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
  Tarix: 'bg-amber-700/10 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  Texnika: 'bg-indigo-700/10 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-300',
  'Qisqa hikoyalar':
    'bg-slate-700/10 text-slate-800 dark:bg-slate-500/20 dark:text-slate-200',
};

const COVER_STRIPE: Record<BookCoverTheme, string> = {
  cobalt: 'bg-blue-700 dark:bg-blue-500',
  emerald: 'bg-emerald-700 dark:bg-emerald-500',
  amber: 'bg-amber-600 dark:bg-amber-500',
  indigo: 'bg-indigo-700 dark:bg-indigo-500',
  teal: 'bg-teal-700 dark:bg-teal-500',
  slate: 'bg-slate-700 dark:bg-slate-400',
  rose: 'bg-rose-700 dark:bg-rose-500',
  stone: 'bg-stone-600 dark:bg-stone-400',
};

export const LibraryView: React.FC<LibraryViewProps> = ({
  books,
  notes,
  streak,
  todayReadingMinutes,
  todayPagesRead,
  selectedGrade,
  onGradeChange,
  onOpenBook,
  onOpenImport,
  onAttachFileToBook,
  onExpandCatalog,
  onClearSampleBooks,
  onDeleteBook,
  onLoadPacks,
}) => {
  const [rawQuery, setRawQuery] = useState('');
  const [query, setQuery] = useState('');
  const [langFilter, setLangFilter] = useState<'all' | LanguageTrack>('all');
  const [genreFilter, setGenreFilter] = useState<'all' | BookGenre>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | BookSourceType>('all');
  const [freeTimeFilter, setFreeTimeFilter] = useState<'all' | 5 | 15 | 30>('all');
  const [pageSize, setPageSize] = useState<12 | 24 | 48>(12);
  const [page, setPage] = useState(1);
  const [busyAction, setBusyAction] = useState(false);

  // Shared 1-click full-text importer for any starter-catalog book card
  const quickUploadRef = useRef<HTMLInputElement | null>(null);
  const [quickTargetBook, setQuickTargetBook] = useState<BookItem | null>(null);

  // Debounced search
  useEffect(() => {
    const t = window.setTimeout(() => {
      setQuery(rawQuery.trim().toLowerCase());
      setPage(1);
    }, 180);
    return () => window.clearTimeout(t);
  }, [rawQuery]);

  useEffect(() => {
    setPage(1);
  }, [langFilter, selectedGrade, genreFilter, sourceFilter, freeTimeFilter, pageSize]);

  const counts = useMemo(() => {
    let verified = 0;
    let imported = 0;
    let starter = 0;
    const byGrade = new Map<string, number>();

    books.forEach((b) => {
      if (b.sourceType === 'verified') verified++;
      else if (b.sourceType === 'imported') imported++;
      else starter++;
      byGrade.set(b.grade, (byGrade.get(b.grade) ?? 0) + 1);
    });
    return { verified, imported, starter, byGrade };
  }, [books]);

  const lastReadBook = useMemo(() => {
    const read = books.filter((b) => b.lastReadAt && b.hasFullText);
    if (read.length === 0) return null;
    return read.sort((a, b) => (b.lastReadAt || '').localeCompare(a.lastReadAt || ''))[0];
  }, [books]);

  const filteredBooks = useMemo(() => {
    const list = books.filter((b) => {
      if (langFilter !== 'all' && b.lang !== langFilter) return false;
      if (selectedGrade !== 'all' && b.grade !== selectedGrade) return false;
      if (genreFilter !== 'all' && b.genre !== genreFilter) return false;
      if (sourceFilter !== 'all' && b.sourceType !== sourceFilter) return false;
      if (freeTimeFilter !== 'all' && b.estMinutes > freeTimeFilter) return false;
      if (!query) return true;
      return (
        b.title.toLowerCase().includes(query) ||
        b.author.toLowerCase().includes(query) ||
        b.grade.toLowerCase().includes(query) ||
        b.genre.toLowerCase().includes(query) ||
        (b.summary || '').toLowerCase().includes(query) ||
        b.tags.some((tag) => tag.toLowerCase().includes(query))
      );
    });

    // Prioritize full-text / active reads first, then grade order
    return list.sort((a, b) => {
      if (a.hasFullText !== b.hasFullText) return a.hasFullText ? -1 : 1;
      if ((a.progressPct > 0) !== (b.progressPct > 0)) {
        return a.progressPct > 0 ? -1 : 1;
      }
      if (a.gradeNum !== b.gradeNum) return a.gradeNum - b.gradeNum;
      return a.title.localeCompare(b.title);
    });
  }, [books, langFilter, selectedGrade, genreFilter, sourceFilter, freeTimeFilter, query]);

  const totalPages = Math.max(1, Math.ceil(filteredBooks.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pageBooks = useMemo(
    () => filteredBooks.slice(startIdx, startIdx + pageSize),
    [filteredBooks, startIdx, pageSize]
  );

  const hasFilters =
    langFilter !== 'all' ||
    selectedGrade !== 'all' ||
    genreFilter !== 'all' ||
    sourceFilter !== 'all' ||
    freeTimeFilter !== 'all' ||
    rawQuery.length > 0;

  const runAction = async (fn: () => Promise<void>) => {
    if (busyAction) return;
    setBusyAction(true);
    try {
      await fn();
    } finally {
      setBusyAction(false);
    }
  };

  const triggerQuickAttach = (book: BookItem) => {
    setQuickTargetBook(book);
    quickUploadRef.current?.click();
  };

  const handleQuickFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const target = quickTargetBook;
    e.target.value = '';
    setQuickTargetBook(null);
    if (!file || !target) return;
    await runAction(() => onAttachFileToBook(target, file));
  };

  return (
    <div className="space-y-6">
      {/* Shared hidden file input for 1-click full-text attach */}
      <input
        ref={quickUploadRef}
        type="file"
        accept=".txt,.md,.json,text/plain,text/markdown,application/json"
        className="hidden"
        onChange={handleQuickFileChange}
      />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Kutubxona (E-Kitoblar)
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            1–11-sinflar uchun Oʻzbekcha, Inglizcha va Ruscha {books.length.toLocaleString()} ta kitob katalogi · IndexedDB orqali oflayn ishlaydi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
          {notes.length > 0 && (
            <button
              type="button"
              onClick={() => exportReadingNotesMarkdown(notes)}
              className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131b26] hover:bg-slate-50 dark:hover:bg-slate-800 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Qaydlar ({notes.length})
            </button>
          )}
          <button
            type="button"
            onClick={onOpenImport}
            className="min-h-[42px] inline-flex items-center gap-2 px-4 rounded-xl bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-xs sm:text-sm font-medium text-white whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            Kitob / katalog yuklash
          </button>
        </div>
      </div>

      {/* Quick Grade Linking Strip (1-sinf .. 11-sinf) */}
      <section className="rounded-2xl bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
            <GraduationCap className="w-4 h-4 text-blue-700 dark:text-blue-400" />
            Sinf boʻyicha tavsiya etilgan kitoblar
          </p>
          {selectedGrade !== 'all' && (
            <span className="font-mono tabular-nums text-xs text-blue-700 dark:text-blue-400">
              {selectedGrade}: {counts.byGrade.get(selectedGrade) ?? 0} ta kitob
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => onGradeChange('all')}
            className={`min-h-[36px] px-3 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              selectedGrade === 'all'
                ? 'bg-blue-700 text-white border-blue-700 dark:bg-blue-600 dark:border-blue-600'
                : 'border-slate-200 dark:border-[#222e3d] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            Barchasi ({books.length})
          </button>
          {GRADE_LEVELS.map((g) => {
            const count = counts.byGrade.get(g) ?? 0;
            const active = selectedGrade === g;
            return (
              <button
                key={g}
                type="button"
                onClick={() => onGradeChange(g)}
                className={`min-h-[36px] px-3 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-blue-700 text-white border-blue-700 dark:bg-blue-600 dark:border-blue-600'
                    : 'border-slate-200 dark:border-[#222e3d] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {g}
                <span className={`ml-1.5 font-mono tabular-nums ${active ? 'text-blue-100' : 'text-slate-400'}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Free-Time Recommendation & Reading Streak Strip */}
      <section className="rounded-2xl bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
            Boʻsh vaqt tavsiyasi
          </p>
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'all', label: 'Barcha muddat' },
                { id: 5, label: '5 daq' },
                { id: 15, label: '15 daq' },
                { id: 30, label: '30 daq' },
              ] as const
            ).map((item) => (
              <button
                key={String(item.id)}
                type="button"
                onClick={() => setFreeTimeFilter(item.id)}
                className={`min-h-[38px] px-3.5 rounded-lg border text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                  freeTimeFilter === item.id
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                    : 'border-slate-200 dark:border-[#222e3d] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 pt-3 lg:pt-0 border-t lg:border-t-0 lg:border-l border-slate-100 dark:border-[#222e3d] lg:pl-6">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              Oʻqish streak
            </p>
            <p className="font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-slate-50">
              {streak} kun
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Bugun oʻqildi</p>
            <p className="font-mono tabular-nums text-lg font-bold text-blue-700 dark:text-blue-400">
              {todayPagesRead} sahifa · {todayReadingMinutes} daq
            </p>
          </div>
          {lastReadBook && (
            <button
              type="button"
              onClick={() => onOpenBook(lastReadBook)}
              className="min-h-[40px] px-3.5 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 text-xs font-medium text-blue-800 dark:text-blue-300 hover:bg-blue-100/70 dark:hover:bg-blue-950/70 transition-colors"
            >
              Davom ettirish: {lastReadBook.title.slice(0, 22)}
              {lastReadBook.title.length > 22 ? '…' : ''} ({lastReadBook.progressPct}%)
            </button>
          )}
        </div>
      </section>

      {/* Catalog Stats & Export/Import Utility Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono tabular-nums">
          <span>Jami: {books.length}</span>
          <span aria-hidden="true">·</span>
          <span className="text-emerald-700 dark:text-emerald-400">
            Toʻliq matn: {counts.verified}
          </span>
          <span aria-hidden="true">·</span>
          <span className="text-blue-700 dark:text-blue-400">
            Yuklangan: {counts.imported}
          </span>
          <span aria-hidden="true">·</span>
          <span>Katalog/Namuna: {counts.starter}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {books.length < 200 && (
            <button
              type="button"
              disabled={busyAction}
              onClick={() => runAction(onLoadPacks)}
              className="min-h-[34px] inline-flex items-center gap-1.5 px-3 rounded-lg border border-blue-200 dark:border-blue-800 text-xs font-medium text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 disabled:opacity-45"
            >
              <Layers className="w-3.5 h-3.5" />
              200+ katalogni yuklash
            </button>
          )}
          <button
            type="button"
            onClick={() => exportBookCatalogJSON(filteredBooks)}
            className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Eksport JSON
          </button>
          <button
            type="button"
            onClick={() => exportBookCatalogCSV(filteredBooks)}
            className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Eksport CSV
          </button>
          {notes.length > 0 && (
            <button
              type="button"
              onClick={() => exportReadingNotesJSON(notes)}
              className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Qaydlar JSON
            </button>
          )}
          {books.length < 260 && books.length >= 200 && (
            <button
              type="button"
              disabled={busyAction}
              onClick={() => runAction(() => onExpandCatalog(260))}
              className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-45"
            >
              +Namuna
            </button>
          )}
          {counts.starter > 0 && (
            <button
              type="button"
              disabled={busyAction}
              onClick={() => runAction(onClearSampleBooks)}
              className="min-h-[34px] px-2.5 rounded-lg text-xs font-medium text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30 disabled:opacity-45"
            >
              Namunalarni tozalash
            </button>
          )}
        </div>
      </div>

      {/* Search + Multi-Filter Bar */}
      <div className="space-y-3">
        <div className="relative">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={rawQuery}
            onChange={(e) => setRawQuery(e.target.value)}
            placeholder="Kitob nomi, muallif, janr, teg yoki sinf boʻyicha qidiring..."
            aria-label="Kitoblarni qidirish"
            className="w-full min-h-[46px] pl-10 pr-10 rounded-xl bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
          />
          {rawQuery && (
            <button
              type="button"
              onClick={() => setRawQuery('')}
              aria-label="Qidiruvni tozalash"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 absolute right-1.5 top-1/2 -translate-y-1/2"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Til filtri"
            value={langFilter}
            onChange={(e) => setLangFilter(e.target.value as 'all' | LanguageTrack)}
            className="min-h-[38px] px-3 rounded-lg bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] text-xs sm:text-sm text-slate-700 dark:text-slate-200"
          >
            <option value="all">Barcha tillar</option>
            <option value="uz">{LANGUAGE_SHORT_LABELS.uz}</option>
            <option value="en">{LANGUAGE_SHORT_LABELS.en}</option>
            <option value="ru">{LANGUAGE_SHORT_LABELS.ru}</option>
          </select>

          <select
            aria-label="Janr filtri"
            value={genreFilter}
            onChange={(e) => setGenreFilter(e.target.value as 'all' | BookGenre)}
            className="min-h-[38px] px-3 rounded-lg bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] text-xs sm:text-sm text-slate-700 dark:text-slate-200"
          >
            <option value="all">Barcha janrlar</option>
            {BOOK_GENRES.map((gn) => (
              <option key={gn} value={gn}>
                {gn}
              </option>
            ))}
          </select>

          <select
            aria-label="Manba filtri"
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as 'all' | BookSourceType)}
            className="min-h-[38px] px-3 rounded-lg bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] text-xs sm:text-sm text-slate-700 dark:text-slate-200"
          >
            <option value="all">Barcha manbalar</option>
            <option value="verified">{BOOK_SOURCE_LABELS.verified}</option>
            <option value="imported">{BOOK_SOURCE_LABELS.imported}</option>
            <option value="starter-catalog">{BOOK_SOURCE_LABELS['starter-catalog']}</option>
          </select>

          <select
            aria-label="Sahifadagi kitoblar soni"
            value={pageSize}
            onChange={(e) => setPageSize(Number(e.target.value) as 12 | 24 | 48)}
            className="min-h-[38px] px-2.5 rounded-lg bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] text-xs font-mono text-slate-700 dark:text-slate-200 ml-auto"
          >
            <option value={12}>12 / sahifa</option>
            <option value={24}>24 / sahifa</option>
            <option value={48}>48 / sahifa</option>
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setLangFilter('all');
                onGradeChange('all');
                setGenreFilter('all');
                setSourceFilter('all');
                setFreeTimeFilter('all');
                setRawQuery('');
              }}
              className="min-h-[38px] px-3 rounded-lg text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
            >
              Tozalash
            </button>
          )}
        </div>
      </div>

      {/* Paginated Grid */}
      {pageBooks.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#131b26] border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center space-y-2">
          <BookOpen className="w-8 h-8 mx-auto text-slate-400" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Kitoblar topilmadi
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Filtrlarni oʻzgartiring yoki oʻz kitob faylingizni (.txt / .md / .json / .epub) yuklang.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {pageBooks.map((book) => {
            const stripe = COVER_STRIPE[book.coverTheme ?? 'cobalt'];
            const chaptersCount = book.chapters?.length ?? 0;
            return (
              <article
                key={book.id}
                className="relative overflow-hidden rounded-2xl bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] pl-5 pr-5 pt-5 pb-4 flex flex-col justify-between gap-4 hover:border-blue-300 dark:hover:border-blue-800 transition-colors"
              >
                {/* Book coverTheme spine accent */}
                <span
                  aria-hidden="true"
                  className={`absolute left-0 top-0 bottom-0 w-1 ${stripe}`}
                />

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
                      <span className="font-mono uppercase text-slate-700 dark:text-slate-300">
                        {LANGUAGE_CODES_UPPER[book.lang]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{book.grade}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">~{book.estMinutes} daq</span>
                      {chaptersCount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{chaptersCount} bob</span>
                        </>
                      )}
                    </div>
                    {book.sourceType === 'imported' && (
                      <button
                        type="button"
                        onClick={() => onDeleteBook(book.id)}
                        aria-label={`${book.title} ni oʻchirish`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-block text-[11px] font-medium px-2 py-0.5 rounded-md ${GENRE_ACCENT[book.genre]}`}
                      >
                        {book.genre}
                      </span>
                      {book.readingMode === 'early-reader' && (
                        <span className="inline-block text-[11px] font-medium px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300">
                          Ovozli · Boʻgʻin
                        </span>
                      )}
                    </div>
                    <h2 className="text-base font-bold leading-snug text-slate-900 dark:text-slate-50">
                      {book.title}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {book.author}
                    </p>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                    {book.summary || book.description}
                  </p>
                </div>

                <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-[#222e3d]">
                  <div className="flex items-center justify-between text-[11px]">
                    <span
                      className={
                        book.sourceType === 'verified'
                          ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                          : book.sourceType === 'imported'
                          ? 'text-blue-700 dark:text-blue-400 font-medium'
                          : 'text-amber-700 dark:text-amber-400 font-medium'
                      }
                    >
                      {BOOK_SOURCE_LABELS[book.sourceType]}
                    </span>
                    {book.hasFullText && book.progressPct > 0 ? (
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {book.progressPct}%
                      </span>
                    ) : book.bookmarks.length > 0 ? (
                      <span className="font-mono tabular-nums text-slate-500">
                        {book.bookmarks.length} xatchoʻp
                      </span>
                    ) : null}
                  </div>

                  {book.hasFullText && book.progressPct > 0 && (
                    <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-blue-700 dark:bg-blue-500"
                        style={{ width: `${book.progressPct}%` }}
                      />
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenBook(book)}
                      className={`flex-1 min-h-[40px] rounded-xl text-xs sm:text-sm font-medium transition-colors ${
                        book.hasFullText
                          ? 'bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900'
                          : 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {book.hasFullText
                        ? book.progressPct > 0 && book.progressPct < 100
                          ? 'Davom ettirish'
                          : 'Oʻqishni boshlash'
                        : 'Koʻrish'}
                    </button>

                    {!book.hasFullText && (
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() => triggerQuickAttach(book)}
                        title="Toʻliq matn yuklash (.txt, .md, .json)"
                        aria-label={`${book.title} uchun toʻliq matn yuklash`}
                        className="min-h-[40px] px-3 inline-flex items-center gap-1 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 text-xs font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-100/70 dark:hover:bg-blue-950/70 shrink-0 disabled:opacity-45"
                      >
                        <FileUp className="w-3.5 h-3.5" />
                        Matn
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Bottom Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-3 pt-1">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-4 rounded-xl border border-slate-200 dark:border-[#222e3d] bg-white dark:bg-[#131b26] text-sm font-medium disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" />
            Oldingi
          </button>

          <span className="font-mono tabular-nums text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            {safePage} / {totalPages} ({filteredBooks.length} ta kitob)
          </span>

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-4 rounded-xl border border-slate-200 dark:border-[#222e3d] bg-white dark:bg-[#131b26] text-sm font-medium disabled:opacity-40"
          >
            Keyingi
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
