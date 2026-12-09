import { openHelpArticle } from './openHelpArticle';

export const LEGAL_ARTICLE_TERMS = 'terms-of-use';
export const LEGAL_ARTICLE_PRIVACY = 'privacy-policy';
export const LEGAL_ARTICLE_NOTICES = 'copyright-notices';

export const LEGAL_NOTICE_SEEN_KEY = 'marginalia:legal-notice-seen';

export function openLegalArticle(articleId: string): void {
  openHelpArticle(articleId);
}
