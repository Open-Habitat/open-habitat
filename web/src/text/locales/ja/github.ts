import { locale } from "../../../i18n";
import { githubText } from "../../github";

export default locale("ja", githubText, {
  expired: {
    title: "GitHub接続の有効期限が切れたか、取り消されました",
    text: "GitHubがサーバーの認可を受け付けなくなりました。サーバー側では更新できません。再接続してください。GitHubからここに戻ります。通常、確認は求められません。",
    short: "プッシュとghは使えません。サーバー側では認可を更新できません。",
    place:
      "サーバーに保存した認可を、GitHubが受け付けなくなりました。有効期限が切れたか、取り消されています。リポジトリの一覧の取得も、クローンもできません。",
    fix: "再接続",
  },
  disconnected: {
    title: "GitHubに接続していません",
    text: "サーバーにあなたのGitHubのサインイン情報がないため、プッシュ、クローン、ghは使えません。ローカルでの作業と会話は使えます。",
    short: "接続するまで、プッシュとghは使えません。",
    place:
      "サーバーにあなたのGitHubのサインイン情報がないため、リポジトリの一覧を取得できません。",
    fix: "GitHubに接続",
  },
  unreachable: {
    title: "GitHubが応答しません",
    text: "認可は保存されたままです。Habitatがもう一度接続を確認します。ローカルでの作業は続けられます。",
    short: "Habitatがもう一度接続を確認します。",
    place:
      "Habitatがもう一度接続を確認します。リポジトリの一覧を取得できませんでした。",
  },
  oauthTitle: (owner) =>
    `組織${owner}は、このサーバーのGitHubアプリを承認していません`,
  oauthText: (owner) =>
    `組織${owner}は外部アプリのアクセスを制限しているため、その組織のリポジトリではプッシュ、クローン、ghを使えません。GitHubの設定（Authorized OAuth Apps）で承認をリクエストしてください。所有者にリクエストが通知され、承認されるとこの警告は自動で消えます。`,
  oauthShort: (owner) =>
    `組織${owner}の所有者がアプリを承認する必要があります。`,
  oauthPlace: (owner) =>
    `組織${owner}は外部アプリのアクセスを制限しているため、サーバーからその組織のリポジトリが見えません。GitHubの設定で承認をリクエストしてください。組織の所有者にリクエストが通知されます。`,
  oauthFix: "GitHubで承認をリクエスト",
  samlTitle: (owner) => `組織${owner}はシングルサインオンを必須にしています`,
  samlShort: (owner) => `組織${owner}へのGitHubアクセスを再承認してください。`,
  samlSteps: (owner) =>
    `まずGitHubで組織${owner}にサインインしてください。この接続はHabitatのブラウザ画面で更新できません。GitHubがGitHub CLIを示している場合は、ターミナルで「gh auth refresh --hostname github.com」を実行してください。それ以外は、GitHubを接続した場所でアクセスを更新してください。`,
  renew: "GitHubへのアクセスを復旧",
  renewIntro:
    "最初に組織にサインインし、次にHabitatのGitHub接続を更新してください。",
  renewFirst: (owner) => `1. ${owner}にサインイン`,
  renewReturn:
    "GitHubが新しいタブで開きます。サインインしたら、ここに戻ってください。",
  renewSecond: "2. GitHubに進む",
  renewDeviceInstructions:
    "GitHubを開き、これまでと同じアカウントでコードを入力してください。組織名の横にAuthorizeボタンが表示されたら、それも押してください。",
  renewChecking: "Habitatからリポジトリを読み取れるか確認しています…",
  renewReadable: (repo) => `Habitatから${repo}を再び読み取れます。`,
  renewUnreadable: (repo) =>
    `Habitatはまだ${repo}を読み取れません。GitHubでアクセス権を確認してください。`,
  renewUnavailable:
    "GitHubへのアクセスを確認できませんでした。もう一度お試しください。",
  renewFailure: {
    failed:
      "アクセスを復旧できませんでした。Habitatは以前のGitHubサインインを置き換えていません。",
    expired:
      "コードの有効期限が切れました。Habitatは以前のGitHubサインインを置き換えていません。",
    changed:
      "その間にGitHubサインインが変更されました。Habitatはそれを変更していません。",
    wrongAccount:
      "別のGitHubアカウントが選ばれました。以前の接続はそのままです。同じアカウントでもう一度お試しください。",
    unknown:
      "アクセスが復旧したか確認できませんでした。リポジトリをもう一度確認してください。",
  },
});
