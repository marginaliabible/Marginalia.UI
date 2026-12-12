import { formatTranslationId } from './formatTranslationId';

describe('formatTranslationId', () => {
  it('uppercases ids of 4 characters or fewer', () => {
    expect(formatTranslationId('lit')).toBe('LIT');
    expect(formatTranslationId('Lit')).toBe('LIT');
    expect(formatTranslationId('kjv')).toBe('KJV');
    expect(formatTranslationId('BSB')).toBe('BSB');
    expect(formatTranslationId('asv')).toBe('ASV');
  });

  it('preserves casing for longer ids', () => {
    expect(formatTranslationId('lithuanian')).toBe('lithuanian');
    expect(formatTranslationId('koreankjv')).toBe('koreankjv');
    expect(formatTranslationId('pyharaamattu1992')).toBe('pyharaamattu1992');
  });
});
