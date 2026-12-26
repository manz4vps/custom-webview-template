// Sewa server & Renewal Bypass.
// - Settings server : kartu "Server Lease & Renewal" (Renew, Pasang/Copot Bypass, Auto-Renew, status bypass di pojok kanan atas).
// - Store           : kartu "15-day renewal bypass" ala Pingless (Activate -> pilih server) + daftar bypass milikmu.
// Bypass: waktu 15 hari langsung jalan sejak dibeli. Bisa dipasang / dicopot / dipindah selama belum habis.
(function () {
 const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
 const fmt = (n) => Number(n).toLocaleString('id-ID');
 const pad = (n) => String(n).padStart(2, '0');
 const date = (t) => new Date(t).toLocaleString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
 const dshort = (t) => { const d = new Date(t); return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) + ', ' + pad(d.getHours()) + '.' + pad(d.getMinutes()); };
 const DAY = 86400000;
 const panel = document.getElementById('settings-view'), store = document.getElementById('view-store');
 const host = panel || store;
 if (!host) return;
 const box = el('div', 'mb-5 lease-box');
 // Settings server: di atas Upgrade Resource. Store: di bagian paling bawah tab Upgrade (store-lease-slot).
 const before = panel && document.getElementById('rs-card');
 if (before) before.parentNode.insertBefore(box, before);
 else if (panel) host.append(box);
 else { const slot = document.getElementById('store-lease-slot'); if (slot) slot.append(box); else { box.className = 'mt-5'; host.append(box); } }
 let warned = false, DATA = null;

 const notify = (type, msg) => { try { window.panelNotify(type, msg); } catch (e) {} };
 async function send(action, server, extra, question) {
  if (question && !(await window.panelConfirm(question))) return false;
  try {
   const r = await fetch('/api/lease/' + action, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ server, ...extra }) });
   const d = await r.json();
   if (!r.ok) { notify('error', d.error || 'Gagal.'); return false; }
   notify('success', { auto: 'Auto-Renew diperbarui.', 'use-bypass': 'Renewal Bypass dipasang.', 'detach-bypass': 'Renewal Bypass dicopot.', 'buy-bypass': 'Renewal Bypass aktif.', renew: 'Server diperpanjang.' }[action] || 'Berhasil.');
   render(d);
   try { window.dispatchEvent(new CustomEvent('lease-changed')); } catch (e) {}
   return true;
  } catch (e) { notify('error', 'Koneksi error.'); return false; }
 }
 function button(label, cls, onclick) {
  const b = el('button', 'h-10 px-4 rounded-xl text-sm font-bold active:scale-95 transition ' + cls, label);
  b.type = 'button'; b.onclick = onclick; return b;
 }

 // ───────────── Modal pilih server (ala Pingless) ─────────────
 let modal = null;
 function closeModal() { if (modal) { modal.remove(); modal = null; } }
 // mode 'buy' = beli bypass baru; mode 'attach' = pasang bypass yang sudah dimiliki
 function openModal(d, mode) {
  closeModal();
  const o = el('div', ''); o.style.cssText = 'position:fixed;inset:0;z-index:90;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(2,6,15,.72);backdrop-filter:blur(4px)';
  const c = el('div', ''); c.style.cssText = 'width:100%;max-width:420px;border-radius:18px;background:#141a27;border:1px solid rgba(255,255,255,.08);box-shadow:0 30px 80px rgba(0,0,0,.6);overflow:hidden';
  const head = el('div', ''); head.style.cssText = 'display:flex;align-items:center;justify-content:space-between;padding:18px 20px;border-bottom:1px solid rgba(255,255,255,.07)';
  const title = el('h3', '', mode === 'buy' ? 'Activate ' + d.bypassDays + '-Day Renewal Bypass' : 'Attach Renewal Bypass'); title.style.cssText = 'font-size:17px;font-weight:800;color:#fff';
  const x = el('button', '', '\u2715'); x.type = 'button'; x.style.cssText = 'color:#94a3b8;font-size:18px;width:32px;height:32px'; x.onclick = closeModal;
  head.append(title, x);
  const body = el('div', ''); body.style.cssText = 'padding:18px 20px';
  const p = el('p', '', mode === 'buy' ? 'Select which server should receive ' + d.bypassDays + ' days of automatic renewal bypass. The ' + d.bypassDays + ' days start counting right after purchase.' : 'Select which server should use this bypass. It keeps its original expiry time.'); p.style.cssText = 'font-size:13px;line-height:1.55;color:#94a3b8';
  const lab = el('p', '', 'Target Server'); lab.style.cssText = 'font-size:13px;font-weight:700;color:#e2e8f0;margin:16px 0 6px';
  const sel = el('select', ''); sel.style.cssText = 'width:100%;height:46px;border-radius:12px;background:#0e131d;border:1px solid rgba(255,255,255,.1);color:#fff;padding:0 12px;font-size:14px;outline:none';
  let firstFree = null;
  d.servers.forEach((s) => {
   const o2 = el('option', '', s.name + (s.bypassed ? ' (Already bypassed)' : '')); o2.value = s.name; o2.disabled = !!s.bypassed;
   if (!s.bypassed && firstFree === null) firstFree = s.name;
   sel.append(o2);
  });
  if (mode === 'buy') { const none = el('option', '', 'Don\u2019t attach yet (keep it)'); none.value = ''; sel.append(none); }
  if (firstFree !== null) sel.value = firstFree; else if (mode === 'buy') sel.value = '';
  const foot = el('div', ''); foot.style.cssText = 'display:flex;justify-content:flex-end;gap:10px;margin-top:20px';
  const cancel = el('button', '', 'Cancel'); cancel.type = 'button'; cancel.style.cssText = 'height:44px;padding:0 20px;border-radius:12px;background:#0e131d;border:1px solid rgba(255,255,255,.1);color:#fff;font-weight:700;font-size:14px'; cancel.onclick = closeModal;
  const ok = el('button', '', 'Confirm Activation'); ok.type = 'button'; ok.style.cssText = 'height:44px;padding:0 20px;border-radius:12px;background:#4da6ff;color:#08111f;font-weight:800;font-size:14px';
  if (mode === 'attach') ok.textContent = 'Confirm';
  ok.onclick = async () => {
   const v = sel.value;
   if (mode === 'attach' && !v) return notify('error', 'Pilih server dulu.');
   ok.disabled = true; ok.style.opacity = '.6';
   const done = mode === 'buy' ? await send('buy-bypass', v, {}) : await send('use-bypass', v, {});
   if (done) closeModal(); else { ok.disabled = false; ok.style.opacity = '1'; }
  };
  foot.append(cancel, ok);
  body.append(p, lab, sel, foot);
  c.append(head, body); o.append(c);
  o.addEventListener('click', (e) => { if (e.target === o) closeModal(); });
  document.body.append(o); modal = o;
 }

 // ───────────── Settings server ─────────────
 function settingsCard(d, s) {
  const c = el('div', 'rounded-2xl border border-slate-700/60 bg-[#151c2b] overflow-hidden mb-3');
  const bypass = s.bypassed, left = Math.max(0, s.until - d.now), period = d.periodDays * DAY, bypassLeft = Math.max(0, s.bypassUntil - d.now);
  const head = el('div', 'flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-700/60');
  const badge = s.adminSuspend ? ['DISUSPEND ADMIN', 'bg-red-500/15 text-red-400'] : s.suspended ? ['SUSPENDED', 'bg-red-500/15 text-red-400'] : bypass ? ['BYPASS: AKTIF', 'bg-emerald-500/15 text-emerald-400'] : ['BYPASS: NON AKTIF', 'bg-slate-600/30 text-slate-400'];
  head.append(el('h3', 'text-sm font-black text-white', 'Server Lease & Renewal'), el('span', 'text-[10px] font-black px-2.5 py-1 rounded-full whitespace-nowrap ' + badge[1], badge[0]));
  const body = el('div', 'p-4');
  body.append(el('p', 'text-xs text-slate-400', s.adminSuspend ? 'Server disuspend oleh admin. Hubungi admin.' : bypass ? 'Renewal bypass aktif sampai ' + date(s.bypassUntil) : s.suspended ? 'Server disuspend. Renew untuk menyalakannya lagi.' : 'Aktif sampai ' + date(s.until)));
  const row = el('div', 'flex justify-between gap-2 mt-3 text-xs');
  row.append(el('b', 'text-white', 'Masa sewa ' + (bypass ? d.bypassDays : d.periodDays) + ' hari'), el('span', 'text-slate-400 text-right', bypass ? 'Sisa ' + Math.max(1, Math.ceil(bypassLeft / DAY)) + ' hari' : 'Renew ' + fmt(d.renewPrice) + ' credits per ' + d.periodDays + ' hari'));
  const bar = el('div', 'h-1.5 rounded-full bg-slate-700/50 mt-2 overflow-hidden'), fill = el('div', 'h-full bg-sky-400');
  fill.style.width = Math.min(100, bypass ? bypassLeft / (d.bypassDays * DAY) * 100 : left / period * 100) + '%';
  bar.append(fill);
  const actions = el('div', 'flex flex-wrap gap-2 mt-4');
  if (!s.adminSuspend) {
   actions.append(button('Renew (' + fmt(d.renewPrice) + ' Credits)', 'bg-sky-400 text-slate-900', () => send('renew', s.name, {}, { title: 'Perpanjang server', message: 'Renew ' + s.name + ' seharga ' + fmt(d.renewPrice) + ' credits?', ok: 'Renew' })));
   if (bypass) actions.append(button('Copot Bypass', 'border border-red-500/40 text-red-300', () => send('detach-bypass', s.name, {}, { title: 'Copot Renewal Bypass', message: 'Copot bypass dari ' + s.name + '? Waktu bypass tetap jalan dan bisa dipasang lagi ke server mana pun sampai habis.', ok: 'Copot' })));
   else if (d.bypassFree > 0) actions.append(button('Pasang Bypass', 'border border-slate-600/60 text-white', () => send('use-bypass', s.name, {}, { title: 'Pasang Renewal Bypass', message: 'Pasang 1 bypass ke ' + s.name + '? Masa aktif bypass mengikuti sejak dibeli.', ok: 'Pasang' })));
   else actions.append(button('Beli Bypass di Store', 'border border-slate-600/60 text-white', () => { location.href = '/dashboard#store'; }));
   actions.append(button('Auto-Renew: ' + (s.auto ? 'ON' : 'OFF'), 'border border-slate-600/60 ' + (s.auto ? 'text-emerald-400' : 'text-slate-300'), () => send('auto', s.name, { on: !s.auto })));
  }
  body.append(row, bar, actions);
  if (!s.auto && !bypass && !s.suspended) body.append(el('p', 'text-[11px] text-slate-500 mt-3', 'Auto-Renew OFF: server disuspend saat masa sewa habis kalau tidak di-renew.'));
  c.append(head, body);
  return c;
 }

 // ───────────── Store (Pingless style) ─────────────
 function ring(label) {
  const w = el('div', ''); w.style.cssText = 'width:72px;height:72px;flex-shrink:0';
  w.innerHTML = '<svg width="72" height="72" viewBox="0 0 72 72"><circle cx="36" cy="36" r="31" fill="none" stroke="#34d399" stroke-width="4"/><text x="36" y="41" text-anchor="middle" font-size="15" font-weight="800" fill="#e2e8f0">' + label + '</text></svg>';
  return w;
 }
 function storeBox(d) {
  const wrap = el('div', '');
  // Kartu utama
  const card = el('div', ''); card.style.cssText = 'padding:20px;border-radius:18px;background:#19212f;border:1px solid rgba(255,255,255,.07)';
  card.append(ring(d.bypassDays + 'd'));
  const t = el('div', ''); t.style.cssText = 'display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:14px';
  const h = el('h3', '', d.bypassDays + '-day renewal bypass'); h.style.cssText = 'font-size:19px;font-weight:800;color:#fff';
  const tag = el('span', '', 'SET & FORGET'); tag.style.cssText = 'font-size:10px;font-weight:800;letter-spacing:.06em;padding:3px 8px;border-radius:7px;color:#34d399;background:rgba(52,211,153,.12)';
  t.append(h, tag);
  const p = el('p', '', 'Skip the ' + d.periodDays + '-day renew cycle on one server for ' + d.bypassDays + ' days. No reminders, no surprise stops while you\u2019re away. The ' + d.bypassDays + ' days start when you buy it.'); p.style.cssText = 'font-size:14px;line-height:1.55;color:#94a3b8;margin-top:8px';
  const row = el('div', ''); row.style.cssText = 'display:flex;align-items:center;gap:14px;margin-top:16px';
  const price = el('div', ''); price.innerHTML = '<div style="font-size:24px;font-weight:800;color:#fff;line-height:1">' + fmt(d.bypassPrice) + '</div><div style="font-size:12px;color:#94a3b8;margin-top:3px">credits</div>';
  const act = el('button', ''); act.type = 'button';
  act.style.cssText = 'height:46px;padding:0 22px;border-radius:12px;background:#4da6ff;color:#08111f;font-weight:800;font-size:15px;display:inline-flex;align-items:center;gap:8px';
  act.innerHTML = '<svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m5.6-4A12 12 0 0112 2.9 12 12 0 013.4 6 12 12 0 003 9c0 5.6 3.8 10.3 9 11.6 5.2-1.3 9-6 9-11.6 0-1-.1-2-.4-3z"/></svg>Activate';
  act.onclick = () => { if (!d.servers.length) return notify('error', 'Create a server first.'); openModal(d, 'buy'); };
  row.append(price, act);
  card.append(t, p, row);
  wrap.append(card);

  // Bypass milik user
  if (d.bypasses.length) {
   const h2 = el('p', ''); h2.textContent = 'Your bypasses'; h2.style.cssText = 'font-size:13px;font-weight:800;color:#cbd5e1;margin:18px 2px 8px';
   wrap.append(h2);
   d.bypasses.forEach((b) => {
    const r = el('div', ''); r.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 16px;margin-bottom:8px;border-radius:14px;background:#141a27;border:1px solid rgba(255,255,255,.07)';
    const left = el('div', ''); left.style.minWidth = '0';
    const days = Math.max(1, Math.ceil((b.expiresAt - d.now) / DAY));
    left.innerHTML = '<div style="font-size:14px;font-weight:800;color:#fff">' + d.bypassDays + '-day bypass <span style="font-size:11px;font-weight:700;color:' + (b.server ? '#34d399' : '#94a3b8') + '">' + (b.server ? '\u2022 on ' : '\u2022 not attached') + '</span></div>';
    const sub = el('div', '', 'Expires ' + dshort(b.expiresAt) + ' \u00b7 ' + days + 'd left'); sub.style.cssText = 'font-size:12px;color:#64748b;margin-top:3px';
    if (b.server) { const sv = left.querySelector('span'); sv.textContent += b.server; }
    left.append(sub);
    const btn = el('button', '', b.server ? 'Detach' : 'Attach'); btn.type = 'button';
    btn.style.cssText = 'height:38px;padding:0 16px;border-radius:10px;font-weight:800;font-size:13px;flex-shrink:0;' + (b.server ? 'background:#0e131d;border:1px solid rgba(255,255,255,.12);color:#e2e8f0' : 'background:#4da6ff;color:#08111f');
    btn.onclick = () => b.server ? send('detach-bypass', b.server, {}) : openModal(d, 'attach');
    r.append(left, btn); wrap.append(r);
   });
  }
  return wrap;
 }

 function render(d) {
  DATA = d;
  box.textContent = '';
  if (panel) {
   const list = d.servers.filter((s) => s.name === d.current);
   box.append(el('p', 'text-xs font-bold text-slate-400 mb-2', 'Bypass belum terpasang: ' + d.bypassFree));
   list.forEach((s) => box.append(settingsCard(d, s)));
  } else {
   box.append(storeBox(d));
  }
  renewalBody(d);
 }

 // ───────────── Menu Renewal dari titik tiga di daftar server ─────────────
 let rnModal = null, rnServer = null;
 function closeRenewal() { if (rnModal) { rnModal.remove(); rnModal = null; rnServer = null; } }
 function renewalBody(d) {
  if (!rnModal) return;
  const body = rnModal.querySelector('[data-rn-body]'); body.textContent = '';
  const s = d.servers.find((x) => x.name === rnServer);
  if (!s) { body.append(el('p', 'text-sm text-slate-400', 'Server tidak ditemukan.')); return; }
  body.append(el('p', 'text-xs font-bold text-slate-400 mb-2', 'Bypass belum terpasang: ' + d.bypassFree));
  body.append(settingsCard(d, s));
 }
 window.leaseOpenRenewal = function (name) {
  closeRenewal(); rnServer = name;
  const o = el('div', ''); o.style.cssText = 'position:fixed;inset:0;z-index:95;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(2,6,15,.72);backdrop-filter:blur(4px)';
  const c = el('div', ''); c.style.cssText = 'width:100%;max-width:420px;max-height:90vh;overflow:auto;border-radius:18px;background:#141a27;border:1px solid rgba(255,255,255,.08);box-shadow:0 30px 80px rgba(0,0,0,.6)';
  const head = el('div', ''); head.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;padding:16px 18px;border-bottom:1px solid rgba(255,255,255,.07)';
  const title = el('h3', '', 'Renewal \u00b7 ' + name); title.style.cssText = 'font-size:16px;font-weight:800;color:#fff;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
  const x = el('button', '', '\u2715'); x.type = 'button'; x.style.cssText = 'color:#94a3b8;font-size:18px;width:32px;height:32px;flex-shrink:0'; x.onclick = closeRenewal;
  head.append(title, x);
  const body = el('div', ''); body.style.cssText = 'padding:16px'; body.setAttribute('data-rn-body', '');
  body.append(el('p', 'text-sm text-slate-400', 'Memuat...'));
  c.append(head, body); o.append(c);
  o.addEventListener('click', (e) => { if (e.target === o) closeRenewal(); });
  document.body.append(o); rnModal = o;
  load();
 };
 async function load() {
  try { const r = await fetch('/api/lease', { cache: 'no-store' }); if (r.ok) render(await r.json()); } catch (e) {}
 }
 new MutationObserver(() => { if (getComputedStyle(host).display !== 'none') load(); }).observe(host, { attributes: true, attributeFilter: ['style', 'class'] });
 load();
})();


