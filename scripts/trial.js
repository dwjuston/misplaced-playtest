/* ===========================================================
   错置 / Misplaced — 质证法庭模块（举证式）  window.MP_TRIAL
   -----------------------------------------------------------
   宗五《最后的审判》卷二起的「法庭」玩法:证词逐句出 → 到破绽处卡住 →
   玩家翻证据夹举出矛盾那份 → 举对则破绽揭穿(惊堂木+盖戳)/控方点破/辩方反对攻防/推进,
   举错出定制或通用驳回、重试。源自已验证原型 prototypes/质证-prototype.html。

   由引擎 loadVolume 挂载:VOL.trial 存在即调 MP_TRIAL.mount(VOL.trial,{L,onDone})。
   末节(end)→ onDone() → 引擎走正常封缄→事件簿→过场→下一卷。

   trial 数据:
   {
     casno:{zh}, title:{zh},                 // 顶栏案号/场名
     endBtn:{zh},                            // 末节按钮(默认「退庭」)
     script:[ {who,name,role,text, brk?, end?} ],
     evidence:[ {id,title,from,body} ]
   }
   who ∈ pros(控方)/def(辩方)/judge(主审)/wit(证人);text/name/role/from/body/title
   可为 {zh,en} 或纯串(串内可含 <em> 高亮)。
   brk:{ id, prompt, answer:[evId], need?(=2 需两份), wrong:{evId→串 | _:通用},
         reveal:node, obj:{def, choices:[{t,ok,judge}]}, after:node }
   =========================================================== */
