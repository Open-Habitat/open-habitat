import { locale } from "../../../i18n";
import { defaultModelConsequencesText } from "../../defaultModelConsequences";

export default locale("zh-TW", defaultModelConsequencesText, {
  title: (model) => `如果將${model}設為預設模型`,
  lead: "新對話會使用此模型，除非工作區設定了自己的模型。",
  schedules: "你的排程",
  unavailable:
    "無法檢查你的排程。如果某個排程沿用此預設模型，其下次執行將被阻止。",
  loading: "正在檢查你的排程…",
  none: "你沒有排程。",
  own: (model) => `自有模型：${model} · 不受此變更影響`,
  workspace: (model) => `工作區模型：${model} · 不受此變更影響`,
  next: (time) => `如果沿用此預設模型，將暫停，而不會在以下時間執行：${time}`,
  inherited: "如果沿用此預設模型，在為其選擇合適的模型之前不會執行",
  blocked: "正在等待合適的模型",
  already: "已暫停",
  workers:
    "新的工作代理和協助代理的各輪工作，都需要支援背景工作的模型。正在進行的工作會繼續使用原來的模型。",
  helpers:
    "此模型不會用於在背景生成圖示或進展摘要。單獨選擇的合適的進展摘要模型仍然有效。",
  open: "開啟排程",
  confirm: "設為預設",
  cancel: "取消",
});
