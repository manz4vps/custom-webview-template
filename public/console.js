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

 function injectGreen(raw) {
  return raw.split('\n').map(line => {
   const plain = line.replace(_ansiStrip, '');
   if (/Done \([\d.]+s\)!/.test(plain)) {
    return plain.replace(/(Done \([\d.]+s\)![^\r\n]*)/g, '\x1b[32m\x1b[1m$1\x1b[0m');
   }
   return line;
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
