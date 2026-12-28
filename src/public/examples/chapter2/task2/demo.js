class Character {
  #name;
  #hp;
  #attackPower;
  #sprite;
  constructor(name, hp, attackPower, sprite) {
    this.#name = name;
    this.#hp = hp;
    this.#attackPower = attackPower;
    this.#sprite = sprite;
  }
  get name() {
    return this.#name;
  }
  get hp() {
    return this.#hp;
  }
  get attackPower() {
    return this.#attackPower;
  }
  get sprite() {
    return this.#sprite;
  }
  get attackName() {
    return '攻撃';
  }
  isAlive() {
    return this.#hp > 0;
  }
  receiveDamage(damage) {
    this.#hp = this.#hp - damage;
    if (this.#hp < 0) {
      this.#hp = 0;
    }
  }
  attack(target) {
    target.receiveDamage(this.#attackPower);
    return { actor: this, target: target, damage: this.#attackPower };
  }
}
class Hero extends Character {
  constructor(name) {
    super(name, 40, 8, '🧑‍🦱');
  }
}
class Wizard extends Character {
  constructor(name) {
    super(name, 35, 6, '🧙');
  }
  get attackName() {
    return '魔法';
  }
}
class Slime extends Character {
  constructor(name, sprite) {
    super(name, 30, 7, sprite);
  }
}

// 戦闘の進行と状態
class Battle {
  #hero;
  #enemySlime;
  #friendlySlime;
  #wizard;
  #turnNumber = 0;
  #outcome = null;
  #attackResults = [];
  constructor() {
    this.#hero = new Hero('勇者');
    this.#enemySlime = new Slime('敵スライム', '🟦');
    this.#friendlySlime = new Slime('仲間スライム', '🟩');
    this.#wizard = new Wizard('魔法使い');
  }
  get hero() {
    return this.#hero;
  }
  get enemySlime() {
    return this.#enemySlime;
  }
  get friendlySlime() {
    return this.#friendlySlime;
  }
  get wizard() {
    return this.#wizard;
  }
  get characters() {
    return [this.#hero, this.#enemySlime, this.#friendlySlime, this.#wizard];
  }
  get turnNumber() {
    return this.#turnNumber;
  }
  get outcome() {
    return this.#outcome;
  }
  get finished() {
    return this.#outcome !== null;
  }
  get attackResults() {
    return this.#attackResults.map(attackResult => Object.assign({}, attackResult));
  }
  canAttack(actor, target) {
    if ((actor instanceof Slime) === false) {
      return true;
    }
    // 既存のクラス判定に、特定の個体を区別する例外が増える。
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
  resolveAttack(actor, target) {
    if (this.canAttack(actor, target) === false) {
      return { actor: actor, target: target, damage: 0, allowed: false };
    }
    const attackResult = actor.attack(target);
    attackResult.allowed = true;
    return attackResult;
  }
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
function showMessage(container, message) {
  const paragraph = document.createElement('p');
  paragraph.textContent = message;
  container.appendChild(paragraph);
}
function showAttack(container, attackResult) {
  if (attackResult.allowed === false) {
    showMessage(container, `${attackResult.actor.name}は${attackResult.target.name}を攻撃できない！`);
    return;
  }
  showMessage(container, `${attackResult.actor.name}の${attackResult.actor.attackName}！ ${attackResult.target.name}に${attackResult.damage}ダメージ！`);
}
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

function showBattleStart(battle) {
  const log = document.getElementById('log');
  log.replaceChildren();
  showMessage(log, 'スライムの攻撃可否ルールを検証中');
  renderBattleStatus(battle);
}

// ゲームの進行と現在の戦闘の管理
class Game {
  #battle;
  constructor() {
    this.startBattle();
  }
  startBattle() {
    this.#battle = new Battle();
    showBattleStart(this.#battle);
  }
  nextTurn() {
    if (this.#battle.finished === true) {
      return;
    }
    this.#battle.advanceTurn();
    showTurn(this.#battle);
    renderBattleStatus(this.#battle);
  }
}

// 操作の受付
const game = new Game();
document.getElementById('next-turn').addEventListener('click', () => game.nextTurn());
document.getElementById('reset').addEventListener('click', () => game.startBattle());
