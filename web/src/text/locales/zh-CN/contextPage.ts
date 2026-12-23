import { locale } from "../../../i18n";
import { contextPageText } from "../../contextPage";

/** 第`from`–`to`轮；`to`不大于`from`时只有一轮。 */
const turns = (from: number, to: number) =>
  to <= from ? `第${from}轮` : `第${from}–${to}轮`;

export default locale("zh-CN", contextPageText, {
  sections: {
    preamble: "Pi的基础提示词",
    tools: "工具列表",
    rules: "规则",
    docs: "Pi的文档",
    addendum: "附加指令",
    project_context: "AGENTS.md和项目指令",
    skills: "技能",
    cwd: "工作目录",
    open_habitat: "Habitat的指令",
    prompt: "固定提示词",
  },
  instructions: "指令和系统提示词",
  replacedByClaude: "已由Claude Code自己的提示词取代",
  noPrompt: "Pi未在此会话中记录提示词。",
  toolDescriptions: "工具说明",
  summary: "摘要",
  conversation: "对话",
  yourMessages: "你的消息",
  replies: "回复",
  thinking: "思考",
  toolCalls: "工具调用",
  extensionMessages: "扩展消息",
  toolOutputs: "工具输出",
  outputAtTurn: (name, turn) => `${name} · 第${turn}轮`,
  largestOutputs: "最大的输出",
  attachments: "附件",
  attachmentsNote: "图片按Pi的固定图片估算值计算",
  unitemized: "未列明部分",
  gapClaude:
    "按字符数估算的结果只是近似值。如果Claude Code添加了自己的系统提示词，会话文件中也不会有记录。",
  gapPi:
    "实测值与估算值之间的差额：按字符数估算的部分与模型实际的token切分并不完全一致。",
  percent: (n) => `${n}%`,
  part: "组成部分",
  tokens: "token数",
  share: "占比",
  autoOff: "自动压缩已关闭；Pi仅在收到要求时压缩。",
  compactsAbove: (threshold) => `用量超过${threshold}个token时，Pi会进行压缩。`,
  noWhenWithoutWindow: "不知道模型的窗口大小，无法计算何时压缩。",
  alreadySummarized: "已纳入摘要",
  compactsNext: "下次压缩",
  kept: "保留",
  nextCompaction: (next) =>
    `届时，${next.through >= next.from ? turns(next.from, next.through) : "对话开头"}（约${next.tokens}个token）将由${next.updates ? "一份更新前次内容的摘要" : "一份摘要"}取代。${next.split !== undefined ? `第${next.split}轮会被拆分：开头部分压缩，其余部分保留。` : `${turns(next.keptFrom, next.last)}保持原样。`}`,
  nothingToCompact: "目前还没有可压缩的内容：Pi会原样保留整个对话。",
  settingsUnread: "无法读取Pi的压缩设置，因此无法预测下次压缩。",
  cutRule: (keep) =>
    `按Pi自己的截断规则${keep ? `，从某一轮的开头算起，保留最近约${keep}个token。` : "处理。"}已压缩的轮次仍留在会话文件和对话中，但模型不再看到其原始内容。`,
  noCompactions: "此对话还没有压缩过。",
  compaction: (n) => `第${n}次压缩`,
  intoSummary: (through) =>
    through >= 1 ? `${turns(1, through)}已纳入摘要` : "没有完整的轮次",
  afterNextReply: (tokens) => `下次回复时为${tokens}`,
  sizeFromNextReply: "大小将在下次回复后得知",
  summarySize: (tokens) => `摘要约${tokens}个token`,
  summaryTruncated: "摘要已截断；完整文本在会话文件中。",
  readFiles: (n) => `已读取${n}个`,
  modifiedFiles: (n) => `已修改${n}个`,
  time: "时间",
  request: "请求",
  context: "上下文",
  change: "变化",
  newInput: "新输入",
  fromCache: "来自缓存",
  output: "输出",
  cost: "费用",
  compactionRow: (c) =>
    `第${c.n}次压缩：${c.before}个token → 摘要约${c.summary}${c.keptFrom <= c.after ? `；${turns(c.keptFrom, c.after)}保持原样` : ""}`,
  turnsFine: (priced, omitted) =>
    `上下文是Pi根据该轮最后一次回复测得的值。输入、缓存和输出是该轮所有回复的合计：每次工具调用后的回复都会重新读取整个上下文。${priced ? "费用为Pi记录的数值。" : "Pi记录的费用为0，通过订阅使用模型时通常如此。"}${omitted ? `有${omitted}个较早的轮次未显示。` : ""}`,
  back: (title) => `返回对话：${title}`,
  title: "上下文",
  reading: "正在读取Pi的会话…",
  unreadable: "无法读取上下文明细。对话及其历史记录没有变化。",
  showingPrevious: "无法读取最新明细；当前显示的是上一次的明细。",
  estimateAbout: (tokens) => `估算约${tokens}个token`,
  ofWindow: (measured, window) => `${measured} / ${window}个token`,
  windowUnknown: "个token · 窗口大小未知",
  measuresNext: "Pi会根据下次回复测量大小；在此之前，总量也是估算值。",
  roomBefore: (room, threshold) =>
    `距离压缩还有${room}个token的空间（上限${threshold}）。`,
  overThreshold: (threshold) =>
    `用量已超过压缩上限（${threshold}）；Pi会在下一轮结束后压缩。`,
  autoOffShort: "自动压缩已关闭。",
  noThresholdWithoutWindow: "不知道模型的窗口大小，无法计算压缩上限。",
  trailing: (tokens) => `自上次测量以来，新增了约${tokens}个token。`,
  modelUnknown: "模型未知",
  windowMeta: (window) => `窗口${window ?? "大小未知"}`,
  settingsMeta: (reserve, keep) => ` · 预留${reserve} · 保留${keep}`,
  claudeBridge:
    "Pi的Claude桥接会转发完整的Pi提示词。Claude Code可能会添加自己的系统提示词，其大小不会记录在会话文件中。",
  composedOf: "上下文的组成",
  partsFine: (measured, over) =>
    `${measured ? "总量是Pi根据最后一次回复测得的值。" : "压缩后，总量也是估算值，直到Pi根据下次回复测量为止。"}各部分是Pi自己对会话文件内容的估算（字符数 / 4）。${over ? `估算值比实测值多${over}个token。` : ""}`,
  nextHeading: "下次压缩",
  compactions: "压缩记录",
  turns: "轮次",
});
