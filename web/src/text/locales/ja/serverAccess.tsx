import { locale } from "../../../i18n";
import { serverAccessText } from "../../serverAccess";

export default locale("ja", serverAccessText, {
  githubId: (id) => `GitHub ID ${id}`,
  noLogin: "GitHubのユーザー名を取得できません",
  localPerson: "パスキーのユーザー",
  organisationPerson: "組織のアカウント",
  uncertain: "状態不明",
  pending: {
    remove: "削除しています · サーバーの応答待ち",
    restore: "復元しています · サーバーの応答待ち",
    add: "追加しています · サーバーの応答待ち",
    grant: "管理者にしています · サーバーの応答待ち",
    revoke: "管理者から外しています · サーバーの応答待ち",
    forget: "確認済みにしています · サーバーの応答待ち",
    "remove-person": "ユーザーを削除しています · サーバーの応答待ち",
    "cancel-removal": "削除を取り消しています · サーバーの応答待ち",
  },
  removing: "削除が未完了",
  noAccess: "アクセス権なし",
  removed: "アクセス権を削除済み",
  adminFromFirst: "最初のサインインから管理者",
  notSignedIn: "未サインイン",
  admin: "管理者",
  user: "ユーザー",
  allowedOn: (day) => `${day}に許可`,
  lastSeen: (day) => `最終アクセス ${day}`,
  adminFromServer: "サーバーの設定による管理者",
  namedOn: (day) => `${day}に管理者に指定、最初のサインインから有効`,
  adminSince: (day) => `${day}から管理者`,
  you: "自分",
  removedOn: (day) => `${day}に削除`,
  left: {
    no_access: "アクセス権なし",
    check_failed: "未確認",
    unknown: "応答なし",
  },
  aiKey: {
    seeded: "AIキーを渡しました",
    already_present: "本人のAIキー",
    failed: "AIキーを渡せませんでした",
    unknown: "AIキー：応答なし",
  },
  defaults: (done, total, preselected) =>
    `既定のリポジトリ${done}/${total}個${preselected ? "を提示" : ""}`,
  missingRepos: (n) => `既定のリポジトリが${n}個ありません`,
  dName: "名前",
  dGithub: "GitHub",
  dUnix: "Unixアカウント",
  dRole: "役割",
  dAccess: "アクセス権",
  dLastSeen: "最終アクセス",
  dOnboarding: "初期設定",
  dAiKey: "AIキー",
  dHome: "ホームディレクトリ",
  refresh: "更新",
  fromServer: "サーバーの設定による",
  restore: "アクセス権を復元",
  restoreNamed: (who) => `${who}のアクセス権を復元`,
  removeNamed: (who) => `${who}を削除…`,
  removeEllipsis: "削除…",
  removeAccess: "アクセス権を削除",
  removeAllowed: "許可リストから外す",
  actionsNamed: (who) => `${who}の操作`,
  selfNote:
    "自分のアカウントです。自分のアクセス権と役割は、ここでは変更できません。",
  operatorNote:
    "アクセス権はサーバーの設定によるもので、ここでは削除できません。",
  revokeNamed: (who) => `${who}を管理者から外す`,
  revoke: "管理者から外す",
  grantNamed: (who) => `${who}を管理者にする`,
  grant: "管理者にする",
  shapeHint: "使えるのは英字、数字、連続しないハイフンで、39文字までです。",
  githubUnreachable: "GitHubアカウントを確認できませんでした。",
  batch: {
    checking: "確認しています…",
    invalid: "GitHubのユーザー名として使えません。",
    problem: "",
    found: "許可します",
    restore: "アクセス権を復元します",
    duplicate: "",
    sending: "追加しています…",
    added: "追加しました",
    restored: "復元しました",
    refused: "",
    uncertain: "状態不明です。一覧を更新してください。",
  },
  previousPending: "前の変更が進行中です。",
  alreadyUserUnix: (username) => `すでにユーザーです（Unix：${username}）。`,
  alreadyUser: "すでにユーザーです。",
  alreadyAllowed: "すでに許可されています。",
  closedOnServer: "サーバーでアクセスが停止されています。",
  maxBatch: (n) => `一度に指定できるのは${n}件までです。`,
  sameAccount: (login) => `@${login}と同じアカウントです。`,
  allowTitle: "GitHubアカウントまたはチームを許可",
  placeholder: "GitHubのユーザー名、または組織/チーム",
  allowN: (n) => `${n}件を許可`,
  allow: "許可",
  check: "確認",
  separators:
    "複数の名前は、カンマ、空白、改行で区切ります。チームは「組織/チーム」の形で入力します。メンバーは、チームに所属している間サインインできます。",
  addTeam: "チームを追加",
  teamFound: (name) =>
    `チーム${name}：有効なメンバーは、個別に許可しなくてもサインインできます。所属は、サインインのたびにGitHubで確認します。チームを抜けた人の次のサインインは拒否されますが、開いているセッションは続きます。`,
  teamAlready: "このチームは、すでにアクセスを許可されています。",
  teamMixed: "チームは、ほかの名前と一緒にせず、単独で追加してください。",
  teamShape:
    "チームは「組織/チーム」の形で入力します。チーム名は、GitHubのアドレスと同じ形で、小文字にし、空白はハイフンにしてください。",
  teamUncertain: "チームを変更できたか確認できません。一覧を更新してください。",
  teamLine: (name, members, day) => (
    <>
      チーム{name} · メンバー{members}人 ·{" "}
      {day ? `${day}に追加` : "サーバーの設定"}
    </>
  ),
  teamWaiting:
    "まだサインインしたメンバーはいません。最初のサインインで、チームがGitHubの識別子に結び付けられます。",
  teamUnavailable: (day) =>
    `${day}に所属を確認しましたが、GitHubが応答しませんでした。組織がOpen HabitatのOAuthアプリを承認しているか確認してください（組織の設定 › Third-party access）。`,
  detach: "外す…",
  detachNamed: (name) => `チーム${name}を外す`,
  detachQuestion: (name) => `${name}を外しますか？`,
  detachEnds:
    "このチームによるアクセス権は、各メンバーの次のサインインのときになくなります。開いているセッションは続きます。すぐに終了するには、ユーザーの「削除… › アクセス権のみ」を使ってください。",
  detachKeeps:
    "個別に許可した人のアクセス権は残ります。Unixアカウントとファイルも残ります。",
  detachConfirm: "外す",
  detaching: "外しています · サーバーの応答待ち",
  chipServer: "サーバーの設定",
  chipIndividual: "個別に許可",
  chipIndividualRemoved: "個別に許可 – 削除済み",
  chipLeft: (name) => `${name} – 脱退`,
  chipUnconfirmed: (name) => `${name} – 未確認`,
  leftMark: "アクセス終了",
  unconfirmedMark: "所属は未確認",
  leftOn: (day) => `${day}に脱退`,
  unconfirmedFact:
    "最後のサインインのときにGitHubが応答しなかったため、サインインを拒否しました。",
  leaverTitle: (who, teams) => `${who}がチーム${teams}から抜けました`,
  leaverDetail: (day) =>
    `${day}にサインインを拒否しました。開いているセッションは、終了するかアクセス権を削除するまで続きます。Unixアカウントとファイルはサーバーに残っています。`,
  allowAsPerson: "個別に許可",
  dismiss: "OK",
  checkingGithub: "GitHubで確認しています…",
  sameUnix: "同じUnixアカウントに戻ります。",
  removeAccessQuestion: (who) => `${who}のアクセス権を削除しますか？`,
  removeQuestion: (who) => `${who}を削除しますか？`,
  removeAllowedQuestion: (who) => `${who}を許可リストから外しますか？`,
  removeWhat: "削除するもの",
  onlyAccess: "アクセス権のみ",
  onlyAccessDetail: (username) =>
    username
      ? `サインインできなくなり、開いているセッションは終了します。Unixアカウント${username}はロックされますが、ファイルは残り、アクセス権は復元できます。`
      : "サインインできなくなり、開いているセッションは終了します。Unixアカウントとファイルは残り、アクセス権は復元できます。",
  wholePerson: "ユーザー全体",
  wholePersonDetail: (size) =>
    `アクセス権、接続したサービス、共有リンクは今すぐ使えなくなり、ホームディレクトリ${size ? `（${size}）` : ""}は完全に削除されます。`,
  notYetSignedIn:
    "サインインできなくなります。まだサインインしたことがないため、このサーバーにこの人のアカウントやファイルはありません。",
  cannotSignIn: "サインインできなくなります。",
  sessionsEnd: "開いているセッションと、ブラウザで開始した会話は終了します。",
  unixStays: (username) => (
    <>
      Unixアカウント{username}
      は引き続き使えます（SSH、スケジュールされたジョブ、本人のサービスは動き続けます）。ファイルも残ります。
    </>
  ),
  unixLocked: (username) => (
    <>
      Unixアカウント{username}
      はロックされます。SSHでのサインインは拒否され、本人のサービス、スケジュールされたジョブ、バックグラウンド処理は終了します。ファイルは残り、アクセス権を復元するとアカウントのロックも解除されます。
    </>
  ),
  keepAccount: "Unixアカウントを使える状態で残す",
  keepAccountHint:
    "ブラウザからのアクセスは終了しますが、SSHとバックグラウンド処理は続きます。本人がまだアカウントを必要とする場合だけ選んでください。",
  cancel: "キャンセル",
  grantQuestion: (who) => `${who}を管理者にしますか？`,
  grantEffect:
    "サーバーの設定、アクセス、ほかの管理者を管理できるようになります。",
  grantWaiting: (id) =>
    `この役割は、GitHubアカウント${id}が最初にサインインしたときに有効になります。役割は名前ではなくアカウントに付きます。ユーザー名が変わっても、役割は元のアカウントに付いたままです。`,
  addDisabled: "ブラウザからの追加は、サーバーの設定でオフになっています。",
  open: "アクセスは制限されていません。GitHubユーザーなら誰でもサインインできます。",
  people: "ユーザー",
  show: "表示",
  all: "すべて",
  joined: (n) => `参加済み ${n}`,
  allowed: (n) => `未サインイン ${n}`,
  withdrawn: (n) => `削除済み ${n}`,
  aiGiven: (day) => `${day}にAIキーを渡しました`,
  earlierKey: "（以前のキー）",
  unixRemains: (username) => (
    <>Unixアカウント{username}はサーバーに残ります。</>
  ),
  nobody: "ユーザーはいません。",
  sessionEnded:
    "サインインの有効期限が切れました。もう一度サインインしてください。",
  listFailed: "ユーザーの一覧を読み込めませんでした。",
  reload: "再読み込み",
  loading: "ユーザーを読み込んでいます…",
  refreshFailed: "一覧を更新できませんでした。",
  listIncomplete: "一部のユーザーが一覧に表示されていません。",
  refusals: {
    reauthentication_required:
      "サインインを確認できなかったため、変更しませんでした。",
    github_user_not_found: "GitHubユーザーが見つかりません。",
    github_not_user: "個人のGitHubアカウントではありません。",
    runtime_admission_disabled: "ブラウザからの追加はオフになっています。",
    runtime_admission_full: "許可リストがいっぱいです。",
    admission_open: "アクセスは全員に許可されています。",
    operator_owned: "これはサーバーの設定によるものです。",
    not_admitted: "この人にはアクセス権がないため、管理者にできません。",
    binding_drift:
      "サーバーがユーザーアカウントを確認できませんでした。コマンドラインで確認してください。",
    admin_required: "アクセスを変更できるのは管理者だけです。",
    github_org_not_found: "GitHubの組織が見つかりません。",
    github_lookup_unavailable: "GitHubに接続できませんでした。",
    invalid_team:
      "チームは「組織/チーム」の形で、GitHubのアドレスと同じ小文字で入力してください。",
    removal_pending:
      "このユーザーの削除が予定されています。先に削除を取り消してください。",
    removal_started:
      "データの削除がすでに始まっているため、もう取り消せません。",
    self_removal: "自分を削除することはできません。",
    login_mismatch:
      "入力したユーザー名が、この人のGitHubのユーザー名と一致しません。",
  },
  scheduledMark: (day) => `${day}に削除予定`,
  runningMark: "削除しています…",
  scheduledNote:
    "アクセスは停止し、サービスの接続は解除しました。ホームディレクトリはまだ残っています。",
  cancelRemoval: "削除を取り消す",
  cancelRemovalNamed: (who) => `${who}の削除を取り消す`,
  retryHourly: "サーバーが1時間ごとに再試行します。",
  removalReasons: {
    close_failed:
      "この人のプロセスをすべて停止できなかったか、アカウントを閉鎖できませんでした。",
    admitted:
      "サーバーの設定で、この人がまた許可されています。サーバーの運用担当者が設定から外すまで、削除は保留されます。",
    home_unsafe:
      "ホームディレクトリを安全に削除できませんでした。サーバーの運用担当者による確認が必要です。",
    files_remain:
      "容量が空いたことを確認できませんでした。この人のUnix IDのファイルがまだ残っています。",
    step_failed: "削除の途中の処理に失敗しました。",
  },
  servicesFact: (revoked, local, failed) =>
    `サービス：サービス側で取り消し${revoked}件、Habitatからのみ削除${local}件${failed ? `、失敗${failed}件` : ""}`,
  servicesNotReached:
    "サービスの接続を解除できませんでした。認証情報は、ホームディレクトリと一緒に削除されます。",
  personQuestion: (who) => `ユーザー${who}を削除しますか？`,
  accessNow:
    "アクセス権は今すぐなくなり、すべてのデバイスからサインアウトされます。",
  accessGone:
    "アクセス権はすでに削除されています。すべてのデバイスからサインアウトされます。",
  servicesNow:
    "接続したサービスは、今すぐ接続を解除します。削除を取り消した場合は、本人が接続し直します。",
  linksNow: "この人が共有したリンクは、今すぐ使えなくなります。",
  homeOn: (day, size) =>
    `${day}に、ホームディレクトリ${size ? `（${size}）` : ""}を完全に削除します。それ以降は何も復元できません。`,
  homeNow: (size) =>
    `ホームディレクトリ${size ? `（${size}）` : ""}を今すぐ完全に削除します。何も復元できません。`,
  tellThem:
    "Habitatから本人には知らせません。本人がデータを必要とする場合は、削除を取り消してアクセス権を復元すると、本人が自分で取り出せます。",
  when: "時期",
  whenGrace: (day) => `14日後の${day} – それまでは取り消せます`,
  whenNow: "今すぐ – 空き容量がすぐに必要な場合",
  typeLogin: (login) => `確認のため、次のとおり入力：${login}`,
  confirmOn: (day) => `${day}に削除`,
  confirmNow: "今すぐ削除",
  refused: "サーバーは何も変更しませんでした。",
});
