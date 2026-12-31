import { getConfiguredStorageBaseUrl, getDocumentRenderEpochOverride } from './storageEnv';

const DEFAULT_STORAGE_HOST = 'storage.marginaliabible.com';

/**
 * The gateway serves `/documents/` files as immutable for a year when this epoch is in
 * the URL. Bump it only after re-rendered output is in R2, or browsers will cache the
 * old render under the new epoch. Single-document re-renders (rescan, blow-away) append
 * the package's `meta.json` `renderVersion` to this epoch instead.
 */
export const DOCUMENT_RENDER_EPOCH = '2';
const DOCUMENT_RENDER_EPOCH_PARAM = 'r';
const DOCUMENT_META_PATH = /^\/documents\/[0-9a-f]{2}\/[0-9a-f]{2}\/[0-9a-f]{64}\/meta\.json$/;

let cachedStorageUserId = '';

function getDocumentRenderEpoch(): string {
  return getDocumentRenderEpochOverride() || DOCUMENT_RENDER_EPOCH;
}

/**
 * Add the render epoch query parameter (plus an optional per-document render version) to
 * gateway `/documents/` URLs. Package `meta.json` is the source of that version, so it keeps
 * one stable, unversioned URL. Other URLs are returned unchanged.
 */
export function withDocumentRenderEpoch(url: string, renderVersion?: string): string {
  if (!isStorageGatewayUrl(url)) {
    return url;
  }
  try {
    const parsed = new URL(url);
    if (!parsed.pathname.startsWith('/documents/')) {
      return url;
    }
    if (DOCUMENT_META_PATH.test(parsed.pathname)) {
      if (!parsed.searchParams.has(DOCUMENT_RENDER_EPOCH_PARAM)) {
        return url;
      }
      parsed.searchParams.delete(DOCUMENT_RENDER_EPOCH_PARAM);
      return parsed.toString();
    }
    const epoch = getDocumentRenderEpoch();
    parsed.searchParams.set(DOCUMENT_RENDER_EPOCH_PARAM, renderVersion ? `${epoch}.${renderVersion}` : epoch);
    return parsed.toString();
  } catch {
    return url;
  }
}

/** Keep the signed-in user id available for 401 session refresh retries. */
export function setStorageSessionUserId(userId: string | null | undefined): void {
  cachedStorageUserId = String(userId ?? '').trim();
}

export function getStorageSessionUserId(): string {
  return cachedStorageUserId;
}

/** Hostname(s) that require the HttpOnly storage session cookie. */
export function getStorageGatewayHosts(): Set<string> {
  const hosts = new Set<string>([DEFAULT_STORAGE_HOST]);
  const configured = getConfiguredStorageBaseUrl();
  if (configured) {
    try {
      hosts.add(new URL(configured).hostname.toLowerCase());
    } catch {
      // Ignore malformed env values.
    }
  }
  return hosts;
}

export function isStorageGatewayUrl(url: string): boolean {
  try {
    const hostname = new URL(url).hostname.toLowerCase();
    return getStorageGatewayHosts().has(hostname);
  } catch {
    return false;
  }
}

type StorageSessionRefresher = (userId?: string) => Promise<boolean>;

let refreshStorageSession: StorageSessionRefresher = async () => false;

/** Sanctum registers CCS storage-session minting; the open-source build leaves this as a no-op. */
export function setStorageSessionRefresher(refresher: StorageSessionRefresher | null): void {
  refreshStorageSession = refresher ?? (async () => false);
}

type FetchInit = RequestInit & {
  cache?: RequestCache;
  /** Per-document render version from package meta.json; see `resolveDocumentRender`. */
  renderVersion?: string;
};

/**
 * fetch() that sends credentials for storage-gateway URLs and retries once after
 * refreshing the storage session when the Worker returns 401. Caching follows the
 * gateway's Cache-Control unless the caller passes `cache`.
 */
export async function fetchStorageAware(input: string, options: FetchInit = {}): Promise<Response> {
  const original = String(input);
  const { renderVersion, ...init } = options;
  if (!isStorageGatewayUrl(original)) {
    return fetch(original, init);
  }

  const url = withDocumentRenderEpoch(original, renderVersion);
  const nextInit: FetchInit = {
    ...init,
    credentials: 'include',
  };

  let response = await fetch(url, nextInit);
  if (response.status !== 401) {
    return response;
  }

  const refreshed = await refreshStorageSession();
  if (!refreshed) {
    return response;
  }

  return fetch(url, nextInit);
}
