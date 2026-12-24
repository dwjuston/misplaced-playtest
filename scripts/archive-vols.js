/* ===========================================================
   错置 / Misplace — 多卷归档数据
   每一卷 = { meta, catalog, docs, correct, board }
     catalog.entries : 目录条目（= 归档目标 / 必达格）
     correct         : 文书 id → 条目 id | 'reject'
     board           : { cols, rows, colX?, rowY?, archives[] }
       archives[]    : { col,row,entry,order,role('start'|'mid'|'end'),no,tag }
   一笔画：从 order 最小的必达格起笔，按 order 升序经过各必达，
           走遍全部格子，终于 order 最大的必达格。
   =========================================================== */

/* ===========================================================
   卷一　身份与行程材料（家书）—— 3×2 六格　两必达（起①·终②）
   忠于原文，内容不变。
   =========================================================== */
const VOL_1 = {
  meta: {
    name: { zh: '卷宗一', en: 'Volume I' }, bundleLabel: { zh: '卷宗一', en: 'Vol. I' }, fascicolo: 'FASCICOLO I',
    boardTag: { zh: '一笔贯通（起 → 终）', en: 'One stroke: start → end' },
    eyeBase: 'assets/judge-eye-open.png', eyeOpen: 'assets/eye3.png',   // 过场眼神：底=眼神6 → 点击淡入 眼神3
    openToast: '',   /* 取阅做法由 #hintStage 提示，此处不重说 */
    waitToast: ''
  },
  catalog: {
    volume: { zh: '卷一　身份与行程', en: 'Vol. I — Identity & Itinerary' },
    entries: [
      { id: 'e1', no: '一', title: { zh: '致儿子莱奥波多', en: 'To My Son Leopoldo' }, note: { zh: '须交代诺塔的身份、背景与启程原因（父 → 子）', en: 'Establishes his identity, background and reason for travel (father → son)' } },
      { id: 'e2', no: '二', title: { zh: '夏拉—巴勒莫车票', en: 'First-class Ticket (Sciara–Palermo)' }, note: { zh: '行程（起站：夏拉）', en: 'Itinerary (origin: Sciara)' } }
    ]
  },
  correct: { d1: 'e1', d2: 'e2', d3: 'reject', d4: 'reject', d5: 'reject' },
  board: {
    cols: 3, rows: 2,
    fit: { cols: 10, rows: 6 },   // 与卷二同一密集网格定格子尺寸 → 文件格大小/密集排版与卷二一致
    archives: [
      { col: 1, row: 2, entry: 'e1', order: 0, role: 'start', no: '①', tag: { zh: '第一份', en: 'No. 1' } },
      { col: 3, row: 1, entry: 'e2', order: 1, role: 'end',   no: '②', tag: { zh: '第二份', en: 'No. 2' } }
    ]
  },
  docs: [
    {
      id: 'd1', kind: 'letter', tag: { zh: '函', en: 'Ltr.' }, title: { zh: '致我的儿子', en: 'To My Son' }, cap: { zh: '一八九三年一月　夏拉　门多利拉庄园', en: 'Jan. 1893 — Mendolilla, Sciara' }, seal: { zh: '诺塔巴尔托洛', en: 'Notarbartolo' },
      kicker: { zh: '吾儿，', en: 'My son,' }, 
      paras: [
        { zh: '得知你升任海军中尉，为父甚感欣慰。你既已肩负军阶，便也肩负了更重的责任。立身行事，先问是非，再问利害。', en: 'I am glad to hear of your promotion to Naval Lieutenant. Rank brings greater duty. Ask first what is right, then what serves your&nbsp;interests.' },
        { zh: '近日，<em>西西里银行</em>来函相邀，拟请我<em>重返总经理之职</em>。自我上次<em>被迫离任</em>，转眼已是四年。韦尔杜拉公爵在任期间，<em>旧弊未曾厘清</em>，亏空愈发严重。', en: 'The <em>Bank of Sicily</em> has asked me to <em>return as its director</em>. Four years have passed since I was <em>forced out</em>. Under the Duke of Verdura, the <em>old abuses continued</em>, and the deficit grew.' },
        { zh: '西西里银行本是维系全岛经济的命脉，如今账务腐坏，人心离散，日渐沉沦。我若明知时局颓靡却漠然置之，便再无颜谈及正直与操守。', en: 'The Bank of Sicily is the island’s economic lifeline. Its accounts are corrupt and its staff divided. If I stood by, I could no longer speak of integrity.' },
        { zh: '<em>待我抵达巴勒莫</em>，我们父子再当面详谈。', en: '<em>When I reach Palermo</em>, we shall discuss it face to face.' },
      ],
      sign: { zh: '——父亲', en: '— Your Father' }
    },
    {
      id: 'd2', kind: 'ticket', tag: { zh: '票', en: 'Tkt.' }, title: { zh: '一等车票副联', en: 'First Class Stub' },
      net: { zh: '西西里铁路网', en: 'Sicily Railways' }, cls: { zh: '一等车厢', en: 'First Class' },
      from: { zh: '夏拉', en: 'SCIARA' }, to: { zh: '巴勒莫', en: 'PALERMO' },
      train: { zh: '第 337 号列车', en: 'Train No. 337' },
      note: { zh: '附注：距特拉比亚站5分钟车程的<b>库雷里桥路段</b>，事故频仍，行经该段时，乘客应遵从安全规程。', en: 'Note: The <b>Curreri Bridge</b>, 5 minutes from Trabia, is accident-prone. Follow all safety&nbsp;rules.' },
      date: { zh: '一八九三年二月一日', en: '1 Feb. 1893' }, no: { zh: '第〇四七三号', en: 'No. 0473' }, origin: '夏拉', kindline: { zh: '单程票副联', en: 'Single Stub' }
    },
    {
      id: 'd3', kind: 'letter', tag: { zh: '函', en: 'Ltr.' }, title: { zh: '致父亲大人', en: 'To My Father' }, cap: { zh: '一八九二年十二月', en: 'Dec. 1892' }, seal: { zh: '莱奥波多', en: 'Leopoldo' },
      kicker: { zh: '父亲钧鉴，', en: 'Honoured Father,' }, 
      paras: [
        { zh: '近日舰上命令已下，儿子已升任<em>海军中尉</em>。多年磨砺，终获此阶，心中欢喜，亦不敢忘却您的教导。', en: 'The order has come: I am now a <em>Naval Lieutenant</em>. After years of effort, I am proud to earn this rank and mindful of your teaching.' },
        { zh: '肩负新的职责，我定当勤勉自持。听说您不日要从<em>夏拉</em>的庄园启程回<em>巴勒莫</em>，盼不久之后，我们可以在家中相聚。', en: 'I shall meet my new duties with diligence. I hear you will soon leave the estate at <em>Sciara</em> and return to <em>Palermo</em>. I hope we can meet at home&nbsp;soon.' },
        { zh: '敬祝平安。', en: 'Wishing you good health.' }
      ],
      sign: { zh: '——您的儿子 莱奥波多', en: '— Your son, Leopoldo' }
    },
    {
      id: 'd4', kind: 'letter', tag: { zh: '函', en: 'Ltr.' }, title: { zh: '吾儿', en: 'My Son' }, cap: { zh: '一八九二年十一月', en: 'Nov. 1892' }, seal: { zh: '诺塔巴尔托洛', en: 'Notarbartolo' },
      kicker: { zh: '吾儿，', en: 'My son,' }, 
      paras: [
        { zh: '展信知悉。', en: 'Your letter has reached me.' },
        { zh: '惊闻学院训练横生枝节，致使你负伤。', en: 'I was alarmed to hear that an academy training accident left you injured.' },
        { zh: '你不愿家人烦忧，这份心思我了然。然身体康健亦是履职根本，切莫一味隐忍硬撑。滨海之地湿寒较重，伤口需细心看护，勿因求进心切，贸然参与操练。', en: 'I understand your wish not to worry us. But health is essential to duty; do not endure the pain in silence. The coast is damp and cold, so tend the wound carefully and do not rush back to drills.' },
        { zh: '家中诸事平顺，不必挂怀。若能告假返乡，归家休养最好；若军务缠身，还望常寄书信，细说近况。', en: 'All is well at home. If you can take leave, come home to recover. If duty prevents it, write often and tell us how you fare.' },
        { zh: '从军行路，本就风波难料，务当珍重自身！', en: 'Military life is unpredictable. Take good care of yourself!' }
      ],
      sign: { zh: '父', en: '— Father' }
    },
    {
      id: 'd5', kind: 'ticket', tag: { zh: '票', en: 'Tkt.' }, title: { zh: '一等车票副联', en: 'First Class Stub' },
      net: { zh: '西西里铁路网', en: 'Sicily Railways' }, cls: { zh: '一等车厢', en: 'First Class' },
      from: { zh: '特拉比亚', en: 'TRABIA' }, to: { zh: '巴勒莫', en: 'PALERMO' },
      train: { zh: '第 337 号列车', en: 'Train No. 337' },
      note: { zh: '附注：距特拉比亚站5分钟车程的<b>库雷里桥路段</b>，事故频仍，行经该段时，乘客应遵从安全规程。', en: 'Note: The <b>Curreri Bridge</b>, 5 minutes from Trabia, is accident-prone. Follow all safety&nbsp;rules.' },
      date: { zh: '一八九三年二月一日', en: '1 Feb. 1893' }, no: { zh: '第〇二八一号', en: 'No. 0281' }, origin: '特拉比亚', kindline: { zh: '单程票副联', en: 'Single Stub' }
    }
  ],
  /* 卷一读毕：书记员 × 法官（莱昂）对谈——复盘刚才的推理，含分支选择（B 类为真·提前结束）。
     数据：线性数组 + 可选 id/goto 跳转 + end:true（该句念完即收幕）；choices 节点={ who, choices:[{ text, goto, doc?/cell?/mark?/focus? }] }，
     选定后该台词作为 who 的发言念出、再按 goto 续接。演出线索(cell/doc/focus/mark)按台词所指静默补上。书记员立绘暂用占位素材。 */
  interlude: {
    talk: [
      { who: 'clerk', text: { zh: '法官阁下，卷宗已经归档。不过，我还有疑问。', en: 'Your Honour, the dossier is filed. Still, I have a question.' } },
      { who: 'leri',  text: { zh: '你是？', en: 'And you are?' } },
      { who: 'clerk', reveal: { zh: '温琴佐·比安奇', en: 'Vincenzo Bianchi' }, text: { zh: '噢，我是温琴佐·比安奇，是庭长大人指派来协助您工作的。', en: 'Oh — Vincenzo Bianchi. The presiding judge assigned me to assist you.' } },
      /* 选择1 */
      { who: 'leri', choices: [
        { text: { zh: '有什么问题？请讲。', en: 'What is it? Go on.' }, goto: 'ask' },
        { text: { zh: '我今天有事要忙，改日再说。', en: 'I have matters to attend to today — another day.' }, goto: 'end1b' }
      ] },
      { id: 'ask', who: 'clerk', text: { zh: '您是怎么确定每份文件该放在哪一格的？', en: 'How did you decide which cell each file belonged in?' } },
      /* 选择2 */
      { who: 'leri', choices: [
        { text: { zh: '凭最基本的逻辑判断。', en: 'By the plainest deduction.' }, goto: 'c2a' },
        { text: { zh: '第一格写着“致儿子莱奥波多”，要找的自然是父亲写给儿子的信。', en: 'The first cell read “To my son, Leopoldo” — so it wanted a father’s letter to his son.' }, cell: 0, goto: 'cell1after' }
      ] },
      { id: 'c2a', who: 'clerk', text: { zh: '比如？', en: 'Such as?' } },
      { who: 'leri', text: { zh: '你是在考核我吗？', en: 'Are you examining me?' } },
      { who: 'clerk', text: { zh: '抱歉，法官阁下。我只是想弄明白。', en: 'Forgive me, Your Honour. I only wish to understand.' }, goto: 'cell1' },
      /* 第一格 */
      { id: 'cell1', who: 'leri', cell: 0, text: { zh: '第一格写着“致儿子莱奥波多”，要找的自然是父亲写给儿子的信。', en: 'The first cell read “To my son, Leopoldo” — so it wanted a father’s letter to his son.' }, goto: 'cell1after' },
      /* 第一格·后续 */
      { id: 'cell1after', who: 'clerk', text: { zh: '可案卷里不止一封信。', en: 'But there was more than one letter in the file.' } },
      { who: 'leri', cell: 0, spot: true, text: { zh: '文件名已经透露了关键信息。', en: 'The heading already gives the key away.' } },   /* ⑨ 提示词改聚光 */
      { who: 'clerk', text: { zh: '儿子叫莱奥波多？', en: 'The son is named Leopoldo?' } },
      /* ④ 拆两句：先跳到署名页聚光署名(不翻页)，再倒翻回「海军中尉」页聚光 */
      { who: 'leri', doc: 'd3', focus: 'signNow', text: { zh: '对。案卷里有一封莱奥波多写给父亲的信，', en: 'Yes — in the file is a letter from Leopoldo to his father,' } },
      { who: 'leri', doc: 'd3', focus: 'promoBack', text: { zh: '说自己晋升为海军中尉了。', en: 'saying he has been promoted to Naval Lieutenant.' } },
      /* ⑤ 拆三句：前两句保持中央莱奥波多的信(d3)；第三句 d3 左移、露出父亲的信(d1)，d1 的「海军中尉」聚光 */
      { who: 'clerk', text: { zh: '那么父亲的信中，', en: 'Then in the father’s letter,' } },
      { who: 'clerk', text: { zh: '应当会对儿子这则喜讯作出回复，', en: 'he would surely answer his son’s good news,' } },
      { who: 'clerk', reveal2: 'd1', text: { zh: '所以同样提及此事的信，就有可能是父亲的信？', en: 'so the letter that also mentions it might be the father’s?' } },
      /* 选择3（「正是。」并入 B 选项，不再单列） */
      { who: 'leri', choices: [
        { text: { zh: '看来你明白了。今天就先到这里吧。', en: 'You seem to understand. Let us leave it there for today.' }, goto: 'end3a' },
        { text: { zh: '正是。还有别的疑问吗？', en: 'Just so. Any other questions?' }, goto: 'cell2q' }
      ] },
      /* 第二格 */
      { id: 'cell2q', who: 'clerk', text: { zh: '第二格呢？', en: 'And the second cell?' } },
      { who: 'leri', cell: 1, text: { zh: '夏拉至巴勒莫的车票。', en: 'The Sciara-to-Palermo ticket.' } },
      { who: 'leri', doc: 'd2', focus: 'spot', spotSel: '.t-route', text: { zh: '案卷里只有一张符合提示。', en: 'Only one in the file matched the clue.' } },   /* ⑨ 站名改聚光(聚焦车票起讫行) */
      { who: 'clerk', text: { zh: '明白了，我会把归档结果呈给庭长阁下。', en: 'Understood. I shall present the filing to the presiding judge.' } },
      { who: 'leri', end: true, text: { zh: '有劳了。', en: 'I am obliged.' } },
      /* A/B 提前结束 */
      { id: 'end1b', who: 'clerk', end: true, text: { zh: '好的，法官阁下。', en: 'Very well, Your Honour.' } },
      { id: 'end3a', who: 'clerk', end: true, text: { zh: '好的，法官阁下。', en: 'Very well, Your Honour.' } }
    ]
  }
};

