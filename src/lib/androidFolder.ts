// Native folder access for the Android app (Capacitor).
// The Android WebView has no File System Access API, so a small native plugin lists,
// reads and renames files in a folder chosen with the system folder picker.

export interface AndroidFolderFile {
  uri: string;
  name: string;
  size: number;
}

export interface AndroidFolder {
  folderName: string;
  files: AndroidFolderFile[];
}

interface NativeFolderPlugin {
  pickFolder(options: Record<string, never>): Promise<AndroidFolder>;
  readFileChunk(options: { uri: string; offset: number; length: number }): Promise<{ data: string; bytesRead: number }>;
  renameFile(options: { uri: string; newName: string }): Promise<{ uri: string; name: string }>;
}

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: Record<string, unknown>;
}

function nativePlugin(): NativeFolderPlugin | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
  if (!cap || !cap.Plugins) return null;
  if (typeof cap.isNativePlatform === 'function' && !cap.isNativePlatform()) return null;
  if (typeof cap.getPlatform === 'function' && cap.getPlatform() !== 'android') return null;
  const plugin = cap.Plugins.SurLicenseFolder as NativeFolderPlugin | undefined;
  return plugin ?? null;
}

/** True inside the Android app build, where the native folder plugin is available. */
export function supportsAndroidFolder(): boolean {
  return nativePlugin() !== null;
}

export async function pickAndroidFolder(): Promise<AndroidFolder | null> {
  const plugin = nativePlugin();
  if (!plugin) return null;
  return plugin.pickFolder({});
}

const CHUNK_SIZE = 512 * 1024;

function mimeFromName(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith('.wav')) return 'audio/wav';
  if (lower.endsWith('.flac')) return 'audio/flac';
  if (lower.endsWith('.ogg') || lower.endsWith('.opus')) return 'audio/ogg';
  if (lower.endsWith('.m4a') || lower.endsWith('.aac')) return 'audio/mp4';
  return 'audio/mpeg';
}

/** Read a whole audio file through the native plugin, in chunks. */
export async function readAndroidFile(file: AndroidFolderFile): Promise<File> {
  const plugin = nativePlugin();
  if (!plugin) throw new Error('Android folder access is not available.');
  const size = Math.max(0, file.size || 0);
  const parts: Uint8Array[] = [];
  let offset = 0;
  let total = 0;
  while (size === 0 || offset < size) {
    const want = size === 0 ? CHUNK_SIZE : Math.min(CHUNK_SIZE, size - offset);
    const res = await plugin.readFileChunk({ uri: file.uri, offset, length: want });
    if (!res || !res.data || !res.bytesRead) break;
    const bin = atob(res.data);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    parts.push(bytes);
    total += bytes.length;
    offset += res.bytesRead;
    if (res.bytesRead < want) break;
    if (size === 0 && res.bytesRead < CHUNK_SIZE) break;
  }
  if (parts.length === 0) throw new Error('Could not read this file.');
  const out = new Uint8Array(total);
  let pos = 0;
  for (const part of parts) {
    out.set(part, pos);
    pos += part.length;
  }
  return new File([out], file.name, { type: mimeFromName(file.name) });
}

export async function renameAndroidFile(uri: string, newName: string): Promise<{ uri: string; name: string }> {
  const plugin = nativePlugin();
  if (!plugin) throw new Error('Android folder access is not available.');
  return plugin.renameFile({ uri, newName });
}
