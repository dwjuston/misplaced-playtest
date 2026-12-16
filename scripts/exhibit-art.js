/* 扣押物品图示、纸币比对、真假对照的占位图(用户 2026-12-16,canon B25)。全部用 SVG 画,正式美术到了整张替换。
   MP_EXHIBIT.html(key)=贴在文书正文后面的那张图;MP_EXHIBIT.forHead(head)=事件簿里按文书名取同一张图。
   两张假钞左下角边框缺的是同一处(鉴定报告里写的就是这一处);一八七四年那张告示上的伪券是另一批,只画纸纹和线条的差别,不画那处缺口。 */
(function () {
  'use strict';
  var INK = '#3b2c1c', PAPER = '#d9cba9', W = 360, H = 200, cache = {};
  function rnd(s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function f(n) { return n.toFixed(1); }
  function txt(x, y, s, t, o) { o = o || {}; return '<text x="' + x + '" y="' + y + '" font-size="' + s + '" text-anchor="' + (o.a || 'middle') + '" fill="' + (o.c || INK) + '" letter-spacing="' + (o.ls || 0) + '" font-family="' + (o.f || "'IM Fell English','Times New Roman',serif") + '"' + (o.w ? ' font-weight="' + o.w + '"' : '') + '>' + t + '</text>'; }
  function cap(x, y, t, s, a) { return txt(x, y, s || 21, t, { f: "'Songti SC','Noto Serif SC','SimSun',serif", c: '#4a3a28', a: a, ls: 2 }); }
  /* 玫瑰花纹:几圈套在一起的细线。rough=刻得粗、断断续续 */
  function rose(cx, cy, r, k, n, rough, R) {
    var out = '';
    for (var j = 0; j < n; j++) { var d = '', ph = j * Math.PI / n, gap = false;
      for (var i = 0; i <= 120; i++) { var a = i / 120 * Math.PI * 2, q = r * (.72 + .28 * Math.cos(k * a + ph)); if (rough) q += (R() - .5) * 2.6;
        if (rough && R() < .05) { gap = true; continue; }
        d += (d && !gap ? 'L' : 'M') + f(cx + Math.cos(a) * q) + ' ' + f(cy + Math.sin(a) * q); gap = false; }
      out += '<path d="' + d + '" fill="none" stroke="' + INK + '" stroke-width="' + (rough ? 1 : .55) + '" opacity=".8"/>'; }
    return out;
  }
  /* 一张一百里拉。o:{seed, rough(刻线粗), chip(左下角边框缺一处), no(号码), fold, stain} */
  function note(o) {
    var R = rnd(o.seed || 7), s = '', i, x, y;
    s += '<rect width="' + W + '" height="' + H + '" fill="' + (o.paper || PAPER) + '"/>';
    for (i = 0; i < (o.rough ? 26 : 60); i++) { x = R() * W; y = R() * H; s += '<path d="M' + f(x) + ' ' + f(y) + ' l' + f(R() * 14 - 7) + ' ' + f(R() * 5 - 2.5) + '" stroke="#8a7650" stroke-width=".6" opacity=".4"/>'; }   // 纸里的纤维
    /* 边框:一圈小菱形。左下角缺一处=那几颗没刻出来,外框线也断开 */
    var D = function (cx, cy) { if (o.chip && cx < 52 && cx > 18 && cy > H - 24) return ''; if (o.chip && cx < 24 && cy > H - 42) return '';
      return '<path d="M' + f(cx - 4.4) + ' ' + f(cy) + ' L' + f(cx) + ' ' + f(cy - 4.4) + ' L' + f(cx + 4.4) + ' ' + f(cy) + ' L' + f(cx) + ' ' + f(cy + 4.4) + ' Z" fill="' + INK + '" opacity=".85"/><circle cx="' + f(cx) + '" cy="' + f(cy) + '" r="1.3" fill="' + PAPER + '"/>'; };
    for (x = 16; x <= W - 15; x += 10.25) s += D(x, 16) + D(x, H - 16);
    for (y = 26.5; y <= H - 25; y += 10.5) s += D(16, y) + D(W - 16, y);
    var fr = function (m, w) { return o.chip ? 'M' + m + ' ' + (H - 46) + ' V' + m + ' H' + (W - m) + ' V' + (H - m) + ' H' + (m === 9 ? 50 : 56) : 'M' + m + ' ' + m + ' H' + (W - m) + ' V' + (H - m) + ' H' + m + ' Z'; };
    s += '<path d="' + fr(9) + '" fill="none" stroke="' + INK + '" stroke-width="1.6"/><path d="' + fr(23) + '" fill="none" stroke="' + INK + '" stroke-width="1"/>';
    /* 底纹:横波线 */
    for (i = 0; i < (o.rough ? 13 : 24); i++) { var yy = 32 + i * (o.rough ? 11 : 5.9), d = '', br = false; for (x = 30; x <= W - 30; x += 6) { if (o.rough && R() < .05) { br = true; continue; } d += (d && !br ? 'L' : 'M') + x + ' ' + f(yy + Math.sin(x * .09 + i * .8) * 2.2 + (o.rough ? (R() - .5) * 1.6 : 0)); br = false; }
      s += '<path d="' + d + '" fill="none" stroke="#7a6038" stroke-width="' + (o.rough ? .9 : .45) + '" opacity=".55"/>'; }
    s += rose(62, 100, 30, 8, o.rough ? 4 : 8, o.rough, R) + '<circle cx="62" cy="100" r="15" fill="' + PAPER + '" stroke="' + INK + '"/>' + txt(62, 106, 16, '100', { w: 700 });
    /* 右边的头像:戴冠的妇人侧面 */
    s += '<ellipse cx="292" cy="98" rx="37" ry="46" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="1.6"/>';
    for (i = 0; i < (o.rough ? 9 : 19); i++) { var hy = 58 + i * (o.rough ? 9 : 4.3), hw = 34 * Math.sqrt(Math.max(0, 1 - Math.pow((hy - 98) / 43, 2))); s += '<path d="M' + f(292 - hw) + ' ' + f(hy) + ' H' + f(292 + hw) + '" stroke="' + INK + '" stroke-width="' + (o.rough ? .9 : .5) + '" opacity=".5"/>'; }
    s += '<path d="M282 66 C298 58 312 68 311 84 C311 94 305 98 306 106 C308 120 318 124 320 134 C304 144 280 144 266 134 C270 126 284 124 283 114 C277 114 273 111 274 106 L272 103 L275 100 L270 95 C274 90 273 86 274 80 C275 73 277 69 282 66 Z" fill="#cdbb92" stroke="' + INK + '" stroke-width="1.3"/>' +
      '<path d="M276 71 L280 60 L286 66 L292 56 L297 65 L305 61 L305 73 Z" fill="' + INK + '" opacity=".85"/><path d="M277 87 l7 -1 M274 106 l6 0" stroke="' + INK + '" stroke-width="1.4"/>';
    if (!o.rough) for (i = 0; i < 9; i++) s += '<path d="M' + (296 + i * 1.6) + ' ' + (76 + i) + ' q6 12 -1 ' + (26 + i * 2) + '" fill="none" stroke="' + INK + '" stroke-width=".6" opacity=".8"/>';
    else s += '<path d="M297 76 q8 14 0 32 M304 80 q6 14 0 28" fill="none" stroke="' + INK + '" stroke-width="1.5"/>';
    s += '<rect x="102" y="42" width="140" height="116" fill="' + (o.paper || PAPER) + '" opacity=".72"/>' + txt(172, 66, 15, 'BANCA NAZIONALE', { ls: .4 }) + txt(175, 99, 24, 'LIRE CENTO', { w: 700 }) + txt(172, 122, 9.5, 'pagabili a vista al portatore', {}) + txt(118, 148, 10, 'N.° ' + (o.no || '0473'), { a: 'start' }) +
      '<path d="M186 150 c6 -12 10 4 14 -5 c4 -8 6 7 12 -2 c5 -6 8 5 18 -1" fill="none" stroke="' + INK + '" stroke-width="1.1"/>';
    if (o.fold) s += '<path d="M' + o.fold + ' 0 V' + H + '" stroke="#5a4628" stroke-width="1.2" opacity=".5"/><path d="M' + (o.fold + 2) + ' 0 V' + H + '" stroke="#fff3d6" stroke-width="1" opacity=".5"/>';
    if (o.stain) s += '<ellipse cx="' + o.stain[0] + '" cy="' + o.stain[1] + '" rx="30" ry="19" fill="#6a4a24" opacity=".2"/>';
    return s;
  }
  /* 把一张纸币(或它的一角)摆进一个框:x,y,w,h=框;from=[x,y,w]=从票面上取哪一块 */
  var uid = 0;
  function shot(x, y, w, h, body, from) {
    var id = 'c' + (++uid), k = from ? w / from[2] : w / W;
    return '<g transform="translate(' + x + ' ' + y + ')"><rect x="-5" y="-5" width="' + (w + 10) + '" height="' + (h + 10) + '" fill="#f3ead2" stroke="#9c8660" stroke-width="1"/><clipPath id="' + id + '"><rect width="' + w + '" height="' + h + '"/></clipPath><g clip-path="url(#' + id + ')"><g transform="scale(' + k.toFixed(3) + ')' + (from ? ' translate(' + (-from[0]) + ' ' + (-from[1]) + ')' : '') + '">' + body + '</g></g></g>';
  }
  function svg(w, h, body) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '">' + body + '</svg>'); }
  var CORNER = [0, 128, 96], FACE = [246, 48, 92], ROSE = [26, 66, 72];
  var A = { seed: 11, rough: true, chip: true, no: '0318', stain: [214, 60] }, B = { seed: 29, rough: true, chip: true, no: '0562', fold: 180 };
  /* 两栏对照:左一张、右一张,下面同一处放大的图左右对着放 */
  function pair(a, b, la, lb, rows) {
    var s = cap(188, 26, la, 27) + cap(572, 26, lb, 27), na = note(a), nb = note(b), y = 40;
    s += shot(8, y, 360, 200, na) + shot(392, y, 360, 200, nb); y += 222;
    rows.forEach(function (r) { s += shot(68, y, 240, 150, na, r[0]) + shot(452, y, 240, 150, nb, r[0]);
      for (var i = 0; i < r[1].length; i++) s += cap(380, y + 82 - (r[1].length - 1) * 16 + i * 32, r[1].charAt(i), 27); y += 172; });
    return [760, y, s];
  }
  var DRAW = {
    /* 路易吉钱夹里那一张:整张 + 三处细节 */
    note: function () { var n = note(B), s = shot(120, 8, 520, 289, n);
      [[CORNER, '边框左下角'], [FACE, '头像'], [ROSE, '花纹']].forEach(function (r, i) { s += shot(10 + i * 254, 322, 232, 160, n, r[0]) + cap(126 + i * 254, 518, r[1], 27); });
      return [760, 530, s]; },
    notes: function () { return pair(A, B, '甲件', '乙件', [[CORNER, '左下角'], [FACE, '头像'], [ROSE, '花纹']]); },
    warn: function () { return pair({ seed: 5, no: '1207' }, { seed: 43, rough: true, no: '1207', paper: '#d3c7ac' }, '真券', '伪券', [[FACE, '头像'], [ROSE, '花纹']]); },
    /* 烧伤膏:合着的、打开的、盒边磨损处 */
    salve: function () {
      var G = '<defs><radialGradient id="tin" cx=".38" cy=".32" r=".8"><stop offset="0" stop-color="#d8cfbb"/><stop offset=".6" stop-color="#a5997f"/><stop offset="1" stop-color="#6d6149"/></radialGradient><radialGradient id="sal" cx=".4" cy=".4" r=".7"><stop offset="0" stop-color="#efe3bd"/><stop offset="1" stop-color="#b79f68"/></radialGradient></defs>';
      var bg = function (w, h) { return '<rect width="' + w + '" height="' + h + '" fill="#8c7a5c"/><rect width="' + w + '" height="' + h + '" fill="#2c2014" opacity=".25"/>'; }, C = "'Songti SC','Noto Serif SC','SimSun',serif";
      var R = rnd(17), i, rim = '', lid, open, edge;
      for (i = 0; i < 64; i++) { var a = i / 64 * 6.283; rim += '<path d="M' + f(120 + Math.cos(a) * 92) + ' ' + f(120 + Math.sin(a) * 92) + ' L' + f(120 + Math.cos(a) * 100) + ' ' + f(120 + Math.sin(a) * 100) + '" stroke="#4d422f" stroke-width="1.2" opacity=".7"/>'; }
      lid = bg(240, 240) + '<ellipse cx="128" cy="134" rx="103" ry="100" fill="#1c130a" opacity=".45"/><circle cx="120" cy="120" r="101" fill="url(#tin)" stroke="#4d422f" stroke-width="2"/>' + rim + '<circle cx="120" cy="120" r="88" fill="#cdbf9d" stroke="#4d422f" stroke-width="1.4"/><circle cx="120" cy="120" r="82" fill="none" stroke="#4d422f" stroke-width=".8"/>' +
        '<path d="M120 46 v26 M107 59 h26" stroke="#4d3423" stroke-width="6"/>' + txt(120, 98, 14, 'UNGUENTO', { ls: 2, w: 700 }) + txt(120, 130, 25, '烧伤、烫伤', { f: C, w: 700, ls: 2 }) + txt(120, 160, 25, '外　用', { f: C, w: 700 }) + txt(120, 184, 11, 'per le scottature', {}) +
        '<path d="M30 150 q14 34 40 52" stroke="#e9dfc6" stroke-width="5" fill="none" opacity=".55"/>';
      open = bg(240, 240) + '<ellipse cx="128" cy="134" rx="103" ry="100" fill="#1c130a" opacity=".45"/><circle cx="120" cy="120" r="101" fill="url(#tin)" stroke="#4d422f" stroke-width="2"/><circle cx="120" cy="120" r="90" fill="#6a5d44"/><circle cx="120" cy="120" r="90" fill="none" stroke="#2f2617" stroke-width="5" opacity=".5"/>' +
        '<path d="M42 128 C40 168 78 204 124 202 C168 200 202 166 202 128 C186 146 172 136 160 150 C146 166 126 146 110 158 C92 170 70 138 42 128 Z" fill="url(#sal)" stroke="#8d7646" stroke-width="1.5"/><path d="M70 158 q20 18 44 10 M128 172 q22 4 46 -18 M92 184 q22 8 48 0" stroke="#8d7646" stroke-width="2" fill="none" opacity=".7"/>';
      edge = bg(240, 240) + '<rect x="0" y="66" width="240" height="132" fill="#a5997f"/><rect x="0" y="66" width="240" height="46" fill="#c8bda2"/><path d="M0 112 H240" stroke="#4d422f" stroke-width="4"/><path d="M0 66 H240 M0 198 H240" stroke="#4d422f" stroke-width="2"/>';
      for (i = 0; i < 46; i++) { var ex = R() * 240, ey = 96 + R() * 34; edge += '<path d="M' + f(ex) + ' ' + f(ey) + ' l' + f(4 + R() * 16) + ' ' + f(R() * 6 - 3) + '" stroke="' + (R() < .5 ? '#efe6cf' : '#54391f') + '" stroke-width="' + f(1 + R() * 2.2) + '" opacity=".7"/>'; }
      var raw = function (x, b) { return '<g transform="translate(' + x + ' 8)"><rect x="-5" y="-5" width="250" height="250" fill="#f3ead2" stroke="#9c8660"/>' + b.replace(/^/, '<svg width="240" height="240" viewBox="0 0 240 240">') + '</svg></g>'; };
      return [776, 298, G + raw(8, lid) + raw(268, open) + raw(528, edge) + cap(128, 288, '盒盖', 27) + cap(388, 288, '盒内', 27) + cap(648, 288, '盒身边缘', 27)]; }
  };
  var HEAD = { '收缴物品照片·烧伤药膏': 'salve', '收缴物品照片·一百里拉纸币': 'note', '纸币比对鉴定报告·两张一百里拉同版': 'notes', '市面可疑纸币警示及商铺告示': 'warn' };
  function html(key) {
    if (!DRAW[key]) return ''; var c = cache[key]; if (!c) { var r = DRAW[key](); c = cache[key] = { u: svg(r[0], r[1], r[2]), w: r[0], h: r[1] }; }
    return '<img class="xh-img" alt="" draggable="false" width="' + c.w + '" height="' + c.h + '" src="' + c.u + '">';
  }
  window.MP_EXHIBIT = { html: html, forHead: function (h) { return HEAD[h] ? html(HEAD[h]) : ''; } };
})();
