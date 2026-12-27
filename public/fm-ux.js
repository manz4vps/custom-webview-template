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
