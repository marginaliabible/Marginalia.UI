import {
  LICENSE_UNAVAILABLE_LABEL,
  formatTranslationLicenseLine,
  translationLicenseLabel,
} from './translationLicense';

describe('translationLicense', () => {
  it('formats a known license line', () => {
    expect(translationLicenseLabel({ license: 'Public Domain' })).toBe('Public Domain');
    expect(formatTranslationLicenseLine('KJV', { license: 'Public Domain' })).toBe('KJV · Public Domain');
  });

  it('falls back when license metadata is missing', () => {
    expect(translationLicenseLabel(undefined)).toBe(LICENSE_UNAVAILABLE_LABEL);
    expect(formatTranslationLicenseLine('Est', null)).toBe(`EST · ${LICENSE_UNAVAILABLE_LABEL}`);
  });

  it('uppercases short translation ids in the license line', () => {
    expect(formatTranslationLicenseLine('lit', { license: 'Public Domain' })).toBe('LIT · Public Domain');
  });
});
