/* 来人(迪·普莱西进屋)。两段:
   warn():屏幕一角出一扇门——走廊脚步声 → 脚步停在门口 → 钥匙转动;这段时间桌面照常能操作,玩家要把线人的信处理掉。
   talk():门开了,来人的半身像和对话框盖在桌面上,点一下走一句。
   谁来、说什么由各卷数据给(VOL.visit.lines);桌上的信怎么算「处理掉了」由引擎判断(见 archive-multi.js 的 visitStart)。 */
(function (w) {
  'use strict';
  var CSS =
    '#mpVisitDoor{position:fixed;right:58px;top:50%;z-index:8600;opacity:0;transform:translate(12px,-50%);transition:opacity .5s,transform .5s;pointer-events:none}' +
    '#mpVisitDoor.in{opacity:1;transform:translate(0,-50%)}' +
    '#mpVisitDoor .vd-cap{padding:8px 16px;font-size:17px;letter-spacing:2px;color:#f0e4c8;background:rgba(42,26,16,.9);border:1px solid #9a7a3e;border-radius:8px 0 0 8px;font-family:"Songti SC","STSong","SimSun",serif;white-space:nowrap}' +
    '#mpVisit{position:fixed;inset:0;z-index:8700;opacity:0;transition:opacity .5s;font-family:"Songti SC","STSong","SimSun",serif;cursor:pointer}' +
    '#mpVisit.in{opacity:1}' +
    '#mpVisit .vt-dim{position:absolute;inset:0;background:radial-gradient(120% 95% at 50% 45%, rgba(10,6,8,.78) 40%, rgba(5,3,6,.92) 100%)}' +
    /* 肖像:缩小,边缘做椭圆羽化(和别处对谈里的肖像同一套遮罩),不带边框和投影 */
    '#mpVisit .vt-por{position:absolute;left:5%;top:50%;height:67%;aspect-ratio:1024/1536;background:url(assets/portrait_guard.png) center/cover;opacity:0;transform:translate(-24px,-50%);transition:opacity .6s,transform .6s,filter .4s;' +
      '-webkit-mask-image:radial-gradient(50% 50% at 50% 50%, #000 80%, rgba(0,0,0,.6) 91%, transparent 100%);mask-image:radial-gradient(50% 50% at 50% 50%, #000 80%, rgba(0,0,0,.6) 91%, transparent 100%)}' +   // 羽化圈放大到贴着图的四边:露出更多图上的底色
    '#mpVisit.in .vt-por{opacity:1;transform:translate(0,-50%)}' +
    '#mpVisit.leon .vt-por{filter:brightness(.55) saturate(.7)}' +
    '#mpVisit.nar .vt-por{filter:brightness(.42) saturate(.6)}' +
    /* 台词:直接出在肖像旁边,不要衬底 */
    '#mpVisit .vt-box{position:absolute;left:calc(5vw + 45vh + 10px);right:7%;top:50%;transform:translateY(-50%);color:#f3e7c9;text-shadow:0 2px 3px rgba(0,0,0,.9),0 0 18px rgba(0,0,0,.85)}' +
    '#mpVisit .vt-name{font-size:19px;letter-spacing:6px;color:#d9b36a;margin-bottom:12px}' +
    '#mpVisit.leon .vt-name{color:#a9c4d8}' +
    '#mpVisit.nar .vt-name{visibility:hidden}' +
    '#mpVisit .vt-text{font-size:27px;line-height:1.75;letter-spacing:1px}' +
    '#mpVisit.leon .vt-text{color:#dfe9f0}' +
    '#mpVisit.nar .vt-text{color:#bfb39a;font-size:22px}' +
    '#mpVisit .vt-next{margin-top:14px;font-size:16px;opacity:.5}';
  function css() { if (!document.getElementById('mpVisitCss')) { var st = document.createElement('style'); st.id = 'mpVisitCss'; st.textContent = CSS; document.head.appendChild(st); } }
  function sfx(n, a, b) { try { if (w.SFX && w.SFX[n]) return w.SFX[n](a, b); } catch (e) {} }

  var timers = [];
  function clear() { timers.forEach(clearTimeout); timers = []; ['mpVisitDoor', 'mpVisit'].forEach(function (id) { var e = document.getElementById(id); if (e) e.remove(); }); }

  /* 预告:脚步走近(walk 毫秒)→ 停在门口站一会儿(stand 毫秒,每回不一样,可以几乎为零)→ 钥匙声(多长由音效返回,实录是 3.8 秒)。
     钥匙声是最后期限:声音一完,人立刻进门(用户 2026-12-14)。 */
  function warn(opts) {
    css(); clear();
    var walk = opts.walk == null ? 5000 : opts.walk, stand = opts.stand == null ? 4000 : opts.stand;
    var d = document.createElement('div'); d.id = 'mpVisitDoor';
    d.innerHTML = '<div class="vd-cap"></div>';
    document.body.appendChild(d); void d.offsetWidth; d.classList.add('in');
    var cap = d.querySelector('.vd-cap');
    var stage = function (k, txt) { cap.textContent = txt; if (opts.onStage) opts.onStage(k); };
    /* 脚步从右边的走廊由远及近:声音偏右,一声比一声响 */
    stage(0, '右边的走廊里有脚步声。');
    var n = Math.max(3, Math.round(walk / 700));
    for (var i = 0; i < n; i++) (function (i) { timers.push(setTimeout(function () { sfx('step', .92 - i * .2 / n, .12 + i * .42 / n); }, i * walk / n)); })(i);
    timers.push(setTimeout(function () { stage(1, '脚步停在了门口。'); sfx('step', .7, .55); }, walk));
    if (stand >= 3000) timers.push(setTimeout(function () { sfx('keyJangle', .7); }, walk + stand * .5));   // 站得久:中途钥匙串晃一下
    timers.push(setTimeout(function () {
      stage(2, '钥匙在锁里转动。');
      var sec = sfx('keyTurn', .7), withDoor = !!(w.SFX && w.SFX.keyTurn && w.SFX.keyTurn.withDoor);   // 钥匙声多长由音效说了算;实录自带开门那一响
      timers.push(setTimeout(function () { if (!withDoor) sfx('door'); d.classList.remove('in'); timers.push(setTimeout(function () { d.remove(); }, 500)); if (opts.onEnter) opts.onEnter(); }, (sec || 2.5) * 1000));
    }, walk + stand));
  }

  /* 问话:lines=[{who:'v'|'l'|'n', name?, text}];v=来人,l=莱昂,n=动作/旁注(不带名字)。 */
  function talk(opts) {
    css();
    var lines = opts.lines || [], i = -1, root = document.createElement('div'); root.id = 'mpVisit';
    root.innerHTML = '<div class="vt-dim"></div><div class="vt-por"></div><div class="vt-box"><div class="vt-name"></div><div class="vt-text"></div><div class="vt-next">▼</div></div>';
    document.body.appendChild(root); void root.offsetWidth; root.classList.add('in');
    var nameEl = root.querySelector('.vt-name'), textEl = root.querySelector('.vt-text'), lock = true;
    function next() {
      if (lock) return; i++;
      if (i >= lines.length) { lock = true; root.classList.remove('in'); sfx('door', .5); setTimeout(function () { root.remove(); if (opts.onDone) opts.onDone(); }, 520); return; }
      var l = lines[i]; root.classList.toggle('leon', l.who === 'l'); root.classList.toggle('nar', l.who === 'n');
      nameEl.textContent = l.who === 'l' ? '莱昂' : (l.name || '来人'); textEl.textContent = l.text; sfx('pageTurn');
      lock = true; setTimeout(function () { lock = false; }, 280);
    }
    root.addEventListener('click', function (e) { e.stopPropagation(); next(); });
    setTimeout(function () { lock = false; next(); }, 650);
  }
  w.MP_VISIT = { warn: warn, talk: talk, clear: clear };
})(window);
