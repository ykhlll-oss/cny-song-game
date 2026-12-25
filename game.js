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
const OPEN="https://ykhlll-oss.github.io/cny-song-game/?openExternalBrowser=1"; // 後面那段讓 LINE 改用 Safari 或 Chrome 打開
const START=location.hash; // 首頁會把網址後面的 #help 清掉，先記著
const VER=document.currentScript?.src.match(/v=(\d+)/)?.[1]; // 版本號只寫在 index.html 的 ?v= 和 version.txt
const kbd=t=>el("span",{class:"kbd"},"（"+t+"）"); // 鍵盤提示，手機上不顯示
const num=(v,d,lo,hi)=>Number.isFinite(v)?Math.min(hi,Math.max(lo,v)):d;
// next 是停歌後要接唱的句子，只記字數和唱完的秒數，不記歌詞。「7@91.2 5_4@95」是一句七個字唱到 91.2 秒，再一句五個字、空一下、四個字唱到 95 秒；w 是一個英文單字。沒有秒數也可以
const NEXT=/^[\dw_]+(@[\d.]+)?( [\dw_]+(@[\d.]+)?)*$/;
const phrases=s=>s.next?s.next.split(" ").map(t=>{const[p,at]=t.split("@"),cells=p.match(/\d+|w|_/g).flatMap(k=>k==="w"?["w"]:k==="_"?["gap"]:Array(Math.min(30,+k)).fill("c"));return{cells,n:cells.filter(k=>k!=="gap").length,at:at?+at:null}}).filter(l=>l.n):[];
// h 是提示字：每句的第一個字，空格分開，· 是沒有記。只記第一個字，不記歌詞。回傳 {第幾顆星星: 字}
const hints=(s,g)=>{const w=(s.h||"").split(" "),out={};let k=0;g.forEach((l,i)=>{if(w[i]&&w[i]!=="·")out[k]=w[i];k+=l.n});for(const q of quizzes(s,g))[...q.w].forEach((c,j)=>{out[q.k+j]=c});return out};
// q 是三選一：每句挑一個詞，「從第幾個字開始,對的詞,錯的詞,錯的詞」。回傳 [{line:第幾句, k:從第幾顆星星開始, w:對的詞, opts:三個詞}]
const quizzes=(s,g)=>{const p=(s.q||"").split(" ");let k=0;return g.map((l,i)=>{const[a,w,...no]=(p[i]||"").split(","),from=k;k+=l.n;return w&&+a+w.length<=l.n?{line:i,k:from+ +a,w,opts:[w,...no]}:null}).filter(Boolean)};
// sub 是字幕在畫面上的位置：每句一段，「秒數:上,下,左,右,字數;…」，字很快就換掉的寫成「秒數~看幾秒:」，位置是千分之幾，- 是不知道，同一句分在不同秒數的用 / 隔開。一字提示照著它放大影片上的那一個字，遊戲裡不用存歌詞。回傳 {第幾顆星星: 位置}
const spots=(s,g)=>{const p=(s.sub||"").split(" "),out={};let k=0;g.forEach((l,i)=>{const L=(p[i]||"").split("/").flatMap(part=>{const[t,b]=part.split(":"),[at,d]=t.split("~").map(Number);return(b?b.split(";"):[]).flatMap(x=>{const[y0,y1,x0,x1,n]=x.split(",").map(Number),w=(x1-x0)/n;return Array.from({length:n},(_,j)=>({t:at,d:d||1.8,cx:(x0+w*(j+.5))/1000,cy:(y0+y1)/2000,w:w/1000,h:(y1-y0)/1000}))})});if(L.length===l.n)L.forEach((c,j)=>{out[k+j]=c});k+=l.n});return out};
// 難度：至少要接幾個字。每高一級至少多接一句；一句一句加，不會停在半句
const LEVELS=[["簡單",4,"接 1 句","暖身"],["中級",10,"接 2 句","主秀"],["困難",18,"接 3、4 句","安可"]];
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
 hide:Array.isArray(s.hide)&&s.hide.length===2&&s.hide.every(Number.isFinite)&&s.hide[0]<s.hide[1]?s.hide.map(v=>num(v,0,0,1)):null,hideAt:num(s.hideAt,0,0,1e5),hx:Array.isArray(s.hx)&&s.hx.length===2&&s.hx.every(Number.isFinite)&&s.hx[0]<s.hx[1]?s.hx.map(v=>num(v,0,0,1)):null,next:typeof s.next==="string"&&NEXT.test(s.next)?s.next:"",beat:typeof s.beat==="string"&&/^[\w+]*$/.test(s.beat)?s.beat:"",h:typeof s.h==="string"?s.h.slice(0,120):"",sub:typeof s.sub==="string"&&/^[-~\d.,:;/ ]*$/.test(s.sub)?s.sub:"",q:typeof s.q==="string"?s.q.slice(0,300):"",noad:+!!s.noad});
// 第一版存的歌沒有 v：內建的換成有繁體字幕的新影片，自己加的、改過名字的、刪掉的都照舊
const upgrade=a=>{const seen=new Set();return a.map(s=>{const i=s.v?-1:V1_SONGS.findIndex(x=>x[0]===s.yt),d=DEFAULT_SONGS[i];if(!d)return clean(s);
 const mine=s.yt===d.yt&&s.cut!==+V1_SONGS[i][1];return clean({...d,cat:s.cat,title:s.title,artist:s.artist,...(mine&&{start:s.start,cut:s.cut,hide:null})})}).filter(s=>!seen.has(s.yt)&&seen.add(s.yt))};
const MINE="自己加的歌";
const DEF=DEFAULT_SONGS.map(clean), name=s=>s.title+"／"+s.artist, twin=s=>DEF.find(d=>d.yt===s.yt)||DEF.find(d=>name(d)===name(s));
// 存檔裡 mine:1 是自己加的或改過的歌，照存的用；其他的一律換成網站上最新的內建版本。更早的存檔沒有 mine，和內建不同的就當成改過
const VIEW=["yt","title","artist","start","cut","cc","zoom","x","y","hideAt","hide","hx"], same=(a,b)=>VIEW.every(k=>JSON.stringify(a[k])===JSON.stringify(b[k]));
const settle=a=>{const has=new Set();return upgrade(a).map(s=>{const d=twin(s);if(d&&s.cat==="千禧年代")s={...s,cat:d.cat};if(s.mine===1&&d&&s.yt===d.yt&&Math.abs(s.cut-d.cut)<.05&&(!s.next||s.next===d.next))s={...s,next:d.next,beat:d.beat,h:d.h,sub:d.sub,q:d.q};if(d&&s.yt===d.yt)s={...s,noad:d.noad};return s.mine===1?s:d?(s.mine===0||same(s,d)?{...d}:{...s,mine:1}):s.mine===0?null:{...s,mine:1}}).filter(s=>s&&!has.has(s.yt)&&has.add(s.yt))};
const saved=load("songs",null), stored=Array.isArray(saved)&&saved.length>0;
const builtin=()=>DEF.map(d=>({...d})); // 複製一份，改歌單時不會動到內建的
let songs=stored?settle(saved):builtin();
if(stored){const known=load("known",null)??DEF.slice(0,33).map(name);songs.push(...builtin().filter(d=>!known.includes(name(d))&&!songs.some(s=>s.yt===d.yt||name(s)===name(d))))} // 補上存檔之後才新增的內建歌
const keepSongs=()=>{save("songs",songs.map(s=>({mine:0,...s})));save("known",DEF.map(name))};
let cfg=Object.assign({mode:"team",teams:["小羊隊","黑貓隊"],rounds:5,secs:15,level:1,prize:3000,flow:1,noad:1},load("cfg",{})); // prize：今天最多發多少紅包，0 是不發錢；per：唱對一題拿多少，own：per 是自己填的
if(!LEVELS[cfg.level])cfg.level=1;
if(!cfg.bar){cfg.bar=1;cfg.noad=1;cfg.flow=1;cfg.teams=cfg.teams.map(t=>({海賊隊:"小羊隊",忍者隊:"黑貓隊"})[t]||t)} // 從動漫版換過來的人：改用新玩法和新隊名
let G=null,keys={},timers=[],run=0;
const cats=()=>[...new Set([...DEFAULT_CATS,...songs.map(s=>s.cat)])].filter(c=>songs.some(s=>s.cat===c));
var tt;function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("on");clearTimeout(tt);tt=setTimeout(()=>t.classList.remove("on"),4000)}
function screen(...k){clear();wrap.hidden=true;$("#cover")?.remove();keys={};dirty=false;app.replaceChildren(...k);if(!$(".home"))enter();scrollTo(0,0)}
function clear(){run++;ear?.();timers.forEach(clearInterval);timers=[];if(P.ready)try{P.yt.pauseVideo();quiet(false)}catch{}}
// 每個畫面左上角都有「‹ 首頁」，手機的返回鍵也會回首頁。玩到一半離開，這一局會留著，首頁可以接著玩
let deep=false,popping=false,dirty=false,kept=load("game",null); // dirty：編輯畫面有還沒儲存的內容
const enter=()=>{if(!deep&&!popping){deep=true;history.pushState(null,"")}};
const stay=()=>dirty&&(dirty=false,toast("還沒按「儲存」。再按一次就放棄，直接離開"),true);
function leave(){playing=false;awake();if(G&&G.mode!=="demo"){keep();toast("先幫你暫停，按「繼續演唱」就能接著玩")}G=null;home()}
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
 deal:t=>{for(let i=0;i<5;i++)tone(t+i*.055,420+i*90,.08,{to:800+i*120,v:.09})}, // 唱片一張張跳出來
 sail:t=>{hiss(t,1.05,{f:350,to:1500,q:.8,v:.22,a:.35});drum(t,.3);drum(t+.24,.22,180);drum(t+.48,.34);bell(t+.98,key(5),.1)}, // 唱片轉起來
 chest:t=>{hiss(t,.12,{f:500,v:.2});tone(t,190,.16,{to:330,v:.12,type:"triangle"});for(let i=0;i<7;i++)bell(t+.13+i*.055,key(i+1),.09)}, // 選好歌
 go:t=>{drum(t,.55);drum(t+.17,.4,190);drum(t+.34,.6);brass(t+.34,392,.18);brass(t+.52,523,.5)}, // 開演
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
 if(f){const c=!plain&&view.spot;if(c){const k=Math.min(H*.66/(c.h*h),W*.44/(c.w*w)),px=x+c.cx*w,py=y+c.cy*h;f.style.transform=`translate(${W/2-x-k*(px-x)}px,${H/2-(y-b)-k*(py-y+b)}px) scale(${k})`;const q=$(".spot");if(q)Object.assign(q.style,{width:k*c.w*w*1.04+"px",height:k*c.h*h*1.06+"px"})}else f.style.transform=""}
 if(view.hide){const[a,z]=view.hide,[l,r]=view.hx||[0,1],X=view.hx?x+l*w:0;Object.assign(hider.style,{left:X+"px",width:(view.hx?(r-l)*w:W)+"px",right:"auto",top:y+a*h+"px",height:(z-a)*h+"px",fontSize:Math.min((z-a)*h*.5,H*.12,(view.hx?(r-l)*w:W)/7)+"px"})}}
