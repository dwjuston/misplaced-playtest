/* ===========================================================
   错置 / Misplaced — 第二宗《两名被告》多卷归档数据
   -----------------------------------------------------------
   与宗一同引擎、同数据协定：每一卷 = { meta, catalog, docs, correct, board }
   全 5 卷皆「网格一笔画」，无地图、无沙盘 → 本宗不触发跨页场景。
   棋盘几何复用宗一已验证布局，保证一笔画可解；fit 统一 {cols:10,rows:6}。
   本文件仅「注册」到 window.MP_CASES[2]，不声明 VOLUMES（由 archive-cases.js 统一解析激活宗）。
   叙事接续：宗一卷五末「检票员，值得怀疑」→ 本宗两名被告＝检票员朱塞佩·卡罗洛 + 制动员路易吉·卡鲁索。
   忠于文案《第二宗·两名被告》，内容不另增删。
   -----------------------------------------------------------
   【卷一·卷二已按《第二宗 卷一卷二 文书正文 完整版·最新修订》重建（按被告分卷）】
   称呼约定（源稿）：正文一律「路易吉／朱塞佩」，全名仅用于抬头·正式登记·署名。
   日期沿用本宗既有汉字体例（一八九二…），表内数字保留阿拉伯数字（与卷三家庭账页一致）。
   两张值班表「检票员」栏存在有意差异（8/12、9/9），为推理线索，勿自行统一。
   =========================================================== */

/* ===========================================================
   卷一　线索征集 —— 3×2 六格　六必达（①→⑥ 依序）  全件可归档·无弃置
   命案初期（一八九三年二月）的报案与协查：五号包厢的发现 → 警方线索征集 → 陆续送来的线索 → 问询两名乘务员。
   必达 (列,行)：①(1,1) ②(2,1) ③(3,1) ④(3,2) ⑤(2,2) ⑥(1,2)；满格无过路。
   一笔贯通：(1,1)①→(2,1)②→(3,1)③→(3,2)④→(2,2)⑤→(1,2)⑥
   六份归档：包厢报告·线索征集·医馆报案·乘务问询·刀具陈述·目击来函。无背景弃置件。
   忠于《征集 337 次列车命案线索》等六份源稿，内容不另增删；日期转汉字体例，337／编号留阿拉伯。
   =========================================================== */
