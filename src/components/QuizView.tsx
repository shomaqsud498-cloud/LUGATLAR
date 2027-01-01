import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Volume2,
  RotateCcw,
  ArrowRight,
  ArrowLeftRight,
  Play,
} from 'lucide-react';
import {
  ALL_LEVELS,
  Deck,
  LANGUAGE_CODES_UPPER,
  LANGUAGE_SHORT_LABELS,
  LanguageTrack,
  QuizMode,
  VocabWord,
  getTranslationForTarget,
} from '../types';
import { isTypedAnswerCorrect } from '../utils/matching';
import { isSpeechSupported, speakTextWithFallback } from '../utils/speech';

interface QuizViewProps {
  words: VocabWord[];
  decks: Deck[];
  lang: LanguageTrack;
  targetLang: LanguageTrack;
  dailyReviewed: number;
  dailyGoal: number;
  streak: number;
  totalAccuracyPct: number | null;
  forcedMistakeWords?: VocabWord[] | null;
  onExitForcedPractice?: () => void;
  onLangChange: (lang: LanguageTrack) => void;
  onTargetLangChange: (target: LanguageTrack) => void;
  onSwapPair: () => void;
  onRecordAnswer: (
    wordId: string,
    correct: boolean,
    userAnswer: string,
    mode: QuizMode,
    expectedAnswer: string
  ) => void;
  onNotify: (msg: string) => void;
}

