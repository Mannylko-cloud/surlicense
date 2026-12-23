import { useEffect, useMemo, useState } from 'react';
import { InstallModal } from './components/InstallModal';
import { Layout } from './components/Layout';
import {
  appendScanHistory,
  getAllLabels,
  loadCustomLabels,
  loadScanHistory,
  loadSettings,
  loadUndoRecords,
  saveCustomLabels,
  saveSettings,
  saveUndoRecords,
} from './lib/storage';
import { DashboardPage } from './pages/DashboardPage';
import { AnalysePage } from './pages/AnalysePage';
import { BpmKeyPage } from './pages/BpmKeyPage';
import { LiveBpmPage } from './pages/LiveBpmPage';
import { DatabasePage } from './pages/DatabasePage';
import { GuidePage } from './pages/GuidePage';
import { SongCategoriesPage } from './pages/SongCategoriesPage';
import { SorterPage } from './pages/SorterPage';
import type {
  AppSettings,
  LabelEntry,
  NavTab,
  ScanHistoryEntry,
  SorterMode,
  UndoRecord,
} from './types';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [sorterInitialMode, setSorterInitialMode] = useState<SorterMode>('local');
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [customLabels, setCustomLabels] = useState<LabelEntry[]>(() => loadCustomLabels());
  const [history, setHistory] = useState<ScanHistoryEntry[]>(() => loadScanHistory());
  const [undoRecords, setUndoRecords] = useState<UndoRecord[]>(() => loadUndoRecords());

  // PWA Install Prompt state
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);

  const allLabels = useMemo(() => getAllLabels(customLabels), [customLabels]);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstallPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  };

  const handleToggleLang = () => {
    handleUpdateSettings({ language: settings.language === 'hi' ? 'en' : 'hi' });
  };

  const handleStartSorter = (mode: SorterMode) => {
    setSorterInitialMode(mode);
    setActiveTab('sorter');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigate = (tab: NavTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddCustomLabel = (entry: LabelEntry) => {
    setCustomLabels((prev) => {
      const next = [entry, ...prev];
      saveCustomLabels(next);
      return next;
    });
  };

  const handleImportCustomLabels = (entries: LabelEntry[]) => {
    setCustomLabels((prev) => {
      const next = [...entries, ...prev];
      saveCustomLabels(next);
      return next;
    });
  };

  const handleDeleteCustomLabel = (id: string) => {
    setCustomLabels((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveCustomLabels(next);
      return next;
    });
  };

  const handleRecordScan = (entry: ScanHistoryEntry) => {
    const next = appendScanHistory(entry);
    setHistory(next);
  };

  const handlePushUndo = (rec: UndoRecord) => {
    setUndoRecords((prev) => {
      const next = [rec, ...prev].slice(0, 10);
      saveUndoRecords(next);
      return next;
    });
  };

  const handleRemoveUndo = (id: string) => {
    setUndoRecords((prev) => {
      const next = prev.filter((r) => r.id !== id);
      saveUndoRecords(next);
      return next;
    });
  };

  const handlePromptInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') {
      setInstallPrompt(null);
      setIsStandalone(true);
    }
  };

  return (
    <Layout
      activeTab={activeTab}
      onChangeTab={handleNavigate}
      lang={settings.language}
      onToggleLang={handleToggleLang}
      onOpenInstall={() => setShowInstallModal(true)}
      canPromptInstall={Boolean(installPrompt)}
      isStandalone={isStandalone}
    >
      {activeTab === 'dashboard' && (
        <DashboardPage
          lang={settings.language}
          labels={allLabels}
          history={history}
          onNavigate={handleNavigate}
          onStartSorter={handleStartSorter}
          onOpenInstall={() => setShowInstallModal(true)}
          isStandalone={isStandalone}
        />
      )}

      {activeTab === 'categories' && (
        <SongCategoriesPage lang={settings.language} folderNames={settings.folderNames} />
      )}

      {activeTab === 'guide' && <GuidePage lang={settings.language} />}

      {activeTab === 'database' && (
        <DatabasePage
          lang={settings.language}
          allLabels={allLabels}
          customLabels={customLabels}
          onAddCustomLabel={handleAddCustomLabel}
          onImportCustomLabels={handleImportCustomLabels}
          onDeleteCustomLabel={handleDeleteCustomLabel}
        />
      )}

      {activeTab === 'analyse' && (
        <AnalysePage lang={settings.language} allLabels={allLabels} />
      )}

      {activeTab === 'bpm' && <BpmKeyPage lang={settings.language} />}

      {activeTab === 'livebpm' && <LiveBpmPage lang={settings.language} />}

      {activeTab === 'sorter' && (
        <SorterPage
          lang={settings.language}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          allLabels={allLabels}
          initialMode={sorterInitialMode}
          onRecordScan={handleRecordScan}
          undoRecords={undoRecords}
          onPushUndo={handlePushUndo}
          onRemoveUndo={handleRemoveUndo}
        />
      )}

      <InstallModal
        open={showInstallModal}
        onClose={() => setShowInstallModal(false)}
        lang={settings.language}
        canPromptInstall={Boolean(installPrompt)}
        onPromptInstall={handlePromptInstall}
      />
    </Layout>
  );
}

export default App;
