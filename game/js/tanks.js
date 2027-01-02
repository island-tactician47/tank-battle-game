// 戦車戦 - 車両データ。寸法・速度・見た目はここ、重量・主砲・装甲は車種ごとの js/specs/<id>.js（実車の諸元の概数）
window.TK = window.TK || {};

TK.NATIONS = { jp: '日本', us: 'アメリカ', su: 'ソ連／ロシア', de: 'ドイツ', uk: 'イギリス', fr: 'フランス', kr: '韓国', it: 'イタリア', cn: '中国', il: 'イスラエル', au: 'オーストラリア', kp: '北朝鮮' };
TK.ERAS = { ww2: '第二次大戦', cold: '冷戦', modern: '現代' };

(function () {
  const list = [];
  // m: 見た目  n=片側の転輪数 wr=転輪半径 il=挟み込み転輪 rr=上部転輪 tt=砲塔の形 ts=[長さ,幅,高さ] tz=砲塔の前後位置
  function T(id, nation, era, year, name, L, W, H, kmh, gunL, trav, m) {
    list.push({ id, nation, era, year, name, L, W, H, kmh, gunL, trav, m });
  }
  const IJA = 0x6b6a3a, JGSDF = 0x46512f, USG = 0x555a32, SOV = 0x46522e, RUS = 0x4f5a36, DGE = 0xa58f56,
    BRD = 0x575536, BRG = 0x44502f, FRG = 0x5c6338, NATO = 0x4a5533;
  const CAMO3 = [0x4f5a2e, 0x6e3f27], JCAMO = [0x6e4f2c, 0x6e4f2c], NCAMO = [0x6a4a2e, 0x222420], JWW = [0x8a7040, 0x5a3a24];

  T('chiha', 'jp', 'ww2', 1938, '九七式中戦車 チハ', 5.5, 2.33, 2.23, 38, 1.05, 22,
    { n: 6, wr: 0.27, rr: 3, tt: 'round', ts: [1.6, 1.45, 0.62], tz: 0.25, rail: 1, rivet: 1, color: IJA, camo: JWW });
  T('chinu', 'jp', 'ww2', 1944, '三式中戦車 チヌ', 5.73, 2.33, 2.61, 39, 2.9, 20,
    { n: 6, wr: 0.27, rr: 3, tt: 'hex', ts: [2.2, 1.9, 0.75], tz: 0.0, rivet: 1, color: IJA, camo: JWW });
  T('chito', 'jp', 'ww2', 1944, '四式中戦車 チト', 6.73, 2.87, 2.87, 45, 4.2, 18,
    { n: 7, wr: 0.30, rr: 4, tt: 'hex', ts: [2.5, 2.2, 0.8], tz: 0.0, color: IJA, camo: JWW });
  T('t61', 'jp', 'cold', 1961, '61式戦車', 6.3, 2.95, 3.16, 45, 4.3, 26,
    { n: 6, wr: 0.34, rr: 3, tt: 'cast', ts: [3.1, 2.1, 0.8], tz: 0.35, muzzle: 'tbrake', bustle: 1, nose: 'step', color: JGSDF });
  T('t74', 'jp', 'cold', 1975, '74式戦車', 6.85, 3.18, 2.45, 53, 4.9, 32,
    { n: 5, wr: 0.40, rr: 0, tt: 'turtle', ts: [3.3, 2.5, 0.68], tz: 0.15, muzzle: 'bore', smoke: 1, gl: 2.6, side: 0.3, color: JGSDF, camo: JCAMO });
  T('t90jp', 'jp', 'modern', 1990, '90式戦車', 7.55, 3.33, 3.05, 70, 5.3, 40,
    { n: 6, wr: 0.35, rr: 3, tt: 'box', ts: [3.7, 3.0, 0.78], tz: -0.1, muzzle: 'sleeve', skirt: 1, smoke: 1, color: JGSDF, camo: JCAMO });
  T('t10', 'jp', 'modern', 2012, '10式戦車', 6.9, 3.24, 2.30, 70, 5.3, 46,
    { n: 5, wr: 0.36, rr: 2, tt: 'wedge', ts: [3.8, 3.0, 0.68], tz: -0.15, muzzle: 'sleeve', skirt: 1, smoke: 1, panel: 1, color: JGSDF, camo: JCAMO });

  // 架空の試作車。proto: 史実モードの全面クリアの報酬だけ（店に並ばず、売れない）。敵の顔ぶれと抽選にも入れない
  T('railgun', 'jp', 'modern', 2035, '試製レールガン戦車（架空）', 7.6, 3.5, 2.7, 65, 6.0, 40,
    { n: 5, wr: 0.36, rr: 2, tt: 'wedge', ts: [3.8, 3.0, 0.8], tz: -0.15, muzzle: 'sleeve', skirt: 1, color: 0x4b5560 });
  list[list.length - 1].proto = true;
  // モードクリアの報酬の近未来戦車4両（架空。）。レールガン戦車と同じ扱い: proto（店に並ばず売れない、敵の顔ぶれに入らない）。
  //  sp: 特別な武器の種類（動きは js/special.js、もらえる条件も同じ所）。形は render/scripts/stock/t_<id>.py、遠景は models/far/<id>.js（stock: 出撃前に読む）
  const SP = (kind, o) => Object.assign(list[list.length - 1], { proto: true, stock: true, sp: kind }, o);
  T('laser', 'jp', 'modern', 2037, '試製レーザー戦車（架空）', 7.6, 3.4, 2.7, 65, 3.4, 40,
    { n: 5, wr: 0.36, rr: 2, tt: 'wedge', ts: [3.6, 3.0, 0.85], tz: -0.25, skirt: 1, color: 0x34393f });
  SP('laser', { hitscan: true, fixHp: 245, fixDmg: 100, fixReload: 1.2, noBlow: true });
  T('plasma', 'jp', 'modern', 2038, '試製プラズマ砲戦車（架空）', 7.7, 3.8, 3.0, 60, 5.2, 36,
    { n: 7, wr: 0.34, rr: 3, tt: 'box', ts: [3.8, 3.2, 0.9], tz: -0.1, skirt: 1, color: 0x55505e });
  SP('plasma', { fixHp: 235, fixDmg: 180, fixReload: 6, noBlow: true });
  T('betelgeuse', 'jp', 'modern', 2039, '試製超兵器戦車ベテルギウス（架空）', 13.5, 7.5, 4.9, 35, 7.0, 18,
    { n: 7, wr: 0.5, rr: 3, tt: 'box', ts: [6.2, 6.6, 2.0], tz: -0.9, skirt: 1, color: 0x4c1c1b });
  SP('betelgeuse', { hitscan: true, crusher: true, fixHp: 2500, fixDmg: 1860, oldK: 260 / 1860, fixReload: 3, noBlow: true });      // 46cm超重戦車の主砲を1発耐える耐久。司令部などには元の威力（260）
  T('drill', 'jp', 'modern', 2038, '試製超電磁ドリル戦車（架空）', 9.6, 3.2, 2.6, 75, 2.0, 60,
    { n: 5, wr: 0.36, rr: 2, tt: 'round', ts: [1.9, 1.9, 0.62], tz: -1.95, skirt: 1, color: 0x5e5a46 });
  SP('drill', { fixHp: 260, fixDmg: 10, fixReload: 1.5, noBlow: true, spin: { model: 'drill_bit', axis: 'z', at: [[0, 0.88, 3.09]] } });      // 前の刃は別の形で回す
  T('gatling', 'jp', 'modern', 2037, '試製ガトリング砲戦車（架空）', 7.5, 3.4, 2.8, 65, 3.6, 60,
    { n: 5, wr: 0.42, rr: 2, tt: 'box', ts: [3.4, 3.0, 0.85], tz: -0.4, color: 0x7d7350 });
  SP('gatling', { fixHp: 245, fixDmg: 2, fixReload: 0.1, noBlow: true, rapid: { reload: 0.1, dmg: 2 } });
  // 超重戦車（架空）。迎撃戦の達人ゲージ400で勝った報酬。subs: 自分で敵を狙って撃つ副砲（台座の位置 [x, y, z, 左右]）、
  //  crusher: 建物と山のほかは轢き潰す、down: 主砲を下げられる角度 [正面±20度, ほか, 真後ろ±20度]（砲身が自分の車体に当たらない所まで）
  //  baseHp: 弾かれた弾の削りはこの耐久で計算する（耐久が大きいので、そのままだと弾かれた弾のほうが効いてしまう）
  const SUBS = { model: 'musashi_sec', mounts: [[2.9, 2.25, 3.6, 1], [-2.9, 2.25, 3.6, -1]], range: 130, shell: 260, gun: 0.42, muzzle: 2.2 };
  T('musashi', 'jp', 'modern', 2036, '試製超重戦車（架空）', 14.8, 7.6, 5.7, 28, 9.0, 20,
    { n: 4, wr: 0.45, rr: 2, tt: 'wedge', ts: [6, 4.9, 2.1], tz: 0.5, color: 0x4a505a });
  Object.assign(list[list.length - 1], { proto: true, crusher: true, down: [6, 3, 1.5], baseHp: 500, fixDmg: 1860, oldK: 260 / 1860, fixReload: 14.7,
    subs: Object.assign({ dmg: 45, pen: 260, cal: 155, reload: 4, rico: 80 }, SUBS) });
  // 自分で乗るラーテ: 史実モードの続編を全部クリアした報酬だけ（proto）。形と諸元は敵のラーテ（31面）と同じで、耐久などは報酬用の値
  if (TK.SPECS) TK.SPECS.ratte_p = Object.assign({}, TK.SPECS.ratte, { gun: Object.assign({}, TK.SPECS.ratte.gun, { pen: 600 }) });      // 主砲は史実の 28cm SK C/34 に合わせる（貫徹は近距離で約600mm）
  T('ratte_p', 'de', 'modern', 1942, 'P.1000 ラーテ', 35, 14, 11, 16, 7, 8,
    { n: 4, wr: 0.9, rr: 2, tt: 'wedge', ts: [12.5, 9.2, 3.0], tz: 5.5, color: 0xb49a62 });
  Object.assign(list[list.length - 1], { proto: true, model: 'ratte', crusher: true, down: [4, 3, 1], baseHp: 500, noBlow: true,
    fixHp: 2000, fixDmg: 560, oldK: 200 / 560, fixReload: 22, fixRange: 340, fixTrav: 14,
    subs: { model: 'musashi_sec', mounts: [[0, 4.9, 16.5, 0, 60], [5.2, 8.1, -14.6, 1], [-5.2, 8.1, -14.6, -1]], range: 170, shell: 260, gun: 0, muzzle: 3.0, hidden: true, dmg: 30, pen: 200, cal: 128, reload: 8, rico: 80 } });

  // 多砲塔重戦車。T-35 は店で売る車両（敵の顔ぶれと抽選には入れない）。subs.manual: 撃つたびに装填の済んだ砲から1門ずつ撃つ
  //  mounts は [x, y, z, 射界の中心(度), 左右の振れ幅(度), 形]。右が -x。前右と後左が45mm砲、前左と後右は機銃塔（飾り）
  T('t35', 'su', 'ww2', 1935, 'T-35 多砲塔重戦車', 9.72, 3.2, 3.43, 30, 1.3, 14,
    { n: 8, wr: 0.24, rr: 4, tt: 'cast', ts: [2.0, 2.2, 0.8], tz: 0, color: 0x4d5a36 });
  Object.assign(list[list.length - 1], { shopOnly: true, subs: { manual: true, mg: 't35_mg', gun: 0.34, muzzle: 1.9, mounts: [
    [-0.42, 1.75, 2.15, -60, 84, 't35_45'], [0.42, 1.75, -2.25, 121, 85, 't35_45'],
    [0.6, 1.75, 3.2, 60, 100, 't35_mg'], [-0.6, 1.75, -3.25, -120, 100, 't35_mg']] } });
  // 変わり種。どれも店で買うだけ（敵の顔ぶれには入らない）
  T('obj279', 'su', 'cold', 1959, 'オブイェークト279', 10.24, 3.4, 2.64, 55, 5.4, 20,
    { n: 6, wr: 0.34, rr: 3, tt: 'cast', ts: [2.3, 2.6, 0.8], tz: 0.2, color: 0x4a5530 });
  Object.assign(list[list.length - 1], { shopOnly: true });
  T('tsar', 'su', 'ww2', 1915, 'ツァーリ・タンク', 17.8, 12, 9, 17, 2.8, 30,
    { n: 2, wr: 0.5, rr: 0, tt: 'round', ts: [2.5, 2.5, 1.9], tz: 4.4, color: 0x9a8a60 });
  Object.assign(list[list.length - 1], { shopOnly: true, onWheels: true, crusher: true,
    spin: { model: 'tsar_wheel', r: 4.5, at: [[3.9, 4.5, 4.4], [-3.9, 4.5, 4.4]] },      // 大きな車輪は別の形で、進んだぶん回す
    subs: { manual: true, hidden: true, gun: 0, muzzle: 2.6, mounts: [[5.4, 4.6, 5.0, 45, 75, 'side'], [-5.4, 4.6, 5.0, -45, 75, 'side']] } });
  T('kugel', 'de', 'ww2', 1944, 'クーゲルパンツァー', 2.2, 1.7, 1.7, 35, 0.6, 30,
    { n: 1, wr: 0.8, rr: 0, tt: 'casemate', ts: [0.5, 0.5, 0.3], tz: 0, color: 0x56595c });
  Object.assign(list[list.length - 1], { shopOnly: true, onWheels: true, casemate: true, rapid: { reload: 0.1, dmg: 3 } });
  // オイ車: キャンペーンを全部クリアした報酬だけ（proto）。前に47mm砲塔2つ、後ろに銃塔
  T('oi', 'jp', 'ww2', 1943, 'オイ車 超重戦車', 10.12, 4.84, 3.63, 29, 2.9, 12,
    { n: 8, wr: 0.3, rr: 4, tt: 'cast', ts: [2.4, 2.5, 1.0], tz: 0.2, color: IJA, camo: JWW });
  Object.assign(list[list.length - 1], { proto: true, subs: { manual: true, mg: 'oi_mg', gun: 0.34, muzzle: 1.6, mounts: [
    [-0.82, 1.95, 2.75, -25, 85, 'oi_47'], [0.82, 1.95, 2.75, 25, 85, 'oi_47'], [0, 1.95, -3.75, 180, 100, 'oi_mg']] } });

  T('m4', 'us', 'ww2', 1942, 'M4A3 シャーマン', 5.9, 2.62, 2.74, 42, 2.8, 30,
    { n: 6, wr: 0.27, rr: 3, bogie: 1, tt: 'cast', ts: [2.2, 1.85, 0.82], tz: 0.25, high: 1, star: 1, color: USG });
  T('m26', 'us', 'ww2', 1945, 'M26 パーシング', 6.33, 3.51, 2.78, 40, 4.6, 24,
    { n: 6, wr: 0.33, rr: 5, tt: 'cast', ts: [2.8, 2.2, 0.82], tz: 0.3, muzzle: 'brake', bustle: 1, star: 1, gl: 1.3, color: USG });
  T('m60', 'us', 'cold', 1960, 'M60A1 パットン', 6.95, 3.63, 3.27, 48, 5.0, 28,
    { n: 6, wr: 0.34, rr: 3, tt: 'needle', ts: [3.6, 2.4, 0.95], tz: 0.15, muzzle: 'bore', cupolaBig: 1, gl: 2.0, side: 0.12, color: NATO });
  T('m1a2', 'us', 'modern', 1992, 'M1A2 エイブラムス', 7.9, 3.66, 2.44, 67, 5.3, 40,
    { n: 7, wr: 0.32, rr: 2, tt: 'abrams', ts: [4.3, 3.4, 0.74], tz: -0.15, muzzle: 'sleeve', skirt: 1, smoke: 1, mg: 1, color: 0xa89668 });

  T('t34', 'su', 'ww2', 1944, 'T-34-85', 6.1, 3.0, 2.72, 53, 4.0, 25,
    { n: 5, wr: 0.42, rr: 0, tt: 'hex', ts: [2.3, 2.0, 0.78], tz: 0.45, drums: 1, side: 0.55, gl: 1.55, color: SOV });
  T('is2', 'su', 'ww2', 1944, 'IS-2', 6.77, 3.09, 2.73, 37, 4.9, 18,
    { n: 6, wr: 0.28, rr: 3, tt: 'cast', ts: [2.7, 2.2, 0.84], tz: 0.5, muzzle: 'dbrake', drums: 1, side: 0.35, nose: 'step', color: SOV });
  T('t55', 'su', 'cold', 1958, 'T-55', 6.2, 3.27, 2.40, 50, 4.8, 24,
    { n: 5, wr: 0.41, rr: 0, gap: 1, tt: 'dome', ts: [2.5, 2.35, 0.74], tz: 0.35, muzzle: 'boreEnd', drums: 1, color: SOV });
  T('t72', 'su', 'cold', 1973, 'T-72', 6.86, 3.59, 2.23, 60, 5.5, 32,
    { n: 6, wr: 0.38, rr: 3, tt: 'dome', ts: [2.7, 2.6, 0.66], tz: 0.15, muzzle: 'bore', skirt: 1, era: 1, drums: 1, ir: 1, color: RUS });
  T('t90', 'su', 'modern', 1993, 'T-90', 6.86, 3.78, 2.23, 60, 5.5, 40,
    { n: 6, wr: 0.38, rr: 3, tt: 'dome', ts: [2.9, 2.8, 0.66], tz: 0.15, muzzle: 'bore', skirt: 1, era: 2, drums: 1, smoke: 1, color: RUS, camo: NCAMO });

  T('tiger', 'de', 'ww2', 1942, 'ティーガーI', 6.3, 3.71, 3.0, 40, 4.6, 16,
    { n: 8, wr: 0.40, il: 1, rr: 0, tt: 'horseshoe', ts: [2.6, 2.3, 0.82], tz: 0.15, muzzle: 'dbrake', square: 1, color: DGE, camo: CAMO3 });
  T('panther', 'de', 'ww2', 1943, 'パンター', 6.87, 3.42, 2.99, 46, 5.0, 22,
    { n: 8, wr: 0.43, il: 1, rr: 0, tt: 'narrow', ts: [2.6, 2.1, 0.8], tz: -0.1, muzzle: 'dbrake', sloped: 1, skirt: 2, side: 0.5, color: DGE, camo: CAMO3 });
  T('tiger2', 'de', 'ww2', 1944, 'ティーガーII', 7.38, 3.75, 3.09, 41, 6.3, 14,
    { n: 9, wr: 0.40, il: 1, rr: 0, tt: 'horseshoe', ts: [3.0, 2.5, 0.8], tz: -0.15, muzzle: 'dbrake', sloped: 1, color: DGE, camo: CAMO3 });
  T('maus', 'de', 'ww2', 1944, 'マウス', 10.08, 3.71, 3.63, 20, 7.0, 10,
    { n: 12, wr: 0.28, rr: 0, tt: 'round', ts: [4.0, 3.1, 0.95], tz: -0.9, muzzle: 'none', skirt: 1, color: DGE, camo: CAMO3 });
  T('leo1', 'de', 'cold', 1965, 'レオパルト1', 6.9, 3.37, 2.62, 65, 4.9, 34,
    { n: 7, wr: 0.34, rr: 4, tt: 'turtle', ts: [3.2, 2.4, 0.72], tz: 0.1, muzzle: 'bore', skirt: 1, bustle: 1, gl: 2.9, side: 0.4, color: NATO });
  T('leo2', 'de', 'modern', 2001, 'レオパルト2A6', 7.7, 3.76, 3.0, 70, 6.3, 40,
    { n: 7, wr: 0.33, rr: 4, tt: 'arrow', ts: [4.5, 3.3, 0.82], tz: -0.2, muzzle: 'sleeve', skirt: 1, smoke: 1, color: NATO, camo: NCAMO });

  T('churchill', 'uk', 'ww2', 1942, 'チャーチル Mk.VII', 7.44, 3.25, 2.74, 24, 2.6, 22,
    { n: 11, wr: 0.17, rr: 0, allround: 1, tt: 'square', ts: [2.3, 2.1, 0.7], tz: 0.1, muzzle: 'brake', color: BRD });
  T('centurion', 'uk', 'cold', 1959, 'センチュリオン', 7.6, 3.39, 3.01, 35, 4.9, 28,
    { n: 6, wr: 0.40, rr: 3, tt: 'bins', ts: [3.3, 2.5, 0.8], tz: 0.15, muzzle: 'bore', skirt: 1, bustle: 1, gl: 1.7, side: 0.28, color: BRG });
  T('chieftain', 'uk', 'cold', 1966, 'チーフテン', 7.5, 3.66, 2.89, 48, 5.3, 28,
    { n: 6, wr: 0.39, rr: 3, tt: 'needle', ts: [3.8, 2.7, 0.78], tz: 0.2, muzzle: 'bore', skirt: 1, bustle: 1, gl: 4.2, color: BRG });
  T('cr2', 'uk', 'modern', 1998, 'チャレンジャー2', 8.3, 3.5, 2.49, 59, 6.2, 36,
    { n: 6, wr: 0.39, rr: 3, tt: 'chally', ts: [4.3, 3.1, 0.82], tz: -0.05, muzzle: 'sleeve', skirt: 1, smoke: 1, color: BRG, camo: NCAMO });

  T('s35', 'fr', 'ww2', 1936, 'ソミュア S35', 5.38, 2.12, 2.62, 40, 1.6, 18,
    { n: 9, wr: 0.17, rr: 0, tt: 'round', ts: [1.5, 1.4, 0.7], tz: 0.3, high: 1, allround: 0, rivet: 1, skirt: 3, color: FRG, camo: JWW });
  T('amx13', 'fr', 'cold', 1953, 'AMX-13', 4.88, 2.51, 2.30, 60, 4.6, 34,
    { n: 5, wr: 0.33, rr: 3, tt: 'oscil', ts: [2.6, 1.6, 0.72], tz: -0.55, muzzle: 'brake', color: NATO });
  T('amx30', 'fr', 'cold', 1966, 'AMX-30', 6.6, 3.1, 2.86, 65, 5.3, 34,
    { n: 5, wr: 0.36, rr: 5, tt: 'turtle', ts: [3.1, 2.3, 0.76], tz: 0.1, muzzle: 'none', cupolaBig: 1, bustle: 1, gl: 3.4, side: 0.15, color: NATO });
  T('leclerc', 'fr', 'modern', 1992, 'ルクレール', 6.88, 3.6, 2.92, 71, 6.2, 44,
    { n: 6, wr: 0.36, rr: 3, tt: 'slab', ts: [4.0, 3.1, 0.8], tz: -0.2, muzzle: 'sleeve', skirt: 1, smoke: 1, panel: 1, color: NATO, camo: NCAMO });

  // 史実モードの車両（hist: 自由戦・敵の抽選・他のモードには出さない。走れるものは店でも買える）。models/far.js に形が無いもの（bt7・t70）は寸法から作る簡易版
  T('bt7', 'su', 'ww2', 1937, 'BT-7', 5.66, 2.29, 2.42, 52, 2.1, 20,
    { n: 4, wr: 0.40, rr: 0, tt: 'round', ts: [1.9, 1.75, 0.6], tz: 0.35, rivet: 1, color: SOV });
  list[list.length - 1].hist = true;
  // IV号戦車H型と、スタヴローの半装軌車・牽引砲（3両目まで史実モードだけ）
  //  fixHp・fixDmg・fixReload は式の代わりの値。fixed は動けない砲、noBlow は砲塔が吹き飛ばない
  T('pz4h', 'de', 'ww2', 1943, 'IV号戦車H型', 5.89, 2.88, 2.68, 38, 3.6, 16,
    { n: 8, wr: 0.235, rr: 4, tt: 'horseshoe', ts: [2.4, 2.1, 0.78], tz: -0.1, skirt: 1, color: DGE, camo: CAMO3 });
  Object.assign(list[list.length - 1], { hist: true });
  T('sdkfz251', 'de', 'ww2', 1943, 'Sd.Kfz.251 半装軌車', 5.8, 2.1, 1.75, 52, 0.9, 40,
    { n: 6, wr: 0.33, rr: 0, tt: 'square', ts: [0.9, 0.3, 0.45], tz: 0.72, color: DGE, camo: CAMO3 });
  Object.assign(list[list.length - 1], { hist: true, noBlow: true, fixHp: 70, fixDmg: 6, fixReload: 1.6 });
  T('at3in', 'us', 'ww2', 1943, '3インチ対戦車砲 M5', 4.45, 2.2, 1.62, 0, 4.0, 8,
    { n: 1, wr: 0.485, rr: 0, tt: 'square', ts: [2.0, 0.97, 0.86], tz: 0.75, color: 0x55532f });
  Object.assign(list[list.length - 1], { hist: true, noBlow: true, fixed: true, arc: [45, 45], fixHp: 90, fixReload: 4.2 });

  // 史実モードの固定地図の車両
  T('type89', 'jp', 'ww2', 1934, '八九式中戦車 乙', 5.73, 2.15, 2.56, 26, 0.7, 18,
    { n: 9, wr: 0.135, rr: 5, tt: 'round', ts: [1.36, 1.34, 0.52], tz: 0.38, rivet: 1, skirt: 1, color: IJA, camo: JWW });
  Object.assign(list[list.length - 1], { hist: true, fixHp: 135 });
  T('type94', 'jp', 'ww2', 1935, '九四式軽装甲車', 3.08, 1.62, 1.62, 40, 0.7, 30,
    { n: 4, wr: 0.175, rr: 2, tt: 'round', ts: [0.71, 0.69, 0.42], tz: -0.52, rivet: 1, color: IJA, camo: JWW });
  Object.assign(list[list.length - 1], { hist: true, noBlow: true, fixHp: 55, fixDmg: 5, fixReload: 1.6 });
  T('teke', 'jp', 'ww2', 1937, '九七式軽装甲車', 3.7, 1.9, 1.79, 42, 1.36, 25,
    { n: 4, wr: 0.205, rr: 2, tt: 'round', ts: [0.92, 0.99, 0.45], tz: -0.08, rivet: 1, color: IJA, camo: JWW });
  Object.assign(list[list.length - 1], { hist: true, noBlow: true, fixHp: 70 });
  T('bt5', 'su', 'ww2', 1933, 'BT-5', 5.58, 2.23, 2.23, 52, 2.07, 24,
    { n: 4, wr: 0.41, rr: 0, tt: 'round', ts: [1.32, 1.64, 0.58], tz: 0.38, color: 0x4a5732 });
  Object.assign(list[list.length - 1], { hist: true });
  T('m42at', 'su', 'ww2', 1938, '45mm対戦車砲', 3.0, 1.6, 1.2, 0, 3.09, 8,
    { n: 1, wr: 0.355, rr: 0, tt: 'square', ts: [1.08, 0.5, 0.68], tz: 0.45, color: 0x4f5a34 });
  Object.assign(list[list.length - 1], { hist: true, noBlow: true, fixed: true, arc: [30, 30], fixHp: 60, fixReload: 3 });
  T('t34_76', 'su', 'ww2', 1942, 'T-34-76', 5.92, 3, 2.45, 53, 3.16, 26,
    { n: 5, wr: 0.41, rr: 0, tt: 'hex', ts: [1.72, 1.74, 0.72], tz: 0.35, color: 0x4a5732 });
  Object.assign(list[list.length - 1], { hist: true });
  T('t70', 'su', 'ww2', 1942, 'T-70', 4.29, 2.42, 2.04, 42, 2.07, 16,
    { n: 5, wr: 0.27, rr: 3, tt: 'hex', ts: [1.3, 1.2, 0.55], tz: 0.1, color: SOV });
  Object.assign(list[list.length - 1], { hist: true, fixHp: 110 });
  T('su76', 'su', 'ww2', 1943, 'SU-76M', 4.97, 2.72, 2.2, 45, 3.17, 10,
    { n: 6, wr: 0.27, rr: 3, tt: 'box', ts: [2.1, 2.4, 0.77], tz: -1.1, color: 0x4a5732 });
  Object.assign(list[list.length - 1], { hist: true, noBlow: true, arc: [18, 18], fixHp: 100 });
  T('pz3', 'de', 'ww2', 1942, 'III号戦車L型', 5.56, 2.9, 2.5, 40, 2.8, 24,
    { n: 6, wr: 0.26, rr: 3, tt: 'hex', ts: [1.9, 1.75, 0.58], tz: 0.05, color: DGE, camo: CAMO3 });
  Object.assign(list[list.length - 1], { hist: true });
  T('grille', 'de', 'ww2', 1943, 'グリレ（15cm自走歩兵砲）', 4.95, 2.15, 2.47, 35, 1.65, 10,
    { n: 4, wr: 0.39, rr: 1, tt: 'box', ts: [2.1, 2.8, 1.03], tz: -0.95, color: DGE, camo: CAMO3 });
  Object.assign(list[list.length - 1], { hist: true, noBlow: true, arc: [10, 10], fixHp: 100 });
  T('pak40', 'de', 'ww2', 1942, '7.5cm PaK40 対戦車砲', 3.6, 2.08, 1.23, 0, 3.45, 8,
    { n: 1, wr: 0.44, rr: 0, tt: 'square', ts: [1.64, 0.5, 0.62], tz: 0.9, color: DGE });
  Object.assign(list[list.length - 1], { hist: true, noBlow: true, fixed: true, arc: [32, 32], fixHp: 75 });
  T('m10', 'us', 'ww2', 1942, 'M10 駆逐戦車', 5.97, 3.05, 2.9, 48, 2.6, 6,
    { n: 6, wr: 0.255, rr: 3, tt: 'cast', ts: [2.6, 2.0, 0.75], tz: -0.05, open: 1, color: USG });
  Object.assign(list[list.length - 1], { hist: true });
  T('m57', 'us', 'ww2', 1942, '57mm対戦車砲 M1', 3.4, 1.8, 1.28, 0, 2.82, 8,
    { n: 1, wr: 0.39, rr: 0, tt: 'square', ts: [1.4, 0.8, 0.68], tz: 0.55, color: 0x4c4d30 });
  Object.assign(list[list.length - 1], { hist: true, noBlow: true, fixed: true, arc: [45, 45], fixHp: 70, fixReload: 3.5 });
  T('shot', 'uk', 'cold', 1970, 'ショット・カル', 7.6, 3.39, 3.01, 35, 4.9, 24,
    { n: 6, wr: 0.40, rr: 3, tt: 'bins', ts: [3.3, 2.5, 0.8], tz: 0.15, muzzle: 'bore', skirt: 1, bustle: 1, gl: 1.7, side: 0.28, color: 0x9a8a5e });
  Object.assign(list[list.length - 1], { hist: true });
  T('t62', 'su', 'cold', 1961, 'T-62', 6.63, 3.3, 2.4, 50, 5.5, 22,
    { n: 5, wr: 0.41, rr: 0, gap: 1, tt: 'dome', ts: [2.6, 2.4, 0.72], tz: 0.3, muzzle: 'bore', drums: 1, color: 0x8a7a52 });
  Object.assign(list[list.length - 1], { hist: true });
  T('bmp1', 'su', 'cold', 1966, 'BMP-1', 6.74, 2.94, 2.07, 65, 1.6, 40,
    { n: 6, wr: 0.30, rr: 3, tt: 'round', ts: [1.4, 1.5, 0.45], tz: 0.1, sloped: 1, color: 0x8a7a52 });
  Object.assign(list[list.length - 1], { hist: true, noBlow: true, fixHp: 110, fixReload: 5 });
  T('m1a1', 'us', 'modern', 1985, 'M1A1 エイブラムス', 7.9, 3.66, 2.44, 67, 5.3, 40,
    { n: 7, wr: 0.32, rr: 2, tt: 'abrams', ts: [4.3, 3.4, 0.74], tz: -0.15, muzzle: 'sleeve', skirt: 1, smoke: 1, mg: 1, color: 0xa89668 });
  Object.assign(list[list.length - 1], { hist: true });
  T('m3a2', 'us', 'modern', 1988, 'M3A2 ブラッドレー', 6.55, 3.3, 3, 56, 2, 30,
    { n: 6, wr: 0.30, rr: 2, tt: 'box', ts: [2.0, 1.8, 0.7], tz: 0.0, muzzle: 'none', skirt: 1, color: 0xa89668 });
  Object.assign(list[list.length - 1], { hist: true, noBlow: true, fixHp: 130, fixDmg: 14, fixReload: 1.1 });
  T('zsu234', 'su', 'modern', 1965, 'ZSU-23-4 シルカ', 6.54, 3.13, 2.6, 50, 1.9, 40,
    { n: 6, wr: 0.33, rr: 0, tt: 'box', ts: [2.8, 2.6, 0.9], tz: 0, color: 0xb39a68 });
  Object.assign(list[list.length - 1], { hist: true, noBlow: true, fixHp: 90, fixDmg: 6, fixReload: 0.8, rapid: { reload: 0.1, dmg: 3 } });      // rapid: 人が撃つときは機関砲の連射（combat.js の fire）
  T('mgtruck', 'su', 'modern', 1964, '機関銃を積んだトラック', 5.805, 2.322, 2.52, 90, 1.45, 40,
    { n: 2, wr: 0.55, rr: 0, tt: 'square', ts: [0.5, 0.5, 0.4], tz: -0.55, color: 0x9a8660 });
  Object.assign(list[list.length - 1], { hist: true, noBlow: true, fixHp: 35, fixDmg: 5, fixReload: 1.2, ends: [2.9, 2.4] });   // ends: 車体の当たり判定の半分の長さと高さ（運転台まで）

  // 第四次中東戦争の渡河の部隊（史実の地図だけ）。形は model の車両を借りる。unarmed は撃たない
  T('mtu20', 'su', 'cold', 1967, 'MTU-20 架橋戦車', 6.2, 3.27, 2.4, 45, 4.8, 24, Object.assign({}, list.find(t => t.id === 't55').m));
  Object.assign(list[list.length - 1], { hist: true, noBlow: true, model: 't55', unarmed: true });
  T('dozer', 'su', 'cold', 1958, 'T-55 地雷処理車・ブルドーザー', 6.2, 3.27, 2.4, 40, 4.8, 24, Object.assign({}, list.find(t => t.id === 't55').m));
  Object.assign(list[list.length - 1], { hist: true, noBlow: true, model: 't55', unarmed: true });
  T('btr50', 'su', 'cold', 1954, 'BTR-50 装甲兵員車', 7.08, 3.14, 2.0, 44, 1.2, 36, Object.assign({}, list.find(t => t.id === 'bmp1').m));
  Object.assign(list[list.length - 1], { hist: true, noBlow: true, model: 'bmp1', fixHp: 80, fixDmg: 5, fixReload: 1.6 });

  // 店だけに出る車両（js/campaign/shop.js）。自由戦・キャンペーンの敵の抽選・解放・値段の元（TK.TANKS）には入れない
  //  arc は砲が左右に振れる角度 [左, 右]（ヘッツァー・SU-100・SU-152・ヤークトパンター・ナースホルン・III突は公開資料、ヴェスペ・CAESAR・スメルチは推定）、artyKind は曲射（spg）と斉射（rocket）。noBlow は砲塔が吹き飛ばない
  T('ariete', 'it', 'modern', 1995, 'C1 アリエテ', 7.59, 3.61, 2.45, 65, 4.6, 40,
    { n: 7, wr: 0.335, rr: 4, tt: 'arrow', ts: [3.2, 4.4, 0.78], tz: -0.05, muzzle: 'sleeve', skirt: 1, smoke: 1, mg: 1, color: 0x555f3f });
  Object.assign(list[list.length - 1], { shopOnly: true });
  T('caesar', 'fr', 'modern', 2008, 'CAESAR 6x6', 10, 2.55, 3.7, 100, 8.06, 20,
    { n: 3, wr: 0.66, rr: 0, tt: 'box', ts: [1.4, 2.6, 1.9], tz: -2.85, color: 0x4d5836 });
  Object.assign(list[list.length - 1], { shopOnly: true, noBlow: true, arc: [17, 17], artyKind: 'spg', onWheels: true });
  T('chally1', 'uk', 'cold', 1983, 'チャレンジャー1', 8.33, 3.52, 2.95, 56, 6.6, 26,
    { n: 6, wr: 0.4, rr: 3, tt: 'box', ts: [3.1, 4.7, 0.82], tz: 0, muzzle: 'bore', color: 0x4a5440 });
  Object.assign(list[list.length - 1], { shopOnly: true });
  T('comet', 'uk', 'ww2', 1944, 'コメット', 6.4, 3, 2.68, 52, 4.1, 24,
    { n: 5, wr: 0.405, rr: 4, tt: 'hex', ts: [2, 2.6, 0.84], tz: 0.28, color: 0x55572f });
  Object.assign(list[list.length - 1], { shopOnly: true });
  T('cromwell', 'uk', 'ww2', 1944, 'クロムウェル Mk.IV', 6.35, 2.91, 2.49, 64, 2.7, 26,
    { n: 5, wr: 0.405, rr: 0, tt: 'box', ts: [1.9, 2, 0.73], tz: 0.3, color: 0x55572f });
  Object.assign(list[list.length - 1], { shopOnly: true });
  T('firefly', 'uk', 'ww2', 1944, 'シャーマン・ファイアフライ Vc', 6.06, 2.64, 2.74, 36, 4.8, 24,
    { n: 6, wr: 0.255, rr: 3, tt: 'cast', ts: [1.9, 2.6, 0.72], tz: 0.16, color: 0x54542f });
  Object.assign(list[list.length - 1], { shopOnly: true });
  T('hago', 'jp', 'ww2', 1935, '九五式軽戦車 ハ号', 4.38, 2.06, 2.13, 45, 0.6, 30,
    { n: 4, wr: 0.285, rr: 2, tt: 'round', ts: [1.1, 1.05, 0.45], tz: 0.22, color: 0x6b6a3a, rivet: 1, offsetX: 0.1 });
  Object.assign(list[list.length - 1], { shopOnly: true });
  T('hetzer', 'de', 'ww2', 1944, 'ヘッツァー(38式駆逐戦車)', 4.87, 2.63, 2.17, 42, 3.6, 10,
    { n: 4, wr: 0.41, rr: 1, tt: 'casemate', ts: [2.5, 3, 0.93], tz: 0, skirt: 1, color: 0xa58f56 });
  Object.assign(list[list.length - 1], { shopOnly: true, noBlow: true, arc: [5, 11] });
  T('himars', 'us', 'modern', 2005, 'M142 HIMARS', 6.94, 2.44, 3.18, 94, 4.3, 20,
    { n: 3, wr: 0.6, rr: 0, tt: 'box', ts: [2.4, 4.3, 1.3], tz: -1.75, color: 0x525a40 });
  Object.assign(list[list.length - 1], { shopOnly: true, noBlow: true, artyKind: 'rocket', onWheels: true, salvo: 6, gap: 0.4, sdmg: 45 });
  T('is3', 'su', 'ww2', 1945, 'IS-3 重戦車', 6.9, 3.07, 2.45, 37, 5.25, 12,
    { n: 6, wr: 0.275, rr: 3, tt: 'cast', ts: [2.32, 2.56, 0.86], tz: 0.35, color: 0x4a5732 });
  Object.assign(list[list.length - 1], { shopOnly: true });
  T('jagdpanther', 'de', 'ww2', 1944, 'ヤークトパンター', 6.87, 3.42, 2.71, 46, 6.25, 10,
    { n: 8, wr: 0.43, rr: 0, tt: 'casemate', ts: [3.2, 4.5, 1.33], tz: 0, skirt: 1, color: 0xa58f56 });
  Object.assign(list[list.length - 1], { shopOnly: true, noBlow: true, arc: [12, 12] });
  T('k2', 'kr', 'modern', 2014, 'K2 黒豹', 7.5, 3.6, 2.4, 70, 5.8, 40,
    { n: 6, wr: 0.36, rr: 3, tt: 'arrow', ts: [3.2, 4.4, 0.72], tz: 0, muzzle: 'sleeve', skirt: 1, smoke: 1, mg: 1, color: 0x4b5438 });
  Object.assign(list[list.length - 1], { shopOnly: true });
  T('k9', 'kr', 'modern', 1999, 'K9 サンダー', 7.44, 3.4, 2.73, 67, 8.06, 24,
    { n: 6, wr: 0.35, rr: 3, tt: 'box', ts: [3.2, 4.3, 1.06], tz: -1.05, color: 0x55603a });
  Object.assign(list[list.length - 1], { shopOnly: true, artyKind: 'spg' });
  T('kv1', 'su', 'ww2', 1941, 'KV-1 重戦車 1941年型', 6.75, 3.32, 2.71, 35, 3.16, 14,
    { n: 6, wr: 0.3, rr: 3, tt: 'box', ts: [2, 2.25, 0.8], tz: 0.35, color: 0x4a5732 });
  Object.assign(list[list.length - 1], { shopOnly: true });
  T('kv2', 'su', 'ww2', 1940, 'KV-2 重戦車', 6.75, 3.32, 3.25, 34, 3.7, 6,
    { n: 6, wr: 0.3, rr: 3, tt: 'box', ts: [2.08, 2.5, 1.46], tz: 0.3, color: 0x4a5732 });
  Object.assign(list[list.length - 1], { shopOnly: true });
  T('leo2a4', 'de', 'cold', 1985, 'レオパルト2A4', 7.72, 3.7, 2.48, 70, 5.3, 40,
    { n: 7, wr: 0.35, rr: 4, tt: 'box', ts: [3.3, 3.6, 0.78], tz: -0.15, muzzle: 'bore', color: 0x45513a });
  Object.assign(list[list.length - 1], { shopOnly: true });
  T('m18', 'us', 'ww2', 1943, 'M18 ヘルキャット', 5.28, 2.87, 2.57, 89, 4.1, 24,
    { n: 5, wr: 0.325, rr: 4, tt: 'cast', ts: [2.05, 2.6, 0.68], tz: -0.2, color: 0x555a32, open: 1 });
  Object.assign(list[list.length - 1], { shopOnly: true });
  T('m24', 'us', 'ww2', 1944, 'M24 チャーフィー', 5.03, 3, 2.77, 56, 2.6, 24,
    { n: 5, wr: 0.318, rr: 3, tt: 'cast', ts: [2.05, 2.45, 0.72], tz: 0.12, color: 0x555a32 });
  Object.assign(list[list.length - 1], { shopOnly: true });
  T('m36', 'us', 'ww2', 1944, 'M36 ジャクソン', 5.97, 3.05, 3.28, 42, 3.4, 24,
    { n: 6, wr: 0.255, rr: 3, tt: 'cast', ts: [2.9, 2.1, 0.88], tz: 0, color: 0x555a32, open: 1 });
  Object.assign(list[list.length - 1], { shopOnly: true });
  T('m3half', 'us', 'ww2', 1941, 'M3 半装軌車', 6.17, 2.22, 2.26, 72, 0.9, 60,
    { n: 4, wr: 0.135, rr: 1, tt: 'mg', ts: [0.5, 0.3, 0.75], tz: -0.3, color: 0x555a32, halftrack: 1, open: 1 });
  Object.assign(list[list.length - 1], { shopOnly: true, noBlow: true });
  T('m3stuart', 'us', 'ww2', 1942, 'M5A1 スチュアート', 4.84, 2.29, 2.57, 58, 1.2, 30,
    { n: 4, wr: 0.245, rr: 3, tt: 'cast', ts: [1.7, 1.45, 0.57], tz: 0.05, color: 0x555a32 });
  Object.assign(list[list.length - 1], { shopOnly: true });
  T('m48', 'us', 'cold', 1963, 'M48A3 パットン', 6.87, 3.63, 3.1, 48, 4.3, 24,
    { n: 6, wr: 0.33, rr: 5, tt: 'dome', ts: [2.4, 3.1, 0.87], tz: 0.22, muzzle: 'brake', color: 0x4d5236 });
  Object.assign(list[list.length - 1], { shopOnly: true });
  T('m4a3e8', 'us', 'ww2', 1944, 'M4A3E8 シャーマン', 6.27, 3, 2.97, 42, 4, 24,
    { n: 6, wr: 0.262, rr: 5, tt: 'cast', ts: [2.05, 2.7, 0.84], tz: 0.22, color: 0x555a32 });
  Object.assign(list[list.length - 1], { shopOnly: true });
  T('merkava4', 'il', 'modern', 2011, 'メルカバMk.4M', 7.6, 3.72, 2.66, 64, 4.34, 40,
    { n: 6, wr: 0.39, rr: 2, tt: 'wedge', ts: [3.4, 4.6, 0.92], tz: -0.45, muzzle: 'sleeve', skirt: 1, smoke: 1, mg: 1, color: 0x8b8062 });
  Object.assign(list[list.length - 1], { shopOnly: true });
  T('nashorn', 'de', 'ww2', 1943, 'ナースホルン', 6.2, 2.95, 2.65, 42, 6.25, 10,
    { n: 8, wr: 0.235, rr: 4, tt: 'casemate', ts: [2.9, 4.3, 1.3], tz: -0.35, color: 0xa58f56 });
  Object.assign(list[list.length - 1], { shopOnly: true, noBlow: true, arc: [15, 15] });
  T('smerch', 'su', 'cold', 1987, 'BM-30 スメルチ（9A52-2）', 12, 3.05, 3.05, 60, 7.6, 20,
    { n: 4, wr: 0.74, rr: 0, tt: 'box', ts: [1.9, 7.6, 1.2], tz: -3.55, color: 0x4b5634 });
  Object.assign(list[list.length - 1], { shopOnly: true, noBlow: true, arc: [30, 30], artyKind: 'rocket', onWheels: true, salvo: 12, gap: 0.3, sdmg: 24 });
  T('stug3', 'de', 'ww2', 1944, 'III号突撃砲G型', 5.45, 3.4, 2.16, 40, 3.6, 10,
    { n: 6, wr: 0.26, rr: 3, tt: 'casemate', ts: [2.6, 2.1, 0.74], tz: 0.1, skirt: 1, color: 0xa58f56 });
  Object.assign(list[list.length - 1], { shopOnly: true, noBlow: true, arc: [10, 10] });
  T('su100', 'su', 'ww2', 1944, 'SU-100 駆逐戦車', 6.1, 3, 2.245, 50, 5.35, 10,
    { n: 5, wr: 0.41, rr: 0, tt: 'casemate', ts: [2.8, 3.4, 0.9], tz: 0.4, color: 0x4a5732 });
  Object.assign(list[list.length - 1], { shopOnly: true, noBlow: true, arc: [8, 8] });
  T('su152', 'su', 'ww2', 1943, 'SU-152 重自走砲', 6.75, 3.25, 2.45, 43, 4.4, 10,
    { n: 6, wr: 0.3, rr: 3, tt: 'casemate', ts: [2.76, 3.4, 1.12], tz: 0.6, color: 0x4a5732 });
  Object.assign(list[list.length - 1], { shopOnly: true, noBlow: true, arc: [6, 6] });
  T('t26', 'su', 'ww2', 1933, 'T-26 軽戦車 (1933年型)', 4.65, 2.44, 2.24, 31, 2.07, 24,
    { n: 8, wr: 0.15, rr: 4, tt: 'round', ts: [1.32, 1.64, 0.58], tz: 0.12, color: 0x4a5732 });
  Object.assign(list[list.length - 1], { shopOnly: true });
  T('t54', 'su', 'cold', 1951, 'T-54', 6.04, 3.27, 2.4, 50, 5.4, 16,
    { n: 5, wr: 0.41, rr: 0, tt: 'dome', ts: [2.3, 2.5, 0.79], tz: 0.36, muzzle: 'bore', color: 0x4b5732 });
  Object.assign(list[list.length - 1], { shopOnly: true });
  T('t64', 'su', 'cold', 1969, 'T-64A', 6.54, 3.415, 2.17, 60, 6, 20,
    { n: 6, wr: 0.29, rr: 4, tt: 'dome', ts: [2.55, 2.5, 0.67], tz: 0.25, muzzle: 'bore', color: 0x4a5533 });
  Object.assign(list[list.length - 1], { shopOnly: true });
  T('t80', 'su', 'cold', 1978, 'T-80B', 6.98, 3.58, 2.2, 70, 6.1, 24,
    { n: 6, wr: 0.34, rr: 5, tt: 'dome', ts: [2.65, 2.65, 0.66], tz: 0.22, muzzle: 'bore', color: 0x55603a });
  Object.assign(list[list.length - 1], { shopOnly: true });
  T('t90m', 'su', 'modern', 2017, 'T-90M プロルィフ', 6.86, 3.78, 2.22, 60, 5.05, 40,
    { n: 6, wr: 0.375, rr: 3, tt: 'hex', ts: [2.9, 3, 0.76], tz: 0.15, muzzle: 'sleeve', skirt: 1, smoke: 1, mg: 1, color: 0x4b5336, era: 2 });
  Object.assign(list[list.length - 1], { shopOnly: true });
  T('tos1a', 'su', 'modern', 2001, 'TOS-1A ソルンツェペク', 6.95, 3.6, 3.1, 60, 3.7, 24,
    { n: 6, wr: 0.375, rr: 3, tt: 'box', ts: [2.6, 3.7, 1], tz: -0.55, color: 0x4d5a34 });
  Object.assign(list[list.length - 1], { shopOnly: true, artyKind: 'rocket', salvo: 24, gap: 0.1, sdmg: 12, reach: [40, 200] });
  T('type96', 'cn', 'modern', 2006, '96A式戦車', 6.33, 3.45, 2.3, 65, 5, 40,
    { n: 6, wr: 0.345, rr: 3, tt: 'arrow', ts: [3.2, 3.8, 0.72], tz: 0.05, muzzle: 'sleeve', skirt: 1, smoke: 1, mg: 1, color: 0x3f5537, era: 1 });
  Object.assign(list[list.length - 1], { shopOnly: true });
  T('wespe', 'de', 'ww2', 1943, 'ヴェスペ', 4.81, 2.28, 2.3, 40, 2.94, 10,
    { n: 5, wr: 0.275, rr: 3, tt: 'casemate', ts: [2.2, 3.2, 0.84], tz: -0.6, color: 0xa58f56 });
  Object.assign(list[list.length - 1], { shopOnly: true, noBlow: true, arc: [17, 17], artyKind: 'spg' });
  T('ztz99', 'cn', 'modern', 2011, '99A式戦車', 7.6, 3.7, 2.35, 76, 6.1, 40,
    { n: 6, wr: 0.385, rr: 3, tt: 'arrow', ts: [3.4, 4.6, 0.8], tz: -0.1, muzzle: 'sleeve', skirt: 1, smoke: 1, mg: 1, color: 0x52643a, era: 2 });
  Object.assign(list[list.length - 1], { shopOnly: true });

  // 追加の第4段: 大戦の8両。店で買うだけ（敵の顔ぶれには入らない）。
  //  形は render/scripts/stock/t_<id>.py。遠景は far.js に足さず models/far/<id>.js に1両ずつ（stock: 出撃前と店で読む。起動を重くしない）
  const S4 = { shopOnly: true, stock: true };
  T('chiri', 'jp', 'ww2', 1945, '五式中戦車 チリ（試作）', 7.3, 3.05, 3.05, 45, 4.2, 18,
    { n: 8, wr: 0.30, rr: 4, tt: 'hex', ts: [2.6, 2.3, 0.84], tz: -0.15, color: IJA, camo: JWW });
  Object.assign(list[list.length - 1], S4);
  T('hori', 'jp', 'ww2', 1945, '試製五式砲戦車 ホリ（計画）', 8.4, 3.05, 3.05, 40, 6.3, 10,
    { n: 8, wr: 0.30, rr: 4, tt: 'casemate', ts: [4.6, 2.7, 1.25], tz: -1.3, color: IJA, camo: JWW });
  Object.assign(list[list.length - 1], S4, { noBlow: true, casemate: true, arc: [10, 10] });
  T('dicker', 'de', 'ww2', 1941, '10.5cm K 自走砲 ディッカー・マックス（試作）', 5.92, 2.84, 2.53, 27, 5.5, 10,
    { n: 8, wr: 0.236, rr: 4, tt: 'casemate', ts: [3.25, 2.76, 1.2], tz: 0.3, color: DGE, camo: CAMO3 });
  Object.assign(list[list.length - 1], S4, { noBlow: true, casemate: true, arc: [8, 8] });
  T('lowe', 'de', 'ww2', 1942, 'VK72.01 レーヴェ（計画）', 7.74, 3.83, 3.2, 27, 7.0, 12,
    { n: 9, wr: 0.42, il: 1, rr: 0, tt: 'horseshoe', ts: [3.4, 2.8, 0.9], tz: -0.85, muzzle: 'dbrake', sloped: 1, color: DGE, camo: CAMO3 });
  Object.assign(list[list.length - 1], S4);
  T('spershing', 'us', 'ww2', 1945, 'T26E4 スーパーパーシング', 6.33, 3.51, 2.78, 35, 6.6, 20,
    { n: 6, wr: 0.33, rr: 5, tt: 'cast', ts: [2.8, 2.2, 0.82], tz: 0.3, muzzle: 'brake', bustle: 1, star: 1, gl: 1.3, color: USG });
  Object.assign(list[list.length - 1], S4);
  T('t44', 'su', 'ww2', 1944, 'T-44', 6.07, 3.25, 2.455, 53, 4.0, 22,
    { n: 5, wr: 0.42, rr: 0, tt: 'hex', ts: [2.3, 2.0, 0.78], tz: -0.15, color: SOV });
  Object.assign(list[list.length - 1], S4);
  T('tog2', 'uk', 'ww2', 1941, 'TOG II*（試作）', 10.13, 3.12, 3.05, 14, 4.2, 20,
    { n: 14, wr: 0.21, rr: 5, allround: 1, tt: 'square', ts: [2.45, 2.0, 0.78], tz: 0.3, muzzle: 'brake', color: BRD });
  Object.assign(list[list.length - 1], S4);
  T('sentinel', 'au', 'ww2', 1942, 'AC I センチネル', 6.32, 2.77, 2.56, 48, 2.0, 24,
    { n: 6, wr: 0.26, rr: 3, bogie: 1, tt: 'cast', ts: [1.9, 1.85, 0.7], tz: 0.1, color: 0x5a5c3a });
  Object.assign(list[list.length - 1], S4);

  // 追加の第5段: 大戦末期〜冷戦の6両。作りは第4段と同じ
  T('t29', 'us', 'cold', 1947, 'T29 重戦車（試作）', 7.6, 3.8, 3.2, 35, 6.8, 18,
    { n: 7, wr: 0.32, rr: 6, tt: 'cast', ts: [3.6, 2.9, 1.0], tz: -0.35, bustle: 1, star: 1, color: USG });
  Object.assign(list[list.length - 1], S4);
  T('t30', 'us', 'cold', 1947, 'T30 重戦車（試作）', 7.6, 3.8, 3.2, 35, 6.2, 18,
    { n: 7, wr: 0.32, rr: 6, tt: 'cast', ts: [3.6, 2.9, 1.0], tz: -0.35, bustle: 1, star: 1, color: USG });
  Object.assign(list[list.length - 1], S4);
  T('m46', 'us', 'cold', 1949, 'M46 パットン', 7.0, 3.51, 3.18, 48, 4.6, 24,
    { n: 6, wr: 0.33, rr: 5, tt: 'cast', ts: [2.8, 2.2, 0.82], tz: 0.3, muzzle: 'bore', bustle: 1, star: 1, color: USG });
  Object.assign(list[list.length - 1], S4);
  T('arl44', 'fr', 'cold', 1949, 'ARL 44', 7.22, 3.4, 3.2, 37, 5.0, 20,
    { n: 12, wr: 0.2, rr: 4, skirt: 1, tt: 'square', ts: [3.0, 2.6, 0.98], tz: -0.7, muzzle: 'brake', color: 0x4f5a3c });
  Object.assign(list[list.length - 1], S4);
  //  IS-7: 重装甲で速いので、装填を遅くして釣り合いを取る（実車は 6〜8発/分）
  T('is7', 'su', 'cold', 1948, 'IS-7（試作）', 7.38, 3.4, 2.48, 60, 7.4, 18,
    { n: 7, wr: 0.32, rr: 3, tt: 'dome', ts: [2.8, 2.7, 0.78], tz: 0.25, muzzle: 'brake', color: SOV });
  Object.assign(list[list.length - 1], S4, { fixReload: 8.5 });
  T('osorio', 'br', 'cold', 1986, 'EE-T1 オソリオ（試作・120mm型）', 7.13, 3.26, 2.89, 70, 6.2, 40,
    { n: 7, wr: 0.33, rr: 4, tt: 'box', ts: [3.0, 3.2, 0.78], tz: -0.15, muzzle: 'sleeve', skirt: 1, smoke: 1, color: 0x6a6448 });
  Object.assign(list[list.length - 1], S4);

  // 追加の第6段: 現代の6両。作りは第4段と同じ
  T('leo2a7', 'de', 'modern', 2014, 'レオパルト2A7', 7.7, 3.76, 3.0, 68, 6.3, 40,
    { n: 7, wr: 0.33, rr: 4, tt: 'arrow', ts: [4.5, 3.3, 0.86], tz: -0.15, muzzle: 'sleeve', skirt: 1, smoke: 1, mg: 1, color: NATO, camo: NCAMO });
  Object.assign(list[list.length - 1], S4);
  T('abramsx', 'us', 'modern', 2022, 'AbramsX（試作）', 7.93, 3.66, 2.3, 70, 5.3, 40,
    { n: 7, wr: 0.32, rr: 2, tt: 'abrams', ts: [4.3, 3.4, 0.6], tz: -0.15, muzzle: 'sleeve', skirt: 1, smoke: 1, color: 0x6e6a58 });
  Object.assign(list[list.length - 1], S4);
  T('booker', 'us', 'modern', 2023, 'M10 ブッカー', 7.6, 3.4, 2.9, 64, 5.0, 36,
    { n: 7, wr: 0.32, rr: 0, tt: 'box', ts: [3.0, 2.6, 0.72], tz: -0.35, muzzle: 'brake', skirt: 1, smoke: 1, mg: 1, color: 0x5d6145 });
  Object.assign(list[list.length - 1], S4);
  T('cv90105', 'se', 'modern', 2014, 'CV90105', 6.55, 3.2, 2.8, 70, 4.9, 36,
    { n: 7, wr: 0.31, rr: 0, tt: 'box', ts: [2.8, 2.35, 0.7], tz: -0.2, muzzle: 'brake', skirt: 1, smoke: 1, color: 0x4d5638 });
  Object.assign(list[list.length - 1], S4);
  T('pl01', 'pl', 'modern', 2013, 'PL-01（構想・模型）', 7.0, 3.8, 2.8, 70, 5.4, 36,
    { n: 7, wr: 0.31, rr: 0, tt: 'wedge', ts: [3.1, 2.7, 0.6], tz: -0.4, muzzle: 'sleeve', skirt: 1, color: 0x5b5f55 });
  Object.assign(list[list.length - 1], S4);
  T('m2020', 'kp', 'modern', 2020, 'M2020（試作）', 7.4, 3.6, 2.4, 60, 5.5, 36,
    { n: 6, wr: 0.38, rr: 3, tt: 'wedge', ts: [3.4, 2.9, 0.72], tz: 0.12, muzzle: 'sleeve', skirt: 1, era: 1, color: 0x4b5a3a });
  Object.assign(list[list.length - 1], S4);
  // 追加の第7段: 撃ち方の変わった4両。MBT-70 は第1〜3段の BMPT が main に入ってから
  //  M6A1: 主砲と同じ防盾の 37mm 砲を、見えない副砲（subs.hidden）として砲塔の真ん中から撃つ。37mm の数値は M3 スチュアートと同じ（下の写し）
  T('m6a1', 'us', 'ww2', 1943, 'M6A1 重戦車', 7.54, 3.12, 3.0, 35, 4.2, 24,
    { n: 8, wr: 0.3, rr: 4, tt: 'cast', ts: [2.8, 2.6, 0.82], tz: 0.15, muzzle: 'bore', color: USG });
  Object.assign(list[list.length - 1], S4, { subs: { manual: true, hidden: true, gun: 0, muzzle: 2.3, mounts: [[0, 2.34, 0.15, 0, 180, 'side']] } });
  //  SMK: 後ろの高い主砲塔に 76.2mm、前の低い砲塔に 45mm（T-35 と同じ作り。45mm の形と数値も T-35 と同じ）
  T('smk', 'su', 'ww2', 1939, 'SMK 多砲塔重戦車（試作）', 8.75, 3.36, 3.35, 35, 2.1, 20,
    { n: 8, wr: 0.3, rr: 4, tt: 'cast', ts: [2.0, 2.1, 0.8], tz: -0.95, color: 0x4d5a36 });
  Object.assign(list[list.length - 1], S4, { subs: { manual: true, gun: 0.34, muzzle: 1.9, mounts: [[0, 1.7, 2.0, 0, 150, 't35_45']] } });
  //  IT-1: 主砲なし。誘導ミサイルだけを撃つ（諸元の atgm。M901 と同じ誘導）
  T('it1', 'su', 'cold', 1968, 'IT-1 ミサイル戦車', 6.63, 3.3, 2.2, 50, 1.4, 18,
    { n: 5, wr: 0.38, rr: 0, tt: 'cast', ts: [2.6, 2.6, 0.7], tz: 0.38, color: 0x4f5a36 });
  Object.assign(list[list.length - 1], S4, { noBlow: true });
  //  AMX-50 100: 弾倉式。clip.n 発を clip.gap 秒おきに撃ち、撃ち切ると fixReload 秒の長い装填（ゲームの値。combat.js の fire と画面の残り表示）
  T('amx50', 'fr', 'cold', 1950, 'AMX-50 100（試作）', 7.35, 3.4, 3.0, 51, 4.8, 24,
    { n: 6, wr: 0.38, rr: 0, tt: 'cast', ts: [3.2, 2.6, 1.0], tz: -0.6, muzzle: 'brake', color: 0x5a5e44 });
  Object.assign(list[list.length - 1], S4, { clip: { n: 6, gap: 2.5 }, fixReload: 22 });

  // 対戦車ミサイル車（誘導は combat.js。諸元の atgm）
  T('m901', 'us', 'cold', 1979, 'M901 ITV（TOW）', 4.86, 2.69, 3.41, 64, 0.54, 40,
    { n: 5, wr: 0.305, rr: 0, tt: 'box', ts: [1.4, 1.2, 0.9], tz: -0.45, color: 0x5a6040 });
  Object.assign(list[list.length - 1], { shopOnly: true, noBlow: true });
  T('brdm_at', 'su', 'cold', 1977, '9P148（BRDM-2 コンクールス）', 5.75, 2.37, 2.31, 100, 0.74, 30,
    { n: 2, wr: 0.6, rr: 0, tt: 'box', ts: [1.6, 1.1, 0.4], tz: -0.25, color: 0x4f5a36 });
  Object.assign(list[list.length - 1], { shopOnly: true, noBlow: true, onWheels: true });

  // 追加の車両（店で売るだけ。敵の顔ぶれと抽選には入れない）。wip: 値段が決まるまで、店にも図鑑にも出さない
  const add = (args, more) => { T(...args); Object.assign(list[list.length - 1], { shopOnly: true }, more); };
  add(['t95', 'us', 'ww2', 1945, 'T95（T28）超重戦車', 7.5, 4.52, 2.84, 13, 5.0, 8,
    { n: 8, wr: 0.3, rr: 0, tt: 'casemate', ts: [3.2, 3.0, 0.8], tz: 0.3, color: USG, camo: [0x6a4a30, 0x948258] }], { casemate: true, arc: [11, 10], noBlow: true });
  add(['tortoise', 'uk', 'ww2', 1945, 'A39 トータス', 7.24, 3.9, 3.0, 20, 4.4, 8,
    { n: 8, wr: 0.3, rr: 0, tt: 'casemate', ts: [3.6, 3.0, 1.0], tz: 0.2, color: BRD, camo: [0x3a3826, 0x7a6a42] }], { casemate: true, arc: [20, 20], noBlow: true });
  add(['e100', 'de', 'ww2', 1945, 'E-100（未完成車）', 8.73, 4.48, 3.38, 40, 5.6, 9,
    { n: 8, wr: 0.45, il: 1, rr: 0, tt: 'horseshoe', ts: [3.8, 3.2, 1.0], tz: -0.6, color: DGE, camo: CAMO3 }]);
  add(['char2c', 'fr', 'ww2', 1921, 'シャール 2C', 10.27, 2.95, 4.09, 15, 1.4, 14,
    { n: 12, wr: 0.22, rr: 0, tt: 'round', ts: [2.2, 1.9, 1.1], tz: 1.8, color: 0x6b6b45, camo: [0x6a4a2e, 0x97854f] }]);
  add(['kf51', 'de', 'modern', 2022, 'KF51 パンター', 7.7, 3.8, 3.2, 70, 6.2, 40,
    { n: 7, wr: 0.34, rr: 4, tt: 'wedge', ts: [4.4, 3.4, 0.9], tz: -0.2, muzzle: 'sleeve', skirt: 1, color: NATO, camo: NCAMO }]);
  add(['bobsemple', 'uk', 'ww2', 1941, 'ボブ・センプル（ニュージーランド）', 4.2, 3.3, 3.65, 24, 0.6, 14,
    { n: 4, wr: 0.3, rr: 2, tt: 'round', ts: [1.6, 1.6, 1.0], tz: 0, rivet: 1, color: 0x5d6348, camo: [0x6e5a3a, 0x3c4630] }], { noBlow: true, mgOnly: true, fixDmg: 3, fixReload: 0.8, rapid: { reload: 0.24, dmg: 2 } });      // mgOnly: 機銃だけなので、弾かれた弾は1
  add(['avre', 'uk', 'ww2', 1944, 'チャーチル AVRE', 7.44, 3.25, 2.79, 22, 0.7, 14,
    { n: 11, wr: 0.2, rr: 0, tt: 'hex', ts: [2.3, 2.2, 0.8], tz: 0.1, color: BRD, camo: [0x3a3826, 0x7a6a42] }], { fixShell: 45, fixRange: 110, maxElev: 40 });

  // 第2段: 武器を2つ持つ車両。最初の武器は30mm機関砲（人が撃つと連射）、2つ目は諸元の msl（切り替えは combat.js の setWeapon）
  add(['bmpt', 'su', 'modern', 2002, 'BMPT ターミネーター', 7.2, 3.6, 3.4, 60, 2.6, 40,
    { n: 6, wr: 0.37, rr: 3, tt: 'box', ts: [2.6, 2.6, 0.8], tz: 0, color: RUS, camo: NCAMO }],
    { noBlow: true, mgOnly: true, fixDmg: 7, fixReload: 0.6, rapid: { reload: 0.15, dmg: 4 } });

  // 重い戦車も抜ける機関砲の対空車両。勲章ショップだけで、人が撃つと連射（敵の顔ぶれには混ぜない）
  add(['otomatic', 'it', 'cold', 1987, 'オトマティック', 7.08, 3.51, 3.07, 65, 3.4, 40,
    { n: 7, wr: 0.34, rr: 4, tt: 'box', ts: [2.8, 3.2, 1.2], tz: 0, color: 0x8f8258, camo: NCAMO }], { shopOnly: true, fixDmg: 24, fixReload: 1.7, rapid: { reload: 0.5, dmg: 20 } });
  add(['s2s38', 'su', 'modern', 2018, '2S38 デリヴァーツィヤ', 7.2, 3.3, 3.0, 70, 3.0, 40,
    { n: 6, wr: 0.33, rr: 3, tt: 'box', ts: [2.2, 2.4, 0.9], tz: -0.25, color: 0x4a5232, camo: NCAMO }], { shopOnly: true, fixDmg: 18, fixReload: 1.3, rapid: { reload: 0.45, dmg: 16 } });

  // 現代で戦えるように盛った駆逐戦車の「改」3両。店は勲章ショップだけ。迎撃戦の敵には siege.js の makeWaves が足す
  add(['vt1k', 'de', 'modern', 1975, 'VT1改', 7.3, 3.54, 2.2, 70, 5.3, 40,
    { n: 7, wr: 0.34, rr: 4, tt: 'casemate', ts: [3.4, 3.2, 0.6], tz: 0, skirt: 1, color: 0x4f5a32 }], { casemate: true, arc: [4, 4], noBlow: true, clip: { n: 2, gap: 0.45 }, fixReload: 12, twin: 0.85 });
  add(['udes20k', 'se', 'modern', 1982, 'UDES XX20改', 7.4, 2.9, 2.15, 60, 5.3, 28,
    { n: 4, wr: 0.34, rr: 2, tt: 'casemate', ts: [2.4, 1.8, 0.7], tz: 0.8, color: 0x4b5538 }], { casemate: true, arc: [20, 20], noBlow: true });
  add(['obj268k', 'su', 'modern', 1956, 'Object 268改', 6.9, 3.27, 2.68, 48, 5.6, 14,
    { n: 7, wr: 0.3, rr: 3, tt: 'casemate', ts: [3.3, 3.0, 1.1], tz: -0.7, color: 0x46522e }], { casemate: true, arc: [6, 6], noBlow: true });

  // 第3段: 新しい攻撃。クロコダイルは砲と火炎を切り替える（諸元の flame）。プログヴェイTは砲が無く、撃つと前へジェットの爆風（諸元の jet）
  add(['crocodile', 'uk', 'ww2', 1944, 'チャーチル・クロコダイル', 7.44, 3.25, 2.74, 24, 2.6, 22,
    { n: 11, wr: 0.17, rr: 0, allround: 1, tt: 'square', ts: [2.3, 2.1, 0.7], tz: 0.1, muzzle: 'brake', color: BRD, camo: [0x3a3826, 0x7a6a42] }]);
  add(['progvev', 'su', 'cold', 1980, 'プログヴェイT', 6.04, 3.27, 3.0, 50, 5.4, 16,
    { n: 5, wr: 0.41, rr: 0, tt: 'casemate', ts: [1.6, 2.5, 1.2], tz: 0.2, color: 0x4b5732, camo: NCAMO }],
    { noBlow: true, mgOnly: true, fixDmg: 2, fixReload: 2.5, fixRange: 36, arc: [8, 8] });

  // 在庫から入れた車両（js/stock/data.js。分け方は tools/stock_table.py）。敵には迎撃戦の置き換え（stock/stock.js）だけで出る
  const SD = TK.STOCK_DATA || { rows: [], casemate: [], nations: {} };
  for (const [id, nation, era, year, name, L, W, H, kmh, gunL, trav, m, flags] of SD.rows) {
    T(id, nation, era, year, name, L, W, H, kmh, gunL, trav, m);
    Object.assign(list[list.length - 1], { shopOnly: true, stock: true }, flags);
  }
  // 史実の撃ち方の特色（数値はゲームの値。弾倉式の仕組みは AMX-50 と同じ）
  //  オントス: 106mm 無反動砲6門。実車は1門ずつでも斉射でも撃てて、撃ち切ると乗員が外に出て込め直した（込め直しの秒数は推定）。twin: 左右交互
  //  AMX-13: FL-10 揺動砲塔の回転弾倉（6発×2。ゲームでは6発ずつ）。弾倉の込め直しは実車では車外から（秒数は推定）
  //  fixReload は、撃ち切るまでの平均の装填が弾倉式にする前（6.6秒・3.5秒）と同じになる値
  const kit = (id, more) => Object.assign(list.find(t => t.id === id) || {}, more);
  kit('ontos', { clip: { n: 6, gap: 0.8 }, fixReload: 35.6, twin: 0.85 });
  kit('amx13', { clip: { n: 6, gap: 2 }, fixReload: 11 });

  // 架空の現代化改修版（〇〇改。2026-12-31）。大きさと撃ち方の特色は元の車両のまま。勲章ショップだけで、敵の顔ぶれと史実モードには出ない（kai）
  //  形は render/scripts/stock/t_<id>.py（元の形に追加装甲などを足す）。fixHp: 耐久は重さからではなく、現代の主力より少し下の値
  const KAI = (id, from, name, kmh, trav, more) => {
    const o = list.find(t => t.id === from);
    add([id, o.nation, 'modern', 2030, name, o.L, o.W, o.H, kmh, o.gunL, trav, Object.assign({}, o.m)], Object.assign({ stock: true, kai: from }, more));
  };
  KAI('ontos_k', 'ontos', 'M50 オントス改', 65, 40, { arc: [40, 40], noBlow: true, clip: { n: 6, gap: 0.8 }, fixReload: 27, twin: 0.85, fixHp: 195, fixDmg: 36 });      // fixDmg: 6発を撃ち切っても現代の主力を丸ごとは削れない値
  //  AMX-13改だけは弾倉式ではなく「ためて撃つ」: 押している間にためて、離すと min〜max 発を gap 秒おきに撃つ。
  //   full: 最大までためる秒、hold: 最大のまま持てる秒（過ぎると撃つ）、slow: ためている間の速さの割合。撃った後の装填は fixReload × 撃った数 / max
  KAI('amx13_k', 'amx13', 'AMX-13改', 70, 40, { charge: { min: 2, max: 6, full: 2, hold: 3, gap: 0.22, slow: 0.5 }, fixReload: 23, fixHp: 195, fixDmg: 30 });
  KAI('m551_k', 'm551', 'M551 シェリダン改', 70, 36, { fixHp: 205, fixDmg: 62, fixReload: 5.8 });
  KAI('m3stuart_k', 'm3stuart', 'M5A1 スチュアート改', 68, 40, { fixHp: 190, fixDmg: 32 });
  //  多砲塔の改: 副砲塔は架空の40mm機関砲。全部の砲を当て続けたときの毎秒の威力は約13〜15（レオパルト2A7 は約13）。
  //   AI 同士の1対1では射界が揃わず、遅くて大きいので、現代の主力4両に3〜4割しか勝てない（2026-12-31 の対戦で合わせた値）。耐久は 2A7（253）より下
  const MULTI = (id, from, name, fixHp, fixDmg, fixReload, subDmg, subReload) => {
    const o = list.find(t => t.id === from);
    KAI(id, from, name, 55, 30, { fixHp, fixDmg, fixReload, subs: Object.assign({}, o.subs, { dmg: subDmg, pen: 180, cal: 40, rico: 80, reload: subReload, shell: 300 }) });
  };
  MULTI('t35_k', 't35', 'T-35改 多砲塔戦車', 250, 52, 6, 10, 3.2);
  MULTI('smk_k', 'smk', 'SMK改 多砲塔戦車', 225, 52, 5.8, 14, 3.2);
  MULTI('oi_k', 'oi', 'オイ車改 多砲塔戦車', 250, 52, 6.8, 10, 3.5);
  list[list.length - 1].proto = true;      // オイ車改はオイ車と一緒にもらう報酬（店に並ばず、売れない）
  Object.assign(TK.NATIONS, SD.nations);

  // 敵専用の車両（enemy/roster.js）
  for (const f of TK.FOE_ROSTER) { list.push(f); (TK.SPECS = TK.SPECS || {})[f.id] = f.spec; delete f.spec; }

  // 迎撃戦の親玉: 超重戦車の敵版（形は同じ）。強さの調整はここの数値だけ（出る条件と置き換える両数は siege.js の BOSS）
  list.push({ id: 'musashi_e', model: 'musashi', foe: 'boss', nation: 'jp', era: 'modern', year: 2036, name: '超重戦車（親玉）', L: 14.8, W: 7.6, H: 5.7, kmh: 18, gunL: 9.0, trav: 14,
    m: { n: 4, wr: 0.45, rr: 2, tt: 'wedge', ts: [6, 4.9, 2.1], tz: 0.5, color: 0x4a505a }, crusher: true, down: [6, 3, 1.5], baseHp: 500, noBlow: true,
    fixHp: 4000, fixDmg: 160, fixReload: 22, subs: Object.assign({ dmg: 30, pen: 220, cal: 155, reload: 6, rico: 80 }, SUBS) });
  TK.SPECS.musashi_e = TK.SPECS.musashi;

  // キャンペーン31面の親玉: ラーテ。副砲は3門（車体前面の砲と後ろの左右の砲塔。形は車体に含むので hidden。前面の砲は正面の左右60度だけ）。oldArty: 自走砲・ロケットは、史実の威力ではなく元の威力で受ける
  list.push({ id: 'ratte', foe: 'boss', nation: 'de', era: 'modern', year: 1942, name: 'P.1000 ラーテ', L: 35, W: 14, H: 11, kmh: 16, gunL: 7, trav: 8,
    m: { n: 4, wr: 0.9, rr: 2, tt: 'wedge', ts: [12.5, 9.2, 3.0], tz: 5.5, color: 0xb49a62 }, crusher: true, down: [4, 3, 1], baseHp: 500, noBlow: true, oldArty: true,
    fixHp: 3000, fixDmg: 180, fixReload: 11, fixRange: 340, fixTrav: 14,
    subs: { model: 'musashi_sec', mounts: [[0, 4.9, 16.5, 0, 60], [5.2, 8.1, -14.6, 1], [-5.2, 8.1, -14.6, -1]], range: 170, shell: 260, gun: 0, muzzle: 3.0, hidden: true, dmg: 30, pen: 200, cal: 128, reload: 6, rico: 80 } });

  // ゲーム内の性能は実車の諸元（js/specs/<id>.js）から作る。式はゲームとしての調整
  const FACES = ['front', 'side', 'rear', 'top'];
  // 斉射の合計は「管の数×弾頭の重さ」の立方根（基準 M270 の 312）、装填は実車の再装填時間の立方根（基準 M270 の 18秒）。1発の威力を返す
  function rocket(t) {
    const A = TK.ARTY_DATA.rocket, [n, kg, min] = A[t.id], [n0, kg0, min0] = A.m270;
    t.reload = Math.round(18 * Math.cbrt(min / min0) * 10) / 10;
    t.dmg = t.sdmg = Math.round(312 * Math.cbrt(n * kg / (n0 * kg0)) / t.salvo);
    return t.sdmg;
  }
  for (const t of list) {
    const s = TK.SPECS && TK.SPECS[t.id];
    if (!s) throw new Error('諸元がありません: js/specs/' + t.id + '.js');
    t.ton = s.ton; t.gun = s.gun; t.cal = s.gun.cal; t.pen = s.gun.pen;
    // 装甲板: {hull|turret: {front|side|rear|top: {mm, slope(rad)}}}
    t.plates = {};
    for (const part of ['hull', 'turret']) {
      t.plates[part] = {};
      for (const f of FACES) { const [mm, deg] = s.armor[part][f]; t.plates[part][f] = { mm, slope: deg * Math.PI / 180 }; }
    }
    // 水平に飛んできた弾に対する実質の厚さ [車体前, 車体横, 車体後, 砲塔前, 砲塔横, 砲塔後]（画面・AI・単独戦の並べ順に使う）
    t.armor = ['hull', 'turret'].flatMap(part => ['front', 'side', 'rear'].map(f => {
      const pl = t.plates[part][f]; return Math.round(pl.mm / Math.cos(pl.slope));
    }));
    t.hp = Math.round(120 + t.ton * 2);
    t.dmg = Math.round(22 + t.cal * 0.22);
    t.reload = Math.round(Math.min(9, Math.max(2.5, 1.2 + 60 / s.gun.rof * 0.45)) * 10) / 10;   // 実車の発射間隔を縮めて使う
    // 機動（2026-12-23 実物寄りに）: 不整地は実車の1.15倍、道路（市街の道・土の道）は路上の0.9倍の最高速。
    //  加速と車体の旋回は馬力あたりの重さ（hp/t）で決め、重い車両ほどゆっくり。砲塔は実車の2倍を上限に、前の速さより速くしない
    const mv = s.move, pw = mv.hp / t.ton;
    t.off = mv.off; t.hpt = Math.round(pw * 10) / 10;
    t.speedRoad = t.kmh / 3.6 * 0.9;
    t.speed = Math.min(t.speedRoad, mv.off * 1.15 / 3.6);
    t.accel = Math.min(2.2, Math.max(0.8, 0.5 + pw * 0.055));                                   // m/s²
    t.brake = 3.0;
    t.turn = Math.min(0.75, Math.max(0.3, 0.2 + pw * 0.018));                                   // 車体の旋回 rad/s
    t.turnAcc = 1.6;
    t.trav = Math.min(t.trav, 2 * 360 / mv.trav);                                               // 砲塔 度/秒
    t.shell = Math.round(120 + s.gun.v0 * 0.15);                                                  // 弾速は初速を縮めて使う（見えて、落ちるように）
    t.rico = t.era === 'ww2' ? 70 : t.era === 'cold' ? 75 : 80;                                    // これより浅い角度（法線から）は跳弾
    if (s.msl) t.msl = s.msl;
    if (s.flame) t.flameAlt = s.flame;
    if (s.jet) t.jet = s.jet;
    if (t.fixShell) t.shell = t.fixShell;                                                        // 臼砲は弾が遅く、遠くへ届かない
    if (s.atgm) { t.atgm = s.atgm; t.shell = s.atgm.speed; t.rico = 80; }       // 誘導ミサイル: 弾速は誘導の値。成形炸薬は浅い角度でも起爆する（80°まで）
    if (s.game) { t.dmg = s.game.dmg; t.reload = s.game.reload; t.emg = true; t.rico = 85; if (s.game.shell) t.shell = s.game.shell; }   // 電磁砲
    t.wheels = t.foe === 'wheeled' || (t.foe === 'rocket' && t.id !== 'm270') || !!t.onWheels;   // 装輪車（M270 は履帯）
    if (t.foe === 'spg' || t.artyKind === 'spg') {
      // 曲射: r=爆風の半径、着弾までの秒数は撃つ距離と弾速から（enemy/foes.js）、min・max=撃てる距離（店の自走砲も限定車両と同じ数）
      if (t.artyKind) t.elev = 38;
      t.hp = Math.round(80 + t.ton * 1.5);
      // 威力は口径に比例、爆風は口径の平方根（155mm が時代ごとの値）。装填は持続射撃の速さから（上限なし）
      const A = TK.ARTY_DATA, k = t.cal / 155, ex = A.except[t.id] || {};
      t.reload = ex.reload || Math.round(Math.max(6, 1.2 + 60 / (A.rof[t.id] || s.gun.rof) * 0.45) * 10) / 10;
      t.dmg = ex.dmg || Math.round((t.era === 'ww2' ? 45 : t.era === 'cold' ? 55 : 65) * k);
      t.arty = { r: ex.r || Math.round((t.era === 'modern' ? 8 : 7) * Math.sqrt(k) * 10) / 10, dmg: t.dmg, min: 60, max: 320 };
    } else if (t.foe === 'rocket') {
      // 斉射: n 発を gap 秒おきに撃ち、狙った点のまわり spread の中にばらまく
      t.hp = 20;
      t.arty = { r: 6, spread: 13, n: t.salvo, gap: t.gap, dmg: rocket(t), min: 60, max: 320 };
    } else if (t.artyKind === 'rocket') {
      // 店のロケット砲。耐久は自走砲と同じ式
      t.hp = Math.round(80 + t.ton * 1.5); t.elev = 45;
      const [min, max] = t.reach || [60, 320];
      t.arty = { r: 6, spread: 13, n: t.salvo, gap: t.gap, dmg: rocket(t), min, max };
    } else if (t.foe === 'wheeled') {
      t.hp = t.fixHp; t.accel = 4; t.brake = 6; t.turn = 1.1; t.turnAcc = 4; t.range = 230;
      if (t.runGun) t.trav = 70;                                                  // 走りながら撃つ車両は砲塔が速く追う
    } else if (t.foe === 'fort' || t.foe === 'aa' || t.foe === 'dora') {
      Object.assign(t, t.fix);
      t.fixed = true; t.speed = t.speedRoad = t.accel = t.turn = 0; t.range = 300;
    } else if (t.foe === 'heli' || t.foe === 'super' || t.boomer) {
      Object.assign(t, t.fix); t.range = 160;
    } else if (t.foe === 'train') {
      Object.assign(t, t.fix);
      t.rail = true; t.accel = t.turn = 0; t.range = 300; t.rail_speed = t.kmh / 3.6;
    }
    if (t.arty) TK.ARTY_HIST.set(t);
    if (t.id === 's2b1') t.arty.max = 450;                           // オカは史実でも射程が長い。AI が撃つときは 320 のまま（enemy/foes.js）
    if (t.foe === 'boss') t.hp = t.fixHp;
    if (t.fixRange) t.range = t.fixRange;
    if (t.fixTrav) t.trav = t.fixTrav;
    if (t.fixHp && (t.hist || t.proto || t.kai || t.foe === 'ww1')) t.hp = t.fixHp;    // 史実モードだけの軽い車両と砲・報酬の車両・現代化改修版
    if (t.fixDmg) t.dmg = t.fixDmg;
    if (t.fixReload) t.reload = t.fixReload;
    if (t.fixed && t.hist) { t.speed = t.speedRoad = t.accel = t.turn = 0; t.range = 300; }
  }
  // 単色でのっぺりして見えた車両の迷彩。ソ連は控えめの2色、米は4色迷彩ふう、西ドイツは NATO の3色
  const SCAMO = [0x5c4c30, 0x38402a], USCAMO = [0x6a4a30, 0x948258];
  // 砲身が左右に離れている車両は交互に撃つ（値はモデルの砲身の位置）
  for (const [id, x] of [['gepard', 1.5], ['type87aa', 1.5], ['zsu234', 0.2]]) { const t = list.find(o => o.id === id); if (t) t.twin = x; }
  // 対空機関砲の連射の速さ。画面の1発は、実物の1〜4発ぶん（毎秒約15発。これより速くすると、コマ数で撃てる数が変わる）
  for (const [id, dmg] of [['gepard', 1], ['type87aa', 1], ['m163', 1], ['zsu234', 1]]) { const t = list.find(o => o.id === id); if (t) t.rapid = { reload: 0.066, dmg, thin: 3 }; }
  for (const [ids, camo] of [['t35 t35_k s2b1 s2a3 s2s4 zu23', SCAMO], ['m728 m60a2 m551 m551_k m163', USCAMO], ['gepard', NCAMO], ['type87aa', JCAMO]])
    for (const t of list) if (ids.split(' ').includes(t.id)) t.m.camo = camo;
  TK.TANKS = list.filter(t => !t.hist && !t.foe && !t.shopOnly);
  TK.FOE_TANKS = list.filter(t => t.foe);
  TK.byId = Object.fromEntries(list.map(t => [t.id, t]));
  // 副砲塔の砲は同じ砲を積む車両と同じ数値（T-35 の 45mm は BT-5、オイ車の 47mm は新砲塔チハ）
  for (const [id, from] of [['t35', 'bt5'], ['oi', 'chiha_kai'], ['tsar', 'bt5'], ['m6a1', 'm3stuart'], ['smk', 'bt5']]) {
    const k = TK.byId[from];
    Object.assign(TK.byId[id].subs, { dmg: k.dmg, pen: k.pen, cal: k.cal, rico: k.rico, reload: k.reload, shell: k.shell });
  }
})();
