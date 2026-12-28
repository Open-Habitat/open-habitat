import type { ReactNode } from "react";
import { locale } from "../../../i18n";
import { agentShowText } from "../../agentShow";

export default locale("ja", agentShowText, {
  show: "表示",
  unavailable: "今の画面にはこの項目が表示されていません。",
  guide: "手順を表示",
  stop: "案内を終了",
  showStep: "この操作を表示",
  sent: "ファイルを添付したメッセージを送信しました。",
  stopped: "案内を終了しました。返答から再開できます。",
  attachUnavailable: "現在、この会話ではファイルを添付できません。",
  picking: "端末からファイルを選ぶか、キャンセルして戻ります。",
  uploading: "ファイルの添付が完了するまでお待ちください。",
  uploadFailed:
    "ファイルを添付できませんでした。添付欄の通知で理由を確認してください。",
  sending: "メッセージが送信されたことを確認しています。",
  sendFailed: "メッセージは送信されませんでした。",
  sendUncertain:
    "送信を確認できませんでした。再送する前に送信状況を確認してください。",
  showStepHint: "この操作は現在画面に表示されていません。",
  escape: "Escキーで案内を終了できます。",
  count: (step, total) => `手順 ${step}（全${total}段階）`,
  announcement: (count, name, instruction, exitHint) =>
    `${count}：${name}。${instruction}${exitHint}`,
  steps: {
    attach: {
      name: "ファイルを添付",
      instruction:
        "ファイル選択画面を開き、端末からファイルを選びます。会話にファイルをドロップすることもできます。",
    },
    write: {
      name: "質問を書く",
      instruction: "ファイルについて聞きたいことを入力します。",
    },
    send: {
      name: "メッセージを送信",
      instruction:
        "矢印を押すかEnterキーを押すと、質問とファイルがエージェントに送信されます。",
    },
  },
  targets: {
    "send-attachment": "質問とファイルを送信",
    "server-browser": "ブラウザ",
    "server-browser-button": "ブラウザボタン",
    "attach-file": "ファイルを添付",
    "model-picker": "モデルの選択",
  },
  placed: (name: ReactNode, where: string): ReactNode => (
    <>
      <b>{name}</b>
      {where}
    </>
  ),
  where: {
    upperLeft: "は左上にあります。",
    upperCenter: "は上中央にあります。",
    upperRight: "は右上にあります。",
    middleLeft: "は左中央にあります。",
    middleCenter: "は中央にあります。",
    middleRight: "は右中央にあります。",
    lowerLeft: "は左下にあります。",
    lowerCenter: "は下中央にあります。",
    lowerRight: "は右下にあります。",
    besideField: "はメッセージ欄の横にあります。",
    gone: "は今は表示されていません。",
  },
});