/* ===========================================================
   卷二　沿线观光手册 —— 6×5 卅格　七必达（①→⑦ 依序）
   必达坐标 (列,行)：①(3,1) ②(1,2) ③(2,5) ④(3,3) ⑤(5,1) ⑥(5,4) ⑦(6,3)
   7 页手册皆为正确文件，依「夏拉 → 巴勒莫」沿线顺序归档；无干扰件。
   文件标题取正文首行短语；地名为清单目录（棋盘格）名，作匹配锚点。
   注：原文 (页N) 仅作页序对照，渲染中一律不出现。
   =========================================================== */
const VOL_2 = {
  meta: {
    name: { zh: '卷宗二', en: 'Volume II' }, bundleLabel: { zh: '卷宗二', en: 'Vol. II' }, fascicolo: 'FASCICOLO II',
    boardTag: { zh: '沿线站点　逐站定位', en: 'Stations along the Line — Place in Order' },
    hideBoardCatalog: true,   // 本卷地图站点不浮出清单目录气泡（地名锚点）
    eyeBase: 'assets/judge-eye-closed.png', eyeOpen: 'assets/eye2.png',   // 过场眼神：底=眼神5 → 点击淡入 眼神2
    openToast: '',
    waitToast: ''
  },
  catalog: {
    volume: { zh: '卷二　列车沿线站点', en: 'Vol. II — Stations along the Line' },
    entries: [
      { id: 'e1', no: '一', title: { zh: '夏拉', en: 'Sciara' },       note: { zh: '山地、庄园与石墙', en: 'Hills, estates and stone walls' } },
      { id: 'e2', no: '二', title: { zh: '特尔米尼', en: 'Termini' },   note: { zh: '温泉城与海湾车站', en: 'Spa town and bay station' } },
      { id: 'e4', no: '四', title: { zh: '特拉比亚', en: 'Trabia' },   note: { zh: '海边村镇与面食旧闻', en: 'Seaside town and pasta lore' } },
      { id: 'e6', no: '六', title: { zh: '阿尔塔维拉', en: 'Altavilla' }, note: { zh: '圣母圣所与朝圣坡道', en: 'Marian sanctuary and pilgrim path' } },
      { id: 'e7', no: '七', title: { zh: '巴勒莫', en: 'Palermo' },     note: { zh: '王都旧影与首府街巷', en: 'Royal heritage and capital streets' } }
    ]
  },
  correct: { g1: 'e1', g2: 'e2', g4: 'e4', g6: 'e6', g7: 'e7' },
  board: {
    mode: 'map',
    map: { img: 'assets/map.jpg', w: 1170, h: 880 },   // 原生地图像素；引擎折算到 880 板坐标
    slotArt: 'station',   // 槽位占位=车站;文书放进去,站名印在车站的空牌子上(用户 2026-12-04)
    /* 册子版(用户 2026-12-02):没有卷宗包/暂存区/阅读区。五页装订成一本可翻的册子,用裁信刀裁下来,拖到地图的槽位上。order=册内页序(故意不按沿线顺序)。 */
    book: { kicker: { zh: '西西里铁路', en: 'Sicilian Railways' }, title: { zh: '沿线观光手册', en: 'A Guide to the Line' }, sub: { zh: '夏拉 — 巴勒莫', en: 'Sciara — Palermo' }, order: ['g6', 'g1', 'g7', 'g4', 'g2'], fine: true },
    points: [
      { id: 'p1', doc: 'g1', entry: 'e1', x: 917, y: 660, order: 0, role: 'start', no: '①', station: { zh: '夏拉', en: 'SCIARA' },       tag: { zh: '起始站', en: 'Origin' } },
      { id: 'p2', doc: 'g2', entry: 'e2', x: 772, y: 441, order: 1, role: 'mid',   no: '②', station: { zh: '特尔米尼', en: 'TERMINI' },   tag: { zh: '途经站一', en: 'Stop 1' } },
      { id: 'p3', doc: 'g4', entry: 'e4', x: 567, y: 362, order: 2, role: 'mid',   no: '③', station: { zh: '特拉比亚', en: 'TRABIA' },   tag: { zh: '途经站二', en: 'Stop 2' } },
      { id: 'p4', doc: 'g6', entry: 'e6', x: 371, y: 334, order: 3, role: 'mid',   no: '④', station: { zh: '阿尔塔维拉', en: 'ALTAVILLA' }, tag: { zh: '途经站三', en: 'Stop 3' } },
      { id: 'p5', doc: 'g7', entry: 'e7', x: 189, y: 293, order: 4, role: 'end',   no: '⑤', station: { zh: '巴勒莫', en: 'PALERMO' },     tag: { zh: '终点站', en: 'Terminus' } }
    ]
  },
  docs: [
    {
      id: 'g1', kind: 'guide', tag: { zh: '游', en: 'Trv.' }, title: { zh: '夏拉站', en: 'Sciara Station' }, seal: { zh: '夏拉', en: 'Sciara' },
      paras: [
        { zh: '群山环伺之间，便是夏拉。白昼晴空万里，空气干爽通透；夕阳西下后，凉冽山风漫过山野，平添几分清寒。', en: 'Sciara lies among the mountains. Its days are clear and dry; after sunset, cold winds sweep across the fields.' },
        { zh: '这座小镇并不宽阔。旅客从车窗望去，最先看见的，往往是灰绿的橄榄树、低矮石墙、起伏麦田，以及散落其间的庄园与石砌仓房。', en: 'From the train, travellers see grey-green olive trees, low stone walls, rolling wheat fields, estates and stone granaries.' },
        { zh: '当地饮食也如土地一般朴素：粗面包、橄榄油与乳酪便是日常主食。若行程容许，不妨停下脚步，细细品味这份踏实温润的山地滋味。', en: 'The local fare is equally simple: coarse bread, olive oil and cheese. If time allows, pause to taste the honest flavours of the hills.' }
      ]
    },
    {
      id: 'g2', kind: 'guide', tag: { zh: '游', en: 'Trv.' }, title: { zh: '特尔米尼站', en: 'Termini Station' }, seal: { zh: '特尔米尼', en: 'Termini' },
      paras: [
        { zh: '特尔米尼，滨海之地，素来以温泉著称，其名也源于千年浴泉。列车驶入站台，号声、车马声与往来人声，勾勒出海湾之城独有的繁盛模样。', en: 'Termini is famed for ancient hot springs. As the train arrives, horns, carriages and voices fill this bustling bay town.' },
        { zh: '下车之后，游人既可入城前往温泉浴场稍作休憩，也可移步海边，享用一餐简食。这里依海而生，街市间总萦绕着鲜鱼、青柠、与盐渍橄榄交织的独特气息。', en: 'Visitors can rest at the baths or walk to the shore for a simple meal. The markets smell of fresh fish, lemons and salt-cured olives.' }
      ]
    },
    {
      id: 'g4', kind: 'guide', tag: { zh: '游', en: 'Trv.' }, title: { zh: '特拉比亚站', en: 'Trabia Station' }, seal: { zh: '特拉比亚', en: 'Trabia' },
      paras: [
        { zh: '同是滨海之地，特拉比亚却迥异于特尔米尼的热闹，自有一份从容安然。坡上矮屋连绵，素白墙体掩映在累累鲜果与翠叶之中。习习清风穿街走巷，绵长曲径穿梭屋宇，直抵碧海之畔。', en: 'Unlike bustling Termini, Trabia is calm. White houses line the slope amid fruit and green leaves; winding lanes lead down to the sea.' },
        { zh: '这里的干制面食久负盛名，行客至此，切莫错过面食与鲜鱼相融的美味。它算不上声名显赫，却别有西西里海岸村镇的自然本味。', en: 'Its dried pasta is renowned. Try it with fresh fish—a true taste of the Sicilian coast.' }
      ]
    },
    {
      id: 'g6', kind: 'guide', tag: { zh: '游', en: 'Trv.' }, title: { zh: '阿尔塔维拉站', en: 'Altavilla Station' }, seal: { zh: '阿尔塔维拉', en: 'Altavilla' },
      paras: [
        { zh: '驶过一座长桥不久，列车便抵达阿尔塔维拉。镇上最受敬奉的米利恰圣母圣所，此刻正沐浴在午后的阳光里。', en: 'Past a long bridge, the train reaches Altavilla. The beloved Sanctuary of Santa Maria della Milizia glows in afternoon sunlight.' },
        { zh: '每到宗教节期，邻近村镇的朝圣者纷纷前来，手持蜡烛与花束，沿坡道上行，入内祈祷。', en: 'On feast days, pilgrims arrive with candles and flowers, climbing the slope to pray.' },
        { zh: '旅客可在此短暂停留，享用特色甜点，品鉴本地佳酿。若继续西行，一小时路程便可抵达巴勒莫，领略荟萃四方的异域风情。', en: 'Stop for local sweets and wine, or continue west: Palermo is an hour away.' }
      ]
    },
    {
      id: 'g7', kind: 'guide', tag: { zh: '游', en: 'Trv.' }, title: { zh: '巴勒莫站', en: 'Palermo Station' }, seal: { zh: '巴勒莫', en: 'Palermo' },
      paras: [
        { zh: '巴勒莫为西西里的首府。宫殿官署相接，剧院商铺相邻。四方建筑风情，万般异域格调，纵横交错，浑然天成。', en: 'Palermo, Sicily’s capital, brings palaces, offices, theatres and shops together with architecture from many cultures.' },
        { zh: '街市之间，各色小食随处可见：炸米团、鹰嘴豆薄饼、奶油甜卷、冰饮、柑橘与海鲜，皆有名声。若说夏拉是这段山海旅程的起点，那么巴勒莫，便是<em>权力、财富与命运的</em>汇集之处。', en: 'Its markets offer rice balls, chickpea fritters, pastries, iced drinks, citrus and seafood. If Sciara begins the journey, Palermo is where <em>power, wealth and fate</em> converge.' }
      ]
    }
  ],
  /* 卷二读毕：眼部独白一句（对谈已移至卷三）。 */
  interlude: {
    lines: [
      { zh: '有了站点图，就可以排布凶手动线了。', en: 'With the station map, I can lay out the killer’s route.' }
    ]
  }
};

