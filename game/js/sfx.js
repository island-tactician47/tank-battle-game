// 効果音: 砲声・着弾・爆発の波形を計算で作る（録音素材なし）。make(名前, サンプルレート) が Float32Array を返す。鳴らすのは js/fx.js の TK.audio
window.TK = window.TK || {};
TK.sfx = (function () {
  let SR = 44100, seed = 1;
  const rand = () => (seed = seed * 48271 % 2147483647) / 2147483647, noise = () => rand() * 2 - 1;
  const buf = sec => new Float32Array(Math.ceil(sec * SR));

  // 2次のフィルター（lowpass・highpass・bandpass）。f は固定の値か、時刻（秒）の関数
  function filter(x, type, f, q) {
    const y = new Float32Array(x.length), Q = q || 0.707;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0, b1, b2, a1, a2;
    for (let i = 0; i < x.length; i++) {
      if (i === 0 || (typeof f === 'function' && i % 32 === 0)) {
        const w = 2 * Math.PI * Math.min(typeof f === 'function' ? f(i / SR) : f, SR * 0.45) / SR, c = Math.cos(w), al = Math.sin(w) / (2 * Q), a0 = 1 + al;
        if (type === 'lowpass') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; }
        else if (type === 'highpass') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; }
        else { b0 = al; b1 = 0; b2 = -al; }
        b0 /= a0; b1 /= a0; b2 /= a0; a1 = -2 * c / a0; a2 = (1 - al) / a0;
      }
      const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
    }
    return y;
  }
  // 雑音に音量の形を掛ける（attack 秒で立ち上がり、decay の速さで消える）
  function burst(sec, attack, decay) {
    const y = buf(sec);
    for (let i = 0; i < y.length; i++) { const t = i / SR; y[i] = noise() * Math.min(1, t / attack) * Math.exp(-t * decay); }
    return y;
  }
  // 高さが f0 から f1 へ下がる低音（腹に響く「ドン」）
  function drop(sec, f0, f1, fall, decay) {
    const y = buf(sec); let ph = 0;
    for (let i = 0; i < y.length; i++) {
      const t = i / SR; ph += 2 * Math.PI * (f1 + (f0 - f1) * Math.exp(-t * fall)) / SR;
      y[i] = Math.sin(ph) * Math.min(1, t / 0.002) * Math.exp(-t * decay);
    }
    return y;
  }
  // 金属の響き: [高さ, 大きさ, 消える速さ] の組
  function ring(sec, modes) {
    const y = buf(sec);
    for (const [f, a, d] of modes) {
      const ff = f * (1 + noise() * 0.015), p = rand() * 6.28;
      for (let i = 0; i < y.length; i++) { const t = i / SR; y[i] += a * Math.sin(2 * Math.PI * ff * t + p) * Math.exp(-t * d) * Math.min(1, t / 0.0006); }
    }
    return y;
  }
  function add(out, x, at, gain) {
    const i0 = Math.round(at * SR);
    for (let i = 0; i < x.length && i0 + i < out.length; i++) out[i0 + i] += x[i] * gain;
  }
  // 鉄板の響き: lo〜hi の中のばらばらな高さを n 本。高い響きほど早く消える
  function plate(sec, lo, hi, n, decay) {
    const modes = [];
    for (let k = 0; k < n; k++) { const f = lo * Math.pow(hi / lo, rand()); modes.push([f, (0.3 + rand()) / Math.sqrt(n), decay * (0.6 + rand()) * Math.sqrt(f / lo) * 0.7]); }
    return ring(sec, modes);
  }
  // まわりの地形からのこだま（遅れるほど小さく、こもる）
  function echo(x, taps) {
    const out = x.slice();
    for (const [at, gain, cut] of taps) add(out, filter(x, 'lowpass', cut), at, gain);
    return out;
  }
  // 仕上げ: 大きい所を少し歪ませて迫力を出し、いちばん大きい所を peak にそろえる
  function finish(x, drive, peak) {
    let m = 0;
    for (const v of x) m = Math.max(m, Math.abs(v));
    for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] / m * drive);
    const k = peak / Math.tanh(drive), fade = Math.min(x.length, SR * 0.08 | 0);
    for (let i = 0; i < x.length; i++) x[i] *= k * Math.min(1, (x.length - i) / fade);
    return x;
  }

  // 砲声: 鋭い破裂音 ＋ 爆風 ＋ 低い衝撃 ＋ 尾を引く轟き ＋ こだま
  function cannon(p) {
    const o = buf(p.len);
    add(o, filter(burst(0.12, 0.0005, p.crackDecay), 'highpass', p.crackHz), 0, p.crack);
    add(o, filter(burst(0.6, 0.002, p.blastDecay), 'lowpass', t => p.blastHz * Math.exp(-t * 6) + 300), 0, p.blast);
    add(o, drop(p.len * 0.8, p.f0, p.f1, 14, p.boomDecay), 0.004, p.boom);
    add(o, filter(burst(p.len, 0.04, p.tailDecay), 'lowpass', p.tailHz), 0.02, p.tail);
    add(o, ring(0.5, [[p.f0 * 5.1, 0.5, 14], [p.f0 * 7.7, 0.3, 18]]), 0.01, p.breech);      // 砲身と閉鎖機の金属音
    return finish(echo(o, p.echo), p.drive, p.peak);
  }
  const MAKE = {
    // 機関砲の1発: 短く詰まった「ドッ」。連射で重なっても濁らない長さにする
    auto: () => {
      const o = buf(0.32);
      add(o, filter(burst(0.05, 0.0003, 110), 'highpass', 1500), 0, 1.0);
      add(o, filter(burst(0.16, 0.001, 34), 'lowpass', 3200), 0, 1.2);
      add(o, drop(0.24, 230, 75, 30, 18), 0.002, 1.1);
      add(o, ring(0.1, [[880, 0.5, 45], [1340, 0.3, 55]]), 0.012, 0.25);      // 閉鎖機の動く音
      return finish(echo(o, [[0.085, 0.12, 1200]]), 2.4, 0.8);
    },
    // ガトリングの連射: 細かい発射が切れ目なく続く「ブルルッ」。次の分と少し重ねて鳴らす
    gatling: () => {
      const o = buf(0.26), shot = buf(0.05);
      add(shot, filter(burst(0.012, 0.0003, 260), 'highpass', 1200), 0, 0.9);
      add(shot, filter(burst(0.03, 0.0006, 130), 'lowpass', 2600), 0, 1.2);
      add(shot, drop(0.035, 210, 95, 60, 90), 0, 1.0);
      for (let t = 0; t < 0.22; t += 1 / 45) add(o, shot, t, 0.85 + rand() * 0.15);
      add(o, ring(0.24, [[640, 0.5, 6], [1290, 0.25, 8]]), 0, 0.12);      // 砲身の回る唸り
      return finish(o, 2.0, 0.7);
    },
    // 小さな弾が装甲を叩く「カンッ」
    tink: () => {
      const o = buf(0.22);
      add(o, filter(burst(0.015, 0.0002, 320), 'highpass', 2500), 0, 1.3);
      add(o, plate(0.18, 1300, 6500, 16, 28), 0, 0.9);
      add(o, drop(0.06, 380, 200, 50, 60), 0, 0.5);
      return finish(o, 1.8, 0.7);
    },
    cannon_s: () => cannon({ len: 1.2, crack: 1.3, crackHz: 2500, crackDecay: 70, blast: 1.0, blastHz: 5000, blastDecay: 22, f0: 260, f1: 90, boom: 0.6, boomDecay: 9, tail: 0.35, tailHz: 900, tailDecay: 5, breech: 0.12, drive: 1.8, peak: 0.7, echo: [[0.13, 0.2, 1800], [0.31, 0.1, 900]] }),
    cannon_m: () => cannon({ len: 2.2, crack: 1.1, crackHz: 1800, crackDecay: 55, blast: 1.3, blastHz: 4200, blastDecay: 13, f0: 160, f1: 52, boom: 1.2, boomDecay: 4.5, tail: 1.1, tailHz: 500, tailDecay: 2.6, breech: 0.1, drive: 2.4, peak: 0.85, echo: [[0.19, 0.24, 1400], [0.43, 0.15, 800], [0.78, 0.08, 500]] }),
    cannon_l: () => cannon({ len: 3.6, crack: 0.9, crackHz: 1300, crackDecay: 40, blast: 1.4, blastHz: 3400, blastDecay: 8, f0: 115, f1: 32, boom: 1.7, boomDecay: 2.4, tail: 2.0, tailHz: 320, tailDecay: 1.5, breech: 0.08, drive: 3.0, peak: 0.95, echo: [[0.27, 0.3, 1100], [0.61, 0.2, 650], [1.12, 0.12, 420], [1.7, 0.07, 300]] }),
    // 貫通: 突き破って中で爆ぜる
    pen: () => {
      const o = buf(1.2);
      add(o, filter(burst(0.05, 0.0003, 100), 'highpass', 700), 0, 1.3);
      add(o, plate(0.25, 200, 1800, 26, 24), 0, 0.7);
      add(o, filter(burst(0.8, 0.008, 7), 'lowpass', t => 2600 * Math.exp(-t * 7) + 200), 0.055, 1.8);
      add(o, drop(0.8, 130, 36, 16, 6), 0.055, 1.5);
      return finish(echo(o, [[0.16, 0.18, 900]]), 3.0, 0.92);
    },
    // 跳弾: 分厚い装甲で弾く
    ric: () => {
      const o = buf(1.0);
      add(o, filter(burst(0.03, 0.0002, 150), 'highpass', 1200), 0, 1.5);
      add(o, plate(0.8, 320, 3400, 44, 8), 0, 1.0);
      add(o, drop(0.25, 200, 70, 30, 18), 0, 1.0);
      add(o, filter(burst(0.2, 0.001, 18), 'bandpass', 3600, 1.5), 0.01, 0.8);
      return finish(echo(o, [[0.12, 0.15, 2500]]), 2.4, 0.85);
    },
    // 地面に外れた: 土が跳ね上がって降る
    ground: () => {
      const o = buf(1.5);
      add(o, drop(0.5, 120, 38, 18, 8), 0, 1.3);
      add(o, filter(burst(0.3, 0.002, 18), 'lowpass', 1600), 0, 1.0);
      add(o, filter(burst(0.9, 0.06, 5), 'bandpass', 2200, 0.6), 0.02, 0.55);
      for (let k = 0; k < 40; k++) add(o, filter(burst(0.025, 0.001, 180), 'bandpass', 800 + rand() * 3000, 2), 0.18 + rand() * rand() * 1.0, 0.45 * rand());
      return finish(o, 2.0, 0.75);
    },
    // 砲弾の着弾: 鋭い衝撃 → 重い低音 → 濁った轟き → 土と破片が降る
    shell: () => {
      const o = buf(3.2);
      add(o, filter(burst(0.04, 0.0002, 140), 'highpass', 900), 0, 1.6);
      add(o, filter(burst(0.5, 0.002, 11), 'lowpass', t => 500 + 5000 * Math.exp(-t * 22)), 0.004, 1.8);
      add(o, drop(1.4, 105, 26, 9, 3.6), 0.006, 1.7);
      add(o, filter(burst(2.6, 0.04, 1.7), 'lowpass', t => 130 + 520 * Math.exp(-t * 2)), 0.05, 1.5);
      for (let k = 0; k < 120; k++) {
        const at = 0.3 + Math.pow(rand(), 1.5) * 1.8;
        add(o, filter(burst(0.04, 0.001, 130), 'bandpass', 300 + rand() * 2600, 1.2), at, 0.35 * (1 - (at - 0.3) / 2));
      }
      return finish(echo(o, [[0.19, 0.22, 800], [0.43, 0.14, 450]]), 3.0, 0.95);
    },
    // 撃破の爆発: 衝撃 → 燃え上がる轟き → 破片の金属音 → 燃える音
    explode: () => {
      const o = buf(4.2);
      add(o, filter(burst(0.2, 0.0005, 35), 'highpass', 900), 0, 1.0);
      add(o, drop(2.6, 110, 26, 9, 2.0), 0, 1.6);
      add(o, filter(burst(2.8, 0.015, 2.1), 'lowpass', t => 3200 * Math.exp(-t * 2.4) + 180), 0, 1.7);
      add(o, filter(burst(0.8, 0.002, 7), 'bandpass', 700, 0.7), 0.16, 1.0);        // 弾薬に火が回る2回目
      add(o, drop(1.0, 90, 34, 12, 4), 0.16, 0.9);
      for (let k = 0; k < 22; k++) {
        const f = 300 + rand() * 2200;
        add(o, ring(0.25, [[f, 1, 22 + rand() * 20], [f * 1.62, 0.6, 30]]), 0.28 + rand() * rand() * 1.9, 0.16 * rand());
      }
      for (let k = 0; k < 90; k++) {      // ぱちぱち燃える
        const at = 0.7 + rand() * 3.2;
        add(o, filter(burst(0.012, 0.0003, 380), 'highpass', 1500 + rand() * 2500), at, 0.3 * rand() * Math.min(1, (4.2 - at) / 1.5));
      }
      add(o, filter(burst(3.6, 0.6, 0.7), 'lowpass', 600), 0.5, 0.25);
      return finish(echo(o, [[0.33, 0.22, 900], [0.8, 0.12, 500]]), 2.8, 0.95);
    }
  };
  // ---- くり返して鳴らす音（エンジン・履帯）。終わりをはみ出した分は頭へ回して、つなぎ目を作らない
  function wrap(out, x, at, gain) {
    const n = out.length, i0 = Math.round(at * SR);
    for (let i = 0; i < x.length; i++) out[(i0 + i) % n] += x[i] * gain;
  }
  function level(x, peak) {
    let m = 0, mean = 0;
    for (const v of x) mean += v / x.length;
    for (let i = 0; i < x.length; i++) { x[i] -= mean; m = Math.max(m, Math.abs(x[i])); }
    for (let i = 0; i < x.length; i++) x[i] *= peak / m;
    return x;
  }
  const LOOPS = {
    // ディーゼル: 1秒に28回の爆発（左右の列で強さが交互）と、低いうなり
    motor: () => {
      const o = buf(2), n = 56;
      for (let k = 0; k < n; k++) {
        const at = (k + noise() * 0.06) * 2 / n, amp = (k % 2 ? 0.7 : 1) * (0.85 + rand() * 0.3);
        wrap(o, drop(0.09, 105, 52, 60, 38), at, 1.0 * amp);
        wrap(o, filter(burst(0.06, 0.002, 70), 'lowpass', 750), at, 1.1 * amp);
        wrap(o, filter(burst(0.012, 0.0005, 300), 'bandpass', 1900, 1.5), at + 0.006, 0.18 * rand());      // 弁の打つ音
      }
      for (let i = 0; i < o.length; i++) { const t = i / SR; o[i] += 0.22 * Math.sin(2 * Math.PI * 56 * t) + 0.1 * Math.sin(2 * Math.PI * 84 * t + 1); }
      return level(o, 0.8);
    },
    // 履帯: 細かく詰まった「ガラガラ・ジャラジャラ」。きしみは入れない（高い音は耳障りになる）
    track: () => {
      const o = buf(4), n = 88;
      for (let k = 0; k < n; k++) {
        const at = (k + noise() * 0.3) * 4 / n, amp = (k % 4 === 0 ? 1 : 0.6) * (0.6 + rand() * 0.4);
        wrap(o, plate(0.06, 250, 1400, 8, 70), at, 0.6 * amp);
        wrap(o, drop(0.05, 140, 70, 60, 60), at, 0.7 * amp);
        wrap(o, filter(burst(0.06, 0.002, 60), 'bandpass', 500 + rand() * 500, 0.8), at + 0.008, 0.9 * amp);
      }
      return level(o, 0.7);
    }
  };

  // エンジンと履帯の鳴らし方。set(speed, t): speed は 0（停車）〜1（全速）、負なら鳴らさない
  function drive(ctx, out, buffers) {
    const one = name => {
      const s = ctx.createBufferSource(), g = ctx.createGain();
      s.buffer = buffers[name]; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(out); s.start();
      return { s, g };
    }, motor = one('motor'), track = one('track');
    let duckUntil = 0;
    return {
      motor, track,
      duck(until) { duckUntil = Math.max(duckUntil, until); },      // 落下音の間は走行音を下げる（避ける合図を埋もれさせない）
      // tracked: 履帯のある車両だけ、履帯の音を重ねる
      set(speed, t, mute, tracked) {
        const low = t < duckUntil;
        const on = !mute && speed >= 0, v = Math.max(0, speed);
        motor.s.playbackRate.setTargetAtTime(0.85 + v * 0.85, t, 0.18); motor.g.gain.setTargetAtTime(on ? (0.11 + v * 0.11) * (low ? 0.4 : 1) : 0, t, 0.1);
        track.s.playbackRate.setTargetAtTime(0.55 + v * 0.85, t, 0.12); track.g.gain.setTargetAtTime(on && tracked !== false ? Math.min(1, v * 3) * (0.04 + v * 0.08) * (low ? 0.1 : 1) : 0, t, 0.08);
      }
    };
  }

  // 砲弾の落下音: 空気を裂く「シュルルル」が dur 秒かけて下がりながら大きくなる（楽器のような音は使わない）
  function whistle(ctx, out, noiseBuf, t, dur, vol, pan) {
    const g = ctx.createGain(), peak = Math.min(1, vol) * 0.08;
    g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(peak * 0.45, t + dur * 0.08); g.gain.linearRampToValueAtTime(peak * 1.4, t + dur * 0.93); g.gain.linearRampToValueAtTime(0.001, t + dur);
    const nodes = [];
    for (const [f0, f1, q, gain, rate] of [[2300, 520, 18, 17, 1], [3100, 700, 14, 6.5, 0.83], [1400, 330, 1.2, 1.8, 0.61]]) {
      const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), v = ctx.createGain();
      src.buffer = noiseBuf; src.loop = true; src.playbackRate.value = rate;
      f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
      v.gain.value = gain; src.connect(f); f.connect(v); v.connect(g); nodes.push(src);
    }
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(out); } else g.connect(out);
    for (const n of nodes) { n.start(t); n.stop(t + dur); }
  }

  const run = (table, name, rate) => { SR = rate || 44100; seed = 20261231; return table[name](); };
  return { names: Object.keys(MAKE), loops: Object.keys(LOOPS), drive, whistle, make(name, rate) { return run(MAKE[name] ? MAKE : LOOPS, name, rate); } };
})();
