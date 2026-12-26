// Cloudflare Worker: SoundCloud search proxy for SurLicense.
// Required secrets: SOUNDCLOUD_CLIENT_ID, SOUNDCLOUD_CLIENT_SECRET
// Optional var: ALLOWED_ORIGIN (default https://mannylko-cloud.github.io)

const TOKEN_URL = 'https://secure.soundcloud.com/oauth/token';
const API_URL = 'https://api.soundcloud.com';

let cachedToken = '';
let tokenExpiry = 0;

async function getToken(env, force) {
  if (!force && cachedToken && Date.now() < tokenExpiry - 60000) return cachedToken;
  const basic = btoa(`${env.SOUNDCLOUD_CLIENT_ID}:${env.SOUNDCLOUD_CLIENT_SECRET}`);
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: {
      accept: 'application/json; charset=utf-8',
      'content-type': 'application/x-www-form-urlencoded',
      authorization: `Basic ${basic}`,
    },
    body: 'grant_type=client_credentials',
  });
  if (!res.ok) throw new Error(`token ${res.status}`);
  const data = await res.json();
  cachedToken = data.access_token;
  tokenExpiry = Date.now() + (data.expires_in || 3600) * 1000;
  return cachedToken;
}

function corsHeaders(env) {
  return {
    'access-control-allow-origin': env.ALLOWED_ORIGIN || 'https://mannylko-cloud.github.io',
    'access-control-allow-methods': 'GET, OPTIONS',
    'access-control-allow-headers': 'content-type',
  };
}

function json(data, headers, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...headers,
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=300',
    },
  });
}

async function fetchTracks(env, q, limit) {
  let token = await getToken(env, false);
  const url = `${API_URL}/tracks?q=${encodeURIComponent(q)}&access=playable&limit=${limit}&linked_partitioning=false`;
  const call = (t) =>
    fetch(url, {
      headers: { accept: 'application/json; charset=utf-8', authorization: `OAuth ${t}` },
    });
  let res = await call(token);
  if (res.status === 401) {
    token = await getToken(env, true);
    res = await call(token);
  }
  if (!res.ok) throw new Error(`search ${res.status}`);
  const data = await res.json();
  const list = Array.isArray(data) ? data : data.collection || [];
  return list
    .filter((t) => t && t.permalink_url)
    .map((t) => ({
      title: t.title || '',
      artist: t.metadata_artist || (t.user && t.user.username) || '',
      url: t.permalink_url,
      duration: Math.round((t.duration || 0) / 1000),
      artwork: (t.artwork_url || (t.user && t.user.avatar_url) || '').replace('-large', '-t300x300'),
      genre: t.genre || '',
      playbackCount: t.playback_count || 0,
      likes: t.likes_count || 0,
    }));
}

export default {
  async fetch(request, env) {
    const headers = corsHeaders(env);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname === '/search') {
      const q = (url.searchParams.get('q') || '').trim().slice(0, 120);
      if (!q) return json({ tracks: [] }, headers);
      if (!env.SOUNDCLOUD_CLIENT_ID || !env.SOUNDCLOUD_CLIENT_SECRET) {
        return json({ error: 'missing credentials' }, headers, 500);
      }
      try {
        const rawLimit = parseInt(url.searchParams.get('limit') || '8', 10) || 8;
        const limit = Math.min(Math.max(rawLimit, 1), 20);
        const tracks = await fetchTracks(env, q, limit);
        return json({ tracks }, headers);
      } catch (err) {
        return json({ error: String((err && err.message) || err) }, headers, 502);
      }
    }
    return json({ error: 'not found' }, headers, 404);
  },
};
