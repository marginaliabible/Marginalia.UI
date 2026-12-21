import { fireEvent, render, waitFor } from '@testing-library/react';
import ResourcesPanel from './ResourcesPanel';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { bibleService } from '../services/bibleService';
import type { PanelTab } from '../models/tab';
import type { VerseResourcesPayload } from '../services/bibleService';
import { EMPTY_SOURCE_PREFERENCES } from '../utils/sourceSubscriptions';
import { REOPEN_DOCUMENT_LINK_EVENT } from '../App';
import { useChannelWindows } from '../services/windowChannel';

jest.mock('../hooks/useDocumentScriptureNavigation', () => ({
  useRevealVerseSelectionInBible: () => jest.fn(),
}));

jest.mock('../store/hooks', () => ({
  useAppDispatch: jest.fn(),
  useAppSelector: jest.fn(),
}));

jest.mock('../services/bibleService', () => ({
  bibleService: {
    getResourcesForVerse: jest.fn(),
  },
}));

jest.mock('../hooks/useResourceTagColors', () => ({
  useResourceTagColors: jest.fn(() => new Map()),
}));

jest.mock('../services/windowChannel', () => ({
  useChannelWindows: jest.fn(() => []),
}));

const resourcesTab: PanelTab = {
  id: 'tab-resources-1',
  type: 'resources',
  title: 'Resources',
  iconClass: 'fa-solid fa-book-open-reader',
  verseContext: { book: 'Genesis', chapter: 1, verse: 1 },
  createdAt: 1,
  updatedAt: 1,
};

describe('ResourcesPanel visibility gating', () => {
  beforeEach(() => {
    (useAppDispatch as unknown as jest.Mock).mockReturnValue(jest.fn());
    (useChannelWindows as jest.Mock).mockReturnValue([]);
    (useAppSelector as unknown as jest.Mock).mockImplementation((selector: (state: unknown) => unknown) => (
      selector({
        ui: {
          sourceUrls: [],
          resourceHiddenTags: [],
          resourceVerseMatchMode: 'all',
          translatorItalics: true,
          translatorParagraphMarks: true,
          pdfViewer: { isOpen: false, kind: 'pdf', sourceUrl: null, title: null, page: 1, matchRaws: [], focusNonce: 0 },
        },
        bible: { currentBible: null, isPanelDetached: false },
      })
    ));
    (bibleService.getResourcesForVerse as jest.Mock).mockReset();
    (bibleService.getResourcesForVerse as jest.Mock).mockResolvedValue({
      tags: [],
      documents: [],
    });
  });

  it('does not fetch resources while the tab is inactive', () => {
    render(<ResourcesPanel tab={resourcesTab} isActive={false} />);
    expect(bibleService.getResourcesForVerse).not.toHaveBeenCalled();
  });

  it('does not refetch while inactive when verseContext changes', async () => {
    const { rerender } = render(<ResourcesPanel tab={resourcesTab} isActive={true} />);

    await waitFor(() => {
      expect(bibleService.getResourcesForVerse).toHaveBeenCalled();
    });

    rerender(<ResourcesPanel
      tab={{ ...resourcesTab, verseContext: { book: 'Romans', chapter: 10, verse: 9 } }}
      isActive={false}
    />);

    expect(bibleService.getResourcesForVerse).not.toHaveBeenCalledWith('Romans', 10, 9, [], EMPTY_SOURCE_PREFERENCES);
  });

  it('fetches the selected verse when the tab becomes active', async () => {
    const { rerender } = render(<ResourcesPanel
      tab={{ ...resourcesTab, verseContext: { book: 'Romans', chapter: 10, verse: 9 } }}
      isActive={false}
    />);

    expect(bibleService.getResourcesForVerse).not.toHaveBeenCalled();

    rerender(<ResourcesPanel
      tab={{ ...resourcesTab, verseContext: { book: 'Romans', chapter: 10, verse: 9 } }}
      isActive={true}
    />);

    await waitFor(() => {
      expect(bibleService.getResourcesForVerse).toHaveBeenCalledWith('Romans', 10, 9, [], EMPTY_SOURCE_PREFERENCES);
    });
  });
});

