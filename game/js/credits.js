// 戦車戦 - スタッフロール。架空兵器群を初めて倒した時（ベテルギウスを手に入れた時）に、結果の画面の上に流す。クリック・キー・ボタンで閉じる
window.TK = window.TK || {};

TK.credits = (function () {
  const NAME = 'Strange_Salt';
  const ROLES = ['企画', 'ディレクター', 'ゲームデザイン', 'プログラム', '車両モデル', '戦場づくり', 'AI調整', '音楽', '効果音', '翻訳', 'テストプレイ', 'プロデューサー'];
  let box = null, from = 0;
  function close() {
    if (!box) return;
    box.remove(); box = null;
    removeEventListener('keydown', key, true);
  }
  // 開いた直後は閉じない（戦いの最後に押していたキーで、流れる前に消えないように）
  function key(e) { e.stopPropagation(); e.preventDefault(); if (performance.now() - from > 1500 && !e.repeat) close(); }
  function play() {
    close();
    from = performance.now();
    box = document.createElement('div'); box.id = 'credits';
    box.innerHTML = '<div class="crRoll"><h2>戦車戦</h2><p class="crLead">架空兵器群を撃破した</p>' +
      ROLES.map(r => '<h4>' + r + '</h4><p>' + NAME + '</p>').join('') +
      '<p class="crEnd">遊んでくれてありがとう</p></div><button type="button">閉じる</button>';
    document.body.appendChild(box);
    box.addEventListener('click', () => { if (performance.now() - from > 1500) close(); });
    addEventListener('keydown', key, true);
  }
  return { play, close };
})();
