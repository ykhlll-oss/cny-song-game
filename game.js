"use strict";
const $=s=>document.querySelector(s), app=$("#app"), wrap=$("#stagewrap");
const COLORS=["#c4211b","#7a4b00","#0c8a72","#1f4fa3","#a3246b","#5a3aa8"];
const LADDER=[200,600,800,1200,1600,2000,3600,6600,8800,10000];
const el=(tag,props={},...kids)=>{const n=document.createElement(tag);for(const[k,v]of Object.entries(props)){if(k==="class")n.className=v;else if(k.startsWith("on"))n.addEventListener(k.slice(2),v);else if(k in n&&k!=="list")n[k]=v;else n.setAttribute(k,v)}n.append(...kids.flat().filter(x=>x!=null&&x!==false));return n};
const btn=(t,fn,c="",dis=false)=>el("button",{type:"button",class:c,onclick:fn,disabled:dis},t);
// 同一個網址底下還有別的 App，存檔名稱加前綴才不會互相蓋掉；自己電腦上舊版存的（沒有前綴）照樣讀得到
const LOCAL=/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem("jgw-"+k)??(LOCAL?localStorage.getItem(k):null))??d}catch{return d}};
const save=(k,v)=>{try{localStorage.setItem("jgw-"+k,JSON.stringify(v))}catch{toast("這個瀏覽器不讓我存檔，關掉後設定會消失")}};
const TOUCH=matchMedia("(pointer:coarse)").matches; // 手機、平板
const kbd=t=>el("span",{class:"kbd"},"（"+t+"）"); // 鍵盤提示，手機上不顯示
const num=(v,d,lo,hi)=>Number.isFinite(v)?Math.min(hi,Math.max(lo,v)):d;
// 一首歌的完整欄位；舊歌單或匯入檔缺的補預設值
const clean=s=>({v:2,id:s.yt,cat:s.cat,title:s.title,artist:s.artist,yt:s.yt,start:s.start,cut:s.cut,cc:s.cc==="off"?"off":"auto",
 zoom:num(s.zoom,1,1,3),x:num(s.x,.5,0,1),y:num(s.y,.5,0,1),ar:num(s.ar,null,.4,3),
 hide:Array.isArray(s.hide)&&s.hide.length===2&&s.hide.every(Number.isFinite)&&s.hide[0]<s.hide[1]?s.hide.map(v=>num(v,0,0,1)):null,hideAt:num(s.hideAt,0,0,1e5)});
// 第一版存的歌沒有 v：內建的換成有繁體字幕的新影片，自己加的、改過名字的、刪掉的都照舊
const upgrade=a=>{const seen=new Set();return a.map(s=>{const i=s.v?-1:V1_SONGS.findIndex(x=>x[0]===s.yt),d=DEFAULT_SONGS[i];if(!d)return clean(s);
 const mine=s.yt===d.yt&&s.cut!==+V1_SONGS[i][1];return clean({...d,cat:s.cat,title:s.title,artist:s.artist,...(mine&&{start:s.start,cut:s.cut,hide:null})})}).filter(s=>!seen.has(s.yt)&&seen.add(s.yt))};
