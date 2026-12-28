/**
 * Skrip kecil untuk browser lama (HP Android/iPhone lawas): memuat public/lama.css dan menambal fungsi JavaScript yang belum ada.
 * Ditulis dengan sintaks lama karena dijalankan apa adanya. Browser baru langsung melewatinya.
 */
export const SKRIP_BROWSER_LAMA = `(function(w,d){
if(!w.globalThis)w.globalThis=w;
if(!w.queueMicrotask)w.queueMicrotask=function(f){Promise.resolve().then(f)};
if(!Object.fromEntries)Object.fromEntries=function(x){var o={};Array.from(x).forEach(function(e){o[e[0]]=e[1]});return o};
if(!Object.hasOwn)Object.hasOwn=function(o,k){return Object.prototype.hasOwnProperty.call(o,k)};
if(!w.structuredClone)w.structuredClone=function(x){return JSON.parse(JSON.stringify(x))};
[Array,String].forEach(function(T){if(!T.prototype.at)Object.defineProperty(T.prototype,'at',{configurable:true,writable:true,value:function(i){i=Math.trunc(i)||0;return this[i<0?this.length+i:i]}})});
if(!String.prototype.replaceAll)String.prototype.replaceAll=function(a,b){return a instanceof RegExp?this.replace(a,b):this.split(a).join(b)};
if(!w.CSSLayerBlockRule){var l=d.createElement('link');l.rel='stylesheet';l.href='/lama.css';d.head.appendChild(l)}
})(window,document)`;
