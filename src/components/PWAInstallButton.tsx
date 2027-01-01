import React, { useState } from 'react';
import { Download, Smartphone, Share, WifiOff, Check } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { ModalSheet } from './ModalSheet';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'compact',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (variant === 'card') {
    return (
      <>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Qurilmaga oʻrnatish (PWA)
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {isInstalled
                ? 'Ilova qurilmangizga oʻrnatilgan va oflayn rejimda ham ishlaydi.'
                : 'Lugʻat Kartalari ni bosh ekranga qoʻshib, internetsiz ham tezkor ochishingiz mumkin.'}
            </p>
          </div>

          {isInstalled ? (
            <div className="inline-flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0">
              <Check className="w-4 h-4" />
              Oʻrnatilgan
            </div>
          ) : isInstallable ? (
            <button
              type="button"
              onClick={install}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 px-5 py-2.5 text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              Ilovani oʻrnatish
            </button>
          ) : isIOS ? (
            <button
              type="button"
              onClick={() => setShowIOSGuide(true)}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/70 px-5 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Smartphone className="w-4 h-4" />
              iPhone ga oʻrnatish
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowIOSGuide(true)}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/70 px-5 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              Qanday oʻrnatiladi?
            </button>
          )}
        </div>

        <ModalSheet
          open={showIOSGuide}
          onClose={() => setShowIOSGuide(false)}
          title={isIOS ? 'iPhone / iPad ga oʻrnatish' : 'Ilovani oʻrnatish boʻyicha qoʻllanma'}
        >
          <div className="space-y-4 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            {isIOS ? (
              <ol className="space-y-3 list-decimal list-inside">
                <li>
                  Safari brauzeridagi <strong className="inline-flex items-center gap-1"><Share className="w-3.5 h-3.5" /> Ulashish</strong> tugmasini bosing.
                </li>
                <li>
                  Roʻyxatdan <strong>«Bosh ekranga qoʻshish»</strong> (Add to Home Screen) bandini tanlang.
                </li>
                <li>
                  Yuqori oʻng burchakdagi <strong>«Qoʻshish»</strong> tugmasini bosing.
                </li>
              </ol>
            ) : (
              <ol className="space-y-3 list-decimal list-inside">
                <li>
                  Brauzer manzil satridagi <strong>oʻrnatish belgisi</strong> yoki menyu (⋮) tugmasini bosing.
                </li>
                <li>
                  <strong>«Ilovani oʻrnatish»</strong> yoki <strong>«Bosh ekranga qoʻshish»</strong> bandini tanlang.
                </li>
                <li>
                  Shundan soʻng Lugʻat Kartalari alohida ilova kabi oflayn ham ochiladi.
                </li>
              </ol>
            )}
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full min-h-[44px] rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium hover:bg-slate-800 dark:hover:bg-white transition-colors"
            >
              Tushunarli
            </button>
          </div>
        </ModalSheet>
      </>
    );
  }

  // Compact header button (auto-hidden when already standalone or unavailable)
  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#222e3d] bg-white dark:bg-[#131b26] px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5" />
        Oʻrnatish
      </button>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-5 left-4 z-50 inline-flex items-center gap-2 rounded-xl bg-amber-600 text-white px-4 py-2.5 text-xs font-medium shadow-lg"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      Oflayn rejim — maʼlumotlar qurilmada saqlanmoqda.
    </div>
  );
};
