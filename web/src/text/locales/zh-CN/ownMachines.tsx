import { locale } from "../../../i18n";
import { ownMachinesText } from "../../ownMachines";

export default locale("zh-CN", ownMachinesText, {
  steps: ["Tailscale", "电脑", "远程登录", "密钥行", "确认"],
  forever: "直到撤销",
  days: (n) => `${n}天`,
  pill: {
    active: "已连接",
    asleep: "无响应",
    gone: "不在Tailscale中",
    expired: "已过期",
    revoked: "电脑拒绝密钥",
    changed: "标识已更改",
  },
  copied: "已复制",
  copyFailed: "复制失败",
  copy: "复制",
  truthEverything: (user, machine, until, mac) => (
    <>
      <b>在这台电脑上，智能体拥有你的用户{user}的全部权限</b>
      ，并且不会在执行每条命令前请求许可。访问权限仅适用于
      {machine ? `电脑${machine}` : "你选择的电脑"}，
      {until ? `将于${until}到期` : "在你撤销之前一直有效"}。
      {mac
        ? "完全磁盘访问权限保持关闭，因此macOS仍会保护“桌面”、“文稿”和“邮件”。"
        : ""}
    </>
  ),
  truthRoot: () => (
    <>
      <b>服务器管理员可以通过同样的方式访问你的电脑。</b>
      密钥位于你账号的主目录中，服务器管理员（root）可以读取它。Habitat无法阻止这一点。
    </>
  ),
  truthCut: (node, until) => (
    <>
      <b>要可靠地切断访问，请在你的电脑上操作：</b>
      移除密钥行、关闭远程登录，或从你的Tailscale网络中移除{node}。
      {until ? `密钥行也会在${until}自动失效。` : ""}
      仅从Habitat中移除是不够的，因为智能体以同一用户身份运行，可能已经复制了密钥。
    </>
  ),
  removeAsUser: "如果你的用户是普通用户，请在PowerShell中运行：",
  removeAsAdmin:
    "如果你的用户是管理员，请在以管理员身份打开的PowerShell中运行：",
  tsPill: {
    unavailable: "不可用",
    site_paused: "管理员已暂停",
    rules_unavailable: "无法检查使用限制",
    off: "未连接",
    stopped: "已停止",
    login: "等待登录",
    approval: "等待批准",
    starting: "正在启动",
    on: "已连接",
  },
  nodeIn: (name, tailnet) => `网络${tailnet}中的${name}`,
  tsDesc: "Habitat与你自己的网络的连接",
  tsUnavailable:
    "此服务器尚未提供Tailscale。它由服务器管理员启用；你无需安装任何东西。",
  tsPaused:
    "管理员已暂停 Habitat 的 Tailscale 连接。已保存的电脑仍在列表中。远程电脑上的 SSH 密钥条目不会被删除。请在下方查看删除命令。",
  tsRulesUnavailable:
    "无法检查Tailscale的使用限制。仍可查看保存的设备和移除SSH密钥的命令。请重试或联系管理员。",
  tsStopped: "Habitat的Tailscale设备已在你的账号中，但没有运行。",
  start: "启动",
  tsPending: "正在登录Tailscale，尚未完成。",
  continue: "继续",
  device: "设备",
  network: "网络",
  incoming: "传入连接",
  shieldsUp: "已阻止：你网络中的设备无法访问此服务器",
  shieldsDown:
    "已放行！有人绕过Habitat更改了该设置。请断开Habitat与你网络的连接，然后重新连接。",
  disconnectQuestion: (node) => (
    <>
      <b>断开Habitat与你网络的连接？</b>
      Habitat会停止其设备，从此账号中移除该设备的密钥，并从此处移除你的所有电脑。设备
      {node}
      会保留在Tailscale的设备列表中，直到你在那里将其移除。各电脑上的密钥行也会保留，直到你将其移除或它们过期。
    </>
  ),
  cancel: "取消",
  disconnect: "断开连接",
  disconnectHabitat: "断开Habitat与你网络的连接",
  habitatDevice: "Habitat的设备",
  connectionOpen: "连接已建立",
  expired: (date) => (
    <>
      <b>访问权限已于{date}到期。</b>
      电脑不再接受该密钥。续期后会提供新的密钥行，用于替换旧的密钥行。
    </>
  ),
  revoked: (until) => (
    <>
      <b>电脑拒绝了密钥</b>，尽管访问权限本应
      {until ? `在${until}之前有效` : "仍然有效"}
      。可能是密钥行已从电脑上移除，或远程登录已关闭。如果是你自己操作的，请在此处也移除这台电脑。
    </>
  ),
  changed: () => (
    <>
      <b>电脑的标识与已保存的不同。</b>
      Habitat不会连接到它。如果你重装过这台电脑的系统，请在此处将其移除后重新添加。否则，在该地址响应的就不是你的电脑。
    </>
  ),
  machineUnreachable: (name) => `无法连接到${name}。`,
  sshUnreachable: (name) => `${name}在线，但SSH没有响应。`,
  asleep:
    "电脑可能处于睡眠状态，或Tailscale已关闭。你提出要求时，智能体会重试。",
  gone: (name) => (
    <>
      <b>{name}已不在你的Tailscale网络中。</b>
      在它重新加入网络之前，智能体无法访问它。
    </>
  ),
  accessEnds: "访问权限到期",
  access: "访问权限",
  untilRevoked: "在你撤销之前一直有效",
  agentOnMachine: "电脑上的智能体",
  asUser: (user) => `以用户${user}的身份运行，拥有${user}的全部权限`,
  hostKey: "电脑标识",
  missingValue: "缺失",
  habitatKey: "Habitat的密钥",
  inTailscale: "Tailscale状态",
  present: "在线",
  lastSeen: (ago) => `上次在线：${ago}`,
  offline: "不在网络中",
  forAgent: "供智能体使用",
  whatItGives: "此连接授予的权限",
  howToCut: "如何从电脑上切断访问",
  removeLine: "在电脑的终端中移除Habitat的密钥行：",
  orStop: (os, node) =>
    `或者${
      os === "mac"
        ? "关闭“远程登录”（系统设置 › 通用 › 共享）"
        : os === "windows"
          ? "停止OpenSSH服务器（在管理员PowerShell中运行：Stop-Service sshd; Set-Service sshd -StartupType Disabled）"
          : "停止SSH服务器（sudo systemctl disable --now ssh）"
    }，或从Tailscale的管理控制台中移除设备${node}。`,
  removeQuestion: (name, until) => (
    <>
      <b>移除{name}？</b>
      Habitat会从你的账号中移除这台电脑的连接设置和标识。
      {until ? `在${until}之前` : "在你移除密钥行之前"}
      ，你的电脑仍会接受该密钥行。为防有人已复制密钥，请同时从电脑上移除密钥行：
    </>
  ),
  removeMachine: "移除电脑",
  check: "检查连接",
  reconnect: "重新连接",
  renew: "续期访问权限",
  remove: "移除",
  intro:
    "智能体可以经由你自己的Tailscale网络，通过SSH使用你自己的电脑，例如检查设置或打开文件。你的电脑上不会安装任何Habitat自己的软件。",
  machines: "电脑",
  removed: (name) => (
    <>
      <b>已从Habitat中移除{name}。</b>
      请同时从电脑上移除密钥行，以确保访问权限终止：
    </>
  ),
  includeFailed: (file) => (
    <>
      无法更改文件{file}
      （它可能是一个链接）。请在该文件开头添加下面这一行，以便智能体按名称找到电脑：
    </>
  ),
  none: "没有已连接的电脑。",
  add: "添加电脑",
  addAnother: "添加另一台电脑",
  addTime: "大约需要五分钟。请将要添加的电脑放在手边。",
  peerLegend: "你的Tailscale网络中的电脑",
  peerSaved: "已添加",
  peerNoSsh: "没有SSH服务器",
  peersNote:
    "此列表来自你的Tailscale网络。如果没有看到你的电脑，说明它尚未登录到同一网络。",
  checkOk: () => (
    <>
      <b>电脑接受了密钥。</b>还需检查一项：电脑的标识。
    </>
  ),
  checkRejected: (user, os, dated) => (
    <>
      <b>电脑尚未接受密钥。</b>
      电脑有响应，但拒绝了密钥。请在电脑上以用户{user}
      的身份运行该命令，然后重新检查。
      {os === "mac"
        ? `如果已运行，请检查“远程登录”是否允许用户${user}访问。`
        : os === "windows"
          ? `如果你的用户是管理员，请运行管理员命令。${dated ? "如果已运行，请检查OpenSSH的版本（ssh -V）：该密钥行需要8.2或更高版本。" : ""}`
          : ""}
    </>
  ),
  checkOffline: () => (
    <>
      <b>Tailscale找不到这台电脑。</b>
      电脑可能处于睡眠状态，或其Tailscale已关闭。
    </>
  ),
  checkNoSsh: (os) => (
    <>
      <b>电脑在网络中，但SSH没有响应。</b>
      {os === "mac"
        ? "请开启“远程登录”（上一步）。"
        : os === "windows"
          ? "请启动OpenSSH服务器（上一步）。如果它已在运行，可能是Windows防火墙阻止了连接。"
          : "请启动SSH服务器（上一步）。"}
    </>
  ),
  checkChanged: () => (
    <>
      <b>电脑的标识与已保存的不同。</b>Habitat不会继续。
    </>
  ),
  checkFailed: () => (
    <>
      <b>连接失败。</b>请确认电脑已唤醒，然后重试。
    </>
  ),
  joined: (name, address) => (
    <>
      <b>Habitat已加入你的网络</b>，设备名为{name}（{address}）。
    </>
  ),
  signInTailscale: (phone) =>
    `请登录以批准Habitat的设备加入你自己的Tailscale网络。即使你自己的电脑已经连接，也需要完成此步骤。${phone ? "" : "你也可以用手机扫描二维码。"}`,
  openLogin: "打开登录页面",
  waitingApproval: "正在等待你在Tailscale中批准该设备…",
  fetchLogin: "获取登录链接",
  loginSoon: "Tailscale很快会提供链接。",
  approval:
    "你的Tailscale网络的管理员仍需批准该设备。请在Tailscale的管理控制台中批准，之后此流程会继续。",
  starting: "Habitat的设备正在启动…",
  joins: () => (
    <>
      Habitat会作为一台设备加入<b>你自己的</b>
      Tailscale网络，智能体通过它访问你的电脑。Habitat没有自己的网络，也无权管理你的网络。
    </>
  ),
  connectTailscale: "连接到Tailscale",
  noAccount: "还没有Tailscale账号？个人账号免费：tailscale.com",
  chooseExisting:
    "你的网络中有可见的电脑。请选择你自己的电脑进行添加。如果没有看到，请检查它的Tailscale连接。",
  installTailscale: (login) =>
    `请在电脑上安装Tailscale，并使用同一账号${login ? `（${login}）` : ""}登录。然后选择电脑：`,
  userField: "你在电脑上的用户名",
  userHint: "智能体会在电脑上以此用户的身份工作，并拥有其权限。",
  userInvalid: "用户名无效。",
  duration: "访问期限",
  dated: "到期后，电脑会自动停止接受密钥。可以通过替换密钥行来延长访问期限。",
  undated: "访问权限一直有效，直到你在电脑上将其撤销。",
  macSteps: (user) => [
    <>
      在Mac上打开<b>系统设置 › 通用 › 共享</b>。
    </>,
    <>
      开启<b>远程登录</b>，然后点按其ⓘ按钮。
    </>,
    <>
      选择<b>允许访问：仅这些用户</b>，并在列表中只保留{user}。
    </>,
    <>
      将<b>允许远程用户对磁盘进行完全访问</b>保持关闭。
    </>,
  ],
  windowsInstall:
    "安装Windows自带的OpenSSH服务器并启动它。以管理员身份打开PowerShell（在“开始”菜单中右键点击 › 以管理员身份运行），然后运行：",
  windowsSettings: "也可以在“设置”中完成：系统 › 可选功能 › OpenSSH服务器。",
  windowsVersion: (command) => (
    <>
      带有到期日期的密钥行需要OpenSSH 8.2或更高版本；可通过{command}
      查看版本。Windows 10自带的版本可能较旧。
    </>
  ),
  linuxInstall: "安装SSH服务器并启动它（Ubuntu和Debian）：",
  fedora: "在Fedora上：",
  makingLine: "正在生成密钥行…",
  userOnMachine: (user) => `电脑上的用户${user}`,
  administrator: "管理员",
  ordinaryUser: "普通用户",
  windowsAdmin: (file) => (
    <>
      Windows从共用文件{file}
      中读取管理员的密钥。请在以管理员身份打开的PowerShell中运行此命令。它会添加一行，替换此账号先前的密钥行，并按OpenSSH的要求限制该文件的权限。
    </>
  ),
  windowsUser: (user, file) => (
    <>
      请以用户{user}的身份在PowerShell中运行此命令。它会在你主文件夹的文件{file}
      中添加一行，并替换先前的Habitat密钥行（如有）。
    </>
  ),
  unixCommand: (mac, user, file) => (
    <>
      请以用户{user}的身份在电脑的{mac ? "“终端”" : "终端"}
      中运行此命令。它会在文件{file}
      中添加一行，并替换先前的Habitat密钥行（如有）。
    </>
  ),
  lineParts: "仅显示密钥行，并说明各部分的含义",
  restrict:
    "不允许转发端口、SSH密钥代理或图形显示，也不提供终端。可以运行命令。",
  from: (address) =>
    `仅当从你的Tailscale网络中Habitat的地址${address}连接时有效。`,
  expiry: (date) => `电脑将于${date}停止接受该密钥。`,
  keyPart: (file, fingerprint) => (
    <>
      你账号的密钥{file}，指纹为{fingerprint}。
    </>
  ),
  mismatch: () => (
    <>
      <b>请勿继续。</b>
      Habitat没有保存任何内容。在该地址响应的不是你的电脑。请检查是否选择了正确的电脑，以及你网络中的设备是否都属于你。
    </>
  ),
  restart: "重新开始",
  verify: (windows) =>
    `请确认Habitat连接的是正确的电脑。在电脑上${windows ? "的PowerShell中" : ""}运行：`,
  sameFingerprint: "结果中的指纹必须与此处的相同：",
  renewTitle: (peer) => `续期访问权限：${peer}`,
  stepsLabel: "步骤",
  back: "返回",
  close: "关闭",
  noMatch: "不一致",
  saveDate: "保存新日期",
  save: "保存",
  matches: "一致，保存",
  next: "下一步",
  signInAgain: "请重新登录。",
  uncertain: "无法确认更改。请检查电脑的详细信息。",
  checkUnread: "无法读取连接检查的结果。",
  readFailed: "无法读取电脑列表。",
  retry: "重试",
  reading: "正在读取电脑列表…",
  unknown: "未知",
  justNow: "刚刚",
  minutesAgo: (n) => `${n}分钟前`,
  hoursAgo: (n) => `${n}小时前`,
  daysAgo: (n) => `${n}天前`,
  errors: {
    tailscale_unavailable: "此服务器不提供Tailscale。",
    services_unavailable:
      "无法在此服务器上启动你账号的服务。服务器管理员可以解决此问题。",
    tailscale_off: "Habitat未连接到你的Tailscale网络。",
    peer_missing: "这台电脑已不在你的Tailscale网络中。",
    machine_missing: "这台电脑已不在Habitat中。",
    machine_exists: "这台电脑已经添加过。",
    too_many: "电脑数量已达到上限。",
    key_unusable:
      "无法使用账号的SSH密钥~/.ssh/id_ed25519。如果它受密码短语保护，Habitat便无法使用。",
    host_key_mismatch: "电脑现在显示的标识与你核对过的不同。没有保存任何内容。",
    busy: "另一项更改正在进行。请稍等片刻。",
    failed: "请求失败。请重试。",
  },
});
