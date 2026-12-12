import type { ClipboardTranslationMode } from '../models/bible';
import { formatTranslationId } from './formatTranslationId';
import { formatVerseReference } from './scriptureReference';

export type { ClipboardTranslationMode };

export const shouldIncludeTranslationInClipboardReference = (
  mode: ClipboardTranslationMode,
  translationId: string,
  primaryTranslationId: string | null | undefined
): boolean => {
  if (mode === 'none' || !translationId) {
    return false;
  }
  if (mode === 'all') {
    return true;
  }
  return translationId !== primaryTranslationId;
};

/** Plain-text verse header for the clipboard, optionally with a trailing translation id. */
export const formatClipboardVerseReference = (options: {
  book: string;
  chapter: number;
  verses: readonly number[];
  translationId?: string | null;
  includeTranslation: boolean;
}): string => {
  const base = formatVerseReference(options.book, options.chapter, options.verses);
  if (!options.includeTranslation || !options.translationId) {
    return base;
  }
  return `${base} ${formatTranslationId(options.translationId)}`;
};
