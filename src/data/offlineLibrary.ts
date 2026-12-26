import type { LicenseCategory, OnlineLookupResult } from '../types';
import { OFFLINE_LIBRARY_RAW_1 } from './offlineLibraryData1';
import { OFFLINE_LIBRARY_RAW_2 } from './offlineLibraryData2';
import { OFFLINE_LIBRARY_RAW_3 } from './offlineLibraryData3';
import { OFFLINE_LIBRARY_RAW_4 } from './offlineLibraryData4';
import { OFFLINE_LIBRARY_RAW_5 } from './offlineLibraryData5';
import { OFFLINE_LIBRARY_RAW_6 } from './offlineLibraryData6';
import { OFFLINE_LIBRARY_RAW_7 } from './offlineLibraryData7';
import { OFFLINE_LIBRARY_RAW_8 } from './offlineLibraryData8';
import { OFFLINE_LIBRARY_RAW_9 } from './offlineLibraryData9';
import { OFFLINE_LIBRARY_RAW_10 } from './offlineLibraryData10';
import { OFFLINE_LIBRARY_RAW_11 } from './offlineLibraryData11';
import { OFFLINE_LIBRARY_RAW_12 } from './offlineLibraryData12';
import { OFFLINE_LIBRARY_RAW_13 } from './offlineLibraryData13';
import { OFFLINE_LIBRARY_RAW_14 } from './offlineLibraryData14';
import { OFFLINE_LIBRARY_RAW_15 } from './offlineLibraryData15';
import { OFFLINE_LIBRARY_RAW_16 } from './offlineLibraryData16';
import { OFFLINE_LIBRARY_RAW_17 } from './offlineLibraryData17';
import { OFFLINE_LIBRARY_RAW_18 } from './offlineLibraryData18';
import { OFFLINE_LIBRARY_RAW_19 } from './offlineLibraryData19';
import { OFFLINE_LIBRARY_RAW_20 } from './offlineLibraryData20';
import { OFFLINE_LIBRARY_RAW_21 } from './offlineLibraryData21';
import { OFFLINE_LIBRARY_RAW_22 } from './offlineLibraryData22';
import { OFFLINE_LIBRARY_RAW_23 } from './offlineLibraryData23';
import { OFFLINE_LIBRARY_RAW_24 } from './offlineLibraryData24';
import { OFFLINE_LIBRARY_RAW_25 } from './offlineLibraryData25';
import { OFFLINE_LIBRARY_RAW_26 } from './offlineLibraryData26';
import { OFFLINE_LIBRARY_RAW_27 } from './offlineLibraryData27';
import { OFFLINE_LIBRARY_RAW_28 } from './offlineLibraryData28';
import { OFFLINE_LIBRARY_RAW_29 } from './offlineLibraryData29';
import { OFFLINE_LIBRARY_RAW_30 } from './offlineLibraryData30';
import { OFFLINE_LIBRARY_RAW_31 } from './offlineLibraryData31';
import { OFFLINE_LIBRARY_RAW_32 } from './offlineLibraryData32';
import { OFFLINE_LIBRARY_RAW_33 } from './offlineLibraryData33';
import { OFFLINE_LIBRARY_RAW_34 } from './offlineLibraryData34';
import { OFFLINE_LIBRARY_RAW_35 } from './offlineLibraryData35';
import { OFFLINE_LIBRARY_RAW_36 } from './offlineLibraryData36';
import { OFFLINE_LIBRARY_RAW_37 } from './offlineLibraryData37';
import { OFFLINE_LIBRARY_SAMPLE_RAW } from './offlineLibrarySample';

export interface OfflineLibSong {
  title: string;
  artist: string;
  album: string;
  year: string;
  label: string;
  category: LicenseCategory;
}

export interface OfflineMatch {
  entry: OfflineLibSong;
  category: LicenseCategory;
  label: string;
  exact: boolean;
  ambiguous: boolean;
}

const VALID_CATEGORIES: LicenseCategory[] = ['novex', 'ppl', 'verify', 'royalty_free', 'unknown'];

