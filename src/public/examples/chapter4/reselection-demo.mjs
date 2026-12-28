import { applyReselectionScenario } from './reselection-scenario.mjs';

// 講師用の再選択実演で使用できる教材の段階。
const availableStages = ['task1', 'task2', 'solution'];

// 指定した教材ファイルの内容を取得する。
async function readMaterial(stage, filename) {
  const response = await fetch(new URL(stage + '/' + filename, import.meta.url));
  if (response.ok === false) {
    throw new Error('教材を取得できません：' + filename);
  }
  return response.text();
}

// 通常の教材と同じHTML・CSSを使い、固定の検証用コピーを独立した
// フレーム内で実行する。受講者からコードを入力させることはない。
function createScenarioDocument(markup, css, source) {
  const documentCopy = new DOMParser().parseFromString(markup, 'text/html');
  const loaders = documentCopy.querySelectorAll('script');
  if (loaders.length !== 1 || loaders[0].textContent.includes('document.write') === false) {
    throw new Error('教材の読み込み処理が想定と異なります。');
  }
  const scenarioSource = applyReselectionScenario(source);
  if (/<\/script/i.test(scenarioSource) || /<\/style/i.test(css)) {
    throw new Error('教材を検証用フレームに組み込めません。');
  }
  loaders[0].remove();
  const style = documentCopy.createElement('style');
  style.textContent = css;
  documentCopy.head.appendChild(style);
  const script = documentCopy.createElement('script');
  script.textContent = scenarioSource;
  documentCopy.body.appendChild(script);
  return '<!doctype html>\n' + documentCopy.documentElement.outerHTML;
}

// 選択された段階の検証用教材を読み込み、実行画面に表示する。
async function loadScenario() {
  const stage = document.getElementById('stage').value;
  const loadButton = document.getElementById('load');
  const status = document.getElementById('status');
  const frame = document.getElementById('battle-demo');
  loadButton.disabled = true;
  status.textContent = '検証用教材を読み込み中…';
  frame.removeAttribute('srcdoc');
  try {
    if (availableStages.includes(stage) === false) {
      throw new Error('検証対象が不正です。');
    }
    const [markup, css, source] = await Promise.all([
      readMaterial(stage, 'demo.html'),
      readMaterial(stage, 'demo.css'),
      readMaterial(stage, 'demo.js')
    ]);
    frame.srcdoc = createScenarioDocument(markup, css, source);
    status.textContent = '検証用教材を準備しました。上の手順で操作してください。';
  } catch (error) {
    status.textContent = '読み込み失敗：' + error.message;
  } finally {
    loadButton.disabled = false;
  }
}

document.getElementById('load').addEventListener('click', loadScenario);
loadScenario();