const VOL2_1 = {
  /* 给线人的信(用户 2026-11-30:宗二不能只收不发)。疑点贴对之后写,词从文书上划线处拖;回信下一卷开头到。
     回信只作印证,不附件、不进事件簿,卷内推理不靠它。 */
  ask: {
    cloze: {
      title: '致 我的朋友，',
      sub: '把文书上划线的词拖进空里',
      report: [
        '这一卷有两处要问你。',
        '一、二月一日晚，橄榄油商人{1}在阿尔塔维拉看见{2}进了一处农舍，出来时都换了衣裳。这处农舍是谁的？',
        '二、一八九二年十月，特尔米尼的医馆收过一张兑不出的{3}，来求医的三个人里有两个穿着{4}。那两年这一带有没有人在使假钞？'
      ],
      sign: '—— 莱昂',
      blanks: { 1: { type: 'text', ans: '尼科洛·米达佐' }, 2: { type: 'text', ans: '菲利佩洛、丰塔纳' }, 3: { type: 'text', ans: '一百里拉纸币' }, 4: { type: 'text', ans: '铁路制服' } },
      doneToast: '信封好了，装进了那只深色的筒。'
    },
    terms: { d6: ['尼科洛·米达佐', '菲利佩洛、丰塔纳', '橄榄油生意'], d3: ['一百里拉纸币', '铁路制服', '彼得罗·曼奇尼'], d4: ['路易吉·卡鲁索'] },
    reply: { to: '莱昂台鉴，', body: '一、农舍我托人去问了。屋主常年不在，平日是谁在用，镇上的人都推说不清楚，我再想想办法。\n二、有。那两年沿线几个镇子都收到过兑不出的一百里拉，铺子吃了亏多半不声张。', sign: '—— 你的朋友' },
    attaches: []
  },
  meta: {
    name: { zh: '卷宗一', en: 'Volume I' }, bundleLabel: { zh: '卷宗一', en: 'Vol. I' }, fascicolo: 'FASCICOLO I',
    boardTag: { zh: '依序一笔贯通（①→⑦）', en: 'One stroke, in order (①→⑦)' },
    eyeBase: 'assets/judge-eye-open.png', eyeOpen: 'assets/eye1.png',
    openToast: { zh: '七份文书，皆可归档。', en: 'Seven papers — all to be filed.' },
    waitToast: ''
  },
  catalog: {
    volume: { zh: '卷一　线索征集', en: 'Vol. I — The Call for Leads' },
    entries: [
      { id: 'e1', no: '一', title: { zh: '包厢报告', en: 'The Compartment Report' }, note: { zh: '站务员报告　五号包厢的血迹', en: 'A stationman’s report — blood in compartment five' } },
      { id: 'e2', no: '二', title: { zh: '线索征集', en: 'The Call for Leads' }, note: { zh: '警察局征集 337 次列车命案线索', en: 'Police call for leads on the 337 train murder' } },
      { id: 'e3', no: '三', title: { zh: '乘务之嫌', en: 'Railwaymen under Suspicion' }, note: { zh: '特尔米尼　三名男子求医·可疑纸币', en: 'Termini — three men, a knife wound, a suspect note' } },
      { id: 'e4', no: '四', title: { zh: '乘务自述', en: 'The Crew’s Own Account' }, note: { zh: '警方初步问询路易吉与朱塞佩', en: 'Police first questioning of Luigi and Giuseppe' } },
      { id: 'e5', no: '五', title: { zh: '刀具陈述', en: 'The Knife Statement' }, note: { zh: '乘务员谈路易吉的随身折叠刀', en: 'A guard on Caruso’s folding knife' } },
      { id: 'e6', no: '六', title: { zh: '目击来函', en: 'The Eyewitness Letter' }, note: { zh: '阿尔塔维拉　两名男子夜入农舍', en: 'Altavilla — two men to a farmhouse by night' } },
      { id: 'e7', no: '七', title: { zh: '旅店来函', en: 'The Innkeeper’s Letter' }, note: { zh: '阿尔塔维拉　夜里歇脚的生客', en: 'Altavilla — a stranger who stopped by night' } }
    ]
  },
  correct: { d1: 'e1', d2: 'e2', d3: 'e3', d4: 'e4', d5: 'e5', d6: 'e6', d7: 'e7' },
  /* desk2·疑点阶段（法官本子里的纸条）：doc＝这条疑点该贴的文书；doc 为空＝扰乱纸条，应留在本子里。【草稿，待审调】 */
  doubts: { slips: [
      { id: 'p1', doc: 'd1', text: { zh: '检票员为什么笃定说出“死人了”，而不是“出事了”？', en: 'Why was the inspector so sure it was “a death”, and not just “something wrong”?' } },
      { id: 'p2', doc: 'd3', text: { zh: '刀伤、假钞，或和假钞团伙有关。', en: 'A knife wound, a forged note — perhaps tied to a forgers’ ring.' } },
      { id: 'p3', doc: 'd4', text: { zh: '同在一趟车上，真的不熟？', en: 'Same train, same crew — and truly strangers?' } },
      { id: 'p6', doc: 'd5', text: { zh: '会不会也是杀害诺塔的凶器？', en: 'Could it also be the blade that killed Notarbartolo?' } },
      { id: 'p4', doc: 'd6', text: { zh: '换了衣裳？等等看农舍后续的调查。', en: 'A change of clothes? Wait for what the farmhouse search turns up.' } },
      { id: 'p7', doc: 'd7', text: { zh: '惯用手也是特征之一。', en: '' } },
      { id: 'p5', doc: null, text: { zh: '来找家人的两位女眷是谁？', en: 'Who were the two women looking for their relative?' } }
    ] },
  board: {
    cols: 4, rows: 2,
    fit: { cols: 10, rows: 6 },
    archives: [
      { col: 1, row: 1, entry: 'e1', order: 0, role: 'start', no: '①', tag: { zh: '第一份', en: 'No. 1' } },
      { col: 2, row: 1, entry: 'e2', order: 1, role: 'mid',   no: '②', tag: { zh: '第二份', en: 'No. 2' } },
      { col: 3, row: 1, entry: 'e3', order: 2, role: 'mid',   no: '③', tag: { zh: '第三份', en: 'No. 3' } },
      { col: 4, row: 1, entry: 'e4', order: 3, role: 'mid',   no: '④', tag: { zh: '第四份', en: 'No. 4' } },
      { col: 4, row: 2, entry: 'e5', order: 4, role: 'mid',   no: '⑤', tag: { zh: '第五份', en: 'No. 5' } },
      { col: 3, row: 2, entry: 'e6', order: 5, role: 'mid',   no: '⑥', tag: { zh: '第六份', en: 'No. 6' } },
      { col: 2, row: 2, entry: 'e7', order: 6, role: 'end',   no: '⑦', tag: { zh: '第七份', en: 'No. 7' } }
    ]
  },
  docs: [
    {
      id: 'd1', kind: 'letter', tag: { zh: '报', en: 'Rpt.' }, ck: 'RAPPORTO', title: { zh: '站务员报告·五号包厢异常', en: '' }, cell: { zh: '五号包厢的血迹现场', en: '' },
      cap: { zh: '一八九三年二月三日', en: '' }, kicker: { zh: '致巴勒莫皇家警察局，', en: '' }, seal: { zh: '报告', en: '' },
      paras: [
        { zh: '本人是巴勒莫中央车站站务员，现将二月一日晚 337 次列车到站后发现异常情况的经过报告如下。', en: '' },
        { zh: '当晚九点，337 次列车抵达本站后，两位女眷向我求助，称家中亲属本应乘坐该次列车抵达巴勒莫，等候多时仍未见下车，请我协助寻找。', en: '' },
        { zh: '我随即登车查看，沿一等车厢逐间寻找。走到五号包厢附近时，看见检票员朱塞佩·卡罗洛站在敞开的包厢门口，脸色发白，一只手扶着门框。', en: '' },
        { zh: '见我过来，他急忙喊道：“死人了！”', en: '' },
        { zh: '我立即进入包厢查看，只见座椅与地板上有大片血迹，却不见乘客。行李架上横着一支卡宾枪，枪膛是空的，子弹另装在旁边的皮袋里。随即下车通知站长，并请人看守该节车厢，不许无关人员靠近。', en: '' },
        { zh: '以上所述均为本人亲历。', en: '' }
      ],
      sign: { zh: '报告人：巴勒莫中央车站站务员', en: '' }
    },
    {
      id: 'd2', kind: 'letter', tag: { zh: '告', en: 'Not.' }, ck: 'AVVISO', title: { zh: '线索征集', en: '' }, cell: { zh: '警方征集命案线索的通告', en: '' },
      cap: { zh: '一八九三年二月五日', en: '' }, kicker: { zh: '协查通告', en: '' }, seal: { zh: '通告', en: '' },
      paras: [
        { zh: '本月一日，337 次列车乘客埃马努埃莱·诺塔巴尔托洛在列车行经特尔米尼伊梅雷塞至特拉比亚一带时遇害。凶手身份尚未查明。', en: '' },
        { zh: '为追查涉案人员，现请铁路沿线各警务机关协助张贴本通告，并请当地居民留意下列情况：', en: '' },
        { zh: '一、二月一日乘坐 337 次列车，或在沿线车站及附近道路见过行踪可疑人员者。', en: '' },
        { zh: '二、案发当日见过陌生人结伴出行、匆忙离开车站，或携带沾血衣物及可疑包裹者。', en: '' },
        { zh: '三、近期曾接触身份不明、行迹可疑之人，或知悉其涉及持械争执、异常财物往来等情事者。', en: '' },
        { zh: '凡知悉上述情况者，请向就近警务机关说明，尽可能交代所见日期、地点、人员特征及事情经过。未经核实的传闻不得作为事实呈报。', en: '' }
      ],
      sign: { zh: '巴勒莫皇家警察局　局长办公室', en: '' }
    },
    {
      id: 'd3', kind: 'register', tag: { zh: '报', en: 'Dep.' }, ck: 'DENUNCIA', title: { zh: '可疑事件报告', en: '' }, cell: { zh: '特尔米尼医馆的报案登记', en: '' },
      sub: { zh: '特尔米尼伊梅雷塞　报告人：彼得罗·曼奇尼，医馆负责人', en: '' },
      cap: { zh: '一八九三年二月七日', en: '' }, seal: { zh: '报案', en: '' },
      lines: [
        { main: { zh: '情由', en: '' }, note: { zh: '去年十月二十一日晚，曾有三名形迹可疑的男子前来求医，其中一人受有刀伤，另外两名穿铁路制服，三人均拒绝报警，其中一名铁路职员曾冲洗刀具。', en: '' } },
        { main: { zh: '另述', en: '' }, note: { zh: '临走时，三人以一张一百里拉纸币作为诊费。事后发现该纸币无法兑换，疑系伪造。', en: '' } },
        { main: { zh: '呈报', en: '' }, note: { zh: '现将上述情况呈报，并愿将纸币交由警方核验。', en: '' } },
        { main: { zh: '报告人', en: '' }, note: { zh: '彼得罗·曼奇尼　签署', en: '' } }
      ]
    },
    {
      id: 'd4', kind: 'letter', tag: { zh: '询', en: 'Int.' }, ck: 'RAPPORTO', title: { zh: '嫌疑人笔录', en: '' }, cell: { zh: '警方正式问询两名乘务员', en: '' },
      cap: { zh: '一八九三年二月六日', en: '' }, kicker: { zh: '正式问询报告', en: '' }, seal: { zh: '报告', en: '' },
      paras: [
        { zh: '就 337 次列车乘客诺塔巴尔托洛遇害一案，本局分别问询了当日值勤的制动员路易吉·卡鲁索及检票员朱塞佩·卡罗洛，现将二人陈述整理如下。', en: '' },
        { zh: '一、制动员路易吉·卡鲁索', en: '' },
        { zh: '路易吉称，案发当日一直按规定履行制动员职责。列车途中曾发生制动故障，他忙于检查及协助处理，未曾留意一等车厢内的情况。', en: '' },
        { zh: '对于死者诺塔巴尔托洛，路易吉表示只知道此人曾任巴勒莫市长，与其素不相识，也从未有过私人往来。', en: '' },
        { zh: '问及检票员朱塞佩，路易吉称双方仅是工作上的同事，平日并无私交，案发期间也不清楚对方的具体去向。', en: '' },
        { zh: '二、检票员朱塞佩·卡罗洛', en: '' },
        { zh: '朱塞佩称，案发途中一直负责查验车票，未曾见到有人袭击诺塔巴尔托洛。', en: '' },
        { zh: '对于有人反映他曾阻拦其他乘客靠近五号包厢一事，朱塞佩解释，当时该车厢已有乘客，他只是要求旁人不要随意打扰。', en: '' },
        { zh: '至于路易吉，朱塞佩表示，虽然两人同在铁路供职，但各有职责，平时很少打交道，对其私人生活及案发时的行动均不知情。', en: '' },
        { zh: '三、处理意见', en: '' },
        { zh: '二人均否认参与谋杀，亦称未曾目睹行凶经过。', en: '' },
        { zh: '此说法尚待进一步核实。', en: '' }
      ],
      sign: { zh: '巴勒莫皇家警察局　刑事调查处', en: '' }
    },
    {
      id: 'd5', kind: 'letter', tag: { zh: '陈', en: 'Stmt.' }, ck: 'DICHIARAZIONE', title: { zh: '乘务员书面陈述', en: '' }, cell: { zh: '制动员随身折叠刀的陈述', en: '' },
      cap: { zh: '一八九三年二月七日', en: '' }, kicker: { zh: '致巴勒莫皇家警察局，', en: '' }, seal: { zh: '陈述', en: '' },
      paras: [
        { zh: '陈述人：337 次列车铁路职员', en: '' },
        { zh: '我与路易吉·卡鲁索共事多年，知道他随身带着一把折叠刀，深色木柄，两端包有黄铜。', en: '' },
        { zh: '他平时用那把刀削水果、割绳子，有时也用来拆包裹。刀刃磨得很锋利，刀柄也擦得干净。', en: '' },
        { zh: '他很宝贝这把刀，别人想借，他一般不肯。我有一次拿来削苹果，还没削完，他就催着我还给他。', en: '' },
        { zh: '至于今年二月一日，他是否将刀带上列车，我没有留意。', en: '' },
        { zh: '以上均为本人亲眼所见。', en: '' }
      ],
      sign: { zh: '陈述人：签署', en: '' }
    },
    {
      id: 'd6', kind: 'letter', tag: { zh: '函', en: 'Ltr.' }, ck: 'LETTERA', title: { zh: '橄榄油商来函', en: '' }, cell: { zh: '阿尔塔维拉夜入农舍的目击', en: '' },
      cap: { zh: '一八九三年二月八日', en: '' }, kicker: { zh: '致巴勒莫皇家警察局，', en: '' }, seal: { zh: '来函', en: '' },
      paras: [
        { zh: '本人尼科洛·米达佐，在阿尔塔维拉经营橄榄油生意。', en: '' },
        { zh: '二月一日晚，我正在镇外的仓房清点货物，见菲利佩洛、丰塔纳沿小路走向附近的一处农舍。', en: '' },
        { zh: '我过去与他们做过生意，因此认得。', en: '' },
        { zh: '约莫过了半个钟头，两人从农舍出来。我注意到他们原本的穿着已经更换，穿的是工人那种短外套，都戴着科波拉。他们随后沿大路离开。', en: '' },
        { zh: '当时我并未多想。近日看到贵局征集列车命案线索的通告，才记起当晚的事情。我不知道他们为何深夜前往那处农舍，但若贵局认为有必要，本人愿意指认房屋的位置。', en: '' }
      ],
      sign: { zh: '尼科洛·米达佐　橄榄油商人', en: '' }
    },
    {
      id: 'd7', kind: 'letter', tag: { zh: '函', en: 'Ltr.' }, ck: 'LETTERA', title: { zh: '旅店伙计来函', en: '' }, cell: { zh: '阿尔塔维拉夜里歇脚的生客', en: '' },
      cap: { zh: '一八九三年二月九日', en: '' }, kicker: { zh: '致巴勒莫皇家警察局，', en: '' }, seal: { zh: '来函', en: '' },
      paras: [
        { zh: '小人的姑妈在阿尔塔维拉的大路边开一家小旅店。', en: '' },
        { zh: '二月一日夜里十点前后，有个生客进店，没有随身行李，只说歇一会儿，没有要房间。', en: '' },
        { zh: '这人个子很高，看着四十上下，剃着寸头，眼皮上有颗黑痣。腮骨突出，络腮胡短短的贴着面皮。', en: '' },
        { zh: '他等的人一直不来，我问他要不要住店，他摆摆手。我拿来面包，他也不吃，只问有酒吗？噢！他喝酒用的是左手，掏钱也是，应该是个左撇子。接他走的人我没记住，礼帽挡住了脸。', en: '' },
        { zh: '近日看到贵局的通告，想起这件事，特此写来。另外，小人自认擅长推理，贵局若有用得着的地方，小人愿意义务效劳。', en: '' }
      ],
      sign: { zh: '阿尔塔维拉　旅店伙计：签署', en: '' }
    }
  ],
  interlude: {
    lines: [
      { zh: '五号包厢一地血，乘客却不见了。警方张榜，线索陆续送来。', en: 'Blood across compartment five — and the passenger gone. The notice goes up, and the leads come in.' },
      { zh: '一把折叠刀，一张兑不出的假钞，半道上换下的外套——先都记下。', en: 'A folding knife, a note that won’t cash, a coat changed on the road — I shall note them all.' }
    ]
  }
};

/* ===========================================================
   卷二　路易吉 —— 4×2 八格　六必达（①→⑥ 依序）+ 两件弃置
   必达 (列,行)：①(1,1) ②(2,1) ③(4,1) ④(4,2) ⑤(3,2) ⑥(1,2)
   一笔贯通：(1,1)①→(2,1)②→(3,1)→(4,1)③→(4,2)④→(3,2)⑤→(2,2)→(1,2)⑥
   六份归档：请柬·便条·值班·烧伤·拒信·假钞；萨父家书、伦蒂尼谢笺、维拉巴特剪报＝背景弃置。
   =========================================================== */
