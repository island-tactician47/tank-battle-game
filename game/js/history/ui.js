// 戦車戦 - 史実モードの画面（戦いを選ぶ・説明・出撃）と、戦いのあとの結果の表示
window.TK = window.TK || {};

TK.historyUI = (function () {
  const H = TK.history, $ = id => document.getElementById(id);
  let pick = 0;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const clock = s => Math.floor(s / 60) + '分' + String(s % 60).padStart(2, '0') + '秒';
  // 同じ車両は「ティーガー ×2」のようにまとめる
  function group(ids) {
    const n = {}; for (const id of ids) n[id] = (n[id] || 0) + 1;
    return Object.keys(n).map(id => TK.byId[id].name + (n[id] > 1 ? ' ×' + n[id] : '')).join('、');
  }

  function open() {
    H.state();                                         // 読むのは最初の1回だけ（保存できない環境で読み直すと消える）
    $('menu').hidden = true; $('result').hidden = true; $('hist').hidden = false;
    draw();
  }
  function close() { $('hist').hidden = true; }

  function draw() {
    const rec = H.state().rec;
    let h = '<div class="cCols"><div class="cList">';
    TK.HISTORY.forEach((b, i) => {
      const r = rec[b.id];
      h += '<button class="stg' + (i === pick ? ' on' : '') + '" data-act="pick" data-v="' + i + '"><span>' + (i + 1) + '. ' + b.name + (r && r.wins ? ' ✓' : '') + '</span>' +
        '<small>' + b.when + '・' + (b.map && TK.HMAPS[b.map].kindName || TK.missions.KINDS[b.mission].name) + '</small></button>';
    });
    const b = TK.HISTORY[pick], r = rec[b.id], D = b.map ? TK.HMAPS[b.map] : null, K = D && D.phases ? { name: D.kindName, goal: D.goal } : TK.missions.KINDS[b.mission];
    h += '</div><div class="cSide"><h3>' + b.name + '</h3>' +
      '<p class="dim">' + b.when + '　' + b.place + '</p>' +
      '<p>' + esc(b.story) + '</p>' +
      '<p class="mGoal">任務: ' + K.name + '　' + K.goal + '</p>' +
      '<h4>自分の側: ' + b.side + '</h4><p>自分 ' + TK.byId[b.player].name + '　仲間 ' + group(b.allies) + '</p>' +
      (D ? '<h4>味方の部隊</h4><p>' + group(D.friends.concat(D.engineers || []).map(x => x.id)) + '</p>' : '') +
      '<h4>敵</h4><p>' + group(b.foes) + '</p>' +
      '<p class="dim">地形: ' + TK.STAGES[b.stage].name + '</p>' +
      '<p class="dim">史実との違い: ' + esc(b.note) + '</p>' +
      (r ? '<p class="dim">記録: 挑戦 ' + (+r.tries || 0) + '回・勝ち ' + (+r.wins || 0) + '回' + (r.best ? '・最短 ' + clock(r.best) : '') + '</p>' : '') +
      '<button class="cGo" data-act="go">出撃</button></div></div>';
    $('histBody').innerHTML = h;
    const on = document.querySelector('#hist .stg.on'); if (on) on.scrollIntoView({ block: 'nearest' });
  }

  function act(a, v) {
    if (a === 'pick') pick = +v;
    else if (a === 'go') { close(); TK.game.start(H.battleOpt(pick)); return; }
    else if (a === 'menu') { close(); TK.game.toMenu(); return; }
    else if (a === 'reset') TK.ask('史実モードの記録を消しますか？', '消す', () => { H.reset(); draw(); });
    draw();
  }
  function init() {
    $('hist').addEventListener('click', e => { const b = e.target.closest('button[data-act]'); if (b && !b.disabled) act(b.dataset.act, b.dataset.v); });
  }

  // 結果
  function result(r) {
    const L = ['撃破 ' + r.kills + '／' + r.foes + '両（うち自分 ' + r.myKills + '両）　失った味方 ' + r.lost + '両　' + clock(r.sec)];
    if (r.win) L.push(r.first ? '★ 初めての勝利' : '最短 ' + clock(r.best));
    if (r.win && r.first && r.all) L.push('★ 史実モードの全' + TK.HISTORY.length + '戦に勝利！');
    return L.join('<br>');
  }
  return { open, close, init, result };
})();
