/* Daftar server: tahan untuk memilih, tahan lagi + geser untuk mengurutkan, popup hapus di bawah. */
(function(){
var list=document.getElementById('server-list'); if(!list) return;
var css=document.createElement('style');
css.textContent='#normal-action-btns button[onclick="toggleDeleteMode()"],#delete-action-btns{display:none!important}#server-list [id^="card-"]{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}#server-list .srv-drag{position:relative;z-index:50;opacity:.96;box-shadow:0 0 0 2px #3b82f6,0 24px 48px rgba(0,0,0,.6)!important}#sel-pop{position:fixed;left:50%;bottom:calc(20px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:70;display:none;gap:10px;padding:10px;border-radius:18px;background:#141a27;border:1px solid #2a3854;box-shadow:0 14px 40px rgba(0,0,0,.55);white-space:nowrap}#sel-pop button{height:50px;padding:0 20px;border-radius:12px;font-weight:800;font-size:15px;color:#fff;background:#293548;display:flex;align-items:center;gap:8px}#sel-pop .del{background:#dc2626}#sel-pop .del:disabled{opacity:.45}';
document.head.appendChild(css);
var pop=document.createElement('div'); pop.id='sel-pop';
pop.innerHTML='<button type="button">Batal</button><button type="button" class="del" aria-label="Hapus server terpilih"><svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.9 12a2 2 0 01-2 2H7.9a2 2 0 01-2-2L5 7m5 4v6m4-6v6M4 7h16M9 7V4h6v3"/></svg><span></span></button>';
document.body.appendChild(pop);
var del=pop.querySelector('.del');
function sync(){ pop.style.display=isDeleteMode?'flex':'none'; del.disabled=!selectedServersForDelete.size; del.querySelector('span').textContent=selectedServersForDelete.size; }
var tg=window.toggleDeleteMode; window.toggleDeleteMode=function(){tg(); sync();};
var up=window.updateBulkDeleteBtn; window.updateBulkDeleteBtn=function(){up(); sync();};
pop.firstChild.onclick=function(){toggleDeleteMode()}; del.onclick=function(){confirmBulkDelete()};
window.srvDelete=function(name){ selectedServersForDelete.clear(); selectedServersForDelete.add(name); confirmBulkDelete(); };

var dragged=false, timer, card, drag=false, moved=false, block=false, x0, y0, touchAt=0;
function start(e,x,y){
 var c=e.target.closest('[id^="card-"]'); if(!c||c.id==='server-card-template'||e.target.closest('button,a,input,.srv-more,.install-term')) return;
 card=c; x0=x; y0=y; block=false; moved=false; dragged=false;
 timer=setTimeout(function(){
  block=true; if(navigator.vibrate) navigator.vibrate(30);
  lift();
 },350);
}
var gx=0, gy=0, px=0, py=0, baseX=0;
function top(c){ return (c.offsetParent||document.body).getBoundingClientRect().top+c.offsetTop; }
function cards(){ return [].filter.call(list.children,function(c){return c.id.indexOf('card-')===0&&c.id!=='server-card-template'}); }
function follow(){ card.style.transform='translate('+(px-gx-baseX)+'px,'+(py-gy-top(card))+'px) scale(.92)'; }
function lift(){
 var r=card.getBoundingClientRect(); drag=true; px=x0; py=y0; baseX=r.left; gx=x0-r.left; gy=y0-r.top;
 card.classList.add('srv-drag'); document.documentElement.style.overscrollBehaviorY='contain'; card.style.transition='transform .18s cubic-bezier(.2,.8,.2,1),box-shadow .18s'; follow();
 setTimeout(function(){ if(drag) card.style.transition='none'; },190);
}
function move(e,x,y){
 if(!drag){ if(Math.abs(x-x0)>10||Math.abs(y-y0)>10) clearTimeout(timer); return; }
 if(e.cancelable) e.preventDefault();
 px=x; py=y;
 if(Math.abs(x-x0)>10||Math.abs(y-y0)>10) dragged=true;
 var all=cards(), others=all.filter(function(c){return c!==card});
 var next=others.find(function(c){return y<top(c)+c.offsetHeight/2});
 var at=all.indexOf(card), to=next?others.indexOf(next):others.length;
 if(at!==to){
  var old=others.map(top);
  list.insertBefore(card,next||others[others.length-1].nextSibling); moved=true;
  others.forEach(function(c,i){ var d=old[i]-top(c); if(!d) return; c.style.transition='none'; c.style.transform='translateY('+d+'px)'; c.offsetHeight; c.style.transition='transform .26s cubic-bezier(.2,.8,.2,1)'; c.style.transform=''; });
 }
 follow();
 if(y<90||y>innerHeight-90){ var s=list.parentElement; while(s&&!(s.scrollHeight>s.clientHeight&&/auto|scroll/.test(getComputedStyle(s).overflowY))) s=s.parentElement; (s||window).scrollBy(0,y<90?-14:14); follow(); }
}
function end(e){
 var cancelled=!!e&&e.type==='touchcancel';
 clearTimeout(timer); if(!drag) return; drag=false; document.documentElement.style.overscrollBehaviorY='';
 var c=card; c.style.transition='transform .28s cubic-bezier(.2,1.25,.4,1),box-shadow .28s'; c.style.transform='translate(0,0) scale(1)';
 setTimeout(function(){ if(drag&&card===c) return; c.classList.remove('srv-drag'); c.style.transition=c.style.transform=''; },290);
 // ditahan tanpa digeser = pilih / batal pilih
 if(!dragged&&!cancelled){ if(!isDeleteMode) toggleDeleteMode(); toggleServerSelection(c.id.slice(5),c); }
 if(!moved) return;
 var order=cards().map(function(c){return c.id.slice(5)});
 fetch('/api/reorder-servers',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({order:order})}).then(function(r){ if(!r.ok) throw 0; showToast('Urutan server disimpan.'); }).catch(function(){ showToast('Gagal menyimpan urutan','error'); });
}
list.addEventListener('touchstart',function(e){touchAt=Date.now(); var t=e.touches[0]; start(e,t.clientX,t.clientY)},{passive:true});
list.addEventListener('touchmove',function(e){var t=e.touches[0]; move(e,t.clientX,t.clientY)},{passive:false});
list.addEventListener('touchend',end); list.addEventListener('touchcancel',end);
list.addEventListener('mousedown',function(e){if(e.button===0&&Date.now()-touchAt>800) start(e,e.clientX,e.clientY)});
addEventListener('mousemove',function(e){if(card&&e.buttons) move(e,e.clientX,e.clientY)}); addEventListener('mouseup',end);
list.addEventListener('click',function(e){ if(block){block=false; e.stopPropagation(); e.preventDefault();} },true);
list.addEventListener('contextmenu',function(e){e.preventDefault()});
})();

