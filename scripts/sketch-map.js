/* 画本里的地图页(见 tools/canon/canon.js G58;每页画什么见 画本地图-清单.md)。眼下有「沿线」「巴勒莫城里」「维拉巴特一带」「过海」四页(几页之间用页脚的折角翻),线条是代码画的占位,正式美术另出。
   规则:一卷的文书全部上架后,这一卷要添的东西以很浅的痕迹印在页上;拿笔沿浅痕描,描过的变墨线,地名跟着笔一个字一个字擦出来(浅痕里没有地名);
        这一卷的浅痕都描完,系统接管钢笔,把批注一条一条写在下半页(批注是莱昂自己的几个字,不要紧的地方不写);
        没描完也能封卷,浅痕留着,以后随时接着描;特殊卷(地图卷宗一卷二、沙盘卷宗一卷四——这些卷没有画本)带来的不用描,下一卷起连同批注直接在页上(auto)。
   at=[宗, 卷序号(从0数)]。auto=地图卷带来的。pre=和案子无关的底图(海岸、铁路、街道、大路):不用描,翻到这一页时已经印好(用户 2026-12-16)。same=补在哪一处上(共用一个编号)。
   MP_SMAP.mount({ host, saved, onSave(o), onChange(), penAt(clientX, clientY), penDone() })
     → { sync(cur), print(cur), has(cur), left(), stroke(x,y), show(on), busy(), flush(), snapshot(), state(), traceAll(), reset() }   cur=[宗, 卷序号] */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg', PW = 546, PH = 704;
  function el(p, tag, at, txt) { var e = document.createElementNS(NS, tag); for (var k in at) e.setAttribute(k, at[k]); if (txt != null) e.textContent = txt; p.appendChild(e); return e; }
  var seed = 7; function R() { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }
  function dense(pts, step) { var o = []; for (var i = 0; i < pts.length - 1; i++) { var a = pts[i], b = pts[i + 1], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / (step || 7))); for (var j = 0; j < n; j++) o.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); } o.push(pts[pts.length - 1]); return o; }
  function wob(pts) { return dense(pts, 7).map(function (p) { return [p[0] + (R() - .5) * 1.6, p[1] + (R() - .5) * 1.6]; }); }
  /* 小记号:都返回一组折线 */
  function house(x, y, s) { s = s || 1; return [[[x - 8 * s, y], [x - 8 * s, y - 8 * s], [x, y - 15 * s], [x + 8 * s, y - 8 * s], [x + 8 * s, y], [x - 8 * s, y]], [[x - 2.5 * s, y], [x - 2.5 * s, y - 6 * s], [x + 2.5 * s, y - 6 * s], [x + 2.5 * s, y]]]; }
  function station(x, y) { return [[[x - 11, y], [x - 11, y - 8], [x + 11, y - 8], [x + 11, y], [x - 11, y]], [[x - 14, y - 8], [x, y - 15], [x + 14, y - 8]]]; }
  function tree(x, y) { return [[[x, y], [x, y - 6]], [[x - 4, y - 9], [x, y - 14], [x + 4, y - 9], [x, y - 5], [x - 4, y - 9]]]; }
  function town(x, y) { return [].concat(house(x - 12, y, .7), house(x + 4, y + 3, .8), house(x + 16, y - 3, .6), [[[x - 22, y + 8], [x + 24, y + 8]]]); }
  function hills(x, y) { return [[[x - 26, y], [x - 16, y - 11], [x - 6, y]], [[x - 4, y + 2], [x + 8, y - 13], [x + 20, y + 2]]]; }
  /* 整条线不平着画:从左上的巴勒莫斜向右下的夏拉(用户 2026-12-14)。sh(x)=这一处往下挪多少;
     小记号(房子、车站)整个挪、不歪;长线(海岸、铁路、岔出去的小路)逐点挪,跟着斜。 */
  var TILT = .93, DY = 16; function sh(x) { return DY + (x - 50) * TILT; }   // 铺满整页:铁路走页面的对角线,右上角是海,左下角留给批注(用户 2026-12-15)
  function sk(L) { L._sk = true; return L; }
  function railY(x) { return sh(x) + 118 + Math.sin(x / 60) * 7 + (x > 430 ? Math.pow((x - 430) / 70, 1.5) * 78 : 0); }
  function railPts(a, b) { var o = []; for (var x = a; x <= b; x += 8) o.push([x, railY(x)]); o.push([b, railY(b)]); return o; }
  function ties(a, b) { var o = []; for (var x = a + 6; x < b; x += 9) { var y = railY(x); o.push([[x - 3, y + 3], [x + 3, y - 3]]); } return o; }
  var coastPts = [[56, 2], [92, -4], [130, 5], [170, -3], [212, 4], [254, -4], [296, 5], [338, -2], [380, 4], [422, -4], [464, 3], [500, -3], [534, 2]];   // 逐点跟着斜;比铁路高出一截,中间放站名
  function waves() { var o = []; for (var i = 0; i < 9; i++) { var x = 176 + i * 40 + R() * 12, cy = sh(x), y = 26 + R() * Math.max(0, cy - 78); o.push([[x, y], [x + 7, y - 3], [x + 14, y], [x + 21, y - 3]]); } return o; }   // 海上的几道浪:直接给页面坐标

  /* ---- 沿线页(比例尺五公里):铁路走整页的对角线(左上巴勒莫→右下夏拉),右上是海,批注写在左下角的空白里 ---- */
  function elems() {
    seed = 7;
    return [
      { id: 'coast', at: [1, 0], pre: true, lines: [sk(coastPts)].concat(waves()), w: 1.7 },
      { id: 'rail', at: [1, 0], pre: true, lines: [railPts(50, 496)].concat(ties(50, 496)), w: 1.6, raw: true },
      { id: 'sciara', at: [1, 0], hot: [486, 177], lab: '夏拉', la: [506, 175], lab2: '门多利拉庄园', la2: [406, 268],   // 夏拉是线上的一站,从站上引一条小路到庄园(和阿尔塔维拉—农舍一个画法;用户 2026-12-15)
        lines: [].concat(station(486, 173), [sk([[486, 183], [476, 213], [464, 238], [460, 251]])], house(452, 240, 1.2), tree(432, 240), tree(472, 240), [[[424, 246], [480, 246]]]), note: '诺塔的庄园，他从这里上的车。', nu: [-50, 41] },
      { id: 'palermo', at: [1, 0], hot: [50, 112], lab: '巴勒莫', la: [24, 82], lines: [].concat(town(50, 110), [[[22, 88], [78, 88], [78, 126], [22, 126], [22, 88]]]) },
      { id: 'bridge', at: [1, 0], hot: [300, 115], lab: '库雷里桥', la: [322, 112], lines: [[[292, 93], [296, 107], [302, 125], [298, 143], [304, 157]], [[288, 121], [293, 111], [300, 108], [307, 111], [312, 121]], [[288, 121], [288, 127]], [[312, 121], [312, 127]]], note: '离特拉比亚五分钟，这一段常出事。', nu: [-10, -30] },
      { id: 'termini', at: [1, 1], auto: true, hot: [430, 119], lab: '特尔米尼', la: [450, 117], lines: station(430, 115) },
      { id: 'trabia', at: [1, 1], auto: true, hot: [340, 110], lab: '特拉比亚', la: [360, 108], lines: station(340, 106) },
      { id: 'altavilla', at: [1, 1], auto: true, hot: [215, 111], lab: '阿尔塔维拉', la: [235, 109], lines: station(215, 107) },
      { id: 'body', at: [1, 2], same: 'bridge', hot: [304, 149], lines: [[[298, 143], [310, 155]], [[310, 143], [298, 155]]], note: '诺塔的尸体在桥下。' },
      { id: 'siding', at: [1, 2], hot: [190, 140], lab: '侧道', la: [150, 170], lines: [sk([[213, 116], [203, 130], [189, 140], [173, 144]]), sk([[172, 148], [178, 140]]), sk([[182, 146], [188, 138]]), sk([[193, 141], [199, 133]])], note: '巡夜人卢索死在这里。', nu: [-34, 2] },
      { id: 'tunnel', at: [1, 3], auto: true, hot: [385, 112], lab: '隧道', la: [404, 112], lines: [[[378, 122], [378, 112], [381, 105], [386, 102], [391, 105], [394, 112], [394, 122]], [[375, 104], [381, 96], [389, 94], [397, 100]]] },   // 不写批注(用户 2026-12-15)
      { id: 'farm', at: [2, 0], hot: [239, 170], lab: '农舍', la: [226, 198], lines: [].concat(house(239, 178, .9), [sk([[217, 113], [221, 131], [229, 151], [235, 169]])], [[[253, 172], [269, 172]], [[253, 177], [269, 177]]]), note: '菲利佩洛和丰塔纳来过。', nu: [-26, -4] },
      { id: 'villabate', at: [2, 1], hot: [84, 172], lab: '维拉巴特', la: [60, 207], lines: [].concat(town(84, 176), [[[61, 158], [107, 158], [107, 190], [61, 190], [61, 158]]]) },
      { id: 'caccamo', at: [3, 3], hot: [410, 214], lab: '卡卡莫', la: [410, 236], lines: [].concat(house(410, 212, .9), hills(378, 206), [sk([[430, 126], [424, 150], [420, 175], [414, 196]])]) },   // 批注并到下一卷那一条里
      { id: 'caccamo2', at: [3, 4], hot: [394, 236], nu: [30, -22], lines: [[[388, 230], [400, 242]], [[400, 230], [388, 242]]], note: '据说迪·普莱西在这枪毙了“老大”，然老大右臂中过枪伤，而死者没有，恐为误杀。' }
    ].map(function (e) {
      if (e.raw) return e; var d = e.hot ? sh(e.hot[0]) : 0;
      e.lines = e.lines.map(function (L) { return L.map(function (p) { return [p[0], p[1] + (L._sk ? sh(p[0]) : d)]; }); });
      if (e.hot) e.hot = [e.hot[0], e.hot[1] + d]; if (e.la) e.la = [e.la[0], e.la[1] + d]; if (e.la2) e.la2 = [e.la2[0], e.la2[1] + d]; return e; });
  }

  /* ---- 第二页:巴勒莫城里。直接给页面坐标(不斜)。马克达街竖着穿过全页,卡萨罗大街横着,两条在四角广场交叉;海在右缘。 ---- */
  function block(x, y, w, h) { return [[[x - w / 2, y], [x - w / 2, y - h], [x + w / 2, y - h], [x + w / 2, y], [x - w / 2, y]]]; }
  function palace(x, y) { return block(x, y, 34, 16).concat([[[x - 19, y - 16], [x, y - 24], [x + 19, y - 16]], [[x - 3, y], [x - 3, y - 7], [x + 3, y - 7], [x + 3, y]], [[x - 11, y - 9], [x - 8, y - 9]], [[x + 8, y - 9], [x + 11, y - 9]]]); }
  function church(x, y) { return house(x, y, 1.3).concat([[[x, y - 20], [x, y - 31]], [[x - 4, y - 27], [x + 4, y - 27]]]); }
  function prison(x, y) { return block(x, y, 36, 20).concat([[[x - 9, y - 4], [x - 9, y - 16]], [[x, y - 4], [x, y - 16]], [[x + 9, y - 4], [x + 9, y - 16]]]); }
  function theatre(x, y) { return block(x, y, 36, 14).concat([[[x - 12, y - 14], [x - 8, y - 22], [x, y - 25], [x + 8, y - 22], [x + 12, y - 14]], [[x - 3, y], [x - 3, y - 7], [x + 3, y - 7], [x + 3, y]]]); }
  function bank(x, y) { return block(x, y, 30, 16).concat([[[x - 18, y - 16], [x + 18, y - 16]], [[x - 8, y - 2], [x - 8, y - 14]], [[x, y - 2], [x, y - 14]], [[x + 8, y - 2], [x + 8, y - 14]]]); }
  function court(x, y) { return block(x, y, 28, 16).concat([[[x - 16, y - 16], [x, y - 24], [x + 16, y - 16]], [[x - 7, y - 2], [x - 7, y - 14]], [[x + 7, y - 2], [x + 7, y - 14]]]); }
  function hosp(x, y) { return block(x, y, 36, 20).concat([[[x, y - 5], [x, y - 15]], [[x - 5, y - 10], [x + 5, y - 10]]]); }
  function hall(x, y) { return block(x, y, 26, 16).concat([[[x, y - 16], [x, y - 27]], [[x, y - 27], [x + 7, y - 24], [x, y - 21]]]); }
  function mq(y) { return 236 + (y - 36) * 42 / 392; }             // 马克达街在某个高度上的 x
  function cs(x) { return 268 - (x - 36) * 64 / 470; }             // 卡萨罗大街在某个 x 上的 y
  function steps() { var o = [], y; for (y = 162; y < 312; y += 11) o.push([[mq(y) + 6, y], [mq(y + 5) + 6, y + 5]]); for (var x = 258; x > 184; x -= 11) { var yy = 318 + (266 - x) * 12 / 88 + 6; o.push([[x, yy], [x - 5, yy + .7]]); } return o; }   // 夜里走的这一路:一串短划
  function cityElems() {
    return [
      { id: 'c_roads', at: [2, 0], pre: true, w: 1.7, lines: [[[236, 36], [247, 140], [257, 238], [268, 330], [278, 428]], [[36, 268], [150, 252.5], [257, 238], [380, 221], [506, 204]],
          [[524, 28], [516, 70], [522, 112], [514, 154], [520, 196], [512, 238], [518, 280], [512, 322], [520, 364], [514, 406], [522, 432]]] },
      { id: 'c_station', at: [2, 0], pre: true, hot: [244, 414], lab: '中央车站', la: [164, 419], lines: station(244, 421) },
      { id: 'c_police', at: [2, 0], pre: true, hot: [70, 247], lab: '皇家警察局', la: [26, 231], lines: block(70, 255, 30, 16).concat([[[66, 255], [66, 247], [74, 247], [74, 255]]]) },
      { id: 'c_prison', at: [2, 3], pre: true, hot: [430, 74], lab: '乌恰尔多内监狱', la: [380, 104], lines: prison(430, 84) },
      { id: 'c_hosp', at: [3, 0], hot: [130, 330], lab: '福瑞医院', la: [99, 360], lines: hosp(130, 340), note: '诺塔在筹办的医院。', nu: [24, -16] },
      { id: 'c_teresa', at: [3, 3], hot: [452, 342], lab: '圣特雷莎堂', la: [356, 350], lines: church(452, 352), note: '孩子下了教理课，在门口被带走。', nu: [16, -14] },
      { id: 'c_out', at: [3, 3], hot: [486, 392], lab: '往维拉巴特', la: [410, 419], lines: [[[463, 357], [478, 376], [492, 396], [503, 424]], [[497, 416], [503, 424], [506, 414]]], note: '蒙着眼，往维拉巴特去。', nu: [-30, 6] },
      { id: 'c_mirto', at: [3, 3], hot: [390, 290], lab: '米尔托亲王府', la: [346, 320], lines: palace(390, 300), note: '在招庄园守卫。', nu: [22, -16] },
      { id: 'c_march', at: [3, 4], hot: [276, 144], lab: '侯爵府', la: [300, 150], lines: palace(276, 152), note: '八月二十八日，门上钉着一只空信封。', nu: [13, -22] },
      { id: 'c_night', at: [3, 4], hot: [257, 238], labs: [['马克达街', [172, 118]], ['四角广场', [270, 219]], ['橄榄园巷', [188, 311]]],
        lines: [[[249, 238], [257, 230], [265, 238], [257, 246], [249, 238]], [[266, 318], [222, 324], [178, 330]], [[168, 338], [168, 326], [172, 322], [176, 326], [176, 338]]].concat(steps()),
        note: '侯爵夜里走这条路，停在巷底的绿门前。', nu: [-21, -12] },
      { id: 'c_verdura', at: [3, 4], hot: [150, 236], lab: '韦尔杜拉公爵府', la: [112, 212], lines: palace(150, 244) },
      { id: 'c_door', at: [4, 0], hot: [159, 331], lines: [[[168, 324], [149, 324]], [[168, 338], [149, 338]]], note: '绿门是医院的后门。', nu: [21, 24] },
      { id: 'c_hall', at: [4, 0], pre: true, hot: [300, 262], lab: '市政厅', la: [320, 268], lines: hall(300, 270) },
      { id: 'c_bank', at: [4, 0], hot: [410, 200], lab: '西西里银行', la: [372, 184], lines: bank(410, 208), note: '诺塔二月一日上任总经理。', nu: [22, 6] },
      { id: 'c_politeama', at: [4, 3], pre: true, hot: [205, 62], lab: '波利泰阿马剧院', la: [74, 66], lines: theatre(205, 70) },
      { id: 'c_court', at: [5, 0], hot: [468, 238], lab: '法院档案室', la: [424, 266], lines: court(468, 246), note: '莱奥波多来认金戒，死在这里。', nu: [-30, -4] }
    ].map(function (e) { e.pg = 1; return e; });
  }

  /* ---- 第三页:维拉巴特一带。一整片乡下,一个画法(房子都是侧面的小图,地里只画庄稼,不画地界方框),路把各处连起来:
          从巴勒莫来的路穿过镇子,往东就是通海的车道;石路在镇子东头岔出去往北;酒馆、药材行就在镇子里;拉蒙塔尼奥从镇子北头一条小路上去;特雷波齐酒庄在车道南边。
          石路以东六处照宗四卷二那张印刷地图的方位(北排 葡萄园/橄榄园/柠檬园,南排 麦田/卡萨罗萨/橙园),卡萨罗萨是中间没报案的那一处。 ---- */
  function rows(x, y, fn) { var o = []; for (var r = 0; r < 2; r++) for (var k = 0; k < 3; k++) o = o.concat(fn(x + k * 15 - r * 6, y + r * 14)); return o; }
  function stake(x, y) { return [[[x, y - 5], [x, y + 5]], [[x - 3, y - 2], [x + 3, y - 2]]]; }
  function stalk(x, y) { return [[[x - 3, y + 5], [x + 3, y - 5]]]; }
  function tr(x, y) { return tree(x, y + 6); }
  function ring(xc, yc, rx, ry) { var o = []; for (var i = 0; i <= 28; i++) { var a = i / 28 * Math.PI * 2 - 1.2; o.push([xc + Math.cos(a) * rx, yc + Math.sin(a) * ry]); } return [o]; }
  function hump(xc, y, w, h) { var o = []; for (var i = 0; i <= 8; i++) o.push([xc - w / 2 + w * i / 8, y - h * Math.sin(Math.PI * i / 8)]); return [o]; }
  function ticks(x, y0, y1) { var o = []; for (var y = y0; y <= y1; y += 13) o.push([[x - 6, y + 4], [x, y]]); return o; }
  function villaElems() {
    /* 照当时巴勒莫近郊的样子画:镇子是沿一条大路排开的街(房子在路两边,圣堂在街上),庄园是一块一块的,块与块之间有小路隔开;每一家有一小段路接到边上的路。
       文书里写到的地形都画上(宗四卷二五份口供 + 宗三绑架案卷):
         葡萄园——橄榄林西面;园外旧石路往南是麦田;西边山坡(石路以西画坡)。
         橄榄园——北边高地(园后画坡线);东面是柠檬坡;去城里的车道从南面经过(=镇上的大路)。
         柠檬园——东边朝阳的坡(画斜坡);园门朝西;从园门向西走一段再往北望,隔着低地是橄榄林(所以柠檬园比橄榄园靠南一点)。
         麦田——葡萄园南;石路在西;往东过一道矮埂(小路边画埂)是别人家的庄子(卡萨罗萨),再过去才是橙园。
         橙园——麦地东面;南边是通往海边的车道;北边靠着柠檬园的斜坡,中间隔一条窄沟(两家之间不走大路,只画沟)。
         卡萨罗萨——在拉蒙塔尼奥与特雷波齐酒庄之间;后院侧门;后院小路→酒庄外侧货道→通向卡卡莫的山路。
       往巴勒莫的车道穿过镇子,到橄榄园东南角折向南,接上通海的车道——城里到海边是同一条车道。 */
    return [
      { id: 'v_town', at: [2, 1], hot: [150, 214], labs: [['维拉巴特', [64, 232]], ['圣堂', [98, 190]], ['往巴勒莫', [62, 170]]],
        lines: [].concat(church(146, 196), house(196, 196, .8), house(262, 196, .8), house(334, 196, .8), house(236, 228, .8), house(270, 228, .8), house(330, 228, .8),
          [[[14, 206], [58, 205], [170, 203], [300, 205], [370, 204], [410, 203]]]) },
      { id: 'v_mont', at: [2, 1], hot: [236, 102], lab: '拉蒙塔尼奥庄园', la: [181, 74], lines: [].concat(palace(236, 112), tree(208, 112), [[[202, 120], [218, 122], [256, 122], [272, 119]], [[236, 122], [238, 162], [236, 203]]]), note: '马焦雷家的婚宴设在这里。', nu: [-50, 4] },
      { id: 'v_tavern', at: [2, 2], hot: [150, 220], lab: '卡鲁索酒馆', la: [130, 258], lines: [].concat(house(150, 230, 1), [[[160, 218], [168, 218], [168, 224]]]), note: '路易吉家的酒馆在维拉巴特开了二十多年，正好是维拉巴特帮兴风作浪的时候。', nu: [26, 6] },
      { id: 'v_roads', at: [3, 0], pre: true, w: 1.6, labs: [['石路', [66, 420]], ['往海边', [474, 392]]],
        lines: [[[58, 40], [60, 205], [58, 370], [60, 446]], [[58, 370], [214, 372], [370, 369], [532, 371]],
          [[170, 44], [172, 120], [170, 203]], [[300, 44], [298, 120], [300, 205]], [[410, 44], [412, 120], [410, 203]], [[214, 204], [216, 290], [214, 372]], [[370, 204], [372, 290], [370, 369]]] },
      { id: 'v_casa', at: [3, 0], hot: [292, 288], lab: '卡萨罗萨', la: [261, 332], lines: [].concat(palace(292, 298), tree(264, 298), [[[258, 306], [272, 308], [312, 308], [328, 305]], [[328, 305], [350, 304], [370, 304]]]), note: '卡萨罗萨是米尔托亲王新买的。', nu: [-58, -42] },
      { id: 'v_tre', at: [3, 0], hot: [290, 408], lab: '特雷波齐酒庄', la: [244, 448], lines: block(290, 418, 34, 18).concat([[[278, 418], [278, 410], [284, 410], [284, 418]], [[296, 418], [296, 410], [302, 410], [302, 418]], [[290, 400], [291, 386], [290, 371]]]) },
      { id: 'v_mont2', at: [3, 2], same: 'v_mont', hot: [278, 102], lines: [[[272, 95], [284, 95], [284, 109], [272, 109], [272, 95]], [[275, 100], [281, 100]], [[275, 104], [281, 104]]], note: '登记在议员帕里佐罗名下。' },
      { id: 'v_pharm', at: [3, 2], hot: [366, 188], lab: '药材行', la: [343, 172], lines: block(366, 196, 26, 16).concat([[[366, 191], [366, 185]], [[363, 188], [369, 188]]]), note: '五月起给医院供药。', nu: [18, 6] },
      { id: 'v_casa2', at: [3, 3], same: 'v_casa', hot: [318, 292], labs: [['往卡卡莫', [428, 442]]],
        lines: [[[312, 288], [319, 288], [319, 298], [312, 298]], [[319, 298], [336, 318], [339, 346], [332, 369]], [[332, 371], [348, 400], [382, 426], [424, 438]]], note: '孩子关在这里，走后院侧门。' },
      { id: 'v_e1', at: [4, 1], auto: true, lab: '葡萄园', la: [90, 140], lines: house(92, 112, .8).concat(rows(114, 98, stake), [[[83, 112], [59, 112]]], hump(34, 118, 38, 22), hump(30, 146, 32, 14)) },
      { id: 'v_e2', at: [4, 1], auto: true, lab: '橄榄园', la: [333, 128], lines: house(326, 98, .8).concat(rows(348, 80, tr), [[[317, 98], [300, 99]]], hump(350, 62, 86, 13), hump(374, 56, 46, 8)) },
      { id: 'v_e3', at: [4, 1], auto: true, lab: '柠檬园', la: [459, 166], lines: house(452, 136, .8).concat(rows(474, 118, tr), [[[443, 136], [411, 137]]], [[[508, 168], [522, 152]], [[514, 180], [528, 164]], [[504, 186], [516, 172]]]) },
      { id: 'v_e4', at: [4, 1], auto: true, lab: '麦田', la: [106, 330], lines: house(100, 300, .8).concat(rows(122, 286, stalk), [[[91, 300], [59, 300]]], ticks(210, 270, 350)) },
      { id: 'v_e5', at: [4, 1], auto: true, lab: '橙园', la: [437, 334], lines: house(420, 304, .8).concat(rows(442, 286, tr), [[[411, 304], [371, 304]]], [[[378, 226], [430, 221], [490, 225], [530, 221]]]) },
      { id: 'v_casa3', at: [4, 3], same: 'v_casa', hot: [292, 348], lines: ring(292, 302, 56, 50), note: '周围五家都报了案，只有它没报。看园子的是丰塔纳。' }
    ].map(function (e) { e.pg = 2; return e; });
  }

  /* ---- 第四页:过海。不按比例,不写公里数。右上是西西里(巴勒莫在北岸),左下是突尼斯(邦角伸向东北,哈马马特在湾里,苏塞再往南);
          船从巴勒莫出港,贴着北岸往西,绕过西角,往西南过海,沿突尼斯东岸南下到苏塞。远近只靠「十天一班船」这一句交代。 ---- */
  function wave(x, y) { return [[[x, y], [x + 5, y - 3], [x + 10, y], [x + 15, y - 3], [x + 20, y]]]; }
  function dashes(P) { var o = [], acc = 0, on = true, i, a, b, d, t, last; for (i = 0; i < P.length - 1; i++) { a = P[i]; b = P[i + 1]; d = Math.hypot(b[0] - a[0], b[1] - a[1]); t = 0; last = a;
      while (t < d) { var step = Math.min((on ? 8 : 6) - acc, d - t); t += step; acc += step; var q = [a[0] + (b[0] - a[0]) * t / d, a[1] + (b[1] - a[1]) * t / d]; if (on) o.push([last, q]); last = q; if (acc >= (on ? 8 : 6)) { acc = 0; on = !on; } } } return o; }
  function seaElems() {
    return [
      { id: 's_tun', at: [3, 3], labs: [['突尼斯', [30, 222]], ['哈马马特', [26, 294]], ['苏塞', [84, 374]]],
        lines: [].concat([[[14, 150], [70, 140], [130, 146], [176, 150], [196, 166], [186, 196], [160, 226], [130, 248], [120, 268], [128, 300], [150, 330], [168, 352], [176, 384], [196, 420], [204, 452]]],
          house(96, 268, .8), house(110, 274, .8), house(140, 352, .8), house(126, 360, .9), house(150, 364, .8), wave(300, 300), wave(380, 360), wave(270, 400), wave(440, 300), wave(330, 440)) },
      { id: 's_route', at: [3, 4], hot: [243, 204], labs: [['西西里', [420, 150]], ['巴勒莫', [364, 114]]],
        lines: [].concat([[[236, 96], [262, 74], [330, 60], [392, 64], [450, 56], [532, 62]], [[236, 96], [290, 146], [372, 186], [460, 216], [532, 230]]], house(384, 86, .9), house(400, 92, .8), house(368, 92, .8),
          dashes([[392, 58], [330, 44], [262, 56], [218, 92], [214, 150], [222, 210], [214, 270], [196, 318], [176, 348]]),
          [[[232, 210], [236, 216], [250, 216], [254, 210], [232, 210]], [[243, 210], [243, 195]], [[243, 196], [251, 207], [243, 207]]]),
        note: '十天一班船。', nu: [16, -12] },
      { id: 's_ledger', at: [4, 3], hot: [104, 335], lines: [[[96, 328], [112, 328], [112, 342], [96, 342], [96, 328]], [[104, 328], [104, 342]], [[98, 333], [102, 333]], [[106, 333], [110, 333]], [[98, 337], [102, 337]], [[106, 337], [110, 337]]], note: '丰塔纳的账簿，二月一日在这里交货。', nu: [-22, 2] },
      { id: 's_price', at: [4, 4], same: 's_ledger', hot: [100, 381], lines: [[[84, 379], [116, 378]], [[86, 384], [114, 383]]], note: '按二月一日的行情，货款对不上。' },
      { id: 's_alibi', at: [5, 0], same: 's_ledger', hot: [118, 404], lines: ring(118, 358, 70, 46), note: '他靠这本账簿说自己不在场。' }
    ].map(function (e) { e.pg = 3; return e; });
  }
  /* 每一页:页上本来就有的(「北」)、批注写在哪一块 */
  var PAGES = [
    { fix: function (g) { el(g, 'path', { d: 'M512 96 v-30 M506 76 l6 -11 l6 11', fill: 'none', stroke: '#2b2114', 'stroke-width': 1.2 }); el(g, 'text', { x: 512, y: 58, 'text-anchor': 'middle', class: 'sm-fix' }, '北'); }, notes: '' },
    { fix: function (g) { el(g, 'path', { d: 'M34 78 L56 46 M44 50 L56 46 L57 59', fill: 'none', stroke: '#2b2114', 'stroke-width': 1.2 }); el(g, 'text', { x: 66, y: 44, 'text-anchor': 'middle', class: 'sm-fix' }, '北'); }, notes: 'left:48px;width:472px;top:440px;bottom:4px;font-size:16px;line-height:25px;' },   // 左边让开页脚的折角
    { fix: function (g) { el(g, 'path', { d: 'M512 74 v-30 M506 54 l6 -11 l6 11', fill: 'none', stroke: '#2b2114', 'stroke-width': 1.2 }); el(g, 'text', { x: 494, y: 52, 'text-anchor': 'middle', class: 'sm-fix' }, '北'); }, notes: 'left:48px;width:472px;top:466px;bottom:4px;font-size:16px;line-height:25px;' },
    { fix: function (g) { el(g, 'path', { d: 'M30 72 v-30 M24 52 l6 -11 l6 11', fill: 'none', stroke: '#2b2114', 'stroke-width': 1.2 }); el(g, 'text', { x: 48, y: 50, 'text-anchor': 'middle', class: 'sm-fix' }, '北'); }, notes: 'left:48px;width:472px;top:476px;bottom:4px;font-size:16px;line-height:25px;' }
  ];
  /* 每一处出自哪份文书的哪一句(canon G66):玩家点到那份文书,这几处才印出浅痕;描到几成,那一句就亮到几成。
     不在表里的=那一卷的文书里没有对应的句子,文书全部上架时直接印好(连批注)。
     只是抬头、落款、职衔里带到、和案情没有关系的地方(中央车站、警察局、监狱、市政厅、剧院)不让玩家画,pre 直接印好(canon G67)。 */
  var SRC = {
    sciara: ['d1', '夏拉　门多利拉庄园'], palermo: ['d1', '待我抵达巴勒莫，我们父子再当面详谈。'],
    body: ['m1', '本区河岸工人于库雷里桥下作业时，发现一具男性遗体'], siding: ['m5', '阿尔塔维拉车站侧道发现一具男性遗体，经确认，死者系车站巡夜人马泰奥·卢索。'],
    farm: ['d6', '见菲利佩洛、丰塔纳沿小路走向附近的一处农舍。'],
    villabate: ['d1', '婚礼于上午十时在维拉巴特圣堂举行'], v_town: ['d1', '婚礼于上午十时在维拉巴特圣堂举行'], v_mont: ['d1', '礼成后移步拉蒙塔尼奥庄园设宴'],
   
    c_hosp: ['d1', '诺塔巴尔托洛先生倡办之福瑞医院'], v_tre: ['d5', '近闻亲王于拉蒙塔尼奥庄园与特雷波齐酒庄之间'], v_casa: ['d5', '新购田庄一处，名曰卡萨罗萨'],
    v_pharm: ['d1', '敝行维拉巴特药材行，经营药材有年'],
    caccamo: ['d1', '逃往通向卡卡莫的山路'], v_casa2: ['d1', '正门封闭，后院侧门可供出入'], c_teresa: ['d2', '我在卡尔萨的圣特雷莎堂门口等家里的车。'], c_out: ['d2', '他就把我推进马车，拿布蒙住我的眼睛。'],
    c_mirto: ['d10', '米尔托亲王府延请庄园守卫一名'], s_tun: ['d7', '近年赴突尼斯谋生的意大利商人渐多。'], s_route: ['d9', '往突尼斯班轮每旬一班'],   /* 宗三卷五《巴勒莫港冬季船期》:批注「十天一班船。」就是抄它(canon G58 ⑬);2026-12-19 起点到这份才印浅痕 */
   
    c_march: ['d4', '八月二十八日清早，府门上钉着一只信封，里头是空的。'], c_night: ['d2', '车走马克达街，过了四角广场往南，拐进橄榄园巷，停在巷底一扇绿漆小门前头。'], c_verdura: ['d8', '韦尔杜拉公爵府仆役一律新制号衣'], s_route: ['d9', '往突尼斯班轮每旬一班'],
    c_bank: ['d2', '兹正式任命阁下为西西里银行总经理'],
    v_casa3: ['d4', '被处分人任卡萨罗萨庄园安保负责人'], s_ledger: ['d1', '苏塞果品商行'],
    s_alibi: ['d5', '丰塔纳曾以苏塞果品商行的账簿为凭，称案发期间身在突尼斯']
  };
  function cmp(a, b) { return a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1]; }   // <0:a 在 b 之前

  function mount(o) {
    var host = o.host, root = document.createElement('div'); root.className = 'sm-layer';
    root.innerHTML = PAGES.map(function (p) { return '<div class="sm-pg"><svg viewBox="0 0 ' + PW + ' ' + PH + '"></svg><div class="sm-notes" style="' + p.notes + '"></div></div>'; }).join('') + '<div class="sm-dog l"></div><div class="sm-dog r"></div>';
    host.appendChild(root);
    var pgEl = [].slice.call(root.querySelectorAll('.sm-pg')), dogL = root.querySelector('.sm-dog.l'), dogR = root.querySelector('.sm-dog.r');
    var G = pgEl.map(function (d, i) { var svg = d.querySelector('svg'), fix = el(svg, 'g', { opacity: .7 }); PAGES[i].fix(fix);
      return { notes: d.querySelector('.sm-notes'), gT: el(svg, 'g', {}), gI: el(svg, 'g', {}), gL: el(svg, 'g', {}), gN: el(svg, 'g', {}), gH: el(svg, 'g', {}) }; });
    var E = [], by = {}, numNext = [], busy = false, token = 0, pgCur = 0, shown = false;

    function build(sv) {
      G.forEach(function (g) { [g.gT, g.gI, g.gL, g.gN, g.gH, g.notes].forEach(function (x) { x.innerHTML = ''; }); }); numNext = G.map(function () { return 1; }); busy = false; token++;
      E = elems().concat(cityElems(), villaElems(), seaElems()); by = {}; sv = sv || {};
      E.forEach(function (e) {
        var g = G[e.pg = e.pg || 0];
        by[e.id] = e; e.done = false; e.printed = false; e.wrote = false; e.segs = []; e.num = null;
        e.gT = el(g.gT, 'g', { style: 'display:none' }); e.gI = el(g.gI, 'g', {});
        e.lines.forEach(function (L) { var P = wob(L);
          el(e.gT, 'path', { class: 'sm-trace', d: P.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' '), 'stroke-width': (e.w || 1.4) + .4 });
          for (var i = 0; i < P.length - 1; i++) { var a = P[i], b = P[i + 1];
            var s = el(e.gI, 'path', { class: 'sm-ink', d: 'M' + a[0].toFixed(1) + ' ' + a[1].toFixed(1) + ' L' + b[0].toFixed(1) + ' ' + b[1].toFixed(1), 'stroke-width': ((e.w || 1.4) * (.8 + R() * .5)).toFixed(2) });
            e.segs.push({ x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, el: s, on: false }); } });
        [[e.lab, e.la], [e.lab2, e.la2]].concat(e.labs || []).forEach(function (q) { var la = q[1]; if (q[0]) q[0].split('').forEach(function (ch, i) { if (ch === '　') return; var x = la[0] + i * 15.5, y = la[1]; var t = el(g.gL, 'text', { class: 'sm-lab', x: x, y: y }, ch); e.segs.push({ x: x + 7.5, y: y - 5, el: t, on: false, lab: true }); }); });
        if (e.hot) { e.hotEl = el(g.gH, 'circle', { class: 'sm-hot', cx: e.hot[0], cy: e.hot[1], r: 17, style: 'display:none' });
          e.hotEl.addEventListener('pointerenter', function () { hover(e, true); }); e.hotEl.addEventListener('pointerleave', function () { hover(e, false); }); }
      });
      /* 读档:D=描完的,W=批注写过的(按写的先后),P=印了浅痕还没描完的(各自描到了哪几段) */
      (sv.D || []).forEach(function (id) { var e = by[id]; if (e) { e.printed = true; fill(e); } });
      (sv.W || []).forEach(function (id) { var e = by[id]; if (e && e.done) addNote(e, true); });
      Object.keys(sv.P || {}).forEach(function (id) { var e = by[id]; if (!e || e.done) return; e.printed = true; if (e.pre) { fill(e); return; } e.gT.style.display = ''; (sv.P[id] || []).forEach(function (i) { var s = e.segs[i]; if (s) { s.on = true; s.el.classList.add('on'); } }); });
      pick();
    }
    function fill(e) { e.segs.forEach(function (s) { s.on = true; s.el.classList.add('on'); }); e.done = true; e.gT.style.display = 'none'; if (e.hotEl) e.hotEl.style.display = ''; }
    function numOf(e) { if (e.num) return e.num; if (e.same) { e.num = numOf(by[e.same]); return e.num; } e.num = numNext[e.pg]++; return e.num; }
    function addNote(e, instant) {
      if (!e.note || e.wrote) return null; e.wrote = true; var n = numOf(e), g = G[e.pg];
      if (!e.same) { var t = el(g.gN, 'text', { class: 'sm-num', x: e.hot[0] + (e.nu ? e.nu[0] : 13), y: e.hot[1] + (e.nu ? e.nu[1] : -12) }, String(n)); if (instant) t.classList.add('on'); else requestAnimationFrame(function () { t.classList.add('on'); }); }
      var p = document.createElement('p'); p.className = 'sm-note'; p.dataset.n = n; var i = document.createElement('i'); i.textContent = n + '　'; p.appendChild(i);
      e.note.split('').forEach(function (ch) { var s = document.createElement('span'); s.textContent = ch; if (instant) s.className = 'on'; p.appendChild(s); });
      g.notes.appendChild(p); e.noteEl = p; return p;
    }
    function hover(e, on) { [].forEach.call(root.querySelectorAll('.sm-note.hl'), function (x) { x.classList.remove('hl'); }); if (!e || !on || !e.done || !e.wrote && !E.some(function (x) { return x.same === e.id && x.wrote; })) return;
      var n = numOf(e); E.forEach(function (x) { if (x.pg === e.pg && x.wrote && x.noteEl && x.num === n) x.noteEl.classList.add('hl'); }); }
    /* 浅痕只给眼下摆在最上面的那份文书(用户 2026-12-19:「没有放在最顶层的文书……画本上，不要出现这份文书对应的地点浅痕」):
       这一卷里出自别的文书的浅痕先收着(描到一半的墨线留着),那份文书回到最上面再显出来;收着的不算「要描的」。
       前面各卷欠下的(那份文书已不在桌上)照旧显着,不然永远描不到。 */
    var topCur = null, topDoc = null;
    function hid(e) { return !!(topCur && e.printed && !e.done && !e.pre && !e.auto && SRC[e.id] && cmp(e.at, topCur) === 0 && SRC[e.id][0] !== topDoc); }
    function veil() { E.forEach(function (e) { if (e.printed && !e.done && !e.pre && e.gT) e.gT.style.display = hid(e) ? 'none' : ''; }); }
    function only(cur, doc) { if (topCur && cmp(topCur, cur) === 0 && topDoc === (doc || null)) return; topCur = cur; topDoc = doc || null; veil(); if (!pending(pgCur).length) pick(); else paint(); if (o.onChange) o.onChange(); }
    function pending(pg) { return E.filter(function (e) { return e.printed && !e.done && !hid(e) && (pg == null || e.pg === pg); }); }
    function hasPg(pg) { return E.some(function (e) { return e.pg === pg && e.printed; }); }
    function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function save() { if (o.onSave) o.onSave(snapshot()); if (o.onChange) o.onChange(); }
    function snapshot() { var out = { D: [], W: [], P: {} };
      E.forEach(function (e) { if (e.done) out.D.push(e.id); else if (e.printed) { out.P[e.id] = []; e.segs.forEach(function (s, i) { if (s.on) out.P[e.id].push(i); }); } });
      [].forEach.call(root.querySelectorAll('.sm-note'), function (p) { var e = E.filter(function (x) { return x.noteEl === p; })[0]; if (e) out.W.push(e.id); });
      return out; }
    /* 几页地图之间:页脚的折角翻页(和文书、手记一样)。只在不止一页有东西时才有折角;要去的那页还有没描的,折角上点个红点。 */
    function paint() { pgEl.forEach(function (d, i) { d.classList.toggle('on', i === pgCur); });
      var prev = -1, next = -1, i; for (i = pgCur - 1; i >= 0; i--) if (hasPg(i)) { prev = i; break; } for (i = pgCur + 1; i < G.length; i++) if (hasPg(i)) { next = i; break; }
      dogL.dataset.to = prev; dogR.dataset.to = next; dogL.classList.toggle('show', prev >= 0); dogR.classList.toggle('show', next >= 0);
      dogL.classList.toggle('cue', prev >= 0 && pending(prev).length > 0); dogR.classList.toggle('cue', next >= 0 && pending(next).length > 0); }
    function setPage(i) { if (busy) flush(); if (i < 0 || i >= G.length) return; pgCur = i; hover(null, false); paint(); if (shown && !pending(pgCur).length) writeAll(); if (o.onChange) o.onChange(); }
    function pick() { var i; for (i = 0; i < G.length; i++) if (pending(i).length) { pgCur = i; paint(); return; } if (!hasPg(pgCur)) for (i = 0; i < G.length; i++) if (hasPg(i)) { pgCur = i; break; } paint(); }   // 翻到有东西要描的那页;没有就留在原处
    [dogL, dogR].forEach(function (d) { ['pointerdown', 'mousedown'].forEach(function (ev) { d.addEventListener(ev, function (x) { x.stopPropagation(); }); });
      d.addEventListener('click', function (x) { x.stopPropagation(); var to = +d.dataset.to; if (to >= 0) setPage(to); }); });
    /* 系统接管钢笔:一条一条写(只写眼前这一页的)。中途合上画本(flush)就一下子写完。 */
    function writeAll() {
      var q = E.filter(function (e) { return e.pg === pgCur && e.done && e.note && !e.wrote; }); if (!q.length || busy) return;
      busy = true; var my = ++token; if (o.onChange) o.onChange();
      var chain = wait(450);
      q.forEach(function (e) { chain = chain.then(function () { if (my !== token) return;
        var p = addNote(e, false), sp = [].slice.call(p.querySelectorAll('span')), c = Promise.resolve();
        sp.forEach(function (s) { c = c.then(function () { if (my !== token) return; var r = s.getBoundingClientRect(); if (o.penAt) o.penAt(r.right, r.bottom - r.height * .25); s.classList.add('on'); return wait(46); }); });
        return c.then(function () { return wait(360); }); }); });
      chain.then(function () { if (my !== token) return; busy = false; if (o.penDone) o.penDone(); save(); });
    }
    function flush() { if (!busy) return; token++; busy = false;
      E.forEach(function (e) { if (e.done && e.note && !e.wrote) addNote(e, true); }); [].forEach.call(root.querySelectorAll('.sm-note span'), function (s) { s.classList.add('on'); }); [].forEach.call(root.querySelectorAll('.sm-num'), function (t) { t.classList.add('on'); });
      if (o.penDone) o.penDone(); save(); }
    var lastSave = 0;
    function stroke(x, y) {                          // 页内坐标(546×704)。只描眼前这一页。返回这一下有没有描到东西
      if (busy) return false; var RAD = 15, hit = false;
      pending(pgCur).forEach(function (e) {
        e.segs.forEach(function (s) { if (!s.on && Math.hypot(s.x - x, s.y - y) < (s.lab ? RAD + 4 : RAD)) { s.on = true; s.el.classList.add('on'); hit = true; } });
        if (e.segs.filter(function (s) { return s.on; }).length >= e.segs.length * .6) fill(e); });
      if (hit) { var now = Date.now(); if (!pending(pgCur).length) { save(); paint(); writeAll(); } else if (now - lastSave > 800) { lastSave = now; save(); } }
      return hit;
    }
    /* 进了一卷:前面各卷的浅痕补印上(跳卷/旧存档);地图卷带来的,过了那一卷就直接在页上 */
    function sync(cur) { var ch = false, owed = 0;
      E.forEach(function (e) { if (cmp(e.at, cur) >= 0) return;
        if (e.auto || e.pre) { if (!e.done) { e.printed = true; fill(e); ch = true; } if (e.note && !e.wrote) { addNote(e, true); ch = true; } }   // 特殊卷带来的:图和批注都直接在页上
        else if (!e.printed) { e.printed = true; ch = true; if (SRC[e.id]) { e.gT.style.display = ''; owed++; } else { fill(e); if (e.note && !e.wrote) addNote(e, true); } } });
      if (ch) { save(); pick(); } return owed; }   // owed=有几处是在没有画本的卷里添的,还没给玩家看过:下一卷文书上架时一并弹出
    /* 点到了一份文书:把出自它的那几处印上浅痕(连同那一页的底图),翻到那一页。返回这份文书还有几处没描 */
    function printDoc(cur, doc) { var mine = E.filter(function (e) { return cmp(e.at, cur) === 0 && !e.auto && !e.pre && SRC[e.id] && SRC[e.id][0] === doc; }), n = 0;
      mine.forEach(function (e) { if (e.printed) return; e.printed = true; e.gT.style.display = ''; n++; });
      if (n) E.forEach(function (e) { if (e.pre && !e.done && cmp(e.at, cur) <= 0 && mine.some(function (m) { return m.pg === e.pg; })) { e.printed = true; fill(e); } });
      var left = mine.filter(function (e) { return !e.done; }); if (left.length && !left.some(function (e) { return e.pg === pgCur; })) { if (busy) flush(); pgCur = left[0].pg; } veil(); if (n) save(); paint(); return left.length; }
    /* 这一卷里没有对应句子的那几处:直接印好 */
    function printFree(cur) { var n = 0; E.forEach(function (e) { if (cmp(e.at, cur) !== 0 || e.auto || e.done || (SRC[e.id] && !e.pre)) return; e.printed = true; fill(e); if (e.note && !e.wrote) addNote(e, true); n++; }); if (n) { save(); paint(); } return n; }
    /* 这一卷里要描的各处描到几成了,给外面在原文里跟着亮 */
    function traces(cur) { return E.filter(function (e) { return e.printed && SRC[e.id] && cmp(e.at, cur) === 0; }).map(function (e) { var on = 0; if (!e.done) e.segs.forEach(function (s) { if (s.on) on++; }); return { id: 'm_' + e.id, doc: SRC[e.id][0], txt: SRC[e.id][1], p: e.done ? 1 : Math.min(.97, on / (e.segs.length * .6)) }; }); }
    /* 这一卷的文书全部上架:把这一卷的浅痕印上,翻到印了东西的那一页。返回印了几处 */
    function print(cur) { var n = 0; E.forEach(function (e) { if (cmp(e.at, cur) !== 0 || e.auto) return; if (e.pre) { if (!e.done) { e.printed = true; fill(e); n++; } return; } if (e.printed) return; e.printed = true; e.gT.style.display = ''; n++; }); if (n) { save(); pick(); } return n; }
    function due(cur) { return E.filter(function (e) { return cmp(e.at, cur) === 0 && !e.auto && !e.pre && !e.printed; }).length; }   // 这一卷还有没印上的
    function has() { return E.some(function (e) { return e.printed; }); }                                                    // 页上有没有东西(没有就不必露出这一页)
    build(o.saved);
    return {
      sync: sync, print: print, printDoc: printDoc, only: only, printFree: printFree, traces: traces, due: due, has: has, stroke: stroke, flush: flush, snapshot: snapshot,
      left: function () { return pending().length; }, leftHere: function () { return pending(pgCur).length; }, busy: function () { return busy; },
      page: function () { return pgCur; }, setPage: setPage,
      show: function (on) { shown = !!on; root.classList.toggle('on', shown); if (!on) { flush(); hover(null, false); } else { if (!pending(pgCur).length) pick(); if (!pending(pgCur).length) writeAll(); } },
      reset: function () { build(null); save(); },
      /* 跳宗/跳卷:cur 之前各卷添的都算描完、批注都算写过(不留浅痕);cur 这一卷和之后的都当作还没发生 */
      seed: function (cur) { var ids = elems().concat(cityElems(), villaElems(), seaElems()).filter(function (e) { return cmp(e.at, cur) < 0; }); build({ D: ids.map(function (e) { return e.id; }), W: ids.filter(function (e) { return e.note; }).map(function (e) { return e.id; }), P: {} }); save(); },
      /* 调试 */
      state: function () { var r = {}; E.forEach(function (e) { r[e.id] = (e.printed ? 'printed' : '-') + (e.done ? ' done' : '') + (e.wrote ? ' wrote' : '') + ' ' + e.segs.filter(function (s) { return s.on; }).length + '/' + e.segs.length; }); return r; },
      traceAll: function (part) { pending().forEach(function (e) { if (part) e.segs.slice(0, Math.floor(e.segs.length * part)).forEach(function (s) { s.on = true; s.el.classList.add('on'); }); else fill(e); }); save(); paint(); if (!part && !pending(pgCur).length) writeAll(); return pending().length; },
      notes: function () { return [].map.call(G[pgCur].notes.querySelectorAll('.sm-note'), function (p) { return p.textContent; }); }
    };
  }
  window.MP_SMAP = { mount: mount, SRC: SRC };
})();
