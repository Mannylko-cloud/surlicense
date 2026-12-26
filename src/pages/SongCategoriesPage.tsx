import { ChevronDown, CircleCheck, Clock, HelpCircle, Music2, Search, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CategoryBadge } from '../components/CategoryBadge';
import { OFFLINE_LIBRARY_SONGS, type OfflineLibSong } from '../data/offlineLibrary';
import { CATEGORY_META, t } from '../i18n';
import type { FolderNames, Language, LicenseCategory } from '../types';

interface Props {
  lang: Language;
  folderNames: FolderNames;
}

const CATEGORY_ORDER: LicenseCategory[] = ['novex', 'ppl', 'verify', 'royalty_free', 'unknown'];

const SECTION_STYLE: Record<
  LicenseCategory,
  {
    icon: typeof ShieldCheck;
    iconBox: string;
    countChip: string;
    listBorder: string;
    titleEn: string;
    titleHi: string;
    descEn: string;
    descHi: string;
  }
> = {
  novex: {
    icon: ShieldCheck,
    iconBox: 'bg-amber-500/15 text-amber-300',
    countChip: 'bg-amber-500/15 text-amber-300',
    listBorder: 'border-l-amber-400/60',
    titleEn: 'Novex (Performance Rights)',
    titleHi: 'Novex (Performance Rights)',
    descEn: 'Saregama, Zee Music, YRF, Tips, Shemaroo, Veena Music',
    descHi: 'Saregama, Zee Music, YRF, Tips, Shemaroo, Veena Music',
  },
  ppl: {
    icon: CircleCheck,
    iconBox: 'bg-rose-500/15 text-rose-300',
    countChip: 'bg-rose-500/15 text-rose-300',
    listBorder: 'border-l-rose-400/60',
    titleEn: 'PPL (Sound Recording Rights)',
    titleHi: 'PPL (Sound Recording Rights)',
    descEn: 'T-Series, Sony Music, Universal, Warner, Times Music, Speed Records',
    descHi: 'T-Series, Sony Music, Universal, Warner, Times Music, Speed Records',
  },
  verify: {
    icon: Clock,
    iconBox: 'bg-purple-500/15 text-purple-300',
    countChip: 'bg-purple-500/15 text-purple-300',
    listBorder: 'border-l-purple-400/60',
    titleEn: 'Verify (IPRS / Mixed)',
    titleHi: 'Verify (IPRS / Mixed)',
    descEn: 'Lyrics & composition rights or mixed labels — confirm before play',
    descHi: 'Lyrics aur composition rights ya mixed labels — play se pehle confirm karein',
  },
  royalty_free: {
    icon: Music2,
    iconBox: 'bg-emerald-500/15 text-emerald-300',
    countChip: 'bg-emerald-500/15 text-emerald-300',
    listBorder: 'border-l-emerald-400/60',
    titleEn: 'Royalty-Free',
    titleHi: 'Royalty-Free',
    descEn: 'CC0 / licence-free tracks — play without a licence fee',
    descHi: 'CC0 / licence-free tracks — bina licence fee ke play karein',
  },
  unknown: {
    icon: HelpCircle,
    iconBox: 'bg-[#8B3A4A]/20 text-[#E8C9D2]',
    countChip: 'bg-[#8B3A4A]/20 text-[#E8C9D2]',
    listBorder: 'border-l-[#9B4A5A]/60',
    titleEn: 'Unknown / No Match',
    titleHi: 'Unknown / No Match',
    descEn: 'No label found — check manually or run online lookup',
    descHi: 'Label nahi mila — manually check karein ya online lookup karein',
  },
};

const INITIAL_VISIBLE = 20;

