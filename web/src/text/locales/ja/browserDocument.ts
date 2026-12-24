import { locale } from "../../../i18n";
import { browserDocumentText } from "../../browserDocument";

export default locale("ja", browserDocumentText, {
  leaveConflict: (file, agent) =>
    agent
      ? `エージェントが${file}の同じ箇所を変更しました。自分のテキストは、破棄するまでエディターに残ります。`
      : `${file}の同じ箇所が別の場所で変更されました。自分のテキストは、破棄するまでエディターに残ります。`,
  unsupported:
    "このファイルの種類、文字コード、または保護に関するメタデータには対応していません。",
  tooLarge: "ファイルが大きすぎます。上限は1 MiBです。",
  imageTooLarge: "画像が大きすぎます。上限は32 MiBです。",
  unreadable: (file) => `ワークスペースの${file}を開けませんでした。`,
  savedMerged: (agent) =>
    `保存しました。ファイルには、自分の変更と${agent ? "エージェントの変更" : "ディスク上で行われた変更"}の両方が入っています。`,
  savedReplacedAgent: (n, noted) =>
    `保存しました。エージェントの変更${n}件を自分のテキストで置き換えました。${noted ? "会話にその記録があります。" : ""}`,
  savedReplacedDisk: (n) =>
    `保存しました。ディスク上で行われた変更${n}件を自分のテキストで置き換えました。`,
  noSaveReply:
    "保存の応答がありませんでした。テキストはディスクに保存されていません。エディターには残っています。",
  saveUnknown:
    "保存できたかどうか確認できません。テキストは残っています。このウィンドウに戻ると、ファイルをもう一度確認します。",
  invalidText: "保存できない文字が含まれています。",
  saveFailed: "保存できませんでした。テキストは残っています。",
  keptChanging:
    "保存中に、ディスク上のファイルが何度も変更されました。テキストは残っています。少し待ってから、もう一度お試しください。",
});
