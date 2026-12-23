import { locale } from "../../../i18n";
import { editorContentPreviewText } from "../../editorContentPreview";

export default locale("zh-CN", editorContentPreviewText, {
  startPage: "起始页",
  plain: "显示为普通文档",
  special: "显示为起始页",
  checking: "正在检查起始页…",
  unavailable: "无法检查起始页。当前显示普通预览。",
  declined: "无法将此起始页显示为页面。请更正以下内容：",
  valid: "内容可以用作起始页",
  guides: "目标指南",
  goalHint: "选择一个目标，在下方查看其指南。",
  when: "适用情形",
  what: "执行内容",
  steps: "步骤",
  prompt: "初始请求",
  skill: "技能",
  name: "对话名称",
  immediate: "请求会立即发送",
  problems: {
    too_large: "起始页超过了32 KiB的大小上限。",
    invalid_utf8: "内容存在编码错误。",
    missing_frontmatter: "页面开头缺少---和页面信息。",
    missing_frontmatter_end: "页面信息末尾缺少---。",
    invalid_frontmatter: "页面信息包含未知字段，或者结构或值无效。",
    invalid_page_fields: "缺少某个页面字段，或者其长度或数量超过上限。",
    invalid_goal_fields: "缺少某个目标字段，或者其值、长度或数量不符合要求。",
    invalid_step: "步骤为空或超过1024字节。",
    invalid_skill: "技能名称不符合要求。",
  },
});
