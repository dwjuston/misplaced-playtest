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
    '#mpVisit .vt-por{position:absolute;left:5%;top:50%;height:67%;aspect-ratio:5/6;background:#1d1932 url(assets/portrait_officer.jpg) 49.9% 106%/110% auto no-repeat;opacity:0;transform:translate(-24px,-50%);transition:opacity .6s,transform .6s,filter .4s;' +
      '-webkit-mask-image:radial-gradient(50% 50% at 50% 50%, #000 80%, rgba(0,0,0,.6) 91%, transparent 100%);mask-image:radial-gradient(50% 50% at 50% 50%, #000 80%, rgba(0,0,0,.6) 91%, transparent 100%)}' +   // 羽化圈放大到贴着图的四边:露出更多图上的底色
    '#mpVisit.in .vt-por{opacity:1;transform:translate(0,-50%)}' +
    '#mpVisit.leon .vt-por{filter:brightness(.55) saturate(.7)}' +
    /* 这一句自带肖像(por):谁说话换谁的脸,莱昂开口时出莱昂自己,不再把来人压暗 */
    '#mpVisit.own.leon .vt-por{filter:none}' +
    '#mpVisit .vt-por.sw{opacity:0 !important;transition:opacity .16s}' +
    '#mpVisit .vt-prop > img{position:absolute;left:50%;top:50%;width:84%;transform:translate(-50%,-50%) rotate(-1.1deg)}' +
    '#mpVisit.nar .vt-por{filter:brightness(.42) saturate(.6)}' +
    /* 台词:直接出在肖像旁边,不要衬底 */
    '#mpVisit .vt-box{position:absolute;left:calc(5vw + 57vh + 10px);right:7%;top:50%;transform:translateY(-50%);color:#f3e7c9;text-shadow:0 2px 3px rgba(0,0,0,.9),0 0 18px rgba(0,0,0,.85)}' +
    '#mpVisit .vt-name{font-size:19px;letter-spacing:6px;color:#d9b36a;margin-bottom:12px}' +
    '#mpVisit.leon .vt-name{color:#a9c4d8}' +
    '#mpVisit.nar .vt-name{visibility:hidden}' +
    '#mpVisit .vt-text{font-size:27px;line-height:1.75;letter-spacing:1px}' +
    '#mpVisit.leon .vt-text{color:#dfe9f0}' +
    '#mpVisit.nar .vt-text{color:#bfb39a;font-size:22px}' +
    '#mpVisit .vt-next{margin-top:14px;font-size:16px;opacity:.5}' +
    /* 道具:某一句上摆一件东西出来(眼下只有线人的信)。摆在画面右边,和左边的肖像对称——
       肖像 left:5vw、宽 45vh,这张纸 right:5vw、高 61% 换算下来也是 45vh 宽;台词栏两头同时让开。 */
    /* 纸的尺寸就是阅读卡的尺寸(265x367),字号、行距、折行全照桌上那张,一个字不差;
       要在特写里显得大一些,整张一起放大(scale),版面本身不动。锚点在右缘,放大后右边距仍是 5vw。 */
    '#mpVisit .vt-prop{position:absolute;right:5vw;top:50%;width:265px;height:367px;opacity:0;transform-origin:100% 50%;' +
      'transform:translate(26px,-50%) scale(1.2) rotate(1.1deg);transition:opacity .5s ease,transform .5s cubic-bezier(.34,.9,.32,1);' +
      'filter:drop-shadow(0 20px 40px rgba(0,0,0,.65));pointer-events:none}' +
    '#mpVisit.prop .vt-prop{opacity:1;transform:translate(0,-50%) scale(1.2) rotate(1.1deg)}' +
    '#mpVisit .vt-prop > .file{position:absolute;inset:0;left:0;top:0;width:100%;height:100%;transform:none;transition:none}' +
    /* 摆出东西时台词栏两头一起收,字也小一号,免得挤成一条(265*1.2=318) */
    '#mpVisit.prop .vt-box{right:calc(5vw + 318px + 14px)}' +
    '#mpVisit.prop .vt-text{font-size:24px}' +
    '#mpVisit.prop.nar .vt-text{font-size:20px}';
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

  /* 问话:lines=[{who:'v'|'l'|'n', name?, text}];v=来人,l=莱昂,n=动作/旁注(不带名字)。
     某一句上带 prop(一段 HTML)就把它摆到画面右边,带 propOff 就收走。 */
  function talk(opts) {
    css();
    var lines = opts.lines || [], i = -1, root = document.createElement('div'); root.id = 'mpVisit';
    root.innerHTML = '<div class="vt-dim"></div><div class="vt-por"></div><div class="vt-prop"></div><div class="vt-box"><div class="vt-name"></div><div class="vt-text"></div><div class="vt-next">▼</div></div>';
    document.body.appendChild(root); void root.offsetWidth; root.classList.add('in');
    var nameEl = root.querySelector('.vt-name'), textEl = root.querySelector('.vt-text'), propEl = root.querySelector('.vt-prop'), porEl = root.querySelector('.vt-por'), lock = true, porNow = null;
    /* por=assets/people/ 下的肖像名;'officer' 用门口那张原图(样式表里的默认)。换人时先暗一下再换。 */
    function setPor(id) {
      if (id === porNow) return; var first = porNow === null; porNow = id;
      var put = function () { porEl.style.background = id === 'officer' ? '' : '#1d1932 url(assets/people/' + id + '.jpg) 50% 22%/cover no-repeat'; porEl.classList.remove('sw'); };
      if (first) put(); else { porEl.classList.add('sw'); setTimeout(put, 170); }
    }
    function next() {
      if (lock) return; i++;
      if (i >= lines.length) { lock = true; root.classList.remove('in'); sfx('door', .5); setTimeout(function () { root.remove(); if (opts.onDone) opts.onDone(); }, 520); return; }
      var l = lines[i]; root.classList.toggle('leon', l.who === 'l'); root.classList.toggle('nar', l.who === 'n');
      root.classList.toggle('own', !!l.por); if (l.por) setPor(l.por);
      if (opts.onLine) { try { opts.onLine(l); } catch (e) {} }
      // prop:这一句起把东西摆出来(html 由调用方给);propOff:这一句起收走。中间几句不写,就一直摆着。
      if (l.prop) { propEl.innerHTML = l.prop; root.classList.add('prop'); }
      else if (l.propOff) { root.classList.remove('prop'); }
      nameEl.textContent = l.who === 'l' ? '莱昂' : (l.name || '来人'); textEl.textContent = l.text; sfx('pageTurn');
      lock = true; setTimeout(function () { lock = false; }, 280);
    }
    root.addEventListener('click', function (e) { e.stopPropagation(); next(); });
    setTimeout(function () { lock = false; next(); }, 650);
  }
  w.MP_VISIT = { warn: warn, talk: talk, clear: clear };
})(window);
