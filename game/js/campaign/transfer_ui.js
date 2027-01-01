// 戦車戦 - 確認の窓と、引き継ぎコードの画面（ページの中では confirm などが使えないので自前で出す）
window.TK = window.TK || {};

// はい／やめるの確認。はいを押したときだけ yes() を呼ぶ
TK.ask = function (text, label, yes) {
  const $ = id => document.getElementById(id);
  $('askText').textContent = text; $('askYes').textContent = label; $('ask').hidden = false;
  $('askNo').onclick = () => { $('ask').hidden = true; };
  $('askYes').onclick = () => { $('ask').hidden = true; yes(); };
};

TK.transferUI = (function () {
  const $ = id => document.getElementById(id);
  let done = null;
  const say = text => { $('xMsg').textContent = text; if (text) $('xMsg').scrollIntoView({ block: 'nearest' }); };   // 低い画面でも見えるように
  // onLoad: 読み込んだあとに呼ぶ（元の画面の描き直し）
  // 圧縮が終わるまではコピーできないようにする（空のままコピーして、元の端末を消してしまわないように）
  async function write() {
    $('xOut').value = ''; $('xCopy').disabled = true;
    $('xOut').value = await TK.transfer.pack(); $('xCopy').disabled = false;
  }
  function open(onLoad) {
    done = onLoad;
    write(); $('xIn').value = ''; say(''); $('xfer').hidden = false;
  }
  function copy() {
    if (!$('xOut').value) return;
    const fail = () => { $('xOut').focus(); $('xOut').select(); say('自動でコピーできませんでした。選ばれた文字を長押し（PCは Ctrl+C）でコピーしてください'); };
    try { navigator.clipboard.writeText($('xOut').value).then(() => say('コピーしました'), fail); } catch (e) { fail(); }
  }
  const brief = c => 'クリア ' + c.cleared + '面・戦功 ' + c.merit + '・資金 ' + c.money + ' G・戦車 ' + c.garage.length + '両';
  async function load() {
    const r = await TK.transfer.unpack($('xIn').value);
    if (r.error) return say(r.error);
    say('');
    TK.ask('今の進み: ' + brief(TK.campaign.state()) + '\n読み込む進み: ' + brief(r.campaign) + '\n今の進みは消えて、読み込む進みになります。', '上書きする', () => {
      const saved = TK.transfer.apply(r);
      write(); $('xIn').value = '';
      say(saved ? '読み込みました' : '読み込みましたが、この端末には保存できませんでした。閉じると消えます');
      if (done) done();
    });
  }
  function init() {
    $('xCopy').onclick = copy; $('xLoad').onclick = load; $('xClose').onclick = () => { $('xfer').hidden = true; };
  }
  return { open, init };
})();
