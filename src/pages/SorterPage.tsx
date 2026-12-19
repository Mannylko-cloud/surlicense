import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Cloud,
  Download,
  FileArchive,
  FileSpreadsheet,
  Folder,
  FolderOpen,
  FolderPlus,
  HardDrive,
  HelpCircle,
  Loader2,
  LogOut,
  MoveRight,
  Copy,
  RefreshCw,
  Search,
  Settings2,
  Sparkles,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CategoryBadge } from '../components/CategoryBadge';
import { GoogleSetupModal } from '../components/GoogleSetupModal';
import { DEMO_TRACKS_RAW } from '../data/labels';
import { CATEGORY_META, t } from '../i18n';
import {
  executeGoogleDriveSort,
  listDriveFolders,
  requestGoogleAccessToken,
  scanGoogleDriveFolder,
  undoGoogleDriveMove,
} from '../lib/googleDrive';
import {
  buildCleanSearchQuery,
  buildSearchQueries,
  classifyOnlineResult,
  lookupTrackOnline,
} from '../lib/labelLookup';
import {
  buildLicenseReportCsv,
  downloadOrganizedZip,
  executeLocalSort,
  pickLocalDirectory,
  scanLocalDirectoryHandle,
  scanLocalFileList,
  supportsDirectoryPicker,
} from '../lib/localDrive';
import { classifyTrack } from '../lib/matcher';
import { downloadTextFile } from '../lib/storage';
import type {
  AppSettings,
  GoogleDriveFolder,
  LabelEntry,
  LicenseCategory,
  OperationResultItem,
  ScannedTrack,
  ScanHistoryEntry,
  SortAction,
  SorterMode,
  UndoRecord,
} from '../types';

interface Props {
  lang: AppSettings['language'];
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  allLabels: LabelEntry[];
  initialMode: SorterMode;
  onRecordScan: (entry: ScanHistoryEntry) => void;
  undoRecords: UndoRecord[];
  onPushUndo: (rec: UndoRecord) => void;
  onRemoveUndo: (id: string) => void;
}