addEventListener("resize",place);
const show=s=>{view=s;hider.hidden=true;place()};
function cover(...k){$("#cover")?.remove();if(k.length)document.body.append(el("div",{id:"cover"},...k));place()}
// 大螢幕上的字卡，後面有等化器在跳
const led=(k,...t)=>el("div",{class:"led "+k},el("div",{class:"eq"},Array.from({length:22},(_,i)=>el("i",{style:`--t:${.5+(i*37%11)/14}s;--h:${28+(i*53%60)}%;--d:-${(i*29%17)/10}s`}))),el("div",{class:"txt"},...t));
// 要接唱的星星：一排一句，一顆一個字，英文單字用長的。句子裡的停頓留一點空，太長的一段先從中間分好，放不下時才從那裡換行
const grid=g=>el("div",{class:"cells",role:"img","aria-label":g.map(l=>l.n+" 個字").join("，")},g.map(l=>{const parts=[[]];for(const k of l.cells)k==="gap"?parts.push([]):parts.at(-1).push(k);
 return el("div",{},parts.filter(a=>a.length).map(a=>{const m=a.length>6?Math.ceil(a.length/2):a.length;return el("span",{},[a.slice(0,m),a.slice(m)].filter(h=>h.length).map(h=>el("span",{},h.map(k=>el("i",{class:k})))))}))}));
// 排位置：手機直拿時，影片和按鈕佔掉的剩下來給星星，還有空位才讓主角站在下面。橫的和電視上主角有自己的位子
const FLAT=matchMedia("(max-height:520px) and (orientation:landscape)"), WIDE=matchMedia("(min-width:760px) and (min-height:521px) and (min-aspect-ratio:1/1)");
function arrange(){const g=$(".soup .cells"),st=$(".stage"),h=q=>$(q)?.offsetHeight||0;if(!st)return;const extra=g?h(".soup")-g.offsetHeight:h(".soup");
 if(WIDE.matches){st.classList.remove("nopal");return g&&fit(g,Math.max(80,innerHeight*.27-extra))}
 if(FLAT.matches)return g&&fit(g,st.clientHeight-h(".bar")-h(".ctl")-26-extra);
 const tv=$(".tv"),key=[st.clientHeight,innerWidth,h(".bar"),h(".ctl"),h("#tip"),extra].join();if(st.key===key&&st.cells===g)return;st.key=key;st.cells=g;st.style.removeProperty("--tvw");const w=tv.offsetWidth;
 // 矮的手機：星星太小就把影片縮一點，讓出位置。換你唱的那一頁要用手指點星星，所以要大一點，主角先讓一讓
 const tap=!!$(".aids"),big=tap?31:21,low=tap?88:104;
 for(let cut=0;;cut+=8){if(cut)st.style.setProperty("--tvw",w-cut*16/9+"px");const free=st.clientHeight-h(".bar")-tv.offsetHeight-h(".ctl")-12-extra,need=g?sum([...g.children].map(d=>d.querySelectorAll("i").length>9?58:38)):0,pal=free-need>=low;st.classList.toggle("nopal",!pal);if(g)fit(g,Math.max(36,pal?free-(tap?low:Math.max(low,Math.min(innerWidth*.62,(free-need)*.66))):free-2));
  if(!g||cut>=72||tv.offsetWidth<w*.75||parseFloat(g.style.getPropertyValue("--s"))>=big)return}}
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
const stopAll=()=>{timers.forEach(clearInterval);timers=[];ear?.();if(P.ready){P.yt.pauseVideo();quiet(false)}};
const hush=()=>{timers.forEach(clearInterval);timers=[];ear?.()}; // 要馬上接著播別的地方，就不用先暫停
// YouTube 每次換地方播，正中間都會留一個圖示，大約四秒才消失。要看的字剛好在正中間，就提早一點開始播，等圖示不見了再打開
const ahead=(cs,least)=>{const f=$("#yt"),W=f?.offsetWidth||0,H=W*9/16;return cs.some(c=>c&&Math.abs(c.cx-.5)*W<34+c.w*W/2&&Math.abs(c.cy-.5)*H<34+c.h*H/2)?4.4:least};
// 主角：小羊主唱（c）和黑貓主唱（n）。一張圖排好一格一格的動作，照時間換格子。[幾格, 每格幾毫秒]，每排四格
const MOVES={sing:[8,105],wait:[8,150],win:[8,80],nervous:[4,85],lose:[6,170]}, NAMES={c:"小羊主唱",n:"黑貓主唱"};
const act=(n,k)=>{if(!n||n.dataset.m===k)return;n.dataset.m=k;n.style.backgroundImage=`url(img/${n.dataset.w}-${k}.webp)`;n.style.backgroundSize="400% "+Math.ceil(MOVES[k][0]/4)*100+"%"};
setInterval(()=>{for(const n of document.querySelectorAll(".who1")){const[f,ms]=MOVES[n.dataset.m],i=Math.floor(performance.now()/ms)%f,r=Math.ceil(f/4);n.style.backgroundPosition=(i%4)/3*100+"% "+(r>1?Math.floor(i/4)/(r-1)*100:0)+"%"}},40);
const pic=(k,c="",alt="")=>el("img",{class:c,src:"img/"+k+".webp",alt,draggable:false});
const kind=(i=G?G.turn%G.teams.length:0)=>i%2?"n":"c"; // 單數隊是小羊、雙數隊是黑貓
const hero=(k,w=kind())=>{const s=el("div",{class:"who1",role:"img","aria-label":NAMES[w]});s.dataset.w=w;act(s,k);return el("div",{class:"hero"},s)};
// 樂團：石虎吉他、梅花鹿貝斯、藍鵲鍵盤、黑熊打鼓。每張圖 8 格：0-3 演奏、4-5 歡呼、6 停下來聽你唱、7 沒唱對
// [左右 %, 地板高度, 放大, 前後, 位子高的時候往後站多少, 圖寬, 腳下留白, 寬高比]，長度單位是舞台上的一公尺
const CREW={k:[12,1.15,.92,2,.30,4.19,.63,"420/454"],b:[67,1.62,.86,1,.42,4.79,.99,"420/454"],g:[30,.30,.96,4,.02,4.43,.79,"420/454"],s:[85,.36,.96,4,.03,4.99,.98,"420/454"]};
const PLAY={sing:[[0,1,2,3],125],wait:[[6],400],win:[[4,5],190],nervous:[[6],400],lose:[[7],400]};
const band=(k,w=kind())=>{const lead=el("div",{class:"who1",role:"img","aria-label":NAMES[w],style:"--x:50;--y:.12;--k:1.02"});lead.dataset.w=w;act(lead,k);
 const n=el("div",{class:"band"},...Object.entries(CREW).map(([id,[x,y,z,f,h,W,g,r]])=>{const m=el("div",{class:"mt",style:`--x:${x};--y:${y};--k:${z};--z:${f};--h:${h};--w:${W};--g:${g};--r:${r};background-image:url(img/m-${id}.webp)`});m.dataset.w=id;return m}),lead);n.dataset.m=k;return n};