/* ===========================================================
   卷三　铁路运行及站务材料 —— 5×4 廿格　五必达（①→⑤ 依序）
   （原卷二搬位至卷三；坐标暂保留旧值，待新坐标更新；仅转场无台词）
   必达坐标 (列,行)：①(2,2) ②(2,4) ③(1,1) ④(5,2) ⑤(4,1)
   8 件文书：5 件官方记录归档、3 件（报章/告示）为干扰应弃置。
   注：原文括号仅作对照映射，渲染中一律不出现。
   =========================================================== */
const VOL_3 = {
  meta: {
    name: { zh: '卷宗四', en: 'Volume IV' }, bundleLabel: { zh: '卷宗四', en: 'Vol. IV' }, fascicolo: 'FASCICOLO IV',
    boardTag: { zh: '依序一笔贯通（①→⑤）', en: 'One stroke, in order (①→⑤)' },
    eyeBase: 'assets/judge-eye-open.png', eyeOpen: 'assets/judge-eye-open.png',   // 过场眼神：仅保留睁眼·眼神6（底图与叠加同为眼神6，全程只此一张）
    openToast: '',   /* 卷四实际由沙盘场景承担，此两条仅为兜底（正常流程不展示） */
    waitToast: ''
  },
  catalog: {
    volume: { zh: '卷四　铁路站务材料', en: 'Vol. IV — Railway Station Records' },
    entries: [
      { id: 'e1', no: '一', title: { zh: '投诉信', en: 'Complaint Letter' }, note: { zh: '三等车厢乘客申诉：免票凭证在颠簸路段被没收', en: 'A third-class passenger disputes the seizure of his free pass' } },
      { id: 'e2', no: '二', title: { zh: '特尔米尼售票摘录', en: 'Termini Ticket Sales (No. 337)' }, note: { zh: '特尔米尼站 337 次各等级售票', en: 'Ticket sales by class for Train 337 at Termini' } },
      { id: 'e3', no: '三', title: { zh: '站长迪莱蒂记事簿', en: 'Stationmaster’s Log (Diletti)' }, note: { zh: '站长当班列车到发与异常记事', en: 'Arrivals, departures and reported incidents' } },
      { id: 'e4', no: '四', title: { zh: '车长格雷科行车报告', en: 'Conductor’s Report (Greco)' }, note: { zh: '车长沿途行车与车厢情况', en: 'The conductor’s account of the journey and carriages' } },
      { id: 'e5', no: '五', title: { zh: '巴勒莫站站务记事', en: 'Palermo Station Log' }, note: { zh: '巴勒莫站到站后的站务处置', en: 'Actions taken after arrival at Palermo' } }
    ]
  },
  correct: { r1: 'reject', r2: 'e1', r3: 'e2', r4: 'e3', r5: 'e4', r6: 'e5', r7: 'reject', r8: 'reject' },
  /* desk2·疑点阶段（法官本子里的纸条）：doc＝这条疑点该贴的文书；doc 为空＝扰乱纸条，应留在本子里。【草稿，待审调】 */
  doubts: { slips: [
      { id: 'p1', doc: 'r2', text: { zh: '还没到桥，检票员为什么急着赶人？', en: 'Not yet at the bridge — why was the ticket inspector in such a hurry to move him on?' } },
      { id: 'p2', doc: 'r3', text: { zh: '嗯，不应该有乘客在此站进入一等车厢。', en: 'Hm. No passenger should have entered first class at this station.' } },
      { id: 'p3', doc: 'r6', text: { zh: '诺塔是在哪一站消失的？', en: 'At which station did Notarbartolo vanish?' } }
    ] },
  board: {
    cols: 5, rows: 4,
    fit: { cols: 10, rows: 6 },   // 按统一密集网格（最密关卡）定格子尺寸，跨关一致
    archives: [
      { col: 2, row: 2, entry: 'e1', order: 0, role: 'start', no: '①', tag: { zh: '第一份', en: 'No. 1' } },
      { col: 2, row: 4, entry: 'e2', order: 1, role: 'mid',   no: '②', tag: { zh: '第二份', en: 'No. 2' } },
      { col: 1, row: 1, entry: 'e3', order: 2, role: 'mid',   no: '③', tag: { zh: '第三份', en: 'No. 3' } },
      { col: 5, row: 2, entry: 'e4', order: 3, role: 'mid',   no: '④', tag: { zh: '第四份', en: 'No. 4' } },
      { col: 4, row: 1, entry: 'e5', order: 4, role: 'end',   no: '⑤', tag: { zh: '第五份', en: 'No. 5' } }
    ]
  },
  docs: [
    {
      id: 'r1', kind: 'news', tag: { zh: '报', en: 'Nws.' }, title: { zh: '险情重演', en: 'A Hazard Repeated' }, cap: { zh: '一八九三年一月', en: 'Jan. 1893' }, seal: 'GAZZETTA',
      paras: [
        { zh: '一月六日夜，一列火车行经特尔米尼至特拉比亚之间的<em>隧道</em>时，突然失去动力，险些酿成窒息惨剧。据匿名人士透露，机车停驶或因负载过重所致。', en: 'On the night of 6 January, a train became disabled in the <em>tunnel</em> between Termini and Trabia, nearly suffocating its passengers. An anonymous source attributed the stoppage to excessive load on the locomotive.' },
        { zh: '这已不是该线路首次发生与超载有关的事故。1892年，毗邻阿尔塔维拉的<em>库雷里桥</em>，因桥基长期遭受洪水侵蚀，在列车超载通行时垮塌……', en: 'Nor is this the first mishap on the line to be blamed on overloading. In 1892, the <em>Curreri Bridge</em> near Altavilla collapsed under the passage of an over-loaded train, its foundations long weakened by flood-water erosion…' }
      ]
    },
    {
      id: 'r2', kind: 'letter', tag: { zh: '诉', en: 'Cpl.' }, title: { zh: '投诉信', en: 'Complaint Letter' }, cap: { zh: '三等车厢乘客　一八九三年二月一日', en: 'Third-class passenger — 1 Feb. 1893' }, seal: { zh: '隆戈', en: 'Longo' },
      kicker: { zh: '致巴勒莫铁路管理处，', en: 'To the Palermo Railway Administration,' }, 
      paras: [
        { zh: '二月一日，我乘坐337次列车出行，途中遭到检票员诬陷。他谎称我在<em>颠簸路段</em>登上车厢平台，判定我违反铁路安全规章，当场没收了我的免票凭证。', en: 'On 1 Feb., the ticket inspector on Train 337 falsely accused me of using the platform on <em>rough track</em> and took my free pass.' },
        { zh: '我父亲是铁路工人，安全规章我很清楚，所以在列车驶入库雷里桥前，我就准备回座了，是检票员找茬，还要在阿尔塔维拉赶我下车。', en: 'My father works on the railway. I knew the rules and was returning to my seat approaching Curreri Bridge; it was the inspector who picked the quarrel, and even trying to put me off at Altavilla.' },
        { zh: '恳请贵部门查明实情，归还我的免票凭证。', en: 'I respectfully ask you to establish the facts and return my free pass.' }
      ]
    },
    {
      id: 'r3', kind: 'register', tag: { zh: '票', en: 'Tkt.' }, title: { zh: '售票记录', en: 'Ticket Sales Record' }, cap: { zh: '一八九三年二月一日　车次337　特尔米尼—巴勒莫', en: '1 Feb. 1893 — Train 337 — Termini–Palermo' }, seal: { zh: '票', en: 'Tickets' },
      lines: [
        { main: { zh: '一等车厢', en: 'First Class' },  note: { zh: '<em>本车次未售</em>', en: '<em>none sold on this service</em>' } },
        { main: { zh: '二等车厢', en: 'Second Class' }, note: { zh: '票号 3098 – 3105', en: 'Nos. 3098 – 3105' } },
        { main: { zh: '三等车厢', en: 'Third Class' },  note: { zh: '票号 7210 – 7232', en: 'Nos. 7210 – 7232' } }
      ]
    },
    {
      id: 'r4', kind: 'register', tag: { zh: '簿', en: 'Log' }, title: { zh: '当班记事', en: 'Duty Log' }, cap: { zh: '一八九三年二月一日　特尔米尼站长　<em>卡洛·迪莱蒂</em>', en: '1 Feb. 1893 — Termini Stationmaster — <em>Carlo Diletti</em>' }, seal: { zh: '站长', en: 'Stationmaster' },
      lines: [
        { main: { zh: '337 次 → 巴勒莫', en: 'No. 337 → Palermo' }, note: { zh: '列车故障，延时，<em>本人已通报至上下站</em>。', en: 'Breakdown; delayed. <em>Adjacent stations notified.</em>' } },
        { main: { zh: '103 次 → 巴勒莫', en: 'No. 103 → Palermo' }, note: { zh: '准点到达', en: 'Arrived on time' } },
        { main: { zh: '591 次 → 巴勒莫', en: 'No. 591 → Palermo' }, note: { zh: '准点到达', en: 'Arrived on time' } }
      ]
    },
    {
      id: 'r5', kind: 'report', tag: { zh: '报', en: 'Rpt.' }, title: { zh: '行车报告', en: 'Train Report' }, cap: { zh: '一八九三年二月一日　337 次车长　<em>卡尔梅洛·格雷科</em>', en: '1 Feb. 1893 — Train 337 Conductor — <em>Carmelo Greco</em>' }, seal: { zh: '车长', en: 'Conductor' },
      items: [
        { zh: '列车停靠特尔米尼站时，制动员报告异常。经其检修处置后，设备恢复正常。', en: 'When the train stopped at Termini Station, the brakeman reported a fault. After his inspection and repair, the equipment returned to normal.' },
        { zh: '三等车厢一女客，在列车驶入隧道路段时，因呛入煤烟突然晕倒。<em>在本人协助下</em>，该旅客恢复神智，后在特拉比亚站正常下车。', en: 'A third-class passenger fainted after inhaling coal smoke in the tunnel. <em>With my assistance</em>, she recovered and left the train at Trabia.' }
      ]
    },
    {
      id: 'r6', kind: 'note', tag: { zh: '记', en: 'Note' }, title: { zh: '站务记事', en: 'Station Log' }, cap: { zh: '一八九三年二月一日　巴勒莫站', en: '1 Feb. 1893 — Palermo Station' }, seal: { zh: '站务', en: 'Station' },
      paras: [
        { zh: '二月一日晚九点，337次列车抵达巴勒莫车站。两位女眷向站务人员反映，家中亲属没有下车。', en: 'At 9 p.m. on 1 Feb., Train 337 reached Palermo. Two women reported that their relative had not got off.' },
        { zh: '站务人员随即登车查看。行至一等车厢五号包厢，检票员已站在门口；包厢内可见<em>明显血迹</em>，分布于座椅、门侧及窗框等处，却不见乘客。', en: 'Staff boarded to look. At first-class compartment 5 the ticket inspector was already at the door; inside were <em>distinct bloodstains</em> on the seat, door and window frame, but no passenger.' },
        { zh: '该车厢即刻封存，相关情况已上报，待警方到站查验。', en: 'The carriage was sealed immediately and held for police inspection.' }
      ]
    },
    {
      id: 'r7', kind: 'notice', tag: { zh: '告', en: 'Not.' }, title: { zh: '敬告旅客', en: 'Notice to Passengers' }, cap: { zh: '一八九三年一月　巴勒莫铁路管理处', en: 'Jan. 1893 — Palermo Railway Administration' }, seal: { zh: '告', en: 'Notice' },
      paras: [
        { zh: '近日，各线列车屡有旅客申报<em>遗失钱袋</em>及其他随身物件。', en: 'Passengers have recently reported <em>missing purses</em> and other belongings on several lines.' },
        { zh: '本次列车行驶期间，请旅客自行妥善保管财物；停靠各站时，勿将手提包、衣箱钥匙及票据离身。', en: 'Keep valuables secure. At stops, keep bags, trunk keys and tickets with you.' },
        { zh: '如发现可疑人员于车厢内徘徊，或有财物遗失情形，请立即通知车长、站长或铁路职员。', en: 'Report suspicious persons or missing property to the conductor, stationmaster or railway staff.' }
      ],
      sign: { zh: '— 巴勒莫铁路管理处', en: '— Palermo Railway Administration' }
    },
    {
      id: 'r8', kind: 'news', tag: { zh: '报', en: 'Nws.' }, title: { zh: '铁路走私案', en: 'A Railway Smuggling Case' }, cap: { zh: '一八九三年一月', en: 'Jan. 1893' }, seal: 'GAZZETTA',
      kicker: { zh: '未完税货箱私混装车　站务人员涉嫌通私', en: 'Untaxed crates smuggled aboard — railway staff suspected' },
      paras: [
        { zh: '巴勒莫讯——经查，当地商贩勾结铁路在岗人员，利用夜间列车装卸管理疏漏，将未完税烟草、烈酒及各类走俏私货伪报成“站务用品”，借铁路线路偷运至巴勒莫境内。', en: 'Palermo — Traders and railway staff disguised untaxed tobacco, spirits and other contraband as “station supplies” and shipped them into Palermo on night trains.' },
        { zh: '目前，警方正对该案展开彻查。', en: 'The police are conducting a full investigation.' }
      ]
    }
  ],
  /* 卷四→卷五 眼神转场：一句独白。 */
  interlude: {
    lines: [
      { zh: '记录显示，特尔米尼站没有售出一等票……', en: 'The records show that Termini sold no first-class tickets…' }
    ]
  }
};

