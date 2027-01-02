/* Path folder ikut bergeser ke ujung kanan + popup aksi diperbesar. */
(function(){
var css=document.createElement('style');
css.textContent='#currentDirPath,#editorBreadcrumb{min-width:0;max-width:100%;overflow-x:auto}';
document.head.appendChild(css);
['currentDirPath','editorBreadcrumb'].forEach(function(id){
 var el=document.getElementById(id); if(!el) return;
 if(el.parentElement) el.parentElement.style.minWidth='0';
 var end=function(){requestAnimationFrame(function(){el.scrollLeft=el.scrollWidth})};
 new MutationObserver(end).observe(el,{childList:true,subtree:true});
 if(window.ResizeObserver) new ResizeObserver(end).observe(el);
 end();
});
})();

/* Garis geser popup editor menyala putih saat ditekan. */
(function(){
var h=document.querySelector('#editorFloatingBar [data-drag-handle]'); if(!h) return;
var s=document.createElement('style');
s.textContent='#editorFloatingBar [data-drag-handle]{height:14px}#editorFloatingBar [data-drag-handle] span{transition:background .15s,box-shadow .15s}#editorFloatingBar [data-drag-handle].tekan span{background:#fff!important;box-shadow:0 0 8px rgba(255,255,255,.8)}';
document.head.appendChild(s);
h.addEventListener('pointerdown',function(){h.classList.add('tekan')});
['pointerup','pointercancel'].forEach(function(e){addEventListener(e,function(){h.classList.remove('tekan')},true)});
})();

