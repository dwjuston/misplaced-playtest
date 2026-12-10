/* ===========================================================
   错置 / Misplaced — 卡片标题「单行自适应」挂件
   -----------------------------------------------------------
   作用：暂存区 / 棋盘的小卡（213×288）标题若折行，则逐级缩小字号直到单行，
     短标题保持基准大字，长标题缩到刚好一行（下限 MIN）；不折行、不丢字。
     预览阅读卡(.in-read)、总览阅读卡(.af)另有排版，不处理。
   中英统一。纯附加：防抖 MutationObserver 挂钩，随时可移除。
   =========================================================== */
(function () {
  'use strict';
  var MIN = 17;   // 缩到单行的最小字号；=正文 17px，保证标题永不小于正文（长标题已在数据侧缩短到能单行）

  function oneLineH(el) {
    var lh = parseFloat(getComputedStyle(el).lineHeight);
    return (isNaN(lh) ? el.offsetHeight : lh) + 2;   // +2 容差
  }

  function fit(el) {
    el.style.fontSize = ''; el.style.letterSpacing = '';   // 先回到 CSS 基准（中/英各自的）
    if (el.offsetHeight <= oneLineH(el)) return;           // 本来就单行 → 不动，保持基准大字
    el.style.letterSpacing = '0';                          // 长标题：先去掉 1px 字距（12 字省 ~12px）
    var size = parseFloat(getComputedStyle(el).fontSize) || 23;
    var guard = 0;
    while (el.offsetHeight > oneLineH(el) && size > MIN && guard < 24) {
      size -= 1; el.style.fontSize = size + 'px'; guard++;   // 仍不够再逐级缩，下限 MIN
    }
  }

  function scan() {
    document.querySelectorAll('#fileLayer .file:not(.in-read):not(.af) .f-title').forEach(fit);
    // 阅读卡（桌面大卡）不缩字：文书还卷在筒里时是小卡，标题/抬头可能被缩过，摊开后要还原成基准大字（长的就折行）
    document.querySelectorAll('#fileLayer .file.in-read .f-title, #fileLayer .file.af .f-title').forEach(function (el) { if (el.style.fontSize || el.style.letterSpacing) { el.style.fontSize = ''; el.style.letterSpacing = ''; } });
  }

  var timer = 0;
  function schedule() { clearTimeout(timer); timer = setTimeout(scan, 60); }

  function init() {
    var root = document.getElementById('fileLayer') || document.body;
    try {
      new MutationObserver(schedule).observe(root, {
        subtree: true, childList: true, attributes: true, attributeFilter: ['class']   // 只听 class/结构变化；改 fontSize(内联 style) 不会自触发
      });
    } catch (e) {}
    window.addEventListener('resize', schedule);
    window.addEventListener('mp:langchange', schedule);
    schedule();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
