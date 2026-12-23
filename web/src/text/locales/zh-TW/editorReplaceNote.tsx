import { locale } from "../../../i18n";
import { editorReplaceNoteText } from "../../editorReplaceNote";

export default locale("zh-TW", editorReplaceNoteText, {
  title: "你取代了代理的變更",
  dismiss: "關閉提示",
  savedOwn: (path, count) => (
    <>
      你以自己的文字儲存了{path}。
      {count === 1
        ? "代理的這處變更已不在檔案中："
        : "代理的這些變更已不在檔案中："}
    </>
  ),
  line: (line) => `第${line}行：`,
  deletion: "（刪除）",
  onlyYou: "只有你看得到這則提示。除非你告訴代理，否則它不知道變更已被取代。",
  tellAgent: "告訴代理",
});
