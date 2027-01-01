# 書き出した車両の形で、本体から離れて浮いている部品（機銃・アンテナ・発煙筒・リベットなど）を、いちばん近い面まで寄せる
#   python scripts/seat.py [--dry] [id…]   （render/ で実行。numpy と scipy が要る。Blender の外の Python で、書き出しの後に回す）
#   id を省くと SEAT の車両。2回かけても変わらない。元は陸海戦線の tools/heli/seat.py。履帯の組や側面の長い板（2.6m 以上）は動かさない
import base64, json, re, sys
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
sys.path.append(str(Path(__file__).resolve().parents[2] / 'game' / 'tools'))
from near_pack import pack, unpack      # 近景モデルは詰めて置いてある

TOL, SINK, LONG = 0.03, 0.008, 2.6      # これより近ければ付いているとみなす・めり込ませる量・動かさない長さ（m）
GROUPS = [('hull',), ('turret', 'gun', 'barrel')]
dec = lambda s, t: np.frombuffer(base64.b64decode(s), t)


def scatter(t, lab):
    """三角形の面の上に約3cm おきに点をまく"""
    e = np.max([np.linalg.norm(t[:, a] - t[:, b], axis=1) for a, b in ((0, 1), (1, 2), (0, 2))], axis=0)
    n = np.clip(np.ceil(e / 0.03), 1, 120).astype(int)
    P, Q = [], []
    for r in np.unique(n):
        s = np.where(n == r)[0]
        a, b = np.meshgrid(np.arange(r + 1), np.arange(r + 1)); o = a + b <= r; a, b = a[o] / r, b[o] / r
        P.append((t[s][:, None, 0] * (1 - a - b)[None, :, None] + t[s][:, None, 1] * a[None, :, None] + t[s][:, None, 2] * b[None, :, None]).reshape(-1, 3)); Q.append(np.repeat(lab[s], len(a)))
    P, Q = np.concatenate(P), np.concatenate(Q)
    u = np.unique(np.c_[np.floor(P / 0.012).astype(int), Q], axis=0, return_index=True)[1]
    return P[u], Q[u]


STAT = []


def once(D, m, parts, deep=0):
    at = {'turret': (0, m['deck'], m['tz'])}; at['gun'] = at['barrel'] = (0, m['deck'] + m['gunY'], m['tz'] + m['gunZ'])
    V, T, own, n0 = [], [], [], 0
    for k in parts:
        d = D.get(k)
        if not d or not d['p']:
            continue
        p = dec(d['p'], '<i2').reshape(-1, 3) / 1000.0 + np.array(at.get(k, (0, 0, 0))); V.append(p); own.append((k, n0, n0 + len(p)))
        T.append(dec(d['i'], '<u%d' % d['w']).reshape(-1, 3).astype(int) + n0); n0 += len(p)
    if not V:
        return 0
    V, T = np.concatenate(V), np.concatenate(T)
    w = np.unique(np.round(V * 500).astype(int), axis=0, return_inverse=True)[1].reshape(-1)
    n = w.max() + 1; f = w[T]
    c, L = connected_components(coo_matrix((np.ones(len(f) * 2), (np.r_[f[:, 0], f[:, 1]], np.r_[f[:, 1], f[:, 2]])), (n, n)), False)
    P, Q = scatter(V[T], L[f[:, 0]])
    pr = cKDTree(P).query_pairs(TOL, output_type='ndarray'); a, b = Q[pr[:, 0]], Q[pr[:, 1]]; s = a != b
    k, G = connected_components(coo_matrix((np.ones(s.sum()), (a[s], b[s])), (c, c)), False)
    g, vg = G[Q], G[L[w]]
    size = np.array([np.ptp(P[g == i], axis=0).max() if (g == i).any() else 0 for i in range(k)]); main = np.bincount(g).argmax()
    fixed = (size >= LONG); fixed[main] = True
    move = np.zeros((k, 3)); moved = 0; far_ = 0.0
    base = cKDTree(P[fixed[g]]); bp = P[fixed[g]]
    for i in np.where(~fixed & (size > 0))[0]:
        q = P[g == i]; d, j = base.query(q); x = d.argmin(); v = bp[j[x]] - q[x]; move[i] = v * (1 + (max(SINK, deep) if size[i] > 0.2 else SINK) / max(d[x], 1e-6)); moved += 1; far_ = max(far_, float(d[x]))
    if moved:
        for name, a, b in own:
            p = np.round((V[a:b] + move[vg[a:b]] - np.array(at.get(name, (0, 0, 0)))) * 1000)
            D[name]['p'] = base64.b64encode(np.clip(p, -32767, 32767).astype('<i2').tobytes()).decode()
    STAT.append(far_)
    return moved


