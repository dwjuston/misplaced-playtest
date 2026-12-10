/* ===========================================================
   dossier-dock.js — 案卷总览「实体化」卷宗夹（顶部悬吊 · 深咖皮面）
   常态全隐 → 鼠标进入顶部热区：降下露出底边 → 点击：滑入画面中央 → 点夹外：收回上方
   左页＝带侧页签的目录（宗一为现有全部案卷；宗二–四尚未调取），右页＝文书本体。
   归档页（archive.html）与沙盘（sandbox.html）共用；差异由 init 配置注入。
   =========================================================== */
(function () {
  'use strict';
  var cfg = null, els = {}, state = { open: false, peeking: false, fasc: 0, vol: 0, dragging: false };
  var tOpen = null, tClose = null;
  var $ = function (id) { return document.getElementById(id); };

  /* 防「单字孤行」：在末字前插入 word-joiner(U+2060)，使末字与前一字不可断行 →
     换行时二者一起落到下一行，末行至少两字，杜绝单字孤行。仅当末字为中日韩表意字时施加，
     不影响英文按词换行。返回可安全放进 textContent 的字符串。 */
  function noOrphan(s) {
    s = (s == null) ? '' : String(s);
    if (s.length < 3) return s;
    var c = s.charCodeAt(s.length - 1);
    var cjk = (c >= 0x4E00 && c <= 0x9FFF) || (c >= 0x3400 && c <= 0x4DBF) || (c >= 0xF900 && c <= 0xFAFF);
    return cjk ? s.slice(0, -1) + '⁠' + s.slice(-1) : s;
  }
  /* 卷内条目序号：按在该卷中的实际位置连续编号（避免「沙盘快照条目」与「首份文书」都取「一」而重号） */
  var CN_ORD = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三', '十四', '十五'];
  function ordNo(pos) { return CN_ORD[pos] || String(pos); }   // pos 从 1 起

  function isMapVol(i) { var v = cfg.volumes[i]; return !!(v && v.board && v.board.mode === 'map'); }
  function mapVolIndex() { for (var i = 0; i < cfg.volumes.length; i++) if (isMapVol(i)) return i; return -1; }
  /* 卷四同样以地图收录：借用地图卷的站点坐标，钉上本卷必达文书的标题 */
  function alsoMap(i) {
    var v = cfg.volumes[i];
    return !!(v && v.meta && MP.L(v.meta.name, 'zh') === '卷宗四' && mapVolIndex() >= 0);   // 用 zh 基准比较：Phase2 把 name 双语化后仍成立
  }
  function sbData() {   /* sandbox-data.js 用 const 声明，不挂 window，这里两路都取 */
    if (window.SANDBOX_L3) return window.SANDBOX_L3;
    try { return SANDBOX_L3; } catch (e) { return null; }
  }
  function mapSpec(i) {
    var S = sbData();
    if (S && S.map && S.volIndex === i)
      return { label: MP.L(S.meta && S.meta.title) || MP.t('dd.sandboxFallback'), sb: 1 };
    if (isMapVol(i)) {
      var b = cfg.volumes[i].board;
      return { label: MP.t('dd.mapStations'), map: b.map,
        points: b.points.map(function (p) { return { x: p.x, y: p.y, text: MP.L(p.station) }; }) };
    }
    if (alsoMap(i)) {
      var mb = cfg.volumes[mapVolIndex()].board, es = cfg.volumes[i].catalog.entries;
      return { label: MP.t('dd.mapMaterials'), map: mb.map,
        points: mb.points.map(function (p, k) {
          return { x: p.x, y: p.y, text: MP.L(es[k] ? es[k].title : p.station) }; }) };
    }
    return null;
  }

  /* ---------- 骨架 ---------- */
  function build() {
    var ov = els.overlay, idx = els.index, rd = els.reader;
    var legacy = document.createElement('div');
    legacy.className = 'dd-legacy'; legacy.style.display = 'none';
    var spread = document.createElement('div');
    spread.className = 'dd-spread';
    spread.innerHTML =
      '<div class="dd-case">' +
        '<div class="dd-page-l"><div class="dd-tabs"></div>' +
          '<div class="dd-idx-head"><span class="dh-t">' + MP.t('ui.caseOverview') + '</span>' +
            '<span class="dh-r dd-retry" role="button" tabindex="0" style="display:none">' + MP.t('ui.retryTutorial') + '</span></div>' +   /* ⑫ 重试引导：改到副标题位置的可点文字，不再是按钮 */
        '</div>' +
        '<div class="dd-page-r"></div>' +
      '</div>' +
      '<div class="dd-fold"></div>';

    var rest = Array.prototype.slice.call(ov.children);
    ov.appendChild(spread);
    /* 探头条：只在第一阶段出现，卷宗本体此时完全不露 */
    var bar = document.createElement('div');
    bar.className = 'dd-peekbar';
    bar.innerHTML = '<span>' + MP.t('ui.caseOverview') + '</span>';
    bar.addEventListener('click', function (e) { e.stopPropagation(); open(); });
    ov.appendChild(bar);
    els.bar = bar;
    spread.querySelector('.dd-page-r').appendChild(rd);
    spread.querySelector('.dd-page-l').appendChild(idx);
    var foot = document.createElement('div');
    foot.className = 'dd-idx-foot';
    spread.querySelector('.dd-page-l').appendChild(foot);
    els.pageL = spread.querySelector('.dd-page-l');
    els.pageR = spread.querySelector('.dd-page-r');
    els.foot = foot;
    rest.forEach(function (c) {
      if (c.id && /toast/i.test(c.id)) { spread.appendChild(c); return; }
      legacy.appendChild(c);
    });
    ov.appendChild(legacy);

    var scrim = document.createElement('div');
    scrim.className = 'dd-scrim';
    ov.insertBefore(scrim, spread);
    var _ddClose = spread.querySelector('.dd-close');
    if (_ddClose) _ddClose.addEventListener('click', function (e) { e.stopPropagation(); if (inkBusy) return; close(); });   // 上色未完成不许收卷(任务⑥)

    els.spread = spread;
    els.tabs = spread.querySelector('.dd-tabs');
    els.retry = spread.querySelector('.dd-retry');
    if (els.retry) els.retry.addEventListener('click', function (e) { e.stopPropagation(); if (cfg.onRetryTutorial) cfg.onRetryTutorial(); });

    /* 顶部热区（不可见）。封缄飞入的落点另置一枚不可交互的 .arch-tab 锚点， */
    /* 避免宿主页 .arch-tab:hover 的位移样式作用到热区本身。 */
    var wrap = els.spineWrap;
    wrap.innerHTML = '';
    var hot = document.createElement('div');
    hot.className = 'dd-hot';
    hot.innerHTML = '<div class="arch-tab dd-anchor"></div>';
    wrap.appendChild(hot);
    els.hot = hot;

    hot.addEventListener('mouseenter', function () {
      if (state.open || blocked()) return;
      clearTimeout(tClose); tClose = null;
      clearTimeout(tOpen);
      tOpen = setTimeout(function () { if (!blocked() && !state.open) peek(); }, 90);
    });
    hot.addEventListener('mouseleave', scheduleHide);
    hot.addEventListener('click', function (e) {
      e.stopPropagation();
      /* 夹子在中央（或刚被本次点击收起）：热区只管收起，不再弹回；
         否则点热区等同点探头牌，调卷滑出。 */
      if (state.open) { if (inkBusy) return; close(); return; }   // 上色未完成不许收卷(任务⑥)
      if (Date.now() - closedAt < 420) return;
      open();
    });

    spread.addEventListener('mouseenter', function () { clearTimeout(tClose); tClose = null; });
    spread.addEventListener('mouseleave', function () { if (!state.open) scheduleHide(); });
    spread.addEventListener('click', function (e) {
      if (!state.open) { e.stopPropagation(); open(); }
    });

    /* 入画后：点夹子以外的任何地方都收起。
       三处曾漏触发，一并处理：
       ① 皮夹美术稿 PNG 的透明边角仍算 spread 内 → 改按皮夹实体范围做几何判定；
       ② 只听 pointerdown，某些点击（触屏/合成事件）不产生它 → 再补 mousedown / touchstart；
       ③ 同一次点击先 close 又被宿主页「案卷总览」按钮的 click 重新 open → 加一段再开锁。 */
    function insideCase(e) {
      var t = e.target;
      if (els.tabs.contains(t) || els.pageL.contains(t) || els.pageR.contains(t)) return true;
      if (els.bar && els.bar.contains(t)) return true;
      var r = spread.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      return e.clientX > r.left + r.width * 0.045 && e.clientX < r.right - r.width * 0.045 &&
             e.clientY > r.top + r.height * 0.075 && e.clientY < r.bottom - r.height * 0.075;
    }
    var lastOutside = 0;
    function onOutside(e) {
      state.dragging = true;
      if (!state.open) return;
      if (inkBusy) return;   // 名称「由虚变实」上色未完成 → 点外无效，不得收卷进过场(任务⑥)
      if (insideCase(e)) return;
      if (Date.now() - lastOutside < 300) return;   /* 同一次手势的多种事件只收一次 */
      lastOutside = Date.now();
      reopenBlockUntil = Date.now() + 480;
      close();
    }
    ['pointerdown', 'mousedown', 'touchstart'].forEach(function (ev) {
      addEventListener(ev, onOutside, true);
    });
    addEventListener('pointerup', function () { state.dragging = false; }, true);
    addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && (state.open || state.peeking)) { if (inkBusy) return; close(); }   // 上色未完成不许收卷(任务⑥)
    });
  }

  function scheduleHide() {
    clearTimeout(tOpen); tOpen = null;
    if (state.open || !state.peeking) return;
    clearTimeout(tClose);
    tClose = setTimeout(close, 170);
  }
  function blocked() { return state.dragging || !!(cfg.blocked && cfg.blocked()); }
  function cancelClose() { clearTimeout(tClose); tClose = null; clearTimeout(tOpen); tOpen = null; }

  function sfx(n){ try{ window.SFX && window.SFX[n] && window.SFX[n](); }catch(e){} }
  /* 开合均用 Web Animations 驱动，不依赖 class 过渡（宿主页样式会干扰） */
  var HID = -934, tSlide = null, closedAt = 0, reopenBlockUntil = 0;
  function curY(el) {
    var m = getComputedStyle(el).transform;
    if (!m || m === 'none') return 0;
    var n = m.match(/-?[\d.]+/g);
    return n ? parseFloat(n[n.length - 1]) : 0;
  }
  function slide(to, dur) {
    var el = els.spread; if (!el) return;
    var from = curY(el);
    try { el.getAnimations().forEach(function (a) { a.cancel(); }); } catch (e) {}
    tSlide = el.animate(
      [{ transform: 'translateY(' + from + 'px)' }, { transform: 'translateY(' + to + 'px)' }],
      { duration: dur, easing: 'cubic-bezier(.45,.04,.24,1)', fill: 'both' });
  }
  var tSfx = null, afterFn = null;
  /* 一次性回调：卷宗收回上方之后再续流程（卷末过渡） */
  function after(fn){ afterFn = fn || null; }
  /* 刚封缄的一卷：字迹先作淡灰 → 落定后逐行上色，每上一行右页便亮起对应的一份
     → 全部落墨后卷宗自行上滑收回，接卷末过渡。 */
  var tInk = [];
  var inkBusy = false;   /* 文件名「由虚变实」逐行上色进行中：此间不许点外收卷进过场(任务⑥) */
  function clearInk(){ tInk.forEach(clearTimeout); tInk = []; freshVol = -1; inkBusy = false; }
  function fresh(idx){
    var b = els.index && els.index.querySelector('.arch-vol[data-vol="' + idx + '"]');
    if (!b) { setTimeout(close, 1600); return; }
    clearInk();
    inkBusy = true;   /* 上色开始 → 锁住「点外进过场」，直到全卷字迹落定转实 */
    freshVol = idx;                                  // 本卷文书暂不铺入右堆
    buildStack();                                    // 右侧先只留「本卷之前」已归档的文书（本卷 0 份）
    var rows = Array.prototype.slice.call(b.querySelectorAll('.arch-entry'));
    b.classList.add('av-head-dim');
    rows.forEach(function (r) { r.classList.add('av-dim'); });

    var LAND = 1250, GAP = 400;                       // 落定（含回弹）+ 停留 0.2s
    tInk.push(setTimeout(function () { b.classList.remove('av-head-dim'); }, LAND - 120));
    rows.forEach(function (r, i) {
      tInk.push(setTimeout(function () {
        r.classList.remove('av-dim');                 // 左侧细则逐份转实色
        r.classList.add('av-ink');
        setTimeout(function () { r.classList.remove('av-ink'); }, 640);
        addSheet(idx, r.dataset.map === '1' ? null : +r.dataset.ei);   // 右侧对应文书从无到有，落在最顶
        try { window.SFX && SFX.knot && SFX.knot(i, rows.length); } catch (e) {}
      }, LAND + i * GAP));
    });
    tInk.push(setTimeout(function () { freshVol = -1; }, LAND + rows.length * GAP + 200));  // 揭示完毕，本卷并回常规堆
    // 最后一行字迹落定转实(+上色动效 640ms)后再解锁点击 → 名称「由虚变实」前不可点入过场(任务⑥)
    tInk.push(setTimeout(function () { inkBusy = false; }, LAND + Math.max(0, rows.length - 1) * GAP + 700));
    /* 落墨完毕不自动收起：等玩家点夹子以外的地方，再滑回上方并接卷末过渡 */
  }

  /* ---------- 右页纸堆：已解锁的文书全部铺在右页，歪斜 ≤5°，横向铺满 ----------
     只响应左页目录点击：点某条 → 对应那份抬起盖在堆顶（原位放大，不移出堆）。 */
  var sheets = [], act = -1;
  var freshVol = -1;   /* 正逐份揭示的卷：其文书先不进初始堆，随左侧细则一份份加到堆顶 */
  function stackItems() {
    var out = [];
    var sbVol = -1;
    cfg.volumes.forEach(function (v, i) { if (sbSpec(i)) sbVol = i; });
    var sbDone = sbVol >= 0 && cfg.isDone(sbVol);   /* 卷四已封缄 → 只留卷四那一张地图，卷二地图并入其中 */
    cfg.volumes.forEach(function (v, idx) {
      if (!cfg.isDone(idx)) return;
      if (idx === freshVol) return;   /* 本卷文书稍后随细则逐份浮现，暂不铺入 */
      if (mapSpec(idx) && !(sbDone && isMapVol(idx))) out.push({ vol: idx, map: 1 });
      if (!isMapVol(idx)) v.catalog.entries.forEach(function (e, ei) { out.push({ vol: idx, ei: ei }); });
    });
    return out;
  }
  /* 渲染单份文书为独立节点（showDoc/mapInto 会清空 reader，故先摘下现有堆再生成、取出后放回） */
  function renderOne(vol, ei) {
    var rd = els.reader;
    var keep = rd.querySelector('.dd-stack');
    if (keep) keep.remove();
    rd.innerHTML = '';
    if (ei == null) mapInto(vol); else cfg.showDoc(vol, ei);
    var node = rd.firstElementChild;
    rd.innerHTML = '';
    if (keep) rd.appendChild(keep);
    return { node: node, layer: keep };
  }
  /* 往右页堆顶「从无到有」加一份文书（逐份揭示专用） */
  function addSheet(vol, ei) {
    var rd = els.reader; if (!rd) return;
    if (findSheet(vol, ei) >= 0) { activate(vol, ei); return; }
    var r = renderOne(vol, ei), layer = r.layer;
    if (!layer) { layer = document.createElement('div'); layer.className = 'dd-stack'; rd.innerHTML = ''; rd.appendChild(layer); }
    var sh = document.createElement('div'); sh.className = 'dd-sheet';
    if (r.node) sh.appendChild(r.node);
    layer.appendChild(sh);
    sheets.push({ el: sh, vol: vol, ei: ei, map: (ei == null ? 1 : 0) });
    act = sheets.length - 1;          /* 新加的这份落在最顶 */
    markEntry(vol, ei);
    requestAnimationFrame(layoutStack);
  }
  function buildStack(pickVol, pickEi) {
    var rd = els.reader; if (!rd) return;
    sheets = []; act = -1;
    var items = stackItems();
    if (!items.length) {
      rd.innerHTML = '';   // 空态不再铺「未归档」占位纸（右页留白，文书归档后从无到有浮现）
      return;
    }
    var nodes = items.map(function (it) {
      rd.innerHTML = '';
      if (it.map) mapInto(it.vol); else cfg.showDoc(it.vol, it.ei);
      return rd.firstElementChild;
    });
    rd.innerHTML = '';
    var layer = document.createElement('div');
    layer.className = 'dd-stack';
    nodes.forEach(function (node, k) {
      var sh = document.createElement('div');
      sh.className = 'dd-sheet';
      if (node) sh.appendChild(node);
      layer.appendChild(sh);
      sheets.push({ el: sh, vol: items[k].vol, ei: items[k].ei, map: items[k].map });
    });
    rd.appendChild(layer);
    var pick = findSheet(pickVol, pickEi);
    act = pick >= 0 ? pick : sheets.length - 1;
    requestAnimationFrame(layoutStack);
  }
  function findSheet(vol, ei) {
    if (vol == null) return -1;
    for (var i = 0; i < sheets.length; i++) {
      var s = sheets[i];
      if (s.vol !== vol) continue;
      if (ei == null) { if (s.map) return i; }
      else if (s.ei === ei) return i;
    }
    /* 地图词条：本卷的地图页已并入卷四那一张 → 跳到那一张 */
    if (ei == null)
      for (var j = 0; j < sheets.length; j++) if (sheets[j].map) return j;
    return -1;
  }
  function layoutStack() {
    var rd = els.reader; if (!rd || !sheets.length) return;
    var cs = getComputedStyle(rd);
    var availW = rd.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    var availH = rd.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    if (availW <= 0 || availH <= 0) return;
    var fullW = rd.clientWidth;                         /* 地图页：宽边铺满整个右页栏（不留左右边距） */
    var n = sheets.length, maxW = 0;
    sheets.forEach(function (s) {
      s.w = s.el.firstElementChild ? s.el.firstElementChild.offsetWidth : 0;
      s.h = s.el.firstElementChild ? s.el.firstElementChild.offsetHeight : 0;
      var aw = s.map ? fullW : availW;
      s.fit = (s.w && s.h) ? Math.min(aw / s.w, availH / s.h) : 1;
      s.rest = s.fit;                                   /* 堆叠常驻＝贴合内框的最终显示大小 */
      if (s.w * s.rest > maxW) maxW = s.w * s.rest;
    });
    var step = n > 1 ? Math.max(10, (availW - maxW) / (n - 1)) : 0;
    var span = step * (n - 1);
    sheets.forEach(function (s, i) {
      var on = i === act;
      var rot = on ? 0 : (((i * 37) % 11) - 5) * 0.9;          /* -4.5°…+4.5° */
      var x = on ? 0 : (-span / 2 + i * step);
      var y = on ? -6 : ((i % 3) - 1) * 7;
      var sc = s.fit;
      s.el.style.setProperty('--lbl', (1 / (sc || 1)).toFixed(3));   /* 标签字号反补缩放，屏上终得基准字号 */
      s.el.style.zIndex = on ? 99 : 10 + i;
      s.el.style.transform = 'translate(calc(-50% + ' + x.toFixed(1) + 'px), calc(-50% + ' +
        y.toFixed(1) + 'px)) rotate(' + rot.toFixed(2) + 'deg) scale(' + sc.toFixed(4) + ')';
      s.el.classList.toggle('on', on);
    });
  }
  /* 点左页目录：对应那份抬到堆顶 */
  function activate(vol, ei) {
    var k = findSheet(vol, ei);
    if (k < 0) { buildStack(vol, ei); markEntry(vol, ei); return; }
    act = k; layoutStack(); markEntry(vol, ei);
    if (els.pageR) {
      els.pageR.classList.remove('dd-lit'); void els.pageR.offsetWidth;
      els.pageR.classList.add('dd-lit');
    }
  }
  function markEntry(vol, ei) {
    document.querySelectorAll('.arch-entry').forEach(function (r) {
      r.classList.toggle('active', +r.dataset.vol === vol &&
        (ei == null ? r.dataset.map === '1' : +r.dataset.ei === ei));
    });
  }

  /* ---------- 隐 → 露底边 → 入画面 ---------- */
  function peek() {
    if (state.open) return;
    refresh();
    state.peeking = true;
    els.hot.classList.remove('pulse');
    els.overlay.classList.add('show', 'dd-peek');
  }
  function open(focusVol, instant) {   /* instant：瞬开、无下滑弹出动效、无入场音——用于「重阅返回」：总览本就开着，返回时直接在原位呈现 */
    if (Date.now() < reopenBlockUntil) return;   /* 刚被点外收起：同一次点击不许再弹出 */
    cancelClose();
    refresh();
    if (focusVol != null) { state.vol = focusVol; selectFasc(0, focusVol); }
    state.peeking = true; state.open = true;
    els.hot.classList.remove('pulse');
    els.overlay.classList.add('show', 'dd-peek', 'dd-open');
    slide(0, instant ? 0 : 950);
    setTimeout(layoutStack, instant ? 30 : 1100);
    clearTimeout(tHide);
    clearTimeout(tSfx);
    if (!instant) tSfx = setTimeout(function () { sfx('caseIn'); }, 820);   /* 与落定同帧；瞬开不重复播入场音 */
  }
  var tHide = null;
  function close() {
    cancelClose();
    if (!state.open && !state.peeking) return;
    clearTimeout(tSfx); clearInk();
    if (state.open) sfx('caseOut');
    state.open = false; state.peeking = false;
    closedAt = Date.now();
    /* 先只摧掉开合态，让夹子滑回上方；滑完再撤底层 show，否则会成一下子淡出 */
    els.overlay.classList.remove('dd-open', 'dd-peek');
    slide(HID, 900);
    clearTimeout(tHide);
    var done = function () { if (!state.open && !state.peeking) els.overlay.classList.remove('show'); };
    if (tSlide) tSlide.onfinish = done;
    tHide = setTimeout(done, 1000);
    clearTimeout(tHide);
    clearTimeout(tHide);
    tHide = setTimeout(function () { els.overlay.classList.remove('show'); }, 1050);
    if (afterFn) { var fn = afterFn; afterFn = null; setTimeout(fn, 1100); }
  }
  function isOpen() { return state.open; }

  /* ---------- 案宗页签（左侧竖排四枚；宗一＝现有全部案卷） ---------- */
  function fascLabels() { return [MP.t('dd.fasc1'), MP.t('dd.fasc2'), MP.t('dd.fasc3'), MP.t('dd.fasc4')]; }
  function refresh() {
    if (!els.tabs.children.length) {
      els.tabs.innerHTML = fascLabels().map(function (t, i) {
        return '<div class="dd-tab' + (i === 0 ? ' active' : ' locked') + '" data-f="' + i + '"><span class="dt-txt">' + t + '</span></div>';
      }).join('');
      Array.prototype.slice.call(els.tabs.children).forEach(function (el) {
        el.addEventListener('click', function () { selectFasc(+el.dataset.f); });
      });
    }
    if (state.fasc === 0) renderIndex(state.vol);
  }

  function selectFasc(f, focusVol) {
    state.fasc = f;
    Array.prototype.slice.call(els.tabs.children).forEach(function (el) {
      el.classList.toggle('active', +el.dataset.f === f); });
    if (f === 0) { renderIndex(focusVol != null ? focusVol : state.vol); return; }
    els.index.classList.remove('dd-cols');
    els.pageL.classList.add('dd-bare');
    // 宗二–四未调取页：只留两个盖章（左「此宗尚未调取」·右「未调取」）+ 章内文字，其余小字（宗序/FASCICOLO、未送达说明）去掉
    els.index.innerHTML =
      '<div class="dd-notice"><div class="dn-t">' + MP.t('dd.notRetrievedTitle') + '</div></div>';
    els.reader.innerHTML = '<div class="dd-blank"><div class="db-stamp">' + MP.t('dd.notRetrievedStamp') + '</div></div>';
    els.index.scrollTop = 0; els.reader.scrollTop = 0;
  }

  /* 宗一：全部卷宗与条目（沿用宿主页 .arch-vol / .arch-entry 样式） */
  function renderIndex(focusVol) {
    var wrap = els.index; wrap.innerHTML = ''; wrap.classList.add('dd-cols');
    els.pageL.classList.remove('dd-bare');
    els.foot.innerHTML = '';
    if (els.retry) els.retry.style.display = (cfg.canRetryTutorial && cfg.canRetryTutorial()) ? '' : 'none';   // 仅卷一已封缄时显示「重试引导」
    cfg.volumes.forEach(function (v, idx) {
      var done = cfg.isDone(idx);
      var block = document.createElement('div');
      block.className = 'arch-vol ' + (done ? 'done' : 'locked');   // 左侧卷题始终在：未归档淡、归档转实色
      block.dataset.vol = idx;
      var top = document.createElement('div'); top.className = 'arch-vol-top';
      top.innerHTML =
        '<div class="arch-vol-tt">' +
          '<div class="arch-vol-t">' + noOrphan(MP.L(v.catalog.volume)) + '</div>' +
        '</div>';
      block.appendChild(top);

      // 左侧细则同样常驻：未归档淡色、归档转实色（右页文书随之逐份浮现）
      var ms = mapSpec(idx), rows = [];
      if (ms) rows.push({ map: 1, title: ms.label, no: '一' });   // 地图/沙盘条目亦标序号(该卷唯一条目→「一」)
      if (!isMapVol(idx)) v.catalog.entries.forEach(function (e, ei) {
        rows.push({ ei: ei, no: e.no, title: MP.L(e.title) }); });
      rows.forEach(function (r, ri) {
        var row = document.createElement('div');
        row.className = 'arch-entry' + (r.map ? ' arch-entry-map' : '') + (done ? '' : ' locked');
        row.dataset.vol = idx;
        if (r.map) row.dataset.map = '1'; else row.dataset.ei = r.ei;
        var numZh = ordNo(ri + 1);   // 按位置连续编号：卷四(沙盘快照 + 各文书)不再出现两个「一」
        row.innerHTML = '<span class="ae-no">' + (MP.getLang() === 'zh' ? numZh + '、' : MP.entryNo(numZh)) + '</span>' +
          '<span class="ae-t">' + noOrphan(r.title) + '</span>';
        if (done) row.addEventListener('click', function () {
          state.vol = idx; activate(idx, r.map ? null : r.ei); });
        block.appendChild(row);
      });
      // ⑫ 重阅：改为该卷末尾一整行、红笔居中的可点字段（不再是按钮）；仅已通关卷出现
      if (done && cfg.onReread && (!cfg.canReread || cfg.canReread())) {
        var rrow = document.createElement('div');
        rrow.className = 'arch-entry arch-reread';
        rrow.dataset.vol = idx;
        rrow.innerHTML = '<span class="ae-reread">' + MP.t('ui.reread') + '</span>';
        (function (vi) { rrow.addEventListener('click', function (e) { e.stopPropagation(); cfg.onReread(vi); }); })(idx);
        block.appendChild(rrow);
      }
      wrap.appendChild(block);
    });

    /* 右页：全部已解锁文书铺成一堆，默认抬起焦点卷的第一份 */
    var firstDone = -1;
    for (var i = 0; i < cfg.volumes.length; i++) if (cfg.isDone(i)) { firstDone = i; break; }
    var pick = (focusVol != null && cfg.isDone(focusVol)) ? focusVol : firstDone;
    if (pick >= 0) {
      state.vol = pick;
      buildStack(pick, mapSpec(pick) ? null : 0);
      markEntry(pick, mapSpec(pick) ? null : 0);
    } else {
      buildStack();
    }
    els.reader.scrollTop = 0;
    /* ⑬ 目录字号自适应：二分求「不溢出（不撑出第三栏）」前提下的最大字号倍率 --dd-fs */
    var fitTries = 0;
    (function fitFont() {
      if ((!wrap.clientWidth || !wrap.isConnected) && fitTries++ < 40) { requestAnimationFrame(fitFont); return; }   // 等卷宗展开、布局就绪再量
      if (!wrap.clientWidth) return;                       // 仍未展开(已放弃)：保留 CSS 默认倍率
      wrap.classList.remove('dd-tight', 'dd-tighter');
      // lo 降到 0.45：给「文件名单行不换行」留足收缩空间（个别长名可把整体字号压小，换来不换行）
      var lo = 0.45, hi = 1.55, best = lo;   // 上限 1.55：卷名(12.5×1.55≈19.4)恒小于案卷总览标题(22)
      var aets = wrap.querySelectorAll('.ae-t');
      var noOverflow = function () {
        if (wrap.scrollWidth > wrap.clientWidth + 2) return false;          // 不撑出第三栏
        for (var i = 0; i < aets.length; i++)                               // 且每个文件名都能单行放下(nowrap 下 scrollWidth=整行宽)
          if (aets[i].scrollWidth > aets[i].clientWidth + 1) return false;
        var wb = wrap.getBoundingClientRect(), blocks = wrap.querySelectorAll('.arch-vol');   // 且任一卷块(含末尾重阅行)不超出索引下边界：卷五最长，防重阅行被边框裁切
        for (var b = 0; b < blocks.length; b++)
          if (blocks[b].getBoundingClientRect().bottom > wb.bottom + 2) return false;
        return true;
      };
      wrap.style.setProperty('--dd-fs', lo.toFixed(3));
      if (noOverflow()) {                                  // 最小号能放下 → 往上找最大
        for (var it = 0; it < 12; it++) {
          var mid = (lo + hi) / 2;
          wrap.style.setProperty('--dd-fs', mid.toFixed(3));
          if (noOverflow()) { best = mid; lo = mid; } else { hi = mid; }
        }
      } else {                                             // 连最小号都放不下(极长名)：继续线性下探到能单行为止(下限 0.28)
        for (var s = 0.45; s >= 0.28; s -= 0.03) { wrap.style.setProperty('--dd-fs', s.toFixed(3)); best = s; if (noOverflow()) break; }
      }
      wrap.style.setProperty('--dd-fs', best.toFixed(3));
    })();
  }

  /* 卷四（铁路勘车沙盘）：总览里收录沙盘的终版快照——站序线路 + 桥隧道具 + 事件卡 + 经手人。
     数据取 window.SANDBOX_L3（sandbox-data.js）。 */
  function sbSpec(i) {
    var S = sbData();
    return (S && S.map && S.volIndex === i) ? S : null;
  }
  function sbHTML(S) {
    var M = S.map, DOT = M.dots, N = DOT.length, TOP = 170, BOT = 725;
    var px = function (x) { return (x / M.w * 100).toFixed(2) + '%'; };
    var py = function (y) { return (y / M.h * 100).toFixed(2) + '%'; };
    var mid = function (s) { return { x: (DOT[s].x + DOT[s + 1].x) / 2, y: (DOT[s].y + DOT[s + 1].y) / 2 }; };
    var lines = '', i, s, m;
    for (i = 0; i < N; i++)
      lines += '<line class="lead" x1="' + DOT[i].x + '" y1="' + TOP + '" x2="' + DOT[i].x + '" y2="' + DOT[i].y + '"/>';
    for (s = 0; s < N - 1; s++) { m = mid(s);
      lines += '<line class="lead" x1="' + m.x + '" y1="' + BOT + '" x2="' + m.x + '" y2="' + m.y + '"/>'; }
    var rail = '<polyline class="rail" points="' +
      DOT.map(function (d) { return d.x + ',' + d.y; }).join(' ') + '"/>';
    var dots = DOT.map(function (d) { return '<circle class="dot" cx="' + d.x + '" cy="' + d.y + '" r="9"/>'; }).join('');
    lines = '';   /* 去掉地图上后加的引线与路线，只留站点圆点 */
    rail = '';

    var body = '';
    S.order.forEach(function (id, k) {
      var st = null;
      S.stations.forEach(function (x) { if (x.id === id) st = x; });
      if (!st || !DOT[k]) return;
      body += '<div class="sb-st" style="left:' + px(DOT[k].x) + ';top:' + py(DOT[k].y) + '">' +
        MP.L(st) + '</div>';   // 站名双语（st = {id,zh,en}），英文版显示 TERMINI 等而非中文
    });
    S.terrain.forEach(function (t) {
      var mm = mid(t.seg); if (!mm) return;
      var base = M.img.replace(/[^\/]+$/, ''), ext = /\.webp$/i.test(M.img) ? '.webp' : '.png';
      var R = window.__resources || {};
      var img = (t.id === 't_tunnel' ? R.propTunnel : R.propBridge) ||
                (base + (t.id === 't_tunnel' ? 'prop-tunnel' : 'prop-bridge') + ext);
      body += '<div class="sb-prop" style="left:' + px(mm.x) + ';top:' + py(mm.y) +
        ';background-image:url(&quot;' + img + '&quot;)" title="' + MP.L(t) + '"></div>';   // 地形道具 tooltip 双语
    });
    S.events.forEach(function (ev) {
      if (!ev.anchor) return;                      /* 干扰件不上盘，不录 */
      var x, y, k, mm;
      if (ev.anchor.kind === 'station') {
        k = S.order.indexOf(ev.anchor.id); if (k < 0 || !DOT[k]) return;
        x = DOT[k].x; y = TOP;
      } else { mm = mid(ev.anchor.seg); if (!mm) return; x = mm.x; y = BOT; }
      var hd = '';
      S.heads.forEach(function (h) {
        if (h.target && h.target.kind === 'event' && h.target.id === ev.id)
          hd += '<span class="sb-head">' + MP.L(h.name) + '</span>';
      });
      body += '<div class="sb-ev" style="left:' + px(x) + ';top:' + py(y) + '">' + MP.L(ev.label) + hd + '</div>';
    });

    return '<div class="dd-sb">' +
      '<img class="sb-map" src="' + (window.MPA ? MPA(M.img) : M.img) + '" alt="' + MP.L(S.meta && S.meta.title) + '">' +
      '<svg class="sb-svg" viewBox="0 0 ' + M.w + ' ' + M.h + '" preserveAspectRatio="none">' +
        lines + rail + dots + '</svg>' + body +
      '<div class="sb-cap">' + (MP.L(S.meta && S.meta.title) || MP.t('dd.sandboxFallback')) + '</div>' +
    '</div>';
  }

  /* 地图页：只往右页里渲染一张，供纸堆取用 */
  function mapInto(i) {
    var S = sbSpec(i);
    if (S) { els.reader.innerHTML = sbHTML(S); els.reader.scrollTop = 0; return; }
    var ms = mapSpec(i); if (!ms) return;
    var pts = ms.points.map(function (p) {
      return '<span class="am-station" style="left:' + (p.x / ms.map.w * 100) + '%;top:' +
        (p.y / ms.map.h * 100) + '%">' + p.text + '</span>'; }).join('');
    els.reader.innerHTML = '<div class="arch-map"><img src="' + ms.map.img + '" alt="' + ms.label + '">' + pts + '</div>';
    els.reader.scrollTop = 0;
  }

  function pulse() {
    if (!els.hot) return;
    els.hot.classList.remove('pulse');
    void els.hot.offsetWidth;
    els.hot.classList.add('pulse');
    setTimeout(function () { els.hot && els.hot.classList.remove('pulse'); }, 5000);
  }

  function init(c) {
    cfg = c;
    els.overlay = $(c.overlay); els.index = $(c.index); els.reader = $(c.reader);
    els.spineWrap = $(c.spineWrap) || document.querySelector('.arch-tabs');
    if (!els.overlay || !els.index || !els.reader || !els.spineWrap) return;
    state.vol = c.currentVol ? c.currentVol() : 0;
    build(); refresh();
  }

  window.DossierDock = { init: init, open: open, peek: peek, close: close, isOpen: isOpen,
    refresh: refresh, pulse: pulse, after: after, peekAfter: function () { return afterFn; }, fresh: fresh, sbHTML: sbHTML, anchor: function () { return els.hot; } };
})();
