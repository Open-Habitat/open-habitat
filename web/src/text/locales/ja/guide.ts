import { locale } from "../../../i18n";
import { guideText } from "../../guide";

export default locale("ja", guideText, {
  guide: "ガイド",
  guideFor: (title) => `ガイド：${title}`,
  eyebrow: (page) => `ガイド · ${page}`,
  close: "ガイドを閉じる",
  show: "ガイドを表示",
  hide: "ガイドを隠す",
  steps: "進め方",
  outcome: "得られるもの",
  note: "これは手順の説明で、エージェントの進行状況ではありません。エージェントがどのステップにいるかは、Habitatには分かりません。",
  allGoals: "← すべての目標",
  guideEyebrow: "ガイド",
});
