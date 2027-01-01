// 戦車戦 - 操作。指ごとに役割（スティック・照準・発射）を分けるので同時に使える
window.TK = window.TK || {};

TK.controls = (function () {
  const state = { x: 0, y: 0, look: { x: 0, y: 0 }, fire: false, mouseFire: false, tap: false, scope: false, he: false };
  const keys = {};
  const roles = new Map();     // pointerId → {role, x, y}
  let stickEl, knobEl, layer, base = null;
  // PC のマウス: ボタンを押さなくても動かせば狙いが動く。画面に固定（ポインターロック）できれば端で止まらない
  let lastMouse = false, leftDown = false, mx = null, my = null, unlocking = false;
  const hooks = { canLock: () => false, onLockLost: () => {} };     // game.js が入れる
  const locked = () => !!layer && document.pointerLockElement === layer;
  function lock() {
    if (!lastMouse || !layer.requestPointerLock || locked() || !hooks.canLock()) return;
    try { const r = layer.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* 固定できなくても、合わせるだけで狙える */ }
  }
  function unlock() { if (locked()) { unlocking = true; document.exitPointerLock(); } }
  // 左ボタンの押し離し（右ボタンを押したまま左を押すと pointerdown は来ず pointermove の buttons が変わるだけ）
  //  Mac のトラックパッドは、指を置いたまま押すと右クリックになるので、右ボタンでも撃てる。
  //  押し離しの通知を取りこぼしても撃てるように、pointerdown は毎回新しい押下と数える。固定が外れていても、ボタンの上でなければ撃つ
  function mouseButtons(e) {
    const left = !!(e.buttons & 3), onField = () => e.target === layer || hooks.canLock() && !!e.target.closest && !e.target.closest('button, input, select, textarea, a, #stick');
    if (left && (!leftDown || e.type === 'pointerdown') && (locked() || onField())) { state.tap = true; state.mouseFire = true; TK.audio.unlock(); }
    if (!left) state.mouseFire = false;
    leftDown = left;
  }
  function mouseMove(e) {
    const onStick = roles.get(e.pointerId) && roles.get(e.pointerId).role === 'stick';
    if (!onStick && (locked() || e.target === layer || roles.has(e.pointerId))) {
      if (locked()) { state.look.x += e.movementX || 0; state.look.y += e.movementY || 0; }
      else if (mx !== null) { state.look.x += e.clientX - mx; state.look.y += e.clientY - my; }
    }
    mx = e.clientX; my = e.clientY;
  }

  // スマホ: 照準の所を2回すばやくたたくと発射（指を動かした・長く触れた場合は数えない）
  let lastTap = null;
  function doubleTap(e) {
    const p = roles.get(e.pointerId);
    if (!p || p.role !== 'aim' || e.pointerType === 'mouse') return;
    if (e.timeStamp - p.t0 > 250 || Math.hypot(e.clientX - p.x0, e.clientY - p.y0) > 10) { lastTap = null; return; }
    if (p.second) { state.tap = true; lastTap = null; }        // ためた指ぶれは捨てる（狙いを動かさずに撃つ）
    else lastTap = { t: e.timeStamp, x: e.clientX, y: e.clientY };
  }
  function radius() { return stickEl.offsetWidth / 2; }
  function moveStick(x, y) {
    if (!base) return;
    const r = radius();
    let dx = x - base.x, dy = y - base.y;
    const d = Math.hypot(dx, dy);
    if (d > r) { dx *= r / d; dy *= r / d; }
    knobEl.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    const dead = v => Math.abs(v) < 0.18 ? 0 : (v - Math.sign(v) * 0.18) / 0.82;
    state.x = dead(dx / r);
    state.y = Math.max(-1, Math.min(1, dead(-dy / r) * 1.25));
  }
  function release(id) {
    const p = roles.get(id);
    if (!p) return;
    roles.delete(id);
    if (p.role === 'stick') { base = null; state.x = state.y = 0; knobEl.style.transform = ''; stickEl.classList.remove('on'); }
    if (p.role === 'fire') { state.fire = false; document.getElementById('fire').classList.remove('on'); }
  }

  function init() {
    stickEl = document.getElementById('stick'); knobEl = document.getElementById('knob');
    layer = document.getElementById('touch'); const fireEl = document.getElementById('fire'), scopeEl = document.getElementById('scope');

    function begin(e, role) {
      e.preventDefault(); e.stopPropagation();
      TK.audio.unlock();
      try { e.target.setPointerCapture(e.pointerId); } catch (err) { /* 取れなくても動く */ }
      const second = role === 'aim' && e.pointerType !== 'mouse' && !!lastTap && e.timeStamp - lastTap.t < 350 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 60;
      roles.set(e.pointerId, { role, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: e.timeStamp, second, hx: 0, hy: 0 });
    }
    addEventListener('pointerdown', e => {
      lastMouse = e.pointerType === 'mouse';
      if (lastMouse) { mouseButtons(e); mx = e.clientX; my = e.clientY; }
    }, true);
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mouseButtons(e); mouseMove(e); } }, true);
    addEventListener('pointerup', e => { if (e.pointerType === 'mouse') mouseButtons(e); }, true);
    document.addEventListener('pointerlockchange', () => {
      if (locked()) return;
      state.mouseFire = false; mx = null;
      if (unlocking) unlocking = false; else hooks.onLockLost();     // Esc などで外れたら一時停止
    });
    // 画面の左下の一帯はスティック、それ以外は照準
    layer.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse') { e.preventDefault(); lock(); return; }
      const left = e.clientX < innerWidth * 0.36 && e.clientY > innerHeight * 0.4 && !document.body.classList.contains('dead');
      const busy = [...roles.values()].some(p => p.role === 'stick');
      if (left && !busy) {
        begin(e, 'stick');
        const r = stickEl.getBoundingClientRect();
        base = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        stickEl.classList.add('on'); moveStick(e.clientX, e.clientY);
      } else {
        begin(e, 'aim');
      }
    });
    stickEl.addEventListener('pointerdown', e => {
      if ([...roles.values()].some(p => p.role === 'stick')) { e.preventDefault(); return; }
      begin(e, 'stick');
      const r = stickEl.getBoundingClientRect();
      base = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      stickEl.classList.add('on'); moveStick(e.clientX, e.clientY);
    });
    fireEl.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button !== 0) return; begin(e, 'fire'); state.fire = true; state.tap = true; fireEl.classList.add('on'); });
    scopeEl.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); state.scope = !state.scope; scopeEl.classList.toggle('on', state.scope); });
    document.getElementById('ammo').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); state.he = !state.he; });

    addEventListener('pointermove', e => {
      const p = roles.get(e.pointerId);
      if (!p) return;
      if (p.role === 'stick') moveStick(e.clientX, e.clientY);
      else if (e.pointerType !== 'mouse') {             // 発射ボタンを押した指でも狙いを動かせる（マウスは上で足している）
        let dx = e.clientX - p.x, dy = e.clientY - p.y;
        if (p.second) {                                 // 2回目のたたきらしい指は、なぞりと分かるまで動きをためる
          if (e.timeStamp - p.t0 <= 250 && Math.hypot(e.clientX - p.x0, e.clientY - p.y0) <= 10) { p.hx += dx; p.hy += dy; dx = dy = 0; }
          else { p.second = false; dx += p.hx; dy += p.hy; }
        }
        state.look.x += dx; state.look.y += dy;
      }
      p.x = e.clientX; p.y = e.clientY;
    });
    addEventListener('pointerup', e => { doubleTap(e); release(e.pointerId); });
    addEventListener('pointercancel', e => release(e.pointerId));
    addEventListener('lostpointercapture', e => release(e.pointerId), true);
    const typing = e => !!(e.target.closest && e.target.closest('input, textarea, select'));   // 入力欄では貼り付けやキー入力を止めない
    addEventListener('contextmenu', e => { if (!typing(e)) e.preventDefault(); });

    // ホイール: 奥へ回すと照準鏡、手前へ回すと戻る。戦っている間だけ（メニューの画面送りはそのまま）
    addEventListener('wheel', e => {
      if (!e.deltaY || !hooks.canLock()) return;
      state.scope = e.deltaY < 0; scopeEl.classList.toggle('on', state.scope);
    }, { passive: true });
    addEventListener('keydown', e => {
      if (typing(e)) return;
      const k = e.key.toLowerCase();
      keys[k] = true;
      if (k === 'escape' && !locked() && hooks.canLock()) hooks.onLockLost();   // 固定できていないときも Esc で一時停止
      if (k === ' ') { if (!e.repeat) state.tap = true; state.fire = true; e.preventDefault(); TK.audio.unlock(); }
      if ((k === 'shift' || k === 'r') && !e.repeat) { state.scope = !state.scope; scopeEl.classList.toggle('on', state.scope); }
      if (k === 'q' && !e.repeat && !document.getElementById('ammo').hidden) state.he = !state.he;
      if (k.startsWith('arrow')) e.preventDefault();
    });
    addEventListener('keyup', e => { if (typing(e)) return; keys[e.key.toLowerCase()] = false; if (e.key === ' ') { state.fire = false; e.preventDefault(); } });
    addEventListener('blur', () => { reset(); leftDown = false; });
  }
  function reset() {
    for (const id of [...roles.keys()]) release(id);
    for (const k in keys) keys[k] = false;
    state.fire = state.mouseFire = state.tap = false; leftDown = false; state.look.x = state.look.y = 0; mx = null; lastTap = null;
  }
  function drive() {
    let x = state.x, y = state.y;
    if (keys.w || keys.arrowup) y = 1;
    if (keys.s || keys.arrowdown) y = -1;
    if (keys.a || keys.arrowleft) x = -1;
    if (keys.d || keys.arrowright) x = 1;
    return { x, y };
  }
  return { init, state, drive, reset, lock, unlock, hooks, held: k => !!keys[k] };
})();
