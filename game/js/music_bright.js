// 明るくて長い戦闘曲（迎撃戦・8対8・サンドボックス）と、そのメニュー曲 lounge。書き方は js/music_songs.js と同じで、A〜D の4部を回して1周を長くする
//  mel2 は副旋律。intro（最初の1回だけ）と arr（節ごとの編成）の意味は js/music.js
window.TK = window.TK || {};
(function () {
  const lines = m => m.split('/').map(x => x.trim());
  const part = (ch, mel) => ({ ch, mel: lines(mel) });
  // 戦闘曲の編成（form の12節ぶん）。薄い節を挟んで、最後の D がいちばん厚い
  const battle = (lead2, drums) => [
    { fill: 'pick', crash: 1 },
    { cnt: 1, mid: 1, fill: 'snare' },
    { lead: lead2, cnt: 1, arp: 1, crash: 1, fill: 'tom' },
    { oct: 1, arp: 1, fill: 'snare' },
    { lead: lead2, drums: 'half', bass: 'long', arp: 1 },
    { cnt: 1, drums: 'half', fill: 'tom' },
    { drums: 'sunny', cnt: 1, mid: 1, crash: 1, fill: 'snare' },
    { oct: 1, arp: 1, crash: 1, drums, fill: 'tom' },
    { lead: lead2, cnt: 1, drums: 'half', fill: 'pick' },
    { oct: 1, cnt: 1, mid: 1, crash: 1, fill: 'snare' },
    { cnt: 1, arp: 1, fill: 'tom' },
    { oct: 1, cnt: 1, glk: 1, drums: 'sunny', mid: 1, crash: 1, fill: 'tom' }
  ];
  const add = (key, title, bpm, lead, lead2, drums, bass, A, B, C, D) => {
    const x = EXTRA[key], parts = [A, B, C, D];
    parts.forEach((p, i) => { p.mel2 = lines(x.cnt[i]); });
    TK.SONGS[key] = { title, bpm, lead, lead2, drums, bass, cnt: 'strings', form: 'AABACCDBAACD'.split(''), A, B, C, D,
      I: part(x.ch, x.intro), intro: { key: 'I', drums: 'half', fill: 'tom', crash: 1 }, arr: battle(lead2, drums) };
  };
  // 曲ごとの前奏（2小節）と副旋律（A〜D）
  const EXTRA = {
    bright: { ch: 'C G', intro: 'G4:2 G4:2 G4:2 r:2 C5:4 E5:4 / D5:2 D5:2 D5:2 r:2 G5:8', cnt: [
      'E4:8 G4:8 / B3:8 D4:8 / C4:8 E4:8 / A4:4 C5:4 A4:8 / G4:8 E4:4 G4:4 / D4:8 B4:8 / C5:8 A4:8 / B4:4 r:2 D4:2 G4:2 B4:2 D5:4',
      'A4:12 C5:4 / B4:12 D5:4 / G4:8 B4:8 / A4:6 B4:2 C5:8 / C5:8 A4:8 / D5:8 B4:8 / E5:8 C5:8 / r:4 G4:2 C5:2 E5:2 G5:2 C5:4',
      'C4:4 E4:4 A4:4 E4:4 / A4:4 F4:4 A4:4 C5:4 / G4:8 C5:8 / G4:4 B4:4 G4:4 D5:4 / A4:8 E4:8 / C5:8 A4:8 / D5:8 B4:8 / B4:8 D4:2 G4:2 B4:2 D5:2',
      'A4:8 F4:8 / G4:8 E4:8 / C5:8 A4:8 / C5:6 B4:2 C5:8 / F4:4 A4:4 D5:8 / G4:4 B4:4 E5:8 / C5:8 F5:8 / G5:4 D5:4 B4:4 D5:4'] },
    bright_2: { ch: 'G D', intro: 'D5:2 D5:2 G5:4 B5:8 / A5:2 A5:2 F#5:4 D5:8', cnt: [
      'B4:8 D5:8 / D5:8 A4:4 B4:2 C#5:2 / E4:8 G4:8 / C5:8 G4:8 / G4:8 D5:8 / F#4:8 D5:8 / C5:8 E5:8 / D5:4 r:2 A4:2 D5:2 F#5:2 A4:4',
      'G4:4 C5:4 E5:8 / A4:4 D5:4 F#5:8 / B4:8 D5:8 / B4:8 G4:4 B4:4 / E5:8 C5:8 / D5:8 A4:8 / B4:8 D5:8 / r:4 D4:2 G4:2 B4:2 D5:2 B4:4',
      'G4:4 B4:4 G4:8 / E4:4 G4:4 C5:8 / B4:8 D5:8 / F#4:8 A4:8 / B4:8 G4:8 / C5:8 E5:8 / F#5:8 D5:8 / A4:8 A4:2 B4:2 C#5:2 D5:2',
      'C5:8 E5:8 / B4:8 D5:8 / C5:8 E5:8 / G4:8 B4:8 / C5:8 A4:8 / D5:8 B4:8 / E5:8 C5:8 / F#5:8 D5:4 F#4:4'] },
    bright_3: { ch: 'D A', intro: 'D5:1 D5:1 D5:2 D5:4 F#5:4 A5:4 / E5:1 E5:1 E5:2 E5:4 A5:8', cnt: [
      'F#4:8 A4:8 / E4:8 A4:8 / D4:8 F#4:8 / B4:8 G4:8 / D5:8 A4:8 / C#5:8 E5:8 / D5:8 B4:8 / E5:4 C#5:4 A4:2 B4:2 C#5:4',
      'B4:4 D5:4 B4:8 / C#5:4 E5:4 C#5:8 / A4:8 C#5:8 / F#4:8 B4:8 / D5:8 B4:8 / E5:8 C#5:8 / F#5:8 D5:8 / r:4 A4:2 D5:2 F#5:2 A5:2 F#5:4',
      'D5:4 C#5:4 B4:8 / B4:8 G4:8 / A4:8 F#4:8 / C#5:8 A4:8 / B4:8 D5:8 / D5:8 G5:8 / E5:8 C#5:8 / C#5:8 A4:2 B4:2 C#5:2 E5:2',
      'G4:8 B4:8 / F#4:8 A4:8 / B4:8 G4:8 / D5:8 A4:8 / G4:8 B4:8 / A4:8 C#5:8 / B4:8 D5:8 / C#5:8 A4:4 E4:4'] }
  };
  add('bright', '青空の行軍', 138, 'brass', 'flute', 'gallop', 'march',
    part('C G Am F C G F G', 'G4:2 C5:2 E5:4 G5:4 E5:4 / D5:4 G5:4 B4:4 D5:4 / C5:2 E5:2 A5:6 G5:2 E5:4 / F5:4 A5:4 G5:4 F5:4 / E5:4 G5:4 C6:8 / B5:4 G5:4 D5:4 G5:4 / A5:2 G5:2 F5:4 E5:4 D5:4 / G5:12 r:4'),
    part('F G Em Am F G C C', 'A5:6 F5:2 C5:4 F5:4 / B5:6 G5:2 D5:4 G5:4 / G5:4 E5:4 B4:4 E5:4 / C5:4 E5:4 A5:8 / F5:4 A5:4 C6:4 A5:4 / G5:4 B5:4 D6:4 B5:4 / C6:4 G5:4 E5:4 G5:4 / C6:12 r:4'),
    part('Am F C G Am F G G', 'E5:8 A5:8 / F5:8 C5:8 / E5:4 G5:4 E5:4 C5:4 / D5:8 B4:8 / C5:4 E5:4 A5:8 / A5:4 F5:4 C6:8 / B5:8 A5:8 / G5:12 r:4'),
    part('F C F C Dm Em F G', 'C5:2 F5:2 A5:4 C5:2 F5:2 A5:4 / E5:2 G5:2 C6:4 E5:2 G5:2 C6:4 / A5:4 F5:4 A5:4 C6:4 / G5:8 E5:8 / D5:4 F5:4 A5:8 / E5:4 G5:4 B5:8 / F5:4 A5:4 C6:8 / D6:8 B5:4 G5:4'));
  add('bright_2', '陽だまりの機甲隊', 128, 'horn', 'brass', 'march', 'march',
    part('G D Em C G D C D', 'D5:4 G5:6 A5:2 B5:4 / A5:4 F#5:4 D5:8 / G5:4 B5:4 E5:6 F#5:2 / G5:4 E5:4 C5:8 / B4:4 D5:4 G5:4 B5:4 / A5:6 B5:2 A5:4 F#5:4 / E5:4 G5:4 C6:4 G5:4 / A5:12 r:4'),
    part('C D Bm Em C D G G', 'E5:6 G5:2 C6:8 / F#5:6 A5:2 D6:8 / D5:4 F#5:4 B5:8 / E5:4 G5:4 B5:8 / C6:4 B5:4 A5:4 G5:4 / F#5:4 A5:4 D5:4 F#5:4 / G5:4 B5:4 D6:4 B5:4 / G5:12 r:4'),
    part('Em C G D Em C D D', 'B4:8 E5:8 / C5:8 G5:8 / D5:4 G5:4 B5:8 / A5:8 F#5:8 / G5:4 F#5:4 E5:8 / E5:4 G5:4 C6:8 / A5:8 F#5:8 / D5:12 r:4'),
    part('C G C G Am Bm C D', 'E5:2 E5:2 G5:4 E5:2 C5:2 G5:4 / D5:2 D5:2 G5:4 D5:2 B4:2 G5:4 / G5:4 E5:4 C6:8 / B5:4 G5:4 D5:8 / A5:4 C6:4 E5:8 / B5:4 D6:4 F#5:8 / C6:4 G5:4 E5:4 G5:4 / D6:8 A5:4 D5:4'));
  add('bright_3', '突撃ラッパは高らかに', 148, 'brass', 'synth', 'rock', 'drive',
    part('D A Bm G D A G A', 'D5:2 F#5:2 A5:4 D6:4 A5:4 / C#5:2 E5:2 A5:4 E5:4 C#5:4 / B4:2 D5:2 F#5:4 B5:4 F#5:4 / G5:4 B5:4 D6:4 B5:4 / A5:6 F#5:2 D5:4 F#5:4 / E5:4 A5:4 C#6:8 / B5:4 G5:4 D5:4 G5:4 / A5:8 C#6:4 E5:4'),
    part('G A F#m Bm G A D D', 'D6:6 B5:2 G5:8 / C#6:6 A5:2 E5:8 / A5:4 F#5:4 C#5:4 F#5:4 / B4:4 D5:4 F#5:8 / G5:4 B5:4 D6:4 G5:4 / A5:4 C#6:4 E5:4 A5:4 / D6:4 A5:4 F#5:4 A5:4 / D6:12 r:4'),
    part('Bm G D A Bm G A A', 'F#5:8 B5:8 / G5:8 D5:8 / F#5:4 A5:4 F#5:4 D5:4 / E5:8 C#5:8 / D5:4 F#5:4 B5:8 / B5:4 G5:4 D6:8 / C#6:8 B5:8 / A5:12 r:4'),
    part('G D G D Em F#m G A', 'B4:2 D5:2 G5:4 B4:2 D5:2 G5:4 / A4:2 D5:2 F#5:4 A4:2 D5:2 F#5:4 / G5:4 D5:4 B5:8 / A5:4 F#5:4 D5:8 / E5:4 G5:4 B5:8 / F#5:4 A5:4 C#6:8 / G5:4 B5:4 D6:8 / E6:8 C#6:4 A5:4'));

  // ------------------------------------------------ メニュー（迎撃戦・8対8・サンドボックス）
  const both = (ch, mel, mel2) => ({ ch, mel: lines(mel), mel2: lines(mel2) });
  TK.SONGS.lounge = { title: 'ひなたの格納庫', bpm: 108, swing: 0.3, level: 0.9, lead: 'mallet', drums: 'stroll', bass: 'bounce', cnt: 'horn', cntVol: 0.5,
    form: 'AABACCBA'.split(''),
    intro: { key: 'I', drums: 'light', comp: 1, fill: 'pick' },
    arr: [
      { comp: 1 },
      { comp: 1, cnt: 1, fill: 'pick' },
      { lead: 'flute', cnt: 1, drums: 'bossa', crash: 1, fill: 'snare' },
      { comp: 1, glk: 1, bass: 'stroll', mid: 1, fill: 'tom' },
      { lead: 'epiano', drums: 'light', bass: 'long' },
      { lead: 'epiano', cnt: 1, drums: 'bossa', arp: 1, fill: 'tom' },
      { lead: 'flute', cnt: 1, drums: 'sunny', bass: 'stroll', arp: 1, crash: 1, fill: 'snare' },
      { comp: 1, cnt: 1, glk: 1, drums: 'sunny', mid: 1, crash: 1, fill: 'tom' }
    ],
    I: part('C Am F G', 'r:16 / r:16 / r:8 C5:2 E5:2 F5:4 / G5:6 r:6 G4:2 B4:2'),
    A: both('C Am Dm G C Am F G',
      'E5:2 G5:2 r:2 E5:2 C5:4 D5:2 E5:2 / A4:6 C5:2 E5:4 r:4 / F5:2 E5:2 D5:4 A4:4 D5:4 / D5:6 B4:2 G4:4 r:4 / E5:2 G5:2 r:2 C6:2 B5:2 A5:2 G5:4 / A5:6 G5:2 E5:4 C5:4 / F5:4 A5:2 G5:2 F5:4 E5:2 D5:2 / D5:8 r:4 G4:2 B4:2',
      'G4:8 G4:4 A4:4 / C4:8 E4:2 G4:2 A4:4 / A4:8 F4:8 / B4:6 G4:2 r:2 D4:2 E4:2 G4:2 / G4:8 E4:8 / C5:8 A4:8 / A4:8 C5:8 / B4:4 A4:2 B4:2 D5:4 r:4'),
    B: both('F G Em Am Dm G C C',
      'A5:8 C6:4 A5:4 / B5:6 A5:2 G5:4 D5:4 / G5:8 B5:4 G5:4 / A5:6 G5:2 E5:8 / F5:4 A5:4 D6:6 C6:2 / B5:4 G5:4 D5:4 F5:4 / E5:12 G5:4 / C6:8 r:8',
      'F4:4 A4:4 C5:8 / D5:8 B4:8 / B4:4 E5:4 B4:8 / C5:8 A4:4 B4:4 / D5:8 F5:8 / D5:8 B4:8 / G4:4 C5:4 B4:4 C5:4 / E5:4 r:2 G4:2 C5:2 E5:2 G5:4'),
    C: both('Am Em F C Dm Em F G',
      'E5:3 E5:3 C5:2 A4:4 C5:4 / G5:3 G5:3 E5:2 B4:4 E5:4 / A5:3 A5:3 F5:2 C5:4 F5:4 / G5:8 E5:4 C5:4 / F5:3 F5:3 D5:2 A4:4 D5:4 / G5:3 G5:3 E5:2 B4:4 G5:4 / A5:4 C6:4 A5:4 F5:4 / G5:4 D5:4 B4:2 D5:2 G5:2 B5:2',
      'C4:8 E4:8 / B3:8 G4:8 / A4:8 F4:8 / E4:4 G4:4 C5:8 / D4:8 F4:8 / E4:8 G4:8 / C5:8 A4:8 / B4:8 D5:8') };
})();