const saved=load("songs",null);
let songs=upgrade(Array.isArray(saved)&&saved.length?saved:DEFAULT_SONGS);
if(Array.isArray(saved)&&saved.some(s=>!s.v))save("songs",songs);
let cfg=Object.assign({mode:"team",teams:["爸爸隊","媽媽隊"],rounds:5,secs:15},load("cfg",{}));
let G=null,keys={},timers=[],run=0;
const cats=()=>[...new Set([...DEFAULT_CATS,...songs.map(s=>s.cat)])].filter(c=>songs.some(s=>s.cat===c));
const color=c=>COLORS[Math.max(0,cats().indexOf(c))%COLORS.length];
var tt;function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("on");clearTimeout(tt);tt=setTimeout(()=>t.classList.remove("on"),4000)}
function screen(...k){clear();wrap.hidden=true;$("#cover")?.remove();keys={};app.replaceChildren(...k);app.classList.toggle("tight",!!$(".stage"));scrollTo(0,0)}
function clear(){run++;timers.forEach(clearInterval);timers=[];if(P.ready)try{P.yt.pauseVideo()}catch{}}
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
const glyphs=[...new Set("圍爐接歌王前奏一下全家靜副歌一出滿堂紅羊今晚怎麼玩，選一類歌下一句換你！先保密唱對了差一點！時間到是今年這局大家都還沒開張平手帶走福點歌單共首調整加這支影片不能播、（）《》0123456789"+cats().join("")+cfg.teams.join("")+songs.map(s=>s.title).join(""))].join("");
document.head.append(el("link",{rel:"stylesheet",href:"https://fonts.googleapis.com/css2?family=LXGW+WenKai+TC:wght@700&display=swap&text="+encodeURIComponent(glyphs)}));
const s=el("script",{src:"https://www.youtube.com/iframe_api"});s.onerror=()=>{P.failed=true;toast("連不上 YouTube，請檢查網路後重新整理")};document.head.append(s)}
// 字幕一律繁體中文：影片附繁體字幕就用大字打開，只有簡體就請 YouTube 轉成繁體，其他語言（日文、英文…）一律關掉
function captions(force){if(!P.ready||!force&&Date.now()-P.ccAt<250)return;P.ccAt=Date.now();let list=[];try{list=P.yt.getOption("captions","tracklist")||[]}catch{}
 const zh=P.cc==="off"?[]:list.filter(t=>/^zh/i.test(t.languageCode)&&t.kind!=="asr"),tw=zh.find(t=>/^zh-(hant|tw|hk|mo)/i.test(t.languageCode)),t=tw||zh[0];
 try{P.yt.setOption("captions","track",t?{languageCode:t.languageCode,...(!tw&&{translationLanguage:{languageCode:"zh-Hant",languageName:"中文（繁體字）"}})}:{});if(t)P.yt.setOption("captions","fontSize",3)}catch{}
 if(P.ccOn!==!!t){P.ccOn=!!t;place()}}
// 影片畫面：依設定放大並對準字幕。BAR 是上下多留的黑邊，YouTube 的標題和按鈕會落在黑邊裡，剛好被裁掉
const BAR=72,hider=$("#hide");let view={};
function place(){const s=$("#slot"),c=$("#cover");if(!s||wrap.hidden&&!c)return;const r=s.getBoundingClientRect(),W=r.width,H=r.height;
 for(const n of[wrap,c])if(n)Object.assign(n.style,{left:r.left+scrollX+"px",top:r.top+scrollY+"px",width:W+"px",height:H+"px"});
 const plain=P.ad||!view.yt,ar=!plain&&view.ar||16/9,w=(plain?1:view.zoom||1)*Math.min(W,H*ar),h=w/ar,at=(S,V,c)=>V<=S?(S-V)/2:Math.min(0,Math.max(S-V,S/2-c*V)),
  x=at(W,w,view.x??.5),y=at(H,h,view.y??.5),b=!plain&&view.ar&&!P.ccOn?BAR:0,f=$("#yt");
 if(f)Object.assign(f.style,{left:x+"px",top:y-b+"px",width:w+"px",height:h+2*b+"px"});
 if(view.hide){const[a,z]=view.hide;Object.assign(hider.style,{top:y+a*h+"px",height:(z-a)*h+"px",fontSize:Math.min((z-a)*h*.5,H*.12)+"px"})}}
addEventListener("resize",place);
const show=s=>{view=s;hider.hidden=true;place()};
function cover(...k){$("#cover")?.remove();if(k.length){document.body.append(el("div",{id:"cover"},...k));place()}}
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
function home(){screen(el("section",{class:"home"},el("div",{class:"couplet"},stack("前奏一下全家靜")),
 el("div",{class:"mid"},el("div",{class:"dou"},el("span",{},"羊")),el("h1",{},"圍爐接歌王"),el("p",{class:"sub"},"歌放到一半會停，下一句換你唱。唱完按「揭曉」聽原唱，大家一起判定，唱對就收歌卡、拿福點。"),
 el("div",{class:"row big"},btn("開始玩",setup,"go"),btn("歌單",list,"line"),document.fullscreenEnabled&&btn("全螢幕",()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen(),"line"))),
 el("div",{class:"couplet"},stack("副歌一出滿堂紅"))));}
