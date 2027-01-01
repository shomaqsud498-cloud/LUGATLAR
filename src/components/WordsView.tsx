import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Volume2,
  Pencil,
  Trash2,
  Bookmark,
  X,
  FolderPlus,
  Upload,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  ALL_LEVELS,
  Deck,
  LANGUAGE_CODES_UPPER,
  LANGUAGE_SHORT_LABELS,
  LanguageTrack,
  PART_OF_SPEECH_OPTIONS,
  ReviewStatus,
  SOURCE_TYPE_LABELS,
  STATUS_LABELS,
  VocabWord,
  WordSourceType,
} from '../types';
import { isSpeechSupported, speakTextWithFallback } from '../utils/speech';
import { getIntervalLabel } from '../utils/srs';

interface WordsViewProps {
  words: VocabWord[];
  decks: Deck[];
  lang: LanguageTrack;
  onLangChange: (lang: LanguageTrack) => void;
  onOpenAddWord: (deckId?: string) => void;
  onOpenBulkImport: () => void;
  onOpenEditWord: (word: VocabWord) => void;
  onDeleteWord: (id: string) => void;
  onToggleDifficult: (id: string) => void;
  onAddDeck: (name: string) => void;
  onDeleteDeck: (id: string) => void;
  onNotify: (msg: string) => void;
}

