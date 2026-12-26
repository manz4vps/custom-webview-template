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
