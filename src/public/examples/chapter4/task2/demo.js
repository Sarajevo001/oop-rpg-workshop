class Hero {
  constructor(name, controller) {
    this.name = name;
    this.controller = controller;
    this.hp = 40;
    this.sprite = '🧑‍🦱';
    this.team = 'friend';
  }
  attack(target) {
    const damage = 8;
    target.hp = Math.max(0, target.hp - damage);
    return `${this.name}の攻撃！ ${target.name}に${damage}ダメージ！`;
  }
}
class Wizard {
  constructor(name, controller) {
    this.name = name;
    this.controller = controller;
    this.hp = 35;
    this.sprite = '🧙';
    this.team = 'friend';
  }
  attack(target) {
    const damage = 6;
    target.hp = Math.max(0, target.hp - damage);
    return `${this.name}の魔法！ ${target.name}に${damage}ダメージ！`;
  }
}
class Slime {
  constructor(name, team, sprite, controller) {
    this.controller = controller;
    this.name = name;
    this.hp = 30;
    this.sprite = sprite;
    this.team = team;
    this.lockedTarget = null;
    this.targetLeader = null;
  }
  chooseTarget(targets) {
    let owner = this.targetLeader;
    if (owner === null) {
      owner = this;
    }
    if (targets.includes(owner.lockedTarget) === false) {
      owner.lockedTarget = this.controller(targets);
    }
    return owner.lockedTarget;
  }
  attack(target) {
    const damage = 7;
    target.hp = Math.max(0, target.hp - damage);
    return `${this.name}の攻撃！ ${target.name}に${damage}ダメージ！`;
  }
}
let characters;
let friendlySlime;
let finished;
let turnNumber = 0;
let currentTurnLog = null;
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
  return characters.filter(c => c.team === team && c.hp > 0);
}
function enemies() {
  return living('enemy');
}
function allies() {
  return living('friend');
}
function canAttack(actor, target) {
  return actor.hp > 0 && target.hp > 0 && actor.team !== target.team;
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
    if (character.team !== 'enemy' || character.hp <= 0) {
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
function nextTurn() {
  if (finished === true) {
    return;
  }
  beginTurnLog();
  for (const actor of characters) {
    if (actor.hp <= 0) {
      continue;
    }
    const targets = getTargets(actor);
    if (targets.length === 0) {
      break;
    }
    let target;
    // 敵スライムだけが標的を記憶する。
    if (actor.team === 'friend') {
      target = actor.controller(targets);
    } else {
      target = actor.chooseTarget(targets);
    }
    validateTarget(targets, target);
    log(actor.attack(target));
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
  friendlySlime = new Slime('仲間スライム', 'friend', '🟩', playerControl);
  const slimeA = new Slime('敵スライムA', 'enemy', '🟦', cpuControl);
  const slimeB = new Slime('敵スライムB', 'enemy', '🟦', cpuControl);
  slimeB.targetLeader = slimeA;
  characters = [
    new Hero('勇者', playerControl),
    friendlySlime,
    new Wizard('魔法使い', playerControl),
    slimeA,
    slimeB,
    new Slime('敵スライムC', 'enemy', '🟦', cpuControl)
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
