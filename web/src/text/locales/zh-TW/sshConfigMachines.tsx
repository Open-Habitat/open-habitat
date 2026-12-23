import { locale } from "../../../i18n";
import { sshConfigMachinesText } from "../../sshConfigMachines";

export default locale("zh-TW", sshConfigMachinesText, {
  intro:
    "代理可以透過你自己的Tailscale網路，或用你自己的SSH設定，以SSH使用你自己的電腦，例如檢查設定或開啟檔案。你的電腦上不會安裝任何Habitat自己的軟體。",
  group: "在~/.ssh/config找到的電腦",
  groupIntro: (file) => (
    <>
      代理已經可以用<code>ssh &lt;名稱&gt;</code>
      使用這些連線。在這裡選擇顯示某台電腦，它就會以你自己的電腦出現在頁面上。Habitat不會變更
      {file}。
    </>
  ),
  show: "顯示為自己的電腦",
  hide: "隱藏",
  unshow: "從頁面移除",
  allDone: "找到的連線都已處理完畢。",
  empty: (file, host) => (
    <>
      {file}中沒有其他電腦。在其中加入{host}行後，就會顯示在這裡。
    </>
  ),
  unreadable: (file) => (
    <>
      無法讀取{file}：它不是一般檔案，或大小超過1
      MB。這個頁面不會顯示其中的連線；代理的ssh仍會照常讀取它。
    </>
  ),
  skipped: (n) => `已略過${n}項`,
  why: {
    wildcard: "是比對模式，不是單一電腦",
    match: "不會解讀Match區塊",
    git_service: "是Git服務，不是電腦",
    name: "名稱無法原樣傳給ssh",
    unreadable: "無法讀取",
    limit: "超過上限",
  },
  files: "檔案：",
  hidden: (n) => `已隱藏${n}項`,
  unhide: "重新顯示",
  hiddenNote:
    "隱藏只影響這個頁面。代理仍然可以使用該連線，因為它在~/.ssh/config中。",
  unchecked: "未檢查",
  check: "檢查連線",
  result: {
    ok: "有回應",
    offline: "無回應",
    unresolved: "無法解析名稱",
    hostkey_unknown: "尚未接受主機金鑰",
    host_key_changed: "主機金鑰已變更",
    key_rejected: "登入失敗",
    route_unsupported: "無法從這裡檢查",
    failed: "檢查失敗",
  },
  note: {
    ok: (alias) => (
      <>
        不需要密碼即可連線。代理用<code>ssh {alias}</code>使用這台電腦。
      </>
    ),
    offline: (jump) =>
      jump ? (
        <>
          透過<code>{jump}</code>連線，10秒內沒有回應。電腦可能已關機，或{jump}
          無法連到它。
        </>
      ) : (
        <>10秒內沒有回應。電腦可能已關機，或在另一個網路中。</>
      ),
    unresolved: (host, tailscale) =>
      tailscale ? (
        <>
          <code>{host}</code>
          是Tailscale名稱，而伺服器不在那個Tailscale網路中。Habitat自己的Tailscale裝置可以連到這台電腦：請從
          <b>新增電腦</b>加入。~/.ssh/config中的這一行會維持不變。
        </>
      ) : (
        <>
          伺服器找不到名稱<code>{host}</code>。
        </>
      ),
    hostkey_unknown: (alias) => (
      <>
        這台電腦的主機金鑰不在known_hosts中，因此代理無法在不詢問的情況下連線。Habitat不會替你接受金鑰。請在終端機執行一次
        <code>ssh {alias}</code>，並將指紋與電腦本身的指紋比對。
      </>
    ),
    host_key_changed: (alias) => (
      <>
        這台電腦提供的主機金鑰與known_hosts中的不同。Habitat沒有連線。請先查明原因，再到終端機執行
        <code>ssh {alias}</code>。
      </>
    ),
    key_rejected: (missing) =>
      missing ? (
        <>
          這台電腦不接受登入。伺服器上沒有金鑰檔案<code>{missing}</code>
          ，因此ssh只嘗試了其他金鑰。
        </>
      ) : (
        <>這台電腦不接受沒有密碼或金鑰通關密語的登入。代理無法輸入密碼。</>
      ),
    route_unsupported: (alias) => (
      <>
        這個連線會經過你自己的代理伺服器指令（proxy
        command）或多次跳轉。Habitat無法防止它們變更known_hosts，因此沒有連線。請在終端機試試
        <code>ssh {alias}</code>。
      </>
    ),
    failed: "無法檢查連線。請在終端機試試ssh。",
  },
  keyMissing: "缺少金鑰檔案",
  via: (jump) => `經由${jump}`,
  ownCommand: "自訂的proxy command",
  tailscaleName: "Tailscale名稱",
  address: "位址",
  userOnMachine: "電腦上的使用者",
  key: "金鑰",
  defaultKeys: "ssh的預設金鑰",
  notOnServer: " · 不在伺服器上",
  route: "路徑",
  defined: "定義位置",
  forAgent: "供代理使用",
  matchNote:
    "檔案含有Match區塊，而這個頁面不會解讀。顯示的值可能與ssh實際使用的不同。",
  whatHabitatKnows: "Habitat對此的了解",
  knows: (file) => (
    <>
      這一行來自你自己的{file}
      。Habitat會讀取它，但不會變更它、不會接受主機金鑰，也不會移動金鑰。這台電腦顯示在這裡之前，代理就已經在使用它；這個頁面只是將它顯示出來，並在你要求時檢查連線。
    </>
  ),
  errors: {
    unknown_host: "該連線已不在~/.ssh/config中。",
  },
});
