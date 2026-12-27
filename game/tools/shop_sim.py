# 店の車両の通し確認: python tools/shop_sim.py
#  全車について 購入 → 保存の読み直し → 引き継ぎコードの往復 → 史実モードの自分の戦車 → 自分が乗って出撃 → 仲間に乗せる → 売却。
#  railgun は店に無く、買えず売れないことも見る
import asyncio, json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from cdp import Page

SAVE = r"""(async () => {
  const K = TK.campaign, D = TK.CAMPAIGN, bad = [];
  await new Promise(done => { TK.stock.loadImages(() => {}); const w = () => TK.SHOPIMG.m3lee ? done() : setTimeout(w, 100); w(); });                       // 在庫の車両の絵
  // チハだけのときは、tier II は買えて III は断られる
  K.reset(); K.state().money = 1e9; const at = t => TK.SHOP.cards.find(c => c.tier === t).ids[0];
  if (typeof K.buy(at(2)) !== 'string') bad.push('tier を飛ばして買える');
  if (typeof K.buy(at(1)) === 'string') bad.push('1つ上の tier が買えない');
  K.reset(); let s = K.state(); s.money = 1e9; s.cleared = 6; s.garage.push({ uid: 'gTop', id: TK.SHOP.cards.find(c => c.tier === 7).ids[0] });   // 以下は最上位の車両を置いて、tier の条件を外す
  s.crew = [{ uid: 'c1', name: D.CREW[0].name, xp: 0, tank: null, kills: 0, battles: 0 }];
  for (const id of TK.SHOP.ids) {
    const g = K.buy(id); if (typeof g === 'string') { bad.push(id + ' 購入 ' + g); continue; }
    K.save(); K.load(); if (!K.state().garage.some(x => x.uid === g.uid && x.id === id)) bad.push(id + ' 保存');
    const d = TK.transfer.decode(TK.transfer.encode()); if (d.error || !d.campaign.garage.some(x => x.id === id)) bad.push(id + ' 引き継ぎ ' + d.error);
    const was = K.state().player; K.assign('player', g.uid); const h = TK.history.battleOpt(0, {}); K.assign('player', was); if (h.tank !== id) bad.push(id + ' 史実の戦車 ' + h.tank);
    const r = K.assign('c1', g.uid), arty = !!TK.byId[id].arty;
    if (arty ? typeof r !== 'string' : r !== true) bad.push(id + ' 仲間 ' + r);
    if (!TK.SHOPIMG[id]) bad.push(id + ' 絵がない');
    const money = K.state().money, back = K.sell(g.uid);
    if (back !== true || K.state().money - money !== Math.round(D.PRICE[id] * D.SELL / 10) * 10) bad.push(id + ' 売却 ' + back);
  }
  for (const id of ['railgun', 'm3half', 'sdkfz251', 'mgtruck', 'at3in', 'pak40', 'm57', 'm42at', 'mtu20', 'dozer', 'btr50', 'nothing']) {
    const money = K.state().money, r = K.buy(id);
    if (typeof r !== 'string' || K.state().money !== money || TK.SHOP.ids.includes(id)) bad.push(id + ' が買えてしまう');
  }
  s = K.state(); s.garage.push({ uid: 'gr', id: 'railgun' });
  if (typeof K.sell('gr') !== 'string') bad.push('railgun が売れてしまう');
  K.reset();
  return JSON.stringify(bad);
})()"""

# 自分が乗って出撃: 読み込み直しや例外がないこと、撃てること
FIGHT = r"""(async (id) => {
  await TK.models.loadFar(id);
  const K = TK.campaign, B = TK.combat;
  K.reset(); const s = K.state(); s.money = 1e9; s.garage.push({ uid: 'gTop', id: TK.SHOP.cards.find(c => c.tier === 7).ids[0] }); const g = K.buy(id); K.assign('player', g.uid);
  TK.game.start(K.battleOpt(0));
  const p = B.player, e = B.tanks.find(t => t.team !== 0);
  for (let i = 0; i < 90; i++) B.update(1 / 30);
  p.input.aim.copy(e.pos); for (let i = 0; i < 300; i++) { p.input.aim.copy(e.pos); B.update(1 / 30); }
  p.reload = 0; let fired = 0; const was = B.on.fire; B.on.fire = (t, a, b) => { if (t === p) fired++; was && was(t, a, b); };
  const shells = B.arty.length; p.input.fire = true; B.update(1 / 30); B.on.fire = was;
  if (B.arty.length > shells) fired++;                       // 斉射は撃った合図が弾ごとに後から出る
  const ok = p.spec.id === id && (p.dead || fired > 0 || (p.spec.arty && p.off > 0.2));
  return ok ? '' : id + ' 出撃で撃てない ' + [p.spec.id, fired, p.off, B.state];
})"""

