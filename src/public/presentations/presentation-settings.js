'use strict';

// 初期表示の設定はURLで引き継ぐ。指定がない場合はメモ・台本ともに表示する。
function readPresentationSettings() {
  const search = new URLSearchParams(window.location.search);
  return {
    notesVisible: search.get('notes') !== '0',
    scriptVisible: search.get('instructorScript') !== '0'
  };
}

// 講師用情報の初期表示設定をURLのクエリ文字列にする。
function presentationSettingsQuery(settings) {
  return new URLSearchParams({
    notes: settings.notesVisible ? '1' : '0',
    instructorScript: settings.scriptVisible ? '1' : '0'
  }).toString();
}