/* Tab "Aktivitas": tab biasa seperti tab lain. */
(function(){
var menus=document.querySelectorAll('.tab-btn-settings'), set=document.getElementById('settings-view'); if(!menus.length||!set) return;
var el=function(t,c,x){var e=document.createElement(t); if(c) e.className=c; if(x) e.textContent=x; return e;};
var css=el('style');
css.textContent='#activity-view{width:100%;padding-bottom:150px}#activity-view header{display:flex;align-items:center;gap:8px;margin-bottom:12px}#activity-view h2{flex:1;font-size:24px;font-weight:900;color:#fff}#activity-view header button{min-height:40px;padding:0 14px;border-radius:10px;background:#1e293b;color:#e2e8f0;font-weight:700;font-size:13px}#act-q{width:100%;margin-bottom:10px;min-height:44px;border-radius:10px;border:1px solid #2a3854;background:#0b1120;color:#fff;padding:0 12px}.act-row{padding:12px 14px;margin-bottom:8px;border-radius:12px;background:#172033;border:1px solid #24324a}.act-row b{color:#fff;font-size:14px}.act-row code{display:block;margin-top:4px;font-size:12px;color:#cbd5e1;word-break:break-all}.act-row small{display:block;margin-top:4px;font-size:11px;color:#8fa0b8}#act-nav{display:flex;justify-content:center;flex-wrap:wrap;gap:5px;padding-top:8px}#act-nav button{min-width:36px;height:40px;border-radius:8px;background:#1e293b;color:#e2e8f0;font-weight:800;font-size:14px}#act-nav button.on{background:#2563eb;color:#fff}#act-nav button:disabled{opacity:.35}body.act-on [class*="tab-btn-"]{background:transparent!important;color:#94a3b8!important;border-color:transparent!important;box-shadow:none!important}body.act-on .act-menu{background:#172554!important;color:#60a5fa!important}';
document.head.appendChild(css);
var view=el('div','hidden'); view.id='activity-view';
var head=el('header'), muat=el('button','','Muat ulang'), q=el('input'), list=el('div'), nav=el('div');
muat.type='button'; q.id='act-q'; q.placeholder='Cari aktivitas…'; nav.id='act-nav';
head.append(el('h2','','Aktivitas'),muat); view.append(head,q,list,nav); set.after(view);
var items=[], hal=1, PER=100, on=false, KUNCI='aktivitas:'+location.pathname.split('/')[2];
function pager(total){
 nav.textContent=''; var n=Math.ceil(total/PER); if(n<2) return;
 var btn=function(t,p,mati,aktif){ var b=el('button',aktif?'on':'',t); b.type='button'; b.disabled=mati; b.onclick=function(){hal=p; draw(); view.scrollIntoView()}; nav.append(b); };
 var awal=Math.max(1,Math.min(hal-1,n-2)), akhir=Math.min(n,awal+2);
 btn('«',1,hal===1); btn('‹',hal-1,hal===1);
 if(awal>1) btn('…',hal,true);
 for(var i=awal;i<=akhir;i++) btn(String(i),i,false,i===hal);
 if(akhir<n) btn('…',hal,true);
 btn('›',hal+1,hal===n); btn('»',n,hal===n);
}
function draw(){
 var k=q.value.toLowerCase(), rows=items.filter(function(a){return (a.action+' '+a.detail+' '+a.by).toLowerCase().indexOf(k)>=0});
 hal=Math.min(hal,Math.max(1,Math.ceil(rows.length/PER))); pager(rows.length); list.textContent='';
 if(!rows.length) list.append(el('div','act-row','Belum ada aktivitas.'));
 rows.slice((hal-1)*PER,hal*PER).forEach(function(a){ var r=el('div','act-row'); r.append(el('b','',a.action)); if(a.detail) r.append(el('code','',a.detail)); r.append(el('small','',a.by+' • '+new Date(a.t).toLocaleString('id-ID'))); list.append(r); });
}
function load(){ hal=1; nav.textContent=''; list.textContent='Memuat…'; fetch('/api/activity').then(function(r){if(!r.ok) throw 0; return r.json()}).then(function(d){items=d.items||[]; draw()}).catch(function(){list.textContent='Gagal memuat. Pastikan panel sudah di-restart.'}); }
// sembunyikan tab lain selama Aktivitas terbuka
function others(){ return [].filter.call(view.parentNode.children,function(c){return c!==view&&(/-view$/.test(c.id)||c.id==='fileEditor')}); }
function sembunyi(){ if(on) others().forEach(function(c){ if(c.style.display!=='none') c.style.display='none'; }); }
var mata=new MutationObserver(sembunyi); others().forEach(function(c){mata.observe(c,{attributes:true,attributeFilter:['style','class']})});
function tampil(v){
 on=v; view.classList.toggle('hidden',!v); document.body.classList.toggle('act-on',v); sembunyi();
 try{ v?sessionStorage.setItem(KUNCI,'1'):sessionStorage.removeItem(KUNCI) }catch(e){}
}
q.oninput=function(){hal=1; draw()}; muat.onclick=load;
document.addEventListener('click',function(e){ var t=e.target.closest('[class*="tab-btn-"],[onclick*="showTab("]'); if(t&&!t.classList.contains('act-menu')) tampil(false); },true);
// Tombol Kembali: dari Aktivitas balik ke tab sebelumnya, seperti tab lain.
var asal=null;
function buka(){
 if(on){ load(); return; }
 var lihat=others().filter(function(c){return getComputedStyle(c).display!=='none'})[0]; asal=lihat||null;
 var nama=lihat?lihat.id.replace('-view',''):'';
 var st=history.state||{};
 if(nama && !st.act && st.tab!==nama && !location.pathname.endsWith('/'+nama)) history.pushState({tab:nama},'',location.pathname);
 if(!st.act) history.pushState({act:1},'',location.pathname);
 tampil(true); load();
}
window.addEventListener('popstate',function(e){
 if(on){ e.stopImmediatePropagation(); tampil(false); if(asal) asal.style.display='block'; else if(window.showTab) showTab('console',false); }
 else if(e.state&&e.state.act){ e.stopImmediatePropagation(); buka(); }
},true);
menus.forEach(function(m){
 var b=m.cloneNode(false); b.classList.remove('tab-btn-settings'); b.classList.add('act-menu'); b.removeAttribute('onclick'); b.type='button';
 b.innerHTML='<svg class="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h4l3-8 4 16 3-8h4"/></svg>Aktivitas';
 b.onclick=function(){ if(window.closeMobileMenu) closeMobileMenu(); buka(); }; m.after(b);
});
try{ if(sessionStorage.getItem(KUNCI)){ tampil(true); load(); } }catch(e){}
})();