// 設定
function setup(){const t=el("div");const draw=()=>{const solo=cfg.mode==="ladder";t.replaceChildren(el("div",{class:"setup"},el("h2",{},"今晚怎麼玩"),
 el("div",{class:"opts"},[["team","分隊對抗","各隊輪流接歌，最後比福點"],["ladder","十關闖關","一隊挑戰十關，唱錯就結束"]].map(([k,a,b])=>el("button",{type:"button",class:"opt","aria-pressed":String(cfg.mode===k),onclick:()=>{cfg.mode=k;draw()}},el("b",{},a),el("small",{},b)))),
 el("div",{class:"panel"},el("b",{},solo?"挑戰者":"隊伍（2 到 6 隊）"),(solo?cfg.teams.slice(0,1):cfg.teams).map((n,i)=>el("div",{class:"team"},el("input",{value:n,maxLength:10,"aria-label":"隊名 "+(i+1),oninput:e=>cfg.teams[i]=e.target.value}),!solo&&btn("移除",()=>{cfg.teams.splice(i,1);draw()},"",cfg.teams.length<=2))),
 !solo&&el("div",{class:"row",style:"margin-top:12px"},btn("加一隊",()=>{cfg.teams.push(["小孩隊","阿公阿嬤隊","姑姑隊","舅舅隊"].find(x=>!cfg.teams.includes(x))||"新隊伍");draw()},"line",cfg.teams.length>=6))),
 el("div",{class:"panel row"},!solo&&el("label",{},"每隊唱幾首",sel([3,5,8],cfg.rounds,v=>cfg.rounds=v)),el("label",{},"接唱時間（秒）",sel([10,15,20,30],cfg.secs,v=>cfg.secs=v))),
 el("div",{class:"row big"},btn("開始",begin,"go"),btn("回首頁",home,"line"))))};draw();screen(t)}
const sel=(o,v,f)=>{const s=el("select",{onchange:e=>f(+e.target.value)},o.map(x=>el("option",{value:x},String(x))));s.value=v;return s};
function begin(){cfg.teams=cfg.teams.map((t,i)=>t.trim()||"第 "+(i+1)+" 隊");save("cfg",cfg);beep([]);playing=true;awake();
 G={mode:cfg.mode,turn:0,used:new Set(),teams:(cfg.mode==="ladder"?cfg.teams.slice(0,1):cfg.teams).map(name=>({name,pts:0,cards:[],help:{replay:1,rescue:1,swap:1}}))};board()}
const team=()=>G.teams[G.turn%G.teams.length], round=()=>Math.floor(G.turn/G.teams.length);
const worth=()=>G.mode==="ladder"?LADDER[round()]:200+round()*200;
function side(){return el("aside",{class:"side"},G.mode==="ladder"?el("ol",{class:"ladder"},LADDER.map((v,i)=>el("li",{class:i===round()?"now":i<round()?"done":""},el("span",{},"第 "+(i+1)+" 關"),el("span",{},v.toLocaleString())))):G.teams.map(t=>el("div",{class:"score"+(t===team()?" on":"")},el("b",{},t.name),el("strong",{},t.pts.toLocaleString()),el("small",{},"歌卡 "+t.cards.length+" 張"))),
 el("div",{class:"end"},btn("結束這局",()=>{if(G.quit)finish();else{G.quit=1;toast("再按一次就結束並看結果");setTimeout(()=>G&&(G.quit=0),4000)}},"line")))}
const layout=(...m)=>screen(el("section",{class:"play"},el("div",{class:"main"},...m),side()));
const head=(a,b)=>el("div",{class:"head"},el("h2",{},a),el("span",{class:"pts"},b));
const left=c=>songs.filter(s=>s.cat===c&&!G.used.has(s.id));
function board(){if(!songs.some(s=>!G.used.has(s.id))){G.used.clear();toast("歌單唱完一輪了，重新洗牌")}
 layout(head(team().name+"，選一類歌",(G.mode==="ladder"?"第 "+(round()+1)+" 關":"第 "+(round()+1)+" 輪")+"　"+worth().toLocaleString()+" 福點"),
 el("div",{class:"cats"},cats().map(c=>el("button",{type:"button",class:"cat",disabled:!left(c).length,onclick:()=>pick(c)},c,el("small",{},left(c).length?"還有 "+left(c).length+" 首":"唱完了")))),
 G.mode==="ladder"&&round()>0&&el("div",{class:"ctl"},btn("見好就收，帶走 "+team().pts.toLocaleString()+" 福點",finish,"line")))}
