import { formatNumber, locale } from "../../../i18n";
import { serverBrowserText } from "../../serverBrowser";

export default locale("zh-CN", serverBrowserText, {
  // The zero-width space is where the rail's narrow tile may break the line.
  ownBrowser: "你的\u200b浏览器",
  rule: {
    nosave:
      "管理员只允许使用在结束时清除登录状态、历史记录和默认文件夹下载内容的会话。要保留文件，请另存到其他位置。",
    browser_site_off:
      "管理员已关闭服务器浏览器；已保存的登录状态会保留，你仍可使用自己的浏览器。",
    site_rules_unavailable:
      "无法检查服务器浏览器的规则。请重试或请管理员检查站点规则。",
    browser_nosave_unavailable:
      "服务器无法启动不保存的浏览器会话。请管理员检查用户服务。",
  },
  runtimeMissing:
    "此服务器没有可用的浏览器。服务器管理员可以安装或修复浏览器。",
  windows: (n: number) => `${n}个窗口`,
  stop: "关闭浏览器",
  takeControl: "接管控制",
  rail: {
    stopped: "未打开",
    unavailable: "不可用",
    starting: "正在启动…",
    agent: "智能体",
    ask: "等待你回应",
    control: "由你控制",
    said: {
      stopped: "你的浏览器，未打开。点击可打开。",
      unavailable: "你的浏览器目前不可用。点击查看原因。",
      starting: "你的浏览器正在启动",
      idle: (windows: string) => `你的浏览器，${windows}，由智能体控制`,
      agent: (windows: string) => `你的浏览器，智能体正在使用，${windows}`,
      ask: (conversation: string) =>
        `你的浏览器正在等待你回应，对话${conversation}`,
      askUnknown: "你的浏览器正在等待你回应",
      control: "你的浏览器，由你控制",
    },
  },
  row: {
    ask: "浏览器",
    control: "你控制",
    said: {
      working: "智能体正在你的浏览器中工作",
      ask: "正在浏览器中等待你回应",
      control: "你正在控制浏览器，智能体在等待",
    },
  },
  card: {
    live: "浏览器实时状态",
    ask: "正在浏览器中等待你回应",
    control: "你正在控制浏览器",
    controlMeta: "智能体会等待，直到你交还浏览器。",
    record: "浏览器",
    take: "接管并处理",
    look: "查看",
    lookFirst: "先看看",
    open: "打开",
    openBrowser: "打开浏览器",
    startBrowser: "启动浏览器",
    watchBrowser: "查看浏览器",
    visible: "浏览器显示中",
    giveBack: "交还",
    show: "显示浏览器使用记录",
    pages: (n: number) => `${formatNumber(n)}个页面`,
    downloads: (n: number) => `${formatNumber(n)}次下载`,
    actions: (n: number) => `${formatNumber(n)}次操作`,
    soFar: (counts: string) => `目前为止${counts}`,
    inWindow: (title: string) => `智能体正在窗口“${title}”中`,
    tabsClosed: "智能体的标签页已关闭",
    sectionPages: "页面",
    sectionDownloads: "下载",
    sectionActions: "操作",
    sectionYou: "你在浏览器中",
    youSpan: (from: string, to: string) =>
      `你应智能体的请求，在${from}–${to}控制了浏览器。`,
    youNow: (from: string) => `你从${from}开始控制浏览器。`,
    savedTo: (folder: string) => `已保存到${folder}`,
    action: {
      click: "点击了",
      type: "在字段中输入",
      upload: "附加了文件",
      eval: "在页面上运行了脚本",
    },
    coverage:
      "此列表根据智能体的浏览器命令生成。不会记录你自己的窗口，也不会记录你控制期间的操作。地址中的查询参数已移除。",
    gaveBack: (time: string) => `你在${time}交还了浏览器`,
  },
  sheet: {
    connecting: "正在连接…",
    lost: "与服务器浏览器画面的连接已断开。",
    retry: "重试",
    notRunning: "浏览器没有运行。",
    start: "启动浏览器",
  },
  bar: {
    more: "更多",
    keys: "键盘",
    keysOn: "输入内容会发送到页面",
    doneHint: "将浏览器交还给智能体并关闭视图",
    close: "关闭视图",
    closeHint: "关闭视图。智能体会继续工作。",
  },
  menu: {
    take: "接管控制",
    giveKeep: "交给智能体并继续观看",
    cut: "剪切",
    copy: "复制",
    paste: "粘贴",
    closePopup: "关闭弹出窗口",
    ownKeys: (mac: boolean): string =>
      mac
        ? "⌘T、⌘W和⌘N只对你自己的浏览器生效，因此请使用画面中的+和×按钮。Chrome的历史记录：⌃H，书签：⇧⌘O，书签栏：⇧⌘B。"
        : "Ctrl+T、Ctrl+W和Ctrl+N只对你自己的浏览器生效，因此请使用画面中的+和×按钮。Chrome的历史记录：Ctrl+H，书签：Ctrl+Shift+O，书签栏：Ctrl+Shift+B。",
  },
  frame: {
    you: "由你控制",
    agent: "由智能体控制",
    agentBusy: "智能体正在操作",
    agentWaits: "智能体正在等待你回应",
    waiting: "智能体当前的步骤结束后，由你接管控制…",
    done: "完成",
    cancel: "取消",
    says: "智能体",
    screen: "服务器浏览器画面",
    helpAgent: "点击页面或开始输入即可接管控制。",
    helpBusy: "智能体正在执行步骤。点击页面时，会先询问你再中断它。",
    helpYou:
      "智能体会等待，直到你交还浏览器。你可以像使用自己的浏览器一样使用它：标签页、地址栏和书签都在画面中。",
    hintAgent: "点击或输入即可接管控制",
    hintBusy: "智能体正在操作 · 点击可接管控制",
    midTitle: "智能体正在执行步骤",
    midText:
      "如果现在接管，智能体的后续步骤会取消，页面上可能留下未输完的内容。智能体会先重新查看页面，再继续工作。",
    takeNow: "立即接管",
    takeAfter: "等它完成后接管",
    idle: (s: number) =>
      `你有一段时间没有使用浏览器了。0:${String(s).padStart(2, "0")}后将交还给智能体。`,
    keep: "保持控制",
  },
  toast: {
    took: "现在由你控制。智能体在等待。",
    tookAfter: "智能体的步骤已结束。现在由你控制。",
    back: "智能体继续工作。",
    backCleared: "智能体继续工作。远程剪贴板已清空。",
    backFailed: "浏览器仍由你控制。请打开“你的浏览器”，将控制权交还给智能体。",
    idleBack: "由于一段时间没有操作，浏览器已交还给智能体。",
    typed: (n: number) => `已通过模拟按键输入到页面 · ${n}个字符`,
    pastedClipboard: (n: number) =>
      `已通过远程剪贴板粘贴 · ${n}个字符。在你交还浏览器之前，智能体可以看到剪贴板的内容。`,
    viaClipboard: "通过剪贴板粘贴",
    pasteBlocked:
      "你的浏览器不允许直接粘贴到画面中。请使用“更多”菜单中的“粘贴”。",
    pasteUnreadable: "你的浏览器不允许读取剪贴板。请用⌘V或Ctrl+V粘贴。",
    shortcutRefused: {
      empty: "无法粘贴：剪贴板中没有文字。",
      long: "文字超过1,000个字符，因此没有输入。未发送任何内容。",
      invalid_text: "无法粘贴：文字中含有控制字符。未发送任何内容。",
      unsupported:
        "部分字符无法通过模拟按键输入，因此没有输入这段文字。未发送任何内容。",
      not_in_control: "无法粘贴：请先接管浏览器控制。",
      unavailable: "未发送任何内容：浏览器连接已断开。请等待连接恢复后重试。",
      multiline:
        "文字中含有换行，可能会触发表单提交，因此没有输入。未发送任何内容。",
    },
    tooLong: "文字太长，无法发送。",
    copiedLocal: "已从远程页面复制到你的电脑。",
    copyBlocked: "你的浏览器不允许直接复制到你的电脑。",
    copyLocal: "复制到你的电脑",
    copyRefused: "复制被阻止。请自行选择文字并复制。",
    popupClosed: "弹出窗口已关闭。",
    stopped: "浏览器已关闭。",
    lastTab:
      "最后一个标签页已关闭，因此浏览器也已关闭。智能体需要时会再次打开它。",
    exited: "浏览器已关闭。智能体需要时会再次打开它。",
  },
  truth: "智能体可以用你的名义使用此浏览器已登录的一切服务。",
  errors: {
    closeWindow: "未能关闭弹出窗口。",
    start: "浏览器未能启动。",
    stop: "浏览器未能关闭。",
    control: "未能切换控制权。",
    read: "无法读取浏览器的状态。",
  },
  uncertain: {
    closeWindow: "无法确认弹出窗口是否已关闭。",
    start: "无法确认浏览器是否已启动。",
    stop: "无法确认浏览器是否已关闭。",
    control: "无法确认浏览器控制权是否已切换。",
  },
});
