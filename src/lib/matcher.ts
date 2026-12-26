import type {
  AudioMetadata,
  LabelEntry,
  LicenseCategory,
  MatchConfidence,
} from '../types';
import { matchOfflineLibrary } from '../data/offlineLibrary';

export interface MatchResult {
  category: LicenseCategory;
  confidence: MatchConfidence;
  matchedBy: string;
  matchedTerm?: string;
}

function normalize(text: string): string {
  return ` ${text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()} `;
}

function compact(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '');
}

// Exact word-boundary matching to prevent false positives like "tips" inside "fingertips"
function containsTerm(haystackNorm: string, term: string): boolean {
  const t = term
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!t || t.length < 2) return false;
  return haystackNorm.includes(` ${t} `);
}

/**
 * Word-boundary match first. If that fails, also try a spaceless match for longer
 * terms so glued filenames like "TumHiHoRemix" or "SaregamaMusic" still match.
 */
function containsStrong(haystackNorm: string, term: string, minCompactLen: number): boolean {
  if (containsTerm(haystackNorm, term)) return true;
  const cTerm = compact(term);
  if (cTerm.length < minCompactLen) return false;
  // Match only at the start of a word so glued names like "SaregamaMusic" work
  // without false hits such as "Speed Records" matching "D Records".
  return haystackNorm
    .trim()
    .split(/\s+/)
    .some((word) => compact(word).startsWith(cTerm));
}

function buildSearchTerms(entry: LabelEntry): string[] {
  const set = new Set<string>();
  if (entry.name) set.add(entry.name);
  entry.aliases.forEach((a) => {
    if (a.trim()) set.add(a.trim());
  });
  return Array.from(set).sort((a, b) => b.length - a.length);
}

/**
 * Smart multi-layer classifier:
 * Priority 1: Custom user rules (CSV / manually added)
 * Priority 2: Embedded ID3 Publisher (TPUB) / Copyright (TCOP) tags
 * Priority 3: Royalty-free keyword flags
 * Priority 4: Built-in song mappings against title/artist/album/filename
 * Priority 5: Built-in label names in tags, filename or folder path
 * Priority 6: Remix / Mashup / Nonstop / Bootleg safety flag
 */
