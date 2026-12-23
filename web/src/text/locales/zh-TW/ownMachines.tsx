import { locale } from "../../../i18n";
import { ownMachinesText } from "../../ownMachines";

export default locale("zh-TW", ownMachinesText, {
  steps: ["Tailscale", "電腦", "遠端登入", "金鑰行", "確認"],
  forever: "直到撤銷",
  days: (n) => `${n}天`,
  pill: {
    active: "已連線",
    asleep: "無回應",
    gone: "不在Tailscale中",
    expired: "已過期",
    revoked: "電腦拒絕金鑰",
    changed: "標識已變更",
  },
  copied: "已複製",
  copyFailed: "複製失敗",
  copy: "複製",
  truthEverything: (user, machine, until, mac) => (
    <>
      <b>在這台電腦上，代理擁有你的使用者{user}的全部權限</b>
      ，並且不會在執行每條指令前請求許可。存取權限僅適用於
      {machine ? `電腦${machine}` : "你選擇的電腦"}，
      {until ? `將於${until}到期` : "在你撤銷之前一直有效"}。
      {mac
        ? "完全磁碟存取權限保持關閉，因此macOS仍會保護「桌面」、「文稿」和「郵件」。"
        : ""}
    </>
  ),
  truthRoot: () => (
    <>
      <b>伺服器管理員可以通過同樣的方式存取你的電腦。</b>
      金鑰位於你帳號的家目錄中，伺服器管理員（root）可以讀取它。Habitat無法阻止這一點。
    </>
  ),
  truthCut: (node, until) => (
    <>
      <b>要可靠地切斷存取，請在你的電腦上操作：</b>
      移除金鑰行、關閉遠端登入，或從你的Tailscale網路中移除{node}。
      {until ? `金鑰行也會在${until}自動失效。` : ""}
      僅從Habitat中移除是不夠的，因為代理以同一使用者身分執行，可能已經複製了金鑰。
    </>
  ),
  removeAsUser: "如果你的使用者是普通使用者，請在PowerShell中執行：",
  removeAsAdmin:
    "如果你的使用者是管理員，請在以管理員身分開啟的PowerShell中執行：",
  tsPill: {
    unavailable: "不可用",
    off: "未連線",
    stopped: "已停止",
    login: "等待登入",
    approval: "等待核准",
    starting: "正在啟動",
    on: "已連線",
  },
  nodeIn: (name, tailnet) => `網路${tailnet}中的${name}`,
  tsDesc: "Habitat與你自己的網路的連線",
  tsUnavailable:
    "此伺服器尚未提供Tailscale。它由伺服器管理員啟用；你無需安裝任何東西。",
  tsStopped: "Habitat的Tailscale裝置已在你的帳號中，但沒有執行。",
  start: "啟動",
  tsPending: "正在登入Tailscale，尚未完成。",
  continue: "繼續",
  device: "裝置",
  network: "網路",
  incoming: "傳入連線",
  shieldsUp: "已阻止：你網路中的裝置無法存取此伺服器",
  shieldsDown:
    "已放行！有人繞過Habitat變更了該設定。請斷開Habitat與你網路的連線，然後重新連線。",
  disconnectQuestion: (node) => (
    <>
      <b>斷開Habitat與你網路的連線？</b>
      Habitat會停止其裝置，從此帳號中移除該裝置的金鑰，並從此處移除你的所有電腦。裝置
      {node}
      會保留在Tailscale的裝置列表中，直到你在那裡將其移除。各電腦上的金鑰行也會保留，直到你將其移除或它們過期。
    </>
  ),
  cancel: "取消",
  disconnect: "斷開連線",
  disconnectHabitat: "斷開Habitat與你網路的連線",
  habitatDevice: "Habitat的裝置",
  connectionOpen: "連線已建立",
  expired: (date) => (
    <>
      <b>存取權限已於{date}到期。</b>
      電腦不再接受該金鑰。續期後會提供新的金鑰行，用於替換舊的金鑰行。
    </>
  ),
  revoked: (until) => (
    <>
      <b>電腦拒絕了金鑰</b>，儘管存取權限本應
      {until ? `在${until}之前有效` : "仍然有效"}
      。可能是金鑰行已從電腦上移除，或遠端登入已關閉。如果是你自己操作的，請在此處也移除這台電腦。
    </>
  ),
  changed: () => (
    <>
      <b>電腦的標識與已儲存的不同。</b>
      Habitat不會連線到它。如果你重灌過這台電腦的系統，請在此處將其移除後重新新增。否則，在該地址回應的就不是你的電腦。
    </>
  ),
  machineUnreachable: (name) => `無法連線到${name}。`,
  sshUnreachable: (name) => `${name}線上，但SSH沒有回應。`,
  asleep: "電腦可能處於睡眠狀態，或Tailscale已關閉。你提出要求時，代理會重試。",
  gone: (name) => (
    <>
      <b>{name}已不在你的Tailscale網路中。</b>
      在它重新加入網路之前，代理無法存取它。
    </>
  ),
  accessEnds: "存取權限到期",
  access: "存取權限",
  untilRevoked: "在你撤銷之前一直有效",
  agentOnMachine: "電腦上的代理",
  asUser: (user) => `以使用者${user}的身分執行，擁有${user}的全部權限`,
  hostKey: "電腦標識",
  missingValue: "缺失",
  habitatKey: "Habitat的金鑰",
  inTailscale: "Tailscale狀態",
  present: "線上",
  lastSeen: (ago) => `上次線上：${ago}`,
  offline: "不在網路中",
  forAgent: "供代理使用",
  whatItGives: "此連線授予的權限",
  howToCut: "如何從電腦上切斷存取",
  removeLine: "在電腦的終端機中移除Habitat的金鑰行：",
  orStop: (os, node) =>
    `或者${
      os === "mac"
        ? "關閉「遠端登入」（系統設定 › 通用 › 共享）"
        : os === "windows"
          ? "停止OpenSSH伺服器（在管理員PowerShell中執行：Stop-Service sshd; Set-Service sshd -StartupType Disabled）"
          : "停止SSH伺服器（sudo systemctl disable --now ssh）"
    }，或從Tailscale的管理控制台中移除裝置${node}。`,
  removeQuestion: (name, until) => (
    <>
      <b>移除{name}？</b>
      Habitat會從你的帳號中移除這台電腦的連線設定和標識。
      {until ? `在${until}之前` : "在你移除金鑰行之前"}
      ，你的電腦仍會接受該金鑰行。為防有人已複製金鑰，請同時從電腦上移除金鑰行：
    </>
  ),
  removeMachine: "移除電腦",
  check: "檢查連線",
  reconnect: "重新連線",
  renew: "續期存取權限",
  remove: "移除",
  intro:
    "代理可以經由你自己的Tailscale網路，通過SSH使用你自己的電腦，例如檢查設定或開啟檔案。你的電腦上不會安裝任何Habitat自己的軟體。",
  machines: "電腦",
  removed: (name) => (
    <>
      <b>已從Habitat中移除{name}。</b>
      請同時從電腦上移除金鑰行，以確儲存取權限終止：
    </>
  ),
  includeFailed: (file) => (
    <>
      無法變更檔案{file}
      （它可能是一個連結）。請在該檔案開頭新增下面這一行，以便代理按名稱找到電腦：
    </>
  ),
  none: "沒有已連線的電腦。",
  add: "新增電腦",
  addAnother: "新增另一台電腦",
  addTime: "大約需要五分鐘。請將要新增的電腦放在手邊。",
  peerLegend: "你的Tailscale網路中的電腦",
  peerSaved: "已新增",
  peerNoSsh: "沒有SSH伺服器",
  peersNote:
    "此列表來自你的Tailscale網路。如果沒有看到你的電腦，說明它尚未登入到同一網路。",
  checkOk: () => (
    <>
      <b>電腦接受了金鑰。</b>還需檢查一項：電腦的標識。
    </>
  ),
  checkRejected: (user, os, dated) => (
    <>
      <b>電腦尚未接受金鑰。</b>
      電腦有回應，但拒絕了金鑰。請在電腦上以使用者{user}
      的身分執行該指令，然後重新檢查。
      {os === "mac"
        ? `如果已執行，請檢查「遠端登入」是否允許使用者${user}存取。`
        : os === "windows"
          ? `如果你的使用者是管理員，請執行管理員指令。${dated ? "如果已執行，請檢查OpenSSH的版本（ssh -V）：該金鑰行需要8.2或更高版本。" : ""}`
          : ""}
    </>
  ),
  checkOffline: () => (
    <>
      <b>Tailscale找不到這台電腦。</b>
      電腦可能處於睡眠狀態，或其Tailscale已關閉。
    </>
  ),
  checkNoSsh: (os) => (
    <>
      <b>電腦在網路中，但SSH沒有回應。</b>
      {os === "mac"
        ? "請開啟「遠端登入」（上一步）。"
        : os === "windows"
          ? "請啟動OpenSSH伺服器（上一步）。如果它已在執行，可能是Windows防火牆阻止了連線。"
          : "請啟動SSH伺服器（上一步）。"}
    </>
  ),
  checkChanged: () => (
    <>
      <b>電腦的標識與已儲存的不同。</b>Habitat不會繼續。
    </>
  ),
  checkFailed: () => (
    <>
      <b>連線失敗。</b>請確認電腦已喚醒，然後重試。
    </>
  ),
  joined: (name, address) => (
    <>
      <b>Habitat已加入你的網路</b>，裝置名為{name}（{address}）。
    </>
  ),
  signInTailscale: (phone) =>
    `請登入以核准Habitat的裝置加入你自己的Tailscale網路。即使你自己的電腦已經連線，也需要完成此步驟。${phone ? "" : "你也可以用手機掃描二維碼。"}`,
  openLogin: "開啟登入頁面",
  waitingApproval: "正在等待你在Tailscale中核准該裝置…",
  fetchLogin: "獲取登入連結",
  loginSoon: "Tailscale很快會提供連結。",
  approval:
    "你的Tailscale網路的管理員仍需核准該裝置。請在Tailscale的管理控制台中核准，之後此流程會繼續。",
  starting: "Habitat的裝置正在啟動…",
  joins: () => (
    <>
      Habitat會作為一台裝置加入<b>你自己的</b>
      Tailscale網路，代理通過它存取你的電腦。Habitat沒有自己的網路，也無權管理你的網路。
    </>
  ),
  connectTailscale: "連線到Tailscale",
  noAccount: "還沒有Tailscale帳號？個人帳號免費：tailscale.com",
  chooseExisting:
    "你的網路中有可見的電腦。請選擇你自己的電腦進行新增。如果沒有看到，請檢查它的Tailscale連線。",
  installTailscale: (login) =>
    `請在電腦上安裝Tailscale，並使用同一帳號${login ? `（${login}）` : ""}登入。然後選擇電腦：`,
  userField: "你在電腦上的使用者名稱",
  userHint: "代理會在電腦上以此使用者的身分工作，並擁有其權限。",
  userInvalid: "使用者名稱無效。",
  duration: "存取期限",
  dated: "到期後，電腦會自動停止接受金鑰。可以通過替換金鑰行來延長存取期限。",
  undated: "存取權限一直有效，直到你在電腦上將其撤銷。",
  macSteps: (user) => [
    <>
      在Mac上開啟<b>系統設定 › 通用 › 共享</b>。
    </>,
    <>
      開啟<b>遠端登入</b>，然後點按其ⓘ按鈕。
    </>,
    <>
      選擇<b>允許存取：僅這些使用者</b>，並在列表中只保留{user}。
    </>,
    <>
      將<b>允許遠端使用者對磁碟進行完全存取</b>保持關閉。
    </>,
  ],
  windowsInstall:
    "安裝Windows自帶的OpenSSH伺服器並啟動它。以管理員身分開啟PowerShell（在「開始」選單中右鍵點選 › 以管理員身分執行），然後執行：",
  windowsSettings: "也可以在「設定」中完成：系統 › 可選功能 › OpenSSH伺服器。",
  windowsVersion: (command) => (
    <>
      帶有到期日期的金鑰行需要OpenSSH 8.2或更高版本；可通過{command}
      檢視版本。Windows 10自帶的版本可能較舊。
    </>
  ),
  linuxInstall: "安裝SSH伺服器並啟動它（Ubuntu和Debian）：",
  fedora: "在Fedora上：",
  makingLine: "正在生成金鑰行…",
  userOnMachine: (user) => `電腦上的使用者${user}`,
  administrator: "管理員",
  ordinaryUser: "普通使用者",
  windowsAdmin: (file) => (
    <>
      Windows從共用檔案{file}
      中讀取管理員的金鑰。請在以管理員身分開啟的PowerShell中執行此指令。它會新增一行，替換此帳號先前的金鑰行，並按OpenSSH的要求限制該檔案的權限。
    </>
  ),
  windowsUser: (user, file) => (
    <>
      請以使用者{user}的身分在PowerShell中執行此指令。它會在你主資料夾的檔案
      {file}
      中新增一行，並替換先前的Habitat金鑰行（如有）。
    </>
  ),
  unixCommand: (mac, user, file) => (
    <>
      請以使用者{user}的身分在電腦的{mac ? "「終端機」" : "終端機"}
      中執行此指令。它會在檔案{file}
      中新增一行，並替換先前的Habitat金鑰行（如有）。
    </>
  ),
  lineParts: "僅顯示金鑰行，並說明各部分的含義",
  restrict:
    "不允許轉發埠、SSH金鑰代理或圖形顯示，也不提供終端機。可以執行指令。",
  from: (address) =>
    `僅當從你的Tailscale網路中Habitat的地址${address}連線時有效。`,
  expiry: (date) => `電腦將於${date}停止接受該金鑰。`,
  keyPart: (file, fingerprint) => (
    <>
      你帳號的金鑰{file}，指紋為{fingerprint}。
    </>
  ),
  mismatch: () => (
    <>
      <b>請勿繼續。</b>
      Habitat沒有儲存任何內容。在該地址回應的不是你的電腦。請檢查是否選擇了正確的電腦，以及你網路中的裝置是否都屬於你。
    </>
  ),
  restart: "重新開始",
  verify: (windows) =>
    `請確認Habitat連線的是正確的電腦。在電腦上${windows ? "的PowerShell中" : ""}執行：`,
  sameFingerprint: "結果中的指紋必須與此處的相同：",
  renewTitle: (peer) => `續期存取權限：${peer}`,
  stepsLabel: "步驟",
  back: "返回",
  close: "關閉",
  noMatch: "不一致",
  saveDate: "儲存新日期",
  save: "儲存",
  matches: "一致，儲存",
  next: "下一步",
  signInAgain: "請重新登入。",
  uncertain: "無法確認變更。請檢查電腦的詳細資訊。",
  checkUnread: "無法讀取連線檢查的結果。",
  readFailed: "無法讀取電腦列表。",
  retry: "重試",
  reading: "正在讀取電腦列表…",
  unknown: "未知",
  justNow: "剛剛",
  minutesAgo: (n) => `${n}分鐘前`,
  hoursAgo: (n) => `${n}小時前`,
  daysAgo: (n) => `${n}天前`,
  errors: {
    tailscale_unavailable: "此伺服器不提供Tailscale。",
    services_unavailable:
      "無法在此伺服器上啟動你帳號的服務。伺服器管理員可以解決此問題。",
    tailscale_off: "Habitat未連線到你的Tailscale網路。",
    peer_missing: "這台電腦已不在你的Tailscale網路中。",
    machine_missing: "這台電腦已不在Habitat中。",
    machine_exists: "這台電腦已經新增過。",
    too_many: "電腦數量已達到上限。",
    key_unusable:
      "無法使用帳號的SSH金鑰~/.ssh/id_ed25519。如果它受密碼短語保護，Habitat便無法使用。",
    host_key_mismatch: "電腦現在顯示的標識與你核對過的不同。沒有儲存任何內容。",
    busy: "另一項變更正在進行。請稍等片刻。",
    failed: "請求失敗。請重試。",
  },
});
