import type {
  AudioMetadata,
  FolderNames,
  GoogleDriveFolder,
  LabelEntry,
  LicenseCategory,
  OperationResultItem,
  ScannedTrack,
  SortAction,
  UndoRecord,
} from '../types';
import { isAudioFileName } from './audioTags';
import { enhanceTracksOnline } from './labelLookup';
import { classifyTrack } from './matcher';

const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';
const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive';

let gisLoadPromise: Promise<void> | null = null;

function loadGisScript(): Promise<void> {
  if (gisLoadPromise) return gisLoadPromise;
  gisLoadPromise = new Promise((resolve, reject) => {
    if ((window as unknown as { google?: { accounts?: { oauth2?: unknown } } }).google?.accounts?.oauth2) {
      resolve();
      return;
    }
    const existing = document.querySelector(`script[src="${GIS_SCRIPT_URL}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Sign-In script.')));
      return;
    }
    const script = document.createElement('script');
    script.src = GIS_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisLoadPromise = null;
      reject(new Error('Could not load Google Identity Services. Check internet connection.'));
    };
    document.head.appendChild(script);
  });
  return gisLoadPromise;
}

export async function requestGoogleAccessToken(clientId: string): Promise<string> {
  const cleanId = clientId.trim();
  if (!cleanId) throw new Error('Please enter your Google OAuth Client ID first.');
  await loadGisScript();

  return new Promise((resolve, reject) => {
    const googleObj = (window as unknown as {
      google?: {
        accounts?: {
          oauth2?: {
            initTokenClient: (config: {
              client_id: string;
              scope: string;
              callback: (resp: { access_token?: string; error?: string; error_description?: string }) => void;
            }) => { requestAccessToken: (opts?: { prompt?: string }) => void };
          };
        };
      };
    }).google;

    if (!googleObj?.accounts?.oauth2) {
      reject(new Error('Google OAuth client failed to initialize.'));
      return;
    }

    const client = googleObj.accounts.oauth2.initTokenClient({
      client_id: cleanId,
      scope: DRIVE_SCOPE,
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error_description || resp.error || 'Google login cancelled.'));
          return;
        }
        resolve(resp.access_token);
      },
    });
    client.requestAccessToken({ prompt: 'consent' });
  });
}

async function driveFetch<T>(accessToken: string, url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Google Drive API Error (${res.status}): ${errText || res.statusText}`);
  }
  return (await res.json()) as T;
}

export async function listDriveFolders(
  accessToken: string,
  parentId = 'root'
): Promise<GoogleDriveFolder[]> {
  const q = encodeURIComponent(
    `'${parentId}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  );
  const url = `${DRIVE_API}/files?q=${q}&fields=files(id,name,parents)&orderBy=name&pageSize=100`;
  const data = await driveFetch<{ files: GoogleDriveFolder[] }>(accessToken, url);
  return data.files || [];
}

interface DriveFileRaw {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  parents?: string[];
  description?: string;
}

export async function scanGoogleDriveFolder(
  accessToken: string,
  folderId: string,
  folderName: string,
  labels: LabelEntry[],
  includeSubfolders: boolean,
  folderNames: FolderNames,
  onProgress?: (scanned: number, currentName: string) => void
): Promise<ScannedTrack[]> {
  const tracks: ScannedTrack[] = [];
  const skipNames = new Set(Object.values(folderNames).map((f) => f.toLowerCase()));
  let count = 0;

  async function walk(currentFolderId: string, pathPrefix: string) {
    let pageToken = '';
    do {
      const q = encodeURIComponent(`'${currentFolderId}' in parents and trashed = false`);
      const tokenParam = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '';
      const url = `${DRIVE_API}/files?q=${q}&fields=nextPageToken,files(id,name,mimeType,size,parents,description)&pageSize=100${tokenParam}`;
      const data = await driveFetch<{ nextPageToken?: string; files: DriveFileRaw[] }>(accessToken, url);
      const files = data.files || [];

      for (const f of files) {
        if (f.mimeType === 'application/vnd.google-apps.folder') {
          if (!includeSubfolders) continue;
          if (currentFolderId === folderId && skipNames.has(f.name.toLowerCase())) continue;
          await walk(f.id, `${pathPrefix}/${f.name}`);
        } else if (isAudioFileName(f.name, f.mimeType)) {
          count++;
          onProgress?.(count, f.name);
          const metadata: AudioMetadata = f.description ? { comment: f.description } : {};
          const relativePath = `${pathPrefix}/${f.name}`;
          const match = classifyTrack(f.name, relativePath, metadata, labels);

          tracks.push({
            id: `gd-${f.id}`,
            fileName: f.name,
            relativePath,
            size: Number(f.size || 0),
            mimeType: f.mimeType || 'audio/mpeg',
            source: 'gdrive',
            metadata,
            detectedCategory: match.category,
            assignedCategory: match.category,
            confidence: match.confidence,
            matchedBy: match.matchedBy,
            matchedTerm: match.matchedTerm,
            selected: true,
            driveFileId: f.id,
            driveParentId: f.parents?.[0] || currentFolderId,
          });
        }
      }

      pageToken = data.nextPageToken || '';
    } while (pageToken);
  }

  await walk(folderId, folderName);
  await enhanceTracksOnline(tracks, labels);
  return tracks;
}

async function findOrCreateFolder(
  accessToken: string,
  parentId: string,
  name: string
): Promise<string> {
  const safeName = name.replace(/'/g, "\\'");
  const q = encodeURIComponent(
    `'${parentId}' in parents and name = '${safeName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  );
  const existing = await driveFetch<{ files: { id: string }[] }>(
    accessToken,
    `${DRIVE_API}/files?q=${q}&fields=files(id)&pageSize=1`
  );
  if (existing.files && existing.files.length > 0) {
    return existing.files[0].id;
  }
  const created = await driveFetch<{ id: string }>(accessToken, `${DRIVE_API}/files`, {
    method: 'POST',
    body: JSON.stringify({
      name,
      mimeType: 'application/vnd.google-apps.folder',
      parents: [parentId],
    }),
  });
  return created.id;
}

export async function executeGoogleDriveSort(
  accessToken: string,
  destinationRootId: string,
  tracks: ScannedTrack[],
  folderNames: FolderNames,
  action: SortAction,
  onProgress?: (done: number, total: number, fileName: string) => void
): Promise<{ results: OperationResultItem[]; undoRecord?: UndoRecord }> {
  const selected = tracks.filter((t) => t.selected && t.driveFileId);
  const results: OperationResultItem[] = [];
  const undoItems: UndoRecord['items'] = [];
  const folderIdCache = new Map<LicenseCategory, string>();

  for (let i = 0; i < selected.length; i++) {
    const track = selected[i];
    const targetFolder = folderNames[track.assignedCategory];
    onProgress?.(i + 1, selected.length, track.fileName);

    try {
      let targetFolderId = folderIdCache.get(track.assignedCategory);
      if (!targetFolderId) {
        targetFolderId = await findOrCreateFolder(accessToken, destinationRootId, targetFolder);
        folderIdCache.set(track.assignedCategory, targetFolderId);
      }

      if (action === 'copy') {
        await driveFetch(accessToken, `${DRIVE_API}/files/${track.driveFileId}/copy`, {
          method: 'POST',
          body: JSON.stringify({
            name: track.fileName,
            parents: [targetFolderId],
          }),
        });
        results.push({
          trackId: track.id,
          fileName: track.fileName,
          targetFolder,
          category: track.assignedCategory,
          action: 'copy',
          status: 'success',
          message: `Copied in Drive → /${targetFolder}/`,
        });
      } else {
        const prevParent = track.driveParentId || destinationRootId;
        if (prevParent === targetFolderId) {
          results.push({
            trackId: track.id,
            fileName: track.fileName,
            targetFolder,
            category: track.assignedCategory,
            action: 'move',
            status: 'skipped',
            message: `Already inside /${targetFolder}/`,
          });
          continue;
        }
        await driveFetch(
          accessToken,
          `${DRIVE_API}/files/${track.driveFileId}?addParents=${encodeURIComponent(
            targetFolderId
          )}&removeParents=${encodeURIComponent(prevParent)}&fields=id,parents`,
          { method: 'PATCH' }
        );
        undoItems.push({
          driveFileId: track.driveFileId!,
          fileName: track.fileName,
          fromParentId: prevParent,
          toParentId: targetFolderId,
        });
        results.push({
          trackId: track.id,
          fileName: track.fileName,
          targetFolder,
          category: track.assignedCategory,
          action: 'move',
          status: 'success',
          message: `Moved in Drive → /${targetFolder}/`,
          sourceParentId: prevParent,
          targetParentId: targetFolderId,
          driveFileId: track.driveFileId,
        });
      }
    } catch (err) {
      results.push({
        trackId: track.id,
        fileName: track.fileName,
        targetFolder,
        category: track.assignedCategory,
        action,
        status: 'error',
        message: err instanceof Error ? err.message : 'Drive operation failed',
      });
    }
  }

  const undoRecord =
    undoItems.length > 0
      ? {
          id: `undo-${Date.now()}`,
          timestamp: new Date().toISOString(),
          source: 'gdrive' as const,
          items: undoItems,
        }
      : undefined;

  return { results, undoRecord };
}

export async function undoGoogleDriveMove(
  accessToken: string,
  record: UndoRecord,
  onProgress?: (done: number, total: number) => void
): Promise<{ restored: number; failed: number }> {
  let restored = 0;
  let failed = 0;
  for (let i = 0; i < record.items.length; i++) {
    const item = record.items[i];
    onProgress?.(i + 1, record.items.length);
    try {
      await driveFetch(
        accessToken,
        `${DRIVE_API}/files/${item.driveFileId}?addParents=${encodeURIComponent(
          item.fromParentId
        )}&removeParents=${encodeURIComponent(item.toParentId)}&fields=id`,
        { method: 'PATCH' }
      );
      restored++;
    } catch {
      failed++;
    }
  }
  return { restored, failed };
}
