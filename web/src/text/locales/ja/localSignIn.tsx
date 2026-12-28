import type { ReactNode } from "react";
import { locale } from "../../../i18n";
import { localSignInText } from "../../localSignIn";

export default locale("ja", localSignInText, {
  title: "サインイン",
  keys: "デバイスとパスキー",
  welcome: "おかえりなさい",
  signIn: "パスキーでサインイン",
  signInIntro: (host: string) => `${host}にパスキーでサインインします。`,
  organisationIntro: "組織のアカウントでサインインしてください。",
  organisationSignIn: "組織のアカウントでサインイン",
  ownerSignIn: "所有者のパスキー",
  ownerRecovery: (command: ReactNode) => (
    <>所有者は{command}でアクセスを回復できます。</>
  ),
  recoveryHelp: (command: ReactNode) => (
    <>
      パスキーを紛失した場合、所有者は{command}
      でアクセスを回復できます。招待で参加し、別のデバイスにもパスキーがない場合は、サーバーの運用担当者に復旧リンクを依頼してください。
    </>
  ),
  setup: "最初のセットアップ",
  invite: "招待",
  inviteTitle: "Habitatアカウントを作成",
  signInLinkTitle: "サインインリンク",
  inviteIntro: (host: string, inviter?: string) =>
    inviter
      ? `${inviter}さんから${host}に招待されました。アカウント名を決めて、パスキーを作成してください。`
      : `${host}に招待されました。アカウント名を決めて、パスキーを作成してください。`,
  revoked: "管理者がこの招待を取り消しました。",
  invitesDisabled: "現在、このサーバーは招待を受け付けていません。",
  setupTitle: "所有者としてサーバーをセットアップ",
  setupIntro: (host: string) =>
    `このリンクを使うと、${host}の所有者になります。パスワードはなく、パスキーでサインインします。`,
  display: "名前",
  displayHint: "Habitatと、自分が招待した人に表示されます。",
  account: "Linuxアカウント名",
  taken: "この名前はすでに使われています。",
  invalidName:
    "小文字の英字で始め、小文字の英字、数字、ハイフン、アンダースコアを使ってください。",
  ssh: "この候補は自分のSSHアカウント名です。ブラウザのエージェントがSSHアカウントのsudo権限を引き継がないように、Habitatには別のアカウントが必要です。",
  create: "パスキーを作成",
  recoverCreate: "新しいパスキーを作成",
  freeFirst: "先に、使われていないアカウント名を選んでください。",
  nameFirst: "先に名前を入力してください。",
  expires: (at: string) =>
    `リンクは${at}まで使えます。パスキーを作成した時点で使用済みになります。`,
  sync: "同期されるパスキーは、同じAppleまたはGoogleアカウントを使うデバイスでも使えます。",
  recovery: "アクセスの回復",
  recoveryTitle: "自分のアカウントに新しいパスキーを作成",
  oldTitle: "以前のパスキーを削除しますか？",
  oldHint:
    "パスキーを紛失した場合やデバイスを盗まれた場合は、そのパスキーを削除してください。削除すると、サインインに使えなくなります。",
  oldNext:
    "以前のパスキーは引き続き使えます。紛失したものは次のステップで削除できます。",
  keep: "すべて残す",
  finish: "選択したものを削除して続ける",
  continue: "続ける",
  loading: "読み込んでいます…",
  retry: "再試行",
  add: "パスキーを追加",
  rename: "名前を変更",
  remove: "削除",
  save: "保存",
  cancel: "キャンセル",
  keyName: "パスキーの名前",
  unnamed: "パスキー",
  current: "このセッション",
  currentLink: "このセッション · デバイスリンク経由",
  synced: "自分のほかのデバイスに同期可能",
  deviceBound: "このデバイスのみ",
  never: "未使用",
  dates: (created: string, used: string) =>
    `追加：${created} · 最終使用：${used}`,
  last: "最後のパスキーは削除できません。先に別のパスキーを追加してください。",
  verifyTitle: "先にパスキーで確認",
  verify: "確認して続ける",
  verifyRemove: "確認して削除",
  why: "このブラウザで最後にパスキーを使ってから10分以上たっています。ほかの人が開いたままのブラウザを使っているのではなく、本人が操作していることをHabitatが確認します。",
  verifyStep: "すでに持っているパスキーで確認してください。",
  createStep: "新しいパスキーの保存先を選んでください。",
  removeTitle: (name: string) => `「${name}」を削除しますか？`,
  removeHint:
    "このパスキーは使えなくなり、このパスキーでサインインしたブラウザはサインアウトされます。デバイスに残るキーは、デバイスの設定で削除できます。",
  removeSelf:
    "このブラウザはこのパスキーでサインインしているため、ここからもサインアウトされます。",
  oneLeft: "残りのパスキーは1つだけになります。",
  linkTitle: "このブラウザはデバイスリンクでサインインしています",
  linkHint:
    "別のデバイスから引き継いだサインインでは、パスキーの追加や削除はできません。",
  signedOut: "サインアウトしました",
  signedOutHint:
    "キーはデバイスのキーチェーンに残っている場合がありますが、Habitatではもう使えません。",
  unsupported: "このブラウザはパスキーに対応していません",
  unsupportedHint:
    "最新のブラウザでリンクを開いてください。代わりにパスワードを使うことはできません。",
  expired: "リンクの有効期限が切れています",
  used: "リンクはすでに使用されています",
  invalid: "このリンクは使えません",
  cancelled: "確認が中断されました。もう一度お試しください。",
  rejected:
    "確認できませんでした。同じパスキーか別のパスキーで、もう一度お試しください。",
  unavailable:
    "応答がありませんでした。やり直す前に、パスキーの一覧を確認してください。",
  saved: "パスキーを保存しました。このパスキーでサインインしてください。",
});
