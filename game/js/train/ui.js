// 戦車戦 - 装甲列車戦の画面の操作と表示: 乗る／降りるのボタン（F キー）と、上の得点欄
window.TK = window.TK || {};

TK.trainUI = (function () {
  let btn = null;
  const mode = () => { const M = TK.combat.mission; return M && M.kind === 'train' && M.train ? M : null; };
  function act() {
    const B = TK.combat, p = B.player;
    if (!mode() || !p || p.dead || B.state !== 'fight') return;
    if (B.net && B.net.guest) { p.input.ride = p.riding ? 2 : 1; return; }      // 通信の参加者は、部屋主に頼む
    if (p.riding) TK.trainRide.leave(p, false); else TK.trainRide.board(p);
  }
  function button() {
    if (btn) return btn;
    btn = document.createElement('button'); btn.id = 'boardBtn'; btn.hidden = true;
    btn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); act(); });
    (document.getElementById('fire').parentNode || document.body).appendChild(btn);
    addEventListener('keydown', e => { if (e.code === 'KeyF' && !e.repeat && !btn.hidden) act(); });
    return btn;
  }
  // 列車のある方向の矢印（狙っている向きから45度より外にあるとき）
  let way = null;
  function arrow(M, p) {
    if (!way) { way = document.createElement('div'); way.id = 'trainWay'; way.innerHTML = '<b>▲</b><span></span>'; button().parentNode.appendChild(way); }
    let on = !!(M && p && !p.dead && !p.riding && TK.combat.state === 'fight'), turn = 0, d = 0;
    if (on) {
      const o = TK.trainMode.pos(M.train.s), a = p.input.aim, dx = o.x - p.pos.x, dz = o.z - p.pos.z;
      turn = Math.atan2(a.x - p.pos.x, a.z - p.pos.z) - Math.atan2(dx, dz); turn = Math.atan2(Math.sin(turn), Math.cos(turn)); d = Math.hypot(dx, dz);
      on = d > 30 && Math.abs(turn) > Math.PI / 4;
    }
    way.hidden = !on;
    if (!on) return;
    const r = TK.trainMode.rider();
    way.style.color = '#' + TK.trainView.tone(r ? r.team : -1).toString(16).padStart(6, '0');
    way.firstChild.style.transform = 'rotate(' + Math.round(turn * 180 / Math.PI) + 'deg)';
    way.lastChild.textContent = Math.round(d) + 'm';
  }
  function hud() {
    const B = TK.combat, M = mode(), p = B.player, b = button();
    arrow(M, p);
    if (!M || !p || p.dead || B.state !== 'fight') { b.hidden = true; return; }
    const no = p.riding ? null : TK.trainRide.refuse(p);
    b.hidden = !p.riding && !!no && no.why !== 'wait';
    if (b.hidden) return;
    b.disabled = !!no;
    const key = matchMedia('(pointer: fine)').matches, text = p.riding ? key ? '降りる [F]' : '降りる' : no ? '乗れるまで ' + Math.ceil(no.wait) : key ? '乗る [F]' : '乗る';
    if (b.dataset.k !== text) { b.dataset.k = text; b.textContent = text; }
  }
  // 画面上の得点欄: 開けた関門の数と、進んだ距離
  function head(M) {
    const T = M.train;
    return '<span><em class="good">' + T.passed[0] + '／' + TK.trainMode.pct(0) + '%</em>:<em class="bad">' + T.passed[1] + '／' + TK.trainMode.pct(1) + '%</em></span>';
  }
  return { hud, head, act };
})();
