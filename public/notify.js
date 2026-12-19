// Notifikasi bersama: kartu dengan ikon, judul, pesan, dan bar waktu.
(function () {
  const T = {
    success: ['#22c55e', 'Berhasil', 'M5 13l4 4L19 7'],
    error: ['#ef4444', 'Gagal', 'M6 6l12 12M18 6L6 18'],
    warning: ['#f59e0b', 'Perhatian', 'M12 8v5m0 3.5h.01'],
    info: ['#3b82f6', 'Info', 'M12 11v5m0-8.5h.01'],
    loading: ['#3b82f6', 'Memproses', 'M12 3a9 9 0 1 1-9 9']
  };
  const css = document.createElement('style');
  css.textContent = `
#pn-box{position:fixed;top:calc(12px + env(safe-area-inset-top,0px));right:12px;left:12px;z-index:1000;display:flex;flex-direction:column;gap:8px;align-items:flex-end;pointer-events:none}
.pn{pointer-events:auto;position:relative;overflow:hidden;width:100%;max-width:270px;display:flex;gap:9px;align-items:center;padding:8px 8px 10px;border-radius:12px;color:#f8fafc;background:linear-gradient(135deg,color-mix(in srgb,var(--c) 18%,#111c33),#111c33 65%);border:1px solid color-mix(in srgb,var(--c) 40%,transparent);box-shadow:0 14px 34px rgba(0,0,0,.5);animation:pn-in .35s cubic-bezier(.2,.9,.3,1.3)}
.pn-ic{flex:none;width:26px;height:26px;border-radius:8px;display:grid;place-items:center;background:var(--c);box-shadow:0 0 18px color-mix(in srgb,var(--c) 55%,transparent)}
.pn-ic svg{width:15px;height:15px;fill:none;stroke:#fff;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
.pn-loading svg{animation:pn-spin .9s linear infinite}
.pn-tx{flex:1;min-width:0}.pn-tx b{display:block;font-size:12px;font-weight:800;line-height:1.3}.pn-tx span{display:block;font-size:11px;line-height:1.35;color:#cbd5e1;overflow-wrap:anywhere}
.pn-x{flex:none;color:#64748b;font-size:17px;line-height:1;padding:3px}
.pn-bar{position:absolute;left:0;bottom:0;height:2px;width:100%;background:var(--c);transform-origin:left;animation:pn-bar linear forwards}
.pn-out{animation:pn-out .25s ease-in forwards}
@keyframes pn-in{from{opacity:0;transform:translateY(-16px) scale(.95)}}
@keyframes pn-out{to{opacity:0;transform:translateX(40px)}}
@keyframes pn-bar{to{transform:scaleX(0)}}
@keyframes pn-spin{to{transform:rotate(360deg)}}`;
  document.head.appendChild(css);

  window.panelNotify = function (type, message, title) {
    const [color, defTitle, path] = T[type] || T.info;
    let box = document.getElementById('pn-box');
    if (!box) { box = document.createElement('div'); box.id = 'pn-box'; document.body.appendChild(box); }
    while (box.children.length >= 3) box.lastChild.remove();
    const el = document.createElement('div');
    el.className = 'pn pn-' + type;
    el.style.setProperty('--c', color);
    el.setAttribute('role', 'status');
    el.innerHTML = `<div class="pn-ic"><svg viewBox="0 0 24 24"><path d="${path}"/></svg></div><div class="pn-tx"><b></b><span></span></div><button type="button" class="pn-x" aria-label="Tutup">×</button>`;
    el.querySelector('b').textContent = title || defTitle;
    el.querySelector('span').textContent = String(message).replace(/^[^\p{L}\p{N}]+/u, '');
    let timer;
    const close = () => { clearTimeout(timer); el.classList.add('pn-out'); setTimeout(() => el.remove(), 250); };
    el.querySelector('button').onclick = close;
    if (type !== 'loading') {
      const bar = document.createElement('div'); bar.className = 'pn-bar'; bar.style.animationDuration = '4.5s'; el.appendChild(bar);
      timer = setTimeout(close, 4500);
    }
    box.prepend(el);
    return { close };
  };
  // Dipakai semua halaman. Ubah tampilan notifikasi cukup di file ini.
  window.showToast = (message, type) => window.panelNotify(type || 'success', message);
})();

// Popup konfirmasi pengganti confirm() bawaan browser. Hasilnya Promise<true|false>.
(function () {
  const css = document.createElement('style');
  css.textContent = `
.pc-bg{position:fixed;inset:0;z-index:1100;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(2,6,23,.75);animation:pc-fade .15s ease-out}
.pc{box-sizing:border-box;width:100%;max-width:340px;background:#1e293b;border:1px solid #334155;border-radius:18px;padding:20px;box-shadow:0 24px 60px rgba(0,0,0,.6);color:#f8fafc;font-family:Inter,sans-serif}
.pc h4{margin:0;font-size:16px;font-weight:900}
.pc p{margin:8px 0 18px;font-size:13px;line-height:1.55;color:#cbd5e1;overflow-wrap:anywhere}
.pc-row{display:flex;gap:10px}
.pc button{flex:1;height:44px;border-radius:12px;font-size:14px;font-weight:800;cursor:pointer;border:1px solid #475569;background:#334155;color:#e2e8f0}
.pc button.pc-ok{background:#2563eb;border-color:#2563eb;color:#fff}
.pc button.pc-danger{background:#dc2626;border-color:#dc2626;color:#fff}
@keyframes pc-fade{from{opacity:0}}`;
  document.head.appendChild(css);

  window.panelConfirm = function ({ title, message, ok, danger }) {
    return new Promise((resolve) => {
      if (document.querySelector('.pc-bg')) return resolve(false);
      const bg = document.createElement('div');
      bg.className = 'pc-bg';
      bg.innerHTML = '<div class="pc" role="dialog" aria-modal="true"><h4></h4><p></p><div class="pc-row"><button type="button">Batal</button><button type="button"></button></div></div>';
      const [no, yes] = bg.querySelectorAll('button');
      bg.querySelector('h4').textContent = title || 'Konfirmasi';
      bg.querySelector('p').textContent = message;
      yes.textContent = ok || 'Oke';
      yes.className = danger ? 'pc-danger' : 'pc-ok';
      const onKey = (e) => { if (e.key === 'Escape') done(false); };
      const done = (v) => { document.removeEventListener('keydown', onKey); bg.remove(); resolve(v); };
      no.onclick = () => done(false);
      yes.onclick = () => done(true);
      bg.onclick = (e) => { if (e.target === bg) done(false); };
      document.addEventListener('keydown', onKey);
      document.body.appendChild(bg);
      no.focus();
    });
  };
})();
