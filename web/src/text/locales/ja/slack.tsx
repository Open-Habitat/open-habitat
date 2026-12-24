import { locale } from "../../../i18n";
import { slackText } from "../../slack";

export default locale("ja", slackText, {
  title: "Slack",
  setup: (manifest, apps) => (
    <>
      {manifest}から社内用アプリを作成し、インストールしてください。{apps}
      のページでUser OAuth Tokenをコピーして、ここに貼り付けます。
    </>
  ),
  manifest: "アプリのマニフェスト",
  apps: "OAuth & Permissions",
  token: "SlackのUser OAuth Token",
  verify: "トークンを確認",
  verified: (team, user) =>
    `確認済み：ワークスペース「${team}」、ユーザー「${user}」`,
  workspace: (team, user) => `ワークスペース：${team} · ユーザー：${user}`,
  save: "ワークスペースを接続",
  remove: "接続を解除",
  retryRemove: "接続の解除を再試行",
  pending: "接続が解除されたか確認できていません。",
  saved:
    "ワークスペースを読み取り用に接続しました。Slackのツールは新しい会話で使えます。",
  removed: "Habitatとの接続を解除しました。",
  revoke: (apps) => (
    <>
      Slack側でトークンを取り消すには、アプリの{apps}のページを開いてください。
    </>
  ),
  loading: "Slackの接続を読み込んでいます…",
  unavailable: "現在、Slackを利用できません。",
  denied:
    "Slackがトークンを受け付けませんでした。コピーしたのがUser OAuth Tokenか確認してください。",
  excess:
    "トークンに、許可されている読み取りスコープ以外の権限があります。Slackで余分なスコープを外し、アプリをインストールし直してください。",
  excessNames: (scopes) => `余分なスコープには、${scopes}が含まれます。`,
  missing:
    "トークンにSlackの読み取り権限がありません。アプリのスコープを確認してください。",
  changed:
    "ワークスペースまたはユーザーが変わりました。トークンをもう一度確認してください。",
  different:
    "このワークスペースは、別のSlackユーザーで接続されています。ユーザーを切り替える前に、その接続を解除してください。",
  limit:
    "別のワークスペースを接続する前に、接続中のSlackワークスペースを1つ解除してください。",
  saveUncertain:
    "接続できたか確認できませんでした。状態を確認し、必要に応じて接続し直してください。",
});
