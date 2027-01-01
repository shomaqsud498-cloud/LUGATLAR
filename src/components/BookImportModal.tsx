import React, { useRef, useState } from 'react';
import { Upload, FileText } from 'lucide-react';
import {
  BOOK_GENRES,
  BookContentRecord,
  BookGenre,
  BookItem,
  GRADE_LEVELS,
  LANGUAGE_SHORT_LABELS,
  LanguageTrack,
} from '../types';
import {
  downloadGrade1TemplateJSON,
  parseBookCatalogText,
  parseUploadedBookFile,
} from '../utils/libraryLoader';
import { ModalSheet } from './ModalSheet';

interface BookImportModalProps {
  open: boolean;
  onClose: () => void;
  onImportBooks: (
    books: BookItem[],
    contents: BookContentRecord[],
    notice?: string
  ) => Promise<void>;
}

export const BookImportModal: React.FC<BookImportModalProps> = ({
  open,
  onClose,
  onImportBooks,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const catalogFileRef = useRef<HTMLInputElement | null>(null);
  const [tab, setTab] = useState<'file' | 'catalog'>('file');
  const [lang, setLang] = useState<LanguageTrack>('uz');
  const [grade, setGrade] = useState<string>('6-sinf');
  const [genre, setGenre] = useState<BookGenre>('Badiiy');

  const [catalogFormat, setCatalogFormat] = useState<'json' | 'csv'>('csv');
  const [catalogText, setCatalogText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleBookFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setBusy(true);
    try {
      const { book, content, notice } = await parseUploadedBookFile(file, {
        lang,
        grade,
        genre,
      });
      await onImportBooks([book], content ? [content] : [], notice);
      onClose();
    } catch {
      setError('Faylni oʻqishda xatolik yuz berdi.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleCatalogFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    const detectedFormat: 'json' | 'csv' = ext === 'json' ? 'json' : 'csv';
    setCatalogFormat(detectedFormat);
    try {
      const text = await file.text();
      setCatalogText(text);
    } catch {
      setError('Katalog faylini oʻqishda xatolik yuz berdi.');
    } finally {
      e.target.value = '';
    }
  };

  const handleCatalogSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const { books, contents, error: parseErr } = parseBookCatalogText(
      catalogText,
      catalogFormat
    );
    if (parseErr) {
      setError(parseErr);
      return;
    }
    if (books.length === 0) {
      setError('Hech qanday kitob yozuvi topilmadi.');
      return;
    }
    setBusy(true);
    try {
      await onImportBooks(books, contents);
      setCatalogText('');
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalSheet
      open={open}
      onClose={busy ? () => {} : onClose}
      title="Kitob yoki katalog yuklash"
      size="lg"
    >
      <div className="space-y-5">
        <div className="inline-grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
          <button
            type="button"
            onClick={() => {
              setTab('file');
              setError('');
            }}
            className={`min-h-[38px] px-4 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
              tab === 'file'
                ? 'bg-white dark:bg-[#131b26] text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Kitob fayli (.txt / .md / .json / .epub)
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('catalog');
              setError('');
            }}
            className={`min-h-[38px] px-4 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
              tab === 'catalog'
                ? 'bg-white dark:bg-[#131b26] text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Katalog (JSON / CSV)
          </button>
        </div>

        {tab === 'file' ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Til
                </label>
                <select
                  value={lang}
                  onChange={(e) => setLang(e.target.value as LanguageTrack)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-sm"
                >
                  <option value="uz">{LANGUAGE_SHORT_LABELS.uz}</option>
                  <option value="en">{LANGUAGE_SHORT_LABELS.en}</option>
                  <option value="ru">{LANGUAGE_SHORT_LABELS.ru}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Sinf
                </label>
                <select
                  value={grade}
                  onChange={(e) => setGrade(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-sm"
                >
                  {GRADE_LEVELS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Janr
                </label>
                <select
                  value={genre}
                  onChange={(e) => setGenre(e.target.value as BookGenre)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-sm"
                >
                  {BOOK_GENRES.map((gn) => (
                    <option key={gn} value={gn}>
                      {gn}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() => fileRef.current?.click()}
              className="w-full rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 dark:hover:border-blue-400 p-8 flex flex-col items-center justify-center gap-2 text-center transition-colors disabled:opacity-50"
            >
              <Upload className="w-6 h-6 text-blue-700 dark:text-blue-400" />
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {busy ? 'Yuklanmoqda...' : 'Faylni tanlash (.txt, .md, .json, .epub)'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
                <code>.txt</code>, <code>.md</code> va <code>.json</code> kitoblari toʻliq oʻqish rejimida ochiladi. <code>.epub</code> fayllardan metadata ajratib olinadi.
              </p>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".txt,.md,.json,.epub,text/plain,text/markdown,application/json,application/epub+zip"
              className="hidden"
              onChange={handleBookFile}
            />
          </div>
        ) : (
          <form onSubmit={handleCatalogSubmit} className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex gap-1.5">
                {(['csv', 'json'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setCatalogFormat(fmt)}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-mono uppercase border ${
                      catalogFormat === fmt
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => catalogFileRef.current?.click()}
                className="min-h-[34px] px-3 rounded-lg border border-blue-200 dark:border-blue-800 text-xs font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40"
              >
                Fayldan oʻqish (.json / .csv)
              </button>
              <input
                ref={catalogFileRef}
                type="file"
                accept=".json,.csv,application/json,text/csv"
                className="hidden"
                onChange={handleCatalogFile}
              />
            </div>

            <textarea
              rows={5}
              value={catalogText}
              onChange={(e) => setCatalogText(e.target.value)}
              placeholder={
                catalogFormat === 'csv'
                  ? 'title,author,language,grade,genre,estimatedMinutes,tags,summary\n"Kichik hikoya","Muallif",uz,5-sinf,Qisqa hikoyalar,15,"doʻstlik;maktab","Qisqa tavsif"'
                  : '[\n  { "title": "Short Story", "author": "Author", "language": "en", "grade": "6-sinf", "genre": "Qisqa hikoyalar", "estimatedMinutes": 10, "coverTheme": "emerald" }\n]'
              }
              className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-slate-100"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 shrink-0" />
                Matnli (`content`) yozuvlar toʻliq oʻqish rejimida ochiladi.
              </span>
              <button
                type="button"
                onClick={downloadGrade1TemplateJSON}
                className="text-blue-700 dark:text-blue-400 hover:underline font-medium"
              >
                1-sinf JSON shablon
              </button>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium"
              >
                Bekor qilish
              </button>
              <button
                type="submit"
                disabled={busy || !catalogText.trim()}
                className="min-h-[42px] px-5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold disabled:opacity-45"
              >
                Katalogga qoʻshish
              </button>
            </div>
          </form>
        )}

        {error && (
          <p className="text-xs text-red-600 dark:text-red-400" role="alert">
            {error}
          </p>
        )}
      </div>
    </ModalSheet>
  );
};
