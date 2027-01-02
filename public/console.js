/* =========================================
 MODULE: CONSOLE MANAGER (FRONTEND)
 ========================================= */

const terminal = document.getElementById('terminal');
const ansi_up = new AnsiUp();
let isAutoScroll = true;
let _userScrolling = false;
let _userScrollTimer;

if(terminal) {
 terminal.addEventListener('scroll', () => {
 const isAtBottom = terminal.scrollHeight - terminal.scrollTop <= terminal.clientHeight + 60;
 const btn = document.getElementById('btnAutoScroll');
 if (!isAtBottom) {
 _userScrolling = true;
 clearTimeout(_userScrollTimer);
 if (isAutoScroll) {
 isAutoScroll = false;
 if(btn) btn.classList.replace('bg-blue-600/90', 'bg-slate-700/90');
 }
 } else {
 _userScrolling = false;
 if (!isAutoScroll) {
 isAutoScroll = true;
 if(btn) btn.classList.replace('bg-slate-700/90', 'bg-blue-600/90');
 }
 }
 });
}

function toggleAutoScroll() {
 isAutoScroll = !isAutoScroll;
 _userScrolling = !isAutoScroll;
 const btn = document.getElementById('btnAutoScroll');
 if (isAutoScroll) {
 if(btn) btn.classList.replace('bg-slate-700/90', 'bg-blue-600/90');
 smoothScrollToBottom(true);
 } else {
 if(btn) btn.classList.replace('bg-blue-600/90', 'bg-slate-700/90');
 }
}

// Sedang menyeleksi teks di terminal? Selama itu log ditahan supaya seleksi tidak lompat.
function isSelectingLog() {
  if (window.__memilih) return true;
  const s = window.getSelection();
  return !!(terminal && s && !s.isCollapsed && (terminal.contains(s.anchorNode) || terminal.contains(s.focusNode)));
}

// Kunci halaman sebentar setelah Enter: halaman tidak bisa bergeser, jadi tidak ada pantulan.
let _kunci = null;
function holdPosition() {
  const body = document.body;
  if (window.innerWidth >= 1024) return;
  if (_kunci) { clearTimeout(_kunci.t); _kunci.t = setTimeout(_kunci.lepas, 1200); return; }
  const y = window.scrollY;
  Object.assign(body.style, { position: 'fixed', top: -y + 'px', left: '0', right: '0', width: '100%' });
  const lepas = () => {
    if (!_kunci) return;
    clearTimeout(_kunci.t); _kunci = null;
    window.removeEventListener('touchstart', lepas, true);
    Object.assign(body.style, { position: '', top: '', left: '', right: '', width: '' });
    window.scrollTo({ top: y, behavior: 'instant' });
  };
  _kunci = { lepas, t: setTimeout(lepas, 1200) };
  window.addEventListener('touchstart', lepas, { capture: true, passive: true });
}

function smoothScrollToBottom(force = false) { 
 if (!terminal || (!isAutoScroll && !force) || isSelectingLog()) return;
 terminal.scrollTop = terminal.scrollHeight;
}

function clearTerminal() {
 socket.emit('clear_logs'); 
 let statusMsg = "Server marked as offline...";
 if (typeof isServerOnline !== 'undefined' && isServerOnline) {
 if (typeof globalStartTime !== 'undefined' && globalStartTime && (Date.now() - globalStartTime < 5000)) {
 statusMsg = "Server marked as starting...";
 } else {
 statusMsg = "Server is running...";
 }
 }
 if(terminal) terminal.innerHTML = `<span style="color: #eab308; font-weight: 900;">container@manz4vps~</span> <span style="color: #cbd5e1;">${statusMsg}</span><br>`;
}

