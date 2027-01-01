import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Upload,
  Download,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Package,
} from 'lucide-react';
import { VocabWord } from '../types';
import {
  ParsedImportRow,
  STARTER_PACKS,
  StarterPack,
  downloadSampleCSV,
  downloadSampleJSON,
  parseBulkInputChunked,
  validateParsedRows,
} from '../utils/bulkImport';
import { ModalSheet } from './ModalSheet';

interface BulkImportModalProps {
  open: boolean;
  existingWords: VocabWord[];
  onClose: () => void;
  onConfirmImport: (
    rows: ParsedImportRow[],
    duplicateMode: 'skip' | 'update',
    onProgress?: (done: number, total: number) => void
  ) => Promise<void> | void;
}

export const BulkImportModal: React.FC<BulkImportModalProps> = ({
  open,
  existingWords,
  onClose,
  onConfirmImport,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [sourceTab, setSourceTab] = useState<'paste' | 'packs'>('paste');
  const [format, setFormat] = useState<'csv' | 'json'>('csv');
  const [rawText, setRawText] = useState('');
  const [duplicateMode, setDuplicateMode] = useState<'skip' | 'update'>('skip');
  const [selectedPackId, setSelectedPackId] = useState<string | null>(null);

  const [parsedRows, setParsedRows] = useState<ParsedImportRow[]>([]);
  const [parseError, setParseError] = useState<string | undefined>(undefined);
  const [parseProgress, setParseProgress] = useState<{ done: number; total: number } | null>(null);
  const [saveProgress, setSaveProgress] = useState<{ done: number; total: number } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Debounced chunked parsing so large pastes/files never freeze the UI
  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    if (sourceTab === 'packs') {
      setParseProgress(null);
      setParseError(undefined);
      if (!selectedPackId) {
        setParsedRows([]);
        return;
      }
      const pack = STARTER_PACKS.find((p) => p.id === selectedPackId);
      if (!pack) {
        setParsedRows([]);
        return;
      }
      setParsedRows(
        validateParsedRows(
          pack.items.map((item, idx) => ({
            rowNumber: idx + 1,
            ...item,
          })),
          existingWords
        )
      );
      return;
    }

    if (!rawText.trim()) {
      setParsedRows([]);
      setParseError(undefined);
      setParseProgress(null);
      return;
    }

    const timer = window.setTimeout(async () => {
      setParseError(undefined);
      const result = await parseBulkInputChunked(
        rawText,
        format,
        existingWords,
        (done, total) => {
          if (!cancelled && total >= 250) {
            setParseProgress({ done, total });
          }
        }
      );
      if (cancelled) return;
      setParsedRows(result.rows);
      setParseError(result.parseError);
      setParseProgress(null);
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, sourceTab, selectedPackId, rawText, format, existingWords]);

  const counts = useMemo(() => {
    let valid = 0;
    let duplicate = 0;
    let invalid = 0;
    parsedRows.forEach((r) => {
      if (r.status === 'valid') valid++;
      else if (r.status === 'duplicate') duplicate++;
      else invalid++;
    });
    return { valid, duplicate, invalid, total: parsedRows.length };
  }, [parsedRows]);

  const importableCount =
    duplicateMode === 'update' ? counts.valid + counts.duplicate : counts.valid;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const lower = file.name.toLowerCase();
    const detectedFormat: 'json' | 'csv' = lower.endsWith('.json') ? 'json' : 'csv';
    setFormat(detectedFormat);
    setSourceTab('paste');
    setSelectedPackId(null);

    const reader = new FileReader();
    reader.onload = () => {
      setRawText(String(reader.result || ''));
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleLoadPack = (pack: StarterPack) => {
    setSelectedPackId(pack.id);
    setSourceTab('packs');
  };

  const handleCommit = async () => {
    if (importableCount === 0 || isSaving) return;
    setIsSaving(true);
    setSaveProgress({ done: 0, total: importableCount });
    try {
      await onConfirmImport(parsedRows, duplicateMode, (done, total) => {
        setSaveProgress({ done, total });
      });
      setRawText('');
      setSelectedPackId(null);
      setParsedRows([]);
      onClose();
    } finally {
      setIsSaving(false);
      setSaveProgress(null);
    }
  };

  return (
    <ModalSheet
      open={open}
      onClose={isSaving ? () => {} : onClose}
      title="Import (JSON / CSV)"
      size="lg"
    >
      <div className="space-y-5">
        {/* Source Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
            <button
              type="button"
              disabled={isSaving}
              onClick={() => {
                setSourceTab('paste');
                setSelectedPackId(null);
              }}
              className={`min-h-[38px] px-4 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                sourceTab === 'paste'
                  ? 'bg-white dark:bg-[#131b26] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Fayl yoki matn
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={() => setSourceTab('packs')}
              className={`min-h-[38px] px-4 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                sourceTab === 'packs'
                  ? 'bg-white dark:bg-[#131b26] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Tayyor toʻplamlar
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={downloadSampleCSV}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              CSV shablon
            </button>
            <button
              type="button"
              onClick={downloadSampleJSON}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              JSON shablon
            </button>
          </div>
        </div>

        {/* Paste / Upload Mode */}
        {sourceTab === 'paste' ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5">
                {(['csv', 'json'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    disabled={isSaving}
                    onClick={() => setFormat(fmt)}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-mono font-medium uppercase border transition-colors ${
                      format === fmt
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
                disabled={isSaving}
                onClick={() => fileRef.current?.click()}
                className="min-h-[38px] inline-flex items-center gap-2 px-3.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 text-xs font-medium text-blue-800 dark:text-blue-300 hover:bg-blue-100/70 dark:hover:bg-blue-950/70 transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                Fayl yuklash (.csv / .json)
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".csv,.json,text/csv,application/json"
                className="hidden"
                onChange={handleFileUpload}
              />
            </div>

            <textarea
              rows={5}
              value={rawText}
              disabled={isSaving}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={
                format === 'csv'
                  ? 'language,deck,word,translation,partOfSpeech,level,example\nen,Maktab,Notebook,"Daftar, bloknot",Ot,A1,"Write new words in your notebook."\nuz,Texnika,Klaviatura,"Keyboard / Клавиатура",Ot,5-sinf,"Klaviatura orqali tez yozish mumkin."'
                  : '[\n  { "language": "en", "deck": "Maktab", "word": "Notebook", "translation": "Daftar", "level": "A1", "translations": { "uz": "Daftar", "ru": "Тетрадь" } }\n]'
              }
              className="w-full p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 dark:focus:border-blue-400 resize-y"
            />
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ustunlar:{' '}
              <span className="font-mono">
                language (en/ru/uz), deck, word, translation, partOfSpeech, level, example, en, ru, uz
              </span>
              . Katta fayllar (10 000+ qator) boʻlib-boʻlib qayta ishlanadi.
            </p>
          </div>
        ) : (
          /* Starter Packs Mode */
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {STARTER_PACKS.map((pack) => {
              const selected = selectedPackId === pack.id;
              return (
                <button
                  key={pack.id}
                  type="button"
                  disabled={isSaving}
                  onClick={() => handleLoadPack(pack)}
                  className={`text-left p-4 rounded-2xl border transition-colors flex flex-col justify-between gap-3 ${
                    selected
                      ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/40'
                      : 'border-slate-200 dark:border-[#222e3d] bg-white dark:bg-slate-900/40 hover:border-slate-300 dark:hover:border-slate-600'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <Package className="w-3.5 h-3.5" />
                      <span>{pack.langLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{pack.items.length} ta</span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {pack.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {pack.description}
                    </p>
                  </div>
                  <span className="text-xs font-medium text-blue-700 dark:text-blue-400">
                    {selected ? 'Tanlandi — pastda koʻring' : 'Koʻrib chiqish →'}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Parsing or Saving Progress Bar */}
        {(parseProgress || saveProgress) && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
              <span>{saveProgress ? 'IndexedDB bazasiga saqlanmoqda...' : 'Tekshirilmoqda...'}</span>
              <span className="font-mono tabular-nums">
                {(saveProgress ?? parseProgress)?.done.toLocaleString()} /{' '}
                {(saveProgress ?? parseProgress)?.total.toLocaleString()}
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-blue-700 dark:bg-blue-500 transition-all duration-150"
                style={{
                  width: `${Math.min(
                    100,
                    Math.round(
                      ((saveProgress ?? parseProgress)!.done /
                        Math.max(1, (saveProgress ?? parseProgress)!.total)) *
                        100
                    )
                  )}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Parse Error */}
        {parseError && (
          <p className="text-sm text-red-700 dark:text-red-400" role="alert">
            {parseError}
          </p>
        )}

        {/* Validation Preview Table */}
        {counts.total > 0 && (
          <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-[#222e3d]">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                  Jami: {counts.total.toLocaleString()}
                </span>
                <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                  Yangi: {counts.valid.toLocaleString()}
                </span>
                {counts.duplicate > 0 && (
                  <span className="font-mono tabular-nums text-amber-700 dark:text-amber-400">
                    Dublikat: {counts.duplicate.toLocaleString()}
                  </span>
                )}
                {counts.invalid > 0 && (
                  <span className="font-mono tabular-nums text-red-700 dark:text-red-400">
                    Xato: {counts.invalid.toLocaleString()}
                  </span>
                )}
              </div>

              {counts.duplicate > 0 && (
                <div className="inline-grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800/80">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => setDuplicateMode('skip')}
                    className={`min-h-[30px] px-2.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                      duplicateMode === 'skip'
                        ? 'bg-white dark:bg-[#131b26] text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Dublikatlarni oʻtkazib yuborish
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => setDuplicateMode('update')}
                    className={`min-h-[30px] px-2.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                      duplicateMode === 'update'
                        ? 'bg-white dark:bg-[#131b26] text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Yangilash
                  </button>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-[#222e3d] overflow-x-auto max-h-60 overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 dark:bg-slate-900/70 sticky top-0 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-[#222e3d]">
                  <tr>
                    <th className="py-2 px-3 font-medium">#</th>
                    <th className="py-2 px-3 font-medium">Holat</th>
                    <th className="py-2 px-3 font-medium">Til</th>
                    <th className="py-2 px-3 font-medium">Daraja</th>
                    <th className="py-2 px-3 font-medium">Toʻplam</th>
                    <th className="py-2 px-3 font-medium">Soʻz</th>
                    <th className="py-2 px-3 font-medium">Tarjima</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#222e3d]">
                  {parsedRows.slice(0, 60).map((row) => (
                    <tr
                      key={`${row.rowNumber}-${row.word}-${row.lang}`}
                      className={
                        row.status === 'invalid'
                          ? 'bg-red-50/40 dark:bg-red-950/20'
                          : row.status === 'duplicate'
                          ? 'bg-amber-50/35 dark:bg-amber-950/15'
                          : ''
                      }
                    >
                      <td className="py-2 px-3 font-mono tabular-nums text-slate-400">
                        {row.rowNumber}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        {row.status === 'valid' && (
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Tayyor
                          </span>
                        )}
                        {row.status === 'duplicate' && (
                          <span
                            className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-medium"
                            title={row.reason}
                          >
                            <AlertTriangle className="w-3.5 h-3.5" />
                            {duplicateMode === 'update' ? 'Yangilanadi' : 'Oʻtkaziladi'}
                          </span>
                        )}
                        {row.status === 'invalid' && (
                          <span
                            className="inline-flex items-center gap-1 text-red-700 dark:text-red-400 font-medium"
                            title={row.reason}
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            {row.reason}
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 font-mono uppercase text-slate-600 dark:text-slate-300">
                        {row.lang}
                      </td>
                      <td className="py-2 px-3 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {row.level}
                      </td>
                      <td className="py-2 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {row.deckName}
                      </td>
                      <td className="py-2 px-3 font-medium text-slate-900 dark:text-slate-100">
                        {row.word || '—'}
                      </td>
                      <td className="py-2 px-3 text-slate-700 dark:text-slate-300">
                        {row.translation || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {parsedRows.length > 60 && (
                <p className="p-2.5 text-center text-xs text-slate-500 border-t border-slate-100 dark:border-[#222e3d]">
                  Yana {(parsedRows.length - 60).toLocaleString()} ta qator mavjud (hammasi saqlanadi).
                </p>
              )}
            </div>
          </div>
        )}

        {/* Action Footer */}
        <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            className="min-h-[44px] px-5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-45 transition-colors"
          >
            Bekor qilish
          </button>
          <button
            type="button"
            disabled={importableCount === 0 || isSaving}
            onClick={handleCommit}
            className="min-h-[44px] px-6 rounded-xl bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 disabled:opacity-45 text-sm font-semibold text-white transition-colors"
          >
            {isSaving
              ? 'Saqlanmoqda...'
              : importableCount > 0
              ? `${importableCount.toLocaleString()} ta soʻzni saqlash`
              : 'Saqlash'}
          </button>
        </div>
      </div>
    </ModalSheet>
  );
};
