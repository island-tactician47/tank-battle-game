// BGM を鳴らす係。戦闘の曲は music/ の録音をくり返し、ほかはその場で音を作る（曲は js/music_songs.js）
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

  // ここから下の3つは、arr を持つ曲（明るい戦闘曲とメニュー曲）だけが使う。ほかの曲の鳴り方は変えない
  //  arr は form と同じ長さで、節ごとの編成 { lead, drums, bass, cnt（副旋律 mel2）, oct, glk, comp（和音の刻み）, arp, mid, fill, crash }
  //  打楽器の c = 手拍子、r = ふちを打つ音、m = タンバリン
  Object.assign(DRUMS, {
    light:  { k: 'x.......o.......', h: 'o...x...o...x...' },
    stroll: { k: 'x.......x.o.....', r: '....x.......x...', h: 'x.o.x.o.x.o.x.o.' },
    bossa:  { k: 'x..ox...x..ox...', r: '..x...x...x..x..', h: 'o.o.o.o.o.o.o.o.' },
    sunny:  { k: 'x...x...x...x...', s: '....o.......o...', c: '....x.......x...', h: 'x.o.x.o.x.o.x.o.', m: '..x...x...x...x.' },
    half:   { k: 'x.........o.....', r: '........x.......', m: 'o.o.x.o.o.o.x.o.' }
  });
  // 根音からの高さ '3' は、その和音の3度
  Object.assign(BASS, {
    bounce: [[0, 0, 4], [6, 7, 2], [8, 0, 4], [12, 12, 2], [14, 7, 2]],
    stroll: [[0, 0, 4], [4, '3', 4], [8, 7, 4], [12, '3', 4]]
  });
  // ring: 鳴らしたあと自然に消える楽器（長さの上限・秒）
  Object.assign(VOICE, {
    mallet:  { wave: 'sine', det: [0, 2400], cut: 5000, peak: 5000, attack: 0.004, vol: 0.085, ring: 0.5 },
    glock:   { wave: 'sine', det: [0], cut: 9000, peak: 9000, attack: 0.003, vol: 0.035, ring: 0.6 },
    epiano:  { wave: 'triangle', det: [-5, 5], cut: 2400, peak: 1400, attack: 0.008, vol: 0.07, ring: 1.3 },
    keys:    { wave: 'triangle', det: [0], cut: 1800, peak: 1200, attack: 0.008, vol: 0.04, ring: 0.3 },
    strings: { wave: 'sawtooth', det: [-7, 7], cut: 1000, peak: 1700, attack: 0.1, vol: 0.024 }
  });
  // 曲を歩ごとの並びにする。form の何番目かで厚みを変える（1回目は薄く、B は旋律の楽器を変え、最後は全部）
  function score(song) {
    const bars = [];
    const read = line => {
      let at = 0;
      const notes = [];
      for (const tok of line.split(' ')) {
        const [name, len, hold] = tok.split(':');            // 3つ目は鳴らす長さ（進む長さと違うとき）。長さは16分の端数もよい
        if (name !== 'r') notes.push([at, midi(name), +(hold || len)]);
        at += +len;
      }
      return { notes, len: at };
    };
    const section = (key, i) => {
      const p = song[key], ch = p.ch.split(' ');
      p.mel.forEach((line, b) => {
        const { notes: mel, len } = read(line);
        bars.push({ mel, mel2: p.mel2 ? read(p.mel2[b]).notes : [], len, chord: chord(ch[b]), key, sec: i, bar: b, last: b === p.mel.length - 1 });
      });
    };
    if (song.intro) section(song.intro.key, -1);              // 前奏は最初の1回だけ（sec が -1）
    song.form.forEach(section);
    return bars;
  }

  const MP3_GAIN = 0.85;                                 // 合成の戦闘曲と音量をそろえる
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

    let song = null, bars = [], intro = 0, name = '', next = 0, step = 0, part = null, duckEnd = 0;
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
      if (v.ring) dur = Math.min(Math.max(dur, 0.2), v.ring);
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.setValueAtTime(v.cut, t); f.frequency.linearRampToValueAtTime(v.peak, t + Math.min(dur * 0.5, v.attack * 3));
      f.connect(env(t, v.vol * (scale || 1), Math.min(v.attack, dur * 0.4), dur, v.ring && dur * 0.9));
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
    // arr を持つ曲の1歩ぶん。同時に鳴る数が増えすぎないよう、刻み（comp）を入れる節は和音の伸ばしを省く
    function arranged(t, sec, s, b) {
      const a = b.sec < 0 ? song.intro : song.arr[b.sec], { root, third } = b.chord, lead = a.lead || song.lead;
      if (song.swing && s % 4 === 2) t += sec * song.swing;           // 裏の8分を少し遅らせて、はねさせる
      if (s === 0) {
        if (!a.comp) for (const n of [root + 12, root + 12 + third, root + 19]) note(t, 'pad', n, sec * 15.9, a.cnt ? 0.75 : 1);
        if (a.crash && b.bar === 0) hit(t, 'highpass', 4500, 0.08, 1.4);
      }
      if (a.comp && (s === 4 || s === 10 || s === 14)) for (const n of [root + 24, root + 24 + third, root + 31]) note(t, 'keys', n, sec * 2, s === 4 ? 1 : 0.7);
      for (const [at, up, len] of BASS[a.bass || song.bass]) if (at === s) bass(t, root + (up === '3' ? third : up), sec * len * 0.92);
      for (const [at, n, len] of b.mel) if (at >= s && at < s + 1) {
        const tn = t + (at - s) * sec, dur = sec * len * 0.97;
        note(tn, lead, n, dur);
        if (a.oct) note(tn, lead, n - 12, dur, 0.45);
        if (a.glk && len >= 2) note(tn, 'glock', n + 12, dur);
      }
      if (a.cnt) for (const [at, n, len] of b.mel2) if (at >= s && at < s + 1) note(t + (at - s) * sec, song.cnt, n, sec * len * 0.97, song.cntVol);
      if (a.arp && s % 2 === 0) note(t, 'pluck', root + 24 + [0, third, 7, 12][(s / 2) % 4], sec * 2, 0.35);

      const d = DRUMS[a.drums || song.drums], level = l => !l || l[s] === '.' ? 0 : l[s] === 'x' ? 1 : 0.45;
      const fill = b.last ? a.fill : a.mid && b.bar === 3 ? 'pick' : '';   // 節の終わりと、真ん中の短いおかず
      const filling = fill === 'tom' ? s >= 8 : fill === 'snare' ? s >= 12 : fill === 'pick' && s >= 14;
      if (level(d.k)) drum(t, 130, 44, 0.3 * level(d.k), 0.22);
      if (level(d.h)) hit(t, 'highpass', 7500, 0.04 * level(d.h), 0.05);
      if (level(d.m)) hit(t, 'highpass', 9500, 0.05 * level(d.m), 0.09);
      if (filling) {
        if (fill === 'tom') { if (s !== 9 && s !== 11) { const f = 260 - (s - 8) * 20; drum(t, f, f * 0.6, 0.14 + (s - 8) * 0.012, 0.2); } }
        else {
          hit(t, 'bandpass', 1900, 0.06 + (s - 12) * 0.025, 0.11);
          if (fill === 'snare') hit(t + sec / 2, 'bandpass', 1900, 0.05 + (s - 12) * 0.025, 0.09);
        }
        return;
      }
      if (level(d.s)) hit(t, 'bandpass', 1900, 0.15 * level(d.s), 0.14);
      if (level(d.r)) hit(t, 'bandpass', 3200, 0.14 * level(d.r), 0.04);
      if (level(d.c)) { hit(t, 'bandpass', 1200, 0.1 * level(d.c), 0.03); hit(t + 0.018, 'bandpass', 1200, 0.13 * level(d.c), 0.1); }
    }
    function write(t, sec) {
      // 一周したあとは前奏を飛ばして戻る
      const i = Math.floor(step / 16), s = step % 16, b = bars[i < bars.length ? i : intro + (i - intro) % (bars.length - intro)], { root, third } = b.chord;
      if (song.arr) return arranged(t, sec, s, b);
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
    // 戦闘の曲（'mp3:名前'）は music/名前.js の録音をくり返す。読み込みは最初に鳴らすときだけで、展開した音は鳴っている1曲ぶんだけ持つ
    let source = null;
    const shade = ctx.createGain(); shade.connect(bus);                // 裏に回っている間は黙る（下の合成の曲は fill が止まって静かになる）
    document.addEventListener('visibilitychange', () => { shade.gain.value = document.hidden ? 0 : 1; });
    function load(key, done) {
      if (TK.MP3 && TK.MP3[key]) return done(TK.MP3[key]);
      const s = document.createElement('script');
      s.src = 'music/' + key + '.js';
      s.onload = () => done(TK.MP3 && TK.MP3[key]); s.onerror = () => { s.remove(); done(null); };
      document.head.appendChild(s);
    }
    function recorded(key, out) {
      // 読めないとき（1ファイル版だけを渡されたなど）は、今までの合成の曲で代える
      const fail = () => { if (part === out) start(TK.SONGS[key] ? key : 'modern'); };
      load(key, d => {
        if (part !== out) return;                                      // 読んでいる間に曲が替わった
        if (!d) return fail();
        ctx.decodeAudioData(Uint8Array.from(atob(d.b64), c => c.charCodeAt(0)).buffer, buf => {
          if (part !== out) return;
          source = ctx.createBufferSource(); source.buffer = buf; source.loop = true;
          source.loopStart = 0.1 + (d.intro || 0); source.loopEnd = source.loopStart + d.len;      // intro があれば、前奏は最初の1回だけ
          source.connect(out); source.start(0, 0.1);
        }, fail)?.catch(() => {});
      });
    }
    function start(n) {
      const key = n.startsWith('mp3:') ? n.slice(4) : '';
      song = key ? null : TK.SONGS[n] || null; step = 0; next = ctx.currentTime + 0.1;
      bars = song ? score(song) : [];
      intro = bars.filter(b => b.sec < 0).length;
      part.disconnect();
      if (key) { part.connect(shade); recorded(key, part); }
      else { part.connect(bus); part.connect(verb); }
      part.gain.value = key ? MP3_GAIN : song && song.level || 1;
    }
    return {
      // 曲を切り替える。前の曲はすぐ小さくして消す
      play(n) {
        if (n === name) return;
        const t = ctx.currentTime;
        if (part) {
          const old = part, src = source; old.gain.setTargetAtTime(0, t, 0.15);
          setTimeout(() => { if (src) src.stop(); old.disconnect(); }, 1200);
        }
        source = null; name = n; part = ctx.createGain();
        start(n);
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
