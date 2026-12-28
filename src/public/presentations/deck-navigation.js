'use strict';

(() => {
  const slides = [...document.querySelectorAll('.slide')];
  const prev = document.getElementById('prev');
  const next = document.getElementById('next');
  const count = document.getElementById('count');
  const notesButton = document.getElementById('notes');
  const scriptButton = document.getElementById('instructor-script');
  const fullscreenButton = document.getElementById('full');
  const initialSettings = readPresentationSettings();
  document.querySelector('.home-link').setAttribute('href', '../../?' + presentationSettingsQuery(initialSettings));

  let index = 0;
  let notesVisible = initialSettings.notesVisible;
  let scriptVisible = initialSettings.scriptVisible;

  // 現在のスライドと講師用情報の表示・操作ボタンの状態を更新する。
  function show() {
    for (const [slideIndex, slide] of slides.entries()) {
      slide.hidden = slideIndex !== index;
      const speaker = slide.querySelector('.speaker');
      // 参考資料には従来の講師メモが存在しない。
      if (speaker !== null) {
        speaker.hidden = notesVisible === false;
      }
      slide.querySelector('.instructor-script').hidden = scriptVisible === false;
    }
    count.textContent = (index + 1) + ' / ' + slides.length;
    prev.disabled = index === 0;
    next.disabled = index === slides.length - 1;
    notesButton.setAttribute('aria-pressed', String(notesVisible));
    scriptButton.setAttribute('aria-pressed', String(scriptVisible));
  }

  // 指定された枚数だけページを移動し、表示を更新する。
  function move(delta) {
    index = Math.max(0, Math.min(slides.length - 1, index + delta));
    show();
  }

  // 全画面表示の状態を操作ボタンに反映する。
  function updateFullscreenButton() {
    fullscreenButton.textContent = document.fullscreenElement === null ? '全画面' : '全画面終了';
    fullscreenButton.setAttribute('aria-label', fullscreenButton.textContent);
  }

  prev.addEventListener('click', () => {
    move(-1);
  });
  next.addEventListener('click', () => {
    move(1);
  });
  notesButton.addEventListener('click', () => {
    notesVisible = notesVisible === false;
    show();
  });
  scriptButton.addEventListener('click', () => {
    scriptVisible = scriptVisible === false;
    show();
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
  document.addEventListener('keydown', (event) => {
    // Leave browser history shortcuts (Alt+Left), Escape and other modifiers to the browser.
    if (event.altKey === true || event.ctrlKey === true || event.metaKey === true || event.shiftKey === true) {
      return;
    }
    if (event.key === ' ' && event.target instanceof HTMLButtonElement) {
      return;
    }
    if (['ArrowRight', 'PageDown', ' '].includes(event.key) === true) {
      event.preventDefault();
      move(1);
    } else if (['ArrowLeft', 'PageUp'].includes(event.key) === true) {
      event.preventDefault();
      move(-1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      index = 0;
      show();
    } else if (event.key === 'End') {
      event.preventDefault();
      index = slides.length - 1;
      show();
    }
  });
  show();
  updateFullscreenButton();
})();
