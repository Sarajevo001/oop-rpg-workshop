// 課題2開始版から、課題1の実装を上書きしない準備差分だけを取り出す。
// 対応する2段階の教材と一致することを tests/verify_task2_preparation.mjs で検査する。
export const preparationPatches = {
  '2': {
    html: [
      {
        title: '魔法使いが参戦する説明',
        before: `勇者と仲間スライムが敵スライムを攻撃します。`,
        after: `勇者・仲間スライム・魔法使いが敵スライムを攻撃します。`
      },
      {
        title: '攻撃ルールの確認欄を追加',
        before: `<h2>戦闘ログ</h2>`,
        after: `<h2>攻撃ルールの確認（HPとは無関係）</h2><ul id="attack-check"></ul><h2>戦闘ログ</h2>`
      },
    ],
    js: [
      {
        title: '攻撃名を設定',
        before: `    this.attackPower = attackPower;
    this.sprite = sprite;
  }
  get hp() {
`,
        after: `    this.attackPower = attackPower;
    this.sprite = sprite;
    this.attackName = '攻撃';
  }
  get hp() {
`
      },
      {
        title: 'Wizardクラスを追加',
        before: `  }
}
class Slime extends Character {
  constructor(name, sprite) {
`,
        after: `  }
}
class Wizard extends Character {
  constructor(name) {
    super(name, 35, 6, '🧙');
    this.attackName = '魔法';
  }
}
class Slime extends Character {
  constructor(name, sprite) {
`
      },
      {
        title: '魔法使いを生成して一覧に追加',
        before: `    this.enemySlime = new Slime('敵スライム', '🟦');
    this.friendlySlime = new Slime('仲間スライム', '🟩');
  }
  get characters() {
    return [this.hero, this.enemySlime, this.friendlySlime];
  }
  get turnNumber() {
`,
        after: `    this.enemySlime = new Slime('敵スライム', '🟦');
    this.friendlySlime = new Slime('仲間スライム', '🟩');
    this.wizard = new Wizard('魔法使い');
  }
  get characters() {
    return [this.hero, this.enemySlime, this.friendlySlime, this.wizard];
  }
  get turnNumber() {
`
      },
      {
        title: '魔法使いをターンに参加させる',
        before: `      this.#attackResults.push(this.resolveAttack(this.friendlySlime, this.enemySlime));
    }
    if (this.enemySlime.isAlive() === false) {
      this.#outcome = 'victory';
`,
        after: `      this.#attackResults.push(this.resolveAttack(this.friendlySlime, this.enemySlime));
    }
    if (this.enemySlime.isAlive() === true) {
      this.#attackResults.push(this.resolveAttack(this.wizard, this.enemySlime));
    }
    if (this.enemySlime.isAlive() === false) {
      this.#outcome = 'victory';
`
      },
      {
        title: '攻撃ログに攻撃名を表示',
        before: `    return;
  }
  showMessage(container, \`\${attackResult.actor.name}の攻撃！ \${attackResult.target.name}に\${attackResult.damage}ダメージ！\`);
}
function showTurn(battle) {
`,
        after: `    return;
  }
  showMessage(container, \`\${attackResult.actor.name}の\${attackResult.actor.attackName}！ \${attackResult.target.name}に\${attackResult.damage}ダメージ！\`);
}
function showTurn(battle) {
`
      },
      {
        title: '攻撃可否の確認欄を描画する関数を追加',
        before: `  }
  document.getElementById('log').prepend(section);
}
function renderBattleStatus(battle) {
`,
        after: `  }
  document.getElementById('log').prepend(section);
}
function renderAttackChecks(battle) {
  const attackChecks = document.getElementById('attack-check');
  attackChecks.replaceChildren();
  for (const slime of [battle.enemySlime, battle.friendlySlime]) {
    for (const target of [battle.hero, battle.enemySlime, battle.friendlySlime, battle.wizard]) {
      const row = document.createElement('li');
      let permissionText = '不可';
      if (battle.canAttack(slime, target) === true) {
        permissionText = '可';
      }
      row.textContent = slime.name + ' → ' + target.name + '：' + permissionText;
      attackChecks.appendChild(row);
    }
  }
}
function renderBattleStatus(battle) {
`
      },
      {
        title: '画面更新時に確認欄も更新',
        before: `  }
  document.getElementById('next-turn').disabled = battle.finished;
}

`,
        after: `  }
  document.getElementById('next-turn').disabled = battle.finished;
  renderAttackChecks(battle);
}

`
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
        title: 'チェック状態と仲間の参照を追加',
        before: `  #outcome = null;
  #attackResults = [];
  constructor() {
    this.characters = [
      new Hero('勇者'),
      new Slime('仲間スライム', '🟩', 'friend'),
      new Wizard('魔法使い'),
      new Slime('敵スライムA', '🟦', 'enemy'),
`,
        after: `  #outcome = null;
  #attackResults = [];
  #friendlySlimeCpuEnabled = false;
  constructor() {
    this.friendlySlime = new Slime('仲間スライム', '🟩', 'friend');
    this.characters = [
      new Hero('勇者'),
      this.friendlySlime,
      new Wizard('魔法使い'),
      new Slime('敵スライムA', '🟦', 'enemy'),
`
      },
      {
        title: 'チェック状態を保存するメソッドを追加',
        before: `  getTargets(actor) {
    return this.characters.filter(target => this.canAttack(actor, target));
  }
  interrupt() {
`,
        after: `  getTargets(actor) {
    return this.characters.filter(target => this.canAttack(actor, target));
  }
  setFriendlySlimeCpuEnabled(enabled) {
    this.#friendlySlimeCpuEnabled = enabled;
  }
  interrupt() {
`
      },
      {
        title: '戦闘開始時にチェックを外す',
        before: `
function showBattleStart(battle) {
  const log = document.getElementById('log');
  log.replaceChildren();
`,
        after: `
function showBattleStart(battle) {
  document.getElementById('auto-friend').checked = false;
  const log = document.getElementById('log');
  log.replaceChildren();
`
      },
      {
        title: 'チェック変更をBattleに伝える',
        before: `    renderBattleStatus(this.#battle);
  }
}

// 操作の受付
const game = new Game();
document.getElementById('next-turn').addEventListener('click', () => game.nextTurn());
document.getElementById('reset').addEventListener('click', () => game.startBattle());
`,
        after: `    renderBattleStatus(this.#battle);
  }
  changeFriendlySlimeControl(cpuEnabled) {
    this.#battle.setFriendlySlimeCpuEnabled(cpuEnabled);
  }
}

// 操作の受付
const game = new Game();
document.getElementById('auto-friend').addEventListener('change', () => game.changeFriendlySlimeControl(document.getElementById('auto-friend').checked));
document.getElementById('next-turn').addEventListener('click', () => game.nextTurn());
document.getElementById('reset').addEventListener('click', () => game.startBattle());
`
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