/* Aksi file terpilih: pindah ke tengah bawah (menggantikan tombol menu selama ada pilihan). */
(function(){
var bar=document.getElementById('pteroFloatingBar'); if(!bar) return;
var B='#pteroFloatingBar', css=document.createElement('style');
css.textContent=
 B+'{left:50%!important;right:auto!important;top:auto!important;bottom:calc(72px + env(safe-area-inset-bottom,0px))!important;width:min(380px,calc(100vw - 24px))!important;max-width:none!important;transform:translateX(-50%)!important}'+
 B+'.opacity-0{transform:translate(-50%,20px)!important;pointer-events:none}'+
 B+'>div{background:#1f2937!important;border:1px solid #374151!important;border-radius:14px!important;padding:8px!important}'+
 B+' [data-drag-handle]{display:none!important}'+
 B+' .ux-n{text-align:center;font-size:12px;font-weight:700;color:#9ca3af;padding:0 0 6px}'+
 B+'>div>div:last-child{gap:6px!important}'+
 B+'>div>div:last-child>div:not(.ux-n){display:none}'+
 B+' button{flex:1;width:auto!important;height:56px!important;display:flex!important;flex-direction:column;align-items:center;justify-content:center;gap:3px;border-radius:10px;background:#374151;color:#f3f4f6!important;font-size:11px;font-weight:700}'+
 B+' button.hidden{display:none!important}'+
 B+' button[onclick^="deleteSelectedMulti"]{background:#b91c1c}'+
 B+' button[onclick^="downloadSelectedFiles"]::after{content:"Unduh"}'+
 B+' button[onclick^="showMoveModal"]::after{content:"Pindah"}'+
 B+' button[onclick^="showArchiveModal"]::after{content:"Arsip"}'+
 B+' button[onclick^="deleteSelectedMulti"]::after{content:"Hapus"}';
document.head.appendChild(css);
var n=document.createElement('div'); n.className='ux-n'; bar.firstElementChild.prepend(n);
// Tombol Ekstrak: hanya kalau semua yang dipilih file arsip (zip dkk).
var ex=document.createElement('button'); ex.type='button'; ex.className='ux-ex hidden';
ex.innerHTML='<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8v11h14V8M3 4h18v4H3zM12 18v-6m-3 3l3-3 3 3"/></svg><span>Ekstrak</span>';
ex.onclick=function(){ getSelectedFileEntries().forEach(function(e){ executeExtract(e.path); }); };
var hapus=bar.querySelector('button[onclick^="deleteSelectedMulti"]'); if(hapus) hapus.before(ex);
function sync(){
 var tampil=!bar.classList.contains('hidden')&&!bar.classList.contains('opacity-0');
 var dock=document.getElementById('mobileDock'); if(dock) dock.style.visibility=tampil?'hidden':'';
 if(tampil&&typeof selectedFiles!=='undefined'){
  n.textContent=selectedFiles.size+' dipilih';
  var isi=typeof getSelectedFileEntries==='function'?getSelectedFileEntries():[];
  var arsip=isi.length>0&&isi.every(function(e){return !e.isDirectory&&isArchivePath(e.path)});
  ex.classList.toggle('hidden',!arsip);
 }
}
new MutationObserver(sync).observe(bar,{attributes:true,attributeFilter:['class']});
// jumlah pilihan bisa berubah tanpa mengubah class popup
document.addEventListener('click',function(){setTimeout(sync,60)},true);
sync();
})();

