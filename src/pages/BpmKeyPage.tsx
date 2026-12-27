import {
  AlertTriangle,
  CheckCircle2,
  FolderOpen,
  Loader2,
  Music,
  Pause,
  Pencil,
  Play,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n';
import { CamelotChart } from '../components/CamelotChart';
import {
  analyzeAudioFile,
  buildRenamedFileName,
  ensureDirWritePermission,
  hasDirWritePermission,
  MUSIC_STYLES,
  musicStyleFolder,
  musicStyleLabel,
  moveLocalFileToFolder,
  RENAME_PATTERNS,
  renameLocalFile,
  type AnalysisConfidence,
  type AudioAnalysisResult,
  type MusicStyleId,
  type RenamePattern,
} from '../lib/audioAnalysis';
import {
  pickAndroidFolder,
  readAndroidFile,
  renameAndroidFile,
  supportsAndroidFolder,
} from '../lib/androidFolder';
import { isAudioFileName } from '../lib/audioTags';
import { pickLocalDirectory, supportsDirectoryPicker } from '../lib/localDrive';
import type { Language } from '../types';

interface BpmTrack {
  id: string;
  fileName: string;
  file?: File;
  nativeUri?: string;
  nativeSize?: number;
  fileHandle?: FileSystemFileHandle;
  dirHandle?: FileSystemDirectoryHandle;
  status: 'queued' | 'analyzing' | 'done' | 'error';
  result?: AudioAnalysisResult;
  error?: string;
  renamed?: boolean;
  styleMoved?: boolean;
  styleOverride?: MusicStyleId;
}

/** Get the audio file for analysis or playback (loaded from the Android folder when needed). */
async function ensureTrackFile(tr: BpmTrack): Promise<File> {
  if (tr.file) return tr.file;
  if (tr.nativeUri) {
    return readAndroidFile({ uri: tr.nativeUri, name: tr.fileName, size: tr.nativeSize ?? 0 });
  }
  throw new Error('File is not readable.');
}

interface Props {
  lang: Language;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

const CONF_COLOR: Record<AnalysisConfidence, string> = {
  high: 'text-emerald-300',
  medium: 'text-amber-300',
  low: 'text-[#D4A5B0]',
};

async function collectAudioFiles(root: FileSystemDirectoryHandle): Promise<BpmTrack[]> {
  const out: BpmTrack[] = [];
  let counter = 0;

  async function walk(dir: FileSystemDirectoryHandle, depth: number) {
    const iter = (
      dir as unknown as {
        values: () => AsyncIterable<FileSystemFileHandle | FileSystemDirectoryHandle>;
      }
    ).values();
    for await (const handle of iter) {
      if (out.length >= 300) return;
      if (handle.name.startsWith('.')) continue;
      if (handle.kind === 'directory') {
        if (depth < 3) await walk(handle as FileSystemDirectoryHandle, depth + 1);
      } else {
        const fh = handle as FileSystemFileHandle;
        if (!isAudioFileName(fh.name)) continue;
        try {
          const file = await fh.getFile();
          counter++;
          out.push({
            id: `folder-${counter}-${fh.name}`,
            fileName: fh.name,
            file,
            fileHandle: fh,
            dirHandle: dir,
            status: 'queued',
          });
        } catch {
          // Skip unreadable files.
        }
      }
    }
  }

  await walk(root, 0);
  return out;
}

export function BpmKeyPage({ lang }: Props) {
  const [tracks, setTracks] = useState<BpmTrack[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number; current: string } | null>(null);
  const [folderName, setFolderName] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [autoRename, setAutoRename] = useState<boolean>(() => {
    try {
      return localStorage.getItem('surlicense_auto_rename') !== 'off';
    } catch {
      return true;
    }
  });
  const [renamePattern, setRenamePattern] = useState<RenamePattern>(() => {
    try {
      const saved = localStorage.getItem('surlicense_rename_pattern');
      if (saved && RENAME_PATTERNS.some((p) => p.id === saved)) return saved as RenamePattern;
    } catch {
      // Ignore storage errors.
    }
    return 'original-key-tempo';
  });
  const [autoStyleFolder, setAutoStyleFolder] = useState<boolean>(() => {
    try {
      return localStorage.getItem('surlicense_auto_style_folders') === 'on';
    } catch {
      return false;
    }
  });
  const [organizing, setOrganizing] = useState(false);
  const [pendingDir, setPendingDir] = useState<FileSystemDirectoryHandle | null>(null);
  const renameOptsRef = useRef({ auto: autoRename, pattern: renamePattern, styleFolder: autoStyleFolder });

  const [activeId, setActiveId] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const idCounter = useRef(0);

  const pickerSupported = supportsDirectoryPicker();
  const androidFolderSupported = supportsAndroidFolder();

  useEffect(() => {
    return () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    };
  }, []);

  useEffect(() => {
    renameOptsRef.current = { auto: autoRename, pattern: renamePattern, styleFolder: autoStyleFolder };
    try {
      localStorage.setItem('surlicense_auto_rename', autoRename ? 'on' : 'off');
      localStorage.setItem('surlicense_rename_pattern', renamePattern);
      localStorage.setItem('surlicense_auto_style_folders', autoStyleFolder ? 'on' : 'off');
    } catch {
      // Ignore storage errors.
    }
  }, [autoRename, renamePattern, autoStyleFolder]);

  const stopPlayback = () => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
    setActiveId(null);
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  };

  const renameOne = async (tr: BpmTrack, pattern: RenamePattern): Promise<boolean> => {
    if (!tr.result) return false;
    const newName = buildRenamedFileName(tr.fileName, tr.result.bpm, tr.result.camelot, pattern);
    if (tr.nativeUri) {
      if (newName === tr.fileName) {
        setTracks((prev) => prev.map((x) => (x.id === tr.id ? { ...x, renamed: true } : x)));
        return true;
      }
      const renamed = await renameAndroidFile(tr.nativeUri, newName);
      setTracks((prev) =>
        prev.map((x) =>
          x.id === tr.id ? { ...x, fileName: renamed.name, nativeUri: renamed.uri, renamed: true } : x
        )
      );
      return true;
    }
    if (!tr.dirHandle || !tr.fileHandle) return false;
    if (newName === tr.fileName) {
      setTracks((prev) => prev.map((x) => (x.id === tr.id ? { ...x, renamed: true } : x)));
      return true;
    }
    const newHandle = await renameLocalFile(tr.dirHandle, tr.fileHandle, newName);
    setTracks((prev) =>
      prev.map((x) =>
        x.id === tr.id ? { ...x, fileName: newHandle.name, fileHandle: newHandle, renamed: true } : x
      )
    );
    return true;
  };

  const analyzeList = async (list: BpmTrack[]) => {
    if (list.length === 0) return;
    setAnalyzing(true);
    setInfoMsg('');
    setErrorMsg('');
    let errors = 0;
    let renamedCount = 0;
    let renameFailed = 0;
    let renameErrorDetail = '';
    let movedCount = 0;
    let styleMoveFailed = 0;
    for (let i = 0; i < list.length; i++) {
      const tr = list[i];
      setProgress({ done: i, total: list.length, current: tr.fileName });
      setTracks((prev) => prev.map((x) => (x.id === tr.id ? { ...x, status: 'analyzing' } : x)));
      await new Promise((r) => setTimeout(r, 20));
      try {
        const file = await ensureTrackFile(tr);
        const result = await analyzeAudioFile(file);
        setTracks((prev) => prev.map((x) => (x.id === tr.id ? { ...x, status: 'done', result, file } : x)));
        const opts = renameOptsRef.current;
        let current: BpmTrack = { ...tr, file, status: 'done', result };
        if (opts.auto && (current.nativeUri || (current.dirHandle && current.fileHandle))) {
          try {
            const newName = buildRenamedFileName(current.fileName, result.bpm, result.camelot, opts.pattern);
            if (current.nativeUri) {
              if (newName !== current.fileName) {
                const renamed = await renameAndroidFile(current.nativeUri, newName);
                current = { ...current, fileName: renamed.name, nativeUri: renamed.uri, renamed: true };
                setTracks((prev) =>
                  prev.map((x) =>
                    x.id === tr.id ? { ...x, fileName: renamed.name, nativeUri: renamed.uri, renamed: true } : x
                  )
                );
              } else {
                current = { ...current, renamed: true };
                setTracks((prev) => prev.map((x) => (x.id === tr.id ? { ...x, renamed: true } : x)));
              }
              renamedCount++;
            } else if (current.dirHandle && current.fileHandle) {
              if (newName !== current.fileName) {
                const newHandle = await renameLocalFile(current.dirHandle, current.fileHandle, newName);
                current = { ...current, fileName: newHandle.name, fileHandle: newHandle, renamed: true };
                setTracks((prev) =>
                  prev.map((x) =>
                    x.id === tr.id ? { ...x, fileName: newHandle.name, fileHandle: newHandle, renamed: true } : x
                  )
                );
              } else {
                current = { ...current, renamed: true };
                setTracks((prev) => prev.map((x) => (x.id === tr.id ? { ...x, renamed: true } : x)));
              }
              renamedCount++;
            }
          } catch (err) {
            renameFailed++;
            if (!renameErrorDetail) {
              renameErrorDetail = err instanceof Error && err.message ? err.message : '';
            }
          }
        }
        if (opts.styleFolder && current.dirHandle && current.fileHandle) {
          try {
            const moved = await moveLocalFileToFolder(
              current.dirHandle,
              current.fileHandle,
              musicStyleFolder(result.style),
              current.fileName
            );
            setTracks((prev) =>
              prev.map((x) =>
                x.id === tr.id
                  ? {
                      ...x,
                      fileName: moved.fileHandle.name,
                      fileHandle: moved.fileHandle,
                      dirHandle: moved.dirHandle,
                      styleMoved: true,
                    }
                  : x
              )
            );
            movedCount++;
          } catch {
            styleMoveFailed++;
          }
        }
      } catch (err) {
        errors++;
        setTracks((prev) =>
          prev.map((x) =>
            x.id === tr.id
              ? { ...x, status: 'error', error: err instanceof Error ? err.message : 'Analysis failed' }
              : x
          )
        );
      }
      setProgress({ done: i + 1, total: list.length, current: tr.fileName });
    }
    setAnalyzing(false);
    setProgress(null);
    const errorParts: string[] = [];
    if (errors > 0) {
      errorParts.push(
        t(
          lang,
          `${errors} file(s) could not be analysed. Other results are ready.`,
          `${errors} file analyse nahi ho payi. Baaki results ready hain.`
        )
      );
    }
    if (renameFailed > 0) {
      const detail = renameErrorDetail ? ` (${renameErrorDetail})` : '';
      errorParts.push(
        t(
          lang,
          `${renameFailed} file(s) could not be renamed${detail}. Check folder write permission and use the Rename button.`,
          `${renameFailed} file rename nahi ho payi${detail}. Folder write permission check karein aur Rename button use karein.`
        )
      );
    }
    if (styleMoveFailed > 0) {
      errorParts.push(
        t(
          lang,
          `${styleMoveFailed} file(s) could not be moved into style folders. Check folder write permission and use the Save in Style Folders button.`,
          `${styleMoveFailed} file style folder me nahi daali ja payi. Folder write permission check karein aur Style folders me save button use karein.`
        )
      );
    }
    if (errorParts.length > 0) setErrorMsg(errorParts.join(' '));
    const infoParts: string[] = [];
    if (renamedCount > 0) {
      infoParts.push(
        t(
          lang,
          `${renamedCount} file(s) renamed in the original folder with key & BPM.`,
          `${renamedCount} file ka naam original folder me key & BPM ke saath apne aap badal gaya.`
        )
      );
    }
    if (movedCount > 0) {
      infoParts.push(
        t(
          lang,
          `${movedCount} file(s) moved into style folders.`,
          `${movedCount} file style folders me daal di gayi.`
        )
      );
    }
    if (infoParts.length > 0) setInfoMsg(infoParts.join(' '));
  };

  const handlePickFolder = async () => {
    setErrorMsg('');
    setInfoMsg('');
    if (!pickerSupported) {
      if (androidFolderSupported) {
        // Android app: use the native folder plugin (system folder picker).
        try {
          const folder = await pickAndroidFolder();
          if (!folder) return;
          stopPlayback();
          setPendingDir(null);
          setFolderName(folder.folderName);
          if (folder.files.length === 0) {
            setTracks([]);
            setInfoMsg('');
            setErrorMsg(
              t(
                lang,
                'No audio files found in this folder.',
                'Is folder me koi audio file nahi mili.'
              )
            );
            return;
          }
          const stamp = Date.now();
          const fresh: BpmTrack[] = folder.files.map((f, i) => ({
            id: `android-${stamp}-${i}-${f.name}`,
            fileName: f.name,
            nativeUri: f.uri,
            nativeSize: f.size,
            status: 'queued',
          }));
          setTracks(fresh);
          setInfoMsg('');
          await analyzeList(fresh);
        } catch (err) {
          if (err instanceof Error && /cancel/i.test(err.message)) return;
          setInfoMsg('');
          setErrorMsg(err instanceof Error ? err.message : 'Could not open the folder.');
        }
        return;
      }
      setErrorMsg(
        t(
          lang,
          'This browser cannot rename files in a folder. Use Chrome or Edge on desktop, or the SurLicense Android app.',
          'Ye browser original folder me rename nahi kar sakta. Folder rename ke liye desktop Chrome/Edge ya SurLicense Android app use karein.'
        )
      );
      return;
    }
    try {
      const dir = await pickLocalDirectory();
      if (!dir) return;
      stopPlayback();
      setPendingDir(null);
      setInfoMsg(t(lang, 'Reading folder...', 'Folder padha ja raha hai...'));
      const found = await collectAudioFiles(dir);
      setFolderName(dir.name);
      if (found.length === 0) {
        setTracks([]);
        setInfoMsg('');
        setErrorMsg(
          t(
            lang,
            'No audio files found in this folder.',
            'Is folder me koi audio file nahi mili.'
          )
        );
        return;
      }
      setTracks(found);
      setInfoMsg('');
      // The folder may be opened read-only. Ask for write access with a button click,
      // because the browser only shows that prompt directly after a user click.
      const writable = await hasDirWritePermission(dir);
      if (!writable) {
        setPendingDir(dir);
        setInfoMsg(
          t(
            lang,
            'Click "Allow Folder Access" so the app can rename files in this folder.',
            'Files rename karne ki permission dene ke liye "Folder access allow karo" button dabayein.'
          )
        );
        return;
      }
      await analyzeList(found);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setInfoMsg('');
      setErrorMsg(err instanceof Error ? err.message : 'Could not open the folder.');
    }
  };

  const grantFolderAccess = async () => {
    if (!pendingDir) return;
    setErrorMsg('');
    setInfoMsg('');
    try {
      await ensureDirWritePermission(pendingDir);
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message
          ? err.message
          : t(lang, 'Folder write permission was not granted.', 'Folder write permission nahi mili.')
      );
      return;
    }
    const dir = pendingDir;
    setPendingDir(null);
    const found = await collectAudioFiles(dir);
    setFolderName(dir.name);
    setTracks(found);
    await analyzeList(found);
  };

  const addFiles = async (files: File[]) => {
    const audioFiles = files.filter((f) => isAudioFileName(f.name, f.type));
    if (audioFiles.length === 0) {
      setErrorMsg(t(lang, 'No audio files selected.', 'Koi audio file select nahi hui.'));
      return;
    }
    stopPlayback();
    setErrorMsg('');
    setInfoMsg('');
    setFolderName('');
    const fresh: BpmTrack[] = audioFiles.map((file) => {
      idCounter.current++;
      return {
        id: `file-${idCounter.current}-${file.name}`,
        fileName: file.name,
        file,
        status: 'queued',
      };
    });
    setTracks(fresh);
    await analyzeList(fresh);
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    void addFiles(list);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const list = e.dataTransfer.files ? Array.from(e.dataTransfer.files) : [];
    if (list.length > 0) void addFiles(list);
  };

  const handleReanalyze = async () => {
    const fresh: BpmTrack[] = tracks.map((x) => ({
      ...x,
      status: 'queued',
      result: undefined,
      error: undefined,
      renamed: false,
      styleMoved: false,
      styleOverride: undefined,
    }));
    setTracks(fresh);
    await analyzeList(fresh);
  };

  const togglePlay = async (track: BpmTrack) => {
    const audio = audioRef.current;
    if (!audio) return;
    if (activeId === track.id) {
      if (audio.paused) {
        try {
          await audio.play();
        } catch {
          setErrorMsg(t(lang, 'Could not play this file.', 'Ye file play nahi ho payi.'));
        }
      } else {
        audio.pause();
      }
      return;
    }
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    let clip: File;
    try {
      clip = await ensureTrackFile(track);
    } catch {
      setErrorMsg(t(lang, 'Could not play this file.', 'Ye file play nahi ho payi.'));
      return;
    }
    const url = URL.createObjectURL(clip);
    urlRef.current = url;
    audio.src = url;
    setActiveId(track.id);
    setCurrentTime(0);
    setDuration(track.result?.durationSeconds || 0);
    try {
      await audio.play();
    } catch {
      setErrorMsg(t(lang, 'Could not play this file.', 'Ye file play nahi ho payi.'));
    }
  };

  const seek = (value: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = value;
    setCurrentTime(value);
  };

  const renameTracks = async (list: BpmTrack[]) => {
    const eligible = list.filter(
      (x) => x.status === 'done' && x.result && (x.nativeUri || (x.dirHandle && x.fileHandle)) && !x.renamed
    );
    if (eligible.length === 0) return;
    // Ask for folder write access first, while the click still counts as a user action.
    const firstDir = eligible.find((x) => !x.nativeUri && x.dirHandle)?.dirHandle;
    if (firstDir) {
      try {
        await ensureDirWritePermission(firstDir);
      } catch (err) {
        setErrorMsg(
          err instanceof Error && err.message
            ? err.message
            : t(lang, 'Folder write permission was not granted.', 'Folder write permission nahi mili.')
        );
        return;
      }
    }
    const ok = window.confirm(
      t(
        lang,
        `Rename ${eligible.length} file(s) in the original folder with BPM and key?\nOld file names will be replaced.`,
        `Original folder me ${eligible.length} file ka naam BPM aur Key ke saath badal dein?\nPurane naam hat jayenge.`
      )
    );
    if (!ok) return;
    setRenaming(true);
    setErrorMsg('');
    setInfoMsg('');
    let success = 0;
    let failed = 0;
    let firstError = '';
    for (let i = 0; i < eligible.length; i++) {
      const tr = eligible[i];
      setInfoMsg(
        t(
          lang,
          `Renaming ${i + 1}/${eligible.length}: ${tr.fileName}`,
          `Rename ho raha hai ${i + 1}/${eligible.length}: ${tr.fileName}`
        )
      );
      try {
        const ok = await renameOne(tr, renamePattern);
        if (ok) success++;
        else failed++;
      } catch (err) {
        failed++;
        if (!firstError && err instanceof Error && err.message) firstError = err.message;
      }
      await new Promise((r) => setTimeout(r, 10));
    }
    setRenaming(false);
    setInfoMsg('');
    if (failed > 0) {
      const detail = firstError ? ` (${firstError})` : '';
      setErrorMsg(
        t(
          lang,
          `${success} file(s) renamed, ${failed} failed${detail}. Check folder write permission.`,
          `${success} file rename hui, ${failed} fail hui${detail}. Folder write permission check karein.`
        )
      );
    } else {
      setInfoMsg(
        t(
          lang,
          `${success} file(s) renamed in the original folder with BPM & key.`,
          `${success} file ka naam original folder me BPM & key ke saath badal gaya.`
        )
      );
    }
  };

  const organizeTracks = async (list: BpmTrack[]) => {
    const eligible = list.filter(
      (x) => x.status === 'done' && x.result && x.dirHandle && x.fileHandle && !x.styleMoved
    );
    if (eligible.length === 0) return;
    const ok = window.confirm(
      t(
        lang,
        `Save ${eligible.length} file(s) into separate folders by style inside the original folder?\nFolders like EDM-Dance, Pop, Hip-Hop-Trap, Rock and Slow-Ballad will be created.`,
        `Original folder me ${eligible.length} file ko style ke hisaab se alag folders me save karein?\nEDM-Dance, Pop, Hip-Hop-Trap, Rock aur Slow-Ballad jaise folders ban jayenge.`
      )
    );
    if (!ok) return;
    setOrganizing(true);
    setErrorMsg('');
    setInfoMsg('');
    let success = 0;
    let failed = 0;
    for (let i = 0; i < eligible.length; i++) {
      const tr = eligible[i];
      setInfoMsg(
        t(
          lang,
          `Saving ${i + 1}/${eligible.length}: ${tr.fileName}`,
          `Save ho raha hai ${i + 1}/${eligible.length}: ${tr.fileName}`
        )
      );
      try {
        const styleId = tr.styleOverride ?? tr.result!.style;
        const moved = await moveLocalFileToFolder(
          tr.dirHandle!,
          tr.fileHandle!,
          musicStyleFolder(styleId),
          tr.fileName
        );
        setTracks((prev) =>
          prev.map((x) =>
            x.id === tr.id
              ? {
                  ...x,
                  fileName: moved.fileHandle.name,
                  fileHandle: moved.fileHandle,
                  dirHandle: moved.dirHandle,
                  styleMoved: true,
                }
              : x
          )
        );
        success++;
      } catch {
        failed++;
      }
      await new Promise((r) => setTimeout(r, 10));
    }
    setOrganizing(false);
    setInfoMsg('');
    if (failed > 0) {
      setErrorMsg(
        t(
          lang,
          `${success} file(s) saved in style folders, ${failed} failed. Check folder write permission.`,
          `${success} file style folders me save hui, ${failed} fail hui. Folder write permission check karein.`
        )
      );
    } else {
      setInfoMsg(
        t(
          lang,
          `${success} file(s) saved in separate style folders.`,
          `${success} file style ke alag folders me save ho gayi.`
        )
      );
    }
  };

  const activeTrack = activeId ? tracks.find((x) => x.id === activeId) : undefined;
  const detectedCamelot = tracks
    .filter((x) => x.status === 'done' && x.result)
    .map((x) => x.result!.camelot);
  const renameableCount = tracks.filter(
    (x) => x.status === 'done' && x.result && (x.nativeUri || (x.dirHandle && x.fileHandle)) && !x.renamed
  ).length;
  const styleOrganizeableCount = tracks.filter(
    (x) => x.status === 'done' && x.result && x.dirHandle && x.fileHandle && !x.styleMoved
  ).length;
  const exampleRenamed = buildRenamedFileName('Song Name.mp3', 128, '8A', renamePattern);

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Music className="h-6 w-6 text-amber-300" />
        <h1 className="text-xl font-extrabold text-white md:text-2xl">
          {t(lang, 'BPM & Key Analyser', 'BPM & Key Analyser')}
        </h1>
      </div>
      <p className="text-sm text-[#D4A5B0]">
        {t(
          lang,
          'Add your songs to detect BPM and musical key. Files loaded with "Choose Folder" are renamed in the original folder with key and BPM, like Mixed In Key.',
          'Apne gaane daalein aur BPM aur key check karein. "Folder chuno" se load hui files original folder me key aur BPM ke saath apne aap rename hoti hain, jaise Mixed In Key me hota hai.'
        )}
      </p>

      {/* Controls */}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        className="rounded-2xl border border-dashed border-[#8B3A4A] bg-[#5C1A2E]/50 p-4"
      >
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handlePickFolder}
            disabled={analyzing || renaming || organizing}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 px-4 py-2 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-50"
          >
            <FolderOpen className="h-4 w-4" />
            {t(lang, 'Choose Folder (rename enabled)', 'Folder chuno (rename ke saath)')}
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={analyzing || renaming || organizing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#8B3A4A] bg-[#6B1F2A]/80 px-4 py-2 text-sm font-semibold text-[#F5E6EA] hover:bg-[#7B2D3B] disabled:opacity-50"
          >
            <Upload className="h-4 w-4" />
            {t(lang, 'Choose Song Files', 'Song files chuno')}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="audio/*,.mp3,.wav,.m4a,.aac,.flac,.ogg,.opus"
            className="hidden"
            onChange={handleFileInput}
          />
          {pendingDir && (
            <button
              onClick={() => void grantFolderAccess()}
              disabled={analyzing || renaming || organizing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2 text-sm font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50"
            >
              <FolderOpen className="h-4 w-4" />
              {t(lang, 'Allow Folder Access', 'Folder access allow karo')}
            </button>
          )}
          {tracks.length > 0 && (
            <button
              onClick={() => void handleReanalyze()}
              disabled={analyzing || renaming || organizing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#8B3A4A] bg-[#6B1F2A]/80 px-4 py-2 text-sm font-semibold text-[#F5E6EA] hover:bg-[#7B2D3B] disabled:opacity-50"
            >
              <RefreshCw className="h-4 w-4" />
              {t(lang, 'Analyse Again', 'Dobara analyse')}
            </button>
          )}
          {renameableCount > 0 && (
            <button
              onClick={() => void renameTracks(tracks)}
              disabled={analyzing || renaming || organizing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2 text-sm font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50"
            >
              {renaming ? <Loader2 className="h-4 w-4 animate-spin" /> : <Pencil className="h-4 w-4" />}
              {t(lang, `Rename All (${renameableCount})`, `Sabhi rename karo (${renameableCount})`)}
            </button>
          )}
          {styleOrganizeableCount > 0 && (
            <button
              onClick={() => void organizeTracks(tracks)}
              disabled={analyzing || renaming || organizing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2 text-sm font-semibold text-rose-200 hover:bg-rose-500/25 disabled:opacity-50"
            >
              {organizing ? <Loader2 className="h-4 w-4 animate-spin" /> : <FolderOpen className="h-4 w-4" />}
              {t(lang, `Save in Style Folders (${styleOrganizeableCount})`, `Style folders me save karo (${styleOrganizeableCount})`)}
            </button>
          )}
        </div>
        <div className="mt-2 text-xs text-[#B88A96]">
          {t(
            lang,
            'You can also drag and drop song files here. Rename works only for files loaded with "Choose Folder".',
            'Song files yahan drag & drop bhi kar sakte hain. Rename sirf "Folder chuno" se load hui files ke liye kaam karta hai.'
          )}
        </div>
        {folderName && (
          <div className="mt-2 text-xs text-[#E8C9D2]">
            {t(lang, 'Folder:', 'Folder:')} <span className="font-semibold text-white">{folderName}</span>
          </div>
        )}
        {!pickerSupported && !androidFolderSupported && (
          <div className="mt-2 text-xs text-amber-300">
            {t(
              lang,
              'Folder rename needs Chrome or Edge on desktop, or the SurLicense Android app. File analysis and playback still work here.',
              'Folder rename ke liye desktop Chrome/Edge ya SurLicense Android app chahiye. Yahan file analysis aur playback phir bhi kaam karega.'
            )}
          </div>
        )}

        {/* Rename Files settings (same options as Mixed In Key) */}
        <div className="mt-3 rounded-xl border border-[#7B2D3B] bg-[#5C1A2E]/60 p-3">
          <div className="text-xs font-semibold text-[#F5E6EA]">
            {t(
              lang,
              'Should the app rename files after processing?',
              'Kya app analysis ke baad original folder me files rename kare?'
            )}
          </div>
          <div className="mt-2 flex flex-col gap-1.5 text-xs text-[#E8C9D2]">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                name="auto-rename"
                checked={!autoRename}
                onChange={() => setAutoRename(false)}
                disabled={analyzing || renaming || organizing}
                className="accent-amber-500"
              />
              {t(lang, 'Do not rename files', 'Files rename mat karo')}
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                name="auto-rename"
                checked={autoRename}
                onChange={() => setAutoRename(true)}
                disabled={analyzing || renaming || organizing}
                className="accent-amber-500"
              />
              {t(lang, 'Automatically rename files after processing', 'Analysis ke baad files apne aap rename karo')}
            </label>
          </div>
          <div className="mt-3 text-xs font-semibold text-[#F5E6EA]">
            {t(lang, 'What is your naming preference?', 'Naming preference kya ho?')}
          </div>
          <div className="mt-2 flex flex-col gap-1.5 text-xs text-[#E8C9D2]">
            {RENAME_PATTERNS.map((p) => (
              <label key={p.id} className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="rename-pattern"
                  checked={renamePattern === p.id}
                  onChange={() => setRenamePattern(p.id)}
                  disabled={analyzing || renaming || organizing}
                  className="accent-amber-500"
                />
                <span>
                  {p.label.replace(' (our preferred option)', '')}
                  {p.id === 'original-key-tempo' ? (
                    <span className="text-[#B88A96]"> {t(lang, '(preferred)', '(preferred)')}</span>
                  ) : null}
                </span>
              </label>
            ))}
          </div>
          <div className="mt-2 text-[11px] text-[#B88A96]">
            {t(lang, 'Example:', 'Example:')} <span className="text-[#E8C9D2]">{exampleRenamed}</span> —{' '}
            {t(
              lang,
              'files are renamed in the same original folder.',
              'files usi original folder me rename hoti hain.'
            )}
          </div>
          <div className="mt-3 text-xs font-semibold text-[#F5E6EA]">
            {t(
              lang,
              'Should the app save files in separate folders by style?',
              'Kya app analysis ke baad files ko style ke hisaab se alag folders me save kare?'
            )}
          </div>
          <div className="mt-2 flex flex-col gap-1.5 text-xs text-[#E8C9D2]">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                name="auto-style-folder"
                checked={!autoStyleFolder}
                onChange={() => setAutoStyleFolder(false)}
                disabled={analyzing || renaming || organizing}
                className="accent-amber-500"
              />
              {t(lang, 'No, keep files in the same folder', 'Nahi, files usi folder me rahne do')}
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                name="auto-style-folder"
                checked={autoStyleFolder}
                onChange={() => setAutoStyleFolder(true)}
                disabled={analyzing || renaming || organizing}
                className="accent-amber-500"
              />
              {t(
                lang,
                'Automatically save each file in a folder named after its style',
                'Har file ko uske style ke naam ke folder me apne aap save karo'
              )}
            </label>
          </div>
          <div className="mt-2 text-[11px] text-[#B88A96]">
            {t(lang, 'Style folders:', 'Style folders:')}{' '}
            <span className="text-[#E8C9D2]">{MUSIC_STYLES.map((s) => s.folder).join(', ')}</span>
          </div>
        </div>
      </div>

      {analyzing && progress && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t(lang, 'Analysing', 'Analyse ho raha hai')} {progress.done}/{progress.total}
          {progress.current ? ` — ${progress.current}` : ''}
        </div>
      )}

      {infoMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span className="break-all">{infoMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {tracks.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-[#7B2D3B]">
          <table className="w-full text-sm">
            <thead className="bg-[#5C1A2E]/80 text-[#E8C9D2]">
              <tr>
                <th className="px-3 py-2 text-left">#</th>
                <th className="px-3 py-2 text-left">{t(lang, 'Track', 'Track')}</th>
                <th className="px-3 py-2 text-left">BPM</th>
                <th className="px-3 py-2 text-left">{t(lang, 'Key', 'Key')}</th>
                <th className="px-3 py-2 text-left">{t(lang, 'Camelot', 'Camelot')}</th>
                <th className="px-3 py-2 text-left">{t(lang, 'Style', 'Style')}</th>
                <th className="px-3 py-2 text-left">{t(lang, 'Play', 'Play')}</th>
                <th className="px-3 py-2 text-left">{t(lang, 'Rename', 'Rename')}</th>
              </tr>
            </thead>
            <tbody>
              {tracks.map((tr, i) => {
                const result = tr.result;
                const isActive = activeId === tr.id;
                const canRename =
                  tr.status === 'done' && result && Boolean(tr.nativeUri || (tr.dirHandle && tr.fileHandle));
                const nextName =
                  result ? buildRenamedFileName(tr.fileName, result.bpm, result.camelot, renamePattern) : '';
                return (
                  <tr key={tr.id} className={`border-t border-[#7B2D3B]/60 ${isActive ? 'bg-amber-500/5' : ''}`}>
                    <td className="px-3 py-2 text-[#B88A96]">{i + 1}</td>
                    <td className="max-w-[320px] px-3 py-2">
                      <div className="break-all text-[#FDF2F8]">{tr.fileName}</div>
                      {tr.result?.durationSeconds ? (
                        <div className="text-[11px] text-[#B88A96]">{formatTime(tr.result.durationSeconds)}</div>
                      ) : null}
                      {tr.renamed && (
                        <div className="mt-0.5 text-[11px] text-emerald-300">
                          {t(lang, 'Renamed in folder', 'Folder me rename ho gaya')}
                        </div>
                      )}
                      {tr.renamed && nextName === tr.fileName && (
                        <div className="text-[11px] text-[#B88A96]">{tr.fileName}</div>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      {tr.status === 'done' && result ? (
                        <div>
                          <span className="text-base font-extrabold text-white">{Math.round(result.bpm * 10) / 10}</span>
                          <span className="ml-1 text-[10px] text-[#B88A96]">BPM</span>
                          <div className={`text-[11px] ${CONF_COLOR[result.bpmConfidence]}`}>
                            {result.bpmConfidence}
                          </div>
                        </div>
                      ) : tr.status === 'analyzing' || tr.status === 'queued' ? (
                        <Loader2 className="h-4 w-4 animate-spin text-amber-300" />
                      ) : (
                        <span className="text-xs text-amber-300">—</span>
                      )}
                    </td>
                    <td className={`px-3 py-2 font-semibold ${tr.status === 'done' && result ? 'text-rose-300' : 'text-[#B88A96]'}`}>
                      {tr.status === 'done' && result ? result.key : '—'}
                      {tr.status === 'error' && tr.error ? (
                        <div className="text-[11px] font-normal text-amber-300">{tr.error}</div>
                      ) : null}
                    </td>
                    <td className="px-3 py-2">
                      {tr.status === 'done' && result ? (
                        <div>
                          <span className="inline-flex items-center rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-sm font-extrabold text-emerald-200">
                            {result.camelot}
                          </span>
                          <div className={`text-[11px] ${CONF_COLOR[result.keyConfidence]}`}>
                            {result.keyConfidence}
                          </div>
                        </div>
                      ) : (
                        <span className="text-[#B88A96]">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      {tr.status === 'done' && result ? (
                        <div>
                          <span className="inline-flex items-center rounded-md border border-fuchsia-400/40 bg-fuchsia-500/15 px-2 py-0.5 text-xs font-semibold text-fuchsia-200">
                            {musicStyleLabel(tr.styleOverride ?? result.style)}
                          </span>
                          <div className={`text-[11px] ${CONF_COLOR[tr.styleOverride ? 'high' : result.styleConfidence]}`}>
                            {tr.styleOverride ? t(lang, 'manual', 'manual') : result.styleConfidence}
                          </div>
                          {tr.styleMoved ? (
                            <div className="text-[11px] text-emerald-300">
                              {t(lang, 'In folder:', 'Folder me:')} {musicStyleFolder(tr.styleOverride ?? result.style)}
                            </div>
                          ) : tr.dirHandle ? (
                            <select
                              value={tr.styleOverride ?? result.style}
                              onChange={(e) =>
                                setTracks((prev) =>
                                  prev.map((x) =>
                                    x.id === tr.id ? { ...x, styleOverride: e.target.value as MusicStyleId } : x
                                  )
                                )
                              }
                              disabled={analyzing || renaming || organizing}
                              title={t(lang, 'Change style before saving', 'Save karne se pehle style badlein')}
                              className="mt-1 rounded-md border border-[#8B3A4A] bg-[#6B1F2A] px-1.5 py-0.5 text-[11px] text-[#F5E6EA]"
                            >
                              {MUSIC_STYLES.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.label}
                                </option>
                              ))}
                            </select>
                          ) : null}
                        </div>
                      ) : (
                        <span className="text-[#B88A96]">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <button
                        onClick={() => void togglePlay(tr)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#8B3A4A] bg-[#6B1F2A]/80 px-2.5 py-1.5 text-xs font-semibold text-[#FDF2F8] hover:bg-[#7B2D3B]"
                      >
                        {isActive && playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                        {isActive && playing ? t(lang, 'Pause', 'Pause') : t(lang, 'Play', 'Play')}
                      </button>
                    </td>
                    <td className="px-3 py-2">
                      {canRename ? (
                        tr.renamed ? (
                          <span className="inline-flex items-center gap-1 text-xs text-emerald-300">
                            <CheckCircle2 className="h-3.5 w-3.5" /> {t(lang, 'Done', 'Ho gaya')}
                          </span>
                        ) : (
                          <button
                            onClick={() => void renameTracks([tr])}
                            disabled={renaming || analyzing || organizing}
                            title={nextName}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-50"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            {t(lang, 'Rename', 'Rename')}
                          </button>
                        )
                      ) : (
                        <span className="text-[11px] text-[#B88A96]">
                          {tr.status === 'done'
                            ? t(lang, 'Folder only', 'Sirf folder me')
                            : '—'}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <CamelotChart highlight={detectedCamelot} />

      {activeTrack && (
        <div className="sticky bottom-20 rounded-2xl border border-[#8B3A4A] bg-[#5C1A2E]/95 p-3 shadow-xl md:bottom-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => void togglePlay(activeTrack)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-500 text-white hover:brightness-110"
            >
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-[#FDF2F8]">{activeTrack.fileName}</div>
              <div className="mt-1 flex items-center gap-2">
                <span className="text-[11px] text-[#D4A5B0]">{formatTime(currentTime)}</span>
                <input
                  type="range"
                  min={0}
                  max={duration || 0}
                  step={0.1}
                  value={Math.min(currentTime, duration || 0)}
                  onChange={(e) => seek(Number(e.target.value))}
                  className="h-1 flex-1 accent-amber-400"
                />
                <span className="text-[11px] text-[#D4A5B0]">{formatTime(duration)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      <audio
        ref={audioRef}
        className="hidden"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setCurrentTime(0);
        }}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d)) setDuration(d);
        }}
      />
    </div>
  );
}

export default BpmKeyPage;
