/* 左墙上的窗(宗与宗之间的「几格戏」用):墙上只有一扇完整的大窗,窗棂把它分成若干窗格,每一格是一个故事发生的场景。
   窗棂可以随时重排:layout(3,2)=六格(默认),layout(1,1)=撤掉窗棂、整扇窗是一整块(铺一张大图用)。
   窗外只是一层朦胧的底色:不管分成几格,后面都是同一片天,不是各自一幅画。
   天色(白天/黄昏/夜里)和天气(晴/雪)是整排窗一起变的。场景里的人偶、道具由别处放进 scene(i) 返回的那层。
   这里只管窗、天色、雪,不管故事。引擎在建屋子时调 MP_WINDOW.mount(#d2Win)。
   雪只在镜头转向左墙时才动(#canvas.d2-left),平时停着不耗性能。 */
(function (w) {
  'use strict';
  var CSS =
    /* 一扇大窗,嵌在墙里:窗洞的进深、厚窗框、窗台;分成两排时中间横档上有一枚插销 */
    '.lw-win{position:absolute;left:251px;top:108px;width:1630px;height:650px;--tint:rgba(0,0,0,0)}' +
    '.lw-w{position:relative;width:100%;height:100%;box-sizing:border-box;padding:20px;border-radius:5px 5px 2px 2px;' +
      'background:linear-gradient(90deg,#6b3a1e 0,#4a2412 12%,#55290f 88%,#3a1a0a 100%);' +
      'box-shadow:0 0 0 3px #22100a,inset 0 2px 0 rgba(255,200,150,.18),inset 0 0 0 2px rgba(0,0,0,.35),0 14px 30px rgba(0,0,0,.6),-10px 0 26px rgba(0,0,0,.25)}' +
    /* 窗台:比窗框宽,往屋里探出来一截,底下有影子 */
    '.lw-w::after{content:"";position:absolute;left:-26px;right:-26px;bottom:-30px;height:30px;border-radius:2px 2px 4px 4px;background:linear-gradient(180deg,#8a5230 0,#6b3a1e 28%,#3d1d0f 100%);box-shadow:0 14px 18px rgba(0,0,0,.55),inset 0 2px 0 rgba(255,210,160,.25)}' +
    /* 插销:中间横档上一枚黄铜的 */
    '.lw-win[data-rows="2"] .lw-w::before{content:"";position:absolute;left:50%;top:50%;width:16px;height:34px;margin:-17px 0 0 -8px;border-radius:5px;z-index:3;background:linear-gradient(90deg,#8a6a2a,#e2c067 45%,#7a5a1e);box-shadow:0 2px 4px rgba(0,0,0,.6)}' +
    /* 窗外:整扇窗后面是同一层天色、远景和雪,窗棂只是压在它上面的框 */
    '.lw-out{position:absolute;inset:20px;overflow:hidden;background:#1a1d3a}' +
    '.lw-view{position:absolute;inset:0}' +
    '.lw-sky{position:absolute;inset:0;opacity:0;transition:opacity 1.8s ease}' +
    '.lw-sky.day{background:radial-gradient(50% 70% at 72% 20%,rgba(255,250,228,.8),transparent 70%),linear-gradient(180deg,#8fa9c2 0,#b9c8d2 55%,#cfd0c6 100%)}' +
    '.lw-sky.dusk{background:radial-gradient(60% 60% at 68% 82%,rgba(255,196,128,.75),transparent 72%),linear-gradient(180deg,#3f3160 0,#84546a 50%,#c58458 100%)}' +
    '.lw-sky.night{background:radial-gradient(40% 50% at 74% 22%,rgba(196,204,236,.34),transparent 72%),linear-gradient(180deg,#0e1028 0,#1a1e44 60%,#272a52 100%)}' +
    '.lw-win[data-time="day"] .lw-sky.day,.lw-win[data-time="dusk"] .lw-sky.dusk,.lw-win[data-time="night"] .lw-sky.night{opacity:1}' +
    /* 远处的屋顶、钟楼、柏树:只是一道糊掉的暗影,让人知道窗外有个世界 */
    '.lw-far{position:absolute;left:-20px;right:-20px;bottom:-14px;height:40%;filter:blur(9px);opacity:.26;transition:opacity 1.8s}' +
    '.lw-far::before{content:"";position:absolute;inset:0;background:#2a2638;' +
      'clip-path:polygon(0 62%,5% 60%,7% 30%,9% 60%,15% 58%,18% 44%,24% 44%,26% 56%,33% 55%,35% 12%,38% 12%,39% 52%,46% 50%,49% 38%,55% 38%,57% 54%,63% 53%,65% 26%,67% 53%,72% 50%,76% 40%,83% 40%,85% 55%,91% 54%,93% 34%,95% 56%,100% 52%,100% 100%,0 100%)}' +
    '.lw-win[data-time="night"] .lw-far{opacity:.6}' +
    /* 雪:两张点阵各自平铺,整层往右下挪一整格的整数倍再回到起点,接缝看不出来。隔着玻璃看,所以是虚的 */
    '.lw-snow{position:absolute;left:-180px;top:-220px;width:calc(100% + 180px);height:calc(100% + 220px);pointer-events:none;opacity:0;transition:opacity 1.4s;filter:blur(1.2px);animation:lw-fall 12s linear infinite;animation-play-state:paused;' +
      'background-image:radial-gradient(circle,#fff 0 2px,transparent 3.2px),radial-gradient(circle,rgba(255,255,255,.85) 0 1.5px,transparent 2.6px);background-size:90px 110px,60px 55px;background-position:12px 20px,40px 8px}' +
    '.lw-snow.near{animation-duration:7s;filter:blur(2px);background-image:radial-gradient(circle,#fff 0 3.4px,transparent 5px),radial-gradient(circle,rgba(255,255,255,.9) 0 2.6px,transparent 4px);background-size:180px 220px,90px 110px;background-position:30px 60px,70px 15px}' +
    '.lw-win[data-weather="snow"] .lw-snow{opacity:.7}' +
    '#canvas.d2-left .lw-snow{animation-play-state:running}' +
    '@keyframes lw-fall{to{transform:translate(180px,220px)}}' +
    '.lw-haze{position:absolute;inset:0;background:linear-gradient(180deg,rgba(255,255,255,.06),rgba(255,255,255,.16));pointer-events:none}' +
    /* 窗洞的进深:上沿和左沿压一道深影,像墙有厚度 */
    '.lw-out::after{content:"";position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 26px 30px -8px rgba(0,0,0,.6),inset 22px 0 26px -10px rgba(0,0,0,.45),inset -8px 0 14px -8px rgba(0,0,0,.3)}' +
    /* 窗格:自己不画天,只是窗外那层上面的框;格与格之间的缝就是窗棂 */
    '.lw-grid{position:relative;width:100%;height:100%;display:grid;gap:14px}' +
    '.lw-pane{position:relative;overflow:hidden;box-shadow:0 0 0 7px #4a2412,0 0 0 9px #1c0c05,inset 0 0 0 2px rgba(0,0,0,.5)}' +
    '.lw-scene{position:absolute;inset:0}' +
    /* 天色给场景里的东西罩一层:夜里发蓝发暗,黄昏偏橙 */
    '.lw-tint{position:absolute;inset:0;pointer-events:none;mix-blend-mode:multiply;background:var(--tint);transition:background 1.8s}' +
    '.lw-win[data-time="dusk"]{--tint:rgba(255,190,140,.30)}' +
    '.lw-win[data-time="night"]{--tint:rgba(70,78,150,.55)}' +
    /* 玻璃:四角结着霜,斜着一道反光 */
    '.lw-glass{position:absolute;inset:0;pointer-events:none;background:' +
      'radial-gradient(90px 70px at 0 100%,rgba(255,255,255,.34),transparent 70%),radial-gradient(80px 60px at 100% 100%,rgba(255,255,255,.28),transparent 70%),radial-gradient(60px 46px at 0 0,rgba(255,255,255,.14),transparent 70%),' +
      'linear-gradient(115deg,rgba(255,255,255,.09) 0,rgba(255,255,255,.02) 20%,transparent 21%,transparent 62%,rgba(255,255,255,.05) 63%,transparent 76%)}';
  function css() { var st = document.getElementById('mpWindowCss'); if (!st) { st = document.createElement('style'); st.id = 'mpWindowCss'; document.head.appendChild(st); } st.textContent = CSS; }

  var host = null, panes = [];
  /* cols=横着分几格,rows=竖着分几格;(1,1)就是不分。窗格按「先从左到右、再从上到下」编号(0 是左上)。 */
  function layout(cols, rows) {
    if (!host) return;
    cols = cols || 1; rows = rows || 1; host.innerHTML = ''; panes = []; host.dataset.cols = cols; host.dataset.rows = rows;
    var win = document.createElement('div'); win.className = 'lw-w';
    win.innerHTML = '<div class="lw-out"><div class="lw-view"><div class="lw-sky day"></div><div class="lw-sky dusk"></div><div class="lw-sky night"></div><div class="lw-far"></div><div class="lw-snow"></div><div class="lw-snow near"></div><div class="lw-haze"></div></div></div><div class="lw-grid" style="grid-template-columns:repeat(' + cols + ',1fr);grid-template-rows:repeat(' + rows + ',1fr)"></div>';
    host.appendChild(win);
    for (var i = 0; i < cols * rows; i++) {
      var p = document.createElement('div'); p.className = 'lw-pane'; p.dataset.i = i;
      p.innerHTML = '<div class="lw-scene"></div><div class="lw-tint"></div><div class="lw-glass"></div>';
      win.querySelector('.lw-grid').appendChild(p); panes.push(p);
    }
  }
  /* 改窗外的天色/天气:time='day'|'dusk'|'night',weather='snow'|'none'。只给其中一项就只改那一项。 */
  function set(o) { if (!host || !o) return; if (o.time) host.dataset.time = o.time; if (o.weather) host.dataset.weather = o.weather; }
  function mount(el, o) { css(); host = el; host.classList.add('lw-win'); o = o || {}; layout(o.cols || 3, o.rows || 2); set({ time: o.time || 'day', weather: o.weather || 'snow' }); }
  /* 后墙上的壁炉(代码画的占位,等正式美术):烟囱墙、镜子、壁炉架、大理石炉框、炉膛里的柴和火。
     火的位置在墙面坐标 (1140, 1230) 附近;引擎转身看后墙时,它落在画面中下方。flare()=投进东西时火旺一下。 */
  var HCSS =
    '.hw{position:absolute;inset:0}' +
    '.hw svg{position:absolute;inset:0;width:100%;height:100%}' +
    '.hw-glow{position:absolute;left:540px;top:640px;width:1200px;height:760px;pointer-events:none;background:radial-gradient(50% 55% at 50% 78%,rgba(255,170,80,.42),rgba(255,120,40,.12) 55%,transparent 75%);animation:hw-flick 2.4s ease-in-out infinite;mix-blend-mode:screen}' +
    '@keyframes hw-flick{0%,100%{opacity:.85}22%{opacity:1}47%{opacity:.7}71%{opacity:.95}}' +
    '.hw-fire{position:absolute;left:960px;top:1040px;width:360px;height:290px;pointer-events:none}' +
    '.hw-fire i{position:absolute;bottom:26px;border-radius:50% 50% 46% 46%/68% 68% 32% 32%;transform-origin:50% 100%;filter:blur(5px);animation:hw-lick 1.1s ease-in-out infinite alternate}' +
    '.hw-fire i:nth-child(1){left:70px;width:220px;height:200px;background:radial-gradient(50% 60% at 50% 72%,#fff3b8,#ffb238 46%,rgba(214,70,16,.75) 74%,transparent 78%)}' +
    '.hw-fire i:nth-child(2){left:36px;width:130px;height:140px;background:radial-gradient(50% 60% at 50% 72%,#ffe08a,#ff8a22 50%,rgba(190,50,10,.7) 76%,transparent 80%);animation-duration:.8s;animation-delay:-.3s}' +
    '.hw-fire i:nth-child(3){left:200px;width:120px;height:150px;background:radial-gradient(50% 60% at 50% 72%,#ffe08a,#ff8a22 50%,rgba(190,50,10,.7) 76%,transparent 80%);animation-duration:.95s;animation-delay:-.6s}' +
    '@keyframes hw-lick{from{transform:scale(1,.9) skewX(-4deg)}to{transform:scale(.92,1.12) skewX(5deg)}}' +
    '.hw-fire.flare i{animation-duration:.35s}.hw-fire.flare{transform:scale(1.25,1.45);transform-origin:50% 100%;transition:transform .25s}' +
    '.hw-fire{transition:transform .9s}';
  function mountHearth(el) {
    if (!el) return; var st = document.getElementById('mpHearthCss'); if (!st) { st = document.createElement('style'); st.id = 'mpHearthCss'; document.head.appendChild(st); } st.textContent = HCSS;
    el.innerHTML = '<div class="hw"><svg viewBox="0 0 2280 1400" preserveAspectRatio="none">' +
      '<defs><linearGradient id="hwM" x1="0" x2="1"><stop offset="0" stop-color="#b9b0a2"/><stop offset=".5" stop-color="#e2dbcf"/><stop offset="1" stop-color="#a89e90"/></linearGradient>' +
      '<linearGradient id="hwW" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a5230"/><stop offset="1" stop-color="#4a2412"/></linearGradient></defs>' +
      '<rect x="660" y="200" width="960" height="1200" fill="rgba(0,0,0,.2)"/><rect x="660" y="200" width="26" height="1200" fill="rgba(0,0,0,.28)"/><rect x="1594" y="200" width="26" height="1200" fill="rgba(0,0,0,.28)"/>' +
      '<rect x="930" y="300" width="420" height="360" rx="6" fill="#c9a548"/><rect x="954" y="324" width="372" height="312" fill="#2c3550"/><path d="M954 636 L1326 324 V400 L1040 636 Z" fill="rgba(255,255,255,.08)"/>' +
      '<rect x="690" y="730" width="900" height="46" rx="4" fill="url(#hwW)"/><rect x="710" y="776" width="860" height="14" fill="#2a140a"/>' +
      '<path fill="url(#hwM)" d="M740 790 H1540 V1340 H740 Z"/><path fill="none" stroke="rgba(0,0,0,.25)" stroke-width="4" d="M772 822 H1508 V1340 M772 822 V1340"/>' +
      '<path fill="#0e0706" d="M930 1340 V1010 Q930 900 1140 900 Q1350 900 1350 1010 V1340 Z"/><path fill="none" stroke="#3a2a22" stroke-width="14" d="M930 1340 V1010 Q930 900 1140 900 Q1350 900 1350 1010 V1340"/>' +
      '<g fill="#2a160c"><rect x="1000" y="1292" width="280" height="30" rx="14"/><rect x="1030" y="1264" width="230" height="30" rx="14" transform="rotate(-7 1145 1279)"/></g>' +
      '<rect x="660" y="1340" width="960" height="60" fill="#3a2a22"/><rect x="660" y="1340" width="960" height="8" fill="rgba(255,255,255,.12)"/>' +
      '</svg><div class="hw-fire"><i></i><i></i><i></i></div><div class="hw-glow"></div></div>';
  }
  function flare() { var f = document.querySelector('.hw-fire'); if (!f) return; f.classList.add('flare'); clearTimeout(flare.t); flare.t = setTimeout(function () { f.classList.remove('flare'); }, 520); }
  w.MP_WINDOW = { mountHearth: mountHearth, flare: flare, mount: mount, layout: layout, set: set, scene: function (i) { return panes[i] ? panes[i].querySelector('.lw-scene') : null; }, count: function () { return panes.length; } };
})(window);
