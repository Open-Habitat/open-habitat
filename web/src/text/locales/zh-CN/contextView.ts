import { locale } from "../../../i18n";
import { contextViewText, type Moment } from "../../contextView";

const moment = (m: Moment) => (m.date ? `${m.date} ${m.time}` : m.time);
/** 各时刻共同的日期；都是今天时为""，日期不同时为undefined。 */
const sameDay = (ms: Moment[]) => {
  const dates = new Set(ms.map((m) => m.date ?? ""));
  return dates.size === 1 ? [...dates][0] : undefined;
};

export default locale("zh-CN", contextViewText, {
  label: "上下文的内容",
  lead: "上下文是智能体每次回复你的消息时看到的全部内容。",
  percent: (n) => `${n}%`,
  ofWindow: (tokens, window) => `${tokens} / ${window}个token`,
  about: (tokens) => `约${tokens}`,
  tokensOnly: (tokens) => `${tokens}个token`,
  ofWindowShort: (window) => `/ ${window}个token`,
  tokenIs: "一个token约相当于四个字符的文本。",
  autoAbove: (threshold) =>
    `用量超过标线（${threshold}个token）时，智能体会自行压缩对话。`,
  autoOff: "自动压缩已关闭，因此智能体仅在收到要求时压缩。",
  estimated: "在智能体下次回复之前，该数字是估算值。",
  compact: "立即压缩…",
  compactDoes:
    "智能体会为最早的消息撰写摘要，并释放它们占用的空间。最新的消息保持不变。",
  compactWhenWaiting: "智能体等待消息时可以压缩。",
  nothingYet: (keep) =>
    `目前还没有可压缩的内容：智能体始终原样保留最新的${keep ? `约${keep}个` : ""}token。`,
  compacting: "智能体正在压缩对话…",
  compacted: (at) => `已于${moment(at)}压缩。对话继续后，可以再次要求压缩。`,
  outcome: {
    done: (after) =>
      `已压缩。在智能体下次回复之前，上下文大小约为${after}个token。`,
    already_compacted:
      "智能体未进行压缩：对话刚刚压缩过。对话继续后，可以再次要求压缩。",
    nothing_to_compact: "智能体未进行压缩：目前还没有可压缩的内容。",
    turn_running: "智能体正在工作，因此未进行压缩。可以在它等待消息时压缩。",
    compacting: "智能体已在压缩对话。",
    cancelled: "压缩已停止。对话没有变化。",
    compaction_failed: "压缩失败。对话没有变化；你可以重试。",
    unavailable: "未能启动智能体进行压缩。对话没有变化。",
    stopped: "未能启动智能体进行压缩。对话没有变化。",
    uncertain: "无法确认压缩结果。重新读取对话后，页面会显示实际情况。",
  },
  where: "空间占用情况",
  show: "显示",
  all: "全部",
  filesOnly: (n) => `仅文件 ${n}`,
  filesNote:
    "智能体在此对话中读取或更改过的文件。智能体通过脚本写入的文件不会显示为已更改。",
  seen: "智能体能看到完整内容",
  tokens: "token数",
  seenNote: "智能体每次回复时都会逐字看到这些内容。",
  summaryOnly: "仅在摘要中",
  summaryNote: (at) =>
    `智能体在${moment(at)}压缩之前读取了这些内容。它们不再占用空间，智能体只知道摘要中写下的部分。`,
  emptyFiles: "此分组中没有文件。",
  empty: "此分组中没有内容。",
  sizesNote: "各行的大小是估算值，因此相加后与总量不完全一致。",
  omitted: (n) => `列表中省略了${n}行最小或最早的内容。`,
  talk: "消息和智能体的思考",
  talkMeta: (from) =>
    from
      ? `${moment(from)}以来你的消息、智能体的回复和思考`
      : "你的消息、智能体的回复和思考",
  system: "智能体的指令和工具",
  systemMeta: "AGENTS.md、技能和工具说明；始终包含",
  summary: "先前消息的摘要",
  summaryMeta: (at, before) =>
    `撰写于${moment(at)}${before ? `；取代${moment(before)}之前的消息` : ""}`,
  attachments: "图片",
  attachmentsMeta: "消息和输出中附带的图片",
  workspace: "工作区",
  commandOutput: "命令输出",
  toolOutput: "工具输出",
  verbs: {
    read: "读取",
    wrote: "写入",
    edited: "编辑",
    ran: "运行",
    used: "使用",
  },
  did: (verb, moments, lines) =>
    `${(() => {
      const day = sameDay(moments);
      return day === undefined
        ? moments.map(moment).join("、")
        : `${day ? `${day} ` : ""}${moments.map((m) => m.time).join("、")}`;
    })()}${verb}${lines.length ? `（${lines.join("、")}）` : ""}`,
  lines: (added, removed) =>
    removed !== undefined
      ? `+${added ?? 0} −${removed}行`
      : added !== undefined
        ? `${added}行`
        : "",
  more: (n) => `，另有${n}次`,
  opensInEditor: (path) => `在编辑器中打开${path}`,
  dialogTitle: "立即压缩对话",
  summarizes: (from, through) =>
    `智能体会为${moment(from)}至${moment(through)}的消息撰写摘要，之后它将不再看到这些消息的内容。`,
  summarizesOld:
    "智能体会为最早的消息撰写摘要，之后它将不再看到这些消息的内容。",
  keeps: (from, keep, any) =>
    `${from ? `${moment(from)}及之后的消息` : "最新的消息"}保持不变，因为智能体始终保留最新的${keep ? `约${keep}个` : ""}token。${any ? "其中还包括：" : ""}`,
  keptMore: (n) => `以及另外${n}项`,
  instruction: "摘要中必须保留什么？（可选）",
  instructionHint: "例如：测试数据须准确无误",
  after: (tokens) =>
    `压缩后，上下文大小约为${tokens}个token。旧消息仍可在对话中查看。`,
  cancel: "取消",
  confirm: "压缩",
});
