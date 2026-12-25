"use strict";
const $=s=>document.querySelector(s), app=$("#app"), wrap=$("#stagewrap");
const el=(tag,props={},...kids)=>{const n=document.createElement(tag);for(const[k,v]of Object.entries(props)){if(k==="class")n.className=v;else if(k.startsWith("on"))n.addEventListener(k.slice(2),v);else if(k in n&&k!=="list")n[k]=v;else n.setAttribute(k,v)}n.append(...kids.flat().filter(x=>x!=null&&x!==false));return n};
const btn=(t,fn,c="",dis=false)=>el("button",{type:"button",class:c,onclick:fn,disabled:dis},t);
// 要按兩次才算數的按鈕：按第一次，字先換成確認的話
const twice=(t,sure,fn)=>{let on=false;const b=btn(t,()=>{if(on)return fn();on=true;b.textContent=sure;setTimeout(()=>{on=false;b.textContent=t},4000)},"line");return b};
// 同一個網址底下還有別的 App，存檔名稱加前綴才不會互相蓋掉；自己電腦上舊版存的（沒有前綴）照樣讀得到
const LOCAL=/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem("jgw-"+k)??(LOCAL?localStorage.getItem(k):null))??d}catch{return d}};
const save=(k,v)=>{try{localStorage.setItem("jgw-"+k,JSON.stringify(v))}catch{toast("這個瀏覽器不讓我存檔，關掉後設定會消失")}};
const TOUCH=matchMedia("(pointer:coarse)").matches; // 手機、平板
const UA=navigator.userAgent, IOS=/iP(hone|ad|od)/.test(UA)||/Mac/.test(UA)&&navigator.maxTouchPoints>1, INAPP=/\bLine\/|FBAN|FBAV|Instagram|Barcelona|MicroMessenger/i.test(UA); // INAPP：在 LINE、FB、IG、脆裡面打開
const APP=matchMedia("(display-mode: standalone)").matches||navigator.standalone===true; // 已經裝成 App
document.documentElement.classList.toggle("ios",IOS);
const OPEN="https://ykhlll-oss.github.io/cny-song-game/anime/?openExternalBrowser=1"; // 後面那段讓 LINE 改用 Safari 或 Chrome 打開
const START=location.hash; // 首頁會把網址後面的 #help 清掉，先記著
const VER=document.currentScript?.src.match(/v=(\d+)/)?.[1]; // 版本號只寫在 index.html 的 ?v= 和 version.txt
const kbd=t=>el("span",{class:"kbd"},"（"+t+"）"); // 鍵盤提示，手機上不顯示
const num=(v,d,lo,hi)=>Number.isFinite(v)?Math.min(hi,Math.max(lo,v)):d;
// next 是停歌後要接唱的句子，只記字數和唱完的秒數，不記歌詞。「7@91.2 5_4@95」是一句七個字唱到 91.2 秒，再一句五個字、空一下、四個字唱到 95 秒；w 是一個英文單字。沒有秒數也可以
const NEXT=/^[\dw_]+(@[\d.]+)?( [\dw_]+(@[\d.]+)?)*$/;
const phrases=s=>s.next?s.next.split(" ").map(t=>{const[p,at]=t.split("@"),cells=p.match(/\d+|w|_/g).flatMap(k=>k==="w"?["w"]:k==="_"?["gap"]:Array(Math.min(30,+k)).fill("c"));return{cells,n:cells.filter(k=>k!=="gap").length,at:at?+at:null}}).filter(l=>l.n):[];
// h 是提示字：每句的第一個字，空格分開，· 是沒有記。只記第一個字，不記歌詞。回傳 {第幾顆星星: 字}
const hints=(s,g)=>{const w=(s.h||"").split(" "),out={};let k=0;g.forEach((l,i)=>{if(w[i]&&w[i]!=="·")out[k]=w[i];k+=l.n});return out};
// 難度：至少要接幾個字。每高一級至少多接一句；一句一句加，不會停在半句
const LEVELS=[["簡單",4,"接 1 句","下忍"],["中級",10,"接 2 句","中忍"],["困難",18,"接 3、4 句","上忍"]];
const goal=(s,level)=>{const all=phrases(s);let k=0,sum=0;for(const[,least]of LEVELS.slice(0,level+1))if(k<all.length)do sum+=all[k++].n;while(k<all.length&&sum<least);return all.slice(0,k)};
const ends=g=>g.flatMap(l=>Array(l.n).fill(l.at??1e9)); // 每個字所在的那一句唱到幾秒
const total=g=>g.reduce((t,l)=>t+l.n,0);
// beat 是每個字唱出來的時間：和前一個字差幾個 0.05 秒，第一個字從停歌的地方算起。一個符號一個字（0-9a-zA-Z 是 0 到 61），前面有 + 就再加 62
const B62="0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
const beats=s=>{let t=0,add=0;const out=[];for(const c of s.beat||""){if(c==="+"){add+=62;continue}t+=add+B62.indexOf(c);add=0;out.push(s.cut+t/20)}return out};
// 沒有 beat 的歌用估的：一句裡的字平均分，停頓多留 1.2 個字，最後一個字拉長（比例是拿有 beat 的 127 首調出來的）
const times=(s,g,cut)=>{const b=beats(s),out=[];if(b.length>=total(g)&&Math.abs(cut-s.cut)<.6)return b;let from=cut;for(const l of g){if(l.at==null)break;const u=(l.at-from)/(l.n+2+1.2*(l.cells.length-l.n));let t=from+u*.4;for(const k of l.cells){if(k==="gap")t+=1.2*u;else{out.push(t);t+=u}}from=l.at}return out};
// 一首歌的完整欄位；舊歌單或匯入檔缺的補預設值
const clean=s=>({v:2,id:s.yt,cat:s.cat,title:s.title,artist:s.artist,yt:s.yt,start:s.start,cut:s.cut,cc:s.cc==="off"?"off":"auto",...(s.mine!=null&&{mine:+!!s.mine}),
 zoom:num(s.zoom,1,1,3),x:num(s.x,.5,0,1),y:num(s.y,.5,0,1),ar:num(s.ar,null,.4,3),
 hide:Array.isArray(s.hide)&&s.hide.length===2&&s.hide.every(Number.isFinite)&&s.hide[0]<s.hide[1]?s.hide.map(v=>num(v,0,0,1)):null,hideAt:num(s.hideAt,0,0,1e5),next:typeof s.next==="string"&&NEXT.test(s.next)?s.next:"",beat:typeof s.beat==="string"&&/^[\w+]*$/.test(s.beat)?s.beat:"",h:typeof s.h==="string"?s.h.slice(0,120):"",noad:+!!s.noad});
// 第一版存的歌沒有 v：內建的換成有繁體字幕的新影片，自己加的、改過名字的、刪掉的都照舊
const upgrade=a=>{const seen=new Set();return a.map(s=>{const i=s.v?-1:V1_SONGS.findIndex(x=>x[0]===s.yt),d=DEFAULT_SONGS[i];if(!d)return clean(s);
 const mine=s.yt===d.yt&&s.cut!==+V1_SONGS[i][1];return clean({...d,cat:s.cat,title:s.title,artist:s.artist,...(mine&&{start:s.start,cut:s.cut,hide:null})})}).filter(s=>!seen.has(s.yt)&&seen.add(s.yt))};
const MINE="自己加的歌";
const DEF=DEFAULT_SONGS.map(clean), name=s=>s.title+"／"+s.artist, twin=s=>DEF.find(d=>d.yt===s.yt)||DEF.find(d=>name(d)===name(s));
// 存檔裡 mine:1 是自己加的或改過的歌，照存的用；其他的一律換成網站上最新的內建版本。更早的存檔沒有 mine，和內建不同的就當成改過
const VIEW=["yt","title","artist","start","cut","cc","zoom","x","y","hideAt","hide"], same=(a,b)=>VIEW.every(k=>JSON.stringify(a[k])===JSON.stringify(b[k]));
const settle=a=>{const has=new Set();return upgrade(a).map(s=>{const d=twin(s);if(d&&s.cat==="千禧年代")s={...s,cat:d.cat};if(s.mine===1&&d&&s.yt===d.yt&&Math.abs(s.cut-d.cut)<.05&&(!s.next||s.next===d.next))s={...s,next:d.next,beat:d.beat,h:d.h};if(d&&s.yt===d.yt)s={...s,noad:d.noad};return s.mine===1?s:d?(s.mine===0||same(s,d)?{...d}:{...s,mine:1}):s.mine===0?null:{...s,mine:1}}).filter(s=>s&&!has.has(s.yt)&&has.add(s.yt))};
const saved=load("songs",null), stored=Array.isArray(saved)&&saved.length>0;
const builtin=()=>DEF.map(d=>({...d})); // 複製一份，改歌單時不會動到內建的
let songs=stored?settle(saved):builtin();
if(stored){const known=load("known",null)??DEF.slice(0,33).map(name);songs.push(...builtin().filter(d=>!known.includes(name(d))&&!songs.some(s=>s.yt===d.yt||name(s)===name(d))))} // 補上存檔之後才新增的內建歌
const keepSongs=()=>{save("songs",songs.map(s=>({mine:0,...s})));save("known",DEF.map(name))};
let cfg=Object.assign({mode:"team",teams:["海賊隊","忍者隊"],rounds:5,secs:15,level:1,prize:3000},load("cfg",{})); // prize：今天最多發多少紅包，0 是不發錢；per：唱對一題拿多少，own：per 是自己填的
if(!LEVELS[cfg.level])cfg.level=1;
let G=null,keys={},timers=[],run=0;
const cats=()=>[...new Set([...DEFAULT_CATS,...songs.map(s=>s.cat)])].filter(c=>songs.some(s=>s.cat===c));
var tt;function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("on");clearTimeout(tt);tt=setTimeout(()=>t.classList.remove("on"),4000)}
function screen(...k){clear();wrap.hidden=true;$("#cover")?.remove();keys={};dirty=false;app.replaceChildren(...k);if(!$(".home"))enter();scrollTo(0,0)}
function clear(){run++;timers.forEach(clearInterval);timers=[];if(P.ready)try{P.yt.pauseVideo()}catch{}}
// 每個畫面左上角都有「‹ 首頁」，手機的返回鍵也會回首頁。玩到一半離開，這一局會留著，首頁可以接著玩
let deep=false,popping=false,dirty=false,kept=load("game",null); // dirty：編輯畫面有還沒儲存的內容
const enter=()=>{if(!deep&&!popping){deep=true;history.pushState(null,"")}};
const stay=()=>dirty&&(dirty=false,toast("還沒按「儲存」。再按一次就放棄，直接離開"),true);
function leave(){playing=false;awake();if(G&&G.mode!=="demo"){keep();toast("先幫你下錨，按「繼續航海」就能接著玩")}G=null;home()}
function goHome(){if(stay())return;if(deep){deep=false;popping=true;history.back()}leave()}
addEventListener("popstate",()=>{if(popping){popping=false;if(!$(".home"))enter()}else if(deep){deep=false;if(stay())enter();else leave()}});
const homeBtn=()=>btn("‹ 首頁",goHome,"line homebtn"), topbar=(t,...r)=>el("div",{class:"top"},homeBtn(),el("h2",{},t),...r);
const keep=()=>{if(G&&G.mode!=="demo"){kept={...G,used:[...G.used],teams:G.teams.map(t=>({...t,cards:t.cards.map(c=>c.id)}))};save("game",kept)}};
const drop=()=>{kept=null;save("game",null)};
const restore=()=>Array.isArray(kept?.teams)&&kept.teams.length&&(kept.per||kept.pay)?{...kept,per:kept.per??(kept.total?lucky(kept.total/kept.rounds/kept.teams.length):100),used:new Set(kept.used),teams:kept.teams.map(t=>({...t,cards:t.cards.map(id=>songs.find(s=>s.id===id)).filter(Boolean),help:{...HELP,...t.help}}))}:null;
// 音效
// 音效：全部用瀏覽器現場合成，沒有音檔。音量壓得比歌小，歌在播的時候也不搶
let AC,OUT;
const audio=()=>{AC??=new AudioContext();if(!OUT){OUT=AC.createGain();OUT.connect(AC.destination)}if(AC.state!=="running")AC.resume();return AC.currentTime+.015};
const tone=(t,f,d,{to,v=.18,type="sine",a=.005}={})=>{const o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+d);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(.0008,t+d);o.connect(g).connect(OUT);o.start(t);o.stop(t+d+.02)};
let HISS;const hiss=(t,d,{f=1200,to,q=1,v=.2,type="bandpass",a=.01}={})=>{if(!HISS){HISS=AC.createBuffer(1,AC.sampleRate,AC.sampleRate);const b=HISS.getChannelData(0);for(let i=0;i<b.length;i++)b[i]=Math.random()*2-1}
 const s=AC.createBufferSource(),g=AC.createGain(),k=AC.createBiquadFilter();s.buffer=HISS;s.loop=true;k.type=type;k.Q.value=q;k.frequency.setValueAtTime(f,t);if(to)k.frequency.exponentialRampToValueAtTime(to,t+d);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(.0008,t+d);s.connect(k).connect(g).connect(OUT);s.start(t);s.stop(t+d+.02)};
