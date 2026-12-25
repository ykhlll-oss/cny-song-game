"use strict";
const $=s=>document.querySelector(s), app=$("#app"), wrap=$("#stagewrap");
const COLORS=["#c4211b","#7a4b00","#0c8a72","#0b6b86","#1f4fa3","#a3246b","#5a3aa8","#8a3b12","#4b6b12"];
const LADDER=[200,600,800,1200,1600,2000,3600,6600,8800,10000];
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
// 難度：至少要接幾個字。每高一級至少多接一句；一句一句加，不會停在半句
const LEVELS=[["簡單",4,"接 1 句"],["中級",10,"接 2 句左右"],["困難",18,"接 3、4 句"]];
const goal=(s,level)=>{const all=phrases(s);let k=0,sum=0;for(const[,least]of LEVELS.slice(0,level+1))if(k<all.length)do sum+=all[k++].n;while(k<all.length&&sum<least);return all.slice(0,k)};
const total=g=>g.reduce((t,l)=>t+l.n,0);
// 一首歌的完整欄位；舊歌單或匯入檔缺的補預設值
const clean=s=>({v:2,id:s.yt,cat:s.cat,title:s.title,artist:s.artist,yt:s.yt,start:s.start,cut:s.cut,cc:s.cc==="off"?"off":"auto",...(s.mine!=null&&{mine:+!!s.mine}),
 zoom:num(s.zoom,1,1,3),x:num(s.x,.5,0,1),y:num(s.y,.5,0,1),ar:num(s.ar,null,.4,3),
 hide:Array.isArray(s.hide)&&s.hide.length===2&&s.hide.every(Number.isFinite)&&s.hide[0]<s.hide[1]?s.hide.map(v=>num(v,0,0,1)):null,hideAt:num(s.hideAt,0,0,1e5),next:typeof s.next==="string"&&NEXT.test(s.next)?s.next:""});
// 第一版存的歌沒有 v：內建的換成有繁體字幕的新影片，自己加的、改過名字的、刪掉的都照舊
const upgrade=a=>{const seen=new Set();return a.map(s=>{const i=s.v?-1:V1_SONGS.findIndex(x=>x[0]===s.yt),d=DEFAULT_SONGS[i];if(!d)return clean(s);
 const mine=s.yt===d.yt&&s.cut!==+V1_SONGS[i][1];return clean({...d,cat:s.cat,title:s.title,artist:s.artist,...(mine&&{start:s.start,cut:s.cut,hide:null})})}).filter(s=>!seen.has(s.yt)&&seen.add(s.yt))};