# 仲間の固定戦闘室の車両が撃てること、4か国の車両で自由戦を始められること
EXTRA = r"""(async () => {
  const B = TK.combat, bad = [];
  // grille は勲章ショップへ移ったので、資金の店に無いものは車庫へ直接入れる
  const give = id => { if (TK.SHOP.ids.includes(id)) return TK.campaign.buy(id); const g = { uid: 't_' + id, id }; TK.campaign.state().garage.push(g); return g; };
  const casemates = ['stug3', 'hetzer', 'su100', 'su152', 'su76', 'jagdpanther', 'nashorn', 'grille', 'elefant', 'jagdtiger', 'stug4', 'jpz4', 'su85', 'isu122', 'marder3', 'brummbar', 'sturmtiger', 'strv103'];
  for (const id of casemates) await TK.models.loadFar(id);
  // 陸上大和（42）は仲間がその場を動かず短い時間で終わることがあるので、重くて遅い追加分は見ない
  const old = ['stug3', 'hetzer', 'su100', 'su152', 'su76', 'jagdpanther', 'nashorn', 'grille'];
  for (const id of casemates) for (const stage of old.includes(id) ? [20, 42] : [20]) {      // ふつうの面と陸上大和（任務ごとの自前の移動がある）
    const K = TK.campaign; K.reset(); const s = K.state(); s.money = 1e9; s.garage.push({ uid: 'gTop', id: TK.SHOP.cards.find(c => c.tier === 7).ids[0] });
    s.crew = [{ uid: 'c1', name: 'a', xp: 20000, tank: null, kills: 0, battles: 0 }];
    const g = give(id); K.assign('c1', g.uid);
    let shots = 0;
    for (let seed = 1; seed <= 4 && !shots; seed++) {
      const o = K.battleOpt(stage); o.seed = seed; B.start(o);
      const mate = B.tanks.find(t => t.spec.id === id && t.team === 0), was = B.on.fire;
      B.on.fire = t => { if (t === mate) shots++; };
      B.player.hp = B.player.spec.hp = 1e9;
      for (let i = 0; i < 30 * 150 && B.state === 'fight'; i++) { mate.hp = mate.spec.hp; B.update(1 / 30); }
      B.on.fire = was;
    }
    if (!shots) bad.push(id + ' の仲間が ' + (stage + 1) + '面で一度も撃たない');
  }
  for (const id of ['su100', 'su76', 'grille']) {      // ドーラの面のように自前の移動で止まる仲間も、照準へ車体を回す
    const K = TK.campaign; K.reset(); const s = K.state(); s.money = 1e9; s.garage.push({ uid: 'gTop', id: TK.SHOP.cards.find(c => c.tier === 7).ids[0] });
    s.crew = [{ uid: 'c1', name: 'a', xp: 0, tank: null, kills: 0, battles: 0 }];
    K.assign('c1', give(id).uid); B.start(K.battleOpt(27));
    const mate = B.tanks.find(t => t.spec.id === id && t.team === 0);
    mate.heading = 0; mate.input.throttle = mate.input.steer = 0; mate.input.aim.set(mate.pos.x + 80, mate.pos.y + 2, mate.pos.z);
    for (let i = 0; i < 240; i++) B.move(mate, 1 / 30);
    if (Math.abs(mate.heading * 180 / Math.PI - 90) > 19) bad.push(id + ' の仲間の車体が照準へ回らない ' + mate.heading);
  }
  for (const id of ['k2', 'ariete', 'type96', 'ztz99', 'merkava4']) for (const mode of ['team', 'solo']) {
    B.start({ mode, stage: 'plain', size: 4, difficulty: 'normal', tank: id, seed: 5 });
    if (!B.player || B.tanks.length < 2) bad.push(id + ' ' + mode + ' 始まらない');
    for (let i = 0; i < 300; i++) B.update(1 / 30);
  }
  TK.campaign.reset();
  return JSON.stringify(bad);
})()"""


async def main():
    async with Page(9425) as p:
        await p.goto("index.html", 4)
        await p.js("localStorage.clear()")
        bad = json.loads(await p.js(SAVE))
        ids = await p.js("TK.SHOP.ids")
        for i in ids:
            r = await p.js(FIGHT + "(" + json.dumps(i) + ")")
            if r:
                bad.append(r)
        bad += json.loads(await p.js(EXTRA))
        bad += p.logs[:8]
        await p.js("localStorage.clear()")
        print(len(ids), "両")
        print("\n".join(bad) or "問題なし")
        sys.exit(1 if bad else 0)


asyncio.run(main())
