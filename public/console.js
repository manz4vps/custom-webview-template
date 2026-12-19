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

function smoothScrollToBottom(force = false) { 
 if (!terminal || (!isAutoScroll && !force)) return;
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
 const _ansiStrip = /\x1b\[[0-9;]*m/g;
 const MAX_DOM_CHILDREN = 250;

 // Server Minecraft tidak mengirim kode warna lewat pipe (bukan karena font), jadi baris tanpa ANSI diberi warna di sini
 // meniru warna bawaan Minecraft: level log, Spark (TPS / tick / CPU / memori / disk), dan daftar plugin (/pl).
 // Baris yang sudah berwarna dari server tidak diubah.
 const _A = (c, t) => '\x1b[' + c + 'm' + t + '\x1b[0m';
 // Palet bawaan Minecraft (24-bit): §a hijau, §e kuning, §c merah, §6 emas, §7 abu, §8 abu gelap
 const _G = '38;2;85;255;85', _Y = '38;2;255;255;85', _R = '38;2;255;85;85', _GRAY = '38;2;170;170;170', _DGRAY = '38;2;85;85;85', _GOLD = '38;2;255;170;0';
 const _lvl = (v, g, y) => v < g ? _G : (v < y ? _Y : _R);
 const _tps = (v) => v > 18 ? _G : (v > 16 ? _Y : _R);
 let _lastPct = 0, _plMode = false;
 const _SIZE = '(?:[\\d.]+ ?(?:B|KB|MB|GB|TB|KiB|MiB|GiB|TiB))';
 function colorMsg(m) {
  // Spark: judul bagian
  if (/^\s*(?:> )?(TPS from last|Tick durations|CPU usage from|Memory usage|Network usage|Disk usage|GC activity)/.test(m)) {
   _plMode = false;
   return m.replace(/^(\s*)(> )?(.*)$/, (x, sp, gt, rest) => sp + (gt ? _A(_DGRAY, '> ') : '') + _A(_GOLD, rest));
  }
  // Spark: TPS (5 nilai, boleh diawali *)
  if (/^\s*\*?\d+(?:\.\d+)?(?:,\s*\*?\d+(?:\.\d+)?){2,}\s*$/.test(m))
   return m.replace(/\*?\d+(?:\.\d+)?/g, t => _A(_tps(parseFloat(t.replace('*', ''))), t));
  // Spark: tick durations  min/med/95%/max; ...
  if (/^\s*\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?){3}(?:;\s*\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?){3})*\s*$/.test(m))
   return m.replace(/\d+(?:\.\d+)?/g, t => _A(_lvl(parseFloat(t), 50, 100), t));
  // Spark: CPU usage  20%, 20%, 20%  (system)
  if (/^\s*\d+%(?:,\s*\d+%)*\s+\((?:system|process)\)\s*$/.test(m))
   return m.replace(/(\d+)%/g, (t, n) => _A(_lvl(parseFloat(n), 51, 81), t)).replace(/\((system|process)\)/, _A(_GRAY, '($1)'));
  // Spark: memori / disk  396.5 MB / 1.9 GB   (20%)
  let mm = m.match(new RegExp('^(\\s*)(' + _SIZE + ')( / )(' + _SIZE + ')(\\s+)\\((\\d+)%\\)\\s*$'));
  if (mm) { const p = parseFloat(mm[6]), col = _lvl(p, 65, 85); _lastPct = p; return mm[1] + _A(col, mm[2]) + _A(_GRAY, mm[3]) + mm[4] + mm[5] + _A(col, '(' + mm[6] + '%)'); }
  // Spark: bar memori/disk  [┃┃┃┃╻╻╻╻]  (juga versi ASCII  [||||,,,,])
  if (/^\s*\[?\s*[\u2503|]/.test(m) || /^\s*[\u2503\u257b|, ]+\]\s*$/.test(m))
   return m.replace(/([\u2503|]+)|([\u257b,]+)|([\[\]])/g, (x, used, free, br) => _A(used ? _Y : (free ? _GRAY : _DGRAY), x));
  // Spark: network  410.0 bytes/s / 4 pps (eth0 rx)
  if (/^\s*[\d.]+ \S+\/s \/ \d+ pps/.test(m))
   return m.replace(/^(\s*)([\d.]+ \S+\/s)( \/ )(\d+ pps)(.*)$/, (x, sp, a1, s1, a2, rest) => sp + _A(_G, a1) + _A(_GRAY, s1) + _A(_G, a2) + _A(_GRAY, rest));
  // Daftar plugin (/pl)
  if (/^[^A-Za-z]*Server Plugins \(\d+\):\s*$/.test(m)) { _plMode = false; return m; }
  if (/^\s*Paper Plugins \(\d+\):\s*$/.test(m)) { _plMode = true; return _A('38;2;2;168;234', m); }
  if (/^\s*Bukkit Plugins \(\d+\):\s*$/.test(m)) { _plMode = true; return _A('38;2;237;129;6', m); }
  mm = m.match(/^(\s*(?:Plugins|Bukkit Plugins|Paper Plugins) \(\d+\):)\s*(.*)$/);
  if (mm && mm[2]) return mm[1] + ' ' + mm[2].split(/,\s*/).map(n => _A(_G, n)).join(_A(_GRAY, ', '));
  if (_plMode) {
   mm = m.match(/^(\s*- )(\S.*)$/);
   if (mm) return _A(_GRAY, mm[1]) + _A(_G, mm[2]);
   _plMode = false;
  }
  if (/^\s*at [\w.$<>]+\(/.test(m) || /^\s*\.\.\. \d+ more/.test(m)) return _A(_GRAY, m);
  if (/^(Caused by:|Exception in thread|java\.|org\.|net\.|[\w.]+Exception)/.test(m)) return _A(_R, m);
  return m;
 }
 function colorizeLine(line) {
  if (!line || line.indexOf('\x1b[') !== -1) return line;
  const m = line.match(/^(\[\d\d:\d\d:\d\d )(INFO|WARN|ERROR|FATAL|DEBUG)(\]:)(.*)$/);
  if (m) {
   const lv = m[2];
   if (lv === 'WARN') return _A(_Y, line);
   if (lv === 'ERROR' || lv === 'FATAL') return _A(_R, line);
   if (lv === 'DEBUG') return _A(_DGRAY, line);
   const sp = m[4].match(/^(\s*\[\u26a1\])(.*)$/); // awalan Spark "[⚡]" dibiarkan apa adanya
   return m[1] + lv + m[3] + (sp ? sp[1] + colorMsg(sp[2]) : colorMsg(m[4]));
  }
  return colorMsg(line);
 }
 function injectGreen(raw) {
  return raw.split('\n').map(line => {
   const plain = line.replace(_ansiStrip, '');
   if (/Done \([\d.]+s\)!/.test(plain)) {
    return plain.replace(/(Done \([\d.]+s\)![^\r\n]*)/g, '\x1b[32m\x1b[1m$1\x1b[0m');
   }
   return colorizeLine(line);
  }).join('\n');
 }

 // --- BATCH LOG BUFFER ---
 let _logBuffer = [];
 let _rafPending = false;
 let _eulaNeeded = false;

 function _flushLogs() {
  _rafPending = false;
  if (!_logBuffer.length) return;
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

 socket.on('log_history', (history) => {
  _logBuffer = [];
  _rafPending = false;
  if (!history && typeof isServerOnline !== 'undefined' && !isServerOnline) {
   terminal.innerHTML = `<span style="color: #eab308; font-weight: 900;">container@manz4vps~</span> <span style="color: #cbd5e1;">Server marked as offline...</span><br>`;
  } else {
   terminal.innerHTML = ansi_up.ansi_to_html(injectGreen(history));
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
