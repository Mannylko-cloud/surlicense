import {
  ArrowRight,
  BookOpen,
  Cloud,
  Database,
  Download,
  FolderOpen,
  FolderSync,
  HardDrive,
  History,
  Music2,
  ShieldAlert,
} from 'lucide-react';
import { CategoryBadge } from '../components/CategoryBadge';
import { DownloadSection } from '../components/DownloadSection';
import { t } from '../i18n';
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

export function DashboardPage({
  lang,
  labels,
  history,
  onNavigate,
  onStartSorter,
  onOpenInstall,
  isStandalone,
}: Props) {
  const novexCount = labels.filter((l) => l.category === 'novex').length;
  const pplCount = labels.filter((l) => l.category === 'ppl').length;
  const customCount = labels.filter((l) => l.source === 'custom').length;
  const totalSorted = history.reduce((acc, h) => acc + h.totalFiles, 0);

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-amber-500/25 bg-gradient-to-br from-[#6B1F2A] via-[#5C1A2E] to-[#3D1020] p-6 shadow-2xl md:p-8">
        <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-amber-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-10 h-56 w-56 rounded-full bg-amber-500/10 blur-3xl" />

        <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
              <Music2 className="h-3.5 w-3.5" />
              {t(
                lang,
                'India Music Licence Guide & Drive Auto-Sorter',
                'India Music Licence Guide + Auto Drive Sorter'
              )}
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-white md:text-4xl">
              {t(
                lang,
                'Separate Novex & PPL Songs Automatically.',
                'Novex aur PPL Gaane Apne Aap Alag Folder Me Sort Karein.'
              )}
            </h1>
            <p className="text-sm leading-relaxed text-[#E8C9D2] md:text-base">
              {t(
                lang,
                'Learn every rule about Novex, PPL, IPRS & Section 52(1)(za) — then scan your Google Drive or device folder and neatly organize tracks into separate licence folders with safe preview first.',
                'Novex, PPL, IPRS aur Shaadi/DJ rules (Section 52(1)(za)) ki poori jaankari paayein — aur apne Google Drive ya mobile/laptop folder ke gaano ko unke licence ke hisaab se alag folders me safe tareeke se separate karein.'
              )}
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                onClick={() => onStartSorter('local')}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-amber-500/25 transition hover:brightness-110"
              >
                <FolderOpen className="h-4 w-4" />
                {t(lang, 'Scan Local Folder', 'Local Folder Scan Karein')}
              </button>
              <button
                onClick={() => onStartSorter('gdrive')}
                className="inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-sm font-semibold text-rose-200 transition hover:bg-rose-500/20"
              >
                <Cloud className="h-4 w-4" />
                {t(lang, 'Connect Google Drive', 'Google Drive Connect')}
              </button>
              <button
                onClick={() => onStartSorter('demo')}
                className="inline-flex items-center gap-2 rounded-xl border border-[#8B3A4A] bg-[#6B1F2A]/70 px-4 py-2.5 text-sm font-semibold text-[#F5E6EA] transition hover:bg-[#7B2D3B]"
              >
                <FolderSync className="h-4 w-4 text-amber-300" />
                {t(lang, 'Try Demo', 'Demo Try Karein')}
              </button>
            </div>
          </div>

          {!isStandalone && (
            <button
              onClick={onOpenInstall}
              className="group flex shrink-0 flex-col items-center gap-2 rounded-2xl border border-[#8B3A4A]/70 bg-[#5C1A2E]/70 px-5 py-4 text-center transition hover:border-amber-500/50 hover:bg-[#6B1F2A]/80 md:w-48"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300 transition group-hover:scale-105">
                <Download className="h-5 w-5" />
              </div>
              <div className="text-xs font-bold text-white">
                {t(lang, 'Install on Phone & PC', 'Mobile & Laptop Install')}
              </div>
              <div className="text-[11px] text-[#D4A5B0]">
                {t(lang, 'PWA • Works Offline', 'PWA • Offline Ready')}
              </div>
            </button>
          )}
        </div>
      </section>

      <DownloadSection onOpenInstall={onOpenInstall} />

      {/* Live Stats Grid */}
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        <div className="glass-card rounded-2xl p-4">
          <div className="text-xs font-medium text-amber-300">Novex Entries</div>
          <div className="mt-1.5 text-2xl font-extrabold text-white">{novexCount}</div>
          <div className="mt-1 text-[11px] text-[#D4A5B0]">Saregama, Zee, YRF, Tips...</div>
        </div>
        <div className="glass-card rounded-2xl p-4">
          <div className="text-xs font-medium text-rose-300">PPL Entries</div>
          <div className="mt-1.5 text-2xl font-extrabold text-white">{pplCount}</div>
          <div className="mt-1 text-[11px] text-[#D4A5B0]">T-Series, Sony, Ishtar, UMG...</div>
        </div>
        <div className="glass-card rounded-2xl p-4">
          <div className="text-xs font-medium text-emerald-300">
            {t(lang, 'Live Song Lookup', 'Live Label Lookup')}
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-white">FREE</div>
          <div className="mt-1 text-[11px] text-[#D4A5B0]">
            {t(lang, 'iTunes India label finder', 'Har Indian gaane ka label')}
          </div>
        </div>
        <div className="glass-card rounded-2xl p-4">
          <div className="text-xs font-medium text-amber-300">
            {t(lang, 'Total DB Rules', 'Total DB Rules')}
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-white">{labels.length}</div>
          <div className="mt-1 text-[11px] text-[#D4A5B0]">
            {customCount} custom • {totalSorted} scanned
          </div>
        </div>
      </section>

      {/* Quick Novex vs PPL Snapshot */}
      <section className="grid gap-4 md:grid-cols-2">
        <div className="glass-card flex flex-col justify-between rounded-2xl p-5 border-amber-500/25">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <CategoryBadge category="novex" lang={lang} full />
              <span className="text-[11px] font-medium text-[#D4A5B0]">novex.in</span>
            </div>
            <h2 className="text-lg font-bold text-white">
              {t(lang, 'Novex Communications', 'Novex Communications')}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#E8C9D2]">
              {t(
                lang,
                'Covers public performance rights for Saregama (shifted from PPL), Zee Music Company, YRF, Tips Music, Shemaroo, Veena Music & partner labels.',
                'Saregama (jo PPL se shift hua), Zee Music, YRF, Tips, Shemaroo aur Veena Music jaise labels ke public event rights Novex ke paas hain.'
              )}
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {['Saregama', 'Zee Music', 'YRF', 'Tips', 'Shemaroo', 'Veena'].map((lbl) => (
                <span
                  key={lbl}
                  className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-200"
                >
                  {lbl}
                </span>
              ))}
            </div>
          </div>
          <button
            onClick={() => onNavigate('guide')}
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:text-amber-200"
          >
            {t(lang, 'View full Novex details', 'Poori Novex jaankari dekhein')}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="glass-card flex flex-col justify-between rounded-2xl p-5 border-rose-500/25">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <CategoryBadge category="ppl" lang={lang} full />
              <span className="text-[11px] font-medium text-[#D4A5B0]">pplindia.org</span>
            </div>
            <h2 className="text-lg font-bold text-white">
              {t(lang, 'PPL India', 'Phonographic Performance Ltd (PPL)')}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#E8C9D2]">
              {t(
                lang,
                'Collective organization managing 1.04+ crore songs across 540+ labels including T-Series, Sony Music, Universal, Warner, Times Music & Speed Records.',
                '540+ music labels aur 1.04+ crore gaano ki collective licensing organization — T-Series, Sony, Universal, Warner, Times Music isme aate hain.'
              )}
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {['T-Series', 'Sony Music', 'Universal', 'Warner', 'Times', 'Aditya'].map((lbl) => (
                <span
                  key={lbl}
                  className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-2 py-0.5 text-[11px] font-medium text-rose-200"
                >
                  {lbl}
                </span>
              ))}
            </div>
          </div>
          <button
            onClick={() => onNavigate('guide')}
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-rose-300 hover:text-rose-200"
          >
            {t(lang, 'View full PPL details', 'Poori PPL jaankari dekhein')}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      {/* Important Key Warning Card */}
      <section className="flex items-start gap-3 rounded-2xl border border-purple-500/30 bg-purple-500/10 p-4">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-purple-300" />
        <div className="space-y-1 text-xs leading-relaxed text-[#F5E6EA]">
          <div className="font-bold text-purple-200">
            {t(
              lang,
              'Important: PPL ≠ Novex ≠ IPRS (3 Separate Rights)',
              'Zaroori Baat: PPL, Novex aur IPRS 3 Alag Licence Hain!'
            )}
          </div>
          <p className="text-[#E8C9D2]">
            {t(
              lang,
              'Holding a PPL licence does NOT allow playing Novex labels (and vice versa). Additionally, neither covers underlying lyrics/compositions, which fall under IPRS. Always verify final tracks on official portals before commercial events.',
              'Sirf PPL licence lene se aap Novex ke gaane nahi baja sakte (aur na ulta). Saath hi lyrics/composition ke liye IPRS alag hota hai. Commercial event se pehle official portals par verify zaroor karein.'
            )}
          </p>
        </div>
      </section>

      {/* Quick Action Cards */}
      <section className="grid gap-3 md:grid-cols-3">
        <button
          onClick={() => onNavigate('guide')}
          className="glass-card flex items-center gap-3.5 rounded-2xl p-4 text-left transition hover:border-amber-500/40"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300">
            <BookOpen className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-white">
              {t(lang, 'Complete Licence Guide', 'Poori Licence Guide')}
            </div>
            <div className="truncate text-xs text-[#D4A5B0]">
              {t(lang, 'Novex vs PPL, Sec 52(1)(za), FAQs', 'Comparison, Shaadi Rule & FAQs')}
            </div>
          </div>
        </button>

        <button
          onClick={() => onNavigate('database')}
          className="glass-card flex items-center gap-3.5 rounded-2xl p-4 text-left transition hover:border-amber-500/40"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-300">
            <Database className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-white">
              {t(lang, 'Search & Import Labels', 'Labels Search & CSV Upload')}
            </div>
            <div className="truncate text-xs text-[#D4A5B0]">
              {t(lang, 'Add your own rules or CSV list', 'Apni CSV/JSON list upload karein')}
            </div>
          </div>
        </button>

        <button
          onClick={() => onStartSorter('local')}
          className="glass-card flex items-center gap-3.5 rounded-2xl p-4 text-left transition hover:border-amber-500/40"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
            <HardDrive className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-white">
              {t(lang, 'Auto-Separate Folders', 'Gaane Folder Me Alag Karein')}
            </div>
            <div className="truncate text-xs text-[#D4A5B0]">
              {t(lang, 'Preview first, then Move / Copy', 'Pehle Preview, phir Move / Copy')}
            </div>
          </div>
        </button>
      </section>

      {/* Recent Scans */}
      {history.length > 0 && (
        <section className="glass-card rounded-2xl p-5">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-white">
            <History className="h-4 w-4 text-amber-300" />
            {t(lang, 'Recent Scan History', 'Pichhle Scans')}
          </div>
          <div className="divide-y divide-slate-800/80">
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
