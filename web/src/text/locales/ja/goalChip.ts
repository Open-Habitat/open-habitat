import { locale } from "../../../i18n";
import { goalChipText } from "../../goalChip";

export default locale("ja", goalChipText, {
  open: (title) => `目標：${title}。依頼の内容を表示`,
  openTip: "エージェントに渡す依頼の内容を表示",
  card: (title) => `目標：${title}`,
  eyebrow: (skill) => `目標 · /skill:${skill}`,
  back: "← 会話に戻る",
  request: "エージェントへの依頼",
  note: "エージェントには、スキルの指示に続けて、メッセージ欄に書いたテキストが渡されます。",
  unwrap: "テキストとして編集",
  close: "閉じる",
  remove: (title) => `目標「${title}」を外す`,
  removeTip: "下書きから目標を外す",
});
