import { locale } from "../../../i18n";
import { runsMovedText } from "../../runsMoved";

export default locale("ja", runsMovedText, {
  habitat: "Open Habitat",
  moved: (names) => `ワーカー${names}を`,
  destination: (title) =>
    title ? `会話「${title}」へ移動しました` : "別の会話へ移動しました",
});
