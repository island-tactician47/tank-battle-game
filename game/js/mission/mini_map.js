// 戦車戦 - ミニマップに任務の目標を描く（範囲のある目標は範囲円、地点は印と短い名前）
//  拠点防衛の拠点（黄）、偵察・占領の地点（済んだら緑）、撤退先（緑）、車列護衛の目的地（緑）
//  描く中身は TK.missions.current から読むだけ。通信プレイのゲストも、同期された中身をそのまま描く
window.TK = window.TK || {};

TK.missionMini = (function () {
  const YELLOW = '#ffd24a', BLUE = '#49b6ff', GREEN = '#6fe35a';
  // 範囲円（中を薄く塗る）。小さすぎる円は見えるだけの大きさにする
  function ring(g, X, Y, s, x, z, r, color, fill) {
    g.beginPath(); g.arc(X(x), Y(z), Math.max(4, r * s), 0, Math.PI * 2);
    g.globalAlpha = fill ? 0.28 : 0.14; g.fillStyle = color; g.fill();
    g.globalAlpha = 0.95; g.lineWidth = 1.6; g.strokeStyle = color; g.stroke();
    g.globalAlpha = 1;
  }
  // 地点の名前（地図は回るので、文字だけ回し戻して読めるようにする）
  function label(g, X, Y, x, z, text, color, yaw, up) {
    g.save(); g.translate(X(x), Y(z)); g.rotate(-yaw);
    g.font = 'bold 10px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.75)'; g.strokeText(text, 0, -(up || 0));
    g.fillStyle = color; g.fillText(text, 0, -(up || 0));
    g.restore();
  }
  function draw(g, X, Y, s, yaw) {
    for (const c of TK.foeView.threats(TK.combat).values()) ring(g, X, Y, s, c.x, c.z, c.r, c.aim ? '#ff9a20' : '#ff3020', true);      // 8対8の敵の着弾地点（赤）と狙い（橙）
    const A = TK.combat.ambush;                                  // 踏んで分かった地雷原（赤）
    if (A) for (const f of A.fields) if (f.known) { ring(g, X, Y, s, f.x, f.z, f.r, '#ff5540', true); label(g, X, Y, f.x, f.z, '地雷', '#ff5540', yaw); }
    const M = TK.missions && TK.missions.current;
    if (!M) return;
    for (const R of M.rivers || []) for (let e = 0; e < R.edges.length; e += 2) {      // 防衛線・侵攻戦の川（切れ目が橋）
      g.strokeStyle = '#3f86b0'; g.lineWidth = Math.max(2, R.half * 2 * s); g.beginPath(); g.moveTo(X(R.edges[e]), Y(R.z)); g.lineTo(X(R.edges[e + 1]), Y(R.z)); g.stroke();
    }
    if (M.kind === 'hold' && M.hqPos) {                          // 防衛線: 守る司令部（青）と、今守っている線（青の線）
      const p = M.hqPos, x = TK.world.WIDE;
      ring(g, X, Y, s, p.x, p.z, 18, M.threat ? '#ff5540' : BLUE, true); label(g, X, Y, p.x, p.z, '司令部', BLUE, yaw, 18 * s < 14 ? 18 * s + 8 : 0);
      if (M.lineZ !== undefined && M.lineZ > p.z + 60) { g.strokeStyle = BLUE; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(-x), Y(M.lineZ)); g.lineTo(X(x), Y(M.lineZ)); g.stroke(); }
    }
    if (M.kind === 'defend' && M.zone) { ring(g, X, Y, s, M.zone.x, M.zone.z, M.zone.r, YELLOW, true); label(g, X, Y, M.zone.x, M.zone.z, '拠点', YELLOW, yaw, M.zone.r * s < 14 ? M.zone.r * s + 8 : 0); }
    if ((M.kind === 'recon' || M.kind === 'capture') && M.points) M.points.forEach((p, i) => {
      const c = p.done ? GREEN : M.kind === 'recon' ? BLUE : YELLOW;
      ring(g, X, Y, s, p.x, p.z, p.r, c, !p.done);
      label(g, X, Y, p.x, p.z, p.done ? '済' : (M.kind === 'recon' ? '偵察' : '占領') + (i + 1), c, yaw, p.r * s < 14 ? p.r * s + 8 : 0);   // 小さい円は名前を円の上に
    });
    if (M.kind === 'train' && M.train) TK.trainView.mini(g, X, Y, s, M);
    if (M.kind === 'beacon' && M.beacon) {
      M.goals.forEach((p, i) => { ring(g, X, Y, s, p.x, p.z, p.r, i ? '#ff5540' : BLUE, true); label(g, X, Y, p.x, p.z, i ? '守る' : '運ぶ先', i ? '#ff5540' : BLUE, yaw, p.r * s < 14 ? p.r * s + 8 : 0); });
      const b = M.beacon, c = TK.front.carrier();
      ring(g, X, Y, s, b.x, b.z, 9, c ? (c.team ? '#ff5540' : BLUE) : YELLOW, true); label(g, X, Y, b.x, b.z, 'ビーコン', YELLOW, yaw, 14);
    }
    if (M.kind === 'core' && M.core) M.core.forEach((c, i) => {
      const p = c.unit.pos, col = c.open > 0 ? YELLOW : i ? '#ff5540' : BLUE;
      ring(g, X, Y, s, p.x, p.z, 14, col, true); label(g, X, Y, p.x, p.z, (i ? '敵' : '味方') + '司令部', col, yaw, 14 * s < 14 ? 14 * s + 8 : 0);
    });
    if (TK.front.duel(M.kind)) for (const i of [0, 1]) {
      const z = (i ? 1 : -1) * TK.world.HALF * TK.front.BASE, x = TK.world.WIDE;
      g.strokeStyle = i ? '#ff5540' : BLUE; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(-x), Y(z)); g.lineTo(X(x), Y(z)); g.stroke();
    }
    if (M.kind === 'zone') M.points.forEach((p, i) => {
      const c = p.owner === 0 ? BLUE : p.owner === 1 ? '#ff5540' : YELLOW;
      ring(g, X, Y, s, p.x, p.z, p.r, c, p.owner < 0);
      label(g, X, Y, p.x, p.z, 'ABCDE'[i], c, yaw, p.r * s < 14 ? p.r * s + 8 : 0);
    });
    if (M.kind === 'withdraw' && M.exit) { ring(g, X, Y, s, M.exit.x, M.exit.z, M.exit.r, GREEN, true); label(g, X, Y, M.exit.x, M.exit.z, '撤退先', GREEN, yaw, M.exit.r * s + 8); }
    if (M.kind === 'escort') {
      // トラックは北の端（z 168 より先）に着けばよい。道の先に目的地の線と印
      const z = 172, x = TK.world.pathX(z), w = 26;
      g.strokeStyle = GREEN; g.lineWidth = 2.5; g.beginPath(); g.moveTo(X(x - w), Y(z)); g.lineTo(X(x + w), Y(z)); g.stroke();
      g.fillStyle = GREEN; g.beginPath(); g.arc(X(x), Y(z), 3.5, 0, Math.PI * 2); g.fill();
      label(g, X, Y, x, z - 16, '目的地', GREEN, yaw);
    }
  }
  return { draw };
})();
