import { locale } from "../../../i18n";
import { microsoftProtectedText } from "../../microsoftProtected";

export default locale("zh-TW", microsoftProtectedText, {
  title: "受保護的Microsoft連線",
  pausedByRule:
    "管理員已在此伺服器上暫停受保護的Microsoft連線。代理無法使用這些連線，也無法新增連線。你的連線和選擇都會保留，你可以中斷連線。",
  intro:
    "代理看不到你的登入資訊。你可以決定代理能在你的Microsoft帳號中做什麼。",
  loading: "正在讀取連線…",
  connect: "連接Microsoft 365",
  connectAnother: "連接其他組織",
  signInAgain: "重新登入",
  disconnect: "中斷連線",
  refresh: "檢查",
  retry: "重試",
  choose: "選擇代理可以做什麼",
  cancel: "取消",
  close: "關閉",
  done: "完成",
  save: "儲存這個選擇",
  unknownAccount: "不明帳號",

  statusFailed: "未能讀取連線狀態。",
  unchanged: (time) => `檢查時間：${time}。沒有變更。`,
  noApplication: "管理員還沒有在此伺服器上核准任何組織。",
  connected: "連線已就緒。代理目前還不能執行任何操作。",
  signIn: {
    declined: "登入已在Microsoft頁面上取消。",
    expired: "登入沒有完成，或已逾時。",
    site_limit: "本站的 Microsoft 365 存取上限阻止了登入。",
    application: "Microsoft不接受此伺服器的應用程式。請管理員檢查該應用程式。",
    account_mismatch: "Microsoft傳回了另一個帳號的資訊，因此沒有建立連線。",
    unavailable: "連線中斷，未能完成登入。",
    failed: "登入失敗。",
  },
  problem: {
    sign_in: "你需要重新登入，代理才能存取Microsoft。你的選擇會保留。",
    withdrawn: "管理員已停用這個組織，因此代理無法使用此連線。",
    application:
      "管理員已更換這個組織的應用程式。請重新登入，然後選擇代理可以做什麼。",
    unsaved: "未能儲存你上次的選擇。在你重新選擇之前，代理無法使用此連線。",
    unreadable:
      "無法讀取此連線的資訊，因此代理無法使用。請中斷連線，然後重新連接。",
  },

  services: "連線狀態",
  service: { files: "檔案", mail: "郵件", calendar: "行事曆" },
  switch: {
    files_read: {
      name: "檔案名稱",
      detail: "尋找SharePoint網站，並查看文件庫中檔案和資料夾的名稱。",
    },
    files_content: {
      name: "檔案內容",
      detail: "搜尋檔案內容，並將檔案下載到此伺服器。",
    },
    mail_read: {
      name: "讀取郵件",
      detail: "讀取和搜尋郵件，並下載郵件附件。",
    },
    mail_drafts: {
      name: "草稿",
      detail: "撰寫草稿，並修改它自己撰寫的草稿。",
    },
    calendar_read: {
      name: "讀取行事曆",
      detail:
        "查看你自己的行事曆活動（包括私人活動），以及你的空閒和忙碌時間。",
    },
  },
  newBadge: "新",
  serviceState: {
    allowed: "已允許",
    blocked: "已封鎖",
    notGranted: "Microsoft未授予",
    problem: "無法使用",
  },
  agent: "代理",
  agentCount: (on, all) => `代理存取權：已允許${on}項，共${all}項`,

  windowTitle: "代理存取權",
  windowLead:
    "選擇代理可以透過此連線做什麼。變更會立即生效，已在執行的工作也一樣。",
  bundle: {
    read: {
      name: "讀取與搜尋",
      detail: "代理可以查看並帶入對話的內容。",
    },
    change: {
      name: "變更",
      detail: "草稿保留在Outlook的「草稿」資料夾中，由你自己寄出。",
    },
  },
  bundleServices: (bundle) => `${bundle}：服務`,
  allowed: "已允許",
  blocked: "已封鎖",
  partial: (on, all) => `部分允許：${on}項，共${all}項`,
  notGranted: "Microsoft未授予",
  notGrantedReason:
    "你的組織沒有授予標示鎖頭的權限。管理員在Microsoft中新增後，請重新登入。",
  calendarNotGranted:
    "你的組織尚未授予行事曆讀取權限。請 Microsoft 管理員授予這項權限。若之後這裡仍未顯示權限，請重新登入。",
  changedElsewhere: "這個選擇已在其他地方變更。現在顯示的是最新狀態。",
  changeFailed: "未能儲存你的選擇。",

  connectTitle: "連接Microsoft 365",
  connectLead:
    "你會在Microsoft自己的頁面上登入。一開始代理不能執行任何操作，由你選擇要允許什麼。",
  organisation: "組織",
  continue: "繼續前往Microsoft",
  connectFailed: "未能開始登入。",

  disconnectTitle: (address) => `要中斷${address}的連線嗎？`,
  disconnectLead:
    "登入資訊和你的選擇會從此伺服器移除，代理會立即失去存取權。Microsoft中的內容不會刪除。",
  disconnectFailed: "未能中斷連線。請重試。",
});
