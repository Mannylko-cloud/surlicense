import type { AudioMetadata, LabelEntry, OnlineLookupResult, ScannedTrack } from '../types';
import { lookupOfflineLibrary } from '../data/offlineLibrary';
import { classifyTrack, type MatchResult } from './matcher';

const CACHE_KEY = 'surlicense_online_cache_v2';
const LEGACY_CACHE_KEY = 'surlicense_online_cache_v1';
const MAX_CACHE_ENTRIES = 600;
// Cache is only a fallback for offline / failed requests. Online lookups always fetch fresh data.
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

// Clean messy Indian DJ / MP3 download filenames before querying Apple Music / iTunes India
const JUNK_WORDS = [
  'pagalworld',
  'pagalnew',
  'pagalworldi',
  'pagalworldl',
  'pagalfree',
  'djpunjab',
  'djjohal',
  'mr-jatt',
  'mrjatt',
  'pendujatt',
  'pendu',
  'mp3tau',
  'mp3mad',
  'mp3goo',
  'mp3pm',
  'songspk',
  'songs.pk',
  'songsmp3',
  'wapking',
  'webmusic',
  'raagfm',
  'raagjatt',
  'jiosaavn',
  'saavn',
  'gaana',
  'wynk',
  'hungama',
  'koshalworld',
  'djyoungster',
  'djrajan',
  'riskyjatt',
  '320kbps',
  '320 kbps',
  '128kbps',
  '128 kbps',
  '192kbps',
  '192 kbps',
  '256kbps',
  'flac',
  'wav',
  'hq',
  'hd',
  'full song',
  'official video',
  'official audio',
  'lyric video',
  'lyrical',
  'audio song',
  'video song',
  'original',
  'club edit',
  'extended mix',
  'radio edit',
  'dj edit',
  'dj mix',
  'dj remix',
  'remix version',
  'remixed',
  're-mix',
  're mix',
  'remix',
  'reprise',
  'party mix',
  'trap mix',
  'bass mix',
  'lofi mix',
  'lofi version',
  'slowed reverb',
  'lofi',
  'lo-fi',
  'slowed',
  'reverb',
  'bass boosted',
  'bass boost',
  'mashup',
  'nonstop',
  'non stop',
  'version',
  'edit',
  'mix',
];

