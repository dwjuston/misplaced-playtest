/* 宗一的格子戏(canon A25;用户 2026-12-16 重做):左墙的整扇窗上画着铁路,从右下的夏拉斜到左上的巴勒莫,一列火车沿线走。
   到一处停下,冒出一个对话框,把那一幕里的人物摆进去;摆对了,要用的东西自己出现、这一幕演一遍、说明文字出来,火车往下一处开;
   摆得不对,人退回来,对话框里说「没有还原」。过了上桥前那一处,后面几处(库雷里桥、阿尔塔维拉、巴勒莫)自己演。
   人物是壁炉里烧出来的(window-play.js 的 hearth),站在窗台上。窗户下面开着一个黑洞,里面是事件簿的柜子,宗一的文书都在,可以抽出来看。
   数据:MP_CASES[1].windowPlay(mode:'line');人偶和布景借 window-play.js 的(MP_WINPLAY.kit)。别的宗不用这一套。 */
(function (w) {
  'use strict';
  var TW = 1590, TH = 610;                                     // 玻璃的坐标(同宗二的大图)
  var BW = 530, BH = 305;                                      // 对话框里那一幕的大小
  var PLACE = {                                                // 铁路上的几处。at=线上的点;lab=站名写在哪;box=对话框左上角(玻璃坐标);plain=只是路上一处,不画站
    sciara: { name: '夏拉', at: [1478, 506], lab: [1494, 474] },
    termini: { name: '特尔米尼', at: [1178, 424], lab: [1150, 476], end: true },
    trabia: { name: '特拉比亚', at: [902, 326], lab: [874, 380], end: true },
    plain: { at: [730, 268], plain: true },
    bridge: { name: '库雷里桥', at: [586, 214], lab: [420, 296], bridge: true },
    altavilla: { name: '阿尔塔维拉', at: [362, 138], lab: [384, 112] },
    palermo: { name: '巴勒莫', at: [112, 66], lab: [56, 122], city: true }
  };
  var ORDER = ['sciara', 'termini', 'trabia', 'plain', 'bridge', 'altavilla', 'palermo'];
  var CSS =
    '#wpUI.line .wp-tray{display:none}' +
    '.wl-glass{position:absolute;overflow:hidden;pointer-events:none}.wl-map{position:absolute;inset:0;width:100%;height:100%}' +
    '.wl-map text{font-family:"Songti SC","STSong",serif;fill:#fff3d2;paint-order:stroke;stroke:rgba(24,14,26,.6);stroke-width:4px;stroke-linejoin:round}' +
    '.wl-map .st{transition:opacity .6s}.wl-map.pick .st{opacity:.3}.wl-map.pick .st.hi{opacity:1}' +
    '.wl-map .st .dot{transition:fill .5s}.wl-map .st.been .dot{fill:#ffd36a}' +
    '.wl-puff{fill:#fff6e2;opacity:0;animation:wl-puff 2.1s ease-out infinite}' +
    '.wl-map.halt .wl-puff{animation-duration:4.4s}' +
    '@keyframes wl-puff{0%{opacity:0;transform:translate(0,0) scale(.4)}18%{opacity:.62}100%{opacity:0;transform:translate(34px,-46px) scale(2.1)}}' +
    /* 对话框 */
    '.wl-box{position:absolute;width:' + BW + 'px;height:' + BH + 'px;transform-origin:0 0;z-index:2}' +
    '.wl-in{position:absolute;inset:0;transform:scale(0);opacity:0;transition:transform .42s cubic-bezier(.2,1.3,.4,1),opacity .25s}' +
    '.wl-box.on .wl-in{transform:none;opacity:1}' +
    '.wl-tail{position:absolute;overflow:visible;left:0;top:0;width:100%;height:100%;pointer-events:none;filter:drop-shadow(0 10px 14px rgba(8,4,10,.5))}' +
    '.wl-pic{position:absolute;inset:0;overflow:hidden;border-radius:16px;background:radial-gradient(70% 80% at 60% 30%,#f7ecd0,transparent 75%),linear-gradient(180deg,#ead9b4 0,#d9b98a 100%);box-shadow:inset 0 0 0 5px #f6ead0,inset 0 0 0 7px rgba(60,34,16,.6)}' +
    '.wl-pic .wp-bg{border-radius:16px}' +
    '.wl-box .wp-loc{left:16px;top:16px;z-index:3}' +
    '.wl-slot{position:absolute;bottom:38px;top:76px;border-radius:10px;cursor:pointer;border:3px dashed rgba(70,30,12,.75);background:rgba(255,248,226,.34);z-index:2}' +
    '.wl-slot.full{border-color:transparent;background:none}.wl-slot.drop{border-color:#8a3a1c;background:rgba(255,240,190,.5)}' +
    '.wl-box.done .wl-slot{border-color:transparent;background:none;cursor:default}' +
    '.wl-fig{position:absolute;bottom:34px;width:120px;height:172px;margin-left:-60px;animation:wp-pop .35s;z-index:1}.wl-fig.n4{height:150px}' +
    '.wl-fig svg{position:absolute;left:50%;bottom:0;height:100%;transform:translateX(-50%)}' +
    '.wl-fig>i{position:absolute;left:50%;bottom:-27px;transform:translateX(-50%);font:normal 16px/1 "Songti SC","STSong",serif;color:#f6ecd2;white-space:nowrap;text-shadow:0 1px 2px #000}' +
    '.wl-fig.prop{height:118px;animation:wl-in 1s ease-out}.wl-fig.prop>i{font-size:14px}' +
    '.wl-fig.mute>i{display:none}' +                                /* 人多的那一幕,东西不再写名字,免得和人名挤在一起 */
    '@keyframes wl-in{from{opacity:0;filter:blur(8px)}}' +
    '.wl-fig.back{transition:transform .5s cubic-bezier(.5,0,.8,.5),opacity .5s;transform:translateY(190px) scale(.7);opacity:0}' +
    '.wl-no{position:absolute;left:0;right:0;top:50%;transform:translateY(-50%);text-align:center;z-index:4;font-size:40px;letter-spacing:10px;text-indent:10px;color:#7c2418;text-shadow:0 0 14px #f8edcf,0 0 6px #f8edcf,0 0 3px #f8edcf;opacity:0;transition:opacity .3s;pointer-events:none}' +
    '.wl-box.no .wl-no{opacity:1}.wl-box.no .wl-in{animation:wp-shake .4s}' +
    '.wl-box.live .wl-fig svg{animation:wp-bob 2.6s ease-in-out infinite}' +
    '.wl-box.live .act-leave svg{animation:wp-leave 3.6s ease-in-out infinite}.wl-box.live .act-board svg{animation:wp-board 3.6s ease-in-out infinite}' +
    '.wl-box.live .act-away svg{animation:wp-away 3.6s ease-in-out infinite}.wl-box.live .act-point svg{animation:wp-point 1.8s ease-in-out infinite}' +
    '.wl-box.live .act-fall svg{animation:wp-fall 3s ease-in infinite}.wl-box.live .prop:not(.act-fall) svg{animation:none}' +
    /* 窗台上的人 */
    '.wl-men{position:absolute;left:110px;right:110px;top:646px;height:124px;display:flex;justify-content:center;gap:26px;z-index:3;pointer-events:none}' +
    '.wl-man{position:relative;width:118px;height:124px;cursor:grab;touch-action:none;pointer-events:auto;animation:wp-cond 1s ease-out backwards}' +
    '.wl-man svg{position:absolute;left:50%;bottom:25px;height:98px;transform:translateX(-50%);filter:drop-shadow(0 0 1px #ffdf9a) drop-shadow(0 0 2px #ffb04a) drop-shadow(0 0 9px rgba(255,140,40,.75));transition:transform .18s}' +
    '.wl-man span{position:absolute;left:-20px;right:-20px;bottom:0;text-align:center;font-size:17px;line-height:22px;white-space:nowrap;color:#fff0c4;text-shadow:0 0 8px #ff9a3a,0 1px 2px #000,0 0 3px #000}' +
    '.wl-man:hover svg,.wl-man.sel svg{transform:translateX(-50%) translateY(-6px)}.wl-man.sel span{color:#fff;border-bottom:0;text-shadow:0 0 12px #ffd070,0 0 4px #ff9a30,0 1px 2px #000}' +
    '.wl-man.out{opacity:.22;pointer-events:none}' +
    '.wl-man.ghost{position:fixed;z-index:9000;pointer-events:none;animation:none;margin:0;transform-origin:0 0}' +
    /* 黑洞和里面的柜子 */
    '.wl-hole{position:absolute;left:130px;top:790px;width:1660px;height:270px;z-index:1;clip-path:ellipse(0 0 at 50% 50%);transition:clip-path 1.3s cubic-bezier(.3,0,.2,1)}' +
    '.wl-hole.on{clip-path:ellipse(75% 95% at 50% 50%)}' +
    '.wl-hole::before{content:"";position:absolute;inset:14px 26px;border-radius:150px/130px;background:#040206;box-shadow:0 0 34px 24px #040206,0 0 80px 34px rgba(54,24,74,.75)}' +
    '.wl-hole::after{content:"";position:absolute;inset:-20px 0;pointer-events:none;border-radius:50%;background:radial-gradient(closest-side,transparent 78%,rgba(134,92,176,.16) 88%,transparent 100%);animation:wl-breathe 5s ease-in-out infinite}' +
    '@keyframes wl-breathe{50%{transform:scale(1.015,1.05);opacity:.5}}' +
    '.wl-cab{position:absolute;left:70px;top:8px;width:770px;height:254px;display:flex;gap:8px;padding:8px;box-sizing:border-box;z-index:1;background:linear-gradient(180deg,#5c2c16,#3a180b);box-shadow:inset 0 0 0 2px #22100a,0 0 40px rgba(0,0,0,.9)}' +
    '.wl-cub{position:relative;flex:1;min-width:0;padding:32px 5px 4px;box-sizing:border-box;background:linear-gradient(180deg,#100a1e,#1c1230);box-shadow:inset 0 8px 12px rgba(0,0,0,.8),inset 5px 0 8px rgba(0,0,0,.5),0 0 0 1px #7a4220}' +
    '.wl-cub>b{position:absolute;left:50%;top:6px;transform:translateX(-50%);padding:0 12px;font:normal 14px/20px "Songti SC","STSong",serif;letter-spacing:2px;color:#3a2608;background:linear-gradient(180deg,#e2c46c,#a37a26);border-radius:2px;white-space:nowrap}' +
    '.wl-slip{position:relative;height:23px;margin:0 0 3px;padding:0 5px;box-sizing:border-box;font-size:13.5px;line-height:23px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#2e2114;background:linear-gradient(180deg,#f1e6c9,#d5c296);box-shadow:0 2px 3px rgba(0,0,0,.6);cursor:pointer;transition:transform .15s}' +
    '.wl-slip:hover{transform:translateX(4px)}.wl-slip.on{background:linear-gradient(180deg,#fff4d4,#ecd69c);transform:translateX(6px)}' +
    '.wl-read{position:absolute;left:868px;top:8px;width:722px;height:254px;z-index:1;overflow:auto;scrollbar-width:none;-webkit-mask-image:linear-gradient(180deg,transparent 0,#000 12px,#000 calc(100% - 22px),transparent 100%);mask-image:linear-gradient(180deg,transparent 0,#000 12px,#000 calc(100% - 22px),transparent 100%)}' +
    '.wl-read::-webkit-scrollbar{display:none}' +
    '.wl-sheet{position:relative;margin:10px auto 30px;transform-origin:0 0;animation:wl-recall .7s ease-out}' +
    '@keyframes wl-recall{from{opacity:0;filter:blur(10px);transform:translateY(24px)}}' +
    '#wpUI.finale .wl-men{opacity:0;pointer-events:none;transition:opacity .5s}#wpUI.finale .wl-hole{clip-path:ellipse(0 0 at 50% 50%)}#wpUI.finale .wl-man{pointer-events:none}';
  function css() { var st = document.getElementById('mpWinLineCss'); if (!st) { st = document.createElement('style'); st.id = 'mpWinLineCss'; document.head.appendChild(st); } st.textContent = CSS; }
  var L = function (v) { return v && typeof v === 'object' ? (w.MP && w.MP.L ? w.MP.L(v) : v.zh) : (v || ''); };
  function sfx(n, a) { try { if (w.SFX && w.SFX[n]) w.SFX[n](a); } catch (e) {} }
  var S = null, K = null;

  /* ---------- 窗上的地图 ---------- */
  function railD() { var P = ORDER.map(function (k) { return PLACE[k].at; }), d = 'M1590 540 L' + P[0][0] + ' ' + P[0][1], i;
    for (i = 0; i < P.length - 1; i++) { var a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], e = P[Math.min(P.length - 1, i + 2)];
      d += ' C' + (b[0] + (c[0] - a[0]) / 6).toFixed(1) + ' ' + (b[1] + (c[1] - a[1]) / 6).toFixed(1) + ',' + (c[0] - (e[0] - b[0]) / 6).toFixed(1) + ' ' + (c[1] - (e[1] - b[1]) / 6).toFixed(1) + ',' + c[0] + ' ' + c[1]; }
    return d; }
  function mapSvg() {
    var d = railD(), h = '<svg class="wl-map halt" viewBox="0 0 ' + TW + ' ' + TH + '" preserveAspectRatio="none">';
    h += '<path d="M196 -10 C300 60,420 40,520 104 S760 150,850 214 S1080 250,1170 318 S1400 350,1600 452" fill="none" stroke="rgba(255,246,222,.42)" stroke-width="3" stroke-dasharray="1 0"/>';                              // 海岸
    [[560, 44], [700, 84], [820, 40], [960, 120], [1090, 60], [1240, 170], [1360, 90], [1470, 220], [1500, 60]].forEach(function (p) { h += '<path d="M' + p[0] + ' ' + p[1] + ' q12 -9 24 0 q12 9 24 0" fill="none" stroke="rgba(255,246,222,.3)" stroke-width="2.4" stroke-linecap="round"/>'; });
    h += '<path d="' + d + '" fill="none" stroke="rgba(24,14,26,.6)" stroke-width="15"/><path d="' + d + '" fill="none" stroke="#fff3d2" stroke-width="13" stroke-dasharray="3.5 13" opacity=".8"/><path class="rail" d="' + d + '" fill="none" stroke="#fff3d2" stroke-width="4.5"/><path class="gone" d="' + d + '" fill="none" stroke="#ffc85a" stroke-width="5"/>';
    ORDER.forEach(function (k) { var p = PLACE[k], x = p.at[0], y = p.at[1]; if (p.plain) { h += '<g class="st" data-k="' + k + '"></g>'; return; }
      h += '<g class="st" data-k="' + k + '">';
      if (p.bridge) h += '<g fill="none" stroke="rgba(24,14,26,.6)" stroke-width="9"><path d="M530 206 q18 46 36 14 q18 46 36 14 q18 46 36 14"/></g><g fill="none" stroke="#fff3d2" stroke-width="4"><path d="M528 198 v40 M566 212 v40 M604 226 v40 M642 240 v36"/><path d="M528 238 q19 -34 38 14 q19 -34 38 14 q19 -34 38 10"/></g>';
      else { h += '<circle cx="' + x + '" cy="' + y + '" r="13" fill="rgba(24,14,26,.7)"/><circle class="dot" cx="' + x + '" cy="' + y + '" r="9" fill="#fff3d2"/>';
        if (p.city) h += '<g fill="none" stroke="#fff3d2" stroke-width="3" opacity=".9"><path d="M20 62 v-26 l14 -10 14 10 v26 M52 62 v-38 h18 v38 M74 62 v-22 l12 -9 12 9"/><path d="M61 24 v-14"/></g>'; }
      h += '<text x="' + p.lab[0] + '" y="' + p.lab[1] + '" font-size="33" letter-spacing="3"' + (p.end ? ' text-anchor="end"' : '') + '>' + p.name + '</text></g>'; });
    /* 火车:车头朝左,三节车厢;每节各自贴着线 */
    var car = function (inner) { return '<g class="car">' + inner + '</g>'; }, wheels = '<circle cx="-13" cy="-4" r="4.5"/><circle cx="13" cy="-4" r="4.5"/>';
    h += '<g class="train" fill="#150d16" stroke="#ffe9b4" stroke-width="1.6">' +
      [0, 1, 2].map(function () { return car('<path d="M-25 -8 V-29 H25 V-8 Z M-27 -29 H27 L23 -34 H-23 Z"/><path d="M-19 -24 h9 v8 h-9z M-5 -24 h9 v8 h-9z M9 -24 h9 v8 h-9z" fill="#ffcf6a" stroke="none"/>' + wheels); }).join('') +
      car('<path d="M-30 -8 L-25 -24 H4 V-38 H26 V-8 Z M-20 -24 V-40 H-11 V-24 Z"/><path d="M10 -33 h10 v9 h-10z" fill="#ffcf6a" stroke="none"/><circle cx="-18" cy="-5" r="6"/><circle cx="-2" cy="-5" r="6"/><circle cx="16" cy="-5" r="6"/><g stroke="none" transform="translate(-15 -44)"><circle class="wl-puff" r="7"/><circle class="wl-puff" r="6" style="animation-delay:-.7s"/><circle class="wl-puff" r="8" style="animation-delay:-1.4s"/></g>') + '</g>';
    return h + '</svg>';
  }
  function lenAt(path, at) { var T = path.getTotalLength(), best = 0, bd = 1e9; for (var s = 0; s <= T; s += 3) { var p = path.getPointAtLength(s), d = Math.hypot(p.x - at[0], p.y - at[1]); if (d < bd) { bd = d; best = s; } } return best; }
  function setTrain(s) {
    S.pos = s; var P = S.rail, T = S.len;
    S.gone.style.strokeDasharray = s + ' ' + T;
    S.cars.forEach(function (c, i) { var q = Math.max(0, Math.min(T - 1, s - (i === 3 ? 0 : 58 * (3 - i)))), a = P.getPointAtLength(Math.max(0, q - 8)), b = P.getPointAtLength(Math.min(T, q + 8)), m = P.getPointAtLength(q);
      c.setAttribute('transform', 'translate(' + m.x.toFixed(1) + ' ' + m.y.toFixed(1) + ') rotate(' + (Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI + 180).toFixed(1) + ')'); });
  }
  /* 开到某一处(按时间走,不靠一帧帧累加:窗口在后台也会准时到) */
  function drive(k, ms, then) {
    var me = S, a = S.pos, b = S.at[k], t0 = Date.now(); S.svg.classList.remove('halt'); S.moving = true; sfx('chuff'); [500, 950, 1350, 1700].forEach(function (d) { if (d < ms - 300) setTimeout(function () { if (S === me && S.moving) sfx('chuff'); }, d); });
    clearInterval(S.drv); S.drv = setInterval(function () { if (S !== me) { clearInterval(me.drv); return; }
      var t = Math.min(1, (Date.now() - t0) / ms), e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; setTrain(a + (b - a) * e);
      if (t >= 1) { clearInterval(S.drv); S.moving = false; S.svg.classList.add('halt'); var g = S.svg.querySelector('.st[data-k="' + k + '"]'); if (g) g.classList.add('been'); then(); } }, 16);
  }

  /* ---------- 对话框 ---------- */
  function fit() {
    if (!S) return; var sc = w.MP_WINDOW.scene(0); if (!sc) return; var cr = S.canvas.getBoundingClientRect(), k = cr.width / 1920, r = sc.parentNode.getBoundingClientRect(); if (!k) return;
    S.g = { x: (r.left - cr.left) / k, y: (r.top - cr.top) / k, w: r.width / k, h: r.height / k };
    S.glass.style.cssText = 'left:' + S.g.x + 'px;top:' + S.g.y + 'px;width:' + S.g.w + 'px;height:' + S.g.h + 'px';
    if (S.box) { var b = S.box._b; S.box.style.left = (S.g.x + b[0] / TW * S.g.w) + 'px'; S.box.style.top = (S.g.y + b[1] / TH * S.g.h) + 'px'; S.box.style.transform = 'scale(' + (S.g.w / TW * b[2]).toFixed(4) + ')'; }
  }
  function fig(id, left, cls, act) { return '<div class="wl-fig ' + (cls || '') + (act ? ' act-' + act : '') + '" data-p="' + id + '" style="left:' + left + '%">' + K.art(S.data, id) + '<i>' + L((S.data.pieces[id] || {}).name) + '</i></div>'; }
  function box(st) {
    closeBox(); var at = PLACE[st.at].at, b = st.box, z = b[2] || .94, tx = (at[0] - b[0]) / z, ty = (at[1] - b[1]) / z, up = ty < 0;
    var bx = Math.max(60, Math.min(BW - 60, tx)), e = document.createElement('div'); e.className = 'wl-box'; e._b = [b[0], b[1], z];
    ty += up ? 22 : -40;                                                                                                      // 尖角停在火车边上,不盖住它
    e.innerHTML = '<div class="wl-in" style="transform-origin:' + tx.toFixed(0) + 'px ' + ty.toFixed(0) + 'px"><svg class="wl-tail" viewBox="0 0 ' + BW + ' ' + BH + '"><path fill="#f6ead0" stroke="rgba(60,34,16,.6)" stroke-width="2" d="M' + (bx - 24) + ' ' + (up ? 6 : BH - 6) + ' L' + tx.toFixed(0) + ' ' + ty.toFixed(0) + ' L' + (bx + 24) + ' ' + (up ? 6 : BH - 6) + ' Z"/></svg>' +
      '<div class="wl-pic">' + K.set(st.set) + '<div class="wl-figs"></div></div><div class="wp-loc">' + L(st.loc) + '</div><div class="wl-no"></div></div>';
    S.ui.appendChild(e); S.box = e; S.in = (st.men || []).map(function () { return null; });
    if (!st.auto) { var W = Math.min(34, 88 / st.men.length), inn = e.querySelector('.wl-in'); st.men.forEach(function (m, i) { var q = document.createElement('div'); q.className = 'wl-slot'; q.dataset.s = i; q.style.left = (st.x[i] - W / 2 + 1) + '%'; q.style.width = (W - 2) + '%'; inn.insertBefore(q, inn.querySelector('.wp-loc')); }); }
    fit(); void e.offsetWidth; e.classList.add('on'); sfx('paper');
  }
  function closeBox() { if (!S || !S.box) return; var b = S.box; S.box = null; b.classList.remove('on'); setTimeout(function () { b.remove(); }, 420); }
  function cur() { return S.data.stops[S.i]; }
  function drawFigs(done) {
    var st = cur(), h = '', men = st.men || [], c4 = men.length > 3 ? 'n4' : '';
    if (done && men.length) men.forEach(function (id, i) { h += fig(id, st.x[i], c4, (st.acts || {})[id]); });                                      // 摆对了:各人站到自己的位置上
    else S.in.forEach(function (id, i) { if (id) h += fig(id, st.x[i], c4); });
    if (done) { (st.show || []).concat(st.props || []).forEach(function (p) { var man = (S.data.pieces[p[0]] || {}).type === 'man'; h += fig(p[0], p[1], man ? '' : 'prop' + (c4 ? ' mute' : ''), (st.acts || {})[p[0]]); }); }
    S.box.querySelector('.wl-figs').innerHTML = h; S.box.querySelectorAll('.wl-slot').forEach(function (q, i) { q.classList.toggle('full', !!S.in[i]); });
    S.box.classList.toggle('done', !!done); S.box.classList.toggle('live', !!done); men4();
  }
  function men4() { S.ui.querySelectorAll('.wl-man').forEach(function (m) { m.classList.toggle('out', !!S.box && S.in.indexOf(m.dataset.p) >= 0); m.classList.toggle('sel', S.sel === m.dataset.p); }); }
  function put(slot, id) {
    var st = cur(); if (!S.open || !S.box || st.auto) return false;
    var old = S.in.indexOf(id); if (old >= 0) S.in[old] = null;
    if (S.in[slot]) { var f = S.in.indexOf(null); if (f >= 0 && old < 0) slot = f; }                                              // 指着的位置有人:先找空位,没有空位才换掉他
    S.in[slot] = id; S.sel = null; sfx('drop'); drawFigs();
    if (S.in.indexOf(null) >= 0) return true;
    S.open = false;
    if (st.men.every(function (m) { return S.in.indexOf(m) >= 0; })) { later(520, right); return true; }
    later(420, function () {                                                                                                  // 放错了:火车不走,人退回来
      var b = S.box; b.querySelector('.wl-no').textContent = L(S.data.wrong); b.classList.add('no'); sfx('wrong');
      b.querySelectorAll('.wl-fig').forEach(function (f) { f.classList.add('back'); });
      later(620, function () { S.in = st.men.map(function () { return null; }); drawFigs(); S.open = true; });
      setTimeout(function () { b.classList.remove('no'); }, 1900);
    });
    return true;
  }
  function later(ms, fn) { var me = S; clearTimeout(S.t); S.next = fn; S.t = setTimeout(function () { if (S === me) { S.next = null; fn(); } }, ms); }
  function say(t) { var e = S.ui.querySelector('.wp-say'); e.textContent = t || ''; e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); }
  /* 说明文字一段一段出,给够读的时间;点一下窗子可以不等 */
  function caps(list, then) { var i = 0; (function go() { if (i >= list.length) { S.reading = false; then(); return; } var t = L(list[i++]); say(t); S.reading = true; later(Math.max(4600, t.length * 118), go); })(); }
  function right() { var st = cur(); drawFigs(true); sfx('ting'); caps([].concat(st.cap), ahead); }
  function ahead() { closeBox(); say(''); if (S.i + 1 >= S.data.stops.length) { later(700, finale); return; }
    var from = S.at[cur().at]; S.i++; var st = cur(); if (st.sky) w.MP_WINDOW.set(st.sky);
    drive(st.at, Math.max(2200, (S.at[st.at] - from) * 11), arrive); }
  function arrive() {
    if (S.opts.save) { try { S.opts.save({ line: S.i }); } catch (e) {} }   // 进度进存档:车开到了第几站
    var st = cur(); if (!st.set) { later(st.wait || 1800, ahead); return; }                                                      // 只停一停,什么也不说
    box(st);
    if (st.auto) { drawFigs(true); caps([].concat(st.cap), ahead); return; }
    S.open = true; if (S.i === 0) say(L(S.data.tip)); drawFigs();
  }
  function finale() {
    if (!S || S.fin) return; S.fin = true; if (S.opts.save) { try { S.opts.save({ line: S.data.stops.length }); } catch (e) {} } S.ui.classList.add('finale'); S.ui.querySelector('.wp-top').classList.add('end'); endLine(0);
  }
  function endLine(k) {
    var E = S.data.end, btn = S.ui.querySelector('.wp-next'); if (k >= E.length) { S.svg.classList.remove('pick'); finish(); return; }
    var at = (E[k].stops || []).map(function (i) { return S.data.stops[i].at; }).map(function (x) { return x === 'plain' ? 'bridge' : x; });
    S.svg.classList.toggle('pick', at.length > 0); S.svg.querySelectorAll('.st').forEach(function (g) { g.classList.toggle('hi', at.indexOf(g.dataset.k) >= 0); });
    say(L(E[k].text)); sfx('pageTurn'); btn.textContent = k === E.length - 1 ? '合上窗' : '继续'; btn.classList.add('on'); btn.onclick = function (e) { e.stopPropagation(); endLine(k + 1); };
  }
  function finish() { var s = S; if (!s || s.out) return; s.out = true; s.ui.classList.remove('in'); setTimeout(function () { if (S !== s) return; var cb = s.opts.onDone; stop(); if (cb) cb(); }, 650); }

  /* ---------- 黑洞里的柜子 ---------- */
  function hole() {
    var e = document.createElement('div'); e.className = 'wl-hole'; var vols = S.opts.vols || [];
    e.innerHTML = '<div class="wl-cab">' + vols.map(function (v, i) { return '<div class="wl-cub"><b>' + v.no + '</b>' + v.docs.map(function (d) { return '<div class="wl-slip" data-v="' + i + '" data-d="' + d.id + '" title="' + d.title + '">' + d.title + '</div>'; }).join('') + '</div>'; }).join('') + '</div><div class="wl-read"></div>';
    S.ui.appendChild(e); setTimeout(function () { e.classList.add('on'); }, 900);
  }
  function openDoc(sl) {
    var rd = S.ui.querySelector('.wl-read'), was = sl.classList.contains('on'); S.ui.querySelectorAll('.wl-slip.on').forEach(function (x) { x.classList.remove('on'); }); rd.innerHTML = ''; if (was) { sfx('paper'); return; }
    var c = S.opts.card && S.opts.card(+sl.dataset.v, sl.dataset.d); if (!c) return; sl.classList.add('on'); sfx('pageTurn');
    var sh = document.createElement('div'), z = 1.3; sh.className = 'wl-sheet'; sh.appendChild(c); rd.appendChild(sh); rd.scrollTop = 0;
    c.style.zoom = z; sh.style.width = c.getBoundingClientRect().width / (S.canvas.getBoundingClientRect().width / 1920) + 'px';
  }

  /* ---------- 拖人 ---------- */
  function slotAt(x, y) { if (!S.box || !S.open) return -1; var b = S.box.getBoundingClientRect(); if (x < b.left - 10 || x > b.right + 10 || y < b.top - 10 || y > b.bottom + 10) return -1;
    var best = -1, bd = 1e9; S.box.querySelectorAll('.wl-slot').forEach(function (q, i) { var r = q.getBoundingClientRect(), d = Math.abs(x - (r.left + r.width / 2)); if (d < bd) { bd = d; best = i; } }); return best; }
  function drag(m, e) {
    var id = m.dataset.p, r = m.getBoundingClientRect(), k = r.width / 118, sx = e.clientX, sy = e.clientY, g = null;
    var mv = function (ev) { if (!S) return; if (!g) { if (Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) < 7) return; g = m.cloneNode(true); g.className = 'wl-man ghost'; g.style.transform = 'scale(' + k + ')'; document.body.appendChild(g); m.classList.add('out'); sfx('pickup'); }
      g.style.left = (ev.clientX - r.width / 2) + 'px'; g.style.top = (ev.clientY - r.height / 2) + 'px'; var at = slotAt(ev.clientX, ev.clientY); S.box && S.box.querySelectorAll('.wl-slot').forEach(function (q, i) { q.classList.toggle('drop', i === at); }); };
    var up = function (ev) { w.removeEventListener('pointermove', mv); w.removeEventListener('pointerup', up); w.removeEventListener('pointercancel', up); if (g) g.remove(); if (!S) return;
      S.box && S.box.querySelectorAll('.wl-slot').forEach(function (q) { q.classList.remove('drop'); });
      if (!g) { S.sel = S.sel === id ? null : id; men4(); return; }
      var at = slotAt(ev.clientX, ev.clientY); if (at >= 0) put(at, id); men4(); };
    w.addEventListener('pointermove', mv); w.addEventListener('pointerup', up); w.addEventListener('pointercancel', up);
  }

  /* ---------- 开演 / 收场 ---------- */
  function start(data, opts) {
    stop(); css(); K = w.MP_WINPLAY.kit; K.css(); opts = opts || {}; var canvas = opts.canvas || document.getElementById('canvas');
    w.MP_WINDOW.layout(1, 1); if (data.sky) w.MP_WINDOW.set(data.sky);
    var ui = document.createElement('div'); ui.id = 'wpUI'; ui.className = 'line'; ui.innerHTML = '<div class="wp-top"><div class="wp-ask"></div><div class="wp-say"></div></div><div class="wl-men"></div><button class="wp-next"></button>';
    canvas.appendChild(ui); canvas.classList.add('wp-on');
    S = { data: data, opts: opts, ui: ui, canvas: canvas, i: 0, in: [], at: {}, sel: null, open: false };
    /* 地图画在镜头正对的这一层:墙是 3D 的,字画在墙上会糊 */
    var gl = document.createElement('div'); gl.className = 'wl-glass'; gl.innerHTML = mapSvg(); ui.insertBefore(gl, ui.firstChild); S.glass = gl; S.svg = gl.querySelector('.wl-map'); S.rail = S.svg.querySelector('.rail'); S.gone = S.svg.querySelector('.gone'); S.cars = [].slice.call(S.svg.querySelectorAll('.car')); S.len = S.rail.getTotalLength();
    ORDER.forEach(function (k) { S.at[k] = lenAt(S.rail, PLACE[k].at); });
    ui.querySelector('.wl-men').innerHTML = Object.keys(data.pieces).filter(function (id) { return data.pieces[id].type === 'man'; }).map(function (id, n) { return '<div class="wl-man" data-p="' + id + '" style="animation-delay:' + (n * .12) + 's">' + K.art(data, id) + '<span>' + L(data.pieces[id].name) + '</span></div>'; }).join('');
    hole(); setTrain(20); fit(); [400, 1000, 2000].forEach(function (ms) { setTimeout(fit, ms); }); w.addEventListener('resize', fit);
    /* 接着上回演(opts.saved.line=上回车开到的那一站):前面的站算走过,车直接停在那一站,不再念开场白 */
    var sl = opts.saved && opts.saved.line, back = sl > 0 && sl <= data.stops.length;
    if (back) {
      S.i = Math.min(sl, data.stops.length - 1);
      for (var bi = 0; bi <= S.i; bi++) { var bs = data.stops[bi]; if (bs.sky) w.MP_WINDOW.set(bs.sky); if (bi < S.i || sl >= data.stops.length) { var bg = S.svg.querySelector('.st[data-k="' + bs.at + '"]'); if (bg) bg.classList.add('been'); } }
      setTrain(S.at[cur().at]); say('');
      if (sl >= data.stops.length) later(400, finale); else later(700, arrive);
    } else {
      say(L(data.intro)); later(Math.max(5200, L(data.intro).length * 95), function () { drive(data.stops[0].at, 2000, arrive); });
      S.reading = true;
    }
    ui.addEventListener('pointerdown', function (e) { if (!S || S.fin) return; var m = e.target.closest('.wl-man'); if (m) { e.preventDefault(); drag(m, e); } });
    ui.addEventListener('click', function (e) {
      if (!S || S.fin) return; var t = e.target, sl = t.closest('.wl-slip'); if (sl) { openDoc(sl); return; } if (t.closest('.wl-hole, .wl-man')) return;
      var q = t.closest('.wl-slot'); if (q && S.open) { var i = +q.dataset.s; if (S.sel) put(i, S.sel); else if (S.in[i]) { S.in[i] = null; sfx('pickup'); drawFigs(); } return; }
      if (S.reading && S.next) { var f = S.next; clearTimeout(S.t); S.next = null; f(); }                                       // 说明文字读完了,点一下就往下走
    });
    void ui.offsetWidth; ui.classList.add('in');
  }
  function stop() {
    if (!S) return; var s = S; S = null; clearTimeout(s.t); clearInterval(s.drv); w.removeEventListener('resize', fit); s.canvas.classList.remove('wp-on'); s.ui.remove();
    document.querySelectorAll('.wl-man.ghost').forEach(function (g) { g.remove(); }); w.MP_WINDOW.layout(3, 2);
  }
  /* 跳步:替玩家摆一个人;说明文字在走就往下翻;最后点「继续/合上窗」 */
  function step() {
    if (!S) return false; if (S.fin) { var nb = S.ui.querySelector('.wp-next'); if (nb.classList.contains('on')) { nb.click(); return 'next'; } return 'wait'; }
    if (S.open && S.box) { var st = cur(), bad = S.in.findIndex(function (x) { return x && st.men.indexOf(x) < 0; }); if (bad >= 0) { S.in[bad] = null; drawFigs(); return 'out'; }
      var id = st.men.filter(function (m) { return S.in.indexOf(m) < 0; })[0]; if (id) { put(S.in.indexOf(null), id); return 'item'; } }
    if (S.reading && S.next && !S.moving) { var f = S.next; clearTimeout(S.t); S.next = null; f(); return 'read'; }
    return 'wait';
  }
  w.MP_WINLINE = { start: start, stop: stop, step: step, active: function () { return !!S; } };
})(window);
