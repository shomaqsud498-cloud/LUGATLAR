import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Volume2,
  Bookmark,
  RotateCw,
  Plus,
  Check,
  AlertCircle,
  ArrowLeftRight,
  Clock,
} from 'lucide-react';
import {
  ALL_LEVELS,
  Deck,
  LANGUAGE_CODES_UPPER,
  LANGUAGE_SHORT_LABELS,
  LanguageTrack,
  ReviewStatus,
  SOURCE_TYPE_LABELS,
  STATUS_LABELS,
  VocabWord,
  getTranslationForTarget,
} from '../types';
import { isSpeechSupported, speakTextWithFallback } from '../utils/speech';
import { computeNextSRS, getIntervalLabel, isWordDue } from '../utils/srs';

interface FlashcardsViewProps {
  words: VocabWord[];
  decks: Deck[];
  lang: LanguageTrack;
  targetLang: LanguageTrack;
  selectedDeckId: string;
  onlyDifficult: boolean;
  dailyReviewed: number;
  dailyGoal: number;
  streak: number;
  autoSpeak: boolean;
  onLangChange: (lang: LanguageTrack) => void;
  onTargetLangChange: (target: LanguageTrack) => void;
  onSwapPair: () => void;
  onDeckChange: (deckId: string) => void;
  onToggleDifficultFilter: () => void;
  onRateWord: (wordId: string, confidence: 1 | 2 | 3) => void;
  onToggleWordDifficult: (wordId: string) => void;
  onOpenAddWord: () => void;
  onOpenQuiz: () => void;
  onNotify: (msg: string) => void;
}

const LANG_OPTIONS: LanguageTrack[] = ['en', 'ru', 'uz'];

