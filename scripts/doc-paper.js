/* 文书用什么纸(全五宗统一的一张表)。
   纸的种类:
     press-local  地方报(正规报纸)
     press-pal    小报·帕里佐罗一方的
     press-tab    小报·不是帕里佐罗一方的
     gov          公文(政府机构、法院、检察官公署、监狱等)
     police       警局(警察局、宪兵站、司法警察处的笔录/报告/通告/扣押记录)
     bank         银行(西西里银行各部门;证券经纪事务所的单据也算这一类)
     note         便笺(小张信笺或卡片)
     note-torn    随手撕下的一页
     note-leaf    簿册页(从线装的记事簿、登记簿上裁下或扯下的一页,订口留着缝线孔)
   没列在表里的文书(私人信件、铁路公司内部文件、商会商行的函件等)用原来的纸。
   表按「宗 → 卷(该宗 volumes 数组里的下标,从 0 起) → 文书 id」填;加载时把结果写到每份文书的 paper 字段上,
   引擎渲染文书卡时带上 pp-<种类> 这个类(样式在 archive.html 里「文书用纸」一段)。
   要改某份文书的纸,只改这张表。必须在各宗 archive-vols*.js 之后加载。 */
(function (w) {
  var T = {
    1: {                                   // 宗一(volumes 的顺序是 卷一、卷二、命案勘查、案情线索、笔录)
      2: { m1: 'police', m2: 'police', m3: 'gov', m4: 'press-local', m5: 'press-local', m6: 'press-local' },
      3: { r1: 'press-local', r6: 'note-leaf', r8: 'press-local' },          // r6 站务记事:从站务记事簿上取下的一页
      4: { w1: 'police', w2: 'police', w3: 'police', w4: 'police', w5: 'police', w6: 'police', w7: 'police' }
    },
    2: {
      0: { d2: 'police', d3: 'police', d4: 'police', d5: 'police' },
      1: { d2: 'note-torn', d5: 'police', d7: 'police', d8: 'note', d9: 'press-local' },   // d2 约见便条:撕下来的一角;d8 伦蒂尼的谢笺:便签
      3: { d1: 'police', d2: 'gov', d3: 'police', d4: 'gov', d5: 'press-local', d6: 'press-tab', d7: 'press-tab' },
      4: { d1: 'gov', d2: 'gov' }
    },
    3: {
      0: { d1: 'gov', d4: 'gov', d5: 'press-tab' },
      1: { d1: 'gov', d2: 'gov', d3: 'press-pal', d6: 'police', d7: 'gov' },
      2: { d7: 'press-pal' },
      3: { d1: 'police', d2: 'police', d3: 'police', d4: 'police', d7: 'press-local', d9: 'press-pal', d10: 'press-tab' },
      4: { d2: 'press-pal', d3: 'press-pal', d4: 'press-pal', d5: 'press-pal', d7: 'press-tab', d8: 'press-tab', d9: 'gov', d10: 'press-pal' }
    },
    4: {
      0: { d1: 'gov', d2: 'gov', d4: 'bank', d6: 'gov' },
      2: { d1: 'bank', d2: 'bank', d3: 'bank', d4: 'bank', d5: 'bank', d6: 'bank', d7: 'bank' },
      3: { d2: 'police', d4: 'gov', d5: 'police' },
      4: { g1: 'bank', g2: 'bank', g3: 'bank', g4: 'bank', g5: 'bank', g6: 'bank', g7: 'gov' }
    },
    5: {
      0: { x1: 'press-local', d1: 'police', d2: 'press-local', d3: 'police', d4: 'police', d5: 'police', d6: 'press-local', d7: 'gov' },
      2: { x1: 'police' }
    }
  };
  var C = w.MP_CASES || {};
  Object.keys(T).forEach(function (n) {
    var vols = (C[n] && C[n].volumes) || [];
    Object.keys(T[n]).forEach(function (vi) {
      ((vols[vi] || {}).docs || []).forEach(function (d) { var p = T[n][vi][d.id]; if (p && !d.paper) d.paper = p; });
    });
  });
  w.MP_DOC_PAPER = T;
})(window);
