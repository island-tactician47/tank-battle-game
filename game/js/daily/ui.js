// 日替わり作戦の画面: 今日の戦場と貸し出し車両、段位、出撃。戦いの結果の文もここで作る
window.TK = window.TK || {};
TK.dailyUI = (() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const STAGE_NAME = { plain: '草原', town: '市街地', desert: '砂漠', snow: '雪原', forest: '森' };
  let note = '';

  function draw() {
    const D = TK.daily, p = D.plan(D.today()), s = D.load(), best = s.best && s.best.date === p.date ? s.best : null;
    $('dailyBody').innerHTML =
      (note ? '<p class="bad">' + note + '</p>' : '') +
      '<p class="dyHead"><b>' + p.date + '</b>　戦場: <b>' + STAGE_NAME[p.stage] + '</b>　時代: <b>' + p.eraName + '</b></p>' +
      '<p class="dyHead">段位: <b class="good">' + D.RANKS[s.rank] + '</b>　<span class="dim">勝つと上がって敵が増え、負けると下がる</span></p>' +
      '<div class="dyList">' + p.loaners.map(id => '<span>' + TK.byId[id].name + '</span>').join('') + '</div>' +
      '<p class="dim">味方のAI3両と、3波の敵を耐える。車両は改造なしの貸し出しで、波が変わるたびに全員が次の車両に乗り換える（やられた仲間も戻る）。自分がやられたら負け。勲章と経験値は増えない。</p>' +
      (best ? '<p>今日の自己ベスト: ' + (best.win ? '勝利' : '第' + best.wave + '波で敗北') + '・自分の撃破 ' + best.kills + ' 両（' + D.RANKS[best.rank] + '）</p>' : '') +
      '<div class="dyGo"><button class="cGo" data-act="go">出撃</button></div>';
  }
  function open() {
    if (TK.daily.settle()) note = '前の日替わり作戦は途中で抜けたので、負けとして数えました';
    $('menu').hidden = true; $('result').hidden = true; $('daily').hidden = false;
    draw(); note = '';
  }
  function result(r) {
    const D = TK.daily;
    return '日替わり作戦 ' + r.date + '　' + (r.win ? '3波を耐えた' : '第' + r.wave + '波で敗北') + '・自分の撃破 ' + r.mine + ' 両<br>段位: ' +
      D.RANKS[r.before] + (r.rank === r.before ? '' : ' → <b class="' + (r.rank > r.before ? 'good' : 'bad') + '">' + D.RANKS[r.rank] + '</b>') +
      (r.fresh ? '<br>今日の自己ベスト' : '');
  }
  function init() {
    $('daily').addEventListener('click', e => {
      const b = e.target.closest('button[data-act]'); if (!b) return;
      if (b.dataset.act === 'menu') { $('daily').hidden = true; $('menu').hidden = false; }
      else if (b.dataset.act === 'go') {
        if (TK.netUI.inRoom()) { note = '通信の部屋にいる間は遊べません（1人用です）'; draw(); return; }
        TK.game.start(TK.daily.battleOpt());
      }
    });
  }
  return { open, result, init };
})();