function scrollToCategory(cat: LicenseCategory) {
  const el = document.getElementById(`cat-${cat}`);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export function SongCategoriesPage({ lang, folderNames }: Props) {
  const [search, setSearch] = useState('');
  const [catSearch, setCatSearch] = useState<Partial<Record<LicenseCategory, string>>>({});
  const [expanded, setExpanded] = useState<Partial<Record<LicenseCategory, boolean>>>({});

  const grouped = useMemo(() => {
    const map: Record<LicenseCategory, OfflineLibSong[]> = {
      novex: [],
      ppl: [],
      verify: [],
      royalty_free: [],
      unknown: [],
    };
    const q = search.trim().toLowerCase();
    for (const song of OFFLINE_LIBRARY_SONGS) {
      if (q) {
        const hay = `${song.title} ${song.artist} ${song.album} ${song.label}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      map[song.category].push(song);
    }
    return map;
  }, [search]);

  const totalShown = CATEGORY_ORDER.reduce((sum, cat) => sum + grouped[cat].length, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-white md:text-3xl">
          {t(lang, 'Song Categories', 'Song Categories')}
        </h1>
        <p className="mt-1 text-sm text-[#D4A5B0]">
          {t(
            lang,
            'Every licence category has its own section. See at a glance which song belongs to which licence — Novex, PPL, Verify, Royalty-Free and Unknown.',
            'Har licence category alag section me hai. Ek nazar me dekhein kaunsa gaana kis licence me aata hai — Novex, PPL, Verify, Royalty-Free aur Unknown.'
          )}
        </p>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#B88A96]" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t(lang, 'Search song, artist or label...', 'Gaana, artist ya label search karein...')}
          className="w-full rounded-xl border border-[#8B3A4A] bg-[#5C1A2E]/70 py-2.5 pl-10 pr-4 text-sm text-white placeholder-[#B88A96] focus:border-amber-500 focus:outline-none"
        />
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {CATEGORY_ORDER.map((cat) => {
          const meta = CATEGORY_META[cat];
          const count = grouped[cat].length;
          const style = SECTION_STYLE[cat];
          return (
            <button
              key={cat}
              onClick={() => scrollToCategory(cat)}
              className="rounded-2xl border border-[#7B2D3B] bg-gradient-to-b from-[#6B1F2A] to-[#3D1020] px-4 py-3.5 text-left transition hover:-translate-y-0.5 hover:border-[#9B4A5A]"
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#D4A5B0]">
                <span className={`h-2 w-2 rounded-sm ${meta.dotClass}`} />
                {t(lang, meta.shortEn, meta.shortHi)}
              </div>
              <div className="mt-1.5 text-2xl font-extrabold leading-none text-white">{count}</div>
              <div className="mt-1.5 text-[11px] text-[#B88A96]">
                {t(lang, count === 1 ? 'song' : 'songs', `${count} gaane`)}
              </div>
              <div className={`mt-1 text-[10px] font-medium ${style.countChip} inline-block rounded-md px-1.5 py-0.5`}>
                {t(lang, 'tap to open', 'section kholein')}
              </div>
            </button>
          );
        })}
      </div>

      {totalShown === 0 && (
        <div className="rounded-2xl border border-[#7B2D3B] bg-[#5C1A2E]/60 p-8 text-center text-sm text-[#D4A5B0]">
          {t(lang, 'No song matches your search.', 'Aapke search se koi gaana match nahi hua.')}
        </div>
      )}

      {/* Category sections */}
      {CATEGORY_ORDER.map((cat) => {
        const allSongs = grouped[cat];
        const sectionQuery = (catSearch[cat] || '').trim().toLowerCase();
        const songs = sectionQuery
          ? allSongs.filter((song) =>
              `${song.title} ${song.artist} ${song.album} ${song.year} ${song.label}`
                .toLowerCase()
                .includes(sectionQuery)
            )
          : allSongs;
        const style = SECTION_STYLE[cat];
        const Icon = style.icon;
        const showAll = Boolean(expanded[cat]);
        const visibleSongs = showAll ? songs : songs.slice(0, INITIAL_VISIBLE);
        return (
          <section key={cat} id={`cat-${cat}`} className="scroll-mt-4">
            <div className="mb-2 flex items-center gap-3">
              <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${style.iconBox}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-base font-extrabold text-white md:text-lg">
                  {t(lang, style.titleEn, style.titleHi)}
                </div>
                <div className="mt-0.5 text-xs text-[#D4A5B0]">{t(lang, style.descEn, style.descHi)}</div>
              </div>
              <span
                className={`ml-auto shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ${style.countChip}`}
              >
                {t(lang, `${songs.length} songs`, `${songs.length} gaane`)}
              </span>
            </div>

            <div className="mb-2 ml-[52px] font-mono text-[11px] text-[#B88A96]">
              Folder: /{folderNames[cat]}/
            </div>

            <div className="relative mb-2 ml-[52px] max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#B88A96]" />
              <input
                value={catSearch[cat] || ''}
                onChange={(e) => setCatSearch((prev) => ({ ...prev, [cat]: e.target.value }))}
                placeholder={t(
                  lang,
                  'Search in this category...',
                  'Is category me search karein...'
                )}
                className="w-full rounded-lg border border-[#8B3A4A]/80 bg-[#3D1020]/70 py-2 pl-9 pr-3 text-xs text-white placeholder-[#B88A96] focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div
              className={`overflow-hidden rounded-2xl border border-[#7B2D3B] border-l-[3px] bg-[#5C1A2E]/50 ${style.listBorder}`}
            >
              {songs.length === 0 && (
                <div className="px-4 py-5 text-sm text-[#D4A5B0]">
                  {sectionQuery
                    ? t(
                        lang,
                        'No song in this category matches your search.',
                        'Is category me aapke search se koi gaana match nahi hua.'
                      )
                    : t(
                        lang,
                        'No songs in this category in the offline library yet.',
                        'Offline library me abhi is category ke gaane nahi hain.'
                      )}
                </div>
              )}
              {visibleSongs.map((song, idx) => (
                <div
                  key={`${song.title}-${song.artist}-${idx}`}
                  className="grid grid-cols-[26px_1fr] items-center gap-x-3 gap-y-1.5 border-t border-[#7B2D3B]/70 px-4 py-3 text-sm first:border-t-0 md:grid-cols-[28px_1fr_170px_120px]"
                >
                  <span className="text-xs tabular-nums text-[#B88A96]">{idx + 1}</span>
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-[#FDF2F8]">{song.title}</div>
                    <div className="mt-0.5 truncate text-[11.5px] text-[#B88A96]">
                      {[song.artist, song.album, song.year].filter(Boolean).join(' • ') || '—'}
                    </div>
                  </div>
                  <div className="col-start-2 md:col-start-auto">
                    <span className="inline-block max-w-full truncate whitespace-nowrap rounded-lg border border-[#8B3A4A]/70 bg-[#6B1F2A]/60 px-2.5 py-1 text-[11.5px] font-medium text-[#E8C9D2]">
                      {song.label || 'No label'}
                    </span>
                  </div>
                  <div className="col-start-2 md:col-start-auto">
                    <CategoryBadge category={cat} lang={lang} />
                  </div>
                </div>
              ))}

              {!showAll && songs.length > INITIAL_VISIBLE && (
                <button
                  onClick={() => setExpanded((prev) => ({ ...prev, [cat]: true }))}
                  className="flex w-full items-center justify-center gap-1.5 border-t border-[#7B2D3B]/70 bg-[#5C1A2E]/60 px-4 py-3 text-xs font-semibold text-amber-300 hover:bg-[#6B1F2A]/70"
                >
                  <ChevronDown className="h-3.5 w-3.5" />
                  {t(
                    lang,
                    `Show all ${songs.length} songs (+${songs.length - INITIAL_VISIBLE})`,
                    `Sabhi ${songs.length} gaane dikhayein (+${songs.length - INITIAL_VISIBLE})`
                  )}
                </button>
              )}
            </div>
          </section>
        );
      })}

      <p className="border-t border-[#7B2D3B] pt-4 text-xs leading-relaxed text-[#B88A96]">
        {t(
          lang,
          'List is from the offline song library. Song counts change with the search box. Each section shows the folder name used by the sorter.',
          'Ye list offline song library se hai. Search karne par song count badal jaata hai. Har section me sorter ka folder naam dikhaya gaya hai.'
        )}
      </p>
    </div>
  );
}
