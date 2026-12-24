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
  #result = null;
  #attacks = [];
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
  get result() {
    return this.#result;
  }
  get finished() {
    return this.#result !== null;
  }
  get attacks() {
    return this.#attacks;
  }
  advanceTurn() {
    if (this.finished === true) {
      return;
    }
    this.#turnNumber++;
    this.#attacks = [];
    this.#attacks.push(this.hero.attack(this.enemySlime));
    if (this.enemySlime.isAlive() === true) {
      this.#attacks.push(this.friendlySlime.attack(this.enemySlime));
    }
    if (this.enemySlime.isAlive() === true) {
      this.#attacks.push(this.wizard.attack(this.enemySlime));
    }
    if (this.enemySlime.isAlive() === false) {
      this.#result = 'victory';
    } else {
      this.#attacks.push(this.enemySlime.attack(this.hero));
      if (this.hero.isAlive() === false) {
        this.#result = 'defeat';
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
function showAttack(container, result) {
  if (result.allowed === false) {
    showMessage(container, `${result.actor.name}は${result.target.name}を攻撃できない！`);
    return;
  }
  showMessage(container, `${result.actor.name}の${result.actor.attackName}！ ${result.target.name}に${result.damage}ダメージ！`);
}
function showTurn(battle) {
  const section = document.createElement('section');
  const heading = document.createElement('h3');
  heading.textContent = 'ターン' + battle.turnNumber;
  section.appendChild(heading);
  for (const attack of battle.attacks) {
    showAttack(section, attack);
  }
  if (battle.result === 'victory') {
    showMessage(section, '敵スライムを倒した！');
  }
  if (battle.result === 'defeat') {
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
      let result = '不可';
      if (slime.canAttack(target) === true) {
        result = '可';
      }
      row.textContent = slime.name + ' → ' + target.name + '：' + result;
      attackChecks.appendChild(row);
    }
  }
}
function render(battle) {
  const characterList = document.querySelector('.battle');
  characterList.replaceChildren();
  for (const actor of battle.characters) {
    const card = document.createElement('section');
    card.className = 'character';
    const sprite = document.createElement('div');
    sprite.className = 'sprite';
    sprite.textContent = actor.sprite;
    const name = document.createElement('h2');
    name.textContent = actor.name;
    const hp = document.createElement('p');
    hp.className = 'hp';
    hp.textContent = `HP: ${actor.hp}`;
    card.append(sprite, name, hp);
    characterList.appendChild(card);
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
  render(battle);
}
function nextTurn() {
  if (battle.finished === true) {
    return;
  }
  battle.advanceTurn();
  showTurn(battle);
  render(battle);
}
document.getElementById('next-turn').addEventListener('click', nextTurn);
document.getElementById('reset').addEventListener('click', resetGame);
resetGame();
