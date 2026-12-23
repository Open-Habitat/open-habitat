import { locale } from "../../../i18n";
import { operationsText } from "../../operations";

export default locale("zh-TW", operationsText, {
  capability: {
    unsupported: "不支援",
    unknown: "尚不清楚",
    temporarilyUnavailable: "暫時不可用",
  },
  observed: (at) => `觀測時間：${at}。`,
  reobserve: "重新檢查",
  operation: {
    pending: "正在等待",
    running: "正在執行",
    succeeded: "成功",
    failed: "失敗",
    partial: "部分完成",
    unknown: "狀態未知",
  },
  stage: {
    pending: "正在等待",
    running: "正在執行",
    succeeded: "成功",
    failed: "失敗",
    unknown: "未知",
    skipped: "已跳過",
  },
  close: "關閉檢視——操作會繼續",
  title: "操作進度",
  observation: (age) => `觀測時間：${age}`,
  effects: "影響",
  retry: "根據最新狀態重試",
  fix: "請更正以下內容",
});
