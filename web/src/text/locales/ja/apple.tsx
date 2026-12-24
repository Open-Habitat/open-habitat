import { locale } from "../../../i18n";
import { appleText } from "../../apple";

export default locale("ja", appleText, {
  short: { mail: "メール", calendar: "カレンダー", contacts: "連絡先" },
  failure: {
    credentials_rejected:
      "Appleがユーザー名とパスワードを受け付けませんでした。",
    server_unreachable: "Appleに接続できませんでした。",
    endpoint_rejected: "iCloudからサービスのアドレスを取得できませんでした。",
    account_exists: "すでに接続済みでした。",
  },
  and: "と",
  steps: {
    choose: "サービス",
    password: "App用パスワード",
    enter: "認証情報",
  },
  copy: (value) => `${value}をコピー`,
  renewWhy: (all, services) =>
    `Appleアカウントのパスワードを変更すると、AppleはApp用パスワードを無効にします。新しいパスワードを作成してください。${all ? `接続中のすべてのサービス（${services}）` : services}のパスワードが新しいものに替わります。`,
  signIn: "サインイン：",
  generate:
    "「Generate an app-specific password」を選び、名前を次のとおり入力：",
  copyLooks: "次の形式のパスワードをコピー：",
  twoFactor:
    "2ファクタ認証が必要です。あとでAppleアカウントのパスワードを変更すると、このパスワードは使えなくなります。",
  titleRenew: "Apple：新しいApp用パスワード",
  titleAdd: (services) => `Apple：${services}を追加`,
  titleConnect: "Apple（iCloud）を接続",
  whatGet: "エージェントに使わせるもの",
  mailHint: "読み取りと下書き。",
  otherHint: "読み取りと編集。",
  newServiceHint: {
    mail: "メールの読み取り、削除、送信と、下書きの保存。",
    calendar: "予定の読み取り、作成、編集、削除。",
    contacts: "連絡先の読み取り、追加、編集、削除。",
  },
  appleIdHint: "Appleへのサインインに使うメールアドレス。",
  mailAddress: "iCloudメールのアドレス",
  mailAddressHint:
    "…@icloud.com、@me.com、@mac.comのいずれか。メールに必要です。",
  reuse: (services) => `${services}と同じApp用パスワードを使います。`,
  appPassword: "App用パスワード",
  looksWrong:
    "App用パスワードの形式ではないようです。Appleアカウント自体のパスワードは入力しないでください。",
  savedWhere: (hosts, mail) =>
    `${hosts}に接続します。パスワードは、自分のホームディレクトリにある${mail ? "himalayaとcurlの設定" : "curlの設定"}だけに保存されます。`,
  uncertain:
    "サーバーとの接続が切れ、変更が保存されたかどうか不明です。やり直す前に、「エージェント用データ」のページで状況を確認してください。",
  close: "閉じる",
  notConnectedRetry: "接続していません。あとでもう一度お試しください。",
  works: "正常",
  notConnected: "未接続",
  done: "完了",
  stepOf: (n, total) => `ステップ${n}/${total}`,
  havePassword: "App用パスワードを作成済み",
  back: "戻る",
  cancel: "キャンセル",
  connecting: "接続しています…",
  changePassword: "パスワードを変更",
  connect: "接続",
  next: "次へ",
  removeQuestion: (id) => `${id}を外しますか？`,
  removeTitle: (id) => `Appleアカウント${id}を外しますか？`,
  removeBody: (services, path) => (
    <>
      エージェントは{services}
      にアクセスできなくなります。サインイン情報はこのサーバーから削除されます。App用パスワードは、次の場所で削除するまでApple側で有効なままです：
      {path}
    </>
  ),
  remove: "外す",
});
