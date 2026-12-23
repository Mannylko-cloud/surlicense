export type Language = 'en' | 'hi';

export type LicenseCategory = 'novex' | 'ppl' | 'verify' | 'royalty_free' | 'unknown';

export type NavTab = 'dashboard' | 'categories' | 'guide' | 'database' | 'sorter' | 'analyse' | 'bpm' | 'livebpm';

export type MatchConfidence = 'high' | 'medium' | 'low' | 'manual';

export type SorterMode = 'demo' | 'local' | 'gdrive';
export type SortAction = 'copy' | 'move';

export interface LabelEntry {
  id: string;
  name: string;
  category: LicenseCategory;
  aliases: string[];
  type: 'label' | 'sublabel' | 'song' | 'artist' | 'keyword';
  notesEn: string;
  notesHi: string;
  source: 'builtin' | 'custom';
  region?: string;
  verifiedYear?: string;
}
export interface AudioMetadata {
  title?: string;
  artist?: string;
  album?: string;
  publisher?: string;
  copyright?: string;
  comment?: string;
  year?: string;
}

export interface OnlineLookupResult {
  query: string;
  found: boolean;
  trackName?: string;
  artistName?: string;
  albumName?: string;
  copyright?: string;
  releaseYear?: string;
  artworkUrl?: string;
  storeUrl?: string;
  source: 'itunes-in' | 'cache' | 'offline-library';
  checkedAt: string;
}

export interface ScannedTrack {
  id: string;
  fileName: string;
  relativePath: string;
  size: number;
  mimeType: string;
  source: SorterMode;
  metadata: AudioMetadata;
  detectedCategory: LicenseCategory;
  assignedCategory: LicenseCategory;
  confidence: MatchConfidence;
  matchedBy: string;
  matchedTerm?: string;
  onlineLookup?: OnlineLookupResult;
  selected: boolean;
  // Runtime references for actual operations (not persisted)
  file?: File;
  fileHandle?: FileSystemFileHandle;
  parentDirHandle?: FileSystemDirectoryHandle;
  driveFileId?: string;
  driveParentId?: string;
}

export interface FolderNames {
  novex: string;
  ppl: string;
  verify: string;
  royalty_free: string;
  unknown: string;
}

export interface OperationResultItem {
  trackId: string;
  fileName: string;
  targetFolder: string;
  category: LicenseCategory;
  action: SortAction | 'zip' | 'demo';
  status: 'success' | 'error' | 'skipped';
  message: string;
  sourceParentId?: string;
  targetParentId?: string;
  driveFileId?: string;
}

export interface ScanHistoryEntry {
  id: string;
  timestamp: string;
  source: SorterMode;
  sourceName: string;
  totalFiles: number;
  counts: Record<LicenseCategory, number>;
  actionSummary?: string;
}

export interface UndoRecord {
  id: string;
  timestamp: string;
  source: 'gdrive';
  items: {
    driveFileId: string;
    fileName: string;
    fromParentId: string;
    toParentId: string;
  }[];
}

export interface GoogleDriveFolder {
  id: string;
  name: string;
  parents?: string[];
}

export interface AppSettings {
  language: Language;
  googleClientId: string;
  folderNames: FolderNames;
  defaultAction: SortAction;
  includeSubfolders: boolean;
  autoReverify: boolean;
}