/* Daftar server ringkas ala Pterodactyl: isi & fitur sama, hanya disusun ulang. */
(function(){
var c='#server-list [id^="card-"]', s=document.createElement('style');
s.textContent=
 c+'{border-radius:12px;margin-bottom:0}'+
 c+' .srv-cover{position:absolute!important;inset:0;height:auto!important;z-index:auto}'+
 c+' .srv-cover>div:nth-child(2){background:linear-gradient(90deg,#0f1726 30%,rgba(15,23,38,.62))!important}'+
 c+' .srv-cover>div:nth-child(3){top:12px!important;right:46px!important;z-index:20;pointer-events:none}'+
 c+' #val-status,'+c+' .srv-cover span{font-size:9px!important;padding:2px 7px!important;border-radius:6px}'+
 c+' .srv-art span{font-size:inherit!important;padding:0!important}'+
 c+'>.px-4{margin:0!important;padding:8px 12px 11px 14px!important;display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr));column-gap:10px;row-gap:4px}'+
 c+'>.px-4>div:nth-child(-n+2){grid-column:1/-1}'+
 c+'>.px-4>.grid{display:contents!important}'+
 c+'>.px-4>:not(.grid):not(.srv-tile){grid-column:1/-1;min-width:0}'+
 c+' .install-term{margin-top:6px}'+
 c+' #server-name{font-size:15px!important;margin-right:92px}'+
 c+' .srv-more{width:32px;height:30px;margin-right:-4px}'+
 c+' .srv-kind{font-size:9px;padding:2px 6px}'+
 c+' .srv-addr{font-size:10.5px}'+
 c+' .srv-tile{min-width:0;padding:0!important;background:none!important;border:0!important;margin-top:4px}'+
 c+' .srv-lbl{font-size:9px!important}'+
 c+' .srv-tile>div:not(.srv-bar){margin-top:1px!important}'+
 c+' #val-ram,'+c+' #val-cpu,'+c+' #val-disk{font-size:12px!important}'+
 c+' .lim-ram,'+c+' .lim-cpu,'+c+' .lim-disk{font-size:9.5px!important}'+
 c+' .srv-bar{height:3px!important;margin-top:4px!important}';
document.head.appendChild(s);
})();

