import { locale } from "../../../i18n";
import { serverStorageText } from "../../serverStorage";

export default locale("zh-CN", serverStorageText, {
  lead: "所有人的主目录共用一个磁盘。限额适用于单个人的主目录。",
  leadNoLimits:
    "所有人的主目录共用一个磁盘。未启用每用户限额，因此任何人都可能占满磁盘。",
  storageUnavailable: "无法加载存储信息。",
  settingsUnavailable: "无法加载管理设置。",
  limitUncertain: "无法确认更改是否已生效。请先重新加载信息，再重试。",
  defaultUncertain:
    "无法确认默认限额的更改是否已生效。当前显示的限额是重新从服务器读取的。",
  reloadData: "重新加载信息",
  reload: "重新加载",
  disk: "磁盘",
  limitsUnknown: "部分限额未知，无法评估磁盘是否超额分配。",
  overcommitted: "限额总和超过了磁盘容量。这是允许的，但磁盘可能会被占满。",
  capacity: (total, free) => `共${total} · 可用${free}`,
  meter: (used, worst, total) =>
    worst
      ? `当前已用${used}，若所有人都用满限额则为${worst} / ${total}`
      : `当前已用${used} / ${total}`,
  usedNow: "当前已用",
  worst: "若所有人都用满限额",
  defaultLimit: "默认限额",
  defaultLimitDesc: "新用户的限额。不会更改现有用户的限额。",
  people: "人员",
  person: "人员",
  used: "已用",
  limit: "限额",
  noLimit: "无限额",
  unknownUsage: "用量未知",
  usesDefault: "默认",
  ownLimit: "单独限额",
  personLimit: (name) => `限额：${name}`,
  toDefault: (limit) => `恢复默认值（${limit}）`,
  toDefaultFor: (name, limit) => `恢复默认值（${limit}）：${name}`,
  saving: "正在保存…",
  removalOn: (day) => `将于${day}移除`,
  countedByUse: "不预留限额：按实际用量计算",
  loading: "正在加载磁盘空间信息…",
});
