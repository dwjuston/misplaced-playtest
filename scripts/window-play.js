/* 几格戏(宗与宗之间,演在左墙的窗格里)。
   玩法:翻开标出来的文书 → 点里面的人、物、钟点,变成人偶/道具/钟点牌 → 拖进窗格 → 一格凑齐就演起来。
   六格都演对以后从头连演一遍,再把结论说出来。
   数据由各宗给(MP_CASES[n].windowPlay,格式见 archive-vols.js 宗一那份);窗、天色归 window-wall.js(MP_WINDOW),这里只管戏。
   窗外的天色整出戏定一次(data.sky),不跟着窗格里放的东西变。
   界面分两层:人偶和布景画在窗格里(MP_WINDOW.scene(i),跟着墙走);地点牌、钟点牌、托盘、文书盖在 #canvas 上(1920×1080 的坐标)。 */
(function (w) {
  'use strict';
  var L = function (v) { return v && typeof v === 'object' ? (w.MP && w.MP.L ? w.MP.L(v) : v.zh) : (v || ''); };
  function sfx(n, a) { try { if (w.SFX && w.SFX[n]) w.SFX[n](a); } catch (e) {} }
  var INK = '#1b1522';

  /* ---------- 剪影:人偶、道具 ---------- */
  var MAN = '<path d="M22 44 Q40 34 58 44 L62 104 L53 104 L51 146 L42 146 L40 110 L38 146 L29 146 L27 104 L18 104 Z"/><circle cx="40" cy="24" r="11"/>';
  var HAT = {
    flat: '<path d="M27 19 Q40 5 53 17 L61 20 L53 23 Q40 15 27 23 Z"/>',
    kepi: '<path d="M29 7 H51 V18 H59 V22 H29 Z"/>',
    wide: '<path d="M31 4 H49 V13 H31 Z"/><ellipse cx="40" cy="14" rx="21" ry="4"/>',
    boater: '<path d="M31 8 H49 V15 H31 Z"/><ellipse cx="40" cy="15" rx="17" ry="3"/>'
  };
  function man(hat, accent, extra) {
    return '<svg viewBox="0 0 80 150"><g fill="' + INK + '">' + MAN + (HAT[hat] || '') + (extra || '') + '</g>' +
      (accent ? '<path d="M31 37 H49 L46 44 H34 Z" fill="' + accent + '"/>' : '') + '</svg>';
  }
  var ART = {
    brak: function () { return man('flat', '#c8742c', '<path d="M60 96 h8 v16 h-8z"/><path d="M62 90 h4 v6 h-4z"/>'); },   // 提着信号灯
    lent: function () { return man('flat', '#5d8a54'); },
    insp: function () { return man('kepi', '#c9a548', '<path d="M14 82 h14 v18 h-14z"/>'); },                              // 挎着票夹
    longo: function () { return man('boater', '#4d79a8'); },
    master: function () { return man('kepi', '#b04a3a', '<path d="M62 60 h4 v50 h-4z"/><path d="M58 52 h12 v10 h-12z"/>'); },   // 举着发车牌
    bruno: function () {
      return '<svg viewBox="0 0 80 150"><g fill="' + INK + '"><path d="M26 44 Q40 34 54 44 L57 82 L50 79 L66 146 L14 146 L30 79 L23 82 Z"/><circle cx="40" cy="24" r="11"/><ellipse cx="40" cy="14" rx="19" ry="5"/><path d="M34 3 H46 V13 H34 Z"/><path d="M46 9 Q58 -2 62 8 Q54 6 48 13 Z"/></g><path d="M31 37 H49 L46 44 H34 Z" fill="#a8423c"/></svg>';
    },
    shadows: function () {
      var one = '<path d="M16 48 Q40 30 64 48 L70 146 L10 146 Z"/><circle cx="40" cy="26" r="11"/><path d="M31 6 H49 V15 H31 Z"/><ellipse cx="40" cy="16" rx="22" ry="4"/>';
      return '<svg viewBox="0 0 126 150"><g fill="#0d0a12"><g transform="translate(46 0)">' + one + '</g><g transform="translate(0 6) scale(.96)">' + one + '</g></g></svg>';
    },
    body: function () { return '<svg viewBox="0 0 80 150"><g fill="#0d0a12" transform="rotate(64 40 96)"><path d="M26 60 Q40 50 54 60 L58 138 L22 138 Z"/><circle cx="40" cy="44" r="10"/></g></svg>'; },
    wrench: function () { return '<svg viewBox="0 0 80 150"><g fill="' + INK + '" transform="rotate(38 40 112)"><path d="M35 78 H45 V140 Q40 146 35 140 Z"/><path d="M26 58 Q26 78 40 80 Q54 78 54 58 L47 58 L47 68 H33 V58 Z"/></g></svg>'; },
    nut: function () { return '<svg viewBox="0 0 80 150"><path fill="' + INK + '" fill-rule="evenodd" d="M40 96 L60 107 V129 L40 140 L20 129 V107 Z M40 108 a10 10 0 1 0 .01 0 Z"/><path d="M6 144 H74" stroke="' + INK + '" stroke-width="5"/></svg>'; }
  };
  /* 宗四摆放版的人(用撕画那套先生,120×300)和物(80×150) */
  ['anfossi', 'duke', 'paliz', 'lamarca', 'fontana', 'nota', 'bellini'].forEach(function (k) { ART['g_' + k] = function () { return '<svg viewBox="0 0 120 300">' + gent(k) + '</svg>'; }; });
  ART.p_tomb = function () { return '<svg viewBox="0 0 80 150"><path d="M14 142 V70 Q14 34 40 34 Q66 34 66 70 V142 Z" fill="#8d8a86" stroke="#34322f" stroke-width="3"/><path d="M40 46 V78 M29 57 H51" stroke="#34322f" stroke-width="4"/><text x="40" y="104" text-anchor="middle" font-size="15" font-family="Songti SC,STSong,serif" fill="#2a2826">贝利尼</text><path d="M2 144 q12 -12 24 0 M54 144 q12 -10 24 0" stroke="#3c5a34" stroke-width="4" fill="none"/></svg>'; };
  var paper4 = function (inner) { return '<svg viewBox="0 0 80 150"><g transform="rotate(-5 40 96)"><rect x="8" y="48" width="64" height="88" fill="#e9dfc6" stroke="#6a5a3c" stroke-width="2"/>' + inner + '</g></svg>'; };
  var t4 = function (y, t, fill, sz) { return '<text x="40" y="' + y + '" text-anchor="middle" font-size="' + (sz || 11) + '" font-family="Songti SC,STSong,serif" fill="' + (fill || '#2a2018') + '">' + t + '</text>'; };
  ART.p_share = function () { return paper4('<rect x="13" y="53" width="54" height="78" fill="none" stroke="#8a6a2a" stroke-width="1.5"/>' + t4(72, 'N G I', '#5a3a12', 14) + '<path d="M22 80 H58" stroke="#8a6a2a" stroke-width="1.5"/>' + t4(100, '三百股', '#2a2018', 13) + '<circle cx="40" cy="118" r="7" fill="#b03a2e" opacity=".8"/>'); };
  ART.p_order = function () { return paper4(t4(66, '第406号', '#2a2018', 11) + t4(80, '支付令', '#2a2018', 12) + '<path d="M16 86 H64" stroke="#b9ac8c" stroke-width="1.5"/>' + t4(102, '帕里佐罗', '#3a3028', 11) + '<path d="M18 98 H62" stroke="#a01616" stroke-width="2.5"/>' + t4(122, '安福西', '#a01616', 13)); };
  ART.p_veto = function () { return paper4(t4(66, '初审意见', '#2a2018', 11) + '<path d="M16 74 H64" stroke="#b9ac8c" stroke-width="1.5"/><path d="M18 88 H62 M18 98 H54" stroke="#b9ac8c" stroke-width="1.5"/>' + t4(120, '不予核准', '#a01616', 13)); };
  ART.p_okay = function () { return paper4(t4(66, '主管批示', '#2a2018', 11) + '<path d="M16 74 H64" stroke="#b9ac8c" stroke-width="1.5"/><path d="M18 88 H62 M18 98 H54" stroke="#b9ac8c" stroke-width="1.5"/>' + t4(120, '准予办理', '#1a1420', 13) + '<circle cx="60" cy="128" r="5" fill="#b03a2e" opacity=".8"/>'); };
  ART.p_bail = function () { return paper4(t4(68, '具保呈请', '#2a2018', 12) + '<path d="M16 76 H64" stroke="#b9ac8c" stroke-width="1.5"/>' + t4(92, '保证人', '#5a4a34', 10) + t4(110, '帕里佐罗', '#1a1420', 12) + '<circle cx="56" cy="124" r="6" fill="#b03a2e" opacity=".8"/>'); };
  ART.p_hunt = function () { return paper4('<rect x="13" y="54" width="54" height="40" fill="#d9cfb4" stroke="#6a5a3c" stroke-width="1.5"/><circle cx="24" cy="72" r="5" fill="#2a2018"/><circle cx="35" cy="74" r="5" fill="#2a2018"/><circle cx="46" cy="70" r="5.5" fill="#2a2018"/><circle cx="57" cy="73" r="5" fill="#2a2018"/><path d="M17 94 V80 H29 V94 M30 94 V82 H41 V94 M41 94 V78 H52 V94 M52 94 V81 H63 V94" fill="#2a2018"/>' + t4(110, '秋猎图', '#2a2018', 12) + t4(126, '前排四人', '#5a4a34', 10)); };
  ART.p_ledger = function () { return '<svg viewBox="0 0 80 150"><path d="M10 60 H70 V140 H10 Z" fill="#5a2a22" stroke="#22100a" stroke-width="3"/><path d="M18 60 V140" stroke="#22100a" stroke-width="3"/><rect x="26" y="76" width="36" height="30" fill="#e9dfc6" stroke="#6a5a3c" stroke-width="1.5"/>' + t4(89, '竞选', '#2a2018', 12) + t4(102, '经费', '#2a2018', 12) + '</svg>'; };
  /* ---------- 剪影:六种布景(430×298,地面在最底下一条) ---------- */
  function bg(inner) { return '<svg class="wp-bg" viewBox="0 0 430 298" preserveAspectRatio="none"><g fill="' + INK + '">' + inner + '<path d="M0 262 H430 V298 H0 Z"/></g></svg>'; }
  var SETS = {
    toolbox: function () { return bg('<path opacity=".5" fill-rule="evenodd" d="M-10 70 H250 V262 H-10 Z M20 100 H90 V170 H20 Z M120 100 H190 V170 H120 Z"/><path opacity=".5" d="M250 150 H268 V262 H250 Z"/><path opacity=".85" d="M318 226 H398 V262 H318 Z M344 212 H372 V226 H366 V218 H350 V226 H344 Z"/>'); },
    brake: function () { return bg('<path opacity=".5" d="M0 0 H430 V128 H0 Z"/><g opacity=".7" fill="none" stroke="' + INK + '" stroke-width="13"><circle cx="100" cy="204" r="52"/><circle cx="330" cy="204" r="52"/></g><path opacity=".7" d="M100 196 H330 V210 H100 Z M206 128 H224 V200 H206 Z"/>'); },
    platform: function () { return bg('<path opacity=".5" d="M0 30 L430 62 V82 L0 52 Z M36 52 H48 V262 H36 Z"/><path opacity=".5" fill-rule="evenodd" d="M286 96 H440 V262 H286 Z M318 124 H376 V250 H318 Z"/><path opacity=".9" d="M340 136 H354 V160 H340 Z"/><path opacity=".6" d="M150 96 h8 v166 h-8z M140 86 h28 v14 h-28z"/>'); },
    door: function () { return bg('<path opacity=".32" d="M0 0 H430 V262 H0 Z"/><path opacity=".6" fill-rule="evenodd" d="M150 50 H280 V262 H150 Z M164 64 H266 V250 H164 Z"/><path opacity=".5" d="M164 64 H266 V250 H164 Z"/><circle cx="252" cy="160" r="6" fill="#c9a548"/><path fill="#c9a548" d="M202 82 h26 v26 h-26z"/><text x="215" y="103" text-anchor="middle" font-size="22" font-family="Georgia,serif" fill="' + INK + '">5</text>'); },
    vestibule: function () { return bg('<path opacity=".5" fill-rule="evenodd" d="M-10 60 H130 V262 H-10 Z M40 96 H104 V250 H40 Z"/><g opacity=".75"><path d="M130 250 H360 V262 H130 Z M130 176 H360 V184 H130 Z"/><path d="M176 180 h7 v72 h-7z M226 180 h7 v72 h-7z M276 180 h7 v72 h-7z M326 180 h7 v72 h-7z M352 150 h8 v102 h-8z"/></g>'); },
    bridge: function () { return bg('<path opacity=".65" fill-rule="evenodd" d="M0 150 H430 V262 H0 Z M26 262 V214 A44 44 0 0 1 114 214 V262 Z M170 262 V214 A44 44 0 0 1 258 214 V262 Z M314 262 V214 A44 44 0 0 1 402 214 V262 Z"/><path opacity=".8" fill-rule="evenodd" d="M30 100 H400 V150 H30 Z M52 112 H92 V134 H52 Z M112 112 H152 V134 H112 Z M172 112 H212 V134 H172 Z M232 112 H272 V134 H232 Z M292 112 H332 V134 H292 Z"/>'); }
  };
  /* 宗一巴勒莫站:五号包厢里头——两排座椅、敞着的窗,座椅、门侧、窗框上的血迹(站务记事) */
  SETS.blood = function () { return bg('<path opacity=".4" fill-rule="evenodd" d="M0 0 H430 V262 H0 Z M150 54 H280 V156 H150 Z"/><path opacity=".75" d="M0 150 H44 V206 H120 V262 H0 Z M430 150 H386 V206 H310 V262 H430 Z"/><path opacity=".6" d="M142 46 H288 V54 H142 Z M142 156 H288 V164 H142 Z M142 46 H150 V164 H142 Z M280 46 H288 V164 H280 Z"/>').replace('</svg>', '<g fill="#8e1f16" opacity=".88"><path d="M62 206 q10 -8 26 -3 q16 4 22 3 q-2 10 -8 9 q-3 16 -6 1 q-8 4 -14 0 q-4 22 -8 1 q-10 1 -12 -11 Z"/><path d="M232 158 q16 -7 34 0 q-4 8 -9 6 q-2 24 -6 2 q-12 3 -19 -8 Z"/><path d="M372 96 q9 -4 11 8 q-1 12 -6 14 q-1 18 -4 1 q-7 -9 -1 -23 Z"/><circle cx="128" cy="226" r="3"/><circle cx="140" cy="238" r="4"/><circle cx="300" cy="186" r="3"/><circle cx="270" cy="196" r="2.6"/></g></svg>'); };
  /* 宗四摆放版:柜台、主管办公室、经纪人事务所、出纳处、竞选事务处、账桌 */
  SETS.counter = function () { return bg('<path opacity=".45" d="M0 0 H430 V40 H0 Z"/><g opacity=".6"><path d="M0 172 H430 V190 H0 Z"/><path d="M0 190 H430 V262 H0 Z" opacity=".7"/></g><g opacity=".55" fill="none" stroke="' + INK + '" stroke-width="5"><path d="M30 40 V172 M90 40 V172 M150 40 V172 M210 40 V172 M270 40 V172 M330 40 V172 M390 40 V172"/><path d="M0 96 H430"/></g>'); };
  SETS.office = function () { return bg('<path opacity=".4" fill-rule="evenodd" d="M250 30 H400 V150 H250 Z M262 42 H319 V138 H262 Z M331 42 H388 V138 H331 Z"/><path opacity=".7" d="M40 196 H330 V214 H40 Z M56 214 H76 V262 H56 Z M294 214 H314 V262 H294 Z"/><path opacity=".5" d="M60 60 H150 V160 H60 Z"/><path opacity=".85" d="M150 180 h46 v16 h-46z"/>'); };
  SETS.broker = function () { return bg('<path opacity=".55" d="M40 30 H390 V150 H40 Z"/><g fill="none" stroke="#e9dfc6" stroke-width="4" opacity=".75"><path d="M64 126 L120 112 L170 120 L226 86 L280 96 L340 52"/><path d="M64 60 H110 M64 78 H96" stroke-width="3"/></g><path opacity=".7" d="M20 204 H410 V220 H20 Z M40 220 H58 V262 H40 Z M372 220 H390 V262 H372 Z"/>'); };
  SETS.cashier = function () { return bg('<path opacity=".5" fill-rule="evenodd" d="M0 0 H430 V262 H0 Z M120 60 H310 V190 H120 Z"/><g fill="none" stroke="' + INK + '" stroke-width="5" opacity=".7"><path d="M150 60 V190 M185 60 V190 M220 60 V190 M255 60 V190 M290 60 V190"/></g><path opacity=".85" d="M110 190 H320 V206 H110 Z"/><path opacity=".9" fill="#c9a548" d="M178 30 h74 v20 h-74z"/>'); };
  SETS.campaign = function () { return bg('<path opacity=".5" d="M0 20 Q215 70 430 20 V44 Q215 94 0 44 Z"/><g opacity=".55"><path d="M60 92 H150 V190 H60 Z M280 92 H370 V190 H280 Z"/></g><g fill="#e9dfc6" opacity=".7"><circle cx="105" cy="124" r="16"/><path d="M80 176 Q105 140 130 176 Z"/><circle cx="325" cy="124" r="16"/><path d="M300 176 Q325 140 350 176 Z"/></g><path opacity=".75" d="M110 214 H320 V230 H110 Z M126 230 H144 V262 H126 Z M286 230 H304 V262 H286 Z"/>'); };
  /* 宗四第五格:庄园秋猎——远山、两侧的树、一道矮篱 */
  SETS.hunt = function () { return bg('<path opacity=".3" d="M0 150 Q110 90 215 140 Q330 80 430 135 V262 H0 Z"/><g opacity=".6"><path d="M28 262 V120 h10 V262 Z M10 130 Q33 30 56 130 Q33 150 10 130 Z"/><path d="M392 262 V112 h10 V262 Z M372 124 Q397 20 422 124 Q397 146 372 124 Z"/></g><path opacity=".55" d="M0 222 H430 V230 H0 Z M70 208 h6 v54 h-6z M150 208 h6 v54 h-6z M274 208 h6 v54 h-6z M354 208 h6 v54 h-6z"/>'); };
  SETS.desk = function () { return bg('<path opacity=".4" d="M0 0 H430 V262 H0 Z"/><path opacity=".5" fill="#e0b860" d="M300 0 L250 120 H350 Z"/><path opacity=".85" d="M286 0 h28 v14 h-28z"/><path opacity=".75" d="M210 200 H400 V216 H210 Z M226 216 H244 V262 H226 Z M366 216 H384 V262 H366 Z"/><g opacity=".8" transform="rotate(78 120 236)"><path d="M100 180 H140 V190 H100 Z M104 190 H112 V250 H104 Z M128 190 H136 V250 H128 Z M100 150 H108 V190 H100 Z"/></g><g fill="#e9dfc6" opacity=".75"><path d="M250 232 l34 -8 l6 22 l-34 8z M300 240 l30 4 l-3 20 l-30 -4z"/></g>'); };

  var CSS =
    /* 盖在画布上的那层 */
    '#wpUI{position:absolute;inset:0;z-index:70;font-family:"Songti SC","STSong","SimSun",serif;color:#f0e4c8;opacity:0;transition:opacity .6s;user-select:none;-webkit-user-select:none}' +
    '#wpUI.in{opacity:1}' +
    '#canvas.wp-on .d2-look-down,#canvas.wp-on .d2-look-left,#canvas.wp-on .d2-look-right{opacity:0 !important;pointer-events:none !important}' +
    '.wp-top{position:absolute;left:90px;right:90px;top:8px;height:96px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;text-shadow:0 2px 4px rgba(0,0,0,.9)}' +
    '.wp-ask{display:none}' +                                   /* 窗前不再挂题目:顶上只留一行,说的是眼下这一步 */
    '.wp-say{font-size:23px;line-height:1.4;letter-spacing:1px;min-height:36px;color:#f6ecd2}' +
    '.wp-say.pop{animation:wp-saypop 1.5s ease-out}' +
    '@keyframes wp-saypop{0%{opacity:0;transform:translateY(8px);color:#ffe9a8;text-shadow:0 0 18px rgba(255,220,130,.9)}25%{opacity:1;transform:none;color:#ffe9a8;text-shadow:0 0 18px rgba(255,220,130,.9)}100%{color:#f6ecd2}}' +
    '.wp-top.end .wp-ask{opacity:.55}' +
    /* 窗格上的牌子与落点 */
    '.wp-zone{position:absolute;transition:opacity .5s,filter .5s}' +
    '.wp-zone.dimmed{opacity:.35}' +
    '.wp-loc{position:absolute;left:8px;top:8px;padding:4px 12px;font-size:17px;letter-spacing:2px;color:#f3e7c9;background:rgba(34,18,10,.82);border:1px solid rgba(201,165,72,.6);border-radius:3px;pointer-events:none}' +
    '.wp-time{position:absolute;right:8px;top:8px;min-width:104px;height:34px;padding:0 12px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font-size:16px;letter-spacing:1px;border-radius:17px;cursor:pointer}' +
    '.wp-time.empty{border:2px dashed rgba(255,244,214,.6);color:rgba(255,244,214,.75);background:rgba(20,12,8,.3)}' +
    '.wp-time.set{color:#2a1a08;background:linear-gradient(180deg,#f0d789,#b98d32);box-shadow:0 2px 5px rgba(0,0,0,.6),inset 0 1px 0 rgba(255,255,255,.5)}' +
    '.wp-slot{position:absolute;bottom:6px;top:78px;border-radius:8px;cursor:pointer}' +
    '.wp-slot.empty{border:2px dashed rgba(255,244,214,.38);background:rgba(20,12,8,.14)}' +
    '.wp-zone.done .wp-slot,.wp-zone.done .wp-time,.time-given .wp-time{cursor:default}' +
    '.wp-slot.open{border:2px dashed rgba(255,244,214,.8);background:rgba(20,12,8,.34);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;font:normal 54px/1 Georgia,serif;color:rgba(255,244,214,.75)}.wp-slot.open b{font:normal 17px/1 "Songti SC","STSong",serif;letter-spacing:2px;color:#f3e7c9}' +
    '.wp-zone.done::after{content:"";position:absolute;inset:-6px;border-radius:4px;box-shadow:0 0 0 2px rgba(240,215,137,.75),0 0 26px rgba(240,215,137,.4);pointer-events:none}' +
    '.wp-zone.drop::before{content:"";position:absolute;inset:-4px;border-radius:4px;background:rgba(255,236,170,.14);box-shadow:0 0 0 2px rgba(255,236,170,.8);pointer-events:none}' +
    '.wp-zone.shake{animation:wp-shake .4s}' +
    '@keyframes wp-shake{20%{transform:translateX(-8px)}50%{transform:translateX(7px)}80%{transform:translateX(-4px)}}' +
    '.wp-from{position:absolute;left:8px;top:44px;padding:2px 10px;border-radius:3px;background:rgba(24,13,8,.7);font-size:15px;letter-spacing:1px;color:#e9d9b2;white-space:nowrap}' +
    '.wp-from b{font-weight:normal;color:#ffe9a6;border-bottom:1px solid rgba(255,233,166,.7);cursor:pointer;margin:0 4px}' +
    '.wp-zone.done .wp-from{display:none}' +
    /* 底下的托盘:左边文书,右边提炼出来的东西 */
    '.wp-tray{position:absolute;left:110px;right:110px;top:728px;height:270px;display:flex;gap:26px}' +
    '.wp-box{position:relative;border-radius:8px;background:rgba(18,10,6,.5);border:1px solid rgba(201,165,72,.4);padding:34px 14px 10px;box-sizing:border-box}' +
    '.wp-box>h5{position:absolute;left:16px;top:8px;margin:0;font-size:16px;font-weight:normal;letter-spacing:4px;color:#d9b36a}' +
    '.wp-docs{width:520px;flex:none;display:flex;flex-wrap:wrap;gap:10px;align-content:flex-start}' +
    '.wp-doc{width:112px;height:104px;box-sizing:border-box;padding:10px 6px 6px;background:linear-gradient(180deg,#efe3c4,#d9c79e);color:#3a2a18;border-radius:2px;box-shadow:0 3px 8px rgba(0,0,0,.6);text-align:center;cursor:pointer;opacity:.5;transition:transform .15s,opacity .3s}' +
    '.wp-doc b{display:block;font-size:17px;letter-spacing:2px;font-weight:normal;border-bottom:1px solid rgba(58,42,24,.4);padding-bottom:4px;margin-bottom:5px}' +
    '.wp-doc span{display:block;font-size:13px;line-height:1.35}' +
    '.wp-doc.hot{opacity:1;box-shadow:0 3px 8px rgba(0,0,0,.6),0 0 0 2px #e2c067,0 0 16px rgba(226,192,103,.55)}' +
    '.wp-doc:hover{transform:translateY(-4px)}' +
    '.wp-pieces{flex:1;display:flex;flex-wrap:wrap;gap:10px;align-content:flex-start;overflow:hidden}' +
    '.wp-none{font-size:17px;line-height:1.7;color:rgba(240,228,200,.6);padding:20px 10px}' +
    '.wp-tok{position:relative;width:88px;height:104px;box-sizing:border-box;border-radius:6px;background:linear-gradient(180deg,#c9d3dc,#9fb0bd);box-shadow:0 3px 8px rgba(0,0,0,.6),inset 0 0 0 2px rgba(255,255,255,.35);cursor:grab;touch-action:none;animation:wp-pop .35s}' +
    '.wp-tok svg{position:absolute;left:50%;top:4px;height:74px;transform:translateX(-50%)}' +
    '.wp-tok span{position:absolute;left:0;right:0;bottom:4px;text-align:center;font-size:13px;color:#1d1626;white-space:nowrap}' +
    '.wp-tok.time{width:132px;height:44px;border-radius:22px;background:linear-gradient(180deg,#f0d789,#b98d32);display:flex;align-items:center;justify-content:center;align-self:center}' +
    '.wp-tok.time span{position:static;font-size:15px;color:#2a1a08}' +
    '.wp-tok.sel{box-shadow:0 0 0 3px #fff3c2,0 0 18px rgba(255,243,194,.8)}' +
    '.wp-tok.ghost{position:fixed;z-index:9000;pointer-events:none;margin:0;animation:none;opacity:.92;cursor:grabbing}' +
    '@keyframes wp-pop{from{transform:scale(.4);opacity:0}}' +
    /* 翻开的文书 */
    '.wp-read{position:absolute;inset:0;z-index:5;background:rgba(8,5,6,.72);display:none;align-items:center;justify-content:center}' +
    '.wp-read.on{display:flex}' +
    '.wp-paper{width:860px;max-height:940px;overflow:auto;box-sizing:border-box;padding:38px 54px 30px;background:linear-gradient(180deg,#f1e6c9,#e2d2a8);color:#2e2114;box-shadow:0 20px 60px rgba(0,0,0,.8);border-radius:2px}' +
    '.wp-paper h4{margin:0 0 4px;font-size:28px;letter-spacing:8px;font-weight:normal;text-align:center}' +
    '.wp-paper .who{text-align:center;font-size:19px;margin-bottom:6px}' +
    '.wp-paper .tip{text-align:center;font-size:15px;color:#7a6442;margin-bottom:16px;padding-bottom:12px;border-bottom:1px solid rgba(58,42,24,.3)}' +
    '.wp-paper p{margin:0 0 4px;font-size:20px;line-height:1.7}' +
    '.wp-paper p.rul{margin:0 0 14px;font-size:22px;line-height:1.9;text-indent:2em;text-align:justify}' +
    '.wp-paper p.q{color:#6c5638}.wp-paper p.a{margin-bottom:14px;padding-left:1em}' +
    '.wp-pick{background:rgba(74,104,150,.2);border-bottom:2px solid #3e5f92;padding:0 3px;border-radius:2px;cursor:pointer;color:#1f3558}' +
    '.wp-pick:hover{background:rgba(74,104,150,.4)}' +
    '.wp-pick.got{background:none;border-bottom:2px solid rgba(46,33,20,.3);color:inherit;cursor:default}' +
    '.wp-shut{display:block;margin:14px auto 0;padding:8px 34px;font:inherit;font-size:18px;letter-spacing:6px;color:#f0e4c8;background:#4a2a14;border:1px solid #9a7a3e;border-radius:4px;cursor:pointer}' +
    '.wp-next{position:absolute;left:50%;top:742px;transform:translateX(-50%);padding:10px 40px;font:inherit;font-size:20px;letter-spacing:6px;color:#f0e4c8;background:#4a2a14;border:1px solid #c9a548;border-radius:4px;cursor:pointer;display:none}' +
    '#wpUI.finale .wp-tray{display:none}#wpUI.finale .wp-next.on{display:block}' +
    '#wpUI.finale .wp-from,#wpUI.finale .wp-slot.empty{display:none}' +
    /* 壁炉前 */
    '#wpHearth{position:absolute;inset:0;z-index:70;font-family:"Songti SC","STSong","SimSun",serif;color:#f0e4c8;opacity:0;transition:opacity .5s;user-select:none;-webkit-user-select:none}' +
    '#wpHearth.in{opacity:1}' +
    '.wh-top{position:absolute;left:90px;right:90px;top:10px;text-align:center;text-shadow:0 2px 4px rgba(0,0,0,.9)}' +
    '.wh-say{font-size:21px;margin-top:6px}' +
    '.wh-slips{position:absolute;left:0;right:0;top:150px;display:flex;justify-content:center;gap:18px;flex-wrap:wrap;padding:0 160px}' +
    '.wh-slip{width:170px;padding:14px 10px 12px;background:linear-gradient(180deg,#f3e8cc,#dccb9f);color:#2e2114;text-align:center;border-radius:2px;box-shadow:0 6px 16px rgba(0,0,0,.65);cursor:pointer;transition:transform .55s cubic-bezier(.5,0,.8,.4),opacity .5s .1s}' +
    '.wh-slip:hover{transform:translateY(8px)}' +
    '.wh-slip.gone{pointer-events:none}' +
    '.wh-slip b{display:block;font-size:18px;font-weight:normal;letter-spacing:1px;border-bottom:1px solid rgba(58,42,24,.35);padding-bottom:5px;margin-bottom:5px}' +
    '.wh-slip span{font-size:15px}' +
    '.wh-all{position:absolute;left:50%;top:330px;transform:translateX(-50%);padding:8px 34px;font:inherit;font-size:19px;letter-spacing:5px;color:#f0e4c8;background:rgba(74,42,20,.92);border:1px solid #c9a548;border-radius:4px;cursor:pointer}' +
    '.wh-all:disabled{opacity:0}' +
    '.wh-rise{position:absolute;top:860px;transform:translate(-50%,0);padding:3px 14px;font-size:22px;white-space:nowrap;color:#fff3c8;text-shadow:0 0 12px #ffb040,0 0 4px #ff7a20,0 1px 2px #000;opacity:0;animation:wh-rise 4.6s linear forwards;pointer-events:none}' +
    '@keyframes wh-rise{0%{opacity:0;transform:translate(-50%,40px) scale(.7);animation-timing-function:ease-out}10%{opacity:1}46%{opacity:1;transform:translate(-50%,var(--up,-420px)) scale(1);animation-timing-function:ease-in}100%{opacity:1;transform:translate(1500px,calc(var(--up,-420px) - 60px)) scale(1)}}' +
    '.wh-rise.man{text-align:center;font-size:20px}.wh-rise.man svg{display:block;height:150px;margin:0 auto 4px;filter:drop-shadow(0 0 1px #ffdf9a) drop-shadow(0 0 3px #ffb04a) drop-shadow(0 0 14px rgba(255,130,30,.9))}' +
    '#wpUI.nodocs .wp-docs{display:none}' +
    '#wpUI.nodocs .wp-pieces{background:none;border:0;justify-content:center;gap:18px 40px;padding:26px 60px 0}#wpUI.nodocs .wp-pieces>h5{display:none}' +
    '.wp-tok.fire{width:auto;height:auto;padding:4px 6px;background:none;box-shadow:none;border-radius:0;animation:none}.wp-tok.fire svg{display:none}' +
    '.wp-tok.fire span{position:static;font-size:22px;white-space:nowrap;color:#fff3c8;text-shadow:0 0 12px #ffb040,0 0 4px #ff7a20,0 1px 2px #000}' +
    '.wp-tok.fire.sel{box-shadow:none}.wp-tok.fire.sel span{color:#fff;text-shadow:0 0 18px #ffd070,0 0 7px #ff9a30,0 1px 2px #000;border-bottom:2px solid #ffd070}' +
    /* 梦里的壁炉:四周压暗,文书从暗处飘进火里 */
    '#wpHearth.dream::before{content:"";position:absolute;inset:0;pointer-events:none;background:radial-gradient(60% 62% at 50% 72%,transparent 30%,rgba(6,3,10,.55) 70%,rgba(4,2,8,.9) 100%)}' +
    '.wh-paper{position:absolute;width:140px;min-height:74px;padding:10px 8px;box-sizing:border-box;font-size:13px;line-height:1.35;text-align:center;color:#3a2a18;background:linear-gradient(180deg,#efe3c4,#d6c399);box-shadow:0 6px 18px rgba(0,0,0,.7);opacity:.95;pointer-events:none;transition:transform 1.15s cubic-bezier(.45,0,.75,.35),opacity .5s .7s}' +
    '#wpSmoke{position:absolute;inset:0;z-index:71;pointer-events:none}' +
    '#wpSmoke i{position:absolute;left:960px;top:900px;width:340px;height:340px;margin:-170px 0 0 -170px;border-radius:50%;background:radial-gradient(circle,rgba(226,222,232,.5),rgba(200,196,210,.18) 55%,transparent 72%);filter:blur(14px);opacity:0;animation:wp-smoke 4.8s ease-in-out forwards}' +
    '#wpSmoke i:nth-child(2){animation-delay:.25s;--dx:-260px}#wpSmoke i:nth-child(3){animation-delay:.5s;--dx:240px}#wpSmoke i:nth-child(4){animation-delay:.75s;--dx:-520px}#wpSmoke i:nth-child(5){animation-delay:1s;--dx:500px}' +
    '@keyframes wp-smoke{0%{opacity:0;transform:translate(0,0) scale(.5)}18%{opacity:.9}45%{opacity:.8;transform:translate(calc(var(--dx,0px)*.5),-520px) scale(1.5)}80%{opacity:.6;transform:translate(var(--dx,0px),-30px) scale(1.2)}100%{opacity:0;transform:translate(var(--dx,0px),10px) scale(.7)}}' +
    '.wp-tok.cond{animation:wp-cond 1s ease-out backwards}' +
    '@keyframes wp-cond{0%{opacity:0;filter:blur(12px);transform:translateY(-46px) scale(1.25)}100%{opacity:1;filter:blur(0);transform:none}}' +
    /* 大图:透明的靶子、凭据纸条 */
    '.wp-tab{position:absolute;inset:0;width:100%;height:100%}' +
    '.wp-spot{position:absolute;border-radius:10px;cursor:pointer}' +
    '.wp-spot::after{content:attr(data-n) "\\A" attr(data-d);position:absolute;left:50%;top:100%;transform:translateX(-50%);margin-top:4px;padding:5px 12px;font-size:15px;line-height:1.5;width:max-content;max-width:330px;white-space:pre-line;text-align:left;color:#f3e7c9;background:rgba(24,13,8,.9);border-radius:4px;opacity:0;pointer-events:none;transition:opacity .2s;z-index:5}' +
    '.wp-spot.big::after{top:6px;margin:0}' +
    '.wp-spot:hover,.wp-spot.drop{box-shadow:0 0 0 3px rgba(255,236,170,.85),0 0 18px rgba(255,236,170,.5);background:rgba(255,236,170,.1)}' +
    '.wp-spot:hover::after,.wp-spot.drop::after{opacity:1}' +
    '.wp-spot.shake{animation:wp-shake .4s}' +
    '#wpUI.finale .wp-spot{display:none}' +
    '.wp-tok.slip{width:auto;max-width:520px;height:46px;padding:0 18px;display:flex;align-items:center;border-radius:2px;background:linear-gradient(180deg,#f3e8cc,#dccb9f);box-shadow:0 3px 8px rgba(0,0,0,.6);align-self:center}' +
    '.wp-tok.slip span{position:static;font-size:16px;color:#2e2114}' +
    '.wp-paper p.ln{display:flex;gap:18px;border-bottom:1px dotted rgba(58,42,24,.3);padding:2px 0;margin:0}.wp-paper p.ln b{flex:none;width:9em;font-weight:normal;color:#6c5638}' +
    /* 画在窗格里的:布景、人偶 */
    '.wp-bg{position:absolute;inset:0;width:100%;height:100%}' +
    '.lw-pane::after{content:"";position:absolute;inset:0;background:rgba(10,6,14,.6);opacity:0;transition:opacity .5s;pointer-events:none}.lw-pane.wp-dim::after{opacity:1}' +
    '.wp-fig{position:absolute;bottom:34px;width:120px;height:176px;margin-left:-60px;animation:wp-pop .35s}.wp-fig.n3{height:158px}.wp-fig.n3>i{font-size:14px}.wp-fig.n4{height:140px;width:100px;margin-left:-50px}.wp-fig.n4>i{font-size:12.5px}' +
    '.wp-fig svg{position:absolute;left:50%;bottom:0;height:100%;transform:translateX(-50%)}' +
    '.wp-fig>i{position:absolute;left:50%;bottom:-30px;transform:translateX(-50%);font:normal 16px/1 "Songti SC","STSong",serif;color:#f6ecd2;white-space:nowrap;text-shadow:0 1px 2px #000}' +
    '.lw-pane.wp-live .wp-fig svg{animation:wp-bob 2.6s ease-in-out infinite}' +
    '.lw-pane.wp-live .wp-fig:nth-of-type(2n) svg{animation-delay:-1.2s}' +
    '@keyframes wp-bob{50%{transform:translateX(-50%) translateY(-5px)}}' +
    '.lw-pane.wp-live .wp-fig.act-leave svg{animation:wp-leave 3.6s ease-in-out infinite}' +
    '@keyframes wp-leave{0%,15%{transform:translateX(-50%);opacity:1}70%,100%{transform:translateX(-190%);opacity:.15}}' +
    '.lw-pane.wp-live .wp-fig.act-board svg{animation:wp-board 3.6s ease-in-out infinite}' +
    '@keyframes wp-board{0%,30%{transform:translateX(-50%)}85%,100%{transform:translateX(-12%) scale(.94);opacity:.75}}' +
    '.lw-pane.wp-live .wp-fig.act-fall svg{animation:wp-fall 3s ease-in infinite}' +
    '@keyframes wp-fall{0%,12%{transform:translateX(-50%) translateY(-150px);opacity:0}20%{opacity:1}80%,100%{transform:translateX(-50%) translateY(70px) rotate(40deg);opacity:0}}' +
    '.lw-pane.wp-live .wp-fig.act-away svg{animation:wp-away 3.6s ease-in-out infinite}' +
    '@keyframes wp-away{0%,25%{transform:translateX(-50%)}80%,100%{transform:translateX(-150%);opacity:.3}}' +
    '.lw-pane.wp-live .wp-fig.act-down svg{animation:none;transform:translateX(30%) rotate(-84deg);transform-origin:50% 100%}' +
    '.wp-fig.fixed{animation:none}.wp-fig.lie svg,.lw-pane.wp-live .wp-fig.lie svg{animation:none;transform:translateX(-50%) rotate(-86deg);transform-origin:50% 100%}' +
    '.lw-pane.wp-live .wp-fig.act-point svg{animation:wp-point 1.8s ease-in-out infinite}' +
    '@keyframes wp-point{50%{transform:translateX(-58%) rotate(-4deg)}}';
  function css() { var st = document.getElementById('mpWinPlayCss'); if (!st) { st = document.createElement('style'); st.id = 'mpWinPlayCss'; document.head.appendChild(st); } st.textContent = CSS; }

  var S = null;   // 当前这出戏的状态

  /* 一件东西可以中途换样子:pieces[id].turn={flag,art,name};某一格摆对时(panes[i].sets=flag)立起这面旗,此后它在各格、窗台上都按 turn 画(宗四:贝利尼由活人变成墓碑) */
  function piece(id) { var p = S.data.pieces[id] || {}; if (!p.turn || !S.flags[p.turn.flag]) return p; var q = {}, k; for (k in p) q[k] = p[k]; for (k in p.turn) q[k] = p.turn[k]; return q; }
  function artOf(id) { var p = piece(id); return p.type === 'time' ? '' : (ART[p.art || id] ? ART[p.art || id]() : ''); }
  /* 这出戏眼下要走的步子:没到手的线人回信里的那几件(S.off)不算 */
  function liveSteps() { return S.data.steps.filter(function (x) { return S.off.indexOf(x.piece) < 0; }); }
  function has(piece) { return !!S && S.off.indexOf(piece) < 0; }
  /* 一句话可以按有没有某件凭据换说法:[{need:'flag',text},{unless:'flag',text},{text}],取头一条对得上的 */
  function fits(x) { return (!x.need || S.flags[x.need]) && (!x.unless || !S.flags[x.unless]); }
  function alt(v) { if (Object.prototype.toString.call(v) !== '[object Array]') return v; for (var i = 0; i < v.length; i++) if (fits(v[i])) return v[i].text; return ''; }
  function say(t) { var e = S.ui.querySelector('.wp-say'); if (!e) return; e.textContent = t || ''; e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); }

  /* ---------- 大图(mode:'tableau',宗二):整扇窗是一张图,凭据丢到图上的某一处,图就变一处 ----------
     图画在整块玻璃里(1590×610 的坐标);能接凭据的地方另在画布上盖一层透明的靶子(.wp-spot),位置按同一套坐标换算。
     人物、气泡、图标都是代码画的占位剪影,等正式美术来了按 几格戏-宗二-美术素材清单.md 换。 */
  var TW = 1590, TH = 610;
  /* 画法:不用符号。下半是一等车五号包厢里的实景(壁板、两排座椅、行李架、壁灯、地毯),人物有衣着和五官;
     气泡里不是图标,而是一幅幅小画(各有自己的背景):站台上有人登车、包厢里有人举刀、桌上的钱袋、诺塔的脸、握刀的手…… */
  var SKIN = '#d7ae8a', vigN = 0;
  /* 一幅小画:200×150 的画稿,放到 (x,62) 起、宽 w0 的圆角框里 */
  function vig(x, w0, inner) {
    var id = 'wpv' + (++vigN), k = w0 / 200;
    return '<g transform="translate(' + x + ' 62) scale(' + k + ')"><defs><clipPath id="' + id + '"><rect width="200" height="150" rx="14"/></clipPath></defs>' +
      '<rect x="-3" y="-1" width="206" height="156" rx="16" fill="rgba(20,12,24,.35)"/><g clip-path="url(#' + id + ')">' + inner + '</g>' +
      '<rect width="200" height="150" rx="14" fill="none" stroke="rgba(255,255,255,.85)" stroke-width="3"/></g>';
  }
  var cloak = function (x, y, s) { return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')" fill="#0e0b14"><path d="M-16 0 Q0 -14 16 0 L22 70 H-22 Z"/><circle cx="0" cy="-18" r="9"/><ellipse cx="0" cy="-25" rx="17" ry="3.5"/><path d="M-8 -34 H8 V-25 H-8 Z"/></g>'; };
  var VIG = {
    /* 买凶杀人:同一幅画里,诺塔闭着眼的脸(领口有血)和一只沾血的钱袋。
       face=false 时脸淡掉了;bag='blood' 沾血 / 'clean' 血褪了 / 不给就没有钱袋。 */
    nota: function (face, bag) {
      var h = '<rect width="200" height="150" fill="#5a1e2a"/><g fill="#4a1622"><circle cx="40" cy="36" r="6"/><circle cx="160" cy="36" r="6"/><circle cx="100" cy="20" r="6"/></g>';
      if (face) h += '<g transform="translate(' + (bag ? -30 : 0) + ' 0)"><path d="M40 150 Q100 96 160 150 Z" fill="#1a1a20"/><path d="M84 122 L100 150 L116 122 Z" fill="#ece6da"/><path d="M96 126 q10 10 2 24 h-10 q-4 -14 8 -24z" fill="#a01616"/>' +
        '<ellipse cx="100" cy="78" rx="34" ry="42" fill="#d9c2aa"/><path d="M66 70 Q100 22 134 70 Q118 46 100 46 Q82 46 66 70 Z" fill="#b9b4ac"/><path d="M70 96 Q100 136 130 96 Q118 118 100 118 Q82 118 70 96 Z" fill="#c9c4bc"/>' +
        '<g stroke="#5a4636" stroke-width="3" fill="none" stroke-linecap="round"><path d="M80 76 q8 5 16 0"/><path d="M104 76 q8 5 16 0"/><path d="M96 84 q4 10 0 12"/></g><path d="M86 100 q14 -8 28 0" stroke="#8a8478" stroke-width="5" fill="none"/></g>';
      if (bag) h += '<g transform="translate(' + (face ? 118 : 62) + ' ' + (face ? 58 : 34) + ') scale(' + (face ? .78 : 1) + ')"><path d="M30 44 H66 L60 56 Q92 78 76 112 H20 Q4 78 36 56 Z" fill="#8a6a44" stroke="#2a1a10" stroke-width="2"/><path d="M30 44 H66 L60 56 H36 Z" fill="#5a4028"/><path d="M36 56 H60" stroke="#c9a548" stroke-width="4"/>' +
        '<g fill="#e2c067" stroke="#8a6a2a" stroke-width="1.5"><ellipse cx="86" cy="110" rx="10" ry="4.5"/><ellipse cx="94" cy="102" rx="10" ry="4.5"/></g>' +
        (bag === 'blood' ? '<g fill="#b01818"><path d="M34 68 q10 16 0 26 q-10 -10 0 -26z"/><circle cx="58" cy="90" r="8"/><circle cx="46" cy="102" r="5"/><path d="M10 114 q30 -8 66 4 q-34 9 -66 -4z" opacity=".85"/></g>' : '') + '</g>';
      return h;
    },
    /* 握着刀的手:sleeve=袖子的颜色(看得出是谁的手);flip=刀尖朝左 */
    knife: function (sleeve, flip) {
      return '<rect width="200" height="150" fill="#16121c"/><g' + (flip ? ' transform="translate(200 0) scale(-1 1)"' : '') + '><path d="M0 110 Q60 96 96 100 L104 128 Q60 132 0 150 Z" fill="' + sleeve + '"/><path d="M92 92 Q118 84 126 100 Q130 118 108 128 Q92 126 88 110 Z" fill="' + SKIN + '"/><path d="M98 98 h22 M98 108 h24 M100 118 h18" stroke="#a8805e" stroke-width="2"/>' +
        '<path d="M112 96 L124 92 L128 116 L116 120 Z" fill="#5a3418"/><path d="M124 92 L190 60 L128 110 Z" fill="#dfe4ea" stroke="#1a1014" stroke-width="2"/><path d="M134 92 L176 70" stroke="#fff" stroke-width="2" opacity=".7"/></g>';
    }
  };
  /* 站着的人:120×300 的画稿,脚底中点在 (60,300),面朝右(要朝左就整个镜像)。
     kind='luigi'(工装、鸭舌帽、橙围巾) / 'giuseppe'(铁路制服、硬檐帽、票夹) / 'nota'(礼服、白衬衣、灰白须发,闭着眼)。
     pose='stand' 两臂垂着;'stab' 右臂平伸握刀;'hold' 两臂前伸(制住人)。arms=false 时不画手臂(另由 armsOf 盖在别人身上)。 */
  function armsOf(kind, pose) {
    var dark = kind === 'luigi' ? '#3e3226' : kind === 'nota' ? '#121218' : '#1b233a';
    if (pose === 'stab') return '<path d="M30 88 Q16 96 16 150 L18 186 H32 L34 110 Z" fill="' + dark + '"/><circle cx="25" cy="192" r="8" fill="' + SKIN + '"/>' +
      '<path d="M84 92 L150 112 L147 130 L82 116 Z" fill="' + dark + '"/><circle cx="154" cy="122" r="9" fill="' + SKIN + '"/>' +
      '<g transform="translate(160 122)"><path fill="#5a3418" stroke="#1a1014" stroke-width="2" d="M-14 -7 H10 V7 H-14 Z"/><path d="M-10 -7 V7 M6 -7 V7" stroke="#c9a548" stroke-width="3"/><path fill="#dfe4ea" stroke="#1a1014" stroke-width="2" d="M10 -7 L58 0 L10 7 Z"/></g>';
    if (pose === 'hold') return '<path d="M84 90 L156 104 L154 122 L82 112 Z" fill="' + dark + '"/><circle cx="160" cy="114" r="9" fill="' + SKIN + '"/>' +
      '<path d="M82 130 L152 150 L148 168 L80 152 Z" fill="' + dark + '"/><circle cx="156" cy="160" r="9" fill="' + SKIN + '"/>';
    if (pose === 'pinned') return '<path d="M30 88 Q14 100 22 150 L34 176 L44 168 L36 112 Z" fill="' + dark + '"/><path d="M90 88 Q106 100 98 150 L86 176 L76 168 L84 112 Z" fill="' + dark + '"/>';
    return '<path d="M30 88 Q16 96 16 150 L18 186 H32 L34 110 Z M90 88 Q104 96 104 150 L102 186 H88 L86 110 Z" fill="' + dark + '"/><circle cx="25" cy="192" r="8" fill="' + SKIN + '"/><circle cx="95" cy="192" r="8" fill="' + SKIN + '"/>';
  }
  function person(kind, pose, noArms) {
    var L1 = kind === 'luigi', N = kind === 'nota', coat = L1 ? '#5c4a36' : N ? '#1c1c24' : '#28334f', dark = L1 ? '#3e3226' : N ? '#121218' : '#1b233a', leg = L1 ? '#3a3a40' : N ? '#3a3a44' : '#1e2740', skin = N ? '#dcc7b0' : SKIN;
    return '<ellipse cx="60" cy="298" rx="46" ry="7" fill="rgba(0,0,0,.35)"/>' +
      '<path d="M40 190 H58 L56 286 H40 Z M62 190 H80 V286 H64 Z" fill="' + leg + '"/><path d="M32 284 H58 V296 H30 Z M62 284 H88 L90 296 H62 Z" fill="#17120f"/>' +
      '<path d="M30 86 Q60 70 90 86 L96 ' + (N ? 226 : 204) + ' H24 Z" fill="' + coat + '"/>' +
      (N ? '<path d="M46 84 L60 150 L74 84 Z" fill="#ece6da"/><path d="M56 92 h8 l-2 14 h-4z" fill="#3a1418"/>' : '<path d="M60 84 V204" stroke="' + dark + '" stroke-width="3"/><path d="M44 84 L60 112 L76 84" fill="none" stroke="' + dark + '" stroke-width="4"/>') +
      (noArms ? '' : armsOf(kind, pose)) +
      (L1 ? '<path d="M42 78 Q60 96 78 78 L74 96 Q60 106 46 96 Z" fill="#c8742c"/><path d="M24 150 H96 V160 H24 Z" fill="#2a2018"/>'
        : N ? '' : '<g fill="#d8b24c"><circle cx="66" cy="112" r="3.5"/><circle cx="66" cy="134" r="3.5"/><circle cx="66" cy="156" r="3.5"/><circle cx="66" cy="178" r="3.5"/></g><path d="M34 88 L84 170" stroke="#5a3a1e" stroke-width="6"/><rect x="18" y="162" width="28" height="30" rx="3" fill="#6b4424" stroke="#2a1a10" stroke-width="2"/>') +
      '<rect x="52" y="64" width="16" height="18" fill="' + skin + '"/><ellipse cx="60" cy="48" rx="19" ry="23" fill="' + skin + '"/><ellipse cx="41" cy="50" rx="4" ry="6" fill="#c79a78"/><ellipse cx="79" cy="50" rx="4" ry="6" fill="#c79a78"/>' +
      (N ? '<g fill="#fff" stroke="#3a2a20" stroke-width="1.5"><ellipse cx="52" cy="45" rx="5.5" ry="6.5"/><ellipse cx="68" cy="45" rx="5.5" ry="6.5"/></g><g fill="#2a1e18"><circle cx="53" cy="46" r="2.4"/><circle cx="69" cy="46" r="2.4"/></g><path d="M45 35 q7 -6 13 -2 M62 33 q7 -4 13 2" stroke="#8a8478" stroke-width="2.5" fill="none"/>' : '<g fill="#2a1e18"><circle cx="52" cy="46" r="2.4"/><circle cx="68" cy="46" r="2.4"/></g>') +
      '<path d="M60 48 q4 8 0 11" stroke="#a8805e" stroke-width="2.5" fill="none"/>' +
      (L1 ? '<path d="M50 62 q10 6 20 0" stroke="#5a4030" stroke-width="3" fill="none"/><path d="M42 58 q18 18 36 0 q-4 14 -18 14 q-14 0 -18 -14z" fill="#5a4030" opacity=".35"/><path d="M38 36 Q60 12 84 34 L94 40 L84 44 Q60 32 38 44 Z" fill="#4a4a52"/>'
        : N ? '<path d="M42 56 Q60 86 78 56 Q74 74 60 76 Q46 74 42 56 Z" fill="#c9c4bc"/><path d="M41 40 Q60 14 79 40 Q70 28 60 28 Q50 28 41 40 Z" fill="#b9b4ac"/><ellipse cx="60" cy="65" rx="5" ry="4" fill="#5a2a26"/>'
        : '<path d="M48 60 q12 -8 24 0 q-12 5 -24 0z" fill="#3a2a20"/><path d="M40 18 H80 V36 H92 V42 H40 Z" fill="#1b233a"/><path d="M40 30 H80" stroke="#a8322e" stroke-width="5"/><circle cx="60" cy="24" r="4" fill="#d8b24c"/>');
  }
  /* 三个人左右的位置始终不变:路易吉 600、诺塔 752、朱塞佩 852(脚底的 x)。变的是中间有没有那道门、谁在门里谁在门外:
     门里的人站得靠后(脚踩在 548 那条线上,画得小一点),到了门外就站到过道上(572,大一点)——诺塔一直在门里,不和门外的人站成一排。 */
  var LX = 600, NX = 752, GX = 852;
  function tabLayout() {
    /* 画上不再有气泡(用户 2026-12-20):能驳的只有车厢里的人和他们身上的东西。
       门洞:谁还在门里,门洞就开到能看见他;被请出去的人站在门外(门板盖不到他身上) */
    var F = S.flags;
    return { wall: !!(F.split || F.outL), dl: F.outL ? NX - 66 : LX - 74, dr: F.split ? NX + 58 : GX + 78, dt: 252 };   // dt=门洞上沿:压在所有人头顶之上,不遮脸
  }
  function tabDraw() {
    if (S.data.scene === 'tear') return tearDraw();
    if (S.data.scene === 'tear3') return tear3Draw();
    var F = S.flags, A = tabLayout(), sc = w.MP_WINDOW.scene(0); if (!sc) return; vigN = 0;
    var gIn = !F.split, lIn = !F.outL;                         // 朱塞佩/路易吉还在不在包厢里
    /* 路易吉的刀:法医那件凭据丢上来以前刀上带血;丢上来以后整把刀从画上消失(用户 2026-12-21)。朱塞佩腰间的钱袋:账本丢上来以前沾着血 */
    var kBlood = '<g fill="#b01818"><path d="M32 -5 L58 0 L32 5 Z"/><circle cx="44" cy="12" r="3.5"/><circle cx="53" cy="20" r="2.5"/></g>';
    var knifeDown = function (x, y, k) { return '<g transform="translate(' + x + ' ' + y + ') rotate(84) scale(' + k + ')"><path fill="#5a3418" stroke="#1a1014" stroke-width="2" d="M-14 -7 H10 V7 H-14 Z"/><path d="M-10 -7 V7 M6 -7 V7" stroke="#c9a548" stroke-width="3"/><path fill="#dfe4ea" stroke="#1a1014" stroke-width="2" d="M10 -7 L52 0 L10 7 Z"/>' + kBlood + '</g>'; };
    var purse = '<g transform="translate(66 176) scale(.55)"><path d="M30 44 H66 L60 56 Q92 78 76 112 H20 Q4 78 36 56 Z" fill="#8a6a44" stroke="#2a1a10" stroke-width="4"/><path d="M30 44 H66 L60 56 H36 Z" fill="#5a4028"/><path d="M36 56 H60" stroke="#c9a548" stroke-width="6"/><path d="M48 20 V44" stroke="#2a1a10" stroke-width="5"/>' +
      (F.m_money ? '' : '<g fill="#b01818"><path d="M34 66 q12 16 0 28 q-12 -12 0 -28z"/><circle cx="60" cy="90" r="9"/><circle cx="46" cy="104" r="6"/><path d="M40 114 q6 16 0 26 q-6 -10 0 -26z"/></g>') + '</g>';
    var h = '<svg class="wp-tab" viewBox="0 0 ' + TW + ' ' + TH + '" preserveAspectRatio="none">' +
      '<defs><linearGradient id="tbWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(58,34,22,0)"/><stop offset=".2" stop-color="rgba(58,34,22,.82)"/><stop offset="1" stop-color="rgba(40,22,14,.96)"/></linearGradient>' +
      '<linearGradient id="tbCor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(96,62,36,0)"/><stop offset=".16" stop-color="#6e4728"/><stop offset="1" stop-color="#4c2e18"/></linearGradient>' +
      '<linearGradient id="tbSeat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a2a38"/><stop offset="1" stop-color="#4a1622"/></linearGradient>' +
      '<radialGradient id="tbLamp"><stop offset="0" stop-color="rgba(255,214,140,.55)"/><stop offset="1" stop-color="rgba(255,214,140,0)"/></radialGradient></defs>';
    /* —— 最里层:五号包厢(壁板、行李架、壁灯、两排座椅、地毯) —— */
    h += '<rect x="0" y="250" width="' + TW + '" height="310" fill="url(#tbWall)"/>' +
      '<g stroke="rgba(20,10,6,.55)" stroke-width="4" fill="none"><rect x="330" y="350" width="200" height="170"/><rect x="1000" y="350" width="260" height="170"/></g>' +
      '<g stroke="#c9a548" stroke-width="5" fill="none" opacity=".8"><path d="M40 318 H300 M40 318 L60 340 M300 318 L280 340"/><path d="M1290 318 H1550 M1290 318 L1310 340 M1550 318 L1530 340"/></g>' +
      '<circle cx="740" cy="318" r="130" fill="url(#tbLamp)"/><path d="M726 300 h28 l8 26 h-44 z" fill="#f1dca0"/><rect x="734" y="286" width="12" height="14" fill="#8a6a2a"/>';
    var seat = function (x, flip) { return '<g transform="translate(' + x + ' 0)' + (flip ? ' scale(-1 1)' : '') + '"><path d="M0 366 Q0 350 16 350 H150 Q166 350 166 366 V500 H0 Z" fill="url(#tbSeat)"/><g fill="#3a1018"><circle cx="42" cy="392" r="5"/><circle cx="84" cy="392" r="5"/><circle cx="126" cy="392" r="5"/><circle cx="42" cy="440" r="5"/><circle cx="84" cy="440" r="5"/><circle cx="126" cy="440" r="5"/></g><path d="M-10 496 H210 Q222 496 222 510 V548 H-10 Z" fill="#6a2230"/><path d="M-10 546 H222 V562 H-10 Z" fill="#3a2414"/></g>'; };
    h += seat(30, false) + seat(1560, true);
    h += '<rect x="0" y="558" width="' + TW + '" height="52" fill="#4a1a22"/><path d="M0 558 H' + TW + '" stroke="#2a0e14" stroke-width="5"/><g stroke="rgba(226,192,103,.25)" stroke-width="2"><path d="M0 578 H' + TW + ' M0 596 H' + TW + '"/></g>';
    /* 把一个人(120×300 的画稿)放到脚底 (cx, foot)、缩放 k;lean=向后仰的角度(绕脚底转) */
    var at = function (cx, flip, inner, out, lean) { var k = out ? 1.04 : .93, foot = out ? 574 : 548; return '<g transform="translate(' + cx + ' ' + foot + ')' + (lean ? ' rotate(' + lean + ')' : '') + ' scale(' + (flip ? -k : k) + ' ' + k + ') translate(-60 -300)">' + inner + '</g>'; };
    /* —— 包厢里的人:诺塔总在(被攻击的样子:身子往后仰,眼睛睁着);朱塞佩在他身后制着他、路易吉举刀刺他的胸口;最后是两个黑影 —— */
    if (F.__all) h += '<g opacity=".96">' + cloak(NX + 34, 342, 2.6) + cloak(NX - 44, 348, 2.5) + '</g>';
    if (gIn) h += at(GX, true, person('giuseppe', 'hold', true) + purse);
    h += at(NX, false, person('nota', gIn || F.__all ? 'pinned' : 'stand'), false, 9);
    if (gIn) h += at(GX, true, armsOf('giuseppe', 'hold'));                                   // 他的两只手盖在诺塔身上
    if (lIn) h += F.knifeL ? at(LX, false, person('luigi', 'stand')) : at(LX, false, person('luigi', 'stab') + '<g transform="translate(160 122)">' + kBlood + '</g>');
    /* —— 中间那一层:包厢的门(过道一侧的板壁)。它一出现,还在门里的人只能从门洞里看见,被还了清白的人站在门外 —— */
    if (A.wall) {
      h += '<path fill-rule="evenodd" fill="url(#tbCor)" d="M0 232 H' + TW + ' V562 H0 Z M' + A.dl + ' ' + A.dt + ' H' + A.dr + ' V562 H' + A.dl + ' Z"/>' +
        '<path fill="none" stroke="#2c1a0c" stroke-width="12" d="M' + A.dl + ' 562 V' + A.dt + ' H' + A.dr + ' V562"/><path fill="none" stroke="#a87a44" stroke-width="3" d="M' + (A.dl - 9) + ' 562 V' + (A.dt - 6) + ' H' + (A.dr + 9) + ' V562"/>' +
        '<rect x="' + (A.dl - 150) + '" y="' + A.dt + '" width="142" height="' + (562 - A.dt) + '" fill="#5c3a20" stroke="#2c1a0c" stroke-width="5"/><rect x="' + (A.dl - 132) + '" y="' + (A.dt + 20) + '" width="106" height="120" fill="#1a2038" stroke="#2c1a0c" stroke-width="4"/><rect x="' + (A.dl - 26) + '" y="440" width="10" height="34" rx="4" fill="#c9a548"/>' +
        '<rect x="' + (A.dl - 103) + '" y="' + (A.dt + 156) + '" width="48" height="30" rx="3" fill="#c9a548"/><text x="' + (A.dl - 79) + '" y="' + (A.dt + 179) + '" text-anchor="middle" font-size="24" font-family="Georgia,serif" fill="#2a1a10">5</text>' +
        '<g fill="none" stroke="rgba(30,16,8,.5)" stroke-width="4"><rect x="60" y="330" width="' + Math.max(40, A.dl - 280) + '" height="190"/><rect x="' + (A.dr + 150) + '" y="330" width="' + (TW - A.dr - 210) + '" height="190"/></g>' +
        '<path d="M0 316 H' + (A.dl - 160) + ' M' + (A.dr + 16) + ' 316 H' + TW + '" stroke="#c9a548" stroke-width="4" opacity=".55"/>' +
        '<rect x="0" y="558" width="' + A.dl + '" height="52" fill="#3a2a20"/><rect x="' + A.dr + '" y="558" width="' + (TW - A.dr) + '" height="52" fill="#3a2a20"/><path d="M0 558 H' + A.dl + ' M' + A.dr + ' 558 H' + TW + '" stroke="#1c120a" stroke-width="5"/>';
      /* 门外的人:左右没动,只是往前站到了过道上 */
      if (!gIn) h += at(GX, true, person('giuseppe', 'stand') + purse, true);
      if (!lIn) h += at(LX, false, person('luigi', 'stand'), true) + (F.knifeL ? '' : knifeDown(LX + 42, 478, 1));
    }
    var lab = function (t, x) { return '<text x="' + x + '" y="604" text-anchor="middle" font-size="21" font-family="Songti SC,STSong,serif" fill="#f6ecd2" stroke="#1a0e0a" stroke-width="4" paint-order="stroke">' + t + '</text>'; };
    h += lab('路易吉', LX) + lab('诺塔', NX - 2) + lab('朱塞佩', GX + 20) + '</svg>';
    /* 靶子(盖在画布上的透明块):三个人,再加路易吉的刀、朱塞佩的钱袋(后铺的在上面,所以刀和钱袋压在人身上) */
    var R = { luigi: [LX - 60, 270, 120, 300], giuseppe: [GX - 24, 270, 100, 300], nota: [NX - 52, 270, 92, 290],
      purse: gIn ? [GX - 62, 446, 64, 56] : [GX - 66, 462, 66, 58] };
    if (!F.knifeL) R.knifeL = lIn ? [LX + 78, 368, 130, 56] : [LX + 16, 452, 66, 104];
    tabCommit(sc, h, R);
  }
  /* 换画面不硬切:新的一层叠在上面,用 1.8 秒慢慢显出来,显完再把旧的一层淡掉;再按 R 重铺靶子(后铺的在上面) */
  /* 鼠标停在靶子上时说的话:这个人/这件东西眼下在画里是什么情形(spots[id].before/after;alt=还没驳倒、但别处已经变了时的说法) */
  function spotState(id) {
    var sp = S.data.spots[id] || {}, F = S.flags, done = sp.on === 'all' ? F.__all : F[sp.on];
    if (done) return L(sp.after) || '';
    if (sp.alt && F[sp.alt.flag]) return L(sp.alt.text) || '';
    return L(sp.before) || '';
  }
  function tabCommit(sc, h, R, big) {
    var olds = [].slice.call(sc.querySelectorAll('.wp-tab')), box = document.createElement('div'); box.innerHTML = h; var nu = box.firstChild;
    if (!olds.length) sc.appendChild(nu);
    else {
      nu.style.opacity = '0'; nu.style.transition = 'opacity 1.8s ease-in-out'; sc.appendChild(nu); void nu.getBoundingClientRect(); nu.style.opacity = '1';
      olds.forEach(function (o) { setTimeout(function () { o.style.transition = 'opacity .6s'; o.style.opacity = '0'; setTimeout(function () { o.remove(); }, 640); }, 1800); });
    }
    S.zones.forEach(function (z) { z.remove(); }); S.zones = [];
    Object.keys(R).forEach(function (id) {
      var z = document.createElement('div'); z.className = 'wp-spot' + (big && big[id] ? ' big' : ''); z.dataset.s = id; z.dataset.n = L((S.data.spots[id] || {}).name); z.dataset.d = spotState(id); z._r = R[id];
      S.ui.insertBefore(z, S.ui.querySelector('.wp-tray')); S.zones.push(z);
    });
    tabFit();
  }
  /* 靶子跟着玻璃走:玻璃在屏幕上的位置每次现量(镜头还在转、窗口改了大小,量到的都会变),量完按同一套坐标把靶子摆上去 */
  function tabFit() {
    if (!S || !S.tab) return; var sc = w.MP_WINDOW.scene(0); if (!sc) return;
    var cr = S.canvas.getBoundingClientRect(), k = cr.width / 1920, gr = sc.parentNode.getBoundingClientRect();
    var g = S.glass = { x: (gr.left - cr.left) / k, y: (gr.top - cr.top) / k, w: gr.width / k, h: gr.height / k };
    S.zones.forEach(function (z) { var r = z._r; if (!r) return; z.style.cssText = 'left:' + (g.x + r[0] / TW * g.w) + 'px;top:' + (g.y + r[1] / TH * g.h) + 'px;width:' + (r[2] / TW * g.w) + 'px;height:' + (r[3] / TH * g.h) + 'px'; });
  }
  /* ---------- 宗四(scene:'tear'):画面不改,只破开 ----------
     左=总经理办公室(公爵对拉玛卡说贷款没有问题),中=调查委员会(帕里佐罗说他不清楚),右=苏塞的码头(丰塔纳说那天他在这里交货);诺塔倒在最前面的地上。
     每个人头上摆着他说的话,一句一条,都是靶子。凭据要丢到它驳得倒的那一句上;丢对了,那句话连同它后面的一格画面一起撕开。
     一块画面分几格、一格对一件凭据;全撕开时整块都是后面的画。拉玛卡站在画面前头,不会被撕掉。 */
  var FONT = 'Songti SC,STSong,serif';
  var WHO = {
    duke: { coat: '#232c4a', dark: '#161c30', leg: '#1c2238', hair: '#cfcac2', must: '#cfcac2', sash: 1 },
    anfossi: { coat: '#4c5a44', dark: '#323c2c', leg: '#2e2e34', hair: '#6a4426', must: '#6a4426' },
    paliz: { coat: '#15151b', dark: '#0b0b10', leg: '#1e1e26', hair: '#1c1612', must: '#1c1612', big: 1, rose: 1 },
    lamarca: { coat: '#6f6a62', dark: '#4c4842', leg: '#3c3a38', hair: '#4a3626', specs: 1 },
    fontana: { coat: '#3c3430', dark: '#26201c', leg: '#2e2a2a', hair: '#2a2018', cap: 1, stub: 1 },
    nota: { coat: '#1c1c24', dark: '#121218', leg: '#2a2a34', hair: '#b9b4ac', must: '#c9c4bc', big: 1 },
    bellini: { coat: '#6a5438', dark: '#48382a', leg: '#3a322c', hair: '#3a2a1c', must: '#3a2a1c' },   // 宗四:借款人贝利尼(活人的样子;查出他早死了以后换成墓碑,见 pieces.turn)
    deli: { coat: '#5a4630', dark: '#3c2e1e', leg: '#3a3026', hair: '#2a2018', must: '#2a2018', big: 1, cap: 1 },
    poor: { coat: '#6a6258', dark: '#4a443c', leg: '#4a4640', hair: '#5a5048', stub: 1, cap: 1 },
    herd: { coat: '#6a6258', dark: '#4a443c', leg: '#4a4640', hair: '#5a5048', stub: 1, cap: 1, blind: 1 },   // 宗三右幅倒地的人:左眼是白的
    deliman: { coat: '#6a5236', dark: '#4a3a26', leg: '#3a3026', hair: '#2a2018', stub: 1, cap: 1 },
    /* 一家三口:父亲(红褐头发、大胡子)、母亲(盘发)、儿子(同父亲的头发)。coach/cook/boy=在府里当差时的衣裳;带 R 的=逃荒时的破衣裳,脸不变 */
    coach: { coat: '#4a3c52', dark: '#32283a', leg: '#2e2a34', hair: '#9a4e1e', must: '#9a4e1e', big: 1 },
    cook: { coat: '#7a6a5a', dark: '#5a4c40', leg: '#5a4c40', hair: '#3a1e14', dress: 1 },
    boy: { coat: '#4a3c52', dark: '#32283a', leg: '#2e2a34', hair: '#9a4e1e' },
    coachR: { coat: '#6a6258', dark: '#4a443c', leg: '#4a4640', hair: '#9a4e1e', must: '#9a4e1e', big: 1, patch: 1 },
    cookR: { coat: '#75695a', dark: '#544a3e', leg: '#5a5248', hair: '#3a1e14', dress: 1, patch: 1 },
    boyR: { coat: '#5a5a4a', dark: '#3e3e32', leg: '#44443a', hair: '#9a4e1e', patch: 1 },
    cop: { coat: '#1b233a', dark: '#121828', leg: '#1e2740', hair: '#2a2018', must: '#2a2018', cap: 1 },
    laz: { coat: '#3a3c4a', dark: '#26283a', leg: '#2a2a34', hair: '#6a5a4a', must: '#6a5a4a' },
    thug: { coat: '#2e2a26', dark: '#1c1a18', leg: '#262422', hair: '#1c1612', cap: 1, stub: 1 },
    raff: { coat: '#2a1c2c', dark: '#1a101c', leg: '#221a26', hair: '#3a2a20', must: '#3a2a20', big: 1, rose: 1 }
  };
  /* 一位先生:120×300 的画稿,脚底中点 (60,300),面朝右 */
  function gent(k, arms) {
    var o = WHO[k], a = arms != null ? arms : '<path d="M30 88 Q16 96 16 150 L18 186 H32 L34 110 Z M90 88 Q104 96 104 150 L102 186 H88 L86 110 Z" fill="' + o.dark + '"/><circle cx="25" cy="192" r="8" fill="' + SKIN + '"/><circle cx="95" cy="192" r="8" fill="' + SKIN + '"/>';
    return '<ellipse cx="60" cy="298" rx="46" ry="7" fill="rgba(0,0,0,.35)"/>' +
      (o.dress ? '<path d="M26 200 H94 L104 290 H16 Z" fill="' + o.leg + '"/><path d="M36 286 H56 V296 H34 Z M64 286 H84 L86 296 H64 Z" fill="#17120f"/>' : '<path d="M40 190 H58 L56 286 H40 Z M62 190 H80 V286 H64 Z" fill="' + o.leg + '"/><path d="M32 284 H58 V296 H30 Z M62 284 H88 L90 296 H62 Z" fill="#17120f"/>') +
      '<path d="M30 86 Q60 70 90 86 L96 214 H24 Z" fill="' + o.coat + '"/><path d="M48 84 L60 136 L72 84 Z" fill="#ece6da"/><path d="M56 90 h8 l-2 12 h-4z" fill="' + (o.rose ? '#8a1c22' : '#2a2430') + '"/>' +
      (o.sash ? '<path d="M38 88 L86 176 L78 182 L32 96 Z" fill="#c9a548"/><circle cx="44" cy="120" r="6" fill="#e2c067" stroke="#8a6a2a" stroke-width="1.5"/>' : '') +
      (o.rose ? '<circle cx="42" cy="112" r="5" fill="#b02a2e"/>' : '') +
      (o.patch ? '<g stroke="#2e2820" stroke-width="1.5" stroke-dasharray="3 2"><rect x="36" y="150" width="17" height="15" fill="#8a7c62"/><rect x="68" y="116" width="13" height="13" fill="#4e4738"/><rect x="62" y="176" width="15" height="12" fill="#7a6c54"/></g>' : '') + a +
      '<rect x="52" y="64" width="16" height="18" fill="' + SKIN + '"/><ellipse cx="60" cy="48" rx="19" ry="23" fill="' + SKIN + '"/><ellipse cx="41" cy="50" rx="4" ry="6" fill="#c79a78"/><ellipse cx="79" cy="50" rx="4" ry="6" fill="#c79a78"/>' +
      '<g fill="#2a1e18"><circle cx="52" cy="46" r="2.4"/><circle cx="68" cy="46" r="2.4"/></g><path d="M60 48 q4 8 0 11" stroke="#a8805e" stroke-width="2.5" fill="none"/>' +
      (o.blind ? '<circle cx="52" cy="46" r="4.2" fill="#f4f0e6" stroke="#8a8478" stroke-width="1"/>' : '') +
      (o.specs ? '<g fill="none" stroke="#2a2420" stroke-width="2"><circle cx="52" cy="46" r="6"/><circle cx="68" cy="46" r="6"/><path d="M58 46 h4"/></g>' : '') +
      (o.must ? '<path d="M' + (o.big ? '44 60 q16 -10 32 0 q-16 9 -32 0z' : '49 61 q11 -7 22 0 q-11 5 -22 0z') + '" fill="' + o.must + '"/>' : '<path d="M52 63 q8 4 16 0" stroke="#6a4a3a" stroke-width="2.5" fill="none"/>') +
      (o.stub ? '<path d="M42 56 q18 22 36 0 q-4 16 -18 16 q-14 0 -18 -16z" fill="#3a2a20" opacity=".4"/>' : '') +
      (o.cap ? '<path d="M38 36 Q60 12 84 34 L94 40 L84 44 Q60 32 38 44 Z" fill="#2c2c34"/>' : '<path d="M41 42 Q40 20 60 20 Q80 20 79 42 Q72 30 60 30 Q48 30 41 42 Z" fill="' + o.hair + '"/>' + (o.dress ? '<circle cx="60" cy="18" r="9" fill="' + o.hair + '"/>' : ''));
  }
  /* 把折线抖成撕口:每一段切成二十几像素的小段,左右错开 */
  function torn(pts) {
    var out = [pts[0]], n = 0;
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.sqrt(dx * dx + dy * dy), m = Math.max(1, Math.round(len / 24));
      for (var j = 1; j <= m; j++) { var t = j / m, off = j < m ? ((n++ % 2) ? 7 : -6) + ((n * 37) % 5) : 0; out.push([a[0] + dx * t - dy / len * off, a[1] + dy * t + dx / len * off]); }
    }
    return out;
  }
  var path = function (pts) { return 'M' + pts.map(function (p) { return Math.round(p[0]) + ' ' + Math.round(p[1]); }).join(' L') + ' Z'; };
  /* 破口里的一格(200×150 的画稿,左上角放在 x,y):里面的画 + 底下一行小字 */
  function slot(x, y, inner, label, k) {
    var id = 'wpt' + (++vigN);
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + (k || .93) + ')"><defs><clipPath id="' + id + '"><rect width="200" height="150"/></clipPath></defs><g clip-path="url(#' + id + ')">' + inner + '</g>' +
      '<text x="100" y="145" text-anchor="middle" font-size="18" font-family="' + FONT + '" fill="#f6ecd2" stroke="#150a0c" stroke-width="5" paint-order="stroke">' + label + '</text></g>';
  }
  var sheet = function (x, y, wd, ht, inner) { return '<rect x="' + x + '" y="' + y + '" width="' + wd + '" height="' + ht + '" fill="#e9dfc6" stroke="#6a5a3c" stroke-width="2"/>' + inner; };
  var txt = function (x, y, s, t, fill, anchor) { return '<text x="' + x + '" y="' + y + '" font-size="' + s + '" font-family="' + FONT + '" fill="' + (fill || '#2a2018') + '" text-anchor="' + (anchor || 'middle') + '">' + t + '</text>'; };
  var REVEAL = {
    dead: function () { return ['<path d="M56 150 V62 Q56 18 100 18 Q144 18 144 62 V150 Z" fill="#8d8a86" stroke="#34322f" stroke-width="3"/><path d="M100 30 V66 M86 42 H114" stroke="#34322f" stroke-width="5"/>' + txt(100, 96, 21, '贝利尼') + '<path d="M30 150 q20 -16 40 0 M130 150 q20 -14 40 0" stroke="#3c5a34" stroke-width="5" fill="none"/>', '借款人早已身故']; },
    guar: function () { return ['<g transform="translate(6 8)">' + gent('anfossi', '<path d="M30 88 Q16 96 16 150 L18 186 H32 L34 110 Z" fill="#323c2c"/><path d="M84 90 L142 112 L138 128 L82 112 Z" fill="#323c2c"/>') + '</g>' +
      '<g transform="rotate(-8 150 112)">' + sheet(120, 92, 70, 44, txt(155, 122, 19, '借据')) + '</g><circle cx="146" cy="126" r="10" fill="' + SKIN + '"/>', '具保人　安福西']; },
    appr: function () { return ['<g transform="translate(6 8)">' + gent('duke', '<path d="M30 88 Q16 96 16 150 L18 186 H32 L34 110 Z" fill="#161c30"/><path d="M84 90 L138 108 L134 124 L82 112 Z" fill="#161c30"/>') + '</g>' +
      sheet(122, 92, 68, 44, '<path d="M130 106 h50 M130 116 h38" stroke="#6a5a3c" stroke-width="2"/><path d="M140 128 q10 -8 18 0 q8 6 16 -4" stroke="#1a1420" stroke-width="2.5" fill="none"/>') + '<circle cx="142" cy="122" r="9" fill="' + SKIN + '"/><path d="M146 118 L178 66 q8 6 4 16 Z" fill="#f4efe2" stroke="#6a5a3c" stroke-width="1.5"/>', '公爵批示：照付']; },
    feast: function () { var g = function (k, x, y, s, f) { return '<g transform="translate(' + x + ' ' + y + ') scale(' + (f ? -s : s) + ' ' + s + ')">' + gent(k, '') + '</g>'; };
      return ['<circle cx="100" cy="30" r="60" fill="rgba(255,214,140,.22)"/>' + g('anfossi', 14, 22, .72) + g('duke', 186, 22, .72, true) +
        '<path d="M0 104 H200 V150 H0 Z" fill="#efe9dc"/><path d="M0 104 H200" stroke="#b9b09c" stroke-width="3"/>' +
        '<g fill="#e7d7a0" stroke="#8a6a2a" stroke-width="1.5"><path d="M76 74 h12 l-3 12 h-6 z M112 74 h12 l-3 12 h-6 z"/><path d="M82 86 v12 M118 86 v12" fill="none"/></g>' +
        '<g transform="rotate(-6 100 126)">' + sheet(68, 110, 64, 34, txt(100, 133, 14, '你我同道', '#2a2018')) + '</g>', '安福西与公爵早是同道']; },
    citrus: function () { return [sheet(30, 6, 140, 118, '<path d="M42 30 h116 M42 64 h116 M42 98 h116" stroke="#b9ac8c" stroke-width="1.5"/>' + txt(100, 54, 22, '二月一日', '#3a3028') + '<path d="M50 46 H150" stroke="#a01616" stroke-width="3"/>' + txt(100, 90, 23, '二月三日', '#a01616')), '货款按三日行情']; },
    pay: function () { return [sheet(26, 6, 148, 118, txt(100, 30, 16, '第406号支付令') + '<path d="M40 38 h120" stroke="#b9ac8c" stroke-width="1.5"/>' + txt(100, 58, 14, '指定收款人', '#5a4a34') + txt(100, 84, 20, '帕里佐罗', '#3a3028') + '<path d="M54 77 H146" stroke="#a01616" stroke-width="3"/>' + txt(100, 112, 20, '安福西', '#a01616')), '收款人改过']; },
    bail: function () { return [sheet(26, 6, 148, 118, txt(100, 34, 18, '具保呈请') + '<path d="M40 44 h120" stroke="#b9ac8c" stroke-width="1.5"/>' + txt(100, 70, 15, '保证人', '#5a4a34') + txt(100, 98, 18, '拉斐莱·帕里佐罗', '#1a1420')) +
      '<g fill="#e2c067" stroke="#8a6a2a" stroke-width="1.5"><ellipse cx="160" cy="118" rx="12" ry="5"/><ellipse cx="170" cy="110" rx="12" ry="5"/></g>', '保证人　帕里佐罗']; }
  };
  var put = function (cx, foot, k, flip, inner, rot) { return '<g transform="translate(' + cx + ' ' + foot + ')' + (rot ? ' rotate(' + rot + ')' : '') + ' scale(' + (flip ? -k : k) + ' ' + k + ') translate(-60 -300)">' + inner + '</g>'; };
  var BUB = 'fill="rgba(244,240,232,.95)" stroke="#2a1e18" stroke-width="3"';
  var bubble = function (x, y, wd, ht, lines, tx, ty) {
    return '<g ' + BUB + '><circle cx="' + tx + '" cy="' + ty + '" r="7"/><circle cx="' + (tx + (x + wd / 2 - tx) * .35) + '" cy="' + (ty - (ty - y - ht) * .5) + '" r="11"/><rect x="' + x + '" y="' + y + '" width="' + wd + '" height="' + ht + '" rx="34"/></g>' +
      lines.map(function (t, i) { return txt(x + wd / 2, y + ht / 2 + 9 + (i - (lines.length - 1) / 2) * 32, 24, t, '#1e1612'); }).join('');
  };
  /* 一句话一条(都是靶子):r=[x,y,宽,高] */
  var pill = function (r, t) { return '<rect x="' + r[0] + '" y="' + r[1] + '" width="' + r[2] + '" height="' + r[3] + '" rx="23" ' + BUB + '/>' + txt(r[0] + r[2] / 2, r[1] + r[3] / 2 + 8, 23, t, '#1e1612'); };
  var dots = function (pts) { return '<g ' + BUB + '>' + pts.map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + p[2] + '"/>'; }).join('') + '</g>'; };
  /* 撕画面(宗三、宗四共用)。PANES=[{id,xs,ys,cells(每格由哪件凭据撕开),arts(后面的画各占哪一块)}],RV=后面的画 */
  function tearPanes(PANES, F, RV, mute) {
    /* —— 撕口:一格一格撕。相邻两格共用同一条撕边,所以撕开的几格连成一片,只有「撕开/没撕开」交界的地方才画纸边 —— */
    var h = '';
    PANES.forEach(function (P) {
      var nx = P.xs.length - 1, ny = P.ys.length - 1, V = [], H = [], i, j, clip = '', art = '', rim = '';
      for (i = 0; i <= nx; i++) { V[i] = []; for (j = 0; j < ny; j++) { var a = [P.xs[i], P.ys[j]], b = [P.xs[i], P.ys[j + 1]]; V[i][j] = i > 0 && i < nx ? torn([a, b]) : [a, b]; } }
      for (j = 0; j <= ny; j++) { H[j] = []; for (i = 0; i < nx; i++) { var c = [P.xs[i], P.ys[j]], d = [P.xs[i + 1], P.ys[j]]; H[j][i] = j > 0 && j < ny ? torn([c, d]) : [c, d]; } }
      var on = function (ci, cj) { return ci >= 0 && cj >= 0 && ci < nx && cj < ny && !!F[P.cells[cj][ci]]; };
      var line = function (pts) { var dd = 'M' + pts.map(function (p) { return Math.round(p[0]) + ' ' + Math.round(p[1]); }).join(' L'); return '<path d="' + dd + '" fill="none" stroke="rgba(10,6,8,.6)" stroke-width="10" stroke-linejoin="round" stroke-linecap="round"/><path d="' + dd + '" fill="none" stroke="#efe6d2" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>'; };
      for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) {
        if (!on(i, j)) continue;
        clip += '<path d="' + path(H[j][i].concat(V[i + 1][j], H[j + 1][i].slice().reverse(), V[i][j].slice().reverse())) + '"/>';
      }
      /* 后面的画整幅都画上,露出多少由撕口决定 */
      P.arts.forEach(function (A) { var r = RV[A[0]](F), cw = A[3] - A[1], ch = A[4] - A[2], k = Math.min((cw - 24) / 200, (ch - 24) / 150);
        art += '<circle cx="' + (A[1] + cw / 2) + '" cy="' + (A[2] + ch / 2) + '" r="' + (Math.min(cw, ch) * .55) + '" fill="url(#t4Glow)"/>' + slot(A[1] + (cw - 200 * k) / 2, A[2] + (ch - 150 * k) / 2, r[0], mute ? '' : r[1], k); });
      for (j = 0; j < ny; j++) for (i = 1; i < nx; i++) if (on(i - 1, j) !== on(i, j)) rim += line(V[i][j]);
      for (j = 1; j < ny; j++) for (i = 0; i < nx; i++) if (on(i, j - 1) !== on(i, j)) rim += line(H[j][i]);
      if (clip) h += '<defs><clipPath id="t4' + P.id + '">' + clip + '</clipPath></defs><g clip-path="url(#t4' + P.id + ')"><rect x="0" y="0" width="' + TW + '" height="' + TH + '" fill="#2a0f16"/>' + art + '</g>' + rim;
    });
    return h;
  }
  function tearDraw() {
    var F = S.flags, sc = w.MP_WINDOW.scene(0); if (!sc) return; vigN = 0;
    /* 三块画面:每块分成几格,一格对一件凭据;那件凭据丢对了,这一格就撕开。全撕开=整块都是后面的画 */
    var PANES = [
      /* 办公室左上那一块(墓碑)压在公爵的三句话底下,横着分三条:驳倒一句撕开一条,三句都驳倒墓碑才看得全 */
      { id: 'o', xs: [10, 325, 640], ys: [10, 102, 194, 285, 560], cells: [['dead', 'appr'], ['appr', 'appr'], ['guar', 'appr'], ['guar', 'feast']],
        arts: [['dead', 10, 10, 325, 285], ['appr', 325, 10, 640, 285], ['guar', 10, 285, 325, 560], ['feast', 325, 285, 640, 560]] },
      { id: 'p', xs: [650, 1120], ys: [10, 560], cells: [['pay']], arts: [['pay', 650, 10, 1120, 560]] },
      has('k_citrus') ? { id: 'd', xs: [1130, 1580], ys: [10, 285, 560], cells: [['citrus'], ['bail']], arts: [['citrus', 1130, 10, 1580, 285], ['bail', 1130, 285, 1580, 560]] }
        : { id: 'd', xs: [1130, 1580], ys: [10, 560], cells: [['bail']], arts: [['bail', 1130, 10, 1580, 560]] }   // 行情表那封信没到手:这句话驳不了,整块只由具保呈请撕开
    ];
    var CLAIMS = {
      c_ok: { r: [24, 33, 274, 46], t: '贝利尼的贷款没有问题，', gone: F.dead },
      c_proc: { r: [24, 125, 274, 46], t: '手续齐全，', gone: F.appr },
      c_guar: { r: [24, 217, 274, 46], t: '保证人应有尽有。', gone: F.guar },
      c_paliz: { r: [660, 24, 246, 142], gone: F.pay },
      c_alibi: { r: [1144, 192, 286, 46], t: '二月一日，我在这里交货。', gone: !!F.citrus },   // 只有线人那封带行情表的回信驳得了它;信没到手,它就一直留着
      c_know: { r: [1144, 244, 286, 46], t: '帕里佐罗议员我不认识。', gone: F.bail }
    };
    var h = '<svg class="wp-tab" viewBox="0 0 ' + TW + ' ' + TH + '" preserveAspectRatio="none"><defs>' +
      '<linearGradient id="t4Off" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5c6650"/><stop offset=".62" stop-color="#4a523e"/><stop offset=".62" stop-color="#4a3220"/><stop offset="1" stop-color="#38240f"/></linearGradient>' +
      '<linearGradient id="t4Sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9c9cf"/><stop offset=".66" stop-color="#e2d6b8"/><stop offset=".66" stop-color="#3d6a78"/><stop offset="1" stop-color="#2a4c5a"/></linearGradient>' +
      '<linearGradient id="t4Hall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a4038"/><stop offset=".6" stop-color="#4a322c"/><stop offset=".6" stop-color="#3a2216"/><stop offset="1" stop-color="#2a160c"/></linearGradient>' +
      '<radialGradient id="t4Glow"><stop offset="0" stop-color="rgba(255,196,120,.42)"/><stop offset="1" stop-color="rgba(255,196,120,0)"/></radialGradient></defs>';
    /* —— 左:总经理办公室,公爵坐在办公桌后面 —— */
    h += '<rect x="10" y="10" width="630" height="550" fill="url(#t4Off)"/><g fill="none" stroke="rgba(20,14,8,.4)" stroke-width="4"><rect x="40" y="370" width="150" height="150"/><rect x="400" y="370" width="210" height="150"/></g>' +
      '<rect x="356" y="200" width="120" height="130" fill="#2a2018" stroke="#b08a48" stroke-width="7"/><ellipse cx="416" cy="254" rx="26" ry="32" fill="#6a5a48"/><path d="M376 330 Q416 280 456 330 Z" fill="#4a3c30"/>' +
      '<rect x="10" y="536" width="630" height="24" fill="#2a1a10"/>';
    h += put(214, 560, .8, false, gent('duke', '<path d="M30 88 Q16 96 18 150 L40 168 L46 156 L36 112 Z M90 88 Q104 96 102 150 L80 168 L74 156 L84 112 Z" fill="#161c30"/>'));
    h += '<path d="M60 432 H372 V448 H60 Z" fill="#7a5230"/><path d="M72 448 H360 V556 H72 Z" fill="#5c3a20" stroke="#2c1a0c" stroke-width="4"/><g fill="none" stroke="#2c1a0c" stroke-width="3"><rect x="92" y="466" width="110" height="72"/><rect x="230" y="466" width="110" height="72"/></g>' +
      '<rect x="258" y="414" width="64" height="18" fill="#e9dfc6" stroke="#6a5a3c" stroke-width="2"/><path d="M96 432 v-34 h10 v34 z" fill="#2a2018"/><path d="M84 398 h34 l-8 -30 h-18 z" fill="#3c6a4a"/><circle cx="101" cy="392" r="60" fill="url(#t4Glow)"/>';
    /* —— 中:调查委员会,帕里佐罗站在委员们的长桌前 —— */
    h += '<rect x="650" y="10" width="470" height="550" fill="url(#t4Hall)"/><g fill="none" stroke="rgba(20,10,6,.4)" stroke-width="4"><rect x="676" y="360" width="150" height="150"/></g><rect x="650" y="536" width="470" height="24" fill="#241410"/>' +
      '<g fill="#17131a"><circle cx="930" cy="404" r="19"/><circle cx="1000" cy="398" r="19"/><circle cx="1070" cy="404" r="19"/><path d="M902 452 Q930 414 958 452 Z M972 446 Q1000 408 1028 446 Z M1042 452 Q1070 414 1098 452 Z"/></g>' +
      '<path d="M884 440 H1114 V456 H884 Z" fill="#6a4426"/><path d="M892 456 H1108 V540 H892 Z" fill="#4a2c16" stroke="#2c1a0c" stroke-width="4"/><rect x="960" y="424" width="56" height="16" fill="#e9dfc6" stroke="#6a5a3c" stroke-width="2"/>';
    h += put(762, 548, .8, false, gent('paliz'));
    /* —— 右:苏塞的码头,丰塔纳站在岸上,身后码着柑橘箱 —— */
    h += '<rect x="1130" y="10" width="450" height="550" fill="url(#t4Sky)"/><path d="M1130 500 H1580 V560 H1130 Z" fill="#8a7a62"/><path d="M1130 500 H1580" stroke="#4a4030" stroke-width="5"/>' +
      '<g fill="#2e2a2c"><path d="M1420 372 h130 l-18 30 h-96 z"/><path d="M1482 250 h5 v122 h-5 z"/><path d="M1489 262 l44 100 h-44 z" fill="#d9d2c0"/></g>';
    var crate = function (x, y) { return '<g transform="translate(' + x + ' ' + y + ')"><rect width="84" height="56" fill="#b08a54" stroke="#4a3418" stroke-width="3"/><path d="M0 19 H84 M0 38 H84" stroke="#4a3418" stroke-width="2"/><circle cx="24" cy="28" r="9" fill="#e08a1e"/><circle cx="46" cy="28" r="9" fill="#e6c01e"/><circle cx="66" cy="28" r="8" fill="#e08a1e"/></g>'; };
    h += crate(1296, 444) + crate(1384, 444) + crate(1472, 444) + crate(1340, 388) + crate(1428, 388);
    h += put(1206, 556, .8, false, gent('fontana', '<path d="M30 88 Q16 96 16 150 L18 186 H32 L34 110 Z" fill="#26201c"/><circle cx="25" cy="192" r="8" fill="' + SKIN + '"/><path d="M86 92 L112 150 L100 158 L78 112 Z" fill="#26201c"/><rect x="92" y="140" width="34" height="42" fill="#e9dfc6" stroke="#6a5a3c" stroke-width="2" transform="rotate(12 109 161)"/>'));
    h += tearPanes(PANES, F, REVEAL);
    /* —— 站在画面前头的:拉玛卡(他说的是实情,不会被撕掉) —— */
    if (F.gang) h += put(400, 572, .8, false, gent('lamarca'), 82);                       // 他倒在地上,账册和那句话都没有了
    else h += put(524, 556, .8, true, gent('lamarca', '<path d="M30 88 Q16 100 22 148 L60 170 L64 154 L36 118 Z M90 88 Q104 100 98 148 L60 170 L56 154 L84 118 Z" fill="#4c4842"/>') +
      '<g stroke="#2a1a10" stroke-width="2"><rect x="34" y="150" width="56" height="12" fill="#7a3a2a"/><rect x="30" y="162" width="62" height="12" fill="#3a5a6a"/><rect x="34" y="174" width="56" height="12" fill="#8a6a3a"/></g>') +
      bubble(424, 22, 208, 160, ['公爵，您准许的', '贝利尼贷款存在', '很大问题，而且', '现在逾期未付。'], 528, 300);
    /* —— 摆给人看的话:一句一条。被驳倒的那一句跟着撕掉,还没驳倒的留在画面上 —— */
    var left = function (ids) { return ids.filter(function (id) { return !CLAIMS[id].gone; }); };
    if (left(['c_ok', 'c_proc', 'c_guar']).length) h += dots([[208, 304, 6], [202, 284, 9]]);
    if (left(['c_alibi', 'c_know']).length) h += dots([[1208, 318, 7], [1202, 302, 9]]);
    Object.keys(CLAIMS).forEach(function (id) { var c = CLAIMS[id]; if (c.gone) return; h += c.t ? pill(c.r, c.t) : bubble(c.r[0], c.r[1], c.r[2], c.r[3], ['具体买卖均由', '经纪人负责，', '我并不清楚。'], 764, 300); });
    var lab = function (t, x) { return '<text x="' + x + '" y="600" text-anchor="middle" font-size="21" font-family="' + FONT + '" fill="#f6ecd2" stroke="#1a0e0a" stroke-width="4" paint-order="stroke">' + t + '</text>'; };
    h += lab('韦尔杜拉公爵', 214) + lab('拉玛卡', 520) + lab('帕里佐罗', 762) + lab('丰塔纳', 1206) + '</svg>';
    var R = {}; Object.keys(CLAIMS).forEach(function (id) { if (!CLAIMS[id].gone && S.data.spots[id]) R[id] = CLAIMS[id].r; });
    if (!F.gang) R.lamarca = [476, 312, 96, 246];
    if (F.guar && !F.feast) R.r_guar = [10, 285, 315, 275];        // 撕口里露出来的安福西:他跟谁认识,要丢到他身上
    tabCommit(sc, h, R, { r_guar: 1 });
  }
  /* ---------- 宗三(scene:'tear3'):小报《街巷闲谈》笔下的诺塔。三幅画,一幅只讲一件事;凭据丢到哪一幅,那一幅就照文书改过来(整幅换,不再撕口) ----------
     用户 2026-12-04 定的画法:
     左幅·救济款:一条岔路通两头,一头福瑞医院、一头贴着封条的施粮点,两处上方各有日期,粮车走在去医院的路上。
       改后:多出诺塔府,府里一辆粮车送到施粮点,施粮点开了门(一月十五日);岔路口多出拉蒙塔尼奥庄园,去医院那辆车上装的是从庄园追回来的钱(二月一日)。
     中幅·德利西:诺塔庄园门开着,诺塔同德利西在门前握手。改后:门关了,诺塔不在,德利西几个人抱着头逃,后面一伙黑衣人在追。
     右幅·结案:农民打扮的人倒在血泊里(一只眼是白的),持枪的人站在旁边。改后:持枪的人不见了,倒地的人占了画面正中,伸开的右臂上没有枪伤,天上一只羊头的影子。 */
  function tear3Draw() {
    var F = S.flags, sc = w.MP_WINDOW.scene(0); if (!sc) return; vigN = 0;
    var PX = [[10, 520], [530, 1050], [1060, 1580]], INK = '#2a1a10';
    var CLAIMS = { c_hungry: { r: [10, 10, 510, 550], gone: F.bowl }, c_meet: { r: [530, 10, 520, 550], gone: F.fall }, c_boss: { r: [1060, 10, 520, 550], gone: F.shep } };
    var h = '<svg class="wp-tab" viewBox="0 0 ' + TW + ' ' + TH + '" preserveAspectRatio="none"><defs>' +
      '<linearGradient id="t3SkyA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9aa0a6"/><stop offset="1" stop-color="#b9b09c"/></linearGradient>' +
      '<linearGradient id="t3SkyB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c1c30"/><stop offset="1" stop-color="#2e2e46"/></linearGradient>' +
      '<linearGradient id="t3SkyC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4c4856"/><stop offset="1" stop-color="#8c8880"/></linearGradient>' +
      '<radialGradient id="t4Glow"><stop offset="0" stop-color="rgba(255,196,120,.42)"/><stop offset="1" stop-color="rgba(255,196,120,0)"/></radialGradient></defs>';
    var back = function (i, sky, ground, gy) { var p = PX[i], wd = p[1] - p[0]; return '<rect x="' + p[0] + '" y="10" width="' + wd + '" height="550" fill="url(#' + sky + ')"/><rect x="' + p[0] + '" y="' + gy + '" width="' + wd + '" height="' + (560 - gy) + '" fill="' + ground + '"/>'; };
    var tag = function (cx, y, t, red) { var wd = t.length * 21 + 22; return '<rect x="' + (cx - wd / 2) + '" y="' + y + '" width="' + wd + '" height="30" fill="#e9dfc6" stroke="' + INK + '" stroke-width="2.5"/>' + txt(cx, y + 23, 20, t, red ? '#a01616' : '#2a2018'); };
    /* 一栋房:x,y=墙的左上角;door: 'open' | 'seal'(贴封条) | 'dark' */
    var house = function (x, y, wd, ht, wall, roof, door) { var cx = x + wd / 2, dw = Math.min(46, wd * .3), dh = ht * .62;
      var s = '<path d="M' + x + ' ' + (y + ht) + ' V' + y + ' H' + (x + wd) + ' V' + (y + ht) + ' Z" fill="' + wall + '" stroke="' + INK + '" stroke-width="3.5"/><path d="M' + (x - 10) + ' ' + y + ' L' + cx + ' ' + (y - ht * .42) + ' L' + (x + wd + 10) + ' ' + y + ' Z" fill="' + roof + '" stroke="' + INK + '" stroke-width="3.5"/>' +
        '<path d="M' + (cx - dw / 2) + ' ' + (y + ht) + ' V' + (y + ht - dh + 10) + ' Q' + cx + ' ' + (y + ht - dh - 8) + ' ' + (cx + dw / 2) + ' ' + (y + ht - dh + 10) + ' V' + (y + ht) + ' Z" fill="' + (door === 'open' ? '#f1dca0' : door === 'seal' ? '#4a3420' : '#2a2018') + '" stroke="' + INK + '" stroke-width="2.5"/>';
      if (door === 'seal') s += '<g stroke="' + INK + '" stroke-width="1.5" fill="#e9dfc6"><path d="M' + (cx - dw / 2 - 8) + ' ' + (y + ht - dh + 12) + ' l8 -7 l' + (dw + 8) + ' ' + (dh - 16) + ' l-8 7 z"/><path d="M' + (cx + dw / 2 + 8) + ' ' + (y + ht - dh + 12) + ' l-8 -7 l-' + (dw + 8) + ' ' + (dh - 16) + ' l8 7 z"/></g>';
      return s; };
    /* 一辆车(车身中点 cx,轮底 by):load='grain' 粮袋 | 'money' 钱袋;flip=朝左 */
    var cart = function (cx, by, k, load, flip) {
      var s = '<g transform="translate(' + cx + ' ' + by + ') scale(' + (flip ? -k : k) + ' ' + k + ')"><g stroke="' + INK + '" stroke-width="3"><path d="M50 -44 H92" stroke-width="5"/><path d="M-50 -66 H50 V-22 H-50 Z" fill="#7a5a36"/><circle cx="-26" cy="-20" r="20" fill="#3c2c1c"/><circle cx="26" cy="-20" r="20" fill="#3c2c1c"/>';
      s += load === 'money' ? '<path d="M-14 -108 H14 L9 -98 Q34 -84 22 -66 H-22 Q-34 -84 -9 -98 Z" fill="#c9a548"/><path d="M-9 -98 H9" stroke="#6a4a14" stroke-width="5"/>' : '<path d="M-44 -66 Q-30 -98 -16 -66 Z M-16 -66 Q0 -104 16 -66 Z M16 -66 Q30 -96 44 -66 Z" fill="#d9c9a0"/>';
      return s + '</g></g>'; };
    var road = function (d) { return '<path d="' + d + '" fill="none" stroke="#4a443a" stroke-width="34" stroke-linecap="round" stroke-linejoin="round"/><path d="' + d + '" fill="none" stroke="#a89c84" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>'; };
    /* —— 左幅 —— */
    var a = back(0, 't3SkyA', '#6c665c', 190);
    a += road('M265 470 V400 L120 290 V262') + road('M265 400 L410 290 V262');
    if (F.bowl) a += road('M92 470 Q40 380 96 300');
    a += house(40, 140, 160, 122, '#8a7a62', '#6a5a46', F.bowl ? 'open' : 'seal') + tag(120, 150, '施粮点') + tag(120, 14, F.bowl ? '一八七四年' : '一八七三年', true) + tag(120, 46, F.bowl ? '一月十五日复发' : '十二月停发', true);   // 年份写明(用户 2026-12-21:日期交代不清)
    if (F.bowl) a += '<g fill="#c98a3c" stroke="#5a3a14" stroke-width="1.5"><ellipse cx="110" cy="252" rx="9" ry="5.5"/><ellipse cx="128" cy="252" rx="9" ry="5.5"/><ellipse cx="119" cy="243" rx="9" ry="5.5"/></g>';
    a += house(322, 130, 180, 132, '#b9ad98', '#8a7c68', 'dark') + tag(412, 140, '福瑞医院') + tag(412, 12, '一八七四年', true) + tag(412, 44, '二月一日拨款', true);
    a += cart(346, 362, .62, F.bowl ? 'money' : 'grain');
    if (F.bowl) a += house(36, 456, 112, 62, '#5a4e58', '#3a3040', 'dark') + tag(92, 524, '诺塔侯爵府') + cart(74, 392, .56, 'grain') +
      house(204, 456, 122, 62, '#7a6a4a', '#5a4a30', 'dark') + tag(265, 524, '拉蒙塔尼奥庄园');
    /* —— 中幅:诺塔庄园的大门 —— */
    var b = back(1, 't3SkyB', '#201c26', 416);
    b += '<path d="M530 416 V220 H1050 V416 Z" fill="#3a3644" stroke="#0e0c12" stroke-width="4"/><path d="M530 220 H1050" stroke="#55506a" stroke-width="10"/>' +
      '<g fill="#2a2634" stroke="#0e0c12" stroke-width="4"><rect x="700" y="170" width="36" height="246"/><rect x="844" y="170" width="36" height="246"/></g><g fill="#f1dca0"><circle cx="718" cy="158" r="11"/><circle cx="862" cy="158" r="11"/></g><circle cx="718" cy="158" r="70" fill="url(#t4Glow)"/><circle cx="862" cy="158" r="70" fill="url(#t4Glow)"/>';
    if (F.fall) b += '<path d="M736 416 V236 Q790 190 844 236 V416 Z" fill="#3a2414" stroke="#0e0c12" stroke-width="4"/><path d="M790 206 V416" stroke="#0e0c12" stroke-width="4"/><g fill="none" stroke="#1c120a" stroke-width="3"><rect x="748" y="262" width="32" height="60"/><rect x="800" y="262" width="32" height="60"/><rect x="748" y="336" width="32" height="66"/><rect x="800" y="336" width="32" height="66"/></g><path d="M742 300 H838" stroke="#6a5a3c" stroke-width="9"/>';
    else b += '<path d="M736 416 V236 Q790 190 844 236 V416 Z" fill="#f1dca0" opacity=".85"/><path d="M736 416 V236 l-34 22 V430 Z M844 416 V236 l34 22 V430 Z" fill="#3a2414" stroke="#0e0c12" stroke-width="3"/><path d="M736 416 L690 560 H890 L844 416 Z" fill="rgba(241,220,160,.16)"/>';
    var flee = function (dk) { return '<path d="M32 90 L20 36 L36 30 L46 88 Z M88 90 L100 36 L84 30 L74 88 Z" fill="' + dk + '"/><circle cx="34" cy="28" r="9" fill="' + SKIN + '"/><circle cx="86" cy="28" r="9" fill="' + SKIN + '"/>'; };
    var chase = function (dk) { return '<path d="M30 88 Q16 96 16 150 L18 186 H32 L34 110 Z" fill="' + dk + '"/><circle cx="25" cy="192" r="8" fill="' + SKIN + '"/><path d="M84 92 L134 70 L140 84 L86 112 Z" fill="' + dk + '"/><circle cx="140" cy="76" r="9" fill="' + SKIN + '"/><path d="M136 80 L168 14 l9 4 L146 84 Z" fill="#5a4028" stroke="#1c120a" stroke-width="2"/>'; };
    if (F.fall) b += put(566, 548, .6, false, gent('thug', chase('#141216')), 8) + put(630, 556, .64, false, gent('thug', chase('#141216')), 8) + put(694, 546, .6, false, gent('thug', chase('#141216')), 8) +
      put(822, 552, .6, false, gent('deliman', flee('#4a3a26')), 14) + put(890, 556, .7, false, gent('deli', flee('#3c2e1e')), 14) + put(962, 548, .58, false, gent('deliman', flee('#4a3a26')), 14);
    else b += put(728, 556, .8, false, gent('nota', '<path d="M30 88 Q16 96 16 150 L18 186 H32 L34 110 Z" fill="#121218"/><circle cx="25" cy="192" r="8" fill="' + SKIN + '"/><path d="M84 92 L138 118 L132 132 L82 114 Z" fill="#121218"/><circle cx="142" cy="126" r="9" fill="' + SKIN + '"/>')) +
      put(852, 556, .8, true, gent('deli', '<path d="M30 88 Q16 96 16 150 L18 186 H32 L34 110 Z" fill="#3c2e1e"/><circle cx="25" cy="192" r="8" fill="' + SKIN + '"/><path d="M84 92 L138 118 L132 132 L82 114 Z" fill="#3c2e1e"/>'));
    /* —— 右幅:倒在血泊里的人。伤在胸口(尸检:除胸部一处外,全身未见其他创口) —— */
    var c = back(2, 't3SkyC', '#4a4640', 416) + '<g fill="rgba(40,36,44,.55)"><path d="M1060 416 L1150 340 L1250 416 Z M1400 416 L1500 350 L1580 400 V416 Z"/></g>';
    var wound = '<circle cx="62" cy="128" r="7" fill="#7a1218"/><circle cx="62" cy="128" r="3" fill="#2a0608"/>';
    if (F.shep) {
      c += '<g opacity=".3" fill="#16121a" transform="translate(1320 150) scale(1.5)"><path d="M-30 -30 Q-74 -52 -66 -6 Q-60 22 -34 10 Q-52 4 -52 -12 Q-52 -30 -30 -18 Z M30 -30 Q74 -52 66 -6 Q60 22 34 10 Q52 4 52 -12 Q52 -30 30 -18 Z"/><path d="M-28 -34 Q0 -50 28 -34 L20 34 Q0 62 -20 34 Z"/><path d="M-30 -22 l-28 10 l26 8 z M30 -22 l28 10 l-26 8 z"/></g>';
      c += '<ellipse cx="1330" cy="492" rx="210" ry="40" fill="#5a1016" opacity=".85"/>' +
        put(1170, 506, 1.12, false, gent('herd', '<path d="M90 88 Q104 96 104 150 L102 186 H88 L86 110 Z" fill="#4a443c"/><circle cx="95" cy="192" r="8" fill="' + SKIN + '"/>' +
          '<path d="M34 88 L-12 86 L-12 108 L34 112 Z" fill="#4a443c"/><path d="M-12 88 L-76 92 L-76 106 L-12 106 Z" fill="' + SKIN + '" stroke="#a8805e" stroke-width="1.5"/><circle cx="-82" cy="99" r="9" fill="' + SKIN + '"/>' + wound), 84);
    } else {
      c += '<ellipse cx="1216" cy="512" rx="150" ry="30" fill="#5a1016" opacity=".85"/>' + put(1104, 522, .8, false, gent('herd', '<path d="M30 88 Q16 96 16 150 L18 186 H32 L34 110 Z M90 88 Q104 96 104 150 L102 186 H88 L86 110 Z" fill="#4a443c"/><circle cx="25" cy="192" r="8" fill="' + SKIN + '"/><circle cx="95" cy="192" r="8" fill="' + SKIN + '"/>' + wound), 84) +
        put(1480, 556, .8, true, gent('cop', '<path d="M30 88 Q16 96 16 150 L18 186 H32 L34 110 Z" fill="#121828"/><circle cx="25" cy="192" r="8" fill="' + SKIN + '"/><path d="M84 92 L136 126 L128 138 L82 114 Z" fill="#121828"/><path d="M132 128 l36 10 v10 l-36 -6 z" fill="#2a2a30"/>'));
    }
    h += a + b + c;
    h += PX.map(function (p) { return '<rect x="' + p[0] + '" y="10" width="' + (p[1] - p[0]) + '" height="550" fill="none" stroke="#1a100c" stroke-width="7"/><rect x="' + (p[0] + 6) + '" y="16" width="' + (p[1] - p[0] - 12) + '" height="538" fill="none" stroke="rgba(201,165,72,.55)" stroke-width="2"/>'; }).join('') + '</svg>';
    var R = {}; Object.keys(CLAIMS).forEach(function (id) { if (!CLAIMS[id].gone && S.data.spots[id]) R[id] = CLAIMS[id].r; });
    tabCommit(sc, h, R, { c_hungry: 1, c_meet: 1, c_boss: 1 });
  }
  function tabSpotAt(x, y) {
    for (var i = S.zones.length - 1; i >= 0; i--) { var r = S.zones[i].getBoundingClientRect(); if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return S.zones[i]; }
    return null;
  }
  /* 进度进存档(opts.save 由引擎给,写到这一宗的存档里):手里的凭据、图上已经改掉的几处、各格摆了什么。刷新/退出后回来接着演 */
  function keep() {
    if (!S || !S.opts.save) return; var f = {}; Object.keys(S.flags).forEach(function (k) { if (k !== '__all' && S.flags[k]) f[k] = 1; });
    try { S.opts.save({ have: S.have.slice(), flags: f, panes: S.panes.map(function (p) { return { time: p.time || null, items: p.items.slice(), done: !!p.done }; }) }); } catch (e) {}
  }
  /* 大图:凭据都用完了。最后一件凭据的说明先留着,玩家点「继续」才往下(同窗格版,用户 2026-12-20:说明没看完就被换掉):
     第一下=画面收尾(黑影浮出)+ auto 那句话;第二下=进收场词。没有 auto 的直接进收场词。 */
  function tabFinale() {
    S.fin = true; closeDoc(); S.ui.classList.add('finale'); S.ui.querySelector('.wp-top').classList.add('end');
    var nb = S.ui.querySelector('.wp-next'), au = L(alt(S.data.auto));
    nb.textContent = '继续'; nb.classList.add('on');
    nb.onclick = function () {
      if (!S) return; S.flags.__all = true; tabDraw();
      if (!au) { endLines(0); return; }
      say(au); sfx('pageTurn'); nb.onclick = function () { endLines(0); };
    };
  }
  function toss(spotId, id) {
    if (!S || S.fin) return;
    if (!id) { say('先从下面拿一张凭据，再点图上它说的那个地方。'); return; }
    S.sel = null;
    var st = S.data.steps.filter(function (x) { return x.piece === id; })[0];
    if (!st || st.spot !== spotId) {
      say(L(S.data.wrong)); sfx('wrong'); drawTray();
      S.zones.forEach(function (z) { if (z.dataset.s === spotId) { z.classList.remove('shake'); void z.offsetWidth; z.classList.add('shake'); } });
      return;
    }
    S.flags[st.flag] = true; S.have.splice(S.have.indexOf(id), 1); sfx('ting'); tabDraw(); drawTray(); hotDocs(); say(L(st.cap)); keep();
    if (liveSteps().every(function (x) { return S.flags[x.flag]; })) tabFinale();
  }

  /* ---------- 窗格 ---------- */
  /* 一格里有几个位置:要摆的人/物,加上(有的话)那个摆不满的位置 */
  function nSlots(i) { var d = S.data.panes[i]; return d.items.length + (d.open ? 1 : 0); }
  /* 窗格在屏幕上的位置:镜头转动、窗口缩放之后都要重量一次,格子才对得上(同 tabFit) */
  function paneFit() {
    if (!S || S.tab) return; var cr = S.canvas.getBoundingClientRect(), k = cr.width / 1920; if (!k) return;
    S.zones.forEach(function (z, i) { var sc = w.MP_WINDOW.scene(i); if (!sc) return; var r = sc.parentNode.getBoundingClientRect();
      z.style.left = (r.left - cr.left) / k + 'px'; z.style.top = (r.top - cr.top) / k + 'px'; z.style.width = r.width / k + 'px'; z.style.height = r.height / k + 'px'; });
  }
  function drawPane(i) {
    var p = S.panes[i], def = S.data.panes[i], sc = w.MP_WINDOW && w.MP_WINDOW.scene(i); if (!sc) return;
    var h = SETS[def.set] ? SETS[def.set]() : '';
    /* 布景里本来就有的人(不占位置、不用摆):fixed=[{art,name,left,lie}] */
    (def.fixed || []).forEach(function (f) { h += '<div class="wp-fig fixed' + (f.lie ? ' lie' : '') + '" style="left:' + f.left + '%">' + (ART[f.art] ? ART[f.art]() : '') + (f.name ? '<i>' + L(f.name) + '</i>' : '') + '</div>'; });
    p.items.forEach(function (id, s) {
      if (!id) return;
      var act = p.done && def.acts && def.acts[id] ? ' act-' + def.acts[id] : '';
      if (def.falls && def.falls[id] && [].concat(def.falls[id]).every(function (x) { return p.items.indexOf(x) >= 0; })) act += ' lie';   // 列出的那几件都摆进来了,这个人才倒下
      h += '<div class="wp-fig n' + nSlots(i) + act + '" style="left:' + (5 + (s + .5) * 90 / nSlots(i)) + '%">' + artOf(id) + '<i>' + L(piece(id).name) + '</i></div>';
    });
    sc.innerHTML = h; sc.parentNode.classList.toggle('wp-live', !!p.done);
    var z = S.zones[i]; if (!z) return;
    z.classList.toggle('done', !!p.done);
    var t = z.querySelector('.wp-time'); if (t) { t.className = 'wp-time ' + (p.time ? 'set' : 'empty'); t.textContent = p.time ? L(piece(p.time).name) : (L(S.data.timeLabel) || '钟点'); }
    p.items.forEach(function (id, s) { z.querySelector('.wp-slot[data-s="' + s + '"]').classList.toggle('empty', !id); });
  }
  function check(i) {
    var p = S.panes[i], def = S.data.panes[i];
    if (p.done || (def.time && !p.time) || p.items.some(function (x) { return !x; })) return;
    var ok = (!def.time || p.time === def.time) && def.items.every(function (id) { return p.items.indexOf(id) >= 0; });
    if (ok) {
      p.done = true; if (def.sets && !S.flags[def.sets]) { S.flags[def.sets] = true; S.panes.forEach(function (x, n) { if (n !== i) drawPane(n); }); drawTray(); }
      drawPane(i); sfx('ting'); say(L(def.cap)); hotDocs();
      if (S.panes.every(function (x) { return x.done; })) setTimeout(finale, 1500);
      return;
    }
    var note = L(S.data.wrong);
    (def.alts || []).forEach(function (a) { if ((!a.time || a.time === p.time) && (!a.has || p.items.indexOf(a.has) >= 0)) note = L(a.note); });
    say(note); sfx('wrong');
    var z = S.zones[i]; z.classList.remove('shake'); void z.offsetWidth; z.classList.add('shake');
  }
  /* 把一件东西放进第 i 格;half=指着第几个位置,那里有东西就先找别的空位,都满了才换掉指着的那一个 */
  function place(i, id, half) {
    var p = S.panes[i], def = S.data.panes[i]; if (!p) return false;
    var bad = function (t) { say(L(t)); sfx('wrong'); var z = S.zones[i]; z.classList.remove('shake'); void z.offsetWidth; z.classList.add('shake'); return true; };
    /* 摆不满的那个位置:什么都放不进去,只回一句为什么(这一格摆对以后也还是这样) */
    if (def.open && piece(id).type !== 'time' && (half | 0) >= p.items.length) return bad((def.open.notes || {})[id] || def.open.note);
    if (p.done) return false;
    if (piece(id).type === 'time') { if (!def.time) return bad(S.data.wrong); p.time = id; }
    else {
      var at = p.items.indexOf(id);
      if (at < 0) { half = Math.max(0, Math.min(p.items.length - 1, half | 0)); at = !p.items[half] ? half : p.items.indexOf(null); if (at < 0) at = half; p.items[at] = id; }
    }
    sfx('drop'); drawPane(i); check(i); keep(); return true;
  }
  function takeOut(i, what) {
    var p = S.panes[i]; if (!p || p.done) return;
    if (what === 'time') p.time = null; else p.items[what] = null;
    sfx('pickup'); drawPane(i); keep();
  }

  /* ---------- 托盘 ---------- */
  function hotDocs() {
    var need = {};
    if (S.tab) S.data.picks.forEach(function (k) { var st = S.data.steps.filter(function (x) { return x.piece === k.piece; })[0]; if (st && !S.flags[st.flag] && S.have.indexOf(k.piece) < 0) need[k.doc] = 1; });
    else S.data.panes.forEach(function (def, i) { if (!S.panes[i].done) (def.from || []).forEach(function (d) { need[d] = 1; }); });
    S.ui.querySelectorAll('.wp-doc').forEach(function (e) { e.classList.toggle('hot', !!need[e.dataset.d]); });
  }
  function drawTray() {
    var box = S.ui.querySelector('.wp-pieces'), h = '<h5>' + (S.opts.have ? '窗台 · 从火里升上来的' : S.tab ? '凭据' : '提炼出来的') + '</h5>';
    if (!S.have.length && !S.fin && !S.opts.have) h += '<div class="wp-none">' + (S.tab ? '翻开左边的摘抄条，点里面标蓝的那一句，它就成了一张凭据。再把凭据拖到图上它说的那个地方。' : '这里还是空的。翻开左边的摘抄条，把里面标蓝的人、物、钟点点出来，再拖进窗格。') + '</div>';
    S.have.forEach(function (id) {
      var p = piece(id);
      h += '<div class="wp-tok' + (S.opts.have ? ' fire' : p.type === 'time' ? ' time' : p.type === 'word' ? ' slip' : '') + (S.sel === id ? ' sel' : '') + '" data-p="' + id + '">' + artOf(id) + '<span>' + L(p.name) + '</span></div>';
    });
    box.innerHTML = h;
  }

  /* ---------- 文书 ---------- */
  function openDoc(id) {
    var meta = S.data.docs.filter(function (d) { return d.id === id; })[0], doc = S.opts.doc && S.opts.doc(id); if (!meta || !doc) return;
    var picks = S.data.picks.filter(function (k) { return k.doc === id; }), used = {};
    var mark = function (txt, where) {
      txt = String(txt).replace(/<(?!\/?s>)[^>]+>/g, '');   // 划掉的字(<s>)留着:支付令上的涂改要看得出来
      picks.forEach(function (k, n) {
        if (used[n] || (k.at || 'body') !== where) return;
        var at = txt.indexOf(L(k.find)); if (at < 0) return;
        used[n] = 1; var f = L(k.find);
        txt = txt.slice(0, at) + '<span class="wp-pick' + (S.have.indexOf(k.piece) >= 0 ? ' got' : '') + '" data-p="' + k.piece + '">' + f + '</span>' + txt.slice(at + f.length);
      });
      return txt;
    };
    var h = '<h4>' + L(meta.no) + '</h4><div class="who">' + mark(L(meta.who), 'head') + '　' + L(meta.role) + '</div><div class="tip">' + (picks.length ? (S.tab ? '标蓝的字可以点：点一下，它就成了一张凭据。' : '标蓝的字可以点：点一下，它就成了一件能放进窗格的东西。') : '这一份里没有用得上的。') + '</div>';
    (doc.qa || []).forEach(function (x) { h += '<p class="q">问：' + mark(L(x.q), 'body') + '</p><p class="a">答：' + mark(L(x.a), 'body') + '</p>'; });
    (doc.paras || []).forEach(function (x) { h += '<p>' + mark(L(x), 'body') + '</p>'; });
    (doc.lines || []).forEach(function (x) { h += '<p class="ln"><b>' + mark(L(x.main), 'body') + '</b>' + mark(L(x.note), 'body') + '</p>'; });
    h += '<button class="wp-shut">收起</button>';
    var r = S.ui.querySelector('.wp-read'); r.querySelector('.wp-paper').innerHTML = h; r.querySelector('.wp-paper').scrollTop = 0; r.classList.add('on'); sfx('pageTurn');
  }
  function closeDoc() { S.ui.querySelector('.wp-read').classList.remove('on'); }

  /* ---------- 六格都对了:从头连演一遍,再说结论 ---------- */
  function spot(list) { if (S.tab) return; S.zones.forEach(function (z, i) { var dim = !!list && list.indexOf(i) < 0, sc = w.MP_WINDOW.scene(i); z.classList.toggle('dimmed', dim); if (sc) sc.parentNode.classList.toggle('wp-dim', dim); }); }
  function finale() {
    if (!S || S.fin) return; S.fin = true; closeDoc();
    S.ui.classList.add('finale'); S.ui.querySelector('.wp-top').classList.add('end');
    /* 最后摆对的那一格的图注先留着,玩家看完点「继续」直接进收场词。
       原先这里还会从第一格起把六句图注再播一遍,和摆对时蹦出的是同一句话,用户 2026-12-20 定去掉。 */
    var btn = S.ui.querySelector('.wp-next');
    btn.textContent = '继续'; btn.classList.add('on'); btn.onclick = function () { endLines(0); };
  }
  function endLines(k) {
    var end = (S.data.end || []).filter(fits), btn = S.ui.querySelector('.wp-next');
    if (k >= end.length) { finish(); return; }
    if (end[k].paper) {   // 以一份文书收尾(宗二:起诉庭裁定):摊在窗前读完,点「合上窗」
      var pp = end[k].paper, rd = S.ui.querySelector('.wp-read'), pe = rd.querySelector('.wp-paper');
      pe.innerHTML = '<h4>' + L(pp.title) + '</h4><div class="tip">' + L(pp.sub) + '</div>' + pp.paras.map(function (x) { return '<p class="rul">' + L(x) + '</p>'; }).join('') +
        '<button class="wp-shut">' + (k === end.length - 1 ? '合上窗' : '继续') + '</button>';
      pe.scrollTop = 0; rd.classList.add('on'); btn.classList.remove('on'); sfx('pageTurn');
      S.afterPaper = function () { closeDoc(); endLines(k + 1); }; return;
    }
    spot(end[k].panes || null); say(L(end[k].text)); sfx('pageTurn');
    btn.textContent = k === end.length - 1 ? '合上窗' : '继续'; btn.classList.add('on');
    btn.onclick = function () { endLines(k + 1); };
  }
  function finish() {
    var s = S; if (!s) return;
    s.ui.classList.remove('in');
    setTimeout(function () { var cb = s.opts.onDone; stop(); if (cb) cb(); }, 650);
  }

  /* ---------- 拖放 ---------- */
  function zoneAt(x, y) {
    for (var i = 0; i < S.zones.length; i++) { var r = S.zones[i].getBoundingClientRect(); if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return { i: i, half: Math.floor(Math.max(0, Math.min(.999, ((x - r.left) / r.width - .05) / .9)) * nSlots(i)) }; }
    return null;
  }
  function startDrag(tok, e) {
    var id = tok.dataset.p, r = tok.getBoundingClientRect(), sx = e.clientX, sy = e.clientY, moved = false, g = null;
    var mv = function (ev) {
      if (!moved && Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) < 7) return;
      if (!moved) {
        moved = true; g = tok.cloneNode(true); g.classList.add('ghost'); g.classList.remove('sel');
        g.style.width = r.width + 'px'; g.style.height = r.height + 'px'; document.body.appendChild(g); sfx('pickup');
        var sv = g.querySelector('svg'); if (sv) sv.style.height = (r.height * .71) + 'px'; var sp = g.querySelector('span'); if (sp && tok.classList.contains('fire')) sp.style.fontSize = (r.height * .58) + 'px'; else if (sp) sp.style.fontSize = (r.height * (piece(id).type === 'time' ? .34 : piece(id).type === 'word' ? .3 : .125)) + 'px';
      }
      g.style.left = (ev.clientX - r.width / 2) + 'px'; g.style.top = (ev.clientY - r.height / 2) + 'px';
      if (S.tab) { var hit = tabSpotAt(ev.clientX, ev.clientY); S.zones.forEach(function (el) { el.classList.toggle('drop', el === hit); }); return; }
      var z = zoneAt(ev.clientX, ev.clientY); S.zones.forEach(function (el, i) { el.classList.toggle('drop', !!z && z.i === i && !S.panes[i].done); });
    };
    var up = function (ev) {
      w.removeEventListener('pointermove', mv); w.removeEventListener('pointerup', up); w.removeEventListener('pointercancel', up);
      if (!S) { if (g) g.remove(); return; }
      S.zones.forEach(function (el) { el.classList.remove('drop'); });
      if (!moved) { S.sel = S.sel === id ? null : id; drawTray(); return; }   // 没拖动=点选:再点一个窗格就放进去
      g.remove(); if (S.tab) { var hit = tabSpotAt(ev.clientX, ev.clientY); if (hit) toss(hit.dataset.s, id); return; }
      var z = zoneAt(ev.clientX, ev.clientY);
      if (z) { S.sel = null; place(z.i, id, z.half); drawTray(); }
    };
    w.addEventListener('pointermove', mv); w.addEventListener('pointerup', up); w.addEventListener('pointercancel', up);
  }

  /* ---------- 壁炉前:把摘抄条投进火里 ----------
     slips=[{id,no,who}](收来的摘抄条);每投一张,这份文书里提炼得出的东西的名字随着烟升上来。
     全部投完 → onDone(烧出来的东西的 id 列表)。火在画布上的位置是引擎转身看后墙那个镜头下算好的(960,930)。 */
  var H = null;
  function hearth(data, opts) {
    css(); opts = opts || {}; var canvas = opts.canvas || document.getElementById('canvas');
    var ui = document.createElement('div'); ui.id = 'wpHearth';
    ui.innerHTML = '<div class="wh-top"><div class="wp-ask"></div><div class="wh-say">把摘抄条投进火里。纸烧起来，里面的人、物和话会随着烟升上来。</div></div><div class="wh-slips"></div><button class="wh-all">全部投进去</button>';
    canvas.appendChild(ui); ui.querySelector('.wp-ask').textContent = L(data.ask);
    var row = ui.querySelector('.wh-slips'), left = 0, out = [], done = false;
    if (opts.dream) {
      /* 梦:不用玩家动手。这一宗的文书(papers=[{title,id}],id 有值的是提炼得出东西的那几份)从暗处一份份飘进火里 */
      ui.classList.add('dream'); ui.querySelector('.wh-all').style.display = 'none';
      ui.querySelector('.wh-say').textContent = L(data.dreamLine) || '莱昂梦见这一宗的文书一份一份落进了火里。';
      var ps = opts.papers || [], gap = Math.max(70, Math.min(170, 5200 / Math.max(1, ps.length)));
      H = { ui: ui, timers: [] };
      ps.forEach(function (pp, n) {
        H.timers.push(setTimeout(function () {
          var e = document.createElement('div'); e.className = 'wh-paper'; e.textContent = pp.title;
          var side = n % 2 ? 1 : -1, x0 = 960 + side * (520 + Math.random() * 380), y0 = 420 + Math.random() * 420;
          e.style.left = x0 + 'px'; e.style.top = y0 + 'px'; e.style.transform = 'rotate(' + (Math.random() * 30 - 15) + 'deg)'; ui.appendChild(e); void e.offsetWidth;
          e.style.transform = 'translate(' + (960 - x0 - 70) + 'px,' + (925 - y0) + 'px) scale(.3) rotate(' + (side * 40) + 'deg)'; e.style.opacity = '0';
          setTimeout(function () { e.remove(); }, 1300);
          if (n % 3 === 0) sfx('paper');
          H.timers.push(setTimeout(function () {
            if (w.MP_WINDOW && w.MP_WINDOW.flare) w.MP_WINDOW.flare();
            if (!pp.id) return;
            data.picks.filter(function (p) { return p.doc === pp.id; }).map(function (p) { return p.piece; }).filter(function (id) { return out.indexOf(id) < 0; }).forEach(function (id, m, arr) {
              out.push(id); var s = document.createElement('div'); s.className = 'wh-rise'; s.textContent = L(data.pieces[id].name); if (data.mode === 'line') { s.classList.add('man'); s.insertAdjacentHTML('afterbegin', kit.art(data, id)); }   // 宗一:烧出来的是人
              s.style.left = (data.mode === 'line' ? 960 + (out.length - 4) * 170 : 960 + (m - (arr.length - 1) / 2) * 190 + (Math.random() * 60 - 30)) + 'px'; s.style.animationDelay = (m * 0.18) + 's'; s.style.setProperty('--up', -(300 + Math.random() * 300) + 'px'); ui.appendChild(s);
              setTimeout(function () { s.remove(); }, 4700 + m * 180);
            });
          }, 760));
        }, 1700 + n * gap));
      });
      H.timer = setTimeout(function () { ui.classList.remove('in'); setTimeout(function () { var cb = opts.onDone; hearthStop(); if (cb) cb(out); }, 500); }, 1700 + ps.length * gap + 760 + 5600);   // 最后一份烧完,等它的字也飘出画面
      H.now = function () {                              // 跳步:梦里烧文书这一段不等了,该升上来的东西直接算齐
        ps.forEach(function (pp) { if (!pp.id) return; data.picks.filter(function (p) { return p.doc === pp.id; }).forEach(function (p) { if (out.indexOf(p.piece) < 0) out.push(p.piece); }); });
        var cb = opts.onDone; hearthStop(); if (cb) cb(out); };
      void ui.offsetWidth; ui.classList.add('in'); return;
    }
    (opts.slips || []).forEach(function (d) { var e = document.createElement('div'); e.className = 'wh-slip'; e.dataset.d = d.id; e.innerHTML = '<b>' + L(d.no) + '</b><span>' + L(d.who) + '</span>'; row.appendChild(e); left++; });
    function burn(e) {
      if (e.classList.contains('gone')) return; e.classList.add('gone'); left--; sfx('paper');
      var r = e.getBoundingClientRect(), cr = canvas.getBoundingClientRect(), k = cr.width / 1920;
      e.style.transform = 'translate(' + ((cr.left + 960 * k) - (r.left + r.width / 2)) / k + 'px,' + ((cr.top + 930 * k) - (r.top + r.height / 2)) / k + 'px) scale(.25) rotate(18deg)'; e.style.opacity = '0';
      var got = data.picks.filter(function (p) { return p.doc === e.dataset.d; }).map(function (p) { return p.piece; }).filter(function (id) { return out.indexOf(id) < 0; });
      setTimeout(function () {
        if (w.MP_WINDOW && w.MP_WINDOW.flare) w.MP_WINDOW.flare();
        got.forEach(function (id, n) {
          out.push(id); var s = document.createElement('div'); s.className = 'wh-rise'; s.textContent = L(data.pieces[id].name);
          s.style.left = (960 + (n - (got.length - 1) / 2) * 170 + (Math.random() * 40 - 20)) + 'px'; s.style.animationDelay = (n * 0.16) + 's'; s.style.setProperty('--up', -(300 + Math.random() * 300) + 'px'); ui.appendChild(s);
          setTimeout(function () { s.remove(); }, 4700 + n * 160);
        });
      }, 420);
      if (left <= 0 && !done) { done = true; ui.querySelector('.wh-all').disabled = true; H.timer = setTimeout(function () { ui.classList.remove('in'); setTimeout(function () { var cb = opts.onDone; hearthStop(); if (cb) cb(out); }, 500); }, 5600); }
    }
    ui.addEventListener('click', function (ev) {
      var sl = ev.target.closest('.wh-slip'); if (sl) { burn(sl); return; }
      if (ev.target.classList.contains('wh-all')) [].forEach.call(row.children, function (e, n) { setTimeout(function () { burn(e); }, n * 220); });
    });
    H = { ui: ui }; void ui.offsetWidth; ui.classList.add('in');
    if (!left) { done = true; setTimeout(function () { var cb = opts.onDone; hearthStop(); if (cb) cb(out); }, 300); }
  }
  function hearthStop() { if (!H) return; clearTimeout(H.timer); (H.timers || []).forEach(clearTimeout); if (H.ui.parentNode) H.ui.parentNode.removeChild(H.ui); H = null; }

  /* 烟:从壁炉口升起,随着镜头转到窗前,落到窗台上散掉(这时窗台上的东西正一件件凝出来) */
  function smoke(canvas) {
    css(); var e = document.createElement('div'); e.id = 'wpSmoke'; e.innerHTML = '<i></i><i></i><i></i><i></i><i></i>';
    (canvas || document.getElementById('canvas')).appendChild(e); setTimeout(function () { e.remove(); }, 5200);
  }

  /* ---------- 开演 / 收场 ---------- */
  var LINE = function () { return w.MP_WINLINE && w.MP_WINLINE.active() ? w.MP_WINLINE : null; };   // 宗一那套(窗上的铁路)在 window-line.js
  function start(data, opts) {
    if (data.mode === 'line') { stop(); w.MP_WINLINE.start(data, opts); return; }
    stop(); css(); opts = opts || {};
    var canvas = opts.canvas || document.getElementById('canvas'); if (!canvas || !w.MP_WINDOW) { if (opts.onDone) opts.onDone(); return; }
    var TABM = data.mode === 'tableau';
    w.MP_WINDOW.layout(TABM ? 1 : 3, TABM ? 1 : 2); if (data.sky) w.MP_WINDOW.set(data.sky);
    var ui = document.createElement('div'); ui.id = 'wpUI';
    ui.innerHTML = '<div class="wp-top"><div class="wp-ask"></div><div class="wp-say"></div></div>' +
      '<div class="wp-tray"><div class="wp-box wp-docs"><h5>摘抄条</h5></div><div class="wp-box wp-pieces"></div></div>' +
      '<button class="wp-next"></button><div class="wp-read"><div class="wp-paper"></div></div>';
    canvas.appendChild(ui); canvas.classList.add('wp-on');
    if (opts.have) ui.classList.add('nodocs');   // 东西已经在壁炉里烧出来了:窗下只放它们,不再翻摘抄条
    S = { data: data, opts: opts, off: opts.off || [], ui: ui, canvas: canvas, zones: [], have: (opts.have || []).slice(), sel: null, fin: false, tab: TABM, flags: {},
      panes: (data.panes || []).map(function (d) { return d.given ? { time: d.time, items: d.items.slice(), done: true } : { time: data.timeGiven ? (d.time || null) : null, items: d.items.map(function () { return null; }), done: false }; }) };   // timeGiven:款项/钟点一开始就印在格子里,不用玩家摆(宗四,用户 2026-12-20)
    if (data.timeGiven) ui.classList.add('time-given');
    /* 接着上回演(opts.saved=上回存下的进度):凭据、图上改掉的几处、各格摆的东西照原样放回去;摆对过的格子重新核一遍才算数 */
    var sv = opts.saved;
    if (sv) {
      if (sv.have) S.have = sv.have.filter(function (id, n, a) { return data.pieces[id] && S.off.indexOf(id) < 0 && a.indexOf(id) === n; });
      if (TABM && sv.flags) (data.steps || []).forEach(function (st) { if (sv.flags[st.flag] && S.off.indexOf(st.piece) < 0) S.flags[st.flag] = true; });
      if (!TABM && sv.panes && sv.panes.length === S.panes.length) sv.panes.forEach(function (p, i) {
        var d = data.panes[i]; if (d.given || !p || !p.items || p.items.length !== d.items.length) return;
        var q = { time: data.timeGiven ? (d.time || null) : (data.pieces[p.time] ? p.time : null), items: p.items.map(function (x) { return x && data.pieces[x] ? x : null; }), done: false };
        q.done = !!p.done && (!d.time || q.time === d.time) && d.items.every(function (id) { return q.items.indexOf(id) >= 0; });
        S.panes[i] = q;
      });
      if (!TABM) (data.panes || []).forEach(function (d, i) { if (d.sets && S.panes[i].done) S.flags[d.sets] = true; });
      /* 存档是旧版戏留下的(这出戏后来换过人/凭据):窗台上本该有、存档里却没有的补回来(大图里已经用掉的不补) */
      if (sv.have && opts.have) (data.picks || []).forEach(function (k) {
        if (!data.pieces[k.piece] || S.off.indexOf(k.piece) >= 0 || S.have.indexOf(k.piece) >= 0) return;
        if (TABM && (data.steps || []).some(function (st) { return st.piece === k.piece && S.flags[st.flag]; })) return;
        S.have.push(k.piece);
      });
    }
    ui.querySelector('.wp-ask').textContent = L(data.ask); say(L(data.intro || data.tip));
    var docs = ui.querySelector('.wp-docs');
    data.docs.forEach(function (d) { if (!data.picks.some(function (k) { return k.doc === d.id; })) return;   // 只有收来的摘抄条(有东西可提炼的那几份)
      var e = document.createElement('div'); e.className = 'wp-doc'; e.dataset.d = d.id; e.innerHTML = '<b>' + L(d.no) + '</b><span>' + L(d.who) + '</span><span>' + L(d.role) + '</span>'; docs.appendChild(e); });
    /* 窗格在屏幕上的位置量一次(镜头已经转到左墙):换算成画布坐标,以后画布怎么缩放都对得上 */
    var cr = canvas.getBoundingClientRect(), k = cr.width / 1920;
    if (TABM) { var gr = w.MP_WINDOW.scene(0).parentNode.getBoundingClientRect(); S.glass = { x: (gr.left - cr.left) / k, y: (gr.top - cr.top) / k, w: gr.width / k, h: gr.height / k }; ui.classList.add('tab'); tabDraw(); [400, 1000, 2000, 3500].forEach(function (ms) { setTimeout(tabFit, ms); }); w.addEventListener('resize', tabFit); }
    (data.panes || []).forEach(function (def, i) {
      var sc = w.MP_WINDOW.scene(i), r = sc.parentNode.getBoundingClientRect(), z = document.createElement('div');
      z.className = 'wp-zone'; z.dataset.i = i;
      var n = def.items.length + (def.open ? 1 : 0); z.innerHTML = def.items.map(function (x, s) { return '<div class="wp-slot" data-s="' + s + '" style="left:' + (5 + s * 90 / n + 1) + '%;width:' + (90 / n - 2) + '%"></div>'; }).join('') +
        (def.open ? '<div class="wp-slot open" data-s="' + def.items.length + '" style="left:' + (5 + def.items.length * 90 / n + 1) + '%;width:' + (90 / n - 2) + '%">？<b>' + L(def.open.label) + '</b></div>' : '') +
        '<div class="wp-loc">' + L(def.loc) + '</div>' + (def.time ? '<div class="wp-time"></div>' : '') +
        (def.from && def.from.length ? '<div class="wp-from">取材' + def.from.map(function (d) { var m = data.docs.filter(function (x) { return x.id === d; })[0]; return '<b data-d="' + d + '">' + (m ? L(m.no) : d) + '</b>'; }).join('') + '</div>' : '');
      ui.insertBefore(z, ui.querySelector('.wp-tray')); S.zones.push(z); drawPane(i);
    });
    if (!TABM) { paneFit(); [400, 1000, 2000, 3500].forEach(function (ms) { setTimeout(paneFit, ms); }); w.addEventListener('resize', paneFit); }
    drawTray(); hotDocs();
    ui.addEventListener('pointerdown', function (e) {
      if (!S || S.fin) return; tabFit(); paneFit();
      var tok = e.target.closest('.wp-tok'); if (tok) { e.preventDefault(); startDrag(tok, e); }
    });
    ui.addEventListener('click', function (e) {
      if (!S) return; var t = e.target;
      if (S.afterPaper) { if (t.classList.contains('wp-shut')) { var ap = S.afterPaper; S.afterPaper = null; ap(); } return; }
      if (t.classList.contains('wp-shut') || t.classList.contains('wp-read')) { closeDoc(); return; }
      var pk = t.closest('.wp-pick');
      if (pk) { if (!pk.classList.contains('got')) { pk.classList.add('got'); if (S.have.indexOf(pk.dataset.p) < 0) S.have.push(pk.dataset.p); sfx('penMark'); drawTray(); keep(); } return; }
      if (S.fin) return;
      var d = t.closest('[data-d]'); if (d) { openDoc(d.dataset.d); return; }
      if (S.tab) { var sp = t.closest('.wp-spot'); if (sp) { var sid = S.sel; toss(sp.dataset.s, sid); } return; }
      var z = t.closest('.wp-zone'); if (!z) return;
      var i = +z.dataset.i, p = S.panes[i];
      var half = +((t.closest('.wp-slot') || t).dataset.s || 0), isTime = t.classList.contains('wp-time');
      if (p.done) { if (S.sel && S.data.panes[i].open && half >= p.items.length) { var sid = S.sel; S.sel = null; place(i, sid, half); drawTray(); } else say(L(S.data.panes[i].cap)); return; }
      if (S.sel) { var id = S.sel; S.sel = null; place(i, id, half); drawTray(); }
      else if (isTime && p.time && !S.data.timeGiven) takeOut(i, 'time');
      else if (t.classList.contains('wp-slot') && p.items[half]) takeOut(i, half);
    });
    if (opts.have) ui.style.transition = 'none';   // 镜头转过来时,词已经在窗下了
    void ui.offsetWidth; ui.classList.add('in');
    keep();
    if (sv) {   // 上回已经全摆对了、只差看收场:直接停在「继续」
      if (TABM ? liveSteps().length && liveSteps().every(function (x) { return S.flags[x.flag]; }) : S.panes.length && S.panes.every(function (x) { return x.done; })) { if (TABM) tabFinale(); else finale(); }
    }
  }
  function stop() {
    if (!S) return; var s = S; S = null; clearTimeout(s.timer);
    s.canvas.classList.remove('wp-on'); if (s.ui.parentNode) s.ui.parentNode.removeChild(s.ui);
    document.querySelectorAll('.wp-tok.ghost').forEach(function (g) { g.remove(); });
    for (var i = 0; i < Math.max(1, (s.data.panes || []).length); i++) { var sc = w.MP_WINDOW && w.MP_WINDOW.scene(i); if (sc) { sc.innerHTML = ''; sc.parentNode.classList.remove('wp-live', 'wp-dim'); } }
    if (s.tab && w.MP_WINDOW) w.MP_WINDOW.layout(3, 2);
  }
  /* 跳步(调试面板):替玩家填一步。壁炉前=这一段直接过完;窗前=取一件凭据放到它该在的地方(大图:丢到图上那一处;窗格:补一个钟点或一个人/物);
     都摆对以后=点一下「继续/合上窗」。返回做了什么,没事可做返回 false。 */
  function devStep() {
    if (H && H.now) { H.now(); return 'dream'; }
    if (H) { var hb = H.ui.querySelector('.wh-all'); if (hb && hb.style.display !== 'none' && !hb.disabled) { hb.click(); return 'burn'; } return 'wait'; }
    if (LINE()) return LINE().step();
    if (!S) return false;
    if (S.fin && S.afterPaper) { S.ui.querySelector('.wp-shut').click(); return 'next'; }
    if (S.fin) { var nb = S.ui.querySelector('.wp-next'); if (nb && nb.classList.contains('on')) { nb.click(); return 'next'; } return 'wait'; }
    closeDoc(); tabFit(); paneFit();
    var take = function (id) { if (S.have.indexOf(id) < 0) { S.have.push(id); sfx('penMark'); } };
    if (S.tab) {
      var st = liveSteps().filter(function (x) { return !S.flags[x.flag]; })[0]; if (!st) return 'wait';
      take(st.piece); toss(st.spot, st.piece); return 'toss';
    }
    for (var i = 0; i < S.data.panes.length; i++) {
      var p = S.panes[i], def = S.data.panes[i]; if (p.done) continue;
      if (def.time && p.time !== def.time) { take(def.time); place(i, def.time, 0); drawTray(); return 'time'; }
      for (var k = 0; k < p.items.length; k++) if (p.items[k] && def.items.indexOf(p.items[k]) < 0) { takeOut(i, k); return 'out'; }   // 摆错的先拿下来
      var miss = def.items.filter(function (id) { return p.items.indexOf(id) < 0; })[0];
      if (miss) { take(miss); place(i, miss, p.items.indexOf(null)); drawTray(); return 'item'; }
      check(i); return 'check';
    }
    return 'wait';
  }
  /* 借给 window-line.js:人偶、布景、样式 */
  var kit = { css: css, art: function (data, id) { var p = data.pieces[id] || {}; return ART[p.art || id] ? ART[p.art || id]() : ''; }, set: function (n) { return SETS[n] ? SETS[n]() : ''; } };
  w.MP_WINPLAY = { kit: kit, smoke: smoke, hearth: hearth, start: start, stop: function () { hearthStop(); stop(); if (w.MP_WINLINE) w.MP_WINLINE.stop(); }, active: function () { return !!(S || LINE()); }, busy: function () { return !!(S || H || LINE()); }, step: devStep,
    /* 调试用:把所有东西直接取齐并摆对 */
    solve: function () { if (!S) return; if (S.tab) { liveSteps().forEach(function (st) { if (!S.flags[st.flag]) { if (S.have.indexOf(st.piece) < 0) S.have.push(st.piece); S.fin = false; toss(st.spot, st.piece); } }); return; } S.data.panes.forEach(function (d, i) { if (S.panes[i].done) return; S.panes[i].time = d.time; S.panes[i].items = d.items.slice(); drawPane(i); check(i); }); } };
})(window);
