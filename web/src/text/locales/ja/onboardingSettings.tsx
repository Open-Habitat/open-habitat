import { locale } from "../../../i18n";
import { onboardingSettingsText } from "../../onboardingSettings";

const maxDefaults = (n: number) => `既定のリポジトリは${n}個まで設定できます。`;

export default locale("ja", onboardingSettingsText, {
  modes: {
    preselected: "事前に選択",
    auto: "自動で取得",
    skip: "ステップを省略",
  },
  listLabel: {
    preselected: "事前に選択するリポジトリ",
    auto: "自動で取得するリポジトリ",
    skip: "バックグラウンドで取り込むリポジトリ",
  },
  listHint: {
    preselected: "ユーザーのリポジトリ選択画面で、選択済みになります。",
    auto: "GitHubにサインインするとすぐに取得します。ユーザーはほかのリポジトリも選べます。",
    skip: "任意です。リポジトリのステップなしで、バックグラウンドで取り込みます。",
  },
  repos: (n) => `既定のリポジトリ${n}個`,
  effectPreselected: (w) =>
    `リポジトリの選択画面が、${w}を選択した状態で開きます。ユーザーは選択を解除したり、ほかのリポジトリを選んだりできます。`,
  effectPreselectedNone:
    "リポジトリの選択画面が、何も選択していない状態で開きます。",
  effectAuto: (w) =>
    `GitHubにサインインするとすぐに、${w}を取得します。ユーザーはリポジトリの選択画面で、ほかのリポジトリも選べます。`,
  effectAutoNone:
    "自動では何も取得しません。リポジトリを1つ以上追加してください。追加しないと、取得するものがないまま選択画面が開きます。",
  effectSkip: (w) =>
    `リポジトリのステップは表示しません。${w}をバックグラウンドで取り込み、手順の「リポジトリ」の行にそのことを表示します。`,
  effectSkipNone:
    "リポジトリのステップは表示せず、何も取得しません。リポジトリは、あとでワークスペースの画面から取得できます。",
  hintPreselected: (n) => `${n}個を事前に選択`,
  personChooses: "ユーザーが選択",
  hintAuto: (n) => `${n}個を自動で取得`,
  nothingToFetch: "取得するものなし",
  hintSkip: (n) => `省略 · ${n}個を取り込み`,
  skipped: "省略",
  how: {
    chatgpt:
      "OpenAIのページで短いコードを使ってサインインします。利用はサブスクリプションに含まれます。",
    claude:
      "Claudeのページでサインインし、コードをここに貼り付けます。利用はサブスクリプションに含まれます。",
    openai_key:
      "ユーザーが自分のキーを貼り付けます。利用料金はOpenAIが請求します。",
    anthropic_key:
      "ユーザーが自分のキーを貼り付けます。利用料金はAnthropicが請求します。",
    deepseek_key:
      "ユーザーが自分のキーを貼り付けます。利用料金はDeepSeekが請求します。",
  },
  aiSiteKey: (key) => `省略 · ${key ? `サイトの${key}のキー` : "サイトのキー"}`,
  aiDefault: (name) => `既定：${name}`,
  hiddenUnoffered: "非表示 · 提供なし",
  required: "必須",
  optional: "スキップ可",
  repositories: "リポジトリ",
  ai: "AIアカウント",
  addIntegration: "連携を追加",
  route: "新しいユーザーの手順",
  routeSteps: "初期設定のステップ、順序は固定",
  signIn: "サインイン",
  newStep: "AIアカウントの前の新しいステップ",
  personSees: "ユーザーに表示される内容：",
  repoMode: "リポジトリの用意",
  defaultRepos: "既定のリポジトリ：",
  private: "非公開",
  removeRepo: (name) => `${name}を既定のリポジトリから外す`,
  remove: "外す",
  noDefaults: "既定のリポジトリはありません。",
  maxDefaults,
  addRepo: "既定のリポジトリを追加…",
  accessRule:
    "リポジトリを取得するのは、ユーザーが自分のGitHubアカウントでアクセスできる場合だけです。アクセスできない場合は対象から除き、その名前もユーザーに表示しません。",
  notOffered: "提供なし",
  unknown: "状態不明",
  requiredOf: (name) => `${name}：必須かどうか`,
  removeIntegration: (name) => `${name}を初期設定から外す`,
  hiddenNotOffered:
    "この連携はこのサーバーで提供されていないため、新しいユーザーにはステップを表示しません。提供されると、また表示されます。",
  hiddenUnknown:
    "外部サービス連携の状態を読み込めませんでした。連携が使える状態になっている場合だけ、新しいユーザーにステップを表示します。",
  nothingShown: "なし。このステップは表示しません。",
  requiredEffect: (name) =>
    `${name}は独立したステップで、スキップできません。ワークスペースの利用は妨げません。`,
  optionalEffect: (name) =>
    `${name}を独立したステップとして提案します。スキップできます。`,
  addIntro:
    "追加した連携は、それぞれAIアカウントの前の独立したステップになります。順序は「外部サービス連携」のページと同じです。追加できるのは、使える状態になっている連携だけです。",
  noneReady: "まだ追加していない連携のうち、使える状態のものはありません。",
  add: "追加",
  way: "方法",
  aiWay: "AIアカウントの設定方法",
  wayDefault: "既定",
  waySiteKey: "サイトのキー",
  defaultFor: "新しいユーザーの既定",
  keySet: (name, suffix) => (
    <>
      {name}のキー{suffix}が設定されています。
    </>
  ),
  keyNotSet: "キーは設定されていません。",
  changeKey: "AIキーを変更または削除",
  setKey: "AIキーを設定",
  noAiStep: (name) =>
    `AIのステップはありません。エージェントはサイトの${name}のキーを使います。`,
  untilStored:
    "キーを保存するまで、ユーザーにはこれまでどおりステップが表示されます。",
  allOptions: "AIの選択肢がすべて並び、ユーザーが選びます。",
  onlyOption: (name) =>
    `${name}だけが表示されます。ほかの選択肢は、リンク「› 別のAIサービスを使う」から開けます。`,
  addLater:
    "ユーザーは、あとで「設定 › AI」でほかのアカウントを追加できます。すでに使える認証情報がある場合、AIのステップは省略されます。",
  stepSettings: (step) => `${step}：設定`,
  yourSettings: "管理者の設定",
  githubStep:
    "全員が、最初にGitHubアカウントでサインインします。このサインインで本人を確認し、ユーザー自身のツールが本人のリポジトリにアクセスできるようになります。このステップは変更できません。",
  integrationGone: "この連携は、もう初期設定に含まれていません。",
  saving: "保存しています…",
  saved: "保存しました",
  savesAtOnce: "変更はすぐに保存されます。",
  notSaved: "保存していません",
  refused: (text) => `変更を保存していません。${text}`,
  conflict:
    "開いたあとに、初期設定がほかの場所で変更されました。最後の変更は保存していません。現在の内容を読み込んで、もう一度変更してください。",
  uncertain:
    "保存できたか確認できませんでした。変更は保存されている可能性があります。続ける前に、現在の内容を読み込んでください。",
  reloadCurrent: "現在の内容を読み込む",
  lede: "新しいユーザーが最初のサインインで進む手順です。ステップの順序は固定です。変更はすぐに保存され、次に始まる初期設定から適用されます。すでに参加しているユーザーには影響しません。",
  ledeWithSiteText:
    "ステップの順序は固定です。ほかの設定はすぐに保存され、次のユーザーの初期設定から適用されます。サイトのルールは別に保存し、すでに参加しているユーザーにも表示されます。",
  showPreview: "ユーザーから見た画面を表示",
  inPanel: "設定はプレビューのサイドパネルにあります。",
  previewNote:
    "変更はすぐにプレビューに反映され、プレビューは最初から始まります。同時に保存もされます。",
  signedIn: "サインイン済み",
  siteFetches: (n) => `サイトがリポジトリ${n}個を取得`,
  chooseRepos: "取得するGitHubリポジトリを選択",
  chooseReposLead:
    "ここで使うリポジトリを選んでください。バックグラウンドでワークスペースとして取得します。",
  alreadyFetches: (n) =>
    `サイトがすでにリポジトリ${n}個を取得しています。ここでは、追加で必要なものだけを選んでください。`,
  preselectedFor: (n) =>
    `サイトがリポジトリ${n}個をあらかじめ選択しています。選択は解除できます。`,
  siteFetchesShort: "サイトが取得",
  previewOnlyDefaults:
    "プレビューに表示されるのは、サイトの既定のリポジトリだけです。ユーザーの実際の画面にはそのユーザー自身のリポジトリも表示され、アクセス権のない既定のリポジトリは表示されません。",
  continue: "続ける",
  connectOwn: (name) =>
    `エージェントに${name}のデータを使わせる場合は、自分の${name}アカウントを接続してください。`,
  later: (place) => `あとで「設定 › ${place}」から接続することもできます。`,
  connect: "接続…",
  continuePreview: "続ける（プレビュー）",
  continueWithout: "アカウントなしで続ける",
  signInAi: "AIサービスにサインイン",
  saveKey: "キーを保存",
  signInEllipsis: "サインイン…",
  ready: "準備完了",
  workspacesNext: "このあと、ユーザーのワークスペースが開きます。",
  previewTitle: "プレビュー：新しいユーザーから見た画面",
  preview: "プレビュー",
  previewLead:
    "新しいユーザーには、初期設定がこのように表示されます。プレビューでの操作は保存されません。",
  device: "プレビューのデバイス",
  desktop: "コンピューター",
  phone: "スマートフォン",
  restart: "最初からやり直す",
  closePreview: "プレビューを閉じる",
  yourSettingsPanel: "管理者の設定",
  addDefault: "既定のリポジトリを追加",
  finderLead:
    "表示されているのは自分のGitHubリポジトリです。新しいユーザーのアクセス権は、そのユーザー自身のアカウントで確認します。選択したリポジトリは、もう一度選ぶと外せます。",
  githubFault: "GitHub接続が使えないため、名前を確認できません。",
  githubSilent: "GitHubが応答しなかったため、名前を確認できません。",
  typeName:
    "名前を「所有者/リポジトリ」の形式で入力すれば、既定のリポジトリを追加できます。アクセス権は、新しいユーザーごとに本人のアカウントで確認します。",
  loadFailed: "初期設定の内容を読み込めませんでした。",
  reload: "再読み込み",
  loading: "初期設定の内容を読み込んでいます…",
  refusals: {
    version_conflict:
      "開いたあとに、初期設定がほかの場所で変更されました。現在の内容を読み込んで、もう一度変更してください。",
    invalid_repository_name:
      "「所有者/リポジトリ」の形式になっていない既定のリポジトリがあります。",
    invalid_instructions:
      "エージェントへの指示が長すぎるか、プレーンテキストではない文字が含まれています。",
    duplicate_default: "同じ既定のリポジトリが一覧に2回あります。",
    duplicate_destination:
      "所有者が異なる同じ名前の既定のリポジトリが2つあります。1人のユーザーが取得できるのは、そのうち1つだけです。",
    unknown_provider:
      "外部サービス連携の一覧が、サーバーで使える内容ではありません。",
    duplicate_provider:
      "外部サービス連携の一覧が、サーバーで使える内容ではありません。",
    site_key_unavailable: "サイトのキーが保存されていません。",
    site_key_stored:
      "サイトのキーが使われています。方法を変更する前に、キーを削除してください。",
    invalid_key: "このキーは、選んだサービスでは使えません。",
    anthropic_workspace_key_required:
      "このAnthropicのキーは、1つのワークスペースに限定されていません。Claude Consoleでワークスペースを選び、それに限定したキーを使ってください。",
    onboarding_rules_conflict:
      "サイトのルールで、このサービスは使えません。許可されているサービスを選ぶか、ルールを変更してください。",
    site_rules_unavailable:
      "サイトのルールを読み込めないため、AIサービスは一時停止しています。",
    onboarding_world_conflict:
      "このサービスは、このサーバーで使うモデルの範囲に含まれていません。「サーバー」の設定を確認し、範囲内のサービスを選んでください。",
    admin_required: "管理者権限が取り消されています。",
    csrf_denied:
      "サインインが無効になりました。ページを再読み込みしてください。",
    origin_denied:
      "サインインが無効になりました。ページを再読み込みしてください。",
  },
  tooManyDefaults: maxDefaults,
  refusedDefault: "サーバーが変更を受け付けませんでした。",
  chosen: "✓ 選択済み",
  defaultReposCount: (n, max) => `既定のリポジトリ：${n} / ${max}個`,
  done: "完了",
  instructions: "エージェントへの指示",
  noteHintNone: "Habitatの質問のみ",
  noteHintOwn: "独自の指示",
  noteHintHidden: (n) => ` · ${n}件非表示`,
  noteLead:
    "最後のステップでは、ユーザーが自分のエージェントと会話を始め、エージェントが毎回最初に読むメモを書きます。ここでは、質問することと伝えることをエージェントに指示します。エージェントは自分の言葉で、1つずつ質問します。",
  habitatHead: "Habitatの質問",
  habitatLead:
    "Habitatは初期状態で次の質問をします。非表示にした質問を、エージェントはしません。",
  questionNames: {
    language: "エージェントが回答に使う言語",
    style: "ユーザーが望む回答のしかた",
    ask: "エージェントが確認なしでしてはいけないこと",
    own: "エージェントがユーザーについて知っておくべきこと（本人の言葉で）",
  },
  hideQuestion: "隠す",
  showQuestion: "表示",
  hideNamed: (q) => `隠す：${q}`,
  showNamed: (q) => `表示：${q}`,
  hiddenTag: "非表示",
  siteHead: "メモの会話のための指示",
  siteLead:
    "新しい同僚に説明するつもりで書いてください。エージェントが何をなぜ聞き出すのか、聞かれなくても何を伝えるのかを書きます。プレーンテキストで、1つの言語を使ってください。",
  siteLabel: "指示",
  sitePlaceholder:
    "例：所属チームを質問してください。変更は必ずレビューを通すのが社内のルールです。それを伝えて、メモにも書いてください。",
  siteCount: (n, max) => `${n} / ${max}文字`,
  compiled: "エージェントに渡る指示",
  compiledLead:
    "会話の開始時に、ユーザーが確認して自分のエージェントに送信する全文です。Habitatは必ず、質問は1つずつ、どれも飛ばせる、メモは承認後に書き込む、という前提を加えます。",
  noteEffect:
    "変更は、これから始まる会話に適用されます。すでに書かれたメモは変わりません。",
});
