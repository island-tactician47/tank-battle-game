// 戦車戦 - 戦場の模様（画像ファイルを使わず canvas で描く）。地面の細かい模様・道路・建物の壁と窓・木の家の板
//  地面の模様は灰色に近い明暗で描き、頂点の色（草・土・雪などの色）に掛け合わせる
window.TK = window.TK || {};

TK.fieldTex = (function () {
  const cache = {};
  let s = 1;
  const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  function canvas(n) { const c = document.createElement('canvas'); c.width = c.height = n; return [c, c.getContext('2d')]; }
  // 端でつながるように、はみ出した分を反対側にも描く
  function wrap(n, draw) { for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) draw(ox, oy); }
  function tex(c, rep) {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    if (rep) t.repeat.set(rep, rep);
    return t;
  }
  const g255 = v => Math.max(0, Math.min(255, Math.round(v)));
  const rgba = (r, g, b, a) => 'rgba(' + g255(r) + ',' + g255(g) + ',' + g255(b) + ',' + a + ')';

  // ---- 地面（1枚が約8m四方になるように繰り返す）
  // 影つきの小石と、草や落ち葉の固まりの影（太陽は右下の側）
  function stones(g, n, count, size, r0, g0, b0) {
    for (let i = 0; i < count; i++) {
      const x = 8 + rnd() * (n - 16), y = 8 + rnd() * (n - 16), r = 1 + rnd() * rnd() * size, k = rnd() * 40 - 20, a = rnd() * 3;
      const blob = (dx, dy, s, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x + dx, y + dy, r * s, r * s * 0.7, a, 0, 7); g.fill(); };
      blob(-r * 0.6, -r * 0.4, 1.05, 'rgba(40,34,26,0.5)'); blob(0, 0, 1, rgba(r0 + k, g0 + k, b0 + k, 0.95)); blob(r * 0.25, r * 0.2, 0.5, rgba(r0 + 45, g0 + 45, b0 + 45, 0.6));
    }
  }
  function clumps(g, n, count, r0, g0, b0) {
    for (let i = 0; i < count; i++) {
      const x = 14 + rnd() * (n - 28), y = 14 + rnd() * (n - 28);
      g.fillStyle = 'rgba(50,55,35,0.22)'; g.beginPath(); g.ellipse(x - 3, y - 2, 9, 6, 0, 0, 7); g.fill();
      for (let k = 0; k < 16; k++) {
        const a = rnd() * 6.28, l = 4 + rnd() * 8, v = rnd() * 60 - 30;
        g.strokeStyle = rgba(r0 + v, g0 + v, b0 + v, 0.75); g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
      }
    }
  }
  const GROUND = {
    grass(g, n) {
      g.fillStyle = '#d8d8d0'; g.fillRect(0, 0, n, n);
      for (let i = 0; i < 90; i++) { const x = rnd() * n, y = rnd() * n, r = 10 + rnd() * 30, k = 180 + rnd() * 60; wrap(n, (ox, oy) => { g.fillStyle = rgba(k, k + 8, k - 20, 0.18); g.beginPath(); g.arc(x + ox, y + oy, r, 0, 7); g.fill(); }); }
      for (let i = 0; i < 2600; i++) {                     // 草の葉
        const x = rnd() * n, y = rnd() * n, l = 3 + rnd() * 6, a = -Math.PI / 2 + (rnd() - 0.5) * 1.2, k = rnd();
        g.strokeStyle = k < 0.5 ? rgba(130, 150, 100, 0.5) : rgba(225, 225, 205, 0.3); g.lineWidth = 1;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
      }
      stones(g, n, 130, 3.5, 190, 180, 160); clumps(g, n, 170, 185, 200, 140);
    },
    forest(g, n) {
      g.fillStyle = '#c8c0b0'; g.fillRect(0, 0, n, n);
      for (let i = 0; i < 700; i++) {                       // 落ち葉と苔
        const x = rnd() * n, y = rnd() * n, r = 2 + rnd() * 5, k = rnd();
        wrap(n, (ox, oy) => { g.fillStyle = k < 0.4 ? rgba(150, 110, 70, 0.45) : k < 0.75 ? rgba(130, 160, 90, 0.4) : rgba(240, 230, 200, 0.35); g.beginPath(); g.ellipse(x + ox, y + oy, r, r * 0.6, rnd() * 3, 0, 7); g.fill(); });
      }
      for (let i = 0; i < 40; i++) { const x = rnd() * n, y = rnd() * n; g.strokeStyle = rgba(90, 70, 50, 0.5); g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 30, y + (rnd() - 0.5) * 30); g.stroke(); }   // 小枝
      stones(g, n, 90, 4, 165, 155, 135); clumps(g, n, 90, 175, 190, 120);
    },
    mud(g, n) {
      g.fillStyle = '#bdb6a6'; g.fillRect(0, 0, n, n);
      for (let i = 0; i < 70; i++) { const x = rnd() * n, y = rnd() * n, r = 8 + rnd() * 26; wrap(n, (ox, oy) => { g.fillStyle = rgba(95, 90, 75, 0.25); g.beginPath(); g.ellipse(x + ox, y + oy, r, r * 0.7, rnd() * 3, 0, 7); g.fill(); }); }
      for (let i = 0; i < 25; i++) { const x = rnd() * n, y = rnd() * n, r = 4 + rnd() * 10; wrap(n, (ox, oy) => { g.fillStyle = rgba(230, 235, 240, 0.25); g.beginPath(); g.ellipse(x + ox, y + oy, r, r * 0.5, 0, 0, 7); g.fill(); }); }   // 水の光
      for (let i = 0; i < 900; i++) { const x = rnd() * n, y = rnd() * n; g.strokeStyle = rgba(140, 160, 100, 0.4); g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 2, y - 3 - rnd() * 4); g.stroke(); }
      stones(g, n, 110, 3.5, 165, 158, 140); clumps(g, n, 60, 165, 175, 120);
    },
    dirt(g, n) {
      g.fillStyle = '#b8b2a8'; g.fillRect(0, 0, n, n);
      for (let i = 0; i < 3000; i++) { const k = 120 + rnd() * 130; g.fillStyle = rgba(k, k - 4, k - 12, 0.5); const r = 1 + rnd() * 2.2; g.fillRect(rnd() * n, rnd() * n, r, r); }   // 砂利
      for (let i = 0; i < 30; i++) { const x = rnd() * n, y = rnd() * n, r = 10 + rnd() * 24; wrap(n, (ox, oy) => { g.fillStyle = rgba(110, 100, 85, 0.15); g.beginPath(); g.arc(x + ox, y + oy, r, 0, 7); g.fill(); }); }
      stones(g, n, 420, 4.5, 178, 170, 156);
      for (let i = 0; i < 24; i++) { let x = 40 + rnd() * (n - 80), y = 40 + rnd() * (n - 80); g.strokeStyle = 'rgba(70,62,50,0.45)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (rnd() - 0.5) * 16; y += (rnd() - 0.5) * 16; g.lineTo(x, y); } g.stroke(); }   // ひび
    },
    sand(g, n) {
      g.fillStyle = '#e6dcc8'; g.fillRect(0, 0, n, n);
      const TAU = Math.PI * 2;
      for (let x = 0; x < n; x += 4) for (let y = 0; y < n; y += 2) {     // 風紋（うねって、所々で消える。端でつながる波だけを使う）
        const u = x / n * TAU, v = y / n * TAU, k = Math.sin(v * 11 + u + 1.3 * Math.sin(u * 2 + v) + 0.7 * Math.sin(u * 5 - v * 2));
        const a = 0.16 + 0.12 * Math.sin(u * 3 + v * 2 + Math.sin(v * 3));
        g.fillStyle = rgba(190 + k * 70, 176 + k * 68, 148 + k * 62, a); g.fillRect(x, y, 4, 2);
      }
      stones(g, n, 70, 2.5, 195, 175, 140);
      for (let i = 0; i < 2500; i++) { const k = 150 + rnd() * 105; g.fillStyle = rgba(k, k - 10, k - 30, 0.45); g.fillRect(rnd() * n, rnd() * n, 1, 1); }
    },
    snow(g, n) {
      g.fillStyle = '#f0f2f6'; g.fillRect(0, 0, n, n);
      for (let i = 0; i < 70; i++) { const x = rnd() * n, y = rnd() * n, r = 12 + rnd() * 30; wrap(n, (ox, oy) => { g.fillStyle = rgba(175, 192, 215, 0.3); g.beginPath(); g.ellipse(x + ox, y + oy, r, r * 0.5, rnd() * 3, 0, 7); g.fill(); }); }
      for (let i = 0; i < 500; i++) { g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(rnd() * n, rnd() * n, 1, 1); }
      for (let i = 0; i < 80; i++) { g.fillStyle = rgba(120, 120, 120, 0.25); g.fillRect(rnd() * n, rnd() * n, 2, 2); }
      for (let i = 0; i < 260; i++) {                       // 雪の小さな吹きだまりと足の乱れ
        const x = 20 + rnd() * (n - 40), y = 20 + rnd() * (n - 40), r = 3 + rnd() * 9;
        g.fillStyle = 'rgba(150,170,200,0.28)'; g.beginPath(); g.ellipse(x - 2.5, y - 1.5, r, r * 0.45, 0.4, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.ellipse(x, y, r, r * 0.4, 0.4, 0, 7); g.fill();
      }
    }
  };
  function ground(kind) {
    const key = 'g_' + kind;
    if (!cache[key]) { s = 977 + kind.length * 31; const [c, g] = canvas(512); (GROUND[kind] || GROUND.grass)(g, 512); cache[key] = c; }
    return tex(cache[key]);
  }

  // ---- 道路（横が道幅、縦に繰り返す）。センターラインと路肩の線、ひび割れ
  function road() {
    if (!cache.road) {
      s = 4242; const [c, g] = canvas(256);
      g.fillStyle = '#4c4b48'; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 4000; i++) { const k = 60 + rnd() * 60; g.fillStyle = rgba(k, k, k - 4, 0.5); g.fillRect(rnd() * 256, rnd() * 256, 1.5, 1.5); }
      for (const x of [58, 98, 158, 198]) { const gr = g.createLinearGradient(x - 14, 0, x + 14, 0); gr.addColorStop(0, 'rgba(20,20,20,0)'); gr.addColorStop(0.5, 'rgba(20,20,20,0.22)'); gr.addColorStop(1, 'rgba(20,20,20,0)'); g.fillStyle = gr; g.fillRect(x - 14, 0, 28, 256); }   // タイヤの跡
      for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? 'rgba(30,30,30,0.3)' : 'rgba(120,116,104,0.22)'; g.fillRect(24 + rnd() * 180, rnd() * 220, 14 + rnd() * 36, 10 + rnd() * 30); }   // 補修の跡
      g.fillStyle = '#3a3936'; g.beginPath(); g.arc(180, 150, 13, 0, 7); g.fill(); g.strokeStyle = 'rgba(140,134,120,0.7)'; g.lineWidth = 2; g.stroke(); g.beginPath(); g.moveTo(170, 150); g.lineTo(190, 150); g.moveTo(180, 140); g.lineTo(180, 160); g.stroke();   // マンホール
      g.fillStyle = 'rgba(195,185,150,0.6)'; for (let y = 0; y < 256; y += 64) g.fillRect(124, y + 8, 8, 34);   // センターライン
      g.fillStyle = 'rgba(190,190,185,0.42)'; g.fillRect(14, 0, 5, 256); g.fillRect(237, 0, 5, 256);
      g.strokeStyle = 'rgba(30,30,30,0.5)'; g.lineWidth = 1.2;
      for (let i = 0; i < 14; i++) { let x = rnd() * 256, y = rnd() * 256; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (rnd() - 0.5) * 24; y += rnd() * 14; g.lineTo(x, y); } g.stroke(); }
      cache.road = c;
    }
    return tex(cache.road);
  }
  //  街の道（2026-12-31）: 縦が横の4倍の長い絵。マンホールや補修の跡の並びが繰り返して見えにくい
  function roadLong() {
    if (!cache.roadLong) {
      s = 4747; const c = document.createElement('canvas'), W = 512, L = 2048; c.width = W; c.height = L; const g = c.getContext('2d');
      const wrapY = draw => { for (const o of [-L, 0, L]) draw(o); };
      g.fillStyle = '#4c4b48'; g.fillRect(0, 0, W, L);
      for (let i = 0; i < 60000; i++) { const k = 55 + rnd() * 75; g.fillStyle = rgba(k, k, k - 4, 0.5); g.fillRect(rnd() * W, rnd() * L, 2, 2); }
      for (const x of [116, 196, 316, 396]) { const gr = g.createLinearGradient(x - 30, 0, x + 30, 0); gr.addColorStop(0, 'rgba(20,20,20,0)'); gr.addColorStop(0.5, 'rgba(20,20,20,0.24)'); gr.addColorStop(1, 'rgba(20,20,20,0)'); g.fillStyle = gr; g.fillRect(x - 30, 0, 60, L); }      // わだち
      for (let i = 0; i < 16; i++) { const x = 46 + rnd() * 360, y = rnd() * L, w = 30 + rnd() * 90, h = 30 + rnd() * 130, dark = rnd() < 0.6;      // 舗装の継ぎはぎ
        wrapY(o => { g.fillStyle = dark ? 'rgba(24,24,24,0.34)' : 'rgba(128,122,108,0.2)'; g.fillRect(x, y + o, w, h); g.strokeStyle = 'rgba(16,16,16,0.45)'; g.lineWidth = 2; g.strokeRect(x, y + o, w, h); }); }
      for (let i = 0; i < 40; i++) { const x = rnd() * W, y = rnd() * L, r = 4 + rnd() * 20; wrapY(o => { g.fillStyle = 'rgba(15,14,12,0.2)'; g.beginPath(); g.ellipse(x, y + o, r * 0.7, r, 0, 0, 7); g.fill(); }); }      // 油じみ
      for (const [x, y] of [[360, 300], [130, 1340]]) { g.fillStyle = '#3a3936'; g.beginPath(); g.arc(x, y, 25, 0, 7); g.fill(); g.strokeStyle = 'rgba(140,134,120,0.75)'; g.lineWidth = 4; g.stroke(); g.lineWidth = 2; for (let k = -12; k <= 12; k += 8) { g.beginPath(); g.moveTo(x - 17, y + k); g.lineTo(x + 17, y + k); g.stroke(); } }      // マンホール
      for (let y = 0; y < L; y += 128) { g.fillStyle = 'rgba(196,186,150,0.62)'; g.fillRect(249, y + 16, 14, 68); }      // 中央線
      g.fillStyle = 'rgba(192,192,186,0.45)'; g.fillRect(30, 0, 9, W * 4); g.fillRect(473, 0, 9, L);
      for (let i = 0; i < 1400; i++) { const x = rnd() * W, y = rnd() * L; if (x > 28 && x < 484) { g.fillStyle = 'rgba(76,75,72,0.8)'; g.fillRect(x, y, 3 + rnd() * 6, 2 + rnd() * 5); } }      // 線のかすれ
      for (const [x0, x1] of [[0, 34], [W, W - 34]]) { const gr = g.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, 'rgba(116,100,72,0.85)'); gr.addColorStop(1, 'rgba(116,100,72,0)'); g.fillStyle = gr; g.fillRect(Math.min(x0, x1), 0, 34, L); }      // 路肩の土
      for (let i = 0; i < 900; i++) { const x = rnd() < 0.5 ? rnd() * 26 : W - rnd() * 26, k = 100 + rnd() * 80; g.fillStyle = rgba(k, k - 14, k - 36, 0.8); g.fillRect(x, rnd() * L, 3, 3); }
      g.strokeStyle = 'rgba(22,22,22,0.55)';
      for (let i = 0; i < 46; i++) { let x = rnd() * W, y = rnd() * L; const across = rnd() < 0.3; g.lineWidth = 1 + rnd() * 1.5; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += across ? 14 + rnd() * 10 : (rnd() - 0.5) * 30; y += across ? (rnd() - 0.5) * 18 : 10 + rnd() * 22; g.lineTo(x, y); } g.stroke(); }
      cache.roadLong = c;
    }
    return tex(cache.roadLong);
  }
  // 交差点（線の無いアスファルト）と横断歩道（縞は道の向き）
  function asphalt(key, zebra) {
    if (!cache[key]) {
      s = 4343; const [c, g] = canvas(256);
      g.fillStyle = '#4c4b48'; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 4000; i++) { const k = 60 + rnd() * 60; g.fillStyle = rgba(k, k, k - 4, 0.5); g.fillRect(rnd() * 256, rnd() * 256, 1.5, 1.5); }
      if (zebra) { g.fillStyle = 'rgba(214,212,202,0.8)'; for (let x = 14; x < 236; x += 32) g.fillRect(x, 0, 17, 256); }
      cache[key] = c;
    }
    return tex(cache[key]);
  }
  const crossing = () => asphalt('cross', false), zebra = () => asphalt('zebra', true);
  function sidewalk() {
    if (!cache.walk) {
      s = 5151; const [c, g] = canvas(128);
      g.fillStyle = '#a7a39b'; g.fillRect(0, 0, 128, 128);
      g.strokeStyle = 'rgba(70,68,62,0.6)'; g.lineWidth = 2;
      for (let i = 0; i <= 128; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); }
      for (let i = 0; i < 800; i++) { const k = 120 + rnd() * 80; g.fillStyle = rgba(k, k, k - 6, 0.4); g.fillRect(rnd() * 128, rnd() * 128, 1.5, 1.5); }
      cache.walk = c;
    }
    return tex(cache.walk);
  }

  // ---- 建物の壁: 1枚が 1階分（約3.2m）・窓1つ分。kind: office（ビル）, flat（集合住宅）, brick（れんが）。
  function wall(kind) {
    const key = 'w_' + kind;
    if (!cache[key]) {
      s = 300 + kind.length * 17; const [c, g] = canvas(512); g.scale(4, 4);
      const base = { office: '#c4c4c0', flat: '#ccc6ba', brick: '#96705e' }[kind] || '#cccccc';
      g.fillStyle = base; g.fillRect(0, 0, 128, 128);
      if (kind === 'brick') {
        for (let y = 0; y < 128; y += 8) for (let x = (y / 8) % 2 ? -8 : 0; x < 128; x += 16) { const k = rnd() * 30 - 15; g.fillStyle = rgba(138 + k, 98 + k, 80 + k, 1); g.fillRect(x + 1, y + 1, 14, 6); }
      } else for (let i = 0; i < 900; i++) { g.fillStyle = 'rgba(60,50,40,' + rnd() * 0.15 + ')'; g.fillRect(rnd() * 128, rnd() * 128, 2, 2); }
      // 窓（奥まった影・枠・桟・窓台）。模様は128の座標で描き、256の絵にする
      const win = kind === 'office' ? [14, 22, 100, 64] : [34, 26, 60, 58], [wx, wy, ww, wh] = win;
      const rect = (c2, x, y, w, h) => { g.fillStyle = c2; g.fillRect(x, y, w, h); };
      rect(kind === 'brick' ? '#c2b4a2' : '#dcdad2', wx - 3, wy - 4, ww + 6, wh + 5);           // 窓のまわりの石
      rect('#14191f', wx, wy, ww, wh);
      const gl = g.createLinearGradient(wx, wy, wx + ww, wy + wh); gl.addColorStop(0, '#54687a'); gl.addColorStop(0.45, '#2a3540'); gl.addColorStop(1, '#1b232c');
      g.fillStyle = gl; g.fillRect(wx + 3, wy + 4, ww - 5, wh - 6);
      rect('rgba(190,215,235,0.16)', wx + 6, wy + 6, ww * 0.22, wh - 12);
      const frame = kind === 'office' ? '#8e9296' : '#d8d0bc', panes = kind === 'office' ? 4 : 2;
      for (let i = 0; i <= panes; i++) rect(frame, wx + 2 + i * (ww - 5) / panes, wy + 3, 1.5, wh - 5);
      rect(frame, wx + 3, wy + 3, ww - 5, 1.5); rect(frame, wx + 3, wy + wh * 0.38, ww - 5, 1.5);
      rect('#b9b4a6', wx - 5, wy + wh, ww + 10, 3); rect('rgba(30,26,20,0.55)', wx - 5, wy + wh + 3, ww + 10, 4);        // 窓台と影
      for (let i = 0; i < 4; i++) { const x = wx + rnd() * ww, gr = g.createLinearGradient(0, wy + wh + 6, 0, 128); gr.addColorStop(0, 'rgba(40,34,28,0.3)'); gr.addColorStop(1, 'rgba(40,34,28,0)'); g.fillStyle = gr; g.fillRect(x, wy + wh + 6, 2 + rnd() * 4, 40); }
      rect('rgba(30,26,20,0.3)', 0, 0, 128, 2); rect('rgba(255,250,235,0.18)', 0, 126, 128, 2);       // 階の継ぎ目
      // 雨だれと汚れ
      for (let i = 0; i < 8; i++) { const x = rnd() * 128; const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(40,35,30,0.2)'); gr.addColorStop(1, 'rgba(40,35,30,0)'); g.fillStyle = gr; g.fillRect(x, 0, 3 + rnd() * 5, 128); }
      // ひび・剥がれ・根元の汚れ（左の端と上の端は描かない）
      g.strokeStyle = 'rgba(45,38,30,0.45)'; g.lineWidth = 0.5;
      for (let i = 0; i < 5; i++) { let x = 10 + rnd() * 110, y = 10 + rnd() * 100; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (rnd() - 0.5) * 8; y += rnd() * 5; g.lineTo(x, y); } g.stroke(); }
      for (let i = 0; i < 5; i++) { const x = 10 + rnd() * 105, y = i < 3 ? 94 + rnd() * 24 : 10 + rnd() * 10, w = 4 + rnd() * 9; g.fillStyle = kind === 'brick' ? 'rgba(190,180,160,0.45)' : 'rgba(122,100,82,0.4)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y + rnd() * 3); g.lineTo(x + w * 0.7, y + 4 + rnd() * 4); g.lineTo(x + w * 0.1, y + 3 + rnd() * 4); g.fill(); }
      for (let i = 0; i < 700; i++) { g.fillStyle = 'rgba(40,34,26,' + rnd() * 0.22 + ')'; g.fillRect(8 + rnd() * 119, 108 + rnd() * rnd() * 20, 0.7, 0.7); }
      cache[key] = c;
    }
    return tex(cache[key]);
  }
  // ---- 木の家の板壁
  function planks() {
    if (!cache.planks) {
      s = 919; const [c, g] = canvas(128);
      for (let y = 0; y < 128; y += 16) { const k = rnd() * 30 - 15; g.fillStyle = rgba(128 + k, 102 + k, 78 + k, 1); g.fillRect(0, y, 128, 15); g.fillStyle = 'rgba(40,28,18,0.7)'; g.fillRect(0, y + 15, 128, 1); }
      for (let i = 0; i < 300; i++) { g.fillStyle = 'rgba(70,50,30,0.3)'; g.fillRect(rnd() * 128, rnd() * 128, 6 + rnd() * 10, 1); }
      g.fillStyle = '#2a2622'; g.fillRect(44, 30, 40, 44); g.fillStyle = '#7a6040'; g.fillRect(40, 74, 48, 5);
      cache.planks = c;
    }
    return tex(cache.planks);
  }

  // ---- 2026-12-25 追加: 草の株（透明の地に葉を描く。色は材質の色と掛け合わせる）
  function blades() {
    if (!cache.blades) {
      s = 1717; const [c, g] = canvas(128);
      for (let i = 0; i < 46; i++) {
        const x = 10 + rnd() * 108, top = 8 + rnd() * 50, lean = (rnd() - 0.5) * 40, w = 2 + rnd() * 3, k = 150 + rnd() * 105;
        const gr = g.createLinearGradient(0, 128, 0, top); gr.addColorStop(0, rgba(k * 0.7, k * 0.72, k * 0.55, 1)); gr.addColorStop(1, rgba(k, k, k * 0.82, 1));
        g.fillStyle = gr; g.beginPath(); g.moveTo(x - w, 128); g.quadraticCurveTo(x + lean * 0.3, (128 + top) / 2, x + lean, top); g.lineTo(x + w, 128); g.closePath(); g.fill();
      }
      cache.blades = c;
    }
    const t = new THREE.CanvasTexture(cache.blades); t.encoding = THREE.sRGBEncoding; return t;
  }
  // ---- 煙の粒（ふちが乱れた雲の形）
  function smoke() {
    if (!cache.smoke) {
      s = 2323; const [c, g] = canvas(128);
      for (let i = 0; i < 26; i++) {
        const a = rnd() * 6.28, d = rnd() * 30, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, r = 18 + rnd() * 22;
        const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.32)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      }
      const im = g.getImageData(0, 0, 128, 128), d = im.data;      // 粒々の濃淡と、外側を消す
      for (let i = 0; i < d.length; i += 4) { const px = (i / 4) % 128 - 64, py = Math.floor(i / 512) - 64, e = Math.max(0, 1 - Math.hypot(px, py) / 63); d[i + 3] = g255(d[i + 3] * (0.75 + rnd() * 0.5) * Math.min(1, e * 2.2)); }
      g.putImageData(im, 0, 0);
      cache.smoke = c;
    }
    return new THREE.CanvasTexture(cache.smoke);
  }
  // ---- 着弾の焦げ跡・砲撃の穴（地面に貼る）
  function scorch() {
    if (!cache.scorch) {
      s = 3131; const [c, g] = canvas(128);
      const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
      gr.addColorStop(0, 'rgba(18,15,12,0.92)'); gr.addColorStop(0.45, 'rgba(35,28,20,0.7)'); gr.addColorStop(0.75, 'rgba(70,58,42,0.3)'); gr.addColorStop(1, 'rgba(70,58,42,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 60; i++) { const a = rnd() * 6.28, d = 20 + rnd() * 40, r = 1 + rnd() * 3; g.fillStyle = rgba(40, 32, 24, 0.5 + rnd() * 0.4); g.beginPath(); g.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, r, 0, 7); g.fill(); }   // 飛び散った土
      cache.scorch = c;
    }
    const t = new THREE.CanvasTexture(cache.scorch); t.encoding = THREE.sRGBEncoding; return t;
  }
  // ---- 要塞のコンクリート（型枠の継ぎ目・雨だれ・欠け）。1枚が約4m四方
  function concrete() {
    if (!cache.concrete) {
      s = 4545; const [c, g] = canvas(256);
      g.fillStyle = '#c9c6bc'; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 5000; i++) { const k = 150 + rnd() * 90; g.fillStyle = rgba(k, k - 3, k - 10, 0.35); g.fillRect(rnd() * 256, rnd() * 256, 1.5, 1.5); }
      g.strokeStyle = 'rgba(70,66,58,0.55)'; g.lineWidth = 2;
      for (let y = 0; y <= 256; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
      for (let i = 0; i < 14; i++) { const x = rnd() * 256, gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(50,45,38,0.35)'); gr.addColorStop(1, 'rgba(50,45,38,0)'); g.fillStyle = gr; g.fillRect(x, 0, 2 + rnd() * 7, 140 + rnd() * 116); }
      for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(90,85,75,0.6)'; g.beginPath(); g.arc(rnd() * 256, rnd() * 256, 2 + rnd() * 5, 0, 7); g.fill(); }   // 弾の当たった欠け
      cache.concrete = c;
    }
    return tex(cache.concrete);
  }

  // ---- 2026-12-31 追加: 岩肌（ひびと斑点）。色は頂点の色と掛け合わせる（平均はほぼ白）
  function rock() {
    if (!cache.rock) {
      s = 6161; const [c, g] = canvas(256);
      g.fillStyle = '#e6e4de'; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 60; i++) { const x = rnd() * 256, y = rnd() * 256, r = 8 + rnd() * 30, k = 150 + rnd() * 105; wrap(256, (ox, oy) => { g.fillStyle = rgba(k, k - 2, k - 8, 0.3); g.beginPath(); g.ellipse(x + ox, y + oy, r, r * 0.45, 0.2, 0, 7); g.fill(); }); }
      for (let i = 0; i < 2600; i++) { const k = 90 + rnd() * 165; g.fillStyle = rgba(k, k, k - 6, 0.5); g.fillRect(rnd() * 256, rnd() * 256, 2, 2); }
      for (let i = 0; i < 26; i++) { let x = rnd() * 256, y = rnd() * 256; g.strokeStyle = 'rgba(55,50,42,0.6)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (rnd() - 0.35) * 22; y += (rnd() - 0.5) * 16; g.lineTo(x, y); } g.stroke(); }
      cache.rock = c;
    }
    return tex(cache.rock, 2);
  }
  // ---- 2026-12-31 追加: 戦場の構造物と舗装の模様。実寸で貼る（sites.js の worldUV）。色は頂点の色と掛け合わせるので、地はほぼ白に近い灰色
  const grain = (g, n, count, lo, hi, a, size) => { for (let i = 0; i < count; i++) { const k = lo + rnd() * (hi - lo); g.fillStyle = rgba(k, k, k - 4, a); g.fillRect(rnd() * n, rnd() * n, size, size); } };
  const blot = (g, n, count, r0, r1, color) => { for (let i = 0; i < count; i++) { const x = rnd() * n, y = rnd() * n, r = r0 + rnd() * (r1 - r0), a = rnd() * 3; wrap(n, (ox, oy) => { g.fillStyle = color; g.beginPath(); g.ellipse(x + ox, y + oy, r, r * (0.45 + 0.4 * Math.sin(a)), a, 0, 7); g.fill(); }); } };
  const crack = (g, n, count, len, color) => { g.strokeStyle = color; g.lineWidth = 1.2; for (let i = 0; i < count; i++) { let x = rnd() * n, y = rnd() * n; const d = rnd() * 6.3; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < len; k++) { x += Math.cos(d) * 9 + (rnd() - 0.5) * 12; y += Math.sin(d) * 9 + (rnd() - 0.5) * 12; g.lineTo(x, y); } g.stroke(); } };
  const SURF = {
    metal(g, n) {            // 波板: 縦の溝、継ぎ目とびす、さび垂れ
      for (let x = 0; x < n; x += 32) { const gr = g.createLinearGradient(x, 0, x + 32, 0); gr.addColorStop(0, '#a8a8a6'); gr.addColorStop(0.3, '#f0f0ec'); gr.addColorStop(0.6, '#d4d4d0'); gr.addColorStop(1, '#a8a8a6'); g.fillStyle = gr; g.fillRect(x, 0, 32, n); }
      grain(g, n, 2500, 90, 230, 0.25, 2);
      for (const y of [2, n / 2]) { g.fillStyle = 'rgba(50,46,40,0.55)'; g.fillRect(0, y, n, 3); g.fillStyle = 'rgba(255,255,250,0.4)'; g.fillRect(0, y + 3, n, 1); for (let x = 16; x < n; x += 32) { g.fillStyle = 'rgba(60,56,50,0.8)'; g.fillRect(x - 2, y + 7, 4, 4); } }
      for (let i = 0; i < 26; i++) { const x = rnd() * n, y = rnd() < 0.5 ? 4 : n / 2 + 4, l = 20 + rnd() * 80, gr = g.createLinearGradient(0, y, 0, y + l); gr.addColorStop(0, 'rgba(125,70,34,0.5)'); gr.addColorStop(1, 'rgba(125,70,34,0)'); g.fillStyle = gr; g.fillRect(x, y, 2 + rnd() * 5, l); }
    },
    paint(g, n) {            // 塗った鉄骨: 当て板、びす、はがれ
      g.fillStyle = '#dcdcd8'; g.fillRect(0, 0, n, n); grain(g, n, 3000, 130, 250, 0.3, 2);
      for (let i = 0; i <= n; i += n / 2) { g.fillStyle = 'rgba(40,36,30,0.45)'; g.fillRect(0, i - 1, n, 3); for (let x = 12; x < n; x += 40) { g.fillStyle = 'rgba(70,64,56,0.7)'; g.fillRect(x, i + 6, 4, 4); } }
      blot(g, n, 26, 2, 7, 'rgba(120,70,36,0.35)');
      for (let i = 0; i < 20; i++) { const x = rnd() * n, y = rnd() * n, gr = g.createLinearGradient(0, y, 0, y + 70); gr.addColorStop(0, 'rgba(60,48,36,0.3)'); gr.addColorStop(1, 'rgba(60,48,36,0)'); g.fillStyle = gr; g.fillRect(x, y, 2 + rnd() * 3, 70); }
    },
    sack(g, n) {             // 麻袋: 織り目としわ
      g.fillStyle = '#d6d2c6'; g.fillRect(0, 0, n, n);
      for (let i = 0; i < n; i += 4) { g.fillStyle = 'rgba(90,76,50,0.22)'; g.fillRect(i, 0, 1.5, n); g.fillRect(0, i, n, 1.5); }
      grain(g, n, 4000, 110, 250, 0.35, 2); blot(g, n, 30, 5, 18, 'rgba(70,56,32,0.18)'); crack(g, n, 30, 3, 'rgba(80,66,44,0.35)');
    },
    wood(g, n) {             // 板: 板目と継ぎ目（板は横向き）
      for (let y = 0; y < n; y += 32) { const k = 205 + rnd() * 40; g.fillStyle = rgba(k, k - 6, k - 16, 1); g.fillRect(0, y, n, 32); g.fillStyle = 'rgba(45,30,16,0.65)'; g.fillRect(0, y, n, 2); g.fillRect(rnd() * n, y, 3, 32); }
      for (let i = 0; i < 700; i++) { g.fillStyle = 'rgba(80,54,30,0.28)'; g.fillRect(rnd() * n, rnd() * n, 8 + rnd() * 30, 1.5); }
      blot(g, n, 16, 2, 6, 'rgba(60,40,22,0.45)');
    },
    slab(g, n) {             // コンクリートの舗装（1枚の絵に4×4の版）: 目地、油じみ、ひび、タイヤ跡
      g.fillStyle = '#d2d0ca'; g.fillRect(0, 0, n, n);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = 'rgba(' + (rnd() < 0.5 ? '0,0,0,' : '255,255,250,') + rnd() * 0.08 + ')'; g.fillRect(i * n / 4, j * n / 4, n / 4, n / 4); }
      grain(g, n, 9000, 120, 250, 0.3, 2); blot(g, n, 24, 4, 22, 'rgba(40,36,30,0.16)'); blot(g, n, 10, 2, 7, 'rgba(20,18,14,0.4)'); crack(g, n, 9, 7, 'rgba(60,56,48,0.5)');
      for (let i = 0; i <= n; i += n / 4) { g.fillStyle = 'rgba(50,46,40,0.6)'; g.fillRect(i - 1.5, 0, 3, n); g.fillRect(0, i - 1.5, n, 3); }
      for (let k = 0; k < 4; k++) { const x = rnd() * n, y = rnd() * n, r = 90 + rnd() * 160; g.strokeStyle = 'rgba(25,22,18,0.16)'; g.lineWidth = 7; for (const d of [0, 22]) { g.beginPath(); g.arc(x, y, r + d, 0, 1.6); g.stroke(); } }
    },
    asphalt(g, n) {          // 滑走路: 粒、補修の跡、ひび
      g.fillStyle = '#cacaca'; g.fillRect(0, 0, n, n); grain(g, n, 14000, 90, 255, 0.4, 2);
      for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? 'rgba(0,0,0,0.14)' : 'rgba(255,255,255,0.1)'; g.fillRect(rnd() * (n - 90), rnd() * (n - 90), 20 + rnd() * 70, 16 + rnd() * 70); }
      blot(g, n, 14, 4, 16, 'rgba(0,0,0,0.14)'); crack(g, n, 16, 8, 'rgba(30,30,30,0.5)');
    },
    dirt(g, n) {             // 土の道: 小石とわだち（わだちは縦）
      g.fillStyle = '#d0ccc2'; g.fillRect(0, 0, n, n); blot(g, n, 70, 6, 30, 'rgba(70,52,30,0.16)'); grain(g, n, 6000, 90, 255, 0.45, 3);
      for (const x of [n * 0.3, n * 0.7]) { const gr = g.createLinearGradient(x - 40, 0, x + 40, 0); gr.addColorStop(0, 'rgba(50,36,20,0)'); gr.addColorStop(0.5, 'rgba(50,36,20,0.34)'); gr.addColorStop(1, 'rgba(50,36,20,0)'); g.fillStyle = gr; g.fillRect(x - 40, 0, 80, n); }
    }
  };
  function surface(kind) {
    const key = 'f_' + kind;
    if (!cache[key]) { s = 7001 + kind.length * 53 + kind.charCodeAt(0); const [c, g] = canvas(512); SURF[kind](g, 512); cache[key] = c; }
    return tex(cache[key]);
  }
  return { rock, ground, road, crossing, zebra, sidewalk, wall, planks, blades, smoke, scorch, concrete, surface, roadLong };
})();
