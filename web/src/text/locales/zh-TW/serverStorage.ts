import { locale } from "../../../i18n";
import { serverStorageText } from "../../serverStorage";

export default locale("zh-TW", serverStorageText, {
  lead: "所有人的家目錄共用一個磁碟。配額適用於單個人的家目錄。",
  leadNoLimits:
    "所有人的家目錄共用一個磁碟。未啟用每使用者配額，因此任何人都可能佔滿磁碟。",
  storageUnavailable: "無法載入儲存資訊。",
  settingsUnavailable: "無法載入管理設定。",
  limitUncertain: "無法確認變更是否已生效。請先重新載入資訊，再重試。",
  defaultUncertain:
    "無法確認預設配額的變更是否已生效。目前顯示的配額是重新從伺服器讀取的。",
  reloadData: "重新載入資訊",
  reload: "重新載入",
  disk: "磁碟",
  limitsUnknown: "部分配額未知，無法評估磁碟是否超額分配。",
  overcommitted: "配額總和超過了磁碟容量。這是允許的，但磁碟可能會被佔滿。",
  capacity: (total, free) => `共${total} · 可用${free}`,
  meter: (used, worst, total) =>
    worst
      ? `目前已用${used}，若所有人都用滿配額則為${worst} / ${total}`
      : `目前已用${used} / ${total}`,
  usedNow: "目前已用",
  worst: "若所有人都用滿配額",
  defaultLimit: "預設配額",
  defaultLimitDesc: "新使用者的配額。不會變更現有使用者的配額。",
  people: "人員",
  person: "人員",
  used: "已用",
  limit: "配額",
  noLimit: "無配額",
  unknownUsage: "用量未知",
  usesDefault: "預設",
  ownLimit: "單獨配額",
  personLimit: (name) => `配額：${name}`,
  toDefault: (limit) => `恢復預設值（${limit}）`,
  toDefaultFor: (name, limit) => `恢復預設值（${limit}）：${name}`,
  saving: "正在儲存…",
  removalOn: (day) => `將於${day}移除`,
  countedByUse: "不預留配額：按實際用量計算",
  loading: "正在載入磁碟空間資訊…",
});
