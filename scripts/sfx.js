/* ===========================================================
   错置 / Misplace — 触感音效层（Web Audio 纯合成 · 零素材）
   全部程序化合成，跟随音效音量 missplaced_sfx_volume(0–100)；
   任何失败静默吞掉，绝不波及玩法。真实拟音(纸/火漆/汽笛/底噪)
   以后当采样层另叠。用法：window.SFX.pickup('station', pan) 等。
   总线经限幅器(compressor)，可整体拉响而不破音。
   =========================================================== */
(function(){
  'use strict';
  var MASTER = 2.81;         // 总响度（配合限幅器）—— 音效 +30%（1.5→1.8→2.16→2.81）
  var AC = null, OUT = null;

  function ctx(){
    if(AC) return AC;
    try{
      var C = window.AudioContext || window.webkitAudioContext;
      if(!C) return null;
      AC = new C();
      OUT = AC.createGain(); OUT.gain.value = 1;
      var comp = AC.createDynamicsCompressor();
      comp.threshold.value = -14; comp.knee.value = 24; comp.ratio.value = 6;
      comp.attack.value = 0.003; comp.release.value = 0.12;
      OUT.connect(comp); comp.connect(AC.destination);
    }catch(e){ AC = null; }
    return AC;
  }
  ['pointerdown','keydown','touchstart','click'].forEach(function(ev){
    window.addEventListener(ev, function(){ var c=ctx(); if(c && c.state==='suspended'){ try{ c.resume(); }catch(e){} } }, true);
  });

  function vol(){ try{ var v=parseInt(localStorage.getItem('missplaced_sfx_volume'),10); if(isNaN(v)) v=70; return Math.max(0,Math.min(1,v/100)); }catch(e){ return 0.7; } }
  function clampPan(x){ x=+x; return isNaN(x)?0:Math.max(-1,Math.min(1,x)); }
  function rnd(c,pct){ return c*(1+(Math.random()*2-1)*(pct==null?0.035:pct)); }

  function tail(node, pan){
    var c=AC, last=node;
    if(c.createStereoPanner && pan!=null){ var p=c.createStereoPanner(); p.pan.value=clampPan(pan); last.connect(p); last=p; }
    last.connect(OUT || c.destination);
  }

  function blip(o){
    var c=ctx(); if(!c) return;
    var mv=vol(); if(mv<=0) return;
    var t0=c.currentTime+(o.delay||0), dur=o.dur||0.1;
    var osc=c.createOscillator(); osc.type=o.type||'sine';
    osc.frequency.setValueAtTime(o.f0, t0);
    if(o.f1) osc.frequency.exponentialRampToValueAtTime(o.f1, t0+(o.gliss||dur));
    var g=c.createGain();
    var peak=Math.max(0.0002,(o.gain||0.2)*mv*MASTER);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0+(o.attack||0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t0+dur);
    osc.connect(g); tail(g, o.pan);
    osc.start(t0); osc.stop(t0+dur+0.03);
  }
  function noise(o){
    var c=ctx(); if(!c) return;
    var mv=vol(); if(mv<=0) return;
    var t0=c.currentTime+(o.delay||0), dur=o.dur||0.08;
    var n=Math.max(1,Math.ceil(c.sampleRate*dur));
    var buf=c.createBuffer(1,n,c.sampleRate), d=buf.getChannelData(0);
    for(var i=0;i<n;i++) d[i]=Math.random()*2-1;
    var src=c.createBufferSource(); src.buffer=buf;
    var g=c.createGain();
    g.gain.setValueAtTime(Math.max(0.0002,(o.gain||0.2)*mv*MASTER), t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0+dur);
    src.connect(g); var last=g;
    if(o.filter){ var f=c.createBiquadFilter(); f.type=o.filter; f.frequency.value=o.freq||1000; if(o.q!=null) f.Q.value=o.q; last.connect(f); last=f; }
    tail(last, o.pan);
    src.start(t0); src.stop(t0+dur+0.03);
  }

  window.SFX = {
    pickup: function(kind, pan){
      if(kind==='event'){ noise({filter:'highpass', freq:2000, dur:0.09, gain:0.20, pan:pan}); }
      else if(kind==='head'){ blip({type:'sine', f0:rnd(880), dur:0.13, gain:0.26, pan:pan}); blip({type:'sine', f0:rnd(1320), dur:0.09, gain:0.10, pan:pan}); }
      else if(kind==='terrain'){ blip({type:'triangle', f0:rnd(150), f1:95, dur:0.15, gain:0.42, pan:pan}); }
      else { blip({type:'triangle', f0:rnd(240), f1:165, dur:0.12, gain:0.38, pan:pan}); noise({filter:'lowpass', freq:1400, dur:0.03, gain:0.12, pan:pan}); }
    },
    drop: function(pan){
      noise({filter:'lowpass', freq:600, dur:0.04, gain:0.22, pan:pan});
      blip({type:'triangle', f0:rnd(185,0.02), f1:120, dur:0.17, gain:0.46, pan:pan, delay:0.006});
    },
    lift: function(pan){ blip({type:'triangle', f0:rnd(270), f1:210, dur:0.10, gain:0.24, pan:pan}); },
    paper: function(pan){ noise({filter:'highpass', freq:1700, dur:0.045, gain:0.05, pan:pan}); noise({filter:'highpass', freq:2600, dur:0.03, gain:0.03, pan:pan, delay:0.02}); },  // 极轻翻纸声
    miss: function(pan){ blip({type:'sine', f0:155, f1:108, dur:0.13, gain:0.24, pan:pan}); noise({filter:'lowpass', freq:700, dur:0.05, gain:0.10, pan:pan}); },
    hover: function(pan){ blip({type:'sine', f0:2000, dur:0.022, gain:0.07, pan:pan}); },
    lever: function(){
      noise({filter:'highpass', freq:2800, dur:0.04, gain:0.28});
      blip({type:'triangle', f0:120, f1:78, dur:0.18, gain:0.48, delay:0.05});
      noise({filter:'lowpass', freq:450, dur:0.06, gain:0.18, delay:0.05});
    },
    wrong: function(){
      noise({filter:'bandpass', freq:820, q:2, dur:0.06, gain:0.24});
      blip({type:'sine', f0:392, dur:0.6, gain:0.16, delay:0.05, attack:0.02});
      blip({type:'sine', f0:392*1.055, dur:0.6, gain:0.14, delay:0.05, attack:0.02});
    },
    ting: function(i, n, pan){
      var scale=[523.25,587.33,659.25,783.99,880.0,1046.5];
      var f=scale[Math.min(i|0, scale.length-1)];
      blip({type:'sine', f0:f,      dur:0.7,  gain:0.32, pan:pan, attack:0.003});
      blip({type:'sine', f0:f*2.76, dur:0.45, gain:0.10, pan:pan, attack:0.003});
      blip({type:'sine', f0:f*5.4,  dur:0.28, gain:0.05, pan:pan, attack:0.003});
    },
    whistle: function(){
      var base=620;
      [1,1.5,2.02].forEach(function(m,idx){ blip({type:'triangle', f0:base*m*0.97, f1:base*m, dur:0.9, gliss:0.25, attack:0.06, gain: idx===0?0.20:0.11}); });
      noise({filter:'bandpass', freq:1600, q:1, dur:0.9, gain:0.06});
    },
    chuff: function(pan){ noise({filter:'lowpass', freq:520, dur:0.10, gain:0.13, pan:pan}); },
    /* 手卷摩擦：拖动时循环点触，低频布纹沙沙（比 paper 更闷更长） */
    roll: function(pan){
      noise({filter:'lowpass', freq:900, dur:0.09, gain:0.10, pan:pan});
      noise({filter:'bandpass', freq:rnd(420,0.18), q:0.8, dur:0.07, gain:0.07, pan:pan, delay:0.01});
    },
    /* 眼睑合拢：极低的一声闷响 + 一缝气声，不带音高 */
    blink: function(){
      blip({type:'sine', f0:78, f1:54, dur:0.20, gain:0.30, attack:0.008});
      noise({filter:'lowpass', freq:380, dur:0.06, gain:0.09, delay:0.01});
    },
    /* 卡片翻面：一缝风 + 一下轻的纸碰（i/n 只用于微调音高，避免六片齐步发神经） */
    flip: function(i, n, pan){
      var k = (n ? (i || 0) / n : 0);
      noise({filter:'highpass', freq:1500 + k * 500, dur:0.06, gain:0.07, pan:pan});
      blip({type:'triangle', f0:rnd(300 - k * 40), f1:200, dur:0.09, gain:0.16, pan:pan, delay:0.03});
    },
    /* 重门：低频推开 + 铰链轴涩，一种建筑体量 */
    /* 门外的脚步:一声闷响(鞋跟落在走廊地板上)。pan=左右,g=远近 */
    step: function(pan, g){
      g = g == null ? 0.4 : g;
      blip({type:'triangle', f0:rnd(92,0.06), f1:52, dur:0.13, gain:g, pan:pan, attack:0.004});
      noise({filter:'lowpass', freq:380, dur:0.06, gain:g*0.55, pan:pan});
    },
    /* 钥匙开门,全长 2.5 秒(visit.js 的 KEY_MS 跟它对齐,声音一完人就进门):
       插进锁孔(几下弹子)→ 拧第一圈(涩响+一声闷扣)→ 拧第二圈(涩响+锁舌重重退回)→ 一点金属余音 */
    keyTurn: function(pan){
      var i;
      noise({filter:'highpass', freq:3400, dur:0.05, gain:0.11, pan:pan});
      for(i=0;i<4;i++) blip({type:'square', f0:rnd(2300-i*160,0.05), f1:1500, dur:0.022, gain:0.045, pan:pan, delay:0.07+i*0.065+Math.random()*0.012});
      noise({filter:'bandpass', freq:2600, q:5, dur:0.07, gain:0.07, pan:pan, delay:0.36});
      noise({filter:'bandpass', freq:1300, q:3, dur:0.34, gain:0.085, pan:pan, delay:0.62});
      for(i=0;i<5;i++) blip({type:'square', f0:rnd(1250,0.08), f1:820, dur:0.02, gain:0.03, pan:pan, delay:0.64+i*0.06});
      blip({type:'triangle', f0:205, f1:118, dur:0.11, gain:0.24, pan:pan, delay:0.97});
      noise({filter:'lowpass', freq:700, dur:0.06, gain:0.12, pan:pan, delay:0.97});
      noise({filter:'bandpass', freq:1100, q:3, dur:0.42, gain:0.095, pan:pan, delay:1.42});
      for(i=0;i<6;i++) blip({type:'square', f0:rnd(1100,0.08), f1:700, dur:0.022, gain:0.034, pan:pan, delay:1.44+i*0.062});
      blip({type:'triangle', f0:150, f1:64, dur:0.22, gain:0.36, pan:pan, delay:1.9, attack:0.003});
      noise({filter:'lowpass', freq:480, dur:0.12, gain:0.2, pan:pan, delay:1.9});
      blip({type:'sine', f0:2150, f1:2050, dur:0.4, gain:0.022, pan:pan, delay:1.93});
      blip({type:'sine', f0:3180, f1:3100, dur:0.28, gain:0.012, pan:pan, delay:1.93});
      return 2.5;
    },
    door: function(){
      blip({type:'triangle', f0:62, f1:41, dur:1.5, gain:0.42, attack:0.12});
      noise({filter:'lowpass', freq:260, dur:1.3, gain:0.16, delay:0.05});
      noise({filter:'bandpass', freq:1150, q:3, dur:0.5, gain:0.05, delay:0.28});
    },
    /* 金属轻叩：指甲碰到金戒——一声高泛音加一条很短的金属尾韵 */
    metalTap: function(pan){
      blip({type:'sine', f0:rnd(2340,0.03), dur:0.30, gain:0.11, pan:pan, attack:0.001});
      blip({type:'sine', f0:rnd(3510,0.03), dur:0.20, gain:0.06, pan:pan, attack:0.001});
      blip({type:'sine', f0:rnd(5280,0.04), dur:0.11, gain:0.03, pan:pan, attack:0.001});
      noise({filter:'highpass', freq:5200, dur:0.014, gain:0.05, pan:pan});
    },
    /* 加笔标记：笔尖压纸一顿 + 一道干笔短拖（采样层缺失时的合成兜底） */
    penMark: function (pan) {
      noise({filter:'bandpass', freq:1900, q:1.6, dur:0.035, gain:0.16, pan:pan});
      blip({type:'triangle', f0:rnd(260), f1:190, dur:0.05, gain:0.10, pan:pan});
      noise({filter:'highpass', freq:2400, dur:0.10, gain:0.07, pan:pan, delay:0.07});
    },
    seal: function(){
      noise({filter:'lowpass', freq:320, dur:0.07, gain:0.28});
      blip({type:'triangle', f0:98, f1:68, dur:0.26, gain:0.56, delay:0.01});
      noise({filter:'highpass', freq:2400, dur:0.03, gain:0.12, delay:0.11});
    },
    /* --- 以下六名目已有真实采样（sfx-samples.js 覆盖）；此处为素材缺失时的合成兜底 --- */
    riffle: function(pan){                     // 17 滚轮翻检
      noise({filter:'highpass', freq:1900, dur:0.05, gain:0.07, pan:pan});
      noise({filter:'highpass', freq:3000, dur:0.035, gain:0.04, pan:pan, delay:0.025});
    },
    pageTurn: function(pan){                   // 19 单页翻面
      noise({filter:'highpass', freq:1400, dur:0.09, gain:0.09, pan:pan});
      blip({type:'triangle', f0:rnd(280), f1:190, dur:0.10, gain:0.14, pan:pan, delay:0.05});
    },
    unwrap: function(){                        // 15 拆卷宗包
      noise({filter:'highpass', freq:2600, dur:0.05, gain:0.26});
      noise({filter:'bandpass', freq:900, q:0.7, dur:0.55, gain:0.10, delay:0.06});
    },
    waxSeal: function(){                       // 34 火漆落印（全场最重）
      noise({filter:'lowpass', freq:300, dur:0.09, gain:0.30});
      blip({type:'triangle', f0:88, f1:60, dur:0.34, gain:0.62, delay:0.01});
    },
    taut: function(){                          // 30 抵到棋盘边界
      blip({type:'triangle', f0:rnd(210), f1:168, dur:0.07, gain:0.10});
      noise({filter:'bandpass', freq:1300, q:2, dur:0.04, gain:0.05, delay:0.01});
    },
    knot: function(i, n){                      // 29 绳结过格（音高按格数微升）
      var k = n ? Math.min(1, (i || 0) / n) : 0;
      blip({type:'triangle', f0:rnd(330 + k * 90), f1:230 + k * 60, dur:0.06, gain:0.15});
      noise({filter:'bandpass', freq:1500, q:1.5, dur:0.03, gain:0.05, delay:0.008});
    },
    /* 案卷夹落定：硬壳板砸案面的闷响 + 皮革吱一声 + 内页余振 */
    caseIn: function(){
      noise({filter:'lowpass', freq:420, dur:0.07, gain:0.24});
      blip({type:'triangle', f0:rnd(74,0.02), f1:52, dur:0.30, gain:0.54, delay:0.008});
      noise({filter:'bandpass', freq:rnd(760,0.1), q:1.4, dur:0.16, gain:0.07, delay:0.03});
      noise({filter:'highpass', freq:1800, dur:0.08, gain:0.05, delay:0.09});
      blip({type:'sine', f0:rnd(112), f1:96, dur:0.16, gain:0.10, delay:0.10, attack:0.02});
    },
    /* 案卷夹收回：合页一闭 + 抽离上方的一道闷擦 */
    caseOut: function(){
      noise({filter:'highpass', freq:1600, dur:0.07, gain:0.06});
      blip({type:'triangle', f0:rnd(96), f1:66, dur:0.18, gain:0.30, delay:0.02});
      noise({filter:'lowpass', freq:540, dur:0.26, gain:0.09, delay:0.05});
    },
    /* —— 气动邮管（归档新桌面）：全是合成占位，日后换实录 —— */
    /* 筒到站：管里一阵由远及近的气流（几段噪声由低到高叠出"越来越近"）+ 顶到挡板的一记闷响 */
    tubeIn: function(pan){
      noise({filter:'bandpass', freq:320, q:1.1, dur:0.34, gain:0.07, pan:pan});
      noise({filter:'bandpass', freq:620, q:1.2, dur:0.30, gain:0.10, pan:pan, delay:0.16});
      noise({filter:'bandpass', freq:1150, q:1.3, dur:0.22, gain:0.12, pan:pan, delay:0.34});
      blip({type:'sine', f0:rnd(118), f1:62, dur:0.16, gain:0.42, pan:pan, delay:0.52, attack:0.004});
      noise({filter:'lowpass', freq:480, dur:0.05, gain:0.16, pan:pan, delay:0.52});
      blip({type:'sine', f0:rnd(1900,0.03), dur:0.18, gain:0.05, pan:pan, delay:0.54, attack:0.002});
    },
    /* 筒被吸走：管口"噗"地一吸 + 气流由近及远 */
    tubeOut: function(pan){
      blip({type:'sine', f0:190, f1:72, dur:0.13, gain:0.34, pan:pan, attack:0.004});
      noise({filter:'bandpass', freq:1250, q:1.3, dur:0.20, gain:0.13, pan:pan, delay:0.03});
      noise({filter:'bandpass', freq:680, q:1.2, dur:0.28, gain:0.09, pan:pan, delay:0.16});
      noise({filter:'bandpass', freq:340, q:1.1, dur:0.36, gain:0.055, pan:pan, delay:0.32});
    },
    /* 筒立进架子的圆座：木头一磕 + 一点铜的余音 */
    capSeat: function(pan){
      blip({type:'triangle', f0:rnd(196), f1:118, dur:0.10, gain:0.34, pan:pan, attack:0.003});
      noise({filter:'lowpass', freq:900, dur:0.04, gain:0.12, pan:pan});
      blip({type:'sine', f0:rnd(1760,0.03), dur:0.14, gain:0.045, pan:pan, delay:0.01, attack:0.002});
    },
    /* 开盖：软木塞似的一"啵" + 皮盖搭在筒边的轻碰 */
    lidOpen: function(pan){
      blip({type:'sine', f0:rnd(430), f1:250, dur:0.07, gain:0.22, pan:pan, attack:0.003});
      noise({filter:'highpass', freq:2400, dur:0.03, gain:0.05, pan:pan, delay:0.015});
      blip({type:'triangle', f0:rnd(300), f1:215, dur:0.06, gain:0.11, pan:pan, delay:0.26});
    },
    /* 合盖：皮盖一扣 + 铜口的一下轻响 */
    lidShut: function(pan){
      blip({type:'triangle', f0:rnd(265), f1:175, dur:0.08, gain:0.24, pan:pan, attack:0.003});
      noise({filter:'lowpass', freq:1200, dur:0.04, gain:0.10, pan:pan});
      blip({type:'sine', f0:rnd(1500,0.03), dur:0.05, gain:0.05, pan:pan, delay:0.03, attack:0.002});
    },
    /* 扳扳手：棘齿"咔" + 扳到底的一记沉的"哒" */
    leverThrow: function(pan){
      noise({filter:'highpass', freq:3000, dur:0.03, gain:0.24, pan:pan});
      blip({type:'triangle', f0:245, f1:150, dur:0.08, gain:0.34, pan:pan, delay:0.015});
      noise({filter:'bandpass', freq:1800, q:2, dur:0.04, gain:0.20, pan:pan, delay:0.11});
      blip({type:'triangle', f0:rnd(132), f1:84, dur:0.17, gain:0.42, pan:pan, delay:0.12});
    },
    /* 文书落进事件簿的格子：一声短而轻的钟音，按第几份微微升高（比 ting 短、轻，不抢戏） */
    pin: function(i, pan){
      var scale=[523.25,587.33,659.25,698.46,783.99,880.0,987.77,1046.5];
      var f=scale[Math.min(i|0, scale.length-1)];
      noise({filter:'highpass', freq:2200, dur:0.03, gain:0.04, pan:pan});
      blip({type:'sine', f0:f, dur:0.34, gain:0.16, pan:pan, attack:0.003});
      blip({type:'sine', f0:f*2.76, dur:0.20, gain:0.045, pan:pan, attack:0.003});
    }
  };
})();