interface QuizQuestion {
  word: VocabWord;
  expected: string;
  options: string[];
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const LANG_OPTIONS: LanguageTrack[] = ['en', 'ru', 'uz'];

export const QuizView: React.FC<QuizViewProps> = ({
  words,
  decks,
  lang,
  targetLang,
  dailyReviewed,
  dailyGoal,
  streak,
  totalAccuracyPct,
  forcedMistakeWords,
  onExitForcedPractice,
  onLangChange,
  onTargetLangChange,
  onSwapPair,
  onRecordAnswer,
  onNotify,
}) => {
  const [quizMode, setQuizMode] = useState<QuizMode>('multiple');
  const [scopeDeckId, setScopeDeckId] = useState<string>('all');
  const [scopeLevel, setScopeLevel] = useState<string>('all');
  const [onlyDifficult, setOnlyDifficult] = useState(false);
  const [countPref, setCountPref] = useState<number | 'all'>(10);

  // Active session state
  const [phase, setPhase] = useState<'setup' | 'active' | 'summary'>('setup');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [typedAnswer, setTypedAnswer] = useState('');
  const [answered, setAnswered] = useState<{ correct: boolean; expected: string } | null>(null);
  const [sessionCorrect, setSessionCorrect] = useState(0);
  const [missedWords, setMissedWords] = useState<VocabWord[]>([]);
  const [sessionStreak, setSessionStreak] = useState(0);
  const [bestSessionStreak, setBestSessionStreak] = useState(0);
  const [isRetryRound, setIsRetryRound] = useState(false);

  const trackWords = useMemo(
    () => words.filter((w) => w.lang === lang),
    [words, lang]
  );

  const candidateWords = useMemo(() => {
    return trackWords.filter((w) => {
      if (scopeDeckId !== 'all' && w.deckId !== scopeDeckId) return false;
      if (scopeLevel !== 'all' && w.level !== scopeLevel) return false;
      if (onlyDifficult && !w.difficult) return false;
      return true;
    });
  }, [trackWords, scopeDeckId, scopeLevel, onlyDifficult]);

  const buildQuestions = useCallback(
    (sourceWords: VocabWord[], poolWords: VocabWord[]): QuizQuestion[] => {
      // Pre-compute translation texts for fast distractor sampling even at 10k scale
      const poolTranslations = poolWords.map((w) => ({
        id: w.id,
        text: getTranslationForTarget(w, targetLang).text,
      }));
      const poolLen = poolTranslations.length;

      return shuffle(sourceWords).map((target) => {
        const expected = getTranslationForTarget(target, targetLang).text;
        const expectedLow = expected.toLowerCase();
        const distractors: string[] = [];
        const used = new Set<string>([expectedLow]);

        // Random sampling avoids shuffling all 10,000 items for every question
        let attempts = 0;
        while (distractors.length < 3 && attempts < 80 && poolLen > 1) {
          attempts++;
          const cand = poolTranslations[Math.floor(Math.random() * poolLen)];
          const low = cand.text.toLowerCase();
          if (cand.id !== target.id && cand.text && !used.has(low)) {
            used.add(low);
            distractors.push(cand.text);
          }
        }

        return {
          word: target,
          expected,
          options: shuffle([expected, ...distractors]),
        };
      });
    },
    [targetLang]
  );

  const startQuiz = useCallback(
    (customWords?: VocabWord[], retry = false) => {
      const source = customWords ?? candidateWords;
      if (source.length === 0) {
        onNotify('Tanlangan filtr boʻyicha soʻzlar yoʻq.');
        return;
      }

      const maxPick =
        !retry && countPref !== 'all'
          ? Math.min(countPref, source.length)
          : Math.min(source.length, retry ? source.length : 100);
      const picked = shuffle(source).slice(0, maxPick);
      const pool = trackWords.length >= 4 ? trackWords : words;

      setQuestions(buildQuestions(picked, pool));
      setCurrentIdx(0);
      setSelectedOption(null);
      setTypedAnswer('');
      setAnswered(null);
      setSessionCorrect(0);
      setMissedWords([]);
      setSessionStreak(0);
      setBestSessionStreak(0);
      setIsRetryRound(retry);
      setPhase('active');
    },
    [candidateWords, countPref, trackWords, words, buildQuestions, onNotify]
  );

  // Auto-start focused practice when launched from "Xatolar tahlili"
  useEffect(() => {
    if (forcedMistakeWords && forcedMistakeWords.length > 0) {
      startQuiz(forcedMistakeWords, true);
      onExitForcedPractice?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forcedMistakeWords]);

  const currentQuestion = questions[currentIdx] ?? null;

  const commitAnswer = (isCorrect: boolean, userAnswer: string) => {
    if (!currentQuestion || answered) return;
    setAnswered({
      correct: isCorrect,
      expected: currentQuestion.expected,
    });
    onRecordAnswer(
      currentQuestion.word.id,
      isCorrect,
      userAnswer,
      quizMode,
      currentQuestion.expected
    );

    if (isCorrect) {
      setSessionCorrect((c) => c + 1);
      setSessionStreak((s) => {
        const next = s + 1;
        setBestSessionStreak((best) => Math.max(best, next));
        return next;
      });
    } else {
      setSessionStreak(0);
      setMissedWords((prev) =>
        prev.some((w) => w.id === currentQuestion.word.id)
          ? prev
          : [...prev, currentQuestion.word]
      );
    }
  };

  const handleOptionSelect = (option: string) => {
    if (!currentQuestion || answered) return;
    setSelectedOption(option);
    commitAnswer(option === currentQuestion.expected, option);
  };

  const handleTypedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentQuestion || answered || !typedAnswer.trim()) return;
    commitAnswer(
      isTypedAnswerCorrect(typedAnswer, currentQuestion.expected),
      typedAnswer.trim()
    );
  };

  const handleNext = () => {
    if (currentIdx + 1 >= questions.length) {
      setPhase('summary');
      return;
    }
    setCurrentIdx((i) => i + 1);
    setSelectedOption(null);
    setTypedAnswer('');
    setAnswered(null);
  };

  const handlePronounce = (text: string, speakLang: LanguageTrack) => {
    if (!isSpeechSupported()) {
      onNotify('Brauzeringizda ovozli talaffuz qoʻllab-quvvatlanmaydi.');
      return;
    }
    const res = speakTextWithFallback(text, speakLang);
    if (!res.ok) {
      onNotify(
        res.reason === 'no_uz_voice'
          ? 'Qurilmada oʻzbekcha (uz-UZ) ovoz paketi topilmadi.'
          : 'Talaffuzni ijro etib boʻlmadi.'
      );
    }
  };

  const goalPct = Math.min(100, Math.round((dailyReviewed / Math.max(1, dailyGoal)) * 100));

