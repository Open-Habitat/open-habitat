import { locale } from "../../../i18n";
import { askAdminText } from "../../askAdmin";

export default locale("zh-TW", askAdminText, {
  line: (failed) =>
    failed ? "Microsoft要求管理員核准了嗎？" : "Microsoft要求管理員核准嗎？",
  take: "交給代理處理",
  showMessage: "顯示訊息",
  showMessageThem: "顯示給對方的訊息",
  messageTitle: "給管理員的訊息",
  messageIntro:
    "你好，\n\n請核准我們組織使用的Open Habitat Microsoft 365應用程式。可以透過下面的連結核准嗎？",
  messageLevel: (levelName) => `等級是${levelName}。`,
  messageAppId: (clientId) => `應用程式ID是${clientId}。`,
  messageThanks: "謝謝。",
  notSent: "Habitat不會自行傳送這則訊息。",
  afterCopied: "請把訊息傳送給管理員。管理員核准後，請重新連接帳號。",
  adminQuestion: "你就是管理員嗎？",
  adminLink: "開啟核准頁面",
  backToCode: "返回代碼",
  restart: "重新開始",
  close: "關閉",
  done: "完成",
  cancelFailed: "無法取消登入，因此沒有交給代理。請重試。",
  workspaceError:
    "無法開啟新對話，因為無法存取工作區。請重試，或在「工作區」中建立工作區。",
  conversationError: "無法開啟對話。重試前請檢查工作區的對話和代理的登入狀態。",
  sendError: "對話已開啟，但無法確認任務是否已送達。重試前請檢查對話。",
  unavailable: "目前沒有可用的代理。",
  task: (levelName, conversation) =>
    conversation
      ? `請完成我工作帳號的連接。我嘗試了${levelName}等級，但Microsoft要求管理員核准。帳號連接成功後，請告訴對話${conversation}。`
      : `請完成我工作帳號的連接。我嘗試了${levelName}等級，但Microsoft要求管理員核准。`,
});
