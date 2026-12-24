import { locale } from "../../../i18n";
import { ownMachinesText } from "../../ownMachines";

export default locale("zh-TW", ownMachinesText, {
  steps: ["Tailscale", "電腦", "遠端登入", "金鑰行", "確認"],
  forever: "直到撤銷",
  days: (n) => `${n}天`,
  pill: {
    active: "已連線",
    asleep: "沒有回應",
    gone: "不在Tailscale中",
    expired: "已過期",
    revoked: "電腦拒絕金鑰",
    changed: "身分已變更",
  },
  copied: "已複製",
  copyFailed: "複製失敗",
  copy: "複製",
  truthEverything: (user, machine, until, mac) => (
    <>
      <b>在這台電腦上，代理能做你的使用者{user}能做的一切</b>
      ，而且不會在每個指令執行前徵求許可。存取權只適用於
      {machine ? `電腦${machine}` : "你選擇的電腦"}，
      {until ? `並於${until}到期` : "在你撤銷之前一直有效"}。
      {mac
        ? "「完全取用磁碟」維持關閉，因此macOS仍會保護「桌面」、「文件」和「郵件」。"
        : ""}
    </>
  ),
  truthRoot: () => (
    <>
      <b>伺服器管理員也能用同樣的方式連到你的電腦。</b>
      金鑰在你帳號的家目錄中，伺服器管理員（root）可以讀取。Habitat無法防止這件事。
    </>
  ),
  truthCut: (node, until) => (
    <>
      <b>要確實切斷存取，必須在你的電腦上操作：</b>
      移除金鑰行、關閉遠端登入，或從你的Tailscale網路移除{node}。
      {until ? `金鑰行也會在${until}自動失效。` : ""}
      只從Habitat移除並不夠，因為代理以同一個使用者身分執行，可能已經複製了金鑰。
    </>
  ),
  removeAsUser: "如果你的使用者是一般使用者，請在PowerShell中執行：",
  removeAsAdmin:
    "如果你的使用者是系統管理員，請在以系統管理員身分開啟的PowerShell中執行：",
  tsPill: {
    unavailable: "無法使用",
    site_paused: "管理員已暫停",
    rules_unavailable: "無法檢查使用限制",
    off: "未連線",
    stopped: "已停止",
    login: "等待登入",
    approval: "等待核准",
    starting: "正在啟動",
    on: "已連線",
  },
  nodeIn: (name, tailnet) => `網路${tailnet}中的${name}`,
  tsDesc: "Habitat與你自己網路的連線",
  tsUnavailable:
    "此伺服器尚未提供Tailscale。它由伺服器管理員啟用，你不需要安裝任何東西。",
  tsPaused:
    "管理員已暫停 Habitat 的 Tailscale 連線。已儲存的電腦仍列在這裡。遠端電腦上的 SSH 金鑰項目不會被移除。請在下方查看移除指令。",
  tsRulesUnavailable:
    "無法檢查Tailscale的使用限制。仍可查看儲存的裝置和移除SSH金鑰的指令。請重試或聯絡管理員。",
  tsStopped: "Habitat的Tailscale裝置已在你的帳號中，但目前沒有執行。",
  start: "啟動",
  tsPending: "Tailscale登入正在進行中。",
  continue: "繼續",
  device: "裝置",
  network: "網路",
  incoming: "傳入連線",
  shieldsUp: "已封鎖：你網路中的裝置無法連到此伺服器",
  shieldsDown:
    "已允許！有人繞過Habitat變更了這項設定。請中斷Habitat與你網路的連線，然後重新連線。",
  disconnectQuestion: (node) => (
    <>
      <b>要中斷Habitat與你網路的連線嗎？</b>
      Habitat會停止它的裝置，從此帳號移除裝置的金鑰，並從這裡移除你的所有電腦。裝置
      {node}
      會留在Tailscale的裝置清單中，直到你在那裡移除。各台電腦上的金鑰行也會留著，直到你移除或到期為止。
    </>
  ),
  cancel: "取消",
  disconnect: "中斷連線",
  disconnectHabitat: "中斷Habitat與你網路的連線",
  habitatDevice: "Habitat的裝置",
  connectionOpen: "連線已建立",
  expired: (date) => (
    <>
      <b>存取權已於{date}到期。</b>
      這台電腦不再接受金鑰。更新存取權會產生新的金鑰行，用來取代舊的。
    </>
  ),
  revoked: (until) => (
    <>
      <b>這台電腦拒絕了金鑰</b>，但存取權原本應該
      {until ? `在${until}之前有效` : "仍然有效"}
      。可能是金鑰行已從電腦移除，或遠端登入已關閉。如果是你自己做的，也請在這裡移除這台電腦。
    </>
  ),
  changed: () => (
    <>
      <b>這台電腦的身分與已儲存的不同。</b>
      Habitat不會連線到它。如果你重新安裝過這台電腦，請在這裡移除後重新新增。否則，在這個位址回應的就不是你的電腦。
    </>
  ),
  machineUnreachable: (name) => `無法連線到${name}。`,
  sshUnreachable: (name) => `${name}在線上，但SSH沒有回應。`,
  asleep: "電腦可能在睡眠中，或Tailscale已關閉。你提出要求時，代理會再試一次。",
  gone: (name) => (
    <>
      <b>{name}已不在你的Tailscale網路中。</b>在它回到網路之前，代理無法連到它。
    </>
  ),
  accessEnds: "存取權到期",
  access: "存取權",
  untilRevoked: "在你撤銷之前一直有效",
  agentOnMachine: "電腦上的代理",
  asUser: (user) => `以使用者${user}的身分執行，能做${user}能做的一切`,
  hostKey: "電腦身分",
  missingValue: "缺少",
  habitatKey: "Habitat的金鑰",
  inTailscale: "在Tailscale中",
  present: "線上",
  lastSeen: (ago) => `上次上線：${ago}`,
  offline: "不在網路中",
  forAgent: "供代理使用",
  whatItGives: "這個連線提供的權限",
  howToCut: "如何從電腦切斷存取",
  removeLine: "在電腦的終端機移除Habitat的金鑰行：",
  orStop: (os, node) =>
    `或是${os === "mac" ? "關閉「遠端登入」（系統設定 › 一般 › 共享）" : os === "windows" ? "停止OpenSSH伺服器（在系統管理員PowerShell中執行：Stop-Service sshd; Set-Service sshd -StartupType Disabled）" : "停止SSH伺服器（sudo systemctl disable --now ssh）"}，或從Tailscale的管理控制台移除裝置${node}。`,
  removeQuestion: (name, until) => (
    <>
      <b>要移除{name}嗎？</b>Habitat會從你的帳號移除這台電腦的連線設定和身分。
      {until ? `在${until}之前` : "在你移除金鑰行之前"}
      ，你的電腦仍會接受它。為防有人已經複製金鑰，也請從電腦移除金鑰行：
    </>
  ),
  removeMachine: "移除電腦",
  check: "檢查連線",
  reconnect: "重新連線",
  renew: "更新存取權",
  remove: "移除",
  intro:
    "代理可以透過你自己的Tailscale網路，以SSH使用你自己的電腦，例如檢查設定或開啟檔案。你的電腦上不會安裝任何Habitat自己的軟體。",
  machines: "電腦",
  removed: (name) => (
    <>
      <b>已從Habitat移除{name}。</b>也請從電腦移除金鑰行，才能完全終止存取權：
    </>
  ),
  includeFailed: (file) => (
    <>
      無法變更檔案{file}
      （它可能是連結）。請在檔案開頭加入這一行，代理才能用名稱找到電腦：
    </>
  ),
  none: "還沒有連接任何電腦。",
  add: "新增電腦",
  addAnother: "新增另一台電腦",
  addTime: "大約需要五分鐘。請把要新增的電腦放在手邊。",
  peerLegend: "你的Tailscale網路中的電腦",
  peerSaved: "已新增",
  peerNoSsh: "沒有SSH伺服器",
  peersNote:
    "這份清單來自你的Tailscale網路。如果沒有看到你的電腦，表示它還沒有登入同一個網路。",
  checkOk: () => (
    <>
      <b>電腦已接受金鑰。</b>還要再檢查一項：電腦的身分。
    </>
  ),
  checkRejected: (user, os, dated) => (
    <>
      <b>電腦還不接受金鑰。</b>電腦有回應，但拒絕了金鑰。請在電腦上以使用者
      {user}的身分執行指令，然後再檢查一次。
      {os === "mac"
        ? `如果已經執行過，請確認遠端登入允許使用者${user}。`
        : os === "windows"
          ? `如果你的使用者是系統管理員，請執行系統管理員的指令。${dated ? "如果已經執行過，請檢查OpenSSH的版本（ssh -V）：金鑰行需要8.2或更新的版本。" : ""}`
          : ""}
    </>
  ),
  checkOffline: () => (
    <>
      <b>Tailscale看不到這台電腦。</b>電腦可能在睡眠中，或它的Tailscale已關閉。
    </>
  ),
  checkNoSsh: (os) => (
    <>
      <b>電腦在網路中，但SSH沒有回應。</b>
      {os === "mac"
        ? "請開啟遠端登入（上一步）。"
        : os === "windows"
          ? "請啟動OpenSSH伺服器（上一步）。如果已經在執行，可能是Windows防火牆封鎖了連線。"
          : "請啟動SSH伺服器（上一步）。"}
    </>
  ),
  checkChanged: () => (
    <>
      <b>這台電腦的身分與已儲存的不同。</b>Habitat不會繼續。
    </>
  ),
  checkFailed: () => (
    <>
      <b>連線失敗。</b>請確認電腦已喚醒，然後再試一次。
    </>
  ),
  joined: (name, address) => (
    <>
      <b>Habitat已加入你的網路</b>，裝置名為{name}（{address}）。
    </>
  ),
  signInTailscale: (phone) =>
    `請登入，核准Habitat的裝置加入你自己的Tailscale網路。即使你自己的電腦已經連線，仍需要這個步驟。${phone ? "" : "你也可以用手機掃描QR Code。"}`,
  openLogin: "開啟登入頁面",
  waitingApproval: "正在等待你在Tailscale中核准裝置…",
  fetchLogin: "取得登入連結",
  loginSoon: "Tailscale稍後就會提供連結。",
  approval:
    "你的Tailscale網路管理員還需要核准裝置。請在Tailscale的管理控制台核准，這裡就會繼續。",
  starting: "Habitat的裝置正在啟動…",
  joins: () => (
    <>
      Habitat會以一台裝置的身分加入<b>你自己的</b>
      Tailscale網路，代理再透過它連到你的電腦。Habitat沒有自己的網路，也無權管理你的網路。
    </>
  ),
  connectTailscale: "連線到Tailscale",
  noAccount: "還沒有Tailscale帳號嗎？個人帳號免費：tailscale.com",
  chooseExisting:
    "你的網路中有看得到的電腦。請選擇你自己的電腦來新增。如果沒有看到，請檢查它的Tailscale連線。",
  installTailscale: (login) =>
    `請在電腦上安裝Tailscale，並用同一個帳號${login ? `（${login}）` : ""}登入。然後選擇電腦：`,
  userField: "你在電腦上的使用者名稱",
  userHint: "代理會以這個使用者的身分在電腦上工作，並擁有其權限。",
  userInvalid: "使用者名稱無效。",
  duration: "存取期限",
  dated: "到期後，電腦會自動停止接受金鑰。更換金鑰行即可延長存取權。",
  undated: "在你從電腦上撤銷之前，存取權一直有效。",
  macSteps: (user) => [
    <>
      在Mac上開啟<b>系統設定 › 一般 › 共享</b>。
    </>,
    <>
      開啟<b>遠端登入</b>，然後按一下它的ⓘ按鈕。
    </>,
    <>
      選擇<b>允許下列使用者存取：僅以下使用者</b>，清單中只保留{user}。
    </>,
    <>
      讓<b>允許遠端使用者完全取用磁碟</b>維持關閉。
    </>,
  ],
  windowsInstall:
    "安裝Windows內建的OpenSSH伺服器並啟動。以系統管理員身分開啟PowerShell（在「開始」功能表按一下滑鼠右鍵 › 以系統管理員身分執行），然後執行：",
  windowsSettings: "也可以在「設定」中完成：系統 › 選用功能 › OpenSSH伺服器。",
  windowsVersion: (command) => (
    <>
      有到期日的金鑰行需要OpenSSH 8.2或更新的版本；執行{command}
      可以查看版本。Windows 10內附的版本可能較舊。
    </>
  ),
  linuxInstall: "安裝SSH伺服器並啟動（Ubuntu和Debian）：",
  fedora: "在Fedora上：",
  makingLine: "正在產生金鑰行…",
  userOnMachine: (user) => `電腦上的使用者${user}`,
  administrator: "系統管理員",
  ordinaryUser: "一般使用者",
  windowsAdmin: (file) => (
    <>
      Windows會從共用檔案{file}
      讀取系統管理員的金鑰。請在以系統管理員身分開啟的PowerShell中執行這個指令。它會加入一行、取代此帳號先前的金鑰行，並依OpenSSH的要求限制檔案權限。
    </>
  ),
  windowsUser: (user, file) => (
    <>
      請以使用者{user}的身分在PowerShell中執行這個指令。它會在你個人資料夾的檔案
      {file}中加入一行；如果已有先前的Habitat金鑰行，就會取代它。
    </>
  ),
  unixCommand: (mac, user, file) => (
    <>
      請以使用者{user}的身分在電腦的{mac ? "「終端機」" : "終端機"}
      中執行這個指令。它會在檔案{file}
      中加入一行；如果已有先前的Habitat金鑰行，就會取代它。
    </>
  ),
  lineParts: "只看金鑰行，以及各部分的意思",
  restrict: "不轉送連接埠、SSH agent或畫面，也不提供終端機。可以執行指令。",
  from: (address) =>
    `只有從Habitat在你Tailscale網路中的位址${address}連線時才有效。`,
  expiry: (date) => `電腦會在${date}停止接受金鑰。`,
  keyPart: (file, fingerprint) => (
    <>
      你帳號的金鑰{file}，指紋為{fingerprint}。
    </>
  ),
  mismatch: () => (
    <>
      <b>不要繼續。</b>
      Habitat沒有儲存任何內容。在這個位址回應的不是你的電腦。請確認你選對了電腦，而且網路中的裝置都是你的。
    </>
  ),
  restart: "重新開始",
  verify: (windows) =>
    `請確認Habitat連到的是正確的電腦。在電腦上${windows ? "的PowerShell中" : ""}執行：`,
  sameFingerprint: "結果中的指紋必須與這裡的相同：",
  renewTitle: (peer) => `更新存取權：${peer}`,
  stepsLabel: "步驟",
  back: "返回",
  close: "關閉",
  noMatch: "不相符",
  saveDate: "儲存新日期",
  save: "儲存",
  matches: "相符，儲存",
  next: "下一步",
  signInAgain: "請重新登入。",
  uncertain: "無法確認變更。請檢查電腦的詳細資訊。",
  checkUnread: "無法讀取連線檢查的結果。",
  readFailed: "無法讀取電腦清單。",
  retry: "重試",
  reading: "正在讀取電腦…",
  unknown: "不明",
  justNow: "剛剛",
  minutesAgo: (n) => `${n}分鐘前`,
  hoursAgo: (n) => `${n}小時前`,
  daysAgo: (n) => `${n}天前`,
  errors: {
    tailscale_unavailable: "此伺服器不提供Tailscale。",
    services_unavailable:
      "無法在此伺服器上啟動你帳號的服務。伺服器管理員可以修復。",
    tailscale_off: "Habitat沒有連線到你的Tailscale網路。",
    peer_missing: "這台電腦已不在你的Tailscale網路中。",
    machine_missing: "這台電腦已不在Habitat中。",
    machine_exists: "這台電腦已經新增過了。",
    too_many: "電腦數量已達到上限。",
    key_unusable:
      "無法使用帳號的SSH金鑰~/.ssh/id_ed25519。如果金鑰設有通關密語（passphrase），Habitat就無法使用。",
    host_key_mismatch: "電腦現在顯示的身分與你比對過的不同。沒有儲存任何內容。",
    busy: "另一項變更正在進行中。請稍候。",
    failed: "請求失敗。請再試一次。",
  },
});