const SCALE=[0,2,4,7,9], key=(n,base=784)=>base*2**((SCALE[n%5]+12*Math.floor(n/5))/12); // 五聲音階，怎麼按都好聽
const bell=(t,f,v=.1)=>{tone(t,f,.38,{v});tone(t,f*2.76,.13,{v:v*.45});tone(t,f*.5,.09,{v:v*.5,type:"triangle"})}; // 鐵琴
const drum=(t,v=.5,f=150)=>{tone(t,f,.42,{to:46,v});hiss(t,.07,{f:900,v:v*.35,type:"lowpass"})}; // 太鼓
const brass=(t,f,d,v=.07)=>{for(const k of[.995,1.005])tone(t,f*k,d,{type:"sawtooth",v,a:.02});tone(t,f*2,d*.7,{type:"triangle",v:v*.7,a:.02})};
// 羊和貓：鋸齒波加上人聲的共鳴。[起音, 收音, 秒數, 抖幾下, 共鳴從哪裡到哪裡]
const cry=(t,[f,to,d,wob,k1,k2])=>{const o=AC.createOscillator(),g=AC.createGain(),k=AC.createBiquadFilter();o.type="sawtooth";o.frequency.setValueAtTime(f,t);o.frequency.linearRampToValueAtTime(wob?f:f*1.35,t+d*.35);o.frequency.linearRampToValueAtTime(to,t+d);k.type="bandpass";k.Q.value=1.6;k.frequency.setValueAtTime(k1,t);k.frequency.linearRampToValueAtTime(k2,t+d);
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.2,t+.05);g.gain.setValueAtTime(.2,t+d*.6);g.gain.linearRampToValueAtTime(0,t+d);if(wob){const l=AC.createOscillator(),h=AC.createGain();l.frequency.value=wob;h.gain.value=.09;l.connect(h).connect(g.gain);l.start(t);l.stop(t+d)}o.connect(k).connect(g).connect(OUT);o.start(t);o.stop(t+d+.02)};
const SFX={
 tap:t=>tone(t,520,.09,{to:980,v:.13}), // 啵
 pick:t=>{bell(t,key(2),.12);bell(t+.08,key(4),.12)},
 deal:t=>{for(let i=0;i<5;i++)tone(t+i*.055,420+i*90,.08,{to:800+i*120,v:.09})}, // 小島一座座冒出來
 sail:t=>{hiss(t,1.05,{f:350,to:1500,q:.8,v:.22,a:.35});drum(t,.3);drum(t+.24,.22,180);drum(t+.48,.34);bell(t+.98,key(5),.1)}, // 開船
 chest:t=>{hiss(t,.12,{f:500,v:.2});tone(t,190,.16,{to:330,v:.12,type:"triangle"});for(let i=0;i<7;i++)bell(t+.13+i*.055,key(i+1),.09)}, // 寶箱打開
 go:t=>{drum(t,.55);drum(t+.17,.4,190);drum(t+.34,.6);brass(t+.34,392,.18);brass(t+.52,523,.5)}, // 出航
 stop:t=>{drum(t,.6);hiss(t,.35,{f:5200,to:2200,q:.5,v:.12});brass(t+.05,659,.14,.05);brass(t+.2,880,.34,.05)}, // 歌停了，換你
 star:(t,i)=>{bell(t,key(i%8+1),.085);hiss(t,.05,{f:6500,q:2,v:.05})}, // 翻開一顆星星：叮
 row:t=>{for(let i=0;i<6;i++)bell(t+i*.045,key(i+4),.07)}, // 整排翻完
 tick:t=>{tone(t,1500,.05,{v:.16,type:"square"});tone(t,820,.07,{v:.14})}, // 拍子木
 late:t=>{drum(t,.55,120);tone(t,220,.5,{to:110,v:.14,type:"triangle"})},
 peek:t=>{hiss(t,.28,{f:900,to:6000,q:2,v:.16,a:.08});tone(t+.1,1200,.25,{to:2400,v:.06})}, // 咻
 clone:t=>{for(let i=0;i<4;i++){hiss(t+i*.09,.16,{f:700,to:260,v:.2,type:"lowpass"});tone(t+i*.09,300+i*110,.12,{to:620+i*160,v:.1})}}, // 分身：噗噗噗
 again:t=>{for(let i=0;i<6;i++)tone(t+i*.05,1300-i*150,.07,{to:900-i*110,v:.09,type:"triangle"})}, // 倒帶
 win:t=>{drum(t,.65);[[0,523],[.13,659],[.26,784],[.39,1047]].forEach(([d,f])=>brass(t+d,f,d>.3?.75:.16,.08));drum(t+.39,.7);hiss(t+.39,.9,{f:7000,q:.4,v:.12});for(let i=0;i<14;i++)bell(t+.55+i*.07+Math.random()*.03,key(4+Math.floor(Math.random()*7)),.05)}, // 開寶箱、掉金幣
 lose:t=>{[392,370,349].forEach((f,i)=>brass(t+i*.24,f,.2,.06));tone(t+.72,330,.8,{to:196,v:.13,type:"sawtooth",a:.03});hiss(t+.72,.4,{f:900,to:220,v:.22,type:"lowpass"})}, // 噗，煙霧
 end:t=>{SFX.go(t);[523,659,784,1047,1319].forEach((f,i)=>brass(t+.95+i*.15,f,i>3?.9:.16,.075));SFX.row(t+1.8)},
 c:t=>cry(t,[430,335,.62,16,1150,1000]), // 咩
 n:t=>cry(t,[560,420,.55,0,800,1900])}; // 喵
const sfx=(k,...a)=>{if(cfg.mute)return;try{SFX[k](audio(),...a)}catch{}};
// 每個按鈕都啵一聲，自己有聲音的除外
document.addEventListener("click",e=>{const b=e.target.closest?.("button,a.btn");if(b&&!b.dataset.own)sfx("tap")},true);
// 玩的時候別讓手機自己關螢幕
let lock=null,playing=false;
const awake=async()=>{try{if(playing&&!document.hidden)lock=await navigator.wakeLock?.request("screen");else await lock?.release()}catch{}};
document.addEventListener("visibilitychange",awake);
addEventListener("scroll",()=>document.body.classList.toggle("sc",scrollY>8),{passive:true});
// YouTube 播放器
const P={ready:false,yt:null,err:null,failed:false,cur:null,cc:"off",ccOn:false,ccAt:0,auto:false}; // auto：手機上已經有一首歌不用點就自己開始
function boot(){window.onYouTubeIframeAPIReady=()=>{P.yt=new YT.Player("yt",{width:"100%",height:"100%",playerVars:{controls:0,disablekb:1,fs:0,rel:0,playsinline:1,iv_load_policy:3,hl:"zh-TW",cc_lang_pref:"zh-Hant",origin:location.origin},events:{onReady:()=>{P.ready=true;P.onready?.()},onApiChange:()=>captions(),onError:e=>{P.cur=null;P.err?.(e.data)}}})};
const s=el("script",{src:"https://www.youtube.com/iframe_api"});s.onerror=()=>{P.failed=true;toast("連不上 YouTube，請檢查網路後重新整理")};document.head.append(s)}
// 字幕一律繁體中文：影片附繁體字幕就用大字打開，只有簡體就請 YouTube 轉成繁體，其他語言（日文、英文…）一律關掉
function captions(force){if(!P.ready||!force&&Date.now()-P.ccAt<250)return;P.ccAt=Date.now();let list=[];try{list=P.yt.getOption("captions","tracklist")||[]}catch{}
 const zh=P.cc==="off"?[]:list.filter(t=>/^zh/i.test(t.languageCode)&&t.kind!=="asr"),tw=zh.find(t=>/^zh-(hant|tw|hk|mo)/i.test(t.languageCode)),t=tw||zh[0];
 try{P.yt.setOption("captions","track",t?{languageCode:t.languageCode,...(!tw&&{translationLanguage:{languageCode:"zh-Hant",languageName:"中文（繁體字）"}})}:{});if(t)P.yt.setOption("captions","fontSize",3)}catch{}
 if(P.ccOn!==!!t){P.ccOn=!!t;place()}}
// 影片畫面：依設定放大並對準字幕。BAR 是上下多留的黑邊，YouTube 的標題和按鈕會落在黑邊裡，剛好被裁掉
const BAR=72,hider=$("#hide");let view={};
function place(){const s=$("#slot"),c=$("#cover");if(!s)return;arrange();if(wrap.hidden&&!c)return;
 const r=s.getBoundingClientRect(),W=r.width,H=r.height;for(const n of[wrap,c])if(n)Object.assign(n.style,{left:r.left+scrollX+"px",top:r.top+scrollY+"px",width:W+"px",height:H+"px"});
 const plain=P.ad||!view.yt,ar=!plain&&view.ar||16/9,w=(plain?1:view.zoom||1)*Math.min(W,H*ar),h=w/ar,at=(S,V,c)=>V<=S?(S-V)/2:Math.min(0,Math.max(S-V,S/2-c*V)),
  x=at(W,w,view.x??.5),y=at(H,h,view.y??.5),b=!plain&&view.ar&&!P.ccOn?BAR:0,f=$("#yt");
 if(f)Object.assign(f.style,{left:x+"px",top:y-b+"px",width:w+"px",height:h+2*b+"px"});
 if(view.hide){const[a,z]=view.hide;Object.assign(hider.style,{top:y+a*h+"px",height:(z-a)*h+"px",fontSize:Math.min((z-a)*h*.5,H*.12)+"px"})}}
