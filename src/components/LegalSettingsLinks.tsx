import type { FC } from 'react';
import {
  LEGAL_ARTICLE_NOTICES,
  LEGAL_ARTICLE_PRIVACY,
  LEGAL_ARTICLE_TERMS,
  openLegalArticle,
} from '../help/legalArticles';

const LegalSettingsLinks: FC = () => (
  <nav
    className="text-body-secondary small d-inline-flex align-items-center gap-2 flex-wrap"
    aria-label="Legal"
    data-help="settings-legal"
  >
    <button
      type="button"
      className="btn btn-link btn-sm p-0 text-body-secondary"
      onClick={() => openLegalArticle(LEGAL_ARTICLE_TERMS)}
    >
      Terms
    </button>
    <span aria-hidden="true">·</span>
    <button
      type="button"
      className="btn btn-link btn-sm p-0 text-body-secondary"
      onClick={() => openLegalArticle(LEGAL_ARTICLE_PRIVACY)}
    >
      Privacy
    </button>
    <span aria-hidden="true">·</span>
    <button
      type="button"
      className="btn btn-link btn-sm p-0 text-body-secondary"
      onClick={() => openLegalArticle(LEGAL_ARTICLE_NOTICES)}
    >
      Notices
    </button>
  </nav>
);

export default LegalSettingsLinks;
