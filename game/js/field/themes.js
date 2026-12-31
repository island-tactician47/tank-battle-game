// 戦場の見た目の特色（2026-12-30）: 同じ地形でも、戦場ごとに空・霧・地面の色を変える。
//  対戦の戦場は1つずつ決まった特色、防衛線と侵攻戦は出撃のたびに選ぶ（侵攻戦は壁と門の配置も変わる）。全部読み込み時に登録するので、通信の相手も同じ名前で開ける
window.TK = window.TK || {};
(function () {
  const T = {
    dusk: { sky: 0xd98a63, fog: [200, 850], sun: 0xffb070, low: 0x5a4a34, high: 0x8a6a48, rock: 0x6a5448 },
    snow: { sky: 0xc9d6e2, fog: [180, 760], sun: 0xf4f8ff, low: 0xc4ccd2, high: 0xe9eef2, rock: 0x8a9098, track: 0x9a9c9e },
    sand: { sky: 0xe7cf9e, fog: [240, 950], sun: 0xfff0c8, low: 0xb89a62, high: 0xd6bd84, rock: 0x93754e, track: 0xa88a58 },
    red: { sky: 0xc9a08a, fog: [220, 850], sun: 0xffe0c0, low: 0x8a4a32, high: 0xae6a46, rock: 0x6c3e30, track: 0x9a5c40 },
    mist: { sky: 0x93a59a, fog: [90, 520], sun: 0xdfe8da, low: 0x34482c, high: 0x52663c, rock: 0x565c50 },
    dawn: { sky: 0xb7b4d8, fog: [220, 900], sun: 0xf6e6ff, low: 0x4c5a48, high: 0x74785c, rock: 0x646070 },
    noon: { sky: 0x86bdea, fog: [320, 1200], sun: 0xfff8e6, low: 0x4f7a34, high: 0x86a04c, rock: 0x77705e },
    night: { sky: 0x3a4660, fog: [160, 700], sun: 0xaebfe8, low: 0x2c3428, high: 0x444a38, rock: 0x3c3e48 }
  };
  const names = Object.keys(T);
  let n = 0;
  // 対戦の戦場: 街と沼はそのまま。ほかは順に特色を割り当てる（元の見た目のままの戦場も残す）
  for (const list of [TK.ZONE_MAPS, TK.BEACON_MAPS, TK.CORE_MAPS]) for (const m of list) {
    const s = TK.STAGES[m.id];
    if (!m.wide || !s || s.town || s.plan || s.longTown || s.marsh || /雪|市街|泥|沼|砂|森/.test(s.name)) continue;
    const t = T[names[n++ % (names.length + 1)]];
    if (t) TK.STAGES[m.id] = Object.assign({}, s, t);
  }
  TK.FIELD_VARIANTS = {};
  // 川: z は流れの位置、half は半分の幅、bridges は橋の中心の x、bw は橋の半分の幅
  const RIVERS = {
    hold: [{ z: 145, half: 14, bridges: [-150, 0, 150], bw: 18 }, { z: 25, half: 12, bridges: [-90, 0, 90], bw: 18 }],
    assault: [-145, 20, 210].map(z => ({ z, half: 13, bridges: [-70, 0, 70], bw: 17 }))
  };
  for (const mode of ['hold', 'assault']) {
    const base = TK.STAGES[mode + '_field'];
    TK.FIELD_VARIANTS[mode] = [mode + '_field'].concat(names.map((k, i) => {
      const id = mode + '_field_' + i;
      TK.STAGES[id] = Object.assign({}, base, T[k], { layout: (i + 1) % 3 });
      return id;
    }));
    // 地形が違う地図: 川（橋だけ渡れる。mission/front.js）と市街（field/field_maps.js）。色違いに埋もれないように、抽選の半分より多くする
    for (const [kind, extra] of [['river', { rivers: RIVERS[mode] }], ['city', { fieldMap: mode + '_city', layout: 0, grass: 120, nav: [4, 3.5] }]]) {
      const ids = [null, 'dusk', 'snow'].map((theme, i) => {
        const id = mode + '_field_' + kind + '_' + i;
        TK.STAGES[id] = Object.assign({}, base, theme ? T[theme] : {}, extra);
        return id;
      });
      TK.FIELD_VARIANTS[mode].push(...ids, ...ids);
    }
  }
})();
