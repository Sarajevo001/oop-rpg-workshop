// キャラクターに共通する情報と攻撃処理を定義する。
class Character {
  // キャラクターの名前。
  #name;
  // キャラクターの現在のHP。
  #hp;
  // キャラクターの攻撃力。
  #attackPower;
  // キャラクターの初期情報を設定する。
  constructor(name, hp, attackPower) {
    this.#name = name;
    this.#hp = hp;
    this.#attackPower = attackPower;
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
  constructor(name) {
    super(name, 40, 8);
  }
}
// スライムを表すキャラクター。
class Slime extends Character {
  // スライムの初期情報を設定する。
  constructor(name) {
    super(name, 30, 5);
  }
}
// 攻撃結果を表示するための文章にする。
function formatAttack(attackResult) {
  return `${attackResult.actor.name}の攻撃！ ${attackResult.target.name}に${attackResult.damage}ダメージ！`;
}
// 実演に参加する勇者。
const hero = new Hero('勇者');
// 実演に参加する敵スライム。
const enemySlime = new Slime('敵スライム');
document.querySelector('#before').textContent = `${hero.name} HP:${hero.hp} / ${enemySlime.name} HP:${enemySlime.hp}`;
document.querySelector('#action').textContent = formatAttack(hero.attack(enemySlime));
document.querySelector('#after').textContent = `${hero.name} HP:${hero.hp} / ${enemySlime.name} HP:${enemySlime.hp}`;
