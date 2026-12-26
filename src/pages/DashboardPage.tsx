import {
  ArrowRight,
  BookOpen,
  Cloud,
  Database,
  FolderOpen,
  FolderSync,
  History,
  Mic,
  Music,
  Music2,
  ScanLine,
  ShieldAlert,
} from 'lucide-react';
import { DownloadSection } from '../components/DownloadSection';
import { OFFLINE_LIBRARY_SONGS } from '../data/offlineLibrary';
import type { LabelEntry, Language, NavTab, ScanHistoryEntry, SorterMode } from '../types';

interface Props {
  lang: Language;
  labels: LabelEntry[];
  history: ScanHistoryEntry[];
  onNavigate: (tab: NavTab) => void;
  onStartSorter: (mode: SorterMode) => void;
  onOpenInstall: () => void;
  isStandalone: boolean;
}

const CATEGORY_CARDS = [
  {
    key: 'novex',
    name: 'Novex',
    sub: 'Performance rights',
    dot: 'bg-amber-400',
    box: 'from-amber-500/30 via-[#6B1F2A] to-[#3D1020]',
    border: 'border-amber-500/35',
  },
  {
    key: 'ppl',
    name: 'PPL',
    sub: 'Sound recording',
    dot: 'bg-sky-400',
    box: 'from-rose-500/30 via-[#6B1F2A] to-[#3D1020]',
    border: 'border-rose-500/35',
  },
  {
    key: 'verify',
    name: 'Verify',
    sub: 'IPRS / mixed',
    dot: 'bg-purple-400',
    box: 'from-purple-500/30 via-[#6B1F2A] to-[#3D1020]',
    border: 'border-purple-500/35',
  },
  {
    key: 'royalty_free',
    name: 'Royalty-Free',
    sub: 'No licence fee',
    dot: 'bg-emerald-400',
    box: 'from-emerald-500/30 via-[#6B1F2A] to-[#3D1020]',
    border: 'border-emerald-500/35',
  },
] as const;

const TOOL_CARDS: Array<{
  title: string;
  sub: string;
  icon: typeof FolderOpen;
  box: string;
  iconColor: string;
  mode?: SorterMode;
  tab?: NavTab;
}> = [
  { title: 'Local Folder', sub: 'Scan & sort files', icon: FolderOpen, box: 'from-amber-500/25 to-[#5C1A2E]', iconColor: 'text-amber-300', mode: 'local' },
  { title: 'Google Drive', sub: 'Sort in Drive', icon: Cloud, box: 'from-sky-500/25 to-[#5C1A2E]', iconColor: 'text-sky-300', mode: 'gdrive' },
  { title: 'Try Demo', sub: 'Sample songs', icon: FolderSync, box: 'from-rose-500/25 to-[#5C1A2E]', iconColor: 'text-rose-300', mode: 'demo' },
  { title: 'Licence Guide', sub: 'Rules & FAQs', icon: BookOpen, box: 'from-amber-500/25 to-[#5C1A2E]', iconColor: 'text-amber-300', tab: 'guide' },
  { title: 'Label DB', sub: 'Add your labels', icon: Database, box: 'from-rose-500/25 to-[#5C1A2E]', iconColor: 'text-rose-300', tab: 'database' },
  { title: 'Analyse', sub: 'Photo & lookup', icon: ScanLine, box: 'from-emerald-500/25 to-[#5C1A2E]', iconColor: 'text-emerald-300', tab: 'analyse' },
  { title: 'BPM & Key', sub: 'Track details', icon: Music, box: 'from-purple-500/25 to-[#5C1A2E]', iconColor: 'text-purple-300', tab: 'bpm' },
  { title: 'Live BPM', sub: 'Mic tempo', icon: Mic, box: 'from-amber-500/25 to-[#5C1A2E]', iconColor: 'text-amber-300', tab: 'livebpm' },
];