addEventListener("resize",place);
const show=s=>{view=s;hider.hidden=true;place()};
function cover(...k){$("#cover")?.remove();if(k.length)document.body.append(el("div",{id:"cover"},...k));place()}
// 主角站上來：左邊人物、右邊講話。平板和電腦的主角本來就在旁邊，畫面裡只放字
const duet=(k,...t)=>el("div",{class:"duet"},hero(k),el("div",{},...t));
// 要接唱的星星：一排一句，一顆一個字，英文單字用長的。句子裡的停頓留一點空，太長的一段先從中間分好，放不下時才從那裡換行
const grid=g=>el("div",{class:"cells",role:"img","aria-label":g.map(l=>l.n+" 個字").join("，")},g.map(l=>{const parts=[[]];for(const k of l.cells)k==="gap"?parts.push([]):parts.at(-1).push(k);
 return el("div",{},parts.filter(a=>a.length).map(a=>{const m=a.length>6?Math.ceil(a.length/2):a.length;return el("span",{},[a.slice(0,m),a.slice(m)].filter(h=>h.length).map(h=>el("span",{},h.map(k=>el("i",{class:k})))))}))}));
// 排位置：手機直拿時，影片和按鈕佔掉的剩下來給星星，還有空位才讓主角站在下面。橫的和電視上主角有自己的位子
const FLAT=matchMedia("(max-height:520px) and (orientation:landscape)"), WIDE=matchMedia("(min-width:760px) and (min-height:521px) and (min-aspect-ratio:1/1)");
function arrange(){const g=$(".soup .cells"),st=$(".stage"),h=q=>$(q)?.offsetHeight||0;if(!st)return;const extra=g?h(".soup")-g.offsetHeight:h(".soup");
 if(WIDE.matches){st.classList.remove("nopal");return g&&fit(g,Math.max(80,innerHeight*.27-extra))}
 if(FLAT.matches)return g&&fit(g,st.clientHeight-h(".bar")-h(".ctl")-26-extra);
 const tv=$(".tv"),duet=!!$("#cover .duet"),key=[st.clientHeight,innerWidth,h(".bar"),h(".ctl"),h("#tip"),extra,duet].join();if(st.key===key&&st.cells===g)return;st.key=key;st.cells=g;st.style.removeProperty("--tvw");const w=tv.offsetWidth;
 // 矮的手機：星星太小就把影片縮一點，讓出位置
 for(let cut=0;;cut+=8){if(cut)st.style.setProperty("--tvw",w-cut*16/9+"px");const free=st.clientHeight-h(".bar")-tv.offsetHeight-h(".ctl")-62-extra,need=g?g.children.length*46:0,pal=!duet&&free-need>=100;st.classList.toggle("nopal",!pal);if(g)fit(g,Math.max(36,pal?free-Math.max(96,Math.min(200,(free-need)*.6)):free+12));
  if(!g||cut>=72||tv.offsetWidth<w*.75||parseFloat(g.style.getPropertyValue("--s"))>=21){if(pal)$(".pal").style.setProperty("--pw",Math.round(Math.min(270,$(".pal").clientHeight)*.89)+"px");return}}}
// 星星盡量大：先試一句排一列，太小才讓長的句子換行。只量排版的寬度，翻面放大的動畫不算
function fit(g,room){const key=[room|0,g.clientWidth,innerWidth].join();if(g.key===key)return;g.key=key;const W=g.clientWidth+1,pad=()=>.44*parseFloat(g.style.getPropertyValue("--s"));
 const ok=w=>g.offsetHeight<=room&&[...g.children].every(d=>w?[...d.querySelectorAll("span>span")].every(n=>n.offsetWidth+pad()<=W):d.lastChild.offsetLeft+d.lastChild.offsetWidth-d.firstChild.offsetLeft+pad()<=W);
 const best=w=>{g.classList.toggle("wrap",w);let a=13,b=58;while(a<b){const m=Math.ceil((a+b)/2);g.style.setProperty("--s",m+"px");ok(w)?a=m:b=m-1}return a};
 const two=best(true),one=best(false),use=one<30&&two>one*1.2;g.classList.toggle("wrap",use);g.style.setProperty("--s",(use?two:one)+"px")}
document.fonts?.ready.then(()=>{const g=$(".soup .cells");if(g)g.key="";const t=$(".stage");if(t)t.key="";place()});
const tip=t=>{const n=$("#tip");if(n){n.textContent=t;n.hidden=!t;place()}else if(t)toast(t)};
// 從 from 播到 to。歌遲遲沒動（廣告、網路慢、iPhone 要親手點影片才准出聲）就把播放器整個露出來給人點，動了再收回
function playFrom(s,from,to,done,tick,vol=100){const bare=on=>{if(on!==P.ad)P.wait?.(on);P.ad=on;wrap.classList.toggle("touch",on)};
 wrap.hidden=false;bare(false);tip("");show(s);const my=run;let seen=0,last=-1;
 const start=()=>{if(my!==run)return;P.cc=s.cc||"auto";P.yt.setVolume(vol);const again=P.cur===s.yt&&[1,2,3].includes(P.yt.getPlayerState?.());
  if(again){P.yt.seekTo(from,true);P.yt.playVideo()}else{P.cur=s.yt;P.yt.loadVideoById({videoId:s.yt,startSeconds:from})}
  let moved=Date.now();const iv=setInterval(()=>{const c=P.yt.getCurrentTime?.()||0,st=P.yt.getPlayerState?.(),now=Date.now();
   const on=st===1&&(seen||c>=from-1.5&&c<from+4);
   if(on&&last>=0&&c>last){moved=now;if(!seen){seen=now;if(!P.ad&&!again)P.auto=true;captions(true)}if(P.ad){bare(false);tip("")}}
   last=on?c:-1;
   const first=TOUCH&&!P.auto;
   if(!P.ad&&st!==0&&now-moved>2800&&(!seen||st!==2||$("#tip"))){bare(true);cover();tip(seen?"歌停住了，點一下影片繼續":first?"手機要先點一下影片，歌才會開始":"廣告播完，歌就開始。有「略過」就按，沒畫面就點一下影片");place()}
   if(!seen)return;if(seen>1&&now-seen>1500){seen=1;captions(true)}
   tick?.(c);if((to!=null&&c>=to)||st===0){clearInterval(iv);done?.(c)}},50);timers.push(iv)};
 P.ready?start():P.onready=start}
const stopAll=()=>{timers.forEach(clearInterval);timers=[];if(P.ready)P.yt.pauseVideo()};
// 主角：小羊船長（c）和黑貓忍者（n）。一張圖排好一格一格的動作，照時間換格子。[幾格, 每格幾毫秒]，每排四格
const MOVES={sing:[8,105],wait:[8,150],win:[8,80],nervous:[4,85],lose:[6,170]}, NAMES={c:"小羊船長",n:"黑貓忍者"};
const act=(n,k)=>{if(!n||n.dataset.m===k)return;n.dataset.m=k;n.style.backgroundImage=`url(img/${n.dataset.w}-${k}.webp)`;n.style.backgroundSize="400% "+Math.ceil(MOVES[k][0]/4)*100+"%"};
setInterval(()=>{for(const n of document.querySelectorAll(".who1")){const[f,ms]=MOVES[n.dataset.m],i=Math.floor(performance.now()/ms)%f,r=Math.ceil(f/4);n.style.backgroundPosition=(i%4)/3*100+"% "+(r>1?Math.floor(i/4)/(r-1)*100:0)+"%"}},40);
const pic=(k,c="",alt="")=>el("img",{class:c,src:"img/"+k+".webp",alt,draggable:false});
const kind=(i=G?G.turn%G.teams.length:0)=>i%2?"n":"c"; // 單數隊是海賊、雙數隊是忍者
const hero=(k,w=kind())=>{const s=el("div",{class:"who1",role:"img","aria-label":NAMES[w]});s.dataset.w=w;act(s,k);return el("div",{class:"hero"},s)};
const hop=n=>{n.classList.remove("pop");void n.offsetWidth;n.classList.add("pop")};
const mood=(k,t)=>{for(const n of document.querySelectorAll(".who1"))act(n,k);const b=$(".pal .say");if(b&&t&&b.textContent!==t){b.textContent=t;hop(b)}};
for(const k of["c-wait","n-wait","n-sing","c-nervous","n-nervous","c-win","n-win","chestopen","staron","bg-cut","bg-win","bg-lose"])setTimeout(()=>{new Image().src="img/"+k+".webp"},2500); // 先載好，換動作才不會閃
// 掉金幣：大部分在字的後面，只有靠兩邊的幾個在前面，免得蓋住臉和字
const fx=(c,...k)=>{const n=el("div",{class:"fx "+c},...k);$("#app").append(n);return n};
const rain=n=>{const back=fx("back"),front=fx("");for(let i=0;i<n;i++){const near=i%4===0,c=pic(i%5?"coin":"staron","coin"),w=near?50+Math.random()*20:26+Math.random()*24,x=near?(Math.random()<.5?Math.random()*10-4:84+Math.random()*10):Math.random()*94;
 c.style.cssText=`left:${x}%;width:${w}px;animation-duration:${near?1.3+Math.random():2+Math.random()*1.8}s;animation-delay:${Math.random()*1.3}s;--r:${360+Math.random()*1300|0}deg;--z:${Math.random()*240-120|0}deg`;c.addEventListener("animationend",()=>c.remove());(near?front:back).append(c)}};
