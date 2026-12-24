// 戦車戦 - 40面の大和の形の読み込みと表示（艦隊戦の書き出しをそのまま使う）
//  軽い版 models/ships/light/yamato.js（GLB、約1.6万三角形）をまず出し、高品質版 models/ships/full/yamato.js（約43万三角形）が
//  読めたら差し替える。どちらも読めないときは箱で組んだ仮の形にする
//  艦の座標は 前方 +X、上 +Y、右舷 +Z、原点は艦の中央の喫水線、単位 m
window.TK = window.TK || {};

// 寸法と主砲塔の位置（公開資料の概数。一部は推定）
TK.YAMATO = { id: 'yamato', L: 263, B: 38.9,
  turrets: [{ node: 'turret_1', pos: [50, 8.333], rot: -0.10472 }, { node: 'turret_2', pos: [27.5, 11.8], rot: -0.10472 }, { node: 'turret_3', pos: [-62.5, 9.1], rot: 3.28122 }] };


TK.ship = (function () {
  const cache = {};                 // 艦ID → { light: Group|null, full: [{name, geo, pos, rot}]|null }

  function script(src) {
    return new Promise(ok => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = () => { s.remove(); ok(true); };
      s.onerror = () => { s.remove(); ok(false); };
      document.head.appendChild(s);
    });
  }

  // ---- 軽い版（GLB）
  async function loadLight(id) {
    if (!(await script('models/ships/light/' + id + '.js')) || !window.FL || !FL.GLB[id] || !THREE.GLTFLoader) return null;
    const bin = Uint8Array.from(atob(FL.GLB[id]), c => c.charCodeAt(0)).buffer;
    delete FL.GLB[id];
    const gltf = await new Promise((ok, ng) => new THREE.GLTFLoader().parse(bin, '', ok, ng)).catch(() => null);
    if (!gltf) return null;
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.1 });
    gltf.scene.traverse(o => { if (o.isMesh) { o.material = mat; o.castShadow = o.receiveShadow = true; } });
    return gltf.scene.children[0];
  }

  // ---- 高品質版（meshoptimizer 圧縮、頂点12バイト: 位置 Int16×3 cm と材質番号、法線 Int8×3 と陰）
  function fullMaterial(head) {
    const col = [], par = [];
    for (let i = 0; i < 40; i++) {
      const m = head.mats[i] || head.mats[0];
      col.push(new THREE.Vector4(m[1], m[2], m[3], m[4]));                                  // 色（リニア）、粗さ
      par.push(new THREE.Vector4(m[5], m[6], m[7], m[0].startsWith('hull') ? 1 : m[0].startsWith('teak') || m[0].startsWith('hinoki') ? 2 : 0));   // 金属、汚れ、さび、種類
    }
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 1 });
    mat.customProgramCacheKey = () => 'tk-ship-full';
    mat.onBeforeCompile = s => {
      s.uniforms.uCol = { value: col }; s.uniforms.uPar = { value: par };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aMat;\nattribute float aAo;\nflat varying int vMat;\nvarying float vAo;\nvarying vec3 vS;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat = int(aMat + 0.5); vAo = aAo; vS = position * 0.01;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nflat varying int vMat; varying float vAo; varying vec3 vS;\nuniform vec4 uCol[40]; uniform vec4 uPar[40];\n' +
        'float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}\n' +
        'float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);float a=mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y);float b=mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y);return mix(a,b,f.z);}\n')
        .replace('#include <color_fragment>', [
          'vec4 sc = uCol[vMat], sp = uPar[vMat]; vec3 col = sc.rgb * 1.9;',
          'if (sp.w > 1.5) { col = mix(vec3(0.30,0.22,0.12), vec3(0.19,0.13,0.07), vn(vec3(vS.x*0.15, vS.y*3.0, vS.z*2.4))); }',
          'else if (sp.y > 0.0) {',
          '  col *= 0.8 + 0.4 * vn(vS * 0.12);',
          '  col = mix(col, col * 0.55, smoothstep(0.55, 0.8, vn(vec3(vS.x * 0.9, vS.y * 0.08, vS.z * 0.9))) * sp.y);',
          '  col = mix(col, vec3(0.13, 0.05, 0.02), smoothstep(0.68, 0.85, vn(vec3(vS.x * 1.3, vS.y * 0.1, vS.z * 1.3) + 9.0)) * sp.z);',
          '}',
          'if (sp.w > 0.5 && sp.w < 1.5) col = mix(vec3(0.16, 0.025, 0.018), col, smoothstep(0.55, 0.65, vS.y));      // 水線の下は赤',
          'diffuseColor.rgb = col;'].join('\n'))
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = sc.w;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = sp.x * 0.5;')
        .replace('#include <aomap_fragment>', 'float ao = clamp(pow(max(vAo, 0.0), 0.75) * 1.12, 0.08, 1.0); if (sp.w > 0.5 && sp.w < 1.5) ao = max(ao, 0.8);\n' +
          'reflectedLight.indirectDiffuse *= ao; reflectedLight.directDiffuse *= mix(0.55, 1.0, ao);');
    };
    return mat;
  }
  async function loadFull(id) {
    if (typeof MeshoptDecoder === 'undefined' || !(await script('models/ships/full/' + id + '.js')) || !FL.FULL[id]) return null;
    await MeshoptDecoder.ready;
    const f = FL.FULL[id], bin = Uint8Array.from(atob(f.data), c => c.charCodeAt(0));
    delete FL.FULL[id];
    const mat = fullMaterial(f.head);
    let at = 0;
    const nodes = f.head.nodes.map(n => {
      const v = new Uint8Array(n.nv * 12), ix = new Uint8Array(n.ni * 4);
      MeshoptDecoder.decodeVertexBuffer(v, n.nv, 12, bin.subarray(at, at += n.v));
      MeshoptDecoder.decodeIndexBuffer(ix, n.ni, 4, bin.subarray(at, at += n.i));
      const g = new THREE.BufferGeometry(), src = new Uint32Array(v.buffer), pa = new Uint32Array(n.nv * 2), na = new Uint32Array(n.nv);
      for (let i = 0; i < n.nv; i++) { pa[i * 2] = src[i * 3]; pa[i * 2 + 1] = src[i * 3 + 1]; na[i] = src[i * 3 + 2]; }
      const a = new THREE.InterleavedBuffer(new Int16Array(pa.buffer), 4), b = new THREE.InterleavedBuffer(new Int8Array(na.buffer), 4);
      g.setAttribute('position', new THREE.InterleavedBufferAttribute(a, 3, 0, false));
      g.setAttribute('aMat', new THREE.InterleavedBufferAttribute(a, 1, 3, false));
      g.setAttribute('normal', new THREE.InterleavedBufferAttribute(b, 3, 0, true));
      g.setAttribute('aAo', new THREE.InterleavedBufferAttribute(b, 1, 3, true));
      g.setIndex(new THREE.BufferAttribute(new Uint32Array(ix.buffer), 1));
      g.computeBoundingSphere();
      return { name: n.name, geo: g, mat, pos: n.pos, rot: n.rot };
    });
    return nodes;
  }

  // ---- 読めないときの仮の形（船体・艦橋・煙突・主砲塔）
  function fallback(spec) {
    const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x5f666d, roughness: 0.8 });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(spec.L, 10, spec.B), m); hull.position.y = 3; g.add(hull);
    const tower = new THREE.Mesh(new THREE.BoxGeometry(14, 30, 9), m); tower.position.set(2, 23, 0); g.add(tower);
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(4, 5, 16, 12), m); funnel.position.set(-28, 22, 0); funnel.rotation.z = 0.3; g.add(funnel);
    g.name = 'fallback';
    for (const t of spec.turrets) {
      const tr = new THREE.Group(); tr.name = t.node; tr.position.set(t.pos[0], t.pos[1], 0); tr.rotation.y = t.rot;
      const body = new THREE.Mesh(new THREE.BoxGeometry(18, 4.4, 18), m); body.position.y = 2.2; tr.add(body);
      for (const z of [-3, 0, 3]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 22, 8).rotateZ(Math.PI / 2), m); b.position.set(15, 3, z); tr.add(b); }
      g.add(tr);
    }
    g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    return g;
  }

  // 艦を1隻作る。戻り値の root を場面に置き、turret(i) で砲塔の Object3D を得る。高品質版は読めたら自動で差し替える
  function create(spec) {
    const root = new THREE.Group();
    const view = { root, turrets: [], quality: 'fallback' };
    const c = cache[spec.id] || (cache[spec.id] = {});
    const use = (obj, quality) => {
      for (const o of root.children.slice()) root.remove(o);
      root.add(obj); view.quality = quality;
      view.turrets = spec.turrets.map(t => obj.getObjectByName(t.node));
    };
    use(fallback(spec), 'fallback');
    (async () => {
      if (c.light === undefined) c.light = await loadLight(spec.id);
      if (c.light && view.quality === 'fallback') use(c.light.clone(), 'light');
      if (c.full === undefined) c.full = await loadFull(spec.id);
      if (c.full) {
        const g = new THREE.Group();
        for (const n of c.full) {
          const m = new THREE.Mesh(n.geo, n.mat); m.scale.setScalar(0.01); m.castShadow = m.receiveShadow = true;
          if (n.pos) { const p = new THREE.Group(); p.name = n.name; p.position.set(n.pos[0], n.pos[1], n.pos[2]); p.rotation.y = n.rot || 0; p.add(m); g.add(p); }
          else { m.name = n.name; g.add(m); }
        }
        use(g, 'full');
      }
      view.ready = true;
    })();
    return view;
  }

  // material: 高品質版と同じ塗装・汚れ・さびの材質（車台にも使う）
  return { create, material: fullMaterial };
})();
