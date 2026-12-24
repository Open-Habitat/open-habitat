import { formatNumber, locale } from "../../../i18n";
import { messagingSettingsText } from "../../messagingSettings";

export default locale("ja", messagingSettingsText, {
  title: "メッセージアプリ",
  connect: "接続",
  relink: "再接続",
  choose: "チャットを選択",
  searchChats: "チャットを検索",
  signalSearch: "名前、Signalでの名前、または番号の一部",
  activity: "確認できたメッセージの時期",
  time: {
    all: "すべて",
    "7": "7日以内",
    "30": "30日以内",
    unknown: "時期不明",
  },
  noMatches: "条件に一致するチャットはありません。",
  matchCount: (n) => `選択できるチャット：${formatNumber(n)}件`,
  selectMatches: "一致したものをすべて選択",
  bulkAdded: (n) => `${formatNumber(n)}件のチャットをまとめて選択しました。`,
  undoBulk: "元に戻す",
  bulkUndone:
    "まとめて行った選択を元に戻しました。ほかの選択はそのまま残っています。",
  picked: "選択したチャット",
  removePick: (name) => `選択を解除：${name}`,
  hiddenPicks: (n) =>
    `選択したチャットのうち${formatNumber(n)}件は一覧に表示されていませんが、選択されたままです。`,
  missingPick: "一覧にないチャット",
  unsavablePicks:
    "選択したチャットの一部は現在利用できません。しばらく待つか、選択を解除してから保存してください。",
  profileName: (name) => `Signalでの名前：「${name}」`,
  sharedGroup: (name) => `「${name}」にも参加`,
  recognizeNumber: "番号で相手を確認してください",
  noDistinction: "見分けるための情報がありません",
  numberTail: (name, tail) => `${name} ·${tail}`,
  newName: "新しい名前",
  formerName: (name) => `以前の名前：${name}`,
  renamedPick: (before, after) =>
    `「${before}」として選択したチャットは、現在「${after}」という名前です。選択はそのまま残っています。`,
  savedChats: (chats) => `選択中：${chats}`,
  moreSaved: (count) => `ほか${count}件`,
  disconnect: "接続を解除",
  cancel: "キャンセル",
  close: "閉じる",
  save: "選択を保存",
  qr: "QRコードを表示",
  refresh: "新しいコード",
  waiting: "スマートフォンでの操作を待っています…",
  expired: "このコードは有効期限が切れました。",
  expires: (seconds) => `このコードはあと${seconds}秒で無効になります。`,
  device: "スマートフォンには、デバイス名がOpen Habitatと表示されます。",
  signalPath:
    "Signalで「設定 → リンク済みデバイス」を開き、デバイスを追加してください。",
  whatsappPath:
    "WhatsAppで「リンク済みデバイス → デバイスをリンク」を開いてください。",
  secondScreen:
    "今使っているスマートフォンをリンクする場合は、別の画面でOpen Habitatを開き、そこにコードを表示してください。",
  unofficial:
    "この接続には非公式のクライアントを使います。サービス側の変更により、使えなくなる可能性があります。",
  delegation:
    "エージェントと、あなたのユーザーアカウントで動くほかのプログラムは、選択したチャットを読み、そのチャットにあなたの名前でメッセージを送信できます。ツールが有効な会話のターンでも同じです。",
  history:
    "エージェントが読んだ文章は、モデルのプロバイダーに送信されたり、会話の履歴に残ったり、共有の会話を見られる人の目に触れたりする可能性があります。チャットの選択を解除しても、すでに読んだ文章は消えません。",
  noChats:
    "チャットが表示されない場合は、そのチャットに新しいメッセージが届くまで待ってください。過去のメッセージは取り込みません。",
  signalChats:
    "接続後、チャットが表示されるまで少し時間がかかることがあります。過去のメッセージは取り込みません。",
  group: "グループチャットは選択できません。",
  removeOnPhone:
    "スマートフォンにデバイスがまだ表示されている場合は、リンク済みデバイスからOpen Habitatを削除してください。",
  confirm:
    "接続を解除すると、チャットの選択は消去され、新しい読み取りと送信の要求は受け付けなくなります。",
  failed:
    "変更が反映されたか確認できませんでした。もう一度試す前に、接続の状態を確認してください。",
  statusFailed: (service) => `${service}の接続状態を読み取れませんでした。`,
  unavailable: (service) => `現在、${service}の接続を利用できません。`,
  pairingReadFailed:
    "リンクの状態を読み取れませんでした。Habitatがもう一度確認します。",
  retry: "再試行",
  state: {
    disabled: "このサーバーでは利用できません",
    runtime_unavailable: "サーバーの運用担当者の対応が必要です",
    unlinked: "未接続",
    linking: "接続処理中",
    linked_no_chats: "接続済み、チャットは未選択",
    available: "接続済み",
    unavailable: "一時的に利用できません",
    relink_required: "再接続が必要です",
    conflicting_session:
      "別の接続が有効です。スマートフォンでリンク済みデバイスを確認してください。",
  },
});
