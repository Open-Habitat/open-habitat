import { locale } from "../../../i18n";
import { clonePageText } from "../../clonePage";

export default locale("zh-TW", clonePageText, {
  private: "私有",
  archived: "已封存",
  empty: "空",
  sizeUnknown: "大小未知",
  large: "大型",
  hiddenByTime: (n) => `${n}個在所選時間段內沒有更新`,
  searchLabel: "搜尋程式碼儲存庫",
  searchPlaceholder: "按名稱搜尋，或輸入擁有者/儲存庫名",
  updated: "更新時間",
  loading: "正在從GitHub獲取程式碼儲存庫…",
  listFailed:
    "無法從GitHub獲取程式碼儲存庫列表。你仍可以按「擁有者/儲存庫名」的格式輸入程式碼儲存庫名稱。",
  lookupLabel: "GitHub查詢",
  fromGitHub: "來自GitHub",
  selected: "✓ 已選擇",
  unchecked: "未檢查",
  searching: "正在GitHub中查詢…",
  notFound: "該程式碼儲存庫不存在，或者你沒有存取權限。",
  lookupFailed: "無法從GitHub讀取該程式碼儲存庫。",
  results: "搜尋結果",
  noHits: (query, hidden) => (
    <>
      {hidden ? "在所選時間段內" : ""}沒有與{query}匹配的結果。
      {hidden ? `已隱藏${hidden}個更早的匹配結果。` : ""}
      輸入「擁有者/儲存庫名」，即可在GitHub上查詢。
    </>
  ),
  recent: "最近更新",
  kinds: {
    Omat: "你的",
    Organisaatio: "組織",
    Ryhmä: "群組",
    Aliryhmä: "子群組",
    Yhteistyö: "協作",
  },
  showLess: "收起",
  showAll: (n) => `顯示全部${n}個`,
  truncated:
    "列表最多顯示一千個程式碼儲存庫。對於其他程式碼儲存庫，請按「擁有者/儲存庫名」的格式輸入名稱。",
  cloning: "複製方式",
  full: "完整歷史",
  fullAbout: (size) => `約${size}。`,
  fullText: "立即將檔案的所有版本儲存到磁碟。",
  blobless: "輕量複製",
  bloblessText: (filter, log, blame) => (
    <>
      包含所有提交，但僅在需要時才從GitHub獲取舊的檔案版本（{filter}
      ）。更快、更小；{log}和{blame}需要網路連線。
    </>
  ),
  push: {
    yes: "可用",
    no: "不可用：權杖缺少write_repository權限",
    unknown: "未知",
    expired: "不可用：權杖已過期",
  },
  details: "程式碼儲存庫詳情",
  choose: "選擇一個程式碼儲存庫，在複製前檢視其詳情。",
  allRepos: "所有程式碼儲存庫",
  source: "來源",
  group: "群組",
  visibility: "可見性",
  internal: "內部：所有已登入該伺服器的使用者",
  public: "公開",
  state: "狀態",
  archivedIn: (gitlab) => `已封存：在${gitlab ? "GitLab" : "Gitea"}上為唯讀`,
  defaultBranch: "預設分支",
  noBranch: "沒有分支",
  lastActivity: "最近活動",
  lastPush: "最近推送",
  size: "大小",
  unknown: "未知",
  gitlabSizeRole: "GitLab僅向Reporter或更高角色提供大小資訊",
  gitlabSize: "GitLab報告的大小",
  giteaSize: "Gitea報告的大小",
  githubSize: "GitHub對壓縮後歷史大小的估算",
  pushLabel: "推送",
  target: "目標位置",
  free: "可用空間",
  sharedDisk: "位於伺服器的共享磁碟上",
  ofQuota: (size) => `配額共${size}`,
  alreadyWorkspace: (path) => <>該程式碼儲存庫已是工作區{path}。</>,
  openWorkspace: "開啟工作區",
  takenUnknown: (path) => (
    <>
      目錄{path}
      已存在，並且無法從其origin判斷它是否就是此程式碼儲存庫（例如使用SSH地址時）。不會複製到該目錄。請從工作區列表中開啟它，或者先將其重新命名或移除。
    </>
  ),
  taken: (path) => (
    <>
      目錄{path}
      已存在，因此無法將此程式碼儲存庫複製到該位置。請先重新命名或移除現有工作區。
    </>
  ),
  jobShown: "此程式碼儲存庫的複製進度顯示在頁面頂部。",
  bigTitle: "大型程式碼儲存庫。",
  big: (size, percent) =>
    `完整複製約占用${size}${percent === undefined ? "" : `，即可用空間的${percent}%`}，根據網路連線情況，獲取過程可能需要數十分鐘。`,
  clone: "複製為工作區",
  viaGitLab:
    "使用此GitLab連線的權杖進行複製。即使你離開此頁面，複製也會在伺服器上繼續進行。",
  viaGitea:
    "使用此Gitea連線的權杖進行複製。即使你離開此頁面，複製也會在伺服器上繼續進行。",
  viaGitHub:
    "使用你的GitHub憑證進行複製。即使你離開此頁面，複製也會在伺服器上繼續進行。",
  reasons: {
    native_failure: "Git中止了複製，例如因為伺服器關閉了連線。",
    auth_refused:
      "伺服器未接受Git的登入。權杖可能已過期或被撤銷，或者群組可能要求有效的SSO工作階段：請在瀏覽器中通過該群組的單點登入進行登入，然後重試。",
    deadline_exceeded: "複製未能在45分鐘內完成。",
    verification_failed:
      "Git已完成，但無法驗證複製結果（例如程式碼儲存庫為空）。",
    destination_exists: "複製期間，目標目錄已被建立。",
    source_unavailable: "無法從GitHub讀取該程式碼儲存庫。",
    daemon_stopping: "伺服器在複製過程中停止執行。",
    cancelled: "複製已取消。",
  },
  progressOf: (name) => `${name}的複製進度`,
  continuesOnServer:
    "即使你離開此頁面或關閉瀏覽器，複製也會在伺服器上繼續進行。",
  cancelQuestion: (received) =>
    `要取消嗎？${received ? `已接收的${received}將被刪除` : "尚未接收任何資料"}，磁碟上不會留下未完成的內容。`,
  continueClone: "繼續複製",
  cancel: "取消",
  done: (dest) => <>完成。程式碼儲存庫已複製到{dest}。</>,
  close: "關閉",
  waitingList: "正在等待工作區列表…",
  cancelled: "複製已取消",
  failed: "複製失敗",
  failureDetail: (reason, directory) =>
    reason ? `${reason}${directory}` : directory,
  kept: (dest) => `目錄${dest}仍留在磁碟上。`,
  removed:
    "未完成的目錄已移除，因此磁碟上沒有留下任何內容，重新嘗試時將從頭開始。",
  dismiss: "關閉通知",
  retry: "重試",
  queued: "正在排隊。上一個複製完成後開始。",
  notStarted: "複製未開始",
  nothingWritten: "未向磁碟寫入任何內容。",
  unqueue: "從佇列中移除",
  interrupted: "複製已中斷",
  interruptedText: (dest, git, size) => (
    <>
      目錄{dest}中有未完成的{git}（{size}
      ），其中沒有任何提交或檔案，例如因為伺服器在複製過程中重啟。Git無法繼續已中斷的複製，因此重新嘗試時將從頭開始。
    </>
  ),
  newAttempt: "重新嘗試",
  removePartial: (size) => `移除未完成的複製（${size}）`,
  restart: "從頭開始",
  cloneOf: (name) => `複製${name}`,
  modeBlobless: "輕量複製",
  modeFull: "完整歷史",
  modePartial: "未完成",
  railLabel: (items) => `複製：${items}`,
  routeQueued: "排隊中",
  routePresent: "之前已獲取",
  routeDone: "已完成",
  routeFailed: "失敗",
  onboardingLabel: "獲取程式碼儲存庫",
  fetchOf: (name) => `獲取程式碼儲存庫${name}`,
  problemsTitle: (n) =>
    n === 1 ? "獲取程式碼儲存庫失敗" : `${n}個程式碼儲存庫獲取失敗`,
  fetchInterrupted:
    "獲取已中斷，未完成的目錄仍留在磁碟上。你可以稍後在複製頁面繼續獲取或將其移除。",
  fetchFailed: "獲取未成功。",
  leftNothing: "磁碟上沒有留下任何內容。",
  leftDirectory: "該目錄仍留在磁碟上；請稍後在複製頁面進行檢查。",
  othersBackground:
    "其他程式碼儲存庫正在背景獲取。獲取完成的程式碼儲存庫會顯示為工作區。",
});
