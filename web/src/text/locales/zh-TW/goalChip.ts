import { locale } from "../../../i18n";
import { goalChipText } from "../../goalChip";

export default locale("zh-TW", goalChipText, {
  open: (title) => `目標：${title}。顯示要求`,
  openTip: "顯示代理會收到的要求",
  card: (title) => `目標：${title}`,
  eyebrow: (skill) => `目標 · /skill:${skill}`,
  back: "← 回到對話",
  request: "給代理的要求",
  note: "代理會收到技能的指示，後面接著你在輸入框中寫的文字。",
  unwrap: "以文字編輯",
  close: "關閉",
  remove: (title) => `移除目標：${title}`,
  removeTip: "從草稿中移除目標",
});
