/* 画本(画像线,见 tools/canon/canon.js G12–G16):凶手的画像,读到一句画一处。
   这一份是原型(prototypes/画本-prototype.html)和游戏(archive-multi.js 的 sb*)共用的画图部分;人像是占位线稿,正式美术另出。
   规则:读到一句话,画本上对应的区域才画得出东西;拿笔在那里来回描,事先画好的线被「描」出来,描够了自动补齐;
        提哪儿画哪儿,各是各的一层;画错的(眼罩、帽子)先拿橡皮擦掉那一层;帽子戴在头上,盖住底下的东西,擦掉帽子头发直接露出来。
   换了一身妆造(newPage:科波拉、摘了帽子露出脸)就把眼下这一页照抄到新的一页再改,前面的页留着不动、只能翻看;年纪写在画像旁边。
   STEPS 的 at=[宗, 卷序号(从0数)]:游戏里到了那一卷这句话才出现;没有 at 的两句(换衣、宗五指认)出处/玩法未定,只在原型里。
   MP_SKETCH.mount({ canvas, pen, eraser, tray, say(t), onSteps(), scale(), inside(el), penRest(r,k), rubRest(r,k), saved, onSave(o), capture })
     → { read(id), steps(), open(), close(), reset(), putBack(), setAvail(fn), snapshot(), state(), scrub(), rub() } */