  // SETUP SCREEN
  if (phase === 'setup') {
    return (
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Oʻzini sinash
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Istalgan til juftligi va darajadan 40 savollik kengaytirilgan testlar tuzing.
          </p>
        </div>

        {/* Summary Metric Strip */}
        <div className="grid grid-cols-3 gap-3 sm:gap-4 rounded-2xl bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] p-4 sm:p-5">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Aniqlik</p>
            <p className="mt-1 font-mono tabular-nums text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-50">
              {totalAccuracyPct !== null ? `${totalAccuracyPct}%` : '—'}
            </p>
          </div>
          <div className="border-l border-slate-100 dark:border-[#222e3d] pl-3 sm:pl-5">
            <p className="text-xs text-slate-500 dark:text-slate-400">Streak</p>
            <p className="mt-1 font-mono tabular-nums text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-50">
              {streak} <span className="text-xs sm:text-sm font-normal text-slate-500">kun</span>
            </p>
          </div>
          <div className="border-l border-slate-100 dark:border-[#222e3d] pl-3 sm:pl-5">
            <p className="text-xs text-slate-500 dark:text-slate-400">Kunlik maqsad</p>
            <p className="mt-1 font-mono tabular-nums text-xl sm:text-2xl font-bold text-blue-700 dark:text-blue-400">
              {dailyReviewed}/{dailyGoal}
            </p>
            <div className="mt-1.5 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-blue-700 dark:bg-blue-500 transition-all"
                style={{ width: `${goalPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Setup Card */}
        <section className="max-w-2xl rounded-2xl bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] p-5 sm:p-7 space-y-5">
          {/* Bidirectional Language Pair */}
          <div className="space-y-2">
            <span className="block text-sm font-medium text-slate-800 dark:text-slate-200">
              Til juftligi (EN↔UZ, RU↔UZ, EN↔RU)
            </span>
            <div className="flex items-center gap-2">
              <select
                aria-label="Savol tili"
                value={lang}
                onChange={(e) => {
                  const nextSrc = e.target.value as LanguageTrack;
                  onLangChange(nextSrc);
                  if (nextSrc === targetLang) {
                    onTargetLangChange(nextSrc === 'uz' ? 'en' : 'uz');
                  }
                }}
                className="flex-1 min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-900 dark:text-slate-100"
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
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <ArrowLeftRight className="w-4 h-4" />
              </button>

              <select
                aria-label="Javob tili"
                value={targetLang}
                onChange={(e) => {
                  const nextTgt = e.target.value as LanguageTrack;
                  if (nextTgt === lang) onSwapPair();
                  else onTargetLangChange(nextTgt);
                }}
                className="flex-1 min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-900 dark:text-slate-100"
              >
                {LANG_OPTIONS.map((code) => (
                  <option key={code} value={code}>
                    {LANGUAGE_CODES_UPPER[code]} · {LANGUAGE_SHORT_LABELS[code]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Test Mode */}
          <div className="space-y-2">
            <span className="block text-sm font-medium text-slate-800 dark:text-slate-200">
              Sinov turi
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setQuizMode('multiple')}
                className={`p-3.5 rounded-xl border text-left transition-colors ${
                  quizMode === 'multiple'
                    ? 'border-blue-600 bg-blue-50 dark:border-blue-500 dark:bg-blue-950/50'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Koʻp tanlovli test
                </p>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                  4 ta variantdan toʻgʻri tarjimani tanlang
                </p>
              </button>
              <button
                type="button"
                onClick={() => setQuizMode('typed')}
                className={`p-3.5 rounded-xl border text-left transition-colors ${
                  quizMode === 'typed'
                    ? 'border-blue-600 bg-blue-50 dark:border-blue-500 dark:bg-blue-950/50'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Yozma tekshiruv
                </p>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                  Tarjimani oʻzingiz yozib tekshiring
                </p>
              </button>
            </div>
          </div>

          {/* Scope: Deck & Level */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="quiz-deck"
                className="block text-sm font-medium text-slate-800 dark:text-slate-200"
              >
                Toʻplam
              </label>
              <select
                id="quiz-deck"
                value={scopeDeckId}
                onChange={(e) => setScopeDeckId(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="all">Barcha toʻplamlar</option>
                {decks.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="quiz-level"
                className="block text-sm font-medium text-slate-800 dark:text-slate-200"
              >
                Daraja / sinf
              </label>
              <select
                id="quiz-level"
                value={scopeLevel}
                onChange={(e) => setScopeLevel(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="all">Barcha darajalar</option>
                {ALL_LEVELS.map((lv) => (
                  <option key={lv} value={lv}>
                    {lv}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Question Count: 5, 10, 20, 40, Barchasi */}
          <div className="space-y-1.5">
            <span className="block text-sm font-medium text-slate-800 dark:text-slate-200">
              Savollar soni
            </span>
            <div className="grid grid-cols-5 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 min-h-[44px]">
              {([5, 10, 20, 40, 'all'] as const).map((cnt) => (
                <button
                  key={String(cnt)}
                  type="button"
                  onClick={() => setCountPref(cnt)}
                  className={`rounded-lg text-xs sm:text-sm font-mono tabular-nums font-medium transition-colors ${
                    countPref === cnt
                      ? 'bg-white dark:bg-[#131b26] text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {cnt === 'all' ? 'Barcha' : cnt}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={onlyDifficult}
              onChange={(e) => setOnlyDifficult(e.target.checked)}
              className="w-4 h-4 accent-amber-600 rounded"
            />
            <span className="text-sm text-slate-700 dark:text-slate-300">
              Faqat «Qiyin soʻzlar» ni sinash
            </span>
          </label>

          <button
            type="button"
            disabled={candidateWords.length === 0}
            onClick={() => startQuiz()}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 disabled:opacity-45 text-sm font-semibold text-white transition-colors"
          >
            <Play className="w-4 h-4" />
            Sinovni boshlash ({candidateWords.length.toLocaleString()} ta soʻz mavjud)
          </button>
        </section>
      </div>
    );
  }

  // SUMMARY SCREEN
  if (phase === 'summary') {
    const accuracy =
      questions.length > 0
        ? Math.round((sessionCorrect / questions.length) * 100)
        : 0;

    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <section className="rounded-3xl bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] p-6 sm:p-8 text-center space-y-5">
          <div className="space-y-1">
            <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
              {isRetryRound ? 'Xato soʻzlar qayta sinovi yakunlandi' : 'Sinov yakunlandi'}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 dark:text-slate-50">
              {accuracy}% aniqlik
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {questions.length} ta savoldan {sessionCorrect} tasiga toʻgʻri javob berdingiz.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 py-4 border-y border-slate-100 dark:border-[#222e3d]">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Toʻgʻri</p>
              <p className="mt-1 font-mono tabular-nums text-xl font-bold text-emerald-700 dark:text-emerald-400">
                {sessionCorrect}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Xato</p>
              <p className="mt-1 font-mono tabular-nums text-xl font-bold text-red-600 dark:text-red-400">
                {missedWords.length}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Eng uzun seriya</p>
              <p className="mt-1 font-mono tabular-nums text-xl font-bold text-slate-900 dark:text-slate-50">
                {bestSessionStreak}
              </p>
            </div>
          </div>

          {missedWords.length > 0 && (
            <div className="text-left space-y-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Xato ketgan soʻzlar ({missedWords.length})
              </h2>
              <div className="rounded-xl border border-slate-200 dark:border-[#222e3d] divide-y divide-slate-100 dark:divide-[#222e3d] max-h-56 overflow-y-auto">
                {missedWords.map((w) => (
                  <div
                    key={w.id}
                    className="px-4 py-2.5 flex items-center justify-between gap-3 text-sm"
                  >
                    <span className="font-medium text-slate-900 dark:text-slate-100">
                      {w.word}
                    </span>
                    <span className="text-slate-600 dark:text-slate-400">
                      {getTranslationForTarget(w, targetLang).text}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            {missedWords.length > 0 && (
              <button
                type="button"
                onClick={() => startQuiz(missedWords, true)}
                className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-sm font-semibold text-white transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                Xatolarni qayta sinash ({missedWords.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => startQuiz()}
              className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-sm font-semibold text-white transition-colors"
            >
              Yangi sinov
            </button>
            <button
              type="button"
              onClick={() => setPhase('setup')}
              className="min-h-[48px] px-5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              Sozlamaga qaytish
            </button>
          </div>
        </section>
      </div>
    );
  }

  // ACTIVE QUIZ SCREEN
  if (!currentQuestion) return null;
  const pct = Math.round(((currentIdx + (answered ? 1 : 0)) / questions.length) * 100);

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setPhase('setup')}
          className="text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
        >
          Chiqish
        </button>
        <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
          <span>
            {currentIdx + 1} / {questions.length}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {LANGUAGE_CODES_UPPER[currentQuestion.word.lang]}→{LANGUAGE_CODES_UPPER[targetLang]}
          </span>
          <span aria-hidden="true">·</span>
          <span>Seriya: {sessionStreak}</span>
        </div>
      </div>

      <div className="h-2 w-full rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
        <div
          className="h-full rounded-full bg-blue-700 dark:bg-blue-500 transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      <section className="rounded-3xl bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] p-6 sm:p-8 space-y-6">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isRetryRound ? 'Xato soʻz qayta sinovi · ' : ''}
              {currentQuestion.word.level} · {currentQuestion.word.partOfSpeech}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              {currentQuestion.word.word}
            </h2>
          </div>

          <button
            type="button"
            onClick={() =>
              handlePronounce(currentQuestion.word.word, currentQuestion.word.lang)
            }
            aria-label="Talaffuzni eshitish"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-blue-700 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/50 transition-colors shrink-0"
          >
            <Volume2 className="w-5 h-5" />
          </button>
        </div>

        {/* Multiple choice options */}
        {quizMode === 'multiple' ? (
          <div className="grid grid-cols-1 gap-2.5">
            {currentQuestion.options.map((opt) => {
              const isCorrectOpt = opt === currentQuestion.expected;
              const isSelected = selectedOption === opt;
              let styleClass =
                'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 text-slate-900 dark:text-slate-100 hover:border-blue-400 dark:hover:border-blue-500';
              if (answered) {
                if (isCorrectOpt) {
                  styleClass =
                    'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200';
                } else if (isSelected && !answered.correct) {
                  styleClass =
                    'border-red-400 bg-red-50 dark:bg-red-950/50 text-red-900 dark:text-red-200';
                } else {
                  styleClass =
                    'border-slate-200/60 dark:border-slate-800 text-slate-400 dark:text-slate-500';
                }
              }

              return (
                <button
                  key={opt}
                  type="button"
                  disabled={!!answered}
                  onClick={() => handleOptionSelect(opt)}
                  className={`min-h-[52px] w-full px-4 py-3 rounded-xl border text-left text-sm sm:text-base font-medium transition-colors flex items-center justify-between gap-3 ${styleClass}`}
                >
                  <span>{opt}</span>
                  {answered && isCorrectOpt && (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  )}
                  {answered && isSelected && !answered.correct && (
                    <XCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <form onSubmit={handleTypedSubmit} className="space-y-3">
            <input
              type="text"
              value={typedAnswer}
              onChange={(e) => setTypedAnswer(e.target.value)}
              disabled={!!answered}
              placeholder={`${LANGUAGE_SHORT_LABELS[targetLang]} tarjimasini yozing...`}
              autoFocus
              className="w-full min-h-[52px] px-4 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 dark:focus:border-blue-400"
            />
            {!answered && (
              <button
                type="submit"
                disabled={!typedAnswer.trim()}
                className="w-full min-h-[48px] rounded-xl bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 disabled:opacity-45 text-sm font-semibold text-white transition-colors"
              >
                Tekshirish
              </button>
            )}
          </form>
        )}

        {/* Answer Feedback */}
        {answered && (
          <div className="pt-4 border-t border-slate-100 dark:border-[#222e3d] space-y-4">
            <div className="flex items-start gap-2.5">
              {answered.correct ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              )}
              <div className="text-sm space-y-1">
                <p
                  className={`font-semibold ${
                    answered.correct
                      ? 'text-emerald-800 dark:text-emerald-300'
                      : 'text-red-800 dark:text-red-300'
                  }`}
                >
                  {answered.correct
                    ? 'Toʻgʻri javob!'
                    : `Toʻgʻri tarjima: ${answered.expected}`}
                </p>
                {currentQuestion.word.example && (
                  <p className="text-slate-600 dark:text-slate-400">
                    “{currentQuestion.word.example}”
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={handleNext}
              autoFocus
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-sm font-semibold transition-colors"
            >
              {currentIdx + 1 >= questions.length ? 'Natijani koʻrish' : 'Keyingi savol'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
