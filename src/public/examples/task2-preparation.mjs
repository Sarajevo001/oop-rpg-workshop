import { applyPreparation, preparationPatches } from './task2-preparation-patches.mjs';

function renderPreparationDifferences(container, patches) {
  for (const [fileType, filePatches] of Object.entries(patches)) {
    const heading = document.createElement('h3');
    heading.textContent = fileType === 'html' ? 'HTML' : 'JavaScript';
    container.appendChild(heading);
    for (const patch of filePatches) {
      const details = document.createElement('details');
      const summary = document.createElement('summary');
      summary.textContent = patch.title;
      details.appendChild(summary);
      for (const [label, code] of [['変更前（配布例）', patch.before], ['変更後（準備部分を追加）', patch.after]]) {
        const description = document.createElement('p');
        description.textContent = label;
        const excerpt = document.createElement('pre');
        excerpt.textContent = code;
        details.append(description, excerpt);
      }
      container.appendChild(details);
    }
  }
}

function prepareLearnerCode(patches) {
  const htmlPreparation = applyPreparation(document.getElementById('learner-html').value, patches.html);
  const jsPreparation = applyPreparation(document.getElementById('learner-js').value, patches.js);
  const status = document.getElementById('status');
  const preparedSection = document.getElementById('prepared');
  preparedSection.hidden = true;
  document.getElementById('prepared-html').value = '';
  document.getElementById('prepared-js').value = '';
  if (htmlPreparation.preparedSource === null || jsPreparation.preparedSource === null) {
    status.textContent = '準備箇所を特定できませんでした。元のコードは変更していません。下の変更前後を参考にしてください。該当箇所：' + [...htmlPreparation.unmatched, ...jsPreparation.unmatched].join('、');
    return;
  }
  document.getElementById('prepared-html').value = htmlPreparation.preparedSource;
  document.getElementById('prepared-js').value = jsPreparation.preparedSource;
  preparedSection.hidden = false;
  status.textContent = '準備部分を追加しました。出力の内容を確認してから、自分のコードに反映してください。動作確認はまだです。';
}

function selectCode(fieldId) {
  const field = document.getElementById(fieldId);
  field.focus();
  field.select();
}

function initializePreparationPage() {
  const chapter = new URLSearchParams(location.search).get('chapter');
  if (chapter !== '2' && chapter !== '3') {
    document.getElementById('status').textContent = '第2章または第3章の課題2スライドから開いてください。';
    return;
  }
  const patches = preparationPatches[chapter];
  document.getElementById('heading').textContent = '第' + chapter + '章：課題2の準備';
  if (chapter === '2') {
    document.getElementById('preparation-purpose').textContent = '魔法使いの生成・表示・攻撃、攻撃名と攻撃可否の確認欄を追加する。攻撃可否の判定は自分のコードに残す。';
  } else {
    document.getElementById('preparation-purpose').textContent = '仲間スライムのチェック欄、チェック状態の記録と仲間の参照を追加する。操作方法を決める処理は自分のコードに残す。';
  }
  renderPreparationDifferences(document.getElementById('preparation-differences'), patches);
  const prepareButton = document.getElementById('prepare');
  prepareButton.addEventListener('click', () => prepareLearnerCode(patches));
  prepareButton.disabled = false;
  document.getElementById('select-html').addEventListener('click', () => selectCode('prepared-html'));
  document.getElementById('select-js').addEventListener('click', () => selectCode('prepared-js'));
}

initializePreparationPage();
