import { locale } from "../../../i18n";
import { serverAccessText } from "../../serverAccess";

export default locale("zh-TW", serverAccessText, {
  githubId: (id) => `GitHub ID ${id}`,
  noLogin: "無法獲取GitHub使用者名稱",
  localPerson: "通行金鑰使用者",
  organisationPerson: "組織帳號",
  uncertain: "狀態不確定",
  pending: {
    remove: "正在移除 · 等待伺服器",
    restore: "正在恢復 · 等待伺服器",
    add: "正在新增 · 等待伺服器",
    grant: "正在設為管理員 · 等待伺服器",
    revoke: "正在移除管理員角色 · 等待伺服器",
    forget: "正在確認 · 等待伺服器",
    "remove-person": "正在移除使用者 · 等待伺服器",
    "cancel-removal": "正在撤銷移除 · 等待伺服器",
  },
  removing: "移除未完成",
  noAccess: "無存取權限",
  removed: "已移除存取權限",
  adminFromFirst: "首次登入後即為管理員",
  notSignedIn: "尚未登入",
  admin: "管理員",
  user: "使用者",
  allowedOn: (day) => `允許於${day}`,
  lastSeen: (day) => `最近存取：${day}`,
  adminFromServer: "由伺服器設定指定的管理員",
  namedOn: (day) => `已於${day}指定為管理員，首次登入後生效`,
  adminSince: (day) => `自${day}起擔任管理員`,
  you: "你",
  removedOn: (day) => `移除於${day}`,
  left: {
    no_access: "無存取權限",
    check_failed: "未檢查",
    unknown: "沒有回應",
  },
  aiKey: {
    seeded: "已提供AI金鑰",
    already_present: "自己的AI金鑰",
    failed: "未能提供AI金鑰",
    unknown: "AI金鑰：沒有回應",
  },
  defaults: (done, total, preselected) =>
    `${done}/${total}個預設程式碼儲存庫${preselected ? "可供選擇" : ""}`,
  missingRepos: (n) => `缺少${n}個預設程式碼儲存庫`,
  dName: "姓名",
  dGithub: "GitHub",
  dUnix: "Unix帳號",
  dRole: "角色",
  dAccess: "存取權限",
  dLastSeen: "最近存取",
  dOnboarding: "初始設定",
  dAiKey: "AI金鑰",
  dHome: "家目錄",
  refresh: "重新整理",
  fromServer: "來自伺服器設定",
  restore: "恢復存取權限",
  restoreNamed: (who) => `恢復${who}的存取權限`,
  removeNamed: (who) => `移除${who}…`,
  removeEllipsis: "移除…",
  removeAccess: "移除存取權限",
  removeAllowed: "從允許名單中移除",
  actionsNamed: (who) => `對${who}的操作`,
  selfNote: "你自己的帳號。無法在此變更你自己的存取權限或角色。",
  operatorNote: "存取權限來自伺服器設定，無法在此移除。",
  revokeNamed: (who) => `移除${who}的管理員角色`,
  revoke: "移除管理員角色",
  grantNamed: (who) => `將${who}設為管理員`,
  grant: "設為管理員",
  shapeHint: "只能使用字母、數字和不連續的連字元，最多39個字元。",
  githubUnreachable: "無法檢查該GitHub帳號。",
  batch: {
    checking: "正在檢查…",
    invalid: "不是有效的GitHub使用者名稱。",
    problem: "",
    found: "將允許存取",
    restore: "將恢復存取權限",
    duplicate: "",
    sending: "正在新增…",
    added: "已新增",
    restored: "已恢復",
    refused: "",
    uncertain: "狀態不確定：請重新整理列表。",
  },
  previousPending: "上一項變更仍在進行。",
  alreadyUserUnix: (username) => `已是使用者（Unix：${username}）。`,
  alreadyUser: "已是使用者。",
  alreadyAllowed: "已在允許名單中。",
  closedOnServer: "其存取權限已在伺服器上關閉。",
  maxBatch: (n) => `每次最多${n}個名稱。`,
  sameAccount: (login) => `與@${login}是同一帳號。`,
  allowTitle: "允許GitHub帳號或團隊",
  placeholder: "GitHub使用者名稱或組織/團隊",
  allowN: (n) => `允許${n}個`,
  allow: "允許",
  check: "檢查",
  separators:
    "多個名稱可用逗號、空格或換行分隔。團隊的格式為「組織/團隊」：其成員只要仍屬於該團隊，就可以登入。",
  addTeam: "新增團隊",
  teamFound: (name) =>
    `團隊${name}：其有效成員無需逐一獲得允許即可登入。每次登入時都會向GitHub檢查成員身分。成員離開團隊後，下次登入會被拒絕；已開啟的登入工作階段會繼續有效。`,
  teamAlready: "該團隊已是存取權限的來源。",
  teamMixed: "請單獨新增團隊，不要與其他名稱一起新增。",
  teamShape:
    "團隊的格式為「組織/團隊」。團隊名稱請按其GitHub地址中的寫法填寫：使用小寫字母，空格改為連字元。",
  teamUncertain: "團隊變更的狀態不確定。請重新整理列表。",
  teamLine: (name, members, day) => (
    <>
      團隊{name} · {members}名成員 · {day ? `添加於${day}` : "伺服器設定"}
    </>
  ),
  teamWaiting:
    "該團隊還沒有成員登入。首次有成員登入時，團隊會與其GitHub識別符號繫結。",
  teamUnavailable: (day) =>
    `GitHub未回應成員身分查詢（${day}）。請檢查組織是否已核准Open Habitat的OAuth應用（組織設定 › Third-party access）。`,
  detach: "解除關聯…",
  detachNamed: (name) => `解除與團隊${name}的關聯`,
  detachQuestion: (name) => `解除與${name}的關聯？`,
  detachEnds:
    "通過該團隊獲得的存取權限，會在各成員下次登入時終止。已開啟的登入工作階段會繼續有效；如需立即結束，請對相應使用者選擇「移除… › 僅存取權限」。",
  detachKeeps: "單獨獲得允許的使用者會保留存取權限。Unix帳號和檔案會保留。",
  detachConfirm: "解除關聯",
  detaching: "正在解除關聯 · 等待伺服器",
  chipServer: "伺服器設定",
  chipIndividual: "單獨允許",
  chipIndividualRemoved: "單獨允許 – 已移除",
  chipLeft: (name) => `${name} – 已離開`,
  chipUnconfirmed: (name) => `${name} – 未確認`,
  leftMark: "存取權限已終止",
  unconfirmedMark: "成員身分未確認",
  leftOn: (day) => `離開於${day}`,
  unconfirmedFact: "最近一次登入時GitHub沒有回應；登入被拒絕。",
  leaverTitle: (who, teams) => `${who}已離開團隊${teams}`,
  leaverDetail: (day) =>
    `其登入已被拒絕（${day}）。已開啟的登入工作階段會繼續有效，直到工作階段結束或你移除存取權限。Unix帳號和檔案仍保留在伺服器上。`,
  allowAsPerson: "單獨允許",
  dismiss: "知道了",
  checkingGithub: "正在向GitHub檢查…",
  sameUnix: "將恢復使用同一Unix帳號。",
  removeAccessQuestion: (who) => `移除${who}的存取權限？`,
  removeQuestion: (who) => `移除${who}？`,
  removeAllowedQuestion: (who) => `將${who}從允許名單中移除？`,
  removeWhat: "移除內容",
  onlyAccess: "僅存取權限",
  onlyAccessDetail: (username) =>
    username
      ? `此人無法再登入，已開啟的登入工作階段會結束。Unix帳號${username}會被鎖定，檔案會保留，存取權限可以恢復。`
      : "此人無法再登入，已開啟的登入工作階段會結束。Unix帳號和檔案會保留，存取權限可以恢復。",
  wholePerson: "完全移除此人",
  wholePersonDetail: (size) =>
    size
      ? `存取權限、已連線的服務和共享連結會立即終止，家目錄（${size}）將被永久刪除。`
      : "存取權限、已連線的服務和共享連結會立即終止，家目錄將被永久刪除。",
  notYetSignedIn:
    "此人將無法登入。此人尚未登入過，因此此伺服器上沒有其帳號或檔案。",
  cannotSignIn: "此人無法再登入。",
  sessionsEnd: "已開啟的登入工作階段和從瀏覽器啟動的對話都會結束。",
  unixStays: (username) => (
    <>
      Unix帳號{username}
      仍可使用（SSH、排程任務和此人自己的服務會繼續執行），檔案會保留。
    </>
  ),
  unixLocked: (username) => (
    <>
      Unix帳號{username}
      會被鎖定：SSH登入會被拒絕，此人自己的服務、排程任務和背景工作會終止。檔案會保留；恢復存取權限後，帳號會解鎖。
    </>
  ),
  keepAccount: "保持Unix帳號可用",
  keepAccountHint:
    "瀏覽器存取仍會終止，但SSH和背景工作會繼續。僅當此人仍需使用該帳號時才選擇此項。",
  cancel: "取消",
  grantQuestion: (who) => `將${who}設為管理員？`,
  grantEffect: "可以管理伺服器的設定、存取權限和其他管理員。",
  grantWaiting: (id) =>
    `該角色會在GitHub帳號${id}首次登入時生效。角色屬於該帳號，而不是使用者名稱：如果使用者名稱變更，角色不會隨使用者名稱轉移。`,
  addDisabled: "伺服器設定中已關閉通過瀏覽器新增使用者的功能。",
  open: "存取不受限制：任何GitHub使用者都可以登入。",
  people: "使用者",
  show: "顯示",
  all: "全部",
  joined: (n) => `已加入${n}`,
  allowed: (n) => `未登入${n}`,
  withdrawn: (n) => `已移除${n}`,
  aiGiven: (day) => `AI金鑰提供於${day}`,
  earlierKey: "（舊金鑰）",
  unixRemains: (username) => <>Unix帳號{username}會保留在伺服器上。</>,
  nobody: "沒有使用者。",
  sessionEnded: "登入工作階段已結束。請重新登入。",
  listFailed: "無法載入使用者列表。",
  reload: "重新載入",
  loading: "正在載入使用者…",
  refreshFailed: "未能重新整理列表。",
  listIncomplete: "列表中缺少部分使用者。",
  refusals: {
    reauthentication_required: "由於登入未得到確認，未進行變更。",
    github_user_not_found: "找不到該GitHub使用者。",
    github_not_user: "該帳號不是個人GitHub帳號。",
    runtime_admission_disabled: "通過瀏覽器新增使用者的功能已關閉。",
    runtime_admission_full: "允許名單已滿。",
    admission_open: "存取對所有人開放。",
    operator_owned: "此項來自伺服器設定。",
    not_admitted: "此人沒有存取權限，因此無法設為管理員。",
    binding_drift: "伺服器無法確認該使用者帳號。請在指令列中檢查。",
    admin_required: "只有管理員可以變更存取權限。",
    github_org_not_found: "找不到該GitHub組織。",
    github_lookup_unavailable: "無法連線到GitHub。",
    invalid_team:
      "團隊的格式為「組織/團隊」，使用小寫字母，與其GitHub地址中的寫法一致。",
    removal_pending: "已安排移除此人。請先撤銷移除。",
    removal_started: "移除過程已開始刪除資料，無法再撤銷。",
    self_removal: "你不能移除自己。",
    login_mismatch: "輸入的使用者名稱不是此人的GitHub使用者名稱。",
  },
  scheduledMark: (day) => `將於${day}移除`,
  runningMark: "正在移除…",
  scheduledNote: "存取權限已關閉，服務已斷開連線。家目錄目前仍保留。",
  cancelRemoval: "撤銷移除",
  cancelRemovalNamed: (who) => `撤銷移除${who}`,
  retryHourly: "伺服器每小時重試一次。",
  removalReasons: {
    close_failed: "未能停止此人的所有處理程序，或未能關閉其帳號。",
    admitted:
      "伺服器設定再次允許了此人存取。在伺服器運維人員從設定中移除此人之前，移除會一直等待。",
    home_unsafe: "無法安全地刪除家目錄；需要伺服器運維人員檢查。",
    files_remain: "無法確認空間已釋放：仍有檔案屬於此人的Unix ID。",
    step_failed: "移除過程中的某個步驟失敗。",
  },
  servicesFact: (revoked, local, failed) =>
    `服務：${revoked}個已在服務方撤銷，${local}個僅從Habitat中刪除${failed ? `，${failed}個失敗` : ""}`,
  servicesNotReached: "無法斷開服務的連線；其憑證會隨家目錄一起刪除。",
  personQuestion: (who) => `移除使用者${who}？`,
  accessNow: "存取權限會立即終止，此人會在所有位置登出。",
  accessGone: "存取權限此前已移除。此人會在所有位置登出。",
  servicesNow:
    "已連線的服務會立即斷開連線。如果你撤銷移除，此人需要重新連線這些服務。",
  linksNow: "此人共享的連結會立即失效。",
  homeOn: (day, size) =>
    size
      ? `家目錄（${size}）將於${day}永久刪除。此後無法恢復任何內容。`
      : `家目錄將於${day}永久刪除。此後無法恢復任何內容。`,
  homeNow: (size) =>
    size
      ? `家目錄（${size}）會立即永久刪除。無法恢復任何內容。`
      : "家目錄會立即永久刪除。無法恢復任何內容。",
  tellThem:
    "Habitat不會通知此人。如果此人需要自己的資料，請撤銷移除並恢復存取權限，以便其自行取回。",
  when: "時間",
  whenGrace: (day) => `14天后，即${day} – 在此之前可以撤銷`,
  whenNow: "立即 – 現在就需要空間",
  typeLogin: (login) => `輸入${login}以確認`,
  confirmOn: (day) => `於${day}移除`,
  confirmNow: "立即移除",
  refused: "伺服器未進行任何變更。",
});
