import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import SettingsModal from './SettingsModal';
import { HelpTourProvider } from '../help/HelpTourContext';

jest.mock('./LanguageTagSelector', () => () => null);

const mockGetAppVersion = jest.fn(() => 'v2026.11.00-a1b2c3d');
const mockGetAppGitSha = jest.fn(() => 'a1b2c3d4e5f67890');
const mockOpenHelpAccountSync = jest.fn(() => true);

jest.mock('../services/appBuildIdentity', () => ({
  getAppVersion: () => mockGetAppVersion(),
  getAppGitSha: () => mockGetAppGitSha(),
}));

jest.mock('../help/accountSyncOpener', () => ({
  openHelpAccountSync: (...args: unknown[]) => mockOpenHelpAccountSync(...args),
}));

const defaultProps = {
  theme: 'light',
  handleThemeToggle: jest.fn(),
  translatorItalics: true,
  handleTranslatorItalicsToggle: jest.fn(),
  translatorParagraphMarks: true,
  handleTranslatorParagraphMarksToggle: jest.fn(),
  clipboardLinkReference: true,
  handleClipboardLinkReferenceToggle: jest.fn(),
  clipboardTranslationInReference: 'non-primary' as const,
  handleClipboardTranslationInReferenceChange: jest.fn(),
  selectedLanguages: [] as string[],
  handleLanguagesChange: jest.fn(),
  languageOptions: [] as { code: string; count: number }[],
  getLanguageDisplayName: (code: string) => code,
  closeSettingsModal: jest.fn(),
};

describe('SettingsModal', () => {
  const startTour = jest.fn();

  const renderModal = (props: Partial<typeof defaultProps> = {}) => render(
    <HelpTourProvider startTour={startTour} startTourAtTarget={jest.fn()}>
      <SettingsModal {...defaultProps} {...props} />
    </HelpTourProvider>
  );

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetAppVersion.mockReturnValue('v2026.11.00-a1b2c3d');
    mockGetAppGitSha.mockReturnValue('a1b2c3d4e5f67890');
  });

  it('points sources management to File Sync and opens Account Sync from that link', () => {
    renderModal();

    expect(screen.getByRole('button', { name: 'File Sync', hidden: true })).toBeTruthy();
    expect(screen.queryByLabelText('Source URL')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'File Sync', hidden: true }));
    expect(defaultProps.closeSettingsModal).toHaveBeenCalled();
    expect(mockOpenHelpAccountSync).toHaveBeenCalled();
  });

  it('renders Clipboard options and wires their handlers', () => {
    const handleClipboardLinkReferenceToggle = jest.fn();
    const handleClipboardTranslationInReferenceChange = jest.fn();
    renderModal({
      handleClipboardLinkReferenceToggle,
      handleClipboardTranslationInReferenceChange,
    });

    expect(screen.getByText('Clipboard')).toBeTruthy();
    fireEvent.click(screen.getByRole('switch', { name: 'Link to verse in reference', hidden: true }));
    expect(handleClipboardLinkReferenceToggle).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'All', hidden: true }));
    expect(handleClipboardTranslationInReferenceChange).toHaveBeenCalledWith('all');
  });

  it('links beta versions to the release tag and copies the full git sha', async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    renderModal();

    const versionLink = screen.getByRole('link', { name: 'v2026.11.00-a1b2c3d', hidden: true });
    expect(versionLink.getAttribute('href')).toBe(
      'https://github.com/marginaliabible/Marginalia.UI/releases/tag/v2026.11.00'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Copy commit SHA', hidden: true }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('a1b2c3d4e5f67890'));
  });

  it('links prod versions without a copy button', () => {
    mockGetAppVersion.mockReturnValue('v2026.11.00');
    mockGetAppGitSha.mockReturnValue('a1b2c3d4e5f67890');

    renderModal();

    const versionLink = screen.getByRole('link', { name: 'v2026.11.00', hidden: true });
    expect(versionLink.getAttribute('href')).toBe(
      'https://github.com/marginaliabible/Marginalia.UI/releases/tag/v2026.11.00'
    );
    expect(screen.queryByRole('button', { name: 'Copy commit SHA', hidden: true })).toBeNull();
  });

  it('starts the settings tour from the header help button', () => {
    renderModal();

    fireEvent.click(screen.getByRole('button', { name: 'Show me how: Settings', hidden: true }));
    expect(startTour).toHaveBeenCalledWith('open-settings');
  });

  it('does not show Terms, Privacy, or Notices links in the footer', () => {
    renderModal();

    expect(screen.queryByRole('button', { name: 'Terms', hidden: true })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Privacy', hidden: true })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Notices', hidden: true })).toBeNull();
  });
});