function cleanQueryPart(raw: string): string {
  let s = raw
    .replace(/\.[^.]+$/, '')
    .replace(/^\s*\d{1,3}[\s._\-)]+/, '')
    .replace(/\.(com|in|net|org|co|cc|me|to|info|pw|io)\b/gi, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\([^)]*(?:kbps|mix|remix|edit|pagal|dj|official|audio|video|from|ver|slowed|lofi|bass|rip|mp3|club)[^)]*\)/gi, ' ')
    .replace(/[_\-]+/g, ' ');

  for (const junk of JUNK_WORDS) {
    const re = new RegExp(`\\b${junk.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
    s = s.replace(re, ' ');
  }

  return s.replace(/[()[\]{}]+/g, ' ').replace(/\s+/g, ' ').trim();
}

export function buildCleanSearchQuery(fileName: string, metadata?: AudioMetadata): string {
  // Prefer ID3 title + artist when clean and meaningful
  if (metadata?.title && !/^track[\s_\-]*\d+/i.test(metadata.title)) {
    const title = cleanQueryPart(metadata.title);
    const artist = metadata.artist ? cleanQueryPart(metadata.artist.split(/[,&;/]/)[0]) : '';
    const q = [title, artist].filter(Boolean).join(' ').trim();
    if (q.length >= 2) return q.slice(0, 90);
  }

  return cleanQueryPart(fileName).slice(0, 90);
}

/**
 * Returns up to 3 cleaned query candidates (title only, title + artist, filename).
 * Remix / DJ mix tags are removed so the original track can be found on iTunes India.
 */
export function buildSearchQueries(fileName: string, metadata?: AudioMetadata): string[] {
  const queries: string[] = [];
  const add = (q: string) => {
    const clean = q.trim().slice(0, 90);
    if (clean.length >= 2 && !queries.some((x) => x.toLowerCase() === clean.toLowerCase())) {
      queries.push(clean);
    }
  };

  const title =
    metadata?.title && !/^track[\s_\-]*\d+/i.test(metadata.title)
      ? cleanQueryPart(metadata.title)
      : cleanQueryPart(fileName);
  add(title);
  add(buildCleanSearchQuery(fileName, metadata));
  return queries;
}

function loadCache(): Record<string, OnlineLookupResult> {
  try {
    // Drop the old cache that could show stale results without expiry.
    localStorage.removeItem(LEGACY_CACHE_KEY);
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const now = Date.now();
    const fresh: Record<string, OnlineLookupResult> = {};
    for (const [key, value] of Object.entries(parsed)) {
      const entry = value as OnlineLookupResult;
      const checkedAt = Date.parse(entry?.checkedAt || '');
      if (Number.isFinite(checkedAt) && now - checkedAt <= CACHE_TTL_MS) {
        fresh[key] = entry;
      }
    }
    return fresh;
  } catch {
    return {};
  }
}

function saveCache(cache: Record<string, OnlineLookupResult>): void {
  try {
    const keys = Object.keys(cache);
    if (keys.length > MAX_CACHE_ENTRIES) {
      // Drop oldest entries
      keys
        .sort((a, b) => (cache[a].checkedAt || '').localeCompare(cache[b].checkedAt || ''))
        .slice(0, keys.length - MAX_CACHE_ENTRIES)
        .forEach((k) => delete cache[k]);
    }
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore storage quota errors
  }
}

function extractYear(dateStr?: string): string | undefined {
  if (!dateStr) return undefined;
  const m = dateStr.match(/\b(19|20)\d{2}\b/);
  return m ? m[0] : undefined;
}

export function cleanCopyrightText(raw?: string): string {
  if (!raw) return '';
  return raw.replace(/^[℗©\s]+/, '').trim();
}

/**
 * Picks the iTunes result that best matches the cleaned song name instead of
 * blindly taking the first result. Avoids wrong copyright labels for remixes.
 */
function pickBestResult(
  query: string,
  results: Array<{
    trackName?: string;
    artistName?: string;
    collectionName?: string;
    collectionId?: number;
    releaseDate?: string;
    artworkUrl100?: string;
    trackViewUrl?: string;
  }>
) {
  if (results.length === 0) return undefined;
  const words = query
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter((w) => w.length >= 3);
  if (words.length === 0) return results[0];

  let best = results[0];
  let bestScore = -1;
  for (const r of results) {
    if (!r.collectionId) continue;
    const text = `${r.trackName || ''} ${r.artistName || ''} ${r.collectionName || ''}`.toLowerCase();
    const hits = words.filter((w) => text.includes(w)).length;
    const score = hits + (r.trackName && text.startsWith(query.toLowerCase()) ? 0.5 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = r;
    }
  }
  // Require at least half of the meaningful words to match. Reject random results.
  return bestScore >= Math.max(1, Math.ceil(words.length * 0.5)) ? best : undefined;
}

/**
 * Queries Apple's official public iTunes India Search & Lookup API (free, CORS-enabled, no key).
 * Returns the exact official Record Label copyright line (e.g., "℗ 2024 Saregama India Ltd",
 * "℗ 2018 Super Cassettes Industries Private Limited", "℗ 2023 Zee Music Company").
 * Pass forceRefresh = true to skip the saved cache and fetch a fresh result.
 */
export async function lookupTrackOnline(
  query: string,
  signal?: AbortSignal,
  forceRefresh = false
): Promise<OnlineLookupResult> {
  const cleanQuery = query.trim();
  const cacheKey = cleanQuery.toLowerCase();

  if (cleanQuery.length < 2) {
    return {
      query: cleanQuery,
      found: false,
      source: 'itunes-in',
      checkedAt: new Date().toISOString(),
    };
  }

  void forceRefresh; // Online lookups always fetch fresh iTunes data now.
  const cache = loadCache();
  const cachedResult = cache[cacheKey];

  // Bundled offline song library: works without internet and as a network fallback.
  const offlineResult = lookupOfflineLibrary(cleanQuery);
  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  if (isOffline) {
    if (offlineResult) return offlineResult;
    if (cachedResult) return { ...cachedResult, source: 'cache' };
    throw new Error('No internet connection and this song was not found in the offline library. Verify it online.');
  }

  const searchUrl = `https://itunes.apple.com/search?term=${encodeURIComponent(
    cleanQuery
  )}&country=in&entity=song&limit=8`;

  let searchRes: Response;
  try {
    searchRes = await fetch(searchUrl, { signal });
  } catch (err) {
    if (offlineResult) return offlineResult;
    if (cachedResult) return { ...cachedResult, source: 'cache' };
    throw err;
  }
  if (!searchRes.ok) {
    if (offlineResult) return offlineResult;
    if (cachedResult) return { ...cachedResult, source: 'cache' };
    throw new Error(`Lookup HTTP ${searchRes.status}`);
  }
  const searchJson = (await searchRes.json()) as {
    results?: Array<{
      trackName?: string;
      artistName?: string;
      collectionName?: string;
      collectionId?: number;
      releaseDate?: string;
      artworkUrl100?: string;
      trackViewUrl?: string;
    }>;
  };

  const best = pickBestResult(cleanQuery, searchJson.results || []);
  if (!best || !best.collectionId) {
    if (offlineResult) return offlineResult;
    const miss: OnlineLookupResult = {
      query: cleanQuery,
      found: false,
      source: 'itunes-in',
      checkedAt: new Date().toISOString(),
    };
    cache[cacheKey] = miss;
    saveCache(cache);
    return miss;
  }

  // Fetch exact album copyright (contains the authoritative Record Label!)
  const lookupUrl = `https://itunes.apple.com/lookup?id=${best.collectionId}&country=in`;
  let lookupRes: Response;
  try {
    lookupRes = await fetch(lookupUrl, { signal });
  } catch (err) {
    if (offlineResult) return offlineResult;
    if (cachedResult) return { ...cachedResult, source: 'cache' };
    throw err;
  }
  if (!lookupRes.ok) {
    if (offlineResult) return offlineResult;
    if (cachedResult) return { ...cachedResult, source: 'cache' };
  }
  let copyright: string | undefined;
  if (lookupRes.ok) {
    const lookupJson = (await lookupRes.json()) as {
      results?: Array<{ copyright?: string; releaseDate?: string }>;
    };
    copyright = lookupJson.results?.[0]?.copyright;
  }

  const result: OnlineLookupResult = {
    query: cleanQuery,
    found: true,
    trackName: best.trackName,
    artistName: best.artistName,
    albumName: best.collectionName,
    copyright,
    releaseYear: extractYear(best.releaseDate),
    artworkUrl: best.artworkUrl100,
    storeUrl: best.trackViewUrl,
    source: 'itunes-in',
    checkedAt: new Date().toISOString(),
  };

  cache[cacheKey] = result;
  saveCache(cache);
  return result;
}

