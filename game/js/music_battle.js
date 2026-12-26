// 戦闘の曲の追加ぶん。書き方は js/music_songs.js と同じ
//  名前は 場面_番号（場面: ww2・cold・modern・siege・boss・history）。戦いが始まるごとに、同じ場面の曲から1つ選ぶ
//  classic: 著作権の切れたクラシックの旋律を、このゲーム向けに編曲したもの。ほかはオリジナル
window.TK = window.TK || {};
(function () {
  const S = TK.SONGS;
  // 旋律 A・B（8小節ずつを / で区切る）と和音から、1曲を作る
  function add(key, title, bpm, style, a, am, b, bm, classic) {
    const [lead, lead2, drums, bass, arp, form] = style.split(' ');
    S[key] = { title, bpm, lead, lead2, drums, bass, arp: arp === 'arp', classic: !!classic, form: (/^[AB]{4}$/.test(form) ? form : 'AABA').split(''),
      A: { ch: a, mel: am.split('/').map(x => x.trim()) }, B: { ch: b, mel: bm.split('/').map(x => x.trim()) } };
  }

  // ------------------------------------------------ 第二次世界大戦
  add('ww2_2', 'ウィリアム・テル（ロッシーニ）', 148, 'brass flute gallop march -',
    'E E E E E A E B',
    'B4:2 B4:2 B4:4 B4:2 B4:2 B4:4 / B4:2 B4:2 E5:4 F#5:4 G#5:4 / B4:2 B4:2 B4:4 B4:2 B4:2 E5:4 / G#5:2 G#5:2 F#5:4 D#5:4 B4:4 / B4:2 B4:2 B4:4 B4:2 B4:2 B4:4 / B4:2 B4:2 E5:4 F#5:4 G#5:4 / E5:2 G#5:2 B5:8 A5:2 G#5:2 / F#5:4 G#5:4 E5:8',
    'E B E B A E B E',
    'G#5:4 E5:4 G#5:4 B5:4 / A5:4 F#5:4 D#5:4 F#5:4 / G#5:2 A5:2 B5:4 G#5:4 E5:4 / F#5:12 r:4 / C#6:4 A5:4 E5:4 A5:4 / B5:4 G#5:4 E5:4 G#5:4 / F#5:2 G#5:2 A5:4 D#5:4 F#5:4 / E5:12 r:4', 1);
  add('ww2_3', 'ラデツキー行進曲（J.シュトラウス1世）', 112, 'brass horn march march -',
    'D D A D D G A D',
    'F#5:2 F#5:2 F#5:4 F#5:4 F#5:2 D5:2 / A4:4 D5:4 F#5:4 A5:4 / G5:4 E5:4 C#5:4 A4:4 / D5:8 F#5:4 A4:4 / F#5:2 F#5:2 F#5:4 E5:4 D5:4 / B4:4 D5:4 G5:4 B5:4 / A5:4 G5:4 E5:4 C#5:4 / D5:12 r:4',
    'A D A D G D A D',
    'E5:6 F#5:2 G5:4 E5:4 / F#5:6 G5:2 A5:8 / C#5:4 E5:4 A5:4 G5:4 / F#5:4 D5:4 A4:8 / B5:6 A5:2 G5:4 D5:4 / A5:6 G5:2 F#5:4 D5:4 / E5:4 G5:4 C#5:4 E5:4 / D5:12 r:4', 1);
  add('ww2_4', 'ワルキューレの騎行（ワーグナー）', 132, 'brass horn war long arp',
    'Bm Bm D D Bm F# F# Bm',
    'F#4:2 B4:3 F#4:1 B4:2 D5:8 / B4:2 D5:3 B4:1 D5:2 F#5:8 / D5:2 F#5:3 D5:1 F#5:2 A5:8 / A4:2 D5:3 A4:1 D5:2 F#5:8 / F#4:2 B4:3 F#4:1 B4:2 D5:8 / C#5:2 F#5:3 C#5:1 F#5:2 A#5:8 / A#4:2 C#5:3 A#4:1 C#5:2 F#5:8 / D5:2 B4:3 D5:1 F#5:2 B5:8',
    'D A Em Bm G D F# Bm',
    'F#5:8 A5:8 / E5:8 C#5:4 E5:4 / G5:8 E5:4 B4:4 / D5:12 B4:4 / D5:6 G5:2 B5:8 / A5:6 F#5:2 D5:8 / C#5:4 F#5:4 A#5:8 / B5:12 r:4', 1);
  add('ww2_5', '塹壕を越えて', 122, 'brass horn military march -',
    'Gm Gm D# F Gm Cm D D',
    'G4:4 A#4:2 D5:2 D5:8 / D5:2 D#5:2 D5:4 A#4:8 / D#5:6 A#4:2 G5:8 / F5:6 C5:2 A5:8 / G5:4 D5:4 A#4:4 D5:4 / D#5:6 G5:2 C6:8 / A5:4 F#5:4 D5:4 F#5:4 / A5:12 r:4',
    'D# A# Cm Gm D# F D D',
    'G5:6 A#5:2 D#5:8 / F5:4 D5:4 A#4:8 / C5:4 D#5:4 G5:8 / A#4:4 D5:4 G5:8 / G5:8 A#5:4 G5:4 / A5:8 F5:4 C5:4 / D5:4 F#5:4 A5:4 C6:4 / A5:8 F#5:4 D5:4');
  add('ww2_6', '鉄橋の朝', 116, 'horn brass military march -',
    'C Am F G C Em F G',
    'E4:4 G4:4 C5:8 / C5:4 B4:4 A4:8 / F4:4 A4:4 C5:6 A4:2 / B4:8 D5:8 / E5:6 D5:2 C5:4 G4:4 / G4:4 B4:4 E5:8 / F5:4 E5:4 D5:4 C5:4 / D5:12 r:4',
    'Am Em F C Dm Am D G',
    'C5:6 E5:2 A5:8 / G5:6 E5:2 B4:8 / A4:4 C5:4 F5:8 / E5:4 C5:4 G4:8 / D5:4 F5:4 A5:6 G5:2 / E5:8 C5:4 A4:4 / F#5:4 A5:4 D5:4 F#5:4 / G5:8 B5:4 D5:4');
  add('ww2_7', '山の魔王の宮殿にて（グリーグ）', 138, 'pluck brass gallop march - AABB',
    'Bm Bm Bm D Bm Bm F# Bm',
    'B4:2 C#5:2 D5:2 E5:2 F#5:2 D5:2 F#5:4 / F5:2 C#5:2 F5:4 E5:2 C5:2 E5:4 / B4:2 C#5:2 D5:2 E5:2 F#5:2 D5:2 F#5:2 B5:2 / A5:2 F#5:2 D5:2 F#5:2 A5:8 / B4:2 C#5:2 D5:2 E5:2 F#5:2 D5:2 F#5:4 / F5:2 C#5:2 F5:4 E5:2 C5:2 E5:4 / C#5:2 D#5:2 F5:2 F#5:2 G#5:2 F5:2 G#5:4 / B5:8 B4:4 r:4',
    'F# F# Bm Bm F# F# Bm Bm',
    'F#5:2 G#5:2 A#5:2 B5:2 C#6:2 A#5:2 C#6:4 / D6:2 A#5:2 D6:4 C#6:2 A#5:2 C#6:4 / B5:2 C#6:2 D6:2 E6:2 F#6:2 D6:2 F#6:4 / F6:2 C#6:2 F6:4 E6:2 C6:2 E6:4 / F#5:2 G#5:2 A#5:2 B5:2 C#6:2 A#5:2 C#6:4 / D6:2 A#5:2 D6:4 C#6:8 / B5:4 F#5:4 D5:4 F#5:4 / B5:4 r:4 B4:4 r:4', 1);
  add('ww2_8', '前線の伝令', 134, 'brass flute gallop march -',
    'Dm Dm Gm A Dm F C A',
    'D5:2 D5:2 A4:4 F5:4 D5:4 / E5:2 F5:2 A5:8 F5:4 / G5:4 D5:4 A#4:4 D5:4 / E5:4 C#5:4 A4:8 / F5:2 E5:2 D5:4 A5:8 / A5:4 F5:4 C5:4 F5:4 / G5:6 E5:2 C5:8 / C#5:4 E5:4 A5:8',
    'A# F Gm Dm A# C A A',
    'D5:8 F5:4 A#5:4 / A5:8 C5:4 F5:4 / A#4:4 D5:4 G5:6 F5:2 / D5:12 A4:4 / F5:6 D5:2 A#5:8 / G5:6 E5:2 C6:8 / C#6:4 A5:4 E5:4 A5:4 / C#5:8 r:8');

  // ------------------------------------------------ 冷戦
  add('cold_2', '新世界より 第4楽章（ドヴォルザーク）', 126, 'brass horn war long arp',
    'Em Em C Em Em Am B Em',
    'E4:8 F#4:4 G4:4 / G4:8 F#4:4 E4:4 / E5:4 D5:4 C5:4 A4:4 / B4:16 / E5:8 F#5:4 G5:4 / A5:6 G5:2 E5:8 / F#5:4 D#5:4 F#5:4 B4:4 / E5:16',
    'G D C G Am Em F# B',
    'B4:6 D5:2 G5:8 / A5:6 F#5:2 D5:8 / E5:4 G5:4 C6:6 B5:2 / B5:4 G5:4 D5:8 / C5:4 E5:4 A5:8 / G5:4 E5:4 B4:8 / C#5:4 F#5:4 A#5:8 / B5:12 r:4', 1);
  add('cold_3', '国境の霧', 100, 'horn flute drive long arp',
    'Am Am F F Dm Dm E E',
    'A4:16 / C5:8 E5:8 / F5:12 C5:4 / A4:16 / D5:8 F5:8 / A5:12 F5:4 / E5:8 G#5:8 / B4:16',
    'F G Am Am F G E E',
    'A5:8 C6:4 A5:4 / B5:8 G5:4 D5:4 / E5:12 C5:4 / A4:8 E5:8 / C5:4 F5:4 A5:8 / D5:4 G5:4 B5:8 / G#5:6 E5:2 B4:8 / G#4:8 r:8');
  add('cold_4', '月光 第3楽章（ベートーヴェン）', 144, 'pluck horn drive pulse arp AABA',
    'C#m C#m G# G# C#m F# G# C#m',
    'G#4:2 C#5:2 E5:2 G#4:2 C#5:2 E5:2 G#5:4 / C#5:2 E5:2 G#5:2 C#5:2 E5:2 G#5:2 C#6:4 / G#4:2 C5:2 D#5:2 G#4:2 C5:2 D#5:2 G#5:4 / C5:2 D#5:2 G#5:2 C5:2 D#5:2 G#5:2 C6:4 / C#5:2 E5:2 G#5:2 C#6:2 E6:8 / A#4:2 C#5:2 F#5:2 A#5:2 C#6:8 / C6:2 G#5:2 D#5:2 C5:2 D#5:2 G#5:2 C6:4 / C#6:8 G#5:4 C#5:4',
    'F#m C#m G# C#m A F#m G# G#',
    'A5:6 G#5:2 F#5:8 / G#5:6 F#5:2 E5:8 / D#5:4 F#5:4 G#5:4 C6:4 / C#6:8 G#5:8 / E5:4 A5:4 C#6:8 / C#5:4 F#5:4 A5:8 / G#5:4 C6:4 D#6:8 / C6:8 r:8', 1);
  add('cold_5', '潜入', 108, 'flute horn swing walk -',
    'Em Em Am Am C B Em Em',
    'r:4 E4:4 G4:2 B4:6 / A#4:2 B4:10 r:4 / r:4 A4:4 C5:2 E5:6 / D#5:2 E5:10 r:4 / E5:4 G5:4 E5:4 C5:4 / D#5:6 B4:2 F#4:8 / G4:4 B4:4 E5:8 / E4:12 r:4',
    'C D Bm Em C Am B B',
    'G5:12 E5:4 / F#5:12 D5:4 / D5:4 F#5:4 B5:8 / G5:8 E5:8 / C5:4 E5:4 G5:6 E5:2 / A5:8 E5:4 C5:4 / B4:4 D#5:4 F#5:4 B5:4 / D#5:8 r:8');
  add('cold_6', '赤の広場', 120, 'brass horn war march -',
    'Fm Fm C# D# Fm A#m C C',
    'F4:6 G#4:2 C5:8 / C5:4 C#5:4 C5:8 / C#5:6 G#4:2 F5:8 / D#5:6 A#4:2 G5:8 / G#5:4 F5:4 C5:4 F5:4 / C#5:6 F5:2 A#5:8 / G5:4 E5:4 C5:4 E5:4 / G5:12 r:4',
    'C# G# A#m Fm C# D# C C',
    'F5:8 G#5:4 C#6:4 / C6:8 G#5:4 D#5:4 / C#5:4 F5:4 A#5:8 / G#5:8 C5:8 / G#5:6 F5:2 C#6:8 / A#5:6 G5:2 D#6:8 / E5:4 G5:4 C6:4 E6:4 / C6:8 r:8');
  add('cold_7', '軽騎兵（スッペ）', 130, 'brass horn gallop march -',
    'A A E A A D E A',
    'E5:2 C#5:2 E5:2 C#5:2 E5:4 A5:4 / E5:2 C#5:2 E5:2 C#5:2 E5:4 C#5:4 / D5:2 B4:2 D5:2 B4:2 D5:4 G#5:4 / A5:4 E5:4 C#5:4 A4:4 / E5:2 C#5:2 E5:2 C#5:2 E5:4 A5:4 / F#5:4 A5:4 D5:4 F#5:4 / E5:2 F#5:2 G#5:4 B5:4 G#5:4 / A5:12 r:4',
    'D A E A D A B E',
    'F#5:6 G5:2 F#5:4 D5:4 / E5:6 F#5:2 E5:4 C#5:4 / B4:4 E5:4 G#5:4 B5:4 / A5:8 E5:8 / A5:6 F#5:2 D5:8 / C#6:6 A5:2 E5:8 / D#5:4 F#5:4 B5:4 D#6:4 / E6:8 r:8', 1);
  add('cold_8', '監視塔', 124, 'synth horn drive pulse arp',
    'Dm A# Dm C Dm Gm A A',
    'D5:6 A4:2 D5:8 / D5:4 F5:4 A#4:8 / A5:6 F5:2 D5:8 / E5:4 G5:4 C5:8 / F5:2 E5:2 D5:4 A4:8 / G5:6 D5:2 A#5:8 / A5:4 E5:4 C#5:4 E5:4 / C#5:12 r:4',
    'Gm Dm A# F Gm Dm A A',
    'A#5:8 G5:4 D5:4 / A5:8 F5:4 A4:4 / D5:4 F5:4 A#5:6 A5:2 / A5:4 F5:4 C5:8 / D5:2 D#5:2 D5:4 G5:8 / F5:2 G5:2 F5:4 D5:8 / C#5:4 E5:4 A5:4 C#6:4 / E5:8 r:8');

  // ------------------------------------------------ 現代
  add('modern_2', '交響曲第5番「運命」（ベートーヴェン）', 136, 'brass synth rock drive - AABA',
    'Cm G Cm Cm Cm G G Cm',
    'r:2 G4:2 G4:2 G4:2 D#4:8 / r:2 F4:2 F4:2 F4:2 D4:8 / r:2 G4:2 G4:2 G4:2 D#4:4 G#4:2 G#4:2 / G#4:2 G4:2 D#5:2 D#5:2 D#5:2 C5:6 / r:2 G4:2 G4:2 G4:2 D4:4 G#4:2 G#4:2 / G#4:2 G4:2 F5:2 F5:2 F5:2 D5:6 / r:2 G5:2 G5:2 F5:2 D5:8 / D#5:2 D#5:2 D#5:2 C5:2 C5:8',
    'D# A# Cm G G# D# G G',
    'r:2 A#4:2 A#4:2 A#4:2 D#5:8 / F5:8 A#4:8 / r:2 G5:2 G5:2 G5:2 D#5:8 / D5:8 G4:8 / C5:4 D#5:4 G#5:8 / G5:4 D#5:4 A#4:8 / B4:2 D5:2 G5:4 B5:4 D6:4 / G5:8 r:8', 1);
  add('modern_3', '無人機の群れ', 150, 'synth flute rock drive arp',
    'Em C G D Em C B B',
    'E5:2 E5:2 r:2 G5:2 r:2 E5:2 B4:4 / C5:2 C5:2 r:2 E5:2 r:2 G5:6 / D5:2 D5:2 r:2 G5:2 r:2 B5:6 / F#5:4 A5:4 D5:8 / G5:2 F#5:2 E5:4 B5:8 / C6:6 G5:2 E5:8 / D#5:2 F#5:2 B5:4 A5:4 F#5:4 / D#5:12 r:4',
    'Am Em C D Am Em F# B',
    'A5:8 C6:4 A5:4 / G5:8 E5:4 B4:4 / E5:4 G5:4 C6:8 / A5:4 F#5:4 D6:8 / E5:2 A5:2 C6:4 E6:8 / B5:6 G5:2 E5:8 / A#5:4 F#5:4 C#5:4 F#5:4 / D#5:4 F#5:4 B5:8');
  add('modern_4', 'トルコ行進曲（モーツァルト）', 128, 'pluck synth rock drive -',
    'Am Am Am C Am Am E Am',
    'B4:1 A4:1 G#4:1 A4:1 C5:4 D5:1 C5:1 B4:1 C5:1 E5:4 / F5:1 E5:1 D#5:1 E5:1 B5:1 A5:1 G#5:1 A5:1 B5:1 A5:1 G#5:1 A5:1 C6:4 / A5:2 C6:2 B5:2 A5:2 G5:2 A5:2 B5:2 A5:2 / G5:2 A5:2 B5:2 A5:2 G5:2 F#5:2 E5:4 / B4:1 A4:1 G#4:1 A4:1 C5:4 D5:1 C5:1 B4:1 C5:1 E5:4 / F5:1 E5:1 D#5:1 E5:1 B5:1 A5:1 G#5:1 A5:1 B5:1 A5:1 G#5:1 A5:1 C6:4 / B5:2 G#5:2 E5:2 G#5:2 B5:2 D6:2 C6:2 B5:2 / A5:12 r:4',
    'A E A E A D E A',
    'C#5:4 E5:4 A5:4 C#6:4 / B5:2 A5:2 G#5:2 F#5:2 E5:8 / C#6:2 B5:2 A5:4 C#6:2 B5:2 A5:4 / B5:2 A5:2 G#5:2 F#5:2 E5:8 / A5:4 A5:2 B5:2 C#6:4 A5:4 / F#5:4 A5:4 D6:8 / G#5:2 A5:2 B5:4 E5:4 G#5:4 / A5:12 r:4', 1);
  add('modern_5', '衛星の目', 132, 'synth horn drive pulse arp',
    'Am F C G Am F E E',
    'A4:4 E5:12 / F5:4 E5:4 C5:8 / G4:4 E5:12 / D5:4 B4:4 G4:8 / C5:4 A5:12 / A5:4 G5:4 F5:8 / E5:4 G#5:4 B5:8 / G#5:12 r:4',
    'Dm Am F C Dm Am G E',
    'F5:6 A5:2 D6:8 / C6:6 A5:2 E5:8 / F5:4 A5:4 C6:8 / G5:4 E5:4 C5:8 / D5:2 F5:2 A5:4 F5:4 D5:4 / E5:2 A5:2 C6:4 A5:4 E5:4 / D6:4 B5:4 G5:4 D5:4 / E5:4 G#5:4 B5:4 E6:4');
  add('modern_6', '四季「冬」（ヴィヴァルディ）', 120, 'synth horn rock drive - AABA',
    'Fm Fm C C Fm A#m C Fm',
    'F5:2 F5:2 F5:2 F5:2 G#5:2 G#5:2 G#5:2 G#5:2 / C6:2 C6:2 C6:2 C6:2 G#5:2 G#5:2 F5:2 F5:2 / E5:2 E5:2 E5:2 E5:2 G5:2 G5:2 G5:2 G5:2 / A#5:2 A#5:2 A#5:2 A#5:2 G5:2 G5:2 E5:2 E5:2 / F5:1 G5:1 G#5:1 A#5:1 C6:4 F5:1 G5:1 G#5:1 A#5:1 C6:4 / A#4:1 C5:1 C#5:1 D#5:1 F5:4 A#5:4 F5:4 / G5:2 E5:2 C5:2 E5:2 G5:2 A#5:2 G#5:2 G5:2 / F5:12 r:4',
    'G# D# C# G# A#m Fm C C',
    'C6:6 G#5:2 D#5:8 / A#5:6 G5:2 D#5:8 / G#5:4 F5:4 C#5:4 F5:4 / D#5:4 G#5:4 C6:8 / C#6:6 A#5:2 F5:8 / C6:6 G#5:2 F5:8 / E5:2 F5:2 G5:4 A#5:4 G5:4 / E5:8 r:8', 1);
  add('modern_7', '都市封鎖', 112, 'horn synth rock drive arp',
    'Bm Bm G A Bm Em F# F#',
    'B4:6 D5:2 F#5:8 / E5:2 F#5:2 D5:4 B4:8 / B4:4 D5:4 G5:8 / C#5:4 E5:4 A5:8 / B5:6 A5:2 F#5:8 / G5:6 F#5:2 E5:8 / F#5:4 A#5:4 C#6:8 / A#5:12 r:4',
    'G D A Bm G D F# F#',
    'D5:8 G5:4 B5:4 / A5:8 F#5:4 D5:4 / C#5:4 E5:4 A5:6 G5:2 / F#5:12 D5:4 / B5:4 G5:4 D5:4 G5:4 / A5:4 F#5:4 D5:4 F#5:4 / C#5:4 F#5:4 A#5:4 C#6:4 / F#5:8 r:8');
  add('modern_8', '電撃', 156, 'synth brass rock drive -',
    'Dm Dm F C Dm A# A A',
    'D5:3 D5:3 F5:2 E5:4 D5:4 / A5:3 A5:3 G5:2 F5:4 D5:4 / C5:3 F5:3 A5:2 C6:8 / G5:3 E5:3 C5:2 G5:8 / D5:3 F5:3 A5:2 D6:8 / A#5:3 F5:3 D5:2 A#5:8 / A5:3 E5:3 C#5:2 A5:4 C#6:4 / E5:12 r:4',
    'A# C Am Dm A# C A A',
    'F5:8 D5:4 F5:4 / G5:8 E5:4 G5:4 / A5:8 E5:4 C5:4 / F5:4 A5:4 D6:8 / D6:4 A#5:4 F5:8 / E6:4 C6:4 G5:8 / C#6:2 A5:2 E5:4 C#6:2 A5:2 E5:4 / A5:8 r:8');

  // ------------------------------------------------ 迎撃戦
  add('siege_2', '天国と地獄（オッフェンバック）', 150, 'brass synth gallop march -',
    'D D A D D G A D',
    'D5:8 E5:2 G5:2 F#5:2 E5:2 / A5:4 A5:4 A5:2 B5:2 F#5:2 G5:2 / E5:4 E5:4 E5:2 G5:2 F#5:2 E5:2 / D5:2 D6:2 C#6:2 B5:2 A5:2 G5:2 F#5:2 E5:2 / D5:8 E5:2 G5:2 F#5:2 E5:2 / A5:4 A5:4 A5:2 B5:2 F#5:2 G5:2 / E5:4 E5:4 E5:2 G5:2 F#5:2 E5:2 / D5:2 A5:2 E5:2 F#5:2 D5:8',
    'D A D A G D A D',
    'F#5:2 D5:2 F#5:2 A5:2 F#5:2 D5:2 F#5:4 / E5:2 C#5:2 E5:2 A5:2 E5:2 C#5:2 E5:4 / F#5:4 A5:4 D6:8 / C#6:4 A5:4 E5:8 / B5:2 G5:2 D5:2 G5:2 B5:8 / A5:2 F#5:2 D5:2 F#5:2 A5:8 / G5:4 E5:4 C#5:4 E5:4 / D5:12 r:4', 1);
  add('siege_3', '弾幕を張れ', 140, 'brass synth war pulse arp',
    'Em Em C D Em Em Am B',
    'E4:2 E4:2 B4:4 E5:8 / D5:2 E5:2 B4:4 G4:8 / E5:4 C5:4 G5:8 / F#5:4 D5:4 A5:8 / B5:6 G5:2 E5:8 / G5:2 F#5:2 E5:4 B4:8 / C5:4 E5:4 A5:4 C6:4 / B5:8 D#5:8',
    'C G D Em C Am B B',
    'G5:8 C6:4 G5:4 / B5:8 D5:8 / A5:6 F#5:2 D5:8 / E5:4 G5:4 B5:8 / E6:6 C6:2 G5:8 / C6:4 A5:4 E5:4 A5:4 / F#5:4 D#5:4 F#5:4 B5:4 / D#6:12 r:4');
  add('siege_4', '闘牛士（ビゼー）', 120, 'brass flute march march -',
    'A A D A A E E A',
    'A5:4 B5:2 A5:2 F#5:4 F#5:4 / F#5:3 E5:1 F#5:4 G5:4 F#5:4 / G5:8 E5:8 / A5:16 / A5:4 B5:2 A5:2 F#5:4 F#5:4 / E5:4 B4:4 E5:4 G#5:4 / B5:8 G#5:4 E5:4 / A5:12 r:4',
    'A E A E D A E A',
    'E5:4 A5:4 C#6:8 / B5:6 G#5:2 E5:8 / C#6:2 B5:2 A5:4 E5:4 C#5:4 / E5:4 G#5:4 B5:8 / A5:6 F#5:2 D5:8 / E5:6 C#5:2 A4:8 / G#4:4 B4:4 E5:4 D5:4 / C#5:4 E5:4 A5:8', 1);
  add('siege_5', '最後の一線', 130, 'brass horn war march -',
    'Cm Cm G# A# Cm Fm G G',
    'C5:6 G4:2 C5:4 D#5:4 / D5:2 C5:2 G4:4 D#5:8 / G#4:4 C5:4 D#5:6 G#5:2 / A#5:8 F5:4 D5:4 / G5:6 D#5:2 C6:8 / G#5:4 F5:4 C5:4 F5:4 / D5:4 G5:4 B5:8 / D6:12 r:4',
    'D# A# Fm Cm G# Fm G G',
    'G5:8 A#5:4 D#6:4 / D6:8 A#5:4 F5:4 / F5:4 G#5:4 C6:8 / G5:8 D#5:8 / C6:6 G#5:2 D#5:8 / G#5:6 F5:2 C5:8 / B4:2 D5:2 G5:4 B5:2 D6:2 G6:4 / D6:8 r:8');
  add('siege_6', 'ハンガリー舞曲 第5番（ブラームス）', 126, 'horn flute gallop march -',
    'F#m F#m Bm F#m C# F#m C# F#m',
    'C#5:8 F#5:8 / A5:8 F#5:8 / F5:4 F#5:4 G#5:4 F#5:4 / C#5:16 / C#5:4 F5:4 G#5:4 B5:4 / A5:4 F#5:4 C#5:8 / G#5:2 A5:2 G#5:4 F5:4 C#5:4 / F#5:12 r:4',
    'A E A E D A C# F#m',
    'E5:2 E5:2 A5:4 C#6:4 A5:4 / G#5:4 B5:4 E5:8 / A5:2 A5:2 C#6:4 E6:4 C#6:4 / B5:4 G#5:4 E5:8 / F#5:4 A5:4 D6:6 C#6:2 / C#6:4 A5:4 E5:8 / F5:4 G#5:4 C#6:4 F5:4 / F#5:12 r:4', 1);
  add('siege_7', '波状攻撃', 154, 'synth brass rock drive arp',
    'Am G F E Am G F E',
    'A4:2 C5:2 E5:4 A5:8 / G4:2 B4:2 D5:4 G5:8 / F4:2 A4:2 C5:4 F5:8 / E4:2 G#4:2 B4:4 E5:8 / A5:4 E5:4 C6:8 / B5:4 G5:4 D5:8 / A5:4 F5:4 C5:8 / G#5:12 r:4',
    'Dm Am Dm E F G E E',
    'D5:4 F5:4 A5:6 G5:2 / E5:8 A5:8 / F5:4 A5:4 D6:6 C6:2 / B5:8 G#5:8 / A5:8 C6:4 F5:4 / B5:8 D6:4 G5:4 / E5:2 G#5:2 B5:4 E6:8 / B5:8 r:8');
  add('siege_8', '補給を守れ', 118, 'horn flute military march -',
    'G C G D G C D G',
    'D5:6 B4:2 G5:8 / E5:6 C5:2 G5:8 / D5:4 G5:4 B5:6 A5:2 / A5:8 F#5:4 D5:4 / G5:4 B4:4 D5:8 / C5:4 E5:4 G5:4 C6:4 / A5:4 F#5:4 D5:4 F#5:4 / G5:12 r:4',
    'Em Bm C G Am Em D D',
    'G5:8 B5:4 G5:4 / F#5:8 D5:4 B4:4 / E5:4 G5:4 C6:8 / B5:4 G5:4 D5:8 / C5:4 E5:4 A5:6 G5:2 / G5:4 E5:4 B4:8 / F#5:4 A5:4 D6:4 A5:4 / F#5:8 r:8');

  // ------------------------------------------------ 親玉
  add('boss_2', 'トッカータ（バッハ）', 108, 'synth brass war long arp AABB',
    'Dm Dm Dm A Dm Gm A Dm',
    'A5:1 G5:1 A5:10 r:4 / G5:1 F5:1 E5:1 D5:1 C#5:6 D5:6 / A4:1 G4:1 A4:10 r:4 / E4:2 F4:2 C#4:4 E4:8 / D4:2 F4:2 A4:2 D5:2 F5:2 A5:2 D6:4 / A#5:2 A5:2 G5:2 F5:2 G5:2 A#5:2 D6:4 / C#6:2 A5:2 G5:2 E5:2 C#5:2 E5:2 A5:4 / D5:16',
    'Dm C A# A Gm Dm A A',
    'D5:2 A4:2 F5:2 A4:2 D5:2 A4:2 F5:2 A4:2 / C5:2 G4:2 E5:2 G4:2 C5:2 G4:2 E5:2 G4:2 / A#4:2 F4:2 D5:2 F4:2 A#4:2 F4:2 D5:2 F4:2 / A4:2 E4:2 C#5:2 E4:2 A4:2 C#5:2 E5:4 / G5:8 A#5:8 / F5:8 A5:8 / E5:4 C#5:4 A4:4 C#5:4 / E5:8 r:8', 1);
  add('boss_3', '鋼鉄の怪物', 96, 'brass horn war long - AABA',
    'Em F Em F Am F B B',
    'E4:8 B4:8 / C5:8 A4:4 F4:4 / E5:6 B4:2 G5:8 / F5:6 C5:2 A5:8 / A5:4 C6:4 E5:8 / F5:4 A5:4 C6:8 / B5:8 F#5:4 D#5:4 / B4:12 r:4',
    'C B Em Em Am F B B',
    'G5:8 C6:8 / F#5:8 B5:8 / E5:4 G5:4 B5:4 E6:4 / B5:12 G5:4 / C6:6 A5:2 E5:8 / A5:6 F5:2 C5:8 / D#5:4 F#5:4 B5:4 D#6:4 / F#5:8 r:8');
  add('boss_4', '1812年（チャイコフスキー）', 112, 'brass horn war march - AABA',
    'Cm Cm G Cm Fm Cm G Cm',
    'G4:4 C5:2 C5:2 C5:4 D5:4 / D#5:8 C5:8 / D5:4 G4:4 B4:4 D5:4 / C5:16 / C5:4 F5:2 F5:2 F5:4 G5:4 / G#5:4 G5:4 D#5:4 C5:4 / D5:4 G5:4 F5:4 D5:4 / C5:12 r:4',
    'G# D# Fm Cm G# Fm G G',
    'D#5:6 C5:2 G#5:8 / G5:6 D#5:2 A#4:8 / G#5:4 F5:4 C6:8 / G5:8 D#5:4 C5:4 / C6:6 G#5:2 D#5:8 / C5:4 F5:4 G#5:4 C6:4 / B5:4 G5:4 D5:4 G5:4 / B5:8 r:8', 1);
  add('boss_5', '地鳴り', 168, 'synth brass war pulse arp',
    'Fm F# Fm F# A#m Fm F# C',
    'F4:2 F4:2 r:2 F4:2 C5:8 / C#5:2 C#5:2 r:2 C#5:2 F#4:8 / G#5:6 F5:2 C5:8 / A#5:6 F#5:2 C#5:8 / C#6:4 A#5:4 F5:8 / C6:4 G#5:4 F5:8 / C#6:4 A#5:4 F#5:4 C#5:4 / E5:4 G5:4 C6:8',
    'C# C A#m Fm F# C# C C',
    'F5:4 G#5:4 C#6:8 / E5:4 G5:4 C6:8 / C#5:4 F5:4 A#5:8 / C6:12 G#5:4 / C#6:6 A#5:2 F#5:8 / G#5:6 F5:2 C#5:8 / C5:2 E5:2 G5:4 C6:2 E6:2 G6:4 / E6:8 r:8');
  add('boss_6', '怒りの日', 120, 'horn brass war long arp - ',
    'Dm Dm Gm Dm A# C A Dm',
    'F5:4 E5:4 F5:4 D5:4 / E5:4 C5:4 D5:8 / G5:4 F5:4 G5:4 D#5:4 / F5:4 E5:4 D5:8 / D5:4 F5:4 A#5:4 F5:4 / E5:4 G5:4 C6:4 G5:4 / C#6:4 A5:4 E5:4 C#5:4 / D5:16',
    'Gm Dm A Dm Gm A# A A',
    'A#5:8 G5:8 / A5:8 F5:8 / E5:4 A5:4 C#6:8 / D6:12 A5:4 / D6:4 A#5:4 G5:4 D5:4 / F5:4 A#5:4 D6:8 / C#6:8 E5:8 / A5:8 r:8');
  add('boss_7', 'キエフの大門（ムソルグスキー）', 88, 'brass horn slow long - AABA',
    'D# A# D# G# D# A# A# D#',
    'D#5:8 A#4:8 / F5:8 D5:8 / G5:4 F5:4 D#5:4 A#4:4 / C5:8 G#4:4 C5:4 / A#4:4 D#5:4 G5:8 / F5:4 A#5:4 D5:8 / F5:4 G5:4 G#5:4 F5:4 / D#5:16',
    'G# D# A# D# Cm G# A# D#',
    'C6:8 G#5:8 / A#5:8 G5:8 / F5:4 G5:4 G#5:4 A#5:4 / G5:16 / G5:4 D#5:4 C6:8 / D#6:8 C6:8 / D6:4 A#5:4 F5:4 D6:4 / D#6:12 r:4', 1);
  add('boss_8', '無限軌道の王', 144, 'brass synth war pulse -',
    'Am Am A# A# Am C A# E',
    'A4:3 A4:3 E5:2 A5:8 / G5:2 A5:2 E5:4 C5:8 / A#4:3 A#4:3 F5:2 A#5:8 / A5:2 A#5:2 F5:4 D5:8 / C6:6 A5:2 E5:8 / G5:4 C6:4 E6:8 / D6:4 A#5:4 F5:4 D5:4 / E5:8 G#5:8',
    'F G Am Am F D E E',
    'C6:8 A5:4 F5:4 / D6:8 B5:4 G5:4 / E6:12 C6:4 / A5:8 E5:8 / A5:4 F5:4 C6:8 / F#5:4 A5:4 D6:8 / B5:4 G#5:4 E5:4 B5:4 / G#5:8 r:8');

  // ------------------------------------------------ 史実
  add('history_2', '交響曲第7番 第2楽章（ベートーヴェン）', 72, 'horn flute slow long - AABA',
    'Am E Am E C G Am E',
    'E4:4 E4:2 E4:2 E4:4 E4:4 / E4:4 E4:2 E4:2 E4:4 E4:4 / E4:4 E4:2 E4:2 A4:4 A4:4 / G#4:4 G#4:2 G#4:2 G#4:4 G#4:4 / G4:4 G4:2 G4:2 C5:4 C5:4 / B4:4 B4:2 B4:2 D5:4 B4:4 / A4:4 C5:2 C5:2 E5:4 C5:4 / B4:8 G#4:8',
    'Am E Am E F C E Am',
    'A4:8 C5:4 E5:4 / E5:8 D5:4 B4:4 / C5:6 B4:2 A4:8 / B4:6 G#4:2 E4:8 / F5:8 C5:4 A4:4 / G4:4 C5:4 E5:8 / D5:4 B4:4 G#4:4 B4:4 / A4:12 r:4', 1);
  add('history_3', '戦場の記憶', 80, 'flute horn slow long -',
    'Dm A# F C Gm Dm A A',
    'A4:8 D5:4 F5:4 / F5:8 D5:8 / C5:8 F5:4 A5:4 / G5:12 E5:4 / D5:8 A#4:4 D5:4 / A4:4 D5:4 F5:8 / E5:8 C#5:4 E5:4 / C#5:12 r:4',
    'F C Dm A A# F A A',
    'A5:8 C6:4 A5:4 / G5:8 E5:4 C5:4 / F5:6 E5:2 D5:8 / C#5:4 E5:4 A5:8 / D6:8 A#5:4 F5:4 / C6:8 A5:4 F5:4 / E5:4 A5:4 C#6:4 A5:4 / E5:12 r:4');
  add('history_4', 'ワーグナー「巡礼の合唱」', 76, 'horn brass slow long - AABA',
    'E A E B E A B E',
    'B4:8 E5:6 F#5:2 / A5:8 E5:8 / G#5:6 E5:2 B4:4 C#5:4 / D#5:12 B4:4 / E5:8 G#5:6 A5:2 / C#6:8 A5:8 / F#5:4 D#5:4 F#5:4 A5:4 / E5:16',
    'C#m G#m A E F#m C#m B B',
    'E5:8 G#5:4 C#6:4 / B5:8 G#5:4 D#5:4 / C#5:4 E5:4 A5:8 / G#5:8 E5:8 / F#5:6 A5:2 C#6:8 / E6:6 C#6:2 G#5:8 / B5:4 F#5:4 D#5:4 F#5:4 / B5:12 r:4', 1);
  add('history_5', '鉄路の果て', 92, 'horn flute march long -',
    'Em C G B Em Am B Em',
    'E4:8 G4:4 B4:4 / C5:8 E5:8 / D5:6 B4:2 G4:8 / F#4:4 B4:4 D#5:8 / E5:4 G5:4 B5:6 A5:2 / A5:8 E5:4 C5:4 / B4:4 D#5:4 F#5:4 A5:4 / E5:12 r:4',
    'G D C G Am Em B B',
    'B4:4 D5:4 G5:8 / F#5:8 D5:4 A4:4 / E5:8 C5:4 G5:4 / D5:12 B4:4 / C5:4 E5:4 A5:6 G5:2 / G5:8 B4:8 / D#5:4 F#5:4 B5:8 / F#5:8 r:8');
  add('history_6', '嵐の前ぶれ', 84, 'brass horn slow long - AABA',
    'Fm Fm A#m C Fm C# C C',
    'C5:12 G#4:4 / F4:8 C5:4 F5:4 / C#5:6 A#4:2 F5:8 / E5:8 G5:4 C5:4 / G#5:6 G5:2 F5:8 / F5:4 G#5:4 C#6:8 / C6:8 G5:4 E5:4 / C5:12 r:4',
    'C# G# A#m Fm C# D# C C',
    'G#5:8 F5:4 C#5:4 / C6:8 G#5:4 D#5:4 / C#6:6 A#5:2 F5:8 / C6:6 G#5:2 F5:8 / F5:4 G#5:4 C#6:8 / G5:4 A#5:4 D#6:8 / E5:4 G5:4 C6:4 E6:4 / G5:8 r:8');
  add('history_7', '威風堂々（エルガー）', 92, 'brass horn march march - AABA',
    'D D G A D G A D',
    'D5:6 C#5:2 D5:4 E5:4 / B4:8 A4:8 / G4:6 F#4:2 G4:4 A4:4 / E4:16 / F#4:6 F4:2 F#4:4 G4:4 / A4:4 D5:4 G5:8 / F#5:8 E5:8 / D5:16',
    'D A Bm F# G D A D',
    'F#5:6 A5:2 D6:8 / C#6:8 A5:4 E5:4 / D5:4 F#5:4 B5:8 / A#5:8 C#5:8 / B5:6 A5:2 G5:4 D5:4 / A5:6 F#5:2 D5:8 / E5:4 A5:4 C#6:4 E5:4 / D5:12 r:4', 1);
  add('history_8', '冬の行軍', 70, 'horn flute slow long -',
    'Cm G# D# A# Cm Fm G G',
    'G4:12 C5:4 / C5:8 G#4:8 / A#4:8 D#5:4 G5:4 / F5:12 D5:4 / D#5:8 G5:4 C6:4 / C6:8 G#5:4 F5:4 / D5:8 B4:4 D5:4 / G4:12 r:4',
    'D# A# Cm Gm G# Fm G G',
    'A#5:8 G5:8 / F5:4 A#5:4 D5:8 / D#5:6 D5:2 C5:8 / D5:4 G5:4 A#5:8 / C6:8 D#5:8 / G#5:6 F5:2 C5:8 / B4:4 D5:4 G5:4 B5:4 / D5:12 r:4');
})();
