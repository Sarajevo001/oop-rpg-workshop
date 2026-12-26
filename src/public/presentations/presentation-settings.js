'use strict';

// 初期表示の設定はURLで引き継ぐ。指定のない直接URLは従来の初期表示。
function readPresentationSettings() {
  const search = new URLSearchParams(window.location.search);
  return {
    notesVisible: search.get('notes') !== '0',
    scriptVisible: search.get('instructorScript') === '1'
  };
}

function presentationSettingsQuery(settings) {
  return new URLSearchParams({
    notes: settings.notesVisible ? '1' : '0',
    instructorScript: settings.scriptVisible ? '1' : '0'
  }).toString();
}
