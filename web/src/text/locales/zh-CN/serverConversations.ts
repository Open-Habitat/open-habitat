import { locale } from "../../../i18n";
import { serverConversationsText } from "../../serverConversations";

export default locale("zh-CN", serverConversationsText, {
  lead: "此上限针对同时工作的对话数，而不是已打开的对话数。休眠的对话不占用名额。当对话的某一轮正在进行、正在等待回答，或由它启动的后台进程仍在运行时，该对话会占用一个名额。达到上限的人可以看到哪些对话占用了名额，并可以停止其中一个。",
  memory: "内存",
  memoryDesc: (child) => `每个正在工作的对话约占用${child}。`,
  capacity: (total, free) => `共${total} · 可用${free}`,
  memoryUnknownDesc: (child) =>
    `无法读取服务器的内存信息。每个正在工作的对话约占用${child}。`,
  meter: (used, worst, total) =>
    `当前已使用${used}；如果每个人都用满上限，则为${worst} / ${total}`,
  usedNow: "整个服务器当前已使用",
  worst: "如果每个人都用满上限",
  conversations: (n) => `${n}个对话`,
  over: "所有上限加起来超过了服务器的内存。这些对话通常不会同时工作，但如果同时工作，内存就会耗尽。",
  perPerson: "每人上限",
  perPersonDesc: "适用于没有单独设置上限的人。",
  overHostDefault: (n) => `高于服务器自身的默认值${n}：请确保内存充足。`,
  unit: "个对话",
  people: "人员",
  person: "人员",
  limit: "上限",
  usesDefault: "默认",
  ownLimit: "单独上限",
  personLimit: (name) => `上限：${name}`,
  toDefault: (limit) => `恢复为默认值（${limit}）`,
  toDefaultFor: (name, limit) => `恢复为默认值（${limit}）：${name}`,
  saving: "正在保存…",
  unavailable: "无法读取上限。",
  refused: "上限未更改。",
  uncertain: "无法确认更改。请重新加载页面，查看当前生效的上限。",
});