/* Settings > resource server: geser, angka tetap bisa diketik di kotak sebelahnya. */
(function(){
var body=document.getElementById('rs-body'); if(!body) return;
var STEP={ram:256,disk:512,cpu:1,port:1};
function pasang(){
 body.querySelectorAll('[data-k]').forEach(function(row){
  var n=row.querySelector('input[type=number]'); if(!n||row.querySelector('input[type=range]')) return;
  var st=STEP[row.getAttribute('data-k')]||1, min=Number(n.min), max=Number(n.max);
  var head=document.createElement('div'); head.style.cssText='display:flex;justify-content:space-between;align-items:center;gap:10px';
  var r=document.createElement('input'); r.type='range'; r.min=min; r.max=max; r.step=1; r.value=n.value; r.disabled=max<=min;
  r.className='accent-blue-500'; r.style.cssText='width:100%;height:36px';
  var judul=row.querySelector('[data-label]'); judul.before(head); head.append(judul,n); n.before(document.createTextNode(''));
  n.style.cssText='width:104px;flex:none;margin:0;text-align:right;padding:8px 10px';
  row.append(r);
  r.addEventListener('input',function(){
   var v=Number(r.value); if(v<max) v=Math.max(min,Math.min(max,Math.round(v/st)*st));
   n.value=v; n.dispatchEvent(new Event('input',{bubbles:true}));
  });
  n.addEventListener('input',function(){ if(n.value!=='') r.value=n.value; });
  n.addEventListener('blur',function(){ r.value=n.value; });
 });
}
new MutationObserver(pasang).observe(body,{childList:true,subtree:true}); pasang();
})();

/* Kolom versi: bisa diketik sendiri, atau pilih dari daftar. */
(function(){
var inp=document.getElementById('vm-version'), dl=document.getElementById('vm-version-suggestions'); if(!inp||!dl) return;
inp.removeAttribute('list'); inp.setAttribute('autocomplete','off'); inp.placeholder='Ketik atau pilih versi';
var box=document.createElement('div'); box.style.cssText='display:none;max-height:220px;overflow-y:auto;margin-top:6px;border:1px solid #334155;border-radius:10px;background:#0f172a'; inp.after(box);
function gambar(cari){
 var semua=[].map.call(dl.options,function(o){return o.value}); if(semua.indexOf('latest')<0) semua.unshift('latest');
 var q=cari?inp.value.trim():'', daftar=semua.filter(function(v){return v.indexOf(q)>=0});
 box.textContent=''; box.style.display=daftar.length?'block':'none';
 daftar.forEach(function(v){
  var b=document.createElement('button'); b.type='button'; b.textContent=v;
  b.style.cssText='display:block;width:100%;text-align:left;padding:11px 14px;font-size:14px;color:#e2e8f0;border-bottom:1px solid #1e293b'+(v===inp.value?';background:#1d4ed8':'');
  b.onclick=function(){ inp.value=v; inp.dispatchEvent(new Event('input',{bubbles:true})); inp.dispatchEvent(new Event('change',{bubbles:true})); box.style.display='none'; inp.blur(); };
  box.append(b);
 });
}
inp.addEventListener('focus',function(){gambar(false)});
inp.addEventListener('click',function(){gambar(false)});
inp.addEventListener('input',function(e){ if(e.isTrusted) gambar(true); });
document.addEventListener('click',function(e){ if(e.target!==inp&&!box.contains(e.target)) box.style.display='none'; });
})();

/* Editor teks: popup bernama & agak ke bawah, kursor lebih tebal dan diam saat mengetik. */
(function(){
var B='#editorFloatingBar', css=document.createElement('style');
var nama={'editor.undo':'Urungkan','editor.redo':'Ulangi',"'selectAll'":'Pilih semua',"'copy'":'Salin',"'clear'":'Hapus'};
var aturan=B+'{top:132px}'+B+' button{width:58px!important;height:54px!important;display:flex!important;flex-direction:column;align-items:center;justify-content:center;gap:3px;font-size:10px;font-weight:700;white-space:nowrap}'+B+' .w-px{display:none}';
Object.keys(nama).forEach(function(k){ aturan+=B+' button[onclick*="'+k.replace(/"/g,'\\"')+'"]::after{content:"'+nama[k]+'"}'; });
css.textContent=aturan+'.CodeMirror-cursor{border-left:3px solid #60a5fa!important;margin-left:-1px}';
document.head.appendChild(css);
var t, dipasang=null;
function pasang(){
 if(typeof editor==='undefined'||!editor||dipasang===editor) return;
 dipasang=editor;
 var cm=editor;
 cm.on('cursorActivity',function(){
  if(cm.getOption('cursorBlinkRate')!==0) cm.setOption('cursorBlinkRate',0); // diam saat dipakai
  clearTimeout(t); t=setTimeout(function(){cm.setOption('cursorBlinkRate',530)},900); // berhenti: kedip lagi
 });
}
pasang(); setInterval(pasang,700);
})();
