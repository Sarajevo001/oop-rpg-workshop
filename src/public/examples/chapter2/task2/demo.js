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
    if (this === friendlySlime) {
      if (target === enemySlime) {
        return true;
      }
      return false;
    }
    if (this === enemySlime) {
      if (target === friendlySlime) {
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
let hero;
let enemySlime;
let friendlySlime;
let wizard;
let finished;
let turnNumber = 0;
let currentTurnLog = null;
function logAttack(result) {
  if (result.allowed === false) {
    showMessage(`${result.actor.name}は${result.target.name}を攻撃できない！`);
    return;
  }
  showMessage(`${result.actor.name}の${result.actor.attackName}！ ${result.target.name}に${result.damage}ダメージ！`);
}
function showMessage(message) {
  const p = document.createElement('p');
  p.textContent = message;
  if (currentTurnLog === null || currentTurnLog === undefined) {
    document.querySelector('#log').appendChild(p);
  } else {
    currentTurnLog.appendChild(p);
  }
}
function render() {
  const host = document.querySelector('.battle');
  host.replaceChildren();
  for (const actor of [hero, enemySlime, friendlySlime, wizard]) {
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
    host.appendChild(card);
  }
  document.querySelector('#next-turn').disabled = finished;
  renderAttackChecks();
}
function renderAttackChecks() {
  const host = document.getElementById('attack-check');
  host.replaceChildren();
  for (const slime of [enemySlime, friendlySlime]) {
    for (const target of [hero, enemySlime, friendlySlime, wizard]) {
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
  document.querySelector('#log').prepend(section);
  currentTurnLog = section;
}
function nextTurn() {
  if (finished === true) {
    return;
  }
  beginTurnLog();
  logAttack(hero.attack(enemySlime));
  if (enemySlime.isAlive() === true) {
    logAttack(friendlySlime.attack(enemySlime));
  }
  if (enemySlime.isAlive() === true) {
    logAttack(wizard.attack(enemySlime));
  }
  if (enemySlime.isAlive() === false) {
    showMessage('敵スライムを倒した！');
    finished = true;
  } else {
    logAttack(enemySlime.attack(hero));
    if (hero.isAlive() === false) {
      showMessage('勇者は倒れた……。');
      finished = true;
    }
  }
  render();
}
function resetGame() {
  hero = new Hero('勇者');
  enemySlime = new Slime('敵スライム', '🟦');
  friendlySlime = new Slime('仲間スライム', '🟩');
  wizard = new Wizard('魔法使い');
  finished = false;
  turnNumber = 0;
  currentTurnLog = null;
  document.querySelector('#log').replaceChildren();
  showMessage('スライムの攻撃可否ルールを検証中');
  render();
}
document.querySelector('#next-turn').addEventListener('click', nextTurn);
document.querySelector('#reset').addEventListener('click', resetGame);
resetGame();
