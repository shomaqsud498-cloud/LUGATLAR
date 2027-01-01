import React, { useEffect, useState } from 'react';
import {
  ALL_LEVELS,
  Deck,
  LANGUAGE_SHORT_LABELS,
  LanguageTrack,
  MultiTranslations,
  PART_OF_SPEECH_OPTIONS,
  VocabWord,
} from '../types';
import { ModalSheet } from './ModalSheet';

interface WordFormModalProps {
  open: boolean;
  editingWord: VocabWord | null;
  defaultLang: LanguageTrack;
  defaultDeckId: string;
  decks: Deck[];
  onClose: () => void;
  onSave: (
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
  ) => void;
}

export const WordFormModal: React.FC<WordFormModalProps> = ({
  open,
  editingWord,
  defaultLang,
  defaultDeckId,
  decks,
  onClose,
  onSave,
}) => {
  const [lang, setLang] = useState<LanguageTrack>(defaultLang);
  const [deckId, setDeckId] = useState(defaultDeckId);
  const [word, setWord] = useState('');
  const [translation, setTranslation] = useState('');
  const [altEn, setAltEn] = useState('');
  const [altRu, setAltRu] = useState('');
  const [altUz, setAltUz] = useState('');
  const [partOfSpeech, setPartOfSpeech] = useState('Ot');
  const [level, setLevel] = useState('A1');
  const [example, setExample] = useState('');
  const [exampleTranslation, setExampleTranslation] = useState('');
  const [difficult, setDifficult] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingWord) {
      setLang(editingWord.lang);
      setDeckId(editingWord.deckId);
      setWord(editingWord.word);
      setTranslation(editingWord.translation);
      setAltEn(editingWord.translations?.en || '');
      setAltRu(editingWord.translations?.ru || '');
      setAltUz(editingWord.translations?.uz || '');
      setPartOfSpeech(editingWord.partOfSpeech || 'Ot');
      setLevel(editingWord.level || 'A1');
      setExample(editingWord.example);
      setExampleTranslation(editingWord.exampleTranslation || '');
      setDifficult(editingWord.difficult);
    } else {
      setLang(defaultLang);
      setDeckId(defaultDeckId || decks[0]?.id || '');
      setWord('');
      setTranslation('');
      setAltEn('');
      setAltRu('');
      setAltUz('');
      setPartOfSpeech('Ot');
      setLevel(defaultLang === 'uz' ? '1-sinf' : 'A1');
      setExample('');
      setExampleTranslation('');
      setDifficult(false);
    }
  }, [open, editingWord, defaultLang, defaultDeckId, decks]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!word.trim()) {
      setError('Soʻzni kiriting.');
      return;
    }
    if (!translation.trim()) {
      setError('Tarjimasini kiriting.');
      return;
    }

    const translations: MultiTranslations = {
      ...(altEn.trim() ? { en: altEn.trim() } : {}),
      ...(altRu.trim() ? { ru: altRu.trim() } : {}),
      ...(altUz.trim() ? { uz: altUz.trim() } : {}),
    };
    if (lang === 'en' && !translations.uz) translations.uz = translation.trim();
    if (lang === 'ru' && !translations.uz) translations.uz = translation.trim();

    onSave(
      {
        lang,
        deckId: deckId || decks[0]?.id || 'deck-umumiy',
        word: word.trim(),
        translation: translation.trim(),
        translations: Object.keys(translations).length > 0 ? translations : undefined,
        partOfSpeech: partOfSpeech.trim() || 'Ot',
        level: level.trim() || 'A1',
        example: example.trim(),
        exampleTranslation: exampleTranslation.trim(),
        difficult,
      },
      editingWord?.id
    );
    onClose();
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={editingWord ? 'Soʻzni tahrirlash' : 'Yangi soʻz qoʻshish'}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label
              htmlFor="word-lang"
              className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5"
            >
              Til
            </label>
            <select
              id="word-lang"
              value={lang}
              onChange={(e) => setLang(e.target.value as LanguageTrack)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
            >
              <option value="en">{LANGUAGE_SHORT_LABELS.en}</option>
              <option value="ru">{LANGUAGE_SHORT_LABELS.ru}</option>
              <option value="uz">{LANGUAGE_SHORT_LABELS.uz}</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="word-level"
              className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5"
            >
              Daraja / sinf
            </label>
            <select
              id="word-level"
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
            >
              {ALL_LEVELS.map((lv) => (
                <option key={lv} value={lv}>
                  {lv}
                </option>
              ))}
              {level && !ALL_LEVELS.includes(level as (typeof ALL_LEVELS)[number]) && (
                <option value={level}>{level}</option>
              )}
            </select>
          </div>
          <div>
            <label
              htmlFor="word-deck"
              className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5"
            >
              Toʻplam (Deck)
            </label>
            <select
              id="word-deck"
              value={deckId}
              onChange={(e) => setDeckId(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
            >
              {decks.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="word-text"
              className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5"
            >
              {lang === 'en'
                ? 'Inglizcha soʻz'
                : lang === 'ru'
                ? 'Ruscha soʻz'
                : 'Oʻzbekcha soʻz'}
            </label>
            <input
              id="word-text"
              type="text"
              value={word}
              onChange={(e) => {
                setWord(e.target.value);
                if (error) setError('');
              }}
              placeholder={
                lang === 'en'
                  ? 'Masalan: Courage'
                  : lang === 'ru'
                  ? 'Masalan: Смелость'
                  : 'Masalan: Jasorat'
              }
              autoFocus
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 dark:focus:border-blue-400"
            />
          </div>
          <div>
            <label
              htmlFor="word-translation"
              className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5"
            >
              {lang === 'uz' ? 'Asosiy tarjima (EN / RU)' : 'Oʻzbekcha tarjima'}
            </label>
            <input
              id="word-translation"
              type="text"
              value={translation}
              onChange={(e) => {
                setTranslation(e.target.value);
                if (error) setError('');
              }}
              placeholder={lang === 'uz' ? 'Masalan: Courage / Смелость' : 'Masalan: Jasorat'}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 dark:focus:border-blue-400"
            />
          </div>
        </div>

        {/* Cross-language translations */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          {lang !== 'en' && (
            <div>
              <label
                htmlFor="word-alt-en"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Inglizcha ekvivalent (ixtiyoriy)
              </label>
              <input
                id="word-alt-en"
                type="text"
                value={altEn}
                onChange={(e) => setAltEn(e.target.value)}
                placeholder="EN ↔ UZ / EN ↔ RU uchun"
                className="w-full min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
              />
            </div>
          )}
          {lang !== 'ru' && (
            <div>
              <label
                htmlFor="word-alt-ru"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Ruscha ekvivalent (ixtiyoriy)
              </label>
              <input
                id="word-alt-ru"
                type="text"
                value={altRu}
                onChange={(e) => setAltRu(e.target.value)}
                placeholder="EN ↔ RU / RU ↔ UZ uchun"
                className="w-full min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
              />
            </div>
          )}
          {lang !== 'uz' && (
            <div className="sm:col-span-2">
              <label
                htmlFor="word-alt-uz"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Qisqa oʻzbekcha maʼno (ixtiyoriy)
              </label>
              <input
                id="word-alt-uz"
                type="text"
                value={altUz}
                onChange={(e) => setAltUz(e.target.value)}
                placeholder="Asosiy tarjimadan farqli boʻlsa kiriting"
                className="w-full min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
              />
            </div>
          )}
        </div>

        {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
          <div>
            <label
              htmlFor="word-pos"
              className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5"
            >
              Soʻz turkumi
            </label>
            <select
              id="word-pos"
              value={partOfSpeech}
              onChange={(e) => setPartOfSpeech(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 dark:focus:border-blue-400"
            >
              {PART_OF_SPEECH_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
              {partOfSpeech &&
                !PART_OF_SPEECH_OPTIONS.includes(
                  partOfSpeech as (typeof PART_OF_SPEECH_OPTIONS)[number]
                ) && <option value={partOfSpeech}>{partOfSpeech}</option>}
            </select>
          </div>
          <label className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={difficult}
              onChange={(e) => setDifficult(e.target.checked)}
              className="w-4 h-4 accent-amber-600 rounded"
            />
            <span className="text-sm text-slate-800 dark:text-slate-200">
              Qiyin soʻz sifatida belgilash
            </span>
          </label>
        </div>

        <div>
          <label
            htmlFor="word-example"
            className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5"
          >
            Misol gap (ixtiyoriy)
          </label>
          <textarea
            id="word-example"
            rows={2}
            value={example}
            onChange={(e) => setExample(e.target.value)}
            placeholder={
              lang === 'en'
                ? 'Masalan: It takes courage to speak in front of class.'
                : lang === 'ru'
                ? 'Masalan: Нужно много смелости, чтобы выступить первым.'
                : 'Masalan: Sahnaga chiqish uchun jasorat kerak.'
            }
            className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 dark:focus:border-blue-400 resize-none"
          />
        </div>

        <div>
          <label
            htmlFor="word-example-tr"
            className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5"
          >
            Misol tarjimasi (ixtiyoriy)
          </label>
          <input
            id="word-example-tr"
            type="text"
            value={exampleTranslation}
            onChange={(e) => setExampleTranslation(e.target.value)}
            placeholder="Misol gapning tarjimasi..."
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 dark:focus:border-blue-400"
          />
        </div>

        <div className="flex items-center gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            Bekor qilish
          </button>
          <button
            type="submit"
            className="flex-1 min-h-[46px] rounded-xl bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-sm font-medium text-white transition-colors"
          >
            {editingWord ? 'Saqlash' : 'Qoʻshish'}
          </button>
        </div>
      </form>
    </ModalSheet>
  );
};