/* Halaman Buat Server: tampilan ramah pemula. Logika pembuatan server tidak diubah. */
(function(){
var $=function(i){return document.getElementById(i)}, view=$('view-create'); if(!view||!$('new-engine')) return;
var el=function(tag,cls,text){var e=document.createElement(tag); if(cls) e.className=cls; if(text) e.textContent=text; return e;};
var css=el('style');
css.textContent='#view-create>div{max-width:460px}#step-tab-1,#step-tab-2{border-bottom-width:3px!important;font-size:13px;display:flex;align-items:center;gap:8px;padding-bottom:10px}#step-tab-1>span,#step-tab-2>span{width:24px;height:24px;border-radius:50%;background:#24324d;display:grid;place-items:center;font-size:12px}#step-tab-1[style*="255, 255, 255"]>span,#step-tab-2[style*="255, 255, 255"]>span{background:#2563eb}#view-create .cx-h{font-size:19px;font-weight:800;color:#fff}#view-create .cx-p{font-size:13px;color:#94a3b8;margin:2px 0 16px}#view-create label{font-size:13px!important;text-transform:none!important;letter-spacing:0!important;color:#e2e8f0!important}#view-create input[type=text],#view-create select{min-height:48px;border-radius:12px}.cx-cards{display:grid;gap:8px;margin-bottom:4px}.cx-card{display:flex;align-items:center;gap:12px;text-align:left;padding:12px 14px;border-radius:12px;border:1.5px solid #2a3854;background:#0f172a}.cx-card i{width:18px;height:18px;border-radius:50%;border:2px solid #475569;flex:none}.cx-card b{display:block;color:#fff;font-size:14px}.cx-card small{display:block;color:#94a3b8;font-size:12px}.cx-card.on{border-color:#3b82f6;background:#14244a}.cx-card.on i{border:5px solid #3b82f6;background:#fff}#view-create details summary{cursor:pointer;font-size:13px;font-weight:700;color:#94a3b8;padding:8px 0}.cx-pre{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:16px}.cx-pre button{min-height:44px;border-radius:12px;background:#0f172a;border:1.5px solid #2a3854;color:#e2e8f0;font-weight:800;font-size:13px}.cx-warn{padding:12px 14px;border-radius:12px;background:#3b2a10;color:#fde68a;font-size:13px;margin-bottom:14px}.cx-warn button{display:block;margin-top:8px;padding:8px 14px;border-radius:8px;background:#2563eb;color:#fff;font-weight:800}';
document.head.appendChild(css);
var s1=$('create-step-1'), s2=$('create-step-2');
[1,2].forEach(function(n){ var t=$('step-tab-'+n); t.textContent=n===1?'Pilih server':'Atur kekuatan'; t.prepend(el('span','',String(n))); });
s1.prepend(el('p','cx-h','Buat server barumu'),el('p','cx-p','Isi nama, lalu pilih jenis server. Sisanya sudah diisi otomatis.'));
s2.prepend(el('p','cx-h','Seberapa kuat servernya?'),el('p','cx-p','Pilih paket cepat atau geser sendiri.'));

var name=$('newServerName'), hint=name.nextElementSibling;
var check=function(){ var v=name.value, ok=/^[a-zA-Z0-9_-]+$/.test(v); hint.textContent=!v?'Tanpa spasi. Boleh huruf, angka, - dan _':ok?'✓ Format nama sudah benar':'Jangan pakai spasi atau simbol lain'; hint.style.color=!v?'':ok?'#4ade80':'#f87171'; };
name.addEventListener('input',check);

var info=[[/paper/i,'Paling umum dipakai, ringan, bisa pasang plugin'],[/purpur/i,'Seperti Paper dengan lebih banyak pengaturan'],[/vanilla/i,'Minecraft asli, tanpa plugin atau mod'],[/fabric|forge/i,'Pilih ini kalau mau pakai mod'],[/spigot|bukkit/i,'Mendukung plugin'],[/velocity|bungee|waterfall/i,'Penghubung beberapa server']];
var syncs=[];
['new-engine','new-software'].forEach(function(id){
 var sel=$(id), box=el('div','cx-cards'); sel.style.display='none'; sel.after(box);
 function draw(){ box.textContent=''; [].forEach.call(sel.options,function(o){
  var b=el('button','cx-card'+(o.value===sel.value?' on':'')), t=el('span'); b.type='button'; t.append(el('b','',o.textContent));
  var d=id==='new-software'&&info.find(function(x){return x[0].test(o.value+' '+o.textContent)}); if(d) t.append(el('small','',d[1]));
  b.append(el('i'),t); b.onclick=function(){ if(sel.value===o.value) return; sel.value=o.value; sel.dispatchEvent(new Event('change',{bubbles:true})); draw(); }; box.append(b); }); }
 new MutationObserver(draw).observe(sel,{childList:true,subtree:true}); syncs.push(draw);
});
$('new-software-wrap').querySelector('label').textContent='Jenis server';
$('new-engine-wrap').querySelector('label').textContent='Game';
$('new-version-wrap').querySelector('label').textContent='Versi game';
var jw=$('new-java-wrap'), det=el('details'); det.append(el('summary','','Pengaturan lanjutan (boleh dilewati)')); jw.before(det); det.append(jw);
new MutationObserver(function(){det.style.display=jw.classList.contains('hidden')?'none':''}).observe(jw,{attributes:true});

var warn=el('div','cx-warn','Kuota resource kamu sudah habis. Beli dulu di Store atau kecilkan server lama.'), go=el('button','','Buka Store'); go.type='button'; go.onclick=function(){switchDashTab('store')}; warn.append(go);
var pre=el('div','cx-pre');
[['Hemat',1024,1,2048],['Seimbang',2048,1,5120],['Maksimal',1e9,1e9,1e9]].forEach(function(p){
 var b=el('button','',p[0]); b.type='button'; b.onclick=function(){ ['ram','cpu','disk'].forEach(function(k,i){ var r=$('new-'+k); if(r.disabled) return; r.value=Math.min(p[i+1],Number(r.max)); showRes(k); }); }; pre.append(b); });
var first=$('new-ram').closest('.grid'); first.before(warn,pre);
[['ram','RAM: makin besar, makin kuat menampung pemain dan plugin'],['cpu','CPU: makin banyak core, makin lancar (anti lag)'],['disk','Disk: tempat menyimpan dunia dan file']].forEach(function(x){ $('new-'+x[0]).after(el('p','cx-p',x[1])); });
var habis=function(){ warn.style.display=['ram','cpu','disk'].some(function(k){return $('new-'+k).disabled})?'':'none'; };
['ram','cpu','disk'].forEach(function(k){ new MutationObserver(habis).observe($('new-'+k),{attributes:true}); }); habis();
var step=window.createStep; window.createStep=function(n){ var r=step(n); syncs.forEach(function(f){f()}); check(); return r; };
syncs.forEach(function(f){f()}); check();
})();

