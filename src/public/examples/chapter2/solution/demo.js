class Character {
  #hp;
  constructor(name, hp, attackPower, sprite, team) {
    this.name = name;
    this.#hp = hp;
    this.attackPower = attackPower;
    this.sprite = sprite;
    this.team = team;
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
    super(name, 40, 8, '🧑‍🦱', 'friend');
  }
}
class Wizard extends Character {
  constructor(name) {
    super(name, 35, 6, '🧙', 'friend');
    this.attackName = '魔法';
  }
}
class Slime extends Character {
  constructor(name, sprite, team) {
    super(name, 30, 7, sprite, team);
  }
  canAttack(target) {
    if (this.team !== target.team) {
      return true;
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
    this.characters = [
      new Hero('勇者'),
      new Slime('仲間スライム', '🟩', 'friend'),
      new Wizard('魔法使い'),
      new Slime('敵スライム', '🟦', 'enemy')
    ];
  }
  getLivingCharacters(team) {
    return this.characters.filter(character => character.team === team && character.isAlive() === true);
  }
  getLivingEnemies() {
    return this.getLivingCharacters('enemy');
  }
  getLivingAllies() {
    return this.getLivingCharacters('friend');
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
    for (const actor of this.getLivingAllies()) {
      const targets = this.getLivingEnemies();
      if (targets.length === 0) {
        break;
      }
      this.#attacks.push(actor.attack(targets[0]));
    }
    if (this.getLivingEnemies().length === 0) {
      this.#result = 'victory';
    } else {
      for (const enemy of this.getLivingEnemies()) {
        const targets = this.getLivingAllies();
        if (targets.length === 0) {
          break;
        }
        this.#attacks.push(enemy.attack(targets[0]));
      }
      if (this.getLivingAllies().length === 0) {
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
    showMessage(section, '敵スライムをすべて倒した！');
  }
  if (battle.result === 'defeat') {
    showMessage(section, '味方が全員倒れた');
  }
  document.getElementById('log').prepend(section);
}
function renderAttackChecks(battle) {
  const attackChecks = document.getElementById('attack-check');
  attackChecks.replaceChildren();
  for (const slime of battle.characters.filter(character => character instanceof Slime)) {
    for (const target of battle.characters) {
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
  const characterList = document.getElementById('actors');
  characterList.replaceChildren();
  for (const character of battle.characters) {
    const card = document.createElement('article');
    card.className = 'character';
    const sprite = document.createElement('div');
    sprite.className = 'sprite';
    sprite.textContent = character.sprite;
    const name = document.createElement('h2');
    name.textContent = character.name;
    const hp = document.createElement('p');
    hp.textContent = 'HP: ' + character.hp;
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
  showMessage(log, `${battle.getLivingEnemies().length}体の敵スライムが現れた！`);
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
