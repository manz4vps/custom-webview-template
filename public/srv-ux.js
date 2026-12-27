/* Daftar server: tahan untuk memilih, tahan lagi + geser untuk mengurutkan, popup hapus di bawah. */
(function(){
var list=document.getElementById('server-list'); if(!list) return;
var css=document.createElement('style');
css.textContent='html,body{overscroll-behavior-y:contain}#normal-action-btns button[onclick="toggleDeleteMode()"],#delete-action-btns{display:none!important}#server-list [id^="card-"]{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}#server-list .srv-drag{position:relative;z-index:50;opacity:.96;box-shadow:0 0 0 2px #3b82f6,0 24px 48px rgba(0,0,0,.6)!important}#sel-pop{position:fixed;left:50%;bottom:calc(20px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:70;display:none;gap:10px;padding:10px;border-radius:18px;background:#141a27;border:1px solid #2a3854;box-shadow:0 14px 40px rgba(0,0,0,.55);white-space:nowrap}#sel-pop button{height:50px;padding:0 20px;border-radius:12px;font-weight:800;font-size:15px;color:#fff;background:#293548;display:flex;align-items:center;gap:8px}#sel-pop .del{background:#dc2626}#sel-pop .del:disabled{opacity:.45}';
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
 var c=e.target.closest('[id^="card-"]'); if(!c||c.id==='server-card-template'||e.target.closest('button,a,input,.srv-more')) return;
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
 card.classList.add('srv-drag'); card.style.transition='transform .18s cubic-bezier(.2,.8,.2,1),box-shadow .18s'; follow();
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
 clearTimeout(timer); if(!drag) return; drag=false;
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
