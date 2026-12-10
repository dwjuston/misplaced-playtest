/* ===========================================================
   错置 / Misplace — 第337次列车案发行程（卷四　原卷三，与命案卷换位后）·铁路勘车沙盘 数据
   「速记」机制：每份文书点「速记」→ 其相关的 地形/事件/经手人 从文书飞入卡片栏
   （卡片栏初始隐藏，首次速记才出现）。带 * 者为正确项，需点选后放到 anchor 指定位置；
   其余为干扰件，应留卡片栏不放。
     item.doc = 来源文书 id（决定该文书速记时飞出哪些卡）
     event.anchor = {kind:'station',id} | {kind:'segment',seg} | null(干扰)
     head.target  = {kind:'station',id} | {kind:'event',id}
   文书 = archive-vols.js 的 VOLUMES[3].docs（r1..r8，换位后）+ 本文件 extraDocs（投诉信 complaint）。
   =========================================================== */
const SANDBOX_L3 = {
  meta: {
    name: { zh: '第337次列车案发行程', en: 'Train No. 337 — Day of the Incident' },
    fascicolo: 'FASCICOLO IV',
    title: { zh: '第337次列车案发事件表', en: 'Train No. 337 — Incident Timeline' },
    sub: { zh: '复原 337 次列车　当日行程', en: 'Reconstruct Train 337’s route that day' },
    tip: '',
    openToast: ''
  },

  stations: [
    { id: 's_sciara',    zh: '夏拉',     en: 'SCIARA' },
    { id: 's_termini',   zh: '特尔米尼', en: 'TERMINI' },
    { id: 's_trabia',    zh: '特拉比亚', en: 'TRABIA' },
    { id: 's_altavilla', zh: '阿尔塔维拉', en: 'ALTAVILLA' },
    { id: 's_palermo',   zh: '巴勒莫',   en: 'PALERMO' }
  ],
  order: ['s_sciara', 's_termini', 's_trabia', 's_altavilla', 's_palermo'],

  /* 地形道具（段中点、压轨道上）。隧道绑「行车报告(r5)」速记、桥梁绑「投诉申请」。
     黑隧道旧闻(r1)仍为纯阅读，提供隧道所在(特尔米尼—特拉比亚)线索，但不速记飞出词条。 */
  terrain: [
    { id: 't_tunnel', zh: '隧道', en: 'Tunnel',      seg: 1, doc: 'r5' },
    { id: 't_bridge', zh: '桥梁', en: 'Bridge',      seg: 2, doc: 'complaint' }
  ],

  /* 事件卡。站点事件→轨道上方线；段事件→轨道下方线。
     未售一等票(原 ev_unsold/绑 r3) 与 列车超载干扰(原 ev_overload/绑 r1) 已删：
     r1「黑隧道旧闻」、r3「售票记录」改为纯阅读文档，不再速记飞出任何词条。 */
  events: [
    { id: 'ev_delay',    label: { zh: '列车故障', en: 'Train Fault' },   anchor: { kind: 'station', id: 's_termini' }, doc: 'r4' },   /* 当班记事→特尔米尼站上事件；站长迪莱蒂挂此卡 */
    { id: 'ev_faint',    label: { zh: '旅客晕厥', en: 'Passenger Faints' },   anchor: { kind: 'segment', seg: 1 },          doc: 'r5' },
    { id: 'ev_missing',  label: { zh: '车厢血迹', en: 'Carriage Bloodstains' }, anchor: { kind: 'station', id: 's_palermo' }, doc: 'r6' },
    { id: 'ev_quarrel',  label: { zh: '口角争执', en: 'Argument' },       anchor: { kind: 'segment', seg: 2 },          doc: 'complaint' }
  ],

  /* 经手人。迪莱蒂贴在「列车故障」事件卡上；格雷科贴在「旅客晕厥」事件卡上。 */
  heads: [
    { id: 'hd_master',    label: { zh: '站长', en: 'Stationmaster' }, name: { zh: '迪莱蒂', en: 'Diletti' }, target: { kind: 'event', id: 'ev_delay' }, doc: 'r4' },
    { id: 'hd_conductor', label: { zh: '车长', en: 'Conductor' },    name: { zh: '格雷科', en: 'Greco' },   target: { kind: 'event', id: 'ev_faint' }, doc: 'r5' }
  ],

  map: {
    img: 'assets/map.jpg', w: 1170, h: 880,
    dots: [
      { x: 917, y: 660 },   // ① 夏拉（起）
      { x: 772, y: 441 },   // ② 特尔米尼
      { x: 567, y: 362 },   // ③ 特拉比亚
      { x: 371, y: 334 },   // ④ 阿尔塔维拉
      { x: 189, y: 293 }    // ⑤ 巴勒莫（终）
    ]
  },

  extraDocs: [
    {
      id: 'complaint', kind: 'letter',
      tag: { zh: '诉', en: 'Cpl.' },
      ck: { zh: 'RECLAMO', en: 'RECLAMO' },
      title: { zh: '投诉信', en: 'Complaint Letter' },
      cap: { zh: '三等车厢乘客　二月一日', en: 'Third-class passenger — 1 Feb.' },
      seal: { zh: '隆戈', en: 'Longo' },
      kicker: { zh: '致巴勒莫铁路管理处，', en: 'To the Palermo Railway Administration,' }, 
      paras: [
        { zh: '二月一日，我乘坐337次列车出行，途中遭到检票员诬陷。他谎称我在<em>颠簸路段</em>登上车厢平台，判定我违反铁路安全规章，当场没收了我的免票凭证。',
          en: 'On 1 Feb., the ticket inspector on Train 337 falsely accused me of using the platform on <em>rough track</em> and took my free pass.' },
        { zh: '我父亲是铁路工人，安全规章我很清楚，所以在列车驶入库雷里桥前，我就准备回座了，是检票员找茬，还要在阿尔塔维拉赶我下车。',
          en: 'My father works on the railway. I knew the rules and was returning to my seat approaching Curreri Bridge; it was the inspector who picked the quarrel, and even trying to put me off at Altavilla.' },
        { zh: '恳请贵部门查明实情，归还我的免票凭证。',
          en: 'I respectfully ask you to establish the facts and return my free pass.' }
      ]
    }
  ],

  /* 疑点环节（复原通车之后）：本子里的纸条拖到地图上对应的地方。target＝该贴的那处（站名 / 桥 / 隧道的 id；事件卡旁不设位置，用户 2026-12-10）；target 为空＝扰乱纸条，留在本子里。
     文字与归档页 VOL_3.doubts 同一批。 */
  doubts: [
    { id: 'p1', target: 't_bridge',   text: { zh: '还没到桥，检票员为什么急着赶人？', en: 'Not yet at the bridge — why was the ticket inspector in such a hurry to move him on?' } },
    { id: 'p2', target: 's_termini',  text: { zh: '嗯，不应该有乘客在此站进入一等车厢。', en: 'Hm. No passenger should have entered first class at this station.' } },
    { id: 'p3', target: 's_palermo',  text: { zh: '诺塔是在哪一站消失的？', en: 'At which station did Notarbartolo vanish?' } }
  ],

  docsFrom: 3,     // 站务文书 VOL_3(r1..r8) 与命案卷换位后，位于 VOLUMES 数组索引 3
  excludeDocs: ['r2', 'r7', 'r8'],   // 沙盘只读 6 份：删 r2(桥梁通行限制)、r7(敬告旅客)、r8(铁路走私案)。VOL_3 数据原样保留，不影响归档「案卷总览」
  volIndex: 3      // 完成本卷对应的卷索引（写存档完成键，与归档引擎同一契约）—— 换位后沙盘=第四卷
};
