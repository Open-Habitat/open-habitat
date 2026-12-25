import { locale } from "../../../i18n";
import { runsMovedText } from "../../runsMoved";

export default locale("zh-CN", runsMovedText, {
  habitat: "Open Habitat",
  moved: (names) => `已将工作智能体${names}`,
  destination: (title) => (title ? `移至对话「${title}」` : "移至另一个对话"),
});