const documentPayload = (
  verse: number,
  documents: VerseResourcesPayload['documents']
): VerseResourcesPayload => ({
  reference: { book: 'Genesis', chapter: 1, verse },
  tags: Array.from(new Set(documents.flatMap((document) => document.tags))),
  documents,
});

describe('ResourcesPanel page links', () => {
  const dispatch = jest.fn();

  beforeEach(() => {
    dispatch.mockReset();
    (useAppDispatch as unknown as jest.Mock).mockReturnValue(dispatch);
    (useChannelWindows as jest.Mock).mockReturnValue([]);
    (useAppSelector as unknown as jest.Mock).mockImplementation((selector: (state: unknown) => unknown) => (
      selector({
        ui: {
          sourceUrls: [],
          resourceHiddenTags: [],
          resourceVerseMatchMode: 'all',
          translatorItalics: true,
          translatorParagraphMarks: true,
          pdfViewer: { isOpen: false, kind: 'pdf', sourceUrl: null, title: null, page: 1, matchRaws: [], focusNonce: 0 },
        },
        bible: { currentBible: null, isPanelDetached: false },
      })
    ));
    (bibleService.getResourcesForVerse as jest.Mock).mockReset();
    (bibleService.getResourcesForVerse as jest.Mock).mockResolvedValue(documentPayload(1, [{
      libraryId: 'lib-a',
      libraryLabel: 'Library A',
      documentId: 'doc',
      title: 'Commentary',
      tags: [],
      pages: [2, 5],
      pageLinks: [
        { page: 2, url: 'https://example.com/doc.pdf', raws: ['1 Pet. 2:24', '1Pe 2:24'] },
        { page: 5, url: 'https://example.com/doc.pdf', raws: ['1 Peter 2:24'] },
      ],
      link: { doc: 'doc', lib: '0a1b2c3d' },
    }, {
      libraryId: 'lib-b',
      libraryLabel: 'Library B',
      documentId: 'doc',
      title: 'Commentary',
      tags: [],
      pages: [2],
      pageLinks: [{ page: 2, url: 'https://example.com/doc.pdf', raws: ['1 Pt 2:24', '1Pe 2:24'] }],
      link: { doc: 'doc', lib: '0a1b2c3d' },
    }]));
    window.history.replaceState(null, '', '/');
  });

  it('renders each page once as a shareable link keyed by library and documentId', async () => {
    const { findAllByRole } = render(<ResourcesPanel tab={resourcesTab} isActive={true} />);

    const pageLinks = await findAllByRole('link', { name: /^\d+$/ });
    expect(pageLinks.map((link) => link.textContent)).toEqual(['2', '5']);
    expect(pageLinks.map((link) => link.getAttribute('href'))).toEqual([
      '#/Genesis/1/1?lib=0a1b2c3d&doc=doc&page=2',
      '#/Genesis/1/1?lib=0a1b2c3d&doc=doc&page=5',
    ]);
  });

  it('links by content hash when the document has one', async () => {
    (bibleService.getResourcesForVerse as jest.Mock).mockResolvedValue(documentPayload(1, [{
      libraryId: 'cloud',
      libraryLabel: 'Google Drive',
      documentId: 'drive-file-id',
      title: 'Synced Notes',
      tags: [],
      pages: [7],
      pageLinks: [{ page: 7, url: 'https://storage.example.com/documents/ab/cd/abcd/pages/' }],
      hash: 'abcd',
      link: { doc: 'abcd' },
    }]));

    const { findByRole } = render(<ResourcesPanel tab={resourcesTab} isActive={true} />);

    const pageLink = await findByRole('link', { name: '7' });
    expect(pageLink.getAttribute('href')).toBe('#/Genesis/1/1?doc=abcd&page=7');
  });

  it('groups multiple chapter pages under a plain chapter label', async () => {
    (bibleService.getResourcesForVerse as jest.Mock).mockResolvedValue(documentPayload(1, [{
      libraryId: 'lib-a',
      libraryLabel: 'Library A',
      documentId: 'spirit',
      title: 'Receiving The Holy Spirit Today',
      tags: [],
      pages: [145, 147],
      pageLinks: [
        { page: 145, url: 'https://example.com/spirit#145' },
        { page: 147, url: 'https://example.com/spirit#147' },
      ],
      chapters: [{ title: 'The Word Receive', page: 140 }],
      link: { doc: 'spirit', lib: '0a1b2c3d' },
    }]));

    const { findByText, findAllByRole } = render(<ResourcesPanel tab={resourcesTab} isActive={true} />);

    expect(await findByText('Receiving The Holy Spirit Today')).toHaveClass('fw-semibold');
    expect(await findByText(/The Word Receive:/)).not.toHaveClass('fw-semibold');
    const pageLinks = await findAllByRole('link', { name: /^\d+$/ });
    expect(pageLinks.map((link) => link.textContent)).toEqual(['145', '147']);
  });

  it('links the whole chapter label when only one page hits that chapter', async () => {
    (bibleService.getResourcesForVerse as jest.Mock).mockResolvedValue(documentPayload(1, [{
      libraryId: 'lib-a',
      libraryLabel: 'Library A',
      documentId: 'spirit',
      title: 'Receiving The Holy Spirit Today',
      tags: [],
      pages: [145],
      pageLinks: [{ page: 145, url: 'https://example.com/spirit#145' }],
      chapters: [{ title: 'The Word Receive', page: 140 }],
      link: { doc: 'spirit', lib: '0a1b2c3d' },
    }]));

    const { findByRole } = render(<ResourcesPanel tab={resourcesTab} isActive={true} />);

    const pageLink = await findByRole('link', { name: 'The Word Receive: 145' });
    expect(pageLink.getAttribute('href')).toBe('#/Genesis/1/1?lib=0a1b2c3d&doc=spirit&page=145');
  });

  it('keeps pages before the first chapter as bare page links', async () => {
    (bibleService.getResourcesForVerse as jest.Mock).mockResolvedValue(documentPayload(1, [{
      libraryId: 'lib-a',
      libraryLabel: 'Library A',
      documentId: 'spirit',
      title: 'Receiving The Holy Spirit Today',
      tags: [],
      pages: [3, 145],
      pageLinks: [
        { page: 3, url: 'https://example.com/spirit#3' },
        { page: 145, url: 'https://example.com/spirit#145' },
      ],
      chapters: [{ title: 'The Word Receive', page: 140 }],
      link: { doc: 'spirit', lib: '0a1b2c3d' },
    }]));

    const { findByRole } = render(<ResourcesPanel tab={resourcesTab} isActive={true} />);

    expect(await findByRole('link', { name: '3' })).toBeInTheDocument();
    expect(await findByRole('link', { name: 'The Word Receive: 145' })).toBeInTheDocument();
  });

  it('opens a page link by assigning the hash without native hash scrolling', async () => {
    const { findAllByRole } = render(<ResourcesPanel tab={resourcesTab} isActive={true} />);
    const pageLinks = await findAllByRole('link', { name: /^\d+$/ });
    const href = pageLinks[0]!.getAttribute('href');

    const notPrevented = fireEvent.click(pageLinks[0]!);

    expect(notPrevented).toBe(false);
    expect(window.location.hash).toBe(href);
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('runs onBeforeNavigate for a plain click but not when opening in a new tab', async () => {
    const onBeforeNavigate = jest.fn();
    const { findAllByRole } = render(
      <ResourcesPanel tab={resourcesTab} isActive={true} onBeforeNavigate={onBeforeNavigate} />
    );
    const pageLinks = await findAllByRole('link', { name: /^\d+$/ });

    fireEvent.click(pageLinks[0]!, { ctrlKey: true });
    expect(onBeforeNavigate).not.toHaveBeenCalled();

    fireEvent.click(pageLinks[0]!);
    expect(onBeforeNavigate).toHaveBeenCalledTimes(1);
  });

  it('re-opens the document when its link is already the current hash', async () => {
    const reopen = jest.fn();
    window.addEventListener(REOPEN_DOCUMENT_LINK_EVENT, reopen);
    try {
      const { findAllByRole } = render(<ResourcesPanel tab={resourcesTab} isActive={true} />);
      const pageLinks = await findAllByRole('link', { name: /^\d+$/ });
      window.history.replaceState(null, '', `/${pageLinks[0]!.getAttribute('href')}`);

      const notPrevented = fireEvent.click(pageLinks[0]!);

      expect(notPrevented).toBe(false);
      expect(reopen).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener(REOPEN_DOCUMENT_LINK_EVENT, reopen);
    }
  });
});

describe('ResourcesPanel multi-verse selection', () => {
  const dispatch = jest.fn();
  const multiVerseTab: PanelTab = {
    ...resourcesTab,
    verseContext: { book: 'Genesis', chapter: 1, verse: 1, verses: [1, 2] },
  };

  beforeEach(() => {
    dispatch.mockReset();
    (useAppDispatch as unknown as jest.Mock).mockReturnValue(dispatch);
    (useChannelWindows as jest.Mock).mockReturnValue([]);
    (useAppSelector as unknown as jest.Mock).mockImplementation((selector: (state: unknown) => unknown) => (
      selector({
        ui: {
          sourceUrls: [],
          resourceHiddenTags: [],
          resourceVerseMatchMode: 'all',
          translatorItalics: true,
          translatorParagraphMarks: true,
          pdfViewer: { isOpen: false, kind: 'pdf', sourceUrl: null, title: null, page: 1, matchRaws: [], focusNonce: 0 },
        },
        bible: {
          isPanelDetached: false,
          currentBible: {
            books: [{
              name: 'Genesis',
              chapters: [{
                chapter: 1,
                verses: [
                  { verse: 1, text: 'In the beginning God created the heaven and the earth.' },
                  { verse: 2, text: 'And the earth was without form, and void.' },
                ],
              }],
            }],
          },
        },
      })
    ));
    (bibleService.getResourcesForVerse as jest.Mock).mockReset();
    (bibleService.getResourcesForVerse as jest.Mock).mockImplementation(async (
      _book: string,
      _chapter: number,
      verse: number
    ) => {
      if (verse === 1) {
        return documentPayload(1, [{
          libraryId: 'lib',
          libraryLabel: 'Library',
          documentId: 'shared',
          title: 'Shared Commentary',
          tags: ['commentary'],
          pages: [3],
          pageLinks: [{ page: 3, url: 'https://example.com/shared#3' }],
          link: { doc: 'shared', lib: '0a1b2c3d' },
        }, {
          libraryId: 'lib',
          libraryLabel: 'Library',
          documentId: 'first-only',
          title: 'First Only',
          tags: ['map'],
          pages: [8],
          pageLinks: [{ page: 8, url: 'https://example.com/first#8' }],
          link: { doc: 'first-only', lib: '0a1b2c3d' },
        }]);
      }

      return documentPayload(2, [{
        libraryId: 'lib',
        libraryLabel: 'Library',
        documentId: 'shared',
        title: 'Shared Commentary',
        tags: ['commentary'],
        pages: [4],
        pageLinks: [{ page: 4, url: 'https://example.com/shared#4' }],
        link: { doc: 'shared', lib: '0a1b2c3d' },
      }]);
    });
  });

  it('previews every selected verse and fetches resources for each', async () => {
    const { findByText } = render(<ResourcesPanel tab={multiVerseTab} isActive={true} />);

    await waitFor(() => {
      expect(bibleService.getResourcesForVerse).toHaveBeenCalledWith('Genesis', 1, 1, [], EMPTY_SOURCE_PREFERENCES);
      expect(bibleService.getResourcesForVerse).toHaveBeenCalledWith('Genesis', 1, 2, [], EMPTY_SOURCE_PREFERENCES);
    });

    expect(await findByText('Genesis 1:1-2')).toBeTruthy();
    expect(await findByText('In the beginning God created the heaven and the earth.')).toBeTruthy();
    expect(await findByText('And the earth was without form, and void.')).toBeTruthy();
    expect(await findByText('Shared Commentary')).toBeTruthy();
    expect(await findByText('ALL')).toBeTruthy();
    expect(await findByText('ANY')).toBeTruthy();
  });

  it('keeps only resources present in every selected verse when ALL is selected', async () => {
    const { findByText, queryByText } = render(<ResourcesPanel tab={multiVerseTab} isActive={true} />);

    expect(await findByText('Shared Commentary')).toBeTruthy();
    expect(queryByText('First Only')).toBeNull();
  });

  it('links every page to the first selected verse', async () => {
    const { findAllByRole } = render(<ResourcesPanel tab={multiVerseTab} isActive={true} />);

    const pageLinks = await findAllByRole('link', { name: /^\d+$/ });
    expect(pageLinks.map((link) => link.getAttribute('href'))).toEqual([
      '#/Genesis/1/1?lib=0a1b2c3d&doc=shared&page=3',
      '#/Genesis/1/1?lib=0a1b2c3d&doc=shared&page=4',
    ]);
  });

  it('dispatches ANY when the match toggle is changed', async () => {
    const { findByText } = render(<ResourcesPanel tab={multiVerseTab} isActive={true} />);
    const anyButton = await findByText('ANY');

    fireEvent.click(anyButton);
    expect(dispatch).toHaveBeenCalledWith({
      type: 'ui/setResourceVerseMatchMode',
      payload: 'any',
    });
  });

  it('highlights the open markup document even when the viewer uses the pages shell URL', async () => {
    (useAppSelector as unknown as jest.Mock).mockImplementation((selector: (state: unknown) => unknown) => (
      selector({
        ui: {
          sourceUrls: [],
          resourceHiddenTags: [],
          resourceVerseMatchMode: 'all',
          translatorItalics: true,
          translatorParagraphMarks: true,
          pdfViewer: {
            isOpen: true,
            kind: 'markup',
            sourceUrl: 'https://storage.example.com/documents/ab/cd/abcd/pages/index.html',
            title: 'Synced Notes',
            page: 7,
            matchRaws: [],
            focusNonce: 1,
            resourceLink: { doc: 'abcd' },
          },
        },
        bible: { currentBible: null, isPanelDetached: false },
      })
    ));
    (bibleService.getResourcesForVerse as jest.Mock).mockResolvedValue(documentPayload(1, [{
      libraryId: 'cloud',
      libraryLabel: 'Google Drive',
      documentId: 'drive-file-id',
      title: 'Synced Notes',
      tags: [],
      pages: [7],
      pageLinks: [{
        page: 7,
        url: 'https://storage.example.com/documents/ab/cd/abcd/pages/',
        viewer: 'markup',
      }],
      hash: 'abcd',
      link: { doc: 'abcd' },
    }, {
      libraryId: 'publisher',
      libraryLabel: 'Publisher',
      documentId: 'other',
      title: 'Other Notes',
      tags: [],
      pages: [3],
      pageLinks: [{ page: 3, url: 'https://example.com/other.pdf', viewer: 'pdf' }],
      link: { doc: 'other', lib: 'pub' },
    }]));

    const { findByText, container } = render(<ResourcesPanel tab={resourcesTab} isActive={true} />);
    expect(await findByText('Synced Notes')).toBeTruthy();

    const selected = container.querySelectorAll('.resource-document.is-selected');
    expect(selected).toHaveLength(1);
    expect(selected[0]?.textContent).toContain('Synced Notes');
  });

  it('highlights a document open in a peer window when the local viewer is closed', async () => {
    (useChannelWindows as jest.Mock).mockReturnValue([{
      id: 'doc-window',
      type: 'document',
      lastFocusedAt: 10,
      label: 'Synced Notes',
      windowName: 'marginalia-document-doc-window',
      openerId: 'bible',
      openDocument: {
        sourceUrl: 'https://storage.example.com/documents/ab/cd/abcd/pages/index.html',
        resourceLink: { doc: 'abcd' },
      },
    }]);
    (useAppSelector as unknown as jest.Mock).mockImplementation((selector: (state: unknown) => unknown) => (
      selector({
        ui: {
          sourceUrls: [],
          resourceHiddenTags: [],
          resourceVerseMatchMode: 'all',
          translatorItalics: true,
          translatorParagraphMarks: true,
          pdfViewer: {
            isOpen: false,
            kind: 'pdf',
            sourceUrl: null,
            title: null,
            page: 1,
            matchRaws: [],
            focusNonce: 0,
            resourceLink: null,
          },
        },
        bible: { currentBible: null, isPanelDetached: false },
      })
    ));
    (bibleService.getResourcesForVerse as jest.Mock).mockResolvedValue(documentPayload(1, [{
      libraryId: 'cloud',
      libraryLabel: 'Google Drive',
      documentId: 'drive-file-id',
      title: 'Synced Notes',
      tags: [],
      pages: [7],
      pageLinks: [{
        page: 7,
        url: 'https://storage.example.com/documents/ab/cd/abcd/pages/',
        viewer: 'markup',
      }],
      hash: 'abcd',
      link: { doc: 'abcd' },
    }, {
      libraryId: 'publisher',
      libraryLabel: 'Publisher',
      documentId: 'other',
      title: 'Other Notes',
      tags: [],
      pages: [3],
      pageLinks: [{ page: 3, url: 'https://example.com/other.pdf', viewer: 'pdf' }],
      link: { doc: 'other', lib: 'pub' },
    }]));

    const { findByText, container } = render(<ResourcesPanel tab={resourcesTab} isActive={true} />);
    expect(await findByText('Synced Notes')).toBeTruthy();

    const selected = container.querySelectorAll('.resource-document.is-selected');
    expect(selected).toHaveLength(1);
    expect(selected[0]?.textContent).toContain('Synced Notes');
  });

  it('limits the sticky verse preview to five verses and shows overflow', async () => {
    (useAppSelector as unknown as jest.Mock).mockImplementation((selector: (state: unknown) => unknown) => (
      selector({
        ui: {
          sourceUrls: [],
          resourceHiddenTags: [],
          resourceVerseMatchMode: 'all',
          translatorItalics: true,
          translatorParagraphMarks: true,
          pdfViewer: { isOpen: false, kind: 'pdf', sourceUrl: null, title: null, page: 1, matchRaws: [], focusNonce: 0 },
        },
        bible: {
          isPanelDetached: false,
          currentBible: {
            books: [{
              name: 'Genesis',
              chapters: [{
                chapter: 1,
                verses: [1, 2, 3, 4, 5, 6, 7].map((verse) => ({
                  verse,
                  text: `Verse ${verse}`,
                })),
              }],
            }],
          },
        },
      })
    ));
    (bibleService.getResourcesForVerse as jest.Mock).mockResolvedValue(documentPayload(1, []));

    const { findByText, queryByText } = render(
      <ResourcesPanel
        tab={{
          ...resourcesTab,
          verseContext: {
            book: 'Genesis',
            chapter: 1,
            verse: 1,
            verses: [1, 2, 3, 4, 5, 6, 7],
          },
        }}
        isActive={true}
      />
    );

    expect(await findByText('Genesis 1:1-7')).toBeTruthy();
    expect(await findByText('Verse 5')).toBeTruthy();
    expect(queryByText('Verse 6')).toBeNull();
    expect(await findByText('...')).toBeTruthy();
  });
});
