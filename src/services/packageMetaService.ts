import type { ResourceDocumentChapter, ResourceDocumentEntry } from '../utils/resourceLibraryConfig';
import { isPlainObject, readString } from '../utils/resourceLibraryConfig';
import { fetchStorageAware } from './storageAuthenticatedFetch';
import { getConfiguredStorageBaseUrl } from './storageEnv';

const DEFAULT_STORAGE_BASE_URL = 'https://storage.marginaliabible.com';
const PACKAGE_META_CACHE_KEY = 'marginalia.package-meta.v1';
const HASH_PATTERN = /^[0-9a-f]{64}$/i;

function normalizeHash(hash: string): string | null {
  const trimmed = String(hash ?? '').trim();
  return HASH_PATTERN.test(trimmed) ? trimmed.toLowerCase() : null;
}

function packageUrlForHash(hash: string, storageBaseUrl: string): string {
  return `${storageBaseUrl.replace(/\/$/, '')}/documents/${hash.slice(0, 2)}/${hash.slice(2, 4)}/${hash}/`;
}

export type PackageOcrApplied = null | 'tesseract' | 'azure';

/** Public package meta.json (MarkupServer). */
export interface PackageMeta {
  title?: string;
  pageCount?: number;
  stage?: string;
  ocrApplied?: PackageOcrApplied;
  printedPageOffset?: number;
  /** Changes with every completed conversion of this package. Absent on older packages. */
  renderVersion?: string;
  chapters?: ResourceDocumentChapter[];
}

export interface DocumentPresentation {
  title: string;
  chapters?: ResourceDocumentChapter[];
  pageCount?: number;
  stage?: string;
  ocrApplied?: PackageOcrApplied;
  printedPageOffset?: number;
}

interface PackageMetaCacheStore {
  /** `${generation}::${hash}` → meta (or null for 404). */
  entries: Record<string, PackageMeta | null>;
}

function cacheEntryKey(generation: string, hash: string): string {
  return `${generation}::${hash}`;
}

/**
 * Manifest fields win when present; otherwise package meta.
 * `documents.title` / `documents.chapters` overlay `meta.title` / `meta.chapters`.
 */
export function resolveDocumentPresentation(
  document: Pick<ResourceDocumentEntry, 'documentId' | 'title' | 'chapters'>,
  meta: PackageMeta | null | undefined,
): DocumentPresentation {
  const manifestTitle = String(document.title ?? '').trim();
  const metaTitle = String(meta?.title ?? '').trim();
  const title = manifestTitle || metaTitle || String(document.documentId ?? '').trim() || 'Document';
  const chapters = document.chapters ?? meta?.chapters;
  return {
    title,
    ...(chapters && chapters.length > 0 ? { chapters } : {}),
    ...(typeof meta?.pageCount === 'number' ? { pageCount: meta.pageCount } : {}),
    ...(typeof meta?.stage === 'string' && meta.stage ? { stage: meta.stage } : {}),
    ...(meta?.ocrApplied === null || meta?.ocrApplied === 'tesseract' || meta?.ocrApplied === 'azure'
      ? { ocrApplied: meta.ocrApplied }
      : {}),
    ...(typeof meta?.printedPageOffset === 'number' ? { printedPageOffset: meta.printedPageOffset } : {}),
  };
}

export function parsePackageMeta(value: unknown): PackageMeta | null {
  if (!isPlainObject(value)) {
    return null;
  }
  const meta: PackageMeta = {};
  const title = readString(value['title']);
  if (title) {
    meta.title = title;
  }
  if (Number.isInteger(value['pageCount']) && (value['pageCount'] as number) >= 0) {
    meta.pageCount = value['pageCount'] as number;
  }
  const stage = readString(value['stage']);
  if (stage) {
    meta.stage = stage;
  }
  const ocrApplied = value['ocrApplied'];
  if (ocrApplied === null || ocrApplied === 'tesseract' || ocrApplied === 'azure') {
    meta.ocrApplied = ocrApplied;
  }
  if (typeof value['printedPageOffset'] === 'number' && Number.isFinite(value['printedPageOffset'])) {
    meta.printedPageOffset = Math.trunc(value['printedPageOffset']);
  }
  const renderVersion = readString(value['renderVersion']);
  if (renderVersion) {
    meta.renderVersion = renderVersion;
  }
  const chapters = readChapters(value['chapters']);
  if (chapters) {
    meta.chapters = chapters;
  }
  return meta;
}

function readChapters(value: unknown): ResourceDocumentChapter[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const chapters: ResourceDocumentChapter[] = [];
  for (const entry of value) {
    if (!isPlainObject(entry)) {
      continue;
    }
    const title = readString(entry['title']);
    const pageValue = entry['page'];
    const page = typeof pageValue === 'number' ? pageValue : Number(pageValue);
    if (!title || !Number.isFinite(page) || page < 1) {
      continue;
    }
    chapters.push({ title, page: Math.trunc(page) });
  }
  return chapters.length > 0 ? chapters : undefined;
}