// ===== Tampilan Server Suspended (halaman server) =====
// Server suspended: SEMUA tab (Console, Files, Startup, Network, Settings, dll.) ditutup. Renew lewat menu titik tiga di daftar server.
(function () {
 const host = document.getElementById('main-tab-container');
 if (!host || !document.getElementById('console-view')) return;

 const css = document.createElement('style');
 css.textContent = 'html.srv-suspended #console-view,html.srv-suspended #files-view,html.srv-suspended #versions-view,html.srv-suspended #plugins-view,html.srv-suspended #mods-view,html.srv-suspended #network-view,html.srv-suspended #startup-view,html.srv-suspended #settings-view,html.srv-suspended #fileEditor{display:none!important}';
 document.head.appendChild(css);

 const ILLUSTRATION = '<svg viewBox="0 0 360 220" width="260" height="160" aria-hidden="true">' +
  '<ellipse cx="180" cy="200" rx="150" ry="14" fill="#1e293b"/>' +
  '<circle cx="120" cy="80" r="62" fill="#334155" opacity=".55"/>' +
  '<rect x="78" y="50" width="84" height="22" rx="4" fill="#1e293b" stroke="#475569"/>' +
  '<rect x="78" y="78" width="84" height="22" rx="4" fill="#1e293b" stroke="#475569"/>' +
  '<rect x="78" y="106" width="84" height="22" rx="4" fill="#1e293b" stroke="#475569"/>' +
  '<circle cx="92" cy="61" r="3" fill="#ef4444"/><circle cx="92" cy="89" r="3" fill="#ef4444"/><circle cx="92" cy="117" r="3" fill="#ef4444"/>' +
  '<circle cx="120" cy="150" r="16" fill="#2563eb"/>' +
  '<circle cx="120" cy="158" r="14" fill="#1f2937"/>' +
  '<circle cx="120" cy="158" r="5" fill="#fff"/>' +
  '<rect x="222" y="66" width="104" height="82" rx="6" fill="#1e293b" stroke="#475569" stroke-width="2"/>' +
  '<rect x="232" y="76" width="84" height="54" rx="3" fill="#0f172a"/>' +
  '<rect x="262" y="148" width="24" height="10" fill="#334155"/>' +
  '<rect x="238" y="158" width="72" height="6" rx="3" fill="#1e293b"/>' +
  '</svg>';

 const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
 const fmt = (n) => Number(n).toLocaleString('id-ID');

 let card = null, lastKey = '';

 function ensureCard() {
  if (card) return card;
  card = el('div', 'suspend-view w-full pt-2 pb-6 flex flex-col items-center');
  card.style.display = 'none';
  host.prepend(card);
  return card;
 }

 function build(d, s) {
  const c = ensureCard();
  const admin = !!s.adminSuspend;
  const sub = admin
   ? 'Server ini disuspend oleh admin dan tidak dapat diakses.'
   : 'Server ini disuspend karena masa sewa habis dan tidak dapat diakses.';
  const hint = admin
   ? 'Hubungi admin untuk info lebih lanjut.'
   : 'Renew lewat menu \u22ee (titik tiga) di daftar server.';
  c.innerHTML =
   '<div class="w-full max-w-xl rounded-2xl bg-[#e2e8f0] shadow-2xl px-6 py-10 flex flex-col items-center text-center">' +
    ILLUSTRATION +
    '<h2 class="mt-4 text-3xl md:text-4xl font-black text-[#1e293b] tracking-tight">Server Suspended</h2>' +
    '<p class="mt-2 text-sm md:text-base text-[#334155] font-medium">' + sub + '</p>' +
    '<p class="mt-1 text-xs text-[#64748b]">' + hint + '</p>' +
    '<a href="/dashboard" class="mt-6 h-11 px-6 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm shadow inline-flex items-center active:scale-[0.98] transition">Ke Daftar Server</a>' +
   '</div>';
 }

 function setSuspended(on) {
  ensureCard().style.display = on ? '' : 'none';
  document.documentElement.classList.toggle('srv-suspended', on);
 }

 async function check() {
  try {
   const r = await fetch('/api/lease', { cache: 'no-store' });
   if (!r.ok) return;
   const d = await r.json();
   const s = (d.servers || []).find((x) => x.name === d.current);
   if (!s || !s.suspended) { lastKey = ''; setSuspended(false); return; }
   const key = s.name + '|' + (s.adminSuspend ? 'admin' : 'expired');
   if (key !== lastKey) { build(d, s); lastKey = key; }
   setSuspended(true);
  } catch (e) {}
 }

 check();
 setInterval(check, 10000);
 window.addEventListener('lease-changed', check);
})();

