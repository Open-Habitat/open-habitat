import { locale } from "../../../i18n";
import { serverStorageText } from "../../serverStorage";

export default locale("ja", serverStorageText, {
  lead: "全員のホームディレクトリが1つのディスクを共用しています。上限は、1人のホームディレクトリごとに適用されます。",
  leadNoLimits:
    "全員のホームディレクトリが1つのディスクを共用しています。ユーザーごとの上限がないため、誰でもディスクをいっぱいにできてしまいます。",
  storageUnavailable: "ストレージの情報を読み込めませんでした。",
  settingsUnavailable: "管理設定を読み込めませんでした。",
  limitUncertain:
    "変更できたか確認できませんでした。もう一度試す前に、情報を再読み込みしてください。",
  defaultUncertain:
    "既定の上限を変更できたか確認できませんでした。表示している上限は、サーバーから読み込み直したものです。",
  reloadData: "情報を再読み込み",
  reload: "再読み込み",
  disk: "ディスク",
  limitsUnknown:
    "一部の上限が不明です。上限の合計がディスク容量を超えているかどうかを判断できません。",
  overcommitted:
    "上限の合計がディスク容量を超えています。設定としては問題ありませんが、ディスクがいっぱいになる可能性があります。",
  capacity: (total, free) => `合計${total} · 空き${free}`,
  meter: (used, worst, total) =>
    worst
      ? `現在の使用量${used}、全員が上限まで使った場合${worst} / ${total}`
      : `現在の使用量${used} / ${total}`,
  usedNow: "現在の使用量",
  worst: "全員が上限まで使った場合",
  defaultLimit: "既定の上限",
  defaultLimitDesc:
    "新しいユーザーの上限。既存のユーザーの上限は変わりません。",
  people: "ユーザー",
  person: "ユーザー",
  used: "使用量",
  limit: "上限",
  noLimit: "上限なし",
  unknownUsage: "使用量は不明",
  usesDefault: "既定",
  ownLimit: "個別の上限",
  personLimit: (name) => `上限：${name}`,
  toDefault: (limit) => `既定に戻す（${limit}）`,
  toDefaultFor: (name, limit) => `既定に戻す（${limit}）：${name}`,
  saving: "保存しています…",
  removalOn: (day) => `${day}に削除予定`,
  countedByUse: "上限分は確保せず、使用量で計算",
  loading: "ディスク容量を読み込んでいます…",
});
