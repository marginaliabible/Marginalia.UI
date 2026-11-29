const SPACE_PAIR = /^(\d{1,3})\s+(\d{1,3})$/;

/**
 * Lost-dash pairs are only ranges when the second number is greater (`37 39`).
 * Otherwise the trailing number is page/prose noise (`John 13:1 1`).
 */
export function coerceVerseSpec(verseSpec: string): { verseSpec: string; dropTrailingSpaceVerse: boolean } {
  const trimmed = verseSpec.trim();
  const pair = SPACE_PAIR.exec(trimmed.replace(/[–—]/g, '-'));
  if (!pair) {
    return { verseSpec: trimmed, dropTrailingSpaceVerse: false };
  }
  const start = Number.parseInt(pair[1] ?? '', 10);
  const end = Number.parseInt(pair[2] ?? '', 10);
  if (!Number.isInteger(start) || !Number.isInteger(end) || start <= 0 || end <= 0) {
    return { verseSpec: trimmed, dropTrailingSpaceVerse: false };
  }
  if (end > start) {
    return { verseSpec: trimmed, dropTrailingSpaceVerse: false };
  }
  return { verseSpec: String(start), dropTrailingSpaceVerse: true };
}

/** Expand a verse spec like `1-3`, `9, 10`, en/em dashes, or lost-dash `37 39`. */
export function expandVerseSpec(verseSpec: string): number[] {
  const output: number[] = [];
  const coerced = coerceVerseSpec(verseSpec).verseSpec.replace(/[–—]/g, '-');
  const segments = coerced.split(',').map((part) => part.trim()).filter(Boolean);

  for (const segment of segments) {
    const spacePair = SPACE_PAIR.exec(segment);
    if (spacePair) {
      const start = Number.parseInt(spacePair[1] ?? '', 10);
      const end = Number.parseInt(spacePair[2] ?? '', 10);
      if (!Number.isInteger(start) || !Number.isInteger(end) || start <= 0 || end <= start) {
        continue;
      }
      for (let verse = start; verse <= end; verse += 1) {
        output.push(verse);
      }
      continue;
    }

    if (segment.includes('-')) {
      const [startRaw, endRaw] = segment.split('-').map((part) => part.trim());
      const start = Number.parseInt(startRaw ?? '', 10);
      const end = Number.parseInt(endRaw ?? '', 10);
      if (!Number.isInteger(start) || !Number.isInteger(end) || start <= 0 || end < start) {
        continue;
      }
      for (let verse = start; verse <= end; verse += 1) {
        output.push(verse);
      }
      continue;
    }

    const verse = Number.parseInt(segment, 10);
    if (!Number.isInteger(verse) || verse <= 0) {
      continue;
    }
    output.push(verse);
  }

  return Array.from(new Set(output)).sort((left, right) => left - right);
}
