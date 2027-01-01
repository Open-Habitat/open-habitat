import { locale } from "../../../i18n";
import { integrationsSettingsText } from "../../integrationsSettings";

export default locale("ja", integrationsSettingsText, {
  refusals: {
    imap_credentials_rejected:
      "受信サーバー（IMAP）がユーザー名またはパスワードを受け付けませんでした。設定は保存されていません。",
    imap_server_unreachable:
      "受信サーバー（IMAP）に接続できませんでした。サーバー名、ポート、セキュリティを確認してください。設定は保存されていません。",
    smtp_credentials_rejected:
      "送信サーバー（SMTP）がユーザー名またはパスワードを受け付けませんでした。設定は保存されていません。",
    smtp_server_unreachable:
      "送信サーバー（SMTP）に接続できませんでした。サーバー名、ポート、セキュリティを確認してください。設定は保存されていません。",
    credentials_rejected:
      "サーバーがユーザー名またはパスワードを受け付けませんでした。何も保存していません。",
    server_unreachable:
      "サーバーに接続できませんでした。サーバーの名前、ポート、セキュリティの設定を確認してください。何も保存していません。",
    endpoint_rejected:
      "DAVアドレスにカレンダーや連絡先が見つからなかったか、サーバーが別のドメインにリダイレクトしました。アドレスを確認してください。何も保存していません。",
    account_exists: "このアカウントはすでに接続されています。",
    account_missing: "アカウントはもう存在しません。ページを更新します。",
    capability_off:
      "サイトのルールで、これらのアカウントは許可されていません。何も保存していません。",
    provider_unavailable:
      "このサーバーでは、この外部サービス連携を使えません。",
    level_unavailable:
      "このサーバーでは、このアクセスレベルを使えません。別のレベルを選ぶか、使えるようにするよう管理者に依頼してください。",
    redirect_invalid:
      "サインインの最後に開いたアドレスではありません。アドレスバーのアドレス全体を貼り付けてください。",
    quota_insufficient:
      "選んだフォルダがホームディレクトリに収まらなくなりました。いずれかのフォルダを外してください。",
    attempt_active:
      "サインインまたは最初の同期が進行中です。終わるまでお待ちください。",
    attempt_not_found:
      "このサインインは無効になりました。最初からやり直してください。",
    organisation_unavailable:
      "この組織はこのサーバーで許可されていません。サーバーの管理者に確認してください。",
    organisation_required:
      "このアドレスは複数の組織で接続されています。ページを再読み込みし、アカウントのカードからもう一度お試しください。",
  },
  orgUnavailable: (label) =>
    `${label}はこのサーバーで許可されていません。サーバーの管理者に確認してください。`,
  gitea: {
    invalid_address:
      "サーバーのHTTPSアドレスを入力してください。例：https://git.example.org",
    forbidden_destination:
      "このアドレスには接続できません。Giteaサーバー自体のアドレスを入力してください。",
    unreachable:
      "サーバーが応答しません。アドレスと、Habitatからサーバーへのネットワーク接続を確認してください。",
    tls_untrusted:
      "サーバーの証明書を検証できませんでした。管理者が、その認証局を信頼済みに追加する必要があります。",
    redirect_refused:
      "サーバーが別のアドレスにリダイレクトしました。Giteaの最終的なアドレスを入力してください。",
    not_gitea:
      "このアドレスからGiteaの応答がありませんでした。アドレスと、パスがある場合はパスも確認してください。",
    invalid_token:
      "アクセストークンに使われない文字が含まれています。もう一度コピーしてください。",
    token_rejected:
      "トークンが拒否されました。トークンと、Giteaでの読み取り権限を確認してください。",
    insufficient_scope:
      "トークンに、ユーザー情報またはリポジトリの読み取り権限がありません。read:userとwrite:repositoryを付けてください。",
    account_mismatch:
      "このトークンは、この接続とは別のGiteaアカウントのものです。",
    connection_exists:
      "このGiteaアカウントまたはトークンはすでに接続されています。",
    native_conflict:
      "teaの設定に、同じ名前または重複したログインがすでにあります。teaで解消してください。",
    connection_changed: "接続が変更されています。ページを更新します。",
    native_busy:
      "別の変更を処理中です。少し待ってから、もう一度お試しください。",
    write_failed: "設定を保存できませんでした。何も変更していません。",
    provider_unavailable: "このサーバーではGiteaを使えません。",
  },
  giteaAction: {
    clone_running:
      "この接続を使ったクローンが実行中です。停止するか、終わるのを待ってから、もう一度お試しください。",
    helper_conflict:
      "Gitの設定に、このサーバー用の別の認証情報ヘルパーがすでにあります。Habitatはそれを上書きしません。",
    connection_changed: "接続が変更されています。ページを更新します。",
    native_busy:
      "別の変更を処理中です。少し待ってから、もう一度お試しください。",
    unsupported_entry: "このteaのログインは、ここからは変更できません。",
  },
  apple: {
    credentials_rejected:
      "AppleがApple IDとパスワードを受け付けませんでした。Appleアカウント自体のパスワードではなく、App用パスワードを入力したか確認してください。何も保存していません。",
    server_unreachable:
      "Appleに接続できませんでした。しばらくしてからもう一度お試しください。何も保存していません。",
    endpoint_rejected:
      "iCloudからカレンダーまたは連絡先のアドレスを取得できませんでした。何も保存していません。",
    account_exists: "選んだサービスはすでに接続されています。",
  },
  reuse: {
    credentials_rejected:
      "保存されているApp用パスワードは無効になっています。新しいパスワードを作成して、ここに入力してください。何も保存していません。",
    account_missing:
      "保存されているApp用パスワードが見つかりませんでした。ここに入力してください。",
  },
  refused: "リクエストは受け付けられませんでした。何も変更していません。",
  appleRemoved: "Appleアカウントを外しました。",
  removeUncertain:
    "外せたかどうか確認できませんでした。ページを更新します。もう一度試す前に状態を確認してください。",
  cancelUncertain:
    "サインインをキャンセルできたか確認できませんでした。このあとサインインが完了する可能性もあります。このページで状況を確認してください。",
  stopElsewhere:
    "同期は、開始したブラウザのセッションで停止してください。サーバーが自動で再開した最初の同期を停止するには、アカウントを外すしかありません。",
  stopping:
    "同期を停止しています。コピー済みのファイルとサインインは残ります。",
  stopUncertain:
    "停止できたか確認できませんでした。もう一度試す前に状態を確認してください。",
  removedKept: (dirs) =>
    `外しました。${dirs.join("、")}はホームディレクトリに残っています。`,
  removedTrashed: (dirs) =>
    `外しました。${dirs.join("、")}はゴミ箱に移しました。`,
  removed: "外しました。",
  giteaCheckUnread: "Giteaとの接続の確認結果を取得できませんでした。",
  noReply:
    "応答がありませんでした。ページを更新します。もう一度試す前に状態を確認してください。",
  giteaDisconnected:
    "Giteaアカウントの接続を解除しました。クローンしたワークスペースは残っています。必要に応じて、Giteaでもトークンを削除してください。",
  disconnectUncertain:
    "接続を解除できたか確認できませんでした。ページを更新します。もう一度試す前に状態を確認してください。",
  listFailed:
    "外部サービス連携を取得できませんでした。しばらくしてからもう一度お試しください。",
  reading: "ツールから外部サービス連携を読み込んでいます…",
  stale: "状態を確認できませんでした。前回の情報を表示しています。",
});
