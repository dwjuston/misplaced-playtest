/* ===========================================================
   错置 / Misplace — 采样音效层（真实拟音，叠在 sfx.js 合成层之上）
   来源：Antique Books / Antique Typewriter 素材，已裁切归一（audio/sfx/）。
   在 sfx.js 之后加载：本层只覆盖已备好采样的名目，其余照旧走合成。
   任何加载/播放失败静默吞掉，并自动退回合成版，绝不波及玩法。
   =========================================================== */
(function () {
  'use strict';
  if (!window.SFX) return;

  var DIR = 'audio/sfx/';
  var MASTER = 1.8;                    // 采样已按类别归一，这里只做整体贴合合成层的响度
  var AC = null, OUT = null;

  /* 采样表：名目 → 变体文件（多个则轮播，避免连发成噪） */
  var BANK = {
    riffle:   ['17-riffle-a', '17-riffle-b', '17-riffle-c'],      // 17 滚轮翻检
    pageTurn: ['19-pageturn-a', '19-pageturn-b', '19-pageturn-c'], // 19 单页翻面
    unwrap:   ['15-unwrap'],                                       // 15 拆卷宗包
    waxSeal:  ['34-seal'],                                         // 34 火漆落印
    taut:     ['30-taut'],                                         // 30 抵到棋盘边界
    knot:     ['29-knot-a', '29-knot-b', '29-knot-c'],             // 29 绳结过格
    /* 序章：胖像 / 列车裂为棋盘格时的翻面（原为合成）—— 用实录的翻页与点敏堆出卡片感 */
    cardFlip: ['19-pageturn-a', '19-pageturn-b'],
    /* 11 点击可点物体：金属那一支——序章金戒的悬停轻叩 */
    key:      ['29-knot-a', '29-knot-b', '29-knot-c'],   // 打字机键击·轻的三只（去掉 02-nib，那支是重锤“咣”）
    spread:   ['16-spread-a', '16-spread-b', '16-spread-c', '16-spread-d'],   // 16 铺开
    drag:     ['18-drag-a', '18-drag-b'],                          // 18 拖动
    penNib:   ['02-nib'],                                          // 02 落笔顿
    penStroke:['03-stroke'],                                        // 03 笔画拖擦
    land:     ['21-land-a', '21-land-b', '21-land-c'],             // 21 卡片落位
    liftS:    ['22-lift-a', '22-lift-b'],                          // 22 抬起
    tap:      ['20-tap-a', '20-tap-b', '20-tap-c'],                // 20 点触
    wrongS:   ['24-wrong'],                                        // 24 验证不符
    metalTap: ['11-click-metal'],
    hitDown:  ['hit-down'],
    /* 来人(迪·普莱西)门外的动静,用户给的实录(2026-12-14) */
    visitKeys:   ['visit-keys'],                                   // 站在门口时钥匙串晃一下
    visitUnlock: ['visit-unlock'],                                 // 晃钥匙→插进锁→拧开→门开,最后一响在 3.75 秒
    visitDoor:   ['visit-door'],                                   // 开门(他走的时候用)                                         // 序章·打昏后脑的一记重击（真实拟音）
  };
  var GAIN = { riffle: 0.9, pageTurn: 1.0, unwrap: 1.0, waxSeal: 1.0, taut: 0.8, knot: 0.9, cardFlip: 0.85, metalTap: 0.75, penNib: 0.9, penStroke: 0.7,
                land: 0.95, liftS: 0.8, tap: 0.75, wrongS: 1.0, spread: 0.9, drag: 0.7, key: 0.4, hitDown: 1.0,
                visitUnlock: 0.55, visitDoor: 0.8, visitKeys: 1.6 };   /* 这三段不过限幅器:乘上总响度 1.8 和音量后峰值仍低于 1,不削波 */

  function ctx() {
    if (AC) return AC;
    try {
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      AC = new C();
      OUT = AC.createGain(); OUT.gain.value = 1;
      var comp = AC.createDynamicsCompressor();
      comp.threshold.value = -12; comp.knee.value = 20; comp.ratio.value = 4;
      comp.attack.value = 0.004; comp.release.value = 0.14;
      OUT.connect(comp); comp.connect(AC.destination);
    } catch (e) { AC = null; }
    return AC;
  }
  ['pointerdown', 'keydown', 'touchstart', 'click'].forEach(function (ev) {
    window.addEventListener(ev, function () {
      var c = ctx(); if (c && c.state === 'suspended') { try { c.resume(); } catch (e) {} }
    }, true);
  });

  function vol() {
    try { var v = parseInt(localStorage.getItem('missplaced_sfx_volume'), 10);
      if (isNaN(v)) v = 80;
      return Math.max(0, Math.min(1, v / 100)); }
    catch (e) { return 0.8; }
  }

  var buffers = {}, pending = {}, dead = {};
  function load(file) {
    if (buffers[file]) return Promise.resolve(buffers[file]);
    if (dead[file]) return Promise.reject();
    if (pending[file]) return pending[file];
    var c = ctx(); if (!c) return Promise.reject();
    pending[file] = fetch(((window.__resources || {})['sfx_' + file]) || (DIR + file + '.wav'))
      .then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); })
      .then(function (ab) {
        return new Promise(function (res, rej) { c.decodeAudioData(ab, res, rej); });
      })
      .then(function (b) { buffers[file] = b; return b; })
      .catch(function () { dead[file] = 1; throw 0; });
    return pending[file];
  }

  var lastAt = {}, rot = {};
  var FADE = 0.1;                        // 每一句采样首尾各 0.1s 淡入淡出，去揉头尾的咕嗒
  /* 返回 false = 本层肯定发不出声（无此名目、无 AudioContext、或该名目的文件已知取不到） */
  function play(name, opts) {
    opts = opts || {};
    var list = BANK[name]; if (!list) return false;
    if (!ctx()) return false;
    if (list.every(function (f) { return dead[f]; })) return false;
    var now = Date.now();
    if (now - (lastAt[name] || 0) < (opts.hold || 40)) return true;   // 重触发抑制：连发不叠成噪
    lastAt[name] = now;
    var pool = list.filter(function (f) { return !dead[f]; });
    var i = rot[name] = ((rot[name] == null ? -1 : rot[name]) + 1) % pool.length;   // 变体轮播
    var file = pool[pool.length > 1 ? (Math.random() < 0.7 ? i : (i + 1) % pool.length) : 0];
    load(file).then(function (buf) {
      var c = AC; if (!c) return;
      var mv = vol(); if (mv <= 0) return;
      var src = c.createBufferSource(); src.buffer = buf;
      var rate = opts.rate || 1;
      if (opts.rate) src.playbackRate.value = rate;
      var peak = Math.max(0.0001, (GAIN[name] || 1) * (opts.gain || 1) * mv * MASTER);
      var dur = buf.duration / rate;
      var fade = opts.raw ? 0.01 : Math.min(FADE, dur / 3);
      var t0 = c.currentTime;
      var g = c.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(peak, t0 + fade);
      g.gain.setValueAtTime(peak, t0 + Math.max(fade, dur - fade));
      g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
      src.connect(g);
      var last = g;
      if (c.createStereoPanner && opts.pan != null) {
        var p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, +opts.pan || 0));
        last.connect(p); last = p;
      }
      last.connect(opts.raw ? c.destination : (OUT || c.destination));   // raw:不过限幅器,原样出声(来人那三段实录)
      src.start(t0); src.stop(t0 + dur + 0.02);
    }).catch(function () {
      lastAt[name] = 0;                       // 本次没响，不占着节流窗口
    });
    return true;
  }

  /* 只走采样：合成兜底已整体关掉（文件取不到就静默） */
  function wrap(name, opts) { play(name, opts); }

  window.SFX.riffle   = function (pan) { wrap('riffle',   { pan: pan, hold: 55 }, [pan]); };
  window.SFX.pageTurn = function (pan) { wrap('pageTurn', { pan: pan, hold: 70 }, [pan]); };
  window.SFX.unwrap   = function ()    { wrap('unwrap',   { hold: 200 }); };
  window.SFX.waxSeal  = function ()    { wrap('waxSeal',  { hold: 400 }); };
  window.SFX.taut     = function ()    { wrap('taut',     { hold: 260 }); };
  /* 地图手卷：拖动中的摩擦走 18-drag，摄到底的一声走 16-spread */
  window.SFX.drag     = function (pan) { wrap('drag',   { pan: pan, rate: 0.96 + Math.random() * 0.08, hold: 90 }); };
  window.SFX.spread   = function ()    { wrap('spread', { rate: 0.98 + Math.random() * 0.05, hold: 300 }); };
  /* 落位 / 抬起 / 点触 / 验证不符：全场最高频的四条触感音，走实录 */
  window.SFX.drop = function (pan) {
    wrap('land', { pan: pan, rate: 0.97 + Math.random() * 0.07, hold: 45 });
  };
  window.SFX.lift = function (pan) {
    wrap('liftS', { pan: pan, rate: 0.98 + Math.random() * 0.06, hold: 45 });
  };
  window.SFX.pickup = function (kind, pan) {
    // 三类取放用同一支点触，只差音高：站牌最低、事件中、经手人最亮
    var r = kind === 'head' ? 1.12 : (kind === 'event' ? 1.0 : 0.9);
    wrap('tap', { pan: pan, rate: r * (0.98 + Math.random() * 0.05), hold: 40 });
  };
  window.SFX.wrong = function () { wrap('wrongS', { hold: 300 }); };
  /* 逐字出字：打字机键击四变体轮播，提速变轻，每下音高微动 */
  window.SFX.typeKey = function (pan) {
    wrap('key', { pan: pan, rate: 1.55 + Math.random() * 0.25, gain: 0.8, hold: 22 });
  };
  /* 打昏的一记重击：用真实拟音 hit-down。gain 调到与开场火车鸣笛相当的响度
     （两者原始平均响度接近，鸣笛输出≈原始×0.95；此处总增益 1.8×0.55≈0.99 与之匹配） */
  window.SFX.thud = function () {
    wrap('hitDown', { gain: 0.55, hold: 400 });
  };
  /* 加笔标记：点触（纸板轻叩）+ 一道短拖擦——不再用键击，免得听着像挨了一拳 */
  window.SFX.penMark = function (pan) {
    wrap('tap', { pan: pan, rate: 1.18 + Math.random() * 0.08, gain: 0.9, hold: 80 });
    setTimeout(function () { wrap('penStroke', { pan: pan, rate: 1.02, gain: 0.85, hold: 0 }); }, 70);
  };
  /* 金戒悬停：实录金属轻叩，每次音高微动，连续扫过不至于机械 */
  window.SFX.metalTap = function (pan) {
    wrap('metalTap', { pan: pan, rate: 0.97 + Math.random() * 0.08, hold: 220 });
  };
  /* 绳结过格：音高按已走格数极缓上行（越走越深），四段/每卷各自复位
     heavy = 收笔那一格：同一绳结声加重拉紧，后面再跽一层低音结实 */
  window.SFX.knot = function (i, n, heavy) {
    var k = n ? Math.min(1, (i || 0) / n) : 0;
    wrap('knot', { rate: 1 + k * 0.16, gain: heavy ? 1.6 : 1, hold: heavy ? 0 : 45 });
    if (heavy) setTimeout(function () {
      wrap('knot', { rate: 0.72, gain: 1.25, hold: 0 });
    }, 72);
  };
  /* 胖像 / 列车翻成卡格：同一翻页音轮播，音高随序号微降，一排翻过去像多米诺而不是齐步 */
  window.SFX.flip = function (i, n, pan) {
    var k = n ? Math.min(1, (i || 0) / n) : 0;
    wrap('cardFlip', { rate: 1.12 - k * 0.14, pan: pan, hold: 30 });
  };

  /* 先去掉全部合成音：上面没有采样支持的名目一律置为空操作（调用方不用改） */
  /* 同一交互在归档卷与沙盘里曾落在不同键名上（roll/lever/seal 对 drag/spread/waxSeal），
     实录化后前一组被下面的静音扫过 → 先别名到同一支实录，两边反馈一致 */
  window.SFX.roll  = function (pan) { window.SFX.drag(pan); };
  window.SFX.lever = function ()    { window.SFX.spread(); };
  window.SFX.seal  = function ()    { window.SFX.waxSeal(); };
  window.SFX.miss  = function (pan) { wrap('tap',    { pan: pan, rate: 0.68, gain: 0.7, hold: 60 }); };
  window.SFX.paper = function (pan) { wrap('riffle', { pan: pan, rate: 1.12, gain: 0.5, hold: 40 }); };

  /* 来人:钥匙声是最后期限——返回「几秒后门开」,visit.js 照这个数进门;这段实录自带开门那一响 */
  window.SFX.keyTurn = function () { wrap('visitUnlock', { raw: true, hold: 500 }); return 3.8; };   // 原样播:不降采样、不转单声道、不偏声道、不过限幅器(用户 2026-12-14:加进游戏后变糊了)
  window.SFX.keyTurn.withDoor = true;
  window.SFX.keyJangle = function () { wrap('visitKeys', { raw: true, hold: 300 }); };
  window.SFX.door = function () { wrap('visitDoor', { raw: true, hold: 300 }); };

  var SAMPLED = { keyTurn:1, keyJangle:1, door:1, step:1,   /* step 没有实录,留着合成的那一声,否则门外的脚步完全无声 */
                  riffle:1, pageTurn:1, unwrap:1, waxSeal:1, taut:1, knot:1, flip:1,
                  metalTap:1, penMark:1, drop:1, lift:1, pickup:1, wrong:1, drag:1, spread:1, thud:1, typeKey:1,
                  roll:1, lever:1, seal:1, miss:1, paper:1 };
  Object.keys(window.SFX).forEach(function (k) {
    if (typeof window.SFX[k] === 'function' && !SAMPLED[k]) window.SFX[k] = function () {};
  });

  /* 预热：进场后空闲时把各段读进来，避免首次触发时才去取 */
  setTimeout(function () {
    Object.keys(BANK).forEach(function (k) { BANK[k].forEach(function (f) { load(f).catch(function () {}); }); });
  }, 1200);

  /* 贴进空里的黄签化成字时的手写声(用户 2026-12-17:「所有贴黄入空的音效都换成手写的声音,素材里有的,
     注意区分每一处的手写音效。两个相邻空的音效不能一致」)。素材是 audio/sfx/pen-write.mp3,约十四秒连续写字声,
     按空格序号从八个不同起点各切一小段,顺带给每一处一点笔压(播放速率)上的出入;相邻两个空取的段一定不同。 */
  var PW_SEGS = [0.2, 2.1, 4.0, 5.9, 7.7, 9.6, 11.5, 12.9], _pwT = null, _pwLast = -1;
  window.SFX.inkWrite = function (n) {
    var a = document.getElementById('penWrite'); if (!a) { try { window.SFX.penMark(); } catch (e) {} return; }
    var i = ((Math.max(1, n | 0) - 1) % PW_SEGS.length + PW_SEGS.length) % PW_SEGS.length;
    if (i === _pwLast) i = (i + 3) % PW_SEGS.length;                       // 真撞上了(空格不按号码顺序化字)再错开
    _pwLast = i;
    var v = 80; try { v = parseInt(localStorage.getItem('missplaced_sfx_volume'), 10); if (isNaN(v)) v = 80; } catch (e) {}
    clearTimeout(_pwT);
    try {
      a.preservesPitch = false; a.mozPreservesPitch = false; a.webkitPreservesPitch = false;
      a.playbackRate = 0.94 + ((n * 37) % 9) / 56;                         // 0.94~1.10,每一处的笔压不同
      a.volume = Math.max(0, Math.min(1, v / 100)) * 0.85;
      a.currentTime = PW_SEGS[i];
      var p = a.play(); if (p && p.catch) p.catch(function () {});
    } catch (e) { return; }
    _pwT = setTimeout(function () {                                        // 写完一个词就收笔:淡出,不是硬切
      var from = a.volume, t0 = performance.now();
      (function f() { var k = Math.min(1, (performance.now() - t0) / 160); try { a.volume = from * (1 - k); } catch (e) {} if (k < 1) requestAnimationFrame(f); else { try { a.pause(); } catch (e) {} } })();
    }, 430 + (n % 3) * 70);
  };
})();
