/* 宗与宗之间的符号串场(原型,用户 2026-11-28 起;2026-11-30 定回「圆」这一版):
   一个跨宗累加的符号。宗一:圆和圆心;此后每宗落一个顶点、从圆心连一条线过去;宗四三点齐了,连成三角,围出的那一块亮起来。
   每次只画这一宗新添的那一笔,先前的直接在场。
   画完,镜头推进符号中心,符号扩出画框的一刹那,闭着的眼猛地睁开(观察→思索→疑惑→大悟),合眼,进下一宗。
   全程不要求读字,点一下可跳过。眼神用现成的四张图,符号是占位线稿,日后换美术只动这里。
   数据挂在各宗 ending.passage:{ no:'IV', step:4 },step=第几宗结束。
   (「一条线弯成圆」的另一版留在 prototypes/符号串场-线变圆版.js。) */
(function () {
  'use strict';
  var EYES = { closed: 'assets/judge-eye-closed.png', watch: 'assets/judge-eye-open.png', see: 'assets/eye2.png' };
  /* 符号上的名字。c=第几宗落下;a=顶点在圆上的角度(度,-90 是正上),没有 a 的是圆心;to/toAt=到那一宗改写成的名字。 */
  var MARKS = [
    { c: 1, t: '诺塔' },
    { c: 2, t: '乘务员', a: -90 },
    { c: 3, t: '维拉巴特', a: 30, to: '丰塔纳', toAt: 4 },
    { c: 4, t: '帕里佐罗', a: 150 }
  ];
  var css = '' +
    '#mpPassage{position:fixed;inset:0;z-index:79;background:#000;opacity:0;transition:opacity .7s ease;overflow:hidden;cursor:pointer}' +
    '#mpPassage.in{opacity:1}' +
    '#mpPassage .pg-eye{position:absolute;left:50%;top:50%;width:min(100vw,calc(100vh*21/9));aspect-ratio:21/9;transform:translate(-50%,-50%);overflow:hidden;opacity:0}' +   // 眼神图按 21:9 的横幅出(用户 2026-12-10),上下留黑
    '#mpPassage .pg-eye.on{opacity:1}' +
    '#mpPassage .pg-eye .pg-mv{position:absolute;inset:0;transform-origin:50% 50%}' +
    '#mpPassage .pg-eye img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .9s ease}' +
    '#mpPassage .pg-eye img.on{opacity:1}' +
    '#mpPassage svg{position:absolute;left:0;top:0;overflow:visible;pointer-events:none}' +
    '#mpPassage .pg-ln{fill:none;stroke:#ecd6a4;stroke-width:1.6;stroke-linecap:round;vector-effect:non-scaling-stroke;filter:drop-shadow(0 0 5px rgba(240,200,130,.55))}' +
    '#mpPassage .pg-ln.thin{stroke-width:.9;opacity:.7}' +
    '#mpPassage .pg-draw{stroke-dasharray:1;stroke-dashoffset:1;transition:stroke-dashoffset 1.1s cubic-bezier(.45,.05,.3,1)}' +
    '#mpPassage .pg-draw.on{stroke-dashoffset:0}' +
    '#mpPassage .pg-draw.pre{transition:none;stroke-dashoffset:0}' +
    '#mpPassage .pg-fill{fill:rgba(240,205,140,0);transition:fill 1.6s ease}' +
    '#mpPassage .pg-fill.on{fill:rgba(240,205,140,.12)}' +
    '#mpPassage .pg-dot{fill:#f4dfb0;opacity:0;transition:opacity .6s ease}' +
    '#mpPassage .pg-dot.on{opacity:1}' +
    '#mpPassage .pg-tick{stroke:#ecd6a4;stroke-width:1;opacity:0;transition:opacity 1.2s ease;vector-effect:non-scaling-stroke}' +
    '#mpPassage .pg-tick.on{opacity:.55}' +
    '#mpPassage .pg-lab{font-family:var(--fam-body,serif);fill:#f1dcae;text-anchor:middle;dominant-baseline:middle;letter-spacing:.3em;opacity:0;transition:opacity 1s ease}' +
    '#mpPassage .pg-lab.on{opacity:.95}' +
    '#mpPassage .pg-lab.no{fill:#e6cf9c}#mpPassage .pg-lab.no.on{opacity:.6}' +
    '#mpPassage .pg-lid{position:absolute;left:-2%;right:-2%;height:0;background:#000;z-index:5;transition:height .5s cubic-bezier(.5,0,.75,.4)}' +
    '#mpPassage .pg-lid.t{top:0}#mpPassage .pg-lid.b{bottom:0}' +
    '#mpPassage.shut .pg-lid.t{height:62%}#mpPassage.shut .pg-lid.b{height:42%}' +
    '#mpPassage.wink .pg-lid{transition-duration:.13s}#mpPassage.wink .pg-lid.t{height:14%}#mpPassage.wink .pg-lid.b{height:7%}';
  function style() { var s = document.getElementById('mpPassageCss'); if (!s) { s = document.createElement('style'); s.id = 'mpPassageCss'; document.head.appendChild(s); } s.textContent = css; }
  function el(tag, cls, parent) { var e = document.createElement(tag); if (cls) e.className = cls; if (parent) parent.appendChild(e); return e; }
  function sv(tag, attrs, parent) { var e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }

  function play(def, opts) {
    opts = opts || {}; def = def || {};
    style();
    var prev = document.getElementById('mpPassage'); if (prev) prev.remove();
    var root = el('div', '', document.body); root.id = 'mpPassage';
    var W = window.innerWidth, H = window.innerHeight, cx = W / 2, cy = H * .5, R = Math.min(W, H) * .27, FS = Math.max(13, Math.min(21, W * .015));
    var step = Math.max(1, Math.min(4, def.step || 4));
    var timers = [], done = false;
    var at = function (ms, fn) { timers.push(setTimeout(function () { if (!done) fn(); }, ms)); };

    /* 眼神层:垫在最底下,符号出框时才露 */
    var eye = el('div', 'pg-eye', root), mv = el('div', 'pg-mv', eye), imgs = {};
    Object.keys(EYES).forEach(function (k) { var im = el('img', '', mv); im.src = EYES[k]; im.alt = ''; imgs[k] = im; });
    var show = function (k) { Object.keys(imgs).forEach(function (n) { imgs[n].classList.toggle('on', n === k); }); };
    show('closed');

    /* 符号 */
    var svg = sv('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H }, root), g = sv('g', {}, svg);
    g.style.transformOrigin = cx + 'px ' + cy + 'px';
    var pos = function (m, k) { if (m.a == null) return [cx, cy]; var a = m.a * Math.PI / 180; return [cx + Math.cos(a) * R * (k || 1), cy + Math.sin(a) * R * (k || 1)]; };
    var vs = MARKS.filter(function (m) { return m.a != null; });
    var fill = sv('polygon', { 'class': 'pg-fill', points: vs.map(function (m) { return pos(m).join(','); }).join(' ') }, g);
    var ring = sv('circle', { 'class': 'pg-ln pg-draw', cx: cx, cy: cy, r: R, pathLength: 1, transform: 'rotate(-90 ' + cx + ' ' + cy + ')' }, g);
    var ring2 = sv('circle', { 'class': 'pg-ln thin pg-draw', cx: cx, cy: cy, r: R * 1.09, pathLength: 1, transform: 'rotate(150 ' + cx + ' ' + cy + ')' }, g);
    var ticks = [];
    for (var i = 0; i < 36; i++) { var ta = i * 10 * Math.PI / 180, r1 = R * 1.09, r2 = R * (i % 3 ? 1.115 : 1.14); ticks.push(sv('line', { 'class': 'pg-tick', x1: cx + Math.cos(ta) * r1, y1: cy + Math.sin(ta) * r1, x2: cx + Math.cos(ta) * r2, y2: cy + Math.sin(ta) * r2 }, g)); }
    var sides = vs.map(function (m, n) { var p = pos(m), q = pos(vs[(n + 1) % vs.length]); return sv('line', { 'class': 'pg-ln pg-draw', x1: p[0], y1: p[1], x2: q[0], y2: q[1], pathLength: 1 }, g); });
    var nodes = MARKS.map(function (m) {
      var p = pos(m), l = m.a == null ? [cx, cy + FS * 1.5] : pos(m, 1.2 + (m.a === -90 ? 0 : .08));
      var n = { m: m, old: m.c < step };
      if (m.a != null) n.spoke = sv('line', { 'class': 'pg-ln thin pg-draw' + (n.old ? ' pre' : ''), x1: cx, y1: cy, x2: p[0], y2: p[1], pathLength: 1 }, g);
      n.dot = sv('circle', { 'class': 'pg-dot', cx: p[0], cy: p[1], r: 3.4 }, g);
      n.lab = sv('text', { 'class': 'pg-lab', 'font-size': FS, x: l[0], y: l[1] }, g);
      n.lab.textContent = (m.to && step > m.toAt) ? m.to : m.t;
      if (n.old) { n.dot.style.transition = 'none'; n.dot.classList.add('on'); n.lab.classList.add('on'); }
      return n;
    });
    if (step > 1) ring.classList.add('pre');
    var no = sv('text', { 'class': 'pg-lab no', 'font-size': FS * .85, x: cx, y: cy + R * 1.3 }, g); no.textContent = def.no || '';
    el('div', 'pg-lid t', root); el('div', 'pg-lid b', root);

    function end() { if (done) return; done = true; timers.forEach(clearTimeout); root.onclick = null; root.style.cursor = 'default'; if (opts.onDone) opts.onDone(root); }
    function wink() { root.classList.add('wink'); setTimeout(function () { root.classList.remove('wink'); }, 150); }
    function blink() { try { if (opts.sfx) opts.sfx('blink'); } catch (e) {} }

    void root.offsetWidth; root.classList.add('in');
    /* 一 圈画:只画这一宗新添的 */
    var T = 700;
    at(T, function () { no.classList.add('on'); });
    if (step === 1) { at(T, function () { ring.style.transitionDuration = '1.6s'; ring.classList.add('on'); }); T += 1800; }
    nodes.forEach(function (n) {
      if (n.m.c !== step) return;
      at(T, function () { if (n.spoke) n.spoke.classList.add('on'); });
      at(T + (n.spoke ? 800 : 0), function () { n.dot.classList.add('on'); n.lab.classList.add('on'); });
      T += 1900;
    });
    nodes.forEach(function (n) {                                // 旧名字淡掉,同一个位置写上新名字
      if (!n.m.to || n.m.toAt !== step) return;
      at(T, function () { n.lab.classList.remove('on'); });
      at(T + 1000, function () { n.lab.textContent = n.m.to; n.lab.classList.add('on'); });
      T += 2100;
    });
    var closed = step >= MARKS[MARKS.length - 1].c;             // 三点齐了:连三条边,外圈刻度,围出的一块亮起来
    if (closed) {
      sides.forEach(function (s, n) { at(T + n * 700, function () { s.classList.add('on'); }); });
      T += 2100 + 300;
      at(T, function () { ring2.classList.add('on'); ticks.forEach(function (t) { t.classList.add('on'); }); fill.classList.add('on'); });
      T += 1300;
    }
    /* 二 镜头推进符号中心:符号越放越大,扩出画框 */
    var ZT = 2300, Z0 = T + 500, EZ = 'cubic-bezier(.7,0,.95,.55)', K = Math.hypot(W, H) / R * 1.12;
    at(Z0, function () { g.style.transition = 'transform ' + ZT + 'ms ' + EZ + ',opacity ' + ZT + 'ms ' + EZ; g.style.transform = 'scale(' + K + ')'; g.style.opacity = '.3'; });
    /* 三 符号出框的那一刹那:闭着的眼已经在那里,随即猛地睁开 —— 观察 */
    var E0 = Z0 + ZT - 60;
    at(E0, function () { svg.style.display = 'none'; eye.classList.add('on'); });
    at(E0 + 420, function () {
      imgs.watch.style.transitionDuration = '.07s'; imgs.closed.style.transitionDuration = '.07s'; show('watch');
      mv.style.transition = 'none'; mv.style.transform = 'scale(1.05)'; void mv.offsetWidth;
      mv.style.transition = 'transform 1.6s cubic-bezier(.15,.7,.2,1)'; mv.style.transform = 'none';
    });
    /* 四 眼神只留两张(用户 2026-12-10):睁眼观察 → 大悟,合眼,进下一宗 */
    at(E0 + 2600, wink);
    at(E0 + 3200, function () { imgs.see.style.transitionDuration = '.3s'; show('see'); });
    at(E0 + 5400, function () { root.classList.add('shut'); blink(); });
    at(E0 + 6200, end);
    setTimeout(function () { root.onclick = function () { if (done) return; root.classList.add('shut'); setTimeout(end, 520); }; }, 1200);   // 点一下跳过
    return { stop: end };
  }
  window.MP_PASSAGE = { play: play };
})();
