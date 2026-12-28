import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const examples = new URL('../src/public/examples/', import.meta.url);
function readExample(chapter, stage, fileType) {
  return readFileSync(new URL('chapter' + chapter + '/' + stage + '/demo.' + fileType, examples), 'utf8');
}

// The old fallback URLs remain available, but their source must be the Task 1
// completed example. No preparation step may modify a participant's work.
for (const chapter of ['2', '3', '4']) {
  for (const fileType of ['html', 'js', 'css']) {
    assert.equal(readExample(chapter, 'task1', fileType), readExample(chapter, 'task2-starter', fileType), chapter + ' ' + fileType);
  }
}
for (const chapter of ['2', '3']) {
  const startStage = chapter === '2' ? 'starter' : 'task1-starter';
  for (const fileType of ['html', 'css']) {
    assert.equal(readExample(chapter, startStage, fileType), readExample(chapter, 'task1', fileType));
    assert.equal(readExample(chapter, 'task1', fileType), readExample(chapter, 'task2', fileType));
  }
}
// Preserve the pedagogical traps: the restriction/operation selection is the
// only difference between the exercise sources in ch.2 and ch.3.
function withoutPermission(source) {
  return source.replace(/  canAttack\(actor, target\) \{[\s\S]*?\n  \}/, 'PERMISSION');
}
for (const stage of ['task1', 'task2']) {
  assert.equal(withoutPermission(readExample('2', 'starter', 'js')), withoutPermission(readExample('2', stage, 'js')), 'chapter2 ' + stage);
}
function withoutSelection(source) {
  // Preparation comments legitimately change when the learner starts using the code.
  // Preserve every executable line outside the selection implementation.
  return source.replace(/^[ \t]*\/\/[^\n]*\n/gm, '').replace(/      (?:const target = chooseCpuTarget\(targets\);|let target;[\s\S]*?)\n      validateTarget\(targets, target\);/, 'SELECTION');
}
for (const stage of ['task1', 'task2']) {
  assert.equal(withoutSelection(readExample('3', 'task1-starter', 'js')), withoutSelection(readExample('3', stage, 'js')), 'chapter3 ' + stage);
}
const oldPage = readFileSync(new URL('task2-preparation.html', examples), 'utf8');
assert.match(oldPage, /自分のコードをそのまま使用/);
assert.doesNotMatch(oldPage, /<textarea|<script/);
assert.equal(existsSync(new URL('task2-preparation.mjs', examples)), false);
assert.equal(existsSync(new URL('task2-preparation-patches.mjs', examples)), false);
console.log('PASS: all Task 2 fallbacks retain the Task 1 code; no preparation patches; ch.2 and ch.3 exercises change only the learning logic');
