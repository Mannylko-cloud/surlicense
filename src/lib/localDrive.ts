import JSZip from 'jszip';
import type {
  FolderNames,
  LabelEntry,
  LicenseCategory,
  OperationResultItem,
  ScannedTrack,
  SortAction,
} from '../types';
import { isAudioFileName, readAudioMetadata } from './audioTags';
import { enhanceTracksOnline } from './labelLookup';
import { classifyTrack } from './matcher';

export function supportsDirectoryPicker(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}

export async function pickLocalDirectory(): Promise<FileSystemDirectoryHandle | null> {
  const picker = (window as unknown as {
    showDirectoryPicker?: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<FileSystemDirectoryHandle>;
  }).showDirectoryPicker;
  if (!picker) return null;
  try {
    return await picker({ mode: 'readwrite' });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return null;
    // Retry read-only if write mode fails on some devices
    return await picker({ mode: 'read' });
  }
}

export async function scanLocalDirectoryHandle(
  rootHandle: FileSystemDirectoryHandle,
  labels: LabelEntry[],
  includeSubfolders: boolean,
  folderNames: FolderNames,
  onProgress?: (scanned: number, currentName: string) => void
): Promise<ScannedTrack[]> {
  const tracks: ScannedTrack[] = [];
  const skipFolders = new Set(Object.values(folderNames).map((f) => f.toLowerCase()));
  let count = 0;

  async function walk(dir: FileSystemDirectoryHandle, prefix: string) {
    const iter = (dir as unknown as {
      values: () => AsyncIterable<FileSystemFileHandle | FileSystemDirectoryHandle>;
    }).values();

    for await (const handle of iter) {
      if (handle.kind === 'directory') {
        if (!includeSubfolders) continue;
        // Skip previously created licence output folders to avoid re-sorting already sorted tracks
        if (prefix === '' && skipFolders.has(handle.name.toLowerCase())) continue;
        await walk(handle as FileSystemDirectoryHandle, prefix ? `${prefix}/${handle.name}` : handle.name);
      } else {
        const fileHandle = handle as FileSystemFileHandle;
        if (!isAudioFileName(fileHandle.name)) continue;
        const file = await fileHandle.getFile();
        count++;
        onProgress?.(count, file.name);
        const metadata = await readAudioMetadata(file);
        const relativePath = prefix ? `${prefix}/${file.name}` : file.name;
        const match = classifyTrack(file.name, relativePath, metadata, labels);

        tracks.push({
          id: `local-${count}-${file.name}`,
          fileName: file.name,
          relativePath,
          size: file.size,
          mimeType: file.type || 'audio/mpeg',
          source: 'local',
          metadata,
          detectedCategory: match.category,
          assignedCategory: match.category,
          confidence: match.confidence,
          matchedBy: match.matchedBy,
          matchedTerm: match.matchedTerm,
          selected: true,
          file,
          fileHandle,
          parentDirHandle: dir,
        });
      }
    }
  }

  await walk(rootHandle, '');
  await enhanceTracksOnline(tracks, labels);
  return tracks;
}

export async function scanLocalFileList(
  files: FileList | File[],
  labels: LabelEntry[],
  onProgress?: (scanned: number, total: number, currentName: string) => void
): Promise<ScannedTrack[]> {
  const arr = Array.from(files).filter((f) => isAudioFileName(f.name, f.type));
  const tracks: ScannedTrack[] = [];

  for (let i = 0; i < arr.length; i++) {
    const file = arr[i];
    onProgress?.(i + 1, arr.length, file.name);
    const metadata = await readAudioMetadata(file);
    const relativePath = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
    const match = classifyTrack(file.name, relativePath, metadata, labels);

    tracks.push({
      id: `upload-${i + 1}-${file.name}`,
      fileName: file.name,
      relativePath,
      size: file.size,
      mimeType: file.type || 'audio/mpeg',
      source: 'local',
      metadata,
      detectedCategory: match.category,
      assignedCategory: match.category,
      confidence: match.confidence,
      matchedBy: match.matchedBy,
      matchedTerm: match.matchedTerm,
      selected: true,
      file,
    });
  }

  await enhanceTracksOnline(tracks, labels);
  return tracks;
}

async function getUniqueFileName(dir: FileSystemDirectoryHandle, desiredName: string): Promise<string> {
  let candidate = desiredName;
  let counter = 1;
  while (true) {
    try {
      await dir.getFileHandle(candidate);
      const dot = desiredName.lastIndexOf('.');
      const base = dot !== -1 ? desiredName.slice(0, dot) : desiredName;
      const ext = dot !== -1 ? desiredName.slice(dot) : '';
      candidate = `${base} (${counter})${ext}`;
      counter++;
    } catch {
      return candidate;
    }
  }
}

