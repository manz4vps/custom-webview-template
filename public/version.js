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
})();
