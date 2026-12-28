'use strict';
const assert = require('node:assert/strict');

// Inspect the current battle only in test copies of the source. The delivered
// Game exposes neither a mutable battle variable nor a public battle getter.
function withBattleTestAccess(source) {
  const anchor = 'class Game {\n  #battle;';
  assert.equal(source.split(anchor).length, 2, 'unique Game state declaration');
  const access = anchor + '\n  get battleForTest() { return this.#battle; }';
  if (source.includes('  #playerSelection;')) {
    return source.replace(anchor, access + '\n  get playerSelectionForTest() { return this.#playerSelection; }');
  }
  return source.replace(anchor, access);
}

module.exports = { withBattleTestAccess };
