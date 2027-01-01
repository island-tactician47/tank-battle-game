// 戦車戦 - 装甲列車戦の線路の形。s は開始位置からの道のり（味方の列車が進む向きが +）。
//  pos(s) が位置 {x, z}、yaw(s) が +s の向き。どの線路も中央で点対称（pos(-s) = -pos(s)）なので、どちらのチームにも同じ形になる
window.TK = window.TK || {};

TK.trainPath = (function () {
  // 蛇行: ほぼ南北のまっすぐな線路。中央のまわりだけ左右に振れる（s は z と同じ）
  function snake(end) {
    const curve = 9, wave = 180;        // 振れ幅と1周期(m)。鉄橋の手前（100〜175m）でゆっくり直線に戻す
    const x = z => { const k = Math.min(1, Math.max(0, (175 - Math.abs(z)) / 75)); return curve * Math.sin(z / wave * Math.PI * 2) * k * k * k * (k * (k * 6 - 15) + 10); };
    return { end, pos: s => ({ x: x(s), z: s }), yaw: s => Math.atan2(x(s + 1) - x(s - 1), 2) };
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
    return { end, pos: s => { const p = at(s); return { x: p.x, z: p.z }; }, yaw: s => at(s).yaw };
  }
  // 線路から点 (x, z) までのいちばん近い距離（建物や木をよける用）
  function near(path, x, z) {
    let best = Infinity;
    for (let s = -path.end - 30; s <= path.end + 30; s += 3) { const p = path.pos(s); best = Math.min(best, Math.hypot(p.x - x, p.z - z)); }
    return best;
  }
  return { snake, legs, near };
})();