export const WordsView: React.FC<WordsViewProps> = ({
  words,
  decks,
  lang,
  onLangChange,
  onOpenAddWord,
  onOpenBulkImport,
  onOpenEditWord,
  onDeleteWord,
  onToggleDifficult,
  onAddDeck,
  onDeleteDeck,
  onNotify,
}) => {
  const [rawQuery, setRawQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [langFilter, setLangFilter] = useState<'all' | LanguageTrack>(lang);
  const [deckFilter, setDeckFilter] = useState<string>('all');
  const [levelFilter, setLevelFilter] = useState<string>('all');
  const [posFilter, setPosFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ReviewStatus | 'difficult'>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | WordSourceType>('all');
  const [pageSize, setPageSize] = useState<25 | 50 | 100>(50);
  const [page, setPage] = useState(1);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [newDeckName, setNewDeckName] = useState('');
  const [showDeckInput, setShowDeckInput] = useState(false);

  // Sync top-level lang changes only when user switches from outside while not on 'all'
  useEffect(() => {
    setLangFilter((prev) => (prev === 'all' ? 'all' : lang));
  }, [lang]);

  // Debounced search for instant responsiveness across 10,000+ entries
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(rawQuery.trim().toLowerCase());
      setPage(1);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [rawQuery]);

  // Reset pagination whenever any filter changes
  useEffect(() => {
    setPage(1);
  }, [langFilter, deckFilter, levelFilter, posFilter, statusFilter, sourceFilter, pageSize]);

  const deckNameMap = useMemo(() => {
    const map = new Map<string, string>();
    decks.forEach((d) => map.set(d.id, d.name));
    return map;
  }, [decks]);

  const filteredWords = useMemo(() => {
    const q = debouncedQuery;
    return words.filter((w) => {
      if (langFilter !== 'all' && w.lang !== langFilter) return false;
      if (deckFilter !== 'all' && w.deckId !== deckFilter) return false;
      if (levelFilter !== 'all' && w.level !== levelFilter) return false;
      if (posFilter !== 'all' && w.partOfSpeech !== posFilter) return false;
      if (sourceFilter !== 'all' && w.sourceType !== sourceFilter) return false;
      if (statusFilter === 'difficult' && !w.difficult) return false;
      if (
        statusFilter !== 'all' &&
        statusFilter !== 'difficult' &&
        w.status !== statusFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        w.word.toLowerCase().includes(q) ||
        w.translation.toLowerCase().includes(q) ||
        (w.translations?.en || '').toLowerCase().includes(q) ||
        (w.translations?.ru || '').toLowerCase().includes(q) ||
        (w.translations?.uz || '').toLowerCase().includes(q) ||
        w.partOfSpeech.toLowerCase().includes(q) ||
        w.level.toLowerCase().includes(q) ||
        w.example.toLowerCase().includes(q)
      );
    });
  }, [
    words,
    langFilter,
    deckFilter,
    levelFilter,
    posFilter,
    statusFilter,
    sourceFilter,
    debouncedQuery,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredWords.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pageWords = useMemo(
    () => filteredWords.slice(startIdx, startIdx + pageSize),
    [filteredWords, startIdx, pageSize]
  );

  const hasActiveFilters =
    langFilter !== 'all' ||
    deckFilter !== 'all' ||
    levelFilter !== 'all' ||
    posFilter !== 'all' ||
    statusFilter !== 'all' ||
    sourceFilter !== 'all' ||
    rawQuery.length > 0;

  const handleSpeak = (text: string, targetLang: LanguageTrack) => {
    if (!isSpeechSupported()) {
      onNotify('Brauzeringizda ovozli talaffuz qoʻllab-quvvatlanmaydi.');
      return;
    }
    const res = speakTextWithFallback(text, targetLang);
    if (!res.ok) {
      if (res.reason === 'no_uz_voice') {
        onNotify('Qurilmada oʻzbekcha (uz-UZ) ovoz paketi topilmadi.');
      } else {
        onNotify('Talaffuzni ijro etib boʻlmadi.');
      }
    } else if (res.usedFallback) {
      onNotify('Oʻzbekcha ovoz yoʻqligi sababli yaqin talaffuz ovozi ishlatildi.');
    }
  };

  const handleCreateDeck = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newDeckName.trim();
    if (!trimmed) return;
    if (decks.some((d) => d.name.toLowerCase() === trimmed.toLowerCase())) {
      onNotify('Bunday nomli toʻplam allaqachon mavjud.');
      return;
    }
    onAddDeck(trimmed);
    setNewDeckName('');
    setShowDeckInput(false);
  };

  const activeDeck = decks.find((d) => d.id === deckFilter);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Lugʻat va toʻplamlar
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Jami{' '}
            <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
              {words.length.toLocaleString()}
            </span>{' '}
            ta yozuv · sahifalangan tezkor koʻrish (60 FPS).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
          <button
            type="button"
            onClick={onOpenBulkImport}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131b26] hover:bg-slate-50 dark:hover:bg-slate-800 px-4 text-sm font-medium text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            Import (JSON / CSV)
          </button>
          <button
            type="button"
            onClick={() => onOpenAddWord(deckFilter === 'all' ? decks[0]?.id : deckFilter)}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 px-5 text-sm font-medium text-white transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Soʻz qoʻshish
          </button>
        </div>
      </div>

      {/* Language Selector + Debounced Search */}
      <div className="flex flex-col lg:flex-row gap-3">
        <div className="inline-grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-200/75 dark:bg-slate-800/80 shrink-0">
          {(['all', 'en', 'ru', 'uz'] as const).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => {
                setLangFilter(code);
                if (code !== 'all') onLangChange(code);
              }}
              className={`min-h-[40px] px-3 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                langFilter === code
                  ? 'bg-white dark:bg-[#131b26] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {code === 'all' ? 'Barchasi' : LANGUAGE_CODES_UPPER[code]}
            </button>
          ))}
        </div>

        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={rawQuery}
            onChange={(e) => setRawQuery(e.target.value)}
            placeholder="Soʻz, EN/RU/UZ tarjima, daraja (B1, 5-sinf) yoki misol qidiring..."
            aria-label="Soʻzlarni qidirish"
            className="w-full min-h-[48px] pl-10 pr-10 rounded-xl bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 dark:focus:border-blue-400"
          />
          {rawQuery && (
            <button
              type="button"
              onClick={() => setRawQuery('')}
              aria-label="Qidiruvni tozalash"
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 absolute right-1.5 top-1/2 -translate-y-1/2"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Rich Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Toʻplam filtri"
          value={deckFilter}
          onChange={(e) => setDeckFilter(e.target.value)}
          className="min-h-[38px] px-3 rounded-lg bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] text-xs sm:text-sm text-slate-700 dark:text-slate-200"
        >
          <option value="all">Barcha toʻplamlar</option>
          {decks.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Daraja filtri"
          value={levelFilter}
          onChange={(e) => setLevelFilter(e.target.value)}
          className="min-h-[38px] px-3 rounded-lg bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] text-xs sm:text-sm text-slate-700 dark:text-slate-200"
        >
          <option value="all">Barcha darajalar</option>
          {ALL_LEVELS.map((lv) => (
            <option key={lv} value={lv}>
              {lv}
            </option>
          ))}
        </select>

        <select
          aria-label="Soʻz turkumi filtri"
          value={posFilter}
          onChange={(e) => setPosFilter(e.target.value)}
          className="min-h-[38px] px-3 rounded-lg bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] text-xs sm:text-sm text-slate-700 dark:text-slate-200"
        >
          <option value="all">Barcha turkumlar</option>
          {PART_OF_SPEECH_OPTIONS.map((pos) => (
            <option key={pos} value={pos}>
              {pos}
            </option>
          ))}
        </select>

        <select
          aria-label="Holat filtri"
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as 'all' | ReviewStatus | 'difficult')
          }
          className="min-h-[38px] px-3 rounded-lg bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] text-xs sm:text-sm text-slate-700 dark:text-slate-200"
        >
          <option value="all">Barcha holatlar</option>
          <option value="new">{STATUS_LABELS.new}</option>
          <option value="learning">{STATUS_LABELS.learning}</option>
          <option value="mastered">{STATUS_LABELS.mastered}</option>
          <option value="difficult">Qiyin soʻzlar</option>
        </select>

        <select
          aria-label="Manba turi filtri"
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value as 'all' | WordSourceType)}
          className="min-h-[38px] px-3 rounded-lg bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] text-xs sm:text-sm text-slate-700 dark:text-slate-200"
        >
          <option value="all">Barcha manbalar</option>
          <option value="verified">{SOURCE_TYPE_LABELS.verified}</option>
          <option value="imported">{SOURCE_TYPE_LABELS.imported}</option>
          <option value="generated">{SOURCE_TYPE_LABELS.generated}</option>
        </select>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={() => {
              setLangFilter('all');
              setDeckFilter('all');
              setLevelFilter('all');
              setPosFilter('all');
              setStatusFilter('all');
              setSourceFilter('all');
              setRawQuery('');
            }}
            className="min-h-[38px] px-3 rounded-lg text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
          >
            Tozalash
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowDeckInput((v) => !v)}
          className="min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-lg text-xs sm:text-sm font-medium text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors whitespace-nowrap ml-auto"
        >
          <FolderPlus className="w-4 h-4" />
          Yangi toʻplam
        </button>
      </div>

      {/* Add Custom Deck Inline Form */}
      {showDeckInput && (
        <form
          onSubmit={handleCreateDeck}
          className="flex flex-col sm:flex-row gap-2.5 p-4 rounded-2xl bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d]"
        >
          <input
            type="text"
            value={newDeckName}
            onChange={(e) => setNewDeckName(e.target.value)}
            placeholder="Yangi toʻplam nomi (masalan: Tabiat, Sport)"
            autoFocus
            className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              className="min-h-[44px] px-4 rounded-xl bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-sm font-medium text-white transition-colors"
            >
              Yaratish
            </button>
            <button
              type="button"
              onClick={() => {
                setShowDeckInput(false);
                setNewDeckName('');
              }}
              className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Bekor
            </button>
          </div>
        </form>
      )}

      {/* Optional delete custom deck */}
      {activeDeck && !activeDeck.isDefault && (
        <div className="flex items-center justify-between gap-3 px-1 text-xs text-slate-500 dark:text-slate-400">
          <span>«{activeDeck.name}» — shaxsiy toʻplam</span>
          <button
            type="button"
            onClick={() => {
              onDeleteDeck(activeDeck.id);
              setDeckFilter('all');
            }}
            className="text-red-600 dark:text-red-400 hover:underline font-medium"
          >
            Toʻplamni oʻchirish
          </button>
        </div>
      )}

      {/* Top Pagination & Result Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-xs text-slate-500 dark:text-slate-400">
        <span className="font-mono tabular-nums">
          {filteredWords.length === 0
            ? '0 natija'
            : `${(startIdx + 1).toLocaleString()}–${Math.min(
                filteredWords.length,
                startIdx + pageSize
              ).toLocaleString()} / ${filteredWords.length.toLocaleString()} ta soʻz`}
        </span>

        <div className="flex items-center gap-2">
          <label htmlFor="page-size-select" className="hidden sm:inline">
            Sahifada:
          </label>
          <select
            id="page-size-select"
            value={pageSize}
            onChange={(e) => setPageSize(Number(e.target.value) as 25 | 50 | 100)}
            className="min-h-[32px] px-2 rounded-lg bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] font-mono text-xs text-slate-700 dark:text-slate-200"
          >
            <option value={25}>25</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
        </div>
      </div>

      {/* Paginated Word List */}
      {pageWords.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#131b26] border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Soʻzlar topilmadi
          </h3>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Filtrlarni oʻzgartiring yoki yangi soʻz qoʻshing.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] divide-y divide-slate-100 dark:divide-[#222e3d]">
          {pageWords.map((w) => {
            const isConfirming = confirmDeleteId === w.id;
            return (
              <div
                key={w.id}
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
              >
                <div className="flex-1 min-w-0">
                  {/* Quiet unboxed metadata */}
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono uppercase text-slate-700 dark:text-slate-300">
                      {LANGUAGE_CODES_UPPER[w.lang]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{w.level}</span>
                    <span aria-hidden="true">·</span>
                    <span>{w.partOfSpeech}</span>
                    <span aria-hidden="true">·</span>
                    <span>{deckNameMap.get(w.deckId) ?? 'Toʻplam'}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        w.sourceType === 'generated' ? 'italic text-slate-400' : ''
                      }
                    >
                      {SOURCE_TYPE_LABELS[w.sourceType]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        w.status === 'mastered'
                          ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                          : w.status === 'learning'
                          ? 'text-amber-700 dark:text-amber-400 font-medium'
                          : ''
                      }
                    >
                      {STATUS_LABELS[w.status]}
                    </span>
                    {w.srsStage > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          SRS: {getIntervalLabel(w.srsStage)}
                        </span>
                      </>
                    )}
                    {w.difficult && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-amber-700 dark:text-amber-400">
                          Qiyin
                        </span>
                      </>
                    )}
                  </div>

                  <div className="mt-1 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <span className="text-base font-semibold text-slate-900 dark:text-slate-50">
                      {w.word}
                    </span>
                    <span className="text-sm text-slate-600 dark:text-slate-300">
                      — {w.translation}
                    </span>
                  </div>

                  {w.example && (
                    <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                      {w.example}
                    </p>
                  )}

                  {isConfirming && (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <span className="text-xs text-slate-600 dark:text-slate-400">
                        Bu soʻz oʻchirilsinmi?
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteWord(w.id);
                          setConfirmDeleteId(null);
                        }}
                        className="min-h-[34px] px-3 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-medium"
                      >
                        Ha, oʻchirish
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[34px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300"
                      >
                        Bekor
                      </button>
                    </div>
                  )}
                </div>

                {!isConfirming && (
                  <div className="flex items-center gap-1 shrink-0 -ml-2 sm:ml-0 sm:-mr-1.5">
                    <button
                      type="button"
                      onClick={() => handleSpeak(w.word, w.lang)}
                      aria-label={`${w.word} (${LANGUAGE_SHORT_LABELS[w.lang]}) talaffuzi`}
                      title="Talaffuz"
                      className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl text-blue-700 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/50 transition-colors"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleDifficult(w.id)}
                      aria-label="Qiyin soʻz belgisi"
                      aria-pressed={w.difficult}
                      title={w.difficult ? 'Qiyin belgisini olish' : 'Qiyin deb belgilash'}
                      className={`min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl transition-colors ${
                        w.difficult
                          ? 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40'
                          : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Bookmark
                        className={`w-4 h-4 ${w.difficult ? 'fill-current' : ''}`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenEditWord(w)}
                      aria-label={`${w.word} ni tahrirlash`}
                      title="Tahrirlash"
                      className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(w.id)}
                      aria-label={`${w.word} ni oʻchirish`}
                      title="Oʻchirish"
                      className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl text-slate-500 hover:text-red-600 hover:bg-red-50 dark:text-slate-400 dark:hover:text-red-400 dark:hover:bg-red-950/40 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Bottom Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-3 pt-1">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-4 rounded-xl border border-slate-200 dark:border-[#222e3d] bg-white dark:bg-[#131b26] text-sm font-medium text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            Oldingi
          </button>

          <span className="font-mono tabular-nums text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            {safePage} / {totalPages}
          </span>

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-4 rounded-xl border border-slate-200 dark:border-[#222e3d] bg-white dark:bg-[#131b26] text-sm font-medium text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            Keyingi
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
