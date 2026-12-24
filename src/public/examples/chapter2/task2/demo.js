class Character {
  #hp;
  constructor(name, hp, attackPower, sprite) {
    this.name = name;
    this.#hp = hp;
    this.attackPower = attackPower;
    this.sprite = sprite;
    this.attackName = '攻撃';
  }
  get hp() {
    return this.#hp;
  }
  isAlive() {
    return this.#hp > 0;
  }
  receiveDamage(damage) {
    this.#hp = Math.max(0, this.#hp - damage);
  }
  attack(target) {
    target.receiveDamage(this.attackPower);
    return { actor: this, target: target, damage: this.attackPower, allowed: true };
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
    this.attackName = '魔法';
  }
}
class Slime extends Character {
  constructor(name, sprite) {
    super(name, 30, 7, sprite);
  }
  canAttack(target) {
    // 既存のクラス判定に、特定の個体を区別する例外が増える。
    if (this === battle.friendlySlime) {
      if (target === battle.enemySlime) {
        return true;
      }
      return false;
    }
    if (this === battle.enemySlime) {
      if (target === battle.friendlySlime) {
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
  attack(target) {
    if (this.canAttack(target) === false) {
      return { actor: this, target: target, damage: 0, allowed: false };
    }
    return super.attack(target);
  }
}

// 戦闘の進行と状態
class Battle {
  #turnNumber = 0;
  #outcome = null;
  #attackResults = [];
  constructor() {
    this.hero = new Hero('勇者');
    this.enemySlime = new Slime('敵スライム', '🟦');
    this.friendlySlime = new Slime('仲間スライム', '🟩');
    this.wizard = new Wizard('魔法使い');
  }
  get characters() {
    return [this.hero, this.enemySlime, this.friendlySlime, this.wizard];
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
    return this.#attackResults;
  }
  advanceTurn() {
    if (this.finished === true) {
      return;
    }
    this.#turnNumber++;
    this.#attackResults = [];
    this.#attackResults.push(this.hero.attack(this.enemySlime));
    if (this.enemySlime.isAlive() === true) {
      this.#attackResults.push(this.friendlySlime.attack(this.enemySlime));
    }
    if (this.enemySlime.isAlive() === true) {
      this.#attackResults.push(this.wizard.attack(this.enemySlime));
    }
    if (this.enemySlime.isAlive() === false) {
      this.#outcome = 'victory';
    } else {
      this.#attackResults.push(this.enemySlime.attack(this.hero));
      if (this.hero.isAlive() === false) {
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
    showMessage(section, '敵スライムを倒した！');
  }
  if (battle.outcome === 'defeat') {
    showMessage(section, '勇者は倒れた……。');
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
      if (slime.canAttack(target) === true) {
        permissionText = '可';
      }
      row.textContent = slime.name + ' → ' + target.name + '：' + permissionText;
      attackChecks.appendChild(row);
    }
  }
}
function renderBattleStatus(battle) {
  const characterListElement = document.querySelector('.battle');
  characterListElement.replaceChildren();
  for (const character of battle.characters) {
    const card = document.createElement('section');
    card.className = 'character';
    const spriteElement = document.createElement('div');
    spriteElement.className = 'sprite';
    spriteElement.textContent = character.sprite;
    const nameElement = document.createElement('h2');
    nameElement.textContent = character.name;
    const hpElement = document.createElement('p');
    hpElement.className = 'hp';
    hpElement.textContent = `HP: ${character.hp}`;
    card.append(spriteElement, nameElement, hpElement);
    characterListElement.appendChild(card);
  }
  document.getElementById('next-turn').disabled = battle.finished;
  renderAttackChecks(battle);
}

// 操作の受付と画面更新
let battle;
function resetGame() {
  battle = new Battle();
  const log = document.getElementById('log');
  log.replaceChildren();
  showMessage(log, 'スライムの攻撃可否ルールを検証中');
  renderBattleStatus(battle);
}
function nextTurn() {
  if (battle.finished === true) {
    return;
  }
  battle.advanceTurn();
  showTurn(battle);
  renderBattleStatus(battle);
}
document.getElementById('next-turn').addEventListener('click', nextTurn);
document.getElementById('reset').addEventListener('click', resetGame);
resetGame();
