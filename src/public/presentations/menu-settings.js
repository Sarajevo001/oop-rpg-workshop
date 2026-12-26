'use strict';

(() => {
  const notesCheckbox = document.getElementById('show-notes');
  const scriptCheckbox = document.getElementById('show-instructor-script');
  const chapterLinks = document.querySelectorAll('.links a');
  const initialSettings = readPresentationSettings();
  notesCheckbox.checked = initialSettings.notesVisible;
  scriptCheckbox.checked = initialSettings.scriptVisible;

  function currentSettingsQuery() {
    return presentationSettingsQuery({
      notesVisible: notesCheckbox.checked,
      scriptVisible: scriptCheckbox.checked
    });
  }

  function updateChapterLinks() {
    const search = currentSettingsQuery();
    for (const link of chapterLinks) {
      // 相対パスのまま維持し、配備先のパスに依存しない。
      link.setAttribute('href', link.getAttribute('href').split('?')[0] + '?' + search);
    }
  }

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