(function () {
  'use strict';
  var STEPS = [
    { id: 's1', doc: 'w4', at: [1, 4], src: '宗一 · 迪莱蒂笔录', txt: '「个子很高，壮实」', draw: ['body'], ok: '身形画出来了。' },
    { id: 's2', doc: 'w4', at: [1, 4], src: '宗一 · 迪莱蒂笔录', txt: '「高个子的眼睛上好像有眼罩」', draw: ['eyes', 'patch'], ok: '眼睛画出来了。照站长的话，左眼上蒙着一只眼罩。' },
    { id: 's3', doc: 'w4', after: 's1', at: [1, 4], src: '宗一 · 迪莱蒂笔录', txt: '「穿斗篷」', draw: ['cloak'], ok: '斗篷画上了。' },
    { id: 's10', doc: 'w4', at: [1, 4], src: '宗一 · 迪莱蒂笔录', txt: '「戴小炸弹」', draw: ['hat'], ok: '小炸弹画上了。' },
    { id: 's6', doc: 'd6', at: [2, 0], src: '宗二 · 米达佐来函', txt: '「穿的是工人那种短外套，都戴着科波拉」', newPage: true, draw: ['cap', 'coat'], ok: '短外套和科波拉画上了。前面那一页没有动。' },
    { id: 's5', doc: 'd7', at: [2, 0], src: '宗二 · 旅店伙计来函', txt: '「剃着寸头，眼皮上有颗黑痣。腮骨突出，络腮胡短短的贴着面皮。」', newPage: true, erase: ['patch'], eraseFor: { mark: 'patch' }, draw: ['hair', 'face', 'beard', 'mark'], ok: '脸画出来了。摘了帽子是寸头；不是眼罩，是眼皮上的一颗黑痣。' },
    { id: 's7', doc: 'd7', after: 's5', at: [2, 0], src: '宗二 · 旅店伙计来函', txt: '「看着四十上下」', draw: ['age'], ok: '皱着的眉头、眼角和法令纹画上了。' },
    { id: 's11', doc: 'd7', after: 's5', at: [2, 0], src: '宗二 · 旅店伙计来函', txt: '「他喝酒用的是左手，掏钱也是」', draw: ['hand'], ok: '惯用左手，记在旁边了。' },
    { id: 's9', doc: '_ask', see: '.hp-img', at: [4, 3], src: '宗四 · 线人寄来的秋猎图', txt: '图上的他还年轻', newPage: true, erase: ['age'], draw: [], ok: '年轻时就是这张脸。' },
    { id: 's8', src: '宗五 · 拿给迪莱蒂认', txt: '「好像是……我不太确定。」', erase: 'coat', draw: ['cloak'], redraw: true, ok: '迪莱蒂：「就是他。」' }
  ];
  function mount(o) {
  var W = 620, H = 800, S = 2;                       // 逻辑尺寸、像素倍率
  var INK = '38,30,24';
  var cv = o.canvas, ctx = cv.getContext('2d');
  cv.width = W * S; cv.height = H * S;
  var avail = o.avail || function () { return true; };
  var say = o.say || function () {};
  function renderSteps() { if (o.onSteps) o.onSteps(); save(); }
  function mk() { var c = document.createElement('canvas'); c.width = W * S; c.height = H * S; var x = c.getContext('2d', { willReadFrequently: true }); x.scale(S, S); x.lineCap = 'round'; x.lineJoin = 'round'; return x; }
  function wipe(x) { x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, W * S, H * S); x.restore(); }
  var seed = 7; function rnd(a, b) { seed = (seed * 16807) % 2147483647; var r = (seed - 1) / 2147483646; return a + r * (b - a); }

  /* ---------- 占位线稿(正式美术另出) ---------- */
  var HX = 310, HY = 305, HRX = 122, HRY = 142;      // 头
  var EX = 354, EY = 296;                            // 他的左眼(画面右侧)
  var LW = 1.8, curK = 1;                            // 描线统一:粗细、深浅都一样(头上的层整体缩小,线先放粗抵回来)
  function line(x, d) {
    var p = typeof d === 'string' ? new Path2D(d) : d, w = LW / curK, a = 0.85;
    x.lineWidth = w || 1.7; x.strokeStyle = 'rgba(' + INK + ',' + (a == null ? 0.85 : a) + ')'; x.stroke(p);
    x.save(); x.translate(rnd(-1.1, 1.1), rnd(-1.1, 1.1)); x.lineWidth = (w || 1.7) * 0.55; x.strokeStyle = 'rgba(' + INK + ',' + (a == null ? 0.85 : a) * 0.5 + ')'; x.stroke(p); x.restore();
  }
  function arc(cx, cy, rx, ry, a0, a1) { var p = new Path2D(); p.ellipse(cx, cy, rx, ry, 0, a0, a1); return p; }
  function hatch(x, clip, ang, gap, a, w) {
    x.save(); x.clip(clip); x.translate(HX, 400); x.rotate(ang);
    x.strokeStyle = 'rgba(' + INK + ',' + a + ')'; x.lineWidth = w || 1;
    for (var y = -700; y < 700; y += gap) { x.beginPath(); x.moveTo(-700, y + rnd(-1.2, 1.2)); x.lineTo(700, y + rnd(-1.2, 1.2)); x.stroke(); }
    x.restore();
  }
  function almond(x, cx, cy) {
    line(x, 'M' + (cx - 23) + ' ' + (cy + 1) + ' C' + (cx - 12) + ' ' + (cy - 13) + ',' + (cx + 12) + ' ' + (cy - 13) + ',' + (cx + 23) + ' ' + (cy + 1) + ' C' + (cx + 12) + ' ' + (cy + 10) + ',' + (cx - 12) + ' ' + (cy + 10) + ',' + (cx - 23) + ' ' + (cy + 1), 1.6);
    line(x, arc(cx + 1, cy - 1, 6.5, 6.5, 0, Math.PI * 2), 1.5);
    x.fillStyle = 'rgba(' + INK + ',.8)'; x.beginPath(); x.arc(cx + 1, cy - 1, 2.6, 0, 6.3); x.fill();
    line(x, 'M' + (cx - 25) + ' ' + (cy - 9) + ' C' + (cx - 10) + ' ' + (cy - 21) + ',' + (cx + 12) + ' ' + (cy - 21) + ',' + (cx + 26) + ' ' + (cy - 8), 1.1, 0.5);
  }
  function inHead(x, y, pad) { var dx = (x - HX) / (HRX + pad), dy = (y - HY) / (HRY + pad); return dx * dx + dy * dy <= 1; }
  function eyeZone(x, y) { return x >= 222 && x <= 404 && y >= 246 && y <= 326; }
  function torso(x, y) { return y >= 412; }

  var CAPD = 'M186 260 C152 248,154 186,204 166 C258 144,362 144,416 166 C466 186,468 248,434 260', VISD = 'M190 261 C250 272,370 272,430 261 C380 294,240 294,190 261';   // 科波拉:平视正面——帽身又扁又宽,略略盖过两耳;帽檐正对着人,只露一道窄边
  /* 层:画本上各是各的一块。提哪儿画哪儿;擦也只擦这一层。画的先后=叠的先后 */
  var LAYERS = [
    { id: 'body', name: '身形', zone: torso, brush: 78, need: 0.45, art: function (x) {        // 个子高、肩膀宽:只有脖子和肩臂的外廓,不带衣服
        line(x, 'M250 444 C249 458,247 470,244 484', 2); line(x, 'M370 444 C371 458,373 470,376 484', 2);   // 脖子从下颌线以下起笔,不伸进脸里
        line(x, 'M244 484 C190 498,96 518,62 610 C52 660,48 720,46 790', 2.2);
        line(x, 'M376 484 C430 498,524 518,558 610 C568 660,572 720,574 790', 2.2);
        line(x, 'M150 640 C146 700,146 750,148 790', 1.2, 0.5); line(x, 'M470 640 C474 700,474 750,472 790', 1.2, 0.5);
      } },
    { id: 'cloak', name: '斗篷', zone: torso, brush: 78, need: 0.45, rub: 84, art: function (x) {   // 斗篷:领口一枚搭扣,两幅前襟垂下来,比肩膀宽
        var drape = new Path2D('M236 474 C160 498,58 560,30 690 L22 790 L598 790 L590 690 C562 560,460 498,384 474 C360 502,260 502,236 474 Z');
        hatch(x, drape, 1.25, 7, 0.3, 1.1); hatch(x, drape, 1.05, 15, 0.22, 1.4);
        line(x, 'M236 474 C160 498,58 560,30 690 L22 790', 2.4); line(x, 'M384 474 C460 498,562 560,590 690 L598 790', 2.4);
        line(x, 'M236 474 C262 504,358 504,384 474', 2.2);
        line(x, arc(310, 504, 9, 9, 0, Math.PI * 2), 1.8);
        line(x, 'M301 512 C282 600,254 700,238 790', 2); line(x, 'M319 512 C338 600,366 700,382 790', 2);
        line(x, 'M150 560 C130 640,110 720,104 790', 1.3, 0.6); line(x, 'M470 560 C490 640,510 720,516 790', 1.3, 0.6);
        line(x, 'M206 520 C196 610,180 710,174 790', 1.2, 0.5); line(x, 'M414 520 C424 610,440 710,446 790', 1.2, 0.5);
        line(x, 'M236 474 C235 462,241 452,249 447'); line(x, 'M384 474 C385 462,379 452,371 447');   // 立领:贴着脖子
      } },
    { id: 'coat', name: '短外套', zone: torso, brush: 78, need: 0.45, rub: 84, art: function (x) {   // 立领短外套:领子立着贴住脖子,前襟敞开一道,里面是扣到底的坎肩
        line(x, 'M236 490 C270 512,350 512,384 490'); line(x, 'M246 466 C280 484,340 484,374 466');          // 立领的下沿、上沿
        line(x, 'M236 490 L246 466'); line(x, 'M384 490 L374 466'); line(x, 'M303 479 L300 507'); line(x, 'M317 479 L320 507');
        line(x, 'M300 507 C294 600,288 700,284 790'); line(x, 'M320 507 C326 600,332 700,336 790');         // 两片前襟
        [546, 600, 654, 708, 762].forEach(function (y) { line(x, arc(310, y, 4.2, 4.2, 0, Math.PI * 2)); });   // 坎肩的一排扣
        line(x, 'M196 524 C180 584,172 644,170 704'); line(x, 'M424 524 C440 584,448 644,450 704');         // 袖窿
        line(x, 'M196 640 L262 634'); line(x, 'M358 634 L424 640');                                         // 胸袋盖
        hatch(x, new Path2D('M236 490 C160 510,80 560,56 660 L48 790 L284 790 C288 700,294 600,300 507 Z'), -0.9, 8, 0.2);
        hatch(x, new Path2D('M384 490 C460 510,540 560,564 660 L572 790 L336 790 C332 700,326 600,320 507 Z'), 0.9, 8, 0.2);
      } },
    { id: 'hair', name: '头发', zone: function (x, y) { return inHead(x, y, 26) && y < 262; }, art: function (x) {   // 寸头:一头贴着头皮的短茬,两鬓后退
        var HL = 'C205 276,206 250,208 236 C216 222,224 198,236 180 C262 188,288 192,310 191 C332 192,358 188,384 180 C396 198,404 222,412 236 C414 250,415 276,415 298';   // 发际线:两鬓往上退,额角高,中间略低
        var TOP = 'M194 298 C181 250,191 183,250 163 C290 152,340 153,372 163 C429 183,439 250,426 298';                                                              // 头发的外廓:短发,贴着头
        var hair = new Path2D(TOP + ' L415 298 C415 276,414 250,412 236 C404 222,396 198,384 180 C358 188,332 192,310 191 C288 192,262 188,236 180 C224 198,216 222,208 236 C206 250,205 276,205 298 Z')   /* 两鬓留一条和鬓角一样宽的短茬,一直接到鬓角上 */;
        for (var k = 0; k < 2600; k++) {                                                                                                                                // 寸头:一头短茬
          var hx = rnd(184, 436), hy = rnd(150, 300); if (!x.isPointInPath(hair, hx * S, hy * S)) continue;
          var ha = -Math.PI / 2 + (hx - HX) / 260 + rnd(-0.3, 0.3), hl = rnd(2.2, 4.4);
          x.strokeStyle = 'rgba(' + INK + ',' + rnd(0.75, 1) + ')'; x.lineWidth = rnd(1, 1.6);
          x.beginPath(); x.moveTo(hx, hy); x.lineTo(hx + Math.cos(ha) * hl, hy + Math.sin(ha) * hl); x.stroke();
        }                                                                                        // 朝一边梳的短发
        line(x, TOP, 1.6, 0.7); line(x, 'M205 298 ' + HL, 1.2, 0.6);
      } },
    { id: 'face', name: '脸', zone: function (x, y) { return (inHead(x, y, 22) || (y > 250 && y < 362 && x > 150 && x < 470)) && y >= 195 && y < 362; }, art: function (x) {   // 方脸(腮骨突出;下颌的线在胡子那一层):两侧、耳、鼻、嘴
        line(x, arc(HX, HY, HRX, HRY, Math.PI * 0.86, Math.PI * 1.016), 2); line(x, arc(HX, HY, HRX, HRY, Math.PI * 1.984, Math.PI * 2.14), 2);   // 脸的两侧(头顶在头发底下,不画)
        line(x, 'M190 270 C158 256,180 336,194 356', 1.6); line(x, 'M430 270 C462 256,440 336,426 356', 1.6);   // 耳朵:上齐眉、下齐鼻底
        line(x, 'M186 286 C174 290,176 330,188 338', 1, 0.5); line(x, 'M434 286 C446 290,444 330,432 338', 1, 0.5);
        line(x, 'M308 284 C304 302,313 316,309 332 C306 343,296 346,297 352 C299 359,307 357,313 365 C318 357,326 359,330 351', 1.6);   // 略略鹰钩:鼻梁中段微隆,鼻尖比鼻翼低
        line(x, 'M297 352 C293 348,293 342,297 338', 1.1, 0.6); line(x, 'M330 351 C333 347,333 342,330 339', 1.1, 0.5);
        line(x, 'M276 392 C294 393,326 393,344 392', 1.7);                                   // 嘴:平的一道口缝,上唇有唇峰,下唇一道短弧
        line(x, 'M277 391 C291 384,304 384,310 388 C316 384,329 384,343 391', 1.3, 0.75);
        line(x, 'M285 395 C297 404,323 404,335 395', 1.2, 0.6); line(x, 'M298 409 L322 409', 1, 0.35);
      } },
    { id: 'beard', name: '胡子', zone: function (x, y) { return x >= 180 && x <= 440 && y >= 336 && y < 472; }, art: function (x) {   // 短短的贴着面皮的络腮胡,沿方下巴走
        line(x, 'M200 365 C196 392,202 420,228 434 L272 454 C296 462,324 462,348 454 L392 434 C418 420,424 392,420 365', 2.2);   // 腮骨突出的方下巴
        var outer = new Path2D('M196 298 L200 365 C196 392,202 420,228 434 L272 454 C296 462,324 462,348 454 L392 434 C418 420,424 392,420 365 L424 298 Z');
        var inner = new Path2D('M205 290 C208 334,216 384,250 410 L284 426 C300 432,320 432,336 426 L370 410 C404 384,412 334,415 290 Z')   /* 鬓角上窄下宽:和头发两侧一样窄地接下来,到腮帮才放宽 */;
        var mous = new Path2D(); mous.ellipse(HX, 376, 48, 8, 0, 0, Math.PI * 2);
        var chin = new Path2D(); chin.ellipse(HX, 430, 46, 16, 0, 0, Math.PI * 2);
        for (var i = 0; i < 3900; i++) {
          var px = rnd(186, 434), py = rnd(298, 462);
          var band = x.isPointInPath(outer, px * S, py * S) && !x.isPointInPath(inner, px * S, py * S);
          if (!band && !x.isPointInPath(mous, px * S, py * S) && !x.isPointInPath(chin, px * S, py * S)) continue;
          var an = Math.atan2(py - 300, px - HX) + rnd(-0.35, 0.35), l = rnd(2.2, 4.6);
          x.strokeStyle = 'rgba(' + INK + ',' + rnd(0.75, 1) + ')'; x.lineWidth = rnd(1, 1.7);
          x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(an) * l, py + Math.sin(an) * l); x.stroke();
        }
      } },
    { id: 'eyes', name: '眼睛', zone: eyeZone, art: function (x) {                                 // 两只眼和眉
        ['M237 258 C255 250,278 252,295 262 L294 271 C276 263,256 260,238 265 Z', 'M383 258 C365 250,342 252,325 262 L326 271 C344 263,364 260,382 265 Z'].forEach(function (d) {   // 眉梢略往上挑,粗:一道有厚度的眉形,里面排细毛,颜色不加重
          var b = new Path2D(d); hatch(x, b, 1.25, 2.2, 0.95, 1.2); hatch(x, b, 0.9, 4.5, 0.6, 1.1); });
        almond(x, 266, 296); almond(x, EX, EY);
      } },
    { id: 'patch', name: '眼罩', zone: eyeZone, rub: 30,                                            // 证人的话照字面画:「好像有眼罩」=一只眼罩
      rubZone: function (x, y) { return x >= 226 && x <= 434 && y >= 232 && y <= 336; }, art: function (x) {
        var patch = new Path2D('M322 276 C336 266,374 266,388 278 C394 296,386 318,356 326 C330 320,318 298,322 276 Z');
        x.fillStyle = 'rgb(' + INK + ')'; x.fill(patch); line(x, patch, 1.8);
        line(x, 'M324 276 C296 264,240 248,195 240'); line(x, 'M388 278 C402 274,416 270,428 268');   // 两根带子都拉到头的两侧
      } },
    { id: 'mark', name: '黑痣', zone: function (x, y) { var dx = (x - 360) / 30, dy = (y - 284) / 24; return dx * dx + dy * dy <= 1; }, art: function (x) {   // 左眼上眼皮上的一颗黑痣
        x.fillStyle = 'rgb(' + INK + ')'; x.beginPath(); x.ellipse(361, 283.5, 5.2, 4.6, 0, 0, Math.PI * 2); x.fill();
        line(x, arc(361, 283.5, 5.6, 5, 0, Math.PI * 2), 1, 0.7);
      } },
    { id: 'hat', name: '小炸弹', rub: 70, zone: function (x, y) { return x >= 130 && x <= 490 && y >= 90 && y <= 275; }, covers: 'hair', hides: ['hair', 'face', 'eyes', 'patch', 'mark', 'beard', 'age'],
      solid: function (x) { x.fillStyle = '#000'; x.fill(new Path2D('M186 251.6 C172 151.6,232 105.6,310 105.6 C388 105.6,448 151.6,434 251.6 Z')); x.beginPath(); x.ellipse(310, 254.6, 168, 15, 0, 0, Math.PI * 2); x.fill(); },   // 帽子盖住的地方:底下的头发看不见
      art: function (x) {   // 圆顶帽:圆顶、一道帽带、一圈平檐
        var crown = new Path2D('M186 251.6 C172 151.6,232 105.6,310 105.6 C388 105.6,448 151.6,434 251.6 Z');
        hatch(x, crown, 1.2, 4, 0.55, 1.2); hatch(x, crown, 0.9, 9, 0.3, 1.2);
        line(x, 'M186 251.6 C172 151.6,232 105.6,310 105.6 C388 105.6,448 151.6,434 251.6');
        line(x, 'M183 227.6 C250 243.6,370 243.6,437 227.6');
        line(x, arc(310, 254.6, 168, 15, 0, Math.PI * 2));
      } },
    { id: 'cap', name: '科波拉', rub: 70, zone: function (x, y) { return x >= 150 && x <= 470 && y >= 140 && y <= 300; }, covers: 'hair', hides: ['hair', 'face', 'eyes', 'patch', 'mark', 'beard', 'age'],
      solid: function (x) { x.fillStyle = '#000'; x.fill(new Path2D(CAPD + ' Z')); x.fill(new Path2D(VISD + ' Z')); x.fill(new Path2D('M186 259 L434 259 L430 262 C380 294,240 294,190 262 Z')); },   // 最后一块:帽口和帽檐之间那道缝也算帽子,不露底下的眉毛
      art: function (x) {   // 科波拉:扁扁一顶软帽,前头一道短檐(平视,看不到帽顶)
        var crown = new Path2D(CAPD + ' Z');
        hatch(x, crown, 0.9, 6, 0.4, 1.1); hatch(x, crown, 2.2, 6, 0.4, 1.1);
        line(x, CAPD); line(x, 'M186 260 C232 266,388 266,434 260'); line(x, VISD);
        x.save(); x.fillStyle = 'rgba(' + INK + ',.55)'; x.fill(new Path2D(VISD)); x.restore();
      } },
    { id: 'age', name: '皱纹', brush: 44, rub: 64, zone: function (x, y) { return x >= 205 && x <= 415 && y >= 222 && y <= 404; }, art: function (x) {   // 「看着四十上下」:不写字,画在脸上——皱紧的眉头、眼角细纹、法令纹(秋猎图里他还年轻,到时擦掉的就是这一层)
        line(x, 'M295 264 C299 258,301 252,300 244', 1.5); line(x, 'M325 264 C321 258,319 252,320 244', 1.5); line(x, 'M310 262 C309 257,309 252,310 248', 1.1, 0.8);   // 眉心竖纹
        line(x, 'M286 236 C300 232,320 232,334 236', 1.1, 0.7);                                                                                                  // 眉头上方一道横纹(贴着眉毛,不到发际)
        line(x, 'M238 292 C230 289,224 285,219 280', 1.1); line(x, 'M237 298 C229 299,222 299,216 298', 1.1); line(x, 'M238 304 C231 308,225 312,220 317', 1.1);     // 眼角(他的右眼)
        line(x, 'M382 292 C390 289,396 285,401 280', 1.1); line(x, 'M383 298 C391 299,398 299,404 298', 1.1); line(x, 'M382 304 C389 308,395 312,400 317', 1.1);     // 眼角(他的左眼)
        line(x, 'M250 312 C262 318,276 318,288 313', 1, 0.7); line(x, 'M332 313 C344 318,358 318,370 312', 1, 0.7);                                              // 眼袋
        line(x, 'M290 346 C276 362,266 380,262 400', 1.5); line(x, 'M330 346 C344 362,354 380,358 400', 1.5);                                                    // 法令纹
      } },
    { id: 'hand', name: '惯用手', brush: 40, zone: function (x, y) { return x >= 446 && x <= 612 && y >= 300 && y <= 400; }, art: function (x) {   // 惯用手画不到脸上:在画像旁边记一笔(用户 2026-12-24「惯用手要特别在画本上记一笔」);是这个人的特征,另起一页时跟着带过去
        x.fillStyle = 'rgba(' + INK + ',.9)'; x.font = '34px "Kaiti SC","STKaiti","KaiTi",serif'; x.textBaseline = 'middle';
        x.fillText('惯用', 462, 330); x.fillText('左手', 496, 368);
        line(x, 'M460 392 C500 386,560 388,596 380', 1.2);
      } }
  ];

  var NEED = 0.6, RUBNEED = 0.6;
  var WEAR = ['cloak', 'coat', 'hat', 'cap'];        // 装束:另起一页时不带过去
  var L = {}, ST = {};                               // 层状态、话的状态
  var scratch = mk(), tmp = mk(), tmp2 = mk();
  var act = [];                                      // 眼下可以画的那几句(游戏里=打开的那份文书里的几句,同时可画;原型里一次读一句)
  var strokeOK = false;                              // 这一笔是不是落在了该画的地方

  function build() {
    seed = 7;
    LAYERS.forEach(function (d) {
      var a = mk();
      curK = HEAD[d.id] ? HK : 1;
      if (HEAD[d.id]) { var full = mk(); d.art(full); a.save(); a.translate(HAX, HAY); a.scale(HK, HK); a.translate(-HAX, -HAY); a.drawImage(full.canvas, 0, 0, W, H); a.restore(); }   // 头整体缩小,下巴位置不动
      else d.art(a);
      var sol = null; if (d.solid) { var fs = mk(); d.solid(fs); sol = mk(); sol.save(); sol.translate(HAX, HAY); sol.scale(HK, HK); sol.translate(-HAX, -HAY); sol.drawImage(fs.canvas, 0, 0, W, H); sol.restore(); }
      var px = a.getImageData(0, 0, W * S, H * S).data, pts = [], x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0;
      for (var y = 0; y < H * S; y += 4) for (var x = 0; x < W * S; x += 4) if (px[(y * W * S + x) * 4 + 3] > 40) { pts.push(x, y); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      L[d.id] = { d: d, art: a, solid: sol, mask: mk(), rubbed: mk(), pts: pts, box: [x0, y0, x1 - x0 + 1, y1 - y0 + 1], shown: false, done: false, fade: 0, gone: false, alpha: 1, cov: 0 };
    });
    STEPS.forEach(function (s) { ST[s.id] = { s: s, done: false, paged: false, begun: false }; });
  }
  function fresh(l) { wipe(l.mask); wipe(l.rubbed); l.done = false; l.fade = 0; l.gone = false; l.alpha = 1; l.cov = 0; l.shown = true; }
  function acts() { return act.map(function (id) { return ST[id]; }).filter(function (st) { return !st.done && !(st.s.after && !ST[st.s.after].done); }).map(function (st) { return st.s; }); }   // after:要等另一句画成才轮到(先身形,后斗篷)
  function begun() { return acts().filter(function (s) { return ST[s.id].begun; }); }   // 已经动了笔(或橡皮)的那几句
  function sPend(s) { if (!s.erase) return []; return [].concat(s.erase).map(function (id) { return L[id]; }).filter(function (l) { return l.shown && !l.gone; }); }   // 这句话要先擦掉的层(可以不止一层)
  function sTargets(s) { return s.draw.map(function (id) { return L[id]; }).filter(function (l) { return l.shown && !l.done; }); }
  function pendings() { var r = []; begun().forEach(function (s) { sPend(s).forEach(function (l) { if (r.indexOf(l) < 0) r.push(l); }); }); return r; }
  function stepOf(l) { return begun().filter(function (s) { return s.draw.indexOf(l.d.id) >= 0; })[0] || null; }
  function needErase() { return pendings()[0] || null; }

  /* ---------- 画面 ---------- */
  var dirty = true, showZones = false, strayLive = 0, lastCheck = 0;
  function guide() {
    ctx.save(); ctx.setLineDash([3, 7]); ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(' + INK + ',.16)';
    ctx.beginPath(); ctx.ellipse(HX, HAY + (HY - HAY) * HK, HRX * HK, HRY * HK, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(46, 790); ctx.bezierCurveTo(52, 600, 120, 520, 244, 484); ctx.moveTo(574, 790); ctx.bezierCurveTo(568, 600, 500, 520, 376, 484); ctx.stroke();
    ctx.restore();
  }
  var blank = false, turnT = 0;                      // blank=眼下这一页是画完上一页后自动翻出来的新页,还没有哪一句落在它上面
  function grp(s) { var i = STEPS.indexOf(s), a = i, b = i + 1; while (a > 0 && !STEPS[a].newPage) a--; while (b < STEPS.length && !STEPS[b].newPage) b++; return STEPS.slice(a, b).filter(function (x) { return x.at; }); }   // 画在同一页上的那几句
  function pgOf(s) { var st = ST[s.id]; if (st.pg != null) return Math.min(st.pg, pages.length); var g = 0; STEPS.slice(0, STEPS.indexOf(s) + 1).forEach(function (x, i) { if (i && x.newPage) g++; }); return Math.min(g, pages.length); }   // 这一句画在第几页(旧存档没记:照顺序估)
  /* 一页的内容画完了,自己翻到新的一页(用户 2026-12-11):人带过去,装束不带。后面再没有要另起一页的话就不翻。 */
  function turn() {
    clearTimeout(turnT); turnT = 0;
    if (blank || !LAYERS.some(function (d) { return L[d.id].shown; })) return false;
    var here = STEPS.filter(function (x) { return x.at && ST[x.id].done && pgOf(x) === pages.length; }); if (!here.length) return false;
    if (!here.every(function (x) { return grp(x).every(function (k) { return ST[k.id].done; }); })) return false;
    if (!STEPS.some(function (x) { return x.at && x.newPage && !ST[x.id].done && !ST[x.id].paged; })) return false;
    if (o.onTurn) o.onTurn();
    pages.push(flags()); WEAR.forEach(function (id) { var l = L[id]; if (l.shown) { fresh(l); l.shown = false; } });
    blank = true; view = null; dirty = true; say('这一页画完了，翻到新的一页。前面的随时可以翻回去看。'); renderSteps(); return true;
  }
  var pages = [], view = null;                       // pages=前面各页(只记每层画完/擦掉);view=正在翻看的那一页(null=眼下这一页)
  function eff(id) {                                 // 这一层眼下该怎么画:翻看旧页时照那一页的记录,整层画出或不画
    var l = L[id]; if (!view) return l; var f = view[id] || '';
    return { d: l.d, art: l.art, solid: l.solid, shown: f.indexOf('d') >= 0, done: true, fade: 1, gone: f.indexOf('g') >= 0, alpha: f.indexOf('g') >= 0 ? 0 : 1, mask: null, rubbed: null };
  }
  function paint() {
    ctx.setTransform(S, 0, 0, S, 0, 0); ctx.clearRect(0, 0, W, H); guide();
    LAYERS.forEach(function (d) {
      var l = eff(d.id); if (!l.shown || l.alpha <= 0) return;
      tmp.save(); tmp.setTransform(1, 0, 0, 1, 0, 0); tmp.globalAlpha = 1; tmp.globalCompositeOperation = 'source-over'; tmp.clearRect(0, 0, W * S, H * S);
      if (l.done && l.fade >= 1) tmp.drawImage(l.art.canvas, 0, 0);
      else {
        tmp.drawImage(l.mask.canvas, 0, 0); tmp.globalCompositeOperation = 'source-in'; tmp.drawImage(l.art.canvas, 0, 0);
        if (l.done) { tmp.globalCompositeOperation = 'source-over'; tmp.globalAlpha = l.fade; tmp.drawImage(l.art.canvas, 0, 0); tmp.globalAlpha = 1; }
      }
      tmp.globalCompositeOperation = 'destination-out'; if (l.rubbed) tmp.drawImage(l.rubbed.canvas, 0, 0);     // 橡皮擦过的地方:只影响这一层
      LAYERS.forEach(function (c) { var t = eff(c.id); if (!c.hides || c.hides.indexOf(d.id) < 0 || !t.shown || t.gone || !t.done) return;   // 戴着帽子:帽子底下的头发不露;帽子擦到哪儿,头发露到哪儿
        tmp2.save(); tmp2.setTransform(1, 0, 0, 1, 0, 0); tmp2.globalCompositeOperation = 'source-over'; tmp2.clearRect(0, 0, W * S, H * S); tmp2.drawImage(t.solid.canvas, 0, 0); tmp2.globalCompositeOperation = 'destination-out'; if (t.rubbed) tmp2.drawImage(t.rubbed.canvas, 0, 0); tmp2.restore();
        tmp.drawImage(tmp2.canvas, 0, 0); });
      tmp.restore();
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = l.alpha; ctx.drawImage(tmp.canvas, 0, 0); ctx.restore();
    });
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(scratch.canvas, 0, 0); ctx.restore();
    if (showZones && begun().length && !view) {
      ctx.save(); ctx.globalAlpha = 0.16; ctx.fillStyle = '#c33';
      var zs = targets().map(function (l) { return l.d.zone; });
      for (var y = 0; y < H; y += 6) for (var x = 0; x < W; x += 6) if (zs.some(function (z) { return z(x, y); })) ctx.fillRect(x, y, 3, 3);
      ctx.restore();
    }
  }
  function tick1() {
    var moving = false;
    LAYERS.forEach(function (d) { var l = L[d.id];
      if (l.done && l.fade < 1) { l.fade = Math.min(1, l.fade + 0.045); moving = true; }
      if (l.gone && l.alpha > 0) { l.alpha = Math.max(0, l.alpha - 0.04); moving = true; } });
    scratch.save(); scratch.setTransform(1, 0, 0, 1, 0, 0); scratch.globalCompositeOperation = 'destination-out'; scratch.fillStyle = 'rgba(0,0,0,.035)'; scratch.fillRect(0, 0, W * S, H * S); scratch.restore();
    if (dirty || moving || strayLive > 0) { paint(); dirty = false; if (strayLive > 0) strayLive--; }
  }

  /* ---------- 下笔 / 擦 ---------- */
  function targets() { var r = []; begun().forEach(function (s) { sTargets(s).forEach(function (l) { if (r.indexOf(l) < 0) r.push(l); }); }); return r; }
  function stroke(x0, y0, x1, y1) {
    var mx = (x0 + x1) / 2, my = (y0 + y1) / 2, hit = [];
    if (strokeOK) begun().forEach(function (s) {                      // 一句一句地看:笔落在这句话的地方,这句话说的几样就一起露到哪儿
      var ts = sTargets(s); if (!ts.some(function (l) { return l.d.zone(mx, my); })) return;
      var pend = sPend(s), h = ts.slice();
      if (pend.length) {                                              // 要先擦的那一层没擦:eraseFor 里的层画不出(没写 eraseFor=整句都画不出)
        var ef = s.eraseFor, n0 = h.length, why = null;               // eraseFor: 哪一层要等哪一层擦掉才画得上
        h = ef ? h.filter(function (l) { var e = ef[l.d.id]; if (e && pend.indexOf(L[e]) >= 0) { why = L[e]; return false; } return true; }) : [];
        if (h.length < n0) say('先用橡皮把' + (why || pend[0]).d.name + '擦掉，底下才画得上。');
      }
      h.forEach(function (l) { if (hit.indexOf(l) < 0) hit.push(l); });
    });
    hit.forEach(function (l) { var m = l.mask; m.strokeStyle = '#000'; m.lineWidth = l.d.brush || 34; m.beginPath(); m.moveTo(x0, y0); m.lineTo(x1, y1); m.stroke(); });
    // 笔尖走过总留一道铅痕,过一会儿自己褪掉;画不出线的地方就只有它
    scratch.strokeStyle = 'rgba(' + INK + ',' + (hit.length ? 0.1 : 0.2) + ')'; scratch.lineWidth = hit.length ? 1.2 : 1.6;
    scratch.beginPath(); scratch.moveTo(x0 + rnd(-.6, .6), y0 + rnd(-.6, .6)); scratch.lineTo(x1, y1); scratch.stroke();
    strayLive = 90; dirty = true;
    var now = performance.now(); if (hit.length && now - lastCheck > 160) { lastCheck = now; hit.forEach(check); }
    return hit.length;
  }
  function covered(l, canvasCtx) {
    var b = l.box, px = canvasCtx.getImageData(b[0], b[1], b[2], b[3]).data, n = 0, p = l.pts;
    for (var i = 0; i < p.length; i += 2) if (px[((p[i + 1] - b[1]) * b[2] + (p[i] - b[0])) * 4 + 3] > 0) n++;
    return n / (p.length / 2);
  }
  function check(l) {
    if (l.done) return; l.cov = covered(l, l.mask);
    var s = stepOf(l); if (!s) return;
    var ef = s.eraseFor, pend = sPend(s);               // 同一句话里的几样一起画成:都描够了才一起定稿,不会头顶先成、腮骨后成(还等着擦的那一层不算在内)
    var g = sTargets(s).filter(function (t) { var e = ef && ef[t.d.id]; return !(e && pend.indexOf(L[e]) >= 0); });
    if (g.indexOf(l) < 0) g = [l];
    if (!g.every(function (t) { return t.cov >= (t.d.need || NEED); })) return;
    g.forEach(function (t) { t.done = true; t.fade = 0; }); dirty = true; finish(s);
  }
  function finish(s) {
    if (!s) { begun().forEach(finish); return; }
    if (!sPend(s).length && s.draw.every(function (id) { return L[id].done && !L[id].gone; })) { ST[s.id].done = true; ST[s.id].pg = pages.length; act = act.filter(function (id) { return id !== s.id; }); say(s.ok); renderSteps(); clearTimeout(turnT); turnT = setTimeout(turn, 1600); }
  }
  function erase(x0, y0, x1, y1) {
    var n = 0, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    var hit = pendings().filter(function (l) { return (l.d.rubZone || l.d.zone)(mx, my); });
    hit = hit.filter(function (l) { return !hit.some(function (t) { return t !== l && t.d.hides && t.d.hides.indexOf(l.d.id) >= 0; }); });   // 帽子压着的地方只擦帽子:底下的眼罩等帽子擦掉了再擦
    hit.forEach(function (l) {
      var m = l.rubbed; m.strokeStyle = '#000'; m.lineWidth = l.d.rub || 30; m.beginPath(); m.moveTo(x0, y0); m.lineTo(x1, y1); m.stroke(); n = 1; });
    if (n) dirty = true; return n;
  }
  function checkErase() {
    begun().forEach(function (s) { sPend(s).forEach(function (l) { if (l.gone || covered(l, l.rubbed) < RUBNEED) return;
      l.gone = true; dirty = true; say(l.d.name + '擦掉了，别的都没动。' + (sPend(s).length ? '还有一处要擦。' : '现在拿笔画。'));
      var st = ST[s.id]; if (l.d.covers && s.draw.indexOf(l.d.covers) >= 0) st.unveil = true;   // 摘了帽子:底下那张脸本来就在,这句话说的几样一起露出来,不用再描
      if (st.unveil && !sPend(s).some(function (k) { return k.d.covers; })) {
        var ef = s.eraseFor, pend = sPend(s);
        sTargets(s).forEach(function (t) { var e = ef && ef[t.d.id]; if (e && pend.indexOf(L[e]) >= 0) return; t.done = true; t.fade = 0; t.cov = 1; });   // 还压在眼罩底下的那颗痣,等眼罩擦掉再露
      }
      finish(s); }); });
  }

  /* ---------- 笔和橡皮 ---------- */
  var pen = o.pen, rub = o.eraser, tray = o.tray;
  var NIB = [11.7, 12.7];                            // pen.png 缩到 300 宽时笔尖的位置
  var tool = null, down = false, last = null, missCount = 0, carry = false, landT = 0, live = false, raf = 0;
  function K() { return o.scale ? o.scale() : 1; }   // 游戏里整张桌子是缩放过的:笔和橡皮跟着缩
  function place(cx, cy) {
    var k = K();
    if (tool === 'pen') pen.style.transform = 'translate(' + (cx - NIB[0] * k) + 'px,' + (cy - NIB[1] * k) + 'px) scale(' + k + ')';
    if (tool === 'eraser') rub.style.transform = 'translate(' + (cx - 10 * k) + 'px,' + (cy - 34 * k) + 'px) rotate(-24deg) scale(' + k + ')';
  }
  function restPen() { var r = tray.getBoundingClientRect(), k = K(); pen.style.transform = o.penRest ? o.penRest(r, k) : 'translate(' + (r.left + 14) + 'px,' + (r.top + 30) + 'px) rotate(-33deg) scale(.66)'; pen.classList.add('rest'); }
  function restRub() { var r = tray.getBoundingClientRect(), k = K(); rub.style.transform = o.rubRest ? o.rubRest(r, k) : 'translate(' + (r.right - 76) + 'px,' + (r.top + 20) + 'px) rotate(-10deg)'; rub.classList.add('rest'); }
  var auto = false;                                  // 笔是移到纸上自动拿起来的(canon G66):移开就自己回笔架
  function putBack() { auto = false; restPen(); restRub(); tool = null; down = false; last = null; carry = false; clearTimeout(landT); }
  function local(e) { var r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; }
  function onPaper(p) { return p[0] >= 0 && p[1] >= 0 && p[0] <= W && p[1] <= H; }
  function take(which, e) {
    putBack(); tool = which; (which === 'pen' ? pen : rub).classList.remove('rest'); place(e.clientX, e.clientY);
    if (o.block && o.block()) { if (o.onTake) o.onTake(which); return; }   // 眼下翻在地图页上:人像不动,话由外面说
    if (which === 'pen') say(acts().length ? '笔在手里。到纸上该画的地方落笔，按住描。' : '笔在手里。眼下没有要画的。');
    else say(needErase() || acts().some(function (k) { return sPend(k).length; }) ? '橡皮在手里。哪里画错了，擦哪里。' : '橡皮在手里。眼下没有画错的地方。');
  }
  function tryBegin(p) {                             // 换妆造的那句(要另起一页的)不抢先翻页:笔或橡皮真落到它说的地方,才照抄一页开始改
    acts().forEach(function (s) { if (ST[s.id].begun) return;
      var hit = tool === 'pen' ? s.draw.some(function (id) { return L[id].d.zone(p[0], p[1]); }) : sPend(s).some(function (l) { return (l.d.rubZone || l.d.zone)(p[0], p[1]); });
      if (hit) begin(s); });
  }
  function land(p) { if (o.block && o.block()) { down = true; last = p; if (tool === 'pen' && o.onStroke) o.onStroke(p, p); return; }   // 地图页:笔划交给外面(sketch-map.js)
    if (view) { say('这是前面的一页，只能看。翻回最后一页再画。'); return; } down = true; last = p; missCount = 0; tryBegin(p); strokeOK = tool === 'pen' && targets().some(function (l) { return l.d.zone(p[0], p[1]); }); }

  var CAP = !!o.capture;
  pen.addEventListener('pointerdown', function (e) { if (!live) return; e.preventDefault(); e.stopPropagation(); take('pen', e); carry = true; });
  rub.addEventListener('pointerdown', function (e) { if (!live) return; e.preventDefault(); e.stopPropagation(); take('eraser', e); carry = true; });
  document.addEventListener('pointerdown', function (e) {
    if (!live || !tool || e.target === pen || e.target === rub) return;
    if (tray.contains(e.target)) { putBack(); say('放回笔架了。'); return; }
    if (o.inside && !o.inside(e.target)) { putBack(); return; }         // 手里拿着笔去点别处:先把笔放回去
    var p = local(e); if (onPaper(p)) land(p);
  }, CAP);
  document.addEventListener('pointermove', function (e) {
    if (!live) return;
    if (o.autoPen) { var ok = onPaper(local(e)) && o.autoPen(e);
      if (!tool && ok && !e.buttons) { putBack(); tool = 'pen'; auto = true; pen.classList.remove('rest'); }
      else if (auto && !down && !ok) { putBack(); return; } }
    if (!tool) return; place(e.clientX, e.clientY);
    var p = local(e);
    if (carry && !down) {                              // 按住拖过来:在纸上停稳一下(约 0.15 秒)就算落笔
      clearTimeout(landT);
      if (onPaper(p)) landT = setTimeout(function () { if (carry && !down) land(p); }, 150);
      return;
    }
    if (!down) return;
    if (!onPaper(p)) { last = null; return; }
    if (o.block && o.block()) { if (tool === 'pen' && o.onStroke) o.onStroke(last || p, p); last = p; return; }
    tryBegin(p);
    if (tool === 'pen' && !strokeOK && targets().some(function (l) { return l.d.zone(p[0], p[1]); })) strokeOK = true;   // 落笔落偏了不作废:笔拖进该画的地方就开始出线
    if (last) {
      var hit = tool === 'pen' ? stroke(last[0], last[1], p[0], p[1]) : erase(last[0], last[1], p[0], p[1]);
      if (!hit) missCount++; else missCount = 0;
      if (missCount === 60) say(tool === 'pen' ? '这里画不出什么。' : '这里没有画错的地方。');
    }
    last = p;
  }, CAP);
  document.addEventListener('pointerup', function () {
    if (!live) return;
    clearTimeout(landT); carry = false;
    if (down && !(o.block && o.block())) { if (tool === 'pen') targets().forEach(check); if (tool === 'eraser') checkErase(); }
    down = false; last = null; strokeOK = false;
    if (auto && o.autoPen && !o.autoPen(null)) putBack();   // 画完了:笔自己回笔架
  }, CAP);
  document.addEventListener('keydown', function (e) { if (live && e.key === 'Escape' && tool) { putBack(); say('放回笔架了。'); } });
  window.addEventListener('resize', function () { if (live && !tool) putBack(); });

  /* ---------- 读一句 ---------- */
  function begin(s) {
    var st = ST[s.id], np = false; if (st.begun) return true;
    var busy = STEPS.filter(function (k) { return k.newPage && k.id !== s.id && ST[k.id].paged && !ST[k.id].done; })[0];
    if (s.newPage && busy) { say('前面那一页还没改完，先把它画完。'); return false; }   // 新的一页还没改完,不再往后抄
    if (s.newPage && !st.paged && turnT) turn();     // 上一页刚画完、还没来得及翻:先翻过去
    if (s.newPage && !st.paged && blank) { st.paged = true; blank = false; np = true; }   // 已经自动翻出了新的一页:就画在它上面
    if (s.newPage && !st.paged) { st.paged = true; if (LAYERS.some(function (d) { return L[d.id].shown; })) { pages.push(flags()); np = true; WEAR.forEach(function (id) { var l = L[id]; if (l.shown) { fresh(l); l.shown = false; } }); } }   // 另起一页:只把人带过去(身形、脸、眼罩、年纪),上一个人看见的帽子衣裳不带——各人眼里的装束各是各的
    s.draw.forEach(function (lid) { var l = L[lid]; if (!l.shown || (s.redraw && l.gone)) fresh(l); });   // 擦掉过的那一层可以重新画(宗五把斗篷画回来)
    st.begun = true; renderSteps(); dirty = true;
    var e = sPend(s)[0];
    say((np ? '另一个人看见的他：另起一页，人还是那个人。' : '') + (e ? '先用橡皮把' + e.d.name + '擦掉，再画。' : '它说的是哪里，就到纸上哪里落笔。'));
    finish(s); return true;
  }
  function focus(ids, eager) {                       // 眼下可以画的是哪几句。eager=立刻开始(原型里点一张纸条);游戏里另起一页的那句等落笔再开始
    view = null; act = (ids || []).filter(function (id) { return ST[id] && !ST[id].done; });
    act.slice().forEach(function (id) { var s = ST[id].s; if (eager || !s.newPage) begin(s); });
    dirty = true; if (o.onSteps) o.onSteps(); return act.slice();
  }
  function read(id) { var st = ST[id]; if (!st || st.done) return; focus([id], true); if (!st.begun && !st.done) return false; }
  function flags() { var f = {}; LAYERS.forEach(function (d) { var l = L[d.id]; if (l.shown) f[d.id] = (l.done ? 'd' : '') + (l.gone ? 'g' : '') || 's'; }); return f; }
  function snapshot() { var out = { L: flags(), S: {}, P: pages.slice(), G: {}, B: blank ? 1 : 0 }; STEPS.forEach(function (s) { if (ST[s.id].done) out.S[s.id] = 1; else if (ST[s.id].paged) out.S[s.id] = 2; if (ST[s.id].pg != null) out.G[s.id] = ST[s.id].pg; }); return out; }
  function save() { if (o.onSave && L.body) o.onSave(snapshot()); }
  function restore(sv) {
    if (!sv) return;
    LAYERS.forEach(function (d) { var f = (sv.L || {})[d.id], l = L[d.id]; if (!f) return; l.shown = true; if (f.indexOf('d') >= 0) { l.done = true; l.fade = 1; l.cov = 1; } if (f.indexOf('g') >= 0) { l.gone = true; l.alpha = 0; } });
    STEPS.forEach(function (s) { var v = (sv.S || {})[s.id]; if (v === 1) ST[s.id].done = true; if (v) ST[s.id].paged = true; });
    pages = (sv.P || []).slice(); blank = !!sv.B;
    STEPS.forEach(function (s) { var g = (sv.G || {})[s.id]; if (g != null) ST[s.id].pg = g; });
  }
  /* 头相对身体的大小:头上各层按 HK 缩小,以下巴(HAX,HAY)为不动点;落笔区域跟着缩 */
  var HK = 0.8, HAX = 310, HAY = 456, HEAD = { hair: 1, face: 1, beard: 1, eyes: 1, patch: 1, mark: 1, hat: 1, cap: 1, age: 1 };   // 皱纹长在脸上,跟着头一起缩
  LAYERS.forEach(function (d) { if (!HEAD[d.id]) return;
    var wrap = function (z) { return function (x, y) { return z(HAX + (x - HAX) / HK, HAY + (y - HAY) / HK); }; };
    d.zone = wrap(d.zone); if (d.rubZone) d.rubZone = wrap(d.rubZone); if (d.rub) d.rub *= HK; });
  function start(sv) { build(); wipe(scratch); act = []; pages = []; view = null; blank = false; clearTimeout(turnT); turnT = 0; restore(sv); dirty = true; if (o.onSteps) o.onSteps(); }
  function loop() { if (!live) return; tick1(); raf = requestAnimationFrame(loop); }
  start(o.saved);
  var api = {
    STEPS: STEPS, read: read, focus: focus, putBack: putBack, snapshot: snapshot,
    steps: function () { return STEPS.filter(avail).map(function (s) { return { id: s.id, src: s.src, txt: s.txt, doc: s.doc, at: s.at, done: ST[s.id].done, active: act.indexOf(s.id) >= 0 }; }); },
    pages: function () { return { n: pages.length + 1, at: view ? pages.indexOf(view) : pages.length }; },
    /* 这几句(ids)眼下该拿哪样工具:有要先擦掉的=橡皮,否则有要画的=笔。给外面做提示用(工具自己立起来晃)。 */
    need: function (ids) { var r = { pen: false, eraser: false }; (ids || act).forEach(function (id) { var s = STEPS.filter(function (x) { return x.id === id; })[0]; if (!s || !ST[id] || ST[id].done) return; if (sPend(s).length) r.eraser = true; else if ([].concat(s.draw || []).length) r.pen = true; }); return r; },
    /* 这一句画到几成了(0–1):要擦的层按擦掉了多少、要画的层按描到了多少,合起来算。给外面把这句话一个字一个字描实用(用户 2026-12-12:像进度条一样)。 */
    progress: function (id) { var st = ST[id]; if (!st) return 0; if (st.done) return 1; var s = st.s, ps = [];
      if (!st.begun) return 0;
      [].concat(s.erase || []).forEach(function (lid) { var l = L[lid]; if (!l || !l.shown) return; ps.push(l.gone ? 1 : Math.min(1, covered(l, l.rubbed) / RUBNEED)); });
      [].concat(s.draw || []).forEach(function (lid) { var l = L[lid]; if (!l) return; ps.push(l.done ? 1 : !l.shown ? 0 : Math.min(1, covered(l, l.mask) / (l.d.need || NEED))); });
      if (!ps.length) return 0; var t = 0; ps.forEach(function (v) { t += v; }); return Math.min(.97, t / ps.length); },
    pageOf: function (id) { var st = ST[id]; return st && st.done ? pgOf(st.s) : pages.length; },   // 这一句画在第几页;还没画的算眼下这一页
    page: function (i) { i = Math.max(0, Math.min(pages.length, i)); view = i < pages.length ? pages[i] : null; if (o.onSteps) o.onSteps(); dirty = true; return i; },
    setAvail: function (fn) { avail = fn || function () { return true; }; },
    open: function () { if (live) return; live = true; dirty = true; putBack(); loop(); },
    close: function () { if (!live) return; if (turnT) turn(); putBack(); live = false; act = []; view = null; cancelAnimationFrame(raf); },
    reset: function () { start(null); save(); if (live) putBack(); },
    zones: function (on) { showZones = !!on; dirty = true; },
    still: function (f) { var keep = view, c = document.createElement('canvas'); view = f; paint(); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0); view = keep; dirty = true; paint(); return c; },   // 照给定的几层画一张定稿(秋猎图里那张年轻的脸)
    /* 调试:read('s3') 读一句;scrub() 在这句该画的地方来回描;rub() 把这句要擦的那层擦掉;state() 看各层 */
    state: function () { var r = { active: act.slice(), steps: {}, layers: {} }; STEPS.forEach(function (s) { r.steps[s.id] = ST[s.id].done; }); LAYERS.forEach(function (d) { var l = L[d.id]; r.layers[d.id] = (l.shown ? 'shown' : '-') + (l.done ? ' done' : '') + (l.gone ? ' gone' : '') + ' ' + l.cov.toFixed(2); }); return r; },
    scrub: function (zoneOf) { acts().forEach(begin); var ls = zoneOf ? [L[zoneOf]] : targets(), n = 0; strokeOK = true; ls.forEach(function (l) { for (var y = 60; y < H; y += 14) { var px = null; for (var x = 20; x < W; x += 10) { if (l.d.zone(x, y)) { if (px != null) n += stroke(px, y, x, y) ? 1 : 0; px = x; } else px = null; } } }); targets().forEach(check); strokeOK = false; return n; },
    rub: function () { acts().forEach(begin); var ls = pendings(); if (!ls.length) return 'nothing to erase'; var l = ls[ls.length - 1], n = 0, z = function (x, y) { return ls.some(function (k) { return (k.d.rubZone || k.d.zone)(x, y); }); }; for (var y = 60; y < H; y += 12) { var px = null; for (var x = 10; x < W; x += 10) { if (z(x, y)) { if (px != null) n += erase(px, y, x, y); px = x; } else px = null; } } checkErase(); return { n: n, gone: l.gone }; }
  };
  return api;
  }
  window.MP_SKETCH = { mount: mount, STEPS: STEPS };
})();
