import { LEGAL_NOTICE_SEEN_KEY } from '../help/legalArticles';
import { maybeShowLegalNoticeToast } from './legalNoticeService';
import { __resetToastsForTests, getToasts } from './toastService';

describe('legalNoticeService', () => {
  beforeEach(() => {
    __resetToastsForTests();
    window.localStorage.clear();
  });

  it('shows a first-visit toast with Terms and Privacy segments', () => {
    maybeShowLegalNoticeToast();

    const toasts = getToasts();
    expect(toasts).toHaveLength(1);
    expect(toasts[0]?.message).toContain('Terms of Use');
    expect(toasts[0]?.segments?.some((segment) => typeof segment === 'object' && segment.text === 'Terms of Use')).toBe(true);
    expect(toasts[0]?.segments?.some((segment) => typeof segment === 'object' && segment.text === 'Privacy Policy')).toBe(true);
    expect(window.localStorage.getItem(LEGAL_NOTICE_SEEN_KEY)).toBe('1');
  });

  it('does not show the toast again after it has been seen', () => {
    window.localStorage.setItem(LEGAL_NOTICE_SEEN_KEY, '1');
    maybeShowLegalNoticeToast();
    expect(getToasts()).toHaveLength(0);
  });
});
