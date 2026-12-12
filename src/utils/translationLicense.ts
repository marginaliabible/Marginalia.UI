import type { BibleTranslationMeta } from '../models/bible';
import {
  LEGAL_ARTICLE_NOTICES,
  openLegalArticle,
} from '../help/legalArticles';
import { formatTranslationId } from './formatTranslationId';

export const LICENSE_UNAVAILABLE_LABEL = 'License details unavailable';

export function translationLicenseLabel(
  meta: Pick<BibleTranslationMeta, 'license'> | null | undefined
): string {
  const license = meta?.license?.trim();
  return license || LICENSE_UNAVAILABLE_LABEL;
}

export function translationLicenseHref(
  meta: Pick<BibleTranslationMeta, 'licenseUrl'> | null | undefined
): string | null {
  const href = meta?.licenseUrl?.trim();
  return href || null;
}

/** Opens external license URL, or Copyright & Notices in Help. */
export function openTranslationLicense(
  meta: Pick<BibleTranslationMeta, 'licenseUrl'> | null | undefined
): void {
  const href = translationLicenseHref(meta);
  if (href && typeof window !== 'undefined') {
    window.open(href, '_blank', 'noopener,noreferrer');
    return;
  }
  openLegalArticle(LEGAL_ARTICLE_NOTICES);
}

export function formatTranslationLicenseLine(
  id: string,
  meta: Pick<BibleTranslationMeta, 'license'> | null | undefined
): string {
  return `${formatTranslationId(id)} · ${translationLicenseLabel(meta)}`;
}
