function __mpNav(scene, fallback){
  // 在游戏壳(index.html)里：发消息让壳切换 iframe。
  try{ if(window.parent && window.parent!==window){ window.parent.postMessage({mpNav:scene},'*'); } }catch(e){}
  // 兜底：若父窗口不是壳（预览 / 单开场景，没人接 mpNav），本帧直接跳同级文件。
  // 若真在壳里被换掉，本页随即卸载，下面这个延时不会执行——两种情形都正确。
  if(fallback){ setTimeout(function(){ try{ window.location.href = fallback + (fallback.indexOf('?')<0?'?':'&') + '_=' + Date.now(); }catch(e){} }, 400); }   // 加时间戳防开发预览缓存旧 HTML（打包版 no-store + 按 '?' 前取文件，无副作用）
}
function __mpQuit(){   // 退出游戏：在壳里→通知壳关窗(Electron→退出程序)；独立打开→直接关
  try{ if(window.parent && window.parent!==window){ window.parent.postMessage({mpQuit:true},'*'); return; } }catch(e){}
  try{ window.close(); }catch(e){}
}
/* ===========================================================
   错置 / Misplace — 卷宗归档 v2「占位动效」交互逻辑
   流程：拆封 → 错层平铺 → 滚轮翻面 → 入阅读区(≤2) → 拖拽交换
         → 选件归档飞入 → 一笔画(深蓝麻绳) → 打包封缄盖戳
   =========================================================== */
(function () {
  'use strict';

  /* ---------- 缩放 ---------- */
  const canvas = document.getElementById('canvas');
  /* 画面不许自己滚:画布是 overflow:hidden,但右边抽板(手记右页)、左边抽板(画本)都在画布之外,浏览器在拖东西到边上、或给那边的东西聚焦时会悄悄把画布横向滚过去
     ——整张桌子错开一截,拖着的筒也不跟光标(用户 2026-12-24)。一滚就拨回 0。 */
  canvas.addEventListener('scroll', () => { if (canvas.scrollLeft) canvas.scrollLeft = 0; if (canvas.scrollTop) canvas.scrollTop = 0; });
  function fit() { canvas.style.transform = 'scale(' + Math.min(innerWidth / 1920, innerHeight / 1080) + ')'; }
  addEventListener('resize', fit); fit();

  /* ---------- 进场揭幕 ----------
     画布初始 opacity:0（见 archive.html #canvas）。fit() 已同步把缩放（transform:scale）打好，
     再等首屏两张图（桌面背景 + 卷宗包）解码完成才淡入 .ready，
     彻底消除“未缩放小图 → 放大 → 图片才出现”的切场闪跳。安全兜底 1.2s 必揭幕。
     若带 mp_archive_entrance=slide 标记（仅 opening 推门进归档时设），加 .enter-slide：
     桌面小幅自上滑落到位；入场结束后撤掉该类，避免 resize 时缩放被 transition 带着动。 */
  (function reveal() {
    let slide = false;
    try { slide = localStorage.getItem('mp_archive_entrance') === 'slide'; if (slide) localStorage.removeItem('mp_archive_entrance'); } catch (e) {}
    if (slide) canvas.classList.add('enter-slide');
    let done = false;
    const show = () => {
      if (done) return; done = true;
      requestAnimationFrame(() => {
        canvas.classList.add('ready');                                   // 渐显（带 enter-slide 时为 .3s 快淡入，桌面先现于上方 -44px）
        if (slide) {
          setTimeout(() => canvas.classList.add('settled'), 200);        // 现身后再自上滑落到位，避免滑落被黑场盖住
          setTimeout(() => canvas.classList.remove('enter-slide', 'settled'), 1100);
        }
      });
    };
    const safety = setTimeout(show, 1200);
    const urls = [((window.__resources || {}).deskPng || 'assets/desk3.png'),
                  ((window.__resources || {}).bundlePng || 'assets/bundle.png')];
    let pending = urls.length;
    urls.forEach(u => {
      const im = new Image(); im.src = u;
      (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => {
        if (--pending <= 0) { clearTimeout(safety); show(); }
      });
    });
  })();

  /* 兜底揭幕：后台/隐藏标签会暂停 rAF 与 CSS 过渡，上面的淡入永不生效 → 画布卡在 opacity:0 = 黑屏。
     这里用 setTimeout（后台也触发）在 1.4s 后若仍不可见则硬显示（去过渡、直接 opacity:1）。 */
  setTimeout(() => {
    if (!canvas.classList.contains('ready') || getComputedStyle(canvas).opacity === '0') {
      canvas.classList.add('ready'); canvas.style.transition = 'none'; canvas.style.opacity = '1';
    }
  }, 1400);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && getComputedStyle(canvas).opacity === '0') {
      canvas.classList.add('ready'); canvas.style.transition = 'none'; canvas.style.opacity = '1';
    }
  });

  const $ = id => document.getElementById(id);

  /* 棋盘格序号：圈号 → 手写体阿拉伯数字（样式见 .hand-no，颜色沿用原规则） */
  const HAND_NOS = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳';
  function handNo(no) { const i = HAND_NOS.indexOf(no); return i >= 0 ? String(i + 1) : no; }

  /* 序号字号：格子尺寸固定，不做自适应——单位数 .62×格宽，双位数 .40×格宽（恒定值） */
  function handNoFs(str, cellPx) {
    str = String(str); if (!/^\d+$/.test(str)) return null;
    return cellPx * (str.length > 1 ? 0.40 : 0.62);
  }
  function fitHandNo(el, cellPx) {                          // 就地放大某序号元素
    const fs = handNoFs(el.textContent || '', cellPx);
    if (fs != null) { el.style.fontSize = fs.toFixed(1) + 'px'; el.style.lineHeight = '1'; }
  }

  /* 新手引导事件钩子：无引导模块(window.__mpTut)时为空操作，不影响任何逻辑 */
  function emitTut(name, data){ if (D2) return; try{ if(typeof window.__mpTut === 'function') window.__mpTut(name, data || {}); }catch(e){} }   // 新桌面(desk2)不跑旧引导

  /* ---------- 区块坐标（canvas 局部，px） ---------- */
  const STAGE = { left: 266, top: 100, w: 684 };           // 暂存区：左266(卷宗包右+50)、右950(对齐阅读右)
  const PSCALE = 0.76;                                      // 暂存/卷宗包等比压矮，把高度让给阅读区
  const FILE = { w: 213, h: 288 };
  const RFILE = { w: 265, h: 367 };                        // 阅读卡逻辑尺寸（加宽→每行更多词，仅阅读态）
  const RSCALE = 1.5;                                       // 阅读区缩放（配合更大逻辑卡）
  const RW = RFILE.w * RSCALE, RH = RFILE.h * RSCALE;
  const READ = { left: 50, top: 370, w: 900, h: 610, gap: 44 };  // 左贴框、上抬、加宽加高（+12.5%/边）
  const READ_PADX = (READ.w - (RW * 2 + READ.gap)) / 2;
  const READ_PADY = (READ.h - RH) / 2;
  const RSLOT = [
    { left: READ.left + READ_PADX, top: READ.top + READ_PADY },
    { left: READ.left + READ_PADX + RW + READ.gap, top: READ.top + READ_PADY }
  ];
  let CSCALE = 0.62;                                       // 归档格缩放（随格子尺寸动态）
  const MSCALE = 0.554;                                    // 卷二：站点上的文书缩放（约 118×160）
  const MAPST = { w: 880, h: 662, top: 109 };              // mapStage 尺寸及其在 board-wrap 内的顶部偏移
  const BOARD = { left: 990, top: 100, size: 880 };        // 右移 50 贴右框（与阅读区中间仍 40）
  const GAP = 16;                                          // 格子间距（棋盘局部 px）
  const FIT_DENSE = 0.72;                                  // 缩放低于此值 → 密集模式（大编号 + 图例带）

  /* ===== 新归档桌面（desk2）：见 docs/归档机制重构-规格.md =====
     比例取「沙盘卷反过来」：左＝候选区 1170 宽（文书只排一行、宽度统一、高度随全文），
     右＝窄栏 500 宽（卷宗包 + 打孔机与标签架；配对全对后换成法官的本子）。四边留边 100、中缝 50。
     归档＝给文书挂标签（文书始终留在桌上，标签缀在上沿）；疑点纸条贴在文书下沿。
     仅标准网格卷启用；地图卷(map)/七格复原卷(restore)/质证卷(trial)/宗一卷一(新手引导绑旧交互) 沿用旧布局。
     调试：URL 加 ?desk=old 整页退回旧布局对照。 */
  const DESK2_ON = true;   // 2026-12-10 用户:一笔画已剔除,?desk=old 旧桌面入口关掉(旧代码暂留,不再可达)
  let D2 = false;                                          // 当前卷是否走新桌面（loadVolume 置位）
  const DESK = { left: 100, top: 100, w: 1170, h: 880 };   // 候选区（沙盘大板的宽度，放到左边）
  const DCARD_W = 515;                                     // 候选大卡统一宽度（字号放大 1.5 倍后的卡宽）；高度按全文实测（deskSize），超过 DESK.h 的沿用折角翻页
  const TUBE_OUT = { x: 1580, y: 60 };                     // desk2 气动邮管·送达支管的管端：躺着的胶囊从这里滑出一截，等玩家拖走（俯视看不到管口）
  const CAP_R = 36;                                        // 壳子竖起来后（俯视是个圆）的半径
  const RACK_N = 7;   /* 2026-12-24 再改成 7 座(用户:「减到七只筒」),座距 103,上下对称,架框 173..907,不进邮管的高度 */                                         // 邮筒架:全局都是 8 个座(用户 2026-12-24 定;先前试过 11、10)。筒多于 8 只的卷(宗二卷二、宗三卷四、卷五各 10 只)多出来的立在桌上
  const DOCK = { x: 1216, top: 231, pitch: 103, x0: 1150, x1: 1290 };   /* 2026-12-24 改:架子上沿不进邮管垂下来的那一段高度(管口网兜垂到约 167),8 座改从 232 起、座距 98,下沿仍贴桌垫下沿(架框 174..976) */   // 座间距 108:8 座上下撑满桌垫(7×108+116=872),筒与筒之间留 28,掀开的盖子不碰上面那只
  const LAB = { bx: 1306, ux: 1425, w: 290, h: 54, snap: 96, sideL: 1320, sideT: 100 };   // 标签牌：bx=绑在壳子旁时的左缘；ux=还没绑时的左缘（290 宽的牌在右栏 1320..1820 里居中）；snap=牌子左缘离壳子旁多近算进了热区
  const FORM = { pad: 12, head: 56, foot: 64 };              // 公文纸：原文书四周露出的边、抬头栏高、底部留白（疑点纸条就吸在这块空白上）——文书「登记」后贴在这张纸上
  const DOC_MAX = DESK.h - FORM.pad - FORM.head - FORM.foot - 20;   // 一份文书在桌上最高多高：从一开始就给公文纸的抬头、留白和边让出位置（再上下各留 10），所以登记时原文书一点不用变
  const DESK_L = 104;                                      // 文书卡左缘的界线（让开左边的邮管）
  const TUBE_WOOD_X = 1336;                                 // 不经拖动上架的筒在架子满了时立在这儿(架子右边的木桌面)
  const DESK_R = 1160;                                     // 文书卡右缘的界线：贴到置物架左缘（1168）跟前。盖子现在朝右上掀，架子左边不用再给它留地方
  const DESK_CLAMP = { x0: DESK_L, x1: DESK_R - DCARD_W, y0: DESK.top + 4, y1: DESK.top + DESK.h - 4 };   /* 上下各收进桌垫 4(和左缘一样):原先是 92 / 988,文书会探出桌垫边 8(用户 2026-12-24:文书不要超出桌垫边缘) */   // 文书可拖放的范围：左不盖邮管、右不盖壳子那一列，上下不出阅读区（y1 是卡「下沿」的上限）
  const DESK_VER = 8;                                      // 桌面版式代号：存档里的文书落点只在同代时沿用
  let deskSize = {};                                       // id -> {h, paged}：每份文书在 DCARD_W 宽下显示全文所需的卡高

  let CELL = { w: 150, h: 188 };                          // 命中判定半宽高（随格子尺寸动态）
  let GEO = { cw: 150, ch: 188, scale: 1, colX: null, rowY: null };

  /* ---------- 多卷：当前卷的数据与棋盘（由 loadVolume 注入） ----------
     棋盘 = 任意 cols×rows 网格；必达格由 board.archives[] 指定（含 order）。
     一笔画：从 order 最小的必达起笔，按 order 升序经各必达，走遍全部格，
             终于 order 最大的必达。 */
  let VOL = null;            // 当前卷配置
  let CAT = null;            // 目录
  let DOCS = [];            // 文书
  let CORRECT = {};         // 判定真值
  let NODES = [];           // 棋盘节点
  let ARCHIVE_NODES = [];   // 必达格（按 order 升序）
  let startNode = null, endNode = null;
  const nodeById = id => NODES.find(n => n.id === id);
  const entryById = id => ((CAT && CAT.entries) || []).find(e => e.id === id);
  const adjacent = (a, b) => Math.abs(a.col - b.col) + Math.abs(a.row - b.row) === 1;
  const isMap = () => !!(VOL && VOL.board && VOL.board.mode === 'map');   // 地图模式（卷二）
  const isRestore = () => !!(VOL && VOL.board && VOL.board.mode === 'restore');
  const REST_DOC = '_rest';                                   // 复原卷（新桌面）里那封受损的信：和别的文书一样装在筒里送来，立上架后右栏摊开补字；补齐后卷面换成完整的信，飞进墙上的事件簿
  const isRestD2 = () => D2 && isRestore();   // 七格复原模式（宗四卷五）：走正常文书流程,右板=复原UI,无棋盘格
  let MAP_POINTS = [];       // 地图模式站点节点（= ARCHIVE_NODES）
  let mapReady = false;      // 手卷全开后才允许放置（task7 手卷模块管理）
  let routeLine = null;      // 地图路线 polyline（旧·保留引用）
  let mapSegs = [];          // 地图路线·逐段（相邻站之间一段），按前缀逐段连通
  let mapDrawn = 0;          // 已连通的段数（从起点起的连续前缀）
  let mapStroking = false;   // 地图卷「一笔自走」进行中

  /* 由卷配置计算统一格子尺寸 + 居中坐标。
     board.fit = {cols,rows} 时按该「上限网格」定尺寸（多关共用同一格子大小）；
     否则按本卷 cols/rows 自适应。 */
  function computeGeo(vol) {
    const b = vol.board;
    if (b.mode === 'map') {                                  // 地图模式：无网格，给最小可用 GEO（cw/ch 非零防 NaN）
      const SW = BOARD.size, mh = SW * b.map.h / b.map.w;
      return { cw: 104, ch: 40, scale: 1, colX: null, rowY: null, map: true, mapH: mh, mapTop: (SW - mh) / 2 };
    }
    if (!b.cols) return { cw: 104, ch: 130, scale: 1, colX: [], rowY: [] };   // 复原卷（新桌面）：没有格子
    const cap = b.fit || { cols: b.cols, rows: b.rows };
    let cw = (BOARD.size - GAP * (cap.cols + 1)) / cap.cols;
    let ch = cw * (188 / 150);
    const maxCh = (BOARD.size - GAP * (cap.rows + 1)) / cap.rows;
    if (ch > maxCh) { ch = maxCh; cw = ch * (150 / 188); }
    const pitchX = cw + GAP, pitchY = ch + GAP;
    const gridW = b.cols * cw + (b.cols - 1) * GAP;
    const gridH = b.rows * ch + (b.rows - 1) * GAP;
    const startX = (BOARD.size - gridW) / 2 + cw / 2;
    const startY = (BOARD.size - gridH) / 2 + ch / 2;
    const colX = [], rowY = [];
    for (let c = 1; c <= b.cols; c++) colX.push(startX + (c - 1) * pitchX);
    for (let r = 1; r <= b.rows; r++) rowY.push(startY + (r - 1) * pitchY);
    return { cw, ch, scale: cw / 150, colX, rowY };
  }

  /* 由卷配置生成棋盘节点 */
  function buildGeometry(vol) {
    const b = vol.board;
    if (D2) return (b.archives || []).slice().sort((a1, a2) => a1.order - a2.order).map(a => ({   // 新桌面：必达格 = 一张张标签（无棋盘坐标）
      id: 'c' + a.col + '_' + a.row, kind: 'archive', col: a.col, row: a.row, x: 0, y: 0,
      no: a.no, tag: a.tag, entry: a.entry, order: a.order, role: 'mid' }));
    if (b.mode === 'restore') return [];                     // 七格复原模式：无棋盘格（右板为复原UI）
    if (b.mode === 'map') {                                  // 地图模式：由 board.points 造站点节点
      const SW = BOARD.size, mh = SW * b.map.h / b.map.w, top0 = (SW - mh) / 2;
      return b.points.map(p => ({
        id: p.id, kind: 'point', doc: p.doc, entry: p.entry, order: p.order, role: p.role,
        no: p.no, station: p.station, tag: p.tag,
        mx: p.x / b.map.w * 100, my: p.y / b.map.h * 100,     // 标记在地图内百分比
        x: p.x / b.map.w * SW, y: top0 + p.y / b.map.h * mh   // 板局部像素（飞入卡片落点）
      }));
    }
    const cols = b.cols, rows = b.rows;
    const cx = c => GEO.colX ? GEO.colX[c - 1] : (b.colX ? b.colX[c - 1] : (BOARD.size / cols) * (c - 0.5));
    const cy = r => GEO.rowY ? GEO.rowY[r - 1] : (b.rowY ? b.rowY[r - 1] : (BOARD.size / rows) * (r - 0.5));
    const arc = {}; b.archives.forEach(a => { arc[a.col + ',' + a.row] = a; });
    const nodes = [];
    for (let r = 1; r <= rows; r++) for (let c = 1; c <= cols; c++) {
      const a = arc[c + ',' + r], id = 'c' + c + '_' + r;
      if (a) nodes.push({ id, kind: 'archive', col: c, row: r, x: cx(c), y: cy(r),
        no: a.no, tag: a.tag, entry: a.entry, order: a.order, role: a.role || 'mid' });
      else nodes.push({ id, kind: 'slot', col: c, row: r, x: cx(c), y: cy(r) });
    }
    return nodes;
  }
  /* 当前未访问的必达里 order 最小者（决定下一个允许进入的必达） */
  function nextArchiveOrder() {
    let min = Infinity;
    ARCHIVE_NODES.forEach(a => { if (!state.visited.includes(a.id) && a.order < min) min = a.order; });
    return min;
  }
  /* 文书卡上的拉丁标签 */
  const CK_LABEL = {
    letter: 'LETTERA', ticket: 'BIGLIETTO', news: 'GAZZETTA', regulation: 'REGOLAMENTO',
    register: 'REGISTRO', report: 'RAPPORTO', note: 'VERBALE', notice: 'AVVISO',
    guide: 'GUIDA TURISTICA', transcript: 'INTERROGATORIO'
  };
  /* 官方机构文书（保留右下火漆章）：警署/司法/法医/站务记录、票务·当班簿、行车报告、
     规章、告示、问询笔录。家书、车票、观光手册、报纸皆非官方。个别文书可用 official:false 强制排除
     （如「西西里日报」kind 虽为 note，实为报纸）。 */
  const OFFICIAL_KINDS = { note: 1, register: 1, report: 1, regulation: 1, notice: 1, transcript: 1 };
  function isOfficialDoc(d) { return !!(d && d.official !== false && OFFICIAL_KINDS[d.kind]); }
  function sealHTML(d) { return isOfficialDoc(d) ? '<div class="f-seal">' + (MP.L(d.seal) || MP.L(d.origin) || '') + '</div>' : ''; }

  /* ---------- 状态 ---------- */
  const state = {
    vol: 0,                   // 当前卷序号
    phase: 'closed',          // closed | spread | stroke | done
    pileOrder: [],            // 暂存区文件 id（slot 0..n-1，末位在最上）
    reading: [null, null],    // 阅读区两位
    loc: {},                  // id -> bundle|pile|reading|cell
    cellOf: {},               // id -> nodeId
    cellFill: {},             // nodeId -> id
    selected: null,           // 新交互：当前选中/预览的文书 id（唯一）；预览区=它，暂存缩略图=它高亮
    peek: null,               // 纯查看：选中某已填格文书后点阅读区 → 在阅读区只读预览该件（不改变落位）
    selPile: null,            // 【旧·废弃】选中的暂存件
    selRead: null,            // 【旧·废弃】选中的阅读件
    selCell: null,            // 【旧·废弃】选中的棋盘件
    locked: {},               // nodeId -> true（已验证正确，留存不可取回）
    badCells: {},             // nodeId -> true（验证不符，可取回）
    visited: [],              // 一笔画已连节点
    stroking: false,
    desk: {},                 // desk2：id -> {x,y,z} 候选区大卡的桌面位置（canvas 局部 px）与叠放序（z 大在上）
    deskFocus: null,          // 【已废】旧「峰」叠放规则的遗留字段，不再使用
    stage: 'tag',             // desk2：tag(挂标签) | lock(标签全对·锁定过渡) | doubt(贴疑点)
    doubtOf: {},              // desk2：docId -> slipId（贴在这份文书下沿的疑点纸条）
    off: {},                  // desk2：docId -> true（无关文书，已装壳送回）
    cap: {},                  // desk2：docId -> true（收在壳子里）；否则是摊开的
    filed: {},                // desk2：docId -> true（标签全部挂对后，这份文书已变成贴在公文纸上的样子，抬头＝它的标签）
    dock: [],                 // desk2：已竖在阅读区右侧那一列的壳子（按落位先后，序号＝第几格）
    tube: { at: [null, null, null], next: 0 }   // （at＝三个出口各自等着的那份） desk2：气动邮管——at=正停在送达口等取的那份；next=送达队列(pileOrder)里下一份的序号
  };
  /* desk2·两道自动门（规格 §6/§7）：标签全挂上即自动判 / 疑点贴够即自动判；软顶一句 → 再错 2 次 → 点名一份。各自一个计数器，进卷清零。 */
  let gate1 = { sig: '', fullWrong: 0, timer: null };
  let gate2 = { sig: '', fullWrong: 0, timer: null, bad: null };
  let deskZ = 10;             // desk2：叠放序计数——只有被碰的那张拿到新的最大值翻到最上，其余文书相对层级不变
  let readShownId = null;     // desk2：大字版当前出镜的文书 id
  const cellOK = nodeId => {
    const id = state.cellFill[nodeId];
    return !!id && CORRECT[id] === nodeById(nodeId).entry;
  };

  const fileLayer = $('fileLayer'), boardWrap = $('boardWrap');
  const fileEls = {};
  const nodeEls = {};

  /* ---------- 存档位：键名按当前激活存档位（1|2）命名 ----------
     开始界面(Opening)选定存档位后写入 missplaced_active_slot，本页据此读写对应位的存档。
     整页加载期间存档位不变（切换存档要经开始界面重新进入），故启动时解析一次即可。 */
  const SLOT_K = 'missplaced_active_slot';
  function curSlot() { try { const s = localStorage.getItem(SLOT_K); return (s === '1' || s === '2') ? s : '1'; } catch (e) { return '1'; } }
  /* 一次性迁移：旧版无存档位的键 → 存档位 1（保留老玩家进度） */
  (function migrateLegacy() {
    try {
      if (localStorage.getItem('missplaced_migrated_v2')) return;
      const la = localStorage.getItem('missplaced_archive_v1');
      const lp = localStorage.getItem('missplaced_progress_v1');
      const lc = localStorage.getItem('missplaced_curvol_v1');
      if (la != null || lp != null || lc != null) {
        if (la != null && localStorage.getItem('missplaced_s1_archive_v1') == null) localStorage.setItem('missplaced_s1_archive_v1', la);
        if (lp != null && localStorage.getItem('missplaced_s1_progress_v1') == null) localStorage.setItem('missplaced_s1_progress_v1', lp);
        if (lc != null && localStorage.getItem('missplaced_s1_curvol_v1') == null) localStorage.setItem('missplaced_s1_curvol_v1', lc);
        if (localStorage.getItem(SLOT_K) == null) localStorage.setItem(SLOT_K, '1');
      }
      localStorage.setItem('missplaced_migrated_v2', '1');
    } catch (e) {}
  })();
  const SL = curSlot();
  /* 宗(case)命名空间：第一宗沿用原键名(向后兼容老存档)，第二宗及以后加 _cN 段，使各宗进度互不覆盖。 */
  const CASE_NS = (window.MP_ACTIVE_CASE && window.MP_ACTIVE_CASE !== 1) ? ('_c' + window.MP_ACTIVE_CASE) : '';
  try { localStorage.setItem('missplaced_s' + SL + '_case_v1', String(window.MP_ACTIVE_CASE || 1)); } catch (e) {}   // 这个档位打到第几宗:主菜单「继续游戏」按它进对应的宗
  const ARCH_KEY = 'missplaced_s' + SL + CASE_NS + '_archive_v1';     // 已封缄完成的卷集合
  const PROG_KEY = 'missplaced_s' + SL + CASE_NS + '_progress_v1';    // 各卷半成品存档（摆放/锁定/阶段）
  const CURV_KEY = 'missplaced_s' + SL + CASE_NS + '_curvol_v1';      // 上次所在卷
  const META_KEY = 'missplaced_s' + SL + CASE_NS + '_meta_v1';        // 存档元信息（上次游玩时间，供开始界面展示）
  const SEEN_KEY = 'missplaced_s' + SL + CASE_NS + '_seen_v1';        // 已学会的机制集合（basic/stroke/scroll）
  const WP_KEY = 'missplaced_s' + SL + CASE_NS + '_winplay_v1';       // 宗末格子戏演到哪了(凭据/图上改掉的几处/各格摆的东西;{done:1}=演完了、正在换宗)
  const wpLoad = () => { try { return JSON.parse(localStorage.getItem(WP_KEY) || 'null'); } catch (e) { return null; } };
  const wpSave = o => { try { if (o == null) localStorage.removeItem(WP_KEY); else { localStorage.setItem(WP_KEY, JSON.stringify(o)); touchMeta(); } } catch (e) {} };
  const PEND_KEY = 'missplaced_s' + SL + CASE_NS + '_pendinter_v1';   // 待补播的卷末过场（由沙盘场景写入）
  /* 提示静默按「机制是否首次出现」计，不按卷数：
     basic = 拆封/取阅/归格（卷一）、stroke = 一笔画（卷一）、scroll = 地图手卷（卷二首次）。
     于是卷二的手卷提示不会因为“卷一已完成”而被一并关掉。 */
  function seenSet() { try { return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || '[]')); } catch (e) { return new Set(); } }
  function markSeen() { const s = seenSet(); for (let i = 0; i < arguments.length; i++) s.add(arguments[i]);
    try { localStorage.setItem(SEEN_KEY, JSON.stringify(Array.from(s))); } catch (e) {} }
  function touchMeta() { try { localStorage.setItem(META_KEY, JSON.stringify({ t: Date.now() })); } catch (e) {} }
  const completedSet = new Set();
  let progress = {};                            // volIdx -> 序列化半成品状态
  function loadArchive() {
    try { const raw = localStorage.getItem(ARCH_KEY); if (raw) JSON.parse(raw).forEach(i => completedSet.add(+i)); } catch (e) {}
    try { const p = localStorage.getItem(PROG_KEY); if (p) progress = JSON.parse(p) || {}; } catch (e) {}
    // 老存档迁移：没有机制集合但已完成过卷 → 按已完成卷的类型补记，避免提示重新冒出来
    try {
      if (localStorage.getItem(SEEN_KEY) == null && completedSet.size > 0) {
        const keys = ['basic'];
        completedSet.forEach(i => { const v = VOLUMES[i]; if (!v) return;
          keys.push(v.board && v.board.mode === 'map' ? 'scroll' : 'stroke'); });
        markSeen.apply(null, keys);
      }
    } catch (e) {}
  }
  function saveArchive() {
    try { localStorage.setItem(ARCH_KEY, JSON.stringify(Array.from(completedSet).sort((a, b) => a - b))); touchMeta(); } catch (e) {}
  }
  function saveProgressStore() { try { localStorage.setItem(PROG_KEY, JSON.stringify(progress)); } catch (e) {} }
  function saveCurVol() { try { localStorage.setItem(CURV_KEY, String(state.vol)); touchMeta(); } catch (e) {} }
  /* 仅在「拆封后未封缄」（spread / stroke）时保存半成品；封缄完成或未启封则清除该卷存档 */
  function persist() {
    if (!VOL) return;
    if (rereadActive) return;   // 重阅是非破坏性回看：全程不读写进度盘，杜绝把原卷进度覆盖/删空（含「已通关卷重阅时误删 progress」）
    const v = state.vol;
    const inProgress = (state.phase === 'spread' || state.phase === 'stroke') && !completedSet.has(v);
    if (!inProgress) {
      if (v in progress) { delete progress[v]; saveProgressStore(); }
      return;
    }
    progress[v] = {
      phase: state.phase,
      pileOrder: state.pileOrder.slice(),
      reading: state.reading.slice(),
      loc: Object.assign({}, state.loc),
      cellOf: Object.assign({}, state.cellOf),
      cellFill: Object.assign({}, state.cellFill),
      locked: Object.assign({}, state.locked),
      badCells: Object.assign({}, state.badCells)
    };
    if (isBook() && mb) { progress[v].desk = JSON.parse(JSON.stringify(state.desk)); progress[v].book = { open: mb.open, idx: mb.idx }; }
    if (D2) {   // desk2：桌面位置 / 阶段 / 疑点 / 弃置 随半成品同存
      progress[v].desk = JSON.parse(JSON.stringify(state.desk));
      progress[v].deskV = DESK_VER;
      progress[v].deskFocus = state.deskFocus;
      progress[v].stage = (state.stage === 'doubt' || askBusy) ? 'doubt' : ((retRun || looseRun) ? 'ret' : 'tag');   // ret＝正在收走没用上的文书（读档时直接算作已收走）
      progress[v].doubtOf = Object.assign({}, state.doubtOf);
      progress[v].off = Object.assign({}, state.off);
      progress[v].cap = Object.assign({}, state.cap);
      progress[v].filed = Object.assign({}, state.filed);
      progress[v].dock = state.dock.slice(); progress[v].seat = Object.assign({}, state.seat || {}); progress[v].free = Object.assign({}, state.free || {}); progress[v].lab = state.lab || null; progress[v].labAt = Object.assign({}, state.labAt || {}); progress[v].labZ = Object.assign({}, state.labZ || {});
      progress[v].tube = { at: state.tube.at.slice(), next: state.tube.next };
      if (isRestore()) { progress[v].rest = state.restSave || null; progress[v].restDone = !!state.restDone; }   // 复原卷：信里已取的词条/已填的空
    }
    saveProgressStore();
  }
  /* 载入某卷时尝试恢复半成品；恢复成功返回 true（此时该卷已拆封展开） */
  function restoreProgress(i) {
    const s = progress[i];
    if (!s || completedSet.has(i)) return false;
    if (s.phase !== 'spread' && s.phase !== 'stroke') return false;
    if (D2 && s.deskV !== DESK_VER) return false;   // desk2 版式换代（旧布局/夹子版/卷轴版的半成品）：不沿用，按新卷重新开始
    state.phase = s.phase;
    state.pileOrder = (s.pileOrder || []).slice();
    state.reading = (s.reading || [null, null]).slice();
    state.loc = Object.assign({}, s.loc);
    state.cellOf = Object.assign({}, s.cellOf);
    state.cellFill = Object.assign({}, s.cellFill);
    state.locked = Object.assign({}, s.locked);
    state.badCells = Object.assign({}, s.badCells);
    // 防御：补全缺失 + 剔除跨卷污染。旧存档 / 调试跳卷可能让某件的 cellOf 指向别卷节点，
    // 该格子在本卷不存在 → relayout 取 node.x 时会崩成黑屏。此处把这类脏件退回暂存并清掉对应格记录。
    DOCS.forEach(d => {
      if (state.loc[d.id] === 'cell') {
        const cid = state.cellOf[d.id];
        if (!nodeById(cid)) {
          delete state.cellOf[d.id];
          if (cid != null) { delete state.cellFill[cid]; delete state.locked[cid]; delete state.badCells[cid]; }
          state.loc[d.id] = 'pile';
          if (state.pileOrder.indexOf(d.id) === -1) state.pileOrder.push(d.id);
        }
      }
      if (!state.loc[d.id]) state.loc[d.id] = 'bundle';
    });
    /* 卷里的文书/目录改过以后(撤掉一件、少一格),旧存档里还记着那一件:它已不在桌上,玩家揭不掉也挪不走,两道门就永远判错
       (用户 2026-12-19 实测:宗三卷三撤掉《匪患扰市》后,三条疑点贴对了仍判有错)。读档时把指向不存在的文书/格子的记录清掉。 */
    { const has = id => DOCS.some(d => d.id === id);
      Object.keys(state.cellOf).forEach(id => { const cid = state.cellOf[id]; if (!has(id) || !nodeById(cid)) { delete state.cellOf[id]; if (state.cellFill[cid] === id) delete state.cellFill[cid]; } });
      Object.keys(state.cellFill).forEach(cid => { if (!nodeById(cid) || !has(state.cellFill[cid])) delete state.cellFill[cid]; });
      Object.keys(state.loc).forEach(id => { if (!has(id)) delete state.loc[id]; });
      state.pileOrder = state.pileOrder.filter(has); }
    if (isBook()) { state.desk = (s.desk && typeof s.desk === 'object') ? JSON.parse(JSON.stringify(s.desk)) : {}; mbSaved = s.book || null; state.pileOrder = DOCS.filter(d => state.loc[d.id] === 'pile').map(d => d.id); }
    if (D2) {
      // desk2 续档：旧布局存档可能停在 stroke（满盘待起笔）——新桌面无一笔画，退回 spread 由配对门自动判；
      // 文书不离桌：旧存档里「在格内/在阅读槽」的件一律并回候选区（挂的标签仍记在 cellOf/cellFill）。
      state.phase = 'spread'; state.locked = {}; state.badCells = {};
      DOCS.forEach(d => { if (state.loc[d.id] === 'reading' || state.loc[d.id] === 'cell') { state.loc[d.id] = 'pile'; if (state.pileOrder.indexOf(d.id) === -1) state.pileOrder.push(d.id); } });
      state.reading = [null, null];
      state.desk = (s.deskV === DESK_VER && s.desk && typeof s.desk === 'object') ? JSON.parse(JSON.stringify(s.desk)) : {};   // 版式换代的旧落点作废，按新排布重发
      state.deskFocus = s.deskFocus || null;
      const hasDoubts = !!(VOL.doubts && VOL.doubts.slips && VOL.doubts.slips.length);
      const retDone = s.stage === 'ret';                 // 上次停在「送回无关件」途中：直接算作已送回，不让玩家重扳一遍
      state.stage = ((s.stage === 'doubt' || retDone) && hasDoubts) ? 'doubt' : 'tag';
      state.doubtOf = state.stage === 'doubt' ? Object.assign({}, s.doubtOf) : {};
      { const sl = (VOL.doubts && VOL.doubts.slips) || []; Object.keys(state.doubtOf).forEach(id => { if (!DOCS.some(d => d.id === id) || !sl.some(x => x.id === state.doubtOf[id])) delete state.doubtOf[id]; }); }   // 同上:贴在已撤文书上的、或已撤掉的纸条
      state.off = state.stage === 'doubt' ? Object.assign({}, s.off) : {};
      state.cap = Object.assign({}, s.cap);
      state.filed = {};
      if (state.stage === 'doubt') Object.keys(state.cellOf).forEach(k => { state.filed[k] = true; });   // 疑点阶段：挂了标签的都已登记成公文
      state.dock = (s.dock || []).slice(); state.seat = Object.assign({}, s.seat || {}); state.free = Object.assign({}, s.free || {}); state.lab = s.lab || null; state.labAt = Object.assign({}, s.labAt || {}); state.labZ = Object.assign({}, s.labZ || {});
      state.tube = { at: [0, 1, 2].map(k => (s.tube && Array.isArray(s.tube.at) && s.tube.at[k]) || null), next: (s.tube && s.tube.next) || 0 };
      DOCS.forEach(d => {   // 还没送达 / 停在送达口的，仍算在邮管里
        const qi = state.pileOrder.indexOf(d.id);
        if (state.tube.at.indexOf(d.id) !== -1 || qi === -1 || qi >= state.tube.next) state.loc[d.id] = 'bundle';
      });
      state.restSave = (isRestore() && s.rest) || null; state.restDone = isRestore() && (!!s.restDone || retDone);   // 复原卷：停在收尾（含送回途中）算已补齐
      if (retDone) { DOCS.forEach(d => { if (!state.cellOf[d.id] && !keepDoc(d.id)) state.off[d.id] = true; }); state.tube = { at: [null, null, null], next: state.pileOrder.length }; }
      deskFillHomes();
    }
    return true;
  }
  function roman(n) { return ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][n] || ('' + n); }
  /* 卷间标题卡：黑场中溶显「卷数 + 卷名」，再由 loadFn 进入下一卷。仅用于卷→卷推进（卷一从开场进入，不经此） */
  function volTitleText(vi) {
    var v = VOLUMES[vi]; if (!v) return { no: '', name: '' };
    var full = (v.catalog && v.catalog.volume) ? MP.L(v.catalog.volume) : MP.L(v.meta.name);
    if (MP.getLang() === 'zh') {
      var cjk = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'][vi] || roman(vi + 1);
      var nameZh = (full || '').replace(/^卷[一二三四五六七八九十]+[　\s·]*/, '');   // 去掉「卷X　」前缀，只留卷名
      return { no: '卷' + cjk, name: nameZh || full || '' };
    }
    // 英文：卷数用罗马数字「Vol. IV」；卷名去掉「Vol. X — / Volume X — 」前缀
    var nameEn = (full || '').replace(/^\s*(?:Vol\.?|Volume)\s*[IVXLC]+\s*[—\-–:]\s*/i, '');
    return { no: 'Vol. ' + roman(vi + 1), name: nameEn || full || '' };
  }
  function showVolumeTitle(vi, loadFn) {
    var ov = $('volTitle'), no = $('vtNo'), nm = $('vtName'), hint = $('vtHint');
    if (!ov || !no || !nm) { if (loadFn) loadFn(); return; }
    var t = volTitleText(vi); no.textContent = t.no; nm.textContent = t.name;
    if (hint) hint.textContent = MP.L({ zh: '点击继续', en: 'Click to continue' });
    ov.classList.remove('hide-text', 'show-text', 'leaving', 'clickable');
    ov.classList.add('on');                                                   // 即时铺黑（无淡入）：与既有黑场无缝，无残留
    requestAnimationFrame(function () { ov.classList.add('show-text'); });    // 卷数/卷名溶入
    var armed = false, done = false;
    function finishTitle() {
      if (!armed || done) return; done = true;                               // 只响应一次
      ov.removeEventListener('click', finishTitle);
      ov.classList.remove('clickable');
      ov.classList.remove('show-text'); ov.classList.add('hide-text');       // 卷名溶出
      setTimeout(function () {
        if (loadFn) loadFn();                                                 // 黑场下换好新卷（同步渲染；换页目标会直接跳走）
        if (vi === window.MP_SANDBOX_VOL) return;                                                 // 换页目标(卷四沙盘)：保持黑场标题卡不淡出，让沙盘页在黑幕下接管，绝不在换页缝隙淡出露桌面(眨眼漏桌面)
        // ② 等新卷完成一帧真实绘制后，才柔和溶开黑场 → 露出时内容已就绪、无上一卷残留、非硬切
        var revealed = false;
        var reveal = function () {
          if (revealed) return; revealed = true;
          ov.classList.add('leaving');
          setTimeout(function () { ov.classList.remove('on', 'leaving', 'hide-text', 'show-text'); no.textContent = ''; nm.textContent = ''; if (hint) hint.textContent = ''; }, 680);
        };
        requestAnimationFrame(function () { requestAnimationFrame(reveal); });
        setTimeout(reveal, 260);                                              // 兜底：后台标签 rAF 被暂停时也能溶开，绝不卡在全黑
      }, 420);                                                                // 文字溶出后再换卷
    }
    // ② 不自动播放：防误触延迟后武装点击，玩家点击才进入下一卷
    setTimeout(function () { armed = true; ov.classList.add('clickable'); }, 1100);
    ov.addEventListener('click', finishTitle);
  }
  function volEntries(idx) {
    const v = VOLUMES[idx]; if (!v) return [];
    return v.catalog.entries.map(e => ({ no: e.no, title: e.title, note: e.note,
      doc: v.docs.find(d => v.correct[d.id] === e.id) }));
  }
  const isMapVol = i => { const v = VOLUMES[i]; return !!(v && v.board && v.board.mode === 'map'); };
  /* 右上角单枚总入口：始终常驻，作「案卷总览 + 关卡导航」之门。点击即开总览。 */
  function buildArchiveTabs() {
    if (window.DossierDock) DossierDock.refresh();
  }
  /* 卷宗夹初始化：右缘书脊 + 掀开式左目录/右文书 */
  function initDossierDock() {
    if (!window.DossierDock) return;
    DossierDock.init({
      overlay: 'archiveOverlay', spineWrap: 'archiveTabs',
      index: 'archiveIndex', reader: 'archiveReader',
      volumes: VOLUMES,
      isDone: i => completedSet.has(i),
      currentVol: () => state.vol,
      showDoc: (vi, ei) => showArchiveDoc(vi, ei),
      goVolume: i => goToVolume(i),
      canRetryTutorial: () => completedSet.has(0) && !replayMode && !rereadActive && !rereadSettling,   // 仅卷一已封缄时提供「重试引导」；与重阅/重玩双向互斥（含重阅结算总览，不套娃）
      onRetryTutorial: () => retryTutorial(),
      canReread: () => !rereadActive && !rereadSettling && !replayMode,   // 重阅/重玩进行中(含重阅结算总览)不再提供重阅入口
      onReread: (v) => rereadStart(v),                              // 重阅某已通关卷（含结局，回总览）
      // 拆封动画/清单页/暂停/过场进行中不自动浮出，免得挡住正在办的案子
      blocked: () => {
        const cine = $('cine');
        return !!(pauseOpen() || (cine && cine.classList.contains('active')));
      }
    });
  }
  function archiveCurrentVolume(idx) {
    markSeen('basic', D2 ? 'desk2' : (isMap() ? 'scroll' : 'stroke'));   // 本卷用过的机制计作已学会（desk2 新桌面单算，不顺带把一笔画记成已学）
    completedSet.add(idx); saveArchive(); buildArchiveTabs();
  }
  /* flyPanelToCorner()（旧「清单页飞向角标」结算动画）已移除（此前从未被调用）：
     卷末结算改由 sealHandoff → 案卷总览（DossierDock）滑出承担。 */
  function openArchive(focusVol) {
    if (window.DossierDock) DossierDock.open(focusVol != null ? focusVol : state.vol);
  }
  /* 案宗页签提示（宗二–四空置） */
  function archToast(msg) {
    const t = $('archiveToast'); if (!t) return;
    t.innerHTML = msg; t.classList.add('show');
    clearTimeout(t._at); t._at = setTimeout(() => t.classList.remove('show'), 1600);
  }
  function closeArchive() { if (window.DossierDock) DossierDock.close(); }
  /* 切换关卡：保存当前卷半成品 → 载入目标卷（其半成品将被恢复）。
     规则：已封缄卷只在清单页查阅文本，不再跳回归档界面；仅未完成/进行中的卷可互跳。 */
  function goToVolume(i) {
    if (completedSet.has(i)) return;             // 已封缄卷只供清单页查阅，不跳转归档界面
    closeArchive();
    if (i === state.vol) return;                 // 已在此卷，仅返回
    persist();                                   // 先存当前卷
    setTimeout(() => loadVolume(i), 80);
  }
  /* 案卷总览：左栏列全部各卷及其条目；已封缄卷可读正文，未封缄卷条目留白标「未归档」。 */
  function showArchiveDoc(volIdx, ei) {
    document.querySelectorAll('.arch-entry').forEach(r =>
      r.classList.toggle('active', +r.dataset.vol === volIdx && +r.dataset.ei === ei));
    const d = (volEntries(volIdx)[ei] || {}).doc;
    const reader = $('archiveReader');
    if (!d) { reader.innerHTML = ''; return; }   // ① 无对应文件：右栏留空，不再显示「（无对应文件）」占位行
    const pn = ((volIdx + ei) % 3) + 1;   // paper1/2/3 按文书轮换，避免相邻雷同
    reader.innerHTML =
      '<div class="file af af-p' + pn + ' ' + (d.kind === 'ticket' ? 'card-ticket' : 'card-letter') + ' k-' + d.kind + '">' +
        '<div class="file-inner">' +
          '<span class="f-tag">' + MP.L(d.tag) + '</span>' +
          '<div class="f-ck">' + (d.ck || CK_LABEL[d.kind] || 'DOCUMENTO') + '</div>' +
          (((d.kind === 'letter' || d.kind === 'note') && d.kicker) ? '<div class="f-title">' + MP.L(d.kicker) + '</div>' : (d.title && !d.noHead && d.kind !== 'letter' && d.kind !== 'note' ? '<div class="f-title">' + MP.L(d.title) + '</div>' : '')) +
          (d.cap && !d.noHead && d.kind !== 'letter' ? '<div class="f-cap">' + MP.L(d.cap) + '</div>' : '') +
          '<div class="f-rule"></div>' +
          '<div class="f-scroll"><div class="f-body">' + fullBody(d) + '</div></div>' +
          sealHTML(d) +
        '</div>' +
      '</div>';
    reader.scrollTop = 0;
  }
  /* 地图卷（卷二）：总览右栏显地图 + 站名（样式与卷四一致），不显文章 */
  function showArchiveMap(volIdx) {
    document.querySelectorAll('.arch-entry').forEach(r =>
      r.classList.toggle('active', +r.dataset.vol === volIdx && r.dataset.map === '1'));
    const v = VOLUMES[volIdx], reader = $('archiveReader'), b = v && v.board;
    if (!b || b.mode !== 'map') { reader.innerHTML = '<div class="arch-empty">' + MP.t('ov.noMap') + '</div>'; return; }
    const stations = b.points.map(p =>
      '<span class="am-station" style="left:' + (p.x / b.map.w * 100) + '%;top:' + (p.y / b.map.h * 100) + '%">' + MP.L(p.station) + '</span>').join('');
    reader.innerHTML = '<div class="arch-map"><img src="' + (window.MPA ? MPA(b.map.img) : b.map.img) + '" alt="' + MP.t('dd.mapStations') + '">' + stations + '</div>';
    reader.scrollTop = 0;
  }

  /* ---------- 清单气泡（顶层 #tipLayer，z57：高于绳/文件、低于封缄 wrap） ---------- */
  const tipLayer = $('tipLayer');
  const orderLayer = $('orderLayer');
  let tipEl = null;
  function ensureTip() {
    if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'tip'; tipLayer.appendChild(tipEl); }
    return tipEl;
  }
  function showTip(n) {
    // 一笔画拖拽中 / 已验证封缄后：不浮出必达格提示气泡（避免连线时被气泡干扰、验证正确后还冒提示）
    if (state.stroking || state.phase === 'done') return;
    const t = ensureTip();
    if (isMap()) {
      // 卷二：气泡写站位标签（起始站/途径站一…/终点站，标红在行首）；验证留存后追加真实站名
      const tagHtml = n.tag ? '<i class="tip-role">' + MP.L(n.tag) + '</i>' : '';
      t.innerHTML = tagHtml + (state.locked[n.id] ? '<span>' + MP.L(n.station) + '</span>' : '');
      t.classList.remove('no-only');
    } else {
    const onlyNo = VOL && VOL.meta && VOL.meta.hideBoardCatalog;   // 本卷只显格点序号
    if (onlyNo) {
      t.innerHTML = '<b>' + (MP.L((entryById(n.entry) || {}).title) || n.no) + '</b>';   // 本卷只显页号标题（页X）
      t.classList.add('no-only');
    } else {
      const ent = entryById(n.entry);
      if (!ent) return;
      const r = n.role === 'start' ? MP.t('board.start') : n.role === 'end' ? MP.t('board.end') : '';
      t.innerHTML = (r ? '<i class="tip-role">' + r + '</i>' : '') + '<span>' + MP.L(ent.title) + '</span>';
      t.classList.remove('no-only');
    }
    }
    const half = isMap() ? 80 : GEO.ch / 2;
    const cx = isMap() ? (BOARD.left + n.mx / 100 * MAPST.w) : (BOARD.left + n.x);
    const cy = isMap() ? (BOARD.top + MAPST.top + n.my / 100 * MAPST.h) : (BOARD.top + n.y);
    const down = (cy - BOARD.top - half) < 104;             // 顶行：气泡朝下，避免溢出上沿
    t.classList.toggle('down', down);
    t.classList.toggle('up', !down);
    t.style.left = cx + 'px';
    t.style.top = (cy + (down ? (half + 3) : -(half + 3))) + 'px';
    requestAnimationFrame(() => t.classList.add('show'));
    emitTut('hover', { id: n.id });   // 新手引导：悬停序号格看必达文件名
  }
  function hideTip() { if (tipEl) tipEl.classList.remove('show'); }

  /* ---------- 取回气泡（可点）：选中棋盘上未锁定的文件时浮出，点击→该格文件回暂存区 ----------
     放在顶层 #tipLayer 内、自身开 pointer-events:auto 以可点；落在格子下方，与上方的悬停信息气泡不打架。 */
  let retEl = null;
  function ensureRetrieve() {
    if (!retEl) {
      retEl = document.createElement('div');
      retEl.className = 'ret-bubble';
      retEl.addEventListener('click', (e) => {
        e.stopPropagation(); e.preventDefault();
        if (retEl._node != null) retrieveCell(retEl._node);
      });
      tipLayer.appendChild(retEl);
    }
    return retEl;
  }
  function showRetrieve(nodeId) {
    const n = nodeById(nodeId); if (!n) return;
    const r = ensureRetrieve();
    r._node = nodeId;
    r.textContent = MP.L({ zh: '取回', en: 'Put Back' });   // 每次刷新，兼顾语言切换
    const halfW = isMap() ? 59 : GEO.cw / 2;   // 地图站点实宽 118 → 半宽 59；与 grid 同为「格左沿 + 8px」的贴近距离
    const cx = isMap() ? (BOARD.left + n.mx / 100 * MAPST.w) : (BOARD.left + n.x);
    const cy = isMap() ? (BOARD.top + MAPST.top + n.my / 100 * MAPST.h) : (BOARD.top + n.y);
    r.classList.remove('up', 'down'); r.classList.add('left');
    r.style.left = (cx - halfW - 8) + 'px';   // 落在格子左侧（格左沿再外移一点）
    r.style.top = cy + 'px';                   // 与格子竖直居中
    requestAnimationFrame(() => r.classList.add('show'));
  }
  function hideRetrieve() { if (retEl) { retEl.classList.remove('show'); retEl._node = null; } }

  /* ===========================================================
     建文件（由 DOCS 生成，置于 bundle 内待拆封）
     =========================================================== */
  /* 全文正文（入阅读区展开；暂存区由 CSS 截顶只露开头） */
  /* 七格复原卷：把文书正文里的「词条」(d.terms)包成可点红 span → 点选收进右板词条区 */
  /* 把文书里的词条用红线标出来。凡是本卷词条表里的词，在哪份文书、出现几次都标（用户 2026-12-03：重复没关系，收集区不重复就行）。
     一遍扫完：只在标签之外的文字里找，长词优先——不会把词条套进另一个词条里，也不会改到标签属性。 */
  function wrapTerms(html, terms) {
    if (!terms || !terms.length || !html) return html;
    const chk = window.MP_RESTORE && MP_RESTORE.isExtracted, byV = {};
    terms.forEach(tm => { if (tm && tm.v && !byV[tm.v]) byV[tm.v] = tm; });
    const keys = Object.keys(byV).sort((a, b) => b.length - a.length); if (!keys.length) return html;
    const re = new RegExp(keys.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');
    return String(html).split(/(<[^>]+>)/).map(seg => (seg.charAt(0) === '<' && seg.charAt(seg.length - 1) === '>') ? seg : seg.replace(re, m => {
      const tm = byV[m], cls = 'rs-term' + (chk && MP_RESTORE.isExtracted(tm.v) ? ' rs-term-got' : '');   // 已拾取过的词条重渲时仍显暗(换文书再换回不丢状态)
      return '<span class="' + cls + '" data-v="' + tm.v + '" data-type="' + tm.t + '">' + tm.v + '</span>';
    })).join('');
  }
  // 一个标目有多宽(汉字按一个字宽算,西文数字按半个)——分栏对齐时拿它定标目栏的宽度
  function regW(t) {
    let w = 0;
    for (const ch of String(t || '')) w += /[\u3000-\u9fff\uff00-\uffef]/.test(ch) ? 1 : 0.55;
    return w;
  }
  // 登记表不再画阴影分区(用户 2026-12-17):按正式文书的范式写。
  //   cols 的(轮班表、账页、日程簿这类真表):标目单独占一栏,各行对齐,正文换行挂在正文栏下,行距收紧。
  //   其余(结报、凭单这类成文的):标目领起一段,后接正文,首行缩进、段间留白,和信件/通告一个写法。
  // 两种都只用正常的行盒,分页线切得开;原来的阴影框是整块容器,切不开,还会在页脚留半截。
  function regList(lines, cols) {
    let w = 0;
    if (cols) for (const l of lines) if (!l.brk) w = Math.max(w, regW(MP.L(l.main)));
    const st = cols ? ' style="--regw:' + (w + 0.7).toFixed(2) + 'em"' : '';
    return lines.map(l => l.brk ? '<div class="f-pgbreak"></div>' :   // brk:从这里另起一页(pager.js 认 .f-pgbreak)
      '<p class="reg-row' + (cols ? ' reg-col' : '') + '"' + st + '><b class="reg-main">' + MP.L(l.main) + '</b>' +
      (cols ? '' : '\u3000') + MP.L(l.note) + '</p>').join('');
  }
  const xhHtml = d => d.xh && window.MP_EXHIBIT ? MP_EXHIBIT.html(d.xh) : '';   // 证物图示(scripts/exhibit-art.js):登记表放在最前面,信和告示另起一页
  function fullBody(d) {
    const kicker = d.kicker ? '<div class="doc-kicker">' + MP.L(d.kicker) + '</div>' : '';
    const sign = d.sign ? '<div class="f-sign">' + MP.L(d.sign) + '</div>' : '';
    switch (d.kind) {
      case 'letter': {
        // 信件：渲染抬头(kicker) + 正文 + 落款(sign)，日期(cap)置于落款之下（中式书信体例）
        const letterDate = d.cap ? '<div class="f-letterdate">' + MP.L(d.cap) + '</div>' : '';
        return wrapTerms(d.paras.map(p => p.brk ? letterDate + '<div class="f-pgbreak"></div>' : '<p>' + MP.L(p) + '</p>').join('') + sign + (d.paras.some(p => p.brk) ? '' : letterDate), d.terms) + (d.pic && window.MP_HUNT ? '<div class="f-pgbreak"></div>' + MP_HUNT.html() : '') + (d.xh ? '<div class="f-pgbreak"></div>' + xhHtml(d) : '') + (d.encl || []).map(t => '<div class="f-pgbreak"></div>' + enclHtml(t)).join('');   // 落款下的日期也可能是词条;pic=信里夹的一张图,另起一页
      }
      case 'ticket':
        return '' +
          '<div class="t-net">' + MP.L(d.net || '') + '</div>' +
          '<div class="t-cls">' + MP.L(d.cls || '') + '</div>' +
          '<div class="t-route"><span>' + MP.L(d.from) + '</span>' + (MP.getLang()==='zh' ? '<i>' + d.from.en + '</i>' : '') +
            '<b>→</b>' +
            '<span>' + MP.L(d.to) + '</span>' + (MP.getLang()==='zh' ? '<i>' + d.to.en + '</i>' : '') + '</div>' +
          '<div class="t-train">' + MP.L(d.train || '') + '</div>' +
          (d.note ? '<p class="t-note">' + MP.L(d.note) + '</p>' : '') +
          '<div class="t-foot">' + [MP.L(d.date), MP.L(d.no), MP.L(d.kindline)].filter(Boolean).join('　') + '</div>';
      case 'register':   // 登记表：可带红词条(terms)，供复原卷抽词
        return wrapTerms((d.sub ? '<div class="doc-kicker">' + MP.L(d.sub) + '</div>' : '') + xhHtml(d) + regList(d.lines, d.cols), d.terms);
      case 'report':
        return '<ol class="rep-list">' + d.items.map(it => '<li>' + MP.L(it) + '</li>').join('') + '</ol>' +
          (d.tail ? '<p class="rep-tail">' + MP.L(d.tail) + '</p>' : '');
      case 'transcript':
        return wrapTerms((d.sub ? '<div class="doc-kicker">' + MP.L(d.sub) + '</div>' : '') +
          '<div class="qa-list">' + d.qa.map(x =>
            (x.q ? '<div class="qa-q"><b>' + MP.t('qa.q') + '</b><span>' + MP.L(x.q) + '</span></div>' : '') +
            (x.a ? '<div class="qa-a"><b>' + MP.t('qa.a') + '</b><span>' + MP.L(x.a) + '</span></div>' : '')
          ).join('') + '</div>' + sign, d.terms);   // 问答体也能点取词条
      default: { // news / regulation / note / notice —— 统一段落（可在段落前带一张登记表 lines）
        const topK = (d.kind === 'note') ? '' : kicker;   // 便条：抬头(kicker)已作 f-title 标题，正文不再重复 doc-kicker
        return wrapTerms(topK + (d.pic === 'photo' && window.MP_HUNT ? MP_HUNT.photoHtml() : '') + (d.lines ? regList(d.lines, d.cols) : '') + (d.paras || []).map((p, pi) => (p.h ? '<p class="f-subh">' : '<p>') + MP.L(p) + '</p>' + (d.xh && d.xhAfter === pi ? xhHtml(d).replace('class="xh-img"', 'class="xh-img xh-in"') : '')).join('') + sign + (d.xh && d.xhAfter == null ? '<div class="f-pgbreak"></div>' + xhHtml(d) : ''), d.terms);   /* xhAfter=n:图示不另起一页,紧跟在第 n 段后面(用户 2026-12-19,宗三卷二可疑纸币告示) */   // pic:'photo'=案卷里夹的一张存档相片
      }
    }
  }
  /* ⑥ 暂存区悬停：悬停那张抬起+置顶整张浮出、其余压暗衬托（不再横向让位，杜绝"目标被推走"）。仅 spread 阶段、pile 文件生效。 */
  function onPileHover(id) {
    if (D2) return;                      // desk2：候选区大卡不走「抬起+其余压暗」的悬停
    // 选中棋盘文件格(sel-fromcell)：文件已在阅读区展开，暂存「整体压暗+悬停解除」交给 CSS
    // (#canvas.sel-fromcell ... :not(:hover))；此处清掉内联 filter/transform 让 CSS 生效，不做聚拢
    if (state.selected && state.loc[state.selected] === 'cell') {
      state.pileOrder.forEach(pid => { const el = fileEls[pid]; if (el && state.loc[pid] === 'pile') { el.style.filter = ''; el.style.transform = 'scale(' + PSCALE + ')'; } });
      return;
    }
    if (state.phase !== 'spread') return;
    if (state.selCell != null) id = null;   // 旧·取放态（selCell 已废弃，几乎不触发）：不给悬停反馈
    // 武装空格(selEmptyCell)时仍保留暂存悬停反馈：此态下棋盘压暗、暂存保持明亮可点，
    // 悬停聚拢/让位正好帮玩家挑一份文件落入（与地图卷「先点空区再挑件」的流程一致）
    if (id && state.loc[id] !== 'pile') id = null;
    const pileIds = state.pileOrder, n = pileIds.length;
    const h = id ? pileIds.indexOf(id) : -1;
    pileIds.forEach((pid, s) => {
      const el = fileEls[pid];
      if (!el || state.loc[pid] !== 'pile') return;
      if (h < 0) { el.style.transform = 'scale(' + PSCALE + ')'; el.style.filter = ''; el.style.zIndex = 20 + s; }
      else if (s === h) { el.style.transform = 'translateY(-16px) scale(' + PSCALE + ')'; el.style.filter = ''; el.style.zIndex = 20 + n + 5; }   // 悬停那张：抬起+置顶，整张浮出
      else {
        // 不再横向「让位」——邻居原地不动，只压暗衬托；避免悬停时把玩家想点的那张推走(目标跳开)
        el.style.transform = 'scale(' + PSCALE + ')';
        el.style.filter = 'brightness(.6) saturate(.82)';
        el.style.zIndex = 20 + s;
      }
    });
    if (id) { try { if (window.SFX && SFX.paper) SFX.paper(0); } catch (e) {} }
  }
  /* 暂存区悬停改「按鼠标横坐标 x 判定槽位」取代逐卡 mouseenter：
     卡片是重叠叠放的，悬停的卡会升到最顶层把右邻整条盖住 → 相邻卡很难命中、甚至被跳过
     （选中最左第一份后往右滑够不到第二份）。改用 x 落在哪个槽位的曝露区间就高亮谁：
     各卡静止 left 稳定（悬停仅 translateY，不改 x），横向划过即一张接一张、绝不跳过。
     仅在命中槽位变化时触发 onPileHover，避免反复重排与出字音效刷屏。 */
  let _pileHoverId = null;
  function setPileHover(id) { if (id === _pileHoverId) return; _pileHoverId = id; onPileHover(id); }
  function pileHoverByX(e) {
    if (D2 || state.phase !== 'spread') return;
    const ids = state.pileOrder.filter(id => fileEls[id] && state.loc[id] === 'pile');
    if (!ids.length) { setPileHover(null); return; }
    const arr = ids.map(id => ({ id: id, r: fileEls[id].getBoundingClientRect() })).sort((a, b) => a.r.left - b.r.left);
    let yTop = Infinity, yBot = -Infinity;
    arr.forEach(o => { if (o.r.top < yTop) yTop = o.r.top; if (o.r.bottom > yBot) yBot = o.r.bottom; });
    const x = e.clientX, y = e.clientY;
    if (y < yTop || y > yBot || x < arr[0].r.left || x > arr[arr.length - 1].r.right) { setPileHover(null); return; }
    let hit = null;
    for (let i = 0; i < arr.length; i++) {
      const x0 = arr[i].r.left, x1 = (i < arr.length - 1) ? arr[i + 1].r.left : arr[i].r.right;   // 槽位曝露区间：到下一张的左沿；最右那张到自身右沿
      if (x >= x0 && x < x1) { hit = arr[i].id; break; }
    }
    setPileHover(hit);
  }

  /* 抬头(标题＋日期)排进可翻页的正文里(用户 2026-12-17:「文书翻页,抬头应该跟着一起翻,而不是待在原地不动」):
     第一页有抬头,翻过去就没了。耳标、文书编号、骑缝章是印在卡纸上的,留在原处不动。 */
  function headHTML(d) {
    return wrapTerms(((d.kind === 'letter' && d.kicker) ? '<div class="f-title">' + MP.L(d.kicker) + '</div>' : (d.title && !d.noHead && d.kind !== 'letter' && d.kind !== 'note' ? '<div class="f-title">' + MP.L(d.title) + '</div>' : '')) +
      (d.cap && !d.noHead && d.kind !== 'letter' ? '<div class="f-cap">' + MP.L(d.cap) + '</div>' : ''), d.terms);
  }
  /* 卡片内部 HTML（缩略图卡与预览卡共用同一份内容生成） */
  function cardInnerHTML(d) {
    return '<div class="file-inner">' +
        '<span class="f-tag">' + MP.L(d.tag) + '</span>' +
        '<div class="f-ck">' + (d.ck || CK_LABEL[d.kind] || 'DOCUMENTO') + '</div>' +
        '<div class="f-rule"></div>' +
        '<div class="f-scroll"><div class="f-body">' + headHTML(d) + fullBody(d) + '</div></div>' +
        sealHTML(d) +
      '</div>';
  }
  function buildFiles() {
    DOCS.forEach(d => {
      state.loc[d.id] = 'bundle';
      const el = document.createElement('div');
      el.className = 'file ' + (d.kind === 'ticket' ? 'card-ticket' : 'card-letter') + ' k-' + d.kind;
      el.dataset.id = d.id;
      el.innerHTML = cardInnerHTML(d);
      if (D2) {   // desk2：卡本体即阅读卡（带单篇微调类）；量出显示全文所需的卡高；再配一只壳子（竖在阅读区右侧那一列）
        el.classList.add('doc-' + d.id); deskSize[d.id] = deskCardSize(d);
        ensureSide();
      }
      // desk2：不在最上层的文书被点到（哪怕点在折角上）→ 先翻到最上并命中，不翻页、不出大字版。
      // 捕获阶段拦下，折角自己的翻页点击就不会触发；挂在上面的标签/纸条照常可点。
      el.addEventListener('click', e => {
        if (!D2 || el._dragged || state.phase !== 'spread' || state.loc[d.id] !== 'pile' || state.off[d.id]) return;
        if (e.target.closest && e.target.closest('.d2-tag, .d2-slipon')) return;
        if (e.target.closest && e.target.closest('.f-dogR, .f-dogL') && deskIsTop(d.id) && tubesDodgeDoc(d.id)) renderCaps();   // 翻页:压着这份的筒也让开
        if (deskIsTop(d.id)) return;
        e.stopImmediatePropagation();
        deskHit(d.id);
      }, true);
      el.addEventListener('click', () => {
        if (el._dragged) { el._dragged = false; return; }      // desk2：刚拖完那一下松手不算点选
        onFileClick(d.id);
      });   // 暂存点选 / 归档卡转发到格（含双击取回判定）
      // 文书 ↔ 邮筒双向对应(用户 2026-12-02)：鼠标停在文书上，它那只筒的盖子轻轻动；挪开即静止（命中时的持续动态走 .sel，见 renderCaps）
      el.addEventListener('mouseenter', () => { const w = capObj[d.id]; if (!D2 || !w || state.dock.indexOf(d.id) === -1) return; w.classList.add('fhov'); if (state.selected !== d.id) el.classList.add('cap-hl'); });   // 没命中的文书：自己一周亮起（和悬停它的筒时同一圈），它的筒盖轻摆
      el.addEventListener('mouseleave', () => { const w = capObj[d.id]; if (w) w.classList.remove('fhov'); el.classList.remove('cap-hl'); });
      el.addEventListener('pointerdown', e => deskDragDown(e, d.id));   // desk2：候选区大卡自由拖放（非 desk2 / 非候选件时为空操作）
      // ⑥ 暂存区悬停改走 fileLayer 上的 pointermove（按 x 判定槽位，见 pileHoverByX），不再逐卡 mouseenter
      fileLayer.appendChild(el);
      fileEls[d.id] = el;
    });
  }
  /* desk2：量一份文书在 DCARD_W 宽下「一张显示全文」所需的卡高（离屏克隆、解除截断后取自然高度）。
     +10 留出与翻页器一致的底边余量；超过候选区高度的封顶为 DESK.h，由折角翻页接手（paged）。 */
  function deskCardSize(d) {
    const c = document.createElement('div');
    c.className = 'file in-read desk ' + (d.kind === 'ticket' ? 'card-ticket' : 'card-letter') + ' k-' + d.kind + ' doc-' + d.id;
    c.style.cssText = 'position:absolute;left:-6000px;top:0;width:' + DCARD_W + 'px;height:auto;transform:none;transition:none;';
    c.innerHTML = cardInnerHTML(d);
    const inner = c.querySelector('.file-inner'), sc = c.querySelector('.f-scroll');
    if (inner) inner.style.cssText = 'position:relative;inset:auto;height:auto;overflow:visible;';
    if (sc) sc.style.cssText = 'flex:none;max-height:none;height:auto;overflow:visible;-webkit-mask-image:none;mask-image:none;';
    fileLayer.appendChild(c);
    // 卡高要让翻页器(pager.js)判定「一页放得下」：它按「正文区高 = 卡高 − 标题距顶 − 正文起点」算，底边留白与标题距顶对称。
    // 所以卡高取 max(自然高, 标题距顶 + 正文起点 + 正文自然高) 再留 2px；否则刚好放得下的文书会被多分出一页。
    const head = inner && inner.querySelector('.f-ck');     // 抬头进了正文:上留白量到卡纸上印着的那行编号(canon G71)
    const topGap = head ? head.offsetTop : 22;
    const need = sc ? (topGap + sc.offsetTop + sc.offsetHeight) : 0;
    const h = Math.ceil(Math.max((inner || c).offsetHeight, need)) + 2;
    // 文书里有「另起一页」(.f-pgbreak):卡高按最长的那一段算,这样它一定分页,分页线正落在标记上。
    let brk = false, hh = h;
    { const body = c.querySelector('.f-body'), bq = body ? body.querySelectorAll('.f-pgbreak') : [];
      if (bq.length) { const bt = body.getBoundingClientRect().top, cuts = [0].concat(Array.prototype.map.call(bq, x => x.getBoundingClientRect().top - bt), [body.offsetHeight]);
        let seg = 0; for (let q = 1; q < cuts.length; q++) seg = Math.max(seg, cuts[q] - cuts[q - 1]);
        hh = Math.ceil(h - body.offsetHeight + seg) + 6; brk = true; } }
    c.remove();
    if (brk) return { h: Math.max(140, Math.min(hh, DOC_MAX)), paged: true, raw: h };
    return { h: Math.max(140, Math.min(h, DOC_MAX)), paged: h > DOC_MAX, raw: h };
  }
  /* 字体晚到会改变折行 → 字体就绪后重量一遍并重排（每卷一次） */
  function deskRemeasure() {
    if (!D2) return;
    DOCS.forEach(d => { deskSize[d.id] = deskCardSize(d); });
    relayout();
  }

  /* desk2·候选区大卡自由拖放：按下后拖过阈值才算拖（否则仍是点选）；拖着的那张置顶、无过渡跟手；
     落点夹在候选区范围内并记入 state.desk（随半成品存档）。不抢指针捕获——折角翻页的点击照常落到折角上。 */
  let deskDrag = null;
  function deskDragDown(e, id) {
    if (!D2 || state.phase !== 'spread' || state.loc[id] !== 'pile' || state.off[id]) return;
    if (e.button != null && e.button !== 0) return;
    if (e.target.closest && e.target.closest('.f-dogR, .f-dogL')) return;   // 折角＝翻页，不起拖
    const p = state.desk[id]; if (!p) return;
    deskDrag = { id: id, sx: e.clientX, sy: e.clientY, ox: p.x, oy: p.y, moved: false, ask: id === askId() && qbCanPaste() };
    window.addEventListener('pointermove', deskDragMove);
    window.addEventListener('pointerup', deskDragUp);
    window.addEventListener('pointercancel', deskDragUp);
  }
  function deskDragMove(e) {
    const g = deskDrag; if (!g) return;
    const el = fileEls[g.id]; if (!el) return;
    const dx = e.clientX - g.sx, dy = e.clientY - g.sy;
    if (!g.moved) {
      if (dx * dx + dy * dy < 36) return;                     // 6px(屏幕)以内算点击
      g.moved = true; el._dragging = true;
      el.classList.add('dragging');
      deskToTop(g.id); el.style.zIndex = 400;                 // 拖着的那张翻到最上
      if (state.selected !== g.id && state.phase === 'spread') { state.selected = g.id; state.peek = null; render(); el.style.zIndex = 400; try { sbDocHit(g.id); } catch (e2) {} }   // 拖哪份,命中就转到哪份(用户 2026-12-11)
      sfx('pickup');
      if (g.ask) { canvas.classList.add('qb-drag'); if (!qb.on) qbOpen(qbHomeIdx(qbCurRef()), true); else qbPan(true); }   // 拿起回信:本子翻开,镜头移到右边露出右页
    }
    const sc = (canvas.getBoundingClientRect().width / 1920) || 1;
    const p = state.desk[g.id];
    if (g.ask && d2PlaneEl) {                               // 回信可以拖出文书区、拖到本子上;镜头在平移,位置按桌面平面算
      const r = d2PlaneEl.getBoundingClientRect(), px = (e.clientX - r.left) / sc, py = (e.clientY - r.top) / sc;
      if (g.gx == null) { g.gx = px - p.x; g.gy = py - p.y; }
      p.x = Math.max(DESK_CLAMP.x0, Math.min(2540 - deskW(g.id), px - g.gx)); p.y = Math.max(DESK_CLAMP.y0, Math.min(Math.max(DESK_CLAMP.y0, DESK_CLAMP.y1 - deskH(g.id)), py - g.gy));   // 往右可以一直拖到本子上,上下照旧不出呢面(用户 2026-12-21:拖着的信会掉到呢面下头去)
      g.cx = e.clientX; g.cy = e.clientY;
    } else {
    p.x = g.ox + dx / sc; p.y = g.oy + dy / sc;
    deskClamp(g.id);
    }
    el.style.left = p.x + 'px'; el.style.top = p.y + 'px';
  }
  function deskDragUp() {
    const g = deskDrag; deskDrag = null;
    window.removeEventListener('pointermove', deskDragMove);
    window.removeEventListener('pointerup', deskDragUp);
    window.removeEventListener('pointercancel', deskDragUp);
    if (!g || !g.moved) return;
    const el = fileEls[g.id];
    if (el) { el._dragging = false; el.classList.remove('dragging'); el._dragged = true; setTimeout(() => { el._dragged = false; }, 60); }
    if (g.ask) {
      canvas.classList.remove('qb-drag');
      const bk = qb.el && qb.el.getBoundingClientRect(), hit = !!(bk && qb.on && g.cx >= bk.left && g.cx <= bk.right && g.cy >= bk.top && g.cy <= bk.bottom);
      if (hit && qbPaste()) return;
      deskClamp(g.id);                                       // 没贴上:回到文书区里
    }
    const p = state.desk[g.id]; if (p) { p.x = Math.round(p.x); p.y = Math.round(p.y); }
    sfx('drop');
    render();
  }

  /* 预览卡（新交互）：独立于缩略图，只渲染当前选中文书的详图。缩略图始终留在暂存区。 */
  let previewEl = null;
  function ensurePreviewEl() {
    if (previewEl) return previewEl;
    previewEl = document.createElement('div');
    previewEl.className = 'file in-read preview-card';
    previewEl.style.display = 'none';
    fileLayer.appendChild(previewEl);
    // 点预览卡主体(非折角) → 右侧棋盘溶解、露出桌面读整篇；再点收回。小卡始终留在左侧当开关。
    previewEl.addEventListener('click', (e) => {
      if (e.target.closest('.f-dogR, .f-dogL')) return;   // 折角(页脚)若有：交给翻页
      if (canvas.classList.contains('read-on-board')) hideFullRead(); else showFullRead();
    });
    return previewEl;
  }
  /* 「掀开棋盘读卷宗」只读展开：把当前预览卡的标题/副题/正文克隆到棋盘区一层浅色文字，
     同时给 #canvas 加 read-on-board → 棋盘多层溶解淡出，露出其下桌面上的文字，整篇一屏。
     左侧小卡保留不动，作为开关：再点(或换文书/取消选中)即收回、棋盘归位。 */
  let readBoardEl = null;
  function ensureReadBoard() {
    if (readBoardEl) return readBoardEl;
    readBoardEl = document.createElement('div');
    readBoardEl.className = 'read-board';
    canvas.appendChild(readBoardEl);   // 挂在画布上、定位到棋盘区(CSS 已定 left/top/尺寸)
    return readBoardEl;
  }
  /* ===== 大字版·手绘标注(钢笔) =====
     进区自动切钢笔假光标(pen.png，笔尖对齐指针)；左键按下拖拽即画红墨线(拖过位移阈值落笔)；
     右键点在某条笔迹上即删除那一条。笔迹按「卷+文书 id」以 0..1 分数存 localStorage，
     不手动删除则每次打开都在。 */
  const INK_KEY = 'missplaced_s' + SL + CASE_NS + '_ink_v1';   // 手绘标注：与进度同套分槽命名，归属当前存档位、随进度同存同删
  const INK_R = 890, PEN_W = 500;
  const PEN_TIP = [0.033, 0.06];                                  // 笔尖在贴图的相对位置
  const MOVE_START = 5;                                           // 起笔位移阈值(画布像素≈屏2.5px)：按下后拖过此距离即落笔，取代长按计时→起笔零延迟；纯点击(位移<阈值)不画，仍防误画
  const HIT_R = 44;                                               // 右键删除的命中半径(画布像素≈屏幕22px)：墨线细、缩放约0.5，放宽更好点中
  let inkCanvas = null, inkCtx = null, penEl = null;
  let inkDocKey = null, inkStrokes = [], inkDrawing = false, inkCur = null;
  let pressX = 0, pressY = 0, inkArmed = false;                  // pressX/Y=按下锚点(落笔起点)；inkArmed=已按下、待拖动落笔
  let inkPressDrew = false;                                       // 本次按下是否画出了笔迹（desk2 用：纯点击大字版＝收起）
  function loadAllInk() { try { return JSON.parse(localStorage.getItem(INK_KEY)) || {}; } catch (e) { return {}; } }
  function saveInk() { if (!inkDocKey) return; try { const o = loadAllInk(); if (inkStrokes.length) o[inkDocKey] = inkStrokes; else delete o[inkDocKey]; localStorage.setItem(INK_KEY, JSON.stringify(o)); } catch (e) {} }
  function inkStyle() { inkCtx.strokeStyle = 'rgba(48,92,190,.95)'; inkCtx.lineWidth = 5; inkCtx.lineCap = 'round'; inkCtx.lineJoin = 'round'; }
  function inkScroll() { return (inkCanvas && readBoardEl && canvas.classList.contains('read-on-board')) ? (readBoardEl.scrollTop || 0) : 0; }   // 大字区当前滚动量：墨迹按「文字内容坐标」存、绘制/命中时减去滚动量 → 标注随文同步平移
  function inkRedraw() {
    if (!inkCtx) return;
    const sc = inkScroll();
    inkCtx.clearRect(0, 0, INK_R, INK_R); inkStyle();
    inkStrokes.forEach(s => { if (s.length < 2) return; inkCtx.beginPath(); inkCtx.moveTo(s[0][0]*INK_R, s[0][1]*INK_R - sc); for (let i = 1; i < s.length; i++) inkCtx.lineTo(s[i][0]*INK_R, s[i][1]*INK_R - sc); inkCtx.stroke(); });
  }
  function inkSeg(s) { if (s.length < 2) return; inkStyle(); const sc = inkScroll(); const a = s[s.length-2], b = s[s.length-1]; inkCtx.beginPath(); inkCtx.moveTo(a[0]*INK_R, a[1]*INK_R - sc); inkCtx.lineTo(b[0]*INK_R, b[1]*INK_R - sc); inkCtx.stroke(); }
  function penMove(x, y) {   // x,y：笔尖(=指针)在大字区内的逻辑坐标 0..INK_R
    if (!penEl) return;
    const w = PEN_W, h = w * 1024 / 1536;
    const tx = 975 + x - PEN_TIP[0]*w, ty = 90 + y - PEN_TIP[1]*h;
    penEl.style.transform = 'translate3d(' + tx + 'px,' + ty + 'px,0)';   // 用 transform 位移(合成层，不触发重排)→跟手；倾斜在内层 img
  }
  function inkEnd() { if (!inkDrawing) return; inkDrawing = false; const kept = !!(inkCur && inkCur.length >= 2); if (inkCur && inkCur.length < 2) inkStrokes.pop(); inkCur = null; if (penEl) penEl.classList.remove('drawing'); saveInk(); if (kept) emitTut('ink'); }   // 新手引导：勾画了一笔
  function distToSeg(px, py, ax, ay, bx, by) {   // 点到线段距离
    const vx = bx - ax, vy = by - ay, wx = px - ax, wy = py - ay;
    const c1 = vx*wx + vy*wy; if (c1 <= 0) return Math.hypot(px - ax, py - ay);
    const c2 = vx*vx + vy*vy; if (c2 <= c1) return Math.hypot(px - bx, py - by);
    const t = c1 / c2; return Math.hypot(px - (ax + t*vx), py - (ay + t*vy));
  }
  function inkStrokeAt(x, y) {   // 返回离(x,y)最近且在命中半径内的笔迹下标，无则 -1
    let best = -1, bestD = HIT_R; const sc = inkScroll();
    for (let k = 0; k < inkStrokes.length; k++) {
      const s = inkStrokes[k];
      if (s.length === 1) { const d = Math.hypot(x - s[0][0]*INK_R, y - (s[0][1]*INK_R - sc)); if (d < bestD) { bestD = d; best = k; } continue; }
      for (let i = 1; i < s.length; i++) { const d = distToSeg(x, y, s[i-1][0]*INK_R, s[i-1][1]*INK_R - sc, s[i][0]*INK_R, s[i][1]*INK_R - sc); if (d < bestD) { bestD = d; best = k; } }
    }
    return best;
  }
  function inkDeleteAt(x, y) {   // 右键：删掉被点中的那条笔迹
    const k = inkStrokeAt(x, y); if (k < 0) return false;
    inkStrokes.splice(k, 1); saveInk(); inkRedraw(); return true;
  }
  // 七格复原·大字版词条命中：正文(read-board)在 read-ink 画布下(pe:none)，点红词条本落在画布上抽不到词。
  // 按视口坐标逐个比对 read-board 内 .rs-term 的行盒(getClientRects，兼容跨行内联 span)，命中返回该 span。
  function termUnderInk(cx, cy) {
    if (!readBoardEl) return null;
    const terms = readBoardEl.querySelectorAll('.rs-term');
    for (let i = 0; i < terms.length; i++) {
      const rs = terms[i].getClientRects();
      for (let j = 0; j < rs.length; j++) {
        const r = rs[j];
        if (cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom) return terms[i];
      }
    }
    return null;
  }
  // 七格复原·大字版抽词后：把左侧预览卡翻到该词条所在页，让「变色」肉眼可见（已在当前页则不翻）。
  // 词条已由 MP_RESTORE.addTerm→markGot 标灰，这里只负责把它所在的分页翻到眼前。
  function syncPreviewToTerm(v) {
    if (!previewEl || !window.MPPager) return;
    const sc = previewEl.querySelector('.f-scroll');
    if (!sc || !sc.__pages || sc.__pages.length <= 1) return;   // 单页：全可见，无需翻页
    let el = null; const ts = previewEl.querySelectorAll('.rs-term');
    for (let i = 0; i < ts.length; i++) { if (ts[i].dataset.v === v) { el = ts[i]; break; } }
    if (!el) return;
    const scR = sc.getBoundingClientRect(), elR = el.getBoundingClientRect();
    const scaleY = (scR.height / sc.offsetHeight) || 1;
    const y = (elR.top - scR.top) / scaleY + sc.scrollTop;   // 词条顶在滚动内容中的位置（去卡片缩放）
    const pages = sc.__pages; let pg = 0;
    for (let i = pages.length - 1; i >= 0; i--) { if (y >= pages[i] - 4) { pg = i; break; } }
    const cur = MPPager.info ? MPPager.info(previewEl).i : (sc.__idx || 0);
    if (pg !== cur) MPPager.show(previewEl, pg);
  }
  function ensureInk() {
    if (inkCanvas) return;
    inkCanvas = document.createElement('canvas'); inkCanvas.className = 'read-ink'; inkCanvas.width = INK_R; inkCanvas.height = INK_R;
    canvas.appendChild(inkCanvas); inkCtx = inkCanvas.getContext('2d');
    penEl = document.createElement('div'); penEl.className = 'read-pen'; penEl.style.width = PEN_W + 'px';   // 外层：只做位移(translate 瞬时跟手)
    var penImg = document.createElement('img'); penImg.className = 'read-pen-img'; penImg.src = 'assets/pen.png'; penImg.draggable = false;   // 内层：俯仰倾斜(.drawing 时带缓动)
    penEl.appendChild(penImg); canvas.appendChild(penEl);
    inkCanvas.addEventListener('mouseenter', () => { if (penEl) penEl.classList.add('on'); });
    inkCanvas.addEventListener('mouseleave', () => { if (penEl) penEl.classList.remove('on'); inkArmed = false; inkEnd(); });
    inkCanvas.addEventListener('mousemove', (e) => {
      penMove(e.offsetX, e.offsetY);
      if (inkArmed && !inkDrawing) {            // 按下后拖过位移阈值即落笔(从按下锚点 pressX/Y 起笔)，起笔零延迟
        const dx = e.offsetX - pressX, dy = e.offsetY - pressY;
        if (dx*dx + dy*dy >= MOVE_START*MOVE_START) {
          inkDrawing = true; inkPressDrew = true; inkCur = [[pressX/INK_R, (pressY + inkScroll())/INK_R]]; inkStrokes.push(inkCur);
          if (penEl) penEl.classList.add('drawing');
        }
      }
      if (inkDrawing && inkCur) { inkCur.push([e.offsetX/INK_R, (e.offsetY + inkScroll())/INK_R]); inkSeg(inkCur); }
    });
    inkCanvas.addEventListener('mousedown', (e) => {
      e.stopPropagation();
      if (e.button !== 0) return;               // 仅左键起笔；右键交给 contextmenu 删除
      // 七格复原(卷五)：大字版点红词条 → 命中则抽词、不落笔；未命中照常起笔标注。
      if (window.MP_RESTORE && MP_RESTORE.active) {
        const term = termUnderInk(e.clientX, e.clientY);
        if (term) { MP_RESTORE.addTerm(term.dataset.v, term.dataset.type); term.classList.add('rs-term-got'); syncPreviewToTerm(term.dataset.v); return; }
      }
      pressX = e.offsetX; pressY = e.offsetY;   // 记下按下锚点
      inkArmed = true;                          // 待拖动落笔：拖过 MOVE_START 后由 mousemove 起笔(无等待)
      inkPressDrew = false;                     // 本次按下是否画出了笔迹（desk2：没画＝纯点击＝收起大字版）
    });
    // 右键点在某条笔迹上 → 删掉那一条(阻止系统菜单，且不冒泡到画布取消选中)
    inkCanvas.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); inkDeleteAt(e.offsetX, e.offsetY); });
    // 画线/删除的 click 不冒泡到画布「点空白→取消选中→收回」逻辑：棋盘区内操作不退出大字版
    // desk2：在大字版上「纯点击」(没拖出笔迹)＝把大字版收起、命中不变——夹子里的文书没有桌面卡可再点，靠这一下收回。
    inkCanvas.addEventListener('click', (e) => {
      e.stopPropagation();
      if (D2 && e.button === 0 && !inkPressDrew && readIsOpen()) { hideFullRead(); sfx('lift'); render(); }
    });
    window.addEventListener('mouseup', () => { inkArmed = false; inkEnd(); });
    // 大字版滚轮：read-board 为 pe:none，滚轮落在其上的 read-ink 层 → 在此转发滚动量，使过长文书可竖向滚动
    inkCanvas.addEventListener('wheel', (e) => {
      if (!readBoardEl || !canvas.classList.contains('read-on-board')) return;
      if (readBoardEl.scrollHeight <= readBoardEl.clientHeight) return;   // 未超一屏：不拦截
      readBoardEl.scrollTop += e.deltaY;
      inkRedraw();   // 手绘标注随文同步平移
      e.preventDefault(); e.stopPropagation();
    }, { passive: false });
  }
  // 把当前预览卡内容克隆进大字区(标题/副题/正文)，清分页内联样式并按篇自适应字号。返回是否成功。
  function buildReadBoard() {
    // desk2：大字版直接取「命中那张卡」本体的内容（候选区大卡 / 夹子里的卡同一元素），不经预览卡
    const pe = D2 ? (state.selected ? fileEls[state.selected] : null) : previewEl;
    if (!pe || (!D2 && pe.style.display === 'none')) return false;
    if (D2) readShownId = state.selected;
    const el = ensureReadBoard(); if (!el) return false;
    const parts = [];
    ['.f-body'].forEach(sel => { const n = pe.querySelector(sel); if (n) parts.push(n.outerHTML); });   // 抬头已经在 .f-body 里(canon G71),不再另取
    el.innerHTML = parts.join(''); el.scrollTop = 0;   // 换文书：回到顶部(过长文书可滚轮下翻)
    // 清掉从预览卡带来的分页内联样式(pager 会给长文书的 .f-body 设 line-height/height 等)，让 .read-board 的统一字号/行距生效
    el.querySelectorAll('.f-title, .f-body, .f-body p').forEach(n => { n.style.lineHeight = ''; n.style.fontSize = ''; n.style.height = ''; n.style.maxHeight = ''; n.style.paddingBottom = ''; n.style.transform = ''; });
    fitReadBoard(el);   // 问询笔录按本篇长度自适应字号，尽量放大到该篇一屏读完的上限
    if (readBoardEl._clr) { clearTimeout(readBoardEl._clr); readBoardEl._clr = null; }
    ensureInk();
    inkArmed = false; inkEnd();   // 换文书/开篇：取消待落笔态、收尾当前笔
    inkDocKey = state.vol + ':' + ((D2 ? state.selected : pe._doc) || '');   // 当前文书笔迹键，载入并重绘其已存笔迹
    inkStrokes = loadAllInk()[inkDocKey] || [];
    inkRedraw();
    return true;
  }
  /* ===== 溶解特效引擎（噪声熔化·去亮边·4 旋转变体随机） =====
     一张大而软的有机噪声 → 旋转 0/90/180/270 得 4 个备选，每次掀开随机抽一个；
     棋盘用噪声阈值遮罩逐帧溶散、边带用桌面主色盖住半透明毛边(无亮边)，卡片/序号随进度淡出，
     文字(read-board，棋盘下方)随棋盘溶散自然露出。帧在进卷后台预生成并缓存。 */
  const DS = {
    R: 800, FR: 40, W2: 0.12, BAND: 0.14, EDGE: [87, 41, 21], DUR: 850,
    B: 8, BLUR: 30, GB: 0.15,
    orders: null, cache: [null, null, null, null], built: [0, 0, 0, 0], edgeEl: null,
    cur: 0, p: 0, raf: 0, _mk: null
  };
  function dsEnsureEdge() {
    if (DS.edgeEl) return DS.edgeEl;
    const e = document.createElement('div'); e.className = 'ds-edge'; e.style.display = 'none';
    canvas.appendChild(e); DS.edgeEl = e; return e;
  }
  function dsMakeOrders() {
    if (DS.orders) return DS.orders;
    const R = DS.R, B = DS.B;
    const low = document.createElement('canvas'); low.width = B; low.height = B;
    const lx = low.getContext('2d'); const lim = lx.createImageData(B, B);
    for (let i = 0; i < B * B; i++) { const v = Math.random() * 255 | 0; lim.data[i*4]=v; lim.data[i*4+1]=v; lim.data[i*4+2]=v; lim.data[i*4+3]=255; }
    lx.putImageData(lim, 0, 0);
    const nz = document.createElement('canvas'); nz.width = R; nz.height = R;
    const nx = nz.getContext('2d'); nx.imageSmoothingEnabled = true; nx.drawImage(low, 0, 0, R, R);
    const nz2 = document.createElement('canvas'); nz2.width = R; nz2.height = R;
    const nx2 = nz2.getContext('2d'); nx2.filter = 'blur(' + DS.BLUR + 'px)'; nx2.drawImage(nz, 0, 0); nx2.filter = 'none';
    const raw = nx2.getImageData(0, 0, R, R).data;
    const base = new Float32Array(R * R); let mn = 1e9, mx = -1e9;
    for (let y = 0; y < R; y++) for (let x = 0; x < R; x++) { const idx = y*R+x; const n = raw[idx*4]/255; const g = (x+y)/(2*R); const v = (1-DS.GB)*n + DS.GB*g; base[idx]=v; if (v<mn) mn=v; if (v>mx) mx=v; }
    const inv = 1 / (mx - mn || 1); for (let i = 0; i < base.length; i++) base[i] = (base[i]-mn)*inv;
    const rot = (o, k) => { const out = new Float32Array(R*R);
      for (let y=0;y<R;y++) for (let x=0;x<R;x++){ let sx,sy;
        if (k===1){sx=y;sy=R-1-x;} else if (k===2){sx=R-1-x;sy=R-1-y;} else {sx=R-1-y;sy=x;}
        out[y*R+x]=o[sy*R+sx]; } return out; };
    DS.orders = [base, rot(base,1), rot(base,2), rot(base,3)];
    return DS.orders;
  }
  // 生成单帧遮罩+边带(共用画布)。帧数高时用逐帧生成，避免一次性大阻塞。
  function dsFrame(order, p) {
    const R = DS.R;
    if (!DS._mk) {
      DS._mk = document.createElement('canvas'); DS._mk.width = R; DS._mk.height = R; DS._mkx = DS._mk.getContext('2d');
      DS._ek = document.createElement('canvas'); DS._ek.width = R; DS._ek.height = R; DS._ekx = DS._ek.getContext('2d');
    }
    const mkx = DS._mkx, ekx = DS._ekx;
    const mi = mkx.createImageData(R, R), ei = ekx.createImageData(R, R);
    const ss = t => { t = t<0?0:(t>1?1:t); return t*t*(3-2*t); };
    for (let j = 0; j < R*R; j++) { const o = order[j];
      const aM = o<=p ? 0 : ss((o-p)/DS.W2);
      mi.data[j*4]=255; mi.data[j*4+1]=255; mi.data[j*4+2]=255; mi.data[j*4+3]=Math.round(aM*255);
      const aE = o<=p ? 0 : ss(1-(o-p)/DS.BAND);
      ei.data[j*4]=DS.EDGE[0]; ei.data[j*4+1]=DS.EDGE[1]; ei.data[j*4+2]=DS.EDGE[2]; ei.data[j*4+3]=Math.round(aE*255);
    }
    mkx.putImageData(mi, 0, 0); ekx.putImageData(ei, 0, 0);
    return { m: DS._mk.toDataURL(), e: DS._ek.toDataURL() };
  }
  // 同步补齐某变体所有帧(掀开时若后台还没生成完的兜底)
  function dsBuildVariant(vi) {
    const order = dsMakeOrders()[vi];
    if (!DS.cache[vi]) DS.cache[vi] = [];
    const arr = DS.cache[vi];
    for (let f = DS.built[vi]; f <= DS.FR; f++) arr[f] = dsFrame(order, f / DS.FR);
    DS.built[vi] = DS.FR + 1;
    return arr;
  }
  // 进网格/地图卷后台逐帧预生成 4 变体（每 tick 少量帧，避免长阻塞卡加载）
  function dsPrepare() {
    if (DS.built.every(b => b === DS.FR + 1)) return;
    let orders; try { orders = dsMakeOrders(); } catch (e) { return; }
    const tick = () => {
      let budget = 2;   // 每次 2 帧(≈4 次 toDataURL)，小块推进
      while (budget-- > 0) {
        let vi = DS.built.findIndex(b => b <= DS.FR);
        if (vi < 0) return;
        if (!DS.cache[vi]) DS.cache[vi] = [];
        DS.cache[vi][DS.built[vi]] = dsFrame(orders[vi], DS.built[vi] / DS.FR);
        DS.built[vi]++;
      }
      setTimeout(tick, 16);
    };
    setTimeout(tick, 80);
  }
  // 序号淡出淡入曲线(比棋盘更快更前置)。卡片本身已改用「棋盘同款噪声遮罩」真正一起溶解(见 dsSetupCardMasks)。
  function dsCardOp(p) { return Math.max(0, Math.min(1, (0.60 - p) / 0.50)); }
  // 给每张已填卡贴上棋盘那张噪声遮罩，并按卡片在棋盘中的位置/缩放对齐 → 卡片被同一套噪声啃食，与棋盘一起溶解(不再只是均匀淡出)。
  // 位置/尺寸只与布局有关，溶解期间不变，故只在开播时算一次；逐帧只换 maskImage。
  function dsSetupCardMasks() {
    const bw = boardWrap.getBoundingClientRect(); if (!bw.width) return;
    const g = bw.width / BOARD.size;   // 画布全局缩放(棋盘 880 canvas px → 屏幕)
    fileLayer.querySelectorAll('.file.archived').forEach(c => {
      const r = c.getBoundingClientRect(); const ow = c.offsetWidth || 1, oh = c.offsetHeight || 1;
      const sx = (r.width / g) / ow, sy = (r.height / g) / oh;   // 卡片自身缩放(≈CSCALE)
      if (!sx || !sy || !isFinite(sx) || !isFinite(sy)) { c._dsMask = false; return; }
      const leftLocal = (r.left - bw.left) / g, topLocal = (r.top - bw.top) / g;   // 卡片可视左上在棋盘局部的 canvas px
      c.style.webkitMaskSize = c.style.maskSize = (BOARD.size / sx).toFixed(1) + 'px ' + (BOARD.size / sy).toFixed(1) + 'px';
      c.style.webkitMaskPosition = c.style.maskPosition = (-leftLocal / sx).toFixed(1) + 'px ' + (-topLocal / sy).toFixed(1) + 'px';
      c.style.webkitMaskRepeat = c.style.maskRepeat = 'no-repeat';
      c._dsMask = true;
    });
  }
  function dsApply(frames, p) {
    const fi = Math.max(0, Math.min(DS.FR, Math.round(p * DS.FR)));
    const fr = frames[fi];
    boardWrap.style.webkitMaskImage = 'url(' + fr.m + ')'; boardWrap.style.maskImage = 'url(' + fr.m + ')';
    boardWrap.style.webkitMaskSize = '100% 100%'; boardWrap.style.maskSize = '100% 100%';
    boardWrap.style.webkitMaskRepeat = 'no-repeat'; boardWrap.style.maskRepeat = 'no-repeat';
    const edge = dsEnsureEdge(); edge.style.display = ''; edge.style.backgroundImage = 'url(' + fr.e + ')';
    const co = dsCardOp(p);   // 序号更快淡出。置 transition:none，避免 opacity 过渡把逐帧变化平滑成滞后
    if (orderLayer) { orderLayer.style.transition = 'none'; orderLayer.style.opacity = co; }
    fileLayer.querySelectorAll('.file.archived').forEach(c => {
      c.style.transition = 'none';
      if (c._dsMask) { c.style.opacity = 1; c.style.webkitMaskImage = 'url(' + fr.m + ')'; c.style.maskImage = 'url(' + fr.m + ')'; }   // 遮罩溶解：满不透明，靠噪声啃食
      else { c.style.opacity = co; }   // 兜底：遮罩没设成功则退回快速淡出
    });
    // 大字版文字随溶解进度淡入淡出：地图卷的地图不铺满棋盘区，靠棋盘遮盖会漏字；直接把文字透明度绑到 p，
    // 收回时文字随之淡去(不再悬在回归的地图上"啪"地消失)，掀开时随棋盘溶散渐显。
    if (readBoardEl) { readBoardEl.style.transition = 'none'; readBoardEl.style.opacity = p; }
  }
  function dsClear() {
    boardWrap.style.webkitMaskImage = ''; boardWrap.style.maskImage = '';
    boardWrap.style.opacity = ''; boardWrap.style.transition = '';
    if (DS.edgeEl) { DS.edgeEl.style.display = 'none'; DS.edgeEl.style.backgroundImage = ''; }
    if (orderLayer) { orderLayer.style.opacity = ''; orderLayer.style.transition = ''; }
    fileLayer.querySelectorAll('.file.archived').forEach(c => {
      c.style.opacity = ''; c.style.transition = '';
      c.style.webkitMaskImage = ''; c.style.maskImage = '';
      c.style.webkitMaskSize = ''; c.style.maskSize = '';
      c.style.webkitMaskPosition = ''; c.style.maskPosition = '';
      c.style.webkitMaskRepeat = ''; c.style.maskRepeat = '';
      c._dsMask = false;
    });
    if (readBoardEl) { readBoardEl.style.opacity = ''; readBoardEl.style.transition = ''; }   // 交回 CSS：读态 1 / 非读态 0
  }
  function dsFallback(dir, done) {   // 帧未就绪的兜底：简单淡出/淡入
    const o = dir === 'out' ? 0 : 1;
    boardWrap.style.transition = 'opacity .5s ease'; boardWrap.style.opacity = o;
    if (orderLayer) { orderLayer.style.transition = 'opacity .5s ease'; orderLayer.style.opacity = o; }
    fileLayer.querySelectorAll('.file.archived').forEach(c => { c.style.transition = 'opacity .5s ease'; c.style.opacity = o; });
    DS.p = dir === 'out' ? 1 : 0;
    setTimeout(() => { if (dir === 'in') dsClear(); done && done(); }, 520);
  }
  // 播放溶解：dir 'out'(掀开)/'in'(收回)，从当前进度平滑续接（支持中途反向）
  function dsPlay(dir, done) {
    if (DS.raf) { cancelAnimationFrame(DS.raf); DS.raf = 0; }
    // 该变体后台还没生成完 → 同步补齐(仅补未完成的帧)；生成异常(如弱机画布失败)则退回简单淡入淡出
    let frames = null;
    try { frames = (DS.built[DS.cur] === DS.FR + 1) ? DS.cache[DS.cur] : dsBuildVariant(DS.cur); } catch (e) { frames = null; }
    if (!frames || !frames.length) { dsFallback(dir, done); return; }
    dsEnsureEdge();
    dsSetupCardMasks();   // 开播先按当前布局给已填卡算好对齐的噪声遮罩(位置/尺寸溶解期间不变)
    const target = dir === 'out' ? 1 : 0;
    const startP = DS.p, dist = Math.abs(target - startP);
    const dur = DS.DUR * Math.max(0.15, dist);
    const start = performance.now();
    const step = now => {
      const t = dur <= 0 ? 1 : Math.min(1, (now - start) / dur);
      const p = startP + (target - startP) * t; DS.p = p;
      dsApply(frames, p);
      if (t < 1) { DS.raf = requestAnimationFrame(step); }
      else { DS.raf = 0; DS.p = target; if (dir === 'in') dsClear(); done && done(); }
    };
    DS.raf = requestAnimationFrame(step);
  }
  let readClosing = false;   // 大字版正在收回(溶解归位播放中)：此时 read-on-board 类还在，但意图上已「收起」
  function readIsOpen() { return canvas.classList.contains('read-on-board') && !readClosing; }
  function showFullRead() {
    if (D2) {   // desk2：大字版＝盖在桌面中央的浮层（右侧已无整块棋盘可溶解）；独立一块，日后要撤只删这一支
      if (!buildReadBoard()) return;
      readClosing = false;
      if (readBoardEl) { readBoardEl.style.opacity = ''; readBoardEl.style.transition = ''; }
      canvas.classList.add('read-on-board', 'read-float');
      emitTut('read');
      return;
    }
    if (!buildReadBoard()) return;
    readClosing = false;
    if (readBoardEl && readBoardEl._clr) { clearTimeout(readBoardEl._clr); readBoardEl._clr = null; }
    if (DS.p <= 0.001) DS.cur = Math.floor(Math.random() * 4);   // 随机抽一个溶解变体（进/出同一个，保证对称；收回途中又掀开则沿用当前变体，不跳变）
    canvas.classList.add('read-on-board');
    if (readBoardEl) { readBoardEl.style.transition = 'none'; readBoardEl.style.opacity = 0; }   // 先压 0，随 dsApply 随溶解渐显，避免首帧闪现
    dsPlay('out');
    emitTut('read');   // 新手引导：进入大字版
  }
  /* 只对卷五问询笔录(.qa-list)做逐篇自适应：从 CSS 基准字号起步，逐级放大到本篇仍能一屏读完的上限
     (clientHeight/scrollHeight 用未缩放的布局像素，与画布 transform 缩放无关)。段落类文书维持统一 30px。 */
  function fitReadBoard(el) {
    const qa = el.querySelector('.qa-list'); if (!qa) return;
    const rows = el.querySelectorAll('.qa-q, .qa-a'); if (!rows.length) return;
    const MIN = 20, MAX = 34;
    const setFS = fs => rows.forEach(n => { n.style.fontSize = fs + 'px'; });
    let best = MIN;
    for (let f = MIN; f <= MAX; f += 0.5) { setFS(f); if (el.scrollHeight <= el.clientHeight) best = f; else break; }
    setFS(best);
  }
  function hideFullRead() {
    if (!canvas.classList.contains('read-on-board')) return;
    if (D2) {
      emitTut('readclose');
      readClosing = false; readShownId = null;
      canvas.classList.remove('read-on-board', 'read-float');
      setTimeout(() => { if (readBoardEl && !canvas.classList.contains('read-on-board')) readBoardEl.innerHTML = ''; }, 260);
      return;
    }
    if (readClosing && DS.raf) return;   // 已在收回途中：不重复起播
    emitTut('readclose');   // 新手引导：从大字版返回棋盘

    // 溶解归位播放期间：文字/遮罩保持，动画结束再撤 read-on-board 并清空文字
    readClosing = true;
    dsPlay('in', () => {
      readClosing = false; readShownId = null;
      canvas.classList.remove('read-on-board');
      if (readBoardEl) readBoardEl.innerHTML = '';
    });
  }

  /* ===========================================================
     建棋盘节点
     =========================================================== */
  /* 七格复原：右板(boardWrap)渲染「受损呈报+空格+词条区」UI;文书照常走正常阅读,红词条点选入词条区。 */
  function buildRestoreBoard() {
    boardWrap.classList.add('restore-mode');
    if (window.MP_RESTORE) {
      MP_RESTORE.mount(VOL.restore, { L: MP.L, container: boardWrap,
        onDone: function () { state.phase = 'done'; deliverRestoreDoc(); showComplete(); } });
    }
  }

  /* ===== 复原卷接入新桌面（宗四卷五）=====
     七份账目 + 线人的信 + 一封受损的信，全部装筒从邮管送来。受损的信那只筒立上架后筒盖开着，右栏摊开信纸（#d2Letter，与写信同一块位置、同一套点词填空）；
     账目摊在桌面上读，点划线的词取到词条区、再点信里的空格填进去。补齐后信纸收走、筒里的信展开在桌面上，账目作为无关件经邮管送回，
     最后这封补全的信飞进墙上的事件簿（deliverRestoreDoc 入簿）。没有标签筒、没有标签配对。 */
  let restBox = null;
  function restReset() {
    state.restSave = null; state.restDone = false;
    try { if (window.MP_RESTORE && MP_RESTORE.active) MP_RESTORE.unmount(); } catch (e) {}
    if (restBox && restBox.parentNode) restBox.parentNode.removeChild(restBox); restBox = null;
    document.querySelectorAll('#d2Letter').forEach(e => e.remove());
    if (canvas) canvas.classList.remove('ask-on');
  }
  function restDocFor() {
    const R = VOL.restore, ans = n => { const b = R.blanks && R.blanks[n]; return b ? b.ans : ''; };
    const paras = [];
    if (R.sub) paras.push({ zh: R.sub, en: '' });
    (R.report || []).forEach(ln => paras.push({ zh: String(ln).replace(/\{(\d+)\}/g, (m, n) => ans(n)), en: '' }));
    return { id: REST_DOC, kind: 'letter', tag: { zh: '函', en: 'Ltr.' }, ck: 'LETTERA', title: { zh: R.title, en: '' }, headKey: R.title, cell: { zh: '', en: '' },
      cap: { zh: '', en: '' }, kicker: { zh: R.title, en: '' }, paras: paras, sign: { zh: R.sign || '', en: '' } };
  }
  function restOpen() {                                    // 受损的信那只筒立上架了 → 右栏摊开信纸
    if (!isRestD2() || state.restDone || restBox || !window.MP_RESTORE || state.phase !== 'spread' || state.stage !== 'tag') return;
    if (state.dock.indexOf(REST_DOC) === -1 || state.loc[REST_DOC] !== 'pile') return;
    const vol0 = state.vol;
    canvas.classList.add('ask-on');
    const box = document.createElement('div'); box.id = 'd2Letter'; box.className = 'rest'; (d2PlaneEl || canvas).appendChild(box); restBox = box;
    MP_RESTORE.mount(Object.assign({}, VOL.restore, { checkLabel: '补齐，复原封存',
      srcHint: '把文书上划线的词拖进空格里', emptyHint: '（拖到这里可以先收着）' }), { L: MP.L, container: box, stick: true, noTray: true, paged: true, dogs: true,   // 和别的卷写信一样:不设词条区,黄签直接贴进空里,全对了自己化成字(用户 2026-12-10)
      onChange: () => { if (state.vol !== vol0 || !window.MP_RESTORE || !MP_RESTORE.getState) return; state.restSave = MP_RESTORE.getState(); persist(); },
      onDone: () => { if (state.vol === vol0) restDone(); } });
    const resumed = !!state.restSave;
    if (resumed) MP_RESTORE.setState(state.restSave);
    sfx('riffle');
    /* 落位照「倒出标签」那一套(用户 2026-12-17,canon B32):从那只筒的筒口飞出来,落到右栏。读档回来的不再飞一遍。 */
    const wt = capObj[REST_DOC];
    if (!resumed && wt && wt.getBoundingClientRect) {
      try {
        const r = wt.getBoundingClientRect(), br = box.getBoundingClientRect(), cr = canvas.getBoundingClientRect(), k = (cr.width / 1920) || 1;
        box.style.setProperty('--fx', ((r.left + r.width / 2 - (br.left + br.width / 2)) / k) + 'px');
        box.style.setProperty('--fy', ((r.top + r.height / 2 - (br.top + br.height / 2)) / k) + 'px');
        box.classList.add('rest-in');
        setTimeout(() => { if (restBox === box) { box.classList.remove('rest-in'); sfx('paper', .45); } }, 680);
      } catch (e) {}
    }
    render();
  }
  function restDone() {                                    // 五处补齐：信纸收走，筒里的信展开在桌上，随后收尾
    try { MP_RESTORE.unmount(); } catch (e) {}
    canvas.classList.remove('ask-on'); if (restBox && restBox.parentNode) restBox.parentNode.removeChild(restBox); restBox = null;
    state.restDone = true; state.restSave = null; persist();
    restFinishSoon(false);
  }
  let restGateT = 0;
  function restFinishSoon(reload) {
    if (!isRestD2() || state.phase !== 'spread') return;
    const vol0 = state.vol;
    const needSb = () => sbVolLeft() > 0, needQb = () => askOn() && qbPending();
    if (needSb() || needQb()) {                            // 封卷两个条件都要满足(用户 2026-12-10):本卷画像画完 + 线人回信贴进本子
      if (restGateT) return;
      const say = () => {
        if (needSb()) { judgeSay(MP.L({ zh: '画本上还有没画完的。', en: 'The sketchbook is not finished.' })); sb.view = 'face'; if (sb.on) sbView('face'); else if (sb.tab) sb.tab.classList.add('cue'); return; }   // 不替玩家打开(canon G99):签上点个红点
        if (!state.cap[ASK_DOC]) deskToTop(ASK_DOC); render();
        judgeSay(MP.L({ zh: state.cap[ASK_DOC] ? '线人的回信还在那只深色的筒里。取出来，拖到本子上贴好，再往下做。' : '先把线人的回信拖到本子上贴好，再往下做。', en: '' }));   // 常驻的一句(原先是一闪就没的小提示,玩家看不到就以为卡住了;用户 2026-12-10)
      };
      say(); let n = 0, wasSb = needSb();
      restGateT = setInterval(() => {
        if (state.vol !== vol0) { clearInterval(restGateT); restGateT = 0; return; }
        if (!needSb() && !needQb()) { clearInterval(restGateT); restGateT = 0; judgeSay(''); restFinishSoon(reload); return; }
        if (wasSb && !needSb()) { wasSb = false; judgeSay(''); say(); n = 0; }      // 画完了,轮到提醒贴回信
        else if (++n % 24 === 0) say();
      }, 500);
      return;
    }
    /* 贴黄在先、线人的信在后时,封卷会赶在镜头还停在手记或画本上的时候:文书飞上墙,玩家没看见。
       先常驻一句「回桌面，取文书存档。」,等镜头回了桌面、两本本子都合上,再让文书上墙(用户 2026-12-17,canon B31)。 */
    if (d2Cam !== 'desk' || qb.on || sb.on) {
      if (restGateT) return;
      judgeSay(MP.L({ zh: '回桌面，取文书存档。', en: 'Back to the desk — the papers want filing.' }));
      restGateT = setInterval(() => {
        if (state.vol !== vol0) { clearInterval(restGateT); restGateT = 0; return; }
        if (d2Cam === 'desk' && !qb.on && !sb.on) { clearInterval(restGateT); restGateT = 0; judgeSay(''); restFinishSoon(reload); }
      }, 400);
      return;
    }
    state.stage = 'lock'; state.selected = null;
    if (state.loc[REST_DOC] === 'pile' && state.dock.indexOf(REST_DOC) !== -1) {      // 筒里的信取出来，展开
      delete state.cap[REST_DOC]; deskToTop(REST_DOC);
      const w = capObj[REST_DOC]; if (w) { w._lidWait = 0; w._lidKeep = 0; }
      render(); if (!reload) { rollOpen(REST_DOC, 0); sfx('lidOpen', .45); setTimeout(() => sfx('spread'), 300); }
    }
    setTimeout(() => {
      if (state.vol !== vol0 || state.phase !== 'spread') return;
      d2Finish();   // 取材的文书和补全的那份一起上墙:宗二卷五的口供各进各的格子;宗四卷五的账目并进那封信,簿里只留信(canon E12)
    }, reload ? 500 : 2800);
  }
  /* 复原件送证：七格复原补齐后，把「填好答案的呈报」作为正件 deliver 进事件簿
     (skipSeal 跳过封缄面板，故在此主动入簿，与信件回信同一 EventBook.deliver 通道)。
     head 用 restore.title(带【】，CLASSIFY 单独登记)，text 由 report 回填 blanks 答案拼成。 */
  function deliverRestoreDoc() {
    try {
      var R = VOL && VOL.restore;
      if (!R || !R.title || !(window.EventBook && window.EventBook.deliver)) return;
      var CNx = ['一','二','三','四','五','六','七','八','九','十'];
      var no = CNx[(window.MP_ACTIVE_CASE || 1) - 1] || '';
      var volName = (VOL.catalog && VOL.catalog.volume && VOL.catalog.volume.zh) || '';
      var out = [];
      if (R.sub) out.push(R.sub);
      (R.report || []).forEach(function (ln) {
        out.push(String(ln).replace(/\{(\d+)\}/g, function (m, n) {
          var b = R.blanks && R.blanks[n]; return b ? b.ans : m;
        }));
      });
      if (R.sign) out.push(String(R.sign).replace(/[（(]署名[)）]/g, '').trim());
      window.EventBook.deliver({ no: no, vol: volName, head: R.title, text: out.join('\n') });
    } catch (e) {}
  }
  function buildNodes() {
    if (isRestore() && !D2) { buildRestoreBoard(); return; }   // 七格复原（旧布局）：右板渲染复原UI,不建棋盘格；新桌面走邮管，复原UI 在右栏信纸上
    if (isMap()) { buildMapNodes(); return; }
    if (D2) { buildRackNodes(); return; }
    NODES.forEach(n => {
      const el = document.createElement('div');
      el.className = 'node cell ' + n.kind;
      el.style.left = (n.x / BOARD.size * 100) + '%';
      el.style.top = (n.y / BOARD.size * 100) + '%';
      el.dataset.node = n.id;
      if (n.kind === 'archive') {
        const ent = entryById(n.entry);
        const roleZh = n.role === 'start' ? MP.t('board.start') : n.role === 'end' ? MP.t('board.end') : '';
        el.innerHTML =
          '<div class="ring"></div>' +
          '<div class="acell-bignum hand-no">' + handNo(n.no) + '</div>' +
          '<div class="acell-inner">' +
            '<div class="acell-no hand-no">' + handNo(n.no) + '</div>' +
            '<div class="acell-tag tip-role">' + roleZh + '</div>' +
            (ent ? '<div class="acell-title">' + MP.L(ent.title) + '</div>' +
                   '<div class="acell-note">' + MP.L(ent.note) + '</div>' : '') +
          '</div>' +
          '<div class="cell-dot"></div>';
        const bn = el.querySelector('.acell-bignum.hand-no'); if (bn) fitHandNo(bn, GEO.cw);
        el.addEventListener('click', () => handleCellTap(n.id));   // 单击落入/挤旧；无选中时双击取回（判定见 handleCellTap）
        // 触摸/点选：轻触必达格浮出气泡（迁至顶层 #tipLayer，叠层正确，不再被归档卡遮挡）
        el.addEventListener('pointerenter', () => showTip(n));
        el.addEventListener('pointerleave', () => hideTip());
      } else {
        el.innerHTML = '<div class="ring"></div><div class="cell-dot"></div>';
      }
      el.addEventListener('pointerdown', e => onStrokeStart(e, n.id));
      boardWrap.appendChild(el);
      nodeEls[n.id] = el;
    });
  }

  /* ===== desk2·立体场景与镜头 =====
     标准卷的桌面不再直接铺在画布上，而是放进一层「立体场景」#d2World：
       #d2Plane＝桌面这张平面（呢面、文书层、标签、本子……所有平放在桌上的东西都在里面，内部仍按原来的层级叠放）；
       #d2Wall ＝立在桌面后沿之后 170 处的那面墙（抬头才看得见，事件簿和邮管在墙这边）；#d2Floor＝桌面以外的地面，抬头时垫在四周。
     平时镜头正对桌面俯视（近乎没有透视，画面和以前一样）；抬头＝整层场景绕桌面上沿转到接近平视。
     顶栏、提示、暂停、过场等贴在屏幕上的东西仍是画布的直接子节点，不跟着镜头转。 */
  /* ===== desk2·邮管站与立体邮筒的构造（自演示页 prototypes/tube-right-demo.html 搬来）=====
     邮管在右栏顶部：贴墙一只木制接收柜，三截黄铜管口从柜面伸出来，口前各一只黄铜丝网接筒槽、管顶各一根扳手；墙上三根黄铜竖管；
     阅读区右缘一条立体置物架。邮筒是全程同一只立体圆柱（琥珀透明筒身、可翻开的盖子、筒里的纸卷）。全是 CSS 3D，面数见交接笔记的性能预算。 */
  let X3 = null;
  function d2xInit() {
    const world = d2WorldEl, q = s => document.querySelector(s);
    /* 邮管站在原位(出口柜 1394–1766):右移 154 试过,用户 2026-12-11 定回原位;上面接包管柜,左边 0–1390 留给事件簿格架,最右 154 是空墙(canon G45) */
    const OUT = [{ x: 1450 }, { x: 1580 }, { x: 1710 }], OY2 = 68, BR = 200, WALLY = -170, REST = 79, WH = 1200;
  function build3d(host) {
    const R = 30, D2R = Math.PI / 180;
    const ring = (N, rad, top, len, bg, cls) => { const w = 2 * rad * Math.tan(Math.PI / N) + .6; let h = '';
      for (let k = 0; k < N; k++) { const a = k * 360 / N, lit = .3 + .7 * Math.pow(Math.max(0, Math.cos((a - 28) * D2R)), 1.3);
        h += '<i' + (cls ? ' class="' + cls + '"' : '') + ' style="top:' + top + 'px;height:' + len + 'px;width:' + w.toFixed(2) + 'px;margin-left:' + (-w / 2).toFixed(2) + 'px;transform:translateZ(' + R + 'px) rotateY(' + a + 'deg) translateZ(' + rad + 'px);background:' + bg(lit, k) + '"></i>'; }
      return h; };
    const c = (v, l) => 'rgb(' + Math.round(v[0] * l) + ',' + Math.round(v[1] * l) + ',' + Math.round(v[2] * l) + ')';
    const AMB = [250, 196, 6], BRA = [158, 124, 52], IVO = [238, 232, 212], WHT = [240, 238, 230], LEA = [156, 86, 40], FEL = [96, 66, 46], BLK = [36, 37, 40];
    const body = (l, k) => { const la = .62 + .38 * l, am = 'rgba(' + Math.round(AMB[0] * la) + ',' + Math.round(AMB[1] * la) + ',' + Math.round(AMB[2] * la) + ',.6)', br = c(BRA, l), iv = c(IVO, l), wh = c(WHT, l); let g = iv + ' 0 12px,' + br + ' 12px 14px,' + iv + ' 14px 24px,' + br + ' 24px 26px,' + iv + ' 26px 50px,';   // 筒颈（平时被盖子罩着）：象牙白，两道铜螺纹
      for (let r = 0; r < 6; r++) g += am + ' ' + (50 + r * 13) + 'px ' + (60 + r * 13) + 'px,' + br + ' ' + (60 + r * 13) + 'px ' + (63 + r * 13) + 'px,';     // 琥珀筒身 + 六道铜箍
      g += iv + ' 128px 136px,' + wh + ' 136px 141px,' + br + ' 141px 143px,' + wh + ' 143px 149px,' + br + ' 149px 151px,' + wh + ' 151px 156px,' + br + ' 156px 158px,' + c(FEL, l) + ' 158px';   // 筒尾：地址环、毛毡垫
      return (k === 1 ? 'linear-gradient(90deg,transparent 0 25%,rgba(255,255,255,.55) 25% 60%,transparent 60%) no-repeat 0 52px / 100% 74px,' : '') +                    // 玻璃似的一道高光
        (k % 4 === 0 ? 'linear-gradient(90deg,transparent 0 38%,' + br + ' 38% 62%,transparent 62%) no-repeat 0 50px / 100% 78px,' : '') +                 // 纵向铜条（每隔几块侧板一道）
        'repeating-linear-gradient(90deg,rgba(60,46,30,.75) 0 1px,transparent 1px 3px) no-repeat 0 137px / 100% 3px,' +                                   // 地址环上的刻字
        'repeating-linear-gradient(90deg,rgba(60,46,30,.75) 0 1px,transparent 1px 4px) no-repeat 0 145px / 100% 3px,' +
        'linear-gradient(180deg,' + g + ')'; };
    host.innerHTML = '<span class="sh"></span><div class="c3">' +
      ring(6, 19, 53, 72, l => 'repeating-linear-gradient(168deg,rgba(96,70,36,.6) 0 1.5px,transparent 1.5px 11px),' + c([247, 240, 220], .5 + .55 * l), 'xroll') +          // 筒里卷着的那份文书（文书摊在桌上时筒是空的）
      ring(16, R, 0, 170, body, 'bd') +
      ring(10, 32, 158, 12, l => c(FEL, l)) +                                                                                                         // 毛毡垫
      '<div class="xlid">' +                                                                                                                           // 盖子：黑色圆顶缓冲头 + 外面那圈棕色皮裙，整只罩在筒颈上
        ring(12, 33, 0, 40, l => 'linear-gradient(180deg,' + c([120, 62, 28], l) + ' 0 6px,' + c(LEA, l) + ' 6px 32px,' + c([112, 58, 26], l) + ' 32px)') +
        ring(8, 22, -10, 10, l => c(BLK, .55 + .9 * l)) + '<b class="lt"></b><b class="d"></b><b class="li"></b></div>' +
      '<b class="t"></b><b class="b"></b></div>';
  }


  function buildMouth(o, n) {                                // 管口：从接收柜柜面伸出来的一小截黄铜管（y=14..68），口上一圈加厚的铜箍
    const e = document.createElement('div'); let h = '';
    const rg = (N, rad, top, len, col) => { const w = 2 * rad * Math.tan(Math.PI / N) + .7; let r = '';
      for (let k = 0; k < N; k++) { const a = k * 360 / N, ar = a * Math.PI / 180, lit = .3 + .7 * Math.pow(Math.max(0, Math.cos((a - 28) * Math.PI / 180)), 1.3), g = v => Math.round(v * lit);
        if (Math.cos(ar) < -.12 && Math.cos(ar) * .14 - Math.sin(ar) * .25 < -.12) continue;                       // 朝下、朝右后的面两种镜头都看不见
        r += '<i style="top:' + top + 'px;height:' + len + 'px;width:' + w.toFixed(2) + 'px;margin-left:' + (-w / 2).toFixed(2) + 'px;transform:translateZ(38px) rotateY(' + a + 'deg) translateZ(' + rad + 'px);background:rgb(' + g(col[0]) + ',' + g(col[1]) + ',' + g(col[2]) + ')"></i>'; }
      return r; };
    h = rg(12, 38, 0, 54, [196, 152, 64]) + rg(12, 44, 40, 14, [228, 190, 100]);
    e.className = 'stub'; e.style.left = o.x + 'px'; e.innerHTML = h + '<b></b>'; world.appendChild(e);
  }

  function cabinet() {                                     // 接收柜：正面是嵌板，每个管口上方一块珐琅号牌，管口四周一圈铜饰圈
    const e = document.createElement('div'), X0 = 1394, H = 236; e.className = 'cab';
    let f = '<svg viewBox="0 0 372 236" width="372" height="236"><defs><linearGradient id="cw" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#5a3a20"/><stop offset="1" stop-color="#3a2212"/></linearGradient></defs>' +
      '<rect width="372" height="236" fill="url(#cw)"/><rect x="2" y="2" width="368" height="232" fill="none" stroke="#1f1209" stroke-width="4"/>' +
      '<rect x="0" y="0" width="372" height="16" fill="#2a180c"/><rect x="0" y="16" width="372" height="4" fill="#8a6a34"/><rect x="0" y="218" width="372" height="18" fill="#24140a"/>';       // 柜檐、柜脚
    OUT.forEach((o, i) => { const x = o.x - X0;
      f += '<rect x="' + (x - 46) + '" y="30" width="92" height="180" rx="4" fill="#4a2e18" stroke="#1f1209" stroke-width="3"/><rect x="' + (x - 39) + '" y="37" width="78" height="166" rx="3" fill="none" stroke="rgba(214,170,96,.28)" stroke-width="2"/>' +   // 嵌板
        '<rect x="' + (x - 30) + '" y="30" width="60" height="32" rx="4" fill="#f1ead6" stroke="#8a6a34" stroke-width="3"/><text x="' + x + '" y="54" text-anchor="middle" font-size="22" font-weight="700" fill="#2a1a10" font-family="Georgia,serif">N.º ' + (i + 1) + '</text>' +   // 珐琅号牌
        '<circle cx="' + x + '" cy="198" r="50" fill="#2a180c" stroke="#b8923f" stroke-width="5"/>'; });                                                    // 管口四周的铜饰圈
    e.innerHTML = '<div class="sd l"></div><div class="sd r"></div><div class="fr">' + f + '</svg></div><div class="tp"></div>'; world.appendChild(e);
  }

  function onPath(s) {
    const a = REST - OY2; if (s <= a) return { y: REST - s, z: 0, r: 0 };
    const th = Math.min(Math.PI / 2, (s - a) / BR), up = Math.max(0, s - a - BR * Math.PI / 2);
    return { y: OY2 - BR * Math.sin(th), z: BR * (1 - Math.cos(th)) + up, r: -th * 180 / Math.PI };
  }
  function along(w, o, s0, s1, dur, easing, fill) {
    const kw = [], kc = [], n = 18;
    for (let i = 0; i <= n; i++) { const q = onPath(s0 + (s1 - s0) * i / n);
      kw.push({ transform: 'translate3d(' + (o.x - w._x) + 'px,' + (q.y - w._y).toFixed(1) + 'px,' + q.z.toFixed(1) + 'px)' }); kc.push({ transform: 'rotateX(' + q.r.toFixed(2) + 'deg)' }); }
    w.animate(kw, { duration: dur, easing: easing, fill: fill }); w.querySelector('.c3').animate(kc, { duration: dur, easing: easing, fill: fill });
  }

  function buildCradle(o) {                                 // 接筒槽：半径 40 的下半圆网格槽（管口 y=68 起、长 100）+ 尽头的半圆挡板
    const N = 20, R = 40, w = 2 * R * Math.tan(Math.PI / N) + .6, e = document.createElement('div'); let h = '';
    for (let k = 5; k <= 15; k++) { const a = k * 360 / N;                                       // 只要下半圈：从一侧槽沿(90°)绕过槽底(180°)到另一侧槽沿(270°)
      h += '<i' + (k === 5 || k === 15 ? ' class="rim"' : '') + ' style="width:' + w.toFixed(2) + 'px;margin-left:' + (-w / 2).toFixed(2) + 'px;transform:translateZ(' + R + 'px) rotateY(' + a + 'deg) translateZ(' + R + 'px)"></i>'; }
    e.className = 'cradle'; e.style.left = o.x + 'px'; e.innerHTML = h + '<b></b>'; world.appendChild(e);
  }


  function wall() {
    let h = '<defs><filter id="psh" x="-50%" y="-10%" width="200%" height="120%"><feGaussianBlur stdDeviation="9"/></filter></defs>' +
      '<rect x="-1400" y="' + (WH - 30) + '" width="5200" height="30" fill="#24140a"/><rect x="-1400" y="' + (WH - 34) + '" width="5200" height="5" fill="#6a4a2a"/>';   // 墙根压边
    const CL = [250, 520, 800, 1080];                                                                           // 墙卡的高度
    OUT.forEach(o => {
      /* 管影、墙卡不画了:竖管包进了包管柜(canon G45),墙面上看不到管子 */
      /* 竖管本身是立体的：直径 76 的黄铜圆柱，贴着墙立在接收柜顶上，一直往上、出画；只造朝外的半边，每个墙卡处一道铜箍 */
      const N = 20, R = 38, w = 2 * R * Math.tan(Math.PI / N) + .6, e = document.createElement('div'); let q = '';
      for (let k = 0; k < N; k++) { const a = k * 360 / N, ar = a * Math.PI / 180, lit = .26 + .74 * Math.pow(Math.max(0, Math.cos((a - 26) * Math.PI / 180)), 1.25), g = v => Math.round(v * lit);
        if (Math.cos(ar) * .97 - Math.sin(ar) * .25 < -.15) continue;                                                // 朝墙的那半边永远看不见
        const band = 'rgb(' + g(238) + ',' + g(204) + ',' + g(120) + ')', edge = 'rgb(' + g(96) + ',' + g(70) + ',' + g(24) + ')';
        q += '<i style="width:' + w.toFixed(2) + 'px;margin-left:' + (-w / 2).toFixed(2) + 'px;transform:translateZ(' + R + 'px) rotateY(' + a + 'deg) translateZ(' + R + 'px);' +
          'background:linear-gradient(180deg,transparent calc(var(--p) - 90px),rgba(255,236,180,.95) var(--p),transparent calc(var(--p) + 90px)),' +
          'linear-gradient(180deg,' + CL.slice().reverse().map(z => { const y = 1200 - z; return 'transparent ' + (y - 13) + 'px,' + edge + ' ' + (y - 13) + 'px ' + (y - 10) + 'px,' + band + ' ' + (y - 10) + 'px ' + (y + 10) + 'px,' + edge + ' ' + (y + 10) + 'px ' + (y + 13) + 'px,transparent ' + (y + 13) + 'px'; }).join(',') + '),' +
          'rgb(' + g(198) + ',' + g(154) + ',' + g(66) + ')"></i>'; }
      e.className = 'vpipe'; e.style.left = o.x + 'px'; e.innerHTML = q; world.appendChild(e); o.vp = e;
    });
    q('#d2WallSvg').innerHTML = h;
  }

  function pulse(o) {                                       // 筒被吸走：一团亮光顺着竖管往上跑、出画
    const t0 = performance.now(), D = 620;
    (function step(t) { const k = Math.min(1, (t - t0) / D); o.vp.style.setProperty('--p', (960 - 1300 * k * k) + 'px'); if (k < 1) requestAnimationFrame(step); else o.vp.style.setProperty('--p', '-300px'); })(t0);
  }


    cabinet(); wall();
    OUT.forEach(o => { buildMouth(o); buildCradle(o);
    o.lever = document.createElement('div'); o.lever.className = 'lever'; o.lever.style.left = o.x + 'px'; o.lever.innerHTML = '<div class="f lf"></div><div class="f rt"></div><div class="f fr"></div><div class="t"></div>'; world.appendChild(o.lever);
    o.lvh = document.createElement('div'); o.lvh.className = 'lvh'; o.lvh.style.left = o.x + 'px'; world.appendChild(o.lvh);
    { const rg = (N, rad, top, len, bg) => { const w = 2 * rad * Math.tan(Math.PI / N) + .5; let r = '';                 // 杆和握柄都是小圆柱：杆 6 面，握柄 8 面
        for (let k = 0; k < N; k++) { const a = k * 360 / N, lit = .3 + .7 * Math.pow(Math.max(0, Math.cos((a - 28) * Math.PI / 180)), 1.2);
          r += '<i style="top:' + top + 'px;height:' + len + 'px;width:' + w.toFixed(2) + 'px;margin-left:' + (-w / 2).toFixed(2) + 'px;transform:rotateY(' + a + 'deg) translateZ(' + rad + 'px);background:' + bg(lit) + '"></i>'; }
        return r; }, c = (v, l) => 'rgb(' + Math.round(v[0] * l) + ',' + Math.round(v[1] * l) + ',' + Math.round(v[2] * l) + ')';
      o.lvh.innerHTML = '<em></em>' + rg(6, 4.5, 94, 46, l => c([170, 176, 188], l)) +
        rg(8, 10, 56, 38, l => 'linear-gradient(180deg,' + c([96, 60, 34], l) + ' 0 4px,' + c([70, 42, 22], l) + ' 4px 30px,' + c([222, 184, 96], l) + ' 30px)') + '<b></b><u></u>'; }
    });
    OUT.forEach((o, k) => o.lvh.querySelector('u').addEventListener('click', e => { e.stopPropagation(); leverThrow(k); }));
    const rack = document.createElement('div'); rack.className = 'rack'; world.appendChild(rack); let seats = [];
    function rackBuild(n) {                                    // 置物架：一份文书一个座（每卷份数不同，换卷时重建）
      X3 && (X3.seatN = n);
      rack.innerHTML = '<div class="sh2"></div><div class="f lf"></div><div class="f rt"></div><div class="f fr"></div><div class="top"></div>';
      seats = []; for (let k = 0; k < n; k++) { const e = document.createElement('div'); e.className = 'seat'; e.style.top = (58 + k * DOCK.pitch) + 'px'; rack.querySelector('.top').appendChild(e); seats.push(e); }
      rack.style.top = (DOCK.top - 58) + 'px'; rack.style.height = ((n - 1) * DOCK.pitch + 116) + 'px';
    }
    function seatLit(i) { seats.forEach((e, k) => e.classList.toggle('next', k === i)); }
    function placeBack(w, o) {                                 // 送回：从架上拿起 → 空中放倒 → 从正上方落进管口前的接筒槽
      const c3 = w.querySelector('.c3'), x = w._x, y = w._y, dx = o.x - x, D = 1850, T3 = (a, b, c) => 'translate3d(' + a + 'px,' + b + 'px,' + c + 'px)';
      w.classList.remove('open', 'mv', 'hov', 'sel');
      c3.animate([{ transform: 'translateZ(55px) rotateX(-90deg)', offset: 0 }, { transform: 'translateZ(55px) rotateX(-90deg)', offset: .17, easing: 'ease-in-out' },
        { transform: 'translateZ(0px) rotateX(0deg)', offset: .62 }, { transform: 'translateZ(0px) rotateX(0deg)', offset: 1 }], { duration: D, fill: 'forwards' });
      w.animate([{ transform: T3(0, 0, 0), offset: 0, easing: 'ease-out' }, { transform: T3(0, 0, 110), offset: .17, easing: 'ease-in-out' },
        { transform: T3(dx * .55, (REST - y) * .5, 300), offset: .48, easing: 'ease-in-out' }, { transform: T3(dx, REST - y, 120), offset: .78, easing: 'ease-in-out' },
        { transform: T3(dx, REST - y, 0), offset: 1 }], { duration: D, fill: 'forwards' });
      return D;
    }
    X3 = { OUT: OUT, REST: REST, build3d: build3d, along: along, pulse: pulse, rackBuild: rackBuild, seatLit: seatLit, placeBack: placeBack, seatN: seats.length };
  }
  let d2WorldEl = null, d2PlaneEl = null, d2Cam = 'desk';
  function ensureWorld() {
    if (d2WorldEl) return d2WorldEl;
    const w = d2WorldEl = document.createElement('div'); w.id = 'd2World';
    w.innerHTML = '<div id="d2Floor"></div><div id="d2Ceil"></div><div id="d2Wall"><svg id="d2WallSvg" viewBox="0 0 1920 1200" aria-hidden="true"></svg>' +
      '<div class="d2-board eb-split" id="d2Board"><i class="bgL"></i><i class="bgR"></i><div class="d2-board-hd">' + MP.L({ zh: '事件簿', en: 'Event book' }) + '</div><div class="d2-board-bd" id="d2BoardBd"></div></div><div class="d2-chase" id="d2Chase"><i class="pl">' + MP.L({ zh: '气送', en: 'TUBES' }) + '</i></div></div><div id="d2RWall"><i></i></div><div id="d2LWall"><div id="d2Win"></div></div><div id="d2BWall"></div><div id="d2Top"></div><div id="d2Plane"></div>';
    canvas.insertBefore(w, $('readerWrap'));
    d2PlaneEl = w.querySelector('#d2Plane');
    d2xInit();
    const tab = document.createElement('div'); tab.id = 'd2LookTab'; tab.className = 'd2-look-tab'; tab.textContent = MP.L({ zh: '事件簿 ▲', en: 'Event book ▲' });
    tab.addEventListener('click', e => { e.stopPropagation(); d2Look(true); }); canvas.appendChild(tab);
    const hn = document.createElement('div'); hn.id = 'd2LookHint'; hn.className = 'd2-look-hint'; canvas.appendChild(hn);
    const dn = document.createElement('div'); dn.id = 'd2LookDown'; dn.className = 'd2-look-down'; dn.textContent = '▼ ' + MP.L({ zh: '回到桌面', en: 'Back to the desk' });
    dn.addEventListener('click', e => { e.stopPropagation(); d2Look(false); }); canvas.appendChild(dn);
    const rt = document.createElement('div'); rt.id = 'd2LookRight'; rt.className = 'd2-look-right'; rt.textContent = MP.L({ zh: '门 ▶', en: 'Door ▶' });
    rt.addEventListener('click', e => { e.stopPropagation(); d2LookRight(true); }); canvas.appendChild(rt);
    const lt = document.createElement('div'); lt.id = 'd2LookLeft'; lt.className = 'd2-look-left'; lt.textContent = MP.L({ zh: '◀ 窗', en: '◀ Window' });
    lt.addEventListener('click', e => { e.stopPropagation(); d2LookSide('left', true); }); canvas.appendChild(lt);
    if (window.MP_WINDOW) MP_WINDOW.mount($('d2Win'));
    if (window.MP_WINDOW && MP_WINDOW.mountHearth) MP_WINDOW.mountHearth($('d2BWall'));
    document.addEventListener('wheel', e => {                                   // 滚轮向上＝抬头，向下＝回到桌面（读文书弹窗、总览、暂停里滚动时不管）
      if ((!D2 && !(DESK2_ON && isMap())) || d2Fin || canvas.classList.contains('wp-on') || Math.abs(e.deltaY) < 12) return;   // 格子戏演着的时候镜头不归滚轮管(滚轮是在翻文书)；收尾看事件簿的那一段不认滚轮（怕误触就跳过去了），要点「继续」
      if (e.target && e.target.closest && e.target.closest('#eb-modal, #eb-root, #archiveOverlay, #pause, #tweaks')) return;
      d2Look(e.deltaY < 0);
    }, { passive: true });
    window.addEventListener('keydown', e => { if ((!D2 && !(DESK2_ON && isMap())) || canvas.classList.contains('wp-on')) return; if (e.key === 'PageUp') d2Look(true); else if (e.key === 'PageDown') d2Look(false); });
    return w;
  }
  /* 进/出标准卷：把平放在桌上的那几层挪进（或挪出）桌面平面。旧布局的卷不进立体场景——它们的文书层要和棋盘、绳子等按原层级叠放 */
  function d2Mount(on) {
    if (on) {
      ensureWorld();
      { const rw = $('readerWrap'), tp = $('d2Top'); if (rw && tp && rw.parentNode !== tp) tp.appendChild(rw); }            // 桌布躺在最底下一层,筒架压在它上面(canon G67)
      ['d2Side', 'd2Apron', 'd2Pill', 'd2Tube'].forEach(id => { const e = $(id); if (e && e.parentNode !== d2PlaneEl) d2PlaneEl.appendChild(e); });
      if (fileLayer.parentNode !== d2PlaneEl) d2PlaneEl.appendChild(fileLayer);
      const dk = $('d2Dock'); if (dk && dk.parentNode !== d2PlaneEl) d2PlaneEl.appendChild(dk);
      const st = canvas.querySelector('.d2-strings'); if (st && st.parentNode !== d2WorldEl) d2WorldEl.appendChild(st);   // 线不躺在桌面上（见 ensureStrings）
    } else if (d2PlaneEl && fileLayer.parentNode === d2PlaneEl) {
      canvas.insertBefore($('readerWrap'), $('boardWrap')); canvas.insertBefore(fileLayer, $('tipLayer'));
    }
    retRun = null; looseRun = null; canvas.classList.remove('d2-lock'); d2Say('');
    d2Fin = null; d2FlyEnd(); capsKeptDrop(); { const dn = $('d2LookDown'); if (dn) dn.textContent = '▼ ' + MP.L({ zh: '回到桌面', en: 'Back to the desk' }); }
    if (X3) X3.OUT.forEach(o => o.lvh.classList.remove('hot', 'on', 'nope'));
    d2Look(false, true);
  }
  /* 庭审卷的屋子(不是 D2 归档态):只借用新桌面的场景与镜头。pose: 'room' 低头看桌 / 'wall' 平视墙上的事件簿 / 'ceil' 仰头看天花板。
     事件簿挂在墙上(setWall)，举证时就在墙上选。结束时还原成从上沿落下的夹子，后面的封缄流程照旧。 */
  function courtRoom(on) {
    const EB = window.EventBook;
    if (on) {
      ensureWorld(); canvas.classList.add('desk2', 'd2-court'); document.documentElement.classList.add('mp-court');
      if (EB && EB.setWall) { if (EB.setMini) EB.setMini(false); EB.setWall($('d2BoardBd')); if (EB.refresh) EB.refresh(); }
      courtPose('room');
    } else {
      canvas.classList.remove('d2-court', 'd2-ceil', 'd2-up', 'desk2'); document.documentElement.classList.remove('mp-court'); document.documentElement.classList.remove('mp-ceil-on'); courtPose.cur = 'room'; clearTimeout(courtPose.t2); clearTimeout(courtPose.t3);
      if (d2WorldEl) d2WorldEl.classList.remove('tilt', 'ceil', 'lev');
      if (EB && EB.setWall) EB.setWall(null);
      d2Cam = 'desk';
    }
  }
  /* 屋里的三个面:桌面(0°)、墙(90°)、天花板(180°)。桌面↔天花板不许直接跳:一定先停在墙上,把事件簿整面看全,再接着转。 */
  function courtApply(p) {
    const up = p === 'wall' || p === 'ceil';
    d2WorldEl.classList.toggle('tilt', up); d2WorldEl.classList.toggle('ceil', p === 'ceil'); d2WorldEl.classList.remove('lev');
    canvas.classList.toggle('d2-up', up); canvas.classList.toggle('d2-ceil', p === 'ceil');
    d2Cam = up ? 'wall' : 'desk'; courtPose.cur = p;
    d2Turned(); d2WorldEl.classList.add('moving'); clearTimeout(courtPose.t); courtPose.t = setTimeout(() => d2WorldEl.classList.remove('moving'), 1100);
  }
  function courtPose(p) {
    if (!d2WorldEl || !canvas.classList.contains('d2-court')) return;
    const cur = courtPose.cur || 'room', root = document.documentElement;
    clearTimeout(courtPose.t2); clearTimeout(courtPose.t3);
    if (p !== 'ceil') root.classList.remove('mp-ceil-on');
    const via = (cur === 'room' && p === 'ceil') || (cur === 'ceil' && p === 'room');
    if (via) { courtApply('wall'); courtPose.t2 = setTimeout(() => { courtApply(p); if (p === 'ceil') courtPose.t3 = setTimeout(() => root.classList.add('mp-ceil-on'), 800); }, 1650); }   // 转到墙 1s + 停 0.65s(推演里镜头走得快)
    else { courtApply(p); if (p === 'ceil') courtPose.t3 = setTimeout(() => root.classList.add('mp-ceil-on'), cur === 'ceil' ? 0 : 800); }
  }
  /* 推演卷里从邮管来的一份东西(宗五的号外):和平时送文书一个样——筒从管口滑出来躺着等,点一下:浮起、立起、开盖,纸落到桌上;
     再点桌上那张纸,才交给庭审模块去摊开读(onRead)。没有对话框,也不自动把纸摆到屏幕中间。 */
  /* ----- 推演卷的开场(宗五卷一):标准桌面上收一份号外 → 本子挪进来写心声 → 点「事件簿 ▲」→ 墙上点「▲ 推演」 ----- */
  let preludeOn = false, preludeSkip = -1, preludeNoted = 0, preludeT = [];
  /* 宗五开场(prelude.paste='x1'):邮管送来的那封线人来信也能拖到手记上贴好——它顶 ASK_DOC 的位置,手记那一页读本卷的 ask.mail(用户 2026-12-21:「线人信还是应该拖动到手记上」) */
  const prePaste = () => { const p = preludeOn && VOLUMES[state.vol] && VOLUMES[state.vol].prelude; return (p && p.paste) || null; };
  const askId = () => prePaste() || ASK_DOC;
  let preSeen = {}, preArm = 0, preArmAt = 0;
  /* 线人信以外的文书有没有翻到最后一页(用户 2026-12-21):分了页的文书,折角翻到末页才算翻完;一页放得下的摊开就算;还卷在筒里的不算。
     没翻完时点桌面不拦死(以前拦死过,贴完信卡住),只多一道防误触:多点一下,并提一句。 */
  let preRead = {};
  const preDocScroll = id => { const el = fileEls[id]; return el && el.querySelector ? el.querySelector('.f-scroll') : null; };
  const preMark = id => { const sc = preDocScroll(id); if (sc && sc.__pages && (sc.__idx || 0) >= sc.__pages.length - 1) preRead[id] = 1; };
  const preUnread = () => DOCS.filter(d => d.id !== askId() && !burned(d.id)).filter(d => { if (state.cap[d.id]) return true; preMark(d.id); const sc = preDocScroll(d.id); return !!(sc && sc.__pages && sc.__pages.length > 1 && !preRead[d.id]); });
  canvas.addEventListener('click', e => {
    if (!preludeOn || !e.target.closest || !e.target.closest('.f-dogR, .f-dogL')) return;
    const id = Object.keys(fileEls).find(k => fileEls[k] && fileEls[k].contains(e.target)); if (!id) return;
    setTimeout(() => preMark(id), 420);                      // 翻页是淡出再切:等它切过去再看停在第几页
  }, true);
  function preludeClear() {
    visitClear();
    preludeT.forEach(clearTimeout); preludeT = []; preludeNoted = 0; preSeen = {}; preRead = {}; preArm = 0; { const e0 = $('d2PreEye'); if (e0 && !e0._keep) e0.remove(); }
    ['d2PreNote', 'd2PreGo'].forEach(id => { const e = $(id); if (e) e.remove(); });
    canvas.classList.remove('d2-pre-go', 'd2-pre-hot');
  }
  function preludeNote() {
    const pre = VOLUMES[state.vol] && VOLUMES[state.vol].prelude; if (!pre) return;
    preludeNoted = 1; const vol0 = state.vol;
    const alive = () => preludeOn && state.vol === vol0;
    if (pre.eye) {   // 不出本子:两份都看过(来信贴进手记)以后,点两下桌面空处出眼神(见 preludeTap/preludeEye)
      preludeT.push(setTimeout(() => { if (!alive()) return; const EB0 = window.EventBook; if (EB0 && EB0.deliver) (pre.deliver || []).forEach(d => EB0.deliver(d)); }, 2600));
      return;
    }
    preludeT.push(setTimeout(() => {
      if (!alive()) return;
      const n = document.createElement('div'); n.id = 'd2PreNote'; n.className = 'd2-pnote';
      n.innerHTML = '<div class="d2-pnote-hd">' + MP.L({ zh: '莱昂的本子', en: 'Leon’s notebook' }) + '</div><div class="d2-pnote-bd"></div><div class="d2-pnote-ft"></div>';
      (d2PlaneEl || canvas).appendChild(n); void n.offsetWidth; n.classList.add('in'); sfx('riffle');
      { const EB0 = window.EventBook; if (EB0 && EB0.deliver) (pre.deliver || []).forEach(d => EB0.deliver(d)); }   // 号外读过了:这时就登进事件簿(两名被告随之明牌),玩家抬头正好看见
      const bd = n.querySelector('.d2-pnote-bd'), lines = (pre.note || []).map(x => MP.L(x));
      let li = 0, ci = 0, p = null;
      const tick = () => {
        if (!alive() || !n.parentNode) return;
        if (li >= lines.length) {
          if (pre.cipher && window.MP_CIPHER && !n.dataset.ciph) {           // 这一卷要先写完那封暗语信,才抬头
            n.dataset.ciph = '1';
            preludeT.push(setTimeout(() => { if (alive()) window.MP_CIPHER.open({ onDone: () => { if (alive()) tick(); } }); }, 900));
            return;
          }
          if (pre.ask && pre.ask.cloze && window.MP_RESTORE && !n.dataset.asked) {   // 这一卷要先给线人写信:从桌上的文书里点词,填进信里
            n.dataset.asked = '1';
            preludeT.push(setTimeout(() => {
              if (!alive()) return;
              canvas.classList.add('ask-on'); n.style.visibility = 'hidden';
              const box = document.createElement('div'); box.id = 'd2Letter'; (d2PlaneEl || canvas).appendChild(box);
              MP_RESTORE.mount(Object.assign({ checkLabel: '封好，装进筒里', srcHint: '把文书上划线的词拖进空格里', emptyHint: '（拖到这里可以先收着）' }, pre.ask.cloze),
                { L: MP.L, container: box, paged: true, stick: true, noTray: true,   /* 和别的卷写信一样不设词条收集区(用户 2026-12-21:「第5宗文书贴黄，词条收集区还没有去掉」) */
                  onDone: () => {
                  try { MP_RESTORE.unmount(); } catch (e) {}
                  canvas.classList.remove('ask-on'); if (box.parentNode) box.parentNode.removeChild(box);
                  n.style.visibility = ''; sfx('lidShut', .45);
                  if (alive()) tick();
                } });
            }, 900));
            return;
          }
          if (pre.visit && pre.visit.afterAsk && !n.dataset.visited) {      // 信寄出以后门才开(宗五卷一揭穿):来人走了,本子上再接着写 note2
            n.dataset.visited = '1';
            const more = () => { if (!alive()) return; (pre.note2 || []).forEach(x => lines.push(MP.L(x))); tick(); };
            if (visitDue()) { visitStart(more); return; }
            more(); return;
          }
          n.querySelector('.d2-pnote-ft').textContent = MP.L(pre.noteHint || ''); n.classList.add('done');
          preludeNoted = 2; canvas.classList.add('d2-pre-hot');            // 写完了:「事件簿 ▲」亮起来
          if (!$('d2PreGo')) { const b = document.createElement('div'); b.id = 'd2PreGo'; b.className = 'd2-pre-gobtn'; b.textContent = '▲ ' + MP.L({ zh: '推演', en: 'Reason it through' });
            b.addEventListener('click', e => { e.stopPropagation(); preludeGo(); }); canvas.appendChild(b); }
          return;
        }
        if (!p) { p = document.createElement('p'); bd.appendChild(p); ci = 0; }
        p.textContent = lines[li].slice(0, ++ci);
        if (ci >= lines[li].length) { li++; p = null; preludeT.push(setTimeout(tick, 420)); }
        else preludeT.push(setTimeout(tick, 34));
      };
      preludeT.push(setTimeout(tick, 900));
    }, 2600));                                                              // 筒上架、纸摊开之后,留一会儿给玩家读报
  }
  /* 眼神过场(用户 2026-12-21):桌面压暗,眼神蒙在上面,独白逐句出;念完揭掉,「事件簿 ▲」亮起来,后面照旧抬头、点推演。
     起头:文书都点过、来信贴进手记以后,点桌面空处——头一下只是防误触,再点一下才出。 */
  const preEyeReady = () => { const pre = VOLUMES[state.vol].prelude, ps = pre.paste; return ps ? burned(ps) : DOCS.every(d => preSeen[d.id] || burned(d.id)); };   // 有来信要贴的卷:贴好就算看完(文书本来就摊着,不要求每份都点过——用户 2026-12-21 贴完信卡住)
  function preludeTap(t) {
    const pre = preludeOn && VOLUMES[state.vol] && VOLUMES[state.vol].prelude;
    if (!pre || !pre.eye || preludeNoted !== 1 || d2Cam !== 'desk' || qb.on || visitRun || state.phase !== 'spread' || !labAllDocked()) return;
    if (t && t.closest && t.closest('.file, .w3, #qBook, #qShelf, #qTab, #sTab, .qb-dog, #devJump, button, .d2-look-right, .d2-look-left, .d2-look-tab, #d2PreEye, .eb-modal')) return;
    if (Date.now() - (qb.pasteAt || 0) < 900 || Date.now() - preArmAt < 300) return;
    if (!preEyeReady()) { preArm = 0; if (pre.paste && !burned(pre.paste)) judgeSay(MP.L({ zh: '先把线人的来信拖到手记上贴好。', en: '' })); return; }
    const un = preUnread().length, hint = () => judgeSay(MP.L({ zh: '桌上的文书还没有翻完。', en: '' }));
    if (!preArm) { preArm = 1; if (un) hint(); return; }
    if (un && preArm < 2) { preArm = 2; hint(); return; }   // 没翻完:多点一下才出
    preludeEye();
  }
  function preludeEye() {
    const pre = preludeOn && VOLUMES[state.vol] && VOLUMES[state.vol].prelude, vol0 = state.vol;
    if (!pre || preludeNoted !== 1 || $('d2PreEye')) return;
    preludeNoted = 1.5; judgeSay('');
    const ov = document.createElement('div'); ov.id = 'd2PreEye';
    const src = (VOLUMES[vol0].meta || {}).eyeOpen || 'assets/judge-eye-open.png';
    ov.innerHTML = '<div class="pe-eye"><img src="' + (window.MPA ? MPA(src) : src) + '" alt=""></div><div class="pe-sub">' + (pre.note || []).map(x => '<p>' + MP.L(x) + '</p>').join('') + '</div>';
    const fit = () => { if (!ov.parentNode) { window.removeEventListener('resize', fit); return; } const r = canvas.getBoundingClientRect(); ov.style.setProperty('--cl', r.left + 'px'); ov.style.setProperty('--ct', r.top + 'px'); ov.style.setProperty('--cw', r.width + 'px'); ov.style.setProperty('--ch', r.height + 'px'); };   // 眼神的左右两边同桌面对齐
    document.body.appendChild(ov); fit(); window.addEventListener('resize', fit); void ov.offsetWidth; ov.classList.add('in'); sfx('blink');
    const ps = [].slice.call(ov.querySelectorAll('.pe-sub p')); let shown = 0, lock = true, over = false;
    const next = () => { if (shown < ps.length) { ps[shown++].classList.add('show'); lock = true; setTimeout(() => { lock = false; }, 500); } };
    setTimeout(next, 1100);
    /* 念完(用户 2026-12-21):底下直接换成法庭——不演抬头看墙、仰头上天花板那一段;法庭从眼神底下出来,眼神最后才淡掉。
       罩子本来就是黑的:黑底下把场面换成推演、镜头一步摆到天花板(不带过渡),黑退开、法庭从眼神底下露出来,停一下,眼神淡出。
       之后在推演里去事件簿、回天花板,镜头照旧转。 */
    const toCourt = quiet => {                                 // 黑底下把场面换成推演,镜头一步摆到天花板
      preludeNoted = 2;
      const EB = window.EventBook; if (EB && EB.deliver) (pre.deliver || []).forEach(d => EB.deliver(d));
      preludeSkip = vol0; tubeClear(); loadVolume(vol0);
      const wv = d2WorldEl; if (wv) wv.style.transition = 'none';
      courtPose.cur = 'ceil'; if (window.__d2Court) window.__d2Court.pose('ceil');
      if (wv) { void wv.offsetWidth; setTimeout(() => { wv.style.transition = ''; }, 120); }
      courtOpenSfx(quiet);
    };
    const live = () => preludeOn && state.vol === vol0;
    const resume = !!((VOLUMES[vol0].trial || {}).resume);       // 接着上一段往下推:不再敲槌
    /* 这一段要写信(用户 2026-12-21):眼神念完先揭掉、回到桌面,在手记里写(和前四宗同一套);信寄走以后屋子压黑,黑底下接回推演。
       暗语信(write:'cipher')也排在这个位置。重玩时信已经寄过,就和不写信的段一样,法庭直接从眼神底下出来。 */
    const wr = pre.write === 'cipher' ? (window.MP_CIPHER ? 'cipher' : null) : (pre.write === 'ask' && askSent().indexOf(vol0) < 0 && window.MP_RESTORE ? 'ask' : null);
    const done = () => {
      if (over) return; over = true;
      if (wr) {
        ov.classList.remove('in'); setTimeout(() => { if (ov.parentNode) ov.remove(); }, 750);
        const after = () => { if (!live()) return; wpBlack(true, 700, () => { if (live()) toCourt(resume); setTimeout(() => wpBlack(false, 900), 500); }); };
        preludeT.push(setTimeout(() => { if (!live()) return; if (wr === 'cipher') window.MP_CIPHER.open({ onDone: after }); else askCompose(vol0, after); }, 900));
        return;
      }
      ov._keep = true;
      setTimeout(() => {
        if (live()) toCourt(resume);
        setTimeout(() => { ov.classList.add('under'); setTimeout(() => { ov.classList.remove('in'); setTimeout(() => { if (ov.parentNode) ov.remove(); }, 750); }, 1300); }, 200);
      }, 60);
    };
    ov._step = () => { if (lock) return 'wait'; if (shown < ps.length) { next(); return 'line'; } done(); return 'done'; };
    ov.addEventListener('click', e => { e.stopPropagation(); ov._step(); });
  }
  canvas.addEventListener('click', e => preludeTap(e.target));
  /* 进推演的声音(用户 2026-12-21):BGM 关掉;合成一段法庭——满堂人声嗡嗡,法槌三响,人声随着槌声静下来,剩一点空屋子的底噪和挪椅子的窸窣。
     全是 WebAudio 现合成的,不用素材;响度跟音效音量走。出了推演(载入别的卷)BGM 再淡回来,见 loadVolume。 */
  let courtAC = null, courtBgmOff = false;
  function courtOpenSfx(quiet) {   // quiet=接着上一段往下推:只把 BGM 收掉,不再响人声和法槌
    try { const b = $('bgm'); if (b && !b.paused) { courtBgmOff = true; const v0 = b.volume, t0 = performance.now(); (function f() { const k = Math.min(1, (performance.now() - t0) / 900); try { b.volume = v0 * (1 - k); } catch (e) {} if (k < 1) requestAnimationFrame(f); else { try { b.pause(); } catch (e) {} } })(); } } catch (e) {}
    if (quiet) return;
    try {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      const ac = courtAC = courtAC || new C(); if (ac.state === 'suspended') ac.resume();
      let sv = 80; try { const v = parseInt(localStorage.getItem('missplaced_sfx_volume'), 10); if (!isNaN(v)) sv = v; } catch (e) {}
      const t = ac.currentTime + .05, out = ac.createGain(); out.gain.value = Math.max(0, Math.min(1, sv / 100)) * 1.1; out.connect(ac.destination);
      const noise = sec => { const n = Math.floor(ac.sampleRate * sec), bf = ac.createBuffer(1, n, ac.sampleRate), d = bf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return bf; };
      /* 厅堂的回响:一段衰减的噪声当脉冲响应 */
      const rv = ac.createConvolver(); { const n = Math.floor(ac.sampleRate * 2.2), bf = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = bf.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6); } rv.buffer = bf; }
      const wet = ac.createGain(); wet.gain.value = .42; rv.connect(wet); wet.connect(out);
      /* 一 人声:几条带通噪声,各自忽大忽小,合起来像一屋子人在低声说话 */
      const K1 = 1.7, hush = ac.createGain();
      hush.gain.setValueAtTime(0, t); hush.gain.linearRampToValueAtTime(1, t + .5); hush.gain.setValueAtTime(1, t + K1);
      hush.gain.linearRampToValueAtTime(.55, t + K1 + .35); hush.gain.linearRampToValueAtTime(.2, t + K1 + 1.0); hush.gain.linearRampToValueAtTime(0, t + K1 + 2.3);
      hush.connect(out); hush.connect(rv);
      [[260, .9, .11], [420, 1.2, .1], [640, 1.4, .085], [950, 1.6, .06], [1500, 2, .03]].forEach((b, k) => {
        const src = ac.createBufferSource(); src.buffer = noise(5); src.loop = true;
        const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = b[0]; bp.Q.value = b[1] * 2.2;
        const g = ac.createGain(); g.gain.value = b[2] * .55;
        [2.3 + k * .9, 5.1 + k * 1.3].forEach((hz, j) => { const lf = ac.createOscillator(), lg = ac.createGain(); lf.frequency.value = hz * (.85 + Math.random() * .3); lg.gain.value = b[2] * (j ? .22 : .32); lf.connect(lg); lg.connect(g.gain); lf.start(t); lf.stop(t + 5); });
        src.connect(bp); bp.connect(g); g.connect(hush); src.start(t); src.stop(t + 5);
      });
      /* 二 法槌:木头砸在木座上——一记低沉的闷响加一下脆的,带厅堂回响 */
      const knock = (at, amp) => {
        const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(210, at); o.frequency.exponentialRampToValueAtTime(82, at + .16);
        g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.95 * amp, at + .004); g.gain.exponentialRampToValueAtTime(.0008, at + .34);
        o.connect(g); g.connect(out); g.connect(rv); o.start(at); o.stop(at + .4);
        const o2 = ac.createOscillator(), g2 = ac.createGain(); o2.type = 'triangle'; o2.frequency.setValueAtTime(520, at); o2.frequency.exponentialRampToValueAtTime(330, at + .06);
        g2.gain.setValueAtTime(.4 * amp, at); g2.gain.exponentialRampToValueAtTime(.0008, at + .09); o2.connect(g2); g2.connect(out); g2.connect(rv); o2.start(at); o2.stop(at + .12);
        const n = ac.createBufferSource(); n.buffer = noise(.06); const hp = ac.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 1900; hp.Q.value = .8;
        const g3 = ac.createGain(); g3.gain.setValueAtTime(.5 * amp, at); g3.gain.exponentialRampToValueAtTime(.0008, at + .045); n.connect(hp); hp.connect(g3); g3.connect(out); g3.connect(rv); n.start(at);
      };
      knock(t + K1, 1); knock(t + K1 + .62, .88); knock(t + K1 + 1.24, 1);
      /* 三 静下来以后:空屋子的底噪,几下挪椅子、衣料的窸窣,慢慢也没了 */
      { const src = ac.createBufferSource(); src.buffer = noise(4); src.loop = true; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 240;
        const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.05, t + 1); g.gain.setValueAtTime(.05, t + 6); g.gain.linearRampToValueAtTime(0, t + 11);
        src.connect(lp); lp.connect(g); g.connect(out); src.start(t); src.stop(t + 11.2); }
      [[K1 + 2.0, 900, .05, .16], [K1 + 2.7, 1400, .035, .1], [K1 + 3.6, 700, .03, .2]].forEach(x => {
        const at = t + x[0], n = ac.createBufferSource(); n.buffer = noise(.3); const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = x[1]; bp.Q.value = 1.2;
        const g = ac.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(x[2], at + x[3] * .4); g.gain.linearRampToValueAtTime(0, at + x[3]);
        n.connect(bp); bp.connect(g); g.connect(rv); g.connect(out); n.start(at); n.stop(at + .32);
      });
    } catch (e) { try { console.warn('courtOpenSfx', e); } catch (x) {} }
  }
  function preludeGo() {
    if (!preludeOn || d2Cam !== 'wall') return;
    const i = state.vol, pre = VOLUMES[i].prelude, EB = window.EventBook;
    if (EB && EB.deliver) (pre.deliver || []).forEach(d => EB.deliver(d));   // 号外登进事件簿
    preludeSkip = i; tubeClear();
    loadVolume(i);                                                          // 这回走推演分支(同一拍里完成,镜头不动)
    courtPose.cur = 'wall'; if (window.__d2Court) window.__d2Court.pose('ceil');   // 人已经在墙前:直接从墙仰头上去
    setTimeout(courtOpenSfx, 900);
  }
  /* ----- 来人(迪·普莱西进屋):本卷文书都上架后,留一阵给玩家读信 → 门外脚步声预告 → 进屋问话。
     他只拿摊在桌面上的线人信(用户 2026-12-11):还卷在筒里没取出来的、已经贴进手记的,他都不碰(火柴和烧信 2026-12-15 按用户意思去掉)。
     这一卷没有回信要到时(askMailFor 的 src:'blank'),开头不送那只深色的筒,桌上没有信可拿(用户 2026-12-15 去掉空白信纸)。
     被带走:那封回信没贴进手记,它那一页就空着(2026-12-14 起不再罚下一卷一张白纸,见下面 SEIZE_*)。数据:VOL.visit / prelude.visit = { wait?, lines[], caughtAt?, noCatch? } ----- */
  const VISIT_KEY = 'missplaced_s' + SL + CASE_NS + '_visit_v1';
  const visitList = k => { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch (e) { return []; } };
  /* 信被来人收走以后(用户 2026-12-14,canon G54):被收走的那封回信没贴进本子,它那一页就空着、以后也不补;下一卷照常发信、照常回信。
     整份存档里头一回被收走:下一封去信落款后多一句附言 SEIZE_ASK(钢笔自己写上去),那封信的回信开头多一句 SEIZE_REP;只说这一次。
     存档(跨宗,按存档位):{ st:'due' } 等着写进下一封信;{ st:'asked', ref:'c3v2' } 已写进这一封,回信和本子里都照这个 ref 显示。 */
  const SEIZE_KEY = 'missplaced_s' + SL + '_ask_seized_v1';
  const SEIZE_ASK = '附：此次的信件已被迪·普莱西警官收去，恐怕我们的通信要中断了。', SEIZE_REP = '眼下，你名义上是疗养，只要将信尽快收起不摊在案头，他们不敢硬来搜你的屋子。';
  const seizeGet = () => { try { return JSON.parse(localStorage.getItem(SEIZE_KEY) || 'null'); } catch (e) { return null; } };
  const seizeSet = v => { try { localStorage.setItem(SEIZE_KEY, JSON.stringify(v)); } catch (e) {} };
  function seizeWrap(a, c, i, writing) {                     // a=某一卷的 ask;该带那两句的就返回带上的副本,别的原样返回
    if (!a || !a.cloze || !a.reply) return a;
    const z = seizeGet(); if (!z) return a;
    if (!(z.ref === 'c' + c + 'v' + i || (writing && z.st === 'due'))) return a;
    return Object.assign({}, a, { cloze: Object.assign({}, a.cloze, { ps: SEIZE_ASK }),   /* 附言不在 report 里:写信时纸上先没有,空填对了钢笔才写(用户 2026-12-19);手记底稿里排在落款后面 */
      reply: Object.assign({}, a.reply, { body: SEIZE_REP + '\n' + (typeof a.reply.body === 'string' ? a.reply.body : MP.L(a.reply.body)) }) });
  }
  const visitPush = (k, v) => { try { const a = visitList(k); if (a.indexOf(v) < 0) { a.push(v); localStorage.setItem(k, JSON.stringify(a)); } } catch (e) {} };
  let visitRun = false, visitT = [], visitLock = false;   // visitLock:他在屋里说话的那一段,镜头钉在门上,不许自己转走
  const visitData = () => { const V = VOLUMES[state.vol]; return V && (preludeOn ? (V.prelude && V.prelude.visit) : V.visit); };
  const visitDue = () => !!(window.MP_VISIT && visitData() && !visitRun && visitList(VISIT_KEY).indexOf(state.vol) < 0);
  const secretIds = () => DOCS.filter(d => d.id === ASK_DOC || d.secret).map(d => d.id);
  /* 回信贴进本子就算收好了。这件事以本子里的记录为准(用户实测 2026-12-10 查出两处):
     state.burn 不进存档,贴完退出再进会被当成「还没贴」,而那一页又已经贴过,卡在写信之前;
     state.burn 也不随换卷清掉,上一卷贴过以后,下一卷的回信会被当成「已经处理了」,贴不进本子。 */
  function qbPastedCur() { try { const ref = qbCurRef(); if (!ref) return false; const st = qbLoad(); return Object.keys(st).some(k => st[k] === ref); } catch (e) { return false; } }
  const burned = id => !!(state.burn && state.burn[id]) || (id === askId() && (qbPastedCur() || qbLostHas(qbCurRef())));   // 被收走的也照存档里的记录算(state.burn 不进存档):退出再进,筒是空的,也不再催着去贴(用户 2026-12-19)
  const secretLeft = () => secretIds().filter(id => state.loc[id] === 'pile' && !burned(id) && !(DOCS.find(d => d.id === id) || {}).blankMail);   // 还没收好的(空白信纸不算)
  /* 只有贴进手记才算收好(用户 2026-12-17:「这封信除了拖进手记里,都会被收走,即使压在别的文书下面」,canon G76 细化 G46):
     压在别的文书底下不算,卷在筒里也不算——他进来就是冲这封信,架子上那只筒他照拿。 */
  const secretExposed = () => secretLeft();
  function secretGone(id) { state.burn = state.burn || {}; state.burn[id] = true; state.cap[id] = true; if (state.selected === id) state.selected = null; }
  function visitClear() {
    visitT.forEach(clearTimeout); visitT = []; visitRun = false; if (visitLock) { visitLock = false; canvas.classList.remove('d2-lock'); }
    canvas.classList.remove('d2-door-hot');
    if (d2WorldEl) d2WorldEl.classList.remove('feet', 'rattle'); if (d2Cam === 'right') d2LookRight(false, true);
    try { if (window.MP_VISIT) MP_VISIT.clear(); } catch (e) {}
  }
  function visitStart(then) {
    const data = visitData(), vol0 = state.vol; if (!data) { then(); return; }
    visitRun = true;
    const alive = () => visitRun && state.vol === vol0;
    const busy = () => askBusy || !!retRun || !!looseRun || (canvas.classList.contains('d2-up') && d2Cam !== 'right') || canvas.classList.contains('ask-on');   // 正看着门不算忙:门照样会开   // 正在写信/寄信/抬头看墙:先不来
    const whenFree = f => { const go = () => { if (!alive()) return; if (state.phase !== 'spread') { visitRun = false; return; } if (busy()) { visitT.push(setTimeout(go, 1000)); return; } f(); }; go(); };
    visitT.push(setTimeout(() => whenFree(() => {
      canvas.classList.add('d2-door-hot');
      MP_VISIT.warn({ walk: data.walk, stand: data.stand, onStage: k => { if (!alive()) return; d2WorldEl.classList.toggle('feet', k >= 1); if (k === 2) { d2WorldEl.classList.remove('rattle'); void d2WorldEl.offsetWidth; d2WorldEl.classList.add('rattle'); } },
       onEnter: () => whenFree(() => {
        canvas.classList.remove('d2-door-hot');
        const left = secretLeft(), open = secretExposed(), lines = data.lines.slice();
        if (open.length && !data.noCatch) {                 // 没贴进手记的线人信他都拿:摊着的、压着的、还卷在筒里的(canon G76)
          const nm = data.name0 || '来人', inTube = open.every(id => state.cap[id]);
          lines.splice.apply(lines, [data.caughtAt == null ? 2 : data.caughtAt, 0].concat(inTube ? [
            { who: 'n', text: '（他的目光落在架上那只深色的筒上。）' },
            { who: 'v', name: nm, text: '这一只不像是卷宗。' },
            { who: 'l', text: '书记处夹错的废页，我正要随筒退回去。' },
            { who: 'v', name: nm, text: '那不必麻烦，我替您带出去。' },
            { who: 'n', text: '（他把筒里的信抽出来折好，收进了衣袋，空筒搁回了架上。）' }
          ] : (() => {
            // 他的目光落在信纸上:玩家点下一句时,这封信摆到画面右边,和左边的他对称站着;
            // 「我替您带出去」那一句说完再收:纸跟着最后那句旁白一起没(用户 2026-12-18)。
            const sd = DOCS.find(x => x.id === open[0]);
            // in-read:不加这个类,.f-scroll 会按暂存缩略卡只留 120px,信看着像被拦腰截断
            const prop = sd ? '<div class="file in-read card-letter k-' + sd.kind + '">' + cardInnerHTML(sd) + '</div>' : '';
            return [
              { who: 'n', text: '（他的目光落在桌上那张信纸上。）' },
              { who: 'v', name: nm, text: '这一张不像是卷宗。', prop: prop },
              { who: 'l', text: '书记处夹错的废页，我正要随筒退回去。' },
              { who: 'v', name: nm, text: '那不必麻烦，我替您带出去。' },
              { who: 'n', text: '（他把那张纸折起来，收进了衣袋。）', propOff: true }
            ];
          })()));
          open.forEach(id => { secretGone(id); state.off[id] = true; capDrop(id); });   // 真的收走:信没了,那只筒也从架上撤掉(不置 off 的话下一次重绘又把筒画回来),点不出来(用户 2026-12-17)
          qbLostAdd(qbCurRef());   // 哪一封被收走记进存档:主动来信连页一起撤,去信的回信在那一页上留一句话(用户 2026-12-18)
          try { if (qb.on) qbPaint(); } catch (e) {}
          if (!preludeOn && !seizeGet()) seizeSet({ st: 'due' });   // 头一回被收走:记下,下一封去信和它的回信各多一句
          render();
        }
        const wasRight = d2Cam === 'right';
        if (d2Cam === 'desk') d2LookRight(true, true);                // 门开了:镜头转过去看(画本/线人本开着就同时合上)
        visitLock = true; canvas.classList.add('d2-lock');           // 他在屋里的这一段:不能低头、不能转开
        visitT.push(setTimeout(() => { if (!alive()) return;
          MP_VISIT.talk({ lines: lines, onLine: l => { if (l && l.reveal && window.EventBook && EventBook.revealPerson) EventBook.revealPerson(l.reveal); }, onDone: () => { if (!alive()) return; visitLock = false; canvas.classList.remove('d2-lock'); d2WorldEl.classList.remove('feet', 'rattle'); d2LookRight(false, true); visitPush(VISIT_KEY, vol0); visitRun = false; persist(); then(); } });
        }, wasRight ? 300 : 1500));
      }) });
    }), data.wait == null ? 16000 : data.wait));
  }

  window.__d2Court = { pose: courtPose, active: () => canvas.classList.contains('d2-court') };
  function d2Say(t) { const e = $('d2LookHint'); if (!e) return; e.innerHTML = t || ''; e.classList.toggle('on', !!t); }   // 抬着头时画面下方的一行提示
  function d2CanLook() {
    return D2 && !!d2WorldEl && state.phase === 'spread' && !retRun && state.stage !== 'lock' && !deskDrag && !pillDrag && !labDrag && !slipDrag && !pauseOpen() && !$('archiveOverlay').classList.contains('show');
  }
  /* 向右看:屋子右侧那面墙和墙上的门。从桌面转过去,再点「回到桌面」转回来。 */
  /* 镜头转动与晕:有玩家反馈抬头/低头会晕(整屏一起转,眼睛觉得在转身,身体没动)。
     ·默认:转的那一秒多里把画面四周压暗、只留中间一圈(#d2Vig),视野窄了晕感会轻;
     ·「减少镜头转动」(暂停面板里的开关,存 missplaced_calm;没设过就跟系统的「减弱动态效果」):
       镜头不再转,姿态直接换好(#canvas.d2-calm 去掉过渡),换的那一下画面先黑一瞬再淡入(#d2Dip),像眨了一下眼。
     每次改镜头姿态之后调 d2Turned()。 */
  function d2Calm() { try { const v = localStorage.getItem('missplaced_calm'); return v === '1' || (v == null && window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } }
  function d2CalmSync() { canvas.classList.toggle('d2-calm', d2Calm()); const b = $('pauseCalm'); if (b) b.textContent = d2Calm() ? '淡入淡出（不转动）' : '转动镜头'; }
  function d2Turned() {
    let dip = $('d2Dip'); if (!dip) { dip = document.createElement('div'); dip.id = 'd2Dip'; canvas.appendChild(dip); const v = document.createElement('div'); v.id = 'd2Vig'; canvas.appendChild(v); }
    if (canvas.classList.contains('d2-calm')) { dip.style.transition = 'none'; dip.style.opacity = '1'; void dip.offsetWidth; dip.style.transition = 'opacity .55s ease'; dip.style.opacity = '0'; return; }
    canvas.classList.add('d2-turning'); clearTimeout(d2Turned.t); d2Turned.t = setTimeout(() => canvas.classList.remove('d2-turning'), 1350);
  }
  function d2LookRight(on, force) { d2LookSide('right', on, force); }
  /* 转身看后墙(壁炉)。只有几格戏用:on=从当前姿态直接转过去;off=把「后墙」这一项撤掉(紧接着由调用方转去窗或桌面),
     撤的那 1.7 秒里画面还带着后墙、藏着桌面(见样式 .d2-backout)。 */
  function d2LookBack(on) {
    if (!d2WorldEl) return;
    if (on) { qbAway(); sbClose(); d2Cam = 'back'; d2WorldEl.classList.add('tilt', 'back'); d2WorldEl.classList.remove('left', 'right', 'lev');
      canvas.classList.add('d2-up', 'd2-back'); canvas.classList.remove('d2-left', 'd2-right', 'd2-lev', 'd2-backout'); hideTip(); }
    else { d2WorldEl.classList.remove('back'); canvas.classList.remove('d2-back'); canvas.classList.add('d2-backout');
      clearTimeout(d2LookBack.t); d2LookBack.t = setTimeout(() => canvas.classList.remove('d2-backout'), 1750); }
    d2Turned(); d2WorldEl.classList.add('moving'); clearTimeout(d2Look.t); d2Look.t = setTimeout(() => d2WorldEl.classList.remove('moving'), 1700);
  }
  /* 向左看:左墙上的窗。和向右看是同一个动作,方向相反。 */
  function d2LookSide(side, on, force) {
    if (!d2WorldEl) return; on = !!on;
    if (visitLock && !force) return;
    if (!force && on && (!d2CanLook() || d2Cam !== 'desk')) return;
    if (!on && d2Cam !== side) return;
    if (on) { qbAway(); sbClose(); d2WorldEl.classList.remove('panning'); }   // 本子开着也一步转过去:收本子和转身同时走,不再先滑回桌面停一下(用户 2026-12-17,原 2026-12-11 的两段式作废)。
    // panning 是本子那一侧平移用的 .62 秒,转身要走镜头自己的 1.6 秒,所以这里摘掉
    d2Cam = on ? side : 'desk';
    d2WorldEl.classList.toggle('tilt', on); d2WorldEl.classList.toggle(side, on); d2WorldEl.classList.remove('lev');
    canvas.classList.toggle('d2-up', on); canvas.classList.toggle('d2-' + side, on); canvas.classList.remove('d2-lev');
    const back = MP.L({ zh: '回到桌面', en: 'Back to the desk' });
    const dn = $('d2LookDown'); if (dn) dn.textContent = !on ? '▼ ' + back : side === 'right' ? '◀ ' + back : back + ' ▶';
    d2Turned(); d2WorldEl.classList.add('moving'); clearTimeout(d2Look.t); d2Look.t = setTimeout(() => d2WorldEl.classList.remove('moving'), 1700);
    if (on) hideTip();
  }
  function d2Look(up, force, shot) {                                           // shot='lev'：落到扳手特写（只有送回无关文书那一段用）；不给就是事件簿特写
    if (!d2WorldEl) return; up = !!up;
    if (mapUp && !force) { if (!up) mapWallLook(false); return; }           // 地图卷抬着头:低头走它自己那套还原
    if (!D2 && !force && DESK2_ON && isMap()) { if (up) mapWallLook(true); return; }   // 地图卷:点「事件簿 ▲」抬头
    if (visitLock && !force) return;
    if (d2Cam === 'right' || d2Cam === 'left') { const sd = d2Cam; d2LookSide(sd, false, true); if (!up) return; }   // 正看着门或窗:先转回桌面
    if (!force && d2Fin) { if (!up) d2FinContinue(); return; }                 // 收尾：墙上看完事件簿，「低头」就是继续
    if (!force && (!d2CanLook() || (d2Cam === 'wall') === up)) return;
    if (!up) { const m = $('eb-modal'); if (m) m.classList.remove('show'); }   // 低头：墙上点开的文书一并收起
    if (up) { qbAway(); sbClose(); d2WorldEl.classList.remove('panning'); }   // 同上:本子开着抬头看事件簿也一步到位(panning 的 .62 秒要摘掉,抬头走 1.6 秒)
    d2Cam = up ? 'wall' : 'desk';
    { const uw = !up && d2WorldEl.classList.contains('tilt') && !d2WorldEl.classList.contains('lev'); d2WorldEl.classList.toggle('unwall', uw); canvas.classList.toggle('d2-unwall', uw); }   // 从事件簿低头:推近留到格架出画之后(见 archive.html #d2World.unwall)
    d2WorldEl.classList.toggle('tilt', up); canvas.classList.toggle('d2-up', up);
    if (preludeOn && up && preludeNoted === 2) canvas.classList.add('d2-pre-go');
    d2WorldEl.classList.toggle('lev', up && shot === 'lev'); canvas.classList.toggle('d2-lev', up && shot === 'lev');
    d2Turned(); d2WorldEl.classList.add('moving'); clearTimeout(d2Look.t); d2Look.t = setTimeout(() => { d2WorldEl.classList.remove('moving', 'unwall'); canvas.classList.remove('d2-unwall'); }, 1700);   // 镜头转动时透明筒身只画近侧
    if (up) hideTip();
  }

  /* desk2·窄栏：打孔机 + 标签架（挂标签阶段）／法官的本子（疑点阶段）。占位美术全是 CSS 画的，日后换图不动交互。
     旧一笔画格上的悬停气泡下沉成一张张实体标签（= 目录条目标题，小字 = 条目附注）。 */
  let sideEl = null;
  const capObj = {};          // desk2：docId -> 立体邮筒元素（在 #d2World 里）
  function ensureSide() {
    if (sideEl) return sideEl;
    sideEl = document.createElement('div'); sideEl.id = 'd2Side'; sideEl.className = 'd2-side';
    sideEl.innerHTML =
      '<div class="d2-rack" id="d2Rack"></div>' +
      '<div class="d2-note" id="d2Note"><div class="d2-note-hd" id="d2NoteHd"></div><div class="d2-note-slips" id="d2Slips"></div></div>';
    fileLayer.parentNode.insertBefore(sideEl, fileLayer);
    const dk = document.createElement('div'); dk.id = 'd2Dock'; dk.className = 'd2-dock';
    dk.innerHTML = '<div class="d2-dock-zone" id="d2DockZone"></div>';
    fileLayer.parentNode.insertBefore(dk, fileLayer.nextSibling);
    return sideEl;
  }
  function buildRackNodes() {
    ensureSide();
    const rack = $('d2Rack'); rack.innerHTML = '';
    rack.classList.toggle('dense', NODES.length >= 7);
    NODES.forEach(n => {
      const ent = entryById(n.entry);
      const el = document.createElement('div');
      el.className = 'd2-label'; el.dataset.node = n.id;
      el.innerHTML = '<span class="d2-hole"></span><span class="d2-label-t">' + (ent ? (MP.L(ent.title) || '') : handNo(n.no)) + '</span>';   // 只留标题：副标题(条目附注)按用户要求去掉
      el.addEventListener('click', e => { e.stopPropagation(); if (el._strDragged) { el._strDragged = false; return; } rackClick(n.id); });
      el.addEventListener('pointerdown', e => labDragDown(e, n.id));   // 按住标签牌拖动：进了某只壳子的热区就自动绑上去
      el.addEventListener('mouseenter', renderStrings); el.addEventListener('mouseleave', renderStrings);   // 悬停标签：它那根线变实
      rack.appendChild(el);
      nodeEls[n.id] = el;
    });
    $('d2NoteHd').textContent = MP.L({ zh: '手记', en: 'Notes' });
    const box = $('d2Slips'); box.innerHTML = '';
    doubtSlips().forEach(sl => {
      const el = document.createElement('div');
      el.className = 'd2-slip' + (sl.face ? ' face' : ''); el.dataset.slip = sl.id; el.textContent = MP.L(sl.text) || '';
      el.addEventListener('pointerdown', e => slipDragDown(e, sl.id, null));
      el.addEventListener('click', e => e.stopPropagation());
      box.appendChild(el);
    });
  }

  /* 地图模式：铺地图 + 站点标记 + 隐藏路线（点选流复用 onCellClick） */
  /* 地图槽位的占位美术(board.slotArt;用户 2026-12-04):槽位不再是一张空纸格,而是画在地图上的一处地方。
     'estate'=庄园:文书拖进去以后不留纸页,变成它那一样作物(doc.mark)印在庄园右上角、压在建筑底下,像后院里种的东西;
     'station'=车站:文书拖进去以后,站名印在车站那块空牌子上。全是占位的线稿,日后换图只动这里。 */
  const SLOT_FRUIT = {
    grape: '<path d="M0 -20 q10 -10 18 -2" fill="none" stroke="#4a6a2a" stroke-width="3"/><path d="M2 -18 q14 -14 20 2 q-12 4 -20 -2z" fill="#5c8a34" stroke="#2e4a18" stroke-width="1.5"/><g fill="#6a3a8a" stroke="#3a1c52" stroke-width="1.5"><circle cx="-10" cy="-8" r="7"/><circle cx="2" cy="-8" r="7"/><circle cx="14" cy="-6" r="7"/><circle cx="-4" cy="3" r="7"/><circle cx="8" cy="4" r="7"/><circle cx="2" cy="14" r="7"/></g>',
    olive: '<path d="M-20 12 Q0 -6 22 -16" fill="none" stroke="#5a4a2a" stroke-width="3"/><g fill="#7a8a4a" stroke="#3e4a22" stroke-width="1.5"><path d="M-12 6 q-2 -16 10 -18 q2 14 -10 18z"/><path d="M4 -4 q0 -16 12 -16 q0 14 -12 16z"/><path d="M-4 4 q12 2 16 12 q-12 0 -16 -12z"/></g><g fill="#3a4a26" stroke="#1e2a12" stroke-width="1.5"><ellipse cx="-8" cy="14" rx="6" ry="8"/><ellipse cx="10" cy="6" rx="6" ry="8"/><ellipse cx="20" cy="-6" rx="5" ry="7"/></g>',
    lemon: '<g fill="#e8c82a" stroke="#8a6a0a" stroke-width="1.5"><path d="M-22 4 q4 -16 18 -14 q10 2 10 12 q-2 12 -16 12 q-10 0 -12 -10z"/><path d="M0 -6 q6 -14 18 -10 q10 4 8 14 q-4 10 -16 8 q-10 -2 -10 -12z"/></g><path d="M4 -14 q8 -12 18 -6 q-8 8 -18 6z" fill="#5c8a34" stroke="#2e4a18" stroke-width="1.5"/>',
    wheat: '<g stroke="#8a6a1a" stroke-width="2.5" fill="none"><path d="M-12 22 Q-10 0 -14 -18 M2 22 Q2 0 2 -22 M14 22 Q12 0 18 -16"/></g><g fill="#e0b84a" stroke="#8a6a1a" stroke-width="1.2"><path d="M-14 -18 q-8 4 -6 12 q8 -2 6 -12z M-14 -18 q8 4 6 12 q-8 -2 -6 -12z M-13 -6 q-8 4 -6 12 q8 -2 6 -12z M-13 -6 q8 4 6 12 q-8 -2 -6 -12z"/><path d="M2 -22 q-8 4 -6 12 q8 -2 6 -12z M2 -22 q8 4 6 12 q-8 -2 -6 -12z M2 -10 q-8 4 -6 12 q8 -2 6 -12z M2 -10 q8 4 6 12 q-8 -2 -6 -12z"/><path d="M18 -16 q-8 4 -6 12 q8 -2 6 -12z M18 -16 q8 4 6 12 q-8 -2 -6 -12z M16 -4 q-8 4 -6 12 q8 -2 6 -12z M16 -4 q8 4 6 12 q-8 -2 -6 -12z"/></g>',
    orange: '<g fill="#e8862a" stroke="#8a4a0a" stroke-width="1.5"><circle cx="-8" cy="6" r="13"/><circle cx="12" cy="-2" r="13"/></g><path d="M10 -14 q8 -10 18 -4 q-8 8 -18 4z" fill="#5c8a34" stroke="#2e4a18" stroke-width="1.5"/><path d="M-8 -6 v-5 M12 -14 v-5" stroke="#5a4a2a" stroke-width="2"/>'
  };
  function slotArtHTML(kind, key) {                          // key=已经放进来的那一件(作物名/站名):给了就直接画上(事件簿里那张摆好的地图用)
    const fs = key ? (key.length > 6 ? 11 : key.length > 4 ? 16 : 19) : 19;
    if (kind === 'estate') return '<svg class="pt-art" viewBox="0 0 118 160" aria-hidden="true">' +
      '<g class="pt-mark" transform="translate(88 40) scale(1.55)">' + (key && SLOT_FRUIT[key] || '') + '</g>' +                                   // 作物:画在建筑后面(先画)
      '<path d="M4 132 Q59 118 114 132 V140 H4 Z" fill="rgba(60,48,28,.35)"/>' +
      '<g stroke="#3a2a18" stroke-width="2.5" stroke-linejoin="round"><path d="M16 130 V74 H98 V130 Z" fill="#d9c9a4"/><path d="M8 76 L57 40 L106 76 Z" fill="#9a5a3a"/>' +
      '<path d="M28 72 V46 H46 V72" fill="#d9c9a4"/><path d="M24 48 L37 34 L50 48 Z" fill="#9a5a3a"/>' +
      '<path d="M48 130 V102 Q57 92 66 102 V130 Z" fill="#4a3220"/><rect x="24" y="88" width="14" height="18" fill="#5a6a78"/><rect x="76" y="88" width="14" height="18" fill="#5a6a78"/></g></svg>';
    return '<svg class="pt-art" viewBox="0 0 118 160" aria-hidden="true">' +
      '<path d="M4 132 Q59 118 114 132 V140 H4 Z" fill="rgba(60,48,28,.35)"/>' +
      '<g stroke="#3a2a18" stroke-width="2.5" stroke-linejoin="round"><path d="M14 130 V78 H104 V130 Z" fill="#cfc0a0"/><path d="M6 80 H112 L100 62 H18 Z" fill="#6a5a4a"/>' +
      '<circle cx="59" cy="70" r="9" fill="#efe6d0"/><path d="M59 64 V70 L63 73" fill="none" stroke-width="2"/>' +
      '<path d="M48 130 V104 Q59 94 70 104 V130 Z" fill="#4a3220"/><rect x="22" y="92" width="16" height="20" fill="#5a6a78"/><rect x="80" y="92" width="16" height="20" fill="#5a6a78"/>' +
      '<path d="M22 54 V62 M96 54 V62" fill="none"/><rect x="8" y="26" width="102" height="30" rx="2" fill="#efe6d0"/></g>' +
      '<text class="pt-sign" x="59" y="48" text-anchor="middle" font-size="' + fs + '">' + (key || '') + '</text></svg>';
  }
  window.MP_SLOTART = slotArtHTML;
  function buildMapNodes() {
    const stage = $('mapStage'); if (!stage) return;
    stage.querySelectorAll('.node.point, .route-svg').forEach(e => e.remove());   // 重载去重
    const mimg = $('mapImg'); if (mimg) mimg.style.backgroundImage = 'url("' + (window.MPA ? MPA(VOL.board.map.img) : VOL.board.map.img) + '")';
    NODES.forEach(n => {
      const el = document.createElement('div');
      el.className = 'node point station gated';
      el.style.left = n.mx + '%';
      el.style.top = n.my + '%';
      el.dataset.node = n.id;
      el.innerHTML =
        '<div class="ring"></div>' + (VOL.board.slotArt ? slotArtHTML(VOL.board.slotArt) : '') +
        '<div class="pt-label">' + MP.L(n.tag) + '</div>' +
        '<div class="cell-dot"></div>';
      el.addEventListener('click', () => handleCellTap(n.id));   // 同一点选流（含双击取回判定）
      el.addEventListener('pointerenter', () => showTip(n));    // 位号 / 名目走气泡，与其余归档页一致
      el.addEventListener('pointerleave', () => hideTip());
      stage.appendChild(el);
      nodeEls[n.id] = el;
    });
    mapSegs = []; mapDrawn = 0;
    if (!VOL.board.noRoute) {   // noRoute(如庄园地图：地块非线路)跳过路线，mapSegs 留空→drawRoute 自动 no-op
      const NS = 'http://www.w3.org/2000/svg';
      const W = VOL.board.map.w, H = VOL.board.map.h;
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', 'route-svg');
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      svg.setAttribute('preserveAspectRatio', 'none');
      // 路线拆成相邻站之间的独立段，便于按「正确前缀」逐段连通、绝不跳段
      for (let i = 0; i < MAP_POINTS.length - 1; i++) {
        const a = MAP_POINTS[i], b = MAP_POINTS[i + 1];
        const seg = document.createElementNS(NS, 'line');
        seg.setAttribute('class', 'route-line route-seg');
        seg.setAttribute('x1', a.mx / 100 * W); seg.setAttribute('y1', a.my / 100 * H);
        seg.setAttribute('x2', b.mx / 100 * W); seg.setAttribute('y2', b.my / 100 * H);
        svg.appendChild(seg);
        mapSegs.push(seg);
      }
      stage.appendChild(svg);
    }
    routeLine = null;
  }

  /* ===== 地图手卷（卷二·移植 namemap；单轴·卷面镜像·过80%自动铺完·光卷芯停左缘）===== */
  var MAP_RW = 29, MAP_LEAD = 116, MAP_W = 880, MAP_XMAX = MAP_W - 6, MAP_XMIN = MAP_RW;
  var mapCurX = MAP_XMAX, mapDragging = false, mapScrollBound = false, rollSfxAt = MAP_XMAX;
  function mapCscale() { return canvas.getBoundingClientRect().width / 1920; }
  function mapSfrac() { return Math.max(0, Math.min(1, (MAP_XMAX - mapCurX) / (MAP_XMAX - MAP_XMIN))); }
  function setMapScroll(x) {
    const MS = $('mapStage'); if (!MS) return;
    mapCurX = Math.max(MAP_XMIN, Math.min(MAP_XMAX, x));
    const f = mapSfrac();
    MS.style.setProperty('--cl', mapCurX + 'px');
    // 卷起时内联施加裁剪：让地图台(含站点/站名、路线，皆为其子级)随卷轴一同被裁走。
    // 裁剪线取卷轴左缘(mapCurX - MAP_RW，即 --rollL)，而非 mapCurX——否则会把也在其中的卷轴 #mapRoll 一并裁没。
    // 卷轴(z9)盖住其右侧到 mapCurX 之间的地图/站点，更左的被裁掉→地图与站点随卷轴同步卷走，卷轴本体始终留存。
    // （样式表里 .map-stage 那条 clip-path:inset(…var(--cl)…) 计算为 none、从未生效；内联可正常解析，仅卷起时用，铺开态清空以免裁掉地图边。）
    MS.style.clipPath = canvas.classList.contains('map-rollup') ? ('inset(0 0 0 ' + Math.max(0, Math.round(mapCurX - MAP_RW)) + 'px)') : '';
    MS.style.setProperty('--rollL', (mapCurX - MAP_RW) + 'px');
    MS.style.setProperty('--rw', MAP_RW + 'px');
    MS.style.setProperty('--mw', MAP_W + 'px');
    MS.style.setProperty('--rollBgX', (-(mapCurX - MAP_LEAD)) + 'px');
    const rm = MS.querySelector('.roll-map');
    if (rm) rm.style.opacity = (f < 0.82) ? 1 : Math.max(0, 1 - (f - 0.82) / 0.18);
    if (f > 0.05) { const h = $('mapScrollHint'); if (h) h.classList.add('gone'); }
    if (f >= 1 && !mapReady) onMapFullOpen();
  }
  function tweenMapScroll() {
    mapDragging = false;
    const s = mapCurX, t0 = performance.now(), dur = 560;
    (function step(ts) { const k = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - k, 3); setMapScroll(s + (MAP_XMIN - s) * e); if (k < 1) requestAnimationFrame(step); })(performance.now());
    setTimeout(() => { if (!mapReady) setMapScroll(MAP_XMIN); }, dur + 140);   // 后台标签 rAF 冻结兜底
  }
  function onMapFullOpen() {
    mapReady = true;
    stopMapNudge();
    canvas.classList.remove('spot-scroll');   // ⑦ 拖开到位 → 全场亮起、可操作
    const roll = $('mapRoll'); if (roll) roll.classList.add('parked');
    const h = $('mapScrollHint'); if (h) h.classList.add('gone');
    boardWrap.classList.add('unrolled');
    try { if (window.SFX && SFX.spread) SFX.spread(); } catch (e) {}   // 16 铺开：摄到底的那一声
    render();   // 去 gated、站点淡入、刷新提示（→点卷宗包拆封）
    /* toast('图，摊开了。') 已按文案删除 */
  }
  function bindMapScroll() {
    if (mapScrollBound) return; mapScrollBound = true;
    const roll = $('mapRoll'); if (!roll) return;
    roll.addEventListener('pointerdown', e => { if (!isMap() || mapReady) return; e.preventDefault(); mapDragging = true; stopMapNudge(); try { roll.setPointerCapture(e.pointerId); } catch (x) {} });   // ⑦ 卷轴入场即可拖；抓住即停微动
    window.addEventListener('pointermove', e => {
      if (!mapDragging || !isMap()) return;
      const MS = $('mapStage'); if (!MS) return;
      const lx = (e.clientX - MS.getBoundingClientRect().left) / mapCscale();
      if (Math.abs(lx - rollSfxAt) > 46) { rollSfxAt = lx; sfx('drag'); }   // 拖动摩擦声：每滚开约 30 单位点一次
      setMapScroll(lx); if (mapSfrac() > 0.8) tweenMapScroll();
    });
    window.addEventListener('pointerup', () => { mapDragging = false; const r = $('mapRoll'); if (r) r.classList.remove('grabbing'); });
  }
  var nudgeRAF = null;
  function startMapNudge() {   // 入场卷轴微动：真滚开一点点再收回，露出地图右缘（不是 transform 平移，故不露桌面缝）
    stopMapNudge();
    const t0 = performance.now();
    (function loop(ts) {
      if (mapReady || mapDragging || !isMap() || !canvas.classList.contains('spot-scroll')) { nudgeRAF = null; return; }
      const t = (ts - t0) / 1000;
      const d = (1 - Math.cos(t * 2 * Math.PI / 1.9)) / 2 * 26;   // 0→26→0 缓入缓出
      setMapScroll(MAP_XMAX - d);
      nudgeRAF = requestAnimationFrame(loop);
    })(performance.now());
  }
  function stopMapNudge() { if (nudgeRAF) { cancelAnimationFrame(nudgeRAF); nudgeRAF = null; } }
  function initMapScroll(startOpen) {
    bindMapScroll();
    const roll = $('mapRoll'), h = $('mapScrollHint');
    if (startOpen) {                    // 续档已开：瞬开、免拖、全场亮
      mapReady = true;
      canvas.classList.remove('spot-scroll');
      boardWrap.classList.add('unrolled');
      if (roll) roll.classList.add('parked');
      if (h) h.classList.add('gone');
      setMapScroll(MAP_XMIN);
      stopMapNudge();
    } else {                            // 新局：卷起待拖，其余桌面仅禁点；卷轴微动提示
      mapReady = false;
      canvas.classList.add('spot-scroll');
      boardWrap.classList.remove('unrolled');
      if (roll) roll.classList.remove('parked');
      if (h) h.classList.remove('gone');
      setMapScroll(MAP_XMAX);
      startMapNudge();
    }
  }

  /* ===========================================================
     地图卷·册子版（board.book；用户 2026-12-02）：
     没有卷宗包、暂存区、阅读区、大字版。左边一本可翻的册子，旁边一把裁信刀：把刀拖到摊开的那一页上＝裁下这一页；
     裁下的纸在左边随便拖；拖到右边地图的槽位上＝把它放进这一站；拖到槽位以外松手＝自己回左边。全程只有拖，没有点。
     状态沿用旧字段：loc='bundle' 还在册子里 / 'pile' 已裁下、在左边(state.desk 记位置) / 'cell' 在槽里。五站摆齐自动连线校验。
     =========================================================== */
  const isBook = () => isMap() && !!(VOL && VOL.board && VOL.board.book);
  const MBK = { pw: 397.5, ph: 540, left: 70, top: 96, x0: 50, y0: 96, x1: 956, y1: 1016, ss: 118 / 397.5, bz: 1.25 };   // bz=册子放大的倍数(用户 2026-12-10:字看不清);册子里面照 318×432 排版再整体放大,裁下来的散页同样大(pw×ph)
  MBK.bw = MBK.pw; MBK.bh = MBK.ph;   // 册子半边(一页)在桌上实际占的宽高
  let mb = null, mbSaved = null, mbVerT = null;
  const mbLive = () => !!mb && isBook() && mapReady && (state.phase === 'spread' || state.phase === 'stroke') && !mapStroking;
  function mbUnmount() { clearTimeout(mbVerT); if (mb && mb.layer) mb.layer.remove(); mb = null; canvas.classList.remove('map-book'); }
  function mbPageHTML(d) { return '<div class="mb-pg-t">' + MP.L(d.title) + '</div>' + (d.paras || []).map(x => '<p>' + MP.L(x) + '</p>').join(''); }
  function mbPt(e) { const r = canvas.getBoundingClientRect(), sc = (r.width / 1920) || 1; return { x: (e.clientX - r.left) / sc, y: (e.clientY - r.top) / sc }; }
  function mbSlotXY(n) { return { x: BOARD.left + n.mx / 100 * MAPST.w, y: BOARD.top + MAPST.top + n.my / 100 * MAPST.h }; }
  function mbHit(p) {
    if (!mapReady) return null;
    for (let i = 0; i < MAP_POINTS.length; i++) { const n = MAP_POINTS[i], c = mbSlotXY(n);
      if (!state.locked[n.id] && Math.abs(p.x - c.x) <= 68 && Math.abs(p.y - c.y) <= 88) return n.id; }
    return null;
  }
  function mbHot(id) { MAP_POINTS.forEach(n => { const el = nodeEls[n.id]; if (el) el.classList.toggle('mb-hot', n.id === id); }); }
  function mbClamp(x, y) { return { x: Math.max(MBK.x0, Math.min(MBK.x1 - MBK.pw, x)), y: Math.max(MBK.y0, Math.min(MBK.y1 - MBK.ph, y)) }; }
  function mbSpot() { const k = Math.max(0, DOCS.filter(d => state.loc[d.id] !== 'bundle').length - 1); return { x: 56 + (k % 5) * 125, y: 476, z: ++mb.z }; }   // 2026-12-11:左页有图了,散页不再压在左页上,改到册子下沿一字排开(每张露出页头)   // 散页和册子一样大了,左半边放不下并排:一张压一张叠在册子空着的左页上,每张露出页头的站名
  function mbMount() {
    mbUnmount(); if (!isBook()) return;
    canvas.classList.add('map-book');
    const bk = VOL.board.book, layer = document.createElement('div'); layer.id = 'mbLayer';
    if (bk.fine) layer.classList.add('mb-fine');   // 精印本(铁路公司出的观光手册):烫金封面、花饰页眉、首字放大
    const order = (bk.order || DOCS.map(d => d.id)).filter(id => DOCS.some(d => d.id === id));
    mb = { layer: layer, order: order, open: !!(mbSaved && mbSaved.open), idx: Math.max(0, Math.min(order.length - 1, (mbSaved && mbSaved.idx) || 0)), els: {}, z: 10, drag: null };
    mbSaved = null;
    Object.keys(state.desk || {}).forEach(k => { if (state.desk[k] && state.desk[k].z > mb.z) mb.z = state.desk[k].z; });
    layer.innerHTML = '<div class="mb-book" id="mbBook" style="zoom:' + MBK.bz + ';left:' + (MBK.left / MBK.bz) + 'px;top:' + (MBK.top / MBK.bz) + 'px"><div class="mb-half mb-l" id="mbL"></div><div class="mb-half mb-r" id="mbR"></div><div class="mb-tabs" id="mbTabs"></div></div>' +
      '<div class="mb-knife" id="mbKnife"><i></i><b></b></div>';
    canvas.insertBefore(layer, $('tipLayer'));
    DOCS.forEach((d, i) => {
      const el = document.createElement('div'); el.className = 'mb-page in'; el.dataset.id = d.id; el.innerHTML = mbPageHTML(d);
      el.style.setProperty('--rot', (((i * 7 + 3) % 5) - 2) * 0.7 + 'deg');
      el.addEventListener('pointerdown', e => mbPageDown(e, d.id));
      layer.appendChild(el); mb.els[d.id] = el;
    });
    $('mbTabs').addEventListener('click', e => { const t = e.target.closest && e.target.closest('.mb-tab'); if (t) { e.stopPropagation(); mbGoto(+t.dataset.i); } });
    $('mbKnife').addEventListener('pointerdown', mbKnifeDown);
    mbBook();
  }
  /* 册子的装法(用户 2026-12-11):每一站/每一处是一组——一张隔板(背面印图)+一页文字。摊开时左边是隔板背面的图,右边是文字;
     裁走的只是右边那页文字,图留在隔板上。每张隔板边上伸出一枚分页签(1、2、3…):还没翻过去的在右边,翻过去的在左边;
     点哪枚就翻到哪一组。不再用拖的翻页。 */
  function mbArt(id) { const A = window.MP_BOOK_ART || {}; return A[(window.MP_ACTIVE_CASE || 1) + ':' + id] || null; }
  function mbBook() {
    if (!mb) return;
    const B = $('mbBook'), L = $('mbL'), R = $('mbR'), T = $('mbTabs'), bk = VOL.board.book, n = mb.order.length; if (!B) return;
    B.classList.toggle('open', mb.open);
    if (T) T.innerHTML = mb.order.map((oid, i) => { const left = mb.open && i <= mb.idx;
      return '<div class="mb-tab ' + (left ? 'l' : 'r') + (mb.open && i === mb.idx ? ' on' : '') + '" data-i="' + i + '" style="top:' + (18 + i * 62) + 'px">' + (i + 1) + '</div>'; }).join('');
    if (!mb.open) { L.innerHTML = ''; R.className = 'mb-half mb-r cover'; R.innerHTML = '<div class="mb-cv">' + (bk.fine ? '<svg class="mb-emb" viewBox="0 0 120 60" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="60" cy="34" r="15"/><circle cx="60" cy="34" r="3.5"/><path d="M60 19v30M45 34h30M49.4 23.4l21.2 21.2M70.6 23.4l-21.2 21.2"/><path d="M44 30q-18 -14 -40 -12q8 6 16 7q-8 1 -12 5q10 3 18 1q-5 3 -6 7q14 0 24 -8M76 30q18 -14 40 -12q-8 6 -16 7q8 1 12 5q-10 3 -18 1q5 3 6 7q-14 0 -24 -8"/></svg>' : '') + '<em>' + MP.L(bk.kicker || '') + '</em><b>' + MP.L(bk.title) + '</b><small>' + MP.L(bk.sub || '') + '</small></div>'; return; }
    const id = mb.order[mb.idx], d = DOCS.find(x => x.id === id), cut = state.loc[id] !== 'bundle', art = mbArt(id);
    L.className = 'mb-half mb-l' + (art ? ' pic' : '');
    L.innerHTML = art ? '<div class="mb-pic">' + art.svg + '</div>' : '<div class="mb-verso">' + (mb.idx + 1) + '</div>';
    R.className = 'mb-half mb-r ' + (cut ? 'cut' : 'page');
    R.innerHTML = cut ? '<div class="mb-stub"></div><div class="mb-div">' + (mb.idx < n - 1 ? (mb.idx + 2) : '') + '</div>' : mbPageHTML(d) + '<span class="mb-no">' + (mb.idx + 1) + ' / ' + n + '</span>';
  }
  function mbGoto(i) {                                         // 点分页签:翻到第 i 组(合着的册子顺便打开)
    if (!mbLive() || mb.turning) return;
    i = Math.max(0, Math.min(mb.order.length - 1, i));
    if (mb.open && i === mb.idx) return;
    const dir = (!mb.open || i > mb.idx) ? 1 : -1, L = $('mbL'), R = $('mbR');
    const apply = () => { if (!mb) return; mb.open = true; mb.idx = i; mbBook(); try { persist(); } catch (e) {} updateHint(); };
    sfx('pageTurn');
    const out = dir > 0 ? R : L, inn = dir > 0 ? L : R, P = 'perspective(1600px) ';
    if (!out.animate) { apply(); return; }
    mb.turning = true;
    const a = out.animate([{ transform: P + 'rotateY(0deg)' }, { transform: P + 'rotateY(' + (dir > 0 ? -88 : 88) + 'deg)' }], { duration: 170, easing: 'ease-in' });
    a.onfinish = () => { apply(); if (mb) mb.turning = false; try { inn.animate([{ transform: P + 'rotateY(' + (dir > 0 ? 88 : -88) + 'deg)' }, { transform: P + 'rotateY(0deg)' }], { duration: 200, easing: 'ease-out' }); } catch (e) {} };
    setTimeout(() => { if (mb && mb.turning) { mb.turning = false; apply(); } }, 600);   // 后台标签动画不走时的兜底
  }
  /* 裁信刀：拖到摊开的那一页上松手＝沿书脊裁下这一页；别处松手＝刀回原位。 */
  function mbKnifeDown(e) {
    if (!mbLive() || (e.button != null && e.button !== 0)) return;
    e.preventDefault(); e.stopPropagation();
    const kn = $('mbKnife'), R = $('mbR'); kn.classList.add('drag'); sfx('pickup');
    const canCut = () => mb.open && state.loc[mb.order[mb.idx]] === 'bundle';
    const over = p => p.x >= MBK.left + MBK.bw - 30 && p.x <= MBK.left + MBK.bw * 2 + 10 && p.y >= MBK.top - 10 && p.y <= MBK.top + MBK.bh + 10;
    let hot = false;
    const mv = ev => { const p = mbPt(ev); kn.style.left = (p.x - 22) + 'px'; kn.style.top = (p.y - 250) + 'px'; hot = canCut() && over(p); R.classList.toggle('hot', hot); };
    const up = () => {
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      R.classList.remove('hot'); kn.classList.remove('drag');
      if (hot && mbLive()) {
        kn.classList.add('cutting'); kn.style.left = (MBK.left + MBK.bw - 20) + 'px'; kn.style.top = (MBK.top + MBK.bh - 300) + 'px'; sfx('riffle');
        setTimeout(() => { kn.classList.remove('cutting'); kn.style.left = ''; kn.style.top = ''; if (mb && isBook()) mbCut(mb.order[mb.idx]); }, 380);
      } else { kn.style.left = ''; kn.style.top = ''; sfx('lift'); }
    };
    mv(e);
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  }
  function mbCut(id) {
    if (state.loc[id] !== 'bundle') return;
    const el = mb.els[id];
    state.loc[id] = 'pile'; if (state.pileOrder.indexOf(id) === -1) state.pileOrder.push(id);
    state.desk[id] = mbSpot();
    el.classList.remove('in'); el.classList.add('free', 'noanim');                 // 先摆在书页原处，再滑到左下的空处
    el.style.left = (MBK.left + MBK.bw) + 'px'; el.style.top = MBK.top + 'px'; el.style.zIndex = 30 + state.desk[id].z;
    void el.offsetWidth; el.classList.remove('noanim');
    sfx('paper'); mbBook(); render();
  }
  /* 拖纸页：左边随便放；拖到槽位上＝放进去（槽里原有的那张换回左边）；从槽里拖出来、或拖到右边槽位以外松手＝回左边。 */
  function mbPageDown(e, id) {
    if (!mbLive() || (e.button != null && e.button !== 0)) return;
    const loc = state.loc[id]; if (loc === 'bundle') return;
    const from = loc === 'cell' ? state.cellOf[id] : null;
    if (from && state.locked[from]) return;
    e.preventDefault(); e.stopPropagation();
    const el = mb.els[id], p0 = mbPt(e), cur = state.desk[id];
    const home = cur ? { x: cur.x, y: cur.y } : null;
    const ox = from ? MBK.pw / 2 : p0.x - cur.x, oy = from ? 70 : p0.y - cur.y;
    const g = mb.drag = { id: id, moved: false, sx: e.clientX, sy: e.clientY };
    const mv = ev => {
      if (!g.moved && Math.hypot(ev.clientX - g.sx, ev.clientY - g.sy) < 4) return;
      const p = mbPt(ev);
      if (!g.moved) { g.moved = true; el.classList.remove('slot', 'bad'); el.classList.add('free', 'drag'); el.style.transformOrigin = ox + 'px ' + oy + 'px'; sfx('pickup'); }
      el.style.left = (p.x - ox) + 'px'; el.style.top = (p.y - oy) + 'px'; el.style.zIndex = 999;
      el.style.transform = 'rotate(-1.5deg) scale(' + (p.x > 972 ? .5 : 1) + ')';
      mbHot(mbHit(p));
    };
    const up = ev => {
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      mb.drag = null; mbHot(null); el.classList.remove('drag'); el.style.transform = ''; el.style.transformOrigin = '';
      if (!g.moved) { if (!from && cur) { cur.z = ++mb.z; } render(); return; }
      const p = mbPt(ev), node = mbHit(p), inLeft = p.x < 972;
      const drop = Object.assign(mbClamp(p.x - ox, p.y - oy), { z: ++mb.z }), back = home ? Object.assign({}, home, { z: mb.z }) : mbSpot();
      if (node) {
        if (node === from) { render(); return; }
        if (from) { if (state.cellFill[node]) swapTwoCells(from, node); else moveCellToCell(from, node); return; }
        const old = state.cellFill[node];
        if (old) { state.desk[old] = back; swapPileWithCell(id, node); } else archiveToCell(id, node);
        return;
      }
      state.desk[id] = inLeft ? drop : back;                                       // 槽位以外：左边就地放下；右边＝自己回左边
      if (from) retrieveCell(from); else { sfx(inLeft ? 'drop' : 'lift'); render(); }
    };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  }
  function mbRender() {
    if (!mb) return;
    DOCS.forEach(d => {
      const el = mb.els[d.id], loc = state.loc[d.id]; if (!el) return;
      if (mb.drag && mb.drag.id === d.id && mb.drag.moved) return;
      el.classList.remove('free', 'slot', 'bad', 'sealed', 'in');
      if (loc === 'pile') {
        const q = state.desk[d.id] || (state.desk[d.id] = mbSpot());
        el.classList.add('free'); el.style.left = q.x + 'px'; el.style.top = q.y + 'px'; el.style.zIndex = 30 + (q.z || 0);
      } else if (loc === 'cell' && nodeById(state.cellOf[d.id])) {
        const nid = state.cellOf[d.id], c = mbSlotXY(nodeById(nid));
        el.classList.add('slot'); el.style.left = (c.x - MBK.pw / 2) + 'px'; el.style.top = (c.y - MBK.ph / 2) + 'px'; el.style.zIndex = 12;
        el.classList.toggle('bad', !!state.badCells[nid]); el.classList.toggle('sealed', !!state.locked[nid]);
      } else el.classList.add('in');
    });
    mbBook();
  }
  function mbAutoVerify() { clearTimeout(mbVerT); mbVerT = setTimeout(() => { if (isBook() && state.phase === 'stroke') mapAutoStroke(); }, 700); }

  /* ===========================================================
     布局：依据每份文件的 loc 计算落位
     =========================================================== */
  function place(el, left, top, scale, z, opacity, lift) {
    el.style.left = left + 'px';
    el.style.top = (top - (lift || 0)) + 'px';
    el.style.transform = 'scale(' + scale + ')';
    el.style.zIndex = z;
    el.style.opacity = opacity;
  }

  function pileStep() {
    const n = state.pileOrder.length;
    if (n <= 1) return 0;
    const RESERVE = 200;                                          // 右侧预留空白供取回(不再铺满整行)
    const spread = (STAGE.w - RESERVE - FILE.w * PSCALE) / (n - 1);
    return Math.min(spread, 100);                                 // 紧凑：步距封顶，卡片左对齐成一叠，右侧留白
  }

  /* desk2：候选区默认排布——只排一行：顶端对齐，放得下就留缝并排居中，放不下就向右等距错开叠压。
     只是「刚抽出来时」的摆法：之后每张都可自由拖放，位置记在 state.desk。 */
  /* desk2：从邮管取出的第 k 份文书默认落在哪——左右交替、略微错开；之后玩家想怎么摆怎么摆 */
  function tubeSpot(k) {
    const xs = [DESK_L, DESK_R - DCARD_W, DESK_L + 130, DESK_L + 270];
    return { x: xs[k % xs.length], y: DESK.top + 8 + (k % 3) * 26, z: ++deskZ };
  }
  /* 给还没有桌面位置的文书补默认位（重阅预置 / 续档兜底） */
  function deskFillHomes() {
    Object.keys(state.desk).forEach(k => { if ((state.desk[k].z || 0) > deskZ) deskZ = state.desk[k].z; });
    let k = 0;
    DOCS.forEach(d => { if (state.loc[d.id] === 'pile' && (!state.desk[d.id] || typeof state.desk[d.id].x !== 'number')) state.desk[d.id] = tubeSpot(k++); });
  }
  function deskFiled(id) { return !!state.filed[id]; }
  /* 贴上即粘住(用户 2026-12-23):标签一连到文书上,文书立刻换成贴在公文纸上、抬头印着标签名的样子,不分对错;
     只是不盖章——章要等全部挂对那一刻才一份一份盖(deskFiled)。标签牌和线照旧留在壳子旁,可以拆下重挂;拆了文书就变回原样。 */
  /* lock 也算(2026-12-24 修):全部挂对那一刻阶段先变成 lock、章再一份一份盖;原先只认 tag,于是还没盖到的文书抬头先全没了、轮到它才重新出来(用户:「文书表头先消失了 又重新放了」)。 */
  function deskFormed(id) { return deskFiled(id) || (D2 && state.phase === 'spread' && (state.stage === 'tag' || state.stage === 'lock') && !!state.cellOf[id] && state.dock.indexOf(id) !== -1 && !state.off[id]); }
  function deskInnerH(id) { const h = (deskSize[id] || {}).h || 367; return Math.min(h, DOC_MAX); }   // 原文书这张纸的高（登记后要给公文纸的抬头和边让位，放不下就翻页）
  function deskH(id) { return deskInnerH(id) + (deskFormed(id) ? FORM.pad + FORM.head + FORM.foot : 0); }   // 桌上这张卡的外框高
  function deskW(id) { return DCARD_W + (deskFormed(id) ? FORM.pad * 2 : 0); }
  /* 筒的位置(canon G102):要么在架上第几个座(state.seat,0 起),要么立在桌上随便哪儿(state.free={x,y})。都是玩家拖的时候定的;
     不经拖动上架的(读旧档、线人筒自己上架、调试一键上架)补第一个空座,架子满了就立在架子右边。标签筒(state.lab)也占座或立在桌上。
     已经不在架上的筒,记录随手清掉。 */
  function labSeat() { const L = state.lab; return (L && L.v === state.vol && L.seat != null) ? L.seat : -1; }
  function seatOf(id) {
    const S = state.seat || (state.seat = {}), F = state.free || (state.free = {});
    Object.keys(S).forEach(k => { if (state.dock.indexOf(k) === -1) delete S[k]; });
    Object.keys(F).forEach(k => { if (state.dock.indexOf(k) === -1) delete F[k]; });
    if (F[id] && nearPipes(F[id].x, F[id].y)) F[id] = tubeFreeXY(F[id].x, F[id].y);                 // 旧档里立在邮管跟前的:往下挪出禁放的那一块
    if (state.dock.indexOf(id) === -1 || F[id]) return -1;
    if (S[id] != null && S[id] >= RACK_N) delete S[id];               // 旧档里坐在第 9、10 座的:重新找座
    if (S[id] == null) {
      const used = {}; Object.keys(S).forEach(k => { used[S[k]] = 1; }); if (labSeat() >= 0) used[labSeat()] = 1;
      let f = 0; while (used[f]) f++;
      if (f < RACK_N) S[id] = f; else { F[id] = { x: TUBE_WOOD_X, y: DOCK.top + (Object.keys(F).length % RACK_N) * DOCK.pitch }; return -1; }
    }
    return S[id];
  }
  function seatFreeNear(y, except) {                         // 离这个高度最近的空座(except=正拖着的那只自己的座算空);全满返回 -1
    const used = {}; state.dock.forEach(id => { if (id === except) return; const k = seatOf(id); if (k >= 0) used[k] = 1; });
    if (except !== '_lab' && labSeat() >= 0) used[labSeat()] = 1;
    let best = -1, bd = 1e9; for (let k = 0; k < RACK_N; k++) { if (used[k]) continue; const d = Math.abs(DOCK.top + k * DOCK.pitch - y); if (d < bd) { bd = d; best = k; } }
    return best;
  }
  function tubeFreeXY(x, y) {                                // 筒立在桌上的位置:松在邮管跟前(禁放)就挪到那一块外面最近的地方(用户 2026-12-24:不落回原位,就近放)
    y = Math.max(40, Math.min(1040, y));                     // 上下离桌边 40,和左右(40 / 1880)一样(用户 2026-12-24)
    if (nearPipes(x, y)) {
      const L = X3.OUT[0].x - 96, R = X3.OUT[2].x + 96, B = 316, c = [[B - y, x, B], [x - L, L, y]];
      if (R <= 1880) c.push([R - x, R, y]);
      c.sort((a, b) => a[0] - b[0]); x = c[0][1]; y = c[0][2];
    }
    return { x: Math.round(x), y: Math.round(y) };
  }   // 筒可以立在桌上任何位置,层级在文书之上(用户 2026-12-24;先前「挪到空地」的做法撤了)
  function tubePlace(id, seat, x, y) {                       // 玩家把筒放下:seat>=0 落进那个座,否则立在桌上 (x,y)
    const S = state.seat || (state.seat = {}), F = state.free || (state.free = {});
    if (seat >= 0) { S[id] = seat; delete F[id]; } else { F[id] = tubeFreeXY(x, y); delete S[id]; }
  }
  /* 正被玩家拖着挪地方的那只(已经放下过的)筒:标签牌和线要即时跟着它走(用户 2026-12-24),所以拖着的时候它算「在桌上」、位置取手上的。 */
  function tubeHeld(id) { return !!(pillDrag && pillDrag.id === id && pillDrag.moved && pillDrag.k === -1 && capObj[id]); }
  function dockXY(id) { if (tubeHeld(id)) return { x: capObj[id]._x, y: capObj[id]._y }; const k = seatOf(id), f = state.free && state.free[id]; return (k < 0 && f) ? { x: f.x, y: f.y } : { x: DOCK.x, y: DOCK.top + Math.max(0, k) * DOCK.pitch }; }   // 这只筒的圆心
  function deskIds() { return DOCS.map(d => d.id).filter(id => state.loc[id] === 'pile' && !state.off[id]); }
  /* 把一张卡的位置夹回候选区：左、上、右、下四边都不许出界（下边界按这张卡自己的高度算，矮卡能放得更靠下） */
  function deskClamp(id) {
    const p = state.desk[id]; if (!p) return;
    const h = deskH(id);
    p.x = Math.max(DESK_CLAMP.x0, Math.min(DESK_R - deskW(id), p.x));
    p.y = Math.max(DESK_CLAMP.y0, Math.min(Math.max(DESK_CLAMP.y0, DESK_CLAMP.y1 - h), p.y));
  }
  /* 只把被碰的那张翻到最上；别的文书谁压着谁，一概不动 */
  function deskToTop(id) { const p = state.desk[id]; if (p) p.z = ++deskZ; }
  function deskIsTop(id) { const p = state.desk[id]; if (!p) return false; return deskIds().every(o => o === id || state.cap[o] || (state.desk[o].z || 0) < (p.z || 0)); }   // 收在壳里的不算「压着别人」
  /* 一条边（上沿或下沿）上没被更上层文书盖住的最宽一段 → [起点, 宽度]（相对本卡左缘）；全被盖住返回 null。
     标签挂在上沿露出的那段、疑点纸条贴在下沿露出的那段，跟着实际露出的位置走。 */
  function deskFreeSpan(id, edge) {
    const p = state.desk[id], h = deskH(id), z = p.z || 0;
    const ey = edge === 'top' ? p.y : p.y + h;                 // 这条边所在的 y
    const y0 = ey - 28, y1 = ey + 28;                           // 挂件占的竖向范围
    let segs = [[p.x, p.x + deskW(id)]];
    deskIds().forEach(o => {
      if (o === id) return;
      if (state.cap[o]) return;                                 // 收在壳里的不遮挡
      const q = state.desk[o]; if ((q.z || 0) <= z) return;     // 只有更上层的才会盖住
      const qh = deskH(o);
      if (q.y > y1 || q.y + qh < y0) return;                    // 竖向不相干
      const a = q.x - 6, b = q.x + deskW(o) + 6, next = [];
      segs.forEach(sg => { if (b <= sg[0] || a >= sg[1]) { next.push(sg); return; }
        if (a > sg[0]) next.push([sg[0], a]); if (b < sg[1]) next.push([b, sg[1]]); });
      segs = next;
    });
    let best = null;
    segs.forEach(sg => { if (!best || sg[1] - sg[0] > best[1] - best[0]) best = sg; });
    if (!best || best[1] - best[0] < 62) return null;
    return [best[0] - p.x, best[1] - best[0]];
  }
  function stowXY() { return D2 ? [TUBE_OUT.x - 53, TUBE_OUT.y - 72] : [209 - 53, 244 - 72]; }   // 未摊开时文书收着的位置（desk2＝左缘卷轴里；旧布局＝卷宗包里）

  function relayout() {
    _pileHoverId = null;   // 重排会重置各卡 transform/z → 悬停态作废；清掉记忆，下一次 pointermove 重新判定
    const step = pileStep();
    const topId = state.pileOrder[state.pileOrder.length - 1];
    // desk2：叠放序＝各卡自己的 z（最后碰的最大）→ 名次；不会因为动了一张就全体换层
    const deskRank = {};
    if (D2) deskIds().sort((a, b) => ((state.desk[a].z || 0) - (state.desk[b].z || 0)) || (state.desk[a].x - state.desk[b].x))
      .forEach((id, i) => { deskRank[id] = i; });
    DOCS.forEach(d => {
      const el = fileEls[d.id];
      const loc = state.loc[d.id];
      el.classList.remove('top', 'below', 'in-read', 'selected', 'archived', 'map-archived', 'stowed', 'badfile', 'sealed', 'desk', 'mark-right', 'd2-fit', 'capped', 'filed');
      el.style.filter = '';   // 每次重排清掉内联滤镜：悬停「其余变暗」只在悬停时临时加，任何状态变化即复位，不残留
      var _rb = el.querySelector('.file-retrieve'); if (_rb) _rb.remove();   // 取回钮：每次重排先清，满足条件再挂
      if (D2 && loc === 'pile') {
        // 候选区大卡：阅读卡样式(in-read)，统一宽、高随全文（超高的封顶后可折角翻页），位置取玩家拖放的落点
        const p = state.desk[d.id] || (state.desk[d.id] = { x: DESK.left, y: DESK.top });
        const sz = deskSize[d.id] || { h: 367 };
        const filed = deskFormed(d.id);                                        // 已挂标签/已登记：外面多一圈公文纸，抬头是它的标签
        el.style.width = deskW(d.id) + 'px'; el.style.height = deskH(d.id) + 'px';
        el.classList.add('in-read', 'desk');
        el.classList.toggle('filed', filed);
        if (!sz.paged && deskInnerH(d.id) >= sz.h) el.classList.add('d2-fit');   // 全文卡：告诉翻页器别分页（只有放不下的才翻页）
        if (state.off[d.id]) { el.classList.add('stowed'); place(el, -DCARD_W - 140, p.y, 1, 5, 0); return; }   // 弃置件：扫出桌面左缘
        if (state.cap[d.id]) {                                               // 收在壳里：纸缩回右侧那只壳子里
          const c = dockXY(d.id);
          el.classList.add('capped', 'stowed'); place(el, c.x - 31, c.y - 44, 0.1, 5, 0); return;
        }
        if (d.id === state.selected) el.classList.add('selected');           // 命中卡：桌面高亮
        if (el._dragging) return;                                            // 正被拖着：位置由拖拽逐帧写，不抢
        deskClamp(d.id);                                                     // 旧存档/重量卡高后可能越界：落位前夹回候选区
        place(el, p.x, p.y, 1, 100 + (deskRank[d.id] || 0), 1);
      } else if (D2) {
        el.style.width = ''; el.style.height = '';
        el.classList.add('stowed');
        const xy = stowXY(); place(el, xy[0], xy[1], 0.5, 5, 0);
      } else if (loc === 'bundle') {
        el.classList.add('stowed');
        place(el, 209 - 53, 244 - 72, 0.5, 5, 0);
      } else if (loc === 'pile') {
        const slot = state.pileOrder.indexOf(d.id);
        const isTop = d.id === topId;
        place(el, STAGE.left + slot * step, STAGE.top, PSCALE, 20 + slot, 1, 0);   // 最右不再默认抬高，与其余齐平
        el.classList.add(isTop ? 'top' : 'below');
        if (d.id === state.selected) el.classList.add('selected');   // 选中的缩略图高亮
      } else if (loc === 'reading') {
        const slot = state.reading.indexOf(d.id);
        const s = RSLOT[slot];
        place(el, s.left, s.top, RSCALE, 200 + slot, 1);
        el.classList.add('in-read');
        if (d.id === state.selRead) el.classList.add('selected');
      } else if (loc === 'cell') {
        const n = nodeById(state.cellOf[d.id]);
        if (!n) { el.classList.add('stowed'); place(el, 209 - 53, 244 - 72, 0.5, 5, 0); return; }   // 安全网：格子不存在(脏数据)则收起,绝不取 undefined.x 崩溃
        // 大字版展开时棋盘已溶解，已填格卡应随溶解隐去(与 dsApply 同用 1-DS.p)；
        // 否则点暂存卡触发的 relayout 会把 opacity 重置为1，令已填格卡漏到读面上。
        // 大字版展开时：已填卡若已上噪声遮罩则保持满不透明(靠遮罩溶解隐去)，否则退回快速淡出曲线；非读态正常显示
        const archOp = canvas.classList.contains('read-on-board') ? (el._dsMask ? 1 : dsCardOp(DS.p)) : 1;
        if (isMap()) {
          // 卷二：卡片直接摊在站点上（站点坐标是 mapStage 的百分比，换算回 canvas 局部 px）
          const w = FILE.w * MSCALE, h = FILE.h * MSCALE;
          const cx = BOARD.left + n.mx / 100 * MAPST.w;
          const cy = BOARD.top + MAPST.top + n.my / 100 * MAPST.h;
          place(el, cx - w / 2, cy - h / 2, MSCALE, 40, archOp);
        } else {
          const w = FILE.w * CSCALE, h = FILE.h * CSCALE;
          place(el, BOARD.left + n.x - w / 2, BOARD.top + n.y - h / 2, CSCALE, 40, archOp);
        }
        el.classList.add('archived');
        if (isMap()) el.classList.add('map-archived');   // 仅用于把点击让给下方站牌，不再淡隐
        if (state.locked[state.cellOf[d.id]]) el.classList.add('sealed');   // 验证留存：卷二卡片退去只留站名，网格卷是绿封边
        if (state.badCells[state.cellOf[d.id]]) el.classList.add('badfile');   // ① 错格上的文件也标红
        if (d.id === state.selected) el.classList.add('selected');   // 选中的已放文书高亮（待移动/交换）
      }
    });
    renderPreview();   // 新交互：把当前选中文书渲染到预览区（独立于缩略图）
  }
  /* 预览区单一详图：居中于阅读区。选中=显示，无选中=隐藏。内容与缩略图同源(cardInnerHTML)。 */
  const READ_ONE = { left: 301, top: 400 };   // 单张 in-read(265×367 ×RSCALE) 在阅读区(50,370,900,610)内居中
  function renderPreview() {
    const pe = ensurePreviewEl();
    const id = state.selected;
    if (D2) {
      // desk2：没有独立预览卡——候选区的大卡自己就是阅读卡。这里只管「大字版跟着命中走」：
      // 命中清空 → 收起大字版；大字版开着时命中换了文书 → 就地换成新那份。
      pe.style.display = 'none'; pe._doc = null;
      if (!id) { readShownId = null; hideFullRead(); return; }
      if (canvas.classList.contains('read-on-board') && readShownId !== id) buildReadBoard();
      return;
    }
    // 「暂存待放」始终进预览；「已填格文书」仅在被主动点阅读区(纯查看)时进预览，且不改变落位
    if (!id || (state.loc[id] !== 'pile' && state.peek !== id)) { hideFullRead(); pe.style.display = 'none'; pe.innerHTML = ''; pe._doc = null; return; }
    const d = DOCS.find(x => x.id === id);
    if (!d) { pe.style.display = 'none'; return; }
    if (pe._doc !== id) {   // 换文书才重建内容（避免每帧重渲染打断翻页）
      pe.className = 'file in-read preview-card ' + (d.kind === 'ticket' ? 'card-ticket' : 'card-letter') + ' k-' + d.kind + ' doc-' + d.id;   // 附文书 id 类，便于按单篇微调排版（如 doc-g7 = 巴勒莫指南）
      pe.innerHTML = cardInnerHTML(d);
      pe._doc = id;
      // 放大态下换文书：不收回棋盘，只把大字内容同步换成新文书（收回仅由「清空选中」或「再点该文件」触发）
      if (canvas.classList.contains('read-on-board')) buildReadBoard();
    }
    pe.style.display = '';
    place(pe, READ_ONE.left, READ_ONE.top, RSCALE, 210, 1);
  }

  /* ===========================================================
     棋盘节点状态
     =========================================================== */
  function renderNodes() {
    if (isRestore() && !D2) return;   // 七格复原（旧布局）：无棋盘格,复原UI 自管
    if (isMap()) { renderMapNodes(); return; }
    if (D2) { renderSide(); return; }   // desk2：窄栏（标签架 / 本子）自管
    NODES.forEach(n => {
      const el = nodeEls[n.id];
      el.classList.remove('armed', 'visited', 'lit', 'valid', 'bad', 'sel', 'tip', 'start-cue');
      if (n.kind === 'archive') {
        el.classList.toggle('filled', !!state.cellFill[n.id]);
        if (state.locked[n.id]) el.classList.add('valid');         // 已验证留存
        if (state.badCells[n.id]) el.classList.add('bad');         // 验证不符·可取回
        if (state.selCell === n.id) el.classList.add('sel');       // 选中待取回/互换
        if (state.selEmptyCell === n.id) el.classList.add('sel');  // ③ 先点选的空格也高亮
        // 选中阅读件 + 空格 → 高亮可落
        if (state.selected && !state.cellFill[n.id]) el.classList.add('armed');   // 选中文书→空格可落高亮
      } else {
        if (state.phase === 'stroke') el.classList.add('armed');
      }
      if (state.visited.includes(n.id)) el.classList.add('visited');
      if (state.visited.length && n.id === state.visited[state.visited.length - 1]) el.classList.add('tip');   // 笔尖所在格
      // 起笔格：可起笔且尚未落笔时呼吸发光（与开场同一支）
      if (state.phase === 'stroke' && !state.stroking && !state.visited.length
          && startNode && n.id === startNode.id) el.classList.add('start-cue');
    });
  }

  /* 地图模式站点状态：filled/valid(locked)/bad/armed + 锁定后浮站名 */
  function renderMapNodes() {
    let nextIdx = 0;                                             // 连续正确前缀之后的那一站 = 「下一段待定」
    while (nextIdx < MAP_POINTS.length && state.cellFill[MAP_POINTS[nextIdx].id] === MAP_POINTS[nextIdx].doc) nextIdx++;
    const nextId = (mapReady && state.phase !== 'done' && MAP_POINTS[nextIdx]) ? MAP_POINTS[nextIdx].id : null;
    NODES.forEach(n => {
      const el = nodeEls[n.id]; if (!el) return;
      const locked = !!state.locked[n.id];
      const filledDoc = state.cellFill[n.id];
      el.classList.remove('armed', 'sel', 'tip');
      if (state.visited.length && n.id === state.visited[state.visited.length - 1]) el.classList.add('tip');   // 地图关同样标笔尖
      el.classList.toggle('gated', !mapReady);
      el.classList.toggle('filled', !!filledDoc);
      el.classList.toggle('valid', locked);
      el.classList.toggle('locked', locked);
      el.classList.toggle('bad', !locked && !!state.badCells[n.id]);   // 验证不符　可取回（卡片已淡隐，红标必须落在站牌上）
      el.classList.toggle('next', n.id === nextId && !locked);
      if (state.selected && !locked && !filledDoc) el.classList.add('armed');   // 选中文书 → 空站可落
      // 武装空站 / 选中站点文件 → 该站高亮(与 grid 选中格一致)：橙光凸显于压暗的地图之上
      if ((state.selEmptyCell === n.id || state.selCell === n.id || (state.selected && state.cellOf[state.selected] === n.id)) && !locked) el.classList.add('sel');
      const art = VOL.board.slotArt, fd = filledDoc ? DOCS.find(x => x.id === filledDoc) : null;
      if (art) {                                                                       // 占位美术:放进来的文书变成作物/站名,印在这一处地方上
        const key = fd ? (art === 'estate' ? (fd.mark || '') : MP.L(fd.title).replace(/站$/, '').replace(/ Station$/, '')) : '';
        if (el.dataset.mark !== key) {
          el.dataset.mark = key;
          const mk = el.querySelector('.pt-mark'), sg = el.querySelector('.pt-sign');
          if (mk) { mk.innerHTML = SLOT_FRUIT[key] || ''; mk.classList.remove('pop'); if (key) { void mk.getBoundingClientRect(); mk.classList.add('pop'); } }
          if (sg) { sg.textContent = key; sg.setAttribute('font-size', key.length > 6 ? 11 : key.length > 4 ? 16 : 19); sg.classList.remove('pop'); if (key) { void sg.getBoundingClientRect(); sg.classList.add('pop'); } }
        }
      }
      const lab = el.querySelector('.pt-label');
      if (lab && art) lab.textContent = locked ? MP.L(n.station) : '';                 // 有占位美术:格里不再写文件名(看作物/牌子)
      else if (lab) {
        if (locked) lab.textContent = MP.L(n.station);                                 // 连通锁定 → 站名
        else if (filledDoc) { const d = DOCS.find(x => x.id === filledDoc); lab.textContent = d ? MP.L(d.title) : ''; }  // 已放 → 文件名（只显名）
        else lab.innerHTML = '';   // 空 → 不写字（位号看悬停气泡）                                           // 空 → 位号（起始站/途径站…）
      }
    });
  }

  /* ===========================================================
     提示条
     =========================================================== */
  /* 分区提示　法官呓语：落在"下一步动作发生"那一区的材质上，一次只写一句；
     换句时重放「落笔」揭示动画（文字未变则不重放，避免每帧渲染都闪）。 */
  const HINT_ZONES = ['hintBundle', 'hintStage', 'hintReader', 'hintBoard', 'hintDesk', 'hintBook'];   // hintDesk＝desk2 候选区下沿（单独静默键 mute-desk2）
  // 卷一(第一关)：除新手引导气泡外，隐去一切法官呓语/toast 等提示——引导已逐步覆盖所有交互
  function hintsMuted() { return state.vol === 0; }
  function setHint(html, zone, wrap) {
    if (hintsMuted()) return;
    zone = zone || 'hintBoard';
    HINT_ZONES.forEach(id => {
      const el = $(id); if (!el) return;
      if (id === zone) {
        el.classList.toggle('wrap', !!wrap);   // 长句提示允许换行居中
        // 地图卷的棋盘区提示落在木桌面上（地图只 880×662、居中），深墨读不出来 → 换浅墨
        if (id === 'hintBoard') el.classList.toggle('on-wood', isMap());
        const changed = el.innerHTML !== html;
        if (changed) el.innerHTML = html;
        if (!el.classList.contains('show')) { el.classList.add('show'); }
        else if (changed) { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; }
      } else el.classList.remove('show');
    });
  }
  /* 法官呓语的节制：除「归档错误」提示外（错几次提示几次、即时给出），
     其余每句在同一卷内只浮出一次，且要等玩家静默约 1s 后才缓缓写出。
     shownHints 记录本卷已现过的句子；loadVolume 时清空。 */
  let shownHints = new Set();
  let hintTimer = null;
  function clearHintNow() { HINT_ZONES.forEach(id => { const el = $(id); if (el) el.classList.remove('show'); }); }
  function resetHintCadence() { if (hintTimer) { clearTimeout(hintTimer); hintTimer = null; } shownHints = new Set(); clearHintNow(); }
  function scheduleHint(html, zone, wrap) {
    if (hintsMuted()) { clearHintNow(); return; }   // 卷一静音
    if (hintTimer) { clearTimeout(hintTimer); hintTimer = null; }
    clearHintNow();                     // 有任何动作即先收起当前呓语
    if (!html) return;
    if (shownHints.has(html)) return;   // 同一卷内同一句只显一次
    hintTimer = setTimeout(() => {
      hintTimer = null;
      setHint(html, zone, wrap);
      shownHints.add(html);
    }, 1000);                           // 玩家静默约 1s 后才写出
  }
  function updateHint() {
    if (isMap() && !mapReady) { scheduleHint('', 'hintBoard'); return; }   // ⑦ 卷二入场：拖开卷轴的指引由卷轴旁 #mapScrollHint 独家承担
    if (state.phase === 'closed') { if (D2) scheduleHint('', 'hintBundle'); else scheduleHint(MP.t('hint.bundle'), 'hintBundle'); return; }
    if (state.phase === 'done') { clearHintNow(); if (hintTimer) { clearTimeout(hintTimer); hintTimer = null; } return; }   // 封缄态不再出呓语
    if (isBook()) {   // 册子版地图卷：呓语落在左边桌面下沿
      const cut = DOCS.filter(d => state.loc[d.id] !== 'bundle').length, free = DOCS.some(d => state.loc[d.id] === 'pile');
      if (Object.keys(state.badCells).length) { clearHintNow(); if (hintTimer) { clearTimeout(hintTimer); hintTimer = null; }   // 这一卷 hintBoard 是收起来的(mute-board),放错的话要落在册子这条呓语上才看得见
        setHint(MP.L((VOL.board.book || {}).hintWrong || { zh: '或许应该放其他站名……', en: 'Perhaps a different station belongs here…' }), 'hintBook'); return; }   // 各卷可自己写 hintWrong
      if (!mb || state.phase === 'stroke') { scheduleHint('', 'hintBook'); return; }
      const bkc = VOL.board.book;   // 册子是什么、页要放到图上哪里,各卷自己写(hintOpen/hintPlace);不写就用宗一卷二那两句
      if (!mb.open) scheduleHint(MP.L(bkc.hintOpen || { zh: '一本沿线的观光手册……<b>点边上的分页签</b>，把它翻开。', en: 'A travellers’ guide to the line… <b>click a tab on its edge</b> to open it.' }), 'hintBook');
      else if (!cut) scheduleHint(MP.L({ zh: '<b>把裁信刀拖到右边的书页上</b>，裁下这一页；点边上的分页签，可以翻到别的页。', en: '<b>Drag the paper-knife onto the right-hand page</b> to cut it out; click a tab to turn to another.' }), 'hintBook');
      else if (free) scheduleHint(MP.L(bkc.hintPlace || { zh: '把裁下的那一页，<b>拖到地图上它那一站</b>。', en: 'Now <b>drag the loose page onto its station</b> on the map.' }), 'hintBook');
      else scheduleHint(MP.L({ zh: '余下的几页，也<b>裁下来</b>摆到图上。', en: '<b>Cut out</b> the remaining pages and place them too.' }), 'hintBook');
      return;
    }
    if (D2) {   // desk2：呓语都落在候选区下沿
      const hit = state.selected;
      if (state.stage === 'doubt') scheduleHint(MP.L({ zh: '这几桩我都记下了……把<b>疑点</b>拈到对应的文书上。', en: 'I noted these down… pin each <b>doubt</b> to the paper it belongs to.' }), 'hintDesk');
      else if (state.stage !== 'tag') scheduleHint('', 'hintDesk');
      else if (state.tube.at.some(Boolean) && !deskIds().length) scheduleHint(MP.L({ zh: '邮管送来了一只筒……把它<b>拖到右边的架子上</b>。', en: 'A carrier has come down the tube… <b>drag it onto the rack</b> on the right.' }), 'hintDesk');
      else if (isRestore() && restBox) scheduleHint(MP.L({ zh: '这一份缺了几处字……把<b>文书上划线的词</b>拖进空格里。', en: 'The letter has gaps… <b>click an underlined word</b> on the papers, then click a gap to fill it.' }), 'hintDesk');
      else if (state.labOut && tornLeft()) scheduleHint(MP.L({ zh: '标签都撕破了……撕口对得上的两块，先<b>拼到一起</b>。', en: 'The tags are torn… fit the two halves <b>whose edges match</b> together first.' }), 'hintDesk');
      else if (hit && !isRestore()) scheduleHint(MP.L({ zh: '它是哪一类，就把右边那块<b>标签牌拖到它的筒旁边</b>。', en: 'Whatever it is — <b>drag that tag over to its carrier</b>.' }), 'hintDesk');
      else if (state.tube.next >= state.pileOrder.length && !state.tube.at.some(Boolean) && Object.keys(state.cellFill).length < ARCHIVE_NODES.length)   // 都送到了、标签还没挂完：提一句事件簿
        scheduleHint(MP.L({ zh: '拿不准的时候，<b>抬头</b>看看墙上的事件簿。', en: 'When in doubt, <b>look up</b> at the event book on the wall.' }), 'hintDesk');
      else scheduleHint(MP.L({ zh: '<b>点一份</b>文书细看；看完了<b>点它的筒</b>，就能卷起来收回去。', en: '<b>Click a paper</b> to study it; <b>click its carrier</b> to roll it back in.' }), 'hintDesk');
      return;
    }
    if (state.selCell) { scheduleHint('', 'hintReader'); return; }   // 「取回重看」提示按要求删除：选中格文件时不出呓语
    if (state.phase === 'stroke') {
      const bad = Object.keys(state.badCells).length;
      if (bad) { clearHintNow(); if (hintTimer) { clearTimeout(hintTimer); hintTimer = null; }
        setHint(MP.t('hint.boardWrong'), 'hintBoard'); return; }   // 归档错误：即时、可重复
      if (isMap()) { return; }
      scheduleHint(MP.t('hint.boardVerify').replace('{n}', ARCHIVE_NODES.length), 'hintBoard', true); return;
    }
    // 旧「双阅读槽」提示(reader2 对调 / reader3 该放哪 / readerFull 摊满)随交互放开已废弃：
    // selPile/selRead 恒为 null、state.reading 恒 [null,null]，这三条分支永不触发，删去。
    scheduleHint(MP.t('hint.stage'), 'hintStage');
  }

  /* 整盘必达格放满（phase==='stroke'）→ 把各格原序号浮到文件之上，指引一笔画连线顺序。
     位置与「空格未放时」的序号保持一致：常规模式取格顶 .acell-no(top:9px) 同位；密集模式取居中大编号同位。 */
  var lastOrdSig = null;
  function renderOrderNumbers() {
    if (!orderLayer) return;
    // 打包/折叠/地图/非摆放阶段：清空并复位签名
    if (D2 || isMap() || (state.phase !== 'stroke' && state.phase !== 'spread')
        || boardWrap.classList.contains('wrapped') || boardWrap.classList.contains('packing')) {
      if (orderLayer.childNodes.length) orderLayer.innerHTML = '';
      lastOrdSig = null; canvas.classList.remove('show-orders'); return;
    }
    const stroke = state.phase === 'stroke';
    canvas.classList.toggle('show-orders', stroke);   // 仅 stroke 隐去格上的点；spread 只给已填格浮序号
    const dense = canvas.classList.contains('dense');
    const scale = GEO.scale || 1;
    const shown = ARCHIVE_NODES.filter(n => stroke || state.cellFill[n.id]);   // spread：只给已填的格浮序号
    // 签名：序号的呈现只取决于这些量。未变则不重建——避免每次 render(如点选暂存件)都重放淡入而「闪一下」
    const sig = [stroke, dense, scale.toFixed(3), Math.round(BOARD.top), Math.round(BOARD.left), shown.map(n => n.id).join(',')].join('|');
    if (sig === lastOrdSig && orderLayer.childNodes.length === shown.length) return;
    lastOrdSig = sig;
    orderLayer.innerHTML = '';
    shown.forEach(n => {
      const e = document.createElement('div');
      e.className = 'ord-no hand-no';
      e.textContent = handNo(n.no);
      let cy, fs;
      if (dense) {                                   // 密集模式：与空格大编号同尺寸、同居中
        cy = BOARD.top + n.y;
        fs = handNoFs(e.textContent, GEO.cw) || GEO.cw * 0.62;
      } else {                                        // 常规模式：浮在文件格正中央
        cy = BOARD.top + n.y;
        fs = GEO.cw * (e.textContent.length > 1 ? 0.34 : 0.48);
      }
      e.style.left = (BOARD.left + n.x) + 'px';
      e.style.top = cy + 'px';
      e.style.fontSize = fs.toFixed(1) + 'px';
      orderLayer.appendChild(e);
      requestAnimationFrame(() => e.classList.add('show'));
    });
  }

  /* 被收走的信:筒也撤掉。state.off 重进以后会清空,所以每次重绘照存档里的收走记录补一遍(用户 2026-12-19:「重进后筒也要撤掉」) */
  function seizedSync() { try { if (!D2 || state.off[ASK_DOC] || !DOCS.some(d => d.id === ASK_DOC) || !qbLostHas(qbCurRef())) return; secretGone(ASK_DOC); state.off[ASK_DOC] = true; capDrop(ASK_DOC); } catch (e) {} }
  /* 画本地图页:浅痕只给眼下最上面那份文书的(sketch-map.js only) */
  function smTopSync() { try { if (!D2 || !sb.map || !sb.map.only) return; const top = deskIds().find(id => !state.cap[id] && deskIsTop(id)) || null; sb.map.only(smCur(), top); } catch (e) {} }
  function render() { seizedSync(); smTopSync(); if (D2) rackFit(); relayout(); renderNodes(); if (mb) mbRender(); if (D2) renderDeskMarks(); renderStrings(); renderOrderNumbers(); updateHint(); syncHintMute();
    var spotRead = !D2 && !!state.selected;                                             // 选中文书 → 放置态聚光（棋盘变暗、空格提亮）；desk2 不压暗桌面，命中靠卡自身高亮 + 夹子待收光
    var spotWrong = !spotRead && state.selCell != null && !!state.badCells[state.selCell];   // 点选验证后的错误格 → 纠错态
    var spotEmpty = !spotRead && !spotWrong && state.selEmptyCell != null;               // 武装空格作起始 → 压暗棋盘、亮出武装格，但暂存/阅读保持明亮可点（好挑一份文件落入）
    var spotCell = !spotRead && !spotWrong && !spotEmpty && state.selCell != null;       // 点选普通已填格 → 取放态（暂存不吃交互）
    canvas.classList.toggle('spot-place', spotRead);
    canvas.classList.toggle('spot-emptycell', spotEmpty);
    canvas.classList.toggle('spot-cell', spotCell);
    canvas.classList.toggle('spot-wrong', spotWrong);
    // A模型：手上是「文件格」件时，暂存/阅读落位停用 hover（CSS pointer-events:none：不抬起、不"其余变暗"）；点它会穿透到桌面空白 → 命中 canvas 空白处理器＝解除命中。暗度仍用 spot-place 的 .5，不额外压暗
    canvas.classList.toggle('sel-fromcell', !!state.selected && state.loc[state.selected] === 'cell');
    // 取回气泡：先隐藏——取回改为「选中格件 → 点暂存区(空白)」完成，与卷四点卡片栏一致。
    // （showRetrieve 保留，若要恢复气泡把下行换回条件调用即可）
    hideRetrieve();
    canvas.classList.toggle('stroke-mode', state.phase === 'stroke' && !isMap());   // 一笔画阶段：整块棋盘用「笔尖」光标（盖住文书卡的「指」）——你在用笔连线
    persist(); }

  /* 完成首关（任一卷封缄）后，静默操作提示：隐藏底部提示条、拆封提示、翻面提示、棋盘起/终/途经标签。
     仍保留功能按钮、悬停信息气泡、卷宗完成状态（角标计数与封缄清单）。 */
  /* 提示静默：按机制分开算。basic（拆封/取阅/归格）学过就静默桌面三区提示；
     棋盘区的提示单算：网格卷看 stroke、地图卷看 scroll，于是新机制首次出现仍有指引。 */
  function syncHintMute() {
    const s = seenSet();
    canvas.classList.toggle('mute-basic', s.has('basic'));
    canvas.classList.toggle('mute-board', s.has(isMap() ? 'scroll' : 'stroke'));
    canvas.classList.toggle('mute-desk2', s.has('desk2'));   // desk2 新桌面的提示单算（旧存档学过 basic 也照样教一遍）
  }

  /* ===========================================================
     1　拆封 → 错层平铺
     =========================================================== */
  function openBundle() {
    if (state.phase !== 'closed') return;
    if (isMap() && !mapReady) return;   // ⑦ 卷二：卷轴未拖开前，卷宗包不可拆封
    state.phase = 'spread';
    $('bundleWrap').classList.add('opened');
    // 拆封洗牌：每次抽出的排列随机，且永不等于「正确答案顺序」——
    // 既不等于 DOCS 原始编排序，也不等于「正确件按格子顺序排好 + 干扰件在后」那种一眼泄底的序。
    (function () {
      const ids = DOCS.map(d => d.id);
      const answer = ARCHIVE_NODES
        .map(n => (DOCS.find(d => CORRECT[d.id] === n.entry) || {}).id)
        .filter(Boolean);
      DOCS.forEach(d => { if (answer.indexOf(d.id) === -1) answer.push(d.id); });   // 干扰/未匹配件补在末尾
      const banned = new Set([ids.join(','), answer.join(',')]);
      const shuf = () => { const a = ids.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
      let order = shuf(), guard = 0;
      while (ids.length > 1 && banned.has(order.join(',')) && guard++ < 60) order = shuf();
      state.pileOrder = order;
    })();
    state.pileOrder.forEach(id => state.loc[id] = 'pile');
    if (D2) {
      // desk2：抽出来直接就是大卡——逐张从卷宗包飞到候选区默认位（洗过牌的顺序＝落位顺序），没有顶上那行小卡
      state.desk = {}; deskZ = 10; state.off = {}; state.doubtOf = {}; state.stage = 'tag'; deskFillHomes();
      state.pileOrder.forEach((id, i) => { fileEls[id].style.transitionDelay = (i * 80) + 'ms'; });
      relayout(); renderNodes();
      sfx('unwrap');
      setTimeout(() => { DOCS.forEach(d => { if (fileEls[d.id]) fileEls[d.id].style.transitionDelay = ''; }); render(); }, 640 + state.pileOrder.length * 80);
      setTimeout(() => boardWrap.classList.remove('wrapped'), 380);
      toast(MP.L(VOL.meta.openToast));
      updateHint();
      emitTut('open');
      persist();
      return;
    }
    const step = pileStep();
    // 逐张错层抽出（搓牌）
    state.pileOrder.forEach((id, i) => {
      const el = fileEls[id];
      el.style.transitionDelay = (i * 70) + 'ms';
      const isTop = i === state.pileOrder.length - 1;
      place(el, STAGE.left + i * step, STAGE.top, PSCALE, 20 + i, 1, isTop ? 8 : 0);
      el.classList.add(isTop ? 'top' : 'below');
      // 逐张抽纸的合成“刷刷刷”已去：这一刻只留采样的 15 拆卷宗包   // 逐张抽纸，跟着错层的节拍
    });
    sfx('unwrap');                                    // 15 拆卷宗包：绑结松开 + 牛皮纸展开
    setTimeout(() => { DOCS.forEach(d => fileEls[d.id].style.transitionDelay = ''); render(); }, 600);
    // 抽取完毕：小包裹四角展开 → 绽放成 880 棋盘，露出格子与必达格
    setTimeout(() => boardWrap.classList.remove('wrapped'), 380);
    toast(MP.L(VOL.meta.openToast));   // 双语：openToast 可能是 {zh,en} 对象，必须过 MP.L，否则渲染成 [object Object]
    updateHint();
    emitTut('open');
  }

  /* ===========================================================
     2　滚轮翻面（循环换层）
     =========================================================== */
  // 翻面换层：down=true 顶→底；down=false 底→顶（滚轮 / 方向键共用）
  function flipPile(down) {
    if (D2) return;                      // desk2：没有那叠小卡可翻
    if (state.phase !== 'spread') return;
    if (state.pileOrder.length < 2) return;
    if (down) state.pileOrder.unshift(state.pileOrder.pop());   // 顶 → 底
    else state.pileOrder.push(state.pileOrder.shift());         // 底 → 顶
    sfx('riffle');                                              // 17 滚轮翻检：纸页滑过（三变体轮播）
    relayout(); persist();
  }

  /* ===========================================================
     3　点文件入阅读区  /  4　满时换看
     =========================================================== */
  /* 新交互：点暂存缩略图＝选中/取消/切换（预览区随之显隐）；点已归档卡＝转发到其棋盘格 */
  function onFileClick(id) {
    const loc = state.loc[id];
    if (loc === 'cell') { handleCellTap(state.cellOf[id]); return; }   // 归档卡盖在格上层：点卡＝点格（走双击判定）
    if (loc !== 'pile') return;
    if (D2) { deskHit(id); return; }    // desk2：候选区大卡走「命中」模型
    state.peek = null;                  // 操作暂存件即退出纯查看
    if (state.selected && state.loc[state.selected] === 'cell') {     // 手上是「文件格」件时点暂存缩略图＝二者互换位置（格内件回暂存该位、被点暂存件入格）
      swapPileWithCell(id, state.cellOf[state.selected]); return;
    }
    if (state.selEmptyCell != null) {                                 // ③ 已先点选空格 → 直接把这件暂存文书落入该空格
      const t = state.selEmptyCell; state.selEmptyCell = null;
      archiveToCell(id, t); return;
    }
    state.selected = (state.selected === id) ? null : id;              // 点同一张取消，点别的切换
    sfx(state.selected ? 'pageTurn' : 'lift');
    render();
    if (state.selected === id) emitTut('pick', { id: id });            // 新手引导：点选了一份暂存件
  }
  /* desk2·点击模型（一句话：先点文书，再点它的去处）：
     — 点一份文书 → 命中它（翻到最上、橙描边）；再点同一份 → 大字版浮层出镜/收起，命中不变；点另一份 → 命中移过去；
     — 命中后点右栏一张标签 → 打孔机咔哒一声，把标签缀到这份文书上沿（它原先挂着的标签回架）；
     — 点文书上的标签 → 取下回架；点空白 → 收起大字版并清命中（见 init 的 canvas click）。
     — 疑点阶段：把本子里的纸条拖到文书上（或先命中文书再点纸条）→ 贴在下沿；点/拖走文书上的纸条 → 回本子。 */
  /* 点一份被筒压着的文书(或翻它的页):筒就近滑到不压着这份文书的地方,文书不动(用户 2026-12-24:挪筒比挪文书好)。
     筒占的地方:圆心四周 48;盖子掀向右上,右边算到 96、上边算到 84。让开后可能落到别的文书上——点那一份时它再让。
     邮管跟前(禁放)、架子那一列不去。挪了返回 true。 */
  function tubesDodgeDoc(id) {
    const p = state.desk[id]; if (!D2 || !p || state.cap[id]) return false;
    const w = deskW(id), h = deskH(id), M = 48, LR = 96, LU = 84;
    const hit = (x, y) => x + LR > p.x && x - M < p.x + w && y + M > p.y && y - LU < p.y + h;
    const okAt = (x, y) => x >= 40 && x <= 1880 && y >= 40 && y <= 1040 && !hit(x, y) && !nearPipes(x, y) && !(x > DOCK.x0 + 6 && x < DOCK.x1 - 6);
    const away = t => {
      let best = null, bd = 1e9;
      [[p.x - LR, t.y], [p.x + w + M, t.y], [t.x, p.y - M], [t.x, p.y + h + LU], [DOCK.x1 + 46, t.y]].forEach(c => { if (!okAt(c[0], c[1])) return; const d = Math.hypot(c[0] - t.x, c[1] - t.y); if (d < bd) { bd = d; best = { x: Math.round(c[0]), y: Math.round(c[1]) }; } });
      return best;
    };
    let moved = false;
    state.dock.forEach(t => {
      if (state.loc[t] !== 'pile' || state.off[t] || seatOf(t) >= 0 || !state.free || !state.free[t]) return;
      const f = state.free[t]; if (!hit(f.x, f.y)) return;
      const to = away(f); if (!to) return;
      state.free[t] = to; moved = true; const el = capObj[t]; if (el) el.classList.add('mv');
    });
    const L = state.lab, lw = document.querySelector('#d2World .w3.lab.kept');
    if (L && lw && L.v === state.vol && L.seat == null && L.x != null && hit(L.x, L.y)) {
      const to = away(L); if (to) { L.x = to.x; L.y = to.y; lw.classList.add('mv'); capPut(lw, to.x, to.y); setTimeout(() => lw.classList.remove('mv'), 400); moved = true; }
    }
    if (moved) { sfx('metalTap'); try { persist(); } catch (e) {} }
    return moved;
  }
  function deskHit(id) {
    if (state.phase !== 'spread' || state.off[id] || state.cap[id]) return;
    state.peek = null;
    const dodged = tubesDodgeDoc(id);                  // 被筒压着:筒先让开(这一下不算「再点一下放下」)
    if (!dodged && state.selected === id && deskIsTop(id) && !sb.on && sbWant(id)) return;   // 这份还有没画的:再点一下是把画本叫出来,不是放下
    if (!dodged && state.selected === id && deskIsTop(id)) {     // 已在最上、也已命中：再点一下＝放下（取消命中）。大字版已停用，钢笔勾画的代码保留待迁。
      state.selected = null; sfx('lift'); render(); return;
    }
    state.selected = id; deskToTop(id);                // 其余情况一律先翻到最上并命中
    if (preludeOn) preSeen[id] = 1;
    sfx('pageTurn');
    render();
    sbDocHit(id); sbWant(id);
    emitTut('pick', { id: id });
  }
  /* 点壳子：把文书收进去 / 再取出来摊开。收着的文书不占桌面，标签仍系在壳子上看得见。 */
  function capToggle(id) {
    if (state.phase !== 'spread' || state.loc[id] !== 'pile' || state.off[id]) return;
    if (burned(id)) return;                           // 这封信已经贴进本子/被带走了,筒是空的
    if (id === REST_DOC && !state.restDone) {             // 受损的信一直在右栏，筒不收放:点它不能没反应(用户 2026-12-11 以为点不到)——晃一下右边那封信,说一句
      const le = document.getElementById('d2Letter'); if (le) { try { d2Nudge(le); } catch (e) {} }
      judgeSay(MP.L({ zh: '这只筒里装的就是右边那一份，已经摊开了。', en: '' })); sfx('lift'); return;
    }
    const w = capObj[id];
    if (state.cap[id]) {                                   // 取出：盖子翻开 → 纸卷飞到桌上 → 展开
      delete state.cap[id]; deskToTop(id);
      state.peek = null; state.selected = id;             // 开筒即命中这份文书(用户 2026-12-11):接着点标签/疑点就落在它身上
      if (w) { w._lidWait = 0; w._lidKeep = 0; }
      render(); rollOpen(id, 0); sbDocHit(id); sbWant(id, 900);
      sfx('lidOpen', .45); setTimeout(() => sfx('spread'), 300);
      if (id === ASK_DOC) qbReplyOut();
    } else if (!deskIsTop(id)) {                           // 被别的文书压着:先把它翻到这一叠的最上面;再点一次筒才收回去
      state.peek = null; state.selected = id; deskToTop(id);
      sfx('pageTurn'); render();
    } else {                                               // 收回：卷起 → 飞回筒口 → 盖子合上（盖子等纸卷到了才合）
      const D = rollStow(id);
      state.cap[id] = true; if (state.selected === id) state.selected = null;
      if (w) { w._lidKeep = Date.now() + D; setTimeout(() => { renderCaps(); sfx('lidShut', .45); }, D + 20); }
      render(); sfx('roll');
      if (w) lidWob(w);                                    // 只悬停着（类没变）时也要立刻收住摆动
    }
  }
  /* 文书进出邮筒的那一段动画（叠在 render 摆好的最终位置之上，播完自己撤掉；中途再点会立刻改向）：
     取出＝一卷纸从筒口飞到它在桌上的位置 → 从上往下展开；收回＝从下往上卷起 → 那卷纸飞回筒口。走在前头的那一卷是 .d2-rollbar。 */
  const ROLL = { h: 28, s: .15, rolled: 'inset(-8px -8px calc(100% - 28px) -8px)', flat: 'inset(-10px -14px -16px -10px)', z: 900 };
  function rollBar(el) { let b = el.querySelector(':scope > .d2-rollbar'); if (!b) { b = document.createElement('div'); b.className = 'd2-rollbar'; el.appendChild(b); } return b; }
  function rollStop(el) {
    if (el._roll) { const r = el._roll; el._roll = null; r.forEach(a => { try { a.onfinish = null; a.cancel(); } catch (e) {} }); }
    const b = el.querySelector(':scope > .d2-rollbar'); if (b) b.style.display = 'none';
  }
  function rollAtCap(id, el) { const c = dockXY(id); return { left: (c.x - el.offsetWidth * ROLL.s / 2) + 'px', top: (c.y - ROLL.h * ROLL.s / 2) + 'px', transform: 'scale(' + ROLL.s + ')' }; }
  function rollOpen(id, delay) {                           // 在 render() 把文书摆到桌上之后调
    const el = fileEls[id]; if (!el || !el.animate) return;
    sbDocHit(id);
    rollStop(el);
    const cap = rollAtCap(id, el), here = { left: el.style.left, top: el.style.top, transform: 'scale(1)' }, bar = rollBar(el), k = 300 / 640;
    bar.style.display = 'block';
    const opt = { duration: 640, delay: delay || 0, fill: 'backwards' };
    const a = el.animate([
      Object.assign({ opacity: 0, clipPath: ROLL.rolled, zIndex: ROLL.z }, cap),
      Object.assign({ opacity: .45, clipPath: ROLL.rolled, zIndex: ROLL.z, offset: .03, easing: 'cubic-bezier(.3,.8,.3,1)' }, cap),
      Object.assign({ opacity: 1, clipPath: ROLL.rolled, zIndex: ROLL.z, offset: k, easing: 'cubic-bezier(.4,0,.3,1)' }, here),
      Object.assign({ opacity: 1, clipPath: ROLL.flat, zIndex: ROLL.z }, here)
    ], opt);
    const b = bar.animate([{ top: '0px' }, { top: '0px', offset: k, easing: 'cubic-bezier(.4,0,.3,1)' }, { top: 'calc(100% - ' + ROLL.h + 'px)' }], opt);
    el._roll = [a, b]; a.onfinish = () => { if (el._roll && el._roll[0] === a) rollStop(el); };
  }
  function rollStow(id) {                                  // 在改状态、render() 之前调（要读它此刻在桌上的位置）；返回动画时长
    const el = fileEls[id]; if (!el || !el.animate) return 0;
    rollStop(el);
    const cap = rollAtCap(id, el), here = { left: el.style.left, top: el.style.top, transform: 'scale(1)', opacity: 1, zIndex: ROLL.z }, bar = rollBar(el), k = 280 / 530;
    bar.style.display = 'block';
    const a = el.animate([
      Object.assign({ clipPath: ROLL.flat, easing: 'cubic-bezier(.5,0,.6,1)' }, here),
      Object.assign({ clipPath: ROLL.rolled, offset: k, easing: 'cubic-bezier(.5,0,.8,.5)' }, here),
      Object.assign({ opacity: .3, clipPath: ROLL.rolled, zIndex: ROLL.z }, cap)
    ], { duration: 530 });
    const b = bar.animate([{ top: 'calc(100% - ' + ROLL.h + 'px)', easing: 'cubic-bezier(.5,0,.6,1)' }, { top: '0px', offset: k }, { top: '0px' }], { duration: 530 });
    el._roll = [a, b]; a.onfinish = () => { if (el._roll && el._roll[0] === a) rollStop(el); };
    return 530;
  }
  /* ----- 气动邮管：文书按洗过的顺序(pileOrder)一份一份送达；送达口一次只停一份，取走才会来下一份。
     到达间隔不定（几秒内随机）；但桌上若已没有「摊开着、还没挂标签」的文书，就不让玩家干等，很快就到。 ----- */
  let tubeTimers = [null, null, null];
  function tubeClear() { tubeTimers.forEach((t, k) => { if (t) { clearTimeout(t); tubeTimers[k] = null; } }); }
  function tubeBegin() {
    const ids = DOCS.filter(d => !d.late).map(d => d.id);   // late=开头不送的那只(没有回信的线人筒,见 ask.noBlank):写信时才上架
    for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = ids[i]; ids[i] = ids[j]; ids[j] = t; }
    { const ai = ids.indexOf(ASK_DOC); if (ai > 0) { ids.splice(ai, 1); ids.unshift(ASK_DOC); } }   // 线人的信最先送到;其余文书顺序随机
    state.pileOrder = ids; state.labOut = isRestore(); try { localStorage.removeItem(LAB_KEY); } catch (e) {} labClass();                                          // 标签要等全部文书上架后,由最后一只筒送来
    DOCS.forEach(d => { state.loc[d.id] = 'bundle'; });
    state.desk = {}; deskZ = 10; state.cap = {}; state.filed = {}; state.dock = []; state.labAt = {}; state.labZ = {}; state.off = {}; state.doubtOf = {}; state.stage = 'tag';
    state.burn = {};                                       // 新的一卷:上一卷贴掉/被带走的信不算在这一卷头上
    state.tube = { at: [null, null, null], next: 0 };
    state.phase = 'spread';
    tubeSchedule(900);
  }
  /* 三个出口各管各的：哪个出口空着、队列里还有没送的，就给它排一份上路（到达时间各自随机，所以会此起彼伏）。
     桌上已没有「摊开着、还没挂标签」的文书时不让玩家干等，很快就到。 */
  function tubeSchedule(ms) {
    if (!D2 || state.phase !== 'spread' || state.stage !== 'tag') { tubeClear(); return; }
    const vol0 = state.vol;
    for (let k = 0; k < 3; k++) {
      if (state.tube.at[k] || tubeTimers[k]) continue;
      if (state.tube.next + tubeTimers.filter(Boolean).length >= state.pileOrder.length) break;
      const waiting = deskIds().some(id => !state.cap[id] && !state.cellOf[id]);   // 桌上还有摊开着、没挂标签的可读
      const d = ms != null ? ms + k * 620 : (waiting ? 1500 + Math.random() * 4600 : 500 + Math.random() * 900);
      tubeTimers[k] = setTimeout(() => { tubeTimers[k] = null; if (D2 && state.vol === vol0) tubeArrive(k); }, d);
    }
  }
  function tubeArrive(k) {
    if (state.phase !== 'spread' || state.stage !== 'tag' || state.tube.at[k] || state.tube.next >= state.pileOrder.length) return;
    const id = state.tube.at[k] = state.pileOrder[state.tube.next++];
    sfx('tubeIn', .55);
    render();
    const w = capObj[id]; if (w) X3.along(w, X3.OUT[k], 250, 0, 820, 'cubic-bezier(.15,.6,.3,1)', 'none');   // 顺着柜子里的弯道滑出来，顶到挡板停住
  }
  /* ----- 立体邮筒：每份文书一只，从它送达起就是这一只——等在管口、被拖着走、立在架上，都是它 ----- */
  function capMake(id) {
    const w = document.createElement('div'); w.className = 'w3 live' + (id === ASK_DOC ? ' tip' : ''); w.dataset.id = id; X3.build3d(w); d2WorldEl.appendChild(w);   // tip=线人那只,颜色稍深
    capObj[id] = w; rackFit();                                           // 先记下再补座:新筒造出来的这一刻架上就得有它的位置(见 rackFit)
    let hsh = 0; for (let i = 0; i < id.length; i++) hsh = (hsh * 31 + id.charCodeAt(i) + state.vol * 7) % 997;
    w.style.setProperty('--lidA', (-137 - (hsh % 4)) + 'deg');           // 盖子掀向右上、离正上方 48° 上下（47–50°，按文书固定）：再陡会碰到上面那只筒，再平会压到标签牌的角
    try { new MutationObserver(() => lidWob(w)).observe(w, { attributes: true, attributeFilter: ['class'] }); } catch (e) {}   // 类一变（命中/悬停/开合）就核对一次筒盖该不该摆
    w.addEventListener('pointerdown', e => capDragDown(e, id));
    w.addEventListener('click', e => { e.stopPropagation(); if (w._clickBlock && Date.now() - w._clickBlock < 350) return; if (d2Cam === 'desk' && state.dock.indexOf(id) !== -1) capToggle(id); });
    w.addEventListener('mouseenter', () => { w.classList.add('hov'); const f = fileEls[id]; if (f && state.dock.indexOf(id) !== -1) { f.classList.add('cap-hl'); w.classList.add('fhov'); } renderStrings(); });   // 悬停筒：它的文书亮一圈，筒盖自己也轻摆（与悬停文书时完全对称）
    w.addEventListener('mouseleave', () => { w.classList.remove('hov', 'fhov'); const f = fileEls[id]; if (f) f.classList.remove('cap-hl'); renderStrings(); });
    return (capObj[id] = w);
  }
  /* 筒盖摆动（命中＝持续开合，悬停＝轻摆）。做成叠加在开盖姿态之上的动画：开盖/合盖仍走 CSS 过渡，两者互不打断；
     停的时候不硬切，把当前这一摆走完回到原位再停。只在筒立着且盖子开着时摆。 */
  function lidWob(w) {
    const lid = w.querySelector('.xlid'); if (!lid || !lid.animate) return;
    const open = w.classList.contains('up') && w.classList.contains('open');
    const stowing = !!(state.cap && state.cap[w.dataset.id]);   // 文书正在卷回筒里（盖子马上要合）：先把摆动收住，盖子从正位合上
    const on = open && !stowing && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const kind = !on ? null : w.classList.contains('sel') ? 'sel' : w.classList.contains('fhov') ? 'hov' : null;
    if (w._wobK === kind) return;
    const H = 'translateX(-33px) rotateZ(', T = 'deg) translateX(33px)';
    const old = w._wob, oldAmp = w._wobAmp || 0; w._wobK = kind; w._wob = null;
    let settle = null;
    if (old) {
      // 摆到一半要停：读出此刻偏了多少度，从那儿很快收回原位。盖子要合上时收得更快，合盖过渡几乎是从正位走的，不带着偏角一路晃下去。
      let ang = 0; try { const pr = old.effect.getComputedTiming().progress || 0; ang = oldAmp * (1 - Math.cos(2 * Math.PI * pr)) / 2; } catch (e) {}
      try { old.cancel(); } catch (e) {}
      if (ang > .3) { try { settle = lid.animate([{ transform: H + ang.toFixed(2) + T }, { transform: H + 0 + T }], { duration: open ? 260 : 110, easing: 'ease-out', composite: 'add' }); } catch (e) {} }
    }
    if (!kind) return;
    const amp = kind === 'sel' ? 30 : 11, dur = kind === 'sel' ? 1150 : 800, N = 16, kf = [];
    for (let k = 0; k <= N; k++) kf.push({ transform: H + (amp * (1 - Math.cos(2 * Math.PI * k / N)) / 2).toFixed(2) + T });   // 一摆＝一个完整的余弦起落（线性走时），随时能算出当前偏角
    const start = () => {
      if (w._wobK !== kind || w._wob || !w.isConnected) return;
      try { w._wob = lid.animate(kf, { duration: dur, iterations: Infinity, easing: 'linear', composite: 'add' }); w._wobAmp = amp; } catch (e) {}
    };
    const go = () => {                                   // 盖子正在翻开/合上（CSS 过渡还在跑）：等它到位再开始摆
      let tr = []; try { tr = lid.getAnimations().filter(a => a !== w._wob && a !== settle && a.playState === 'running'); } catch (e) {}
      if (tr.length) Promise.all(tr.map(a => a.finished)).then(start, start); else start();
    };
    const later = () => requestAnimationFrame(() => requestAnimationFrame(go));   // 类刚变，过渡要到下一帧才起来
    if (settle && settle.finished) settle.finished.then(later, later); else later();
  }
  function capPut(w, x, y) { w._x = x; w._y = y; w.style.left = (x - 32) + 'px'; w.style.top = (y - 91) + 'px'; }
  function capDrop(id) { const w = capObj[id]; if (w) { w.remove(); delete capObj[id]; } }
  /* 收尾：架子上的筒不跟着文书走——文书进了事件簿，空筒（盖子开着）照旧立在架子上，换卷时才清。 */
  let capKept = [];
  function capsKeep() {
    Object.keys(capObj).forEach(id => { const w = capObj[id]; if (!w || !w.classList.contains('up') || w._fly) return;
      w.classList.remove('live', 'sel', 'bad', 'hov', 'fhov'); w.classList.add('open'); capKept.push(w); delete capObj[id]; });
  }
  function capsKeptDrop() { capKept.forEach(w => w.remove()); capKept = []; }
  function renderCaps() {
    if (!D2 || !X3) return;
    const live = state.phase === 'spread';
    DOCS.forEach(d => {
      const id = d.id; let w = capObj[id];
      if (w && w._fly) return;                                  // 正在送回的路上：不归这里摆
      const k = live ? state.tube.at.indexOf(id) : -1, docked = state.dock.indexOf(id) !== -1 && state.loc[id] === 'pile' && !state.off[id];
      if (k === -1 && !docked) { if (w) capDrop(id); return; }
      if (!w) w = capMake(id);
      if (docked && pillDrag && pillDrag.id === id && pillDrag.moved) return;   // 正拖着挪地方
      if (docked) {
        const xy = dockXY(id); w.classList.add('up'); w.classList.toggle('free', seatOf(id) < 0); capPut(w, xy.x, xy.y); w.style.cursor = '';
        const now = Date.now();                                  // 盖子跟着纸卷走：刚立上架要等筒站稳才开（_lidWait），收回时等纸卷到了才合（_lidKeep）
        w.classList.toggle('open', (id === REST_DOC && !state.restDone) ? true : state.cap[id] ? (w._lidKeep || 0) > now : !((w._lidWait || 0) > now));   // 受损的信摊在右栏:它的筒一直开着盖(读档后也是),不然像一只没打开的筒
        w.classList.toggle('ok', deskFiled(id)); w.classList.toggle('sel', state.selected === id);
        const nodeId = state.cellOf[id]; w.classList.toggle('bad', !!nodeId && !!state.badCells[nodeId]);
      } else if (!(pillDrag && pillDrag.id === id && pillDrag.moved)) {
        w.classList.remove('up', 'free', 'open', 'ok', 'sel', 'bad'); capPut(w, X3.OUT[k].x, X3.REST);
      }
    });
  }
  /* 把等在管口的筒拖走：拖着时是躺着的；进了阅读区右缘的置物架那一列就立起来（真的转 90°），松手落进下一个空座、文书随即摊开；
     没拖到架子就松手 → 滑回接筒槽。这个出口空了，才会再来下一份。 */
  let pillDrag = null;
  /* 镜头平移着(手记右页 pan / 画本 panl)时,桌面整个横移了:拖筒要把这段位移算进去,否则筒不跟光标(用户 2026-12-24)。 */
  function d2PanX() { return !d2WorldEl ? 0 : d2WorldEl.classList.contains('pan') ? -640 : d2WorldEl.classList.contains('panl') ? 642 : 0; }
  function nearPipes(x, y) { return !!X3 && x >= X3.OUT[0].x - 90 && x <= X3.OUT[2].x + 90 && y <= 310; }   // 邮管跟前(三个管口左右各 90、往下到 310):不许放筒(用户 2026-12-24),免得和等在管口的筒混在一起
  function tubeClampX(x) { const px = d2PanX(); return Math.max(px > 0 ? -600 : 40, Math.min(px < 0 ? 2500 : 1880, x)); }
  function pillInDock(cx, cy) { return cx >= DOCK.x0 - 20 && cx <= DOCK.x1 + 40 && cy >= DESK.top - 40 && cy <= DESK.top + DESK.h + 40; }
  function capDragDown(e, id) {
    if (!D2 || state.phase !== 'spread' || d2Cam !== 'desk') return;
    const k = state.tube.at.indexOf(id), placed = k === -1 && state.dock.indexOf(id) !== -1 && state.loc[id] === 'pile' && !state.off[id];
    if (k === -1 && !placed) return;                               // 等在管口的、已经放下的筒都能拖(放下的:不挪动就松手=点,收起/取出文书)
    if (placed && (id === REST_DOC || state.stage === 'lock')) return;
    if (e.button != null && e.button !== 0) return;
    const w = capObj[id]; if (!w || w.getAnimations().length) return;   // 还在往外滑：等它停稳
    e.stopPropagation(); e.preventDefault();
    const r = canvas.getBoundingClientRect(), sc = (r.width / 1920) || 1, rl = r.left + d2PanX() * sc, cx = (e.clientX - rl) / sc, cy = (e.clientY - r.top) / sc;
    pillDrag = { id: id, k: k, sc: sc, rl: rl, rt: r.top, moved: false, sx: e.clientX, sy: e.clientY, ox: cx - w._x, oy: cy - w._y, up: placed, seat: -1 };
    if (!placed) { w.classList.remove('mv'); w.classList.add('drag'); }
    window.addEventListener('pointermove', pillDragMove);
    window.addEventListener('pointerup', pillDragUp);
    window.addEventListener('pointercancel', pillDragUp);
    sfx('pickup');
  }
  function pillDragMove(e) {
    const g = pillDrag; if (!g) return;
    const w = capObj[g.id]; if (!w) return;
    const cx = (e.clientX - g.rl) / g.sc, cy = (e.clientY - g.rt) / g.sc;
    if (!g.moved && Math.hypot(e.clientX - g.sx, e.clientY - g.sy) < 5) return;
    if (!g.moved) { g.moved = true; w.classList.remove('mv'); w.classList.add('drag'); if (g.k === -1) { state.peek = null; } }
    g.ox *= .8; g.oy *= .8;                                    // 抓在哪儿都行，拖几步筒心就滑到指针底下
    capPut(w, tubeClampX(cx - g.ox), Math.max(40, Math.min(1040, cy - g.oy)));
    const inRack = pillInDock(cx, cy), st = inRack ? seatFreeNear(cy - g.oy, g.id) : -1;
    const up = g.k === -1 ? true : inRack;                     // 已经放下的筒拖着也是立着的;刚从管口出来的进了架子那一列才立起来
    if (up !== g.up) { g.up = up; w.classList.toggle('up', up); if (up) sfx('metalTap'); }
    if (st !== g.seat) { g.seat = st; X3.seatLit(st); }
    if (g.k === -1) { canvas.classList.add('d2-tubemove'); labPlace(); renderStrings(); }   // 挪已经放下的筒:标签牌和线即时跟着
    canvas.classList.add('d2-docking');
  }
  function pillDragUp() {
    const g = pillDrag; pillDrag = null;
    window.removeEventListener('pointermove', pillDragMove);
    window.removeEventListener('pointerup', pillDragUp);
    window.removeEventListener('pointercancel', pillDragUp);
    canvas.classList.remove('d2-docking'); X3.seatLit(-1);
    if (!g) return;
    const w = capObj[g.id]; if (w) { w.classList.remove('drag'); w.classList.add('mv'); }
    if (!g.moved) { if (g.k !== -1 && w) w.classList.remove('up'); render(); if (g.k !== -1) sfx('lift'); return; }
    if (w) w._clickBlock = Date.now();
    const x = w ? w._x : 0, y = w ? w._y : 0;
    if (g.k === -1) {                                          // 挪一只已经放下的筒:进了架子那一列落最近的空座,别处就立在松手的地方
      if (w) w.classList.remove('mv');                         // 落位不滑:筒、牌子、线同时到位
      setTimeout(() => canvas.classList.remove('d2-tubemove'), 80);
      tubePlace(g.id, g.seat, x, y); sfx('capSeat', .45); render(); try { persist(); } catch (e) {} return;
    }
    if (g.seat < 0 && Math.hypot(x - X3.OUT[g.k].x, y - X3.REST) < 80) { if (w) w.classList.remove('up'); render(); sfx('lift'); return; }   // 还在管口跟前就松手:不算,滑回去
    tubeDock(g.k, g.seat, x, y);
  }
  function tubeDock(k, seat, px, py) {
    const id = state.tube.at[k];
    if (!id || state.phase !== 'spread') return;
    state.tube.at[k] = null;
    state.loc[id] = 'pile';
    if (state.dock.indexOf(id) === -1) state.dock.push(id);
    if (seat != null && seat >= 0 && seatFreeNear(DOCK.top + seat * DOCK.pitch, id) === seat) tubePlace(id, seat);   // 玩家挑的座
    else if (seat != null && px != null) tubePlace(id, -1, px, py);                                                    // 没放架上:立在桌上松手的地方
    seatOf(id);
    state.desk[id] = tubeSpot(state.dock.length - 1);
    delete state.cap[id];                                  // 落位即摊开
    if (id === askId()) qbUnpaste();                       // (宗五开场那封来信不叫 ASK_DOC,原先漏了:重玩时上回贴的记录没揭,一上来就算「贴过了」,没贴也能出眼神——用户 2026-12-21) 回信上架就摊开,不经「点筒取出」那一步:这里也要把上回贴的揭掉
    if (id === REST_DOC) state.cap[id] = true;             // 受损的信不摊在桌上：筒盖开着，信纸在右栏
    state.selected = null;
    setTimeout(labCheck, 900);                             // 全部文书都上架了 → 送标签的筒到
    const w = capObj[id], WAIT = 380;                      // 筒在架上站稳了，再开盖取出文书
    if (w) { w._lidWait = Date.now() + WAIT; w._lidKeep = id === REST_DOC ? Date.now() + 36e5 : 0; setTimeout(renderCaps, WAIT + 20); }
    sfx('capSeat', .45); setTimeout(() => sfx('lidOpen', .45), WAIT); setTimeout(() => sfx('spread'), WAIT + 300);
    render(); if (id === REST_DOC) setTimeout(restOpen, WAIT + 300); else rollOpen(id, WAIT);
    tubeSchedule();
    emitTut('open');
  }
  /* 配对全对后收走没用上的文书(用户 2026-12-15,取代原来「经邮管送回」那一段):镜头抬起,它们从桌上飞进事件簿「未归类」那一格;
     归档的那几份等疑点、写信都做完,卷末再飞一次(d2WallReveal)。stay=接着就收尾的卷,镜头不落下,两次飞连着走。
     还没送达的那些不再送来,直接算进那一格。途中退出：存档记作 ret，读档时直接算已收走。 */
  let retRun = null, looseRun = null;
  function retAlive(vol0) { return !!retRun && retRun.vol === vol0 && state.vol === vol0 && D2; }
  window.MP_LOOSE_VOL = () => (D2 && (looseRun || DOCS.some(d => state.off[d.id]))) ? { c: window.MP_ACTIVE_CASE || 1, v: state.vol } : null;
  function looseAway(done, stay) {
    const EB = window.EventBook, vol0 = state.vol;
    askEnsureDocked();                                     // 线人那只筒不收走:还没上架的话先算它上架
    tubeClear();
    state.tube.next = state.pileOrder.length;
    const all = DOCS.filter(d => !state.cellOf[d.id] && !state.off[d.id] && !keepDoc(d.id)).map(d => d.id);
    const ids = deskIds().filter(id => all.indexOf(id) !== -1).sort((a, b) => state.desk[a].x - state.desk[b].x);
    const with2 = stay ? deskIds().filter(id => state.cellOf[id] && !keepDoc(id)).sort((a, b) => state.desk[a].x - state.desk[b].x) : [];   // 接着就收尾的卷:归了档的这几份也一起立起来,先停在墙前等着
    ids.concat(with2).forEach(id => { delete state.cap[id]; });                 // 收在筒里的取出来,一起立
    const settle = () => { all.forEach(id => { state.off[id] = true; capDrop(id); }); state.tube.at = [null, null, null]; };
    if (!all.length || !EB || !EB.onWall || !EB.onWall()) { settle(); render(); if (done) done(); return; }
    const L = looseRun = { vol: vol0 }, alive = () => D2 && looseRun === L && state.vol === vol0;
    state.selected = null; canvas.classList.add('d2-lock'); d2Say('');
    render(); persist();
    setTimeout(() => {
      if (!alive()) return;
      const go = d2Lift(with2.concat(ids));
      setTimeout(() => { if (alive()) d2Look(true, true); }, go.turnAt);
      EB.open(null, { case: window.MP_ACTIVE_CASE, vol: vol0, loose: true });
      const held = Array.from($('d2BoardBd').querySelectorAll('.eb-chip.eb-grow, .eb-chip.eb-pulse'));
      held.forEach(c => { c.style.animationDelay = '0ms'; c.style.animationPlayState = 'paused'; });
      const release = c => { if (c && c.style.animationPlayState === 'paused') c.style.animationPlayState = 'running'; };
      const T0 = go.readyAt + 260, GAP = 170;
      ids.forEach((id, i) => setTimeout(() => { if (alive()) d2FlyToWall(id, [], release, true); }, T0 + i * GAP));
      setTimeout(() => {
        if (!alive()) return;
        held.forEach(release); settle(); d2FlyEnd(true); looseRun = null;
        render(); persist();
        if (stay) { if (done) done(); return; }
        setTimeout(() => { if (state.vol === vol0 && D2 && state.stage === 'lock') d2Look(false, true); }, 350);
        setTimeout(() => {
          if (state.vol !== vol0 || !D2 || state.stage !== 'lock') return;
          canvas.classList.remove('d2-lock');
          if (done) done();
        }, 350 + 1500);
      }, T0 + Math.max(0, ids.length - 1) * GAP + 1150);
    }, 360);
  }
  /* 把写好的信发走:那只深色的筒从架上拿起、放进管口，玩家扳一下扳手，它被吸走——和送回无关文书是同一套动作。 */
  let askBusy = false;                                     // 写信/寄信途中(存档按「疑点阶段」记,读档后会重新走到这一步)
  function askSend(done) {
    const w = capObj[askId()];
    if (!D2 || !w || retRun) { if (done) done(); return; }
    const vol0 = state.vol;
    retRun = { queue: [askId()], ready: [null, null, null], busy: [false, false, false], done: done, vol: vol0, over: false, all: [askId()] };
    canvas.classList.add('d2-lock');
    render(); persist();
    w._fly = true; w.classList.remove('live');
    setTimeout(() => { if (retAlive(vol0)) d2Look(true, true, 'lev'); }, 520);           // 抬头,落到扳手特写
    setTimeout(() => { if (retAlive(vol0)) retFeed(1); }, 520 + 1750);                    // 摆进中间那个管口
  }
  /* 标签筒:标签不是一开始就摆在桌上的。全部文书(含线人的信)都上架之后,最后一只筒送到——
     它不上架:从管口出来,悬在半空自己开盖,标签从里面出来落到右栏;盖子合上,它退回管口,扳手自己扳一下,把它吸走。
     全程镜头不动,玩家不用操作。标签露面之前没法配对。 */
  let labRun = null;
  const LAB_KEY = 'missplaced_s' + SL + CASE_NS + '_lab_v1';   // 本宗哪一卷的标签已经取出来了
  const labAllDocked = () => DOCS.length > 0 && DOCS.every(d => d.late || state.loc[d.id] === 'pile');
  /* ===== 撕破的标签(catalog.torn;宗一卷五,canon A24) =====
     每张标签撕成三段(用户 2026-12-24 改定):第一段=穿孔+身份(职业);第二段=身份和姓名之间的一小条空白;第三段=姓名。
     玩家把第一段和第三段凑到一起,是同一张的就合拢,中间那条空白自己飞来补齐,成了一张能挂的标签;不是同一张的拼不起来。
     中间留一条空白,是为了不让玩家靠撕口的形状去对身份和姓名:第一段的右撕口和第三段的左撕口是两道各自起伏的线,对不上茬。
     空白那条尽量窄、宽窄不匀。三段都是同一张牌面按撕口裁出来的,拼好以后严丝合缝,只留两道裂纹。
     代码里的块名:b=第一段(孔+身份,可拖)、a=第二段(空白,不可拖,自己合上)、c=第三段(姓名,可拖)。 */
  const TORN_KEY = 'missplaced_s' + SL + CASE_NS + '_torn_v1';
  let torn = null;                                          // { vol, done:{nodeId}, el:{ 'n|a' }, cell:{ key:'行,列' }, at:{ key:{left,top} } }
  const TN = { w: 350, h: 54, rows: 8, lx: 1342, rx: 1652 };   // 牌面加宽 20,给中间那条空白让位
  const tornOn = () => !!(D2 && torn && torn.vol === state.vol);
  const tornLeft = () => tornOn() ? NODES.filter(n => !torn.done[n.id]).length : 0;
  function tornEdge(seed, x) {                              // 一道撕口:每张标签的起伏都不一样
    let r = seed * 7919 + 13; const R = () => { r = (r * 1103515245 + 12345) % 2147483648; return r / 2147483648; }; R(); R();
    const o = []; for (let y = 0; y <= TN.h; y += TN.h / 6) o.push([+(x + (R() - .5) * 19).toFixed(1), +y.toFixed(1)]); return o;
  }
  function tornFace(ent) { return '<span class="d2-hole"></span><span class="tl-r">' + (MP.L(ent.role) || '') + '</span><span class="tl-n">' + (MP.L(ent.title) || '') + '</span>'; }
  const tornFs = () => NODES.length >= 7 ? 22 : 24;          // 字号和别的卷的标签一样(24;七张以上排得密的卷 22)
  function tornCut(n, i) {                                   // 两道撕口:a 紧贴身份字的右边;b 在它右边 5–30 处,自己起伏自己的(和 a 不是平移关系)
    const len = (MP.L(entryById(n.entry).role) || '').length, en = !/[\u4e00-\u9fff]/.test(MP.L(entryById(n.entry).role) || '');
    const x1 = 46 + len * (en ? tornFs() * .42 : tornFs() + .5), a = tornEdge(i * 2 + 1, x1), b = tornEdge(i * 2 + 2, x1 + 17).map((q, k) => [+Math.max(a[k][0] + 5, Math.min(a[k][0] + 30, q[0])).toFixed(1), q[1]]);
    return { a: a, b: b };
  }
  /* 碎片倒出来的样子每次都不一样(用户 2026-12-24:「再凌乱一点 最好每次倒出的样子都不同」):每回倒标签抽一个随机数 T.seed,
     位置、歪的角度都从它来;抽到的数随进度存着,所以同一回读档回来还是那个样子,重开这一卷才换。 */
  function tornRnd(seed, a, b) { let h = (seed ^ Math.imul(a + 1, 0x9E3779B1) ^ Math.imul(b + 7, 0x85EBCA6B)) >>> 0; h = Math.imul(h ^ (h >>> 15), 0x2C1B3C6D) >>> 0; h = Math.imul(h ^ (h >>> 12), 0x297A2D39) >>> 0; return ((h ^ (h >>> 15)) >>> 0) / 4294967296; }
  function tornBuild() {
    torn = null; document.querySelectorAll('#d2Rack .tl-p').forEach(e => e.remove());
    if (!D2 || !VOL.catalog || !VOL.catalog.torn) return;
    const T = torn = { vol: state.vol, done: {}, el: {}, cell: {}, at: {} };
    let sv = null; try { sv = JSON.parse(localStorage.getItem(TORN_KEY) || 'null'); } catch (e) {}
    const had = {}; try { if (localStorage.getItem(LAB_KEY) === String(state.vol) && sv && sv.v === state.vol) { sv.j.forEach(x => { had[x] = 1; });
      Object.keys(sv.at || {}).forEach(q => { const p = sv.at[q]; if (p && isFinite(p.left) && isFinite(p.top)) T.at[q] = { left: +p.left, top: +p.top }; });
      Object.keys(sv.cell || {}).forEach(q => { if (/^\d,\d$/.test(sv.cell[q])) T.cell[q] = sv.cell[q]; }); if (isFinite(sv.seed)) T.seed = +sv.seed; } } catch (e) {}
    if (T.seed == null) T.seed = Math.floor(Math.random() * 2147483647);
    const rack = $('d2Rack'), poly = P => P.map(q => q[0] + 'px ' + q[1] + 'px').join(',');
    NODES.forEach((n, i) => {
      const lab = nodeEls[n.id], ent = entryById(n.entry), C = tornCut(n, i), nx = C.b.reduce((m, q) => Math.max(m, q[0]), 0) + 6, nm = MP.L(ent.title) || '';
      const W = Math.min(TN.w + 70, Math.round(nx + nm.length * (/[\u4e00-\u9fff]/.test(nm) ? (tornFs() + .5) * .9 : tornFs() * .55) + 12));   // 牌面按字收窄:人名紧跟在撕口后面,前后不留大片空白(用户 2026-12-24)
      const L0 = [[-4, 0], [-4, TN.h]], R0 = [[W + 4, 0], [W + 4, TN.h]];
      const crack = P => '<path d="M' + P.map(q => q.join(' ')).join('L') + '"/>';
      lab.classList.add('torn'); lab.innerHTML = tornFace(ent) + '<svg class="tl-crack" viewBox="0 0 ' + W + ' ' + TN.h + '">' + crack(C.a) + crack(C.b) + '</svg>';
      lab.style.setProperty('--nx', nx + 'px'); lab.style.width = W + 'px';
      const done = had[n.id] || state.cellFill[n.id] || state.stage !== 'tag'; if (done) { T.done[n.id] = true; return; }
      lab.classList.add('unjoined');
      [['a', C.a, C.b], ['b', L0, C.a], ['c', C.b, R0]].forEach(q => {
        const e = document.createElement('div'); e.className = 'tl-p p-' + q[0]; e.dataset.k = n.id + '|' + q[0];
        e.style.setProperty('--nx', lab.style.getPropertyValue('--nx'));
        e.style.width = W + 'px';
        e.innerHTML = '<div class="tl-i" style="width:' + W + 'px;clip-path:polygon(' + poly(q[1]) + ',' + poly(q[2].slice().reverse()) + ')">' + tornFace(ent) + '</div>';
        e._x0 = Math.min.apply(0, q[1].map(v => v[0])); e._x1 = Math.max.apply(0, q[2].map(v => v[0])); e._r = +((tornRnd(T.seed, i, q[0].charCodeAt(0)) - .5) * (q[0] === 'a' ? 80 : 26)).toFixed(1);   // 空白条歪得厉害(±40°),职业/人名 ±13° e.style.rotate = e._r + 'deg';
        e.style.transformOrigin = ((e._x0 + e._x1) / 2) + 'px 50%';
        if (q[0] !== 'a') e.addEventListener('pointerdown', ev => tornDown(ev, n.id, q[0]));
        e.addEventListener('click', ev => ev.stopPropagation());
        if (state.labZ && state.labZ[n.id + '|' + q[0]]) e.style.zIndex = state.labZ[n.id + '|' + q[0]];
        rack.appendChild(e); T.el[n.id + '|' + q[0]] = e;
      });
    });
    tornPlace(); tornSave();
    try { if (Object.keys(T.done).length) labPlace(); } catch (e) {}   // 读档回来:接好还没挂的标签直接摆回存下的位置
  }
  /* 接好的标签落在哪、碎片各在哪一格、玩家自己搁过的位置,都随进度存下:读档回来右栏和离开时一样(用户 2026-12-24:「把接好的位置也存进存档」)。 */
  function tornSave() { try { localStorage.setItem(TORN_KEY, JSON.stringify({ v: state.vol, j: Object.keys(torn.done), at: torn.at, cell: torn.cell, seed: torn.seed })); } catch (e) {} }
  /* 右栏分成 8 行 × 左右两列。挂在筒旁的标签占它那一行的左格;拼好还没挂的占一个左格(字宽,压到右格一点);碎片占剩下的格。谁的格被占了才挪,别的不动。 */
  function tornPlace() {
    if (!tornOn()) return;
    /* 碎片只散在阅读区(桌垫)的高度以内(用户 2026-12-24):桌垫是 y 100..980。上面还要让开邮管(管口垂到约 156),
       所以八行碎片从 174 起、行距 96(最后一行底边 900);空白的那几条散在它们中间,不单独占一行。 */
    const T = torn, used = {}, rowTop = r => 174 + r * 96, rowY = r => rowTop(r) - LAB.sideT;
    NODES.forEach(n => { const d = labBoundDoc(n); if (!d || seatOf(d) < 0) return; const y = capSeenY(DOCK.top + seatOf(d) * DOCK.pitch) - TN.h / 2;   // 挂在架上筒旁的标签:压到哪几行,那几行的左格就算占了
      for (let r = 0; r < 8; r++) if (Math.abs(rowTop(r) - y) < TN.h + 6) used[r + ',0'] = 1; });
    const grab = (key, cols, order) => {
      let c = T.cell[key]; if (c && !used[c] && cols.indexOf(+c.split(',')[1]) !== -1) { used[c] = 1; return c; }
      for (const r of order) for (const k of cols) if (!used[r + ',' + k]) { c = r + ',' + k; T.cell[key] = c; used[c] = 1; return c; }
      return c;
    };
    const rows = [0, 1, 2, 3, 4, 5, 6, 7], J = NODES.filter(n => T.done[n.id] && !labBoundDoc(n));
    J.forEach(n => { if (!T.at['L' + n.id]) grab('L' + n.id, [0], rows.slice().reverse()); });   // 刚接好的那张自己找了空位(T.at),不占格、不挤别人;读档回来没有位置的才按格排
    T.rest = {}; J.forEach(n => { const at = T.at['L' + n.id]; if (at) { T.rest[n.id] = at; return; } const c = (T.cell['L' + n.id] || '7,0').split(','); T.rest[n.id] = { left: TN.lx - 12 - LAB.sideL, top: rowY(+c[0]) }; used[c[0] + ',1'] = used[c[0] + ',1'] || 0; });
    const un = NODES.filter(n => !T.done[n.id]), m = un.length, mix = rows.map((r, i) => (i * 3) % 8);
    /* 职业、人名两种碎片不按格子排:各抽一个落点,就近找一处不压着别人的空当搁下,定了就记住(T.at)。 */
    { const todo = []; un.forEach(n => ['b', 'c'].forEach(k => { const key = n.id + '|' + k; if (T.el[key] && !T.at[key]) todo.push([key, tornRnd(T.seed, NODES.indexOf(n), k.charCodeAt(0) + 50)]); }));
      todo.sort((p, q) => p[1] - q[1]).forEach((p, j) => { const e = T.el[p[0]], w = e._x1 - e._x0, i0 = NODES.indexOf(nodeById(p[0].split('|')[0])), kc = p[0].slice(-1).charCodeAt(0);
        const f = tornFree(w, q => q === p[0], null, 10 + tornRnd(T.seed, i0, kc + 100) * (560 - w), 174 - LAB.sideT + tornRnd(T.seed, i0, kc + 200) * 740, 12);
        T.at[p[0]] = { left: f.left - e._x0, top: f.top }; e.style.left = T.at[p[0]].left + 'px'; e.style.top = f.top + 'px'; }); }
    un.forEach((n, i) => {
      ['b', 'c'].forEach(k => {
        const key = n.id + '|' + k, e = T.el[key]; if (!e) return;
        if (!T.cell[key]) { const i0 = NODES.indexOf(n), o = k === 'b' ? (i0 * 3 + 1) % 7 : (i0 * 5 + 3) % 7, col = (i0 + (k === 'b' ? 0 : 1)) % 2; if (!used[o + ',' + col]) T.cell[key] = o + ',' + col; }
        const c = grab(key, [0, 1], mix).split(','), x = +c[1] ? TN.rx : TN.lx, jx = ((NODES.indexOf(n) + 1) * 23 + (k === 'b' ? 0 : 17)) % 34;   // 偏移按这张标签自己的序号算,别人接好了它也不跟着挪
        if (tornDrag && tornDrag.key === key) return;
        const at = T.at[key];
        e.style.left = (at ? at.left : Math.min(x + jx, 1866 - (e._x1 - e._x0)) - e._x0 - LAB.sideL) + 'px'; e.style.top = (at ? at.top : rowY(+c[0])) + 'px';
      });
    });
    /* 空白的那几条不单独排一行,散在职业和人名的碎片中间(用户 2026-12-24:「分散在职业和人名之间放 现在位置过于整齐」):
       每条按自己的序号取一个落点,就近塞进碎片之间的空当,歪的角度也各不相同;定下来就记住(T.at),之后不再动。 */
    un.forEach(n => {
      const key = n.id + '|a', a = T.el[key]; if (!a) return;
      if (!T.at[key]) { const s0 = NODES.indexOf(n), w = a._x1 - a._x0, f = tornFree(w, q => q === key, null, 20 + tornRnd(T.seed, s0, 301) * 520, 174 - LAB.sideT + tornRnd(T.seed, s0, 302) * 740, 8); T.at[key] = { left: f.left - a._x0, top: f.top }; }
      a.style.left = T.at[key].left + 'px'; a.style.top = T.at[key].top + 'px';
    });
  }
  /* 接好的标签就近找一处空位(用户 2026-12-24:「接好的标签就近挪动到一处空位 避免自动和别的标签互换」):
     从接上的地方往外一圈圈找,第一处不压着任何碎片、空白条、别的标签的地方就是它;别的东西一样不动。实在没有空位就留在接上的地方。 */
  function tornFree(W, skipPiece, skipLab, L, Tp, pad) {          // 离 (L,Tp) 最近的一处放得下 W 宽的空位;L 是这块东西自己的左缘(右栏坐标)
    const T = torn, m = pad || 5, obs = [];
    Object.keys(T.el).forEach(q => { const o = T.el[q]; if (!o.parentNode || skipPiece(q) || !o.style.left) return; const l = parseFloat(o.style.left) || 0, t = parseFloat(o.style.top) || 0; obs.push([l + o._x0, t, l + o._x1, t + TN.h]); });
    NODES.forEach(n => { if (n.id === skipLab || !T.done[n.id]) return; const d = labBoundDoc(n), xy = d ? labBoundXY(d) : T.rest && T.rest[n.id]; if (!xy) return; const w = parseFloat(nodeEls[n.id].style.width) || TN.w; obs.push([xy.left, xy.top, xy.left + w, xy.top + TN.h]); });
    const x0 = 6, x1 = 1900 - LAB.sideL - W, y0 = 174 - LAB.sideT, y1 = DESK.top + DESK.h - TN.h - 6 - LAB.sideT;
    const free = (l, t) => !obs.some(r => l < r[2] + m && l + W > r[0] - m && t < r[3] + m && t + TN.h > r[1] - m);
    let best = null, bd = 1e9;
    for (let t = y0; t <= y1; t += 6) for (let l = x0; l <= x1; l += 6) { const d = Math.hypot(l - L, (t - Tp) * 1.15); if (d < bd && free(l, t)) { bd = d; best = { left: l, top: t }; } }
    return best || { left: Math.max(x0, Math.min(x1, L)), top: Math.max(y0, Math.min(y1, Tp)) };
  }
  function tornSpot(id, L, Tp) { return tornFree(parseFloat(nodeEls[id].style.width) || TN.w, q => q.split('|')[0] === id, id, L, Tp); }
  let tornDrag = null;
  function tornDown(e, id, k) {
    if (!tornOn() || state.phase !== 'spread' || state.stage !== 'tag' || (e.button != null && e.button !== 0)) return;
    e.preventDefault(); e.stopPropagation();
    const el = torn.el[id + '|' + k], r = canvas.getBoundingClientRect(), sc = (r.width / 1920) || 1; labRaise(id + '|' + k, el);
    const g = tornDrag = { key: id + '|' + k, id: id, k: k, el: el, sc: sc, sx: e.clientX, sy: e.clientY, L: parseFloat(el.style.left) || 0, T: parseFloat(el.style.top) || 0, moved: false };
    const mv = ev => {
      const dx = (ev.clientX - g.sx) / sc, dy = (ev.clientY - g.sy) / sc; if (!g.moved && Math.hypot(dx, dy) < 5) return;
      if (!g.moved) { g.moved = true; el.classList.add('dragging'); el.style.rotate = '0deg'; el.parentNode.appendChild(el); sfx('pickup'); }
      el.style.left = (g.L + dx) + 'px'; el.style.top = (g.T + dy) + 'px';
    };
    const up = ev => {
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      tornDrag = null; el.classList.remove('dragging'); if (!g.moved || !tornOn()) return;
      const L = parseFloat(el.style.left), Tp = parseFloat(el.style.top), want = k === 'b' ? 'c' : 'b';
      /* 落在哪一块旁边:看两块的撕口离得多近;直接压在另一块上也算 */
      let hit = null, bd = 1e9;
      Object.keys(torn.el).forEach(q => { const o = torn.el[q], z = q.split('|'); if (z[1] !== want || !o.parentNode) return;
        const oL = parseFloat(o.style.left), oT = parseFloat(o.style.top), gapX = k === 'b' ? (oL + o._x0) - (L + el._x1) : (L + el._x0) - (oL + o._x1), dy = Math.abs(oT - Tp);
        const over = (() => { const b = o.querySelector('.tl-i').getBoundingClientRect(), x0 = b.left + o._x0 * sc, x1 = b.left + o._x1 * sc; return ev.clientX > x0 && ev.clientX < x1 && ev.clientY > b.top && ev.clientY < b.bottom; })();
        if (!(over || (dy < 34 && gapX > -70 && gapX < 34))) return; const d = (z[0] === id ? -1e6 : 0) + (over ? 0 : Math.abs(gapX) + dy); if (d < bd) { bd = d; hit = z[0]; } });   // 自己那一半够得着就算它(z[0]===id 优先):旁边叠着别的碎片、指针正好压在别的碎片上,也不该被弹开(用户 2026-12-24)
      if (hit === id) { tornJoin(id); return; }
      el.style.rotate = el._r + 'deg';
      /* 拼不上、或搁到了右栏外面:不退回拿起来的地方,就在松手处附近随便找一处不压着别人的空当搁下(用户 2026-12-24:「不要退回到拿起来的地方 随机就近放置」) */
      const near = () => { const f = tornFree(el._x1 - el._x0, q => q === g.key, null, L + el._x0 + (Math.random() - .5) * 90, Tp + (Math.random() - .5) * 90, 10); return { left: f.left - el._x0, top: f.top }; };
      if (hit) { torn.at[g.key] = near(); el.classList.remove('nope'); void el.offsetWidth; el.classList.add('nope'); sfx('miss'); setTimeout(() => { el.classList.remove('nope'); tornPlace(); tornSave(); }, 380); return; }   // 撕口对不上:晃一下,退回去
      const gx = L + el._x0 + LAB.sideL, gy = Tp + LAB.sideT;
      if (gx > 1320 && L + el._x1 + LAB.sideL < 1900 && gy >= 170 && gy <= DESK.top + DESK.h - TN.h - 6) torn.at[g.key] = { left: L, top: Tp }; else torn.at[g.key] = near();   // 搁在右栏空处就留在那儿;搁到别处退回原位
      sfx('lift'); tornPlace(); tornSave();
    };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  }
  function tornJoin(id, quick) {
    if (!tornOn() || torn.done[id]) return;
    const T = torn, a = T.el[id + '|a'], b = T.el[id + '|b'], c = T.el[id + '|c'], lab = nodeEls[id], L = c.style.left, Tp = c.style.top;
    T.done[id] = true; tornSave();
    const fin = () => { [a, b, c].forEach(e => e.remove()); ['a', 'b', 'c'].forEach(k => { delete T.el[id + '|' + k]; }); if (torn !== T) return;
      lab.style.transition = 'none'; if (!state.cellFill[id]) { lab.style.left = L; lab.style.top = Tp; } lab.classList.remove('unjoined'); void lab.offsetWidth; lab.style.transition = ''; if (!quick) { sfx('ting'); if (!state.cellFill[id]) { T.at['L' + id] = tornSpot(id, parseFloat(L) || 0, parseFloat(Tp) || 0); tornSave(); } setTimeout(() => { tornPlace(); labPlace(); }, 260); } };
    if (quick) { fin(); return; }
    [b, c].forEach(e => { e.classList.add('join'); e.style.rotate = '0deg'; e.style.left = L; e.style.top = Tp; }); sfx('metalTap');
    setTimeout(() => { a.classList.add('join', 'fly'); a.style.rotate = '0deg'; a.style.left = L; a.style.top = Tp; sfx('drop'); }, 230);   // 带孔的那一小块自己合上
    setTimeout(fin, 760);
  }
  function labClass() { canvas.classList.toggle('d2-nolab', !!D2 && !state.labOut); }
  function labSync() {                                     // 进卷/读档:不演动画,直接按进度决定标签在不在
    document.querySelectorAll('#d2World .w3.lab').forEach(e => e.remove()); labRun = null;
    // 标签已经出来过(记在存档里)、或已经有文书挂了标签、或不在挂标签阶段 → 标签在;否则不在(文书收齐后等玩家点那只筒)
    let seen = false; try { seen = localStorage.getItem(LAB_KEY) === String(state.vol); } catch (e) {}
    state.labOut = !(D2 && state.phase === 'spread' && state.stage === 'tag') || isRestore() || seen || Object.keys(state.cellOf || {}).some(k => state.cellOf[k]);
    tornBuild(); labClass();
    const L = state.lab;                                   // 上回放下的标签筒:还在原地立着
    if (L && L.seat != null && L.seat >= RACK_N) { delete L.seat; L.x = TUBE_WOOD_X; L.y = 620; }   // 旧档里坐在第 9、10 座的:立到架子右边
    if (L && L.v === state.vol && state.labOut && D2 && X3 && d2WorldEl && state.phase === 'spread' && !isRestore()) {
      const w = document.createElement('div'); w.className = 'w3 lab up kept'; X3.build3d(w); d2WorldEl.appendChild(w);
      const vol0 = state.vol, ok = () => D2 && state.vol === vol0 && labRun === w && w.parentNode;
      if (L.seat != null) capPut(w, DOCK.x, DOCK.top + L.seat * DOCK.pitch); else capPut(w, L.x, L.y);
      labRun = w;
      labDragWire(w, ok, () => {}, () => {
        const st = pillInDock(w._x, w._y) ? seatFreeNear(w._y, '_lab') : -1;
        if (st >= 0) capPut(w, DOCK.x, DOCK.top + st * DOCK.pitch);
        if (st < 0) { const f = tubeFreeXY(w._x, w._y); capPut(w, f.x, f.y); } state.lab = st >= 0 ? { v: vol0, seat: st } : { v: vol0, x: Math.round(w._x), y: Math.round(w._y) };
        X3.seatLit(-1); try { persist(); } catch (e2) {}
      });
    } else if (L && L.v !== state.vol) state.lab = null;
  }
  function labCheck() {
    try { smPop(); } catch (e) {}
    if (preludeOn) {                                       // 宗五开场:本子等他走了再写(不然一写完就要写信,会和他撞上)
      if (visitRun) return;
      if (D2 && state.phase === 'spread' && labAllDocked() && !preludeNoted) { if (visitDue() && !visitData().afterAsk) { visitStart(() => labCheck()); return; } preludeNote(); }
      return;
    }
    if (D2 && state.phase === 'spread' && state.stage === 'tag' && labAllDocked()) {
      try { smPop(); } catch (e) {}
      if (visitDue()) visitStart(() => {});                // 标准卷:标签筒照常到,他来不来不等人——玩家可能正配着标签,门就响了(用户 2026-11-23:要手忙脚乱)
      if (!state.labOut && !labRun) labArrive();
    } }
  function labReveal(from) {
    document.querySelectorAll('#d2Rack .d2-label:not(.unjoined), #d2Rack .tl-p').forEach((el, i) => {
      el.style.setProperty('--i', tornLeft() ? i * .4 : i);
      if (from) {                                          // 从筒口那一点吐出来,各自飞到自己的位置
        const r = el.getBoundingClientRect();
        el.style.setProperty('--fx', ((from.x - (r.left + r.width / 2)) / from.sc) + 'px');
        el.style.setProperty('--fy', ((from.y - (r.top + r.height / 2)) / from.sc) + 'px');
      } else { el.style.removeProperty('--fx'); el.style.removeProperty('--fy'); }
    });
    canvas.classList.add('d2-labin'); labClass();
    setTimeout(() => canvas.classList.remove('d2-labin'), 2200);
  }
  /* 标签筒和别的筒一样是「拖」的(用户 2026-12-02):从管口拖出来,拖到哪儿都行,一松手它就在那儿立起来开盖,
     把标签吐到右栏各自的位置,合盖、躺下,自己飞回管口,扳手自己扳一下把它吸走。没拖动就松手=不算,留在管口。 */
  function labArrive() {
    if (labRun || !X3 || !d2WorldEl) return;
    const vol0 = state.vol, o = X3.OUT[1];
    const w = document.createElement('div'); w.className = 'w3 lab'; X3.build3d(w); d2WorldEl.appendChild(w); capPut(w, o.x, X3.REST);
    labRun = w;
    const ok = () => D2 && state.vol === vol0 && labRun === w && w.parentNode;
    const at = (ms, f) => setTimeout(() => { if (ok()) f(); }, ms);
    sfx('tubeIn', .55); X3.along(w, o, 250, 0, 820, 'cubic-bezier(.15,.6,.3,1)', 'none');        // 从管口滑出来
    at(900, () => { w.classList.add('wait'); });           // 到了以后躺在管口等着玩家来拖
    const settle = () => {                                 // 松手:进了架子那一列落最近的空座,别处就立在松手的地方;记下来
      const st = pillInDock(w._x, w._y) ? seatFreeNear(w._y, '_lab') : -1;
      if (st >= 0) capPut(w, DOCK.x, DOCK.top + st * DOCK.pitch);
      if (st < 0) { const f = tubeFreeXY(w._x, w._y); capPut(w, f.x, f.y); } state.lab = st >= 0 ? { v: vol0, seat: st } : { v: vol0, x: Math.round(w._x), y: Math.round(w._y) };
      X3.seatLit(-1); try { persist(); } catch (e2) {}
    };
    const spit = () => {                                   // 就地立起来开盖吐标签,盖上盖子,留在原地(用户 2026-12-24:不再自己回邮管)
      w.classList.remove('wait', 'drag'); settle();
      w.classList.add('up', 'kept'); sfx('metalTap');
      at(600, () => { w.classList.add('open'); sfx('riffle'); });                                  // 立稳了再开盖
      at(950, () => {
        const r = w.getBoundingClientRect(), cr = canvas.getBoundingClientRect();
        state.labOut = true; try { localStorage.setItem(LAB_KEY, String(vol0)); } catch (e2) {}
        labClass(); labReveal({ x: r.left + r.width / 2, y: r.top + r.height / 2, sc: (cr.width / 1920) || 1 }); try { persist(); } catch (e2) {}
      });
      at(2150, () => { w.classList.remove('open'); sfx('lidShut', .45); });                        // 盖上盖子
    };
    w._spit = spit;                                        // 调试「跳步」用:替玩家把标签筒放下、倒出标签
    labDragWire(w, ok, spit, settle);
  }
  /* 标签筒的拖:等在管口时拖出来松手=开盖吐标签(spit);已经放下的(kept)再拖=挪个地方(settle),不挪动就松手不算。 */
  function labDragWire(w, ok, spit, settle) {
    w.addEventListener('pointerdown', e => {
      const kept = w.classList.contains('kept');
      if (!ok() || !(w.classList.contains('wait') || kept) || d2Cam !== 'desk') return;
      if (e.button != null && e.button !== 0) return;
      e.stopPropagation(); e.preventDefault();
      const r = canvas.getBoundingClientRect(), sc = (r.width / 1920) || 1, rl = r.left + d2PanX() * sc;
      const g = { sx: e.clientX, sy: e.clientY, ox: (e.clientX - rl) / sc - w._x, oy: (e.clientY - r.top) / sc - w._y, moved: false };
      if (!kept) { w.classList.remove('mv'); w.classList.add('drag'); sfx('pickup'); }
      const mv = ev => {
        if (!g.moved && Math.hypot(ev.clientX - g.sx, ev.clientY - g.sy) < 5) return;
        if (!g.moved) { g.moved = true; w.classList.add('drag'); }
        g.ox *= .8; g.oy *= .8;
        capPut(w, tubeClampX((ev.clientX - rl) / sc - g.ox), Math.max(40, Math.min(1040, (ev.clientY - r.top) / sc - g.oy)));
        X3.seatLit(pillInDock(w._x, w._y) ? seatFreeNear(w._y, '_lab') : -1);
      };
      const up = () => {
        window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
        if (!ok()) return;
        if (!g.moved) { w.classList.remove('drag'); if (!kept) sfx('lift'); return; }
        if (!kept && Math.hypot(w._x - X3.OUT[1].x, w._y - X3.REST) < 80) { w.classList.remove('drag'); capPut(w, X3.OUT[1].x, X3.REST); sfx('lift'); return; }   // 还在管口跟前就松手:不算
        if (kept) { w.classList.remove('drag'); settle(); sfx('capSeat', .45); render(); } else spit();
      };
      window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    });
    w.addEventListener('click', e => e.stopPropagation());
  }
  function retReady(k, id) {                               // 这只筒在 k 号管口摆好了：扳手发亮，等玩家
    const R = retRun; R.busy[k] = true; R.ready[k] = id;
    X3.OUT[k].lvh.classList.add('hot'); sfx('capSeat', (k - 1) * .5);
    d2Say(id === ASK_DOC ? MP.L({ zh: '信装好了——<b>扳一下</b>管子上的扳手，把它寄出去。', en: 'The letter is in — <b>throw the lever</b> to send it.' }) : MP.L({ zh: '筒已经摆进管口——<b>扳一下</b>管子上的扳手，把它发走。', en: 'The carrier sits in the mouth — <b>throw the lever</b> on its pipe to send it off.' }));
  }
  function retFeed(k) {                                    // k 号管口空了：摆下一只；全发完就收镜头
    const R = retRun; if (!R || R.busy[k]) return;
    while (R.queue.length) {
      const id = R.queue.shift(), w = capObj[id]; if (!w) continue;
      R.busy[k] = true; const vol0 = R.vol, D = X3.placeBack(w, X3.OUT[k]); sfx('lift');
      setTimeout(() => { if (retAlive(vol0)) retReady(k, id); }, D);
      return;
    }
    if (R.over || R.busy.some(Boolean)) return;
    R.over = true; const vol0 = R.vol;
    setTimeout(() => { if (retAlive(vol0)) d2Look(false, true); }, 900);
    setTimeout(() => {
      if (!retAlive(vol0)) return;
      retRun = null; canvas.classList.remove('d2-lock'); d2Say('');
      R.all.forEach(id => { state.off[id] = true; capDrop(id); });
      state.tube.at = [null, null, null];
      render();
      if (R.done) R.done();
    }, 900 + 1650);
  }
  function leverThrow(k) {
    const o = X3.OUT[k], R = retRun;
    if (!R || !R.ready[k]) { o.lvh.classList.remove('nope'); void o.lvh.offsetWidth; o.lvh.classList.add('nope'); sfx('miss'); return; }     // 管口里没有筒：扳手晃一下
    const id = R.ready[k], w = capObj[id], vol0 = R.vol; R.ready[k] = null;
    o.lvh.classList.remove('hot', 'nope'); o.lvh.classList.add('on'); sfx('leverThrow', (k - 1) * .5);
    if (!R.ready.some(Boolean)) d2Say('');
    setTimeout(() => { if (w) X3.along(w, o, 0, 250, 420, 'cubic-bezier(.55,0,1,.6)', 'forwards'); sfx('tubeOut', (k - 1) * .5); setTimeout(() => X3.pulse(o), 400); }, 130);   // 顺着柜子里的弯道被吸走
    setTimeout(() => { capDrop(id); o.lvh.classList.remove('on'); if (!retAlive(vol0)) return; R.busy[k] = false; retFeed(k); }, 700);
  }
  function d2Nudge(el) {
    if (!el) return;
    el.classList.remove('nudge'); void el.offsetWidth; el.classList.add('nudge');
    clearTimeout(el._nudgeT); el._nudgeT = setTimeout(() => el.classList.remove('nudge'), 420);
    sfx('miss');
  }
  /* ===== 标签与线 =====
     标签一直留在右栏不动；每张标签的孔上系着一根线。把线头拖到壳子上（拖到摊开的文书上也算）→ 这张标签就和那份文书连上了。
     线平时很细很淡，只有命中那份文书、或鼠标停在那张标签上时才变实。壳子就在标签旁边那一列，所以线很短，不横穿桌面。
     也保留点选：先点文书（命中）再点标签＝连上；点一张已连着的标签（且没有命中文书）＝解开。 */
  function stringAttach(nodeId, docId) {
    if (state.phase !== 'spread' || state.stage !== 'tag' || !nodeById(nodeId)) return;
    if (!docId || state.loc[docId] !== 'pile' || state.off[docId]) return;
    const oldNode = state.cellOf[docId];
    if (oldNode && oldNode !== nodeId) { delete state.cellFill[oldNode]; delete state.badCells[oldNode]; }   // 这份文书原先连着的标签松开
    const oldDoc = state.cellFill[nodeId];
    if (oldDoc && oldDoc !== docId) delete state.cellOf[oldDoc];                                               // 这张标签原先连着的文书松开
    state.cellOf[docId] = nodeId; state.cellFill[nodeId] = docId;
    if (oldNode && oldNode !== nodeId && oldDoc && oldDoc !== docId && state.loc[oldDoc] === 'pile' && !state.off[oldDoc]) { state.cellOf[oldDoc] = oldNode; state.cellFill[oldNode] = oldDoc; }   // 两边原先都挂着:互换(用户 2026-12-24),被顶下来的那块挂到拖来的这块原先那份上
    delete state.badCells[nodeId];
    if (!state.cap[docId]) state.selected = docId;    // 挂完不取消命中(用户 2026-12-11);文书收在筒里时不动原来的命中
    sfx('drop'); setTimeout(() => sfx('metalTap'), 60);
    afterCellChange();
    emitTut('archive', { docId: docId, nodeId: nodeId, ok: (CORRECT[docId] === nodeById(nodeId).entry) });
  }
  function stringDetach(nodeId) {
    if (state.phase !== 'spread' || state.stage !== 'tag') return;
    const docId = state.cellFill[nodeId]; if (!docId) return;
    delete state.cellFill[nodeId]; delete state.cellOf[docId]; delete state.badCells[nodeId];
    sfx('lift');
    afterCellChange();
    emitTut('retrieve', { id: docId, nodeId: nodeId });
  }
  function rackClick(nodeId) {
    if (state.phase !== 'spread' || state.stage !== 'tag') return;
    const hit = state.selected;
    if (hit && state.cellFill[nodeId] === hit) { stringDetach(nodeId); return; }   // 命中的文书正挂着这张:再点＝取下(挂完不再自动取消命中,得留这条路)
    if (hit && state.loc[hit] === 'pile' && !state.off[hit]) { stringAttach(nodeId, hit); return; }
    if (state.cellFill[nodeId]) { stringDetach(nodeId); return; }
    d2Nudge(nodeEls[nodeId]);
  }
  function tagClick(docId) { const nodeId = state.cellOf[docId]; if (nodeId) stringDetach(nodeId); }
  /* 拖标签牌：标签平时只有一个孔、没有线，待用时排在右栏靠右的一列。按住它拖动，牌子跟着走；
     一进某只壳子的热区（壳子那一行、壳子到待用列之间），它就自动吸过去、和壳子并排对齐，孔上系一小截线拴在壳子上。
     在热区里松手＝绑定，从此停在壳子旁边，不再回原位；拖出热区松手＝不绑（已绑的就解开，回到待用列）。 */
  let labDrag = null;
  /* 立着的筒，玩家看见的是它的顶面——顶面高出桌面 170，在俯视的那点透视下，画面中线以上的筒看着偏上、以下的偏下（最多 3px）。
     牌子平放在桌上不受透视影响，所以牌子（和线落在牌孔的那一头）按同样的量挪一下，和筒顶对在同一条水平线上。 */
  function capSeenY(y) { return y + (y - 540) * 170 / 12000; }
  function labBoundXY(docId) { const c = dockXY(docId); return { left: LAB.bx - LAB.sideL + (c.x - DOCK.x), top: capSeenY(c.y) - LAB.sideT - LAB.h / 2 }; }   // 筒立在桌上时牌子也贴在它右边(架外不画线,牌子挨着筒)
  /* 标签只排一列：一行（＝一只壳子的那一行）至多一块牌。绑了的牌贴在它那只壳子旁；没绑的牌在右栏居中，
     占着「还没有牌」的那些行里靠下的几行——谁的行被绑上的牌占了，就顺次挪到别的空行，永远不会两块牌挤在同一行。 */
  function labBoundDoc(n) {
    if (labDrag && labDrag.moved && labDrag.node === n.id) return null;                      // 正拖着的那块:在手里,哪儿也不算绑(松手才挂;用户 2026-12-24)
    const d = state.cellFill[n.id];
    return (d && state.dock.indexOf(d) !== -1 && !state.off[d]) ? d : null;
  }
  function labRows() {
    const R = Math.max(RACK_N, NODES.length, 1), taken = {}, rest = {};
    NODES.forEach(n => { const d = labBoundDoc(n); if (d && seatOf(d) >= 0) taken[seatOf(d)] = true; });
    const free = []; for (let r = 0; r < R; r++) if (!taken[r]) free.push(r);
    const un = NODES.filter(n => !labBoundDoc(n));
    // 没绑的牌子排在空着的行里：行数富余时上下居中（用户 2026-12-03：别都挤在最下面），但让开顶上管口那一截（行心低于 240 的不排）；不富余就照旧靠下排满
    const low = free.filter(r => DOCK.top + r * DOCK.pitch >= 240), pool = low.length >= un.length ? low : free;
    const st = pool === low ? Math.floor((pool.length - un.length) / 2) : pool.length - un.length;
    un.forEach((n, i) => { const r = pool[st + i]; rest[n.id] = r == null ? i : r; });
    return rest;
  }
  function labRestXY(nodeId, rest) { const r = (rest || labRows())[nodeId] || 0; return { left: LAB.ux - LAB.sideL, top: capSeenY(DOCK.top + r * DOCK.pitch) - LAB.sideT - LAB.h / 2 }; }
  /* 标签牌的层级和文书一个道理(用户 2026-12-24:「点击也会跑到最上面来」):点一下、拿起来,都排到最上面;谁后碰谁在上,顺序随进度存。碎片也用同一个计数。 */
  function labRaise(key, el) { const Z = state.labZ || (state.labZ = {}); let m = 10; Object.keys(Z).forEach(q => { if (Z[q] > m) m = Z[q]; }); if (Z[key] !== m || m === 10) Z[key] = m + 1; if (el) el.style.zIndex = Z[key];
    clearTimeout(labRaise._t); labRaise._t = setTimeout(() => { try { persist(); } catch (e) {} }, 400); }   // 只点不拖也要把顺序存下
  function labPlace() {                                 // 把所有牌子（正拖着的那块除外）摆到各自该在的位置
    tornPlace();
    const rest = labRows();
    NODES.forEach(n => { const el = nodeEls[n.id]; if (!el) return;
      if (labDrag && labDrag.moved && labDrag.node === n.id) return;
      const d = labBoundDoc(n), xy = d ? labBoundXY(d) : (tornOn() && torn.rest && torn.rest[n.id]) || (state.labAt && state.labAt[n.id]) || labRestXY(n.id, rest);   // 没挂着的牌子:玩家搁在哪就在哪(state.labAt),没搁过的才排在右栏默认位置
      el.style.left = xy.left + 'px'; el.style.top = xy.top + 'px'; el.style.zIndex = (state.labZ && state.labZ[n.id]) || ''; });
  }
  /* 牌子松手会挂给哪只筒(用户 2026-12-24 定):以筒为圆心、开盖后外缘为半径画一个圆(半径 LAB_R),架上的筒和立在桌上的筒同一个规则。
     牌子的任何一部分碰到圆,或者指针进了圆,就算;几只筒的圆叠在一起时(架上座距 108,比直径小),挂给离得最近的那只。
     原先架上的筒是一整条横带(牌子左缘靠近架子、指针对着哪一行就挂哪只),牌子从右栏往左一挪就会被挂上。 */
  const LAB_R = 96;
  function labSnapAt(cx, cy, L, top, W) {
    let best = null, bd = 1e9; if (top == null) top = cy - LAB.h / 2; W = W || LAB.w;
    state.dock.forEach(id => { if (state.loc[id] !== 'pile' || state.off[id]) return;
      const c = dockXY(id), nx = Math.max(L, Math.min(L + W, c.x)), ny = Math.max(top, Math.min(top + LAB.h, c.y));
      const d = Math.min(Math.hypot(nx - c.x, ny - c.y), Math.hypot(cx - c.x, cy - c.y)); if (d > LAB_R) return;
      const sc = d + Math.hypot(L + 23 - c.x, top + LAB.h / 2 - c.y) * .001;   // 一样近的时候,看带孔的那头离谁近
      if (sc < bd) { bd = sc; best = id; } });
    return best;
  }
  function labSnapDoc(px, py) {                         // 指针底下是哪份摊在桌上的文书(牌子自己挡在上面,所以要往下找)
    let els = []; try { els = document.elementsFromPoint(px, py) || []; } catch (e) {}
    for (let i = 0; i < els.length; i++) {
      const f = els[i].closest && els[i].closest('.file.desk'); if (!f) continue;
      const id = f.dataset.id; return (id && state.loc[id] === 'pile' && !state.off[id] && !state.cap[id]) ? id : null;
    }
    return null;
  }
  function labDragDown(e, nodeId) {
    if (!D2 || state.phase !== 'spread' || state.stage !== 'tag') return;
    if (e.button != null && e.button !== 0) return;
    const el = nodeEls[nodeId]; if (!el) return;
    labRaise(nodeId, el);
    const r = canvas.getBoundingClientRect(), sc = (r.width / 1920) || 1, er = el.getBoundingClientRect();
    labDrag = { node: nodeId, sx: e.clientX, sy: e.clientY, moved: false, rl: r.left, rt: r.top, sc: sc,
      gx: (e.clientX - er.left) / sc, gy: (e.clientY - er.top) / sc, snap: null };
    window.addEventListener('pointermove', labDragMove);
    window.addEventListener('pointerup', labDragUp);
    window.addEventListener('pointercancel', labDragUp);
  }
  function labDragMove(e) {
    const g = labDrag; if (!g) return;
    const el = nodeEls[g.node]; if (!el) return;
    if (!g.moved) {
      if (Math.hypot(e.clientX - g.sx, e.clientY - g.sy) < 6) return;
      g.moved = true; el.classList.add('dragging'); canvas.classList.add('d2-stringing'); sfx('pickup');
    }
    const cx = (e.clientX - g.rl) / g.sc, cy = (e.clientY - g.rt) / g.sc;
    const snap = labSnapAt(cx, cy, cx - g.gx, cy - g.gy, el.offsetWidth) || labSnapDoc(e.clientX, e.clientY);   // 拖到壳子旁,或者直接拖到桌上摊开的那份文书上(用户 2026-12-10:挂在文书上没有动静)
    /* 松手之前牌子一直在手里跟着指针,不往筒上吸(用户 2026-12-24:去目标筒的路上经过别的筒,手里的牌子会被吸过去)。
       只把松手会挂上的那只筒点亮,告诉玩家现在松手挂给谁。 */
    if (snap !== g.snap) { g.snap = snap; labPlace();
      DOCS.forEach(d => { const c = capObj[d.id], on = d.id === snap, f = fileEls[d.id]; if (c) { c.classList.toggle('drop', on); c.classList.toggle('fhov', on); } if (f) f.classList.toggle('cap-hl', on); }); }   // 点亮=和鼠标悬停在筒上时一样:筒盖轻摆、它的文书亮一圈
    el.style.left = (cx - LAB.sideL - g.gx) + 'px'; el.style.top = (cy - LAB.sideT - g.gy) + 'px';
    renderStrings();
  }
  function labDragUp() {
    const g = labDrag; labDrag = null;
    window.removeEventListener('pointermove', labDragMove);
    window.removeEventListener('pointerup', labDragUp);
    window.removeEventListener('pointercancel', labDragUp);
    canvas.classList.remove('d2-stringing');
    DOCS.forEach(d => { const c = capObj[d.id], f = fileEls[d.id]; if (c) c.classList.remove('drop', 'fhov'); if (f) f.classList.remove('cap-hl'); });
    if (!g) return;
    const el = nodeEls[g.node]; if (el) el.classList.remove('dragging', 'snapped');
    if (!g.moved) return;                              // 没拖动：交给 click（点选）
    if (el) { el._strDragged = true; setTimeout(() => { el._strDragged = false; }, 60); }
    if (g.snap) { if (state.cellFill[g.node] === g.snap) render(); else stringAttach(g.node, g.snap); return; }
    /* 没挂上:牌子就留在松手的地方(用户 2026-12-24:「随指针在区域内可以自由拖动摆放 不要像现在这样固定在一个位置」)。
       区域=右栏、桌垫的高度以内;松手在外面就收到最近的界内位置。已挂的牌子拖出来松手=摘下,同样留在松手处。 */
    if (el) { const W = el.offsetWidth || LAB.w, at = { left: Math.round(Math.max(6, Math.min(1900 - LAB.sideL - W, parseFloat(el.style.left) || 0))), top: Math.round(Math.max(DESK.top - LAB.sideT, Math.min(DESK.top + DESK.h - LAB.h - LAB.sideT, parseFloat(el.style.top) || 0))) };
      (state.labAt || (state.labAt = {}))[g.node] = at;
      if (tornOn() && torn.done[g.node]) { torn.at['L' + g.node] = at; tornSave(); } }
    if (state.cellFill[g.node]) stringDetach(g.node);   // 已绑的牌子拖出热区松手＝解开
    else { sfx('lift'); render(); }
    try { persist(); } catch (e2) {}
  }
  /* 画线：只有绑着的标签才有——从壳子边到标签牌的孔，一小截。正在拖、已吸到某只壳子旁时也先画出来。 */
  let stringsEl = null; const strEls = {};
  function ensureStrings() {
    if (stringsEl) return stringsEl;
    stringsEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    // 线是斜着拉的：一头拴在立着的筒身半腰（高出桌面八九十），一头落到桌上标签牌的孔里。筒和架子是立体的（架面高 40），
    // 线若平铺在桌面上，靠筒的那一截就被架子盖住了。所以这层只画「筒 → 牌孔」那一窄条，整层绕牌孔那条竖线斜上去（x 越靠筒越高）。
    const x0 = DOCK.x + 24, xB = LAB.bx + 23, wd = xB + 8 - x0;
    stringsEl.setAttribute('class', 'd2-strings'); stringsEl.setAttribute('viewBox', x0 + ' 0 ' + wd + ' 1080');
    stringsEl.setAttribute('width', wd); stringsEl.setAttribute('height', '1080');
    stringsEl.style.left = x0 + 'px'; stringsEl.style.transformOrigin = (xB - x0) + 'px 0px';
    stringsEl.style.transform = 'matrix3d(1,0,-1.2,0, 0,1,0,0, 0,0,1,0, 0,0,10,1)';     // z = 10 + 1.2 ×（牌孔 x − 该点 x）。牌孔那头原先只有 2,比标签牌那一层(5)低,线到牌子左沿就被盖住、进不到孔里(用户 2026-12-24:「现在不在孔洞中心」)
    if (d2WorldEl) d2WorldEl.appendChild(stringsEl); else $('d2Dock').parentNode.insertBefore(stringsEl, $('d2Dock').nextSibling);
    return stringsEl;
  }
  /* 立在桌上(不在架上)的筒:挂给它的标签牌贴在筒右边,中间也系一小截线(用户 2026-12-24:「标签和空地筒没有绑定起来」)。
     这层线平铺在桌面上方一点(和筒顶差不多高),整张桌子大小,每次重画。 */
  let freeStrEl = null;
  function freeStrings(live) {
    if (!d2WorldEl) return;
    const NS = 'http://www.w3.org/2000/svg';
    if (!freeStrEl) { freeStrEl = document.createElementNS(NS, 'svg'); freeStrEl.setAttribute('class', 'd2-strings d2-str-free'); freeStrEl.setAttribute('viewBox', '0 0 1920 1080'); freeStrEl.setAttribute('width', 1920); freeStrEl.setAttribute('height', 1080); d2WorldEl.appendChild(freeStrEl); }
    let html = '';
    if (live) NODES.forEach(n => {
      const dragging = labDrag && labDrag.moved && labDrag.node === n.id, docId = dragging ? null : state.cellFill[n.id];
      if (!docId || state.dock.indexOf(docId) === -1 || (seatOf(docId) >= 0 && !tubeHeld(docId)) || state.off[docId] || deskFiled(docId)) return;
      const c = dockXY(docId), A = { x: c.x + CAP_R - 4, y: c.y }, B = { x: c.x + (LAB.bx + 23 - DOCK.x), y: capSeenY(c.y) };
      const cls = ' tied' + (dragging ? ' live' : '') + (state.selected === docId ? ' hot' : '') + (state.badCells[n.id] ? ' bad' : '') + (state.stage !== 'tag' ? ' lit' : '');
      html += '<path class="str' + cls + '" d="M ' + A.x + ' ' + A.y + ' Q ' + ((A.x + B.x) / 2) + ' ' + (A.y + 13) + ' ' + B.x + ' ' + B.y + '"/><circle class="knot' + cls + '" r="5" cx="' + A.x + '" cy="' + A.y + '"/>';
    });
    if (freeStrEl._h !== html) { freeStrEl._h = html; freeStrEl.innerHTML = html; }
  }
  function renderStrings() {
    if (!sideEl) return;
    const svg = ensureStrings();
    const live = D2 && state.phase === 'spread';
    const want = {};
    if (live) NODES.forEach(n => {
      const dragging = labDrag && labDrag.moved && labDrag.node === n.id;
      const docId = dragging ? null : state.cellFill[n.id];   // 拖在手里的牌子不画线,松手挂上才画
      if (docId && state.dock.indexOf(docId) !== -1 && seatOf(docId) >= 0 && !tubeHeld(docId) && !state.off[docId] && !deskFiled(docId)) want[n.id] = { docId: docId, dragging: dragging };
    });
    freeStrings(live);
    Object.keys(strEls).forEach(k => { if (!want[k]) { strEls[k].p.remove(); strEls[k].k.remove(); if (strEls[k].v) strEls[k].v.remove(); delete strEls[k]; } });
    const NS = 'http://www.w3.org/2000/svg', vx0 = DOCK.x + 24, vxB = LAB.bx + 23, vW = vxB + 8 - vx0, vH = 130;
    Object.keys(want).forEach(k => {
      const w = want[k], c = dockXY(w.docId);
      const A = { x: c.x + CAP_R - 4, y: c.y }, B = { x: LAB.bx + 23, y: capSeenY(c.y) };          // 筒身右缘（线结从盖沿底下露出半个）→ 标签牌左端的孔
      const d = 'M ' + A.x + ' ' + A.y + ' Q ' + ((A.x + B.x) / 2) + ' ' + (A.y + 13) + ' ' + B.x + ' ' + B.y;
      let o = strEls[k];
      if (!o) {
        o = strEls[k] = { p: document.createElementNS('http://www.w3.org/2000/svg', 'path'), k: document.createElementNS('http://www.w3.org/2000/svg', 'circle') };
        o.k.setAttribute('r', '5'); svg.appendChild(o.p); svg.appendChild(o.k);
        // 同一根线再画在一张「竖着的」面上：斜面那张只有从上往下看才有宽度，抬头平视时它是侧着的、细得看不见；竖面正相反。两张面里是空间中的同一根线。
        if (d2WorldEl) {
          o.v = document.createElementNS(NS, 'svg'); o.vp = document.createElementNS(NS, 'path'); o.vk = document.createElementNS(NS, 'circle');
          o.v.setAttribute('class', 'd2-strings d2-str-v'); o.v.setAttribute('viewBox', vx0 + ' 0 ' + vW + ' ' + vH); o.v.setAttribute('width', vW); o.v.setAttribute('height', vH);
          o.vk.setAttribute('r', '5'); o.v.appendChild(o.vp); o.v.appendChild(o.vk); d2WorldEl.appendChild(o.v);
        }
      }
      o.p.setAttribute('d', d); o.k.setAttribute('cx', A.x); o.k.setAttribute('cy', A.y);
      if (o.v) {                                                             // 竖面：底边压在桌面上这只筒的那一行，面里的 y 是高度（与斜面同一条 z = 2 + 1.2×(牌孔x − x)）
        const zA = 10 + 1.2 * (vxB - A.x), zB = 10;
        o.v.style.left = vx0 + 'px'; o.v.style.top = (c.y - vH) + 'px';
        o.vp.setAttribute('d', 'M ' + A.x + ' ' + (vH - zA) + ' Q ' + ((A.x + B.x) / 2) + ' ' + (vH - (zA + zB) / 2 + 14) + ' ' + B.x + ' ' + (vH - zB));
        o.vk.setAttribute('cx', A.x); o.vk.setAttribute('cy', vH - zA);
      }
      const cls = ' tied' + (w.dragging ? ' live' : '') + (state.selected === w.docId ? ' hot' : '') +
        (state.badCells[k] ? ' bad' : '') + (state.stage !== 'tag' ? ' lit' : '');
      o.p.setAttribute('class', 'str' + cls); o.k.setAttribute('class', 'knot' + cls);
      if (o.v) { o.vp.setAttribute('class', 'str' + cls); o.vk.setAttribute('class', 'knot' + cls); }
    });
  }

  /* ----- 疑点纸条（卷数据 VOL.doubts.slips：[{id, text, doc}]；doc 为空＝扰乱纸条，应留在本子里）----- */
  function doubtSlips() { return (VOL && VOL.doubts && VOL.doubts.slips) || []; }
  function slipById(id) { return doubtSlips().find(x => x.id === id); }
  /* 心声横幅(用户 2026-12-25):橘色横幅横在画面当中,眼神图只取眼睛那一条放在一边,空出来的地方写心声;出横幅时桌面压暗、虚焦。点一下或过几秒收掉。 */
  function innerSay(txt) {
    const old = $('d2Inner'); if (old) old.remove();
    const ov = document.createElement('div'); ov.id = 'd2Inner';
    const src = 'assets/judge-eye-open.png';
    ov.innerHTML = '<div class="in-band"><div class="in-eye"><img src="' + (window.MPA ? MPA(src) : src) + '" alt=""></div><p>' + txt + '</p></div>';
    canvas.appendChild(ov); void ov.offsetWidth; ov.classList.add('in'); sfx('blink');
    let gone = false; const t0 = Date.now();
    const close = () => { if (gone) return; gone = true; ov.classList.remove('in'); setTimeout(() => { if (ov.parentNode) ov.remove(); }, 420); };
    ov.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); if (Date.now() - t0 > 450) close(); });
    setTimeout(close, 3600);
  }
  function slipAttach(slipId, docId) {
    if (state.phase !== 'spread' || state.stage !== 'doubt' || !fileEls[docId] || state.off[docId] || state.loc[docId] !== 'pile') return;
    /* 说相貌的疑点(canon G99):这份文书里说的样子还没画到画本上,纸条贴不牢,回手记里;画本不弹,只在「画本」签上点个记号,玩家自己打开去画 */
    const fsl = slipById(slipId);
    if (fsl && fsl.face && fsl.doc === docId && sbDocIds(docId).length) {
      delete state.cap[docId]; deskToTop(docId); state.selected = docId; sb.doc = docId; delete sbCueOff[docId];
      sfx('miss'); judgeSay(''); innerSay(MP.L({ zh: '兴许可以画下来……我的本子呢？', en: 'Perhaps I could draw it… where is my book?' }));
      render(); canvas.classList.toggle('sb-has', sbHas()); if (sb.tab) sb.tab.classList.add('cue');
      const se = document.querySelector('#d2Slips .d2-slip[data-slip="' + slipId + '"]'); if (se) { se.classList.remove('nudge'); void se.offsetWidth; se.classList.add('nudge'); }
      return;
    }
    Object.keys(state.doubtOf).forEach(k => { if (state.doubtOf[k] === slipId) delete state.doubtOf[k]; });   // 一张纸条只贴一处
    state.doubtOf[docId] = slipId;                    // 每份最多挂一张：新贴的顶掉旧的（旧的回本子）
    if (!state.cap[docId]) state.selected = docId;    // 贴完不取消命中(用户 2026-12-11,与挂标签一致)
    sfx('drop');
    afterDoubtChange();
  }
  function slipDetach(docId) {
    if (state.phase !== 'spread' || state.stage !== 'doubt' || !state.doubtOf[docId]) return;
    delete state.doubtOf[docId];
    sfx('lift');
    afterDoubtChange();
  }
  function afterDoubtChange() { gate2.bad = null; judgeSay(''); render(); gate2Schedule(); }
  /* 纸条拖拽（幽灵跟手）：from=null 表示从本子拈起，否则是从某份文书下沿拈起。
     没拖动就松手＝点击：本子里的 → 贴给当前命中的文书（没有命中则轻晃）；文书上的 → 取下回本子。 */
  let slipDrag = null;
  function slipDragDown(e, slipId, fromDoc) {
    if (!D2 || state.phase !== 'spread' || state.stage !== 'doubt') return;
    if (e.button != null && e.button !== 0) return;
    e.stopPropagation(); e.preventDefault();
    slipDrag = { id: slipId, from: fromDoc, sx: e.clientX, sy: e.clientY, moved: false, ghost: null, src: e.currentTarget };
    window.addEventListener('pointermove', slipDragMove);
    window.addEventListener('pointerup', slipDragUp);
    window.addEventListener('pointercancel', slipDragUp);
  }
  function slipGhostAt(e) {
    const g = slipDrag.ghost, r = canvas.getBoundingClientRect(), sc = (r.width / 1920) || 1;
    g.style.left = ((e.clientX - r.left) / sc - g.offsetWidth / 2) + 'px';
    g.style.top = ((e.clientY - r.top) / sc - 22) + 'px';
  }
  function slipDropTarget(e) {
    const g = slipDrag.ghost; if (g) g.style.display = 'none';
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (g) g.style.display = '';
    if (!el || !el.closest) return null;
    if (el.closest('.read-ink, .read-board')) return state.selected || null;   // 读着大字版时，拖到大字版上＝贴给正在读的这份
    const f = el.closest('.file.desk');
    return (f && f.dataset.id && !state.off[f.dataset.id]) ? f.dataset.id : null;
  }
  function slipDragMove(e) {
    const d = slipDrag; if (!d) return;
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 6) return;
      d.moved = true;
      const sl = slipById(d.id);
      d.ghost = document.createElement('div'); d.ghost.className = 'd2-slip ghost' + (sl && sl.face ? ' face' : ''); d.ghost.textContent = sl ? (MP.L(sl.text) || '') : '';
      canvas.appendChild(d.ghost);
      if (d.src) d.src.classList.add('lifting');
      sfx('pickup');
    }
    slipGhostAt(e);
    const t = slipDropTarget(e);
    DOCS.forEach(x => { const el = fileEls[x.id]; if (el) el.classList.toggle('slip-over', x.id === t); });
  }
  function slipDragUp(e) {
    const d = slipDrag; slipDrag = null;
    window.removeEventListener('pointermove', slipDragMove);
    window.removeEventListener('pointerup', slipDragUp);
    window.removeEventListener('pointercancel', slipDragUp);
    if (!d) return;
    DOCS.forEach(x => { const el = fileEls[x.id]; if (el) el.classList.remove('slip-over'); });
    if (d.src) d.src.classList.remove('lifting');
    if (!d.moved) {                                   // 当点击处理
      if (d.from) { slipDetach(d.from); return; }
      const hit = state.selected;
      if (hit && state.loc[hit] === 'pile' && !state.off[hit]) slipAttach(d.id, hit); else d2Nudge(d.src);
      return;
    }
    slipDrag = d; const t = slipDropTarget(e); slipDrag = null;
    if (d.ghost) d.ghost.remove();
    if (t) slipAttach(d.id, t);
    else if (d.from) slipDetach(d.from);              // 从文书上拖走、没落到别的文书 → 回本子
    else render();
  }

  /* 窄栏渲染：标签架（已挂出的标签留出空位）／本子（已贴出的纸条留出空位） */
  function renderSide() {
    const side = ensureSide();
    side.classList.toggle('open', state.phase !== 'closed');
    canvas.classList.toggle('d2-open', state.phase !== 'closed');
    side.classList.toggle('stage-doubt', state.stage === 'doubt' && state.phase === 'spread');
    side.classList.toggle('fin', state.phase === 'done');   // 收尾：打孔机/标签架/本子一并退场
    renderCaps();                                         // 立体邮筒：等在管口的、立在架上的
    const hit = state.selected;
    const rack = $('d2Rack'); if (rack) rack.classList.toggle('armed', !!hit && state.stage === 'tag' && state.phase === 'spread');
    labPlace();
    NODES.forEach(n => { const el = nodeEls[n.id]; if (!el) return;      // 标签牌：没绑的在右栏居中排一列；绑了的停在它那只壳子旁边、与壳子并排
      const dId = state.cellFill[n.id], bound = !!dId && state.dock.indexOf(dId) !== -1 && !state.off[dId];
      el.classList.toggle('gone', bound && deskFiled(dId));   // 已登记：牌子化进了文书的抬头，不再留在壳子旁
      el.classList.toggle('tied', bound); el.classList.toggle('hot', bound && state.selected === dId);
      el.classList.toggle('bad', !!state.badCells[n.id]); el.classList.toggle('lit', bound && state.stage !== 'tag'); });
    const used = {}; Object.keys(state.doubtOf).forEach(k => { used[state.doubtOf[k]] = true; });
    const box = $('d2Slips');
    if (box) { box.classList.toggle('armed', !!hit && state.stage === 'doubt');
      box.querySelectorAll('.d2-slip').forEach(el => el.classList.toggle('used', !!used[el.dataset.slip])); }
  }
  /* 文书身上的挂件：公文抬头（cellOf）与底部空白处的疑点纸条（doubtOf）。都是文书元素的子节点，随文书一起走。 */
  function renderDeskMarks() {
    DOCS.forEach(d => {
      const el = fileEls[d.id]; if (!el) return;
      const onDesk = state.loc[d.id] === 'pile' && !state.off[d.id];
      // 公文抬头：已登记的文书顶上印着它的标签（标签牌本身已消失）
      let fh = el.querySelector(':scope > .d2-form-hd');
      const fNode = (onDesk && deskFormed(d.id)) ? nodeById(state.cellOf[d.id]) : null, fSeal = deskFiled(d.id);
      if (fNode) {
        if (!fh) { fh = document.createElement('div'); fh.className = 'd2-form-hd'; el.appendChild(fh); }
        if (fh._node !== fNode.id + (fSeal ? '+' : '')) {
          const fe = entryById(fNode.entry);
          fh._node = fNode.id + (fSeal ? '+' : '');
          fh.innerHTML = '<span class="d2-form-no">N.\u00ba ' + handNo(fNode.no) + '</span><span class="d2-form-t">' + (fe ? (MP.L(fe.title) || '') : '') + '</span>' + (fSeal ? '<span class="d2-form-seal">' + MP.L({ zh: '已登记', en: 'FILED' }) + '</span>' : '');
        }
      } else if (fh) fh.remove();
      /* 第 5 次起给的答案:直接写在被点出的那份文书旁边(用户 2026-12-23),不放右下角那行字。那份文书一改挂就收掉。 */
      let an = el.querySelector(':scope > .d2-ans');
      const anOn = onDesk && gate1.ans && gate1.ans.doc === d.id && !!state.badCells[state.cellOf[d.id]];
      if (anOn) {
        if (!an) { an = document.createElement('div'); an.className = 'd2-ans'; el.appendChild(an); }
        if (an._h !== gate1.ans.html) { an._h = gate1.ans.html; an.innerHTML = gate1.ans.html; }
        const px = (state.desk[d.id] || {}).x || 0;
        an.classList.toggle('lft', px + deskW(d.id) + 330 > 1330);   // 右边放不下就写到左边
      } else if (an) { an.remove(); if (gate1.ans && gate1.ans.doc === d.id) gate1.ans = null; }
      const nodeId = null;   // 文书上沿不再挂标签牌：挂标签阶段牌子停在壳子旁，登记后化成上面的公文抬头；下面的旧分支只负责把残留的牌清掉
      let tag = el.querySelector(':scope > .d2-tag');
      if (nodeId && nodeById(nodeId)) {
        if (!tag) {
          tag = document.createElement('div'); tag.className = 'd2-tag';
          tag.addEventListener('pointerdown', e => e.stopPropagation());
          tag.addEventListener('click', e => { e.stopPropagation(); tagClick(d.id); });
          el.appendChild(tag);
        }
        if (tag._node !== nodeId) {
          const ent = entryById(nodeById(nodeId).entry);
          tag._node = nodeId;
          tag.innerHTML = '<span class="d2-hole"></span><span class="d2-tag-t">' + (ent ? (MP.L(ent.title) || '') : '') + '</span>';
          tag.classList.remove('pop'); void tag.offsetWidth; tag.classList.add('pop');
        }
        tag.classList.toggle('bad', !!state.badCells[nodeId]);
        tag.classList.toggle('lit', state.stage !== 'tag' || state.phase === 'done');
        const sp = deskFreeSpan(d.id, 'top');                    // 摊开时：挂在上沿实际露出的那一段；整条被盖住就先收起（收在壳里时标签改挂在壳子上，见 renderSide）
        tag.classList.toggle('covered', !sp);
        if (sp) { tag.style.left = Math.round(sp[0] + 8) + 'px'; tag.style.width = Math.round(Math.min(250, sp[1] - 16)) + 'px'; }
      } else if (tag) tag.remove();
      const sid = onDesk ? state.doubtOf[d.id] : null, sl = sid ? slipById(sid) : null;
      let slip = el.querySelector(':scope > .d2-slipon');
      if (sl) {
        if (!slip) {
          slip = document.createElement('div'); slip.className = 'd2-slipon';
          slip.addEventListener('pointerdown', e => slipDragDown(e, slip._slip, d.id));
          slip.addEventListener('click', e => e.stopPropagation());
          el.appendChild(slip);
        }
        if (slip._slip !== sid) { slip._slip = sid; slip.textContent = MP.L(sl.text) || ''; slip.classList.toggle('face', !!sl.face);
          slip.classList.remove('pop'); void slip.offsetWidth; slip.classList.add('pop'); }
        slip.classList.toggle('bad', gate2.bad === d.id);
        slip.classList.toggle('covered', !!state.cap[d.id]);     // 吸在公文纸底部那块空白上（位置由样式定），随文书一起被别的文书盖住/露出
      } else if (slip) slip.remove();
      el.classList.toggle('doubt-bad', gate2.bad === d.id && !sl);
    });
  }

  /* 棋盘格点击：单击即时处理（选中/落入/交换），无延时、无双击判定 —— 手感干脆、快点也不失效。
     「取回」改用选中卡右上角的「取回」图标钮（见文件渲染），不再靠双击。 */
  function handleCellTap(nodeId) {
    onCellClick(nodeId);
  }

  /* 取感音效统一入口：失败静默吞掉，绝不波及玩法 */
  function sfx(name, a, b, c) { try { if (window.SFX && SFX[name]) SFX[name](a, b, c); } catch (e) {} }

  /* 旧「双阅读槽」交互(moveToReading / swapReadingWithPile / onReadingClick)已移除：
     现为单预览(renderPreview)+纯查看(state.peek)，阅读槽早已 display:none。 */

  /* ===========================================================
     5　棋盘格交互：归档落入 / 取回 / 互换 / 选中
     =========================================================== */
  /* 跨区移动时把飞行文件临时提到最上层，避免从阅读区另一封文件下方穿过 */
  function flyLift() {
    const toSlot = (flyLift.toSlot === true); flyLift.toSlot = false;
    [].forEach.call(arguments, id => {
      const el = fileEls[id];
      if (!el) return;
      el.classList.add('flying');
      if (toSlot && isMap()) el.classList.add('to-point');   // 卷二：飞向站点（保持文书样式，只平滑缩小）
      clearTimeout(el._flyT);
      el._flyT = setTimeout(() => el.classList.remove('flying', 'to-point'), 560);
    });
  }
  /* 归格（网格卷与地图卷完全同一条路径）：无论对错都留在槽内，验证前随时可取回/互换。 */
  function landFx(nodeId) {                          // 落纸反馈（仅地图站牌；网格格子不靠 translate 定位）
    if (!isMap()) return;
    const nel = nodeEls[nodeId]; if (!nel) return;
    nel.classList.remove('landed'); void nel.offsetWidth; nel.classList.add('landed');
    clearTimeout(nel._landT); nel._landT = setTimeout(() => nel.classList.remove('landed'), 560);
  }
  function archiveToCell(docId, nodeId) {
    const pidx = state.pileOrder.indexOf(docId);     // 从暂存区取出（新交互：文书来自暂存缩略图）
    if (pidx !== -1) state.pileOrder.splice(pidx, 1);
    state.loc[docId] = 'cell';
    state.cellOf[docId] = nodeId;
    state.cellFill[nodeId] = docId;
    state.selected = null;                            // 落格即取消选中、预览清空
    delete state.badCells[nodeId];
    flyLift.toSlot = true; flyLift(docId);
    sfx('drop');                                     // 归格：纸落定
    landFx(nodeId);
    afterCellChange();
    emitTut('archive', { docId: docId, nodeId: nodeId, ok: (CORRECT[docId] === nodeById(nodeId).entry) });
  }
  /* 暂存↔已填格 原地互换：点选的暂存件 X 落格，格内旧件 Y 回到 X 原来的暂存位（暂存顺序不乱）。
     两份文件各归其位、不自动上手——「点暂存件 + 点已填格」意图就是交换，原地对调看得最清。 */
  function swapPileWithCell(newId, nodeId) {
    const oldId = state.cellFill[nodeId];
    const pidx = state.pileOrder.indexOf(newId);               // 点选暂存件原来的位置
    delete state.cellOf[oldId];
    state.loc[oldId] = 'pile';
    if (pidx !== -1) state.pileOrder.splice(pidx, 1, oldId);   // 旧件占据新件原位（原地对调）
    else state.pileOrder.push(oldId);
    state.loc[newId] = 'cell'; state.cellOf[newId] = nodeId; state.cellFill[nodeId] = newId;
    delete state.badCells[nodeId];
    state.selected = null;                            // 互换完成即清选中：两份各归其位，不自动上手
    flyLift(oldId, newId);
    sfx('drop');
    afterCellChange();
    emitTut('archive', { docId: newId, nodeId: nodeId, ok: (CORRECT[newId] === nodeById(nodeId).entry) });
    emitTut('swap', { pileId: newId, cellId: oldId, nodeId: nodeId });   // 新手引导：暂存↔已填格 互换
  }
  /* 取回：格内文书回暂存区（验证锁定的格不可取回）。由取回气泡触发；回去后不自动上手，气泡随之收起。 */
  function retrieveCell(nodeId) {
    if (state.phase === 'done') return;
    if (state.locked[nodeId]) { toast(MP.t('toast.alreadyOk')); return; }
    const id = state.cellFill[nodeId];
    if (!id) return;
    delete state.cellFill[nodeId]; delete state.cellOf[id]; delete state.badCells[nodeId];
    state.loc[id] = 'pile'; state.pileOrder.push(id);
    state.selected = null; state.peek = null;        // 干净回暂存，不自动上手（render 会据此收起取回气泡）
    hideRetrieve();
    flyLift(id);
    sfx('lift');
    afterCellChange();
    emitTut('retrieve', { id: id, nodeId: nodeId });                     // 新手引导：取回
  }

  /* 清空已描路线（对应网格卷验证不符时抹去麻绳） */
  function clearRoute() {
    mapSegs.forEach(seg => { if (!seg) return; seg.style.transition = 'none'; seg.style.opacity = '0'; });
    mapDrawn = 0;
  }

  /* 地图卷「一笔自走」：五站摆齐后自动沿站序描出全线，描完再统一验证。
     与网格卷的「一笔贯通 → 验证」同一节拍，只是不用手描。 */
  function mapAutoStroke() {
    if (state.phase !== 'stroke' || mapStroking) return;
    mapStroking = true;
    clearRoute();
    const hops = drawRoute(MAP_POINTS.length, 120);
    setTimeout(() => { mapStroking = false; mapVerify(); }, 720 + Math.max(0, hops - 1) * 220);
  }

  /* 地图卷验证（与网格卷 verify 同一形状）：对的站锁定留存，错的标红可取回。 */
  function mapVerify() {
    const results = MAP_POINTS.map(n => ({ n: n, ok: n.doc ? (state.cellFill[n.id] === n.doc) : !state.cellFill[n.id] }));   // 空点(无 doc)：留空=对、误放=错
    const allOk = results.every(r => r.ok);
    state.badCells = {};
    const justLocked = [];
    results.forEach(r => {
      if (r.ok) { if (allOk) { if (!state.locked[r.n.id]) justLocked.push(r.n.id); state.locked[r.n.id] = true; } }   // 仅全对(完局)时才锁定；有错时正确站不锁，可取回改正
      else state.badCells[r.n.id] = true;
    });
    render();
    justLocked.forEach(id => { const el = nodeEls[id]; if (!el) return;
      el.classList.remove('locking'); void el.offsetWidth; el.classList.add('locking');
      clearTimeout(el._lockT); el._lockT = setTimeout(() => el.classList.remove('locking'), 340); });
    const wrong = results.filter(r => !r.ok);
    if (wrong.length === 0) { try { if (window.SFX && SFX.seal) SFX.seal(); } catch (e) {} onMapComplete(); return; }
    clearRoute();
    sfx('wrong');
    // 红墨闪两下再落定为红边（与网格卷 badflash 同一语汇）
    wrong.forEach(r => { const el = nodeEls[r.n.id]; if (!el) return;
      el.classList.remove('badflash'); void el.offsetWidth; el.classList.add('badflash');
      clearTimeout(el._badT); el._badT = setTimeout(() => el.classList.remove('badflash'), 1000); });
    // 顶部呓语(toast「XX放错了……」)已按要求删除：地图卷验证出错同样只保留底部 #hintBoard 呓语
    updateHint();
  }
  /* 地图模式放置：无论对错都留在槽内（不弹回）；随后按「连续正确前缀」推进线路。 */

  /* 地图任何摆放变化后：从起点算「连续正确前缀」，把前缀各站锁定、逐段连通；绝不跳段。
     — 只有 1..k 全部放对（k 为从起点起连续正确的站数）时，线路才连到第 k 站；
     — 前缀内各站即刻锁定（不可取回）；前缀外（放错 / 正确但被前面缺口挡住）仍可取回、互换。 */

  /* 续档：把已锁定的连续前缀重新直接点亮（不跑描出动画） */
  function mapRestoreRoute() {
    let k = 0;
    while (k < MAP_POINTS.length && state.locked[MAP_POINTS[k].id]) k++;
    const want = Math.max(0, k - 1);
    for (let i = 0; i < want; i++) { const seg = mapSegs[i]; if (!seg) continue;
      seg.style.transition = 'none'; seg.style.strokeDasharray = ''; seg.style.strokeDashoffset = '0'; seg.style.opacity = '1'; }
    mapDrawn = want;
  }

  /* 逐段揭示路线：只画到「前缀」处，新增段按 220ms 阶梯串行描出（线路读得出「行进」，与完成时的
     SFX.ting 260ms 节拍同律）；已画过的不重复、绝不跳段。 */
  function drawRoute(k, lead) {
    const want = Math.max(0, k - 1);                         // 需连通的段数
    const L = (lead || 0) / 1000;                            // 收紧动画的前置留白
    for (let i = mapDrawn; i < want; i++) {
      const seg = mapSegs[i]; if (!seg) continue;
      const hop = i - mapDrawn;                              // 本批次内的序位 → 阶梯延时
      try {
        const len = seg.getTotalLength();
        seg.style.transition = 'none';
        seg.style.strokeDasharray = len; seg.style.strokeDashoffset = len; seg.style.opacity = '1';
        seg.getBoundingClientRect();
        seg.style.transition = 'stroke-dashoffset .6s ease ' + (L + hop * 0.22).toFixed(2) + 's';
        seg.style.strokeDashoffset = '0';
        if (hop > 0) setTimeout(() => { try { if (window.SFX && SFX.ting) SFX.ting(hop, want, 0); } catch (e) {} }, (lead || 0) + hop * 220);
      } catch (e) { seg.style.opacity = '1'; }
    }
    const hops = Math.max(0, want - mapDrawn);
    if (want > mapDrawn) mapDrawn = want;
    return hops;
  }
  /* 旧「取回到阅读槽 / 格件与阅读件互换」(retrieveToReading / swapCellWithReading)已移除：
     取回改为「选中格件 → 点暂存区」，阅读槽已停用。 */
  function swapTwoCells(a, b) {
    const da = state.cellFill[a], db = state.cellFill[b];
    state.cellFill[a] = db; state.cellOf[db] = a;
    state.cellFill[b] = da; state.cellOf[da] = b;
    delete state.badCells[a]; delete state.badCells[b];
    state.selCell = null;
    flyLift(da, db); sfx('drop');            // 两卡对调，抬层避免穿插
    afterCellChange();
    emitTut('swapcells', { a: a, b: b });    // 新手引导：格子间互换
  }
  function moveCellToCell(from, to) {
    const d = state.cellFill[from];
    delete state.cellFill[from];
    state.cellFill[to] = d; state.cellOf[d] = to;
    delete state.badCells[from]; delete state.badCells[to];
    state.selCell = null;
    flyLift(d); sfx('drop');
    afterCellChange();
  }

  /* 地图卷「摆齐」：该摆的几页都已经落在图上(不管落在哪一块)就算摆齐,交给验证去标红。
     原先按「每个有答案的地块都填上」算:图上有空点(宗四卷二的六号地)时,一页放到空点上、
     它本来的地块就一直空着,永远不算摆齐,不验证也不提示,人就卡住(用户 2026-12-15 报)。 */
  function mapFull() {
    const need = ARCHIVE_NODES.filter(n => n.doc).length;
    return need > 0 && ARCHIVE_NODES.filter(n => state.cellFill[n.id]).length >= need;
  }
  /* 任一格内容变化后：重算阶段（各格皆满→可起笔；地图卷则一笔自走） */
  function afterCellChange() {
    if (D2) {                               // desk2：无一笔画——夹子全满即由配对门自动判（延迟批量确认）
      judgeSay('');                         // 一动就收起上一句判词
      render();
      if (state.phase !== 'done') gate1Schedule();
      return;
    }
    if (isRestore()) { render(); return; }   // 七格复原：无棋盘格,文书不落格→不走摆齐/起笔逻辑
    if (state.phase === 'done') { render(); return; }
    const full = isMap() ? mapFull() : ARCHIVE_NODES.every(n => state.cellFill[n.id]);
    if (full) {
      if (state.phase !== 'stroke') { state.phase = 'stroke'; emitTut('stroke'); }
      render();
      if (isBook()) mbAutoVerify(); else
      if (isMap()) showMapCheck();   // 地图卷：摆齐 → 显示「开始验证？」按钮，点击才连线校验（不再自动）
      return;
    }
    state.visited = [];
    ropeLive.setAttribute('d', ''); drawRope();
    if (isMap()) { clearRoute(); hideMapCheck(); clearTimeout(mbVerT); }
    if (state.phase === 'stroke') state.phase = 'spread';
    render();
  }
  /* ===== desk2·配对门（规格 §6–§8）=====
     全自动、无提交键：夹子全满后稍等一拍（让最后一份落定）自动判。
     — 全对 → 门开（当前直接封缄；疑点阶段落地后改为「本子滑入」）；
     — 有错 → 不逐项报：第 1 次满而错＝软顶一句不点名的「有哪里不对」（只说一次）；
       此后再凑满 2 次完整的新答案仍错 → 点名一份（只说「这份不对」，不说该放哪）；之后每次满而错都只点一份。
     — 「一次」＝又回到全满且与上次判过的摆法不同；摆对即门开、计数作废。不罚分、不代劳。 */
  function docName(d) { return d ? (MP.L(d.title) || MP.L(d.kicker) || '') : ''; }
  function judgeSay(html) {
    const el = $('hintJudge'); if (!el) return;
    if (!html) { el.classList.remove('show'); return; }
    el.innerHTML = html; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  }
  function gate1Reset() { if (gate1.timer) clearTimeout(gate1.timer); gate1 = { sig: '', fullWrong: 0, timer: null, ans: null }; judgeSay(''); }
  function gate1Full() { return ARCHIVE_NODES.length > 0 && ARCHIVE_NODES.every(n => state.cellFill[n.id]); }
  function gate1Schedule() {
    if (gate1.timer) { clearTimeout(gate1.timer); gate1.timer = null; }
    if (!D2 || preludeOn || state.phase !== 'spread' || state.stage !== 'tag' || !gate1Full()) return;
    gate1.timer = setTimeout(gate1Eval, 760);
  }
  function gate1Eval() {
    gate1.timer = null;
    if (!D2 || state.phase !== 'spread' || state.stage !== 'tag' || !gate1Full()) return;
    const sig = ARCHIVE_NODES.map(n => n.id + '=' + state.cellFill[n.id]).join('|');
    if (sig === gate1.sig) return;                       // 同一摆法不重复判、不重复计
    gate1.sig = sig;
    const wrong = ARCHIVE_NODES.filter(n => !cellOK(n.id));
    if (!wrong.length) { gate1Pass(); return; }
    gate1.fullWrong++;
    /* 提示分三档(用户 2026-12-24 定):第 1、2 次只说「似乎有哪里不对。」;第 3 次指出是哪一份,只说「嗯，问题出在这里。」,不报文书的名字;
       第 4 次起直接给答案「这一份应该对应「标签名」」。 */
    if (gate1.fullWrong < 3) {
      sfx('miss');
      judgeSay(MP.L({ zh: '似乎<b>有哪里不对</b>。', en: '<b>Something seems off</b>.' }));
    } else {
      const w = wrong[0], d = DOCS.find(x => x.id === state.cellFill[w.id]);
      state.selected = null;
      if (d) { delete state.cap[d.id]; deskToTop(d.id); }   // 被点名的那份：从壳里取出、翻到最上，让玩家看得见
      state.badCells = {}; state.badCells[w.id] = true;
      render();
      [nodeEls[w.id], fileEls[state.cellFill[w.id]]].forEach(x => { if (!x) return;
        x.classList.remove('badflash'); void x.offsetWidth; x.classList.add('badflash');
        clearTimeout(x._bfT); x._bfT = setTimeout(() => x.classList.remove('badflash'), 1400); });   // 闪红一共 1300ms(见样式 d2Red)
      sfx('wrong');
      if (gate1.fullWrong < 4) judgeSay(MP.L({ zh: '嗯，<b>问题出在这里</b>。', en: 'Hm — <b>the trouble is here</b>.' }));
      else {
        const ent = d && CORRECT[d.id] ? entryById(CORRECT[d.id]) : null, nm = ent ? (MP.L(ent.title) || '') : '';
        judgeSay('');
        gate1.ans = d ? { doc: d.id, html: nm ? MP.L({ zh: '这一份应该对应「<b>' + nm + '</b>」', en: 'This one belongs under <b>' + nm + '</b>' })
                    : MP.L({ zh: '这一份<b>不该挂标签</b>', en: 'This one <b>takes no label</b>' }) } : null;   // 这份文书本来就不归任何标签(弃置件)
        render();
      }
    }
  }
  /* 配对门开：标签逐张点绿并锁定 → 有疑点数据就进疑点阶段（弃置件扫出、本子滑入），否则直接收尾。 */
  function gate1Pass() {
    state.selected = null; state.badCells = {};
    state.stage = 'lock';
    judgeSay('');
    render();
    const n = ARCHIVE_NODES.length, vol0 = state.vol;
    // 全部挂对 → 一份接一份「登记」：标签牌化进文书的抬头，文书变成贴在公文纸上的样子（不逐张报对错，所以只在全对时一起变）
    ARCHIVE_NODES.forEach((nd, i) => setTimeout(() => {
      if (state.stage !== 'lock' || state.vol !== vol0) return;
      const docId = state.cellFill[nd.id]; if (docId) state.filed[docId] = true;
      sfx('ting', i, n, 0); sfx('drop');
      render();
    }, 260 + i * 260));
    setTimeout(() => {
      if (state.stage !== 'lock' || state.vol !== vol0) return;
      const toDoubt = !!doubtSlips().length && !rereadActive;
      looseAway(() => {                                  // 没用上的文书先飞进事件簿「未归类」那一格
        if (state.stage !== 'lock') return;
        if (toDoubt) enterDoubt(); else d2Finish();
      }, !toDoubt && !rereadActive);
    }, 260 + n * 260 + 420);
  }
  function enterDoubt() {
    state.stage = 'doubt'; state.selected = null;
    DOCS.forEach(d => { if (!state.cellOf[d.id] && !keepDoc(d.id)) state.off[d.id] = true; });        // 兜底：没挂标签的都已送回(线人的信留着)
    gate2Reset();
    sfx('riffle');
    render();                                           // 挂了标签的文书留在原地（摊着的还摊着、收着的还收着），本子滑入
  }
  /* ===== desk2·疑点门 =====
     通过条件：每条真疑点都贴在对的文书上，且没有任何贴错的纸条（扰乱纸条贴到哪份上都算错）→ 自动收尾、弹事件簿。与贴了几张无关。
     提醒时机：贴上去的张数还没到真疑点的数量 → 安静；够数了仍不对 → 软顶一句；此后再错 2 次（每次都是新的贴法）→ 点名一份。 */
  function gate2Reset() { if (gate2.timer) clearTimeout(gate2.timer); gate2 = { sig: '', fullWrong: 0, timer: null, bad: null }; }
  function doubtCheck() {
    const slips = doubtSlips(), real = slips.filter(x => x.doc);
    const attached = Object.keys(state.doubtOf).filter(k => state.doubtOf[k]);
    const wrongDocs = attached.filter(docId => { const sl = slipById(state.doubtOf[docId]); return !sl || sl.doc !== docId; });
    const missing = real.filter(x => state.doubtOf[x.doc] !== x.id).map(x => x.doc);
    return { ok: !wrongDocs.length && !missing.length, realN: real.length, attachedN: attached.length, wrongDocs: wrongDocs, missing: missing };
  }
  function gate2Schedule() {
    if (gate2.timer) { clearTimeout(gate2.timer); gate2.timer = null; }
    if (!D2 || state.phase !== 'spread' || state.stage !== 'doubt') return;
    gate2.timer = setTimeout(gate2Eval, 700);
  }
  function gate2Eval() {
    gate2.timer = null;
    if (!D2 || state.phase !== 'spread' || state.stage !== 'doubt' || slipDrag) return;
    const st = doubtCheck();
    if (st.ok) { const _v = state.vol; state.stage = 'lock'; hideTip(); askCompose(_v, () => { if (state.vol === _v) d2Finish(); }); return; }   // 疑点贴对:先给线人写信,寄出后文书才上墙
    if (st.attachedN < st.realN) return;                 // 还没贴够：不打扰
    const sig = DOCS.map(d => d.id + '=' + (state.doubtOf[d.id] || '')).join('|');
    if (sig === gate2.sig) return;
    gate2.sig = sig;
    gate2.fullWrong++;
    if (gate2.fullWrong < 3) {                           // 同上:每种新的错法都再说一遍
      sfx('miss');
      judgeSay(MP.L({ zh: '似乎<b>有哪里不对</b>。', en: '<b>Something seems off</b>.' }));   // 措辞跟挂标签那一关统一(用户 2026-12-14)
    } else if (gate2.fullWrong >= 3) {
      const docId = st.wrongDocs[0] || st.missing[0];
      gate2.bad = docId; state.selected = null; delete state.cap[docId]; deskToTop(docId);
      render();
      { const x = fileEls[docId]; if (x) { x.classList.remove('badflash'); void x.offsetWidth; x.classList.add('badflash'); clearTimeout(x._bfT); x._bfT = setTimeout(() => x.classList.remove('badflash'), 1400); } }   // 整份文书红(用户 2026-12-14;闪红一共 1300ms)
      sfx('wrong');
      judgeSay(MP.L({ zh: '嗯，<b>问题出在这里</b>。', en: 'Hm — <b>the trouble is here</b>.' }));   // 不报文书的名字(用户 2026-12-14);措辞跟挂标签那一关一样(2026-12-24)
    }
  }
  /* desk2·收尾：没有卷宗包、也不封缄。镜头抬起来看墙上的事件簿，挂好标签的文书一份份从桌上飞起、立直、缩成小方块落进各自的格子；
     玩家可以点方块重读，点「继续」才低头、接卷末过场。 */
  let d2Fin = null;            // 收尾进行中：{ vol, ids, wall, cont, ready }
  let d2FlyHome = null;
  function ebOff(on) { const r = document.getElementById('eb-root'); if (r) r.style.display = on ? 'none' : ''; document.body.classList.toggle('eb-away', !!on); }   // 庭审散庭到下一卷载入之间,从上沿落下的旧事件簿整个藏起
  function d2EbWall() {        // 标准卷：事件簿挂到墙上那块板里；其余卷还原成从上沿落下的夹子
    const EB = window.EventBook; if (!EB) return;
    ebOff(false);
    if (EB.setMini) EB.setMini(false);
    if (EB.setWall) EB.setWall(D2 && d2WorldEl ? $('d2BoardBd') : null);
    if (D2 && EB.refresh) EB.refresh();
  }
  function d2Finish() {
    if (state.phase === 'done') return;
    state.phase = 'done'; state.stage = 'lock'; state.selected = null; gate2.bad = null;
    hideTip(); judgeSay(''); hideFullRead();
    const keepAll = !!(isRestore() && VOL.restore);
    DOCS.forEach(d => { if (state.cellOf[d.id] && !keepDoc(d.id)) delete state.cap[d.id]; });   // 收在筒里的也取出来,一起立起来上墙
    DOCS.forEach(d => { if (!keepAll && !state.cellOf[d.id] && !keepDoc(d.id)) state.off[d.id] = true; });   // 弃置件扫出桌面(线人的信不算)；复原卷没有弃置件
    if (keepAll) DOCS.forEach(d => { if (d.again) state.off[d.id] = true; });   // 随附的旧件(前几卷已入簿)不再上墙
    if (keepAll) DOCS.forEach(d => { if (d.id !== ASK_DOC && state.cap[d.id]) delete state.cap[d.id]; });   // 收在筒里的也取出来，好一起飞上墙
    render();
    emitTut('seal');
    const vol0 = state.vol;
    const ids = deskIds().filter(id => id !== ASK_DOC).sort((a, b) => (b === REST_DOC) - (a === REST_DOC) || state.desk[a].x - state.desk[b].x);   // 补全的信先飞
    const F = d2Fin = { vol: vol0, ids: ids, wall: false, cont: null, ready: false };
    const alive = () => D2 && state.vol === vol0 && d2Fin === F;                // 期间若已换卷就什么都别再动
    setTimeout(() => {
      if (!alive()) return;
      showComplete();                                                          // 登记完成 → sealHandoff → d2WallReveal（抬头，文书飞进墙上的事件簿）
      if (F.wall) return;
      // 没走到墙上（重阅通关等不看事件簿的路径）：文书原地淡出，桌面复位
      ids.forEach(id => { const el = fileEls[id]; if (el) el.style.opacity = 0; });
      setTimeout(() => { if (alive()) { d2Fin = null; capsKeep(); resetDesk(); } }, 520);
    }, 420);
  }
  function d2WallReveal(archIdx, cont) {
    const EB = window.EventBook, vol0 = state.vol;
    const F = (d2Fin && d2Fin.vol === vol0) ? d2Fin : (d2Fin = { vol: vol0, ids: [] });
    F.wall = true; F.cont = cont; F.ready = false;
    const alive = () => D2 && d2Fin === F && state.vol === vol0;
    canvas.classList.add('d2-lock'); d2Say('');                                // 这一段镜头由流程带着走
    const up0 = F.ids.filter(id => fileEls[id] && fileEls[id]._hover);         // 已经停在墙前的(刚和没用上的那几份一起立起来的):不再来一遍
    const go = up0.length ? { turnAt: 0, readyAt: 200 } : d2Lift(F.ids);
    setTimeout(() => { if (alive()) d2Look(true, true); }, go.turnAt);
    EB.open(null, { case: window.MP_ACTIVE_CASE, vol: archIdx });              // 重绘：本卷文书的标识已经在板上了，先按住（等各自的文书飞到再长出来）
    const host = $('d2BoardBd');
    const held = Array.from(host.querySelectorAll('.eb-chip.eb-grow, .eb-chip.eb-pulse'));
    held.forEach(c => { c.style.animationDelay = '0ms'; c.style.animationPlayState = 'paused'; });
    const release = c => { if (c && c.style.animationPlayState === 'paused') c.style.animationPlayState = 'running'; };
    const spare = held.slice();                                                // 按标题对不上号的文书（静态文书表与引擎标题不一致的宗）：依次落到还没人认领的新标识上
    const T0 = go.readyAt + 260, GAP = 190;
    F.ids.forEach((id, i) => setTimeout(() => { if (alive()) d2FlyToWall(id, spare, release); }, T0 + i * GAP));
    setTimeout(() => {
      if (!alive()) return;
      held.forEach(release);
      d2FlyEnd(); capsKeep(); resetDesk();
      F.ready = true; canvas.classList.remove('d2-lock');
      const dn = $('d2LookDown'); if (dn) dn.textContent = MP.L({ zh: '继续', en: 'Continue' }) + ' ▶';
      d2Say(MP.L({ zh: '本卷文书已入簿——点方块可以重读', en: 'Filed in the event book — click a tile to reread' }));
    }, T0 + F.ids.length * GAP + 1000);
  }
  /* 非标准卷(地图卷/沙盘回归档页)的封缄收尾：也切进新桌面场景、抬头看墙上的事件簿，本卷新件在板上长出来；
     这类卷桌上没有可飞的文书，只做「黑场 → 抬头 → 新件长出 → 继续 ▶ → 低头 → cont」。
     收尾续接沿用 d2Fin/d2FinContinue；cont 之后由 loadVolume 按下一卷重新判定 D2(地图卷会自动退回平铺)。 */
  /* 地图卷也在立体屋子里(用户 2026-12-04):原先地图卷是旧布局的平面桌,事件簿是从上沿落下的旧夹子。
     现在和别的卷一样:桌面就是屋里那张桌(邮管站照样摆在桌子右上角,不然抬头时会穿帮),上沿是「事件簿 ▲」,点它镜头从桌面抬到墙上的格架。
     做法:进地图卷时把地图、册子、卷宗包这几层整层挪进桌面那张平面(map3dMount),它们之间的层级不变;离开地图卷时按原来的先后放回(map3dUnmount)。
     抬着头的这一段借用 D2 的场景(同 wallSettle),低头即还原,不动本卷的进度。 */
  let mapUp = null, map3dMoved = [];
  const MAP3D_IDS = ['bundleWrap', 'stageWrap', 'readerWrap', 'boardWrap', 'fileLayer', 'mbLayer'];
  function map3dMount() {
    if (!(DESK2_ON && isMap())) return;
    ensureWorld();
    MAP3D_IDS.forEach(id => { const el = $(id); if (el && el.parentNode === canvas) { map3dMoved.push({ el: el, next: el.nextSibling }); d2PlaneEl.appendChild(el); } });
  }
  function map3dUnmount() {                                    // 换卷/跳卷前:抬着的头放下,挪进平面的那几层放回原处
    if (mapUp) { mapUp = null; if (d2WorldEl) d2WorldEl.classList.remove('tilt'); canvas.classList.remove('d2-up'); d2Cam = 'desk'; }
    map3dMoved.slice().reverse().forEach(o => { try { if (o.el.parentNode === d2PlaneEl) canvas.insertBefore(o.el, o.next && o.next.parentNode === canvas ? o.next : $('tipLayer')); } catch (e) {} });
    map3dMoved = [];
  }
  function mapWallOk() {
    return DESK2_ON && isMap() && !D2 && !mapUp && !!window.EventBook && !!window.EventBook.setWall && (state.phase === 'spread' || state.phase === 'closed')
      && !mapStroking && !mapDragging && !rereadActive && !(mb && (mb.drag || mb.turning)) && !pauseOpen() && !$('archiveOverlay').classList.contains('show');
  }
  function mapWallLook(up) {
    if (up) {
      if (!mapWallOk()) return;
      map3dMount(); hideTip();
      const M = mapUp = { vol: state.vol, busy: true };
      D2 = true; canvas.classList.add('desk2'); d2EbWall();
      void d2WorldEl.offsetWidth;
      d2Look(true, true);
      setTimeout(() => { M.busy = false; }, 1700);
    } else {
      const M = mapUp; if (!M || M.busy) return; M.busy = true;
      const m = $('eb-modal'); if (m) m.classList.remove('show');
      d2Look(false, true);
      setTimeout(() => {                                       // 镜头转回桌面以后再把借来的场景还回去
        if (mapUp !== M) return;
        D2 = false; canvas.classList.remove('desk2'); d2EbWall();
        mapUp = null;
      }, 1750);
    }
  }
  function wallSettle(archIdx, cont) {
    const EB = window.EventBook;
    if (!EB || !EB.setWall) { if (EB) EB.open(cont, { case: window.MP_ACTIVE_CASE, vol: archIdx }); else cont(); return; }
    const bo = $('blackout'); if (bo) bo.classList.add('show');
    setTimeout(() => {
      D2 = true; canvas.classList.add('desk2');
      ensureWorld(); d2EbWall();
      const hid = [boardWrap, fileLayer, $('bundleWrap'), $('readerWrap'), $('stageWrap')].filter(Boolean);
      hid.forEach(e => e.style.visibility = 'hidden');                       // 旧布局的地图/卷宗包先藏起，低头那一眼只见空桌
      const F = d2Fin = { vol: state.vol, ids: [], wall: true, ready: false,
        cont: () => { hid.forEach(e => e.style.visibility = ''); cont(); } };
      canvas.classList.add('d2-lock'); d2Say('');
      d2Look(true, true);
      EB.open(null, { case: window.MP_ACTIVE_CASE, vol: archIdx });          // 本卷新件在墙上逐个长出来
      if (bo) setTimeout(() => bo.classList.remove('show'), 320);
      setTimeout(() => {
        if (d2Fin !== F) return;
        F.ready = true; canvas.classList.remove('d2-lock');
        const dn = $('d2LookDown'); if (dn) dn.textContent = MP.L({ zh: '继续', en: 'Continue' }) + ' ▶';
        d2Say(MP.L({ zh: '本卷文书已入簿——点方块可以重读', en: 'Filed in the event book — click a tile to reread' }));
      }, 2200);
    }, 480);
  }
  /* 地图卷的归档(用户 2026-12-04):归进事件簿的是一整张摆好的地图,不是分开的几页。
     盖章以后地图不卷起:抬头,整张地图(连同上面的作物/站名)从桌上立起来,飞进墙上它那一格,那枚标识才长出来。 */
  function mapFiles() { return !D2 && DESK2_ON && isMap() && !rereadActive && !!d2PlaneEl && !!window.EventBook && !!window.EventBook.setWall && boardWrap.parentNode === d2PlaneEl; }
  function mapWallFile(archIdx, cont) {
    const EB = window.EventBook, MS = $('mapStage'), wall = $('d2Wall'), host = $('d2BoardBd'), vol0 = state.vol;
    D2 = true; canvas.classList.add('desk2'); d2EbWall();
    const F = d2Fin = { vol: vol0, ids: [], wall: true, ready: false, cont: () => { boardWrap.style.visibility = ''; cont(); } };
    const alive = () => d2Fin === F && state.vol === vol0;
    canvas.classList.add('d2-lock'); d2Say('');
    void d2WorldEl.offsetWidth;
    d2Look(true, true);
    EB.open(null, { case: window.MP_ACTIVE_CASE, vol: archIdx });
    const held = Array.from(host.querySelectorAll('.eb-chip.eb-grow, .eb-chip.eb-pulse'));
    held.forEach(c => { c.style.animationDelay = '0ms'; c.style.animationPlayState = 'paused'; });
    const release = c => { if (c && c.style.animationPlayState === 'paused') c.style.animationPlayState = 'running'; };
    setTimeout(() => {
      if (!alive()) return;
      const d0 = DOCS[0], head = d0 ? (d0.headKey != null ? d0.headKey : String((d0.title && d0.title.zh) || '').replace(/<\/?em>/g, '')) : '';
      const c = EB.wallChip(head) || (held[0] ? EB.wallChip(held[0]) : null);
      let hx = host.clientWidth / 2, hy = host.clientHeight / 2, size = 60;
      if (c) { hx = c.x; hy = c.y; size = c.size; }
      let n = host; while (n && n !== wall) { hx += n.offsetLeft; hy += n.offsetTop; const op = n.offsetParent; if (op && op !== wall) { hx += op.clientLeft; hy += op.clientTop; } n = op; }
      const X = wall.offsetLeft + hx, Y = wall.offsetTop + wall.offsetHeight + 3, Z = wall.offsetHeight - hy;
      const L = BOARD.left, T = BOARD.top + MAPST.top, w = MAPST.w, h = MAPST.h;
      const s = size / w, tx = X - L - size / 2, ty = Y - T, tz = Z + h * s / 2;
      const home = boardWrap.nextSibling; d2WorldEl.appendChild(boardWrap); boardWrap.classList.add('fly3d');
      MS.style.transformOrigin = '0 0';
      const end = 'translate3d(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px,' + tz.toFixed(1) + 'px) rotateX(-90deg) scale(' + s.toFixed(4) + ')';
      let an = null;
      try { an = MS.animate([
        { transform: 'translate3d(0px,0px,2px) rotateX(0deg) scale(1)', opacity: 1 },
        { transform: 'translate3d(' + (tx * .25).toFixed(1) + 'px,' + (ty * .3).toFixed(1) + 'px,' + Math.max(300, tz * .6).toFixed(1) + 'px) rotateX(-60deg) scale(.55)', opacity: 1, offset: .45 },
        { transform: end, opacity: 1, offset: .93 },
        { transform: end, opacity: 0 }
      ], { duration: 1300, easing: 'cubic-bezier(.45,0,.3,1)', fill: 'forwards' }); } catch (e) {}
      sfx('paper');
      setTimeout(() => { held.forEach(release); sfx('pin', 0, -.2); }, 1200);
      setTimeout(() => {
        boardWrap.style.visibility = 'hidden';                                   // 地图已经进了簿子:桌上不再有它
        try { if (an) an.cancel(); } catch (e) {} MS.style.transformOrigin = '';
        boardWrap.classList.remove('fly3d');
        if (home && home.parentNode === d2PlaneEl) d2PlaneEl.insertBefore(boardWrap, home); else d2PlaneEl.appendChild(boardWrap);
        rollUpMap();                                                             // 藏着的时候把卷轴收回去,下一卷从卷起的状态开始
        if (!alive()) return;
        F.ready = true; canvas.classList.remove('d2-lock');
        const dn = $('d2LookDown'); if (dn) dn.textContent = MP.L({ zh: '继续', en: 'Continue' }) + ' ▶';
        d2Say(MP.L({ zh: '这张地图已入簿——点方块可以重看', en: 'The map is filed in the event book — click its tile to look again' }));
      }, 1900);
    }, 1250);
  }
  function d2FinContinue() {                                                   // 看完了：低头，接卷末过场
    const F = d2Fin; if (!F || !F.ready) return;
    d2Fin = null; d2Say(''); canvas.classList.add('d2-lock');
    const m = $('eb-modal'); if (m) m.classList.remove('show');
    d2Look(false, true);
    const vol0 = F.vol;
    setTimeout(() => {
      canvas.classList.remove('d2-lock');
      const dn = $('d2LookDown'); if (dn) dn.textContent = '▼ ' + MP.L({ zh: '回到桌面', en: 'Back to the desk' });
      if (window.EventBook && window.EventBook.close) window.EventBook.close();
      if (state.vol === vol0 && F.cont) F.cont();
    }, 900);
  }
  /* 一份文书从桌上飞进墙上事件簿里它那枚标识：文书层临时从桌面平面里提到立体场景里，文书才能真的离开桌面、立起来贴到墙上。 */
  /* 桌上的文书一起立起来,跟着镜头到墙前(见 paper-lift.js) */
  function d2ToWorld() { if (fileLayer.parentNode === d2PlaneEl) { d2FlyHome = fileLayer.nextSibling; d2WorldEl.appendChild(fileLayer); fileLayer.classList.add('fly3d'); } }
  function d2Lift(ids) {
    const els = ids.map(id => fileEls[id]).filter(Boolean);
    if (!els.length) return MP_LIFT.lift([]);
    d2ToWorld(); sfx('riffle');
    return MP_LIFT.lift(els);
  }
  function d2FlyToWall(id, spare, release, loose) {
    const el = fileEls[id], d = DOCS.find(x => x.id === id), EB = window.EventBook, wall = $('d2Wall'), host = $('d2BoardBd');
    if (!el || !d || !wall || !host) return;
    d2ToWorld();
    const head = d.headKey != null ? d.headKey : String((d.title && d.title.zh) || '').replace(/<\/?em>/g, '');
    let c = EB.wallChip(head, loose);
    if (c) { const k = spare.indexOf(c.el); if (k !== -1) spare.splice(k, 1); }
    else if (isRestore() && VOL.restore && (c = EB.wallChip(VOL.restore.title))) { const k = spare.indexOf(c.el); if (k !== -1) spare.splice(k, 1); }   // 补信用的账目:簿里没有它自己的标识,跟着进那封信的格子
    else if (spare.length) c = EB.wallChip(spare.shift());
    let hx = host.clientWidth / 2, hy = host.clientHeight / 2, size = 30;
    if (c) { hx = c.x; hy = c.y; size = c.size; }
    MP_LIFT.toCell(el, MP_LIFT.cellOf(wall, host, hx, hy, size), 800); sfx('paper');
    const nth = (d2Fin && d2Fin.ids) ? Math.max(0, d2Fin.ids.indexOf(id)) : 0;
    setTimeout(() => { if (c) release(c.el); sfx('pin', nth, -.2); }, 740);
  }
  function d2FlyEnd(keep) {                                                    // 收拾：飞行动画撤掉，文书层放回桌面平面。keep=还停在墙前的那几份留着(紧接着归档那一飞)
    let left = 0;
    Object.keys(fileEls).forEach(id => { const el = fileEls[id]; if (!el || !el._fly) return;
      if (keep && el._hover) { left++; return; }
      MP_LIFT.drop(el); });
    if (left) return;
    if (d2PlaneEl && fileLayer.parentNode === d2WorldEl) {
      fileLayer.classList.remove('fly3d');
      if (d2FlyHome && d2FlyHome.parentNode === d2PlaneEl) d2PlaneEl.insertBefore(fileLayer, d2FlyHome); else d2PlaneEl.appendChild(fileLayer);
    }
    d2FlyHome = null;
  }
  function showMapCheck() { var b = $('mapCheckBtn'); if (b) b.classList.add('show'); }
  function hideMapCheck() { var b = $('mapCheckBtn'); if (b) b.classList.remove('show'); }

  /* 统一模型·棋盘格单击（state.selected＝当前活动文书，可来自暂存或棋格）：
     — 无选中 + 已填格 → 选中该格文书（预览+高亮，等待移动/交换目标）
     — 选中来自暂存：空格→落入；已填→暂存件与格内件原地互换
     — 选中来自棋格：空格→移动；已填→两格交换
     — 点选中文书所在格 → 取消选中 */
  function onCellClick(nodeId) {
    if (state.phase === 'closed' || state.phase === 'done') return;
    if (isMap() && !mapReady) return;   // 手卷未全开：禁止放置
    if (justStroked) return;
    if (D2 || isBook()) return;              // desk2：没有棋盘格（标签走 rackClick）；册子版地图卷只有拖
    state.peek = null;                  // 先清纯查看；若本次是「选中已填格」会在下方重新置上
    const filled = state.cellFill[nodeId];
    const sel = state.selected;
    if (!sel) {                                            // 无选中：点空格＝武装为落点（双向：空格也能作起始）；点已填格＝选中它，或若已武装空格则移入
      if (!filled) {                                        // 空格·无选中 → 武装为「待落入」落点：再点一份文件即落入；再点同格＝取消
        if (state.locked[nodeId]) return;
        state.selEmptyCell = (state.selEmptyCell === nodeId) ? null : nodeId;
        sfx(state.selEmptyCell ? 'pickup' : 'lift'); render(); return;
      }
      if (state.selEmptyCell != null && state.selEmptyCell !== nodeId && !state.locked[nodeId]) {   // 已武装空格 + 点另一已填格 → 把该格文件移入空格
        const t = state.selEmptyCell; state.selEmptyCell = null;
        moveCellToCell(nodeId, t); return;
      }
      if (state.locked[nodeId]) { toast(MP.t('toast.alreadyOk')); emitTut('lockedclick', { nodeId: nodeId }); return; }   // 新手引导：点已验证正确的格 → 气泡「无需更换」
      state.selEmptyCell = null;                            // 选中一份已填格文件前，先清掉可能武装的空格
      state.selected = filled; state.peek = filled;         // 点含文件的格＝直接在阅读区展开纯查看（无需再点阅读区）
      sfx('pickup'); render(); return;
    }
    state.selEmptyCell = null;                              // 已有活动文书：走落入/交换流，清掉空格选中
    if (filled === sel) { state.selected = null; sfx('lift'); render(); return; }   // 点自己所在格＝取消
    if (state.locked[nodeId]) { toast(MP.t('toast.alreadyOk')); emitTut('lockedclick', { nodeId: nodeId }); return; }   // 新手引导：拿着文书点已验证正确的格 → 「无需更换」
    if (state.loc[sel] === 'pile') {                       // 选中来自暂存
      if (!filled) archiveToCell(sel, nodeId);            // 空格→落入
      else swapPileWithCell(sel, nodeId);                 // 已填→暂存件与格内件原地互换
    } else {                                               // 选中来自棋格
      const from = state.cellOf[sel];
      state.selected = null;                               // 先清选中，避免 swap 内 render 残留高亮
      if (state.locked[from]) { render(); return; }
      if (!filled) moveCellToCell(from, nodeId);          // 空格→移动
      else swapTwoCells(from, nodeId);                    // 已填→交换
    }
  }


  /* ===========================================================
     6　一笔画（深蓝麻绳拖拽连线）
     =========================================================== */
  const ropeCore = $('ropeCore'), ropeTwist = $('ropeTwist'), ropeShadow = $('ropeShadow'), ropeLive = $('ropeLive');

  function boardLocal(e) {
    const r = boardWrap.getBoundingClientRect();
    const sc = r.width / BOARD.size;
    return { x: (e.clientX - r.left) / sc, y: (e.clientY - r.top) / sc };
  }
  function pathD(ids) {
    if (!ids.length) return '';
    return 'M' + ids.map(id => { const n = nodeById(id); return n.x + ' ' + n.y; }).join(' L');
  }
  function drawRope() {
    const d = pathD(state.visited);
    ropeCore.setAttribute('d', d); ropeTwist.setAttribute('d', d); ropeShadow.setAttribute('d', d);
  }
  let strokePending = null, justStroked = false;
  function onStrokeStart(e, nodeId) {
    if (state.phase !== 'stroke') return;   // 非起笔阶段 → 交给 click（选中/取回/互换）
    if (nodeId !== startNode.id) return;    // 仅起始格起笔；其余格 pointerdown 不拦截
    // 起始格：先挂起，移动越阈值才真正起笔；纯点击视为选中
    strokePending = { node: nodeId, x: e.clientX, y: e.clientY, pid: e.pointerId, target: e.currentTarget };
    window.addEventListener('pointermove', onStrokePending);
    window.addEventListener('pointerup', onStrokePendingUp);
  }
  function onStrokePending(e) {
    if (!strokePending) return;
    if (Math.hypot(e.clientX - strokePending.x, e.clientY - strokePending.y) < 7) return;
    const sp = strokePending; strokePending = null;
    window.removeEventListener('pointermove', onStrokePending);
    window.removeEventListener('pointerup', onStrokePendingUp);
    try { sp.target.setPointerCapture(sp.pid); } catch (err) {}
    state.stroking = true;
    hideTip();   // 起笔即收起任何已浮出的必达格气泡
    state.visited = [sp.node];
    ropeLive.setAttribute('d', '');
    drawRope(); renderNodes();
    emitTut('strokebegin', { node: sp.node });   // 新手引导：长按起笔成功
    window.addEventListener('pointermove', onStrokeMove);
    window.addEventListener('pointerup', onStrokeEnd);
    window.addEventListener('pointercancel', onStrokeEnd);
    onStrokeMove(e);
  }
  function onStrokePendingUp() {
    strokePending = null;
    window.removeEventListener('pointermove', onStrokePending);
    window.removeEventListener('pointerup', onStrokePendingUp);
  }
  /* 拒绝红闪（与开场同一支）：同一格连续蹭不重复触发，抬笔/重画清账 */
  var strokeRefused = null;
  function strokeRefuse(id) {
    const el = nodeEls[id];
    if (!el || strokeRefused === id) return;
    strokeRefused = id;
    el.classList.remove('no'); void el.offsetWidth; el.classList.add('no');
    sfx('miss');
    clearTimeout(el._noT);
    el._noT = setTimeout(() => { el.classList.remove('no'); if (strokeRefused === id) strokeRefused = null; }, 480);
  }
  function clearStrokeRefuse() {
    strokeRefused = null;
    NODES.forEach(n => { const el = nodeEls[n.id]; if (el) el.classList.remove('no'); });
  }
  function onStrokeMove(e) {
    if (!state.stroking) return;
    const p = boardLocal(e);
    // 皮筋（拖拽中的虚线）不得出棋盘：将光标点钐在盘面边界内
    const cx = Math.max(0, Math.min(BOARD.size, p.x));
    const cy = Math.max(0, Math.min(BOARD.size, p.y));
    if (cx !== p.x || cy !== p.y) sfx('taut');       // 30 抵到棋盘边界：绳被拉到尽头（已节流）
    p.x = cx; p.y = cy;
    const last = nodeById(state.visited[state.visited.length - 1]);
    ropeLive.setAttribute('d', 'M' + last.x + ' ' + last.y + ' L' + p.x + ' ' + p.y);
    // 落在某格内 → 仅当与上一格正交相邻（不跳格）；终点格只能最后一步进入
    var hoverId = null, entered = false;
    for (const n of NODES) {
      const inside = Math.abs(p.x - n.x) <= CELL.w / 2 && Math.abs(p.y - n.y) <= CELL.h / 2;
      if (!inside) continue;
      hoverId = n.id;
      // 闭环卷(起=终)：走满全部格后、踏回起点＝收口（绕过「已访/序号」拦截）
      if (startNode.id === endNode.id && n.id === startNode.id
          && state.visited.length === NODES.length && adjacent(last, n)) {
        state.visited.push(n.id); entered = true; strokeRefused = null;
        sfx('knot', state.visited.length - 1, NODES.length);
        drawRope(); renderNodes();
        break;
      }
      if (state.visited.includes(n.id)) break;
      if (!adjacent(last, n)) break;
      // 必达格须按 order 升序经过；终点必达只能在最后一步进入
      if (n.kind === 'archive') {
        if (n.order !== nextArchiveOrder()) break;
        if (n.id === endNode.id && state.visited.length < NODES.length - 1) break;
      }
      state.visited.push(n.id); entered = true;
      strokeRefused = null;
      sfx('knot', state.visited.length - 1, NODES.length);   // 29 绳结过格：音高随已走格数微升
      drawRope(); renderNodes();
      emitTut('strokestep', { id: n.id, count: state.visited.length });   // 新手引导：一笔画滑入下一格
      break;
    }
    // 蹭到进不去的格（不相邻 / 回头 / 序号未到 / 终点提前）→ 那格红一下
    if (hoverId && !entered && hoverId !== last.id) strokeRefuse(hoverId);
    const lastNow = state.visited[state.visited.length - 1];
    const _needLen = startNode.id === endNode.id ? NODES.length + 1 : NODES.length;   // 闭环：首尾同格，多收一步踏回
    if (state.visited.length === _needLen && lastNow === endNode.id) {
      ropeLive.setAttribute('d', '');
      finishStroke();
    }
  }
  function onStrokeEnd() {
    window.removeEventListener('pointermove', onStrokeMove);
    window.removeEventListener('pointerup', onStrokeEnd);
    window.removeEventListener('pointercancel', onStrokeEnd);
    justStroked = true; setTimeout(() => justStroked = false, 90);
    clearStrokeRefuse();
    if (!state.stroking) return;
    state.stroking = false;
    const done = state.visited.length === (startNode.id === endNode.id ? NODES.length + 1 : NODES.length) && state.visited[state.visited.length - 1] === endNode.id;
    if (!done) {
      // 断笔 / 未达终点：复位重来
      ropeLive.setAttribute('d', '');
      state.visited = [];
      drawRope(); renderNodes();
      toast(MP.t('toast.strokeUnfinished'));
      emitTut('strokecancel');   // 新手引导：中途松手 → 回到起笔那步
    }
  }

  /* ===========================================================
     7　完成：逐格点亮 → 打包 → 盖戳 → 小结
     =========================================================== */
  function finishStroke() {
    state.stroking = false;
    sfx('knot', NODES.length, NODES.length, true);   // 收笔：最后一格的绳结拉紧版（与开场同一支）
    const results = ARCHIVE_NODES.map(n => ({ n, ok: cellOK(n.id) }));
    if (results.every(r => r.ok)) { sealAndPack(); return; }
    // 验证不符：只把错误格标红(可取回改正)；正确格【不再锁定】，同样可取回。清线重来
    state.badCells = {};
    results.forEach(r => { if (!r.ok) state.badCells[r.n.id] = true; });
    state.visited = [];
    ropeLive.setAttribute('d', ''); drawRope();
    render();   // ① 用 render（含 relayout）让错格上的文书获得 .badfile 标红
    Object.keys(state.badCells).forEach(id => { [nodeEls[id], fileEls[state.cellFill[id]]].forEach(x => { if (x) { x.classList.remove('badflash'); void x.offsetWidth; x.classList.add('badflash'); setTimeout(() => { if (x) x.classList.remove('badflash'); }, 680); } }); });   // ② 错格 + 其文件一起红闪两下（①）
    sfx('wrong');                                    // 验证不符：两声不谐
    // 棋盘顶部呓语(toast「XX放错了……」)已按要求删除：验证出错只保留棋盘底部的 #hintBoard 呓语
    updateHint();
    emitTut('strokewrong', { bad: Object.keys(state.badCells) });   // 新手引导：走完但摆放不符 → 气泡给出错误提示
  }

  /* 地图模式胜利：5 站齐 → 路线贯通描出 → 复用封缄/完成 */
  function onMapComplete() {
    if (state.phase === 'done') return;
    state.phase = 'done';                      // 锁定，避免收尾期间再点击
    try { if (window.SFX && SFX.whistle) SFX.whistle(); } catch (e) {}
    MAP_POINTS.forEach((n, i) => setTimeout(() => { try { if (window.SFX && SFX.ting) SFX.ting(i, MAP_POINTS.length, 0); } catch (e) {} }, i * 260));
    toast(MP.t('toast.stationsOk'));
    sweepRoute();                // 贯通光扫：一道亮光沿全线跑一次，把“通车”坐实
    setTimeout(mapSeal, 1350);   // ① 缩短通车↔卷起停留（等光扫跑完）
  }

  /* 全线贯通后的光扫：沿全路径走一道短亮段，跑完自删 */
  function sweepRoute() {
    const stage = $('mapStage'); if (!stage || !VOL.board || !VOL.board.map) return;
    const svg = stage.querySelector('.route-svg'); if (!svg || MAP_POINTS.length < 2) return;
    const NS = 'http://www.w3.org/2000/svg', W = VOL.board.map.w, H = VOL.board.map.h;
    const d = 'M' + MAP_POINTS.map(n => (n.mx / 100 * W).toFixed(1) + ' ' + (n.my / 100 * H).toFixed(1)).join(' L');
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('class', 'route-sweep'); p.setAttribute('d', d);
    svg.appendChild(p);
    try {
      const len = p.getTotalLength(), seg = Math.max(70, len * 0.16);
      p.style.strokeDasharray = seg + ' ' + (len + seg);
      p.style.strokeDashoffset = seg;
      p.getBoundingClientRect();
      p.style.transition = 'stroke-dashoffset 1.1s cubic-bezier(.4,0,.5,1)';
      p.style.strokeDashoffset = (-len).toFixed(1);
    } catch (e) {}
    setTimeout(() => p.remove(), 1400);
  }

  /* ④ 地图模式封缄：盖章 → 卷轴自动卷起 → 登记完成 + 独白 + 下一卷（无结算面板） */
  function mapSeal() {
    state.phase = 'done';
    hideTip();
    $('stamp').classList.add('in');
    setTimeout(() => $('wax').classList.add('in'), 150);
    setTimeout(() => $('stamp').classList.add('off'), 1000);   // 卷二不再用火漆落印的一记，声音跟着卷轴卷起走
    if (!mapFiles()) setTimeout(rollUpMap, 1250);       // 盖章毕 → 卷轴自动卷起（① 缩短停留）;整张地图要飞进事件簿的卷不卷起,摊着等它飞
    setTimeout(() => { if (mb && mb.layer) mb.layer.classList.add('gone'); }, 2300);   // 册子与裁信刀随地图一起收走（接下来要抬头看墙）
    setTimeout(mapProceed, 2900);
  }
  function rollUpMap() {
    const roll = $('mapRoll'); if (roll) roll.classList.remove('parked');
    const h = $('mapScrollHint'); if (h) h.classList.add('gone');
    boardWrap.classList.remove('unrolled');        // 站点标记随卷起淡出
    boardWrap.classList.add('rolling-up');         // 站点上的文书也一并淡出，不再露在卷轴外
    canvas.classList.add('map-rollup');
    const s = mapCurX, t0 = performance.now(), dur = 1200;   // ② 放缓卷起滚动速度
    let sfxAt = s;                                           // 卷起的摩擦声：与手拖同一支，每滑过 46 单位一声
    (function step(ts) { const k = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      const x = s + (MAP_XMAX - s) * e;
      if (Math.abs(x - sfxAt) > 46) { sfxAt = x; sfx('drag'); }
      setMapScroll(x); if (k < 1) requestAnimationFrame(step); })(performance.now());
    setTimeout(() => setMapScroll(MAP_XMAX), dur + 120);
  }
  /* 封缄交接：不再弹小结字条。直接滑出案卷总览 → 本卷字迹由灰转实色；
     玩家点总览以外任处 → 卷宗收回上方 → 接卷末过渡。 */
  function sealHandoff(archIdx, cont, skipFresh) {
    archiveCurrentVolume(archIdx);                 // 登记完成（总览/事件簿据此判断可读）
    if (VOL && VOL.trial && VOL.trial.skipSeal) { cont(); return; }   // 纯对话/质证卷：无归档内容，直接续接下一卷
    // 七格复原卷(restore)：复原件已 deliver 入簿，照常滑出事件簿让玩家看到它入簿（只是无网格封缄动画）；dismiss→cont。
    // 先卸掉复原UI(.rs-root)+清 restore-mode，否则复原布局会把事件簿 dock 顶出视口(y 为负)。
    if (VOL && VOL.restore) {
      try { if (window.MP_RESTORE && MP_RESTORE.unmount) MP_RESTORE.unmount(); } catch (e) {}
      boardWrap.classList.remove('restore-mode');
      if (D2) { restReset(); deliverRestoreDoc(); }   // 新桌面：卸掉右栏信纸；复原件在此入簿（速通也走这里；重复入簿会被事件簿按 head 去重）
    }
    if (D2 && window.EventBook && window.EventBook.onWall && window.EventBook.onWall()) { d2WallReveal(archIdx, cont); return; }   // 标准卷：事件簿在墙上——抬头，文书飞进去
    if (mapFiles()) { mapWallFile(archIdx, cont); return; }                       // 地图卷:整张摆好的地图飞进墙上的事件簿(一件,不是几页散件)
    if (!D2 && DESK2_ON && isMap() && window.EventBook && !rereadActive) { wallSettle(archIdx, cont); return; }   // 地图卷：同样抬头看墙，本卷新件长出来
    if (window.EventBook) {   // 全宗(含宗一)：封缄后滑出「事件簿」(表格)而非旧案卷总览；点夹外→续接 cont
      window.EventBook.open(cont, { case: window.MP_ACTIVE_CASE, vol: archIdx });   // 传入刚封缄的卷 → 该卷新文书逐份长出来
      return;
    }
    if (!window.DossierDock) { cont(); return; }
    DossierDock.after(cont);
    DossierDock.open(archIdx);
    if (!skipFresh) DossierDock.fresh(archIdx);    // 重阅时跳过「由虚变实」上色，总览直接实色（首次封缄才做上色）
  }

  function mapProceed() {
    if (rereadActive) { showRereadComplete(); return; }          // 重阅地图卷(卷二/卷三)通关 → 照播该卷结局 → 回总览（与网格卷 showComplete 对齐；否则 rereadActive 不清→重阅入口永久消失）
    const inter = VOL.interlude;
    const archIdx = state.vol;
    sealHandoff(archIdx, () => proceedAfterSeal(archIdx, inter, 260));
  }

  /* 成功：逐格点亮 → 折叠打包 → 盖戳 → 小结 */
  function sealAndPack() {
    state.phase = 'done';
    hideTip();
    renderOrderNumbers();   // phase 已转 done → 立即清掉序号，避免打包折叠时浮在 wrap 之上（orderLayer 在 boardWrap 之外，无法被 wrap 遮住）
    updateHint();
    emitTut('seal');
    // 逐格点亮（沿路径；地图模式按站序点亮）
    if (isMap()) MAP_POINTS.forEach((n, i) => setTimeout(() => { if (nodeEls[n.id]) nodeEls[n.id].classList.add('lit'); }, i * 90));
    else if (D2) { render(); ARCHIVE_NODES.forEach((n, i) => setTimeout(() => { if (nodeEls[n.id]) nodeEls[n.id].classList.add('lit'); sfx('ting', i, ARCHIVE_NODES.length, 0); }, 200 + i * 220)); }   // desk2：夹子按序号逐只点亮（批量确认的那一下）
    else state.visited.forEach((id, i) => setTimeout(() => nodeEls[id].classList.add('lit'), i * 70));
    const litDone = (isMap() ? MAP_POINTS.length * 90 : (D2 ? 200 + ARCHIVE_NODES.length * 220 + 500 : state.visited.length * 70)) + 320;
    // 四角向中间折叠 + 收拢格子（含归档文书一并隐入）
    setTimeout(() => {
      boardWrap.classList.add('packing', 'wrapped');   // 四角向心折回小包裹
      fileLayer.classList.add('packing');
    }, litDone);
    // 盖戳封缄：盖印→停留→蜡封从小到大压出→到位后印章抬起离开
    setTimeout(() => $('stamp').classList.add('in'), litDone + 760);
    setTimeout(() => $('wax').classList.add('in'), litDone + 900);   // 印章盖下时蜡封即开始缓慢扩大
    setTimeout(() => sfx('waxSeal'), litDone + 900);                 // 34 火漆落印：本卷的终止符
    setTimeout(() => $('stamp').classList.add('off'), litDone + 2150);
    // 清单浮出 + 桌面重置（未抽取样）。归档改为「清单页本体飞向角标」，于按钮点击后发生。
    setTimeout(() => { resetDesk(); showComplete(); }, litDone + 3200);
  }

  /* 桌面重置：回到「文件尚未抽取」的初始样子 */
  function resetDesk() {
    state.phase = 'closed';
    state.pileOrder = [];
    state.reading = [null, null];
    state.loc = {}; DOCS.forEach(d => state.loc[d.id] = 'bundle');
    state.cellOf = {}; state.cellFill = {};
    state.selected = null; state.selPile = null; state.selRead = null; state.selCell = null; state.peek = null;
    state.locked = {}; state.badCells = {};
    state.visited = []; state.stroking = false;
    state.desk = {}; deskZ = 10; state.stage = 'tag'; state.doubtOf = {}; state.off = {}; state.cap = {}; state.filed = {}; state.dock = []; state.labAt = {}; state.labZ = {}; state.tube = { at: [null, null, null], next: 0 }; tubeClear(); gate1Reset(); gate2Reset(); restReset();
    $('bundleWrap').classList.remove('opened');
    [ropeCore, ropeTwist, ropeShadow, ropeLive].forEach(p => p.setAttribute('d', ''));
    boardWrap.classList.remove('packing');   // 保留 wrapped：回到开场小包裹
    fileLayer.classList.remove('packing');
    // 蜡封 / 印章不在此清除：让盖好的封印随小包裹一直留存到「结算完毕·进入过场」时才褪去（见 showComplete 的过场回调）
    NODES.forEach(n => { if (nodeEls[n.id]) nodeEls[n.id].classList.remove('armed', 'visited', 'lit', 'filled', 'valid', 'bad', 'sel', 'tip'); });
    render();
  }

  /* 重玩（仅卷一「重试引导」）：记住重玩前所在关，重玩通关后原路返回，不触发换卷/结局。 */
  const TUT_SEEN_KEY = 'missplaced_tutorial_v1_seen';           // 新手引导「已看过」标记（与 tutorial-vol1.js 同键）
  let replayMode = false, replayReturnVol = null;
  function retryTutorial() {
    if (replayMode || rereadActive || !completedSet.has(0)) return;   // 重阅进行中不接受重试引导（双向互斥）
    replayReturnVol = state.vol;                                 // 记住重玩前所在关
    replayMode = true;
    cancelCine();                                               // ★ 若正处结算过场(对谈/眼神幕)：先撤幕并作废其回调，避免过场残留、或收幕回调误换到下一卷
    // ★ 关键：卷一封缄后总览是「弹出」态，关闭总览会触发 after 续接回调＝播结算过场。
    //   重试引导要跳过结算，故先清掉该续接回调，再关总览，否则关闭即触发过场。
    if (window.DossierDock && DossierDock.after) DossierDock.after(null);
    try { localStorage.removeItem(TUT_SEEN_KEY); } catch (e) {}  // 重新武装新手引导
    if (window.DossierDock && DossierDock.isOpen && DossierDock.isOpen()) DossierDock.close();
    const bo = $('blackout');
    if (bo) bo.classList.add('show');
    setTimeout(() => { loadVolume(0); if (bo) setTimeout(() => bo.classList.remove('show'), 300); }, 440);
  }

  /* ===== 重阅（单卷·自包含·含结局）：从案卷总览进入已通关卷 → 正确文书预置、可直接起笔；
     通关后照播【该卷】结局眼神/独白过场 → 回到案卷总览。不改进度、不跳下一卷、不触发 mirror 终局。
     与「重试引导」(replayMode) 的区别：重试引导跳过结局；重阅含结局。 */
  const REREAD_KEY = 'missplaced_s' + SL + CASE_NS + '_reread_v1';        // 起始→预置：{vol,returnVol}
  const REREAD_RET_KEY = 'missplaced_s' + SL + CASE_NS + '_rereadret_v1'; // 沙盘通关→归档补播结局→回总览：{returnVol}
  const SBRET_KEY = 'missplaced_s' + SL + CASE_NS + '_sbreturn_v1';       // 重阅以往卷后回到「已通关卷四(沙盘)」：告知沙盘页重建完成结算态(而非空盘)
  let rereadActive = false, rereadReturnVol = null;
  let rereadSettling = false;   // Case A（重阅前沿卷→转正常推进）结算总览弹出期间为真：此时 rereadActive 已清，但仍属「重阅流程」，据此抑制该总览里的重阅入口
  let rereadPendingAfter = null;   // Case B：从「结算总览」发起重阅时，暂存该总览待播的「当前卷过场→下一卷」续接，重阅完回到当前卷再挂回去
  function peekReread() { try { const r = localStorage.getItem(REREAD_KEY); return r ? JSON.parse(r) : null; } catch (e) { return null; } }
  function takeReread() { try { const r = localStorage.getItem(REREAD_KEY); if (r) { localStorage.removeItem(REREAD_KEY); return JSON.parse(r); } } catch (e) {} return null; }
  function rereadStart(vol) {
    if (rereadActive || replayMode || !completedSet.has(vol)) return;   // 重玩(重试引导)进行中不接受重阅（双向互斥）
    try { localStorage.setItem(REREAD_KEY, JSON.stringify({ vol: vol, returnVol: state.vol })); } catch (e) {}
    cancelCine();                                              // 若正处结算过场：撤幕并作废其回调
    // 重阅=回看「detour」：若从「结算总览」发起(总览挂着待播的「当前卷过场→下一卷」)，先存下来，
    // 重阅完回到当前卷后重新挂回去 → 玩家点总览外即播当前卷过场、再续下一卷(不吞过场)。普通总览无待播则为 null。
    rereadPendingAfter = (window.DossierDock && DossierDock.peekAfter) ? DossierDock.peekAfter() : null;
    if (window.DossierDock && DossierDock.after) DossierDock.after(null);   // 清掉总览关闭后的续接（否则关闭即触发结算）
    if (window.DossierDock && DossierDock.isOpen && DossierDock.isOpen()) DossierDock.close();
    const bo = $('blackout'); if (bo) bo.classList.add('show');
    setTimeout(() => {
      if (vol === window.MP_SANDBOX_VOL) { try { localStorage.setItem(CURV_KEY, String(window.MP_SANDBOX_VOL)); } catch (e) {} __mpNav('sandbox', 'sandbox.html'); }   // 卷四→沙盘页（跨页，flag 由 localStorage 携带）
      else { loadVolume(vol); if (bo) setTimeout(() => bo.classList.remove('show'), 300); }
    }, 440);
  }
  /* 把本卷所有正确文书直接填入正确格，转「可起笔」态（网格/地图通用） */
  function presolveForReread() {
    state.pileOrder = []; state.reading = [null, null];
    state.loc = {}; state.cellOf = {}; state.cellFill = {};
    state.selected = state.selPile = state.selRead = state.selCell = null; state.peek = null; state.selEmptyCell = null;
    state.locked = {}; state.badCells = {};
    state.visited = []; state.stroking = false;
    ARCHIVE_NODES.forEach(n => {
      const docId = isMap() ? n.doc : (DOCS.find(d => CORRECT[d.id] === n.entry) || {}).id;
      if (docId) { state.cellFill[n.id] = docId; state.cellOf[docId] = n.id; state.loc[docId] = 'cell'; }
    });
    if (D2) {   // desk2：文书不离桌，只记标签；无一笔画可「起笔」→ 留最后一张标签没挂，玩家读完把它挂上即读毕（否则配对门一进卷就自动过了）
      DOCS.forEach(d => { state.loc[d.id] = 'pile'; state.pileOrder.push(d.id); });
      const ln = ARCHIVE_NODES[ARCHIVE_NODES.length - 1], lid = ln && state.cellFill[ln.id];
      if (lid) { delete state.cellFill[ln.id]; delete state.cellOf[lid]; }
      state.phase = 'spread'; state.stage = 'tag'; state.doubtOf = {}; state.off = {}; state.filed = {};
      state.tube = { at: [null, null, null], next: state.pileOrder.length };          // 重阅：全部已送达
      state.dock = DOCS.map(d => d.id);
      state.cap = {}; DOCS.forEach(d => { if (d.id !== lid) state.cap[d.id] = true; });   // 都收在壳里，只把还差标签的那份摊开
      state.desk = {}; deskZ = 10; deskFillHomes();
      return;
    }
    DOCS.forEach(d => { if (state.loc[d.id] !== 'cell') { state.loc[d.id] = 'pile'; state.pileOrder.push(d.id); } });   // 干扰件（若有）留暂存
    state.phase = 'stroke';
  }
  /* 重阅通关：照播该卷结局过场，播完回总览（网格/地图，在归档页原地完成） */
  function showRereadComplete() {
    const archIdx = state.vol;
    const inter = VOL.interlude;
    // 若重阅的正是「玩家最前进度」那一卷（= 发起重阅时所在卷），则不回原处，按正常通关往下推进
    // （下一卷 / 全通关→终局）——避免回到原进度后还要把过场再看一遍。否则（重阅更早的卷）播完回原进度。
    if (rereadReturnVol == null || archIdx === rereadReturnVol) {
      rereadActive = false; rereadReturnVol = null;                 // 转为正常通关推进
      rereadSettling = true;                                        // 本次结算总览仍属「重阅流程」→ 不显示重阅入口
      sealHandoff(archIdx, () => {
        rereadSettling = false;                                     // 玩家翻过结算总览、开始往下推进 → 复位
        const allDone = completedSet.size >= VOLUMES.length;
        let ni = -1; if (!allDone) { for (let i = 0; i < VOLUMES.length; i++) if (i !== archIdx && !completedSet.has(i)) { ni = i; break; } }
        const loadNext = ni >= 0 ? () => showVolumeTitle(ni, () => loadVolume(ni)) : null;
        const outro = allDone ? ENDING : null;                       // 最前进度是末卷且全通关 → 直接进终局「我好像想起了……」
        if (inter && inter.talk) setTimeout(() => playTalk(inter, loadNext, outro, ni === window.MP_SANDBOX_VOL), 220);
        else if (inter) setTimeout(() => playInterlude(inter, loadNext, outro, ni === window.MP_SANDBOX_VOL), 220);
        else if (outro) setTimeout(() => runOutro(outro), 220);
        else if (loadNext) setTimeout(loadNext, 240);
      }, true);   // 重阅：总览直接实色，不做由虚变实
      return;
    }
    sealHandoff(archIdx, () => {
      // navAway=true：收尾不提前撤黑幕，黑场交由 finishReread 全程掌管 → 重阅结束时原进度在黑场下加载完成再渐显，不硬切(⑪)
      if (inter && inter.talk) setTimeout(() => playTalk(inter, finishReread, null, true), 220);
      else if (inter) setTimeout(() => playInterlude(inter, finishReread, null, true), 220);
      else setTimeout(finishReread, 240);
    }, true);   // 重阅：总览直接实色，不做由虚变实
  }
  /* 跨页重阅回到「已通关卷」的结算总览后，重建该卷的「点总览外→本卷过场→下一卷/终局」续接
     （与 showRereadComplete 的 Case A 续接一致；pendAfter 随换页丢失时用它兜底，避免停在总览无法推进）。 */
  function buildSettlementCont(archIdx) {
    return () => {
      const vol = VOLUMES[archIdx]; const inter = vol && vol.interlude;
      const allDone = completedSet.size >= VOLUMES.length;
      let ni = -1; if (!allDone) { for (let i = 0; i < VOLUMES.length; i++) if (i !== archIdx && !completedSet.has(i)) { ni = i; break; } }
      const loadNext = ni >= 0 ? () => showVolumeTitle(ni, () => loadVolume(ni)) : null;
      const outro = allDone ? ENDING : null;
      if (inter && inter.talk) setTimeout(() => playTalk(inter, loadNext, outro, ni === window.MP_SANDBOX_VOL), 220);
      else if (inter) setTimeout(() => playInterlude(inter, loadNext, outro, ni === window.MP_SANDBOX_VOL), 220);
      else if (outro) setTimeout(() => runOutro(outro), 220);
      else if (loadNext) setTimeout(loadNext, 240);
    };
  }
  function finishReread() {
    rereadActive = false;
    let ret = rereadReturnVol; rereadReturnVol = null;
    const pendAfter = rereadPendingAfter; rereadPendingAfter = null;   // 取出点重阅时暂存的「当前卷过场→下一卷」续接
    // ④ 收尾落点 = 玩家「点重阅时所在的那一卷」(returnVol)——重阅=纯回看 detour，回看完原样回到你点重阅的那一刻。
    //    重阅按钮在案卷总览上，故返回时总览始终瞬开(见下方)；底板与续接按该卷是否已通关区分(completedSet.has(back))：
    //    已通关→补回封缄态 + 挂续接(收起总览→本卷过场→下一卷/终局)；半成品→还原其底板、总览只读无续接。
    let back = (ret != null && ret >= 0 && ret < VOLUMES.length) ? ret : -1;
    if (back < 0) { for (let i = 0; i < VOLUMES.length; i++) { if (!completedSet.has(i)) { back = i; break; } } }   // 异常兜底
    if (back < 0) back = 0;
    // 先瞬时全黑接管（与眼神幕黑场无缝），再撤掉眼神幕(cine)图层——否则重阅结局用的是 navAway 幕，
    // cine 会一直盖屏；回到网格卷(不换页)时 cine 黑幕不撤，导致「总览黑屏、点不动」(卷五全通关重阅即此) 。
    const bo = $('blackout'); if (bo) { bo.style.transition = 'none'; bo.classList.add('show'); void bo.offsetWidth; bo.style.transition = ''; }
    cancelCine();   // 撤除眼神幕图层，只留 bo 黑场归 finishReread 掌管
    setTimeout(() => {
      // 回到卷四(沙盘,跨页)：写返回信号 → 沙盘页 boot 据此重建「完成结算态」(复原棋盘+封缄+总览)，否则已通关卷四无半成品存档→空盘。
      if (back === window.MP_SANDBOX_VOL) { try { localStorage.setItem(SBRET_KEY, '1'); } catch (e) {} }
      loadVolume(back);   // back===3 → loadVolume 自会跳沙盘页(回到卷四最后局面)
      if (back !== window.MP_SANDBOX_VOL) restoreBgm(1100);   // 重阅过场(对谈/眼神,navAway)淡出的 BGM，回到同页网格卷时淡回；回沙盘(跨页)由沙盘页自己接管
      // 回到「已通关卷」的结算总览：loadVolume 把已通关卷底板重置成「未拆包」，这里补回封缄印记，
      // 使底板呈「已完成·封缄结算态」——与该卷真实通关结算时一致。判据用 completedSet.has(back)
      // 而非 pendAfter：跨页重阅(重阅卷四→回卷五)换页会丢掉内存里的 pendAfter，但该卷确已通关，底板仍应封缄。
      // （整段在黑场下施加，撤黑场时即为封好的样子，无盖戳/卷起动画闪现。）
      if (completedSet.has(back) && back !== window.MP_SANDBOX_VOL) {
        try {
          if (isMap()) {
            // 地图卷(卷二)：复现 rollUpMap 的卷起终态——卷轴卷到底、地图裁走、收起「向左拖」提示。
            const _roll = $('mapRoll'); if (_roll) _roll.classList.remove('parked');
            const _hint = $('mapScrollHint'); if (_hint) _hint.classList.add('gone');
            boardWrap.classList.remove('unrolled'); boardWrap.classList.add('rolling-up');
            canvas.classList.add('map-rollup');
            setMapScroll(MAP_XMAX);
          }
          const _wx = $('wax'); if (_wx) _wx.classList.add('in');
          const _st = $('stamp'); if (_st) { _st.classList.add('in'); _st.classList.add('off'); }
        } catch (e) {}
      }
      setTimeout(() => {
        // 回到当前卷：重阅按钮本在案卷总览上，故返回时总览须仍在屏幕中央——瞬开、不做弹出动效(它本就开着)。
        // 底板=玩家点重阅那一刻的桌面：
        //  · 已封缄/验证卷 → 上方已补回封缄态，并挂续接(收起总览→本卷过场→下一卷/终局)；
        //  · 半成品卷 → loadVolume 已还原半成品底板，总览只读无续接，收起即回到离开时那一步。
        if (window.DossierDock && back !== window.MP_SANDBOX_VOL) {
          DossierDock.after(completedSet.has(back) ? (pendAfter || buildSettlementCont(back)) : null);
          DossierDock.open(back, true);
        }
        if (bo) bo.classList.remove('show');   // 先在黑场下瞬开总览就位，再撤黑场 → 揭幕即见总览，无弹出动效
      }, 320);
    }, 440);
  }
  /* 过场(对谈/眼神)开幕淡出的归档 BGM，回到同页网格卷时淡回「设置音量×0.7」。
     跨页目标(沙盘/镜后终局)由新页自己的 BGM 接管，不调用此。 */
  function restoreBgm(dur) {
    var b = $('bgm'); if (!b) return;
    var tgt = (function () { var v; try { v = parseInt(localStorage.getItem('missplaced_volume'), 10); } catch (e) {} if (isNaN(v)) v = 20; return Math.max(0, Math.min(100, v)) / 100 * 0.7; })();
    try { if (b.paused) b.play(); } catch (e) {}
    var from = b.volume, t0 = performance.now();
    (function s() { var k = Math.min(1, (performance.now() - t0) / (dur || 1100)); try { b.volume = from + (tgt - from) * k; } catch (e) {} if (k < 1) requestAnimationFrame(s); })();
  }

  /* 调试跳转快捷键（F9/F10/数字 1–5）已整段移除：游戏只保留 Esc（暂停/关面板）。
     不再依赖 window.MPEnv.packaged 做禁用——按键根本不绑定，杜绝打包版里残留调试后门。
     开发期如需跳卷/重置引导，改用存档位 localStorage 直接种状态，或从案卷总览进入。 */

  /* 卷末续接(showComplete / mapProceed 共用):封缄后 → [宗末当卷回信] → [结案要略] → 下一卷/终局。
     给线人的信一律走卷内的 VOL.ask(见 askCompose);旧的卷末写字台/邮筒过场(VOL.letter + letter.js)已撤。 */
  function proceedAfterSeal(archIdx, inter, delay) {
    inter = null;   // 卷间的睁眼独白过场已取消(用户 2026-11-22):封缄后直接出卷名卡进下一卷。各卷 interlude 的文案留着没删,日后可挪进线人回信。
    const lastVol = archIdx === VOLUMES.length - 1;
    const allDone = completedSet.size >= VOLUMES.length && lastVol;   // 宗末(结案要略、终局)只在封缄最后一卷时出:存档里各卷都记作已完成、却是在中间某卷封缄(跳卷/重玩)时,不算宗末
    let ni = -1; if (!allDone) { for (let i = 0; i < VOLUMES.length; i++) if (i !== archIdx && !completedSet.has(i)) { ni = i; break; } if (ni < 0 && !lastVol) ni = archIdx + 1; }
    const navAway = ni === window.MP_SANDBOX_VOL;
    let loadNext = ni >= 0 ? (((window.MP_CASE || {}).seamless) ? () => {
      /* 从上一段接着走到这一段:这一段一律从头来。以前玩到一半留下的半成品(筒已上架、回信已贴)不沿用,寄过的信也重写——
         不然邮管响完回到桌前,筒是空的,回信早就贴在手记里了(用户 2026-12-21)。中途退出再进不走这里,照旧续上。 */
      if (ni in progress) { delete progress[ni]; saveProgressStore(); }
      try { const a = askSent(), k = a.indexOf(ni); if (k >= 0) { a.splice(k, 1); localStorage.setItem(ASK_SENT_KEY, JSON.stringify(a)); } } catch (e) {}
      try { const pr = VOLUMES[ni] && VOLUMES[ni].prelude, ref = pr && pr.paste ? (pr.pasteRef || 'c' + (window.MP_ACTIVE_CASE || 1) + 'm' + ni) : null;   // 上回贴进手记的那张回信也揭下来,这回要从筒里重新取
        if (ref) { const st = qbLoad(); let ch = false; Object.keys(st).forEach(k => { if (st[k] === ref) { delete st[k]; ch = true; } }); if (ch) qbSave(st); } } catch (e) {}
      loadVolume(ni);
    } : () => showVolumeTitle(ni, () => loadVolume(ni))) : null;   /* seamless(宗五):段与段之间不出卷名卡 */   // 跳到下一个未完成的卷:先黑场溶显卷数卷名
    let outro = allDone ? ENDING : null;                                               // 终局：眼部眩晕 → 镜后
    // 卷间疑点对照：本卷配了 doubts 且有下一卷 → 过场之后、下一卷之前，先把本卷文书的疑点对回文书（复用填空覆盖层）
    // 标准卷（desk2）已在卷内做过「疑点阶段」（同一批问句，VOL.doubts.slips），这道卷间对照不再重复；只有 slips、没有填空报告的卷也不出。
    if (loadNext && VOL && VOL.doubts && VOL.doubts.report && !(D2 && doubtSlips().length)) {
      const _lnD = loadNext;
      loadNext = () => playOutroCloze(VOL.doubts, _lnD);
    }
    // 宗末填空「结案要略」：本宗全通关 + 该宗配了 CASE_OUTRO → 末过场之后、进终局之前，先补全解答
    const _wp = window.MP_CASE && MP_CASE.windowPlay && !MP_CASE.windowPlay.draft && window.MP_WINPLAY && D2 ? MP_CASE.windowPlay : null;   // 这一宗有做好的几格戏
    if (allDone && window.CASE_OUTRO && !_wp) {                                         // 有几格戏的宗不再出结案要略:要略里的内容由几格戏的结论说出来
      const _endOutro = outro;                                                          // 真·终局(ENDING)
      loadNext = () => playOutroCloze(window.CASE_OUTRO, () => { if (_endOutro) runOutro(_endOutro); });
      outro = null;                                                                     // 让 runInter 走 loadNext(=填空)，不直接进终局
    }
    // 宗末「几格戏」:本宗全通关 + 该宗配了 windowPlay → 镜头转去左墙,在窗格里把这一案摆一遍,演完再接结案要略/终局
    if (allDone && _wp) {
      const _o = outro, _ln = loadNext;
      loadNext = () => playWindowPlay(MP_CASE.windowPlay, () => { if (_o) runOutro(_o); else if (_ln) _ln(); });
      outro = null;
    }
    const runInter = () => {
      if (inter && inter.talk) playTalk(inter, loadNext, outro, navAway);              // 对谈幕（庭长 × 莱昂）；ni===沙盘 → 保留黑幕避免归档页残影
      else if (inter) playInterlude(inter, loadNext, outro, navAway);                  // 眨眼过场同理：换页目标保留黑场
      else if (outro) runOutro(outro);
      else if (loadNext) loadNext();
    };
    let runFirst = runInter;
    const _ask = seizeWrap(VOL && VOL.ask, window.MP_ACTIVE_CASE || 1, archIdx, true);
    if (_ask && _ask.cloze && _ask.cloze.pool && loadNext && askSent().indexOf(archIdx) < 0) {   // 词条预置的信(cloze.pool,地图卷用):卷内没有写信那一步,封缄之后在这里写——词条摆在信纸下面,拖进空格
      const _lnA = loadNext; loadNext = () => playOutroCloze(_ask.cloze, _lnA);
    }
    if (_ask && !(VOL && VOL.trial)) {   /* 推演卷的信在开场里写、回信在下一段开场里到,不走这里 */
      if (askSent().indexOf(archIdx) < 0) askMarkSent(archIdx);   // 没经过写信(速通等)也登记,回信照到
      if ((_ask.replyNow || allDone) && !_ask.replyNext) { const _rf = runFirst; runFirst = () => askReplyShow(archIdx, _rf); }
    }
    setTimeout(runFirst, delay || 240);
  }

  /* 宗末填空「结案要略」：全屏覆盖层里挂 restore.js（data.pool 预置词条，无需读附件）→ 补全后淡出 → 续接终局。 */

  /* ===== 给线人的信(每卷一封·填词) =====
     VOL.ask = { cloze:{title,sub,report[],pool[],blanks{},sign,doneToast,checkLabel}, reply:{to,body,sign}, attaches:[{no,vol,head,text,cell}], replyNow? }
     流程:疑点贴对 → 写信(复用填空覆盖层,句子骨架固定、玩家填名词) → 寄出 → 文书才上墙。
     回信:下一卷开头落到桌上(便笺覆盖层);本宗最后一卷(或 replyNow)当卷就到——宗末的案情记录要用到回信内容。
     宗一卷一夹着一封线人的开场信(MP_CASES[1].informantIntro;2026-12-25 从宗二卷一挪来),写信、回信从宗二起。 */
  const ASK_NS = 'missplaced_s' + SL + CASE_NS;
  const ASK_SENT_KEY = ASK_NS + '_ask_sent_v1', ASK_PEND_KEY = ASK_NS + '_ask_pending_v1';
  const askSent = () => { try { return JSON.parse(localStorage.getItem(ASK_SENT_KEY) || '[]') || []; } catch (e) { return []; } };
  function askMarkSent(i) { try { const a = askSent(); if (a.indexOf(i) < 0) { a.push(i); localStorage.setItem(ASK_SENT_KEY, JSON.stringify(a)); } localStorage.setItem(ASK_PEND_KEY, String(i)); } catch (e) {}
    const z = seizeGet(), av = VOLUMES[i] && VOLUMES[i].ask; if (z && z.st === 'due' && av && av.cloze && av.reply) seizeSet({ st: 'asked', ref: 'c' + (window.MP_ACTIVE_CASE || 1) + 'v' + i }); }
  function askPending() { try { const v = localStorage.getItem(ASK_PEND_KEY); return (v == null || v === '') ? -1 : +v; } catch (e) { return -1; } }
  function askClearPending() { try { localStorage.removeItem(ASK_PEND_KEY); } catch (e) {} }
  /* 线人的信＝每卷多出来的一份普通邮件(从宗二起):跟别的文书一样从邮管送到、一样拖上置物架、一样摊在桌上读。
     唯一不同:装它的筒颜色比别的稍深。它不归档、也不算无关文书——挂不上标签,送回无关文书时它留在架上;
     到写信那一步,这只筒打开,信写好就装回它里面。
     内容:宗内第一卷且本宗配了开场信 → 开场信;上一卷寄过信 → 那封回信(附件随即进事件簿);都没有 → 一张空白信纸。 */
  const ASK_DOC = '_ask';
  const keepDoc = id => id === ASK_DOC || id === REST_DOC;       // 不当弃置件送回的两只筒：线人的信；复原卷那封信
  /* 线人本从宗一就在(用户 2026-12-25:第一封来信挪到宗一卷一);宗一只有卷一那封开场信有筒,别的卷不收不发(askTubeOn)。 */
  const askOn = () => (window.MP_ACTIVE_CASE || 1) >= 2 || !!(((window.MP_CASES || {})[1] || {}).informantIntro);
  const askTubeOn = i => (window.MP_ACTIVE_CASE || 1) >= 2 || (i === 0 && !!(((window.MP_CASES || {})[1] || {}).informantIntro));
  const ASK_CUR_KEY = ASK_NS + '_ask_cur_v1';
  /* 跨宗的回信:上一宗某卷的信标了 replyNext(末卷寄的信,当卷不回),回信到这一宗卷一才送来。返回上一宗那一卷的序号,没有则 -1。 */
  const askPrevVols = () => (((window.MP_CASES || {})[(window.MP_ACTIVE_CASE || 1) - 1] || {}).volumes) || [];
  function askCarry() {
    const pc = (window.MP_ACTIVE_CASE || 1) - 1, vs = askPrevVols();
    let k = -1; vs.forEach((v, n) => { if (v && v.ask && v.ask.replyNext && v.ask.reply) k = n; });
    if (k < 0) return -1;
    let sent = []; try { sent = JSON.parse(localStorage.getItem('missplaced_s' + SL + (pc !== 1 ? '_c' + pc : '') + '_ask_sent_v1') || '[]') || []; } catch (e) {}
    return sent.indexOf(k) >= 0 ? k : -1;
  }
  const askSrc = src => { const AC = window.MP_ACTIVE_CASE || 1; return typeof src === 'number' ? seizeWrap(VOLUMES[src] && VOLUMES[src].ask, AC, src) : seizeWrap((askPrevVols()[+String(src).split(':')[1]] || {}).ask, AC - 1, +String(src).split(':')[1]); };
  /* 复原卷(桌面布局没变的特殊卷)只收不发:上一卷有回信在路上才挂线人那只筒,没有就不挂,不摆一张白纸。 */
  function askRestOn(i) {
    try { const c = JSON.parse(localStorage.getItem(ASK_CUR_KEY) || 'null'); if (c && c.vol === i) return typeof c.src === 'number'; } catch (e) {}
    const f = askPending(); return f >= 0 && f !== i && !((VOLUMES[f] || {}).ask || {}).replyNext;
  }
  function askMailFor(i) {                                   // 本卷那只筒里装的是什么(定下来就记住,中途退出再进还是它)
    let cur = null; try { cur = JSON.parse(localStorage.getItem(ASK_CUR_KEY) || 'null'); } catch (e) {}
    if (!cur || cur.vol !== i) {
      const C = (window.MP_CASES || {})[window.MP_ACTIVE_CASE || 1] || {};
      const from = askPending();
      cur = { vol: i, src: (C.informantIntro && i === 0 && !completedSet.has(0)) ? 'intro' : (from >= 0 && from !== i && !((VOLUMES[from] || {}).ask || {}).replyNext ? from : 'blank') };   // replyNext 的信本宗不回,留给下一宗卷一
      if (cur.src === 'blank' && i === 0) { const cv = askCarry(); if (cv >= 0) cur.src = 'carry:' + cv; }   // 上一宗末卷寄的信,回信跟到这一宗卷一
      if (cur.src === 'blank' && ((VOLUMES[i] || {}).ask || {}).mail) cur.src = 'mail';   // 这一卷线人主动来信(没有问在先):筒里装它,不装白纸(canon C24)
      try { localStorage.setItem(ASK_CUR_KEY, JSON.stringify(cur)); } catch (e) {}
      if (typeof cur.src === 'number' || /^carry:/.test(cur.src)) {                     // 回信到了:附件进事件簿,待回信清掉
        const a = askSrc(cur.src);
        ((a && a.attaches) || []).forEach(x => { try { if (window.EventBook && EventBook.deliver) EventBook.deliver(x); } catch (e) {} });
        askClearPending();
      }
    }
    if (cur.src === 'intro') return ((window.MP_CASES || {})[window.MP_ACTIVE_CASE || 1] || {}).informantIntro;
    if (cur.src === 'mail') return ((VOLUMES[i] || {}).ask || {}).mail;
    if (typeof cur.src === 'number' || /^carry:/.test(cur.src)) { const a = askSrc(cur.src); if (a && a.reply) { const en = askEncl(a); return en.length ? Object.assign({}, a.reply, { encl: en }) : a.reply; } }
    return { to: '', body: '（一张空白的信纸。）', sign: '', blank: true };
  }
  /* 随信的附页(用户 2026-12-11:信里说「随信附上」的东西要真的夹在信里):attaches 里标了 enc 的那几件。enc:true=用它的 text;enc:'…'=只附这一段。 */
  const askEncl = a => ((a && a.attaches) || []).filter(x => x.enc).map(x => x.enc === true ? String(x.text || '').replace(/^〔线人回信 · 附〕\n/, '') : String(x.enc));
  const enclHtml = t => '<div class="f-encl"><div class="f-encl-k">附</div>' + String(t).split('\n').filter(Boolean).map(l => '<p>' + l.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</p>').join('') + '</div>';
  function askDocFor(i) {
    const m = askMailFor(i) || {};
    const paras = String(MP.L(m.body) || '').split('\n').filter(Boolean).map(t => ({ zh: t, en: '' }));
    return { id: ASK_DOC, kind: 'letter', tag: { zh: '信', en: 'Ltr.' }, ck: 'LETTERA', title: { zh: '线人来信', en: '' }, cell: { zh: '', en: '' },
      cap: { zh: '', en: '' }, kicker: { zh: MP.L(m.to) || '', en: '' }, paras: paras, sign: { zh: MP.L(m.sign) || '', en: '' }, blankMail: !!m.blank, pic: m.pic || null, encl: m.encl || null };
  }
  /* 到写信/送回那一步时它还没被拖上架:直接算它已经上架、卷在筒里。 */
  function askEnsureDocked() {
    if (!D2 || !DOCS.some(d => d.id === ASK_DOC)) return;
    const k = state.tube.at.indexOf(ASK_DOC); if (k !== -1) state.tube.at[k] = null;
    const qi = state.pileOrder.indexOf(ASK_DOC);
    if (qi >= state.tube.next) { state.pileOrder.splice(qi, 1); state.pileOrder.splice(state.tube.next, 0, ASK_DOC); state.tube.next++; }
    if (state.dock.indexOf(ASK_DOC) === -1) { state.dock.push(ASK_DOC); state.loc[ASK_DOC] = 'pile'; state.desk[ASK_DOC] = tubeSpot(state.dock.length - 1); state.cap[ASK_DOC] = true; }
    rackFit();
  }
  /* 架上的筒比座多就补座。开头不送的那只(宗三卷一的线人筒,ask.noBlank)是写信时才造出来的,
     只看 state.dock 要等它落座之后才补,那一下筒就站在架子外头(用户 2026-12-17:「线人来信没有邮筒架放它」);
     所以筒一造出来(进了 capObj)就把座补上,让它有地方落。 */
  function rackFit() {
    if (!D2 || !X3 || !state.dock) return;
    if ((X3.seatN || 0) < RACK_N) X3.rackBuild(RACK_N);
  }
  /* 写信:疑点全贴对之后 → 文书上该问的词划出线来 → 右栏摊开信纸 → 点划线的词取到词条区、再点空格填进去 → 封好装进专用筒。 */
  let askCtl = null;                                     // 写信那一页开着时的调试把手(跳步:贴空/裁信)
  function askCompose(i, then) {
    if (!D2) { then(); return; }                            // 特殊卷(地图卷等)里线人本只读:不写信、不寄信
    if (D2 && askOn() && state.vol === i) {                 // 回信没贴进本子,不往下走(用户 2026-12-07):先贴,再写这一卷的信/封卷
      askEnsureDocked();
      if (qbPending()) {
        if (!state.cap[askId()]) deskToTop(askId());          // 回信可能被后上架的文书压在下面(第五份起和它同一个落点):要贴的时候翻到最上面
        render(); const say = () => judgeSay(MP.L({ zh: state.cap[askId()] ? '线人的回信还在那只深色的筒里。取出来，拖到本子上贴好，再往下做。' : '先把线人的回信拖到本子上贴好，再往下做。', en: '' }));
        say(); let n = 0;
        const tk = setInterval(() => { if (state.vol !== i) { clearInterval(tk); return; } if (!qbPending()) { clearInterval(tk); judgeSay(''); askCompose(i, then); return; } if (++n % 24 === 0) say(); }, 500);
        return;
      }
    }
    const a = seizeWrap(VOLUMES[i] && VOLUMES[i].ask, window.MP_ACTIVE_CASE || 1, i, true);
    if (!a || !a.cloze || askSent().indexOf(i) >= 0 || !window.MP_RESTORE) { askBusy = false; then(); return; }
    askBusy = true; askEnsureDocked(); render(); qbWrite(true);
    const cap = capObj[askId()]; if (cap) { cap._lidKeep = Date.now() + 36e5; cap.classList.add('open'); }   // 那只深色的筒打开,等着装信
    canvas.classList.add('ask-on');
    const host = d2PlaneEl || canvas;
    const box = document.createElement('div'); box.id = 'd2Letter'; box.className = 'book'; host.appendChild(box);
    /* 三样东西各是各的(用户 2026-12-04):疑点本(标签本)、线人信本、词条区。写信时疑点本收起,右栏只有信本和词条区;信本自己用页脚折角翻页。
       信上的空全贴对、黄签都化成字以后,平放在桌上的裁纸刀自己立起来;把刀拖到信页上,裁下这一页,装筒寄走。 */
    const mkDog = (c, d) => { const g = document.createElement('div'); g.className = 'bk-dog ' + c; g.dataset.d = d; host.appendChild(g); return g; };
    const dogL = mkDog('l', -1), dogR = mkDog('r', 1);   // 翻页=页脚的折角,和文书一样;不用按钮(用户 2026-12-04)
    const kn = document.createElement('div'); kn.id = 'd2Knife'; kn.className = 'bk-knife'; kn.innerHTML = '<i></i><b></b>'; host.appendChild(kn);
    const bk = { pg: 0, n: 1, busy: false, cut: null, gone: false };   // pg=信纸的第几页(0 起),n=总页数
    const flip = (el, out, dir) => { try { return el.animate(out ? [{ transform: 'perspective(1600px) rotateY(0deg)', opacity: 1 }, { transform: 'perspective(1600px) rotateY(' + (dir > 0 ? -62 : 62) + 'deg)', opacity: 0 }]
      : [{ transform: 'perspective(1600px) rotateY(' + (dir > 0 ? 62 : -62) + 'deg)', opacity: 0 }, { transform: 'perspective(1600px) rotateY(0deg)', opacity: 1 }], { duration: 190, easing: out ? 'ease-in' : 'ease-out' }); } catch (e) { return null; } };
    const bkPaint = () => { dogL.classList.toggle('show', bk.pg > 0); dogR.classList.toggle('show', bk.pg < bk.n - 1);
      const rp = box.querySelector('.rs-report'), bot = (rp ? 184 + rp.offsetTop + rp.offsetHeight : 703) - 74;   // 折角贴着信页的下沿
      dogL.style.left = '1380px'; dogR.style.left = '1846px'; dogL.style.top = dogR.style.top = bot + 'px'; };
    const bkGo = to => {
      to = Math.max(0, Math.min(bk.n - 1, to)); if (bk.gone || bk.busy || to === bk.pg) return;
      const dir = to > bk.pg ? 1 : -1, rp = () => box.querySelector('.rs-report');
      bk.busy = true; sfx('pageTurn');
      const a1 = rp() && flip(rp(), true, dir), next = () => { bk.pg = to; try { MP_RESTORE.page(to); } catch (e) {} bkPaint(); const e2 = rp(); if (e2) flip(e2, false, dir); bk.busy = false; };
      if (a1) a1.onfinish = next; else next();
    };
    [dogL, dogR].forEach(g => g.addEventListener('click', e => { e.stopPropagation(); if (g.classList.contains('show')) bkGo(bk.pg + (+g.dataset.d)); }));
    const done = () => {
        askCtl = null;
        bk.gone = true; dogL.remove(); dogR.remove(); kn.remove();
        try { MP_RESTORE.unmount(); } catch (e) {}
        canvas.classList.remove('ask-on'); if (box.parentNode) box.parentNode.removeChild(box);
        if (DOCS.some(d => d.id === askId()) && !state.cap[askId()]) { try { rollStow(askId()); } catch (e) {} state.cap[askId()] = true; }   // 线人那封信卷回筒里
        const c2 = capObj[askId()]; if (c2) { c2._lidKeep = Date.now() + 540; setTimeout(() => { sfx('lidShut', .45); render(); }, 560); }
        render(); askMarkSent(i); qbWrite(false);
        setTimeout(() => askSend(() => { askBusy = false; then(); }), 900);    // 盖子合上后,把这只筒发走;发完文书才上墙
    };
    /* 裁纸刀:立起来以后才拿得动。拖到本子上松手=沿订口裁下信页;别处松手=回到立着的位置。 */
    const doCut = () => {                                  // 裁下信页、装筒寄走(拖刀松手和调试面板的跳步共用)
      if (!bk.cut || bk.gone) return false;
      const go = bk.cut; bk.cut = null; bk.busy = false;
      const slice = () => {
        kn.classList.add('cutting'); kn.style.left = '1900px'; kn.style.top = '-60px';   /* 沿订口裁:信页在左页,订口是它的右边(原先裁在左边=开口那边,用户 2026-12-11) */ void kn.offsetWidth; kn.style.top = '560px'; sfx('riffle');
        setTimeout(() => { const rp = box.querySelector('.rs-report'); sfx('paper');
          if (rp) { try { rp.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(-46px,-26px) rotate(-3.5deg)', opacity: 1, offset: .55 }, { transform: 'translate(-150px,-70px) rotate(-8deg) scale(.5)', opacity: 0 }], { duration: 900, easing: 'ease-in-out', fill: 'forwards' }); } catch (e) {} }
          kn.classList.add('away');
          setTimeout(() => { toast(MP.L(a.cloze.doneToast || { zh: '信裁下来了，装进了那只深色的筒。', en: '' })); go(); }, 950);
        }, 620);
      };
      if (bk.pg === 0) { bkGo(1); setTimeout(slice, 460); } else slice();
      return true;
    };
    askCtl = { ready: () => !!bk.cut && !bk.gone, cut: doCut };
    const knPt = e => { const r = host.getBoundingClientRect(), sc = (r.width / (host.offsetWidth || 1920)) || 1; return { x: (e.clientX - r.left) / sc, y: (e.clientY - r.top) / sc }; };
    kn.addEventListener('pointerdown', e => {
      if (!bk.cut || bk.gone || (e.button != null && e.button !== 0)) return;
      e.preventDefault(); e.stopPropagation(); kn.classList.add('drag'); sfx('pickup');
      let hot = false;
      const mv = ev => { const p = knPt(ev); kn.style.left = (p.x - 22) + 'px'; kn.style.top = (p.y - 250) + 'px'; hot = p.x >= 1300 && p.x <= 1930 && p.y >= 170 && p.y <= 990; box.classList.toggle('cut-hot', hot); };
      const up = () => {
        window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
        kn.classList.remove('drag'); box.classList.remove('cut-hot');
        if (!hot || bk.gone) { kn.style.left = ''; kn.style.top = ''; sfx('lift'); return; }
        doCut();
      };
      mv(e);
      window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    });
    MP_RESTORE.mount(Object.assign({ srcHint: '把文书上划线的词揭下来，贴到信上的空里', emptyHint: '（揭下来的黄签先放在这里）' }, a.cloze), { L: MP.L, container: box, paged: true, stick: true, noTray: true, fit: true,
      onPages: (pi, pn) => { bk.n = pn; bk.pg = pi; bkPaint(); },
      onInked: go => { if (bk.gone) return; bk.cut = go; kn.classList.add('up'); sfx('metalTap', .5); toast(MP.L({ zh: '裁纸刀立起来了。把刀拖到信页上，裁下这一页。', en: 'The paper knife stands up. Drag it onto the page to cut it out.' })); },
      onDone: done });
    bkPaint();
  }
  /* ===== 问本子(用户 2026-12-07):线人的信本是一本对开的本子。每寄出一封信,本子里多一个对开页:左页是莱昂留的底稿,
     回信从筒里取出来以后拖到右页贴上——贴哪一页都行,没有对错。贴进本子的回信算收好了(来人看不见)。
     本子的左页摊在桌面右栏(写信时就是信纸那一页),右页搭在桌子右侧拉出来的抽板上,在画面之外;
     想看右页,镜头向右平移一截(只平移、不转动,#d2World.pan)。对开页由各宗「已寄出的信」推出来,只有「哪封回信贴在哪一页」要存。 */
  const QB_KEY = 'missplaced_s' + SL + '_qbook_v1';
  const QB_CN = ['一', '二', '三', '四', '五', '六', '七'];
  let qbJustPasted = null;                                   // 这一轮里刚贴进本子的那一封(不进存档)
  const qb = { el: null, shelf: null, tab: null, dog: null, idx: 0, lp: 0, on: false, pan: false, write: false, autoClose: false };   // lp=贴着的那封信翻到第几张
  const qbT = x => x == null ? '' : (typeof x === 'string' ? x : (MP.L(x) || ''));
  const qbLoad = () => { try { return JSON.parse(localStorage.getItem(QB_KEY) || '{}') || {}; } catch (e) { return {}; } };
  const qbSave = o => { try { localStorage.setItem(QB_KEY, JSON.stringify(o)); } catch (e) {} };
  const qbSentOf = c => { try { return JSON.parse(localStorage.getItem('missplaced_s' + SL + (c !== 1 ? '_c' + c : '') + '_ask_sent_v1') || '[]') || []; } catch (e) { return []; } };
  // 被来人收走的信:哪一卷的那封没了,记在存档里(state.burn 不进存档,换卷再进就忘了)。
  // 主动来信没有「去信」那一半,信一没,这一页就不该再出现在本子里(用户 2026-12-18)。
  const QB_LOST = c => 'missplaced_s' + SL + (c !== 1 ? '_c' + c : '') + '_ask_lost_v1';
  const qbLostOf = c => { try { return JSON.parse(localStorage.getItem(QB_LOST(c)) || '[]') || []; } catch (e) { return []; } };
  // 记的是哪一封信(ref,如 c3m0 / c3v0),不是哪一卷:宗三卷一既有主动来信、又有自己去信的回信,
  // 按卷记会把两封混成一封——收走了来信,去信那一页也跟着写「被拿走」(用户 2026-12-18 查出)。
  const qbLostHas = ref => { const m = /^c(\d+)[mv]\d+$/.exec(ref || ''); return !!m && qbLostOf(+m[1]).indexOf(ref) >= 0; };
  // 他来过那一卷、信又没贴进本子 —— 那就是被他拿走了(G76 的规矩本来就是「没贴进手记的他都拿」)。
  // 光靠 _ask_lost_v1 不够:那个键是 2026-12-18 才加的,之前存档里收过的信没有记录,页上就什么都不显。
  const qbVisited = (c, v) => { try { return JSON.parse(localStorage.getItem('missplaced_s' + SL + (c !== 1 ? '_c' + c : '') + '_visit_v1') || '[]').indexOf(v) >= 0; } catch (e) { return false; } };
  function qbLostAdd(ref) { const m = /^c(\d+)[mv]\d+$/.exec(ref || ''); if (!m) return; const c = +m[1], L = qbLostOf(c);
    if (L.indexOf(ref) < 0) { L.push(ref); try { localStorage.setItem(QB_LOST(c), JSON.stringify(L)); } catch (e) {} } }
  function qbSpreads() {                                     // 第一个对开页是扉页(线人的开场信没有问在先,贴这里正好)
    const out = [{ key: 'front' }], AC = window.MP_ACTIVE_CASE || 1, CS = window.MP_CASES || {}, st = qbLoad();
    Object.keys(CS).map(Number).sort((a, b) => a - b).forEach(c => {
      if (c > AC) return; const sent = qbSentOf(c);
      ((CS[c] || {}).volumes || []).forEach((v, i) => {
        if (v && v.ask && v.ask.mail && !v.ask.mail.onto && !qbLostHas('c' + c + 'm' + i) && (c < AC || (c === AC && i <= state.vol))) out.push({ key: 'c' + c + 'm' + i, c: c, v: i, mail: v.ask.mail });   // 主动来信:没有问在先,自己占一页(canon C24);被收走了就连页一起没;带 onto 的是别人那一页的后话,不自己占页
        if (v && v.ask && v.ask.cloze && sent.indexOf(i) >= 0) { const k = 'c' + c + 'v' + i; out.push({ key: k, c: c, v: i, ask: seizeWrap(v.ask, c, i) }); } });   // 回信里夹的图和附页不另占本子的页:跟着那封信贴在同一页,翻的是信(qbLetterPages,用户 2026-12-20)
    });
    return out;
  }
  // 同一件事的后话(ask.mail.onto 指着前一封的页):本子里不另给页,贴在那一页原来那封底下。
  // 返回 {ref, mail, lost} —— lost=那一卷的信被来人带走了,预留位上写一句话代替(用户 2026-12-18)。
  function qbExtraOf(key) {
    const AC = window.MP_ACTIVE_CASE || 1, CS = window.MP_CASES || {};
    let hit = null;
    Object.keys(CS).map(Number).sort((a, b) => a - b).forEach(c => {
      if (c > AC || hit) return;
      ((CS[c] || {}).volumes || []).forEach((v, i) => {
        const ml = v && v.ask && v.ask.mail;
        if (!hit && ml && ml.onto === key && (c < AC || (c === AC && i <= state.vol)))
          hit = { ref: 'c' + c + 'm' + i, mail: ml, lost: qbLostHas('c' + c + 'm' + i) || (!qbLoad()[key + '#2'] && qbVisited(c, i)) };
      });
    });
    return hit;
  }
  const QB_GONE = '线人的这封回信被拿走了。';
  const qbGoneHTML = t => '<div class="qb-gone">' + qbT(t || QB_GONE) + '</div>';   // 一句批注,不加框(用户 2026-12-18:本子是拟物的)
  const qbRepHTML = rp => '<div class="qb-rep">' + (qbT(rp.to) ? '<div class="qb-to">' + qbT(rp.to) + '</div>' : '') +
    String(qbT(rp.body)).split('\n').filter(Boolean).map(t => '<p>' + t + '</p>').join('') +
    (qbT(rp.sign) ? '<div class="qb-sg">' + qbT(rp.sign) + '</div>' : '') + '</div>';
  /* 贴着的那封信有几张(用户 2026-12-20:「线人来信如果有多页，翻页翻的是贴着的线人信，而不是手记本」):
     第一张=信本身,后面依次是随信的图、随信的附页。只有问在先的回信(cNvM)才夹东西。 */
  function qbLetterPages(ref) {
    const m = /^c(\d+)v(\d+)$/.exec(ref || ''); if (!m) return [];
    const a = ((((window.MP_CASES || {})[+m[1]] || {}).volumes || [])[+m[2]] || {}).ask; if (!a || !a.reply) return [];
    const out = []; if (a.reply.pic) out.push({ pic: a.reply.pic });
    askEncl(a).forEach(t => qbEnclSplit(t).forEach((c, n) => out.push({ encl: c, cont: n > 0 }))); return out;
  }
  /* 附页太长、最小字号也放不进一页的:按段落切成几张(一张约 18 行、一行约 24 字),一段自己就超的从句号处断开。 */
  function qbEnclSplit(t) {
    const W = 24, MAX = 18, ps = [];
    String(t).split('\n').filter(Boolean).forEach(p => {
      while (Math.ceil(p.length / W) > MAX) { let k = p.lastIndexOf('。', W * MAX - 1); if (k < W * 4) k = W * MAX - 1; ps.push(p.slice(0, k + 1)); p = p.slice(k + 1); }
      if (p) ps.push(p); });
    const out = []; let cur = [], n = 1.5;                    // 头一张顶上有个「附」字章
    ps.forEach(p => { const h = Math.ceil(p.length / W) + .4; if (cur.length && n + h > MAX) { out.push(cur.join('\n')); cur = []; n = 0; } cur.push(p); n += h; });
    if (cur.length) out.push(cur.join('\n')); return out;
  }
  function qbLetterGo(d) {                                   // 翻贴着的那封信:本子不动
    const sp = qbSpreads(), s = sp[qb.idx]; if (!s || !qb.el) return;
    const n = 1 + qbLetterPages(qbLoad()[s.key]).length, to = Math.max(0, Math.min(n - 1, qb.lp + d)); if (to === qb.lp) return;
    qb.lp = to; sfx('pageTurn'); qbPaint();
    const sh = qb.el.querySelector('.qb-pg.r .qb-sheet');
    if (sh && sh.animate) sh.animate([{ transform: 'translateX(' + (d > 0 ? 26 : -26) + 'px) rotate(' + (d > 0 ? 1.5 : -1.5) + 'deg)', opacity: .25 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'ease-out', composite: 'add' });
  }
  function qbReplyOf(ref) {
    const CS = window.MP_CASES || {}; let m;
    if ((m = /^c(\d+)v(\d+)$/.exec(ref || ''))) { const a = seizeWrap((((CS[+m[1]] || {}).volumes || [])[+m[2]] || {}).ask, +m[1], +m[2]); return a && a.reply; }
    if ((m = /^c(\d+)m(\d+)$/.exec(ref || ''))) return ((((CS[+m[1]] || {}).volumes || [])[+m[2]] || {}).ask || {}).mail;
    if ((m = /^c(\d+)i$/.exec(ref || ''))) return (CS[+m[1]] || {}).informantIntro || (CS[1] || {}).informantIntro;   // 旧档里扉页记的是 c2i:开场信已挪到宗一,照样显示
    return null;
  }
  function qbCurRef() {                                      // 这一卷筒里那封信是哪一封(空白信纸=null)
    if (prePaste()) return VOLUMES[state.vol].prelude.pasteRef || ('c' + (window.MP_ACTIVE_CASE || 1) + 'm' + state.vol);   // 宗五开场:桌上那封来信(是上一段那封去信的回信时,pasteRef 指着那一页)
    let cur = null; try { cur = JSON.parse(localStorage.getItem(ASK_CUR_KEY) || 'null'); } catch (e) {}
    if (!cur || cur.vol !== state.vol) return null;
    const AC = window.MP_ACTIVE_CASE || 1, s = cur.src;
    if (typeof s === 'number') return 'c' + AC + 'v' + s;
    if (/^carry:/.test(s)) return 'c' + (AC - 1) + 'v' + (+String(s).split(':')[1]);
    if (s === 'mail') return 'c' + AC + 'm' + cur.vol;
    return s === 'intro' ? 'c' + AC + 'i' : null;
  }
  const qbCanPaste = () => { const ref = qbCurRef(); return !!(D2 && ref && qbReplyOf(ref) && state.loc[askId()] === 'pile' && !state.cap[askId()] && !burned(askId())); };
  const qbPending = () => { const ref = qbCurRef(); return !!(ref && qbReplyOf(ref) && DOCS.some(d => d.id === askId()) && state.loc[askId()] === 'pile' && !burned(askId())); };   // 这一卷的回信到了、还没贴进本子(烧了/被带走的不算)
  function qbHomeIdx(ref) { const sp = qbSpreads();
    const ml = qbReplyOf(ref); if (ml && ml.onto) { const h = sp.findIndex(s => s.key === ml.onto); if (h >= 0) return h; }   // 后话:翻到前一封那一页
    const k = sp.findIndex(s => s.key === ref); if (k >= 0) return k; if (/i$/.test(ref || '')) return 0; let e = sp.length - 1; while (e > 0 && (sp[e].pic || sp[e].encl)) e--; return e; }   // 找不到就落在最后一封信上(图那一页不算)
  function qbEnsure() {
    if (qb.el || !d2PlaneEl || !d2WorldEl) return !!qb.el;
    const sh = qb.shelf = document.createElement('div'); sh.id = 'qShelf'; d2WorldEl.insertBefore(sh, d2PlaneEl);
    const b = qb.el = document.createElement('div'); b.id = 'qBook';
    b.innerHTML = '<div class="qb-cov"></div><div class="qb-pg l"><div class="qb-in"></div><div class="qb-ft"></div></div><div class="qb-pg r"><div class="qb-in"></div></div>' +
      '<div class="qb-shut">合上</div><div class="qb-more">右页 ▶</div>';
    d2PlaneEl.appendChild(b);
    // 两只折角搬出本子、挂到桌面层上(用户 2026-12-18):写信时信纸盖在左页上,折角得在信纸之上才点得着;
    // 位置按本子的两个下角写死(本子 left 1364 / top 170 / 1124x824,折角 58x58、离下沿 14)。
    qb.dog = ['l', 'r'].map(side => {
      const g = document.createElement('div'); g.className = 'qb-dog ' + side; g.style.top = '922px';
      g.style.left = (side === 'l' ? 1380 : 2414) + 'px'; d2PlaneEl.appendChild(g);
      g.addEventListener('click', e => { e.stopPropagation(); if (g.classList.contains('show')) qbGo(qb.idx + (side === 'r' ? 1 : -1)); });
      ['pointerdown', 'mousedown'].forEach(ev => g.addEventListener(ev, e => e.stopPropagation()));
      return g;
    });
    const t = qb.tab = document.createElement('div'); t.id = 'qTab'; t.textContent = '手记';   /* 签上叫「手记」(用户 2026-12-14);代码和注释里仍叫线人本 */ d2PlaneEl.appendChild(t);
    t.addEventListener('click', e => { e.stopPropagation();
      if (qb.write) { qbPan(!qb.pan); return; }               // 写信途中本子不合上,签只管镜头左右(用户 2026-12-18)
      if (qb.on) { if (qb.pan) qbClose(); else qbPan(true); return; } const hi = qbHomeIdx(null); qbOpen(hi, qbRightOnly(hi)); });   // 一枚签三步:「手记」翻开(只露左页)→「右页」镜头右移→「手记」合上(用户 2026-12-14)
    ['pointerdown', 'mousedown'].forEach(ev => t.addEventListener(ev, e => e.stopPropagation()));   // 翻开只露左页(订口正卡在画面右缘);要看右页再右移(用户 2026-12-07)
    b.addEventListener('click', e => {
      e.stopPropagation();
      if (qb.write) return;                                   // 写信途中只许翻页(折角在书外头),不许合上、不许靠点书去右页
      if (e.target.closest('.qb-shut')) { qbClose(); return; }
      if (!qb.pan && e.target.closest('.qb-more')) qbPan(true);
    });
    sh.addEventListener('click', e => e.stopPropagation());
    return true;
  }
  // 写信时信纸铺在「最后一页再往后」那一张上(还没寄出,本子里还没有它)。
  // 没往信上放过词条,就能往前翻看攒下来的页;放了词条,草稿不能丢,翻页锁住(用户 2026-12-18)。
  const qbDraftIdx = () => qbSpreads().length;               // 草稿页的页号(写信时才有)
  const qbDrafted = () => { try { const st = MP_RESTORE.getState(); return !!(st && Object.keys(st.fills || {}).length); } catch (e) { return false; } };
  const qbLastIdx = () => qbSpreads().length - (qb.write ? 0 : 1);
  const qbFoot = s => '宗' + (QB_CN[s.c - 1] || s.c) + ((((window.MP_CASES || {})[s.c] || {}).seamless) ? '' : ' · 卷' + (QB_CN[s.v] || (s.v + 1)));   // 页脚;不分卷的宗(宗五)只写宗(用户 2026-12-21)
  function qbPaint() {
    if (!qb.el) return;
    if (qb.lpAt !== qb.idx) { qb.lp = 0; qb.lpAt = qb.idx; }   // 换了对开页:信回到第一张
    const sp = qbSpreads(), st = qbLoad(), L = qb.el.querySelector('.qb-pg.l .qb-in'), R = qb.el.querySelector('.qb-pg.r .qb-in'), F = qb.el.querySelector('.qb-ft');
    qb.el.style.setProperty('--qt', Math.min(1, Math.max(0, (sp.length - 1) / 8)).toFixed(3));   // 本子的厚度:攒的页越多越厚,八页封顶
    qb.idx = Math.max(0, Math.min(qbLastIdx(), qb.idx));
    const draft = qb.write && qb.idx >= sp.length;            // 摊开的就是正在写的那一张
    qb.el.classList.toggle('write', draft);
    canvas.classList.toggle('qb-back', qb.write && !draft);   // 翻去看旧页:信纸先让开(archive.html)
    if (draft) { L.innerHTML = ''; R.innerHTML = ''; F.textContent = '';
      const lock = qbDrafted();                               // 已经往信上放过词条:不许再翻走
      qb.dog[0].classList.toggle('show', !lock && sp.length > 0);
      qb.dog[1].classList.remove('show');                     // 草稿已经是最后一页,没有往后
      return; }
    const s = sp[qb.idx];
    if (s.ask) {
      const c = s.ask.cloze;
      L.innerHTML = '<div class="qb-ttl">' + qbT(c.title) + '</div>' + (c.report || []).map(ln => '<p>' + qbT(ln).replace(/\{(\d+)\}/g, (m, n) => '<u>' + qbT(((c.blanks || {})[n] || {}).ans) + '</u>') + '</p>').join('') + (c.sign ? '<div class="qb-sg">' + qbT(c.sign) + '</div>' : '') + (c.ps ? '<p class="qb-ps">' + qbT(c.ps) + '</p>' : '');
      F.textContent = qbFoot(s);
    } else if (s.mail) { L.innerHTML = '';   /* 左页空着(原先写着一行题名,用户 2026-12-24 去掉) */ F.textContent = '';   // 没有问在先:左页只写一行
    } else if (s.pic) { L.innerHTML = ''; F.textContent = qbFoot(s) + ' · 随信'; sbSeen(s);
    } else if (s.encl) { L.innerHTML = ''; F.textContent = qbFoot(s) + ' · 随信附件';
    } else { L.innerHTML = ''; F.textContent = ''; }   // 扉页左页空着(原先写着四个字的题名,用户 2026-12-24 去掉)
    const rp = (s.pic || s.encl) ? null : qbReplyOf(st[s.key]);   // 主动来信那一页也走这里:贴上了才显,没贴是空的
    const gone = !rp && !s.pic && !s.encl && qbLostHas(s.key);   // 这一页的回信被来人拿走了
    const lps = rp ? qbLetterPages(st[s.key]) : []; qb.lp = Math.max(0, Math.min(lps.length, qb.lp));
    const ex = (s.pic || s.encl) ? null : qbExtraOf(s.key);     // 同一件事的后话:给它在这一页留个位
    const drawR = k => {                                     // k=贴着的那封信翻到第几张(0=信本身,后面是随信的图/附页)
      const lpg = k > 0 ? lps[k - 1] : null;
      R.innerHTML = lpg ? (lpg.pic ? (window.MP_HUNT ? MP_HUNT.html() : '') : '<div class="qb-rep' + (lpg.cont ? ' cont' : '') + '">' + enclHtml(lpg.encl) + '</div>')
        : rp ? qbRepHTML(rp)
        : gone ? qbGoneHTML(((qbReplyOf(s.key) || {}).gone))
        : (s.pic ? (window.MP_HUNT ? MP_HUNT.html() : '') : s.encl ? '<div class="qb-rep">' + enclHtml(s.encl) + '</div>' : '');   // 空着的页就让它空着:信自己会落到该去的那一页,不在页上写「贴在这里」(用户 2026-12-18)
      if (ex && !lpg) {                                      // 后话只跟在信本身那一张底下
        const got = st[s.key + '#2'] === ex.ref && !ex.lost, body = got ? qbReplyOf(ex.ref) : null;
        R.innerHTML += body ? qbRepHTML(body)
          : ex.lost ? qbGoneHTML(ex.mail.gone) : '';   // 后来那封还没到:这一页就先只有原来那封,不预留空框
      }
      if (lps.length && R.firstElementChild) R.firstElementChild.classList.add('qb-sheet', 'multi');
      R.scrollTop = 0;
    };
    L.scrollTop = 0;
    // 字号尽量大(上限 26,和写信时一样):左页和信的每一张都放得下的最大字号——翻信的时候字号不跟着变
    for (let f = 26; f >= 17; f--) { qb.el.style.setProperty('--qf', f + 'px'); if (L.scrollHeight > L.clientHeight + 1) continue;
      let ok = true; for (let k = 0; k <= lps.length && ok; k++) { drawR(k); ok = R.scrollHeight <= R.clientHeight + 1; } if (ok) break; }
    drawR(qb.lp);
    if (qb.lp > 0 && lps[qb.lp - 1].pic) sbSeen(s);
    if (lps.length) {                                        // 信不止一张:那张纸自己带折角,翻的是信
      const sh = R.firstElementChild;
      if (sh) { if (qb.lp < lps.length) sh.classList.add('more');
        [['p', -1, qb.lp > 0], ['n', 1, qb.lp < lps.length]].forEach(a => { if (!a[2]) return;
          const g = document.createElement('div'); g.className = 'qb-lf ' + a[0]; sh.appendChild(g);
          g.addEventListener('click', e => { e.stopPropagation(); qbLetterGo(a[1]); });
          ['pointerdown', 'mousedown'].forEach(ev => g.addEventListener(ev, e => e.stopPropagation())); });
      }
    }
    qb.dog[0].classList.toggle('show', qb.idx > 0);
    qb.dog[1].classList.toggle('show', qb.idx < qbLastIdx());
  }
  /* 这一个对开页是不是「只有右页有内容」:左页没有问信(扉页、主动来信、随信的图/附页),而右页贴着东西(或写着「被拿走了」)。
     点手记翻开时落在这样的页上,就直接把镜头移到右页(用户 2026-12-24),不必先看一张空左页再点一次。 */
  function qbRightOnly(i) {
    const s = qbSpreads()[i]; if (!s || s.ask) return false;
    if (s.pic || s.encl) return true;
    return !!qbReplyOf(qbLoad()[s.key]) || qbLostHas(s.key);
  }
  function qbGo(to) { to = Math.max(0, Math.min(qbLastIdx(), to)); if (to === qb.idx) return;
    if (qb.write && qbDrafted()) return;                     // 信上放过词条了:草稿摊着不动
    qb.idx = to; sfx('pageTurn'); qbPaint();
    const sp = qbSpreads(); if (sp[to] && (sp[to].pic || sp[to].encl) && !qb.pan) qbPan(true); }   // 翻到只有右页有东西的那一页(随信的图):镜头跟过去
  function qbPan(on) {
    if (!d2WorldEl) return; on = !!on && d2Cam === 'desk' && qb.on;
    if (qb.pan === on) return; qb.pan = on;
    d2WorldEl.classList.add('panning'); d2WorldEl.classList.toggle('pan', on); canvas.classList.toggle('qb-pan', on);
    clearTimeout(qbPan.t); qbPan.t = setTimeout(() => { if (d2WorldEl) d2WorldEl.classList.remove('panning'); }, 720);
    if (on) hideTip(); qbTabTxt();
  }
  function qbTabTxt() { if (qb.tab) qb.tab.textContent = !qb.on ? '手记' : qb.pan ? '桌面' : '右页'; }   // 签上写的是「点了去哪儿」:手记→右页→桌面(合上);写信途中只在右页和桌面之间来回
  function qbOpen(i, pan) {
    if (!bookDesk() || !askOn() || !qbEnsure() || d2Cam !== 'desk') return;
    sbClose();
    if (i != null) qb.idx = i; qb.lp = 0; qb.on = true; qb.autoClose = false; canvas.classList.add('qb-on'); qbPaint(); sfx('pageTurn'); qbPan(!!pan); qbTabTxt();
  }
  function qbClose() { if (!qb.on) return; if (prePaste() && preludeNoted === 1 && burned(prePaste())) { preArm = 1; preArmAt = Date.now(); }   /* 宗五开场:贴完信、点桌面合上本子的这一下就算防误触的那一下,再点一下桌面出眼神 */ qbPan(false); qb.on = false; qb.write = false; qb.autoClose = false; canvas.classList.remove('qb-on', 'qb-back'); if (qb.dog) qb.dog.forEach(g => g.classList.remove('show')); qbTabTxt(); }
  function qbAway() { if (qb.write) qbPan(false); else qbClose(); }   // 镜头要离开桌面:本子收起(写信途中只把镜头移回来)
  function qbWrite(on) {                                     // 写信:本子翻到新的一页,信纸就铺在左页上
    if (!D2 || !askOn() || !qbEnsure()) return;
    if (on) { qb.on = true; qb.write = true; qb.idx = qbDraftIdx(); canvas.classList.add('qb-on'); qbPaint(); qbPan(false); qbTabTxt(); }
    else { qb.write = false; canvas.classList.remove('qb-back'); qb.idx = qbSpreads().length - 1; qbPaint(); setTimeout(() => { if (!qb.write) qbClose(); }, 1500); }   // 信裁走了:左页留着底稿,看一眼再合上
  }
  function qbPaste() {                                       // 把桌上那封回信贴到翻开的这一页的右页
    const sp = qbSpreads(), st = qbLoad(), ref = qbCurRef();
    if (!D2 || !qb.on || qb.write || !ref) return false;         // 特殊卷里只读,不贴回信
    // 同一件事的后话(mail.onto):贴哪一页都不由玩家挑,自己落到前一封那一页,贴在它底下(用户 2026-12-18)
    const ml = qbReplyOf(ref), home = ml && ml.onto;
    if (home) {
      const hi = sp.findIndex(x => x.key === home);
      if (hi < 0) return false;
      st[home + '#2'] = ref; qbSave(st); qbJustPasted = ref;
      if (qb.idx !== hi) { qb.idx = hi; sfx('pageTurn'); }
      secretGone(askId()); sfx('paper'); render(); persist(); qbPaint(); qb.autoClose = true; qb.pasteAt = Date.now();
      const r2 = qb.el.querySelectorAll('.qb-rep'); const last = r2[r2.length - 1];
      if (last && last.animate) last.animate([{ transform: 'translateY(-26px) rotate(-3deg) scale(1.04)', opacity: .2 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'ease-out' });
      return true;
    }
    const s = sp[qb.idx]; if (!s) return false;
    if (st[s.key]) { toast(MP.L({ zh: '这一页已经贴了回信，翻到空着的一页再贴。', en: '' })); return false; }
    if (s.pic || s.encl) { toast(MP.L({ zh: '这一页贴着随信的东西，翻到空着的一页再贴。', en: '' })); return false; }
    st[s.key] = ref; qbSave(st); qbJustPasted = ref;
    secretGone(askId()); if (prePaste()) preSeen[askId()] = 1; sfx('paper'); render(); persist(); qbPaint(); qb.autoClose = true; qb.pasteAt = Date.now();
    sbSeen(s);                                               // 信里有要画的(随信的图):没翻到那一张就贴走的也不落下,本子合上后画本出来(用户 2026-12-20 查出宗四卷三那封不出画本)
    const r = qb.el.querySelector('.qb-rep'); if (r && r.animate) r.animate([{ transform: 'translateY(-26px) rotate(-3deg) scale(1.04)', opacity: .2 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'ease-out' });
    return true;
  }
  function qbUnpaste() {                                     // 重玩这一卷:上回贴的那张揭下来(不然这一页算贴过了,回信贴不上,卡在写信之前)
    const ref = qbCurRef(); if (!ref || !qbReplyOf(ref) || !D2) return;
    // 这一轮里刚把它贴进本子:玩家再点那只筒把信拿出来看(去信还没写完时常有的事),
    // 不能顺手把本子上那张揭掉——那封信就从手记里消失了(用户 2026-12-18)。
    // 只挡这一封:重进/重玩时 qbJustPasted 是空的,上回留下的记录照旧揭得掉。
    if (qbJustPasted && qbJustPasted === ref) return;
    const st = qbLoad(); let ch = false; Object.keys(st).forEach(k => { if (st[k] === ref) { delete st[k]; ch = true; } }); if (ch) qbSave(st);
  }
  function qbReplyOut() {                                    // 回信从筒里取出来:本子自己翻到问这封信的那一页
    const ref = qbCurRef(); if (!ref || !qbReplyOf(ref) || !D2) return;
    qbUnpaste();
    setTimeout(() => { if (qbCanPaste() && !qb.on && !askBusy) qbOpen(qbHomeIdx(ref), false); }, 900);
  }
  function qbAutoFile(ref) { if (!ref || !qbReplyOf(ref)) return; const sp = qbSpreads(), st = qbLoad(), k = sp[qbHomeIdx(ref)]; if (k && !st[k.key] && !Object.keys(st).some(x => st[x] === ref)) { st[k.key] = ref; qbSave(st); } }   // 不经桌面直接看的回信(宗末当卷就到的):自己夹进对应那一页
  // 本子开着时点「桌面」:桌布、台面算,摊在上头的文书和架上的邮筒也算(用户 2026-12-17:
  // 桌面多半被文书盖满了,只认空白处等于没法点)。返回 true=这一下别当点桌面——
  // 文书刚拖完松手(_dragged,60ms)、邮筒刚拖完(_clickBlock),都是拖拽的尾巴,不是点。
  function deskBack(t) {
    if (!t || !t.closest) return false;
    const fl = t.closest('.file'); if (fl && fl._dragged) return true;
    const tb = t.closest('.w3'); if (tb && Date.now() - (tb._clickBlock || 0) < 300) return true;
    return false;
  }
  canvas.addEventListener('click', e => {                    // 镜头移到右边时:点左边的桌面=移回来
    if (!qb.on) return;
    if (Date.now() - (qb.pasteAt || 0) < 700) return;        // 刚把回信拖上去松手:这一下不算点桌面,本子先别合
    const t = e.target; if (t.closest && t.closest('#qBook, #qShelf, #qTab, .qb-dog')) return;   // 折角挂在桌面层上,不算点桌面
    if (t.closest && t.closest('.d2-look-right, .d2-look-left, .d2-look-tab')) return;   // 去门/窗/抬头:交给镜头函数——先滑回桌面,再转过去
    if (deskBack(t)) return;   // 刚拖完文书/邮筒松手的那一下不算点桌面
    if (qb.write) { if (qb.pan) { e.stopPropagation(); qbPan(false); } return; }   // 写信途中:点桌面把镜头收回来,本子不合(草稿还摊着)(用户 2026-12-18)
    if (!qb.pan) { if (t.closest && t.closest('#sTab, #devJump, button')) return; qbClose(); return; }   // 只看着左页:点桌面空白处直接合上(用户 2026-12-14);这一下不吃掉
    e.stopPropagation(); const ac = qb.autoClose; qbPan(false); if (ac) qbClose();
  }, true);
  /* —— 画本(画像线,见 tools/canon/canon.js G12–G16;画图的部分在 scripts/sketchbook.js,和原型共用) ——
     桌子左侧拉出来一块抽板,画本摊在上面,在画面之外;点桌面左缘的「画本」签,镜头向左平移一截(#d2World.panl)。
     不留字条(2026-12-10 改):读到说相貌的那一页(迪莱蒂笔录、米达佐来函、旅店伙计来函;摊开就在眼前,或翻页翻到),画本自己弹出来;
     那份文书里的几句同时可画,不用选——玩家自己读,笔落到哪儿画哪儿。本卷里随时合上、再点左缘的签打开;
     本卷的画没画完,归档对了也不结卷(gate1Eval 里拦)。
     换了妆造(科波拉、摘帽露脸)就照抄到新的一页再改,前面的页只能翻看;年纪(「四十上下」)写在画像旁。
     只存每一层画完没有、擦掉没有(SB_KEY,跨宗共用一本)。 */
  const SB_KEY = 'missplaced_s' + SL + '_sketch_v1';
  const SM_KEY = 'missplaced_s' + SL + '_smap_v1';            // 画本里的地图页(scripts/sketch-map.js;G58):描完的、写过批注的、描到一半的
  const smCur = () => [window.MP_ACTIVE_CASE || 1, state.vol];
  const sb = { el: null, shelf: null, tab: null, api: null, pen: null, rub: null, on: false, doc: null, popped: {} };
  const sbHere = s => { const AC = window.MP_ACTIVE_CASE || 1; return !!s.at && AC === s.at[0] && state.vol === s.at[1]; };   // 本卷里的那几句
  const sbDocIds = id => (sbEnsure() && sb.api ? sb.api.steps() : []).filter(s => sbHere(s) && s.doc === id && !s.done).map(s => s.id);    // 这份文书里还没画的
  const sbVolLeft = () => (window.MP_SKETCH && D2 && MP_SKETCH.STEPS.some(sbHere) && sbEnsure() && sb.api) ? sb.api.steps().filter(s => sbHere(s) && !s.done).length : 0;   // 本卷还差几句没画
  function sbDocHit(id) {                                    // 点开/摊开了一份文书:记下眼下读的是哪一份(弹不弹由 sbWatch 看读没读到那一页)
    if (!D2 || !window.MP_SKETCH || !MP_SKETCH.STEPS.some(s => sbHere(s) && s.doc === id)) return;
    sb.doc = id; delete sbCueOff[id];                        // 这份又回到最上面了:引导恢复(canon G73)
    if (!sb.on) return;
    if (sb.view === 'line') { sbCueIdx(); return; }          // 正翻在地图页上:不抢着翻走,只在「画像」签上点个记号,玩家自己翻(用户 2026-12-14:两样别互相妨碍)
    const pg = sb.api.pages();
    if (sbDocIds(id).length) { if (pg.at < pg.n - 1) sbFlip(true, sbFocus); else sbFocus(); return; }   // 还有没画的:回到眼下这一页接着画
    const done = sb.api.steps().filter(s => sbHere(s) && s.doc === id && s.done); if (!done.length) return;
    sbGo(sb.api.pageOf(done[done.length - 1].id));          // 都画过了:翻回画它的那一页(用户 2026-12-11)
  }
  /* 玩家点到一份文书、它到了最上面:这份里有要画的相貌,画本就从左边滑出来(canon G66;G98 起只在画人像的那一段里,读和挂标签时不弹)。先画相貌,画完自己翻到地图页。返回有没有要画的。 */
  function sbWant(id, wait) {
    if (!D2 || state.phase !== 'spread' || !window.MP_SKETCH || !sbEnsure()) return false;
    return false;                                            // 画本不再自己弹(canon G99):玩家自己点「画本」签打开;贴说相貌的疑点时没画会被挡回来
    const f = sbDocIds(id).length, m = sb.map ? sb.map.printDoc(smCur(), id) : 0; if (!f && !m) return false;
    delete sbCueOff[id];
    canvas.classList.toggle('sb-has', sbHas()); clearInterval(sbWant.t);
    if (sb.on) { if (f && sb.view === 'line') sbView('face'); else if (!f) sbView('line'); return true; }
    const v0 = state.vol, t0 = Date.now() + (wait || 480);      // 等文书翻到最上面站稳了再滑出来
    sbWant.t = setInterval(() => {
      if (state.vol !== v0 || !deskIsTop(id) || state.cap[id] || Date.now() > t0 + 6000) { clearInterval(sbWant.t); return; }
      if (Date.now() < t0 || qb.on || askBusy || visitLock || deskDrag || d2Cam !== 'desk') return;
      clearInterval(sbWant.t); sb.popped[id] = true; if (f) sb.doc = id; sb.view = f ? 'face' : 'line'; if (!sb.on) sbOpen();
    }, 80); return true;
  }
  /* 画本是上翻的:往后翻＝眼下这张从底边掀起来翻到上面去;往前翻＝前面那张从上面落回来盖住。 */
  function sbSheet() {
    const pg = sb.el.querySelector('.sb-page'), cv = pg.querySelector('canvas'), sh = document.createElement('div'); sh.className = 'sb-sheet';
    const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; try { c.getContext('2d').drawImage(cv, 0, 0); } catch (e) {}
    const t = document.createElement('div'); t.className = 'sb-ttl'; t.textContent = pg.querySelector('.sb-ttl').textContent;
    sh.appendChild(c); sh.appendChild(t); pg.appendChild(sh); return sh;
  }
  function sbFlip(fwd, change) {
    if (!sb.el || !sb.on) { if (change) change(); return; }
    sb.el.querySelectorAll('.sb-sheet').forEach(n => n.remove());
    const up = 'perspective(1800px) rotateX(112deg)', flat = 'perspective(1800px) rotateX(0deg)', old = sbSheet();
    if (change) change(); sfx('pageTurn');
    const kill = n => { if (n && n.parentNode) n.parentNode.removeChild(n); };
    try {
      if (fwd) { const a = old.animate([{ transform: flat, opacity: 1 }, { transform: up, opacity: 1, offset: .8 }, { transform: up, opacity: 0 }], { duration: 560, easing: 'cubic-bezier(.45,0,.3,1)', fill: 'forwards' }); a.onfinish = a.oncancel = () => kill(old); }
      else requestAnimationFrame(() => requestAnimationFrame(() => {
        const nw = sbSheet(); const a = nw.animate([{ transform: up, opacity: 0 }, { transform: up, opacity: 1, offset: .15 }, { transform: flat, opacity: 1 }], { duration: 560, easing: 'cubic-bezier(.45,0,.3,1)', fill: 'forwards' });
        a.onfinish = a.oncancel = () => { kill(nw); kill(old); };
      }));
    } catch (e) { kill(old); }
    setTimeout(() => { if (sb.el) sb.el.querySelectorAll('.sb-sheet').forEach(n => { if (n === old) kill(n); }); }, 1400);
  }
  function sbGo(i) {
    const pg = sb.api.pages(); i = Math.max(0, Math.min(pg.n - 1, i)); if (i === pg.at) return;
    sbFlip(i > pg.at, () => { sb.api.page(i); sbPaint(); });
    sb.el.querySelector('.sb-msg').textContent = i < pg.n - 1 ? '前面的一页，只能看，画不上东西。' : '眼下这一页，接着画。';
  }
  function sbSeen(sp) {                                      // 在线人本里翻到了那张图:「画本」签上点个红点(原先是合上线人本以后画本弹出来)(桌上那封信没翻到第二页就贴走的也不落下)
    if (!D2 || !window.MP_SKETCH || sb.popped[ASK_DOC] || !sbDocIds(ASK_DOC).length) return;
    sb.popped[ASK_DOC] = true; sb.doc = ASK_DOC;
    canvas.classList.toggle('sb-has', sbHas()); sb.view = 'face'; if (sb.tab && !sb.on) sb.tab.classList.add('cue');   // 不弹(canon G99):「画本」签上点个红点,玩家自己打开
  }
  function sbFocus() {
    if (!sb.doc || !sbDocIds(sb.doc).length) {               // 没有正在画的那份(刚读档,或那份画完了):接着画桌上摊着的、还有没画的那一份
      const d = DOCS.find(x => state.loc[x.id] === 'pile' && !state.cap[x.id] && !state.off[x.id] && sbDocIds(x.id).length); if (d) sb.doc = d.id;
      else { const g = sb.api.steps().find(s => sbHere(s) && !s.done && s.doc && state.loc[s.doc] !== 'pile'); if (g) sb.doc = g.doc; }   // 那份文书已经不在桌上了(线人的信贴进了本子):照样能画,不至于卡住结卷
    }
    const ids = sb.doc ? sbDocIds(sb.doc) : []; sb.api.focus(ids); if (sb.on && ids.length) sb.owe = true;
    const nd = ids.length ? sb.api.need(ids) : {};
    sb.el.querySelector('.sb-msg').textContent = ids.length ? (nd.eraser && !nd.pen ? '这一处和画上的对不上，拿橡皮把它擦掉。' : '文书里说的是哪里，就到纸上哪里落笔。') : (sbVolLeft() ? '先去读文书。' : '眼下没有要画的。');
    sbPaint();
  }
  /* 该用哪样工具,哪样就自己立起来晃(用户 2026-12-10:光弹出画本不知道要做什么——要画=笔动,要擦=橡皮动)。
     只在画本开着、那样工具还搁在笔架上时晃;拿起来就停。动作叠加在笔架上的摆位之上,不改它原来的位置。 */
  const sbCue = { pen: null, eraser: null };
  function sbCueSet(k, el, on) {
    if (on && !sbCue[k]) { try { sbCue[k] = el.animate(k === 'eraser'
        ? [{ transform: 'rotate(0deg)' }, { transform: 'translate(0,-6px) rotate(-58deg)', offset: .22 }, { transform: 'translate(0,-6px) rotate(-46deg)', offset: .36 }, { transform: 'translate(0,-6px) rotate(-60deg)', offset: .5 }, { transform: 'translate(0,-6px) rotate(-48deg)', offset: .64 }, { transform: 'rotate(0deg)', offset: .86 }, { transform: 'rotate(0deg)' }]
        : [{ transform: 'translate(0,0) rotate(0deg)' }, { transform: 'translate(10px,-26px) rotate(-9deg)', offset: .22 }, { transform: 'translate(10px,-26px) rotate(-4deg)', offset: .36 }, { transform: 'translate(10px,-26px) rotate(-10deg)', offset: .5 }, { transform: 'translate(10px,-26px) rotate(-5deg)', offset: .64 }, { transform: 'translate(0,0) rotate(0deg)', offset: .86 }, { transform: 'translate(0,0) rotate(0deg)' }],
        { duration: 2200, iterations: Infinity, easing: 'ease-in-out', composite: 'add' }); } catch (e) { sbCue[k] = null; } }
    else if (!on && sbCue[k]) { try { sbCue[k].cancel(); } catch (e) {} sbCue[k] = null; }
  }
  setInterval(() => {
    if (!sb.api || !sb.pen || !sb.rub) return;
    let nd = { pen: false, eraser: false };
    if (sb.on && sb.api.pages().at >= sb.api.pages().n - 1) { try { nd = sb.api.need(sb.api.steps().filter(s => sbHere(s) && !s.done).map(s => s.id)); } catch (e) {} }
    const idle = sb.pen.classList.contains('rest') && sb.rub.classList.contains('rest');   // 两样都搁在笔架上=手里没拿东西
    sbCueSet('pen', sb.pen, nd.pen && idle);
    sbCueSet('eraser', sb.rub, nd.eraser && idle);
  }, 300);
  const sbAvail = s => { const AC = window.MP_ACTIVE_CASE || 1; return !!s.at && (AC > s.at[0] || (AC === s.at[0] && state.vol >= s.at[1])); };
  const bookDesk = () => !!(D2 || (DESK2_ON && isMap()));   // 两本本子(画本、线人本)能翻看的卷:普通桌面卷,加上地图卷(桌子是同一张,只是不归档)
  const smAny = () => !!(sb.map && sb.map.has());           // 地图页上有没有东西(印了浅痕就算)
  const sbFace = () => !!(window.MP_SKETCH && MP_SKETCH.STEPS.some(sbAvail));
  const sbHas = () => !!(bookDesk() && window.MP_SKETCH);   // 「画本」签常驻(canon G67):还没画过东西也能翻开
  function sbEnsure() {
    if (sb.el || !d2PlaneEl || !d2WorldEl || !window.MP_SKETCH) return !!sb.el;
    const sh = sb.shelf = document.createElement('div'); sh.id = 'sShelf'; d2WorldEl.insertBefore(sh, d2PlaneEl);
    const b = sb.el = document.createElement('div'); b.id = 'sBook';
    b.innerHTML = '<div class="sb-page"><canvas></canvas><div class="sb-ttl">诺塔案可疑人员画像</div><div class="sb-over"></div></div><div class="sb-tray"><span class="sb-msg"></span></div><div class="sb-shut">合上</div><div class="sb-idx"><span data-v="face">画本</span><span data-v="line">地图</span></div><div class="sb-pgs"><span class="sb-pn"></span></div>';
    d2PlaneEl.appendChild(b);
    const t = sb.tab = document.createElement('div'); t.id = 'sTab'; t.textContent = '画本'; d2PlaneEl.appendChild(t);
    const pen = sb.pen = document.createElement('img'); pen.id = 'sbPen'; pen.src = 'assets/pen.png'; pen.alt = ''; pen.draggable = false; document.body.appendChild(pen);
    const rub = sb.rub = document.createElement('div'); rub.id = 'sbRub'; document.body.appendChild(rub);
    let sv = null; try { sv = JSON.parse(localStorage.getItem(SB_KEY) || 'null'); } catch (e) {}
    const cvEl = b.querySelector('canvas'), msg = b.querySelector('.sb-msg');
    sb.api = MP_SKETCH.mount({
      canvas: cvEl, pen: pen, eraser: rub, tray: b.querySelector('.sb-tray'), capture: true, saved: sv, avail: sbAvail,
      block: () => sb.view === 'line', onTake: () => sbMsg(),
      onStroke: (a, c) => { if (!sb.map) return; const n = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 8)); for (let i = 1; i <= n; i++) sb.map.stroke((a[0] + (c[0] - a[0]) * i / n) * 546 / 620, (a[1] + (c[1] - a[1]) * i / n) * 704 / 800); },   // 画本的画布是 620×800,地图页按 546×704 算
      say: tx => { if (sb.view !== 'line') msg.textContent = tx; },
      onTurn: () => { if (sb.on) sbFlip(true); },             // 一页画完:眼下这张掀上去,露出新的一页
      onSteps: () => { if (!sb.api) return; if (sb.on && sb.view === 'face' && sb.doc && sb.map && !sbDocIds(sb.doc).length && sb.map.printDoc(smCur(), sb.doc)) { const d0 = sb.doc; clearTimeout(sb.turnT); sb.turnT = setTimeout(() => { if (sb.on && sb.view === 'face' && sb.doc === d0 && !sbDocIds(d0).length) sbView('line'); }, 1500); }   // 这份的相貌画完了、还有地方没描:翻到地图页
        if (sb.on) { sbPaint(); try { sbCueIdx(); } catch (e) {} } sbAuto(); if (!sbVolLeft()) { judgeSay(''); try { gate1Schedule(); } catch (e) {} } },
      onSave: o => { try { localStorage.setItem(SB_KEY, JSON.stringify(o)); } catch (e) {} },
      scale: () => cvEl.getBoundingClientRect().width / 546,
      autoPen: e => {                                       // 鼠标移到纸面上、这一页又有要画的:光标自己变成整支钢笔。要先擦的那句不拿笔,橡皮会自己晃
        if (!sb.on || d2WorldEl.classList.contains('panning') || sb.smPen) return false;
        if (e && !(e.target && e.target.closest && e.target.closest('#sBook .sb-page') && !e.target.closest('.sm-dog, .sb-over'))) return false;
        if (sb.view === 'line') return !!sb.map && !sb.map.busy() && sb.map.leftHere() > 0;
        const pg = sb.api.pages(); if (pg.at < pg.n - 1) return false; const nd = sb.api.need(sb.doc ? sbDocIds(sb.doc) : []); return nd.pen;
      },
      inside: el => !!(el && el.closest && el.closest('#sBook')),
      penRest: (r, k) => 'translate(' + (r.left + 14 * k) + 'px,' + (r.top + 34 * k) + 'px) rotate(-33deg) scale(' + (.8 * k) + ')',
      rubRest: (r, k) => 'translate(' + (r.left + 262 * k) + 'px,' + (r.top + 12 * k) + 'px) rotate(-8deg) scale(' + k + ')'
    });
    let msv = null; try { msv = JSON.parse(localStorage.getItem(SM_KEY) || 'null'); } catch (e) {}
    sb.map = window.MP_SMAP ? MP_SMAP.mount({ host: b.querySelector('.sb-page'), saved: msv,
      onSave: o => { try { localStorage.setItem(SM_KEY, JSON.stringify(o)); } catch (e) {} },
      onChange: () => { canvas.classList.toggle('sb-has', sbHas()); if (sb.on) { sbMsg(); sbCueIdx(); if (sb.map && sb.map.left()) sb.owe = true; sbAuto(); } },
      penAt: (x, y) => { if (!sb.smPen) { sb.smPen = true; sb.api.putBack(); pen.classList.remove('rest'); } const k = cvEl.getBoundingClientRect().width / 546; pen.style.transform = 'translate(' + (x - 11.7 * k) + 'px,' + (y - 12.7 * k) + 'px) scale(' + k + ')'; },   // 批注由系统接管钢笔来写
      penDone: () => { sb.smPen = false; if (sb.api) sb.api.putBack(); } }) : null;
    try { if (window.MP_HUNT) MP_HUNT.setFace(sb.api.still({ body: 'd', hair: 'd', face: 'd', beard: 'd', eyes: 'd', mark: 'd' })); } catch (e) {}   // 秋猎图里那张年轻的脸:画本的脸,去掉皱纹
    t.addEventListener('click', e => { e.stopPropagation(); if (!sb.on) sbOpen(); else if (sb.view === 'line' && sbFace()) sbView('face'); else sbClose(); });   // 上面这格是画像的位置:合着/在画像页写「画本」(开/合),在地图页写「画像」(翻回去)
    ['pointerdown', 'mousedown'].forEach(ev => t.addEventListener(ev, e => e.stopPropagation()));
    b.addEventListener('click', e => {
      e.stopPropagation();
      const pp = e.target.closest('.sb-pp');
      const ix = e.target.closest('.sb-idx span'); if (ix) { if (ix.dataset.v === 'face') sbClose(); else sbView('line'); return; }   // 下面那格是地图的位置:在画像页写「地图」(翻过去),在地图页写「画本」(合上)   // 页边的两枚索引签:画像 / 沿线
      if (sb.view === 'line') { if (e.target.closest('.sb-shut')) sbClose(); return; }           // 地图页不翻页
      if (e.target.closest('.sb-over')) { sbGo(sb.api.pages().at - 1); return; }   // 翻上去的那几张露在线圈上面:点它＝翻回前一页
      const pgEl = e.target.closest('.sb-page');             // 手里没拿笔也没拿橡皮:点纸的上半=翻回前一页,点下半=这一张翻上去到后一页(用户 2026-12-11,不写说明)
      if (pgEl && sb.pen.classList.contains('rest') && sb.rub.classList.contains('rest')) { const r = pgEl.getBoundingClientRect(); sbGo(sb.api.pages().at + (e.clientY > r.top + r.height / 2 ? 1 : -1)); return; }
      if (e.target.closest('.sb-shut')) sbClose();
    });
    ['pointerdown', 'mousedown'].forEach(ev => { b.addEventListener(ev, e => e.stopPropagation()); sh.addEventListener(ev, e => e.stopPropagation()); });
    sh.addEventListener('click', e => e.stopPropagation());
    return true;
  }
  /* 说相貌的那几句在原文里描红(用户 2026-12-12:「在原文当中画出来,并且实时进行」「相当于进度条」):
     玩家在画本上画到几成,文书里这句话就从头描红到几成;整句画完,整句是红的。不抄到画本上。
     用 CSS Custom Highlight(只给文字范围上色,不改文书的 DOM——词条、翻页、钢笔划线都不受影响);文书重画、翻页后每一拍重新找一遍。 */
  const sbHL = (window.CSS && CSS.highlights && window.Highlight) ? new Highlight() : null;
  if (sbHL) CSS.highlights.set('sb-trace', sbHL);
  /* 引导(canon G73,用户 2026-12-17:「没有信号，玩家还是不知道看哪里」):一笔没画时,只在那一段开头的头三个字上
     一个字一个字地亮过去(所以有方向),亮完停一下、歇一口气再来一轮;玩家一落笔就交回上面那条进度高亮。
     什么动作都没有就把画本关了,这份文书的引导作废,直到它重新回到最上面(sbCueOff)。 */
  const sbCueHL = (window.CSS && CSS.highlights && window.Highlight) ? new Highlight() : null;
  if (sbCueHL) CSS.highlights.set('sb-cue', sbCueHL);
  const sbCueOff = {};
  const sbLit = {};                                         // 每一句眼下亮到第几个字:跟着画的进度一个字一个字往前亮
  function sbTurnTo(el, r, card) {                           // 这一句不在眼前这一页:文书缓缓翻过去。返回 true=就在眼前,可以亮
    const sc = r.startContainer.parentElement && r.startContainer.parentElement.closest('.f-scroll'); if (!sc || !sc.__pages || sc.__pages.length < 2 || !window.MPPager) return true;
    const c = sc.getBoundingClientRect(), q = r.getClientRects()[0]; if (!q || !c.height) return true;
    const y = (q.top + q.height / 2 - c.top) / ((c.height / sc.offsetHeight) || 1) + sc.scrollTop; let pg = 0; for (let i = sc.__pages.length - 1; i >= 0; i--) if (y >= sc.__pages[i]) { pg = i; break; }
    if (pg === (sc.__idx || 0)) return !sc.__turning; if (sc.__turning) return false;
    sc.__turning = 1; sc.style.transition = 'opacity .42s ease'; sc.style.opacity = '0'; sfx('pageTurn');
    setTimeout(() => { sc.__turning = 0; MPPager.show(el, pg); sc.__turning = 1; sc.style.opacity = '1'; setTimeout(() => { sc.style.transition = ''; sc.__turning = 0; }, 460); }, 440);
    return false;
  }
  function sbTrace() {
    if (sbCueHL) sbCueHL.clear();
    if (!sbHL) return; sbHL.clear();
    if (!D2 || !sb.api || !window.MP_SKETCH || state.phase !== 'spread') { Object.keys(sbLit).forEach(k => delete sbLit[k]); return; }
    const L = []; sb.api.steps().forEach(s => { if (sbHere(s) && s.doc) { const st = MP_SKETCH.STEPS.find(x => x.id === s.id); if (st) L.push({ id: s.id, doc: s.doc, txt: s.txt || '', see: st.see, p: s.done ? 1 : sb.api.progress(s.id) }); } });
    if (sb.map) L.push.apply(L, sb.map.traces(smCur()));
    L.forEach(s => {
      const el = fileEls[s.doc], lk = state.vol + s.id; if (!el) return;
      const key = s.txt.replace(/[「」]/g, ''), to = s.p >= 1 ? key.length : Math.floor(s.p * key.length);
      if (sbLit[lk] == null) sbLit[lk] = s.p >= 1 ? to : 0;    // 读档进来已经画完的:整句直接亮着
      if (state.loc[s.doc] !== 'pile' || state.cap[s.doc]) { sbLit[lk] = to; return; }
      const live = sb.on && deskIsTop(s.doc);
      if (s.see) { const im = el.querySelector(s.see); if (im && live && s.p > 0 && s.p < 1) { const r = document.createRange(); r.selectNode(im); sbTurnTo(el, r); } return; }   // 对着的是图不是字:翻到有图的那一页
      const root = el.querySelector('.file-inner') || el, tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), nodes = []; let all = '', n;
      while ((n = tw.nextNode())) { nodes.push([n, all.length]); all += n.nodeValue; }
      const at = (off) => { for (let i = nodes.length - 1; i >= 0; i--) if (nodes[i][1] <= off) return [nodes[i][0], off - nodes[i][1]]; return null; };
      const rg = (i, k) => { const a = at(i), b = at(i + k - 1); if (!a || !b) return null; try { const r = document.createRange(); r.setStart(a[0], a[1]); r.setEnd(b[0], b[1] + 1); return r; } catch (e) { return null; } };
      const hits = []; for (let i = all.indexOf(key); i >= 0 && key; i = all.indexOf(key, i + key.length)) hits.push(i); if (!hits.length) return;
      if (to <= 0 && sbLit[lk] <= 0) {                        // 一笔没画:不描红,只在那一段开头点个信号
        if (sbCueHL && live && !sbCueOff[s.doc]) {
          const ph = Date.now() % 1700;                        // 一轮 1.7 秒:三个字一个一个长出来 → 停 → 歇
          const cn = Math.min(key.length, ph < 1000 ? 1 + Math.floor(ph / 334) : (ph < 1320 ? 3 : 0));
          if (cn > 0) { const cr = rg(hits[0], cn); if (cr) sbCueHL.add(cr); }   // 起头就是这一句的头几个字:落在整句高亮的范围里(用户 2026-12-17)
        }
        return;
      }
      if (sbLit[lk] < to) { const r0 = live ? rg(hits[0], 1) : null; if (!r0 || sbTurnTo(el, r0)) sbLit[lk]++; }
      if (sbLit[lk] > 0) hits.forEach(i => { const r = rg(i, Math.min(sbLit[lk], key.length)); if (r) sbHL.add(r); });
    });
  }
  setInterval(sbTrace, 60);
  /* 翻页时不许把画本要描的那几句切成两页(用户 2026-12-17)。pager 量页时回调这里,拿本卷这份文书上要描的句子占了哪几行。 */
  window.MP_PAGE_KEEP = function (body) {
    const out = [];
    try {
      if (!D2 || !body || !window.MP_SKETCH || !sb.api) return out;
      const card = body.closest && body.closest('.file'); if (!card || !card.dataset.id) return out;
      const id = card.dataset.id, txts = [];
      sb.api.steps().forEach(s2 => { if (sbHere(s2) && s2.doc === id && s2.txt && !s2.see) txts.push(s2.txt.replace(/[「」]/g, '')); });
      if (sb.map) sb.map.traces(smCur()).forEach(t2 => { if (t2.doc === id && t2.txt) txts.push(t2.txt.replace(/[「」]/g, '')); });
      if (!txts.length) return out;
      const fr = body.getBoundingClientRect(), sc = body.offsetWidth ? (fr.width / body.offsetWidth) : 1;
      const tw = document.createTreeWalker(body, NodeFilter.SHOW_TEXT), nodes = []; let all = '', n;
      while ((n = tw.nextNode())) { nodes.push([n, all.length]); all += n.nodeValue; }
      const at = off => { for (let i = nodes.length - 1; i >= 0; i--) if (nodes[i][1] <= off) return [nodes[i][0], off - nodes[i][1]]; return null; };
      txts.forEach(key => {
        for (let i = all.indexOf(key); i >= 0 && key; i = all.indexOf(key, i + key.length)) {
          const a2 = at(i), b2 = at(i + key.length - 1); if (!a2 || !b2) continue;
          try {
            const r = document.createRange(); r.setStart(a2[0], a2[1]); r.setEnd(b2[0], b2[1] + 1);
            const rs = r.getClientRects(); let t = Infinity, b = -Infinity;
            for (let q = 0; q < rs.length; q++) { if (rs[q].height < .5) continue; t = Math.min(t, rs[q].top); b = Math.max(b, rs[q].bottom); }
            if (b > t) out.push({ t: (t - fr.top) / sc, b: (b - fr.top) / sc });
          } catch (e) {}
        }
      });
    } catch (e) {}
    return out;
  };
  /* 画本翻在哪一部分:face=画像(原来的几页),line=地图「沿线」页。没有内容的那一部分,索引签不露出来。 */
  function sbView(v) {
    if (!sb.el) return; const fOk = sbFace(), mOk = smAny();
    if (v === 'line' && !mOk) v = 'face'; if (v !== 'line' && !fOk && mOk) v = 'line';
    sb.view = v === 'line' ? 'line' : 'face'; sb.el.classList.toggle('sb-map', sb.view === 'line');
    sb.el.querySelectorAll('.sb-idx span').forEach(n => { n.classList.toggle('on', n.dataset.v === sb.view); n.style.display = (n.dataset.v === 'face' ? fOk : mOk) && fOk && mOk ? '' : 'none'; });
    if (sb.map) sb.map.show(sb.view === 'line' && sb.on);
    if (sb.view === 'line') sbMsg(); else if (sb.on) sbFocus();
    sbCueIdx(); sbTabTxt();
  }
  /* 两格位置固定:上=画像,下=地图。翻到哪一页,哪一页的签就写「画本」(点了合上);另一格写自己的名字(点了翻过去)。画像页=画本/地图,地图页=画像/画本(用户 2026-12-15) */
  function sbTabTxt() { if (!sb.tab) return; const alt = sb.on && sb.view === 'line' && sbFace(); sb.tab.textContent = alt ? '画像' : '画本'; sb.tab.classList.toggle('alt', alt); }
  /* 索引签上的小红点:另一部分还有没画/没描的 */
  function sbCueIdx() { if (!sb.el) return; let f = 0, m = 0; try { f = sbVolLeft(); } catch (e) {} m = sb.map ? sb.map.left() : 0;
    sb.el.querySelectorAll('.sb-idx span').forEach(n => n.classList.toggle('cue', n.dataset.v === 'line' && sb.view !== 'line' && m > 0));
    if (sb.tab) sb.tab.classList.toggle('cue', sb.on && sb.view === 'line' && f > 0); }
  function sbMsg() { if (!sb.el || sb.view !== 'line' || !sb.map) return; if (sb.on && sb.map.leftHere()) sb.owe = true; sb.el.querySelector('.sb-msg').textContent = sb.map.busy() ? '' : sb.map.leftHere() ? '拿笔沿着纸上的浅痕描。' : sb.map.left() ? '另一页还有要描的，点页脚的折角翻过去。' : '眼下没有要描的。'; }
  /* 这一卷的文书全部上架:原文里没有对应句子的那几处直接印好,不弹画本(canon G66;要描的那些由 sbWant 在点到文书时带出来) */
  function smPop() {
    if (!D2 || !window.MP_SMAP || state.phase !== 'spread' || !labAllDocked()) return;
    if (!sbEnsure() || !sb.map) return; if (sb.map.printFree(smCur())) canvas.classList.toggle('sb-has', sbHas());
  }
  function sbPaint() {                                        // 页码:换过妆造才有第二页
    if (!sb.el || !sb.api) return;
    const pg = sb.api.pages(), ps = sb.el.querySelector('.sb-pgs'); ps.classList.toggle('show', pg.n > 1);
    ps.classList.remove('show');
    const ov = sb.el.querySelector('.sb-over'); ov.classList.toggle('show', pg.n > 1); ov.classList.toggle('none', pg.at <= 0); ov.textContent = '第 ' + (pg.at + 1) + ' / ' + pg.n + ' 页';
    let sh = []; for (let i = 1; i < pg.at; i++) sh.push((5 * i) + 'px 0 0 -1px #e0d4b6', (5 * i + 1) + 'px 0 0 -1px rgba(70,48,24,.5)'); ov.style.boxShadow = sh.length ? sh.concat('0 6px 16px rgba(0,0,0,.45)').join(',') : '';   // 翻上去几张,右边就错开露几道纸边   // 翻上去几张,就露几道纸边
  }
  function sbOpen() {
    if (!sbHas() || !sbEnsure() || d2Cam !== 'desk' || qb.write || askBusy) return;
    qbClose(); sb.on = true; canvas.classList.add('sb-on'); hideTip();
    d2WorldEl.classList.add('panning', 'panl'); clearTimeout(sbOpen.t); sbOpen.t = setTimeout(() => { if (d2WorldEl) d2WorldEl.classList.remove('panning'); if (sb.on) sb.api.putBack(); }, 720);
    sb.api.setAvail(sbAvail); sb.api.open(); sfx('pageTurn');
    sbFocus(); sbView(sb.view || 'face');
  }
  /* 一份文书里要画的都画完了:画本自己收回去,等玩家点到下一份有描述的文书再出来(canon G67)。
     sb.owe=这回打开以后确实有要画的;玩家自己翻开来看的不收。 */
  function sbAuto() {
    clearTimeout(sb.autoT); if (!sb.on || !sb.owe) return;
    sb.autoT = setTimeout(() => {
      if (!sb.on || !sb.owe || (sb.map && sb.map.busy())) return;
      if (sb.map && sb.view === 'line' && sb.map.left()) { if (!sb.map.leftHere()) sb.map.show(true); return; }   // 另一页地图上还有要描的:翻过去
      if (sb.doc && sbDocIds(sb.doc).length) return;
      if (sb.view === 'face' && sb.doc && sb.map && sb.map.printDoc(smCur(), sb.doc)) { sbView('line'); return; }
      sbClose();
    }, 1600);
  }
  function sbClose() {
    if (!sb.on) return;
    /* 什么都没画就把画本关了:这份文书的引导先作废,等它重新回到最上面再说(canon G73) */
    try { if (sb.doc && sb.api && sb.api.steps().some(x => sbHere(x) && x.doc === sb.doc && !x.done && !sb.api.progress(x.id))) sbCueOff[sb.doc] = true;
          if (sb.doc && sb.map && sb.map.leftHere && sb.map.leftHere()) sbCueOff[sb.doc] = true; } catch (e) {}
    sb.on = false; sb.owe = false; clearTimeout(sb.autoT); if (sb.map) sb.map.show(false); sb.api.close(); canvas.classList.remove('sb-on'); sbTabTxt(); if (sb.tab) sb.tab.classList.remove('cue');
    d2WorldEl.classList.add('panning'); d2WorldEl.classList.remove('panl'); clearTimeout(sbOpen.t); sbOpen.t = setTimeout(() => { if (d2WorldEl) d2WorldEl.classList.remove('panning'); }, 720);
  }
  canvas.addEventListener('click', e => {                    // 镜头移到左边时:点右边的桌面=合上本子移回来
    if (!sb.on) return; const t = e.target; if (t.closest && t.closest('#sBook, #sShelf, #sTab, .qb-dog')) return;
    if (t.closest && t.closest('.d2-look-right, .d2-look-left, .d2-look-tab')) return;    // 去门/窗/抬头:镜头函数自己先滑回桌面,再转过去
    if (t.closest && t.closest('#qTab')) { sbClose(); return; }   // 点的是「事件簿 ▲」/门窗/线人本:合上本子,这一下照常生效,不吃掉
    if (deskBack(t)) return;   // 刚拖完文书/邮筒松手的那一下不算点桌面
    e.stopPropagation(); sbClose();
  }, true);
  window.addEventListener('resize', () => { if (sb.on) sb.api.putBack(); });
  /* 便笺覆盖层:线人的来信/回信。附件录进事件簿。 */
  function askNote(note, attaches, onDone) {
    const ov = document.createElement('div'); ov.id = 'askNote';
    ov.style.cssText = 'position:fixed;inset:0;z-index:82;background:rgba(18,14,10,.82);display:flex;align-items:center;justify-content:center;opacity:0;transition:opacity .45s';
    const esc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const paras = String(MP.L(note.body) || '').split('\n').map(p => '<p style="margin:0 0 .7em;text-indent:0">' + esc(p) + '</p>').join('');
    const at = (attaches || []).map(x => '<div style="display:flex;align-items:center;gap:10px;margin-top:8px;padding:8px 12px;border:1px solid #cdb98e;border-radius:6px;background:#efe3c2"><span style="background:#9a2f22;color:#f6ead0;border-radius:4px;padding:2px 7px;font-size:13px">附</span><span>' + esc(x.head) + '</span><span style="margin-left:auto;font-size:12px;color:#7a6a4a">已归入事件簿</span></div>').join('');
    ov.innerHTML = '<div style="width:min(92vw,720px);max-height:86vh;overflow:auto;background:linear-gradient(180deg,#f6ecd2,#eadbb6);color:#2e241a;border-radius:6px;box-shadow:0 30px 80px rgba(0,0,0,.6);padding:34px 40px 26px;font-size:19px;line-height:1.75;transform:rotate(-.4deg)">' +
      '<div style="font-size:13px;letter-spacing:.3em;color:#9a2f22;margin-bottom:10px">' + esc(note.tag || '线人来信') + '</div>' +
      '<div style="margin-bottom:.8em">' + esc(MP.L(note.to) || '') + '</div>' + paras +
      '<div style="text-align:right;margin-top:.4em">' + esc(MP.L(note.sign) || '') + '</div>' + at +
      '<div style="text-align:center;margin-top:20px"><button id="askNoteOk" style="padding:9px 30px;border-radius:8px;border:1px solid #7a5a2a;background:#3a2414;color:#f0e0bf;font-size:16px;cursor:pointer">收好 →</button></div></div>';
    document.body.appendChild(ov); void ov.offsetWidth; ov.style.opacity = '1';
    (attaches || []).forEach(x => { try { if (window.EventBook && EventBook.deliver) EventBook.deliver(x); } catch (e) {} });
    ov.querySelector('#askNoteOk').onclick = () => { ov.style.opacity = '0'; setTimeout(() => { if (ov.parentNode) ov.parentNode.removeChild(ov); if (onDone) onDone(); }, 420); };
  }
  /* 回信到:把 from 卷的回信摆出来,清掉待回信。 */
  function askReplyShow(from, onDone) {
    const a = seizeWrap(VOLUMES[from] && VOLUMES[from].ask, window.MP_ACTIVE_CASE || 1, from);
    askClearPending();
    if (!a || !a.reply) { if (onDone) onDone(); return; }
    qbAutoFile('c' + (window.MP_ACTIVE_CASE || 1) + 'v' + from);
    askNote(Object.assign({ tag: '线人回信' }, a.reply), a.attaches || [], onDone);
  }
  /* 几格戏(宗与宗之间,是莱昂的一场梦):
     画面先黑下去 → 亮起来已经在壁炉前(镜头在黑场里摆好,不让人看见转身) → 这一宗的文书一份份落进火里,
     里面用得上的东西随着烟升上来 → 镜头跟着烟转到窗前,烟在窗台上凝成线索 → 在窗上摆 → 演完再黑下去,接回原来的终局。
     墙上收摘抄条那一步(EventBook.collect)留着没删,数据里给 collect:true 才走;mode='window' 是调试用的,直接到窗前翻摘抄条。 */
  function wpBlack(on, ms, then) {
    if (!on && window.__mpLeaving) return;   // 正要换到下一宗:黑场不再揭开
    let b = $('wpBlack');
    if (!b) { b = document.createElement('div'); b.id = 'wpBlack'; b.style.cssText = 'position:fixed;inset:0;z-index:78;background:#000;opacity:0;pointer-events:none;transition:opacity .9s ease'; document.body.appendChild(b); void b.offsetWidth; }
    b.style.transitionDuration = (ms || 900) + 'ms'; b.style.pointerEvents = on ? 'auto' : 'none'; b.style.opacity = on ? '1' : '0';
    if (then) setTimeout(then, (ms || 900) + 60);
  }
  /* 黑场里把镜头直接摆到某个姿态,不播转动 */
  function d2Snap(fn) { const tr = d2WorldEl.style.transition, cp = canvas.style.transition; d2WorldEl.style.transition = 'none'; canvas.style.transition = 'none'; fn(); void d2WorldEl.offsetWidth; d2WorldEl.style.transition = tr; canvas.style.transition = cp; }
  let wpCtl = null;                                      // 格子戏正在演时的调试把手(跳步/速通)
  function playWindowPlay(data, onDone, mode) {
    if (!window.MP_WINPLAY || !d2WorldEl || !$('d2Win')) { if (onDone) onDone(); return; }
    const docOf = id => { const m = (data.docs || []).find(d => d.id === id) || {}, V = VOLUMES[m.vol != null ? m.vol : data.vol] || {};
      if (m.attach) { const x = ((V.ask || {}).attaches || []).find(a => a.head === m.head); return x ? { id: id, kind: 'news', title: { zh: m.head, en: '' }, headKey: m.head, paras: String(x.text || '').split('\n').filter(Boolean).map(t => ({ zh: t, en: '' })) } : null; }   // 线人随信附来的那几张:不在各卷文书里,照附件的字现拼一份
      return (V.docs || []).find(d => d.id === (m.doc || id)); };
    const titleOf = d => d ? (d.headKey != null ? d.headKey : String(MP.L(d.title) || '').replace(/<[^>]+>/g, '')) : '';
    /* 有信多一件:docs 里 attach:true 的是线人回信的附件,只有玩家真收到过那封回信(附件进过事件簿)才算数;
       信被来人带走、回信成了白纸的,这一件就没有,戏照常演完。window.MP_WP_LETTERS='all'|'none' 仅供调试。 */
    const gotDoc = m => !m.attach || m.always || (window.MP_WP_LETTERS === 'all' ? true : window.MP_WP_LETTERS === 'none' ? false : !!(window.EventBook && EventBook.hasDelivered && EventBook.hasDelivered(m.head)));
    const lit = (data.docs || []).filter(m => gotDoc(m) && (data.picks || []).some(k => k.doc === m.id));            // 有东西可提炼的那几份
    const off = Object.keys(data.pieces || {}).filter(p => { const ks = (data.picks || []).filter(k => k.piece === p); return ks.length && ks.every(k => !lit.some(m => m.id === k.doc)); });   // 没到手的信里的那几件
    hideTip(); canvas.classList.add('wp-on');
    /* 进度进存档:这出戏一开场就在存档里记一笔,演到哪存到哪;刷新/退出后回来(mode='resume')接着演,不掉回空桌面 */
    const sv = mode === 'resume' ? (wpLoad() || {}) : null;
    if (!sv) wpSave({});
    let dead = false;                                    // 速通整出格子戏以后:还在路上的那些定时(转身、开演)一律作废
    const closeWall = () => { if (window.EventBook && EventBook.collect) EventBook.collect(null); const bar = $('wpCollect'); if (bar) bar.remove(); const m = $('eb-modal'); if (m) m.classList.remove('show'); };
    const finish = () => wpBlack(true, 900, () => {                                                      // 梦醒:黑下去,镜头在黑场里放回桌面
      d2Snap(() => { if (d2Cam === 'left') d2LookSide('left', false, true); else if (d2Cam !== 'desk') d2Look(false, true); });
      canvas.classList.remove('wp-on', 'wp-dream'); if (onDone) onDone(); setTimeout(() => wpBlack(false, 900), 250);
    });
    const play = have => { if (dead) return; MP_WINPLAY.start(data, { canvas, doc: docOf, have, off, saved: sv, save: wpSave,
      vols: VOLUMES.map((v, i) => ({ no: '卷' + '一二三四五'[i], docs: (v.docs || []).filter(d => (v.correct || {})[d.id] !== 'reject').map(d => ({ id: d.id, title: titleOf(d) })) })),          // 宗一:窗下黑洞里的柜子,本宗入了簿的文书都在(弃置的不在)
      card: (vi, id) => { const d = (VOLUMES[vi].docs || []).find(x => x.id === id); if (!d) return null; const c = document.createElement('div');
        c.className = 'file in-read desk ' + (d.kind === 'ticket' ? 'card-ticket' : 'card-letter') + ' k-' + d.kind + ' doc-' + d.id; c.innerHTML = cardInnerHTML(d);
        c.style.cssText = 'position:relative;left:0;top:0;width:' + DCARD_W + 'px;height:auto;transform:none;transition:none;pointer-events:none;';
        const a = c.querySelector('.file-inner'), b = c.querySelector('.f-scroll'); if (a) a.style.cssText = 'position:relative;inset:auto;height:auto;overflow:visible;'; if (b) b.style.cssText = 'flex:none;max-height:none;height:auto;overflow:visible;-webkit-mask-image:none;mask-image:none;'; return c; },
      onDone: () => { wpCtl = null; wpSave({ done: 1 }); finish(); } }); };
    /* 调试面板:跳步=替玩家填一步(墙上收摘抄条那一段=一键收齐);速通本卷=整出格子戏不演了,直接黑场醒来,接后面正常的转场换宗 */
    wpCtl = {
      step: () => { const all = document.querySelector('#wpCollect .wc-all'); if (all && !all.disabled) { all.click(); return 'collect'; } return MP_WINPLAY.busy() ? MP_WINPLAY.step() : 'wait'; },
      skip: () => { if (dead) return false; dead = true; wpCtl = null; wpSave({ done: 1 }); try { MP_WINPLAY.stop(); } catch (e) {} closeWall(); wpBlack(true, 900, () => { if (d2Cam === 'back') d2Snap(() => d2LookBack(false)); }); finish(); return true; }
    };
    if (mode === 'window') { closeWall(); d2Look(false, true); setTimeout(() => { d2LookSide('left', true, true); setTimeout(() => play(null), 1900); }, 1750); return; }
    const toWindow = have => { if (dead) return; d2LookBack(false); d2LookSide('left', true, true); setTimeout(() => play(have), 1900); };   // 字已经全飘出画面,这时才转身;转到窗前它们已经在窗下
    /* 梦:黑场 → 壁炉 → 整宗的文书烧掉 */
    const dream = () => wpBlack(true, 900, () => {
      if (dead) return;
      closeWall(); canvas.classList.add('wp-dream');
      d2Snap(() => { if (d2Cam === 'left' || d2Cam === 'right') d2LookSide(d2Cam, false, true); d2LookBack(true); });
      const papers = []; VOLUMES.forEach((v, vi) => (v.docs || []).forEach(d => { const m = (data.docs || []).find(x => (x.vol != null ? x.vol : data.vol) === vi && (x.doc || x.id) === d.id); papers.push({ title: titleOf(d), id: m && lit.indexOf(m) >= 0 ? m.id : null }); }));
      lit.forEach(m => { if (m.attach) papers.push({ title: m.head || MP.L(m.no), id: m.id }); });   // 线人回信附进事件簿的那几张,不在各卷文书里,另外投进火
      MP_WINPLAY.hearth(data, { canvas, dream: true, papers, onDone: toWindow });
      setTimeout(() => wpBlack(false, 1400), 350);
    });
    if (sv) {
      /* 接着演:已经到过窗前的(存了凭据/站数)黑场里直接把镜头放到窗前;还在梦里烧文书那一段的,从梦重新来 */
      if (!(sv.have || sv.line > 0)) { dream(); return; }
      closeWall(); canvas.classList.add('wp-dream');
      wpBlack(true, 1, () => { if (dead) return;
        d2Snap(() => { if (d2Cam === 'right') d2LookSide('right', false, true); else if (d2Cam !== 'desk' && d2Cam !== 'left') d2Look(false, true); if (d2Cam !== 'left') d2LookSide('left', true, true); });
        setTimeout(() => { play(sv.have || null); setTimeout(() => wpBlack(false, 900), 350); }, 300); });
      return;
    }
    if (!data.collect || !lit.length || !window.EventBook || !EventBook.collect || !EventBook.onWall()) { dream(); return; }
    /* (可选)先在事件簿墙上收摘抄条,收齐后转身到壁炉一张张投 */
    const begin = () => {
      const want = lit.map(m => titleOf(docOf(m.id))).filter(Boolean), got = new Set();
      const bar = document.createElement('div'); bar.id = 'wpCollect';
      bar.innerHTML = '<div class="wc-ask"></div><div class="wc-row"><span class="wc-n"></span><button class="wc-all">一键收齐</button></div>';
      canvas.appendChild(bar); bar.querySelector('.wc-ask').textContent = MP.L(data.ask) || '';
      const found = EventBook.collect({ titles: want, onPick: (ts) => { ts.forEach(t => got.add(t)); try { SFX.paper(); } catch (e) {} upd(); } });
      want.forEach(t => { if (found.indexOf(t) < 0) got.add(t); });                                     // 墙上没有方块的(没入簿的件)直接算收下
      let left = false;
      function upd() {
        bar.querySelector('.wc-n').textContent = '亮着的文书用得上，点一份抄一张摘抄条。　摘抄条 ' + got.size + ' / ' + want.length;
        if (got.size >= want.length && !left) { left = true; bar.querySelector('.wc-all').disabled = true;
          setTimeout(() => { closeWall(); d2LookBack(true); setTimeout(() => MP_WINPLAY.hearth(data, { canvas, slips: lit, onDone: toWindow }), 1800); }, 900); }
      }
      bar.querySelector('.wc-all').onclick = () => EventBook.collectAll();
      upd(); requestAnimationFrame(() => bar.classList.add('in'));
    };
    if (d2Cam === 'wall') begin(); else { d2Look(true, true); setTimeout(begin, 1750); }
  }
  function playOutroCloze(data, onDone) {
    if (!window.MP_RESTORE) { if (onDone) onDone(); return; }
    const ov = document.createElement('div'); ov.id = 'outroCloze';
    ov.style.cssText = 'position:fixed;inset:0;z-index:80;background:rgba(18,14,10,.95);display:flex;align-items:center;justify-content:center;opacity:0;transition:opacity .55s';
    const box = document.createElement('div');
    box.style.cssText = 'width:min(92vw,760px);max-height:90vh;overflow:auto;padding:4px';
    ov.appendChild(box); document.body.appendChild(ov);
    void ov.offsetWidth; ov.style.opacity = '1';
    MP_RESTORE.mount(data, { L: MP.L, container: box, onDone: function () {
      ov.style.opacity = '0';
      setTimeout(function () { try { MP_RESTORE.unmount(); } catch (e) {} if (ov.parentNode) ov.parentNode.removeChild(ov); if (onDone) onDone(); }, 600);
    } });
  }

  function showComplete() {
    if (window.MP_TRIAL && MP_TRIAL.active && MP_TRIAL.active()) { MP_TRIAL.unmount(); courtRoom(false); }   // 质证法庭卷:封缄前先卸掉庭审覆盖层(正常末节/速通同一出口)
    if (rereadActive) { showRereadComplete(); return; }          // 重阅通关 → 照播该卷结局 → 回总览（不换卷、不终局）
    if (replayMode) {                                            // 重试引导通关 → 照播卷一过场，再回到玩家当前进度（不再静默跳过过场）
      // 落点 = 玩家「当前进度前沿」(第一个未完成卷)——即其最后操作的那一步局面；全通关则回到重试引导前所在卷。
      // 重试引导只是回看卷一，不改变进度：无论从哪一卷发起，都回到当前进度卷（含其半成品/沙盘状态）。
      let dest = -1; for (let i = 0; i < VOLUMES.length; i++) { if (!completedSet.has(i)) { dest = i; break; } }
      if (dest < 0) dest = (replayReturnVol != null && replayReturnVol >= 0 && replayReturnVol < VOLUMES.length) ? replayReturnVol : 0;
      replayMode = false; replayReturnVol = null;
      try { localStorage.setItem(TUT_SEEN_KEY, '1'); } catch (e) {}
      const rInter = VOL.interlude, rArch = state.vol, rDest = dest;
      sealHandoff(rArch, () => {
        const loadNext = () => (rDest === 0 ? loadVolume(0) : showVolumeTitle(rDest, () => loadVolume(rDest)));   // 回卷一不铺标题卡；去后续卷(含沙盘)则先溶显卷名
        if (rInter && rInter.talk) setTimeout(() => playTalk(rInter, loadNext, null, rDest === window.MP_SANDBOX_VOL), 220);
        else if (rInter) setTimeout(() => playInterlude(rInter, loadNext, null, rDest === window.MP_SANDBOX_VOL), 220);
        else setTimeout(loadNext, 240);
      });
      return;
    }
    const archIdx = state.vol;                                   // 本卷序号（resetDesk 不改 vol）
    const inter = VOL.interlude;                                 // 本卷读毕的法官独白
    // 蜡封 / 印章不在此清除：让盖好的封印一路留到过场把画面盖住之后，再由 loadVolume（幕后换卷·此时画面已黑）或场景卸载抹去，
    // 杜绝「收起总览 → 过场覆盖」之间那一下眨眼式的消失。
    sealHandoff(archIdx, () => proceedAfterSeal(archIdx, inter, 220));
  }

  /* 终局：法官窗口色差抖动（模拟头晕）→ 退出到镜后文档 */
  function runOutro(outro) {
    /* 这一宗后面接着下一宗(ending.next=宗号):不演「眩晕→镜后」,黑场后直接开下一宗 */
    if (outro && outro.next) {
      window.__mpLeaving = true;
      const go = () => { try { persist(); } catch (e) {} window.location.href = 'archive.html?case=' + outro.next + '&_=' + Date.now(); };
      /* 有 passage 的先演符号串场(圆、三角、眼神),演完合着眼换页 */
      wpBlack(true, 900, () => { if (outro.passage && window.MP_PASSAGE) MP_PASSAGE.play(outro.passage, { sfx, onDone: go }); else go(); });
      return;
    }
    /* 配了 passage 的宗不再演眩晕(用户 2026-11-30):符号串场演完,合着眼去 ending.href */
    if (outro && outro.passage && window.MP_PASSAGE) {
      window.__mpLeaving = true;
      try { const bgm = document.getElementById('bgm'); if (bgm && !bgm.paused) { const v0 = bgm.volume, t0 = performance.now(); (function fade() { const k = Math.min(1, (performance.now() - t0) / 3000); try { bgm.volume = v0 * (1 - k); } catch (e) {} if (k < 1) requestAnimationFrame(fade); })(); } } catch (e) {}
      wpBlack(true, 900, () => MP_PASSAGE.play(outro.passage, { sfx, onDone: () => { try { persist(); } catch (e) {} __mpNav(/mirror/.test(outro.href) ? 'mirror' : 'opening', outro.href); } }));
      return;
    }
    const cine = $('cine');
    cine.classList.add('active', 'scene-on', 'reveal', 'eyes-open', 'dizzy');
    const skip = cine.querySelector('.cine-skip'); if (skip) skip.style.display = 'none';
    // 转场音频衔接：眩晕升起的同时让归档 BGM 缓缓淡出，至切到镜后时归零，
    // 与镜后 BGM 的淡入交叠，避免曲目硬切（iframe 卸载会瞬间掐断声音）。
    try {
      const bgm = document.getElementById('bgm');
      if (bgm && !bgm.paused) {
        const v0 = bgm.volume, T = 2500 + 760, t0 = performance.now();
        (function fade(){
          const k = Math.min(1, (performance.now() - t0) / T);
          try { bgm.volume = v0 * (1 - k); } catch (e) {}
          if (k < 1) requestAnimationFrame(fade); else { try { bgm.pause(); } catch (e) {} }
        })();
      }
    } catch (e) {}
    // 五卷皆封缄·终局：字幕出完 → 眩晕升起 → 顶峰停留后自动转场进入镜后（不等待点击）
    setTimeout(() => {
      // 衔接镜后：只去掉 reveal，让整个眼层（含鬼影）一起匀匀淡到黑；
      // 保留 dizzy/eyes-open，睁眼底图·词条·字幕始终隐藏，不再闪回。
      cine.classList.remove('reveal');
      setTimeout(() => __mpNav('mirror', outro.href), 760);
    }, 2500);  // 鬼影总时长 2.5s（升起+顶峰），随后自动落黑切场
  }

  /* ===========================================================
     法官闭眼转场：眨眼黑场 → 眼部特写 + 逐行独白 → 再眨眼 → 新卷桌面
     loadNext 在第二次黑场（眼睑合拢）时调用，于幕后换好新卷再睁开。
     =========================================================== */
  /* ===========================================================
     卷末对谈幕：复用开场的「主审法官办公室」场景（庭长 × 莱昂）
     数据为 interlude.talk[]；点击逐句推进，末句后淡出 → 幕后换卷 → 新卷桌面
     =========================================================== */
  /* 台词出字(两头→中间墨染)公用：把容器内每个文字逐字包 span(保留 <em>)，及首尾→中间的成对顺序 */
  function dlgWrapChars(container) {
    var spans = [], tns = [], w = document.createTreeWalker(container, NodeFilter.SHOW_TEXT), n;
    while (n = w.nextNode()) tns.push(n);
    tns.forEach(function (t) { var f = document.createDocumentFragment(), s = t.nodeValue, i;
      for (i = 0; i < s.length; i++) { var sp = document.createElement('span'); sp.className = 'ink-c'; sp.textContent = s[i]; f.appendChild(sp); spans.push(sp); }
      t.parentNode.replaceChild(f, t); });
    return spans;
  }
  function playTalk(inter, loadNext, outro, navAway) {
    if (cineBusy) return; cineBusy = true;
    const myTok = ++cineToken;   // 本次过场纪元；被 cancelCine() 作废后，下方 advance/finish 立即失效
    // 对谈幕：BGM 淡出，别让上一卷的音乐压着对白（去沙盘等换页目标由新页自己的 BGM 接管）
    (function(){ var b = $('bgm'); if (!b) return; var from = b.volume, t0 = performance.now();
      (function s(){ var k = Math.min(1, (performance.now() - t0) / 1200); try { b.volume = from * (1 - k); } catch (e) {} if (k < 1) requestAnimationFrame(s); })(); })();
    const wrap = $('talk'), line = $('tkLine'), plate = $('tkPlate'),
          role = $('tkRole'), nm = $('tkName'), next = $('tkNext'),
          pC = $('tkChief'), pL = $('tkLeri'), pK = $('tkClerk'), choicesEl = $('tkChoices'),
          tkBack = $('tkBack'), tkFwd = $('tkFwd');
    const SC = inter.talk || [];
    const hasClerk = SC.some(function (l) { return l.who === 'clerk'; });
    wrap.classList.toggle('with-clerk', hasClerk);   // 书记员登场 → 左位换占位立绘、隐去庭长
    if (pC) pC.style.display = inter.hideChief ? 'none' : '';   // #10 inter.hideChief:整幕撤掉左边庭长立绘(左位留空),每次按旗标自复位
    (function () {   // 开幕即清空中间文书层：换卷为 SPA 重渲染(非整页刷新)，上一卷过场遗留的 solo/pair 类与卡片必须先归零
      var pd0 = $('tkDoc');
      if (pd0) { pd0.classList.remove('show', 'solo', 'pair', 'pair-on'); delete pd0.dataset.solo; pd0.innerHTML = ''; }
    })();
    if (line) line.innerHTML = '';                 // 开幕即清空台词行：否则上一段对谈末句(如卷一「有劳了。」)会在本段对谈首句打字前闪现一下
    if (next) next.classList.remove('show');        // 同理清掉上段遗留的「点击继续」提示
    // 案号印章已从对话框移除（对话框内只保留台词与铭牌）
    let idx = -1, typing = false, timer = null, over = false, revTimers = [];   // revTimers：乱序晕开的逐字定时器；timer：本句"晕染全部结束"的收尾定时器
    let pendingGoto = null, choosing = false, curText = '';   // 分支：pendingGoto=选完待跳的节点 id；choosing=选项展示中(点空白不推进)；curText=当前正在打的文本
    let clerkName = null;   // 书记员铭牌名：默认显示「书记员」，某句 reveal 后改显其姓名并保持
    let hist = [], hi = -1;   // 回看：hist=已显示台词快照栈；hi=-1 实时态，否则为正在回看的下标
    let curDemo = null;   // ① 当前生效的中间演示描述(随台词记录，回看时据此静态重现对应文件)
    function idxOfId(id) { for (var i = 0; i < SC.length; i++) if (SC[i] && SC[i].id === id) return i; return -1; }

    function speak(l) {
      const leri = l.who === 'leri';
      const clerk = l.who === 'clerk';
      role.textContent = l.role ? MP.L(l.role) : (leri ? MP.t('talk.roleLeri') : clerk ? MP.t('talk.roleClerk') : MP.t('talk.roleChief'));   // l.role 覆盖(如宗三过场的饥荒幸存者)
      if (clerk && l.reveal) clerkName = MP.L(l.reveal);   // 该句自报姓名 → 记住书记员名字，之后各句保持
      nm.textContent = l.name ? MP.L(l.name) : (leri ? MP.t('talk.nameLeri') : clerk ? (clerkName || MP.t('talk.nameClerk')) : MP.t('talk.nameChief'));   // l.name 覆盖
      // 姓名揭示动效：仅在触发 reveal 的那句给铭牌加 name-reveal（重排强制重放动画）；其余句移除
      if (clerk && l.reveal) { plate.classList.remove('name-reveal'); void plate.offsetWidth; plate.classList.add('name-reveal'); }
      else plate.classList.remove('name-reveal');
      // 书记员报名前：铭牌保持"有名字时"的尺寸(clerk 固定宽 + 小字行占位隐藏)，只在大字位显「书记员」、小字位留空；报名后恢复小字角色+大字人名
      plate.classList.toggle('clerk', clerk);
      plate.classList.toggle('anon', clerk && !clerkName);
      plate.classList.toggle('leri', leri);
      pL.classList.toggle('on', leri);
      pC.classList.toggle('on', !leri && !clerk);
      if (pK) pK.classList.toggle('on', clerk);
      wrap.classList.toggle('turn-leri', leri);   // 莱昂发言 → 对话移到他自己（右侧）铭牌下方
      showDemo(l);                                 // 台词提及的文书/格子：调出中间演示（无则收起）
      if (l.dock && window.DossierDock) {   // 「案卷总览」探头牌在过场里滑下现形，可拉出/收回(沿用原 DossierDock)
        canvas.classList.add('dock-over-talk');
        if (DossierDock.refresh) DossierDock.refresh();
        if (DossierDock.peek) DossierDock.peek();
      }
    }
    let flipT = null;
    function docById(id) { return DOCS.find(function (x) { return x.id === id; }); }
    function thumbHTML(d) {   // 阅读态卡片：正文不截顶，交由 pager 干净分页(整页，不半截)
      return '<div class="file in-read ' + (d.kind === 'ticket' ? 'card-ticket' : 'card-letter') + ' k-' + d.kind + '">' + cardInnerHTML(d) + '</div>';
    }
    // 红线标注：把 root 内命中任一关键词的文字加下划红线（中英关键词；kws 由台词的 mark 指定）
    const PROMO_KWS = ['升任', '海军中尉', 'Naval Lieutenant', 'promotion', 'promoted'];
    function markKeywords(root, kws) {
      (kws || PROMO_KWS).forEach(function (kw) {
        const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
        const hits = []; let tn;
        while ((tn = w.nextNode())) {
          if (tn.nodeValue.indexOf(kw) >= 0 && !(tn.parentNode && tn.parentNode.classList && tn.parentNode.classList.contains('tk-mark'))) hits.push(tn);
        }
        hits.forEach(function (node) {
          const i = node.nodeValue.indexOf(kw); if (i < 0) return;
          const mid = node.splitText(i); mid.splitText(kw.length);
          const span = document.createElement('span'); span.className = 'tk-mark'; span.textContent = mid.nodeValue;
          mid.parentNode.replaceChild(span, mid);
        });
      });
    }
    // 聚焦单封：翻到署名页 → 放大聚焦到署名
    // 通用「羽化矩形聚焦条」：底层卡片压暗保留，叠一条羽化矩形窗**就地**框住目标(不缩放、不挪动到中间)。
    // 目标已由前面的滚动/翻页落到该处；此处只做「就地强调」。可复用于任意卡片+目标。
    function focusStrip(card, target) {
      if (!card || !target) return;
      const inner = card.querySelector('.file-inner'); if (!inner) return;
      const cr = card.getBoundingClientRect();
      const sc = cr.width / card.offsetWidth || 1;   // 卡片自身缩放(solo 下为 1.5)
      const tr = target.getBoundingClientRect();
      const tcy = (tr.top + tr.height / 2 - cr.top) / sc;   // 署名中心(卡片本地)
      const th = tr.height / sc;
      const W = card.offsetWidth, H = card.offsetHeight;
      const bandH = Math.min(H, th + 24);   // 收紧留白：署名行高 + 上下各约 12px(其中约 10px 羽化)
      const bandTop = Math.max(0, Math.min(H - bandH, tcy - bandH / 2));
      card.classList.add('focusing');
      const band = document.createElement('div'); band.className = 'tk-focusband';
      band.style.left = '0px'; band.style.top = bandTop + 'px'; band.style.width = W + 'px'; band.style.height = bandH + 'px';
      const clip = document.createElement('div'); clip.className = 'tk-focusclip';
      const clone = inner.cloneNode(true);
      clone.style.position = 'absolute'; clone.style.left = '0'; clone.style.top = '0';
      clone.style.width = W + 'px'; clone.style.height = H + 'px'; clone.style.filter = 'none';
      clip.appendChild(clone);
      clip.style.transform = 'none';
      clip.style.left = '0px'; clip.style.top = (-bandTop) + 'px';   // 就地对齐(不放大、不挪中间)
      band.appendChild(clip);
      card.appendChild(band);
      const os = inner.querySelector('.f-scroll'), csn = clone.querySelector('.f-scroll');
      if (os && csn) csn.scrollTop = os.scrollTop;   // 克隆继承署名页滚动位置
      requestAnimationFrame(function () { band.classList.add('show'); });
    }
    // 连翻到最后一页：逐页换页(pager 交叉淡切) + 内容 rotateY 翻转动画，riffle 到署名页后回调
    function riffleToLast(card, done) {
      const info0 = MPPager.info(card); let i = info0.i; const n = info0.n;
      if (n <= 1) { done && done(); return; }
      const inner = card.querySelector('.file-inner');
      (function step() {
        if (!card.isConnected) return;
        if (i >= n - 1) { done && done(); return; }
        MPPager.turn(card, 'R');                 // 换到下一页(交叉淡切)
        if (inner) { inner.classList.remove('tk-turning'); void inner.offsetWidth; inner.classList.add('tk-turning'); }   // 纸张翻转动画
        i++;
        flipT = setTimeout(step, 440);           // 连翻节奏
      })();
    }
    function flipToSign(pd) {
      const card = pd.querySelector('.file'); if (!card || !window.MPPager) return;
      MPPager.build(card);
      let tries = 0;
      (function wait() {                        // 等分页测量完成(build 是异步 RAF 稳定循环)
        if (!card.isConnected) return;
        const info = MPPager.info(card);
        if (info.n > 1 || tries++ > 40) {
          riffleToLast(card, function () {
            setTimeout(function () {
              const sign = card.querySelector('.f-sign') || card.querySelector('.f-body > :last-child');
              if (sign) focusStrip(card, sign);   // 翻到署名页 → 就地羽化条框住署名
            }, 360);
          });
        } else { flipT = setTimeout(wait, 60); }
      })();
    }
    // 目标元素落在分页的第几页：按其在滚动内容里的顶部(去卡片缩放)对照 __pages 起点
    function pageOf(card, el) {
      const sc = card.querySelector('.f-scroll'); if (!sc || !sc.__pages || !el) return 0;
      const scR = sc.getBoundingClientRect(), elR = el.getBoundingClientRect();
      const scaleY = (scR.height / sc.offsetHeight) || 1;
      const y = (elR.top - scR.top) / scaleY + sc.scrollTop;   // el 顶在滚动内容中的位置
      const pages = sc.__pages;
      for (let i = pages.length - 1; i >= 0; i--) { if (y >= pages[i] - 4) return i; }
      return 0;
    }
    // 逐页翻到目标页：往后 'R'、往前 'L'，到位后回调。② 只用交叉淡切换页，不再叠 rotateY 翻转(去掉聚光时的「书页抖动」)
    function turnTo(card, target, done) {
      (function step() {
        if (!card.isConnected) return;
        const ci = MPPager.info(card).i;
        if (ci === target) { done && done(); return; }
        MPPager.turn(card, target > ci ? 'R' : 'L');   // 交叉淡切，无翻转抖动
        flipT = setTimeout(step, 300);
      })();
    }
    // ④第一句：跳到署名页(不翻页动画) → 从无到有聚光署名
    function signNow(pd) {
      const card = pd.querySelector('.file'); if (!card || !window.MPPager) return;
      MPPager.build(card); let tries = 0;
      (function wait() {
        if (!card.isConnected) return;
        const info = MPPager.info(card);
        if (info.n > 1 || tries++ > 40) {
          const sign = card.querySelector('.f-sign') || card.querySelector('.f-body > :last-child');
          MPPager.show(card, pageOf(card, sign));   // 直接翻到署名页，无翻页过程
          setTimeout(function () { if (sign) focusStrip(card, sign); }, 260);
        } else { flipT = setTimeout(wait, 60); }
      })();
    }
    // ⑨通用聚光：单封 solo 卡上，翻到目标字段所在页 → 就地聚光该字段(如车票 .t-route)
    function spotOn(pd, sel) {
      const card = pd.querySelector('.file'); if (!card || !sel) return;
      if (window.MPPager) MPPager.build(card);
      setTimeout(function () {
        if (!card.isConnected) return;
        const t = card.querySelector(sel); if (!t) return;
        if (window.MPPager) { const info = MPPager.info(card); if (info.n > 1) MPPager.show(card, pageOf(card, t)); }
        focusStrip(card, t);
      }, 260);
    }
    // ④第二句：同一封信就地倒翻回「海军中尉」页 → 从无到有聚光
    function promoBack(pd) {
      const card = pd.querySelector('.file'); if (!card || !window.MPPager) return;
      const ob = card.querySelector('.tk-focusband'); if (ob) ob.remove();   // 清掉署名聚光带
      card.classList.remove('focusing');
      const em = card.querySelector('em') || card.querySelector('.tk-mark');
      turnTo(card, em ? pageOf(card, em) : 0, function () {
        setTimeout(function () {
          const e = card.querySelector('em') || card.querySelector('.tk-mark');
          if (e) focusStrip(card, e);
        }, 320);
      });
    }
    // ⑤第三句：现有 d3(莱奥波多信)左移，其后露出父亲的信(d1)，d1 落定后聚光「海军中尉」
    function revealPair(pd, newId) {
      if (flipT) { clearTimeout(flipT); flipT = null; }
      const old = pd.querySelector('.file');
      const ob = pd.querySelector('.tk-focusband'); if (ob) ob.remove();
      if (old) old.classList.remove('focusing');
      const d = docById(newId); if (!d) return;
      const neu = document.createElement('div');
      neu.className = 'file in-read ' + (d.kind === 'ticket' ? 'card-ticket' : 'card-letter') + ' k-' + d.kind + ' tk-newdoc';
      neu.innerHTML = cardInnerHTML(d);
      pd.classList.add('pair');
      pd.insertBefore(neu, pd.firstChild);         // 新信在 DOM 前 → 位于其后(被 d3 遮住)
      if (window.MPPager) MPPager.build(neu);
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        pd.classList.add('pair-on');               // 触发：d3 左移、d1 显形
        setTimeout(function () {                    // d3 落定后：聚光父亲信里的「海军中尉」
          markKeywords(neu, ['海军中尉', 'Naval Lieutenant']);
          const t = neu.querySelector('.tk-mark');
          if (t) focusStrip(neu, t);
        }, 720);
      }); });
    }
    // 对话过场中间演示：l.cell=关卡序号格特写；l.doc=文书卡（可数组）；l.focus='sign' 翻页聚焦署名；l.mark 红线标注
    function showDemo(l) {
      const pd = $('tkDoc'); if (!pd) return;
      if (l.reveal2) { curDemo = { t: 'pair', left: pd.dataset.solo || 'd3', right: l.reveal2 }; revealPair(pd, l.reveal2); return; }   // ⑤3：就地左移露出父亲的信(保持现有 d3)
      if (l.cell == null && !l.doc) return;   // 本句无新素材 → 保持当前，直到下一条素材出现才替换
      const ids = l.doc ? (Array.isArray(l.doc) ? l.doc : [l.doc]) : [];
      const soloFocus = ids.length === 1 && (l.focus === 'sign' || l.focus === 'signNow' || l.focus === 'promoBack' || l.focus === 'spot');
      // ④2：紧接第一句的同一封 d3 → 就地倒翻+聚光，不重渲染(保留翻页连续性)
      if (soloFocus && l.focus === 'promoBack' && pd.dataset.solo === ids[0] && pd.querySelector('.file')) {
        if (flipT) { clearTimeout(flipT); flipT = null; }
        curDemo = { t: 'solo', doc: ids[0], focus: 'promoBack', spotSel: l.spotSel };
        promoBack(pd); return;
      }
      if (flipT) { clearTimeout(flipT); flipT = null; }
      pd.classList.remove('solo', 'pair', 'pair-on'); pd.dataset.solo = '';
      if (l.cell != null && VOL.board && VOL.board.archives) {
        const arc = VOL.board.archives[l.cell];
        const ent = (CAT.entries || []).find(function (e) { return e.id === arc.entry; });
        pd.innerHTML = '<div class="tk-cellwrap">' +
            '<div class="tk-cellview dense">' +
              '<div class="node cell archive">' +
                '<div class="ring"></div>' +
                '<div class="acell-bignum hand-no">' + handNo(arc.no) + '</div>' +
              '</div>' +
              '<div class="tk-cell-name">' + (arc.role === 'start' ? '<i>' + MP.t('board.start') + '</i>' : arc.role === 'end' ? '<i>' + MP.t('board.end') + '</i>' : '') + (ent ? MP.L(ent.title) : '') + '</div>' +
            '</div>' +
          '</div>';
        const bn = pd.querySelector('.acell-bignum.hand-no'); if (bn) fitHandNo(bn, 120);   // 与真实格同法适配手写号
        if (l.spot) { const cv = pd.querySelector('.tk-cellview'); if (cv) setTimeout(function () { cv.classList.add('spot'); }, 420); }   // ⑨ 提示词聚光(压暗格号、点亮名牌)
        curDemo = { t: 'cell', idx: l.cell, spot: !!l.spot };
        requestAnimationFrame(function () { pd.classList.add('show'); });
        return;
      }
      if (soloFocus) {
        const d = docById(ids[0]);
        pd.classList.add('solo'); pd.dataset.solo = ids[0];
        pd.innerHTML = d ? '<div class="file in-read ' + (d.kind === 'ticket' ? 'card-ticket' : 'card-letter') + ' k-' + d.kind + '">' + cardInnerHTML(d) + '</div>' : '';
        curDemo = { t: 'solo', doc: ids[0], focus: l.focus, spotSel: l.spotSel };
        requestAnimationFrame(function () { pd.classList.add('show'); });
        if (l.focus === 'sign') setTimeout(function () { flipToSign(pd); }, 700);
        else if (l.focus === 'signNow') setTimeout(function () { signNow(pd); }, 620);
        else if (l.focus === 'promoBack') setTimeout(function () { promoBack(pd); }, 620);   // 兜底：未接上一句时
        else if (l.focus === 'spot') setTimeout(function () { spotOn(pd, l.spotSel); }, 620);   // ⑨ 聚焦指定字段(如车票起讫行)
        return;
      }
      pd.innerHTML = ids.map(function (id) { const d = docById(id); return d ? thumbHTML(d) : ''; }).join('');
      if (l.mark) markKeywords(pd, Array.isArray(l.mark) ? l.mark : null);   // mark 为数组→按其关键词；true→默认(晋升)
      if (window.MPPager) [].slice.call(pd.querySelectorAll('.file')).forEach(function (f) { MPPager.build(f); });   // 干净分页，正文不半截
      curDemo = { t: 'docs', ids: ids.slice(), mark: l.mark };
      requestAnimationFrame(function () { pd.classList.add('show'); });
    }
    // ① 回看静态重现：把某句生效时的中间演示，以「终态、无动效」重建到 tkDoc（翻页只跳、聚光即现、双封即位）
    function renderDemoStatic(demo) {
      const pd = $('tkDoc'); if (!pd) return;
      if (flipT) { clearTimeout(flipT); flipT = null; }
      pd.classList.remove('solo', 'pair', 'pair-on'); delete pd.dataset.solo;
      if (!demo) { pd.classList.remove('show'); pd.innerHTML = ''; return; }
      if (demo.t === 'cell') {
        if (!(VOL.board && VOL.board.archives)) { pd.innerHTML = ''; return; }
        const arc = VOL.board.archives[demo.idx];
        const ent = (CAT.entries || []).find(function (e) { return e.id === arc.entry; });
        pd.innerHTML = '<div class="tk-cellwrap"><div class="tk-cellview dense' + (demo.spot ? ' spot' : '') + '">' +
            '<div class="node cell archive"><div class="ring"></div><div class="acell-bignum hand-no">' + handNo(arc.no) + '</div></div>' +
            '<div class="tk-cell-name">' + (arc.role === 'start' ? '<i>' + MP.t('board.start') + '</i>' : arc.role === 'end' ? '<i>' + MP.t('board.end') + '</i>' : '') + (ent ? MP.L(ent.title) : '') + '</div>' +
          '</div></div>';
        const bn = pd.querySelector('.acell-bignum.hand-no'); if (bn) fitHandNo(bn, 120);
        pd.classList.add('show'); return;
      }
      if (demo.t === 'solo') {
        const d = docById(demo.doc);
        pd.classList.add('solo'); pd.dataset.solo = demo.doc;
        pd.innerHTML = d ? '<div class="file in-read ' + (d.kind === 'ticket' ? 'card-ticket' : 'card-letter') + ' k-' + d.kind + '">' + cardInnerHTML(d) + '</div>' : '';
        pd.classList.add('show');
        const sel = (demo.focus === 'signNow' || demo.focus === 'sign') ? '.f-sign' : demo.focus === 'promoBack' ? 'em' : demo.focus === 'spot' ? demo.spotSel : null;
        if (sel) spotStatic(pd, sel);
        return;
      }
      if (demo.t === 'pair') {
        const dL = docById(demo.left), dR = docById(demo.right);
        pd.classList.add('pair', 'pair-on');   // 先置终态类，再建元素 → 直接就位、无滑动
        pd.innerHTML =
          (dR ? '<div class="file in-read ' + (dR.kind === 'ticket' ? 'card-ticket' : 'card-letter') + ' k-' + dR.kind + ' tk-newdoc">' + cardInnerHTML(dR) + '</div>' : '') +
          (dL ? '<div class="file in-read ' + (dL.kind === 'ticket' ? 'card-ticket' : 'card-letter') + ' k-' + dL.kind + '">' + cardInnerHTML(dL) + '</div>' : '');
        if (window.MPPager) [].slice.call(pd.querySelectorAll('.file')).forEach(function (f) { MPPager.build(f); });
        pd.classList.add('show');
        const neu = pd.querySelector('.tk-newdoc');
        if (neu) spotStaticMark(neu, ['海军中尉', 'Naval Lieutenant']);
        return;
      }
      // docs
      pd.innerHTML = (demo.ids || []).map(function (id) { const d = docById(id); return d ? thumbHTML(d) : ''; }).join('');
      if (demo.mark) markKeywords(pd, Array.isArray(demo.mark) ? demo.mark : null);
      if (window.MPPager) [].slice.call(pd.querySelectorAll('.file')).forEach(function (f) { MPPager.build(f); });
      pd.classList.add('show');
    }
    // 静态聚光：建分页 → 跳到目标字段所在页(不翻页) → 就地聚光(回看用，无动效节奏)
    function spotStatic(pd, sel) {
      const card = pd.querySelector('.file'); if (!card) return;
      if (window.MPPager) MPPager.build(card);
      flipT = setTimeout(function () {
        if (!card.isConnected) return;
        const t = card.querySelector(sel); if (!t) return;
        if (window.MPPager) { const info = MPPager.info(card); if (info.n > 1) MPPager.show(card, pageOf(card, t)); }
        focusStrip(card, t);
      }, 200);
    }
    function spotStaticMark(card, kws) {
      if (!card) return;
      flipT = setTimeout(function () {
        if (!card.isConnected) return;
        markKeywords(card, kws);
        const t = card.querySelector('.tk-mark'); if (t) focusStrip(card, t);
      }, 200);
    }
    function type(text) {
      typing = true; curText = text; next.classList.remove('show');
      line.innerHTML = text;                                 // 先放最终 HTML(含 <em>)
      const spans = dlgWrapChars(line), n = spans.length;
      const STEP = (window.MP && MP.getLang() === 'en') ? 10 : 15, BLOOM = 550, win = n * STEP;   // 单字节奏：英文 10ms / 中文 15ms(英文按字母拆、字数多，节奏更快)；晕染动画 550ms；win=乱序铺开窗口
      revTimers.forEach(clearTimeout); revTimers = []; clearTimeout(timer);
      let maxDelay = 0;
      spans.forEach(sp => {
        const d = Math.random() * win;                       // ⑤ 不规则：每字在窗口内随机时刻晕开，像墨自然洇开
        if (d > maxDelay) maxDelay = d;
        revTimers.push(setTimeout(() => {
          sp.classList.add('ink-go');
          const ch = sp.textContent;                         // 出字声：标点/空白不发声（与开场一致）
          if (!/[\s　，。、；：“”‘’（）《》—…！？<>\/="]/.test(ch)) { try { if (window.SFX && SFX.typeKey) SFX.typeKey(-0.45 + Math.random() * 0.9); } catch (e) {} }
        }, d));
      });
      // 本句"算完" = 最后一字开始晕开 + 晕染时长；在此之前点击只补全本句、不推进(防误触)
      timer = setTimeout(() => { typing = false; hint(); }, maxDelay + BLOOM);
    }
    function hint() { next.textContent = ''; next.classList.remove('show'); }   /* 「继续办案」续接提示已删除；点击照常推进 */
    // ——— 回看（多步）：记录每句已显示台词的快照；◂ 往前看、▸ 返回；只读重显，不重放动效/音效 ———
    function record(who, text) { hist.push({ who: who, text: text, name: nm.textContent, role: role.textContent, anon: plate.classList.contains('anon'), demo: curDemo }); }
    function renderSnapshot(s) {
      revTimers.forEach(clearTimeout); revTimers = []; if (timer) clearTimeout(timer); typing = false;
      role.textContent = s.role; nm.textContent = s.name;
      plate.classList.toggle('anon', !!s.anon);
      plate.classList.toggle('leri', s.who === 'leri');
      plate.classList.toggle('clerk', s.who === 'clerk');
      plate.classList.remove('name-reveal');
      pL.classList.toggle('on', s.who === 'leri');
      pC.classList.toggle('on', s.who !== 'leri' && s.who !== 'clerk');
      if (pK) pK.classList.toggle('on', s.who === 'clerk');
      wrap.classList.toggle('turn-leri', s.who === 'leri');
      line.innerHTML = s.text;   // 只读重显：无打字机、无光标
      renderDemoStatic(s.demo);  // ① 中间演示随回看节点静态重现(回到该句对应的文件/聚光)
    }
    function updateNav() {
      if (!tkBack || !tkFwd) return;
      if (choosing || over) { tkBack.classList.remove('on'); tkFwd.classList.remove('on'); return; }
      var reviewing = hi !== -1;
      tkBack.classList.toggle('on', reviewing ? hi > 0 : hist.length >= 2);   // 还能往前看
      tkFwd.classList.toggle('on', reviewing);                                 // 回看态才有"返回"
    }
    function stepBack() {
      if (!hist.length || choosing || over) return;
      if (hi === -1) hi = hist.length - 1;   // 从实时态进入回看，先定位到最新句
      if (hi <= 0) { updateNav(); return; }
      hi--; renderSnapshot(hist[hi]); updateNav();
    }
    function stepFwd() {
      if (hi === -1) return;
      hi++;
      if (hi >= hist.length - 1) { exitReview(); return; }   // 回到最新 → 退出回看
      renderSnapshot(hist[hi]); updateNav();
    }
    function exitReview() {   // 退出回看、回到实时最新句（静态重显，不重放）
      hi = -1; if (hist.length) renderSnapshot(hist[hist.length - 1]); updateNav();
    }
    function goTo(nextIdx) {   // 落到某节点：选项节点→出选项；普通行→发言+打字；越界→收幕
      if (nextIdx < 0 || nextIdx >= SC.length) { finish(); return; }
      idx = nextIdx;
      var node = SC[idx];
      if (node.choices) { showChoices(node); return; }
      speak(node); record(node.who, MP.L(node.text)); type(MP.L(node.text)); updateNav();
    }
    function showChoices(node) {   // 展示法官的候选回答（右对齐可点）；保留书记员上一句在框里作上下文
      choosing = true; next.classList.remove('show'); updateNav();
      choicesEl.innerHTML = '';
      (node.choices || []).forEach(function (c) {
        var b = document.createElement('div');
        b.className = 'tk-choice';
        b.textContent = MP.L(c.text);
        b.addEventListener('click', function (e) { e.stopPropagation(); if (choicesEl.classList.contains('picking')) return;   // 先在圆圈里打上勾,再往下走(用户 2026-12-14)
          choicesEl.classList.add('picking'); b.classList.add('picked'); setTimeout(function () { choicesEl.classList.remove('picking'); pickChoice(node, c); }, 320); });
        choicesEl.appendChild(b);
      });
      choicesEl.classList.add('on');
    }
    function pickChoice(node, c) {   // 选定 → 把该台词作为 who 的发言念出，再由 pendingGoto 续接
      if (over || myTok !== cineToken) return;
      choosing = false; choicesEl.classList.remove('on'); choicesEl.innerHTML = '';
      pendingGoto = (c.goto != null) ? c.goto : null;
      var shown = { who: node.who, text: c.text, cell: c.cell, doc: c.doc, mark: c.mark, focus: c.focus, dock: c.dock };
      speak(shown); record(shown.who, MP.L(c.text)); type(MP.L(c.text)); updateNav();
    }
    function advance() {
      if (over || myTok !== cineToken) return;   // 过场已被「重试引导」撤销 → 不再推进
      if (hi !== -1) { stepFwd(); return; }       // 回看态：点画面=逐句前进(与 ▶ 一致)，不跳回最新
      if (choosing) return;                       // 选项展示中：点空白不推进，必须点选项
      if (typing) { revTimers.forEach(clearTimeout); revTimers = []; clearTimeout(timer); typing = false; line.innerHTML = curText; hint(); return; }   // 晕染中点击：只把本句补全到全清晰，不推进下一句
      if (pendingGoto != null) { var g = pendingGoto; pendingGoto = null; goTo(idxOfId(g)); return; }   // 选完的台词已念完 → 跳到分支目标
      var cur = SC[idx];
      if (cur && cur.end) { finish(); return; }   // 标了 end 的台词念完 → 直接收幕（B 类「改日再说 / 到此为止」提前结束）
      goTo(cur && cur.goto != null ? idxOfId(cur.goto) : idx + 1);   // 普通行支持 goto 跳转，否则顺延
    }
    function finish() {
      if (myTok !== cineToken) { over = true; clearTimeout(timer); return; }   // 已撤幕：不得再 loadNext/outro
      over = true; clearTimeout(timer); next.classList.remove('show');
      choosing = false; if (choicesEl) { choicesEl.classList.remove('on'); choicesEl.innerHTML = ''; }   // 收幕：清掉可能残留的选项
      if (tkBack) tkBack.classList.remove('on'); if (tkFwd) tkFwd.classList.remove('on');   // 收幕：隐藏回看三角
      const bo = $('blackout');
      if (bo) bo.classList.add('show');                    // ① 对谈毕：淡出到全黑（.5s）
      if (flipT) { clearTimeout(flipT); flipT = null; }
      var pd = $('tkDoc'); if (pd) pd.classList.remove('show');   // 收起调出的文书卡片
      setTimeout(() => {                                    // ② 黑场中撤对谈幕、幕后换到下一卷
        wrap.classList.remove('show', 'active', 'with-clerk');
        if (pd) { pd.classList.remove('solo', 'pair', 'pair-on'); delete pd.dataset.solo; pd.innerHTML = ''; }   // 幕后清空文书层，释放本卷卡片
        canvas.classList.remove('dock-over-talk');
        wrap.removeEventListener('click', advance);
        if (tkBack) tkBack.removeEventListener('click', onBack);
        if (tkFwd) tkFwd.removeEventListener('click', onFwd);
        cineBusy = false;
        if (myTok !== cineToken) return;                   // 撤幕计时器已在途时点了「重试引导」→ 收幕但绝不换卷/接尾声
        if (outro) { runOutro(outro); return; }            // 终局：黑场直接接尾声
        if (loadNext) loadNext();
        if (loadNext && !navAway) restoreBgm(1100);         // ★ 对谈幕开幕淡出的 BGM，回到下一卷(同页网格卷)时淡回——否则静默会一直延续到下一卷(卷一→卷二)。跨页目标(沙盘)由新页 BGM 接管
        if (bo && !navAway) setTimeout(() => bo.classList.remove('show'), 240);   // ③ 稍顿 → 淡入新卷；跳沙盘等换页目标时保留黑幕，避免闪出归档页残影
      }, bo ? 560 : 300);
    }
    if (SC[0]) speak(SC[0]);                               // 先按首句说话人摆好铭牌/立绘，避免幕起时残留「主审法官」默认铭牌
    var onBack = function (e) { e.stopPropagation(); stepBack(); };   // ◂ 回看上一句
    var onFwd = function (e) { e.stopPropagation(); stepFwd(); };     // ▸ 返回
    if (tkBack) tkBack.addEventListener('click', onBack);
    if (tkFwd) tkFwd.addEventListener('click', onFwd);
    wrap.addEventListener('click', advance);
    wrap.classList.add('active');
    requestAnimationFrame(() => { wrap.classList.add('show'); });
    setTimeout(advance, 520);                              // 幕起后自动出第一句
  }

  let cineBusy = false;
  let cineToken = 0;   // 过场纪元：每次开场 +1；在途的 advance/finish/proceed 若纪元过期则失效（用于「重试引导」中途撤幕）
  // 强制中止当前结算过场（对谈幕 / 眼神幕）：作废在途回调、撤幕、复位忙标志
  function cancelCine() {
    cineToken++;
    cineBusy = false;
    const wrap = $('talk');
    if (wrap) wrap.classList.remove('show', 'active', 'with-clerk');
    const pd = $('tkDoc'); if (pd) pd.classList.remove('show');
    const cine = $('cine'); if (cine) cine.classList.remove('active', 'reveal', 'scene-on', 'blink', 'wink', 'eyes-open');
    canvas.classList.remove('dock-over-talk');
  }
  function playInterlude(inter, loadNext, outro, navAway) {
    if (cineBusy) return; cineBusy = true;
    const myTok = ++cineToken;   // 过场纪元；被 cancelCine() 作废后 advance/proceed 失效
    // 眼神幕：BGM 淡出留白（音乐让位给写字声）；新卷桌面出现时再淡回原音量（见 proceed）。
    var _bgm = $('bgm');
    // 眼神结束进下一卷时的 BGM 淡入目标 = 当前「设置音量」×0.7（跨幕生效的唯一真值，直接读盘）。
    // 用户把音量设为 0 时目标就是 0（保持静音）——不能用 `|| 0.5` 把合法的 0 当成未设置，否则下一卷会按默认音量响起、与滑杆(0)不符。
    var _bgmV0 = (function(){ var v; try{ v = parseInt(localStorage.getItem('missplaced_volume'), 10); }catch(e){} if (isNaN(v)) v = 20; return Math.max(0, Math.min(100, v)) / 100 * 0.7; })();
    function fadeBgmTo(target, dur){
      if (!_bgm) return; var from = _bgm.volume, t0 = performance.now();
      if (target > 0) { try { if (_bgm.paused) _bgm.play(); } catch (e) {} }
      (function s(){ var k = Math.min(1, (performance.now() - t0) / dur); try { _bgm.volume = from + (target - from) * k; } catch (e) {} if (k < 1) requestAnimationFrame(s); })();
    }
    fadeBgmTo(0, 420);
    // 写字声：每句台词露出时播一小段（--t3≈560ms）即淡停；不与合成层混。
    // pen-write.mp3 是 ~14s 连续写字声——每句从不同起点切一段，随机替换，避免每句都一样太单调。
    var _penW = $('penWrite'); var _penStopT = null;
    var _penSegs = [0.2, 2.1, 4.0, 5.9, 7.7, 9.6, 11.5, 12.9]; var _penLast = -1;   // 沿全曲铺开的起点，各段落笔感不同
    function _penVol(){ try{ var v = parseInt(localStorage.getItem('missplaced_sfx_volume'), 10); if (isNaN(v)) v = 80; return Math.max(0, Math.min(1, v / 100)); } catch (e) { return 0.8; } }
    function startPenWrite(){ if (!_penW) return; clearTimeout(_penStopT); try {
      var i; do { i = Math.floor(Math.random() * _penSegs.length); } while (_penSegs.length > 1 && i === _penLast);   // 不与上一句同段
      _penLast = i;
      // 根因是服务器 Range（已在 electron-main.js 修）。这里再叠一点轻微音高扰动作兜底：
      // 即使某环境 seek 仍失效，每句也因音高不同而不至于完全一样（±8%，像不同笔压，自然）。
      var rate = 0.92 + Math.random() * 0.16;   // 0.92~1.08
      try { _penW.preservesPitch = false; _penW.mozPreservesPitch = false; _penW.webkitPreservesPitch = false; } catch (e) {}
      try { _penW.playbackRate = rate; } catch (e) {}
      _penW.volume = _penVol(); _penW.currentTime = _penSegs[i];
      var p = _penW.play(); if (p && p.catch) p.catch(function(){});
    } catch (e) {} }
    function stopPenWrite(){ if (!_penW) return; clearTimeout(_penStopT); try { var from = _penW.volume, t0 = performance.now(); (function f(){ var k = Math.min(1, (performance.now() - t0) / 140); try { _penW.volume = from * (1 - k); } catch (e) {} if (k < 1) requestAnimationFrame(f); else { try { _penW.pause(); _penW.currentTime = 0; } catch (e) {} } })(); } catch (e) {} }
    const LID_CLOSE = 220, LID_OPEN = 470;                          // 与 .lid 闭(.17s)/开(.44s)分别对齐留余量
    const LID = LID_CLOSE;
    const cine = $('cine'), sub = $('cineSub');
    let proceeded = false;
    cine.classList.remove('blink', 'scene-on', 'reveal', 'eyes-open', 'wink');
    sub.innerHTML = (inter.lines || []).map(l => '<p>' + MP.L(l) + '</p>').join('');
    const ps = Array.prototype.slice.call(sub.querySelectorAll('p'));
    // 回想闪回层（仅当本卷 interlude 定义了 recall[]，即卷一）：与每句独白一一对应
    const eyeWrap = cine.querySelector('.cine-eye');
    let recallEl = cine.querySelector('.cine-recall'); if (recallEl) recallEl.remove();
    recallEl = null;
    const recallTxt = inter.recall || [];
    if (recallTxt.length && eyeWrap) {
      recallEl = document.createElement('div');
      recallEl.className = 'cine-recall';
      recallEl.innerHTML = recallTxt.map(t => '<div class="rfrag">' + (t || '') + '</div>').join('');
      eyeWrap.appendChild(recallEl);
    }
    const rfrags = recallEl ? Array.prototype.slice.call(recallEl.querySelectorAll('.rfrag')) : [];
    // 给「非空」碎片沿眼弧均匀铺开的锚点：横向 20%→80%，上下交错避免相邻同高，
    // 轻微旋转抖动 + 错相漂移 → 自然的「记忆星座」，逐片淡入后全部留着（累积）。
    const placed = rfrags.filter((f, k) => !!(recallTxt[k] || '').trim());
    placed.forEach((el, j) => {
      const N = placed.length;
      const t = N <= 1 ? 0.5 : j / (N - 1);
      // 确定性抖动：同一卷每次重放结果一致，但破除等距/对称的规整感（均匀≠整齐）
      const jit = (k) => { const s = Math.sin((j + 1) * k) * 43758.5453; return s - Math.floor(s); };  // 0..1
      const x = 14 + t * 72 + (jit(12.9) - 0.5) * 9;     // 14%..86% 等分铺开 + ±4.5% 横向错位
      const ud = (j % 2 === 0) ? -1 : 1;                  // 仍上下交错 → 相邻必不同高，防碰撞
      const y = 47 + ud * (13 + jit(78.2) * 17);          // 距中心 13~30%（约 17%..77%），错落更大
      const rot = (jit(33.7) - 0.5) * 8;                  // ±4° 不规则旋转
      el.style.left = x.toFixed(1) + '%';
      el.style.top = y.toFixed(1) + '%';
      el.style.setProperty('--rfrot', rot.toFixed(2) + 'deg');
      el.style.animationDelay = (-(j * 1.7)).toFixed(1) + 's';   // 漂移错相，避免齐步走
    });
    // 累积式：点到某句 → 对应碎片亮起并「保留」，不再关掉先前各片
    const showRecall = (i) => {
      const f = rfrags[i];
      if (f && (recallTxt[i] || '').trim()) f.classList.add('on');
    };
    // 浮现第 shown 句字幕（累积留存：不撤上句，逐句竖排铺成整页），并把对应回想片段累积映入眼中
    const revealLine = () => {
      if (shown >= ps.length) return;
      ps[shown].classList.add('show');
      showRecall(shown);
      startPenWrite(); _penStopT = setTimeout(stopPenWrite, 560);       // 写字声随本句台词露出播放，露完（--t3≈560ms）即停
      shown++;
    };
    cine.classList.add('active');
    // ★ 先瞬时黑场盖住当前桌面（无过渡），眨眼合拢/张开全程绝不露出桌面。
    //   旧实现让眼睑在「透明幕」上合拢，闭合中段会露出底下的桌面(卷五进过场露桌面)；
    //   卷四(沙盘)补播时又被 _bo 整段盖住 → 连睁眼都看不见(缺了眨眼过渡)。两处在此统一修正。
    const _scene = cine.querySelector('.cine-scene');
    if (_scene) { _scene.style.transition = 'none'; }
    cine.classList.add('scene-on');
    if (_scene) { void _scene.offsetWidth; requestAnimationFrame(() => { _scene.style.transition = ''; }); }   // 立即置黑后复原过渡，供收幕淡出照常用
    // ① 眼睑合拢（此刻幕下已是黑场，不再露桌面）；用定时器而非 rAF，后台/节流下也可靠
    setTimeout(() => { cine.classList.add('blink'); sfx('blink'); }, 60);
    // ② 睁开眼睑 → 露出眼部特写（scene-on 已在，幂等重加）
    setTimeout(() => {
      cine.classList.add('scene-on');
      setTimeout(() => {
        cine.classList.remove('blink'); cine.classList.add('reveal');   // 睁眼睑 → 先露闭眼
        void 0; /* 原自动睢眼已移除：第二张眼神改为点击触发（见下方 onclick） */          // 稍顷，法官缓缓睁眼（闭→睁交叉淡入）
      }, 50);
    }, LID + 60);
    // ③ 眼部显现后，独白「点击屏幕逐句浮出」：每点一下出一句，全出后再点即继续
    const eyeT = LID_CLOSE + 110 + LID_OPEN;
    let autoT = null;                                     // 不再自动推进；保留变量供 proceed 清理
    let shown = 0, canAdvance = false, eyeOpened = false;
    setTimeout(() => { canAdvance = true; }, eyeT + 200); // 眼部显现后才允许点击出字幕
    function advance() {
      if (!canAdvance) return;
      if (shown < ps.length) { revealLine(); }
      else proceed();
    }
    // 不自主的快速眨眼：睁眼后随机一次，静帧因此像活人（终局眩晕时不打扰）
    let winkT = null;
    function scheduleWink(delay) {
      clearTimeout(winkT);
      winkT = setTimeout(() => {
        if (proceeded || !cine.classList.contains('reveal') || cine.classList.contains('dizzy')) return;
        cine.classList.add('wink');
        setTimeout(() => cine.classList.remove('wink'), 150);
        scheduleWink(4200 + Math.random() * 3200);
      }, delay);
    }
    // 轻触屏幕：逐句浮现；句尽再触 → 继续
    cine.onclick = () => {
      if (!cine.classList.contains('reveal')) return;
      if (!eyeOpened) {
        cine.classList.add('eyes-open'); eyeOpened = true;   // 点击触发第二张眼神图
        scheduleWink(2600);
        // 睁眼后，前两句字幕自动跟着浮现；其余仍需手点
        const autoShow = () => { if (shown < ps.length && shown < 2) { revealLine(); } };
        setTimeout(autoShow, 650);
        setTimeout(autoShow, 1950);
        return;
      }
      advance();
    };

    function proceed() {
      if (proceeded || myTok !== cineToken) return; proceeded = true;   // 已被「重试引导」撤幕 → 不再换卷/尾声
      stopPenWrite();                                              // 收幕：确保写字声不拖尾
      clearTimeout(autoT); clearTimeout(winkT); cine.classList.remove('wink'); cine.onclick = null;
      if (outro) { cineBusy = false; runOutro(outro); return; }    // 终局：抖动头晕 → 退出镜后
      cine.classList.remove('reveal');                             // 眼部/字幕淡出
      setTimeout(() => { cine.classList.add('blink'); sfx('blink'); }, 80);           // ④ 再次眨眼合拢
      setTimeout(() => {
        sub.innerHTML = ''; if (recallEl) { recallEl.remove(); recallEl = null; }     // ★ 趁眨眼黑场(睁眼前)先清字幕/回想，否则台词会残留、叠到新卷开场上
        if (loadNext) loadNext();                                  // 黑场中换好新卷桌面（幕后）
        if (navAway) return;                                       // 换页目标(沙盘)：保持眨眼黑场，让新页在黑幕下接管，绝不睁眼露出旧归档桌面
        cine.classList.remove('scene-on');                         // 场景转透明，露出新桌面
        fadeBgmTo(_bgmV0, 1100);                                   // 新卷桌面出现 → BGM 淡回原音量（眼神段落留白结束）
        setTimeout(() => cine.classList.remove('blink'), 50);      // ⑤ 睁眼 → 新卷桌面
      }, 80 + LID);
      setTimeout(() => {
        if (navAway) return;                                       // 换页时不撤黑场（本页即将卸载）
        cine.classList.remove('active', 'reveal', 'scene-on', 'blink', 'eyes-open');
        cineBusy = false;
      }, 80 + LID + LID + 100);
    }
  }

  /* ===========================================================
     多卷：拆除上卷 DOM　载入本卷　复位为未拆封卷宗包
     =========================================================== */
  function teardown() {
    hideTip(); mbUnmount();
    Object.keys(capObj).forEach(k => { capObj[k].remove(); delete capObj[k]; });
    canvas.classList.remove('map-rollup');
    Object.keys(fileEls).forEach(k => { fileEls[k].remove(); delete fileEls[k]; });
    Object.keys(nodeEls).forEach(k => { nodeEls[k].remove(); delete nodeEls[k]; });
  }
  /* 清单目录改为「悬停必达格浮出气泡」（见 showTip / #tipLayer .tip），不再使用棋盘下方图例带 */

  function applyVolumeChrome(vol) {
    const set = (sel, txt) => { const el = document.querySelector(sel); if (el) el.textContent = txt; };
    set('.bundle .bl', (MP.L(vol.meta.bundleLabel) || '').replace('卷宗', '卷'));   // 印章戳显「卷X」（en 无「卷宗」则原样）
    set('.bundle .bk', vol.meta.fascicolo);
    const boardTag = document.getElementById('boardTag');
    if (boardTag) boardTag.textContent = MP.L(vol.meta.boardTag);
    const _tb = document.querySelector('.topbar span'); if (_tb && vol.catalog) _tb.textContent = MP.L(vol.catalog.volume);
    // 过场眼神：按本卷配置设底图与叠加图（点击后淡入）
    const eyeBaseEl = document.querySelector('.cine-eye .eye-closed');
    const eyeOpenEl = document.querySelector('.cine-eye .eye-open');
    if (eyeBaseEl && vol.meta.eyeBase) eyeBaseEl.src = window.MPA ? MPA(vol.meta.eyeBase) : vol.meta.eyeBase;
    if (eyeOpenEl && vol.meta.eyeOpen) eyeOpenEl.src = window.MPA ? MPA(vol.meta.eyeOpen) : vol.meta.eyeOpen;
  }
  function loadVolume(i) {
    // 换卷先清掉上一卷的「七格复原」残留：restore-mode 的 CSS 会把网格 .node 全隐藏(display:none) → 否则切到网格卷会点不动/拖不动。
    boardWrap.classList.remove('restore-mode');
    if (window.MP_RESTORE && MP_RESTORE.active) MP_RESTORE.unmount();
    // 卷四（与命案卷换位后）改用「铁路勘车沙盘」（独立场景）：拦截到此卷即跳沙盘页，本引擎不搭棋盘。
    // 卷四已彻底禁用归档棋盘：无论是否封缄，进入本卷一律跳沙盘（文书仍可在「案卷总览」查阅）。
    // 卷二（索引1）已并入本引擎「地图模式」（board.mode==='map'），不再拦截跳独立场景。
    if (i === window.MP_SANDBOX_VOL) {
      try { localStorage.setItem(CURV_KEY, String(window.MP_SANDBOX_VOL)); } catch (e) {}
      __mpNav('sandbox', 'sandbox.html');
      return;
    }
    // 质证法庭卷(卷二起/宗五):无归档棋盘,挂载 trial 模块;末节 → 走正常封缄→事件簿→过场→下一卷。
    if (preludeSkip !== i) preludeSkip = -1;
    if (courtBgmOff && !(VOLUMES[i] && VOLUMES[i].trial && preludeSkip === i)) { courtBgmOff = false; try { restoreBgm(1400); } catch (e) {} }   // 出了推演:BGM 淡回来
    preludeClear();
    preludeOn = !!(VOLUMES[i] && VOLUMES[i].trial && VOLUMES[i].prelude && window.MP_TRIAL && DESK2_ON && preludeSkip !== i);   // 推演卷的开场:先按标准桌面收一份邮件(见 preludeNote/preludeGo)
    canvas.classList.toggle('d2-prelude', preludeOn);
    if (VOLUMES[i] && VOLUMES[i].trial && window.MP_TRIAL && !preludeOn) {
      state.vol = i; saveCurVol();
      VOL = VOLUMES[i]; CAT = VOL.catalog || null; DOCS = VOL.docs || []; CORRECT = VOL.correct || {};
      D2 = false; canvas.classList.remove('desk2'); d2Mount(false); d2EbWall();
      state.phase = 'closed';
      teardown();
      courtRoom(true);                    // 屋子当底:低头=桌面 / 平视=墙上的事件簿 / 仰头=天花板上的推演                         // 清掉可能残留的上一卷棋盘 DOM(trial 覆盖层不透明,仅作干净起见)
      applyVolumeChrome(VOL);             // 底图/色调按本卷配置(覆盖层之下,留作封缄后事件簿背景一致)
      const leave = () => { courtRoom(false); state.phase = 'done'; showComplete(); };
      MP_TRIAL.mount(VOL.trial, { L: MP.L, onDone: function () {
        if (!VOL.trial.skipSeal) { leave(); return; }
        wpBlack(true, 700, () => { const b = $('wpBlack'); b.style.transition = 'none'; b.style.opacity = '1'; void b.offsetWidth; b.style.transition = 'opacity .9s ease'; ebOff(true); leave(); setTimeout(() => wpBlack(false, 300), 600); });   // 不出事件簿的庭审卷:屋子先暗下去,黑场里还原桌面,再出卷名卡/终局
      } });
      return;
    }
    // 七格复原卷(宗四v5卷五)现走正常流程(board.mode==='restore')：文书照常拆封/阅读,右板由 buildRestoreBoard 渲染复原UI。
    state.vol = i;
    saveCurVol();
    resetHintCadence();                 // 新卷：呓语「每句一次」计数与静默计时重置
    VOL = preludeOn ? Object.assign({}, VOLUMES[i], { docs: VOLUMES[i].prelude.docs, correct: VOLUMES[i].prelude.correct, board: VOLUMES[i].prelude.board, catalog: VOLUMES[i].prelude.catalog, doubts: null, ask: null, letter: null }) : VOLUMES[i];
    CAT = VOL.catalog; DOCS = VOL.docs; CORRECT = VOL.correct;
    if (!preludeOn && askOn() && askTubeOn(i) && DESK2_ON && !isMap() && ((VOL.board && VOL.board.archives && VOL.board.archives.length) || (isRestore() && askRestOn(i)))) { const _ad = askDocFor(i); DOCS = VOL.docs.concat([_ad]); if ((askMailFor(i) || {}).blank) _ad.late = true; }   // 这一卷没有回信要到(上一卷没发信等):开头不送那只筒、桌上不出现空白信纸;到写信时筒才拿出来装信(用户 2026-12-15;原先只有标了 ask.noBlank 的卷这样)   // 线人的信:每卷多出来的一份邮件(不改动卷宗数据本身)
    // desk2 新桌面：所有标准网格卷（含宗一卷一）；地图/七格复原沿用旧布局。
    // 宗一卷一的旧新手引导绑着旧桌面的区域与事件，新桌面下由 emitTut 整体静默（新桌面版引导待重做）。
    if (DESK2_ON && !isMap() && isRestore() && VOL.restore) DOCS = DOCS.concat([restDocFor()]);   // 复原卷：受损的信也装筒送来
    map3dUnmount();
    D2 = DESK2_ON && !isMap() && (isRestore() ? !!VOL.restore : !!(VOL.board && VOL.board.archives && VOL.board.archives.length));
    { const m3 = DESK2_ON && isMap(); if (m3) ensureWorld(); canvas.classList.toggle('map3d', m3); canvas.classList.toggle('map-art', !!(isMap() && VOL.board && VOL.board.slotArt)); }   // 地图卷:上沿也用「事件簿 ▲」(抬头看墙),旧夹子的牌子收起
    canvas.classList.toggle('desk2', D2);
    d2Mount(D2); d2EbWall();                           // 标准卷：桌上的东西进立体场景（可抬头看墙），事件簿挂到墙上；其余卷退回平铺、事件簿还原成上沿的夹子
    if (D2) {
      /* 置物架在桌垫(y 100–980,中线 540)里上下居中(用户 2026-12-04:原先筒多的卷整条架子偏下)。
         架子总高=(份数-1)×格距+116,不超过 872(桌垫上下各留 4);筒多就收格距,不再往下挪。 */
      /* 开头不送的那只筒(late:宗三卷一没有回信,线人筒到写信时才上架)先不占座,否则架上平白空着一格(用户 2026-12-14)。
         格距仍按全部份数算(写信时多出一座也放得下);居中按眼下要摆的份数算;写信时 rackFit() 在最下面补一座,已经摆好的筒不挪。 */
      DOCK.pitch = 103; DOCK.top = Math.round(540 - (RACK_N - 1) * DOCK.pitch / 2);   /* 再改(同日):座距 95、在桌垫里上下对称(架框 150..930,上下各离桌垫边 50);用户:「只要标签不会被挡住就行」——最上一座的标签牌上沿约 176,在邮管网兜下沿(约 167)之下 */
      //   // 全局 8 座;架子上沿让开邮管垂下来的高度(约 167),所以不再上下居中,从 232 起、座距 98(用户 2026-12-24:「架子的高度不能进入邮管范围 根据这个重排架子密度」)
      X3.rackBuild(RACK_N);
    }
    // 统一格子尺寸 + 居中坐标
    GEO = computeGeo(VOL);
    CELL = { w: GEO.cw + GAP, h: GEO.ch + GAP };       // 命中盒按格距铺满，无死区
    CSCALE = (GEO.cw / FILE.w) * 0.88;                 // 归档卡贴合格宽
    const dense = !D2 && GEO.scale < FIT_DENSE;
    canvas.style.setProperty('--cell-w', GEO.cw + 'px');
    canvas.style.setProperty('--cell-h', GEO.ch + 'px');
    canvas.style.setProperty('--cs', GEO.scale.toFixed(3));
    canvas.classList.toggle('dense', dense);
    NODES = buildGeometry(VOL);
    ARCHIVE_NODES = (isMap() ? NODES.slice() : NODES.filter(n => n.kind === 'archive')).sort((a, b) => a.order - b.order);
    MAP_POINTS = isMap() ? ARCHIVE_NODES : [];
    // 起/终格：默认取首/末必达；board.start/end 可指定任意格(含空格)——用于「单文件格」卷(文件格居中、连笔两端落空格)
    var _bs = VOL.board && VOL.board.start, _be = VOL.board && VOL.board.end;
    startNode = (_bs && NODES.find(n => n.col === _bs.col && n.row === _bs.row)) || ARCHIVE_NODES[0];
    endNode   = (_be && NODES.find(n => n.col === _be.col && n.row === _be.row)) || ARCHIVE_NODES[ARCHIVE_NODES.length - 1];
    if (startNode) startNode.role = 'start';   // 空格起/终点也显「起」「终」
    if (endNode && endNode.id !== startNode.id) endNode.role = 'end';   // 闭环卷起=终：只显「起」
    // 状态复位
    state.phase = 'closed';
    hideMapCheck();   // 换卷复位：收起可能残留的「开始验证？」按钮
    state.pileOrder = []; state.reading = [null, null];
    state.loc = {}; state.cellOf = {}; state.cellFill = {};
    state.selected = state.selPile = state.selRead = state.selCell = null; state.peek = null;
    state.locked = {}; state.badCells = {};
    state.visited = []; state.stroking = false;
    state.desk = {}; deskZ = 10; state.stage = 'tag'; state.doubtOf = {}; state.off = {}; state.cap = {}; state.filed = {}; state.dock = []; state.labAt = {}; state.labZ = {}; state.tube = { at: [null, null, null], next: 0 }; tubeClear(); deskSize = {};
    restReset();
    readShownId = null; gate1Reset(); gate2Reset();
    canvas.classList.remove('read-float', 'd2-open');
    // 重建 DOM
    teardown();
    applyVolumeChrome(VOL);
    if (VOL.ask && VOL.ask.terms) DOCS.forEach(d => { const t = VOL.ask.terms[d.id]; if (t) d.terms = t.map(v => ({ v: v, t: 'text' })); });   // 写信时可从文书上点取的词
    {   // 本卷所有词条并成一张表，发给每一份文书：同一个词在别的文书里出现也照样标红（收集区按词去重）
      const all = [], seen = {};
      DOCS.forEach(d => (d.terms || []).forEach(tm => { if (tm && tm.v && !seen[tm.v]) { seen[tm.v] = 1; all.push(tm); } }));
      if (all.length) DOCS.forEach(d => { if (d.id !== ASK_DOC) d.terms = all; });
    }
    buildFiles();
    buildNodes();
    // 尝试恢复本卷半成品存档（已封缄卷则重玩，返回 false）
    const restored = restoreProgress(i);
    if (!restored && completedSet.has(i)) {                // 重玩一卷已封缄的卷:来人那场戏也跟着重来(不然上回来过就再也不来)
      try { localStorage.setItem(VISIT_KEY, JSON.stringify(visitList(VISIT_KEY).filter(v => v !== i))); } catch (e) {}
    }
    if (isBook()) { if (!restored) { state.phase = 'spread'; DOCS.forEach(d => { state.loc[d.id] = 'bundle'; }); } mbMount(); }
    map3dMount();   // 册子版地图卷：没有「拆封」，进卷即可翻册子
    askBusy = false; qbClose(); canvas.classList.toggle('qb-has', bookDesk() && askOn()); if (bookDesk() && askOn()) qbEnsure();
    sbClose(); sb.doc = null; sb.popped = {}; clearInterval(sbWant.t);
    if (bookDesk() && window.MP_SMAP && sbEnsure() && sb.map && sb.map) sb.map.sync(smCur());   // 地图页:前面各卷没描的浅痕补上;地图卷带来的、没有原文句子的直接在页上
    canvas.classList.toggle('sb-has', sbHas()); if (sbHas()) sbEnsure();
    if (restored && D2) setTimeout(() => { if (state.vol === i) gate2Schedule(); }, 1500);
    setTimeout(() => { if (state.vol === i) { labSync(); labCheck(); } }, 60);   // 标签:文书没收齐就先不摆出来   // 疑点早已贴对(上次停在写信途中):自动接着走
    // 重阅：若本卷正被重阅 → 覆盖为「正确摆满·待起笔」态
    const _rr = takeReread();
    const rereadThis = !!(_rr && _rr.vol === i);
    if (rereadThis) { rereadActive = true; rereadReturnVol = _rr.returnVol; presolveForReread(); }
    const opened = rereadThis ? true : (restored && state.phase !== 'closed');
    if (rereadThis && mb) mbUnmount();
    // 卷宗包 / 棋盘按阶段定态：已拆封过 → 包开、棋盘展开；否则未拆封小包
    $('bundleWrap').classList.toggle('opened', opened);
    [ropeCore, ropeTwist, ropeShadow, ropeLive].forEach(p => p.setAttribute('d', ''));
    $('stamp').classList.remove('in', 'off');
    $('wax').classList.remove('in');
    fileLayer.classList.remove('packing');
    boardWrap.classList.remove('packing');
    boardWrap.classList.add('no-anim');
    fileLayer.classList.add('no-anim');          // 首屏禁 .file 过渡：卡片直接落到正确缩放，不从默认 scale1 收缩闪一下
    boardWrap.classList.toggle('map-mode', isMap());
    // 七格复原：右板=受损呈报(非棋盘),从加载就常驻可见——不包裹、拆封不再「绽放跳出」(呈报是复原目标,须一开始就在)
    boardWrap.classList.toggle('wrapped', !opened && !isRestore() && !isBook());
    requestAnimationFrame(() => requestAnimationFrame(() => { boardWrap.classList.remove('no-anim'); fileLayer.classList.remove('no-anim'); }));
    render();
    if (isMap()) {
      initMapScroll(opened);        // 手卷：新局→卷起待拖；续档已开→瞬开（内部会置 mapReady）
      mapRestoreRoute();            // 补回已锁定段的路线
      render();                     // mapReady 变更后必须重渲：否则站点留着 gated、提示停在“拖开地图”
      // 续档已摆满五站 → 转起笔态并显示「开始验证？」按钮（点击才校验，不再自动）
      if (opened && state.phase !== 'done' && mapFull()) {
        state.phase = 'stroke';
        if (isBook()) mbAutoVerify(); else setTimeout(showMapCheck, 600);
      }
    }
    if (D2) {
      if (opened) { gate1Schedule(); gate2Schedule(); tubeSchedule(900); if (isRestore()) setTimeout(() => { if (state.vol === i) { if (state.restDone) restFinishSoon(true); else restOpen(); } }, 700); }   // desk2 续档：标签本就全挂上 / 疑点本就贴够 → 进卷即交自动门；邮管接着送
      else { tubeBegin(); render(); }                     // 新开一卷：邮管开始送件（不再有「拆封」那一步）
      const _vi = i;                                      // 字体晚到会改折行：就绪后按最终排版重量卡高
      try { if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (D2 && state.vol === _vi) deskRemeasure(); }); } catch (e) {}
    }
    setTimeout(() => toast(restored ? (MP.L(VOL.meta.name) + MP.t('toast.continueOn')) : MP.L(VOL.meta.waitToast)), 480);
    // 先清溶解残留(dsClear 会把 boardWrap 内联 opacity 归零)，再 emitTut('load')；否则引导刚把验证区隐去(opacity:0)又被 dsClear 复原→黑场撤下时验证区闪一帧
    if (DS.raf) { cancelAnimationFrame(DS.raf); DS.raf = 0; }
    canvas.classList.remove('read-on-board'); dsClear(); DS.p = 0;   // 换卷：清掉可能残留的溶解态
    emitTut('load', { vol: i, fresh: !opened });   // 新手引导：仅全新未拆封的卷一触发（须在 dsClear 之后，隐区不被复原）
    if (!D2) dsPrepare();   // 后台预生成 4 个溶解变体，掀开时直接播放不卡顿（desk2 的大字版是浮层，不溶解棋盘）
  }

  /* ---------- toast ---------- */
  let toastT;
  function toast(msg) {
    if (hintsMuted()) return;   // 卷一(第一关)：只保留新手引导气泡，其余提示隐去
    if (msg && typeof msg === 'object') msg = MP.L(msg) || '';   // 双语对象兜底：绝不把 {zh,en} 直接渲染成 [object Object]
    const t = $('toast'); t.innerHTML = msg;
    t.classList.add('whisper');
    t.classList.toggle('on-wood', isMap());   // 地图卷：呓语落在木面上 → 浅墨
    t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600);
  }

  /* ===========================================================
     启动
     =========================================================== */
  let devStepBusy = false;
  function init() {
    /* 调试钩子(供 archive.html 的「调试·跳宗」面板):速通=当前卷直接封缄→过场→下一卷，不必解谜。 */
    window.__mpDev = {
      ask: function (cb) { askCompose(state.vol, cb || function () {}); },   // 调试:直接打开本卷给线人的信
      sm: function () { sbEnsure(); return sb.map; }, smSeed: function (cur) { if (!sbEnsure() || !sb.map) return false; sb.map.seed(cur); canvas.classList.toggle('sb-has', sbHas()); try { sbCueIdx(); sbMsg(); } catch (e) {} return true; },   // 跳宗/跳卷:前面各卷的地图都算描完
      smView: function (v) { sbView(v); return sb.view; },
      sb: { open: function () { sbOpen(); }, close: function () { sbClose(); }, api: function () { sbEnsure(); return sb.api; }, on: function () { return sb.on; } },
      qb: { dock: function () { askEnsureDocked(); render(); }, out: function () { capToggle(ASK_DOC); }, open: function (i, pan) { qbOpen(i, pan); }, close: function () { qbClose(); }, letterGo: function (d) { qbLetterGo(d); }, paste: function () { return qbPaste(); }, info: function () { return { on: qb.on, pan: qb.pan, idx: qb.idx, lp: qb.lp, n: qbSpreads().length, ref: qbCurRef(), can: qbCanPaste(), store: qbLoad() }; } },   // 调试:问本子
      stage: function () { return state.phase + '/' + state.stage; },
      solveTags: function () {                                   // 调试:把本卷的标签全挂对,好测配对门(不动文书、不动画本)
        if (!D2 || state.phase !== 'spread' || state.stage !== 'tag') return false;
        ARCHIVE_NODES.forEach(n => { const id = (DOCS.find(d => CORRECT[d.id] === n.entry) || {}).id; if (id) { state.cellFill[n.id] = id; state.cellOf[id] = n.id; } });
        render(); gate1Schedule(); return gate1Full();
      },
      wrongTags: function (k) {                                  // 调试:把标签故意挂错(k 不同=错法不同),好测「有哪里不对→问题出在这里→给答案」三档
        if (!D2 || state.phase !== 'spread' || state.stage !== 'tag') return false;
        const ids = DOCS.filter(d => d.id !== ASK_DOC).map(d => d.id); state.cellFill = {}; state.cellOf = {};
        ARCHIVE_NODES.forEach((n, i) => { const id = Array.isArray(k) ? k[i] : ids[(i + 1 + (k || 0)) % ids.length]; if (!id) return; state.cellFill[n.id] = id; state.cellOf[id] = n.id; });   // k 也可以直接给一串文书 id,按标签顺序挂
        render(); gate1Schedule(); return gate1.fullWrong;
      },
      dockAll: function () {                                     // 调试:管口到了的筒全部上架(走的就是拖到架上松手那一步)
        let n = 0; for (let k = 0; k < 3; k++) { if (!state.tube.at[k]) tubeArrive(k); if (state.tube.at[k]) { tubeDock(k); n++; } }
        return { docked: n, left: state.pileOrder.length - state.tube.next, lab: !!state.labOut };
      },
      slip: function (slipId, docId) { slipAttach(slipId, docId); return state.doubtOf[docId] === slipId; },   // 调试:把一张疑点纸条贴到某份文书上
      info: function () { return { vol: state.vol, phase: state.phase, stage: state.stage, d2: D2, kind: (VOL && (VOL.trial ? 'trial' : isRestore() ? 'restore' : isMap() ? 'map' : 'std')), docs: DOCS.map(d => d.id), slips: doubtSlips().map(x => x.id + ':' + (x.doc || '')), ask: !!(VOL && VOL.ask && VOL.ask.cloze), pending: qbPending(), busy: askBusy }; },
      /* 跳步(调试面板「跳步」):把当前这一步替玩家做完,一件一件放上去,然后接原来的验证;不直接封卷(用户 2026-12-12)。
         挂标签阶段 → 没到的文书先全部上架,标签一张一张挂对,挂齐后配对门照常判;疑点阶段 → 贴错的先揭下,该贴的一张一张贴上,疑点门照常判。 */
      step: function () {
        if (devStepBusy) return 'busy';
        { const vt = document.querySelector('.vol-title.on.clickable'); if (vt) { vt.click(); return 'title'; } }   // 卷名页「点击继续」
        if (wpCtl) return wpCtl.step();                    // 格子戏里:自动填一步
        if (askCtl) {                                      // 写信:一次贴一个空;都化成字、刀立起来以后,再点一次=裁下寄走
          if (askCtl.ready()) { askCtl.cut(); return 'cut'; }
          return (window.MP_RESTORE && MP_RESTORE.step && MP_RESTORE.step()) || 'wait';
        }
        if (D2 && (state.phase === 'done' || state.phase === 'closed')) {   // 封卷、文书上墙:墙上的「继续 ▶」出来了就点它,没出来就等
          const cb = [...document.querySelectorAll('.d2-look-down')].find(b => b.offsetParent && getComputedStyle(b).pointerEvents !== 'none' && +getComputedStyle(b).opacity > .5);
          if (cb) { cb.click(); return 'continue'; } return 'wait';
        }
        if (!D2 || state.phase !== 'spread') return false;
        const vol0 = state.vol, stage0 = state.stage;
        const run = (jobs, gap, done) => { devStepBusy = true; let i = 0; (function next() {
          if (state.vol !== vol0 || state.phase !== 'spread' || state.stage !== stage0) { devStepBusy = false; return; }
          if (i >= jobs.length) { devStepBusy = false; if (done) done(); return; }
          jobs[i++](); setTimeout(next, gap); })(); };
        /* 画本排在后面(2026-12-25 修):挂标签阶段先管邮筒、拼标签、挂标签;有疑点的卷,画像留到贴疑点那一段再画(和真玩时一样:贴相貌疑点才要画)。
           没有疑点的卷,邮筒都到位、标签倒出来以后再画。原先画本排最前,跳卷把画像擦回没画(G124)以后,邮筒还没放完点跳步就先开了画本。 */
        const sbTurn = state.stage !== 'tag' || (!doubtSlips().length && state.tube.next >= state.pileOrder.length && !state.tube.at.some(Boolean) && (state.labOut || !ARCHIVE_NODES.length));
        if (sbTurn && sbVolLeft() > 0 && d2Cam === 'desk' && !askBusy) {   // 画本:本卷还有没画的,一次画一句(要先擦的那句:先点一次擦掉,再点一次画上)
          const s1 = sb.api.steps().find(s => sbHere(s) && !s.done); if (!s1) return 'wait';
          if (s1.doc) { sb.doc = s1.doc; sb.popped[s1.doc] = true; }
          sb.view = 'face'; if (!sb.on) sbOpen(); else if (sb.el.classList.contains('sb-map')) sbView('face'); if (!sb.on) return 'wait';
          sb.api.focus([s1.id]); const nd = sb.api.need([s1.id]);
          let r; if (nd.eraser) { sb.api.rub(); r = 'erase'; } else { sb.api.scrub(); r = 'draw'; }
          sfx('penMark'); sbFocus();
          if (!sbVolLeft()) setTimeout(() => { if (!sbVolLeft()) sbClose(); }, 900);   // 都画完了:本子合上,镜头回桌面
          return r;
        }
        const pasteReply = () => {                         // 线人的回信还没贴进本子:翻到它那一页(占了就找空着的一页)贴上;没有要贴的返回 null
          if (!(D2 && state.phase === 'spread' && !askBusy && qbPending() && d2Cam === 'desk')) return null;
   // 线人的回信还没贴进本子:翻到它那一页(占了就找空着的一页)贴上
          askEnsureDocked(); if (state.cap[ASK_DOC]) { delete state.cap[ASK_DOC]; deskToTop(ASK_DOC); render(); return 'unroll'; }   // 回信还卷在筒里:先取出来
          const ref = qbCurRef(), sp = qbSpreads(), st = qbLoad(), free = x => sp[x] && !st[sp[x].key] && !sp[x].pic && !sp[x].encl;
          let at = qbHomeIdx(ref); if (!free(at)) at = sp.findIndex((x, n) => free(n));
          if (at < 0) return false;
          qbOpen(at, true); return qbPaste() ? 'reply' : false;
                };
        if (state.stage === 'tag') {
          /* 跳步拆细(用户 2026-12-24):①所有邮筒放到位(含标签筒,倒出标签) ②撕破的标签全部拼好(没有就跳过) ③标签一次挂一张 ④疑点一次贴一张 ⑤填空一次填一个。 */
          let dockedNow = 0;
          for (let g = 0; g < 40 && (state.tube.next < state.pileOrder.length || state.tube.at.some(Boolean)); g++)
            for (let k = 0; k < 3; k++) { if (!state.tube.at[k]) tubeArrive(k); if (state.tube.at[k]) { tubeDock(k); dockedNow++; } }
          if (preludeOn && VOLUMES[state.vol].prelude.eye && preludeNoted < 2) {   // 眼神开场:点文书 → 贴来信 → 点两下桌面 → 一句一句点过去
            const pe = $('d2PreEye'); if (pe) return pe._step ? pe._step() : 'wait';
            if (preludeNoted !== 1) return 'wait';
            const un = DOCS.filter(d => !preSeen[d.id] && !burned(d.id))[0]; if (un) { deskHit(un.id); return 'hit'; }
            if (qbCanPaste()) { if (!qb.on) { qbOpen(qbHomeIdx(qbCurRef()), true); return 'book'; } return qbPaste() ? 'reply' : 'wait'; }
            if (qb.on) { qbClose(); return 'close'; }
            if (!preEyeReady()) return 'wait';
            preArm = 1; preludeEye(); return 'eye';
          }
          if (preludeOn) {                                 // 宗五各卷开场:这里不挂标签(挂齐了会被当成结卷,整场庭审就跳过去了)——信照样填,本子写完就抬头、进推演
            if (window.MP_RESTORE && MP_RESTORE.active && document.querySelector('.rs-blank')) {
              const rr = MP_RESTORE.step(); if (rr === 'blank') return 'blank';
              const ck = document.getElementById('rsCheck'); if (ck && !ck.disabled && ck.offsetParent) { ck.click(); return 'submit'; }
              return 'wait';
            }
            if (preludeNoted === 2) { if (d2Cam === 'wall') { preludeGo(); return 'go'; } d2Look(true); return 'look'; }
            return 'wait';
          }
          if (ARCHIVE_NODES.length && !state.labOut) {       // ① 邮筒到位:文书筒都上架了,标签筒也替玩家放下(架上有空座放空座,没有就立在桌垫下沿),倒出标签
            devStepBusy = true; let tries = 0;
            (function waitLab() {
              if (state.vol !== vol0 || state.phase !== 'spread' || state.stage !== 'tag' || state.labOut || tries++ > 40) { devStepBusy = false; return; }
              const w = labRun;
              if (w && w.classList.contains('wait') && w._spit) { const st = seatFreeNear(DOCK.top + (RACK_N - 1) * DOCK.pitch, '_lab');
                if (st >= 0) capPut(w, DOCK.x, DOCK.top + st * DOCK.pitch); else capPut(w, 1090, 1000);
                w._spit(); setTimeout(() => { devStepBusy = false; }, 2300); return; }
              setTimeout(waitLab, 250);
            })();
            return 'tubes';
          }
          if (dockedNow) return 'tubes';
          const jobs = [];
          if (tornLeft()) { const ids = NODES.filter(n => !torn.done[n.id]).map(n => n.id); run(ids.map(x => () => tornJoin(x)), 420, () => {}); return 'torn'; }   // ② 撕破的标签:全部拼好
          ARCHIVE_NODES.forEach(n => { const id = (DOCS.find(d => CORRECT[d.id] === n.entry) || {}).id;
            if (id && state.cellFill[n.id] !== id) jobs.push(() => stringAttach(n.id, id)); });
          if (!jobs.length) {
            if (window.MP_RESTORE && MP_RESTORE.active && !askBusy && document.querySelector('.rs-blank')) {   // 复原信卷:一次填一个空;填满了点「提交复核」
              const rr = MP_RESTORE.step(); if (rr === 'blank') return 'blank';
              const ck = document.getElementById('rsCheck'); if (ck && !ck.disabled && ck.offsetParent) { ck.click(); return 'submit'; }
              return 'wait';
            }
            const pr = pasteReply(); if (pr !== null) return pr;
            gate1.sig = ''; gate1Schedule(); return 'check'; }
          jobs[0](); if (jobs.length === 1) gate1Schedule();   // ③ 一次只挂一张;最后一张挂上后配对门照常判
          return 'tag';
        }
        if (state.stage === 'doubt') {
          const jobs = [];
          Object.keys(state.doubtOf).forEach(docId => { const sl = slipById(state.doubtOf[docId]); if (!sl || sl.doc !== docId) jobs.push(() => slipDetach(docId)); });
          doubtSlips().filter(x => x.doc && state.doubtOf[x.doc] !== x.id).forEach(x => jobs.push(() => slipAttach(x.id, x.doc)));
          if (!jobs.length) { gate2.sig = ''; gate2Schedule(); return 'check'; }
          jobs[0](); if (jobs.length === 1) gate2Schedule();   // ④ 一次只贴(或揭)一张;最后一张贴上后疑点门照常判
          return 'doubt';
        }
        if (state.stage === 'lock' && retRun && !retRun.over) {     // 无关文书正等着送回:筒进了管口就替玩家扳扳手,一只一只发走
          devStepBusy = true; let idle = 0;
          (function next() {
            if (state.vol !== vol0 || !retRun || retRun.over || idle > 20) { devStepBusy = false; return; }
            const k = retRun.ready.findIndex(Boolean);
            if (k >= 0) { idle = 0; leverThrow(k); } else idle++;
            setTimeout(next, 500);
          })();
          return 'levers';
        }
        { const pr = pasteReply(); if (pr !== null) return pr; }
        if (D2 && state.phase === 'spread' && state.stage === 'lock') return 'wait';   // 两步之间(筒在路上、判词在出):没到能跳的时候,不报错
        return false;
      },
      skip: function () { if (wpCtl) return wpCtl.skip();   // 格子戏里:整出跳过,接正常的转场换宗
        if (state.phase === 'done') return false; state.phase = 'done'; try { hideTip(); } catch (e) {} showComplete(); return true; },
      curVol: function () { return state.vol; },
      volCount: function () { return VOLUMES.length; },
      volName: function (i) { try { return MP.L(VOLUMES[i].catalog.volume); } catch (e) { return '卷' + (i + 1); } }
    };
    fileLayer.addEventListener('pointermove', pileHoverByX);          // ⑥ 暂存区悬停：按鼠标 x 判定槽位(取代逐卡 mouseenter)
    fileLayer.addEventListener('pointerleave', () => setPileHover(null));
    { var _mcb = $('mapCheckBtn'); if (_mcb) _mcb.addEventListener('click', function () { hideMapCheck(); mapAutoStroke(); }); }   // 地图「开始验证？」→ 连线校验
    $('bundleWrap').addEventListener('click', openBundle);
    /* 点桌面空白处＝取消选中（点卡/格/预览由各自处理，不受影响）；Esc 同效 */
    $('canvas').addEventListener('click', e => {
      if (!state.selected && state.selEmptyCell == null) return;
      if (e.target.closest('.file') || e.target.closest('.node')) return;
      if (D2) {   // desk2：点空白＝收起大字版并清命中（大字版由 renderPreview 随命中清空一并收回）
        if (e.target.closest('#archiveOverlay') || e.target.closest('#archiveTabs')) return;
        state.selected = null; state.peek = null; sfx('lift'); render(); return;
      }
      // 大字版展开中：点任何空白(含暂存区)只收回棋盘、保留当前选中文书(阅读区预览不清空)，与点预览卡收回一致
      if (canvas.classList.contains('read-on-board')) {
        if (e.target.closest('#archiveOverlay') || e.target.closest('#archiveTabs')) return;   // ① 大字版下点案卷总览(覆盖热区/夹身)：只由总览自行开合，不收回大字版
        hideFullRead(); return;
      }
      // 手上是「文件格」件 + 点在暂存区空白 → 取回该文件（放回暂存区）。
      // 用暂存区矩形直接判定（不走 inStage：那个带 phase==='spread' 限制，而取回在 stroke 满盘态也要能用）
      if (state.selected && state.loc[state.selected] === 'cell') {
        // 点阅读区空白 → 纯查看该格文书（在阅读区展开阅读，落位不变）
        var _rw = $('readerWrap'); var rr = _rw && _rw.getBoundingClientRect(); var mr = 6;
        if (rr && e.clientX >= rr.left - mr && e.clientX <= rr.right + mr && e.clientY >= rr.top - mr && e.clientY <= rr.bottom + mr) {
          if (state.peek !== state.selected) { state.peek = state.selected; sfx('pageTurn'); render(); }
          return;   // 纯查看：不解除选中、不改变落位
        }
        // 取回热区 = 暂存区矩形(与 .stage-wrap.hot 高亮框一致)；卡片已紧凑左对齐、右侧留白，点空白即取回。
        var _sw = $('stageWrap'); var sr = _sw && _sw.getBoundingClientRect(); var m = 10;
        if (sr && e.clientX >= sr.left - m && e.clientX <= sr.right + m && e.clientY >= sr.top - m && e.clientY <= sr.bottom + m) {
          retrieveCell(state.cellOf[state.selected]); return;
        }
      }
      state.selected = null; state.selEmptyCell = null; state.peek = null; sfx('lift'); render();
    });
    window.addEventListener('keydown', e => {
      if (e.key === 'Escape' && (state.selected || state.selEmptyCell != null)) { state.selected = null; state.selEmptyCell = null; state.peek = null; sfx('lift'); render(); }
    });
    const sw = $('stageWrap');
    sw.tabIndex = -1;                 // 使暂存区可获得键盘焦点（方向键所需）
    sw.style.outline = 'none';

    // ── 暂存区命中判定：改用坐标矩形，不靠元素命中 ──
    // 文件层(fileLayer z=44)盖在 stageWrap(z=25)之上，鼠标停在卡片上时
    // 事件到不了 stageWrap；用指针坐标是否落在暂存区矩形内来判定，最可靠。
    let lastPX = -1, lastPY = -1;
    function inStageRect(x, y) {
      const r = sw.getBoundingClientRect();
      const m = 10;   // 容差：覆盖最顶卡片抬起的边缘与悬停余量
      return x >= r.left - m && x <= r.right + m && y >= r.top - m && y <= r.bottom + m;
    }
    function inStage(x, y) { return !D2 && state.phase === 'spread' && inStageRect(x, y); }   // 翻面/悬停让位沿用原判定
    function retrArmed() { return !!(state.selected && state.loc[state.selected] === 'cell'); }   // 手上是格文件＝取回态
    function refreshHot(x, y) {
      lastPX = x; lastPY = y;
      // 高亮暂存区(原 .hot 样式)：铺卡阶段悬停、或取回态悬停时亮出，明示「点这片可放回/取回」
      sw.classList.toggle('hot', !D2 && inStageRect(x, y) && (state.phase === 'spread' || retrArmed()));
    }
    document.addEventListener('pointermove', e => refreshHot(e.clientX, e.clientY), true);
    // 任意点击游戏画面 → iframe 取得键盘焦点（嵌入预览里方向键的前提）
    document.addEventListener('pointerdown', e => { try { window.focus(); } catch (err) {} refreshHot(e.clientX, e.clientY); }, true);

    // 滚轮翻面：指针在暂存区矩形内即生效（无论上面盖着卡片还是空隙）
    document.addEventListener('wheel', e => {
      if ($('archiveOverlay').classList.contains('show')) return;   // 总览开启时不拦滚轮，让总览面板正常滚动
      if (!inStage(e.clientX, e.clientY)) return;
      if (state.pileOrder.length < 2) return;
      e.preventDefault();
      flipPile(e.deltaY > 0);
    }, { passive: false });

    // 方向键翻面：用最后的指针位置判定是否在暂存区（与滚轮判定一致）
    window.addEventListener('keydown', e => {
      if ($('archiveOverlay').classList.contains('show') || pauseOpen()) return;   // 总览/暂停开启时不拦方向键
      if (!inStage(lastPX, lastPY)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      let down;
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') down = true;
      else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') down = false;
      else return;
      e.preventDefault();
      flipPile(down);
    });
    // 已归档卷宗档案：恢复角标 + 面板开关
    loadArchive(); initDossierDock(); buildArchiveTabs();
    $('archiveClose').addEventListener('click', closeArchive);
    $('archiveOverlay').addEventListener('click', e => { if (e.target === $('archiveOverlay')) closeArchive(); });
    document.querySelectorAll('#archiveOverlay .arch-folder:not(.active)').forEach(tab =>
      tab.addEventListener('click', () => archToast(MP.t('toast.notRetrievedYet'))));   // 宗二–四空置
    initPause();
    // 重阅（跨页发起）：从沙盘页对某网格/地图卷点「重阅」→ 本页载入即预置为「正确摆满·待起笔」
    const _rrBoot = peekReread();
    if (_rrBoot && _rrBoot.vol != null && _rrBoot.vol !== window.MP_SANDBOX_VOL && VOLUMES[_rrBoot.vol]) {
      loadVolume(_rrBoot.vol);
      const _bboot = $('blackout');   // 同入场：黑场下渲染就绪后再淡出(#blackout 首帧即黑)
      if (_bboot) { const _lb = () => { _bboot.style.transition = ''; _bboot.classList.remove('show'); };
        requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(_lb, 120))); setTimeout(_lb, 700); }
    } else {
    let startVol = 0;
    try { const c = +localStorage.getItem(CURV_KEY); if (c >= 0 && c < VOLUMES.length) startVol = c; } catch (e) {}
    if (startVol === window.MP_SANDBOX_VOL && completedSet.has(window.MP_SANDBOX_VOL)) {   // 卷四无归档棋盘：已封缄则改落首个未完成卷
      const nx = VOLUMES.findIndex((v, i) => !completedSet.has(i));
      startVol = nx < 0 ? 0 : nx;
    }
    /* 卷四（沙盘场景）封缄后回到本页：补播该卷的卷末眼神过场，再落到下一卷／终局 */
    let pend = -1;
    try {
      const p = localStorage.getItem(PEND_KEY);
      if (p != null && p !== '') { pend = +p; localStorage.removeItem(PEND_KEY); }
    } catch (e) {}
    // 重阅·卷四通关回本页补播结局：若带返回标记 → 播完该卷结局后回总览（不跳下一卷/终局）
    let _rrRet = null;
    try { const r = localStorage.getItem(REREAD_RET_KEY); if (r) { localStorage.removeItem(REREAD_RET_KEY); _rrRet = JSON.parse(r); } } catch (e) {}
    if (pend >= 0 && VOLUMES[pend]) {
      // 从沙盘补播眼神幕：先立即全黑遮住刚载入的归档桌面 + 静音归档 BGM，
      // 避免「闪一下归档页 + 音乐硬起」；眼神幕黑场建立后再撤掉预置黑幕。
      // 注意：本块在页面内联 BGM 启动脚本「之前」同步执行，且会消费掉 PEND_KEY；
      //       故用 window 标志把「补播中」告知内联启动，让它静音+不自动起播（否则同曲会从头重响＝重播）。
      window.__mpPendActive = true;
      // 立即「瞬间全黑」盖住加载中的桌面：.blackout 默认带 .5s 淡入，补播时来不及变黑就会从半透明黑幕里露出桌面(露底)，
      // 故临时去掉过渡、瞬间置黑；等眼部就位后再撤(见 startInter)，并复原过渡供其它场景(对谈幕落黑)照常淡入。
      const _bo = $('blackout'); if (_bo) { _bo.style.transition = 'none'; _bo.classList.add('show'); void _bo.offsetWidth; }
      { const _pbgm = $('bgm'); if (_pbgm) { try { _pbgm.volume = 0; _pbgm.pause(); } catch (e) {} } }
      applyVolumeChrome(VOLUMES[pend]);                      // 眼神底图按该卷配置
      const inter = null;   // 卷四(沙盘)卷末的眼神过场已去掉(用户 2026-12-02:去掉本卷转场);文案仍留在 VOL_3.interlude
      // 重阅返回卷四：区分 Case A(重阅的正是「发起重阅时所在卷」＝卷四本身 → 转正常推进，往下进过场/下一卷)
      //            与 Case B(在更靠后的卷里重阅卷四 → 播完卷四结局，回到发起重阅时所在的那一卷)。
      let _rrCaseA = false;
      if (_rrRet) {
        const _rv = (_rrRet.returnVol != null ? _rrRet.returnVol : 0);
        _rrCaseA = (_rv === pend);                                        // 发起重阅时就在卷四 → Case A（往下推进）
        if (_rrCaseA) { rereadActive = false; rereadReturnVol = null; }   // 转正常通关推进（不再回卷四）
        else { rereadActive = true; rereadReturnVol = _rv; }              // Case B：播完回原卷
      }
      const allDone = completedSet.size >= VOLUMES.length;
      const _fwd = !_rrRet || _rrCaseA;                                   // 往前推进（普通通关 或 重阅 Case A）
      let ni = -1; if (_fwd && !allDone) { for (let i = 0; i < VOLUMES.length; i++) if (i !== pend && !completedSet.has(i)) { ni = i; break; } }
      const loadNext = _fwd ? (ni >= 0 ? () => { restoreBgm(); showVolumeTitle(ni, () => loadVolume(ni)); } : null) : finishReread;   // Case B → finishReread 回原卷；其余 → 下一卷
      const outro = _fwd ? (allDone ? ENDING : null) : null;
      const startInter = () => {
        if (inter && inter.talk) playTalk(inter, loadNext, outro);
        else if (inter) playInterlude(inter, loadNext, outro);
        else if (outro) runOutro(outro);
        else if (loadNext) loadNext();
        // 过场自身已在开幕即瞬时黑场(cine-scene 无过渡置黑)，_bo 使命(遮页面加载闪)已完成 → 尽快撤掉，
        // 好让「眼睑张开(睁眼)」这段眨眼过渡露出来(旧 520ms 会把整段睁眼盖住＝卷四缺了眨眼过渡)；撤幕后底下是过场黑场，不会露桌面。
        if (_bo) setTimeout(() => { _bo.classList.remove('show'); _bo.style.transition = ''; }, 120);
      };
      let _filed = false; try { _filed = sessionStorage.getItem('mp_sb_filed') === '1'; sessionStorage.removeItem('mp_sb_filed'); } catch (e) {} if (_filed) ebOff(true);   // 文书在沙盘页已经当着玩家的面入了簿:不再抬一遍墙
      if (!_rrRet && !_filed && DESK2_ON && window.EventBook) {                     // 沙盘封缄回来：先抬头看墙(本卷新件入簿)，再播卷末过场
        if (_bo) { _bo.classList.remove('show'); _bo.style.transition = ''; }  // wallSettle 自带黑场
        setTimeout(() => wallSettle(pend, startInter), 120);
      } else setTimeout(startInter, 200);
    } else {
      // ③ 入场：首帧即黑遮住加载中的桌面（与开场淡黑无缝衔接），待卷宗桌面完成一帧真实绘制后再淡入 → 消除「验证区包裹」入场闪动
      const _ebo = $('blackout');
      if (_ebo) { _ebo.style.transition = 'none'; _ebo.classList.add('show'); void _ebo.offsetWidth; }
      loadVolume(startVol);   // 续上次所在卷（含其半成品存档），在黑场下渲染
      /* 宗末格子戏演到一半退出/刷新:五卷都已封缄,桌上是空的,不能停在这里——黑场里直接回到窗前接着演;演完了正在换宗的,接着换宗 */
      { const _wpS = wpLoad(), _wpD = window.MP_CASE && MP_CASE.windowPlay;
        if (_wpS && completedSet.size < VOLUMES.length) wpSave(null);          // 这一宗还没做完(重玩/跳卷):上一回留下的记录作废
        else if (_wpS && _wpD && !_wpD.draft && window.MP_WINPLAY && D2) {
          wpBlack(true, 1);
          setTimeout(() => {
            if (!_wpS.done) { playWindowPlay(_wpD, () => { if (ENDING) runOutro(ENDING); }, 'resume'); return; }
            if (!(ENDING && (ENDING.next || ENDING.passage))) wpBlack(false, 600);
            if (ENDING) runOutro(ENDING);
          }, 650);
        } }
      if (_ebo) {
        const _lift = () => { _ebo.style.transition = ''; _ebo.classList.remove('show'); };   // 复原 .5s 过渡并淡出，露出已就绪的桌面
        requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(_lift, 120)));   // 等布局/no-anim 清除 + 底图解码后再淡出，不露出未就绪桌面
        setTimeout(_lift, 700);   // 兜底：后台标签 rAF 被暂停时也能撤黑，绝不卡在全黑
      }
    }
    }

    // 键盘：Esc 分级（关暂停/关总览/唤出暂停菜单）。1–5 跳卷调试快捷键已移除。
    addEventListener('keydown', e => {
      const tag = (e.target && e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      // Esc 分级：暂停菜单开着 → 关暂停；案卷总览开着 → 关总览；都没有 → 唤出暂停菜单
      if (e.key === 'Escape') {
        if (pauseOpen()) { closePause(); return; }
        if ($('archiveOverlay').classList.contains('show')) { closeArchive(); return; }
        const cine = $('cine');   // 仅过场动画进行中不唤出暂停；对谈幕(talk)允许 ESC 唤出暂停返回主菜单
        if (cine && cine.classList.contains('active')) return;
        openPause(); return;
      }
    });
  }

  /* ===========================================================
     暂停菜单：音量 / 继续 / 返回主菜单
     =========================================================== */
  function pauseOpen() { const p = $('pause'); return !!(p && p.classList.contains('show')); }
  function getVol() { let v = 20; try { v = parseInt(localStorage.getItem('missplaced_volume'), 10); } catch (e) {} return isNaN(v) ? 20 : Math.max(0, Math.min(100, v)); }
  function syncPauseVol() {
    const s = $('pauseVol'), num = $('pauseVolNum'); if (s) { const v = getVol();
      s.value = v; s.style.setProperty('--fill', v + '%'); if (num) num.textContent = v; }
    const s2 = $('pauseSfx'), num2 = $('pauseSfxNum'); if (s2) { const sv = getSfxVol();
      s2.value = sv; s2.style.setProperty('--fill', sv + '%'); if (num2) num2.textContent = sv; }
  }
  window.__mpSyncPauseVol = syncPauseVol;   // 供 archive.html 内联的跨文档 storage 同步调用（否则够不着此作用域→ReferenceError）
  // 供卷一新手引导的「最终核对」子引导定位圆圈：起点①/相邻格/终点② 的节点 id
  /* 新手引导·一笔画聚光循环：解出一条完整连线（起点→按 order 升序过各必达→走遍全部格→终点）。
     与玩家实际约束同形；仅小盘(卷一引导)调用，超过上限直接返回 null。 */
  function solveStrokePath() {
    try {
      if (isMap() || !startNode || !endNode || !NODES.length || NODES.length > 16) return null;
      var total = NODES.length, idx = {}; NODES.forEach(function (n) { idx[n.id] = n; });
      var path = [startNode.id], ok = false;
      function archCount(p) { var c = 0; for (var i = 0; i < p.length; i++) { var n = idx[p[i]]; if (n && n.kind === 'archive') c++; } return c; }
      function can(n, p) {
        if (n.kind === 'archive') {
          var need = ARCHIVE_NODES[archCount(p)];                 // 下一个应进入的必达（按 order 升序）
          if (!need || n.order !== need.order) return false;
          if (n.id === endNode.id && p.length < total - 1) return false;   // 终点只能最后进入
        }
        return true;
      }
      (function dfs() {
        if (path.length === total) { ok = path[path.length - 1] === endNode.id; return ok; }
        var last = idx[path[path.length - 1]];
        for (var i = 0; i < NODES.length; i++) { var n = NODES[i];
          if (path.indexOf(n.id) >= 0 || !adjacent(last, n) || !can(n, path)) continue;
          path.push(n.id); if (dfs()) return true; path.pop();
        }
        return false;
      })();
      return (ok && path.length === total) ? path.slice() : null;
    } catch (e) { return null; }
  }
  window.__mpStrokeCells = function () {
    try {
      if (!VOL || isMap() || !startNode || !endNode) return null;
      var up = NODES.find(function (n) { return n.col === startNode.col && n.row === startNode.row - 1; });
      var nb = up || NODES.find(function (n) { return adjacent(startNode, n); });
      return { start: startNode.id, next: nb ? nb.id : null, end: endNode.id, path: solveStrokePath() };   // path：完整连线序列(供引导聚光循环)
    } catch (e) { return null; }
  };
  // 新手引导：判断整盘必达格是否已摆满（用于「改正错格后重启一笔画引导」）
  window.__mpBoardFull = function () {
    try { return ARCHIVE_NODES.length > 0 && ARCHIVE_NODES.every(function (n) { return state.cellFill[n.id]; }); }
    catch (e) { return false; }
  };
  /* 音效音量：与 BGM 分开一条推杆（sfx.js / sfx-samples.js 自行读盘） */
  function getSfxVol() { let v = 80; try { v = parseInt(localStorage.getItem('missplaced_sfx_volume'), 10); } catch (e) {} return isNaN(v) ? 80 : Math.max(0, Math.min(100, v)); }
  function applyVol(v) {
    try { localStorage.setItem('missplaced_volume', String(v)); } catch (x) {}
    try { window.missplacedVolume = v / 100; if (window.applyMissplacedVolume) window.applyMissplacedVolume(); } catch (x) {}
    try { const bgm = $('bgm'); if (bgm) bgm.volume = v / 100 * 0.7; } catch (x) {}
  }
  function openPause() { const p = $('pause'); if (!p) return; syncPauseVol(); p.classList.add('show'); }
  function closePause() { const p = $('pause'); if (p) p.classList.remove('show'); }
  function initPause() {
    const p = $('pause'); if (!p) return;
    const s = $('pauseVol');
    if (s) s.addEventListener('input', () => { const v = Math.max(0, Math.min(100, parseInt(s.value, 10) || 0)); applyVol(v); syncPauseVol(); });
    d2CalmSync(); { const cb = $('pauseCalm'); if (cb && !cb._w) { cb._w = 1; cb.addEventListener('click', () => { try { localStorage.setItem('missplaced_calm', d2Calm() ? '0' : '1'); } catch (e) {} d2CalmSync(); }); } }
    const s2 = $('pauseSfx');
    if (s2) s2.addEventListener('input', () => {
      const v = Math.max(0, Math.min(100, parseInt(s2.value, 10) || 0));
      try { localStorage.setItem('missplaced_sfx_volume', String(v)); } catch (x) {}
      syncPauseVol();
      try { if (window.SFX && SFX.knot) SFX.knot(3, 6); } catch (x) {}
    });
    /* 跨文档同步：其它页面改了两条推杆，本页的暂停菜单也跟着变 */
    window.addEventListener('storage', function (e) {
      if (e && e.key && e.key !== 'missplaced_volume' && e.key !== 'missplaced_sfx_volume') return;
      syncPauseVol();
    });
    $('pauseResume').addEventListener('click', closePause);
    $('pauseHome').addEventListener('click', () => { persist(); __mpNav('opening', 'opening.html'); });
    { const q = $('pauseQuit'); if (q) q.addEventListener('click', () => { persist(); __mpQuit(); }); }
    p.addEventListener('click', e => { if (e.target === p) closePause(); });   // 点幕布空白处＝继续
  }
  init();

  /* 开发/调试钩子：跳卷、查状态、自动填档 */
  function autoFill(correct) {
    if (state.phase === 'closed') openBundle();
    if (D2) {   // desk2：文书不离桌，只把标签记到文书上（调试：先把邮管里的全部取到桌上）
      tubeClear(); state.tube.at = [null, null, null]; state.tube.next = state.pileOrder.length;
      DOCS.forEach(d => { if (state.loc[d.id] !== 'pile') { state.loc[d.id] = 'pile'; if (state.dock.indexOf(d.id) === -1) state.dock.push(d.id); state.desk[d.id] = tubeSpot(state.dock.length - 1); } });
      ARCHIVE_NODES.forEach(n => {
        if (state.cellFill[n.id]) return;
        let doc = (correct !== false) ? DOCS.find(d => CORRECT[d.id] === n.entry && !state.cellOf[d.id]) : null;
        if (!doc) doc = DOCS.find(d => !state.cellOf[d.id]);
        if (!doc) return;
        state.cellOf[doc.id] = n.id; state.cellFill[n.id] = doc.id;
      });
      afterCellChange();
      return 'tagged stage=' + state.stage;
    }
    ARCHIVE_NODES.forEach(n => {
      if (state.cellFill[n.id]) return;                 // 已占的格不再覆写（否则一份被顶掉就凭空消失）
      let doc;
      // 地图卷的对应关系写在 n.doc 上；网格卷才是 CORRECT[docId] === n.entry
      if (correct !== false) doc = isMap()
        ? DOCS.find(d => d.id === n.doc && state.loc[d.id] !== 'cell')
        : DOCS.find(d => CORRECT[d.id] === n.entry && state.loc[d.id] !== 'cell');
      if (!doc) doc = DOCS.find(d => state.loc[d.id] !== 'cell' && !Object.values(state.cellFill).includes(d.id));
      if (!doc) return;
      state.loc[doc.id] = 'cell';
      state.cellOf[doc.id] = n.id;
      state.cellFill[n.id] = doc.id;
    });
    const i = state.pileOrder.findIndex(id => state.loc[id] === 'cell');
    state.pileOrder = state.pileOrder.filter(id => state.loc[id] !== 'cell');
    state.reading = state.reading.map(id => (id && state.loc[id] === 'cell') ? null : id);
    afterCellChange();
    return 'filled phase=' + state.phase;
  }
  window.MISSPLACED = { passage: (cb) => window.MP_PASSAGE && MP_PASSAGE.play((window.MP_CASE.ending || {}).passage || {}, { sfx, onDone: (el) => { if (cb) cb(); if (el) { el.classList.remove('in'); setTimeout(() => el.remove(), 800); } } }), windowPlay: (cb, mode) => playWindowPlay(window.MP_CASE.windowPlay, cb, mode), loadVolume, autoFill, playInterlude, playTalk, archiveCurrentVolume, openArchive, closeArchive, goToVolume, retryTutorial,
    get completed() { return Array.from(completedSet).sort((a, b) => a - b); },
    get progress() { return progress; },
    get state() { return state; }, get vol() { return VOL; }, get deskSize() { return deskSize; }, VOLUMES };
})();
