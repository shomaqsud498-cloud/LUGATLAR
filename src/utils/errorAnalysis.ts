import { MistakeLog, MistakeType } from '../types';
import { normalizeAnswer } from './matching';

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

function stripSignsAndAccents(s: string): string {
  return s
    .toLowerCase()
    .replace(/[ьъ]/g, '')
    .replace(/[ʻʼ’‘`´′']/g, '')
    .replace(/ё/g, 'е')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function classifyMistake(
  userAnswer: string,
  expectedAnswer: string,
  isMultipleChoice: boolean
): MistakeType {
  if (isMultipleChoice) {
    return 'wrong_translation';
  }

  const trimmedUser = userAnswer.trim();
  const variants = expectedAnswer
    .split(/[,/;]/)
    .map((v) => v.trim())
    .filter(Boolean);
  const targets = variants.length > 0 ? variants : [expectedAnswer.trim()];

  // Check accent / case / Russian soft-hard sign / apostrophe mismatch
  const strippedUser = stripSignsAndAccents(trimmedUser);
  if (
    strippedUser &&
    targets.some((t) => stripSignsAndAccents(t) === strippedUser)
  ) {
    return 'accent_case';
  }

  // Check typo / spelling / letter swap distance
  const normUser = normalizeAnswer(trimmedUser);
  for (const t of targets) {
    const normTarget = normalizeAnswer(t);
    if (!normUser || !normTarget) continue;
    const dist = levenshteinDistance(normUser, normTarget);
    const maxAllowed = normTarget.length <= 4 ? 1 : normTarget.length <= 8 ? 2 : 3;
    if (dist > 0 && dist <= maxAllowed) {
      return 'typo';
    }
  }

  return 'wrong_translation';
}

export interface MistakeInsight {
  id: string;
  title: string;
  detail: string;
  count: number;
}

export function analyzeMistakePatterns(logs: MistakeLog[]): MistakeInsight[] {
  if (logs.length === 0) return [];

  let swapCount = 0;
  let softSignCount = 0;
  let capitalizationCount = 0;
  let apostropheCount = 0;
  let typoTotal = 0;
  let wrongTransTotal = 0;

  for (const log of logs) {
    if (log.type === 'typo') typoTotal++;
    if (log.type === 'wrong_translation') wrongTransTotal++;

    const u = log.userAnswer.trim();
    const e = log.expectedAnswer.split(/[,/;]/)[0].trim();

    if (u && e && u.toLowerCase() === e.toLowerCase() && u !== e) {
      capitalizationCount++;
    }

    if (
      /[ьъё]/i.test(e) &&
      u.toLowerCase().replace(/[ьъ]/g, '').replace(/ё/g, 'е') ===
        e.toLowerCase().replace(/[ьъ]/g, '').replace(/ё/g, 'е') &&
      u.toLowerCase() !== e.toLowerCase()
    ) {
      softSignCount++;
    }

    if (
      (/[oOgG]['ʻʼ’‘`]/.test(e) || /[oOgG]['ʻʼ’‘`]/.test(u)) &&
      u.toLowerCase().replace(/['ʻʼ’‘`]/g, '') ===
        e.toLowerCase().replace(/['ʻʼ’‘`]/g, '')
    ) {
      apostropheCount++;
    }

    // Detect adjacent character swap (transposition)
    const nu = normalizeAnswer(u);
    const ne = normalizeAnswer(e);
    if (nu.length === ne.length && nu !== ne) {
      let diffs: number[] = [];
      for (let i = 0; i < nu.length; i++) {
        if (nu[i] !== ne[i]) diffs.push(i);
      }
      if (
        diffs.length === 2 &&
        diffs[1] === diffs[0] + 1 &&
        nu[diffs[0]] === ne[diffs[1]] &&
        nu[diffs[1]] === ne[diffs[0]]
      ) {
        swapCount++;
      }
    }
  }

  const insights: MistakeInsight[] = [];

  if (swapCount > 0) {
    insights.push({
      id: 'swaps',
      title: 'Yonma-yon harflar almashishi',
      detail: `${swapCount} marta harflar oʻrni almashib yozilgan. Javobni yuborishdan oldin soʻzni bir marta qayta oʻqing.`,
      count: swapCount,
    });
  }

  if (softSignCount > 0) {
    insights.push({
      id: 'soft-sign',
      title: 'Ruscha ь / ъ va ё / е farqlari',
      detail: `${softSignCount} ta xatoda yumshatish belgisi yoki ё harfi tushib qolgan.`,
      count: softSignCount,
    });
  }

  if (apostropheCount > 0) {
    insights.push({
      id: 'apostrophe',
      title: 'Oʻzbekcha oʻ / gʻ tutuq va belgilar',
      detail: `${apostropheCount} ta holatda oʻ / gʻ belgilari turlicha kiritilgan.`,
      count: apostropheCount,
    });
  }

  if (capitalizationCount > 0) {
    insights.push({
      id: 'case',
      title: 'Katta-kichik harf farqi',
      detail: `${capitalizationCount} marta toʻgʻri soʻz boshqa registrda yozilgan.`,
      count: capitalizationCount,
    });
  }

  if (typoTotal > 0) {
    insights.push({
      id: 'typos',
      title: 'Yozma imlo xatolari',
      detail: `Jami ${typoTotal} ta yaqin imlo xatosi qayd etildi — yozma mashq bilan tez kamayadi.`,
      count: typoTotal,
    });
  }

  if (wrongTransTotal > 0) {
    insights.push({
      id: 'wrong-trans',
      title: 'Maʼno / tarjima chalkashligi',
      detail: `${wrongTransTotal} ta xato notoʻgʻri tarjima tanlash bilan bogʻliq. Kartochkalarda misol gaplarga eʼtibor bering.`,
      count: wrongTransTotal,
    });
  }

  return insights.sort((a, b) => b.count - a.count).slice(0, 4);
}
