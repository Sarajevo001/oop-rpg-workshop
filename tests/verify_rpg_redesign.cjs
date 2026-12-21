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
  for (const id of ['friend-target', 'log', 'actors', 'next-turn', 'reset', 'auto-friend']) {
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

const complete = fs.readFileSync(path.join(__dirname, '../src/public/examples/chapter4/solution/demo.js'), 'utf8');
function replaceOnce(source, before, after) {
  assert.equal(source.split(before).length, 2, 'reverse-step source changed: ' + before);
  return source.replace(before, after);
}

// Design-only derivations: remove later features from the completed candidate.
// The public teaching stages are not replaced by these temporary variants.
const branch = `    let target;
    // この教材では味方には関数を、追跡する敵にはインスタンスを渡す。
    if (actor.team === 'friend') {
      target = actor.controller(targets);
    } else {
      target = actor.controller.choose(targets);
    }`;
const trackingClass = complete.slice(complete.indexOf('class TrackingController'), complete.indexOf('function nextTurn()'));
const cLine = ",\n    new Slime('敵スライムC', 'enemy', '🟦', new TrackingController())";
const aLine = "new Slime('敵スライムA', 'enemy', '🟦', sharedController)";
const bLine = "new Slime('敵スライムB', 'enemy', '🟦', sharedController)";
function removeTracking(source) {
  source = replaceOnce(source, trackingClass, '');
  source = replaceOnce(source, '  const sharedController = new TrackingController();\n', '');
  source = replaceOnce(source, aLine, aLine.replace('sharedController', 'cpuControl'));
  source = replaceOnce(source, bLine, bLine.replace('sharedController', 'cpuControl'));
  return source;
}
const stateless = replaceOnce(removeTracking(replaceOnce(complete, cLine, '')), branch,
  '    const target = actor.controller(targets);');
const individualChoose = `  chooseTarget(targets) {
    if (targets.includes(this.lockedTarget) === false) {
      this.lockedTarget = this.controller(targets);
    }
    return this.lockedTarget;
  }
`;
function individual(source) {
  source = replaceOnce(source, '    this.team = team;\n  }\n  attack(target)', '    this.team = team;\n    this.lockedTarget = null;\n  }\n' + individualChoose + '  attack(target)');
  return source;
}
let ownMemory = replaceOnce(stateless, '    const target = actor.controller(targets);', branch
  .replace('actor.controller.choose(targets)', 'actor.chooseTarget(targets)')
  .replace('この教材では味方には関数を、追跡する敵にはインスタンスを渡す。', 'この段階では敵スライム自身が記憶を持つ。'));
ownMemory = individual(ownMemory);
let leader = replaceOnce(ownMemory, individualChoose, `  chooseTarget(targets) {
    let owner = this.targetLeader;
    if (owner === null) {
      owner = this;
    }
    if (targets.includes(owner.lockedTarget) === false) {
      owner.lockedTarget = this.controller(targets);
    }
    return owner.lockedTarget;
  }
`);
leader = replaceOnce(leader, '    this.lockedTarget = null;\n', '    this.lockedTarget = null;\n    this.targetLeader = null;\n');
leader = replaceOnce(leader, "new Slime('敵スライムB', 'enemy', '🟦', cpuControl)", "new Slime('敵スライムB', 'enemy', '🟦', cpuControl),\n    new Slime('敵スライムC', 'enemy', '🟦', cpuControl)");
leader = replaceOnce(leader, '  ];\n  finished = false;', '  ];\n  characters[4].targetLeader = characters[3];\n  finished = false;');
const task1Start = replaceOnce(stateless, '    const target = actor.controller(targets);', '    const target = cpuControl(targets);');
const task1Answer = replaceOnce(stateless, '    const target = actor.controller(targets);', `    let target;
    if (actor.team === 'friend') {
      target = playerControl(targets);
    } else {
      target = cpuControl(targets);
    }`);
const task2Answer = replaceOnce(task1Answer, "actor.team === 'friend'", "actor.team === 'friend' && (actor !== friendlySlime || document.getElementById('auto-friend').checked === false)");

function game(source) {
  const g = load(source);
  const run = expression => vm.runInContext(expression, g.context);
  function select(name) {
    const el = g.elements.get('friend-target');
    const option = el.options.find(option => option.textContent === name);
    assert.ok(option, 'missing live target: ' + name);
    el.value = option.value;
  }
  function auto(on) {
    const el = g.elements.get('auto-friend');
    el.checked = on;
    el.listeners.change();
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
check('第4章：A・Bそれぞれが選択し、記憶ありのBだけは第2ターンで魔法使いを追い続ける', () => {
  for (const [source, tracked] of [[stateless, false], [ownMemory, true]]) {
    const g = game(source);
    g.select(A);
    const first = g.next();
    assert.match(first[3], /敵スライムAの攻撃！ 勇者/);
    assert.match(first[4], /敵スライムBの攻撃！ 魔法使い/);
    assert.equal(g.hp(), '33,30,28,9,30');
    g.select(A);
    const second = g.next();
    assert.match(second[3], tracked === true ? /敵スライムBの攻撃！ 魔法使い/ : /敵スライムBの攻撃！ 勇者/);
    assert.equal(g.hp(), tracked === true ? '33,30,21,0,24' : '26,30,28,0,24');
  }
});
check('第4章：共有するA/Bは勇者、独立するCは魔法使いを狙う。同じ入力で連携実装例と完成形のHP・ログが一致', () => {
  const old = game(leader);
  const improved = game(complete);
  for (const g of [old, improved]) {
    g.select(A);
  }
  const log = improved.next();
  assert.deepEqual(old.next(), log);
  assert.match(log[3], /敵スライムAの攻撃！ 勇者/);
  assert.match(log[4], /敵スライムBの攻撃！ 勇者/);
  assert.match(log[5], /敵スライムCの攻撃！ 魔法使い/);
  assert.equal(improved.hp(), '26,30,28,9,30,30');
  assert.equal(old.hp(), improved.hp());
  assert.equal(improved.run('characters[3].controller === characters[4].controller'), true);
  assert.equal(improved.run('characters[4].controller !== characters[5].controller'), true);
  for (const g of [old, improved]) {
    g.select(A);
  }
  const second = improved.next();
  assert.deepEqual(old.next(), second);
  assert.match(second[3], /敵スライムBの攻撃！ 勇者/);
  assert.match(second[4], /敵スライムCの攻撃！ 魔法使い/);
  assert.equal(improved.hp(), '19,30,21,0,24,30');
  assert.equal(old.hp(), improved.hp());
});
check('第4章：追跡対象が倒れたら共有記憶だけ更新、リセット時に新しい記憶と操作設定を作る', () => {
  const g = game(complete);
  g.next();
  // 対象撃破に関する契約の単独テスト。通常操作の観測とは区別する。
  assert.equal(g.run(`
    (() => {
      const shared = characters[3].controller;
      const solo = characters[5].controller;
      characters[0].hp = 0;
      const target = shared.choose(getTargets(characters[4]));
      return target === friendlySlime &&
        characters[3].controller.lockedTarget === friendlySlime &&
        solo.lockedTarget === characters[2];
    })()`), true);
  assert.equal(g.run(`
    (() => {
      const shared = characters[3].controller;
      resetGame();
      return shared !== characters[3].controller &&
        characters[3].controller === characters[4].controller &&
        characters[3].controller.lockedTarget === null &&
        characters[5].controller.lockedTarget === null &&
        friendlySlime.controller === playerControl;
    })()`), true);
  assert.equal(g.hp(), '40,30,35,30,30,30');
  assert.equal(g.g.elements.get('auto-friend').checked, false);
  assert.equal(g.g.elements.get('friend-target').value, '3');
});
check('正常な対象選択・異常な戻り値・空候補・不正な画面選択', () => {
  const g = game(complete);
  assert.equal(g.run('getTargets(characters[0]).length'), 3);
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
  assert.equal(g.hp(), '40,30,35,30,30,30');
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
console.log('PASS 7 design verification groups (actual final source and simulated intermediate stages; simulated DOM)');
