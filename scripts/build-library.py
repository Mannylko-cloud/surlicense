import json, re, time, urllib.request, urllib.parse
from pathlib import Path

START, END = 2000, 2026
MAX_NEW = 9000
CHUNK = 400
MAX_ALBUMS = 7000
SLEEP = 2.7
QUERIES = [
    ('Bollywood', 'in'),
    ('Telugu', 'in'),
    ('Punjabi', 'in'),
    ('pop hits', 'us'),
    ('remix', 'us'),
]
NOVEX_KW = ['saregama', 'zee music', 'zee entertainment', 'yrf', 'yash raj', 'tips industries', 'tips music', 'shemaroo', 'veena music']
PPL_KW = ['t-series', 't series', 'super cassettes', 'sony', 'universal', 'umg', 'warner', 'times music', 'speed records', 'aditya music', 'ishtar', 'atlantic', 'interscope', 'capitol', 'columbia', 'rca', 'republic records', 'island records', 'def jam', 'elektra', 'virgin', 'polydor', 'emi', 'fueled by ramen', 'spinnin', 'armada', 'ultra records', 'monstercat', 'big beat', '300 entertainment', 'epic records', 'geffen', 'motown', 'syco', 'ministry of sound', 'concord', 'paramount']
REMIX_RE = re.compile(r'\b(remix|remixed|mashup|mix|edit|version|cover|lofi|slowed|reverb|bootleg|flip)\b', re.I)


def clean_label(raw):
    s = re.sub(r'[^A-Za-z0-9]+', ' ', str(raw or '')).strip()
    s = re.sub(r'^(19|20)\d{2}\s+', '', s)
    return s[:70].strip()


def classify(title, label):
    low = label.lower()
    if REMIX_RE.search(title):
        return 'verify'
    if any(k in low for k in NOVEX_KW):
        return 'novex'
    if any(k in low for k in PPL_KW):
        return 'ppl'
    return 'verify'


def safe(text):
    return re.sub(r'\s+', ' ', str(text)).replace('|', '/').replace('`', "'").replace('${', '$ {').strip()


def key(title, artist):
    t = re.sub(r'[^a-z0-9]+', '', title.lower())
    a = re.sub(r'[^a-z0-9]+', '', artist.lower())
    return t + '|' + a


def get_json(url):
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'SurLicenseLibraryBuilder/1.0'})
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.loads(r.read().decode('utf-8'))
        except Exception as e:
            print('retry', attempt, e, flush=True)
            time.sleep(8)
    return {}


def read_existing():
    keys = set()
    for f in sorted(Path('src/data').glob('offlineLibrary*.ts')):
        for line in f.read_text(encoding='utf-8').splitlines():
            line = line.strip()
            if line.count('|') >= 5 and not line.startswith('//'):
                parts = line.split('|')
                keys.add(key(parts[0], parts[1]))
    return keys


