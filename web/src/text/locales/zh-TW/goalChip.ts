import { locale } from "../../../i18n";
import { goalChipText } from "../../goalChip";

export default locale("zh-TW", goalChipText, {
  open: (title) => `目標：${title}。顯示請求`,
  openTip: "顯示代理將收到的請求",
  card: (title) => `目標：${title}`,
  eyebrow: (skill) => `目標 · /skill:${skill}`,
  back: "← 返回對話",
  request: "給代理的請求",
  note: "代理會先收到該技能的指令，然後是你在輸入框中寫的文本。",
  unwrap: "作為文本編輯",
  close: "關閉",
  remove: (title) => `移除目標${title}`,
  removeTip: "從草稿中移除目標",
});
