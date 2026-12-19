/* Pembantu kecil untuk halaman admin mandiri (Kelola Store & Kelola Wallet). */
function $(id) { return document.getElementById(id); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
async function api(url, body) {
  var opts = body === undefined ? { cache: 'no-store' } : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
  var r = await fetch(url, opts), d = {};
  try { d = await r.json(); } catch (e) {}
  return { ok: r.ok, status: r.status, data: d };
}
function toggleAdminDrawer(force) {
  var open = typeof force === 'boolean' ? force : !document.body.classList.contains('drawer-open');
  document.body.classList.toggle('drawer-open', open);
  var d = $('admin-drawer'); if (d) d.setAttribute('aria-hidden', String(!open));
}
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') toggleAdminDrawer(false); });

// Menu samping admin: halaman Wallet & Store tidak memuat admin.js, jadi navigasinya harus ada di sini
// (sebelumnya tombol Resource VPS / Ringkasan / Manajemen User / Pengaturan tidak bereaksi di dua halaman itu).
var ADMIN_SECTION_ROUTES = {
  'section-resource': '/admin/resourcevps',
  'section-overview': '/admin/ringkasan',
  'section-users': '/admin/manajemenuser',
  'section-settings': '/admin/pengaturan'
};
function adminNavigate(id) {
  var route = ADMIN_SECTION_ROUTES[id];
  toggleAdminDrawer(false);
  if (route) { document.documentElement.classList.add('adm-navigating'); window.location.href = route; }
}