def write_library(rows):
    imports = []
    values = []
    n = 24
    for i in range(0, len(rows), CHUNK):
        chunk = rows[i:i + CHUNK]
        name = f'OFFLINE_LIBRARY_RAW_{n}'
        body = '\n'.join('|'.join(safe(c) for c in row) for row in chunk)
        Path(f'src/data/offlineLibraryData{n}.ts').write_text(
            f'export const {name} = `\n{body}\n`;\n', encoding='utf-8'
        )
        imports.append(f"import {{ {name} }} from './offlineLibraryData{n}';")
        values.append('__OPEN__' + name + '__CLOSE__')
        n += 1

    p = Path('src/data/offlineLibrary.ts')
    s = p.read_text(encoding='utf-8')
    anchor_imp = "import { OFFLINE_LIBRARY_SAMPLE_RAW } from './offlineLibrarySample';"
    assert anchor_imp in s, 'import anchor missing'
    s = s.replace(anchor_imp, '\n'.join(imports) + '\n' + anchor_imp, 1)
    anchor_val = '${OFFLINE_LIBRARY_SAMPLE_RAW}'
    assert anchor_val in s, 'value anchor missing'
    s = s.replace(anchor_val, '\n'.join(values) + '\n' + anchor_val, 1)
    s = s.replace('__OPEN__', '${').replace('__CLOSE__', '}')
    p.write_text(s, encoding='utf-8')

    db = Path('src/pages/DatabasePage.tsx')
    d = db.read_text(encoding='utf-8')
    if 'soundcloud.com/search' not in d:
        d = d.replace(
            'Bollywood, Punjabi, Marathi, Bhojpuri, Telugu, Tamil & Kannada party/wedding dance hits',
            'Bollywood, Tollywood, Punjabi & international pop hits (2000-2026)',
            1,
        )
        anchor = '''                >
                  Novex <ExternalLink className="h-3 w-3" />
                </a>'''
        assert anchor in d, 'novex link anchor missing'
        extra = anchor + '''
                <a
                  href={`https://soundcloud.com/search?q=${encodeURIComponent(`${liveResult.lookup.trackName || liveQuery} ${liveResult.lookup.artistName || ''}`.trim())}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-orange-500/40 bg-orange-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-orange-200 hover:bg-orange-500/20"
                >
                  SoundCloud <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href={`https://www.beatport.com/search?q=${encodeURIComponent(`${liveResult.lookup.trackName || liveQuery} ${liveResult.lookup.artistName || ''}`.trim())}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/20"
                >
                  Beatport <ExternalLink className="h-3 w-3" />
                </a>'''
        d = d.replace(anchor, extra, 1)
        db.write_text(d, encoding='utf-8')

    pp = Path('public/privacy-policy.html')
    if pp.exists():
        h = pp.read_text(encoding='utf-8')
        anchor_pp = '        <li><strong>Gaana public pages:</strong>'
        if anchor_pp in h and 'Beatport' not in h:
            bullet = '        <li><strong>Beatport &amp; SoundCloud links:</strong> When you tap the Beatport or SoundCloud button in a lookup result, a search for that song opens on their website in a new tab. The app does not send any data to them.</li>\n'
            h = h.replace(anchor_pp, bullet + anchor_pp, 1)
            pp.write_text(h, encoding='utf-8')


def main():
    seen = read_existing()
    candidates = []
    for base, country in QUERIES:
        for year in range(START, END + 1):
            url = 'https://itunes.apple.com/search?' + urllib.parse.urlencode(
                {'term': f'{base} {year}', 'country': country, 'entity': 'song', 'limit': 200, 'media': 'music'}
            )
            results = get_json(url).get('results', [])
            added = 0
            for r in results:
                title = safe(r.get('trackName') or '')
                artist = safe(r.get('artistName') or '')
                album = safe(r.get('collectionName') or '')
                cid = r.get('collectionId')
                rel = str(r.get('releaseDate') or '')
                m = re.search(r'(19|20)\d{2}', rel)
                if not title or not artist or not cid or not m:
                    continue
                y = m.group(0)
                if not (START <= int(y) <= END):
                    continue
                k = key(title, artist)
                if k in seen:
                    continue
                seen.add(k)
                candidates.append((title, artist, album, y, cid))
                added += 1
            print('search', base, year, 'got', len(results), 'new', added, 'total', len(candidates), flush=True)
            time.sleep(SLEEP)

    album_ids = []
    album_seen = set()
    for c in candidates:
        if c[4] not in album_seen:
            album_seen.add(c[4])
            album_ids.append(c[4])
            if len(album_ids) >= MAX_ALBUMS:
                break
    print('albums to look up', len(album_ids), flush=True)

    labels = {}
    B = 100
    for i in range(0, len(album_ids), B):
        batch = album_ids[i:i + B]
        url = 'https://itunes.apple.com/lookup?id=' + ','.join(str(x) for x in batch) + '&country=in&entity=album'
        for item in get_json(url).get('results', []):
            cid = item.get('collectionId')
            cop = item.get('copyright')
            if cid and cop:
                labels[cid] = cop
        print('album batch', i // B + 1, 'found', len(labels), flush=True)
        time.sleep(SLEEP)

    rows = []
    for title, artist, album, y, cid in candidates:
        if len(rows) >= MAX_NEW:
            break
        cop = labels.get(cid)
        if not cop:
            continue
        label = clean_label(cop)
        if not label:
            continue
        rows.append((title, artist, album, y, label, classify(title, label)))

    print('final songs', len(rows), flush=True)
    write_library(rows)
    print('DONE', flush=True)


if __name__ == '__main__':
    main()
