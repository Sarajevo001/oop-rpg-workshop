// キャラクターに共通する情報と攻撃処理を定義する。
class Character {
  // キャラクターの名前。
  #name;
  // キャラクターの現在のHP。
  #hp;
  // キャラクターの攻撃力。
  #attackPower;
  // 画面に表示する絵文字。
  #sprite;
  // キャラクターの初期情報を設定する。
  constructor(name, hp, attackPower, sprite) {
    this.#name = name;
    this.#hp = hp;
    this.#attackPower = attackPower;
    this.#sprite = sprite;
  }
  // キャラクターの名前を返す。
  get name() {
    return this.#name;
  }
  // キャラクターの現在のHPを返す。
  get hp() {
    return this.#hp;
  }
  // キャラクターの攻撃力を返す。
  get attackPower() {
    return this.#attackPower;
  }
  // 画面に表示する絵文字を返す。
  get sprite() {
    return this.#sprite;
  }
  // 攻撃時に表示する行動名を返す。
  get attackName() {
    return '攻撃';
  }
  // HPが残っているかを判定する。
  isAlive() {
    return this.#hp > 0;
  }
  // HPからダメージを引き、0未満にならないようにする。
  receiveDamage(damage) {
    this.#hp = this.#hp - damage;
    if (this.#hp < 0) {
      this.#hp = 0;
    }
  }
  // 相手のreceiveDamageに攻撃力を渡し、攻撃力を含む攻撃結果を返す。
  attack(target) {
    target.receiveDamage(this.#attackPower);
    return { actor: this, target: target, damage: this.#attackPower };
  }
}
// 勇者を表すキャラクター。
class Hero extends Character {
  // 勇者の初期情報を設定する。
  constructor(name) {
    super(name, 40, 8, '🧑‍🦱');
  }
}
// 魔法使いを表すキャラクター。
class Wizard extends Character {
  // 魔法使いの初期情報を設定する。
  constructor(name) {
    super(name, 35, 6, '🧙');
  }
  // 攻撃時に表示する行動名を返す。
  get attackName() {
    return '魔法';
  }
}
// スライムを表すキャラクター。
class Slime extends Character {
  // スライムの初期情報を設定する。
  constructor(name, sprite) {
    super(name, 30, 7, sprite);
  }
}

// 一回の戦闘の進行と状態を管理する。
class Battle {
  // 戦闘に参加する勇者。
  #hero;
  // 戦闘に参加する敵スライム。
  #enemySlime;
  // 戦闘に参加する仲間スライム。
  #friendlySlime;
  // 戦闘に参加する魔法使い。
  #wizard;
  // 現在のターン番号。
  #turnNumber = 0;
  // 戦闘の結果。戦闘が終わっていなければnull。
  #outcome = null;
  // 現在のターンの攻撃結果の一覧。
  #attackResults = [];
  // 戦闘に参加するキャラクターを準備する。
  constructor() {
    this.#hero = new Hero('勇者');
    this.#enemySlime = new Slime('敵スライム', '🟦');
    this.#friendlySlime = new Slime('仲間スライム', '🟩');
    this.#wizard = new Wizard('魔法使い');
  }
  // 戦闘に参加する勇者を返す。
  get hero() {
    return this.#hero;
  }
  // 戦闘に参加する敵スライムを返す。
  get enemySlime() {
    return this.#enemySlime;
  }
  // 戦闘に参加する仲間スライムを返す。
  get friendlySlime() {
    return this.#friendlySlime;
  }
  // 戦闘に参加する魔法使いを返す。
  get wizard() {
    return this.#wizard;
  }
  // 戦闘に参加するキャラクターの一覧を返す。
  get characters() {
    return [this.#hero, this.#enemySlime, this.#friendlySlime, this.#wizard];
  }
  // 現在のターン番号を返す。
  get turnNumber() {
    return this.#turnNumber;
  }
  // 戦闘の結果を返す。
  get outcome() {
    return this.#outcome;
  }
  // 戦闘が終了したか判定する。
  get finished() {
    return this.#outcome !== null;
  }
  // 現在のターンの攻撃結果の一覧（各記録のコピー）を返す。
  get attackResults() {
    return this.#attackResults.map(attackResult => Object.assign({}, attackResult));
  }
  // この段階の攻撃ルールに基づき、攻撃者が指定された相手を攻撃できるか判定する。
  canAttack(actor, target) {
    if ((actor instanceof Slime) === false) {
      return true;
    }
    if (actor === this.#friendlySlime) {
      if (target === this.#enemySlime) {
        return true;
      }
      return false;
    }
    if (actor === this.#enemySlime) {
      if (target === this.#friendlySlime) {
        return true;
      }
      if (target instanceof Hero) {
        return true;
      }
      if (target instanceof Wizard) {
        return true;
      }
      return false;
    }
    return false;
  }
  // 攻撃の可否を確認し、可能なら攻撃して結果を返す。
  resolveAttack(actor, target) {
    if (this.canAttack(actor, target) === false) {
      return { actor: actor, target: target, damage: 0, allowed: false };
    }
    const attackResult = actor.attack(target);
    attackResult.allowed = true;
    return attackResult;
  }
  // 戦闘中なら1ターン進め、攻撃結果と戦闘の状態を更新する。
  advanceTurn() {
    if (this.finished === true) {
      return;
    }
    this.#turnNumber++;
    this.#attackResults = [];
    this.#attackResults.push(this.resolveAttack(this.#hero, this.#enemySlime));
    if (this.#enemySlime.isAlive() === true) {
      this.#attackResults.push(this.resolveAttack(this.#friendlySlime, this.#enemySlime));
    }
    if (this.#enemySlime.isAlive() === true) {
      this.#attackResults.push(this.resolveAttack(this.#wizard, this.#enemySlime));
    }
    if (this.#enemySlime.isAlive() === false) {
      this.#outcome = 'victory';
    } else {
      this.#attackResults.push(this.resolveAttack(this.#enemySlime, this.#hero));
      if (this.#hero.isAlive() === false) {
        this.#outcome = 'defeat';
      }
    }
  }
}

// 画面表示
// 指定された表示領域にメッセージを追加する。
function showMessage(container, message) {
  const paragraph = document.createElement('p');
  paragraph.textContent = message;
  container.appendChild(paragraph);
}
// 攻撃結果を戦闘ログに表示する。
function showAttack(container, attackResult) {
  if (attackResult.allowed === false) {
    showMessage(container, `${attackResult.actor.name}は${attackResult.target.name}を攻撃できない！`);
    return;
  }
  showMessage(container, `${attackResult.actor.name}の${attackResult.actor.attackName}！ ${attackResult.target.name}に${attackResult.damage}ダメージ！`);
}
// 現在のターンの攻撃結果と勝敗等を戦闘ログに表示する。
function showTurn(battle) {
  const section = document.createElement('section');
  const heading = document.createElement('h3');
  heading.textContent = 'ターン' + battle.turnNumber;
  section.appendChild(heading);
  for (const attackResult of battle.attackResults) {
    showAttack(section, attackResult);
  }
  if (battle.outcome === 'victory') {
    showMessage(section, '戦闘に勝利した！');
  }
  if (battle.outcome === 'defeat') {
    showMessage(section, '戦闘に敗北した……。');
  }
  document.getElementById('log').prepend(section);
}
// スライムから各キャラクターへの攻撃可否を画面に表示する。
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
// キャラクターの状態と操作画面を更新する。
function renderBattleStatus(battle) {
  const characterListElement = document.getElementById('actors');
  characterListElement.replaceChildren();
  for (const character of battle.characters) {
    const card = document.createElement('article');
    card.className = 'character';
    card.append(Object.assign(document.createElement('div'), {
      className: 'sprite',
      textContent: character.sprite
    }));
    card.append(Object.assign(document.createElement('h2'), {
      textContent: character.name
    }));
    card.append(Object.assign(document.createElement('p'), {
      textContent: 'HP: ' + character.hp
    }));
    characterListElement.appendChild(card);
  }
  document.getElementById('next-turn').disabled = battle.finished;
  renderAttackChecks(battle);
}

// 戦闘開始時の画面と戦闘ログを初期化する。
function showBattleStart(battle) {
  const log = document.getElementById('log');
  log.replaceChildren();
  showMessage(log, 'スライムの攻撃可否ルールを検証中');
  renderBattleStatus(battle);
}

// ゲームの進行と現在の戦闘を管理する。
class Game {
  // 現在の戦闘。
  #battle;
  // ゲーム開始時の戦闘を準備する。
  constructor() {
    this.startBattle();
  }
  // 新しい戦闘を開始し、開始時の画面を表示する。
  startBattle() {
    this.#battle = new Battle();
    showBattleStart(this.#battle);
  }
  // 戦闘中なら1ターン進め、結果を画面に反映する。
  nextTurn() {
    if (this.#battle.finished === true) {
      return;
    }
    this.#battle.advanceTurn();
    showTurn(this.#battle);
    renderBattleStatus(this.#battle);
  }
}

// 操作を受け付けるゲームのインスタンス。
const game = new Game();
document.getElementById('next-turn').addEventListener('click', () => game.nextTurn());
document.getElementById('reset').addEventListener('click', () => game.startBattle());
