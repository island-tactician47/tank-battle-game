// 戦車戦 - 史実モードの固定地図で共通に使う小道具（地図データより先に読む）。座標は z が北、x は東が負。向きは 0=北、π=南、π/2=西
window.TK = window.TK || {};
TK.HMAPS = TK.HMAPS || {};

TK.hmapUtil = (function () {
  // 1両: [車種, x, z, 向き, 役割] と、ほかの項目（path・wave・delay・go・hunt・stop・unit）
  const u = (id, x, z, h, role, more) => Object.assign({ id, x, z, h, role }, more);
  // 横や縦に等間隔で n 両。more は関数なら (i, x, z) から作る
  const row = (id, n, x, z, dx, dz, h, role, more) => Array.from({ length: n }, (_, i) => {
    const px = x + dx * i, pz = z + dz * i;
    return u(id, px, pz, h, role, typeof more === 'function' ? more(i, px, pz) : Object.assign({}, more));
  });
  const smooth = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
  // 丸い（楕円の）盛り上がり。縁はなめらか
  const bump = (x, z, cx, cz, rx, rz, h) => { const d = ((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2; return d < 4 ? h * Math.exp(-d * 1.6) : 0; };
  // ゆるい起伏
  const waves = (x, z, a) => a * (Math.sin(x * 0.041 + 1.3) * Math.cos(z * 0.033) + 0.6 * Math.sin((x - z) * 0.023 + 2.1));
  // まっすぐな帯（生け垣・壕）を、すき間を残して軸に平行な箱 [x, z, 半幅x, 半幅z] に分ける。gaps はすき間の中心（帯の向きの座標）
  //  経路探索の格子は中心が 2.5 + 5n なので、すき間の中心はそこに置く
  function strip(axis, at, from, to, half, gaps, gap) {
    const out = [], w = (gap || 10) / 2;
    let a = from;
    for (const c of (gaps || []).slice().sort((p, q) => p - q).concat(to + w)) {
      const b = Math.min(to, c - w);
      if (b - a > 1) out.push(axis === 'x' ? [(a + b) / 2, at, (b - a) / 2, half] : [at, (a + b) / 2, half, (b - a) / 2]);
      a = c + w;
    }
    return out;
  }
  return { u, row, smooth, bump, waves, strip, N: 0, S: Math.PI, W: Math.PI / 2, E: -Math.PI / 2 };
})();
