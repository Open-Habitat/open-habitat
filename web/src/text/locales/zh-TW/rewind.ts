import { locale } from "../../../i18n";
import { rewindText } from "../../rewind";

const counted = (own: number, replies: number) =>
  `你的${own}則訊息和${replies}則回覆`;

export default locale("zh-TW", rewindText, {
  menuLabel: "訊息操作",
  menuItem: "回到這裡…",
  menuItemDesc: "對話、檔案或兩者",
  sheetLabel: "回到這裡",
  title: (time) =>
    time ? `回到你在${time}傳送的訊息之前` : "回到你的這則訊息之前",
  close: "關閉",
  conversation: "對話",
  files: "檔案",
  counted: (own, rep) => (own + rep ? counted(own, rep) : "沒有訊息"),
  aside: (own, rep) =>
    own + rep ? `${counted(own, rep)}會另外保留` : "沒有需要另外保留的內容",
  continues: "照常繼續",
  restoring: (n) => `會還原${n}個檔案`,
  staying: (n) => `${n}個檔案維持不變`,
  noChanges: "代理在這之後沒有變更檔案",
  noCopies: "這則訊息沒有檔案副本",
  reading: "正在讀取…",
  readFailed: "無法讀取詳細資料；對話仍然可以回到這裡。",
  commandsStay: "只由指令變更的檔案會維持不變。",
  restoreWarning:
    "這些檔案之後的所有變更都會被取代，包括你自己的變更。系統會先儲存目前的內容，讓你可以復原這次還原。",
  showFiles: "顯示檔案",
  hideFiles: "隱藏檔案",
  created: "新檔案",
  deleted: "已刪除",
  more: (n) => `以及另外${n}個`,
  stays: "維持不變",
  committedTag: "已提交",
  committed: (names, more) =>
    `已提交：${names.join("、")}${more ? `，以及另外${more}個` : ""}。還原檔案不會撤回提交，因此還原後，這些檔案會顯示為未提交的變更。`,
  unreadable: (n) => `無法讀取${n}個檔案`,
  busy: "代理正在工作；會先停止代理。",
  cancel: "取消",
  chooseOne: "請至少選擇一項",
  goFiles: "還原檔案",
  goBoth: "回到這裡並還原檔案",
  goConversation: "回到這裡",
  stopAndReturn: "停止並回到這裡",
  stopAndRestore: "停止並還原檔案",
  earlier: "先前的對話分支",
  restoredNote: (n) => ` · 已還原${n}個檔案`,
  show: "顯示",
  hide: "隱藏",
  agentDoesNotSee: "代理看不到這個對話分支。",
  filesReturn: "其中的檔案變更已復原；如果你從這個分支繼續，變更就會回來。",
  canContinue: "你可以從這裡繼續。",
  branchLoading: "正在讀取對話分支…",
  branchFailed: "無法讀取對話分支。",
  branchEmpty: "這個對話分支沒有訊息。",
  branchPartial: "目前顯示這個對話分支最新的部分。",
  continueThis: "從這個分支繼續",
  alsoFiles: "同時還原其中的檔案",
  alsoFilesHint: "檔案會回到還原之前儲存的狀態",
  filesRestored: (n, time) =>
    time
      ? `已將${n}個檔案還原到你在${time}傳送訊息之前的狀態。`
      : `已還原${n}個檔案。`,
  conversationContinues: "對話照常繼續；已告知代理檔案還原一事。",
  undo: "復原這次還原",
  undone: "已復原檔案還原：檔案已回到還原之前的內容。已告知代理。",
  fileErrors: (n) => `無法還原${n}個檔案。`,
  failed: {
    turn_running: "代理已開始工作。請重新選擇。",
    queued: "代理有排隊中的訊息。請等代理收下這些訊息，或先取消。",
    busy: "上一次「回到這裡」還在處理中。",
    no_checkpoint: "這則訊息沒有檔案副本。",
    not_switchable: "無法回到這個對話分支。",
    already_undone: "這次還原已經復原。",
    cancelled: "回到先前位置的操作已中斷；沒有變更任何內容。",
    not_found: "這個對話中已沒有那個位置。",
    unavailable: "目前無法回到先前的位置。",
    uncertain: "無法確認是否已回到先前的位置。請先查看對話，再決定是否重試。",
    login: "請重新登入，然後再試。",
    start: "無法啟動代理，因此無法回到先前的位置。",
  },
});