/* Buat Server: sisa kuota (Free RAM / CPU / Disk) seperti di Settings. */
(function(){
var s2=document.getElementById('create-step-2'), ram=document.getElementById('new-ram'); if(!s2||!ram) return;
var box=document.createElement('div'); box.style.cssText='display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px';
var anchor=ram.closest('.grid'); anchor.parentNode.insertBefore(box,anchor);
var free=null;
function gambar(){
 if(!free) return; box.textContent='';
 [['ram','FREE RAM'],['cpu','FREE CPU'],['disk','FREE DISK']].forEach(function(x){
  var k=x[0], r=document.getElementById('new-'+k), have=Number(free[k])||0; if(k==='cpu') have=have/100;
  var sisa=Math.max(0,r.disabled?have:have-Number(r.value)), c=document.createElement('span');
  c.textContent=x[1]+': '+(k==='cpu'?+sisa.toFixed(2)+' core':sisa+' MB');
  c.style.cssText='padding:6px 12px;border-radius:8px;font-size:11px;font-weight:800;border:1px solid '+(sisa>0?'#14532d;background:#052e1c;color:#6ee7b7':'#334155;background:#1e293b;color:#cbd5e1');
  box.append(c);
 });
}
function muat(){ fetch('/api/store',{cache:'no-store'}).then(function(r){return r.json()}).then(function(d){free=d.free||null; gambar()}).catch(function(){}); }
['ram','cpu','disk'].forEach(function(k){ var r=document.getElementById('new-'+k); r.addEventListener('input',gambar); r.addEventListener('change',gambar); });
s2.addEventListener('click',function(){setTimeout(gambar,30)});
var step=window.createStep; window.createStep=function(n){ var r=step(n); if(n===2){ muat(); setTimeout(gambar,800); } return r; };
})();

