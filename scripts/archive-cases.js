/* ===========================================================
   错置 / Misplaced — 宗(case)解析器
   -----------------------------------------------------------
   各宗数据文件(archive-vols.js / archive-vols-case2.js / …)只「注册」到
   window.MP_CASES[n]，本文件在它们全部加载后统一解析「激活哪一宗」，
   并挂出引擎沿用的全局：VOLUMES / ENDING / MP_ACTIVE_CASE / MP_SANDBOX_VOL。
   → 引擎各处对 VOLUMES / ENDING 的裸引用改读这里挂出的全局，无需逐处改。
   选宗：URL ?case=N 优先并记忆到 localStorage('mp_active_case')；否则读记忆；默认 1。
   必须在 archive-vols*.js 之后、archive-multi.js(及其它消费方)之前加载。
   宗三以后新增：加一个 archive-vols-caseN.js 注册 MP_CASES[N] 即可，本文件无需改。
   =========================================================== */
(function (w) {
  var cases = w.MP_CASES || (w.MP_CASES = {});
  var active = 1;
  try {
    var m = /[?&]case=(\d+)/.exec(w.location && w.location.search || '');
    if (m) { active = parseInt(m[1], 10); try { localStorage.setItem('mp_active_case', String(active)); } catch (e) {} }
    else { var s = parseInt(localStorage.getItem('mp_active_case'), 10); if (s) active = s; }
  } catch (e) {}
  if (!cases[active]) active = 1;

  var c = cases[active] || { id: 1, volumes: [], ending: { href: 'mirror.html', delay: 3200 }, sandboxVolIndex: -1 };
  w.VOLUMES = c.volumes || [];
  w.ENDING = c.ending || { href: 'mirror.html', delay: 3200 };
  w.CASE_OUTRO = c.outroCloze || null;                 // 宗末填空「结案要略」（有则在末过场后、终局前补全）
  w.MP_ACTIVE_CASE = c.id || active;
  w.MP_SANDBOX_VOL = (typeof c.sandboxVolIndex === 'number') ? c.sandboxVolIndex : -1;
  w.MP_CASE = c;

  /* 非第一宗：按用户决定「字体用系统替身」—— 在归档页加系统字占位样式(可随时撤回)。
     仅覆盖正文字族，不动布局骨架；第一宗保持现成美术字体不变。
     同时把顶栏案号(ui.casebar)改成本宗标题，并随语言切换更新。 */
  if (w.MP_ACTIVE_CASE !== 1) {
    try {
      var de = w.document && w.document.documentElement;
      if (de) {
        de.classList.add('mp-case-sysfont');
        var st = w.document.getElementById('mp-case-sysfont-style');
        if (!st) {
          st = w.document.createElement('style');
          st.id = 'mp-case-sysfont-style';
          st.textContent = 'html.mp-case-sysfont, html.mp-case-sysfont body{font-family:system-ui,-apple-system,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif !important;}';
          (w.document.head || de).appendChild(st);
        }
      }
    } catch (e) {}

    if (c.caseBar) {
      var setBar = function () {
        try {
          var el = w.document.querySelector('[data-i18n="ui.casebar"]') || w.document.querySelector('.topbar .r');
          if (!el) return;
          el.removeAttribute('data-i18n');   // 由本解析器接管，避免 applyI18n 覆回第一宗案号
          el.textContent = (w.MP && w.MP.L) ? w.MP.L(c.caseBar) : (c.caseBar.zh || '');
        } catch (e) {}
      };
      setBar();
      try { w.document.addEventListener('DOMContentLoaded', setBar); } catch (e) {}
      try { w.addEventListener('mp:langchange', setBar); } catch (e) {}
    }
  }
})(window);
