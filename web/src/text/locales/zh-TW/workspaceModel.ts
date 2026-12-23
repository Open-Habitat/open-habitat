import { locale } from "../../../i18n";
import { workspaceModelText } from "../../workspaceModel";

export default locale("zh-TW", workspaceModelText, {
  model: "模型",
  personal: " · 個人預設",
  tile: (summary, personal) =>
    `模型：${summary}${personal ? "，個人預設" : ""}`,
  title: "工作區預設模型",
  source: "工作區預設",
  goalSource: "起始頁目標",
  goalUnavailable: "無法使用這個目標選擇的模型。這個對話已改用預設模型開始。",
  clear: "清除工作區的選擇",
  saveFailed: "無法儲存工作區的預設模型。",
});
