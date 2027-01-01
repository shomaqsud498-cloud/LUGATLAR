/**
 * Normalizes text for lenient comparison across Uzbek, English, and Russian answers.
 * Handles casing, accents/diacritics, apostrophe variants, Russian ё/е, and punctuation.
 */
export function normalizeAnswer(input: string): string {
  return input
    .toLowerCase()
    .trim()
    // Normalize all Uzbek/typographic apostrophes
    .replace(/[ʻʼ’‘`´′]/g, "'")
    // Treat Russian ё as е for lenient checking
    .replace(/ё/g, 'е')
    // Normalize Uzbek o'/g' with optional apostrophe tolerance in comparison
    .replace(/o'/g, 'o')
    .replace(/g'/g, 'g')
    // Strip combining diacritical marks
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    // Remove punctuation except spaces and hyphens
    .replace(/[.,!?;:()"«»—–-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Checks if a typed answer matches the target translation leniently.
 * Accepts any synonym separated by comma, slash, or semicolon.
 */
export function isTypedAnswerCorrect(
  userInput: string,
  targetTranslation: string
): boolean {
  const cleanedUser = normalizeAnswer(userInput);
  if (!cleanedUser) return false;

  const fullTarget = normalizeAnswer(targetTranslation);
  if (cleanedUser === fullTarget) return true;

  const variants = targetTranslation
    .split(/[,/;]/)
    .map((part) => normalizeAnswer(part))
    .filter(Boolean);

  return variants.some((variant) => variant === cleanedUser);
}
