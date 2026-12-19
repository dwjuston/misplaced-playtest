/* ===========================================================
   错置 / Misplace — 卷四·铁路勘车沙盘 交互逻辑（v1.5）
   读文书 → 排站序 / 摆桥隧 / 事件卡贴站或段（弃置干扰）/ 人头标经手处 → 验车通车。
   完成后按「归档引擎」同一存档契约标记卷四完成，交回主流程。
   =========================================================== */
function __mpNav(scene, fallback){
  try{ if(window.parent && window.parent!==window){ window.parent.postMessage({mpNav:scene},'*'); } }catch(e){}
  if(fallback){ setTimeout(function(){ try{ window.location.href = fallback + (fallback.indexOf('?')<0?'?':'&') + '_=' + Date.now(); }catch(e){} }, 400); }   // 加时间戳防开发预览缓存旧 HTML（打包版 no-store + 按 '?' 前取文件，无副作用）
}
function __mpQuit(){   // 退出游戏：壳里→通知壳关窗(Electron→退出)；独立打开→直接关
  try{ if(window.parent && window.parent!==window){ window.parent.postMessage({mpQuit:true},'*'); return; } }catch(e){}
  try{ window.close(); }catch(e){}
}
(function(){
  'use strict';
  var $ = function(id){ return document.getElementById(id); };
  var canvas = $('canvas');

  /* ---------- 音效（触感层，缺失/失败均静默不影响玩法） ---------- */
  var SFX = window.SFX;
  function sfx(m,a,b,c){ try{ if(SFX && SFX[m]) SFX[m](a,b,c); }catch(e){} }
  function panX(x){ x=+x; return isNaN(x)?0:Math.max(-1,Math.min(1,(x/1920)*2-1)); }

  /* ---------- 缩放 ---------- */
  function fit(){ canvas.style.transform = 'scale(' + Math.min(innerWidth/1920, innerHeight/1080) + ')'; }
  addEventListener('resize', function(){ fit(); requestAnimationFrame(measureAll); });
  fit();
  function reveal(){ canvas.classList.add('ready'); }
  function forceReveal(){ canvas.classList.add('ready'); canvas.style.transition='none'; canvas.style.opacity='1'; }  // 硬显示：不依赖 rAF/过渡时间线
  requestAnimationFrame(reveal);                             // 正常：带 .4s 淡入
  setTimeout(forceReveal, 450);                             // 兜底：后台标签 rAF/过渡被冻结时也保证可见，避免黑屏
  document.addEventListener('visibilitychange', function(){ if(!document.hidden) forceReveal(); });

  /* ---------- 存档契约（与 archive-multi.js 同键） ---------- */
  var SLOT_K = 'missplaced_active_slot';
  function curSlot(){ try{ var s=localStorage.getItem(SLOT_K); return (s==='1'||s==='2')?s:'1'; }catch(e){ return '1'; } }
  var SL = curSlot();
  var ARCH_KEY='missplaced_s'+SL+'_archive_v1', PROG_KEY='missplaced_s'+SL+'_progress_v1',
      CURV_KEY='missplaced_s'+SL+'_curvol_v1', META_KEY='missplaced_s'+SL+'_meta_v1',
      SEEN_KEY='missplaced_s'+SL+'_seen_v1';   // 与归档卷同一「已学会」集合：机制学过即静默分区提示
  var REREAD_KEY='missplaced_s'+SL+'_reread_v1', REREAD_RET_KEY='missplaced_s'+SL+'_rereadret_v1';   // 重阅：起始→预置 / 通关→归档补播结局回总览
  var SBRET_KEY='missplaced_s'+SL+'_sbreturn_v1';   // 重阅以往卷后回到「已通关卷四」：归档页 finishReread 写入 → 本页重建完成结算态
  var sbRereadActive=false, sbRereadReturn=null;
  window.__mpSbReread = function(){ return !!sbRereadActive; };   // 暴露沙盘重阅态：供案卷总览(archive-catalog)判定「重阅中不出重阅入口」
  function seenSet(){ try{ return JSON.parse(localStorage.getItem(SEEN_KEY)||'[]'); }catch(e){ return []; } }
  function hasSeen(k){ return seenSet().indexOf(k) >= 0; }
  function markSeen(k){ try{ var s=seenSet(); if(s.indexOf(k)<0){ s.push(k); localStorage.setItem(SEEN_KEY, JSON.stringify(s)); } }catch(e){} }
  var muteHints = hasSeen('sbnote');
  try{ localStorage.setItem(CURV_KEY, String(SANDBOX_L3.volIndex)); }catch(e){}
  function completedList(){ try{ return JSON.parse(localStorage.getItem(ARCH_KEY)||'[]').map(Number); }catch(e){ return []; } }
  function markComplete(i){
    var set=completedList(); if(set.indexOf(i)<0) set.push(i); set.sort(function(a,b){return a-b;});
    try{ localStorage.setItem(ARCH_KEY, JSON.stringify(set)); }catch(e){}
    try{ localStorage.setItem(META_KEY, JSON.stringify({t:Date.now()})); }catch(e){}
    try{ var pr=JSON.parse(localStorage.getItem(PROG_KEY)||'{}'); if(pr && (i in pr)){ delete pr[i]; localStorage.setItem(PROG_KEY, JSON.stringify(pr)); } }catch(e){}
  }
  function nextUnfinished(total){ var d=completedList(); for(var i=0;i<total;i++){ if(d.indexOf(i)<0) return i; } return -1; }

  /* ---------- 数据 ---------- */
  var D = SANDBOX_L3;
  var N = D.stations.length;
  var baseDocs = (typeof VOLUMES!=='undefined' && VOLUMES[D.docsFrom]) ? VOLUMES[D.docsFrom].docs : [];
  var exDoc = D.excludeDocs || [];
  var DOCS = baseDocs.filter(function(d){ return exDoc.indexOf(d.id)<0; }).concat(D.extraDocs || []);
  var stById = function(id){ return D.stations.filter(function(s){return s.id===id;})[0]; };
  var evById = function(id){ return D.events.filter(function(e){return e.id===id;})[0]; };

  /* ===========================================================
     文书阅读（左栏）
     =========================================================== */
  var CK = { news:'GAZZETTA', regulation:'REGOLAMENTO', register:'REGISTRO', report:'RAPPORTO', note:'VERBALE', notice:'AVVISO', letter:'LETTERA' };
  function regW(t) { var w = 0; String(t || '').split('').forEach(function (ch) { w += /[\u3000-\u9fff\uff00-\uffef]/.test(ch) ? 1 : 0.55; }); return w; }
  function regRows(d) {   // 登记表：cols 的分栏对齐（真表），其余标目领起一段（成文的）
    var w = 0;
    if (d.cols) d.lines.forEach(function (l) { if (!l.brk) w = Math.max(w, regW(MP.L(l.main))); });
    var st = d.cols ? ' style="--regw:' + (w + 0.7).toFixed(2) + 'em"' : '';
    return d.lines.map(function (l) {
      return l.brk ? '' : '<p class="reg-row' + (d.cols ? ' reg-col' : '') + '"' + st + '><b class="reg-main">' +
        MP.L(l.main) + '</b>' + (d.cols ? '' : '\u3000') + MP.L(l.note) + '</p>';
    }).join('');
  }
  function docBody(d){
    var sign = d.sign ? '<div class="p-sign">'+MP.L(d.sign)+'</div>' : '';
    var kicker = d.kicker ? '<div class="doc-kicker">'+MP.L(d.kicker)+'</div>' : '';
    switch(d.kind){
      case 'register':
        return (d.sub?'<div class="doc-kicker">'+MP.L(d.sub)+'</div>':'') +
          regRows(d);
      case 'report':
        return '<ol class="rep-list">'+ d.items.map(function(it){ return '<li>'+MP.L(it)+'</li>'; }).join('') +'</ol>' +
          (d.tail?'<p class="rep-tail">'+MP.L(d.tail)+'</p>':'');
      default: /* news / note / notice / regulation / letter */
        return kicker + (d.paras||[]).map(function(p){ return '<p>'+MP.L(p)+'</p>'; }).join('') + sign;
    }
  }
  function renderDoc(d){
    return '<div class="paper k-'+d.kind+'">' +
      '<div class="p-ck">'+ (MP.L(d.ck) || CK[d.kind] || 'DOCUMENTO') +'</div>' +
      (d.title&&!(d.kind==='letter'&&d.kicker)?'<div class="p-title">'+MP.L(d.title)+'</div>':'') +   // 信有「致……」抬头就不再印文书名
      (d.cap?'<div class="p-cap">'+MP.L(d.cap)+'</div>':'') +
      '<div class="p-rule"></div>' +
      '<div class="p-body">'+ docBody(d) +'</div>' +
    '</div>';
  }
  /* 该文书是否绑有可速记项（地形/事件/经手人任一 doc===id）；无则不显示速记按钮 */
  function docHasItems(id){
    return (D.terrain||[]).concat(D.events||[], D.heads||[]).some(function(x){ return x.doc===id; });
  }
  function buildDocs(){
    var tabs=$('docsTabs'), reader=$('docsReader');
    tabs.innerHTML='';
    DOCS.forEach(function(d,i){
      var t=document.createElement('div'); t.className='doc-tab'; t.dataset.i=i;
      t.innerHTML= (MP.L(d.title)||MP.t('sb.docFallback').replace('{n}', (i+1)));   /* 去掉页签红标(dt-tag)，只留标题 */
      t.addEventListener('click', function(){ selectDoc(i); });
      tabs.appendChild(t);
      t.classList.toggle('has-pen', docHasItems(d.id) && !notedDocs[d.id]);   // 有笔(还能速记)的页签颜色略深，无笔的略浅
    });
    selectDoc(0);
    /* 文书区提示渐进流：① 只在 ② 首次出现前显示（②出现过即退役）；
       ② 当前文书有「未点的速记按钮」时显示；
       ③（地图上方）在所有速记全部点完后才出现。 */
    var seenNoteHint=false;
    function allNoted(){ return DOCS.every(function(x){ return !docHasItems(x.id) || notedDocs[x.id]; }); }
    function syncDocsHint(d){
      var el=document.getElementById('phDocs'), mp=document.querySelector('.page-hint.ph-map');
      if(muteHints){ if(el) el.style.display='none'; if(mp) mp.style.display='none'; return; }   // 学过即静默（与归档卷 mute-basic 同一契约）
      if(el){
        var noteVisible = docHasItems(d.id) && !notedDocs[d.id];
        if(noteVisible){ seenNoteHint=true; el.textContent=MP.t('sb.hintNote'); el.style.display=''; }
        else if(!seenNoteHint){ el.textContent=MP.t('sb.hintRead'); el.style.display=''; }
        else { el.style.display='none'; }
      }
      if(mp) mp.style.display = (allNoted() && !firstPlaceDone && !anyTilePlaced()) ? '' : 'none';   // 全部速记后显示；第一张卡入槽后即隐藏、不再复现
    }
    function selectDoc(i){
      Array.prototype.forEach.call(tabs.children, function(c){ c.classList.toggle('active', +c.dataset.i===i); });
      var d=DOCS[i], done=!!notedDocs[d.id];
      reader.innerHTML = renderDoc(d);
      reader.scrollTop=0;
      var paper=reader.querySelector('.paper');   // 速记按钮插进文章标头（绝对定位右上角，不占底部空间）
      if(paper && docHasItems(d.id) && !done){    // 仅未速记且有可速记项时显示按钮；速记后文书上不再留词条（词条已飞入道具栏）
        var btn=document.createElement('button');
        btn.className='note-btn ico';                          // 图标化：蘸水笔 + 原生 title 悬停说明
        btn.innerHTML='<img src="assets/icon-note.png" alt="">';
        paper.insertBefore(btn, paper.firstChild);
        btn.addEventListener('click', function(){ noteDoc(d.id); btn.remove(); syncDocsHint(d); var tb=tabs.children[i]; if(tb) tb.classList.remove('has-pen'); });   // 点后：飞入道具栏 + 移除按钮，文书上不显示词组
      }
      syncDocsHint(d);
    }
  }

  /* ===========================================================
     铁路沙盘：站位 / 段位(地形) / 事件位(站上·段上) + 轨道
       站上事件位 ev0..N-1（高处）｜段上事件位 eg0..N-2（地形上方）
     =========================================================== */
  var mapPanel=$('mapPanel'), tileLayer=null, leaderSvg=null;
  var MW=(D.map&&D.map.w)||1170, MH=(D.map&&D.map.h)||880;
  var DOT=(D.map&&D.map.dots)||[];
  function mpx(x){ return x/MW*100; }         // 地图像素 → 百分比
  function mpy(y){ return y/MH*100; }
  function segMid(s){ return { x:(DOT[s].x+DOT[s+1].x)/2, y:(DOT[s].y+DOT[s+1].y)/2 }; }

  var slots = {};
  function mkSlot(key, cls, xPct, yPct, label){
    var s=document.createElement('div'); s.className='slot '+cls; s.dataset.key=key;
    s.style.left=xPct+'%'; s.style.top=yPct+'%';
    if(label) s.innerHTML='<span class="hintlabel">'+label+'</span>';
    mapPanel.appendChild(s); slots[key]=s; return s;
  }
  var TOP_EV_Y=170, BOT_EV_Y=725;                                    // 站点事件线(轨道上方) / 段事件线(下移至地图下缘空白带，与线路拉开距离，同顶行呼应)
  function buildRail(){
    // 淡引导线：把抬起/降下的事件槽竖直连回它所属的站/段
    leaderSvg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    leaderSvg.setAttribute('class','leader-svg');
    leaderSvg.setAttribute('viewBox','0 0 '+MW+' '+MH); leaderSvg.setAttribute('preserveAspectRatio','none');
    var lg='';
    for(var li=0;li<N;li++){ var dd=DOT[li]; lg+='<line class="lead" x1="'+dd.x+'" y1="'+TOP_EV_Y+'" x2="'+dd.x+'" y2="'+dd.y+'"/>'; }
    for(var lj=0;lj<N-1;lj++){ var mm=segMid(lj); lg+='<line class="lead" x1="'+mm.x+'" y1="'+BOT_EV_Y+'" x2="'+mm.x+'" y2="'+mm.y+'"/>'; }
    leaderSvg.innerHTML=lg; mapPanel.appendChild(leaderSvg);
    for(var i=0;i<N;i++){
      var d=DOT[i];
      mkSlot('ev'+i, 'event', mpx(d.x), mpy(TOP_EV_Y), MP.t('sb.slotEvent'));    // 站点事件：抬到上方同一水平线
      mkSlot('st'+i, 'station', mpx(d.x), mpy(d.y), MP.t('sb.slotStation').replace('{n}', (i+1)));    // 站位＝地图橙点
      slots['st'+i].insertAdjacentHTML('afterbegin','<span class="slot-no">'+(i+1)+'</span>');
    }
    for(var s=0;s<N-1;s++){
      var m=segMid(s);
      mkSlot('eg'+s, 'event', mpx(m.x), mpy(BOT_EV_Y), MP.t('sb.slotEvent'));    // 段事件：降到轨道下方同一水平线
      mkSlot('sg'+s, 'segment', mpx(m.x), mpy(m.y), MP.t('sb.terrain'));         // 地形保持现状（段中点·压轨道）
    }
  }

  /* ===========================================================
     瓦片（点选放置）+ 托盘 home 锚
       kind: station | terrain | event | head
     =========================================================== */
  var tiles = {}, tileSlot = {};
  var firstPlaceDone = false;   // 第一张卡入槽后置 true：hintPlace(把它放回…)从此不再显示，不常驻
  function anyTilePlaced(){ return Object.keys(tileSlot).some(function(id){ return tiles[id] && tiles[id].kind!=='station' && tileSlot[id]; }); }
  function mkHome(group, w, h, round){
    var home=document.createElement('div');
    home.style.cssText='width:'+w+'px;height:'+h+'px;border:1.5px dashed rgba(246,207,148,.22);'+
      'border-radius:'+(round?'50%':'5px')+';opacity:.5;';
    group.appendChild(home); return home;
  }
  function shuffle(a){ a=a.slice(); for(var i=a.length-1;i>0;i--){ var j=Math.floor(((Math.sin((i+1)*99.7)*43758.5)%1+1)%1*(i+1)); var t=a[i];a[i]=a[j];a[j]=t; } return a; }
  function addTile(id, kind, el, home){
    el.style.pointerEvents='auto';
    tileLayer.appendChild(el);
    tiles[id]={el:el, kind:kind, home:home};
    tileSlot[id]=null;
    el.addEventListener('pointerdown', function(e){ tileDown(e, id); });   // 全部改为拖拽(用户 2026-12-02)
  }
  function buildTiles(){
    tileLayer=document.createElement('div');
    tileLayer.style.cssText='position:absolute;inset:0;z-index:30;pointer-events:none;';
    ($('sbPlane')||canvas).appendChild(tileLayer);   // 桌上的东西都放在立体场景的桌面上(抬头时跟着桌子一起转走)
    var gT=$('trayTerrain'), gE=$('trayEvents'), gH=$('trayHeads');
    // 站名：直接印在地图上（预置在正确站位·不可点·不入托盘）。站序天然正确，玩法重心落到桥隧/事件/经手人。
    D.stations.forEach(function(s){
      var el=document.createElement('div'); el.className='tile station'; el.dataset.id=s.id;
      el.innerHTML='<div class="t-zh">'+MP.L(s)+'</div>';
      el.style.pointerEvents='none';
      tileLayer.appendChild(el);
      tiles[s.id]={el:el, kind:'station', home:null};
      tileSlot[s.id]='st'+D.order.indexOf(s.id);
    });
    // 地形/事件/经手人：先造好但隐藏，点文书「速记」时才飞入卡片栏
    D.terrain.forEach(function(t){
      var el=document.createElement('div'); el.className='tile terrain'; el.dataset.id=t.id;
      var propSrc = (window.MPA||function(p){return p;})(t.id==='t_tunnel' ? 'assets/prop-tunnel.png' : 'assets/prop-bridge.png');
      el.style.backgroundImage='url("'+propSrc+'")';
      mkStowed(t.id,'terrain',el,'trayTerrain',96,72,false,t.doc,t);
    });
    D.events.forEach(function(ev){
      var el=document.createElement('div'); el.className='tile event'; el.dataset.id=ev.id;   // 事件卡标签已可见，不再加 title 提示
      el.innerHTML='<div class="t-label">'+MP.L(ev.label)+'</div>';
      mkStowed(ev.id,'event',el,'trayEvents',120,48,false,ev.doc,ev.label);
    });
    D.heads.forEach(function(h){
      var el=document.createElement('div'); el.className='tile head'; el.dataset.id=h.id;   // 经手人卡不再加 title 提示
      el.innerHTML='<div class="t-role">'+MP.L(h.name)+'</div>';
      mkStowed(h.id,'head',el,'trayHeads',58,58,true,h.doc,h.name);
    });
  }
  /* ---------- 速记：待激活瓦片 + 飞入卡片栏（卡片栏首次速记才出现） ---------- */
  var itemDoc={}, notedDocs={}, trayShown=false;
  function mkStowed(id,kind,el,groupId,w,h,round,doc,label){
    el.style.pointerEvents='auto'; el.style.display='none';
    tileLayer.appendChild(el);
    tiles[id]={el:el, kind:kind, home:null, groupId:groupId, hw:w, hh:h, hround:round, active:false, label:label};
    tileSlot[id]=null; itemDoc[id]=doc;
    el.addEventListener('pointerdown', function(e){ tileDown(e, id); });   // 全部改为拖拽(用户 2026-12-02)
  }
  /* 某文书速记后飞出的卡片文字（与卡片一致）：地形=zh / 事件=label / 经手人=name */
  function docItemLabels(docId){
    var arr=[];
    Object.keys(tiles).forEach(function(id){ if(itemDoc[id]===docId && tiles[id].label) arr.push(tiles[id].label); });
    return arr;
  }
  function mkNoteTerms(docId){
    var box=document.createElement('div'); box.className='note-terms';
    docItemLabels(docId).forEach(function(lab){
      var c=document.createElement('span'); c.className='note-term'; c.textContent=MP.L(lab); box.appendChild(c);
    });
    return box;
  }
  function activateItem(id){
    var t=tiles[id]; if(t.active) return; t.active=true;
    t.home=mkHome($(t.groupId), t.hw, t.hh, t.hround);
    t.el.style.display='';
  }
  function flyIn(id){
    var t=tiles[id]; if(!t.active||!t.home||!pos['home_'+id]){ placeTileVisual(id); return; }
    var el=t.el, cr=canvas.getBoundingClientRect(), sc=cr.width/1920, r=el.getBoundingClientRect();
    var w=r.width/sc, h=r.height/sc;
    el.style.transition='none';
    el.style.left=(330-w/2)+'px'; el.style.top=(520-h/2)+'px'; el.style.opacity='0';
    el.getBoundingClientRect();
    el.style.transition='left .55s cubic-bezier(.3,.85,.3,1), top .55s cubic-bezier(.3,.85,.3,1), opacity .35s';
    el.style.opacity='1'; placeTileVisual(id);
    setTimeout(function(){ el.style.transition=''; }, 640);
  }
  function noteDoc(docId){
    if(notedDocs[docId]) return; notedDocs[docId]=true;
    if(!trayShown){ trayShown=true; var sh=document.querySelector('.tray-shelf'); if(sh) sh.classList.add('show'); }
    var ids=[]; Object.keys(tiles).forEach(function(id){ if(itemDoc[id]===docId && !tiles[id].active){ activateItem(id); ids.push(id); } });
    var doFly=function(){ measureAll(); ids.forEach(flyIn); };
    // 速记飞入档案栅：每一条一笔标记，错开着落，不齐步
    ids.forEach(function(_,i){ setTimeout(function(){ sfx('penMark', -0.3 + i * 0.25); }, 40 + i * 150); });
    requestAnimationFrame(doFly); setTimeout(doFly, 70);
    if(typeof saveSb==='function') saveSb();   // 速记后存档（记住已激活的卡）
  }

  /* ---------- 坐标：某元素中心在 canvas 局部坐标 ---------- */
  function centerOf(el){
    var cr=canvas.getBoundingClientRect(), sc=cr.width/1920, r=el.getBoundingClientRect();
    return { x:(r.left+r.width/2-cr.left)/sc, y:(r.top+r.height/2-cr.top)/sc, w:r.width/sc, h:r.height/sc };
  }
  var pos = {};
  function measureAll(){
    Object.keys(tiles).forEach(function(id){ if(tiles[id].home) pos['home_'+id]=centerOf(tiles[id].home); });
    Object.keys(slots).forEach(function(k){ pos[k]=centerOf(slots[k]); });
    Object.keys(tiles).forEach(function(id){ placeTileVisual(id); });
    if(typeof doubtEls!=='undefined') Object.keys(doubtEls).forEach(function(k){ if(doubtAt[k]) slipPlace(k); });
  }
  function placeTileVisual(id){
    var t=tiles[id], sk=tileSlot[id], el=t.el;
    if(t.kind==='station') el.classList.toggle('onmap', !!sk);  // 落到地图上→透明手写；在托盘→浅纸小牌（暗架上可读）
    var w=el.offsetWidth, h=el.offsetHeight, cx, cy;   // 用排版尺寸,不用屏上量到的:落定回弹(tileland 从 .84 起)那一瞬量出来的宽会小 16%,卡片就偏右约 10 像素(2026-12-11 查槽位对应时发现)
    if(sk && pos[sk]){
      var p=pos[sk];
      if(t.kind==='head'){ cx=p.x + p.w/2; cy=p.y - p.h/2; }   // 圆心贴事件卡右上直角
      else if(t.kind==='station'){ cx=p.x; cy=p.y + 22; }               // 站名印在橙点下方
      else { cx=p.x; cy=p.y; }
      el.classList.toggle('placed', t.kind==='head');
    } else {
      var hp=pos['home_'+id]; if(!hp) return; cx=hp.x; cy=hp.y;
      el.classList.remove('placed');
    }
    el.style.position='absolute';
    el.style.left=(cx-w/2)+'px'; el.style.top=(cy-h/2)+'px';
  }

  /* ---------- 占用查询（主层 / 人头层分开） ---------- */
  function occupant(slotKey, headLayer){
    var found=null;
    Object.keys(tileSlot).forEach(function(id){
      if(tileSlot[id]!==slotKey) return;
      var isHead = tiles[id].kind==='head';
      if(!!headLayer===isHead) found=id;
    });
    return found;
  }
  function slotOfTile(idWanted){ return tileSlot[idWanted] || null; }
  function stationSlotOf(stId){ for(var i=0;i<N;i++){ if(occupant('st'+i,false)===stId) return 'st'+i; } return null; }
  function eventSlotOf(evId){
    var i; for(i=0;i<N;i++){ if(occupant('ev'+i,false)===evId) return 'ev'+i; }
    for(i=0;i<N-1;i++){ if(occupant('eg'+i,false)===evId) return 'eg'+i; }
    return null;
  }

  /* ---------- 拖拽放置（用户 2026-12-02：除笔杆外一律拖）：
       按住卡片拖起（可落的槽位亮起）→ 拖到槽位上松手＝放入（槽里原有的卡换到本卡原位）；
       从图上拖走、没落在别的槽位上＝收回卡片栏；从栏里拖出、没落在槽位上＝回栏。 ---------- */
  function slotAt(px, py, kind){
    var best=null, bd=1e9;
    Object.keys(slots).forEach(function(sk){
      if(!slotAccepts(sk, kind)) return; var q=pos[sk]; if(!q) return;
      var pad = kind==='head' ? 34 : 20;
      if(Math.abs(px-q.x) > q.w/2+pad || Math.abs(py-q.y) > q.h/2+pad) return;
      var dd=Math.hypot(px-q.x, py-q.y); if(dd<bd){ bd=dd; best=sk; }
    });
    return best;
  }
  function tileDown(e, id){
    var t=tiles[id]; if(!t || t.kind==='station' || !t.active) return;
    if(sealed || !rollOpen) return;
    if(e.button!=null && e.button!==0) return;
    var sk0=tileSlot[id], isHead=t.kind==='head';
    if(sk0 && isLocked(sk0, isHead)){ toast(MP.t('sb.locked')); return; }
    e.preventDefault();
    var el=t.el, cr=canvas.getBoundingClientRect(), sc=cr.width/1920, r=el.getBoundingClientRect();
    var g={ sx:e.clientX, sy:e.clientY, ox:(e.clientX-r.left)/sc, oy:(e.clientY-r.top)/sc, moved:false, hov:null };
    function pt(ev){ return { x:(ev.clientX-cr.left)/sc, y:(ev.clientY-cr.top)/sc }; }
    function mv(ev){
      if(!g.moved && Math.hypot(ev.clientX-g.sx, ev.clientY-g.sy) < 4) return;
      if(!g.moved){ g.moved=true; selectTile(id); el.classList.add('dragging'); }
      var q=pt(ev); el.style.left=(q.x-g.ox)+'px'; el.style.top=(q.y-g.oy)+'px';
      var h=slotAt(q.x, q.y, t.kind);
      if(h!==g.hov){ if(g.hov && slots[g.hov]) slots[g.hov].classList.remove('drop-hov'); g.hov=h; if(h && slots[h]) slots[h].classList.add('drop-hov'); }
    }
    function up(ev){
      removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      if(g.hov && slots[g.hov]) slots[g.hov].classList.remove('drop-hov');
      if(!g.moved) return;
      el.classList.remove('dragging');
      var q=pt(ev), target=slotAt(q.x, q.y, t.kind);
      if(target && target!==tileSlot[id]) onSlotClick(target);
      else if(!target && tileSlot[id]) retrieveToTray();
      else sfx('lift', panX(q.x));
      if(sel) clearSel();
      placeTileVisual(id);
    }
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }

  /* ---------- 点选放置（旧：点卡片选中 → 点槽位放下）——选中/聚光/互换的内部逻辑仍由拖拽复用 ---------- */
  var sel=null;
  var selSlot=null;                  // 先点的空槽位（对应归档页 selEmptyCell）：等下一下点卡片落入
  var locked={};                     // 验证无误且依赖已稳定的槽：留存不可动（key: 槽名，人头层为 槽名+'|h'）
  function lockKey(sk, isHead){ return isHead ? sk+'|h' : sk; }
  function isLocked(sk, isHead){ return !!locked[lockKey(sk, isHead)]; }
  function clearSlotMark(sk){ if(sk && slots[sk]) slots[sk].classList.remove('ok','bad','badflash'); }
  function slotAccepts(slotKey, kind){
    if(kind==='station') return slotKey.indexOf('st')===0;
    if(kind==='terrain') return slotKey.indexOf('sg')===0;
    if(kind==='event')   return slotKey.indexOf('ev')===0 || slotKey.indexOf('eg')===0;
    if(kind==='head')    return slotKey.indexOf('ev')===0 || slotKey.indexOf('eg')===0;   // 经手人只贴事件卡（站点不再收卡：迪莱蒂已改挂「列车故障」）
    return false;
  }
  /* 点卡片。手上有选中卡片时 → 一律按「放置」解释（点到图上任何卡片＝放进它所占的槽位，
     经手人钉到事件卡上即走此路）；手上空着时 → 才是「取回」。取放不再打架。 */
  function onTileClick(id){
    var sk=tileSlot[id];
    var isHead = tiles[id].kind==='head';
    // 先点槽位、再点卡片 → 落入 / 移位 / 与该槽位里的卡互换（卡在栏里还是在盘上都算）
    if(!sel && selSlot && selSlot!==sk && slotAccepts(selSlot, tiles[id].kind)){
      var tsk=selSlot; sel=id; tiles[id].el.classList.add('sel'); onSlotClick(tsk); return;
    }
    if(sel && sel!==id && sk && slotAccepts(sk, tiles[sel].kind)){ onSlotClick(sk); return; }
    // 选中的是盘上卡，再点卡片栏里的同类卡 → 互换（盘上的回栏，栏里的上盘）
    if(sel && sel!==id && !sk && tileSlot[sel] && tiles[id].kind===tiles[sel].kind){
      var pid=sel, tsk=tileSlot[pid], isH=tiles[pid].kind==='head';
      if(isLocked(tsk, isH)){ toast(MP.t('sb.locked')); clearSel(); return; }
      tileSlot[id]=tsk; tileSlot[pid]=null;
      clearSel(); clearSlotMark(tsk); clearTileMark(id); clearTileMark(pid);
      placeTileVisual(id); placeTileVisual(pid); syncSlotFilled();
      sfx('drop', panX(pos[tsk]?pos[tsk].x:960));
      var le2=tiles[id].el; le2.classList.remove('landed'); void le2.offsetWidth; le2.classList.add('landed');
      return;
    }
    if(sk){                                            // 手上空着，点图上的卡片＝取回卡片栏
      if(isLocked(sk, isHead)){ toast(MP.t('sb.locked')); return; }
      if(sel===id){ clearSel(); return; }
      selectTile(id);                                  // 手上空着点已放的卡 = 选中它（对应 selCell）；取回改为再点卡片栏
      return;
    }
    if(sel===id){ clearSel(); return; }                // 再点一次＝取消选中
    selectTile(id);
  }
  function selectTile(id){
    clearSel(); sel=id;
    var t=tiles[id]; t.el.classList.add('sel');
    canvas.classList.add('spot');   // 点卡聚光：其余压暗
    var p=pos['home_'+id];
    sfx('pickup', t.kind, panX(p?p.x:330));
    var isHead = t.kind==='head';
    var inPlay = !!tileSlot[id];                                    // 已在盘上 → 可互换 / 可取回
    Object.keys(slots).forEach(function(sk){                       // 可落/可互换的槽位亮起呼吸，其余全场压暗
      if(!slotAccepts(sk, t.kind)) return;
      if(isLocked(sk, isHead)) return;                              // 已锁定的不接收
      if(occupant(sk, isHead)===id) return;                         // 自己所在不亮
      // 经手人：只亮事件槽右上角那枚圆形钉位，方框本身不亮
      slots[sk].classList.add(isHead ? 'armed-pin' : 'armed');
    });
    var sh=document.querySelector('.tray-shelf');                   // 卡片栏 = 归档页的阅读空位：点一下取回
    if(inPlay && slots[tileSlot[id]]) slots[tileSlot[id]].classList.add('sel-slot');
    if(sh) sh.classList.toggle('armed', inPlay);
    // 可互换的同类卡也亮起不压暗（与地图侧 .slot.armed 对称）：
    //   — 栏里待着的同类卡（点一下即互换，仅选中盘上卡时）
    //   — 已在盘上、坐在可落槽里的同类卡（可落处即使上面有卡也不压暗）
    Object.keys(tiles).forEach(function(oid){
      if(oid===id || !tiles[oid].active) return;
      var osk=tileSlot[oid];
      if(!osk) tiles[oid].el.classList.add('lit');                    // 卡片栏里的卡一律不压暗
      if(tiles[oid].kind!==t.kind) return;
      if(!osk){ if(inPlay) tiles[oid].el.classList.add('armed'); return; }   // 选中盘上卡时，栏里同类卡是可互换目标
      if(isLocked(osk, isHead)) return;
      if(slots[osk] && (slots[osk].classList.contains('armed') || slots[osk].classList.contains('armed-pin')))
        tiles[oid].el.classList.add('armed');
    });
    // 该卡的归属分组始终不压暗（无论卡在栏里还是在盘上）
    document.querySelectorAll('.tray-group').forEach(function(g){ g.classList.remove('armed'); });
    var gs=t.groupId && $(t.groupId);
    var grp=gs && gs.closest && gs.closest('.tray-group');
    if(grp) grp.classList.add('armed');
  }
  function clearSel(){
    if(sel && tiles[sel]) tiles[sel].el.classList.remove('sel');
    sel=null; selSlot=null;
    canvas.classList.remove('spot','spot-slot');
    var sh=document.querySelector('.tray-shelf'); if(sh) sh.classList.remove('armed');
    document.querySelectorAll('.tray-group').forEach(function(g){ g.classList.remove('armed'); });
    Object.keys(tiles).forEach(function(oid){ tiles[oid].el.classList.remove('armed','lit'); });
    Object.keys(slots).forEach(function(sk){ slots[sk].classList.remove('armed','armed-pin','sel-slot'); });
  }
  /* 点卡片栏：选中的是在盘件 → 取回（对应归档页 retrieveToReading） */
  function retrieveToTray(){
    if(!sel) return false;
    var id=sel, sk=tileSlot[id]; if(!sk) return false;
    var isHead = tiles[id].kind==='head';
    if(isLocked(sk, isHead)){ toast(MP.t('sb.locked')); clearSel(); return true; }
    sfx('lift', panX(pos[sk]?pos[sk].x:960));
    tileSlot[id]=null; clearSel(); clearSlotMark(sk); clearTileMark(id); placeTileVisual(id); syncSlotFilled();
    return true;
  }
  /* 先点空槽位：全场压暗，只留这个槽位与能落进去的同类卡（与点卡片聚光同一套语汇） */
  function selectSlot(sk){
    var same = (selSlot===sk);
    clearSel();
    if(same) return;                                  // 再点一下同一槽位 = 取消
    selSlot=sk;
    canvas.classList.add('spot','spot-slot');
    if(slots[sk]) slots[sk].classList.add('sel-slot');
    Object.keys(tiles).forEach(function(oid){
      var t=tiles[oid];
      if(!t.active) return;
      if(!slotAccepts(sk, t.kind)) return;
      var osk=tileSlot[oid];
      if(osk===sk){ t.el.classList.add('lit'); return; }   // 已坐在这个槽里的：不作候选，但不压暗
      if(osk && isLocked(osk, t.kind==='head')) return;   // 已留存的动不了
      t.el.classList.add('armed');                     // 栏里的可落入；盘上的可移位/互换
      var gs=t.groupId && $(t.groupId);
      var grp=gs && gs.closest && gs.closest('.tray-group');
      if(grp) grp.classList.add('armed');
    });
  }
  /* 点槽位：有选中卡片且该槽位收得下 → 放入 */
  function onSlotClick(sk){
    if(!sel){ selectSlot(sk); return; }               // 手上空着 → 先选中这个槽位
    var id=sel, kind=tiles[id].kind, isHead = kind==='head';
    if(!slotAccepts(sk, kind)){ sfx('miss', panX(pos[sk]?pos[sk].x:960)); return; }
    if(isLocked(sk, isHead)){ toast(MP.t('sb.locked')); clearSel(); return; }
    var from = tileSlot[id];                       // 本卡原位（null = 在栏里）
    var occ = occupant(sk, isHead);
    if(occ && occ===id){ clearSel(); return; }
    if(occ && from && isLocked(from, isHead)){ toast(MP.t('sb.locked')); clearSel(); return; }
    tileSlot[id]=sk;
    if(occ){ tileSlot[occ]=from; placeTileVisual(occ); clearTileMark(occ); }   // 真互换：占用者去本卡原位（本卡来自栏里则回栏）
    clearSlotMark(from); clearTileMark(id);
    clearSel(); clearSlotMark(sk);
    placeTileVisual(id); syncSlotFilled();
    sfx('drop', panX(pos[sk]?pos[sk].x:960));
    var le=tiles[id].el; le.classList.remove('landed'); void le.offsetWidth; le.classList.add('landed');  // 落定回弹
    maybeAutoCheck();                                   // 摆齐即自动验收（无验车按钮）
  }
  function syncSlotFilled(){
    Object.keys(slots).forEach(function(sk){
      slots[sk].classList.toggle('filled', !!occupant(sk,false));
      slots[sk].classList.toggle('locked', isLocked(sk,false));
    });
    if(anyTilePlaced()){ firstPlaceDone=true; var mph=document.querySelector('.page-hint.ph-map'); if(mph) mph.style.display='none'; }   // 第一张卡入槽 → hintPlace 隐藏
    if(typeof maybeAutoCheck==='function') maybeAutoCheck();   // 每次放置/取回/互换后同步「开始验证？」按钮显隐
    if(typeof saveSb==='function') saveSb();   // 摆放/取回/互换后即时存档
  }
  function clearMarks(){ Object.keys(slots).forEach(function(sk){ slots[sk].classList.remove('ok','bad','badflash'); }); }
  function resetAll(){
    Object.keys(tileSlot).forEach(function(id){ if(tiles[id].kind!=='station') tileSlot[id]=null; });
    locked={};
    clearSel(); clearMarks(); clearAllTileMarks(); syncSlotFilled();
    Object.keys(tiles).forEach(function(id){ placeTileVisual(id); });
    toast(MP.t('sb.replace'));
  }

  /* ===========================================================
     校验
     =========================================================== */
  function badFx(sk){                       // 红墨闪两下再落定为红边（与归档页 badflash 同一语汇）
    var el=slots[sk]; if(!el) return;
    el.classList.remove('badflash'); void el.offsetWidth; el.classList.add('badflash');
    clearTimeout(el._badT); el._badT=setTimeout(function(){ el.classList.remove('badflash'); }, 1000);
  }
  /* 放错的卡本体也红（对应归档页 .file.badfile） */
  function badTileFx(id){
    var t=tiles[id]; if(!t) return;
    t.el.classList.add('badfile');
    t.el.classList.remove('badflash'); void t.el.offsetWidth; t.el.classList.add('badflash');
    clearTimeout(t.el._badT); t.el._badT=setTimeout(function(){ t.el.classList.remove('badflash'); }, 1000);
  }
  function clearTileMark(id){ var t=tiles[id]; if(t) t.el.classList.remove('badfile','badflash'); }
  function clearAllTileMarks(){ Object.keys(tiles).forEach(clearTileMark); }
  function check(){
    clearMarks();
    clearAllTileMarks();
    sfx('lever');
    var problems=[], badSlots=[], badTiles=[];
    // 站序
    var stBad=false;
    for(var i=0;i<N;i++){
      var got=occupant('st'+i,false), want=D.order[i], ok=got===want;
      if(!ok){ stBad=true; badSlots.push('st'+i); slots['st'+i].classList.add('bad'); }   // 只标红错站；对的站不锁定、不标绿，可取回
    }
    if(stBad) problems.push(MP.t('sb.pStation'));
    // 地形段
    var tBad=false;
    for(var s=0;s<N-1;s++){
      var expT=D.terrain.filter(function(t){return t.seg===s;})[0];
      var gT=occupant('sg'+s,false), okT = expT ? (gT===expT.id) : (!gT);
      if(!okT){ tBad=true; badSlots.push('sg'+s); if(gT) badTiles.push(gT); slots['sg'+s].classList.add('bad'); }   // 只标红错路段；对的不锁、不标绿
    }
    if(tBad) problems.push(MP.t('sb.pTerrain'));
    // 站上事件位
    var evBad=false;
    for(var j=0;j<N;j++){
      var stHere=occupant('st'+j,false), wantEv=null;
      if(stHere){ var m=D.events.filter(function(x){return x.anchor && x.anchor.kind==='station' && x.anchor.id===stHere;})[0]; if(m) wantEv=m.id; }
      var evHere=occupant('ev'+j,false), okE = evHere===wantEv || (!evHere && !wantEv);
      if(!okE){ evBad=true; badSlots.push('ev'+j); if(evHere) badTiles.push(evHere); slots['ev'+j].classList.add('bad'); }   // 只标红错事件位；对的不锁、不标绿
    }
    // 段上事件位
    for(var g=0;g<N-1;g++){
      var wantSeg=null, ms=D.events.filter(function(x){return x.anchor && x.anchor.kind==='segment' && x.anchor.seg===g;})[0]; if(ms) wantSeg=ms.id;
      var egHere=occupant('eg'+g,false), okG = egHere===wantSeg || (!egHere && !wantSeg);
      if(!okG){ evBad=true; badSlots.push('eg'+g); if(egHere) badTiles.push(egHere); slots['eg'+g].classList.add('bad'); }   // 只标红错段事件；对的不锁、不标绿
    }
    var distractorPlaced = D.events.some(function(x){ return x.anchor===null && tileSlot[x.id]; });
    D.events.forEach(function(x){ if(x.anchor===null && tileSlot[x.id]) badTiles.push(x.id); });   // 与本案无关却被放上去的卡：卡面也红
    if(evBad || distractorPlaced) problems.push(MP.t('sb.pEvent'));
    // 人头（经手人标记）
    var hdBad=false;
    D.heads.forEach(function(h){
      var target = h.target.kind==='station' ? stationSlotOf(h.target.id) : eventSlotOf(h.target.id);
      var placed = tileSlot[h.id];
      var ok = !!target && placed===target;
      if(!ok){ hdBad=true; if(placed){ badSlots.push(placed); badTiles.push(h.id); } }   // 只标红错人头；对的不锁定，可取回
    });
    if(hdBad) problems.push(MP.t('sb.pPersonnel'));

    if(problems.length===0){ onWin(); return; }
    sfx('wrong');
    badSlots.forEach(badFx);
    badTiles.forEach(badTileFx);
    syncSlotFilled();
    toast(problems.join(MP.t('sb.pSep')) + MP.t('sb.pSuffix'), true);
  }

  /* ===========================================================
     通车动画 + 交接
     =========================================================== */
  var train=$('train');
  function onWin(){
    sealed = true;
    markSeen('sbnote'); markSeen('scroll');   // 本卷机制已学会：下次不再复述分区提示
    var pd=document.getElementById('phDocs'); if(pd) pd.style.display='none';               // 收掉①/②提示
    var mp=document.querySelector('.page-hint.ph-map'); if(mp){ mp.textContent=MP.t('sb.restored'); mp.style.display=''; }   // ③提示位改显「复原无误。」（与「把它放回…」同位、不同时机）
    if(leaderSvg) leaderSvg.style.opacity='0';
    clearMarks(); clearAllTileMarks();
    Object.keys(slots).forEach(function(sk){ if(!occupant(sk,false) && !occupant(sk,true)) slots[sk].style.opacity='0'; });
    for(var i=0;i<N;i++){ if(slots['st'+i]) slots['st'+i].classList.add('ok'); }   // 站点点亮
    sfx('seal');
    var rb=$('btnReset'); if(rb) rb.style.display='none';
    if((D.doubts||[]).length) setTimeout(enterDoubt, 1100);   // 复原通车 → 疑点环节：道具架收起、本子升上来
    else setTimeout(function(){ rollUpMap(handoff); }, 1000);
  }
  /* ===========================================================
     疑点环节（用户 2026-12-02）：复原通车之后，道具架向下滑出收起，法官的本子从下面滑上来；
     把本子里的疑点纸条拖到地图上对应的道具（事件卡 / 桥隧 / 站名）旁边。target 为空的是扰乱纸条，应留在本子里。
     该贴的都贴上即自动判：全对 → 交回归档页；有错 → 第一次只说「有哪里不对」，之后把错的那几条标红。
     =========================================================== */
  var doubtAt = {}, doubtEls = {}, doubtTries = 0, doubtT = null, noteEl = null, doubtFin = false;
  function enterDoubt(){
    if(noteEl) return;
    var shelf=document.querySelector('.tray-shelf');
    var sr = shelf ? centerOf(shelf) : { x:350, y:860, w:500, h:240 };
    if(shelf) shelf.classList.add('away');
    Object.keys(tiles).forEach(function(id){ if(tiles[id].kind!=='station' && !tileSlot[id]) tiles[id].el.style.opacity='0'; });   // 还留在架上的（无关件）跟着架子一起收走
    var h=Math.max(sr.h, 300);
    noteEl=document.createElement('div'); noteEl.className='sb-note';
    noteEl.style.left=(sr.x-sr.w/2)+'px'; noteEl.style.top=(sr.y+sr.h/2-h)+'px'; noteEl.style.width=sr.w+'px'; noteEl.style.height=h+'px';
    noteEl.innerHTML='<div class="sb-note-hd">'+MP.L({zh:'手记', en:'Notes'})+'</div><div class="sb-note-bd" id="sbNoteBd"></div>';
    ($('sbPlane')||canvas).appendChild(noteEl);
    var bd=noteEl.querySelector('#sbNoteBd');
    D.doubts.forEach(function(dd){
      var home=document.createElement('div'); home.className='sb-slip-home'; home.dataset.id=dd.id; bd.appendChild(home);
      var el=document.createElement('div'); el.className='sb-slip'; el.dataset.id=dd.id; el.textContent=MP.L(dd.text);
      home.appendChild(el); doubtEls[dd.id]={ el:el, home:home };
      el.addEventListener('pointerdown', function(e){ slipDown(e, dd.id); });
    });
    void noteEl.offsetWidth; noteEl.classList.add('in'); sfx('riffle');
    var mp=document.querySelector('.page-hint.ph-map');
    if(mp){ mp.innerHTML=MP.L({ zh:'这几桩我都记下了……把<b>疑点</b>拖到图上对应的地方。', en:'I noted these down… drag each <b>doubt</b> to where it belongs on the map.' }); mp.style.display=''; }
  }
  function slipTargetAt(px, py){                       // 离指针最近的那处地图上的地方（站名、桥、隧道）
    var best=null, bd=120;
    Object.keys(tiles).forEach(function(id){
      var t=tiles[id]; if(t.kind==='head' || t.kind==='event' || !tileSlot[id]) return;   // 疑点贴在地图上:只认各站和桥、隧道,事件卡(车厢血迹等)旁边不设位置(用户 2026-12-10)
      var c=centerOf(t.el), dd=Math.hypot(px-c.x, py-c.y); if(dd<bd){ bd=dd; best=id; }
    });
    return best;
  }
  function slipPlace(sid){
    var o=doubtEls[sid], tid=doubtAt[sid], el=o.el;
    el.classList.remove('bad');
    if(!tid){ if(el.parentNode!==o.home){ o.home.appendChild(el); } el.classList.remove('on-map'); el.style.left=''; el.style.top=''; return; }
    if(el.parentNode!==tileLayer) tileLayer.appendChild(el);
    el.classList.add('on-map');
    var c=centerOf(tiles[tid].el), w=el.offsetWidth, mpR=centerOf(mapPanel);
    var x=Math.max(mpR.x-mpR.w/2+8, Math.min(mpR.x+mpR.w/2-w-8, c.x-w/2));
    el.style.left=x+'px'; el.style.top=(c.y+c.h/2+8)+'px';
  }
  function slipDown(e, sid){
    if(doubtFin || (e.button!=null && e.button!==0)) return;
    e.preventDefault();
    var o=doubtEls[sid], el=o.el, cr=canvas.getBoundingClientRect(), sc=cr.width/1920, r=el.getBoundingClientRect();
    var g={ sx:e.clientX, sy:e.clientY, ox:(e.clientX-r.left)/sc, oy:(e.clientY-r.top)/sc, moved:false, hov:null };
    function pt(ev){ return { x:(ev.clientX-cr.left)/sc, y:(ev.clientY-cr.top)/sc }; }
    function hot(id){ if(g.hov===id) return; if(g.hov && tiles[g.hov]) tiles[g.hov].el.classList.remove('slip-hot'); g.hov=id; if(id && tiles[id]) tiles[id].el.classList.add('slip-hot'); }
    function mv(ev){
      if(!g.moved && Math.hypot(ev.clientX-g.sx, ev.clientY-g.sy) < 4) return;
      var q=pt(ev);
      if(!g.moved){ g.moved=true; clearTimeout(doubtT); o.home.style.minHeight=(r.height/sc)+'px'; el.style.width=(r.width/sc)+'px'; tileLayer.appendChild(el); el.classList.add('on-map','dragging'); el.classList.remove('bad'); sfx('pickup', 'event', panX(q.x)); }
      el.style.left=(q.x-g.ox)+'px'; el.style.top=(q.y-g.oy)+'px';
      hot(slipTargetAt(q.x, q.y));
    }
    function up(ev){
      removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      hot(null); if(!g.moved) return;
      el.classList.remove('dragging'); el.style.width='';
      var q=pt(ev), tid=slipTargetAt(q.x, q.y);
      if(tid){ Object.keys(doubtAt).forEach(function(k){ if(k!==sid && doubtAt[k]===tid){ doubtAt[k]=null; slipPlace(k); } }); doubtAt[sid]=tid; sfx('drop', panX(q.x)); }
      else { doubtAt[sid]=null; sfx('lift', panX(q.x)); }
      slipPlace(sid);
      doubtSchedule();
    }
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }
  var doubtSig=null;
  function doubtSchedule(){
    clearTimeout(doubtT);
    var real=D.doubts.filter(function(x){ return x.target; }), n=Object.keys(doubtAt).filter(function(k){ return doubtAt[k]; }).length;
    if(n < real.length) return;
    var sig=JSON.stringify(doubtAt); if(sig===doubtSig) return;
    doubtT=setTimeout(function(){
      doubtSig=JSON.stringify(doubtAt);
      var wrong=D.doubts.filter(function(x){ return (doubtAt[x.id]||null) !== (x.target||null); });
      if(!wrong.length){ doubtDone(); return; }
      doubtTries++; sfx('wrong'); var mph=document.querySelector('.page-hint.ph-map'); if(mph) mph.style.display='none';   // 判词出在同一处：先把操作提示收掉
      if(doubtTries>1) wrong.forEach(function(x){ if(doubtAt[x.id]) doubtEls[x.id].el.classList.add('bad'); });
      toast(MP.L({ zh:'疑点都贴上了，可是<b>有哪里不对</b>。', en:'Every doubt is placed, and yet <b>something is off</b>.' }), true);
    }, 800);
  }
  function doubtDone(){
    if(doubtFin) return; doubtFin=true; sfx('seal');
    Object.keys(doubtEls).forEach(function(k){ if(doubtAt[k]) doubtEls[k].el.classList.add('ok'); });
    var mp=document.querySelector('.page-hint.ph-map'); if(mp) mp.style.display='none';
    setTimeout(function(){ rollUpMap(handoff); }, 1300);
  }
  /* 与卷二同一交接：卷起后滑出案卷总览，本卷字迹逐行上色，
     玩家点夹外任意处 → 卷宗滑回上方 → 转下一卷 / 终局。 */
  function handoff(skipFresh, instant){
    if(handoff.done) return; handoff.done = true;
    markComplete(D.volIndex);
    var go = function(){
      /* 卷末眼神过场由归档页引擎承担：写下待补播标记，回归档页先演过场，再落下一卷／终局 */
      try{ localStorage.setItem('missplaced_s'+SL+'_pendinter_v1', String(D.volIndex)); }catch(e){}
      if(sbRereadActive){
        // 重阅：播完卷四结局后回案卷总览（不跳下一卷/终局）。返回标记交给归档页 boot 消费。
        try{ localStorage.setItem(REREAD_RET_KEY, JSON.stringify({ returnVol: sbRereadReturn })); }catch(e){}
      } else {
      var ni=nextUnfinished(typeof VOLUMES!=='undefined'?VOLUMES.length:5);
      if(ni>=0){ try{ localStorage.setItem(CURV_KEY, String(ni)); }catch(e){} }
      }
      // 沙盘 BGM 淡出再换页，避免换页瞬间戛然而止（归档页补播眼神会静音留白，进卷五再淡入）
      var _b=$('bgm');
      if(_b && !_b.paused){
        var _from=_b.volume, _t0=performance.now();
        (function _f(){ var k=Math.min(1,(performance.now()-_t0)/650); try{ _b.volume=_from*(1-k); }catch(e){} if(k<1) requestAnimationFrame(_f); else { try{ _b.pause(); }catch(e){} __mpNav('archive','archive.html'); } })();
      } else {
        __mpNav('archive','archive.html');
      }
    };
    if(!sbRereadActive && !skipFresh){ wallFile(go); }   // 宗一改版:沙盘封缄直接回归档页,由归档页抬头看墙揭示本卷入簿(见 archive-multi wallSettle)
    else if(window.EventBook){   // 重阅/返回:旧路径(不做逐卷揭示)
      window.EventBook.open(go, (sbRereadActive||skipFresh) ? null : { case: window.MP_ACTIVE_CASE, vol: D.volIndex });
    } else if(window.DossierDock){
      DossierDock.after(go);
      DossierDock.open(D.volIndex, instant);                // instant：重阅返回瞬开、无弹出动效（总览本就开着）
      if(!sbRereadActive && !skipFresh) DossierDock.fresh(D.volIndex);   // 重阅/重阅返回时总览直接实色，不做由虚变实（仅首次封缄才上色）
    } else setTimeout(go, 400);
  }
  /* 卷末入簿(用户 2026-12-16:卷四收官画面有问题——原先是切黑换页,墙一出来文书已经全在格里):
     就在这一页收尾。本卷的文书从桌上一份份立起来,跟着镜头到墙前,再各自进格;点「继续」才换页去放卷末过场。 */
  function wallFile(go){
    var EB=window.EventBook, world=$('sbWorld'), wall=$('sbWall3d'), host=$('sbBoardBd'), reader=$('docsReader'), L=window.MP_LIFT;
    if(!EB || !EB.onWall || !EB.onWall() || !EB.wallChip || !world || !wall || !host || !reader || !L){ go(); return; }
    var done=function(){ try{ sessionStorage.setItem('mp_sb_filed','1'); }catch(e){} go(); };      // 归档页见到它就不再抬一遍墙
    canvas.classList.add('sb-filing');
    var mph=document.querySelector('.page-hint.ph-map'); if(mph) mph.style.display='none';
    var rp=centerOf(reader), x0=rp.x-rp.w/2, y0=rp.y-rp.h/2, layer=document.createElement('div'); layer.id='sbPapers';
    var els=DOCS.map(function(d,i){
      var box=document.createElement('div'); box.innerHTML=renderDoc(d);
      var el=box.querySelector('.paper'); if(!el) return null;
      el.style.left=(x0+i*4)+'px'; el.style.top=(y0+i*3)+'px'; el.style.width=(rp.w-30)+'px'; el.style.maxHeight='900px'; el.style.overflow='hidden';
      el._head=((d.title&&d.title.zh)||'').replace(/<[^>]+>/g,''); layer.appendChild(el); return el;
    }).filter(Boolean);
    world.appendChild(layer); reader.style.visibility='hidden'; var tb=$('docsTabs'); if(tb) tb.style.visibility='hidden';
    sfx('riffle');
    var t=L.lift(els);
    setTimeout(function(){ world.classList.add('tilt'); canvas.classList.add('sb-wall-on'); }, t.turnAt);
    EB.open(null, { case: window.MP_ACTIVE_CASE||1, vol: D.volIndex });
    var held=Array.prototype.slice.call(host.querySelectorAll('.eb-chip.eb-grow, .eb-chip.eb-pulse'));
    held.forEach(function(c){ c.style.animationDelay='0ms'; c.style.animationPlayState='paused'; });
    var release=function(c){ if(c && c.style.animationPlayState==='paused') c.style.animationPlayState='running'; };
    var T0=t.readyAt+260, GAP=190;
    els.forEach(function(el,i){ setTimeout(function(){
      var c=EB.wallChip(el._head) || (held[0]?EB.wallChip(held[0]):null);
      L.toCell(el, L.cellOf(wall, host, c?c.x:host.clientWidth/2, c?c.y:host.clientHeight/2, c?c.size:30), 800); sfx('paper');
      setTimeout(function(){ if(c) release(c.el); sfx('pin'); }, 740);
    }, T0+i*GAP); });
    setTimeout(function(){
      held.forEach(release); layer.remove(); canvas.classList.remove('sb-filing');
      var dn=$('sbLookDown'); if(dn) dn.textContent=MP.L({ zh:'继续', en:'Continue' })+' ▶';
      var say=$('sbSay'); if(say){ say.innerHTML=MP.L({ zh:'本卷文书已入簿——点方块可以重读', en:'Filed in the event book — click a tile to reread' }); say.classList.add('on'); }
      window.MP_SB_FILED=function(){ canvas.style.pointerEvents='none'; canvas.style.transition='opacity .5s ease'; canvas.style.opacity='0'; setTimeout(done, 520); };
    }, T0+els.length*GAP+1000);
  }
  function runTrain(done){
    // 沿地图铁路线（经各站点，行程序）行驶
    var pts=[]; for(var i=0;i<N;i++){ var p=pos['st'+i]; if(!p){ done(); return; } pts.push(p); }
    var segL=[], total=0, cum=[0];
    for(var i=0;i<pts.length-1;i++){ var L=Math.hypot(pts[i+1].x-pts[i].x, pts[i+1].y-pts[i].y); segL.push(L); total+=L; cum.push(total); }
    function at(dist){
      for(var i=0;i<segL.length;i++){ if(dist<=cum[i+1] || i===segL.length-1){ var t=segL[i]?(dist-cum[i])/segL[i]:0; return {x:pts[i].x+(pts[i+1].x-pts[i].x)*t, y:pts[i].y+(pts[i+1].y-pts[i].y)*t}; } }
      return pts[pts.length-1];
    }
    train.style.left=pts[0].x+'px'; train.style.top=pts[0].y+'px'; train.classList.add('run');
    sfx('whistle');
    var T=2900, t0=performance.now(), litIdx=0, steamT=0, doneCalled=false;
    function finish(){
      if(doneCalled) return; doneCalled=true;
      // 兜底收尾：点亮所有站、火车定位到终点（若动画被 rAF 暂停而未跑完）
      for(var i=0;i<N;i++) slots['st'+i].classList.add('ok');
      train.style.left=pts[pts.length-1].x+'px'; train.style.top=pts[pts.length-1].y+'px';
      done();
    }
    function frame(ts){
      var k=Math.min(1,(ts-t0)/T), e=k<0.5?2*k*k:1-Math.pow(-2*k+2,2)/2, dist=e*total;
      var p=at(dist); train.style.left=p.x+'px'; train.style.top=p.y+'px';
      while(litIdx<N && dist>=cum[litIdx]-4){ slots['st'+litIdx].classList.add('ok'); sfx('ting', litIdx, N, panX(pts[litIdx].x)); litIdx++; }
      if(ts-steamT>90){ steamT=ts; puff(p.x, p.y-16); }
      if(k<1) requestAnimationFrame(frame);
      else setTimeout(finish, 480);
    }
    requestAnimationFrame(frame);
    setTimeout(finish, T + 2200);   // 安全兜底：后台标签 rAF 暂停时，setTimeout 仍会触发，保证结算/交接不卡死
  }
  function puff(x,y){
    sfx('chuff', panX(x));
    var s=document.createElement('div'); s.className='steam';
    s.style.left=x+'px'; s.style.top=y+'px'; tileLayer.appendChild(s);
    var t0=performance.now();
    (function rise(ts){
      var k=Math.min(1,(ts-t0)/900);
      s.style.opacity=(0.7*(1-k)).toFixed(2);
      s.style.transform='translate(-50%,-50%) translateY('+(-38*k)+'px) scale('+(1+k*1.6)+')';
      if(k<1) requestAnimationFrame(rise); else s.remove();
    })(t0);
  }
  /* 通车结算面板 showWin() 已移除（此前从未被调用）：卷末结算改由「案卷总览」滑出（handoff）承担 */

  /* ---------- toast ---------- */
  var toastT;
  function toast(msg, bad){
    if(msg && typeof msg==='object') msg = (window.MP&&MP.L?MP.L(msg):'')||'';   // 双语对象兜底：不渲染成 [object Object]
    var t=$('toast'); t.innerHTML=msg; t.classList.toggle('bad', !!bad);
    t.classList.remove('show'); void t.offsetWidth; t.classList.add('show'); canvas.classList.add('sb-toasting');
    clearTimeout(toastT); toastT=setTimeout(function(){ t.classList.remove('show'); canvas.classList.remove('sb-toasting'); }, 2800);
  }

  /* ===========================================================
     启动
     =========================================================== */
  /* ---------- 卷四中途摆放存档（退出/返回后可续半成品；键沿用 PROG_KEY，按卷序号存） ---------- */
  function saveSb(){
    try{
      if(completedList().indexOf(D.volIndex) >= 0) return;   // 已完成的卷四不再存半成品
      var ts={}; Object.keys(tileSlot).forEach(function(id){ if(tiles[id] && tiles[id].kind!=='station' && tileSlot[id]) ts[id]=tileSlot[id]; });
      var noted=Object.keys(notedDocs).filter(function(k){ return notedDocs[k]; });
      var pr=JSON.parse(localStorage.getItem(PROG_KEY)||'{}');
      if(!noted.length && !Object.keys(ts).length){ if(D.volIndex in pr){ delete pr[D.volIndex]; localStorage.setItem(PROG_KEY, JSON.stringify(pr)); } return; }
      pr[D.volIndex]={ sb:true, tileSlot:ts, noted:noted };
      localStorage.setItem(PROG_KEY, JSON.stringify(pr));
    }catch(e){}
  }
  function restoreSb(){
    try{
      var pr=JSON.parse(localStorage.getItem(PROG_KEY)||'{}'); var data=pr[D.volIndex];
      if(!data || !data.sb) return;
      (data.noted||[]).forEach(function(docId){   // 恢复已速记：激活其瓦片(静默，不飞)、展开卡片栏
        if(notedDocs[docId]) return; notedDocs[docId]=true;
        if(!trayShown){ trayShown=true; var sh=document.querySelector('.tray-shelf'); if(sh) sh.classList.add('show'); }
        Object.keys(tiles).forEach(function(id){ if(itemDoc[id]===docId && !tiles[id].active) activateItem(id); });
      });
      if(data.tileSlot){ Object.keys(data.tileSlot).forEach(function(id){ if(tiles[id]) tileSlot[id]=data.tileSlot[id]; }); }   // 恢复摆放（随后的 measureAll 会把它们摆回槽位）
    }catch(e){}
  }

  buildRail();
  buildTiles();
  restoreSb();   // 须在 buildTiles 之后：先把速记/摆放状态填好
  buildDocs();   // 再建文书面板——首个文书即按恢复后的 notedDocs 正确渲染(不残留速记按钮)
  requestAnimationFrame(function(){ requestAnimationFrame(function(){ measureAll(); syncSlotFilled(); }); });
  // 布局/字体就绪后补测（首测可能在手写字体或缩放定型前跑，导致 home 坐标偏移）
  try{ if(document.fonts && document.fonts.ready) document.fonts.ready.then(function(){ measureAll(); }); }catch(e){}
  addEventListener('load', function(){ measureAll(); });
  setTimeout(measureAll, 350);
  /* 点空处（非卡片、非槽位）→ 取消选中 */
  canvas.addEventListener('click', function(e){
    if(!sel) return;
    if(e.target.closest && e.target.closest('.tray-shelf')){ if(retrieveToTray()) return; }
    if(e.target.closest && (e.target.closest('.tile') || e.target.closest('.slot'))) return;
    clearSel();
  });
  /* ===========================================================
     手卷（与卷二一致）：入场卷起 → 向左拖开 → 过 80% 自行铺完
     =========================================================== */
  var rollF = 0, rollOpen = false, rollDrag = false, rollSfxAt = 0, sealed = false;
  var ROLL_F0 = 0.03;                                 // 卷起时轴微露在盘内，才拓得住
  function setRoll(f){
    rollF = Math.max(ROLL_F0, Math.min(1, f));
    var mp = $('mapPanel'); if(!mp) return;
    var pct = ((1 - rollF) * 100).toFixed(3) + '%';
    mp.style.setProperty('--cl', pct);
    mp.style.setProperty('--rollL', pct);
    if(rollF > 0.08){ var h = $('sbScrollHint'); if(h) h.classList.add('gone'); }
    if(rollF >= 1 && !rollOpen) onRollOpen();
  }
  function tweenRoll(to, dur, after){
    rollDrag = false;
    var s = rollF, t0 = performance.now(), sfxAt = s, fired = false;
    function fin(){ if(fired) return; fired = true; setRoll(to); if(after) after(); }
    (function step(ts){
      var k = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      var f = s + (to - s) * e;
      if(Math.abs(f - sfxAt) > 0.06){ sfxAt = f; sfx('drag'); }
      setRoll(f);
      if(k < 1) requestAnimationFrame(step); else fin();
    })(performance.now());
    setTimeout(fin, dur + 160);                       // 后台标签 rAF 冻结兜底
  }
  function onRollOpen(){
    rollOpen = true;
    canvas.classList.remove('sb-scroll');
    var r = $('sbRoll'); if(r) r.classList.add('parked');
    var h = $('sbScrollHint'); if(h) h.classList.add('gone');
    sfx('spread');
    measureAll(); syncSlotFilled();
    setTimeout(function(){ toast(MP.t('sb.mapOpened')); }, 300);
  }
  function initRoll(){                                 // 不再做摊开动作：入场即全幅露出
    var roll = $('sbRoll'), h = $('sbScrollHint');
    rollOpen = true;
    canvas.classList.remove('sb-scroll');
    setRoll(1);
    if(roll) roll.classList.add('parked');
    if(h) h.classList.add('gone');
  }
  function initRollDrag(){
    var roll = $('sbRoll'), mp = $('mapPanel'); if(!roll || !mp) return;
    canvas.classList.add('sb-scroll');
    setRoll(ROLL_F0);
    roll.addEventListener('pointerdown', function(e){
      if(rollOpen) return; e.preventDefault(); rollDrag = true;
      try{ roll.setPointerCapture(e.pointerId); }catch(x){}
    });
    addEventListener('pointermove', function(e){
      if(!rollDrag || rollOpen) return;
      var r = mp.getBoundingClientRect(); if(!r.width) return;
      var f = 1 - (e.clientX - r.left) / r.width;
      if(Math.abs(f - rollSfxAt) > 0.05){ rollSfxAt = f; sfx('drag'); }
      setRoll(f);
      if(rollF > 0.8) tweenRoll(1, 520);
    });
    addEventListener('pointerup', function(){ rollDrag = false; });
  }
  function rollUpMap(after){ if(after) after(); }      // 不再做卷起动作

  /* 自动验收（与卷二一致，不再有验车按钮）：应放的牌全部落位即自行校验 */
  var autoT = null, lastCheckSig = null;
  function allPlaced(){
    for(var i = 0; i < N; i++){ if(!occupant('st' + i, false)) return false; }
    var need = (D.terrain || []).map(function(t){ return t.id; })
      .concat((D.events || []).filter(function(x){ return x.anchor; }).map(function(x){ return x.id; }),
              (D.heads || []).map(function(h){ return h.id; }));
    for(var k = 0; k < need.length; k++){ if(!tileSlot[need[k]]) return false; }
    return true;
  }
  /* 摆齐即显示「开始验证？」按钮，由玩家点击触发校验（不再自动验收）；缺一格则收起。 */
  function maybeAutoCheck(){
    clearTimeout(autoT);
    var btn = $('btnCheck'); if(btn) btn.style.display='none';          // 没有「开始验证」按钮了：摆齐即自动校验（同一摆法只判一次，改动后再判）
    if(sealed || !rollOpen || !allPlaced()) return;
    var sig = JSON.stringify(tileSlot);
    if(sig === lastCheckSig) return;
    autoT = setTimeout(function(){ if(sealed || !allPlaced()) return; lastCheckSig = JSON.stringify(tileSlot); check(); }, 1000);   // 摆齐后停一秒再判;这一秒里再动任何一件就取消重计(用户 2026-12-14)
  }

  $('btnReset').addEventListener('click', resetAll);
  if($('btnCheck')) $('btnCheck').addEventListener('click', function(){   // 点「开始验证？」→ 收起按钮并校验
    if(sealed || !allPlaced()) return;
    $('btnCheck').style.display='none'; check();
  });
  initRoll();                       // 入场：勘车图为卷起的手卷，向左拖开（必在上方 var 赋值之后）
  setTimeout(function(){ toast(D.meta.openToast); }, 500);

  /* 重阅：从案卷总览进入已通关的卷四 → 自动把瓦片全摆正、显示「开始验证」（不自动验收）；
     通关后照播卷四结局眼神过场 → 回到案卷总览（收尾见 handoff 的 go）。 */
  (function(){
    var rr=null; try{ var r=localStorage.getItem(REREAD_KEY); if(r) rr=JSON.parse(r); }catch(e){}
    if(rr && rr.vol===D.volIndex){
      try{ localStorage.removeItem(REREAD_KEY); }catch(e){}
      sbRereadActive=true; sbRereadReturn=rr.returnVol;
      var doSolve=function(){ try{ if(window.SANDBOX && SANDBOX.autoSolve) SANDBOX.autoSolve(); }catch(e){} syncSlotFilled(); maybeAutoCheck(); };
      requestAnimationFrame(function(){ requestAnimationFrame(doSolve); });
      setTimeout(doSolve, 450);   // 字体/布局定型后再摆一次，确保落位精准
    }
  })();

  /* 重阅「以往卷」后返回卷四：重阅按钮本在案卷总览上，故返回时总览须仍在屏幕中央——瞬开、不做弹出动效(它本就开着)。
     底板=玩家点重阅那一刻的桌面：
       · 卷四已通关 → 复原棋盘摆满 + 封缄态 + 瞬开总览(挂续接：收起总览→归档页补播卷四过场→下一卷/终局)；
       · 卷四半成品 → restoreSb 已还原半成品底板 + 瞬开只读总览(无续接，收起即回到离开那一步)。
     信号由归档页 finishReread(back===3) 写入 SBRET_KEY。
     本块在页面载入早期跑，可能早于 archive-catalog 初始化 DossierDock（els.tabs 未就绪→open 崩）→ 捕获后重试直到就绪。 */
  (function(){
    var ret=false; try{ if(localStorage.getItem(SBRET_KEY)){ localStorage.removeItem(SBRET_KEY); ret=true; } }catch(e){}
    if(!ret || sbRereadActive) return;                       // 非返回信号 / 正重阅卷四本卷 → 不介入
    var completed = completedList().indexOf(D.volIndex) >= 0;
    var done=false, tries=0;
    var finishRet=function(){
      if(done || !window.DossierDock) return;                // 等 DossierDock(archive-catalog) 就绪
      if(completed && (!window.SANDBOX || !window.SANDBOX.autoSolve)) return;   // 已通关卷还需自解钩子(IIFE 末尾)
      try{
        if(completed){
          window.SANDBOX.autoSolve();                        // 复原摆满（网格）
          sealed=true;
          clearMarks(); clearAllTileMarks();
          for(var i=0;i<N;i++){ if(slots['st'+i]) slots['st'+i].classList.add('ok'); }
          Object.keys(slots).forEach(function(sk){ if(!occupant(sk,false)&&!occupant(sk,true)) slots[sk].style.opacity='0'; });
          var pd=document.getElementById('phDocs'); if(pd) pd.style.display='none';
          var btn=$('btnCheck'); if(btn) btn.style.display='none';
          handoff(true, true);                               // 封缄态 + 瞬开总览 + 续接(go)；dock 未就绪会抛→重试
        } else {
          if(DossierDock.after) DossierDock.after(null);      // 半成品：收起总览即回半成品底板，无续接
          DossierDock.open(D.volIndex, true);                // 瞬开只读总览；dock 未就绪会抛→重试
        }
        done=true;
      }catch(e){ try{ handoff.done=false; }catch(x){} }        // dock 未就绪 → 不置 done，交给重试
    };
    (function w(){ if(done) return; finishRet(); if(!done && tries++<120) setTimeout(w, 90); })();
  })();

  /* ---------- 案卷总览（只读　archive-catalog.js） ---------- */
  var CAT = window.ArchiveCatalog;
  function catOpen(){ if(CAT){ clearSel(); CAT.open(D.volIndex); } }
  function catClose(){ if(CAT) CAT.close(); }
  function catIsOpen(){ return !!(CAT && CAT.isOpen()); }
  if($('catBtn')) $('catBtn').addEventListener('click', catOpen);
  if($('catClose')) $('catClose').addEventListener('click', catClose);
  if($('catOverlay')) $('catOverlay').addEventListener('click', function(e){ if(e.target===$('catOverlay')) catClose(); });

  /* ---------- 暂停菜单：音量滑杆 / 继续 / 返回主菜单 ---------- */
  function pauseIsOpen(){ var p=$('pause'); return !!(p && p.classList.contains('show')); }
  function getVol(){ var v=20; try{ v=parseInt(localStorage.getItem('missplaced_volume'),10); }catch(e){} return isNaN(v)?20:Math.max(0,Math.min(100,v)); }
  function getSfxVol(){ var v=80; try{ v=parseInt(localStorage.getItem('missplaced_sfx_volume'),10); }catch(e){} return isNaN(v)?80:Math.max(0,Math.min(100,v)); }
  function syncPauseVol(){
    var s=$('pauseVol'), num=$('pauseVolNum'); if(s){ var v=getVol();
      s.value=v; s.style.setProperty('--fill', v+'%'); if(num) num.textContent=v; }
    var s2=$('pauseSfx'), num2=$('pauseSfxNum'); if(s2){ var sv=getSfxVol();
      s2.value=sv; s2.style.setProperty('--fill', sv+'%'); if(num2) num2.textContent=sv; }
  }
  function applyVol(v){
    try{ localStorage.setItem('missplaced_volume', String(v)); }catch(e){}
    try{ var b=$('bgm'); if(b) b.volume = v/100*0.7; }catch(e){}
  }
  function openPause(){ var p=$('pause'); if(!p) return; clearSel(); syncPauseVol(); p.classList.add('show'); }
  function closePause(){ var p=$('pause'); if(p) p.classList.remove('show'); }
  var vs=$('pauseVol');
  if(vs) vs.addEventListener('input', function(){ var v=Math.max(0,Math.min(100,parseInt(vs.value,10)||0)); applyVol(v); syncPauseVol(); });
  var ss=$('pauseSfx');
  if(ss) ss.addEventListener('input', function(){ var v=Math.max(0,Math.min(100,parseInt(ss.value,10)||0));
    try{ localStorage.setItem('missplaced_sfx_volume', String(v)); }catch(e){}
    syncPauseVol();
    try{ if(window.SFX && SFX.knot) SFX.knot(3,6); }catch(e){} });
  /* 跨文档同步：其它页面改了两条推杆，本页的暂停菜单也跟着变 */
  window.addEventListener('storage', function(e){
    if(e && e.key && e.key!=='missplaced_volume' && e.key!=='missplaced_sfx_volume') return;
    syncPauseVol();
    if(e && e.key==='missplaced_sfx_volume') return;
    var b=$('bgm'); if(b){ var v=getVol(); try{ b.volume=v/100*0.7; }catch(x){}
      if(v<=0){ try{ b.pause(); }catch(x){} } else { try{ b.play(); }catch(x){} } }
  });
  if($('pauseResume')) $('pauseResume').addEventListener('click', closePause);
  if($('pauseHome')) $('pauseHome').addEventListener('click', function(){ if(typeof saveSb==='function') saveSb(); __mpNav('opening','opening.html'); });
  if($('pauseQuit')) $('pauseQuit').addEventListener('click', function(){ if(typeof saveSb==='function') saveSb(); __mpQuit(); });
  if($('pause')) $('pause').addEventListener('click', function(e){ if(e.target===$('pause')) closePause(); });

  /* ---------- Esc 分级：暂停开着→关暂停；总览开着→关总览；都没有→唤出暂停 ---------- */
  addEventListener('keydown', function(e){
    if(e.key!=='Escape') return;
    var tag=(e.target && e.target.tagName || '').toLowerCase();
    if(tag==='input'||tag==='textarea'||tag==='select') return;
    if(pauseIsOpen()){ closePause(); return; }
    if(catIsOpen()){ catClose(); return; }
    openPause();
  });
  /* 调试跳转键（1–5）已移除：沙盘页同样只保留 Esc，不再绑定任何调试按键。 */

  /* 调试钩子 */
  window.SANDBOX = { autoSolve: function(){
    if(!trayShown){ trayShown=true; var sh=document.querySelector('.tray-shelf'); if(sh) sh.classList.add('show'); }
    Object.keys(tiles).forEach(function(id){ if(tiles[id].kind!=='station' && !tiles[id].active) activateItem(id); });
    measureAll();
    D.order.forEach(function(id,i){ tileSlot[id]='st'+i; });
    D.terrain.forEach(function(t){ tileSlot[t.id]='sg'+t.seg; });
    D.events.forEach(function(ev){
      if(!ev.anchor){ tileSlot[ev.id]=null; }
      else if(ev.anchor.kind==='station'){ tileSlot[ev.id]='ev'+D.order.indexOf(ev.anchor.id); }
      else { tileSlot[ev.id]='eg'+ev.anchor.seg; }
    });
    D.heads.forEach(function(h){
      if(h.target.kind==='station'){ tileSlot[h.id]='st'+D.order.indexOf(h.target.id); }
      else { var ev=evById(h.target.id); tileSlot[h.id]= ev.anchor.kind==='segment' ? ('eg'+ev.anchor.seg) : ('ev'+D.order.indexOf(ev.anchor.id)); }
    });
    clearMarks(); clearAllTileMarks(); syncSlotFilled(); Object.keys(tiles).forEach(placeTileVisual); return 'solved';
  }, state:function(){ return tileSlot; },
  /* 跳步(调试面板):把当前这一步替玩家做完,一件一件放上去,再接原来的验证——不直接过关(用户 2026-12-12)。
     图还没复原 → 地名牌/事件卡/人头逐个落位,摆齐后照常自动校验;疑点环节 → 纸条逐张贴上,贴完照常判。 */
  step:function(){
    if(stepBusy) return 'busy';
    if(!rollOpen) return 'roll';
    var todo=[], i=0;
    if(!sealed){
      if(!trayShown){ trayShown=true; var sh=document.querySelector('.tray-shelf'); if(sh) sh.classList.add('show'); }
      Object.keys(tiles).forEach(function(id){ if(tiles[id].kind!=='station' && !tiles[id].active) activateItem(id); });
      measureAll();
      var want={};
      D.order.forEach(function(id,k){ want[id]='st'+k; });
      D.terrain.forEach(function(t){ want[t.id]='sg'+t.seg; });
      D.events.forEach(function(ev){ want[ev.id]= !ev.anchor ? null : ev.anchor.kind==='station' ? ('ev'+D.order.indexOf(ev.anchor.id)) : ('eg'+ev.anchor.seg); });
      D.heads.forEach(function(h){
        if(h.target.kind==='station') want[h.id]='st'+D.order.indexOf(h.target.id);
        else { var ev=evById(h.target.id); want[h.id]= ev.anchor.kind==='segment' ? ('eg'+ev.anchor.seg) : ('ev'+D.order.indexOf(ev.anchor.id)); }
      });
      clearMarks(); clearAllTileMarks();
      Object.keys(want).forEach(function(id){ if((tileSlot[id]||null)!==want[id] && !want[id]) todo.unshift(id); else if((tileSlot[id]||null)!==want[id]) todo.push(id); });   // 放错的无关件先撤下来
      if(!todo.length){ lastCheckSig=null; maybeAutoCheck(); return 'check'; }
      stepBusy=true;
      (function next(){
        if(sealed){ stepBusy=false; return; }
        if(i>=todo.length){ stepBusy=false; syncSlotFilled(); lastCheckSig=null; maybeAutoCheck(); return; }
        var id=todo[i++]; tileSlot[id]=want[id]; var el=tiles[id].el;
        el.style.transition='left .32s cubic-bezier(.3,.85,.3,1), top .32s cubic-bezier(.3,.85,.3,1)';
        placeTileVisual(id); syncSlotFilled(); sfx(want[id]?'drop':'lift');
        setTimeout(function(){ el.style.transition=''; }, 360);
        setTimeout(next, 240);
      })();
      return 'tiles';
    }
    if(noteEl && !doubtFin){
      D.doubts.forEach(function(dd){ if((doubtAt[dd.id]||null)!==(dd.target||null)){ if(dd.target) todo.push(dd); else todo.unshift(dd); } });
      if(!todo.length){ doubtSig=null; doubtSchedule(); return 'check'; }
      stepBusy=true; clearTimeout(doubtT);
      (function next(){
        if(doubtFin){ stepBusy=false; return; }
        if(i>=todo.length){ stepBusy=false; doubtSig=null; doubtSchedule(); return; }
        var dd=todo[i++], tid=dd.target||null;
        if(tid) Object.keys(doubtAt).forEach(function(k){ if(k!==dd.id && doubtAt[k]===tid){ doubtAt[k]=null; slipPlace(k); } });
        doubtAt[dd.id]=tid; slipPlace(dd.id); sfx(tid?'drop':'lift');
        setTimeout(next, 520);
      })();
      return 'doubts';
    }
    return false;
  } };
  var stepBusy=false;
})();
