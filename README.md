# 戦車戦

ブラウザで遊ぶ3D戦車戦ゲームです。素の HTML / JavaScript と Three.js で、ビルドは要りません。

## 遊び方
**https://island-tactician47.github.io/tank-battle-game/** を開くとそのまま遊べます（ダウンロードして `game/index.html` を開いても動きます）。

- PC: WASD で移動、マウスで照準、左クリックかスペースで発射、Shift かホイールで照準鏡
- スマホ: 左下のスティックで移動、画面をなぞって照準、右下のボタンで発射

最初はキャンペーン（40面）だけが遊べて、面をクリアするとほかのモードが開きます。
8面をクリアすると、3波の敵を凌ぐ「迎撃戦」が開きます。

## 中身
- `game/` ゲーム本体（`models/` は Blender から書き出したモデル）
- `game/tools/` 自動の確認（Python と Microsoft Edge、websockets が必要）
- `render/scripts/` 戦車モデルを作る Blender のスクリプト

同梱している外部ライブラリは `THIRD_PARTY_LICENSES.md` を見てください。