/**
 * Classifies an OnlineLookupResult against our Novex/PPL Label Database.
 */
export function classifyOnlineResult(
  lookup: OnlineLookupResult,
  labels: LabelEntry[]
): MatchResult {
  if (!lookup.found) {
    return {
      category: 'unknown',
      confidence: 'low',
      matchedBy: 'Online lookup: track not found on iTunes India',
    };
  }

  const copyrightClean = cleanCopyrightText(lookup.copyright);
  const meta: AudioMetadata = {
    title: lookup.trackName,
    artist: lookup.artistName,
    album: lookup.albumName,
    copyright: copyrightClean,
    publisher: copyrightClean,
  };

  const match = classifyTrack(lookup.trackName || lookup.query, '', meta, labels);
  if (match.category !== 'unknown') {
    const sourceLabel = lookup.source === 'offline-library' ? 'Offline Library' : 'Online Label';
    return {
      ...match,
      matchedBy: `${sourceLabel} (${copyrightClean || lookup.albumName || 'iTunes IN'}) → ${match.matchedBy.replace(/^(ID3 Publisher\/Copyright|Song DB|Label in File\/Tag|Metadata\/Name|Offline Song Library|Custom Rule.*?)\s*→?\s*/, '')}`,
    };
  }

  if (copyrightClean) {
    return {
      category: 'verify',
      confidence: 'medium',
      matchedBy: `Found Record Label: "${copyrightClean}" — not in Novex/PPL core list, verify manually`,
      matchedTerm: copyrightClean,
    };
  }

  return {
    category: 'verify',
    confidence: 'low',
    matchedBy: `Found "${lookup.trackName}" but copyright label missing — verify manually`,
  };
}

/**
 * Automatically verifies weak/Unknown tracks by song name on iTunes India.
 * Used right after a folder or Drive scan so remixes and lesser-known songs
 * get their real record label without an extra click.
 */
export async function enhanceTracksOnline(
  tracks: ScannedTrack[],
  labels: LabelEntry[],
  signal?: AbortSignal,
  onProgress?: (done: number, total: number, fileName: string) => void
): Promise<void> {
  const targets = tracks.filter(
    (tr) =>
      tr.confidence !== 'manual' &&
      (tr.assignedCategory === 'unknown' || tr.confidence === 'low')
  );
  for (let i = 0; i < targets.length; i++) {
    if (signal?.aborted) break;
    const tr = targets[i];
    onProgress?.(i + 1, targets.length, tr.fileName);
    try {
      const queries = buildSearchQueries(tr.fileName, tr.metadata);
      if (queries.length === 0) queries.push(tr.fileName);
      let lookup = await lookupTrackOnline(queries[0], signal);
      for (let qi = 1; qi < queries.length && !lookup.found; qi++) {
        lookup = await lookupTrackOnline(queries[qi], signal);
      }
      const match = classifyOnlineResult(lookup, labels);
      tr.onlineLookup = lookup;
      const shouldReplace = match.category !== 'unknown' || tr.assignedCategory === 'unknown';
      if (shouldReplace) {
        tr.detectedCategory = match.category;
        tr.assignedCategory = match.category;
        tr.confidence = match.confidence;
        tr.matchedBy = match.matchedBy;
        tr.matchedTerm = match.matchedTerm;
      }
      // Gentle pacing for uncached iTunes requests
      if (lookup.source !== 'cache' && i + 1 < targets.length) {
        await new Promise((res) => setTimeout(res, 120));
      }
    } catch {
      // Offline or lookup error: keep the offline classification.
    }
  }
}
