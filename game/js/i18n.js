// 戦車戦 - 言語（日本語・English・中文）。データと保存は日本語のまま、画面に出る直前で訳す
//  辞書は js/lang/dict.js の [日本語, 英語, 中国語]。{0} を含む行は型（数や名前が入る）
//  画面の文字は MutationObserver、canvas の文字は fillText の差し替えで訳す。日本語のときは何もしない
//  訳さない所は、要素に translate="no" を付ける（人が入力した名前・合言葉など）
window.TK = window.TK || {};

TK.i18n = (function () {
  const KEY = 'tk-lang', LANGS = { ja: '日本語', en: 'English', zh: '中文' };
  let lang = 'ja';
  try { const s = localStorage.getItem(KEY); if (Object.prototype.hasOwnProperty.call(LANGS, s)) lang = s; } catch (e) {}
  const JP = /[぀-ヿ㐀-鿿々]/, KANA = /[ぁ-ゖァ-ヺ]/;
  const exact = new Map(), patterns = [], heads = new Map(), cache = new Map(), missing = new Set();
  const names = new Set();                                    // 通信の相手が付けた名前（訳さずに出す）
  function name(n) { if (typeof n === 'string' && JP.test(n) && !names.has(n)) { names.add(n); cache.clear(); } }
  function forget() { names.clear(); cache.clear(); }
  // 辞書に無い記号は、言語に合わせて置き換える
  const MARKS = { en: { '（': ' (', '）': ')', '・': ', ', '、': ', ', '。': '. ', '　': '\u2003', '：': ': ', '！': '!', '？': '?', '「': '"', '」': '"', '『': '"', '』': '"', '／': ' / ', '〜': '–', '～': '–', '＋': '+', '－': '-' }, zh: { '・': '·' } };

  function load(rows) {
    const col = lang === 'en' ? 1 : 2;
    for (const r of rows) {
      const jp = r[0], to = r[col];
      if (to === undefined) continue;
      if (/\{\d\}/.test(jp)) {
        const order = [], src = jp.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{(\d)\}/g, (m, n) => { order.push(+n); return '(.+?)'; });
        patterns.push({ re: new RegExp('^' + src + '$'), order, to });
      } else {
        exact.set(jp, to);
        let list = heads.get(jp[0]);
        if (!list) heads.set(jp[0], list = []);
        list.push(jp);
      }
    }
    for (const list of heads.values()) list.sort((a, b) => b.length - a.length);
    patterns.sort((a, b) => b.re.source.length - a.re.source.length);
  }

  // 英語は、語と語の間に空白を足す
  const join = (a, b) => a && b && lang === 'en' && /[A-Za-z0-9).,:!?%★☆]$/.test(a) && /^[A-Za-z0-9(★☆]/.test(b) ? a + ' ' + b : a + b;
  // つないで作った文は、辞書の長い語から順に切り出して訳す
  function pieces(s) {
    let out = '', plain = '';
    for (let i = 0; i < s.length;) {
      const list = heads.get(s[i]);
      // 数字で始まる語は、大きな数の途中（38両の「8両」）には当てない
      const key = list && list.find(k => s.startsWith(k, i) && !(/\d/.test(k[0]) && /\d/.test(s[i - 1] || '')));
      // 通信の相手の名前は、辞書の語より短くなければ名前を優先する
      let own = '';
      for (const k of names) if (k.length > own.length && s.startsWith(k, i)) own = k;
      if (own && own.length >= (key ? key.length : 0)) { out = join(join(out, plain), own); plain = ''; i += own.length; continue; }
      if (key) { out = join(join(out, plain), exact.get(key)); plain = ''; i += key.length; continue; }
      const mark = MARKS[lang][s[i]];
      if (mark !== undefined) { out = join(out, plain) + mark; plain = ''; i++; continue; }
      plain += s[i++];
    }
    return join(out, plain);
  }
  function core(s) {
    if (names.has(s)) return s;
    const hit = exact.get(s);
    if (hit !== undefined) return hit;
    for (const p of patterns) {
      const m = p.re.exec(s);
      if (m) return p.to.replace(/\{(\d)\}/g, (x, n) => { const k = p.order.indexOf(+n); return k < 0 ? x : tr(m[k + 1]); });
    }
    return pieces(s);
  }
  function tr(s) {
    if (lang === 'ja' || typeof s !== 'string' || !JP.test(s)) return s;
    let v = cache.get(s);
    if (v === undefined) {
      const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s);
      v = m[1] + core(m[2]) + m[3];
      if (KANA.test(v) || lang === 'en' && JP.test(v)) missing.size < 2000 && missing.add(s);
      if (cache.size > 20000) cache.clear();
      cache.set(s, v);
    }
    return v;
  }

  // ---- 画面
  const ATTRS = ['title', 'placeholder', 'aria-label', 'alt'];
  const done = new WeakMap(), doneAttr = new WeakMap();       // 書き換えた文字と属性（自分の書き換えを訳し直さない）
  const skip = el => !el || el.closest('[translate="no"], script, style');
  function text(n) {
    if (done.get(n) === n.nodeValue || skip(n.parentElement) || n.parentElement.closest('textarea')) return;
    const v = tr(n.nodeValue);
    if (v !== n.nodeValue) { done.set(n, v); n.nodeValue = v; }
  }
  function attrs(el) {
    if (skip(el)) return;
    for (const a of ATTRS) {
      const s = el.getAttribute(a);
      let mine = doneAttr.get(el);
      if (!s || mine && mine[a] === s) continue;
      const v = tr(s);
      if (v === s) continue;
      if (!mine) doneAttr.set(el, mine = {});
      mine[a] = v; el.setAttribute(a, v);
    }
  }
  function walk(node) {
    if (node.nodeType === 3) return text(node);
    if (node.nodeType !== 1) return;
    attrs(node);
    for (const c of node.childNodes) walk(c);
  }

  // canvas の文字は、読み込み中に描く画像もあるので、ここで差し替えておく
  function boot() {
    if (lang === 'ja') return;
    load(TK.DICT || []);
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    document.documentElement.classList.add('lang-' + lang);
    const P = window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype;
    if (P) for (const name of ['fillText', 'strokeText', 'measureText']) { const f = P[name]; P[name] = function (s, ...rest) { return f.call(this, tr(s), ...rest); }; }
  }
  function start() {
    if (lang === 'ja') return;
    document.title = tr(document.title);
    walk(document.body);
    new MutationObserver(list => {
      for (const m of list) {
        if (m.type === 'characterData') text(m.target);
        else if (m.type === 'attributes') attrs(m.target);
        else for (const n of m.addedNodes) walk(n);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  // 設定の画面の切り替え。選んだら読み直す
  function set(v) {
    if (v === lang || !Object.prototype.hasOwnProperty.call(LANGS, v)) return;
    try { localStorage.setItem(KEY, v); } catch (e) {}
    location.reload();
  }
  function buttons() {
    for (const b of document.querySelectorAll('#langRow button')) { b.classList.toggle('on', b.dataset.v === lang); b.onclick = () => set(b.dataset.v); }
  }
  boot();
  document.addEventListener('DOMContentLoaded', () => { buttons(); start(); });
  return { tr, set, name, forget, missing, get lang() { return lang; } };
})();
