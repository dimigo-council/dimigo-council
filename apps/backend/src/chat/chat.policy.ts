/** Shown in place of a deleted message, in the message itself and in replies to it (CHT-D1). */
export const DELETED_TEXT = '삭제된 메시지입니다';

// The v flag needs an ES2024 target in a literal, and Node.js supports it at runtime.
const ONE_EMOJI = new RegExp('^\\p{RGI_Emoji}$', 'v');

export function isEmoji(value: string): boolean {
  return ONE_EMOJI.test(value);
}

/** Links written in a message, without the punctuation or the Korean particle that follows them. */
export function linksIn(text: string): string[] {
  const found = text.match(/https?:\/\/[!#-&(-;=?-~]+/gi) ?? [];
  return [...new Set(found.map((url) => url.replace(/[.,!?;:)\]}]+$/, '')))];
}

/** A room's title: its own name, or the other participants when it has none. */
export function roomTitle(
  name: string | null,
  others: (string | null)[],
): string {
  if (name) return name;
  const names = others.filter((item): item is string => !!item);
  return names.length > 0 ? names.join(', ') : '대화 상대 없음';
}
