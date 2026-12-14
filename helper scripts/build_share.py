"""Build the zip for itch.io (browser game) from the committed/working files of city.html.

  python "helper scripts/build_share.py"               -> dist/grand-thong-auto-sindelfingen.zip
  python "helper scripts/build_share.py" serve [port]  -> serves that zip (case-sensitive, like itch.io) for testing

city.html itself is not changed: the share title and the loading text are swapped only in the zip's index.html.
"""
import http.server, mimetypes, os, subprocess, sys, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'dist', 'grand-thong-auto-sindelfingen.zip')
NAME = 'Grand Thong Auto Sindelfingen'
SCRIPTS = ['breakables.js', 'data-utm.js', 'foliage.js', 'infra.js', 'props.js', 'shops.js', 'shops_auto.js', 'water.js']
SKIP = {'assets/title-sindelfingen.png'}

LOGO = ('<div class="logo" style="height:auto;margin-top:7vh;text-align:center;color:#fff;font-family:Anton,Impact,sans-serif;'
        'line-height:1.08;text-shadow:0 4px 0 #1a0a1a,0 0 18px rgba(40,0,40,.6)">'
        '<div style="font-size:clamp(34px,10vh,100px)">GRAND THONG AUTO</div>'
        '<div style="font-size:clamp(28px,8vh,80px);color:#ffb43c">SINDELFINGEN</div></div>')
LOADING = ('<div id="loading" style="display:none;text-align:center;line-height:1.5"><div>Sindelfingen wird gebaut…'
           '<div style="font:600 16px/1.6 system-ui,sans-serif;opacity:.8">Das kann ein paar Minuten dauern. '
           'Bitte den Tab offen lassen.</div></div></div>')

SWAPS = [
    ('<title>Open City Sindelfingen</title>', f'<title>{NAME}</title>'),
    ('<img src="assets/title-sindelfingen.png" alt="Grand Theft Auto Sindelfingen" class="logo">', LOGO),
    ('<div id="loading" style="display:none">Sindelfingen wird gebaut…</div>', LOADING),
    ('Kenney, Quaternius (CC0) ·', 'Kenney, Quaternius, iPoly3D (CC0) · Fotos: Shisma, Anton Porsche (CC BY 4.0), AleGranholm (CC BY 2.0), Ricardo Mertsch ·'),
]


def build():
    with open(os.path.join(ROOT, 'city.html'), encoding='utf-8', newline='') as f:
        html = f.read()
    for old, new in SWAPS:
        if html.count(old) != 1:
            sys.exit(f'expected exactly once in city.html, found {html.count(old)}: {old[:70]}')
        html = html.replace(old, new)
    tracked = subprocess.run(['git', 'ls-files', '-z', 'assets', 'city'], cwd=ROOT, capture_output=True, check=True).stdout
    files = SCRIPTS + [p for p in tracked.decode('utf-8').split('\0') if p and p not in SKIP]
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    total = big = 0
    with zipfile.ZipFile(OUT, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        z.writestr('index.html', html)
        for p in files:
            size = os.path.getsize(os.path.join(ROOT, p))
            total += size
            big = max(big, size)
            z.write(os.path.join(ROOT, p), p)
    print(f'{OUT}\n{len(files) + 1} files, {total / 1e6:.0f} MB unpacked, largest {big / 1e6:.0f} MB, zip {os.path.getsize(OUT) / 1e6:.0f} MB')


def serve(port):
    z = zipfile.ZipFile(OUT)
    data = {n: z.read(n) for n in z.namelist()}

    class H(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            p = self.path.split('?')[0].lstrip('/') or 'index.html'
            body = data.get(p)
            self.send_response(200 if body is not None else 404)
            kind = 'text/javascript' if p.endswith('.js') else mimetypes.guess_type(p)[0] or 'application/octet-stream'
            self.send_header('Content-Type', kind)
            self.send_header('Content-Length', str(len(body or b'')))
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            self.wfile.write(body or b'')

    print(f'share zip on http://localhost:{port}', flush=True)
    http.server.ThreadingHTTPServer(('127.0.0.1', port), H).serve_forever()


if __name__ == '__main__':
    if sys.argv[1:2] == ['serve']:
        serve(int(sys.argv[2]) if len(sys.argv) > 2 else 8695)
    else:
        build()