export function DashboardPage({
  history,
  onNavigate,
  onStartSorter,
  onOpenInstall,
}: Props) {
  const counts: Record<string, number> = {};
  for (const song of OFFLINE_LIBRARY_SONGS) {
    counts[song.category] = (counts[song.category] || 0) + 1;
  }

  return (
    <div className="space-y-7">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-amber-500/25 bg-gradient-to-br from-[#6B1F2A] via-[#5C1A2E] to-[#3D1020] p-5 shadow-2xl md:p-7">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-amber-500/15 blur-3xl" />
        <div className="relative space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
            <Music2 className="h-3.5 w-3.5" />
            Novex &amp; PPL Licence Suite
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white md:text-4xl">
            Separate Novex &amp; PPL songs automatically.
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-[#E8C9D2] md:text-base">
            Check any song&apos;s licence, sort your folders, and find BPM &amp; key — all offline.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <button
              onClick={() => onStartSorter('local')}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-amber-500/25 transition hover:brightness-110"
            >
              <FolderOpen className="h-4 w-4" />
              Scan Local Folder
            </button>
            <button
              onClick={() => onStartSorter('demo')}
              className="inline-flex items-center gap-2 rounded-xl border border-[#8B3A4A] bg-[#6B1F2A]/70 px-4 py-2.5 text-sm font-semibold text-[#F5E6EA] transition hover:bg-[#7B2D3B]"
            >
              <FolderSync className="h-4 w-4 text-amber-300" />
              Try Demo
            </button>
          </div>
        </div>
      </section>

      {/* Song Categories row */}
      <section>
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-white">Song Categories</h2>
            <p className="mt-1 text-sm text-[#D4A5B0]">Tap a category to see its songs.</p>
          </div>
          <button
            onClick={() => onNavigate('categories')}
            className="shrink-0 text-sm font-semibold text-amber-300 hover:text-amber-200"
          >
            See all
          </button>
        </div>
        <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-4 md:overflow-visible md:px-0">
          {CATEGORY_CARDS.map((cat) => (
            <button
              key={cat.key}
              onClick={() => onNavigate('categories')}
              className={`flex w-[168px] shrink-0 snap-start flex-col justify-between rounded-2xl border bg-gradient-to-br p-4 text-left transition hover:-translate-y-0.5 md:w-auto ${cat.border} ${cat.box}`}
            >
              <div>
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <span className={`h-2.5 w-2.5 rounded-full ${cat.dot}`} />
                  {cat.name}
                </div>
                <div className="mt-0.5 text-[11px] text-[#D4A5B0]">{cat.sub}</div>
              </div>
              <div className="mt-4">
                <div className="text-4xl font-extrabold leading-none text-white">{counts[cat.key] || 0}</div>
                <div className="mt-1.5 text-[11px] text-[#B88A96]">songs</div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Tools row */}
      <section>
        <div className="mb-3">
          <h2 className="text-2xl font-extrabold tracking-tight text-white">Tools</h2>
          <p className="mt-1 text-sm text-[#D4A5B0]">Everything in the app, one tap away.</p>
        </div>
        <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-4 md:overflow-visible md:px-0 lg:grid-cols-8">
          {TOOL_CARDS.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.title}
                onClick={() => (tool.mode ? onStartSorter(tool.mode) : tool.tab && onNavigate(tool.tab))}
                className="w-[118px] shrink-0 snap-start text-left md:w-auto"
              >
                <div className={`grid h-[118px] w-[118px] place-items-center rounded-2xl border border-[#8B3A4A]/50 bg-gradient-to-br md:h-auto md:aspect-square md:w-auto ${tool.box}`}>
                  <Icon className={`h-10 w-10 ${tool.iconColor}`} />
                </div>
                <div className="mt-2 text-sm font-bold leading-tight text-white">{tool.title}</div>
                <div className="mt-0.5 text-[11px] leading-tight text-[#B88A96]">{tool.sub}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Download row */}
      <DownloadSection onOpenInstall={onOpenInstall} />

      {/* Good to know */}
      <section className="glass-card rounded-2xl border-purple-500/30 p-4">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-purple-300" />
          <div className="min-w-0">
            <div className="text-sm font-bold text-purple-200">
              PPL, Novex and IPRS are 3 separate licences
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#E8C9D2]">
              A PPL licence does not cover Novex labels. Lyrics and composition rights come under IPRS.
            </p>
            <button
              onClick={() => onNavigate('guide')}
              className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:text-amber-200"
            >
              Open Licence Guide
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Recent scans */}
      {history.length > 0 && (
        <section className="glass-card rounded-2xl p-5">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-white">
            <History className="h-4 w-4 text-amber-300" />
            Recent scans
          </div>
          <div className="divide-y divide-[#7B2D3B]/70">
            {history.slice(0, 5).map((h) => (
              <div
                key={h.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
              >
                <div>
                  <div className="font-semibold text-[#FDF2F8]">{h.sourceName}</div>
                  <div className="text-[11px] text-[#D4A5B0]">
                    {new Date(h.timestamp).toLocaleString()} • {h.source.toUpperCase()}
                    {h.actionSummary ? ` • ${h.actionSummary}` : ''}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-md bg-amber-500/15 px-2 py-0.5 font-semibold text-amber-300">
                    N: {h.counts.novex}
                  </span>
                  <span className="rounded-md bg-rose-500/15 px-2 py-0.5 font-semibold text-rose-300">
                    P: {h.counts.ppl}
                  </span>
                  <span className="rounded-md bg-purple-500/15 px-2 py-0.5 font-semibold text-purple-300">
                    V: {h.counts.verify}
                  </span>
                  <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-300">
                    F: {h.counts.royalty_free}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
