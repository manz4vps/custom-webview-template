/* Tampilan baru "Daftar User & Server". Data & aksi tetap dari admin.js. */
(function(){
var list=document.getElementById('user-list'); if(!list) return;
var filter='all', sort='new', open={};
var h=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return '&#'+c.charCodeAt(0)+';'})};
var css=document.createElement('style');
css.textContent='.uc{margin:10px;border:1px solid #24324a;border-radius:14px;background:#111a2b;overflow:hidden}.uc-top{display:flex;gap:12px;align-items:center;padding:14px}.uc-av{position:relative;width:46px;height:46px;border-radius:13px;background:#1d3a6e;color:#bfdbfe;display:grid;place-items:center;font-weight:900;font-size:18px;flex:none}.uc-av i{position:absolute;right:-2px;bottom:-2px;width:12px;height:12px;border-radius:50%;border:2px solid #111a2b;background:#64748b}.uc-av i.on,.uc-dot.on{background:#34d399}.uc-main{flex:1;min-width:0}.uc-name{font-weight:800;color:#fff;font-size:15px}.uc-sub{font-size:12px;color:#8fa0b8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.uc-tag{font-size:10px;font-weight:800;color:#fca5a5;background:#3b1620;border-radius:6px;padding:2px 6px;margin-left:6px}.uc-stats{display:grid;grid-template-columns:repeat(3,1fr);border-top:1px solid #24324a;text-align:center}.uc-stats div{padding:9px 4px;font-size:11px;color:#8fa0b8}.uc-stats b{display:block;font-size:15px;color:#f1f5f9}.uc-act{display:flex;gap:8px;padding:10px}.uc-act button{flex:1;min-height:42px;border-radius:10px;font-weight:800;font-size:13px;background:#1e293b;color:#e2e8f0}.uc-act button.go{background:#2563eb;color:#fff}.uc-act button:disabled{opacity:.45}.uc-srv{display:flex;gap:10px;align-items:center;padding:11px 14px;border-top:1px solid #1d293f;background:#0c1423}.uc-dot{width:9px;height:9px;border-radius:50%;background:#64748b;flex:none}.uc-bar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:10px 10px 0}.uc-bar button,.uc-bar select{min-height:38px;padding:0 12px;border-radius:999px;background:#172033;color:#94a3b8;font-size:12px;font-weight:800;border:0}.uc-bar button.on{background:#2563eb;color:#fff}.uc-bar select{margin-left:auto}';
document.head.appendChild(css);
var bar=document.createElement('div'); bar.className='uc-bar';
bar.innerHTML=[['all','Semua'],['online','Online'],['srv','Punya server'],['none','Tanpa server'],['admin','Admin']].map(function(f){return '<button type="button" data-f="'+f[0]+'">'+f[1]+'</button>'}).join('')+'<select aria-label="Urutkan"><option value="new">Terbaru</option><option value="name">Nama A-Z</option><option value="srv">Server terbanyak</option></select>';
list.before(bar);
var count=document.createElement('p'); count.style.cssText='font-size:12px;color:#8fa0b8;padding:8px 14px 0'; list.before(count);
var tests={all:function(){return true},online:function(u){return u.isPanelOnline},srv:function(u){return u.servers.length>0},none:function(u){return !u.servers.length},admin:function(u){return u.isAdmin}};
var gb=function(mb){mb=Number(mb)||0; return mb===0?'∞':mb>=1024?+(mb/1024).toFixed(2)+' GB':mb+' MB'};
var last=[];
function draw(users){
 last=users;
 bar.querySelectorAll('[data-f]').forEach(function(b){b.classList.toggle('on',b.dataset.f===filter)});
 list.querySelectorAll('.user-row').forEach(function(e){e.remove()});
 var rows=users.filter(tests[filter]).sort(function(a,b){return sort==='name'?a.username.localeCompare(b.username):sort==='srv'?b.servers.length-a.servers.length:(b.createdAt||0)-(a.createdAt||0)});
 count.textContent='Menampilkan '+rows.length+' dari '+allUsers.length+' user';
 var html=rows.map(function(u){
  var on=u.servers.filter(function(s){return s.isOnline}).length, name=h(u.username);
  var srv=open[u.username]?u.servers.map(function(s){var l=s.srvLimits||{};
   return '<div class="uc-srv"><span class="uc-dot'+(s.isOnline?' on':'')+'"></span><div class="uc-main"><div class="uc-name" style="font-size:13px">'+h(s.name)+(s.suspended?'<span class="uc-tag">SUSPEND</span>':'')+'</div><div class="uc-sub">RAM '+gb(l.ram)+' · CPU '+(l.cpu?l.cpu/100+' core':'∞')+' · Disk '+gb(l.disk)+'</div></div><span class="uc-sub">'+(s.isOnline?'Online':'Offline')+'</span></div>'}).join(''):'';
  return '<div class="user-row uc" data-u="'+name+'"><div class="uc-top"><div class="uc-av">'+h(u.username.charAt(0).toUpperCase())+'<i class="'+(u.isPanelOnline?'on':'')+'"></i></div><div class="uc-main"><div class="uc-name">'+name+(u.isAdmin?'<span class="uc-tag">ADMIN</span>':'')+'</div><div class="uc-sub">'+h(u.email||'Tanpa email')+'</div><div class="uc-sub">'+(u.createdAt?'Daftar '+new Date(u.createdAt).toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'}):'')+'</div></div></div>'+
  '<div class="uc-stats"><div><b>'+u.servers.length+'</b>Server</div><div><b>'+on+'</b>Online</div><div><b>'+(Number(u.coins)||0).toLocaleString('id-ID')+'</b>Credits</div></div>'+
  '<div class="uc-act"><button type="button" data-a="srv"'+(u.servers.length?'':' disabled')+'>'+(open[u.username]?'Tutup server ▲':'Lihat server ▼')+'</button><button type="button" class="go" data-a="go">Kelola user</button></div>'+srv+'</div>';
 }).join('');
 list.insertAdjacentHTML('beforeend',html||'<div class="user-row" style="text-align:center;padding:40px;color:#8fa0b8">Tidak ada user yang cocok.</div>');
 var total=0, run=0; allUsers.forEach(function(u){total+=u.servers.length; run+=u.servers.filter(function(s){return s.isOnline}).length});
 [['stat-users',allUsers.length],['stat-servers',total],['stat-online',run],['stat-offline',total-run],['stat-active-servers',run]].forEach(function(x){var el=document.getElementById(x[0]); if(el) el.textContent=x[1]});
}
window.renderUsers=draw;
bar.addEventListener('click',function(e){var b=e.target.closest('[data-f]'); if(b){filter=b.dataset.f; draw(last)}});
bar.querySelector('select').onchange=function(e){sort=e.target.value; draw(last)};
list.addEventListener('click',function(e){var b=e.target.closest('[data-a]'); if(!b) return; var u=b.closest('[data-u]').getAttribute('data-u');
 if(b.dataset.a==='go') location.href='/admin/manageuser?user='+encodeURIComponent(u); else {open[u]=!open[u]; draw(last)}});
if(allUsers.length) draw(allUsers);
})();
