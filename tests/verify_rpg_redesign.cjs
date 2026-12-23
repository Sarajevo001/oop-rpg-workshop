'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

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
  for (const id of ['friend-target', 'log', 'actors', 'next-turn', 'reset', 'auto-friend', 'attack-check']) {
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
  const g = load(source);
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
  return { run, select, auto, next, g, hp: () => run("characters.map(actor => actor.hp).join(',')") };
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
    assert.equal(g.run('friendlySlime.controller === cpuControl'), on);
    assert.equal(g.run('characters[0].controller === playerControl && characters[2].controller === playerControl'), true);
    assert.equal(g.run('characters[3].hp'), 0);
    assert.equal(g.run('characters[4].hp'), on === true ? 23 : 24);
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
      assert.equal(improved.run('characters[3].controller !== characters[4].controller'), true);
      for (let turn = 0; turn < 12 && improved.run('finished') === false; turn++) {
        const log = improved.next();
        assert.deepEqual(old.next(), log);
        assert.equal(old.hp(), improved.hp());
        assert.equal(old.run('finished'), improved.run('finished'));
        if (turn === 0) {
          assert.match(log[3], /敵スライムAの攻撃！ 勇者/);
          assert.match(log[4], /敵スライムBの攻撃！ 魔法使い/);
        }
        if (turn === 1 && name === A) {
          assert.match(log.join(' '), /敵スライムBの攻撃！ 魔法使い/);
        }
      }
      assert.equal(improved.run('finished'), true);
    }
  }
});
check('第4章：追跡対象が倒れたらその個体だけ選び直し、リセットで記憶を初期化', () => {
  const g = game(complete);
  g.next();
  assert.equal(g.run(`
    (() => {
      const a = characters[3].controller;
      const b = characters[4].controller;
      characters[0].receiveDamage(40);
      return a.choose(getTargets(characters[3])) === friendlySlime &&
        b.choose(getTargets(characters[4])) === characters[2];
    })()`), true);
  assert.equal(g.run(`
    (() => {
      const a = characters[3].controller;
      resetGame();
      return a !== characters[3].controller &&
        characters[3].controller !== characters[4].controller &&
        friendlySlime.controller === playerControl;
    })()`), true);
  assert.equal(g.hp(), '40,30,35,30,30');
  assert.match(g.next()[3], /敵スライムAの攻撃！ 勇者/);
  assert.equal(g.g.elements.get('auto-friend').checked, false);
});
check('第4章：受講者向け再選択確認コードをそのまま実行し、誤実装を区別', () => {
  const deck = fs.readFileSync(path.join(__dirname, '../src/public/presentations/chapter4/index.html'), 'utf8');
  const snippets = Array.from(deck.matchAll(/<pre data-check-script tabindex="0">([\s\S]*?)<\/pre>/g), match => match[1]);
  assert.equal(snippets.length, 2);
  assert.equal(snippets[0], snippets[1], '両課題で同じ確認条件を使用する');
  for (const [source, targetB] of [[ownMemory, '仲間スライム'], [arrayMemory, '魔法使い'], [complete, '魔法使い']]) {
    const g = game(source);
    g.run(snippets[0]);
    const log = g.g.elements.get('log').children[0].children.map(item => item.textContent).join(' ');
    assert.equal(g.g.errors.length, 0);
    assert.equal(g.run('finished'), false);
    assert.match(log, /敵スライムAの攻撃！ 仲間スライム/);
    assert.match(log, new RegExp('敵スライムBの攻撃！ ' + targetB));
    assert.equal(g.run('characters[0].hp'), 0);
    assert.equal(g.run('characters[3].hp'), 9);
    assert.equal(g.run('characters[4].hp'), 17);
    g.run('resetGame()');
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
    [arrayMemory, 'targets.includes(memory.target) === false', 'memory.target === null'],
  ]) {
    assert.equal(source.includes(original), true);
    const g = game(source.replace(original, defective));
    g.run(snippets[0]);
    assert.equal(g.g.errors.length, 1);
    assert.match(g.g.errors[0], /不正な攻撃対象/);
    assert.equal(g.run('finished'), true);
  }
  // Mutation: discard even the valid remembered target; B would attack the higher-HP ally.
  const forget = 'if (targets.includes(memory.target) === false)';
  assert.equal(arrayMemory.includes(forget), true);
  const g = game(arrayMemory.replace(forget, 'if (true)'));
  g.run(snippets[0]);
  const log = g.g.elements.get('log').children[0].children.map(item => item.textContent).join(' ');
  assert.equal(g.g.errors.length, 0);
  assert.match(log, /敵スライムBの攻撃！ 仲間スライム/);
  assert.doesNotMatch(log, /敵スライムBの攻撃！ 魔法使い/);
});
check('正常な対象選択・異常な戻り値・空候補・不正な画面選択', () => {
  const g = game(complete);
  assert.equal(g.run('getTargets(characters[0]).length'), 2);
  assert.equal(g.run('canAttack(characters[0], friendlySlime)'), false);
  assert.equal(g.run('cpuControl(getTargets(characters[3])) === characters[0]'), true);
  assert.throws(() => g.run('cpuControl([])'), /攻撃できる相手/);
  for (const target of ['null', 'friendlySlime', "{ hp: 30, team: 'enemy' }"]) {
    assert.throws(() => g.run('validateTarget(getTargets(characters[0]), ' + target + ')'), /不正/);
  }
  const select = g.g.elements.get('friend-target');
  select.value = '';
  assert.throws(() => g.run('playerControl(getTargets(characters[0]))'), /選択されていません/);
  select.appendChild({ value: '999', textContent: '不正' });
  select.value = '999';
  g.g.elements.get('next-turn').listeners.click();
  assert.equal(g.hp(), '40,30,35,30,30');
  assert.equal(g.g.errors.length, 1);
  assert.equal(g.run('finished'), true);
  assert.equal(g.g.elements.get('next-turn').disabled, true);
  g.g.elements.get('reset').listeners.click();
  assert.equal(g.run('finished'), false);
  assert.equal(g.g.elements.get('next-turn').disabled, false);
});
check('戦闘終了後は進まず、通常操作で決着する', () => {
  const g = game(complete);
  for (let turn = 0; turn < 12 && g.run('finished') === false; turn++) {
    g.next();
  }
  assert.equal(g.run('finished'), true);
  const turn = g.run('turnNumber');
  const hp = g.hp();
  g.g.elements.get('next-turn').listeners.click();
  assert.equal(g.run('turnNumber'), turn);
  assert.equal(g.hp(), hp);
});
check('第1章：コピー方式の攻撃力2か所から共通化後1か所へ。両者の通常戦闘結果が同じ', () => {
  const starter = game(stage('chapter1/starter'));
  assert.equal(starter.run("enemySlime.sprite === '🟦'"), true);
  assert.match(starter.next()[0], /勇者の攻撃/);
  const first = game(stage('chapter1/task1'));
  assert.equal(first.run('friendlySlime.hp'), 30);
  assert.equal(first.run("friendlySlime.sprite === '🟩'"), true);
  assert.equal(first.run('friendlySlime instanceof FriendlySlime'), true);
  assert.match(first.next()[1], /仲間スライムの攻撃！ 敵スライムに5ダメージ/);
  const copiedDamageDefinitions = stage('chapter1/task2').match(/super\(name, 30, 7, /g);
  const sharedDamageDefinitions = stage('chapter1/solution').match(/super\(name, 30, 7, /g);
  assert.notEqual(copiedDamageDefinitions, null);
  assert.notEqual(sharedDamageDefinitions, null);
  assert.equal(copiedDamageDefinitions.length, 2);
  assert.equal(sharedDamageDefinitions.length, 1);
  const copied = game(stage('chapter1/task2'));
  const shared = game(stage('chapter1/solution'));
  for (let turn = 0; turn < 10 && copied.run('finished') === false; turn++) {
    assert.deepEqual(copied.next(), shared.next());
    const hp = 'JSON.stringify([hero.hp, friendlySlime.hp, enemySlime.hp])';
    assert.equal(copied.run(hp), shared.run(hp));
  }
  assert.equal(copied.run('finished'), true);
  assert.equal(shared.run('finished'), true);
});
check('第2章：課題1の種類判定と追加された魔法使い、課題2の攻撃許可表と改善後の同値性', () => {
  const first = game(stage('chapter2/task1'));
  assert.equal(first.run('enemySlime.canAttack(hero)'), true);
  assert.equal(first.run('friendlySlime.canAttack(enemySlime)'), false);
  first.next();
  assert.equal(first.run('enemySlime.hp'), 22);
  const prepared = game(stage('chapter2/task2-starter'));
  assert.equal(prepared.run('wizard.hp'), 35);
  assert.equal(prepared.run('enemySlime.canAttack(wizard)'), false);
  assert.equal(prepared.run('friendlySlime.canAttack(enemySlime)'), false);
  const old = game(stage('chapter2/task2'));
  const better = game(stage('chapter2/solution'));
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
  for (let turn = 0; turn < 10 && old.run('finished') === false; turn++) {
    assert.deepEqual(old.next(), better.next());
    assert.equal(old.run('JSON.stringify([hero.hp, friendlySlime.hp, wizard.hp, enemySlime.hp])'), better.run('JSON.stringify(characters.map(actor => actor.hp))'));
  }
  assert.equal(old.run('finished'), true);
  assert.equal(better.run('finished'), true);
});
check('第3章：チェック欄を課題2で初開示し、準備版ではチェックしても行動は変わらない', () => {
  for (const stage of ['task1-starter', 'task1']) {
    const markup = fs.readFileSync(path.join(__dirname, '../src/public/examples/chapter3', stage, 'demo.html'), 'utf8');
    assert.equal(markup.includes('id="auto-friend"'), false);
  }
  const prepared = game(stage('chapter3/task2-starter'));
  assert.equal(prepared.run('typeof characters[0].controller'), 'undefined');
  prepared.next();
  prepared.auto(true);
  assert.match(prepared.next()[1], /仲間スライムの攻撃！ 敵スライムA/);
});
check('第4章：課題2開始版は同一の記憶1件を共有し、初回に両方勇者を狙う', () => {
  const prepared = game(stage('chapter4/task2-starter'));
  assert.equal(prepared.run('characters.length'), 5);
  const log = prepared.next();
  assert.match(log[3], /敵スライムAの攻撃！ 勇者/);
  assert.match(log[4], /敵スライムBの攻撃！ 勇者/);
  assert.equal(prepared.run('characters[3].controller === characters[4].controller'), true);
});
check('全21段階：共通クラスのHPと攻撃処理、個体の状態独立', () => {
  for (const chapter of fs.readdirSync(path.join(__dirname, '../src/public/examples')).filter(x => /^chapter/.test(x))) {
    for (const name of fs.readdirSync(path.join(__dirname, '../src/public/examples', chapter))) {
      const file = path.join(__dirname, '../src/public/examples', chapter, name, 'demo.js');
      if (!fs.existsSync(file)) continue;
      const code = fs.readFileSync(file, 'utf8');
      const classes = code.slice(0, code.indexOf(chapter === 'chapter0' ? 'const hero =' : 'let '));
      const ctx = vm.createContext({});
      assert.equal(vm.runInContext(classes + `
        (() => {
          const a = new Character('A', 30, 7);
          const b = new Character('B', 30, 7);
          const result = a.attack(b);
          if (result.actor !== a || result.target !== b || result.damage !== 7) return false;
          if (a.hp !== 30 || b.hp !== 23 || !b.isAlive()) return false;
          b.receiveDamage(40);
          return b.hp === 0 && !b.isAlive() && a.hp === 30;
        })()`, ctx), true, file);
    }
  }
});
console.log('PASS design verification groups (actual teaching stages; simulated DOM)');
