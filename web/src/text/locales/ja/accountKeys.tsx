import { locale } from "../../../i18n";
import { accountKeysText } from "../../accountKeys";

export default locale("ja", accountKeysText, {
  sshTitle: "SSH鍵",
  sshGive:
    "組織のサーバーへのアクセスが必要なときは、この行を管理者に渡してください。この行は鍵の公開部分なので、人に渡しても問題ありません。",
  sshCreate: "SSH鍵を作成",
  sshMakes: (file, tool) => (
    <>
      {tool}でファイル{file}（ed25519）を作成します。
    </>
  ),
  ageTitle: "age鍵（SOPS）",
  ageGive:
    "管理者がこのアカウントをシークレットの受信者に追加するときに、これを渡してください。追加後は、自分に権限があるシークレットをエージェントが開けるようになります。",
  ageCreate: "age鍵を作成",
  ageMakes: (file, tool) => (
    <>
      {tool}でファイル{file}を作成します。SOPSは追加の設定なしで見つけます。
    </>
  ),
  forAdmin: "管理者向け",
  sshCheck: (command, fingerprint) => (
    <>
      管理者が受け取った行に対して{command}を実行すると、フィンガープリント
      {fingerprint}
      が表示されます。ここに表示されているものと一致する必要があります。
    </>
  ),
  sshChannel:
    "フィンガープリントは、鍵を送ったのとは別の手段で伝えてください。たとえば電話で読み上げます。",
  ageCheck: (file) => (
    <>
      age鍵には独立したフィンガープリントがありません。管理者は、{file}
      に追加した行を4文字ずつ次の内容と見比べます。
    </>
  ),
  fingerprint: "フィンガープリント",
  algorithm: "種類",
  comment: "コメント",
  privatePart: (file) => (
    <>
      秘密鍵は、アカウント内のファイル{file}
      にあります。表示もダウンロードもされず、アカウントの外に出ることはありません。
    </>
  ),
  intro: (strong) => (
    <>
      このアカウントの公開鍵です。組織の管理者が、サーバーやシークレットへのアクセス権をエージェントに与えるときに必要とします。
      {strong(
        "鍵はエージェントの返信からではなく、このページからコピーしてください。",
      )}
      このページは、アカウントのファイルから直接読み取っています。
    </>
  ),
  key: "鍵",
  fingerprintChanged: "フィンガープリント · 変更あり",
  accountKeys: "アカウントの公開鍵",
  toggle: (title, file, expanded) =>
    `${title} ${file}：${expanded ? "閉じる" : "鍵全体を表示"}`,
  unseenBadge: "新規、未確認",
  createdBadge: "作成したばかり",
  copied: "コピーしました",
  copy: "コピー",
  sendSsh: "管理者に送り、フィンガープリントは別の手段で伝えてください。",
  sendAge: "管理者に送り、行の内容を一緒に見比べてください。",
  copyFailed: "コピーできませんでした。行を開き、鍵を手動で選択してください。",
  unseen: (when) =>
    `この鍵は${when}にアカウントに現れたもので、このページで作成したものではありません。エージェントに作成を頼んだのであれば、問題ありません。頼んでいない場合は、誰にも渡さず、何のために必要なのかをエージェントに確認してください。`,
  recognize: "心当たりがあります",
  none: "このアカウントにはまだ公開鍵がありません。",
  missing: (title) => `${title}がありません`,
  privateStays:
    "秘密鍵はアカウント内に残り、表示されません。既存の鍵が置き換えられることはありません。",
  noTool: (tool) => (
    <>
      このサーバーにはプログラム{tool}
      がないため、ここでは鍵を作成できません。サーバーの管理者に伝えてください。
    </>
  ),
  creating: "作成しています…",
  openHint: "行を開くと、鍵全体と、管理者による確認方法が表示されます。",
  exists:
    "この鍵はすでにアカウントにあり、置き換えていません。鍵を読み込み直しました。",
  toolUnavailable: "このサーバーには、この鍵を作成するプログラムがありません。",
  creationRunning: "別の鍵を作成しています。しばらくお待ちください。",
  uncertain: "鍵を作成できたか確認できませんでした。鍵を読み込み直しました。",
  readFailed: "鍵を読み込めませんでした。もう一度お試しください。",
  retry: "再試行",
  reading: "鍵を読み込んでいます…",
  rereadFailed:
    "鍵を読み込み直せませんでした。前回読み込んだ内容を表示しています。",
  today: (time) => `今日${time}`,
});
