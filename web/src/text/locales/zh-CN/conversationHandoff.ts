import { formatNumber, locale } from "../../../i18n";
import { conversationHandoffText } from "../../conversationHandoff";

export default locale("zh-CN", conversationHandoffText, {
  label: "建议的下一步",
  worker: "子代理",
  workerQuestion: (worker: string) => `${worker}正在等待答复`,
  workerQuestions: (worker: string, others: number) =>
    `${worker}和另外${formatNumber(others)}个子代理正在等待答复`,
  workerFinished: (worker: string) => `${worker}已完成工作`,
  workerStopped: (worker: string) => `${worker}已停止工作`,
  questionShort: (worker: string) => `等待答复：${worker}`,
  questionsShort: (worker: string, total: string) =>
    `${total}个等待答复：${worker}`,
  finishedShort: (worker: string) => `已完成：${worker}`,
  stoppedShort: (worker: string) => `已停止：${worker}`,
  workerContinue: "开始新对话，工作就可以继续。",
  workerDeadline: (time: string) => `还有${time}可以答复`,
  continuesOn: (name) => `使用${name}继续`,
  inspect: "显示开场消息",
  start: "在新对话中继续",
  stay: "在此继续",
  starting: "正在打开后续对话…",
  arrived: (title) => `在新对话中继续：${title}`,
  previous: "上一个对话",
  openingAuthor: "上一个对话中的智能体撰写的开场消息",
  next: "打开后续对话",
  continued: (title) => `工作将在以下对话中继续：${title}`,
  stopped: (names) => `已停止：${names}。`,
  opening: "正在确认开场消息已保存，然后再归档上一个对话。",
  sourceKept:
    "上一个对话仍处于打开状态。你可以在那里继续，或查看新对话是否已启动。开场消息不会重新发送。",
  sourceKeptHere: "此对话仍处于打开状态。开场消息不会重新发送。",
  handoff_start_failed: "后续对话未能启动。你的草稿保持不变。你可以重试。",
  handoff_capacity: "目前没有名额再开启一个对话。请停止其他对话，或在此继续。",
  handoff_history_unavailable: "无法验证此对话的历史记录。未启动后续对话。",
  handoff_busy: "此对话仍在忙碌。请等待本轮结束后重试。",
  handoff_process_active: "请等待后台进程完成后重试。该进程没有被停止。",
  handoff_workers_full: "工作智能体的接管次数过多，无法转移它们。请在此继续。",
  handoff_wake_pending:
    "此对话中有一个已开始触发的唤醒。请等待它完成或将其取消，然后再切换。",
  handoff_work_unknown: "无法检查正在进行的工作。请在此继续，或稍后重试。",
  handoff_model_unavailable:
    "后续对话所选的模型或推理强度不可用。你可以在此对话中继续。",
  handoff_model_catalog_unavailable:
    "无法确认有哪些模型可用。未启动后续对话，请稍后重试。",
  ruled: (why) => `${why}新对话未开始。`,
  handoff_stale: "此建议已过时。请在此继续。",
  handoff_unavailable: "此对话不支持转到新对话继续。",
  handoff_in_progress:
    "另一个标签页已在打开后续对话。请稍候；不要重新发送开场消息。",
  unknown: "无法确认切换是否成功。继续之前，请检查对话的状态。",
});
