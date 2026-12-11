/** Código da bandeira a partir do emoji guardado nos dados. */

/** "🇧🇷" → "BR"; "🏴󠁧󠁢󠁥󠁮󠁧󠁿" → "GB-ENG"; outro texto → null. */
export function flagCode(emoji: string): string | null {
  const cps = Array.from(emoji).map((c) => c.codePointAt(0) ?? 0);
  if (cps.length === 2 && cps.every((c) => c >= 0x1f1e6 && c <= 0x1f1ff)) {
    return String.fromCharCode(...cps.map((c) => c - 0x1f1e6 + 65));
  }
  if (cps[0] === 0x1f3f4 && cps.length > 2) {
    const tag = cps
      .slice(1)
      .filter((c) => c >= 0xe0061 && c <= 0xe007a)
      .map((c) => String.fromCharCode(c - 0xe0000))
      .join('');
    if (tag.length > 2) return `${tag.slice(0, 2)}-${tag.slice(2)}`.toUpperCase();
  }
  return null;
}