setInterval(()=>{for(const b of document.querySelectorAll(".band")){const[f,ms]=PLAY[b.dataset.m];[...b.querySelectorAll(".mt")].forEach((m,i)=>{const k=f[(Math.floor(performance.now()/ms)+(f.length>1?i:0))%f.length];m.style.backgroundPosition=(k%4)/3*100+"% "+(k>3?100:0)+"%"})}},40);
const hop=n=>{n.classList.remove("pop");void n.offsetWidth;n.classList.add("pop")};
const mood=(k,t)=>{for(const n of document.querySelectorAll(".who1"))act(n,k);for(const n of document.querySelectorAll(".band"))n.dataset.m=k;const b=$(".pal .say");if(b&&t&&b.textContent!==t){b.textContent=t;hop(b)}};

for(const k of["c-wait","n-wait","n-sing","c-nervous","n-nervous","c-win","n-win","staron"])setTimeout(()=>{new Image().src="img/"+k+".webp"},2500); // 先載好，換動作才不會閃
// 掉金幣：大部分在字的後面，只有靠兩邊的幾個在前面，免得蓋住臉和字
const fx=(c,...k)=>{const n=el("div",{class:"fx "+c},...k);$("#app").append(n);return n};
const rain=n=>{const back=fx("back"),front=fx("");for(let i=0;i<n;i++){const near=i%4===0,c=pic(i%5?"coin":"staron","coin"),w=near?50+Math.random()*20:26+Math.random()*24,x=near?(Math.random()<.5?Math.random()*10-4:84+Math.random()*10):Math.random()*94;
 c.style.cssText=`left:${x}%;width:${w}px;animation-duration:${near?1.3+Math.random():2+Math.random()*1.8}s;animation-delay:${Math.random()*1.3}s;--r:${360+Math.random()*1300|0}deg;--z:${Math.random()*240-120|0}deg`;c.addEventListener("animationend",()=>c.remove());(near?front:back).append(c)}};
// 漫畫的集中線
const lines=(c="")=>fx("back "+c);
// 首頁
const LINES=["今晚的接歌王，就是你！","點歌嗎？我們全都會彈。","唱對有紅包，咩～","忘詞沒關係，我幫你打鼓。","全場觀眾都在等你喔！","喵，我只是暖場。"];
function home(){const g=restore();if(location.hash)history.replaceState(null,"",location.pathname+location.search);
 const say=el("div",{class:"say down pop"},LINES[0]),show=el("div",{class:"front"},band("sing",Math.random()<.5?"c":"n"),say);let n=0;
 show.onclick=()=>{n++;say.textContent=LINES[n%LINES.length];hop(say);sfx(n%2?"n":"c");mood(n%3===2?"win":"sing")};
 const mode=(k,c,p,a,b)=>el("button",{type:"button",class:"mode "+c,onclick:()=>{cfg.mode=k;setup()}},el("i",{class:"ic "+p}),el("b",{},a),el("small",{},b)), sound=()=>"音效："+(cfg.mute?"關":"開"), mute=btn(sound(),()=>{cfg.mute=cfg.mute?0:1;save("cfg",cfg);mute.textContent=sound();sfx("pick")},"line");
 screen(el("section",{class:"home"},pic("title","title","圍爐接歌王"),show,
  el("div",{class:"modes"},g&&btn("繼續演唱",()=>resume(g),"yes big full"),mode("team","go","mic","分隊對抗","輪流搶紅包"),mode("ladder","red","ten","挑戰十首","一隊連唱十首")),
  el("div",{class:"more"},btn("試唱一首",()=>demo(),"line"),btn("怎麼玩",()=>help(),"line"),btn("歌單",()=>list(),"line"),mute,TOUCH&&!APP&&btn("裝成 App",()=>help(),"line"),btn("動漫版",()=>{location.href="anime/"},"line"),btn("圍爐版",()=>{location.href="hotpot/"},"line"),document.fullscreenEnabled&&!TOUCH&&btn("全螢幕",()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen(),"line"))));fresh()}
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
// 開局：開演準備
function setup(){const t=el("section"),num=e=>+e.target.value.replace(/\D/g,"");const draw=()=>{const{solo,k,n,per,all,most}=plan(),T=cfg.prize,set=v=>{cfg.prize=Math.min(999999,Math.max(0,v||0));draw()},step=T<1000?100:T<5000?500:1000;
 const opt=(on,fn,...x)=>el("button",{type:"button",class:"opt","aria-pressed":String(on),onclick:()=>{fn();draw()}},...x), q=(a,b)=>el("div",{class:"q"},a,b&&el("small",{},b)), chip=(on,label,fn)=>el("button",{type:"button","aria-pressed":String(on),onclick:()=>{fn();draw()}},label);
 const box=(v,label,fn)=>el("input",{type:"text",inputMode:"numeric",value:v===""?"":v.toLocaleString(),placeholder:"金額","aria-label":label,onfocus:e=>e.target.select(),onkeydown:e=>e.key==="Enter"&&e.target.blur(),onchange:e=>fn(num(e))});
 const each=r=>lucky(T/k/r), pays=[10,5,3].filter((r,i,a)=>each(r)&&a.findIndex(x=>each(x)===each(r))===i);
 t.replaceChildren(topbar("開演準備"),el("div",{class:"slip"},
  q("今天準備發多少紅包？"),el("div",{class:"money"},btn("−",()=>set(T-step)),el("label",{},box(T,"紅包總額",set),T?"元":"不發錢，只比分數"),btn("＋",()=>set(T+step),"go")),
  el("div",{class:"chips six"},PRIZES.map(v=>chip(T===v,v?v.toLocaleString():"不發錢",()=>{cfg.prize=v}))),
  T>0&&(solo?el("p",{class:"plan"},"唱對一首拿 ",el("b",{},per.toLocaleString()+" 元"),"，十首都對就拿 "+most.toLocaleString()+" 元。沒唱對的不發。"):
   [q("唱對一題拿多少？","沒唱對的不發，留著"),el("div",{class:"pick3"},pays.map(r=>opt(!cfg.own&&n===r,()=>{cfg.own=0;cfg.rounds=r},el("b",{},each(r).toLocaleString()+" 元"),el("small",{},"每隊唱 "+r+" 首")))),
    el("label",{class:"own"},"自己填",box(cfg.own?per:"","唱對一題拿多少",v=>{cfg.own=v;draw()}),"元"),
    el("p",{class:"plan"},"每隊唱 ",el("b",{},n+" 首"),"，一共 "+all+" 題，大約 "+Math.max(5,Math.round(all*2/5)*5)+" 分鐘。全部唱對會發 ",el("b",{},most.toLocaleString()+" 元"),"。")]),
  el("hr"),q("怎麼比？"),el("div",{class:"pick2"},opt(!solo,()=>{cfg.mode="team"},el("i",{class:"ic mic"}),el("b",{},"分隊對抗"),el("small",{},"各隊輪流上台")),opt(solo,()=>{cfg.mode="ladder"},el("i",{class:"ic ten"}),el("b",{},"挑戰十首"),el("small",{},"一隊連唱十首"))),
  el("hr"),q("難度","要接唱幾句"),el("div",{class:"pick3"},LEVELS.map(([a,,b,c],i)=>opt(cfg.level===i,()=>{cfg.level=i},el("span",{class:"hots"},Array.from({length:i+1},()=>pic("staron"))),el("b",{},a),el("small",{},c),el("small",{},b)))),
  el("hr"),q(solo?"誰來挑戰？":"誰要上台？",solo?"":"2 到 6 隊"),(solo?cfg.teams.slice(0,1):cfg.teams).map((v,i)=>el("div",{class:"team"},el("input",{value:v,maxLength:10,"aria-label":"隊名 "+(i+1),oninput:e=>cfg.teams[i]=e.target.value}),!solo&&btn("移除",()=>{cfg.teams.splice(i,1);draw()},"",cfg.teams.length<=2))),
  !solo&&el("div",{class:"row",style:"margin-top:14px"},btn("加一隊",()=>{cfg.teams.push(["小孩隊","阿公阿嬤隊","姑姑隊","舅舅隊"].find(x=>!cfg.teams.includes(x))||"新隊伍");draw()},"",cfg.teams.length>=6)),
  el("hr"),!solo&&!T&&[q("每隊唱幾首？"),el("div",{class:"chips"},[3,5,8,10].map(v=>chip(cfg.rounds===v,v+" 首",()=>{cfg.rounds=v})))],
  q("唱到要接的地方","要接的幾句先變成「？？？」"),el("div",{class:"pick2"},opt(!!cfg.flow,()=>{cfg.flow=1},el("b",{},"再聽兩句"),el("small",{},"歌往下放兩句，再回來唱")),opt(!cfg.flow,()=>{cfg.flow=0},el("b",{},"馬上唱"),el("small",{},"歌一到就停"))),
  q("想多久？"),el("div",{class:"chips"},[10,15,20,30].map(v=>chip(cfg.secs===v,v+" 秒",()=>{cfg.secs=v}))),
  adfree().length>0&&[el("hr"),q("要唱哪些歌？","廣告是 YouTube 放的，遊戲關不掉"),el("div",{class:"chips"},chip(!!cfg.noad,"沒廣告的 "+adfree().length+" 首",()=>{cfg.noad=1}),chip(!cfg.noad,"全部 "+songs.length+" 首",()=>{cfg.noad=0}))]),
  el("div",{class:"row big",style:"justify-content:center;margin:26px 0 10px"},btn("開演！",begin,"go")))};draw();screen(t)}
