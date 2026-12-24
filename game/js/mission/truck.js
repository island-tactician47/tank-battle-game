// 戦車戦 - 車列護衛の輸送トラック。武器はなく、薄い鉄板だけ。戦車の一覧（TK.TANKS）には入れない
// 形は render/scripts/t_truck.py で作り、戦車と同じく models/far.js と models/near/truck.js から読む
window.TK = window.TK || {};

(function () {
  const plate = { mm: 6, slope: 0 };
  const plates = {};
  for (const part of ['hull', 'turret']) { plates[part] = {}; for (const f of ['front', 'side', 'rear', 'top']) plates[part][f] = plate; }
  TK.byId.truck = {
    id: 'truck', nation: '', era: '', year: 1940, name: '輸送トラック', L: 6.4, W: 2.4, H: 2.9, kmh: 45, gunL: 0, trav: 0,
    m: { ts: [0.1, 0.1, 0.1], color: 0x55583e },
    ton: 6, gun: { name: 'なし', round: '', cal: 0, pen: 0, v0: 0, rof: 1 }, cal: 0, pen: 0, plates, armor: [6, 6, 6, 6, 6, 6],
    hp: 80, dmg: 0, reload: 999, shell: 200, rico: 70,
    off: 30, hpt: 25, speedRoad: 40 / 3.6, speed: 30 / 3.6, accel: 1.4, brake: 3, turn: 0.55, turnAcc: 1.6, unarmed: true, wheels: true
  };
})();
