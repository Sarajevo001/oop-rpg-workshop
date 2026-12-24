class Character {
  #hp;
  constructor(name, hp, attackPower, sprite) {
    this.name = name;
    this.#hp = hp;
    this.attackPower = attackPower;
    this.sprite = sprite;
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
    return { actor: this, target: target, damage: this.attackPower };
  }
}
class Hero extends Character {
  constructor(name) {
    super(name, 40, 8, '🧑‍🦱');
  }
}
class Slime extends Character {
  constructor(name) {
    super(name, 30, 5, '🟦');
  }
}

// 戦闘の進行と状態
class Battle {
  #turnNumber = 0;
  #outcome = null;
  #attackResults = [];
  constructor() {
    this.hero = new Hero('勇者');
    this.enemySlime = new Slime('敵スライム');
  }
  get characters() {
    return [this.hero, this.enemySlime];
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
    if (this.enemySlime.isAlive() === false) {
      this.#outcome = 'victory';
      return;
    }
    this.#attackResults.push(this.enemySlime.attack(this.hero));
    if (this.hero.isAlive() === false) {
      this.#outcome = 'defeat';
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
  showMessage(container, `${attackResult.actor.name}の攻撃！ ${attackResult.target.name}に${attackResult.damage}ダメージ！`);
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
    showMessage(section, `${battle.enemySlime.name}を倒した！ 勇者の勝ち！`);
  }
  if (battle.outcome === 'defeat') {
    showMessage(section, '勇者は倒れてしまった……。');
  }
  document.getElementById('log').prepend(section);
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
}

// 操作の受付と画面更新
let battle;
function resetGame() {
  battle = new Battle();
  const log = document.getElementById('log');
  log.replaceChildren();
  showMessage(log, '敵スライムが現れた！');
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
