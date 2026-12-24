import { locale } from "../../../i18n";
import { contextPageText } from "../../contextPage";

/** Turns `from`–`to`, or one turn when `to` is not past `from`. */
const turns = (from: number, to: number) =>
  to <= from ? `ターン${from}` : `ターン${from}〜${to}`;

export default locale("ja", contextPageText, {
  sections: {
    preamble: "Piの基本プロンプト",
    tools: "ツールの一覧",
    rules: "ルール",
    docs: "Piのドキュメント",
    addendum: "追加の指示",
    project_context: "AGENTS.mdとプロジェクトの指示",
    skills: "スキル",
    cwd: "作業ディレクトリ",
    open_habitat: "Habitatの指示",
    prompt: "固定プロンプト",
  },
  instructions: "指示とシステムプロンプト",
  replacedByClaude: "Claude Code自身のプロンプトに置き換え",
  noPrompt: "このセッションにPiが記録したプロンプトはありません。",
  toolDescriptions: "ツールの説明",
  summary: "要約",
  conversation: "会話",
  yourMessages: "自分のメッセージ",
  replies: "返信",
  thinking: "思考",
  toolCalls: "ツール呼び出し",
  extensionMessages: "拡張機能のメッセージ",
  toolOutputs: "ツールの出力",
  outputAtTurn: (name, turn) => `${name} · ターン${turn}`,
  largestOutputs: "大きい出力",
  attachments: "添付ファイル",
  attachmentsNote: "画像はPiの固定の見積もり値で計算",
  unitemized: "内訳なし",
  gapClaude:
    "文字数からの見積もりはおおよその値です。また、Claude Codeが独自のシステムプロンプトを追加していても、セッションファイルには記録されません。",
  gapPi:
    "測定値と見積もりの差です。文字数から見積もった部分は、モデルのトークン化と正確には一致しません。",
  percent: (n) => `${n}%`,
  part: "項目",
  tokens: "トークン",
  share: "割合",
  autoOff: "自動圧縮はオフです。Piは頼まれたときだけ圧縮します。",
  compactsAbove: (threshold) =>
    `使用量が${threshold}トークンを超えると、Piが圧縮します。`,
  noWhenWithoutWindow:
    "モデルのコンテキストウィンドウの大きさが不明なため、圧縮の時期を計算できません。",
  alreadySummarized: "要約済み",
  compactsNext: "次に圧縮",
  kept: "そのまま残る",
  nextCompaction: (next) =>
    `そのとき、${next.through >= next.from ? turns(next.from, next.through) : "会話の冒頭"}（約${next.tokens}トークン）が${next.updates ? "、前の要約を更新した新しい要約" : "要約"}に置き換わります。${next.split !== undefined ? `ターン${next.split}は分割され、前半は圧縮、残りはそのまま残ります。` : `${turns(next.keptFrom, next.last)}はそのまま残ります。`}`,
  nothingToCompact:
    "圧縮するものはまだありません。Piは会話全体をそのまま残します。",
  settingsUnread:
    "Piの圧縮設定を読み取れなかったため、次の圧縮を予測できません。",
  cutRule: (keep) =>
    `${keep ? `Pi自体の区切りのルールにより、最新の約${keep}トークンが、ターンの先頭から残ります。` : "区切る位置はPi自体のルールで決まります。"}圧縮されたターンはセッションファイルと会話に残りますが、モデルに元の内容は見えなくなります。`,
  noCompactions: "この会話ではまだ圧縮していません。",
  compaction: (n) => `圧縮${n}`,
  intoSummary: (through) =>
    through >= 1 ? `${turns(1, through)}を要約` : "全体を要約したターンはなし",
  afterNextReply: (tokens) => `次の返信で${tokens}`,
  sizeFromNextReply: "大きさは次の返信で判明",
  summarySize: (tokens) => `要約は約${tokens}トークン`,
  summaryTruncated:
    "要約は途中までの表示です。全文はセッションファイルにあります。",
  readFiles: (n) => `読み取り ${n}`,
  modifiedFiles: (n) => `変更 ${n}`,
  time: "時刻",
  request: "依頼",
  context: "コンテキスト",
  change: "増減",
  newInput: "新規入力",
  fromCache: "キャッシュ",
  output: "出力",
  cost: "料金",
  compactionRow: (c) =>
    `圧縮${c.n}：${c.before}トークン → 要約 約${c.summary}${c.keptFrom <= c.after ? `。${turns(c.keptFrom, c.after)}はそのまま残りました` : ""}`,
  turnsFine: (priced, omitted) =>
    `コンテキストは、ターンの最後の返信でPiが測定した値です。入力、キャッシュ、出力は、ターン内のすべての返信の合計です。ツール呼び出しのあとの返信は、毎回コンテキスト全体を読み直します。${priced ? "料金はPiの記録によるものです。" : "Piは料金を0と記録しました。サブスクリプションで使うモデルでは通常の値です。"}${omitted ? `以前の${omitted}ターンは表示していません。` : ""}`,
  back: (title) => `会話に戻る：${title}`,
  title: "コンテキスト",
  reading: "Piのセッションを読み込んでいます…",
  unreadable:
    "コンテキストの内訳を読み込めませんでした。会話とその履歴に変更はありません。",
  showingPrevious:
    "最新の内訳を読み込めなかったため、前回の内訳を表示しています。",
  estimateAbout: (tokens) => `見積もり 約${tokens}トークン`,
  ofWindow: (measured, window) => `${measured} / ${window}トークン`,
  windowUnknown: "トークン · ウィンドウの大きさは不明",
  measuresNext:
    "大きさは次の返信でPiが測定します。それまでは合計も見積もりです。",
  roomBefore: (room, threshold) =>
    `圧縮まであと${room}トークンです（しきい値 ${threshold}）。`,
  overThreshold: (threshold) =>
    `使用量が圧縮のしきい値（${threshold}）を超えています。次のターンのあとにPiが圧縮します。`,
  autoOffShort: "自動圧縮はオフです。",
  noThresholdWithoutWindow:
    "モデルのコンテキストウィンドウの大きさが不明なため、圧縮のしきい値を計算できません。",
  trailing: (tokens) => `最後の測定のあと、約${tokens}トークン増えました。`,
  modelUnknown: "モデル不明",
  windowMeta: (window) => `ウィンドウ ${window ?? "不明"}`,
  settingsMeta: (reserve, keep) => ` · 予備 ${reserve} · 残す量 ${keep}`,
  claudeBridge:
    "PiのClaudeブリッジは、Piのプロンプト全体を渡します。Claude Codeは独自のシステムプロンプトを追加することがあり、その大きさはセッションファイルに記録されません。",
  composedOf: "内訳",
  partsFine: (measured, over) =>
    `${measured ? "合計は、最後の返信でPiが測定した値です。" : "圧縮のあとは、次の返信でPiが測定するまで合計も見積もりです。"}各項目は、セッションファイルの内容をPiが見積もった値です（文字数 / 4）。${over ? `見積もりは測定値を${over}トークン上回っています。` : ""}`,
  nextHeading: "次の圧縮",
  compactions: "圧縮の履歴",
  turns: "ターン",
});
