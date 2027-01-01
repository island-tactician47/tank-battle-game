// バージョン。遊べる変更を main に入れたら num と date を上げる（トップのメニューの左下に出る）
// build は tools/bundle.py が1ファイル版を作るときに、コミットの通し番号と短い番号を入れる
window.TK = window.TK || {};
TK.VERSION = { num: '1.16.0', date: '2027-01-01', build: '' };
TK.versionText = () => 'Ver ' + TK.VERSION.num + '（' + TK.VERSION.date + (TK.VERSION.build ? '・' + TK.VERSION.build : '') + '）';
document.addEventListener('DOMContentLoaded', () => { const el = document.getElementById('ver'); if (el) el.textContent = TK.versionText(); });
