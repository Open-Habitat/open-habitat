import { locale } from "../../../i18n";
import { clonePageText } from "../../clonePage";

export default locale("zh-TW", clonePageText, {
  private: "私人",
  archived: "已封存",
  empty: "空的",
  sizeUnknown: "大小不明",
  large: "大型",
  hiddenByTime: (n) => `${n}個在所選期間內沒有更新`,
  searchLabel: "搜尋儲存庫",
  searchPlaceholder: "依名稱搜尋，或輸入擁有者/儲存庫",
  updated: "更新時間",
  loading: "正在從GitHub取得儲存庫…",
  listFailed:
    "無法從GitHub取得儲存庫清單。你仍然可以用「擁有者/儲存庫」的格式輸入名稱。",
  lookupLabel: "GitHub查詢",
  fromGitHub: "來自GitHub",
  selected: "✓ 已選取",
  unchecked: "未檢查",
  searching: "正在搜尋GitHub…",
  notFound: "這個儲存庫不存在，或你沒有存取權。",
  lookupFailed: "無法從GitHub讀取這個儲存庫。",
  results: "搜尋結果",
  noHits: (query, hidden) => (
    <>
      {hidden ? "所選期間內" : ""}沒有符合{query}的結果。
      {hidden ? `另有${hidden}個較舊的結果已隱藏。` : ""}
      輸入「擁有者/儲存庫」，即可在GitHub上查詢。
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
  showLess: "顯示較少",
  showAll: (n) => `顯示全部${n}個`,
  truncated:
    "清單最多顯示一千個儲存庫。若要使用其他儲存庫，請以「擁有者/儲存庫」的格式輸入名稱。",
  cloning: "複製方式",
  full: "完整歷史記錄",
  fullAbout: (size) => `約${size}。`,
  fullText: "立即將檔案的所有版本存到磁碟。",
  blobless: "輕量複製",
  bloblessText: (filter, log, blame) => (
    <>
      包含所有提交，但只在需要時才從GitHub擷取舊的檔案版本（{filter}
      ）。速度更快、佔用空間更少；{log}和{blame}需要網路連線。
    </>
  ),
  push: {
    yes: "正常",
    no: "無法使用：權杖缺少write_repository",
    unknown: "不明",
    expired: "無法使用：權杖已過期",
  },
  details: "儲存庫詳細資訊",
  choose: "選擇儲存庫，即可在複製前查看詳細資訊。",
  allRepos: "所有儲存庫",
  source: "來源",
  group: "群組",
  visibility: "可見度",
  internal: "內部：所有登入該伺服器的使用者",
  public: "公開",
  state: "狀態",
  archivedIn: (gitlab) => `已封存：在${gitlab ? "GitLab" : "Gitea"}上為唯讀`,
  defaultBranch: "預設分支",
  noBranch: "沒有分支",
  lastActivity: "最近活動",
  lastPush: "上次推送",
  size: "大小",
  unknown: "不明",
  gitlabSizeRole: "GitLab只向Reporter以上的角色提供大小資訊",
  gitlabSize: "GitLab回報的大小",
  giteaSize: "Gitea回報的大小",
  githubSize: "GitHub對壓縮後歷史記錄大小的估計",
  pushLabel: "推送",
  target: "目的地",
  free: "可用空間",
  sharedDisk: "在伺服器的共用磁碟上",
  ofQuota: (size) => `配額共${size}`,
  alreadyWorkspace: (path) => <>這個儲存庫已是工作區{path}。</>,
  openWorkspace: "開啟工作區",
  takenUnknown: (path) => (
    <>
      目錄{path}
      已存在，而且無法從origin判斷它是否就是這個儲存庫（例如使用SSH位址時）。不會複製到該目錄。請從工作區清單開啟，或先將它重新命名或移除。
    </>
  ),
  taken: (path) => (
    <>
      目錄{path}
      已存在，因此無法將這個儲存庫複製到該處。請先重新命名或移除現有的工作區。
    </>
  ),
  jobShown: "這個儲存庫的複製進度顯示在頁面頂端。",
  bigTitle: "大型儲存庫。",
  big: (size, percent) =>
    `完整複製約佔用${size}${percent === undefined ? "" : `，也就是可用空間的${percent}%`}，依連線狀況而定，下載可能需要數十分鐘。`,
  clone: "複製為工作區",
  viaGitLab: "使用此GitLab連線的權杖複製。即使離開此頁面，伺服器仍會繼續複製。",
  viaGitea: "使用此Gitea連線的權杖複製。即使離開此頁面，伺服器仍會繼續複製。",
  viaGitHub: "使用你的GitHub憑證複製。即使離開此頁面，伺服器仍會繼續複製。",
  reasons: {
    native_failure: "Git停止了複製，例如因為伺服器關閉了連線。",
    auth_refused:
      "伺服器不接受Git的登入。權杖可能已過期或被撤銷，也可能是群組要求有效的SSO工作階段：請在瀏覽器中完成該群組的單一登入，再試一次。",
    deadline_exceeded: "未能在45分鐘內完成複製。",
    verification_failed:
      "Git已執行完畢，但無法驗證複製結果（例如儲存庫是空的）。",
    destination_exists: "複製途中，目的地出現了同名的目錄。",
    source_unavailable: "無法從GitHub讀取這個儲存庫。",
    daemon_stopping: "伺服器在複製途中停止。",
    cancelled: "已取消複製。",
  },
  progressOf: (name) => `${name}的複製進度`,
  continuesOnServer: "即使離開此頁面或關閉瀏覽器，伺服器仍會繼續複製。",
  cancelQuestion: (received) =>
    `要取消嗎？${received ? `已接收的${received}會被刪除` : "尚未接收任何資料"}，磁碟上不會留下未完成的內容。`,
  continueClone: "繼續複製",
  cancel: "取消",
  done: (dest) => <>完成。儲存庫已複製到{dest}。</>,
  close: "關閉",
  waitingList: "正在等待工作區清單…",
  cancelled: "已取消複製",
  failed: "複製失敗",
  failureDetail: (reason, directory) =>
    reason ? `${reason}${directory}` : directory,
  kept: (dest) => `目錄${dest}仍留在磁碟上。`,
  removed: "未完成的目錄已移除，磁碟上沒有留下任何內容，再次嘗試時會從頭開始。",
  dismiss: "關閉通知",
  retry: "重試",
  queued: "排隊中。前一個複製完成後就會開始。",
  notStarted: "複製未開始",
  nothingWritten: "沒有寫入任何內容到磁碟。",
  unqueue: "從佇列移除",
  interrupted: "複製已中斷",
  interruptedText: (dest, git, size) => (
    <>
      目錄{dest}中有未完成的{git}（{size}
      ），其中沒有任何提交或檔案，例如因為伺服器在複製途中重新啟動。Git無法接續中斷的複製，因此再次嘗試時會從頭開始。
    </>
  ),
  newAttempt: "再試一次",
  removePartial: (size) => `移除未完成的複製（${size}）`,
  restart: "從頭開始",
  cloneOf: (name) => `複製${name}`,
  modeBlobless: "輕量複製",
  modeFull: "完整歷史記錄",
  modePartial: "未完成",
  railLabel: (items) => `複製：${items}`,
  routeQueued: "排隊中",
  routePresent: "先前已取得",
  routeDone: "已完成",
  routeFailed: "失敗",
  onboardingLabel: "取得儲存庫",
  fetchOf: (name) => `取得儲存庫${name}`,
  problemsTitle: (n) => (n === 1 ? "未能取得儲存庫" : `未能取得${n}個儲存庫`),
  fetchInterrupted:
    "取得作業已中斷，未完成的目錄仍留在磁碟上。你可以稍後在複製頁面繼續或移除。",
  fetchFailed: "未能取得儲存庫。",
  leftNothing: "磁碟上沒有留下任何內容。",
  leftDirectory: "目錄仍留在磁碟上；請稍後到複製頁面查看。",
  othersBackground: "其他儲存庫會在背景取得。完成後會顯示為工作區。",
});