// 漫畫的集中線
const lines=(c="")=>fx("back "+c);
// 首頁。TWINKLE：海面和天空一閃一閃的光 [左 %, 上 %, 大小, 延遲]
const TWINKLE=[[8,57,20,0],[90,55,26,1.1],[78,60,16,.5],[16,66,24,1.7],[93,68,18,2.1],[4,77,16,.8],[84,79,22,1.4],[70,13,18,1.9],[24,17,14,.3],[92,33,16,1.2]];
const LINES=[["c","今年的接歌王，就是我啦！"],["n","我只是路過，順便贏一下。"],["c","出發！船裡還有貢丸可以吃！"],["n","歌詞？我用眼角就記住了。"],["c","唱對就有紅包喔，咩～"],["n","安靜，我在練發聲…喵。"],["c","這艘船晚上可以煮火鍋！"],["n","忍者不緊張，只是手有點抖。"]];
function home(){const g=restore();if(location.hash)history.replaceState(null,"",location.pathname+location.search);
 const say=el("div",{class:"say down pop c"},LINES[0][1]),ship=el("div",{class:"ship"},pic("hero","","小羊船長和黑貓忍者站在火鍋船上"));let n=0;
 ship.onclick=e=>{const r=ship.getBoundingClientRect(),w=(e.clientX-r.left)/r.width>.5?"n":"c",a=LINES.filter(l=>l[0]===w);n++;const l=a[n%a.length];say.textContent=l[1];say.className="say down pop "+w;hop(say);sfx(w);ship.classList.remove("boing");void ship.offsetWidth;ship.classList.add("boing")};
 const mode=(k,c,p,a,b)=>el("button",{type:"button",class:"mode "+c,onclick:()=>{cfg.mode=k;setup()}},pic(p),el("b",{},a),el("small",{},b)), sound=()=>"音效："+(cfg.mute?"關":"開"), mute=btn(sound(),()=>{cfg.mute=cfg.mute?0:1;save("cfg",cfg);mute.textContent=sound();sfx("pick")},"line");
 screen(el("section",{class:"home"},el("div",{class:"sky"},pic("cloud","c1"),pic("cloud","c2"),...TWINKLE.map(([x,y,z,d])=>el("i",{class:"tw",style:`left:${x}%;top:${y}%;--s:${z}px;--d:-${d}s`}))),pic("title","title","圍爐接歌王"),el("div",{class:"deck"},say,ship,el("div",{class:"wave w1"}),el("div",{class:"wave w2"}),pic("vs","vs","海賊 VS 忍者")),
  el("div",{class:"modes"},g&&btn("繼續航海",()=>resume(g),"yes big full"),mode("team","go","shuriken","分隊對抗","輪流唱，搶紅包"),mode("ladder","red","chest","尋寶十關","一隊挑戰十關")),
  el("div",{class:"more"},btn("試唱一首",()=>demo(),"line"),btn("怎麼玩",()=>help(),"line"),btn("歌單",()=>list(),"line"),mute,TOUCH&&!APP&&btn("裝成 App",()=>help(),"line"),btn("酒吧版",()=>{location.href="../"},"line"),btn("圍爐版",()=>{location.href="../hotpot/"},"line"),document.fullscreenEnabled&&!TOUCH&&btn("全螢幕",()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen(),"line"))));fresh()}
// 網站有新版就自動換上；玩到一半、正在改歌時不打擾
let looked=0;
async function fresh(){if(LOCAL||!VER||playing||$(".edit")||Date.now()-looked<6e4)return;looked=Date.now();
 try{const v=(await(await fetch("version.txt?t="+looked,{cache:"no-store"})).text()).trim();
  if(/^\d+$/.test(v)&&v!==VER&&sessionStorage.getItem("jgw-tried")!==v&&!playing&&!$(".edit")){sessionStorage.setItem("jgw-tried",v);location.replace("./?v="+v+location.hash)}}catch{}}
document.addEventListener("visibilitychange",()=>{if(!document.hidden)fresh()});
// 紅包：唱對一題就拿固定的金額，沒唱對不發。金額只挑好包又吉利的數字，不要有 4
const sum=a=>a.reduce((t,v)=>t+v,0);
const LUCKY=[1,2,5,10,20,30,50,60,80,100,120,150,160,180,200,250,300,360,500,600,800,1000,1200,1500,1600,1800,2000,2500,3000,3600,5000,6000,8000,10000,12000,15000,16000,18000,20000,30000,50000,60000,80000,1e5];
const lucky=v=>LUCKY.findLast(x=>x<=v)||0, MOST=20; // MOST：一隊最多唱幾首
// 照總額和隊數，把一題多少和每隊幾首配好，全部唱對也不會超過總額。自己填金額的，就從金額算能唱幾首
function plan(){const solo=cfg.mode==="ladder",k=solo?1:cfg.teams.length,T=cfg.prize;let n=solo?10:cfg.rounds,per=100;
 if(T>0){if(cfg.own&&!solo){per=Math.min(cfg.own,Math.floor(T/k));n=Math.max(1,Math.min(MOST,Math.floor(T/per/k)))}else per=lucky(T/k/n)||Math.floor(T/k/n)}
 return{solo,k,n,per,all:n*k,most:per*n*k}}
const PRIZES=[0,2000,3000,6000,10000,20000];
// 開局：出航準備
function setup(){const t=el("section"),num=e=>+e.target.value.replace(/\D/g,"");const draw=()=>{const{solo,k,n,per,all,most}=plan(),T=cfg.prize,set=v=>{cfg.prize=Math.min(999999,Math.max(0,v||0));draw()},step=T<1000?100:T<5000?500:1000;
 const opt=(on,fn,...x)=>el("button",{type:"button",class:"opt","aria-pressed":String(on),onclick:()=>{fn();draw()}},...x), q=(a,b)=>el("div",{class:"q"},a,b&&el("small",{},b)), chip=(on,label,fn)=>el("button",{type:"button","aria-pressed":String(on),onclick:()=>{fn();draw()}},label);
 const box=(v,label,fn)=>el("input",{type:"text",inputMode:"numeric",value:v===""?"":v.toLocaleString(),placeholder:"金額","aria-label":label,onfocus:e=>e.target.select(),onkeydown:e=>e.key==="Enter"&&e.target.blur(),onchange:e=>fn(num(e))});
 const each=r=>lucky(T/k/r), pays=[10,5,3].filter((r,i,a)=>each(r)&&a.findIndex(x=>each(x)===each(r))===i);
 t.replaceChildren(topbar("出航準備"),el("div",{class:"slip"},
  q("今天準備發多少紅包？"),el("div",{class:"money"},btn("−",()=>set(T-step)),el("label",{},box(T,"紅包總額",set),T?"元":"不發錢，只比分數"),btn("＋",()=>set(T+step),"go")),
  el("div",{class:"chips six"},PRIZES.map(v=>chip(T===v,v?v.toLocaleString():"不發錢",()=>{cfg.prize=v}))),
  T>0&&(solo?el("p",{class:"plan"},"唱對一關拿 ",el("b",{},per.toLocaleString()+" 元"),"，十關都對就拿 "+most.toLocaleString()+" 元。沒唱對的不發。"):
   [q("唱對一題拿多少？","沒唱對的不發，留著"),el("div",{class:"pick3"},pays.map(r=>opt(!cfg.own&&n===r,()=>{cfg.own=0;cfg.rounds=r},el("b",{},each(r).toLocaleString()+" 元"),el("small",{},"每隊唱 "+r+" 首")))),
    el("label",{class:"own"},"自己填",box(cfg.own?per:"","唱對一題拿多少",v=>{cfg.own=v;draw()}),"元"),
    el("p",{class:"plan"},"每隊唱 ",el("b",{},n+" 首"),"，一共 "+all+" 題，大約 "+Math.max(5,Math.round(all*2/5)*5)+" 分鐘。全部唱對會發 ",el("b",{},most.toLocaleString()+" 元"),"。")]),
  el("hr"),q("怎麼比？"),el("div",{class:"pick2"},opt(!solo,()=>{cfg.mode="team"},pic("shuriken"),el("b",{},"海賊 VS 忍者"),el("small",{},"各隊輪流唱")),opt(solo,()=>{cfg.mode="ladder"},pic("chest"),el("b",{},"尋寶十關"),el("small",{},"一隊挑戰十關"))),
  el("hr"),q("難度","歌停下來後，要接唱幾句"),el("div",{class:"pick3"},LEVELS.map(([a,,b,c],i)=>opt(cfg.level===i,()=>{cfg.level=i},el("span",{class:"hots"},Array.from({length:i+1},()=>pic("shuriken"))),el("b",{},a),el("small",{},c),el("small",{},b)))),
  el("hr"),q(solo?"誰來挑戰？":"誰要上船？",solo?"":"2 到 6 隊"),(solo?cfg.teams.slice(0,1):cfg.teams).map((v,i)=>el("div",{class:"team"},el("input",{value:v,maxLength:10,"aria-label":"隊名 "+(i+1),oninput:e=>cfg.teams[i]=e.target.value}),!solo&&btn("移除",()=>{cfg.teams.splice(i,1);draw()},"",cfg.teams.length<=2))),
  !solo&&el("div",{class:"row",style:"margin-top:14px"},btn("加一隊",()=>{cfg.teams.push(["小孩隊","阿公阿嬤隊","姑姑隊","舅舅隊"].find(x=>!cfg.teams.includes(x))||"新隊伍");draw()},"",cfg.teams.length>=6)),
  el("hr"),!solo&&!T&&[q("每隊唱幾首？"),el("div",{class:"chips"},[3,5,8,10].map(v=>chip(cfg.rounds===v,v+" 首",()=>{cfg.rounds=v})))],
  q("想多久？"),el("div",{class:"chips"},[10,15,20,30].map(v=>chip(cfg.secs===v,v+" 秒",()=>{cfg.secs=v}))),
  adfree().length>0&&[el("hr"),q("要避開廣告嗎？","廣告是 YouTube 放的，遊戲關不掉"),el("div",{class:"chips"},chip(!cfg.noad,"全部 "+songs.length+" 首",()=>{cfg.noad=0}),chip(!!cfg.noad,"只唱沒廣告的 "+adfree().length+" 首",()=>{cfg.noad=1}))]),
  el("div",{class:"row big",style:"justify-content:center;margin:26px 0 10px"},btn("出航！",begin,"go")))};draw();screen(t)}
function begin(){cfg.teams=cfg.teams.map((t,i)=>t.trim()||"第 "+(i+1)+" 隊");save("cfg",cfg);sfx("go");playing=true;awake();
 const{solo,n,per}=plan(),names=solo?cfg.teams.slice(0,1):cfg.teams;
 G={mode:cfg.mode,rounds:n,turn:0,total:cfg.prize,per,used:new Set(),teams:names.map(name=>({name,pts:0,cards:[],help:{...HELP}}))};board()}
const resume=g=>{G=g;$("#toast").classList.remove("on");playing=true;awake();G.judged?next():board()};
// 這一題判定過就換下一位；judged 是 2 代表那是最後一題
function next(){const last=G.judged===2;G.judged=0;G.deal=null;G.turn++;last?finish():board()}
const HELP={hint:3,peek:1,replay:1,rescue:1}; // 每隊一局的求救次數
const team=()=>G.teams[G.turn%G.teams.length], dish=()=>G.turn+1, dishes=()=>G.rounds*G.teams.length;
const cash=v=>v.toLocaleString()+(G.total?" 元":" 分"), given=()=>sum(G.teams.map(t=>t.pts));
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
// 題組：每一座小島是一組歌。除了分類，還從歌名和歌手湊出特別題組
const ISLE={過年歌:"newyear",長輩金曲:"elder",台語金曲:"temple",台語對唱:"duo",九〇年代:"tape",千禧女聲:"gem",千禧男聲:"guitar",千禧天團:"volcano",近年熱歌:"phones",[MINE]:"flag"}, SPARE=["turtle","whale","mush","onsen"];
const SPECIAL=[["歌名有「愛」",/愛/],["歌名有「我」",/我/],["歌名有天氣",/[雨雪風雲霧晴虹]|太陽/],["歌名有動物",/[貓狗魚鳥蝶蟲馬牛羊虎龍豬兔鼠雞鴨燕蜂蛾]/],["歌名有數字",/[一二三四五六七八九十百千萬兩雙\d]/],["歌名有顏色",/[紅橙黃綠藍紫黑白灰青]/],["歌名有心",/心/],["歌名兩個字",/^..$/u],["歌名超過六個字",/^.{7,}$/u]];
// 今天唱哪些歌：選了「只唱沒廣告的」就只剩那些影片。有沒有廣告是影片主人和 YouTube 決定的，遊戲關不掉，只能挑
const adfree=()=>songs.filter(s=>s.noad), pool=()=>cfg.noad&&adfree().length?adfree():songs;
const fresh4=f=>pool().filter(s=>!G.used.has(s.id)&&f(s));
function themes(){const by={};for(const s of pool())by[s.artist]=(by[s.artist]||0)+1;
 const a=cats().map(c=>({name:c,isle:ISLE[c],songs:fresh4(s=>s.cat===c)})).filter(t=>t.songs.length),
  b=[...SPECIAL.map(([name,re])=>({name,songs:fresh4(s=>re.test(s.title))})),...Object.keys(by).filter(k=>k&&by[k]>=5).map(k=>({name:k+"專場",songs:fresh4(s=>s.artist===k)}))].filter(t=>t.songs.length>=3);
 return[a,b]}
