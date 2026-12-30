/* Path folder ikut bergeser ke ujung kanan + popup aksi diperbesar. */
(function(){
var css=document.createElement('style');
css.textContent='#currentDirPath,#editorBreadcrumb{min-width:0;max-width:100%;overflow-x:auto}#pteroFloatingBar>*{zoom:1.25}#editorFloatingBar>*{zoom:1.18}';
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
var items=[];
function draw(){
 var k=q.value.toLowerCase(), rows=items.filter(function(a){return (a.action+' '+a.detail+' '+a.by).toLowerCase().indexOf(k)>=0});
 list.textContent='';
 if(!rows.length) list.append(el('div','act-row','Belum ada aktivitas.'));
 rows.forEach(function(a){ var r=el('div','act-row'); r.append(el('b','',a.action)); if(a.detail) r.append(el('code','',a.detail)); r.append(el('small','',a.by+' • '+new Date(a.t).toLocaleString('id-ID'))); list.append(r); });
}
function load(){ list.textContent='Memuat…'; fetch('/api/activity').then(function(r){if(!r.ok) throw 0; return r.json()}).then(function(d){items=d.items||[]; draw()}).catch(function(){list.textContent='Gagal memuat. Pastikan panel sudah di-restart.'}); }
var pindah=window.showTab; if(pindah) window.showTab=function(){ box.style.display='none'; return pindah.apply(this,arguments); };
q.oninput=draw; muat.onclick=load; tutup.onclick=function(){box.style.display='none'};
menus.forEach(function(m){
 var b=m.cloneNode(false); b.classList.remove('tab-btn-settings'); b.removeAttribute('onclick'); b.innerHTML='<svg class="w-5 h-5 shrink-0 group-hover:text-blue-400 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h4l3-8 4 16 3-8h4"/></svg>Aktivitas'; b.type='button';
 b.onclick=function(){
  if(window.closeMobileMenu) closeMobileMenu();
  var nav=document.getElementById('sidebar-nav'); box.style.left=innerWidth>=1024&&nav?Math.max(0,nav.getBoundingClientRect().right)+'px':'0';
  box.style.display='flex'; load();
 }; m.after(b);
});
})();
