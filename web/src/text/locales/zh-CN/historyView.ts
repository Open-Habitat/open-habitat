import { locale } from "../../../i18n";
import { historyViewText } from "../../historyView";

export default locale("zh-CN", historyViewText, {
  turnFailures: {
    provider_transcript_damaged:
      "Claude连接自己的对话副本已损坏，例如因为写入过程中磁盘已满。你的消息未被处理。请重新发送：副本会根据完好的对话历史记录重建。",
    key_proxy_down:
      "服务器的密钥服务未运行。你的消息未被处理。请让管理员启动密钥服务，然后重新发送消息。",
    server_model_key_refused:
      "AI提供商拒绝了保存在此服务器上的模型密钥。如果你在此对话中使用自己的Anthropic密钥，请在“设置 › AI”中将其更换为限定于单个Anthropic工作区的密钥。否则，请联系管理员。",
  },
  unclassifiedFailure: "本轮因错误而结束。",
  providerLimit: (route) => `已达到使用限额：${route}`,
  unknownProviderLimit: "已达到AI提供商的使用限额",
  providerLimitReset: (at) => `使用限额重置时间：${at}`,
  providerLimitClockReset: (time, zone) =>
    zone
      ? `使用限额将于${time}（${zone}）重置。日期未知。`
      : `使用限额将于${time}重置。日期和时区未知。`,
  providerUsageWarning: (route, window, percent) =>
    `${route} · ${window} · 已使用限额的${percent}%`,
  usageWindow: (window) =>
    window === "five_hour"
      ? "5小时周期"
      : window === "seven_day"
        ? "7天周期"
        : window,
  loading: "正在加载…",
  loadMoreBlock: "加载此内容块的更多内容",
  loadBlock: "加载内容块",
  blockFailed: "无法获取内容块",
  blockFailedDetail: "来源可能已更改。请刷新历史记录。",
  processEntryMissing: "无法获取进程条目。",
  previewEdge: (tool) => `${tool} · 预览位置`,
  head: "开头",
  tail: "结尾",
  tailMissing: "结尾尚不可用；当前显示已加载的开头部分。",
  previewEnds: "预览到此结束 · 可从原生内容块读取更多",
  image: (type) => `图片 · ${type}`,
  unknownFormat: "未知格式",
  imageAlt: "智能体消息中的图片",
  picturesCollapsed: (count, size) => `${count}张图片，共${size}`,
  picturesCollapsedDetail: "只有打开后才会加载，并且每次只加载一张。",
  openPictures: "打开图片",
  tool: "工具",
  toolArguments: (tool) => `${tool} · 参数`,
  unknownBlock: "未知内容块（不显示内容）",
  commandFailed: "无法获取命令内容。请刷新历史记录。",
  commandPreviewEnds: "命令预览到此结束。",
  fileFailed: "无法获取文件详情。请刷新历史记录。",
  latestUpdate: "最近更新",
  result: "结果",
  localCommand: "你 · 本地命令",
  command: "命令",
  noOutput: "（无输出）",
  outputTruncated: "智能体截断了本地命令的输出 · 当前显示可用部分",
  markers: {
    compaction: "对话已压缩",
    context_edit: "上下文已编辑",
    branch_summary: "分支摘要",
    label: "标签",
  },
  agentMarker: "智能体的标记",
  processNotice: "进程通知",
  extensionMessage: "扩展消息",
  noticeContent: "通知内容",
  agentEvent: "智能体事件",
  unsupported: (type) => `不支持的内容 · ${type}`,
  unknownType: "未知",
  previewEndsShort: "预览到此结束",
  collapseOutput: "收起输出",
  showOutput: "显示所有已加载的输出",
  writerRunning: "写入进程正在运行。",
  processUnconfirmed: "无法确认进程状态。",
  notRunning: "未运行",
  running: "正在运行",
  processUnknown: "进程状态未知",
  readOnly: "只读",
  workspace: "工作区",
  unknown: "未知",
  model: "模型",
  thinking: "推理强度",
  control: "控制",
  started: "开始时间",
  nativeId: "原生标识符",
  restoreUnavailable: "确认历史记录和连接之前，无法恢复。",
  loadOlder: "加载更早的历史记录",
  cutOff: "对话结尾被截断",
  cutOffDetail:
    "当前显示已完整保存的消息。原始文件未更改。你可以在新对话中继续。",
  empty: "原生历史记录中还没有消息。",
  unavailable: "历史记录不可用",
  unavailableDetail: "来源缺失、已损坏，或在读取过程中发生了变化。请刷新快照。",
  recapNeedsContinue: "需要继续对话才能生成进展摘要。",
  writerBlocks: "无法继续：对话正由另一个进程写入。",
  unproven: "无法确认是否可以继续。请刷新。",
  notFromBrowser: "无法在浏览器中控制此对话。",
  newConversation: "新建对话",
});
