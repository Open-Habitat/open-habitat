import { locale } from "../../../i18n";
import { shareFollowText } from "../../shareFollow";

export default locale("ja", shareFollowText, {
  at: (time) => time,
  atDay: (day, time) => `${day} ${time}`,
  from: (time) => time,
  fromDay: (day, time) => `${day} ${time}`,

  promise:
    "共有するのは成果物そのもので、特定のバージョンではありません。エージェントが新しいバージョンを作ると、選んだユーザーにすぐ表示されます。以前のバージョンに戻すこともできます。公開リンクは自動では更新されません。",
  follows: "ほかの人に表示されています。新しいバージョンは自動で共有されます。",
  ruled:
    "ほかの人に表示されています。サーバーのルールにより、更新は一時停止中です。",
  ruledWaiting: (from) =>
    `共有されていません。サーバーのルールにより、更新は一時停止中です。ほかの人には${from}のバージョンが表示されます。`,
  held: "ほかの人に表示されています。新しいバージョンは保留中です。",
  went: (at) => `${at}に共有しました`,
  wentBack: (at) =>
    `${at}に自分でこのバージョンに戻しました。新しいバージョンは保留中です。`,
  goBack: (from) => `${from}のバージョンに戻す`,
  waiting: (from) =>
    `共有されていません。ほかの人には${from}のバージョンが表示されます。`,
  waitingLinked: (from) =>
    `このバージョンはユーザーには共有されていません。ユーザーには${from}のバージョンが表示されます。`,
  going: (from) =>
    `これから共有されます。今のところ、ほかの人には${from}のバージョンが表示されます。`,
  delayed: (from) =>
    `まだ共有できていません。ほかの人には${from}のバージョンが表示されます。`,
  resume: "これを共有して更新を再開",
  resumeVersion: (from) => `${from}のバージョンを共有して更新を再開`,
  resumeHere: "更新を再開",
  retry: "再試行",
  takenBack: "自分で共有から取り下げました",
  unshared: "共有されていませんでした",
  earlier: "以前のバージョン、現在は共有されていません",
  ended: (at) =>
    `${at}に自分で共有を終了しました。ほかの人はもう見られません。`,
  endedPublic: (at) =>
    `${at}に自分で共有を終了しました。公開リンクは引き続き使えます。`,
  frozen:
    "ほかの人にはこのバージョンが表示されています。新しいバージョンは共有されません。",
  start: "新しいバージョンも共有",
  linkHere: "公開リンクにはこのバージョンが表示されます",
  linkOld: (from) => `公開リンクにはまだ${from}のバージョンが表示されます`,
  moveLink: "リンクを更新",
  linkLeft:
    "公開リンクを持っている人は誰でも、引き続きこのバージョンを見られます。",
  withdrawLink: "リンクを無効にする",
  moveLinkTo: (from) => `リンクを${from}のバージョンに切り替え`,
  versionGone:
    "このバージョンはもう存在しないため、戻せません。共有の状態は変わっていません。",
  notFollowable:
    "どの成果物がこれの新しいバージョンなのか、Habitatには判断できません。共有の状態は変わっていません。",
  alreadyFollowed:
    "この成果物の別の共有が、すでに新しいバージョンを反映しています。共有の状態は変わっていません。",
  failed: "変更を確認できませんでした。少し待ってから状態を確認してください。",
  updating: "新しいバージョンは自動で共有されます",
  paused: "更新は一時停止中です",
  versions: "バージョン",
  firstVersion: "最初のバージョン",
  noNote: "新しいバージョン",
  visible: "ほかの人に表示中",
  restore: "これに戻す",
  restoreVersion: (from) => `共有を${from}のバージョンに戻す`,

  shared: (at) => `${at}に共有`,
  fresh: (state) => `新着 · ${state}`,
  updated: (at) => `${at}に更新`,
  ownerWentBack: (owner, at) =>
    `${owner}さんが${at}に以前のバージョンに戻しました`,
  updatesItself: (owner) =>
    `${owner}さんのエージェントが新しいバージョンを作ると、自動で更新されます。閲覧はできますが、変更はできません。`,
  viewOnly: "閲覧はできますが、変更はできません。",
  reading: "以前のバージョンを表示しています。",
  readingChange: (change) => `${change}。以前のバージョンを表示しています。`,
  readingGone: "表示中のバージョンは、もう共有されていません。",
  showCurrent: "現在のバージョンを表示",
  changed: "変更点：",
  readGone: "前に読んだ、これより新しいバージョンは、もう共有されていません。",
  endedHead: "もう開けない共有",
  endedWithdrawn: (owner, at) => `${owner}さんが${at}に共有を終了しました`,
  endedDeleted: (at) => `成果物は${at}に削除されました`,
  endedHelp: (owner) => `必要な場合は、${owner}さんがもう一度共有できます。`,
  dismiss: (title) => `一覧から「${title}」を外す`,
  news: (place, count) => `${place}、新着または更新された共有が${count}件`,
});