const VOL2_2 = {
  /* 给线人的信(用户 2026-11-30:宗二不能只收不发)。疑点贴对之后写,词从文书上划线处拖;回信下一卷开头到。
     回信只作印证,不附件、不进事件簿,卷内推理不靠它。 */
  ask: {
    cloze: {
      title: '致 我的朋友，',
      sub: '把文书上划线的词拖进空里',
      report: [
        '这一卷有一处要问你。',
        '路易吉的钱夹里有一张伪造的{1}。他父亲在维拉巴特开酒馆，他进铁路之前跟的是哪些人？'
      ],
      sign: '—— 莱昂',
      blanks: { 1: { type: 'text', ans: '一百里拉纸币' } },
      doneToast: '信封好了，装进了那只深色的筒。'
    },
    terms: { d1: ['蒙塔尼奥拉庄园', '维拉巴特圣堂'], d2: ['水塔背后', '下午六点', '格纹围巾'], d4: ['十月二十一日', '安杰洛·里佐'], d7: ['一百里拉纸币'] },
    reply: { to: '莱昂台鉴，', body: '他父亲的酒馆在维拉巴特开了二十多年，来往的人很杂。路易吉年轻时跟过镇上的一伙人，是哪一伙，知道的人不肯讲。', sign: '—— 你的朋友' },
    attaches: []
  },
  meta: {
    name: { zh: '卷宗二', en: 'Volume II' }, bundleLabel: { zh: '卷宗二', en: 'Vol. II' }, fascicolo: 'FASCICOLO II',
    boardTag: { zh: '依序一笔贯通（①→⑥）', en: 'One stroke, in order (①→⑥)' },
    eyeBase: 'assets/judge-eye-open.png', eyeOpen: 'assets/eye3.png',
    openToast: { zh: '九份。六件归档，三件弃置。', en: 'Nine papers. Six to file, three to discard.' },
    waitToast: ''
  },
  catalog: {
    volume: { zh: '卷二　路易吉', en: 'Vol. II — Luigi' },
    entries: [
      { id: 'e1', no: '一', title: { zh: '婚礼请柬', en: 'Wedding Invitation' }, note: { zh: '马焦雷家　十月二十一日维拉巴特婚礼', en: 'The Maggiore wedding — Villabate, 21 October' } },
      { id: 'e2', no: '二', title: { zh: '约见便条', en: 'The Meeting Note' }, note: { zh: '同日傍晚六点　落款 A. M.', en: 'Six o’clock that same dusk — signed A. M.' } },
      { id: 'e3', no: '三', title: { zh: '路易吉出勤记录', en: 'Luigi’s Attendance' }, note: { zh: '八月至十月班次　路易吉持有的一份', en: 'Aug.–Oct. shifts — Luigi’s copy' } },
      { id: 'e4', no: '四', title: { zh: '烧伤', en: 'The Burn' }, note: { zh: '收缴的烧伤药膏　来历不明的旧伤', en: 'Seized burn ointment — an unexplained old wound' } },
      { id: 'e5', no: '五', title: { zh: '辞伙信', en: 'Quitting the Partnership' }, note: { zh: '朱塞佩回绝那件事，请路易吉另寻他人', en: 'Giuseppe refuses the task and bids Luigi find another' } },
      { id: 'e6', no: '六', title: { zh: '一百里拉假钞', en: 'The Forged 100-Lira Note' }, note: { zh: '钱夹里搜出，鉴定为伪钞', en: 'Found in his purse — judged counterfeit' } }
    ]
  },
  correct: { d1: 'e1', d2: 'e2', d3: 'reject', d4: 'e3', d5: 'e4', d6: 'e5', d7: 'e6', d8: 'reject', d9: 'reject' },
  /* desk2·疑点阶段（法官本子里的纸条）：doc＝这条疑点该贴的文书；doc 为空＝扰乱纸条，应留在本子里。【草稿，待审调】 */
  doubts: { slips: [
      { id: 'p1', doc: 'd2', text: { zh: 'A. M. 是谁？', en: 'Who is A. M.?' } },
      { id: 'p2', doc: 'd5', text: { zh: '这烧伤是怎么来的？', en: 'How did he come by that burn?' } },
      { id: 'p3', doc: 'd6', text: { zh: '“那件事”，是什么事？', en: '“That business” — what business?' } },
      { id: 'p4', doc: 'd7', text: { zh: '假钞是从谁手里来的？', en: 'From whose hand did the forged note come?' } },
      { id: 'p5', doc: null, text: { zh: '以前帮他做过些什么？', en: 'What had he done for him before?' } }
    ] },
  board: {
    cols: 4, rows: 2,
    fit: { cols: 10, rows: 6 },
    archives: [
      { col: 1, row: 1, entry: 'e1', order: 0, role: 'start', no: '①', tag: { zh: '第一份', en: 'No. 1' } },
      { col: 2, row: 1, entry: 'e2', order: 1, role: 'mid',   no: '②', tag: { zh: '第二份', en: 'No. 2' } },
      { col: 4, row: 1, entry: 'e3', order: 2, role: 'mid',   no: '③', tag: { zh: '第三份', en: 'No. 3' } },
      { col: 4, row: 2, entry: 'e4', order: 3, role: 'mid',   no: '④', tag: { zh: '第四份', en: 'No. 4' } },
      { col: 3, row: 2, entry: 'e5', order: 4, role: 'mid',   no: '⑤', tag: { zh: '第五份', en: 'No. 5' } },
      { col: 1, row: 2, entry: 'e6', order: 5, role: 'end',   no: '⑥', tag: { zh: '第六份', en: 'No. 6' } }
    ]
  },
  docs: [
    {
      id: 'd1', kind: 'letter', tag: { zh: '帖', en: 'Inv.' }, ck: 'INVITO', title: { zh: '马焦雷家婚礼请柬', en: '' }, cell: { zh: '维拉巴特的婚宴邀请', en: '' },
      kicker: { zh: '路易吉收', en: '' }, seal: { zh: '喜', en: '' },
      paras: [
        { zh: '谨订于一八九二年十月二十一日，为小儿安东尼奥·马焦雷与阿加塔·兰达佐举行婚礼。', en: '' },
        { zh: '婚礼于上午十时在维拉巴特圣堂举行，礼成后移步蒙塔尼奥拉庄园设宴。', en: '' }
      ],
      sign: { zh: '马焦雷家敬邀', en: '' }
    },
    {
      id: 'd2', kind: 'note', tag: { zh: '约', en: 'Note' }, ck: 'BIGLIETTO', title: { zh: '约见便条', en: '' }, cell: { zh: '约定碰面的暗记', en: '' }, kicker: { zh: '路易吉收', en: '' }, seal: { zh: '便条', en: '' },
      paras: [
        { zh: '十月二十一日，下午六点，水塔背后。', en: '' },
        { zh: '来人带格纹围巾，佩圣母像胸针。', en: '' }
      ],
      sign: { zh: 'A. M.', en: '' }
    },
    {
      id: 'd3', kind: 'letter', tag: { zh: '家', en: 'Ltr.' }, ck: 'LETTERA', title: { zh: '萨尔瓦托雷致路易吉的家书', en: '' }, cell: { zh: '父亲的叮嘱家书', en: '' },
      cap: { zh: '维拉巴特，一八九二年九月二十七日', en: '' }, kicker: { zh: '儿子，', en: '' }, seal: { zh: '父', en: '' },
      paras: [
        { zh: '好一阵子没收到你的信了。', en: '' },
        { zh: '没什么大事，酒馆还是老样子。你在铁路上有份正经差事，就好好干，别再跟以前那些人混在一起。', en: '' },
        { zh: '说起来，当初我托人送你进铁路，你死活不肯，觉得不能出人头地，我怎么劝都不听。后来你离家一趟，倒愿意去了，但手上添了伤。我一直纳闷那伤是怎么回事，不过你也不愿意说吧。', en: '' },
        { zh: '那伤口一到换季就发痒，我给你寄了药膏。天快冷了，记得涂，别不当回事。', en: '' },
        { zh: '想家了就回来。', en: '' }
      ],
      sign: { zh: '你父亲　萨尔瓦托雷', en: '' }
    },
    {
      id: 'd4', kind: 'register', tag: { zh: '勤', en: 'Att.' }, ck: 'TURNI', title: { zh: '337次列车轮班排定表', en: '' }, cell: { zh: '路易吉持有的班次表', en: '' },
      sub: { zh: '巴勒莫—特尔米尼铁路乘务处　车长 卡尔梅洛·格雷科', en: '' },
      cap: { zh: '一八九二年八月至十月（摘录）', en: '' }, seal: { zh: '值班', en: '' },
      lines: [
        { main: { zh: '日期', en: '' }, note: { zh: '检票员　／　制动员', en: '' } },
        { main: { zh: '八月十二日', en: '' }, note: { zh: '彼得罗·法尔科　／　路易吉', en: '' } },
        { main: { zh: '八月二十六日', en: '' }, note: { zh: '朱塞佩　／　路易吉', en: '' } },
        { main: { zh: '九月九日', en: '' }, note: { zh: '乔治·巴罗内　／　路易吉', en: '' } },
        { main: { zh: '九月二十三日', en: '' }, note: { zh: '朱塞佩　／　路易吉', en: '' } },
        { main: { zh: '十月二十一日', en: '' }, note: { zh: '乔治·巴罗内（代班）　／　安杰洛·里佐（代班）', en: '' } },
        { main: { zh: '附注', en: '' }, note: { zh: '十月二十一日路易吉请假，由候补制动员安杰洛·里佐代值；朱塞佩轮休，由乔治·巴罗内代值。', en: '' } }
      ],
      sign: { zh: '乘务主管签署　铁路乘务处印', en: '' }
    },
    {
      id: 'd5', kind: 'register', xh: 'salve', tag: { zh: '证', en: 'Evi.' }, ck: 'FOTO', title: { zh: '扣押物品图示', en: '' }, headKey: '收缴物品照片·烧伤药膏', cell: { zh: '扣押的外用药膏', en: '' },
      cap: { zh: '巴勒莫警察局｜一八九三年二月｜扣押物品摄影存档', en: '' }, seal: { zh: '证物', en: '' },
      lines: [
        { main: { zh: '物品', en: '' }, note: { zh: '外用药膏一盒。', en: '' } },
        { main: { zh: '外观', en: '' }, note: { zh: '圆形锡盒，盒盖印有药品商标及“烧伤、烫伤外用”字样。盒身边缘磨损，内有少量剩余膏剂。', en: '' } },
        { main: { zh: '扣押来源', en: '' }, note: { zh: '路易吉住所。', en: '' } },
        { main: { zh: '照片编号', en: '' }, note: { zh: 'L-05', en: '' } }
      ]
    },
    {
      id: 'd6', kind: 'letter', tag: { zh: '拒', en: 'Ltr.' }, ck: 'LETTERA', title: { zh: '朱塞佩致路易吉的信', en: '' }, cell: { zh: '回绝那件事的信', en: '' },
      cap: { zh: '一八九三年一月十三日', en: '' }, kicker: { zh: '致路易吉，', en: '' }, seal: { zh: '朱塞佩', en: '' },
      paras: [
        { zh: '你说的那件事，我想来想去，还是不能答应。', en: '' },
        { zh: '之前帮你做的那些，我可从来没推三阻四过。可这回不一样。你知道我家是什么情况，老人要照顾，孩子还那么小。真出了什么事，我一家子怎么办？', en: '' },
        { zh: '你另外找人吧。我是真的干不了。', en: '' },
        { zh: '以前的事我不会乱说，也请你别再来为难我。', en: '' }
      ],
      sign: { zh: '朱塞佩', en: '' }
    },
    {
      id: 'd7', kind: 'register', xh: 'note', tag: { zh: '证', en: 'Evi.' }, ck: 'FOTO', title: { zh: '扣押物品图示', en: '' }, headKey: '收缴物品照片·一百里拉纸币', cell: { zh: '扣押的伪造纸币', en: '' },
      cap: { zh: '巴勒莫警察局｜一八九三年二月｜扣押物品摄影及鉴定记录', en: '' }, seal: { zh: '证物', en: '' },
      lines: [
        { main: { zh: '物品', en: '' }, note: { zh: '面额一百里拉纸币一张。', en: '' } },
        { main: { zh: '扣押来源', en: '' }, note: { zh: '路易吉随身钱夹。', en: '' } },
        { brk: true },
        { main: { zh: '鉴定结果', en: '' }, note: { zh: '纸张质地、印刷线条及票面细部与同类真券不符，认定为伪造纸币。', en: '' } },
        { main: { zh: '附', en: '' }, note: { zh: '票面号码及特征已另行登记，供后续核查。', en: '' } },
        { main: { zh: '照片编号', en: '' }, note: { zh: 'L-07', en: '' } }
      ]
    },
    {
      id: 'd8', kind: 'letter', tag: { zh: '笺', en: 'Note' }, ck: 'LETTERA', title: { zh: '伦蒂尼致路易吉的谢笺', en: '' }, cell: { zh: '司机伦蒂尼的致谢便签', en: '' },
      cap: { zh: '一八九二年十月二十一日', en: '' }, kicker: { zh: '致路易吉，', en: '' }, seal: { zh: '伦蒂尼', en: '' },
      paras: [
        { zh: '谢谢你送的鳕鱼肝油和磨牙环！医师说鳕鱼肝油能预防佝偻病，亏你想的周到，我们这些当父母的，懂得还没你多。磨牙环先收起来了，孩子暂时用不到。', en: '' },
        { zh: '认识这么久，还没请你到家里吃过饭。班组里的人都夸我的肉酱意面，你也该来尝尝。今天登门是想邀你去我家的，偏偏没碰着。', en: '' },
        { zh: '换班时，我看见你了，还纳闷你不是请假了吗，怎么又到站上来了，可惜没能叫住。', en: '' },
        { zh: '先留张便签。有空来家里坐坐！', en: '' }
      ],
      sign: { zh: '伦蒂尼', en: '' }
    },
    {
      id: 'd9', kind: 'news', tag: { zh: '剪', en: 'Clip' }, ck: 'CRONACA', title: { zh: '维拉巴特的帮派争斗', en: '' }, cell: { zh: '维拉巴特两伙人械斗的剪报', en: '' },
      cap: { zh: '《本地纪事》　一八七三年', en: '' }, seal: { zh: '剪报', en: '' },
      paras: [
        { zh: '上周六入夜后，维拉巴特镇东的柑橘园一带发生械斗。双方共三十余人，持棍棒、柴刀互殴，前后将近一个钟头，直到宪兵赶到才散去。', en: '' },
        { zh: '附近居民说，动手的两伙人都是本地面孔，一伙是跟着德利西做事的，另一伙近来才在镇上露头。两边为柑橘的收购和几处铺面早有过节，这一回疑是为争地盘而起。', en: '' },
        { zh: '被拘押的人对起因一概不答。宪兵站表示正在追查两伙人各自为首的是谁，并已加派人手夜间巡查。', en: '' }
      ]
    }
  ],
  interlude: {
    lines: [
      { zh: '十月二十一日，他说去赴婚礼，便条上约的却是同一天傍晚。', en: 'The 21st of October — he claims a wedding, yet the note sets a meeting that same dusk.' },
      { zh: '手上那块来历不明的烧伤，钱夹里那张假钞——我先都记下了。', en: 'An unexplained burn on his hand, a forged note in his purse — I shall keep both in mind.' }
    ]
  }
};

