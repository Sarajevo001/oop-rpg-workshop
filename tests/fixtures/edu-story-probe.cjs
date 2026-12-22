'use strict';

const assert = require('node:assert/strict');

// Requirements-first prototype. Not the distribution source or regression suite.
class Character {
  #hp;
  constructor(name, hp, attackPower) {
    this.name = name;
    this.#hp = hp;
    this.attackPower = attackPower;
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
    return { actor: this, target, damage: this.attackPower };
  }
}

class Hero extends Character {
  constructor() {
    super('勇者', 40, 8);
  }
}
class Wizard extends Character {
  constructor() {
    super('魔法使い', 35, 6);
  }
}
class EnemySlime extends Character {
  constructor() {
    super('敵スライム', 30, 5);
  }
}
class FriendlySlime extends Character {
  constructor() {
    super('仲間スライム', 30, 5);
  }
}
class Slime extends Character {
  constructor(name) {
    super(name, 30, 7);
  }
}

const hero = new Hero();
const enemy = new EnemySlime();
const friend = new FriendlySlime();
assert.equal(enemy.attack(hero).damage, 5);
assert.equal(friend.attack(enemy).damage, 5);
assert.equal(hero.hp, 35);
assert.equal(enemy.hp, 25);
assert.equal(friend.hp, 30);
const a = new Slime('A');
const b = new Slime('B');
assert.equal(a.attack(b).damage, 7);
assert.equal(b.attack(a).damage, 7);
assert.equal(a.hp, 23);
assert.equal(b.hp, 23);
b.receiveDamage(99);
assert.equal(b.hp, 0);
assert.equal(b.isAlive(), false);
assert.equal(a.isAlive(), true);
console.log('EDU-01/02: common damage responsibility and independent HP; both slime variants 5, common Slime 7; OK');

function cpuControl(targets) {
  assert.ok(targets.length > 0);
  let selected = targets[0];
  for (const target of targets) {
    if (target.hp > selected.hp) {
      selected = target;
    }
  }
  return selected;
}

function makeTracker(mode) {
  let lockedTarget = null;
  const memories = [];

  class TrackingController {
    #lockedTarget = null;
    choose(targets) {
      if (targets.includes(this.#lockedTarget) === false) {
        this.#lockedTarget = cpuControl(targets);
      }
      return this.#lockedTarget;
    }
  }

  function trackingControl(targets) {
    if (targets.includes(lockedTarget) === false) {
      lockedTarget = cpuControl(targets);
    }
    return lockedTarget;
  }

  function arrayControl(targets, actor) {
    let memory = memories.find(item => item.actor === actor);
    if (memory === undefined) {
      memory = { actor, target: null };
      memories.push(memory);
    }
    if (targets.includes(memory.target) === false) {
      memory.target = cpuControl(targets);
    }
    return memory.target;
  }

  function createController(actor) {
    if (mode === 'normal' || (mode === 'task1' && actor.name !== 'A')) {
      return cpuControl;
    }
    if (mode === 'task1' || mode === 'shared-scalar') {
      return trackingControl;
    }
    if (mode === 'array') {
      return arrayControl;
    }
    if (mode === 'instance') {
      return new TrackingController();
    }
    throw new Error('unknown mode');
  }

  return createController;
}

function choose(actor, targets) {
  if (typeof actor.controller === 'function') {
    return actor.controller(targets, actor);
  }
  return actor.controller.choose(targets);
}

function battle(mode, preferred = 'B') {
  const friends = [new Hero(), new Slime('仲間'), new Wizard()];
  const enemies = [new Slime('A'), new Slime('B')];
  const createController = makeTracker(mode);
  for (const actor of enemies) {
    actor.controller = createController(actor);
  }
  const turns = [];
  while (friends.some(c => c.isAlive()) === true && enemies.some(c => c.isAlive()) === true) {
    // Normal player operation: B initially selected, switch to remaining A on defeat.
    for (const actor of friends) {
      if (actor.isAlive() === true) {
        let target = enemies.find(c => c.name === preferred && c.isAlive() === true);
        if (target === undefined) {
          target = enemies.find(c => c.isAlive());
        }
        if (target === undefined) {
          break;
        }
        actor.attack(target);
      }
    }
    const events = [];
    for (const actor of enemies) {
      const targets = friends.filter(c => c.isAlive());
      if (actor.isAlive() === true && targets.length > 0) {
        const target = choose(actor, targets);
        assert.ok(targets.includes(target));
        actor.attack(target);
        events.push(actor.name + '→' + target.name);
      }
    }
    turns.push({ events, friendHP: friends.map(c => c.hp), enemyHP: enemies.map(c => c.hp) });
    assert.ok(turns.length < 20);
  }
  return turns;
}

const normal = battle('normal');
const task1 = battle('task1');
const shared = battle('shared-scalar');
const array = battle('array');
const instance = battle('instance');
assert.deepEqual(normal[0].events, ['A→勇者', 'B→魔法使い']);
assert.deepEqual(task1[0].events, normal[0].events);
assert.deepEqual(shared[0].events, ['A→勇者', 'B→勇者']);
assert.deepEqual(array[0].events, ['A→勇者', 'B→魔法使い']);
assert.deepEqual(normal[2].events, ['A→仲間']);
assert.deepEqual(task1[2].events, ['A→勇者']);
assert.deepEqual(array, instance);
const arrayChooseA = battle('array', 'A');
const instanceChooseA = battle('instance', 'A');
const normalChooseA = battle('normal', 'A');
assert.deepEqual(arrayChooseA, instanceChooseA);
assert.deepEqual(normalChooseA[1].events, ['B→勇者']);
assert.deepEqual(arrayChooseA[1].events, ['B→魔法使い']);
console.log('A selected: normal turn2 ' + normalChooseA[1].events + '; independent tracking turn2 ' + arrayChooseA[1].events);
assert.deepEqual(battle('instance'), instance);
for (const [name, turns] of Object.entries({normal, task1, shared, array, instance})) {
  console.log(name + ': ' + JSON.stringify(turns.slice(0, 3)));
}

for (const mode of ['array', 'instance']) {
  const createController = makeTracker(mode);
  const actorA = new Slime('A');
  const actorB = new Slime('B');
  actorA.controller = createController(actorA);
  actorB.controller = createController(actorB);
  if (mode === 'instance') {
    assert.notEqual(actorA.controller, actorB.controller);
  } else {
    assert.equal(actorA.controller, actorB.controller);
  }
  const targetX = new Hero();
  const targetY = new Wizard();
  const targets = [targetX, targetY];
  assert.equal(choose(actorA, targets), targetX);
  actorA.attack(targetX);
  assert.equal(choose(actorB, targets), targetY);
  targetX.receiveDamage(99);
  assert.equal(choose(actorA, targets.filter(c => c.isAlive())), targetY);
  assert.equal(choose(actorB, targets.filter(c => c.isAlive())), targetY);
  const reset = makeTracker(mode);
  const nextHero = new Hero();
  const nextWizard = new Wizard();
  const nextActor = new Slime('A');
  nextActor.controller = reset(nextActor);
  assert.equal(choose(nextActor, [nextHero, nextWizard]), nextHero);
}
console.log('EDU-03: task1 A tracking visible; mistakenly shared scalar differs; array and individual instance produce identical battle results; reselection/reset OK');
