import { locale } from "../../../i18n";
import { serverAccessText } from "../../serverAccess";

export default locale("zh-TW", serverAccessText, {
  githubId: (id) => `GitHub ID ${id}`,
  noLogin: "無法取得GitHub使用者名稱",
  localPerson: "通行金鑰使用者",
  organisationPerson: "組織帳號",
  uncertain: "狀態不明",
  pending: {
    remove: "正在移除 · 等待伺服器",
    restore: "正在還原 · 等待伺服器",
    add: "正在新增 · 等待伺服器",
    grant: "正在設為管理員 · 等待伺服器",
    revoke: "正在移除管理員角色 · 等待伺服器",
    forget: "正在確認 · 等待伺服器",
    "remove-person": "正在移除使用者 · 等待伺服器",
    "cancel-removal": "正在取消移除 · 等待伺服器",
  },
  removing: "移除尚未完成",
  noAccess: "沒有存取權",
  removed: "已移除存取權",
  adminFromFirst: "第一次登入後成為管理員",
  notSignedIn: "尚未登入",
  admin: "管理員",
  user: "使用者",
  allowedOn: (day) => `${day}獲得允許`,
  lastSeen: (day) => `上次使用：${day}`,
  adminFromServer: "由伺服器設定指定的管理員",
  namedOn: (day) => `已於${day}指定為管理員，第一次登入後生效`,
  adminSince: (day) => `自${day}起擔任管理員`,
  you: "你",
  removedOn: (day) => `已於${day}移除`,
  left: {
    no_access: "沒有存取權",
    check_failed: "未檢查",
    unknown: "沒有回應",
  },
  aiKey: {
    seeded: "已提供AI金鑰",
    already_present: "使用自己的AI金鑰",
    failed: "提供AI金鑰失敗",
    unknown: "AI金鑰：沒有回應",
  },
  defaults: (done, total, preselected) =>
    `${done}/${total}個預設儲存庫${preselected ? "已提供選擇" : ""}`,
  missingRepos: (n) => `缺少${n}個預設儲存庫`,
  dName: "姓名",
  dGithub: "GitHub",
  dUnix: "Unix帳號",
  dRole: "角色",
  dAccess: "存取權",
  dLastSeen: "上次使用",
  dOnboarding: "初始設定",
  dAiKey: "AI金鑰",
  dHome: "家目錄",
  refresh: "重新整理",
  fromServer: "來自伺服器設定",
  restore: "還原存取權",
  restoreNamed: (who) => `還原${who}的存取權`,
  removeNamed: (who) => `移除${who}…`,
  removeEllipsis: "移除…",
  removeAccess: "移除存取權",
  removeAllowed: "從允許名單中移除",
  actionsNamed: (who) => `對${who}的操作`,
  selfNote: "這是你自己的帳號。你無法在這裡變更自己的存取權和角色。",
  operatorNote: "存取權來自伺服器設定，無法在這裡移除。",
  revokeNamed: (who) => `移除${who}的管理員角色`,
  revoke: "移除管理員角色",
  grantNamed: (who) => `將${who}設為管理員`,
  grant: "設為管理員",
  shapeHint: "只能使用英文字母、數字和不連續的連字號，最多39個字元。",
  githubUnreachable: "無法檢查這個GitHub帳號。",
  batch: {
    checking: "正在檢查…",
    invalid: "不是有效的GitHub使用者名稱。",
    problem: "",
    found: "將允許存取",
    restore: "將還原存取權",
    duplicate: "",
    sending: "正在新增…",
    added: "已新增",
    restored: "已還原",
    refused: "",
    uncertain: "狀態不明：請重新整理清單。",
  },
  previousPending: "上一項變更仍在處理中。",
  alreadyUserUnix: (username) => `已經是使用者（Unix：${username}）。`,
  alreadyUser: "已經是使用者。",
  alreadyAllowed: "已經獲得允許。",
  closedOnServer: "存取權已在伺服器上關閉。",
  maxBatch: (n) => `一次最多${n}個名稱。`,
  sameAccount: (login) => `與@${login}是同一個帳號。`,
  allowTitle: "允許GitHub帳號或團隊",
  placeholder: "GitHub使用者名稱或組織/團隊",
  allowN: (n) => `允許${n}個`,
  allow: "允許",
  check: "檢查",
  separators:
    "多個名稱請用逗號、空格或換行分隔。團隊請寫成「組織/團隊」：只要仍屬於該團隊，成員就可以登入。",
  addTeam: "新增團隊",
  teamFound: (name) =>
    `團隊${name}：目前的成員不必逐一允許即可登入。每次登入時都會向GitHub確認成員身分。離開團隊的人下次登入會遭拒；已開啟的登入工作階段會繼續。`,
  teamAlready: "這個團隊已經獲得允許。",
  teamMixed: "請單獨新增團隊，不要和其他名稱一起新增。",
  teamShape:
    "團隊請寫成「組織/團隊」。團隊名稱請照GitHub網址中的寫法：使用小寫，空格改成連字號。",
  teamUncertain: "團隊變更的狀態不明。請重新整理清單。",
  teamLine: (name, members, day) => (
    <>
      團隊{name} · {members}位成員 · {day ? `新增於${day}` : "伺服器設定"}
    </>
  ),
  teamWaiting:
    "還沒有團隊成員登入。第一次有成員登入時，團隊會與其GitHub識別碼綁定。",
  teamUnavailable: (day) =>
    `GitHub在${day}沒有回應成員身分查詢。請確認組織已核准Open Habitat的OAuth應用程式（組織設定 › Third-party access）。`,
  detach: "解除連結…",
  detachNamed: (name) => `解除與團隊${name}的連結`,
  detachQuestion: (name) => `要解除與${name}的連結嗎？`,
  detachEnds:
    "透過這個團隊取得的存取權，會在每位成員下次登入時結束。已開啟的登入工作階段會繼續；若要立即結束，請使用該使用者的「移除… › 只移除存取權」。",
  detachKeeps: "個別允許的使用者會保留存取權。Unix帳號和檔案會保留。",
  detachConfirm: "解除連結",
  detaching: "正在解除連結 · 等待伺服器",
  chipServer: "伺服器設定",
  chipIndividual: "個別允許",
  chipIndividualRemoved: "個別允許 – 已移除",
  chipLeft: (name) => `${name} – 已離開`,
  chipUnconfirmed: (name) => `${name} – 未確認`,
  leftMark: "存取權已結束",
  unconfirmedMark: "成員身分未確認",
  leftOn: (day) => `${day}離開`,
  unconfirmedFact: "最近一次登入時GitHub沒有回應，因此登入遭拒。",
  leaverTitle: (who, teams) => `${who}已離開團隊${teams}`,
  leaverDetail: (day) =>
    `對方在${day}登入時遭拒。已開啟的登入工作階段會繼續，直到自行結束或你移除存取權。Unix帳號和檔案仍留在伺服器上。`,
  allowAsPerson: "個別允許",
  dismiss: "知道了",
  checkingGithub: "正在向GitHub確認…",
  sameUnix: "會回到同一個Unix帳號。",
  removeAccessQuestion: (who) => `要移除${who}的存取權嗎？`,
  removeQuestion: (who) => `要移除${who}嗎？`,
  removeAllowedQuestion: (who) => `要將${who}從允許名單中移除嗎？`,
  removeWhat: "要移除什麼",
  onlyAccess: "只移除存取權",
  onlyAccessDetail: (username) =>
    username
      ? `對方無法再登入，已開啟的登入工作階段會結束。Unix帳號${username}會鎖定，檔案會保留，存取權可以還原。`
      : "對方無法再登入，已開啟的登入工作階段會結束。Unix帳號和檔案會保留，存取權可以還原。",
  wholePerson: "移除整個使用者",
  wholePersonDetail: (size) =>
    size
      ? `存取權、已連接的服務和分享的連結會立即終止，家目錄（${size}）會永久刪除。`
      : "存取權、已連接的服務和分享的連結會立即終止，家目錄會永久刪除。",
  notYetSignedIn:
    "對方將無法登入。對方還沒有登入過，因此這台伺服器上沒有對方的帳號或檔案。",
  cannotSignIn: "對方無法再登入。",
  sessionsEnd: "已開啟的登入工作階段和從瀏覽器開始的對話都會結束。",
  unixStays: (username) => (
    <>
      Unix帳號{username}
      仍可使用（SSH、排程工作和對方自己的服務會繼續執行），檔案會保留。
    </>
  ),
  unixLocked: (username) => (
    <>
      Unix帳號{username}
      會鎖定：SSH登入會遭拒，對方自己的服務、排程工作和背景工作都會結束。檔案會保留；還原存取權後，帳號就會解除鎖定。
    </>
  ),
  keepAccount: "讓Unix帳號保持可用",
  keepAccountHint:
    "瀏覽器的存取權仍會結束，但SSH和背景工作會繼續。只有在對方仍需要這個帳號時才選擇。",
  cancel: "取消",
  grantQuestion: (who) => `要將${who}設為管理員嗎？`,
  grantEffect: "可以管理伺服器設定、存取權和其他管理員。",
  grantWaiting: (id) =>
    `角色會在GitHub帳號${id}第一次登入時生效。角色屬於帳號，不是使用者名稱：即使使用者名稱變更，角色也不會轉移。`,
  addDisabled: "伺服器設定已關閉從瀏覽器新增使用者的功能。",
  open: "存取不受限制：任何GitHub使用者都可以登入。",
  people: "使用者",
  show: "顯示",
  all: "全部",
  joined: (n) => `已加入${n}`,
  allowed: (n) => `尚未登入${n}`,
  withdrawn: (n) => `已移除${n}`,
  aiGiven: (day) => `${day}提供AI金鑰`,
  earlierKey: "（舊金鑰）",
  unixRemains: (username) => <>Unix帳號{username}會留在伺服器上。</>,
  nobody: "沒有使用者。",
  sessionEnded: "登入工作階段已結束。請重新登入。",
  listFailed: "無法載入使用者清單。",
  reload: "重新載入",
  loading: "正在載入使用者…",
  refreshFailed: "無法重新整理清單。",
  listIncomplete: "清單中缺少部分使用者。",
  refusals: {
    reauthentication_required: "沒有變更，因為登入未經確認。",
    github_user_not_found: "找不到這個GitHub使用者。",
    github_not_user: "這個帳號不是個人的GitHub帳號。",
    runtime_admission_disabled: "從瀏覽器新增使用者的功能已關閉。",
    runtime_admission_full: "允許名單已滿。",
    admission_open: "所有人都可以存取。",
    operator_owned: "這項來自伺服器設定。",
    not_admitted: "對方沒有存取權，因此無法設為管理員。",
    binding_drift: "伺服器無法確認使用者帳號。請在命令列中檢查。",
    admin_required: "只有管理員可以變更存取權。",
    github_org_not_found: "找不到這個GitHub組織。",
    github_lookup_unavailable: "無法連線到GitHub。",
    invalid_team: "團隊請寫成「組織/團隊」，並照GitHub網址使用小寫。",
    removal_pending: "已排定移除這位使用者。請先取消移除。",
    removal_started: "移除作業已開始刪除資料，無法再取消。",
    self_removal: "你無法移除自己。",
    login_mismatch: "輸入的使用者名稱不是對方的GitHub使用者名稱。",
  },
  scheduledMark: (day) => `將於${day}移除`,
  runningMark: "正在移除…",
  scheduledNote: "存取權已關閉，服務已中斷連線。家目錄目前仍保留。",
  cancelRemoval: "取消移除",
  cancelRemovalNamed: (who) => `取消移除${who}`,
  retryHourly: "伺服器每小時會重試一次。",
  removalReasons: {
    close_failed: "無法停止對方的所有處理程序，或無法關閉帳號。",
    admitted:
      "伺服器設定又允許了這位使用者。移除會等到伺服器維運人員從設定中移除對方後才繼續。",
    home_unsafe: "無法安全刪除家目錄，需要伺服器維運人員檢查。",
    files_remain: "無法確認空間已釋出：仍有檔案屬於對方的Unix ID。",
    step_failed: "移除過程中有一個步驟失敗。",
  },
  servicesFact: (revoked, local, failed) =>
    `服務：${revoked}個已在服務端撤銷，${local}個只從Habitat刪除${failed ? `，${failed}個失敗` : ""}`,
  servicesNotReached: "無法中斷服務的連接；相關憑證會隨家目錄一起刪除。",
  personQuestion: (who) => `要移除使用者${who}嗎？`,
  accessNow: "存取權會立即結束，對方會從所有裝置登出。",
  accessGone: "存取權先前已移除。對方會從所有裝置登出。",
  servicesNow:
    "已連接的服務會立即中斷連線。如果你取消移除，對方需要重新連接這些服務。",
  linksNow: "對方分享的連結會立即失效。",
  homeOn: (day, size) =>
    size
      ? `家目錄（${size}）將於${day}永久刪除。之後無法救回任何內容。`
      : `家目錄將於${day}永久刪除。之後無法救回任何內容。`,
  homeNow: (size) =>
    size
      ? `家目錄（${size}）會立即永久刪除。無法救回任何內容。`
      : "家目錄會立即永久刪除。無法救回任何內容。",
  tellThem:
    "Habitat不會通知對方。如果對方需要自己的資料，請取消移除並還原存取權，讓對方自行取回。",
  when: "時間",
  whenGrace: (day) => `14天後，也就是${day} – 在那之前都可以取消`,
  whenNow: "立即 – 現在就需要空間",
  typeLogin: (login) => `輸入${login}以確認`,
  confirmOn: (day) => `於${day}移除`,
  confirmNow: "立即移除",
  refused: "伺服器沒有變更任何內容。",
});
