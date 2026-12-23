import { locale } from "../../../i18n";
import { serverStorageText } from "../../serverStorage";

export default locale("zh-TW", serverStorageText, {
  lead: "所有人的家目錄共用一個磁碟。儲存配額套用於每個人的家目錄。",
  leadNoLimits:
    "所有人的家目錄共用一個磁碟。目前沒有使用個人儲存配額，因此任何人都可能用滿磁碟。",
  storageUnavailable: "無法載入儲存空間資訊。",
  settingsUnavailable: "無法載入管理設定。",
  limitUncertain: "無法確認變更。請先重新載入資訊，再重試。",
  defaultUncertain:
    "無法確認預設儲存配額的變更。目前顯示的是重新從伺服器讀取的配額。",
  reloadData: "重新載入資訊",
  reload: "重新載入",
  disk: "磁碟",
  limitsUnknown: "部分儲存配額不明，無法評估磁碟是否超額分配。",
  overcommitted: "儲存配額加起來超過磁碟容量。這是允許的，但磁碟可能會用滿。",
  capacity: (total, free) => `共${total} · 可用${free}`,
  meter: (used, worst, total) =>
    worst
      ? `目前使用${used}，如果每個人都用滿配額則為${worst} / ${total}`
      : `目前使用${used} / ${total}`,
  usedNow: "目前使用",
  worst: "如果每個人都用滿配額",
  defaultLimit: "預設儲存配額",
  defaultLimitDesc: "新使用者的儲存配額。不會變更現有使用者的配額。",
  people: "使用者",
  person: "使用者",
  used: "已使用",
  limit: "儲存配額",
  noLimit: "沒有配額",
  unknownUsage: "用量不明",
  usesDefault: "預設",
  ownLimit: "專屬配額",
  personLimit: (name) => `儲存配額：${name}`,
  toDefault: (limit) => `還原為預設值（${limit}）`,
  toDefaultFor: (name, limit) => `還原為預設值（${limit}）：${name}`,
  saving: "正在儲存…",
  removalOn: (day) => `將於${day}移除`,
  countedByUse: "不預留配額：以實際用量計算",
  loading: "正在載入磁碟空間…",
});