if(terminal) {
 const MAX_DOM_CHILDREN = 1500; // dihitung per baris, bukan per potongan warna

 // Render output apa adanya dari server. Panel tidak menyuntikkan warna,
 // mengganti warna INFO/WARN/ERROR/Spark/Done, atau mengubah teks log.
 // AnsiUp hanya menerjemahkan kode ANSI yang memang diterima dari server.
 function injectGreen(raw) {
  return raw;
 }

 // --- BATCH LOG BUFFER ---
 let _logBuffer = [];
 let _rafPending = false;
 let _eulaNeeded = false;

 function _flushLogs() {
  _rafPending = false;
  if (!_logBuffer.length) return;
  if (isSelectingLog()) { if (_logBuffer.length > 1000) _logBuffer = _logBuffer.slice(-1000); return; }
  const fragment = document.createDocumentFragment();
  _logBuffer.forEach(msg => {
   const el = document.createElement('span');
   el.innerHTML = ansi_up.ansi_to_html(injectGreen(msg));
   fragment.appendChild(el);
  });
  _logBuffer = [];
  terminal.appendChild(fragment);
  // Pruning DOM supaya ga numpuk
  while (terminal.childNodes.length > MAX_DOM_CHILDREN) {
   terminal.removeChild(terminal.firstChild);
  }
  smoothScrollToBottom();
  if (_eulaNeeded) { _eulaNeeded = false; acceptEula(); }
 }

 function _queueLog(msg) {
  _logBuffer.push(msg);
  if (!_rafPending) {
   _rafPending = true;
   requestAnimationFrame(_flushLogs);
  }
 }

 // Seleksi selesai: tampilkan log yang tadi ditahan.
 document.addEventListener('selectionchange', () => {
  if (_logBuffer.length && !_rafPending && !isSelectingLog()) { _rafPending = true; requestAnimationFrame(_flushLogs); }
 });
 // Tombol di atas terminal tidak ikut terseleksi.
 const noSelect = document.createElement('style');
 // Seleksi dikunci di terminal: teks lain di halaman tidak ikut terpilih.
 noSelect.textContent = 'html,body,main{overflow-anchor:none}body{-webkit-user-select:none;user-select:none}input,textarea,[contenteditable="true"],.CodeMirror,.CodeMirror *,#terminal *,.act-row,.act-row *{-webkit-user-select:text;user-select:text}#terminal{-webkit-user-select:text;user-select:text}#terminal-wrapper>:not(#terminal){-webkit-user-select:none;user-select:none}';
 document.head.appendChild(noSelect);

 socket.on('log_history', (history) => {
  _logBuffer = [];
  _rafPending = false;
  if (!history && typeof isServerOnline !== 'undefined' && !isServerOnline) {
   terminal.innerHTML = `<span style="color: #eab308; font-weight: 900;">container@manz4vps~</span> <span style="color: #cbd5e1;">Server marked as offline...</span><br>`;
  } else {
   // satu <span> per baris, supaya pemangkasan membuang baris utuh
   terminal.innerHTML = (String(history).match(/[^\n]*\n|[^\n]+$/g) || []).slice(-MAX_DOM_CHILDREN)
    .map(line => '<span>' + ansi_up.ansi_to_html(injectGreen(line)) + '</span>').join('');
   smoothScrollToBottom(true);
  }
 });

 socket.on('log', (msg) => {
  if (msg.includes("You need to agree to the EULA")) _eulaNeeded = true;
  _queueLog(msg);
 });
}

