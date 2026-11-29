import { coerceVerseSpec, expandVerseSpec } from './verseSpec';

describe('expandVerseSpec', () => {
  it('expands inclusive ranges', () => {
    expect(expandVerseSpec('1-3')).toEqual([1, 2, 3]);
  });

  it('expands comma-separated verses', () => {
    expect(expandVerseSpec('9, 10')).toEqual([9, 10]);
  });

  it('expands mixed ranges and lists', () => {
    expect(expandVerseSpec('1-2, 5, 8-9')).toEqual([1, 2, 5, 8, 9]);
  });

  it('expands en-dash and em-dash ranges', () => {
    expect(expandVerseSpec('37–39')).toEqual([37, 38, 39]);
    expect(expandVerseSpec('37—39')).toEqual([37, 38, 39]);
  });

  it('expands a lost-dash space pair', () => {
    expect(expandVerseSpec('37 39')).toEqual([37, 38, 39]);
  });

  it('drops a trailing equal space pair as prose noise', () => {
    expect(coerceVerseSpec('1 1')).toEqual({ verseSpec: '1', dropTrailingSpaceVerse: true });
    expect(expandVerseSpec('1 1')).toEqual([1]);
  });
});
