import { locale } from "../../../i18n";
import { workingProgressText } from "../../workingProgress";

export default locale("zh-CN", workingProgressText, {
  usingTool: (tool) => `正在使用工具${tool}`,
  usingAnyTool: "正在使用工具",
  toolResult: "已收到工具结果",
  preparingNext: "正在准备下一步",
  starting: "正在开始工作",
  waitingNext: "正在等待智能体的下一步",
  stopping: "正在等待停止生效",
  uncertain:
    "智能体的工作已中断，或与它的连接已断开。历史记录仍可阅读，但无法确认工作是否已完成。",
  progress: "智能体的工作进度",
});
