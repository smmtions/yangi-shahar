// YouTube Playables SDK bog'lovchisi (mkyt.js buni youtube/index.html ga qo'shadi)
(function(){
const Y=window.ytgame,inYT=!!(Y&&Y.IN_PLAYABLES_ENV),K='ys-yt';
window.YT={paused:false,audio:inYT?Y.system.isAudioEnabled():true};
let d={},dirty=false;
function flush(){if(!dirty)return Promise.resolve();dirty=false;const str=JSON.stringify(d);
 if(inYT)return Y.game.saveData(str).catch(()=>{dirty=true});try{localStorage.setItem(K,str)}catch(e){}return Promise.resolve()}
window.YSS={getItem:k=>k in d?d[k]:null,setItem:(k,v)=>{d[k]=String(v);dirty=true},removeItem:k=>{delete d[k];dirty=true},flush};
setInterval(flush,10000);
const ac=f=>{try{if(typeof AC!=='undefined'&&AC)AC[f]()}catch(e){}};
if(inYT){
 Y.system.onPause(()=>{YT.paused=true;dispatchEvent(new Event('pagehide'));flush();ac('suspend');
  try{Y.engagement.sendScore({value:Math.max(0,Math.floor((me.earned||0)/1000))})}catch(e){}});
 Y.system.onResume(()=>{YT.paused=false;if(YT.audio)ac('resume')});
 Y.system.onAudioEnabledChange(on=>{YT.audio=on;ac(on?'resume':'suspend')});
}
const load=inYT?Y.game.loadData().catch(()=>''):Promise.resolve((()=>{try{return localStorage.getItem(K)||''}catch(e){return''}})());
load.then(str=>{try{d=JSON.parse(str||'{}')||{}}catch(e){d={}}
 const s=document.createElement('script');s.src='i18n.js';s.onload=s.onerror=run;document.body.append(s)});
function run(){const m=document.createElement('script');m.textContent=document.getElementById('ysmain').textContent;document.body.append(m);
 if(inYT)requestAnimationFrame(()=>requestAnimationFrame(()=>{Y.game.firstFrameReady();Y.game.gameReady()}))}
})();
