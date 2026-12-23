import {
  BookOpen,
  Database,
  Download,
  FolderSync,
  Globe,
  Home,
  ListMusic,
  Mic,
  Music,
  ScanLine,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Language, NavTab } from '../types';
import { t } from '../i18n';

interface Props {
  activeTab: NavTab;
  onChangeTab: (tab: NavTab) => void;
  lang: Language;
  onToggleLang: () => void;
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
  { id: 'guide', icon: BookOpen, labelEn: 'License Guide', labelHi: 'Guide' },
  { id: 'database', icon: Database, labelEn: 'Label DB', labelHi: 'Labels' },
  { id: 'analyse', icon: ScanLine, labelEn: 'Analyse', labelHi: 'Analyse' },
  { id: 'bpm', icon: Music, labelEn: 'BPM & Key', labelHi: 'BPM & Key' },
  { id: 'livebpm', icon: Mic, labelEn: 'Live BPM', labelHi: 'Live BPM' },
];

export function Layout({
  activeTab,
  onChangeTab,
  lang,
  onToggleLang,
  onOpenInstall,
  canPromptInstall,
  isStandalone,
  children,
}: Props) {
  const [offline, setOffline] = useState(typeof navigator !== 'undefined' ? !navigator.onLine : false);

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

  return (
    <div className="min-h-screen bg-[#0B0F19] text-slate-100 md:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:shrink-0 md:flex-col md:border-r md:border-slate-800/80 md:bg-[#0E1321]/95">
        <div className="flex items-center gap-3 px-5 py-6">
          <img
            src="./icon.svg"
            alt="SurLicense"
            className="h-10 w-10 rounded-xl shadow-lg shadow-indigo-500/20"
          />
          <div>
            <div className="text-base font-extrabold tracking-tight text-white">SurLicense</div>
            <div className="text-[11px] font-medium text-slate-400">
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
                    ? 'bg-gradient-to-r from-indigo-500/25 to-sky-500/15 text-white ring-1 ring-indigo-500/40'
                    : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
                }`}
              >
                <Icon className={`h-4.5 w-4.5 ${active ? 'text-indigo-300' : 'text-slate-400'}`} />
                <span>{t(lang, item.labelEn, item.labelHi)}</span>
              </button>
            );
          })}
        </nav>

        <div className="space-y-2.5 border-t border-slate-800/80 p-4">
          <button
            onClick={onToggleLang}
            className="flex w-full items-center justify-between rounded-xl border border-slate-700/70 bg-slate-900/70 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-indigo-500/40 hover:bg-slate-800"
          >
            <span className="flex items-center gap-2">
              <Globe className="h-3.5 w-3.5 text-indigo-300" />
              {t(lang, 'Language', 'Bhasha')}
            </span>
            <span className="rounded-md bg-indigo-500/20 px-2 py-0.5 font-semibold text-indigo-300">
              {lang === 'hi' ? 'Hinglish' : 'EN'}
            </span>
          </button>

          {!isStandalone && (
            <button
              onClick={onOpenInstall}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-sky-500 px-3 py-2.5 text-xs font-semibold text-white shadow-lg shadow-indigo-500/20 transition hover:brightness-110"
            >
              <Download className="h-3.5 w-3.5" />
              {canPromptInstall
                ? t(lang, 'Install App', 'Install App')
                : t(lang, 'Install Guide', 'App Install')}
            </button>
          )}

          <div className="flex items-center gap-2 px-1 text-[11px] text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500/80" />
            <span>{t(lang, 'Offline PWA Ready', 'Offline PWA Ready')}</span>
          </div>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex min-h-screen flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-800/80 bg-[#0B0F19]/90 px-4 py-3 backdrop-blur-md md:hidden">
          <div className="flex items-center gap-2.5">
            <img src="./icon.svg" alt="SurLicense" className="h-8 w-8 rounded-lg" />
            <div>
              <div className="text-sm font-extrabold leading-tight text-white">SurLicense</div>
              <div className="text-[10px] text-slate-400">Novex &amp; PPL Sorter</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onToggleLang}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-300"
            >
              <Globe className="h-3 w-3" />
              {lang === 'hi' ? 'Hinglish' : 'EN'}
            </button>
            {!isStandalone && (
              <button
                onClick={onOpenInstall}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-500 px-2.5 py-1.5 text-[11px] font-semibold text-white"
              >
                <Download className="h-3 w-3" />
                {t(lang, 'Install', 'Install')}
              </button>
            )}
          </div>
        </header>

        {offline && (
          <div className="flex items-center justify-center gap-2 bg-amber-500/15 px-4 py-2 text-xs font-medium text-amber-300 border-b border-amber-500/30">
            <WifiOff className="h-3.5 w-3.5" />
            {t(
              lang,
              'Offline mode — Guide, Label DB & Local Folder sorting still work!',
              'Offline mode — Guide, Label DB aur Local Folder sorting bina net ke kaam karega!'
            )}
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 pb-24 md:px-8 md:py-8 md:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-800/90 bg-[#0E1321]/95 px-2 pt-2 pb-safe backdrop-blur-md md:hidden">
        <div className="grid grid-cols-8 gap-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onChangeTab(item.id)}
                className={`flex flex-col items-center gap-1 rounded-xl py-1.5 text-[9px] font-semibold leading-tight transition ${
                  active ? 'bg-indigo-500/15 text-indigo-300' : 'text-slate-400'
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? 'text-indigo-300' : 'text-slate-400'}`} />
                <span>{t(lang, item.labelEn, item.labelHi)}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
