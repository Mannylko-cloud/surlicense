import type { AudioMetadata } from '../types';

const AUDIO_EXTENSIONS = new Set([
  '.mp3',
  '.wav',
  '.m4a',
  '.aac',
  '.flac',
  '.ogg',
  '.opus',
  '.wma',
  '.aiff',
  '.alac',
]);

export function isAudioFileName(fileName: string, mimeType?: string): boolean {
  const lower = fileName.toLowerCase();
  const dot = lower.lastIndexOf('.');
  if (dot !== -1 && AUDIO_EXTENSIONS.has(lower.slice(dot))) return true;
  if (mimeType && mimeType.startsWith('audio/')) return true;
  return false;
}

function decodeText(bytes: Uint8Array, encodingByte: number): string {
  try {
    if (encodingByte === 1 || encodingByte === 2) {
      // UTF-16 with BOM (1) or UTF-16BE (2)
      if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
        return new TextDecoder('utf-16le').decode(bytes.subarray(2)).replace(/\0/g, '').trim();
      }
      if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
        return new TextDecoder('utf-16be').decode(bytes.subarray(2)).replace(/\0/g, '').trim();
      }
      return new TextDecoder(encodingByte === 2 ? 'utf-16be' : 'utf-16le')
        .decode(bytes)
        .replace(/\0/g, '')
        .trim();
    }
    if (encodingByte === 3) {
      return new TextDecoder('utf-8').decode(bytes).replace(/\0/g, '').trim();
    }
    // ISO-8859-1
    return new TextDecoder('latin1').decode(bytes).replace(/\0/g, '').trim();
  } catch {
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes).replace(/\0/g, '').trim();
  }
}

function syncsafeToInt(b: Uint8Array, offset: number): number {
  return (
    ((b[offset] & 0x7f) << 21) |
    ((b[offset + 1] & 0x7f) << 14) |
    ((b[offset + 2] & 0x7f) << 7) |
    (b[offset + 3] & 0x7f)
  );
}

function uint32BE(b: Uint8Array, offset: number): number {
  return (
    ((b[offset] << 24) >>> 0) +
    (b[offset + 1] << 16) +
    (b[offset + 2] << 8) +
    b[offset + 3]
  );
}

function parseId3v2(buffer: Uint8Array): AudioMetadata {
  const meta: AudioMetadata = {};
  if (buffer.length < 10) return meta;
  if (buffer[0] !== 0x49 || buffer[1] !== 0x44 || buffer[2] !== 0x33) return meta; // "ID3"

  const versionMajor = buffer[3];
  const flags = buffer[5];
  const tagSize = Math.min(syncsafeToInt(buffer, 6) + 10, buffer.length);

  let pos = 10;
  // Skip extended header if present
  if ((flags & 0x40) !== 0 && pos + 4 <= tagSize) {
    const extSize = versionMajor === 4 ? syncsafeToInt(buffer, pos) : uint32BE(buffer, pos);
    pos += versionMajor === 4 ? extSize : extSize + 4;
  }

  while (pos + 10 <= tagSize) {
    if (buffer[pos] === 0) break; // Padding
    const frameId = String.fromCharCode(
      buffer[pos],
      buffer[pos + 1],
      buffer[pos + 2],
      buffer[pos + 3]
    );
    if (!/^[A-Z0-9]{4}$/.test(frameId)) break;

    const frameSize =
      versionMajor === 4 ? syncsafeToInt(buffer, pos + 4) : uint32BE(buffer, pos + 4);
    if (frameSize <= 0 || pos + 10 + frameSize > tagSize) break;

    const payload = buffer.subarray(pos + 10, pos + 10 + frameSize);
    if (payload.length >= 2) {
      const enc = payload[0];
      let textBytes = payload.subarray(1);

      if (frameId === 'COMM' && textBytes.length > 4) {
        // Skip 3-byte language + short description null terminator
        textBytes = textBytes.subarray(3);
        const nullIdx = enc === 1 || enc === 2 ? findDoubleNull(textBytes) : textBytes.indexOf(0);
        if (nullIdx >= 0) {
          textBytes = textBytes.subarray(nullIdx + (enc === 1 || enc === 2 ? 2 : 1));
        }
      }

      const val = decodeText(textBytes, enc);
      if (val) {
        switch (frameId) {
          case 'TIT2':
            meta.title = val;
            break;
          case 'TPE1':
          case 'TPE2':
            if (!meta.artist) meta.artist = val;
            break;
          case 'TALB':
            meta.album = val;
            break;
          case 'TPUB':
            meta.publisher = val;
            break;
          case 'TCOP':
            meta.copyright = val;
            break;
          case 'TYER':
          case 'TDRC':
            meta.year = val.slice(0, 4);
            break;
          case 'COMM':
            meta.comment = meta.comment ? `${meta.comment} ${val}` : val;
            break;
          case 'TXXX':
            if (/label|publisher|copyright|owner/i.test(val) && !meta.publisher) {
              meta.publisher = val;
            }
            break;
        }
      }
    }

    pos += 10 + frameSize;
  }

  return meta;
}

