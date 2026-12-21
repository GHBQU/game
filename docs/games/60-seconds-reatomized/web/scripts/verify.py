"""Read-only integrity checks for the supplied archive and published local assets."""
from common import ROOT, ASSETS, DATA, PACKAGE, UNITY, META, ARM, digest, read
from collections import Counter
from fontTools.ttLib import TTFont
from PIL import Image
from zipfile import ZipFile
import hashlib
import re
import wave


def validate_outputs():
    archive_hash = '1e12a5557fda0f096a4ee38004623feaa46b8233644638d040ae72989cfb4b54'
    assert PACKAGE.stat().st_size == 209408645 and digest(PACKAGE) == archive_hash
    manifest = (ASSETS / 'MANIFEST.md').read_text(encoding='utf8')
    assert archive_hash in manifest
    metadata = read(DATA / 'metadata.json')
    with ZipFile(PACKAGE) as z:
        sources = set(z.namelist())
        for path, key in [(META, 'metadata'), (ARM, 'library')]:
            assert path == metadata[key]
            assert hashlib.sha256(z.read(path)).hexdigest() == metadata[key+'Sha256']
    print('Archive, metadata and ARM64 library hashes passed')
    entries = read(DATA / 'assets.json')
    inventory = {r['file'] for r in entries}
    assert len(entries) == len(inventory) == len({s.casefold() for s in inventory})
    assert inventory == {p.relative_to(ASSETS).as_posix() for p in ASSETS.rglob('*')
                         if p.is_file() and not p.name.startswith('.') and p.name != 'MANIFEST.md'}
    assert re.findall(r'^\| \[[^\]]+\]\(([^)]+)\)', manifest, re.M) == [r['file'] for r in entries]
    counts = Counter()
    for r in entries:
        path = ASSETS / r['file']
        assert r['name'] and r['id'] and path.is_file() and digest(path) == r['sha256'], path
        for component in r['source'].split(' + '):
            if not component.startswith('assets/'):
                component = UNITY + component
            pieces = component.split(' … .split')
            assert pieces[0] in sources, (path, component)
            if len(pieces) == 2:
                for index in range(int(pieces[1]) + 1):
                    assert pieces[0].removesuffix('0') + str(index) in sources
        counts[path.suffix] += 1
        if path.suffix == '.png':
            with Image.open(path) as im:
                assert list(im.size) == r['size'] and min(im.size) > 0, path
                im.verify()
        elif path.suffix == '.wav':
            with wave.open(str(path), 'rb') as wav:
                frames = wav.getnframes()
                rate, channels = wav.getframerate(), wav.getnchannels()
                assert r['size'] == f'{rate} Hz × {channels} · {frames/rate:.3f} s', path
                assert frames and len(wav.readframes(frames)) == frames * channels * wav.getsampwidth(), path
        elif path.suffix == '.ttf':
            with TTFont(path) as font:
                cmap = font.getBestCmap()
                assert cmap and 'glyf' in font, path
                if 'glyphs' in r['size']:
                    assert len(cmap) == int(r['size'].split()[0]), (path, len(cmap))
        else:
            assert path.suffix == '.txt' and path.stat().st_size > 0
    print('Checked manifest, source entries and file contents', dict(counts))
    return inventory, sources


def validate_tables(inventory, sources):
    raw, decoded = read(DATA / 'graphs.json'), read(DATA / 'events.json')
    tr = read(DATA / 'localization.json')
    cn = tr['languages'].index('zh-CN')
    terms = {k: text[cn] for k, text in tr['terms'].items() if text[cn]}
    for name, graph in raw.items():
        assert UNITY + graph['source'] in sources or UNITY + graph['source'] + '.split0' in sources
        if name not in decoded:
            continue
        runtime = decoded[name]
        assert (runtime['id'], runtime['source']) == (graph['id'], graph['source'])
        assert runtime['nodes'].keys() == graph['nodes'].keys()
        for ident, n in runtime['nodes'].items():
            assert n['links'] == graph['nodes'][ident]['links'], (name, ident)
            assert all(str(e[1]) in runtime['nodes'] for e in n['links']), (name, ident)
            if n['type'] == 'Chance':
                assert len(n['weights']) == len(n['links']) and abs(sum(n['weights'])-100) < .01, (name, ident)
            if n.get('term'):
                assert n['term'] in terms, (name, ident, n['term'])
    game = read(DATA / 'gameplay.json')
    for key, item in game['items'].items():
        assert item['icon'] in inventory and item['menuIcon'] in inventory and item['term'] in terms, key
    for text in terms.values():
        for code in re.findall(r'<sprite[^>]*name="([^"]+)"', text):
            assert f'SurvivalUI/{code.lower()}.png' in inventory, code
    for file in [ROOT / 'index.html', *sorted((ROOT/'css').glob('*.css'))]:
        text = file.read_text(encoding='utf8')
        assert not re.search(r'https?://|\bfetch\(|XMLHttpRequest|WebSocket\(', text), file
        for local in re.findall(r'''url\(["']?([^"'\)]+)["']?\)''', text):
            for player in game['speeds']:
                path = local.replace('${game.s.player}', player)
                assert (file.parent / path).is_file(), (file, path)
    for doc in [*sorted((ROOT/'docs').glob('*.md')), *ROOT.glob('README.md')]:
        for dest in re.findall(r'\[[^\]]+\]\(([^)]+)\)', doc.read_text(encoding='utf8')):
            assert (doc.parent / dest.split('#')[0]).is_file(), (doc, dest)
    print('Matched', len(decoded), 'executable graphs against', len(raw), 'raw graphs, and checked text, icons, CSS and document links')


if __name__ == '__main__':
    validate_tables(*validate_outputs())
