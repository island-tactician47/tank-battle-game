// 戦車戦 - 装甲列車戦の線路の形。s は開始位置からの道のり（味方の列車が進む向きが +）。
//  pos(s) が位置 {x, z}、yaw(s) が +s の向き。どの線路も中央で点対称（pos(-s) = -pos(s)）なので、どちらのチームにも同じ形になる
window.TK = window.TK || {};

TK.trainPath = (function () {
  // 蛇行: ほぼ南北のまっすぐな線路。中央のまわりだけ左右に振れる（s は z と同じ）
  function snake(end) {
    const curve = 9, wave = 180;        // 振れ幅と1周期(m)。鉄橋の手前（100〜175m）でゆっくり直線に戻す
    const x = z => { const k = Math.min(1, Math.max(0, (175 - Math.abs(z)) / 75)); return curve * Math.sin(z / wave * Math.PI * 2) * k * k * k * (k * (k * 6 - 15) + 10); };
    return whole({ end, pos: s => ({ x: x(s), z: s }), yaw: s => Math.atan2(x(s + 1) - x(s - 1), 2) });
  }
  // 直線と円弧をつないだ線路。parts = [長さ, 曲がる角度]（角度 0 は直線）。中央から片側の分を書けば、反対側は点対称
  function legs(parts, yaw0) {
    const STEP = 0.5, list = [{ x: 0, z: 0, yaw: yaw0 }];
    let end = 0, x = 0, z = 0, yaw = yaw0;
    const walk = d => { yaw += d.turn; x += Math.sin(yaw - d.turn / 2) * d.len; z += Math.cos(yaw - d.turn / 2) * d.len; list.push({ x, z, yaw }); };
    for (const [len, turn] of parts) {
      const n = Math.round(len / STEP);
      for (let i = 0; i < n; i++) walk({ len: len / n, turn: (turn || 0) / n });
      end += len;
    }
    const total = list.length - 1, step = end / total;
    // 終点の先は、まっすぐ延ばす
    const at = s => {
      const a = Math.abs(s), i = a / step, k = Math.min(total - 1, Math.floor(i)), p = list[k], q = list[k + 1], f = i - k, m = s < 0 ? -1 : 1;
      if (a >= end) { const e = list[total]; return { x: m * (e.x + Math.sin(e.yaw) * (a - end)), z: m * (e.z + Math.cos(e.yaw) * (a - end)), yaw: e.yaw }; }
      return { x: m * (p.x + (q.x - p.x) * f), z: m * (p.z + (q.z - p.z) * f), yaw: p.yaw + (q.yaw - p.yaw) * f };
    };
    return whole({ end, pos: s => { const p = at(s); return { x: p.x, z: p.z }; }, yaw: s => at(s).yaw });
  }
  // 折り返しの無い線路に共通の形。car(s, d): 列車の中心が s のとき、機首の側へ d 離れた車両の位置と機首の向き。
  //  point(s, d): 進む向き（+s）へ d 先の点。lines: 敷く線路の折れ線。turns: 折り返して止まる所
  function whole(path) {
    const line = [];
    for (let s = -path.end - 24; s <= path.end + 24; s += 1) line.push(path.pos(s));
    const car = (s, d) => { const p = path.pos(s + d); return { x: p.x, z: p.z, yaw: path.yaw(s + d), o: 1 }; };
    return Object.assign(path, { car, point: car, lines: [line], turns: [] });
  }
  // スイッチバックの線路。runs = 中央の区間と、その先の区間（点の並び [x, z]）。区間の境目で折り返し、反対側は点対称。
  //  列車は向きを変えずに後ろへ下がるので、1区間ごとに機首の向き o が入れ替わる。境目では3両とも、区間の先へ延ばした直線に乗る
  function switchback(runs) {
    const TAIL = 24, neg = pts => pts.slice().reverse().map(([x, z]) => [-x, -z]);
    const all = runs.slice(1).reverse().map(neg).concat([runs[0]], runs.slice(1));
    const mid = runs.length - 1;
    const list = all.map((pts, i) => {
      const u = [0];
      for (let k = 1; k < pts.length; k++) u.push(u[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
      return { pts, u, len: u[u.length - 1], o: (i - mid) % 2 ? -1 : 1 };
    });
    let total = -list[mid].len / 2;                    // s = 0 は中央の区間の真ん中
    for (let i = mid; i < list.length; i++) { list[i].from = total; total += list[i].len; }
    const end = total;
    total = -list[mid].len / 2;
    for (let i = mid - 1; i >= 0; i--) { total -= list[i].len; list[i].from = total; }
    const find = s => { let i = 0; while (i < list.length - 1 && s > list[i + 1].from + 0.02) i++; return list[i]; };      // 0.02: 通信で丸めた位置が、境目の向こうにならないように
    // 区間の中の道のり u の点。端の外は、端の向きのまままっすぐ延ばす
    const at = (R, u) => {
      let lo = 0, hi = R.u.length - 2;
      while (lo < hi) { const m = (lo + hi + 1) >> 1; if (R.u[m] <= u) lo = m; else hi = m - 1; }
      const a = R.pts[lo], b = R.pts[lo + 1], f = (u - R.u[lo]) / (R.u[lo + 1] - R.u[lo]);
      return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) };
    };
    const point = (s, d) => { const R = find(s), p = at(R, s - R.from + d); return { x: p.x, z: p.z, yaw: p.yaw + (R.o < 0 ? Math.PI : 0), o: R.o }; };
    const car = (s, d) => { const R = find(s); return point(s, d * R.o); };
    const lines = list.map(R => { const out = []; for (let u = -TAIL; u <= R.len + TAIL; u += 1) { const p = at(R, u); out.push({ x: p.x, z: p.z }); } return out; });
    return {
      end, car, point, lines, turns: list.slice(1).map(R => R.from),
      pos: s => { const p = point(s, 0); return { x: p.x, z: p.z }; },
      yaw: s => { const R = find(s); return at(R, s - R.from).yaw; }
    };
  }
  // 線路から点 (x, z) までのいちばん近い距離（建物や木をよける用）
  function near(path, x, z) {
    let best = Infinity;
    for (const line of path.lines) for (let i = 0; i < line.length; i += 3) best = Math.min(best, Math.hypot(line[i].x - x, line[i].z - z));
    return best;
  }
  return { snake, legs, switchback, near };
})();
