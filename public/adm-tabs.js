/* Tampilan tab untuk Kelola Store & Kelola Wallet. Logika lama tidak diubah. */
(function(){
var $=function(i){return document.getElementById(i)}, card=function(i){return $(i)&&$(i).closest('.adm-card')};
var store=!!$('pk-list');
var tabs=store?[
 ['list','Daftar paket','Paket yang sedang dijual. Ketuk Edit untuk mengubah.',['pk-list']],
 ['add','Tambah paket','Pilih jenis, isi jumlah dan harga, lalu Simpan.',['pk-save']],
 ['lim','Batas','Maksimal resource per akun dan per server. Sudah termasuk jatah gratis.',['lm-save']]
]:[
 ['user','Credits','Ketuk nama user, isi jumlah, lalu Tambah atau Kurangi.',['wl-btn','wl-list']],
 ['cp','Kupon','Buat kode hadiah untuk ditukar user.',['cp-create']],
 ['afk','Reward AFK','Atur credits yang didapat user per menit AFK.',['st-save']],
 ['rs','Reset','Kembalikan resource user ke awal. Hati-hati.',['rs-btn']]
];
var css=document.createElement('style');
css.textContent='.ux-tabs{display:flex;gap:6px;overflow-x:auto;position:sticky;top:56px;z-index:20;background:#0f172a;padding:8px 0}.ux-tabs button{flex:1 0 auto;min-height:46px;padding:0 14px;border-radius:12px;background:#172033;color:#94a3b8;font-weight:800;font-size:13px}.ux-tabs button.on{background:#2563eb;color:#fff}.ux-hint{font-size:13px;color:#94a3b8}.ux-hide{display:none!important}.adm-card input,.adm-card select{min-height:46px;font-size:15px}.adm-card label span,.adm-card-header p{font-size:12px!important;text-transform:none!important;letter-spacing:0!important;color:#94a3b8}.ux-chips{display:flex;gap:6px;margin-top:8px}.ux-chips button{flex:1;min-height:40px;border-radius:10px;background:#1e293b;color:#e2e8f0;font-weight:800;font-size:13px}';
document.head.appendChild(css);
var nav=document.createElement('div'), hint=document.createElement('p'); nav.className='ux-tabs'; hint.className='ux-hint';
var strip=document.querySelector('.adm-stats-strip'); strip.after(nav,hint);
var hero=document.querySelector('.adm-page-hero p'); if(hero) hero.classList.add('ux-hide');
var groups=tabs.map(function(t){ return t[3].map(card).filter(Boolean); });
function show(id){ tabs.forEach(function(t,i){ var on=t[0]===id; groups[i].forEach(function(c){c.classList.toggle('ux-hide',!on)}); nav.children[i].classList.toggle('on',on); if(on) hint.textContent=t[2]; }); }
tabs.forEach(function(t){ var b=document.createElement('button'); b.type='button'; b.textContent=t[1]; b.onclick=function(){show(t[0])}; nav.appendChild(b); });
if(store){
 var reset=window.pkReset; window.pkReset=function(){ reset(); show('list'); };
 document.addEventListener('click',function(e){ if(e.target.closest('#pk-list [data-act="edit"]')) show('add'); },true);
}else{
 var list=card('wl-list'), form=card('wl-btn'); list.parentNode.insertBefore(form,list);
 var amt=$('wl-amount'), btn=$('wl-btn');
 amt.placeholder='Jumlah'; amt.min='0';
 form.querySelector('.adm-card-header p').textContent='Saldo tidak bisa di bawah 0.';
 var chips=document.createElement('div'); chips.className='ux-chips';
 [10,100,1000,10000].forEach(function(n){ var b=document.createElement('button'); b.type='button'; b.textContent=n.toLocaleString('id-ID'); b.onclick=function(){amt.value=n}; chips.appendChild(b); });
 btn.before(chips);
 var minus=btn.cloneNode(); minus.id='wl-minus'; minus.textContent='Kurangi'; minus.className=btn.className.replace(/amber/g,'red');
 btn.textContent='Tambah'; btn.className=btn.className.replace(/amber/g,'emerald');
 var apply=function(sign){ var v=Math.abs(parseFloat(amt.value)); if(v) amt.value=sign*v; adjustCoins(); };
 btn.onclick=function(){apply(1)}; minus.onclick=function(){apply(-1)}; btn.after(minus);
 var armed=false;
 document.addEventListener('click',function(e){ var r=e.target.closest('#rs-btn'); if(!r) return; if(armed){armed=false; r.textContent='Reset Resource'; return;} e.stopPropagation(); armed=true; r.textContent='Ketuk lagi untuk konfirmasi'; setTimeout(function(){armed=false; r.textContent='Reset Resource'},4000); },true);
 card('rs-btn').querySelector('.adm-card-header p').textContent='Semua resource hasil beli/kupon user kembali ke awal (berlaku setelah restart). Credits tidak dikembalikan.';
}
show(tabs[0][0]);
})();
