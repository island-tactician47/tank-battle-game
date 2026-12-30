// 明るくて長い戦闘曲（迎撃戦・8対8・サンドボックス）。書き方は js/music_songs.js と同じで、A〜D の4部を回して1周を長くする
window.TK = window.TK || {};
(function () {
  const part = (ch, mel) => ({ ch, mel: mel.split('/').map(x => x.trim()) });
  const add = (key, title, bpm, lead, lead2, drums, bass, A, B, C, D) => { TK.SONGS[key] = { title, bpm, lead, lead2, drums, bass, arp: true, form: 'AABACCDBAACD'.split(''), A, B, C, D }; };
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
})();
