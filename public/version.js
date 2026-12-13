// Versi panel di semua tulisan "Panel V...":
//  - di APK     : versi APK yang sedang terpasang (otomatis ikut berubah setelah update)
//  - di browser : versi panel dari server (package.json di backend)
(function () {
  function apkVersion() {
    try {
      var a = window.AndroidApp || (window.parent && window.parent.AndroidApp);
      if (a && a.getVersionName) {
        var v = String(a.getVersionName() || '').trim();
        if (v) return v;
      }
    } catch (e) {}
    return '';
  }
  function show(v) {
    if (!v) return;
    v = String(v).replace(/^v/i, '');
    var els = document.querySelectorAll('[data-pv]');
    for (var i = 0; i < els.length; i++) {
      els[i].textContent = els[i].getAttribute('data-pv') + v;
    }
    try { localStorage.setItem('panelVersion', v); } catch (e) {}
  }
  function run() {
    var v = apkVersion();
    if (v) { show(v); return; }
    try { var c = localStorage.getItem('panelVersion'); if (c) show(c); } catch (e) {}
    fetch('/api/panel-version', { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (j) { show(j && j.version); })
      .catch(function () {});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();

  // Font dimuat SETELAH halaman selesai, supaya tidak menunda window.onload (sinyal lemot).
  function loadFonts() {
    try {
      if (document.getElementById('pv-fonts')) return;
      var l = document.createElement('link');
      l.id = 'pv-fonts'; l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@400;500;700&display=swap';
      document.head.appendChild(l);
    } catch (e) {}
  }
  if (document.readyState === 'complete') loadFonts();
  else window.addEventListener('load', loadFonts);

  // Browser saja: ambil halaman tujuan lebih dulu supaya pindah halaman terasa instan.
  // (Di APK perpindahan sudah ditangani aplikasi tanpa loading.)
  function prefetchPages() {
    try {
      if (window.parent !== window) return;
      if (window.AndroidApp || !HTMLScriptElement.supports || !HTMLScriptElement.supports('speculationrules')) return;
      var here = location.pathname.replace(/\/$/, '');
      var list = ['/dashboard'];
      if (here.indexOf('/admin') === 0) list = list.concat(['/admin/resourcevps', '/admin/ringkasan', '/admin/manajemenuser', '/admin/pengaturan', '/admin/serverport']);
      list = list.filter(function (p) { return p !== here; });
      if (!list.length) return;
      var s = document.createElement('script');
      s.type = 'speculationrules';
      s.textContent = JSON.stringify({ prefetch: [{ source: 'list', urls: list, eagerness: 'moderate' }] });
      document.head.appendChild(s);
    } catch (e) {}
  }
  if (document.readyState === 'complete') setTimeout(prefetchPages, 300);
  else window.addEventListener('load', function () { setTimeout(prefetchPages, 300); });
})();
