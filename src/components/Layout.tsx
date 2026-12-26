import {
  BookOpen,
  Database,
  Download,
  FolderSync,
  Home,
  ListMusic,
  Mic,
  MoreHorizontal,
  Music,
  ScanLine,
  ShieldCheck,
  WifiOff,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Language, NavTab } from '../types';
import { t } from '../i18n';

interface Props {
  activeTab: NavTab;
  onChangeTab: (tab: NavTab) => void;
  lang: Language;
  onOpenInstall: () => void;
  canPromptInstall: boolean;
  isStandalone: boolean;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  icon: typeof Home;
  labelEn: string;
  labelHi: string;
}> = [
  { id: 'dashboard', icon: Home, labelEn: 'Home', labelHi: 'Home' },
  { id: 'categories', icon: ListMusic, labelEn: 'Song Categories', labelHi: 'Song Categories' },
  { id: 'sorter', icon: FolderSync, labelEn: 'Drive Sorter', labelHi: 'Sorter' },
  { id: 'guide', icon: BookOpen, labelEn: 'Licence Guide', labelHi: 'Guide' },
  { id: 'database', icon: Database, labelEn: 'Label DB', labelHi: 'Labels' },
  { id: 'analyse', icon: ScanLine, labelEn: 'Analyse', labelHi: 'Analyse' },
  { id: 'bpm', icon: Music, labelEn: 'BPM & Key', labelHi: 'BPM & Key' },
  { id: 'livebpm', icon: Mic, labelEn: 'Live BPM', labelHi: 'Live BPM' },
];

const MOBILE_TABS: Array<{ id: NavTab; label: string }> = [
  { id: 'dashboard', label: 'Home' },
  { id: 'categories', label: 'Categories' },
  { id: 'sorter', label: 'Sorter' },
  { id: 'guide', label: 'Guide' },
];

const MORE_TABS: NavTab[] = ['database', 'analyse', 'bpm', 'livebpm'];

