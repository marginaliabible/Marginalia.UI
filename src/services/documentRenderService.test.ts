import { resolveDocumentRender } from './documentRenderService';
import { loadPackageMetasByHashes } from './packageMetaService';
import { DOCUMENT_RENDER_EPOCH } from './storageAuthenticatedFetch';

jest.mock('./storageEnv', () => ({
  getAuthServiceUrl: () => '',
  getConfiguredStorageBaseUrl: () => '',
  getDocumentRenderEpochOverride: () => '',
}));

const GATEWAY = 'https://storage.marginaliabible.com';
const HASH = '0123456789abcdef'.repeat(4);
const PACKAGE_URL = `${GATEWAY}/documents/01/23/${HASH}/`;
const META_URL = `${PACKAGE_URL}meta.json`;
const SHELL_URL = `${PACKAGE_URL}pages/index.html`;
const PAGE_URL = `${PACKAGE_URL}pages/page9.page`;

const respond = (status: number, body: unknown = {}) => ({
  status,
  ok: status >= 200 && status < 300,
  json: async () => body,
}) as Response;

describe('resolveDocumentRender', () => {
  const originalFetch = global.fetch;
  let fetchMock: jest.Mock;
  let metaResponses: Response[];

  const lastCall = () => fetchMock.mock.calls[fetchMock.mock.calls.length - 1];

  beforeEach(() => {
    window.localStorage.clear();
    metaResponses = [];
    fetchMock = jest.fn(async (url: string) => (
      url === META_URL ? (metaResponses.length > 1 ? metaResponses.shift() : metaResponses[0]) : respond(200)
    ));
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('pins every rendered fetch to the renderVersion in meta.json', async () => {
    metaResponses = [respond(200, { stage: 'completed', renderVersion: 'abc123' })];
    const render = await resolveDocumentRender(SHELL_URL);

    expect(fetchMock).toHaveBeenCalledWith(META_URL, { credentials: 'include' });

    metaResponses = [respond(200, { stage: 'completed', renderVersion: 'def456' })];
    await render.fetch(PAGE_URL);
    expect(lastCall()).toEqual([`${PAGE_URL}?r=${DOCUMENT_RENDER_EPOCH}.abc123`, { credentials: 'include' }]);

    await (await resolveDocumentRender(SHELL_URL)).fetch(PAGE_URL);
    expect(lastCall()[0]).toBe(`${PAGE_URL}?r=${DOCUMENT_RENDER_EPOCH}.def456`);
  });

  it.each([
    ['has no renderVersion', () => respond(200, { stage: 'completed' })],
    ['is missing', () => respond(404)],
  ])('keeps the plain epoch when meta.json %s', async (_label, meta) => {
    metaResponses = [meta()];
    await (await resolveDocumentRender(SHELL_URL)).fetch(PAGE_URL);
    expect(lastCall()).toEqual([`${PAGE_URL}?r=${DOCUMENT_RENDER_EPOCH}`, { credentials: 'include' }]);
  });

  it('revalidates rendered output when meta.json cannot be read', async () => {
    metaResponses = [respond(503)];
    await (await resolveDocumentRender(SHELL_URL)).fetch(PAGE_URL);
    expect(lastCall()[1].cache).toBe('no-cache');
  });

  it('rechecks a mid-conversion meta.json before loading', async () => {
    metaResponses = [
      respond(200, { stage: 'processing' }),
      respond(200, { stage: 'completed', renderVersion: 'fresh' }),
    ];
    await (await resolveDocumentRender(SHELL_URL)).fetch(PAGE_URL);
    expect(fetchMock.mock.calls[1]).toEqual([META_URL, { cache: 'no-cache', credentials: 'include' }]);
    expect(lastCall()[0]).toBe(`${PAGE_URL}?r=${DOCUMENT_RENDER_EPOCH}.fresh`);
  });

  it('revalidates rendered output while conversion is still running', async () => {
    metaResponses = [respond(200, { stage: 'processing' })];
    await (await resolveDocumentRender(SHELL_URL)).fetch(PAGE_URL);
    expect(lastCall()[1].cache).toBe('no-cache');
  });

  it('shares one meta.json lookup between concurrent opens', async () => {
    metaResponses = [respond(200, { stage: 'completed', renderVersion: 'abc123' })];
    await Promise.all([resolveDocumentRender(SHELL_URL), resolveDocumentRender(SHELL_URL)]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('skips the lookup for documents outside the storage gateway', async () => {
    const url = `https://example.com/documents/01/23/${HASH}/pages/index.html`;
    await (await resolveDocumentRender(url)).fetch(url);
    expect(fetchMock.mock.calls).toEqual([[url, {}]]);
  });

  it('refreshes meta cached for the current library generation', async () => {
    metaResponses = [respond(200, { title: 'Old', stage: 'completed', renderVersion: 'one' })];
    await loadPackageMetasByHashes([HASH], { generation: 'g1' });

    metaResponses = [respond(200, { title: 'New', stage: 'completed', renderVersion: 'two' })];
    await resolveDocumentRender(SHELL_URL);

    const cached = await loadPackageMetasByHashes([HASH], { generation: 'g1' });
    expect(cached.get(HASH)?.title).toBe('New');
  });
});
