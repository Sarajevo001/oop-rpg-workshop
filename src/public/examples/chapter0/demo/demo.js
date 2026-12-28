// 第0章：クラスの基本を説明するための最小例（演習なし）
class Character {
  #name;
  #hp;
  #attackPower;
  constructor(name, hp, attackPower) {
    this.#name = name;
    this.#hp = hp;
    this.#attackPower = attackPower;
  }
  get name() {
    return this.#name;
  }
  get hp() {
    return this.#hp;
  }
  get attackPower() {
    return this.#attackPower;
  }
  isAlive() {
    return this.#hp > 0;
  }
  receiveDamage(damage) {
    this.#hp = this.#hp - damage;
    if (this.#hp < 0) {
      this.#hp = 0;
    }
  }
  attack(target) {
    target.receiveDamage(this.#attackPower);
    return { actor: this, target: target, damage: this.#attackPower };
  }
}
class Hero extends Character {
  constructor(name) {
    super(name, 40, 8);
  }
}
class Slime extends Character {
  constructor(name) {
    super(name, 30, 5);
  }
}
function formatAttack(attackResult) {
  return `${attackResult.actor.name}の攻撃！ ${attackResult.target.name}に${attackResult.damage}ダメージ！`;
}
const hero = new Hero('勇者');
const enemySlime = new Slime('敵スライム');
document.querySelector('#before').textContent = `${hero.name} HP:${hero.hp} / ${enemySlime.name} HP:${enemySlime.hp}`;
document.querySelector('#action').textContent = formatAttack(hero.attack(enemySlime));
document.querySelector('#after').textContent = `${hero.name} HP:${hero.hp} / ${enemySlime.name} HP:${enemySlime.hp}`;
