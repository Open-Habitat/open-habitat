import { locale } from "../../../i18n";
import { editorReplaceNoteText } from "../../editorReplaceNote";

export default locale("zh-CN", editorReplaceNoteText, {
  title: "你替换了智能体的更改",
  dismiss: "关闭提示",
  savedOwn: (path, count) => (
    <>
      你用自己的文本保存了{path}。
      {count === 1
        ? "智能体的这处更改已不在文件中："
        : "智能体的这些更改已不在文件中："}
    </>
  ),
  line: (line) => `第${line}行：`,
  deletion: "（删除）",
  onlyYou: "只有你能看到此提示。除非你告诉智能体，否则它不知道更改已被替换。",
  tellAgent: "告诉智能体",
});