export function Layout({
  activeTab,
  onChangeTab,
  lang,
  onOpenInstall,
  canPromptInstall,
  isStandalone,
  children,
}: Props) {
  const [offline, setOffline] = useState(typeof navigator !== 'undefined' ? !navigator.onLine : false);
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  const moreActive = MORE_TABS.includes(activeTab);

  return (
    <div className="min-h-screen bg-[#4A1525] text-[#FDF2F8] md:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:shrink-0 md:flex-col md:border-r md:border-[#7B2D3B]/80 md:bg-[#5C1A2E]/95">
        <div className="flex items-center gap-3 px-5 py-6">
          <img
            src="./icon.svg"
            alt="SurLicense"
            className="h-10 w-10 rounded-xl shadow-lg shadow-amber-500/20"
          />
          <div>
            <div className="text-base font-extrabold tracking-tight text-white">SurLicense</div>
            <div className="text-[11px] font-medium text-[#D4A5B0]">
              Novex &amp; PPL Suite
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1.5 px-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onChangeTab(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'bg-gradient-to-r from-amber-500/25 to-rose-500/15 text-white ring-1 ring-amber-500/40'
                    : 'text-[#D4A5B0] hover:bg-[#6B1F2A]/60 hover:text-[#FDF2F8]'
                }`}
              >
                <Icon className={`h-4.5 w-4.5 ${active ? 'text-amber-300' : 'text-[#D4A5B0]'}`} />
                <span>{t(lang, item.labelEn, item.labelHi)}</span>
              </button>
            );
          })}
        </nav>

        <div className="space-y-2.5 border-t border-[#7B2D3B]/80 p-4">
          {!isStandalone && (
            <button
              onClick={onOpenInstall}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 px-3 py-2.5 text-xs font-semibold text-white shadow-lg shadow-amber-500/20 transition hover:brightness-110"
            >
              <Download className="h-3.5 w-3.5" />
              {canPromptInstall ? 'Install App' : 'Install Guide'}
            </button>
          )}

          <div className="flex items-center gap-2 px-1 text-[11px] text-[#B88A96]">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500/80" />
            <span>Offline PWA Ready</span>
          </div>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex min-h-screen flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#7B2D3B]/80 bg-[#4A1525]/90 px-4 py-3 backdrop-blur-md md:hidden">
          <div className="flex items-center gap-2.5">
            <img src="./icon.svg" alt="SurLicense" className="h-9 w-9 rounded-full shadow-lg shadow-amber-500/20" />
            <div>
              <div className="text-base font-extrabold leading-tight text-white">SurLicense</div>
              <div className="text-[10px] text-[#D4A5B0]">Novex &amp; PPL Sorter</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!isStandalone && (
              <button
                onClick={onOpenInstall}
                className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1.5 text-[11px] font-semibold text-white"
              >
                <Download className="h-3 w-3" />
                Install
              </button>
            )}
          </div>
        </header>

        {offline && (
          <div className="flex items-center justify-center gap-2 bg-amber-500/15 px-4 py-2 text-xs font-medium text-amber-300 border-b border-amber-500/30">
            <WifiOff className="h-3.5 w-3.5" />
            Offline mode — Guide, Label DB &amp; Local Folder sorting still work!
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 pb-28 md:px-8 md:py-8 md:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#7B2D3B]/90 bg-[#5C1A2E]/95 px-2 pt-2 pb-safe backdrop-blur-md md:hidden">
        <div className="grid grid-cols-5 gap-1">
          {MOBILE_TABS.map((tab) => {
            const item = NAV_ITEMS.find((n) => n.id === tab.id)!;
            const Icon = item.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => onChangeTab(tab.id)}
                className={`flex flex-col items-center gap-1 rounded-xl py-2 text-[10px] font-semibold leading-tight transition ${
                  active ? 'bg-amber-500/15 text-amber-300' : 'text-[#D4A5B0]'
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? 'text-amber-300' : 'text-[#D4A5B0]'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
          <button
            onClick={() => setMoreOpen(true)}
            className={`flex flex-col items-center gap-1 rounded-xl py-2 text-[10px] font-semibold leading-tight transition ${
              moreActive ? 'bg-amber-500/15 text-amber-300' : 'text-[#D4A5B0]'
            }`}
          >
            <MoreHorizontal className={`h-5 w-5 ${moreActive ? 'text-amber-300' : 'text-[#D4A5B0]'}`} />
            <span>More</span>
          </button>
        </div>
      </nav>

      {/* Mobile More Sheet */}
      {moreOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm md:hidden"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full rounded-t-3xl border-t border-[#8B3A4A] bg-[#5C1A2E] p-5 pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <div className="text-lg font-extrabold text-white">More tools</div>
              <button
                onClick={() => setMoreOpen(false)}
                aria-label="Close"
                className="rounded-lg p-1.5 text-[#D4A5B0] transition hover:bg-[#6B1F2A] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {NAV_ITEMS.filter((item) => MORE_TABS.includes(item.id)).map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      onChangeTab(item.id);
                      setMoreOpen(false);
                    }}
                    className={`flex items-center gap-3 rounded-2xl border px-3.5 py-3 text-left text-sm font-semibold transition ${
                      active
                        ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                        : 'border-[#8B3A4A]/60 bg-[#6B1F2A]/60 text-[#FDF2F8] hover:bg-[#7B2D3B]'
                    }`}
                  >
                    <Icon className={`h-5 w-5 shrink-0 ${active ? 'text-amber-300' : 'text-[#D4A5B0]'}`} />
                    {item.labelEn}
                  </button>
                );
              })}
            </div>

            {!isStandalone && (
              <button
                onClick={() => {
                  setMoreOpen(false);
                  onOpenInstall();
                }}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm font-semibold text-amber-200 transition hover:bg-amber-500/20"
              >
                <Download className="h-4 w-4" />
                Install app
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
