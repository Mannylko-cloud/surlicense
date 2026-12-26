import type {
  AppSettings,
  LabelEntry,
  LicenseCategory,
  ScanHistoryEntry,
  UndoRecord,
} from '../types';
import { BUILTIN_LABELS } from '../data/labels';
import { CATEGORY_META } from '../i18n';

const KEYS = {
  settings: 'surlicense_settings_v1',
  customLabels: 'surlicense_custom_labels_v1',
  history: 'surlicense_history_v1',
  undo: 'surlicense_undo_v1',
};

export const DEFAULT_SETTINGS: AppSettings = {
  language: 'en',
  googleClientId: '',
  folderNames: {
    novex: CATEGORY_META.novex.defaultFolder,
    ppl: CATEGORY_META.ppl.defaultFolder,
    verify: CATEGORY_META.verify.defaultFolder,
    royalty_free: CATEGORY_META.royalty_free.defaultFolder,
    unknown: CATEGORY_META.unknown.defaultFolder,
  },
  defaultAction: 'copy',
  includeSubfolders: true,
  autoReverify: true,
};

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(KEYS.settings);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      folderNames: {
        ...DEFAULT_SETTINGS.folderNames,
        ...(parsed.folderNames || {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  localStorage.setItem(KEYS.settings, JSON.stringify(settings));
}

export function loadCustomLabels(): LabelEntry[] {
  try {
    const raw = localStorage.getItem(KEYS.customLabels);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomLabels(items: LabelEntry[]): void {
  localStorage.setItem(KEYS.customLabels, JSON.stringify(items));
}

export function getAllLabels(customLabels: LabelEntry[]): LabelEntry[] {
  return [...customLabels, ...BUILTIN_LABELS];
}

export function loadScanHistory(): ScanHistoryEntry[] {
  try {
    const raw = localStorage.getItem(KEYS.history);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function appendScanHistory(entry: ScanHistoryEntry): ScanHistoryEntry[] {
  const next = [entry, ...loadScanHistory()].slice(0, 20);
  localStorage.setItem(KEYS.history, JSON.stringify(next));
  return next;
}

export function loadUndoRecords(): UndoRecord[] {
  try {
    const raw = localStorage.getItem(KEYS.undo);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveUndoRecords(records: UndoRecord[]): void {
  localStorage.setItem(KEYS.undo, JSON.stringify(records.slice(0, 10)));
}

function normalizeCategory(raw: string): LicenseCategory {
  const v = raw.trim().toLowerCase();
  if (v.includes('novex')) return 'novex';
  if (v.includes('ppl')) return 'ppl';
  if (v.includes('both') || v.includes('verify') || v.includes('mix')) return 'verify';
  if (v.includes('free') || v.includes('royalty') || v.includes('ncs') || v.includes('safe')) return 'royalty_free';
  return 'unknown';
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export function importLabelsFromText(content: string, fileName: string): { entries: LabelEntry[]; error?: string } {
  try {
    const trimmed = content.trim();
    if (fileName.toLowerCase().endsWith('.json') || trimmed.startsWith('[') || trimmed.startsWith('{')) {
      const parsed = JSON.parse(trimmed);
      const list = Array.isArray(parsed) ? parsed : parsed.entries || parsed.labels || [];
      if (!Array.isArray(list)) return { entries: [], error: 'Invalid JSON structure. Expected an array.' };

      const entries: LabelEntry[] = list
        .filter((item: Record<string, unknown>) => item && typeof item.name === 'string')
        .map((item: Record<string, unknown>, idx: number) => ({
          id: `custom-${Date.now()}-${idx}`,
          name: String(item.name).trim(),
          category: normalizeCategory(String(item.category || 'unknown')),
          aliases: Array.isArray(item.aliases)
            ? item.aliases.map((a) => String(a).trim()).filter(Boolean)
            : typeof item.aliases === 'string'
              ? item.aliases.split(/[;|]/).map((a) => a.trim()).filter(Boolean)
              : [String(item.name).trim().toLowerCase()],
          type: (['label', 'sublabel', 'song', 'artist', 'keyword'].includes(String(item.type))
            ? String(item.type)
            : 'label') as LabelEntry['type'],
          notesEn: String(item.notesEn || item.notes || 'Imported custom rule'),
          notesHi: String(item.notesHi || item.notes || 'Imported custom rule'),
          source: 'custom' as const,
        }));
      return { entries };
    }

    // CSV format: name,category,aliases,type,notes
    const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length === 0) return { entries: [], error: 'CSV file is empty.' };

    const first = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
    const hasHeader = first.some((h) => h.includes('name') || h.includes('label') || h.includes('category') || h.includes('license') || h.includes('licence'));
    const startIdx = hasHeader ? 1 : 0;

    const entries: LabelEntry[] = [];
    for (let i = startIdx; i < lines.length; i++) {
      const cols = parseCsvLine(lines[i]);
      if (!cols[0]) continue;
      const name = cols[0];
      const category = normalizeCategory(cols[1] || 'unknown');
      const aliases = cols[2]
        ? cols[2].split(/[;|]/).map((s) => s.trim()).filter(Boolean)
        : [name.toLowerCase()];
      const rawType = (cols[3] || 'label').toLowerCase();
      const type = (['label', 'sublabel', 'song', 'artist', 'keyword'].includes(rawType)
        ? rawType
        : 'label') as LabelEntry['type'];
      const note = cols[4] || 'Imported from CSV';
      entries.push({
        id: `custom-csv-${Date.now()}-${i}`,
        name,
        category,
        aliases,
        type,
        notesEn: note,
        notesHi: note,
        source: 'custom',
      });
    }
    return { entries };
  } catch (err) {
    return { entries: [], error: err instanceof Error ? err.message : 'Failed to parse file.' };
  }
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function getSampleCsvTemplate(): string {
  return [
    'name,category,aliases,type,notes',
    'My Custom Label,novex,custom label;my label,label,Verified via Novex portal',
    'Punjabi Hits Label,ppl,punjabi hits;phl,label,Verified via PPL portal',
    'Special Wedding Track,royalty_free,special wedding track,song,Licensed from Artlist',
    'Mixed DJ Set,verify,dj set 2026,keyword,Contains both PPL & Novex songs',
  ].join('\n');
}

export function exportLabelsToCsv(entries: LabelEntry[]): string {
  const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
  const rows = ['name,category,aliases,type,source,notes'];
  for (const e of entries) {
    rows.push(
      [esc(e.name), esc(e.category), esc(e.aliases.join('; ')), esc(e.type), esc(e.source), esc(e.notesEn)].join(',')
    );
  }
  return rows.join('\n');
}
