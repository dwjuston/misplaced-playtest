/* ===========================================================
   archive-catalog.js — 独立·只读「案卷总览」模块（供沙盘等非归档页复用）
   依赖：VOLUMES（archive-vols.js 全局）+ localStorage 完成记录。
   页面需备好浮层骨架：#catOverlay > .arch-panel > (#catIndex.arch-index + #catReader.arch-reader)，
   以及一枚入口（点它调用 ArchiveCatalog.open）。样式见 archive-catalog.css。
   渲染逻辑与 archive-multi.js 的总览一致，但去掉「前往此卷」等游戏内跳转（沙盘中只读查阅）。
   =========================================================== */
(function () {
  'use strict';
  if (typeof VOLUMES === 'undefined') return;
  var $ = function (id) { return document.getElementById(id); };

  var CK_LABEL = {
    letter: 'LETTERA', ticket: 'BIGLIETTO', news: 'GAZZETTA', regulation: 'REGOLAMENTO',
    register: 'REGISTRO', report: 'RAPPORTO', note: 'VERBALE', notice: 'AVVISO',
    guide: 'GUIDA TURISTICA', transcript: 'INTERROGATORIO'
  };
  var OFFICIAL_KINDS = { note: 1, register: 1, report: 1, regulation: 1, notice: 1, transcript: 1 };
  function isOfficialDoc(d) { return !!(d && d.official !== false && OFFICIAL_KINDS[d.kind]); }
  function sealHTML(d) { return isOfficialDoc(d) ? '<div class="f-seal">' + (MP.L(d.seal) || MP.L(d.origin) || '') + '</div>' : ''; }

  function volEntries(idx) {
    var v = VOLUMES[idx]; if (!v) return [];
    return v.catalog.entries.map(function (e) {
      return { no: e.no, title: e.title, note: e.note,
        doc: v.docs.find(function (d) { return v.correct[d.id] === e.id; }) };
    });
  }
  var isMapVol = function (i) { var v = VOLUMES[i]; return !!(v && v.board && v.board.mode === 'map'); };

  /* 全文正文（与 archive-multi.js fullBody 一致） */
  function ticketRoute(d) {
    var zh = MP.getLang() === 'zh';
    return '<div class="t-route"><span>' + MP.L(d.from) + '</span>' + (zh ? '<i>' + d.from.en + '</i>' : '') +
      '<b>→</b>' +
      '<span>' + MP.L(d.to) + '</span>' + (zh ? '<i>' + d.to.en + '</i>' : '') + '</div>';
  }
  function regW(t) { var w = 0; String(t || '').split('').forEach(function (ch) { w += /[\u3000-\u9fff\uff00-\uffef]/.test(ch) ? 1 : 0.55; }); return w; }
  function regRows(d) {   // 登记表：cols 的分栏对齐（真表），其余标目领起一段（成文的）
    var w = 0;
    if (d.cols) d.lines.forEach(function (l) { if (!l.brk) w = Math.max(w, regW(MP.L(l.main))); });
    var st = d.cols ? ' style="--regw:' + (w + 0.7).toFixed(2) + 'em"' : '';
    return d.lines.map(function (l) {
      return l.brk ? '' : '<p class="reg-row' + (d.cols ? ' reg-col' : '') + '"' + st + '><b class="reg-main">' +
        MP.L(l.main) + '</b>' + (d.cols ? '' : '\u3000') + MP.L(l.note) + '</p>';
    }).join('');
  }
  function fullBody(d) {
    var kicker = d.kicker ? '<div class="doc-kicker">' + MP.L(d.kicker) + '</div>' : '';
    var sign = d.sign ? '<div class="f-sign">' + MP.L(d.sign) + '</div>' : '';
    switch (d.kind) {
      case 'letter':
        return d.paras.map(function (p) { return '<p>' + MP.L(p) + '</p>'; }).join('') + sign;
      case 'ticket':
        return '' +
          '<div class="t-net">' + MP.L(d.net || '') + '</div>' +
          '<div class="t-cls">' + MP.L(d.cls || '') + '</div>' +
          ticketRoute(d) +
          '<div class="t-train">' + MP.L(d.train || '') + '</div>' +
          (d.note ? '<p class="t-note">' + MP.L(d.note) + '</p>' : '') +
          '<div class="t-foot">' + [MP.L(d.date), MP.L(d.no), MP.L(d.kindline)].filter(Boolean).join('　') + '</div>';
      case 'register':
        return (d.sub ? '<div class="doc-kicker">' + MP.L(d.sub) + '</div>' : '') +
          regRows(d);
      case 'report':
        return '<ol class="rep-list">' + d.items.map(function (it) { return '<li>' + MP.L(it) + '</li>'; }).join('') + '</ol>' +
          (d.tail ? '<p class="rep-tail">' + MP.L(d.tail) + '</p>' : '');
      case 'transcript':
        return (d.sub ? '<div class="doc-kicker">' + MP.L(d.sub) + '</div>' : '') +
          '<div class="qa-list">' + d.qa.map(function (x) {
            return (x.q ? '<div class="qa-q"><b>' + MP.t('qa.q') + '</b><span>' + MP.L(x.q) + '</span></div>' : '') +
                   (x.a ? '<div class="qa-a"><b>' + MP.t('qa.a') + '</b><span>' + MP.L(x.a) + '</span></div>' : '');
          }).join('') + '</div>';
      default:
        return kicker + d.paras.map(function (p) { return '<p>' + MP.L(p) + '</p>'; }).join('') + sign;
    }
  }

  /* 完成记录（与存档契约同键） */
  function curSlot() { try { var s = localStorage.getItem('missplaced_active_slot'); return (s === '1' || s === '2') ? s : '1'; } catch (e) { return '1'; } }
  function completedSet() {
    var set = {};
    try { JSON.parse(localStorage.getItem('missplaced_s' + curSlot() + '_archive_v1') || '[]').forEach(function (i) { set[+i] = 1; }); } catch (e) {}
    return set;
  }

  function showDoc(volIdx, ei) {
    document.querySelectorAll('.arch-entry').forEach(function (r) {
      r.classList.toggle('active', +r.dataset.vol === volIdx && +r.dataset.ei === ei); });
    var d = (volEntries(volIdx)[ei] || {}).doc;
    var reader = $('catReader');
    if (!d) { reader.innerHTML = ''; return; }   // ① 无对应文件：留空，不再显示「（无对应文件）」占位行
    var pn = ((volIdx + ei) % 3) + 1;
    reader.innerHTML =
      '<div class="file af af-p' + pn + ' ' + (d.kind === 'ticket' ? 'card-ticket' : 'card-letter') + ' k-' + d.kind + '">' +
        '<div class="file-inner">' +
          '<span class="f-tag">' + MP.L(d.tag) + '</span>' +
          '<div class="f-ck">' + (MP.L(d.ck) || CK_LABEL[d.kind] || 'DOCUMENTO') + '</div>' +
          (d.title ? '<div class="f-title">' + MP.L(d.title) + '</div>' : '') +
          (d.cap ? '<div class="f-cap">' + MP.L(d.cap) + '</div>' : '') +
          '<div class="f-rule"></div>' +
          '<div class="f-scroll"><div class="f-body">' + fullBody(d) + '</div></div>' +
          sealHTML(d) +
        '</div>' +
      '</div>';
    reader.scrollTop = 0;
  }
  function showMap(volIdx) {
    document.querySelectorAll('.arch-entry').forEach(function (r) {
      r.classList.toggle('active', +r.dataset.vol === volIdx && r.dataset.map === '1'); });
    var v = VOLUMES[volIdx], reader = $('catReader'), b = v && v.board;
    if (!b || b.mode !== 'map') { reader.innerHTML = '<div class="arch-empty">' + MP.t('ov.noMap') + '</div>'; return; }
    var stations = b.points.map(function (p) {
      return '<span class="am-station" style="left:' + (p.x / b.map.w * 100) + '%;top:' + (p.y / b.map.h * 100) + '%">' + MP.L(p.station) + '</span>'; }).join('');
    reader.innerHTML = '<div class="arch-map"><img src="' + b.map.img + '" alt="' + MP.t('dd.mapStations') + '">' + stations + '</div>';
    reader.scrollTop = 0;
  }

  function renderOverview(focusVol) {
    var wrap = $('catIndex'); if (!wrap) return;
    var done = completedSet();
    wrap.innerHTML = '';
    VOLUMES.forEach(function (v, idx) {
      var isDone = !!done[idx];
      var block = document.createElement('div');
      block.className = 'arch-vol' + (isDone ? ' done' : ' locked');
      block.dataset.vol = idx;
      var top = document.createElement('div'); top.className = 'arch-vol-top';
      top.innerHTML =
        '<div class="arch-vol-tt">' +
          '<div class="arch-vol-h">' + v.meta.fascicolo + '</div>' +
          '<div class="arch-vol-t">' + MP.L(v.catalog.volume) + '</div>' +
        '</div>';
      block.appendChild(top);
      if (isMapVol(idx)) {
        var row = document.createElement('div');
        row.className = 'arch-entry arch-entry-map' + (isDone ? '' : ' locked');
        row.dataset.vol = idx; row.dataset.map = '1';
        row.innerHTML = '<span class="ae-t">' + MP.t('dd.mapStations') + '</span>' + (isDone ? '' : '<span class="ae-lock">' + MP.t('ov.unfiled') + '</span>');
        if (isDone) row.addEventListener('click', function () { showMap(idx); });
        block.appendChild(row);
      } else {
        v.catalog.entries.forEach(function (e, ei) {
          var row = document.createElement('div');
          row.className = 'arch-entry' + (isDone ? '' : ' locked');
          row.dataset.vol = idx; row.dataset.ei = ei;
          row.innerHTML = '<span class="ae-no">' + MP.entryNo(e.no) + '</span><span class="ae-t">' + MP.L(e.title) + '</span>' +
            (isDone ? '' : '<span class="ae-lock">' + MP.t('ov.unfiled') + '</span>');
          if (isDone) row.addEventListener('click', function () { showDoc(idx, ei); });
          block.appendChild(row);
        });
      }
      wrap.appendChild(block);
    });
    // 右栏默认：定位卷若已归档 → 其首条；否则首个已归档卷；皆无 → 空提示
    var firstDone = -1;
    for (var i = 0; i < VOLUMES.length; i++) { if (done[i]) { firstDone = i; break; } }
    var pick = (focusVol != null && done[focusVol]) ? focusVol : firstDone;
    if (pick >= 0) { isMapVol(pick) ? showMap(pick) : showDoc(pick, 0); }
    else $('catReader').innerHTML = '<div class="arch-empty">' + MP.t('ov.emptyArchive') + '</div>';
    requestAnimationFrame(function () {
      var target = wrap.querySelector('.arch-vol[data-vol="' + (pick >= 0 ? pick : 0) + '"]');
      if (target) wrap.scrollTop = Math.max(0, target.offsetTop - wrap.offsetTop - 12);
    });
  }

  /* ---------- 卷宗夹（dossier-dock.js）：只读模式，无「前往此卷」 ---------- */
  function boot() {
    if (!window.DossierDock || !$('catOverlay')) return;
    DossierDock.init({
      overlay: 'catOverlay', spineWrap: 'catTabs',
      index: 'catIndex', reader: 'catReader',
      volumes: VOLUMES,
      isDone: function (i) { return !!completedSet()[i]; },
      currentVol: function () { return 0; },
      showDoc: showDoc,
      goVolume: null,
      canReread: function () { return !(window.__mpSbReread && window.__mpSbReread()); },   // 沙盘(卷四)页总览提供「重阅」入口；但重阅进行中(sbRereadActive)不出，避免套娃(与归档页 !rereadActive 一致)
      onReread: function (vol) {                  // 跨页重阅：写重阅标记，回归档页/沙盘页 boot 消费，播完回前沿(沙盘)
        var slot = curSlot();
        try { localStorage.setItem('missplaced_s' + slot + '_reread_v1', JSON.stringify({ vol: vol, returnVol: 3 })); } catch (e) {}
        if (window.DossierDock) {
          if (DossierDock.after) DossierDock.after(null);
          if (DossierDock.isOpen && DossierDock.isOpen()) DossierDock.close();
        }
        setTimeout(function () {
          if (vol === 3) {   // 重阅卷四本卷 → 重载沙盘（沙盘 boot 读 reread 标记进入重阅态）
            if (typeof __mpNav === 'function') __mpNav('sandbox', 'sandbox.html'); else location.href = 'sandbox.html';
          } else {           // 重阅其它卷 → 归档页 boot 读标记重阅，结束后回前沿(沙盘)
            if (typeof __mpNav === 'function') __mpNav('archive', 'archive.html'); else location.href = 'archive.html';
          }
        }, 300);
      },
      blocked: function () {
        var p = $('pause');
        return !!(p && p.classList.contains('show'));
      }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.ArchiveCatalog = {
    open: function (f) { window.DossierDock && DossierDock.open(f); },
    close: function () { window.DossierDock && DossierDock.close(); },
    isOpen: function () { return !!(window.DossierDock && DossierDock.isOpen()); }
  };
})();
