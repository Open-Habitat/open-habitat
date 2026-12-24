import { locale } from "../../../i18n";
import { namingText } from "../../naming";

export default locale("ja", namingText, {
  writerElsewhere:
    "ターミナルなどで動いている別のPiが、現在この会話に書き込んでいます。それが終わってからもう一度お試しください。",
  notNow:
    "会話が開始または停止の途中だったか、その間に状態が変わりました。何も変更していません。しばらくしてからもう一度お試しください。",
  nameRefused: (reason) => `名前を変更していません。${reason}`,
  nativeNameFailed: "名前を保存できませんでした。もう一度お試しください。",
  differentSavedName: "保存された名前が、入力した名前と異なります。",
  waitingForName: "名前の確認を待っています",
  checkingName: "名前が保存されたか確認しています",
  nameWarning: (name) => `名前「${name}」を確認できませんでした`,
  nameRejected: "名前の保存",
  savedName: (name) => `保存されている名前：${name}`,
  retryName: "再試行",
  editName: "名前を編集",
  keepCurrentName: "現在の名前を表示",
  undoName: "名前の変更を元に戻す",
  undoToName: (name) => `名前を「${name}」に戻す`,
});
