import { locale } from "../../../i18n";
import { contextViewText, type Moment } from "../../contextView";

const at = (m: Moment) => (m.date ? `${m.date} ${m.time}` : m.time);
/** The one date the moments share, "" for today, or undefined for several. */
const sameDay = (ms: Moment[]) => {
  const dates = new Set(ms.map((m) => m.date ?? ""));
  return dates.size === 1 ? [...dates][0] : undefined;
};

export default locale("ja", contextViewText, {
  label: "コンテキストの内訳",
  lead: "コンテキストとは、エージェントがメッセージに返信するたびに見る情報のすべてです。",
  percent: (n) => `${n}%`,
  ofWindow: (tokens, window) => `${tokens} / ${window}トークン`,
  about: (tokens) => `約${tokens}`,
  tokensOnly: (tokens) => `${tokens}トークン`,
  ofWindowShort: (window) => `/ ${window}トークン`,
  tokenIs: "1トークンは約4文字分のテキストです。",
  autoAbove: (threshold) =>
    `使用量が線（${threshold}トークン）を超えると、エージェントが自動で会話を圧縮します。`,
  autoOff: "自動圧縮はオフのため、エージェントは頼まれたときだけ圧縮します。",
  estimated: "エージェントが次に返信するまで、この数値は見積もりです。",
  compact: "今すぐ圧縮…",
  compactDoes:
    "エージェントが古いメッセージの要約を書き、その分の容量を空けます。最新のメッセージはそのまま残ります。",
  compactWhenWaiting:
    "圧縮できるのは、エージェントがメッセージを待っているときです。",
  nothingYet: (keep) =>
    `圧縮するものはまだありません。エージェントは最新の${keep ? `約${keep}トークン` : "部分"}を常にそのまま残します。`,
  compacting: "エージェントが会話を圧縮しています…",
  compacted: (m) =>
    `${at(m)}に圧縮しました。会話が進むと、もう一度圧縮を頼めます。`,
  outcome: {
    done: (after) =>
      `圧縮しました。エージェントが次に返信するまで、コンテキストは約${after}トークンと見積もられます。`,
    already_compacted:
      "エージェントは圧縮しませんでした。会話は圧縮したばかりです。会話が進むと、もう一度頼めます。",
    nothing_to_compact:
      "エージェントは圧縮しませんでした。圧縮するものはまだありません。",
    turn_running:
      "エージェントは作業中のため、圧縮しませんでした。メッセージを待っているときに圧縮できます。",
    compacting: "エージェントはすでに会話を圧縮しています。",
    cancelled: "圧縮を停止しました。会話に変更はありません。",
    compaction_failed:
      "圧縮できませんでした。会話に変更はありません。もう一度試せます。",
    unavailable:
      "圧縮のためにエージェントを起動できませんでした。会話に変更はありません。",
    stopped:
      "圧縮のためにエージェントを起動できませんでした。会話に変更はありません。",
    uncertain:
      "圧縮の結果を確認できませんでした。会話をもう一度読み込むと、このページに表示されます。",
  },
  where: "容量の使い道",
  show: "表示",
  all: "すべて",
  filesOnly: (n) => `ファイルのみ（${n}）`,
  filesNote:
    "この会話でエージェントが読み取ったか変更したファイルです。エージェントがスクリプトで書き込んだファイルは、変更済みとして表示されません。",
  seen: "全文がエージェントに見えるもの",
  tokens: "トークン",
  seenNote: "エージェントは返信するたびに、これらを一字一句そのまま見ます。",
  summaryOnly: "要約だけに含まれるもの",
  summaryNote: (m) =>
    `エージェントは、${at(m)}の圧縮より前にこれらを読み取りました。もう容量は使いません。エージェントに分かるのは、要約に書かれた内容だけです。`,
  emptyFiles: "このグループにファイルはありません。",
  empty: "このグループには何もありません。",
  sizesNote:
    "各行の大きさは見積もりのため、足しても合計とぴったり一致しません。",
  omitted: (n) => `小さいものや古いものを${n}行、一覧から省いています。`,
  talk: "メッセージとエージェントの思考",
  talkMeta: (from) =>
    from
      ? `${at(from)}以降の自分のメッセージ、エージェントの返信と思考`
      : "自分のメッセージ、エージェントの返信と思考",
  system: "エージェントへの指示とツール",
  systemMeta: "AGENTS.md、スキル、ツールの説明（常に含まれます）",
  summary: "以前のメッセージの要約",
  summaryMeta: (m, before) =>
    `${at(m)}に作成${before ? `。${at(before)}より前のメッセージの代わりです` : ""}`,
  attachments: "画像",
  attachmentsMeta: "メッセージや出力に添付された画像",
  workspace: "ワークスペース",
  commandOutput: "コマンドの出力",
  toolOutput: "ツールの出力",
  verbs: {
    read: "読み取り",
    wrote: "書き込み",
    edited: "編集",
    ran: "実行",
    used: "使用",
  },
  did: (verb, moments, lines) => {
    const day = sameDay(moments);
    const when =
      day === undefined
        ? moments.map(at).join("、")
        : `${day ? `${day} ` : ""}${moments.map((m) => m.time).join("、")}`;
    return `${when}に${verb}${lines.length ? `（${lines.join("、")}）` : ""}`;
  },
  lines: (added?: number, removed?: number) =>
    removed !== undefined
      ? `+${added ?? 0} −${removed}行`
      : added !== undefined
        ? `${added}行`
        : "",
  more: (n) => `、ほか${n}回`,
  opensInEditor: (path) => `${path}をエディターで開く`,
  dialogTitle: "会話を今すぐ圧縮",
  summarizes: (from, through) => {
    const day = sameDay([from, through]);
    const range =
      day === undefined
        ? `${at(from)}〜${at(through)}`
        : `${day ? `${day} ` : ""}${from.time}〜${through.time}`;
    return `エージェントが${range}のメッセージの要約を書きます。元の内容はエージェントから見えなくなります。`;
  },
  summarizesOld:
    "エージェントが古いメッセージの要約を書きます。元の内容はエージェントから見えなくなります。",
  keeps: (from, keep, any) =>
    `${from ? `${at(from)}以降のメッセージ` : "最新のメッセージ"}はそのまま残ります。エージェントは最新の${keep ? `約${keep}トークン` : "部分"}を常に残すためです。${any ? "次のものも残ります：" : ""}`,
  keptMore: (n) => `ほか${n}件`,
  instruction: "要約に必ず残す内容（省略可）",
  instructionHint: "例：テストの数値は正確に",
  after: (tokens) =>
    `圧縮後のコンテキストは約${tokens}トークンになります。古いメッセージは、会話で引き続き読めます。`,
  cancel: "キャンセル",
  confirm: "圧縮",
});