function readCacheStore(): PackageMetaCacheStore {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { entries: {} };
  }
  try {
    const raw = window.localStorage.getItem(PACKAGE_META_CACHE_KEY);
    if (!raw) {
      return { entries: {} };
    }
    const parsed = JSON.parse(raw) as PackageMetaCacheStore & { byHash?: unknown; generation?: unknown };
    if (!parsed || typeof parsed !== 'object') {
      return { entries: {} };
    }
    if (isPlainObject(parsed.entries)) {
      return { entries: parsed.entries as Record<string, PackageMeta | null> };
    }
    // Migrate the first single-generation shape if still present.
    if (typeof parsed.generation === 'string' && isPlainObject(parsed.byHash)) {
      const entries: Record<string, PackageMeta | null> = {};
      for (const [hash, meta] of Object.entries(parsed.byHash as Record<string, PackageMeta | null>)) {
        entries[cacheEntryKey(parsed.generation, hash)] = meta;
      }
      return { entries };
    }
    return { entries: {} };
  } catch {
    return { entries: {} };
  }
}

function writeCacheStore(store: PackageMetaCacheStore): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(PACKAGE_META_CACHE_KEY, JSON.stringify(store));
  } catch {
    // Quota / private mode: in-memory fetch results still work for this page load.
  }
}

/** Drop every cached meta entry (tests / hard reset). */
export function clearPackageMetaCache(): void {
  writeCacheStore({ entries: {} });
}

/**
 * Drop cached metas for generations other than the ones still in use.
 * Call with the active library.modifiedOn values after a library refresh.
 */
export function prunePackageMetaCache(keepGenerations: readonly string[]): void {
  const keep = new Set(keepGenerations.map((value) => String(value ?? '')).filter(Boolean));
  if (keep.size === 0) {
    return;
  }
  const store = readCacheStore();
  const next: Record<string, PackageMeta | null> = {};
  for (const [key, value] of Object.entries(store.entries)) {
    const generation = key.slice(0, key.indexOf('::'));
    if (keep.has(generation)) {
      next[key] = value;
    }
  }
  writeCacheStore({ entries: next });
}

/**
 * Replace already-cached entries for `hash` with fresher meta. A library generation can capture
 * meta from just before a rescan finished, and would otherwise keep it until the next sync.
 */
export function refreshCachedPackageMeta(hash: string, meta: PackageMeta): void {
  const normalized = normalizeHash(hash);
  if (!normalized) {
    return;
  }
  const suffix = `::${normalized}`;
  const next = JSON.stringify(meta);
  const store = readCacheStore();
  let changed = false;
  for (const [key, value] of Object.entries(store.entries)) {
    if (key.endsWith(suffix) && JSON.stringify(value) !== next) {
      store.entries[key] = meta;
      changed = true;
    }
  }
  if (changed) {
    writeCacheStore(store);
  }
}

export async function fetchPackageMeta(
  packageUrl: string,
  options: { cache?: RequestCache } = {},
): Promise<PackageMeta | null> {
  try {
    const response = await fetchStorageAware(
      `${packageUrl}meta.json`,
      options.cache ? { cache: options.cache } : {},
    );
    if (response.status === 404) {
      return null;
    }
    if (!response.ok) {
      return null;
    }
    return parsePackageMeta(await response.json());
  } catch {
    return null;
  }
}

/**
 * Load package metas for content hashes. Uses localStorage keyed by `generation`
 * (typically library.json.modifiedOn). Missing/404 metas are cached as null for that generation.
 * Pass `cache: 'no-store'` when meta may have changed under the same content hash (OCR rescan).
 */
export async function loadPackageMetasByHashes(
  hashes: readonly string[],
  options: { generation?: string; storageBaseUrl?: string; cache?: RequestCache } = {},
): Promise<Map<string, PackageMeta | null>> {
  const generation = String(options.generation ?? '');
  const base = (options.storageBaseUrl || getConfiguredStorageBaseUrl() || DEFAULT_STORAGE_BASE_URL).replace(/\/$/, '');
  const unique = [...new Set(
    hashes
      .map((hash) => normalizeHash(hash))
      .filter((hash): hash is string => Boolean(hash)),
  )];

  const store = generation ? readCacheStore() : { entries: {} as Record<string, PackageMeta | null> };
  const result = new Map<string, PackageMeta | null>();
  const missing: string[] = [];

  for (const hash of unique) {
    const key = generation ? cacheEntryKey(generation, hash) : '';
    if (generation && Object.prototype.hasOwnProperty.call(store.entries, key)) {
      result.set(hash, store.entries[key] ?? null);
    } else {
      missing.push(hash);
    }
  }

  if (missing.length > 0) {
    await Promise.all(missing.map(async (hash) => {
      const meta = await fetchPackageMeta(
        packageUrlForHash(hash, base),
        options.cache ? { cache: options.cache } : {},
      );
      result.set(hash, meta);
      if (generation) {
        store.entries[cacheEntryKey(generation, hash)] = meta;
      }
    }));
    if (generation) {
      writeCacheStore(store);
    }
  }

  return result;
}
