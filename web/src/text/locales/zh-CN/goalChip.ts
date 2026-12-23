import { locale } from "../../../i18n";
import { goalChipText } from "../../goalChip";

export default locale("zh-CN", goalChipText, {
  open: (title) => `目标：${title}。显示请求`,
  openTip: "显示智能体将收到的请求",
  card: (title) => `目标：${title}`,
  eyebrow: (skill) => `目标 · /skill:${skill}`,
  back: "← 返回对话",
  request: "给智能体的请求",
  note: "智能体会先收到该技能的指令，然后是你在输入框中写的文本。",
  unwrap: "作为文本编辑",
  close: "关闭",
  remove: (title) => `移除目标${title}`,
  removeTip: "从草稿中移除目标",
});