/* ===========================================================
   卷三　朱塞佩 —— 3×2 六格　四必达（①→④ 依序）+ 两件弃置
   必达 (列,行)：①(1,1) ②(3,1) ③(3,2) ④(1,2)（四角）
   一笔贯通：(1,1)①→(2,1)→(3,1)②→(3,2)③→(2,2)→(1,2)④
   四份归档：加薪驳回·家庭收支·值班·威胁回信；致母亲信、新生儿道贺＝背景弃置。
   =========================================================== */
const VOL2_3 = {
  /* 给线人的信(用户 2026-11-30:宗二不能只收不发)。疑点贴对之后写,词从文书上划线处拖;回信下一卷开头到。
     回信只作印证,不附件、不进事件簿,卷内推理不靠它。 */
  ask: {
    cloze: {
      title: '致 我的朋友，',
      sub: '把文书上划线的词拖进空里',
      report: [
        '这一卷有一处要问你。',
        '朱塞佩的月薪是{1}，{2}申请加薪被驳回，可是账页上他交回家的钱，后来月月都比这个数多。铁路上的乘务员，平时有什么来外快的门路？'
      ],
      sign: '—— 莱昂',
      blanks: { 1: { type: 'text', ans: '八十里拉' }, 2: { type: 'text', ans: '一八九二年三月十一日' } },
      doneToast: '信封好了，装进了那只深色的筒。'
    },
    terms: { d2: ['八十里拉', '一八九二年三月十一日', '九十里拉'], d3: ['你见过我用刀的', '以前分钱的时候'], d4: ['每月固定薪俸'] },
    reply: { to: '莱昂台鉴，', body: '门路是有的。乘务员上下车没人查，替人捎东西是常事，捎的是什么、给多少钱，全看托的人。检票员和制动员要是搭成一班，行李车里多一两只箱子，谁也不会过问。', sign: '—— 你的朋友' },
    attaches: []
  },
  meta: {
    name: { zh: '卷宗三', en: 'Volume III' }, bundleLabel: { zh: '卷宗三', en: 'Vol. III' }, fascicolo: 'FASCICOLO III',
    boardTag: { zh: '依序一笔贯通（①→④）', en: 'One stroke, in order (①→④)' },
    eyeBase: 'assets/judge-eye-closed.png', eyeOpen: 'assets/eye2.png',
    openToast: { zh: '六份。四件归档，两件弃置。', en: 'Six papers. Four to file, two to discard.' },
    waitToast: ''
  },
  catalog: {
    volume: { zh: '卷三　朱塞佩', en: 'Vol. III — Giuseppe' },
    entries: [
      { id: 'e1', no: '一', title: { zh: '加薪失败', en: 'The Raise That Failed' }, note: { zh: '月薪八十里拉，申请加薪遭驳回', en: 'Eighty lire a month; his plea for a raise refused' } },
      { id: 'e2', no: '二', title: { zh: '家庭收支表', en: 'Household Accounts' }, note: { zh: '每月交回家中的钱常高过工资', en: 'The sums brought home each month, often above his wage' } },
      { id: 'e3', no: '三', title: { zh: '朱塞佩出勤记录', en: 'Giuseppe’s Attendance' }, note: { zh: '八月至十月班次　朱塞佩持有的一份', en: 'Aug.–Oct. shifts — Giuseppe’s copy' } },
      { id: 'e4', no: '四', title: { zh: '威胁回信', en: 'The Threatening Reply' }, note: { zh: '路易吉回信逼迫，话里提到刀', en: 'Luigi writes back to coerce him — and speaks of a knife' } }
    ]
  },
  correct: { d1: 'reject', d2: 'e1', d3: 'e4', d4: 'e2', d5: 'e3', d6: 'reject' },
  /* desk2·疑点阶段样板数据（文字取自 docs/宗二卷三-归档数据.md）。doc 为空＝扰乱纸条，应留在本子里。
     现行卷三仍是 4 件归档（致母亲信为弃置），故「为什么突然送家人离开？」那条暂缺；待本卷按样板改成 5 件归档后补上。 */
  doubts: { slips: [
    { id: 'p4', doc: 'd2', text: { zh: '收入一直是80里拉。', en: 'His pay has always been 80 lire.' } },
    { id: 'p1', doc: 'd4', text: { zh: '收入从4月份就不止80里拉了。', en: 'From April on, more than 80 lire came in.' } },
    { id: 'p2', doc: 'd3', text: { zh: '恐怕不是削个水果那么简单。', en: 'Hardly a matter of peeling fruit, I fear.' } },
    { id: 'p5', doc: 'd5', text: { zh: '和路易吉的班表有出入，朱塞佩有意调整到和路易吉同班。', en: 'It differs from Luigi’s roster — Giuseppe arranged to share Luigi’s shifts.' } },
    { id: 'p3', doc: null, text: { zh: '为什么不坐火车？', en: 'Why not take the train?' } }
  ] },
  board: {
    cols: 3, rows: 2,
    fit: { cols: 10, rows: 6 },
    archives: [
      { col: 1, row: 1, entry: 'e1', order: 0, role: 'start', no: '①', tag: { zh: '第一份', en: 'No. 1' } },
      { col: 3, row: 1, entry: 'e2', order: 1, role: 'mid',   no: '②', tag: { zh: '第二份', en: 'No. 2' } },
      { col: 3, row: 2, entry: 'e3', order: 2, role: 'mid',   no: '③', tag: { zh: '第三份', en: 'No. 3' } },
      { col: 1, row: 2, entry: 'e4', order: 3, role: 'end',   no: '④', tag: { zh: '第四份', en: 'No. 4' } }
    ]
  },
  docs: [
    {
      id: 'd1', kind: 'letter', tag: { zh: '家', en: 'Ltr.' }, ck: 'LETTERA', title: { zh: '朱塞佩致母亲的信', en: '' }, cell: { zh: '安排妻儿回老家的信', en: '' },
      cap: { zh: '一八九三年一月十八日', en: '' }, kicker: { zh: '致母亲，', en: '' }, seal: { zh: '朱塞佩', en: '' },
      paras: [
        { zh: '孩子们想您了，我打算让玛丽亚带他们回去住一阵子。', en: '' },
        { zh: '我这边工作忙，暂时走不开，就不跟他们一起去了。要是您方便，就让他们多住些日子，等我有空再去接。', en: '' },
        { zh: '这次他们不便坐火车，改坐马车回去，您不用担心。', en: '' },
        { zh: '等他们到了，您给我写封信。', en: '' }
      ],
      sign: { zh: '朱塞佩', en: '' }
    },
    {
      id: 'd2', kind: 'letter', tag: { zh: '薪', en: 'Pay' }, ck: 'SALARIO', title: { zh: '加薪申请及驳回批示', en: '' }, cell: { zh: '加薪失败', en: '' },
      cap: { zh: '一八九二年三月十一日', en: '' }, kicker: { zh: '致主管，', en: '' }, seal: { zh: '驳回', en: '' },
      paras: [
        { zh: '本人朱塞佩·卡罗洛，在铁路担任检票员已有多年，一向按时出勤，未曾因失职受到处分。', en: '' },
        { zh: '现月薪八十里拉。家中人口渐多，房租、食物及日常用度都在上涨，单靠这笔薪水实在难以维持。', en: '' },
        { zh: '恳请主管念及本人多年勤勉，准予将月薪由八十里拉提高至九十里拉。', en: '' },
        { zh: '申请人：朱塞佩·卡罗洛　职务：检票员', en: '' },
        { zh: '<span class="f-redink">主管批示：现无调薪名额，不予批准，驳回。</span>', en: '' }
      ],
      sign: { zh: '铁路乘务处印', en: '' }
    },
    {
      id: 'd3', kind: 'letter', tag: { zh: '胁', en: 'Ltr.' }, ck: 'LETTERA', title: { zh: '路易吉致朱塞佩的回信', en: '' }, cell: { zh: '逼迫就范的回信', en: '' },
      cap: { zh: '一八九三年一月十七日', en: '' }, kicker: { zh: '致朱塞佩，', en: '' }, seal: { zh: '路易吉', en: '' },
      paras: [
        { zh: '以前分钱的时候，你可没这么多顾虑。现在倒想起来家里还有老婆孩子了？', en: '' },
        { zh: '我告诉你，这事儿你不干也得干，别以为卖卖惨就能退出。', en: '' },
        { zh: '你见过我用刀的，对吧？', en: '' }
      ],
      sign: { zh: '路易吉', en: '' }
    },
    {
      id: 'd4', kind: 'register', tag: { zh: '账', en: 'Acct.' }, ck: 'CONTI', title: { zh: '卡罗洛家庭收支账页', en: '' }, cell: { zh: '检票员家庭的月度收支', en: '' },
      sub: { zh: '户主：朱塞佩·卡罗洛　职业：铁路检票员　每月固定薪俸：八十里拉', en: '' },
      cap: { zh: '一八九二年一月至一八九三年一月', en: '' }, seal: { zh: '家账', en: '' },
      lines: [
        { main: { zh: '月份', en: '' }, note: { zh: '交回家中　／　家庭支出（里拉）', en: '' } },
        { main: { zh: '一八九二年一月', en: '' }, note: { zh: ' 80 ／ 112', en: '' } },
        { main: { zh: '二月', en: '' }, note: { zh: ' 80 ／ 119', en: '' } },
        { main: { zh: '三月', en: '' }, note: { zh: ' 80 ／ 136', en: '' } },
        { main: { zh: '四月', en: '' }, note: { zh: '140 ／ 123', en: '' } },
        { main: { zh: '五月', en: '' }, note: { zh: '150 ／ 132', en: '' } },
        { main: { zh: '六月', en: '' }, note: { zh: '128 ／ 116', en: '' } },
        { main: { zh: '七月', en: '' }, note: { zh: '150 ／ 139', en: '' } },
        { main: { zh: '八月', en: '' }, note: { zh: '140 ／ 127', en: '' } },
        { main: { zh: '九月', en: '' }, note: { zh: '129 ／ 118', en: '' } },
        { main: { zh: '十月', en: '' }, note: { zh: '150 ／ 141', en: '' } },
        { main: { zh: '十一月', en: '' }, note: { zh: '130 ／ 121', en: '' } },
        { main: { zh: '十二月', en: '' }, note: { zh: '139 ／ 133', en: '' } },
        { main: { zh: '一八九三年一月', en: '' }, note: { zh: '180 ／ 152', en: '' } },
        { main: { zh: '附', en: '' }, note: { zh: '账页仅记家中收款及日常开支，不含款项来源说明。', en: '' } }
      ]
    },
    {
      id: 'd5', kind: 'register', tag: { zh: '勤', en: 'Att.' }, ck: 'TURNI', title: { zh: '337次列车轮班排定表', en: '' }, cell: { zh: '朱塞佩持有的班次表', en: '' },
      sub: { zh: '巴勒莫—特尔米尼铁路乘务处　车长 卡尔梅洛·格雷科', en: '' },
      cap: { zh: '一八九二年八月至十月（摘录）', en: '' }, seal: { zh: '值班', en: '' },
      lines: [
        { main: { zh: '日期', en: '' }, note: { zh: '检票员　／　制动员', en: '' } },
        { main: { zh: '八月十二日', en: '' }, note: { zh: '朱塞佩　／　路易吉', en: '' } },
        { main: { zh: '八月二十六日', en: '' }, note: { zh: '朱塞佩　／　路易吉', en: '' } },
        { main: { zh: '九月九日', en: '' }, note: { zh: '朱塞佩　／　路易吉', en: '' } },
        { main: { zh: '九月二十三日', en: '' }, note: { zh: '朱塞佩　／　路易吉', en: '' } },
        { main: { zh: '十月二十一日', en: '' }, note: { zh: '乔治·巴罗内（代班）　／　安杰洛·里佐（代班）', en: '' } },
        { main: { zh: '附注', en: '' }, note: { zh: '十月二十一日路易吉请假，由候补制动员安杰洛·里佐代值；朱塞佩轮休，由乔治·巴罗内代值。', en: '' } }
      ],
      sign: { zh: '乘务主管签署　铁路乘务处印', en: '' }
    },
    {
      id: 'd6', kind: 'letter', tag: { zh: '贺', en: 'Ltr.' }, ck: 'LETTERA', title: { zh: '新生儿道贺信', en: '' }, cell: { zh: '邻居的添丁道贺', en: '' },
      cap: { zh: '一八九二年二月十八日', en: '' }, kicker: { zh: '致朱塞佩，', en: '' }, seal: { zh: '邻居', en: '' },
      paras: [
        { zh: '听说你们家又添了个孩子，我和妻子都替你们高兴。', en: '' },
        { zh: '如今家里开销更大了，你又要辛苦些。不过孩子健康，比什么都好。', en: '' },
        { zh: '我妻子给孩子准备了几件小衣服，过两天托人送过去。都是家里孩子穿过的，已经洗干净了，希望用得上。', en: '' },
        { zh: '改天有空来家里坐坐。', en: '' }
      ],
      sign: { zh: '不重要的邻居', en: '' }
    }
  ],
  interlude: {
    lines: [
      { zh: '加薪被驳回，账上交回家的钱却月月高过薪水。', en: 'His raise was refused, yet month by month he brought home more than his wage.' },
      { zh: '那封回信里提到了刀。检票员是被人攥住了把柄。', en: 'That reply speaks of a knife. The inspector is a man with something held over him.' }
    ]
  }
};

