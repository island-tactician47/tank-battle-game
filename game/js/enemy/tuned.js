// 調整で決まった数字（ai-loop/tune.py apply が書く。手で直さない）
(function () {
  const T = {};
  for (const [group, list] of Object.entries(T)) for (const [name, values] of Object.entries(list)) {
    const box = group === 'persona' ? TK.PERSONAS[name] : group === 'rules' ? TK.PERSONA_RULES[name] : TK.TEAMWORK[name];
    for (const [k, x] of Object.entries(values)) if (k === 'roles') box.roles = Object.entries(x).flatMap(([r, n]) => Array(n).fill(r)); else box[k][0] = x;
  }
})();
