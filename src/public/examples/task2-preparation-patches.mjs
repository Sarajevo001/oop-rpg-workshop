// 課題2開始版から、課題1の実装を上書きしない準備差分だけを取り出す。
// 対応する2段階の教材と一致することを tests/verify_task2_preparation.mjs で検査する。
export const preparationPatches = {
  '2': {
    html: [
      {
        title: '攻撃ルールの確認欄を追加',
        before: `<h2>戦闘ログ</h2>`,
        after: `<h2>攻撃ルールの確認（HPとは無関係）</h2><ul id="attack-check"></ul><h2>戦闘ログ</h2>`
      },
    ],
    js: [
      {
        title: "攻撃名の読み取りを追加",
        before: "    return this.#sprite;\n  }\n  isAlive() {\n    return this.#hp > 0;\n",
        after: "    return this.#sprite;\n  }\n  get attackName() {\n    return '攻撃';\n  }\n  isAlive() {\n    return this.#hp > 0;\n"
      },
      {
        title: "Wizardクラスを追加",
        before: "  }\n}\nclass Slime extends Character {\n  constructor(name, sprite) {\n",
        after: "  }\n}\nclass Wizard extends Character {\n  constructor(name) {\n    super(name, 35, 6, '🧙');\n  }\n  get attackName() {\n    return '魔法';\n  }\n}\nclass Slime extends Character {\n  constructor(name, sprite) {\n"
      },
      {
        title: "魔法使いの保持先を追加",
        before: "  #enemySlime;\n  #friendlySlime;\n  #turnNumber = 0;\n  #outcome = null;\n",
        after: "  #enemySlime;\n  #friendlySlime;\n  #wizard;\n  #turnNumber = 0;\n  #outcome = null;\n"
      },
      {
        title: "魔法使いを生成",
        before: "    this.#enemySlime = new Slime('敵スライム', '🟦');\n    this.#friendlySlime = new Slime('仲間スライム', '🟩');\n  }\n  get hero() {\n",
        after: "    this.#enemySlime = new Slime('敵スライム', '🟦');\n    this.#friendlySlime = new Slime('仲間スライム', '🟩');\n    this.#wizard = new Wizard('魔法使い');\n  }\n  get hero() {\n"
      },
      {
        title: "魔法使いの参照と一覧を追加",
        before: "    return this.#friendlySlime;\n  }\n  get characters() {\n    return [this.#hero, this.#enemySlime, this.#friendlySlime];\n  }\n  get turnNumber() {\n",
        after: "    return this.#friendlySlime;\n  }\n  get wizard() {\n    return this.#wizard;\n  }\n  get characters() {\n    return [this.#hero, this.#enemySlime, this.#friendlySlime, this.#wizard];\n  }\n  get turnNumber() {\n"
      },
      {
        title: "魔法使いをターンに参加させる",
        before: "      this.#attackResults.push(this.resolveAttack(this.#friendlySlime, this.#enemySlime));\n    }\n    if (this.#enemySlime.isAlive() === false) {\n      this.#outcome = 'victory';\n",
        after: "      this.#attackResults.push(this.resolveAttack(this.#friendlySlime, this.#enemySlime));\n    }\n    if (this.#enemySlime.isAlive() === true) {\n      this.#attackResults.push(this.resolveAttack(this.#wizard, this.#enemySlime));\n    }\n    if (this.#enemySlime.isAlive() === false) {\n      this.#outcome = 'victory';\n"
      },
      {
        title: "攻撃名をログに表示",
        before: "    return;\n  }\n  showMessage(container, `${attackResult.actor.name}の攻撃！ ${attackResult.target.name}に${attackResult.damage}ダメージ！`);\n}\nfunction showTurn(battle) {\n",
        after: "    return;\n  }\n  showMessage(container, `${attackResult.actor.name}の${attackResult.actor.attackName}！ ${attackResult.target.name}に${attackResult.damage}ダメージ！`);\n}\nfunction showTurn(battle) {\n"
      },
      {
        title: "攻撃ルールの確認欄を生成",
        before: "  }\n  document.getElementById('log').prepend(section);\n}\nfunction renderBattleStatus(battle) {\n",
        after: "  }\n  document.getElementById('log').prepend(section);\n}\nfunction renderAttackChecks(battle) {\n  const attackChecks = document.getElementById('attack-check');\n  attackChecks.replaceChildren();\n  for (const slime of [battle.enemySlime, battle.friendlySlime]) {\n    for (const target of [battle.hero, battle.enemySlime, battle.friendlySlime, battle.wizard]) {\n      const row = document.createElement('li');\n      let permissionText = '不可';\n      if (battle.canAttack(slime, target) === true) {\n        permissionText = '可';\n      }\n      row.textContent = slime.name + ' → ' + target.name + '：' + permissionText;\n      attackChecks.appendChild(row);\n    }\n  }\n}\nfunction renderBattleStatus(battle) {\n"
      },
      {
        title: "攻撃ルールの確認欄を更新",
        before: "  }\n  document.getElementById('next-turn').disabled = battle.finished;\n}\n\n",
        after: "  }\n  document.getElementById('next-turn').disabled = battle.finished;\n  renderAttackChecks(battle);\n}\n\n"
      },
    ],
  },
  '3': {
    html: [
      {
        title: '仲間のCPU操作チェック欄を追加',
        before: `<div id="actors"></div>`,
        after: `<div id="actors"></div><p><label><input type="checkbox" id="auto-friend">仲間スライムをCPU操作にする</label></p>`
      },
    ],
    js: [
      {
        title: "仲間の保持先・生成・参照とチェック状態を追加",
        before: "// 戦闘の進行と状態\nclass Battle {\n  #characters;\n  #turnNumber = 0;\n  #outcome = null;\n  #attackResults = [];\n  constructor() {\n    this.#characters = [\n      new Hero('勇者'),\n      new Slime('仲間スライム', '🟩', 'friend'),\n      new Wizard('魔法使い'),\n      new Slime('敵スライムA', '🟦', 'enemy'),\n      new Slime('敵スライムB', '🟦', 'enemy')\n    ];\n  }\n  get characters() {\n",
        after: "// 戦闘の進行と状態\nclass Battle {\n  #friendlySlime;\n  #characters;\n  #turnNumber = 0;\n  #outcome = null;\n  #attackResults = [];\n  #friendlySlimeCpuEnabled = false;\n  constructor() {\n    this.#friendlySlime = new Slime('仲間スライム', '🟩', 'friend');\n    this.#characters = [\n      new Hero('勇者'),\n      this.#friendlySlime,\n      new Wizard('魔法使い'),\n      new Slime('敵スライムA', '🟦', 'enemy'),\n      new Slime('敵スライムB', '🟦', 'enemy')\n    ];\n  }\n  get friendlySlime() {\n    return this.#friendlySlime;\n  }\n  get characters() {\n"
      },
      {
        title: "チェック状態の読み取り・更新を追加",
        before: "  getTargets(actor) {\n    return this.#characters.filter(target => this.canAttack(actor, target));\n  }\n  interrupt() {\n",
        after: "  getTargets(actor) {\n    return this.#characters.filter(target => this.canAttack(actor, target));\n  }\n  get friendlySlimeCpuEnabled() {\n    return this.#friendlySlimeCpuEnabled;\n  }\n  setFriendlySlimeCpuEnabled(enabled) {\n    this.#friendlySlimeCpuEnabled = enabled;\n  }\n  interrupt() {\n"
      },
      {
        title: "チェック状態を画面に反映",
        before: "}\n\nfunction showBattleStart(battle, selectedTarget) {\n  const log = document.getElementById('log');\n  log.replaceChildren();\n",
        after: "}\n\nfunction showBattleStart(battle, selectedTarget, friendlySlimeCpuEnabled) {\n  document.getElementById('auto-friend').checked = friendlySlimeCpuEnabled;\n  const log = document.getElementById('log');\n  log.replaceChildren();\n"
      },
      {
        title: "チェック状態を表示処理へ渡す",
        before: "    this.#battle = new Battle();\n    this.#playerSelection.refresh(this.#battle.getLivingEnemies());\n    showBattleStart(this.#battle, this.#playerSelection.target);\n  }\n  nextTurn() {\n",
        after: "    this.#battle = new Battle();\n    this.#playerSelection.refresh(this.#battle.getLivingEnemies());\n    showBattleStart(this.#battle, this.#playerSelection.target, this.#battle.friendlySlimeCpuEnabled);\n  }\n  nextTurn() {\n"
      },
      {
        title: "操作変更の受付を追加",
        before: "    renderBattleStatus(this.#battle, this.#playerSelection.target);\n  }\n}\n\n// 操作の受付\nconst game = new Game();\ndocument.getElementById('next-turn').addEventListener('click', () => game.nextTurn());\ndocument.getElementById('reset').addEventListener('click', () => game.startBattle());\n",
        after: "    renderBattleStatus(this.#battle, this.#playerSelection.target);\n  }\n  changeFriendlySlimeControl(cpuEnabled) {\n    this.#battle.setFriendlySlimeCpuEnabled(cpuEnabled);\n  }\n}\n\n// 操作の受付\nconst game = new Game();\ndocument.getElementById('auto-friend').addEventListener('change', () => game.changeFriendlySlimeControl(document.getElementById('auto-friend').checked));\ndocument.getElementById('next-turn').addEventListener('click', () => game.nextTurn());\ndocument.getElementById('reset').addEventListener('click', () => game.startBattle());\n"
      },
    ],
  },
};

export function applyPreparation(source, patches) {
  let preparedSource = source;
  const unmatched = [];
  for (const patch of patches) {
    const firstIndex = preparedSource.indexOf(patch.before);
    if (firstIndex === -1 || preparedSource.indexOf(patch.before, firstIndex + 1) !== -1 || preparedSource.includes(patch.after)) {
      unmatched.push(patch.title);
      continue;
    }
    preparedSource = preparedSource.slice(0, firstIndex) + patch.after + preparedSource.slice(firstIndex + patch.before.length);
  }
  if (unmatched.length !== 0) {
    return { preparedSource: null, unmatched: unmatched };
  }
  return { preparedSource: preparedSource, unmatched: [] };
}
