# 第3章「仲間スライム、誰が操作するねん！」

- starter：第2章改善例をリファクタリングした章冒頭デモ。characters配列、生存味方の抽出と攻撃ループ、確認欄の整理を導入。敵は勇者だけを攻撃し、勇者が倒れると敗北する従来ルールを維持。
- task1-starter：敵A/B、味方全員への攻撃・全味方戦闘不能で敗北、選択欄、Battle.getTargets・chooseCpuTarget・choosePlayerTarget・validateTargetを準備。全員CPUで操作。チェック欄なし。
- task1：味方はchoosePlayerTarget、敵はchooseCpuTarget。所属による条件分岐の例。
- task2-starter：チェック欄・仲間参照を準備したが、操作方式は課題1のまま。
- task2：仲間だけCPUにする条件を追加。
- solution：各個体に操作関数を渡し、チェック変更時に仲間だけ差し替える。

CPUは候補の最高HPを選ぶ（同値なら先頭）。関数の役割・引数targets・戻り値・対象検査・ターン処理を演習前に十分説明する。所属と操作方法を区別して扱う理由が学習目的であり、専門用語の先出しを避ける。

## 教材形式と検証（工程④、2026-12-21）

共通4ファイル（demo.html、demo.css、demo.js、demo.details）。第1→2章・第3→4章はdemo.html・demo.css・demo.jsの完全一致を維持する。第2→3章は承認済みリファクタリングの動作同一性を検証する。各課題の詳細と比較条件は[完成形の設計案](../../../../docs/rpg_final_design.md)、検証状況は[教材棚卸し](../../../../docs/materials_audit.md)を参照。受講者の実作業時間と理解度は未確認。過去の内容はGit履歴を参照。