# 斜めの面の横にあり、触れるだけだとまだ浮いて見える部品（発射筒・発煙筒）を、深めに付ける車両（m）
DEEP = {'m2020': 0.14, 'kf51': 0.10, 'bmpt': 0.13, 'amx50': 0.05}


def seat(i, D, m):
    return sum(once(D, m, g, DEEP.get(i, 0) if 'turret' in g else 0) for g in GROUPS)


SEAT = ('t95 tortoise e100 char2c kf51 bobsemple avre bmpt chiri hori dicker lowe spershing t44 tog2 sentinel t29 t30 m46 arl44 is7 osorio '
        'leo2a7 abramsx booker cv90105 pl01 m2020 m6a1 it1 amx50 crocodile progvev smk mbt70').split()
HERE = Path(__file__).resolve().parent.parent          # render/
MODELS = HERE.parent / 'game' / 'models'
FAR_KEEP = {'crocodile'}      # 遠景を寄せない車両。燃料車の車輪が軸なしで離れていて、車体へ引き寄せられる
J = lambda o: json.dumps(o, separators=(',', ':'))


def split(text):
    """ "(…)["id"]=JSON;\n" を前と JSON に分ける"""
    head, body = text.split(']=', 1)
    return head + ']=', json.loads(body.strip().rstrip(';'))


def far_js():
    lines = ["// Blender で作った戦車の寸法と遠景モデル（戦車レンダー/scripts/build.py が書き出す）", "TK.FAR = {"]
    for p in sorted((HERE / 'out').glob('*.json')):
        lines.append(f'  {p.stem}: {p.read_text(encoding="utf-8")},')
    return lines + ["};", ""]


def run(i, dry):
    own = HERE / 'out' / (i + '.json')
    stock_far = MODELS / 'far' / (i + '.js')
    near = MODELS / 'near' / (i + '.js')
    if own.exists():
        head, f = None, json.loads(own.read_text(encoding='utf-8'))
    else:
        head, f = split(stock_far.read_text(encoding='utf-8'))
    nh, n = split(unpack(near.read_text(encoding='utf-8')))
    STAT.clear(); a = seat(i, n, f['meta']); am = max(STAT, default=0)
    STAT.clear(); b = 0 if i in FAR_KEEP else seat(i, f['far'], f['meta']); bm = max(STAT, default=0)
    print(f'{i:<12} near {a:>4} max {am:.2f}m   far {b:>4} max {bm:.2f}m', flush=True)
    if dry:
        return
    nl = lambda p: '\r\n' if b'\r\n' in p.read_bytes() else '\n'
    put = lambda p, s: p.write_bytes((s.rstrip('\n') + '\n').replace('\n', nl(p)).encode('utf-8'))
    if a:
        put(near, pack(nh + J(n) + ';'))
    if b:
        if own.exists():
            own.write_text(J(f), encoding='utf-8')
        else:
            put(stock_far, head + J(f) + ';')
    stock = HERE / 'stock' / i                                # 在庫の手元の写しも直す（stock_gen.py が直す前の形で上書きしないように）
    if stock.exists():
        if a:
            put(stock / 'near.js', nh + J(n) + ';')
        if b:
            (stock / 'data.json').write_text(J(f), encoding='utf-8')


if __name__ == '__main__':
    dry = '--dry' in sys.argv
    ids = [x for x in sys.argv[1:] if x != '--dry'] or SEAT
    fj = MODELS / 'far.js'
    old = fj.read_bytes()
    nl = b'\r\n' if b'\r\n' in old else b'\n'
    build = lambda: nl.join(x.encode('utf-8') for x in far_js())
    assert build() == old, 'far.js と render/out/ が食い違っています。先に書き出しで合わせてください'
    for i in ids:
        run(i, dry)
    if not dry and build() != old:
        fj.write_bytes(build())