// ===== Badge Suspended di daftar server (dashboard) =====
(function () {
 if (!document.getElementById('home-servers') && !document.getElementById('normal-action-btns')) return;
 const css = document.createElement('style');
 css.textContent = '.srv-susp{border-color:rgba(239,68,68,.75)!important;box-shadow:0 0 0 1px rgba(239,68,68,.35),0 0 22px rgba(239,68,68,.18)!important}' +
  '.srv-susp .susp-ribbon{position:absolute;inset:0;z-index:15;display:flex;align-items:center;justify-content:center;background:rgba(15,23,42,.6);pointer-events:none}' +
  '.susp-ribbon span{display:flex;flex-direction:column;align-items:center;gap:2px;padding:10px 22px;border-radius:12px;background:#dc2626;color:#fff;font-weight:900;letter-spacing:.14em;font-size:15px;box-shadow:0 6px 24px rgba(220,38,38,.45);transform:rotate(-4deg)}' +
  '.susp-ribbon small{font-size:10px;font-weight:700;letter-spacing:.04em;opacity:.9;text-transform:none}';
 document.head.appendChild(css);

 const RED_TAG = 'text-[11px] font-black px-2.5 py-1 rounded-lg border bg-red-600 text-white border-red-400 uppercase tracking-widest whitespace-nowrap flex-shrink-0 shadow-lg';
 const RED_LINE = 'absolute left-0 top-0 bottom-0 w-1.5 bg-red-500 shadow-[0_0_12px_rgba(239,68,68,0.6)] transition-all duration-500 z-20';
 const RED_ICON = 'w-10 h-10 bg-red-500/20 rounded-xl flex items-center justify-center text-red-400 border border-red-500/30 flex-shrink-0 transition-all shadow-inner';

 let suspended = {}; // nama server -> 'admin' | 'expired'

 function paint(card, name) {
  if (!card) return;
  const why = suspended[name];
  let rib = card.querySelector('.susp-ribbon');
  if (!why) { if (rib) rib.remove(); card.classList.remove('srv-susp'); return; }
  card.classList.add('srv-susp');
  if (!rib) {
   rib = document.createElement('div'); rib.className = 'susp-ribbon';
   rib.innerHTML = '<span>SUSPENDED<small></small></span>';
   card.appendChild(rib);
  }
  const sm = rib.querySelector('small'), msg = why === 'admin' ? 'Disuspend admin' : 'Masa sewa habis \u00b7 Renew lewat menu \u22ee';
  if (sm.textContent !== msg) sm.textContent = msg;
  const st = card.querySelector('#val-status');
  if (st) { st.className = RED_TAG; st.textContent = 'Suspended'; }
  const line = card.querySelector('#status-line'); if (line) line.className = RED_LINE;
  const ic = card.querySelector('.icon-bg-container'); if (ic) ic.className = RED_ICON;
 }

 function paintAll() {
  const cards = (typeof serverCards !== 'undefined' && serverCards) || {};
  Object.keys(cards).forEach((n) => paint(cards[n], n));
 }

 // paintCard dipanggil setiap kartu diperbarui (render, socket, polling). Tempelkan badge setelahnya.
 if (typeof paintCard === 'function') {
  const orig = paintCard;
  paintCard = function (card, name) { orig(card, name); paint(card, name); };
 }

 async function refresh() {
  try {
   const r = await fetch('/api/lease', { cache: 'no-store' });
   if (!r.ok) return;
   const d = await r.json();
   const next = {};
   (d.servers || []).forEach((s) => { if (s.suspended) next[s.name] = s.adminSuspend ? 'admin' : 'expired'; });
   suspended = next;
   paintAll();
  } catch (e) {}
 }

 refresh();
 setInterval(refresh, 10000);
 setInterval(paintAll, 1500); // jaga badge tetap merah walau status dari socket menimpa
 window.addEventListener('lease-changed', refresh);
})();


