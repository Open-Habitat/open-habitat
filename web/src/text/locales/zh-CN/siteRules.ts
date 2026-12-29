import { locale } from "../../../i18n";
import { siteRulesText } from "../../siteRules";

export default locale("zh-CN", siteRulesText, {
  intro: "这些规则限制Habitat在此服务器上向所有人提供的功能。",
  groups: {
    people: "用户可以连接什么",
    agents: "智能体可以做什么",
    sharing: "可以共享什么",
    server: "服务器提供什么",
  },
  everyone: "所有人",
  source: {
    declared: "配置文件（site.json）",
    browser: "管理员选择",
    default: "默认",
  },
  locked: "由配置文件锁定",
  unavailable: "此服务器不提供此功能",
  native: "Habitat的规则不限制在Shell中执行的操作。",
  limit: "上限",
  days: "天",
  off: "关闭",
  all: "全部",
  onlyChosen: "仅限所选",
  chosenRoutes: (n) => `已选择${n}项服务`,
  noRoutes: "不允许任何服务",
  routeGroups: {
    subscription: "订阅",
    key: "API密钥",
    experiments: "实验功能",
  },
  chosenExperiments: (n) => `已选择${n}项实验功能`,
  noExperiments: "不允许任何实验功能",
  ownKeysOn: "允许",
  strandsKey:
    "未做任何更改：此更改会排除本站已保存AI密钥所属的服务。请先移除或更换该密钥。",
  strandsOffer:
    "未做任何更改：此更改会排除入门设置所推荐的服务。请先更改推荐的服务。",
  microsoft: {
    full: "完全访问",
    nosend: "不发送消息",
    drafts: "草稿",
    read: "只读",
    off: "关闭",
    paused: (level) =>
      `本站的 Microsoft 365 访问上限为「${level}」。此连接及其文件夹同步已暂停。登录状态和文件仍会保留。`,
    protected: (level) =>
      `本站的 Microsoft 365 访问上限为「${level}」。此限制也适用于智能体通过受保护连接执行的操作。你的选择会保留。`,
    consequences:
      "超过上限的连接将暂停，暂停前不会再上传。受保护的连接将停止提供超过上限的操作。登录状态、个人选择和本地文件都会保留。",
    boundary:
      "此规则只限制 Habitat。要限制 Microsoft 授予的权限，请只注册要允许的级别，并停用已有的较高级别应用。",
    above: "此级别超过了本站的 Microsoft 365 访问上限。",
    mirror:
      "不会再上传。开始只读同步时，本地差异会备份到 ~/.local/share/rclone/first-sync-backups/。",
  },
  cloud: {
    full: "完全访问",
    read: "只读",
    app_folder: "仅应用文件夹",
    off: "停用",
    above: "本站的访问限制不允许使用此级别。",
    denied: "根据本站的访问限制和当前应用设置，此次登录或同步无法继续。",
    paused: (level) =>
      `本站的访问限制为「${level}」。此连接及其同步已暂停。登录和服务器上的文件会保留。`,
    consequences:
      "不符合此限制的连接会暂停，不会再上传一次。登录和服务器上的文件会保留。要更改账号的访问级别，必须重新登录。",
    boundary:
      "此限制只适用于Habitat，不影响其他应用，也不会撤销服务已授予的权限。",
    noFinal: "切换前，已暂停的连接不会上传服务器上的更改。",
    mirrorBackup: "镜像同步开始时，会备份将被替换的文件。",
    replacementFolder: "如果应用已更换，会同步到另一个文件夹。旧文件夹会保留。",
    alreadyConnected:
      "此账号已连接。请在账号卡片上点选「更改级别…」，然后选择访问级别。",
  },
  full: "允许完全访问权限",
  talk: "仅限交谈",
  gallery: "扩展库",
  builtin: "仅限内置扩展",
  browserFull: "常规使用",
  nosave: "不保存",
  mib: (n) => `${n} MiB`,
  gib: (n) => `${n} GiB`,
  maxDays: (n) => `最多${n}天`,
  maxSchedules: (n) => `最多${n}项已启用的计划`,
  attribution: (who, date) => `保存者：${who}\u00a0·\u00a0${date}`,
  reset: "恢复默认值",
  cancel: "取消",
  save: "保存规则",
  saved: "规则已保存。",
  saving: "正在保存规则…",
  loading: "正在加载规则…",
  previewing: "正在检查更改…",
  retry: "重新加载",
  readError: "无法读取规则，请尝试重新加载。",
  applyRequired:
    "此版本的规则尚未发布，重新加载不会解决问题。请在服务器上运行此命令，并批准它显示的方案。当前生效的规则会继续生效。",
  conflict: "规则已发生变化。请先检查当前值，再进行更改。",
  previewError: "无法检查更改。未保存任何内容。",
  saveError: "无法确认是否已保存。请在此页面查看当前生效的值。",
  compare: (before, after) => `${before} → ${after}`,
  consequences: {
    schedulesOff:
      "计划仍会显示在列表中，但不会启动新的运行。已开始的运行可以完成。",
    schedules: "此限制仅在启用新计划时生效。现有计划不会被移除或暂停。",
    routes:
      "未选中的服务将对所有人暂停。正在进行的轮次可以完成，但不会开始下一轮。登录信息和密钥都会保留，重新允许该服务后即可继续使用。",
    noRoutes:
      "所有AI服务都将暂停。正在进行的轮次可以完成，但任何人都无法开始新的轮次。登录信息和密钥都会保留。",
    ownKeys:
      "用户自己的API密钥将暂停使用，也无法添加新的密钥。订阅和本站提供的密钥仍可使用。不会删除任何密钥。",
    mail: "IMAP、CalDAV和CardDAV账号（包括iCloud）将暂停使用，也无法连接新账号。Habitat不再向智能体提供这些账号的信息。账号和密码都会保留，用户可以移除自己的账号。已经知道相关命令的智能体仍可在Shell中执行该命令。",
    editor: "更改在下次启动VS Code时生效。已安装的扩展不会被移除。",
    ownMachines:
      "Habitat 的 Tailscale 连接将断开。已保存的电脑和密钥会保留。远程电脑上的 SSH 密钥条目不会被删除。每个人都可以在自己的电脑设置中找到删除命令。",
    stopEditor:
      "已打开的VS Code窗口将关闭。请先保存未保存的更改。文件和已安装的扩展会保留。",
    pageReader:
      "智能体下次调用网页阅读器时，会在请求网页前被拒绝。这不影响浏览器或网页搜索。",
    browserRestart: "已打开的浏览器将关闭。普通浏览器会话的登录状态会保留。",
    browserNoSave:
      "已打开的浏览器将关闭。每次新会话都从空白状态开始，结束时仅清除本次会话的浏览数据和默认文件夹中的下载文件。普通会话的登录状态和明确保存到其他位置的文件会保留。",
    serverHistory: "新的测量历史将停止记录。已保存的历史会保留并在一天后过期。",
    experiments:
      "未选中的实验功能会在下一个安全时机对所有人暂停：正在进行的轮次可以完成，文件夹同步不会开始新一轮。不会删除任何内容。每个人自己的选择都会保留，重新允许后再次生效；没有选择过的人不会被自动开启。以后新增的实验功能会保持关闭，直到你选中它们。",
    linksOff:
      "所有公开链接（包括已发送的链接）将立即暂停。打开链接的人会看到链接已暂停。所有者可以撤回链接，其余链接在规则允许后会恢复可用，直至原定到期日。与服务器上指定用户的共享不受影响。",
    sharedOff:
      "除所有者外，其他人会在几秒内退出共享对话，也无法再邀请新成员。所有者可以继续自己的对话。参与者、邀请和历史记录都会保留。",
    sharedTalk:
      "参与者可以阅读和发送消息，但完全访问权限将暂停，也无法授予。由参与者发起的运行从下一次工具调用起不能再使用工具。",
    links:
      "有效期从发布时起算。已经分享的链接如果超过此限制，会立即失效。此限制不会延长原有有效期。",
    files: "此限制仅适用于新提供的文件。已提供的文件仍然可以访问。",
  },
  unknown: "无法确定有多少项会受影响。",
  affected: (n) => `受影响的项目：${n}。`,
  summaries: {
    aiavain: "AI密钥",
    saneluavain: "听写密钥",
    keskustelut: "同时进行的对话",
    levy: "磁盘空间",
  },
  elsewhere: "在其他设置中",
});