/* ===========================================================
   卷四　命案现场与勘验材料 —— 5×4 廿格　四必达（①→④ 依序）
   必达坐标 (列,行)：①(1,2) ②(2,2) ③(3,3) ④(4,4)
   6 件文书：4 件司法记录归档（①报案→②勘查→③验尸→④身份），
            2 篇《阿尔塔维拉报》为干扰应弃置。
   文件版式：各文书均设机构标题 + 日期短签。
   注：原文括号仅作目录映射，渲染中一律不出现。
   =========================================================== */
const VOL_4 = {
  meta: {
    name: { zh: '卷宗三', en: 'Volume III' }, bundleLabel: { zh: '卷宗三', en: 'Vol. III' }, fascicolo: 'FASCICOLO III',
    boardTag: { zh: '依序一笔贯通（①→④）', en: 'One stroke, in order (①→④)' },
    eyeBase: 'assets/judge-eye-open.png', eyeOpen: 'assets/eye1.png',   // 过场眼神：底=眼神6 → 点击淡入 眼神1
    openToast: { zh: '六份。四份挂标签归档，两份不用挂。', en: 'Six papers. Four to label and file, two to leave unlabelled.' },
    waitToast: ''
  },
  catalog: {
    volume: { zh: '卷三　命案勘查材料', en: 'Vol. III — Murder Investigation Records' },
    entries: [
      { id: 'e1', no: '一', title: { zh: '报案记录', en: 'Report of the Crime' }, note: { zh: '库雷里桥下发现男尸　初步报案', en: 'Body found beneath Curreri Bridge — initial report' } },
      { id: 'e2', no: '二', title: { zh: '现场勘查', en: 'Scene Survey' }, note: { zh: '死者衣着、随身物与抛尸疑点', en: 'Clothing, personal effects and evidence of body disposal' } },
      { id: 'e3', no: '三', title: { zh: '验尸报告', en: 'Autopsy Report' }, note: { zh: '刃伤数目、抵抗伤与双凶之疑', en: 'Blade wounds, defensive injuries and evidence of two killers' } },
      { id: 'e4', no: '四', title: { zh: '身份确认', en: 'Identification' }, note: { zh: '家属辨认　诺塔巴尔托洛', en: 'Identified by the family — Notarbartolo' } }
    ]
  },
  correct: { m1: 'e1', m2: 'e2', m3: 'e3', m4: 'e4', m5: 'reject', m6: 'reject' },
  /* desk2·疑点阶段（法官本子里的纸条）：doc＝这条疑点该贴的文书；doc 为空＝扰乱纸条，应留在本子里。【草稿，待审调】 */
  doubts: { slips: [
      { id: 'p1', doc: 'm2', text: { zh: '钱和烟盒都在——图的不是财？', en: 'Cash and cigarette case untouched — not a robbery, then?' } },
      { id: 'p2', doc: 'm3', text: { zh: '两种刃口——动手的不止一个？', en: 'Two kinds of blade — more than one hand?' } },
      { id: 'p3', doc: 'm4', text: { zh: '家属说的那枚金戒，去哪了？', en: 'The gold ring the family speaks of — where is it?' } },
      { id: 'p5', doc: 'm1', text: { zh: '一份都没有……或许死者身份对凶手来说很危险。', en: 'Not one paper… perhaps the dead man’s identity was dangerous to his killer.' } },
      { id: 'p4', doc: null, text: { zh: '二十七刀——多大的仇？', en: 'Twenty-seven wounds — how deep a grudge?' } }
    ] },
  board: {
    cols: 5, rows: 4,
    fit: { cols: 10, rows: 6 },   // 与各卷同一密集网格定格子尺寸，跨关一致
    archives: [
      { col: 1, row: 2, entry: 'e1', order: 0, role: 'start', no: '①', tag: { zh: '第一份', en: 'No. 1' } },
      { col: 2, row: 2, entry: 'e2', order: 1, role: 'mid',   no: '②', tag: { zh: '第二份', en: 'No. 2' } },
      { col: 3, row: 3, entry: 'e3', order: 2, role: 'mid',   no: '③', tag: { zh: '第三份', en: 'No. 3' } },
      { col: 4, row: 4, entry: 'e4', order: 3, role: 'end',   no: '④', tag: { zh: '第四份', en: 'No. 4' } }
    ]
  },
  docs: [
    {
      id: 'm1', kind: 'note', tag: { zh: '案', en: 'Case' }, ck: 'DENUNCIA', title: { zh: '王国宪兵站', en: 'Royal Carabinieri Post' }, cap: { zh: '一八九三年二月二日', en: '2 Feb. 1893' }, seal: { zh: '宪兵', en: 'Carabinieri' },
      paras: [
        { zh: '二月二日下午三时许，本区河岸工人于<em>库雷里桥下</em>作业时，发现一具<em>男性遗体</em>，遂向附近宪兵站报案。宪兵接报后赶赴现场，确认死者位于桥下河岸斜坡处。其衣物凌乱，身体可见多处创伤，现场<em>未发现可立即确认死者身份之证件</em>。', en: 'At about 3 p.m. on 2 Feb., workers <em>beneath Curreri Bridge</em> found <em>a man’s body</em> on the sloping riverbank. His clothes were disordered, and he bore multiple wounds. <em>No identification papers were found.</em>' }
      ]
    },
    {
      id: 'm2', kind: 'note', tag: { zh: '勘', en: 'Insp.' }, ck: 'SOPRALLUOGO', title: { zh: '司法警察处', en: 'Judicial Police Office' }, cap: { zh: '一八九三年二月二日', en: '2 Feb. 1893' }, seal: { zh: '勘验', en: 'Survey' },
      paras: [
        { zh: '经勘验，死者为成年男性，衣着考究，质地上乘，初步判断<em>非流浪者</em>或一般劳工。遗体所处位置及伤情特征，疑似死后从<em>高处抛下</em>，该结论尚待进一步检验。衣内<em>仍有钞票、银质烟盒</em>等小物，已编号封存，待家属核对。', en: 'The deceased was an adult male in fine clothing, <em>not a vagrant</em> or ordinary labourer. His position and injuries suggest he was <em>thrown from a height</em> after death. <em>Banknotes and a silver cigarette case</em> remained and were sealed for identification.' }
      ]
    },
    {
      id: 'm3', kind: 'note', tag: { zh: '验', en: 'Med.' }, ck: 'AUTOPSIA', title: { zh: '法医处', en: 'Medico-Legal Office' }, cap: { zh: '一八九三年二月三日', en: '3 Feb. 1893' }, seal: { zh: '法医', en: 'Medico-Legal' },
      paras: [
        { zh: '经初步检验，死者全身共有二十七处刃器伤，胸腹部伤痕尤重，手部及前臂可见抵抗伤。左手小指见<em>环状压痕</em>及肤色差异，检查时<em>未见戒指</em>。另有数处窄深创口，由另一种锋刃造成。依伤势分布及创口形态判断，<em>行凶者疑非一人</em>。', en: '27 stab wounds, chiefly to the chest and belly; defence wounds on the hands and forearms. The left little finger bears a <em>ring mark</em>, but <em>no ring was found</em>. Narrow, deep wounds from a second blade suggest <em>more than one attacker</em>.' }
      ]
    },
    {
      id: 'm4', kind: 'note', tag: { zh: '报', en: 'Nws.' }, ck: 'IDENTITÀ', title: { zh: '西西里日报', en: 'Sicilian Daily' }, cap: { zh: '一八九三年二月四日', en: '4 Feb. 1893' }, seal: '报', official: false,
      paras: [
        { zh: '经家属辨认，库雷里桥下男尸系<em>埃马努埃莱·诺塔巴尔托洛</em>。二月一日下午，诺塔巴尔托洛自夏拉的门多利拉庄园返城，乘第337号列车前往巴勒莫，与家书及夏拉站售票存根所示行程相合。', en: 'The family identified the body as <em>Emanuele Notarbartolo</em>. On 1 Feb., he left his Mendolilla estate at Sciara and took Train No. 337 back to Palermo, matching his letters and the Sciara ticket stub.' },
        { zh: '家属另称，死者长期佩戴一枚<em>家族纹章金戒</em>，然未在遗物中发现。', en: 'The family also reported that he always wore a <em>gold signet ring</em>, which was missing.' }
      ]
    },
    {
      id: 'm5', kind: 'news', tag: { zh: '报', en: 'Nws.' }, title: { zh: '车站旧道惊现尸体', en: 'Body Found on the Station’s Old Path' }, cap: { zh: '一八九三年二月三日', en: '3 Feb. 1893' }, seal: 'GAZZETTA',
      paras: [
        { zh: '二月二日清晨，阿尔塔维拉车站侧道发现一具男性遗体，经确认，死者系车站巡夜人马泰奥·卢索。', en: 'On the morning of Feb. 2, a man’s body was found near Altavilla Station. He was identified as Matteo Russo, a station night watchman.' },
        { zh: '卢索年逾四十，性情执拗。当晚，他负责值守车站后门及旧平房外围，于二月一日晚八时上岗，原定次日清晨六时换班，却彻夜失联。其遗体最终在旧平房片区旁的小道上被发现。', en: 'Russo, over forty and stubborn by nature, was assigned to patrol the rear entrance and old cottages from 8:00 p.m. to 6:00 a.m. He disappeared during his shift and was later found dead on a nearby path.' },
        { zh: '验尸记录表明，卢索遇害前曾激烈反抗。遗体旁有一顶凶手遗落的圆顶帽。', en: 'The autopsy showed that Russo had fought back. A bombetta, dropped by his killer, lay beside the body.' },
        { zh: '宪兵推断，他撞见可疑人员沿小路潜入平房区，上前盘问，因而遭到袭击。', en: 'The Carabinieri believe he saw suspicious individuals entering the cottages and was attacked when he questioned them.' },
        { zh: '目前，宪兵正重点排查二月一日夜间至二日凌晨所有进出旧平房片区的人员。', en: 'They are now investigating everyone who entered or left the area that night.' }
      ]
    },
    {
      id: 'm6', kind: 'news', tag: { zh: '报', en: 'Nws.' }, title: { zh: '宪警发现假钞窝点', en: 'Carabinieri Uncover a Counterfeiting Den' }, cap: { zh: '一八九三年二月三日', en: '3 Feb. 1893' }, seal: 'GAZZETTA',
      paras: [
        { zh: '巡夜人马泰奥·卢索遇害一案，被当地宪警视作公然挑衅治安秩序的恶性案件。二月二日清晨，警方封锁旧平房片区，开展全域清查。', en: 'The carabinieri treated Russo’s murder as a grave attack on public order. On 2 Feb., they sealed off and searched the old-cottage quarter.' },
        { zh: '清查过程中，警员在一处旧宅下方发现地下密室，并从中起获小型压印器、制版铜板等全套假钞制作工具。警方初步确认，该处为一处非法制假窝点。铜板试印出的一百里拉，票面边框左下角缺了一处，警方提请商户收钱时留意。', en: 'Officers found a hidden cellar containing a stamping press, engraved plates and tools for making counterfeit notes. Proofs of the hundred-lira plate show a nick in the lower left corner of the border; shopkeepers are asked to look out for it.' },
        { zh: '密室内同时查获大批尚未来得及转移的贵重赃物，包括银质烟盒十只、银质圣牌四枚、金戒二十一枚。', en: 'They also found stolen goods: ten silver cigarette cases, four silver medals and twenty-one gold rings.' },
        { zh: '更为关键的是，警员在现场角落起获折叠短刃一件。警方认为，该物证可能与卢索遇害案直接相关。', en: 'More tellingly, officers found a folding blade—possible evidence in Russo’s murder.' }
      ]
    }
  ],
  /* 卷三读毕：主审法官办公室·对谈幕（庭长 × 莱昂）——由原卷二对谈移来。 */
  interlude: {
    casno: { zh: '诺塔巴尔托洛案', en: 'The Notarbartolo Case' },
    talk: [
      { who: 'leri',  text: { zh: '（敲门。）', en: '(Knocking.)' } },
      { who: 'chief', text: { zh: '请进。哦，莱昂法官。有什么事吗？', en: 'Come in. Ah — Judge Leone. Is there something?' } },
      { who: 'leri',  text: { zh: '汇报一下进展。', en: 'A report on my progress.' } },
      { who: 'chief', text: { zh: '请讲。', en: 'Go on.' } },
      { who: 'leri',  text: { zh: '目前审到第三卷。死者诺塔巴尔托洛于二月一日启程前往巴勒莫，', en: 'I have reached the third dossier. Notarbartolo left for Palermo on 1 Feb.,' } },
      { who: 'leri',  text: { zh: '次日，尸体在库雷里桥下被发现。', en: 'and the next day his body was found beneath Curreri Bridge.' } },
      { who: 'chief', text: { zh: '他是从桥上坠亡的？', en: 'Did he fall to his death from the bridge?' } },
      { who: 'leri',  text: { zh: '不是。死者死于被刺。', en: 'No. He was stabbed to death.' } },
      { who: 'leri',  text: { zh: '凶手是在他死后，才将尸体抛下桥的。', en: 'The killer threw his body from the bridge after death.' } },
      { who: 'chief', text: { zh: '为什么选在那里？', en: 'Why choose that place?' } },
      { who: 'leri',  text: { zh: '我怀疑，凶手原本想让河水带走尸体。', en: 'I suspect the killer meant the river to carry the body away.' } },
      { who: 'leri',  text: { zh: '只是当时河水太浅，尸体最终留在了岸边。', en: 'But the river was too shallow, leaving the body on the bank.' } },
      { who: 'chief',  text: { zh: '这么说，他们事先选好了抛尸地点。', en: 'So they chose the disposal site in advance.' } },
      { who: 'leri', text: { zh: '很可能。而且，死者身上的身份证件也被拿走了。', en: 'Very likely. And the man’s identity papers had been taken as well.' } },
      { who: 'leri', text: { zh: '凶手似乎并不想让人太早查明他的身份。', en: 'The killer did not want him identified too soon.' } },
      { who: 'chief',  text: { zh: '很好。继续查下去。', en: 'Good. Carry on with the inquiry.' } }
    ]
  }
};

