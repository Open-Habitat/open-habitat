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
    text: "認可は保存されたままです。Habitatが接続をもう一度確認します。ローカルでの作業は続けられます。",
    short: "Habitatが接続をもう一度確認します。",
    place:
      "Habitatが接続をもう一度確認します。リポジトリの一覧を取得できませんでした。",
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
  samlText: (owner) =>
    `組織${owner}はSAMLシングルサインオンを使っており、サーバーのGitHub認可がこの組織に対して承認されていません。そのため、その組織のリポジトリではプッシュ、クローン、ghを使えません。GitHubで組織のシングルサインオンにサインインしてから、再接続してください。`,
  samlShort: (owner) =>
    `組織${owner}のシングルサインオンにサインインしてから、再接続してください。`,
  samlPlace: (owner) =>
    `組織${owner}はSAMLシングルサインオンを必須にしていますが、サーバーのGitHub認可ではまだ済んでいません。GitHubで組織のシングルサインオンにサインインしてから、再接続してください。`,
  reconnect: "再接続",
});
