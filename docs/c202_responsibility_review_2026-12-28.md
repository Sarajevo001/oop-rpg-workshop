# C-202・C-204 責務・状態管理の再判定（2026-12-28）

## 1. 対象と判定基準

- 承認原文：共通規約の正式反映「はい。正式反映・コミットしてください。」、教材への採用・再判定「はい。正式採用し、再判定まで実施してください。」。コード修正、スライド・台本修正、時間配分変更、mainへの統合、配備は承認対象外。
- 基準教材：作業ブランチ `improve/hp-readability-20261227`、[固定コミット 5ff086871261cc317cde18c954914efdd0fc6ee6](https://github.com/Sarajevo001/oop-rpg-workshop/tree/5ff086871261cc317cde18c954914efdd0fc6ee6)（PR #18）。共通標準 [v1.21.0、CHG-000036](https://github.com/Sarajevo001/xo-code-busters/blob/f078ea24fb1f4d64419996e1c9679d63ea172ec9/standards/common.md)。採用参照は `standards-reference.json`。改訂の対象はC-202の判定手順・C-204の証跡要件であり、C-201の適用範囲も既存の設計要求も維持。他の4規約（management 1.3.0、operations 1.6.0、javascript 1.7.0、ci-testing 1.0.0）の指定コミットと最新版が同一本文であること、制作規約v1.10を確認。
- 目的：既存のクラス構成を正解として説明するのではなく、各章の現時点の要求から責務・状態・処理の本来の管理主体と許容する更新経路を考え、実装と照合する。No.4・No.5だけに対象を限定しない。教材本体21ステージの全demo.jsと対応する全demo.htmlを固定コミットから取得し、レビューに使用したコピーと各Git blob SHAが一致することを確認した。共通のコードを比較し、差分を含めて全ステージを確認した。HTMLは入力・描画先・起動経路の確認に使用。支援ページや配布基盤、プレゼンナビゲーション、テストコードはゲームの責務とは別であり、今回の全21ステージの設計遵守判定には含めない（補助資材との境界確認は第6節）。
- 手順：①企画・設計記録、現行監査記録、章の要求から必要な概念・状態・操作を抽出。②本来の責務、管理主体、有効期間、参照・更新・実行契約を導出。③全ステージの構成要素、生成・格納・参照・代入・メソッド呼出し・DOM操作を確認し、第2〜4節と第7節の対象へ対応付け。④概念から実装、実装から概念の双方を確認し、相違と根拠を評価した。
- 判定：適合は担当主体・経路・理由が要求と対応するもの。実装が合意済み契約と食い違う場合は不適合、必要な設計理由・改修方針が確定していない場合は判定不能（要検討）。公開されていることや将来の誤操作可能性だけでは設計違反と断定しない。実際の読取・書込先、公開契約の意図、合理的な必要性を照合する。意図した学習上の失敗例は第5節で区別し、無条件に遵守とはしない。個々の合格は記録するが、未解決事項を含むステージ全体のC-202適合を宣言しない。レビュー自体の再発防止効果はまだ実測していない。
- 今回は設計レビューと規約採用情報・監査記録の更新。実行コード・HTML・CSS・課題・演出を変更しないため、新規の動作検証はC-401の対象外（既存のCI動作検証と区別）。コード修正時は別途判定条件を設計して回帰検証する。

## 2. 要求から導出した責務・状態管理契約と実装照合

適合はその観点についての判定。記載された管理主体が妥当である理由と実際の参照・更新経路を対にする。役割名だけで合格にしない。

| 概念・有効期間 | 本来の管理主体・理由と許容する操作 | 現行実装と判定 |
| --- | --- | --- |
| 起動されたゲーム（ページの利用期間） | 起動処理が1ゲームを生成・保持し、操作を受け付ける。単一ページ単一ゲームなのでルートに保持する理由がある。 | 第1〜4章20ステージ末尾の `const game = new Game()`、click/changeからGameの公開操作を呼ぶ。書き換えなし。適合。第0章は一回攻撃の実演でゲーム管理クラス不要。 |
| 現在の戦闘（リセットまで） | Gameが現在の戦闘を生成・保持・交換し、利用者操作と表示を調整する。Battle自体が次のBattleを作る必要はない。 | 20ステージで `Game.#battle` は `startBattle()` だけで生成・代入。 `nextTurn()` は終了確認・進行・表示。表示への受渡しは実際に読取用途。他の戦闘参照はない。適合。 |
| 戦闘参加者・編成（Battleの期間） | Battleが参加者の生成・保持と編成の正本を管理する。表示・攻撃候補・操作切替は読取/指定操作。戦闘開始後に任意の外部処理が編成を差し替える要求はない。 | 20ステージのBattle.constructorで生成。第1〜2章9段階は各個体のフィールドとその場で生成するcharacters getter。第3章以降11段階はcharacters配列を直接公開。一部の個別参照と配列の整合・公開更新契約が未確定。R2。 |
| キャラクター（生成から戦闘終了まで。第0章は実演期間） | Characterが自身の属性とHPを保持。生成時の名前・攻撃力・表示記号/所属/攻撃名、動作中のHP変化を区別する。キャラクターが自分の攻撃で相手の被ダメージ契約を呼ぶ。 | 全21段階で `#hp` はconstructor/receiveDamageのみ更新、攻撃側は `target.receiveDamage` を呼ぶ。表示と候補はhp/isAliveを読取。HPと攻撃処理は適合。name・attackPower等についてはR1。第0章のhero/enemySlimeは一回の実演のルート処理が所有し、攻撃後に終了。Battle/PlayerSelectionなどを前倒ししない。 |
| ターン番号・勝敗・中断（1戦闘） | Battleが進行と決着を知る。実行の入口はGame、実際の更新はBattle。画面に更新責任を持たせない。 | 20段階で `#turnNumber` はadvanceTurnのみ加算、 `#outcome` は同メソッドの勝敗判定・第3章課題1開始以降のinterruptで更新。Gameのcatchからinterruptを呼ぶ。finishedはoutcomeから導出。表示はgetterを読取。適合。 |
| 1回の攻撃・1ターンの結果（攻撃時に生成、各ターンの更新まで） | Characterは実際のダメージを発生させ、Battleが戦闘の結果を集約する。次ターン更新・リセットまでの結果を画面が読む。攻撃の許否は戦闘のルールを知るBattle。 | 20段階でadvanceTurnが `#attackResults` を空にし、攻撃結果をpush、showTurn/showAttackが参照。配列・要素の公開契約はR3。第2章の許可/拒否結果にR4。第0章は戻り値を即座にformatAttackへ渡すのみ。 |
| 攻撃可否・生存候補（行動時点に算出する値） | Battleの参加者・所属・生存等に基づく状況依存のルール。候補からどう選ぶかと判定を分ける。 | 第2章task1〜第3章starterのcanAttack/resolveAttack、第3章task1-starter〜第4章のcanAttack/getTargets/validateTarget。生存者抽出は新規配列、選択→契約確認→攻撃。第2章の表はHPとは独立したルールを表示（目的上Slimeのみ列挙）。判定・候補抽出は適合、許否結果の生成はR4。T2・T3は教育上の比較として別評価。 |
| 人が選んだ標的（ゲームの操作入力、現在の戦闘の敵を参照） | 人が選択した対象を扱う独立部品が状態の取得・更新・再選択を担う。そのインスタンスはゲーム内の個別キャラクターではなく、現在の戦闘と操作を調整するGameの管理下に置く。人の操作はゲーム一般の必須条件ではないため、部品のロジックまでGameに混ぜない。 | 第3章task1-starter以降10段階。PlayerSelection内部の#targetはprivateでselect/refresh/chooseからだけ更新。しかし実体 `const playerSelection = new PlayerSelection()` はページ直下、Game・choosePlayerTarget・renderTargetOptionsが直接参照。現在のGameの管理下にない。No.4。 |
| 許される標的選択方式（キャラクター単位、生成または操作切替時） | 選択ルールは候補を受け取って選ぶ。所属とは別。操作対象のCharacterが選択部品を保持し、切替するGameから定めた契約で設定、Battleは実行のために参照。 | 第3章task1/task2ではBattle内の分岐と `#friendlySlimeCpuEnabled`（Gameから専用setter）、課題2のための意図した構成。第3章solution以降6段階で `targetSelector` のconstructor/setTargetSelectorへの格納とadvanceTurnでの参照は適切だが、公開フィールドの直接代入も可能で選んだ更新契約が強制されない。No.5。 |
| CPUが追跡する対象（選択部品の利用期間、戦闘間に持ち越さない） | 同じ操作ルールを用いても個体ごとに履歴を持つ要求。各追跡用の部品が記憶を維持し、その部品のインスタンスの生成・保持をキャラクターの構成時に管理できる。 | 第4章task1、task2-starterの共有lockedTarget・task2のtargetMemoriesはT4の意図的な設計。Game.startBattleで明示リセット。solutionはBattle.constructorで敵ごとにnew TrackingTargetSelector、Characterが保持、chooseだけが#lockedTargetを更新。新規Battleと一緒に生成され旧参照を通常経路で使わない。solutionの独立した記憶に関する分担は適合。 |
| 画面の入力（選択欄の未確定値、CPUチェック） | DOMは操作・表示の状態を保持し、確定したゲーム内状態とは別。選択入力はターン開始時、チェックは変更時に取り込み、リセット時に初期表示を反映。 | 第3章task1-starter以降10段階でreadSelectedTargetがselectの値をBattleの生存する個体に変換しGameがselect、renderTargetOptionsが現在の選択を反映。第3章task2-starter以降8段階でchangeイベントからGameのchangeFriendlySlimeControlへ。初期値の設定元はR5。画面は戦闘状態を直接更新しない。 |
| 画面表示・ログ（現在の表示とページ上の履歴） | 表示処理がDOMの描画、ログへの追加と初期化を担当しゲームの状態を書き換えない。Gameが状態確定後に呼ぶ。 | 第0章はbefore/action/afterの表示。20段階でshowBattleStart→renderBattleStatus、nextTurnでadvanceTurn→showTurn→renderBattleStatus。第3章以降は中断・再選択の処理後。renderAttackChecks/TargetOptionsは展示・操作欄のDOMだけを更新。チェック変更時には無関係なログ/全画面再描画なし。処理の配置・呼出し時期は適合（R5を除く）。 |

すべての持続フィールド・共有状態を表と対応付けた。メソッド内部の一時的な候補、DOM要素、選択/探索用変数、結果レコード等は当該処理内の値として発生・消費され、独立した持続的な管理主体を必要としない。メソッド・関数の呼出しは第3節、各段階の差分・状態の有無は第7節で確認する。

## 3. 呼出し責任と更新の時期

| 経路 | 実行契約・確認結果 |
| --- | --- |
| 初期化・リセット（20段階） | ページ→Game.constructor/startBattle→new Battle→new Character等→初期表示。標的選択がある場合は選択を初期化・生存敵を取得してrefresh→showBattleStart。第4章の意図した記憶は新戦闘前にclear。R5以外は状態更新と表示の責務・時期が区別されている。 |
| ターン進行（第1・2章、第3章starter） | click→Game.nextTurn→Battle.advanceTurn→定義された行動順にCharacter.attackまたはBattle.resolveAttack→ターン・結果・勝敗を更新→showTurn→renderBattleStatus。表示から進行を呼ぶ経路なし。R4以外は適合。 |
| ターン進行（第3章task1-starter以降） | click→Gameで選択の受付→Battle.advanceTurn→生存する行動者と攻撃候補取得→CPU/人の選択または渡された方式を呼出し→validateTarget→Character.attack→結果・勝敗更新→必要時Gameがinterrupt→選択のrefresh→showTurn/renderBattleStatus。chooseで倒れた標的を再選択することは要求に合う。PlayerSelectionの参照経路とselector公開契約はNo.4/No.5で未解決。 |
| CPU操作切替（8段階） | change→Game.changeFriendlySlimeControl→Battle.setFriendlySlimeCpuEnabled（task2-starter/task2）又は対象キャラクターのsetTargetSelector（solution以降）。戦闘中にDOMを見て制御しない。対象が一体のみである現行要求から特定の個体参照を使うこと自体は妥当（汎用的な変更可否属性を先行導入する必要なし）。個別参照の公開範囲はR2、更新契約はNo.5。 |
| 表示・攻撃可否確認 | showMessage/showAttack/showTurn/renderBattleStatus/renderAttackChecks/renderTargetOptionsは、それぞれ表示とその補助を担当。入力受付はreadSelectedTarget、イベントはGameの入口。画面の処理を切り出しただけで合格とせず、実際に戦闘状態を更新していないことを確認した。 |

## 4. 未解決事項（変更案は未承認、No.4/5の合意済み方向を除く）

| ID・対象 | 観測事実・何が問題か | 判定・改善の方向 |
| --- | --- | --- |
| **No.4** PlayerSelectionの管理主体・参照経路（10段階） | 第4章solutionではL50–80、L209–226、L271–295を参照。クラスは自身の#targetを管理するがインスタンスはL78のページ直下に置かれ、Gameは戦闘交換と選択初期化を指示するだけ。choosePlayerTargetと画面が直接参照する。共有の必要性は味方間の標的共有であり、ページ直下の共有でなければならない根拠はない。前回のC-202記録（materials_audit.mdの2026-12-24 C-202/C-204判定資料）にクラスの責務・更新時期はあったが、インスタンス管理主体・期間・経路の妥当性を確かめていなかった。 | 既に合意したGameによるインスタンス管理の方針とは不一致。旧実装がグローバルだからという理由だけで違反とはしないが、現在の方針に適合しない。Gameの管理下に独立部品を置く。Gameから選択関数・表示へ渡す参照経路と寿命の詳細は未確定。第3章の答えを先行開示しない構成を検討する。 |
| **No.5** targetSelectorの公開更新契約（6段階） | 第4章solution L3–13、L169–172、L297–303。Character.constructorとsetTargetSelectorだけが実際に代入、Battleは選択実行のために取得、GameはsetTargetSelectorを通す。にもかかわらず公開フィールドなので専用の変更契約とは別の直接代入経路も許容している。 | 合意済みの「読取専用の属性＋明示的な変更操作」の契約とは不一致。privateフィールド、取得用getter、専用メソッドの方向。関数とインスタンスの混在は意図的に維持する。 |
| **R1（No.5の横断）** Characterの属性（name/attackPower 21、sprite 20、team 12、attackName 14） | Character.constructor（第4章solution L3–10）・Wizard.constructorで初期化。すべての実際の操作は読取で、戦闘中にこれらを任意に更新する要求・経路はない。第1章課題2はソース上の定義変更であり、外部からの実行時代入ではない。name等のpublicプロパティを公開更新可能とする契約の理由が確認できない。 | 判定不能（アクセス契約の設計根拠不足）。属性の意図に応じて生成時設定・読取のみ、必要な更新メソッドを区別する。全プロパティのprivate化、全属性getter化を一律強制しない。sprite/attackNameはキャラクター固有の外観・攻撃表現値でありDOM処理ではない。これだけで責務混在とは扱わない。 |
| **R2（No.5の横断）** Battleの参加者の管理（20段階） | 初期9段階では個体参照フィールドを公開（第1章starter L42–49）、characters getterは新しい配列を作る。第3章以降11段階はBattle.constructorのcharacters配列を直接公開（第3章starter L50–61、第4章solution L114–125）。18段階に個別参照あり、一部は同じ個体を配列にも保持する。表示には読取、操作切替には特定の仲間参照が必要だが、外部で編成や個別参照を更新する経路は実際にはない。 | 判定不能（外部変更を許す合理的理由・配列と個別参照の保証不足）。Battleが編成を管理し、外部へ渡す一覧は要素の追加削除・並べ替え・置換によって内部編成が変わらない形、必要な個別参照も更新契約を明確にする。独立した個体参照を持つこと自体は合理的な用途があるため削除を強制しない。 |
| **R3（No.5の横断）** Battleの攻撃結果（20段階） | #attackResultsはprivateだが、getterは `return this.#attackResults;`（第1章starter L58–60、第4章solution L151–153）。Battle.advanceTurnが作成・更新、showTurn/showAttackは読取のみ。配列で公開される要素も通常のオブジェクト。 | 判定不能（公開更新経路の根拠不足）。結果のリストと結果レコードを読む契約に合わせ、Battle内部の集約データを外から更新できない公開方法を検討。配列だけの浅いコピーと要素の変更は区別し、Character参照まで深いコピーすることは要求しない。 |
| **R4（追加の設計論点）** 攻撃許可と実行結果の生成（5段階） | 第2章task1、task2-starter、task2、solutionおよび第3章starter。第2章solution L23–26、L71–82でcanAttack/resolveAttackが許可判断・拒否結果を作る一方、Character.attackが許可判定を持たないのに `allowed: true` を生成する。実際の呼出しはresolveAttackからで判定後にのみ攻撃するため、現行動作の異常は観測していない。 | 許可判断と許可結果の責任の境界が不明確。判定不能（Characterの戻り値を「許可済みの攻撃結果」とする契約の明示・合理性、又はBattleの判断結果に揃えることが必要）。許否の情報をBattle側で付与し、Characterは実行した攻撃結果を返す案を検討する。第3章task1-starter以降は候補事前抽出でallowed自体を返さないので対象外。 |
| **R5（追加確認）** CPU切替欄の初期値（8段階） | 第3章task2-starter/task2はBattleのフラグの既定値false、solution以降は仲間の選択関数が人の操作。独立にshowBattleStartがDOMのcheckedをfalseに設定する（第3章task2 L101、L255前後、第4章solution L258前後）。今のリセット要求では一致している。DOM入力の状態とゲーム側の状態は役割が異なるが、初期操作方式の知識は両方にある。 | 変更時の整合をどう維持するか検討。単一の初期操作設定から表示を反映する等の方法を候補にする。現行は常に手動へ戻る明示仕様であり、画面が戦闘状態を不正更新しているわけではないため、不具合や規約違反と断定しない。 |

No.4の独立した選択部品の維持、No.5の選択方式の更新契約の改善を除き、新たな実装方式は未確定。R1〜R3はNo.5に関連する同種の確認漏れとして管理し、R4・R5は追加論点として分離。以前検討した全方式のchooseへの統一、仲間の操作切替可否属性の先行導入は、現時点の要求・講座の情報開示順に照らして採用しない。B-aは未完了、B-b（受講者の作業内容）及びB-c（その他）はこのレビューで変更しない。

## 5. 講座のため意図的に残す設計上の比較（本題外の問題とは区別）

| ID | 段階と学習目的 | 判定 |
| --- | --- | --- |
| T1 | 第1章task1/task2：同種のSlime/FriendlySlimeを別派生クラスにして攻撃力変更の重複を体験。solutionで同一クラス化。 | 一般設計として存置を推奨するのではなく、承認済み学習目的の比較。重複を無条件に遵守としない。 |
| T2 | 第2章task1/task2-starter/task2：種類・個体を使って攻撃制限を実現、分岐の肥大化を体験。solutionで所属を用いる。 | 既存の比較を先回りして消さない。許可結果の所在R4は学習の本題外。 |
| T3 | 第3章task1/task2-starter/task2：所属又は仲間の個体による操作選択の分岐。solutionで選択方式を外から渡す。 | #friendlySlimeCpuEnabledのBattle管理と条件分岐は設計の改善対象そのもの。学習上の段階差を維持する。 |
| T4 | 第4章task1/task2-starterは共有変数lockedTarget（課題1ではAのみが使い、課題2開始版でA/Bが同じ記憶を使う）。task2は個体と記憶をtargetMemoriesで管理し、関数にactorも渡す。solutionは各敵に独立した追跡用インスタンス。 | 共有の問題・個体別配列管理と初期化等の負担が本題。Gameによるリセット実行を含め明示的な失敗例として維持し、最終設計には残さない。これを一般的な共有状態の許可として扱わない。 |

教育目的による問題構造の存置は、現行の承認済み教育方針と既存の適用・例外管理に従う。本記録によって新たな例外を承認したことにはしない。各章可読性とネタバレ防止の両立、150分の制約から独立した設計精査を維持する。

## 6. 補助資材との責務境界

固定コミットで `examples/download.js`、`download.html`、`task2-preparation.mjs`、`task2-preparation-patches.mjs`、`task2-preparation.html` のGit blob一致確認・内容確認を実施。配布処理は選択したステージのファイル取得・保存と画面の状態、課題2準備ページは入力と変換結果の表示、差分モジュールは定義済みのテキスト差分を適用し結果を返す。RPGの実行中の状態にはアクセスしない。変更する場合は別の責務単位として判定（とりわけR1〜R5を修正する場合、準備差分の変更・回帰テストへの影響を確認）する。補助ツールやスライド制御の全規約適合判定をこの結果に含めない。

## 7. 全ステージの確認記録

基準コミットのすべての `src/public/examples/chapter*/**/demo.js` と対応HTMLのGit blob SHA。R1〜R5は上記の設計判断候補であり、単なる指摘件数の多さを設計違反数とみなさない。No.4/No.5は合意済みの期待する構成・更新方法と未改修の実装との不一致。Tは承認済みの学習比較。いずれのステージも未解決事項があるため総合適合・解決完了を宣言しない。

| ステージ | demo.js blob SHA | demo.html blob SHA | 未解決の論点 | 教育上の比較 |
| --- | --- | --- | --- | --- |
| chapter0/demo | `7e70c0dc86d6424ae235e534887a399e74e5efcf` | `ef30c264d6c8f9e09a732edd99d69f19fd9b11f4` | R1 | — |
| chapter1/starter | `bd869db52f8173343bde5fcf2fa8cca25916b368` | `de0cd00b94ccb61641efeaad204a5cfdb4d64e7b` | R1・R2・R3 | — |
| chapter1/task1 | `49ad126a38ed5ac2a88e6ab246e048166d3215d1` | `de0cd00b94ccb61641efeaad204a5cfdb4d64e7b` | R1・R2・R3 | T1 |
| chapter1/task2 | `14f8ae7795834de8318d9b08846369289a104007` | `de0cd00b94ccb61641efeaad204a5cfdb4d64e7b` | R1・R2・R3 | T1 |
| chapter1/solution | `ffd6fc266b9b800e6b5bf4da06571d6f00c6c39c` | `de0cd00b94ccb61641efeaad204a5cfdb4d64e7b` | R1・R2・R3 | — |
| chapter2/starter | `ffd6fc266b9b800e6b5bf4da06571d6f00c6c39c` | `de0cd00b94ccb61641efeaad204a5cfdb4d64e7b` | R1・R2・R3 | — |
| chapter2/task1 | `3cdb3b383aa9f56c5acb05786bfba835aa5810fa` | `b4d5e4c757f524765a5c6e26b07da2b798fdc330` | R1・R2・R3・R4 | T2 |
| chapter2/task2-starter | `a781421271b3aafb172b5a89d053c8ba496474c7` | `b43b56ef1b1c8f085de269f1102699cb68a2ec7d` | R1・R2・R3・R4 | T2 |
| chapter2/task2 | `be7dc61b8667ee27d874eba1bc99ae21e9309ec7` | `b43b56ef1b1c8f085de269f1102699cb68a2ec7d` | R1・R2・R3・R4 | T2 |
| chapter2/solution | `153b5de9500c84b6f6e48f832cd5cd0be2926c50` | `b43b56ef1b1c8f085de269f1102699cb68a2ec7d` | R1・R2・R3・R4 | — |
| chapter3/starter | `af472d519b4905972ec87c76693768a3b6fb6c3e` | `8be8752ea2bb3d4053b8501ac4db8a74e3b9b380` | R1・R2・R3・R4 | — |
| chapter3/task1-starter | `838538873720370d9c4551e7b2808225b591c551` | `bcd80a3934bfa84303e112ed495afc98ec201394` | R1・R2・R3・No.4 | — |
| chapter3/task1 | `64e9b5c5ee96c9a090cf71c8336dd3396242a8f6` | `bcd80a3934bfa84303e112ed495afc98ec201394` | R1・R2・R3・No.4 | T3 |
| chapter3/task2-starter | `23c64b83df6242bd9aa55876965461e93eb7f4d8` | `1f003a0dae097957743bea28c7d51b347524a3a3` | R1・R2・R3・No.4・R5 | T3 |
| chapter3/task2 | `1210a7db9c515173853359c25dde34a0264e0347` | `1f003a0dae097957743bea28c7d51b347524a3a3` | R1・R2・R3・No.4・R5 | T3 |
| chapter3/solution | `85ade79ef11f8211d8286771884c2d5b61f6f610` | `1f003a0dae097957743bea28c7d51b347524a3a3` | R1・R2・R3・No.4・No.5・R5 | — |
| chapter4/starter | `85ade79ef11f8211d8286771884c2d5b61f6f610` | `1f003a0dae097957743bea28c7d51b347524a3a3` | R1・R2・R3・No.4・No.5・R5 | — |
| chapter4/task1 | `1fe0d37291f56de593d5dd5f6398624463e0bccf` | `135540384b236ebff08b5ae2e4e9023e84d6afc1` | R1・R2・R3・No.4・No.5・R5 | T4 |
| chapter4/task2-starter | `89c6fcc14e41d18c6c2d4aacfc1295b506ffa3bf` | `135540384b236ebff08b5ae2e4e9023e84d6afc1` | R1・R2・R3・No.4・No.5・R5 | T4 |
| chapter4/task2 | `a396d97fe54f3590c06b94130e31547d2e03ef6a` | `135540384b236ebff08b5ae2e4e9023e84d6afc1` | R1・R2・R3・No.4・No.5・R5 | T4 |
| chapter4/solution | `504e0c0b8cc7e401fc5754eec7e198b56ffeae99` | `135540384b236ebff08b5ae2e4e9023e84d6afc1` | R1・R2・R3・No.4・No.5・R5 | — |

## 8. 次工程

- まずNo.4（所有と寿命、参照経路）とNo.5（公開・更新契約）、R1〜R3を関係する状態ごとに整理し、承認済みの学習順を崩さない修正方法を決める。R4・R5は改善要否を個別に決める。
- 承認後にコードを修正し、相互参照する準備差分・説明スライド・台詞・テストを順に同期する。C-202/C-204の洗い出しと照合を再実施し、今回の未解決事項と新たな確認漏れの有無を確認する。今はコード変更をしない。
- 再判定手順を具体化した結果、過去レビューの管理主体・更新契約・許可結果の判定漏れを識別できた。ただし、この一回だけで今後の再発防止を保証できない。全教材の説明・学習効果・実装時間は再試演・試行まで判定しない。

## 9. 対応記録

この文書の判定・指紋は改修前の固定版についての記録。ユーザーのコード適用指示を受け、No.4・No.5及びR1〜R5への対応を作業ブランチで実施した。管理主体・更新契約と検証の対応は[教材監査記録](materials_audit.md#2026-12-28-c-202再判定で発見した責務状態管理の改善)を参照する。B-a全体の完了判定、B-b、B-cは別工程。
