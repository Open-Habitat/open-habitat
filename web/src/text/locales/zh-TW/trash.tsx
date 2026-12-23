import { locale } from "../../../i18n";
import { trashText } from "../../trash";

export default locale("zh-TW", trashText, {
  unknownChecks: {
    processes: "無法檢查處理程序。",
    taskfleet: "無法讀取Taskfleet的執行。",
    worktrees: "無法讀取Git的工作樹列表。",
    mounts: "無法讀取掛載點。",
    trash: "無法檢查垃圾桶。",
    workspaces: "無法統計其他工作區的數量。",
  },
  unknownHow: "存在未知情況，為安全起見已阻止刪除。請稍後重新檢查。",
  lastWorkspace: "這是你唯一的工作區，因此無法移入垃圾桶。",
  lastWorkspaceHow: "如果要刪除此工作區，請先新增另一個工作區。",
  thisWorkspace: "此工作區",
  thisWorktree: "此工作樹",
  question: (place) => `代理正在${place}的對話中等待你的回答。`,
  questionHow: "請回答問題，或在對話中停止本回合。",
  processes: (place) => `代理啟動的背景處理程序正在${place}的對話中執行。`,
  processesHow: "請等待其結束，或在對話的處理程序列表中將其停止。",
  piUnknown: (place) => `無法檢查${place}的對話中代理的狀態。`,
  piUnknownHow: "請稍後重新檢查，或停止對話。",
  working: (place) => `代理正在${place}的對話中工作。`,
  workingHow: "請等待本回合結束，或在對話中將其停止。",
  fileOperation: "檔案操作正在進行。",
  fileOperationHow: "請等待操作結束。",
  terminal: "此工作區中有開啟的終端機。",
  terminalHow: "請關閉終端機及其中正在執行的指令，然後重新檢查。",
  editor: "此工作區中有開啟的編輯器。",
  editorHow:
    "請先儲存檔案。停止編輯器會關閉所有工作區中的編輯器。然後重新檢查。",
  processBefore: "處理程序",
  processAfter: "位於工作區的目錄中。",
  processHow: "請關閉該處理程序，或讓它離開此目錄。",
  runBefore: "Taskfleet執行",
  runAfter: "正在使用此程式碼儲存庫。",
  runHow: "請等待執行結束，或將其取消：",
  linkedBefore: "此程式碼儲存庫有連結的工作樹：",
  linkedHow:
    "請先在工作區的「工作樹」列表中或使用以下指令將其移除，否則它將成為孤立的工作樹：",
  lockedBefore: "此程式碼儲存庫有已鎖定的工作樹：",
  lockedHow: "請先解鎖並將其移除：",
  isLinked: "此工作區是另一個程式碼儲存庫的連結工作樹。",
  isLinkedHow: "請使用git worktree remove或建立它的工具將其移除。",
  containsBefore: "目錄中有另一個程式碼儲存庫的工作樹：",
  containsHow: "請先在主複製中使用git worktree remove將其移除。",
  mountBefore: "目錄下有掛載點：",
  mountHow: "請先將其解除安裝。",
  differentFs: "垃圾桶與~/src不在同一磁碟上。",
  differentFsHow: "工作區不會從一個磁碟複製到另一個磁碟。需要修復安裝配置。",
  processUnknownBefore: "無法檢查處理程序",
  processUnknownAfter: "。",
  checkFailed: "無法進行檢查。",
  refusals: {
    workspace_busy: "另一項工作區變更正在進行。請稍後重試。",
    workspace_changed: "工作區在檢查後發生了變化。請重新檢查。",
    workspace_missing: "已找不到此工作區。",
    workspace_uncertain: "無法確認工作區的狀態。未移動任何內容。",
    workspace_not_clean: "工作區已不再是乾淨狀態，因此未刪除。請重新檢查。",
    workspace_exists:
      "原名稱已被占用。請先重新命名或移除占用該名稱的專案；恢復操作不會重新命名任何內容。",
    workspace_partial: "無法確認移動結果。請檢查原位置和垃圾桶。",
    trash_parent_missing:
      "用於恢復的目標資料夾不存在。請先重新增立原資料夾，再恢復。",
    trash_destination_unavailable:
      "無法安全開啟用於恢復的目標資料夾。請檢查路徑和權限。",
    trash_unavailable: "無法使用垃圾桶。未移動任何內容。",
    quota_full:
      "你的儲存空間已滿，無法刪除工作區。未移動或刪除任何內容。請將其移入垃圾桶並在那裡刪除，或先在「設定 › 儲存空間」中清空垃圾桶。",
    storage_full:
      "伺服器磁碟已滿，無法刪除工作區。未移動或刪除任何內容。請將其移入垃圾桶並在那裡刪除，或先在「設定 › 儲存空間」中清空垃圾桶。",
    trash_entry_missing: "此專案已不在垃圾桶中。",
    trash_changed:
      "垃圾桶在此期間發生了變化。未刪除任何內容；請檢視列表並重新確認。",
    identity_lost: "登入工作階段已結束。請重新登入。",
    invalid_reply: "無法確認伺服器的回應。",
    unavailable: "伺服器沒有回應。請稍後重試。",
  },
  gitPartial: "無法完整讀取Git狀態。",
  noRemote: "沒有已獲取的遠端儲存庫：全部Git歷史記錄僅存在於此處。",
  changed: (n) => `${n}個已變更的檔案，未提交`,
  untracked: (n) => `${n}個新檔案，未納入Git`,
  unpushed: (n) => `${n}個提交不在遠端儲存庫中`,
  stash: (n) => `${n}個stash條目`,
  nested: (n) => `${n}個巢狀的程式碼儲存庫，未檢查其遠端儲存庫`,
  chipNoRemote: "沒有遠端儲存庫",
  chipUnpushed: (n) => `${n}個提交僅在此處`,
  chipChanges: (n) => `${n}項變更`,
  chipGitUnknown: "Git狀態未知",
  chipAllRemote: "全部在遠端儲存庫中",
  conversationsKept: (n) => `${n}個對話會保留在代理的歷史記錄中。`,
  today: (time) => `今天${time}`,
  onDay: (day, time) => `${day} ${time}`,

  trashPlace: "設定 › 儲存空間",
  copyCommand: "複製指令",
  copied: "已複製",
  openNamed: (title) => `開啟${title}`,
  openConversation: "開啟對話",
  labelBlocked: (name) => `目前無法刪除工作區${name}`,
  labelPermanent: (name) => `刪除${name}？`,
  labelTrash: (name) => `將${name}移入垃圾桶？`,
  labelDelete: (name) => `刪除${name}`,
  checking: (name) => <>正在檢查工作區{name}是否正在使用…</>,
  checkFailedTitle: (name) => <>無法檢查工作區{name}</>,
  close: "關閉",
  recheck: "重新檢查",
  blockedTitle: (name) => <>目前無法刪除工作區{name}</>,
  inUse: "以下各項正在使用此工作區。未移動任何內容。",
  notBlocking: "對話和Git變更不會阻止刪除。",
  permanentTitle: (name) => <>刪除{name}？</>,
  allRemote: (remote) => (
    <>
      所有內容都已儲存在遠端儲存庫{remote}
      中，因此工作區將被永久刪除。你可以通過複製找回。
    </>
  ),
  noChanges: "沒有變更，也沒有新檔案",
  allCommits: (fetched) =>
    `所有提交都在遠端儲存庫中${fetched ? `（獲取於${fetched}）` : ""}`,
  noStash: "沒有stash條目",
  fetchFirst:
    "刪除之前會再次獲取遠端儲存庫的內容。如果缺少任何內容，工作區會移入垃圾桶。",
  ignoredLost: "以下被Git忽略的檔案將會丟失：",
  andMore: (n) => `，以及另外${n}項`,
  cancel: "取消",
  deletePermanently: "永久刪除",
  notGit: "此目錄不是Git程式碼儲存庫，因此其內容僅存在於此處。",
  trashTitle: (name) => <>將{name}移入垃圾桶？</>,
  restoreFrom: (place, size, more) =>
    `可以在「${place}」中恢復${size ? `（${more ? "超過" : ""}${size}）` : ""}。`,
  onlyHereLead: "會移入垃圾桶而不是直接刪除，因為以下內容僅存在於此處：",
  moveToTrash: "移入垃圾桶",
  usageLabel: (usage, limit, trash) =>
    `已用${usage} / ${limit}${trash !== undefined ? `，垃圾桶占用${trash}` : ""}`,
  usageOther: "其他檔案",
  trash: "垃圾桶",
  empty: "垃圾桶是空的。",
  nameTaken: (path) => `${path}已被占用。請先將其重新命名或移除。`,
  parentMissing: "用於恢復的目標資料夾不存在。請先重新增立原資料夾，再恢復。",
  unknownPlace: "原位置未知，因此只能刪除此專案。",
  restoreUnknown: "暫時無法檢查是否可以恢復。",
  deleted: (when) => `刪除於${when}`,
  size: (size, more) => `${more ? "超過" : ""}${size}`,
  conversations: (n) => `${n}個對話`,
  onlyHereChip: "僅在此處",
  restoreNamed: (name) => `恢復${name}`,
  restore: "恢復",
  purgeNamed: (name) => `永久刪除${name}…`,
  purge: "永久刪除…",
  purgeLabel: (name) => `永久刪除${name}？`,
  purgeTitle: (name) => <>永久刪除{name}？</>,
  cannotUndo: (size) => `此操作無法撤銷。${size ? `將釋放${size}空間。` : ""}`,
  reading: "正在讀取其中的內容…",
  folderRemoved: "資料夾及其內容將從此伺服器上刪除。",
  lostForever: "以下內容僅存在於此處，將會永久丟失：",
  everythingRemote: (remote) => <>所有內容都在遠端儲存庫{remote}中。</>,
  emptyQuestion: "清空垃圾桶？",
  emptyBody: (count, size) =>
    `${count}個專案將被永久刪除${size ? `，並釋放${size}空間` : ""}。此操作無法撤銷。`,
  emptyTrash: "清空垃圾桶",

  usage: "使用情況",
  usageFailed: "無法獲取儲存資訊。",
  usageLoading: "正在獲取儲存資訊…",
  sharedFree: (free, capacity) => (
    <>
      伺服器磁碟可用{free}（共{capacity}）。
    </>
  ),
  sharedNote:
    "此伺服器沒有針對每個使用者的儲存配額。所有人的家目錄都在同一磁碟上，因此任何人的檔案都可能佔滿磁碟。",
  restored: (name, path) => `已恢復${name}：${path}。`,
  restoredOther: (name, path) =>
    `${name}已恢復，但該名稱現在指向其他內容。請檢查${path}。`,
  purged: (name, size) =>
    `已永久刪除${name}。${size ? `已釋放${size}空間。` : ""}`,
  notPurged: (why) => `未刪除：${why}`,
  partlyPurged: (n) => `部分內容未刪除（${n}項）。請重試。`,
  emptied: "垃圾桶已清空。",
  keptPartial: "部分內容未刪除。",
  keptChanged: "它已不再是同一個專案。",
  emptiedSome: (deleted, kept, why) =>
    `已刪除${deleted}項，保留${kept}項。${why}`,
  emptyOpen: "清空垃圾桶…",
  trashIntro: (dir, tool) => (
    <>
      已刪除的資料夾會完整保留在此處，直到你將其永久刪除。這是你家目錄的垃圾桶（
      {dir}），{tool}也能看到其中的內容。
    </>
  ),
  trashReadFailed: "無法讀取垃圾桶。",
  retry: "重試",
  trashReading: "正在讀取垃圾桶…",
  showingFirst: (n) => `目前顯示前${n}項。`,
});