// ===== Menu titik tiga (⋮) di kartu server: Renewal =====
(function () {
 if (!document.getElementById('server-card-template')) return;
 let menu = null;
 const closeMenu = () => { if (menu) { menu.remove(); menu = null; } };
 document.addEventListener('click', (e) => {
  const btn = e.target.closest && e.target.closest('.srv-more');
  if (!btn) { if (menu && !menu.contains(e.target)) closeMenu(); return; }
  e.stopPropagation(); e.preventDefault(); // jangan ikut membuka server
  const card = btn.closest('[id^="card-"]');
  if (!card || card.id === 'server-card-template') return;
  const name = card.id.slice(5);
  const wasOpen = !!menu && menu.dataset.for === name;
  closeMenu();
  if (wasOpen) return;
  const r = btn.getBoundingClientRect();
  menu = document.createElement('div');
  menu.dataset.for = name;
  menu.style.cssText = 'position:fixed;z-index:80;top:' + Math.round(r.bottom + 6) + 'px;right:' + Math.max(8, Math.round(window.innerWidth - r.right)) + 'px;min-width:170px;padding:6px;border-radius:14px;background:#141a27;border:1px solid rgba(255,255,255,.1);box-shadow:0 18px 50px rgba(0,0,0,.6)';
  const item = document.createElement('button');
  item.type = 'button';
  item.style.cssText = 'display:flex;align-items:center;gap:10px;width:100%;padding:11px 12px;border-radius:10px;color:#e2e8f0;font-size:14px;font-weight:700;text-align:left';
  item.innerHTML = '<svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h5M20 20v-5h-5M5.6 15A8 8 0 0018.4 9M18.4 9A8 8 0 005.6 15"/></svg>Renewal';
  item.onmouseenter = () => { item.style.background = 'rgba(255,255,255,.06)'; };
  item.onmouseleave = () => { item.style.background = 'transparent'; };
  item.onclick = (ev) => { ev.stopPropagation(); closeMenu(); if (window.leaseOpenRenewal) window.leaseOpenRenewal(name); };
  menu.append(item);
  if (window.srvDelete) {
   const rm = document.createElement('button'); rm.type = 'button'; rm.textContent = '🗑 Hapus server';
   rm.style.cssText = 'display:block;width:100%;padding:11px 12px;border-radius:10px;color:#f87171;font-size:14px;font-weight:700;text-align:left';
   rm.onclick = (ev) => { ev.stopPropagation(); closeMenu(); window.srvDelete(name); };
   menu.append(rm);
  }
  document.body.append(menu);
 }, true);
 window.addEventListener('scroll', closeMenu, true);
 window.addEventListener('resize', closeMenu);
})();
