import { locale } from "../../../i18n";
import { siteTextCopy } from "../../siteText";

export default locale("zh-CN", siteTextCopy, {
  title: "站点规则",
  limit: "此文本用于指导用户和智能体，不会检测或阻止任何内容。",
  introduction:
    "这是管理员为此站点的所有人撰写的文本。Habitat附带的Pi智能体的指令中也包含同一文本。",
  beforeOwn: "在你自己的指令之前",
  acknowledge: "我已阅读",
  acknowledged: (when) => `入门设置中的确认时间：${when}。`,
  order: "智能体指令的顺序",
  habitat: "Habitat的环境指南",
  personal: "用户自己的指令",
  project: "工作区的AGENTS.md",
  preview: "用户看到的内容",
  previewEmpty: "空文本不会显示。",
  editor: "规则文本",
  effect:
    "新用户需在“智能体指令”步骤之前，或首次打开与其共享的内容之前，确认已阅读此文本。已加入的用户可在“设置 › 账号 › 智能体指令”中查看，无需再次确认。",
  reach:
    "新开始或重新启动的Habitat Pi对话会包含此文本，使用Habitat附带的Pi启动器的终端会话和Taskfleet工作智能体也会包含。单独安装的Pi版本和其他智能体程序不会自动获得此文本。",
  save: "保存文本",
  saving: "正在保存…",
  saved: "文本已保存。",
  clearHint: "如需移除已发布的文本，请清空输入框并保存。",
  active: "已发布",
  inactive: "未发布",
  loading: "正在读取文本…",
  unavailable: "无法读取站点文本。",
  saveFailed: "无法确认是否已保存。请先读取已发布的文本，再重试。",
  saveConflict:
    "已发布的文本或其他站点规则已更改。请先读取当前状态，再重新保存。",
  ackFailed: "无法确认你的阅读确认是否已保存。请重试。",
  ackConflict: "站点规则已更改。请先阅读当前显示的文本，再进行确认。",
  tooLong: "请将文本缩短至600字节以内。",
  reload: "读取已发布的文本",
  discardAndReload: "放弃草稿并读取已发布的文本",
});