/* ===========================================================
   卷五　证人问询笔录 —— 8×4 卅二格　七必达（①→⑦ 依序）
   必达坐标 (列,行)：①(4,4) ②(2,3) ③(2,2) ④(4,2) ⑤(7,3) ⑥(8,4) ⑦(5,4)
   7 份笔录皆为正确文件，依清单次序归档；无干扰件，全卷不设标题。
   一笔贯通解（人工验算存在）：
     (4,4)→(3,4)→(2,4)→(1,4)→(1,3)→(2,3)→(2,2)→(1,2)→(1,1)→(2,1)→(3,1)
     →(3,2)→(3,3)→(4,3)→(4,2)→(4,1)→(5,1)→(6,1)→(7,1)→(8,1)→(8,2)→(7,2)
     →(6,2)→(5,2)→(5,3)→(6,3)→(7,3)→(8,3)→(8,4)→(7,4)→(6,4)→(5,4)
   终局：法官独白后，窗口色差抖动（头晕）→ 退出到镜后文档。
   注：原文括号仅作目录映射，渲染中一律不出现。
   =========================================================== */
const VOL_5 = {
  meta: {
    name: { zh: '卷宗五', en: 'Volume V' }, bundleLabel: { zh: '卷宗五', en: 'Vol. V' }, fascicolo: 'FASCICOLO V',
    eyeBase: 'assets/judge-eye-open.png', eyeOpen: 'assets/eye7.png',   // 过场眼神：底=眼神6 → 点击淡入 眼神7
    boardTag: { zh: '依序一笔贯通（①→⑦）', en: 'One stroke, in order (①→⑦)' },
    openToast: '',
    waitToast: ''
  },
  catalog: {
    volume: { zh: '卷五　证人问询笔录', en: 'Vol. V — Witness Depositions' },
    torn: true,   // 标签是撕破的:身份/姓名两块拼对了,带孔的那一小块自己合上,再挂到筒上(canon A24)
    entries: [
      { id: 'e1', no: '一', role: { zh: '一等车乘客', en: 'First-class passenger' }, title: { zh: '朱塞平娜·布鲁诺', en: 'Deposition of Giuseppina Bruno' }, note: { zh: '一等车 6 号包厢　乘客', en: 'First-class, compartment 6 — passenger' } },
      { id: 'e2', no: '二', role: { zh: '三等车乘客', en: 'Third-class passenger' }, title: { zh: '马里诺·隆戈', en: 'Deposition of Marino Longo' },     note: { zh: '三等车厢　免票乘客', en: 'Third class — free-pass passenger' } },
      { id: 'e3', no: '三', role: { zh: '检票员', en: 'Ticket inspector' }, title: { zh: '朱塞佩·卡罗洛', en: 'Deposition of Giuseppe Carollo' },   note: { zh: '337 次　检票员', en: 'Train 337 — ticket inspector' } },
      { id: 'e4', no: '四', role: { zh: '站长', en: 'Stationmaster' }, title: { zh: '卡洛·迪莱蒂', en: 'Deposition of Carlo Diletti' },     note: { zh: '特尔米尼站　站长', en: 'Termini station — stationmaster' } },
      { id: 'e5', no: '五', role: { zh: '车长', en: 'Conductor' }, title: { zh: '卡尔梅洛·格雷科', en: 'Deposition of Carmelo Greco' }, note: { zh: '337 次　车长', en: 'Train 337 — conductor' } },
      { id: 'e6', no: '六', role: { zh: '司机', en: 'Driver' }, title: { zh: '罗萨里奥·伦蒂尼', en: 'Deposition of Rosario Lentini' }, note: { zh: '随车　司机', en: 'On board — assistant brakeman' } },
      { id: 'e7', no: '七', role: { zh: '制动员', en: 'Brakeman' }, title: { zh: '路易吉·卡鲁索', en: 'Deposition of Luigi Caruso' },   note: { zh: '337 次　制动员', en: 'Train 337 — brakeman' } }
    ]
  },
  correct: { w1: 'e1', w2: 'e2', w3: 'e3', w4: 'e4', w5: 'e5', w6: 'e6', w7: 'e7' },
  /* desk2·疑点阶段（法官本子里的纸条）：doc＝这条疑点该贴的文书；doc 为空＝扰乱纸条，应留在本子里。【草稿，待审调】 */
  doubts: { slips: [
      { id: 'p1', doc: 'w2', text: { zh: '平常不管，为什么偏偏这天管？', en: 'He never minded before — why that day?' } },
      { id: 'p2', doc: 'w3', text: { zh: '门推不开，他为什么不查？', en: 'The door would not open — why didn’t he look into it?' } },
      { id: 'p3', doc: 'w4', face: true, text: { zh: '登上一等车的那两个人是谁？', en: 'Who were the two who boarded first class?' } },
      { id: 'p4', doc: 'w7', text: { zh: '夏拉站还在的扳手，谁拿走了？', en: 'The wrench was there at Sciara — who took it?' } },
      { id: 'p5', doc: null, text: { zh: '站长当时为什么不在站台？', en: 'Why was the stationmaster away from the platform?' } }
    ] },
  board: {
    cols: 8, rows: 4,
    fit: { cols: 10, rows: 6 },   // 与各卷同一密集网格定格子尺寸，跨关一致
    archives: [
      { col: 4, row: 4, entry: 'e1', order: 0, role: 'start', no: '①', tag: { zh: '第一份', en: 'No. 1' } },
      { col: 2, row: 3, entry: 'e2', order: 1, role: 'mid',   no: '②', tag: { zh: '第二份', en: 'No. 2' } },
      { col: 2, row: 2, entry: 'e3', order: 2, role: 'mid',   no: '③', tag: { zh: '第三份', en: 'No. 3' } },
      { col: 4, row: 2, entry: 'e4', order: 3, role: 'mid',   no: '④', tag: { zh: '第四份', en: 'No. 4' } },
      { col: 7, row: 3, entry: 'e5', order: 4, role: 'mid',   no: '⑤', tag: { zh: '第五份', en: 'No. 5' } },
      { col: 8, row: 4, entry: 'e6', order: 5, role: 'mid',   no: '⑥', tag: { zh: '第六份', en: 'No. 6' } },
      { col: 5, row: 4, entry: 'e7', order: 6, role: 'end',   no: '⑦', tag: { zh: '第七份', en: 'No. 7' } }
    ]
  },
  docs: [
    {
      id: 'w1', kind: 'transcript', tag: { zh: '录', en: 'Dep.' }, ck: 'INTERROGATORIO', title: { zh: '笔录三', en: 'Deposition III' }, cap: { zh: '司法警察处　一八九三年二月三日', en: 'Judicial Police — 3 Feb. 1893' }, seal: { zh: '问询', en: 'Inquiry' },
      qa: [
        { q: { zh: '夫人，您在哪里乘车？', en: 'Where did you board, madam?' }, a: { zh: '<em>特拉比亚</em>。', en: '<em>Trabia</em>.' } },
        { q: { zh: '乘坐几等车厢？', en: 'In which class?' }, a: { zh: '<em>一等</em>。', en: '<em>First</em>.' } },
        { q: { zh: '旅途中发生过不寻常的情况吗？', en: 'Did anything unusual happen on the journey?' }, a: { zh: '没有。', en: 'No.' } },
        { q: { zh: '您的6号包厢和出事的5号包厢只有一墙之隔……', en: 'Your compartment, No. 6, was next to No. 5, where the incident occurred…' }, a: { zh: '那包厢很安静。', en: 'That compartment was very quiet.' } },
        { q: { zh: '安静？', en: 'Quiet?' }, a: { zh: '对，一开始我走到 5 号包厢去了，但敲门没人应，推门也不动，直到检票员来，带我去了正确包厢。', en: 'Yes. I went to Compartment 5 by mistake. No one answered, and the door would not open. The inspector led me to the right compartment.' } }
      ]
    },
    {
      id: 'w2', kind: 'transcript', tag: { zh: '录', en: 'Dep.' }, ck: 'INTERROGATORIO', title: { zh: '笔录五', en: 'Deposition V' }, cap: { zh: '司法警察处　一八九三年二月三日', en: 'Judicial Police — 3 Feb. 1893' }, seal: { zh: '问询', en: 'Inquiry' },
      qa: [
        { q: { zh: '二月一日在 337 号列车上做什么？', en: 'What were you doing aboard Train 337 on 1 Feb.?' }, a: { zh: '……坐车。', en: '…Travelling.' } },
        { q: { zh: '哪节车厢？', en: 'Which carriage?' }, a: { zh: '三等车厢。', en: 'Third class.' } },
        { q: { zh: '有没有不寻常的情况？', en: 'Anything unusual?' }, a: { zh: '检票员很不寻常！他不让我去<em>车厢平台</em>，还没收我的免票凭证，还……', en: 'The ticket inspector acted strangely! He kept me off the <em>exterior platform</em>, took my free pass, and…' } },
        { q: { zh: '等下等下，慢慢说。平台是什么？', en: 'Wait, wait. Slow down. What do you mean by platform?' }, a: { zh: '平台在三等车厢头尾，是乘客上下车的地方。那天我去平台透气，看列车快要上桥，我就打算回座了，结果撞见检票员。', en: 'The platforms are at either end of the third-class carriage, where passengers board. I went out for some air. As we neared the bridge, I headed back and met the inspector.' } },
        { q: { zh: '照章办事，也说得通。', en: 'He may have just been following the rules.' }, a: { zh: '说不通啊，条例规定：列车行经<em>桥梁</em>等颠簸路段时，乘客不得无故停留于车厢平台。可那会在平路上！平常也不见他管……哦对，现在能把凭证还给我了吧？', en: 'That makes no sense. The platform is only off-limits on <em>bridges</em> or other rough sections. We were on level track! He never cared before… Now, may I have my pass back?' } }
      ]
    },
    {
      id: 'w3', kind: 'transcript', tag: { zh: '录', en: 'Dep.' }, ck: 'INTERROGATORIO', title: { zh: '笔录七', en: 'Deposition VII' }, cap: { zh: '司法警察处　一八九三年二月三日', en: 'Judicial Police — 3 Feb. 1893' }, seal: { zh: '问询', en: 'Inquiry' },
      qa: [
        { q: { zh: '检票时，有没有可疑人员引起你的注意？', en: 'While checking tickets, did anyone suspicious catch your attention?' }, a: { zh: '没什么特别的。', en: 'Nothing in particular.' } },
        { q: { zh: '特拉比亚站，<em>一名女士</em>走错到一等车 5 号包厢，却没能打开车门，记得吗？', en: 'At Trabia, <em>a woman</em> tried the wrong compartment—No. 5—but the door wouldn’t open. Remember?' }, a: { zh: '记得。', en: 'I do.' } },
        { q: { zh: '有没有检查？', en: 'Did you inspect it?' }, a: { zh: '没有，毕竟列车有年头了，卡住很正常。', en: 'No. The train is old; doors often stick.' } },
        { q: { zh: '据说你没收了一名乘客的免票凭证？', en: 'I hear you confiscated a passenger’s free pass?' }, a: { zh: '是的！因为他违反安全条例，在库雷里桥进入平台！', en: 'Yes! He broke safety rules by going onto the platform as we crossed Curreri Bridge!' } },
        { q: { zh: '可乘客说，当时火车仍在平路上。', en: 'But the passenger says the train was still on level track.' }, a: { zh: '他是想要回免费乘车资格！这小混球，我得告诉<em>老隆戈</em>，好好管教他儿子。', en: 'He just wants his free pass back! That little brat—I’ll tell <em>old Longo</em> to discipline his son.' } }
      ]
    },
    {
      id: 'w4', kind: 'transcript', tag: { zh: '录', en: 'Dep.' }, ck: 'INTERROGATORIO', title: { zh: '笔录一', en: 'Deposition I' }, cap: { zh: '司法警察处　一八九三年二月三日', en: 'Judicial Police — 3 Feb. 1893' }, seal: { zh: '问询', en: 'Inquiry' },
      qa: [
        { q: { zh: '职务？', en: 'Your position?' }, a: { zh: '特尔米尼站站长。', en: 'Stationmaster at Termini.' } },
        { q: { zh: '你的记事簿上写：<em>列车故障，延时。</em>故障具体指什么？', en: 'Your log says: <em>Train fault. Departure delayed.</em> What exactly was wrong?' }, a: { zh: '不太清楚。', en: 'I’m not quite sure.' } },
        { q: { zh: '当时不在现场？', en: 'You were not present at the time?' }, a: { zh: '嗯，那时我在给特拉比亚站长发电报，说明列车迟到情况。', en: 'No. I was sending the Trabia stationmaster a telegram about the delay.' } },
        { q: { zh: '站台上除了在检修的<em>制动员</em>还有其他人吗？', en: 'Was anyone else on the station platform besides <em>the brakeman</em>?' }, a: { zh: '有一个，不过他走开了。接着有<em>两名乘客登上一等车。</em>二、三等车没看到，我的角度只能看见车头部分。', en: 'One man, but he left. Then <em>two passengers boarded the first-class carriage.</em> I could not see the other carriages from where I stood.' } },
        { q: { zh: '那两人，看清模样了吗？', en: 'Did you make out their faces?' }, a: { zh: '天有点黑，看不太清。印象中有一个个子很高，壮实，另一个身形矮小。两人都穿斗篷，戴小炸弹。高个子的眼睛上好像有眼罩。', en: 'It was getting dark; I couldn’t see well. As I recall, one was very tall and solidly built, the other small. Both wore cloaks and bombette. The tall one seemed to have a patch over one eye.' } },
        { q: { zh: '那两名乘客是原本就在车上的还是后来的？', en: 'Were those two passengers already aboard, or did they come later?' }, a: { zh: '不确定。', en: 'I can’t say for certain.' } },
        { q: { zh: '有没有看到检票员检查他们的票？', en: 'Did you see the inspector check their tickets?' }, a: { zh: '那倒没有。', en: 'No, I did not.' } }
      ]
    },
    {
      id: 'w5', kind: 'transcript', tag: { zh: '录', en: 'Dep.' }, ck: 'INTERROGATORIO', title: { zh: '笔录二', en: 'Deposition II' }, cap: { zh: '司法警察处　一八九三年二月三日', en: 'Judicial Police — 3 Feb. 1893' }, seal: { zh: '问询', en: 'Inquiry' },
      qa: [
        { q: { zh: '列车哪里出了故障？', en: 'Which part of the train failed?' }, a: { zh: '<em>路易吉</em>说是制动部件。', en: '<em>Luigi</em> said it was the brake gear.' } },
        { q: { zh: '下车检视了吗？', en: 'Did you get down to inspect it?' }, a: { zh: '没有，交给司机处置了。', en: 'No. I left it to the driver.' } },
        { q: { zh: '你当时在做什么？', en: 'What were you doing at the time?' }, a: { zh: '帮<em>朱塞佩</em>检票，顺便维持一下秩序。', en: 'Helping <em>Giuseppe</em> check tickets and keep order.' } },
        { q: { zh: '还有其他情况反映吗？', en: 'Anything else to report?' }, a: { zh: '有一名乘客晕倒，详细情况我写进<em>车长行车报告</em>里了。', en: 'A passenger fainted. I recorded it in my <em>train report</em>.' } }
      ]
    },
    {
      id: 'w6', kind: 'transcript', tag: { zh: '录', en: 'Dep.' }, ck: 'INTERROGATORIO', title: { zh: '笔录四', en: 'Deposition IV' }, cap: { zh: '司法警察处　一八九三年二月三日', en: 'Judicial Police — 3 Feb. 1893' }, seal: { zh: '问询', en: 'Inquiry' },
      qa: [
        { q: { zh: '你随制动员下车后，做了什么？', en: 'After you got down with the brakeman, what did you do?' }, a: { zh: '一起检视了制动和联动部位。', en: 'We inspected the brake and coupling gear.' } },
        { q: { zh: '是否发现故障？', en: 'Did you find the fault?' }, a: { zh: '是的。', en: 'Yes.' } },
        { q: { zh: '什么故障需要 13 分钟排除？', en: 'What fault took thirteen minutes to repair?' }, a: { zh: '其实就松了一颗螺母，但<em>找扳手</em>多花了些时间。', en: 'Only a loose nut, but <em>finding a wrench</em> took time.' } },
        { q: { zh: '扳手放哪里了？', en: 'Where was the wrench kept?' }, a: { zh: '应该在工具箱的，但怎么都找不到，后来向车站机务段借了一个。', en: 'It was missing from the toolbox, so I borrowed one from the station depot.' } },
        { q: { zh: '工具箱是谁管理的？', en: 'Who was in charge of the toolbox?' }, a: { zh: '制动员。', en: 'The brakeman.' } },
        { q: { zh: '为什么不是制动员去找？', en: 'Why didn’t the brakeman fetch it himself?' }, a: { zh: '嗐，我不和<em>路易吉</em>论职务大小的。之前我家孩子出生，他送了瓶鳕鱼油乳剂，那可是难得的金贵东西。还有磨牙环，得亏它，我才能睡个好觉。', en: 'I don’t stand on rank with <em>Luigi</em>. When my child was born, he gave us cod-liver oil and a teething ring. Thanks to him, I finally slept well.' } }
      ]
    },
    {
      id: 'w7', kind: 'transcript', tag: { zh: '录', en: 'Dep.' }, ck: 'INTERROGATORIO', title: { zh: '笔录六', en: 'Deposition VI' }, cap: { zh: '司法警察处　一八九三年二月三日', en: 'Judicial Police — 3 Feb. 1893' }, seal: { zh: '问询', en: 'Inquiry' },
      qa: [
        { q: { zh: '你怎么发现故障的？', en: 'How did you discover the fault?' }, a: { zh: '列车减速进站时，制动部位有异常震动，还有响声。', en: 'The brakes vibrated and made a noise as the train slowed into the station.' } },
        { q: { zh: '有别人听到吗？', en: 'Did anyone else hear it?' }, a: { zh: '真响那么大声，全车人都没命做笔录了。', en: 'If it had been that loud, no one aboard would be here to testify.' } },
        { q: { zh: '故障具体是什么？', en: 'What exactly was the fault?' }, a: { zh: '制动连杆固定螺母松了。', en: 'The brake-rod retaining nut was loose.' } },
        { q: { zh: '旋紧一颗螺母需要十几分钟？', en: 'Thirteen minutes to tighten one nut?' }, a: { zh: '<em>伦蒂尼</em>没和你说吗？他<em>找扳手</em>找了很久。', en: 'Didn’t <em>Lentini</em> tell you? He spent a long time <em>searching for the wrench</em>.' } },
        { q: { zh: '据说工具箱是由你保管的？', en: 'The toolbox was in your care?' }, a: { zh: '工具箱确实由我保管，但它放在人人都知道的位置，而且为了方便大家使用，并没有上锁。', en: 'Yes, but everyone knew where it was, and it was left unlocked for common use.' } },
        { q: { zh: '最后一次清点是什么时候？', en: 'When was it last checked?' }, a: { zh: '夏拉站，当时扳手还在。', en: 'At Sciara — the wrench was still there then.' } }
      ]
    }
  ],
  /* 法官读完卷五的内心独白；末句后触发色差抖动头晕 → 退出镜后文档。 */
  interlude: {
    lines: [
      { zh: '卷四所附的售票记录显示，案发当天，特尔米尼站没有售出一等车票。', en: 'The ticket record in Vol. IV shows that Termini sold no first-class tickets that day.' },
      { zh: '然而站长证实，列车停靠期间，仍有两名乘客从这里登车。', en: 'Yet the stationmaster saw two passengers board during the stop.' },
      { zh: '他们登车的时候，正是列车因故障停驶的十三分钟。故障最先由制动员发现，但那枚松动的螺母究竟是意外，还是人为，仍然无法确定。', en: 'They boarded during the 13-minute repair stop. The brakeman found the fault, but whether the nut came loose by accident or was deliberately loosened remains unclear.' },
      { zh: '尸体是列车行经库雷里桥时，被凶手自车窗抛下的，尸体本身不会发出任何动静。但想要全程不被旁人察觉抛尸举动，依旧十分冒险。', en: 'The killers threw the body from a window as the train crossed Curreri Bridge. The body made no sound, but disposing of it unseen was still risky.' },
      { zh: '凶手需要替他们声东击西的人。', en: 'They needed someone to create a diversion.' },
      { zh: '检票员，值得怀疑。', en: 'The ticket inspector is suspicious.' }
    ]
  }
};