if(document.getElementById('startBtn')) {
 document.getElementById('startBtn').addEventListener('click', () => {
  const btn = document.getElementById('startBtn');
  if (btn.disabled || (typeof serverStatus !== 'undefined' && serverStatus !== 'offline')) return;
  btn.disabled = true;
  btn.classList.add('opacity-40', 'cursor-not-allowed', 'pointer-events-none');
  socket.emit('start');
  if(typeof resetStopButton === 'function') resetStopButton();
  // Fallback jika proses gagal diluncurkan dan server tidak mengirim stats aktif.
  setTimeout(() => {
   if (typeof serverStatus !== 'undefined' && serverStatus === 'offline' && btn.isConnected) {
    if (typeof setStartButtonEnabled === 'function') setStartButtonEnabled(true);
   }
  }, 20000);
 });
}
if(document.getElementById('restartBtn')) { document.getElementById('restartBtn').addEventListener('click', () => { const btn = document.getElementById('restartBtn'); if(btn.disabled) return; socket.emit('restart'); if(typeof setStopButtonKillMode === 'function') setStopButtonKillMode(); btn.disabled = true; btn.style.opacity = '0.5'; btn.style.cursor = 'not-allowed'; setTimeout(() => { btn.disabled = false; btn.style.opacity = ''; btn.style.cursor = ''; }, 10000); }); }
if(document.getElementById('stopBtn')) {
 document.getElementById('stopBtn').addEventListener('click', () => {
 if (typeof isServerOnline !== 'undefined' && !isServerOnline) return;
 if (typeof isStoppingServer !== 'undefined' && !isStoppingServer) { 
 socket.emit('stop_aman'); 
 if(typeof setStopButtonKillMode === 'function') setStopButtonKillMode();
 } else { confirmKill(); } 
 });
}

function confirmKill() { 
 if(document.getElementById('genericModalIcon')) document.getElementById('genericModalIcon').innerText = ''; 
 if(document.getElementById('genericModalTitle')) document.getElementById('genericModalTitle').innerText = 'Matikan Paksa'; 
 if(document.getElementById('genericModalMsg')) document.getElementById('genericModalMsg').innerText = 'Yakin mematikan paksa?'; 
 const gModal = document.getElementById('genericModal'); if(gModal) gModal.classList.remove('hidden'); 
 const confirmBtn = document.getElementById('genericConfirmBtn'); 
 if(confirmBtn) { 
 const newBtn = confirmBtn.cloneNode(true); confirmBtn.parentNode.replaceChild(newBtn, confirmBtn); 
 newBtn.onclick = () => { socket.emit('kill_paksa'); document.getElementById('genericModal').classList.add('hidden'); if(typeof resetStopButton === 'function') resetStopButton(); }; 
 } 
}

function showEulaModal() {
 const eulaModal = document.getElementById('eulaModal');
 if(eulaModal) {
  eulaModal.classList.remove('hidden');
  document.body.classList.add('overflow-hidden');
  localStorage.setItem('eula_pending', '1');
 }
}

function hideEulaModal() {
 const eulaModal = document.getElementById('eulaModal');
 if(eulaModal) {
  eulaModal.classList.add('hidden');
  document.body.classList.remove('overflow-hidden');
 }
}

function acceptEula() {
 hideEulaModal();
 localStorage.removeItem('eula_pending');
 socket.emit('accept_eula');
 if(typeof showToast === 'function') showToast('Menyetujui EULA...', 'success');
}

if (localStorage.getItem('eula_pending') === '1') {
 acceptEula();
}

const cmdHistory = JSON.parse(localStorage.getItem('cmdHistory') || '[]');
let cmdHistoryIndex = -1;
let cmdDraftValue = '';

function sendCommand() { 
 const cmdInput = document.getElementById('cmdInput'); 
 if(!cmdInput) return; 
 let rawCmd = cmdInput.value.trim(); 
 if (rawCmd !== "") {
 if (cmdHistory[0] !== rawCmd) {
 cmdHistory.unshift(rawCmd);
 if (cmdHistory.length > 100) cmdHistory.pop();
 localStorage.setItem('cmdHistory', JSON.stringify(cmdHistory));
 }
 cmdHistoryIndex = -1;
 cmdDraftValue = '';
 holdPosition();
 socket.emit('command', rawCmd); 
 cmdInput.value = ""; 
 
 isAutoScroll = true;
 const btn = document.getElementById('btnAutoScroll');
 if(btn) btn.classList.replace('bg-slate-700/90', 'bg-blue-600/90');
 smoothScrollToBottom(true);
 } 
}

