import { locale } from "../../../i18n";
import { serverResourcesText } from "../../serverResources";

export default locale("ja", serverResourcesText, {
  place: "サーバー",
  placeSaid: (reason) => `サーバー、警告：${reason}`,
  warningOnly: "警告",
  warningLabel: "警告",
  warningReason: {
    memory_low: "メモリが不足しています",
    disk_low: "ディスクの空き容量が不足しています",
    cpu_wait: "作業がプロセッサを待っています",
  },
  pageLabel: "サーバーの状態",
  title: "サーバー",
  returnToConversation: "← 会話へ",
  loadingTitle: "サーバーの状態を読み込んでいます",
  loadingBody: "最初の数値はまもなく届きます。",
  experimentOffTitle: "実験的機能はオフです",
  experimentOffBody:
    "実験的機能で「サーバーの状態」をオンにすると、数値を確認できます。",
  openSettings: "実験的機能の設定を開く",
  loginEndedTitle: "セッションが終了しました",
  loginEndedBody: "続けるにはもう一度サインインしてください。",
  silentTitle: "サーバーが応答しません",
  silentNoContact: "15秒間応答がありません。下書きは残ります。",
  silentContact: (contact) => `最後の応答は${contact}です。`,
  silentNoReading: (contact) =>
    `最後の応答は${contact}です。以前の数値はありません。`,
  silentWithReading: (contact, reading) =>
    `最後の応答は${contact}です。最新の数値は${reading}です。`,
  unavailableTitle: "サービスは現在応答できません",
  unavailableBody: (reading) =>
    reading
      ? `サービスは応答しましたが、数値は返されませんでした。最新の数値は${reading}です。`
      : "サービスは応答しましたが、数値は返されませんでした。",
  unreadableTitle: "数値を取得できませんでした",
  unreadableBody:
    "サービスは応答しましたが、数値を利用できませんでした。もう一度試します。",
  normalTitle: "サーバーに空きがあります",
  warning: {
    memory_low: {
      title: "メモリが不足しています",
      advice: "新しい重い作業を始める前に待ってください。",
    },
    disk_low: {
      title: "サーバーのディスクの空き容量が不足しています",
      advice: "新しいファイルを保存する前に待ってください。",
    },
    cpu_wait: {
      title: "作業がプロセッサを待っています",
      advice: "新しい重い作業を始める前に待ってください。",
    },
    multiple: {
      title: "サーバーの空きが少なくなっています",
      advice: "新しい重い作業を始める前に待ってください。",
    },
  },
  unconfirmed: "数値が欠けているため、未確認です。",
  missingTitle: "一部の数値が欠けています",
  missingBody:
    "サーバーは応答しましたが、欠けた数値はゼロではなく欠落として表示します。",
  missingValue: "数値なし",
  memory: "メモリ",
  disk: "サーバーのディスク",
  cpu: "プロセッサ",
  cpuTitle: (percent) => `プロセッサ · ${percent}%`,
  cpuThreads: (threads) => `${threads}スレッド`,
  cpuThreadsWindow: (threads) => `${threads}スレッド · 2分`,
  cpuAria: (low, high) => `プロセッサの直近2分、${low}–${high}%`,
  cpuAriaLoading: (threads) => `プロセッサの負荷、${threads}スレッド`,
  threadAria: (index, percent) => `スレッド${index} · ${percent}%`,
  threadsMissing: "スレッドごとの数値が欠けています。",
  free: (amount) => `空き${amount}`,
  ofLimit: (used, limit) => `${used} / ${limit}`,
  gib: (amount) => `${amount} GiB`,
  percent: (value) => `${value}%`,
  memoryAria: (percent, detail) => `メモリ ${percent}%、${detail}`,
  missingAria: (name, value) => `${name} ${value}`,
  diskAria: (percent, detail) => `サーバーのディスク ${percent}%、${detail}`,
  quotaTitle: "自分のストレージ割り当て",
  quotaNote: "自分の割り当ては、サーバーのディスクとは別です。",
  quotaAria: (percent, used, limit) =>
    `自分のストレージ割り当て ${percent}%、${used} / ${limit}`,
  lastContact: (time) => `最後の接続は${time}です。`,
  lastReading: (time) => `最新の数値は${time}です。`,
  draftKept: "下書きは残ります。",
  retry: "再試行",
  composeAdvice: {
    memory_low:
      "メモリが不足しています。新しい重い作業の前に待ってください。サーバーを見る。",
    disk_low:
      "サーバーのディスクの空き容量が不足しています。新しいファイルを保存する前に待ってください。サーバーを見る。",
    cpu_wait:
      "作業がプロセッサを待っています。新しい重い作業の前に待ってください。サーバーを見る。",
    multiple:
      "サーバーの空きが少なくなっています。新しい重い作業の前に待ってください。サーバーを見る。",
    missing: "サーバーの数値の一部が欠けています。サーバーを見る。",
    silent: "サーバーが応答しません。下書きは残ります。サーバーを見る。",
    unavailable: "サービスは現在応答できません。サーバーを見る。",
    unreadable: "サーバーの数値を取得できませんでした。サーバーを見る。",
  },
  admin: {
    short: "サーバーの状態",
    title: (reasons) => `サーバーが警告しています：${reasons}`,
    body: "サーバーのメモリ、ディスクの空き容量、またはプロセッサの待ちが少なくなっています。理由と案内はサーバーのページにあります。",
    open: "サーバーを開く",
  },
});
