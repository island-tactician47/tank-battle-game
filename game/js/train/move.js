// 戦車戦 - 装甲列車戦: 列車の動き。位置は線路の道のり T.s（path.js）。列車は撃たれても止まらない
//  乗り手がいる間だけ相手陣地へ進む。相手陣地の側の関門では止まり、決まった秒数を待つと開く（一度開けた関門は、同じチームは止まらない）
window.TK = window.TK || {};

TK.trainMove = (function () {
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  // そのチームがいま停車している関門（無ければ null）
  const gateAt = (T, team) => T.gates[team].find(g => !g.open && Math.abs(T.s - g.s) < 0.01) || null;
  // いま止まっている折り返し（無ければ undefined）
  const turnAt = T => T.turns.find(s => Math.abs(T.s - s) < 0.01);
  function step(dt, M, rider, api) {
    const T = M.train, C = TK.trainMode.CFG;
    let want = 0, stopAt = null;
    if (rider) {
      T.empty = 0;
      const s = TK.trainMode.sideOf(rider.team), gate = gateAt(T, rider.team);
      if (gate) {
        gate.prog += dt; T.v = 0;
        if (gate.prog >= C.stop) { gate.open = true; T.passed[rider.team]++; api.emit('objective', (rider.team ? '敵' : '味方') + 'の列車が関門を突破'); }
        return;
      }
      want = s * T.speed * (T.s * s < 0 ? 2 : 1);      // 自陣側へ押し込まれた所からは、中間地点まで2倍で進む
      // 行き先: 次の閉じた関門か終点
      const next = T.gates[rider.team].find(g => !g.open && g.s * s > T.s * s);
      stopAt = next ? next.s : s * T.end;
    } else {
      T.empty += dt;
      if (T.empty > C.idle && T.s) { want = -Math.sign(T.s) * T.speed * C.back; stopAt = 0; }
    }
    // 折り返し: 着いたら数秒止まってから進む。手前では次の折り返しを行き先にする
    const here = turnAt(T);
    if (T.turnDone !== null && Math.abs(T.s - T.turnDone) > 1) T.turnDone = null;
    if (here !== undefined && here !== T.turnDone) {
      T.turnWait += dt; T.v = 0;
      if (T.turnWait >= C.turn) { T.turnDone = here; T.turnWait = 0; }
      return;
    }
    if (want) for (const s of T.turns) { const d = (s - T.s) * Math.sign(want); if (d > 0.01 && (stopAt === null || d < (stopAt - T.s) * Math.sign(want))) stopAt = s; }
    T.v += clamp(want - T.v, -1.5 * dt, 1.5 * dt);
    const before = T.s;
    T.s += T.v * dt;
    if (stopAt !== null && (before - stopAt) * (T.s - stopAt) <= 0 && before !== stopAt) { T.s = stopAt; T.v = 0; }
    T.s = clamp(T.s, -T.end, T.end);
    T.dir = Math.sign(T.v);
  }
  return { step, gateAt, turnAt };
})();
