import {
  Download,
  ExternalLink,
  FileSpreadsheet,
  Globe,
  Loader2,
  Music2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { CategoryBadge } from '../components/CategoryBadge';
import { t } from '../i18n';
import { classifyOnlineResult, cleanCopyrightText, lookupTrackOnline } from '../lib/labelLookup';
import { SOUNDCLOUD_PROXY_URL, searchSoundCloudTracks, type SoundCloudTrack } from '../lib/soundcloud';
import { OFFLINE_LIBRARY_COUNT, OFFLINE_LIBRARY_YEAR_RANGE } from '../data/offlineLibrary';
import {
  downloadTextFile,
  exportLabelsToCsv,
  getSampleCsvTemplate,
  importLabelsFromText,
} from '../lib/storage';
import type { LabelEntry, Language, LicenseCategory, OnlineLookupResult } from '../types';

interface Props {
  lang: Language;
  allLabels: LabelEntry[];
  customLabels: LabelEntry[];
  onAddCustomLabel: (entry: LabelEntry) => void;
  onImportCustomLabels: (entries: LabelEntry[]) => void;
  onDeleteCustomLabel: (id: string) => void;
}

export function DatabasePage({
  lang,
  allLabels,
  customLabels,
  onAddCustomLabel,
  onImportCustomLabels,
  onDeleteCustomLabel,
}: Props) {
  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | LicenseCategory>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'builtin' | 'custom'>('all');
  const [showAdd, setShowAdd] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [newName, setNewName] = useState('');
  const [newCat, setNewCat] = useState<LicenseCategory>('novex');
  const [newType, setNewType] = useState<LabelEntry['type']>('label');
  const [newAliases, setNewAliases] = useState('');
  const [newNotes, setNewNotes] = useState('');

  // Live online song checker state
  const [liveQuery, setLiveQuery] = useState('');
  const [liveBusy, setLiveBusy] = useState(false);
  const [liveError, setLiveError] = useState('');
  const [liveResult, setLiveResult] = useState<{
    lookup: OnlineLookupResult;
    category: LicenseCategory;
    confidence: string;
    matchedBy: string;
  } | null>(null);
  const [scTracks, setScTracks] = useState<SoundCloudTrack[]>([]);
  const [scBusy, setScBusy] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleLiveCheck = async (e?: React.FormEvent, preset?: string) => {
    e?.preventDefault();
    const q = (preset ?? liveQuery).trim();
    if (!q) return;
    if (preset) setLiveQuery(preset);
    setLiveError('');
    setLiveBusy(true);
    try {
      const lookup = await lookupTrackOnline(q);
      const match = classifyOnlineResult(lookup, allLabels);
      setLiveResult({
        lookup,
        category: match.category,
        confidence: match.confidence,
        matchedBy: match.matchedBy,
      });
      setScTracks([]);
      if (SOUNDCLOUD_PROXY_URL && lookup.found) {
        setScBusy(true);
        void searchSoundCloudTracks(`${lookup.trackName || ''} ${lookup.artistName || ''}`.trim() || q).then(
          (tracks) => {
            setScTracks(tracks);
            setScBusy(false);
          }
        );
      }
    } catch (err) {
      setLiveError(
        err instanceof Error
          ? err.message
          : t(lang, 'Could not fetch online label. Check internet.', 'Online label check nahi ho paya — internet check karein.')
      );
    } finally {
      setLiveBusy(false);
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allLabels.filter((item) => {
      if (catFilter !== 'all' && item.category !== catFilter) return false;
      if (sourceFilter !== 'all' && item.source !== sourceFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.aliases.some((a) => a.toLowerCase().includes(q)) ||
        item.notesEn.toLowerCase().includes(q)
      );
    });
  }, [allLabels, query, catFilter, sourceFilter]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const aliases = newAliases
      .split(/[,;|]/)
      .map((s) => s.trim())
      .filter(Boolean);
    onAddCustomLabel({
      id: `custom-${Date.now()}`,
      name: newName.trim(),
      category: newCat,
      aliases: aliases.length > 0 ? aliases : [newName.trim().toLowerCase()],
      type: newType,
      notesEn: newNotes.trim() || 'Added custom rule',
      notesHi: newNotes.trim() || 'Custom rule add kiya gaya',
      source: 'custom',
    });
    setNewName('');
    setNewAliases('');
    setNewNotes('');
    setShowAdd(false);
    setNotice({
      type: 'ok',
      text: t(lang, 'Custom rule saved! Drive Sorter will use it first.', 'Custom rule save ho gaya! Sorter ab isse sabse pehle check karega.'),
    });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const { entries, error } = importLabelsFromText(text, file.name);
    if (error) {
      setNotice({ type: 'err', text: error });
    } else if (entries.length === 0) {
      setNotice({
        type: 'err',
        text: t(lang, 'No valid rows found in file.', 'File me koi valid entry nahi mili.'),
      });
    } else {
      onImportCustomLabels(entries);
      setNotice({
        type: 'ok',
        text: t(
          lang,
          `Imported ${entries.length} custom entries from ${file.name}!`,
          `${file.name} se ${entries.length} custom entries successfully add ho gayi!`
        ),
      });
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-white md:text-3xl">
            {t(lang, 'Label & Song Database', 'Music Labels & Song Database')}
          </h1>
          <p className="mt-1 text-sm text-[#D4A5B0]">
            {t(
              lang,
              'Search built-in Novex/PPL labels or upload your own CSV/JSON list for automatic sorting.',
              'Built-in Novex/PPL labels search karein ya apni latest CSV/JSON list upload karein.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-amber-400"
          >
            <Plus className="h-4 w-4" />
            {t(lang, 'Add Rule', 'Rule Jodein')}
          </button>

          <button
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25"
          >
            <Upload className="h-4 w-4" />
            {t(lang, 'Import CSV/JSON', 'CSV/JSON Upload')}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.json,text/csv,application/json"
            onChange={handleImportFile}
            className="hidden"
          />

          <button
            onClick={() =>
              downloadTextFile('surlicense_template.csv', getSampleCsvTemplate(), 'text/csv')
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#8B3A4A] bg-[#6B1F2A]/70 px-3 py-2 text-xs font-medium text-[#F5E6EA] hover:bg-[#7B2D3B]"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-300" />
            {t(lang, 'CSV Template', 'CSV Template')}
          </button>

          <button
            onClick={() =>
              downloadTextFile(
                `surlicense_labels_${new Date().toISOString().slice(0, 10)}.csv`,
                exportLabelsToCsv(allLabels),
                'text/csv'
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#8B3A4A] bg-[#6B1F2A]/70 px-3 py-2 text-xs font-medium text-[#F5E6EA] hover:bg-[#7B2D3B]"
          >
            <Download className="h-4 w-4" />
            {t(lang, 'Export', 'Export')}
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs font-medium ${
            notice.type === 'ok'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-200'
          }`}
        >
          <span>{notice.text}</span>
          <button onClick={() => setNotice(null)} className="opacity-70 hover:opacity-100">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Live Indian Song Licence Checker */}
      <section className="glass-card rounded-2xl border-emerald-500/30 bg-gradient-to-br from-emerald-950/30 via-[#121826] to-[#0F172A] p-4 md:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">
                {t(lang, 'Live Song Licence Checker (Any Indian Song)', 'Live Song Licence Checker (Koi bhi Indian Gaana)')}
              </h2>
              <p className="text-[11px] text-[#D4A5B0]">
                {t(
                  lang,
                  `Offline Song Library (${OFFLINE_LIBRARY_COUNT} songs, ${OFFLINE_LIBRARY_YEAR_RANGE}) — Bollywood, Tollywood, Punjabi & international pop hits (2000-2026) + Apple Music / iTunes India lookup!`,
                  `Offline Song Library (${OFFLINE_LIBRARY_COUNT} gaane, ${OFFLINE_LIBRARY_YEAR_RANGE}) — Bollywood, Punjabi, Marathi, Bhojpuri, Telugu, Tamil aur Kannada ke party/wedding dance hits + Apple/iTunes India lookup!`
                )}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
              {t(lang, `OFFLINE ${OFFLINE_LIBRARY_COUNT} SONGS`, `OFFLINE ${OFFLINE_LIBRARY_COUNT} GAANE`)}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
              <Globe className="h-3 w-3" />
              {t(lang, 'FREE • LIVE', 'FREE • LIVE')}
            </span>
          </div>
        </div>

        <form onSubmit={handleLiveCheck} className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={liveQuery}
            onChange={(e) => setLiveQuery(e.target.value)}
            placeholder={t(
              lang,
              'Type song & singer (e.g., Dilbar, Tauba Tauba, Chaiyya Chaiyya, Naatu Naatu, Lolly Pop Lageli)...',
              'Gaana aur singer ka naam likhein (jaise Dilbar, Tauba Tauba, Chaiyya Chaiyya, Naatu Naatu, 295)...'
            )}
            className="flex-1 rounded-xl border border-[#8B3A4A]/80 bg-[#3D1020]/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={liveBusy || !liveQuery.trim()}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-rose-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-emerald-500/20 hover:brightness-110 disabled:opacity-50"
          >
            {liveBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            {t(lang, 'Check Licence', 'Licence Check Karein')}
          </button>
        </form>

        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="text-[#B88A96]">{t(lang, 'Quick try:', 'Try karein:')}</span>
          {['Dilbar Neha Kakkar', 'Tauba Tauba', 'Chaiyya Chaiyya', 'Naatu Naatu', 'Apna Bana Le', 'Lolly Pop Lageli'].map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => handleLiveCheck(undefined, sample)}
              className="rounded-lg border border-[#8B3A4A]/70 bg-[#5C1A2E]/70 px-2 py-0.5 text-[#E8C9D2] transition hover:border-emerald-500/40 hover:text-white"
            >
              {sample}
            </button>
          ))}
        </div>

        {liveError && (
          <div className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            {liveError}
          </div>
        )}

        {liveResult && (
          <>
          <div className="mt-3 flex flex-col gap-3 rounded-xl border border-[#8B3A4A]/70 bg-[#3D1020]/75 p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              {liveResult.lookup.artworkUrl && (
                <img
                  src={liveResult.lookup.artworkUrl}
                  alt=""
                  className="h-14 w-14 shrink-0 rounded-lg object-cover ring-1 ring-slate-700"
                />
              )}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-sm font-bold text-white">
                    {liveResult.lookup.found
                      ? liveResult.lookup.trackName
                      : t(lang, 'Track not found', 'Gaana nahi mila')}
                  </span>
                  <CategoryBadge category={liveResult.category} lang={lang} full />
                  {liveResult.lookup.source === 'cache' && (
                    <span className="rounded bg-[#6B1F2A] px-1.5 py-0.5 text-[9px] font-semibold uppercase text-[#D4A5B0]">
                      Cached
                    </span>
                  )}
                </div>
                {liveResult.lookup.found && (
                  <>
                    <div className="mt-0.5 truncate text-xs text-[#E8C9D2]">
                      {liveResult.lookup.artistName}
                      {liveResult.lookup.albumName ? ` • ${liveResult.lookup.albumName}` : ''}
                      {liveResult.lookup.releaseYear ? ` (${liveResult.lookup.releaseYear})` : ''}
                    </div>
                    <div className="mt-1 text-xs font-semibold text-amber-300">
                      {liveResult.lookup.copyright || t(lang, 'No copyright label listed', 'Label info missing')}
                    </div>
                  </>
                )}
                <div className="mt-1 text-[11px] text-[#D4A5B0]">{liveResult.matchedBy}</div>
              </div>
            </div>

            {liveResult.lookup.found && (
              <div className="flex shrink-0 flex-wrap gap-2">
                {liveResult.lookup.copyright && (
                  <button
                    type="button"
                    onClick={() => {
                      const lbl = cleanCopyrightText(liveResult.lookup.copyright).replace(/^\d{4}\s+/, '').trim();
                      setNewName(lbl || liveResult.lookup.trackName || liveQuery);
                      setNewAliases(lbl.toLowerCase());
                      setNewCat(liveResult.category);
                      setNewType('label');
                      setNewNotes(`From Live Lookup: ${liveResult.lookup.copyright}`);
                      setShowAdd(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25"
                  >
                    <Plus className="h-3 w-3" />
                    {t(lang, 'Save Label Rule', 'Rule Save')}
                  </button>
                )}
                <a
                  href={`https://www.pplindia.org/songs`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/20"
                >
                  PPL <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href="https://www.novex.in"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/20"
                >
                  Novex <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href={`https://soundcloud.com/search?q=${encodeURIComponent(`${liveResult.lookup.trackName || liveQuery} ${liveResult.lookup.artistName || ''}`.trim())}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-orange-500/40 bg-orange-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-orange-200 hover:bg-orange-500/20"
                >
                  SoundCloud <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href={`https://www.beatport.com/search?q=${encodeURIComponent(`${liveResult.lookup.trackName || liveQuery} ${liveResult.lookup.artistName || ''}`.trim())}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/20"
                >
                  Beatport <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}
          </div>
          {SOUNDCLOUD_PROXY_URL && liveResult.lookup.found && (
            <div className="mt-3 rounded-xl border border-orange-500/30 bg-[#3D1020]/60 p-3.5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-orange-200">
                  <Music2 className="h-4 w-4" /> {t(lang, 'SoundCloud remixes & versions', 'SoundCloud remix aur versions')}
                </div>
                {scBusy && <Loader2 className="h-4 w-4 animate-spin text-orange-300" />}
              </div>
              {!scBusy && scTracks.length === 0 && (
                <p className="text-[11px] text-[#D4A5B0]">
                  {t(lang, 'No SoundCloud tracks found for this song.', 'Is gaane ke liye SoundCloud par kuch nahi mila.')}
                </p>
              )}
              <div className="flex flex-col gap-1.5">
                {scTracks.map((track) => (
                  <a
                    key={track.url}
                    href={track.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2.5 rounded-lg border border-[#8B3A4A]/50 bg-[#2A0B16]/60 p-2 hover:bg-[#4A1525]"
                  >
                    {track.artwork ? (
                      <img src={track.artwork} alt="" className="h-10 w-10 shrink-0 rounded-md object-cover" />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-orange-500/15 text-orange-300">
                        <Music2 className="h-4 w-4" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold text-white">{track.title}</div>
                      <div className="truncate text-[11px] text-[#D4A5B0]">
                        {track.artist}
                        {track.genre ? ` • ${track.genre}` : ''}
                        {track.playbackCount ? ` • ${track.playbackCount.toLocaleString()} plays` : ''}
                      </div>
                    </div>
                    <span className="shrink-0 text-[10px] font-semibold text-orange-200">
                      {Math.floor(track.duration / 60)}:{String(track.duration % 60).padStart(2, '0')}
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-orange-300" />
                  </a>
                ))}
              </div>
            </div>
          )}
          </>
        )}
      </section>

      {/* Search & Filters */}
      <div className="glass-card space-y-3 rounded-2xl p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#D4A5B0]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(
              lang,
              'Search label, song, or alias (e.g., Saregama, T-Series, YRF, Kesariya)...',
              'Label, gaana ya keyword search karein (jaise Saregama, T-Series, YRF, Tips)...'
            )}
            className="w-full rounded-xl border border-[#8B3A4A]/80 bg-[#3D1020]/70 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {(['all', 'novex', 'ppl', 'verify', 'royalty_free', 'unknown'] as const).map((cat) => (
              <button
                key={cat}
                onClick={() => setCatFilter(cat)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                  catFilter === cat
                    ? 'border-amber-500/60 bg-amber-500/20 text-white'
                    : 'border-[#8B3A4A]/70 bg-[#5C1A2E]/60 text-[#D4A5B0] hover:text-[#F5E6EA]'
                }`}
              >
                {cat === 'all'
                  ? t(lang, 'All', 'Sabhi')
                  : cat === 'royalty_free'
                    ? 'Royalty-Free'
                    : cat.charAt(0).toUpperCase() + cat.slice(1)}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value as 'all' | 'builtin' | 'custom')}
              className="rounded-lg border border-[#8B3A4A] bg-[#5C1A2E] px-2.5 py-1 text-xs text-[#F5E6EA] focus:outline-none"
            >
              <option value="all">{t(lang, `All (${allLabels.length})`, `Sabhi (${allLabels.length})`)}</option>
              <option value="builtin">{t(lang, 'Built-in', 'Built-in DB')}</option>
              <option value="custom">{t(lang, `Custom (${customLabels.length})`, `Custom (${customLabels.length})`)}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Add Custom Rule Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleAdd}
            className="glass-card relative w-full max-w-md space-y-4 rounded-2xl p-6"
          >
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-[#D4A5B0] hover:bg-[#6B1F2A] hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>

            <h2 className="text-lg font-bold text-white">
              {t(lang, 'Add Custom Label / Song Rule', 'Naya Custom Rule Jodein')}
            </h2>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#E8C9D2]">
                {t(lang, 'Label / Song / Artist Name *', 'Label / Gaana / Artist Naam *')}
              </label>
              <input
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., Punjabi Hits Music"
                className="w-full rounded-xl border border-[#8B3A4A] bg-[#3D1020] px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#E8C9D2]">
                  {t(lang, 'Licence Folder', 'Licence Folder')}
                </label>
                <select
                  value={newCat}
                  onChange={(e) => setNewCat(e.target.value as LicenseCategory)}
                  className="w-full rounded-xl border border-[#8B3A4A] bg-[#3D1020] px-3 py-2 text-sm text-white focus:outline-none"
                >
                  <option value="novex">Novex</option>
                  <option value="ppl">PPL India</option>
                  <option value="verify">Both / Verify</option>
                  <option value="royalty_free">Royalty-Free</option>
                  <option value="unknown">Unknown</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#E8C9D2]">
                  {t(lang, 'Rule Type', 'Type')}
                </label>
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as LabelEntry['type'])}
                  className="w-full rounded-xl border border-[#8B3A4A] bg-[#3D1020] px-3 py-2 text-sm text-white focus:outline-none"
                >
                  <option value="label">Label</option>
                  <option value="song">Song</option>
                  <option value="artist">Artist</option>
                  <option value="keyword">Keyword</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#E8C9D2]">
                {t(lang, 'Matching Keywords / Aliases (comma separated)', 'Matching Keywords (comma se alag karein)')}
              </label>
              <input
                value={newAliases}
                onChange={(e) => setNewAliases(e.target.value)}
                placeholder="e.g., phl, punjabi hits, phl records"
                className="w-full rounded-xl border border-[#8B3A4A] bg-[#3D1020] px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#E8C9D2]">
                {t(lang, 'Notes (optional)', 'Notes (optional)')}
              </label>
              <input
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder={t(lang, 'Verified on portal date...', 'Portal verification note...')}
                className="w-full rounded-xl border border-[#8B3A4A] bg-[#3D1020] px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-amber-500 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-400"
            >
              {t(lang, 'Save Rule', 'Rule Save Karein')}
            </button>
          </form>
        </div>
      )}

      {/* Results List */}
      <div className="grid gap-3 md:grid-cols-2">
        {filtered.map((item) => (
          <div key={item.id} className="glass-card flex flex-col justify-between rounded-2xl p-4">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-white">{item.name}</h3>
                    <span className="rounded bg-[#6B1F2A] px-1.5 py-0.5 text-[10px] font-medium uppercase text-[#D4A5B0]">
                      {item.type}
                    </span>
                    {item.region && (
                      <span className="rounded bg-[#6B1F2A]/60 px-1.5 py-0.5 text-[10px] font-medium text-rose-300/90">
                        {item.region}
                      </span>
                    )}
                    {item.source === 'custom' && (
                      <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                        Custom
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <CategoryBadge category={item.category} lang={lang} />
                  {item.source === 'custom' && (
                    <button
                      onClick={() => onDeleteCustomLabel(item.id)}
                      className="rounded-lg p-1 text-[#D4A5B0] hover:bg-rose-500/15 hover:text-rose-300"
                      title="Delete custom rule"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <p className="mt-2 text-xs leading-relaxed text-[#E8C9D2]">
                {t(lang, item.notesEn, item.notesHi)}
              </p>
            </div>

            <div className="mt-3 flex flex-wrap gap-1">
              {item.aliases.slice(0, 6).map((a) => (
                <span
                  key={a}
                  className="rounded-md border border-[#8B3A4A]/70 bg-[#5C1A2E]/70 px-1.5 py-0.5 text-[10px] text-[#D4A5B0]"
                >
                  {a}
                </span>
              ))}
              {item.aliases.length > 6 && (
                <span className="px-1.5 py-0.5 text-[10px] text-[#B88A96]">
                  +{item.aliases.length - 6} more
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {filtered.length === 0 && (
        <div className="glass-card rounded-2xl p-10 text-center text-sm text-[#D4A5B0]">
          {t(
            lang,
            'No matching labels or songs found. Add a custom rule or import a CSV!',
            'Koi label ya gaana nahi mila. Naya custom rule add karein ya CSV import karein!'
          )}
        </div>
      )}
    </div>
  );
}
