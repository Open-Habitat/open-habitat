import { locale } from "../../../i18n";
import { runsMovedText } from "../../runsMoved";

export default locale("zh-TW", runsMovedText, {
  habitat: "Open Habitat",
  moved: (names) => `已將工作代理${names}`,
  destination: (title) => (title ? `移至對話「${title}」` : "移至另一個對話"),
});
