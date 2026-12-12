// Til: inglizcha (standart) yoki o'zbekcha. Lug'at: window.I18N_EN (i18n-en.js), o'zbekcha bo'lak -> inglizcha.
(function(){
let L='en';try{L=localStorage.getItem('ys-lang')||'en'}catch(e){}
window.LANG=L;
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),B="A-Za-z0-9'ʻ‘’";
let re=null,D={};const cache=new Map();
function tr(t){if(L!=='en'||!t||!/[a-z]/i.test(t))return t;
 if(!re){D=window.I18N_EN||{};const k=Object.keys(D).sort((a,b)=>b.length-a.length);if(!k.length)return t;
  re=new RegExp(`(?<![${B}])(?:${k.map(esc).join('|')})(?![${B}])`,'g')}
 let v=cache.get(t);if(v==null){v=t.replace(re,m=>D[m]);if(cache.size>3000)cache.clear();cache.set(t,v)}return v}
window.tr=tr;
window.setLang=l=>{try{localStorage.setItem('ys-lang',l)}catch(e){}const r=()=>location.reload();window.YSS&&YSS.flush?YSS.flush().then(r,r):r()};
// til tugmasi: start ekranida va yuqori menyuda
function btn(){const b=document.createElement('button');b.className='btn langb';b.textContent=L==='en'?"🌐 O'zbekcha":'🌐 English';
 b.onclick=e=>{e.stopPropagation();setLang(L==='en'?'uz':'en')};return b}
function addBtns(){const s=document.querySelector('#start .sheet');if(s&&!s.querySelector('.langb')){const b=btn();b.style.cssText='position:sticky;top:0;float:right;z-index:2;min-height:34px;font-size:13px';s.prepend(b)}
 const t=document.querySelector('.top');if(t&&!t.querySelector('.langb'))t.append(btn())}
const ready=f=>document.readyState==='loading'?document.addEventListener('DOMContentLoaded',f):f();
if(L!=='en'){ready(addBtns);return}
document.documentElement.lang='en';
const A=['placeholder','title','aria-label'];
function walk(n){if(n.nodeType===3){const v=tr(n.nodeValue);if(v!==n.nodeValue)n.nodeValue=v;return}
 if(n.nodeType!==1||n.tagName==='SCRIPT'||n.tagName==='STYLE')return;
 for(const a of A){const v=n.getAttribute(a);if(v){const w=tr(v);if(w!==v)n.setAttribute(a,w)}}
 for(let c=n.firstChild;c;c=c.nextSibling)walk(c)}
function go(){addBtns();walk(document.body);
 new MutationObserver(ms=>{for(const m of ms){if(m.type==='childList')m.addedNodes.forEach(walk);else walk(m.target)}})
  .observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:A})}
ready(go);
})();