function pick(c){const p=left(c).length?left(c):songs.filter(s=>!G.used.has(s.id));if(!p.length){G.used.clear();return board()}const s=p[Math.floor(Math.random()*p.length)];G.used.add(s.id);song(s)}
// 一題：聽歌、接唱、揭曉、判定。影片盡量放大，隊名和按鈕收在上面一列
const LEAD=3, BACK=4.5; // 提早幾秒開始播（先看歌名卡，等 YouTube 的按鈕消失）、揭曉時倒回幾秒
function song(s){const ctl=el("div",{class:"ctl"}),h=team().help;
 screen(el("section",{class:"stage"},el("div",{class:"bar"},el("div",{class:"now"},el("b",{},s.title),el("span",{},s.artist),el("span",{class:"pts"},team().name+"　"+worth().toLocaleString()+" 福點")),el("p",{id:"tip",role:"status",hidden:true}),ctl),el("div",{id:"slot"})));
 let phase="",cutAt=s.cut,remain=0;
 const swap=()=>btn("換一首",()=>{h.swap=0;pick(s.cat)},"",!h.swap);
 const setCtl=(...b)=>ctl.replaceChildren(...b.filter(Boolean));
 P.err=()=>{phase="error";stopAll();cover(el("div",{class:"say"},"這支影片不能播"),el("div",{class:"hint"},"可能被下架或限制播放，換一首不扣求救"));setCtl(btn("換下一首",()=>pick(s.cat),"go"));keys={}};
 const listen=()=>{phase="listen";const from=Math.max(0,s.start-LEAD);let card=true;
  cover(el("div",{class:"say"},"《"+s.title+"》"),el("div",{class:"hint"},s.artist),el("div",{class:"hint"},"歌停的時候，"+team().name+"接唱下一句"));
  setCtl(btn(["現在停",kbd("空白鍵")],cut,"go"),btn("重播",()=>{stopAll();listen()}),swap());keys={" ":cut};
  playFrom(s,from,s.cut,cut,c=>{if(card){P.yt.setVolume(Math.min(100,Math.max(15,(c-from)*50)));if(c>=from+LEAD){card=false;P.yt.setVolume(100);cover()}}hider.hidden=!(s.hide&&c>=s.hideAt)},15)};
 function cut(){if(phase!=="listen")return;const c=P.ready?P.yt.getCurrentTime():0;if(c<=s.start+.5||c>s.cut+8)return;phase="sing";stopAll();cutAt=c;beep([[660,.15],[880,.3]]);remain=cfg.secs;count()}
 function count(){const num=el("div",{class:"num"},String(remain)),hint=el("div",{class:"hint"},"《"+s.title+"》"+team().name+"接唱");
  cover(el("div",{class:"say"},"下一句，換你！"),num,hint);
  const buttons=()=>setCtl(btn(["唱完了，揭曉",kbd("空白鍵")],reveal,"go"),btn("再聽一次",()=>{h.replay=0;stopAll();listen()},"",!h.replay),btn("全家救援 +20 秒",()=>{h.rescue=0;remain+=20;num.textContent=remain;hint.textContent="大家都可以幫忙唱！";buttons()},"",!h.rescue),swap());buttons();
  keys={" ":reveal};timers.push(setInterval(()=>{if(remain<=0)return;remain--;num.textContent=remain;if(remain<=3&&remain>0)beep([[520,.12]]);if(!remain){beep([[300,.5]]);num.textContent="時間到"}},1000))}
 // 揭曉後一直播到主持人判定，字幕才不會被 YouTube 的暫停畫面蓋住
 const original=()=>{stopAll();cover();playFrom(s,Math.max(0,cutAt-BACK),null)};
 function reveal(){if(phase!=="sing")return;phase="reveal";original();judge()}
 function judge(){setCtl(btn(["唱對了",kbd("Y")],()=>result(s,true),"yes"),btn(["沒唱對",kbd("N")],()=>result(s,false)),btn("再聽原唱",original,"line"),!TOUCH&&btn("以後都停在這裡",()=>{s.cut=Math.round(cutAt*10)/10;s.start=Math.min(s.start,Math.max(0,s.cut-10));save("songs",songs);toast("記住了，《"+s.title+"》停在 "+s.cut+" 秒")},"line"));
  keys={y:()=>result(s,true),n:()=>result(s,false)}}
 listen()}
