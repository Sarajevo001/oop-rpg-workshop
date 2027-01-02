// キャラクターに共通する情報と攻撃処理を定義する。
class Character {
  // キャラクターの名前。
  #name;
  // キャラクターの現在のHP。
  #hp;
  // キャラクターの攻撃力。
  #attackPower;
  // 画面に表示する絵文字。
  #sprite;
  // キャラクターの所属（味方か敵か）。
  #team;
  // 攻撃候補を受け取り、その中から標的を返す操作方法。
  #targetSelector;
  // キャラクターの初期情報を設定する。
  constructor(name, hp, attackPower, sprite, team, targetSelector) {
    this.#name = name;
    this.#hp = hp;
    this.#attackPower = attackPower;
    this.#sprite = sprite;
    this.#team = team;
    this.#targetSelector = targetSelector;
  }
  // 攻撃対象を選ぶ操作方法を変更する。
  setTargetSelector(targetSelector) {
    this.#targetSelector = targetSelector;
  }
  // キャラクターの名前を返す。
  get name() {
    return this.#name;
  }
  // キャラクターの現在のHPを返す。
  get hp() {
    return this.#hp;
  }
  // キャラクターの攻撃力を返す。
  get attackPower() {
    return this.#attackPower;
  }
  // 画面に表示する絵文字を返す。
  get sprite() {
    return this.#sprite;
  }
  // キャラクターの所属を返す。
  get team() {
    return this.#team;
  }
  // 攻撃対象を選ぶ操作方法を返す。
  get targetSelector() {
    return this.#targetSelector;
  }
  // 攻撃時に表示する行動名を返す。
  get attackName() {
    return '攻撃';
  }
  // HPが残っているかを判定する。
  isAlive() {
    return this.#hp > 0;
  }
  // HPからダメージを引き、0未満にならないようにする。
  receiveDamage(damage) {
    this.#hp = this.#hp - damage;
    if (this.#hp < 0) {
      this.#hp = 0;
    }
  }
  // 相手のreceiveDamageに攻撃力を渡し、攻撃力を含む攻撃結果を返す。
  attack(target) {
    target.receiveDamage(this.#attackPower);
    return { actor: this, target: target, damage: this.#attackPower };
  }
}
// 勇者を表すキャラクター。
class Hero extends Character {
  // 勇者の初期情報を設定する。
  constructor(name, targetSelector) {
    super(name, 40, 8, '🧑‍🦱', 'friend', targetSelector);
  }
}
// 魔法使いを表すキャラクター。
class Wizard extends Character {
  // 魔法使いの初期情報を設定する。
  constructor(name, targetSelector) {
    super(name, 35, 6, '🧙', 'friend', targetSelector);
  }
  // 攻撃時に表示する行動名を返す。
  get attackName() {
    return '魔法';
  }
}
// スライムを表すキャラクター。
class Slime extends Character {
  // スライムの初期情報を設定する。
  constructor(name, sprite, team, targetSelector) {
    super(name, 30, 7, sprite, team, targetSelector);
  }
}

// 標的の選択
// プレイヤー操作で共有する標的を管理する。
class PlayerSelection {
  // プレイヤー操作で現在共有している標的。
  #target = null;
  // プレイヤーが選んだ攻撃対象を記録する。
  select(target) {
    this.#target = target;
  }
  // 候補に現在の標的がなければ先頭を選び、候補がなければ選択を解除する。
  refresh(targets) {
    if (targets.length === 0) {
      this.#target = null;
    } else if (targets.includes(this.#target) === false) {
      this.#target = targets[0];
    }
  }
  // 攻撃候補があり、選んだ敵が正しく記録されている前提で標的を返す。倒されていれば選び直す。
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
  // 現在選択している標的を返す。
  get target() {
    return this.#target;
  }
}
// 候補からその時点でHPが最も多い相手を選ぶ。同値なら、その中で先に並ぶ相手を選ぶ。候補が空ならエラー。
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
// 攻撃する敵と、その敵が覚えた標的を対応付けた記録の配列。
const targetMemories = [];
// 記憶した標的が候補に残っていればそのまま選び、そうでなければ選び直す。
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
// 選ばれた標的が攻撃可能な候補に含まれるか確認し、不正ならエラーにする。
function validateTarget(targets, target) {
  if (targets.includes(target) === false) {
    throw new Error('操作方法が不正な攻撃対象を返しました');
  }
}

// 一回の戦闘の進行と状態を管理する。
class Battle {
  // 戦闘に参加する仲間スライム。
  #friendlySlime;
  // 戦闘に参加するキャラクターの一覧。
  #characters;
  // 現在のターン番号。
  #turnNumber = 0;
  // 戦闘の結果。戦闘が終わっていなければnull。
  #outcome = null;
  // 現在のターンの攻撃結果の一覧。
  #attackResults = [];
  // 戦闘に参加するキャラクターを準備する。
  constructor(choosePlayerTarget) {
    this.#friendlySlime = new Slime('仲間スライム', '🟩', 'friend', choosePlayerTarget);
    this.#characters = [
      new Hero('勇者', choosePlayerTarget),
      this.#friendlySlime,
      new Wizard('魔法使い', choosePlayerTarget),
      new Slime('敵スライムA', '🟦', 'enemy', chooseTrackingTarget),
      new Slime('敵スライムB', '🟦', 'enemy', chooseTrackingTarget)
    ];
  }
  // 戦闘に参加する仲間スライムを返す。
  get friendlySlime() {
    return this.#friendlySlime;
  }
  // 戦闘に参加するキャラクターの一覧を返す。
  get characters() {
    return this.#characters.slice();
  }
  // 指定した所属の生存キャラクターを集める。
  getLivingCharacters(team) {
    return this.#characters.filter(character => character.team === team && character.isAlive() === true);
  }
  // 生存している敵を集める。
  getLivingEnemies() {
    return this.getLivingCharacters('enemy');
  }
  // 生存している味方を集める。
  getLivingAllies() {
    return this.getLivingCharacters('friend');
  }
  // この段階の攻撃ルールに基づき、攻撃者が指定された相手を攻撃できるか判定する。
  canAttack(actor, target) {
    return actor.isAlive() === true && target.isAlive() === true && actor.team !== target.team;
  }
  // 攻撃者が攻撃できる相手を集める。
  getTargets(actor) {
    return this.#characters.filter(target => this.canAttack(actor, target));
  }
  // 戦闘を中断状態にする。
  interrupt() {
    this.#outcome = 'interrupted';
  }
  // 現在のターン番号を返す。
  get turnNumber() {
    return this.#turnNumber;
  }
  // 戦闘の結果を返す。
  get outcome() {
    return this.#outcome;
  }
  // 戦闘が終了したか判定する。
  get finished() {
    return this.#outcome !== null;
  }
  // 現在のターンの攻撃結果の一覧（各記録のコピー）を返す。
  get attackResults() {
    return this.#attackResults.map(attackResult => Object.assign({}, attackResult));
  }
  // 戦闘中なら1ターン進め、攻撃結果と戦闘の状態を更新する。
  advanceTurn() {
    if (this.finished === true) {
      return;
    }
    this.#turnNumber++;
    this.#attackResults = [];
    for (const actor of this.#characters) {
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
// 指定された表示領域にメッセージを追加する。
function showMessage(container, message) {
  const paragraph = document.createElement('p');
  paragraph.textContent = message;
  container.appendChild(paragraph);
}
// 攻撃結果を戦闘ログに表示する。
function showAttack(container, attackResult) {
  showMessage(container, `${attackResult.actor.name}の${attackResult.actor.attackName}！ ${attackResult.target.name}に${attackResult.damage}ダメージ！`);
}
// 現在のターンの攻撃結果と勝敗等を戦闘ログに表示する。
function showTurn(battle) {
  const section = document.createElement('section');
  const heading = document.createElement('h3');
  heading.textContent = 'ターン' + battle.turnNumber;
  section.appendChild(heading);
  for (const attackResult of battle.attackResults) {
    showAttack(section, attackResult);
  }
  if (battle.outcome === 'victory') {
    showMessage(section, '戦闘に勝利した！');
  }
  if (battle.outcome === 'defeat') {
    showMessage(section, '戦闘に敗北した……。');
  }
  document.getElementById('log').prepend(section);
  if (battle.outcome === 'interrupted') {
    showMessage(document.getElementById('log'), '戦闘を中断しました。「最初から」で再開してください。');
  }
}
// 画面の攻撃対象の候補と選択状態を更新する。
function renderTargetOptions(battle, selectedTarget) {
  const targetSelectElement = document.getElementById('friend-target');
  targetSelectElement.replaceChildren();
  const targets = battle.getLivingEnemies();
  for (const target of targets) {
    const option = document.createElement('option');
    option.value = String(battle.characters.indexOf(target));
    option.textContent = target.name;
    targetSelectElement.appendChild(option);
  }
  if (selectedTarget !== null) {
    targetSelectElement.value = String(battle.characters.indexOf(selectedTarget));
  }
  targetSelectElement.disabled = targets.length === 0;
}
// 画面で選択された攻撃対象を取得する。未選択はnull、候補にない値はundefined。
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
// キャラクターの状態と操作画面を更新する。
function renderBattleStatus(battle, selectedTarget) {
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
  renderTargetOptions(battle, selectedTarget);
}

// 戦闘開始時の画面と戦闘ログを初期化する。
function showBattleStart(battle, selectedTarget, friendlySlimeCpuEnabled) {
  document.getElementById('auto-friend').checked = friendlySlimeCpuEnabled;
  const log = document.getElementById('log');
  log.replaceChildren();
  showMessage(log, `${battle.getLivingEnemies().length}体の敵スライムが現れた！`);
  renderBattleStatus(battle, selectedTarget);
}

// ゲームの進行と現在の戦闘を管理する。
class Game {
  // 現在の戦闘。
  #battle;
  // プレイヤーの攻撃対象の選択を管理する部品。
  #playerSelection;
  // プレイヤーの選択に従って攻撃対象を返す関数。
  #choosePlayerTarget = targets => this.#playerSelection.choose(targets);
  // ゲーム開始時の戦闘を準備する。
  constructor() {
    this.startBattle();
  }
  // 新しい戦闘を開始し、開始時の画面を表示する。
  startBattle() {
    targetMemories.length = 0;
    this.#playerSelection = new PlayerSelection();
    this.#battle = new Battle(this.#choosePlayerTarget);
    this.#playerSelection.refresh(this.#battle.getLivingEnemies());
    showBattleStart(this.#battle, this.#playerSelection.target, this.#battle.friendlySlime.targetSelector === chooseCpuTarget);
  }
  // 戦闘中なら1ターン進め、結果を画面に反映する。
  nextTurn() {
    if (this.#battle.finished === true) {
      return;
    }
    this.#playerSelection.select(readSelectedTarget(this.#battle));
    try {
      this.#battle.advanceTurn();
    } catch (error) {
      this.#battle.interrupt();
      console.error(error);
    }
    this.#playerSelection.refresh(this.#battle.getLivingEnemies());
    showTurn(this.#battle);
    renderBattleStatus(this.#battle, this.#playerSelection.target);
  }
  // 仲間スライムの操作方法の設定を変更する。
  changeFriendlySlimeControl(cpuEnabled) {
    if (cpuEnabled === true) {
      this.#battle.friendlySlime.setTargetSelector(chooseCpuTarget);
    } else {
      this.#battle.friendlySlime.setTargetSelector(this.#choosePlayerTarget);
    }
  }
}

// 操作を受け付けるゲームのインスタンス。
const game = new Game();
document.getElementById('auto-friend').addEventListener('change', () => game.changeFriendlySlimeControl(document.getElementById('auto-friend').checked));
document.getElementById('next-turn').addEventListener('click', () => game.nextTurn());
document.getElementById('reset').addEventListener('click', () => game.startBattle());
