import { locale } from "../../../i18n";
import { browserConversationText } from "../../browserConversation";

export default locale("zh-CN", browserConversationText, {
  archiveAfterTurnFailed: "对话未归档",
  archiveAfterTurnReason: (reason) => {
    const reasons: Record<string, string> = {
      interrupted: "归档前 Habitat 已重启，或对话已停止。",
      question: "对话中还有未回答的问题。",
      agreement: "停止工作或结束共享需要你的同意。",
      wake: "对话还有尚未触发的定时唤醒。",
      unverified: "Habitat 无法确认对话的状态。",
      stop: "Habitat 无法确认对话已停止。",
      commit: "Habitat 无法保存归档。",
      busy: "对话仍在处理，无法归档。",
      reply: "Habitat 无法确认已保存完整的回复。",
    };
    return reasons[reason] ?? "Habitat 未能完成归档。";
  },
  dismissNotice: "关闭",
  storageFull: "存储空间已满",
  storageFullDetail:
    "智能体无法保存对话，因此无法工作。请自行释放空间：清空回收站，或删除一个工作区，再从回收站中将其删除。之后，智能体可以清理其余内容。",
  storageOpen: "存储空间和回收站",
  modelUnknown: "模型未知",
  attention: (title) => `智能体需要你关注 · ${title}`,
  resting: "智能体正在休眠。开始输入即可唤醒。",
  waitTurn: "请等待智能体的本轮工作结束。",
  archived: "请先从归档中恢复对话，再发送消息。",
  archiveUnknown: "无法确定归档状态。请刷新。",
  chooseOtherModel: "请在新对话的模型选择器中选择其他模型。",
  serverLost: "与服务器的连接已断开。草稿已保留。",
  statusStale: "状态已过时。发送前请检查对话的状态。",
  waitIdleUncertain: "尚未确认智能体的状态。请稍后重试。",
  waitIdle: "请等待确认智能体处于空闲状态。",
  waitConfirmed: "请等待状态得到确认。",
  bashRefused: "命令未运行。上一条命令可能仍在运行；请检查状态。",
  bashUncertain: "无法确定命令的结果。请检查状态；命令不会再次运行。",
  bashStopUncertain:
    "无法确定命令是否已停止。请检查状态；停止请求不会重新发送。",
  bashNotStarted: (command) =>
    `命令${command}未运行：智能体没有启动，或者命令已被撤回。`,
  bashUnknown: (command) => `命令${command}的结果未知。它不会再次运行。`,
  tool: "工具",
  bashRunning: "本地命令的输出 · 正在运行",
  bashOutput: "本地命令的输出",
  extensionNotice: "扩展通知",
  agentStatus: "智能体状态",
  modelRetry: "Habitat正在重新尝试获取回复。",
  runs: (tool) => `正在运行${tool}`,
  thinking: "正在思考",
  replying: "正在回复",
  conversations: "智能体对话",
  agent: "智能体",
  actions: "智能体对话操作",
  startNew: "开始新的智能体对话",
  chooseModelFirst: "请先选择其他模型，再开始新对话。",
  sessionUnconfirmed: "无法确认你的登录会话。",
  sessionLoading: "正在加载登录会话。",
  createUncertain: "无法确定上一次创建的结果。",
  creating: "正在创建。",
  serverLostShort: "与服务器的连接已断开。",
  loading: "正在加载对话…",
  awaitingArchive: "正在等待确认归档状态。",
  loadingArchive: "正在加载归档状态。",
  newConversation: "新建对话",
  noControl: "控制功能不可用。",
  rests: "正在休眠",
  modelSettings: "默认模型设置",
  workspace: "工作区",
  worktree: "工作树",
  branch: "分支",
  unknown: "未知",
  model: "模型",
  agentDefault: "智能体的默认模型",
  thinkingLevel: "推理强度",
  control: "控制",
  browserControl: "浏览器控制",
  notAvailable: "不可用",
  started: "开始时间",
  nativeId: "原生标识符",
  controlUnavailable: "控制功能不可用",
  conversation: "对话",
  loadOlder: "加载更早的一页历史记录",
  cutOff: "对话的结尾被截断",
  cutOffDetail:
    "当前显示已完整保存的消息。原始文件未作更改。你可以在新对话中继续。",
  sending: "正在发送",
  questionStale: "? 请求可能已过时，或无法确认是否已送达。请检查状态。",
  questionUncertain: "? 无法确定智能体是否已处理该请求。请勿重新发送。",
  stale: "对话的状态已过时",
  staleDetail: "当前显示最近已知的历史记录。操控智能体前，请先检查状态。",
  check: "检查状态",
  missed: "遗漏了部分事件",
  missedDetail: "实时事件的末尾部分不完整。请查看原生历史记录。",
  eventsBeforeHistory: "已收到智能体的事件；正在等待历史记录。",
  modelUnsupported: "所选语言模型不可用",
  chooseModel: "选择其他模型",
  modelUnsupportedDetail:
    "智能体报告称，此ChatGPT账号不支持所选模型。请选择其他模型并开始新对话。消息不会重复发送；草稿已保留。",
  recheck: "检查对话的状态",
  sendUncertain: "无法确定智能体是否收到了消息",
  openingResend: "重新发送",
  openingRemove: "移除发送记录",
  openingOtherTab: "请在发送消息的标签页操作，或关闭它后在这里重试。",
  openingMayHaveArrived:
    "消息可能已经送达。重发可能会产生重复消息。移除发送记录不会撤回消息。",
  sendUncertainDetail: (inField) =>
    inField
      ? "消息的文本在输入框中。如果确认智能体没有收到消息，系统会自动重新发送一次；否则不会重新发送。消息显示在对话中后，此通知就会消失。"
      : "如果确认智能体没有收到消息，系统会自动重新发送一次；否则不会重新发送。消息显示在对话中后，此通知就会消失。",
  sendUncertainHeld: (inField) =>
    inField
      ? "消息的文本在输入框中。它不会自动重新发送。消息显示在对话中后，此通知就会消失。"
      : "消息不会自动重新发送。消息显示在对话中后，此通知就会消失。",
  sendUncertainFailed:
    "发送时连接中断。连接恢复后会检查状态；只有确认智能体没有收到消息时，才会重新发送。",
  sendStillUnknown: (time, inField) =>
    inField
      ? `检查时间${time}：消息没有显示在对话中，也尚未确认智能体没有收到它。消息的文本在输入框中。`
      : `检查时间${time}：消息没有显示在对话中，也尚未确认智能体没有收到它。`,
  rechecking: "正在检查",
  historyUnavailable: "无法获取历史记录",
  historyUnavailableDetail:
    "暂时无法读取此对话已保存的历史记录。没有丢失任何内容，系统会自动重新读取。",
  historyStillUnavailable: (time) =>
    `检查时间${time}：仍无法获取历史记录。没有丢失任何内容，系统仍在尝试读取。如果一直无法恢复，请告知管理员。`,
  historyCut: "保存时存储空间已用尽",
  historyCutDetail:
    "智能体保存此对话时存储空间已满，其中一条消息被截断。因此，无法再在浏览器中阅读此对话。原始文件未作更改。请释放空间或向管理员申请更多空间，以免再次发生这种情况，然后在新对话中继续。",
  historyUnavailableSend: (inField) =>
    inField
      ? "因此，也无法确定智能体是否收到了你的上一条消息。它不会自动重新发送，其文本在输入框中。"
      : "因此，也无法确定智能体是否收到了你的上一条消息。它不会自动重新发送。",
  wakePlaceholder: "输入内容以唤醒智能体…",
  wakeWaitPlaceholder: "等待的工作结束后，智能体会醒来…",
  undeliveredKept: "目前无法处理。消息仍然保留。",
  keptNotSent: (reason) => `消息未发送：${reason}文本已放回输入框。`,
  outboxFirst:
    "消息未发送：之前的消息仍在等待发送，这条消息不能越过它们。请在队列清空后重试。",
});
