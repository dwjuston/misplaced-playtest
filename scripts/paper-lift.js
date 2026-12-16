/* 文书立起来、跟着镜头上墙(用户 2026-12-16:「桌子上的文书需要立起，带着视角移动到墙上的事件簿，不然玩家意识不到发生了什么」)。
   归档页和宗一卷四(沙盘页)共用:两页的屋子是同一套几何——桌面在 z=0,墙立在桌子上沿之后,镜头抬头 = 世界绕桌子上沿转 90°、缩到 .6、下移 1243。
   三段:①桌上的文书先一起立起一点(LIFT);②镜头抬起的 1.6 秒里文书同步立直,一直正对玩家,停在墙前排成一排;③一份份缩进各自那一格。
   文书要放在 preserve-3d 的那一层里(不能被压平),自己量自己的 left/top。 */
(function () {
  'use strict';
  var LIFT = 460, TURN = 1600, EASE = 'cubic-bezier(.65,0,.25,1)';
  var MID = 1170, FRONT = 260;                 // 停在墙前时:中心离桌面的高度 / 离墙的距离
  function box(el) { return { L: parseFloat(el.style.left) || 0, T: parseFloat(el.style.top) || 0, w: el.offsetWidth || 560, h: el.offsetHeight || 400 }; }
  function up(x, y, z, deg, s) { return 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,' + z.toFixed(1) + 'px) rotateX(' + deg + 'deg) scale(' + s.toFixed(4) + ')'; }
  /* els 按从左到右的次序给。返回:镜头该在多少毫秒后抬起(turnAt)、文书多少毫秒后停稳(readyAt) */
  function lift(els) {
    var n = els.length; if (!n) return { turnAt: 0, readyAt: TURN };
    var wMax = 0; els.forEach(function (el) { wMax = Math.max(wMax, box(el).w); });
    var s = Math.max(.62, Math.min(1, 2900 / n / wMax)), pitch = Math.min(wMax * s + 40, n > 1 ? (2900 - wMax * s) / (n - 1) : 0);
    els.forEach(function (el, i) {
      var b = box(el), cx = 960 + (i - (n - 1) / 2) * pitch;
      var fit = Math.min(s, 1560 / b.h);                              // 特别长的文书再小一点,上下都留在画面里
      var hov = up(cx - b.w * fit / 2 - b.L, FRONT - b.T, MID + b.h * fit / 2, -90, fit);
      el.classList.add('flying'); el.style.transition = 'none'; el.style.transformOrigin = '0 0';
      el._hover = hov;
      el._fly = el.animate([
        { transform: up(0, 0, 2, 0, 1), easing: 'cubic-bezier(.3,0,.3,1)' },
        { transform: up(0, 0, b.h * .26 + 60, -15, 1), offset: LIFT / (LIFT + TURN), easing: EASE },
        { transform: hov }
      ], { duration: LIFT + TURN, fill: 'forwards' });
    });
    return { turnAt: LIFT, readyAt: LIFT + TURN + 120 };
  }
  /* 停在墙前的一份飞进格子。cell={x,y,z,size}:那一格在世界里的位置(x 中心、y 墙面、z 高度) */
  function toCell(el, cell, dur) {
    var b = box(el), s = cell.size / b.w, from = el._hover || up(0, 0, 2, 0, 1), old = el._fly; el._hover = null;
    el.classList.add('flying'); el.style.transition = 'none'; el.style.transformOrigin = '0 0';
    var end = up(cell.x - b.L - cell.size / 2, cell.y - b.T, cell.z + b.h * s / 2, -90, s);
    el._fly = el.animate([{ transform: from, opacity: 1 }, { transform: end, opacity: 1, offset: .92 }, { transform: end, opacity: 0 }],
      { duration: dur || 760, easing: 'cubic-bezier(.45,0,.3,1)', fill: 'forwards' });
    if (old) try { old.cancel(); } catch (e) {}
  }
  /* 墙上某个标识在世界里的位置:hx/hy 是它在 host 里的坐标 */
  function cellOf(wall, host, hx, hy, size) {
    var n = host; while (n && n !== wall) { hx += n.offsetLeft; hy += n.offsetTop; var op = n.offsetParent; if (op && op !== wall) { hx += op.clientLeft; hy += op.clientTop; } n = op; }
    return { x: wall.offsetLeft + hx, y: wall.offsetTop + wall.offsetHeight + 3, z: wall.offsetHeight - hy, size: size };
  }
  function drop(el) { if (el._fly) try { el._fly.cancel(); } catch (e) {} el._fly = null; el._hover = null; el.classList.remove('flying'); el.style.transition = ''; el.style.transformOrigin = ''; }
  window.MP_LIFT = { lift: lift, toCell: toCell, cellOf: cellOf, drop: drop };
})();