/* ===========================================================
   卷四　调查流转 —— 3×2 六格　四必达（①→④ 依序）+ 三件弃置报刊
   必达 (列,行)：①(1,1) ②(3,1) ③(3,2) ④(1,2)（四角）
   一笔贯通：(1,1)①→(2,1)→(3,1)②→(3,2)③→(2,2)→(1,2)④
   四份归档：纸币鉴定·折刀法医·农舍搜查·会见登记；三份报刊猜测＝弃置。
   命案后续调查（一八九三·三—六）：物证鉴定、呈请批复、在押会见；街头小报各执一词、不足采信。
   忠于《第二宗·第四卷 调查流转》七份源稿，内容不另增删；日期转汉字体例，337／一百里拉数字留阿拉伯。
   =========================================================== */
const VOL2_4 = {
  /* 给线人的信(用户 2026-11-30:宗二不能只收不发)。疑点贴对之后写,词从文书上划线处拖。
     回信到卷五开头送来(用户 2026-12-03:卷五不能没有线人信)。卷五是复原卷,桌面和邮管都在,只收不发——和宗四卷五同一做法。
     回信只作印证,不附件、不进事件簿,卷内推理不靠它。 */
  ask: {
    cloze: {
      title: '致 我的朋友，',
      sub: '把文书上划线的词拖进空里',
      report: [
        '这一卷有两处要问你。',
        '一、搜查阿尔塔维拉农舍的呈请拖到{1}才批复，没有准。批复里说{2}警官已经派人去看过，未见可疑。这位警官是什么人？',
        '二、{3}，{4}到监狱探视过路易吉。一八九二年十月办婚礼的正是他，他和路易吉是什么交情？'
      ],
      sign: '—— 莱昂',
      blanks: { 1: { type: 'text', ans: '六月九日' }, 2: { type: 'text', ans: '迪·普莱西' }, 3: { type: 'text', ans: '三月二十四日' }, 4: { type: 'text', ans: '安东尼奥·马焦雷' } },
      doneToast: '信封好了，装进了那只深色的筒。'
    },
    terms: { d3: ['六月九日', '迪·普莱西', '二月十六日'], d4: ['三月十二日', '三月十五日', '三月十九日', '三月二十四日', '三月二十八日', '朱塞佩·卡罗洛', '玛丽亚·卡罗洛', '路易吉·卡鲁索', '萨尔瓦托雷·卡鲁索', '安东尼奥·马焦雷'] },   // 探视记录:日期、人名全划线,不然一眼就看出要哪个(用户 2026-12-11)
    reply: { to: '莱昂台鉴，', body: '一、迪·普莱西在巴勒莫警务处当差多年，上头对他很放心，经他手的事很少有人再去复查。\n二、马焦雷家在维拉巴特是有头脸的人家，和卡鲁索家的酒馆隔着两条街，两家的儿子从小认识。', sign: '—— 你的朋友' },
    attaches: []
  },
  meta: {
    name: { zh: '卷宗四', en: 'Volume IV' }, bundleLabel: { zh: '卷宗四', en: 'Vol. IV' }, fascicolo: 'FASCICOLO IV',
    boardTag: { zh: '依序一笔贯通（①→④）', en: 'One stroke, in order (①→④)' },
    eyeBase: 'assets/judge-eye-open.png', eyeOpen: 'assets/eye2.png',
    openToast: { zh: '七份。四件归档，三件弃置。', en: 'Seven papers. Four to file, three to discard.' },
    waitToast: ''
  },
  catalog: {
    volume: { zh: '卷四　调查流转', en: 'Vol. IV — The Course of Inquiry' },
    entries: [
      { id: 'e1', no: '一', title: { zh: '路易吉的嫌疑', en: 'The Note Comparison' }, note: { zh: '两张一百里拉假钞·同一印版', en: 'Two forged 100-lira notes — one plate' } },
      { id: 'e2', no: '二', title: { zh: '比对记录', en: 'The Comparison Record' }, note: { zh: '路易吉折叠刀与创伤比对', en: 'Caruso’s folding knife against the wounds' } },
      { id: 'e3', no: '三', title: { zh: '农舍搜查', en: 'The Farmhouse Search' }, note: { zh: '阿尔塔维拉搜查呈请·未获批准', en: 'Altavilla search requested — not yet granted' } },
      { id: 'e4', no: '四', title: { zh: '来访登记', en: 'The Visitors’ Register' }, note: { zh: '两名被告在押探视记录', en: 'Prison visits to the two defendants' } }
    ]
  },
  correct: { d1: 'e1', d2: 'e2', d3: 'e3', d4: 'e4', d5: 'reject', d6: 'reject', d7: 'reject' },
  /* desk2·疑点阶段（法官本子里的纸条）：doc＝这条疑点该贴的文书；doc 为空＝扰乱纸条，应留在本子里。【草稿，待审调】 */
  doubts: { slips: [
      { id: 'p1', doc: 'd2', text: { zh: '看来还不能断定折叠刀是凶器之一。', en: 'So the folding knife cannot yet be named as one of the weapons.' } },
      { id: 'p2', doc: 'd3', text: { zh: '拖了四个月，还是不准搜？', en: 'Four months’ delay — and still no warrant?' } },
      { id: 'p3', doc: 'd4', text: { zh: '他的名字似乎可以缩写成A.M.?', en: 'His name, it seems, could be shortened to A. M.?' } }
    ] },
  board: {
    cols: 3, rows: 2,
    fit: { cols: 10, rows: 6 },
    archives: [
      { col: 1, row: 1, entry: 'e1', order: 0, role: 'start', no: '①', tag: { zh: '第一份', en: 'No. 1' } },
      { col: 3, row: 1, entry: 'e2', order: 1, role: 'mid',   no: '②', tag: { zh: '第二份', en: 'No. 2' } },
      { col: 3, row: 2, entry: 'e3', order: 2, role: 'mid',   no: '③', tag: { zh: '第三份', en: 'No. 3' } },
      { col: 1, row: 2, entry: 'e4', order: 3, role: 'end',   no: '④', tag: { zh: '第四份', en: 'No. 4' } }
    ]
  },
  docs: [
    {
      id: 'd1', kind: 'letter', xh: 'notes', tag: { zh: '鉴', en: 'Exp.' }, ck: 'PERIZIA', title: { zh: '纸币比对鉴定报告·两张一百里拉同版', en: '' }, cell: { zh: '两张假钞同出一版的鉴定', en: '' },
      cap: { zh: '一八九三年三月十八日', en: '' }, kicker: { zh: '鉴定报告', en: '' }, seal: { zh: '鉴定', en: '' },
      paras: [
        { zh: '依本局送检要求，对下列两张疑似伪造的一百里拉纸币进行了查验：', en: '' },
        { zh: '甲件：由特尔米尼伊梅雷塞医馆负责人彼得罗·曼奇尼提交，据称于一八九二年十月二十一日晚收到。', en: '' },
        { zh: '乙件：自制动员路易吉·卡鲁索随身钱夹搜获。', en: '' },
        { zh: '经核对，两张纸币均非正式发行的银行券。其纸质、印色及图案细部存在相同异常，尤其票面边框左下角有一处相同的刻印缺损。', en: '' },
        { zh: '据此判断，两张纸币极可能出自同一伪造版样。', en: '' },
        { zh: '但仅凭上述结果，无法确定两张纸币曾由何人制作，亦不能证明持有人之间存在交易关系。', en: '' },
        { zh: '鉴定结论：两件均系伪造纸币，具有共同的印版特征。', en: '' }
      ],
      sign: { zh: '巴勒莫皇家警察局　送检物证鉴定记录', en: '' }
    },
    {
      id: 'd2', kind: 'letter', tag: { zh: '法', en: 'For.' }, ck: 'MEDICO-LEGALE', title: { zh: '关于路易吉随身刀具的检验', en: '' }, cell: { zh: '折叠刀与创伤的法医比对', en: '' },
      cap: { zh: '一八九三年三月二十一日', en: '' }, kicker: { zh: '【法医鉴定意见】关于路易吉随身刀具的检验', en: '' }, seal: { zh: '法医', en: '' },
      paras: [
        { zh: '<b>一、送检物品</b>', en: '' },
        { zh: '折叠刀一柄，单刃，深色木柄，两端包有黄铜，系从路易吉·卡鲁索住所扣押。', en: '' },
        { zh: '<b>二、检验结果</b>', en: '' },
        { zh: '刀刃未见明显血迹；木柄与黄铜包边接缝处发现数处暗褐色斑点，经检验具有血液特征，无法确定其来源及附着时间。', en: '' },
        { zh: '刀刃形态与诺塔巴尔托洛尸体部分刺创相容，但不具备足以识别特定刀具的独有特征。', en: '' },
        { zh: '<b>三、鉴定意见</b>', en: '' },
        { zh: '该刀可能造成死者部分刺创，但现有检验结果不足以认定其为本案凶器。', en: '' }
      ],
      sign: { zh: '巴勒莫司法医师　签署', en: '' }
    },
    {
      id: 'd3', kind: 'letter', tag: { zh: '呈', en: 'Req.' }, ck: 'PERQUISIZIONE', title: { zh: '搜查呈请及批复·阿尔塔维拉农舍', en: '' }, cell: { zh: '搜查农舍的呈请与驳批', en: '' },
      cap: { zh: '巴勒莫皇家警察局　呈请日期：一八九三年二月十六日', en: '' }, kicker: { zh: '致主管司法机关，', en: '' }, seal: { zh: '呈批', en: '' },
      paras: [
        { zh: '据尼科洛·米达佐所提交的书面陈述，一八九三年二月一日晚，曾见二人进入阿尔塔维拉附近一处农舍，其间曾更换外衣。', en: '' },
        { zh: '上述时间距 337 次列车命案发生不久，且二人夜间更换衣物的情形值得调查。', en: '' },
        { zh: '现申请对该农舍及其附属房屋进行搜查，以查明是否留有涉案衣物或其他物件，并核实当晚出入人员的身份。', en: '' },
        { zh: '呈请人：调查警员　签署', en: '' },
        { zh: '<span class="f-approve">批复</span>', en: '' },
        { zh: '一八九三年六月九日', en: '' },
        { zh: '关于搜查阿尔塔维拉农舍的呈请，已阅。', en: '' },
        { zh: '据巴勒莫警务处迪·普莱西警官复函：已派员前往该农舍查看，未见可疑情形。复函并称，陈述人所指二人经该处查访，其相貌与龙勃罗梭教授所论凶犯之体征不符，无须再行追查。', en: '' },
        { zh: '复函附有陈述人的查访笔录，其所述与原先的书面陈述不符。现有材料尚不足以确认农舍与 337 次列车命案存在直接关联。<span class="f-inl-sign">主管司法机关　签署</span>', en: '' },
        { brk: true },
        { zh: '<b>附：查访笔录（摘录）</b>', en: '' },
        { zh: '一八九三年五月二十六日　阿尔塔维拉', en: '' },
        { zh: '被问人：尼科洛·米达佐', en: '' },
        { zh: '问：二月一日晚，你看见什么人进了农舍？', en: '' },
        { zh: '答：天太黑，没有看清。', en: '' },
        { zh: '问：他们换过衣裳没有？', en: '' },
        { zh: '答：记不得了。', en: '' },
        { zh: '被问人不识字，以十字代签。　✕<span class="f-inl-sign">讯问人：迪·普莱西</span>', en: '' }
      ]
    },
    {
      id: 'd4', kind: 'register', tag: { zh: '会', en: 'Vis.' }, ck: 'COLLOQUI', title: { zh: '探视记录', en: '' }, cell: { zh: '两名被告的在押探视登记', en: '' },
      sub: { zh: '巴勒莫乌恰尔多内监狱　致负责诺塔巴尔托洛命案的预审法官', en: '' },
      cap: { zh: '一八九三年三月三十一日　在押人员外来探视登记（摘录）', en: '' }, seal: { zh: '会见', en: '' },
      lines: [
        { main: { zh: '日期', en: '' }, note: { zh: '在押人员　／　来访者', en: '' } },
        { main: { zh: '三月十二日', en: '' }, note: { zh: '朱塞佩·卡罗洛　／　玛丽亚·卡罗洛', en: '' } },
        { main: { zh: '三月十五日', en: '' }, note: { zh: '路易吉·卡鲁索　／　萨尔瓦托雷·卡鲁索', en: '' } },
        { main: { zh: '三月十九日', en: '' }, note: { zh: '朱塞佩·卡罗洛　／　玛丽亚·卡罗洛', en: '' } },
        { main: { zh: '三月二十四日', en: '' }, note: { zh: '路易吉·卡鲁索　／　安东尼奥·马焦雷', en: '' } },
        { main: { zh: '三月二十八日', en: '' }, note: { zh: '路易吉·卡鲁索　／　萨尔瓦托雷·卡鲁索', en: '' } },
        { main: { zh: '附注', en: '' }, note: { zh: '上述会见均经许可，由值勤人员按例登记，未发现违反探视规定的情况。', en: '' } }
      ],
      sign: { zh: '巴勒莫乌恰尔多内监狱狱长　签署', en: '' }
    },
    {
      id: 'd5', kind: 'news', tag: { zh: '刊', en: 'Press' }, ck: 'STAMPA', title: { zh: '凶手难道穿着铁路制服？', en: '' }, headKey: '报刊·凶手难道穿着铁路制服', cell: { zh: '晨报质问两名乘务员', en: '' },
      cap: { zh: '《巴勒莫晨报》　一八九三年二月二十日', en: '' }, seal: { zh: '报刊', en: '' },
      paras: [
        { zh: '诺塔巴尔托洛先生在 337 次列车上惨遭杀害，至今凶手仍未归案。而负责照看列车的乘务员，竟一个也没看见凶手！', en: '' },
        { zh: '据悉，警方已向制动员路易吉·卡鲁索和检票员朱塞佩·卡罗洛了解情况。', en: '' },
        { zh: '熟悉铁路的人都知道，一等车厢并非谁想进便能进。凶手若想避开其他乘客，必然需要掌握列车的运行情况。', en: '' },
        { zh: '一名经常乘坐该线路的商人向本报抱怨：“我多带一只箱子，他们都能追着问半天。现在有人在车上杀人，他们倒什么都不知道了！”', en: '' },
        { zh: '有人甚至认为，凶手根本不用躲避乘务员，因为他自己就是乘务员！', en: '' },
        { zh: '本报奉劝铁路当局，别再拿几句含糊的解释搪塞公众。两名职员究竟在做什么，必须查个水落石出！', en: '' }
      ]
    },
    {
      id: 'd6', kind: 'news', tag: { zh: '刊', en: 'Press' }, ck: 'CRONACA', title: { zh: '二十七刀！一段秘密恋情酿成的血案？', en: '' }, headKey: '桃色血案', cell: { zh: '晚讯编造的桃色血案', en: '' },
      cap: { zh: '《西西里晚讯》　一八九三年二月二十三日', en: '' }, seal: { zh: '报刊', en: '' },
      paras: [
        { zh: '诺塔巴尔托洛先生遇害一案，近日竟传出一段令人瞠目的桃色秘闻！', en: '' },
        { zh: '据一位知晓内情的女士透露，诺塔先生生前与某位已婚女子暗中往来，两人多次秘密幽会。而那位可怜的丈夫，竟一直被蒙在鼓里！', en: '' },
        { zh: '直到案发那天，丈夫终于发现妻子的秘密，愤而尾随诺塔先生登上 337 次列车。', en: '' },
        { zh: '据说，列车行驶途中，两名男子在包厢内爆发激烈争吵。丈夫妒火中烧，拔刀刺向情敌，随后趁列车减速之际逃之夭夭！', en: '' },
        { zh: '如今，全巴勒莫都在猜测：那位神秘女子究竟是谁？她的丈夫又逃往何处？', en: '' },
        { zh: '一名知情人士向本报记者保证，那位女子出身体面家庭，倘若姓名公开，必将引起全城轰动。', en: '' },
        { zh: '本报正在追查这段不为人知的恋情。更多内幕，敬请关注下期报道！', en: '' }
      ]
    },
    {
      id: 'd7', kind: 'news', tag: { zh: '刊', en: 'Press' }, ck: 'DICERIE', title: { zh: '二十七刀也能是自杀？', en: '' }, headKey: '二十七刀也能是自杀', cell: { zh: '街谈附会的自杀奇论', en: '' },
      cap: { zh: '《巴勒莫街谈》　一八九三年二月二十七日', en: '' }, seal: { zh: '报刊', en: '' },
      paras: [
        { zh: '诺塔巴尔托洛先生的死因，近日又添一种惊人奇论：死者或许并非遭人谋杀，而是自行了断性命！', en: '' },
        { zh: '一位自称熟悉死者处境的绅士认为，诺塔先生晚年忧思过重，可能早有轻生之念。', en: '' },
        { zh: '有人提醒他，死者身上足足有二十七处刀伤。', en: '' },
        { zh: '这位先生却不以为然：“谁规定自杀只能刺一刀？一个人若是决心赴死，刺上二十七刀又有何不可？”', en: '' },
        { zh: '至于凶器为何不见踪影，他认为或许已被扔出车窗。而死者为什么没有留在原处？此人又提出一种解释：诺塔先生受伤后可能尚有余力，自行离开了包厢。', en: '' },
        { zh: '这一番高论很快传遍全城。', en: '' },
        { zh: '如今，连咖啡馆的侍者也开始打赌：警方究竟会先找到凶手，还是先找到那把被扔出车窗的刀？', en: '' }
      ]
    }
  ],
  interlude: {
    lines: [
      { zh: '两张假钞同出一版，一柄折刀说不清是不是凶器——证物只肯说到这里。', en: 'Two forged notes from one plate, a folding knife that will neither confirm nor deny — the evidence says only so much.' },
      { zh: '农舍搜查被驳回，报馆却已替死者编好了三种死法。', en: 'The farmhouse search refused, while the papers have already written the victim three different deaths.' }
    ]
  }
};

