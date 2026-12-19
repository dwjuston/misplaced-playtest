/* ===========================================================
   错置 / Misplaced — 七格复原模块（第四宗 v5 卷五）
   window.MP_RESTORE.mount(data, {L, onDone, container})
   在 container(=#boardWrap 右板)渲染：受损呈报(含空白) + 词条区(初始空)。
   词条来自「正常阅读附件文书」里点选红词条 → MP_RESTORE.addTerm(v,type) 收进词条区。
   交互：点词条(选中) → 点空格(按类型限收)粘贴；再点已填格(无选中)可取回。
   提交统一核验、选错可取回；词条多于空。全对→onDone()。
   =========================================================== */
(function () {
  'use strict';
  var CN = '①②③④⑤⑥⑦⑧⑨⑩';
  var TYPE = { date: '日期', amt: '金额', sec: '证券', qty: '数量', name: '姓名', text: '词语' };
  var S = null;   // 当前会话状态

  function build(host, data, onDone, opts) {
    var old0 = host.querySelector('.rs-root'); if (old0) old0.remove();   // 不清整个 boardWrap(内含卷宗包 stamp/wax/rope),只换 rs-root
    var root = document.createElement('div'); root.className = 'rs-root'; host.appendChild(root);

    var N = Object.keys(data.blanks).length;
    var rep = document.createElement('div'); rep.className = 'rs-report';
    var h = '<div class="rs-ttl">' + (data.title || '') + '</div>' + (data.sub ? '<div class="rs-sub">' + data.sub + '</div>' : '');
    data.report.forEach(function (line) {
      h += '<div class="rs-line">' + line.replace(/\{(\d+)\}/g, function (m, n) {
        return '<span class="rs-blank" data-b="' + n + '" data-type="' + data.blanks[n].type + '"><span class="rs-bno">' + CN[(+n) - 1] + '</span></span>';
      }) + '</div>';
    });
    if (data.sign) h += '<div class="rs-sign">' + data.sign + '</div>';
    if (data.ps) h += '<div class="rs-line rs-ps">' + Array.prototype.map.call(String(data.ps), function (ch) { return '<span class="rs-pc">' + ch + '</span>'; }).join('') + '</div>';   // 附言:一开始纸上没有(字都透明,只占着位置),空全填对以后钢笔自己写上去
    rep.innerHTML = h; root.appendChild(rep);

    // data.pool：独立模式（无附件可读，如宗末「结案要略」填空）——词条直接预置进词条区，不靠点红词条
    var poolMode = !!(data.pool && data.pool.length);
    var srcHint = data.srcHint || (poolMode ? '把下面的词条拖进空格里' : '把附件上的红色词条拖进空格里');
    var emptyHint = poolMode ? '' : (data.emptyHint || '（拖到这里可以先收着）');
    var tray = document.createElement('div'); tray.className = 'rs-src';
    tray.innerHTML = '<div class="rs-src-hd">词条区<span>' + srcHint + '</span></div>' +
      '<div class="rs-src-body" id="rsTray"><div class="rs-empty" id="rsEmpty">' + emptyHint + '</div></div>' +
      '<div class="rs-ft"><span class="rs-cnt" id="rsCnt">已填 0 / ' + N + '</span><button class="rs-btn" id="rsCheck" disabled>' + (data.checkLabel || '提交复核') + '</button></div>';
    root.appendChild(tray);

    S = { root: root, data: data, N: N, onDone: onDone, onChange: opts && opts.onChange, chips: {}, sel: null, toast: ensureToast(), rep: rep, paged: !!(opts && opts.paged), pg: 0, pages: null,
      stick: !!(opts && opts.stick), onInked: opts && opts.onInked, onPages: opts && opts.onPages, locked: false,
      noTray: !!(opts && opts.noTray), fit: !!(opts && opts.fit), holdG: null };
    if (S.noTray) root.classList.add('rs-notray');   // 不设词条区(用户 2026-12-07):文书上的词直接拖到空里,或点一下拿在手上、再点空格贴上
    if (S.stick) root.classList.add('rs-stick');   // 贴黄版(给线人的信):词条是黄签,贴进空里;全贴对了,黄签逐个化成印在信上的字,不用按钮
    if (S.paged) {   // 翻页版（给线人的信）：信纸不出滑杆，放不下就分页，底下一行「上一页 · 1/2 · 下一页」
      rep.classList.add('rs-paged'); if (opts.dogs) rep.classList.add('rs-dogs');   // dogs:和别的文书一样点纸角翻页,不写「上一页/下一页」
      var pg = document.createElement('div'); pg.className = 'rs-pager';
      pg.innerHTML = '<span class="rs-pg-b" data-d="-1">‹ 上一页</span><span class="rs-pg-n"></span><span class="rs-pg-b" data-d="1">下一页 ›</span>';
      rep.appendChild(pg);
      pg.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('.rs-pg-b'); if (!b || !S || !S.pages) return; e.stopPropagation(); showPage(S.pg + (+b.dataset.d)); });
      setTimeout(paginate, 0); setTimeout(paginate, 400);
      try { if (document.fonts && document.fonts.ready) document.fonts.ready.then(paginate); } catch (e) {}
    }

    root.querySelectorAll('.rs-blank').forEach(function (b) { b.addEventListener('click', function () { onBlank(b); }); });
    root.querySelector('#rsCheck').addEventListener('click', doCheck);
    updateCnt();
    if (poolMode) data.pool.forEach(function (p) { addTerm(p.v, p.t); });   // 预置备选词条（含诱饵）
  }

  /* 分页：按各段实际高度往下排，放不下就另起一页（标题、每一条、落款都是整段进退，不拆行）。填了词以后行数可能变，随时重排。 */
  function paginate() {
    if (!S || !S.paged || !S.rep) return;
    var rep = S.rep, kids = Array.prototype.filter.call(rep.children, function (k) { return !k.classList.contains('rs-pager'); });
    kids.forEach(function (k) { k.style.display = ''; });
    var cs = getComputedStyle(rep), avail = rep.clientHeight - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0) - (rep.classList.contains('rs-dogs') ? 44 : 34);
    if (avail < 80) return;
    if (S.fit && kids.length) {   // 一页写完:字号从 26 往下试,到整封信一页放得下为止(最小 20;再放不下才分页)
      for (var f = 26; f >= 20; f--) { rep.style.setProperty('--rf', f + 'px'); var lk = kids[kids.length - 1]; if (lk.offsetTop + lk.offsetHeight + 14 - kids[0].offsetTop <= avail + 1) break; }
    }
    var pages = [[]], used = 0;
    kids.forEach(function (k, i) {
      var nx = kids[i + 1], h = nx ? (nx.offsetTop - k.offsetTop) : (k.offsetHeight + 14);
      if (used + h > avail + 1 && pages[pages.length - 1].length) { pages.push([]); used = 0; }
      pages[pages.length - 1].push(k); used += h;
    });
    S.pages = pages; showPage(Math.min(S.pg || 0, pages.length - 1));
  }
  function showPage(i) {
    if (!S || !S.pages) return;
    i = Math.max(0, Math.min(S.pages.length - 1, i)); S.pg = i;
    S.pages.forEach(function (pg, k) { pg.forEach(function (el) { el.style.display = (k === i) ? '' : 'none'; }); });
    var pager = S.rep.querySelector('.rs-pager'); if (!pager) return;
    pager.style.display = S.pages.length > 1 ? '' : 'none';
    pager.querySelector('.rs-pg-n').textContent = (i + 1) + ' / ' + S.pages.length;
    var bs = pager.querySelectorAll('.rs-pg-b'); bs[0].classList.toggle('off', i === 0); bs[1].classList.toggle('off', i === S.pages.length - 1);
    if (S.onPages) { try { S.onPages(i, S.pages.length); } catch (e) {} }
  }
  function pageOfBlank(n) { if (!S || !S.pages) return -1; for (var k = 0; k < S.pages.length; k++) for (var j = 0; j < S.pages[k].length; j++) if (S.pages[k][j].querySelector && S.pages[k][j].querySelector('.rs-blank[data-b="' + n + '"]')) return k; return -1; }
  function $(s) { return S.root.querySelector(s); }
  function $all(s) { return Array.prototype.slice.call(S.root.querySelectorAll(s)); }
  function showToast(t, cls) { var T = S.toast; T.className = 'rs-toast show ' + (cls || ''); T.textContent = t; clearTimeout(T._t); T._t = setTimeout(function () { T.className = 'rs-toast'; }, 2000); }
  function cnoFor(b) { return CN[(+b.dataset.b) - 1]; }
  // 同一个词条可以贴在好几个空里(信里本来就会重复出现)。词条区那张黄签要不要变灰,
  // 看还有没有别的空在用它——只有一个空都不用了,才算收回来(用户 2026-12-18)。
  function stillUsed(cid, not) { return !!cid && $all('.rs-blank').some(function (x) { return x !== not && x.dataset.fill === cid; }); }
  function markUse(cid, not) { if (!cid) return; var c = S.root.querySelector('.rs-chip[data-id="' + cid + '"]'); if (c) c.classList.toggle('rs-used', stillUsed(cid, not)); }
  function clearBlank(b) { var cid = b.dataset.fill; b.dataset.fill = ''; b.classList.remove('rs-filled', 'rs-ok', 'rs-bad'); b.innerHTML = '<span class="rs-bno">' + cnoFor(b) + '</span>'; markUse(cid); }
  function changed() { if (S && S.onChange) { try { S.onChange(); } catch (e) {} } }
  function updateCnt() { var n = $all('.rs-blank').filter(function (b) { return b.dataset.fill; }).length; $('#rsCnt').textContent = '已填 ' + n + ' / ' + S.N; var btn = $('#rsCheck'); if (n >= S.N) btn.removeAttribute('disabled'); else btn.setAttribute('disabled', ''); if (S.paged) paginate();
    if (S.stick && !S.locked) { clearTimeout(S._st); if (n >= S.N) S._st = setTimeout(stickCheck, 380); } }
  function selectChip(c) { if (S.sel) S.sel.classList.remove('rs-sel'); if (S.sel === c) { S.sel = null; return; } S.sel = c; c.classList.add('rs-sel'); }
  /* 没有词条区时的「点选」:点文书上的词=拿在手上(一张黄签跟着光标),再点信上的空格=贴上;点别处=放下。 */
  function dropHold() { if (!S) return; if (S.holdG) { S.holdG.remove(); S.holdG = null; } if (S.sel) { S.sel.classList.remove('rs-sel'); S.sel = null; } document.body.classList.remove('rs-holding'); }
  function hold(v, type, x, y) {
    if (!S || S.locked) return; var same = S.holdG && S.holdG.dataset.v === v; dropHold(); if (same) return;
    addTerm(v, type); var chip = S.root.querySelector('.rs-chip[data-id="' + termId(v) + '"]'); if (!chip) return;
    S.sel = chip; var g = document.createElement('div'); g.className = 'rs-ghost' + (S.stick ? ' rs-ghost-y' : ''); g.dataset.v = v; g.textContent = v; g.style.left = x + 'px'; g.style.top = y + 'px';
    document.body.appendChild(g); S.holdG = g; document.body.classList.add('rs-holding');
  }


  /* 贴黄:空格全贴上以后自己核对。有不对的:标出来,照旧可以揭下重贴。全对:锁住,黄签按顺序一个个化成信上的字,然后交给外面(裁纸刀)。 */
  function stickCheck() {
    if (!S || !S.stick || S.locked) return;
    var bl = $all('.rs-blank'), wrong = [];
    bl.forEach(function (b) { var c = S.chips[b.dataset.fill]; b.classList.remove('rs-ok', 'rs-bad'); if (!c || c.v !== S.data.blanks[b.dataset.b].ans) { b.classList.add('rs-bad'); wrong.push(b.dataset.b); } });
    if (wrong.length) { if (S.paged) { var wp = pageOfBlank(wrong[0]); if (wp >= 0) showPage(wp); } showToast('有 ' + wrong.length + ' 处贴得不对，揭下来重贴。', 'bad'); return; }
    S.locked = true; if (S.sel) { S.sel.classList.remove('rs-sel'); S.sel = null; }
    var me = S; bl.sort(function (a, b) { return (+a.dataset.b) - (+b.dataset.b); });
    bl.forEach(function (b, k) { setTimeout(function () { if (S !== me) return;
      if (S.paged) { var pg = pageOfBlank(b.dataset.b); if (pg >= 0 && pg !== S.pg) showPage(pg); }
      b.classList.add('rs-inked'); try { if (window.SFX && SFX.inkWrite) SFX.inkWrite(+b.dataset.b || (k + 1)); } catch (e) {} }, 300 + k * 520); });   // 化成字＝手写声,一处一样(canon G72)
    setTimeout(function () { if (S !== me) return; if (S.paged) paginate();
      var fin = function () { if (S !== me) return; var done = S.onDone; if (done) done(); };
      writePs(function () { if (S !== me) return; if (S.onInked) S.onInked(fin); else fin(); }); }, 300 + bl.length * 520 + 500);
  }
  /* 附言(用户 2026-12-19):空全填对以后,光标变成钢笔,自己把这一句一个字一个字写上去;写完光标才还回来,才许做下一步。
     写的时候整屏盖一层透明的挡板,点不动、拖不动;笔尖跟着刚写出来的那个字走。 */
  function writePs(then) {
    var me = S, cs = S && S.rep ? S.rep.querySelectorAll('.rs-ps .rs-pc') : [];
    if (!cs.length) { then(); return; }
    if (S.paged) { paginate(); for (var p = 0; S.pages && p < S.pages.length; p++) if (S.pages[p].indexOf(cs[0].parentNode) >= 0 && p !== S.pg) showPage(p); }
    var veil = document.createElement('div'); veil.className = 'rs-ps-veil';
    var pen = document.createElement('img'); pen.className = 'rs-ps-pen'; pen.src = 'assets/pen.png'; pen.alt = ''; pen.draggable = false;
    document.body.appendChild(veil); document.body.appendChild(pen); document.body.classList.add('rs-ps-on');
    var PW = 300, PH = 200, at = function (x, y) { pen.style.transform = 'translate(' + (x - 0.033 * PW) + 'px,' + (y - 0.06 * PH) + 'px)'; };
    var r0 = cs[0].getBoundingClientRect(); at(r0.left, r0.top + r0.height * .7);
    var i = 0, end = function () { veil.remove(); pen.remove(); document.body.classList.remove('rs-ps-on'); then(); };
    var step = function () {
      if (S !== me) { veil.remove(); pen.remove(); document.body.classList.remove('rs-ps-on'); return; }
      if (i >= cs.length) { setTimeout(end, 420); return; }
      var c = cs[i], r = c.getBoundingClientRect(); c.classList.add('on'); at(r.right - r.width * .25, r.top + r.height * (i % 2 ? .62 : .78));
      if (i % 5 === 0) { try { if (window.SFX && SFX.inkWrite) SFX.inkWrite(1 + (i / 5) % 6); } catch (e) {} }
      var pause = /[，。：、；]/.test(c.textContent) ? 260 : 105; i++; setTimeout(step, pause);
    };
    setTimeout(step, 520);
  }
  function termId(v) { return 'rt_' + v.replace(/[^\w一-龥]/g, ''); }
  // 同值词条全局标灰：预览卡各页（含当前被分页藏起来的页）+ 大字版克隆件一并变灰，
  // 翻到哪页都已是「已取」态；重渲时再由 wrapTerms+isExtracted 续上，故此处只管当前在册 DOM。
  function markGot(v) {
    try {
      var all = document.querySelectorAll('.rs-term');
      for (var i = 0; i < all.length; i++) if (all[i].dataset.v === v) all[i].classList.add('rs-term-got');
    } catch (e) {}
  }
  function addTerm(v, type) {
    if (!S || S.locked) return;
    markGot(v);   // 不论取到/已取：同值词条到处同步变灰（即便不在当前预览页）
    var id = termId(v);
    if (S.chips[id]) { // 已在词条区 → 高亮一下提示
      var ex = S.root.querySelector('.rs-chip[data-id="' + id + '"]'); if (ex) { ex.classList.remove('rs-pulse'); void ex.offsetWidth; ex.classList.add('rs-pulse'); }
      return;
    }
    S.chips[id] = { id: id, v: v, t: type };
    var em = $('#rsEmpty'); if (em) em.remove();
    var c = document.createElement('span'); c.className = 'rs-chip rs-pulse'; c.dataset.id = id; c.dataset.type = type; c.textContent = v;
    c.addEventListener('click', function () { selectChip(c); });   // 贴过了也还能再拿:一个词能贴进好几个空(用户 2026-12-18)
    $('#rsTray').appendChild(c);
    changed();
  }

  /* 把词条 c 填进空格 b(点选和拖放共用)。返回是否填成。 */
  function place(b, c) {
    if (b.dataset.type !== c.t) { showToast('这格要填「' + TYPE[b.dataset.type] + '」，这词条是「' + TYPE[c.t] + '」。', 'bad'); return false; }
    // 同一个词条贴在别的空里就不管了:一个词在信里出现几次就贴几次,谁也不自动揭掉,
    // 要揭只能玩家自己揭(用户 2026-12-18)。原先这里会把上一个空清空。
    var old = b.dataset.fill && b.dataset.fill !== c.id ? b.dataset.fill : '';
    b.dataset.fill = c.id; b.classList.add('rs-filled'); b.classList.remove('rs-ok', 'rs-bad');
    if (old) markUse(old, b);                              // 这一格换了词条:上一个还在别处就仍旧算在用
    b.innerHTML = '<span class="rs-bno">' + cnoFor(b) + '</span><span class="rs-chiptxt">' + c.v + '</span>';
    var chip = S.root.querySelector('.rs-chip[data-id="' + c.id + '"]'); if (chip) { chip.classList.add('rs-used'); chip.classList.remove('rs-sel'); }
    if (S.sel) { S.sel.classList.remove('rs-sel'); S.sel = null; }
    if (S.holdG) dropHold();
    updateCnt(); changed(); return true;
  }
  function onBlank(b) {
    if (S.locked) return;
    if (b.dataset.fill && !S.sel) { clearBlank(b); updateCnt(); changed(); return; }   // 无选中点已填格 → 取回
    if (!S.sel) { showToast('把词条拖到这个空格里。', 'bad'); return; }
    place(b, S.chips[S.sel.dataset.id]);
  }

  /* ---- 拖放:文书上划线的词 / 词条区的词条 / 已填的空格,都能拖。
     拖到空格=填进去;拖到词条区=收着(从空格拖出来=取回)。位移不到 6px 仍算点击,点选照旧可用。 ---- */
  var drag = null, eatClick = 0;
  function dragSrc(t) {
    if (!S || S.locked || !t || !t.closest) return null;
    var term = t.closest('.rs-term');
    if (term) { var card = term.closest('.file'); if (card && !card.classList.contains('in-read')) return null; return { kind: 'term', el: term, v: term.dataset.v, t: term.dataset.type }; }
    var chip = t.closest('.rs-chip'); if (chip && S.root.contains(chip)) { var c = S.chips[chip.dataset.id]; return c ? { kind: 'chip', el: chip, v: c.v, t: c.t } : null; }   // 贴过了也还能再拖
    var bl = t.closest('.rs-blank'); if (bl && S.root.contains(bl) && bl.dataset.fill) { var c2 = S.chips[bl.dataset.fill]; return c2 ? { kind: 'blank', el: bl, v: c2.v, t: c2.t } : null; }
    return null;
  }
  function dropAt(x, y) {
    var e = document.elementFromPoint(x, y); if (!e || !S || !S.root.contains(e)) return null;
    var b = e.closest('.rs-blank'); if (b) return { blank: b };
    if (e.closest('.rs-src')) return { tray: true };
    return null;
  }
  function hot(tg) { if (!S) return; $all('.rs-drop').forEach(function (x) { x.classList.remove('rs-drop'); }); if (tg && tg.blank) tg.blank.classList.add('rs-drop'); }
  document.addEventListener('pointerdown', function (e) {
    if (e.button != null && e.button !== 0) return;
    var src = dragSrc(e.target); if (!src) return;
    drag = { src: src, x: e.clientX, y: e.clientY, on: false, ghost: null, id: e.pointerId };
    if (src.kind === 'term') e.stopPropagation();        // 不让文书卡跟着被拖走
  }, true);
  ['mousedown', 'touchstart'].forEach(function (ev) { document.addEventListener(ev, function (e) { if (S && e.target.closest && e.target.closest('.rs-term')) { var card = e.target.closest('.file'); if (!card || card.classList.contains('in-read')) e.stopPropagation(); } }, true); });
  document.addEventListener('pointermove', function (e) {
    if (S && S.holdG) { S.holdG.style.left = e.clientX + 'px'; S.holdG.style.top = e.clientY + 'px'; }
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.on) {
      if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < 6) return;
      drag.on = true; if (S && S.holdG) dropHold(); var g = document.createElement('div'); g.className = 'rs-ghost' + (S && S.stick ? ' rs-ghost-y' : ''); g.textContent = drag.src.v; document.body.appendChild(g); drag.ghost = g;
      document.body.classList.add('rs-dragging');
    }
    e.preventDefault();
    drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px';
    hot(dropAt(e.clientX, e.clientY));
  }, true);
  function dragEnd(e, cancel) {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    var d = drag; drag = null; document.body.classList.remove('rs-dragging'); hot(null);
    if (d.ghost) d.ghost.remove();
    if (!d.on || !S) return;
    eatClick = Date.now() + 350;                          // 拖过之后,随后那一下 click 不算
    if (cancel) return;
    var tg = dropAt(e.clientX, e.clientY), id = termId(d.src.v);
    if (d.src.kind === 'term') { addTerm(d.src.v, d.src.t); d.src.el.classList.add('rs-term-got'); }
    if (tg && tg.blank) {
      if (d.src.kind === 'blank' && tg.blank === d.src.el) return;
      // 从一个空拖到另一个空:是把这张签搬过去,原来那格空出来,不是复制一份(用户 2026-12-18)。
      // 目标那格本来就有签:两张对调,谁也不回词条区。
      if (d.src.kind === 'blank') {
        var from = d.src.el, fid = from.dataset.fill, tid = tg.blank.dataset.fill;
        var cf = S.chips[fid], ct = (tid && tid !== fid) ? S.chips[tid] : null;
        if (!cf) return;
        if (tg.blank.dataset.type !== cf.t || (ct && from.dataset.type !== ct.t)) { place(tg.blank, cf); return; }   // 格式对不上:照旧弹提示,两边都不动
        clearBlank(from); clearBlank(tg.blank);
        place(tg.blank, cf); if (ct) place(from, ct);
        updateCnt(); changed(); return;
      }
      place(tg.blank, S.chips[id]);
    }
    else if (d.src.kind === 'blank') { clearBlank(d.src.el); updateCnt(); changed(); }   // 从空格拖出来、没落到别的空格 → 取回
  }
  document.addEventListener('pointerup', function (e) { dragEnd(e, false); }, true);
  document.addEventListener('pointercancel', function (e) { dragEnd(e, true); }, true);
  document.addEventListener('click', function (e) { if (Date.now() < eatClick) { eatClick = 0; e.stopPropagation(); e.preventDefault(); return; }
    if (S && S.holdG && !(e.target.closest && e.target.closest('.rs-blank, .rs-term'))) dropHold(); }, true);   // 手上拿着黄签时点到别处:放下

  function doCheck() {
    var wrong = [];
    $all('.rs-blank').forEach(function (b) { var c = S.chips[b.dataset.fill]; b.classList.remove('rs-ok', 'rs-bad'); if (c && c.v === S.data.blanks[b.dataset.b].ans) b.classList.add('rs-ok'); else { b.classList.add('rs-bad'); wrong.push(b.dataset.b); } });
    if (wrong.length) { if (S.paged) { var wp = pageOfBlank(wrong[0]); if (wp >= 0) showPage(wp); }   // 翻到第一处不对的那一页
      showToast('第 ' + wrong.join('、') + ' 处对不上——点那格可取回重来。', 'bad'); return; }
    showToast(S.data.doneToast || '七处补齐，复原件封存。', 'good');
    $('#rsCheck').setAttribute('disabled', ''); $('#rsCheck').textContent = '已复原 ✓';
    var done = S.onDone; setTimeout(function () { writePs(function () { if (done) done(); }); }, 1200);
  }

  function ensureToast() { var t = document.getElementById('rsToast'); if (!t) { t = document.createElement('div'); t.id = 'rsToast'; t.className = 'rs-toast'; document.body.appendChild(t); } return t; }

  // 文书红词条点选 → 收进词条区（捕获阶段，先于文书卡的点击处理；stopPropagation 不触发「大字版」）
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('.rs-term') : null;
    if (!t || !S) return;
    // 暂存区缩略图(.file 但非 .in-read)里的词条不可点抽——抽词只在预览/阅读区(.in-read)。
    // 此处放行冒泡：点缩略图上的词条＝照常选中/打开那份文书，而非拾取。
    var card = t.closest('.file');
    if (card && !card.classList.contains('in-read')) return;
    e.stopPropagation(); e.preventDefault();   // 点词条只抽词：不冒泡到文书卡 → 不触发大字版/阅读
    if (S.noTray) { hold(t.dataset.v, t.dataset.type, e.clientX, e.clientY); return; }
    addTerm(t.dataset.v, t.dataset.type);
    t.classList.add('rs-term-got');
  }, true);

  window.MP_RESTORE = {
    active: false,
    mount: function (data, opts) {
      opts = opts || {};
      var host = opts.container || document.getElementById('boardWrap');
      if (!host) return;
      this.active = true;
      build(host, data, function () { window.MP_RESTORE.active = false; if (opts.onDone) opts.onDone(); }, opts);
    },
    addTerm: function (v, type) { addTerm(v, type); },
    /* 跳步(调试面板):替玩家贴一个空。挑第一个没贴或贴错的空,把该贴的词取来贴上;都贴对了就等它自己核对、化字。 */
    step: function () {
      if (!S) return false; if (S.locked) return 'wait';
      var bl = $all('.rs-blank').sort(function (a, b) { return (+a.dataset.b) - (+b.dataset.b); });
      for (var i = 0; i < bl.length; i++) {
        var b = bl[i], d = S.data.blanks[b.dataset.b], c = S.chips[b.dataset.fill]; if (!d || (c && c.v === d.ans)) continue;
        if (S.paged) { var pg = pageOfBlank(b.dataset.b); if (pg >= 0 && pg !== S.pg) showPage(pg); }
        addTerm(d.ans, b.dataset.type); var ch = S.chips[termId(d.ans)]; if (!ch) return false;
        ch.t = b.dataset.type; return place(b, ch) ? 'blank' : false;
      }
      return 'wait';
    },
    page: function (i) { if (S && S.pages) showPage(i); },                       // 翻到信纸的第 i 页(外面的本子翻页用)
    pageInfo: function () { return S && S.pages ? { i: S.pg, n: S.pages.length } : { i: 0, n: 1 }; },
    isExtracted: function (v) { return !!(S && S.chips[termId(v)]); },   // 文书重渲时据此给已拾取词条补 -got
    /* 存档：已取的词条(含顺序) + 各空格填的词条值。读档时 setState 原样摆回。 */
    getState: function () {
      if (!S) return null;
      var chips = Object.keys(S.chips).map(function (k) { return { v: S.chips[k].v, t: S.chips[k].t }; }), fills = {};
      S.root.querySelectorAll('.rs-blank').forEach(function (b) { var c = b.dataset.fill && S.chips[b.dataset.fill]; if (c) fills[b.dataset.b] = c.v; });
      return { chips: chips, fills: fills };
    },
    setState: function (st) {
      if (!S || !st) return;
      var cb = S.onChange; S.onChange = null;   // 恢复过程不触发存档回调
      (st.chips || []).forEach(function (c) { addTerm(c.v, c.t); });
      Object.keys(st.fills || {}).forEach(function (n) {
        var b = S.root.querySelector('.rs-blank[data-b="' + n + '"]'), c = S.chips[termId(st.fills[n])];
        if (!b || !c) return;
        var chip = S.root.querySelector('.rs-chip[data-id="' + c.id + '"]');
        b.dataset.fill = c.id; b.classList.add('rs-filled');
        b.innerHTML = '<span class="rs-bno">' + cnoFor(b) + '</span><span class="rs-chiptxt">' + c.v + '</span>';
        if (chip) chip.classList.add('rs-used');
      });
      updateCnt(); S.onChange = cb;
    },
    unmount: function () { this.active = false; if (S && S.holdG) dropHold(); S = null; var h = document.getElementById('boardWrap'); var r = h && h.querySelector('.rs-root'); if (r) r.remove(); }
  };
})();
