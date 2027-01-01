import React, { useMemo, useRef, useState } from 'react';
import {
  Sun,
  Moon,
  Download,
  Upload,
  Trash2,
  RotateCcw,
  Volume2,
  Database,
  Package,
  Layers,
} from 'lucide-react';
import { exportAppDataJSON, validateAppData } from '../storage';
import { AppData, AppSettings, ThemeMode } from '../types';
import { exportWordsCSV } from '../utils/bulkImport';
import { AVAILABLE_PACKS } from '../utils/datasetLoader';
import { isSpeechSupported } from '../utils/speech';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  data: AppData;
  theme: ThemeMode;
  onThemeChange: (theme: ThemeMode) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onOpenBulkImport: () => void;
  onLoadExternalPack: (url: string, title: string) => Promise<void>;
  onExpandPracticeDataset: (
    targetTotal: number,
    onProgress: (stage: string, done: number, total: number) => void
  ) => Promise<void>;
  onClearGeneratedWords: () => Promise<void>;
  onImportData: (incoming: AppData, mode: 'replace' | 'merge') => void;
  onResetSampleData: () => void;
  onClearAllData: () => void;
  onNotify: (message: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  data,
  theme,
  onThemeChange,
  onUpdateSettings,
  onOpenBulkImport,
  onLoadExternalPack,
  onExpandPracticeDataset,
  onClearGeneratedWords,
  onImportData,
  onResetSampleData,
  onClearAllData,
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<AppData | null>(null);
  const [confirmAction, setConfirmAction] = useState<'reset' | 'clear' | null>(null);

  const [loadingPackId, setLoadingPackId] = useState<string | null>(null);
  const [genProgress, setGenProgress] = useState<{
    stage: string;
    done: number;
    total: number;
  } | null>(null);

  const speechOk = isSpeechSupported();

  const sourceCounts = useMemo(() => {
    let verified = 0;
    let imported = 0;
    let generated = 0;
    let en = 0;
    let ru = 0;
    let uz = 0;
    data.words.forEach((w) => {
      if (w.sourceType === 'verified') verified++;
      else if (w.sourceType === 'imported') imported++;
      else generated++;
      if (w.lang === 'en') en++;
      else if (w.lang === 'ru') ru++;
      else uz++;
    });
    return { verified, imported, generated, en, ru, uz };
  }, [data.words]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const validated = validateAppData(parsed);
        if (!validated) {
          setImportError('Fayl formati notoʻgʻri. Lugʻat Kartalari JSON faylini tanlang.');
          return;
        }
        setPendingImport(validated);
      } catch {
        setImportError('JSON faylini oʻqishda xatolik yuz berdi.');
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handlePackClick = async (packId: string, url: string, title: string) => {
    if (loadingPackId) return;
    setLoadingPackId(packId);
    try {
      await onLoadExternalPack(url, title);
    } finally {
      setLoadingPackId(null);
    }
  };

  const handleExpand = async (targetTotal: number) => {
    if (genProgress) return;
    setGenProgress({ stage: 'Tayyorlanmoqda...', done: 0, total: Math.max(1, targetTotal - data.words.length) });
    try {
      await onExpandPracticeDataset(targetTotal, (stage, done, total) => {
        setGenProgress({ stage, done, total });
      });
    } finally {
      setGenProgress(null);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
          Sozlamalar va zaxira
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Soʻzlar IndexedDB bazasida saqlanadi, sozlamalar va streak esa qurilmada yengil holda turadi.
        </p>
      </div>

      {/* IndexedDB & External Packs / 10k Expander */}
      <section className="rounded-2xl bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] p-5 sm:p-6 space-y-5">
        <div className="flex items-start gap-3">
          <Database className="w-5 h-5 text-blue-700 dark:text-blue-400 mt-0.5 shrink-0" />
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Maʼlumotlar bazasi (IndexedDB) va Toʻplamlar
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              10 000+ soʻz brauzerni qotirmasdan saqlanadi va sahifalab koʻrsatiladi.
            </p>
          </div>
        </div>

        {/* Clean Unboxed Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-3 border-y border-slate-100 dark:border-[#222e3d]">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Jami soʻz</p>
            <p className="mt-0.5 font-mono tabular-nums text-xl font-bold text-slate-900 dark:text-slate-50">
              {data.words.length.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Tasdiqlangan</p>
            <p className="mt-0.5 font-mono tabular-nums text-xl font-bold text-emerald-700 dark:text-emerald-400">
              {sourceCounts.verified.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Import</p>
            <p className="mt-0.5 font-mono tabular-nums text-xl font-bold text-blue-700 dark:text-blue-400">
              {sourceCounts.imported.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Namuna</p>
            <p className="mt-0.5 font-mono tabular-nums text-xl font-bold text-slate-600 dark:text-slate-300">
              {sourceCounts.generated.toLocaleString()}
            </p>
          </div>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
          EN: {sourceCounts.en.toLocaleString()} · RU: {sourceCounts.ru.toLocaleString()} · UZ:{' '}
          {sourceCounts.uz.toLocaleString()}
        </p>

        {/* External JSON Packs */}
        <div className="space-y-2.5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Tashqi tasdiqlangan paketlar
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {AVAILABLE_PACKS.map((pack) => (
              <div
                key={pack.packId}
                className="rounded-xl border border-slate-200 dark:border-[#222e3d] p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
                    <Package className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                    {pack.title}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {pack.description}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={loadingPackId === pack.packId}
                  onClick={() => handlePackClick(pack.packId, pack.url, pack.title)}
                  className="min-h-[38px] px-3.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 text-xs font-medium text-blue-800 dark:text-blue-300 hover:bg-blue-100/70 dark:hover:bg-blue-950/70 disabled:opacity-50 transition-colors self-start"
                >
                  {loadingPackId === pack.packId ? 'Yuklanmoqda...' : 'Bazaga yuklash'}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Deterministic Practice Expander (up to 10,000) */}
        <div className="pt-4 border-t border-slate-100 dark:border-[#222e3d] space-y-3">
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-slate-600 dark:text-slate-400" />
              Katta mashq bazasi (10 000 gacha)
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Tezlik va 40 savollik testlarni sinash uchun mashq yozuvlarini yarating. Barcha yaratilgan yozuvlar ochiqchasiga <strong>«Namuna»</strong> deb belgilanadi va tasdiqlangan lugʻatdan ajratib turiladi.
            </p>
          </div>

          {genProgress && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                <span>{genProgress.stage}</span>
                <span className="font-mono tabular-nums">
                  {genProgress.done.toLocaleString()} / {genProgress.total.toLocaleString()}
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-blue-700 dark:bg-blue-500 transition-all duration-150"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round((genProgress.done / Math.max(1, genProgress.total)) * 100)
                    )}%`,
                  }}
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!!genProgress || data.words.length >= 10000}
              onClick={() => handleExpand(Math.min(10000, data.words.length + 1000))}
              className="min-h-[40px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 disabled:opacity-45 transition-colors"
            >
              +1 000 ta namuna qoʻshish
            </button>
            <button
              type="button"
              disabled={!!genProgress || data.words.length >= 10000}
              onClick={() => handleExpand(10000)}
              className="min-h-[40px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-xs sm:text-sm font-medium disabled:opacity-45 transition-colors"
            >
              10 000 gacha toʻldirish
            </button>
            {sourceCounts.generated > 0 && (
              <button
                type="button"
                disabled={!!genProgress}
                onClick={onClearGeneratedWords}
                className="min-h-[40px] px-4 rounded-xl border border-amber-200 dark:border-amber-900/60 text-xs sm:text-sm font-medium text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 disabled:opacity-45 transition-colors"
              >
                Namuna yozuvlarni tozalash ({sourceCounts.generated.toLocaleString()})
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Study Goal & Pronunciation */}
      <section className="rounded-2xl bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Kunlik maqsad
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Har kuni nechta soʻzni takrorlashni rejalashtirasiz?
            </p>
          </div>
          <div className="inline-grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 shrink-0 self-start sm:self-auto">
            {[10, 15, 25, 40].map((goal) => (
              <button
                key={goal}
                type="button"
                onClick={() => onUpdateSettings({ dailyGoal: goal })}
                className={`min-h-[40px] px-3 rounded-lg font-mono tabular-nums text-sm font-medium transition-colors ${
                  data.settings.dailyGoal === goal
                    ? 'bg-white dark:bg-[#131b26] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {goal}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-5 border-t border-slate-100 dark:border-[#222e3d] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Avtomatik talaffuz
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {speechOk
                ? 'Yangi karta ochilganda soʻzni avtomatik oʻqib eshittirish (en-US / ru-RU / uz-UZ).'
                : 'Brauzeringizda Web Speech API talaffuzi qoʻllab-quvvatlanmaydi.'}
            </p>
          </div>
          <button
            type="button"
            disabled={!speechOk}
            onClick={() => onUpdateSettings({ autoSpeak: !data.settings.autoSpeak })}
            aria-pressed={data.settings.autoSpeak}
            className={`min-h-[42px] px-4 rounded-xl border inline-flex items-center justify-center gap-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto disabled:opacity-45 ${
              data.settings.autoSpeak
                ? 'border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            <Volume2 className="w-4 h-4" />
            {data.settings.autoSpeak ? 'Yoqilgan' : 'Oʻchiq'}
          </button>
        </div>
      </section>

      {/* Appearance */}
      <section className="rounded-2xl bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Koʻrinish rejimi
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Yorugʻ yoki qorongʻi mavzuni tanlang.
            </p>
          </div>

          <div className="inline-grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 shrink-0 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => onThemeChange('light')}
              className={`min-h-[40px] px-4 rounded-lg text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                theme === 'light'
                  ? 'bg-white dark:bg-[#131b26] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Sun className="w-4 h-4" />
              Yorugʻ
            </button>
            <button
              type="button"
              onClick={() => onThemeChange('dark')}
              className={`min-h-[40px] px-4 rounded-lg text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                theme === 'dark'
                  ? 'bg-white dark:bg-[#131b26] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Moon className="w-4 h-4" />
              Qorongʻi
            </button>
          </div>
        </div>
      </section>

      {/* PWA Installation */}
      <section className="rounded-2xl bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] p-5 sm:p-6">
        <PWAInstallButton variant="card" />
      </section>

      {/* JSON Backup Export & Import */}
      <section className="rounded-2xl bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] p-5 sm:p-6 space-y-5">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Zaxira nusxa (JSON / CSV)
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Soʻzlar va oʻrganish tarixini fayl sifatida yuklab oling yoki tiklang.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
          <span className="font-mono tabular-nums">{data.decks.length} ta toʻplam</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{data.words.length.toLocaleString()} ta soʻz</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            {data.words.filter((w) => w.status === 'mastered').length.toLocaleString()} ta yodlangan
          </span>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              exportAppDataJSON(data);
              onNotify('JSON zaxira fayli yuklab olindi');
            }}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 px-5 text-sm font-medium text-white transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            JSON eksport
          </button>

          <button
            type="button"
            onClick={() => {
              exportWordsCSV(data.words, data.decks);
              onNotify('CSV fayli yuklab olindi');
            }}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800 px-5 text-sm font-medium text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            CSV eksport
          </button>

          <button
            type="button"
            onClick={onOpenBulkImport}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-blue-300 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 hover:bg-blue-100/70 dark:hover:bg-blue-950/70 px-5 text-sm font-medium text-blue-800 dark:text-blue-300 transition-colors whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            Tezkor import (JSON / CSV)
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800 px-5 text-sm font-medium text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            Toʻliq zaxiradan tiklash
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={handleFileChange}
          />
        </div>

        {importError && (
          <p className="text-sm text-red-700 dark:text-red-400" role="alert">
            {importError}
          </p>
        )}

        {pendingImport && (
          <div className="rounded-xl border border-blue-200 dark:border-blue-900/70 bg-blue-50/70 dark:bg-blue-950/30 p-4 space-y-3">
            <p className="text-sm text-slate-800 dark:text-slate-200">
              Fayl topildi: <strong>{pendingImport.decks.length} ta toʻplam</strong> va{' '}
              <strong>{pendingImport.words.length.toLocaleString()} ta soʻz</strong>. Qanday yuklaymiz?
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  onImportData(pendingImport, 'merge');
                  setPendingImport(null);
                }}
                className="min-h-[40px] px-4 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs sm:text-sm font-medium transition-colors"
              >
                Mavjudiga qoʻshish
              </button>
              <button
                type="button"
                onClick={() => {
                  onImportData(pendingImport, 'replace');
                  setPendingImport(null);
                }}
                className="min-h-[40px] px-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131b26] text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                Toʻliq almashtirish
              </button>
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="min-h-[40px] px-4 rounded-lg text-slate-600 dark:text-slate-400 text-xs sm:text-sm font-medium hover:text-slate-900 dark:hover:text-slate-200"
              >
                Bekor qilish
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Reset / Clear */}
      <section className="rounded-2xl bg-white dark:bg-[#131b26] border border-slate-200 dark:border-[#222e3d] p-5 sm:p-6 space-y-4">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Maʼlumotlarni tiklash
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Boshlangʻich 36 ta EN/RU/UZ lugʻatini qaytarish yoki hamma yozuvlarni oʻchirish.
          </p>
        </div>

        {confirmAction ? (
          <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 p-4 space-y-3">
            <p className="text-sm text-red-900 dark:text-red-200">
              {confirmAction === 'clear'
                ? 'Haqiqatan ham barcha soʻzlar, shaxsiy toʻplamlar va tarixni oʻchirmoqchimisiz?'
                : 'Boshlangʻich 36 ta inglizcha, ruscha va oʻzbekcha soʻz tiklansinmi?'}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  if (confirmAction === 'clear') onClearAllData();
                  else onResetSampleData();
                  setConfirmAction(null);
                }}
                className="min-h-[40px] px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium transition-colors"
              >
                Tasdiqlash
              </button>
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="min-h-[40px] px-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131b26] text-slate-800 dark:text-slate-200 text-sm font-medium"
              >
                Bekor qilish
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => setConfirmAction('reset')}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-4 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Boshlangʻich soʻzlarni tiklash
            </button>
            <button
              type="button"
              onClick={() => setConfirmAction('clear')}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 dark:border-red-900/60 px-4 text-sm font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4" />
              Barchasini tozalash
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
