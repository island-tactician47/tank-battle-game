// BGM を鳴らす係。音声ファイルは使わず、その場で音を作る（曲は js/music_songs.js）
//  TK.audio の中から mix(ctx, 出力先) で作る。1歩 = 16分音符、1小節 = 16歩
window.TK = window.TK || {};
TK.music = (function () {
  const NAMES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);                 // n は MIDI の音の番号（69 = ラ）
  const midi = s => 12 * (+s.slice(-1) + 1) + NAMES[s[0]] + (s[1] === '#' ? 1 : 0);
  const chord = s => ({ root: 36 + NAMES[s[0]] + (s[1] === '#' ? 1 : 0), third: s.endsWith('m') ? 3 : 4 });

  // 打楽器: 1小節ぶんの16文字。x = 鳴らす、o = 弱く。k 大太鼓、s 小太鼓、h シンバル（刻み）、t ティンパニ
  const DRUMS = {
    none: {},
    march:    { k: 'x.......x.......', s: '....x.....oox...' },
    military: { k: 'x.......x.....o.', s: 'x.oox.ooxxoox.oo' },
    brush:    { s: '....o.......o...', h: 'o...o...o...o...' },
    swing:    { k: 'x.......x.......', s: '....x.......x...', h: 'o..oo..oo..oo..o' },
    drive:    { k: 'x.....x.x.......', s: '....x.......x...', h: 'x.o.x.o.x.o.x.o.' },
    rock:     { k: 'x..x..x.x.x...x.', s: '....x.......x..o', h: 'xoxoxoxoxoxoxoxo' },
    gallop:   { k: 'x...x...x...x...', s: '....x..o....x.oo', h: 'x.ooxxoox.ooxxoo' },
    war:      { k: 'x.x...x.x.x...x.', s: '....x.......x.xx', t: 'x.....x.....x...', h: 'x...x...x...x...' },
    slow:     { k: 'x...............', s: '........x.....oo', t: 'x.........o.....' }
  };
  // 低音: [始まる歩, 根音からの高さ, 長さ]
  const BASS = {
    long:  [[0, 0, 16]],
    march: [[0, 0, 4], [4, 7, 4], [8, 0, 4], [12, 7, 4]],
    walk:  [[0, 0, 4], [4, 4, 4], [8, 7, 4], [12, 9, 4]],
    pulse: [0, 2, 4, 6, 8, 10, 12, 14].map(s => [s, 0, 2]),
    drive: [[0, 0, 2], [2, 0, 2], [4, 12, 2], [6, 0, 2], [8, 0, 2], [10, 0, 2], [12, 7, 2], [14, 12, 2]]
  };
  // 楽器: 波の形（det はずらして重ねる幅）、明るさ（cut → peak に開く）、立ち上がり、音量
  const VOICE = {
    brass: { wave: 'sawtooth', det: [-8, 8], cut: 900, peak: 2600, attack: 0.04, vol: 0.05 },
    horn:  { wave: 'sawtooth', det: [-4, 4], cut: 600, peak: 1100, attack: 0.09, vol: 0.075 },
    flute: { wave: 'triangle', det: [0], cut: 3000, peak: 3000, attack: 0.08, vol: 0.14, vib: 5.5 },
    synth: { wave: 'square', det: [-10, 10], cut: 1200, peak: 3200, attack: 0.01, vol: 0.03 },
    pluck: { wave: 'triangle', det: [0, 1200], cut: 4000, peak: 4000, attack: 0.005, vol: 0.085, short: true },
    pad:   { wave: 'sawtooth', det: [-9, 9], cut: 500, peak: 800, attack: 0.3, vol: 0.016 }
  };

  // 曲を歩ごとの並びにする。form の何番目かで厚みを変える（1回目は薄く、B は旋律の楽器を変え、最後は全部）
  function score(song) {
    const bars = [];
    song.form.forEach((key, i) => {
      const p = song[key], ch = p.ch.split(' ');
      p.mel.forEach((line, b) => {
        let at = 0;
        const mel = [];
        for (const tok of line.split(' ')) {
          const [name, len, hold] = tok.split(':');          // 3つ目は鳴らす長さ（進む長さと違うとき）。長さは16分の端数もよい
          if (name !== 'r') mel.push([at, midi(name), +(hold || len)]);
          at += +len;
        }
        bars.push({ mel, len: at, chord: chord(ch[b]), key, sec: i, bar: b, last: b === p.mel.length - 1 });
      });
    });
    return bars;
  }

  // 出力先 out に、曲を鳴らす係を作る。play(曲名) で切り替え、fill(時刻) でその時刻まで音を並べる
  function mix(ctx, out) {
    // 砲弾の落ちる音などを聞き分けられるように、duck で一時的に下げる（消音の bus とは別）
    const low = ctx.createGain(); low.connect(out);
    const bus = ctx.createGain(); bus.gain.value = 0.6; bus.connect(low);
    // 残響
    const verb = ctx.createConvolver(), wet = ctx.createGain(), ir = ctx.createBuffer(2, Math.round(ctx.sampleRate * 1.4), ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); }
    verb.buffer = ir; wet.gain.value = 0.22; verb.connect(wet); wet.connect(bus);
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), nd = noise.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

    let song = null, bars = [], name = '', next = 0, step = 0, part = null, duckEnd = 0;
    function env(t, vol, attack, dur, release) {
      const g = ctx.createGain(), end = t + dur, rel = Math.min(release || dur * 0.3, dur - attack);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack);
      g.gain.setValueAtTime(vol, Math.max(t + attack, end - rel)); g.gain.exponentialRampToValueAtTime(0.0001, end);
      g.connect(part);
      return g;
    }
    function note(t, voice, n, dur, scale) {
      const v = VOICE[voice];
      if (v.short) dur = Math.min(dur, 0.35);
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.setValueAtTime(v.cut, t); f.frequency.linearRampToValueAtTime(v.peak, t + Math.min(dur * 0.5, v.attack * 3));
      f.connect(env(t, v.vol * (scale || 1), Math.min(v.attack, dur * 0.4), dur));
      for (const det of v.det) {
        const o = ctx.createOscillator();
        o.type = v.wave; o.frequency.value = hz(n); o.detune.value = det;
        if (v.vib && dur > 0.3) {
          const l = ctx.createOscillator(), a = ctx.createGain();
          l.frequency.value = v.vib; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(12, t + 0.3);
          l.connect(a); a.connect(o.detune); l.start(t); l.stop(t + dur);
        }
        o.connect(f); o.start(t); o.stop(t + dur);
      }
    }
    function bass(t, n, dur) {
      const o = ctx.createOscillator(), s = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = env(t, 0.13, 0.01, dur);
      o.type = 'sawtooth'; o.frequency.value = hz(n); f.type = 'lowpass'; f.frequency.value = 320; o.connect(f); f.connect(g);
      s.type = 'sine'; s.frequency.value = hz(n); s.connect(g);
      o.start(t); s.start(t); o.stop(t + dur); s.stop(t + dur);
    }
    function hit(t, type, freq, vol, dur) {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
      s.buffer = noise; f.type = type; f.frequency.value = freq;
      s.connect(f); f.connect(env(t, vol, 0.002, dur, dur - 0.003)); s.start(t, Math.random() * 0.4); s.stop(t + dur);
    }
    function drum(t, from, to, vol, dur) {
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + dur * 0.5);
      o.connect(env(t, vol, 0.003, dur, dur - 0.005)); o.start(t); o.stop(t + dur);
    }
    function write(t, sec) {
      const i = Math.floor(step / 16), s = step % 16, b = bars[i % bars.length], { root, third } = b.chord;
      const thick = b.sec, isB = b.key === 'B', finish = !song.form || thick === song.form.length - 1;
      const lead = isB && song.lead2 ? song.lead2 : song.lead;
      if (s === 0) {
        for (const n of [root + 12, root + 12 + third, root + 19]) { note(t, 'pad', n, sec * 16.5); }
        // 副旋律: 2回目からホルンが和音の音を長く吹く
        if (thick >= 1 && song.loop !== false) note(t, 'horn', root + 24 + (b.bar % 2 ? 7 : third), sec * 15, 0.45);
        if (b.bar === 0 && (finish || isB)) hit(t, 'highpass', 4500, 0.09, 1.6);           // 節の頭のシンバル
      }
      for (const [at, up, len] of BASS[song.bass]) if (at === s) bass(t, root + up, sec * len * 0.92);
      for (const [at, n, len] of b.mel) if (at >= s && at < s + 1) {
        const tn = t + (at - s) * sec;
        note(tn, lead, n, sec * len * 0.97);
        if (finish && thick > 0) note(tn, lead, n - 12, sec * len * 0.97, 0.5);
      }
      if (song.arp && s % 2 === 0 && thick >= 1) note(t, 'pluck', root + 24 + [0, third, 7, 12][(s / 2) % 4], sec * 2, 0.4);
      const d = DRUMS[song.drums], level = c => c === 'x' ? 1 : c === 'o' ? 0.45 : 0;
      const fill = b.last && s >= 12 && song.drums !== 'none' && song.drums !== 'brush';   // 節の終わりの連打
      if (d.k && level(d.k[s])) drum(t, 130, 44, 0.34 * level(d.k[s]), 0.24);
      if (fill) { hit(t, 'bandpass', 1900, 0.07 + (s - 12) * 0.03, 0.12); hit(t + sec / 2, 'bandpass', 1900, 0.06 + (s - 12) * 0.03, 0.1); }
      else if (d.s && level(d.s[s])) hit(t, 'bandpass', 1900, 0.17 * level(d.s[s]), 0.15);
      if (d.h && level(d.h[s])) hit(t, 'highpass', 7500, 0.04 * level(d.h[s]), 0.05);
      if (d.t && level(d.t[s])) drum(t, hz(root + 12) * 1.2, hz(root + 12), 0.2 * level(d.t[s]), 0.6);
    }
    return {
      // 曲を切り替える。前の曲はすぐ小さくして消す
      play(n) {
        if (n === name) return;
        const t = ctx.currentTime;
        if (part) { const old = part; old.gain.setTargetAtTime(0, t, 0.15); setTimeout(() => old.disconnect(), 2500); }
        name = n; song = TK.SONGS[n] || null; step = 0; next = t + 0.1;
        bars = song ? score(song) : [];
        part = ctx.createGain(); part.connect(bus); part.connect(verb);
      },
      fill(until) {
        if (!song) return;
        const sec = 60 / song.bpm / 4;
        if (next < ctx.currentTime) next = ctx.currentTime + 0.05;        // 裏に回っていた分は飛ばす
        for (; next < until; next += sec, step++) {
          if (song.loop === false && step >= bars.length * 16) return;
          write(next, sec);
        }
      },
      mute(on) { bus.gain.setTargetAtTime(on ? 0 : 0.6, ctx.currentTime, 0.05); },
      duck(dur) {
        const t = ctx.currentTime;
        duckEnd = Math.max(duckEnd, t + dur);                             // 長い落下音の途中の短い音で、早く戻さない
        low.gain.cancelScheduledValues(t);
        low.gain.setTargetAtTime(0.3, t, 0.05); low.gain.setTargetAtTime(1, duckEnd, 0.3);
      }
    };
  }
  const seconds = n => score(TK.SONGS[n]).length * 16 * 60 / TK.SONGS[n].bpm / 4;
  return { mix, score, seconds };
})();
