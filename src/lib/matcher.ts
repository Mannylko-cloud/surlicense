import type {
  AudioMetadata,
  LabelEntry,
  LicenseCategory,
  MatchConfidence,
} from '../types';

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

function containsTerm(haystackNorm: string, term: string): boolean {
  const t = term
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!t || t.length < 2) return false;
  // Exact word-boundary matching to prevent false positives like "tips" inside "fingertips"
  return haystackNorm.includes(` ${t} `);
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
 * Priority 3: Built-in song mappings against title/filename
 * Priority 4: Built-in label/keyword matches in comment/album/filename/folder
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
  const titleNorm = normalize([metadata.title, fileName.replace(/\.[^.]+$/, '')].filter(Boolean).join(' '));
  const fullNorm = normalize(
    [
      metadata.publisher,
      metadata.copyright,
      metadata.title,
      metadata.artist,
      metadata.album,
      metadata.comment,
      relativePath,
      fileName.replace(/\.[^.]+$/, ''),
    ]
      .filter(Boolean)
      .join(' ')
  );

  // Layer 1: User Custom Rules (highest priority!)
  for (const entry of customEntries) {
    for (const term of buildSearchTerms(entry)) {
      if (publisherNorm.trim() && containsTerm(publisherNorm, term)) {
        return {
          category: entry.category,
          confidence: 'high',
          matchedBy: `Custom Rule (ID3 Tag): ${entry.name}`,
          matchedTerm: term,
        };
      }
      if (containsTerm(fullNorm, term)) {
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
        if (containsTerm(publisherNorm, term)) {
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

  // Layer 3: Keyword flags for Mashups / Royalty-Free (warn user even if a label name appears later!)
  for (const entry of builtinKeywords) {
    if (entry.category === 'royalty_free') {
      for (const term of buildSearchTerms(entry)) {
        if (containsTerm(fullNorm, term)) {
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
      if (containsTerm(titleNorm, term)) {
        return {
          category: entry.category,
          confidence: entry.category === 'unknown' ? 'low' : 'high',
          matchedBy: `Song DB → ${entry.name}`,
          matchedTerm: term,
        };
      }
    }
  }

  // Layer 5: Built-in Label names in filename / album / comment / folder path
  for (const entry of builtinLabels) {
    for (const term of buildSearchTerms(entry)) {
      if (containsTerm(fullNorm, term)) {
        return {
          category: entry.category,
          confidence: entry.category === 'verify' ? 'medium' : 'medium',
          matchedBy: `Label in File/Tag → ${entry.name}`,
          matchedTerm: term,
        };
      }
    }
  }

  // Layer 6: Mashup / Nonstop / Bootleg safety flag (needs dual-license review!)
  for (const entry of builtinKeywords) {
    if (entry.category === 'verify') {
      for (const term of buildSearchTerms(entry)) {
        if (containsTerm(fullNorm, term)) {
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

  return {
    category: 'unknown',
    confidence: 'low',
    matchedBy: 'No matching label or tag found',
  };
}
