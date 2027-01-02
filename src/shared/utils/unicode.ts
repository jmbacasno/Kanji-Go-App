/**
 * Converts a single character's first Unicode code point to a lowercase,
 * zero-padded hex string (5 digits by default, matching KanjiVG codes).
 */
export function characterToHexCode(character: string, padLength = 5): string | null {
  const codePoint = character.codePointAt(0);
  if (codePoint === undefined) return null;
  return codePoint.toString(16).padStart(padLength, '0');
}

/**
 * Converts a hex Unicode code point string back to its character, or returns
 * null when invalid or out of range.
 */
export function hexCodeToCharacter(code: string): string | null {
  const codePoint = Number.parseInt(code, 16);
  if (!Number.isFinite(codePoint) || codePoint < 0 || codePoint > 0x10ffff) {
    return null;
  }
  return String.fromCodePoint(codePoint);
}
