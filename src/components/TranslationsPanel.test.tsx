import { render, screen, waitFor } from '@testing-library/react';
import TranslationsPanel from './TranslationsPanel';
import { bibleService } from '../services/bibleService';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import type { PanelTab } from '../models/tab';
import type { TranslationRecord } from '../models/bible';
import { TRANSLATION_NOT_YET_LOADED, VERSE_NOT_AVAILABLE } from '../utils/translationAvailability';

jest.mock('../services/bibleService', () => ({
  bibleService: {
    loadVerseText: jest.fn(),
    loadTranslation: jest.fn(),
  },
}));

jest.mock('../store/hooks', () => ({
  useAppDispatch: jest.fn(),
  useAppSelector: jest.fn(),
}));

jest.mock('../hooks/useDocumentScriptureNavigation', () => ({
  useRevealVerseSelectionInBible: () => jest.fn(),
}));

const translationsTab: PanelTab = {
  id: 'tab-translations-1',
  type: 'translations',
  title: 'Translations',
  iconClass: 'fa-solid fa-language',
  verseContext: { book: 'Genesis', chapter: 1, verse: 1 },
  createdAt: 1,
  updatedAt: 1,
};

const translationRecords: TranslationRecord[] = [
  { id: 'KJV', starred: true },
];

const noop = () => {};

