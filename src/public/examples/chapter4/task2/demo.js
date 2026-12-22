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
  constructor(name, team, sprite, controller) {
    super(name, 30, 7, sprite, team, controller);
  }
}
let characters;
let friendlySlime;
let finished;
let turnNumber = 0;
let currentTurnLog = null;
function logAttack(result) {
  log(`${result.actor.name}の${result.actor.attackName}！ ${result.target.name}に${result.damage}ダメージ！`);
}
function log(message) {
  const p = document.createElement('p');
  p.textContent = message;
  if (currentTurnLog === null) {
    document.getElementById('log').appendChild(p);
  } else {
    currentTurnLog.appendChild(p);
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
function canAttack(actor, target) {
  return actor.isAlive() === true && target.isAlive() === true && actor.team !== target.team;
}
function getTargets(actor) {
  return characters.filter(target => canAttack(actor, target));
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
  updateTargetOptions();
  document.getElementById('friend-target').disabled = document.getElementById('friend-target').options.length === 0;
}
function updateTargetOptions() {
  const select = document.getElementById('friend-target');
  const previous = select.value;
  select.replaceChildren();
  characters.forEach((character, index) => {
    if (character.team !== 'enemy' || character.isAlive() === false) {
      return;
    }
    const option = document.createElement('option');
    option.value = String(index);
    option.textContent = character.name;
    select.appendChild(option);
  });
  const preserved = Array.from(select.options).some(option => option.value === previous);
  if (preserved === true) {
    select.value = previous;
  } else if (select.options.length > 0) {
    select.selectedIndex = 0;
  }
  select.disabled = select.options.length === 0;
}
function validateTarget(targets, target) {
  if (targets.includes(target) === false) {
    throw new Error('操作方法が不正な攻撃対象を返しました');
  }
}
function playerControl(targets) {
  const value = document.getElementById('friend-target').value;
  if (value === '') {
    throw new Error('攻撃対象が選択されていません');
  }
  return targets.find(target => String(characters.indexOf(target)) === value);
}
function cpuControl(targets) {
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
  let memory = targetMemories.find(item => item.actor === actor);
  if (memory === undefined) {
    memory = { actor: actor, target: null };
    targetMemories.push(memory);
  }
  if (targets.includes(memory.target) === false) {
    memory.target = cpuControl(targets);
  }
  return memory.target;
}
function nextTurn() {
  if (finished === true) {
    return;
  }
  beginTurnLog();
  for (const actor of characters) {
    if (actor.isAlive() === false) {
      continue;
    }
    const targets = getTargets(actor);
    if (targets.length === 0) {
      break;
    }
    const target = actor.controller(targets, actor);
    validateTarget(targets, target);
    logAttack(actor.attack(target));
    updateTargetOptions();
  }
  if (enemies().length === 0) {
    finished = true;
    log('敵スライムをすべて倒した！');
  } else if (allies().length === 0) {
    finished = true;
    log('味方が全員倒れた');
  }
  currentTurnLog = null;
  render();
}
function resetGame() {
  targetMemories.length = 0;
  friendlySlime = new Slime('仲間スライム', 'friend', '🟩', playerControl);
  characters = [
    new Hero('勇者', playerControl),
    friendlySlime,
    new Wizard('魔法使い', playerControl),
    new Slime('敵スライムA', 'enemy', '🟦', trackingControl),
    new Slime('敵スライムB', 'enemy', '🟦', trackingControl)
  ];
  finished = false;
  turnNumber = 0;
  currentTurnLog = null;
  document.getElementById('log').replaceChildren();
  document.getElementById('auto-friend').checked = false;
  document.getElementById('friend-target').value = '';
  updateTargetOptions();
  log(`${enemies().length}体の敵スライムが現れた！`);
  render();
}
document.getElementById('next-turn').addEventListener('click', () => {
  try {
    nextTurn();
  } catch (error) {
    currentTurnLog = null;
    finished = true;
    log('戦闘を中断しました。「最初から」で再開してください。');
    console.error(error);
    render();
  }
});
document.getElementById('reset').addEventListener('click', resetGame);
document.getElementById('auto-friend').addEventListener('change', () => {
  if (document.getElementById('auto-friend').checked === true) {
    friendlySlime.controller = cpuControl;
  } else {
    friendlySlime.controller = playerControl;
  }
  render();
});
resetGame();
