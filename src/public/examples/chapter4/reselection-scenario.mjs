// 講師の検証用コピーだけに、2ターン目の再選択条件を作る。
// 通常のRPGコードと受講者のコードには、この処理を追加しない。
export function applyReselectionScenario(source) {
  const execution = '      this.#battle.advanceTurn();';
  if (source.split(execution).length !== 2) {
    throw new Error('検証対象のターン実行箇所を特定できません。');
  }
  const preparation = [
    '      if (this.#battle.turnNumber === 1) {',
    '        this.#battle.characters[0].receiveDamage(this.#battle.characters[0].hp);',
    '        this.#battle.characters[2].receiveDamage(10);',
    '      }'
  ].join('\n');
  return source.replace(execution, preparation + '\n' + execution);
}
