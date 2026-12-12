import { useCallback, useEffect, useState, type ReactNode } from 'react';
import type { ClipboardTranslationMode } from '../models/bible';
import { getAppGitSha, getAppVersion } from '../services/appBuildIdentity';
import { getReleaseTagUrl, isBetaAppVersion } from '../services/appBuildIdentityFormat';
import { openHelpAccountSync } from '../help/accountSyncOpener';
import { useHelpTour } from '../help/HelpTourContext';
import { registerHelpArticleDialogDismisser } from '../help/openHelpArticle';
import LanguageTagSelector from './LanguageTagSelector';
import LegalSettingsLinks from './LegalSettingsLinks';
import './SettingsModal.scss';

interface SettingsModalProps {
  theme: string;
  handleThemeToggle: (e: React.ChangeEvent<HTMLInputElement>) => void;
  translatorItalics: boolean;
  handleTranslatorItalicsToggle: (e: React.ChangeEvent<HTMLInputElement>) => void;
  translatorParagraphMarks: boolean;
  handleTranslatorParagraphMarksToggle: (e: React.ChangeEvent<HTMLInputElement>) => void;
  clipboardLinkReference: boolean;
  handleClipboardLinkReferenceToggle: (e: React.ChangeEvent<HTMLInputElement>) => void;
  clipboardTranslationInReference: ClipboardTranslationMode;
  handleClipboardTranslationInReferenceChange: (mode: ClipboardTranslationMode) => void;
  selectedLanguages: string[];
  handleLanguagesChange: (selected: string[]) => void;
  languageOptions: { code: string; count: number }[];
  getLanguageDisplayName: (code: string) => string;
  closeSettingsModal: () => void;
  settingsFooter?: ReactNode;
}

const CLIPBOARD_TRANSLATION_OPTIONS: ReadonlyArray<{
  mode: ClipboardTranslationMode;
  label: string;
  title: string;
}> = [
  {
    mode: 'none',
    label: 'None',
    title: 'Do not include the name of the translation',
  },
  {
    mode: 'non-primary',
    label: 'Non-Primary',
    title: "Don't include the translation label for the primary (leftmost) translation, but do for others",
  },
  {
    mode: 'all',
    label: 'All',
    title: 'Always include the translation label',
  },
];

