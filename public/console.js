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
 const MAX_DOM_CHILDREN = 250;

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
