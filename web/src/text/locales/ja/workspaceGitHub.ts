import { locale } from "../../../i18n";
import { workspaceGitHubText } from "../../workspaceGitHub";

export default locale("ja", workspaceGitHubText, {
  reasons: {
    origin_conflict:
      "originが別のリポジトリを指しています。公開する前に、ローカルのGitを確認してください。",
    remote_conflict:
      "GitHubのリポジトリがすでに使われているか、公開範囲が違います。または、空であることを確認できませんでした。",
    github_auth_unavailable:
      "ローカルのGitHubの認証が、このユーザーのものと一致しません。",
    workspace_changed:
      "確認したあとにワークスペースが変更されました。ワークスペースの一覧を更新してください。",
  },
  unconfirmed: "GitHubまたはGitの状態を確認できませんでした。",
  invalidObservation: "確認結果が無効です。",
  catalogFailed: "GitHubのリポジトリを読み込めませんでした。",
  importing: "取り込んでいます…",
  notFree:
    "取り込み先が空いていることを確認できません。ワークスペースを確認してください。",
  progress: (stage, percent, bytes) =>
    `取り込み：${stage}${percent === undefined ? "" : ` ${percent}%`}${bytes === undefined ? "" : ` · ${bytes}バイト`}`,
  importUncertain:
    "取り込めたか確認できません。もう一度試す前に、ローカルのGitを確認してください。",
  imported: "リポジトリをワークスペースとして取り込みました。",
  observationFailed: "確認できませんでした。何も変更していません。",
  stageRunning: "ステップを実行しています…",
  stageUncertain:
    "公開のステップが完了したか確認できませんでした。続ける前に、GitHubとローカルのGitを確認してください。",
  stageDone: {
    create:
      "GitHubのリポジトリを作成しました。次のステップは、もう一度「GitHubとGitを確認」で確かめてください。",
    origin:
      "originを設定しました。次のステップは、もう一度「GitHubとGitを確認」で確かめてください。",
    push: "プッシュできたことを確認しました。次のステップは、もう一度「GitHubとGitを確認」で確かめてください。",
  },
  label: "GitHubのワークスペース",
  importTitle: "GitHubのリポジトリを取り込む",
  showRepos: "リポジトリを表示",
  searchRepos: "リポジトリを検索",
  repo: "リポジトリ",
  chooseRepo: "リポジトリを選択",
  import: "ワークスペースとして取り込む",
  continueTitle: "GitHubへの公開を続ける",
  publishTitle: "GitHubに公開",
  continueText:
    "GitHubのoriginに、フェッチ済みのブランチが見つかりません。プッシュに進む前に、所有者、リポジトリ、公開範囲を確認してください。",
  publishText:
    "各ステップ（create、origin、push）の前に、毎回確認が必要です。完了したか分からないステップを自動で繰り返すことはありません。",
  owner: "所有者",
  visibility: "公開範囲",
  private: "プライベート",
  public: "パブリック",
  inspect: "GitHubとGitを確認",
  next: (stage, name, visibility) =>
    `次のステップ：${stage}。公開先：${name}（${visibility}）。確認のため、名前を正確に入力してください。`,
  localGit: "ローカルのGit：",
  clean: "変更なし",
  changes: "変更あり",
  stateUnknown: "状態不明",
  head: (head) => `、HEAD ${head ?? "不明"}。`,
  confirm: "確認のためowner/repositoryを入力",
  run: (stage) => `${stage}を実行`,
  otherRemote:
    "このワークスペースには別のリモートがあります。公開できるのは、リモートのないワークスペースだけです。",
  remoteUnknown:
    "Gitのリモートを確認できませんでした。公開する前に情報を更新してください。",
});