const SettingsModal: React.FC<SettingsModalProps> = ({
  theme,
  handleThemeToggle,
  translatorItalics,
  handleTranslatorItalicsToggle,
  translatorParagraphMarks,
  handleTranslatorParagraphMarksToggle,
  clipboardLinkReference,
  handleClipboardLinkReferenceToggle,
  clipboardTranslationInReference,
  handleClipboardTranslationInReferenceChange,
  selectedLanguages,
  handleLanguagesChange,
  languageOptions,
  getLanguageDisplayName,
  closeSettingsModal,
  settingsFooter,
}) => {
  const { startTour } = useHelpTour();
  const appVersion = getAppVersion();
  const appGitSha = getAppGitSha();
  const releaseTagUrl = getReleaseTagUrl(appVersion);
  const showCopySha = isBetaAppVersion(appVersion);
  const [versionCopied, setVersionCopied] = useState(false);

  useEffect(
    () => registerHelpArticleDialogDismisser(closeSettingsModal),
    [closeSettingsModal]
  );

  const copyVersionIdentity = useCallback(async () => {
    const text = appGitSha || appVersion;
    try {
      if (typeof navigator.clipboard?.writeText === 'function') {
        await navigator.clipboard.writeText(text);
      } else {
        throw new Error('clipboard unavailable');
      }
      setVersionCopied(true);
      window.setTimeout(() => setVersionCopied(false), 1500);
    } catch {
      setVersionCopied(false);
    }
  }, [appGitSha, appVersion]);

  return (
    <div
      className="modal fade"
      id="settingsModal"
      tabIndex={-1}
      aria-labelledby="settingsModalLabel"
      aria-hidden="true"
    >
      <div className="modal-dialog modal-dialog-centered modal-lg settings-modal">
        <div className="modal-content shadow">
          <div className="modal-header">
            <h2
              className="modal-title h5 mb-0 d-flex align-items-center gap-2"
              id="settingsModalLabel"
            >
              <i className="bi bi-gear" aria-hidden="true"></i>
              Settings
            </h2>
            <div className="d-flex align-items-center gap-1 ms-auto">
              <button
                type="button"
                className="btn btn-link text-body-secondary p-1 lh-1"
                aria-label="Show me how: Settings"
                data-help="settings-help"
                title="Show me how"
                onClick={() => {
                  void startTour('open-settings');
                }}
              >
                <i className="bi bi-question-circle" aria-hidden="true"></i>
              </button>
              <button
                type="button"
                className="btn-close"
                data-bs-dismiss="modal"
                aria-label="Close"
                onClick={closeSettingsModal}
              ></button>
            </div>
          </div>
          <div className="modal-body d-flex flex-column">
            <section className="settings-modal-section">
              <h3 className="settings-modal-section-title">Appearance</h3>

              <div
                className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3"
                data-help="settings-theme"
              >
                <div className="d-flex flex-column">
                  <span className="fw-semibold">Theme</span>
                  <span className="text-body-secondary small">
                    Defaults to your browser preference.
                  </span>
                </div>
                <div className="form-check form-switch settings-theme-toggle mb-0 d-flex align-items-center gap-2">
                  <input
                    id="themeToggle"
                    className="form-check-input flex-shrink-0"
                    type="checkbox"
                    role="switch"
                    aria-checked={theme === 'dark'}
                    checked={theme === 'dark'}
                    onChange={handleThemeToggle}
                    aria-label="Toggle dark mode"
                  />
                  <label className="form-check-label fw-semibold small mb-0" htmlFor="themeToggle">
                    {theme === 'dark' ? 'Dark mode' : 'Light mode'}
                  </label>
                </div>
              </div>

              <div
                className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3"
                data-help="settings-translator-italics"
              >
                <div className="d-flex flex-column">
                  <span className="fw-semibold">Italicize words added by the translator</span>
                  <span className="text-body-secondary small">
                    Applies to translations that mark supplied words with brackets.
                  </span>
                </div>
                <div className="form-check form-switch settings-theme-toggle mb-0 d-flex align-items-center gap-2">
                  <input
                    id="translatorItalicsToggle"
                    className="form-check-input flex-shrink-0"
                    type="checkbox"
                    role="switch"
                    aria-checked={translatorItalics}
                    checked={translatorItalics}
                    onChange={handleTranslatorItalicsToggle}
                    aria-label="Italicize words added by the translator"
                  />
                  <label className="form-check-label fw-semibold small mb-0" htmlFor="translatorItalicsToggle">
                    {translatorItalics ? 'On' : 'Off'}
                  </label>
                </div>
              </div>

              <div
                className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3"
                data-help="settings-translator-paragraphs"
              >
                <div className="d-flex flex-column">
                  <span className="fw-semibold">Show paragraph marks added by the translator</span>
                  <span className="text-body-secondary small">
                    Applies to translations that mark paragraph starts with a hash.
                  </span>
                </div>
                <div className="form-check form-switch settings-theme-toggle mb-0 d-flex align-items-center gap-2">
                  <input
                    id="translatorParagraphMarksToggle"
                    className="form-check-input flex-shrink-0"
                    type="checkbox"
                    role="switch"
                    aria-checked={translatorParagraphMarks}
                    checked={translatorParagraphMarks}
                    onChange={handleTranslatorParagraphMarksToggle}
                    aria-label="Show paragraph marks added by the translator"
                  />
                  <label className="form-check-label fw-semibold small mb-0" htmlFor="translatorParagraphMarksToggle">
                    {translatorParagraphMarks ? 'On' : 'Off'}
                  </label>
                </div>
              </div>
            </section>
            <section className="settings-modal-section" data-help="settings-languages">
              <h3 className="settings-modal-section-title">Languages</h3>
              <div className="d-flex flex-column gap-1">
                <span className="fw-semibold">Available translations</span>
                <span className="text-body-secondary small">
                  Choose which languages to show.
                </span>
              </div>
              <LanguageTagSelector
                languageOptions={languageOptions}
                selectedLanguages={selectedLanguages}
                onChange={handleLanguagesChange}
                getLanguageDisplayName={getLanguageDisplayName}
              />
              <p id="languageSelectHelp" className="form-text small mb-0">
                Selected languages filter the translation dropdown. Defaults follow your browser
                language plus Biblical Hebrew and Ancient Greek.
              </p>
            </section>

            <section className="settings-modal-section" data-help="settings-clipboard">
              <h3 className="settings-modal-section-title">Clipboard</h3>

              <div
                className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3"
                data-help="settings-clipboard-link"
              >
                <div className="d-flex flex-column">
                  <span className="fw-semibold">Link to verse in reference</span>
                  <span className="text-body-secondary small">
                    Make the verse reference a hyperlink to that scripture in Marginalia when copying a verse to the clipboard.
                  </span>
                </div>
                <div className="form-check form-switch settings-theme-toggle mb-0 d-flex align-items-center gap-2">
                  <input
                    id="clipboardLinkReferenceToggle"
                    className="form-check-input flex-shrink-0"
                    type="checkbox"
                    role="switch"
                    aria-checked={clipboardLinkReference}
                    checked={clipboardLinkReference}
                    onChange={handleClipboardLinkReferenceToggle}
                    aria-label="Link to verse in reference"
                  />
                  <label className="form-check-label fw-semibold small mb-0" htmlFor="clipboardLinkReferenceToggle">
                    {clipboardLinkReference ? 'On' : 'Off'}
                  </label>
                </div>
              </div>

              <div
                className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3"
                data-help="settings-clipboard-translation"
              >
                <div className="d-flex flex-column">
                  <span className="fw-semibold">Translation in reference</span>
                  <span className="text-body-secondary small">
                    Include the abbreviated name of the translation when copying verses to the clipboard.
                  </span>
                </div>
                <div
                  className="btn-group btn-group-sm"
                  role="group"
                  aria-label="Translation in reference"
                >
                  {CLIPBOARD_TRANSLATION_OPTIONS.map((option) => (
                    <button
                      key={option.mode}
                      type="button"
                      className={`btn ${clipboardTranslationInReference === option.mode ? 'btn-primary' : 'btn-outline-primary'}`}
                      aria-pressed={clipboardTranslationInReference === option.mode}
                      title={option.title}
                      onClick={() => handleClipboardTranslationInReferenceChange(option.mode)}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            <section className="settings-modal-section" data-help="settings-sources">
              <h3 className="settings-modal-section-title">Sources</h3>
              <p className="text-body-secondary small mb-0">
                Libraries, translations, and resources are managed under 
                {' '}
                <button
                  type="button"
                  className="btn btn-link btn-sm p-0 align-baseline fw-semibold"
                  onClick={() => {
                    closeSettingsModal();
                    openHelpAccountSync();
                  }}
                >
                  File Sync
                </button>
              </p>
            </section>
          </div>
          <div className="modal-footer d-flex align-items-center gap-2">
            <div className="me-auto d-flex align-items-center gap-3 flex-wrap">
              {settingsFooter}
              <LegalSettingsLinks />
              <span
                className="text-body-secondary small font-monospace d-inline-flex align-items-center gap-1"
                data-help="settings-version"
              >
                {releaseTagUrl ? (
                  <a
                    href={releaseTagUrl}
                    className="text-body-secondary"
                    target="_blank"
                    rel="noopener noreferrer"
                    title={appGitSha || appVersion}
                  >
                    {appVersion}
                  </a>
                ) : (
                  <span title={appGitSha || appVersion}>{appVersion}</span>
                )}
                {showCopySha ? (
                  <button
                    type="button"
                    className="btn btn-link btn-sm p-0 text-body-secondary"
                    data-help="settings-version-copy"
                    onClick={() => {
                      void copyVersionIdentity();
                    }}
                    aria-label={versionCopied ? 'Copied commit SHA' : 'Copy commit SHA'}
                    title={versionCopied ? 'Copied' : 'Copy full commit SHA'}
                  >
                    <i className={`bi ${versionCopied ? 'bi-check2' : 'bi-clipboard'}`} aria-hidden="true"></i>
                  </button>
                ) : null}
              </span>
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              data-bs-dismiss="modal"
              data-help="settings-close"
              onClick={closeSettingsModal}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsModal;
