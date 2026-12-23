import { locale } from "../../../i18n";
import { operationsText } from "../../operations";

export default locale("zh-TW", operationsText, {
  capability: {
    unsupported: "不支援",
    unknown: "尚不清楚",
    temporarilyUnavailable: "暫時無法使用",
  },
  observed: (at) => `檢查時間：${at}。`,
  reobserve: "重新檢查",
  operation: {
    pending: "等待中",
    running: "執行中",
    succeeded: "成功",
    failed: "失敗",
    partial: "部分完成",
    unknown: "狀態不明",
  },
  stage: {
    pending: "等待中",
    running: "執行中",
    succeeded: "成功",
    failed: "失敗",
    unknown: "不明",
    skipped: "已略過",
  },
  close: "關閉畫面，操作會繼續",
  title: "操作進度",
  observation: (age) => `檢查時間：${age}`,
  effects: "影響",
  retry: "重新檢查狀態後再試一次",
  fix: "請修正以下項目",
});
