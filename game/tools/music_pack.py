# 戦闘の曲（1周分の wav）を、ゲームが読む music/<名前>.js にする。使い方: python tools/music_pack.py（lameenc と numpy が要る）
#  元の wav は ../bgm（作曲のスクリプトで書き出したもの）。モノラル mp3 を base64 で持つ（index.html を直接開くと fetch が使えないため）。
#  前後に 0.2 秒ずつ同じ曲の続きを足してから詰め、鳴らす側は 0.1 秒目から1周分をくり返す（mp3 の先頭のずれがあっても継ぎ目が合う）
#  前奏のある曲は、wav を「前奏 + 1周分」にし、INTRO にその秒数を書く。前奏は最初の1回だけで、そのあと本編をくり返す
#  名前を並べると、その曲だけを詰め直す。wav の場所は環境変数 TK_BGM でも指定できる
import pathlib, base64, wave, sys, os
import numpy as np
import lameenc

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = pathlib.Path(os.environ.get('TK_BGM') or ROOT.parent / 'bgm')
SONGS = {'modern': 'loop_mix', '8vs8': 'loops/8vs8', 'ww2': 'loops2/ww2', 'boss': 'loops2/boss',
         'cold': 'loops3/cold', 'history': 'loops3/history', 'siege': 'loops4/siege',
         'odd': 'loops5/odd_c', 'desert': 'loops6/desert', 'snow': 'loops6/snow', 'town': 'loops6/town',
         # 昔の合成の曲の旋律を、録音の楽器で作り直した4曲（bgm/old_classic.py に旋律を足して約2分にした old_long.py）
         'scope': 'old/modern_long', 'blitz': 'old/modern_8_long', 'wave': 'old/siege_7_long', 'giant': 'old/boss_long'}
INTRO = {k: 2 * 4 * 60 / bpm for k, bpm in (('scope', 138), ('blitz', 156), ('wave', 154), ('giant', 152))}      # 前奏は2小節
(ROOT / 'music').mkdir(exist_ok=True)
total = 0
for name, src in SONGS.items():
    if sys.argv[1:] and name not in sys.argv[1:]: continue
    with wave.open(str(SRC / (src + '.wav'))) as w:
        sr, ch, n = w.getframerate(), w.getnchannels(), w.getnframes()
        x = np.frombuffer(w.readframes(n), np.int16).reshape(-1, ch).astype(np.float64).mean(axis=1)
    pad = sr // 5
    head = int(round(INTRO.get(name, 0) * sr))
    if head:          # 前: 無音。後ろ: 本編の頭。くり返す区間は本編の頭の 0.05 秒先から1周分
        y = np.concatenate([np.zeros(pad), x, x[head:head + 2 * pad]]).astype(np.int16)
        n, intro = n - head, ',intro:%d/%d' % (head + sr * 3 // 20, sr)
    else:
        y, intro = np.concatenate([x[-pad:], x, x[:pad]]).astype(np.int16), ''
    e = lameenc.Encoder(); e.set_bit_rate(80); e.set_in_sample_rate(sr); e.set_channels(1); e.set_quality(2)
    data = e.encode(y.tobytes()) + e.flush()
    js = '(TK.MP3=TK.MP3||{})["%s"]={len:%d/%d%s,b64:"%s"};\n' % (name, n, sr, intro, base64.b64encode(data).decode())
    (ROOT / 'music' / (name + '.js')).write_text(js, encoding='utf-8', newline='\n')
    total += len(js)
    print(name, round(n / sr, 1), '秒', round(len(js) / 1e6, 2), 'MB')
print('合計', round(total / 1e6, 2), 'MB')