/* ---------- 注册到宗registry：第一宗《列车谋杀案》(已上架内容，顺序/行为保持原样) ----------
   原 `const VOLUMES = [...]` / `const ENDING = {...}` 改为登记进 window.MP_CASES[1]；
   激活哪一宗由 archive-cases.js 统一解析（默认第一宗 → VOLUMES/ENDING 与改造前完全一致）。
   卷四（命案勘查，本宗 VOLUMES 下标 3）为「铁路勘车沙盘」跨页场景 → sandboxVolIndex: 3。
   全局终局：五卷皆封缄后，由最后封缄的那一卷的眼神独白接出，随后眩晕 → 镜后文档(mirror.html)。 */
(function (w) {
  w.MP_CASES = w.MP_CASES || {};
  w.MP_CASES[1] = {
    id: 1,
    title: { zh: '列车谋杀案', en: 'The Train Murder' },
    caseBar: { zh: '列车谋杀案', en: 'The Train Murder' },
    volumes: [VOL_1, VOL_2, VOL_4, VOL_3, VOL_5],
    sandboxVolIndex: 3,
    /* 线人的第一封来信(用户 2026-12-25 给的全文):放在最开始——宗一卷一开头,跟文书一起由邮管送到,装在那只深色的筒里;读完拖到手记里贴好(扉页)。
       宗一各卷不写信、不回信,只有这一封。 */
    informantIntro: {
      to: '',
      body: '好久没联络。\n听说我们的大法官脑袋挨了一下？那请顺便忘记我吧，你交给我的事总是难如登天……\n咳咳，言归正传。我知道你正被软禁，但我有法子递送消息，就像这封信一样。\n不必忧心信件安全，我上面有人。\n再说了，你名义上是疗养呢，他们不敢随便搜你病房的。\n不过，最好将我的信妥善放置，摊在案头容易惹来不必要的麻烦。\n唉，没有危险的日子真是无趣，有需要求证的事，照旧发我便是。',
      sign: '——令人难以忘却的天才'
    },
    ending: { next: 2, href: 'archive.html?case=2', delay: 3200, passage: { no: 'I', step: 1 } },   // 宗一演完直接接宗二(用户 2026-11-30);镜后那页(mirror.html)不再经过,文件留着
    /* 宗末的格子戏(scripts/window-line.js;canon A25,用户 2026-12-16 重做):整扇窗上画着铁路,火车一处一处停,每一处把人物摆进对话框。
       pieces=人物(man,壁炉里烧出来的)和自己出现的东西(prop);picks=哪份笔录烧出哪个人;
       stops=一处一处:at 线上哪一处、loc 对话框的题头、set 布景、men 该摆谁(x=各人站的位置,百分比)、props 摆对以后自己出现的东西、acts 谁做什么动作、cap 说明文字(可以几段)、
       box 对话框左上角(玻璃 1590×610 的坐标)、auto=自己演不用摆、show=自己演时出场的、没有 set=只停一停、sky 开往这一处时天色变成什么;end=最后四句(stops=说的是哪几处)。 */
    windowPlay: {
      mode: 'line',
      vol: 4,
      sky: { time: 'dusk', weather: 'none' },
      ask: '从夏拉站到巴勒莫，这一路上谁站在哪儿？',
      intro: '事情的经过到底是怎样的？',   // 开场那一行(用户 2026-12-21 定稿;画上有什么改由悬停说)
      tip: '事情的经过到底是怎样的？',
      wrong: '没有还原。',
      docs: [
        { id: 'w4', no: '笔录一', who: '卡洛·迪莱蒂', role: '特尔米尼站站长' },
        { id: 'w5', no: '笔录二', who: '卡尔梅洛·格雷科', role: '337 次车长' },
        { id: 'w1', no: '笔录三', who: '朱塞平娜·布鲁诺', role: '一等车乘客' },
        { id: 'w6', no: '笔录四', who: '罗萨里奥·伦蒂尼', role: '司机' },
        { id: 'w2', no: '笔录五', who: '马里诺·隆戈', role: '三等车乘客' },
        { id: 'w7', no: '笔录六', who: '路易吉·卡鲁索', role: '337 次制动员' },
        { id: 'w3', no: '笔录七', who: '朱塞佩·卡罗洛', role: '337 次检票员' }
      ],
      pieces: {
        brak: { type: 'man', name: '制动员路易吉' }, insp: { type: 'man', name: '检票员朱塞佩' }, lent: { type: 'man', name: '司机伦蒂尼' },
        master: { type: 'man', name: '站长迪莱蒂' }, bruno: { type: 'man', name: '布鲁诺女士' }, longo: { type: 'man', name: '乘客隆戈' }, shadows: { type: 'man', name: '两名乘客' },
        body: { type: 'prop', name: '尸体' }, wrench: { type: 'prop', name: '扳手' }, nut: { type: 'prop', name: '松动的螺母' }
      },
      picks: [
        { doc: 'w7', at: 'head', find: '路易吉·卡鲁索', piece: 'brak' },
        { doc: 'w6', at: 'head', find: '罗萨里奥·伦蒂尼', piece: 'lent' },
        { doc: 'w4', at: 'head', find: '卡洛·迪莱蒂', piece: 'master' },
        { doc: 'w4', find: '两名乘客登上一等车', piece: 'shadows' },
        { doc: 'w1', at: 'head', find: '朱塞平娜·布鲁诺', piece: 'bruno' },
        { doc: 'w3', at: 'head', find: '朱塞佩·卡罗洛', piece: 'insp' },
        { doc: 'w2', at: 'head', find: '马里诺·隆戈', piece: 'longo' }
      ],
      stops: [
        { at: 'sciara', loc: '夏拉站　车上的工具箱', set: 'toolbox', men: ['brak'], x: [34], props: [['wrench', 66]], box: [1010, 40],
          cap: '在夏拉站清点的时候，扳手还在工具箱里。工具箱归制动员保管，平时并不上锁。' },
        { at: 'termini', loc: '特尔米尼站', set: 'platform', men: ['brak', 'lent', 'master', 'shadows'], x: [15, 38, 61, 85], props: [['nut', 26]], acts: { lent: 'leave', shadows: 'board' }, box: [1000, 20],
          cap: ['列车减速进特尔米尼站，制动员说他听见了异响，查出一颗松动的螺母。那声响只有他一个人听见。',
            '列车停在特尔米尼站。制动员路易吉留在车下检修，司机伦蒂尼去机务段借扳手，站长迪莱蒂在电报室里给特拉比亚站发报。就在这十三分钟里，有两个人登上了一等车。'] },
        { at: 'trabia', loc: '特拉比亚站　一等车 5 号包厢门口', set: 'door', men: ['bruno', 'insp'], x: [25, 78], acts: { insp: 'point' }, box: [740, 8, .8],
          cap: '布鲁诺女士走错到 5 号包厢，敲门没有人应，门也推不动。检票员把她领去了 6 号，没有查那扇门。' },
        { at: 'plain', loc: '上桥之前　三等车厢的平台', set: 'vestibule', men: ['longo', 'insp'], x: [40, 74], acts: { longo: 'away', insp: 'point' }, box: [190, 306],
          cap: '隆戈在平台上透气，列车还在平路上，检票员就把他赶回了车厢，还收走了他的免票凭证。' },
        { at: 'bridge', loc: '库雷里桥', set: 'bridge', auto: true, show: [['shadows', 32], ['body', 70]], acts: { body: 'fall' }, box: [650, 306], sky: { time: 'night' },
          cap: '列车驶过库雷里桥的时候，尸体从一等车的车窗被抛了下去。' },
        { at: 'altavilla', auto: true, wait: 2000 },
        { at: 'palermo', loc: '巴勒莫站　一等车 5 号包厢', set: 'blood', auto: true, show: [['insp', 86]], box: [60, 200],
          cap: '行至一等车厢五号包厢，检票员已站在门口；包厢内可见明显血迹，分布于座椅、门侧及窗框等处，却不见乘客。' }   // 照抄卷四《站务记事》
      ],
      end: [
        { stops: [0, 1], text: '异响只有制动员一个人听见，后来找不到的那把扳手也归他保管，列车就这样在特尔米尼多停了十三分钟。' },
        { stops: [1], text: '那两个人正是在这十三分钟里登上一等车的，而特尔米尼站当天并没有售出一等车票。' },
        { stops: [2, 3, 4], text: '检票员没有查那扇推不动的门，又在列车上桥之前把平台上的人赶回了车厢，所以抛尸的时候没有人看得见。' },
        { text: '动手的是后来上车的那两个人，可是替他们留出时间、支开旁人的，是车上的这两名乘务。' }
      ]
    }
  };
})(window);
