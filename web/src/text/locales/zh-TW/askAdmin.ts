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
  allows: {
    full: "代理可以讀取和編輯電子郵件、日曆、聯絡人和檔案，讀取Teams訊息，並以你的名義傳送電子郵件或Teams訊息。每次傳送前都會先徵得你的許可；變更日曆仍會寄出邀請，檔案也可以分享。",
    nosend:
      "代理可以讀取和編輯電子郵件、日曆、聯絡人和檔案，讀取Teams訊息並撰寫郵件草稿，但不能傳送電子郵件或Teams訊息。變更日曆仍會寄出邀請，檔案也可以分享。",
    drafts:
      "代理可以讀取電子郵件、Teams訊息、日曆、聯絡人和檔案，整理郵件並撰寫郵件草稿。不會從帳號傳送任何內容：沒有郵件、Teams訊息、日曆邀請或分享連結。",
    read: "代理可以讀取電子郵件、Teams訊息、日曆、聯絡人和檔案，但不能變更或傳送任何內容。",
  },
  unverified:
    "當Microsoft尚未驗證應用程式發佈者的身分時，會顯示「Unverified」。這不代表應用程式是否安全。核准前，請檢查訊息中的應用程式ID是否與連結中的client_id一致，或向網站維運人員確認該應用程式；如果ID或要求的權限與所選等級不符，請停止。核准後，Microsoft的頁面可能會警告網路釣魚並顯示「This is not the right page.」。這是此類重新導向後的正常現象。請關閉該頁面，不要分享其網址。",
  task: (levelName, conversation) =>
    conversation
      ? `請完成我工作帳號的連接。我嘗試了${levelName}等級，但Microsoft要求管理員核准。帳號連接成功後，請告訴對話${conversation}。`
      : `請完成我工作帳號的連接。我嘗試了${levelName}等級，但Microsoft要求管理員核准。`,
});