function deal(){const[a,b]=themes(),q=shuffle(b).slice(0,2),p=shuffle(a).slice(0,6-q.length),all=shuffle([...p,...q]),spare=shuffle([...SPARE]);let n=0;return all.map(t=>({...t,isle:t.isle||spare[n++%4]}))}
const purse=()=>G.total&&el("div",{class:"purse"},pic("env"),"發了 "+given().toLocaleString()+" 元",el("i",{style:"--w:"+Math.min(100,given()/G.total*100)+"%"}),"還有 "+(G.total-given()).toLocaleString()+" 元");
const who=()=>el("div",{class:"who"},G.teams.map((t,i)=>el("div",{class:kind(i)+(t===team()?" on":"")},el("b",{},t.name),el("span",{},cash(t.pts)))));
const levels=()=>{const row=el("div",{class:"tabs"},LEVELS.map(([a,,,c],i)=>el("button",{type:"button","aria-pressed":String(cfg.level===i),"aria-label":a+"，"+c,onclick:()=>{cfg.level=i;save("cfg",cfg);row.replaceWith(levels())}},a)));return row};
// 海圖：船停在中間，點哪座島就開過去
const SPOT=[[50,16.5],[79,32],[79,64],[50,81.5],[21,64],[21,32]];
function board(){if(!pool().some(s=>!G.used.has(s.id))){G.used.clear();toast("歌單唱完一輪了，寶箱重新裝滿")}keep();
 const pan=el("div",{class:"board"},pic("mini","boat")),boat=pan.firstChild,fill=()=>{G.deal=deal();sfx("deal");pan.classList.remove("taken");boat.style.cssText="";pan.replaceChildren(el("div",{class:"route"}),boat,...G.deal.map((t,i)=>{const[x,y]=G.deal.length>1?SPOT[i]:[50,20];
  const b=el("button",{type:"button",class:"isle",style:`left:${x}%;top:${y}%;--d:${i*.06}s;--b:${-i*.7}s`,onclick:()=>grab(b,t,x,y)},pic("i-"+t.isle),el("b",{},t.name));b.dataset.own=1;return b}))};
 const grab=(n,t,x,y)=>{if(pan.classList.contains("taken"))return;pan.classList.add("taken");n.classList.add("got");sfx("sail");boat.style.cssText=`left:${x}%;top:${y+5}%;--f:${x<50?-1:1}`;const my=run;setTimeout(()=>my===run&&chests(t),1150)};
 fill();
 screen(el("section",{class:"boardp pick"},el("div",{class:"top"},homeBtn(),el("h2",{},"第 "+dish()+" 關",el("small",{},"共 "+dishes()+" 關")),G.turn>0&&twice("結算","確定結算",finish),el("span",{class:"tag"},pic("env"),cash(G.per))),who(),purse(),
  el("div",{class:"mid"},el("h2",{},team().name+"，要去哪座島？")),pan,el("div",{class:"row foot"},levels(),btn("換一張海圖",fill,"line"))))}
// 上岸後有三個寶箱，挑一個，裡面就是要唱的歌
function chests(t){const three=shuffle([...t.songs]).slice(0,3);let open=false;
 screen(el("section",{class:"boardp"},el("div",{class:"top"},homeBtn(),el("h2",{},"第 "+dish()+" 關"),el("span",{class:"tag"},pic("env"),cash(G.per))),el("div",{class:"mid land"},pic("i-"+t.isle),el("div",{},el("h2",{},t.name),el("p",{},team().name+"挑一首會唱的"))),
  el("div",{class:"plates"},three.map(s=>{const w=total(goal(s,cfg.level)),box=pic("chest"),b=el("button",{type:"button",class:"plate",onclick:()=>{if(open)return;open=true;box.src="img/chestopen.webp";b.classList.add("open");sfx("chest");G.used.add(s.id);keep();const my=run;setTimeout(()=>my===run&&song(s,t),620)}},el("span",{},box),el("div",{},el("b",{},s.title),el("small",{},s.artist+(w?"・接 "+w+" 個字":""))));b.dataset.own=1;return b})),
  el("div",{class:"row",style:"justify-content:center;margin:auto"},t.songs.length>3&&btn("換三首",()=>chests(t),"line"),btn("回到海圖",board,"line"))))}
// 一題：聽歌、接唱、對答案、判定
const LEAD=3, BACK=4.5; // 提早幾秒開始播（先看歌名，等 YouTube 的按鈕消失）、對答案時倒回幾秒
function song(s,from){const ctl=el("div",{class:"ctl"}),soup=el("div",{class:"soup"}),h=team().help,demoing=G.mode==="demo",sos=G.sos;let helper=null; // helper：來救援的那一隊
 screen(el("section",{class:"stage"},el("div",{class:"bar"},homeBtn(),el("div",{class:"name"},el("b",{},s.title),el("span",{},s.artist)),el("span",{class:"tag"+(demoing?" dark":"")},sos?"救援":demoing?"試唱":[pic("env"),cash(G.per)])),
  el("div",{class:"tv"},el("div",{id:"slot"}),el("p",{id:"tip",role:"status",hidden:true}),el("div",{class:"bolts"},el("i"),el("i"),el("i"),el("i"))),soup,el("div",{class:"pal "+kind()},hero("sing"),el("div",{class:"say left"},"")),ctl));
 let phase="",cutAt=s.cut,remain=0,cells=null;const g=goal(s,G.level??cfg.level),clue=hints(s,g),words=total(g),endAt=g.at(-1)?.at??null; // g：這一題要接唱的句子。沒數過字數的歌是空的，照舊只說「下一句」
 const skip=()=>demoing?demo(G.n+1):from&&from.songs.some(x=>!G.used.has(x.id))?chests({...from,songs:from.songs.filter(x=>!G.used.has(x.id))}):board();
 const setCtl=(...k)=>{ctl.replaceChildren(...k.flat().filter(Boolean));place()};
 const stars=(t,on)=>{cells=on&&words?grid(g):null;if(cells&&h.hint!=null){cells.onclick=tapStar;const all=cells.querySelectorAll("i");for(const k in clue)all[k].append(el("b",{class:"ask1"},"?"),el("b",{class:"ch"+(clue[k].length>1?" en":"")},clue[k]))}soup.replaceChildren(el("div",{class:"hint"},...t),...(cells?[cells]:[]),...(cells&&(demoing||!G.turn)?[el("small",{},Object.keys(clue).length&&h.hint!=null?"一顆星星一個字，「？」可以翻開看提示":"一顆星星一個字")]:[]));place()};
 P.err=()=>{phase="error";stopAll();cover(el("div",{class:"t1"},"這支影片不能播"),el("div",{class:"t2"},"可能被下架了，換一首"));mood("lose","換一首，不扣求救");setCtl(btn("換下一首",skip,"go"));keys={}};
 P.wait=on=>{if(phase==="listen")mood(on?"wait":"sing",on?"歌快來了，先深呼吸":"聽好喔，等一下就換你")};
 const turn=()=>helper?[helper.name+"來救援，唱對"+(G.total?"平分紅包":"都得分")]:words?["換"+(sos?"你":team().name)+"唱 ",el("b",{},String(words))," 個字"]:["下一句，換"+team().name+"！"];
 const listen=()=>{phase="listen";const at=Math.max(0,s.start-LEAD);let card=true;mood("sing",demoing?"先聽歌，停了就換你唱":"聽好喔，等一下就換你");
  stars(words?["歌停下來，"+(sos?"看你會不會接 ":team().name+"要接 "),el("b",{},String(words))," 個字"]:["歌停下來，"+team().name+"接下一句"]);cover(el("div",{class:"t1"},s.title),el("div",{class:"t2"},s.artist));
  const early=!words&&!demoing;setCtl(early&&btn(["現在停",kbd("空白鍵")],cut,"go"),!demoing&&btn("重播",()=>{stopAll();listen()},"line"));keys=early?{" ":cut}:{}; // 有星星的歌要停在數好的地方，不能提早停
  playFrom(s,at,s.cut,cut,c=>{if(card){P.yt.setVolume(Math.min(100,Math.max(15,(c-at)*50)));if(c>=at+LEAD){card=false;P.yt.setVolume(100);cover()}}hider.hidden=!(s.hide&&c>=s.hideAt)},15)};
 function cut(){if(phase!=="listen")return;const c=P.ready?P.yt.getCurrentTime():0;if(c<=s.start+.5||c>s.cut+8)return;phase="sing";stopAll();cutAt=c;sfx("stop");remain=(sos?60:cfg.secs)+Math.max(0,Math.round(g.length>1&&endAt?endAt-g[0].at:4*(g.length-1)));stars(turn(),true);shown.forEach(k=>cells?.querySelectorAll("i")[k].classList.add("show"));count()}
 function count(){phase="sing";const num=el("div",{class:"sec"},String(remain)),bomb=el("div",{class:"bomb"},pic("bomb"),num);cover(duet("wait",el("div",{class:"t1"},"換你唱！"),bomb));if(remain>5||demoing)mood("wait",words?"一顆星星一個字，唱完按下面":"接下一句，唱完按下面");
  const one=(k,t,d,fn)=>{const b=el("button",{type:"button",disabled:!h[k],onclick:fn},t,el("small",{},h[k]?d:"用過了"));b.dataset.own=1;return b}, spend=(k,snd,fn)=>()=>{h[k]--;keep();sfx(snd);fn()};
  const left=Object.keys(clue).filter(k=>!shown.has(+k)).length, hint=cells&&h.hint!=null&&one("hint","一字提示",left?"剩 "+h.hint+" 次":"翻完了",()=>{sfx("pick");cells.classList.toggle("ask");mood("wait",cells.classList.contains("ask")?"點有「？」的星星，翻開那個字":"一顆星星一個字，唱完按下面")});if(hint&&!left)hint.disabled=true;
  setCtl(btn(["唱完了，對答案",kbd("空白鍵")],reveal,"go"),(hint||!demoing)&&el("div",{class:"help3"},hint,!demoing&&[one("peek","偷看一眼","看下一句",spend("peek","peek",peek)),one("replay","再聽一次","從頭再放",spend("replay","again",()=>{stopAll();listen()})),one("rescue","找人救援","請人幫唱",()=>{sfx("pick");rescue()})]));
  keys={" ":reveal};timers.push(setInterval(()=>{if(remain<=0)return;remain--;num.textContent=remain;if(remain===5&&!demoing)mood("nervous","快點快點！");bomb.classList.toggle("hurry",remain<=5&&remain>0);if(remain<=5&&remain>0)sfx("tick");if(!remain){sfx("late");num.textContent="時間到";bomb.classList.add("over")}},1000))}
 // 一字提示：點有「？」的星星，直接翻開那個字。「？」都在每一句的第一個字，翻開的字會一直留著
 const shown=new Set();
 function tapStar(e){if(phase!=="sing")return;const all=[...cells.querySelectorAll("i")],far=n=>{const r=n.getBoundingClientRect();return Math.hypot(e.clientX-r.x-r.width/2,e.clientY-r.y-r.height/2)},open=Object.keys(clue).map(Number).filter(k=>!shown.has(k));
  if(!open.length)return toast(shown.size?"這一題的提示都翻開了":"這首歌沒有提示字");const k=open.reduce((a,b)=>far(all[b])<far(all[a])?b:a);if(far(all[k])>Math.max(40,all[k].offsetWidth*1.5))return toast("有「？」的星星才翻得開");
  if(!h.hint)return toast("一字提示用完了");h.hint--;shown.add(k);keep();all[k].classList.add("show");cells.classList.remove("ask");sfx("star",4);const u=ctl.querySelector(".help3 small"),more=open.length>1&&h.hint>0;
  if(u){u.textContent=h.hint?open.length>1?"剩 "+h.hint+" 次":"翻完了":"用過了";u.parentNode.disabled=!more}mood("win","是「"+clue[k]+"」！想起來了嗎？")}
 // 找人救援：請別隊幫唱（唱對平分紅包）、現場一起唱、傳 LINE 給不在場的人。選好才算用掉，選的時候不倒數
 function rescue(){phase="ask";stopAll();keys={};mood("lose","救命啊，誰會唱？");cover(duet("lose",el("div",{class:"t1"},"救命啊！"),el("div",{class:"t2"},"要找誰？")));
  const use=(more,say,snd="clone")=>{h.rescue=0;keep();remain=Math.max(0,remain)+more;sfx(snd);count();mood("win",say)}, others=G.teams.filter(t=>t!==team());
  const ask=el("div",{class:"asks"},others.map(t=>{const b=el("button",{type:"button",class:"go",onclick:()=>{helper=t;use(20,t.name+"來救援了！");soup.querySelector(".hint").replaceChildren(...turn())}},"請"+t.name,el("small",{},G.total?"唱對平分紅包":"唱對都得分"));b.dataset.own=1;return b}),
   el("button",{type:"button",class:"yes",onclick:()=>use(20,"分身術！大家一起唱！")},"現場一起唱",el("small",{},"多 20 秒")),
   el("button",{type:"button",class:"line",onclick:async()=>{if(await callFor(s,g))use(60,"傳出去了，等一下回音","peek")}},"傳 LINE 求救",el("small",{},"多 60 秒")),btn("先不用",count,"line"));for(const b of ask.children)b.dataset.own=1;setCtl(ask)}
 // 偷看：靜音放一秒多的下一句，看一眼影片上的字幕再蓋起來
 function peek(){phase="peek";stopAll();keys={};setCtl();mood("nervous","快看，只有一眼！");cover();P.yt.mute();const done=()=>{if(phase!=="peek")return;stopAll();P.yt.unMute();count()};playFrom(s,cutAt+.05,cutAt+1.5,done,null,0);hider.hidden=true}
 // 對答案：原唱唱到哪個字，那顆星星就翻過來，叮一聲。一句裡越後面音越高，唱完最後一顆就停
 const pitch=g.flatMap(l=>Array.from({length:l.n},(_,j)=>j));let when=[];
 function light(c){if(!cells||!endAt)return;let hit=-1;cells.querySelectorAll("i").forEach((n,k)=>{if(c+.06>=(when[k]??1e9)&&!n.classList.contains("on")){n.classList.add("on");hit=k}});if(hit>=0)sfx("star",pitch[hit])}
 const original=()=>{stopAll();cover();cells?.querySelectorAll("i.on").forEach(n=>n.classList.remove("on"));when=times(s,g,cutAt);mood("nervous","對答案，好緊張…");playFrom(s,Math.max(0,cutAt-BACK),endAt,()=>{if(!endAt)return;stopAll();cells?.querySelectorAll("i").forEach(n=>n.classList.add("on"));sfx("row");cover(duet("nervous",el("div",{class:"t1"},"唱對了嗎？"),el("div",{class:"t2"},words+" 個字都對才算")));mood("nervous","大家一起判！")},light)};
 function reveal(){if(phase!=="sing")return;phase="reveal";original();judge()}
 function judge(){if(sos){setCtl(btn("再聽一次",original,"go"),btn("看影片",()=>open(ytUrl(s.yt,s.cut-8),"_blank"),"line"),btn("我也要玩",goHome,"line"));keys={};mood("win","快打電話告訴他們！");return}
  setCtl(btn(["唱對了",kbd("Y")],()=>result(s,true,helper),"yes"),btn(["沒唱對",kbd("N")],()=>result(s,false),"no"),btn("再聽原唱",original,"line"),!TOUCH&&!words&&btn("以後都停在這裡",()=>{Object.assign(s,{mine:1,cut:Math.round(cutAt*10)/10});s.start=Math.min(s.start,Math.max(0,s.cut-10));keepSongs();toast("記住了，《"+s.title+"》停在 "+s.cut+" 秒")},"line"));
  keys={y:()=>result(s,true,helper),n:()=>result(s,false)}}
 listen()}
