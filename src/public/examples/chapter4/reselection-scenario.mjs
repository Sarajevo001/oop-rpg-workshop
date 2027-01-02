// 講師の検証用コピーだけに、2ターン目の再選択条件を作る。
// 通常のRPGコードと受講者のコードには、この処理を追加しない。
export function applyReselectionScenario(source) {
  const execution = '      this.#battle.advanceTurn();';
  if (source.split(execution).length !== 2) {
    throw new Error('検証対象のターン実行箇所を特定できません。');
  }
  const preparation = [
    '      if (this.#battle.turnNumber === 1) {',
    '        const hero = this.#battle.characters.find(character => character instanceof Hero);',
    '        const wizard = this.#battle.characters.find(character => character instanceof Wizard);',
    '        if (hero === undefined || wizard === undefined) {',
    '          throw new Error(\'検証に必要な勇者と魔法使いがいません。\');',
    '        }',
    '        hero.receiveDamage(hero.hp);',
    '        wizard.receiveDamage(10);',
    '      }'
  ].join('\n');
  return source.replace(execution, preparation + '\n' + execution);
}
