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
    this.#hp = this.#hp - damage;
    if (this.#hp < 0) {
      this.#hp = 0;
    }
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
}

// 戦闘の進行と状態
class Battle {
  #turnNumber = 0;
  #outcome = null;
  #attackResults = [];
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
  get outcome() {
    return this.#outcome;
  }
  get finished() {
    return this.#outcome !== null;
  }
  get attackResults() {
    return this.#attackResults;
  }
  canAttack(actor, target) {
    if (actor.team !== target.team) {
      return true;
    }
    return false;
  }
  resolveAttack(actor, target) {
    if (this.canAttack(actor, target) === false) {
      return { actor: actor, target: target, damage: 0, allowed: false };
    }
    return actor.attack(target);
  }
  advanceTurn() {
    if (this.finished === true) {
      return;
    }
    this.#turnNumber++;
    this.#attackResults = [];
    for (const actor of this.getLivingAllies()) {
      const targets = this.getLivingEnemies();
      if (targets.length === 0) {
        break;
      }
      this.#attackResults.push(this.resolveAttack(actor, targets[0]));
    }
    if (this.getLivingEnemies().length === 0) {
      this.#outcome = 'victory';
    } else {
      for (const enemy of this.getLivingEnemies()) {
        const targets = this.getLivingAllies();
        if (targets.length === 0) {
          break;
        }
        this.#attackResults.push(this.resolveAttack(enemy, targets[0]));
      }
      if (this.getLivingAllies().length === 0) {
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
    showMessage(section, '敵スライムをすべて倒した！');
  }
  if (battle.outcome === 'defeat') {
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
  showMessage(log, `${battle.getLivingEnemies().length}体の敵スライムが現れた！`);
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
