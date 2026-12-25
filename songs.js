// 內建歌單。影片都挑畫面上就有繁體中文大字歌詞的版本。
// 每一列：分類、歌名、歌手、YouTube 影片、從第幾秒開始播、第幾秒停下來換人接唱、畫面設定（可省略）
// 畫面設定：zoom 放大倍率，x／y 放大時對準的位置（0 到 1），ar 影片寬高比（沒寫就是 16:9），
//           hide 要遮住的高度範圍（下一句會提早出現的影片用），hideAt 從第幾秒開始遮
window.DEFAULT_CATS = ["過年歌", "長輩金曲", "台語金曲", "九〇年代", "千禧年代", "近年熱歌"];
window.DEFAULT_SONGS = [
["過年歌","恭喜恭喜","卓依婷","LWw1CFdqdkY",31.4,49.9,{ar:1.467,zoom:1.45,y:1,hide:[.81,.96],hideAt:45.8}],
["過年歌","恭喜發財","劉德華","aXo0F1UqIAM",27,41.2],
["過年歌","財神到（粵語）","許冠傑","zUkLN-SwpU4",34,52.8,{zoom:1.5,y:1,hide:[.79,.94],hideAt:52.35}],
["過年歌","大團圓","Astro 群星","9IjwRMQMiS4",45,60.95],
["過年歌","祝福你（粵語）","華納群星","eGwr7AK3Lnk",14,30.3,{ar:1.467,zoom:1.4,y:1,hide:[.64,.78],hideAt:27.7}],
["長輩金曲","月亮代表我的心","鄧麗君","wOuFMIVBPlM",48.9,60.9,{zoom:1.35,y:.48}],
["長輩金曲","甜蜜蜜","鄧麗君","Uc7MYu0BRdg",27.4,40.75,{ar:1.333,zoom:1.55,y:1}],
["長輩金曲","追夢人","鳳飛飛","zHW34aGxPco",63.2,81.2,{zoom:1.1,y:1,hide:[.83,.97],hideAt:79}],
["長輩金曲","一翦梅","費玉清","VKq2flvS7dw",71,91.2,{zoom:1.35,y:.45}],
["長輩金曲","恰似你的溫柔","蔡琴","KfROy1ZoSHg",55.7,71.65,{zoom:2.2,x:.665,y:.49}],
["台語金曲","愛拚才會贏","葉啟田","rBiE1dNaSqg",56.7,71.2,{ar:1.342,zoom:1.4,y:1,hide:[.68,.95],hideAt:70.4}],
["台語金曲","歡喜就好","陳雷","GPoTmtykcGY",43.9,57.95,{ar:1.333,zoom:1.45,y:1,hide:[.81,.94],hideAt:56}],
["台語金曲","家後","江蕙","KAntP2xs8FE",42.6,57.65,{ar:1.333,zoom:1.45,y:1,hide:[.8,.94],hideAt:52.1}],
["台語金曲","世界第一等","伍佰 & China Blue","GwK5aJOo1A4",72.4,87.55,{ar:1.333,zoom:2,y:1}],
["台語金曲","浪子回頭","茄子蛋","5SpuDtWbDX8",78.6,99.9],
["九〇年代","吻別","張學友","mIF-nn_y2_8",90.8,105.95,{zoom:1.45,y:1}],
["九〇年代","忘情水","劉德華","j7t_vra34pU",60.8,75,{hide:[.05,.97],hideAt:74.05}],
["九〇年代","朋友","周華健","JFz0qv29Fzg",58.7,73.3,{zoom:1.1,hide:[.25,.75],hideAt:72.6}],
["九〇年代","聽海","張惠妹","kG3icESTscM",107.4,123.3,{zoom:1.4,y:1}],
["九〇年代","心太軟","任賢齊","QBDEJD0bTCw",125.4,141.75,{ar:1.333,zoom:1.45,y:1,hide:[.81,.94],hideAt:135}],
["九〇年代","大海","張雨生","Bxzj9Hq4VTc",63.5,81.3,{zoom:1.1,y:.45,hide:[.34,.63],hideAt:80.62}],
["千禧年代","晴天","周杰倫","dllBY_Hdd88",84.6,98.5,{zoom:1.4}],
["千禧年代","遇見","孫燕姿","5uDUn5zW8Co",60.3,76.2,{ar:1.342,zoom:1.4,y:1,hide:[.8,.94],hideAt:70.85}],
["千禧年代","日不落","蔡依林","Kp3bJvuPnIk",52.5,67.3,{zoom:1.05,y:1}],
["千禧年代","戀愛ing","五月天","481nbzUGuuE",63,79.25,{zoom:1.6,y:1}],
["千禧年代","勇氣","梁靜茹","qzfi7cM4zW0",64.7,80.45,{zoom:1.6}],
["千禧年代","溫柔","五月天","gTYfN5-RM8o",103.6,116.5],
["近年熱歌","告白氣球","周杰倫","G9UQ63tWIqA",59.6,74.95],
["近年熱歌","愛人錯過","告五人","XlaZ3-Jnmzs",53.4,67.2,{zoom:1.12}],
["近年熱歌","如果可以","韋禮安","1C1rTd-ebyM",45.6,61.55,{zoom:1.1}],
["近年熱歌","以後別做朋友","周興哲","RfAOMqOF45Q",73.3,88.1,{zoom:1.2,y:.45}],
["近年熱歌","刻在我心底的名字","盧廣仲","8APuyXVLDtM",97.5,112.35,{zoom:1.5,y:1}],
["近年熱歌","行星","理想混蛋","Zn8M6mcGNoo",101.9,116.35,{zoom:2,x:.73,y:.5}]
].map(([cat,title,artist,yt,start,cut,view])=>({v:2,cat,title,artist,yt,start,cut,cc:"off",ar:16/9,...view}));
// 第一版內建的影片和停歌秒數，順序和上面相同；讀到第一版存下來的歌單時，用來換成有字幕的新影片
window.V1_SONGS = "JF77rNVldIM:45 8pifUrKaQQI:45 V3ZrlIlUAa4:48 pJm7CyWWgfg:58 eGwr7AK3Lnk:45 IgvDMB5fR-8:50 5eF8oOWtsk4:50 dZqUFh96_JQ:78 VKq2flvS7dw:92 Yvg3L7RbFHY:60 bTPEofbCxB8:72 69XwkAF8kbg:42 KAntP2xs8FE:148 jPu3u8kfxCw:50 x3bDhtuC5yk:105 mIF-nn_y2_8:75 pRxosX886LM:70 6lbPgfKK7m4:45 mLk61pfiHQ0:106 ZSWeurc1yMw:40 EXaLvBGqQww:60 DYptgVvkVLQ:57 m4nu_F_9dWU:75 1GA8z-Wliew:52 iSkRGgYSQfY:121 nDchQNPuA0k:61 nWb_X3ZJQjw:70 bu7nU9Mhpyo:70 6D79CYTxvOM:58 8MG--WuNW1Y:160 Ew4VvF0DPMc:77 m78lJuzftcc:120 Zn8M6mcGNoo:106".split(" ").map(x=>x.split(":"));