function begin(){cfg.teams=cfg.teams.map((t,i)=>t.trim()||"第 "+(i+1)+" 隊");save("cfg",cfg);sfx("go");playing=true;awake();
 const{solo,n,per}=plan(),names=solo?cfg.teams.slice(0,1):cfg.teams;
 G={mode:cfg.mode,rounds:n,turn:0,total:cfg.prize,per,used:new Set(),teams:names.map(name=>({name,pts:0,cards:[],help:{...HELP}}))};board()}
const resume=g=>{G=g;$("#toast").classList.remove("on");playing=true;awake();G.judged?next():board()};
// 這一題判定過就換下一位；judged 是 2 代表那是最後一題
function next(){const last=G.judged===2;G.judged=0;G.deal=null;G.turn++;last?finish():board()}
const HELP={hint:3,pick:3,peek:1,replay:1,rescue:1}; // 每隊一局的求救次數
const team=()=>G.teams[G.turn%G.teams.length], dish=()=>G.turn+1, dishes=()=>G.rounds*G.teams.length;
const cash=v=>v.toLocaleString()+(G.total?" 元":" 分"), given=()=>sum(G.teams.map(t=>t.pts));
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
// 題組：點唱機裡一張唱片是一組歌。除了分類，還從歌名和歌手湊出特別題組。[封面的兩個顏色]
const LP={過年歌:["#ff3b30","#ffb52e"],長輩金曲:["#c98a2e","#7a3b1c"],台語金曲:["#19b58a","#0c5f7a"],台語對唱:["#ff6fa8","#a52a8e"],九〇年代:["#ffcf3a","#ff6a2a"],千禧女聲:["#ff8fd0","#8e4bff"],千禧男聲:["#3fa8ff","#2a3bc0"],千禧天團:["#8dff5a","#138a6a"],近年熱歌:["#5ff0ff","#5a3bff"],[MINE]:["#ffffff","#8fa0c8"]}, SPARE=[["#ff7a4a","#c01f6a"],["#7affd0","#1f7ac0"],["#ffe25a","#d0432a"],["#c79aff","#4a2ac0"]];
const SPECIAL=[["歌名有「愛」",/愛/],["歌名有「我」",/我/],["歌名有天氣",/[雨雪風雲霧晴虹]|太陽/],["歌名有動物",/[貓狗魚鳥蝶蟲馬牛羊虎龍豬兔鼠雞鴨燕蜂蛾]/],["歌名有數字",/[一二三四五六七八九十百千萬兩雙\d]/],["歌名有顏色",/[紅橙黃綠藍紫黑白灰青]/],["歌名有心",/心/],["歌名兩個字",/^..$/u],["歌名超過六個字",/^.{7,}$/u]];
// 今天唱哪些歌：選了「只唱沒廣告的」就只剩那些影片。有沒有廣告是影片主人和 YouTube 決定的，遊戲關不掉，只能挑。沒讀過字幕位置的（沒有 sub）先不出，不然一字提示翻不開
const adfree=()=>songs.filter(s=>s.noad&&s.sub), pool=()=>cfg.noad&&adfree().length?adfree():songs;
const fresh4=f=>pool().filter(s=>!G.used.has(s.id)&&f(s));
function themes(){const by={};for(const s of pool())by[s.artist]=(by[s.artist]||0)+1;
 const a=cats().map(c=>({name:c,songs:fresh4(s=>s.cat===c)})).filter(t=>t.songs.length),
  b=[...SPECIAL.map(([name,re])=>({name,songs:fresh4(s=>re.test(s.title))})),...Object.keys(by).filter(k=>k&&by[k]>=5).map(k=>({name:k+"專場",songs:fresh4(s=>s.artist===k)}))].filter(t=>t.songs.length>=3);
 return[a,b]}
function deal(){const[a,b]=themes(),q=shuffle(b).slice(0,2),p=shuffle(a).slice(0,6-q.length);let n=0;return shuffle([...p,...q]).map(t=>({...t,lp:LP[t.name]||SPARE[n++%4]}))}
const purse=()=>G.total&&el("div",{class:"purse"},pic("env"),"發了 "+given().toLocaleString()+" 元",el("i",{style:"--w:"+Math.min(100,given()/G.total*100)+"%"}),"還有 "+(G.total-given()).toLocaleString()+" 元");
const who=()=>el("div",{class:"who"},G.teams.map((t,i)=>el("div",{class:kind(i)+(t===team()?" on":"")},el("b",{},t.name),el("span",{},cash(t.pts)))));
const levels=()=>{const row=el("div",{class:"tabs"},LEVELS.map(([a,,,c],i)=>el("button",{type:"button","aria-pressed":String(cfg.level===i),"aria-label":a+"，"+c,onclick:()=>{cfg.level=i;save("cfg",cfg);row.replaceWith(levels())}},a)));return row};
// 點唱機：選一張唱片，唱片會轉起來
function board(){if(!pool().some(s=>!G.used.has(s.id))){G.used.clear();toast("歌單唱完一輪了，重新洗牌")}keep();
 const pan=el("div",{class:"juke"}),fill=()=>{G.deal=deal();sfx("deal");pan.classList.remove("taken");pan.replaceChildren(...G.deal.map((t,i)=>{const b=el("button",{type:"button",class:"lp",style:`--a:${t.lp[0]};--b:${t.lp[1]};--d:${i*.06}s`,onclick:()=>grab(b,t)},el("span",{class:"vinyl"}),el("span",{class:"cov"},el("b",{},t.name),el("small",{},t.songs.length+" 首")));b.dataset.own=1;return b}))};
 const grab=(n,t)=>{if(pan.classList.contains("taken"))return;pan.classList.add("taken");n.classList.add("got");sfx("sail");const my=run;setTimeout(()=>my===run&&picks(t),950)};
 fill();
 screen(el("section",{class:"boardp pick"},el("div",{class:"top"},homeBtn(),el("h2",{},"第 "+dish()+" 首",el("small",{},"共 "+dishes()+" 首")),G.turn>0&&twice("結算","確定結算",finish),el("span",{class:"tag"},pic("env"),cash(G.per))),who(),purse(),
  el("div",{class:"mid"},el("h2",{},team().name+"，點哪一張？")),pan,el("div",{class:"row foot"},levels(),btn("換一批",fill,"line"))))}
// 點唱機跳出三張歌卡，挑一首來唱
function picks(t){const three=shuffle([...t.songs]).slice(0,3);let open=false;
 screen(el("section",{class:"boardp"},el("div",{class:"top"},homeBtn(),el("h2",{},"第 "+dish()+" 首"),el("span",{class:"tag"},pic("env"),cash(G.per))),el("div",{class:"mid land",style:`--a:${t.lp[0]};--b:${t.lp[1]}`},el("span",{class:"vinyl spin"}),el("div",{},el("h2",{},t.name),el("p",{},team().name+"挑一首會唱的"))),
  el("div",{class:"plates"},three.map((s,i)=>{const w=total(goal(s,cfg.level)),b=el("button",{type:"button",class:"plate",onclick:()=>{if(open)return;open=true;b.classList.add("open");sfx("chest");G.used.add(s.id);keep();const my=run;setTimeout(()=>my===run&&song(s,t),620)}},el("span",{class:"no"},"ABC"[i]),el("div",{},el("b",{},s.title),el("small",{},s.artist+(w?"・接 "+w+" 個字":""))));b.dataset.own=1;return b})),
  el("div",{class:"row",style:"justify-content:center;margin:auto"},t.songs.length>3&&btn("換三首",()=>picks(t),"line"),btn("回點唱機",board,"line"))))}
