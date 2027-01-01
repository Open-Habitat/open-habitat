import { locale } from "../../../i18n";
import { permissionQuestionText } from "../../permissionQuestion";

export default locale("zh-CN", permissionQuestionText, {
  asks: "智能体请求权限",
  onAccount: (provider, address) => `使用${provider}账号${address}`,
  allow: "允许",
  deny: "不允许",
  stop: "停止智能体",
  technical: "技术调用",
  preview: "待核对的文本",
  scrollPreview: "在文本框内滚动以阅读其余内容。",
  warnings: {
    format: "这里显示的是消息的源文本。收件人看到的格式、链接和图片可能不同。",
    mentions: "消息中提及了他人。此预览不显示谁会收到通知。",
    attachments: "此处不显示附件或嵌入内容。",
    omitted: "此处未显示部分内容或详细信息。",
    original: "此处不显示原始内容及其附件。",
    draft: "这是上次读取的草稿。发送前，草稿仍可能发生变化。",
    shorter: "文本太长，无法完整显示。此处未显示末尾内容。",
    characters: "不可见字符和影响阅读顺序的字符已标出。",
    summary: "标题、账号信息或操作说明已缩短。",
  },
  waiting: "智能体正在等待你的许可",
  headerWaiting: "等待你的许可",
  allowed: "你已允许",
  denied: "你未允许",
  unavailable: "无法在此视图中回答。",
});
