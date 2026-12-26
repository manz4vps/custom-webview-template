/* Semua angka berwarna dibuat putih; pemilih jenis paket yang lebih mudah di Kelola Store. */
(function(){
var num=/^[\s#+\-−]*(\d[\d.,\/]*\s*(%|x|GB|GiB|MB|MiB|G|core|credits|server|port|Online)?|∞)\s*$/i;
function white(){ document.querySelectorAll('body p,body b,body span,body div').forEach(function(e){ if(!e.children.length&&num.test(e.textContent)) e.style.setProperty('color','#fff','important'); }); }
var wait; new MutationObserver(function(){ clearTimeout(wait); wait=setTimeout(white,60); }).observe(document.body,{childList:true,subtree:true,characterData:true}); white();
var sel=document.getElementById('pk-type'); if(!sel) return;
var $=function(i){return document.getElementById(i)};
var box=document.createElement('div'); box.className='ux-types';
[].forEach.call(sel.options,function(o){ var b=document.createElement('button'); b.type='button'; b.textContent=o.textContent; b.dataset.v=o.value; b.onclick=function(){sel.value=o.value; pkUnit(); sync();}; box.appendChild(b); });
var label=sel.closest('label'), grid=label.parentNode; label.style.display='none'; grid.before(box);
var prev=document.createElement('p'); prev.className='ux-prev'; grid.after(prev);
function sync(){
 [].forEach.call(box.children,function(b){ b.classList.toggle('on',b.dataset.v===sel.value); b.disabled=sel.disabled; });
 var a=$('pk-amount').value, p=$('pk-price').value, st=$('pk-stock').value, u=$('pk-unit').textContent;
 prev.textContent=a&&p?'User akan melihat: '+sel.options[sel.selectedIndex].text+' +'+a+' '+u+' seharga '+p+' credits, stok '+(st===''?'tanpa batas':st)+'.':'Isi jumlah dan harga untuk melihat contoh paketnya.';
}
grid.addEventListener('input',sync); document.addEventListener('click',function(){setTimeout(sync,0)}); sync();
})();
