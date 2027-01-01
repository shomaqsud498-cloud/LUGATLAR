import { SRS_INTERVAL_DAYS, VocabWord } from '../types';

export function addDaysISO(days: number, from: Date = new Date()): string {
  const dt = new Date(from);
  dt.setDate(dt.getDate() + days);
  return dt.toISOString();
}

export function getIntervalLabel(stage: number): string {
  const safe = Math.min(SRS_INTERVAL_DAYS.length - 1, Math.max(0, stage));
  const days = SRS_INTERVAL_DAYS[safe];
  if (days === 0) return 'Hozir';
  return `${days} kun`;
}

export function isWordDue(word: VocabWord, nowMs: number = Date.now()): boolean {
  if (!word.nextReviewAt) return true;
  const dueMs = Date.parse(word.nextReviewAt);
  if (Number.isNaN(dueMs)) return true;
  return dueMs <= nowMs;
}

/**
 * Computes next SRS stage & interval (1, 3, 7, 14, 30 days) based on rating:
 * - 1 (Qiyin): resets to 1 day (stage 1) and flags difficult/active mistake
 * - 2 (Yaxshi): advances stage gently (1 -> 3 -> 7 -> 14 -> 30)
 * - 3 (Yodladim): jumps faster toward mastery (min 3 -> 7 -> 14 -> 30)
 */
export function computeNextSRS(
  currentStage: number,
  confidence: 1 | 2 | 3
): { stage: number; days: number; nextReviewAt: string } {
  const cur = Math.min(5, Math.max(0, currentStage || 0));
  let nextStage = cur;

  if (confidence === 1) {
    nextStage = 1; // 1 day
  } else if (confidence === 2) {
    nextStage = Math.min(5, Math.max(1, cur + 1)); // 1, 3, 7, 14, 30
  } else {
    nextStage = Math.min(5, Math.max(2, cur + 2)); // jumps to 3, 14, 30
  }

  const days = SRS_INTERVAL_DAYS[nextStage];
  return {
    stage: nextStage,
    days,
    nextReviewAt: addDaysISO(days),
  };
}
