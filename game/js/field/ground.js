// 戦車戦 - 地面の質感。色むら・傾きでの材質の混ぜ・道の轍・足元の陰・カメラの近くだけの草と小石
//  見た目だけ。高さ・当たり判定・配置には触らない。戦いの乱数（world.js の rnd）は使わず、ここの模様と草の置き場所は座標から決める
window.TK = window.TK || {};

TK.fieldGround = (function () {
  const LOW = () => TK.lowGfx !== undefined ? TK.lowGfx : matchMedia('(pointer: coarse)').matches;     // スマホは軽い版
  const lin = h => new THREE.Color(h).convertSRGBToLinear();
  const hash = (a, b, c) => { let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const cache = {};
  let owned = [];                                              // build のたびに作る物（次の build で捨てる）

  function canvas(n) { const c = document.createElement('canvas'); c.width = c.height = n; return [c, c.getContext('2d')]; }
  function dataTex(c) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }

  // 大きな色むら用の乱れ（端でつながる。R・G・B は別々の模様）
  function noise() {
    if (!cache.noise) {
      const n = 256, [c, g] = canvas(n), im = g.createImageData(n, n);
      const val = (x, y, f, k) => {
        const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
        const a = hash(i % f, j % f, k), b = hash((i + 1) % f, j % f, k), d = hash(i % f, (j + 1) % f, k), e = hash((i + 1) % f, (j + 1) % f, k);
        return a + (b - a) * su + (d - a) * sv + (a - b - d + e) * su * sv;
      };
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        for (let ch = 0; ch < 3; ch++) {
          let s = 0;
          for (const [f, w] of [[4, 0.5], [9, 0.28], [21, 0.15], [47, 0.07]]) s += val(x / n * f, y / n * f, f, ch * 31 + f) * w;
          im.data[(y * n + x) * 4 + ch] = Math.max(0, Math.min(255, (s - 0.5) * 1.6 * 255 + 128));
        }
        im.data[(y * n + x) * 4 + 3] = 255;
      }
      g.putImageData(im, 0, 0); cache.noise = c;
    }
    return dataTex(cache.noise);
  }
  // 足元の細かい粒（灰色が平ら。小石は左上が明るく右下が暗い）
  function grit() {
    if (!cache.grit) {
      const n = 256, [c, g] = canvas(n);
      g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, n, n);
      let s = 8191; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
      for (let i = 0; i < 9000; i++) { const k = 70 + r() * 116 | 0; g.fillStyle = 'rgba(' + k + ',' + k + ',' + k + ',0.55)'; g.fillRect(r() * n, r() * n, 1 + r() * 2, 1 + r() * 2); }
      for (let i = 0; i < 260; i++) {
        const x = 4 + r() * (n - 8), y = 4 + r() * (n - 8), a = 1.2 + r() * r() * 4;
        g.fillStyle = 'rgba(40,40,40,0.6)'; g.beginPath(); g.ellipse(x - a * 0.7, y - a * 0.4, a, a * 0.75, 0, 0, 7); g.fill();
        g.fillStyle = 'rgba(178,178,178,0.9)'; g.beginPath(); g.ellipse(x, y, a, a * 0.75, 0, 0, 7); g.fill();
        g.fillStyle = 'rgba(225,225,225,0.7)'; g.beginPath(); g.ellipse(x + a * 0.3, y + a * 0.2, a * 0.5, a * 0.35, 0, 0, 7); g.fill();
      }
      cache.grit = c;
    }
    const t = dataTex(cache.grit); t.anisotropy = 4; return t;
  }

  // 建物・岩・木の足元の陰を、戦場全体の1枚に描く
  function mask(obstacles, trees, half, town) {
    const n = LOW() ? 512 : 1024, M = half * 1.3 + 4, k = n / (M * 2), [c, g] = canvas(n);
    g.fillStyle = '#fff'; g.fillRect(0, 0, n, n);
    const px = v => (v + M) * k;
    const blob = (x, z, rx, rz, a) => {
      g.save(); g.translate(px(x), px(z)); g.scale(rx * k, rz * k);
      const gr = g.createRadialGradient(0, 0, 0.3, 0, 0, 1); gr.addColorStop(0, 'rgba(0,0,0,' + a + ')'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(-1, -1, 2, 2); g.restore();
    };
    for (const t of trees) blob(t.x, t.z, 2.3 * t.k, 2.3 * t.k, t.type === 2 ? 0.3 : 0.5);
    for (const o of obstacles) {
      if (o.ghost || o.moveOnly || town && (o.kind === 'jet' || o.kind === 'heli')) continue;      // 舗装の上の機体に四角い染みを出さない
      if (o.kind === 'rock' || o.kind === 'rubble') { blob(o.x, o.z, o.hx * 1.55, o.hz * 1.55, 0.62); continue; }
      const pad = o.kind === 'wall' ? town ? 1.6 : 0.9 : town ? Math.min(6, 1.5 + o.h * 0.4) : 2.2;      // 四角い物: ふちほど薄い枠を重ねる（市街は高い物ほど広く）
      g.fillStyle = 'rgba(0,0,0,0.11)';
      for (let i = 5; i >= 1; i--) { const e = pad * i / 5; g.fillRect(px(o.x - o.hx - e), px(o.z - o.hz - e), (o.hx + e) * 2 * k, (o.hz + e) * 2 * k); }
    }
    g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(0, 0, n, n);      // ふちは必ず白（外へ引き伸ばされないように）
    return { canvas: c, M, n, cast: town ? castShadows(obstacles, n, k, px) : null, data: null, at(x, z) {
      if (!this.data) this.data = g.getImageData(0, 0, n, n).data;
      const i = Math.floor(px(x)), j = Math.floor(px(z));
      return i < 0 || j < 0 || i >= n || j >= n ? 1 : this.data[(j * n + i) * 4] / 255;
    } };
  }

  // 地面の種類ごとの混ぜ方: tint は大きなむらの色味、bare は土の出た所の色と量、rock は急な斜面の量、grit は足元の粒の強さ
  const KIND = {
    grass: { tint: [1.14, 1.04, 0.78], bare: [0x756844, 0.6], rock: 0.8, grit: 0.55 },
    forest: { tint: [1.16, 0.98, 0.78], bare: [0x5a4a30, 0.7], rock: 0.7, grit: 0.6 },
    mud: { tint: [0.9, 0.93, 0.9], bare: [0x4c4430, 0.75], rock: 0.6, grit: 0.55 },
    dirt: { tint: [1.08, 1.0, 0.9], bare: [0x7a6c56, 0.55], rock: 0.6, grit: 0.7 },
    sand: { tint: [1.08, 0.98, 0.88], bare: [0xa4875a, 0.45], rock: 0.45, grit: 0.35 },
    snow: { tint: [0.93, 0.96, 1.04], bare: [0x9ba2a6, 0.4], rock: 0.85, grit: 0.16 }
  };

  // 遊べる範囲の外は霧を頭打ちにして、山並みが見えるようにする（範囲の中の霧は変えない）
  const hazeCap = stage => stage.fog[1] < 500 ? 0.9 : stage.fog[1] < 600 ? 0.8 : 0.68;
  const FOG = `
#ifdef USE_FOG
  float tkF = smoothstep(fogNear, fogFar, vFogDepth);
  tkF = min(tkF, mix(1.0, gCap, smoothstep(gHalf + 8.0, gHalf + 60.0, max(abs(vGw.x), abs(vGw.z)))));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, tkF);
#endif`;
  function haze(m, stage, half) {
    m.onBeforeCompile = sh => {
      sh.uniforms.gHalf = { value: half }; sh.uniforms.gCap = { value: hazeCap(stage) };
      sh.vertexShader = 'varying vec3 vGw;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 tkP = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\ntkP = instanceMatrix * tkP;\n#endif\nvGw = (modelMatrix * tkP).xyz;');
      sh.fragmentShader = 'varying vec3 vGw;\nuniform float gHalf, gCap;\n' + sh.fragmentShader.replace('#include <fog_fragment>', FOG);
    };
    m.customProgramCacheKey = () => 'tkhaze';
    return m;
  }

  // ---- 市街の建物の影: 本物の影はカメラの周りだけなので、遠くの分は太陽の反対側へ伸ばした形を地図に焼き込む
  function castShadows(obstacles, n, k, px) {
    const [c, g] = canvas(n), off = TK.weather.kind.off, dx = -off[0] / off[1], dz = -off[2] / off[1];
    g.fillStyle = '#fff'; g.fillRect(0, 0, n, n);
    g.fillStyle = '#000';
    for (const o of obstacles) {
      if (o.ghost || o.moveOnly || !/^(house|container|hangar|fuel|hesco|berm|tower)$/.test(o.kind)) continue;
      const len = Math.min(30, o.h) * 0.9, sx = dx * len, sz = dz * len, x0 = o.x - o.hx, x1 = o.x + o.hx, z0 = o.z - o.hz, z1 = o.z + o.hz;
      const pts = [];
      for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) pts.push([x, z], [x + sx, z + sz]);
      //  足元と、ずらした足元を包む形（凸包）
      pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const cross = (o2, a, b) => (a[0] - o2[0]) * (b[1] - o2[1]) - (a[1] - o2[1]) * (b[0] - o2[0]);
      const half = list => { const h = []; for (const p of list) { while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
      const hull = half(pts).concat(half(pts.slice().reverse()));
      g.beginPath(); hull.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](px(p[0]), px(p[1]))); g.closePath(); g.fill();
    }
    //  ふちのぼかしは、全部塗ってから1回だけかける（形ごとにかけると読み込みが延びる）
    const [out, o2] = canvas(n);
    o2.fillStyle = '#fff'; o2.fillRect(0, 0, n, n);
    o2.filter = 'blur(1.5px)'; o2.drawImage(c, 0, 0); o2.filter = 'none';
    o2.strokeStyle = '#fff'; o2.lineWidth = 4; o2.strokeRect(0, 0, n, n);
    return out;
  }

  //  焼き込んだ影の中心（本物の影が届く範囲では重ねない）。game.js が太陽の向き先に合わせて動かす
  const focus = { value: new THREE.Vector2() };
  let under = null;                                                // いまの戦場の地面の暗がり（舗装の材質が共に使う）
  const fade = { value: new THREE.Vector2(30, 42) };          // 本物の影から焼き込んだ影へ切り替える距離。太陽が低いと本物の影が遠くまで伸びる
  const CAST = `if (gCastK > 0.0 && abs(vGw.x) < gM && abs(vGw.z) < gM) col *= 1.0 - (1.0 - texture2D(gCast, vec2(vGw.x + gM, gM - vGw.z) / (2.0 * gM)).r) * gCastK * smoothstep(gFade.x, gFade.y, distance(vGw.xz, gFocus));`;

  //  舗装の板は地面の上に重なって暗がりを隠すので、同じ地図を読んで暗くする
  function grounded(m) {
    const u = under;
    if (!u) return m;
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = 'varying vec3 vGw;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGw = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = 'varying vec3 vGw;\nuniform sampler2D gMask, gCast;\nuniform float gM, gCastK;\nuniform vec2 gFocus, gFade;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 col = diffuseColor.rgb;
  if (abs(vGw.x) < gM && abs(vGw.z) < gM) col *= texture2D(gMask, vec2(vGw.x + gM, gM - vGw.z) / (2.0 * gM)).r * 0.75 + 0.25;
  ${CAST}
  diffuseColor.rgb = col;
}`);
    };
    return m;
  }

  // 地面の材質。detail は field/textures.js の地面の模様（repeat 済み）
  function material(o) {
    const { stage, detail, half, shade, ph, path, outer, river, dune } = o, K = KIND[stage.ground] || KIND.grass, low = LOW();
    const maskTex = new THREE.CanvasTexture(shade.canvas), noiseTex = noise(), gritTex = grit();
    owned.push(maskTex, noiseTex, gritTex);
    const castTex = shade.cast ? new THREE.CanvasTexture(shade.cast) : null;
    if (castTex) owned.push(castTex);
    // 明るい地面（雪・砂。themes.js で色だけ変えた戦場も含む）の外周は、ふだんは岩肌の山。戦いによっては（dune）なだらかな雪山・砂山にする
    const lo = lin(stage.low), pale = 0.21 * lo.r + 0.72 * lo.g + 0.07 * lo.b > 0.28, calm = !!(dune && (stage.snowy || stage.ground === 'sand' || pale));
    const rain = TK.weather.now === 'rain';
    const u = {
      gCast: { value: castTex || maskTex }, gFocus: focus, gFade: fade, gCastK: { value: castTex ? { clear: 0.42, dusk: 0.45, night: 0.14 }[TK.weather.now] || 0.12 : 0 },
      gMask: { value: maskTex }, gNoise: { value: noiseTex }, gGrit: { value: gritTex }, gM: { value: shade.M },
      gTint: { value: new THREE.Vector3(...K.tint) }, gBare: { value: lin(K.bare[0]) }, gBareK: { value: K.bare[1] * (stage.town ? 0.6 : 1) },
      gRock: { value: lin(stage.rock) }, gRockK: { value: K.rock }, gGritK: { value: K.grit },
      gPath: { value: lin(stage.track || 0x8a7552) }, gPathK: { value: path ? 1 : 0 }, gPh: { value: ph },
      gHalf: { value: half }, gCap: { value: outer ? calm && stage.ground === 'sand' ? 0.78 : hazeCap(stage) : 1 }, gOuter: { value: outer ? 1 : 0 },
      gCliff: { value: lin(stage.rock).lerp(lin(stage.snowy ? 0x50565e : stage.dunes || stage.ground === 'sand' ? 0x9a6a3c : 0x6a5640), 0.5) },
      gVeg: { value: stage.snowy ? lin(0xf0f4f8) : stage.dunes || calm ? lin(stage.high) : lin(stage.town ? 0x55584a : stage.leaf || stage.low).lerp(lin(stage.low), 0.55) },
      gSky: { value: lin(TK.weather.look(stage).sky).multiplyScalar(rain ? 1.7 : 1) }, gWet: { value: rain ? 1 : stage.marsh || stage.bogs || stage.town || river ? 0 : stage.ground === 'mud' ? 0.9 : stage.ground === 'forest' ? 0.5 : 0 },
      gPud: { value: rain ? 0.62 : stage.ground === 'forest' ? 0.81 : 0.71 },                            // 森の水たまりはごくまれに
      gMud: { value: stage.marsh || stage.bogs ? 1 : 0 }, gMudC: { value: lin(0x4a3b26) }, gWater: { value: -0.55 },   // 沼地の泥（gWater は world.js の水面）
      gCalm: { value: calm ? 1 : 0 }                       // 1 なら明暗と筋を抑えたなだらかな山
    };
    fade.value.set(30, 42); if (TK.weather.now === 'dusk') fade.value.set(75, 100);
    under = castTex ? { gMask: u.gMask, gCast: u.gCast, gM: u.gM, gCastK: u.gCastK, gFocus: u.gFocus, gFade: u.gFade } : null;
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: detail, roughness: 1 });
    m.userData.calm = calm;
    m.defines = low ? { TK_LOW: 1 } : {};
    m.customProgramCacheKey = () => 'tkground' + (low ? 1 : 0);
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, u);
      const swap = (src, a, b) => { if (!src.includes(a)) console.warn('ground shader: ' + a); return src.replace(a, a + b); };
      sh.vertexShader = 'varying vec3 vGw;\nvarying vec3 vGn;\n' + swap(sh.vertexShader, '#include <begin_vertex>', '\nvGw = (modelMatrix * vec4(transformed, 1.0)).xyz; vGn = normal;');
      sh.fragmentShader = 'varying vec3 vGw;\nvarying vec3 vGn;\nuniform sampler2D gMask, gCast, gNoise, gGrit;\nuniform float gCastK;\nuniform vec2 gFocus, gFade;\nuniform float gM, gBareK, gRockK, gGritK, gPathK, gPh, gHalf, gCap, gWet, gOuter, gPud, gMud, gWater, gCalm;\nuniform vec3 gTint, gBare, gRock, gPath, gCliff, gVeg, gSky, gMudC;\nfloat tkWet = 0.0;\n'
        + swap(sh.fragmentShader, '#include <color_fragment>', `
{
  vec2 w = vGw.xz;
  float near = 1.0 - smoothstep(22.0, 85.0, length(vViewPosition));
  vec3 m1 = texture2D(gNoise, w / 190.0).rgb, m2 = texture2D(gNoise, w.yx / 53.0 + 0.37).rgb, m3 = texture2D(gNoise, w / 14.0 + 0.11).rgb;
  vec3 t0 = texture2D(map, vUv).rgb;
  vec3 t1 = texture2D(map, mat2(0.8, 0.6, -0.6, 0.8) * vUv * 0.37 + 0.5).rgb;
  vec3 col = vColor.rgb * mix(t0, t1, smoothstep(0.35, 0.65, m2.g));
  float gr = texture2D(gGrit, vUv * 2.9).g;
  col *= 1.0 + (m1.r - 0.5) * 0.30 + (m2.r - 0.5) * 0.22 + (m3.r - 0.5) * 0.16;
  col *= mix(vec3(1.0), gTint, smoothstep(0.45, 0.72, m1.g));
  float bare = smoothstep(0.60, 0.74, m2.b + (m3.g - 0.5) * 0.5) * gBareK;
  col = mix(col, gBare * (0.35 + 0.7 * t0.g) , bare);
  float rock = smoothstep(0.025, 0.11, 1.0 - normalize(vGn).y + (m3.b - 0.5) * 0.05) * gRockK;
  col = mix(col, gRock * (0.35 + 1.1 * texture2D(gGrit, w / 9.0).g), rock);
  float onPath = 0.0;
  if (gPathK > 0.0) {                                    // 土の道と2本の轍（道筋は world.js の pathAt と同じ式）
    float d = abs(w.x - (sin(w.y * 0.011 + gPh) * 60.0 + sin(w.y * 0.031) * 12.0)) + (m3.g - 0.5) * 1.6;
    float road = smoothstep(4.0, 2.4, d) * (1.0 - smoothstep(gHalf - 6.0, gHalf + 14.0, abs(w.y)));
    onPath = road;
    if (road > 0.0) {
      col = mix(col, gPath * (0.45 + 0.9 * texture2D(gGrit, vUv * 1.3).g), road * 0.82);
      float rut = smoothstep(0.62, 0.2, abs(d - 1.35)) * road;
      col *= 1.0 - rut * (0.2 + 0.1 * near * step(0.5, fract(w.y * 2.2)));
    }
  }
  float patchD = smoothstep(0.56, 0.66, m2.r + (m3.r - 0.5) * 0.35);          // 草の濃い塊と、乾いた塊
  float patchL = smoothstep(0.58, 0.70, m1.b + (m3.g - 0.5) * 0.4);
  col *= 1.0 - 0.2 * patchD;
  col = mix(col, col * gTint * 1.22, patchL * 0.8);
  col *= 1.0 + clamp((m2.r - texture2D(gNoise, (w.yx + vec2(3.0, 5.0)) / 53.0 + 0.37).r) * 1.6, -0.16, 0.16);    // ゆるい盛り上がりの陰影
  col *= 1.0 + dot(normalize(vGn).xz, vec2(0.86, 0.5)) * 0.9;                   // 本当の起伏の向きを少し強める
  if (gWet > 0.0) {                                                             // 水たまり（空の色を映す浅い所）
    float pud = smoothstep(gPud, gPud + 0.04, texture2D(gNoise, w / 31.0 + 0.6).g + (m3.b - 0.5) * 0.3) * smoothstep(0.996, 0.999, normalize(vGn).y) * gWet;
    col = mix(col, col * 0.55, smoothstep(0.0, 0.5, pud));
    tkWet = smoothstep(0.4, 0.9, pud);
    col = mix(col, gSky * 0.32, tkWet * 0.55);
  }
  if (gMud > 0.0) {                                       // 沼地: どろどろの泥と濡れた土、濁った小さな水たまり（本物の水面より茶色い）
    float shore = smoothstep(gWater + 1.1, gWater + 0.15, vGw.y);
    float blot = smoothstep(0.47, 0.64, texture2D(gNoise, w / 39.0 + 0.15).r + (m3.g - 0.5) * 0.5);
    float mud = max(blot, shore) * (1.0 - rock) * (1.0 - onPath * 0.75);      // 道は見分けられるように泥を薄く
    float churn = texture2D(gNoise, vec2(w.x / 6.0 + m3.b, w.y / 17.0)).g;          // こね返されたむら
    col = mix(col, gMudC * (0.55 + 0.8 * gr) * (0.7 + 0.6 * churn), mud * 0.8);
    float pud = smoothstep(0.60, 0.66, texture2D(gNoise, w / 19.0 + 0.6).g + (m3.b - 0.5) * 0.35) * mud * smoothstep(0.985, 0.997, normalize(vGn).y);
    col = mix(col, gMudC * 0.6 + gSky * 0.08, pud * 0.85);
    tkWet = max(pud, mud * 0.4);
  }
  col *= 1.0 + (gr - 0.5) * gGritK * near * (1.0 - tkWet);
  #ifndef TK_LOW
    float h1 = texture2D(map, vUv + vec2(0.0043, -0.0025)).g;      // 太陽の側との明るさの差で凹凸を出す
    col *= 1.0 + clamp(t0.g - h1, -0.25, 0.25) * 0.8 * near * (1.0 - bare);
  #endif
  if (abs(w.x) < gM && abs(w.y) < gM) col *= texture2D(gMask, vec2(w.x + gM, gM - w.y) / (2.0 * gM)).r * 0.85 + 0.15;
  ${CAST}
  float out_ = smoothstep(gHalf + 3.0, gHalf + 28.0, max(abs(w.x), abs(w.y))) * gOuter;
  if (out_ > 0.0) {                                       // 外周の山: 横から貼った地層・崖の筋・斜面の植生
    vec3 n3 = normalize(vGn);
    float side = abs(n3.x) > abs(n3.z) ? w.y : w.x;
    float warp = texture2D(gNoise, w / 431.0 + 0.53).r;           // 横の位置を大きくゆがめ、周期の違う模様を重ねて繰り返しを隠す
    side += (warp - 0.5) * 28.0;          // ゆがめすぎると模様が横に流れて見える
    float wob = mix(texture2D(gNoise, vec2(side / 173.0, vGw.y / 90.0)).r, texture2D(gNoise, vec2(side / 317.0 + 0.41, vGw.y / 143.0)).b, 0.5);
    float fine = mix(texture2D(gNoise, vec2(side / 37.0, vGw.y / 37.0) + 0.2).g, texture2D(gNoise, vec2(side / 67.0, vGw.y / 43.0) + 0.6).r, 0.5);
    wob = clamp(0.5 + (wob - 0.5) * 1.4, 0.0, 1.0); fine = clamp(0.5 + (fine - 0.5) * 1.4, 0.0, 1.0);   // 平均で弱まる明暗を戻す
    float amp = 1.0 - 0.75 * gCalm;
    float band = sin(vGw.y * 0.34 + wob * 11.0) * 0.6 + sin(vGw.y * 0.83 + fine * 7.0 + warp * 9.0) * 0.4;
    float grain = mix(texture2D(gGrit, vec2(side, vGw.y) / 19.0).g, texture2D(gGrit, vec2(side * 0.8 + vGw.y * 0.6, vGw.y * 0.8 - side * 0.6) / 43.0).g, 0.5);
    grain = 0.5 + (grain - 0.5) * 1.4;
    vec3 rk = gCliff * (0.95 + 0.26 * band * amp) * mix(1.0, 0.5 + grain, amp) * mix(1.0, 0.82 + 0.36 * warp, gCalm);
    float gully = texture2D(gNoise, vec2(side / 89.0, vGw.y / 330.0) + 0.7).b * 0.6 + texture2D(gNoise, vec2(side / 229.0, vGw.y / 410.0) + 0.1).r * 0.4;
    rk *= 1.0 + (smoothstep(0.41, 0.59, gully) - 0.5) * 0.5 * amp;
    float soft = 0.24 + 0.3 * gCalm;
    float veg = smoothstep(0.74 - soft * 0.5, 0.74 + soft * 0.5, n3.y + (fine - 0.5) * 0.75 * amp + (wob - 0.5) * 0.4 - max(0.0, vGw.y - 70.0) * 0.004);
    float spot = mix(texture2D(gNoise, w / 71.0).b, texture2D(gNoise, w / 197.0 + 0.3).g, 0.5);
    vec3 gv = gVeg * mix(0.55 + 0.9 * spot, 0.92 + 0.16 * spot, gCalm) * mix(0.9 + 0.2 * t1.g, 1.0, gCalm);      // 地面の模様は繰り返しが目立つので弱く
    rk = mix(rk, gv, 0.45 * gCalm);                        // 雪と砂は岩肌と地の色の差を縮める
    col = mix(col, mix(rk, gv, veg), out_);
  }
  diffuseColor.rgb = col;
}`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.22, tkWet);').replace('#include <fog_fragment>', FOG);
    };
    return m;
  }

  // ---- カメラの近くだけの草と小石。升目ごとに座標から置き場所を決め、升をまたいだときだけ並べ直す
  function near(group, ground, o) {
    const { stage, half, height, shade, water, onRoad } = o, low = LOW();
    const CELL = 7, R = low ? 24 : 38, snowy = !!stage.snowy, sand = stage.ground === 'sand', town = !!stage.town;
    if (stage.cityMap) return;                                     // 実在の駅前は舗装が多いので置かない
    const tuftN = Math.round((town ? 1 : sand ? 1.5 : snowy ? 1.5 : 16) * (low ? 0.6 : 1)), stoneN = low ? 2 : sand ? 6 : 4;
    const cells = Math.ceil(Math.PI * (R / CELL + 1) ** 2);
    const uni = { gFocus: { value: new THREE.Vector2() }, gR: { value: R } };
    const fade = m => {                                            // 遠い株は地面へ縮めて消す（急に現れないように）
      m.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, uni);
        sh.vertexShader = 'uniform vec2 gFocus;\nuniform float gR;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed *= 1.0 - smoothstep(gR * 0.65, gR, distance(instanceMatrix[3].xz, gFocus));');
      };
      m.customProgramCacheKey = () => 'tknear';
      return m;
    };
    // 草の株: 細い葉を7枚
    const pos = [], nor = [], col = [];
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + hash(i, 1, 5), r = hash(i, 2, 5) * 0.22, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.17 + hash(i, 3, 5) * 0.2, wx = Math.cos(a + 1.57) * 0.028, wz = Math.sin(a + 1.57) * 0.028;
      pos.push(x - wx, 0, z - wz, x + wx, 0, z + wz, x * 1.9, h, z * 1.9);
      for (let v = 0; v < 3; v++) { nor.push(0, 1, 0); const k = v === 2 ? 1.3 : 0.75; col.push(k, k, k); }
    }
    const tuft = new THREE.BufferGeometry();
    tuft.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tuft.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); tuft.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const stone = new THREE.IcosahedronGeometry(1, 0);
    const grassC = lin(snowy ? 0x8a7c58 : sand ? 0x8c7a48 : stage.ground === 'forest' ? 0x56602c : stage.low).multiplyScalar(snowy || sand ? 1 : 1.15);
    const stoneC = lin(stage.rock).multiplyScalar(snowy ? 2.4 : 1);
    const mk = (geo, mat, count) => {
      const m = new THREE.InstancedMesh(geo, fade(mat), count); m.frustumCulled = false; m.receiveShadow = true; m.count = 0;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(m); return m;
    };
    const grass = mk(tuft, new THREE.MeshStandardMaterial({ color: grassC, vertexColors: true, roughness: 1, side: THREE.DoubleSide }), cells * tuftN);
    const stones = mk(stone, new THREE.MeshStandardMaterial({ color: stoneC, roughness: 1, flatShading: true }), cells * stoneN);
    const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
    let lastX = 1e9, lastZ = 1e9;
    function fill(cx, cz) {
      let ng = 0, ns = 0;
      const span = Math.ceil(R / CELL);
      for (let i = cx - span; i <= cx + span; i++) for (let j = cz - span; j <= cz + span; j++) {
        if (Math.hypot(i - cx, j - cz) > R / CELL + 0.5) continue;
        const clump = hash(i, j, 77);                                // 升ごとに草の多い少ないを付ける
        for (let k = 0; k < tuftN + stoneN; k++) {
          const isStone = k >= tuftN, x = (i + hash(i, j, k * 4)) * CELL, z = (j + hash(i, j, k * 4 + 1)) * CELL, a = hash(i, j, k * 4 + 2), b = hash(i, j, k * 4 + 3);
          if (!isStone && a > 0.3 + clump) continue;
          if (Math.abs(x) > half + 25 || Math.abs(z) > half + 25 || shade.at(x, z) < 0.75 || onRoad(x, z)) continue;
          const y = height(x, z);
          if (water !== null && y < water + 0.1) continue;
          Q.setFromAxisAngle(UP, a * 6.3);
          if (isStone) {
            if (stones.count >= stones.instanceMatrix.count) continue;
            const s = 0.04 + b * b * b * 0.17;
            stones.setMatrixAt(ns++, M4.compose(P.set(x, y + s * 0.15, z), Q, S.set(s * 1.3, s * 0.65, s)));
          } else {
            const s = 0.7 + b * 0.8;
            grass.setMatrixAt(ng++, M4.compose(P.set(x, y - 0.02, z), Q, S.set(s, s, s)));
          }
        }
      }
      grass.count = ng; stones.count = ns;
      grass.instanceMatrix.needsUpdate = stones.instanceMatrix.needsUpdate = true;
    }
    // 並べ直しは次の描画から効くので、最初の1回だけ戦場の中央で作っておく
    ground.onBeforeRender = (r, s, camera) => {
      camera.getWorldDirection(dir);
      const L = Math.hypot(dir.x, dir.z) || 1, x = camera.position.x + dir.x / L * R * 0.45, z = camera.position.z + dir.z / L * R * 0.45;
      uni.gFocus.value.set(x, z);
      const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
      if (cx !== lastX || cz !== lastZ) { lastX = cx; lastZ = cz; fill(cx, cz); }
    };
    fill(0, 0);
  }

  // ---- 根元と軒下の暗がり（影の代わり。三角形も描画の回数も増やさない）
  //  merge の list に ao: [根元の高さ, 暗くする幅] と eave: 軒の高さ を付けると、その値を頂点に持たせる。
  //  値は高さの1次式なので、頂点が上下の端にしか無い大きな面でも正しく補間される。属性が無い形は暗くならない
  function shaded(m) {
    m.onBeforeCompile = sh => {
      sh.vertexShader = 'attribute vec2 shade;\nvarying vec2 vShade;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvShade = shade;');
      sh.fragmentShader = 'varying vec2 vShade;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n{ vec2 k = clamp(vShade, 0.0, 1.0); diffuseColor.rgb *= (1.0 - 0.55 * k.x * (0.4 + 0.6 * k.x)) * (1.0 - 0.55 * k.y); }');
    };
    return m;
  }

  // 形をまとめて1つにする（描画の回数を減らす）。list: [{ g, c(色), m(置き方), flat(面ごとの法線), uv([u,v] に固定) }]
  function merge(list) {
    const pos = [], nor = [], uv = [], col = [], shade = [], dark = list.some(q => q.ao || q.eave !== undefined);
    for (const it of list) {
      let g = it.g.index ? it.g.toNonIndexed() : it.g.clone();
      if (it.m) g.applyMatrix4(it.m);
      if (it.flat) g.computeVertexNormals();
      const p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv, c = it.c;
      for (let i = 0; i < p.count; i++) {
        pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i));
        uv.push(it.uv ? it.uv[0] : t ? t.getX(i) : 0, it.uv ? it.uv[1] : t ? t.getY(i) : 0);
        col.push(c ? c.r : 1, c ? c.g : 1, c ? c.b : 1);
        if (dark) shade.push(it.ao && n.getY(i) < 0.7 ? 1 - (p.getY(i) - it.ao[0]) / it.ao[1] : 0, it.eave !== undefined && n.getY(i) < 0.7 ? 1 - (it.eave - p.getY(i)) / 1 : 0);      // 上を向いた面は暗くしない
      }
      g.dispose(); it.g.dispose();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    if (dark) g.setAttribute('shade', new THREE.Float32BufferAttribute(shade, 2));
    return g;
  }

  function dispose() { for (const t of owned) t.dispose(); owned = []; }

  return { mask, material, near, merge, shaded, grounded, focus, dispose, hash, haze, noise };
})();
