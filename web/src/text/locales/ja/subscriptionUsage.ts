import { locale } from "../../../i18n";
import { subscriptionUsageText } from "../../subscriptionUsage";

export default locale("ja", subscriptionUsageText, {
  usage: "使用状況",
  subscriptions: "サブスクリプション",
  lead: "サブスクリプションをどれだけ使ったか、上限がいつリセットされるかを確認できます。自分の名前から開くアカウントメニューにもリングで表示されます。",
  refresh: "更新",
  loading: "使用状況を読み込んでいます…",
  checkingAvailability: "「使用状況」がオンになっているか確認しています…",
  preferencesUnavailable:
    "設定を読み取れませんでした。まもなく自動で再試行します。",
  unknown: "使用状況のデータを取得できません。",
  empty: "このサブスクリプションの上限は報告されていません。",
  none: "使用状況を確認できるサブスクリプションは接続されていません。",
  refused:
    "サービスがサインインまたはキーを受け付けませんでした。もう一度接続してください。",
  unreadable: "サインインまたはキーをサーバーで読み取れませんでした。",
  noReport:
    "サービスから使用状況のデータを取得できませんでした。少し待ってからもう一度お試しください。",
  old: (at) => `${at}時点の値です。これより新しい値は取得できませんでした。`,
  measured: (at) => `${at}に取得`,
  source: "プロバイダーの使用状況レポート",
  session: "5時間枠",
  weekly: "週 · 全モデル",
  week: "週",
  monthly: "月",
  primary: "主な使用上限",
  secondary: "副次的な使用上限",
  scoped: (period, label) => `${period} · ${label}`,
  window: "使用上限",
  followed: "リングに表示中",
  full: "上限到達",
  opens: (at) => `${at}に再び利用可能`,
  renews: (at) => `${at}にリセット`,
  oldReset: (at) => `レポート上のリセット時刻：${at}`,
  passed: (percent) => `期間の${percent}が経過`,
  early: "期間が始まったばかり",
  calm: "このペースなら足ります。",
  paceUnknown: "ペースを見積もれません。",
  out: (at) =>
    `時間の経過より速く使っています。このペースだと${at}ごろに使い切ります。`,
  menuOut: (name, meter, at) => `${name} · ${meter}：${at}ごろに使い切る見込み`,
  menuOld: (name, at) => `${name}：${at}時点の値`,
  how: "使用状況の測り方",
  legend:
    "細い線は、一定のペースで使った場合の現在の位置です。オレンジ色は、このペースだとリセット前に使用枠を使い切ることを示します。リングには、上限に達した枠か、時間の経過に対して最も速く減っている枠が表示されます。",
  howBody:
    "Habitatは、「使用状況」を開いたときや更新したときに、あなたのサインインまたはキーを使ってプロバイダーから使用状況を読み取ります。この数値から、次の作業でどれだけ使うかは予測できません。",
});
