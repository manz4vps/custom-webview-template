#!/usr/bin/env python3
"""Buat ulang app/src/main/assets/www/index.html dari folder public/ (file panel)."""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PUB = ROOT / 'public'
OUT = ROOT / 'app/src/main/assets/www/index.html'
PAGES = {n: n for n in ['login', 'dashboard', 'panel', 'admin-resourcevps', 'admin-ringkasan',
         'admin-manajemenuser', 'admin-pengaturan', 'serverport', 'manageuser', 'admin-store', 'admin-wallet']}
ASSETS = ['panel-common.js', 'panel.css', 'panel.js', 'console.js', 'filemanager.js', 'admin.js', 'serverport.js', 'version.js', 'smooth.css',
          'admin-shell.js', 'admin-ui.css', 'lease.js', 'notify.js',
          'adm-tabs.js', 'adm-users.js', 'adm-pro.js', 'adm-pro.css', 'srv-ux.js', 'fm-ux.js']

def read(name):
    p = PUB / name
    if not p.exists():
        sys.exit(f'GAGAL: public/{name} tidak ada')
    return p.read_text(encoding='utf-8')

def konversi(s):
    """Ubah kode web jadi versi APK."""
    s = re.sub(r'\bwindow\.location\b', '__LOC', s)
    s = re.sub(r'(?<![\w.$\'"-])location(?=\.(?:href|pathname|search|hash|origin|host|hostname|protocol|reload|replace|assign)\b)', '__LOC', s)
    s = re.sub(r'(?<![\w.$])(?:window\.)?history(?=\.(?:pushState|replaceState|state)\b)', '__HIST', s)
    s = re.sub(r'(?<![\w.$])io\((?=\)|\{)', '__io(', s)
    s = s.replace('navigator.serviceWorker.register(', '__noSW(')
    return s

TAB_UPDATE = ROOT / 'apk' / 'update-tab.html'

def sisip_tab_update(h):
    """Sisipkan tab "App Update" ke dashboard (khusus APK; public/dashboard.html untuk web tidak diubah)."""
    if not TAB_UPDATE.exists():
        sys.exit('GAGAL: apk/update-tab.html tidak ada')
    parts = re.split(r'<!--@(NAV|VIEW|END)-->', TAB_UPDATE.read_text(encoding='utf-8'))
    blk = {parts[i]: parts[i + 1].strip() for i in range(1, len(parts) - 1, 2)}

    def sub(pat, rep, label, flags=0):
        nonlocal h
        h, n = re.subn(pat, rep, h, count=1, flags=flags)
        if n != 1:
            sys.exit(f'GAGAL: tab App Update tidak bisa disisipkan ke dashboard ({label} tidak ditemukan). '
                     'Susunan dashboard.html berubah, sesuaikan sisip_tab_update() di build-apk.py')

    sub(r"(const TABS = \[[^\]]*)\];", lambda m: m.group(1) + ", 'update'];", 'daftar TABS')
    sub(r"(const TITLES = \{[^}]*)\}", lambda m: m.group(1) + ", update: 'App Update' }", 'daftar TITLES')
    sub(r"(var ok = \[[^\]]*)\];", lambda m: m.group(1) + ",'update'];", 'daftar tab awal (var ok)')
    sub(r"</nav>(\s*<div class=\"sb-foot\">)", lambda m: blk['NAV'] + '\n  </nav>' + m.group(1), 'menu samping')
    sub(r"</main>", lambda m: blk['VIEW'] + '\n</main>', 'isi halaman (</main>)')
    i = h.rfind('</body>')
    if i < 0:
        sys.exit('GAGAL: </body> dashboard tidak ditemukan')
    return h[:i] + blk['END'] + '\n' + h[i:]

def halaman(h, nama=''):
    h = re.sub(r'<link rel="manifest"[^>]*>', '', h)
    h = h.replace('<link rel="prefetch" href="/panel.css">', '<style>/*@A:panel.css*/</style>')
    h = re.sub(r'<link rel="(?:prefetch|preload)" href="/[^"]*\.js"[^>]*>', '', h)
    h = h.replace('<script src="/socket.io/socket.io.js"></script>', '')
    h = h.replace('<link rel="stylesheet" href="/smooth.css">', '<style>/*@A:smooth.css*/</style>')
    h = h.replace('<link rel="stylesheet" href="/admin-ui.css">', '<style>/*@A:admin-ui.css*/</style>')
    h = re.sub(r'<link rel="stylesheet" href="/adm-pro\.css[^"]*">', '<style>/*@A:adm-pro.css*/</style>', h)
    # admin-nav.js = menu admin satu halaman berbasis iframe (khusus browser). Di APK tiap halaman admin dibuka langsung.
    h = re.sub(r'<script src="/admin-nav\.js[^"]*"></script>', '', h)
    # panel.html: pemuat CSS & JS dinamis diganti isi file langsung
    h = re.sub(r'<script>\s*const cssLink\b.*?</script>', '<style>/*@A:panel.css*/</style>', h, flags=re.S)
    h = re.sub(r'<script>\s*const autoVersion\b.*?</script>',
               '<script>const autoVersion=0;</script><script>/*@A:panel.js*/</script>'
               '<script>/*@A:console.js*/</script><script>/*@A:filemanager.js*/</script>', h, flags=re.S)
    h = re.sub(r'<script src="/([\w.\-]+\.js)(?:\?[^"]*)?"></script>', r'<script>/*@A:\1*/</script>', h)
    sisa = re.findall(r'(?:src|href)="/[\w.\-]+\.(?:js|css)[^"]*"', h)
    if sisa:
        sys.exit(f'GAGAL: file lokal belum ikut digabung: {sisa}')
    if nama == 'dashboard':
        h = sisip_tab_update(h)
    return konversi(h)

def main():
    html = OUT.read_text(encoding='utf-8')
    m = re.search(r'(<script type="application/json" id="D">)(.*?)(</script>)', html, re.S)
    if not m:
        sys.exit('GAGAL: blok data tidak ditemukan di index.html')
    data = json.loads(m.group(2))
    data['pages'] = {k: halaman(read(f'{v}.html'), k) for k, v in PAGES.items()}
    data['assets'] = {a: konversi(read(a)) for a in ASSETS}
    for k, h in data['pages'].items():
        for a in re.findall(r'/\*@A:([\w.\-]+)\*/', h):
            if a not in data['assets']:
                sys.exit(f'GAGAL: halaman {k} butuh {a}, tambahkan ke ASSETS')
    blob = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
    OUT.write_text(html[:m.start(2)] + blob + html[m.end(2):], encoding='utf-8')
    print(f'OK: index.html dibuat ({OUT.stat().st_size // 1024} KB)')

if __name__ == '__main__':
    main()