/* ===========================================================
   卷五　警方报告 —— 复原机制  board.mode='restore'（2026-12-15 由「公诉意见书」改）
   巴勒莫皇家警察局写给检察官的检举报告：局长签署，迪·普莱西承办。整篇总分总，短平；九个空全是名词。
   报告有意往两名乘务员身上引：把路易吉说成头目，借探视记录说他在外有人；「其余各节，无须再查」。
   有意漏写、留给玩家对照的：法医后半句「不足以认定其为本案凶器」、没有文书说二人进过包厢、探视之后路易吉才改口。
   两份讯问都问到马焦雷(用户 2026-12-16):朱塞佩说不知道 A. M. 是谁;路易吉说是从小认识的兄弟。
   d3 探视记录＝卷四那份随报告附上(again:true：不再次入簿)。
   =========================================================== */
const VOL2_5 = {
  meta: {
    name: { zh: '卷宗五', en: 'Volume V' }, bundleLabel: { zh: '卷宗五', en: 'Vol. V' }, fascicolo: 'FASCICOLO V',
    boardTag: { zh: '补全警方报告', en: 'Complete the police report' },
    eyeBase: 'assets/judge-eye-open.png', eyeOpen: 'assets/eye1.png',
    openToast: '', waitToast: ''
  },
  catalog: {
    volume: { zh: '卷五　警方报告', en: 'Vol. V — The Police Report' },
    entries: [
      { id: 'e1', no: '一', title: { zh: '朱塞佩讯问摘录', en: '' }, note: { zh: '守五号包厢·收钱·同班分钱', en: '' } },
      { id: 'e2', no: '二', title: { zh: '路易吉讯问摘录', en: '' }, note: { zh: '折返车站·刺伤买主·拖延列车', en: '' } }
    ]
  },
  correct: {},
  board: { mode: 'restore' },
  restore: {
    keepSources: true,   // 两份口供是正件，不是取完词就送回的素材：补齐后什么都不发走，口供和报告一起进事件簿(用户 2026-12-03)
    title: '关于诺塔巴尔托洛遇害案的报告',
    sub: '巴勒莫皇家警察局　一八九三年六月',
    report: [
      '致巴勒莫检察官',
      '事由：检举路易吉·卡鲁索、朱塞佩·卡罗洛谋杀。',
      '本局查明，杀害诺塔巴尔托洛一案，337 次列车制动员路易吉·卡鲁索为主谋，检票员朱塞佩·卡罗洛为从犯。现将案情及证据报请贵署处理。',
      '一、案情。一八九三年二月一日晚，诺塔巴尔托洛乘 337 次列车返回巴勒莫，在特尔米尼至特拉比亚之间遇害，身受二十七处刃器伤。',
      '二、路易吉。他供认在{1}拖延列车。去年十月二十一日，他去{2}赴婚宴，当夜返回车站交易{3}，因买主压价，持刀将人刺伤，事后到一处{4}求医，以伪钞付了诊费。其住所起获{5}一柄，他供认正是伤人的那把，法医认为可造成死者身上的刺创。',
      '三、朱塞佩。他供认把守五号包厢，不许人在{6}停留，为此收了路易吉{7}。他明知路易吉班上不干净，仍与其同班，从中分钱。',
      '四、同伙。三月二十四日，路易吉已经在押，仍有{8}入狱探视。可见他在外有人听其差遣，确为此案头目。',
      '五、辩解。路易吉称受{9}指使，朱塞佩称完全不知情，均不足信。',
      '六、其余线索。所谓另有两名男子登车，仅路易吉一人之言；阿尔塔维拉农舍已派员查看，与本案无关；坊间传言牵涉某位议员，纯属无稽。',
      '综上，路易吉主谋，朱塞佩相从，罪证确凿，请贵署依法追诉。其余各节，无须再查。',
      '附件：讯问摘录、法医鉴定、纸币鉴定、探视记录。'
    ],
    sign: '局长（签署）　承办警官　迪·普莱西',
    blanks: {
      1: { type: 'text', ans: '特尔米尼' },
      2: { type: 'text', ans: '维拉巴特' },
      3: { type: 'text', ans: '假钞' },
      4: { type: 'text', ans: '医馆' },
      5: { type: 'text', ans: '折叠刀' },
      6: { type: 'text', ans: '平台' },
      7: { type: 'text', ans: '一百里拉' },
      8: { type: 'text', ans: '安东尼奥·马焦雷' },
      9: { type: 'text', ans: '诺塔' }
    },
    doneToast: '九处补齐，报告封存。'
  },
  docs: [
    {
      id: 'd1', kind: 'transcript', tag: { zh: '录', en: 'Dep.' }, ck: 'INTERROGATORIO', title: { zh: '朱塞佩·卡罗洛讯问摘录', en: '' }, cell: { zh: '检票员当日行为的自认', en: '' },
      cap: { zh: '巴勒莫检察官公署　一八九三年四月　讯问笔录摘录', en: '' }, sub: { zh: '被告：检票员朱塞佩·卡罗洛', en: '' }, seal: { zh: '讯问', en: '' },
      qa: [
        { q: { zh: '案发当日，你为什么守着五号包厢？', en: '' }, a: { zh: '路易吉交代我别让任何人靠近五号包厢，也别让人在平台上停留。我图钱，就照办了。', en: '' } },
        { q: { zh: '你不知情？', en: '' }, a: { zh: '完全不知情！', en: '' } },
        { q: { zh: '可当时包厢里只有血，不见人。你凭什么喊「死人了」？', en: '' }, a: { zh: '自打去年路易吉捅伤人，我一直提心吊胆。这回他吩咐的不是夹带货物，报酬还给得特别多，我就猜到要出事，再看见那一地的血，我满脑子只剩下「出人命了」。可我没碰过诺塔一下！我发誓！', en: '' } },
        { q: { zh: '一月间你家里多出一百里拉，是哪里来的？', en: '' }, a: { zh: '是路易吉要我阻人的费用！我说不干，他就威胁我！', en: '' } },
        { q: { zh: '你为什么总和路易吉同班？', en: '' }, a: { zh: '我知道他的班上有猫腻，跟着他能分钱。家里开销大，不这么做无米下炊。我真的只是图钱！我不敢杀人的！', en: '' } },
        { q: { zh: 'A. M. 是谁？', en: '' }, a: { zh: '不知道。', en: '' } }
      ],
      terms: [ { v: '平台', t: 'text' }, { v: '一百里拉', t: 'text' }, { v: '五号包厢', t: 'text' } ]
    },
    {
      id: 'd2', kind: 'transcript', tag: { zh: '录', en: 'Dep.' }, ck: 'INTERROGATORIO', title: { zh: '路易吉·卡鲁索讯问摘录', en: '' }, cell: { zh: '制动员婚礼当晚行踪的自认', en: '' },
      cap: { zh: '巴勒莫检察官公署　一八九三年四月　讯问笔录摘录', en: '' }, sub: { zh: '被告：制动员路易吉·卡鲁索', en: '' }, seal: { zh: '讯问', en: '' },
      qa: [
        { q: { zh: '去年十月二十一日，你在哪里？', en: '' }, a: { zh: '去维拉巴特参加婚礼。', en: '' } },
        { q: { zh: '为什么折返车站？', en: '' }, a: { zh: '没有啊。', en: '' } },
        { q: { zh: '这是从你家搜出的约见字条，这是医馆的目击证词。证据确凿，还要狡辩吗？', en: '' }, a: { zh: '好吧，我本来想保全诺塔名声的。那晚我是听了诺塔的吩咐，返回车站交易假钞的。可买主不地道，谅我没办法，临时压价，我当然不能让他看扁了，刺了他一刀。', en: '' } },
        { q: { zh: '是用你住所里那把折叠刀吗？', en: '' }, a: { zh: '嗯。', en: '' } },
        { q: { zh: '你钱夹里的那张一百里拉呢？', en: '' }, a: { zh: '平日运假钞藏了一张，试试能不能花出去。', en: '' } },
        { q: { zh: '你和诺塔怎么接触上的？', en: '' }, a: { zh: '诺塔总在一等车厢和人密谈，有一回差点被人认出来，我帮他遮掩来着。', en: '' } },
        { q: { zh: '你不知道走私假钞违法吗？', en: '' }, a: { zh: '诺塔巴尔托洛，有头有脸的人物，他不就是法吗？', en: '' } },
        { q: { zh: '二月一日，你为什么在特尔米尼拖延列车？', en: '' }, a: { zh: '诺塔叫我做的，好让两位老板上车。其中一位是维拉巴特药材行的老板德利西。我估计是谈崩了，黑吃黑。但和我一点关系没有啊，我没动手。', en: '' } },
        { q: { zh: '安东尼奥·马焦雷曾去狱中看你！此人亦有前科，他是不是听从你的差遣办事！', en: '' }, a: { zh: '我俩打小就认识，即使长大走了歪路，也还是兄弟，他来探望我也没什么说不通的吧。', en: '' } }
      ],
      terms: [ { v: '维拉巴特', t: 'text' }, { v: '假钞', t: 'text' }, { v: '医馆', t: 'text' }, { v: '折叠刀', t: 'text' }, { v: '特尔米尼', t: 'text' }, { v: '诺塔', t: 'text' }, { v: '车站', t: 'text' }, { v: '药材行', t: 'text' } ]
    },
    {
      id: 'd3', again: true, kind: 'register', tag: { zh: '会', en: 'Vis.' }, ck: 'COLLOQUI', title: { zh: '探视记录', en: '' }, cell: { zh: '两名被告的在押探视登记', en: '' },
      sub: { zh: '巴勒莫乌恰尔多内监狱　致负责诺塔巴尔托洛命案的预审法官', en: '' },
      cap: { zh: '一八九三年三月三十一日　在押人员外来探视登记（摘录）', en: '' }, seal: { zh: '会见', en: '' },
      lines: [
        { main: { zh: '日期', en: '' }, note: { zh: '在押人员　／　来访者', en: '' } },
        { main: { zh: '三月十二日', en: '' }, note: { zh: '朱塞佩·卡罗洛　／　玛丽亚·卡罗洛', en: '' } },
        { main: { zh: '三月十五日', en: '' }, note: { zh: '路易吉·卡鲁索　／　萨尔瓦托雷·卡鲁索', en: '' } },
        { main: { zh: '三月十九日', en: '' }, note: { zh: '朱塞佩·卡罗洛　／　玛丽亚·卡罗洛', en: '' } },
        { main: { zh: '三月二十四日', en: '' }, note: { zh: '路易吉·卡鲁索　／　安东尼奥·马焦雷', en: '' } },
        { main: { zh: '三月二十八日', en: '' }, note: { zh: '路易吉·卡鲁索　／　萨尔瓦托雷·卡鲁索', en: '' } },
        { main: { zh: '附注', en: '' }, note: { zh: '上述会见均经许可，由值勤人员按例登记，未发现违反探视规定的情况。', en: '' } }
      ],
      sign: { zh: '巴勒莫乌恰尔多内监狱狱长　签署', en: '' },
      terms: [ { v: '安东尼奥·马焦雷', t: 'text' }, { v: '玛丽亚·卡罗洛', t: 'text' }, { v: '萨尔瓦托雷·卡鲁索', t: 'text' } ]
    }
  ],
  interlude: {
    lines: [
      { zh: '守包厢、收钱、折返、拖延，两人的行为，桩桩有他们自己的口供钉着。', en: 'Guarding the compartment, taking the money, doubling back, stalling the train — each act nailed by their own words.' },
      { zh: '可谁动的刀？谁早知道那是场杀局？这两样，供词里偏偏拼不出来。', en: 'Yet whose hand held the knife, and who foreknew the killing? Those two things their statements cannot supply.' }
    ]
  }
};