const MINE="自己加的歌";
const DEF=DEFAULT_SONGS.map(clean), name=s=>s.title+"／"+s.artist, twin=s=>DEF.find(d=>d.yt===s.yt)||DEF.find(d=>name(d)===name(s));
// 存檔裡 mine:1 是自己加的或改過的歌，照存的用；其他的一律換成網站上最新的內建版本。更早的存檔沒有 mine，和內建不同的就當成改過
const VIEW=["yt","title","artist","start","cut","cc","zoom","x","y","hideAt","hide"], same=(a,b)=>VIEW.every(k=>JSON.stringify(a[k])===JSON.stringify(b[k]));
const settle=a=>{const has=new Set();return upgrade(a).map(s=>{const d=twin(s);if(d&&s.cat==="千禧年代")s={...s,cat:d.cat};if(s.mine===1&&!s.next&&d&&s.yt===d.yt&&Math.abs(s.cut-d.cut)<.05)s={...s,next:d.next};return s.mine===1?s:d?(s.mine===0||same(s,d)?{...d}:{...s,mine:1}):s.mine===0?null:{...s,mine:1}}).filter(s=>s&&!has.has(s.yt)&&has.add(s.yt))};
const saved=load("songs",null), stored=Array.isArray(saved)&&saved.length>0;
const builtin=()=>DEF.map(d=>({...d})); // 複製一份，改歌單時不會動到內建的
let songs=stored?settle(saved):builtin();
if(stored){const known=load("known",null)??DEF.slice(0,33).map(name);songs.push(...builtin().filter(d=>!known.includes(name(d))&&!songs.some(s=>s.yt===d.yt||name(s)===name(d))))} // 補上存檔之後才新增的內建歌
const keepSongs=()=>{save("songs",songs.map(s=>({mine:0,...s})));save("known",DEF.map(name))};
let cfg=Object.assign({mode:"team",teams:["爸爸隊","媽媽隊"],rounds:5,secs:15,level:1},load("cfg",{}));
if(!LEVELS[cfg.level])cfg.level=1;
let G=null,keys={},timers=[],run=0;
const cats=()=>[...new Set([...DEFAULT_CATS,...songs.map(s=>s.cat)])].filter(c=>songs.some(s=>s.cat===c));
const color=c=>COLORS[Math.max(0,cats().indexOf(c))%COLORS.length];
var tt;function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("on");clearTimeout(tt);tt=setTimeout(()=>t.classList.remove("on"),4000)}
function screen(...k){clear();wrap.hidden=true;$("#cover")?.remove();keys={};dirty=false;app.replaceChildren(...k);if(!$(".home"))enter();app.classList.toggle("tight",!!$(".stage"));scrollTo(0,0)}
function clear(){run++;timers.forEach(clearInterval);timers=[];if(P.ready)try{P.yt.pauseVideo()}catch{}}
// 每個畫面左上角都有「‹ 首頁」，手機的返回鍵也會回首頁。玩到一半離開，這一局會留著，首頁可以接著玩
let deep=false,popping=false,dirty=false,kept=load("game",null); // dirty：編輯畫面有還沒儲存的內容
const enter=()=>{if(!deep&&!popping){deep=true;history.pushState(null,"")}};
const stay=()=>dirty&&(dirty=false,toast("還沒按「儲存」。再按一次就放棄，直接離開"),true);
function leave(){playing=false;awake();if(G&&G.mode!=="demo"){keep();toast("這一局先幫你留著，按「繼續這一局」就能接著玩")}G=null;home()}
function goHome(){if(stay())return;if(deep){deep=false;popping=true;history.back()}leave()}
addEventListener("popstate",()=>{if(popping){popping=false;if(!$(".home"))enter()}else if(deep){deep=false;if(stay())enter();else leave()}});
const homeBtn=()=>btn("‹ 首頁",goHome,"line"), topbar=(t,...r)=>el("div",{class:"top"},homeBtn(),el("h2",{},t),...r);
const keep=()=>{if(G&&G.mode!=="demo"){kept={...G,used:[...G.used],teams:G.teams.map(t=>({...t,cards:t.cards.map(c=>c.id)}))};save("game",kept)}};
const drop=()=>{kept=null;save("game",null)};
const restore=()=>Array.isArray(kept?.teams)&&kept.teams.length?{...kept,used:new Set(kept.used),teams:kept.teams.map(t=>({...t,cards:t.cards.map(id=>songs.find(s=>s.id===id)).filter(Boolean)}))}:null;
// 直排字：一字一行，不靠字型的直排資料
const stack=t=>t.match(/[\x21-\x7e]+|\S/gu).map(c=>el("span",{},c));
// 音效
let AC;function beep(seq){try{AC??=new AudioContext();AC.resume();let t=AC.currentTime+.02;for(const[f,d]of seq){const o=AC.createOscillator(),g=AC.createGain();o.type="triangle";o.frequency.value=f;g.gain.setValueAtTime(.22,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(AC.destination);o.start(t);o.stop(t+d);t+=d*.7}}catch{}}
// 玩的時候別讓手機自己關螢幕
let lock=null,playing=false;
const awake=async()=>{try{if(playing&&!document.hidden)lock=await navigator.wakeLock?.request("screen");else await lock?.release()}catch{}};
document.addEventListener("visibilitychange",awake);
// YouTube 播放器
const P={ready:false,yt:null,err:null,failed:false,cur:null,cc:"off",ccOn:false,ccAt:0,auto:false}; // auto：手機上已經有一首歌不用點就自己開始
function boot(){window.onYouTubeIframeAPIReady=()=>{P.yt=new YT.Player("yt",{width:"100%",height:"100%",playerVars:{controls:0,disablekb:1,fs:0,rel:0,playsinline:1,iv_load_policy:3,hl:"zh-TW",cc_lang_pref:"zh-Hant",origin:location.origin},events:{onReady:()=>{P.ready=true;P.onready?.()},onApiChange:()=>captions(),onError:e=>{P.cur=null;P.err?.(e.data)}}})};
// 手機沒有標楷體：向 Google 字型要一份只含標題用字的楷體，有標楷體的電腦不會下載
const glyphs=[...new Set("圍爐接歌王前奏一下全家靜副歌一出滿堂紅羊今晚怎麼玩，選一類歌下一句換你！先保密唱對了差一點！時間到是今年這局大家都還沒開張平手帶走福點歌單共首調整加這支影片不能播、（）《》0123456789使用教學示範結束裝成App遇到問題"+MINE+cats().join("")+cfg.teams.join("")+songs.map(s=>s.title).join(""))].join("");
document.head.append(el("link",{rel:"stylesheet",href:"https://fonts.googleapis.com/css2?family=LXGW+WenKai+TC:wght@700&display=swap&text="+encodeURIComponent(glyphs)}));
const s=el("script",{src:"https://www.youtube.com/iframe_api"});s.onerror=()=>{P.failed=true;toast("連不上 YouTube，請檢查網路後重新整理")};document.head.append(s)}
// 字幕一律繁體中文：影片附繁體字幕就用大字打開，只有簡體就請 YouTube 轉成繁體，其他語言（日文、英文…）一律關掉
function captions(force){if(!P.ready||!force&&Date.now()-P.ccAt<250)return;P.ccAt=Date.now();let list=[];try{list=P.yt.getOption("captions","tracklist")||[]}catch{}
 const zh=P.cc==="off"?[]:list.filter(t=>/^zh/i.test(t.languageCode)&&t.kind!=="asr"),tw=zh.find(t=>/^zh-(hant|tw|hk|mo)/i.test(t.languageCode)),t=tw||zh[0];
 try{P.yt.setOption("captions","track",t?{languageCode:t.languageCode,...(!tw&&{translationLanguage:{languageCode:"zh-Hant",languageName:"中文（繁體字）"}})}:{});if(t)P.yt.setOption("captions","fontSize",3)}catch{}
 if(P.ccOn!==!!t){P.ccOn=!!t;place()}}
// 影片畫面：依設定放大並對準字幕。BAR 是上下多留的黑邊，YouTube 的標題和按鈕會落在黑邊裡，剛好被裁掉
const BAR=72,hider=$("#hide");let view={};
const UPRIGHT=matchMedia("(max-width:820px) and (orientation:portrait)"); // 手機直拿：影片下面還有空間，空格的蓋板可以往下長
function place(){const s=$("#slot"),c=$("#cover");if(!s||wrap.hidden&&!c)return;s.style.minHeight="";const r=s.getBoundingClientRect(),W=r.width,H=r.height,g=c?.querySelector(".cells");
 for(const n of[wrap,c])if(n)Object.assign(n.style,{left:r.left+scrollX+"px",top:r.top+scrollY+"px",width:W+"px",height:H+"px"});
 if(g){const up=UPRIGHT.matches,room=up?Math.max(H,innerHeight-r.top-scrollY-12-[...document.querySelectorAll(".stage .coach,.stage .ctl")].reduce((h,n)=>h+n.offsetHeight+12,0)):H,css=getComputedStyle(c);
  const rest=[...c.children].reduce((h,n)=>h+(n===g?0:n.offsetHeight),0)+(c.children.length-1)*parseFloat(css.rowGap)+2*parseFloat(css.paddingTop);
  g.style.width=W-2*parseFloat(css.paddingLeft)+"px";fit(g,room-rest);
  if(up){c.style.height="auto";s.style.minHeight=c.offsetHeight+"px";c.style.height=Math.max(H,c.offsetHeight)+"px"}}
 const plain=P.ad||!view.yt,ar=!plain&&view.ar||16/9,w=(plain?1:view.zoom||1)*Math.min(W,H*ar),h=w/ar,at=(S,V,c)=>V<=S?(S-V)/2:Math.min(0,Math.max(S-V,S/2-c*V)),
  x=at(W,w,view.x??.5),y=at(H,h,view.y??.5),b=!plain&&view.ar&&!P.ccOn?BAR:0,f=$("#yt");
 if(f)Object.assign(f.style,{left:x+"px",top:y-b+"px",width:w+"px",height:h+2*b+"px"});
 if(view.hide){const[a,z]=view.hide;Object.assign(hider.style,{top:y+a*h+"px",height:(z-a)*h+"px",fontSize:Math.min((z-a)*h*.5,H*.12)+"px"})}}
addEventListener("resize",place);
const show=s=>{view=s;hider.hidden=true;place()};
function cover(...k){$("#cover")?.remove();if(k.length){document.body.append(el("div",{id:"cover"},...k));place()}}
// 要接唱的空格：一排一句，一格一個字，英文單字用長的格子。句子裡的停頓留一點空，太長的一段先從中間分好，放不下時才從那裡換行
const grid=g=>el("div",{class:"cells",role:"img","aria-label":g.map(l=>l.n+" 個字").join("，")},g.map(l=>{const parts=[[]];for(const k of l.cells)k==="gap"?parts.push([]):parts.at(-1).push(k);
 return el("div",{},parts.filter(a=>a.length).map(a=>{const m=a.length>6?Math.ceil(a.length/2):a.length;return el("span",{},[a.slice(0,m),a.slice(m)].filter(h=>h.length).map(h=>el("span",{},h.map(k=>el("i",{class:k})))))}))}));
// 格子盡量大：先試一句一排，太小才讓長的句子換行
function fit(g,room){const best=wrapped=>{g.classList.toggle("wrap",wrapped);let a=13,b=96;while(a<b){const m=Math.ceil((a+b)/2);g.style.setProperty("--s",m+"px");g.offsetHeight<=room&&g.scrollWidth<=g.clientWidth?a=m:b=m-1}return a};
 const two=best(true),one=best(false),use=one<30&&two>one*1.2;g.classList.toggle("wrap",use);g.style.setProperty("--s",(use?two:one)+"px")}
const tip=t=>{const n=$("#tip");if(n){n.textContent=t;n.hidden=!t;place()}else if(t)toast(t)};
// 從 from 播到 to。歌遲遲沒動（廣告、網路慢、iPhone 要親手點影片才准出聲）就把播放器整個露出來給人點，動了再收回
function playFrom(s,from,to,done,tick,vol=100){const bare=on=>{P.ad=on;wrap.classList.toggle("touch",on)};
 wrap.hidden=false;bare(false);tip("");show(s);const my=run;let seen=0,last=-1;
 const start=()=>{if(my!==run)return;P.cc=s.cc||"auto";P.yt.setVolume(vol);const again=P.cur===s.yt&&[1,2,3].includes(P.yt.getPlayerState?.());
  if(again){P.yt.seekTo(from,true);P.yt.playVideo()}else{P.cur=s.yt;P.yt.loadVideoById({videoId:s.yt,startSeconds:from})}
  let moved=Date.now();const iv=setInterval(()=>{const c=P.yt.getCurrentTime?.()||0,st=P.yt.getPlayerState?.(),now=Date.now();
   const on=st===1&&(seen||c>=from-1.5&&c<from+4);
   if(on&&last>=0&&c>last){moved=now;if(!seen){seen=now;if(!P.ad&&!again)P.auto=true;captions(true)}if(P.ad){bare(false);tip("")}}
   last=on?c:-1;
   const first=TOUCH&&!P.auto;
   if(!P.ad&&st!==0&&now-moved>(first?2500:7000)&&(!seen||st!==2||$("#tip"))){bare(true);cover();tip(seen?"歌停住了，點一下影片繼續":first?"手機要先點一下影片，歌才會開始":"歌還沒開始。有廣告就等它播完或按略過，沒畫面就點一下影片");place()}
   if(!seen)return;if(seen>1&&now-seen>1500){seen=1;captions(true)}
   tick?.(c);if((to!=null&&c>=to)||st===0){clearInterval(iv);done?.(c)}},80);timers.push(iv)};
 P.ready?start():P.onready=start}
const stopAll=()=>{timers.forEach(clearInterval);timers=[];if(P.ready)P.yt.pauseVideo()};
// 首頁
function home(){const g=restore();if(location.hash)history.replaceState(null,"",location.pathname+location.search);
 screen(el("section",{class:"home"},el("div",{class:"couplet"},stack("前奏一下全家靜")),
 el("div",{class:"mid"},el("div",{class:"dou"},el("span",{},"羊")),el("h1",{},"圍爐接歌王"),el("p",{class:"sub"},"歌放到一半會停，下一句換你唱。唱完按「揭曉」聽原唱，大家一起判定，唱對就收歌卡、拿福點。"),
 el("div",{class:"row big"},g&&btn("繼續這一局",()=>resume(g),"go"),btn(g?"開新的一局":"開始玩",setup,g?"line":"go"),btn("看示範",()=>demo(),"line")),
 el("div",{class:"row"},btn("使用教學",()=>help(),"line"),btn("歌單",()=>list(),"line"),TOUCH&&!APP&&btn("裝成 App",()=>help(),"line"),document.fullscreenEnabled&&!TOUCH&&btn("全螢幕",()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen(),"line"))),
 el("div",{class:"couplet"},stack("副歌一出滿堂紅"))));fresh()}
// 網站有新版就自動換上；玩到一半、正在改歌時不打擾
let looked=0;
async function fresh(){if(LOCAL||!VER||playing||$(".edit")||Date.now()-looked<6e4)return;looked=Date.now();
 try{const v=(await(await fetch("version.txt?t="+looked,{cache:"no-store"})).text()).trim();
  if(/^\d+$/.test(v)&&v!==VER&&sessionStorage.getItem("jgw-tried")!==v&&!playing&&!$(".edit")){sessionStorage.setItem("jgw-tried",v);location.replace("./?v="+v+location.hash)}}catch{}}
document.addEventListener("visibilitychange",()=>{if(!document.hidden)fresh()});
// 設定
function setup(){const t=el("section");const draw=()=>{const solo=cfg.mode==="ladder";t.replaceChildren(topbar("今晚怎麼玩"),el("div",{class:"setup"},
 el("div",{class:"opts"},[["team","分隊對抗","各隊輪流接歌，最後比福點"],["ladder","十關闖關","一隊挑戰十關，唱錯就結束"]].map(([k,a,b])=>el("button",{type:"button",class:"opt","aria-pressed":String(cfg.mode===k),onclick:()=>{cfg.mode=k;draw()}},el("b",{},a),el("small",{},b)))),
 el("div",{class:"panel"},el("b",{},"難度"),el("div",{class:"opts three"},LEVELS.map(([a,,b],i)=>el("button",{type:"button",class:"opt","aria-pressed":String(cfg.level===i),onclick:()=>{cfg.level=i;draw()}},el("b",{},a),el("small",{},b)))),el("p",{class:"small"},"歌停下來後，要接唱幾個字，畫面就有幾個空格。")),
 el("div",{class:"panel"},el("b",{},solo?"挑戰者":"隊伍（2 到 6 隊）"),(solo?cfg.teams.slice(0,1):cfg.teams).map((n,i)=>el("div",{class:"team"},el("input",{value:n,maxLength:10,"aria-label":"隊名 "+(i+1),oninput:e=>cfg.teams[i]=e.target.value}),!solo&&btn("移除",()=>{cfg.teams.splice(i,1);draw()},"",cfg.teams.length<=2))),
 !solo&&el("div",{class:"row",style:"margin-top:12px"},btn("加一隊",()=>{cfg.teams.push(["小孩隊","阿公阿嬤隊","姑姑隊","舅舅隊"].find(x=>!cfg.teams.includes(x))||"新隊伍");draw()},"line",cfg.teams.length>=6))),
 el("div",{class:"panel row"},!solo&&el("label",{},"每隊唱幾首",sel([3,5,8],cfg.rounds,v=>cfg.rounds=v)),el("label",{},"接唱時間（秒）",sel([10,15,20,30],cfg.secs,v=>cfg.secs=v))),
 el("div",{class:"row big"},btn("開始",begin,"go"))))};draw();screen(t)}
const sel=(o,v,f)=>{const s=el("select",{onchange:e=>f(+e.target.value)},o.map(x=>el("option",{value:x},String(x))));s.value=v;return s};
function begin(){cfg.teams=cfg.teams.map((t,i)=>t.trim()||"第 "+(i+1)+" 隊");save("cfg",cfg);beep([]);playing=true;awake();
 G={mode:cfg.mode,rounds:cfg.rounds,turn:0,used:new Set(),teams:(cfg.mode==="ladder"?cfg.teams.slice(0,1):cfg.teams).map(name=>({name,pts:0,cards:[],help:{replay:1,rescue:1,swap:1}}))};board()}
const resume=g=>{G=g;$("#toast").classList.remove("on");beep([]);playing=true;awake();G.judged?next():board()};
// 這一題判定過就換下一位；judged 是 2 代表那是最後一題
function next(){const last=G.judged===2;G.judged=0;G.turn++;last?finish():board()}
const team=()=>G.teams[G.turn%G.teams.length], round=()=>Math.floor(G.turn/G.teams.length);
const worth=()=>G.mode==="ladder"?LADDER[round()]:200+round()*200;
function side(){return el("aside",{class:"side"},G.mode==="ladder"?el("ol",{class:"ladder"},LADDER.map((v,i)=>el("li",{class:i===round()?"now":i<round()?"done":""},el("span",{},"第 "+(i+1)+" 關"),el("span",{},v.toLocaleString())))):G.teams.map(t=>el("div",{class:"score"+(t===team()?" on":"")},el("b",{},t.name),el("strong",{},t.pts.toLocaleString()),el("small",{},"歌卡 "+t.cards.length+" 張"))),
 el("div",{class:"end"},twice("結束這局","再按一次就結束",finish)))}
const layout=(t,...m)=>screen(el("section",{class:"play"},el("div",{class:"main"},t,...m),side()));
const pts=t=>el("span",{class:"pts"},t);
const left=c=>songs.filter(s=>s.cat===c&&!G.used.has(s.id));
// 選歌前隨時可以換難度，例如輪到長輩或小孩時調簡單一點
const levels=()=>{const row=el("div",{class:"row tabs"},"難度",LEVELS.map(([t],i)=>el("button",{type:"button","aria-pressed":String(cfg.level===i),onclick:()=>{cfg.level=i;save("cfg",cfg);row.replaceWith(levels())}},t)));return row};
function board(){if(!songs.some(s=>!G.used.has(s.id))){G.used.clear();toast("歌單唱完一輪了，重新洗牌")}keep();
 layout(topbar(team().name+"，選一類歌",pts((G.mode==="ladder"?"第 "+(round()+1)+" 關":"第 "+(round()+1)+" 輪")+"　"+worth().toLocaleString()+" 福點")),
 levels(),el("div",{class:"cats"},cats().map(c=>el("button",{type:"button",class:"cat",disabled:!left(c).length,onclick:()=>pick(c)},c,el("small",{},left(c).length?"還有 "+left(c).length+" 首":"唱完了")))),
 G.mode==="ladder"&&round()>0&&el("div",{class:"ctl"},btn("見好就收，帶走 "+team().pts.toLocaleString()+" 福點",finish,"line")))}
function pick(c){const p=left(c).length?left(c):songs.filter(s=>!G.used.has(s.id));if(!p.length){G.used.clear();return board()}const s=p[Math.floor(Math.random()*p.length)];G.used.add(s.id);keep();song(s)}
// 一題：聽歌、接唱、揭曉、判定。影片盡量放大，隊名和按鈕收在上面一列
const LEAD=3, BACK=4.5; // 提早幾秒開始播（先看歌名卡，等 YouTube 的按鈕消失）、揭曉時倒回幾秒
function song(s){const ctl=el("div",{class:"ctl"}),h=team().help,demoing=G.mode==="demo",coach=demoing&&el("p",{class:"coach"});
 const say=(i,t)=>coach&&coach.replaceChildren(el("b",{},"示範 "+i+"／3"),t);
 screen(el("section",{class:"stage"},el("div",{class:"bar"},el("div",{class:"now"},homeBtn(),el("b",{class:s.title.length>7?"long":""},s.title),el("span",{},s.artist),!demoing&&pts(team().name+"　"+worth().toLocaleString()+" 福點")),coach,el("p",{id:"tip",role:"status",hidden:true}),ctl),el("div",{id:"slot"})));
 let phase="",cutAt=s.cut,remain=0;const g=goal(s,cfg.level),words=total(g),endAt=g.at(-1)?.at??null; // g：這一題要接唱的句子。沒數過字數的歌是空的，照舊只說「下一句」
 const skip=()=>demoing?demo(G.n+1):pick(s.cat);
 const swap=()=>btn("換一首",()=>{h.swap=0;pick(s.cat)},"",!h.swap);
 const setCtl=(main,...more)=>{ctl.replaceChildren(...[].concat(main),...(demoing?[]:more.filter(Boolean)));place()}; // 示範只留當下要按的那顆
 P.err=()=>{phase="error";stopAll();cover(el("div",{class:"say"},"這支影片不能播"),el("div",{class:"hint"},demoing?"可能被下架或限制播放，換一首示範":"可能被下架或限制播放，換一首不扣求救"));setCtl(btn("換下一首",skip,"go"));keys={}};
 const listen=()=>{phase="listen";const from=Math.max(0,s.start-LEAD);let card=true;say(1,"先聽歌，到一半會自己停，不用按。");
  cover(el("div",{class:"say"},"《"+s.title+"》"),el("div",{class:"hint"},s.artist),el("div",{class:"hint"},"歌停的時候，"+team().name+"接唱"+(words?" "+words+" 個字":"下一句")));
  const early=!words&&!demoing;setCtl(early?btn(["現在停",kbd("空白鍵")],cut,"go"):[],btn("重播",()=>{stopAll();listen()}),swap());keys=early?{" ":cut}:{}; // 有空格的歌要停在數好的地方，不能提早停
  playFrom(s,from,s.cut,cut,c=>{if(card){P.yt.setVolume(Math.min(100,Math.max(15,(c-from)*50)));if(c>=from+LEAD){card=false;P.yt.setVolume(100);cover()}}hider.hidden=!(s.hide&&c>=s.hideAt)},15)};
 function cut(){if(phase!=="listen")return;const c=P.ready?P.yt.getCurrentTime():0;if(c<=s.start+.5||c>s.cut+8)return;phase="sing";stopAll();cutAt=c;beep([[660,.15],[880,.3]]);remain=cfg.secs+Math.max(0,Math.round(g.length>1&&endAt?endAt-g[0].at:4*(g.length-1)));say(2,words?"一格一個字，把空格唱完，再按「唱完了，揭曉」。":"換你接著唱下一句，唱完按「唱完了，揭曉」。");count()}
 function count(){const num=el("div",{class:"num"},String(remain)),hint=el("div",{class:"hint"},"《"+s.title+"》"+team().name+"接唱");
  cover(...words?[el("div",{class:"ask"},el("div",{class:"say"},"換你唱 "+words+" 個字"),num),grid(g)]:[el("div",{class:"say"},"下一句，換你！"),num],hint);
  const buttons=()=>setCtl(btn(["唱完了，揭曉",kbd("空白鍵")],reveal,"go"),btn("再聽一次",()=>{h.replay=0;stopAll();listen()},"",!h.replay),btn("全家救援 +20 秒",()=>{h.rescue=0;remain+=20;num.textContent=remain;hint.textContent="大家都可以幫忙唱！";buttons()},"",!h.rescue),swap());buttons();
  keys={" ":reveal};timers.push(setInterval(()=>{if(remain<=0)return;remain--;num.textContent=remain;if(remain<=3&&remain>0)beep([[520,.12]]);if(!remain){beep([[300,.5]]);num.textContent="時間到"}},1000))}
 // 原唱唱完最後一格就停，換成空格的蓋板，YouTube 暫停時的畫面才不會露出來。沒有秒數的歌就一直播到主持人判定
 const original=()=>{stopAll();cover();playFrom(s,Math.max(0,cutAt-BACK),endAt,()=>{if(!endAt)return;stopAll();cover(el("div",{class:"say"},"唱到這裡"),grid(g),el("div",{class:"hint"},"這 "+words+" 個字都唱對，就按「唱對了」"))})};
 function reveal(){if(phase!=="sing")return;phase="reveal";say(3,(endAt?"現在放的是原唱，唱到最後一格會自己停。":"現在放的是原唱。")+"唱對按「唱對了」，唱錯按「沒唱對」。");original();judge()}
 function judge(){setCtl([btn(["唱對了",kbd("Y")],()=>result(s,true),"yes"),btn(["沒唱對",kbd("N")],()=>result(s,false))],btn("再聽原唱",original,"line"),!TOUCH&&!words&&btn("以後都停在這裡",()=>{Object.assign(s,{mine:1,cut:Math.round(cutAt*10)/10});s.start=Math.min(s.start,Math.max(0,s.cut-10));keepSongs();toast("記住了，《"+s.title+"》停在 "+s.cut+" 秒")},"line"));
  keys={y:()=>result(s,true),n:()=>result(s,false)}}
 listen()}
const card=s=>{const t=s.title.replace(/（.*?）/g,"")||s.title,k=stack(t),v=k.length<=8;const c=el("div",{class:"card"},el("i",{},s.cat),el("b",{class:v?k.length>5?"v sm":"v":""},v?k:t),el("span",{},s.artist));c.style.setProperty("--c",color(s.cat));return c};
function result(s,ok){P.err=null;beep(ok?[[523,.15],[659,.15],[784,.15],[1047,.5]]:[[330,.25],[247,.5]]);
 const yell=el("div",{class:"say"},ok?"唱對了！":"差一點！");
 if(G.mode==="demo"){G=null;playing=false;awake();return screen(el("section",{},topbar("示範結束"),el("div",{class:"res"},yell,card(s),el("p",{class:"big"},ok?"唱對就收下歌卡、拿福點，再換下一隊。":"沒唱對就沒有福點，換下一隊。"),
  el("p",{},"正式玩的時候，每隊還有「再聽一次」「全家救援」「換一首」，各能用一次。"),el("div",{class:"row big"},btn("開始玩",setup,"go"),btn("再看一次",()=>demo(),"line"),btn("回首頁",goHome,"line")))))}
 const t=team(),w=worth();if(ok){t.pts=G.mode==="ladder"?w:t.pts+w;t.cards.push(s)}
 const last=G.mode==="ladder"?(!ok||round()>=9):G.turn+1>=G.rounds*G.teams.length;G.judged=last?2:1;keep();
 layout(topbar("《"+s.title+"》"),el("div",{class:"res"},yell,ok&&card(s),el("p",{class:"big"},ok?t.name+(G.mode==="ladder"?"累積 ":"拿到 ")+w.toLocaleString()+" 福點，收下一張歌卡":G.mode==="ladder"?"闖關結束":"沒關係，下一輪再來"),btn(last?"看結果":["下一位",kbd("空白鍵")],next,"go big")));keys={" ":next}}
function finish(){playing=false;awake();drop();$("#toast").classList.remove("on");const r=[...G.teams].sort((a,b)=>b.pts-a.pts),top=r.filter(t=>t.pts===r[0].pts);
 const msg=G.mode==="ladder"?r[0].name+"帶走 "+r[0].pts.toLocaleString()+" 福點":r[0].pts===0?"這局大家都還沒開張":top.length>1?top.map(t=>t.name).join("、")+"平手":r[0].name+"是今年接歌王";
 screen(el("section",{},topbar(msg),el("div",{class:"rank"},r.map(t=>el("div",{class:"panel"},el("div",{class:"head"},el("b",{class:"big"},t.name),el("span",{class:"pts"},t.pts.toLocaleString()+" 福點")),t.cards.length?el("div",{class:"cards"},t.cards.map(card)):el("p",{},"還沒收到歌卡")))),el("div",{class:"row big"},btn("再玩一局",setup,"go"),btn("回首頁",goHome,"line"))));G=null;beep([[523,.2],[659,.2],[784,.2],[1047,.6]])}
// 示範：拿一首歌走一遍，不計分，也不影響玩到一半的那一局
const DEMOS=["朋友","月亮代表我的心","恭喜恭喜"];
function demo(n=0){G={mode:"demo",n,turn:0,used:new Set(),teams:[{name:"你",pts:0,cards:[],help:{}}]};beep([]);playing=true;awake();song(DEF.find(d=>d.title===DEMOS[n%DEMOS.length])||DEF[0])}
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
 el("div",{class:"panel",id:"h-play"},el("h3",{},"怎麼玩"),steps("按「開始玩」，選難度，打上隊名，再按「開始」。","輪到的那一隊選一類歌。","歌放到一半會停，畫面會畫出空格。一格一個字，一排一句，從下一句開始唱，把空格唱完。","唱完按「唱完了，揭曉」。原唱會唱到最後一格自己停。","空格裡的字都唱對就按「唱對了」，不然就按「沒唱對」。","唱對就收歌卡、拿福點。每隊都唱完，福點最多的贏。"),
  el("p",{},"難度有三種："+LEVELS.map(([t,,d])=>t+d).join("、")+"。選歌的畫面隨時可以換，輪到長輩或小孩就調簡單一點。"),
  el("p",{},"卡住的時候，每隊可以各用一次「再聽一次」「全家救援」（多 20 秒，大家一起唱）和「換一首」。"),btn("看示範",()=>demo(),"go")),
 el("div",{class:"panel",id:"h-add"},el("h3",{},"怎麼加歌"),steps("打開 YouTube，找到想加的歌。選畫面上有歌詞的，大家才看得到答案。","按影片下面的「分享」，再按「複製連結」。","回到遊戲，按「歌單」，再按「加一首」，貼上連結。","歌會開始播，聽到要停的地方，按「停在這裡」。","想要有空格，就填後面幾句各有幾個字。不填也能玩。","確認歌名，按「儲存」。"),
  el("p",{},"加好的歌在「"+MINE+"」這一類，只有你這支手機看得到。想讓大家都有，把 YouTube 連結傳給分享這個遊戲給你的人。"),btn("加一首",()=>edit(null),"go")),
 el("div",{class:"panel",id:"h-ask"},el("h3",{},"遇到問題"),el("dl",{},[["歌沒有自己開始","點一下影片。手機的第一首歌要親手點，才會有聲音。"],["沒有聲音","把手機音量調大，也看看有沒有開靜音。"],["不小心離開了","首頁按「繼續這一局」，分數都還在。"],["停的地方怪怪的","到「歌單」找到那首，按「調整」，放到對的地方按「停在這裡」，填上後面幾句的字數，再按「儲存」。"],["影片不能播","按「換下一首」，不會扣求救。"]].flatMap(([q,a])=>[el("dt",{},q),el("dd",{},a)])),btn("把遊戲傳給別人",share,"line"))))}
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
 // 停歌後每一句的字數，遊戲照著畫空格。改過字數的那一句，原本數好的秒數就不用了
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
 const step=(i,t)=>el("b",{class:"no"},s?t:i+"　"+t);
 looks();
 screen(el("section",{},topbar(s?"調整歌曲":"加一首歌",btn("回歌單",()=>{if(!stay())list()},"line")),el("div",{class:"edit"},
  el("div",{class:"watch"},step(1,s?"《"+s.title+"》的影片":"貼上 YouTube 連結"),el("div",{class:"paste"},f("從 YouTube 的「分享」複製","yt",0,ask),btn("貼上",paste,"go")),btn("到 YouTube 找歌",search,"line"),el("div",{id:"slot"}),
   el("div",{class:"ctl"},btn("從頭播",()=>listen(0,null)),btn("退 5 秒",()=>jump(-5)),btn("跳 10 秒",()=>jump(10)),now),
   step(2,s?"停歌的地方":"聽到要停的地方，按一下"),el("div",{class:"ctl"},btn("停在這裡",stop,"go"),btn("試聽這一題",()=>listen(n.start,n.cut),"line"),info),
   step(3,"後面幾句各有幾個字（可以不填）"),el("p",{class:"small"},"填了，遊戲就會畫出空格，大家才知道要唱到哪裡。"),el("div",{class:"ctl sizes"},NTH.map(size),btn("看後面的歌詞",()=>n.cut>n.start?listen(n.cut,n.cut+20):toast("先選要停的地方"),"line"))),
  el("div",{class:"panel"},step(4,s?"歌名和分類":"確認歌名，儲存"),el("div",{class:"form"},f("歌名","title"),f("歌手（可不填）","artist"),f("分類（可以自己取）","cat")),
   el("div",{class:"row"},btn("儲存",done,"go"),s&&twice("刪除這首","再按一次就刪除",()=>{if(songs.length<2)return toast("歌單至少要留一首");songs=songs.filter(x=>x!==s);keepSongs();list();toast("已刪除《"+s.title+"》")})),
   el("details",{open:!TOUCH},el("summary",{},"更多設定：開始的地方、字幕、放大"),
    el("div",{class:"form"},f("開始秒數","start",1),f("停歌秒數","cut",1),f("從第幾秒開始遮","hideAt",1)),look,
    el("div",{class:"row"},btn("從這裡開始播",()=>{auto=false;setv("start",cur())},"line"),btn("遮條往上",()=>nudge(-.02),"line"),btn("遮條往下",()=>nudge(.02),"line"),btn("從這裡開始遮",()=>{if(!n.hide)return toast("先選要遮哪一排");setv("hideAt",cur())},"line")))))));
 const c=box("cat");c.setAttribute("list","cats");c.after(el("datalist",{id:"cats"},[...new Set([...cats(),MINE])].map(x=>el("option",{value:x}))));
 tell();sizes();asked=n.yt||"";P.err=()=>toast("這支影片不能在遊戲裡播，換一支試試");wrap.hidden=false;show({});if(url)use(url)}
addEventListener("keydown",e=>{if(e.repeat||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;const f=keys[e.key.toLowerCase()];if(f){e.preventDefault();f()}});
home();boot();
const shared=new URLSearchParams(location.search), sent=[shared.get("url"),shared.get("text")].find(t=>t&&/https?:/.test(t));
if(sent){history.replaceState(null,"","./");edit(null,sent.match(/https?:\S+/)[0])}else if(START==="#help"&&!APP)help();
addEventListener("hashchange",()=>{if(location.hash==="#help")help()});
