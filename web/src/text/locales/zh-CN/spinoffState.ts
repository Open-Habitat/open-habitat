import { locale } from "../../../i18n";
import { spinoffStateText } from "../../spinoffState";

export default locale("zh-CN", spinoffStateText, {
  working: "正在工作",
  awaitingInput: "终端中有提示待处理 · 等待主智能体",
  idle: "已停止 · 等待主智能体",
  waiting_parent: "等待主智能体",
  handedOver: "已交给后续工作智能体",
  waitingSuccessor: "等待后续工作智能体",
  merged: "已合并",
  unmerged: "未合并",
  unmergedKept: "未合并 · 工作已保留",
  failed: "失败",
  failedKept: "失败 · 工作已保留",
  unknown: "状态未知",
  roundWorking: (n) => `协助智能体 · 第${n}轮正在进行`,
  roundRefused: (n) => `协助智能体 · 第${n}轮未启动`,
  roundWaiting: (n) => `协助智能体 · 共${n}轮 · 等待主智能体`,
  roundDormant: (n) => `协助智能体 · 共${n}轮 · 正在休眠`,
  workerOrdinal: (n) => `第${n}个工作智能体`,
});
