/* ===========================================================
   event-book.js — 事件簿（跨全五宗 · 7线×年表 · 顶部悬吊卷宗夹）
   接入正式引擎：仅在宗二(MP_ACTIVE_CASE===2)挂载；宗一代码路径完全不经过本文件。
   数据：宗一/三/四/五 读 window.CASE_DOCS(scripts/case-docs.js)，宗二读 window.MP_CASES[2]
         (引擎最新结构化数据，经适配器拍平为 {head,text,cell})；浏览式呈现(不门控)，封缄结算仍可程序化 open。
   自带作用域 CSS(全部限定在 #eb-root / #eb-modal)，不与引擎样式冲突。不改 DossierDock。
   =========================================================== */
(function (w) {
  'use strict';
  if (w.EventBook) return;

  /* ---------- 作用域样式 ---------- */
  var CSS = `
  #eb-root{--parch:#efe6cf;--parch2:#e4d7b6;--ink:#342a1e;--ink-soft:#6a5a44;--line:#c3ac82;--line2:#b09468;--gold:#9a7a3e;--red:#9a2f22;--red-bg:#f1d8d0;--green:#4a6a3a;--serif:"Songti SC","Noto Serif CJK SC",Georgia,serif;}
  #eb-root{position:absolute;inset:0;pointer-events:none;z-index:262}
  #eb-root *{box-sizing:border-box}
  #eb-root .eb-hot{position:absolute;top:0;left:0;right:0;height:48px;pointer-events:auto;z-index:1}
  #eb-root .eb-dock{position:absolute;top:0;left:50%;width:1440px;height:auto;transform:translate(-50%,-100%);transition:transform .42s cubic-bezier(.2,.72,.2,1);pointer-events:auto;z-index:2}
  #eb-root .eb-dock[data-state="peek"]{transform:translate(-50%,calc(-100% + 60px))}
  #eb-root .eb-dock[data-state="open"]{transform:translate(-50%,0)}
  #eb-root .eb-body{position:relative;border-radius:0 0 16px 16px;overflow:hidden;display:flex;flex-direction:column;
    background:repeating-linear-gradient(0deg,rgba(0,0,0,.015) 0 3px,transparent 3px 40px),linear-gradient(180deg,#cdb98e 0,#d8c6a0 44px,var(--parch) 130px 100%);
    border:2px solid #5a3f22;border-top:none;box-shadow:0 30px 72px rgba(0,0,0,.55)}
  #eb-root .eb-peek{position:absolute;left:50%;bottom:-38px;transform:translateX(-50%);min-width:150px;height:40px;padding:0 28px;display:flex;align-items:center;justify-content:center;gap:11px;cursor:pointer;background:linear-gradient(#5a3f22,#3f2c17);color:#f0e0bf;font-family:var(--serif);letter-spacing:6px;font-size:22px;border-radius:0 0 13px 13px;box-shadow:0 9px 18px rgba(0,0,0,.42)}
  #eb-root .eb-scroll{padding:16px 26px 18px;display:flex;flex-direction:column}
  #eb-root .eb-faces{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:0 2px 10px;font-family:var(--serif)}
  #eb-root .eb-faces-lb{font-size:13px;color:#7a5520;margin-right:2px}
  #eb-root .eb-fchip{display:inline-flex;align-items:center;gap:5px;padding:3px 11px 3px 4px;border:1px solid var(--line2);border-radius:999px;background:var(--parch);color:var(--ink);font-family:var(--serif);font-size:13px;cursor:pointer;line-height:1}
  #eb-root .eb-fchip.eb-fall{padding:4px 13px}
  #eb-root .eb-fav{width:20px;height:20px;border-radius:50%;overflow:hidden;border:1px solid var(--line2);flex:0 0 auto;display:block}
  #eb-root .eb-fchip:hover{border-color:var(--gold)}
  #eb-root .eb-fchip.on{background:#3f2c17;color:#f0e0bf;border-color:var(--gold);box-shadow:0 0 0 2px rgba(154,122,62,.35)}
  #eb-root .eb-mx{display:grid;gap:0;width:100%}
  #eb-root .eb-corner{border-bottom:2px solid var(--line2);display:flex;align-items:flex-end;justify-content:center;padding-bottom:5px;font-size:10px;color:var(--ink-soft);font-family:var(--serif)}
  #eb-root .eb-th{border-bottom:2px solid var(--line2);border-left:1px solid var(--line);padding:7px 4px;text-align:center;font-family:var(--serif);font-weight:700;font-size:12.5px;line-height:1.22;color:#fff;display:flex;align-items:center;justify-content:center}
  #eb-root .eb-rail{border-bottom:1px solid var(--line);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:5px 4px;font-family:var(--serif);min-height:48px}
  #eb-root .eb-rail b{font-size:16px;letter-spacing:1px}
  #eb-root .eb-rail span{font-size:10px;color:var(--ink-soft);margin-top:2px}
  #eb-root .eb-cell{position:relative;border-left:1px solid var(--line);border-bottom:1px solid var(--line);min-height:48px;padding:5px 5px 4px;display:flex;flex-wrap:wrap;gap:3px;align-content:flex-start}
  #eb-root .eb-cell.empty{background:repeating-linear-gradient(45deg,transparent 0 7px,rgba(0,0,0,.02) 7px 14px)}
  #eb-root .eb-first{border-left:none !important}
  #eb-root .eb-chip{position:relative;width:24px;height:24px;border-radius:6px;overflow:hidden;border:1.5px solid var(--line2);cursor:pointer;box-shadow:0 1px 3px rgba(0,0,0,.2);background:#d9cba6}
  #eb-root .eb-chip:hover{box-shadow:0 0 0 3px rgba(154,122,62,.45)}
  #eb-root .eb-chip.file{border-style:dashed;background:#ece0c0}
  /* 逐卷揭示:本卷新文书从格里「长出来」(全新 chip=缩放浮现;已有 chip 新增一份=金色脉冲)。按序错峰(inline animation-delay)。 */
  @keyframes eb-grow-in{0%{transform:scale(0);opacity:0}55%{transform:scale(1.18);opacity:1;box-shadow:0 0 0 5px rgba(154,122,62,.55)}100%{transform:scale(1);box-shadow:0 1px 3px rgba(0,0,0,.2)}}
  /* #11 已有标识新增一份:金环更重(0→7px)、停留更久,并让右下角份数徽标弹跳一下——「+1」明确可见 */
  @keyframes eb-pulse-glow{0%{box-shadow:0 1px 3px rgba(0,0,0,.2)}25%{box-shadow:0 0 0 7px rgba(224,185,74,.85)}60%{box-shadow:0 0 0 4px rgba(224,185,74,.5)}100%{box-shadow:0 1px 3px rgba(0,0,0,.2)}}
  @keyframes eb-cnt-bump{0%,100%{transform:none}35%{transform:scale(1.7) translateY(-1px)}}
  @keyframes eb-col-grow-in{0%{opacity:0;transform:translateY(-7px)}100%{opacity:1;transform:none}}   /* #5 新列淡入 */
  #eb-root .eb-chip.eb-grow{animation:eb-grow-in .55s cubic-bezier(.2,.9,.3,1.3) both}
  #eb-root .eb-chip.eb-pulse{animation:eb-pulse-glow 1.05s ease both}
  #eb-root .eb-chip.eb-pulse .eb-cnt{animation:eb-cnt-bump 1.05s ease both;background:#8a5a1e}
  #eb-root .eb-th.eb-col-grow{animation:eb-col-grow-in .5s cubic-bezier(.2,.9,.3,1.1) both}
  /* A·「新」点:含未读新件的 chip 左上角留一枚呼吸金点,直到玩家点开该格。 */
  #eb-root .eb-new-dot{position:absolute;top:-3px;left:-3px;width:9px;height:9px;border-radius:50%;background:#e0b94a;border:1px solid #5a3d0c;box-shadow:0 0 5px rgba(224,185,74,.9);z-index:3;animation:eb-newdot-blink 1.4s ease-in-out infinite}
  @keyframes eb-newdot-blink{0%,100%{opacity:1}50%{opacity:.35}}
  #eb-root .eb-chip .eb-cnt{position:absolute;bottom:-3px;right:-3px;min-width:14px;height:14px;padding:0 3px;border-radius:999px;background:#3f2c17;color:#f0e0bf;font-size:10px;font-weight:700;display:flex;align-items:center;justify-content:center;border:1px solid var(--parch);z-index:2}
  #eb-root .eb-more{align-self:center;font-size:11px;color:var(--ink-soft);font-family:var(--serif)}
  #eb-root .eb-hint{font-size:10.5px;color:var(--ink-soft);padding:7px 2px 0;line-height:1.55}
  /* 小面板（归档新桌面用）：不再从画面正中落下盖住文书，而是挂在右栏（1320..1820）上沿，500 宽。
     栏数最多就是主题线那 8 栏，一律等分这 500 宽；栏多了头像缩一号、每格并排两枚，往下长，不横向滚。 */
  #eb-root.eb-mini .eb-hot{left:1320px;right:auto;width:500px}
  #eb-root.eb-mini .eb-dock{left:1570px;width:500px}
  #eb-root.eb-mini .eb-scroll{padding:10px 10px 12px}
  #eb-root.eb-mini .eb-faces{gap:4px;padding:0 0 7px}
  #eb-root.eb-mini .eb-faces-lb{display:none}
  #eb-root.eb-mini .eb-fchip{font-size:12px;padding:2px 8px 2px 3px}
  #eb-root.eb-mini .eb-fchip.eb-fall{padding:3px 9px}
  #eb-root.eb-mini .eb-hint{display:none}
  #eb-root.eb-mini .eb-th{font-size:12px;padding:5px 2px;line-height:1.18;text-wrap:balance}
  #eb-root.eb-mini .eb-rail{min-height:40px;padding:4px 2px}
  #eb-root.eb-mini .eb-rail b{font-size:13.5px;letter-spacing:0}
  #eb-root.eb-mini .eb-rail span{font-size:9px}
  #eb-root.eb-mini .eb-cell{min-height:40px;padding:5px 4px 4px;justify-content:center}
  #eb-root.eb-mini .eb-mx.eb-dense .eb-th{font-size:11px}
  #eb-root.eb-mini .eb-mx.eb-dense .eb-chip{width:20px;height:20px;border-radius:5px}
  #eb-root.eb-mini .eb-peek{min-width:120px;height:36px;bottom:-34px;font-size:19px;letter-spacing:5px;padding:0 20px}
  #eb-root .eb-empty-note{padding:40px 12px;text-align:center;color:#8a775a;font-family:var(--serif);font-size:15px}
  #eb-modal{position:fixed;inset:0;background:rgba(20,12,6,.38);display:none;align-items:center;justify-content:center;z-index:290;pointer-events:none}
  #eb-modal.show{display:flex}
  #eb-modal .eb-dv{pointer-events:auto}   /* 遮罩本身穿透(点面板外即关、点另一标识直接开),仅文书面板接收点击 */
  #eb-modal .eb-dv{--parch:#efe6cf;--ink:#342a1e;--ink-soft:#6a5a44;--line:#c3ac82;--parch2:#e4d7b6;--gold:#9a7a3e;--serif:"Songti SC","Noto Serif CJK SC",Georgia,serif;width:720px;max-width:86vw;height:82vh;background:var(--parch);border:2px solid var(--gold);border-radius:12px;box-shadow:0 24px 70px rgba(0,0,0,.55);display:flex;flex-direction:column;overflow:hidden;font-family:system-ui,"PingFang SC",sans-serif}
  #eb-modal .eb-dvh{position:relative;background:#3f2c17;color:#f0e0bf;font-family:var(--serif);padding:18px 44px 14px;display:flex;flex-direction:column;align-items:center;gap:6px}
  #eb-modal .eb-dvb b,.mt-card .tx b{font-weight:700}
  #eb-modal .eb-dvb .eb-red,.mt-card .tx .eb-red{color:#a3261c}
  #eb-modal .eb-dvb .eb-appr,.mt-card .tx .eb-appr{font-weight:700;letter-spacing:4px}
  #eb-modal .eb-dvb s,.mt-card .tx s{text-decoration:line-through;text-decoration-thickness:2px;color:#7a6a55}
  #eb-modal .eb-dvav{width:60px;height:60px;border-radius:13px;overflow:hidden;border:2px solid var(--gold);box-shadow:0 3px 10px rgba(0,0,0,.45);background:#d9cba6}
  /* 表头分组选择:格里有几个人头、几份散件,就并排显示几枚;点一枚切到该人/该件名下的页 */
  #eb-modal .eb-dvgroups{display:flex;flex-wrap:wrap;justify-content:center;gap:9px;max-width:100%}
  /* #12 格中多标识表头:未选中=缩小·偏灰·半透明;选中=放大·去灰·金色重环+上浮阴影——两者拉开差距 */
  #eb-modal .eb-dvg{position:relative;width:46px;height:46px;border-radius:11px;overflow:hidden;border:2px solid rgba(240,224,191,.3);background:#d9cba6;cursor:pointer;opacity:.4;filter:grayscale(.55);transform:scale(.9);transition:opacity .15s,box-shadow .15s,transform .15s,filter .15s}
  #eb-modal .eb-dvg:hover{opacity:.78;filter:grayscale(.2)}
  #eb-modal .eb-dvg.on{opacity:1;filter:none;transform:scale(1.12);border-color:var(--gold);box-shadow:0 0 0 3px rgba(154,122,62,.8),0 5px 12px rgba(0,0,0,.42);z-index:2}
  #eb-modal .eb-dvg.eb-dvg-new{opacity:1;filter:none}
  #eb-modal .eb-dvg.eb-dvg-new::after{content:"";position:absolute;top:-3px;left:-3px;width:11px;height:11px;border-radius:50%;background:#e0b94a;border:1.5px solid #3f2c17;box-shadow:0 0 5px rgba(224,185,74,.9);z-index:3}
  #eb-modal .eb-dvtab.eb-dvtab-new{color:#8a6a1e;font-weight:600}
  #eb-modal .eb-dvtab.eb-dvtab-new::before{content:"";display:inline-block;width:7px;height:7px;border-radius:50%;background:#e0b94a;margin-right:5px;vertical-align:middle;box-shadow:0 0 4px rgba(224,185,74,.9)}
  #eb-modal .eb-dvg.file{border-style:dashed}   /* 散件:文件图标+虚线边,与人物头像区分 */
  #eb-modal .eb-dvg .eb-dvg-cnt{position:absolute;bottom:-3px;right:-3px;min-width:15px;height:15px;padding:0 3px;border-radius:999px;background:#241a0c;color:#f0e0bf;font-size:10px;font-weight:700;display:flex;align-items:center;justify-content:center;border:1px solid var(--gold)}
  #eb-modal .eb-dvname{font-size:20px;letter-spacing:2px;font-weight:700}
  #eb-modal .eb-close{position:absolute;top:12px;right:16px;cursor:pointer;font-size:22px;line-height:1;color:#e9d6b0;z-index:2}
  #eb-modal .eb-dvtabs{display:flex;flex-wrap:wrap;background:var(--parch2);border-bottom:1px solid var(--line);max-height:80px;overflow:auto}
  #eb-modal .eb-dvtabs.eb-dvtabs-loose{max-height:190px}
  #eb-modal .eb-dvtab{font-size:13px;padding:7px 13px;cursor:pointer;color:var(--ink-soft);border-right:1px solid var(--line);white-space:nowrap}
  #eb-modal .eb-dvtab.on{background:var(--parch);color:var(--ink);font-weight:600;box-shadow:inset 0 -3px 0 var(--gold)}
  #eb-modal .eb-map{position:relative;width:100%;margin:0 0 18px;background:#d9c9a4 center/100% 100% no-repeat;border:2px solid #6a5a3c;box-shadow:0 4px 12px rgba(0,0,0,.35);white-space:normal;line-height:1}
  #eb-modal .eb-map-pt{position:absolute;aspect-ratio:118/160;transform:translate(-50%,-50%);cursor:pointer;border-radius:6px}
  #eb-modal .eb-map-pt.none{cursor:default}
  #eb-modal .eb-map-pt svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 2px 2px rgba(20,13,5,.45))}
  #eb-modal .eb-map-pt .pt-sign{font-weight:700;fill:#7a3022}
  #eb-modal .eb-map-pt:not(.none):hover,#eb-modal .eb-map-pt.on{box-shadow:0 0 0 2px #e07a32,0 0 14px rgba(224,122,50,.6);background:rgba(255,236,170,.18)}
  #eb-modal .eb-dvb{flex:1;min-height:0;padding:22px 28px;overflow:auto;white-space:pre-wrap;line-height:2;font-size:19px;color:var(--ink)}
  /* 接管总览：宗二隐藏旧 DossierDock 的玩家查阅入口(顶部热区 + 探头牌)；封缄结算仍走程序化 open，不受影响。本 CSS 仅在宗二挂载时注入。 */
  .dd-hot,.dd-peekbar{display:none !important}
  /* 举证模式:聚焦弱化、顶部举证条、文书弹窗底部「出示此份」 */
  #eb-root .eb-cell.eb-dim{opacity:.3;filter:grayscale(.35)}
  /* 本卷新件格高亮:接收了最近一卷新文书的格,整格琥珀色高亮,持续到下一卷揭示才清。 */
  #eb-root .eb-cell.eb-cell-fresh{background:rgba(224,185,74,.17);box-shadow:inset 0 0 0 1.5px rgba(224,185,74,.5)}
  #eb-root .eb-cell.eb-open{background:rgba(154,122,62,.18);box-shadow:inset 0 0 0 2px var(--gold)}  /* 上次查看过的格:关掉文书后仍以金框标出"你刚在这" */
  #eb-root .eb-cell.eb-open::after{content:"看过";position:absolute;bottom:2px;left:6px;font-size:9px;color:var(--gold);font-family:var(--serif);letter-spacing:1px;pointer-events:none;opacity:.9}
  #eb-root .eb-present{display:none;align-items:center;gap:10px;margin:2px 2px 8px;padding:8px 14px;border-radius:9px;background:rgba(154,47,34,.12);border:1px solid var(--red);font-family:var(--serif)}
  #eb-root .eb-present .eb-pflag{flex:none;background:var(--red);color:#fff;font-size:13px;padding:3px 10px;border-radius:999px;letter-spacing:1px}
  #eb-root .eb-present .eb-ptext{font-size:14px;color:#6a2018;line-height:1.5}
  #eb-modal .eb-dvfoot{flex:none;padding:12px 28px;border-top:1px solid var(--line);background:var(--parch2);display:flex;justify-content:center}
  #eb-modal .eb-present-btn{cursor:pointer;border:none;font-family:var(--serif);font-size:18px;letter-spacing:3px;padding:10px 32px;border-radius:999px;background:linear-gradient(#b89450,#8a6a2e);color:#241a0c;box-shadow:0 6px 14px rgba(0,0,0,.35)}
  #eb-modal .eb-present-btn:hover{transform:translateY(-1px)}
  `;

  /* ---------- 主题线(大类事件;「审判」阶段不再单列——口供按内容分散回各事件列) ---------- */
  var THREADS = [
    {k:'muni',name:'市政与救济',c:'#6a7a3e'},{k:'hosp',name:'医院与绑架',c:'#8a5a2a'},
    {k:'bank',name:'银行与利益',c:'#2f6a7a'},{k:'rail',name:'铁路与走私',c:'#6b4a7a'},
    {k:'gang',name:'维拉巴特帮',c:'#4a6a3a'},{k:'train',name:'列车谋杀',c:'#9a3a2a'},
    {k:'archive',name:'档案室命案',c:'#7a4a5a'},{k:'loose',name:'未归类',c:'#6b6250'}   // 2026-12-15:原「审判·终审」一列(一直空着)让给各卷没用上的文书(2026-12-21 起按年份分进各行)
  ];
  /* 上墙模式的样式:把夹子那套规则里的 #eb-root 换成 .eb-wall 再出一份(年表、标识、筛选条长得一样),后面几行是板上的尺寸微调。 */
  CSS += CSS.replace(/#eb-root/g,'.eb-wall') + `
  .eb-wall{z-index:auto}
  .eb-wall .eb-wall-in{position:absolute;left:0;top:0;width:1288px;transform-origin:0 0;padding:10px 16px 12px;pointer-events:auto}
  .eb-wall .eb-faces{padding:0 2px 8px}
  .eb-wall .eb-faces-lb,.eb-wall .eb-fchip{font-size:15px}
  .eb-wall .eb-fav{width:22px;height:22px}
  .eb-wall .eb-th{font-size:15px;padding:8px 4px}
  .eb-wall .eb-corner{font-size:12px}
  .eb-wall .eb-rail,.eb-wall .eb-cell{min-height:52px}
  .eb-wall .eb-rail b{font-size:18px}
  .eb-wall .eb-rail span{font-size:11px}
  .eb-wall .eb-cell{gap:4px;padding:6px 6px 5px}
  .eb-wall .eb-chip{width:30px;height:30px;border-radius:7px}
  .eb-wall.eb-collecting .eb-chip{filter:brightness(.42) saturate(.6) !important;transition:filter .4s}
  .eb-wall.eb-collecting .eb-chip.eb-want{filter:brightness(1.25) drop-shadow(0 0 10px #ffd76a) drop-shadow(0 0 3px #fff3c2) !important;animation:eb-want 1.3s ease-in-out infinite;z-index:3}
  .eb-wall.eb-collecting .eb-chip.eb-took{filter:brightness(.8) sepia(.5) !important}
  @keyframes eb-want{50%{transform:translateY(-4px) scale(1.06)}}
  /* 实体格架(casellario):列≤8、行≤7 时,板子换成木格架的图,年表的格子一一对到图上的格口;超出就退回纸板样式。 */
  .d2-board.casel{border:0;border-radius:0;background:url(assets/casellario.png) 50% 54.9%/103.72% 110.71% no-repeat;box-shadow:0 14px 30px rgba(0,0,0,.55)}
  .d2-board.casel .d2-board-hd{display:none}
  .d2-board.casel.casel8{background-image:url(assets/casellario_8.png)}
  .d2-board.casel.casel9{background-image:url(assets/casellario_9.png)}
  .eb-wall.casel.casel-tight .eb-chip{width:80px;height:66px}
  .eb-wall.casel.casel-tight .eb-cell.eb-mid .eb-chip{width:60px;height:50px}
  .eb-wall.casel.casel-tight .eb-cell.eb-many .eb-chip{width:44px;height:36px}
  .eb-wall.casel{position:absolute;left:0;top:0;right:0;bottom:0}
  .eb-wall.casel .eb-wall-in{width:100%;height:100%;padding:0;transform:none}
  .eb-wall.casel .eb-faces{position:absolute;left:8%;right:1%;top:0;height:var(--casel-top,5.3%);padding:0;display:flex;align-items:center;z-index:2}
  .eb-wall.casel.casel-split .eb-mx{right:0}
  .eb-wall.casel.casel-split .eb-faces{left:6.5%;right:37.5%}
  .eb-wall.casel .eb-faces-lb{font-size:13px;color:#f0dcae}
  .eb-wall.casel .eb-fchip{font-size:13px}
  .eb-wall.casel .eb-cell.eb-mid .eb-chip{width:62px;height:52px}
  .eb-wall.casel .eb-cell.eb-many .eb-chip{width:46px;height:40px}
  .eb-wall.casel .eb-cell.eb-many .eb-chip:not(.file)>svg{width:18px;height:18px}
  .eb-wall.casel .eb-wrap{position:static;border:0;background:none;box-shadow:none;padding:0;margin:0}
  .eb-wall.casel .eb-mx{position:absolute;left:0;right:.62%;top:5.3%;bottom:3.53%;width:auto}
  .eb-wall.casel .eb-corner{border:0;font-size:0}
  .eb-wall.casel .eb-th{align-self:center;justify-self:center;width:104px;height:22px;min-height:0;padding:0;border:0;border-radius:2px;font-size:13px;line-height:22px;white-space:nowrap;overflow:hidden;display:block;text-align:center;box-shadow:inset 0 0 0 1px rgba(0,0,0,.25)}
  .eb-wall.casel .eb-no{font-style:normal;font-family:'Times New Roman',serif;font-weight:700;letter-spacing:0}
  .eb-wall.casel .eb-th .eb-no{margin-right:5px;font-size:14px}
  .eb-wall.casel .eb-no0{align-self:center;justify-self:center;font-size:14px;line-height:22px;color:#3a2408}
  .eb-wall.casel .eb-rail .eb-no{position:absolute;left:0;right:0;bottom:calc(50% + 15px);text-align:center;font-size:17px;line-height:1;color:#f0dcae;text-shadow:0 1px 1px rgba(0,0,0,.6)}
  .eb-index{position:absolute;left:66px;top:300px;width:240px;height:330px;box-sizing:border-box;padding:46px 26px 20px;background:linear-gradient(170deg,#f6ecd2,#e2cf9f);box-shadow:0 10px 16px rgba(0,0,0,.5);transform:rotate(-1.6deg);cursor:pointer;pointer-events:auto;transition:transform .2s ease,box-shadow .2s ease}
  .eb-index:hover{transform:rotate(-1.6deg) translateY(-6px);box-shadow:0 18px 22px rgba(0,0,0,.5)}
  .eb-index::before{content:"";position:absolute;left:50%;top:12px;width:20px;height:20px;margin-left:-10px;border-radius:50%;background:radial-gradient(circle at 35% 32%,#f7e3a0,#9a7424 70%);box-shadow:0 3px 4px rgba(0,0,0,.5)}
  .eb-index b{display:block;text-align:center;font:700 36px/1.2 var(--fam-ui,"Songti SC",serif);letter-spacing:4px;text-indent:4px;color:#3a2610;margin-bottom:20px;white-space:nowrap}
  .eb-index i{display:block;height:3px;margin:0 0 20px;background:linear-gradient(90deg,rgba(74,50,24,.5) 0 66%,transparent 66% 78%,rgba(122,48,34,.7) 78%)}
  .eb-index i:nth-of-type(3n){background:linear-gradient(90deg,rgba(74,50,24,.5) 0 48%,transparent 48% 78%,rgba(122,48,34,.7) 78%)}
  #eb-modal .eb-idxb{white-space:normal;padding:10px 40px 30px;line-height:1.5}
  #eb-modal .eb-idxb h3{margin:22px 0 6px;padding-bottom:6px;border-bottom:1.5px solid var(--gold);font-size:22px;letter-spacing:2px}
  #eb-modal .eb-idxb h4{margin:14px 0 4px;font-size:17px;color:#7a3022;letter-spacing:1px}
  /* 一行四栏:序号 / 文书名 / 年份 / 主题(canon G69)。年份和主题合起来就是它在格架上的行与列。 */
  #eb-modal .eb-idxb p{display:grid;grid-template-columns:42px 1fr 72px 116px;align-items:center;gap:0 10px;margin:0;padding:5px 2px;font-size:18px;border-bottom:1px solid rgba(106,90,68,.16)}
  #eb-modal .eb-idxb p:last-child{border-bottom:none}
  #eb-modal .eb-idxb i{font-style:normal;font-family:"Times New Roman",serif;font-size:16px;color:var(--ink-soft);text-align:center;letter-spacing:1px}
  #eb-modal .eb-idxb em{font-style:normal;font-family:"Times New Roman","Songti SC",serif;font-weight:700;color:#3a2610;text-align:center}
  #eb-modal .eb-idxb em.lo{font-weight:400;color:var(--ink-soft)}
  #eb-modal .eb-idxb b{justify-self:end;font-weight:400;font-size:15px;letter-spacing:1px;padding:3px 10px;border-radius:3px;white-space:nowrap;color:#fdf6e4;background:var(--tc,#6b6250)}
  #eb-modal .eb-idxb b.lo{color:#6a5a44;background:none;box-shadow:inset 0 0 0 1px rgba(106,90,68,.4)}
  #eb-modal .eb-idxb .eb-idxh{color:var(--ink-soft);font-size:13px;letter-spacing:2px;border-bottom:1.5px solid rgba(106,90,68,.4);padding-bottom:4px}
  #eb-modal .eb-idxb .eb-idxh b{background:none;color:var(--ink-soft);font-size:13px;letter-spacing:2px;padding:0}
  .eb-wall.casel .eb-rail{position:relative;border:0;min-height:0;padding:0;justify-content:center;transform:translateX(5px)}
  .eb-wall.casel .eb-rail b{font-size:15px;color:#3a2408;line-height:1}
  .eb-wall.casel .eb-rail span{position:absolute;left:0;right:0;top:calc(50% + 17px);text-align:center;font-size:10px;color:#e8c98a}
  .eb-wall.casel .eb-cell{border:0;background:none;min-height:0;padding:4px 7px 8px 5px;gap:2px 4px;align-content:flex-end;justify-content:center;overflow:visible}
  .eb-wall.casel .eb-cell.eb-cell-fresh,.eb-wall.casel .eb-cell.eb-open{background:rgba(224,185,74,.14);box-shadow:inset 0 0 0 2px rgba(224,185,74,.55)}
  .eb-wall.casel .eb-chip{width:92px;height:78px;border:0;border-radius:0;box-shadow:none;overflow:visible;background:url(assets/bundle_thin.png) center/135% no-repeat;filter:drop-shadow(0 3px 3px rgba(0,0,0,.55))}
  .eb-wall.casel .eb-chip.eb-b2{background-image:url(assets/bundle_mid.png);background-size:118%}
  .eb-wall.casel .eb-chip.eb-b3{background-image:url(assets/bundle_thick.png)}
  .eb-wall.casel .eb-cell:where(:has(.eb-chip + .eb-chip)) .eb-chip{width:80px;height:66px}
  .eb-wall.casel .eb-chip:hover{transform:translateY(-3px)}
  .eb-wall.casel .eb-chip>svg{display:none}
  .eb-wall.casel .eb-chip:not(.file)>svg{display:block;position:absolute;left:0;bottom:0;width:30px;height:30px;border-radius:50%;box-shadow:0 0 0 1.5px #3f2c17}
  `;

  /* ====== 格架第二版(占位,用户 2026-12-21):书脊朝外、行列牌放大、格架上不挂头像、气道敞开放摆设 ====== */
  CSS += `
  .eb-wall.casel .eb-faces{display:none !important}
  .eb-wall.casel .eb-no{display:none !important}
  .eb-wall.casel .eb-th{width:152px;height:36px;line-height:36px;font-size:20px;letter-spacing:1px;border-radius:3px;color:#3a2408;background:linear-gradient(180deg,#ecd48c,#b98f38) !important;border-left:11px solid var(--tc,#6b6250);box-sizing:border-box;box-shadow:inset 0 0 0 1px rgba(60,36,8,.55),0 2px 3px rgba(0,0,0,.5)}
  .eb-wall.casel .eb-rail b{display:block;min-width:100px;padding:7px 0 6px;font-size:23px;letter-spacing:1px;text-align:center;border-radius:3px;background:linear-gradient(180deg,#f6eed8,#dccb9f);box-shadow:inset 0 0 0 1px rgba(60,36,8,.5),0 2px 3px rgba(0,0,0,.5)}
  .eb-wall.casel .eb-rail span{top:calc(50% + 21px);font-size:11px}
  .eb-wall.casel .eb-cell.eb-cell-sp{flex-wrap:nowrap;align-items:flex-end;align-content:normal;justify-content:flex-start;gap:2px;padding:4px 14px 9px 24px}
  .eb-wall.casel .eb-cell .eb-chip.eb-sp{flex:0 1 var(--sw,16px);min-width:8px;width:auto !important;height:var(--sh,76px) !important;background:var(--sc,#5a4630);border-radius:2px 2px 0 0;box-shadow:inset 2px 0 0 rgba(255,255,255,.14),inset -3px 0 0 rgba(0,0,0,.3);filter:drop-shadow(0 2px 2px rgba(0,0,0,.55));overflow:visible}
  .eb-wall.casel .eb-chip.eb-sp::before{content:"";position:absolute;left:2px;right:3px;top:13%;height:27%;background:var(--lc,#efe6cf);box-shadow:0 0 0 1px rgba(0,0,0,.3)}
  .eb-wall.casel .eb-chip.eb-sp::after{content:"";position:absolute;left:0;right:0;bottom:11%;height:6px;border-top:2px solid rgba(226,196,108,.6);border-bottom:2px solid rgba(226,196,108,.6)}
  .eb-wall.casel .eb-chip.eb-sp>svg{display:none !important}
  .eb-wall.casel .eb-chip.eb-sp:hover{transform:translateY(-7px)}
  .eb-wall.casel .eb-chip.eb-sp .eb-cnt{left:50%;right:auto;bottom:-7px;transform:translateX(-50%);min-width:13px;height:13px;font-size:9px}
  .eb-wall.casel .eb-chip.eb-sp.eb-flash{animation:eb-want 1.1s ease-in-out 4;filter:brightness(1.3) drop-shadow(0 0 8px #ffd76a)}
  /* 气道:不要门、不写字。三根铜管和底下接收柜的三根对齐,前面用隔板和摆设挡着 */
  .d2-chase.eb-open{background:linear-gradient(90deg,#96321a,#a63a18 50%,#96321a);box-shadow:0 14px 30px rgba(0,0,0,.55)}
  .d2-chase.eb-open::before,.d2-chase.eb-open::after,.d2-chase.eb-open .pl{display:none}
  .d2-chase.eb-open .ch-top{position:absolute;left:0;right:0;top:0;background:linear-gradient(180deg,#4a1c0d 0 5%,#a8482a 5% 12%,#5a2212 12% 17%,#93401f 17% 24%,#5a2212 24% 28%,#7a321a 28%);box-shadow:inset 0 -5px 0 #3a160b}
  .d2-chase.eb-open .ch-in{position:absolute;left:23px;right:23px;bottom:0;background:linear-gradient(180deg,#2a1630,#1e1024)}
  .d2-chase.eb-open .ch-sh{position:absolute;left:0;right:0;z-index:1;pointer-events:none;background:linear-gradient(180deg,rgba(8,4,12,.6),rgba(8,4,12,.12) 40%,transparent)}
  .d2-chase.eb-open .ch-bd{position:absolute;left:0;right:0;height:23px;background:linear-gradient(180deg,#d0652a 0 16%,#b93b14 16% 82%,#7a2a10);z-index:2}
  .d2-chase.eb-open .ch-base{position:absolute;left:0;right:0;bottom:0;z-index:2;background:linear-gradient(180deg,#d0652a 0 12%,#a63a18 12% 60%,#7a2a10)}
  .d2-chase.eb-open .ch-it{position:absolute;z-index:3;filter:drop-shadow(0 6px 6px rgba(0,0,0,.5))}
  .d2-chase.eb-open .ch-it svg{display:block;width:100%;height:100%;overflow:visible}
  .d2-chase.eb-open .ch-it.hot{cursor:pointer;pointer-events:auto;transition:transform .2s ease}
  .d2-chase.eb-open .ch-it.hot:hover{transform:translateY(-8px)}
  .d2-chase.eb-open .ch-tag{position:absolute;left:50%;top:100%;transform:translateX(-50%);margin-top:6px;white-space:nowrap;padding:5px 14px;border-radius:4px;font:700 22px/1.3 var(--fam-ui,"Songti SC",serif);color:#3a2408;background:#f0dcae;box-shadow:0 3px 6px rgba(0,0,0,.5);cursor:pointer;pointer-events:auto}
  /* 人物志(占位):一本摊开的相册,一次只看一个人——左页相片和名字,右页名下文书;不滚动,翻页靠右边的色签和页角(用户 2026-12-21:「改成单页的形式，不要上下滚动，我们是一个拟物设计」) */
  /* 地图(canon G94、G95):格架那一格里立着的一卷纸,摊开是一大张;四张图在纸的上沿换。 */
  #eb-modal .eb-dv.eb-mapv{width:1120px;height:800px;max-width:none;flex:none;background:none;border:0;border-radius:0;box-shadow:none;overflow:visible;display:block;position:relative;font-family:"Songti SC","Noto Serif CJK SC",serif;color:#342a1e}
  #eb-modal .eb-mapv .mp-sheet{position:absolute;left:34px;right:34px;top:46px;bottom:0;background:#f1e7cf;box-shadow:0 26px 60px rgba(0,0,0,.6),inset 0 0 60px rgba(150,120,70,.22)}
  #eb-modal .eb-mapv .mp-roll{position:absolute;top:34px;bottom:-12px;width:40px;border-radius:20px;background:linear-gradient(90deg,#a48a5a,#efe2bf 38%,#d9c79a 62%,#8a7146);box-shadow:0 14px 24px rgba(0,0,0,.5)}
  #eb-modal .eb-mapv .mp-roll.l{left:0}#eb-modal .eb-mapv .mp-roll.r{right:0}
  #eb-modal .eb-mapv .mp-tabs{position:absolute;left:70px;top:8px;display:flex;gap:6px}
  #eb-modal .eb-mapv .mp-tab{padding:8px 18px 9px;background:#d9c9a0;border:1px solid #9a7a3e;border-bottom:0;font-size:18px;cursor:pointer;color:#5a4a34;border-radius:4px 4px 0 0;white-space:nowrap}
  #eb-modal .eb-mapv .mp-tab.on{background:#f1e7cf;color:#2a2018;font-weight:700}
  #eb-modal .eb-mapv .mp-tab small{font-size:12px;margin-left:8px;opacity:.7;font-weight:400}
  #eb-modal .eb-mapv svg{position:absolute;left:44px;right:44px;top:60px;bottom:14px;width:calc(100% - 88px);height:calc(100% - 74px)}
  #eb-modal .eb-mapv path{fill:none;stroke-linejoin:round;stroke-linecap:round}
  #eb-modal .eb-mapv .coast{stroke:#4a3a26;stroke-width:1.4}#eb-modal .eb-mapv .rail{stroke:#2a2018;stroke-width:2;stroke-dasharray:8 4}
  #eb-modal .eb-mapv .st1{stroke:#4a3a26;stroke-width:2.2}#eb-modal .eb-mapv .st2{stroke:#8a7a5c;stroke-width:1.1}#eb-modal .eb-mapv .blk{stroke:#6a5a44;stroke-width:1;fill:rgba(106,90,68,.12)}
  #eb-modal .eb-mapv .sea{font-size:15px;fill:#8a9a9a;letter-spacing:8px;font-style:italic}
  #eb-modal .eb-mapv .trk{stroke:#6a5a44;stroke-width:1.2;stroke-dasharray:3 3}#eb-modal .eb-mapv .alley{stroke:#6a5a44;stroke-width:1.8;stroke-dasharray:1 4}#eb-modal .eb-mapv .route{stroke:#7a3022;stroke-width:1.4;stroke-dasharray:6 5}
  #eb-modal .eb-mapv .lab{font-size:13px;fill:#2a2018;paint-order:stroke;stroke:#f1e7cf;stroke-width:3px}#eb-modal .eb-mapv .lab.dim{font-size:11px;fill:#8a7a62}
  #eb-modal .eb-mapv .ic{stroke:#2a2018;stroke-width:1.5;fill:#f1e7cf}#eb-modal .eb-mapv .ic.fill{fill:#2a2018}#eb-modal .eb-mapv .ic.gar{stroke:#5a6a2a}
  #eb-modal .eb-mapv .pl.has{cursor:pointer}
  #eb-modal .eb-mapv .cnt circle{fill:#9a2f22}#eb-modal .eb-mapv .cnt text{fill:#fff;font:700 8.5px sans-serif;text-anchor:middle}
  #eb-modal .eb-mapv .ring{fill:none;stroke:#c8452a;stroke-width:2.2;opacity:0}#eb-modal .eb-mapv .pl.hot .ring{opacity:1}
  #eb-modal .eb-mapv .bar path{stroke:#2a2018;stroke-width:1.2}#eb-modal .eb-mapv .bar text{font-size:10.5px;fill:#2a2018}
  #eb-modal .eb-mapv .mp-pop{position:absolute;box-sizing:border-box;width:380px;max-height:420px;overflow:auto;background:#fbf5e2;border:1px solid #6a5a3c;box-shadow:4px 8px 20px rgba(0,0,0,.4);padding:12px 14px;z-index:5;display:none;white-space:normal}
  #eb-modal .eb-mapv .mp-pop h3{margin:0 0 6px;font-size:20px;border-bottom:1px solid #c3ac82;padding-bottom:5px}#eb-modal .eb-mapv .mp-pop h3 small{font-weight:400;font-size:13px;color:#6a5a44;margin-left:8px}
  #eb-modal .eb-mapv .mp-it{padding:6px 7px;border-radius:3px;cursor:pointer;line-height:1.5;font-size:17px}#eb-modal .eb-mapv .mp-it:hover{background:#eadcb6}
  #eb-modal .eb-mapv .mp-it i{display:block;font-style:normal;font-size:13px;color:#6a5a44}
  #eb-modal .eb-mapv .mp-none{position:absolute;left:0;right:0;top:50%;text-align:center;font-size:18px;color:#6a5a44}
  #eb-modal .eb-mapback{position:absolute;left:16px;top:16px;font-size:15px;cursor:pointer;color:#f0e0bf;border:1px solid #9a7a3e;border-radius:4px;padding:3px 10px}
  #eb-modal .eb-dv.eb-album{width:1040px;height:660px;max-width:none;flex:none;background:none;border:0;border-radius:0;box-shadow:none;overflow:visible;display:block;position:relative;transform-origin:50% 50%}
  #eb-modal .eb-album .ab-cover{position:absolute;inset:0;border-radius:10px;background:#4a2a22;box-shadow:inset 0 0 0 3px #2f1812,inset 0 0 0 10px #5a342a,0 26px 60px rgba(0,0,0,.6)}
  #eb-modal .eb-album .ab-pg{position:absolute;top:18px;bottom:18px;width:486px;box-sizing:border-box;background:#f1e7cf;color:#342a1e;font-family:"Songti SC","Noto Serif CJK SC",Georgia,serif}
  #eb-modal .eb-album .ab-l{left:24px;padding:0;overflow:hidden;border-radius:4px 0 0 4px;background:linear-gradient(90deg,#f1e7cf 0 86%,#ddcfae)}
  /* 左页:相片裁成竖椭圆(宽高 5:6,高 428=页高的三分之二强),像老相册纸板上开的椭圆窗;下面手写全名和一句简介 */
  #eb-modal .eb-album .ab-ph{position:relative;width:356px;height:428px;margin:30px auto 0;border-radius:50%;overflow:hidden;background:#d9cba6;box-shadow:0 0 0 1px rgba(60,40,20,.55),0 0 0 7px #e9dcbd,0 0 0 8px rgba(60,40,20,.35)}
  #eb-modal .eb-album .ab-ph img,#eb-modal .eb-album .ab-ph svg{display:block;width:100%;height:100%;object-fit:cover}
  /* 个别人的取景单独调(用户 2026-12-21)。椭圆窗 356x428,相片按宽铺满是 356x475、上下各裁 23.5;下面直接写摆放后的尺寸和位置。
     迪·普莱西:放大约 10%(1.1x1.02x0.98)、上移约 53;相片下边够不着的那几个像素用制服的颜色垫底。
     莱昂:缩小 1%、下移 10 像素;相片文件上方和两侧补过底色(整张大了一成),所以这里的尺寸是 356x1.1x0.99。 */
  #eb-modal .eb-album .ab-ph.p-officer{background:#1d1932}
  #eb-modal .eb-album .ab-ph img.p-officer{position:absolute;left:-17.7px;top:-100px;width:391.5px;height:522.3px;max-width:none}
  /* 莱奥波多:放大 1%、下移 10。帕里佐罗:缩小 1%、下移 10(两侧各缺不到 2 像素,用相片的底色垫) */
  #eb-modal .eb-album .ab-ph img.p-leopoldo{position:absolute;left:-1.78px;top:-15.9px;width:359.56px;height:479.75px;max-width:none}
  #eb-modal .eb-album .ab-ph.p-palizzolo{background:#2e3d34}
  #eb-modal .eb-album .ab-ph img.p-palizzolo{position:absolute;left:1.78px;top:-11.1px;width:352.44px;height:470.25px;max-width:none}
  #eb-modal .eb-album .ab-ph img.p-leon{position:absolute;left:-15.85px;top:-58.15px;width:387.7px;height:516.9px;max-width:none}
  #eb-modal .eb-album .ab-ph::after{content:"";position:absolute;inset:0;border-radius:50%;box-shadow:inset 0 3px 10px rgba(30,18,8,.55);pointer-events:none}
  #eb-modal .eb-album .ab-nm,#eb-modal .eb-album .ab-in{margin:0;padding:0 30px;text-align:center;font-family:"LongCang","Kaiti SC","STKaiti",serif;font-weight:400}
  #eb-modal .eb-album .ab-nm{margin-top:26px;font-size:34px;line-height:1.2;white-space:nowrap;color:#2a2118}
  #eb-modal .eb-album .ab-in{white-space:nowrap;letter-spacing:0;padding:0 14px;margin-top:12px;font-size:21px;line-height:1.4;color:#4a3e2e}
  #eb-modal .eb-album .ab-l.ab-more{padding:44px 44px 34px 40px}
  #eb-modal .eb-album .ab-r{right:44px;padding:44px 40px 34px 46px;border-radius:0 4px 4px 0;background:linear-gradient(90deg,#d8c9a6,#f1e7cf 12%)}
  #eb-modal .eb-album .ab-hd{margin:0 0 10px;padding-bottom:8px;border-bottom:1px solid rgba(60,40,20,.55);font-size:19px;letter-spacing:3px;color:#6a5a44;display:flex;justify-content:space-between}
  #eb-modal .eb-album .ab-ln{margin:0;height:40px;padding:0 2px;font-size:19px;display:flex;align-items:center;justify-content:space-between;gap:12px;border-bottom:1px dotted rgba(106,90,68,.4);cursor:pointer}
  #eb-modal .eb-album .ab-ln:hover{background:rgba(154,122,62,.16)}
  #eb-modal .eb-album .ab-ln span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;min-width:0}
  #eb-modal .eb-album .ab-ln em{font-style:normal;color:#6a5a44;white-space:nowrap;font-size:15px}
  /* 素色纸签:一人一枚,粘在书页的上沿——压在封皮上面、被书页盖住下半截(不是贴在封皮外头);
     左页一排、右页一排,中间订口那一段不放签。签上手写人名;翻到的那一枚和页面同色、高一点。 */
  #eb-modal .eb-album .ab-tabs{position:absolute;top:-16px;height:40px;display:flex;align-items:flex-end;gap:4px}
  #eb-modal .eb-album .ab-tabs.l{left:36px}
  #eb-modal .eb-album .ab-tabs.r{left:540px}
  #eb-modal .eb-album .ab-tab{box-sizing:border-box;height:34px;padding:6px 6px 0;border-radius:4px 4px 0 0;background:#d8caa6;box-shadow:inset 0 0 0 1px rgba(60,40,20,.35),0 -1px 3px rgba(0,0,0,.35);cursor:pointer;transition:height .15s;font-style:normal;font-family:"LongCang","Kaiti SC","STKaiti",serif;font-size:14px;line-height:1;color:#5a4a36;white-space:nowrap}
  #eb-modal .eb-album .ab-tab.on{height:40px;background:#f1e7cf;color:#2a2118}
  #eb-modal .eb-album .ab-turn{position:absolute;bottom:18px;width:64px;height:64px;cursor:pointer;z-index:2}
  #eb-modal .eb-album .ab-turn.p{left:24px;background:linear-gradient(45deg,#c9b98f 0 50%,transparent 50%)}
  #eb-modal .eb-album .ab-turn.n{right:44px;background:linear-gradient(-45deg,#c9b98f 0 50%,transparent 50%)}
  #eb-modal .eb-album .ab-turn.off{display:none}
  `;
  var HIDDEN='#8f8a80';
  /* hidden:true=未明牌,事件簿里先显「？」;宗五卷一缉捕归案后明牌显真名真色(c 即明牌后的颜色)。 */
  var PEOPLE={
    luigi:{name:'路易吉·卡鲁索',c:'#6a3d8f'},giu:{name:'朱塞佩·卡罗洛',c:'#2f6f9e'},
    nota:{name:'诺塔巴尔托洛',c:'#9a7d22'},leopoldo:{name:'莱奥波多',c:'#2f8a5a'},
    fontana:{name:'丰塔纳',c:'#a63a2a',hidden:true},palizzolo:{name:'帕里佐罗',c:'#5a4a8f',hidden:true},filipello:{name:'菲利佩洛',c:'#2f7a6a',hidden:true}
  };
  /* 缉捕归案=宗五卷一(索引0)已封缄→未明牌者明牌。举证(present)模式照常可用(质证需要)。 */
  function suspectsCaught(){ try{ return readArchiveSet('五').has(0); }catch(e){ return false; } }
  /* 动态解析人物:未明牌且尚未缉捕→显「？」+灰;否则真名真色。渲染处一律用它取代直接读 PEOPLE。 */
  /* 明牌时机(2026-11-22 定):丰塔纳、帕里佐罗——宗五的号外(两人落网)一登进事件簿就翻牌;菲利佩洛——要等他本人露面(庭审节点 reveal:'filipello')。
     旧规矩(宗五卷一封缄后)留作兜底。翻过的牌记在 localStorage,不会再盖回去。 */
  var EXTRA_HEAD='前市长遇害案嫌犯落网！竟有一名国会议员！', EXTRA_HEAD_OLD=['【号外】前市长遇害案嫌犯落网！竟有一名国会议员！','【号外】“天鹅”走进警察局','【号外】「天鹅」走进警察局　丰塔纳归案'];   // 2026-12-21 大标题加上丰塔纳;旧存档里登记的还是旧题
  function REVEAL_KEY(){ return 'missplaced_s'+ebSlot()+'_eb_reveal_v1'; }
  function revealedSet(){ try{ return JSON.parse(localStorage.getItem(REVEAL_KEY())||'[]')||[]; }catch(e){ return []; } }
  function revealPerson(id){ if(!id||!(PEOPLE[id]||ALBUM_EXTRA[id])) return; var a=revealedSet(); if(a.indexOf(id)>=0) return; a.push(id); try{ localStorage.setItem(REVEAL_KEY(),JSON.stringify(a)); }catch(e){} MX=null; if(els&&els.mx) rebuild(); }
  function isRevealed(id){
    if(revealedSet().indexOf(id)>=0) return true;
    if(id==='filipello') return false;
    if(suspectsCaught()) return true;
    try{ return deliveredDocs().some(function(d){ return d.head===EXTRA_HEAD||EXTRA_HEAD_OLD.indexOf(d.head)>=0; }); }catch(e){ return false; }
  }
  function pget(id){ var p=id&&PEOPLE[id]; if(!p) return null; var h=!!p.hidden && !isRevealed(id); return {name:p.name, c:h?HIDDEN:p.c, hidden:h}; }

  /* ---------- 按内容·显式归类表（head → {t:事件列, y:事发年, p:事件主角|null}）----------
     原则:列=这份文书"讲的是哪件事";主角=谁"做了/是"这件事(非证人);同主角同格→去重为一个头像,格子自然瘦。
     目前覆盖宗一(逐份按内容归);其余宗沿用下方 threadOf/rowOf/personOf 规则,陆续迁入本表。 */
  var CLASSIFY = {
    /* 宗一·卷一 身份与行程 */
    '【信件】致我的儿子': {t:'bank', y:'y1893', p:'nota'},        // 诺塔获邀重返西西里银行行长——树敌之源,归银行线
    '【信件】致父亲大人': {t:'train', y:'y1893', p:'leopoldo'},   // 莱奥波多家书
    '【信件】吾儿': {t:'train', y:'y1893', p:'nota'},
    '【车票】一等车票副联': {t:'train', y:'y1893', p:'nota'},      // 诺塔 337 次末程(两张同名→同归诺塔)
    /* 宗一·卷二 沿线站点(合订,路线信息) */
    '【站点向导】夏拉站': {t:'rail', y:'y1893', p:null},
    '【站点向导】特尔米尼站': {t:'rail', y:'y1893', p:null},
    '【站点向导】特拉比亚站': {t:'rail', y:'y1893', p:null},
    '【站点向导】阿尔塔维拉站': {t:'rail', y:'y1893', p:null},
    '【站点向导】巴勒莫站': {t:'rail', y:'y1893', p:null},
    /* 宗一·卷三 命案勘查:诺塔遇害 → 都归诺塔头像(受害人=事件主体) */
    '【记事】王国宪兵站': {t:'train', y:'y1893', p:'nota'},
    '【记事】司法警察处': {t:'train', y:'y1893', p:'nota'},
    '【记事】法医处': {t:'train', y:'y1893', p:'nota'},
    '【记事】西西里日报': {t:'train', y:'y1893', p:'nota'},
    '【剪报】车站旧道惊现尸体': {t:'gang', y:'y1893', p:null},     // 夜巡人卢索遇害(假钞窝点)
    '【剪报】宪警发现假钞窝点': {t:'gang', y:'y1893', p:null},
    /* 宗一·卷四 铁路站务 → 铁路线(运营/走私,非命案本身) */
    '【剪报】险情重演': {t:'rail', y:'y1893', p:null},
    /* 卷四沙盘=「第337次列车案发事件表」,重建命案当天那趟337列车的事→归列车谋杀列(非泛泛铁路走私) */
    '【信件】投诉信': {t:'train', y:'y1893', p:null},
    '【记录】售票记录': {t:'train', y:'y1893', p:null},
    '【记录】当班记事': {t:'train', y:'y1893', p:null},
    '【报告】行车报告': {t:'train', y:'y1893', p:null},
    '【记事】站务记事': {t:'train', y:'y1893', p:'nota'},          // 一等车厢血迹=命案现场 → 诺塔
    '【告示】敬告旅客': {t:'rail', y:'y1893', p:null},
    '【剪报】铁路走私案': {t:'rail', y:'y1893', p:null},
    /* 宗一·卷五 证人问询:7份全是337命案当天的证词(「故障」=停车13分钟的作案窗口、检票员可疑、5/6号包厢)→全归列车谋杀,并成一个合订 */
    '【笔录】笔录一': {t:'train', y:'y1893', p:null},              // 站长:列车故障迟发
    '【笔录】笔录二': {t:'train', y:'y1893', p:null},              // 故障+乘客晕倒
    '【笔录】笔录三': {t:'train', y:'y1893', p:null},              // 6号包厢(命案5号邻室)
    '【笔录】笔录四': {t:'train', y:'y1893', p:null},              // 故障:螺母松、扳手失踪、13分钟
    '【笔录】笔录五': {t:'train', y:'y1893', p:null},              // 检票员可疑(没收免票凭证)
    '【笔录】笔录六': {t:'train', y:'y1893', p:null},              // 故障细节
    '【笔录】笔录七': {t:'train', y:'y1893', p:null},              // 检票员:5号包厢门打不开
    /* 宗二《两名被告》按被告重构(卷一 线索征集 / 卷二 路易吉 / 卷三 朱塞佩 / 卷四 调查流转 / 卷五 警方报告)。
       1893·2 列车命案初期的报案与协查=卷一;1892 做局=卷二/卷三的计划与物证(列车谋杀线+铁路走私线);
       两名被告讯问摘录=审理期自认(卷五警方报告据以复原),挂各被告头像。卷四/五(旧《同车的交情》《五号包厢》)已删。 */
    /* 卷一 线索征集(1893·2 报案与协查;其中医馆旧案事发 1892·10) */
    '站务员报告·五号包厢异常': {t:'train', y:'y1893', p:'nota'},      // 命案现场被发现:一等五号包厢大片血迹、乘客不见→受害人诺塔
    '线索征集': {t:'train', y:'y1893', p:null},      // 警察局张榜征集337命案线索(散件)
    '可疑事件报告': {t:'gang', y:'y1892', p:null},     // 去年十月三十特尔米尼:三名男子一人刀伤+无法兑换大额纸币→帮派/假钞线
    '嫌疑人笔录': {t:'train', y:'y1893', p:null}, // 警方初步问询两名乘务员,二人均否认→命案调查(散件,涉两被告不挂单一头像)
    '乘务员书面陈述': {t:'train', y:'y1893', p:'luigi'}, // 制动员路易吉惯带折叠刀(木柄宽刃)→命案凶器指向
    '旅店伙计来函': {t:'gang', y:'y1893', p:null},   // 命案当夜阿尔塔维拉旅店的生客,后来被人接走(不挂头像:写信的伙计不认识他)
    '橄榄油商来函': {t:'gang', y:'y1893', p:'fontana'}, // 命案当夜丰塔纳与另一人夜入农舍、浅外套换深→丰塔纳(未明牌)
    /* 卷二 路易吉 */
    '马焦雷家婚礼请柬': {t:'train', y:'y1892', p:'luigi'},          // 维拉巴特婚礼=路易吉当日不在场的说辞
    '约见便条': {t:'train', y:'y1892', p:'luigi'},                 // 落款 A.M.·傍晚六点约见=做局前置
    '337次列车轮班排定表': {t:'train', y:'y1892', p:null},   /* 2026-11-22 用户定:两份各归持有人名下(见 buildMatrix),并入「列车谋杀」列,和请柬、便条在同一格 */ //               // 值班勤务记录(散件);卷一/卷二各持一份、有意差异=推理线索,两份并列勿并头像
    '收缴物品照片·烧伤药膏': {t:'train', y:'y1893', p:'luigi'},     // 路易吉来历不明的旧烧伤
    '朱塞佩致路易吉的信': {t:'train', y:'y1893', p:'giu'},          // 朱塞佩回绝那件事=朱塞佩之举
    '收缴物品照片·一百里拉纸币': {t:'train', y:'y1893', p:'luigi'}, // 路易吉钱夹搜出的伪钞
    /* 卷三 朱塞佩 */
    '加薪申请及驳回批示': {t:'rail', y:'y1892', p:'giu'},           // 加薪被拒=无合法加薪来源(走私进账动机)
    '路易吉致朱塞佩的回信': {t:'train', y:'y1893', p:'luigi'},      // 路易吉逼迫就范、话里提刀=路易吉之举
    '玛丽亚的账本': {t:'rail', y:'y1892', p:'giu'},                        // 朱塞佩家的账：收入常高过八十里拉的工资=不明进账
    /* 卷四 调查流转(1893·3—6 命案后续调查;三份报刊弃置走 EB_EXCLUDE) */
    '纸币比对鉴定报告·两张一百里拉同版': {t:'gang', y:'y1893', p:null},   // 医馆甲件(1892·10)与路易吉乙件同版样→假钞源头/维拉巴特帮线(散件·客观鉴定)
    '关于路易吉随身刀具的检验': {t:'train', y:'y1893', p:'luigi'}, // 路易吉随身折叠刀与27处创伤比对,可能却难认定凶器→命案·路易吉
    '搜查呈请及批复·阿尔塔维拉农舍': {t:'gang', y:'y1893', p:'fontana'}, // 丰塔纳案发当晚出入农舍=搜查呈请(6月批复暂驳)→丰塔纳(未明牌)
    '探视记录': {t:'train', y:'y1893', p:null},       // 两名被告在押探视登记(马焦雷探路易吉=婚礼不在场牵连)→命案(散件,涉两被告)
    /* 卷五 警方报告:两名被告讯问摘录(审理期自认) */
    '朱塞佩·卡罗洛讯问摘录': {t:'train', y:'trial', p:'giu'},       // 检票员当日行为自认→审理期·朱塞佩
    '路易吉·卡鲁索讯问摘录': {t:'train', y:'trial', p:'luigi'},     // 制动员当日行踪自认→审理期·路易吉
    '关于诺塔巴尔托洛遇害案的报告': {t:'train', y:'trial', p:null},   // 卷五补全的警方报告(deliverRestoreDoc 入簿)→审理期(散件,涉两被告)
    /* 宗三《诺塔的历史》经引擎适配器自动同步,head=裸标题(无【】)。只登记「归档正件」;
       弃置件(correct:'reject')一律走 EB_EXCLUDE no:'三'。事发年:卷一/二=1873、卷三=1874、卷四绑架=1875。 */
    /* 卷一 竞选与就任(1873) */
    '福瑞医院募捐告示': {t:'muni', y:'y1873', p:'nota'},            // 诺塔募捐就任之举
    '德利西致拉扎罗': {t:'gang', y:'y1873', p:null},                // 帮派头目德利西托人搭线市长→维拉巴特帮线(散件)
    /* 卷二 追回的钱(1873) */
    '财政处收款凭单': {t:'muni', y:'y1874', p:'nota'},              // 诺塔自拉蒙塔尼奥追回救济款
    '拨款令': {t:'muni', y:'y1874', p:'nota'},                      // 诺塔把救济款转拨慈善医院
    '面包钱进了医院': {t:'muni', y:'y1874', p:'nota'},              // 揭诺塔把救济款挪进医院
    /* 卷三 新供货商(1874) */
    '维拉巴特药材行自荐信': {t:'hosp', y:'y1875', p:'nota'},        // 诺塔改供货维拉巴特药材行
    '感谢信': {t:'hosp', y:'y1875', p:'nota'},
    '催收未结款项': {t:'hosp', y:'y1875', p:'nota'},                // 药材行署名,主体仍是诺塔转供货/假钞抵付之举
    '后生可畏': {t:'gang', y:'y1875', p:null},   /* 原《匪患扰市》,2026-12-19 改名并从卷三挪到卷五 */                      // 2026-12-08 升归档:德利西失势、新起一伙欺行霸市→维拉巴特帮线(散件)
    /* 卷四 离任与绑架(1875):儿子莱奥波多被绑=受害主体→莱奥波多 */
    '九一案结报': {t:'hosp', y:'y1875', p:'leopoldo'},
    '莱奥波多笔录节录': {t:'hosp', y:'y1875', p:'leopoldo'},
    '征求线索': {t:'hosp', y:'y1875', p:'leopoldo'},                // 悬赏告示
    /* 卷五 门内的人(1875):空信归绑架线;三名旧仆自述为散件;评论与来函是对诺塔的两种说法→市政栏 */
    '车夫的来信': {t:'hosp', y:'y1875', p:null},
    '厨娘的来信': {t:'hosp', y:'y1875', p:null},
    '守卫的来信': {t:'hosp', y:'y1875', p:null},
    '忠仆辞府': {t:'muni', y:'y1875', p:'nota'},
    '《小粮车》唱的是什么': {t:'muni', y:'y1873', p:'nota'},        // 2026-12-08 归档件:童谣解读,粮车一八七四年一月恢复
    '【线人回信】善款的去向': {t:'muni', y:'y1873', p:'nota'},
    '【线人回信】报馆的消息来路': {t:'muni', y:'y1874', p:null},
    '【线人回信】城东老铺停供的缘由': {t:'hosp', y:'y1875', p:null},
    '【线人回信】被击毙的羊倌': {t:'hosp', y:'y1875', p:'leopoldo'},
    '【线人回信】三封来信的核实': {t:'muni', y:'y1875', p:'nota'},       // 卷五回信:逐条驳三名旧仆登报的来信
    '【线人回信】小粮车与一家三口': {t:'muni', y:'y1873', p:'nota'},     // 卷五宗末信回信①:童谣是真事+三名旧仆的来历
    '【线人回信】天鹅印的归属': {t:'hosp', y:'y1875', p:null, pAfter:'palizzolo'},   // 2026-12-10 用户定:正文说「不能确定出自哪一户」→先当无头像散件,帕里佐罗明牌之后才归到他名下   // 回信②:天鹅纹=拉蒙塔尼奥庄园(帕里佐罗)
    /* 宗四 v5《授意的痕迹》——事件簿按 v5 五卷重排:卷一银行任命/卷二庄园复原图/卷三贝利尼核查/卷四丰塔纳行踪/卷五拉玛卡死因(NGI)。
       旧公开审计那套(延期交易核查/涂抹签名/匿名电报/韦尔杜拉经营/董事会聘函/拉玛卡遇害结报等)已随 v5 玩法去掉,不再入簿。 */
    /* 卷一 银行任命(2026-12-10 用户定:行改 1880——举荐 1879-01、致诺塔 1880-01-30、任命 1880-02-01,就近并一行):荐举+任命→诺塔头像;致诺塔=友人警示NGI放款隐患(非诺塔之举,散件) */
    '关于诺塔巴尔托洛之任用': {t:'bank', y:'y1880', p:'nota'},
    '西西里银行总经理任命令': {t:'bank', y:'y1880', p:'nota'},
    '致诺塔': {t:'bank', y:'y1880', p:null},
    /* 卷二 没有报案的庄园[map](1901):5 份管事呈报=地图线索卡→EB_EXCLUDE;正件由卷末写信的线人回信承担(deliver,带【】head) */
    '【线人回信】无名庄园的归属': {t:'gang', y:'y1901', p:'fontana'},   // 卷二写信→卷三完成时送达:无名庄园=米尔托亲王名下·丰塔纳看守
    /* 卷三 拉玛卡的报告[五页排序](2026-12-10 用户定:行改 1888——报告 1888-01,附件一/二 1887-03 就近并进这一行;回信仍在 1893):贝利尼(死借款人)贷款手续异常呈报(安福西保证/韦尔杜拉批准/同类贷款),五页各为一散件;
       卷三写信→卷四完成时回信:安福西与韦尔杜拉的交往(deliver,带【】head) */
    '有关贝利尼名下贷款手续异常之报告': {t:'bank', y:'y1888', p:null},
    '借款人身份核实': {t:'bank', y:'y1888', p:null},
    '审批及保证手续': {t:'bank', y:'y1888', p:null},
    '关于农齐奥·贝利尼借款申请的审查': {t:'bank', y:'y1888', p:null},   // 2026-12-09 归档(附件一):一八八七年第一笔贷款的初审,和拉玛卡报告同行
    '关于贝利尼借款申请的办理意见': {t:'bank', y:'y1888', p:null},       // 2026-12-09 归档(附件二):韦尔杜拉任贷款部主管时的批示
    '同类贷款清查': {t:'bank', y:'y1888', p:null},
    '付款复核及处理建议': {t:'bank', y:'y1888', p:null},
    '【线人回信】安福西与韦尔杜拉公爵': {t:'bank', y:'y1893', p:null},
    /* 卷四 丰塔纳的行踪[grid](1893):柑橘购入账簿=丰塔纳的不在场证明(账记当日在苏塞交货);
       【2026-12-10 改】只归档账簿一件;解除处分案卷(作保人改米尔托亲王)与四份去处=弃置→EB_EXCLUDE;二人关联改由线人寄来的秋猎图承担;正件另由线人回信(deliver,带【】head)揭穿倒填 */
    '柑橘购入账簿': {t:'gang', y:'y1893', p:'fontana'},
    '【线人来信】秋猎图': {t:'gang', y:'y1875', p:'palizzolo'},          // 2026-12-10:线人随卷三回信寄来;绑架案之前的秋猎,帕里佐罗与丰塔纳同在前排(=二人早有往来)
    '【线人回信】维拉巴特帮涉案记录': {t:'gang', y:'y1901', p:null},     // 2026-12-10:改随卷五开头那封回信附来
    '【线人回信】倒填的交割': {t:'gang', y:'y1893', p:'fontana'},       // 卷四写信→卷五完成时送达:货款只与2月3日行情吻合,苏塞行踪不成立
    /* 卷五 银行账目[restore](1893):g1-g8=复原素材→EB_EXCLUDE;复原件经 archive-multi 的 deliverRestoreDoc()
       在补齐后送证入簿(head=restore.title,带【】),作卷五正件。NGI 8750 支付复核=银行线·1893。 */
    '【信件】恩里科·拉玛卡致诺塔巴尔托洛': {t:'bank', y:'y1892', p:null},   // 宗四卷五复原件:拉玛卡把 NGI 支付涂改告知诺塔(=诺塔知情·帕里佐罗动机)
    /* 宗五 最后的审判:口供按「讲的是哪件事」分散到各大类,判决等终局框架单列审判·终审;
       头像落事发年(丰塔纳/帕里佐罗/菲利佩洛为未明牌·问号头像),无主体散件落形成年/审理期。
       (与原正则分支一致;迁成显式表以与宗一~四同体例) */
    /* 档案室命案(1901) */
    '【调查报告】关于诺塔巴尔托洛家族金戒的核查': {t:'archive', y:'y1901', p:'nota'},
    '【讯问笔录】洛雷托·洛·莫纳科': {t:'gang', y:'y1901', p:null},   // 2026-12-10 自宗四卷四挪来:金戒是菲利佩洛从死者身上拿的
    '【号外】诺塔巴尔托洛之子遇害！': {t:'archive', y:'y1901', p:'leopoldo'},
    '诺塔巴尔托洛之子遇害！': {t:'archive', y:'y1901', p:'leopoldo'},   // 2026-12-21 抬头去掉【号外】;上一行留给旧存档
    '【调查报告】档案室命案': {t:'archive', y:'y1901', p:null},
    '【补充讯问】辨认戒指的工作人员': {t:'archive', y:'y1901', p:null},
    '【证词】莱昂对袭击者的辨认': {t:'archive', y:'y1901', p:null},
    '【调查意见】档案室命案': {t:'archive', y:'y1901', p:null},
    /* 列车谋杀线口供(丰塔纳突尼斯不在场/阿尔塔维拉目击/列车两男子=事发1893;其余审理期) */
    '【庭审记录】列车上的两名男子': {t:'train', y:'trial', p:'fontana'},   // 庭上质证→审理期
    '【庭审记录】突尼斯不在场证明': {t:'train', y:'trial', p:'fontana'},   // 庭上质证→审理期
    '【庭审记录】阿尔塔维拉目击者': {t:'train', y:'trial', p:'fontana'},   // 庭上质证→审理期
    '【秘密讯问笔录】马泰奥·菲利佩洛': {t:'train', y:'trial', p:'filipello'}, // 审讯笔录→审理期
    '监狱探视登记': {t:'train', y:'y1893', p:null},                        // #18 马焦雷监狱探视→1893
    '【庭审记录】改变的证词': {t:'train', y:'trial', p:'luigi'},            // #20 改供者=路易吉→路易吉头像
    '【庭审记录】秘密供述的争议': {t:'train', y:'trial', p:'filipello'},
    '【庭审记录】倒填的账簿': {t:'train', y:'trial', p:'fontana'},
    '【补充鉴定】两把刀': {t:'train', y:'trial', p:'nota'},
    '【号外】“天鹅”走进警察局': {t:'train', y:'trial', p:null},
    '【号外】「天鹅」走进警察局　丰塔纳归案': {t:'train', y:'trial', p:null},
    '【号外】前市长遇害案嫌犯落网！竟有一名国会议员！': {t:'train', y:'trial', p:null},
    '前市长遇害案嫌犯落网！竟有一名国会议员！': {t:'train', y:'trial', p:null},
    /* 银行线口供(8750/银行交易/威胁=事发1888;庄园宴会=1893;其余审理期) */
    '【庭审记录】8750里拉': {t:'bank', y:'trial', p:'palizzolo'},   // 庭上质证→审理期(8750本案1888,但这是庭审口供)
    '【庭审记录】银行交易': {t:'bank', y:'trial', p:'palizzolo'},   // 庭上质证→审理期
    '【庭审记录】威胁': {t:'bank', y:'trial', p:'palizzolo'},       // 庭上质证→审理期
    '【庭审记录】乌尔巴诺': {t:'bank', y:'trial', p:'filipello'},
    '【庭审记录】帕里佐罗答辩': {t:'bank', y:'trial', p:'palizzolo'},
    /* 维拉巴特帮线口供(均审理期) */
    '【调查报告】丰塔纳的行踪': {t:'gang', y:'trial', p:'fontana'},
    '【证词】德利西': {t:'gang', y:'trial', p:'fontana'},                   // #15 宗五卷一旧证复核→丰塔纳头像
    /* 质证、口供一律归审理期(用户 2026-12-21 重申):这三份当庭质证纪要原先靠兜底规则落在事发年 */
    '质证纪要·丰塔纳锁定二月一日苏塞亲交': {t:'train', y:'trial', p:'fontana'},
    '质证纪要·莱昂当庭呈交金戒': {t:'archive', y:'trial', p:'nota'},
    '质证纪要·莱昂当庭指认丰塔纳': {t:'archive', y:'trial', p:'fontana'},
    '【狱中供述】巴托拉尼': {t:'gang', y:'trial', p:'fontana'},             // #15 同上→丰塔纳头像
    '【辩护陈述】德利西的旧怨': {t:'gang', y:'trial', p:null},
    '【辩护陈述】苦役犯的供述': {t:'gang', y:'trial', p:null},
    '【庭审记录】盖塔与马斯特罗扬尼': {t:'gang', y:'trial', p:null},
    /* 审判·终审框架(首传/最终质证/结案/判决书) */
    '【庭审记录】第一次传唤': {t:'train', y:'trial', p:'filipello'},
    '【最终质证】丰塔纳': {t:'train', y:'trial', p:'fontana'},   // 最终质证→审理期
    '【最终质证】帕里佐罗': {t:'train', y:'trial', p:'palizzolo'},
    '【结案陈词】控方': {t:'train', y:'trial', p:'nota'},
    '【结案陈词】辩方': {t:'train', y:'trial', p:null},
    '【判决书】诺塔巴尔托洛谋杀案': {t:'train', y:'trial', p:'nota'}
  };

  /* ---------- 分类器（先查显式归类表 CLASSIFY,未命中再按 no,vol,head 规则） ---------- */
  function threadOf(no,vol,head){
    if(CLASSIFY[head]) return CLASSIFY[head].t;
    if(no==='一'){ if(/旧道|假钞窝点/.test(head))return 'gang'; if(/走私/.test(head))return 'rail'; return 'train'; }
    if(no==='二'){ if(/值班表|轮班排定表|家庭收支|加薪/.test(head))return 'rail'; return 'train'; }   // 兜底:勤务/进账→铁路,余→列车谋杀(正件均在 CLASSIFY)
    if(no==='三'){ if(/德利西/.test(head))return 'gang'; return (vol==='一'||vol==='二')?'muni':'hosp'; }   // 兜底:卷一/二市政、卷三/四医院,德利西搭线归帮派(正件均在 CLASSIFY)
    if(no==='四'){ if(vol==='二'||vol==='四')return 'gang'; return 'bank'; }   // 兜底:卷二庄园/卷四丰塔纳行踪归帮派,余归银行(正件均在 CLASSIFY)
    /* 宗五:按「口供讲的是哪件事」归列,不再全塞「审判」(阶段非事件);判决等终局框架单列「审判·终审」 */
    if(/之子遇害|诺塔巴尔托洛之子|档案室|辨认戒指|莱昂|调查意见|金戒/.test(head)) return 'archive';
    if(/8750|银行交易|威胁|呈报|异常交易|帕里佐罗|庄园|桑图奇|乌尔巴诺/.test(head)) return 'bank';
    if(/德利西|巴托拉尼|维拉巴特|苦役犯|行踪|盖塔|马斯特罗扬尼|无法担保案发当天/.test(head)) return 'gang';
    return 'train';   // 列车谋杀(命案核心,默认)
  }
  function rowOf(no,vol,head){
    if(CLASSIFY[head]) return CLASSIFY[head].y;
    if(no==='一')return 'y1893';
    if(no==='二'){ if(/讯问摘录/.test(head))return 'trial'; return 'y1892'; }   // 兜底:讯问摘录=审理期,余均事发年 1892(正件均在 CLASSIFY)
    if(no==='三'){ if(vol==='一')return 'y1873'; if(vol==='二')return 'y1874'; return 'y1875'; }   // 兜底:卷一/二 1873、卷三药材行与卷四绑架均 1875(正件均在 CLASSIFY)
    if(no==='四'){ if(vol==='一')return 'y1880'; if(vol==='二')return 'y1901'; return 'y1893'; }   // 兜底:卷一任命 1876、卷二庄园 1901、卷三/四/五 1893(正件均在 CLASSIFY)
    if(no==='五'){ if(/档案室|之子遇害|诺塔巴尔托洛之子|辨认戒指|莱昂|金戒/.test(head))return 'y1901'; if(/监狱探视登记|探视登记|阿尔塔维拉.*讯问|列车上的两名男子|外貌.*辨认|境外汇款收据|汇款收据·辩方|质证纪要/.test(head))return 'y1893'; return 'trial'; }   // 档案室命案归1901;送证/辨认/质证纪要按事发年;其余入审理期
    return 'trial';
  }
  function eventYearOf(no,vol,head){
    if(CLASSIFY[head]) return CLASSIFY[head].y;
    if(no==='二'){ if(/讯问摘录/.test(head))return 'trial'; return 'y1892'; }   // 兜底:讯问摘录头像落审理期,余 1892(正件均在 CLASSIFY)
    if(no==='五'){ if(/档案室|之子遇害|诺塔巴尔托洛之子|辨认戒指|莱昂|金戒/.test(head))return 'y1901'; if(/阿尔塔维拉|突尼斯|庄园的宴会|最终质证.*丰塔纳|马泰奥·菲利佩洛|列车上的两名男子|改变的证词/.test(head))return 'y1893'; if(/银行交易|8750|威胁/.test(head))return 'y1888'; }
    return rowOf(no,vol,head);
  }
  function personOf(no,vol,head){
    if(CLASSIFY.hasOwnProperty(head)){ var ce=CLASSIFY[head]; if(ce.pAfter && isRevealed(ce.pAfter)) return ce.pAfter; return ce.p; }   // 显式表(pAfter=某人明牌之后才归到他名下):主角=谁做了这件事(可为 null=无头像)
    if(no==='四' && /^(葡萄园管事|橄榄庄园总管|柠檬园账房|麦田庄头|橙园经办)$/.test(head)) return null;   // 宗四卷二:五页合成一张地图,是文件不是人
    if(no==='二'){ if(/值班表|轮班排定表/.test(head))return null; if(/讯问摘录/.test(head))return /路易吉|卡鲁索/.test(head)?'luigi':'giu'; return (vol==='三')?'giu':'luigi'; }   // 兜底:值班表=散件,讯问摘录按被告,余按卷(卷二路易吉/卷三朱塞佩);正件(含卷一线索)均在 CLASSIFY
    if(no==='三'){ if(/德利西/.test(head))return null; return (vol==='四')?'leopoldo':'nota'; }   // 兜底:卷四绑架→受害人莱奥波多,卷一/二/三诺塔之举→诺塔,德利西散件(正件均在 CLASSIFY)
    if(no==='四'){ if(/致诺塔/.test(head))return null; if(vol==='一')return 'nota'; if(vol==='二'||vol==='四')return 'fontana'; return null; }   // 兜底:卷一任命→诺塔,卷二庄园/卷四行踪→丰塔纳,卷三/五散件(正件均在 CLASSIFY)
    if(no==='五'){
      if(/丰塔纳|突尼斯|阿尔塔维拉|庄园的宴会|列车上的两名男子|倒填的账簿/.test(head))return 'fontana';
      if(/帕里佐罗|8750|银行交易|威胁|桑图奇/.test(head))return 'palizzolo';
      if(/菲利佩洛|乌尔巴诺|秘密供述|第一次传唤/.test(head))return 'filipello';
      if(/之子遇害|诺塔巴尔托洛之子/.test(head))return 'leopoldo';
      if(/金戒|两把刀|控方|判决/.test(head))return 'nota';
      return null;
    }
    if(no==='一'){ if(/致我的儿子|吾儿/.test(head))return 'nota'; if(/致父亲/.test(head))return 'leopoldo'; }
    return null;
  }
  /* 合订文件：多篇编为一份，格中占一个文件标识，点开以标签页翻各页(如宗一沿线站点向导)。 */
  function bundleOf(no,head){
    if(no==='一'){
      if(/站点向导/.test(head)) return 'guide1';
      if(/售票记录|当班记事|行车报告|站务记事|敬告旅客|投诉信/.test(head)) return 'rail1';   // 铁路站务记录合订
      if(/笔录/.test(head)) return 'records1';                                               // 证人问询笔录合订(同格内)
    }
    if(no==='四'){ if(/^(葡萄园管事|橄榄庄园总管|柠檬园账房|麦田庄头|橙园经办)$/.test(head)) return 'map4'; }   // 宗四卷二:五份报案口供归成一张庄园地图
    if(no==='四'){ if(REP4.indexOf(head)>=0) return 'rep4'; }   // 宗四卷三:拉玛卡报告五页是一份完整报告,簿里合成一份(用户 2026-12-10)
    return null;
  }
  var REP4=['有关贝利尼名下贷款手续异常之报告','借款人身份核实','审批及保证手续','同类贷款清查','付款复核及处理建议'];
  var MERGE_BUNDLE={ rep4:1 };   // 这类合订不分页签:各页按页序接成一份文书
  var BUNDLE_NAME={ guide1:'铁路沿线地图', rail1:'铁路站务记录', records1:'证人问询笔录', map4:'近郊庄园地图', rep4:'有关贝利尼名下贷款手续异常之报告',
    '散一':'未归类　·　宗一', '散二':'未归类　·　宗二', '散三':'未归类　·　宗三', '散四':'未归类　·　宗四', '散五':'未归类　·　宗五' };
  /* 地图卷归档的是一整张地图(用户 2026-12-04):不是几页散件。簿子里占一枚标识,点开是那张摆好的地图,点图上的庄园/车站看它那一页。
     MAP_BUNDLE=这枚合订对应哪一宗哪一卷的地图(引擎数据里的 board);槽位上的占位画由引擎的 MP_SLOTART 给。 */
  var MAP_BUNDLE={ guide1:{c:1,v:1}, map4:{c:4,v:1} };
  function mapBundleHTML(bundle, docs, cur){
    var mb=MAP_BUNDLE[bundle], cs=mb&&w.MP_CASES&&w.MP_CASES[mb.c], vol=cs&&cs.volumes&&cs.volumes[mb.v], bd=vol&&vol.board;
    if(!bd||!bd.map||!bd.points) return '';
    var img=w.MPA?w.MPA(bd.map.img):bd.map.img, W=bd.map.w, H=bd.map.h, art=bd.slotArt;
    var h='<div class="eb-map" style="aspect-ratio:'+W+'/'+H+';background-image:url(&quot;'+img+'&quot;)">';
    bd.points.forEach(function(pt){
      var d=pt.doc&&(vol.docs||[]).filter(function(x){return x.id===pt.doc;})[0], title=d?S(d.title&&d.title.zh):'';
      var di=-1; if(d) docs.forEach(function(y,i){ if(y.head===title||y.head.slice(-title.length-1)==='】'+title) di=i; });
      var key=d?(art==='estate'?(d.mark||''):title.replace(/站$/,'')):'';
      h+='<div class="eb-map-pt'+(di===cur?' on':'')+(di<0?' none':'')+'" data-d="'+di+'" style="left:'+(pt.x/W*100)+'%;top:'+(pt.y/H*100)+'%;width:'+(118/W*100)+'%" title="'+esc(title)+'">'+
        (w.MP_SLOTART&&art?w.MP_SLOTART(art,key):'<span>'+esc(title)+'</span>')+'</div>';
    });
    return h+'</div>';
  }
  var PROBLEMS={
    '朱塞佩·卡罗洛讯问摘录':'承认收了路易吉的钱守五号包厢、跟着他的班分钱，坚称完全不知情、不敢杀人',
    '路易吉·卡鲁索讯问摘录':'承认十月二十一日折返车站交易假钞、用折叠刀刺伤买主，拖延列车也认，却说全是诺塔指使，上车的是德利西，人命与他无关',
    '柑橘购入账簿':'账簿记二月一日交货、柠檬每箱十八甜橙十四；按二月一日行情货款对不上，按二月三日行情却分毫不差——交易实在二月三日，丰塔纳当日在苏塞的不在场证明不成立',
    '【庭审记录】阿尔塔维拉目击者':'阿尔塔维拉目击与「突尼斯不在场证明」相互冲突'
  };

  /* ---------- 宗二适配器：window.MP_CASES[2] → {no:'二',vols:[{no,name,docs:[{head,text,cell}]}]} ---------- */
  /* 引擎标题→事件簿规范 head 的别名。宗二按被告重构(卷四/五已删)后,引擎 MP_CASES[2] 的文书标题
     已与 CLASSIFY/PROBLEMS 的 head 一致(含两份「讯问摘录」),无需再改名;旧别名全部指向已删文书,一并清空。
     日后若引擎标题与规范 head 分叉,再在此登记映射。 */
  var ENG_ALIAS={};
  function S(s){return (s==null?'':String(s)).replace(/<\/?em>/g,'');}
  function flat(d){var o=[];
    if(d.cap)o.push(S(d.cap.zh)); if(d.kicker)o.push(S(d.kicker.zh));
    if(d.lines)d.lines.forEach(function(l){ if(!l||l.brk)return; o.push(S(l.main&&l.main.zh)+'：'+S(l.note&&l.note.zh));});
    // 只有问没有答也照收（讯问官问到一半没接话，如宗二卷五朱塞佩那句「……」）：
    // 这里少写一层判空，整本事件簿就建不起来，板子一片空白、文书无处可归。
    if(d.qa)d.qa.forEach(function(x){ if(!x)return; var q=x.q?S(x.q.zh):'', a=x.a?S(x.a.zh):'';
      o.push(a? '问：'+q+'\n答：'+a : '问：'+q);});
    if(d.paras)d.paras.forEach(function(p){ if(p.brk){o.push('');return;} o.push(S(p.zh));});
    if(d.sign)o.push(S(d.sign.zh));
    return o.join('\n').replace(/<span class="f-inl-sign">/g,'\n').replace(/<[^>]+>/g,'');   // 行内落款另起一行;其余标签去掉
  }
  var CN=['一','二','三','四','五','六','七','八','九','十'];
  /* 引擎适配器：把 window.MP_CASES[n] 的结构化卷宗拍平成事件簿用的 {no,name,vols:[{no,name,docs:[{head,text,cell}]}]}。
     head 直取 d.title.zh(无「【类别】」前缀)——所以宗二/三/四在 CLASSIFY/EB_EXCLUDE/PROBLEMS 里一律用裸标题。
     注:信件/复原【送证】附件不走这里,经 deliver() 以写死的带【】head 入簿(CLASSIFY 为那些单独登记)。 */
  function engineCaseN(n){
    var c=w.MP_CASES&&w.MP_CASES[n]; if(!c||!c.volumes)return null;
    return { no:CN[n-1], name:S(c.title&&c.title.zh),
      vols:c.volumes.map(function(v,vi){ return {
        no: CN[vi]||String(vi+1),
        name:(v.catalog&&v.catalog.volume? S(v.catalog.volume.zh).replace(/^卷[一二三四五六七八九十]+[　\s]*/,''):''),
        // 单份文书拍平出了岔子，只让那一份没有正文，不连累整本事件簿（从前一处抛错，整块板子就空了）
        docs:(v.docs||[]).filter(function(d){ return !d.again; }).map(function(d){ var hk=(d.headKey!=null? d.headKey : S(d.title&&d.title.zh)), tx='';
          try{ tx=flat(d); }catch(e){ try{ console.warn('事件簿：这份文书拍不平', hk, e); }catch(e2){} }
          return { head:ENG_ALIAS[hk]||hk, text:tx, cell:S(d.cell&&d.cell.zh) }; })
      };})
    };
  }
  /* 组装 CASES：宗一/五 取静态 CASE_DOCS;宗二/三/四以引擎最新数据覆盖(永久自动同步,消除 case-docs.js 漂移)。 */
  function getCases(){
    var cd=(w.CASE_DOCS||[]).slice();
    [2,3,4].forEach(function(n){ var e=engineCaseN(n); if(!e)return;
      var no=CN[n-1], i=-1; for(var k=0;k<cd.length;k++){ if(cd[k].no===no){ i=k; break; } }
      if(i>=0)cd[i]=e; else cd.push(e); });
    return cd;
  }

  /* ---------- 送证：把新文书「录进事件簿(世界)」，按存档位持久化，之后一视同仁参与构表 ---------- */
  function ebSlot(){ try{var s=localStorage.getItem('missplaced_active_slot');return (s==='1'||s==='2')?s:'1';}catch(e){return '1';} }
  /* 「本卷新件」格高亮是会话级:事件簿这次弹出时点亮本卷新件所在的格,整次弹出期间一直在(点文件也不消);
     玩家关掉事件簿即清,不跨卷延续。下一卷自动弹出时,点亮的是那一卷的新件格。见 _revealSession。 */
  function DELIV_KEY(){ return 'missplaced_s'+ebSlot()+'_eb_deliv_v1'; }
  var DELIV_DROPPED=['【扣押清单】阿尔塔维拉假钞窝点','质证纪要·帕里佐罗回避庄园会面','【公诉意见书】诉被告路易吉、朱塞佩参与诺塔遇害案'];   // 已从剧本里撤掉的送证件:旧存档里若还留着,不再显示
  function deliveredDocs(){ try{return (JSON.parse(localStorage.getItem(DELIV_KEY())||'[]')||[]).filter(function(d){return DELIV_DROPPED.indexOf(d.head)<0;});}catch(e){return [];} }
  function deliver(doc){
    if(!doc||!doc.head) return false;
    var arr=deliveredDocs(); if(arr.some(function(d){return d.head===doc.head;})) return false;   // 已在世界里→不重复录入
    arr.push({no:doc.no,vol:doc.vol||'',head:doc.head,text:doc.text||'',cell:doc.cell||''});
    try{localStorage.setItem(DELIV_KEY(),JSON.stringify(arr));}catch(e){}
    MX=null; if(els.mx) rebuild(); return true;
  }

  /* ---------- 构表（跨宗 + 去重：有头像只出事发年头像，无主体出形成年文件标识） ---------- */
  /* 排除件：棋盘上被判为「排除/非正件」的背景文书(家书、剪报、告示、童谣等),用来塑造世界观、
     铺垫背景,但不能拿来质证——玩家在一笔画里把它们留在原地,事件簿里也不收录,否则排除那一步就失去意义。
     {no,head,has?,into?}:into=补信用的账目,已并进补全的那封信(canon E12),连「未归类」也不进;has 为可选正文标记,区分同名文书(如同名车票:保留夏拉→巴勒莫有效票,去掉特拉比亚→巴勒莫 reject 票)。 */
  var EB_EXCLUDE = [
    {no:'一', head:'【信件】致父亲大人'}, {no:'一', head:'【信件】吾儿'},
    {no:'一', head:'【剪报】车站旧道惊现尸体'}, {no:'一', head:'【剪报】宪警发现假钞窝点'},
    {no:'一', head:'【剪报】险情重演'}, {no:'一', head:'【告示】敬告旅客'}, {no:'一', head:'【剪报】铁路走私案'},
    {no:'一', head:'【车票】一等车票副联', has:'〇二八一'},   // 仅排除特拉比亚→巴勒莫(票号〇二八一);夏拉→巴勒莫(〇四七三)保留
    /* 宗二《两名被告》按被告重构后的弃置件(棋盘上 correct:'reject' 的背景件,非正证,不入事件簿)。
       卷二(路易吉):萨父家书·伦蒂尼谢笺·维拉巴特帮派争斗;卷三(朱塞佩):致母亲信·新生儿道贺;卷四(调查流转):三份报刊猜测。
       新卷一(线索征集)全为正件,无弃置;按 no+head 匹配,卷号顺延不影响。 */
    {no:'二', head:'萨尔瓦托雷致路易吉的家书'}, {no:'二', head:'伦蒂尼致路易吉的谢笺'},
    {no:'二', head:'维拉巴特的帮派争斗'},
    {no:'二', head:'朱塞佩致母亲的信'}, {no:'二', head:'新生儿道贺信'},
    {no:'二', head:'报刊·凶手难道穿着铁路制服'}, {no:'二', head:'桃色血案'}, {no:'二', head:'二十七刀也能是自杀'},
    /* 宗三《诺塔的历史》弃置件(裸标题,correct:'reject';含旧设计曾归档、现改弃置的「号外」「封存假钞」) */
    {no:'三', head:'巴勒莫地区秋收预估及旱情报告'}, {no:'三', head:'米尔托亲王广置家业'},
    {no:'三', head:'维拉巴特地区童谣'}, {no:'三', head:'市面可疑纸币警示及商铺告示'}, {no:'三', head:'维拉巴特杂货铺命案初查'}, {no:'三', head:'面包救济暂停告示'},
    {no:'三', head:'医院供货交接通知'}, {no:'三', head:'关于柑橘收购及运输费用的行业调查'}, {no:'三', head:'城东药材行停供函'},
    {no:'三', head:'《市政快报》号外'}, {no:'三', head:'突尼斯沿岸园艺与商贸见闻'}, {no:'三', head:'赴北非经商与沿岸运货须知'}, {no:'三', head:'封存假钞流出官库'}, {no:'三', head:'米尔托亲王府延请庄园守卫'},
    /* 2026-12-10 核对补漏:这五份在棋盘上是弃置件,之前没进排除表,靠兜底规则混进了簿里 */
    {no:'三', head:'缉凶警员获嘉奖'}, {no:'三', head:'韦尔杜拉公爵府冬季舞会'}, {no:'三', head:'亲王被自家守卫拦在门外'}, {no:'三', head:'公爵府走失天鹅一只'}, {no:'三', head:'巴勒莫港冬季船期'},
    /* 宗四《授意的痕迹》弃置件 + 地图/复原线索卡(裸标题)。卷二 5 份管事呈报=地图线索卡、卷五 g1-g4=复原素材:
       均非单列正件,事件簿正件由线人回信(卷二/四 deliver)承担;卷五复原件暂未 deliver 入簿(见提交说明)。 */
    {no:'四', head:'未清偿贷款催告'}, {no:'四', head:'拉玛卡致友人'}, {no:'四', head:'埃尔曼诺·桑焦尔吉职务调动'}, {no:'四', head:'安福西致韦尔杜拉公爵函'},
    /* 卷二 5 份报案口供不再排除(用户 2026-12-05):它们合成一整张「近郊庄园地图」入簿,见 bundleOf 的 map4 */
    {no:'四', head:'洛·莫纳科讯问笔录'},
    /* 卷四(2026-12-10 改一张标签):案卷(作保人改米尔托亲王)与四份去处=弃置干扰 */
    {no:'四', head:'解除处分案卷'}, {no:'四', head:'公爵府日程簿'}, {no:'四', head:'代办事务往来簿'}, {no:'四', head:'亲王府喜宴'}, {no:'四', head:'行踪查访记录'},
    {no:'四', head:'西西里银行贷款及证券业务章程', into:1}, {no:'四', head:'西西里银行总理事会致诺塔巴尔托洛', into:1}, {no:'四', head:'贝利尼名下证券质押贷款', into:1}, {no:'四', head:'国家航运公司股票买入记录', into:1},
    {no:'四', head:'NGI股票出售及款项清算', into:1}, {no:'四', head:'第406号款项支付凭证', into:1}, {no:'四', head:'七人调查委员会关于NGI股票交易的问询', into:1}
  ];
  /* 没用上的文书(排除件)不再丢掉(用户 2026-12-15):收进「未归类」那一格,一宗一叠,不分年份、不挂头像,照样能翻、能举证。
     卷封了就一直在;还没封的那一卷,玩家在桌上已经把它们收走了也算(引擎给 MP_LOOSE_VOL 报哪一卷)。 */
  var LOOSE_ROW='trial';
  /* 没用上的文书留在「未归类」那一列,但按年份分进各行(用户 2026-12-21:「弃置件不进正格，但按照年份分进对应的行」)。
     年份取文书自己写的那一年;年表上没有这一年的行,就放进离它最近的一行(一样近取靠后的),不为它另开一行;
     文书上没写年份的(童谣、受潮的登记卡),跟它那一卷的正件走。 */
  var CNUM='〇一二三四五六七八九';
  function looseRowOf(no,vno,head,text){
    var m=String(text||'').match(/一[八九][〇零一二三四五六七八九]{2}年/), fb=rowOf(no,vno,head);
    if(!m) return fb;
    var y=+m[0].slice(0,4).replace(/零/g,'〇').split('').map(function(ch){ return CNUM.indexOf(ch); }).join('');
    var best=null, bd=1e9;
    allYearKeys().forEach(function(k){ if(!/^y\d+$/.test(k)) return; var v=+k.slice(1), dd=Math.abs(v-y); if(dd<bd || (dd===bd && v>+best.slice(1))){ bd=dd; best=k; } });
    return best||fb;
  }
  function looseNow(no,vi){ var f=w.MP_LOOSE_VOL, o=null; try{ o=f&&f(); }catch(e){} return !!o && CN[o.c-1]===no && o.v===vi; }
  function isExcluded(no, head, text){
    for(var i=0;i<EB_EXCLUDE.length;i++){ var r=EB_EXCLUDE[i];
      if(r.no===no && r.head===head && (!r.has || (text&&String(text).indexOf(r.has)>=0))) return r;
    }
    return false;
  }
  /* 进度门控:事件簿只显示「已完成卷」的文书(渐进揭示);举证(present)模式跳过门控——质证需全量。
     完成态按存档位、按宗存在 localStorage：missplaced_s{位}{_c宗}_archive_v1 = 已封缄卷序号数组。 */
  function archiveKeyFor(no){ var n=CN.indexOf(no)+1; return n<1?null:('missplaced_s'+ebSlot()+(n===1?'':('_c'+n))+'_archive_v1'); }
  /* 当前正在玩的卷(本宗 curvol)——用来判定「本卷新件高亮」是否还该显示:只在被点亮的那卷==当前卷时显示,进了下一卷(curvol前进)即自动不显。 */
  function currentVol(){ try{ var n=w.MP_ACTIVE_CASE||1, ns=n===1?'':('_c'+n), v=localStorage.getItem('missplaced_s'+ebSlot()+ns+'_curvol_v1'); return v==null?-1:+v; }catch(e){ return -1; } }
  function readArchiveSet(no){ var s=new Set(); try{ var k=archiveKeyFor(no), raw=k&&localStorage.getItem(k); if(raw)JSON.parse(raw).forEach(function(i){s.add(+i);}); }catch(e){} return s; }
  /* 事件簿卷序→玩法卷序:现全宗 1:1。(旧宗四曾把末卷拆「维拉巴特帮」「目击与金戒」两卷·玩法一卷→min(vi,3);v5 宗四改五卷后恢复 1:1。) */
  function gameplayVol(no, vi){ return vi; }
  var MX=null, presentMode=null, _lastChip=null;
  /* 点开的文书没有关闭钮:点文书以外的任何地方就收起(点到别的纸捆,则由那一捆接着打开)。 */
  document.addEventListener('click', function(e){ var m=els&&els.modal; if(m && m.classList.contains('show') && !(e.target.closest && e.target.closest('.eb-dv'))) m.classList.remove('show'); }, true);
  function buildMatrix(){
    var cells={}, CASES=getCases();
    var gate=!presentMode, arch={};
    /* 门控:已封缄卷一律收录。举证(质证)模式额外放行「当前宗·当前卷(含正在玩的质证卷)及更早」——
       质证需要本卷文书可举(如卷四中断的电报),但不再泄露未来卷(卷五判决等)。#21/#22 */
    function volDone(no,vi){
      if(!(no in arch)) arch[no]=readArchiveSet(no);
      if(arch[no].has(gameplayVol(no,vi))) return true;        // 已封缄卷:一律收录
      if(!gate){                                                // 举证(质证)模式:
        var curN=w.MP_ACTIVE_CASE||1, thisN=CN.indexOf(no)+1;
        if(thisN>0 && thisN<curN) return true;                 // 更早的宗一律放行(到本宗时必已通关;跨宗铁证如宗一法医处/宗四维拉巴特帮)
        return (no===CN[curN-1] && gameplayVol(no,vi) <= currentVol());  // 当前宗:到当前卷(含正在玩的质证卷)为止,不泄露未来卷 #21/#22
      }
      return false;
    }
    function add(k,e){(cells[k]=cells[k]||[]).push(e);}
    /* 保险:逐份 try/catch——某一份文书数据畸形/分类器抛错,只跳过它(控制台记一笔),不拖垮整张事件簿(宗一也依赖这张共享表)。 */
    CASES.forEach(function(c,ci){ (c.vols||[]).forEach(function(v,vi){ (v.docs||[]).forEach(function(d,di){
     try{
      var ex=isExcluded(c.no,d.head,d.text); if(ex && ex.into) return;
      if(ex){                            // 没用上的:进「未归类」那一格
        if(volDone(c.no,vi) || looseNow(c.no,vi)) { var ly=looseRowOf(c.no,v.no,d.head,d.text); add('loose|'+ly,{kind:'doc',loose:true,ci:ci,vi:vi,di:di,head:d.head,text:d.text,cell:d.cell,no:c.no,fy:ly}); }
        return;
      }
      if(!volDone(c.no,vi)) return;                                  // 未完成卷的文书不揭示(举证模式除外)
      var th=threadOf(c.no,v.no,d.head), fy=rowOf(c.no,v.no,d.head), p=personOf(c.no,v.no,d.head);
      if(d.head==='337次列车轮班排定表') p = /朱塞佩/.test(d.cell||'') ? 'giu' : 'luigi';   // 两份同名的班表各归各人名下(谁持有的归谁);举证时只有路易吉那份算数
      var base={ci:ci,vi:vi,di:di,head:d.head,text:d.text,cell:d.cell,no:c.no,fy:fy,problem:!!PROBLEMS[d.head]};
      if(p) add(th+'|'+eventYearOf(c.no,v.no,d.head), Object.assign({kind:'face',person:p},base));
      else  add(th+'|'+fy, Object.assign({kind:'doc'},base));
     }catch(err){ try{console.warn('[EventBook] 跳过畸形文书',c.no,d&&d.head,err);}catch(e){} }
    });});});
    /* 送证件：直接并入矩阵，分类器按 no/vol/head 归位(已为宗五头预置规则) */
    deliveredDocs().forEach(function(d){
     try{
      if(isExcluded(d.no,d.head,d.text)) return;
      var th=threadOf(d.no,d.vol,d.head), fy=rowOf(d.no,d.vol,d.head), p=personOf(d.no,d.vol,d.head);
      var base={ci:90,vi:90,di:90,head:d.head,text:d.text,cell:d.cell,no:d.no,fy:fy,problem:!!PROBLEMS[d.head],delivered:true,vno:d.vol};
      if(p) add(th+'|'+eventYearOf(d.no,d.vol,d.head), Object.assign({kind:'face',person:p},base));
      else  add(th+'|'+fy, Object.assign({kind:'doc'},base));
     }catch(err){ try{console.warn('[EventBook] 跳过畸形送证件',d&&d.head,err);}catch(e){} }
    });
    return cells;
  }
  /* 固定「全貌骨架」:年份行从全量文书(不门控)算出——完整年表一开始就摆好、框架不随进度变形;
     门控只决定格里有没有 chip,未揭示的卷对应格子空着等填。 */
  var _allYears=null;
  function allYearKeys(){
    if(_allYears) return _allYears;
    var set=new Set();
    function put(no,vol,head,text){ if(isExcluded(no,head,text))return; var p=personOf(no,vol,head); set.add(p?eventYearOf(no,vol,head):rowOf(no,vol,head)); }
    getCases().forEach(function(c){ (c.vols||[]).forEach(function(v){ (v.docs||[]).forEach(function(d){ put(c.no,v.no,d.head,d.text); }); }); });
    deliveredDocs().forEach(function(d){ put(d.no,d.vol,d.head,d.text); });
    set.add(LOOSE_ROW); return (_allYears=set);
  }
  function yearRows(){
    var set=allYearKeys();
    return Array.from(set).sort(function(a,b){return (a==='trial'?9999:+a.slice(1))-(b==='trial'?9999:+b.slice(1));})
      .map(function(k){return k==='trial'?{k:'trial',lab:'审理期',sub:'多未载'}:{k:k,lab:k.slice(1)};});
  }

  /* ---------- 渲染 ---------- */
  var els={};
  function el(h){var t=document.createElement('template');t.innerHTML=h.trim();return t.content.firstChild;}
  function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
  /* 文书正文里的几种排版记号(来自各宗文书数据):先整体转义,再只放行这几种——小标题加粗 <b>、涂改划线 <s>、红笔批示、批复标题;别的一律不当标签。 */
  function rich(t){ return esc(t==null?'':t).replace(/&lt;(\/?)(b|s)&gt;/g,'<$1$2>')
    .replace(/&lt;span class="f-redink"&gt;/g,'<span class="eb-red">').replace(/&lt;span class="f-approve"&gt;/g,'<span class="eb-appr">')
    .replace(/&lt;\/span&gt;/g,'</span>').replace(/&lt;\/?[a-zA-Z][^&]*?&gt;/g,''); }
  function portrait(c){return '<svg viewBox="0 0 62 62" width="100%" height="100%"><rect width="62" height="62" fill="#d9cba6"/><g fill="'+c+'" opacity="0.85"><circle cx="31" cy="23" r="12"/><path d="M9 62 C9 44 20 37 31 37 C42 37 53 44 53 62 Z"/></g></svg>';}
  function docIcon(){return '<svg viewBox="0 0 40 40" width="100%" height="100%"><rect x="9" y="4" width="22" height="31" rx="2" fill="#efe6cf" stroke="#9a7a4e" stroke-width="1.5"/><g stroke="#9a7a4e" stroke-width="1.5" stroke-linecap="round"><line x1="13" y1="12" x2="27" y2="12"/><line x1="13" y1="17" x2="27" y2="17"/><line x1="13" y1="22" x2="27" y2="22"/><line x1="13" y1="27" x2="22" y2="27"/></g></svg>';}
  /* 格内文书全摊开(不设上限;夹子加宽到 1760,每行能排更多标识,密集格向下多排几行) */

  /* 文书弹窗:两级表头。上级=格里的「分组」——每个人头一枚、每份散件一枚(与格里的标识一一对应),
     点一枚切到该人/该件;下级=当前分组名下的各页(该人有几份文书就几页),单页则不显页签。
     点格里任一标识都进同一弹窗、定位到对应分组。groups=[{person,label,docs}],startG=初始分组,cellKey=落位格("看过"标记)。 */
  function showDocs(groups, startG, cellKey){
    albumOff();
    var dv=els.dv, curG=startG||0, curD=0;
    if(cellKey) markOpenCell(cellKey);
    /* A:点开即视为「已看」——记下此格哪些是新件(供弹窗里高亮那几页),再从未读集清掉、重绘格子以抹去「新」点。 */
    var newSnap={}, hadNew=false;
    groups.forEach(function(g){g.docs.forEach(function(d){ if(_newHeads.has(d.head)){ newSnap[d.head]=1; hadNew=true; } });});
    Object.keys(newSnap).forEach(function(h){_newHeads.delete(h);});
    function meta(g){
      var info=g.person?pget(g.person):null, hidden=info&&info.hidden;
      return { icon: info?portrait(info.c):docIcon(),
               name: info?(hidden?'？ 未明牌':info.name):(g.label||(g.docs[0]&&g.docs[0].head)||'文件'),
               isFile: !info };
    }
    function paint(){
      var g=groups[curG], x=g.docs[curD], m=meta(g);
      var bar='<div class="eb-dvgroups">'+groups.map(function(gg,i){
        var mm=meta(gg), cnt=gg.docs.length, gNew=gg.docs.some(function(d){return newSnap[d.head];});
        return '<span class="eb-dvg '+(i===curG?'on':'')+' '+(mm.isFile?'file':'')+(gNew?' eb-dvg-new':'')+'" data-g="'+i+'" title="'+esc(mm.name)+'">'+mm.icon+(cnt>1?'<span class="eb-dvg-cnt">'+cnt+'</span>':'')+'</span>';
      }).join('')+'</div>';
      var isMapG=!!(g.bundle&&MAP_BUNDLE[g.bundle]);   // 一整张地图:只给一个标签(用户 2026-12-05),各处的那一页点地图上的庄园/车站来看
      var sub = isMapG ? '<div class="eb-dvtabs"><span class="eb-dvtab on" data-d="'+curD+'">'+esc(BUNDLE_NAME[g.bundle]||'地图')+'</span></div>' : g.docs.length>1 ? '<div class="eb-dvtabs'+(g.docs[0].loose?' eb-dvtabs-loose':'')+'">'+g.docs.map(function(y,i){return '<span class="eb-dvtab '+(i===curD?'on':'')+(newSnap[y.head]?' eb-dvtab-new':'')+'" data-d="'+i+'">'+esc(y.head)+'</span>';}).join('')+'</div>' : '';
      var foot=presentMode?'<div class="eb-dvfoot"><button class="eb-present-btn" id="eb-present-btn">⚖ 出示此份</button></div>':'';
      var mapH=(g.bundle&&MAP_BUNDLE[g.bundle])?mapBundleHTML(g.bundle,g.docs,curD):'';   // 地图卷:先是那张摆好的地图,下面是点中那一处的那一页
      dv.innerHTML='<div class="eb-dvh">'+bar+'<div class="eb-dvname">'+esc(m.name)+'</div></div>'+sub+'<div class="eb-dvb">'+mapH+(isMapG?'':((x.head==='【线人来信】秋猎图'&&w.MP_HUNT&&w.MP_HUNT.html)?w.MP_HUNT.html():((w.MP_EXHIBIT?w.MP_EXHIBIT.forHead(x.head):'')+rich(x.text))))+'</div>'+foot;   // 秋猎图:簿里看到的是那张剪报本身(刊头+画+图注)
      dv.querySelectorAll('.eb-map-pt').forEach(function(t){t.onclick=function(e){e.stopPropagation(); if(+t.dataset.d>=0){curD=+t.dataset.d;paint();}};});   // 不再显示"格:…"归档提示——事件簿里文书已归位,该提示失去意义
      dv.querySelectorAll('.eb-dvg').forEach(function(t){t.onclick=function(e){e.stopPropagation();curG=+t.dataset.g;curD=0;paint();};});
      dv.querySelectorAll('.eb-dvtab').forEach(function(t){t.onclick=function(e){e.stopPropagation();curD=+t.dataset.d;paint();};});
      if(presentMode){ var pb=dv.querySelector('#eb-present-btn'); if(pb) pb.onclick=function(e){e.stopPropagation();presentPick(groups[curG].docs[curD]);}; }
    }
    paint(); els.modal.classList.add('show');
    if(hadNew && els.mx) rebuild();   // 清掉格上的「新」点(弹窗已另层,重绘格子不影响它)
  }
  /* "看过"标记:关掉文书弹窗后,仍在格上留一个高亮,提示玩家上次看的是哪一格。 */
  function markOpenCell(key){
    _lastCellKey=key; var g=els.mx; if(!g) return;
    var prev=g.querySelector('.eb-cell.eb-open'); if(prev) prev.classList.remove('eb-open');
    var c=g.querySelector('.eb-cell[data-cell="'+key+'"]'); if(c) c.classList.add('eb-open');
  }
  /* 举证出示:把当前文书的 head 交回质证模块裁定。
     onPick 返回 true=举对且足量→收起事件簿(庭上随后揭穿);返回字符串=驳回/提示→事件簿内 toast、留庭继续。 */
  function presentPick(doc){
    if(!presentMode) return;
    var verdict = presentMode.onPick ? presentMode.onPick(doc.head, doc) : true;
    els.modal.classList.remove('show');
    if(verdict===true){ endPresent(); }
    else if(typeof verdict==='string' && !presentMode.quiet){ toast(verdict); }   // quiet=推演那边自己出提示,这里不再重复一条
  }
  function updatePresentBar(){
    var bar=els.present; if(!bar) return;
    if(presentMode){ bar.style.display='flex'; bar.innerHTML='<span class="eb-pflag">⚖ 举证</span><span class="eb-ptext">'+esc(presentMode.prompt||'从事件簿里举出矛盾的那份')+'</span>'; }
    else bar.style.display='none';
  }
  function toast(m){ var t=els.toast; if(!t)return; t.textContent=m; t.style.opacity='1'; clearTimeout(t._h); t._h=setTimeout(function(){t.style.opacity='0';},1700); }

  /* 人物筛选条:列出当前事件簿里「有名字」的人物头像;点一个→只看该人物的头像件(render 按 _personFilter 过滤、隐去其余),
     再点同一人或点「全部」→清除。未明牌(无名)者不列,缉捕后 pget 返回真名、自动出现。 */
  function renderFaces(){
    if(!els||!els.faces) return;
    var present={}; Object.keys(MX||{}).forEach(function(k){ (MX[k]||[]).forEach(function(e){ if(e.kind==='face'&&e.person) present[e.person]=1; }); });
    var ids=Object.keys(PEOPLE).filter(function(id){ if(!present[id]) return false; var info=pget(id); return info && !info.hidden; });
    if(_personFilter && ids.indexOf(_personFilter)<0) _personFilter=null;   // 选中者已不在表→自动清
    if(!ids.length){ els.faces.style.display='none'; els.faces.innerHTML=''; return; }
    els.faces.style.display='';
    var html='<span class="eb-faces-lb">只看</span>'+
      '<button class="eb-fchip eb-fall'+(_personFilter?'':' on')+'" data-p="">全部</button>';
    ids.forEach(function(id){ var info=pget(id);
      html+='<button class="eb-fchip'+(_personFilter===id?' on':'')+'" data-p="'+id+'"><span class="eb-fav">'+portrait(info.c)+'</span>'+esc(info.name)+'</button>';
    });
    els.faces.innerHTML=html;
    els.faces.querySelectorAll('.eb-fchip').forEach(function(b){
      b.onclick=function(e){ e.stopPropagation(); var p=b.dataset.p||null; _personFilter=(p&&_personFilter===p)?null:p; render(); };
    });
  }
  /* 文书目录(canon G65):一张纸钉在格架中间的气送柜门上,点开按「第几宗→第几卷→文书」的顺序列出已入簿的每一份,
     后面标它在哪一格:年份(行)＋主题(列),合起来就是格架上的那一格(canon G69,原先写的是 L列R行);没归类的年份留一横、主题写「未归类」。
     只列已入簿的,不提前露出后面的文书。 */
  /* 气道(占位,用户 2026-12-21):去掉柜门,不写「气送」。管子不画(用户同日:「邮管别画了」)。
     不和旁边对齐的大格(旁边两三层=这里一格),里头立着人物志、文书目录(都是书脊朝外)和一盆高的植物。
     尺寸按墙上的实际像素(柜宽 372、高 1854),不跟年表一起缩放。cN=层数,cabH=格架图上柜体的高(同 render)。 */
  var CH_CELLS={ 7:[2,3,2], 8:[3,2,3], 9:[2,3,2,2] };
  function decoSvg(k){
    var pot=function(x,y,w,h){ return '<path d="M'+x+' '+y+'h'+w+'l-'+(w*.14)+' '+h+'h-'+(w*.72)+'z" fill="#b5603a"/><path d="M'+(x+w*.55)+' '+y+'h'+(w*.45)+'l-'+(w*.14)+' '+h+'h-'+(w*.2)+'z" fill="#7a3a26"/><rect x="'+(x-4)+'" y="'+(y-10)+'" width="'+(w+8)+'" height="12" fill="#c9764a"/>'; };
    var leaf=function(x,y,rx,ry,a,c){ return '<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" transform="rotate('+a+' '+x+' '+y+')" fill="'+c+'"/>'; };
    if(k==='tall'){ var g=''; [[150,300,-8],[120,250,-28],[182,240,22],[100,180,-40],[200,170,38],[150,150,0],[128,90,-18],[176,80,16],[150,30,4]].forEach(function(q,i){ g+=leaf(q[0],q[1],34,74,q[2],i%2?'#3f6a50':'#57896a'); });
      return '<svg viewBox="0 0 300 500"><path d="M150 400V60" stroke="#2f4a38" stroke-width="7"/>'+g+pot(95,400,110,96)+'</svg>'; }
    if(k==='album') return '<svg viewBox="0 0 130 300"><rect x="6" y="6" width="118" height="290" rx="3" fill="#4a2a22"/><rect x="6" y="6" width="16" height="290" fill="#2f1812"/><path d="M124 6v290h-18z" fill="rgba(0,0,0,.28)"/><path d="M6 34h118M6 44h118M6 250h118M6 260h118" stroke="#c9a24a" stroke-width="3"/><rect x="32" y="70" width="70" height="150" fill="#e2c46c"/><rect x="36" y="74" width="62" height="142" fill="none" stroke="#7a5a1e" stroke-width="2"/><text x="67" y="118" text-anchor="middle" font-size="34" font-weight="700" fill="#3a2608" font-family="Songti SC,serif"><tspan x="67">人</tspan><tspan x="67" dy="42">物</tspan><tspan x="67" dy="42">志</tspan></text></svg>';
    if(k==='map') return '<svg viewBox="0 0 70 300"><defs><linearGradient id="ebmr" x1="0" x2="1"><stop offset="0" stop-color="#a48a5a"/><stop offset=".4" stop-color="#efe2bf"/><stop offset=".7" stop-color="#d9c79a"/><stop offset="1" stop-color="#8a7146"/></linearGradient></defs><rect x="12" y="8" width="46" height="288" rx="20" fill="url(#ebmr)"/><ellipse cx="35" cy="14" rx="23" ry="8" fill="#f1e7cf" stroke="#8a7146" stroke-width="1.5"/><path d="M35 14c5-2 9 1 8 4s-7 3-9 0" fill="none" stroke="#8a7146" stroke-width="1.5"/><path d="M12 150h46M12 162h46" stroke="#8a2f22" stroke-width="4"/><rect x="18" y="52" width="34" height="78" fill="#efe6cf" stroke="#8a7146"/><text x="35" y="84" text-anchor="middle" font-size="26" font-weight="700" fill="#3a2608" font-family="Songti SC,serif"><tspan x="35">地</tspan><tspan x="35" dy="32">图</tspan></text></svg>';
    if(k==='index') return '<svg viewBox="0 0 150 300"><rect x="10" y="10" width="124" height="286" fill="#34405e"/><rect x="10" y="10" width="22" height="286" fill="#232c44"/><path d="M134 10v286h-20z" fill="rgba(0,0,0,.25)"/><rect x="42" y="40" width="76" height="150" fill="#efe6cf"/><text x="80" y="82" text-anchor="middle" font-size="30" font-weight="700" fill="#3a2608" font-family="Songti SC,serif"><tspan x="80">文</tspan><tspan x="80" dy="34">书</tspan><tspan x="80" dy="34">目</tspan><tspan x="80" dy="34">录</tspan></text><path d="M10 232h124M10 246h124" stroke="#c9a24a" stroke-width="3"/></svg>';
    return '';
  }
  function chaseBuild(split, cN, cabH){
    var wall=split&&_wallHost&&_wallHost.parentNode.parentNode, door=wall&&wall.querySelector('.d2-chase'); if(!door) return;
    var sig=cN+'|'+(_personFilter||''); if(door._ebSig===sig) return; door._ebSig=sig;
    Array.prototype.slice.call(door.querySelectorAll('.ch-top,.ch-in,.ch-bd,.ch-it,.ch-sh,.ch-base')).forEach(function(n){ n.remove(); });
    door.classList.add('eb-open');
    var H=door.offsetHeight||1854, u=H/cabH, top=100*u, rowH=(cabH-130)/cN*u, baseH=30*u, cells=CH_CELLS[cN]||CH_CELLS[9];
    door.appendChild(el('<div class="ch-top" style="height:'+top.toFixed(1)+'px"></div>'));
    var inn=el('<div class="ch-in" style="top:'+top.toFixed(1)+'px"></div>'); door.appendChild(inn);
    door.appendChild(el('<div class="ch-base" style="height:'+(30*u).toFixed(1)+'px"></div>'));   // 底下和左右两段一样有一条底座
    var hot=function(n,fn){ n.classList.add('hot'); ['pointerdown','mousedown'].forEach(function(t){ n.addEventListener(t,function(e){ e.stopPropagation(); }); }); n.addEventListener('click',function(e){ e.stopPropagation(); fn(); }); };
    var put=function(k,w,h,left,floor){ var n=el('<div class="ch-it" style="left:'+left+'px;top:'+(floor-h).toFixed(1)+'px;width:'+w+'px;height:'+h+'px">'+decoSvg(k)+'</div>'); inn.appendChild(n); return n; };
    var r=0, mainDone=false;
    cells.forEach(function(n,ci){
      var y0=r*rowH, y1=(r+n)*rowH, floor=y1-(ci===cells.length-1?0:11); r+=n;
      inn.appendChild(el('<div class="ch-sh" style="top:'+(y0+(ci?11:0)).toFixed(1)+'px;height:'+(y1-y0-(ci?11:0)).toFixed(1)+'px"></div>'));   // 每格上沿压一层暗:管子在很后面,隔板的影子落在它上头
      if(ci<cells.length-1) inn.appendChild(el('<div class="ch-bd" style="top:'+(y1-11.5).toFixed(1)+'px"></div>'));
      if(n>=3){ put('tall',240,Math.min(470,(y1-y0)-40),40,floor); return; }
      if(!mainDone && ci>0){ mainDone=true; var a=put('album',112,258,44,floor); hot(a, showPeople); put('index',104,208,168,floor); hot(inn.lastChild, showIndex);
        if(w.MP_EBMAP){ put('map',58,244,290,floor); hot(inn.lastChild, showMap); }   // 地图:和人物志、文书目录并排的第三件(用户 2026-12-24)
        if(_personFilter){ var info=pget(_personFilter), tg=el('<span class="ch-tag">只看：'+esc(info&&!info.hidden?info.name:'未明牌')+'　✕</span>'); ['pointerdown','mousedown'].forEach(function(t){ tg.addEventListener(t,function(e){ e.stopPropagation(); }); }); tg.addEventListener('click',function(e){ e.stopPropagation(); _personFilter=null; render(); }); tg.style.top='auto'; tg.style.bottom='100%'; tg.style.marginBottom='8px'; a.appendChild(tg); }
        return; }
      /* 其余的格空着:没什么可摆的就不硬摆;摆的东西都立在隔板上,不挂、不斜靠(用户 2026-12-21) */
    });
  }
  /* 人物志(占位,用户 2026-12-21):格架上不再挂头像,长相和「谁名下有哪些文书」收进这本册子。
     只列格架上已经有文书的人;没明牌的照旧是「？未明牌」的剪影。用户同日再定:「把人物志的整个左页变成这个人物的照片」「旁边用库里面仿手写的字体写下这个人的全名，和一句简介。此外不要有任何东西」——(又改:「人物全名和一句话简介需要和相片待在同一页，另外一页显示他的名下文书」)(再改)左页:相片裁成竖椭圆(宽高 5:6,高占页面三分之二),下面手写体(LongCang)的全名和一句简介;右页是名下文书;不要彩条之类的现代装饰;「只看此人」、页码不要。翻页靠右边一人一枚的色签(颜色同书脊签条)和页角。
     点一份文书=合上册子,格架上那一册闪几下;「只看此人」=原来顶上那排筛选签。 */
  /* 全名和一句简介(写在人物志右页)。简介是占位——照游戏里现成的称呼写的身份,正式的句子等用户定。 */
  var PEOPLE_BIO={
    luigi:{full:'路易吉·卡鲁索', line:'三三七次列车制动员。'},
    giu:{full:'朱塞佩·卡罗洛', line:'三三七次列车检票员。'},
    nota:{full:'埃马努埃莱·诺塔巴尔托洛', line:'侯爵，前巴勒莫市长，西西里银行前总经理。'},
    leopoldo:{full:'莱奥波多·诺塔巴尔托洛', line:'侯爵之子，海军中尉。'},
    fontana:{full:'比亚吉奥·丰塔纳', line:'维拉巴特帮首领。'},
    palizzolo:{full:'拉斐莱·帕里佐罗', line:'国会议员，西西里银行理事。'},
    filipello:{full:'马泰奥·菲利佩洛', line:'维拉巴特帮关联者。'}
  };
  /* 人物志里另收的几个人:格架上没有他们名下的文书,右页空着。称呼和简介都是占位,等用户定。 */
  /* at=他在哪一卷露面:{no:宗,after:该宗第几卷(从 0 数)封缄之后};露面之前是剪影、名字写「？」。莱昂从头就在。
     书记员在宗一卷一读毕的对谈里自报姓名;庭长在宗一卷三读毕的对谈里。
     迪·普莱西、马尔凯萨诺(用户 2026-12-21:「迪·普莱西改成报完名字再翻开，马尔凯萨诺出场前不放签」):台词行上的 reveal 一到就翻开(记在明牌那张表里);
     at 只作旧存档的兜底。noTab=露面之前连签都不放。 */
  var ALBUM_EXTRA={
    leon:{name:'莱昂', tab:'莱昂', line:'法官。'},
    clerk:{name:'温琴佐·比安奇', tab:'书记员', line:'庭长派来的书记员。', at:{no:'一',after:0}},
    presid:{name:'庭长', tab:'庭长', line:'', at:{no:'一',after:2}},
    marchesano:{name:'马尔凯萨诺', tab:'马尔凯萨诺', line:'诺塔家属的代理律师。', at:{no:'五',after:4}, noTab:true},
    officer:{name:'迪·普莱西', tab:'迪·普莱西', line:'看守这间屋子的警官。', at:{no:'三',after:0}}
  };
  var ALBUM_HEAD=['leon','clerk','presid'], ALBUM_TAIL=['marchesano','officer'];
  var ALBUM_RIGHT=['fontana','palizzolo','filipello','marchesano','officer'];   // 这几个人的纸签粘在右页上沿,其余在左页
  function albumReached(at){ if(!at) return true; var i=CN.indexOf(at.no); if(i<0) return true;
    if(readArchiveSet(at.no).has(at.after)) return true;
    for(var j=i+1;j<CN.length;j++){ if(readArchiveSet(CN[j]).size) return true; } return false; }
  function albumHidden(id){ var x=ALBUM_EXTRA[id]; return !!x && revealedSet().indexOf(id)<0 && !albumReached(x.at); }
  function ainfo(id){ var x=ALBUM_EXTRA[id]; if(!x) return pget(id); var h=albumHidden(id); return {name:x.name,c:h?HIDDEN:'#8f8a80',hidden:h}; }
  var _abPage=0;
  function showPeople(startId){
    if(!MX) MX=buildMatrix();
    var by={}; Object.keys(MX).forEach(function(k){ MX[k].forEach(function(en){ if(en.kind==='face'&&en.person){ (by[en.person]=by[en.person]||[]).push({en:en,key:k}); } }); });
    var yr=function(a){ var y=String(a.key).split('|')[1]; return y==='trial'?9999:+y.slice(1); };
    /* 一个对开=左右两页。每人第一个对开:左页相片+手写的全名和一句简介,右页名下文书(最多 12 份);
       再多就续到下一个对开,左右各 12 份。只收格架上已经有文书的人。 */
    var R1=12, RN=12, spreads=[], ids=[];
    ALBUM_HEAD.concat(Object.keys(PEOPLE),ALBUM_TAIL).forEach(function(id){ var ds=by[id];
      if(ALBUM_EXTRA[id]){ if(ALBUM_EXTRA[id].noTab && albumHidden(id)) return; ids.push(id); spreads.push({id:id, first:true, right:[], total:0}); return; }
      if(!ds) return; ids.push(id);
      ds.sort(function(a,b){ return yr(a)-yr(b)||a.en.ci-b.en.ci||a.en.vi-b.en.vi||a.en.di-b.en.di; });
      spreads.push({id:id, first:true, right:ds.slice(0,R1), total:ds.length});
      for(var i=R1;i<ds.length;i+=RN*2) spreads.push({id:id, first:false, left:ds.slice(i,i+RN), right:ds.slice(i+RN,i+RN*2), total:ds.length});
    });
    var dv=els.dv; dv.classList.add('eb-album');
    var sc=Math.min(1, window.innerWidth*.94/1040, window.innerHeight*.9/660); dv.style.transform=sc<1?('scale('+sc.toFixed(4)+')'):'';
    if(!spreads.length){ dv.innerHTML='<div class="ab-cover"></div><div class="ab-pg ab-l"></div><div class="ab-pg ab-r"></div>'; els.modal.classList.add('show'); return; }
    if(startId){ for(var q=0;q<spreads.length;q++){ if(spreads[q].id===startId){ _abPage=q; break; } } }
    if(_abPage>=spreads.length) _abPage=0;
    var line=function(a){ var k=String(a.key).split('|'), th=null; THREADS.forEach(function(t){ if(t.k===k[0]) th=t; });
      return '<p class="ab-ln" data-h="'+esc(a.en.head).replace(/"/g,'&quot;')+'"><span>'+esc(String(a.en.head).replace(/^【[^】]*】/,''))+'</span><em>'+(k[1]==='trial'?'审理期':k[1].slice(1))+'　'+esc(th?th.name:'')+'</em></p>'; };
    function draw(){
      var sp=spreads[_abPage], id=sp.id, info=ainfo(id), bio=PEOPLE_BIO[id]||ALBUM_EXTRA[id]||{}, nm=info.hidden?'？':(bio.full||info.name);
      var L = sp.first
        ? '<div class="ab-pg ab-l"><div class="ab-ph'+(info.hidden?'':' p-'+id)+'">'+(info.hidden?portrait(info.c):'<img class="p-'+id+'" src="assets/people/'+id+'.jpg" alt="">')+'</div><p class="ab-nm">'+esc(nm)+'</p>'+(info.hidden||!bio.line?'':'<p class="ab-in">'+esc(bio.line)+'</p>')+'</div>'
        : '<div class="ab-pg ab-l ab-more" style="--pc:'+info.c+'">'+sp.left.map(line).join('')+'</div>';
      var tabOf=function(x){ var pi=ainfo(x); return '<i class="ab-tab'+(x===id?' on':'')+'" data-p="'+x+'">'+(pi.hidden?'？':esc(ALBUM_EXTRA[x]?ALBUM_EXTRA[x].tab:String(pi.name).split('·')[0]))+'</i>'; };
      var onR=function(x){ return ALBUM_RIGHT.indexOf(x)>=0; };
      dv.innerHTML='<div class="ab-cover"></div>'+
        '<div class="ab-tabs l">'+ids.filter(function(x){ return !onR(x); }).map(tabOf).join('')+'</div>'+
        '<div class="ab-tabs r">'+ids.filter(onR).map(tabOf).join('')+'</div>'+L+
        '<div class="ab-pg ab-r" style="--pc:'+info.c+'">'+(sp.first&&sp.total?'<p class="ab-hd"><span>名下文书</span><span>'+sp.total+' 份</span></p>':'')+sp.right.map(line).join('')+'</div>'+
        '<i class="ab-turn p'+(_abPage>0?'':' off')+'"></i><i class="ab-turn n'+(_abPage<spreads.length-1?'':' off')+'"></i>';
      var go=function(n){ return function(e){ e.stopPropagation(); _abPage=n; draw(); }; };
      dv.querySelector('.ab-turn.p').onclick=go(_abPage-1); dv.querySelector('.ab-turn.n').onclick=go(_abPage+1);
      Array.prototype.forEach.call(dv.querySelectorAll('.ab-tab'),function(t){ t.onclick=function(e){ e.stopPropagation(); for(var i=0;i<spreads.length;i++){ if(spreads[i].id===t.dataset.p){ _abPage=i; break; } } draw(); }; });
      /* 点一份文书=翻开它(和在格架上点那一册一样;举证时翻开的那页上有「出示」) */
      Array.prototype.forEach.call(dv.querySelectorAll('.ab-ln'),function(pp){ pp.onclick=function(e){ e.stopPropagation(); var h=pp.dataset.h, chip=null;
        Array.prototype.forEach.call(els.mx.querySelectorAll('.eb-chip'),function(c){ if(!chip&&c._heads&&c._heads.indexOf(h)>=0&&!c._loose) chip=c; });
        if(!chip) return; chip.click();
        var bare=h.replace(/^【[^】]*】/,''); Array.prototype.forEach.call(els.dv.querySelectorAll('.eb-dvtab'),function(t){ var tx=(t.textContent||'').trim(); if(!t.classList.contains('on') && (tx===h||tx===bare)) t.click(); }); }; });
    }
    draw(); els.modal.classList.add('show');
  }
  /* 地图(canon G94、G95;用户 2026-12-24:「将地图作为一种查看文书的手段」「悬浮在地图里该处地点时 玩家就能看到此处发生的事件 点击可看文章全文」
     「地图是独立于人物志的东西，它摆在实体事件簿中人物志的旁边」)。文书不分归不归档:只要读到了那一卷,那一卷里出在这处的事就挂上。
     线人回信的附件要等那一卷封了、或那封回信已经送到才算读到。数据在 scripts/eb-map.js。 */
  var _mapPage='r';
  function mapSeen(m){
    var cur=w.MP_ACTIVE_CASE||1; if(m[0]<cur) return true; if(m[0]>cur) return false;
    var cv=currentVol(); if(m[2]) return m[1]<=cv;
    if(m[1]<cv) return true;
    try{ if(readArchiveSet(CN[m[0]-1]).has(m[1])) return true; }catch(e){}
    var bare=String(m[3]).replace(/^【[^】]*】/,''); return deliveredDocs().some(function(d){ return String(d.head).replace(/^【[^】]*】/,'')===bare; });
  }
  function mapDoc(m){
    var c=w.MP_CASES&&w.MP_CASES[m[0]], v=c&&c.volumes&&c.volumes[m[1]], tx='', head=m[3]; if(!v) return {head:head,text:''};
    try{
      if(m[2]){ var d=null; (v.docs||[]).forEach(function(x){ if(!d&&x.id===m[2]&&!x.again) d=x; }); if(d){ tx=flat(d); head=S(d.title&&d.title.zh)||head; } }
      else ((v.ask&&v.ask.attaches)||[]).forEach(function(t){ if(!tx&&S(t.head).replace(/<[^>]+>/g,'')===m[3]) tx=String(t.text||'').replace(/<[^>]+>/g,''); });
    }catch(e){}
    return {head:head,text:tx};
  }
  function showMap(){
    var D=w.MP_EBMAP; if(!D) return; albumOff();
    var dv=els.dv, NS='http://www.w3.org/2000/svg'; dv.classList.add('eb-mapv');
    var sc=Math.min(1, window.innerWidth*.94/1120, window.innerHeight*.92/830); dv.style.transform=sc<1?('scale('+sc.toFixed(4)+')'):'';
    var ms=function(p){ return (p.m||[]).filter(mapSeen); };
    var cur=w.MP_ACTIVE_CASE||1, cv=currentVol();
    var shown=function(p){ return p.k==='real'||ms(p).length>0||(p.vis&&(p.vis[0]<cur||(p.vis[0]===cur&&p.vis[1]<=cv))); };
    var E=function(par,tag,at,txt){ var e=document.createElementNS(NS,tag); for(var k in at) e.setAttribute(k,at[k]); if(txt!=null) e.textContent=txt; par.appendChild(e); return e; };
    var dd=function(pts){ return 'M'+pts.map(function(q){ return q[0]+' '+q[1]; }).join('L'); };
    function icon(g,ic,x,y){
      if(ic==='st') E(g,'circle',{class:'ic fill',cx:x,cy:y,r:4});
      else if(ic==='town') E(g,'circle',{class:'ic',cx:x,cy:y,r:4.6});
      else if(ic==='house') E(g,'rect',{class:'ic',x:x-4.5,y:y-4.5,width:9,height:9});
      else if(ic==='church'){ E(g,'rect',{class:'ic',x:x-4.5,y:y-4,width:9,height:8}); E(g,'path',{class:'ic',d:'M'+x+' '+(y-4)+'v-8M'+(x-3)+' '+(y-9)+'h6'}); }
      else if(ic==='gar') E(g,'path',{class:'ic gar',d:'M'+x+' '+(y-5)+'l5 5l-5 5l-5-5z'});
      else if(ic==='bridge') E(g,'path',{class:'ic',d:'M'+(x-8)+' '+(y+4)+'q8-13 16 0M'+(x-8)+' '+(y+4)+'v4M'+(x+8)+' '+(y+4)+'v4',style:'fill:none;stroke-width:1.9'});
      else if(ic==='tun') E(g,'path',{class:'ic fill',d:'M'+(x-5)+' '+(y+4)+'v-5q5-8 10 0v5z'});
      else if(ic==='mark') E(g,'path',{class:'ic',d:'M'+(x-4)+' '+(y-4)+'l8 8M'+(x+4)+' '+(y-4)+'l-8 8',style:'stroke:#7a3022;stroke-width:1.9'});
      else if(ic==='alley') E(g,'circle',{class:'ic fill',cx:x,cy:y,r:2.4});
    }
    var popT=null, popId=null, pop=null, svgEl=null;
    function hidePop(now){ clearTimeout(popT); var f=function(){ popId=null; if(pop) pop.style.display='none'; Array.prototype.forEach.call(dv.querySelectorAll('.pl.hot'),function(n){ n.classList.remove('hot'); }); }; if(now) f(); else popT=setTimeout(f,260); }
    function showPop(p,g){ clearTimeout(popT); if(popId===p.id) return; hidePop(true); popId=p.id; g.classList.add('hot');
      var M=ms(p);
      pop.innerHTML='<h3>'+esc(p.n)+'<small>'+M.length+' 件事</small></h3>'+M.map(function(x,k){ return '<div class="mp-it" data-k="'+k+'">'+esc(x[4])+'<i>宗'+CN[x[0]-1]+'卷'+CN[x[1]]+'《'+esc(String(x[3]).replace(/^【[^】]*】/,''))+'》</i></div>'; }).join('');
      pop.style.display='block'; pop.scrollTop=0;
      /* 位置按纸面自己的坐标算,不量屏幕(量屏幕在刚摊开时会偏):点在图上的位置→纸面,弹框放右边,放不下放左边,上下左右都收在纸里 */
      var pgH=+svgEl.getAttribute('viewBox').split(' ')[3], bw=dv.offsetWidth-88, bh=dv.offsetHeight-74, k=Math.min(bw/D.W,bh/pgH), ox=44+(bw-D.W*k)/2, oy=60+(bh-pgH*k)/2;
      var bb=g.querySelector('.hit').getBBox(), L=ox+bb.x*k, R=ox+(bb.x+bb.width)*k, T=oy+bb.y*k, PW=pop.offsetWidth, PH=pop.offsetHeight;
      var x=R+10; if(x+PW>dv.offsetWidth-44) x=L-PW-10; x=Math.max(44,Math.min(x,dv.offsetWidth-44-PW));
      var y=Math.max(56,Math.min(T-20,dv.offsetHeight-10-PH));
      pop.style.left=x+'px'; pop.style.top=y+'px';
      pop.onclick=function(e){ e.stopPropagation(); var t=e.target.closest&&e.target.closest('.mp-it'); if(t) openDoc(p,+t.dataset.k); };
    }
    /* 点一件事=看那份文书的全文;同一处别的文书排成页签,左上角回地图。这里只是看,不带「出示」(弃置的也在里头,弃置件不作凭据)。 */
    function openDoc(p,k){
      var M=ms(p), list=[], at=0; M.forEach(function(x,i){ var j=-1; list.forEach(function(y,q){ if(y[0]===x[0]&&y[1]===x[1]&&y[3]===x[3]) j=q; }); if(j<0){ list.push(x); j=list.length-1; } if(i===k) at=j; });
      albumOff();
      (function paint(){ var d=mapDoc(list[at]);
        dv.innerHTML='<div class="eb-dvh"><span class="eb-mapback">◂ 地图</span><div class="eb-dvname">'+esc(String(d.head).replace(/^【[^】]*】/,''))+'</div></div>'+
          (list.length>1?'<div class="eb-dvtabs">'+list.map(function(y,i){ return '<span class="eb-dvtab '+(i===at?'on':'')+'" data-d="'+i+'">'+esc(String(y[3]).replace(/^【[^】]*】/,''))+'</span>'; }).join('')+'</div>':'')+
          '<div class="eb-dvb">'+((w.MP_EXHIBIT&&w.MP_EXHIBIT.forHead)?w.MP_EXHIBIT.forHead(d.head):'')+rich(d.text)+'</div>';
        dv.querySelector('.eb-mapback').onclick=function(e){ e.stopPropagation(); showMap(); };
        Array.prototype.forEach.call(dv.querySelectorAll('.eb-dvtab'),function(t){ t.onclick=function(e){ e.stopPropagation(); at=+t.dataset.d; paint(); }; });
      })();
    }
    function draw(){
      var pg=null; D.pages.forEach(function(q){ if(q.id===_mapPage) pg=q; }); if(!pg){ pg=D.pages[0]; _mapPage=pg.id; }
      dv.innerHTML='<i class="mp-roll l"></i><i class="mp-roll r"></i><div class="mp-sheet"></div><div class="mp-tabs">'+D.pages.map(function(q){ var n=D.PL.filter(function(x){ return x.pg===q.id&&ms(x).length; }).length;
        return '<span class="mp-tab'+(q.id===pg.id?' on':'')+'" data-p="'+q.id+'">'+esc(q.name)+(n?'<small>'+n+' 处</small>':'')+'</span>'; }).join('')+'</div><div class="mp-pop"></div>';
      pop=dv.querySelector('.mp-pop'); pop.onmouseenter=function(){ clearTimeout(popT); }; pop.onmouseleave=function(){ hidePop(); };
      Array.prototype.forEach.call(dv.querySelectorAll('.mp-tab'),function(t){ t.onclick=function(e){ e.stopPropagation(); _mapPage=t.dataset.p; draw(); }; });
      var svg=document.createElementNS(NS,'svg'); svg.setAttribute('viewBox','0 0 '+D.W+' '+pg.H); svgEl=svg; dv.insertBefore(svg,pop);
      pg.g.forEach(function(x){ E(svg,'path',{class:x[0],d:x[1]}); }); (pg.sea||[]).forEach(function(q){ E(svg,'text',{class:'sea',x:q[0],y:q[1]},q[2]); });
      if(pg.km){ var bw=(+pg.scale)*pg.km, bg=E(svg,'g',{class:'bar'}); E(bg,'path',{d:'M20 '+(pg.H-16)+'h'+bw+'M20 '+(pg.H-16)+'v-5M'+(20+bw)+' '+(pg.H-16)+'v-5'}); E(bg,'text',{x:26+bw,y:pg.H-12},pg.km+' 公里'); }
      else E(E(svg,'g',{class:'bar'}),'text',{x:16,y:pg.H-12},pg.scale);
      D.PL.filter(function(p){ return p.pg===pg.id&&shown(p); }).forEach(function(p){
        var xy=p.p, n=ms(p).length, g=E(svg,'g',{class:'pl'+(n?' has':'')});
        (p.alleys||[]).slice(0,1).forEach(function(a){ E(g,'path',{class:'alley',d:dd(a)}); });
        (p.extra||[]).forEach(function(a){ E(g,'path',{class:a[0],d:dd(a[1])}); });
        if(p.route) E(g,'path',{class:'route',d:'M'+p.route[0][0]+' '+p.route[0][1]+'Q'+p.route[1][0]+' '+p.route[1][1]+' '+p.route[2][0]+' '+p.route[2][1]});
        else icon(g,p.ic,xy[0],xy[1]);
        E(g,'circle',{class:'ring',cx:xy[0],cy:xy[1],r:14});
        var t=E(g,'text',{class:'lab'+(p.dim&&!n?' dim':''),x:xy[0]+p.la[0],y:xy[1]+p.la[1]},p.n);
        if(n){ var c=E(g,'g',{class:'cnt'}); E(c,'circle',{cx:xy[0]+8,cy:xy[1]-8,r:6}); E(c,'text',{x:xy[0]+8,y:xy[1]-5},n);
          var bb=t.getBBox(), x0=Math.min(xy[0]-14,bb.x-2), y0=Math.min(xy[1]-14,bb.y-2), x1=Math.max(xy[0]+14,bb.x+bb.width+2), y1=Math.max(xy[1]+14,bb.y+bb.height+2);
          E(g,'rect',{class:'hit',x:x0,y:y0,width:x1-x0,height:y1-y0,fill:'transparent'});
          g.addEventListener('mouseenter',function(){ showPop(p,g); }); g.addEventListener('mouseleave',function(){ hidePop(); });
          g.addEventListener('click',function(e){ e.stopPropagation(); showPop(p,g); }); }   // 点一处和悬停一样,先出这里的事;只有一件也不直接翻开(两种地方一个规矩)
      });
    }
    draw(); els.modal.classList.add('show');
  }
  function closeAlbum(){ els.modal.classList.remove('show'); }
  /* 弹窗换回文书/目录时,把相册那套尺寸收掉 */
  function albumOff(){ if(els.dv){ els.dv.classList.remove('eb-album'); els.dv.classList.remove('eb-mapv'); els.dv.style.transform=''; } }
  function showIndex(){
    albumOff();
    if(!MX) MX=buildMatrix();
    var all=[]; Object.keys(MX).forEach(function(k){ MX[k].forEach(function(en){ all.push({en:en,key:k}); }); });
    var HEAD='<p class="eb-idxh"><i></i><span>文书</span><em>年份</em><b>主题</b></p>';
    var html=''; getCases().forEach(function(c,ci){
      var mine=all.filter(function(a){ return a.en.no===c.no; }); if(!mine.length) return;
      html+='<h3>第'+c.no+'宗'+(c.name?'　'+esc(c.name):'')+'</h3>';
      (c.vols||[]).forEach(function(v,vi){
        var ds=mine.filter(function(a){ return a.en.delivered ? String(a.en.vno||'').replace(/^.*?卷([一二三四五]).*$/,'$1')===v.no : a.en.vi===vi; }); if(!ds.length) return;
        ds.forEach(function(a){ a.used=1; }); ds.sort(function(a,b){ return a.en.vi-b.en.vi||a.en.di-b.en.di; });
        html+='<h4>卷'+v.no+(v.name?'　'+esc(v.name):'')+'</h4>'+HEAD+ds.map(line).join('');
      });
      var rest=mine.filter(function(a){ return !a.used; }); if(rest.length) html+='<h4>另附</h4>'+HEAD+rest.map(line).join('');
    });
    /* 年份＝格架上的行,主题＝格架上的列(canon G69,原先写的是 L列R行)。没归类的那一份年份留一横,主题写「未归类」。 */
    function cellOf2(a){
      var q=String(a.key||'').split('|'), th=null;
      if(a.en.loose){ var ly=a.en.fy||q[1]||''; return {y: /^y\d+$/.test(ly) ? ly.slice(1) : (ly==='trial' ? '审理期' : '—'), name:'未归类', c:null}; }
      THREADS.forEach(function(t){ if(t.k===q[0]) th=t; });
      var y=q[1]||'';
      return { y: /^y\d+$/.test(y) ? y.slice(1) : (y==='trial' ? '审理期' : '—'), name: th?th.name:'—', c: th?th.c:null };
    }
    function line(a,i){
      var c=cellOf2(a), nm=String(a.en.head).replace(/^【[^】]*】/,'');   // 目录里不写【信件】【车票】这类前缀:各宗写法不一,排成表反而花
      return '<p><i>'+(i<9?'0':'')+(i+1)+'</i><span>'+esc(nm)+'</span><em'+(a.en.loose?' class="lo"':'')+'>'+c.y+'</em>'+
        '<b'+(c.c?' style="--tc:'+c.c+'"':' class="lo"')+'>'+esc(c.name)+'</b></p>';
    }
    els.dv.innerHTML='<div class="eb-dvh"><div class="eb-dvname">文书目录</div></div><div class="eb-dvb eb-idxb">'+(html||'<div class="eb-empty-note">还没有文书入簿。</div>')+'</div>';
    els.modal.classList.add('show');
  }
  function render(){
    if(!MX) MX=buildMatrix();
    renderFaces();
    _freshIdx=0;   // 本次渲染的揭示错峰计数
    /* 本卷新件格高亮:从本卷揭示起、持续到进入下一卷之前(本卷内关掉再打开也在);进了下一卷(当前卷前进)即自动不显。 */
    var _curCase = CN[(w.MP_ACTIVE_CASE||1)-1], _curVol = currentVol();
    var _lastRev = (presentMode || !_revealSession || _revealSession.no!==_curCase || _revealSession.vol!==_curVol) ? null : _revealSession;
    var g=els.mx;
    var rows=yearRows();
    if(!rows.length){ g.style.gridTemplateColumns='1fr'; g.innerHTML='<div class="eb-empty-note">暂无可收录的文书。</div>'; return; }
    /* #5 定高增列·避免剧透:只显示「已有揭示内容」的大类列;空列(未到的案情主题,如档案室命案/审判·终审)先不长出,
       待对应内容出现才长出该列(新列 eb-col-grow 淡入)。年份行(高度)仍是固定全貌骨架,不受影响。 */
    var activeThreads=THREADS.filter(function(th){ return rows.some(function(row){ return (MX[th.k+'|'+row.k]||[]).length; }); });
    if(!activeThreads.length && !(_wallHost && _wallBox)){ g.style.gridTemplateColumns='1fr'; g.innerHTML='<div class="eb-empty-note">暂无可收录的文书。</div>'; return; }   // 墙上那只格架一开始就在(空的):还没有文书也照样画出来(用户 2026-12-11)
    var cols=[{t:'rail'}].concat(activeThreads.map(function(th){return {t:'th',th:th};}));
    g.style.gridTemplateColumns=_mini ? ('42px repeat('+activeThreads.length+',minmax(0,1fr))') : ('60px repeat('+activeThreads.length+',1fr)');
    g.classList.toggle('eb-dense', _mini && activeThreads.length>=6);
    if(_wallHost && _wallBox && rows.length>9){   // 格架最多 9 层:再多就先收掉空着的年份
      var used=rows.filter(function(r){ return activeThreads.some(function(th){ return (MX[th.k+'|'+r.k]||[]).length; }); });
      if(used.length<=9) rows=used;
    }
    var casel = !!_wallHost && !!_wallBox && activeThreads.length<=8 && rows.length<=9;
    var cN = Math.max(7, rows.length), cabH = 850 + 104*(cN-7);   // 格架图:7 层原图,8/9 层是多接了一两层的图(casellario_8/9.png);cabH=柜体在图上的高
    if(_wallBox){ _wallBox.classList.toggle('casel',casel); var bd=_wallHost&&_wallHost.parentNode; if(bd){ bd.classList.toggle('casel',casel); bd.classList.toggle('casel8',casel&&cN===8); bd.classList.toggle('casel9',casel&&cN===9); bd.style.backgroundSize = casel ? ('103.72% '+((91+cabH)/cabH*100).toFixed(2)+'%') : ''; bd.style.setProperty('--casel-bgh', ((91+cabH)/cabH*100).toFixed(2)+'%'); } }
    var split = casel && !!_wallHost.parentNode && _wallHost.parentNode.classList.contains('eb-split');   // 气送柜夹在格架中间(canon G45):左 6 列 | 气送柜 | 右 2 列(档案室命案、审判·终审固定在右)
    if(_wallBox) _wallBox.classList.toggle('casel-split', split);
    g.style.gridTemplateRows = casel ? ((55/(cabH-75)*100).toFixed(2)+'% repeat('+cN+',minmax(0,1fr))') : '';
    g.style.top = casel ? ((45/cabH*100).toFixed(2)+'%') : ''; g.style.bottom = casel ? ((30/cabH*100).toFixed(2)+'%') : '';
    if(_wallBox) _wallBox.style.setProperty('--casel-top', (45/cabH*100).toFixed(2)+'%');
    if(_wallBox) _wallBox.classList.toggle('casel-tight', casel && cN>7);
    if(casel) g.style.gridTemplateColumns = split ? '6.062% repeat(6,9.524%) 11.671% repeat(2,12.234%) .659%' : '7.37% repeat(8,minmax(0,1fr))';
    g.innerHTML=''; chaseBuild(split, cN, cabH);
    cols.forEach(function(col,cix){
      var isNewCol = col.t!=='rail' && !_lastCols.has(col.th.k);   // 上次没有、这次才出现的列→长出动画
      var node=col.t==='rail'?el('<div class="eb-corner">年表</div>'):el('<div class="eb-th'+(isNewCol?' eb-col-grow':'')+'" style="background:'+col.th.c+';--tc:'+col.th.c+'">'+esc(col.th.name)+'</div>');
      if(cix===0)node.classList.add('eb-first'); g.appendChild(node);
    });
    _lastCols=new Set(activeThreads.map(function(th){return th.k;}));
    rows.forEach(function(row){
      cols.forEach(function(col,cix){
        var node;
        if(col.t==='rail'){ node=el('<div class="eb-rail"><b>'+row.lab+'</b>'+(row.sub?'<span>'+esc(row.sub)+'</span>':'')+'</div>'); }
        else{
          var key=col.th.k+'|'+row.k, entries=MX[key]||[];
          var dimd=false;   // #16 质证不再按 focus 弱化/灰显任何格——全部保持全亮,不提示正确答案范围(玩家自行判断该举哪份)
          var cellFresh=_lastRev && entries.some(function(en){ return !!en.loose===!!_lastRev.loose && en.no===_lastRev.no && gameplayVol(en.no,en.vi)===_lastRev.vol; });   // 接收了最近一卷新件的格→整格高亮
          node=el('<div class="eb-cell '+(entries.length?'':'empty')+' '+(dimd?'eb-dim':'')+(cellFresh?' eb-cell-fresh':'')+(casel&&col.th.k!=='loose'?' eb-cell-sp':'')+'" data-cell="'+key+'"></div>');
          var groups=[], byP={}, byB={};
          entries.forEach(function(en){
            if(_personFilter && !(en.kind==='face' && en.person===_personFilter)) return;   // 人物筛选:只留选中人物的头像件,隐去其余(他人头像/散件/合订)
            if(en.kind==='face'){ if(!byP[en.person]){byP[en.person]={face:1,person:en.person,docs:[]};groups.push(byP[en.person]);} byP[en.person].docs.push(en); }
            else { var b=en.loose?('散'+en.no):bundleOf(en.no,en.head);
              if(b){ if(!byB[b]){byB[b]={face:0,bundle:b,docs:[]};groups.push(byB[b]);} byB[b].docs.push(en); }
              else groups.push({face:0,docs:[en]}); }
          });
          groups.forEach(function(gp){ if(!gp.bundle||!MERGE_BUNDLE[gp.bundle]||gp.docs.length<2) return;
            var ds=gp.docs.slice().sort(function(a,b){return a.vi-b.vi||a.di-b.di;});
            gp.docs=[Object.assign({},ds[0],{ text: ds.map(function(d,i){ return (i?d.head+'\n':'')+d.text; }).join('\n\n') })]; });
          var yr=function(e){return e.fy==='trial'?9999:+e.fy.slice(1);};
          groups.forEach(function(gp){ if(gp.face)gp.docs.sort(function(a,b){return yr(a)-yr(b)||a.ci-b.ci||a.vi-b.vi||a.di-b.di;}); });
          /* 逐卷揭示:标记本卷新文书为「新」(未读·A)。新件直接并入所属头像/合订(不拆成同人第二枚),
             全新的组整组长出(eb-grow);已有头像新增一份→脉冲(eb-pulse)+留「新」点,直到玩家点开。 */
          var isFresh=function(d){ return _reveal && !d.loose && d.no===_reveal.no && gameplayVol(d.no,d.vi)===_reveal.vol; };
          if(_reveal){ entries.forEach(function(en){ if(isFresh(en)) _newHeads.add(en.head); }); }
          /* 整格的「分组」列表:每个人头一组、每份散件/合订一组——弹窗表头照此并排,点标识即进对应分组。 */
          if(groups.length>3) node.classList.add('eb-many'); else if(groups.length===3) node.classList.add('eb-mid');   // 格架:一格里捆数多就缩小些,不顶到上一层
          var cellGroups=groups.map(function(gp){
            return { person: gp.face?gp.person:null, label: gp.bundle?(BUNDLE_NAME[gp.bundle]||'合订文件'):null, bundle: gp.bundle||null, docs: gp.docs };
          });
          groups.forEach(function(gp, gi){   // 全摊开:不再按 CAP 截断,格子里每份文书都显示
            var cnt=gp.docs.length;
            /* 揭示态:本卷(刚封缄的卷)新文书。全新分组→长出来(eb-grow);已有分组新增一份→脉冲(eb-pulse)。 */
            var freshN=0; if(_reveal) gp.docs.forEach(function(d){ if(!!d.loose===!!_reveal.loose && d.no===_reveal.no && gameplayVol(d.no,d.vi)===_reveal.vol) freshN++; });
            var revCls='', revStyle='';
            if(freshN){ revCls=(freshN===cnt)?' eb-grow':' eb-pulse'; revStyle=' style="animation-delay:'+(450+_freshIdx*140)+'ms"'; _freshIdx++; }
            var hasNew=gp.docs.some(function(d){return _newHeads.has(d.head);});   // A:含未读新件→留「新」点,直到点开
            var face, title, isFile;
            if(gp.face){ var info=pget(gp.person), hidden=info&&info.hidden; face=portrait(info.c);
              var nm=hidden?'？ 未明牌':info.name, one=gp.docs[0];
              title=nm+(cnt>1?('　·　'+cnt+' 份相关文书'):('　·　'+one.head+(one.cell?('（'+one.cell+'）'):''))); isFile=false; }
            else if(gp.bundle){ face=docIcon(); title=(BUNDLE_NAME[gp.bundle]||'合订文件')+(MAP_BUNDLE[gp.bundle]?'':'　·　'+cnt+' 页'); isFile=true; }
            else { face=docIcon(); var o1=gp.docs[0]; title=o1.head+(o1.cell?('　·　'+o1.cell):''); isFile=true; }
            var isMapB=!!(gp.bundle&&MAP_BUNDLE[gp.bundle]);   // 一整张地图:只算一件,不标页数
            /* 格架上归了类的文书立着放、书脊朝外(占位,用户 2026-12-21):厚薄看份数,高矮和布面颜色按标题错开;
               签条的颜色=名下那个人(没明牌是灰的),没有主体人的是白签。没归类的仍是躺着的一摞纸。 */
            var spine = casel && !gp.docs[0].loose, spCls='';
            if(spine){ var hs=0, h0=String(gp.docs[0].head); for(var hi=0;hi<h0.length;hi++) hs=(hs*31+h0.charCodeAt(hi))>>>0;
              var SPC=['#5a4630','#3f5a48','#34405e','#6a3a34','#4a3a52','#6b5a3a'];
              spCls=' eb-sp'; revStyle=' style="'+(freshN?'animation-delay:'+(450+(_freshIdx-1)*140)+'ms;':'')+'--sw:'+(isMapB?26:cnt>=4?30:cnt>=2?22:15)+'px;--sh:'+(64+hs%5*4)+'px;--sc:'+SPC[hs%SPC.length]+';--lc:'+(gp.face?pget(gp.person).c:'#efe6cf')+'"'; }
            var chip=el('<div class="eb-chip eb-b'+(isMapB?1:cnt>=4?3:cnt>=2?2:1)+' '+(isFile?'file':'')+(isMapB?' eb-mapchip':'')+spCls+revCls+(hasNew?' eb-hasnew':'')+'"'+revStyle+' title="'+esc(title)+'">'+face+(cnt>1&&!isMapB?'<span class="eb-cnt">'+cnt+'</span>':'')+(hasNew?'<span class="eb-new-dot"></span>':'')+'</div>');
            chip._heads=gp.docs.map(function(d){return d.head;}); chip._loose=!!gp.docs[0].loose;
            if(_collect && collectNeed(chip).length) chip.classList.add('eb-want');   // 几格戏取材:用得上的文书亮着   // 这枚标识名下的文书(上墙模式:文书飞进簿子时按它找落点)
            chip.onclick=(function(g,ch){return function(e){e.stopPropagation();
              if(_collect){ var need=collectNeed(ch); if(need.length){ need.forEach(function(t){ _collect.got.push(t); }); ch.classList.remove('eb-want'); ch.classList.add('eb-took'); if(_collect.onPick) _collect.onPick(need, ch); } return; }   // 取材时点方块=抄一张摘抄条,不翻开
              _lastChip=ch;showDocs(cellGroups, g, key);};})(gi,chip);
            node.appendChild(chip);
          });
        }
        if(cix===0)node.classList.add('eb-first'); g.appendChild(node);
      });
    });
    if(_lastCellKey){ var oc=g.querySelector('.eb-cell[data-cell="'+_lastCellKey+'"]'); if(oc) oc.classList.add('eb-open'); }   // 重绘后保留"看过"高亮
    if(casel){ var nC=cols.length, lf=1, cpos=cols.map(function(col){ if(col.t==='rail') return 1; if(split && col.th.k==='archive') return 9; if(split && col.th.k==='loose') return 10; return ++lf; });
      Array.prototype.forEach.call(g.children,function(ch,i){ ch.style.gridColumn=cpos[i%nC]; ch.style.gridRow=(Math.floor(i/nC)+1);
        var r0=Math.floor(i/nC), L=cpos[i%nC]-(split&&cpos[i%nC]>8?2:1), ci0=i%nC;                      // 格架边上的号:上沿刻列号,左沿刻行号
        if(r0===0&&ci0>0) ch.insertAdjacentHTML('afterbegin','<i class="eb-no">L'+L+'</i>'); else if(ci0===0&&r0>0) ch.insertAdjacentHTML('beforeend','<i class="eb-no">R'+r0+'</i>'); });
      for(var gc=2;gc<=(split?10:9);gc++){ if(cpos.indexOf(gc)>=0||(split&&gc===8)) continue; var e0=el('<i class="eb-no eb-no0">L'+(gc-(split&&gc>8?2:1))+'</i>'); e0.style.gridColumn=gc; e0.style.gridRow=1; g.appendChild(e0); } }   // 还没有题签的列也先刻着号   // 格架:每格钉到图上的格口
    wallFit();
  }

  /* ---------- 开合手势（顶部悬吊，与 DossierDock 同向） ---------- */
  var _mini=false;   /* 小面板：归档新桌面里事件簿挂在右栏（见样式 .eb-mini），由 setMini 切换 */
  var pendingClose=null, _openedAt=0, _lastCellKey=null, _reveal=null, _freshIdx=0, _newHeads=new Set(), _revealSession=null, _lastCols=new Set(), _personFilter=null;
  /* 上墙模式(归档新桌面):事件簿不再是从上沿落下的夹子,而是挂在墙上的一块板——年表和筛选条挪进引擎给的那块板(host)里,
     玩家抬头就能看、能点;收尾时由引擎带着镜头抬头、文书飞进对应的格子。开合不走夹子(open 只重绘+记下续接,close 触发续接)。 */
  var _wallHost=null, _wallBox=null, _wallIn=null, _wallScale=1;
  function applyWall(){
    if(!els.mx) return;
    var wrap=els.mx.parentNode, scroll=els.root.querySelector('.eb-scroll'), hint=els.root.querySelector('.eb-hint');
    if(_wallHost){
      if(!_wallBox){ _wallBox=el('<div class="eb-wall"><div class="eb-wall-in"></div></div>'); _wallIn=_wallBox.firstChild; }
      if(_wallBox.parentNode!==_wallHost) _wallHost.appendChild(_wallBox);
      _wallIn.appendChild(els.faces); _wallIn.appendChild(wrap);
      els.dock.dataset.state='hidden';
    } else {
      scroll.insertBefore(els.faces,hint); scroll.insertBefore(wrap,hint);
      if(_wallBox&&_wallBox.parentNode) _wallBox.parentNode.removeChild(_wallBox);
    }
    rebuild();
  }
  /* 板子的高是定的:内容(行多、格里标识折行)超出时整体等比缩一点,保证不出滚动条(墙上滚轮是留给抬头/低头的)。 */
  /* 年表按 1288 宽排版(与夹子里同一套尺寸),再整体放大到板子的实际宽度——板子在墙上本来就做得大(镜头不用再推近放大,
     所以抬头/低头时浏览器不必把整个场景重画一遍)。静态的缩放,字是按放大后的尺寸画的,不糊。 */
  var WALL_W=1288, CASEL_W=1583, CASEL_SPLIT_W=1927;
  function wallFit(){
    if(!_wallHost||!_wallIn) return;
    if(_wallBox&&_wallBox.classList.contains('casel')){   // 格架:板子做大了(镜头拉远着看,2026-12-11),格子里的标识按 1583 宽的版面排、再整体放大到板子的实际宽度
      var cw=_wallHost.clientWidth, cs=cw>0 ? cw/(_wallBox.classList.contains('casel-split') ? CASEL_SPLIT_W : CASEL_W) : 1; if(cs<1.02) cs=1;
      _wallScale=cs; _wallIn.style.left='0px';
      if(cs===1){ _wallIn.style.transform='none'; _wallIn.style.width=''; _wallIn.style.height=''; }
      else { _wallIn.style.width=(100/cs).toFixed(3)+'%'; _wallIn.style.height=(100/cs).toFixed(3)+'%'; _wallIn.style.transform='scale('+cs.toFixed(4)+')'; }
      return; }
    _wallIn.style.width=''; _wallIn.style.height='';
    var W=_wallHost.clientWidth, H=_wallHost.clientHeight, h=_wallIn.offsetHeight;
    _wallScale = W>0 ? W/WALL_W : 1;
    if(H>0 && h*_wallScale>H) _wallScale=H/h;
    _wallIn.style.transform='scale('+_wallScale.toFixed(4)+')';
    _wallIn.style.left=Math.max(0,(W-WALL_W*_wallScale)/2).toFixed(1)+'px';
  }
  /* 某份文书在板上的那枚标识:返回 {el, x, y, size}(x,y=标识中心,相对 host 左上角,已计入缩放);没有就 null。 */
  function wallChip(head, loose){   // loose=只在「未归类」那一格里找;不给就先找归了类的,找不到再找它(同名的两张车票一张归档、一张没归)
    if(!_wallHost||!els.mx) return null;
    if(typeof head==='string' && loose==null) return wallChip(head,false) || wallChip(head,true);
    var chips=Array.prototype.filter.call(els.mx.querySelectorAll('.eb-chip'),function(x){ return loose==null || !!x._loose===!!loose; }), c=null;
    if(head && typeof head!=='string') c=head;   // 也可以直接给一枚标识元素,只问它的位置
    else {
      for(var i=0;i<chips.length;i++){ if(chips[i]._heads && chips[i]._heads.indexOf(head)>=0){ c=chips[i]; break; } }
      // 引擎给的是文书标题(「笔录三」),板上记的是带类别的抬头(「【笔录】笔录三」):按「】+标题」再认一遍。
      // 认不上的话,文书会飞向别的(或正中央的)格子,和它实际长出来的那一格对不上。合订成一格的几份(如七份笔录)都认到同一枚标识上。
      if(!c && head) for(var j=0;j<chips.length&&!c;j++){ var hs=chips[j]._heads||[]; for(var q=0;q<hs.length;q++){ if(hs[q].slice(-head.length-1)==='】'+head){ c=chips[j]; break; } } }
    }
    if(!c || !_wallIn.contains(c)) return null;
    var x=c.offsetWidth/2, y=c.offsetHeight/2, n=c;
    while(n && n!==_wallIn){ x+=n.offsetLeft; y+=n.offsetTop; var op=n.offsetParent; if(op&&op!==_wallIn){ x+=op.clientLeft; y+=op.clientTop; } n=op; }
    var s=_wallScale;
    return { el:c, x:_wallIn.offsetLeft+x*s, y:y*s, size:c.offsetWidth*s };
  }
  /* 几格戏取材(收集模式):collect({titles:[文书标题…], onPick(titles, chip)}) → 墙上含这些文书的方块亮起,点一下算收下;
     返回墙上实际找得到的那些标题(找不到的由调用方自己当作已收)。collect(null)=退出。标题按原样或「【类别】标题」都认。 */
  var _collect=null;
  function collectNeed(chip){
    if(!_collect||!chip._heads||chip._loose) return [];
    return _collect.titles.filter(function(t){ return _collect.got.indexOf(t)<0 && chip._heads.some(function(h){ return h===t || h.slice(-t.length-1)==='】'+t; }); });
  }
  function collect(opts){
    _collect = opts ? { titles:(opts.titles||[]).slice(), got:[], onPick:opts.onPick } : null;
    if(_wallBox) _wallBox.classList.toggle('eb-collecting', !!_collect);
    if(els.mx) rebuild();
    if(!_collect) return [];
    var found=[]; Array.prototype.forEach.call(els.mx.querySelectorAll('.eb-chip.eb-want'), function(c){ collectNeed(c).forEach(function(t){ if(found.indexOf(t)<0) found.push(t); }); });
    return found;
  }
  function collectAll(){ if(!_collect||!els.mx) return; Array.prototype.forEach.call(els.mx.querySelectorAll('.eb-chip.eb-want'), function(c){ c.click(); }); }
  function setState(s){ if(_wallHost && s!=='hidden') return; els.dock.dataset.state=s; if(s==='open') _openedAt=Date.now();}
  function rebuild(){ MX=null; render(); }
  function openDock(onClose){ pendingClose=onClose||null; _personFilter=null; rebuild(); setState('open'); }
  function closeDock(){ els.dock.dataset.state='hidden'; _lastCellKey=null; if(pendingClose){ var f=pendingClose; pendingClose=null; f(); } }  // 关闭→触发续接(本卷新件高亮不在此清,由"当前卷"判定,见 render)

  function mount(parent){
    if(els.root) return;
    var style=document.createElement('style'); style.id='eb-style'; style.textContent=CSS+'#eb-modal .xh-img{display:block;width:min(100%,560px);height:auto;margin:0 auto 14px;}'; document.head.appendChild(style);
    var root=el('<div id="eb-root" data-state="hidden">'+
      '<div class="eb-hot"></div>'+
      '<div class="eb-dock" data-state="hidden"><div class="eb-body"><div class="eb-scroll">'+
        '<div class="eb-present"></div>'+
        '<div class="eb-faces"></div>'+
        '<div class="eb-wrap"><div class="eb-mx"></div></div>'+
        '<div class="eb-hint">跨全五宗事件簿。方块=文书；同一人物合为一个头像、成组文件合订为一份，点开以标签页逐篇翻阅。</div>'+
      '</div></div><div class="eb-peek">事件簿</div></div>'+
    '</div>');
    if(_mini) root.classList.add('eb-mini');
    (parent||document.body).appendChild(root);
    var modal=el('<div id="eb-modal"><div class="eb-dv"></div></div>'); document.body.appendChild(modal);
    var toastEl=el('<div style="position:fixed;left:50%;top:18px;transform:translateX(-50%);background:#2a1a10;color:#f0e4c8;border:1px solid #9a7a3e;padding:9px 18px;border-radius:999px;font-size:16px;opacity:0;transition:opacity .2s;pointer-events:none;z-index:295;max-width:70vw;text-align:center"></div>'); document.body.appendChild(toastEl);
    els={root:root, dock:root.querySelector('.eb-dock'), hot:root.querySelector('.eb-hot'), peek:root.querySelector('.eb-peek'),
      mx:root.querySelector('.eb-mx'), faces:root.querySelector('.eb-faces'),
      present:root.querySelector('.eb-present'), modal:modal, dv:modal.querySelector('.eb-dv'), toast:toastEl};
    els.hot.addEventListener('mouseenter',function(){ if(els.dock.dataset.state!=='open') els.dock.dataset.state='peek'; });
    els.dock.addEventListener('mouseleave',function(){ if(els.dock.dataset.state==='peek') els.dock.dataset.state='hidden'; });
    els.peek.addEventListener('click',function(e){ e.stopPropagation(); if(els.dock.dataset.state==='open') closeDock(); else openDock(); });
    els.dock.addEventListener('click',function(e){ if(els.dock.dataset.state==='peek'){ e.stopPropagation(); openDock(); } });
    document.addEventListener('click',function(e){ if(els.dock.dataset.state==='open' && (Date.now()-_openedAt>220) && !els.dock.contains(e.target) && !modal.classList.contains('show')) closeDock(); });   // 220ms 守卫:避免「触发开合的那一次点击」冒泡到 document 立即把刚开的事件簿关掉(封缄过关场景/速通)
    document.addEventListener('click',function(e){   // 文书弹窗:开着时点面板外即关;点另一份标识/头像交给它自己的 onclick 直接开对应文书(不关)
      if(!modal.classList.contains('show')) return;
      if(els.dv.contains(e.target)) return;                           // 点在文书面板内 → 不关
      if(e.target.closest && e.target.closest('.eb-chip')) return;    // 点另一标识/头像 → chip.onclick 已 showDocs 换成那份,勿再关
      modal.classList.remove('show');
    });
    rebuild();
    if(_wallHost) applyWall();
  }

  /* 举证模式:供质证模块(MP_TRIAL)调用——打开事件簿、聚焦相关格、从世界里出示证据。
     present(opts): {prompt, focus:{threads:[],years:[]}, onPick(head)=> 'close'|'keep'}
       onPick 返回 'close'→揭穿/收起事件簿;其它→驳回/留庭继续。玩家中途关闭事件簿不触发封缄续接。 */
  /* #canvas 有 transform=自成层叠上下文(z:auto),会把事件簿困在质证覆盖层(fixed z100)之下。
     举证期间把 eb-root 临时提到 body(z262>100),使其盖在庭审层之上;退出举证再放回 #canvas。 */
  var _ebOrigParent=null;
  /* 提到 body 后,事件簿脱离了 #canvas 的 fit() 缩放(canvas=1920×1080,transform:scale)——
     须按同一比例给 eb-root 打上缩放,否则 1280px 的夹子在窄视口里会溢出画面。 */
  function ebFitScale(){ try{ return Math.min(window.innerWidth/1920, window.innerHeight/1080); }catch(e){ return 1; } }
  /* 提到 body 后,让 eb-root 精确覆盖 #canvas 的 16:9 画框(1920×1080,居中·letterbox):
     定位到画布左上、设计尺寸 1920×1080、按画布同比从左上缩放——使举证态事件簿与浏览态/其它宗完全一致。 */
  function applyLiftScale(){
    if(!(els.root && els.root.parentElement===document.body)) return;
    var s=ebFitScale(), st=els.root.style, canvas=document.getElementById('canvas');
    if(canvas){
      var cr=canvas.getBoundingClientRect();
      st.position='fixed'; st.left=cr.left+'px'; st.top=cr.top+'px'; st.right='auto'; st.bottom='auto';
      st.width='1920px'; st.height='1080px'; st.transformOrigin='top left'; st.transform='scale('+s+')';
    } else { st.transformOrigin='top center'; st.transform='scale('+s+')'; }   // 兜底:无画布则居中缩放
  }
  function clearLiftStyle(){ if(!els.root) return; var st=els.root.style; st.position=''; st.left=''; st.top=''; st.right=''; st.bottom=''; st.width=''; st.height=''; st.transform=''; st.transformOrigin=''; }
  function liftRoot(){ if(els.root && els.root.parentElement!==document.body){ _ebOrigParent=els.root.parentElement; document.body.appendChild(els.root); applyLiftScale(); window.addEventListener('resize', applyLiftScale); } }
  function dropRoot(){ window.removeEventListener('resize', applyLiftScale); clearLiftStyle(); if(_ebOrigParent){ _ebOrigParent.appendChild(els.root); _ebOrigParent=null; } }
  function present(opts){
    presentMode=opts||{}; MX=null; _lastCellKey=null; _personFilter=null;
    if(els.mx){ liftRoot(); rebuild(); updatePresentBar(); setTimeout(function(){ if(presentMode) setState('open'); },0); }   // 延一帧开合,避开触发按钮那次点击的冒泡自动收起
  }
  function endPresent(){ presentMode=null; _lastCellKey=null; updatePresentBar(); setState('hidden'); dropRoot(); }

  w.EventBook={ mount:mount, refresh:function(){ if(els.mx) rebuild(); },
    /* setMini(on):切到/切出右栏小面板。只在事件簿收着的时候切（开着时切会让面板横跳）。 */
    setMini:function(on){ on=!!on; if(on===_mini) return; _mini=on; if(els.root){ els.root.classList.toggle('eb-mini', _mini); if(els.mx) rebuild(); } },
    /* open(onClose, reveal?):reveal={case:宗号, vol:刚封缄卷序} → 该卷新文书长出来;无 reveal 则正常开。 */
    open:function(onClose, reveal){ if(els.dock){ _reveal = (reveal&&reveal.case) ? {no:CN[reveal.case-1], vol:reveal.vol, loose:!!reveal.loose} : null; _revealSession = _reveal; openDock(onClose); _reveal=null; } },
    /* peek/unpeek:只探头不展开(供宗一教学介绍事件簿探头牌)。 */
    peek:function(){ if(els.dock && els.dock.dataset.state!=='open') els.dock.dataset.state='peek'; },
    unpeek:function(){ if(els.dock && els.dock.dataset.state==='peek') els.dock.dataset.state='hidden'; },
    /* 上墙模式:setWall(host)=把年表挂进 host(引擎墙上那块板);setWall(null)=还原成夹子。close()=触发 open 时记下的续接。 */
    setWall:function(host){ host=host||null; if(host===_wallHost) return; _wallHost=host; applyWall(); },
    onWall:function(){ return !!_wallHost; }, wallChip:wallChip, close:function(){ closeDock(); },
    rich:rich,
    lastChipRect:function(){ try{ return _lastChip&&_lastChip.isConnected?_lastChip.getBoundingClientRect():null; }catch(e){ return null; } },
    collect:collect, collectAll:collectAll,
    deliver:deliver, hasDelivered:function(h){ try{ return deliveredDocs().some(function(d){ return d.head===h; }); }catch(e){ return false; } },   // 这张线人回信的附件到过玩家手里没有
    revealPerson:revealPerson, presentPrompt:function(t,hint){ if(!presentMode) return; presentMode.prompt=t; updatePresentBar(); var b=els.present; if(b) b.classList.toggle('eb-phint',!!hint); }, present:present, endPresent:endPresent, isPresenting:function(){ return !!presentMode; },
    /* docByHead(head):按标题取文书全文 {head,text}(全宗静态/引擎文书 + 送证件),供质证举对后把该份摊到对话场景中央。 */
    docByHead:function(h){
      var hit=null;
      getCases().some(function(c){ return (c.vols||[]).some(function(v){ return (v.docs||[]).some(function(d){ if(d.head===h){ hit={head:d.head,text:d.text}; return true; } return false; }); }); });
      if(!hit) deliveredDocs().some(function(d){ if(d.head===h){ hit={head:d.head,text:d.text}; return true; } return false; });
      return hit;
    } };
})(window);