function result(s,ok,helper){P.err=null;sfx(ok?"win":"lose");const w=kind();
 const yell=el("div",{class:"shout"},ok?"唱對了！":"差一點！"),face=hero(ok?"win":"lose"),show=(...k)=>{screen(el("section",{class:"res"+(ok?" win":"")},el("div",{class:"act"},face,!ok&&pic(w==="n"?"log":"bomb","prop"),el("span",{class:"don"},ok?"咚！！":w==="n"?"砰！":"噗～")),yell,...k));lines(ok?"gold":"gloom");if(ok)rain(26)};
 if(G.mode==="demo"){G=null;playing=false;awake();return show(el("p",{},ok?"正式玩的時候，唱對就拿到這一題的紅包。":"沒關係，正式玩的時候再拚回來。"),el("p",{},"卡住了，還可以「偷看一眼」「再聽一次」「找人救援」，每隊一局各一次。"),el("div",{class:"row big",style:"justify-content:center"},btn("出航！",setup,"go"),btn("再試唱一首",()=>demo(),"line"),btn("回首頁",goHome,"line")))}
 const t=team(),half=helper&&G.total?Math.floor(G.per/2):0,mine=G.per-half;if(ok){t.pts+=mine;t.cards.push(s);if(helper){helper.pts+=half||G.per;helper.cards.push(s)}}
 const last=dish()>=dishes();G.judged=last?2:1;keep();
 show(ok?el("div",{class:"bag"},pic("env"),el("div",{},t.name+"拿到",el("strong",{},cash(mine)),helper&&el("small",{},helper.name+"來救援，拿 "+cash(half||G.per)),!helper&&t.cards.length>1&&el("small",{},"今天一共 "+cash(t.pts)))):el("p",{class:"big"},(w==="n"?"那是替身！":"")+(G.total?"這一題的紅包先收回來":"沒關係，下一關再來")),
  btn(last?"看懸賞單":["下一關",kbd("空白鍵")],next,"go big"));keys={" ":next}}
// 結算：每隊一張懸賞單，賞金就是贏到的紅包
function finish(){playing=false;awake();drop();$("#toast").classList.remove("on");const who=G.teams.map((t,i)=>({...t,w:kind(i)})),r=who.sort((a,b)=>b.pts-a.pts),top=r.filter(t=>t.pts===r[0].pts),out=given(),solo=G.mode==="ladder";
 const msg=solo?r[0].name+"帶走 "+cash(r[0].pts):out===0?"這一趟沒找到寶藏":top.length>1?top.map(t=>t.name).join("、")+"平手！":r[0].name+"是今年接歌王！",d=new Date(),king=t=>out>0&&top.includes(t);
 screen(el("section",{class:"fin"},topbar("結算"),el("div",{class:"mid"},el("h2",{class:"win1"},msg)),
  el("div",{class:"posters"+(r.length===1?" one":"")},r.map((t,i)=>el("div",{class:"poster"+(king(t)?" king":"")},el("h3",{},"懸賞單"),el("div",{class:"photo"},hero(king(t)?"win":out?"wait":"lose",t.w)),el("b",{class:"nm"},t.name),el("small",{},t.cards.length?"罪名：歌唱得太好，唱對 "+t.cards.length+" 首":"罪名：還沒開口，明年再抓"),el("strong",{},cash(t.pts)),king(t)&&!solo&&el("span",{class:"seal"},"接歌王")))),
  el("div",{class:"bill"},el("p",{class:"date"},"圍爐接歌王　"+d.getFullYear()+" 年 "+(d.getMonth()+1)+" 月 "+d.getDate()+" 日"),
   ...(G.total>0?[["準備的紅包",G.total],["發出去",out],["還剩下",G.total-out]].map(([a,v])=>el("div",{class:"sum"},el("span",{},a),el("span",{},v.toLocaleString()+" 元"))):[]),
   r.some(t=>t.cards.length)&&el("details",{},el("summary",{},"唱對哪些歌"),r.filter(t=>t.cards.length).map(t=>el("p",{},el("b",{},t.name+"："),t.cards.map(c=>c.title).join("、"))))),
  el("div",{class:"row big",style:"justify-content:center;margin:18px 0"},btn("再出航一次",setup,"go"),btn("回首頁",goHome,"line"))));lines(out?"gold":"gloom");if(out)rain(34);G=null;sfx(out?"end":"lose")}
// 試唱：拿一首歌走一遍，不計分，也不影響玩到一半的那一局
const DEMOS=["朋友","月亮代表我的心","恭喜恭喜"];
function demo(n=0){G={mode:"demo",n,turn:0,rounds:1,total:0,per:0,used:new Set(),teams:[{name:"你",pts:0,cards:[],help:{hint:HELP.hint}}]};playing=true;awake();song(DEF.find(d=>d.title===DEMOS[n%DEMOS.length])||DEF[0])}
// 傳 LINE 求救：對方點開就聽得到這一題，停在同一個地方。自己加的歌對方沒有，改給 YouTube 連結
const callFor=async(s,g)=>{const own=!DEF.some(d=>d.yt===s.yt&&d.cut===s.cut),n=total(g),text="救命！《"+s.title+"》停下來以後"+(n?"，接下來 "+n+" 個字":"")+"怎麼唱？點開聽聽看，快打電話告訴我",url=own?ytUrl(s.yt,Math.max(0,s.cut-12)):OPEN+"&sos="+s.yt+"&lv="+(G.level??cfg.level);
 try{if(navigator.share)await navigator.share({title:"圍爐接歌王",text,url});else{await navigator.clipboard.writeText(text+"："+url);toast("求救訊息複製好了，貼到 LINE 傳出去")}return true}catch(e){if(e.name!=="AbortError")toast("這支手機不能分享，直接打電話吧");return false}};