describe('TranslationsPanel visibility gating', () => {
  beforeEach(() => {
    (useAppDispatch as unknown as jest.Mock).mockReturnValue(jest.fn());
    (useAppSelector as unknown as jest.Mock).mockImplementation((selector: (state: unknown) => unknown) => (
      selector({
        ui: { translatorItalics: true, translatorParagraphMarks: true },
      })
    ));
    (bibleService.loadVerseText as jest.Mock).mockReset();
    (bibleService.loadVerseText as jest.Mock).mockResolvedValue('In the beginning');
    (bibleService.loadTranslation as jest.Mock).mockResolvedValue({
      translation: 'KJV',
      books: [],
    });
  });

  it('does not load verse texts while the tab is inactive', () => {
    render(
      <TranslationsPanel
        tab={translationsTab}
        isActive={false}
        translationRecords={translationRecords}
        translationMetadataById={new Map()}
        addableTranslations={[]}
        onAddTranslation={noop}
        onRemoveTranslation={noop}
        onToggleStar={noop}
        onReorder={noop}
      />
    );

    expect(bibleService.loadVerseText).not.toHaveBeenCalled();
  });

  it('does not reload while inactive when verseContext changes', async () => {
    const { rerender } = render(
      <TranslationsPanel
        tab={translationsTab}
        isActive={true}
        translationRecords={translationRecords}
        translationMetadataById={new Map()}
        addableTranslations={[]}
        onAddTranslation={noop}
        onRemoveTranslation={noop}
        onToggleStar={noop}
        onReorder={noop}
      />
    );

    await waitFor(() => {
      expect(bibleService.loadVerseText).toHaveBeenCalled();
    });

    rerender(
      <TranslationsPanel
        tab={{ ...translationsTab, verseContext: { book: 'Romans', chapter: 10, verse: 9 } }}
        isActive={false}
        translationRecords={translationRecords}
        translationMetadataById={new Map()}
        onAddTranslation={noop}
        onRemoveTranslation={noop}
        onToggleStar={noop}
        onReorder={noop}
        addableTranslations={[]}
      />
    );

    expect(bibleService.loadVerseText).not.toHaveBeenCalledWith('KJV', 'Romans', 10, 9);
  });

  it('loads the selected verse when the tab becomes active', async () => {
    const { rerender } = render(
      <TranslationsPanel
        tab={{ ...translationsTab, verseContext: { book: 'Romans', chapter: 10, verse: 9 } }}
        isActive={false}
        translationRecords={translationRecords}
        translationMetadataById={new Map()}
        addableTranslations={[]}
        onAddTranslation={noop}
        onRemoveTranslation={noop}
        onToggleStar={noop}
        onReorder={noop}
      />
    );

    expect(bibleService.loadVerseText).not.toHaveBeenCalled();

    rerender(
      <TranslationsPanel
        tab={{ ...translationsTab, verseContext: { book: 'Romans', chapter: 10, verse: 9 } }}
        isActive={true}
        translationRecords={translationRecords}
        translationMetadataById={new Map()}
        addableTranslations={[]}
        onAddTranslation={noop}
        onRemoveTranslation={noop}
        onToggleStar={noop}
        onReorder={noop}
      />
    );

    await waitFor(() => {
      expect(bibleService.loadVerseText).toHaveBeenCalledWith('KJV', 'Romans', 10, 9);
    });
  });

  it('loads every selected verse for each translation', async () => {
    (bibleService.loadVerseText as jest.Mock).mockImplementation(async (
      _id: string,
      _book: string,
      _chapter: number,
      verse: number
    ) => `text ${verse}`);

    const { findByText } = render(
      <TranslationsPanel
        tab={{
          ...translationsTab,
          verseContext: { book: 'Genesis', chapter: 1, verse: 1, verses: [1, 2] },
        }}
        isActive={true}
        translationRecords={translationRecords}
        translationMetadataById={new Map()}
        addableTranslations={[]}
        onAddTranslation={noop}
        onRemoveTranslation={noop}
        onToggleStar={noop}
        onReorder={noop}
      />
    );

    await waitFor(() => {
      expect(bibleService.loadVerseText).toHaveBeenCalledWith('KJV', 'Genesis', 1, 1);
      expect(bibleService.loadVerseText).toHaveBeenCalledWith('KJV', 'Genesis', 1, 2);
    });

    expect(await findByText('Genesis 1:1-2')).toBeTruthy();
    expect(await findByText('text 1')).toBeTruthy();
    expect(await findByText('text 2')).toBeTruthy();
  });

  it('loads at most five verse texts when more are selected', async () => {
    (bibleService.loadVerseText as jest.Mock).mockImplementation(async (
      _id: string,
      _book: string,
      _chapter: number,
      verse: number
    ) => `text ${verse}`);

    const verses = [1, 2, 3, 4, 5, 6, 7];
    const { findByText, queryByText } = render(
      <TranslationsPanel
        tab={{
          ...translationsTab,
          verseContext: { book: 'Genesis', chapter: 1, verse: 1, verses },
        }}
        isActive={true}
        translationRecords={translationRecords}
        translationMetadataById={new Map()}
        addableTranslations={[]}
        onAddTranslation={noop}
        onRemoveTranslation={noop}
        onToggleStar={noop}
        onReorder={noop}
      />
    );

    await waitFor(() => {
      expect(bibleService.loadVerseText).toHaveBeenCalledWith('KJV', 'Genesis', 1, 5);
    });
    expect(bibleService.loadVerseText).not.toHaveBeenCalledWith('KJV', 'Genesis', 1, 6);

    expect(await findByText('Genesis 1:1-7')).toBeTruthy();
    expect(await findByText('text 5')).toBeTruthy();
    expect(queryByText('text 6')).toBeNull();
    expect(await findByText('...')).toBeTruthy();
  });

  it('shows a loading message until the newly selected translation arrives', async () => {
    let resolveVerseText: ((value: string) => void) | undefined;
    (bibleService.loadVerseText as jest.Mock).mockReturnValue(
      new Promise<string>((resolve) => {
        resolveVerseText = resolve;
      })
    );

    render(
      <TranslationsPanel
        tab={translationsTab}
        isActive={true}
        translationRecords={translationRecords}
        translationMetadataById={new Map()}
        addableTranslations={[]}
        onAddTranslation={noop}
        onRemoveTranslation={noop}
        onToggleStar={noop}
        onReorder={noop}
      />
    );

    expect(await screen.findByText(TRANSLATION_NOT_YET_LOADED)).toBeTruthy();
    expect(screen.queryByText('Not available in this translation')).toBeNull();

    resolveVerseText?.('In the beginning');
    expect(await screen.findByText('In the beginning')).toBeTruthy();
    expect(screen.queryByText(TRANSLATION_NOT_YET_LOADED)).toBeNull();
  });

  it('shows that the verse is unavailable after the translation has loaded', async () => {
    (bibleService.loadVerseText as jest.Mock).mockResolvedValue('');

    render(
      <TranslationsPanel
        tab={translationsTab}
        isActive={true}
        translationRecords={translationRecords}
        translationMetadataById={new Map()}
        addableTranslations={[]}
        onAddTranslation={noop}
        onRemoveTranslation={noop}
        onToggleStar={noop}
        onReorder={noop}
      />
    );

    expect(await screen.findByText('Not available in this translation')).toBeTruthy();
    expect(screen.getByTitle(VERSE_NOT_AVAILABLE)).toBeTruthy();
    expect(screen.queryByText(TRANSLATION_NOT_YET_LOADED)).toBeNull();
  });

  it('lists licenses for unstarred translations at the panel bottom', async () => {
    (bibleService.loadVerseText as jest.Mock).mockResolvedValue('In the beginning');

    render(
      <TranslationsPanel
        tab={translationsTab}
        isActive={true}
        translationRecords={[
          { id: 'KJV', starred: true },
          { id: 'ASV', starred: false },
        ]}
        translationMetadataById={new Map([
          ['KJV', {
            id: 'KJV',
            label: 'King James',
            source: 'local',
            isLocal: true,
            license: 'Public Domain',
          }],
          ['ASV', {
            id: 'ASV',
            label: 'American Standard',
            source: 'remote',
            isLocal: false,
            license: 'Public Domain',
          }],
        ])}
        addableTranslations={[]}
        onAddTranslation={noop}
        onRemoveTranslation={noop}
        onToggleStar={noop}
        onReorder={noop}
      />
    );

    expect(await screen.findByRole('button', { name: 'ASV · Public Domain' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'KJV · Public Domain' })).toBeNull();
  });
});
