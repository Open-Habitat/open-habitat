import { locale } from "../../../i18n";
import { sideAnswerText } from "../../sideAnswer";

export default locale("zh-CN", sideAnswerText, {
  label: "旁路回答",
  private: "智能体看不到这个",
  close: "关闭旁路回答",
  region: "问题和回答",
  ask: "在旁边提问",
  askMore: "在旁边再问一个",
  hint: "旁路问题。回答会显示在这个输入框上方，不会打断工作。",
  cancel: "取消",
  working: "正在寻找回答",
  failedTitle: "没有收到回答",
  failedBody: "模型服务器没有回答。你的问题已保留，原来的工作没有被打断。",
  retry: "重试",
  sees: "能看到对话最近的部分直到最后一个已完成的回答，看不到正在运行的工作。只读取文件，不做修改。",
  limited: "回答基于对话最近的部分。",
  gone: "关闭后就会消失",
  toDraft: "放入消息输入框",
  toDraftLine: (line: string) => `请考虑：“${line}”`,
  closed: "旁路回答已关闭。",
  reopen: "重新打开",
  command: "aside",
  commandAlt: "sivu",
  commandDescription: "在工作旁边问一个问题。",
  unavailable: "智能体工作时才能使用“在旁边提问”。",
  busy: "回答还在路上。",
});
