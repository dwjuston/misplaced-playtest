/* ===========================================================
   错置 / Misplaced — 归档即时卡「折角翻页」挂件（预览阅读区）
   -----------------------------------------------------------
   · 把 .f-scroll 的滑杆换成纸张右下/左下「折角」（美术两帧 turn the paper1/2）。
   · 按「真实行盒边界」分页：用 Range.getClientRects() 量出每一行盒底边，页边界只落在
     行与行之间——任何文书（含问答 qa、落款 sign、清单）都不会把某行切掉一半。
   · 行高先微调，使纯正文一页正好整数行、末行距底 = 标题距顶（上下留白对称）。
   · 每页用 clip-path 裁掉底部余量，避免下一行在视口底部露头；末页内容顶对齐、下方留白。
   · 翻页 = 交叉淡切（淡出→瞬切→淡入），不出现可见滚动平移。中英统一。
   =========================================================== */
(function () {
  'use strict';
  var EPS = 4;
  /* 分页线不许从中间穿过的东西(用户 2026-12-17:「待拾取词条和画取横线不应在两页,也不应出现一行文字上半截在前一页,下半截在后一页」):
     词条、黄签空格、证物图示、相片。词条折成两行的,两行一起推到下一页。
     画本要描的那几句由 window.MP_PAGE_KEEP(body) 额外报进来(它知道本卷哪几句要描,见 archive-multi)。
     比一页还高的东西不保护——保护了就无从分页。 */
  var KEEP_SEL = '.rs-term, .rs-blank, .xh-img, .hp, .hp-photo, .f-inl-sign, [data-keep]';
  function keepSpans(body, fr, scale, avail) {
    var out = [], els, i, j, rs, t, b, ex;
    try { els = body.querySelectorAll(KEEP_SEL); } catch (e) { els = []; }
    for (i = 0; i < els.length; i++) {
      rs = els[i].getClientRects(); if (!rs.length) continue;
      t = Infinity; b = -Infinity;
      for (j = 0; j < rs.length; j++) { if (rs[j].height < .5) continue; t = Math.min(t, rs[j].top); b = Math.max(b, rs[j].bottom); }
      if (!(b > t)) continue;
      t = (t - fr.top) / scale; b = (b - fr.top) / scale;
      if (b - t > 1 && b - t <= avail * .95) out.push({ t: t, b: b });
    }
    try { ex = window.MP_PAGE_KEEP ? (MP_PAGE_KEEP(body) || []) : []; } catch (e) { ex = []; }
    for (i = 0; i < ex.length; i++) { if (ex[i].b - ex[i].t > 1 && ex[i].b - ex[i].t <= avail * .95) out.push(ex[i]); }
    return out;
  }
  var fontsReady = false;   // web 字体是否已就绪；未就绪前不分页，避免用回退字体算出「半截行」（见 init）

  // 量出各页起点(offset, =scrollTop)与底部裁切量(clip)。按真实行盒底边分页，绝不切行。
  function measurePages(body, avail, lineH) {
    var fr = body.getBoundingClientRect();
    var scale = body.offsetWidth ? (fr.width / body.offsetWidth) : 1;
    if (!scale || !isFinite(scale)) scale = 1;
    var range = document.createRange();
    range.selectNodeContents(body);
    var rects = range.getClientRects();
    var raw = [], boxes = [], LHm = lineH || 24;
    for (var i = 0; i < rects.length; i++) {
      if (rects[i].height < 0.5) continue;
      var bt = (rects[i].top - fr.top) / scale, bb = (rects[i].bottom - fr.top) / scale;   // 去缩放，转 f-body 相对坐标
      raw.push(bb);
      if (bb - bt <= LHm * 1.7) boxes.push({ t: bt, b: bb });      // 行内盒（文字、问/答 小方章）；整段/整列表的容器盒不算
    }
    raw.sort(function (a, b) { return a - b; });                  // rects 是文档序含容器盒，必须排序后去重
    var bottoms = [];
    for (var j = 0; j < raw.length; j++) {
      if (!bottoms.length || raw[j] - bottoms[bottoms.length - 1] > 1) bottoms.push(raw[j]);
    }
    // 同一行里高矮不一的盒（如笔录的「问/答」小方章比文字矮）会留下落在行中间的假边界：页若断在那里，这一行就只露半截。
    // 凡是被某个行内盒跨过的边界都不算数，只留真正落在两行之间的。
    /* 行盒留 ±2 的容差吸掉亚像素抖动;词条这类「不许切开」的只留 ±0.5——
       词条底下那条红划线是 2px 的边框,挂在行底之下,容差一松就正好被分到下一页去(用户 2026-12-17 报的「一百里拉」)。 */
    var keeps = keepSpans(body, fr, scale, avail);
    bottoms = bottoms.filter(function (y) {
      var q;
      for (q = 0; q < boxes.length; q++) { if (boxes[q].t < y - 2 && boxes[q].b > y + 2) return false; }
      for (q = 0; q < keeps.length; q++) { if (keeps[q].t < y - 0.5 && keeps[q].b > y + 0.5) return false; }
      return true;
    });
    if (!bottoms.length && raw.length) bottoms = [raw[raw.length - 1]];
    // 强制另起一页(.f-pgbreak):它后面的行不和它前面的行同页。
    var brks = [], bq = body.querySelectorAll('.f-pgbreak');
    for (var bi = 0; bi < bq.length; bi++) brks.push((bq[bi].getBoundingClientRect().top - fr.top) / scale);
    var crosses = function (from, y) { for (var c = 0; c < brks.length; c++) { if (brks[c] > from - 2 && y > brks[c] + 2) return true; } return false; };
    var offsets = [], clips = [], start = 0, k = 0, guard = 0;
    while (k < bottoms.length && guard++ < 2000) {
      var last = start;
      while (k < bottoms.length && bottoms[k] - start <= avail + 0.5 && !(last !== start && crosses(last, bottoms[k]))) { last = bottoms[k]; k++; }   // 分页线落在「这一页已取的最后一行」和下一行之间才停
      if (last === start) { last = bottoms[k]; k++; }            // 单行超高：强吃一行，避免死循环
      offsets.push(start);
      clips.push(Math.max(0, avail - (last - start)));
      start = last;                                              // 下一页从这一行底边（=下一行顶边）开始
    }
    if (!offsets.length) { offsets = [0]; clips = [0]; }
    if (brks.length) return { offsets: offsets, clips: clips };   // 有强制分页的文书:不再做下面的防孤行挪动(会把行挪过分页线)

    // ── 落款防孤页（普适原则）：落款(.f-sign)不单独占一页。若分页把落款孤立到末页，
    //    就把正文末行一并拉进末页，使「正文末行 + 落款」同页；倒数第二页相应少一行。 ──
    var signEl = body.querySelector('.f-sign');
    if (signEl && offsets.length >= 2) {
      var sTop = (signEl.getBoundingClientRect().top - fr.top) / scale;
      var preIdx = -1;                                       // 落款前「最后一条正文行底」在 bottoms 中的序号
      for (var q = 0; q < bottoms.length; q++) { if (bottoms[q] < sTop - 1) preIdx = q; else break; }
      var lastStart = offsets[offsets.length - 1];
      var LH = lineH || 24;
      // 目标：把「落款前最后一条『可视行』」并入末页 → 末页起点 = 该行的上一行底。
      // 注意跳过同一视觉行的近重复 rect（em/基线差异会留下相隔几像素的假边界），故以半个行高为界。
      var newStart = 0;
      for (var z = 0; z < bottoms.length; z++) { if (bottoms[z] <= bottoms[preIdx] - LH * 0.5) newStart = bottoms[z]; else break; }
      /* 两条「防孤」规则(落款不单独占页、末页别只剩一两行)原先想退多远就退多远,为了凑末页的行数能把前一页
         退空四行(用户 2026-12-17:「文章底部有大片空白,就切行了」)。现在都只肯退一行半;退不回来就让它孤着,
         总好过正文页底下空出一大片。 */
      if (preIdx >= 1 && lastStart >= bottoms[preIdx] - 1 &&    // 末页起点=正文末行底 → 末页只剩落款
          bottoms[preIdx] - newStart <= LH * 1.6 &&
          newStart > offsets[offsets.length - 2] + 1) {         // 且倒二页前移一行后仍有内容
        var contentEnd = bottoms[bottoms.length - 1];
        offsets[offsets.length - 1] = newStart;               // 末页起点前移一整行：正文末行随落款下移
        clips[clips.length - 2] = Math.max(0, avail - (newStart - offsets[offsets.length - 2]));
        clips[clips.length - 1] = Math.max(0, avail - (contentEnd - newStart));
      }
    }
    // ── 末页防孤行：最后一页的正文若只剩一两行（一句话被翻页拦腰分开、尾巴孤零零落在下一页），
    //    就从前一页多带几行过来，让末页至少有三行正文；前一页相应少几行。 ──
    if (offsets.length >= 2 && bottoms.length) {
      var LH2 = lineH || 24, endAll = bottoms[bottoms.length - 1];
      var bodyEnd = endAll, sg = body.querySelector('.f-sign, .f-letterdate');
      if (sg) { var st = (sg.getBoundingClientRect().top - fr.top) / scale; if (st > 0 && st < endAll) bodyEnd = st; }
      var ls = offsets[offsets.length - 1], prev = offsets[offsets.length - 2];
      if (bodyEnd - ls < LH2 * 2.5) {
        var ns = -1;
        for (var u = 0; u < bottoms.length; u++) { if (bottoms[u] <= bodyEnd - LH2 * 3 + 2 && bottoms[u] > prev + LH2 * 2) ns = bottoms[u]; }
        if (ns > 0 && ns < ls && ls - ns <= LH2 * 1.6) {        // 同理:最多匀一行半过去,再多就让它孤着(见上)
          offsets[offsets.length - 1] = ns;
          clips[clips.length - 2] = Math.max(0, avail - (ns - prev));
          clips[clips.length - 1] = Math.max(0, avail - (endAll - ns));
        }
      }
    }
    return { offsets: offsets, clips: clips };
  }

  /* 排完当场验一遍:分页线有没有从词条/黄签/图示/要描的句子中间穿过,或者把某一行切成两半。
     不再靠「签名变了才重排」去猜——排版随时可能在分页之后又被动过(标题缩字、字体换好、词条后包上、卡片换状态),
     验出来不对就重排(用户 2026-12-17:「有一劳永逸的解法吗」)。 */
  function violated(scroll) {
    var offs = scroll.__pages; if (!offs || offs.length < 2) return false;
    var body = scroll.querySelector('.f-body'); if (!body) return false;
    var fr = body.getBoundingClientRect();
    var scale = body.offsetWidth ? (fr.width / body.offsetWidth) : 1; if (!scale || !isFinite(scale)) scale = 1;
    var LH = parseFloat(getComputedStyle(body).lineHeight) || 24, i, q, t, b;
    var keeps = keepSpans(body, fr, scale, scroll.clientHeight || 1e5), lines = [];
    var range = document.createRange(); range.selectNodeContents(body);
    var rects = range.getClientRects();
    for (i = 0; i < rects.length; i++) {
      if (rects[i].height < 0.5) continue;
      t = (rects[i].top - fr.top) / scale; b = (rects[i].bottom - fr.top) / scale;
      if (b - t <= LH * 1.4) lines.push({ t: t, b: b });     // 单行的行盒:被横穿就是半截行
    }
    for (i = 1; i < offs.length; i++) {
      for (q = 0; q < keeps.length; q++) if (keeps[q].t < offs[i] - 0.5 && keeps[q].b > offs[i] + 0.5) return true;
      for (q = 0; q < lines.length; q++) if (lines[q].t < offs[i] - 2 && lines[q].b > offs[i] + 2) return true;
    }
    return false;
  }

  function showPage(scroll, i) {
    var offs = scroll.__pages, clips = scroll.__clips;
    if (!offs) return;
    i = Math.max(0, Math.min(offs.length - 1, i));
    scroll.__idx = i;
    /* 分页线是按 .f-body 的坐标量的,滚动却是按 .f-scroll 的内边距盒算的——两者差着正文块自己的那点偏移(__dy)。
       不补上这几像素,每一页顶上都会露出上一行的下半截(用户 2026-12-17:「一行文字上半截在前一页,下半截在后一页」)。 */
    scroll.scrollTop = offs[i] + (scroll.__dy || 0);
    var cp = clips[i] > 0.5 ? ('inset(0 0 ' + clips[i] + 'px 0)') : '';
    scroll.style.clipPath = cp;
    scroll.style.webkitClipPath = cp;
  }

  function updateDogs(inner, scroll) {
    var offs = scroll.__pages || [0], cur = scroll.__idx || 0;
    var R = inner.querySelector('.f-dogR'), L = inner.querySelector('.f-dogL');
    if (R) R.classList.toggle('show', cur < offs.length - 1);
    if (L) L.classList.toggle('show', cur > 0);
  }

  // 翻页＝整页交叉淡切：淡出 → 不透明度=0 时瞬切页 → 淡入。滑动过程不可见。
  function turnPage(scroll, inner, dir) {
    if (scroll.__turning) return;
    var offs = scroll.__pages; if (!offs || offs.length <= 1) return;
    var cur = scroll.__idx || 0;
    var to = Math.max(0, Math.min(offs.length - 1, cur + (dir === 'R' ? 1 : -1)));
    if (to === cur) return;
    // 翻页即撤掉该页专属的过场聚光带（否则聚光会焊死在原位、不随翻页移动）
    var card = inner && inner.parentNode;
    if (card && card.querySelector) { var fb = card.querySelector('.tk-focusband'); if (fb) fb.remove(); if (card.classList) card.classList.remove('focusing'); }
    scroll.__turning = 1;
    scroll.style.transition = 'opacity .14s ease';
    scroll.style.opacity = '0';
    setTimeout(function () {
      showPage(scroll, to);
      updateDogs(inner, scroll);
      scroll.style.opacity = '1';
      setTimeout(function () { scroll.style.transition = ''; scroll.__turning = 0; }, 170);
    }, 150);
  }

  function unsnap(scroll) {
    scroll.style.flex = ''; scroll.style.height = '';
    scroll.style.clipPath = ''; scroll.style.webkitClipPath = '';
    scroll.__pages = null; scroll.__clips = null; scroll.__idx = 0;
    var b = scroll.querySelector('.f-body');
    if (b) { b.style.lineHeight = ''; b.style.paddingBottom = ''; }
  }

  function teardown(card) {
    var sc = card.querySelector('.f-scroll');
    if (sc) { sc.classList.remove('paged'); sc.style.opacity = ''; sc.style.transition = ''; unsnap(sc); }
    ['.f-dots', '.f-dogR', '.f-dogL'].forEach(function (sel) {
      var e = card.querySelector(sel); if (e) e.remove();
    });
  }

  function makeDog(dir, scroll, inner) {
    var dog = document.createElement('div');
    dog.className = 'f-dog' + dir;
    dog.dataset.dir = dir;
    dog.addEventListener('mousedown', function (e) { e.stopPropagation(); });
    dog.addEventListener('click', function (e) {
      e.stopPropagation(); e.preventDefault();
      turnPage(scroll, inner, dir);
    });
    return dog;
  }

  var RAF = window.requestAnimationFrame ? window.requestAnimationFrame.bind(window)
                                         : function (f) { return setTimeout(f, 16); };

  // 单次分页测量：按当前布局把 scroll 铺成多页，写入 __pages/__clips，挂折角。
  // 返回结果签名(offsets|clips)供「稳定判定」；单页(teardown)返回空串。
  function layoutPages(card, scroll, inner, body, title) {
    unsnap(scroll);                                       // 先还原，量自然尺寸
    var LH0 = parseFloat(getComputedStyle(body).lineHeight) || 24;
    var head = inner.querySelector('.f-ck') || title;     // 抬头排进正文以后(canon G71),上留白量到卡纸上印着的那行编号
    var TOPGAP = head ? head.offsetTop : 22;
    var viewTop = scroll.offsetTop;
    var cardH = inner.offsetHeight;
    var avail = (cardH - TOPGAP) - viewTop;               // 正文区高：使纯正文末行距底 = 上留白 TOPGAP
    if (avail < LH0 * 1.5) { teardown(card); return ''; }

    // 行高微调：纯正文取整数行正好铺满 avail（结构化文书也沿用此行高，靠下面按行盒分页兜底不切行）
    var K = Math.max(1, Math.round(avail / LH0));
    body.style.lineHeight = (avail / K) + 'px';
    scroll.style.flex = 'none';
    scroll.style.height = Math.round(avail) + 'px';

    scroll.__dy = body.offsetTop || 0;                    // 正文块在滚动容器里的偏移(见 showPage)
    var m = measurePages(body, avail, avail / K);
    if (m.offsets.length <= 1) { unsnap(scroll); teardown(card); return ''; }   // 一页放得下：不显折角

    // 末页顶对齐：补白到「末页起点 + 一页高」，使 scrollTop 能到末页起点而不被触底夹紧。
    // 注意扣除当前已有的底 padding（.paged 的 CSS 20px、或上一轮稳定循环遗留），否则逐帧重排第二遍起
    // scrollHeight 会多算这段 → 补白少给 → 末页 scrollTop 被夹紧 → 末页显示上一页尾部(重复)且落款被裁。
    var curPad = parseFloat(getComputedStyle(body).paddingBottom) || 0;
    var contentH = scroll.scrollHeight - curPad;                 // 纯内容高（不含底 padding）
    var need = m.offsets[m.offsets.length - 1] + avail + (scroll.__dy || 0);   // 末页也要够得着:加上正文块的偏移
    var pad = need - contentH;
    body.style.paddingBottom = (pad > 0 ? pad : 0) + 'px';

    scroll.__pages = m.offsets; scroll.__clips = m.clips;
    scroll.classList.add('paged');
    if (!inner.querySelector('.f-dogR')) inner.appendChild(makeDog('R', scroll, inner));
    if (!inner.querySelector('.f-dogL')) inner.appendChild(makeDog('L', scroll, inner));
    return m.offsets.join(',') + '|' + m.clips.join(',');
  }

  function build(card) {
    var scroll = card.querySelector('.f-scroll');
    var inner = card.querySelector('.file-inner') || card;
    var body = scroll && scroll.querySelector('.f-body');
    if (!scroll || !body) return;

    // desk2「全文卡」(.d2-fit)：卡高就是按全文量出来的，一页必然放得下——不分页、不做行高微调
    // （行高微调是为固定尺寸卡设计的，用在量身定高的卡上反而会把内容撑出一页）。
    if (card.classList.contains('d2-fit')) {
      if (scroll.__sig !== 'd2-fit') { unsnap(scroll); teardown(card); scroll.scrollTop = 0; scroll.__sig = 'd2-fit'; }
      return;
    }

    // 内容签名：同文书/同尺寸/同语言不重排——否则游戏每次改 fileLayer 都会重排、冲掉翻页位置
    var title = inner.querySelector('.f-title');
    /* 签名里带上「不许切开的东西」有几个:词条是在卡片画好之后才包上的(文字没变、长度也没变),
       不计数的话签名不变,分页就不会重算,上一轮算出的分页线可能正落在某个词条中间(canon G70)。 */
    var keepN = 0; try { keepN = body.querySelectorAll(KEEP_SEL).length; } catch (e) {}
    /* 抬头排进正文以后(canon G71),标题的自适应缩字(title-fit)是在分页之后才跑的,一缩就把底下的内容整体挪了几像素,
       存好的分页线便对不上,断在行中间。把抬头那两块的高度也算进签名:它一变就重新分页。 */
    var cap0 = inner.querySelector('.f-cap');
    var headH = (title ? Math.round(title.offsetHeight) : 0) + '/' + (cap0 ? Math.round(cap0.offsetHeight) : 0);
    var sig = (title ? title.textContent : '') + '|' + body.textContent.length + '|' + keepN + '|' + headH + '|' +
              inner.offsetHeight + '|' + (document.documentElement.lang || '');
    if (scroll.__sig === sig) {
      if (scroll.classList.contains('paged')) updateDogs(inner, scroll);
      return;
    }
    scroll.__sig = sig;

    // 车票等「结构化卡」（t-route 弹性布局，非等行正文）不走折角分页：一 snap line-height 其高度就忽高忽低，
    // stable-loop 会在 paged↔未分页间每帧翻转 → 频闪。它们本就一页放得下，直接按自然布局显示即可。
    if (card.classList.contains('card-ticket')) { unsnap(scroll); teardown(card); return; }

    // 字体未就绪：先不分页（保持完整可滚动内容，绝不出现半截行/闪）。字体到位后 reflowScan 会清签名重跑，届时正确分页。
    if (!fontsReady) { unsnap(scroll); teardown(card); return; }

    // 开卡/切卡动画期间，卡片尺寸仍在变（→换行→行盒位移）；只在插入瞬间量一次，会用中途尺寸算错分页，
    // 稳定后 clip 卡在旧行位露出「半截行」，或事后一次性重排「卡」一下。
    // 做法：从现在起每帧重新分页，直到结果连续两帧一致才停——修正被开卡动画掩盖，动画结束时早已稳定，无二次跳动。
    scroll.__fixT = 0;
    var stable = 0, lastKey = null, passes = 0, badN = 0;
    (function pass() {
      if (scroll.__sig !== sig) return;                   // 期间换了文书，交给新一轮
      var keep = scroll.__idx || 0;
      var key = layoutPages(card, scroll, inner, body, title);
      if (scroll.__pages) showPage(scroll, Math.min(keep, scroll.__pages.length - 1));
      updateDogs(inner, scroll);
      var bad = violated(scroll); badN = bad ? badN + 1 : 0;   // 切开了就不算稳:再排一遍(这一遍按眼下的排版重新量)
      if (key === lastKey && (!bad || badN > 6)) stable++; else { stable = 0; lastKey = key; }
      if (stable < 2 && ++passes < 90) RAF(pass);         // 上限 90 帧兜底，避免持续动画时空转
    })();
  }

  var scanning = false;
  function scan() {
    if (scanning) return;
    scanning = true;
    try { document.querySelectorAll('.file.in-read, .file.desk').forEach(build); } finally { scanning = false; }
  }

  var timer = 0;
  function schedule() { clearTimeout(timer); timer = setTimeout(scan, 60); }

  /* 看门狗:排完之后版面还可能再动(标题缩字、字体换好、词条后包上、卡片在候选区↔阅读态之间换尺寸)。
     每 0.6 秒复验一遍已分页的卡,切开了就清签名重排;同一张卡最多自救三次,免得遇上排不开的文书空转。 */
  setInterval(function () {
    var list = document.querySelectorAll('.file .f-scroll.paged'), hit = 0, i, sc;
    for (i = 0; i < list.length; i++) {
      sc = list[i];
      if ((sc.__fixT || 0) >= 3 || !sc.offsetParent) continue;
      try { if (!violated(sc)) continue; } catch (e) { continue; }
      sc.__fixT = (sc.__fixT || 0) + 1; sc.__sig = null; hit++;
    }
    if (hit) scan();
  }, 600);

  // 字体延迟加载竞态：build 若在 web 字体 swap 之前测行盒，字体到位后文字重排、行位置整体位移，
  // 但内容签名(用固定卡高)不变→不会重测→clip 卡在旧行位，页底/页顶露出半截行。
  // 故字体加载完成后，清掉签名强制按最终排版重新分页。
  function reflowScan() {
    var list = document.querySelectorAll('.f-scroll');
    for (var i = 0; i < list.length; i++) list[i].__sig = null;
    scan();
  }
  // 防抖：字体分批到位会多次触发 loadingdone；每次都清签名全量重排 → 频闪。合并成一次。
  var reflowTimer = 0;
  function reflowScanDebounced() { clearTimeout(reflowTimer); reflowTimer = setTimeout(reflowScan, 50); }

  // 预览卡内容变化时同步处理（观察器回调是 paint 前微任务）→ 切换文书不闪
  function onMut(muts) {
    var urgent = false;
    for (var i = 0; i < muts.length && !urgent; i++) {
      var m = muts[i];
      if (m.type !== 'childList') continue;
      if (m.target && m.target.closest && m.target.closest('.file.in-read')) { urgent = true; break; }
      for (var j = 0; j < m.addedNodes.length; j++) {
        var n = m.addedNodes[j];
        if (n.nodeType === 1 && n.querySelector &&
            (n.classList.contains('in-read') || n.querySelector('.file.in-read'))) { urgent = true; break; }
      }
    }
    if (urgent) scan(); else schedule();
  }

  // 对外接口：供对话过场里手动分页某张卡片、逐页翻动、查询页数（卡片不在 #fileLayer 内、扫描器够不着）
  window.MPPager = {
    build: function (card) { try { build(card); } catch (e) {} },
    turn: function (card, dir) { var sc = card.querySelector('.f-scroll'), inner = card.querySelector('.file-inner'); if (sc && inner) turnPage(sc, inner, dir); },
    show: function (card, i) { var sc = card.querySelector('.f-scroll'); if (sc) { showPage(sc, i); updateDogs(card.querySelector('.file-inner'), sc); } },
    check: function (card) { var sc = card.querySelector('.f-scroll'); try { return sc ? violated(sc) : null; } catch (e) { return 'ERR ' + e; } },   // 调试:这张卡眼下有没有被切开
    info: function (card) { var sc = card.querySelector('.f-scroll'); return { n: (sc && sc.__pages) ? sc.__pages.length : 1, i: sc ? (sc.__idx || 0) : 0 }; }
  };

  function init() {
    var root = document.getElementById('fileLayer') || document.body;
    try {
      new MutationObserver(onMut).observe(root, {
        subtree: true, childList: true, attributes: true, attributeFilter: ['class']
      });
    } catch (e) {}
    window.addEventListener('resize', schedule);
    window.addEventListener('mp:langchange', schedule);
    // 字体就绪门：web 字体(英文 IM Fell English / 中文老宋)加载晚于首次分页时，pager 会先按回退字体
    // 算一版错的（半截行），字体 swap 后才重排——用户看到那一下的半截+闪。故字体就绪前一律不分页
    // （只显完整可滚动内容，绝不半截），就绪后再由 reflowScan 触发正确分页。
    if (document.fonts && document.fonts.load) {
      // 不信任 status==='loaded'：懒加载的斜体(<em>)/CJK 尚未开始下载时它也报 loaded，
      // 于是提前放行、用回退字体算出「半截行」，字体 swap 后又重排 → 打包环境频闪。
      // 改为显式预载阅读卡真正会用到的字体面（英文正体+斜体、中文老宋），三者全部落地才允许分页。
      var faces = ['400 17px "IM Fell English"',
                   'italic 400 17px "IM Fell English"',
                   '400 17px "NanoOldSong"'];
      var loads = faces.map(function (f) {
        try { return document.fonts.load(f).catch(function () {}); } catch (e) { return Promise.resolve(); }
      });
      Promise.all(loads).then(function () { fontsReady = true; reflowScanDebounced(); });
      try { document.fonts.ready.then(reflowScanDebounced); } catch (e) {}          // 兜底：全部字体就绪后再扫一次
      try { document.fonts.addEventListener('loadingdone', reflowScanDebounced); } catch (e) {}
    } else { fontsReady = true; }
    schedule();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
