import { locale } from "../../../i18n";
import { capacityRefusalText } from "../../capacityRefusal";

export default locale("zh-CN", capacityRefusalText, {
  installation: (limit, n) =>
    `管理员设置的上限为${limit}个对话同时工作，目前已有${n}个正在工作。`,
  own: (limit, n) =>
    `管理员为你设置的上限为${limit}个对话同时工作，目前已有${n}个正在工作。`,
  server: (limit, n) =>
    `服务器的上限为${limit}个对话同时工作，目前已有${n}个正在工作。`,
  scope:
    "此上限只计算同时工作的对话，而不是打开的对话。处于空闲状态的对话不占用名额。",
  stillFull: "你已重试：名额仍然已满。",
  who: "哪些对话占用了名额？",
  changeLimitAdmin: "更改上限（管理员）",
  changeLimit: "更改上限",
  room: "现在有空余名额",
  roomText: (n, limit) =>
    `有${n}个对话正在工作；你的上限为${limit}个。你的消息已保留。`,
  start: "开始对话",
  windowTitle: (n, limit) => `正在工作 · ${n}/${limit}`,
  windowLabel: "正在工作",
  windowDesc:
    "对话在以下情况下占用名额：本轮尚未结束、正在等待你的回答，或其启动的后台进程仍在运行。已停止的对话会从你的下一条消息继续。",
  thisWorkspace: (name, n) => `${name}（此工作区） · ${n}`,
  workspace: (name, n) => `${name} · ${n}`,
  otherPlace: "其他位置",
  inWorkspace: (name, n) => `${name}：${n}`,
  unknown: "状态不确定",
  stopTurn: "停止本轮",
  stopProcess: "停止进程",
  stop: "停止",
  stopping: "正在停止…",
  stopped: "已停止 · 名额已释放",
  stopFailed: "无法确认是否已停止。",
  done: "完成",
});
