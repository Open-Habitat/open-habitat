import { locale } from "../../../i18n";
import { serverHistoryText } from "../../serverHistory";

export default locale("ja", serverHistoryText, {
  history: "履歴",
  now: "今",
  rangeLabel: "期間",
  hour: "1時間",
  day: "1日",
  timeLabel: "測定時刻",
  momentNow: (time) => `現在${time}`,
  momentLast: (time) => `最後${time}`,
  momentPast: (time) => `${time}時点`,
  previousDay: (time) => `昨日${time}`,
  loading: "履歴を読み込んでいます…",
  unavailableTitle: "現在は履歴を取得できません",
  unavailableBody: "最後に取得した履歴は表示したままです。",
  unreadableTitle: "履歴を利用できませんでした",
  unreadableBody:
    "サービスは応答しましたが、履歴を読み取れませんでした。もう一度試します。",
  retry: "再試行",
  emptyTitle: "測定値はまだありません",
  emptyBody: "この期間のサーバー測定値は保存されていません。",
  collectionOffTitle: "収集はオフです",
  collectionOffBody:
    "サイトのルールが許可するまで、サーバーは履歴を収集しません。",
  storageNote:
    "保存される履歴には、1時間分の正確なサンプルとしてのマシン測定値と1日分の分ごとの要約が含まれ、1日で期限切れになります。",
  openRule: "収集ルールを開く",
  metrics: {
    memory: "利用可能なメモリ",
    cpu: "プロセッサ使用率",
    disk: "ディスクの空き容量",
    memoryPressure: "メモリ待ち · 10秒",
  },
  noReading: "数値なし",
  memoryFigure: (available, total, percent) =>
    `${available} / ${total} · ${percent}%`,
  diskFigure: (free, total) => `${free} / ${total}`,
  percent: (value) => `${value}%`,
  gib: (value) => `${value} GiB`,
  dayRange: (min, max) => `最小${min}、最大${max}`,
  plotAria: (label, low, high) => `${label}、${low}–${high}`,
  warningReason: {
    memory_low: "メモリが不足しています",
    disk_low: "ディスクの空き容量が不足しています",
    cpu_wait: "作業がプロセッサを待っています",
    multiple: "サーバーの空きが少なくなっています",
  },
  warningPastReason: {
    memory_low: "メモリが不足していました",
    disk_low: "ディスクの空き容量が不足していました",
    cpu_wait: "作業がプロセッサを待っていました",
    multiple: "サーバーの空きが少なくなっていました",
  },
  warningLabel: (reason, time) => `${reason} · ${time}`,
  warningActive: (reason, time) => `${reason}（${time}から継続）。`,
  warningEnded: (reason, start, end) => `${reason}（${start}–${end}）。`,
  gapLabel: (start, end) => `欠測 ${start}–${end}`,
  gapPast: (start, end) => `${start}–${end}のデータがありませんでした。`,
  gapOngoing: (start, end) => `${start}–${end}のデータがありません。`,
  sliderValue: (time, figures) => `${time}：${figures}`,
  metricValue: (label, value) => `${label} ${value}`,
  footnote:
    "メモリの警告しきい値は15%です。メモリプレッシャーは、作業がメモリを待った時間の割合を示します。線の途切れはデータの欠落を意味します。",
  events: {
    showEarlier: (count) => `過去の項目を表示（${count}）`,
    lastReading: "中断前の最後の読み取り。",
    continued: "読み取りが再開しました。",
    memoryFact: (memory) => `メモリ${memory}。`,
    pressureFact: (pressure) => `待ち${pressure}。`,
    warningDisk: (free, total) => `空き容量${free} / ${total}。`,
    warningCpu: (percent) => `プロセッサの待ち${percent}。`,
  },
  contact: {
    lastResponse: "中断前の最後の応答。",
    warningFigures: (available, percent) =>
      `利用可能${available}（${percent}%）。`,
    lastResponseFigures: (memory, pressure) =>
      `メモリ${memory}、待ち${pressure}。`,
    noResponse: "15秒間応答がありませんでした。途切れの原因は不明です。",
    returned: "接続が戻りました。",
  },
});
