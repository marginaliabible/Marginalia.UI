import type { FC } from 'react';
import {
  LEGAL_ARTICLE_NOTICES,
  LEGAL_ARTICLE_PRIVACY,
  LEGAL_ARTICLE_TERMS,
  openLegalArticle,
} from '../help/legalArticles';
import './AppFooter.scss';

const AppFooter: FC = () => (
  <footer className="app-footer text-body-secondary" data-help="app-footer">
    <div className="app-footer-inner d-flex flex-wrap align-items-center justify-content-center gap-2">
      <span>© 2026 Denny Caldwell</span>
      <span aria-hidden="true">·</span>
      <nav className="d-inline-flex align-items-center gap-2 flex-wrap" aria-label="Legal">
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
        <span aria-hidden="true">·</span>
        <a href="https://github.com/marginaliabible" className="btn btn-link btn-sm p-0 text-body-secondary" target="_blank">GitHub</a>

      </nav>
    </div>
  </footer>
);

export default AppFooter;
