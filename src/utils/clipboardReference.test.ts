import {
  formatClipboardVerseReference,
  shouldIncludeTranslationInClipboardReference,
} from './clipboardReference';

describe('shouldIncludeTranslationInClipboardReference', () => {
  it('never includes for none', () => {
    expect(shouldIncludeTranslationInClipboardReference('none', 'ESV', 'KJV')).toBe(false);
    expect(shouldIncludeTranslationInClipboardReference('none', 'KJV', 'KJV')).toBe(false);
  });

  it('always includes for all when a translation id is present', () => {
    expect(shouldIncludeTranslationInClipboardReference('all', 'KJV', 'KJV')).toBe(true);
    expect(shouldIncludeTranslationInClipboardReference('all', 'ESV', 'KJV')).toBe(true);
    expect(shouldIncludeTranslationInClipboardReference('all', '', 'KJV')).toBe(false);
  });

  it('includes only non-primary translations for non-primary', () => {
    expect(shouldIncludeTranslationInClipboardReference('non-primary', 'KJV', 'KJV')).toBe(false);
    expect(shouldIncludeTranslationInClipboardReference('non-primary', 'ESV', 'KJV')).toBe(true);
    expect(shouldIncludeTranslationInClipboardReference('non-primary', 'ESV', null)).toBe(true);
  });
});

describe('formatClipboardVerseReference', () => {
  it('formats without a translation label by default', () => {
    expect(formatClipboardVerseReference({
      book: 'John',
      chapter: 3,
      verses: [16],
      translationId: 'ESV',
      includeTranslation: false,
    })).toBe('John 3:16');
  });

  it('appends the translation abbreviation when requested', () => {
    expect(formatClipboardVerseReference({
      book: 'John',
      chapter: 3,
      verses: [16, 17],
      translationId: 'ESV',
      includeTranslation: true,
    })).toBe('John 3:16, 17 ESV');
  });

  it('uppercases short translation ids in clipboard references', () => {
    expect(formatClipboardVerseReference({
      book: 'John',
      chapter: 3,
      verses: [16],
      translationId: 'lit',
      includeTranslation: true,
    })).toBe('John 3:16 LIT');
  });
});
