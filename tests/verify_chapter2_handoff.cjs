'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const stages = ['chapter2/task2', 'chapter2/solution', 'chapter3/starter'];

function createBattle(stage, enemyDamage, enemyHp) {
  const source = fs.readFileSync(path.join(__dirname, '../src/public/examples', stage, 'demo.js'), 'utf8');
  const boundary = source.indexOf('// 画面表示');
  assert.ok(boundary > 0, stage + ' battle code boundary');
  const context = vm.createContext({});
  const model = source.slice(0, boundary);
  const fixture = model.replace('super(name, 30, 7, sprite', `super(name, 30, name === '敵スライム' ? ${enemyDamage} : 7, sprite`);
  assert.notEqual(fixture, model, stage + ' Slime test fixture');
  vm.runInContext(fixture, context);
  const battle = vm.runInContext('new Battle()', context);
  const enemy = battle.characters.find(character => character.name === '敵スライム');
  assert.equal(enemy.attackPower, enemyDamage);
  enemy.receiveDamage(enemy.hp - enemyHp);
  return battle;
}

function snapshot(battle) {
  return {
    turn: battle.turnNumber,
    outcome: battle.outcome,
    hp: Array.from(battle.characters, character => [character.name, character.hp]),
    checks: Array.from(battle.characters)
      .filter(character => character.name.endsWith('スライム'))
      .flatMap(slime => Array.from(battle.characters, target => [slime.name, target.name, battle.canAttack(slime, target)])),
    attacks: Array.from(battle.attackResults, attackResult => [
      attackResult.actor.name, attackResult.target.name, attackResult.damage, attackResult.allowed
    ])
  };
}

// All scenarios start with living characters. Adjust only the enemy's initial
// HP and attack power to test defeat and victory after each ally's attack.
for (const { enemyDamage, enemyHp, expected } of [
  { enemyDamage: 7, enemyHp: 30, expected: 'victory' },
  { enemyDamage: 7, enemyHp: 8, expected: 'victory' },
  { enemyDamage: 7, enemyHp: 15, expected: 'victory' },
  { enemyDamage: 7, enemyHp: 21, expected: 'victory' },
  { enemyDamage: 40, enemyHp: 30, expected: 'defeat' },
  { enemyDamage: 20, enemyHp: 30, expected: 'victory' }
]) {
  const battles = stages.map(stage => createBattle(stage, enemyDamage, enemyHp));
  for (let step = 0; step < 10; step++) {
    const expectedSnapshot = snapshot(battles[0]);
    for (const battle of battles.slice(1)) {
      assert.deepEqual(snapshot(battle), expectedSnapshot);
    }
    if (battles[0].finished === true) {
      assert.equal(expectedSnapshot.outcome, expected);
      for (const battle of battles) {
        battle.advanceTurn();
        assert.deepEqual(snapshot(battle), expectedSnapshot, 'completed battle is unchanged');
      }
      break;
    }
    assert.ok(step < 9, 'battle must finish');
    for (const battle of battles) battle.advanceTurn();
  }
}
console.log('PASS: chapter2 task2 -> solution -> chapter3 refactoring: 6 scenarios, attack order, HP, 8 permissions, victory/defeat, completion');
