import type { AudioMetadata, LabelEntry, OnlineLookupResult } from '../types';
import { classifyTrack, type MatchResult } from './matcher';

const CACHE_KEY = 'surlicense_online_cache_v1';
const MAX_CACHE_ENTRIES = 600;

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
  'dj mix',
  'dj remix',
  'remix',
  'reprise',
  'lofi',
  'lo-fi',
  'slowed',
  'reverb',
  'bass boosted',
];

export function buildCleanSearchQuery(fileName: string, metadata?: AudioMetadata): string {
  // Prefer ID3 title + artist when clean and meaningful
  const cleanPart = (raw: string): string => {
    let s = raw
      .replace(/\.[^.]+$/, '') // strip extension
      .replace(/^\s*\d{1,3}[\s._\-)]+/, '') // strip leading track number "01 - "
      .replace(/\.(com|in|net|org|co|cc|me|to|info|pw|io)\b/gi, ' ')
      .replace(/\[[^\]]*\]/g, ' ') // strip [320kbps], [PagalWorld], etc.
      .replace(/\([^)]*(?:kbps|mix|remix|edit|pagal|dj|official|audio|video|from|ver|slowed|lofi|bass|rip|mp3|club)[^)]*\)/gi, ' ')
      .replace(/[_\-]+/g, ' ');

    for (const junk of JUNK_WORDS) {
      const re = new RegExp(`\\b${junk.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
      s = s.replace(re, ' ');
    }

    return s.replace(/[()[\]{}]+/g, ' ').replace(/\s+/g, ' ').trim();
  };

  if (metadata?.title && !/^track[\s_\-]*\d+/i.test(metadata.title)) {
    const title = cleanPart(metadata.title);
    const artist = metadata.artist ? cleanPart(metadata.artist.split(/[,&;/]/)[0]) : '';
    const q = [title, artist].filter(Boolean).join(' ').trim();
    if (q.length >= 2) return q.slice(0, 90);
  }

  return cleanPart(fileName).slice(0, 90);
}

function loadCache(): Record<string, OnlineLookupResult> {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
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
 * Queries Apple's official public iTunes India Search & Lookup API (free, CORS-enabled, no key).
 * Returns the exact official Record Label copyright line (e.g., "℗ 2024 Saregama India Ltd",
 * "℗ 2018 Super Cassettes Industries Private Limited", "℗ 2023 Zee Music Company").
 */
export async function lookupTrackOnline(
  query: string,
  signal?: AbortSignal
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

  const cache = loadCache();
  if (cache[cacheKey]) {
    return { ...cache[cacheKey], source: 'cache' };
  }

  const searchUrl = `https://itunes.apple.com/search?term=${encodeURIComponent(
    cleanQuery
  )}&country=in&entity=song&limit=3`;

  const searchRes = await fetch(searchUrl, { signal });
  if (!searchRes.ok) {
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

  const best = searchJson.results?.[0];
  if (!best || !best.collectionId) {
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
  const lookupRes = await fetch(lookupUrl, { signal });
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
    return {
      ...match,
      matchedBy: `Online Label (${copyrightClean || lookup.albumName || 'iTunes IN'}) → ${match.matchedBy.replace(/^(ID3 Publisher\/Copyright|Song DB|Label in File\/Tag|Metadata\/Name|Custom Rule.*?)\s*→?\s*/, '')}`,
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
    category: 'unknown',
    confidence: 'low',
    matchedBy: `Found "${lookup.trackName}" but copyright label missing`,
  };
}
