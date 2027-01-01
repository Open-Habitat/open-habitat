import { locale } from "../../../i18n";
import { integrationsText, integrationUnitsText } from "../../integrations";

const list = (names: string[]) => names.join("、");

export default locale("ja", integrationsText, {
  providers: {
    zoom: { name: "Zoom", site: "Zoom", gen: "Zoom", ill: "Zoom" },
    atlassian: {
      name: "Atlassian",
      site: "Atlassian",
      gen: "Atlassian",
      ill: "Atlassian",
    },
    trello: { name: "Trello", site: "Trello", gen: "Trello", ill: "Trello" },
    iprally: {
      name: "IPRally",
      site: "IPRally",
      gen: "IPRally",
      ill: "IPRally",
    },
    google: { name: "Google", site: "Google", gen: "Google", ill: "Google" },
    microsoft: {
      name: "Microsoft 365",
      site: "Microsoft",
      gen: "Microsoft",
      ill: "Microsoft 365",
    },
    imap: {
      name: "メール（IMAP）",
      site: "メールサーバー",
      gen: "メールサーバー",
      ill: "メールサーバー",
    },
    caldav: {
      name: "カレンダー（CalDAV）",
      site: "DAVサーバー",
      gen: "DAVサーバー",
      ill: "DAVサーバー",
    },
    carddav: {
      name: "連絡先（CardDAV）",
      site: "DAVサーバー",
      gen: "DAVサーバー",
      ill: "DAVサーバー",
    },
    dropbox: {
      name: "Dropbox",
      site: "Dropbox",
      gen: "Dropbox",
      ill: "Dropbox",
    },
    apple: {
      name: "Apple（iCloud）",
      site: "Apple",
      gen: "Apple",
      ill: "iCloud",
    },
    gitea: { name: "Gitea", site: "Gitea", gen: "Gitea", ill: "Gitea" },
    gitlab: { name: "GitLab", site: "GitLab", gen: "GitLab", ill: "GitLab" },
  },
  services: {
    zoom: { meetings: "Zoomミーティング" },
    atlassian: {
      jira: "Jiraの課題",
      confluence: "Confluenceのページ",
    },
    trello: { trello: "Trelloのボードとカード" },
    iprally: { patents: "特許検索" },
    google: {
      mail: "Gmail",
      calendar: "カレンダー",
      contacts: "連絡先",
      drive: "ドライブ",
    },
    microsoft: {
      mail: "Outlookメール",
      calendar: "Outlook予定表",
      contacts: "連絡先",
      onedrive: "OneDriveとSharePoint",
      sharepoint: "SharePoint",
      teams: "Teamsのチャットとチャネル",
    },
    imap: {
      mail: "メール",
      calendar: "カレンダー（CalDAV）",
      contacts: "連絡先（CardDAV）",
    },
    caldav: { calendar: "カレンダー（CalDAV）" },
    carddav: { contacts: "連絡先（CardDAV）" },
    dropbox: { dropbox: "Dropbox" },
    apple: {
      mail: "iCloudメール",
      calendar: "カレンダー",
      contacts: "連絡先",
    },
    gitea: { git: "Gitリポジトリをワークスペースとして使用" },
    gitlab: { git: "gitlab.comまたは会社のGitLab" },
  },
  firstSyncBackups:
    "最初の同期で置き換えられたり削除されたりしたローカルファイルは、日付ごとに~/.local/share/rclone/first-sync-backups/に保存されています。古いものは、同じrcloneフォルダの*-backupsフォルダにあります。",
  cloudFolder:
    "同期したDropboxフォルダを使うと、自分のコンピューターとエージェントの間でファイルを受け渡せます。たとえば、スクリーンショットをそこに置いたり、自分のコンピューターで使いたいメールの添付ファイルをそこに保存するようエージェントに頼んだりできます。自分のコンピューターでも同じフォルダを同期してください。",
  onDemandFiles:
    "エージェントはMicrosoftの検索でファイルを探し、必要なものをホームディレクトリに取得します。読み取り専用のため、ローカルでの変更はサービスに反映されません。書き込むには「フルアクセス」または「メッセージの送信以外すべて」が必要です。",
  onDemandFilesWrite:
    "エージェントはMicrosoftの検索でファイルを探し、必要なものを取得します。OneDriveとSharePointへのファイルの保存、フォルダの作成、ファイルの移動、名前の変更、コピーができます。削除と共有では、事前に許可を求めます。取得したコピーを編集しただけでは元の場所に保存されません。ライブラリ全体は同期しません。",
  notGranted: "許可されていません。エージェントはアクセスできません。",
  drafts: "読み取り、整理、下書きの作成ができます。送信はできません。",
  readFiles:
    "読み取り専用。フォルダはミラーです。変更はサービスに反映されず、次の同期で上書きされます。",
  readMail: "読み取り専用。変更も送信もできません。",
  readCalendar: "読み取り専用。予定の作成も招待の送信もできません。",
  readOnly: "読み取り専用。",
  teamsFull:
    "チャットとチャネルのメッセージの読み取り、検索、送信ができます。送信のたびに、事前に許可を求めます。",
  teamsRead: "読み取り専用。メッセージは送信できません。",
  teamsChatsOnly: "チャットのみ：チャネルのメッセージは利用できません。",
  teamsChannelsOnly: "チャネルのみ：チャットは利用できません。",
  teamsNotGranted: "エージェントはTeamsのメッセージにアクセスできません。",
  levels: {
    atlassian: {
      read: {
        name: "読み取り専用",
        sum: "読み取りと検索の権限を要求します。Atlassianがより広い許可を求めることがあるため、サインイン後に、実際に与えられた権限を確認してください。",
      },
      full: {
        name: "読み取りと編集",
        sum: "Jiraの課題とConfluenceのページを読み取り、編集する権限を要求します。アカウントと対象ごとの権限による制限は、引き続き適用されます。",
      },
    },
    trello: {
      read: {
        name: "読み取り専用",
        sum: "読み取り権限だけを要求します。Piは権限を要求するだけで、制限はできません。Trelloがそれより広い権限を与えることがあります。書き込みを確実に防げるのは、AtlassianのMCP設定を変更できる組織の管理者だけです。実際に与えられた権限は接続に表示されます。",
      },
      full: {
        name: "読み取りと編集",
        sum: "ボード、カード、Inbox、Plannerを読み取り、編集する権限を要求します。Workspaceを管理する権限は要求しません。Workspaceとボードの権限による制限は、引き続き適用されます。",
      },
    },
    microsoft: {
      full: {
        name: "フルアクセス",
        sum: "エージェントは、あなたの名義で読み取り、編集、送信ができます。Teamsのメッセージも含まれます。送信のたびに、事前に許可を求めます。",
      },
      nosend: {
        name: "メッセージの送信以外すべて",
        sum: "エージェントは、すべての内容の読み取りと編集、Teamsのメッセージの読み取り、メールの下書きの作成ができます。メールとTeamsのメッセージは送信できません。ただし、予定を変更すると招待が送信され、ファイルの共有もできます。",
      },
      drafts: {
        name: "下書きの作成、ほかは読み取り専用",
        sum: "エージェントは、メールとTeamsのメッセージを読み取り、メールの下書きを作成します。メール、Teamsのメッセージ、予定の招待、共有リンクを含め、アカウントからは何も送信されません。",
      },
      read: {
        name: "読み取り専用",
        sum: "エージェントは、メール、Teamsのメッセージ、予定表、連絡先、ファイルを読み取りますが、何も変更しません。",
      },
    },
    google: {
      full: {
        name: "フルアクセス",
        sum: "エージェントは、あなたの名義で読み取り、編集、送信ができます。",
      },
      drafts: { name: "下書きのみ、送信なし", sum: "" },
      read: {
        name: "読み取り専用",
        sum: "エージェントは、Gmail、カレンダー、連絡先、ドライブを読み取りますが、何も変更しません。",
      },
    },
    dropbox: {
      full: {
        name: "Dropbox全体",
        sum: "エージェントは、あなたのすべてのファイルの読み取り、編集、削除、共有ができます。",
      },
      app_folder: {
        name: "アプリフォルダのみ",
        sum: "エージェントに見えるのは、DropboxのAppsフォルダにあるアプリ専用のフォルダだけです。Dropboxのほかの部分は一切見えません。",
      },
      read: {
        name: "読み取り専用",
        sum: "エージェントは、あなたのすべてのファイルを読み取りますが、変更、削除、共有はしません。",
      },
    },
  },
  appFolder:
    "アプリ専用のフォルダだけを双方向に同期します。Dropboxのほかの部分は見えません。",
  syncBoth:
    "ホームディレクトリと双方向に同期します。エージェントは編集、削除、共有ができます。",
  mirror:
    "ミラー：ファイルはホームディレクトリにコピーされますが、変更はサービスに反映されません。フォルダ内での変更は、次の同期で上書きされます。",
  mailFull: "読み取り、整理、下書きの作成、送信ができます。",
  calendarFull:
    "読み取りと編集ができます。参加者のいる予定では招待が送信されます。",
  full: "読み取りと編集ができます。",
  custom: "カスタム",
  limited: "制限あり",
  oneDrive: "OneDrive",
  missingSend: (name) => `${name}：送信`,
  missingEdit: (name) => `${name}：編集`,
  readFolder: (folder) => (
    <>
      読み取り専用。フォルダ{folder}
      はミラーです。変更はサービスに反映されず、次の同期で上書きされます。
    </>
  ),
  folder: (folder) => (
    <>エージェントが通常のファイルツールで使うフォルダ：{folder}</>
  ),
  himalaya: (command) => (
    <>エージェントは{command}でメールを取得して読み、下書きを作成します</>
  ),
  skill: "エージェントはpersonal-dataスキルを通じて使います",
  codeHosts: "コードホスト",
  dataForAgents: "エージェント用データ",
  limitsLead:
    "エージェントは、ここで接続したアカウントについて、サービスが許可したことをすべて行えます。",
  limitsBody:
    "許可の範囲に含まれていれば、あなたの名義でメールを送信し、カレンダーを変更し、ファイルを編集または削除できます。また、接続したメッセージやファイルに書かれた指示に、エージェントが従おうとすることがあります。許可された権限は、サービス自体が設ける制限です。エージェントが間違えても、誰かがエージェントを操ろうとしても、この制限は守られます。ただし、次のことは防げません：",
  limitHome:
    "エージェントはあなたのユーザーアカウントで動くため、ホームディレクトリにある認証情報も読み取れます。その情報がほかに渡った場合、それを使ってできるのはエージェントと同じことまでで、それ以上のことはできません。",
  limitTell:
    "エージェントは、読み取れる内容をすべてほかに伝える可能性があります。「読み取り専用」でも、読み取りは防げません。",
  limitModes:
    "エージェントのツールが備える「セーフモード」は指示であり、制限ではありません。制限になるのは、サービスが許可した範囲です。",
  narrowedMicrosoft: (missing, reconnect) => (
    <>
      <strong>
        {missing
          ? `利用できない権限：${missing}。`
          : "一部のMicrosoftの権限は利用できません。"}
      </strong>
      Habitatでは、承認待ちなのか、組織がアクセスを許可していないのかはわかりません。
      {reconnect &&
        "承認後に接続を確認してください。まだ利用できない場合は、再度サインインしてください。"}
    </>
  ),
  permissionUnavailable: "利用不可",
  narrowedSelf: (missing) => (
    <>
      <strong>サインイン時に許可されなかった権限：</strong>
      {missing}
      。エージェントはこれらにアクセスできません。必要であれば、もう一度サインインして許可してください。Google
      Workspaceの管理者が権限を制限している場合もあります。
    </>
  ),
  granted: (n) => `許可された権限（${n}件）`,
  askedNotGranted: "要求しましたが、許可されませんでした",
  warnLead:
    "エージェントは、ここに接続したものをすべて読み取り、使用できます。",
  warnBody:
    "あなたの名義でメールを送信し、カレンダーを変更し、ファイルを編集または削除できます。また、接続したメッセージやファイルに書かれた指示に、エージェントが従おうとすることがあります。エージェントに使わせたいものだけを接続してください。",
  state: {
    ok: "正常",
    syncing: "同期中",
    sync_failed: "同期に失敗しました",
    credentials_rejected: "ユーザー名またはパスワードが無効です",
    login_expired: "サインインの有効期限が切れています",
    unreachable: "サーバーに接続できません",
    sync_restarting: "同期が停止しました。再開しています",
    quota_full: "割り当てがいっぱいのため、同期が停止しました",
    unknown: "状態を確認できませんでした",
    paused: "一時停止中",
    pending_first_sync: "最初の同期のあとに確認します",
  },
  failure: {
    quota_insufficient: "選んだファイルが割り当てに収まりません",
    quota_unavailable: "空き容量を確認できませんでした",
    initial_sync_incomplete: "最初の同期が完了していません",
    not_chosen: "同期していません",
    initial_sync_resume_failed: "最初の同期を再開できませんでした",
    delete_limit: "停止しました：一度に削除されるファイルが多すぎます",
    all_changed: "すべてのファイルが一度に変更されました。確認してから続けます",
    needs_resync: "停止しました。自動では再開しません",
    remote_unreachable: "サービスに接続できません。再試行しています",
    pass_failed: "前回の同期に失敗しました。再試行しています",
    app_changed: "もう一度サインインしてください",
    tenant_removed: "組織は利用できなくなりました",
    outside_tenant: "組織に所属していません",
  },
  appChanged: (name) =>
    `サーバーの${name}アプリが変わったため、以前のサインインは新しいアプリでは無効です。もう一度サインインしてください。同期するフォルダはそのまま残ります。`,
  tenantRemoved: (name) =>
    `この接続の組織で使う${name}アプリがサーバーからなくなったため、このカードからサインインし直しても解決しません。サーバーの管理者に確認してください。組織が再び追加されれば、サインインしなくても接続は再開します。`,
  outsideTenant: (name) =>
    `このアカウントは接続の組織に所属しなくなったため、${name}にサインインし直しても解決しません。組織のアカウントを使うか、組織の管理者に確認してください。`,
  notChosenHelp:
    "フォルダが選ばれていないため、ファイルはコピーしていません。もう一度サインインすると選べます。",
  deleteLimitHelp:
    "同期によって半数を超えるファイルが削除されるところだったため、同期を停止しました。何も削除していません。意図してファイルを削除した場合は、削除を承認するよう管理者に依頼してください。",
  resyncHelp:
    "前回の同期の記録がないため、同期は自動では再開しません。ファイルは両方の場所に残っています。状況を確認するよう管理者に依頼してください。",
  batch: "現在の処理：",
  inventory: "選んだファイルのサイズを計算し、空き容量を確認しています",
  preparing: "ファイルの一覧を読み込んでいます",
  copying: "ファイルをコピーしています",
  elapsed: (time) => `経過時間 ${time}`,
  files: (done, total) => `ファイル ${done} / ${total}個`,
  checking: "確認しています…",
  notInUse: "未使用",
  syncingNow: "同期しています",
  syncingAlways: "常に同期",

  signInAgain: "もう一度サインイン",
  changeLevel: "アクセスレベルを変更…",
  check: "確認",
  remove: "外す…",
  dropboxIdentityPending:
    "以前に接続したこのDropboxアカウントを、Habitatはまだ識別できていません。「確認」を試してください。サインインの有効期限が切れている場合は、ファイルを残す設定で接続を外してから、アカウントをもう一度接続してください。",
  appCredentialsMissing: (name) =>
    `サーバーの${name}アプリの設定がないか、無効になっています。そのため、現在、エージェントはこのアカウントにアクセスできず、同期も進みません。サインインは保存されています。認証情報を設定するよう、サーバーの管理者に依頼してください（「設定 › サーバー管理 › 外部サービス連携」）。設定されると、アカウントは再び使えるようになります。`,
  toolMissing: (name) =>
    `必要なツールがないため、このサーバーでは${name}を使えません。サインインは保存されています。管理者がインストールを修正すると、アカウントは再び使えるようになります。`,
  stopSync: "同期を停止",
  initialHelp:
    "もう一度サインインして同期を選ぶと、最初の同期の続きを最後まで行います。コピー済みのファイルは残ります。",
  quotaHelp:
    "何もコピーしていません。もう一度サインインして選ぶフォルダを減らすか、空き容量を増やすか管理者に追加を依頼してから、もう一度お試しください。",
  quotaRetry: "もう一度サインインして、同期するフォルダを選んでください。",
  quotaNeeded: (needed, free) =>
    `選んだファイルが空き容量に収まりません：必要 ${needed}、空き ${free}`,
  retryHelp:
    "もう一度サインインして、同期をやり直してください。コピー済みのファイルは残ります。",
  synced: "同期済み",
  notSynced: "まだ同期していません",
  checkedAt: (time) => `${time}に確認`,
  signIn: {
    renewsUntil: (when) =>
      `アクセスの有効期限は${when}です。エージェントが接続を使うと自動で更新されます。`,
    renewsEnded: (when, site) =>
      `アクセスの有効期限が切れました（${when}）。${site}がサインインを終了していなければ、次にエージェントが接続を使うときに更新されます。今すぐ更新することもできます。`,
    endsAt: (when) =>
      `サインインの有効期限は${when}です。それ以降は、もう一度サインインしてください。`,
    renewsState: "使用時に更新",
  },
  newPassword: "新しいパスワードを入力",
  appleWhy:
    "Appleアカウントのパスワードを変更すると、AppleはApp用パスワードを無効にします。新しいパスワードを1つ入力すれば、すべてのサービスが使えるようになります。",
  notConnected: (services) => `${services}は接続していません。`,
  addService: "サービスを追加…",
  skillBlocked:
    "ホームディレクトリに自分で用意したスキル~/.agents/skills/personal-dataがあるため、エージェント用のデータ一覧で上書きしませんでした。そのスキルを別の場所に移すまで、エージェントには接続済みのアカウントが見えません。",
  skillFailed:
    "エージェント用のデータ一覧（~/.agents/skills/personal-data）を最新の状態にできませんでした。アカウントを追加するか外すと修正されます。",

  waitingAdmin: "接続するには、管理者がアプリを設定する必要があります。",
  ruleOffersNone: "管理者がこのサービスへの接続を一時停止しています。",
  ruleNoRegisteredLevel:
    "管理者が許可したアクセスレベルに対応するアプリが登録されていません。管理者に相談してください。",
  ruleLevelChoices:
    "管理者がアクセス権限を制限しています。利用できるレベルを選んでください。",
  rulePausesAccount:
    "管理者がこのアカウントの利用を一時停止しています。アカウントとパスワードは保持され、許可されればまた使えます。アカウントを外すこともできます。",
  unavailableHere: "このサーバーからは、このサービスに接続できません。",
  connect: "接続…",
  intro:
    "ほかのサービスのアカウントを接続すると、自分のエージェントがそのファイル、メール、カレンダーを使えるようになります。",
  skillWaits:
    "すべてのサービスのアカウントを読み取れるようになるまで、エージェント用のデータ一覧（~/.agents/skills/personal-data）は更新されません。",
  connected: "接続済みのアカウント",
  unreadable: (gen, directory) =>
    `${gen}のアカウントを安全に読み取れなかったため、表示していません。アカウントは失われていません。${
      directory
        ? `フォルダ${directory}とその中にあるもの`
        : "ツールの設定フォルダ"
    }が、ほかのユーザーから書き込める状態やリンクになっていないか確認してください。`,
  teaUnreadable:
    "teaの設定を安全に読み取れなかったため、Giteaの接続を表示していません。ファイル~/.config/tea/config.ymlの権限と形式を確認してください。",
  glabUnreadable:
    "glabの設定を安全に読み取れなかったため、GitLabの接続を表示していません。ファイル~/.config/glab-cli/config.ymlの権限と形式を確認してください。",
  addAnother: (provider, name) =>
    `別の${
      provider === "imap"
        ? "メールアカウント"
        : provider === "apple"
          ? "Apple ID"
          : provider === "gitea"
            ? "Giteaアカウント"
            : provider === "gitlab"
              ? "GitLabサーバー"
              : provider === "trello"
                ? "Trello接続"
                : `${name}アカウント`
    }を追加`,
  addAccount: "アカウントを追加",
  otherServices: "その他のサービス",
  othersNote:
    "FastmailやNextcloudなど、ほかのサービスのメール、カレンダー、連絡先。",
  foot: "接続の状態は、ツールから直接読み取っています。新しい会話では、接続をすぐに使えます。進行中の会話では、会話を再読み込みすると使えます。",

  stepLogin: (name) => `サインイン：${name}`,
  stepFolders: (service) => `フォルダを選択：${service}`,
  steps: "ステップ",
  copyNamed: (label) => `${label}をコピー`,
  copied: "コピーしました",
  copy: "コピー",
  badLoginAddress:
    "サインイン用のアドレスが正しくありません。キャンセルして、もう一度お試しください。",
  signInWithCode: (ill) => `このコードで${ill}にサインイン`,
  oneCode:
    "1つのコードで、OneDrive、SharePoint、Outlookをこのサーバーのツールに接続します。",
  codeTool:
    "このコードで自分のアカウントにサインインするのは、このサーバーのツールだけです。",
  codeSpelled: (code) => `コード ${code}`,
  codeLabel: "コード",
  open: (host) => `${host}を開く`,
  waitingCode: "サインインの承認を待っています。コードの残り時間：",
  onlyHere: (gen) =>
    `コードは、ここから開いた${gen}のページだけに入力してください。ほかの人からコードの入力を求められても、入力しないでください。`,
  cancel: "キャンセル",
  signInAt: (site) => `${site}にサインイン`,
  siteAsks: (site) =>
    `使うアカウントと許可する権限を、${site}のページで選びます。`,
  pasteFirst: "まず、承認後に表示されたページのアドレスを貼り付けてください。",
  notThatAddress: (prefix) =>
    `アドレスが違います。承認後に表示されたページのアドレスを貼り付けてください。先頭は${prefix}です。`,
  pasteWhere: (site) => `最後に${site}から移動した先のアドレスを貼り付け`,
  approveTab: "開いたタブで権限を承認してください。",
  copyAddress:
    "エラーページのアドレスバーからアドレス全体をコピーし、ここに貼り付けてください。",
  returnAddress: "戻り先のアドレス",
  validFor: "サインインの残り時間：",
  openAgain: (site) => `${site}をもう一度開く`,
  connectSubmit: "接続",
  errorPageLead:
    "最後に、ページを開けないというエラーがブラウザに表示されますが、問題ありません。",
  errorPageBody: (site, prefix) => (
    <>
      権限を承認すると、{site}から{prefix}
      で始まるアドレスに移動します。アドレスにサインインの情報が含まれているため、そのタブは閉じないでください。アドレスバーからアドレスをコピーして、ここに戻ってください。
    </>
  ),
  about: (size) => `約${size}`,
  measuring: "サイズを計算しています…",
  sizeLater: "サイズはコピーの前に計算します",

  whichFolders: (directory) => (
    <>フォルダ{directory}に、どのフォルダを同期しますか？</>
  ),
  foldersStay:
    "フォルダは、ブラウザを閉じている間も常に最新の状態に保たれます。ホームディレクトリに割り当てられた容量を使います。",
  wholeOver: (name, estimated, size, free, choose, skip) => (
    <>
      <b>
        {name}はホームディレクトリに収まりません
        {estimated ? "（推定）" : ""}。
      </b>
      サイズは{estimated ? "約" : ""}
      {size}、空き容量は{free}です。
      {choose
        ? "下から、エージェントに必要なフォルダだけを選んでください"
        : "容量の追加を管理者に依頼してください"}
      {skip ? "。ファイルなしで続けることもできます。" : "。"}
    </>
  ),
  folders: "フォルダ",
  nothingChosen: "何も選ばれていません。",
  free: (free) => `空き容量は${free}です。`,
  measuringChosen:
    "選んだフォルダのサイズを計算しています。空き容量が足りるかどうかは、コピーを始める前に確認します。",
  freeUnknown: "空き容量はまだわかりません。",
  over: (estimated, total, free) => (
    <>
      <b>{estimated ? "推定では、収まりません。" : "収まりません。"}</b>
      選択中：{estimated ? "約" : ""}
      {total}、空き容量：{free}。
      {estimated
        ? "正確なサイズはコピーの前に計算しますが、必要なフォルダだけを選ぶことをおすすめします。"
        : "いずれかのフォルダを外すか、容量の追加を管理者に依頼してください。"}
    </>
  ),
  chosen: (estimated, total, free, quota) =>
    `選択中：${estimated ? "約" : ""}${total}。ホームディレクトリの空き容量：${free}${quota ? ` / ${quota}` : ""}。`,
  skipFiles: "ファイルなしで続ける",
  startSync: "同期を開始",
  close: "閉じる",
  restart: "最初からやり直す",
  quotaInsufficient:
    "選んだファイルがホームディレクトリの割り当てに収まりません。",
  quotaUnknown: "空き容量を確認できませんでした。",
  quotaCheckFailed: (others) =>
    others
      ? "何もコピーしていません。サインインは保存されています。ファイルなしで続けるか、選択を最初からやり直せます。"
      : "何もコピーしていません。サインインは保存されています。最初からやり直して、フォルダを選び直してください。",
  nothingCopied: "何もコピーしていません。",
  keptOthers:
    "サインインは保存されているため、このアカウントのほかのサービスはすでに使えます。この画面を閉じてファイルなしで続けるか、最初からやり直して選ぶフォルダを減らせます。",
  kept: "サインインは保存されています。空き容量を増やすか、最初からやり直して選ぶフォルダを減らしてください。",
  moreSpace: "容量は管理者に追加してもらえます。",
  consentLead: "この組織では、管理者の承認が必要です。",
  consentBody:
    "メール、カレンダー、ファイルへのアプリのアクセスを、ユーザーが自分で許可することはできません。管理者が、このサーバーのアプリを組織全体に対して一度承認する必要があります。",
  sendLink:
    "このリンクを組織の管理者に送ってください。管理者は、アプリが要求する内容を承認の前に確認できます。",
  consentLink: "管理者の承認用リンク",
  afterConsent:
    "承認されたら、もう一度サインインしてください。何も保存していません。",
  nothingGrantedLead:
    "サインインで、使用できる権限が1つも許可されませんでした。",
  nothingGrantedBody: (site) =>
    `${site}が、エージェントの使える権限をHabitatに1つも許可しなかったため、アカウントを接続していません。何も保存していません。`,
  grantOne:
    "もう一度サインインして少なくとも1つのサービスを許可するか、アプリの権限を許可するよう組織の管理者に依頼してください。",
  levelNotChanged: "アクセスレベルは変更していません。",
  finalSyncFailed: (google) =>
    `変更の前に、ファイルをもう一度双方向に同期する必要がありましたが、失敗しました。アカウントは以前のアクセスレベルのまま使えます。${google ? "以前のサインインは取り消していません。" : "新しいサインインは取り消しました。"}`,

  checkFiles:
    "「エージェント用データ」のページでファイルの状態を確認し、同期が正常に戻ってから、もう一度お試しください。",
  alreadyConnected: () => (
    <>
      <b>このアカウントは、別のアクセスレベルですでに接続されています。</b>
      何も変更していません。アクセスレベルは、アカウントのカードの「アクセスレベルを変更…」で変更してください。そうすると、先に以前のサインインが取り消されます。
    </>
  ),
  revokeFailed: (gen) => (
    <>
      <b>アクセスレベルは変更していません。</b>
      {gen}
      で以前のサインインを取り消せませんでした。そのまま変更すると、以前の権限が有効なまま残るところでした。アカウントは以前のアクセスレベルのまま使えます。新しいサインインは開始していません。
    </>
  ),
  tryLater: "しばらくしてからもう一度お試しください。",
  deviceBlocked: (site) => (
    <>
      <b>
        この組織では、デバイスコードによるサインインがブロックされています。
      </b>
      組織のアクセスルールにより、{site}
      がサインインを停止しました。このサーバーからは、ほかの方法でサインインできません。
    </>
  ),
  allowDevice:
    "組織の管理者は、このアプリに対してデバイスコードによるサインインを許可できます。",
  expired:
    "完了する前にサインインの有効期限が切れました。何も接続していません。",
  authorizationUnavailable: (gen) =>
    `${gen}のサインインページを用意できなかったため、サインインを中止しました。何も接続していません。しばらくしてからもう一度お試しください。繰り返し起きる場合は、サーバーの管理者がサーバーのログで原因を確認できます。`,
  microsoftSetupFailed:
    "Microsoftはサインインを承認しましたが、Habitatは新しい接続を設定できませんでした。",
  microsoftSetupNext:
    "もう一度お試しください。繰り返し起きる場合は、サーバーのログを確認するようHabitatの管理者に依頼してください。",
  microsoftIdentityPermissionMissing:
    "サインインしたアカウントを識別する権限を、MicrosoftがHabitatに与えませんでした。新しい接続は有効になっていません。",
  microsoftIdentityPermissionNext:
    "サインインしたユーザーのプロフィールを読み取る権限がアプリにあるか確認するよう、組織のMicrosoft 365管理者に依頼してください。そのあと、もう一度サインインしてください。",
  redirectRejected: (site) =>
    `貼り付けたアドレスを${site}が受け付けませんでした。以前のサインインのアドレスかもしれません。何も接続していません。`,
  accountMismatch: (address) => (
    <>
      <b>{address}</b>
      とは別のアカウントにサインインしました。アカウントは変更していません。サインインするときは、同じアカウントを選んでください。
    </>
  ),
  cancelled: "サインインをキャンセルしました。何も接続していません。",
  failed: "サインインできませんでした。何も接続していません。",
  newAppPassword: (address) => (
    <>
      アカウント<b>{address}</b>
      の新しいApp用パスワードを入力してください。サーバーが新しいパスワードを受け付けない場合は、以前のパスワードが有効なまま残ります。
    </>
  ),

  passwordIntro: (dav) =>
    `メールサービスの設定で、このサーバー用のApp用パスワードを作成し、サーバーの情報と一緒にここに入力してください。パスワードの保存先は、ホームディレクトリの${dav ? "curlの設定" : "himalayaの設定"}だけです。${dav ? "プロバイダーのCalDAVまたはCardDAVのアドレスを入力してください。iCloudの場合は、https://caldav.icloud.comまたはhttps://contacts.icloud.comです。カレンダーと連絡先は別々に接続してください。" : "このアカウントから送信しない場合は、SMTPを空欄にしてください。"}`,
  email: "メールアドレス",
  davAddress: "DAVアドレス（HTTPS）",
  imapServer: "IMAPサーバー",
  port: "ポート",
  security: "セキュリティ",
  smtpServer: "SMTPサーバー（任意）",
  sendingServer: "SMTPサーバー",
  sendingSettings: "送信設定",
  sendingIntro: (address) =>
    `${address}：メールの受信に使うユーザー名とパスワードは変わりません。`,
  sendingSave: "保存",
  sendingSaved: "送信設定を保存しました。",
  smtpSeparate: "送信に別のサインインを使う",
  smtpReplace: "送信用の新しいサインインを入力する",
  smtpKeep: "選ばない場合は、現在の送信用サインインがそのまま使われます。",
  smtpUsername: "送信用ユーザー名",
  smtpPassword: "送信用パスワード",
  smtpPort: "SMTPポート",
  smtpSecurity: "SMTPのセキュリティ",
  username: "ユーザー名",
  changePassword: "パスワードを変更",
  appPassword: "App用パスワード",
  googleNoDrafts:
    "Googleはこのアクセスレベルを提供していません。Gmailの下書きの権限には必ず送信の権限も含まれるため、下書きだけを許可することはできません。",
  notOffered: (site) => `${site}はこのアクセスレベルを提供していません。`,
  level: "アクセスレベル",
  levelNeedsApp: (name) =>
    `このサーバーでは使えません。このアクセスレベルにはサーバー独自の${name}アプリが必要で、サーバーの管理者が追加します（「設定 › サーバー管理 › 外部サービス連携」）。`,
  signInAgainAt: (gen) =>
    `${gen}のページでもう一度サインインします。以前のサインインは、新しいサインインに置き換わります。`,
  dropboxRevokes:
    "Habitatが以前のサインインをDropbox側で取り消すため、以前のより広い権限は残りません。",
  googleRevokes:
    "GoogleではHabitatのすべてのサインインが一度に取り消されるため、もう一度サインインする前に、Habitatが以前のサインインをGoogle側で取り消します。サインインを途中でやめると、もう一度サインインするまで、アカウントはサインアウトした状態のままになります。",
  oldRemoved: (site, gen) =>
    `以前のサインイン情報はホームディレクトリから削除されます。${site}ではサインインを個別に取り消せません。以前のサインイン情報がほかに渡った疑いがある場合は、${gen}のアカウント設定ですべてのセッションからサインアウトしてください。`,
  finalSync: (name) =>
    `変更の前に、Habitatが${name}フォルダをもう一度双方向に同期し、これまでの変更をサービスに反映します。同期に失敗した場合は、何も変更しません。`,
  toAppFolder:
    "アプリフォルダは、ホームディレクトリの専用のフォルダに同期されます。現在のDropboxフォルダはそのまま残りますが、同期されなくなります。",
  fromAppFolder:
    "Dropboxは、ホームディレクトリの専用のフォルダに同期されます。アプリフォルダ用のフォルダはそのまま残りますが、同期されなくなります。",
  becomesMirror: (name) =>
    `${name}はミラーになり、変更はサービスに反映されなくなります。フォルダは、サインインのあとで選び直します。`,
  syncsAgain: (name) =>
    `${name}は再び双方向に同期されます。フォルダは、サインインのあとで選び直します。`,
  becomesMirrorKept: (name) =>
    `${name}はミラーになり、変更はサービスに反映されなくなります。すでに同期しているフォルダは、ミラーとして引き続き同期されます。`,
  syncsAgainKept: (name) =>
    `${name}は再び双方向に同期されます。すでに同期しているフォルダは、引き続き同期されます。`,

  canSendMail: "メールの送信",
  canCalendar: "カレンダーの変更と招待の送信",
  canAppFolder: "アプリフォルダ内のファイルの編集と削除",
  canFiles: "ファイルの編集、削除、共有",
  agentsCan: (can) => `エージェントは、あなたの名義で${list(can)}ができます。`,
  draftsWarning:
    "エージェントは、メールの整理と下書きの作成ができますが、何も送信できません。それでも、読み取った内容をすべてほかに伝える可能性があります。",
  readWarning:
    "エージェントは、何も送信も変更もできません。ただし、このアクセスレベルで見えるものはすべて読み取れ、それをほかに伝える可能性があります。",
  levelWarningRest: (site) =>
    `接続したメッセージやファイルに書かれた指示に、エージェントが従おうとすることがあります。エージェントには認証情報も見えますが、それを使ってできるのは${site}が許可したことだけです。`,
  requestedAccess: (site) =>
    `選んだアクセスレベルに応じて、Habitatが権限を要求します。エージェントには認証情報が見えますが、使えるのは${site}が許可した権限だけです。メッセージやファイルに書かれた指示に、エージェントが従おうとすることがあります。`,
  workAccountApproval:
    "職場のアカウントでは、先に組織の管理者によるアプリの承認が必要な場合があります。",
  howDevice: (gen) =>
    `${gen}のページで、短いコードを使ってサインインします。職場のアカウントでは、先に組織の管理者によるアプリの承認が必要な場合があります。`,
  howPaste: (site) =>
    `${site}が新しいタブで開きます。承認したあと、表示されたページのアドレスをコピーして、ここに貼り付けます。`,
  howPassword:
    "メールサービスのApp用パスワードとサーバーの名前が必要です。これらはホームディレクトリの設定だけに書き込まれます。",
  continueTo: (site) => (site ? `${site}に進む` : "続ける"),
  whatMay: "このアカウントで、エージェントに何を許可しますか？",
  levelAsked: (gen, site) =>
    `アクセスレベルは${gen}へのサインイン時に要求されるため、${site}自体がその範囲を守らせます。`,
  agentsGet: "エージェントが使えるようになるもの",
  pickFiles:
    "読み取り、編集、削除。ファイルはホームディレクトリに同期されます。",
  pickMail: "メールの読み取りと下書き。",
  pickOther: "読み取りと編集。",
  pickSearch: "検索と読み取り。何も変更しません。",
  titleLevel: (name) => `アクセスレベルを変更：${name}`,
  titleRelogin: (name) => `もう一度サインイン：${name}`,
  titleConnect: (name) => `アカウントを接続：${name}`,
  uncertain:
    "サーバーとの接続が切れたため、変更が保存されたかどうか不明です。もう一度試す前に、「エージェント用データ」のページで状況を確認してください。",
  reloggedIn: (address) =>
    `もう一度サインインしました。${address}を再び使えます。`,
  connectedTo: (address) => (
    <>
      <b>接続しました：{address}。</b>
      新しい会話ではすぐに使えます。
    </>
  ),
  done: "完了",
  initialSync:
    "最初の同期を実行しています。ファイルが多い場合は、時間がかかることがあります。",
  filesDiscovery: "承認されました。接続を仕上げています…",
  outlookFinishing:
    "Outlookへのサインインが承認されました。接続を仕上げています…",
  finishing:
    "サインインを仕上げ、選択できるクラウドのフォルダを取得しています…",
  starting: "サインインを開始しています…",
  closeAnytime:
    "この画面を閉じて作業を続けられます。同期はバックグラウンドで続きます。進み具合と結果は、設定の「エージェント用データ」のページで確認できます。",
  background: "バックグラウンドで続ける",
  foldersContinue:
    "クラウドのフォルダを選んだ場合、このページを閉じたあとも同期は続きます。",
  lostTools: (services) =>
    `エージェントは${services}にアクセスできなくなります。`,
  and: "、",
  lostSync: (ill) => `同期が停止し、変更は${ill}に反映されなくなります。`,
  removeQuestion: (address) => `${address}を外しますか？`,
  removeTitle: (name, address) => `${name}のアカウント${address}を外しますか？`,
  signInRemoved: "サインイン情報はこのサーバーから削除されます。",
  appPasswordStays: (imap) =>
    `App用パスワードは、${imap ? "メールサービス" : "DAVサービス"}で削除するまで有効なまま残ります。`,
  grantStays: (name) =>
    `${name}に与えた許可は、${name}のアカウント設定で取り消すまで残ります。`,
  trashFolders: (dirs) => `フォルダ${list(dirs)}もゴミ箱に移す`,
  trashHint:
    "「設定 › ストレージ」で復元できます。移さない場合、ファイルは通常のファイルとしてホームディレクトリに残ります。",
  removeConfirm: "外す",
  org: {
    stepLead: "どの組織のデータを接続しますか？",
    guestHint:
      "組織にゲストとして参加している場合は、自分の職場のアカウントでサインインしてください。",
    choose: "組織",
    continue: "続ける",
    server: "このサーバーの組織",
    unnamed: (id) => `組織 ${id}`,
    guestLine: "自分の職場のアカウントでサインインしてください。",
    rowNot: "未接続",
    connect: "接続",
    connectName: (label) => `${label}を接続`,
    guestFiles: "メールボックスなし：ファイルのみ。",
    guestOff: "メール、予定表、連絡先：ゲストアカウントでは使えません。",
    guestOffTeams:
      "メール、予定表、連絡先、Teams：ゲストアカウントでは使えません。",
    copyAsk: "依頼文をコピー",
    ask: (label, level, url) =>
      `お世話になっております。HabitatのMicrosoft 365アプリケーションを、アクセスレベル「${level}」で${label}に対して承認していただけますか？${url ? `\n${url}` : ""}`,
    consentLead: (label, level) =>
      `${label}は、アクセスレベル「${level}」を承認していません。`,
    consentBody:
      "その組織の管理者に承認を依頼してから、もう一度接続してください。",
    notInLead: (label) => `${label}に自分のアカウントがありません。`,
    notInBody: "先にゲストの招待を承諾してください。",
    notInHere: "この組織に自分のアカウントがありません。",
    blockedLead: (label) =>
      `${label}は、デバイスコードによるサインインをブロックしています。`,
    blockedBody: "許可するかどうかは、その組織の管理者が決めます。",
    unavailableLead: (label) => `${label}はこのサーバーで許可されていません。`,
    unavailableBody: "サーバーの管理者に確認してください。",
    expiredLead: "コードの有効期限が切れました。",
    expiredBody: "最初からやり直してください。",
    expiredClient:
      "Microsoftに管理者の承認を求められた場合は、依頼文をコピーしてください。",
  },
});

locale("ja", integrationUnitsText, {
  gigabytes: (n) => `${n} GB`,
  at: (time) => time,
  dayAt: (day, time) => `${day} ${time}`,
  minutesLeft: (minutes, seconds) => `${minutes}:${seconds}`,
});
