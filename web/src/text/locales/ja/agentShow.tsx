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
  share: {
    findOutput: "会話で成果物を探すか、成果物の一覧から開いてください。",
    openOutput: (title) => `「${title}」の共有メニューを開きます。`,
    publicNote: "リンクを知っている人は誰でもこの成果物を閲覧できます。",
    publicChoice:
      "公開共有を選ぶと、リンクを知っている人は誰でもこの成果物を閲覧できます。",
    effect: (names, title) =>
      `${names} は「共有」を押した後、「${title}」を閲覧できます。`,
    saveEffect: (names, title) =>
      `${names} は「保存」を押した後、「${title}」を閲覧できます。`,
    laterVersions: "新しい版も閲覧できます。",
    done: (names, title) =>
      title
        ? `${names} は「${title}」を閲覧できるようになりました。`
        : `${names} はこの成果物を閲覧できるようになりました。`,
    already: (names, title) =>
      title
        ? `${names} はすでに「${title}」を閲覧できます。`
        : `${names} はすでにこの成果物を閲覧できます。`,
    waiting: "共有の確認を待っています。",
    steps: {
      open: {
        name: "共有メニューを開く",
        instruction: "成果物の共有メニューを開きます。",
      },
      named: {
        name: "選んだユーザー",
        instruction: "「選んだユーザー」を開くと名前が表示されます。",
      },
      choose: {
        name: "ユーザーを選ぶ",
        instruction: "成果物を見せたいユーザーを探して選びます。",
      },
      save: {
        name: "共有を確定する",
        instruction: "共有する前に名前を確認してください。",
      },
    },
    reasons: {
      owner: "この成果物を共有できるのは所有者だけです。",
      rule: "このサーバーでは成果物を特定のユーザーと共有できません。",
      nobody: "このサーバーに共有できる他のユーザーがいません。",
      person:
        "選んだユーザーとは共有できなくなりました。メニューを開き直し、名前を確認してください。",
      conflict:
        "メニューを開いている間に共有設定が変わりました。開き直して名前を確認してください。",
      output: "この成果物またはこの版は共有できません。",
      service: "現在、共有を利用できません。",
      limit: "共有できる成果物または相手の数が上限に達しました。",
      followed:
        "別の共有がすでにこの成果物の更新に追従しています。以前の版の共有設定を確認してください。",
      unconfirmed:
        "共有を確認できませんでした。もう一度試す前に、誰が閲覧できるか確認してください。",
    },
  },
  targets: {
    "share-output": "成果物を選んだユーザーと共有する",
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
