'use strict';

// 講師用情報の表示設定を保存する共通のキー。
const presentationSettingsKey = 'rpg-workshop.presentation-settings';

// 保存済みの表示設定を読み取る。未保存・読み取り不可の場合は非表示にする。
function readPresentationSettings() {
  try {
    const settings = JSON.parse(window.localStorage.getItem(presentationSettingsKey));
    return {
      notesVisible: settings?.notesVisible === true,
      scriptVisible: settings?.scriptVisible === true
    };
  } catch {
    return { notesVisible: false, scriptVisible: false };
  }
}

// 講師用情報の表示設定を次回の表示に引き継ぐ。
function savePresentationSettings(settings) {
  try {
    window.localStorage.setItem(presentationSettingsKey, JSON.stringify(settings));
  } catch {
    // ストレージが利用できない場合も、現在の画面では切り替えられる。
  }
}
