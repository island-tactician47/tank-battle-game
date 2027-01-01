// 戦車戦 - 演出（2026-12-30）: 命中の音、撃破の帯、連続撃破、アシスト、残り耐久が少ないときの縁、画面の揺れ、効果音
window.TK = window.TK || {};
TK.juice = (function () {
  const CHAIN_SEC = 6;
  let chain = 0, last = -99, box = null;
  function add(cls, html, ms) {
    if (!box) { box = document.createElement('div'); box.id = 'juice'; document.body.appendChild(box); }
    for (const d of box.querySelectorAll('.' + cls)) d.remove();
    const d = document.createElement('div'); d.className = cls; d.innerHTML = html; box.appendChild(d);
    setTimeout(() => d.remove(), ms);
  }
  const reset = () => { chain = 0; last = -99; low(1); if (box) box.textContent = ''; };
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  // 自分が削った敵を味方が倒した
  function assist(name) { add('jAssist', 'アシスト　' + esc(name), 1500); }
  // 残り耐久が少ないとき、画面の縁を控えめに赤くする。rate は残りの割合（毎コマ呼ぶ）
  let edge = null, shown = 0;
  function low(rate) {
    const a = rate > 0 && rate < 0.3 ? Math.round((0.35 + (0.3 - rate) * 1.5) * 50) / 50 : 0;
    if (a === shown) return;
    if (!edge) { edge = document.createElement('div'); edge.id = 'lowhp'; document.body.appendChild(edge); }
    shown = a; edge.style.opacity = a;
  }
  // 自分の弾が当たった。kind: 'pen' | 'partial' | 'bounce'
  function hit(kind) {
    TK.audio.chime(kind === 'bounce' ? [320] : [1250], 0.05, 0.12);
  }
  // 自分が撃破した。時刻は戦闘の中の秒
  function kill(name, time) {
    chain = time - last <= CHAIN_SEC ? chain + 1 : 1; last = time;
    const top = chain >= 2 ? chain + '連続撃破' : '';
    add('jKill', (top ? '<b>' + top + '</b>' : '') + '<span>✠ 撃破　' + esc(name) + '</span>', 1800);
    add('jFlash', '', 350);
    TK.audio.chime([520, 780, 1040].map(f => f * (1 + 0.12 * (Math.min(chain, 5) - 1))), 0.07, 0.22);
    return true;
  }
  const died = () => { chain = 0; };
  return { hit, kill, assist, low, died, reset };
})();
