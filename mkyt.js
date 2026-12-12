// YouTube Playables versiyasini yig'adi: node mkyt.js  ->  youtube/
// Oflayn, bitta o'yinchi: Supabase/login/chat/to'lov yo'q, kutubxonalar lokal, saqlash ytgame.saveData orqali.
const fs=require('fs'),O=__dirname+'/youtube/';
let s=fs.readFileSync(__dirname+'/index.html','utf8');
const R=(a,b)=>{if(!(typeof a==='string'?s.includes(a):a.test(s)))throw Error('topilmadi: '+a);s=s.replace(a,b)};
// 1) CDN -> lokal, onlayn skriptlar olib tashlanadi
s=s.replace(/<script src="https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/three\.js\/r128\/three\.min\.js"><\/script>/,'<script src="lib/three.min.js"></script>')
   .replace(/<script src="https:\/\/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/examples\/js\/[\w\/]+\/(\w+)\.js"><\/script>/g,'<script src="lib/$1.js"></script>');
R(/<script src="https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase[^>]*><\/script>/,'');
s=s.replace(/<script src="(config|net)\.js"><\/script>/g,'');
if(/<script src="https?:/.test(s))throw Error('tashqi skript qoldi');
R('<script src="i18n.js"></script>','');
// 2) SDK birinchi skript bo'lishi kerak
R('<head>','<head><script src="https://www.youtube.com/game_api/v1"></script>');
// 3) onlayn tugmalar yashiriladi
R('</style>','#goOn,#lobby,#gon,#lout,[data-p="chat"],[data-p="inv"],#cbox,#chat,#mic,#spk{display:none!important}</style>');
// 4) saqlash: localStorage o'rniga YSS (ytgame.saveData), asosiy skript ma'lumot yuklangach ishga tushadi
const i=s.lastIndexOf('<script>'),j=s.indexOf('</script>',i);
let main=s.slice(i+8,j).replace(/\blocalStorage\b/g,'YSS');
main=main.replace('function ac(){try{AC=AC||new AudioContext()}catch(e){}return AC}',
 'function ac(){if(!YT.audio)return null;try{AC=AC||new AudioContext()}catch(e){}return AC}');
if(!main.includes('if(!YT.audio)'))throw Error('ac() topilmadi');
main=main.replace('function loop(now){','function loop(now){if(YT.paused){last=now;return requestAnimationFrame(loop)}');
if(!main.includes('YT.paused'))throw Error('loop topilmadi');
s=s.slice(0,i)+`<script type="text/plain" id="ysmain">${main.replace(/<\/script/gi,'<\\/script')}</script>
<script>${fs.readFileSync(__dirname+'/yt-glue.js','utf8')}</script>`+s.slice(j+9);
// i18n ham YSS ishlatadi (til tanlovi saqlanishi uchun)
fs.mkdirSync(O,{recursive:true});
fs.writeFileSync(O+'index.html',s);
for(const f of ['city.js','tex.js','models.js','i18n-en.js'])fs.copyFileSync(__dirname+'/'+f,O+f);
fs.writeFileSync(O+'i18n.js',fs.readFileSync(__dirname+'/i18n.js','utf8').replace(/\blocalStorage\b/g,'YSS'));
let tot=0;for(const f of fs.readdirSync(O,{recursive:true})){const st=fs.statSync(O+f);if(st.isFile()){tot+=st.size;if(st.size>512*1024)console.log('  katta:',f,(st.size/1048576).toFixed(1)+'MB')}}
console.log('youtube/ tayyor:',(tot/1048576).toFixed(1)+' MB');
