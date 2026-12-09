import {
  LEGAL_ARTICLE_PRIVACY,
  LEGAL_ARTICLE_TERMS,
  LEGAL_NOTICE_SEEN_KEY,
  openLegalArticle,
} from '../help/legalArticles';
import { showToast } from './toastService';

function hasSeenLegalNotice(): boolean {
  try {
    return window.localStorage.getItem(LEGAL_NOTICE_SEEN_KEY) === '1';
  } catch {
    return true;
  }
}

function markLegalNoticeSeen(): void {
  try {
    window.localStorage.setItem(LEGAL_NOTICE_SEEN_KEY, '1');
  } catch {
    // Ignore quota / private-mode failures; toast may reappear next visit.
  }
}

/** First-visit browsewrap toast with links into Help Legal articles. */
export function maybeShowLegalNoticeToast(): void {
  if (typeof window === 'undefined' || hasSeenLegalNotice()) {
    return;
  }

  markLegalNoticeSeen();
  showToast({
    key: 'legal-notice',
    tone: 'info',
    message: 'By using Marginalia, you agree to the Terms of Use and Privacy Policy.',
    segments: [
      'By using Marginalia, you agree to the ',
      {
        text: 'Terms of Use',
        onClick: () => openLegalArticle(LEGAL_ARTICLE_TERMS),
      },
      ' and ',
      {
        text: 'Privacy Policy',
        onClick: () => openLegalArticle(LEGAL_ARTICLE_PRIVACY),
      },
      '.',
    ],
  });
}
