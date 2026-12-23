import { locale } from "../../../i18n";
import { sshConfigMachinesText } from "../../sshConfigMachines";

export default locale("zh-TW", sshConfigMachinesText, {
  intro:
    "代理可以經由你自己的Tailscale網路，或使用你自己的SSH設定，通過SSH使用你自己的電腦，例如檢查設定或開啟檔案。你的電腦上不會安裝任何Habitat自己的軟體。",
  group: "在~/.ssh/config中找到",
  groupIntro: (file) => (
    <>
      代理已經可以通過<code>ssh &lt;name&gt;</code>
      使用這些連線。在這裡選擇顯示某台電腦後，它就會作為你自己的電腦出現在頁面上。Habitat不會變更
      {file}。
    </>
  ),
  show: "顯示為自己的電腦",
  hide: "隱藏",
  unshow: "從頁面中移除",
  allDone: "找到的所有連線都已處理。",
  empty: (file, host) => (
    <>
      {file}中沒有其他電腦。在其中新增{host}行後，它就會顯示在這裡。
    </>
  ),
  unreadable: (file) => (
    <>
      無法讀取{file}
      ：它不是普通檔案，或大小超過1
      MB。此頁面不會顯示其中的連線；代理的ssh仍會照常讀取它。
    </>
  ),
  skipped: (n) => `已跳過${n}項`,
  why: {
    wildcard: "是匹配模式，不是單台電腦",
    match: "不解析Match塊",
    git_service: "是Git服務，不是電腦",
    name: "該名稱無法原樣傳給ssh",
    unreadable: "無法讀取",
    limit: "超過上限",
  },
  files: "檔案：",
  hidden: (n) => `已隱藏${n}項`,
  unhide: "重新顯示",
  hiddenNote:
    "隱藏僅影響此頁面。代理仍可使用該連線，因為它位於~/.ssh/config中。",
  unchecked: "未檢查",
  check: "檢查連線",
  result: {
    ok: "有回應",
    offline: "無回應",
    unresolved: "無法解析名稱",
    hostkey_unknown: "尚未接受主機金鑰",
    host_key_changed: "主機金鑰已變更",
    key_rejected: "登入失敗",
    route_unsupported: "無法從此處檢查",
    failed: "檢查失敗",
  },
  note: {
    ok: (alias) => (
      <>
        無需密碼即可連線。代理通過<code>ssh {alias}</code>使用此電腦。
      </>
    ),
    offline: (jump) =>
      jump ? (
        <>
          通過<code>{jump}</code>連線，10秒內沒有回應。電腦可能已關機，或{jump}
          無法存取它。
        </>
      ) : (
        <>10秒內沒有回應。電腦可能已關機，或位於其他網路中。</>
      ),
    unresolved: (host, tailscale) =>
      tailscale ? (
        <>
          <code>{host}</code>
          是Tailscale名稱，而伺服器不在該Tailscale網路中。Habitat自己的Tailscale裝置可以存取這台電腦：請通過
          <b>新增電腦</b>進行新增。~/.ssh/config中的這一行會保持不變。
        </>
      ) : (
        <>
          伺服器找不到名稱<code>{host}</code>。
        </>
      ),
    hostkey_unknown: (alias) => (
      <>
        電腦的主機金鑰不在known_hosts中，因此代理無法在不詢問的情況下連線。Habitat不會替你接受金鑰。請在終端機中開啟一次
        <code>ssh {alias}</code>，並將指紋與電腦自身的指紋進行比對。
      </>
    ),
    host_key_changed: (alias) => (
      <>
        電腦出示的主機金鑰與known_hosts中的不同。Habitat沒有連線。請先查明原因，再在終端機中開啟
        <code>ssh {alias}</code>。
      </>
    ),
    key_rejected: (missing) =>
      missing ? (
        <>
          電腦未接受登入。伺服器上沒有金鑰檔案<code>{missing}</code>
          ，因此ssh只嘗試了其他金鑰。
        </>
      ) : (
        <>電腦不接受不使用密碼或金鑰密碼短語的登入。代理無法輸入密碼。</>
      ),
    route_unsupported: (alias) => (
      <>
        該連線經由你自己的代理指令或多次跳轉。Habitat無法防止它們變更known_hosts，因此沒有連線。請在終端機中嘗試
        <code>ssh {alias}</code>。
      </>
    ),
    failed: "無法檢查連線。請在終端機中嘗試使用ssh。",
  },
  keyMissing: "缺少金鑰檔案",
  via: (jump) => `經由${jump}`,
  ownCommand: "自定義代理指令",
  tailscaleName: "Tailscale名稱",
  address: "地址",
  userOnMachine: "電腦上的使用者",
  key: "金鑰",
  defaultKeys: "ssh的預設金鑰",
  notOnServer: " · 不在伺服器上",
  route: "路徑",
  defined: "定義位置",
  forAgent: "供代理使用",
  matchNote:
    "檔案中包含Match塊，而此頁面不會解析它們。顯示的值可能與ssh實際使用的不同。",
  whatHabitatKnows: "Habitat瞭解的資訊",
  knows: (file) => (
    <>
      這一行來自你自己的{file}
      。Habitat會讀取它，但不會變更它，也不會接受主機金鑰或移動金鑰。在這台電腦顯示於此處之前，代理就已經可以使用它；此頁面僅顯示它，並在你要求時檢查連線。
    </>
  ),
  errors: {
    unknown_host: "該連線已不在~/.ssh/config中。",
  },
});
