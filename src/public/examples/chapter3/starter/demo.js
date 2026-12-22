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
  constructor(name, team, sprite) {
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
let characters;
let finished;
let turnNumber = 0;
let currentTurnLog = null;
function logAttack(result) {
  if (result.allowed === false) {
    log(`${result.actor.name}は${result.target.name}を攻撃できない！`);
    return;
  }
  log(`${result.actor.name}の${result.actor.attackName}！ ${result.target.name}に${result.damage}ダメージ！`);
}
function log(message) {
  const p = document.createElement('p');
  p.textContent = message;
  if (currentTurnLog === null || currentTurnLog === undefined) {
    document.getElementById('log').appendChild(p);
  } else {
    currentTurnLog.appendChild(p);
  }
}
function renderAttackChecks() {
  const host = document.getElementById('attack-check');
  host.replaceChildren();
  for (const slime of characters.filter(character => character instanceof Slime)) {
    for (const target of characters) {
      const row = document.createElement('li');
      let result = '不可';
      if (slime.canAttack(target) === true) {
        result = '可';
      }
      row.textContent = slime.name + ' → ' + target.name + '：' + result;
      host.appendChild(row);
    }
  }
}
function beginTurnLog() {
  const section = document.createElement('section');
  const heading = document.createElement('h3');
  heading.textContent = 'ターン' + (++turnNumber);
  section.appendChild(heading);
  document.getElementById('log').prepend(section);
  currentTurnLog = section;
}
function living(team) {
  return characters.filter(c => c.team === team && c.isAlive() === true);
}
function enemies() {
  return living('enemy');
}
function allies() {
  return living('friend');
}
function render() {
  const host = document.getElementById('actors');
  host.replaceChildren();
  for (const character of characters) {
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
    host.appendChild(card);
  }
  document.getElementById('next-turn').disabled = finished;
  renderAttackChecks();
}
function nextTurn() {
  if (finished === true) {
    return;
  }
  beginTurnLog();
  for (const actor of allies()) {
    const targets = enemies();
    if (targets.length === 0) {
      break;
    }
    const target = targets[0];
    logAttack(actor.attack(target));
  }
  if (enemies().length === 0) {
    finished = true;
    log('敵スライムをすべて倒した！');
  } else {
    for (const enemy of enemies()) {
      const targets = allies();
      if (targets.length === 0) {
        break;
      }
      logAttack(enemy.attack(targets[0]));
    }
    if (allies().length === 0) {
      finished = true;
      log('味方が全員倒れた');
    }
  }
  currentTurnLog = null;
  render();
}
function resetGame() {
  characters = [
    new Hero('勇者'),
    new Slime('仲間スライム', 'friend', '🟩'),
    new Wizard('魔法使い'),
    new Slime('敵スライム', 'enemy', '🟦')
  ];
  finished = false;
  turnNumber = 0;
  currentTurnLog = null;
  document.getElementById('log').replaceChildren();
  log(`${enemies().length}体の敵スライムが現れた！`);
  render();
}
document.getElementById('next-turn').addEventListener('click', nextTurn);
document.getElementById('reset').addEventListener('click', resetGame);
resetGame();
