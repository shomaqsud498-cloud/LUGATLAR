import { LanguageTrack } from '../types';

export function isSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

const BCP47_MAP: Record<LanguageTrack, string> = {
  en: 'en-US',
  ru: 'ru-RU',
  uz: 'uz-UZ',
};

export interface SpeakResult {
  ok: boolean;
  usedFallback?: boolean;
  reason?: 'unsupported' | 'no_uz_voice' | 'error';
}

/**
 * Pronounces a word or phrase using the browser Web Speech API.
 * Supports en-US, ru-RU, and uz-UZ with a graceful fallback report.
 */
export function speakTextWithFallback(
  text: string,
  lang: LanguageTrack,
  rate: number = 0.92
): SpeakResult {
  if (!isSpeechSupported() || !text.trim()) {
    return { ok: false, reason: 'unsupported' };
  }

  try {
    const synth = window.speechSynthesis;
    synth.cancel();

    const targetBcp47 = BCP47_MAP[lang];
    const utterance = new SpeechSynthesisUtterance(text.trim());
    utterance.lang = targetBcp47;
    utterance.rate = rate;
    utterance.pitch = 1;

    const voices = synth.getVoices();
    let usedFallback = false;

    if (voices.length > 0) {
      const exactMatch = voices.find(
        (v) => v.lang.toLowerCase() === targetBcp47.toLowerCase()
      );
      const prefixMatch = voices.find((v) =>
        v.lang.toLowerCase().startsWith(lang)
      );
      if (exactMatch) {
        utterance.voice = exactMatch;
      } else if (prefixMatch) {
        utterance.voice = prefixMatch;
      } else if (lang === 'uz') {
        // Many browsers lack native uz-UZ voice; try Turkish/Russian/default cleanly and notify
        const closeVoice = voices.find(
          (v) => v.lang.toLowerCase().startsWith('tr') || v.lang.toLowerCase().startsWith('ru')
        );
        if (closeVoice) {
          utterance.voice = closeVoice;
          utterance.lang = closeVoice.lang;
          usedFallback = true;
        } else {
          return { ok: false, reason: 'no_uz_voice' };
        }
      }
    }

    synth.speak(utterance);
    return { ok: true, usedFallback };
  } catch {
    return { ok: false, reason: 'error' };
  }
}

export function speakText(
  text: string,
  lang: LanguageTrack,
  rate: number = 0.92
): boolean {
  return speakTextWithFallback(text, lang, rate).ok;
}

export function stopSpeech(): void {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}
