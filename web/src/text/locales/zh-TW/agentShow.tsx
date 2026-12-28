import type { ReactNode } from "react";
import { locale } from "../../../i18n";
import { agentShowText } from "../../agentShow";

export default locale("zh-TW", agentShowText, {
  show: "顯示",
  unavailable: "目前的畫面沒有顯示這個項目。",
  guide: "顯示步驟",
  stop: "結束引導",
  showStep: "顯示這個步驟",
  sent: "訊息和附件已傳送。",
  stopped: "引導已結束。你可以從回覆中繼續。",
  attachUnavailable: "目前無法在這個對話中附加檔案。",
  picking: "從裝置選擇檔案，或取消以返回。",
  uploading: "正在等待檔案附加完成。",
  uploadFailed: "無法附加檔案。請查看附件提示了解原因。",
  sending: "正在等待確認訊息已傳送。",
  sendFailed: "訊息未傳送。",
  sendUncertain: "尚未確認訊息是否傳送。請先查明結果，再決定是否重送。",
  showStepHint: "這個步驟目前不在畫面中。",
  escape: "按 Esc 鍵可結束引導。",
  count: (step, total) => `第 ${step} 步，共 ${total} 步`,
  announcement: (count, name, instruction, exitHint) =>
    `${count}：${name}。${instruction}${exitHint}`,
  steps: {
    attach: {
      name: "附加檔案",
      instruction:
        "開啟檔案選擇器，從裝置選擇檔案。你也可以把檔案拖曳到對話中。",
    },
    write: {
      name: "輸入問題",
      instruction: "輸入你想問的關於這個檔案的問題。",
    },
    send: {
      name: "傳送訊息",
      instruction: "按箭頭或按 Enter 鍵，把問題和檔案傳送給代理程式。",
    },
  },
  share: {
    findOutput: "在對話中找到這項成果，或從成果清單開啟它。",
    openOutput: (title) => `開啟「${title}」的分享選單。`,
    publicNote: "知道連結的任何人都可以查看這項成果。",
    publicChoice: "如果選擇公開分享，知道連結的任何人都可以查看這項成果。",
    effect: (names, title) => `${names}會在你按下「分享」後看到「${title}」。`,
    saveEffect: (names, title) =>
      `${names}會在你按下「儲存」後看到「${title}」。`,
    laterVersions: "新版本也看得到。",
    done: (names, title) =>
      title
        ? `${names}現在可以查看「${title}」。`
        : `${names}現在可以查看這項成果。`,
    already: (names, title) =>
      title ? `${names}已可查看「${title}」。` : `${names}已可查看這項成果。`,
    waiting: "正在等待分享確認。",
    steps: {
      open: { name: "開啟分享選單", instruction: "開啟成果的分享選單。" },
      named: { name: "選定的人", instruction: "開啟「選定的人」查看名單。" },
      choose: {
        name: "選擇人員",
        instruction: "找出並選擇你想讓對方查看成果的人。",
      },
      save: { name: "確認分享", instruction: "分享前請核對姓名。" },
    },
    reasons: {
      owner: "只有成果的擁有者可以分享它。",
      rule: "此伺服器不允許將成果分享給選定的人。",
      nobody: "此伺服器上沒有其他人可供分享這項成果。",
      person: "已無法分享給選定的人。請重新開啟選單並核對姓名。",
      conflict: "選單開啟期間，分享設定發生了變更。請重新開啟選單並核對姓名。",
      output: "無法分享這項成果或版本。",
      service: "目前無法分享。",
      limit: "分享的成果或接收人數已達上限。",
      followed: "已有其他分享在追蹤這項成果的更新。請檢查較早版本的分享設定。",
      unconfirmed: "分享未獲確認。請先查明誰可以查看成果，再試一次。",
    },
  },
  targets: {
    "share-output": "將成果分享給選定的人",
    "send-attachment": "傳送問題和附件",
    "server-browser": "瀏覽器",
    "server-browser-button": "瀏覽器按鈕",
    "attach-file": "附加檔案",
    "model-picker": "模型選擇器",
  },
  placed: (name: ReactNode, where: string): ReactNode => (
    <>
      <b>{name}</b>
      {where}
    </>
  ),
  where: {
    upperLeft: "在左上角。",
    upperCenter: "在上方中央。",
    upperRight: "在右上角。",
    middleLeft: "在左側中央。",
    middleCenter: "在中央。",
    middleRight: "在右側中央。",
    lowerLeft: "在左下角。",
    lowerCenter: "在下方中央。",
    lowerRight: "在右下角。",
    besideField: "在訊息輸入框旁邊。",
    gone: "目前沒有顯示。",
  },
});
