import { locale } from "../../../i18n";
import { sshConfigMachinesText } from "../../sshConfigMachines";

export default locale("ja", sshConfigMachinesText, {
  intro:
    "エージェントは、自分のTailscaleネットワークまたは自分のSSH設定を使って、自分のコンピューターにSSHで接続できます。たとえば、設定の確認やファイルを開く作業に使えます。Habitat独自のものは、コンピューターに何もインストールしません。",
  group: "~/.ssh/configで見つかったコンピューター",
  groupIntro: (file) => (
    <>
      エージェントは、これらの接続を<code>ssh &lt;名前&gt;</code>
      ですでに使えます。ここで表示を選ぶと、自分のコンピューターとしてこのページに並びます。Habitatは
      {file}を変更しません。
    </>
  ),
  show: "自分のコンピューターとして表示",
  hide: "隠す",
  unshow: "ページから外す",
  allDone: "見つかった接続は、すべて確認済みです。",
  empty: (file, host) => (
    <>
      {file}には、ほかのコンピューターはありません。{host}
      の行を追加すると、ここに表示されます。
    </>
  ),
  unreadable: (file) => (
    <>
      {file}
      を読み取れませんでした。1
      MB以下の通常のファイルではありません。このページには接続を表示できませんが、エージェントのsshは通常どおり読み取ります。
    </>
  ),
  skipped: (n) => `対象外 ${n}件`,
  why: {
    wildcard: "1台のコンピューターではなくパターン",
    match: "Matchブロックは解釈しません",
    git_service: "コンピューターではなくGitサービス",
    name: "名前をそのままsshに渡せません",
    unreadable: "読み取れませんでした",
    limit: "上限を超えています",
  },
  files: "ファイル：",
  hidden: (n) => `非表示 ${n}件`,
  unhide: "再表示",
  hiddenNote:
    "隠しても、変わるのはこのページの表示だけです。接続は~/.ssh/configにあるため、エージェントは引き続き使えます。",
  unchecked: "未確認",
  check: "接続を確認",
  result: {
    ok: "応答あり",
    offline: "応答なし",
    unresolved: "名前を解決できません",
    hostkey_unknown: "ホストキーが未承認",
    host_key_changed: "ホストキーが変わりました",
    key_rejected: "ログインできません",
    route_unsupported: "ここからは確認できません",
    failed: "確認できませんでした",
  },
  note: {
    ok: (alias) => (
      <>
        パスワードなしで接続できました。エージェントは<code>ssh {alias}</code>
        でこのコンピューターを使います。
      </>
    ),
    offline: (jump) =>
      jump ? (
        <>
          <code>{jump}</code>
          経由で接続しましたが、10秒以内に応答がありませんでした。コンピューターの電源が切れているか、
          {jump}から接続できない可能性があります。
        </>
      ) : (
        <>
          10秒以内に応答がありませんでした。コンピューターの電源が切れているか、別のネットワークにある可能性があります。
        </>
      ),
    unresolved: (host, tailscale) =>
      tailscale ? (
        <>
          <code>{host}</code>
          はTailscaleの名前ですが、サーバーはそのTailscaleネットワークに入っていません。Habitat専用のTailscaleデバイスからは接続できるので、
          <b>コンピューターを追加</b>
          から追加してください。~/.ssh/configのこの行はそのまま残ります。
        </>
      ) : (
        <>
          サーバーから<code>{host}</code>という名前が見つかりません。
        </>
      ),
    hostkey_unknown: (alias) => (
      <>
        コンピューターのホストキーがknown_hostsにないため、エージェントは確認なしでは接続できません。Habitatが代わりにキーを承認することはありません。ターミナルで一度
        <code>ssh {alias}</code>
        を実行し、フィンガープリントをコンピューター側のものと比べてください。
      </>
    ),
    host_key_changed: (alias) => (
      <>
        コンピューターが示したホストキーは、known_hostsにあるものと異なります。Habitatは接続しませんでした。ターミナルで
        <code>ssh {alias}</code>を実行する前に、原因を調べてください。
      </>
    ),
    key_rejected: (missing) =>
      missing ? (
        <>
          コンピューターがログインを受け付けませんでした。キーファイル
          <code>{missing}</code>
          がサーバーにないため、sshはほかのキーだけを試しました。
        </>
      ) : (
        <>
          パスワードやキーのパスフレーズなしでは、コンピューターがログインを受け付けませんでした。エージェントはパスワードを入力できません。
        </>
      ),
    route_unsupported: (alias) => (
      <>
        この接続は、独自のプロキシコマンドまたは複数の中継を経由します。Habitatは、それらによるknown_hostsの変更を防げないため、接続しませんでした。ターミナルで
        <code>ssh {alias}</code>を試してください。
      </>
    ),
    failed: "接続を確認できませんでした。ターミナルでsshを試してください。",
  },
  keyMissing: "キーファイルなし",
  via: (jump) => `${jump}経由`,
  ownCommand: "独自のプロキシコマンド",
  tailscaleName: "Tailscaleの名前",
  address: "アドレス",
  userOnMachine: "接続先のユーザー",
  key: "キー",
  defaultKeys: "sshの既定のキー",
  notOnServer: " · サーバーにありません",
  route: "経路",
  defined: "定義場所",
  forAgent: "エージェント用",
  matchNote:
    "ファイルに、このページでは解釈しないMatchブロックがあります。値は、sshが実際に使うものと異なる場合があります。",
  whatHabitatKnows: "Habitatが把握していること",
  knows: (file) => (
    <>
      この行は自分の{file}
      のものです。Habitatは読み取るだけで、変更はせず、ホストキーの承認もキーの移動もしません。エージェントは、ここに表示される前からこのコンピューターを使えました。このページは、表示と、求められたときの接続確認だけを行います。
    </>
  ),
  errors: {
    unknown_host: "この接続は、もう~/.ssh/configにありません。",
  },
});
