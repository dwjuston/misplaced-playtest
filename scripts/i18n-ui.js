/* ===========================================================
   错置 / Misplaced — UI 词条表（配置表）
   各场景界面词 / 按钮 / 提示的中英对照，集中一处维护。
   载入顺序：必须在 i18n.js 之后（合并进 MP.UI，同一引用，t() 立即可见）。
   ★ 英文为初稿，供校订。键名规则：<场景/域>.<语义>
   =========================================================== */
(function () {
  if (!window.MP || !window.MP.UI) return;
  Object.assign(window.MP.UI, {

    /* ——— 开场·标题菜单 ——— */
    'menu.start':    { zh: '开始游戏', en: 'Start' },
    'menu.continue': { zh: '继续游戏', en: 'Continue' },   // 有存档进度时的开始按钮
    'menu.slots':    { zh: '存档位',   en: 'Save Slots' },
    'menu.settings': { zh: '设 置',    en: 'Settings' },

    /* ——— 设置面板 ——— */
    'set.head':     { zh: '设置', en: 'Settings' },
    'set.volume':   { zh: '音量', en: 'Volume' },
    'set.sfx':      { zh: '音效', en: 'Sound Effects' },
    'set.language': { zh: '语言', en: 'Language' },

    /* ——— 通用界面 chrome（跨场景复用）——— */
    'ui.office':    { zh: '主审法官办公室', en: 'Office of the Presiding Judge' },   // 仅用于入场「七天后」之后的标题卡（场景顶栏已移除）
    'ui.casebar':   { zh: '列车谋杀案', en: 'The Train Murder' },
    'ui.casno.retrial': { zh: '诺塔巴尔托洛案', en: 'The Notarbartolo Case' },
    'ui.lapse':     { zh: '七 天 后', en: 'Seven Days Later' },
    'ui.pauseHead': { zh: '暂 停<span>PAUSA</span>', en: 'Paused<span>PAUSA</span>' },
    'ui.resume':    { zh: '继续', en: 'Resume' },
    'ui.resumeCase':{ zh: '继续办案', en: 'Resume Case' },
    'ui.mainmenu':  { zh: '返回主菜单', en: 'Main Menu' },
    'ui.quit':      { zh: '退出游戏', en: 'Quit Game' },

    /* ——— 归档场(archive) UI ——— */
    'ui.strokeBoard': { zh: '一笔画棋盘', en: 'One-Stroke Board' },
    'ui.mapHint':     { zh: '把地图摊开来……<b>向左拖</b>。', en: 'Unroll the map… <b>drag left</b>.' },
    'ui.archived':    { zh: '已归档', en: 'Filed' },
    'ui.caseOverview':{ zh: '案卷总览', en: 'Case Overview' },
    'ui.retryTutorial':{ zh: '重试引导', en: 'Retry Tutorial' },
    'ui.reread':{ zh: '重阅', en: 'Re-read' },
    'ui.startVerify': { zh: '开始验证', en: 'Start verification' },
    'overview.case1': { zh: '第一宗', en: 'Dossier I' },
    'overview.case2': { zh: '第二宗', en: 'Dossier II' },
    'overview.case3': { zh: '第三宗', en: 'Dossier III' },
    'overview.case4': { zh: '第四宗', en: 'Dossier IV' },

    /* ——— 沙盘场(sandbox·卷四) UI ——— */
    'sb.title':      { zh: '卷四　铁路站务材料', en: 'Vol. IV — Railway Station Records' },
    'sb.terrain':    { zh: '地形',   en: 'Terrain' },
    'sb.personnel':  { zh: '经手人', en: 'Personnel' },
    'sb.eventcard':  { zh: '事件卡', en: 'Event' },
    'ui.reset':      { zh: '重置',   en: 'Reset' },
    'sb.mapHint':    { zh: '把勘车图摊开来……<b>向左拖</b>。', en: 'Unroll the map… <b>drag left</b>.' },
    'sb.hintRead':   { zh: '先看看这些文书上写了什么。', en: 'See what these documents say.' },
    'sb.hintNote':   { zh: '这一条……得记下来。', en: 'This one… should be noted.' },
    'sb.hintPlace':  { zh: '把它放回那天该在的地方。', en: 'Put it back where it belongs.' },
    'sb.restored':   { zh: '复原无误。', en: 'Restored.' },
    'sb.docFallback':{ zh: '文书{n}', en: 'Document {n}' },
    'sb.slotEvent':  { zh: '事件位', en: 'Event' },
    'sb.slotStation':{ zh: '{n} 站', en: 'Station {n}' },
    'sb.locked':     { zh: '这一处已经定了。动不得。', en: 'This one is set. It won’t move.' },
    'sb.replace':    { zh: '重新摆。', en: 'Try again.' },
    'sb.mapOpened':  { zh: '勘车图，摊开了。', en: 'The map is unrolled.' },
    /* 校验失败提示（拼接：各错卡类型 join(sep) + suffix）→ 形如「事件卡、经手人放错了……」*/
    'sb.pStation':   { zh: '站点', en: 'Stations' },
    'sb.pTerrain':   { zh: '地形卡', en: 'Terrain cards' },
    'sb.pEvent':     { zh: '事件卡', en: 'Event cards' },
    'sb.pPersonnel': { zh: '经手人', en: 'Personnel' },
    'sb.pSep':       { zh: '、', en: ', ' },
    'sb.pSuffix':    { zh: '放错了……', en: ' misplaced…' },

    /* ——— 归档引擎(archive-multi) — 总览渲染 ——— */
    'ov.inProgress':   { zh: '进行中', en: 'In progress' },
    'ov.goVol':        { zh: '前往此卷', en: 'Go to this dossier' },
    'ov.current':      { zh: '　当前', en: ' — current' },
    'ov.unfiled':      { zh: '未归档', en: 'Unfiled' },
    'ov.emptyArchive': { zh: '尚无归档卷宗<br>完成一卷，正文便收录于此', en: 'No dossiers filed yet<br>Complete a volume to file it here' },
    'ov.noFile':       { zh: '（无对应文件）', en: '(No matching file)' },
    'ov.noMap':        { zh: '（无地图）', en: '(No map)' },

    /* ——— 卷一新手引导·区域标签（电影式入场） ——— */
    'tut.bundle': { zh: '卷宗包', en: 'Bundle' },
    'tut.reader': { zh: '阅读区', en: 'Reading Area' },
    'tut.board':  { zh: '验证区', en: 'Verification Area' },
    /* ——— 卷一新手引导·分步教学（强制逐步） ——— */
    'tut.s1': { zh: '抽取文件', en: 'Extract the files' },
    'tut.s2': { zh: '滚轮翻检这叠，选择一份细看', en: 'Scroll to flip the stack, choose one to read' },
    'tut.s3': { zh: '鼠标悬停在序号格上，<br>可查看该格应放入的文件名。', en: 'Hover a numbered cell to see which file it wants.' },
    'tut.s3b': { zh: '点击一个序号格，<br>将刚才选中的文件放入格中。', en: 'Click a numbered cell to place the file you selected.' },
    'tut.read': { zh: '点阅读区里展开的文件卡，<br>翻看全文大字版。', en: 'Click the opened file card in the reading area to read it in full.' },
    'tut.ink': { zh: '长按拖拽可在文中勾画；<br>右键点笔迹可删除该条。', en: 'Press and hold, then drag to annotate; right-click a mark to delete it.' },
    'tut.readback': { zh: '再点文件卡 / 点棋盘外空白，<br>即可回到棋盘。', en: 'Click the file card again, or the empty desk, to return to the board.' },
    'tut.retrieve': { zh: '取回文件？点击棋盘上的已填格，<br>再点击暂存区空白处。', en: 'Retrieve a file? Click a filled cell on the board, then click an empty spot in the staging area.' },
    'tut.s5b': { zh: '当完成全部的序号格放置，<br>即可开始最终核对。', en: 'Once every numbered cell is filled, you can begin the final check.' },
    'tut.skip': { zh: '跳过引导', en: 'Skip tutorial' },
    'tut.skipConfirm': { zh: '确定跳过整个新手引导？', en: 'Skip the whole tutorial?' },
    'tut.skipYes': { zh: '确定跳过', en: 'Skip' },
    'tut.skipNo': { zh: '继续引导', en: 'Keep going' },
    /* 一笔画子引导：最终核对按钮 + 三步 */
    'tut.verifyBtn': { zh: '最终核对', en: 'Final Check' },
    'tut.v1': { zh: '长按起点，开始一笔画验证', en: 'Press and hold the start cell to begin the one-stroke check.' },
    'tut.v2': { zh: '保持长按，向任意相邻格滑动', en: 'Keep holding, and slide to any adjacent cell.' },
    'tut.v3': { zh: '一笔画填满所有空格，最终落在数字「②」', en: 'Fill every cell in one stroke, ending on cell ②.' },
    'tut.vwrong': { zh: '文件放错了，需要取回重选。', en: 'A file is misplaced. Retrieve it and choose again.' },
    'tut.vok': { zh: '此文件验证正确，无需更换。', en: 'This file checks out — no need to replace it.' },

    /* ——— 归档引擎 — 棋盘起收 / 问答 ——— */
    'board.start': { zh: '起', en: 'Start' },
    'board.end':   { zh: '收', en: 'End' },
    'qa.q':        { zh: '问', en: 'Q' },
    'qa.a':        { zh: '答', en: 'A' },

    /* ——— 归档引擎 — 法官呓语分区提示 ——— */
    'hint.bundle':      { zh: '先<b>拆开卷宗包</b>。', en: 'First <b>unwrap this bundle</b>.' },
    'hint.boardWrong':  { zh: '不对……<b>标红那几处</b>放错了。更换另一份文件。', en: 'Not right… <b>The red items</b> are misfiled.\nSwap this for another.' },
    'hint.boardVerify': { zh: '是时候验证文书与清单是否吻合了。<br>1为起笔，{n}为落笔，依次经过所有格子，<b>现在就来闭环它们</b>。', en: 'Check the files against the index.<br>Trace every cell from 1 to {n} and <b>complete the path</b>.' },
    /* hint.reader2/reader3/readerFull 已删：为旧「双阅读槽·对调/摊满」交互所写，交互放开后永不触发 */
    'hint.stage':       { zh: '<b>上下翻检</b>这叠，取一份细看。', en: '<b>Leaf through</b> the stack and choose one.' },

    /* ——— 归档引擎 — 玩法 toast ——— */
    'toast.alreadyOk':       { zh: '这份确认无误，没有问题。', en: 'This one checks out.' },
    'toast.strokeUnfinished':{ zh: '一笔未竟……从头再走。', en: 'The stroke is unfinished… start over.' },
    'toast.stationsOk':      { zh: '各站无误。', en: 'All stations correct.' },
    'toast.continueOn':      { zh: '……接着往下。', en: '… let’s carry on.' },
    'toast.notRetrievedYet': { zh: '这一宗，还没调取。', en: 'Dossier not retrieved.' },
    'error.misfiled':        { zh: '归档有误。', en: ' — misfiled.' },
    'sep.dun':               { zh: '、', en: ', ' },

    /* ——— 卷末对谈 — 名牌（角色/姓名）——— */
    'talk.roleLeri':  { zh: '合议庭法官', en: 'Judge of the Panel' },
    'talk.roleChief': { zh: '合议庭庭长', en: 'President of the Panel' },
    'talk.roleClerk': { zh: '书记员', en: 'Clerk of the Court' },
    'talk.nameLeri':  { zh: '埃托雷·莱昂', en: 'Ettore Leone' },
    'talk.nameChief': { zh: '卡洛·里纳尔迪', en: 'Carlo Rinaldi' },
    'talk.nameClerk': { zh: '书记员', en: 'Clerk of the Court' },

    /* ——— 案卷总览浮层(dossier-dock) UI ——— */
    'dd.sandboxFallback':  { zh: '沙盘复原', en: 'Sandbox Restoration' },
    'dd.mapStations':      { zh: '第337次列车途经站点', en: 'Stations along Train No. 337' },
    'dd.mapMaterials':     { zh: '铁路沿线站务材料分布', en: 'Station Records along the Line' },
    'dd.fasc1':            { zh: '宗　一', en: 'Dossier I' },
    'dd.fasc2':            { zh: '宗　二', en: 'Dossier II' },
    'dd.fasc3':            { zh: '宗　三', en: 'Dossier III' },
    'dd.fasc4':            { zh: '宗　四', en: 'Dossier IV' },
    'dd.notRetrievedTitle':{ zh: '此宗尚未调取', en: 'Dossier not retrieved.' },
    'dd.notRetrievedStamp':{ zh: '未调取', en: 'NOT RETRIEVED' },
    'dd.notRetrievedSub':  { zh: '此宗卷宗尚未送达本庭', en: 'This dossier has not reached the court.' },

    /* ——— 镜后场(mirror·结局) UI ——— */
    'mirror.openFrame':  { zh: '▸ 打开画框', en: '▸ Open the Frame' },
    'mirror.retrialBar': { zh: '诺塔巴尔托洛案　博洛尼亚审判', en: 'The Notarbartolo Case — Bologna Trial' },
    'mirror.florence':   { zh: '博洛尼亚　一九〇四', en: 'Bologna — 1904' },
    'mirror.dialLead':   { zh: '— 三位密码盘　停在 787 —', en: '— Three-dial lock, stopped at 787 —' },
    'mirror.inspectSafe':{ zh: '审视保险柜', en: 'Examine the Safe' },
    'mirror.demoEnd':    { zh: '错置　试玩结束', en: 'Misplaced — Demo End' },
    'mirror.thanks':     { zh: '感谢您的试玩', en: 'Thank you for playing.' },

    /* ——— 开场·案情提要 CTA / 过场 ——— */
    'open.goChief': { zh: '前往审判长办公室 ▸', en: 'To the Presiding Judge’s Office ▸' },
    'open.reportChief': { zh: '向主审法官报道 ▸', en: 'Report to the Presiding Judge ▸' },

    /* ——— 存档位·相对时间 ——— */
    'time.justNow': { zh: '刚刚', en: 'just now' },
    'time.minAgo':  { zh: '{n} 分钟前', en: '{n} min ago' },
    'time.hrAgo':   { zh: '{n} 小时前', en: '{n} hr ago' },
    'time.dayAgo':  { zh: '{n} 天前', en: '{n} d ago' },
    'time.date':    { zh: '{m}月{d}日', en: '{m}/{d}' },
    'open.delivering': { zh: '卷 宗 呈 送 中', en: 'Dossier in Transit' },

    /* ——— 开场·案情提要（简介屏）——— */
    'story.tag': { zh: '案情提要', en: 'Case Summary' },
    'story.p1': { zh: '1893年，意大利。一列驶往巴勒莫的火车上，一位显赫贵族离奇身亡。', en: '1893, Italy. An eminent nobleman dies mysteriously aboard a train to Palermo.' },
    'story.p2': { zh: '案发后的八年间，案件几经审理，真凶却始终逍遥法外。', en: 'For eight years the case drags through the courts, and the killers remain free.' },
    'story.p3': { zh: '1901年，此案移交博洛尼亚重罪法院审理。开庭之前，旧卷宗还存放在巴勒莫法院的档案库里，一名神秘人悄然潜入，企图篡改卷宗、掩埋证据。', en: '1901: the case is transferred to the Assize Court of Bologna. Before the trial opens, with the old files still held in the Palermo court archive, an intruder slips in to alter the evidence.' },
    'story.p4': { zh: '作为本案的助理法官之一，你奉派到巴勒莫清点案卷，在档案库里意外撞见了他。为求脱身，神秘人将你击晕，并趁机破坏了部分卷宗。', en: 'Sent to Palermo to take stock of the files, you catch him at it. He knocks you unconscious and escapes, leaving part of the dossier damaged.' },
    'story.p5': { zh: '你在巴勒莫的一间病房里醒来。大夫嘱咐你静养，暂时不得离开；残缺、错乱而又斑驳的旧案档案，被陆续送到了你的桌上。你必须凭借梳理与整合卷宗的能力，重新串联线索，还原事实真相。', en: 'You wake in a hospital room in Palermo. The doctor orders rest and you may not leave; the damaged files are brought to your desk. Reconnect the clues and uncover the truth.' },

    /* ——— 开场·存档位选择屏 ——— */
    'slot.label':       { zh: '案卷存档', en: 'Saved Cases' },
    'slot.tagCur':      { zh: '当前进度', en: 'Current' },
    'slot.tagOther':    { zh: '另一存档', en: 'Other Save' },
    'slot.tagNew':      { zh: '新的存档', en: 'New Save' },
    'slot.statAllDone': { zh: '已通览全卷', en: 'All volumes read' },
    'slot.statEmpty':   { zh: '空置档',   en: 'Empty' },
    'slot.volN':        { zh: '第{n}卷',  en: 'Vol. {n}' },   // {n} 由代码替换为罗马数字
    'slot.new':         { zh: '新建',     en: 'New' },
    'slot.overwrite':   { zh: '覆盖',     en: 'Overwrite' },
    'slot.continue':    { zh: '继续',     en: 'Continue' },
    'slot.confirmTag':  { zh: '确认覆盖？', en: 'Overwrite?' },
    'slot.confirmStat': { zh: '不可撤销',  en: 'Cannot be undone' },
    'slot.yes':         { zh: '是',       en: 'Yes' },
    'slot.no':          { zh: '否',       en: 'No' },

    /* ——— 开场·跳过开场按钮（二周目）——— */
    'open.skipIntro':   { zh: '跳过开场 ›', en: 'Skip Intro ›' },

    /* ——— 开场·一笔画状态提示（当前隐藏，保留以备启用）——— */
    'stroke.retry':     { zh: '一笔未竟，从①重画', en: 'Unfinished — redraw from ①' },
    'stroke.retrySkip': { zh: '一笔未竟　可点「跳过」自动描完', en: 'Unfinished — tap Skip to auto-complete' },
    'stroke.start':     { zh: '按住 ① 起笔，一笔连过所有格', en: 'Hold ① and trace every cell in one stroke' },
    'stroke.autofill':  { zh: '自动描画中…', en: 'Tracing automatically…' }

  });
})();
