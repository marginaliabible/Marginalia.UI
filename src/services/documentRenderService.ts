import { parsePackageMeta, refreshCachedPackageMeta, type PackageMeta } from './packageMetaService';
import { fetchStorageAware, isStorageGatewayUrl } from './storageAuthenticatedFetch';

const PACKAGE_PATH = /^(\/documents\/[0-9a-f]{2}\/[0-9a-f]{2}\/([0-9a-f]{64})\/)/;
const IN_PROGRESS_STAGES = new Set(['accepted', 'processing']);

export type DocumentFetch = (url: string) => Promise<Response>;

export interface DocumentRender {
  /** Fetches rendered output of this package, pinned to the render resolved here. */
  fetch: DocumentFetch;
  /** The package meta read while resolving; undefined when no gateway package was looked up. */
  meta?: PackageMeta | null;
}

type MetaLookup = { ok: true; meta: PackageMeta | null } | { ok: false };

const defaultFetch: DocumentFetch = (url) => fetchStorageAware(url);
const revalidatingFetch: DocumentFetch = (url) => fetchStorageAware(url, { cache: 'no-cache' });
const inFlight = new Map<string, Promise<MetaLookup>>();

async function lookupMeta(metaUrl: string, cache?: RequestCache): Promise<MetaLookup> {
  try {
    const response = await fetchStorageAware(metaUrl, cache ? { cache } : {});
    if (response.status === 404) {
      return { ok: true, meta: null };
    }
    if (!response.ok) {
      return { ok: false };
    }
    return { ok: true, meta: parsePackageMeta(await response.json()) };
  } catch {
    return { ok: false };
  }
}

function lookupCurrentMeta(metaUrl: string): Promise<MetaLookup> {
  const pending = inFlight.get(metaUrl);
  if (pending) {
    return pending;
  }
  const lookup = (async () => {
    // Default caching: the gateway lets the browser reuse meta.json for five minutes.
    const cached = await lookupMeta(metaUrl);
    if (cached.ok && cached.meta?.stage && IN_PROGRESS_STAGES.has(cached.meta.stage)) {
      // A mid-conversion snapshot is short-lived; check whether the render has finished.
      return lookupMeta(metaUrl, 'no-cache');
    }
    return cached;
  })().finally(() => {
    inFlight.delete(metaUrl);
  });
  inFlight.set(metaUrl, lookup);
  return lookup;
}

/**
 * Resolve which render of a document package to load. Rescan and blow-away rewrite output
 * under the same content hash, so the package's `renderVersion` goes into every rendered URL.
 * Call once per open and reuse the returned `fetch` so lazily loaded pages match the shell.
 */
export async function resolveDocumentRender(documentUrl: string): Promise<DocumentRender> {
  if (!isStorageGatewayUrl(documentUrl)) {
    return { fetch: defaultFetch };
  }
  const parsed = new URL(documentUrl);
  const match = PACKAGE_PATH.exec(parsed.pathname);
  if (!match) {
    return { fetch: defaultFetch };
  }
  const [, packagePath, hash] = match;

  const lookup = await lookupCurrentMeta(`${parsed.origin}${packagePath}meta.json`);
  if (!lookup.ok) {
    // Unknown version: the unversioned cache entry may hold an older render.
    return { fetch: revalidatingFetch, meta: null };
  }

  const { meta } = lookup;
  if (meta?.stage && meta.stage !== 'completed') {
    return { fetch: revalidatingFetch, meta };
  }
  if (meta) {
    refreshCachedPackageMeta(hash, meta);
  }
  const renderVersion = meta?.renderVersion;
  return {
    fetch: renderVersion ? (url) => fetchStorageAware(url, { renderVersion }) : defaultFetch,
    meta,
  };
}