// 唱給手機聽：手機把聲音變成字（iPhone 用 Apple 的、Android 和電腦用 Google 的語音辨識），再照順序填進星星。只認國語。遊戲不錄音，也不存聽到的字
const SR=window.SpeechRecognition||window.webkitSpeechRecognition, HEAR=45; // 一次最多聽幾秒
let ear=null, deaf=false; // ear：正在聽的話，叫它就會停；deaf：上一次什麼都沒聽到
const SAME=["妳你","她他它牠祂","的得地","在再","做作","裡里裏","著着","啊阿呀","哪那","份分","臺台","嗎嘛","喔哦噢","吧罷","煙菸"];
const akin=(a,b)=>a.toLowerCase()===b.toLowerCase()||SAME.some(t=>t.includes(a)&&t.includes(b));
const tokens=t=>(t.match(/[A-Za-z']+|\d|\p{Script=Han}/gu)||[]).map(c=>/\d/.test(c)?"零一二三四五六七八九"[c]:c);
// 把聽到的字排進 n 顆星星：認得的字（clue）當定位點，中間照順序填。回傳 Map(第幾顆 => 聽到的字)
function lineUp(T,n,clue){const m=T.length,S=[],B=[];for(let i=0;i<=m;i++){S.push([]);B.push([]);for(let j=0;j<=n;j++){if(!i&&!j){S[0].push(0);B[0].push("");continue}
  const c=[[i&&j?S[i-1][j-1]+(clue[j-1]?(akin(T[i-1],clue[j-1])?4:0):1):-1e9,"x"],[i?S[i-1][j]-.3:-1e9,"i"],[j?S[i][j-1]-(i===m?0:.2):-1e9,"j"]].reduce((a,b)=>b[0]>a[0]?b:a);S[i].push(c[0]);B[i].push(c[1])}}
 const out=new Map();for(let i=m,j=n;i||j;){const b=B[i][j];if(b==="x"){out.set(j-1,T[i-1]);i--;j--}else b==="i"?i--:j--}return out}
// 開始聽。on 每次聽到新的就叫一次，end 是聽完或出錯。手機一停頓就會自己結束，還沒按「唱完了」就接著聽
function hear(on,end){let all="",cur="",rec=null,off=false,live=false,closing=false,tries=0,got=false;const t0=Date.now();
 const finish=why=>{if(off)return;off=true;clearTimeout(cap);if(ear===quit)ear=null;try{rec?.abort()}catch{}deaf=!got;end(all+cur,why)}, quit=()=>{off=true;clearTimeout(cap);ear=null;try{rec?.abort()}catch{}}, stop=()=>{if(off||closing)return;closing=true;if(!live)return finish("");try{rec.stop()}catch{}setTimeout(()=>finish(""),900)}, cap=setTimeout(stop,HEAR*1e3);
 const go=()=>{rec=new SR();rec.lang="zh-TW";rec.interimResults=true;rec.continuous=!TOUCH;
  rec.onresult=e=>{if(off)return;cur=Array.from({length:e.results.length},(_,i)=>e.results[i][0].transcript).join("");if(cur)got=true;on(all+cur)};
  rec.onerror=e=>{if(e.error!=="aborted"&&e.error!=="no-speech")finish(e.error)};
  rec.onend=()=>{live=false;if(off)return;all+=cur;cur="";if(closing)return finish("");if(++tries>=4&&!got&&Date.now()-t0<4000)return finish("dead");setTimeout(()=>{if(!off&&!closing)go()},150)};
  try{rec.start();live=true}catch{finish("start")}};
 ear=quit;if(deaf&&IOS)try{const u=new SpeechSynthesisUtterance("嗯");u.volume=0;speechSynthesis.speak(u)}catch{} // iPhone 有時第二次就聽不到，先出個聲音可以叫醒它
 go();return stop}
// 一題：聽歌，要接的幾句變成「？？？」（影片照放，關掉聲音、蓋住字幕），歌再往下放兩句，然後停下來回到題目：想、求救、唱、對答案都在同一頁
const LEAD=3, BACK=4.5; // 提早幾秒開始播（先看歌名，等 YouTube 的按鈕消失）、對答案時倒回幾秒
const quiet=on=>{if(!P.ready||!!P.mute===on)return;P.mute=on;on?P.yt.mute():P.yt.unMute()};
function song(s,from){const ctl=el("div",{class:"ctl"}),soup=el("div",{class:"soup"}),h=team().help,demoing=G.mode==="demo",sos=G.sos;let helper=null; // helper：來救援的那一隊
 screen(el("section",{class:"stage"},el("div",{class:"bar"},homeBtn(),el("div",{class:"name"},el("b",{},s.title),el("span",{},s.artist)),el("span",{class:"tag"+(demoing?" dark":"")},sos?"救援":demoing?"試唱":[pic("env"),cash(G.per)])),
  el("div",{class:"tv"},el("div",{id:"slot"}),el("p",{id:"tip",role:"status",hidden:true})),el("div",{class:"pal "+kind()},band("sing"),el("div",{class:"say down"},"")),soup,ctl));
 const g=goal(s,G.level??cfg.level),clue=hints(s,g),spot=spots(s,g),words=total(g),can=k=>k in clue||k in spot,endAt=g.at(-1)?.at??null; // g：這一題要接唱的句子。沒數過字數的歌是空的，照舊只說「下一句」
 const quiz=quizzes(s,g), live=!!cfg.flow&&!!endAt&&!sos, [n1,n2]=phrases(s).slice(g.length).map(l=>l.at), one1=endAt?(endAt-s.cut)/g.length:0, tail=live?Math.min(endAt+14,Math.max(endAt+5,(n2??(n1??endAt+one1)+one1)+.2)):null, at=Math.max(0,s.start-LEAD); // tail：再往下兩句放到哪裡
 let phase="",cutAt=s.cut,remain=0,cells=null,when=[];
 const voice=!!SR&&words>0&&!/^台語/.test(s.cat), heard=new Map(); // heard：手機聽到的字，第幾顆星星 => 字
 const skip=()=>demoing?demo(G.n+1):from&&from.songs.some(x=>!G.used.has(x.id))?picks({...from,songs:from.songs.filter(x=>!G.used.has(x.id))}):board();
 const setCtl=(...k)=>{ctl.replaceChildren(...k.flat().filter(Boolean));place()}, say=(...t)=>{soup.querySelector(".hint")?.replaceChildren(...t);place()};
 const stars=(t,on)=>{cells=on&&words?grid(g):null;if(cells){const all=cells.querySelectorAll("i");if(h.hint!=null){cells.onclick=tapStar;all.forEach((n,k)=>{if(can(k))n.append(el("b",{class:"ask1"},"?"),k in clue?el("b",{class:"ch"+(clue[k].length>1?" en":"")},clue[k]):el("b",{class:"ch eye"},"再看"))})}shown.forEach(k=>all[k].classList.add("show"));paint()}soup.replaceChildren(el("div",{class:"hint"},...t),...(cells?[cells]:[]),...(cells&&phase==="listen"&&(demoing||!G.turn)?[el("small",{},"一顆星星一個字")]:[]));place()};
 P.err=()=>{phase="error";stopAll();cover(led("lose",el("div",{class:"t1"},"這支影片不能播"),el("div",{class:"t2"},"可能被下架了，換一首")));mood("lose","換一首，不扣求救");setCtl(btn("換下一首",skip,"go"));keys={}};
 P.wait=on=>{if(phase==="listen")mood(on?"wait":"sing",on?"歌快來了，先深呼吸":"聽好喔，等一下就換你");if((phase==="blank"||phase==="tail")&&!on)veil()};
 const turn=()=>helper?[helper.name+"來救援，唱對"+(G.total?"平分紅包":"都得分")]:words?["換"+(sos?"你":team().name)+"唱 ",el("b",{},String(words))," 個字"]:["下一句，換"+team().name+"！"];
 // 聽到的字寫在藍色的星星上；對答案翻面以後，記得的字換成正確的，其他的還是寫聽到的
 const paint=()=>cells?.querySelectorAll("i").forEach((n,k)=>{for(const b of n.querySelectorAll(".hw,.mine"))b.remove();const c=heard.get(k);n.classList.toggle("heard",!!c);if(c){const en=c.length>1?" en":"";n.append(el("b",{class:"hw"+en},c));if(!(k in clue))n.append(el("b",{class:"ch mine"+en},c))}});
 // ---- 求救 ----
 const shown=new Set(), tried=new Set(), left=()=>[...Array(words).keys()].filter(k=>can(k)&&!shown.has(k)).length, quizLeft=()=>quiz.filter(q=>!tried.has(q)&&[...q.w].some((_,j)=>!shown.has(q.k+j)));
 const aid=(k,ic,t,d,fn,off)=>{const b=el("button",{type:"button",class:"aid "+k,disabled:!h[k]||!!off,onclick:fn},el("span",{class:"ai"},ic),el("b",{},t),el("small",{},h[k]?off||d:"用過了"));b.dataset.own=1;return b}, spend=(k,snd,fn)=>()=>{h[k]--;keep();sfx(snd);fn()};
 const helps=()=>{const hint=cells&&h.hint!=null&&aid("hint","字","一字提示","剩 "+h.hint+" 次",()=>{sfx("pick");cells.classList.toggle("ask");mood("wait",cells.classList.contains("ask")?"點任何一顆星星，翻開那個字":"一顆星星一個字")},left()?"":"翻完了");
  const pick=cells&&h.pick!=null&&aid("pick","ABC","三選一","剩 "+h.pick+" 次",spend("pick","pick",pickOne),quizLeft().length?"":quiz.length?"都選過了":"這首沒有");
  return(hint||pick||!demoing)&&el("div",{class:"aids"},hint,pick,!demoing&&[aid("peek",icon("eye"),"偷看一眼","看一秒",spend("peek","peek",peek)),aid("replay",icon("again"),"再聽一次","從頭放",spend("replay","again",()=>{stopAll();listen()})),aid("rescue",icon("people"),"找人救援","請人幫唱",()=>{sfx("pick");rescue()})])};
 // 「？？？」和「再聽兩句」的大螢幕
 const veil=()=>cover(phase==="tail"?led("sing",el("div",{class:"t1 notes"},el("span",{},"♪"),el("span",{},"♫"),el("span",{},"♪")),el("div",{class:"t2"},"歌再放兩句，等一下回來唱")):led("wait",el("div",{class:"t1 qqq"},el("span",{},"？"),el("span",{},"？"),el("span",{},"？")),el("div",{class:"t2"},"這 "+words+" 個字，等一下"+(helper?helper.name:demoing?"你":team().name)+"唱")));
 // 星星跟著歌往前走：唱到哪一個字，那一顆就跳一下
 const march=c=>cells?.querySelectorAll("i").forEach((n,k)=>{const on=c>=(when[k]??1e9)-.05,past=c>=(when[k+1]??endAt)-.05;n.classList.toggle("now",on&&!past);n.classList.toggle("past",on&&past)});
 // iPhone 有時候一打開聲音，影片就自己停下來，幫它按一下播放
 const nudge=()=>{for(const t of[350,900])timers.push(setTimeout(()=>{if(phase==="tail"&&P.yt.getPlayerState?.()===2)P.yt.playVideo()},t))};
 const listen=()=>{phase="listen";heard.clear();quiet(false);let card=true;when=times(s,g,s.cut);mood("sing",demoing?"先聽歌，等一下換你唱":"聽好喔，等一下就換你");
  stars(words?["等一下，"+(sos?"看你會不會接 ":(demoing?"你":team().name)+"要唱 "),el("b",{},String(words))," 個字"]:["歌停下來，"+team().name+"接下一句"],true);cover(led("sing",el("div",{class:"t1"},s.title),el("div",{class:"t2"},s.artist)));
  const early=!words&&!demoing;setCtl(early&&btn(["現在停",kbd("空白鍵")],cut,"go"),early&&btn("重播",()=>{stopAll();listen()},"line"));keys=early?{" ":cut}:{}; // 有星星的歌要停在數好的地方，不能提早停
  playFrom(s,at,live?tail:s.cut,live?ask:cut,c=>{if(card){P.yt.setVolume(Math.min(100,Math.max(15,(c-at)*50)));if(c>=at+LEAD){card=false;P.yt.setVolume(100);cover()}}
   if(phase==="listen"){hider.hidden=!(s.hide&&c>=s.hideAt);if(live&&c>=s.cut-.05){phase="blank";quiet(true);veil();say("先記住：這裡少了 ",el("b",{},String(words))," 個字");mood("wait","咦？字幕不見了！");sfx("stop");setCtl(btn(["不等了，現在唱",kbd("空白鍵")],ask,"line"));keys={" ":ask}}}
   if(phase==="blank"){march(c);if(c>=endAt+.05){phase="tail";cells?.querySelectorAll("i").forEach(n=>n.classList.remove("now","past"));veil();quiet(false);nudge();say("歌接下去了，想想前面那 ",el("b",{},String(words))," 個字");mood("sing","邊聽邊想，前面唱什麼？")}}},15)};
 function cut(){if(phase!=="listen")return;const c=P.ready?P.yt.getCurrentTime():0;if(c<=s.start+.5||c>s.cut+8)return;stopAll();cutAt=c;turnUp()}
 function ask(){if(phase!=="blank"&&phase!=="tail")return;stopAll();cutAt=s.cut;cells?.querySelectorAll("i").forEach(n=>n.classList.remove("now","past"));turnUp()}
 function turnUp(){phase="sing";sfx("stop");remain=(sos?60:cfg.secs)+Math.max(0,Math.round(g.length>1&&endAt?endAt-g[0].at:4*(g.length-1)));stars(turn(),true);count()}
 // 題目頁：大螢幕倒數，中間是要唱的星星，下面是求救和對答案
 function count(){phase="sing";hider.hidden=true;const num=el("div",{class:"sec"},String(remain)),ring=el("div",{class:"ring"},num);cover(led("wait",el("div",{class:"t1"},heard.size?"記下來了！":"換你唱！"),ring));if(remain>5||demoing)mood("wait",words?"忘詞了？下面都可以求救":"接下一句，唱完按下面");
  setCtl(helps(),voice&&btn([icon("mic"),heard.size?"再唱一次":"唱給手機聽"],()=>load("mic",0)?listenTo():micAsk(),"mic"),btn([voice?"對答案":"唱完了，對答案",kbd("空白鍵")],reveal,"go"));
  keys={" ":reveal};timers.push(setInterval(()=>{if(remain<=0)return;remain--;num.textContent=remain;if(remain===5&&!demoing)mood("nervous","快點快點！");ring.classList.toggle("hurry",remain<=5&&remain>0);if(remain<=5&&remain>0)sfx("tick");if(!remain){sfx("late");num.textContent="時間到";ring.classList.add("over")}},1000))}
 // 唱給手機聽：第一次先說清楚聲音會去哪裡，按了才開麥克風
 function micAsk(){phase="ask";hush();keys={};cover(led("wait",el("div",{class:"t1"},"唱給手機聽"),el("div",{class:"t2"},"手機聽到什麼，就把字填進星星")));mood("wait","等一下會問能不能用麥克風，按「允許」");
  setCtl(btn("好，開始聽",()=>{save("mic",1);listenTo()},"yes"),btn("先不用",()=>count(),"line"),el("p",{class:"small mice"},"聲音會傳給 "+(IOS?"Apple":"Google")+" 變成字。遊戲不錄音，也不會留下來。"))}
 function listenTo(){phase="voice";hush();heard.clear();paint();const big=el("div",{class:"t1 ear"},"唱吧，我在聽！");cover(led("sing",big,el("div",{class:"t2"},"靠近手機，慢慢清唱最準")));mood("sing","我幫你記下來");say("聽到的字會寫在星星上");
  const stop=hear(t=>{if(phase!=="voice")return;big.textContent=t.trim().slice(-14)||"唱吧，我在聽！";heard.clear();lineUp(tokens(t),words,clue).forEach((c,k)=>heard.set(k,c));paint()},(t,why)=>{if(phase!=="voice")return;
   if(why&&!heard.size)return noEar(why);remain=Math.max(remain,12);count();if(heard.size){sfx("row");say("手機聽到 ",el("b",{},String(heard.size))," 個字，藍色的是你唱的");mood("win","對不對？按「對答案」")}else{say(...turn());mood("lose","沒聽到，靠近一點再唱一次")}});
  setCtl(btn(["唱完了",kbd("空白鍵")],stop,"go"));keys={" ":stop}}
 // 不能聽的時候，說清楚是哪裡擋住、要怎麼打開
 function noEar(why){phase="ask";const block=/not-allowed/.test(why), [a,b]=why==="network"?["網路不穩，聽不到","先自己唱，大家一起判"]:why==="audio-capture"?["找不到麥克風","先自己唱，大家一起判"]:IOS&&APP?["App 裡面聽不到","用 Safari 打開這個遊戲，就可以唱給手機聽"]:INAPP?["這裡面聽不到","改用 Safari 或 Chrome 打開，就可以唱給手機聽"]:block?["麥克風沒有打開",IOS?"打開「設定」的「一般」，按「鍵盤」，把「啟用聽寫」打開":"按網址旁邊的圖示，把麥克風改成「允許」"]:["這支手機現在聽不到","先自己唱，大家一起判"];
  cover(led("lose fold",el("div",{class:"t1"},a),el("div",{class:"t2"},b)));mood("lose","沒關係，自己唱也可以");say(...turn());
  setCtl(btn("自己唱",()=>{remain=Math.max(remain,12);count()},"go"),IOS&&APP?btn("用 Safari 打開",()=>{navigator.clipboard?.writeText(OPEN).then(()=>toast("沒有跳過去的話，網址複製好了，打開 Safari 貼上"),()=>{});location.href="x-safari-"+OPEN},"line"):btn("再試一次",listenTo,"line"))}
 // 三選一：挑一句，大螢幕寫出少了哪個詞，三個詞選一個。選對就把那幾顆星星翻開
 function pickOne(){const q=quizLeft()[0],l=g[q.line],from=g.slice(0,q.line).reduce((t,x)=>t+x.n,0),opts=shuffle([...q.opts]),all=[...cells.querySelectorAll("i")];phase="pick";hush();keys={};cells.classList.remove("ask");tried.add(q);
  [...q.w].forEach((_,j)=>all[q.k+j].classList.add("miss"));const line=()=>el("div",{class:"gap",style:"--n:"+l.n},Array.from({length:l.n},(_,j)=>{const k=from+j,hole=k>=q.k&&k<q.k+q.w.length;return el("i",{class:hole?"hole":""},hole?"？":shown.has(k)&&clue[k]||"・")}));
  cover(led("wait",el("div",{class:"t2"},(g.length>1?"第 "+(q.line+1)+" 句":"這一句")+"，少了哪個詞？"),line()));mood("wait","選一個，選對就翻開");
  const go=(b,w)=>{if(phase!=="pick")return;phase="picked";keys={};for(const n of b.parentNode.children)n.disabled=n!==b;const ok=w===q.w;b.classList.add(ok?"right":"wrong");all.forEach(n=>n.classList.remove("miss"));
   if(ok){document.querySelectorAll("#cover .hole").forEach((n,j)=>{n.textContent=q.w[j]});[...q.w].forEach((_,j)=>{shown.add(q.k+j);setTimeout(()=>{all[q.k+j].classList.add("show");sfx("star",j+3)},j*140)});mood("win","答對了，是「"+q.w+"」！")}else{sfx("late");mood("lose","不是「"+w+"」，剩下兩個裡面有一個對")}
   const my=run;setTimeout(()=>my===run&&phase==="picked"&&count(),ok?1300:1700)};
  setCtl(el("div",{class:"abc"},opts.map((w,i)=>{const b=el("button",{type:"button",onclick:()=>go(b,w)},el("span",{class:"no"},"ABC"[i]),el("b",{},w));b.dataset.own=1;return b})))}
 // 一字提示：點哪一顆星星，就翻開那個字。記得第一個字的直接寫出來；其他的字把影片上的字幕放大，只露出那一個。翻過的可以再看，不用次數
 function tapStar(e){if(phase!=="sing"){if(phase==="listen"||phase==="blank"||phase==="tail")toast("先聽歌，歌停下來就可以翻字");return}const all=[...cells.querySelectorAll("i")],far=n=>{const r=n.getBoundingClientRect();return Math.hypot(e.clientX-r.x-r.width/2,e.clientY-r.y-r.height/2)},k=all.reduce((a,n,i)=>far(n)<far(all[a])?i:a,0);
  if(far(all[k])>Math.max(34,all[k].offsetWidth))return;if(!can(k))return toast([...all.keys()].some(can)?"這個字看不清楚，換一顆有「？」的":"這首歌沒有提示字");if(shown.has(k))return k in clue?0:zoom(k);
  if(!h.hint)return toast("一字提示用完了");h.hint--;shown.add(k);keep();cells.classList.remove("ask");ctl.querySelector(".aids")?.replaceWith(helps());
  if(!(k in clue))return zoom(k);all[k].classList.add("show");sfx("star",4);mood("win","是「"+clue[k]+"」！想起來了嗎？")}
 // 放大影片上的一個字，看一秒半，再回到題目
 function zoom(k){const c=spot[k];let open=false;phase="spot";hush();keys={};hider.hidden=true;setCtl();mood("nervous","翻開第 "+(k+1)+" 個字…");cover(led("nervous",el("div",{class:"t1"},"翻字中…")));quiet(true);
  const end=()=>{if(phase!=="spot")return;stopAll();show(s);cells?.querySelectorAll("i")[k]?.classList.add("show");count();mood("win","想起來了嗎？")};
  playFrom(s,Math.max(0,c.t-ahead([c],1)),c.t+c.d,end,t=>{if(open||t<c.t-.05||P.ad)return;open=true;cover(el("div",{class:"spot"}),el("div",{class:"which"},"第 "+(k+1)+" 個字"));$("#cover").classList.add("hole");view={...s,spot:c};place();sfx("star",4)},0)}
 // 找人救援：請別隊幫唱（唱對平分紅包）、現場一起唱、傳 LINE 給不在場的人。選好才算用掉
 function rescue(){phase="ask";stopAll();keys={};hider.hidden=true;mood("lose","救命啊，誰會唱？");cover(led("lose",el("div",{class:"t1"},"救命啊！"),el("div",{class:"t2"},"要找誰？")));
  const use=(more,say1,snd="clone")=>{h.rescue=0;keep();remain=Math.max(0,remain)+more;sfx(snd);count();mood("win",say1)}, others=G.teams.filter(t=>t!==team());
  const ask=el("div",{class:"asks"},others.map(t=>{const b=el("button",{type:"button",class:"go",onclick:()=>{helper=t;use(20,t.name+"來救援了！");say(...turn())}},"請"+t.name,el("small",{},G.total?"唱對平分紅包":"唱對都得分"));b.dataset.own=1;return b}),
   el("button",{type:"button",class:"yes",onclick:()=>use(20,"全場大合唱！")},"現場一起唱",el("small",{},"多 20 秒")),
   el("button",{type:"button",class:"line",onclick:async()=>{if(await callFor(s,g))use(60,"傳出去了，等一下回音","peek")}},"傳 LINE 求救",el("small",{},"多 60 秒")),btn("先不用",()=>count(),"line"));for(const b of ask.children)b.dataset.own=1;setCtl(ask)}
 // 偷看：靜音放一秒多的下一句，看一眼影片上的字幕再蓋起來
 function peek(){phase="peek";hush();keys={};setCtl();mood("nervous","快看，只有一眼！");cover(led("nervous",el("div",{class:"t1"},"看好喔！")));quiet(true);let open=false;const end=()=>{if(phase!=="peek")return;stopAll();count()};
  playFrom(s,Math.max(0,cutAt-ahead(Object.values(spot).slice(0,g[0]?.n),1)),cutAt+1.6,end,t=>{if(open||t<cutAt+.05||P.ad)return;open=true;cover()},0);hider.hidden=true}
 // 對答案：原唱唱到哪個字，那顆星星就翻過來，叮一聲。一句裡越後面音越高，唱完最後一顆就停
 const pitch=g.flatMap(l=>Array.from({length:l.n},(_,j)=>j));
 function light(c){if(!cells||!endAt)return;let hit=-1;cells.querySelectorAll("i").forEach((n,k)=>{if(c+.06>=(when[k]??1e9)&&!n.classList.contains("on")){n.classList.add("on");hit=k}});if(hit>=0)sfx("star",pitch[hit])}
 const original=()=>{phase="reveal";stopAll();cover();cells?.querySelectorAll("i").forEach(n=>n.classList.remove("on","now","past"));when=times(s,g,cutAt);heard.size?say("藍字是你唱的，和影片上的字幕比一比"):say("聽原唱對答案");mood("nervous","對答案，好緊張…");playFrom(s,Math.max(0,cutAt-BACK),endAt,()=>{if(!endAt)return;stopAll();cells?.querySelectorAll("i").forEach(n=>n.classList.add("on"));sfx("row");cover(led("nervous",el("div",{class:"t1"},"唱對了嗎？"),el("div",{class:"t2"},words+" 個字都對才算")));mood("nervous","大家一起判！")},light)};
 function reveal(){if(phase!=="sing")return;original();judge()}
 function judge(){if(sos){setCtl(btn("再聽一次",original,"go"),btn("看影片",()=>open(ytUrl(s.yt,s.cut-8),"_blank"),"line"),btn("我也要玩",goHome,"line"));keys={};mood("win","快打電話告訴他們！");return}
  setCtl(btn(["唱對了",kbd("Y")],()=>result(s,true,helper),"yes"),btn(["沒唱對",kbd("N")],()=>result(s,false),"no"),btn("再聽原唱",original,"line"),!TOUCH&&!words&&btn("以後都停在這裡",()=>{Object.assign(s,{mine:1,cut:Math.round(cutAt*10)/10});s.start=Math.min(s.start,Math.max(0,s.cut-10));keepSongs();toast("記住了，《"+s.title+"》停在 "+s.cut+" 秒")},"line"));
  keys={y:()=>result(s,true,helper),n:()=>result(s,false)}}
 listen()}
function result(s,ok,helper){P.err=null;sfx(ok?"win":"lose");const w=kind();
 const yell=el("div",{class:"shout"},ok?"唱對了！":"差一點！"),show=(...k)=>{screen(el("section",{class:"res"+(ok?" win":"")},el("div",{class:"act"},band(ok?"win":"lose",w)),yell,...k));lines(ok?"gold":"gloom");if(ok)rain(26)};
 if(G.mode==="demo"){G=null;playing=false;awake();return show(el("p",{},ok?"正式玩的時候，唱對就拿到這一題的紅包。":"沒關係，正式玩的時候再拚回來。"),el("p",{},"正式玩的時候，還可以「偷看一眼」「再聽一次」「找人救援」。"),el("div",{class:"row big",style:"justify-content:center"},btn("正式開演",setup,"go"),btn("再試唱一首",()=>demo(),"line"),btn("回首頁",goHome,"line")))}
 const t=team(),half=helper&&G.total?Math.floor(G.per/2):0,mine=G.per-half;if(ok){t.pts+=mine;t.cards.push(s);if(helper){helper.pts+=half||G.per;helper.cards.push(s)}}
 const last=dish()>=dishes();G.judged=last?2:1;keep();
 show(ok?el("div",{class:"bag"},pic("env"),el("div",{},t.name+"拿到",el("strong",{},cash(mine)),helper&&el("small",{},helper.name+"來救援，拿 "+cash(half||G.per)),!helper&&t.cards.length>1&&el("small",{},"今天一共 "+cash(t.pts)))):el("p",{class:"big"},G.total?"這一題的紅包先收回來":"沒關係，下一首再來"),
  btn(last?"看今晚的接歌王":["下一首",kbd("空白鍵")],next,"go big"));keys={" ":next}}
// 結算：每隊一張演唱會海報，上面是贏到的紅包
function finish(){playing=false;awake();drop();$("#toast").classList.remove("on");const who=G.teams.map((t,i)=>({...t,w:kind(i)})),r=who.sort((a,b)=>b.pts-a.pts),top=r.filter(t=>t.pts===r[0].pts),out=given(),solo=G.mode==="ladder";
 const msg=solo?r[0].name+"帶走 "+cash(r[0].pts):out===0?"今晚大家都忘詞了":top.length>1?top.map(t=>t.name).join("、")+"平手！":r[0].name+"是今年接歌王！",d=new Date(),king=t=>out>0&&top.includes(t);
 screen(el("section",{class:"fin"},topbar("結算"),el("div",{class:"mid"},el("h2",{class:"win1"},msg)),
  el("div",{class:"posters"+(r.length===1?" one":"")},r.map((t,i)=>el("div",{class:"poster"+(king(t)?" king":"")},el("h3",{},king(t)?"今晚主唱":"特別來賓"),el("div",{class:"photo"},hero(king(t)?"win":out?"wait":"lose",t.w)),el("b",{class:"nm"},t.name),el("small",{},t.cards.length?"唱對 "+t.cards.length+" 首":"還在開嗓，明年再來"),el("strong",{},cash(t.pts)),king(t)&&!solo&&el("span",{class:"seal"},"接歌王")))),
  el("div",{class:"bill"},el("p",{class:"date"},"圍爐接歌王　"+d.getFullYear()+" 年 "+(d.getMonth()+1)+" 月 "+d.getDate()+" 日"),
   ...(G.total>0?[["準備的紅包",G.total],["發出去",out],["還剩下",G.total-out]].map(([a,v])=>el("div",{class:"sum"},el("span",{},a),el("span",{},v.toLocaleString()+" 元"))):[]),
   r.some(t=>t.cards.length)&&el("details",{},el("summary",{},"唱對哪些歌"),r.filter(t=>t.cards.length).map(t=>el("p",{},el("b",{},t.name+"："),t.cards.map(c=>c.title).join("、"))))),
  el("div",{class:"row big",style:"justify-content:center;margin:18px 0"},btn("再開一場",setup,"go"),btn("回首頁",goHome,"line"))));lines(out?"gold":"gloom");if(out)rain(34);G=null;sfx(out?"end":"lose")}
// 試唱：拿一首歌走一遍，不計分，也不影響玩到一半的那一局
const DEMOS=["大海","掌聲響起","玫瑰少年"];
function demo(n=0){G={mode:"demo",n,turn:0,rounds:1,total:0,per:0,used:new Set(),teams:[{name:"你",pts:0,cards:[],help:{hint:HELP.hint,pick:HELP.pick}}]};playing=true;awake();song(DEF.find(d=>d.title===DEMOS[n%DEMOS.length])||DEF[0])}
// 傳 LINE 求救：對方點開就聽得到這一題，停在同一個地方。自己加的歌對方沒有，改給 YouTube 連結
const callFor=async(s,g)=>{const own=!DEF.some(d=>d.yt===s.yt&&d.cut===s.cut),n=total(g),text="救命！《"+s.title+"》停下來以後"+(n?"，接下來 "+n+" 個字":"")+"怎麼唱？點開聽聽看，快打電話告訴我",url=own?ytUrl(s.yt,Math.max(0,s.cut-12)):OPEN+"&sos="+s.yt+"&lv="+(G.level??cfg.level);
 try{if(navigator.share)await navigator.share({title:"圍爐接歌王",text,url});else{await navigator.clipboard.writeText(text+"："+url);toast("求救訊息複製好了，貼到 LINE 傳出去")}return true}catch(e){if(e.name!=="AbortError")toast("這支手機不能分享，直接打電話吧");return false}};
// 從求救連結進來的人：先看到誰在求救，按一下才開始放歌
function sos(yt,lv){const s=DEF.find(d=>d.yt===yt);if(!s){home();return toast("這首歌找不到了，請他們再傳一次")}const level=Math.min(2,Math.max(0,+lv||0)),n=total(goal(s,level));
 screen(el("section",{class:"res sos"},el("div",{class:"act"},band("lose","c")),el("div",{class:"shout"},"救救我們！"),el("p",{class:"big"},"《"+s.title+"》停下來以後"+(n?"，接下來 "+n+" 個字":"")+"怎麼唱？"),el("p",{},"會唱的話，快打電話或回 LINE 告訴他們。"),btn("聽這一題",()=>{G={mode:"demo",sos:true,level,turn:0,rounds:1,total:0,per:0,used:new Set(),teams:[{name:"你",pts:0,cards:[],help:{hint:HELP.hint,pick:HELP.pick}}]};playing=true;awake();song(s)},"go big"),btn("回首頁",goHome,"line")));lines("gloom")}
// 使用教學。網址後面加 #help 會直接打開這一頁
let installer=null, dev=IOS?"iPhone":TOUCH?"Android":"電腦"; // installer：Android 的 Chrome 准許安裝時給的，拿來做「安裝」按鈕
addEventListener("beforeinstallprompt",e=>{e.preventDefault();installer=e;$("#h-app")?.replaceWith(howInstall())});
addEventListener("appinstalled",()=>{installer=null;toast("裝好了，到主畫面找「接歌王」")});
const ICONS={mic:"M12 3a3.2 3.2 0 0 0-3.2 3.2v5a3.2 3.2 0 0 0 6.4 0v-5A3.2 3.2 0 0 0 12 3M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7",share:"M12 15V3M8 7l4-4 4 4M8 10H5v11h14V10h-3",more:"M5 12h.01M12 12h.01M19 12h.01",dots:"M12 5v.01M12 12v.01M12 19v.01",plus:"M4 4h16v16H4zM12 8v8M8 12h8",eye:"M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12zM12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6",again:"M4.5 4.5v5.2h5.2M5 9.5A8 8 0 1 1 4 13.5",people:"M9 11.5a3.7 3.7 0 1 0 0-7.4 3.7 3.7 0 0 0 0 7.4M2.5 20.5c0-4 2.9-6 6.5-6s6.5 2 6.5 6M18.5 7.5v7M15 11h7"};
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
 el("div",{class:"panel",id:"h-play"},el("h3",{},"怎麼玩"),steps("選怎麼比。「分隊對抗」各隊輪流上台，「挑戰十首」一隊連唱十首。","填今天準備發多少紅包，選唱對一題拿多少，打上隊名，按「開演」。","輪到的那一隊在點唱機挑一張唱片，再挑一首會唱的歌。","歌唱到一半，大螢幕會變成「？？？」，那幾句的聲音和字幕都藏起來。歌再往下放兩句，然後停下來。","回到題目：一顆星星一個字，把藏起來的那幾句唱出來。忘詞就用下面的求救。","唱完按「對答案」，聽原唱、看字幕。大家判斷，按「唱對了」或「沒唱對」。國語歌也可以按「唱給手機聽」，手機會把聽到的字寫在星星上。","唱對就拿走這一題的紅包，沒唱對就不發，換下一隊。","最後每一隊都有一張演唱會海報，上面是贏到的紅包。"),
  el("p",{},"不想等的話，看到「？？？」就按「不等了，現在唱」。開演前也可以改成「馬上唱」，歌一到就停。"),
  el("p",{},"難度有三種："+LEVELS.map(([t,,d])=>t+d).join("，")+"。點唱機下面隨時可以換，輪到長輩或小孩就選簡單。"),
  el("p",{},"卡住的時候可以求救："),el("dl",{},[["一字提示","點任何一顆星星，就會翻開那個字，每隊一局 3 次。翻過的可以再點一次看。"],["三選一","少了一個詞，從三個裡面選一個。選對就翻開，每隊一局 3 次。"],["偷看一眼","看一下下一句的字幕，每隊一局 1 次。"],["再聽一次","歌從頭再放一遍，每隊一局 1 次。"],["找人救援","請別隊幫唱，唱對兩隊平分紅包。也可以現場大家一起唱，或傳 LINE 給不在場的親戚，他們點開就聽得到這一題。每隊一局 1 次。"]].flatMap(([q,a])=>[el("dt",{},q),el("dd",{},a)])),el("p",{},"遊戲只幫忙記帳，紅包還是要大人自己包。"),btn("試唱一首",()=>demo(),"go")),
 el("div",{class:"panel",id:"h-add"},el("h3",{},"怎麼加歌"),steps("打開 YouTube，找到想加的歌。選畫面上有歌詞的，大家才看得到答案。","按影片下面的「分享」，再按「複製連結」。","回到遊戲，按「歌單」，再按「加一首」，貼上連結。","歌會開始播，聽到要停的地方，按「停在這裡」。","想要有星星，就填後面幾句各有幾個字。不填也能玩。","確認歌名，按「儲存」。"),
  el("p",{},"加好的歌在「"+MINE+"」這一類，只有你這支手機看得到。想讓大家都有，把 YouTube 連結傳給分享這個遊戲給你的人。"),btn("加一首",()=>edit(null),"go")),
 el("div",{class:"panel",id:"h-ask"},el("h3",{},"遇到問題"),el("dl",{},[["歌沒有自己開始","點一下影片。手機的第一首歌要親手點，才會有聲音。"],["沒有聲音","把手機音量調大，也看看有沒有開靜音。iPhone 開靜音時，歌還有聲音，音效會不見。"],["音效太吵","首頁的「音效」按一下就關掉，歌不受影響。"],["不小心離開了","首頁按「繼續演唱」，紅包都還在。"],["還是跳出廣告","廣告是 YouTube 放的，遊戲關不掉。遊戲平常只挑沒掛廣告的影片，如果還是遇到，按「略過」就會接著唱。"],["手機聽不到我唱","靠近手機、慢慢清唱，歌聲比講話難認，聽錯幾個字很正常，對錯還是大家判。iPhone 要用 Safari 打開，裝成 App 的有的版本不給用。還要到「設定」的「一般」，按「鍵盤」，打開「啟用聽寫」。台語歌手機聽不懂，不會出現這個按鈕。"],["停的地方怪怪的","到「歌單」找到那首，按「調整」，放到對的地方按「停在這裡」，填上後面幾句的字數，再按「儲存」。"],["影片不能播","按「換下一首」，不會扣求救。"]].flatMap(([q,a])=>[el("dt",{},q),el("dd",{},a)])),btn("把遊戲傳給別人",share,"line"),el("p",{class:"small"},"人物和舞台都是為這個遊戲畫的，沒有用任何動漫作品的角色。"))))}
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
