// BGM の曲（このゲーム用のオリジナル）。鳴らし方は js/music.js
//  音は「名前:長さ」。長さは16分音符の数で、1小節は16。r は休み。和音は小節に1つ
//  form の順に並べて1周。A・B は8小節ずつ
window.TK = window.TK || {};
TK.SONGS = {
  menu: { title: 'メインテーマ「鋼の行進」', bpm: 104, form: ['A', 'A', 'B', 'A'], lead: 'brass', lead2: 'horn', drums: 'march', bass: 'march',
    A: { ch: 'Dm Bb F C Dm Gm Bb A', mel: [
      'D4:6 F4:2 A4:8', 'A#4:6 A4:2 F4:8', 'A4:4 C5:4 F5:6 E5:2', 'E5:4 C5:4 G4:8',
      'A4:6 D5:2 F5:8', 'G5:6 F5:2 D5:8', 'D5:4 A#4:4 F5:4 D5:4', 'E5:8 C#5:4 A4:4'] },
    B: { ch: 'F C Gm Dm Bb F Gm A', mel: [
      'C5:8 A4:4 C5:4', 'E5:6 D5:2 C5:8', 'D5:4 A#4:4 G4:4 A#4:4', 'A4:12 D5:4',
      'F5:8 D5:4 F5:4', 'A5:6 G5:2 F5:8', 'G5:4 F5:4 D5:4 A#4:4', 'C#5:4 E5:4 A5:8'] } },
  base: { title: '作戦室', bpm: 78, form: ['A', 'B', 'A', 'B'], lead: 'flute', lead2: 'horn', drums: 'brush', bass: 'long',
    A: { ch: 'Am F C G Am Dm F E', mel: [
      'E5:8 C5:4 A4:4', 'A4:6 C5:2 F5:8', 'E5:8 G4:4 C5:4', 'D5:12 B4:4',
      'C5:6 B4:2 A4:8', 'F5:4 E5:4 D5:8', 'C5:4 A4:4 F4:4 A4:4', 'B4:12 r:4'] },
    B: { ch: 'F G Em Am Dm G C E', mel: [
      'A4:4 C5:4 F5:6 E5:2', 'D5:8 B4:8', 'G4:4 B4:4 E5:6 D5:2', 'C5:12 A4:4',
      'D5:6 F5:2 A5:8', 'G5:6 D5:2 B4:8', 'E5:8 C5:4 G4:4', 'G#4:4 B4:4 E5:8'] } },
  shop: { title: '車庫と工具', bpm: 112, form: ['A', 'A', 'B', 'A'], lead: 'pluck', lead2: 'flute', drums: 'swing', bass: 'walk',
    A: { ch: 'G Em C D G Em Am D', mel: [
      'B4:2 D5:2 r:2 G5:2 r:2 D5:2 B4:4', 'G4:2 B4:2 r:2 E5:2 r:2 B4:2 G4:4', 'E5:3 D5:1 C5:4 G4:4 C5:4', 'D5:2 F#5:2 A5:4 F#5:4 D5:4',
      'G5:2 r:2 D5:2 r:2 B4:2 D5:2 G5:4', 'E5:3 F#5:1 G5:4 E5:4 B4:4', 'C5:2 E5:2 A5:4 G5:2 E5:2 C5:4', 'D5:4 E5:2 F#5:2 A5:4 r:4'] },
    B: { ch: 'C D Bm Em C D G D', mel: [
      'E5:6 G5:2 E5:4 C5:4', 'F#5:6 A5:2 F#5:4 D5:4', 'D5:4 F#5:4 B5:6 A5:2', 'G5:8 E5:4 B4:4',
      'C5:4 E5:4 G5:4 E5:4', 'D5:4 F#5:4 A5:4 F#5:4', 'G5:4 B5:4 D5:4 G5:4', 'A5:8 F#5:4 D5:4'] } },
  ww2: { title: '泥の戦線（第二次大戦）', bpm: 126, form: ['A', 'A', 'B', 'A'], lead: 'brass', lead2: 'horn', drums: 'military', bass: 'march',
    A: { ch: 'Em Em C D Em G Am B', mel: [
      'E4:3 G4:3 B4:6 B4:4', 'B4:2 C5:2 B4:4 G4:8', 'C5:6 G4:2 E5:8', 'D5:6 A4:2 F#5:8',
      'E5:3 B4:3 G5:6 F#5:4', 'G5:4 F#5:4 D5:8', 'E5:4 C5:4 A4:4 C5:4', 'D#5:8 B4:4 F#5:4'] },
    B: { ch: 'G D Em C G D Am B', mel: [
      'G4:4 B4:4 D5:8', 'F#5:6 E5:2 D5:8', 'E5:4 G5:4 B5:6 A5:2', 'G5:8 E5:4 C5:4',
      'D5:6 G5:2 B5:8', 'A5:6 F#5:2 D5:8', 'C5:4 E5:4 A5:6 G5:2', 'F#5:4 D#5:4 B4:8'] } },
  cold: { title: '鉄のカーテン（冷戦）', bpm: 118, form: ['A', 'A', 'B', 'A'], lead: 'horn', lead2: 'brass', drums: 'drive', bass: 'pulse', arp: true,
    A: { ch: 'Cm Cm G# Fm Cm D# Fm G', mel: [
      'C5:12 D#5:4', 'D5:4 C5:4 G4:8', 'G#4:4 C5:4 D#5:8', 'F5:8 C5:4 G#4:4',
      'G5:12 F5:4', 'D#5:6 G5:2 A#5:8', 'G#5:4 G5:4 F5:4 C5:4', 'D5:8 B4:4 G4:4'] },
    B: { ch: 'G# A# Gm Cm Fm A# D# G', mel: [
      'D#5:8 C5:4 D#5:4', 'F5:8 D5:4 F5:4', 'G5:6 D5:2 A#4:8', 'C5:4 D#5:4 G5:8',
      'G#5:6 G5:2 F5:8', 'A#5:6 F5:2 D5:8', 'G5:8 A#5:4 D#5:4', 'D5:4 G5:4 B4:8'] } },
  modern: { title: '電子の照準（現代）', bpm: 138, form: ['A', 'A', 'B', 'A'], lead: 'synth', lead2: 'brass', drums: 'rock', bass: 'drive', arp: true,
    A: { ch: 'F#m F#m D E F#m A Bm C#', mel: [
      'F#4:2 r:1 F#4:1 A4:4 C#5:8', 'C#5:2 B4:2 A4:4 F#4:8', 'A4:4 D5:4 F#5:6 E5:2', 'E5:4 B4:4 G#4:8',
      'F#5:6 C#5:2 A5:8', 'E5:6 A5:2 C#5:8', 'D5:4 F#5:4 B5:6 A5:2', 'G#5:8 F5:4 C#5:4'] },
    B: { ch: 'D E C#m F#m D E F#m F#m', mel: [
      'F#5:8 D5:4 F#5:4', 'G#5:8 E5:4 G#5:4', 'E5:6 C#5:2 G#5:8', 'A5:12 F#5:4',
      'A5:4 F#5:4 D5:4 F#5:4', 'B5:4 G#5:4 E5:4 G#5:4', 'C#6:8 A5:4 F#5:4', 'F#5:12 r:4'] } },
  siege: { title: '防衛線（迎撃戦）', bpm: 144, form: ['A', 'A', 'B', 'A'], lead: 'brass', lead2: 'synth', drums: 'gallop', bass: 'drive',
    A: { ch: 'Am Am F G Am C Dm E', mel: [
      'A4:2 A4:2 C5:4 E5:4 A4:4', 'E5:2 D5:2 C5:4 A4:8', 'F5:4 C5:4 A5:6 F5:2', 'G5:4 D5:4 B4:8',
      'A5:6 E5:2 C5:4 E5:4', 'G5:6 E5:2 C5:8', 'F5:4 A5:4 D5:4 F5:4', 'E5:8 G#5:4 B5:4'] },
    B: { ch: 'Dm Am E Am F C Dm E', mel: [
      'D5:4 F5:4 A5:8', 'C5:4 E5:4 A5:8', 'B4:4 E5:4 G#5:6 F5:2', 'E5:12 A4:4',
      'A4:4 C5:4 F5:4 A5:4', 'G4:4 C5:4 E5:4 G5:4', 'F5:2 E5:2 D5:4 A5:8', 'G#5:12 r:4'] } },
  boss: { title: '巨影', bpm: 152, form: ['A', 'A', 'B', 'B'], lead: 'brass', lead2: 'horn', drums: 'war', bass: 'pulse', arp: true,
    A: { ch: 'Cm C# Cm C# Fm Cm C# G', mel: [
      'C4:8 G4:8', 'G#4:8 F4:4 C#4:4', 'C5:6 G4:2 D#5:8', 'C#5:6 G#4:2 F5:8',
      'F5:4 G#5:4 C5:8', 'G5:8 D#5:4 C5:4', 'G#5:4 F5:4 C#5:4 F5:4', 'D5:8 G5:8'] },
    B: { ch: 'G# G Cm Cm Fm C# G G', mel: [
      'D#5:8 G#5:8', 'D5:8 G5:8', 'C5:4 D#5:4 G5:4 C6:4', 'G5:12 D#5:4',
      'G#5:6 F5:2 C5:8', 'F5:6 G#5:2 C#5:8', 'B4:4 D5:4 G5:4 B5:4', 'D5:8 r:8'] } },
  history: { title: '戦史（史実モード）', bpm: 88, form: ['A', 'A', 'B', 'A'], lead: 'horn', lead2: 'brass', drums: 'slow', bass: 'long',
    A: { ch: 'Gm D# A# F Gm Cm D# D', mel: [
      'G4:8 A#4:4 D5:4', 'D#5:12 A#4:4', 'D5:8 F5:4 A#4:4', 'C5:12 A4:4',
      'A#4:6 D5:2 G5:8', 'G5:8 D#5:4 C5:4', 'A#4:8 G5:4 D#5:4', 'D5:12 r:4'] },
    B: { ch: 'D# F Dm Gm Cm F A# D', mel: [
      'G5:8 D#5:4 G5:4', 'A5:8 F5:4 C5:4', 'F5:6 D5:2 A4:8', 'A#4:4 D5:4 G5:8',
      'D#5:6 G5:2 C5:8', 'F5:6 A5:2 C5:8', 'A#5:8 F5:4 D5:4', 'F#5:8 A5:4 D5:4'] } },
  win: { title: '勝利', bpm: 120, loop: false, form: ['A'], lead: 'brass', drums: 'march', bass: 'march',
    A: { ch: 'C F G C', mel: ['G4:2 C5:2 E5:2 G5:6 E5:4', 'F5:4 A5:4 C6:8', 'B5:4 G5:4 D5:4 B5:4', 'C6:16'] } },
  lose: { title: '敗北', bpm: 66, loop: false, form: ['A'], lead: 'horn', drums: 'none', bass: 'long',
    A: { ch: 'Am Dm E Am', mel: ['E5:8 C5:8', 'D5:8 A4:8', 'B4:12 G#4:4', 'A4:16'] } }
};
