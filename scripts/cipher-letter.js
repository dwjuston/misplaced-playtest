/* 暗语信(宗五·金戒):一封看似寻常的养病近况,词块全部打乱,玩家拼回六句;
   拼对的一刻,每句第三个字竖着加粗连成一列(戒指在我手上),停一会儿,再恢复成一封普通的信。
   用法: MP_CIPHER.open({ onDone:fn })。数据见 LINES:每句按自然词组切块,句中逗号附在前一块上,句末标点预先印在信纸上。
   规则:六句一起乱;句子落在哪一行都算对(玩家无从知道行序),拼完后信纸自己把行序理顺,再亮出那一列。 */
(function (w) {
  'use strict';
  var LINES = [   // 词块尽量大、不留单字块(用户 2026-11-23:原来 31 块、有单字块,自己都排不对)
    { chunks: ['我已戒酒', '三月，', '遵医嘱，', '未敢', '破例'], end: '。' },
    { chunks: ['左手指节', '逢阴雨', '仍隐隐作痛'], end: '。' },
    { chunks: ['人还在此间', '静养，', '哪里也', '去不得'], end: '。' },
    { chunks: ['勿念我，', '起居', '有人照看'], end: '。' },
    { chunks: ['已经手的', '旧卷，', '随筒送还'], end: '。' },
    { chunks: ['文书上所注', '疑点，', '另纸附后'], end: '。' }
  ];
  var KEY = 3;   // 每句第 3 个字
  var CSS =
    '#mpCipher{position:fixed;inset:0;z-index:9000;background:transparent;display:flex;align-items:center;justify-content:center;font-family:"NanoOldSong","Songti SC","STSong","SimSun","Noto Serif CJK SC",serif;opacity:0;transition:opacity .35s}' +
    '#mpCipher.in{opacity:1}' +
    /* 信纸摆在桌面上写,不罩暗底(用户 2026-12-21:「暗语信应该摆在桌子上，而不是浮在暗底屏幕上」);写的时候桌上别的文书先让开 */
    '.mp-cipher-on #canvas .file{opacity:0 !important;pointer-events:none !important;transition:opacity .35s}' +
    '#mpCipher .cl-wrap{display:flex;gap:30px;align-items:center;flex:none;width:980px;transform-origin:50% 50%}' +
    '#mpCipher .cl-paper{width:560px;min-height:470px;padding:34px 36px 26px;box-sizing:border-box;background:#efe4c8;background-image:linear-gradient(#efe4c8,#e6d8b6);box-shadow:0 2px 3px rgba(0,0,0,.35),0 10px 22px rgba(0,0,0,.42);color:#2a1d12;border-radius:2px}' +
    '#mpCipher .cl-hd{font-size:15px;letter-spacing:4px;opacity:.6;margin-bottom:18px}' +
    '#mpCipher .cl-row{position:relative;display:flex;align-items:center;min-height:50px;margin:0 0 8px;padding:0 6px;border-bottom:1px solid rgba(60,40,20,.28);cursor:pointer;transition:background .2s,top .7s ease}' +
    '#mpCipher .cl-row.drop,#mpCipher .cl-pool.drop{background:rgba(180,140,60,.3);outline:2px dashed rgba(122,20,8,.55)}' +
    '#mpCipher .cl-fly{position:fixed;left:0;top:0;z-index:9100;pointer-events:none;transform-origin:0 0;padding:0 12px;background:#f6ecd2;color:#2a1d12;box-shadow:0 8px 18px rgba(0,0,0,.55);border:1px solid rgba(60,40,20,.4);font-size:24px;line-height:44px;border-radius:3px;white-space:nowrap}' +
    '#mpCipher .cl-row.act{background:rgba(180,140,60,.16)}' +
    '#mpCipher .cl-row.bad{animation:cl-shake .4s}' +
    '#mpCipher .cl-row .cl-end{margin-left:0;font-size:24px;opacity:.55}' +
    '#mpCipher .cl-ck{touch-action:none;user-select:none;-webkit-user-select:none;display:inline-block;font-size:24px;line-height:44px;cursor:pointer;border-radius:3px;transition:background .15s}' +
    '#mpCipher .cl-row .cl-ck:hover{background:rgba(120,60,30,.14)}' +
    '#mpCipher .cl-pool{width:390px;display:flex;flex-wrap:wrap;gap:10px;align-content:flex-start;padding-top:8px}' +
    '#mpCipher .cl-pool .cl-ck{padding:0 12px;background:#e9dcbc;color:#2a1d12;box-shadow:0 3px 8px rgba(0,0,0,.45);border:1px solid rgba(60,40,20,.3)}' +
    '#mpCipher .cl-pool .cl-ck:hover{background:#f6ecd2}' +
    '#mpCipher .cl-tip{width:390px;margin-top:16px;color:#d9c9a4;font-size:15px;line-height:1.7;opacity:.85}' +
    '#mpCipher .cl-ch{display:inline-block;width:1em;text-align:center;transition:color .5s,font-weight .1s,transform .5s,text-shadow .5s}' +
    '#mpCipher.lit .cl-ch.k{font-weight:900;color:#7a1408;transform:scale(1.18);text-shadow:0 0 1px #7a1408}' +
    '#mpCipher.done .cl-row{cursor:default;border-bottom-color:transparent}' +
    '#mpCipher .cl-go{display:none;margin-top:18px;padding:8px 26px;font:inherit;font-size:17px;letter-spacing:4px;background:#3a2414;color:#f0e4c8;border:1px solid #9a7a3e;border-radius:6px;cursor:pointer}' +
    '#mpCipher.done .cl-go{display:inline-block}' +
    '#mpCipher.done .cl-pool,#mpCipher.done .cl-tip{visibility:hidden}' +
    '@keyframes cl-shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}';
  var ROW_H = 58;

  function open(opts) {
    opts = opts || {};
    if (document.getElementById('mpCipher')) return;
    if (!document.getElementById('mpCipherCss')) { var st = document.createElement('style'); st.id = 'mpCipherCss'; st.textContent = CSS; document.head.appendChild(st); }
    var root = document.createElement('div'); root.id = 'mpCipher';
    root.innerHTML = '<div class="cl-wrap"><div class="cl-paper"><div class="cl-hd">致 我的朋友，</div><div class="cl-rows"></div><button class="cl-go">装进筒里</button></div>' +
      '<div><div class="cl-pool"></div><div class="cl-tip">把词拖到信纸上，拼回六句话。落在两个词之间就插在那里；拖回这边可以拿回来。</div></div></div>';
    document.body.appendChild(root); document.documentElement.classList.add('mp-cipher-on');
    var rowsEl = root.querySelector('.cl-rows'), poolEl = root.querySelector('.cl-pool');
    var targets = LINES.map(function (l) { return l.chunks.join(''); });
    var rows = LINES.map(function () { return []; });   // 每行已放的词块 id
    var all = []; LINES.forEach(function (l, li) { l.chunks.forEach(function (c, ci) { all.push({ id: li + '-' + ci, t: c }); }); });
    var byId = {}; all.forEach(function (c) { byId[c.id] = c; });
    var pool = all.map(function (c) { return c.id; });
    for (var i = pool.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var x = pool[i]; pool[i] = pool[j]; pool[j] = x; }
    var act = 0, locked = false;

    function rowText(r) { return rows[r].map(function (id) { return byId[id].t; }).join(''); }
    function chars(t, mark) { var n = 0, h = ''; for (var k = 0; k < t.length; k++) { n++; h += '<span class="cl-ch' + (mark && n === KEY ? ' k' : '') + '">' + t[k] + '</span>'; } return h; }
    function draw() {
      rowsEl.innerHTML = '';
      rows.forEach(function (r, ri) {
        var d = document.createElement('div'); d.className = 'cl-row' + (ri === act && !locked ? ' act' : ''); d.dataset.r = ri;
        if (locked) d.innerHTML = '<span class="cl-ck">' + chars(rowText(ri), true) + '</span>';
        else r.forEach(function (id) { var s = document.createElement('span'); s.className = 'cl-ck'; s.dataset.id = id; s.innerHTML = chars(byId[id].t, false); d.appendChild(s); });
        var e = document.createElement('span'); e.className = 'cl-end'; e.textContent = LINES[ri].end; d.appendChild(e);
        rowsEl.appendChild(d);
      });
      poolEl.innerHTML = '';
      pool.forEach(function (id) { var s = document.createElement('span'); s.className = 'cl-ck'; s.dataset.id = id; s.textContent = byId[id].t; poolEl.appendChild(s); });
    }
    function check() {
      if (pool.length) return;
      var left = targets.slice(), map = [], bad = [];
      rows.forEach(function (r, ri) { var k = left.indexOf(rowText(ri)); if (k < 0) bad.push(ri); else { map[ri] = targets.indexOf(left[k]); left[k] = null; } });
      if (bad.length) { bad.forEach(function (ri) { var el = rowsEl.children[ri]; if (el) { el.classList.remove('bad'); void el.offsetWidth; el.classList.add('bad'); } }); return; }
      locked = true; draw(); root.classList.add('done');
      /* 行序理顺:每行滑到它该在的位置 */
      var moved = false;
      [].forEach.call(rowsEl.children, function (el, ri) { var dy = (map[ri] - ri) * ROW_H; if (dy) { moved = true; el.style.top = dy + 'px'; } });
      setTimeout(function () { root.classList.add('lit'); setTimeout(function () { root.classList.remove('lit'); }, 2600); }, moved ? 1100 : 500);
    }
    /* ——— 拖动:pointer 事件;坐标全用屏幕坐标(getBoundingClientRect 已含整体缩放),飞行词块单独按 k 缩放 ——— */
    var drag = null, swallow = false;
    function rectOf(el) { return el.getBoundingClientRect(); }
    function findTarget(x, y) {
      var pr = rectOf(poolEl);
      if (x >= pr.left && x <= pr.right && y >= pr.top - 20 && y <= pr.bottom + 20) return { pool: true };
      var best = -1, bd = 1e9;
      [].forEach.call(rowsEl.children, function (el, ri) {
        var r = rectOf(el), h = r.height * 0.5 + 4;
        if (x < r.left - 30 || x > r.right + 30) return;
        var d = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
        if (d <= h && d < bd) { bd = d; best = ri; }
      });
      return best < 0 ? null : { row: best };
    }
    function insertIndex(ri, x) {
      var n = 0, cks = rowsEl.children[ri].querySelectorAll('.cl-ck');
      [].forEach.call(cks, function (c) { var r = rectOf(c); if (r.left + r.width / 2 < x) n++; });
      return n;
    }
    function mark(t) {
      poolEl.classList.toggle('drop', !!(t && t.pool));
      [].forEach.call(rowsEl.children, function (el, ri) { el.classList.toggle('drop', !!(t && t.row === ri)); });
    }
    root.addEventListener('pointerdown', function (ev) {
      if (locked || drag || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
      var ck = ev.target.closest('.cl-ck'); if (!ck || !ck.dataset.id) return;
      var par = ck.parentNode, from = par === poolEl ? { pool: true } : { row: +par.dataset.r };
      drag = { id: ck.dataset.id, from: from, pid: ev.pointerId, x0: ev.clientX, y0: ev.clientY, on: false, rect: rectOf(ck), el: ck };
      try { root.setPointerCapture(ev.pointerId); } catch (e) {}
    });
    root.addEventListener('pointermove', function (ev) {
      if (!drag || ev.pointerId !== drag.pid) return;
      if (!drag.on) {
        if (Math.hypot(ev.clientX - drag.x0, ev.clientY - drag.y0) < 6) return;
        drag.on = true;
        var par = drag.el.parentNode;
        drag.k = drag.rect.width / (drag.el.offsetWidth || drag.rect.width) || 1;
        if (drag.from.pool) { drag.fromIdx = pool.indexOf(drag.id); pool.splice(drag.fromIdx, 1); }
        else { drag.fromIdx = rows[drag.from.row].indexOf(drag.id); rows[drag.from.row].splice(drag.fromIdx, 1); }
        var f = document.createElement('div'); f.className = 'cl-fly'; f.textContent = byId[drag.id].t;
        f.style.transform = 'scale(' + drag.k + ')'; root.appendChild(f); drag.fly = f;
        drag.ox = drag.x0 - drag.rect.left; drag.oy = drag.y0 - drag.rect.top;
        draw();
      }
      drag.fly.style.left = (ev.clientX - drag.ox) + 'px'; drag.fly.style.top = (ev.clientY - drag.oy) + 'px';
      drag.tg = findTarget(ev.clientX, ev.clientY); mark(drag.tg);
    });
    function endDrag(ev, cancel) {
      if (!drag || ev.pointerId !== drag.pid) return;
      var d = drag; drag = null;
      try { root.releasePointerCapture(d.pid); } catch (e) {}
      if (!d.on) return;
      swallow = true; setTimeout(function () { swallow = false; }, 0);
      d.fly.remove(); mark(null);
      var t = cancel ? null : findTarget(ev.clientX, ev.clientY);
      if (!t) { if (d.from.pool) pool.splice(Math.min(d.fromIdx, pool.length), 0, d.id); else rows[d.from.row].splice(Math.min(d.fromIdx, rows[d.from.row].length), 0, d.id); draw(); return; }
      if (t.pool) pool.push(d.id);
      else { rows[t.row].splice(insertIndex(t.row, ev.clientX), 0, d.id); act = t.row; }
      draw(); check();
    }
    root.addEventListener('pointerup', function (ev) { endDrag(ev, false); });
    root.addEventListener('pointercancel', function (ev) { endDrag(ev, true); });
    root.addEventListener('click', function (ev) {
      if (swallow) return;
      var t = ev.target;
      if (t.classList.contains('cl-go')) { root.classList.remove('in'); document.documentElement.classList.remove('mp-cipher-on'); setTimeout(function () { root.remove(); if (opts.onDone) opts.onDone(); }, 350); return; }
      if (locked) return;
      var ck = t.closest('.cl-ck'), row = t.closest('.cl-row');
      if (ck && ck.parentNode === poolEl) { pool.splice(pool.indexOf(ck.dataset.id), 1); rows[act].push(ck.dataset.id); draw(); check(); return; }
      if (ck && row) { var ri = +row.dataset.r, id = ck.dataset.id; rows[ri].splice(rows[ri].indexOf(id), 1); pool.push(id); act = ri; draw(); return; }
      if (row) { act = +row.dataset.r; draw(); }
    });
    var wrapEl = root.querySelector('.cl-wrap');
    function fit() {   // 对着桌面那一块摆(不是整个窗口):信纸落在垫子上,词条在右边的桌面上、邮筒下面
      var cv = document.getElementById('canvas'), r = cv ? cv.getBoundingClientRect() : null, W0 = w.innerWidth, H0 = w.innerHeight;
      if (r && r.width > 200) { root.style.left = r.left + 'px'; root.style.top = r.top + 'px'; root.style.right = 'auto'; root.style.bottom = 'auto'; root.style.width = r.width + 'px'; root.style.height = r.height + 'px'; W0 = r.width; H0 = r.height; }
      var k = Math.min(1, (H0 - 24) / 560, (W0 - 24) / 1000); wrapEl.style.transform = 'scale(' + k + ')';
    }
    fit(); w.addEventListener('resize', fit);
    draw(); void root.offsetWidth; root.classList.add('in');
    return { solve: function () { rows = LINES.map(function (l, li) { return l.chunks.map(function (c, ci) { return li + '-' + ci; }); }); pool = []; draw(); check(); } };
  }
  w.MP_CIPHER = { open: open, LINES: LINES };
})(window);