window.cmdHistoryNav = function(direction) {
 const cmdInput = document.getElementById('cmdInput');
 if (!cmdInput || cmdHistory.length === 0) return;
 if (direction === 1) {
 if (cmdHistoryIndex === -1) cmdDraftValue = cmdInput.value;
 cmdHistoryIndex = Math.min(cmdHistoryIndex + 1, cmdHistory.length - 1);
 } else {
 if (cmdHistoryIndex === -1) return;
 cmdHistoryIndex--;
 }
 cmdInput.value = cmdHistoryIndex === -1 ? cmdDraftValue : cmdHistory[cmdHistoryIndex];
 cmdInput.focus();
 setTimeout(() => cmdInput.setSelectionRange(cmdInput.value.length, cmdInput.value.length), 0);
};

if(document.getElementById('cmdInput')) {
 const cmdInput = document.getElementById('cmdInput');
 cmdInput.addEventListener("keypress", (e) => { if (e.key === "Enter") sendCommand(); });
 cmdInput.addEventListener("keydown", (e) => {
 if (e.key === "ArrowUp") { e.preventDefault(); window.cmdHistoryNav(1); }
 else if (e.key === "ArrowDown") { e.preventDefault(); window.cmdHistoryNav(-1); }
 });
}

// Tombol − / + tinggi terminal: ketuk = satu langkah, tahan = jalan terus.
(function () {
  let jeda, ulang, sudahUlang = false;
  const cari = (e) => e.target.closest && e.target.closest('[onclick^="termZoom("]');
  const berhenti = () => {
    clearTimeout(jeda); clearInterval(ulang);
    const w = document.getElementById('terminal-wrapper'); if (w) w.style.transition = '';
  };
  const s = document.createElement('style');
  s.textContent = '[onclick^="termZoom("]{touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;min-width:40px;min-height:36px}';
  document.head.appendChild(s);
  document.addEventListener('pointerdown', (e) => {
    const b = cari(e); if (!b) return;
    const delta = parseInt(b.getAttribute('onclick').split('(')[1], 10); if (!delta) return;
    berhenti(); sudahUlang = false;
    jeda = setTimeout(() => {
      sudahUlang = true;
      const w = document.getElementById('terminal-wrapper'); if (w) w.style.transition = 'none';
      ulang = setInterval(() => termZoom(delta > 0 ? 1 : -1), 60);
    }, 300);
  });
  ['pointerup', 'pointercancel', 'blur'].forEach(n => window.addEventListener(n, berhenti, true));
  // setelah ditahan, jangan tambah satu langkah lagi saat dilepas
  document.addEventListener('click', (e) => { if (sudahUlang && cari(e)) { e.stopPropagation(); e.preventDefault(); sudahUlang = false; } }, true);
  document.addEventListener('contextmenu', (e) => { if (cari(e)) e.preventDefault(); });
})();