// 從求救連結進來的人：先看到誰在求救，按一下才開始放歌
function sos(yt,lv){const s=DEF.find(d=>d.yt===yt);if(!s){home();return toast("這首歌找不到了，請他們再傳一次")}const level=Math.min(2,Math.max(0,+lv||0)),n=total(goal(s,level));
 screen(el("section",{class:"res sos"},el("div",{class:"act"},hero("lose","c"),el("span",{class:"don"},"SOS")),el("div",{class:"shout"},"救救我們！"),el("p",{class:"big"},"《"+s.title+"》停下來以後"+(n?"，接下來 "+n+" 個字":"")+"怎麼唱？"),el("p",{},"會唱的話，快打電話或回 LINE 告訴他們。"),btn("聽這一題",()=>{G={mode:"demo",sos:true,level,turn:0,rounds:1,total:0,per:0,used:new Set(),teams:[{name:"你",pts:0,cards:[],help:{hint:HELP.hint}}]};playing=true;awake();song(s)},"go big"),btn("回首頁",goHome,"line")));lines("gloom")}
// 使用教學。網址後面加 #help 會直接打開這一頁
let installer=null, dev=IOS?"iPhone":TOUCH?"Android":"電腦"; // installer：Android 的 Chrome 准許安裝時給的，拿來做「安裝」按鈕
addEventListener("beforeinstallprompt",e=>{e.preventDefault();installer=e;$("#h-app")?.replaceWith(howInstall())});
addEventListener("appinstalled",()=>{installer=null;toast("裝好了，到主畫面找「接歌王」")});
const ICONS={share:"M12 15V3M8 7l4-4 4 4M8 10H5v11h14V10h-3",more:"M5 12h.01M12 12h.01M19 12h.01",dots:"M12 5v.01M12 12v.01M12 19v.01",plus:"M4 4h16v16H4zM12 8v8M8 12h8"};
const icon=k=>{const n=el("span",{class:"ico"});n.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+ICONS[k]+'"/></svg>';return n};
const steps=(...t)=>el("ol",{class:"steps"},t.map(x=>el("li",{},x)));
const share=async()=>{const text="過年接歌遊戲，點開就能玩";try{if(navigator.share)return await navigator.share({title:"圍爐接歌王",text,url:OPEN});await navigator.clipboard.writeText(text+"："+OPEN);toast("網址複製好了，貼到 LINE 就能傳")}catch(e){if(e.name!=="AbortError")toast("請複製這個網址："+OPEN)}};
function howInstall(){const line=/\bLine\//i.test(UA);
 return el("div",{class:"panel",id:"h-app"},el("h3",{},"裝成 App"),el("p",{},"裝好後，主畫面會有「接歌王」的圖示，點一下就能玩。不裝也可以，每次點連結就好。"),
  APP?el("p",{class:"note"},"已經裝好了，你現在就是從主畫面打開的。"):[
  INAPP&&el("div",{class:"note"},el("p",{},"你現在是在別的 App 裡面看，要先改用瀏覽器打開，才能安裝。"),line?btn("用瀏覽器打開",()=>{location.href=OPEN+"#help"},"go"):el("p",{},"按右上角的「⋯」，選「在瀏覽器開啟」。")),
  el("div",{class:"row tabs"},["iPhone","Android","電腦"].map(d=>el("button",{type:"button","aria-pressed":String(d===dev),onclick:()=>{dev=d;$("#h-app").replaceWith(howInstall())}},d))),
  installer&&dev!=="iPhone"&&btn(dev==="電腦"?"安裝到這台電腦":"安裝到這支手機",async()=>{installer.prompt();await installer.userChoice;installer=null;$("#h-app")?.replaceWith(howInstall())},"go big"),
  dev==="iPhone"?steps("用 Safari 打開這一頁。",["按",icon("share"),"「分享」。沒看到的話，先按網址旁邊的",icon("more"),"，再按「分享」。"],["往下滑，按",icon("plus"),"「加入主畫面」。"],"按右上角的「加入」。")
  :dev==="Android"?steps("用 Chrome 打開這一頁。",["按右上角的",icon("dots"),"選單。"],"按「安裝並建立捷徑」，有的手機寫「加到主畫面」。","按「安裝」。")
  :el("p",{},"電腦不用裝，打開網頁就能玩。人多的時候，把筆電接上電視，字比較大。")])}
function help(){screen(el("section",{class:"guide"},topbar("使用教學"),
 el("div",{class:"row"},[["裝成 App","app"],["怎麼玩","play"],["怎麼加歌","add"],["遇到問題","ask"]].map(([t,k])=>btn(t,()=>$("#h-"+k).scrollIntoView(),"line"))),
 howInstall(),
 el("div",{class:"panel",id:"h-play"},el("h3",{},"怎麼玩"),steps("選怎麼比。「海賊 VS 忍者」分隊對抗，「尋寶十關」一隊挑戰十關。","填今天準備發多少紅包，選唱對一題拿多少，打上隊名，按「出航」。","輪到的那一隊選一座小島，再挑一個寶箱，寶箱裡就是要唱的歌。","歌放到一半會停，換你接著唱。一顆星星一個字，一排一句。","唱完按「唱完了，對答案」。原唱唱到哪，星星就一顆一顆翻開。","都唱對就按「唱對了」，拿走這一題的紅包。按「沒唱對」就不發，換下一隊。","最後每一隊都有一張懸賞單，賞金就是贏到的紅包。"),
  el("p",{},"難度有三種："+LEVELS.map(([t,,d])=>t+d).join("，")+"。選小島的畫面隨時可以換，輪到長輩或小孩就選簡單。"),
  el("p",{},"卡住的時候可以求救："),el("dl",{},[["一字提示","點有「？」的星星，就會翻開那個字。每一句的第一個字可以翻，每隊一局 3 次。"],["偷看一眼","看一下下一句的字幕，每隊一局 1 次。"],["再聽一次","歌從頭再放一遍，每隊一局 1 次。"],["找人救援","請別隊幫唱，唱對兩隊平分紅包。也可以現場大家一起唱，或傳 LINE 給不在場的親戚，他們點開就聽得到這一題。每隊一局 1 次。"]].flatMap(([q,a])=>[el("dt",{},q),el("dd",{},a)])),el("p",{},"遊戲只幫忙記帳，紅包還是要大人自己包。"),btn("試唱一首",()=>demo(),"go")),
 el("div",{class:"panel",id:"h-add"},el("h3",{},"怎麼加歌"),steps("打開 YouTube，找到想加的歌。選畫面上有歌詞的，大家才看得到答案。","按影片下面的「分享」，再按「複製連結」。","回到遊戲，按「歌單」，再按「加一首」，貼上連結。","歌會開始播，聽到要停的地方，按「停在這裡」。","想要有星星，就填後面幾句各有幾個字。不填也能玩。","確認歌名，按「儲存」。"),
  el("p",{},"加好的歌在「"+MINE+"」這一類，只有你這支手機看得到。想讓大家都有，把 YouTube 連結傳給分享這個遊戲給你的人。"),btn("加一首",()=>edit(null),"go")),
 el("div",{class:"panel",id:"h-ask"},el("h3",{},"遇到問題"),el("dl",{},[["歌沒有自己開始","點一下影片。手機的第一首歌要親手點，才會有聲音。"],["沒有聲音","把手機音量調大，也看看有沒有開靜音。iPhone 開靜音時，歌還有聲音，音效會不見。"],["音效太吵","首頁的「音效」按一下就關掉，歌不受影響。"],["不小心離開了","首頁按「繼續航海」，紅包都還在。"],["停的地方怪怪的","到「歌單」找到那首，按「調整」，放到對的地方按「停在這裡」，填上後面幾句的字數，再按「儲存」。"],["影片不能播","按「換下一首」，不會扣求救。"]].flatMap(([q,a])=>[el("dt",{},q),el("dd",{},a)])),btn("把遊戲傳給別人",share,"line"),el("p",{class:"small"},"人物、船和小島都是為這個遊戲畫的，沒有用任何動漫作品的角色。"))))}
// 歌單
const ytId=u=>{u=u.trim();if(/^[\w-]{11}$/.test(u))return u;const m=u.match(/(?:youtu\.be\/|[?&]v=|\/(?:shorts|embed|live)\/)([\w-]{11})/);return m?m[1]:null};
const ytUrl=(id,t)=>"https://www.youtube.com/watch?v="+id+(t?"&t="+Math.floor(t)+"s":"");
const link=(t,href,c="btn")=>el("a",{href,target:"_blank",rel:"noopener",class:c},t);
const mmss=t=>Math.floor(t/60)+":"+String(Math.floor(t%60)).padStart(2,"0");
const valid=a=>Array.isArray(a)&&a.length&&a.every(s=>s&&typeof s.title==="string"&&s.title&&typeof s.artist==="string"&&typeof s.cat==="string"&&s.cat&&ytId(String(s.yt))===s.yt&&Number.isFinite(s.start)&&Number.isFinite(s.cut)&&s.start>=0&&s.cut>s.start);
const filter={q:"",cat:""}; // 搜尋條件，調整完一首回來還在
function list(){const file=el("input",{type:"file",accept:".json",hidden:true,onchange:async e=>{try{const a=JSON.parse(await e.target.files[0].text());if(!valid(a))throw 0;songs=settle(a);keepSongs();list();toast("匯入 "+songs.length+" 首")}catch{toast("這個檔案不是圍爐接歌王的歌單")}}});
 const rows=el("div",{class:"songs"}),count=el("span",{role:"status"}),all=cats();if(!all.includes(filter.cat))filter.cat="";
 const draw=()=>{const q=filter.q.trim().toLowerCase(),hit=all.flatMap(c=>songs.filter(s=>s.cat===c)).filter(s=>(!filter.cat||s.cat===filter.cat)&&(s.title+" "+s.artist).toLowerCase().includes(q));count.textContent=hit.length+" 首";
  rows.replaceChildren(...hit.map(s=>el("div",{class:"song"},el("div",{},el("b",{},s.title),"　",el("small",{},s.artist+"・"+s.cat)),el("small",{},"停在 "+mmss(s.cut)),link("看影片",ytUrl(s.yt,s.start)),btn("調整",()=>edit(s),"line"))),hit.length?"":el("p",{},"沒有找到。可以按「加一首」，貼上 YouTube 連結。"))};
 const kind=el("select",{"aria-label":"分類",onchange:e=>{filter.cat=e.target.value;draw()}},el("option",{value:""},"全部分類"),all.map(c=>el("option",{value:c},c)));kind.value=filter.cat;
 const reset=()=>{songs=[...builtin(),...songs.filter(s=>!twin(s))];keepSongs();list();toast("恢復好了，自己加的歌都還在")};
 screen(el("section",{},topbar("歌單",btn("加一首",()=>edit(null),"go")),
  el("div",{class:"row find"},el("input",{type:"search",placeholder:"找歌名或歌手","aria-label":"找歌名或歌手",value:filter.q,oninput:e=>{filter.q=e.target.value;draw()}}),kind,count),rows,
  el("div",{class:"row",style:"margin-top:20px"},btn("匯出歌單",()=>{const a=el("a",{href:URL.createObjectURL(new Blob([JSON.stringify(songs,null,1)],{type:"application/json"})),download:"圍爐接歌王歌單.json"});a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)},"line"),btn("匯入歌單",()=>file.click(),"line"),twice("恢復內建歌單","再按一次就恢復",reset),file)));draw()}
