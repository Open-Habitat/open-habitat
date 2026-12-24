import { locale } from "../../../i18n";
import { viewLinksText } from "../../viewLinks";

export default locale("ja", viewLinksText, {
  viewGone:
    "この項目はもうありません。エージェントが削除した可能性があります。",
  linkGone: "このアドレスは削除されたため、もうありません。",
  tooMany:
    "公開しているビューとファイルが上限に達しています。先に、どれかを非公開にしてください。",
  tooManyAddresses:
    "アドレスの数が上限に達しています。「成果物」ページで古いアドレスを削除してください。",
  notPublic: "この項目はもう公開されていません。",
  unavailable: "現在、このサーバーではビューとファイルを共有できません。",
  saveFailed: "変更を保存できませんでした。もう一度お試しください。",
  uncertain:
    "変更できたか確認できません。現在の状態を読み込み直しました。もう一度試す前に確認してください。",
  removeFailed: "アドレスを削除できませんでした。もう一度お試しください。",
  busy: "前の変更がまだ終わっていません。少しお待ちください。",
  days: (days) => `${days}日`,
  atMost: (days) => `${days}（最長）`,
  copyLink: "リンクをコピー",
  copied: "コピーしました",
  copyBlocked: "コピーできません",
  addresses: "ビューとファイルのアドレス",
  addressesDesc:
    "別のタブで開いたか公開したビューとファイルには、それぞれ専用のアドレスがあります。公開中の項目は、アドレスを知っている人なら誰でもサインインせずに開けます。削除したアドレスは二度と使えなくなりますが、項目そのものは残ります。",
  noAddresses: "ビューとファイルのアドレスはまだありません。",
  addressesUnknown:
    "アドレスを読み込めませんでした。しばらくしてからもう一度お試しください。",
  isPrivate: "自分のみ",
  publicUntil: (date) => `${date}まで公開`,
  expiredByRule: "サーバーの期間制限により公開終了",
  paused: (date) =>
    `サーバーのルールによりリンクを一時停止中、有効期限は${date}`,
  checking: "状態を確認しています…",
  open: "開く",
  stop: "非公開にする",
  remove: "削除",
  removeTitle: "アドレスを完全に削除しますか？",
  removeDesc: (title) =>
    `「${title}」のアドレスは二度と使えなくなります。アドレスを渡した相手も全員開けなくなります。項目そのものは残ります。あとで開くと、新しいアドレスになります。`,
  removeConfirm: "完全に削除",
  cancel: "キャンセル",
  shared: "共有リンク",
  deleteShort: "削除",
  adminUnavailable: "共有リンクを読み込めませんでした。",
  adminDesc:
    "ユーザーが共有したビューとファイル。リンクを受け取った人は誰でも開けます。悪用されているリンクは削除してください。削除したリンクは二度と使えなくなります。",
  adminOff: "現在、このサーバーではリンクを使えません。",
  adminNone: "現在、ビューやファイルを共有している人はいません。",
  adminRow: (user, until) => `${user} · ${until}まで有効`,
});