// Seleksi terminal di HP dengan pegangan sendiri: digeser ke tepi, log bergulir satu baris demi satu baris.
(function () {
  const term = document.getElementById('terminal');
  if (!term || !window.matchMedia('(pointer: coarse)').matches) return;
  const el = (id, css) => { const d = document.createElement('div'); d.id = id; d.style.cssText = css; document.body.appendChild(d); return d; };
  const st = document.createElement('style');
  st.textContent = '#terminal,#terminal *{-webkit-user-select:none!important;user-select:none!important;-webkit-touch-callout:none}';
  document.head.appendChild(st);
  const sorot = el('sel-sorot', 'position:absolute;left:0;top:0;width:0;height:0;pointer-events:none');
  const pegang = (i) => el('sel-h' + i, 'position:absolute;width:24px;height:24px;background:#8ab4f8;z-index:801;display:none;touch-action:none;border-radius:' + (i ? '0 50% 50% 50%' : '50% 0 50% 50%'));
  const h = [pegang(0), pegang(1)];
  const menu = el('sel-menu', 'position:fixed;z-index:802;display:none;gap:4px;padding:5px;border-radius:8px;background:#303134;box-shadow:0 4px 16px rgba(0,0,0,.6)');
  let ttk = null; // dua ujung seleksi: [node, offset]

  function titik(x, y) {
    h.forEach(k => k.style.pointerEvents = 'none');
    const r = document.caretRangeFromPoint(x, y);
    h.forEach(k => k.style.pointerEvents = '');
    return r && term.contains(r.startContainer) && r.startContainer !== term ? [r.startContainer, r.startOffset] : null;
  }
  function rentang() {
    const r = document.createRange(), q = document.createRange();
    r.setStart(ttk[0][0], ttk[0][1]); q.setStart(ttk[1][0], ttk[1][1]);
    const maju = r.compareBoundaryPoints(Range.START_TO_START, q) <= 0;
    const [m, n] = maju ? ttk : [ttk[1], ttk[0]];
    r.setStart(m[0], m[1]); r.setEnd(n[0], n[1]);
    return r;
  }
  function gambar() {
    if (!ttk) return;
    const k = term.getBoundingClientRect();
    if (sorot.parentNode !== term) term.append(sorot, h[0], h[1]);
    sorot.textContent = '';
    const gx = term.scrollLeft - k.left - term.clientLeft, gy = term.scrollTop - k.top - term.clientTop; // koordinat isi terminal
    for (const c of rentang().getClientRects()) {
      const d = document.createElement('div');
      d.style.cssText = `position:absolute;left:${c.left + gx}px;top:${c.top + gy}px;width:${c.width}px;height:${c.height}px;background:rgba(66,133,244,.45)`;
      sorot.appendChild(d);
    }
    ttk.forEach((t, i) => {
      const r = document.createRange(); r.setStart(t[0], t[1]); r.collapse(true);
      const c = r.getBoundingClientRect(), awal = rentang().startContainer === t[0] && rentang().startOffset === t[1];
      h[i].style.display = 'block';
      h[i].style.left = (c.left + gx - (awal ? 24 : 0)) + 'px';
      h[i].style.top = (c.bottom + gy) + 'px';
      h[i].style.borderRadius = awal ? '50% 0 50% 50%' : '0 50% 50% 50%';
    });
    letakMenu();
  }
  function letakMenu() {
    if (!ttk) return;
    const k = term.getBoundingClientRect();
    menu.style.display = 'flex';
    // seperti menu Android: tepat di atas teks terpilih, kalau tidak muat di bawahnya
    const kotak = [...rentang().getClientRects()].filter(c => c.bottom > k.top && c.top < k.bottom);
    const awalY = kotak.length ? Math.max(kotak[0].top, k.top) : k.top;
    const akhirY = kotak.length ? Math.min(kotak[kotak.length - 1].bottom, k.bottom) : k.top;
    let y = awalY - menu.offsetHeight - 10;
    if (y < 8) y = akhirY + 34;
    menu.style.left = Math.max(8, k.left + k.width / 2 - menu.offsetWidth / 2) + 'px';
    menu.style.top = y + 'px';
  }
  function tutup() {
    ttk = null; window.__memilih = false; sorot.textContent = ''; menu.style.display = 'none';
    h.forEach(k => { k.style.display = 'none'; k.remove(); }); sorot.remove();
    if (typeof _logBuffer !== 'undefined' && _logBuffer.length && !_rafPending) { _rafPending = true; requestAnimationFrame(_flushLogs); }
  }
  const tombol = (nama, aksi) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = nama;
    b.style.cssText = 'padding:10px 14px;color:#e8eaed;font-weight:500;font-size:15px;white-space:nowrap';
    b.onclick = () => aksi(b); menu.appendChild(b);
  };
  tombol('Salin', (b) => {
    const t = document.createElement('textarea'); t.value = rentang().toString(); t.setAttribute('readonly', '');
    t.style.cssText = 'position:fixed;left:-999px'; document.body.appendChild(t); t.select();
    const ok = document.execCommand('copy'); t.remove();
    b.textContent = ok ? 'Tersalin ✓' : 'Gagal';
    setTimeout(() => { b.textContent = 'Salin'; if (ok) tutup(); }, 700);
  });
  tombol('Pilih semua', () => {
    const w = document.createTreeWalker(term, NodeFilter.SHOW_TEXT); let awal = null, akhir = null;
    while (w.nextNode()) { awal = awal || w.currentNode; akhir = w.currentNode; }
    if (awal) { ttk = [[awal, 0], [akhir, akhir.length]]; gambar(); }
  });
  tombol('✕', tutup);

  // geser pegangan
  h.forEach((k, i) => {
    let dx = 0, dy = 0, x = 0, y = 0, ulang = null;
    const perbarui = () => {
      const r = term.getBoundingClientRect();
      const t = titik(Math.max(r.left + 18, Math.min(x + dx, r.right - 18)), Math.max(r.top + 6, Math.min(y + dy, r.bottom - 6)));
      if (t && ttk) ttk[i] = t;
      gambar();
    };
    k.addEventListener('pointerdown', (e) => {
      e.preventDefault(); k.setPointerCapture(e.pointerId);
      const b = k.getBoundingClientRect();
      x = e.clientX; y = e.clientY; dx = (b.left + b.width / 2) - x + (parseFloat(k.style.borderRadius) ? 10 : -10); dy = b.top - 8 - y;
      clearInterval(ulang);
      ulang = setInterval(() => {
        const r = term.getBoundingClientRect(), py = y + dy;
        const arah = py < r.top + 14 ? -1 : py > r.bottom - 14 ? 1 : 0;
        if (!arah || !ttk) return;
        term.scrollTop += arah * (parseFloat(getComputedStyle(term).lineHeight) || 16); // satu baris
        perbarui();
      }, 55);
    });
    k.addEventListener('pointermove', (e) => { if (!k.hasPointerCapture(e.pointerId)) return; x = e.clientX; y = e.clientY; perbarui(); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => k.addEventListener(n, () => clearInterval(ulang)));
  });

  // tahan teks untuk mulai memilih satu kata
  let tunda, sx, sy, baru = false;
  term.addEventListener('touchstart', (e) => {
    clearTimeout(tunda); baru = false; if (e.touches.length !== 1 || h.includes(e.target)) return;
    sx = e.touches[0].clientX; sy = e.touches[0].clientY;
    tunda = setTimeout(() => {
      const t = titik(sx, sy); if (!t || t[0].nodeType !== 3) return;
      const teks = t[0].data; let a = t[1], z = t[1];
      while (a > 0 && !/\s/.test(teks[a - 1])) a--;
      while (z < teks.length && !/\s/.test(teks[z])) z++;
      ttk = [[t[0], a], [t[0], z]]; window.__memilih = true; baru = true;
      if (navigator.vibrate) navigator.vibrate(20);
      gambar();
    }, 450);
  }, { passive: true });
  term.addEventListener('touchmove', (e) => { if (Math.abs(e.touches[0].clientX - sx) > 10 || Math.abs(e.touches[0].clientY - sy) > 10) clearTimeout(tunda); }, { passive: true });
  ['touchend', 'touchcancel'].forEach(n => term.addEventListener(n, () => clearTimeout(tunda)));
  term.addEventListener('click', (e) => { if (h.includes(e.target)) return; if (ttk && !baru) tutup(); baru = false; });
  term.addEventListener('contextmenu', (e) => e.preventDefault());
  term.addEventListener('scroll', letakMenu, { passive: true });
  window.addEventListener('scroll', letakMenu, { passive: true });
  window.addEventListener('resize', gambar);
  document.addEventListener('click', (e) => { if (ttk && e.target.closest('[class*="tab-btn-"]')) tutup(); }, true);
})();

// Kotak info: garis di kiri selalu terlihat (abu-abu); warna status menimpanya.
(function () {
  const up = document.getElementById('stat-uptime-card');
  if (!up) return;
  up.parentElement.classList.add('ux-grid'); // kelas di wadah: kelas kotak sering ditimpa panel
  const s = document.createElement('style');
  s.textContent = '.ux-grid>div{position:relative;box-shadow:inset 4px 0 0 #475569}';
  document.head.appendChild(s);
})();
