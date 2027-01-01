# 戦闘の曲（1周分の wav）を、ゲームが読む music/<名前>.js にする。使い方: python tools/music_pack.py（lameenc と numpy が要る）
#  元の wav は ../bgm（作曲のスクリプトで書き出したもの）。モノラル mp3 を base64 で持つ（index.html を直接開くと fetch が使えないため）。
#  前後に 0.2 秒ずつ同じ曲の続きを足してから詰め、鳴らす側は 0.1 秒目から1周分をくり返す（mp3 の先頭のずれがあっても継ぎ目が合う）
import pathlib, base64, wave
import numpy as np
import lameenc

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT.parent / 'bgm'
SONGS = {'modern': 'loop_mix', '8vs8': 'loops/8vs8', 'ww2': 'loops2/ww2', 'boss': 'loops2/boss',
         'cold': 'loops3/cold', 'history': 'loops3/history', 'siege': 'loops4/siege',
         'odd': 'loops5/odd_c', 'desert': 'loops6/desert', 'snow': 'loops6/snow', 'town': 'loops6/town'}
(ROOT / 'music').mkdir(exist_ok=True)
total = 0
for name, src in SONGS.items():
    with wave.open(str(SRC / (src + '.wav'))) as w:
        sr, ch, n = w.getframerate(), w.getnchannels(), w.getnframes()
        x = np.frombuffer(w.readframes(n), np.int16).reshape(-1, ch).astype(np.float64).mean(axis=1)
    pad = sr // 5
    y = np.concatenate([x[-pad:], x, x[:pad]]).astype(np.int16)
    e = lameenc.Encoder(); e.set_bit_rate(80); e.set_in_sample_rate(sr); e.set_channels(1); e.set_quality(2)
    data = e.encode(y.tobytes()) + e.flush()
    js = '(TK.MP3=TK.MP3||{})["%s"]={len:%d/%d,b64:"%s"};\n' % (name, n, sr, base64.b64encode(data).decode())
    (ROOT / 'music' / (name + '.js')).write_text(js, encoding='utf-8', newline='\n')
    total += len(js)
    print(name, round(n / sr, 1), '秒', round(len(js) / 1e6, 2), 'MB')
print('合計', round(total / 1e6, 2), 'MB')
