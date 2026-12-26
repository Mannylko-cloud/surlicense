export type SoundCloudTrack = {
  title: string;
  artist: string;
  url: string;
  duration: number;
  artwork: string;
  genre: string;
  playbackCount: number;
  likes: number;
};

// Cloudflare Worker URL (see worker/soundcloud-proxy.js). Leave empty to hide the SoundCloud results block.
export const SOUNDCLOUD_PROXY_URL: string = '';

export async function searchSoundCloudTracks(query: string): Promise<SoundCloudTrack[]> {
  const q = query.trim();
  if (!SOUNDCLOUD_PROXY_URL || !q) return [];
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch(
      `${SOUNDCLOUD_PROXY_URL.replace(/\/$/, '')}/search?q=${encodeURIComponent(q)}`,
      { signal: ctrl.signal }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as { tracks?: SoundCloudTrack[] };
    return Array.isArray(data.tracks) ? data.tracks.slice(0, 8) : [];
  } catch {
    return [];
  } finally {
    window.clearTimeout(timer);
  }
}