/* Buat Server: angka di atas slider bisa diketik manual. */
(function(){
var STEP={ram:256,cpu:1,disk:512}; if(!document.getElementById('new-ram')||!window.showRes) return;
var kotak={};
['ram','cpu','disk'].forEach(function(k){
 var r=document.getElementById('new-'+k), out=document.getElementById('new-'+k+'-val');
 var wrap=document.createElement('span'); wrap.style.cssText='display:flex;align-items:center;gap:6px;font-size:12px;font-weight:800;color:#94a3b8';
 var n=document.createElement('input'); n.type='number'; n.inputMode='numeric'; n.setAttribute('aria-label',k);
 n.style.cssText='width:92px;min-height:38px;text-align:right;padding:4px 10px;border-radius:10px;border:1px solid #2a3854;background:#0b1120;color:#fff;font-size:15px;font-weight:800';
 wrap.append(n,document.createTextNode(k==='cpu'?'core':'MB')); out.style.display='none'; out.after(wrap); kotak[k]=n;
 r.step=1;
 r.addEventListener('input',function(){ var v=Number(r.value); if(v<Number(r.max)) r.value=Math.max(Number(r.min),Math.round(v/STEP[k])*STEP[k]); window.showRes(k); });
 var pakai=function(rapikan){ var v=Math.floor(Number(n.value)); if(!rapikan&&(v<Number(r.min)||v>Number(r.max))) return; r.value=Math.max(Number(r.min),Math.min(Number(r.max),v||Number(r.min))); r.dispatchEvent(new Event('change')); if(rapikan) n.value=r.value; };
 n.addEventListener('input',function(){pakai(false)}); n.addEventListener('change',function(){pakai(true)});
});
var lama=window.showRes; window.showRes=function(k){ lama(k); var r=document.getElementById('new-'+k), n=kotak[k]; if(!n) return; n.disabled=r.disabled; if(document.activeElement!==n) n.value=r.value; };
['ram','cpu','disk'].forEach(function(k){window.showRes(k)});
})();
