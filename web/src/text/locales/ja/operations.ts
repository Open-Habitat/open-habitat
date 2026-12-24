import { locale } from "../../../i18n";
import { operationsText } from "../../operations";

export default locale("ja", operationsText, {
  capability: {
    unsupported: "未対応",
    unknown: "まだ不明",
    temporarilyUnavailable: "一時的に利用できません",
  },
  observed: (at) => `${at}に確認しました。`,
  reobserve: "再確認",
  operation: {
    pending: "待機中",
    running: "実行中",
    succeeded: "成功",
    failed: "失敗",
    partial: "一部のみ完了",
    unknown: "状態不明",
  },
  stage: {
    pending: "待機中",
    running: "実行中",
    succeeded: "成功",
    failed: "失敗",
    unknown: "不明",
    skipped: "スキップ",
  },
  close: "画面を閉じる（処理は続きます）",
  title: "処理の進行状況",
  observation: (age) => `確認：${age}`,
  effects: "影響",
  retry: "最新の状態を確認して再試行",
  fix: "次の項目を修正してください",
});
