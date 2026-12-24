import { locale } from "../../../i18n";
import { piCredentialsText } from "../../piCredentials";

export default locale("ja", piCredentialsText, {
  startsWith: (prefix) => `${prefix}で始まります`,
  geminiKeyHint: "AQ.またはAIzaで始まります",
  readFailed: "認証情報を確認できませんでした。",
  uncertain:
    "変更の結果を確認できませんでした。やり直す前に認証情報を確認してください。",
  stored: (name, masked) =>
    masked ? `${name}のキーを保存済み · ${masked}` : `${name}のキーを保存済み`,
  apiKey: (name, replacing) =>
    replacing ? `${name}の新しいAPIキー` : `${name}のAPIキー`,
  save: "保存",
  notThisKey: (name, hint) =>
    hint
      ? `${name}のキーではないようです（${hint}）。`
      : `${name}のキーではないようです。`,
  ownOnly: (name) =>
    `キーは自分のユーザーだけに保存され、再び表示されることはありません。利用料金は${name}が請求します。`,
  checkCredentials: "認証情報を確認",
  savedKey: "保存済みのキー",
  apiKeys: "APIキー",
  fromAdmin: "管理者から付与",
  refusedAll: (name) =>
    `前回試したとき、${name}はこのキーのモデルをすべて拒否しました。キーが取り消されたか、入力が間違っているか、割り当てを使い切った可能性があります。`,
  givenCurrent: (day) =>
    `管理者が${day}にキーを付与しました。利用料金はサーバーのアカウントに請求されます。`,
  givenEarlier: (day) =>
    `管理者が${day}にキーを付与しました。その後サーバーのキーが変更されたため、このコピーは使えなくなる可能性があります。`,
  notAnswering: "応答なし",
  changeToOwn: "自分のキーに変更…",
  change: "変更…",
  remove: "削除…",
  opens: "使えるモデル：",
  replaceTitle: (name) => `${name}のAPIキーを変更`,
  ownReplacesAdmin:
    "管理者が付与したコピーを、自分のキーに置き換えます。その後の利用料金はあなたに請求されます。キーは一度だけ送信され、再び表示されることはありません。",
  newReplaces: (key) =>
    `${key ? `現在のキー（${key}）` : "保存済みのキー"}を新しいキーに置き換えます。キーは一度だけ送信され、再び表示されることはありません。`,
  firstKey:
    "キーは一度だけ送信され、再び表示されることはありません。サービスの最初のキーを追加すると、そのモデルが新しい会話の既定になります。開いている会話は変わりません。",
  firstInteractiveKey:
    "キーは一度だけ送信され、再び表示されることはありません。モデルはモデルの選択メニューで選べます。既定のモデルは自動では変わりません。",
  cancel: "キャンセル",
  saveKey: "キーを保存",
  removeQuestion: "APIキーを削除しますか？",
  removeEffect: (name, isDefault) =>
    `このサーバーにあるPiの認証情報からだけ、キーを削除します。${name}側でキーが取り消されることはありません。このキーを使う会話は、新しいキーを追加するまで続けられません。サブスクリプションのサインインは残ります。${isDefault ? "新しい会話の既定のモデルがこのキーを使っているため、削除後に別の既定のモデルを選んでください。" : ""}`,
  removeKey: "キーを削除",
  modelsLine: (n, names) => `モデル${n}個：${names}。`,
});
