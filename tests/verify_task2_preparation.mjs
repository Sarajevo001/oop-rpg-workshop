import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { applyPreparation, preparationPatches } from '../src/public/examples/task2-preparation-patches.mjs';

const examples = new URL('../src/public/examples/', import.meta.url);
function readExample(chapter, stage, fileType) {
  return readFileSync(new URL('chapter' + chapter + '/' + stage + '/demo.' + fileType, examples), 'utf8');
}

for (const chapter of ['2', '3']) {
  for (const fileType of ['html', 'js']) {
    const originalSource = readExample(chapter, 'task1', fileType);
    const expectedSource = readExample(chapter, 'task2-starter', fileType);
    const patches = preparationPatches[chapter][fileType];
    assert.deepEqual(applyPreparation(originalSource, patches), { preparedSource: expectedSource, unmatched: [] }, chapter + ' ' + fileType);
    const learnerEdit = fileType === 'html' ? '\n<!-- learner edit -->\n' : '\n// learner edit\n';
    const alternativeSource = originalSource + learnerEdit;
    assert.equal(applyPreparation(alternativeSource, patches).preparedSource, expectedSource + learnerEdit);
    const modifiedAnchorSource = originalSource.replace(patches[0].before, 'custom implementation');
    assert.equal(applyPreparation(modifiedAnchorSource, patches).preparedSource, null);
    const duplicateAnchorSource = originalSource + patches[0].before;
    assert.equal(applyPreparation(duplicateAnchorSource, patches).preparedSource, null);
    assert.equal(applyPreparation(expectedSource, patches).preparedSource, null);
    assert.equal(applyPreparation('', patches).preparedSource, null);
  }
}
// Plausible alternate successful implementations of Task 1. Preserve the
// learner's decision logic, rather than replacing it with the reference answer.
const chapter2Source = readExample('2', 'task1', 'js');
const alternativePermission = chapter2Source.replace('if (target instanceof Hero) {', 'if (target === this.#hero) {');
assert.notEqual(alternativePermission, chapter2Source);
const preparedPermission = applyPreparation(alternativePermission, preparationPatches['2'].js).preparedSource;
assert.equal(preparedPermission, readExample('2', 'task2-starter', 'js').replace('if (target instanceof Hero) {', 'if (target === this.#hero) {'));
const chapter3Source = readExample('3', 'task1', 'js');
const alternativeSelection = chapter3Source.replace("if (actor.team === 'friend') {\n        target = playerSelection.choose(targets);\n      } else {\n        target = chooseCpuTarget(targets);", "if (actor.team === 'enemy') {\n        target = chooseCpuTarget(targets);\n      } else {\n        target = playerSelection.choose(targets);");
assert.notEqual(alternativeSelection, chapter3Source);
const preparedSelection = applyPreparation(alternativeSelection, preparationPatches['3'].js).preparedSource;
assert.equal(preparedSelection, readExample('3', 'task2-starter', 'js').replace("if (actor.team === 'friend') {\n        target = playerSelection.choose(targets);\n      } else {\n        target = chooseCpuTarget(targets);", "if (actor.team === 'enemy') {\n        target = chooseCpuTarget(targets);\n      } else {\n        target = playerSelection.choose(targets);"));
console.log('PASS: prepared code equals the Task 2 starter, alternative Task 1 implementations are preserved, ambiguous and missing anchors fail safely');
