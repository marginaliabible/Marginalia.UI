/**
 * Enrich public/data/translations.json with license / licenseUrl / copyright
 * from scrollmapper SQL dumps and Marginalia.Translations match-report / overrides.
 *
 * Usage: node scripts/enrich-translation-licenses.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uiRoot = path.resolve(__dirname, '..');
const catalogPath = path.join(uiRoot, 'public', 'data', 'translations.json');
const scrollSqlDir = path.resolve(uiRoot, '..', 'scrollmapper_bible_databases', 'formats', 'sql');
const matchReportPath = path.resolve(
  uiRoot,
  '..',
  'Marginalia.Translations',
  'src',
  'GitBible',
  'match-report.json'
);
const overridesPath = path.resolve(
  uiRoot,
  '..',
  'Marginalia.Translations',
  'src',
  'GitBible',
  'license-overrides.json'
);

/** Prefer short display labels for common long license strings. */
function shortenLicense(raw) {
  const text = String(raw || '').trim();
  if (!text || /^null$/i.test(text)) {
    return null;
  }
  const lower = text.toLowerCase();
  if (lower.includes('cc0') || lower === 'creative commons cc0') {
    return 'CC0';
  }
  if (/creative commons:\s*by-nc-sa\s*4\.0/i.test(text) || /cc by-nc-sa 4\.0/i.test(text)) {
    return 'CC BY-NC-SA 4.0';
  }
  if (/creative commons:\s*by-nc-nd\s*4\.0/i.test(text) || /cc by-nc-nd 4\.0/i.test(text)) {
    return 'CC BY-NC-ND 4.0';
  }
  if (/creative commons:\s*by-sa\s*4\.0/i.test(text) || /cc by-sa 4\.0/i.test(text)) {
    return 'CC BY-SA 4.0';
  }
  if (/creative commons:\s*by\s*4\.0/i.test(text) || /cc by 4\.0/i.test(text)) {
    return 'CC BY 4.0';
  }
  if (lower === 'public domain' || lower.includes('public domain')) {
    return 'Public Domain';
  }
  if (lower === 'gpl' || lower.includes('gnu general public')) {
    return 'GPL';
  }
  if (lower.includes('gfdl')) {
    return 'GFDL';
  }
  if (lower.includes('free non-commercial')) {
    return 'Non-commercial distribution';
  }
  if (lower.startsWith('copyrighted; freely distributable')) {
    return 'Copyrighted; freely distributable';
  }
  if (lower.startsWith('copyrighted; permission to distribute')) {
    return 'Copyrighted; limited distribution';
  }
  // Cap very long strings for the footer UI.
  if (text.length > 80) {
    return `${text.slice(0, 77)}…`;
  }
  return text;
}

function licenseFromSqlFile(filePath) {
  const head = fs.readFileSync(filePath, 'utf8').slice(0, 2500);
  const headerMatch = head.match(/^--\s*License:\s*(.+)$/m);
  if (headerMatch) {
    return headerMatch[1].trim();
  }
  const insertMatch = head.match(
    /INSERT INTO `translations`\s*\([^)]*`license`[^)]*\)\s*VALUES\s*\([^)]*'((?:\\'|[^'])*)'/i
  );
  if (insertMatch) {
    return insertMatch[1].replace(/\\'/g, "'");
  }
  return null;
}

function loadScrollmapperLicenses() {
  const byId = new Map();
  if (!fs.existsSync(scrollSqlDir)) {
    console.warn(`Scrollmapper SQL dir missing: ${scrollSqlDir}`);
    return byId;
  }
  for (const name of fs.readdirSync(scrollSqlDir)) {
    if (!name.endsWith('.sql')) continue;
    const id = name.replace(/\.sql$/i, '');
    const license = licenseFromSqlFile(path.join(scrollSqlDir, name));
    const short = shortenLicense(license);
    if (short) {
      byId.set(id, short);
      byId.set(id.toLowerCase(), short);
    }
  }
  return byId;
}

function loadMatchReportLicenses() {
  const byId = new Map();
  if (!fs.existsSync(matchReportPath)) {
    console.warn(`match-report missing: ${matchReportPath}`);
    return byId;
  }
  const report = JSON.parse(fs.readFileSync(matchReportPath, 'utf8'));
  for (const candidate of report.candidates ?? []) {
    const catalogId = candidate.idHit?.id ?? candidate.id;
    if (!catalogId) continue;
    const effective =
      candidate.licenseDecision?.effectiveLicense
      ?? candidate.distribution_license
      ?? null;
    const short = shortenLicense(effective);
    if (!short) continue;
    byId.set(String(catalogId), short);
    byId.set(String(catalogId).toLowerCase(), short);
    if (candidate.id) {
      byId.set(String(candidate.id), short);
      byId.set(String(candidate.id).toLowerCase(), short);
    }
  }
  return byId;
}

function loadOverrideLicenses() {
  const byId = new Map();
  if (!fs.existsSync(overridesPath)) {
    return byId;
  }
  const overrides = JSON.parse(fs.readFileSync(overridesPath, 'utf8'));
  for (const [id, entry] of Object.entries(overrides.overrides ?? {})) {
    const short = shortenLicense(entry.effectiveLicense);
    if (!short) continue;
    byId.set(id, short);
    byId.set(id.toLowerCase(), short);
  }
  return byId;
}

function lookup(maps, id) {
  for (const map of maps) {
    const hit = map.get(id) ?? map.get(id.toLowerCase());
    if (hit) return hit;
  }
  return null;
}

const scroll = loadScrollmapperLicenses();
const match = loadMatchReportLicenses();
const overrides = loadOverrideLicenses();
// Prefer overrides, then scrollmapper SQL (catalog ids), then match-report.
const maps = [overrides, scroll, match];

const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
let filled = 0;
let unknown = 0;

for (const entry of catalog.translations ?? []) {
  const id = entry.id;
  let license = lookup(maps, id);

  // Bundled Marginalia KJV is the 1769 text (farskipper conversion), not a GPL SWORD module.
  if (/^KJV$/i.test(id)) {
    license = 'Public Domain';
    entry.copyright = 'King James Version (1769); public domain in the United States';
  }

  if (license) {
    entry.license = license;
    filled += 1;
  } else {
    // Honest fallback — omit inventing a grant; UI shows unavailable.
    delete entry.license;
    unknown += 1;
  }
}

catalog.modifiedOn = new Date().toISOString();
fs.writeFileSync(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8');
console.log(`Updated ${catalogPath}`);
console.log(`Licenses set: ${filled}; unknown/omitted: ${unknown}; total: ${(catalog.translations ?? []).length}`);