const card=s=>{const t=s.title.replace(/（.*?）/g,"")||s.title,k=stack(t),v=k.length<=8;const c=el("div",{class:"card"},el("i",{},s.cat),el("b",{class:v?k.length>5?"v sm":"v":""},v?k:t),el("span",{},s.artist));c.style.setProperty("--c",color(s.cat));return c};
function result(s,ok){P.err=null;const t=team(),w=worth();if(ok){t.pts=G.mode==="ladder"?w:t.pts+w;t.cards.push(s);beep([[523,.15],[659,.15],[784,.15],[1047,.5]])}else beep([[330,.25],[247,.5]]);
 const last=G.mode==="ladder"?(!ok||round()>=9):G.turn+1>=cfg.rounds*G.teams.length;
 const next=()=>{G.turn++;last?finish():board()};
 layout(el("div",{class:"res"},el("div",{class:"say"},ok?"唱對了！":"差一點！"),ok&&card(s),el("p",{class:"big"},ok?t.name+(G.mode==="ladder"?"累積 ":"拿到 ")+w.toLocaleString()+" 福點，收下一張歌卡":G.mode==="ladder"?"闖關結束":"沒關係，下一輪再來"),btn(last?"看結果":["下一位",kbd("空白鍵")],next,"go big")));keys={" ":next}}
function finish(){playing=false;awake();$("#toast").classList.remove("on");const r=[...G.teams].sort((a,b)=>b.pts-a.pts),top=r.filter(t=>t.pts===r[0].pts);
 const msg=G.mode==="ladder"?r[0].name+"帶走 "+r[0].pts.toLocaleString()+" 福點":r[0].pts===0?"這局大家都還沒開張":top.length>1?top.map(t=>t.name).join("、")+"平手":r[0].name+"是今年接歌王";
 screen(el("section",{},el("h2",{class:""},msg),el("div",{class:"rank"},r.map(t=>el("div",{class:"panel"},el("div",{class:"head"},el("b",{class:"big"},t.name),el("span",{class:"pts"},t.pts.toLocaleString()+" 福點")),t.cards.length?el("div",{class:"cards"},t.cards.map(card)):el("p",{},"還沒收到歌卡")))),el("div",{class:"row big"},btn("再玩一局",setup,"go"),btn("回首頁",home,"line"))));beep([[523,.2],[659,.2],[784,.2],[1047,.6]])}
// 歌單
const ytId=u=>{u=u.trim();if(/^[\w-]{11}$/.test(u))return u;const m=u.match(/(?:youtu\.be\/|[?&]v=|\/(?:shorts|embed|live)\/)([\w-]{11})/);return m?m[1]:null};
const ytUrl=(id,t)=>"https://www.youtube.com/watch?v="+id+(t?"&t="+Math.floor(t)+"s":"");
const link=(t,href,c="btn")=>el("a",{href,target:"_blank",rel:"noopener",class:c},t);
const valid=a=>Array.isArray(a)&&a.length&&a.every(s=>s&&typeof s.title==="string"&&s.title&&typeof s.artist==="string"&&typeof s.cat==="string"&&s.cat&&ytId(String(s.yt))===s.yt&&Number.isFinite(s.start)&&Number.isFinite(s.cut)&&s.start>=0&&s.cut>s.start);
function list(){const file=el("input",{type:"file",accept:".json",hidden:true,onchange:async e=>{try{const a=JSON.parse(await e.target.files[0].text());if(!valid(a))throw 0;songs=upgrade(a);save("songs",songs);list();toast("匯入 "+songs.length+" 首")}catch{toast("這個檔案不是圍爐接歌王的歌單")}}});
 screen(el("section",{},el("div",{class:"head"},el("h2",{},"歌單，共 "+songs.length+" 首"),el("div",{class:"row"},btn("加一首（貼 YouTube 連結）",()=>edit(null),"go"),btn("匯出",()=>{const a=el("a",{href:URL.createObjectURL(new Blob([JSON.stringify(songs,null,1)],{type:"application/json"})),download:"圍爐接歌王歌單.json"});a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}),btn("匯入",()=>file.click()),btn("回首頁",home,"line"),file)),
 el("div",{class:"songs"},cats().flatMap(c=>songs.filter(s=>s.cat===c)).map(s=>el("div",{class:"song"},el("div",{},el("b",{},s.title),"　",el("small",{},s.artist+"・"+s.cat)),el("small",{},"停在 "+s.cut+" 秒"),link("看影片",ytUrl(s.yt,s.start)),btn("調整",()=>edit(s),"line"))))))}
