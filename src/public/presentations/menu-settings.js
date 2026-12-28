'use strict';

(() => {
  const notesCheckbox = document.getElementById('show-notes');
  const scriptCheckbox = document.getElementById('show-instructor-script');
  const chapterLinks = document.querySelectorAll('.links a');
  const initialSettings = readPresentationSettings();
  notesCheckbox.checked = initialSettings.notesVisible;
  scriptCheckbox.checked = initialSettings.scriptVisible;

  // 選択中の講師用情報の初期表示設定をURL用の文字列にする。
  function currentSettingsQuery() {
    return presentationSettingsQuery({
      notesVisible: notesCheckbox.checked,
      scriptVisible: scriptCheckbox.checked
    });
  }

  // 各章へのリンクに現在の初期表示設定を反映する。
  function updateChapterLinks() {
    const search = currentSettingsQuery();
    for (const link of chapterLinks) {
      // 相対パスのまま維持し、配備先のパスに依存しない。
      link.setAttribute('href', link.getAttribute('href').split('?')[0] + '?' + search);
    }
  }

  // メニューの初期表示設定と章へのリンクを更新する。
  function changeInitialSettings() {
    const menuUrl = new URL(window.location.href);
    menuUrl.search = currentSettingsQuery();
    window.history.replaceState(null, '', menuUrl);
    updateChapterLinks();
  }

  notesCheckbox.addEventListener('change', changeInitialSettings);
  scriptCheckbox.addEventListener('change', changeInitialSettings);
  updateChapterLinks();
})();
