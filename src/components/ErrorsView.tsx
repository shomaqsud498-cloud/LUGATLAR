import React, { useMemo, useState } from 'react';
import {
  Play,
  Layers,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react';
import {
  Deck,
  LANGUAGE_SHORT_LABELS,
  MISTAKE_TYPE_LABELS,
  MistakeLog,
  MistakeType,
  VocabWord,
} from '../types';
import { analyzeMistakePatterns } from '../utils/errorAnalysis';

interface ErrorsViewProps {
  words: VocabWord[];
  decks: Deck[];
  mistakeLogs: MistakeLog[];
  onPracticeMistakes: (mode: 'flashcards' | 'quiz', mistakeWords: VocabWord[]) => void;
  onClearMistakeLogs: () => void;
}

export const ErrorsView: React.FC<ErrorsViewProps> = ({
  words,
  decks,
  mistakeLogs,
  onPracticeMistakes,
  onClearMistakeLogs,
}) => {
  const [logFilter, setLogFilter] = useState<'all' | MistakeType>('all');
  const [confirmClear, setConfirmClear] = useState(false);

  const deckNameMap = useMemo(() => {
    const map = new Map<string, string>();
    decks.forEach((d) => map.set(d.id, d.name));
    return map;
  }, [decks]);

  const activeMistakeWords = useMemo(() => {
    return words.filter((w) => w.activeMistake || (w.wrongCount > 0 && w.difficult));
  }, [words]);

  const topMissedWords = useMemo(() => {
    return [...words]
      .filter((w) => w.wrongCount > 0)
      .sort((a, b) => {
        if (b.wrongCount !== a.wrongCount) return b.wrongCount - a.wrongCount;
        const rateA = a.wrongCount / Math.max(1, a.reviewCount);
        const rateB = b.wrongCount / Math.max(1, b.reviewCount);
        return rateB - rateA;
      })
      .slice(0, 5);
  }, [words]);

  const langStats = useMemo(() => {
    return (['en', 'ru', 'uz'] as const).map((lang) => {
      const langWords = words.filter((w) => w.lang === lang);
      const totalAttempts = langWords.reduce(
        (s, w) => s + w.correctCount + w.wrongCount,
        0
      );
      const totalWrong = langWords.reduce((s, w) => s + w.wrongCount, 0);
      const rate = totalAttempts > 0 ? Math.round((totalWrong / totalAttempts) * 100) : 0;
      return { lang, label: LANGUAGE_SHORT_LABELS[lang], totalWrong, totalAttempts, rate };
    });
  }, [words]);

  const deckStats = useMemo(() => {
    return decks
      .map((deck) => {
        const deckWords = words.filter((w) => w.deckId === deck.id);
        const totalAttempts = deckWords.reduce(
          (s, w) => s + w.correctCount + w.wrongCount,
          0
        );
        const totalWrong = deckWords.reduce((s, w) => s + w.wrongCount, 0);
        const rate = totalAttempts > 0 ? Math.round((totalWrong / totalAttempts) * 100) : 0;
        return { id: deck.id, name: deck.name, totalWrong, totalAttempts, rate };
      })
      .sort((a, b) => b.rate - a.rate);
  }, [decks, words]);

  const totalAttemptsAll = words.reduce((s, w) => s + w.correctCount + w.wrongCount, 0);
  const totalWrongAll = words.reduce((s, w) => s + w.wrongCount, 0);
  const overallErrorRate =
    totalAttemptsAll > 0 ? Math.round((totalWrongAll / totalAttemptsAll) * 100) : 0;

  const clearedCount = words.filter(
    (w) => w.wrongCount > 0 && !w.activeMistake && !w.difficult && (w.mistakeStreakClear ?? 0) >= 2
  ).length;

  const insights = useMemo(() => analyzeMistakePatterns(mistakeLogs), [mistakeLogs]);

  const filteredLogs = useMemo(() => {
    if (logFilter === 'all') return mistakeLogs;
    return mistakeLogs.filter((l) => l.type === logFilter);
  }, [mistakeLogs, logFilter]);

  return (
    <div className="space-y-6">
      {/* Header + Focused Practice Actions */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Xatolar tahlili
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Koʻp xato qilingan soʻzlarni kuzating va ketma-ket 2 marta toʻgʻri topib tozalang.
          </p>
        </div>

        {activeMistakeWords.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onPracticeMistakes('quiz', activeMistakeWords)}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-700 px-5 text-sm font-semibold text-white transition-colors whitespace-nowrap"
            >
              <Play className="w-4 h-4" />
              Xatolarni mashq qilish ({activeMistakeWords.length})
            </button>
            <button
              type="button"
              onClick={() => onPracticeMistakes('flashcards', activeMistakeWords)}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131b26] px-4 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Layers className="w-4 h-4" />
              Kartalarda koʻrish
            </button>
          </div>
        )}
      </div>

      {/* Key Metric Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 rounded-2xl bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] p-5">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Faol xato soʻzlar</p>
          <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-amber-700 dark:text-amber-400">
            {activeMistakeWords.length}
          </p>
        </div>
        <div className="lg:border-l border-slate-100 dark:border-[#222e3d] lg:pl-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Jurnal yozuvlari</p>
          <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-50">
            {mistakeLogs.length}
          </p>
        </div>
        <div className="lg:border-l border-slate-100 dark:border-[#222e3d] lg:pl-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Umumiy xato ulushi</p>
          <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-50">
            {overallErrorRate}%
          </p>
        </div>
        <div className="lg:border-l border-slate-100 dark:border-[#222e3d] lg:pl-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Tozalangan (2/2)</p>
          <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-emerald-700 dark:text-emerald-400">
            {clearedCount}
          </p>
        </div>
      </section>

      {/* Top 5 & Error Rate Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Top 5 Most-Missed Words */}
        <section className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] p-5 sm:p-6 space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Eng koʻp xato qilingan 5 ta soʻz
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              2/2 toʻgʻri javob → tozalanadi
            </span>
          </div>

          {topMissedWords.length === 0 ? (
            <div className="py-8 text-center">
              <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-600 dark:text-emerald-400 mb-2" />
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Hozircha xato qilingan soʻzlar yoʻq
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Test yoki yozma tekshiruvni ishlang — natijalar shu yerda tahlil qilinadi.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-[#222e3d]">
              {topMissedWords.map((w, idx) => {
                const attempts = Math.max(1, w.correctCount + w.wrongCount);
                const errPct = Math.round((w.wrongCount / attempts) * 100);
                const streakClear = w.mistakeStreakClear ?? 0;
                const isActive = w.activeMistake || (w.wrongCount > 0 && w.difficult);

                return (
                  <div
                    key={w.id}
                    className="py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="font-mono tabular-nums text-xs text-slate-400 mt-1">
                        0{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {LANGUAGE_SHORT_LABELS[w.lang]} · {deckNameMap.get(w.deckId) ?? 'Toʻplam'}
                        </p>
                        <p className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {w.word}{' '}
                          <span className="font-normal text-slate-500 dark:text-slate-400">
                            — {w.translation}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {w.wrongCount} xato · {errPct}%
                      </p>
                      <p
                        className={`text-xs font-mono tabular-nums ${
                          !isActive && streakClear >= 2
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {!isActive && streakClear >= 2
                          ? 'Tozalangan'
                          : `Tiklash: ${Math.min(2, streakClear)}/2`}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Error Rate by Language & Deck */}
        <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] p-5 sm:p-6 space-y-5">
          <div className="space-y-3">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Til boʻyicha xato ulushi
            </h2>
            {langStats.map((stat) => (
              <div key={stat.lang} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    {stat.label}
                  </span>
                  <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                    {stat.totalWrong} / {stat.totalAttempts} ({stat.rate}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-amber-600 dark:bg-amber-400 transition-all duration-300"
                    style={{ width: `${stat.rate}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-[#222e3d] space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Toʻplamlar kesimida
            </h3>
            {deckStats.map((d) => (
              <div key={d.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-700 dark:text-slate-300 truncate pr-2">
                    {d.name}
                  </span>
                  <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                    {d.rate}%
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-blue-700 dark:bg-blue-400 transition-all duration-300"
                    style={{ width: `${d.rate}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Pattern Insights */}
      {insights.length > 0 && (
        <section className="rounded-2xl bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Xato namunalari va tavsiyalar
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {insights.map((ins) => (
              <div
                key={ins.id}
                className="rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 p-4 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                    {ins.title}
                  </h3>
                  <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                    {ins.count}x
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {ins.detail}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Mistake Log Table */}
      <section className="rounded-2xl bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Xatolar jurnali ({filteredLogs.length})
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 overflow-x-auto max-w-full">
              {(
                [
                  { id: 'all', label: 'Barchasi' },
                  { id: 'typo', label: 'Imlo' },
                  { id: 'accent_case', label: 'Urgʻu / registr' },
                  { id: 'wrong_translation', label: 'Tarjima' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setLogFilter(f.id)}
                  className={`min-h-[32px] px-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    logFilter === f.id
                      ? 'bg-white dark:bg-[#131b26] text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {mistakeLogs.length > 0 && !confirmClear && (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="min-h-[36px] inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Tarixni tozalash
              </button>
            )}
          </div>
        </div>

        {confirmClear && (
          <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 p-3.5 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs sm:text-sm text-red-900 dark:text-red-200">
              Xatolar jurnali yozuvlari oʻchirilsinmi? (Soʻzlar va streak saqlanadi.)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onClearMistakeLogs();
                  setConfirmClear(false);
                }}
                className="min-h-[34px] px-3 rounded-lg bg-red-600 text-white text-xs font-medium"
              >
                Ha, tozalash
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="min-h-[34px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131b26] text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Bekor
              </button>
            </div>
          </div>
        )}

        {filteredLogs.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
            Tanlangan tur boʻyicha xatolar qayd etilmagan.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead className="text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-[#222e3d]">
                <tr>
                  <th className="py-2.5 pr-4 font-medium">Soʻz</th>
                  <th className="py-2.5 px-3 font-medium">Sizning javobingiz</th>
                  <th className="py-2.5 px-3 font-medium">Toʻgʻri javob</th>
                  <th className="py-2.5 px-3 font-medium">Xato turi</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Vaqt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#222e3d]">
                {filteredLogs.slice(0, 30).map((log) => (
                  <tr key={log.id} className="align-top">
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        {log.word}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {LANGUAGE_SHORT_LABELS[log.lang]} · {deckNameMap.get(log.deckId) ?? 'Toʻplam'}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-red-700 dark:text-red-400">
                      <span className="inline-flex items-center gap-1.5">
                        {log.userAnswer || '—'}
                        <ArrowRight className="w-3 h-3 text-slate-400 hidden sm:inline" />
                      </span>
                    </td>
                    <td className="py-3 px-3 font-medium text-emerald-700 dark:text-emerald-400">
                      {log.expectedAnswer}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {MISTAKE_TYPE_LABELS[log.type]}
                    </td>
                    <td className="py-3 pl-3 font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 text-right whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