export function classifyTrack(
  fileName: string,
  relativePath: string,
  metadata: AudioMetadata,
  entries: LabelEntry[]
): MatchResult {
  const customEntries = entries.filter((e) => e.source === 'custom');
  const builtinLabels = entries.filter((e) => e.source === 'builtin' && e.type !== 'song' && e.type !== 'keyword');
  const builtinSongs = entries.filter((e) => e.source === 'builtin' && e.type === 'song');
  const builtinKeywords = entries.filter((e) => e.source === 'builtin' && e.type === 'keyword');

  const publisherNorm = normalize([metadata.publisher, metadata.copyright].filter(Boolean).join(' '));
  const fileStem = fileName.replace(/\.[^.]+$/, '');
  const titleNorm = normalize([metadata.title, fileStem].filter(Boolean).join(' '));
  // Song lookups also use artist + album so artist-only names and remix files still resolve.
  const songNorm = normalize(
    [metadata.title, metadata.artist, metadata.album, fileStem].filter(Boolean).join(' ')
  );
  const fullNorm = normalize(
    [
      metadata.publisher,
      metadata.copyright,
      metadata.title,
      metadata.artist,
      metadata.album,
      metadata.comment,
      relativePath,
      fileStem,
    ]
      .filter(Boolean)
      .join(' ')
  );

  // Layer 1: User Custom Rules (highest priority!)
  for (const entry of customEntries) {
    for (const term of buildSearchTerms(entry)) {
      if (publisherNorm.trim() && containsStrong(publisherNorm, term, 6)) {
        return {
          category: entry.category,
          confidence: 'high',
          matchedBy: `Custom Rule (ID3 Tag): ${entry.name}`,
          matchedTerm: term,
        };
      }
      if (containsStrong(fullNorm, term, 6)) {
        return {
          category: entry.category,
          confidence: 'high',
          matchedBy: `Custom Rule: ${entry.name}`,
          matchedTerm: term,
        };
      }
    }
  }

  // Layer 2: ID3 Publisher / Copyright tags matched against built-in labels
  if (publisherNorm.trim()) {
    for (const entry of builtinLabels) {
      for (const term of buildSearchTerms(entry)) {
        if (containsStrong(publisherNorm, term, 6)) {
          return {
            category: entry.category,
            confidence: entry.category === 'verify' ? 'medium' : 'high',
            matchedBy: `ID3 Publisher/Copyright → ${entry.name}`,
            matchedTerm: term,
          };
        }
      }
    }
  }

  // Layer 3: Keyword flags for Royalty-Free (warn user even if a label name appears later!)
  for (const entry of builtinKeywords) {
    if (entry.category === 'royalty_free') {
      for (const term of buildSearchTerms(entry)) {
        if (containsStrong(fullNorm, term, 7)) {
          return {
            category: 'royalty_free',
            confidence: 'high',
            matchedBy: `Metadata/Name → ${entry.name}`,
            matchedTerm: term,
          };
        }
      }
    }
  }

  // Layer 4: Built-in Song title database match
  for (const entry of builtinSongs) {
    for (const term of buildSearchTerms(entry)) {
      const exact = containsTerm(titleNorm, term) || containsTerm(songNorm, term);
      const fuzzy = !exact && containsStrong(songNorm, term, 6);
      if (exact || fuzzy) {
        return {
          category: entry.category,
          confidence: entry.category === 'unknown' ? 'low' : exact ? 'high' : 'medium',
          matchedBy: `Song DB → ${entry.name}${fuzzy ? ' (name variant)' : ''}`,
          matchedTerm: term,
        };
      }
    }
  }

  // Layer 4b: Bundled Offline Song Library (1960s–2026 songs for offline verification)
  const offlineMatch = matchOfflineLibrary(titleNorm, songNorm, fullNorm);
  if (offlineMatch) {
    return {
      category: offlineMatch.category,
      confidence: offlineMatch.category === 'verify' ? 'medium' : offlineMatch.exact ? 'high' : 'medium',
      matchedBy: offlineMatch.ambiguous
        ? `Offline Song Library → "${offlineMatch.entry.title}" has multiple versions — verify exact file`
        : `Offline Song Library → ${offlineMatch.entry.title}${offlineMatch.entry.year ? ` (${offlineMatch.entry.year})` : ''} · ${offlineMatch.label}`,
      matchedTerm: offlineMatch.entry.title,
    };
  }

  // Layer 5: Built-in Label names in filename / album / comment / folder path
  for (const entry of builtinLabels) {
    for (const term of buildSearchTerms(entry)) {
      if (containsStrong(fullNorm, term, 7)) {
        return {
          category: entry.category,
          confidence: 'medium',
          matchedBy: `Label in File/Tag → ${entry.name}`,
          matchedTerm: term,
        };
      }
    }
  }

  // Layer 6: Remix / Mashup / Nonstop / Bootleg safety flag (needs dual-licence review!)
  for (const entry of builtinKeywords) {
    if (entry.category === 'verify') {
      for (const term of buildSearchTerms(entry)) {
        if (containsStrong(fullNorm, term, 5)) {
          return {
            category: 'verify',
            confidence: 'medium',
            matchedBy: `Mixed Set Alert → ${entry.name}`,
            matchedTerm: term,
          };
        }
      }
    }
  }

  // Remix / DJ Mix fallback flags (even if label DB has no keyword entry)
  const REMIX_FLAG_TERMS = [
    'remix',
    'remixed',
    're mix',
    're-mix',
    'dj remix',
    'extended mix',
    'dj edit',
    'club edit',
    'party mix',
    'trap mix',
    'lofi mix',
    'mix',
    'edit',
  ];
  for (const term of REMIX_FLAG_TERMS) {
    if (containsStrong(fullNorm, term, 5)) {
      return {
        category: 'verify',
        confidence: 'medium',
        matchedBy: 'Remix / Mix Alert → Remix or DJ Mix detected, check original song label',
        matchedTerm: term,
      };
    }
  }

  return {
    category: 'unknown',
    confidence: 'low',
    matchedBy: 'No matching label or tag found',
  };
}