// 編輯一首歌
const ZOOMS=[[1,"不放大"],[1.2,"放大 1.2 倍"],[1.4,"放大 1.4 倍"],[1.6,"放大 1.6 倍"],[1.8,"放大 1.8 倍"],[2,"放大 2 倍"],[2.5,"放大 2.5 倍"]];
const SPOTS=[["中間",.5,.5],["下面",.5,1],["上面",.5,0],["左邊",0,.5],["右邊",1,.5],["左下",0,1],["右下",1,1]];
const HIDES=[["不用遮",null],["上排字幕",[.64,.79]],["下排字幕",[.8,.95]],["兩排字幕",[.64,.95]],["整個畫面",[0,1]]];
// 下拉選單：目前的值不在選項裡就多一個「維持原設定」
const choose=(label,opts,now,fn)=>{const i=opts.findIndex(o=>JSON.stringify(o.slice(1))===JSON.stringify(now)),s=el("select",{onchange:e=>e.target.value>=0&&fn(...opts[e.target.value].slice(1))},i<0&&el("option",{value:-1},"維持原設定"),opts.map((o,k)=>el("option",{value:k},o[0])));s.value=i;return el("label",{},label,s)};
function edit(s){const n=s?{...s}:clean({cat:cats()[0]||"過年歌",title:"",artist:"",yt:"",start:0,cut:30});
 const box=k=>app.querySelector(`[data-k=${k}]`);
 const f=(l,k,num,on)=>{const i=el("input",num?{type:"number",min:0,step:.1,value:n[k],oninput:e=>n[k]=+e.target.value}:{value:k==="yt"&&n.yt?ytUrl(n.yt):n[k],oninput:e=>{n[k]=e.target.value;on?.()}});i.dataset.k=k;return el("label",{},l,i)};
 const now=el("b",{class:"clock"},"0.0 秒"),setv=(k,v)=>{n[k]=Math.round(v*10)/10;box(k).value=n[k]};
 const cur=()=>P.ready?P.yt.getCurrentTime()||0:0;
 let peekEnd=0;const clip=()=>({...n,yt:ytId(n.yt)}), peek=()=>{const id=ytId(n.yt);if(!id||id!==P.cur)return;P.cc=n.cc;show(clip());captions(true);hider.hidden=!n.hide;peekEnd=Date.now()+3000};
 const listen=(from,to)=>{const id=ytId(n.yt);if(!id)return toast("請先貼上 YouTube 連結");stopAll();playFrom(clip(),from,to,()=>P.yt.pauseVideo(),c=>{now.textContent=c.toFixed(1)+" 秒";hider.hidden=!(n.hide&&(Date.now()<peekEnd||c>=n.hideAt&&c<n.cut))})};
 const jump=d=>{if(!P.ready||!ytId(n.yt))return;listen(Math.max(0,cur()+d),null)};
 // 貼上連結就向 YouTube 問影片標題和寬高比，歌名還空著就先填上
 let asked="";const ask=async()=>{const id=ytId(n.yt);if(!id||id===asked)return;asked=id;n.ar=null;n.cc="auto";n.zoom=1;n.x=n.y=.5;n.hide=null;n.hideAt=0;box("hideAt").value=0;looks();listen(0,null);
  try{const j=await(await fetch("https://www.youtube.com/oembed?format=json&url="+encodeURIComponent(ytUrl(id)))).json();if(asked!==id)return;const r=j.width/j.height;n.ar=Math.abs(r-16/9)<.05?16/9:r;if(!n.title.trim()&&j.title){n.title=(j.title.match(/[《【「『](.+?)[》】」』]/)?.[1]||j.title).slice(0,20);box("title").value=n.title}}catch{}};
 const nudge=d=>{if(!n.hide)return toast("先選要遮哪一排");const k=Math.max(-n.hide[0],Math.min(1-n.hide[1],d));n.hide=n.hide.map(v=>+(v+k).toFixed(3));looks();peek()};
 const find=()=>window.open("https://www.youtube.com/results?search_query="+encodeURIComponent([n.title,n.artist,"KTV 繁體字幕"].filter(x=>x.trim()).join(" ")),"_blank","noopener");
 const look=el("div",{class:"form"}),looks=()=>look.replaceChildren(
  choose("YouTube 字幕",[["自動（只開繁體中文）","auto"],["關掉","off"]],[n.cc],v=>{n.cc=v;peek()}),
  choose("放大畫面",ZOOMS.map(([v,t])=>[t,v]),[n.zoom],v=>{n.zoom=v;if(v>1&&n.x===.5&&n.y===.5){n.y=1;looks()}peek()}),
  choose("放大時對準",SPOTS,[n.x,n.y],(x,y)=>{n.x=x;n.y=y;peek()}),
  choose("先遮住下一句",HIDES,[n.hide],v=>{n.hide=v;if(v&&!(n.hideAt>n.start&&n.hideAt<n.cut))setv("hideAt",Math.max(0,n.cut-5));looks();peek()}));
 looks();
 screen(el("section",{},head(s?"調整《"+s.title+"》":"加一首歌",""),el("div",{class:"edit",style:"margin-top:16px"},el("div",{},el("div",{id:"slot"}),el("div",{class:"ctl",style:"margin-top:12px"},btn("從頭播",()=>listen(0,null)),btn("退 5 秒",()=>jump(-5)),btn("跳 10 秒",()=>jump(10)),now),el("div",{class:"ctl",style:"margin-top:12px"},btn("從這裡開始播",()=>setv("start",cur()),"line"),btn("停在這裡",()=>{setv("cut",cur());P.ready&&P.yt.pauseVideo();if(n.start>=n.cut)setv("start",Math.max(0,n.cut-20))},"go"),btn("試聽這一題",()=>listen(n.start,n.cut),"line"))),
 el("div",{class:"panel"},el("div",{class:"form"},el("div",{class:"wide"},f("YouTube 連結","yt",0,ask)),f("歌名","title"),f("歌手","artist"),f("分類","cat"),f("開始秒數","start",1),f("停歌秒數","cut",1),f("從第幾秒開始遮","hideAt",1)),
  el("h3",{},"字幕"),look,el("div",{class:"row",style:"margin-top:12px"},btn("遮條往上",()=>nudge(-.02),"line"),btn("遮條往下",()=>nudge(.02),"line"),btn("從這裡開始遮",()=>{if(!n.hide)return toast("先選要遮哪一排");setv("hideAt",cur())},"line"),btn("上 YouTube 找字幕版",find,"line")),
  el("div",{class:"row",style:"margin-top:18px"},btn("儲存",()=>{const id=ytId(n.yt);const o={...n,id,yt:id,title:n.title.trim(),artist:n.artist.trim(),cat:n.cat.trim()};if(!id||!valid([o]))return toast("請填歌名、分類和 YouTube 連結，停歌秒數要比開始晚");if(songs.some(x=>x.yt===id&&x!==s))return toast("這支影片已經在歌單裡");s?Object.assign(s,clean(o)):songs.push(clean(o));save("songs",songs);list();toast("存好了")},"go"),btn("取消",list,"line"),s&&btn("刪除這首",()=>{if(songs.length<2)return toast("歌單至少要留一首");songs=songs.filter(x=>x!==s);save("songs",songs);list();toast("已刪除《"+s.title+"》")},"line"))))));
 asked=n.yt||"";P.err=()=>toast("這支影片不能在遊戲裡播，換一支試試");wrap.hidden=false;show({});}
addEventListener("keydown",e=>{if(e.repeat||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;const f=keys[e.key.toLowerCase()];if(f){e.preventDefault();f()}});
home();boot();
