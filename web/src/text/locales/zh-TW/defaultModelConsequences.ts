import { locale } from "../../../i18n";
import { defaultModelConsequencesText } from "../../defaultModelConsequences";

export default locale("zh-TW", defaultModelConsequencesText, {
  title: (model) => `如果將${model}設為預設模型`,
  lead: "新對話會使用這個模型，除非工作區有自己的模型。",
  schedules: "你的排程",
  unavailable:
    "無法檢查你的排程。如果有排程沿用這個預設模型，下次執行會遭到封鎖。",
  loading: "正在檢查你的排程…",
  none: "你沒有排程。",
  own: (model) => `專屬模型：${model} · 不受這項變更影響`,
  workspace: (model) => `工作區模型：${model} · 不受這項變更影響`,
  next: (time) => `如果沿用這個預設模型，會暫停，不會在以下時間執行：${time}`,
  inherited: "如果沿用這個預設模型，在選擇合適的模型之前都不會執行",
  blocked: "正在等待合適的模型",
  already: "已暫停",
  workers:
    "新的工作代理和協助代理的每輪工作，都需要支援背景工作的模型。已在進行的工作會繼續使用原本的模型。",
  helpers:
    "這個模型不會在背景產生圖示或進展摘要。另外選擇的合適摘要模型仍可使用。",
  open: "開啟排程",
  confirm: "設為預設",
  cancel: "取消",
});
