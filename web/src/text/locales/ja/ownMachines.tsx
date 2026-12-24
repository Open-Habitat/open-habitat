import { locale } from "../../../i18n";
import { ownMachinesText } from "../../ownMachines";

export default locale("ja", ownMachinesText, {
  steps: [
    "Tailscale",
    "コンピューター",
    "リモートログイン",
    "キーの行",
    "確認",
  ],
  forever: "取り消すまで",
  days: (n) => `${n}日`,
  pill: {
    active: "接続済み",
    asleep: "応答なし",
    gone: "Tailscaleにありません",
    expired: "期限切れ",
    revoked: "キーが拒否されました",
    changed: "識別情報が変わりました",
  },
  copied: "コピーしました",
  copyFailed: "コピーできませんでした",
  copy: "コピー",
  truthEverything: (user, machine, until, mac) => (
    <>
      <b>
        エージェントは、このコンピューターで、ユーザー{user}
        にできることをすべてできます。
      </b>
      コマンドごとに許可を求めることはありません。アクセスできるのは
      {machine ? machine : "選択したコンピューター"}だけで、
      {until ? `${until}に終了します。` : "取り消すまで有効です。"}
      {mac
        ? "フルディスクアクセスはオフのままなので、デスクトップ、書類、メールは引き続きmacOSが保護します。"
        : ""}
    </>
  ),
  truthRoot: () => (
    <>
      <b>
        サーバーの管理者も、同じ方法でこのコンピューターにアクセスできます。
      </b>
      キーはこのアカウントのホームディレクトリにあり、サーバーの管理者（root）は読み取れます。Habitatでは、これを防げません。
    </>
  ),
  truthCut: (node, until) => (
    <>
      <b>アクセスを確実に断つには、自分のコンピューター側で操作します。</b>
      行を削除するか、リモートログインをオフにするか、自分のTailscaleネットワークから
      {node}を削除してください。
      {until ? `行は${until}に自動でも無効になります。` : ""}
      エージェントは同じユーザーとして動き、キーをコピーしている可能性があるため、Habitatから削除するだけでは不十分です。
    </>
  ),
  removeAsUser: "一般ユーザーの場合は、PowerShellで実行します：",
  removeAsAdmin: "管理者の場合は、管理者として開いたPowerShellで実行します：",
  tsPill: {
    unavailable: "利用できません",
    site_paused: "管理者が一時停止",
    rules_unavailable: "利用制限を確認できませんでした",
    off: "未接続",
    stopped: "停止中",
    login: "サインイン待ち",
    approval: "承認待ち",
    starting: "起動中",
    on: "接続済み",
  },
  nodeIn: (name, tailnet) => `ネットワーク${tailnet}の${name}`,
  tsDesc: "自分のネットワークへのHabitatの接続",
  tsUnavailable:
    "このサーバーでは、まだTailscaleを利用できません。サーバーの管理者が有効にします。自分で何かをインストールする必要はありません。",
  tsPaused:
    "管理者がHabitatのTailscale接続を一時停止しています。保存したコンピューターの一覧と、接続先からSSHキーの登録を外すコマンドは引き続き表示されます。",
  tsRulesUnavailable:
    "Tailscaleの利用制限を確認できませんでした。保存したコンピューターと、SSHキーの登録を外すコマンドは引き続き表示されます。もう一度試すか、管理者に相談してください。",
  tsStopped:
    "Habitat用のTailscaleデバイスは自分のアカウントにありますが、動いていません。",
  start: "起動",
  tsPending: "Tailscaleへのサインインが途中です。",
  continue: "続ける",
  device: "デバイス",
  network: "ネットワーク",
  incoming: "受信接続",
  shieldsUp:
    "ブロック中：自分のネットワークのデバイスから、このサーバーには接続できません",
  shieldsDown:
    "許可されています。Habitatを通さずに、誰かが設定を変更しました。Habitatを自分のネットワークから切断し、もう一度接続してください。",
  disconnectQuestion: (node) => (
    <>
      <b>Habitatを自分のネットワークから切断しますか？</b>
      Habitatは専用のデバイスを停止し、このアカウントからそのキーを、このページからすべてのコンピューターを削除します。デバイス
      {node}
      は、Tailscaleのデバイス一覧で削除するまでそこに残ります。各コンピューターに追加した行は、自分で削除するか期限が切れるまで残ります。
    </>
  ),
  cancel: "キャンセル",
  disconnect: "切断",
  disconnectHabitat: "Habitatを自分のネットワークから切断",
  habitatDevice: "Habitatのデバイス",
  connectionOpen: "接続中",
  expired: (date) => (
    <>
      <b>アクセスは{date}に終了しました。</b>
      コンピューターはこのキーを受け付けなくなりました。アクセスを更新すると、古い行と置き換える新しい行が作られます。
    </>
  ),
  revoked: (until) => (
    <>
      <b>コンピューターがキーを拒否しました。</b>
      {until
        ? `アクセス期限は${until}で、まだ切れていません。`
        : "アクセス期限は切れていません。"}
      コンピューターから行が削除されたか、リモートログインがオフになっていると思われます。自分で行った場合は、ここからもコンピューターを削除してください。
    </>
  ),
  changed: () => (
    <>
      <b>コンピューターの識別情報が、保存されているものと異なります。</b>
      Habitatは接続しません。コンピューターを再インストールした場合は、ここから削除して追加し直してください。そうでない場合、このアドレスで応答しているのはあなたのコンピューターではありません。
    </>
  ),
  machineUnreachable: (name) => `${name}に接続できませんでした。`,
  sshUnreachable: (name) =>
    `${name}はオンラインですが、SSHが応答しませんでした。`,
  asleep:
    "コンピューターがスリープしているか、Tailscaleが終了している可能性があります。頼めば、エージェントがもう一度試します。",
  gone: (name) => (
    <>
      <b>{name}は、もう自分のTailscaleネットワークにありません。</b>
      ネットワークに戻るまで、エージェントは接続できません。
    </>
  ),
  accessEnds: "アクセス期限",
  access: "アクセス",
  untilRevoked: "取り消すまで有効",
  agentOnMachine: "接続先でのエージェント",
  asUser: (user) =>
    `ユーザー${user}として動作し、${user}と同じことがすべて可能`,
  hostKey: "コンピューターの識別情報",
  missingValue: "なし",
  habitatKey: "Habitatのキー",
  inTailscale: "Tailscaleでの状態",
  present: "オンライン",
  lastSeen: (ago) => `最終オンライン：${ago}`,
  offline: "ネットワークにありません",
  forAgent: "エージェント用",
  whatItGives: "この接続でできること",
  howToCut: "コンピューター側でアクセスを断つ方法",
  removeLine: "コンピューターのターミナルで、Habitatの行を削除します：",
  orStop: (os, node) =>
    `または、${
      os === "mac"
        ? "リモートログインをオフにする（システム設定 › 一般 › 共有）"
        : os === "windows"
          ? "OpenSSHサーバーを停止する（管理者のPowerShellで：Stop-Service sshd; Set-Service sshd -StartupType Disabled）"
          : "SSHサーバーを停止する（sudo systemctl disable --now ssh）"
    }か、Tailscaleの管理コンソールでデバイス${node}を削除します。`,
  removeQuestion: (name, until) => (
    <>
      <b>{name}を削除しますか？</b>
      Habitatは、このコンピューターの接続設定と識別情報をあなたのアカウントから削除します。ただし、コンピューターは
      {until ? `${until}まで` : "行を削除するまで"}
      この行を受け付けるため、誰かがキーをコピーしていれば接続できます。コンピューターからも行を削除してください：
    </>
  ),
  removeMachine: "コンピューターを削除",
  check: "接続を確認",
  reconnect: "再接続",
  renew: "アクセスを更新",
  remove: "削除",
  intro:
    "エージェントは、あなたのTailscaleネットワークを通じて、あなたのコンピューターにSSHで接続できます。たとえば、設定の確認やファイルを開く作業に使えます。Habitat独自のものは、コンピューターに何もインストールしません。",
  machines: "コンピューター",
  removed: (name) => (
    <>
      <b>{name}をHabitatから削除しました。</b>
      アクセスを確実に終わらせるため、コンピューターからも行を削除してください：
    </>
  ),
  includeFailed: (file) => (
    <>
      ファイル{file}
      を変更できませんでした（おそらくリンクです）。エージェントが名前でコンピューターを見つけられるように、次の行をファイルの先頭に追加してください：
    </>
  ),
  none: "接続済みのコンピューターはありません。",
  add: "コンピューターを追加",
  addAnother: "別のコンピューターを追加",
  addTime:
    "5分ほどかかります。追加するコンピューターを手元に用意してください。",
  peerLegend: "自分のTailscaleネットワークのコンピューター",
  peerSaved: "追加済み",
  peerNoSsh: "SSHサーバーなし",
  peersNote:
    "この一覧は、自分のTailscaleネットワークから取得しています。目的のコンピューターがない場合は、まだ同じネットワークにサインインしていません。",
  checkOk: () => (
    <>
      <b>コンピューターがキーを受け付けました。</b>
      最後に、コンピューターの識別情報を確認します。
    </>
  ),
  checkRejected: (user, os, dated) => (
    <>
      <b>コンピューターは、まだキーを受け付けていません。</b>
      応答はありますが、キーが拒否されます。コンピューターでユーザー{user}
      としてコマンドを実行し、もう一度確認してください。
      {os === "mac"
        ? `実行済みの場合は、リモートログインでユーザー${user}が許可されているか確認してください。`
        : os === "windows"
          ? `管理者の場合は、管理者用のコマンドを実行してください。${dated ? "実行済みの場合は、OpenSSHのバージョンを確認してください（ssh -V）。この行にはバージョン8.2以降が必要です。" : ""}`
          : ""}
    </>
  ),
  checkOffline: () => (
    <>
      <b>Tailscaleからコンピューターが見えません。</b>
      コンピューターがスリープしているか、Tailscaleが終了していると思われます。
    </>
  ),
  checkNoSsh: (os) => (
    <>
      <b>コンピューターはネットワークにありますが、SSHが応答しません。</b>
      {os === "mac"
        ? "リモートログインをオンにしてください（前のステップ）。"
        : os === "windows"
          ? "OpenSSHサーバーを起動してください（前のステップ）。すでに動いている場合は、Windowsのファイアウォールが接続をブロックしている可能性があります。"
          : "SSHサーバーを起動してください（前のステップ）。"}
    </>
  ),
  checkChanged: () => (
    <>
      <b>コンピューターの識別情報が、保存されているものと異なります。</b>
      Habitatは処理を続けません。
    </>
  ),
  checkFailed: () => (
    <>
      <b>接続できませんでした。</b>
      コンピューターがスリープしていないか確認し、もう一度お試しください。
    </>
  ),
  joined: (name, address) => (
    <>
      <b>Habitatはあなたのネットワークに接続されています。</b>デバイス名は{name}
      （{address}）です。
    </>
  ),
  signInTailscale: (phone) =>
    `サインインして、自分のTailscaleネットワークでHabitatのデバイスを承認してください。自分のコンピューターがすでに接続されていても必要です。${phone ? "" : "スマートフォンでコードを読み取ることもできます。"}`,
  openLogin: "サインインページを開く",
  waitingApproval: "Tailscaleでデバイスが承認されるのを待っています…",
  fetchLogin: "サインイン用リンクを取得",
  loginSoon: "まもなくTailscaleからリンクが届きます。",
  approval:
    "Tailscaleネットワークの管理者によるデバイスの承認が必要です。Tailscaleの管理コンソールで承認すると、この手順が進みます。",
  starting: "Habitatのデバイスを起動しています…",
  joins: () => (
    <>
      Habitatは、<b>あなたの</b>
      Tailscaleネットワークに1台のデバイスとして参加し、エージェントはそのデバイスを通じてあなたのコンピューターに接続します。Habitat独自のネットワークはなく、あなたのネットワークの管理機能へのアクセス権もありません。
    </>
  ),
  connectTailscale: "Tailscaleに接続",
  noAccount:
    "Tailscaleのアカウントがない場合：個人アカウントは無料です（tailscale.com）",
  chooseExisting:
    "ネットワークにコンピューターが見つかりました。追加する自分のコンピューターを選んでください。見つからない場合は、そのコンピューターのTailscale接続を確認してください。",
  installTailscale: (login) =>
    `コンピューターにTailscaleをインストールし、同じアカウント${login ? `（${login}）` : ""}でサインインしてください。そのあと、コンピューターを選びます：`,
  userField: "コンピューターでのユーザー名",
  userHint:
    "エージェントはコンピューターでこのユーザーとして作業し、その権限をすべて持ちます。",
  userInvalid: "ユーザー名が正しくありません。",
  duration: "アクセスの有効期間",
  dated:
    "期限が来ると、コンピューターは自動でキーを受け付けなくなります。行を置き換えると、アクセスを延長できます。",
  undated: "アクセスは、自分のコンピューターで取り消すまで有効です。",
  macSteps: (user) => [
    <>
      Macで<b>システム設定 › 一般 › 共有</b>を開きます。
    </>,
    <>
      <b>リモートログイン</b>をオンにし、横のⓘボタンを開きます。
    </>,
    <>
      <b>アクセスを許可：次のユーザのみ</b>を選び、リストには{user}
      だけを残します。
    </>,
    <>
      <b>リモートユーザのフルディスクアクセスを許可</b>はオフのままにします。
    </>,
  ],
  windowsInstall:
    "Windows標準のOpenSSHサーバーをインストールして起動します。PowerShellを管理者として開き（スタートメニューで右クリック › 管理者として実行）、次を実行します：",
  windowsSettings:
    "設定アプリからもインストールできます：システム › オプション機能 › OpenSSHサーバー。",
  windowsVersion: (command) => (
    <>
      期限付きの行には、OpenSSHのバージョン8.2以降が必要です。バージョンは
      {command}
      で確認できます。Windows
      10に付属のバージョンは、これより古い場合があります。
    </>
  ),
  linuxInstall: "SSHサーバーをインストールして起動します（UbuntuとDebian）：",
  fedora: "Fedoraの場合：",
  makingLine: "行を作成しています…",
  userOnMachine: (user) => `コンピューターのユーザー${user}`,
  administrator: "管理者",
  ordinaryUser: "一般ユーザー",
  windowsAdmin: (file) => (
    <>
      Windowsは、管理者のキーを共有のファイル{file}
      から読み取ります。管理者として開いたPowerShellで、次のコマンドを実行してください。1行を追加し、このアカウントの以前の行を置き換え、ファイルの権限をOpenSSHの要件に合わせて制限します。
    </>
  ),
  windowsUser: (user, file) => (
    <>
      ユーザー{user}
      として、PowerShellで次のコマンドを実行してください。ホームフォルダのファイル
      {file}に1行を追加し、以前のHabitatの行があれば置き換えます。
    </>
  ),
  unixCommand: (_mac, user, file) => (
    <>
      ユーザー{user}
      として、コンピューターのターミナルで次のコマンドを実行してください。ファイル
      {file}に1行を追加し、以前のHabitatの行があれば置き換えます。
    </>
  ),
  lineParts: "行だけを表示し、各部分の意味を確認",
  restrict:
    "ポート、エージェント、画面の転送とターミナルは使えません。コマンドは実行できます。",
  from: (address) =>
    `自分のTailscaleネットワークの、Habitatのアドレス${address}からのみ有効です。`,
  expiry: (date) => `コンピューターは${date}にキーを受け付けなくなります。`,
  keyPart: (file, fingerprint) => (
    <>
      自分のアカウントのキー{file}、フィンガープリントは{fingerprint}です。
    </>
  ),
  mismatch: () => (
    <>
      <b>続けないでください。</b>
      Habitatは何も保存していません。このアドレスで応答しているのは、あなたのコンピューターではありません。正しいコンピューターを選んだか、ネットワークのデバイスが自分のものかを確認してください。
    </>
  ),
  restart: "最初からやり直す",
  verify: (windows) =>
    `Habitatが正しいコンピューターと通信しているか確認します。コンピューター${windows ? "のPowerShell" : ""}で次を実行してください：`,
  sameFingerprint:
    "結果に、次と同じフィンガープリントが表示される必要があります：",
  renewTitle: (peer) => `アクセスを更新：${peer}`,
  stepsLabel: "ステップ",
  back: "戻る",
  close: "閉じる",
  noMatch: "一致しない",
  saveDate: "新しい期限を保存",
  save: "保存",
  matches: "一致したので保存",
  next: "次へ",
  signInAgain: "もう一度サインインしてください。",
  uncertain:
    "変更できたか確認できませんでした。コンピューターの詳細を確認してください。",
  checkUnread: "接続を確認した結果を取得できませんでした。",
  readFailed: "コンピューターの一覧を読み取れませんでした。",
  retry: "再試行",
  reading: "コンピューターを読み込んでいます…",
  unknown: "不明",
  justNow: "たった今",
  minutesAgo: (n) => `${n}分前`,
  hoursAgo: (n) => `${n}時間前`,
  daysAgo: (n) => `${n}日前`,
  errors: {
    tailscale_unavailable: "このサーバーではTailscaleを利用できません。",
    services_unavailable:
      "このサーバーで、自分のアカウントのサービスを起動できませんでした。サーバーの管理者が修正できます。",
    tailscale_off:
      "HabitatはあなたのTailscaleネットワークに接続されていません。",
    peer_missing:
      "このコンピューターは、もう自分のTailscaleネットワークにありません。",
    machine_missing: "このコンピューターは、もうHabitatにありません。",
    machine_exists: "このコンピューターはすでに追加されています。",
    too_many: "追加できるコンピューターの上限に達しています。",
    key_unusable:
      "アカウントのSSHキー~/.ssh/id_ed25519を使えませんでした。パスフレーズで保護されている場合、Habitatでは使えません。",
    host_key_mismatch:
      "コンピューターが示した識別情報が、先ほど比べたものと異なります。何も保存していません。",
    busy: "別の変更を処理中です。しばらくお待ちください。",
    failed: "要求を処理できませんでした。もう一度お試しください。",
  },
});
