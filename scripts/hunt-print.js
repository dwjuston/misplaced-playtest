/* 秋猎图:线人随宗四卷三那封回信寄来的剪报(定案 G20)。莱奥波多被绑之前的一场秋猎,图里的丰塔纳还年轻。
   整张图画进一块画布再转成图片:信纸第二页、线人本里各贴一张。丰塔纳那张脸取自画本(没有皱纹的那一层组合),
   画本还没准备好时先画成空着脸的,等 setFace 送来再补上。占位线稿,正式美术另出。 */
(function () {
  'use strict';
  var INK = '#2b211a', face = null, url = '';
  function P(x, d, w, a) { x.save(); x.lineWidth = w || 2; x.globalAlpha = a == null ? 1 : a; x.strokeStyle = INK; x.lineCap = 'round'; x.lineJoin = 'round'; x.stroke(new Path2D(d)); x.restore(); }
  function hatch(x, d, gap, ang, a) { var c = new Path2D(d); x.save(); x.clip(c); x.translate(310, 400); x.rotate(ang); x.strokeStyle = INK; x.globalAlpha = a || .7; x.lineWidth = 1.6; x.beginPath(); for (var i = -700; i < 700; i += gap) { x.moveTo(-700, i); x.lineTo(700, i); } x.stroke(); x.restore(); }
  function body(x, wide) {        // 猎装:翻领、斜挎的枪带、肩后一截枪管
    var k = wide ? 1 : .86, L = 310 - 262 * k, R = 310 + 262 * k;
    P(x, 'M250 444 C249 460,247 472,244 486 M370 444 C371 460,373 472,376 486');
    var sh = 'M244 486 C190 500,' + (L + 50) + ' 520,' + (L + 16) + ' 610 C' + (L + 6) + ' 660,' + (L + 2) + ' 720,' + L + ' 800 L' + R + ' 800 C' + (R - 2) + ' 720,' + (R - 6) + ' 660,' + (R - 16) + ' 610 C' + (R - 50) + ' 520,430 500,376 486';
    P(x, sh, 2.4); hatch(x, sh + ' L310 560 Z', 9, .9, .55);
    P(x, 'M244 486 C262 520,290 548,310 560 C330 548,358 520,376 486', 2.2); P(x, 'M310 560 L310 800', 2);
    P(x, 'M' + (L + 60) + ' 540 L' + (R - 90) + ' 800 M' + (L + 82) + ' 532 L' + (R - 66) + ' 800', 2);
    P(x, 'M' + (R - 70) + ' 560 L' + (R + 30) + ' 250 M' + (R - 54) + ' 566 L' + (R + 44) + ' 256', 2.4);
  }
  function head(x, o) {
    P(x, o.jaw || 'M190 300 C186 220,236 166,310 166 C384 166,434 220,430 300 C428 372,384 444,310 448 C236 444,192 372,190 300 Z', 2.2);
    P(x, 'M190 296 C174 290,170 330,192 344 M430 296 C446 290,450 330,428 344', 2);
    P(x, 'M240 268 C256 258,280 258,294 266 M326 266 C340 258,364 258,380 268', 3.4);
    P(x, 'M246 298 C258 288,278 288,290 298 C278 306,258 306,246 298 Z M330 298 C342 288,362 288,374 298 C362 306,342 306,330 298 Z', 1.8);
    x.fillStyle = INK; x.beginPath(); x.arc(268, 298, 5, 0, 7); x.arc(352, 298, 5, 0, 7); x.fill();
    P(x, 'M310 300 C306 330,298 350,296 362 C304 370,318 370,326 362', 1.8); P(x, 'M280 396 C298 404,322 404,340 396', 2);
    o.extra(x);
  }
  var MEN = [
    { name: 'verdura', dy: 34, wide: 0, extra: function (x) {       // 公爵:长脸,头发后梳,两撇翘起的胡子
        hatch(x, 'M196 250 C196 170,250 140,310 140 C370 140,424 170,424 250 C400 206,360 190,310 190 C260 190,220 206,196 250 Z', 7, .25, .9);
        P(x, 'M310 384 C290 372,262 378,236 362 M310 384 C330 372,358 378,384 362', 3.6); },
      jaw: 'M200 300 C196 220,240 160,310 160 C380 160,424 220,420 300 C418 380,372 470,310 474 C248 470,202 380,200 300 Z' },
    { name: 'palizzolo', dy: 46, wide: 0, extra: function (x) {     // 议员:圆脸,谢顶,夹鼻眼镜,一撮山羊胡
        hatch(x, 'M192 270 C186 240,196 214,214 200 C210 236,206 256,204 280 Z M428 270 C434 240,424 214,406 200 C410 236,414 256,416 280 Z', 6, .4, .9);
        P(x, 'M238 298 a30 26 0 1 0 60 0 a30 26 0 1 0 -60 0 M322 298 a30 26 0 1 0 60 0 a30 26 0 1 0 -60 0 M298 296 C306 288,314 288,322 296', 2.2);
        hatch(x, 'M286 410 C300 418,320 418,334 410 C336 440,324 470,310 478 C296 470,284 440,286 410 Z', 5, 1.4, .95); },
      jaw: 'M184 304 C180 224,234 170,310 170 C386 170,440 224,436 304 C434 376,388 440,310 444 C232 440,186 376,184 304 Z' },
    { name: 'fontana', dy: 0, wide: 1 },
    { name: 'anfossi', dy: 22, wide: 1, extra: function (x) {       // 安福西:也高,也留络腮胡,但胡子长、头发分着梳,眼皮上干净
        hatch(x, 'M194 262 C190 180,244 146,310 146 C376 146,430 180,426 262 C404 214,356 200,318 204 L310 176 L302 204 C264 200,216 214,194 262 Z', 6, -.5, .9);
        hatch(x, 'M196 330 C214 372,250 392,310 380 C370 392,406 372,424 330 C436 420,392 520,310 528 C228 520,184 420,196 330 Z', 6, 1.2, .9); } }
  ];
  function draw() {
    var c = document.createElement('canvas'); c.width = 1184; c.height = 600; var x = c.getContext('2d'), K = 0.5;
    x.fillStyle = '#efe6d2'; x.fillRect(0, 0, c.width, c.height);
    x.save(); x.strokeStyle = INK; x.globalAlpha = .28; x.lineWidth = 1.4;                                            // 远处的林子:几道横排线
    for (var y = 20; y < 330; y += 9) { x.beginPath(); for (var i = 0; i <= c.width; i += 24) x.lineTo(i, y + Math.sin(i * .013 + y * .2) * 5); x.stroke(); }
    x.restore();
    MEN.forEach(function (m, i) {
      var f = m.name === 'fontana', k = K * (f ? 1.07 : 1);
      x.save(); x.translate(10 + i * 282, 118 + m.dy * K * 2 - (f ? 44 : 0)); x.scale(k, k);
      x.fillStyle = '#efe6d2'; x.beginPath(); x.ellipse(310, 306, 120, 142, 0, 0, 7); x.fill(); x.fillRect(60, 500, 500, 320);   // 人把身后的林子挡掉
      body(x, m.wide);
      if (f) { if (face) { x.globalCompositeOperation = 'multiply'; x.drawImage(face, 300, 240, 640, 660, 150, 120, 320, 330); } }
      else head(x, m);
      x.restore();
    });
    try { url = c.toDataURL('image/png'); } catch (e) { url = ''; }
    return c;
  }
  var purl = '';
  function photo() {                                   // 案卷里那张存档相片:同一张脸,受潮斑驳
    var c = document.createElement('canvas'); c.width = 184; c.height = 236; var x = c.getContext('2d'); x.fillStyle = '#d8ccb1'; x.fillRect(0, 0, c.width, c.height);
    if (face) { x.globalCompositeOperation = 'multiply'; x.drawImage(face, 260, 220, 720, 920, 0, 0, c.width, c.height); x.globalCompositeOperation = 'source-over'; }
    var s = 11; function r() { s = (s * 16807) % 2147483647; return s / 2147483647; }
    for (var i = 0; i < 90; i++) { var g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, 'rgba(216,204,177,.95)'); g.addColorStop(1, 'rgba(216,204,177,0)');
      x.save(); x.translate(r() * c.width, r() * c.height); x.scale(10 + r() * 26, 8 + r() * 22); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill(); x.restore(); }
    try { purl = c.toDataURL('image/png'); } catch (e) { purl = ''; }
  }
  function refresh() { draw(); photo(); [].forEach.call(document.querySelectorAll('img.hp-img'), function (im) { if (im.getAttribute('src') !== url) im.src = url; }); [].forEach.call(document.querySelectorAll('img.hp-photo'), function (im) { if (im.getAttribute('src') !== purl) im.src = purl; }); }
  window.MP_HUNT = {
    CAP: '拉蒙塔尼奥庄园秋猎。前排左起：韦尔杜拉公爵、帕里佐罗议员、丰塔纳先生、安福西先生。',
    setFace: function (cv) { if (face || !cv) return; face = cv; refresh(); },
    hasFace: function () { return !!face; },
    url: function () { if (!url) draw(); return url; },
    canvas: draw,
    photoHtml: function () { if (!purl) photo(); return '<img class="hp-photo" alt="" draggable="false" src="' + purl + '">'; },
    html: function () { return '<div class="hp"><div class="hp-mast">西 西 里 画 报</div><img class="hp-img" alt="" draggable="false" src="' + this.url() + '"><div class="hp-cap">' + this.CAP + '</div></div>'; }
  };
})();
