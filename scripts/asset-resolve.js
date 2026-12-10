/* 资源解析：把"只以字符串形式存在于数据里"的图片路径，在**取用时**换成打包器解出的 blob URL。
   在线运行（有 assets/ 目录）时原样返回路径 —— 两种情形同一份代码。
   注意必须惰性调用：打包器的解包可能晚于脚本执行，任何启动时一次性重写都会漏。 */
(function (w) {
  var ID = {
    'assets/judge-eye-open.png': 'eyeOpen6', 'assets/judge-eye-closed.png': 'eyeClosed5',
    'assets/eye1.png': 'eye1', 'assets/eye2.png': 'eye2', 'assets/eye3.png': 'eye3',
    'assets/eye7.png': 'eye7', 'assets/eye5-dizzy.png': 'eyeDizzy',
    'assets/map.jpg': 'mapJpg', 'assets/desk3.png': 'deskPng', 'assets/bundle.png': 'bundlePng',
    'assets/prop-tunnel.png': 'propTunnel', 'assets/prop-bridge.png': 'propBridge'
  };
  w.MPA = function (path) {
    if (!path) return path;
    var R = w.__resources; if (!R) return path;
    var id = ID[path] || ID[String(path).replace(/^\.\//, '')];
    return (id && R[id]) || path;
  };
})(window);
