import { locale } from "../../../i18n";
import { githubRepoChooserText } from "../../githubRepoChooser";

export default locale("ja", githubRepoChooserText, {
  eyebrow: "初期設定",
  title: "取得するGitHubリポジトリを選択",
  instructions:
    "ここで使うリポジトリを選んでください。AIアカウントへのサインインに進む間に、バックグラウンドでワークスペースとして取得します。リポジトリなしで続けて、あとでワークスペースの画面から取得することもできます。",
  loading: "GitHubリポジトリの一覧を読み込んでいます…",
  noAuthTitle: "GitHubにサインインしていません",
  noAuth:
    "GitHubにサインインするまで、リポジトリは表示できません。リポジトリなしで続けることもできます。",
  unavailableTitle: "リポジトリの一覧を読み込めませんでした",
  unavailable:
    "接続を確認してもう一度試すか、リポジトリなしで続けて、あとで取得してください。",
  recheck: "もう一度確認",
  filter: "リポジトリを名前で検索",
  updated: "更新時期",
  range: "期間",
  anyTime: "すべての期間",
  week: "過去1週間",
  month: "過去1か月",
  quarter: "過去3か月",
  year: "過去1年",
  hidden: (n) => `非表示${n}個`,
  unselectVisible: "表示中の選択を解除",
  selectVisible: "表示中をすべて選択",
  movingOn: "次へ進んでいます。",
  none: "リポジトリが見つかりませんでした。リポジトリなしで続けられます。",
  noMatches: "検索に一致するリポジトリはありません。",
  listLabel: "GitHubリポジトリ",
  private: "非公開",
  noOtherMatches: "検索に一致するリポジトリはほかにありません。",
  lastUpdated: (date) => `最終更新：${date}`,
  unknown: "不明",
  selected: (n) => `リポジトリを${n}個選択しました。`,
  alsoSite: (n) => `このほかに、サイトが${n}個を取得します。`,
  fetchMore: (n) => `リポジトリをさらに${n}個取得して続ける`,
  fetchBackground: (n) => `リポジトリ${n}個を取得しながら続ける`,
  continue: "続ける",
  continueWithout: "リポジトリなしで続ける",
});
