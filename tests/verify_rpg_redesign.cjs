'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { withBattleTestAccess } = require('./fixtures/game-test-access.cjs');
const { applyReselectionScenario } = require('../src/public/examples/chapter4/reselection-scenario.mjs');

function element(tag = 'div') {
  return {
    tag,
    children: [],
    disabled: false,
    checked: false,
    textContent: '',
    className: '',
    _value: '',
    _index: -1,
    listeners: {},
    appendChild(child) {
      this.children.push(child);
    },
    append(...children) {
      this.children.push(...children);
    },
    prepend(child) {
      this.children.unshift(child);
    },
    replaceChildren(...children) {
      this.children = [...children];
      this._index = -1;
      if (children.length > 0) {
        this._index = 0;
      }
    },
    addEventListener(type, fn) {
      this.listeners[type] = fn;
    },
    click() {
      if (this.disabled === false && this.listeners.click !== undefined) {
        this.listeners.click();
      }
    },
    get options() {
      if (this.tag === 'select') {
        return this.children;
      }
      return [];
    },
    get selectedIndex() {
      return this._index;
    },
    set selectedIndex(i) {
      this._index = i;
    },
    get value() {
      if (this.tag === 'select') {
        const option = this.options[this._index];
        if (option === undefined) {
          return '';
        }
        return option.value;
      }
      return this._value;
    },
    set value(value) {
      if (this.tag === 'select') {
        this._index = this.options.findIndex(option => option.value === value);
      } else {
        this._value = value;
      }
    }
  };
}
function load(source) {
  const elements = new Map();
  for (const id of ['friend-target', 'log', 'actors', 'next-turn', 'reset', 'auto-friend', 'attack-check', 'before', 'after', 'action']) {
    if (id === 'friend-target') {
      elements.set(id, element('select'));
    } else {
      elements.set(id, element());
    }
  }
  const document = {
    getElementById(id) {
      return elements.get(id) ?? null;
    },
    querySelector(selector) {
      if (selector === '.battle') {
        return elements.get('actors');
      }
      return elements.get(selector.slice(1));
    },
    createElement(tag) {
      return element(tag);
    }
  };
  const errors = [];
  const context = vm.createContext({
    document,
    console: {
      error(error) {
        errors.push(String(error));
      }
    }
  });
  vm.runInContext(source, context, { filename: 'rpg-redesign-verification.js' });
  return { context, elements, errors };
}

function stage(name) {
  return fs.readFileSync(path.join(__dirname, '../src/public/examples', name, 'demo.js'), 'utf8');
}
const complete = stage('chapter4/solution');
const stateless = stage('chapter3/solution');
const ownMemory = stage('chapter4/task1');
const arrayMemory = stage('chapter4/task2');
const task1Start = stage('chapter3/task1-starter');
const task1Answer = stage('chapter3/task1');
const task2Answer = stage('chapter3/task2');

