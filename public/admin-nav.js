// Menu admin satu halaman: /admin#kelolawallet, /admin#pengaturan, dst.
// Pertama kali membuka sebuah menu: loading seperti biasa (bar biru tipis di atas).
// Setelah itu pindah menu langsung tampil tanpa loading. Refresh browser = muat ulang seperti biasa.
// Cara kerja: /admin adalah halaman induk yang sangat ringan. Tiap menu (halaman admin yang sudah ada) dimuat sekali di iframe
// lalu cukup ditampilkan / disembunyikan, dan menu yang belum dibuka dimuat pelan-pelan di belakang layar.
(function () {
 var TABS = {
  resourcevps: '/admin/resourcevps', ringkasan: '/admin/ringkasan', manajemenuser: '/admin/manajemenuser',
  kelolastore: '/admin/store', kelolawallet: '/admin/wallet', pengaturan: '/admin/pengaturan', kelolaport: '/admin/serverport'
 };
 var ALIAS = { kelolawalet: 'kelolawallet', wallet: 'kelolawallet', store: 'kelolastore', port: 'kelolaport', ipport: 'kelolaport', kelolaipport: 'kelolaport', serverport: 'kelolaport', resource: 'resourcevps', user: 'manajemenuser', users: 'manajemenuser' };
 var TAB_BY_ROUTE = {};
 Object.keys(TABS).forEach(function (t) { TAB_BY_ROUTE[TABS[t]] = t; });
 var DEFAULT_TAB = 'resourcevps';
 var TTL = 5 * 60 * 1000; // menu yang sudah lama tidak dibuka diperbarui diam-diam di belakang saat dibuka lagi
 var root = document.documentElement;

 function norm(p) { p = String(p || '').replace(/\/+$/, ''); return p || '/'; }
 function adminRoute(url) {
  try {
   var u = new URL(url, location.href);
   if (u.origin !== location.origin || u.search) return null;
   var p = norm(u.pathname);
   return TAB_BY_ROUTE[p] ? p : null;
  } catch (e) { return null; }
 }
 function dropBar() { setTimeout(function () { root.classList.remove('adm-navigating'); }, 0); }

 // ---------- di dalam iframe (halaman menu): teruskan perpindahan menu ke halaman induk ----------
 if (window.top !== window.self) {
  if (!window.navigation || typeof window.navigation.addEventListener !== 'function') return;
  navigation.addEventListener('navigate', function (e) {
   if (!e.cancelable || e.hashChange || e.downloadRequest !== null || e.formData || e.navigationType === 'reload') return;
   var u; try { u = new URL(e.destination.url); } catch (x) { return; }
   if (u.origin !== location.origin) return;
   var r = adminRoute(u.href);
   try {
    if (r && window.top.__admNav) { e.preventDefault(); dropBar(); window.top.__admNav.go(TAB_BY_ROUTE[r]); }
    else if (!r) { e.preventDefault(); dropBar(); window.top.location.href = u.href; } // Dashboard, logout, detail user, dll: halaman penuh
   } catch (x) {}
  });
  return;
 }

 // ---------- halaman induk (/admin) ----------
 if (!document.body || !document.body.hasAttribute('data-adm-hub')) return;

 var frames = {};   // tab -> { el, loaded, loadedAt, hiddenAt, dirty, refreshing }
 var current = null, bootEl = document.getElementById('adm-boot');

 function tabFromHash() {
  var h = ''; try { h = decodeURIComponent((location.hash || '').slice(1)); } catch (e) { h = (location.hash || '').slice(1); }
  h = h.toLowerCase().replace(/[^a-z0-9]/g, '');
  h = ALIAS[h] || h;
  return TABS[h] ? h : null;
 }
 function frameEl(tab, visible) {
  var f = document.createElement('iframe');
  f.src = TABS[tab] + '?embed=1';
  f.title = tab;
  f.setAttribute('data-adm-tab', tab);
  f.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;border:0;background:#0f172a;z-index:5;display:' + (visible ? 'block' : 'none');
  document.body.appendChild(f);
  return f;
 }
 function watch(tab, rec) {
  rec.el.addEventListener('load', function () {
   rec.loaded = true; rec.loadedAt = Date.now(); rec.dirty = false;
   try { rec.el.contentDocument.addEventListener('input', function () { rec.dirty = true; }, true); } catch (e) {}
   if (bootEl) { bootEl.remove(); bootEl = null; }
   if (current === tab) root.classList.remove('adm-navigating');
   schedulePreload();
  });
 }
 function mk(tab, visible) {
  var rec = { el: null, loaded: false, loadedAt: 0, hiddenAt: visible ? 0 : Date.now(), dirty: false, refreshing: false };
  rec.el = frameEl(tab, visible);
  frames[tab] = rec;
  watch(tab, rec);
  return rec;
 }
 // Perbarui menu yang sudah lama tidak dibuka tanpa terlihat: muat versi baru di belakang, tukar kalau selesai (dilewati kalau sempat diketik).
 function refreshQuietly(tab) {
  var rec = frames[tab];
  if (!rec || rec.refreshing) return;
  rec.refreshing = true;
  var nf = frameEl(tab, false);
  nf.addEventListener('load', function () {
   var cur = frames[tab];
   if (!cur || cur.dirty) { nf.remove(); if (cur) cur.refreshing = false; return; }
   nf.style.display = cur.el.style.display;
   cur.el.remove();
   cur.el = nf; cur.loaded = true; cur.loadedAt = Date.now(); cur.refreshing = false; cur.dirty = false;
   try { nf.contentDocument.addEventListener('input', function () { cur.dirty = true; }, true); } catch (e) {}
  });
 }
 function show(tab) {
  current = tab;
  Object.keys(frames).forEach(function (k) {
   var r = frames[k];
   if (k !== tab && r.el.style.display !== 'none') { r.el.style.display = 'none'; r.hiddenAt = Date.now(); }
  });
  var rec = frames[tab];
  if (!rec) { rec = mk(tab, true); root.classList.add('adm-navigating'); }
  else {
   rec.el.style.display = 'block';
   if (rec.loaded) {
    root.classList.remove('adm-navigating');
    if (rec.hiddenAt && Date.now() - rec.hiddenAt > TTL && Date.now() - rec.loadedAt > TTL) refreshQuietly(tab);
   } else root.classList.add('adm-navigating');
  }
  rec.hiddenAt = 0;
  try { if (rec.el.contentWindow) rec.el.contentWindow.focus(); } catch (e) {}
 }

 // Muat menu lain pelan-pelan di belakang layar (satu per satu), supaya saat dibuka sudah siap.
 var preloadTimer = null;
 function schedulePreload() {
  if (preloadTimer) return;
  if (navigator.connection && navigator.connection.saveData) return;
  preloadTimer = setTimeout(function () { preloadTimer = null; preloadNext(); }, 1500);
 }
 function preloadNext() {
  var pending = Object.keys(frames).some(function (k) { return !frames[k].loaded; });
  if (pending) { schedulePreload(); return; }
  var next = Object.keys(TABS).filter(function (t) { return !frames[t]; })[0];
  if (!next) return;
  var run = function () { mk(next, false); };
  if (window.requestIdleCallback) requestIdleCallback(run, { timeout: 4000 }); else run();
 }

 window.__admNav = {
  go: function (tab) { if (TABS[tab]) location.hash = '#' + tab; },
  show: show
 };

 function sync() {
  var t = tabFromHash();
  if (!t) { t = current || DEFAULT_TAB; try { history.replaceState(null, '', '#' + t); } catch (e) {} }
  else if (location.hash !== '#' + t) { try { history.replaceState(null, '', '#' + t); } catch (e) {} } // rapikan alias (mis. #kelolawalet)
  show(t);
 }
 window.addEventListener('hashchange', sync);
 sync();
})();