function formatSize(bytes: number): string {
  if (!bytes) return '—';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function countByCategory(tracks: ScannedTrack[]): Record<LicenseCategory, number> {
  const counts: Record<LicenseCategory, number> = {
    novex: 0,
    ppl: 0,
    verify: 0,
    royalty_free: 0,
    unknown: 0,
  };
  for (const tr of tracks) counts[tr.assignedCategory]++;
  return counts;
}

export function SorterPage({
  lang,
  settings,
  onUpdateSettings,
  allLabels,
  initialMode,
  onRecordScan,
  undoRecords,
  onPushUndo,
  onRemoveUndo,
}: Props) {
  const [mode, setMode] = useState<SorterMode>(initialMode);
  const [tracks, setTracks] = useState<ScannedTrack[]>([]);
  const [sourceName, setSourceName] = useState('');
  const [busy, setBusy] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [progressPct, setProgressPct] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  // Filters
  const [filterCat, setFilterCat] = useState<'all' | LicenseCategory>('all');
  const [search, setSearch] = useState('');

  // Folder & Action Settings
  const [showFolderSettings, setShowFolderSettings] = useState(false);
  const [action, setAction] = useState<SortAction>(settings.defaultAction);

  // Local FS Handle
  const [localDirHandle, setLocalDirHandle] = useState<FileSystemDirectoryHandle | null>(null);
  const filePickerRef = useRef<HTMLInputElement>(null);
  const folderFallbackRef = useRef<HTMLInputElement>(null);

  // Google Drive State
  const [googleToken, setGoogleToken] = useState('');
  const [showGoogleGuide, setShowGoogleGuide] = useState(false);
  const [driveBreadcrumb, setDriveBreadcrumb] = useState<Array<{ id: string; name: string }>>([
    { id: 'root', name: 'My Drive' },
  ]);
  const [driveFolders, setDriveFolders] = useState<GoogleDriveFolder[]>([]);
  const [loadingFolders, setLoadingFolders] = useState(false);

  // Execution results
  const [results, setResults] = useState<OperationResultItem[]>([]);
  const lookupAbortRef = useRef<AbortController | null>(null);
  const busyRef = useRef(false);
  const tracksRef = useRef<ScannedTrack[]>([]);
  const settingsRef = useRef(settings);
  const labelsRef = useRef(allLabels);
  const langRef = useRef(lang);
  const runOnlineLookupRef = useRef<
    (targets: ScannedTrack[], auto?: boolean, forceRefresh?: boolean) => Promise<void>
  >(async () => {});
  busyRef.current = busy;
  tracksRef.current = tracks;
  settingsRef.current = settings;
  labelsRef.current = allLabels;
  langRef.current = lang;
  const canUseFsPicker = supportsDirectoryPicker();

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  // Auto re-verify when the device reconnects to the internet (switch must be ON).
  useEffect(() => {
    const onOnline = () => {
      if (!settingsRef.current.autoReverify) return;
      const list = tracksRef.current.filter((tr) => tr.confidence !== 'manual');
      if (list.length === 0 || busyRef.current) return;
      void runOnlineLookupRef.current(list, true, true);
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);

  const currentDriveFolder = driveBreadcrumb[driveBreadcrumb.length - 1];

  const counts = useMemo(() => countByCategory(tracks), [tracks]);
  const selectedTracks = useMemo(() => tracks.filter((tr) => tr.selected), [tracks]);

  const visibleTracks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tracks.filter((tr) => {
      if (filterCat !== 'all' && tr.assignedCategory !== filterCat) return false;
      if (!q) return true;
      return (
        tr.fileName.toLowerCase().includes(q) ||
        (tr.metadata.title || '').toLowerCase().includes(q) ||
        (tr.metadata.artist || '').toLowerCase().includes(q) ||
        (tr.metadata.publisher || '').toLowerCase().includes(q) ||
        tr.matchedBy.toLowerCase().includes(q)
      );
    });
  }, [tracks, filterCat, search]);

  const resetMessages = () => {
    setErrorMsg('');
    setInfoMsg('');
  };

  // ========== DEMO SCAN ==========
  const runDemoScan = () => {
    resetMessages();
    setResults([]);
    const demo: ScannedTrack[] = DEMO_TRACKS_RAW.map((raw, idx) => {
      const match = classifyTrack(raw.fileName, raw.relativePath, raw.metadata, allLabels);
      return {
        id: `demo-${idx}`,
        fileName: raw.fileName,
        relativePath: raw.relativePath,
        size: raw.size,
        mimeType: 'audio/mpeg',
        source: 'demo',
        metadata: raw.metadata,
        detectedCategory: match.category,
        assignedCategory: match.category,
        confidence: match.confidence,
        matchedBy: match.matchedBy,
        matchedTerm: match.matchedTerm,
        selected: true,
      };
    });
    setTracks(demo);
    setSourceName('Wedding_DJ_2026 (Demo Playlist)');
    setLocalDirHandle(null);
    onRecordScan({
      id: `scan-${Date.now()}`,
      timestamp: new Date().toISOString(),
      source: 'demo',
      sourceName: 'Wedding_DJ_2026 (Demo)',
      totalFiles: demo.length,
      counts: countByCategory(demo),
    });
    setInfoMsg(
      t(
        lang,
        'Loaded 16 realistic Indian DJ tracks! Try filtering, changing categories, or running a preview sort.',
        '16 sample Indian DJ tracks load ho gaye! Filter, manual override aur CSV/preview sort try karein.'
      )
    );
  };

  // ========== LOCAL FOLDER SCAN ==========
  const handlePickLocalFolder = async () => {
    resetMessages();
    setResults([]);
    try {
      const handle = await pickLocalDirectory();
      if (!handle) return;
      setBusy(true);
      setProgressText(t(lang, 'Scanning folder & reading ID3 tags...', 'Folder scan aur ID3 tags padh rahe hain...'));
      setLocalDirHandle(handle);

      const scanned = await scanLocalDirectoryHandle(
        handle,
        allLabels,
        settings.includeSubfolders,
        settings.folderNames,
        (n, name) => setProgressText(`Scanning #${n}: ${name}`)
      );

      setTracks(scanned);
      setSourceName(handle.name);
      onRecordScan({
        id: `scan-${Date.now()}`,
        timestamp: new Date().toISOString(),
        source: 'local',
        sourceName: handle.name,
        totalFiles: scanned.length,
        counts: countByCategory(scanned),
      });

      if (scanned.length === 0) {
        setInfoMsg(
          t(
            lang,
            'No audio files (.mp3, .wav, .m4a, .flac, .aac, .ogg) found in this folder.',
            'Is folder me koi audio file (.mp3, .wav, .m4a, .flac, .aac) nahi mili.'
          )
        );
      } else {
        setInfoMsg(
          t(
            lang,
            `Scanned ${scanned.length} audio files from "${handle.name}". Review preview below before sorting!`,
            `"${handle.name}" se ${scanned.length} gaane scan ho gaye! Neeche preview check karke Move ya Copy chunein.`
          )
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : t(lang, 'Failed to open local folder.', 'Local folder kholne me error aaya.')
      );
    } finally {
      setBusy(false);
      setProgressText('');
    }
  };

  const handleFallbackFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    resetMessages();
    setResults([]);
    setLocalDirHandle(null);
    setBusy(true);
    try {
      const scanned = await scanLocalFileList(files, allLabels, (i, total, name) => {
        setProgressPct(Math.round((i / total) * 100));
        setProgressText(`Reading (${i}/${total}): ${name}`);
      });
      setTracks(scanned);
      setSourceName(
        t(lang, `Selected Files (${scanned.length})`, `Chuni Hui Files (${scanned.length})`)
      );
      onRecordScan({
        id: `scan-${Date.now()}`,
        timestamp: new Date().toISOString(),
        source: 'local',
        sourceName: `Uploaded Audio (${scanned.length})`,
        totalFiles: scanned.length,
        counts: countByCategory(scanned),
      });
      setInfoMsg(
        t(
          lang,
          `Scanned ${scanned.length} songs! Use "Download Organized ZIP" to save them into separate folders on mobile or laptop.`,
          `${scanned.length} gaane scan ho gaye! "Download Organized ZIP" dabakar alag folders me seedha save kar lo.`
        )
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to scan files.');
    } finally {
      setBusy(false);
      setProgressText('');
      setProgressPct(null);
      e.target.value = '';
    }
  };

  // ========== GOOGLE DRIVE ==========
  const loadFoldersFor = async (token: string, parentId: string) => {
    setLoadingFolders(true);
    try {
      const list = await listDriveFolders(token, parentId);
      setDriveFolders(list);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load Drive folders.');
    } finally {
      setLoadingFolders(false);
    }
  };

  const handleGoogleConnect = async () => {
    resetMessages();
    if (!settings.googleClientId.trim()) {
      setErrorMsg(
        t(
          lang,
          'Please paste your Google OAuth Client ID first (tap "Setup Guide" for free 2-min steps).',
          'Pehle apna Google OAuth Client ID paste karein ("Setup Guide" me 2 minute ka free tareeka hai).'
        )
      );
      return;
    }
    setBusy(true);
    setProgressText(t(lang, 'Waiting for Google Sign-In...', 'Google Sign-In ka intezaar...'));
    try {
      const token = await requestGoogleAccessToken(settings.googleClientId);
      setGoogleToken(token);
      setDriveBreadcrumb([{ id: 'root', name: 'My Drive' }]);
      await loadFoldersFor(token, 'root');
      setInfoMsg(
        t(
          lang,
          'Connected to Google Drive! Open a folder and tap "Scan This Folder".',
          'Google Drive connect ho gaya! Apna music folder chunein aur "Scan This Folder" dabayein.'
        )
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setBusy(false);
      setProgressText('');
    }
  };

  const handleEnterDriveFolder = async (folder: GoogleDriveFolder) => {
    if (!googleToken) return;
    setDriveBreadcrumb((prev) => [...prev, { id: folder.id, name: folder.name }]);
    await loadFoldersFor(googleToken, folder.id);
  };

  const handleBreadcrumbClick = async (idx: number) => {
    if (!googleToken) return;
    const next = driveBreadcrumb.slice(0, idx + 1);
    setDriveBreadcrumb(next);
    await loadFoldersFor(googleToken, next[next.length - 1].id);
  };

  const handleScanGoogleDrive = async () => {
    if (!googleToken) return;
    resetMessages();
    setResults([]);
    setBusy(true);
    setProgressText(t(lang, 'Scanning Google Drive folder...', 'Google Drive folder scan ho raha hai...'));
    try {
      const scanned = await scanGoogleDriveFolder(
        googleToken,
        currentDriveFolder.id,
        currentDriveFolder.name,
        allLabels,
        settings.includeSubfolders,
        settings.folderNames,
        (n, name) => setProgressText(`Drive Scan #${n}: ${name}`)
      );
      setTracks(scanned);
      setSourceName(`Google Drive: ${currentDriveFolder.name}`);
      onRecordScan({
        id: `scan-${Date.now()}`,
        timestamp: new Date().toISOString(),
        source: 'gdrive',
        sourceName: `GDrive / ${currentDriveFolder.name}`,
        totalFiles: scanned.length,
        counts: countByCategory(scanned),
      });
      if (scanned.length === 0) {
        setInfoMsg(
          t(
            lang,
            'No audio files found in this Drive folder.',
            'Is Google Drive folder me koi audio file nahi mili.'
          )
        );
      } else {
        setInfoMsg(
          t(
            lang,
            `Found ${scanned.length} audio files in "${currentDriveFolder.name}". Review preview before moving/copying!`,
            `"${currentDriveFolder.name}" me ${scanned.length} audio files mili! Preview check karke sort karein.`
          )
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Drive scan failed.');
    } finally {
      setBusy(false);
      setProgressText('');
    }
  };

  // ========== ONLINE AUTO-IDENTIFY (iTunes India Label Lookup) ==========
  const runOnlineLookup = async (
    targets: ScannedTrack[],
    auto = false,
    forceRefresh = false
  ) => {
    if (targets.length === 0 || busyRef.current) return;
    if (!auto) resetMessages();
    const controller = new AbortController();
    lookupAbortRef.current = controller;
    setBusy(true);
    setProgressPct(0);

    let identified = 0;
    let upgraded = 0;
    let missed = 0;

    try {
      for (let i = 0; i < targets.length; i++) {
        if (controller.signal.aborted) break;
        const tr = targets[i];
        const queries = buildSearchQueries(tr.fileName, tr.metadata);
        const query = queries[0] || buildCleanSearchQuery(tr.fileName, tr.metadata);
        if (queries.length === 0) queries.push(query || tr.fileName);
        setProgressPct(Math.round(((i + 1) / targets.length) * 100));
        setProgressText(
          t(
            lang,
            `${auto ? 'Auto Re-verify' : 'Online Label Lookup'} (${i + 1}/${targets.length}): ${query || tr.fileName}`,
            `${auto ? 'Auto Re-verify' : 'Asli label dhoondh rahe hain'} (${i + 1}/${targets.length}): ${query || tr.fileName}`
          )
        );

        try {
          // Try the clean title first, then fall back to title + artist / filename.
          let lookup = await lookupTrackOnline(queries[0] || query, controller.signal, forceRefresh);
          for (let qi = 1; qi < queries.length && !lookup.found; qi++) {
            lookup = await lookupTrackOnline(queries[qi], controller.signal, forceRefresh);
          }
          const match = classifyOnlineResult(lookup, labelsRef.current);
          if (lookup.found) {
            identified++;
            if (match.category !== 'unknown') upgraded++;
          } else {
            missed++;
          }

          setTracks((prev) =>
            prev.map((item) => {
              if (item.id !== tr.id || item.confidence === 'manual') return item;
              // Keep high-confidence ID3/custom match if online returned unknown
              const shouldReplace =
                match.category !== 'unknown' || item.assignedCategory === 'unknown';
              return {
                ...item,
                onlineLookup: lookup,
                ...(shouldReplace
                  ? {
                      detectedCategory: match.category,
                      assignedCategory: match.category,
                      confidence: match.confidence,
                      matchedBy: match.matchedBy,
                      matchedTerm: match.matchedTerm,
                    }
                  : {}),
              };
            })
          );

          // Gentle pacing for uncached iTunes requests
          if (lookup.source !== 'cache' && i + 1 < targets.length) {
            await new Promise((res) => setTimeout(res, 180));
          }
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') break;
          missed++;
        }
      }

      setInfoMsg(
        controller.signal.aborted
          ? t(
              lang,
              `Lookup cancelled. Identified ${identified} tracks (${upgraded} matched to labels).`,
              `Lookup rok diya gaya. ${identified} tracks mile (${upgraded} labels match hue).`
            )
          : t(
              lang,
              `${auto ? 'Auto Re-verify' : 'Online Lookup'} complete! Found labels for ${identified}/${targets.length} songs (${upgraded} classified, ${missed} not found).`,
              `${auto ? 'Auto Re-verify' : 'Online Lookup'} poora hua! ${identified}/${targets.length} gaano ka asli record label mila (${upgraded} classify hue, ${missed} nahi mile).`
            )
      );
    } finally {
      lookupAbortRef.current = null;
      setBusy(false);
      setProgressText('');
      setProgressPct(null);
    }
  };
  runOnlineLookupRef.current = runOnlineLookup;

  // Auto re-verify switch: turning ON immediately re-checks every song freshly (if online).
  const toggleAutoReverify = () => {
    const next = !settings.autoReverify;
    onUpdateSettings({ autoReverify: next });
    if (!next) {
      setInfoMsg(t(lang, 'Auto re-verify is OFF.', 'Auto re-verify OFF ho gaya.'));
      return;
    }
    const list = tracks.filter((tr) => tr.confidence !== 'manual');
    if (list.length === 0) {
      setInfoMsg(
        t(
          lang,
          'Auto re-verify is ON. After scan, songs will be checked freshly when internet connects.',
          'Auto re-verify ON hai. Internet connect hone par gaane dobara fresh verify honge.'
        )
      );
      return;
    }
    if (!navigator.onLine) {
      setInfoMsg(
        t(
          lang,
          'Auto re-verify is ON. You are offline now — songs will be re-verified as soon as internet connects.',
          'Auto re-verify ON hai. Abhi internet nahi hai — connect hote hi gaane dobara verify honge.'
        )
      );
      return;
    }
    void runOnlineLookup(list, true, true);
  };

  const handleOnlineLookup = async (scope: 'unknown' | 'all', forceRefresh = true) => {
    const targets = tracks.filter((tr) =>
      scope === 'unknown'
        ? tr.confidence !== 'manual' && (tr.assignedCategory === 'unknown' || tr.confidence === 'low')
        : tr.confidence !== 'manual'
    );
    if (targets.length === 0) {
      setInfoMsg(
        t(
          lang,
          'No Unknown/Low-confidence songs left to look up! Use "Re-verify All Fresh" to double-check everything.',
          'Koi Unknown gaana nahi bacha! Sabhi gaano ko dobara verify karne ke liye "Sabhi Dobara Verify" dabayein.'
        )
      );
      return;
    }
    await runOnlineLookup(targets, false, forceRefresh);
  };

  // ========== RE-MATCH & OVERRIDE ==========
  const handleRematchAll = () => {
    setTracks((prev) =>
      prev.map((tr) => {
        if (tr.confidence === 'manual') return tr;
        if (tr.onlineLookup?.found) {
          const om = classifyOnlineResult(tr.onlineLookup, allLabels);
          if (om.category !== 'unknown') {
            return {
              ...tr,
              detectedCategory: om.category,
              assignedCategory: om.category,
              confidence: om.confidence,
              matchedBy: om.matchedBy,
              matchedTerm: om.matchedTerm,
            };
          }
        }
        const m = classifyTrack(tr.fileName, tr.relativePath, tr.metadata, allLabels);
        return {
          ...tr,
          detectedCategory: m.category,
          assignedCategory: m.category,
          confidence: m.confidence,
          matchedBy: m.matchedBy,
          matchedTerm: m.matchedTerm,
        };
      })
    );
    setInfoMsg(t(lang, 'Re-evaluated all songs with latest label database!', 'Latest label rules ke saath sabhi gaane dobara match kiye gaye!'));
  };

  const handleOverride = (trackId: string, newCat: LicenseCategory) => {
    setTracks((prev) =>
      prev.map((tr) =>
        tr.id === trackId
          ? {
              ...tr,
              assignedCategory: newCat,
              confidence: 'manual',
              matchedBy: t(lang, 'Manual user override', 'Manually change kiya gaya'),
            }
          : tr
      )
    );
  };

  const toggleSelectVisible = (checked: boolean) => {
    const visibleIds = new Set(visibleTracks.map((v) => v.id));
    setTracks((prev) =>
      prev.map((tr) => (visibleIds.has(tr.id) ? { ...tr, selected: checked } : tr))
    );
  };

  // ========== EXECUTE SORT ==========
  const handleExecuteSort = async () => {
    if (selectedTracks.length === 0) {
      setErrorMsg(t(lang, 'Select at least 1 song first.', 'Kam se kam 1 gaana select karein.'));
      return;
    }
    resetMessages();
    setBusy(true);
    setProgressPct(0);

    try {
      if (mode === 'demo' || tracks[0]?.source === 'demo') {
        const simResults: OperationResultItem[] = selectedTracks.map((tr) => ({
          trackId: tr.id,
          fileName: tr.fileName,
          targetFolder: settings.folderNames[tr.assignedCategory],
          category: tr.assignedCategory,
          action: 'demo',
          status: 'success',
          message: `[Demo] Would ${action.toUpperCase()} → /${settings.folderNames[tr.assignedCategory]}/`,
        }));
        setResults(simResults);
        setInfoMsg(
          t(
            lang,
            `Demo simulation complete! ${simResults.length} tracks mapped to separate license folders.`,
            `Demo simulation complete! ${simResults.length} gaane alag licence folders me sort hone ke liye ready dikhaye gaye.`
          )
        );
        return;
      }

      if (tracks[0]?.source === 'gdrive') {
        if (!googleToken) throw new Error('Google Drive session expired. Please reconnect.');
        const { results: gRes, undoRecord } = await executeGoogleDriveSort(
          googleToken,
          currentDriveFolder.id,
          tracks,
          settings.folderNames,
          action,
          (done, total, name) => {
            setProgressPct(Math.round((done / total) * 100));
            setProgressText(`${action === 'move' ? 'Moving' : 'Copying'} (${done}/${total}): ${name}`);
          }
        );
        setResults(gRes);
        if (undoRecord) onPushUndo(undoRecord);
        const ok = gRes.filter((r) => r.status === 'success').length;
        const fail = gRes.filter((r) => r.status === 'error').length;
        setInfoMsg(
          t(
            lang,
            `Google Drive ${action} complete: ${ok} succeeded, ${fail} failed.`,
            `Google Drive ${action} poora hua: ${ok} success, ${fail} error.`
          )
        );
        return;
      }

      if (localDirHandle) {
        const lRes = await executeLocalSort(
          localDirHandle,
          tracks,
          settings.folderNames,
          action,
          (done, total, name) => {
            setProgressPct(Math.round((done / total) * 100));
            setProgressText(`${action === 'move' ? 'Moving' : 'Copying'} (${done}/${total}): ${name}`);
          }
        );
        setResults(lRes);
        const ok = lRes.filter((r) => r.status === 'success').length;
        const fail = lRes.filter((r) => r.status === 'error').length;
        setInfoMsg(
          t(
            lang,
            `Local folder ${action} complete: ${ok} succeeded, ${fail} failed.`,
            `Local folder ${action} poora hua: ${ok} success, ${fail} error.`
          )
        );
      } else {
        // Fallback: Pack organized ZIP for mobile / uploaded files
        const { included, results: zRes } = await downloadOrganizedZip(
          tracks,
          settings.folderNames,
          (pct, text) => {
            setProgressPct(pct);
            setProgressText(text);
          }
        );
        setResults(zRes);
        setInfoMsg(
          t(
            lang,
            `Organized ZIP downloaded with ${included} songs sorted into separate folders + CSV report!`,
            `Organized ZIP download ho gaya (${included} gaane alag folders me + CSV report)!`
          )
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sort operation failed.');
    } finally {
      setBusy(false);
      setProgressText('');
      setProgressPct(null);
    }
  };

  const handleDownloadZip = async () => {
    if (selectedTracks.length === 0) return;
    resetMessages();
    setBusy(true);
    try {
      const { included, results: zRes } = await downloadOrganizedZip(
        tracks,
        settings.folderNames,
        (pct, text) => {
          setProgressPct(pct);
          setProgressText(text);
        }
      );
      setResults(zRes);
      setInfoMsg(
        t(
          lang,
          `Downloaded ZIP with ${included} sorted songs & license report!`,
          `${included} gaano aur CSV report ka ZIP download ho gaya!`
        )
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to build ZIP.');
    } finally {
      setBusy(false);
      setProgressText('');
      setProgressPct(null);
    }
  };

  const handleUndoGDrive = async (rec: UndoRecord) => {
    if (!googleToken) {
      setErrorMsg(
        t(
          lang,
          'Reconnect Google Drive first to undo this move.',
          'Undo karne ke liye pehle Google Drive connect karein.'
        )
      );
      return;
    }
    setBusy(true);
    setProgressText(t(lang, 'Restoring files to original Drive folder...', 'Files ko purane Drive folder me wapas bhej rahe hain...'));
    try {
      const { restored, failed } = await undoGoogleDriveMove(googleToken, rec, (d, tot) => {
        setProgressPct(Math.round((d / tot) * 100));
      });
      onRemoveUndo(rec.id);
      setInfoMsg(
        t(
          lang,
          `Undo complete: ${restored} files restored, ${failed} failed.`,
          `Undo complete: ${restored} files wapas aa gayi, ${failed} failed.`
        )
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Undo failed.');
    } finally {
      setBusy(false);
      setProgressText('');
      setProgressPct(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-white md:text-3xl">
            {t(lang, 'Auto Drive & Folder Sorter', 'Auto Drive & Folder Song Sorter')}
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            {t(
              lang,
              'Step 1: Scan Drive/Folder → Step 2: Review Preview → Step 3: Copy or Move into separate license folders.',
              'Step 1: Folder scan karein → Step 2: Preview check karein → Step 3: Alag licence folders me Copy ya Move karein.'
            )}
          </p>
        </div>

        <button
          onClick={() => setShowFolderSettings((v) => !v)}
          className="inline-flex w-fit items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
        >
          <Settings2 className="h-4 w-4 text-indigo-300" />
          {t(lang, 'Folder Names', 'Folder Naam')}
        </button>
      </div>

      {/* Customizable Folder Names */}
      {showFolderSettings && (
        <div className="glass-card rounded-2xl p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-300">
              {t(lang, 'Destination Subfolder Names', 'Alag Folders ke Naam')}
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={settings.includeSubfolders}
                onChange={(e) => onUpdateSettings({ includeSubfolders: e.target.checked })}
                className="rounded border-slate-600 bg-slate-900 accent-indigo-500"
              />
              {t(lang, 'Include subfolders while scanning', 'Subfolders ke andar bhi scan karein')}
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            {(['novex', 'ppl', 'verify', 'royalty_free', 'unknown'] as LicenseCategory[]).map((cat) => (
              <div key={cat}>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                  {CATEGORY_META[cat].shortEn}
                </label>
                <input
                  value={settings.folderNames[cat]}
                  onChange={(e) =>
                    onUpdateSettings({
                      folderNames: {
                        ...settings.folderNames,
                        [cat]: e.target.value.replace(/[\\/:*?"<>|]/g, '_'),
                      },
                    })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Mode Switcher */}
      <div className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-800 bg-slate-900/60 p-1.5">
        <button
          onClick={() => {
            setMode('local');
            resetMessages();
          }}
          className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold transition md:text-sm ${
            mode === 'local'
              ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/20'
              : 'text-slate-400 hover:text-slate-100'
          }`}
        >
          <HardDrive className="h-4 w-4 shrink-0" />
          <span className="truncate">{t(lang, 'Local Folder', 'Local Folder')}</span>
        </button>
        <button
          onClick={() => {
            setMode('gdrive');
            resetMessages();
          }}
          className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold transition md:text-sm ${
            mode === 'gdrive'
              ? 'bg-sky-500 text-white shadow-lg shadow-sky-500/20'
              : 'text-slate-400 hover:text-slate-100'
          }`}
        >
          <Cloud className="h-4 w-4 shrink-0" />
          <span className="truncate">{t(lang, 'Google Drive', 'Google Drive')}</span>
        </button>
        <button
          onClick={() => {
            setMode('demo');
            resetMessages();
          }}
          className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold transition md:text-sm ${
            mode === 'demo'
              ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20'
              : 'text-slate-400 hover:text-slate-100'
          }`}
        >
          <FolderPlus className="h-4 w-4 shrink-0" />
          <span className="truncate">{t(lang, 'Demo Try', 'Demo Try')}</span>
        </button>
      </div>

      {/* Mode Control Panel */}
      <section className="glass-card rounded-2xl p-5">
        {mode === 'local' && (
          <div className="space-y-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="text-base font-bold text-white">
                  {t(lang, 'Scan Device Folder (Laptop / Mobile)', 'Apne Device ka Music Folder Scan Karein')}
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  {canUseFsPicker
                    ? t(
                        lang,
                        'Direct Folder Mode supported! Reads ID3 tags, creates Novex/PPL subfolders, and copies/moves real audio files safely.',
                        'Direct Folder Mode supported! ID3 tags padh kar seedha aapke folder me Novex/PPL subfolders bana kar Copy/Move karega.'
                      )
                    : t(
                        lang,
                        'Mobile browser fallback active: pick your songs or folder, preview license matches, then download an organized ZIP with separate folders!',
                        'Mobile browser mode: apne gaane ya folder chunein, preview dekhein, aur organized ZIP (alag folders ke saath) download karein!'
                      )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {canUseFsPicker && (
                <button
                  disabled={busy}
                  onClick={handlePickLocalFolder}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-sky-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:brightness-110 disabled:opacity-50"
                >
                  <FolderOpen className="h-4 w-4" />
                  {t(lang, 'Select Folder (Direct Move/Copy)', 'Folder Chunein (Direct Move/Copy)')}
                </button>
              )}

              <button
                disabled={busy}
                onClick={() => folderFallbackRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm font-semibold text-slate-100 transition hover:bg-slate-700 disabled:opacity-50"
              >
                <Folder className="h-4 w-4 text-amber-300" />
                {t(lang, 'Pick Folder (ZIP Export)', 'Folder Chunein (ZIP Banayein)')}
              </button>

              <button
                disabled={busy}
                onClick={() => filePickerRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm font-semibold text-slate-100 transition hover:bg-slate-700 disabled:opacity-50"
              >
                <Upload className="h-4 w-4 text-emerald-300" />
                {t(lang, 'Pick Audio Files', 'Gaane Select Karein')}
              </button>

              <input
                ref={folderFallbackRef}
                type="file"
                multiple
                accept="audio/*"
                // @ts-expect-error webkitdirectory is supported in Chromium/Safari
                webkitdirectory=""
                onChange={handleFallbackFiles}
                className="hidden"
              />
              <input
                ref={filePickerRef}
                type="file"
                multiple
                accept="audio/*,.mp3,.wav,.m4a,.aac,.flac,.ogg,.opus"
                onChange={handleFallbackFiles}
                className="hidden"
              />
            </div>
          </div>
        )}

        {mode === 'gdrive' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-white">
                  {t(lang, 'Connect Google Drive (OAuth 2.0)', 'Google Drive Connect Karein')}
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  {t(
                    lang,
                    '100% client-side Drive API v3. Browse Drive folders, scan audio files, create Novex/PPL folders & move/copy with Undo!',
                    'Direct aapke browser se Google Drive connect hota hai. Folder choose karein, gaane scan karein aur alag folders me Move/Copy karein!'
                  )}
                </p>
              </div>
              <button
                onClick={() => setShowGoogleGuide(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/20"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                {t(lang, 'Setup Guide (Free)', 'Setup Guide (Free)')}
              </button>
            </div>

            {!googleToken ? (
              <div className="flex flex-col gap-3 md:flex-row">
                <input
                  value={settings.googleClientId}
                  onChange={(e) => onUpdateSettings({ googleClientId: e.target.value })}
                  placeholder="xxxxxxxxxxxx.apps.googleusercontent.com"
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none md:text-sm"
                />
                <button
                  disabled={busy}
                  onClick={handleGoogleConnect}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-sky-500/20 hover:brightness-110 disabled:opacity-50"
                >
                  <Cloud className="h-4 w-4" />
                  {t(lang, 'Sign in with Google', 'Google Login Karein')}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-200">
                  <div className="flex flex-wrap items-center gap-1 font-medium">
                    <CheckCircle2 className="mr-1 h-4 w-4 text-emerald-400" />
                    {driveBreadcrumb.map((bc, idx) => (
                      <span key={bc.id} className="inline-flex items-center gap-1">
                        {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-slate-400" />}
                        <button
                          onClick={() => handleBreadcrumbClick(idx)}
                          className="hover:underline font-semibold"
                        >
                          {bc.name}
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => loadFoldersFor(googleToken, currentDriveFolder.id)}
                      className="rounded-lg bg-slate-900/60 p-1.5 text-slate-200 hover:bg-slate-800"
                      title="Refresh folders"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${loadingFolders ? 'animate-spin' : ''}`} />
                    </button>
                    <button
                      onClick={() => {
                        setGoogleToken('');
                        setDriveFolders([]);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900/60 px-2 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20"
                    >
                      <LogOut className="h-3 w-3" />
                      {t(lang, 'Disconnect', 'Logout')}
                    </button>
                  </div>
                </div>

                {/* Folder Browser Grid */}
                <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950/60 p-2 scrollbar-thin">
                  {loadingFolders ? (
                    <div className="flex items-center justify-center gap-2 py-6 text-xs text-slate-400">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {t(lang, 'Loading Drive folders...', 'Drive folders load ho rahe hain...')}
                    </div>
                  ) : driveFolders.length === 0 ? (
                    <div className="py-5 text-center text-xs text-slate-400">
                      {t(
                        lang,
                        'No subfolders inside here. Tap "Scan This Folder" below to scan songs directly!',
                        'Is folder ke andar aur folders nahi hain. Neeche "Scan This Folder" dabayein!'
                      )}
                    </div>
                  ) : (
                    <div className="grid gap-1.5 sm:grid-cols-2 md:grid-cols-3">
                      {driveFolders.map((f) => (
                        <button
                          key={f.id}
                          onClick={() => handleEnterDriveFolder(f)}
                          className="flex items-center gap-2 rounded-lg border border-slate-800/80 bg-slate-900/80 px-3 py-2 text-left text-xs font-medium text-slate-200 transition hover:border-sky-500/40 hover:bg-slate-800"
                        >
                          <Folder className="h-4 w-4 shrink-0 text-amber-300" />
                          <span className="truncate">{f.name}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    disabled={busy}
                    onClick={handleScanGoogleDrive}
                    className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-sky-500/20 hover:bg-sky-400 disabled:opacity-50"
                  >
                    <Search className="h-4 w-4" />
                    {t(
                      lang,
                      `Scan "${currentDriveFolder.name}"`,
                      `"${currentDriveFolder.name}" Scan Karein`
                    )}
                  </button>

                  {undoRecords.length > 0 && (
                    <button
                      disabled={busy}
                      onClick={() => handleUndoGDrive(undoRecords[0])}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/20"
                    >
                      <Undo2 className="h-4 w-4" />
                      {t(
                        lang,
                        `Undo Last Move (${undoRecords[0].items.length})`,
                        `Pichhla Move Undo Karein (${undoRecords[0].items.length})`
                      )}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {mode === 'demo' && (
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-base font-bold text-white">
                {t(lang, 'Try Demo DJ Playlist (16 Real Indian Songs)', 'Demo DJ Playlist Try Karein (16 Songs)')}
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                {t(
                  lang,
                  'Test automatic classification across Saregama, Zee, YRF, Tips, T-Series, Sony, Universal, Warner, Mashups & Royalty-Free without logging in.',
                  'Bina login ya folder select kiye dekhein ki app gaano ko Novex, PPL, Verify aur Royalty-Free me kaise alag karta hai.'
                )}
              </p>
            </div>
            <button
              onClick={runDemoScan}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-400"
            >
              <FolderPlus className="h-4 w-4" />
              {t(lang, 'Load Demo Playlist', 'Demo Playlist Load Karein')}
            </button>
          </div>
        )}
      </section>

      {/* Progress / Status Messages */}
      {busy && (
        <div className="glass-card rounded-2xl border-indigo-500/40 p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3 text-xs font-semibold text-indigo-200">
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-indigo-300" />
              <span className="truncate">{progressText || t(lang, 'Working...', 'Kaam chal raha hai...')}</span>
            </div>
            {lookupAbortRef.current && (
              <button
                onClick={() => lookupAbortRef.current?.abort()}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/25"
              >
                <X className="h-3 w-3" />
                {t(lang, 'Stop', 'Rokein')}
              </button>
            )}
          </div>
          {progressPct !== null && (
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-sky-400 transition-all duration-200"
                style={{ width: `${Math.min(100, progressPct)}%` }}
              />
            </div>
          )}
        </div>
      )}

      {errorMsg && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      {infoMsg && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-200">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <span>{infoMsg}</span>
        </div>
      )}

      {/* PREVIEW & SORT WORKSPACE */}
      {tracks.length > 0 && (
        <section className="space-y-4">
          {/* Summary Pills (Clickable Filters) */}
          <div className="grid grid-cols-3 gap-2 md:grid-cols-6">
            <button
              onClick={() => setFilterCat('all')}
              className={`rounded-xl border px-3 py-2.5 text-left transition ${
                filterCat === 'all'
                  ? 'border-indigo-500/60 bg-indigo-500/20'
                  : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
              }`}
            >
              <div className="text-[11px] font-medium text-slate-400">{t(lang, 'All Songs', 'Sabhi')}</div>
              <div className="text-lg font-extrabold text-white">{tracks.length}</div>
            </button>
            {(['novex', 'ppl', 'verify', 'royalty_free', 'unknown'] as LicenseCategory[]).map((cat) => {
              const meta = CATEGORY_META[cat];
              return (
                <button
                  key={cat}
                  onClick={() => setFilterCat(cat)}
                  className={`rounded-xl border px-3 py-2.5 text-left transition ${
                    filterCat === cat
                      ? `${meta.borderClass} ${meta.bgSoftClass}`
                      : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
                  }`}
                >
                  <div className={`text-[11px] font-semibold ${meta.colorClass}`}>
                    {lang === 'hi' ? meta.shortHi : meta.shortEn}
                  </div>
                  <div className="text-lg font-extrabold text-white">{counts[cat]}</div>
                </button>
              );
            })}
          </div>

          {/* Action Bar (Safe Preview -> Choose Copy/Move -> Execute) */}
          <div className="glass-card flex flex-col gap-4 rounded-2xl border-indigo-500/30 p-4 md:flex-row md:items-center md:justify-between">
            <div className="space-y-1">
              <div className="text-xs font-bold text-white">
                {t(lang, 'Source:', 'Source:')} <span className="text-indigo-300">{sourceName}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-slate-400">{t(lang, 'Action:', 'Action chunein:')}</span>
                <button
                  onClick={() => {
                    setAction('copy');
                    onUpdateSettings({ defaultAction: 'copy' });
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-semibold transition ${
                    action === 'copy'
                      ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-200'
                      : 'border-slate-700 bg-slate-900 text-slate-400'
                  }`}
                >
                  <Copy className="h-3 w-3" />
                  {t(lang, 'Copy (Safe)', 'Copy (Safe)')}
                </button>
                <button
                  onClick={() => {
                    setAction('move');
                    onUpdateSettings({ defaultAction: 'move' });
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-semibold transition ${
                    action === 'move'
                      ? 'border-amber-500/60 bg-amber-500/20 text-amber-200'
                      : 'border-slate-700 bg-slate-900 text-slate-400'
                  }`}
                >
                  <MoveRight className="h-3 w-3" />
                  {t(lang, 'Move', 'Move')}
                </button>
                <span className="text-[11px] text-slate-400">
                  ({selectedTracks.length} {t(lang, 'selected', 'selected')})
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                disabled={busy}
                onClick={toggleAutoReverify}
                role="switch"
                aria-checked={settings.autoReverify}
                title="When ON, app re-verifies songs freshly on internet reconnect (and right now if online)"
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                  settings.autoReverify
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                    : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <span
                  className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition ${
                    settings.autoReverify ? 'bg-emerald-500' : 'bg-slate-600'
                  }`}
                >
                  <span
                    className={`inline-block h-3 w-3 transform rounded-full bg-white transition ${
                      settings.autoReverify ? 'translate-x-3.5' : 'translate-x-0.5'
                    }`}
                  />
                </span>
                {t(
                  lang,
                  `Auto Re-verify: ${settings.autoReverify ? 'ON' : 'OFF'}`,
                  `Auto Re-verify: ${settings.autoReverify ? 'ON' : 'OFF'}`
                )}
              </button>

              <button
                disabled={busy}
                onClick={() => handleOnlineLookup('unknown', true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/45 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-50"
                title="Look up real record labels online for Unknown songs via iTunes India (Free)"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {t(lang, `Auto-ID Unknown (${counts.unknown})`, `Unknown Dhoondhein (${counts.unknown})`)}
              </button>

              <button
                disabled={busy}
                onClick={() => handleOnlineLookup('all', true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/20 disabled:opacity-50"
                title="Double-check ALL tracks against Apple/iTunes India copyright records"
              >
                <Search className="h-3.5 w-3.5" />
                {t(lang, 'Re-verify All Fresh', 'Sabhi Dobara Verify')}
              </button>

              <button
                onClick={handleRematchAll}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {t(lang, 'Re-match', 'Dobara Match')}
              </button>

              <button
                onClick={() =>
                  downloadTextFile(
                    `SurLicense_Report_${new Date().toISOString().slice(0, 10)}.csv`,
                    buildLicenseReportCsv(tracks, settings.folderNames),
                    'text/csv'
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-300" />
                CSV
              </button>

              {tracks[0]?.source === 'local' && tracks.some((tr) => tr.file) && (
                <button
                  disabled={busy || selectedTracks.length === 0}
                  onClick={handleDownloadZip}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-purple-500/40 bg-purple-500/15 px-3 py-2 text-xs font-semibold text-purple-200 hover:bg-purple-500/25 disabled:opacity-50"
                >
                  <FileArchive className="h-3.5 w-3.5" />
                  ZIP
                </button>
              )}

              <button
                disabled={busy || selectedTracks.length === 0}
                onClick={handleExecuteSort}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-500 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-emerald-500/20 hover:brightness-110 disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                {tracks[0]?.source === 'demo'
                  ? t(lang, 'Preview Sort Result', 'Demo Sort Chalayein')
                  : action === 'move'
                    ? t(lang, `Move (${selectedTracks.length})`, `Move Karein (${selectedTracks.length})`)
                    : t(lang, `Copy (${selectedTracks.length})`, `Copy Karein (${selectedTracks.length})`)}
              </button>
            </div>
          </div>

          {/* Search inside Preview */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t(lang, 'Filter scanned songs...', 'Scanned gaano me khojein...')}
                className="w-full rounded-xl border border-slate-800 bg-slate-900/70 py-2 pl-9 pr-3 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-300">
              <input
                type="checkbox"
                checked={visibleTracks.length > 0 && visibleTracks.every((v) => v.selected)}
                onChange={(e) => toggleSelectVisible(e.target.checked)}
                className="rounded border-slate-600 bg-slate-900 accent-indigo-500"
              />
              {t(lang, 'Select all visible', 'Sabhi select karein')}
            </label>
          </div>

          {/* Preview Track Table / Responsive Cards */}
          <div className="glass-card overflow-hidden rounded-2xl">
            <div className="divide-y divide-slate-800/80">
              {visibleTracks.map((tr) => (
                <div
                  key={tr.id}
                  className="flex flex-col gap-3 p-3.5 transition hover:bg-slate-800/30 md:flex-row md:items-center md:justify-between md:px-4"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <input
                      type="checkbox"
                      checked={tr.selected}
                      onChange={(e) =>
                        setTracks((prev) =>
                          prev.map((x) =>
                            x.id === tr.id ? { ...x, selected: e.target.checked } : x
                          )
                        )
                      }
                      className="mt-1 rounded border-slate-600 bg-slate-900 accent-indigo-500"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-white">
                        {tr.fileName}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400">
                        <span>{formatSize(tr.size)}</span>
                        {tr.metadata.artist && <span>• {tr.metadata.artist}</span>}
                        {tr.metadata.publisher && (
                          <span className="text-amber-300/90">• Tag: {tr.metadata.publisher}</span>
                        )}
                        {!tr.metadata.publisher && tr.metadata.copyright && (
                          <span className="text-amber-300/90">• {tr.metadata.copyright}</span>
                        )}
                        {tr.onlineLookup?.copyright && (
                          <span className="text-emerald-300 font-medium">
                            • Online: {tr.onlineLookup.copyright}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span
                          className={`rounded px-1.5 py-0.5 font-semibold uppercase ${
                            tr.confidence === 'high'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : tr.confidence === 'manual'
                                ? 'bg-indigo-500/20 text-indigo-300'
                                : tr.confidence === 'medium'
                                  ? 'bg-amber-500/15 text-amber-300'
                                  : 'bg-slate-700/60 text-slate-300'
                          }`}
                        >
                          {tr.confidence}
                        </span>
                        <span className="truncate text-slate-400">{tr.matchedBy}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2 pl-7 md:pl-0">
                    <CategoryBadge category={tr.assignedCategory} lang={lang} />
                    <select
                      value={tr.assignedCategory}
                      onChange={(e) => handleOverride(tr.id, e.target.value as LicenseCategory)}
                      aria-label="Override license folder"
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
                    >
                      <option value="novex">→ {settings.folderNames.novex}</option>
                      <option value="ppl">→ {settings.folderNames.ppl}</option>
                      <option value="verify">→ {settings.folderNames.verify}</option>
                      <option value="royalty_free">→ {settings.folderNames.royalty_free}</option>
                      <option value="unknown">→ {settings.folderNames.unknown}</option>
                    </select>
                  </div>
                </div>
              ))}
              {visibleTracks.length === 0 && (
                <div className="p-8 text-center text-xs text-slate-400">
                  {t(lang, 'No tracks match your filter.', 'Is filter me koi gaana nahi hai.')}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* EXECUTION RESULTS LOG */}
      {results.length > 0 && (
        <section className="glass-card rounded-2xl p-5">
          <h2 className="mb-3 text-sm font-bold text-white">
            {t(lang, 'Sort Execution Log', 'Sort Execution Report')} ({results.length})
          </h2>
          <div className="max-h-72 space-y-1.5 overflow-y-auto scrollbar-thin">
            {results.map((r, i) => (
              <div
                key={`${r.trackId}-${i}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-2 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <span className="font-semibold text-slate-100">{r.fileName}</span>
                  <div className="text-[11px] text-slate-400">{r.message}</div>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                    r.status === 'success'
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : r.status === 'skipped'
                        ? 'bg-amber-500/15 text-amber-300'
                        : 'bg-rose-500/15 text-rose-300'
                  }`}
                >
                  {r.status}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <GoogleSetupModal open={showGoogleGuide} onClose={() => setShowGoogleGuide(false)} lang={lang} />
    </div>
  );
}