function parseRaw(raw: string): OfflineLibSong[] {
  const out: OfflineLibSong[] = [];
  for (const line of raw.split('\n')) {
    const parts = line.trim().split('|');
    if (parts.length < 6) continue;
    const [title, artist, album, year, label, cat] = parts;
    if (!title || !label) continue;
    const category = (VALID_CATEGORIES.includes(cat as LicenseCategory) ? cat : 'verify') as LicenseCategory;
    out.push({
      title: title.trim(),
      artist: artist.trim(),
      album: album.trim(),
      year: year.trim(),
      label: label.trim(),
      category,
    });
  }
  return out;
}

/** Curated offline song library: popular Indian songs from the 1960s to 2026 + regional party/wedding dance hits. */
export const OFFLINE_LIBRARY_SONGS: OfflineLibSong[] = parseRaw(
  `${OFFLINE_LIBRARY_RAW_1}
${OFFLINE_LIBRARY_RAW_2}
${OFFLINE_LIBRARY_RAW_3}
${OFFLINE_LIBRARY_RAW_4}
${OFFLINE_LIBRARY_RAW_5}
${OFFLINE_LIBRARY_RAW_6}
${OFFLINE_LIBRARY_RAW_7}
${OFFLINE_LIBRARY_RAW_8}
${OFFLINE_LIBRARY_RAW_9}
${OFFLINE_LIBRARY_RAW_10}
${OFFLINE_LIBRARY_RAW_11}
${OFFLINE_LIBRARY_RAW_12}
${OFFLINE_LIBRARY_RAW_13}
${OFFLINE_LIBRARY_RAW_14}
${OFFLINE_LIBRARY_RAW_15}
${OFFLINE_LIBRARY_RAW_16}
${OFFLINE_LIBRARY_RAW_17}
${OFFLINE_LIBRARY_RAW_18}
${OFFLINE_LIBRARY_RAW_19}
${OFFLINE_LIBRARY_RAW_20}
${OFFLINE_LIBRARY_RAW_21}
${OFFLINE_LIBRARY_RAW_22}
${OFFLINE_LIBRARY_RAW_23}
${OFFLINE_LIBRARY_RAW_24}
${OFFLINE_LIBRARY_RAW_25}
${OFFLINE_LIBRARY_RAW_26}
${OFFLINE_LIBRARY_RAW_27}
${OFFLINE_LIBRARY_RAW_28}
${OFFLINE_LIBRARY_RAW_29}
${OFFLINE_LIBRARY_RAW_30}
${OFFLINE_LIBRARY_RAW_31}
${OFFLINE_LIBRARY_RAW_32}
${OFFLINE_LIBRARY_RAW_33}
${OFFLINE_LIBRARY_RAW_34}
${OFFLINE_LIBRARY_RAW_35}
${OFFLINE_LIBRARY_RAW_36}
${OFFLINE_LIBRARY_RAW_37}
${OFFLINE_LIBRARY_SAMPLE_RAW}`
);

export const OFFLINE_LIBRARY_COUNT = OFFLINE_LIBRARY_SONGS.length;

const OFFLINE_LIBRARY_YEAR_LIST = OFFLINE_LIBRARY_SONGS.map((s) => s.year).filter((y) => /^\d{4}$/.test(y)).sort();
export const OFFLINE_LIBRARY_YEAR_RANGE = OFFLINE_LIBRARY_YEAR_LIST.length
  ? `${OFFLINE_LIBRARY_YEAR_LIST[0]}–${OFFLINE_LIBRARY_YEAR_LIST[OFFLINE_LIBRARY_YEAR_LIST.length - 1]}`
  : '';

const GENERIC_WORDS = new Set([
  'original',
  'motion',
  'picture',
  'soundtrack',
  'single',
  'from',
  'music',
  'the',
  'and',
  'with',
  'feat',
  'vol',
  'part',
  'version',
  'film',
  'ep',
]);

function normalizeText(text: string): string {
  return ` ${text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()} `;
}

function compact(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '');
}

