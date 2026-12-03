import {
  clearPackageMetaCache,
  loadPackageMetasByHashes,
  parsePackageMeta,
  resolveDocumentPresentation,
} from './packageMetaService';

jest.mock('./storageEnv', () => ({
  getAuthServiceUrl: () => '',
  getConfiguredStorageBaseUrl: () => '',
  getDocumentRenderEpochOverride: () => '',
}));

const HASH = `abcd${'0'.repeat(60)}`;
const GATEWAY = 'https://storage.example';

describe('resolveDocumentPresentation', () => {
  it('lets documents.json title and chapters override package meta', () => {
    expect(resolveDocumentPresentation(
      {
        documentId: 'doc-1',
        title: 'My rename',
        chapters: [{ title: 'Manifest chapter', page: 2 }],
      },
      {
        title: 'Package title',
        chapters: [{ title: 'Package chapter', page: 1 }],
        pageCount: 9,
      },
    )).toEqual({
      title: 'My rename',
      chapters: [{ title: 'Manifest chapter', page: 2 }],
      pageCount: 9,
    });
  });

  it('falls back to package meta when the manifest omits overlay fields', () => {
    expect(resolveDocumentPresentation(
      { documentId: 'doc-1', title: '' },
      {
        title: 'Package title',
        chapters: [{ title: 'Package chapter', page: 3 }],
        ocrApplied: 'tesseract',
        printedPageOffset: 8,
      },
    )).toEqual({
      title: 'Package title',
      chapters: [{ title: 'Package chapter', page: 3 }],
      ocrApplied: 'tesseract',
      printedPageOffset: 8,
    });
  });
});

describe('parsePackageMeta', () => {
  it('keeps printedPageOffset and chapters', () => {
    expect(parsePackageMeta({
      title: 'Notes',
      pageCount: 4,
      stage: 'completed',
      ocrApplied: null,
      printedPageOffset: 8,
      chapters: [{ title: 'One', page: 1 }],
    })).toEqual({
      title: 'Notes',
      pageCount: 4,
      stage: 'completed',
      ocrApplied: null,
      printedPageOffset: 8,
      chapters: [{ title: 'One', page: 1 }],
    });
  });
});

describe('loadPackageMetasByHashes cache', () => {
  const originalFetch = global.fetch;
  let fetchMock: jest.Mock;
  let titlePayload: string;

  const jsonResponse = (status: number, body: unknown) => ({
    status,
    ok: status >= 200 && status < 300,
    json: async () => body,
    text: async () => JSON.stringify(body),
  }) as Response;

  beforeEach(() => {
    window.localStorage.clear();
    titlePayload = 'A';
    fetchMock = jest.fn(async () => jsonResponse(200, { title: titlePayload, pageCount: 1 }));
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('caches by generation and refetches when generation changes', async () => {
    const first = await loadPackageMetasByHashes([HASH], {
      generation: '2026-01-01T00:00:00.000Z',
      storageBaseUrl: GATEWAY,
    });
    expect(first.get(HASH)?.title).toBe('A');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const second = await loadPackageMetasByHashes([HASH], {
      generation: '2026-01-01T00:00:00.000Z',
      storageBaseUrl: GATEWAY,
    });
    expect(second.get(HASH)?.title).toBe('A');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    titlePayload = 'B';
    const third = await loadPackageMetasByHashes([HASH], {
      generation: '2026-02-01T00:00:00.000Z',
      storageBaseUrl: GATEWAY,
    });
    expect(third.get(HASH)?.title).toBe('B');
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // A different library generation must not wipe the first generation's entry.
    titlePayload = 'A';
    const fourth = await loadPackageMetasByHashes([HASH], {
      generation: '2026-01-01T00:00:00.000Z',
      storageBaseUrl: GATEWAY,
    });
    expect(fourth.get(HASH)?.title).toBe('A');
    expect(fetchMock).toHaveBeenCalledTimes(2);

    clearPackageMetaCache();
  });
});
