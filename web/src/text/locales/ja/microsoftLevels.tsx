import { formatNumber, locale } from "../../../i18n";
import { microsoftLevelsText } from "../../microsoftLevels";

const count = (n: number) => formatNumber(n);

export default locale("ja", microsoftLevelsText, {
  title: "Microsoft 365：レベルごとのアプリ",
  result: {
    own: "自分の組織",
    shared: "複数の組織",
    both: "自分の組織 + 複数の組織",
    level: (name, kind) => `${name}（${kind}）`,
    rowSaved: "保存済み：",
    listed: (n) => `一覧に${count(n)}組織`,
    approval: (names) =>
      `管理者の承認が必要：${names}。承認済みかどうかは、Habitatからは見えません。`,
    approvalMany: (n) =>
      `${count(n)}組織で管理者の承認が必要です。承認済みかどうかは、Habitatからは見えません。`,
    untested: "Habitatでは、まだサインインを試していません。",
    ownMissing: "自分の組織が組織の一覧にありません。",
    resume: (level, step) =>
      `作業途中、未保存：${level}、${step}。「レベル」を開くと、同じところから続けられます。`,
    cost: "試すだけなら「読み取り専用」で十分です。レベルごとに別のアプリになり、ほかの組織の管理者はそれぞれを個別に承認します。レベルはあとから追加できます。",
    picked: (n, kind) => `選択済み、未保存：${count(n)}個のレベル、${kind}。`,
    costNow: (n, a) =>
      `一覧にほかの組織が${count(n)}組織あり、必要な承認は${count(a)}件です。`,
    heading: (h) => <>Entraの見出しが{h}なら、正しい画面です。</>,
    entraOnly:
      "この段階では、Habitatは何も保存しません。変更はEntraで行ってください。",
    clientLater: "IDは、アプリを保存したときに初めてHabitatに保存されます。",
    nameKnown:
      "この名前は、すでにHabitatの組織の一覧にあります。Entraでの名前は、Habitatからは変更されず、見ることもできません。",
    nameNew:
      "保存すると、この名前がHabitatの組織の一覧に追加されます。Entraでの名前は、Habitatからは変更されず、見ることもできません。",
    tenantsLead:
      "Habitatの組織の一覧にあるディレクトリです。Habitatから自動でEntraに渡されることはありません。",
    directoryOf: (name) => `ディレクトリID：${name}`,
    whenSaved: "保存すると",
    savedNow: "保存済みの内容",
    stored: (level, kind) => `${level}、${kind}：保存済み`,
    willSave: (level, kind) => `Habitatに${level}、${kind}が保存されます。`,
    willList: (name) => `${name}が組織の一覧に追加されます。`,
    willListUnnamed: "自分の組織の名前が組織の一覧に追加されます。",
    onList: (name) => `${name}は、すでに組織の一覧にあります。`,
    after: "保存したあと",
  },
  short: {
    full: "フルアクセス",
    nosend: "送信なし",
    drafts: "下書き",
    read: "読み取り専用",
  },
  app: {
    full: "Open Habitat – フルアクセス",
    nosend: "Open Habitat – 送信なし",
    drafts: "Open Habitat – 下書き",
    read: "Open Habitat – 読み取り専用",
  },
  ability: "権限",
  services: {
    microsoft: {
      mail: "Outlookメール",
      calendar: "Outlook予定表",
      contacts: "連絡先",
      files: "OneDriveとSharePoint",
      teams: "Teamsのチャットとチャネル",
    },
    google: {
      mail: "Gmail",
      calendar: "カレンダー",
      contacts: "連絡先",
      files: "ドライブ",
    },
    dropbox: { mail: "", calendar: "", contacts: "", files: "Dropbox" },
  },
  reads: "読み取り",
  sees: "閲覧",
  organises: "整理と下書き",
  sends: "送信",
  changesAndSends: "変更と送信",
  gmailWarn: "Gmailでは、変更と送信の権限が分かれていません",
  editsEvents: "予定の編集",
  inviteAlways: "出席者には必ず招待が届きます",
  inviteMay: "出席者に招待を送信できます",
  edits: "編集",
  editsShares: "編集（共有も可能）",
  linkWarn:
    "組織が許可している場合、共有リンクを誰でも開けるようになる可能性があります",
  shareWarn: "編集の権限に共有も含まれます",
  shares: "共有",
  yes: "可",
  no: "不可",
  appFolderOnly: "アプリフォルダのみ",
  whatLevelsAllow: "各レベルでできること",
  hideLevels: "レベルの説明を隠す",
  offered: "提供中",
  noCredentials: "認証情報なし",
  levelsSet: (n, names) => `${n}/4レベルを設定済み：${names}`,
  fourLevels: "4つのレベルがあり、Entraではそれぞれ別のアプリになります。",
  levelsOf: (names) => `レベル：${names}`,
  partlyOffered: (n) => `${n}/4レベルを提供中`,
  createApps: "アプリを作成…",
  setMissing: "未設定のレベルを設定…",
  levels: "レベル",
  saved: "保存しました：",
  allSet: "4つのレベルすべてに認証情報があります。",
  tick: "今設定するレベルにチェックを入れてください。チェックしたレベルを1つずつ、最後まで設定します。",
  how: "Entraでは、レベルごとに別のアプリになります。認証情報をサーバーに保存すると、そのレベルは設定済みになり、もう一度設定する必要はありません。",
  setMark: "設定済み",
  setNow: "今設定する",
  begin: (n) => `開始：${n}個のレベル`,
  chooseLevel: "レベルを選択",
  cancel: "キャンセル",
  done: "完了",
  close: "閉じる",
  remove: "削除",
  removeOf: (level) => `レベル「${level}」の認証情報を削除`,
  unusable: "認証情報が正しくありません：",
  locked: "このサーバーでは、ブラウザから認証情報を設定できません。",
  rail: "今回設定するアプリ",
  railItem: (i, app, saved) => `${i}. ${app}${saved ? "、保存済み" : ""}`,
  items: (n) => `${n}項目`,
  skipped: (names) => `今回は設定しません：${names}`,
  skippedShort: (n) => `+${n}個は省略`,
  stepOf: (n, of) => `ステップ ${n}/${of}`,
  steps: ["アプリを登録", "パブリッククライアント", "権限", "同意と認証情報"],
  stepperLabel: (title) => `${title}：項目`,
  back: "戻る",
  save: "保存",
  saveNext: "保存して続ける",
  saveNextTo: (level) => `保存して続ける：${level}`,
  nextStep: "次のステップ",
  nextStepTo: (title) => `次のステップ：${title}`,
  next: "次へ",
  nextTo: (name) => `次へ：${name}`,
  saving: "保存しています…",
  haveApp: "アプリは作成済み",
  copy: (label) => `${label}をコピー`,
  openList: (name) => `${name}を開く`,
  doneWhen: (rest) => (
    <>
      <strong>次の状態になれば完了：</strong>
      {rest}
    </>
  ),
  alt: {
    register: "Entra：Register an application",
    allowedTenants:
      "Entra：すべてのテナントを許可するか、許可するテナントを一覧に追加します。",
    list: "Entra：App registrations、All applications",
    overview: "Entra：アプリのOverview",
    auth: "Entra：アプリのAuthentication (Preview)",
    perms: "Entra：アプリのAPI permissions",
  },
  doneItem: "完了",
  permissionsName: (n) => `権限（${n}個）`,
  pickFirst: (button) => <>一覧の上にある{button}を選びます。</>,
  pickAgain: (list, button) => (
    <>
      {list}の一覧に戻り、{button}を選びます。
    </>
  ),
  roleDeveloper: "Application Developer以上のロールが必要です。",
  roleAdmin:
    "Cloud Application Administrator、Application Administrator、Privileged Role Administratorのいずれかのロールが必要です。",
  typeName: "名前を入力します",
  ownApp:
    "Microsoftは、アプリに同意済みの権限を、そのアプリのサインインに常にすべて与えます。そのため、レベルごとに別のアプリにします。",
  chooseIfNot: "まだ選ばれていなければ選びます",
  singleTenant: "Single tenant only - <組織>",
  orgMasked: "<組織>には自分の組織の名前が入ります。画像では隠してあります。",
  leaveEmpty: (field) => (
    <>{field}は空のままにします。アドレスは次のステップで追加します。</>
  ),
  pickBottom: (button) => <>ページの下にある{button}を選びます。</>,
  appOpens: (app) => (
    <>
      Entraでアプリ{app}
      が開き、タイトルにアプリの名前、左側にアプリのメニューが表示されています。
    </>
  ),
  fromMenu: (item) => <>アプリの左側のメニューで{item}を選びます。</>,
  addRedirect: (add, kind, configure) => (
    <>
      {add}、{kind}の順に選び、次のアドレスにチェックを入れて{configure}
      {"を選びます。プレビューにこのプラットフォームがない場合は、"}
      <b>Authentication › Add a platform</b>を使います。
    </>
  ),
  permissionsPage: (item) => (
    <>
      <b>App registrations</b>で{item}を開きます。サインインを制限するには、
      <b>Enterprise applications › Properties</b>で同じアプリの
      <b>Assignment required?</b>を設定します。
    </>
  ),
  publicFlows: (tab, field, enabled, save) => (
    <>
      {tab}タブを開きます。{field}で{enabled}を選び、{save}を選びます。
    </>
  ),
  publicDone: (uris, settings, flows) => (
    <>
      {uris}タブに次のアドレスが、{settings}タブに{flows}が表示されています。
    </>
  ),
  addPermission: (add, graph, kind) => (
    <>
      {add}、{graph}、{kind}の順に選びます。
    </>
  ),
  oneByOne: (search, add) => (
    <>
      {search}
      の検索では、権限が1つずつ見つかります。コピーして貼り付け、チェックを入れます。最後に
      {add}を選びます。
    </>
  ),
  permCount: (n) => `権限${n}個 · User.Readはすでに表にあります`,
  teamsExisting:
    "Teamsのメッセージに対応する前に作成したアプリの場合は、Chat.ReadとChannelMessage.Read.Allを追加し（「フルアクセス」ではChatMessage.SendとChannelMessage.Sendも）、もう一度権限に同意してください。そのあと、ユーザーのカードにTeamsが表示されます。サインインし直す必要はありません。",
  teamsSends: "メッセージの送信",
  groupRow: (graph) => <>グループの行に{graph}と表示されています。</>,
  grant: (grant, yes) => (
    <>
      同じページで{grant}を選び、続けて{yes}を選びます。
    </>
  ),
  granted: (granted) => (
    <>Statusの列で、すべての行に{granted}と表示されています。</>
  ),
  grantFor: "Grant admin consent for <組織>",
  grantedFor: "Granted for <組織>",
  copyClient: (overview, client) => (
    <>
      左側のメニューで{overview}を選び、{client}
      をコピーして、ここに貼り付けます。
    </>
  ),
  copyTenant: (tenant) => (
    <>
      {tenant}
      をコピーして、ここに貼り付けます。4つのレベルで共通なので、次からは入力不要です。
    </>
  ),
  knownTenant: (tenant, level) => (
    <>
      {tenant}は4つのレベルで共通です。レベル{level}
      ですでに保存されているため、コピーする必要はありません。
    </>
  ),
  noSecret: "このアプリにはシークレットも証明書も不要です。",
  opening: "開いています…",
  consentReturn:
    "Microsoftがこのアプリの発行元を確認していない場合、「Unverified」と表示されることがあります。承認前に、リンクのclient_idをEntraのアプリケーション（クライアント）IDと照合するか、別の手段でサイト管理者に確認してください。IDまたは要求されたアクセス許可が選択したアクセスレベルと一致しない場合は承認しないでください。承認後、Microsoftのnativeclientページにフィッシングの警告と「This is not the right page」が表示されることがあります。このリダイレクトでは想定どおりです。アドレスを共有せず、ページを閉じてください。",
  ifNoRole:
    "自分にこのロールがない場合は、ロールを持つ人に同意用リンクを送ってください。",
  linkFills: "認証情報を貼り付けると、リンクが完成します。",
  consentLink: "同意用リンク",
  sameClient: (app) =>
    `アプリ「${app}」と同じIDです。アプリとIDは、レベルごとに別のものです。`,
  kindLabel: "接続できるアカウント",
  kindOwn: "自分の組織のみ",
  kindShared: "複数の組織",
  kindOwnNote: "アプリを使えるのは、自分の組織のアカウントだけです。",
  kindSharedNote:
    "「組織」の一覧にある組織も、その組織の管理者が承認すると、アプリを使えます。アプリは、自分の組織用のアプリと同じように、自分のEntraに作成します。",
  convertLabel: (names) => `自分の組織用のアプリ（${names}）`,
  convertYes: "複数の組織用のアプリに変換",
  convertYesNote:
    "アプリもIDも変わらないため、現在の接続はサインインし直さずにそのまま使えます。アプリを承認できる人と使える人の範囲が広がります。",
  convertNo: "新しいアプリを作成",
  convertNoNote: "現在のアプリは、これまでどおり自分の組織だけで使います。",
  convertSteps: ["アプリを変換", "保存"],
  sharedApp: (app, org) => `${app} (${org})`,
  orgUnknown: "<自分の組織の名前>",
  publisherItem: "名前と発行元",
  publisherAct:
    "ほかの組織の管理者がアプリを承認するとき、アプリの名前と発行元が表示されます。誰がサービスを運用しているかがわかる名前にしてください。",
  orgField: "自分の組織の名前",
  orgHint:
    "アプリの名前に入り、組織の一覧にも自分の組織の名前として載ります。このサーバーのユーザーに表示されます。",
  errOrg: "組織の名前を入力してください（64文字以内）。",
  renameAct: (branding, name) => (
    <>
      名前は、アプリのメニューの{branding}にある{name}で変更できます：
    </>
  ),
  unverified:
    "発行元が未確認（unverified）の場合は、「組織」にある同意用リンクを、ほかの各組織の管理者に送ってください。管理者は、その組織が使うアプリを1つずつ承認する必要があります。自分の組織での承認は、ほかの組織には適用されません。発行元が確認済みでも、一部の権限には管理者の同意が必要です。",
  chooseMulti: "メニューを開いて選びます",
  multiTenant: "Multiple Entra ID tenants",
  multiNote:
    "個人のMicrosoftアカウントを含む選択肢ではありません。以前の画面では、同じ選択肢がAccounts in any organizational directoryと表示されます。",
  findApp: "一覧をアプリのIDで検索し、アプリを開きます。",
  convertAccounts: (auth, tab, multi) => (
    <>
      アプリの左側のメニューで{auth}を選び、{tab}タブで{multi}を選びます。
    </>
  ),
  allowedTenantsItem: "許可するテナント",
  tenantsIllustration: "架空のテナントを使った説明図です。",
  restrictTenants: (only, manage) => (
    <>
      {only}
      が選ばれている場合や、組織のポリシーで制限が必要な場合は、この選択肢を使います。
      {manage}
      を開き、テナントIDを1つ以上追加してください。このアプリを使う、ほかの組織のテナントも追加します。自分の組織で試すには、自分のテナントを追加できます。
    </>
  ),
  allowAllTenants: (all) => (
    <>
      {all}
      は、すべてのテナントを許可するつもりで、組織のポリシーでも認められている場合だけ選んでください。保存できるようにするためだけに、制限を外さないでください。
    </>
  ),
  noTenantChoice:
    "以前のEntraの画面にこの選択肢がなく、ポリシーでも制限が求められていなければ、そのまま進んでください。Habitatの「組織」の一覧は、これとは別のものです。組織を追加するときは、必要に応じて、この一覧と、その組織が使う各アプリのEntraでの許可テナントの両方を更新してください。",
  saveAudience: (save) => (
    <>
      アクセスを制限する場合、一覧が空のままでは保存できません。そのあと{save}
      を選びます。
    </>
  ),
  cannotSee:
    "このページからはEntraが見えないため、変更が済んだかどうかはわかりません。ほかの組織から最初にサインインしたときにわかります。",
  uriConflict:
    "Entraで保存できない場合は、まずアカウントの種類と許可するテナントを確認してください。Application ID URIが一意でないとEntraに表示された場合は、代わりに新しいアプリを作成できます。",
  confirmAudience: (multi) => (
    <>
      Entraに、アカウントの種類として{multi}
      が、選択肢がある場合は意図したテナントの制限も保存されています。両方をEntraで確認してください。
    </>
  ),
  idsItem: "認証情報",
  sameIds:
    "複数の組織用のアプリは、同じIDで保存されます。自分の組織の接続は、サインインし直さずにそのまま使えます。",
  widens:
    "ほかのどの組織がアプリを承認して使えるかは、Entraのテナント制限で決まります。すべてのテナントを許可すると、Entraはテナントによる制限をしません。Habitatが対応するのは「組織」の一覧にある組織だけですが、この一覧はEntraの制限の代わりにはなりません。",
  notListed: (reason) =>
    `アプリは保存しましたが、自分の組織は組織の一覧に追加されませんでした。${reason}「保存」でもう一度試せます。`,
  listUncertain:
    "応答が途中で失われたため、自分の組織が一覧に追加されたかどうかはわかりません。",
});