function albumBase(album: string): string {
  return album.replace(/\s*[([].*$/, '').trim();
}

interface IndexedSong extends OfflineLibSong {
  normTitle: string;
  compactTitle: string;
  compactAlbum: string;
  compactArtist: string;
  boostTokens: string[];
}

const SONG_INDEX: IndexedSong[] = OFFLINE_LIBRARY_SONGS.map((entry) => {
  const baseAlbum = albumBase(entry.album);
  const tokens = [
    ...entry.artist.toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(' '),
    ...baseAlbum.toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(' '),
  ].filter((t) => t.length >= 4 && !GENERIC_WORDS.has(t));
  return {
    ...entry,
    normTitle: normalizeText(entry.title).trim(),
    compactTitle: compact(entry.title),
    compactAlbum: compact(baseAlbum),
    compactArtist: compact(entry.artist.split(/[,&/]/)[0] || entry.artist),
    boostTokens: Array.from(new Set(tokens)),
  };
}).filter((s) => s.compactTitle.length >= 5);

/**
 * Finds a song in the built-in offline library.
 * Matches title in metadata/file name, then uses artist/album words to pick the right version.
 * If the same title exists with different labels, returns a safe "verify" match.
 */
export function matchOfflineLibrary(
  titleNorm: string,
  songNorm: string,
  fullNorm: string
): OfflineMatch | undefined {
  if (!songNorm.trim()) return undefined;
  const songCompact = compact(songNorm);
  const fullCompact = compact(fullNorm);
  const fullNormText = ` ${fullNorm.trim()} `;

  let bestScore = -1;
  const candidates: Array<{
    entry: IndexedSong;
    score: number;
    exact: boolean;
  }> = [];

  for (const entry of SONG_INDEX) {
    const phrase = ` ${entry.normTitle} `;
    let base = 0;
    let exact = false;
    if (titleNorm.includes(phrase)) {
      base = 4;
      exact = true;
    } else if (songNorm.includes(phrase)) {
      base = 3;
      exact = true;
    } else if (entry.compactTitle.length >= 7 && songCompact.includes(entry.compactTitle)) {
      base = 2;
      exact = false;
    }
    if (base === 0) continue;

    let boost = 0;
    if (entry.compactAlbum.length >= 4 && fullCompact.includes(entry.compactAlbum)) {
      boost = 1.5;
    } else if (entry.compactArtist.length >= 4 && fullCompact.includes(entry.compactArtist)) {
      boost = 1;
    } else if (entry.boostTokens.some((t) => fullNormText.includes(` ${t} `))) {
      boost = 0.75;
    }

    const score = base + boost;
    if (score > bestScore) {
      bestScore = score;
      candidates.length = 0;
      candidates.push({ entry, score, exact });
    } else if (Math.abs(score - bestScore) < 0.01) {
      candidates.push({ entry, score, exact });
    }
  }

  if (candidates.length === 0) return undefined;

  const uniqueKeys = new Set(candidates.map((c) => `${c.entry.category}|${c.entry.label}`));
  if (uniqueKeys.size > 1) {
    return {
      entry: candidates[0].entry,
      category: 'verify',
      label: 'Multiple versions / labels exist — verify exact file',
      exact: false,
      ambiguous: true,
    };
  }

  const winner = candidates[0];
  return {
    entry: winner.entry,
    category: winner.entry.category,
    label: winner.entry.label,
    exact: winner.exact,
    ambiguous: false,
  };
}

/**
 * Offline lookup for the Live Checker and scan fallback.
 * Uses the bundled song library so verification works without internet.
 */
export function lookupOfflineLibrary(query: string): OnlineLookupResult | undefined {
  const qNorm = normalizeText(query);
  const match = matchOfflineLibrary(qNorm, qNorm, qNorm);
  if (!match) return undefined;
  const now = new Date().toISOString();
  if (match.ambiguous) {
    return {
      query: query.trim(),
      found: true,
      trackName: match.entry.title,
      copyright: match.label,
      source: 'offline-library',
      checkedAt: now,
    };
  }
  const { entry } = match;
  return {
    query: query.trim(),
    found: true,
    trackName: entry.title,
    artistName: entry.artist || undefined,
    albumName: entry.album || undefined,
    copyright: `${entry.year ? `℗ ${entry.year} ` : ''}${entry.label}`.trim(),
    releaseYear: entry.year || undefined,
    source: 'offline-library',
    checkedAt: now,
  };
}