export const FlashcardsView: React.FC<FlashcardsViewProps> = ({
  words,
  decks,
  lang,
  targetLang,
  selectedDeckId,
  onlyDifficult,
  dailyReviewed,
  dailyGoal,
  streak,
  autoSpeak,
  onLangChange,
  onTargetLangChange,
  onSwapPair,
  onDeckChange,
  onToggleDifficultFilter,
  onRateWord,
  onToggleWordDifficult,
  onOpenAddWord,
  onOpenQuiz,
  onNotify,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | ReviewStatus>('all');
  const [levelFilter, setLevelFilter] = useState<string>('all');
  const [onlyDue, setOnlyDue] = useState(false);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const trackWords = useMemo(
    () => words.filter((w) => w.lang === lang),
    [words, lang]
  );

  const dueCount = useMemo(
    () => trackWords.filter((w) => isWordDue(w)).length,
    [trackWords]
  );

  const deckWords = useMemo(() => {
    const nowMs = Date.now();
    return trackWords.filter((w) => {
      if (selectedDeckId !== 'all' && w.deckId !== selectedDeckId) return false;
      if (onlyDifficult && !w.difficult) return false;
      if (statusFilter !== 'all' && w.status !== statusFilter) return false;
      if (levelFilter !== 'all' && w.level !== levelFilter) return false;
      if (onlyDue && !isWordDue(w, nowMs)) return false;
      return true;
    });
  }, [trackWords, selectedDeckId, onlyDifficult, statusFilter, levelFilter, onlyDue]);

  const masteredCount = useMemo(
    () => trackWords.filter((w) => w.status === 'mastered').length,
    [trackWords]
  );
  const learningCount = useMemo(
    () => trackWords.filter((w) => w.status === 'learning').length,
    [trackWords]
  );
  const difficultCount = useMemo(
    () => trackWords.filter((w) => w.difficult).length,
    [trackWords]
  );
  const goalPct = Math.min(100, Math.round((dailyReviewed / Math.max(1, dailyGoal)) * 100));

  useEffect(() => {
    setIndex(0);
    setFlipped(false);
  }, [lang, targetLang, selectedDeckId, onlyDifficult, statusFilter, levelFilter, onlyDue]);

  useEffect(() => {
    if (index >= deckWords.length && deckWords.length > 0) {
      setIndex(deckWords.length - 1);
    }
  }, [deckWords.length, index]);

  const currentCard = deckWords[index] ?? null;

  const currentBackTranslation = useMemo(() => {
    if (!currentCard) return { text: '', isFallback: false };
    return getTranslationForTarget(currentCard, targetLang);
  }, [currentCard, targetLang]);

  const deckNameMap = useMemo(() => {
    const map = new Map<string, string>();
    decks.forEach((d) => map.set(d.id, d.name));
    return map;
  }, [decks]);

  const handlePronounce = useCallback(
    (text: string, speakLang: LanguageTrack, e?: React.MouseEvent) => {
      e?.stopPropagation();
      if (!isSpeechSupported()) {
        onNotify('Brauzeringizda ovozli talaffuz qoʻllab-quvvatlanmaydi.');
        return;
      }
      const res = speakTextWithFallback(text, speakLang);
      if (!res.ok) {
        if (res.reason === 'no_uz_voice') {
          onNotify('Qurilmada oʻzbekcha (uz-UZ) ovoz paketi topilmadi.');
        } else {
          onNotify('Talaffuzni ijro etib boʻlmadi.');
        }
      } else if (res.usedFallback) {
        onNotify('Oʻzbekcha ovoz yoʻqligi sababli yaqin talaffuz ovozi ishlatildi.');
      }
    },
    [onNotify]
  );

  // Optional auto-pronounce on card change
  useEffect(() => {
    if (autoSpeak && currentCard && !flipped) {
      speakTextWithFallback(currentCard.word, currentCard.lang);
    }
  }, [autoSpeak, currentCard, flipped]);

  const goPrev = useCallback(() => {
    if (deckWords.length <= 1) return;
    setFlipped(false);
    setIndex((prev) => (prev - 1 + deckWords.length) % deckWords.length);
  }, [deckWords.length]);

  const goNext = useCallback(() => {
    if (deckWords.length <= 1) return;
    setFlipped(false);
    setIndex((prev) => (prev + 1) % deckWords.length);
  }, [deckWords.length]);

  const handleRate = useCallback(
    (confidence: 1 | 2 | 3) => {
      if (!currentCard) return;
      onRateWord(currentCard.id, confidence);
      setFlipped(false);
      if (deckWords.length > 1) {
        setIndex((prev) => (prev + 1) % deckWords.length);
      }
    },
    [currentCard, deckWords.length, onRateWord]
  );

  // Keyboard shortcuts: Space = flip, Left/Right = navigate, 1/2/3 = confidence
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"]')) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (!currentCard) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setFlipped((v) => !v);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === '1') {
        handleRate(1);
      } else if (e.key === '2') {
        handleRate(2);
      } else if (e.key === '3') {
        handleRate(3);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentCard, goNext, goPrev, handleRate]);

  const nextGoodDays = currentCard ? computeNextSRS(currentCard.srsStage, 2).days : 1;
  const nextEasyDays = currentCard ? computeNextSRS(currentCard.srsStage, 3).days : 3;

  return (
    <div className="space-y-6">
      {/* Header & Bidirectional 3-Language Pair Selector */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Kartochkalar
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {LANGUAGE_SHORT_LABELS[lang]} → {LANGUAGE_SHORT_LABELS[targetLang]} yoʻnalishida takrorlang.
          </p>
        </div>

        {/* Pair Selector: Source <-> Target */}
        <div className="inline-flex items-center gap-1.5 p-1.5 rounded-xl bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] self-start md:self-auto">
          <label className="sr-only" htmlFor="pair-source">
            Asosiy til
          </label>
          <select
            id="pair-source"
            value={lang}
            onChange={(e) => {
              const nextSrc = e.target.value as LanguageTrack;
              onLangChange(nextSrc);
              if (nextSrc === targetLang) {
                onTargetLangChange(nextSrc === 'uz' ? 'en' : 'uz');
              }
            }}
            className="min-h-[38px] px-2.5 rounded-lg bg-slate-100 dark:bg-slate-800/90 text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
          >
            {LANG_OPTIONS.map((code) => (
              <option key={code} value={code}>
                {LANGUAGE_CODES_UPPER[code]} · {LANGUAGE_SHORT_LABELS[code]}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onSwapPair}
            aria-label="Tillarni almashtirish"
            title="Tillarni almashtirish"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-600 hover:text-blue-700 hover:bg-blue-50 dark:text-slate-300 dark:hover:text-blue-400 dark:hover:bg-blue-950/50 transition-colors"
          >
            <ArrowLeftRight className="w-4 h-4" />
          </button>

          <label className="sr-only" htmlFor="pair-target">
            Tarjima tili
          </label>
          <select
            id="pair-target"
            value={targetLang}
            onChange={(e) => {
              const nextTgt = e.target.value as LanguageTrack;
              if (nextTgt === lang) {
                onSwapPair();
              } else {
                onTargetLangChange(nextTgt);
              }
            }}
            className="min-h-[38px] px-2.5 rounded-lg bg-slate-100 dark:bg-slate-800/90 text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
          >
            {LANG_OPTIONS.map((code) => (
              <option key={code} value={code}>
                {LANGUAGE_CODES_UPPER[code]} · {LANGUAGE_SHORT_LABELS[code]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main 2-column Desktop Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Flashcard Stage */}
        <div className="lg:col-span-8 space-y-4">
          {/* Deck & Quick Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full flex-1">
              <button
                type="button"
                onClick={() => onDeckChange('all')}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs sm:text-sm font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  selectedDeckId === 'all'
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                    : 'bg-white dark:bg-[#131b26] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-[#222e3d] hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                Barcha toʻplamlar
              </button>
              {decks.map((deck) => {
                const active = selectedDeckId === deck.id;
                return (
                  <button
                    key={deck.id}
                    type="button"
                    onClick={() => onDeckChange(deck.id)}
                    className={`min-h-[38px] px-3.5 rounded-lg text-xs sm:text-sm font-medium border transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                        : 'bg-white dark:bg-[#131b26] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-[#222e3d] hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {deck.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Level + Due + Difficult row */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Daraja filtri"
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
              className="min-h-[38px] px-3 rounded-lg bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              <option value="all">Barcha darajalar</option>
              {ALL_LEVELS.map((lv) => (
                <option key={lv} value={lv}>
                  {lv}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setOnlyDue((v) => !v)}
              aria-pressed={onlyDue}
              className={`min-h-[38px] inline-flex items-center gap-1.5 px-3.5 rounded-lg text-xs sm:text-sm font-medium border transition-colors whitespace-nowrap shrink-0 ${
                onlyDue
                  ? 'bg-blue-50 border-blue-300 text-blue-900 dark:bg-blue-950/50 dark:border-blue-700 dark:text-blue-300'
                  : 'bg-white dark:bg-[#131b26] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-[#222e3d] hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              Bugun takrorlash ({dueCount.toLocaleString()})
            </button>

            <button
              type="button"
              onClick={onToggleDifficultFilter}
              aria-pressed={onlyDifficult}
              className={`min-h-[38px] inline-flex items-center gap-1.5 px-3.5 rounded-lg text-xs sm:text-sm font-medium border transition-colors whitespace-nowrap shrink-0 ${
                onlyDifficult
                  ? 'bg-amber-50 border-amber-300 text-amber-900 dark:bg-amber-950/50 dark:border-amber-700 dark:text-amber-300'
                  : 'bg-white dark:bg-[#131b26] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-[#222e3d] hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <AlertCircle className="w-3.5 h-3.5" />
              Qiyin ({difficultCount.toLocaleString()})
            </button>
          </div>

          {/* 3D Card Area */}
          {!currentCard ? (
            <div className="rounded-3xl bg-white dark:bg-[#131b26] border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center min-h-[320px] flex flex-col items-center justify-center">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Bu filtr boʻyicha soʻz topilmadi
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 max-w-sm">
                Boshqa toʻplam, daraja yoki til juftligini tanlang yoxud yangi soʻz qoʻshing.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                {(onlyDifficult ||
                  selectedDeckId !== 'all' ||
                  statusFilter !== 'all' ||
                  levelFilter !== 'all' ||
                  onlyDue) && (
                  <button
                    type="button"
                    onClick={() => {
                      onDeckChange('all');
                      setStatusFilter('all');
                      setLevelFilter('all');
                      setOnlyDue(false);
                      if (onlyDifficult) onToggleDifficultFilter();
                    }}
                    className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                  >
                    Filtrni tozalash
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenAddWord}
                  className="min-h-[44px] inline-flex items-center gap-2 px-5 rounded-xl bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-sm font-medium text-white transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Soʻz qoʻshish
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Top Card Meta (clean unboxed text) */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 px-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="font-mono tabular-nums font-medium text-slate-800 dark:text-slate-200">
                    {(index + 1).toLocaleString()} / {deckWords.length.toLocaleString()}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{deckNameMap.get(currentCard.deckId) ?? 'Toʻplam'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{currentCard.level}</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      currentCard.sourceType === 'generated'
                        ? 'text-slate-500 italic'
                        : 'text-slate-600 dark:text-slate-300'
                    }
                  >
                    {SOURCE_TYPE_LABELS[currentCard.sourceType]}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      currentCard.status === 'mastered'
                        ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                        : currentCard.status === 'learning'
                        ? 'text-amber-700 dark:text-amber-400 font-medium'
                        : 'text-slate-500 dark:text-slate-400'
                    }
                  >
                    {STATUS_LABELS[currentCard.status]}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    SRS: {getIntervalLabel(currentCard.srsStage)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleWordDifficult(currentCard.id)}
                  aria-pressed={currentCard.difficult}
                  className={`inline-flex items-center gap-1 font-medium transition-colors ${
                    currentCard.difficult
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <Bookmark
                    className={`w-3.5 h-3.5 ${currentCard.difficult ? 'fill-current' : ''}`}
                  />
                  {currentCard.difficult ? 'Qiyin' : 'Belgilash'}
                </button>
              </div>

              {/* 3D Flip Scene */}
              <div className="flip-scene">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setFlipped((v) => !v)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      setFlipped((v) => !v);
                    }
                  }}
                  aria-label={
                    flipped
                      ? 'Kartaning old tomonini koʻrsatish'
                      : 'Kartani agʻdarib tarjimasini koʻrish'
                  }
                  className={`flip-card relative w-full min-h-[300px] sm:min-h-[340px] cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 rounded-3xl ${
                    flipped ? 'is-flipped' : ''
                  }`}
                >
                  {/* Front Face */}
                  <div className="flip-face absolute inset-0 rounded-3xl bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] p-6 sm:p-8 flex flex-col justify-between shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {LANGUAGE_CODES_UPPER[currentCard.lang]} · {currentCard.partOfSpeech}
                        {currentCard.difficult ? ' · Qiyin soʻz' : ''}
                      </span>

                      <button
                        type="button"
                        onClick={(e) =>
                          handlePronounce(currentCard.word, currentCard.lang, e)
                        }
                        aria-label={`${currentCard.word} talaffuzini eshitish`}
                        title="Talaffuzni eshitish"
                        className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-blue-700 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/50 transition-colors"
                      >
                        <Volume2 className="w-5 h-5" />
                      </button>
                    </div>

                    <div className="text-center py-6">
                      <p className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-slate-50 break-words">
                        {currentCard.word}
                      </p>
                      <p className="mt-4 inline-flex items-center gap-1.5 text-xs text-slate-400 dark:text-slate-500">
                        <RotateCw className="w-3.5 h-3.5" />
                        {LANGUAGE_SHORT_LABELS[targetLang]} tarjimani koʻrish uchun bosing
                      </p>
                    </div>

                    <div className="h-5" aria-hidden="true" />
                  </div>

                  {/* Back Face */}
                  <div className="flip-face flip-face-back absolute inset-0 rounded-3xl bg-blue-50/40 dark:bg-[#162030] border border-blue-200/80 dark:border-blue-900/60 p-6 sm:p-8 flex flex-col justify-between shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-blue-700 dark:text-blue-400">
                        {currentCard.word} → {LANGUAGE_CODES_UPPER[targetLang]}
                        {currentBackTranslation.isFallback ? ' (asosiy tarjima)' : ''}
                      </span>

                      <button
                        type="button"
                        onClick={(e) =>
                          handlePronounce(
                            currentCard.example || currentBackTranslation.text,
                            currentCard.example ? currentCard.lang : targetLang,
                            e
                          )
                        }
                        aria-label="Misol gapni tinglash"
                        title="Misol gapni tinglash"
                        className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-blue-700 hover:bg-blue-100/80 dark:text-blue-400 dark:hover:bg-blue-900/50 transition-colors"
                      >
                        <Volume2 className="w-5 h-5" />
                      </button>
                    </div>

                    <div className="text-center py-4 space-y-4">
                      <p className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-50 break-words">
                        {currentBackTranslation.text}
                      </p>

                      {currentCard.example && (
                        <div className="max-w-md mx-auto pt-3 border-t border-blue-200/70 dark:border-slate-700/80 space-y-1.5">
                          <p className="text-sm sm:text-base text-slate-800 dark:text-slate-200 leading-relaxed">
                            “{currentCard.example}”
                          </p>
                          {currentCard.exampleTranslation && (
                            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                              {currentCard.exampleTranslation}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    <p className="text-center text-xs text-slate-500 dark:text-slate-400">
                      Qayta bosib old tomonga qayting
                    </p>
                  </div>
                </div>
              </div>

              {/* Navigation & Confidence Rating Controls with SRS intervals */}
              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={goPrev}
                  disabled={deckWords.length <= 1}
                  aria-label="Oldingi karta"
                  className="min-h-[52px] min-w-[46px] px-3 sm:px-4 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#222e3d] bg-white dark:bg-[#131b26] text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span className="hidden sm:inline">Oldingi</span>
                </button>

                <div className="grid grid-cols-3 gap-2 flex-1 max-w-md">
                  <button
                    type="button"
                    onClick={() => handleRate(1)}
                    className="min-h-[52px] px-2 sm:px-3 rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-950/70 text-amber-900 dark:text-amber-300 transition-colors flex flex-col items-center justify-center leading-tight"
                  >
                    <span className="text-xs sm:text-sm font-medium">
                      <span className="hidden sm:inline font-mono opacity-60 mr-1">1</span>
                      Qiyin
                    </span>
                    <span className="text-[10px] font-mono tabular-nums opacity-75">
                      1 kun
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRate(2)}
                    className="min-h-[52px] px-2 sm:px-3 rounded-xl border border-blue-200 dark:border-blue-900/70 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 dark:hover:bg-blue-950/70 text-blue-900 dark:text-blue-300 transition-colors flex flex-col items-center justify-center leading-tight"
                  >
                    <span className="text-xs sm:text-sm font-medium">
                      <span className="hidden sm:inline font-mono opacity-60 mr-1">2</span>
                      Yaxshi
                    </span>
                    <span className="text-[10px] font-mono tabular-nums opacity-75">
                      {nextGoodDays} kun
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRate(3)}
                    className="min-h-[52px] px-2 sm:px-3 rounded-xl border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/70 text-emerald-900 dark:text-emerald-300 transition-colors flex flex-col items-center justify-center leading-tight"
                  >
                    <span className="text-xs sm:text-sm font-medium">
                      <span className="hidden sm:inline font-mono opacity-60 mr-1">3</span>
                      Yodladim
                    </span>
                    <span className="text-[10px] font-mono tabular-nums opacity-75">
                      {nextEasyDays} kun
                    </span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={goNext}
                  disabled={deckWords.length <= 1}
                  aria-label="Keyingi karta"
                  className="min-h-[52px] min-w-[46px] px-3 sm:px-4 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#222e3d] bg-white dark:bg-[#131b26] text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap"
                >
                  <span className="hidden sm:inline">Keyingi</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* Desktop Keyboard Shortcut Hint */}
              <p className="hidden md:block text-center text-xs text-slate-500 dark:text-slate-400">
                Tezkor tugmalar: <span className="font-mono">Space</span> agʻdarish ·{' '}
                <span className="font-mono">← / →</span> oʻtish ·{' '}
                <span className="font-mono">1 / 2 / 3</span> baholash
              </p>
            </div>
          )}
        </div>

        {/* Side Summary Panel */}
        <aside className="lg:col-span-4 space-y-5">
          {/* Daily Goal & Streak */}
          <section className="rounded-2xl bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] p-5 space-y-4">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Kunlik maqsad
              </h2>
              <span className="font-mono tabular-nums text-sm font-semibold text-blue-700 dark:text-blue-400">
                {dailyReviewed} / {dailyGoal}
              </span>
            </div>

            <div
              className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden"
              role="progressbar"
              aria-valuenow={goalPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Kunlik koʻrib chiqish maqsadi"
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  goalPct >= 100
                    ? 'bg-emerald-600 dark:bg-emerald-400'
                    : 'bg-blue-700 dark:bg-blue-500'
                }`}
                style={{ width: `${goalPct}%` }}
              />
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-[#222e3d] text-xs text-slate-600 dark:text-slate-400">
              <span>Ketma-ketlik (Streak)</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {streak} kun
              </span>
            </div>

            {goalPct >= 100 && (
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                <Check className="w-3.5 h-3.5" />
                Bugungi maqsad bajarildi!
              </p>
            )}
          </section>

          {/* Status Breakdown & Filter */}
          <section className="rounded-2xl bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] p-5 space-y-3">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Holat boʻyicha ({trackWords.length.toLocaleString()})
            </h2>

            <div className="space-y-1">
              {(
                [
                  { id: 'all', label: 'Barcha soʻzlar', count: trackWords.length },
                  {
                    id: 'new',
                    label: STATUS_LABELS.new,
                    count: trackWords.length - masteredCount - learningCount,
                  },
                  {
                    id: 'learning',
                    label: STATUS_LABELS.learning,
                    count: learningCount,
                  },
                  {
                    id: 'mastered',
                    label: STATUS_LABELS.mastered,
                    count: masteredCount,
                  },
                ] as const
              ).map((item) => {
                const active = statusFilter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setStatusFilter(item.id)}
                    className={`w-full min-h-[40px] px-3 rounded-xl flex items-center justify-between text-sm transition-colors ${
                      active
                        ? 'bg-blue-50 text-blue-800 font-medium dark:bg-blue-950/50 dark:text-blue-300'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <span>{item.label}</span>
                    <span className="font-mono tabular-nums text-xs opacity-80">
                      {item.count.toLocaleString()}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-[#222e3d] flex flex-col gap-2">
              <button
                type="button"
                onClick={onOpenQuiz}
                className="w-full min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-sm font-medium transition-colors"
              >
                Oʻzini sinab koʻrish
              </button>
              <button
                type="button"
                onClick={onOpenAddWord}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <Plus className="w-4 h-4" />
                Yangi soʻz qoʻshish
              </button>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
};
