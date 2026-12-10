/* ===========================================================
   错置 / Misplaced — i18n 基础设施（共享，四场景通用）
   -----------------------------------------------------------
   语言状态：localStorage['missplaced_lang']（'zh' | 'en'，默认 'zh'）
   API（全部挂在 window.MP 下，避免与现有大量局部变量 t / L / T 冲突）：
     MP.getLang()        → 'zh' | 'en'
     MP.t(key)           → UI 词条表取值（可含 HTML；缺键回退：该语言→zh→键名）
     MP.L(obj[, field])  → 双语数据取值。obj 形如 {zh:'…', en:'…'}；
                           传普通字符串则原样返回（便于数据未双语化前平滑迁移）
     MP.applyI18n(root)  → 扫描 [data-i18n]（textContent）/ [data-i18n-html]（innerHTML）并填充
     MP.setLang(l, opt)  → 切换语言：写盘 + <html lang> + body.lang-* + 重扫 DOM
                           + 广播父壳 postMessage({mpLang}) + 派发 window 'mp:langchange'
                           opt.reload=true 时切换后 location.reload()
   载入即按存档语言设好 <html lang> 与 body.lang-*；DOMContentLoaded 时 applyI18n。
   ★ 默认 zh 且未登记任何词条/未加 data-i18n 时，行为与接入前完全一致（不改变任何可见文案）。
   =========================================================== */
(function (w, d) {
  'use strict';
  var LANG_K = 'missplaced_lang';

  /* ===== 支持的语言（多语言就绪）=====
     BASE 为基准/回退语言。将来新增语言只需：
       1) 在 LANGS 里登记语言码（如 'ja'）
       2) 数据/词条里各条补该码的译文（{zh,en,ja}）
       3) 设置面板加一个 data-lang="ja" 的按钮
       4) CSS 里加 body.lang-ja{...} 的字体栈
     取值(MP.t/MP.L)、切换、body.lang-*、<html lang> 均按语言码通用，无需改动。 */
  var LANGS = ['zh', 'en'];
  var BASE = 'zh';
  function known(l) { for (var i = 0; i < LANGS.length; i++) if (LANGS[i] === l) return true; return false; }

  /* 系统语言 → 支持的语言码：主语言为中文(zh*)→'zh'，其余(含英文及其它)→'en'。
     仅在玩家「没有设置过语言」时用作默认（本游戏只有 zh/en，非中文一律给国际通用的英文）。 */
  function sysLang() {
    try {
      var code = String((navigator.languages && navigator.languages[0]) || navigator.language || navigator.userLanguage || '').toLowerCase();
      if (code.indexOf('zh') === 0) return 'zh';   // zh / zh-CN / zh-TW / zh-Hans …
    } catch (e) {}
    return 'en';
  }
  function read() {
    try { var v = localStorage.getItem(LANG_K); if (known(v)) return v; }   // ① 玩家上次设置的语言（持久化，优先）
    catch (e) {}
    return sysLang();                                                       // ② 取不到 → 按系统语言（中→zh，其余→en）
  }
  var LANG = read();

  /* ===== UI 词条表（配置表）。逐阶段填充；此处留空即为「尚未双语化」。 =====
     形如：  'ui.overview': { zh:'案卷总览', en:'Case Overview' },
             'toast.locked': { zh:'这一处已经定了。动不得。', en:'This one is set. It won’t move.' },
     值可含 <em>/<b>/<br> 等内联标记（配合 data-i18n-html 或 innerHTML 注入）。 */
  var UI = {};

  function t(key) {
    var e = UI[key];
    if (!e) return key;                        // 未登记 → 原样返回键名，便于排查漏项
    var v = e[LANG];
    if (v == null) v = e[BASE];                 // 该语言缺 → 回退基准语言
    return v == null ? key : v;
  }

  function L(obj, field) {
    if (obj == null) return '';
    if (typeof obj !== 'object') return obj;    // 普通字符串/数字 → 原样（数据未双语化时）
    field = field || LANG;
    var v = obj[field];
    if (v == null) v = obj[BASE];                // 该语言缺 → 回退基准语言
    return v == null ? '' : v;
  }

  /* 条目序号：中文用「一二三…」，非中文（英文等）转阿拉伯数字 + 句点（1. 2. 3.）。
     只认中文数字，其它字符原样返回。 */
  var CN_NUM = { '一': '1', '二': '2', '三': '3', '四': '4', '五': '5', '六': '6', '七': '7', '八': '8', '九': '9', '十': '10' };
  function entryNo(s) {
    if (LANG === BASE) return s;                 // 中文：原样「一」
    return (CN_NUM[s] != null) ? CN_NUM[s] + '.' : s;   // 英文：「1.」
  }

  function applyI18n(root) {
    root = root || d;
    if (!root.querySelectorAll) return root;
    var i, els;
    els = root.querySelectorAll('[data-i18n]');
    for (i = 0; i < els.length; i++) { els[i].textContent = t(els[i].getAttribute('data-i18n')); }
    els = root.querySelectorAll('[data-i18n-html]');
    for (i = 0; i < els.length; i++) { els[i].innerHTML = t(els[i].getAttribute('data-i18n-html')); }
    return root;
  }

  function applyLangClass() {
    try {
      d.documentElement.lang = LANG;
      var b = d.body;
      if (b) {
        var rm = [];
        b.classList.forEach(function (c) { if (c.lastIndexOf('lang-', 0) === 0) rm.push(c); });
        rm.forEach(function (c) { b.classList.remove(c); });   // 清掉旧的 lang-*
        b.classList.add('lang-' + LANG);                        // 挂当前语言（任意语言码通用）
      }
    } catch (e) {}
  }

  function fire() {
    try { w.dispatchEvent(new CustomEvent('mp:langchange', { detail: { lang: LANG } })); }
    catch (e) {
      // 旧环境兜底
      try { var ev = d.createEvent('Event'); ev.initEvent('mp:langchange', false, false); w.dispatchEvent(ev); } catch (x) {}
    }
  }

  function setLang(l, opt) {
    l = known(l) ? l : BASE;
    LANG = l;
    try { localStorage.setItem(LANG_K, l); } catch (e) {}
    applyLangClass();
    applyI18n(d);
    try { if (w.parent && w.parent !== w) w.parent.postMessage({ mpLang: l }, '*'); } catch (e) {}
    fire();
    if (opt && opt.reload) { try { w.location.reload(); } catch (e) {} }
    return l;
  }

  /* 跨帧/跨页：localStorage 在别处被改动时本页跟随（同源自动收到 storage 事件） */
  w.addEventListener('storage', function (e) {
    if (e && e.key === LANG_K) {
      LANG = read();
      applyLangClass();
      applyI18n(d);
      fire();
    }
  });

  /* 载入即应用 <html lang> + body.lang-*；body 可能尚未解析，DOMContentLoaded 再补一次 */
  applyLangClass();
  if (d.readyState === 'loading') {
    d.addEventListener('DOMContentLoaded', function () { applyLangClass(); applyI18n(d); });
  } else {
    applyLangClass(); applyI18n(d);
  }

  /* ===== 暴露（仅命名空间，绝不占用裸 t / L / T）===== */
  w.MP = w.MP || {};
  w.MP.getLang = function () { return LANG; };
  w.MP.setLang = setLang;
  w.MP.t = t;
  w.MP.L = L;
  w.MP.applyI18n = applyI18n;
  w.MP.entryNo = entryNo;       // 条目序号：中文「一」/ 英文「1.」
  w.MP.UI = UI;                 // 供后续阶段直接往里灌词条，或分包挂载
})(window, document);
