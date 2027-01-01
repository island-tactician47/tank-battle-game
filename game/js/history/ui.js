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

  const ERAS = { ww2: '第二次世界大戦', cold: '冷戦', modern: '現代戦', sequel: '続編（負けた側の立場で）' };
  // 一覧と説明に出す両数（自分と仲間の4両を含み、後から来る波も数える）
  function sides(b) {
    const D = b.map ? TK.HMAPS[b.map] : null;
    return { ally: 1 + b.allies.length + (D ? D.friends.length + (D.engineers || []).length : 0), foe: D ? D.foes.length + (D.pursue ? D.pursue.total : 0) : b.foes.length };
  }

  function open() {
    H.state();                                         // 読むのは最初の1回だけ（保存できない環境で読み直すと消える）
    $('menu').hidden = true; $('result').hidden = true; $('hist').hidden = false;
    TK.teamUI.reset();
    pick = H.nextStage();
    draw();
  }
  function close() { $('hist').hidden = true; TK.teamUI.reset(); }

  function draw() {
    const s = H.state(), rec = s.rec, gift = TK.byId[H.GIFT].name;
    let h = '<div class="cCols"><div class="cList">', era = '';
    const main = H.main().length, got = TK.campaign.state().garage.some(g => g.id === H.GIFT2);      // 後半の報酬は、もらうまで名前を伏せる
    h += '<p class="dim">' + (s.gift ? '★ 前半クリアの報酬「' + gift + '」は受け取り済み' : '前半（1〜' + main + '面）を全部クリアすると「' + gift + '」がもらえる') + '<br>' +
      (got ? '★ 後半クリアの報酬「' + TK.byId[H.GIFT2].name + '」は受け取り済み' : '後半（' + (main + 1) + '〜' + TK.HISTORY.length + '面）を全部クリアすると「？？？」が手に入る') + '</p>';
    TK.HISTORY.forEach((b, i) => {
      const n = sides(b), lock = !H.unlocked(i);
      if (b.era !== era) { era = b.era; h += '<h4>' + ERAS[era] + '</h4>'; }
      h += '<button class="stg' + (i === pick ? ' on' : '') + '" data-act="pick" data-v="' + i + '"' + (lock ? ' style="opacity:.5"' : '') + '><span>' + (i + 1) + '. ' + b.name + (H.won(b.id) ? ' ✓' : '') + (lock ? ' 🔒' : '') + '</span>' +
        '<small>' + b.army + '　味方 ' + n.ally + '　敵 ' + n.foe + (s.paid[b.id] ? '　再クリア 勲章' + H.againFor(i) : '　初回 勲章' + H.medalsFor(i)) + '</small></button>';
    });
    const b = TK.HISTORY[pick], r = rec[b.id], D = b.map ? TK.HMAPS[b.map] : null, K = D && D.phases ? { name: D.kindName, goal: D.goal } : TK.missions.KINDS[b.mission], n = sides(b);
    const lock = !H.unlocked(pick), grade = k => H.GRADES[b.crewSkill[k]].name;
    h += '</div><div class="cSide"><h3>' + (pick + 1) + '. ' + b.name + '</h3>' +
      '<p class="dim">' + b.when + '　' + b.place + '</p>' +
      '<p>' + esc(b.story) + '</p>' +
      '<p class="mGoal">任務: ' + K.name + '　' + K.goal + '</p>' +
      '<p>戦車兵の練度: 味方 ' + grade(0) + '　敵 ' + grade(1) + '</p>' +
      '<p>' + (s.paid[b.id] ? 'もう一度クリアすると 勲章 ' + H.againFor(pick) + '個' : '初めてのクリアで 勲章 ' + H.medalsFor(pick) + '個') + '</p>' +
      '<h4>出撃する隊（4両）</h4>' + TK.teamUI.summary(pick) +
      '<p class="dim">' + (b.fiction ? 'この隊は架空の追加。車両がない枠は: ' : '史実ではこの4両: ') + group([b.player].concat(b.allies)) + '</p>' +
      '<button class="cGo" data-act="go"' + (lock ? ' disabled' : '') + '>出撃</button>' +
      (lock ? '<p class="dim">' + pick + '面に勝つと出撃できます</p>' : '') +
      '<h4>自分の側: ' + b.side + '（' + n.ally + '両）</h4>' +
      (D ? '<h4>味方の部隊</h4><p>' + group(D.friends.concat(D.engineers || []).map(x => x.id)) + '</p>' : '') +
      '<h4>敵（' + n.foe + '両）</h4><p>' + group(b.foes) + '</p>' +
      '<p class="dim">地形: ' + TK.STAGES[b.stage].name + '</p>' +
      '<p class="dim">練度の根拠: ' + esc(b.skillNote) + '</p>' +
      '<p class="dim">史実との違い: ' + esc(b.note) + '</p>' +
      (r ? '<p class="dim">記録: 挑戦 ' + (+r.tries || 0) + '回・勝ち ' + (+r.wins || 0) + '回' + (r.best ? '・最短 ' + clock(r.best) : '') + '</p>' : '') +
      '</div></div>';
    TK.campaignUI.keep($('hist'), () => { $('histBody').innerHTML = TK.teamUI.on() ? TK.teamUI.screen(pick) : h; });
    TK.netUI.backLabel('hist');      // 描いた後に呼ぶ（下の帯の「戻る」を出すか決める）
    TK.stock.loadImages(draw);
    if (TK.teamUI.on()) return;
    const on = document.querySelector('#hist .stg.on'); if (on) on.scrollIntoView({ block: 'nearest' });
  }

  function act(a, v) {
    let top = -1;
    if (TK.teamUI.ACTS.includes(a)) top = TK.teamUI.act(a, v, $('hist')).top;
    else if (a === 'pick') pick = +v;
    else if (a === 'go') { const o = H.battleOpt(pick); if (!o) return; close(); TK.game.start(o); return; }
    else if (a === 'menu') { close(); if (TK.netUI.inRoom()) TK.netUI.open(); else TK.game.toMenu(); return; }
    else if (a === 'reset') TK.ask('史実モードの記録を消しますか？（受け取った報酬は残り、二度はもらえません）', '消す', () => { H.reset(); pick = 0; draw(); });
    draw();
    if (top >= 0) $('hist').scrollTop = top;
  }
  function init() {
    $('hist').addEventListener('click', e => { const b = e.target.closest('button[data-act]'); if (b && !b.disabled) act(b.dataset.act, b.dataset.v); });
  }

  // 結果
  function result(r) {
    const L = ['撃破 ' + r.kills + '／' + r.foes + '両（うち自分 ' + r.myKills + '両）　失った味方 ' + r.lost + '両　' + clock(r.sec)];
    if (r.win) L.push(r.first ? '★ 初めての勝利' : '最短 ' + clock(r.best));
    if (r.medals) L.push((r.again ? '★ クリア報酬: 勲章 ' : '★ 初回クリア報酬: 勲章 ') + r.medals + '個');
    if (r.opened) L.push(r.opened + '面が開いた');
    if (r.ratte) L.push('★★ 後半（続編）を全部クリア！「' + TK.byId[H.GIFT2].name + '」が車庫に加わった');
    if (r.gift) L.push('★★ 史実モードの前半' + H.main().length + '面を全部クリア！「' + TK.byId[H.GIFT].name + '」が車庫に加わった');
    else if (r.win && r.first && r.all) L.push('★ 史実モードの全' + H.main().length + '面に勝利！');
    return L.join('<br>');
  }
  return { open, close, init, result };
})();
