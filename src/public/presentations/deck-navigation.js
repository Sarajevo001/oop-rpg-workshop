'use strict';

(() => {
  const slides = [...document.querySelectorAll('.slide')];
  const prev = document.getElementById('prev');
  const next = document.getElementById('next');
  const count = document.getElementById('count');
  const notesCheckbox = document.getElementById('notes');
  const scriptCheckbox = document.getElementById('instructor-script');
  const fullscreenButton = document.getElementById('full');
  const homeLink = document.querySelector('.home-link');

  let index = 0;
  if (window.location.hash === '#chapter-summary') {
    index = Math.max(0, slides.findIndex(slide => slide.id === 'chapter-summary'));
  }

  // 現在のスライドと講師用情報の表示・操作ボタンの状態を更新する。
  function show() {
    for (const [slideIndex, slide] of slides.entries()) {
      slide.hidden = slideIndex !== index;
      const speaker = slide.querySelector('.speaker');
      // 参考資料には従来の講師メモが存在しない。
      if (speaker !== null) {
        speaker.hidden = !notesCheckbox.checked;
      }
      slide.querySelector('.instructor-script').hidden = !scriptCheckbox.checked;
    }
    count.textContent = (index + 1) + ' / ' + slides.length;
    prev.disabled = index === 0;
    next.disabled = index === slides.length - 1;
  }

  // 指定ページを表示し、その先頭から読み始められるようにする。
  function showPage(pageIndex) {
    const nextIndex = Math.max(0, Math.min(slides.length - 1, pageIndex));
    if (index === nextIndex) {
      return;
    }
    index = nextIndex;
    if (window.location.hash === '#chapter-summary') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    show();
    slides[index].scrollTop = 0;
  }

  // 保存済みの表示設定をスライドに反映する。
  function restoreSettings() {
    const settings = readPresentationSettings();
    notesCheckbox.checked = settings.notesVisible;
    scriptCheckbox.checked = settings.scriptVisible;
    show();
  }

  // スライドで変更した講師用情報の表示設定を保存し、画面を更新する。
  function changeSettings() {
    savePresentationSettings({
      notesVisible: notesCheckbox.checked,
      scriptVisible: scriptCheckbox.checked
    });
    show();
  }

  // 全画面表示の状態を操作ボタンに反映する。
  function updateFullscreenButton() {
    fullscreenButton.textContent = document.fullscreenElement === null ? '全画面' : '全画面終了';
    fullscreenButton.setAttribute('aria-label', fullscreenButton.textContent);
  }

  prev.addEventListener('click', () => {
    showPage(index - 1);
  });
  next.addEventListener('click', () => {
    showPage(index + 1);
  });
  notesCheckbox.addEventListener('change', changeSettings);
  scriptCheckbox.addEventListener('change', changeSettings);
  window.addEventListener('pageshow', event => {
    if (event.persisted) {
      restoreSettings();
    }
  });
  window.addEventListener('storage', event => {
    if (event.key === presentationSettingsKey || event.key === null) {
      restoreSettings();
    }
  });
  fullscreenButton.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement !== null) {
        await document.exitFullscreen();
      } else if (typeof document.documentElement.requestFullscreen === 'function') {
        await document.documentElement.requestFullscreen();
      } else {
        fullscreenButton.textContent = '全画面非対応';
      }
    } catch (error) {
      fullscreenButton.textContent = '全画面操作不可';
      console.error('Fullscreen operation failed:', error);
    }
  });
  document.addEventListener('fullscreenchange', updateFullscreenButton);
  document.addEventListener('keydown', event => {
    // ブラウザ標準のショートカットと入力操作は妨げない。
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        event.target.isContentEditable || event.target.matches?.('textarea, select, input:not([type="checkbox"])')) {
      return;
    }
    if (event.key === ' ' && event.target.matches?.('button, input[type="checkbox"]')) {
      return;
    }
    if (['ArrowRight', 'PageDown', ' '].includes(event.key)) {
      event.preventDefault();
      showPage(index + 1);
    } else if (['ArrowLeft', 'PageUp'].includes(event.key)) {
      event.preventDefault();
      showPage(index - 1);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      slides[index].scrollTop += event.key === 'ArrowDown' ? 100 : -100;
    } else if (event.key === 'Home') {
      event.preventDefault();
      showPage(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      showPage(slides.length - 1);
    } else if (event.key === 'Backspace') {
      event.preventDefault();
      window.location.assign(homeLink.href);
    }
  });
  restoreSettings();
  updateFullscreenButton();
})();
