// 戦車戦 - 操作説明（メニュー右上の「操作説明」）。写真は js/help_img.js（実際の画面を撮ったもの）
window.TK = window.TK || {};

TK.help = (function () {
  const $ = id => document.getElementById(id);
  const key = k => '<kbd>' + k + '</kbd>';
  // 写真の上の番号: [横%, 縦%]。番号の順に下の説明が並ぶ
  const HUD_MARKS = [[20.5, 12], [84.5, 11], [53.5, 50], [87, 89], [94, 72], [85, 72], [13.5, 75]];
  const HUD_TEXT = ['自分の耐久と、仲間の様子', '地図。下に一時停止と設定', '照準。狙いが定まって装填が済むと緑になる', '発射ボタン', '照準鏡', '弾の切り替え（撃ち分けられる車両だけ）', '移動のスティック（スマホ）'];
  const shot = (k, marks) => {
    const src = TK.HELP_IMG && TK.HELP_IMG[k];
    if (!src) return '';
    return '<div class="helpShot"><img src="' + src + '" alt="">' + (marks || []).map(([x, y], i) => '<i style="left:' + x + '%;top:' + y + '%">' + (i + 1) + '</i>').join('') + '</div>';
  };
  const row = (keys, text) => '<tr><th>' + keys + '</th><td>' + text + '</td></tr>';
  function body() {
    return '<h3>画面の見方</h3>' + shot('hud', HUD_MARKS) +
      '<ol>' + HUD_TEXT.map(t => '<li>' + t + '</li>').join('') + '</ol><p>履帯が切れると、画面の右下に修理までの秒数が出る。速度計は設定で出せる。</p>' +
      '<h3>PCの操作</h3><table>' +
      row(key('W') + key('A') + key('S') + key('D'), '移動（矢印キーでもよい）') +
      row('<span>マウスを動かす</span>', '照準') +
      row('<span>左クリック</span>' + key('Space'), '発射') +
      row(key('Shift') + key('R') + '<span>ホイール</span>', '照準鏡') +
      row(key('Q'), '徹甲弾と榴弾の切り替え（撃ち分けられる車両だけ）') +
      row(key('1') + key('2') + key('3') + key('4'), '仲間への命令') +
      row(key('Esc'), 'カーソルを戻して一時停止') +
      '</table>' +
      '<h3>スマホの操作</h3><table>' +
      row('<span>左下のスティック</span>', '移動') +
      row('<span>画面をなぞる</span>', '照準') +
      row('<span>発射ボタン／2回たたく</span>', '発射') +
      '</table>' +
      '<h3>照準鏡</h3>' + shot('scope') + '<p>遠くの相手を大きく見て狙う。</p>' +
      '<h3>自走砲の狙い方</h3>' + shot('arty') + '<p>照準鏡のボタンで、上から着弾点を決める画面になる。丸を敵に合わせて撃つ。弾は山なりに飛び、少し遅れて落ちる。</p>';
  }
  function open() { $('helpBody').innerHTML = body(); $('helpBox').hidden = false; $('helpBox').querySelector('.xbox').scrollTop = 0; }
  function close() { $('helpBox').hidden = true; $('helpBody').innerHTML = ''; }
  return { open, close };
})();