function game(source) {
  const g = load(withBattleTestAccess(source));
  const run = expression => vm.runInContext(expression, g.context);
  function select(name) {
    const el = g.elements.get('friend-target');
    const option = el.options.find(option => option.textContent === name);
    assert.notEqual(option, undefined, 'missing live target: ' + name);
    el.value = option.value;
  }
  function auto(on) {
    const el = g.elements.get('auto-friend');
    el.checked = on;
    if (el.listeners.change !== undefined) {
      el.listeners.change();
    }
  }
  function next() {
    g.elements.get('next-turn').listeners.click();
    assert.equal(g.errors.length, 0, g.errors.join('; '));
    const log = g.elements.get('log').children[0].children;
    return log.map(element => element.textContent).filter(message => message.includes('ダメージ'));
  }
  return { run, select, auto, next, g, hp: () => run("game.battleForTest.characters.map(actor => actor.hp).join(',')") };
}
function check(message, fn) {
  fn();
  console.log('PASS ' + message);
}
const A = '敵スライムA';
const B = '敵スライムB';
check('第3章：Bを指定しても配布開始状態ではAを攻撃、プレイヤー操作ではBを攻撃', () => {
  const start = game(task1Start);
  const first = start.g.elements.get('friend-target');
  start.select(B);
  // 全員CPUでは高HPを選び直すので、初回だけA、次にBになる。
  assert.match(start.next()[0], /勇者の攻撃！ 敵スライムA/);
  assert.equal(first.value, String(4));
  const implemented = game(task1Answer);
  implemented.select(B);
  const log = implemented.next();
  assert.match(log[0], /勇者の攻撃！ 敵スライムB/);
  assert.match(log[1], /仲間スライムの攻撃！ 敵スライムB/);
  assert.match(log[2], /魔法使いの魔法！ 敵スライムB/);
  assert.equal(implemented.hp(), '33,30,28,30,9');
});
check('第3章：Aを2ターン指定、仲間だけがCPUのとき第2ターンにBを攻撃', () => {
  for (const on of [false, true]) {
    const g = game(stateless);
    const conditional = game(task2Answer);
    for (const version of [g, conditional]) {
      version.select(A);
      version.next();
      version.select(A);
      version.auto(on);
    }
    const log = g.next();
    assert.deepEqual(conditional.next(), log);
    assert.equal(conditional.hp(), g.hp());
    assert.match(log[0], /勇者の攻撃！ 敵スライムA/);
    assert.match(log[1], on === true ? /仲間スライムの攻撃！ 敵スライムB/ : /仲間スライムの攻撃！ 敵スライムA/);
    assert.match(log[2], on === true ? /魔法使いの魔法！ 敵スライムA/ : /魔法使いの魔法！ 敵スライムB/);
    assert.equal(g.run('game.battleForTest.friendlySlime.targetSelector === chooseCpuTarget'), on);
    assert.equal(g.run('game.battleForTest.characters[0].targetSelector !== chooseCpuTarget && game.battleForTest.characters[2].targetSelector === game.battleForTest.characters[0].targetSelector'), true);
    assert.equal(g.run('game.battleForTest.characters[3].hp'), 0);
    assert.equal(g.run('game.battleForTest.characters[4].hp'), on === true ? 23 : 24);
  }
});
check('第4章：Aだけ追跡する課題1、Bを指定して3ターン目の差を確認', () => {
  for (const [source, tracked] of [[stateless, false], [ownMemory, true]]) {
    const g = game(source);
    g.select(B);
    g.next();
    g.next();
    const third = g.next();
    assert.match(third.join('\n'), tracked ? /敵スライムAの攻撃！ 勇者/ : /敵スライムAの攻撃！ 仲間スライム/);
    assert.equal(g.hp(), tracked ? '19,30,28,3,0' : '26,23,28,3,0');
  }
});
check('第4章：配列版とインスタンス版は同一入力で各ターンの標的・HP・終了が一致', () => {
  for (const name of [A, B]) {
    for (const automatic of [false, true]) {
      const old = game(arrayMemory);
      const improved = game(complete);
      for (const g of [old, improved]) {
        g.select(name);
        g.auto(automatic);
      }
      assert.equal(improved.run('game.battleForTest.characters[3].targetSelector !== game.battleForTest.characters[4].targetSelector'), true);
      for (let turn = 0; turn < 12 && improved.run('game.battleForTest.finished') === false; turn++) {
        const log = improved.next();
        assert.deepEqual(old.next(), log);
        assert.equal(old.hp(), improved.hp());
        assert.equal(old.run('game.battleForTest.finished'), improved.run('game.battleForTest.finished'));
        if (turn === 0) {
          assert.match(log[3], /敵スライムAの攻撃！ 勇者/);
          assert.match(log[4], /敵スライムBの攻撃！ 魔法使い/);
        }
        if (turn === 1 && name === A) {
          assert.match(log.join(' '), /敵スライムBの攻撃！ 魔法使い/);
        }
      }
      assert.equal(improved.run('game.battleForTest.finished'), true);
    }
  }
});
// The teaching table describes the contents of the array, not only the combat log.
check('第4章7ページ：配列の記録と攻撃する敵・標的の対応', () => {
  const g = game(arrayMemory);
  g.select(A);
  g.auto(false);
  assert.equal(g.run('targetMemories.length'), 0);
  g.next();
  assert.equal(g.run('JSON.stringify(targetMemories.map(memory => [memory.actor.name, memory.lockedTarget.name]))'),
    JSON.stringify([['敵スライムA', '勇者'], ['敵スライムB', '魔法使い']]));
  g.next();
  assert.equal(g.run('JSON.stringify(targetMemories.map(memory => [memory.actor.name, memory.lockedTarget.name]))'),
    JSON.stringify([['敵スライムA', '勇者'], ['敵スライムB', '魔法使い']]));
  g.run('game.startBattle()');
  assert.equal(g.run('targetMemories.length'), 0);
});
check('第4章：追跡対象が倒れたらその個体だけ選び直し、リセットで記憶を初期化', () => {
  const g = game(complete);
  g.next();
  assert.equal(g.run(`
    (() => {
      const a = game.battleForTest.characters[3].targetSelector;
      const b = game.battleForTest.characters[4].targetSelector;
      game.battleForTest.characters[0].receiveDamage(40);
      return a.choose(game.battleForTest.getTargets(game.battleForTest.characters[3])) === game.battleForTest.friendlySlime &&
        b.choose(game.battleForTest.getTargets(game.battleForTest.characters[4])) === game.battleForTest.characters[2];
    })()`), true);
  assert.equal(g.run(`
    (() => {
      const a = game.battleForTest.characters[3].targetSelector;
      game.startBattle();
      return a !== game.battleForTest.characters[3].targetSelector &&
        game.battleForTest.characters[3].targetSelector !== game.battleForTest.characters[4].targetSelector &&
        game.battleForTest.friendlySlime.targetSelector === game.battleForTest.characters[0].targetSelector;
    })()`), true);
  assert.equal(g.hp(), '40,30,35,30,30');
  assert.match(g.next()[3], /敵スライムAの攻撃！ 勇者/);
  assert.equal(g.g.elements.get('auto-friend').checked, false);
});
check('第4章：講師用再選択シナリオで正常例と誤実装を区別', () => {
  assert.throws(() => applyReselectionScenario(''), /特定できません/);
  assert.throws(() => applyReselectionScenario(ownMemory + ownMemory), /特定できません/);
  function checkReselection(source) {
    const g = game(applyReselectionScenario(source));
    g.g.elements.get('reset').click();
    g.select(A);
    g.g.elements.get('next-turn').click();
    g.select(B);
    g.g.elements.get('next-turn').click();
    return g;
  }
  for (const [source, targetB] of [[ownMemory, '仲間スライム'], [arrayMemory, '魔法使い'], [complete, '魔法使い']]) {
    const g = checkReselection(source);
    const log = g.g.elements.get('log').children[0].children.map(item => item.textContent).join(' ');
    assert.equal(g.g.errors.length, 0);
    assert.equal(g.run('game.battleForTest.finished'), false);
    assert.match(log, /敵スライムAの攻撃！ 仲間スライム/);
    assert.match(log, new RegExp('敵スライムBの攻撃！ ' + targetB));
    assert.equal(g.run('game.battleForTest.characters[0].hp'), 0);
    assert.equal(g.run('game.battleForTest.characters[3].hp'), 9);
    assert.equal(g.run('game.battleForTest.characters[4].hp'), 17);
    g.run('game.startBattle()');
    if (source === ownMemory) {
      assert.equal(g.run('lockedTarget'), null);
    } else if (source === arrayMemory) {
      assert.equal(g.run('targetMemories.length'), 0);
    }
    assert.equal(g.hp(), '40,30,35,30,30');
  }
  // Mutation: only check for null, so the dead previous target is returned and refused.
  for (const [source, original, defective] of [
    [ownMemory, 'targets.includes(lockedTarget) === false', 'lockedTarget === null'],
    [arrayMemory, 'targets.includes(memory.lockedTarget) === false', 'memory.lockedTarget === null'],
  ]) {
    assert.equal(source.includes(original), true);
    const g = checkReselection(source.replace(original, defective));
    assert.equal(g.g.errors.length, 1);
    assert.match(g.g.errors[0], /不正な攻撃対象/);
    assert.equal(g.run('game.battleForTest.finished'), true);
  }
  // Mutation: discard even the valid remembered target; B would attack the higher-HP ally.
  const forget = 'if (targets.includes(memory.lockedTarget) === false)';
  assert.equal(arrayMemory.includes(forget), true);
  const g = checkReselection(arrayMemory.replace(forget, 'if (true)'));
  const log = g.g.elements.get('log').children[0].children.map(item => item.textContent).join(' ');
  assert.equal(g.g.errors.length, 0);
  assert.match(log, /敵スライムBの攻撃！ 仲間スライム/);
  assert.doesNotMatch(log, /敵スライムBの攻撃！ 魔法使い/);
});
check('正常な対象選択・異常な戻り値・空候補・不正な画面選択', () => {
  const g = game(complete);
  assert.equal(g.run('game.battleForTest.getTargets(game.battleForTest.characters[0]).length'), 2);
  assert.equal(g.run('game.battleForTest.canAttack(game.battleForTest.characters[0], game.battleForTest.friendlySlime)'), false);
  assert.equal(g.run('chooseCpuTarget(game.battleForTest.getTargets(game.battleForTest.characters[3])) === game.battleForTest.characters[0]'), true);
  assert.throws(() => g.run('chooseCpuTarget([])'), /攻撃できる相手/);
  for (const target of ['null', 'game.battleForTest.friendlySlime', "{ hp: 30, team: 'enemy' }"]) {
    assert.throws(() => g.run('validateTarget(game.battleForTest.getTargets(game.battleForTest.characters[0]), ' + target + ')'), /不正/);
  }
  const select = g.g.elements.get('friend-target');
  select.value = '';
  g.run('game.playerSelectionForTest.select(readSelectedTarget(game.battleForTest))');
  assert.throws(() => g.run('game.playerSelectionForTest.choose(game.battleForTest.getTargets(game.battleForTest.characters[0]))'), /選択されていません/);
  select.appendChild({ value: '999', textContent: '不正' });
  select.value = '999';
  g.g.elements.get('next-turn').listeners.click();
  assert.equal(g.hp(), '40,30,35,30,30');
  assert.equal(g.g.errors.length, 1);
  assert.equal(g.run('game.battleForTest.finished'), true);
  assert.equal(g.g.elements.get('next-turn').disabled, true);
  g.g.elements.get('reset').listeners.click();
  assert.equal(g.run('game.battleForTest.finished'), false);
  assert.equal(g.g.elements.get('next-turn').disabled, false);
});
check('戦闘終了後は進まず、通常操作で決着する', () => {
  const g = game(complete);
  for (let turn = 0; turn < 12 && g.run('game.battleForTest.finished') === false; turn++) {
    g.next();
  }
  assert.equal(g.run('game.battleForTest.finished'), true);
  const turn = g.run('game.battleForTest.turnNumber');
  const hp = g.hp();
  g.g.elements.get('next-turn').listeners.click();
  assert.equal(g.run('game.battleForTest.turnNumber'), turn);
  assert.equal(g.hp(), hp);
});
check('第1章：コピー方式の攻撃力2か所から共通化後1か所へ。両者の通常戦闘結果が同じ', () => {
  const starter = game(stage('chapter1/starter'));
  assert.equal(starter.run('game.battleForTest.friendlySlime'), undefined);
  assert.equal(starter.run('game.battleForTest.characters.length'), 2);
  assert.equal(starter.run("game.battleForTest.enemySlime.sprite === '🟦'"), true);
  assert.match(starter.next()[0], /勇者の攻撃/);
  const first = game(stage('chapter1/task1'));
  assert.equal(first.run('game.battleForTest.friendlySlime.hp'), 30);
  assert.equal(first.run("game.battleForTest.friendlySlime.sprite === '🟩'"), true);
  assert.equal(first.run('game.battleForTest.friendlySlime instanceof FriendlySlime'), true);
  assert.match(first.next()[1], /仲間スライムの攻撃！ 敵スライムに5ダメージ/);
  const copiedDamageDefinitions = stage('chapter1/task2').match(/super\(name, 30, 7, /g);
  const sharedDamageDefinitions = stage('chapter1/solution').match(/super\(name, 30, 7, /g);
  assert.notEqual(copiedDamageDefinitions, null);
  assert.notEqual(sharedDamageDefinitions, null);
  assert.equal(copiedDamageDefinitions.length, 2);
  assert.equal(sharedDamageDefinitions.length, 1);
  const copied = game(stage('chapter1/task2'));
  const shared = game(stage('chapter1/solution'));
  for (let turn = 0; turn < 10 && copied.run('game.battleForTest.finished') === false; turn++) {
    assert.deepEqual(copied.next(), shared.next());
    const hp = 'JSON.stringify([game.battleForTest.hero.hp, game.battleForTest.friendlySlime.hp, game.battleForTest.enemySlime.hp])';
    assert.equal(copied.run(hp), shared.run(hp));
  }
  assert.equal(copied.run('game.battleForTest.finished'), true);
  assert.equal(shared.run('game.battleForTest.finished'), true);
});
check('第2章：準備済みの魔法使い、課題1の種類判定、課題2の攻撃許可表と改善後の同値性', () => {
  const starter = game(stage('chapter2/starter'));
  assert.equal(starter.run('game.battleForTest.wizard.hp'), 35);
  assert.equal(starter.g.elements.get('attack-check').children.length, 8);
  assert.equal(starter.g.elements.get('attack-check').children.every(row => row.textContent.endsWith('：可')), true);
  assert.match(starter.next()[2], /魔法使いの魔法！ 敵スライムに6ダメージ/);
  assert.equal(starter.run('game.battleForTest.enemySlime.hp'), 9);
  assert.equal(starter.run('game.battleForTest.hero.hp'), 33);
  assert.equal(starter.run('"team" in game.battleForTest.hero'), false);
  const first = game(stage('chapter2/task1'));
  assert.equal(first.run('game.battleForTest.canAttack(game.battleForTest.enemySlime, game.battleForTest.hero)'), true);
  assert.equal(first.run('game.battleForTest.canAttack(game.battleForTest.friendlySlime, game.battleForTest.enemySlime)'), false);
  first.next();
  assert.equal(first.run('game.battleForTest.enemySlime.hp'), 16);
  assert.equal(first.run('game.battleForTest.hero.hp'), 33);
  const prepared = game(stage('chapter2/task2-starter'));
  assert.equal(prepared.run('game.battleForTest.wizard.hp'), 35);
  assert.equal(prepared.run('game.battleForTest.canAttack(game.battleForTest.enemySlime, game.battleForTest.wizard)'), false);
  assert.equal(prepared.run('game.battleForTest.canAttack(game.battleForTest.friendlySlime, game.battleForTest.enemySlime)'), false);
  const old = game(stage('chapter2/task2'));
  const better = game(stage('chapter2/solution'));
  assert.equal(old.run(`(() => {
    const firstBattle = new Battle();
    const secondBattle = new Battle();
    return firstBattle.canAttack(firstBattle.friendlySlime, firstBattle.enemySlime) === true &&
      firstBattle.canAttack(firstBattle.enemySlime, firstBattle.wizard) === true &&
      firstBattle.canAttack(firstBattle.enemySlime, firstBattle.enemySlime) === false &&
      secondBattle.canAttack(secondBattle.enemySlime, secondBattle.friendlySlime) === true &&
      firstBattle.resolveAttack(firstBattle.friendlySlime, firstBattle.enemySlime).allowed === true &&
      firstBattle.enemySlime.hp === 23 && secondBattle.enemySlime.hp === 30;
  })()`), true, 'Battle判定はその戦闘の個体・状態だけを参照する');
  const checks = [
    '敵スライム → 勇者：可',
    '敵スライム → 魔法使い：可',
    '敵スライム → 仲間スライム：可',
    '敵スライム → 敵スライム：不可',
    '仲間スライム → 勇者：不可',
    '仲間スライム → 魔法使い：不可',
    '仲間スライム → 仲間スライム：不可',
    '仲間スライム → 敵スライム：可'
  ].sort();
  for (const version of [old, better]) {
    assert.deepEqual(version.g.elements.get('attack-check').children.map(row => row.textContent).sort(), checks);
  }
  for (let turn = 0; turn < 10 && old.run('game.battleForTest.finished') === false; turn++) {
    assert.deepEqual(old.next(), better.next());
    assert.equal(old.run('JSON.stringify([game.battleForTest.hero.hp, game.battleForTest.friendlySlime.hp, game.battleForTest.wizard.hp, game.battleForTest.enemySlime.hp])'), better.run('JSON.stringify([game.battleForTest.hero.hp, game.battleForTest.friendlySlime.hp, game.battleForTest.wizard.hp, game.battleForTest.enemySlime.hp])'));
  }
  assert.equal(old.run('game.battleForTest.finished'), true);
  assert.equal(better.run('game.battleForTest.finished'), true);
});
check('第3章：課題1から切替欄を準備し、課題2で初めて戦闘の操作方法へ反映', () => {
  for (const stageName of ['task1-starter', 'task1', 'task2-starter']) {
    const markup = fs.readFileSync(path.join(__dirname, '../src/public/examples/chapter3', stageName, 'demo.html'), 'utf8');
    assert.equal(markup.includes('id="auto-friend"'), true);
    const prepared = game(stage('chapter3/' + stageName));
    assert.equal(prepared.run('typeof game.battleForTest.characters[0].targetSelector'), 'undefined');
    const unchanged = game(stage('chapter3/' + stageName));
    for (const version of [prepared, unchanged]) {
      version.select(A);
      version.next();
    }
    prepared.auto(true);
    assert.equal(prepared.run('game.battleForTest.friendlySlimeCpuEnabled'), true);
    assert.deepEqual(prepared.next(), unchanged.next());
    assert.equal(prepared.hp(), unchanged.hp());
    prepared.run('game.startBattle()');
    assert.equal(prepared.g.elements.get('auto-friend').checked, false);
  }
});
check('第4章：課題1の自作コードにBの追跡設定を加えるだけで記憶共有が顕在化', () => {
  const source = stage('chapter4/task2-starter');
  assert.equal(source, ownMemory);
  const prepared = game(source);
  assert.equal(prepared.run('game.battleForTest.characters.length'), 5);
  assert.equal(prepared.run('game.battleForTest.characters[3].targetSelector === game.battleForTest.characters[4].targetSelector'), false);
  const log = prepared.next();
  assert.match(log[3], /敵スライムAの攻撃！ 勇者/);
  assert.match(log[4], /敵スライムBの攻撃！ 魔法使い/);
  const before = "new Slime('敵スライムB', '🟦', 'enemy', chooseCpuTarget)";
  const after = "new Slime('敵スライムB', '🟦', 'enemy', chooseTrackingTarget)";
  assert.equal(source.split(before).length, 2);
  const learner = game(source.replace(before, after));
  const sharedLog = learner.next();
  assert.match(sharedLog[3], /敵スライムAの攻撃！ 勇者/);
  assert.match(sharedLog[4], /敵スライムBの攻撃！ 勇者/);
  assert.equal(learner.run('game.battleForTest.characters[3].targetSelector === game.battleForTest.characters[4].targetSelector'), true);
});
check('全21段階：共通クラスのHPと攻撃処理、個体の状態独立', () => {
  for (const chapter of fs.readdirSync(path.join(__dirname, '../src/public/examples')).filter(x => /^chapter/.test(x))) {
    for (const name of fs.readdirSync(path.join(__dirname, '../src/public/examples', chapter))) {
      const file = path.join(__dirname, '../src/public/examples', chapter, name, 'demo.js');
      if (!fs.existsSync(file)) continue;
      const code = fs.readFileSync(file, 'utf8');
      const classBoundary = code.indexOf(chapter === 'chapter0' ? 'const hero =' : 'class Battle {');
      assert.notEqual(classBoundary, -1, file);
      const classes = code.slice(0, classBoundary);
      const ctx = vm.createContext({});
      assert.equal(vm.runInContext(classes + `
        (() => {
          const a = new Character('A', 30, 7);
          const b = new Character('B', 30, 7);
          const attackResult = a.attack(b);
          if (attackResult.actor !== a || attackResult.target !== b || attackResult.damage !== 7) return false;
          if (Object.hasOwn(attackResult, 'allowed')) return false;
          for (const key of ['name', 'hp', 'attackPower', 'sprite', 'team', 'attackName', 'targetSelector']) {
            if (key in a && Reflect.set(a, key, 'external overwrite') !== false) return false;
          }
          if (a.name !== 'A' || a.attackPower !== 7) return false;
          if (a.hp !== 30 || b.hp !== 23 || !b.isAlive()) return false;
          // Reading status is a method call but does not change any HP.
          if (!a.isAlive() || !b.isAlive() || a.hp !== 30 || b.hp !== 23) return false;
          // The damage in the record is attack power, not necessarily HP lost.
          const nearlyDefeated = new Character('D', 1, 7);
          const finalAttack = a.attack(nearlyDefeated);
          if (finalAttack.damage !== 7 || nearlyDefeated.hp !== 0) return false;
          const repeatedAttack = a.attack(nearlyDefeated);
          if (repeatedAttack.damage !== 7 || nearlyDefeated.hp !== 0) return false;
          b.receiveDamage(0);
          if (b.hp !== 23 || !b.isAlive()) return false;
          const exactTarget = new Character('C', 30, 7);
          exactTarget.receiveDamage(30);
          if (exactTarget.hp !== 0 || exactTarget.isAlive()) return false;
          b.receiveDamage(40);
          if (b.hp !== 0 || b.isAlive()) return false;
          b.receiveDamage(7);
          return b.hp === 0 && !b.isAlive() && a.hp === 30 && exactTarget.hp === 0;
        })()`, ctx), true, file);
    }
  }
});
console.log('PASS design verification groups (actual teaching stages; simulated DOM)');

// The model must run without DOM access. The view must not advance or modify
// the battle. Test each supplied stage, not just the final implementation.
const names = [];
for (const chapter of ['chapter0', 'chapter1', 'chapter2', 'chapter3', 'chapter4']) {
  for (const dir of fs.readdirSync(path.join(__dirname, '../src/public/examples', chapter))) {
    const name = chapter + '/' + dir;
    if (!fs.existsSync(path.join(__dirname, '../src/public/examples', name, 'demo.js'))) continue;
    names.push(name);
    if (chapter === 'chapter0') continue;
    const g = game(stage(name));
    // Verify the actual, uninstrumented application doesn't publish its battle.
    const installed = load(stage(name));
    assert.equal(vm.runInContext('typeof battle', installed.context), 'undefined', name);
    assert.equal(vm.runInContext('game.battle === undefined && game.battleForTest === undefined', installed.context), true, name);
    assert.equal(g.run('game.battleForTest.turnNumber'), 0, name);
    const firstBattle = g.run('game.battleForTest');
    // Read-only properties reject replacement; list and record copies cannot
    // modify Battle's own roster or logs. Character identity stays intact.
    const roster = firstBattle.characters;
    const firstActor = roster[0];
    assert.equal(Reflect.set(firstBattle, 'characters', []), false, name);
    for (const key of ['hero', 'enemySlime', 'friendlySlime', 'wizard']) {
      if (key in firstBattle) assert.equal(Reflect.set(firstBattle, key, null), false, name);
    }
    roster.splice(0, 1);
    assert.equal(firstBattle.characters[0], firstActor, name);
    if ('resolveAttack' in firstBattle) {
      const permissionBattle = g.run('new Battle()');
      const actor = permissionBattle.hero;
      const target = permissionBattle.enemySlime;
      const selfAttack = permissionBattle.resolveAttack(permissionBattle.enemySlime, permissionBattle.enemySlime);
      const unrestricted = name === 'chapter2/starter';
      assert.equal(selfAttack.allowed, unrestricted, name);
      assert.equal(selfAttack.damage, unrestricted ? 7 : 0, name);
      assert.equal(permissionBattle.resolveAttack(actor, target).allowed, true, name);
    }
    const originalDocument = g.g.context.document;
    g.g.context.document = new Proxy({}, {
      get() { throw new Error('Battle or target control accessed the DOM'); }
    });
    g.run('game.battleForTest.advanceTurn(game.playerSelectionForTest)');
    assert.equal(g.run('game.battleForTest.turnNumber'), 1, name);
    g.g.context.document = originalDocument;
    const results = firstBattle.attackResults;
    assert.ok(results.length > 0, name);
    const originalDamage = results[0].damage;
    const originalActor = results[0].actor;
    results[0].damage = 999;
    results[0].actor = null;
    results.pop();
    assert.equal(firstBattle.attackResults[0].damage, originalDamage, name);
    assert.equal(firstBattle.attackResults[0].actor, originalActor, name);
    if (stage(name).includes('class PlayerSelection')) {
      assert.equal(vm.runInContext('typeof playerSelection', installed.context), 'undefined', name);
      assert.equal(vm.runInContext('game.playerSelection === undefined && game.playerSelectionForTest === undefined', installed.context), true, name);
      const selection = g.run('game.playerSelectionForTest');
      const other = g.run('new Game()');
      assert.notEqual(other.playerSelectionForTest, selection, name);
      const firstTarget = selection.target;
      other.playerSelectionForTest.select(other.battleForTest.getLivingEnemies()[1]);
      assert.equal(selection.target, firstTarget, name);
      if ('targetSelector' in firstActor) {
        const selector = firstActor.targetSelector;
        assert.equal(Reflect.set(firstActor, 'targetSelector', null), false, name);
        assert.equal(firstActor.targetSelector, selector, name);
        assert.equal(g.run('game.battleForTest.characters[0].targetSelector === game.battleForTest.characters[2].targetSelector'), true, name);
        const otherActor = other.battleForTest.characters[0];
        assert.notEqual(selector, otherActor.targetSelector, name);
        assert.equal(otherActor.targetSelector(other.battleForTest.getTargets(otherActor)), other.playerSelectionForTest.target, name);
      }
    }
    const before = [g.hp(), g.run('game.battleForTest.outcome'), g.run('game.battleForTest.turnNumber')];
    g.run('renderBattleStatus(game.battleForTest, game.playerSelectionForTest?.target); renderBattleStatus(game.battleForTest, game.playerSelectionForTest?.target); showTurn(game.battleForTest)');
    assert.deepEqual([g.hp(), g.run('game.battleForTest.outcome'), g.run('game.battleForTest.turnNumber')], before, name);
    g.run('game.startBattle()');
    assert.equal(g.run('game.battleForTest.turnNumber'), 0, name);
    assert.notEqual(g.run('game.battleForTest'), firstBattle, name);
    assert.equal(firstBattle.turnNumber, 1, name);
  }
}
assert.equal(names.length, 21);
console.log('PASS 20 battle stages: private current Battle, fresh reset, no DOM in advanceTurn; read-only roster/result contracts, Game selection ownership and per-Game isolation; view does not mutate battle state');

if (process.env.RPG_BEHAVIOR_BASELINE) {
  const baseline = process.env.RPG_BEHAVIOR_BASELINE;
  assert.match(baseline, /^[0-9a-f]{40}$/);
  const { execFileSync } = require('node:child_process');
  function snapshot(g) {
    function node(el) {
      return [el.tag, el.textContent, el.className, el.disabled, el.checked, el.value, el.children.map(node)];
    }
    return [...g.elements.entries()].map(([id, el]) => [id, node(el)]);
  }
  for (const name of names) {
    const oldCode = execFileSync('git', ['show', baseline + ':src/public/examples/' + name + '/demo.js'], {
      encoding: 'utf8', cwd: path.join(__dirname, '..')
    });
    for (const preferLast of [false, true]) {
      const pair = [load(oldCode), load(stage(name))];
      function equal(label) {
        assert.deepEqual(snapshot(pair[1]), snapshot(pair[0]), name + ' ' + label);
        assert.deepEqual(pair[1].errors, pair[0].errors, name + ' errors');
      }
      equal('initial');
      if (name === 'chapter0/demo') continue;
      for (let turn = 1; turn <= 15; turn++) {
        if (pair[0].elements.get('next-turn').disabled) break;
        for (const g of pair) {
          const target = g.elements.get('friend-target');
          if (target.options.length > 0) {
            target.selectedIndex = preferLast ? target.options.length - 1 : 0;
          }
          const auto = g.elements.get('auto-friend');
          auto.checked = turn % 2 === 0;
          if (auto.listeners.change) auto.listeners.change();
          g.elements.get('next-turn').click();
        }
        equal('turn ' + turn);
      }
      assert.equal(pair[0].elements.get('next-turn').disabled, true, name);
      for (const g of pair) g.elements.get('reset').click();
      equal('reset');
    }
    console.log('PASS baseline behavior ' + name);
  }
}
