import { locale } from "../../../i18n";
import { siteAPIKeysText } from "../../siteAPIKeys";

export default locale("ja", siteAPIKeysText, {
  title: "サイトのAPIキー",
  pausedByRule:
    "サーバーのルールにより、サイトのAPIキーは一時停止中です。エージェントからの呼び出しは拒否され、新しいキーは保存できません。キー、上限、使用状況は残っていて、キーの削除はできます。",
  add: "キーを追加",
  edit: "キーを開く",
  empty: "サイトのAPIキーはありません。",
  loading: "サイトのAPIキーを読み込んでいます…",
  unavailable: "サイトのAPIキーを読み込めませんでした。",
  reload: "再読み込み",
  back: "キーの一覧に戻る",
  name: "名前",
  purpose: "用途",
  secret: "シークレットキー",
  keepSecret: "現在のキーをそのまま使う場合は、空欄にしてください。",
  reenterSecret:
    "ホストを追加するかヘッダーを変更する場合は、キーを入力してください。",
  header: "ヘッダー名",
  prefix: "プレフィックス（任意）",
  prefixHint:
    "例：Bearer。ヘッダーにキーだけを入れる場合は空欄にしてください。",
  hosts: "許可するホスト",
  hostsHint:
    "ホスト名を1行に1つ入力してください。https://、パス、ポートは付けません。モデル、検索、Slackのキーがすでに使っているホストは指定できません。",
  path: "テストリクエストのパス",
  pathHint: "テストでは、最初の許可するホストにGETリクエストを送信します。",
  test: "テストリクエストを送信",
  testing: "テストリクエストを送信しています…",
  passed: "テストリクエストに成功しました。",
  testFirst: "保存する前に、テストリクエストを成功させてください。",
  testFailed:
    "テストリクエストに失敗しました。入力内容を確認して、もう一度お試しください。",
  reasons: {
    site_api_name_invalid: "名前が長すぎるか、使えない文字が含まれています。",
    site_api_purpose_invalid: "用途が長すぎるか、改行が含まれています。",
    site_api_header_invalid:
      "このヘッダーはキーに使えません。サービスの説明でヘッダー名を確認してください。",
    site_api_prefix_invalid:
      "プレフィックスに使えるのは、Bearerなどの1語だけです。",
    site_api_prefix_basic:
      "Basicはプレフィックスに使えません。キーだけではなく、エンコードしたユーザー名とパスワードが必要です。",
    site_api_hosts_invalid:
      "ホストを確認してください。ホスト名は1行に1つ、最大8つまでで、https://、パス、ポートは付けません。",
    site_api_host_in_use:
      "このホストは、モデル、検索、Slackのキーがすでに使っています。",
    site_api_path_invalid:
      "パスは/で始めてください。クエリ（?）と、%、#の文字は使えません。",
    site_api_secret_invalid:
      "キーに、空白など送信できない文字が含まれています。",
    site_api_secret_in_text:
      "キーがほかの入力欄にも入っています。そこから削除してください。",
    site_api_key_secret_required:
      "ホスト、ヘッダー、プレフィックスのいずれかを変更したため、キーをもう一度入力してください。",
    site_api_key_changed:
      "キーが変更または削除されています。一覧に戻って、開き直してください。",
    site_api_keys_full:
      "キーの数が上限に達しています。先にどれかを削除してください。",
    site_api_test_key_refused:
      "サービスがキーを受け付けませんでした。キー、ヘッダー、プレフィックスを確認してください。",
    site_api_test_path_missing:
      "サービスにこのパスはありません。テストリクエストのパスを確認してください。",
    site_api_test_unreachable:
      "最初のホストに接続できませんでした。ホスト名を確認してください。",
    site_api_test_failed:
      "サービスは応答しましたが、テストリクエストを受け付けませんでした。別のパスを試すか、しばらくしてからもう一度お試しください。",
  },
  save: "キーを保存",
  needTest: "保存する前に、この設定をもう一度テストしてください。",
  saveFailed:
    "保存できたか確認できませんでした。一覧に戻って設定を確認してください。",
  remove: "キーを削除",
  removePrompt:
    "削除すると、エージェントはこのキーを使ってサービスにアクセスできなくなります。",
  cancel: "キャンセル",
  deleteFailed:
    "削除できたか確認できませんでした。一覧に戻って、キーが残っているか確認してください。",
  limits: "上限",
  limitsOpen: "上限を開く",
  limitsBack: "キーの一覧に戻る",
  limitsLoading: "上限を読み込んでいます…",
  limitsUnavailable: "上限を読み込めませんでした。",
  countsUnavailable:
    "今日の使用状況を読み込めませんでした。上限は有効なままです。",
  summaryDefaults: (n) =>
    n === 0 ? "既定の上限なし" : `既定の上限があるキー${n}個`,
  summaryOwn: (n) => `個別の上限${n}件`,
  summaryOff: (n) => `使用不可${n}件`,
  summaryFull: (names) => `今日の上限に到達：${names}`,
  show: "表示",
  showAll: (n) => `全員（${n}）`,
  showExceptions: (n) => `例外（${n}）`,
  legend:
    "各セルは、今日のリクエスト数と1日の上限です。「個別」はそのユーザーだけの上限で、ほかはキーの既定の上限に従います。上限を0にすると、サービスを使えなくなります。",
  hint: "セルを選ぶとそのユーザーの上限を、「既定」の行のセルを選ぶとキーの既定の上限を変更できます。上限は1日あたりのリクエスト数で、午前0時にリセットされます。",
  tableLabel: "ユーザーとキーごとの1日の上限",
  person: "ユーザー",
  key: "キー",
  defaultRow: "既定",
  defaultLimit: "既定の上限",
  noLimit: "上限なし",
  notInUse: "使用不可",
  own: "個別",
  full: "上限に到達",
  perDay: "/ 日",
  noPeople: "例外はありません。",
  cellLabel: (person, key, used, limit, own, full) =>
    `${person}、${key}：今日のリクエスト${used}件、上限${limit}${own ? "（個別）" : "（既定）"}${full ? "、上限に到達" : ""}`,
  defaultCellLabel: (key, limit) => `${key}：既定の上限${limit}`,
  editDefault: (key) => `${key} · 既定の上限`,
  editDefaultNote:
    "個別の上限がないユーザー全員に適用されます。上限を0にすると、そのユーザーはサービスを使えなくなります。",
  editPerson: (person, key) => `${person} · ${key}`,
  editPersonNote: (used, refused, follows) =>
    `今日のリクエスト${used}件${refused ? `、上限による拒否${refused}件` : ""} · ${follows}`,
  followsOwn: "個別の上限",
  followsDefault: (limit) => `既定に従う（${limit}）`,
  limitKind: "上限",
  kindNone: "上限なし",
  kindLimit: "1日の上限",
  limitValue: "1日の上限",
  saveLimit: "上限を保存",
  takeAway: "使用不可にする",
  takenAway: "このユーザーにはサービスが表示されず、リクエストは拒否されます。",
  toDefault: (limit) => `既定に戻す（${limit}）`,
  done: "完了",
  limitFailed: "上限を変更できたか確認できませんでした。表で確認してください。",
  report: "レポート",
  reportOpen: "レポートを開く",
  reportLoading: "使用状況を読み込んでいます…",
  reportUnavailable: "レポートを読み込めませんでした。",
  reportCountsUnavailable:
    "使用数を読み込めなかったため、レポートに数値はありません。",
  summaryWeek: (requests, refused) =>
    `7日間：リクエスト${requests}件 · 上限による拒否${refused}件`,
  summaryFailing: (name, since) => `${name}が${since}から使えません`,
  summaryWorking: "すべてのキーが正常です",
  span: "期間",
  spanWeek: "7日間",
  spanMonth: "30日間",
  onlyKey: (name) => `${name}のみ`,
  allKeys: "すべてのキーを表示",
  figureRequests: (span) => `リクエスト · ${span}`,
  figureRefused: "上限による拒否（429）",
  figureUsers: () => "ユーザー",
  figureFailing: () => "使えないキー",
  noteworthy: "注意が必要なこと",
  whatHappened: "内容",
  when: "時期",
  keyStopped: (name) => `${name}が使えなくなりました`,
  keyStoppedDetail: (failed) =>
    `サービスがエージェントのリクエスト${failed}件を拒否し（401または403）、サーバーからのテストリクエストも拒否しました。管理者にはベルのお知らせで伝えます。`,
  openKey: "キーを開く",
  hitTitle: (person, key) => `${person} · ${key}`,
  hitDetail: (refused, days, limit) =>
    `上限によりリクエスト${refused}件を拒否（発生日数${days}日） · 上限${limit}`,
  changeLimit: "上限を変更",
  deniedTitle: (key) => `${key}：サービスがキーを拒否しました`,
  deniedDetail: (denied, days) =>
    `リクエスト${denied}件に401または403が返りました（発生日数${days}日）。キーは現在使えるか、使えないことをテストで確認できていません。`,
  byKey: "キー別",
  byPerson: "ユーザー別",
  requests: "リクエスト",
  refusedColumn: "拒否",
  daily: "日別",
  most: "最も多いキー",
  keyDetail: (users, limit) => `ユーザー${users}人 · 既定${limit}`,
  barsLabel: (name, span) => `${name}：1日ごとのリクエスト数、${span}`,
  barDay: (day, used, refused, denied) =>
    `${day}：リクエスト${used}件${refused ? `、上限による拒否${refused}件` : ""}${denied ? `、サービスによるキーの拒否${denied}回` : ""}`,
  legendRefused: "上限によりリクエストを拒否した日",
  legendDenied: "サービスがキーを拒否した日",
  formerPeople: "以前のユーザー",
  removedKeys: "削除したキー",
  nothingUsed: "この期間のリクエストはありません。",
  reportNote:
    "数値は、キーを付けてサービスに送ったリクエストと、上限により拒否したリクエストの件数です。リクエストの内容とアドレスは保存しません。サービスからの請求は、Habitatではわかりません。",
  usageAndLimits: "使用状況と上限",
  usageLine: (today, week, refused) =>
    `今日${today}件 · 7日間${week}件 · 上限による拒否${refused}件`,
  keyFailing: (since, failed) =>
    `キーが使えません。${since}から、サービスがキーを拒否しています（エージェントのリクエスト${failed}件）。キーを変更して、テストリクエストを送信してください。`,
  bellShort: (name) => `${name}が使えません`,
  bellTitle: (name) => `${name}：キーが使えません`,
  bellMeta: (since, failed) =>
    `${since}から · エージェントのリクエスト${failed}件を拒否`,
  bellBody:
    "サービスがキーを受け付けません。有効期限が切れたか、取り消された可能性があります。キーを変更すると、エージェントのプレースホルダーは、そのままでまた使えるようになります。",
  bellOpen: (name) => `${name}を開く`,
  ownTitle: "サーバーのサービス",
  ownLead:
    "管理者がエージェントに提供しているサービスです。エージェントは通常の方法で呼び出します。キーは途中で追加されるため、自分で用意する必要はなく、見ることもできません。上限は1日あたりのリクエスト数で、午前0時にリセットされます。上限はサイトの管理者が決めます。",
  ownLoading: "サービスの使用状況を読み込んでいます…",
  ownUnavailable: "サービスの使用状況を読み込めませんでした。",
  ownCountsUnavailable:
    "今日の使用状況を読み込めませんでした。上限は有効なままです。",
  ownNone: "使えるサーバーのサービスはありません。",
  ownToday: (used, limit) => `今日${used} / ${limit}`,
  ownTodayNoLimit: (used) => `今日のリクエスト${used}件 · 上限なし`,
  ownLonger: (week, month) => `7日間${week}件 · 30日間${month}件`,
  ownFullTitle: "1日の上限に達しました",
  ownFull: (renews) =>
    `上限が${renews}にリセットされるまで、エージェントには429の応答が返ります。上限はサイトの管理者が決めます。`,
  ownBrokenTitle: "キーが使えません",
  ownBroken:
    "サービスがキーを受け付けませんでした。管理者がキーを変更するまで、エージェントのリクエストは失敗します。管理者にはすでに通知されています。",
  ownHosts: "ホスト",
  ownHidden: (n) => `使えないサービスが${n}個あります。`,
  capNotice: (name, limit) =>
    `${name}：1日の上限に達しました（リクエスト${limit}件）`,
  capDetail: (renews) =>
    `${renews}にリセットされます。上限はサイトの管理者が決めます。`,
  capUsage: "使用状況を表示",
  tonightAt: (time) => `今夜${time}`,
});
