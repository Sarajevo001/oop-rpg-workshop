class Character {
  #hp;
  constructor(name, hp, attackPower, sprite, team, targetSelector) {
    this.name = name;
    this.#hp = hp;
    this.attackPower = attackPower;
    this.sprite = sprite;
    this.team = team;
    this.targetSelector = targetSelector;
    this.attackName = '攻撃';
  }
  setTargetSelector(targetSelector) {
    this.targetSelector = targetSelector;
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
    return { actor: this, target: target, damage: this.attackPower };
  }
}
class Hero extends Character {
  constructor(name, targetSelector) {
    super(name, 40, 8, '🧑‍🦱', 'friend', targetSelector);
  }
}
class Wizard extends Character {
  constructor(name, targetSelector) {
    super(name, 35, 6, '🧙', 'friend', targetSelector);
    this.attackName = '魔法';
  }
}
class Slime extends Character {
  constructor(name, sprite, team, targetSelector) {
    super(name, 30, 7, sprite, team, targetSelector);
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
function choosePlayerTarget(targets) {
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
function chooseTrackingTarget(targets, actor) {
  let memory;
  for (const entry of targetMemories) {
    if (entry.actor === actor) {
      memory = entry;
      break;
    }
  }
  if (memory === undefined) {
    memory = { actor: actor, lockedTarget: null };
    targetMemories.push(memory);
  }
  if (targets.includes(memory.lockedTarget) === false) {
    memory.lockedTarget = chooseCpuTarget(targets);
  }
  return memory.lockedTarget;
}
function validateTarget(targets, target) {
  if (targets.includes(target) === false) {
    throw new Error('操作方法が不正な攻撃対象を返しました');
  }
}

// 戦闘の進行と状態
class Battle {
  #turnNumber = 0;
  #outcome = null;
  #attackResults = [];
  constructor() {
    this.friendlySlime = new Slime('仲間スライム', '🟩', 'friend', choosePlayerTarget);
    this.characters = [
      new Hero('勇者', choosePlayerTarget),
      this.friendlySlime,
      new Wizard('魔法使い', choosePlayerTarget),
      new Slime('敵スライムA', '🟦', 'enemy', chooseTrackingTarget),
      new Slime('敵スライムB', '🟦', 'enemy', chooseTrackingTarget)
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
    this.#outcome = 'interrupted';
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
    for (const actor of this.characters) {
      if (actor.isAlive() === false) {
        continue;
      }
      const targets = this.getTargets(actor);
      if (targets.length === 0) {
        continue;
      }
      const target = actor.targetSelector(targets, actor);
      validateTarget(targets, target);
      this.#attackResults.push(actor.attack(target));
    }
    if (this.getLivingEnemies().length === 0) {
      this.#outcome = 'victory';
    } else if (this.getLivingAllies().length === 0) {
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
  if (battle.outcome === 'interrupted') {
    showMessage(document.getElementById('log'), '戦闘を中断しました。「最初から」で再開してください。');
  }
}
function renderTargetOptions(battle) {
  const targetSelectElement = document.getElementById('friend-target');
  targetSelectElement.replaceChildren();
  const targets = battle.getLivingEnemies();
  for (const target of targets) {
    const option = document.createElement('option');
    option.value = String(battle.characters.indexOf(target));
    option.textContent = target.name;
    targetSelectElement.appendChild(option);
  }
  if (playerSelection.target !== null) {
    targetSelectElement.value = String(battle.characters.indexOf(playerSelection.target));
  }
  targetSelectElement.disabled = targets.length === 0;
}
function readSelectedTarget(battle) {
  const targetSelectElement = document.getElementById('friend-target');
  if (targetSelectElement.value === '') {
    return null;
  }
  for (const target of battle.getLivingEnemies()) {
    if (targetSelectElement.value === String(battle.characters.indexOf(target))) {
      return target;
    }
  }
  return undefined;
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
  renderTargetOptions(battle);
}

function showBattleStart(battle) {
  document.getElementById('auto-friend').checked = false;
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
    targetMemories.length = 0;
    this.#battle = new Battle();
    playerSelection.select(null);
    playerSelection.refresh(this.#battle.getLivingEnemies());
    showBattleStart(this.#battle);
  }
  nextTurn() {
    if (this.#battle.finished === true) {
      return;
    }
    playerSelection.select(readSelectedTarget(this.#battle));
    try {
      this.#battle.advanceTurn();
    } catch (error) {
      this.#battle.interrupt();
      console.error(error);
    }
    playerSelection.refresh(this.#battle.getLivingEnemies());
    showTurn(this.#battle);
    renderBattleStatus(this.#battle);
  }
  changeFriendlySlimeControl(cpuEnabled) {
    if (cpuEnabled === true) {
      this.#battle.friendlySlime.setTargetSelector(chooseCpuTarget);
    } else {
      this.#battle.friendlySlime.setTargetSelector(choosePlayerTarget);
    }
  }
}

// 操作の受付
const game = new Game();
document.getElementById('auto-friend').addEventListener('change', () => game.changeFriendlySlimeControl(document.getElementById('auto-friend').checked));
document.getElementById('next-turn').addEventListener('click', () => game.nextTurn());
document.getElementById('reset').addEventListener('click', () => game.startBattle());
