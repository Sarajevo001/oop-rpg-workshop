'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { withBattleTestAccess } = require('./fixtures/game-test-access.cjs');

function element(tag = 'div') {
  const el = {
    tag, children: [], disabled: false, checked: false, textContent: '', className: '',
    _value: '', _index: -1, listeners: {},
    appendChild(child) { this.children.push(child); },
    append(...children) { this.children.push(...children); },
    prepend(child) { this.children.unshift(child); },
    replaceChildren(...children) { this.children = [...children]; this._index = children.length ? 0 : -1; },
    addEventListener(type, fn) { this.listeners[type] = fn; },
    get options() { return this.tag === 'select' ? this.children : []; },
    get selectedIndex() { return this._index; },
    set selectedIndex(i) { this._index = i; },
    get value() { return this.tag === 'select' ? (this.options[this._index]?.value ?? '') : this._value; },
    set value(v) { if (this.tag === 'select') this._index = this.options.findIndex(x => x.value === v); else this._value = v; }
  };
  return el;
}
function load(file) {
  const elements = new Map();
  for (const id of ['friend-target', 'log', 'actors', 'next-turn', 'reset', 'auto-friend']) {
    elements.set(id, element(id === 'friend-target' ? 'select' : 'div'));
  }
  const document = {
    getElementById(id) { return elements.get(id) ?? null; },
    querySelector() { return elements.get('actors'); },
    createElement(tag) { return element(tag); }
  };
  const context = vm.createContext({ document, console });
  vm.runInContext(withBattleTestAccess(fs.readFileSync(file, 'utf8')), context, { filename: file });
  return { context, elements };
}
let cases = 0;
for (const chapter of ['chapter3', 'chapter4']) {
  let stages = ['starter', 'task1', 'task2-starter', 'task2', 'solution'];
  if (chapter === 'chapter3') {
    stages = ['task1-starter', 'task1', 'task2-starter', 'task2', 'solution'];
  }
  for (const stage of stages) {
    const file = path.join('src/public/examples', chapter, stage, 'demo.js');
    const { context, elements } = load(file);
    const run = source => vm.runInContext(source, context);
    assert.equal(run('game.battleForTest.getLivingEnemies().length > 0'), true, file);
    assert.doesNotThrow(() => run('validateTarget(game.battleForTest.getTargets(game.battleForTest.getLivingAllies()[0]), game.battleForTest.getLivingEnemies()[0])'), file);
    for (const invalid of ['null', 'game.battleForTest.getLivingAllies()[1]', '{team: "enemy", hp: 20}']) {
      assert.throws(() => run('validateTarget(game.battleForTest.getTargets(game.battleForTest.getLivingAllies()[0]), ' + invalid + ')'), /不正/, file);
    }
    assert.equal(run('chooseCpuTarget(game.battleForTest.getTargets(game.battleForTest.getLivingEnemies()[0])) === game.battleForTest.getLivingAllies()[0]'), true, file);
    assert.throws(() => run('chooseCpuTarget([])'), /攻撃できる相手/, file);
    assert.equal(run(`(() => {
      const low = new Character('low', 10, 1);
      const firstMaximum = new Character('first', 30, 1);
      const secondMaximum = new Character('second', 30, 1);
      return chooseCpuTarget([low, firstMaximum, secondMaximum]) === firstMaximum;
    })()`), true, file);
    const select = elements.get('friend-target');
    select.appendChild({ value: '9999' });
    select.value = '9999';
    run('game.playerSelectionForTest.select(readSelectedTarget(game.battleForTest))');
    assert.throws(() => run('validateTarget(game.battleForTest.getTargets(game.battleForTest.getLivingAllies()[0]), game.playerSelectionForTest.choose(game.battleForTest.getTargets(game.battleForTest.getLivingAllies()[0])))'), /不正/, file);
    select.value = '';
    run('game.playerSelectionForTest.select(readSelectedTarget(game.battleForTest))');
    assert.throws(() => run('game.playerSelectionForTest.choose(game.battleForTest.getTargets(game.battleForTest.getLivingAllies()[0]))'), /選択/, file);
    run('game.playerSelectionForTest.refresh(game.battleForTest.getLivingEnemies()); renderTargetOptions(game.battleForTest, game.playerSelectionForTest.target)');
    assert.equal(run('game.playerSelectionForTest.choose(game.battleForTest.getTargets(game.battleForTest.getLivingAllies()[0])) === game.battleForTest.getLivingEnemies()[0]'), true, file);
    run('game.nextTurn()');
    assert.equal(run('game.battleForTest.turnNumber'), 1, file);
    run('game.startBattle()');
    assert.equal(run('game.battleForTest.turnNumber'), 0, file);
    cases += 13;
    console.log('PASS', file);
  }
}
console.log('PASS', cases, 'assertions');
