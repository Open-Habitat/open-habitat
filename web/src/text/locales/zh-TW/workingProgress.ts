import { locale } from "../../../i18n";
import { workingProgressText } from "../../workingProgress";

export default locale("zh-TW", workingProgressText, {
  usingTool: (tool) => `正在使用工具${tool}`,
  usingAnyTool: "正在使用工具",
  toolResult: "已收到工具的結果",
  preparingNext: "正在準備下一步",
  starting: "正在開始工作",
  waitingNext: "正在等待代理的下一步",
  stopping: "正在等待停止生效",
  uncertain:
    "代理的工作已中斷，或與代理的連線已中斷。歷史記錄仍可閱讀，但無法確認工作是否已完成。",
  progress: "代理的工作進度",
});
