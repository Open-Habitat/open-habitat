import { locale } from "../../../i18n";
import { workspaceModelText } from "../../workspaceModel";

export default locale("zh-CN", workspaceModelText, {
  model: "模型",
  personal: " · 个人默认",
  tile: (summary, personal) =>
    `模型：${summary}${personal ? "，个人默认" : ""}`,
  title: "工作区默认模型",
  source: "工作区默认",
  goalSource: "起始页目标",
  goalUnavailable: "该目标所选的模型不可用。此对话已改用默认模型开始。",
  clear: "清除工作区的选择",
  saveFailed: "未能保存工作区的默认模型。",
});