export async function executeLocalSort(
  rootHandle: FileSystemDirectoryHandle,
  tracks: ScannedTrack[],
  folderNames: FolderNames,
  action: SortAction,
  onProgress?: (done: number, total: number, fileName: string) => void
): Promise<OperationResultItem[]> {
  const selected = tracks.filter((t) => t.selected);
  const results: OperationResultItem[] = [];
  const dirCache = new Map<LicenseCategory, FileSystemDirectoryHandle>();

  for (let i = 0; i < selected.length; i++) {
    const track = selected[i];
    const targetFolder = folderNames[track.assignedCategory];
    onProgress?.(i + 1, selected.length, track.fileName);

    try {
      let targetDir = dirCache.get(track.assignedCategory);
      if (!targetDir) {
        targetDir = await rootHandle.getDirectoryHandle(targetFolder, { create: true });
        dirCache.set(track.assignedCategory, targetDir);
      }

      const sourceFile = track.file || (track.fileHandle ? await track.fileHandle.getFile() : null);
      if (!sourceFile) {
        throw new Error('File handle missing');
      }

      const destName = await getUniqueFileName(targetDir, track.fileName);
      const destHandle = await targetDir.getFileHandle(destName, { create: true });
      const writable = await destHandle.createWritable();
      await sourceFile.stream().pipeTo(writable);

      if (action === 'move' && track.parentDirHandle && track.fileHandle) {
        await track.parentDirHandle.removeEntry(track.fileHandle.name);
      }

      results.push({
        trackId: track.id,
        fileName: destName,
        targetFolder,
        category: track.assignedCategory,
        action,
        status: 'success',
        message: action === 'move' ? `Moved to /${targetFolder}/` : `Copied to /${targetFolder}/`,
      });
    } catch (err) {
      results.push({
        trackId: track.id,
        fileName: track.fileName,
        targetFolder,
        category: track.assignedCategory,
        action,
        status: 'error',
        message: err instanceof Error ? err.message : 'Write permission denied or failed',
      });
    }
  }

  return results;
}

export function buildLicenseReportCsv(tracks: ScannedTrack[], folderNames: FolderNames): string {
  const esc = (s: string) => `"${(s || '').replace(/"/g, '""')}"`;
  const rows = ['File Name,Target Folder,Licence Category,Confidence,Title,Artist,Album,Publisher/Copyright,Online Official Label,Matched Reason,Original Path'];
  for (const t of tracks) {
    rows.push(
      [
        esc(t.fileName),
        esc(folderNames[t.assignedCategory]),
        esc(t.assignedCategory.toUpperCase()),
        esc(t.confidence),
        esc(t.metadata.title || t.onlineLookup?.trackName || ''),
        esc(t.metadata.artist || t.onlineLookup?.artistName || ''),
        esc(t.metadata.album || t.onlineLookup?.albumName || ''),
        esc([t.metadata.publisher, t.metadata.copyright].filter(Boolean).join(' | ')),
        esc(t.onlineLookup?.copyright || ''),
        esc(t.matchedBy),
        esc(t.relativePath),
      ].join(',')
    );
  }
  return rows.join('\n');
}

export async function downloadOrganizedZip(
  tracks: ScannedTrack[],
  folderNames: FolderNames,
  onProgress?: (pct: number, label: string) => void
): Promise<{ included: number; results: OperationResultItem[] }> {
  const zip = new JSZip();
  const selected = tracks.filter((t) => t.selected);
  const results: OperationResultItem[] = [];
  let included = 0;

  for (let i = 0; i < selected.length; i++) {
    const track = selected[i];
    const folder = folderNames[track.assignedCategory];
    if (track.file) {
      zip.file(`${folder}/${track.fileName}`, track.file);
      included++;
      results.push({
        trackId: track.id,
        fileName: track.fileName,
        targetFolder: folder,
        category: track.assignedCategory,
        action: 'zip',
        status: 'success',
        message: `Packed into ZIP → ${folder}/`,
      });
    } else {
      results.push({
        trackId: track.id,
        fileName: track.fileName,
        targetFolder: folder,
        category: track.assignedCategory,
        action: 'zip',
        status: 'skipped',
        message: 'No local audio bytes (demo/cloud item)',
      });
    }
    onProgress?.(Math.round(((i + 1) / Math.max(selected.length, 1)) * 50), `Adding ${track.fileName}...`);
  }

  zip.file('SurLicense_Report.csv', buildLicenseReportCsv(selected, folderNames));
  zip.file(
    'README_LICENSE_INFO.txt',
    [
      'SurLicense Organized Music Bundle',
      '---------------------------------',
      `- ${folderNames.novex}: Novex Communications labels (Saregama, Zee Music, YRF, Tips, Shemaroo, etc.)`,
      `- ${folderNames.ppl}: PPL India labels (T-Series, Sony, Universal, Warner, Times Music, etc.)`,
      `- ${folderNames.verify}: Mixed/Mashup/Shifting catalogs — verify on official portals before commercial use`,
      `- ${folderNames.royalty_free}: Tagged as Royalty-Free / NCS — keep your receipt/licence proof`,
      `- ${folderNames.unknown}: No match found — check manually on novex.in & pplindia.org/songs`,
      '',
      'Disclaimer: Always verify final track rights on official Novex & PPL portals prior to commercial events.',
    ].join('\n')
  );

  const blob = await zip.generateAsync(
    { type: 'blob', compression: 'STORE' }, // STORE is blazing fast for MP3/M4A audio files!
    (meta) => {
      onProgress?.(50 + Math.round(meta.percent * 0.5), 'Packaging ZIP...');
    }
  );

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `SurLicense_Sorted_Music_${new Date().toISOString().slice(0, 10)}.zip`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);

  return { included, results };
}
