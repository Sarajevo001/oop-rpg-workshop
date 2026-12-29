'use strict';

(() => {
  const notesCheckbox = document.getElementById('show-notes');
  const scriptCheckbox = document.getElementById('show-instructor-script');

  // 保存済みの表示設定をメニューに反映する。
  function restoreSettings() {
    const settings = readPresentationSettings();
    notesCheckbox.checked = settings.notesVisible;
    scriptCheckbox.checked = settings.scriptVisible;
  }

  // メニューで選択した講師用情報の表示設定を保存する。
  function changeSettings() {
    savePresentationSettings({
      notesVisible: notesCheckbox.checked,
      scriptVisible: scriptCheckbox.checked
    });
  }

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
  restoreSettings();
})();
