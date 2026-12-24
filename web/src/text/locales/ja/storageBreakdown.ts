import { locale } from "../../../i18n";
import { storageBreakdownText } from "../../storageBreakdown";

export default locale("ja", storageBreakdownText, {
  warnTitle: (percent) =>
    `自分のストレージがほぼいっぱいです（使用率${percent}%）`,
  warnTitleShared: (percent) =>
    `サーバーのディスクがほぼいっぱいです（使用率${percent}%）`,
  warnBody: (free) =>
    `大切なものを失わずに、約${free}を空けられます。整理するものを下で選んで、エージェントに依頼してください。`,
  warnBodyShared: (free) =>
    `ディスクは全ユーザーの共用です。自分のファイルから約${free}を空けられます。`,
  warnBodyFull:
    "ストレージがいっぱいだと、エージェントは会話を保存できないため作業できません。まず自分で空き容量を増やしてください。下のゴミ箱を空にするか、ワークスペースを削除してからゴミ箱からも削除します。そのあとの整理はエージェントに頼めます。",
  warnBodyUnmeasured:
    "内訳はまだ測定中です。再作成できるファイルの検索と整理は、今でもエージェントに頼めます。",
  now: "現在",
  afterShort: "整理後",
  ofBound: (used, bound, pct) => `${used} / ${bound} · ${pct}%`,
  diskOf: (used, bound, pct) => `ディスク ${used} / ${bound} · ${pct}%`,
  yourShare: (own) => `自分のホームディレクトリの測定値：${own}`,
  warnLine: "警告 85%",
  barLabel: (now, after, bound) =>
    `現在${now}、選んだものの整理後${after} / ${bound}`,
  belowWarn: "選んだものを整理すると、警告ラインを下回ります。",
  stillOver: "選んだものを整理しても、まだ警告ラインを超えています。",
  nothingChosen: "何も選んでいません。",
  freesUp: (n) => `${n}を空けられます`,
  legend: {
    others: "ディスク上のほかのファイル",
    kept: "その他のファイル",
    trash: "ゴミ箱",
    live: "進行中の作業",
    freeable: "整理できます、未選択",
    chosen: "整理の対象に選択済み",
  },
  measuredAt: (when) => `${when}に測定`,
  measuring: "測定しています…",
  measuringFirst: "使用量を初めて測定しています。1分ほどかかる場合があります。",
  incomplete:
    "時間内にすべてを測定できませんでした。実際の使用量は、表示している数値以上です。",
  readFailed: "内訳を読み込めませんでした。",
  remeasure: "もう一度測定",
  freeable: "整理できるもの",
  firstSyncBackups:
    "クラウドのフォルダを最初に同期したときのバックアップも、ストレージの使用量に含まれます。",
  groups: {
    dropbox: "Dropbox",
    onedrive: "OneDrive",
    drive: "Google Drive",
    sharepoint: "SharePoint",
    offered: "提供ファイル",
    history: "エージェントの履歴",
    workspaces: "ワークスペース",
    caches: "開発ツールのキャッシュ",
    finished: "完了した作業の残り",
    own: "自分のプロジェクトのビルドファイル",
    live: "エージェントの進行中の作業",
    trash: "ゴミ箱",
  },
  groupNotes: {
    caches:
      "必要になると、ツールがもう一度ダウンロードします。次の作業が少し遅くなる場合があります。",
    finished:
      "エージェントの完了した作業で残ったビルドファイル。作業の成果は残ります。",
    own: "次にプロジェクトをビルドすると、もう一度作成されます。初期状態では選択していません。",
    live: "エージェントが現在使っています。作業が終わると空きます。",
    trash: "下のゴミ箱を空にすると空きます。",
  },
  partial: (n, all) => `${all}のうち${n}を選択`,
  more: "詳細を表示",
  less: "詳細を隠す",
  detailsNote: "このグループに含まれるフォルダ。1つずつ選ぶこともできます。",
  items: {
    dropbox: "Dropbox",
    onedrive: "OneDrive",
    drive: "Google Drive",
    sharepoint: "SharePoint",
    offered: "提供ファイル",
    history: "エージェントの履歴",
    workspace: "ワークスペース",
    "go-build": "Goのビルドキャッシュ",
    "go-mod": "Goモジュール",
    npm: "npmのキャッシュ",
    cargo: "Cargoのレジストリ",
    playwright: "Playwrightのブラウザ",
    uv: "uvのキャッシュ",
    pip: "pipのキャッシュ",
    "cache-tag": "その他のキャッシュ",
    target: "Rustのtarget",
    node_modules: "node_modules",
  },
  runLive: (title) => (title ? `作業中：${title}` : "作業中"),
  runEnded: "作業完了",
  merged: "マージ済み",
  ownCheckout: "自分のプロジェクト",
  emptyTrashBelow: "下で空にする",
  askAgent: "エージェントに整理を依頼…",
  askAgentSelected: (n) => `選んだもの（${n}）の整理をエージェントに依頼…`,
  cannotOpen:
    "まだ会話を開始できませんでした。依頼の文章は、ワークスペースの新しい会話のメッセージ欄に残っています。",
  noWorkspace:
    "会話にはワークスペースが必要です。先にワークスペースを追加してください。",
  requestText: (r) => {
    const head = r.shared
      ? `サーバーの共用ディスクの使用率が${r.percent}%になっています（${r.used} / ${r.bound}）。私のファイルを整理して、空き容量を増やしてください。`
      : `私のストレージの使用率が${r.percent}%になっています（${r.used} / ${r.bound}）。`;
    if (!r.measured)
      return `${head}私のホームディレクトリから、再作成できるキャッシュ（Go、npm、Cargo、Playwright、pip、uvなど）と、完了したワークツリーのビルドディレクトリを探してください。それぞれのサイズを報告し、各ツールのコマンドで整理してください。

実行中のワーカーのワークツリー、ソースコード、Gitの履歴、ゴミ箱には触れないでください。最後に、どれだけ空き容量が増えたかを教えてください。`;
    const list = r.items
      .map((i) => `- ${i.label} ${i.path}（${i.size}）：${i.clean}`)
      .join("\n");
    const live = r.live.length
      ? `\n\n実行中のワーカーの次のディレクトリには触れないでください。\n${r.live.map((p) => `- ${p}`).join("\n")}`
      : "";
    return `${head}再作成できる次のキャッシュとビルドディレクトリを整理してください。
${list}${live}

ソースコード、Gitの履歴、ゴミ箱は削除しないでください。測定のあとに使われ始めたものがあれば、そのまま残して理由を教えてください。最後に、どれだけ空き容量が増えたかを教えてください。`;
  },
  cleanRm: "ディレクトリを削除",
});