// 編輯一首歌
const ZOOMS=[[1,"不放大"],[1.2,"放大 1.2 倍"],[1.4,"放大 1.4 倍"],[1.6,"放大 1.6 倍"],[1.8,"放大 1.8 倍"],[2,"放大 2 倍"],[2.5,"放大 2.5 倍"]];
const SPOTS=[["中間",.5,.5],["下面",.5,1],["上面",.5,0],["左邊",0,.5],["右邊",1,.5],["左下",0,1],["右下",1,1]];
const HIDES=[["不用遮",null],["上排字幕",[.64,.79]],["下排字幕",[.8,.95]],["兩排字幕",[.64,.95]],["整個畫面",[0,1]]];
// 下拉選單：目前的值不在選項裡就多一個「維持原設定」
const choose=(label,opts,now,fn)=>{const i=opts.findIndex(o=>JSON.stringify(o.slice(1))===JSON.stringify(now)),s=el("select",{onchange:e=>e.target.value>=0&&fn(...opts[e.target.value].slice(1))},i<0&&el("option",{value:-1},"維持原設定"),opts.map((o,k)=>el("option",{value:k},o[0])));s.value=i;return el("label",{},label,s)};
function edit(s,url=""){const n=s?{...s}:clean({cat:MINE,title:"",artist:"",yt:"",start:0,cut:0});
 const box=k=>app.querySelector(`[data-k=${k}]`), touch=()=>{dirty=true};
 const f=(l,k,num,on)=>{const i=el("input",num?{type:"number",min:0,step:.1,value:n[k],oninput:e=>{n[k]=+e.target.value;touch();if(k==="start")auto=false;tell()}}:{value:k==="yt"&&n.yt?ytUrl(n.yt):n[k],oninput:e=>{n[k]=e.target.value;touch();on?.()}});i.dataset.k=k;return el("label",{},l,i)};
 const now=el("b",{class:"clock"},"0.0 秒"),info=el("b",{class:"info"}),tell=()=>{info.textContent=n.cut>n.start?"從 "+mmss(n.start)+" 放到 "+mmss(n.cut)+" 停":"還沒選停的地方"},setv=(k,v)=>{n[k]=Math.round(v*10)/10;box(k).value=n[k];touch();tell()};
 let auto=!s; // 新歌沒指定開始的地方，就從停歌前 15 秒開始放
 const cur=()=>P.ready?P.yt.getCurrentTime()||0:0;
 let peekEnd=0;const clip=()=>({...n,yt:ytId(n.yt)}), peek=()=>{touch();const id=ytId(n.yt);if(!id||id!==P.cur)return;P.cc=n.cc;show(clip());captions(true);hider.hidden=!n.hide;peekEnd=Date.now()+3000};
 const listen=(from,to)=>{const id=ytId(n.yt);if(!id)return toast("請先貼上 YouTube 連結");stopAll();playFrom(clip(),from,to,()=>P.yt.pauseVideo(),c=>{now.textContent=c.toFixed(1)+" 秒";hider.hidden=!(n.hide&&(Date.now()<peekEnd||c>=n.hideAt&&c<n.cut))})};
 const jump=d=>{if(!P.ready||!ytId(n.yt))return;listen(Math.max(0,cur()+d),null)};
 // 停歌後每一句的字數，遊戲照著擺星星。改過字數的那一句，原本數好的秒數就不用了
 let tok=n.next?n.next.split(" "):[];const NTH=[0,1,2,3];
 const put=()=>{const k=tok.findIndex(t=>!t);n.next=tok.slice(0,k<0?tok.length:k).join(" ")}, sizes=()=>NTH.forEach(i=>box("n"+i).value=tok[i]?phrases({next:tok[i]})[0].n:"");
 const size=i=>{const x=el("input",{type:"number",inputMode:"numeric",min:1,max:30,oninput:e=>{const v=Math.min(30,Math.floor(+e.target.value));for(let k=0;k<i;k++)tok[k]??="";tok[i]=v>0?String(v):"";put();touch()}});x.dataset.k="n"+i;return el("label",{},"第 "+(i+1)+" 句",x)};
 const stop=()=>{if(cur()<1)return toast("先讓歌播一下，聽到要停的地方再按");if(n.next&&Math.abs(cur()-n.cut)>1){tok=[];put();sizes();toast("停的地方換了，後面幾句的字數要重新填")}setv("cut",cur());P.yt.pauseVideo();if(auto||n.start>=n.cut)setv("start",Math.max(0,n.cut-15))};
 // 貼上連結就向 YouTube 問影片標題和寬高比，歌名還空著就先填上
 let asked="";const ask=async()=>{const id=ytId(n.yt);if(!id||id===asked)return;asked=id;n.ar=null;n.cc="auto";n.zoom=1;n.x=n.y=.5;n.hide=null;n.hideAt=0;box("hideAt").value=0;looks();listen(0,null);
  try{const j=await(await fetch("https://www.youtube.com/oembed?format=json&url="+encodeURIComponent(ytUrl(id)))).json();if(asked!==id)return;const r=j.width/j.height;n.ar=Math.abs(r-16/9)<.05?16/9:r;if(!n.title.trim()&&j.title&&box("title")){n.title=(j.title.match(/[《【「『](.+?)[》】」』]/)?.[1]||j.title).slice(0,20);box("title").value=n.title}}catch{}};
 const use=t=>{if(!ytId(t))return toast("這不是單支 YouTube 影片的連結。到 YouTube 按「分享」，再按「複製連結」");n.yt=t;box("yt").value=t;touch();ask()};
 const paste=async()=>{let t;try{t=await navigator.clipboard.readText()}catch{box("yt").focus();return toast("長按左邊的空格，選「貼上」")}use(t)};
 const nudge=d=>{if(!n.hide)return toast("先選要遮哪一排");const k=Math.max(-n.hide[0],Math.min(1-n.hide[1],d));n.hide=n.hide.map(v=>+(v+k).toFixed(3));looks();peek()};
 const search=()=>window.open("https://www.youtube.com/results?search_query="+encodeURIComponent([n.title,n.artist,"KTV 繁體字幕"].filter(x=>x.trim()).join(" ")),"_blank","noopener");
 const look=el("div",{class:"form"}),looks=()=>look.replaceChildren(
  choose("YouTube 字幕",[["自動（只開繁體中文）","auto"],["關掉","off"]],[n.cc],v=>{n.cc=v;peek()}),
  choose("放大畫面",ZOOMS.map(([v,t])=>[t,v]),[n.zoom],v=>{n.zoom=v;if(v>1&&n.x===.5&&n.y===.5){n.y=1;looks()}peek()}),
  choose("放大時對準",SPOTS,[n.x,n.y],(x,y)=>{n.x=x;n.y=y;peek()}),
  choose("先遮住下一句",HIDES,[n.hide],v=>{n.hide=v;if(v&&!(n.hideAt>n.start&&n.hideAt<n.cut))setv("hideAt",Math.max(0,n.cut-5));looks();peek()}));
 const done=()=>{const id=ytId(n.yt),o={...n,id,yt:id,title:n.title.trim(),artist:n.artist.trim(),cat:n.cat.trim()||MINE,mine:1};
  if(!id)return toast("請先貼上 YouTube 連結");if(!o.title)return toast("請填歌名");if(!valid([o]))return toast("還沒選停的地方。播歌時，聽到要停的地方按「停在這裡」");
  if(songs.some(x=>x.yt===id&&x!==s))return toast("這支影片已經在歌單裡");s?Object.assign(s,clean(o)):songs.push(clean(o));keepSongs();list();toast("存好了，在「"+o.cat+"」裡")};
 const step=(i,t)=>el("b",{class:"step"},s?t:i+"　"+t);
 looks();
 screen(el("section",{},topbar(s?"調整歌曲":"加一首歌",btn("回歌單",()=>{if(!stay())list()},"line")),el("div",{class:"edit"},
  el("div",{class:"watch panel"},step(1,s?"《"+s.title+"》的影片":"貼上 YouTube 連結"),el("div",{class:"paste"},f("從 YouTube 的「分享」複製","yt",0,ask),btn("貼上",paste,"go")),btn("到 YouTube 找歌",search,"line"),el("div",{id:"slot"}),
   el("div",{class:"ctl"},btn("從頭播",()=>listen(0,null)),btn("退 5 秒",()=>jump(-5)),btn("跳 10 秒",()=>jump(10)),now),
   step(2,s?"停歌的地方":"聽到要停的地方，按一下"),el("div",{class:"ctl"},btn("停在這裡",stop,"go"),btn("試聽這一題",()=>listen(n.start,n.cut),"line"),info),
   step(3,"後面幾句各有幾個字（可以不填）"),el("p",{class:"small"},"填了，遊戲就會擺出星星，大家才知道要唱到哪裡。"),el("div",{class:"ctl sizes"},NTH.map(size),btn("看後面的歌詞",()=>n.cut>n.start?listen(n.cut,n.cut+20):toast("先選要停的地方"),"line"))),
  el("div",{class:"panel"},step(4,s?"歌名和分類":"確認歌名，儲存"),el("div",{class:"form"},f("歌名","title"),f("歌手（可不填）","artist"),f("分類（可以自己取）","cat")),
   el("div",{class:"row"},btn("儲存",done,"go"),s&&twice("刪除這首","再按一次就刪除",()=>{if(songs.length<2)return toast("歌單至少要留一首");songs=songs.filter(x=>x!==s);keepSongs();list();toast("已刪除《"+s.title+"》")})),
   el("details",{open:!TOUCH},el("summary",{},"更多設定：開始的地方、字幕、放大"),
    el("div",{class:"form"},f("開始秒數","start",1),f("停歌秒數","cut",1),f("從第幾秒開始遮","hideAt",1)),look,
    el("div",{class:"row"},btn("從這裡開始播",()=>{auto=false;setv("start",cur())},"line"),btn("遮條往上",()=>nudge(-.02),"line"),btn("遮條往下",()=>nudge(.02),"line"),btn("從這裡開始遮",()=>{if(!n.hide)return toast("先選要遮哪一排");setv("hideAt",cur())},"line")))))));
 const c=box("cat");c.setAttribute("list","cats");c.after(el("datalist",{id:"cats"},[...new Set([...cats(),MINE])].map(x=>el("option",{value:x}))));
 tell();sizes();asked=n.yt||"";P.err=()=>toast("這支影片不能在遊戲裡播，換一支試試");wrap.hidden=false;show({});if(url)use(url)}
addEventListener("keydown",e=>{if(e.repeat||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;const f=keys[e.key.toLowerCase()];if(f){e.preventDefault();f()}});
home();boot();
// 其他畫面的圖先載好，換畫面才不會閃一下
const shared=new URLSearchParams(location.search), sent=[shared.get("url"),shared.get("text")].find(t=>t&&/https?:/.test(t));
if(sent){history.replaceState(null,"","./");edit(null,sent.match(/https?:\S+/)[0])}else if(shared.get("sos")){const a=shared.get("sos"),b=shared.get("lv");history.replaceState(null,"","./");sos(a,b)}else if(START==="#help"&&!APP)help();
addEventListener("hashchange",()=>{if(location.hash==="#help")help()});