(function (w) {
  'use strict';

  var host = null, styleEl = null, data = null, onDone = null, L = null;
  var idx = 0, flaws = 0, total = 0, pendingBrk = null, usedForBrk = [];
  var AC = null;

  /* ---------- 推演记录(跨卷·按存档位):失误次数 + 抉择标记,供末卷分结局 ----------
     失误=举错证据、选了标 bad 的攻防、辩方反对时选了 ok:false。choice.set={键:值} 记抉择。
     节点可带 when:{键:值, missMax:n, missMin:n} —— 条件不满足即跳过(用来写分支)。trial.resetRun=true 的卷挂载时清零。 */
  function runKey() { var sl = '1'; try { var x = localStorage.getItem('missplaced_active_slot'); if (x === '1' || x === '2') sl = x; } catch (e) {} return 'missplaced_s' + sl + '_c' + (w.MP_ACTIVE_CASE || 5) + '_trialrun_v1'; }
  function runGet() { try { return JSON.parse(localStorage.getItem(runKey()) || '{}') || {}; } catch (e) { return {}; } }
  function runPut(o) { try { localStorage.setItem(runKey(), JSON.stringify(o)); } catch (e) {} }
  function runMiss() { var o = runGet(); o.miss = (o.miss || 0) + 1; runPut(o); }
  function runSet(kv) { var o = runGet(); for (var k in kv) o[k] = kv[k]; runPut(o); }
  function runOk(c) {
    if (!c) return true; var o = runGet(), m = o.miss || 0;
    for (var k in c) {
      if (k === 'missMax') { if (m > c[k]) return false; }
      else if (k === 'missMin') { if (m < c[k]) return false; }
      else if ((o[k] == null ? 0 : o[k]) !== c[k]) return false;
    }
    return true;
  }

  /* 双语/纯串解析:对象取当前语言,否则原样;串内 <em> 原样保留 */
  function T(x) {
    if (x == null) return '';
    if (typeof x === 'object') { try { return L ? L(x) : (x.zh || x.en || ''); } catch (e) { return x.zh || x.en || ''; } }
    return String(x);
  }

  /* ---------- 音效(WebAudio,无需素材) ---------- */
  function sfx(kind) {
    try {
      AC = AC || new (w.AudioContext || w.webkitAudioContext)(); var t = AC.currentTime;
      function tone(f, dur, type, g, at) {
        var o = AC.createOscillator(), ga = AC.createGain(); o.type = type || 'sine'; o.frequency.value = f;
        ga.gain.setValueAtTime(0, t + (at || 0)); ga.gain.linearRampToValueAtTime(g || .18, t + (at || 0) + .01);
        ga.gain.exponentialRampToValueAtTime(.0001, t + (at || 0) + dur);
        o.connect(ga).connect(AC.destination); o.start(t + (at || 0)); o.stop(t + (at || 0) + dur);
      }
      if (kind === 'break') { tone(150, .18, 'square', .22, 0); tone(90, .4, 'sine', .3, .04); tone(300, .12, 'triangle', .12, .02); }   // 惊堂木
      else if (kind === 'bad') { tone(220, .12, 'sawtooth', .1, 0); tone(180, .14, 'sawtooth', .1, .08); }
      else if (kind === 'good') { tone(520, .09, 'triangle', .12, 0); tone(690, .12, 'triangle', .12, .07); }
      else if (kind === 'gavel') { tone(120, .16, 'square', .25, 0); tone(80, .3, 'sine', .28, .05); }
    } catch (e) {}
  }

  /* ---------- 样式(仅注入一次,全部 #mpTrial 作用域) ----------
     构图复用卷末对谈幕(.talk):宿主自身挂 class「talk active show」,对话框/铭牌/台词直接吃 archive.html 里 .talk .tk-* 的样式;
     本模块只补:正义女神大厅背景、左控方/右辩方/中证人的剪影立绘、中央文书摊开位、举证与选项的交互件。
     挂在 #canvas(1920×1080 设计坐标)里,尺寸与对谈幕一致。 */
  var CSS = [
    '#mpTrial{z-index:115}',
    /* —— 屋子里的三种视线(引擎 __d2Court):ceil=仰头,庭审演在天花板上;room=低头,只留对话框,底下是桌面;wall=平视,整层让开,在墙上的事件簿里举证 —— */
    '#mpTrial.mt-court{background:transparent}',
    '#mpTrial.mt-court .mt-sky{position:absolute;inset:0;transition:transform 1.5s cubic-bezier(.65,0,.25,1),opacity 1.1s ease;will-change:transform}',
    '#mpTrial.mt-court .mt-sky .tk-bg{filter:brightness(.5) saturate(.55) contrast(1.1)}',
    '#mpTrial.mt-court .mt-sky::after{content:"";position:absolute;left:0;right:0;bottom:0;height:120px;pointer-events:none;',
    '  background:linear-gradient(180deg,rgba(18,12,8,0) 0%,rgba(18,12,8,.75) 55%,#3a2a1a 56%,#6a5236 62%,#2a1c10 70%,#120c08 100%)}',   /* 天花板与墙交界的一道线脚 */
    '#mpTrial.mt-room .mt-sky,#mpTrial.mt-wall .mt-sky{transform:translateY(-1100px);opacity:0;pointer-events:none}',
    '#mpTrial.mt-room .mt-top,#mpTrial.mt-room .flaws,#mpTrial.mt-wall .mt-top,#mpTrial.mt-wall .flaws{opacity:0}',
    '#mpTrial.mt-wall{pointer-events:none}',
    '#mpTrial.mt-wall .tk-box{opacity:0;pointer-events:none}',
    '#mpTrial .tk-box,#mpTrial .mt-top,#mpTrial .flaws{transition:opacity .5s ease}',
    '#mpTrial.mt-wall .mt-ask{bottom:26px;pointer-events:none}',
    '#mpTrial.mt-wall .mt-ask .mt-btn{display:none}',
    /* 自己去看事件簿的箭头:推演时在对话框右上(▼ 事件簿),屋里的台词时是(▲ 事件簿);到了墙上它挪到正下方,点一下回去。举证途中不出现。 */
    '#mpTrial .mt-look{display:none}',
    '@keyframes mt-need{0%,100%{box-shadow:0 0 0 0 rgba(242,196,96,0)}50%{box-shadow:0 0 0 5px rgba(242,196,96,.55),0 0 20px rgba(242,196,96,.6)}}',
    '#mpTrial.mt-court.mt-need:not(.mt-wall) .mt-look{animation:mt-need 1.4s ease-in-out infinite;border-color:#f2c460}',
    /* 收起来的文书卡(只是变透明)不许接鼠标;看墙的时候更不许——否则它隐形地压在格架正中,下面的纸捆点不到 */
    '#mpTrial .mt-docs:not(.show),#mpTrial .mt-docs:not(.show) *,#mpTrial.mt-wall .mt-docs,#mpTrial.mt-wall .mt-docs *{pointer-events:none!important}',
    '.mt-fly{position:fixed;z-index:9999;pointer-events:none;border-radius:3px;background:#efe6cf linear-gradient(180deg,rgba(154,122,78,.0) 0 14%,rgba(154,122,78,.35) 14% 15%,rgba(0,0,0,0) 15%);box-shadow:0 10px 26px rgba(0,0,0,.55),inset 0 0 0 1px #c3ac82;transition:left .62s cubic-bezier(.3,.7,.2,1),top .62s cubic-bezier(.3,.7,.2,1),width .62s cubic-bezier(.3,.7,.2,1),height .62s cubic-bezier(.3,.7,.2,1),opacity .3s ease}',
    '#mpTrial .mt-title-txt{position:absolute;left:0;right:0;top:0;bottom:0;z-index:9;display:flex;align-items:center;justify-content:center;font-size:66px;letter-spacing:20px;font-weight:700;color:#f3e3bd;text-shadow:0 0 26px rgba(242,162,58,.55),0 4px 10px rgba(0,0,0,.7);opacity:0;transition:opacity .9s ease;pointer-events:none}',
    'html.mp-ceil-on #mpTrial.mt-title .mt-title-txt{opacity:1}',
    '#mpTrial.mt-title .mt-sky,#mpTrial.mt-title .tk-box,#mpTrial.mt-title .mt-top,#mpTrial.mt-title .flaws,#mpTrial.mt-title .mt-look,#mpTrial.mt-title .mt-ask{opacity:0!important;pointer-events:none!important}',
    /* 邮管送件那一拍:整层不挡鼠标(好去点桌上的筒和纸),对话框、箭头都收起;读报时才重新接鼠标 */
    '#mpTrial.mt-court .mt-look{display:block;position:absolute;left:50%;transform:translateX(-50%);bottom:4px;z-index:8;pointer-events:auto;cursor:pointer;border:1px solid #9a7a3e;background:rgba(42,26,16,.92);color:#f0e4c8;font-family:inherit;font-size:18px;letter-spacing:3px;padding:6px 26px;border-radius:10px}',
    '#mpTrial.mt-court .mt-look:hover{background:#4a3120}',
    '#mpTrial.mt-court.mt-wall:not(.mt-look-on) .mt-look{display:none}',
    /* 箭头的位置跟着方向走:要去的那一面在下方→按钮在屏幕正下;在上方→按钮在屏幕正上 */
    '#mpTrial.mt-court.mt-want-room:not(.mt-look-on) .mt-look,#mpTrial.mt-court.mt-look-on:not(.mt-want-room) .mt-look{bottom:auto;top:14px}',
    '#mpTrial.mt-court.mt-wall.mt-look-on .mt-look{left:68.4%}',   // 看墙时挪到柜门上方,不压着格架顶上那排人名
    '#mpTrial .tk-bg{object-position:center 28%}',
    '#mpTrial .tk-tint{background:linear-gradient(180deg,rgba(22,19,48,.10),rgba(11,8,32,.50))}',
    /* 顶栏:案号场名(左上) + 破绽计分(右上) */
    '#mpTrial .mt-top{position:absolute;left:44px;top:30px;z-index:8;color:#f0dfb8;font-size:24px;letter-spacing:4px;text-shadow:0 2px 8px rgba(0,0,0,.75)}',
    '#mpTrial .mt-top small{display:block;font-size:14px;letter-spacing:5px;color:#d9b571;margin-top:7px}',
    '#mpTrial .flaws{position:absolute;right:48px;top:34px;z-index:8;display:flex;align-items:center;gap:12px;color:#f0dfb8;font-size:19px;letter-spacing:2px;text-shadow:0 2px 8px rgba(0,0,0,.75)}',
    '#mpTrial .pips{display:flex;gap:7px}',
    '#mpTrial .pip{width:16px;height:16px;border-radius:999px;border:2px solid #d9b571;background:rgba(0,0,0,.3);transition:background .3s}',
    '#mpTrial .pip.on{background:#b8392a;border-color:#e0a070;box-shadow:0 0 10px rgba(200,70,50,.8)}',
    /* 剪影立绘:控方居左、辩方居右(同对谈幕 tk-p 的位置与体量);证人/被告居中偏后,压在对话框之后 */
    '#mpTrial .mt-fig{position:absolute;bottom:64px;width:560px;height:820px;pointer-events:none;',   /* 不设 z-index:按 DOM 序压在对话框之下(同对谈幕 tk-p) */
    '  filter:brightness(.5) saturate(.6);transition:filter .45s ease,translate .45s ease,opacity .45s ease}',
    '#mpTrial .mt-fig svg{width:100%;height:100%;display:block;filter:drop-shadow(0 14px 30px rgba(0,0,0,.6))}',
    '#mpTrial .mt-fig.f-pros{left:-30px}',
    '#mpTrial .mt-fig.f-def{right:-30px}',
    '#mpTrial .mt-fig.f-wit{left:50%;margin-left:-230px;width:460px;height:700px;bottom:190px;opacity:0}',
    '#mpTrial .mt-fig.f-wit.here{opacity:1}',
    '#mpTrial .mt-fig.on{translate:0 -12px}',
    /* 影子:投在天花板上的深色剪影,靠一圈暖光从暗底上显出来;说话的那个光更亮 */
    '#mpTrial .mt-fig img{width:100%;height:100%;object-fit:contain;object-position:50% 100%;display:block;filter:brightness(.55) drop-shadow(0 0 14px rgba(242,162,58,.38));transition:filter .35s ease}',
    '#mpTrial .mt-fig.on img{filter:brightness(.7) drop-shadow(0 0 22px rgba(242,162,58,.9))}',
    '#mpTrial .mt-fig.f-judge{left:50%;margin-left:-170px;width:340px;height:440px;bottom:600px}',
    '#mpTrial .mt-fig.f-chair{left:50%;margin-left:-190px;width:380px;height:560px;bottom:200px;opacity:.75;transition:opacity .4s ease}',
    '#mpTrial.has-wit .mt-fig.f-chair{opacity:0}',
    '#mpTrial .mt-fig.f-wit{transition:opacity .4s ease}',
    '#mpTrial.mt-court .mt-sky .tk-bg{filter:none}',
    /* 天花板本身是屋子里真的那一面(引擎里的 #d2Ceil);这里只叠剪影,等镜头真转到天花板(html.mp-ceil-on)才显出来 */
    '#mpTrial.mt-court .mt-sky .tk-bg,#mpTrial.mt-court .tk-tint,#mpTrial.mt-court .tk-vig{display:none}',
    '#mpTrial.mt-court .mt-sky{transition:opacity .6s ease;transform:none!important}',
    'html:not(.mp-ceil-on) #mpTrial.mt-court .mt-sky{opacity:0;pointer-events:none}',
    /* 推演的对话框、标题、箭头也一样:镜头转完、正对天花板了才出来(屋里的台词不受影响) */
    '#mpTrial.mt-court .tk-box,#mpTrial.mt-court .mt-top,#mpTrial.mt-court .flaws,#mpTrial.mt-court .mt-ask{transition:opacity .45s ease}',
    'html:not(.mp-ceil-on) #mpTrial.mt-court:not(.mt-room):not(.mt-wall) .tk-box,html:not(.mp-ceil-on) #mpTrial.mt-court:not(.mt-room):not(.mt-wall) .mt-top,html:not(.mp-ceil-on) #mpTrial.mt-court:not(.mt-room):not(.mt-wall) .flaws,html:not(.mp-ceil-on) #mpTrial.mt-court:not(.mt-room):not(.mt-wall) .mt-ask,html:not(.mp-ceil-on) #mpTrial.mt-court:not(.mt-room):not(.mt-wall) .mt-look{opacity:0;pointer-events:none}',
    '#mpTrial.mt-court .mt-sky::after{display:none}',
    '#mpTrial.mt-court .tk-floor{display:none}',
    /* 中央文书摊开位(对谈幕 tk-docs 的位置):举对的文书 / 当庭提交的证物摊在这里 */
    '#mpTrial .mt-docs{position:absolute;left:0;right:0;top:92px;bottom:338px;z-index:5;display:flex;justify-content:center;align-items:flex-start;gap:56px;',
    '  pointer-events:none;opacity:0;transform:translateY(14px);transition:opacity .4s ease,transform .4s ease}',
    '#mpTrial .mt-docs.show{opacity:1;transform:none}',
    '#mpTrial .mt-card{pointer-events:auto;width:600px;max-height:100%;overflow:auto;box-sizing:border-box;padding:26px 34px 30px;color:var(--ink);',
    '  background:radial-gradient(150% 120% at 50% -10%,rgba(255,248,229,.55),rgba(255,248,229,0) 55%),linear-gradient(168deg,#f2e7ca 0%,#e6d5ac 60%,#dcc594 100%);',
    '  border:2px solid #6b5331;box-shadow:0 0 0 5px #241a0f,0 0 0 7px #6b5331,0 26px 54px rgba(0,0,0,.6)}',
    '#mpTrial .mt-docs.pair .mt-card{width:560px}',
    '#mpTrial .mt-card h4{margin:0 0 14px;padding-bottom:12px;border-bottom:1px solid rgba(75,58,33,.4);font-size:27px;font-weight:700;letter-spacing:2px;color:#3d2f1d}',
    '#mpTrial .mt-card .tx{font-size:21px;line-height:1.75;white-space:pre-line;color:#2e2416}',
    /* 台词:对谈幕字号 37px 偏大,庭审句子长 → 起步 32px,溢出再逐级缩 */
    '#mpTrial .tk-line{font-size:32px;overflow:hidden}',
    '#mpTrial .tk-line em{font-style:normal;color:#9a2f22;font-weight:700}',
    '#mpTrial .tk-line.hide{visibility:hidden}',
    /* 续接提示(对话框右下,点画面任意处继续) */
    '#mpTrial .mt-next{position:absolute;right:34px;bottom:20px;z-index:7;font-size:22px;color:#6b5331;opacity:0;animation:tkbob 1.4s ease-in-out infinite;pointer-events:none}',
    '#mpTrial .mt-next.on{opacity:.8}',
    '#mpTrial.turn-def .mt-next{right:auto;left:34px}',
    /* 对话框上方的提问/操作条:举证提示 + 按钮;攻防设问;末节退庭 */
    '#mpTrial .mt-ask{position:absolute;left:50%;bottom:330px;transform:translateX(-50%);z-index:7;display:none;align-items:center;gap:18px;white-space:nowrap}',
    '#mpTrial .mt-ask.on{display:flex}',
    '#mpTrial .mt-q{font-size:21px;letter-spacing:1px;color:#f6e3b8;background:rgba(36,20,10,.84);border:1px solid #b8392a;padding:12px 24px;border-radius:999px;box-shadow:0 8px 22px rgba(0,0,0,.5);white-space:normal;max-width:1100px}',
    '#mpTrial .mt-q.plain{border-color:#9a7a3e}',
    '#mpTrial .mt-q.hint{border-color:#d2ad62;background:rgba(58,40,14,.92);color:#ffe9b0}',
    /* 熄屏以后出在黑底上的字(node.black):推演的人看不到的后事 */
    '.mt-black{position:fixed;inset:0;z-index:9500;background:#000;opacity:0;transition:opacity 1.4s ease;cursor:pointer;display:flex;align-items:center;justify-content:center;font-family:"NanoOldSong","Songti SC","STSong","SimSun","Noto Serif CJK SC",serif}',
    '.mt-black.on{opacity:1}',
    '.mt-black .bk-in{max-width:min(980px,78vw);text-align:center;opacity:0;transition:opacity .9s ease}',
    '.mt-black .bk-in.show{opacity:1}',
    '.mt-black .bk-yr{font-size:20px;letter-spacing:10px;color:#8f7a4e;margin-bottom:26px}',
    '.mt-black .bk-tx{font-size:30px;line-height:1.9;letter-spacing:2px;color:#e9dcbc}',
    '#mpTrial.mt-visit .tk-box,#mpTrial.mt-visit .mt-top,#mpTrial.mt-visit .flaws,#mpTrial.mt-visit .mt-look{visibility:hidden}',
    '#mpTrial .mt-btn{cursor:pointer;border:1px solid #6b5331;font-family:inherit;font-size:21px;letter-spacing:3px;padding:13px 30px;border-radius:999px;',
    '  background:linear-gradient(#d2ad62,#9a7a3e);color:#241a0f;box-shadow:0 0 0 3px #241a0f,0 10px 22px rgba(0,0,0,.5);transition:transform .1s}',
    '#mpTrial .mt-btn:hover{transform:translateY(-1px);filter:brightness(1.06)}',
    /* 选项:沿用对谈幕 tk-choices,控方在左 → 左对齐 */
    '#mpTrial .tk-choices{left:72px;right:72px;align-items:flex-start}',
    '#mpTrial .tk-choice{text-align:left;font-size:27px}',
    /* 举对的震动/描红 */
    '#mpTrial .tk-box.shake{animation:mpshk .42s}',
    '@keyframes mpshk{0%,100%{transform:none}18%{transform:translateX(-8px)}36%{transform:translateX(7px)}54%{transform:translateX(-5px)}72%{transform:translateX(3px)}}',
    '#mpTrial .tk-box.broke{box-shadow:inset 0 0 38px rgba(154,47,34,.25),0 0 0 6px #241a0f,0 0 0 8px #9a2f22,0 0 26px rgba(154,47,34,.6)}',
    '#mpTrial .toast{position:absolute;left:50%;top:96px;transform:translateX(-50%);background:#2a1a10;color:#f0e4c8;border:1px solid #9a7a3e;',
    '  padding:12px 26px;border-radius:999px;font-size:19px;opacity:0;transition:opacity .2s;pointer-events:none;z-index:40;max-width:1100px;text-align:center}',
    '#mpTrial .toast.show{opacity:1}#mpTrial .toast.bad{border-color:#9a2f22;background:#3a1510}#mpTrial .toast.good{border-color:#4a6a3a;background:#13240f}',
    '#mpTrial .stamp{position:absolute;left:50%;top:40%;transform:translate(-50%,-50%) rotate(-14deg);',
    '  font-size:96px;font-weight:900;letter-spacing:18px;color:#b8392a;border:8px double #b8392a;',
    '  padding:10px 40px 10px 58px;border-radius:12px;opacity:0;pointer-events:none;z-index:50;text-shadow:0 2px 6px rgba(0,0,0,.35);background:rgba(241,216,208,.22)}',
    '#mpTrial .stamp.go{animation:mpstamp .72s cubic-bezier(.2,.85,.2,1) forwards}',
    '@keyframes mpstamp{0%{opacity:0;transform:translate(-50%,-50%) rotate(-14deg) scale(2.6)}',
    '  16%{opacity:1;transform:translate(-50%,-50%) rotate(-14deg) scale(1)}72%{opacity:1;transform:translate(-50%,-50%) rotate(-14deg) scale(1)}',
    '  100%{opacity:0;transform:translate(-50%,-50%) rotate(-14deg) scale(1.08)}}'
  ].join('');

  var BAD = ['与本案无关。请出示能证明此点的卷宗。', '这份驳不倒证人的话。再看看。', '审判长:请出示相关证据,勿浪费庭审时间。'];
  function $(id) { return host.querySelector('#' + id); }
  function el(tag, cls) { var e = document.createElement(tag); if (cls) e.className = cls; return e; }

  /* ---------- 剪影立绘(按身份配色;日后可逐个替换为真立绘) ---------- */
  /* 当前说话人提亮,其余压暗。主审/书记员不占立绘位(只出铭牌)。证人位:有证人发言才现身,并一直留到本场结束。 */
  function highlightSpeaker(who) {
    if (!host) return;
    ['pros', 'def', 'wit'].forEach(function (r) {
      var f = host.querySelector('.mt-fig.f-' + r); if (f) f.classList.toggle('on', r === who);
    });
    var fj = host.querySelector('.mt-fig.f-judge'); if (fj) fj.classList.toggle('on', who === 'judge');
    if (who === 'wit') { var w0 = host.querySelector('.mt-fig.f-wit'); if (w0) w0.classList.add('here'); host.classList.add('has-wit'); }
  }

  function renderPips() {
    var fb = host && host.querySelector('.flaws'); if (fb) fb.style.display = total > 0 ? '' : 'none';   // 无举证(纯对话卷,如卷一缉捕开场)隐藏破绽计分
    var box = $('mpPips'); if (!box) return; box.innerHTML = '';
    for (var i = 0; i < total; i++) { var p = el('span', 'pip' + (i < flaws ? ' on' : '')); box.appendChild(p); }
    $('mpFlawTxt').textContent = flaws + ' / ' + total + ' 已揭';
  }
  /* 台词过长时逐级缩字,保证落在对话框里 */
  function fitLine(ln) {
    var sz = 32; ln.style.fontSize = sz + 'px';
    while (sz > 22 && ln.scrollHeight > ln.clientHeight + 1) { sz -= 1; ln.style.fontSize = sz + 'px'; }
  }
  /* 视线:屋里的台词(role=隔离室 或 scene:'room')低头;其余都是推演,仰头看天花板;举证时平视墙。无屋子(引擎没给 __d2Court)时什么都不做。 */
  var inCourt = false;
  var wanted = 'room', looking = false;   // wanted=流程此刻要的视线;looking=玩家自己点箭头去看墙了
  function lookSync() {
    var b = $('mpLook'); if (!b) return;
    b.textContent = looking ? (wanted === 'room' ? '回到桌面 ▼' : '▲ 回到推演') : (wanted === 'room' ? '▲ 事件簿' : '事件簿 ▼');
    host.classList.toggle('mt-want-room', wanted === 'room');
    host.classList.toggle('mt-look-on', looking);
  }
  function pose(p, fromLook) {
    if (!inCourt || !host) return;
    if (!fromLook) { if (p !== 'wall') wanted = p; looking = false; }
    host.classList.toggle('mt-room', p === 'room'); host.classList.toggle('mt-wall', p === 'wall');
    lookSync();
    try { w.__d2Court.pose(p); } catch (e) {}
  }
  function lookToggle() {
    if (!inCourt) return;
    var EB = w.EventBook;
    if (EB && EB.isPresenting && EB.isPresenting()) { EB.endPresent(); var m = document.getElementById('eb-modal'); if (m) m.classList.remove('show'); looking = false; pose(wanted, true); return; }   // 举证途中点「回到推演」:收起举证,问题还挂着
    if (pendingBrk && !looking) { openBook(); return; }                                                                // 有待举的证:「事件簿 ▼」直接进举证
    looking = !looking; pose(looking ? 'wall' : wanted, true);
  }
  function isRoom(node) { return node && (node.scene === 'room' || T(node.role) === '隔离室'); }
  var WIT_IMG = { '丰塔纳': 'shadow_fontana', '帕里佐罗': 'shadow_palizzolo' };
  function showLine(node) {
    pose(isRoom(node) ? 'room' : 'ceil');
    if (node.who === 'wit') { var wi = $('mpWitImg'); if (wi) wi.src = 'assets/' + (WIT_IMG[T(node.name)] || 'shadow_witness') + '.png'; }
    if (node.seat === 'empty') { var w1 = host.querySelector('.mt-fig.f-wit'); if (w1) w1.classList.remove('here'); host.classList.remove('has-wit'); }   // 证人席空着:只剩那把椅子
    var def = node.who === 'def';
    host.classList.toggle('turn-def', def);
    host.classList.toggle('turn-leri', def);                    // 对谈幕的右侧台词排版(.talk.turn-leri .tk-line)
    var plate = $('mpPlate'); plate.className = 'tk-plate' + (def ? ' leri' : '');
    $('mpName').textContent = T(node.name);
    $('mpRole').textContent = T(node.role) || ROLE[node.who] || '';
    var ln = $('mpLine'); ln.classList.remove('hide'); ln.innerHTML = T(node.text); fitLine(ln);
    highlightSpeaker(node.who);
  }
  /* who:'leon'=莱昂自己的话(心里的盘算、屋里的动作):名牌在审判长那一侧,不点亮任何一个剪影。
     原先记成 'def',名牌落在辩方那边,可他是在替控方找证据(用户 2026-12-21)。 */
  var ROLE = { pros: '检 方', def: '辩 方', judge: '重罪法院', wit: '证 人', clerk: '书 记', leon: '' };
  function toast(msg, kind) {
    var t = $('mpToast'); t.textContent = msg; t.className = 'toast show ' + (kind || '');
    clearTimeout(t._h); t._h = setTimeout(function () { t.className = 'toast'; }, 3400);   // 举错的提示原先 1.7 秒,没看完就没了,加一倍(用户 2026-12-21)
  }
  function mkbtn(txt, fn) { var b = el('button', 'mt-btn'); b.textContent = txt; if (fn) b.onclick = function (e) { e.stopPropagation(); fn(); }; return b; }

  /* ---------- 交互件:点画面继续 / 上方提问条 / 框内选项 ---------- */
  var waitFn = null;
  function clearAct() {
    waitFn = null;
    $('mpNext').classList.remove('on');
    var ask = $('mpAsk'); ask.innerHTML = ''; ask.classList.remove('on');
    var ch = $('mpChoices'); ch.innerHTML = ''; ch.classList.remove('on');
    $('mpLine').classList.remove('hide');
  }
  function waitClick(fn) { clearAct(); waitFn = fn; $('mpNext').classList.add('on'); }
  function ask(qText, plain) {
    var ask = $('mpAsk'); ask.innerHTML = ''; ask.classList.add('on');
    if (qText) { var q = el('span', 'mt-q' + (plain ? ' plain' : '')); q.innerHTML = qText; ask.appendChild(q); }
    return ask;
  }
  function showChoices(list, onChoose) {   // 选项放进对话框,替换台词位
    var ch = $('mpChoices'); ch.innerHTML = ''; ch.classList.add('on'); $('mpLine').classList.add('hide');
    list.forEach(function (c) {
      var b = el('div', 'tk-choice'); b.textContent = T(c.t);
      b.onclick = function (e) { e.stopPropagation(); if (ch.classList.contains('picking')) return;   // 先在圆圈里打上勾,再往下走(用户 2026-12-14)
        ch.classList.add('picking'); b.classList.add('picked'); setTimeout(function () { ch.classList.remove('picking'); onChoose(c); }, 320); };
      ch.appendChild(b);
    });
  }

  /* ---------- 中央文书位 ---------- */
  function showDocs(list) {   // list:[{head,text}]
    var box = $('mpDocs'); box.innerHTML = '';
    list = (list || []).filter(Boolean);
    if (!list.length) { box.classList.remove('show', 'pair'); return; }
    box.classList.toggle('pair', list.length > 1);
    list.forEach(function (d) {
      var c = el('div', 'mt-card');
      var h = el('h4'); h.textContent = d.head || ''; c.appendChild(h);
      var tx = el('div', 'tx'); if (w.EventBook && w.EventBook.rich) tx.innerHTML = w.EventBook.rich(d.text || ''); else tx.textContent = d.text || ''; c.appendChild(tx);   // 文书里的小标题(<b>)真加粗
      box.appendChild(c);
    });
    void box.offsetWidth; box.classList.add('show');
  }
  function hideDocs() { var box = $('mpDocs'); if (box) { box.classList.remove('show'); } }
  function docOf(head) {
    var d = w.EventBook && w.EventBook.docByHead ? w.EventBook.docByHead(head) : null;
    return d || { head: head, text: '' };
  }

  /* 邮管送件(屋里的真事):镜头在桌面,对话框收起;筒到→玩家点筒→纸落桌→玩家点纸,才摊开读;再点一下放下,接着往下演。 */
  function titleBeat(node) {
    pose('ceil'); hideDocs(); host.classList.add('mt-title');
    var t = $('mpTitle'); if (t) t.textContent = T(node.title);
    var done = false, go = function () { if (done) return; done = true; clearInterval(iv); host.classList.remove('mt-title'); idx++; step(); };
    var seen = 0, iv = setInterval(function () {   // 镜头到位后停两秒多,自己往下走;也可以点一下
      if (!host || !host.parentNode) { clearInterval(iv); return; }
      if (!inCourt || document.documentElement.classList.contains('mp-ceil-on')) { if (++seen > 13) go(); }
    }, 200);
    waitClick(go);
  }
  /* 黑底上的字:屏幕先全黑,字一段一段出;点一下走一段。连着几段都是 black 就一直黑着;
     带 end 的那一段点过去直接收场(不出「闭庭」按钮),黑幕多留一会儿再褪。 */
  var blackEl = null;
  function blackBeat(node) {
    hideDocs();
    var fresh = !blackEl, lock = true;
    if (fresh) {
      blackEl = el('div', 'mt-black'); blackEl.innerHTML = '<div class="bk-in"><div class="bk-yr"></div><div class="bk-tx"></div></div>';
      document.body.appendChild(blackEl); void blackEl.offsetWidth; blackEl.classList.add('on');
    }
    var me = blackEl, inn = me.querySelector('.bk-in'); inn.classList.remove('show');
    setTimeout(function () {
      if (blackEl !== me) return;
      var yr = T(node.role) || '', tx = T(node.text); me.querySelector('.bk-yr').textContent = tx.indexOf(yr) === 0 ? '' : yr; me.querySelector('.bk-tx').innerHTML = tx;   // 正文开头已经写了年份的,上面不再重复标一遍
      inn.classList.add('show'); setTimeout(function () { lock = false; }, 1100);
    }, fresh ? 1700 : 950);
    me.onclick = function (e) {
      e.stopPropagation(); if (lock) return; lock = true;
      if (node.end) { inn.classList.remove('show'); blackEl = null; setTimeout(function () { finish(); setTimeout(function () { me.classList.remove('on'); setTimeout(function () { me.remove(); }, 1500); }, 900); }, 950); return; }
      idx++; step();
    };
  }
  /* 屋里来人(node.visit=[{who:'v'|'l'|'n', name, por, text, prop, propOff, reveal, when}]):借门口来人那一套画面,谁说话换谁的肖像。 */
  function visitBeat(node) {
    if (!(w.MP_VISIT && w.MP_VISIT.talk)) { idx++; step(); return; }
    pose('room'); hideDocs(); host.classList.add('mt-visit');
    var lines = node.visit.filter(function (l) { return !l.when || runOk(l.when); }).map(function (l) { var o = {}; for (var k in l) o[k] = l[k]; o.name = T(l.name); o.text = T(l.text); return o; });
    w.MP_VISIT.talk({ lines: lines,
      onLine: function (l) { if (l.reveal && w.EventBook && w.EventBook.revealPerson) w.EventBook.revealPerson(l.reveal); },
      onDone: function () { if (!host) return; host.classList.remove('mt-visit'); idx++; step(); } });
  }
  function step() {
    var node = data.script[idx]; if (!node) { finish(); return; }
    if (node.when && !runOk(node.when)) { idx++; step(); return; }   // 分支:条件不满足的节点跳过
    clearAct();
    if (blackEl && !node.black) { var b0 = blackEl; blackEl = null; b0.classList.remove('on'); setTimeout(function () { b0.remove(); }, 1500); }
    if (node.black) { blackBeat(node); return; }
    if (node.visit) { visitBeat(node); return; }
    if (node.reveal && w.EventBook && w.EventBook.revealPerson) w.EventBook.revealPerson(node.reveal);   // 此人露面:事件簿里他的牌子翻过来
    if (node.title) { titleBeat(node); return; }   // 推演的片头:镜头到天花板后,屏幕正中只出几个字
    showLine(node);
    if (node.deliver && w.EventBook && w.EventBook.deliver) node.deliver.forEach(function (d) { w.EventBook.deliver(d); });   // 节点级送证:辩方当庭提交的件(如突尼斯收据)即录进事件簿
    if (node.deliver && node.deliver.length) showDocs(node.deliver.map(function (d) { return { head: d.head, text: d.text }; }));   // 当庭提交的证物摊在中间
    else if (node.show) showDocs(node.show.map(function (h) { return typeof h === 'string' ? docOf(h) : h; }));   // 当庭念一份卷里已有的文书:摊在中间,不用玩家举
    else hideDocs();
    if (node.end) {
      if (data.cutEnd) { waitClick(finish); return; }   // 被屋里的事打断:不出场末那行字和按钮,点过去就回屋里(宗五,用户 2026-12-21)
      var a = ask(T(data.endLabel) || '— 本场质证完 —', true);
      a.appendChild(mkbtn(T(data.endBtn) || '退庭', finish));
      return;
    }
    if (node.choices) { renderChoices(node); return; }   // 攻防/抉择节点:控方选择追问,证人/法官应答
    if (node.brk) {
      pendingBrk = node.brk; usedForBrk = []; brkMiss = 0; clearTimeout(nudgeT);
      var a2 = ask('⚑ ' + T(node.brk.prompt));
      if (inCourt) host.classList.add('mt-need');   // 推演里不另出按钮:屏幕下方那枚「事件簿 ▼」亮起来,点它就到墙上举证
      else a2.appendChild(mkbtn('翻开事件簿举证', openBook));
    } else {
      waitClick(function () { idx++; step(); });
    }
  }
  /* 独立抉择节点:设问句留在台词位上方的提问条,选项进对话框 → 播该选项的 reply(可多句) → 继续进下一节。
     choice = { t:选项文案, reply?:节点|节点数组(缺省直接继续), deliver?:[{no,vol,head,text,cell}](问得好→攒弹药录进事件簿), sfx? }
     一好一糟:好选项给 deliver(把证人松口/被告锁死记成庭审纪要,供后卷举证);糟选项给法官驳回/被搅浑的 reply、不 deliver。 */
  function renderChoices(node) {
    ask(T(node.text), true);
    showChoices(node.choices, function (c) {
      if (c.set) runSet(c.set); if (c.bad) runMiss();
      if (c.deliver && w.EventBook && w.EventBook.deliver) c.deliver.forEach(function (d) { w.EventBook.deliver(d); });   // 攒弹药:好选项把纪要录进事件簿
      sfx(c.sfx || 'gavel');
      var replies = c.reply ? (Array.isArray(c.reply) ? c.reply : [c.reply]) : [];
      var ri = 0;
      (function playReply() {
        if (ri >= replies.length) { if (!c.retry) idx++; step(); return; }   // retry:这一项走不通,回到原题重选
        clearAct(); showLine(replies[ri++]);
        waitClick(playReply);
      })();
    });
  }
  /* 举证=事件簿从顶上摊开(present 模式),从里面出示矛盾那份。裁定由 onPick 返回:
     true=举对且足量→事件簿收起、庭上揭穿,所举文书摊到中央文书位;字符串=驳回/提示文案,留庭继续(事件簿内 toast)。 */
  var picked = [];
  function openBook() {
    var brk = pendingBrk; if (!brk) return;
    if (!(window.EventBook && window.EventBook.present)) { showLine({ who: 'judge', name: '审判长', text: '（事件簿未就绪，无法举证。）' }); return; }
    pose('wall'); looking = true; lookSync();   // 举证途中也留着「▲ 回到推演」:不想举了可以先回去
    window.EventBook.present({ prompt: T(brk.prompt), focus: brk.focus || null, quiet: inCourt, onPick: function (h, d) { var v = onPick(h, d); if (inCourt && typeof v === 'string') toast(v, /有理有据/.test(v) ? 'good' : 'bad'); return v; } });
  }
  /* 答案可以是标题串,也可以是 {head, cell}——同名文书靠「谁持有的」(cell 里的字样)区分,如两份值班表只认路易吉那份。 */
  function ansHit(a, head, doc) { return typeof a === 'string' ? a === head : (a && a.head === head && (!a.cell || String((doc && doc.cell) || '').indexOf(a.cell) >= 0)); }
  /* 同一处举错两次:提问条(和墙上举证栏)换成往答案上引的一句,停九秒再换回原题(用户 2026-12-21)。
     引的话用 brk.hint;没写就用通用驳回那句(它本来就指了方向)。 */
  var brkMiss = 0, nudgeT = null;
  function promptSet(txt, hint) {
    var q = host && host.querySelector('#mpAsk .mt-q'); if (q) { q.innerHTML = '⚑ ' + txt; q.classList.toggle('hint', !!hint); }
    try { if (w.EventBook && w.EventBook.presentPrompt) w.EventBook.presentPrompt(txt, !!hint); } catch (e) {}
  }
  function nudge(brk) {
    var h = T(brk.hint);
    if (!h) { h = (brk.wrong && T(brk.wrong._)) || ''; var cut = h.indexOf('。'); if (cut >= 0 && cut < h.length - 1) h = h.slice(cut + 1); else h = ''; }   // 通用驳回的头一句是「这一份不对」,后半句才是方向;只有一句的不算引导
    if (!h) return false;
    clearTimeout(nudgeT); promptSet('提示：' + h, true);
    nudgeT = setTimeout(function () { if (pendingBrk === brk) promptSet(T(brk.prompt), false); }, 9000);
    return true;
  }
  var rectOf = {};
  function onPick(head, doc) {
    var brk = pendingBrk; if (!brk) return true;
    if (!brk.answer.some(function (a) { return ansHit(a, head, doc); })) {   // 举错 → 定制/通用驳回
      sfx('bad'); runMiss();
      var say = (brk.wrong && (brk.wrong[head] || brk.wrong._)) || BAD[Math.floor(Math.random() * BAD.length)];
      if (++brkMiss >= 2 && nudge(brk) && !(brk.wrong && brk.wrong[head])) say = '这一份也对不上。';   // 引导的话已经换到提问条上,上面那条不再重复同一句
      return say;
    }
    try { rectOf[head] = w.EventBook.lastChipRect ? w.EventBook.lastChipRect() : null; } catch (e) {}   // 记下点的是格架上哪一捆,待会儿从那儿飞起来
    if (brk.need === 2) {
      if (usedForBrk.indexOf(head) >= 0) return '这一份刚才已经出示过了。';
      usedForBrk.push(head);
      if (usedForBrk.length < 2) { sfx('good'); return '有理有据。还有一份能一并坐实。'; }
      picked = usedForBrk.slice();
    } else picked = [head];
    flyFrom = picked.map(function (h) { try { if (rectOf[h]) return rectOf[h]; var c = w.EventBook.wallChip && w.EventBook.wallChip(h); return c && c.el ? c.el.getBoundingClientRect() : null; } catch (e) { return null; } }); rectOf = {};   // 记下这几份在格架上的位置:待会儿从那儿飞起来
    setTimeout(doReveal, 80);   // 事件簿收起后,再在庭上揭穿
    return true;
  }
  function doReveal() {
    clearTimeout(nudgeT); var brk = pendingBrk; pendingBrk = null; flaws++; renderPips(); host.classList.remove('mt-need');
    pose('ceil');
    clearAct();
    var fire = function () {
      showDocs(picked.map(docOf));
      var box = $('mpBox'); box.classList.remove('shake', 'broke'); void box.offsetWidth; box.classList.add('shake', 'broke');
      var st = $('mpStamp'); st.classList.remove('go'); void st.offsetWidth; st.classList.add('go');
      sfx('break'); runSequence(brk);
    };
    if (inCourt) flyDocs(flyFrom, fire); else fire();
  }
  /* 举对了:那份文书从格架上它那一格飞起来,落到屏幕正中上方的固定位置(镜头同时从墙仰到天花板);
     等镜头到位、纸也到位,才盖「破绽」、出控方的话——不让动画抢在换景前头。 */
  var flyFrom = [];
  function flyDocs(rects, done) {
    var hr = host.getBoundingClientRect(), k = hr.width / 1920, n = rects.length, els2 = [];
    rects.forEach(function (r, i) {
      if (!r) return;
      var f = el('div', 'mt-fly'); f.style.cssText = 'left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;';
      document.body.appendChild(f); els2.push(f);
      var wd = 250 * k, ht = 330 * k, cx = hr.left + (960 + (n > 1 ? (i === 0 ? -308 : 308) : 0)) * k, cy = hr.top + 400 * k;
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        f.style.left = (cx - wd / 2) + 'px'; f.style.top = (cy - ht / 2) + 'px'; f.style.width = wd + 'px'; f.style.height = ht + 'px'; }); });
    });
    var t0 = Date.now(), fired = false;
    var iv = setInterval(function () {
      var dt = Date.now() - t0, there = document.documentElement.classList.contains('mp-ceil-on');
      if (fired || !((there && dt > 620) || dt > 2600)) return;
      fired = true; clearInterval(iv);
      els2.forEach(function (f) { f.style.opacity = '0'; setTimeout(function () { f.remove(); }, 320); });
      done();
    }, 40);
  }
  function runSequence(brk) {
    var steps = [];
    if (brk.reveal) steps.push({ type: 'line', node: brk.reveal });
    if (brk.obj) steps.push({ type: 'obj', obj: brk.obj });
    if (brk.after) steps.push({ type: 'line', node: brk.after });
    var si = 0;
    function next() {
      if (si >= steps.length) { $('mpBox').classList.remove('broke'); hideDocs(); idx++; step(); return; }
      var s = steps[si++];
      if (s.type === 'line') { clearAct(); showLine(s.node); waitClick(next); }
      else if (s.type === 'obj') {   // 辩方反对 → 玩家抉择 → 法官裁定
        clearAct(); showLine({ who: 'def', name: '辩护律师', text: s.obj.def }); sfx('good');
        waitClick(function () {
          ask(T(s.obj.def), true);
          showChoices(s.obj.choices, function (c) {
            if (c.ok === false) runMiss();
            clearAct(); showLine({ who: 'judge', name: '审判长', text: c.judge }); sfx('gavel'); waitClick(next);
          });
        });
      }
    }
    next();
  }

  function finish() { var cb = onDone; unmount(); if (cb) cb(); }

  function build() {
    if (!styleEl) { styleEl = el('style'); styleEl.id = 'mpTrialStyle'; styleEl.textContent = CSS; document.head.appendChild(styleEl); }
    host = el('div', 'talk active show'); host.id = 'mpTrial';
    host.innerHTML =
      '<div class="mt-sky">' +
      '<img class="tk-bg" src="assets/ceiling_plaster.png" alt="">' +
      '<div class="tk-tint"></div>' +
      '<div class="tk-floor l"></div><div class="tk-floor r"></div>' +
      '<div class="mt-fig f-judge"><img src="assets/shadow_judge.png" alt=""></div>' +
      '<div class="mt-fig f-chair"><img src="assets/shadow_empty_chair.png" alt=""></div>' +
      '<div class="mt-fig f-wit"><img id="mpWitImg" src="assets/shadow_witness.png" alt=""></div>' +
      '<div class="mt-fig f-pros"><img src="assets/shadow_pros.png" alt=""></div>' +
      '<div class="mt-fig f-def"><img src="assets/shadow_def.png" alt=""></div>' +
      '<div class="tk-vig"></div>' +
      '</div>' +
      '<div class="mt-docs" id="mpDocs"></div>' +
      '<div class="mt-top">' + T(data.casno) + ' · ' + (T(data.barLabel) || '质证') + '<small>' + T(data.title) + '</small></div>' +
      '<div class="flaws">破绽 <span class="pips" id="mpPips"></span> <span id="mpFlawTxt">0 / 0 已揭</span></div>' +
      '<div class="mt-ask" id="mpAsk"></div>' +
      '<div class="tk-box" id="mpBox">' +
        '<div class="tk-frame"></div>' +
        '<span class="tk-corner tl"></span><span class="tk-corner tr"></span><span class="tk-corner bl"></span><span class="tk-corner br"></span>' +
        '<div class="tk-plate" id="mpPlate"><span class="r" id="mpRole"></span><span class="n" id="mpName">—</span></div>' +
        '<div class="tk-line" id="mpLine"></div>' +
        '<div class="tk-choices" id="mpChoices"></div>' +
        '<div class="mt-next" id="mpNext">▼</div>' +
      '</div>' +
      '<button class="mt-look" id="mpLook" type="button">▼ 事件簿</button>' +
      '<div class="mt-title-txt" id="mpTitle"></div>' +
      '<div class="toast" id="mpToast"></div><div class="stamp" id="mpStamp">破　绽</div>';
    host.querySelector('#mpLook').onclick = function (e) { e.stopPropagation(); lookToggle(); };
    host.addEventListener('click', function (e) {   // 点画面任意处继续(按钮/选项/文书卡除外)
      if (e.target.closest('button,.tk-choice,.mt-card')) return;
      if (inCourt && !host.classList.contains('mt-room') && !document.documentElement.classList.contains('mp-ceil-on')) return;   // 镜头还在转、对话框还没出来:不许盲点过去
      if (waitFn) { var f = waitFn; waitFn = null; $('mpNext').classList.remove('on'); f(); }
    });
    (document.getElementById('canvas') || document.body).appendChild(host);
    inCourt = !!(w.__d2Court && w.__d2Court.active && w.__d2Court.active());
    host.classList.toggle('mt-court', inCourt); if (inCourt) host.classList.add('mt-room');
  }

  /* ---------- 对外 ---------- */
  function mount(trial, options) {
    if (host) unmount();
    data = trial || {}; options = options || {}; onDone = options.onDone || null; L = options.L || null;
    idx = 0; flaws = 0; pendingBrk = null; usedForBrk = [];
    total = (data.script || []).filter(function (s) { return s.brk && (!s.when || runOk(s.when)); }).length;   // 带条件的举证,条件不满足就不算进总数
    if (data.resetRun) runPut({});
    if (w.EventBook && w.EventBook.deliver && data.deliver) data.deliver.forEach(function (d) { w.EventBook.deliver(d); });   // 送证:把本卷新件录进事件簿(世界),之后一视同仁可举
    build(); renderPips(); step();
  }
  function unmount() {
    if (w.EventBook && w.EventBook.isPresenting && w.EventBook.isPresenting()) w.EventBook.endPresent();   // 收起可能开着的举证事件簿
    if (host && host.parentNode) host.parentNode.removeChild(host);
    host = null; pendingBrk = null; clearTimeout(nudgeT);
    if (blackEl) { blackEl.remove(); blackEl = null; }
    try { var vt = document.getElementById('mpVisit'); if (vt) vt.remove(); } catch (e) {}
    try { if (AC && AC.state !== 'closed') { /* 保留 AudioContext 复用,不关闭 */ } } catch (e) {}
  }
  function active() { return !!host; }
  w.MP_TRIAL_RUN = { get: runGet, put: runPut };   // 调试/测试用

  w.MP_TRIAL = { mount: mount, unmount: unmount, active: active };
})(window);
