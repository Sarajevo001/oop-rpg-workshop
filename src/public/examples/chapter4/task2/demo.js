class Character {
  #hp;
  constructor(name, hp, attackPower, sprite, team, controller) {
    this.name = name;
    this.#hp = hp;
    this.attackPower = attackPower;
    this.sprite = sprite;
    this.team = team;
    this.controller = controller;
    this.attackName = '攻撃';
  }
  setController(controller) {
    this.controller = controller;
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
  constructor(name, controller) {
    super(name, 40, 8, '🧑‍🦱', 'friend', controller);
  }
}
class Wizard extends Character {
  constructor(name, controller) {
    super(name, 35, 6, '🧙', 'friend', controller);
    this.attackName = '魔法';
  }
}
class Slime extends Character {
  constructor(name, sprite, team, controller) {
    super(name, 30, 7, sprite, team, controller);
  }
}

// 標的の選択
class PlayerSelection {
  #target = null;
  select(target) {
    this.#target = target;
  }
  refresh(targets) {
    if (targets.length === 0) {
      this.#target = null;
    } else if (targets.includes(this.#target) === false) {
      this.#target = targets[0];
    }
  }
  choose(targets) {
    if (this.#target === null) {
      throw new Error('攻撃対象が選択されていません');
    }
    if (this.#target === undefined) {
      throw new Error('操作方法が不正な攻撃対象を返しました');
    }
    if (this.#target.isAlive() === false) {
      this.refresh(targets);
    }
    return this.#target;
  }
  get target() {
    return this.#target;
  }
}
const playerSelection = new PlayerSelection();
function getPlayerTarget(targets) {
  return playerSelection.choose(targets);
}
function chooseCpuTarget(targets) {
  if (targets.length === 0) {
    throw new Error('攻撃できる相手がいません');
  }
  let selected = targets[0];
  for (const target of targets) {
    if (target.hp > selected.hp) {
      selected = target;
    }
  }
  return selected;
}
const targetMemories = [];
function trackingControl(targets, actor) {
  let memory;
  for (const entry of targetMemories) {
    if (entry.actor === actor) {
      memory = entry;
      break;
    }
  }
  if (memory === undefined) {
    memory = { actor: actor, target: null };
    targetMemories.push(memory);
  }
  if (targets.includes(memory.target) === false) {
    memory.target = chooseCpuTarget(targets);
  }
  return memory.target;
}
function validateTarget(targets, target) {
  if (targets.includes(target) === false) {
    throw new Error('操作方法が不正な攻撃対象を返しました');
  }
}

// 戦闘の進行と状態
class Battle {
  #turnNumber = 0;
  #result = null;
  #attacks = [];
  constructor() {
    this.friendlySlime = new Slime('仲間スライム', '🟩', 'friend', getPlayerTarget);
    this.characters = [
      new Hero('勇者', getPlayerTarget),
      this.friendlySlime,
      new Wizard('魔法使い', getPlayerTarget),
      new Slime('敵スライムA', '🟦', 'enemy', trackingControl),
      new Slime('敵スライムB', '🟦', 'enemy', trackingControl)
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
  canAttack(actor, target) {
    return actor.isAlive() === true && target.isAlive() === true && actor.team !== target.team;
  }
  getTargets(actor) {
    return this.characters.filter(target => this.canAttack(actor, target));
  }
  interrupt() {
    this.#result = 'interrupted';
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
    for (const actor of this.characters) {
      if (actor.isAlive() === false) {
        continue;
      }
      const targets = this.getTargets(actor);
      if (targets.length === 0) {
        continue;
      }
      const target = actor.controller(targets, actor);
      validateTarget(targets, target);
      this.#attacks.push(actor.attack(target));
    }
    if (this.getLivingEnemies().length === 0) {
      this.#result = 'victory';
    } else if (this.getLivingAllies().length === 0) {
      this.#result = 'defeat';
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
function renderTargetOptions(battle) {
  const select = document.getElementById('friend-target');
  select.replaceChildren();
  const targets = battle.getLivingEnemies();
  for (const target of targets) {
    const option = document.createElement('option');
    option.value = String(battle.characters.indexOf(target));
    option.textContent = target.name;
    select.appendChild(option);
  }
  if (playerSelection.target !== null) {
    select.value = String(battle.characters.indexOf(playerSelection.target));
  }
  select.disabled = targets.length === 0;
}
function readSelectedTarget(battle) {
  const select = document.getElementById('friend-target');
  if (select.value === '') {
    return null;
  }
  for (const target of battle.getLivingEnemies()) {
    if (select.value === String(battle.characters.indexOf(target))) {
      return target;
    }
  }
  return undefined;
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
  renderTargetOptions(battle);
}

// 操作の受付と画面更新
let battle;
function resetGame() {
  targetMemories.length = 0;
  battle = new Battle();
  playerSelection.select(null);
  playerSelection.refresh(battle.getLivingEnemies());
  document.getElementById('auto-friend').checked = false;
  const log = document.getElementById('log');
  log.replaceChildren();
  showMessage(log, `${battle.getLivingEnemies().length}体の敵スライムが現れた！`);
  render(battle);
}
function nextTurn() {
  if (battle.finished === true) {
    return;
  }
  playerSelection.select(readSelectedTarget(battle));
  try {
    battle.advanceTurn();
  } catch (error) {
    battle.interrupt();
    console.error(error);
  }
  playerSelection.refresh(battle.getLivingEnemies());
  showTurn(battle);
  if (battle.result === 'interrupted') {
    showMessage(document.getElementById('log'), '戦闘を中断しました。「最初から」で再開してください。');
  }
  render(battle);
}
function changeAutoFriend() {
  if (document.getElementById('auto-friend').checked === true) {
    battle.friendlySlime.setController(chooseCpuTarget);
  } else {
    battle.friendlySlime.setController(getPlayerTarget);
  }
}
document.getElementById('auto-friend').addEventListener('change', changeAutoFriend);
document.getElementById('next-turn').addEventListener('click', nextTurn);
document.getElementById('reset').addEventListener('click', resetGame);
resetGame();