/* ---------- 注册到宗registry：第二宗《两名被告》 ---------- */
(function (w) {
  w.MP_CASES = w.MP_CASES || {};
  w.MP_CASES[2] = {
    id: 2,
    title: { zh: '两名被告', en: 'The Two Defendants' },
    caseBar: { zh: '两名被告', en: 'The Two Defendants' },
    /* 卷一卷宗里夹着的一封信:线人自我介绍,发信系统自此开始。 */
    informantIntro: {
      to: '你好啊，朋友，',
      body: '好久没联络。听说你脑袋挨了一下，是不是把我忘了？\n你也知道我神通广大，即使你现在被软禁中，我也能送消息给你。\n我知道你在处理一桩挺棘手的案子，有什么拿不准的，就发信给我吧。\n你放心，我上面有人。信件安全不成问题。',
      sign: '—— 你的朋友'
    },
    volumes: [VOL2_1, VOL2_2, VOL2_3, VOL2_4, VOL2_5],
    /* 宗末的「几格戏」。这一出不分六格,是铺满三扇窗的一张大图(mode:'tableau'):左窗路易吉、中窗倒下的诺塔、右窗朱塞佩,
       头顶一个合起来的气泡。开场是警察局的画法:包厢里朱塞佩制着诺塔、路易吉举刀刺他;气泡里四幅(两只握刀的手、诺塔、染血的钱袋=买凶的钱)。
       玩家把凭据丢到图上对的地方,图就变一处;五件凭据用完,诺塔身后自己浮出两个黑影(auto)。
       spots=图上能接凭据的地方(before/after 是变化前后的样子;mind:true 的画在朱塞佩的气泡里;
       on 指「跟着哪个 flag 一起变」,没写就跟自己的 id;luigi、giuseppe、nota 没有凭据可接,是空靶);
       bubble=气泡里的字(luigi/luigiQ=路易吉那一半,Q 是「动手」被法医打上问号以后;giuseppe=裂开后朱塞佩那边添的一句);
       steps=哪件凭据丢到哪里、改哪个 flag、改完说哪句。docs 的 id 是这出戏自己编的,vol/doc 指回原卷原件。
       文本原型在 prototypes/几格戏-文本原型.html?case=2;游戏里由 scripts/window-play.js 用代码画的占位剪影演。 */
    windowPlay: {
      mode: 'tableau', sky: { time: 'dusk', weather: 'none' },
      ask: '警察局画的这张图里，哪些地方是添上去的？',
      intro: '晨报说凶手就是乘务员，警察局把卷里的文书连成了一张图：有人出钱买凶，两个乘务收了钱，五号包厢里，朱塞佩从背后制住诺塔，路易吉一刀刺向他的胸口。',
      tip2: '先从窗台上拿一件凭据，再点图上它说的那个地方。丢对了地方，图就会变。',
      wrong: '这件凭据说的不是这里的事。',
      docs: [
        { id: 'acct', vol: 2, doc: 'd4', no: '卷三·家庭收支账页', who: '朱塞佩家', role: '每月交回家的钱' },
        { id: 'reply', vol: 2, doc: 'd3', no: '卷三·回信', who: '路易吉', role: '致朱塞佩' },
        { id: 'q1', vol: 4, doc: 'd1', no: '卷五·讯问摘录', who: '朱塞佩·卡罗洛', role: '检票员' },
        { id: 'legal', vol: 3, doc: 'd2', no: '卷四·法医鉴定意见', who: '司法医师', role: '折叠刀与创伤比对' },
        { id: 'press', vol: 3, doc: 'd5', no: '卷四·晨报', who: '《巴勒莫晨报》', role: '凶手难道穿着铁路制服' }
      ],
      pieces: {
        k_ledger: { type: 'word', name: '多出来的钱从前一年四月就有' },
        k_seen: { type: 'word', name: '「你见过我用刀的」' },
        k_guard: { type: 'word', name: '交代的只是别让人靠近包厢和平台' },
        k_knew: { type: 'word', name: '「我就猜到要出事」' },
        k_legal: { type: 'word', name: '「不足以认定其为本案凶器」' }
      },
      picks: [
        { doc: 'acct', find: '140 ／ 123', piece: 'k_ledger' },
        { doc: 'reply', find: '你见过我用刀的', piece: 'k_seen' },
        { doc: 'q1', find: '别让任何人靠近五号包厢', piece: 'k_guard' },
        { doc: 'q1', find: '我就猜到要出事', piece: 'k_knew' },
        { doc: 'legal', find: '不足以认定其为本案凶器', piece: 'k_legal' }
      ],
      spots: {
        luigi: { name: '路易吉', on: 'knifeL', before: '制动员。在包厢里，握着刀刺向诺塔的胸口。', after: '制动员。中间多了一道包厢的门，他站在门外的过道上。' },
        knifeL: { name: '路易吉手里的刀', before: '折叠刀，刀尖对着诺塔的胸口。', after: '折叠刀垂在他手边，不再对着诺塔。' },
        nota: { name: '诺塔', on: 'all', before: '在包厢里，身子往后仰，眼睛睁着，刀尖对着胸口。', after: '还在包厢里。制住他、对他动手的，是两个黑影。' },
        giuseppe: { name: '朱塞佩', on: 'split', before: '检票员。在包厢里，从背后制住诺塔。', after: '检票员。中间多了一道包厢的门，他站在门外的过道上守着。' },
        m_nota: { name: '朱塞佩想的：诺塔和沾血的钱袋', mind: true, before: '同一幅画里，诺塔闭着眼的脸，旁边一只沾血的钱袋。', after: '诺塔的脸淡掉了。' },
        m_knife: { name: '朱塞佩想的：握刀的手', mind: true, before: '一只穿制服的手握着刀。', after: '（淡成一个空框，随后整幅消失）', gone: true }
      },
      bubble: {
        luigi: '握刀的手，诺塔。', luigiQ: '诺塔。（握刀的手淡掉了）',
        giuseppe: ''
      },
      steps: [
        { piece: 'k_ledger', spot: 'm_nota', flag: 'm_money',
          cap: '警察局说这是买凶杀人的钱。可是账页上多出来的钱从一八九二年四月就开始了，那时离命案还有十个月，是跟着路易吉的班分来的。只有一月那一百里拉和这趟车有关，朱塞佩说那是叫他拦人的钱，没有一份文书说是叫他杀人的。' },
        { piece: 'k_seen', spot: 'm_knife', flag: 'm_knife',
          cap: '路易吉在回信里写的是「你见过我用刀的」。动刀的是路易吉，朱塞佩是在旁边看见的人，没有一份文书说他自己拿过刀。' },
        { piece: 'k_knew', spot: 'm_nota', flag: 'm_nota',
          cap: '朱塞佩见报酬给得特别多，猜到那趟车要出事，看见一地的血才想到出了人命。他说自己事先不知情，卷里没有能驳倒这句话的证据。' },
        { piece: 'k_guard', spot: 'giuseppe', flag: 'split',
          cap: '照朱塞佩的供述，交代给他的只是别让任何人靠近五号包厢，也别让人在平台上停留。他守在门外，没有进去。' },
        { piece: 'k_legal', spot: 'knifeL', flag: 'knifeL',
          cap: '法医说这把刀可能造成一部分刺创，可是不足以认定它就是凶器，刀柄缝里的血也说不清来源和时间。全卷没有一份证据说路易吉进过五号包厢。' }
      ],
      auto: '文书都用完了。诺塔身后浮出两个黑影：照路易吉自己的供述，在特尔米尼上车的还有两个人，卷里却没有一份文书查到他们头上。',
      end: [
        { text: '图改完了再看，这两个人要分开说。' },
        { text: '路易吉脱不了干系：十月那一晚刺伤人的是他，逼朱塞佩接下差事的是他，在特尔米尼拖住列车的也是他。' },
        { text: '朱塞佩却未必：他见过路易吉用刀，分过来路不明的钱，被逼着守住包厢和平台，也猜到那趟车要出事，可是没有一份文书说他知道那是去杀人。' },
        { text: '然而警察局检举的罪名是谋杀。要定这个罪，得证明路易吉进包厢动了手，或者他明知是杀人还去帮忙，这两样卷里都拿不出来。' },
        { text: '所以路易吉虽有牵连，谋杀这一条却证不成。起诉庭的裁定，一个月后下来了。' },
        { text: '', paper: { title: '裁定', sub: '巴勒莫上诉法院起诉庭　一八九三年七月', paras: [
          '本庭裁定，对路易吉·卡鲁索、朱塞佩·卡罗洛不予起诉，二人就本案予以释放。现有证据不足以认定二人犯谋杀罪，依刑事诉讼法典第四百三十四条，应作此裁定。',
          '二人的供认，只能证明拖延列车、把守包厢，不能证明二人动手，也不能证明二人明知对方要杀人。法医并未认定路易吉的刀是凶器。登车的两名男子是谁，至今没有查明。持用伪钞、刺伤他人，应另案办理，不能拿来证明杀人。',
          '故本案不予起诉。日后如有新证据，仍可依法追究。'
        ] } }
      ]
    },
    sandboxVolIndex: -1,                               // 本宗无沙盘（跨页）卷
    ending: { next: 3, href: 'archive.html?case=3', delay: 3200, passage: { no: 'II', step: 2 } }       // 占位：全宗封缄后暂回主菜单，留作将来接第三宗
  };
})(window);
