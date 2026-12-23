// 戦車戦 - 史実モードの戦い（年代順）。車両・地形・任務は史実に近づけ、いない車両は近い車両で代用して note に書く
//  side: 自分が戦う側の名前。player: 自分の車両、allies: 仲間（3両まで）、foes: 敵、stage: 地形、mission: 任務（mission/missions.js）
window.TK = window.TK || {};

TK.HISTORY = [
  {
    id: 'nomonhan', name: 'ノモンハン事件', when: '1939年7月3日', place: 'ハルハ河の東岸（満洲国とモンゴルの国境）',
    side: '日本陸軍 安岡支隊（戦車第3・第4連隊）', era: 'ww2', stage: 'plain', mission: 'destroy',
    player: 'chiha', allies: ['chiha', 'chiha', 'chiha'], foes: ['bt7', 'bt7', 'bt7', 'bt7', 'bt7', 'bt7'],
    story: '日本の戦車連隊が、ハルハ河の東に陣を張ったソ連軍へ攻めかかった日。チハの57mm砲は装甲の薄いBT-7なら抜けるが、相手の45mm砲もこちらを抜く。先に見つけて先に撃つ戦い。',
    note: '史実では八九式中戦車も一緒に戦ったが、ゲームにいないのでチハだけ。BT-7はこのモード用に足した車両で、形は簡易版。'
  },
  {
    id: 'kursk', name: 'クルスクの戦い（プロホロフカ）', when: '1943年7月12日', place: 'プロホロフカ（ソ連・クルスク南方）',
    side: 'ソ連軍 第5親衛戦車軍', era: 'ww2', stage: 'plain', mission: 'destroy',
    player: 't34', allies: ['t34', 't34', 't34'], foes: ['tiger', 'tiger', 'panther', 'panther', 'panther'],
    story: 'ソ連の戦車部隊が、ドイツの戦車隊へ正面から突っ込んだ戦い。ティーガーの88mm砲は遠くからでもT-34を抜くので、距離を詰めて横や後ろから撃つ。',
    note: '1943年のT-34は76mm砲の型。ゲームのT-34-85で代用。ドイツ側の主力だった四号戦車はいないので、ティーガーとパンターだけ（パンターは史実ではプロホロフカより西の戦場にいた）。'
  },
  {
    id: 'normandy', name: 'ノルマンディーの戦い（ボカージュ）', when: '1944年7月', place: 'サン＝ロー近郊（フランス・ノルマンディー）',
    side: 'アメリカ陸軍 機甲師団', era: 'ww2', stage: 'forest', mission: 'escort',
    player: 'm4', allies: ['m4', 'm4', 'm4'], foes: ['panther', 'panther', 'tiger', 'panther'],
    story: '生け垣と林に囲まれた畑の道を、補給トラックを連れて内陸へ進む。待ち伏せしているパンターとティーガーを先に見つけて倒さないと、トラックは進めない。',
    note: '生け垣（ボカージュ）の代わりに深い森の地形。'
  },
  {
    id: 'ardennes', name: 'アルデンヌの戦い（ラ・グレーズ）', when: '1944年12月', place: 'ラ・グレーズ（ベルギー・アルデンヌ）',
    side: 'ドイツ軍 パイパー戦闘団', era: 'ww2', stage: 'snow', mission: 'withdraw',
    player: 'tiger2', allies: ['tiger2', 'panther', 'panther'], foes: ['m4', 'm4', 'm4', 'm4', 'm4'],
    story: '雪の森で燃料が尽き、アメリカ軍に囲まれたパイパー戦闘団。史実では戦車を捨てて歩いて逃れた。ここでは追ってくるシャーマンを食い止め、戦車ごと南の味方陣地まで退く。',
    note: '史実ではアメリカ側にM36駆逐戦車などもいたが、M4だけで代用。'
  },
  {
    id: 'golan', name: '第四次中東戦争（涙の谷）', when: '1973年10月6〜9日', place: 'ゴラン高原の北部',
    side: 'イスラエル国防軍 第7機甲旅団', era: 'cold', stage: 'desert', mission: 'defend',
    player: 'centurion', allies: ['centurion', 'centurion', 'centurion'], foes: ['t55', 't55', 't55', 't55', 't55', 't55', 't55', 't55', 't55'],
    story: '数で大きく上回るシリア軍の戦車を、丘の陣地から撃ち続けて食い止めた戦い。敵は2回に分けて押し寄せる。陣地を離れずに守り切る。',
    note: 'シリア軍はT-55とT-62だったが、T-62はいないのでT-55だけ。イスラエルのセンチュリオン（ショット）はエンジンを積み替えた改良型だが、ゲームでは英国の型のまま。地形は岩の多い高原の代わりに砂漠。'
  },
  {
    id: 'gulf', name: '湾岸戦争（73イースティング）', when: '1991年2月26日', place: 'イラク南部の砂漠',
    side: 'アメリカ陸軍 第2機甲騎兵連隊', era: 'modern', stage: 'desert', mission: 'recon',
    player: 'm1a2', allies: ['m1a2', 'm1a2', 'm1a2'], foes: ['t72', 't72', 't72', 't72', 't55', 't55', 't55'],
    story: '砂嵐の中を偵察で進んでいた騎兵中隊が、イラク共和国防衛隊の陣地に出くわした戦い。敵の陣地を3か所確かめて、出発地点へ戻る。',
    note: '史実はM1A1。ゲームのM1A2で代用。砂嵐は再現していない。'
  }
];
