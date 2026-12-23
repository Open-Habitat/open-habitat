import { locale } from "../../../i18n";
import { sshConfigMachinesText } from "../../sshConfigMachines";

export default locale("zh-CN", sshConfigMachinesText, {
  intro:
    "智能体可以经由你自己的Tailscale网络，或使用你自己的SSH设置，通过SSH使用你自己的电脑，例如检查设置或打开文件。你的电脑上不会安装任何Habitat自己的软件。",
  group: "在~/.ssh/config中找到",
  groupIntro: (file) => (
    <>
      智能体已经可以通过<code>ssh &lt;name&gt;</code>
      使用这些连接。在这里选择显示某台电脑后，它就会作为你自己的电脑出现在页面上。Habitat不会更改
      {file}。
    </>
  ),
  show: "显示为自己的电脑",
  hide: "隐藏",
  unshow: "从页面中移除",
  allDone: "找到的所有连接都已处理。",
  empty: (file, host) => (
    <>
      {file}中没有其他电脑。在其中添加{host}行后，它就会显示在这里。
    </>
  ),
  unreadable: (file) => (
    <>
      无法读取{file}
      ：它不是普通文件，或大小超过1
      MB。此页面不会显示其中的连接；智能体的ssh仍会照常读取它。
    </>
  ),
  skipped: (n) => `已跳过${n}项`,
  why: {
    wildcard: "是匹配模式，不是单台电脑",
    match: "不解析Match块",
    git_service: "是Git服务，不是电脑",
    name: "该名称无法原样传给ssh",
    unreadable: "无法读取",
    limit: "超过上限",
  },
  files: "文件：",
  hidden: (n) => `已隐藏${n}项`,
  unhide: "重新显示",
  hiddenNote:
    "隐藏仅影响此页面。智能体仍可使用该连接，因为它位于~/.ssh/config中。",
  unchecked: "未检查",
  check: "检查连接",
  result: {
    ok: "有响应",
    offline: "无响应",
    unresolved: "无法解析名称",
    hostkey_unknown: "尚未接受主机密钥",
    host_key_changed: "主机密钥已更改",
    key_rejected: "登录失败",
    route_unsupported: "无法从此处检查",
    failed: "检查失败",
  },
  note: {
    ok: (alias) => (
      <>
        无需密码即可连接。智能体通过<code>ssh {alias}</code>使用此电脑。
      </>
    ),
    offline: (jump) =>
      jump ? (
        <>
          通过<code>{jump}</code>连接，10秒内没有响应。电脑可能已关机，或{jump}
          无法访问它。
        </>
      ) : (
        <>10秒内没有响应。电脑可能已关机，或位于其他网络中。</>
      ),
    unresolved: (host, tailscale) =>
      tailscale ? (
        <>
          <code>{host}</code>
          是Tailscale名称，而服务器不在该Tailscale网络中。Habitat自己的Tailscale设备可以访问这台电脑：请通过
          <b>添加电脑</b>进行添加。~/.ssh/config中的这一行会保持不变。
        </>
      ) : (
        <>
          服务器找不到名称<code>{host}</code>。
        </>
      ),
    hostkey_unknown: (alias) => (
      <>
        电脑的主机密钥不在known_hosts中，因此智能体无法在不询问的情况下连接。Habitat不会替你接受密钥。请在终端中打开一次
        <code>ssh {alias}</code>，并将指纹与电脑自身的指纹进行比对。
      </>
    ),
    host_key_changed: (alias) => (
      <>
        电脑出示的主机密钥与known_hosts中的不同。Habitat没有连接。请先查明原因，再在终端中打开
        <code>ssh {alias}</code>。
      </>
    ),
    key_rejected: (missing) =>
      missing ? (
        <>
          电脑未接受登录。服务器上没有密钥文件<code>{missing}</code>
          ，因此ssh只尝试了其他密钥。
        </>
      ) : (
        <>电脑不接受不使用密码或密钥密码短语的登录。智能体无法输入密码。</>
      ),
    route_unsupported: (alias) => (
      <>
        该连接经由你自己的代理命令或多次跳转。Habitat无法防止它们更改known_hosts，因此没有连接。请在终端中尝试
        <code>ssh {alias}</code>。
      </>
    ),
    failed: "无法检查连接。请在终端中尝试使用ssh。",
  },
  keyMissing: "缺少密钥文件",
  via: (jump) => `经由${jump}`,
  ownCommand: "自定义代理命令",
  tailscaleName: "Tailscale名称",
  address: "地址",
  userOnMachine: "电脑上的用户",
  key: "密钥",
  defaultKeys: "ssh的默认密钥",
  notOnServer: " · 不在服务器上",
  route: "路径",
  defined: "定义位置",
  forAgent: "供智能体使用",
  matchNote:
    "文件中包含Match块，而此页面不会解析它们。显示的值可能与ssh实际使用的不同。",
  whatHabitatKnows: "Habitat了解的信息",
  knows: (file) => (
    <>
      这一行来自你自己的{file}
      。Habitat会读取它，但不会更改它，也不会接受主机密钥或移动密钥。在这台电脑显示于此处之前，智能体就已经可以使用它；此页面仅显示它，并在你要求时检查连接。
    </>
  ),
  errors: {
    unknown_host: "该连接已不在~/.ssh/config中。",
  },
});