function findDoubleNull(bytes: Uint8Array): number {
  for (let i = 0; i + 1 < bytes.length; i += 2) {
    if (bytes[i] === 0 && bytes[i + 1] === 0) return i;
  }
  return -1;
}

function parseId3v1(tail: Uint8Array): AudioMetadata {
  const meta: AudioMetadata = {};
  if (tail.length < 128) return meta;
  const start = tail.length - 128;
  if (tail[start] !== 0x54 || tail[start + 1] !== 0x41 || tail[start + 2] !== 0x47) return meta; // "TAG"

  const dec = new TextDecoder('latin1');
  const title = dec.decode(tail.subarray(start + 3, start + 33)).replace(/\0/g, '').trim();
  const artist = dec.decode(tail.subarray(start + 33, start + 63)).replace(/\0/g, '').trim();
  const album = dec.decode(tail.subarray(start + 63, start + 93)).replace(/\0/g, '').trim();
  const year = dec.decode(tail.subarray(start + 93, start + 97)).replace(/\0/g, '').trim();
  const comment = dec.decode(tail.subarray(start + 97, start + 127)).replace(/\0/g, '').trim();

  if (title) meta.title = title;
  if (artist) meta.artist = artist;
  if (album) meta.album = album;
  if (year) meta.year = year;
  if (comment) meta.comment = comment;
  return meta;
}

// Lightweight MP4/M4A atom scan for common UTF-8 copyright/title/artist strings
function parseM4aHeuristic(bytes: Uint8Array): AudioMetadata {
  const meta: AudioMetadata = {};
  const dec = new TextDecoder('latin1');
  const utf8 = new TextDecoder('utf-8', { fatal: false });
  const text = dec.decode(bytes);

  const readAtom = (marker: string): string | undefined => {
    const idx = text.indexOf(marker);
    if (idx === -1) return undefined;
    const dataIdx = text.indexOf('data', idx);
    if (dataIdx === -1 || dataIdx - idx > 24) return undefined;
    const sizeStart = dataIdx - 4;
    if (sizeStart < 0 || dataIdx + 12 >= bytes.length) return undefined;
    const atomSize = uint32BE(bytes, sizeStart);
    if (atomSize <= 16 || sizeStart + atomSize > bytes.length) return undefined;
    const val = utf8.decode(bytes.subarray(dataIdx + 12, sizeStart + atomSize)).replace(/\0/g, '').trim();
    return val || undefined;
  };

  meta.title = readAtom('\u00a9nam');
  meta.artist = readAtom('\u00a9ART');
  meta.album = readAtom('\u00a9alb');
  meta.copyright = readAtom('cprt');
  meta.comment = readAtom('\u00a9cmt');
  return meta;
}

export async function readAudioMetadata(file: File): Promise<AudioMetadata> {
  try {
    const lower = file.name.toLowerCase();
    // Read up to first 256 KB for ID3v2 / M4A metadata (fast & low memory even on mobile)
    const headSize = Math.min(file.size, 262144);
    const headBuf = new Uint8Array(await file.slice(0, headSize).arrayBuffer());

    let meta: AudioMetadata = {};
    if (lower.endsWith('.m4a') || lower.endsWith('.mp4') || lower.endsWith('.alac')) {
      meta = parseM4aHeuristic(headBuf);
    } else {
      meta = parseId3v2(headBuf);
    }

    // Fallback to ID3v1 tail if title/artist missing on MP3
    if (lower.endsWith('.mp3') && file.size >= 128 && (!meta.title || !meta.artist)) {
      const tailBuf = new Uint8Array(await file.slice(file.size - 128, file.size).arrayBuffer());
      const v1 = parseId3v1(tailBuf);
      meta = {
        title: meta.title || v1.title,
        artist: meta.artist || v1.artist,
        album: meta.album || v1.album,
        publisher: meta.publisher,
        copyright: meta.copyright,
        year: meta.year || v1.year,
        comment: meta.comment || v1.comment,
      };
    }

    return meta;
  } catch {
    return {};
  }
}

export function cleanFileTitle(fileName: string): string {
  return fileName
    .replace(/\.[^.]+$/, '')
    .replace(/[_\-.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
