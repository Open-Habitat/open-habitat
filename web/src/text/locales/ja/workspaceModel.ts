import { locale } from "../../../i18n";
import { workspaceModelText } from "../../workspaceModel";

export default locale("ja", workspaceModelText, {
  model: "モデル",
  personal: " · 個人の既定",
  tile: (summary, personal) =>
    `モデル：${summary}${personal ? "、個人の既定" : ""}`,
  title: "ワークスペースの既定のモデル",
  source: "ワークスペースの既定",
  goalSource: "スタートページの目標",
  goalUnavailable:
    "目標で指定されたモデルは利用できません。この会話は既定のモデルで始めました。",
  clear: "ワークスペースの選択を解除",
  saveFailed: "ワークスペースの既定のモデルを保存できませんでした。",
});
