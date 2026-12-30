// 戦車戦 - 演出（2026-12-30）: 命中の印、撃破の帯、連続撃破、画面の揺れと寄り、効果音。音量の画面の「演出」で切り替えられる
window.TK = window.TK || {};
TK.juice = (function () {
  const KEY = 'tk.juice', CHAIN_SEC = 6;
  let on = true, chain = 0, last = -99, streak = 0, box = null;
  try { on = localStorage.getItem(KEY) !== 'off'; } catch (e) {}
  const label = () => on ? '演出 新' : '演出 前のまま';
  const paint = () => { for (const b of document.querySelectorAll('.juiceBtn')) b.textContent = label(); };
  function toggle() { on = !on; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) {} if (!on && box) box.textContent = ''; paint(); }
  function add(cls, html, ms) {
    if (!box) { box = document.createElement('div'); box.id = 'juice'; document.body.appendChild(box); }
    for (const d of box.querySelectorAll('.' + cls)) d.remove();
    const d = document.createElement('div'); d.className = cls; d.innerHTML = html; box.appendChild(d);
    setTimeout(() => d.remove(), ms);
  }
  const reset = () => { chain = 0; streak = 0; last = -99; if (box) box.textContent = ''; };
  // 自分の弾が当たった。kind: 'pen' | 'partial' | 'bounce'
  function hit(kind) {
    if (!on) return;
    add('jHit ' + kind, '✕', 280);
    TK.audio.chime(kind === 'bounce' ? [320] : [1250], 0.05, 0.12);
  }
  const CHAIN = ['', '', '2連続撃破！', '3連続撃破！！', '4連続撃破！！！', '無双！！！！'];
  const STREAK = { 5: '5両撃破　止まらない', 10: '10両撃破　鬼神', 15: '15両撃破　伝説' };
  // 自分が撃破した。時刻は戦闘の中の秒
  function kill(name, time) {
    if (!on) return false;
    chain = time - last <= CHAIN_SEC ? chain + 1 : 1; last = time; streak++;
    const top = CHAIN[Math.min(chain, CHAIN.length - 1)] || STREAK[streak] || '';
    const esc = String(name).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
    add('jKill', (top ? '<b>' + top + '</b>' : '') + '<span>✠ 撃破　' + esc + '</span>', 1800);
    add('jFlash', '', 350);
    TK.audio.chime([520, 780, 1040].map(f => f * (1 + 0.12 * (Math.min(chain, 5) - 1))), 0.07, 0.22);
    return true;
  }
  const died = () => { streak = 0; chain = 0; };
  document.addEventListener('DOMContentLoaded', paint);
  return { toggle, hit, kill, died, reset, active: () => on };
})();
