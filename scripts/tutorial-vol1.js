/* ===========================================================
   错置 / Misplace — 卷一　新手引导
   两段：
   ① 电影式入场（原有）：桌面清空 → 三区(卷宗包/阅读区/验证区)依次居中亮相→落位。
   ② 分步教学（新）：事件驱动、强制逐步——聚光高亮当前**相关区域**(可多个) + 一句提示，
      玩家做出对应动作才进下一步。覆盖：拆封→翻检点选→归格→互换→取回→摆正一笔画完成。
      归格/互换/摆正等步同时涉及「暂存区 + 验证格」，故用多个 .ttx-ring 边框圈同时高亮两区（不压暗背景）。
   非侵入：仅由引擎 window.__mpTut(name,data) 驱动；引擎无此模块时钩子为空操作。
   调试：url 加 ?tutdemo 强制重放。
   =========================================================== */
(function () {
  'use strict';
  var SEEN_KEY = 'missplaced_tutorial_v1_seen';
  var canvas = document.getElementById('canvas');
  if (!canvas) return;
  if (window.MP_ACTIVE_CASE !== 1) return;   // 新手引导仅宗一卷一;跳到他宗(调试跳宗/选宗)一律不触发、不重放

  var force = /[?&]tutdemo\b/.test(location.search);
  var seen = false; try { seen = localStorage.getItem(SEEN_KEY) === '1'; } catch (e) {}

  var CX = 960, CY = 540;
  var BEATS = [
    { sel: '#bundleWrap', cap: MP.t('tut.bundle') },
    { sel: '#readerWrap', cap: MP.t('tut.reader') },
    { sel: '#boardWrap',  cap: MP.t('tut.board') }
  ];
  var HIDE_SELS = ['#bundleWrap', '#stageWrap', '#readerWrap', '#boardWrap'];

  var active = false, root = null, capEl = null, hidden = [];

  function injectCSS() {
    if (document.getElementById('ttx-css')) return;
    var s = document.createElement('style'); s.id = 'ttx-css';
    s.textContent =
      '.ttx-block{position:absolute;inset:0;z-index:240;pointer-events:auto;cursor:url("assets/cursor-idle.png") 8 6,default;}' +
      '.ttx-cap{position:absolute;left:0;right:0;top:0;z-index:250;' +
        'text-align:center;pointer-events:none;opacity:0;transition:opacity .45s ease;' +
        'font-family:var(--fam-ui);font-weight:700;' +
        'font-size:52px;letter-spacing:14px;text-indent:14px;color:#f6ecd0;' +
        'text-shadow:0 4px 24px rgba(0,0,0,.82),0 2px 6px rgba(0,0,0,.72);}' +
      '.ttx-cap.on{opacity:1;}' +
      '.ttx-anim{will-change:transform;}' +
      '.ttx-playing .zone-hint{opacity:0 !important;transition:none !important;}' +
      /* —— 分步教学 —— */
      '#ttx-steps{position:absolute;inset:0;z-index:242;pointer-events:none;}' +
      '.ttx-ring{position:absolute;border-radius:12px;pointer-events:none;opacity:0;' +
        'box-shadow:0 0 0 2px rgba(246,207,148,.9),0 0 22px 6px rgba(246,207,148,.5) inset;' +
        'transition:left .4s ease,top .4s ease,width .4s ease,height .4s ease,opacity .3s ease;}' +
      '.ttx-ring.on{opacity:1;animation:ttxPulse 1.8s ease-in-out infinite;}' +
      '@keyframes ttxPulse{0%,100%{box-shadow:0 0 0 2px rgba(246,207,148,.9),0 0 18px 4px rgba(246,207,148,.4) inset;}50%{box-shadow:0 0 0 3px rgba(246,207,148,1),0 0 30px 10px rgba(246,207,148,.65) inset;}}' +
      '.ttx-tip{position:absolute;z-index:250;width:max-content;max-width:680px;transform:translate(-50%,0) translateY(6px);pointer-events:none;opacity:0;' +
        'transition:opacity .3s ease, transform .3s cubic-bezier(.32,.86,.28,1);' +
        'padding:15px 28px 13px;text-align:center;border-radius:11px;' +
        'background:linear-gradient(180deg,#fdf6e4,#ecdcbb);color:#3a2417;border:2px solid rgba(58,44,29,.55);' +
        'box-shadow:0 16px 34px rgba(5,5,13,.42), inset 0 0 0 1px rgba(255,248,228,.6), inset 0 0 24px rgba(147,50,31,.05);' +
        'font-family:var(--fam-ui);font-weight:700;font-size:25px;letter-spacing:1.5px;line-height:1.45;text-shadow:0 1px 0 rgba(255,250,238,.5);}' +
      '.ttx-tip.on{opacity:1;transform:translate(-50%,0) translateY(0);}' +
      /* 指向高亮区的小箭头（tip 在区下→朝上；在区上→朝下），描边接卡片边框 */
      '.ttx-tip::after{content:"";position:absolute;left:var(--arrow-x,50%);transform:translateX(-50%);border:10px solid transparent;}' +
      '.ttx-tip.tip-below::after{bottom:100%;border-bottom-color:#fdf6e4;filter:drop-shadow(0 -1.5px 0 rgba(58,44,29,.55));}' +
      '.ttx-tip.tip-above::after{top:100%;border-top-color:#ecdcbb;filter:drop-shadow(0 1.5px 0 rgba(58,44,29,.55));}' +
      '.ttx-tip .ttx-msg{display:block;}' +
      /* 说明与「跳过」之间一道发丝分隔线 */
      '.ttx-tip .ttx-act{margin-top:9px;font-size:15px;font-weight:400;letter-spacing:2px;text-shadow:none;}' +
      '.ttx-tip .ttx-skip{color:#8a6b3f;pointer-events:auto;cursor:url("assets/cursor-point.png") 14 4,pointer;transition:color .15s ease;}' +
      '.ttx-tip .ttx-skip:hover{color:#a5391f;text-decoration:underline;}' +
      '.ttx-tip .ttx-sep{color:rgba(58,44,29,.32);margin:0 12px;}' +
      /* —— 最终核对：整个气泡即红色按钮 —— */
      '.ttx-tip.ttx-asbtn{background:linear-gradient(180deg,#9a3320,#7a2416);border-color:rgba(58,29,20,.62);color:#fdf6e4;' +
        'pointer-events:auto;cursor:url("assets/cursor-point.png") 14 4,pointer;' +
        'box-shadow:0 10px 26px rgba(90,20,10,.5), inset 0 1px 0 rgba(255,220,200,.35);' +
        'animation:ttxBtnBounce 1.4s ease-in-out infinite;}' +   /* 整个气泡上下轻微跳动 */
      '.ttx-tip.ttx-asbtn:hover{filter:brightness(1.1);}' +
      '.ttx-tip.ttx-asbtn .ttx-msg{font-size:28px;letter-spacing:6px;text-indent:6px;text-shadow:0 1px 3px rgba(0,0,0,.42);}' +
      /* 跳动保留 translate(-50%) 水平居中，避免动画覆盖定位 transform */
      '@keyframes ttxBtnBounce{0%,100%{transform:translate(-50%,0);}50%{transform:translate(-50%,-3px);}}' +
      '.ttx-tip.ttx-asbtn .ttx-act{margin-top:6px;}' +
      '.ttx-tip.ttx-asbtn .ttx-skip{color:rgba(253,246,228,.72);}' +
      '.ttx-tip.ttx-asbtn .ttx-skip:hover{color:#fff;}' +
      '.ttx-tip.ttx-asbtn.tip-below::after{border-bottom-color:#9a3320;}' +
      '.ttx-tip.ttx-asbtn.tip-above::after{border-top-color:#7a2416;}' +
      /* —— 验证出错提示：气泡描边偏警示色 —— */
      '.ttx-tip.ttx-warn{border-color:rgba(150,40,30,.72);box-shadow:0 16px 34px rgba(5,5,13,.42), inset 0 0 0 1px rgba(255,224,214,.6), 0 0 0 2px rgba(150,40,30,.16);}' +
      '.ttx-tip.ttx-warn .ttx-msg{color:#8a2b1a;}' +
      /* —— 一笔画子引导：格子上的半透明圆圈聚光 —— */
      '.ttx-spot{position:absolute;border-radius:50%;pointer-events:none;opacity:0;' +
        'background:radial-gradient(circle,rgba(246,207,148,.30),rgba(246,207,148,.10) 68%,transparent 100%);' +
        'box-shadow:0 0 0 3px rgba(246,207,148,.95),0 0 26px 8px rgba(246,207,148,.55);' +
        'transition:left .32s ease,top .32s ease,width .32s ease,height .32s ease,opacity .3s ease;}' +
      '.ttx-spot.on{opacity:1;animation:ttxSpotPulse 1.5s ease-in-out infinite;}' +
      '@keyframes ttxSpotPulse{0%,100%{box-shadow:0 0 0 3px rgba(246,207,148,.9),0 0 20px 6px rgba(246,207,148,.45);}50%{box-shadow:0 0 0 4px rgba(246,207,148,1),0 0 34px 12px rgba(246,207,148,.72);}}';
    document.head.appendChild(s);
  }

  function rectInCanvas(el) {
    var c = canvas.getBoundingClientRect(), s = c.width / 1920 || 1, r = el.getBoundingClientRect();
    return { x: (r.left - c.left) / s, y: (r.top - c.top) / s, w: r.width / s, h: r.height / s };
  }
  function homeDelta(el) {
    var R = rectInCanvas(el);
    return { dx: CX - (R.x + R.w / 2), dy: CY - (R.y + R.h / 2) };
  }
  function baseScale(el) {
    var m = getComputedStyle(el).transform, s = 1;
    if (m && m.indexOf('matrix') === 0) { s = parseFloat(m.slice(7).split(',')[0]); }
    return (s && isFinite(s)) ? s : 1;
  }
  function setT(el, x, y, dur, sc) {
    el.style.transition = dur ? ('transform ' + dur + 's cubic-bezier(.32,.86,.28,1)') : 'none';
    el.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px) scale(' + (sc || 1) + ')';
  }
  function wait(ms, fn) { setTimeout(fn, ms); }

  var CAP_H = 64, CAP_GAP = 32, CAP_M = 14;
  function placeCap(el) {
    var R = rectInCanvas(el);
    var below = R.y + R.h + CAP_GAP, above = R.y - CAP_GAP - CAP_H, top;
    if (below + CAP_H <= 1080 - CAP_M) top = below;
    else if (above >= CAP_M) top = above;
    else top = 1080 - CAP_H - CAP_M;
    capEl.style.top = Math.round(top) + 'px';
  }

  function build() {
    injectCSS();
    root = document.createElement('div'); root.style.cssText = 'position:absolute;inset:0;z-index:240;pointer-events:none;';
    var block = document.createElement('div'); block.className = 'ttx-block'; root.appendChild(block);
    capEl = document.createElement('div'); capEl.className = 'ttx-cap'; root.appendChild(capEl);
    canvas.appendChild(root);
  }

  function hideAll() {
    hidden = [];
    HIDE_SELS.forEach(function (sq) {
      var e = document.querySelector(sq);
      if (e) { e.classList.add('ttx-anim'); e.style.opacity = '0'; e.style.pointerEvents = 'none'; hidden.push(e); }
    });
  }
  function restoreHidden() {
    hidden.forEach(function (e) { e.style.opacity = ''; e.style.pointerEvents = ''; e.style.transform = ''; e.style.transition = ''; e.style.zIndex = ''; e.classList.remove('ttx-anim'); });
    hidden = [];
  }

  function playZone(i, done) {
    var b = BEATS[i], el = document.querySelector(b.sel);
    if (!el) { done(); return; }
    var d = homeDelta(el);
    var bs = baseScale(el);
    var z0 = el.style.zIndex; el.style.zIndex = 60;
    setT(el, d.dx, d.dy, 0, bs);
    void el.offsetWidth;
    el.style.opacity = '1';
    wait(380, function () {
      setT(el, d.dx, 0, 0.66, bs);
      wait(780, function () {
        if (!capEl) { done(); return; }   // 幕已被撤(切页/重开引导)：遗留回调直接收尾，不再访问已置空的 capEl
        placeCap(el);
        capEl.textContent = b.cap; capEl.classList.add('on');
        wait(1000, function () {
          if (!capEl) { done(); return; }
          capEl.classList.remove('on');
          setT(el, 0, 0, 0.72, bs);
          wait(800, function () { el.style.zIndex = z0; el.style.transition = ''; done(); });
        });
      });
    });
  }

  function playAll(i) { if (i >= BEATS.length) { playDossierTab(introDone); return; } playZone(i, function () { playAll(i + 1); }); }
  /* ③ 卷宗包/阅读区/验证区之后，呼出「事件簿」探头牌(只探头、不展开)：探头→停留→自动复位。介绍玩家封缄后文书去向。
     宗一改版:案卷总览已由事件簿承接,故这里介绍「事件簿」。事件簿缺席时回退到旧案卷总览。 */
  function playDossierTab(done) {
    var EB = window.EventBook;
    if (EB && typeof EB.peek === 'function') {
      try { EB.peek(); } catch (e) {}                                         // 呼出事件簿探头牌(不展开表格)
      wait(640, function () {
        wait(1200, function () {
          try { EB.unpeek && EB.unpeek(); } catch (e) {}                      // 自动复位：收回探头牌
          wait(720, done);
        });
      });
      return;
    }
    if (!window.DossierDock || typeof DossierDock.peek !== 'function') { done(); return; }   // 回退:旧案卷总览
    var span = document.querySelector('.dd-peekbar span');
    if (span) { span.style.transition = 'none'; span.style.opacity = '0'; }
    try { DossierDock.peek(); } catch (e) {}
    wait(640, function () {
      if (span) { span.style.transition = 'opacity .5s ease'; span.style.opacity = '1'; }
      wait(1200, function () {
        if (span) { span.style.opacity = ''; span.style.transition = ''; }
        try { if (DossierDock.close) DossierDock.close(); } catch (e) {}
        wait(720, done);
      });
    });
  }

  function start() {
    if (active) return; active = true;
    build(); hideAll();
    wait(260, function () { playAll(0); });
  }

  function introDone() {
    restoreHidden();
    if (root && root.parentNode) root.parentNode.removeChild(root);
    root = capEl = null;
    beginSteps();
  }

  /* ===================== 分步教学 ===================== */
  // regions：本步「相关且需保持可用」的区域(可多个)，一起高亮、都不压暗。
  var STEPS = [
    { regions: ['#bundleWrap'],               cap: 'tut.s1', on: 'open' },
    { regions: ['#stageWrap'],                cap: 'tut.s2', on: 'pick' },
    { regions: ['#readerWrap'],               cap: 'tut.read', on: 'read' },     // 点阅读区展开的文件卡 → 进大字版
    { regions: ['.read-board'],               cap: 'tut.ink',  on: 'ink' },      // 大字版内长按拖拽勾画(非阻塞：没画就返回也放行，见 __mpTut 的 readclose 处理)
    { regions: ['#readerWrap', '#boardWrap'], cap: 'tut.readback', on: 'readclose' },   // 再点文件卡/点棋盘外空白 → 回棋盘
    { regions: ['#boardWrap'],                cap: 'tut.s3', on: 'hover', hold: 800 },   // 悬停序号格看必达文件名；触发后停留一会儿，让玩家看清气泡再进下一步
    { regions: ['#stageWrap', '#boardWrap'],  cap: 'tut.s3b', on: 'archive', skipIfFull: true },   // 放入序号格；若已提前放满则跳过(否则无空格可放会卡住)
    { regions: ['#boardWrap', '#stageWrap'],  cap: 'tut.retrieve', on: 'retrieve' },   // 取回：点已填格 → 点暂存区(玩家若提前用过取回则由 retrievedEarly 跳过)
    { regions: ['#stageWrap', '#boardWrap'],  cap: 'tut.s5b', on: 'stroke', skipIfFull: true },     // 全部放满(全满→stroke)；若棋盘仍满则一并跳过，避免卡住
    { regions: ['#stageWrap', '#boardWrap'],  cap: 'tut.verifyBtn', on: 'seal', freeHints: true, verify: true }   // verify 步渲染「最终核对」按钮(tut.verifyBtn)，cap 仅占位
  ];
  // 一笔画子引导（点「最终核对」后）：主用 startStrokeLoop —— 圆圈聚光沿完整路径从①循环挪到②。
  // 下面 SUBSTEPS 仅作兜底：当 __mpStrokeCells 取不到完整路径时，退回这套反应式三步（①→相邻格→②，中途松手回第一步）。
  var SUBSTEPS = [
    { cell: 'start', cap: 'tut.v1', on: 'strokebegin' },   // 圆圈在① —— 长按起点起笔
    { cell: 'next',  cap: 'tut.v2', on: 'strokestep' },    // 圆圈在①上方相邻格 —— 保持长按向相邻格滑
    { cell: 'end',   cap: 'tut.v3', on: 'seal' }           // 圆圈在② —— 填满所有格、落在终点
  ];
  var stepRoot = null, tipEl = null, ringEls = [], stepIdx = -1;
  var spotEl = null, subIdx = -1, verifyMode = false, verifyStep = null;
  var loopTimer = 0, loopPath = null, loopIdx = 0;   // 一笔画聚光循环：沿完整路径①→②挪动，到②消失再从①重来
  var verifyErr = false;   // 一笔画验证出错·纠错态：改正错格后需重启一笔画子引导
  var retrievedEarly = false;   // 玩家在「取回」提示出现前就已用过取回按钮 → 到达该步时不再展示

  function buildSteps() {
    injectCSS();
    stepRoot = document.createElement('div'); stepRoot.id = 'ttx-steps';
    tipEl = document.createElement('div'); tipEl.className = 'ttx-tip';
    stepRoot.appendChild(tipEl);                 // 不再压暗：只留高亮环 + 提示
    canvas.appendChild(stepRoot);
  }

  var PAD = 8;
  function ensureRings(n) {
    while (ringEls.length < n) { var d = document.createElement('div'); d.className = 'ttx-ring'; stepRoot.appendChild(d); ringEls.push(d); }
    for (var i = 0; i < ringEls.length; i++) ringEls[i].style.display = i < n ? 'block' : 'none';
  }

  function positionStep(step) {
    var rects = step.regions.map(function (sq) { var e = document.querySelector(sq); return e ? rectInCanvas(e) : null; }).filter(Boolean);
    if (!rects.length) return;
    // 每个区一枚高亮环（不压暗）
    ensureRings(rects.length);
    rects.forEach(function (r, i) {
      var ring = ringEls[i];
      ring.style.left = Math.round(r.x - PAD) + 'px';
      ring.style.top = Math.round(r.y - PAD) + 'px';
      ring.style.width = Math.round(r.w + PAD * 2) + 'px';
      ring.style.height = Math.round(r.h + PAD * 2) + 'px';
    });
    // 提示气泡：放在「主区」(最后一个，通常是验证格/棋盘)附近的空位
    var main = rects[rects.length - 1];
    var GAP = 26, M = 16, regionCx = main.x + main.w / 2;
    // 按气泡实际尺寸钳制，尽量对正区中心又不出屏（原固定 300 钳制会把左上角卷宗包的气泡推偏）
    var tipW = tipEl.offsetWidth || 300, tipH = tipEl.offsetHeight || 100, half = tipW / 2;
    var cx = Math.max(M + half, Math.min(1920 - M - half, regionCx));
    var below = main.y + main.h + GAP;
    var placeBelow = (below + tipH + M <= 1080);
    var top = placeBelow ? below : Math.max(M, main.y - GAP - tipH);
    tipEl.classList.toggle('tip-below', placeBelow);   // tip 在区下方 → 箭头朝上指向区
    tipEl.classList.toggle('tip-above', !placeBelow);  // tip 在区上方 → 箭头朝下
    tipEl.style.left = Math.round(cx) + 'px';
    tipEl.style.top = Math.round(top) + 'px';
    // 箭头对准区中心（即使气泡被钳制偏移）
    var arrowX = Math.max(14, Math.min(tipW - 14, regionCx - (cx - half)));
    tipEl.style.setProperty('--arrow-x', Math.round(arrowX) + 'px');
  }

  // 提示气泡正文 + 「跳过引导」链接（点它不直接跳，先要二次确认，防误触）
  function renderStepTip(step) {
    if (step.verify) {   // 最终核对：整个气泡即红色按钮，点它进入一笔画子引导
      tipEl.classList.add('ttx-asbtn');
      tipEl.innerHTML = '<div class="ttx-msg">' + MP.t('tut.verifyBtn') + '</div>' +
        '<div class="ttx-act"><span class="ttx-skip">' + MP.t('tut.skip') + '</span></div>';
      tipEl.onclick = function () { enterVerify(step); };
      tipEl.querySelector('.ttx-skip').addEventListener('click', function (e) { e.stopPropagation(); renderSkipConfirm(step); });
      positionStep(step);
      // 棋盘摆满 → 聚光从棋盘移到「最终核对」按钮上，明确指引玩家点它开启核对（不再高亮棋盘）
      ensureRings(1);
      var br = rectInCanvas(tipEl), rg = ringEls[0];
      rg.style.display = '';
      rg.style.left = Math.round(br.x - PAD) + 'px';
      rg.style.top = Math.round(br.y - PAD) + 'px';
      rg.style.width = Math.round(br.w + PAD * 2) + 'px';
      rg.style.height = Math.round(br.h + PAD * 2) + 'px';
      for (var k = 1; k < ringEls.length; k++) ringEls[k].style.display = 'none';
      return;
    }
    tipEl.classList.remove('ttx-asbtn'); tipEl.onclick = null;
    tipEl.innerHTML = '<div class="ttx-msg">' + MP.t(step.cap) + '</div>' +
      '<div class="ttx-act"><span class="ttx-skip">' + MP.t('tut.skip') + '</span></div>';
    tipEl.querySelector('.ttx-skip').addEventListener('click', function (e) { e.stopPropagation(); renderSkipConfirm(step); });
    positionStep(step);   // 内容定了再按真实尺寸对齐
  }
  // 二次确认：确定跳过 → 结束整段；继续引导 → 回到本步提示
  function renderSkipConfirm(step) {
    tipEl.classList.remove('ttx-asbtn'); tipEl.onclick = null;   // 二次确认恢复普通气泡（非红按钮）
    tipEl.innerHTML = '<div class="ttx-msg">' + MP.t('tut.skipConfirm') + '</div>' +
      '<div class="ttx-act"><span class="ttx-skip ttx-yes">' + MP.t('tut.skipYes') + '</span>' +
      '<span class="ttx-sep">·</span>' +
      '<span class="ttx-skip ttx-no">' + MP.t('tut.skipNo') + '</span></div>';
    tipEl.querySelector('.ttx-yes').addEventListener('click', function (e) { e.stopPropagation(); finishSteps(); });
    tipEl.querySelector('.ttx-no').addEventListener('click', function (e) { e.stopPropagation(); renderStepTip(step); });
    positionStep(step);
  }

  /* ===================== 一笔画子引导（点「最终核对」后） ===================== */
  function cellRect(id) {
    if (!id) return null;
    var el = document.querySelector('#boardWrap [data-node="' + id + '"]');
    return el ? rectInCanvas(el) : null;
  }
  function ensureSpot() {
    if (!spotEl) { spotEl = document.createElement('div'); spotEl.className = 'ttx-spot'; stepRoot.appendChild(spotEl); }
    return spotEl;
  }
  // 子引导气泡：始终钉在整块棋盘的上/下空当（绝不压住格子与一笔画路径），箭头只斜指当前高亮格
  function positionTipAtRect(aim) {
    var b = document.querySelector('#boardWrap');
    var main = b ? rectInCanvas(b) : { x: 960, y: 300, w: 0, h: 600 };
    var GAP = 22, M = 16;
    var regionCx = main.x + main.w / 2;
    var tipW = tipEl.offsetWidth || 300, tipH = tipEl.offsetHeight || 100, half = tipW / 2;
    var cx = Math.max(M + half, Math.min(1920 - M - half, regionCx));
    var below = main.y + main.h + GAP;
    var placeBelow = (below + tipH + M <= 1080);   // 棋盘很高，通常放到棋盘上方空当
    var top = placeBelow ? below : Math.max(M, main.y - GAP - tipH);
    tipEl.classList.toggle('tip-below', placeBelow);
    tipEl.classList.toggle('tip-above', !placeBelow);
    tipEl.style.left = Math.round(cx) + 'px';
    tipEl.style.top = Math.round(top) + 'px';
    var aimX = aim ? (aim.x + aim.w / 2) : regionCx;   // 箭头指向当前高亮格
    var arrowX = Math.max(14, Math.min(tipW - 14, aimX - (cx - half)));
    tipEl.style.setProperty('--arrow-x', Math.round(arrowX) + 'px');
  }
  function showSub(i, capKey, cellOverride) {   // capKey：可覆盖文案；cellOverride：把圈移到指定格(如出错格)
    subIdx = i;
    var sub = SUBSTEPS[i];
    var cells = (typeof window.__mpStrokeCells === 'function') ? window.__mpStrokeCells() : null;
    var r = cellOverride ? cellRect(cellOverride) : cellRect(cells ? cells[sub.cell] : null);
    var sp = ensureSpot();
    if (r) {
      var d = Math.max(r.w, r.h) + 22;
      sp.style.left = Math.round(r.x + r.w / 2 - d / 2) + 'px';
      sp.style.top = Math.round(r.y + r.h / 2 - d / 2) + 'px';
      sp.style.width = Math.round(d) + 'px';
      sp.style.height = Math.round(d) + 'px';
      sp.classList.add('on');
    } else { sp.classList.remove('on'); }
    tipEl.classList.toggle('ttx-warn', !!capKey);   // 出错提示：气泡描边偏警示色
    tipEl.innerHTML = '<div class="ttx-msg">' + MP.t(capKey || sub.cap) + '</div>' +
      '<div class="ttx-act"><span class="ttx-skip">' + MP.t('tut.skip') + '</span></div>';
    tipEl.querySelector('.ttx-skip').addEventListener('click', function (e) { e.stopPropagation(); subSkipConfirm(r); });
    positionTipAtRect(r);
    tipEl.classList.add('on');
  }
  function subSkipConfirm(r) {
    tipEl.classList.remove('ttx-warn');
    if (spotEl) spotEl.classList.remove('on');
    tipEl.innerHTML = '<div class="ttx-msg">' + MP.t('tut.skipConfirm') + '</div>' +
      '<div class="ttx-act"><span class="ttx-skip ttx-yes">' + MP.t('tut.skipYes') + '</span>' +
      '<span class="ttx-sep">·</span>' +
      '<span class="ttx-skip ttx-no">' + MP.t('tut.skipNo') + '</span></div>';
    tipEl.querySelector('.ttx-yes').addEventListener('click', function (e) { e.stopPropagation(); finishSteps(); });
    tipEl.querySelector('.ttx-no').addEventListener('click', function (e) { e.stopPropagation(); showSub(subIdx); });
    positionTipAtRect(r);
  }
  // 聚光循环：沿完整连线路径 ①→②挪动，到②消失一拍，再从①重来（不等待/不跟随玩家）
  function moveSpotTo(id, instant) {
    var r = cellRect(id), sp = ensureSpot();
    if (!r) { sp.classList.remove('on'); return; }
    var d = Math.max(r.w, r.h) + 22;
    if (instant) sp.style.transition = 'none';   // 瞬移落位：不让肉眼看到从②滑回①
    sp.style.left = Math.round(r.x + r.w / 2 - d / 2) + 'px';
    sp.style.top = Math.round(r.y + r.h / 2 - d / 2) + 'px';
    sp.style.width = Math.round(d) + 'px';
    sp.style.height = Math.round(d) + 'px';
    if (instant) { void sp.offsetWidth; sp.style.transition = ''; }   // 强制回流落位后，恢复 CSS 过渡(随后淡入)
    sp.classList.add('on');
  }
  var SPOT_STEP = 600;   // 每格停留(ms)：含 .32s 滑行 + 停顿
  function startStrokeLoop() {
    stopStrokeLoop();
    var sc = (typeof window.__mpStrokeCells === 'function') ? window.__mpStrokeCells() : null;
    loopPath = (sc && sc.path && sc.path.length >= 2) ? sc.path : null;
    if (!loopPath) return;                              // 无完整路径：保持 showSub 的静态聚光(兜底)
    loopIdx = 0; moveSpotTo(loopPath[0]);               // 从①起
    loopTimer = setInterval(function () {
      loopIdx = (loopIdx + 1) % (loopPath.length + 1);  // 多一格 = 到②后的空拍
      if (loopIdx === loopPath.length) { if (spotEl) spotEl.classList.remove('on'); }   // 到②后：聚光在②处消失一拍
      else if (loopIdx === 0) moveSpotTo(loopPath[0], true);   // 回①：瞬移重现，不让看到从②滑回
      else moveSpotTo(loopPath[loopIdx]);               // 其余：沿路线滑行到下一格(末格=②)
    }, SPOT_STEP);
  }
  function stopStrokeLoop() { if (loopTimer) { clearInterval(loopTimer); loopTimer = 0; } }
  function enterVerify(step) {
    verifyMode = true; verifyStep = step;
    tipEl.classList.remove('ttx-asbtn'); tipEl.onclick = null;   // 进入子引导：气泡恢复普通说明样式
    ringEls.forEach(function (rg) { rg.classList.remove('on'); rg.style.display = 'none'; });   // 收起矩形高亮，改用圆圈聚光
    showSub(0);          // 渲染说明气泡 + 初始聚光在①
    startStrokeLoop();   // 聚光改为沿路径循环挪动
  }
  function subAdvance(evName) {
    if (loopTimer) return;   // 聚光循环中：不随玩家 strokebegin/strokestep 反应式挪动
    if (subIdx < 0) return;
    if (evName === 'strokecancel') { if (subIdx !== 0) showSub(0); return; }    // 中途松手 → 回到起笔第一步
    var sub = SUBSTEPS[subIdx];
    if (!sub || sub.on !== evName) return;
    if (subIdx + 1 >= SUBSTEPS.length) { finishSteps(); return; }
    showSub(subIdx + 1);
  }

  function showStep(i) {
    stepIdx = i;
    if (i >= STEPS.length) { finishSteps(); return; }
    var step = STEPS[i];
    if (step.skip) { showStep(i + 1); return; }   // 暂时隐藏的步骤（如取回提示 s5）：直接跳过，不显示气泡、不等待其事件
    // 玩家已提前用过「取回」→ 只跳过取回提示(s5)，其余步骤(含 s5b)照常显示
    if (retrievedEarly && step.on === 'retrieve') { showStep(i + 1); return; }
    // 放置类步骤：若两格在提示出现前就已放满 → 跳过该「放入」提示(s3b/s3c)，避免无格可放而卡住
    if (step.skipIfFull && window.__mpBoardFull && window.__mpBoardFull()) { showStep(i + 1); return; }
    if (step.freeHints) canvas.classList.remove('ttx-playing');
    renderStepTip(step);   // renderStepTip 内部已按真实尺寸定位（含 rings + tip 箭头对齐）
    tipEl.classList.add('on');
    ringEls.forEach(function (r, k) { if (r.style.display !== 'none') r.classList.add('on'); else r.classList.remove('on'); });
  }

  function beginSteps() {
    if (seen && !force) { setSeen(); return; }
    buildSteps();
    wait(300, function () { showStep(0); });
  }

  var stepBusy = false;   // 防重入：触发后(含 hold 停留期间)忽略同一步的重复事件
  function advance(evName) {
    if (stepBusy) return;
    if (stepIdx < 0 || stepIdx >= STEPS.length) return;
    var step = STEPS[stepIdx];
    if (step.on !== evName) return;
    stepBusy = true;
    var proceed = function () {
      tipEl.classList.remove('on');
      ringEls.forEach(function (r) { r.classList.remove('on'); });
      wait(260, function () {
        stepBusy = false;
        if (stepIdx + 1 >= STEPS.length) { finishSteps(); return; }
        showStep(stepIdx + 1);
      });
    };
    if (step.hold) wait(step.hold, proceed);   // 触发后先停留(如悬停浮出必达文件名)，给玩家反应时间再推进
    else proceed();
  }

  function setSeen() { try { localStorage.setItem(SEEN_KEY, '1'); } catch (e) {} }

  function finishSteps() {
    setSeen();
    stopStrokeLoop();
    canvas.classList.remove('ttx-playing');
    if (stepRoot && stepRoot.parentNode) stepRoot.parentNode.removeChild(stepRoot);
    stepRoot = tipEl = null; ringEls = []; spotEl = null; stepIdx = -1; active = false;
    verifyMode = false; subIdx = -1; verifyStep = null; verifyErr = false; retrievedEarly = false; stepBusy = false;
  }

  function teardown() {
    active = false;
    stopStrokeLoop();
    canvas.classList.remove('ttx-playing');
    restoreHidden();
    if (root && root.parentNode) root.parentNode.removeChild(root);
    root = capEl = null;
    if (stepRoot && stepRoot.parentNode) stepRoot.parentNode.removeChild(stepRoot);
    stepRoot = tipEl = null; ringEls = []; spotEl = null; stepIdx = -1;
    verifyMode = false; subIdx = -1; verifyStep = null; verifyErr = false; retrievedEarly = false; stepBusy = false;
  }

  window.__mpTut = function (name, data) {
    if (name === 'load') {
      if (active) teardown();
      var v = data && data.vol;
      try { seen = localStorage.getItem(SEEN_KEY) === '1'; } catch (e) {}   // 运行时重读，支持「重试引导」把引导重新武装
      if (!force && (seen || v !== 0 || !(data && data.fresh))) return;   // 仅首玩 + 卷一 + 全新
      injectCSS(); canvas.classList.add('ttx-playing');
      HIDE_SELS.forEach(function (sq) { var e = document.querySelector(sq); if (e) { e.style.opacity = '0'; e.style.pointerEvents = 'none'; } });
      wait(380, start);
      return;
    }
    if (!stepRoot) return;
    // 全局优先：无论当前在哪一步，玩家一旦自行完成一笔画验证——
    if (name === 'seal') { finishSteps(); return; }          // 正确完成 → 立即停止并隐去整个引导
    if (name === 'strokewrong') { enterVerifyError(data); return; } // 验证有误 → 错误提示 + 圈移到出错格
    // 点已验证正确的格 → 轻提示「无需更换」，不打断当前引导
    if (name === 'lockedclick') { if (verifyMode && data && data.nodeId) showTransient(data.nodeId, 'tut.vok'); return; }
    // 纠错态：改正错格、整盘重新摆满 → 重启一笔画子引导（回到起点①）
    if (verifyErr && (name === 'stroke' || name === 'archive' || name === 'swap' || name === 'swapcells')) {
      if (window.__mpBoardFull && window.__mpBoardFull()) { restartStrokeGuide(); return; }
    }
    // 玩家在到达「取回」步之前就用了取回按钮 → 记下，届时跳过该提示
    if (name === 'retrieve' && !verifyMode) {
      var curStep = (stepIdx >= 0 && stepIdx < STEPS.length) ? STEPS[stepIdx] : null;
      if (!curStep || curStep.on !== 'retrieve') retrievedEarly = true;
    }
    // 勾画步(tut.ink)非阻塞：玩家没画一笔就直接返回(readclose) → 跳过「勾画」+「返回」两步(返回已由玩家亲自完成)
    if (name === 'readclose' && !verifyMode && !stepBusy) {
      var cs = (stepIdx >= 0 && stepIdx < STEPS.length) ? STEPS[stepIdx] : null;
      if (cs && cs.on === 'ink') {
        stepBusy = true;
        tipEl.classList.remove('on'); ringEls.forEach(function (r) { r.classList.remove('on'); });
        wait(260, function () { stepBusy = false; showStep(stepIdx + 2); });   // 跳过 ink(当前)+readback(下一步)
        return;
      }
    }
    // 聚光循环期间进大字版('read')：停循环并隐去圆圈聚光，避免残留在大字版上；返回棋盘('readclose')后再恢复
    if (verifyMode && name === 'read') { stopStrokeLoop(); if (spotEl) spotEl.classList.remove('on'); return; }
    if (verifyMode && name === 'readclose') { if (!verifyErr) startStrokeLoop(); return; }
    if (verifyMode) subAdvance(name);   // 一笔画子引导：strokebegin/strokestep 推进，strokecancel 回到第一步
    else advance(name);
  };

  // 验证有误：切入子引导，把高亮圈挪到「放错的格子」上并给出「取回重选」提示
  function enterVerifyError(data) {
    if (!verifyMode) {
      verifyMode = true; verifyStep = STEPS[STEPS.length - 1];
      tipEl.classList.remove('ttx-asbtn'); tipEl.onclick = null;
      ringEls.forEach(function (rg) { rg.classList.remove('on'); rg.style.display = 'none'; });
    }
    verifyErr = true;
    stopStrokeLoop();                            // 出错：停循环，聚光定在出错格
    var bad = data && data.bad && data.bad[0];   // 出错格 id(无则回起点)
    showSub(0, 'tut.vwrong', bad || null);
  }

  // 改正错格后：清除纠错态，从起点①重新引导一笔画
  function restartStrokeGuide() {
    verifyErr = false;
    tipEl.classList.remove('ttx-warn');
    showSub(0);
    startStrokeLoop();   // 改正后：重启聚光循环
  }

  // 轻量瞬时气泡（如「此文件验证正确，无需更换。」）：钉在指定格上方，约 2 秒后自动淡出，不动主提示/聚光圈
  function showTransient(cellId, capKey) {
    if (!stepRoot) return;
    var r = cellRect(cellId);
    if (!r) return;
    var el = document.createElement('div');
    el.className = 'ttx-tip ttx-warn tip-above';
    el.innerHTML = '<div class="ttx-msg">' + MP.t(capKey) + '</div>';
    stepRoot.appendChild(el);
    var h = el.offsetHeight;
    el.style.left = Math.round(r.x + r.w / 2) + 'px';
    el.style.top = Math.round(r.y - h - 14) + 'px';
    el.style.setProperty('--arrow-x', '50%');
    requestAnimationFrame(function () { el.classList.add('on'); });
    wait(2000, function () {
      el.classList.remove('on');
      wait(400, function () { if (el.parentNode) el.parentNode.removeChild(el); });
    });
  }
})();
