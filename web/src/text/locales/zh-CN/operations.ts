import { locale } from "../../../i18n";
import { operationsText } from "../../operations";

export default locale("zh-CN", operationsText, {
  capability: {
    unsupported: "不支持",
    unknown: "尚不清楚",
    temporarilyUnavailable: "暂时不可用",
  },
  observed: (at) => `观测时间：${at}。`,
  reobserve: "重新检查",
  operation: {
    pending: "正在等待",
    running: "正在运行",
    succeeded: "成功",
    failed: "失败",
    partial: "部分完成",
    unknown: "状态未知",
  },
  stage: {
    pending: "正在等待",
    running: "正在运行",
    succeeded: "成功",
    failed: "失败",
    unknown: "未知",
    skipped: "已跳过",
  },
  close: "关闭视图——操作会继续",
  title: "操作进度",
  observation: (age) => `观测时间：${age}`,
  effects: "影响",
  retry: "根据最新状态重试",
  fix: "请更正以下内容",
});
