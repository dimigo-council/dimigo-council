const BEFORE = 30;
const LENGTH = 120;

/** The part of the first text that contains the word, on one line. Null when none does. */
export function snippetOf(texts: string[], word: string): string | null {
  const needle = word.toLowerCase();
  for (const text of texts) {
    const found = text.toLowerCase().indexOf(needle);
    if (found < 0) continue;
    const start = Math.max(0, found - BEFORE);
    const end = Math.max(start + LENGTH, found + word.length);
    const part = text.slice(start, end).replace(/\s+/g, ' ').trim();
    return `${start > 0 ? '…' : ''}${part}${end < text.length ? '…' : ''}`;
  }
  return null;
}
