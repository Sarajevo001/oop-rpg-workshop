# 第2章「仲間スライム、お前は敵か味方か！」

- starter：第1章改善例のまま、攻撃先の制限なし。
- task1：Battle.canAttack(actor, target)でスライムは勇者だけを許可、仲間から敵への攻撃も不可。
- task2-starter：魔法使い（HP35）と攻撃可否確認欄を準備、課題1の攻撃制限は維持。
- task2：敵から勇者・仲間・魔法使い、仲間から敵のみ許可。個体参照・クラス列挙による実装例。
- solution：teamの違いで判定。確認欄の8組と通常戦闘の結果はtask2と同一。

本章の焦点は種類・個体で分岐すると変更箇所が増えること。所属と生存状態を用いた単一characters配列・filterによる戦闘ループ化は講師による発展例。攻撃可否確認はBattle.canAttackを用いてスライムから各個体への攻撃可否を表示し、生存条件は戦闘の候補抽出で扱う。Battle.resolveAttackは可否を判定してCharacter.attackを呼ぶ。

## 教材形式と検証（工程④、2026-12-21）

共通4ファイル（demo.html、demo.css、demo.js、demo.details）。章間はdemo.html・demo.css・demo.jsの完全一致を維持する。各課題の詳細と比較条件は[完成形の設計案](../../../../docs/rpg_final_design.md)、検証状況は[教材棚卸し](../../../../docs/materials_audit.md)を参照。受講者の実作業時間と理解度は未確認。過去の内容はGit履歴を参照。
