/* Path folder ikut bergeser ke ujung kanan + popup aksi diperbesar. */
(function(){
var css=document.createElement('style');
css.textContent='#currentDirPath,#editorBreadcrumb{min-width:0;max-width:100%;overflow-x:auto}#editorFloatingBar>*{zoom:1.18}';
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

/* Menu "Aktivitas" di halaman server. */
(function(){
var menus=document.querySelectorAll('.tab-btn-settings'); if(!menus.length) return;
var el=function(t,c,x){var e=document.createElement(t); if(c) e.className=c; if(x) e.textContent=x; return e;};
var css=el('style');
css.textContent='#act{position:fixed;inset:0;z-index:890;background:#0f172a;display:none;flex-direction:column;padding-top:env(safe-area-inset-top,0px)}#act header{display:flex;align-items:center;gap:8px;padding:14px}#act h2{flex:1;font-size:20px;font-weight:800;color:#fff}#act header button{min-height:40px;padding:0 14px;border-radius:10px;background:#1e293b;color:#e2e8f0;font-weight:700;font-size:13px}#act-q{margin:0 14px 10px;min-height:44px;border-radius:10px;border:1px solid #2a3854;background:#0b1120;color:#fff;padding:0 12px}#act-list{flex:1;overflow-y:auto;padding:0 14px 160px}.act-row{padding:12px 14px;margin-bottom:8px;border-radius:12px;background:#172033;border:1px solid #24324a}.act-row b{color:#fff;font-size:14px}.act-row code{display:block;margin-top:4px;font-size:12px;color:#cbd5e1;word-break:break-all}.act-row small{display:block;margin-top:4px;font-size:11px;color:#8fa0b8}';
document.head.appendChild(css);
var box=el('div'); box.id='act';
var head=el('header'), muat=el('button','','Muat ulang'), tutup=el('button','','Tutup'), q=el('input'), list=el('div');
q.id='act-q'; q.placeholder='Cari aktivitas…'; list.id='act-list'; muat.type=tutup.type='button';
head.append(el('h2','','Aktivitas'),muat,tutup); box.append(head,q,list); document.body.appendChild(box);
var items=[], hal=1, PER=100;
var nav=el('div'); nav.id='act-nav'; box.append(nav); box.insertBefore(nav,null);
css.textContent+='#act-list{padding-bottom:12px!important}#act-nav{display:flex;justify-content:center;gap:6px;padding:8px 10px 150px}#act-nav button{min-width:40px;height:40px;border-radius:8px;background:#1e293b;color:#e2e8f0;font-weight:800;font-size:14px}#act-nav button.on{background:#2563eb;color:#fff}#act-nav button:disabled{opacity:.35}@media(min-width:1024px){#act-nav{padding-bottom:16px}}';
function pager(total){
 nav.textContent=''; var n=Math.ceil(total/PER); if(n<2) return;
 var tombol=function(t,p,mati,aktif){ var b=el('button',aktif?'on':'',t); b.type='button'; b.disabled=mati; b.onclick=function(){hal=p; draw(); list.scrollTop=0}; nav.append(b); };
 var awal=Math.max(1,Math.min(hal-1,n-2)), akhir=Math.min(n,awal+2);
 var titik=function(){ var t=el('button','','…'); t.type='button'; t.disabled=true; nav.append(t); };
 tombol('‹',hal-1,hal===1);
 if(awal>1) titik();
 for(var i=awal;i<=akhir;i++) tombol(String(i),i,false,i===hal);
 if(akhir<n) titik();
 tombol('›',hal+1,hal===n);
}
function draw(){
 var k=q.value.toLowerCase(), rows=items.filter(function(a){return (a.action+' '+a.detail+' '+a.by).toLowerCase().indexOf(k)>=0});
 list.textContent='';
 if(!rows.length) list.append(el('div','act-row','Belum ada aktivitas.'));
 hal=Math.min(hal,Math.max(1,Math.ceil(rows.length/PER))); pager(rows.length);
 rows.slice((hal-1)*PER,hal*PER).forEach(function(a){ var r=el('div','act-row'); r.append(el('b','',a.action)); if(a.detail) r.append(el('code','',a.detail)); r.append(el('small','',a.by+' • '+new Date(a.t).toLocaleString('id-ID'))); list.append(r); });
}
function load(){ hal=1; nav.textContent=''; list.textContent='Memuat…'; fetch('/api/activity').then(function(r){if(!r.ok) throw 0; return r.json()}).then(function(d){items=d.items||[]; draw()}).catch(function(){list.textContent='Gagal memuat. Pastikan panel sudah di-restart.'}); }
q.oninput=function(){hal=1; draw()}; muat.onclick=load;
// Ingat halaman Aktivitas: setelah refresh tetap di sini, dan menunya yang menyala.
var KUNCI='aktivitas:'+location.pathname.split('/')[2];
css.textContent+='body.act-on [class*="tab-btn-"]{background:transparent!important;color:#94a3b8!important;border-color:transparent!important;box-shadow:none!important}body.act-on .act-menu{background:#172554!important;color:#60a5fa!important}';
function tampil(on){
 box.style.display=on?'flex':'none'; document.body.classList.toggle('act-on',on);
 try{ on?sessionStorage.setItem(KUNCI,'1'):sessionStorage.removeItem(KUNCI) }catch(e){}
}
function buka(){
 var nav=document.getElementById('sidebar-nav'); box.style.left=innerWidth>=1024&&nav?Math.max(0,nav.getBoundingClientRect().right)+'px':'0';
 tampil(true); load();
}
tutup.onclick=function(){tampil(false)};
// Pilih menu lain = tutup Aktivitas.
document.addEventListener('click',function(e){ var t=e.target.closest('[class*="tab-btn-"],[onclick*="showTab("]'); if(t&&!t.classList.contains('act-menu')) tampil(false); },true);
menus.forEach(function(m){
 var b=m.cloneNode(false); b.classList.remove('tab-btn-settings'); b.classList.add('act-menu'); b.removeAttribute('onclick'); b.innerHTML='<svg class="w-5 h-5 shrink-0 group-hover:text-blue-400 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h4l3-8 4 16 3-8h4"/></svg>Aktivitas'; b.type='button';
 b.onclick=function(){ if(window.closeMobileMenu) closeMobileMenu(); buka(); }; m.after(b);
});
try{ if(sessionStorage.getItem(KUNCI)) buka(); }catch(e){}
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
function sync(){
 var tampil=!bar.classList.contains('hidden')&&!bar.classList.contains('opacity-0');
 var dock=document.getElementById('mobileDock'); if(dock) dock.style.visibility=tampil?'hidden':'';
 if(tampil&&typeof selectedFiles!=='undefined') n.textContent=selectedFiles.size+' dipilih';
}
new MutationObserver(sync).observe(bar,{attributes:true,attributeFilter:['class']});
// jumlah pilihan bisa berubah tanpa mengubah class popup
document.addEventListener('click',function(){setTimeout(sync,60)},true);
sync();
})();
