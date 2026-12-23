import { locale } from "../../../i18n";
import { contextPageText } from "../../contextPage";

/** Turns `from`–`to`, or one turn when `to` is not past `from`. */
const turns = (from: number, to: number) =>
  to <= from ? `第${from}回合` : `第${from}–${to}回合`;

export default locale("zh-TW", contextPageText, {
  sections: {
    preamble: "Pi的基本提示詞",
    tools: "工具清單",
    rules: "規則",
    docs: "Pi的說明文件",
    addendum: "附加指示",
    project_context: "AGENTS.md和專案指示",
    skills: "技能",
    cwd: "工作目錄",
    open_habitat: "Habitat的指示",
    prompt: "固定提示詞",
  },
  instructions: "指示和系統提示詞",
  replacedByClaude: "由Claude Code自己的提示詞取代",
  noPrompt: "Pi沒有在這個工作階段記錄提示詞。",
  toolDescriptions: "工具說明",
  summary: "摘要",
  conversation: "對話",
  yourMessages: "你的訊息",
  replies: "回覆",
  thinking: "思考過程",
  toolCalls: "工具呼叫",
  extensionMessages: "擴充功能訊息",
  toolOutputs: "工具輸出",
  outputAtTurn: (name, turn) => `${name} · 第${turn}回合`,
  largestOutputs: "最大的輸出",
  attachments: "附件",
  attachmentsNote: "圖片以Pi的固定圖片估計值計算",
  unitemized: "未細分",
  gapClaude:
    "依字元數估計的結果只是約略值。如果Claude Code加入自己的系統提示詞，工作階段檔案也不會記錄。",
  gapPi:
    "測量值與估計值的差距：依字元數估計的部分，與模型實際切分的token不完全相符。",
  percent: (n) => `${n}%`,
  part: "部分",
  tokens: "token數",
  share: "比例",
  autoOff: "自動壓縮已關閉；Pi只在收到要求時壓縮。",
  compactsAbove: (threshold) => `用量超過${threshold}個token時，Pi就會壓縮。`,
  noWhenWithoutWindow: "不知道模型的上下文視窗大小，無法計算何時會壓縮。",
  alreadySummarized: "已納入摘要",
  compactsNext: "下次壓縮",
  kept: "保留",
  nextCompaction: (next) =>
    `屆時，${next.through >= next.from ? turns(next.from, next.through) : "對話開頭"}（約${next.tokens}個token）會由摘要取代${next.updates ? "，並更新上一份摘要" : ""}。${next.split !== undefined ? `第${next.split}回合會分成兩部分：開頭壓縮，其餘保留。` : `${turns(next.keptFrom, next.last)}會原樣保留。`}`,
  nothingToCompact: "目前還沒有內容可以壓縮：Pi會原樣保留整個對話。",
  settingsUnread: "無法讀取Pi的壓縮設定，因此無法預測下次壓縮。",
  cutRule: (keep) =>
    `依照Pi自己的切分規則${keep ? `，會從某個回合的開頭起，保留最新的約${keep}個token。` : "處理。"}已壓縮的回合仍會留在工作階段檔案和對話中，但模型不會再看到原本的內容。`,
  noCompactions: "這個對話還沒有壓縮過。",
  compaction: (n) => `第${n}次壓縮`,
  intoSummary: (through) =>
    through >= 1 ? `${turns(1, through)}納入摘要` : "沒有完整的回合",
  afterNextReply: (tokens) => `下次回覆時為${tokens}`,
  sizeFromNextReply: "下次回覆後才知道大小",
  summarySize: (tokens) => `摘要約${tokens}個token`,
  summaryTruncated: "摘要已截短；全文在工作階段檔案中。",
  readFiles: (n) => `已讀取${n}個`,
  modifiedFiles: (n) => `已修改${n}個`,
  time: "時間",
  request: "要求",
  context: "上下文",
  change: "變化",
  newInput: "新輸入",
  fromCache: "來自快取",
  output: "輸出",
  cost: "費用",
  compactionRow: (c) =>
    `第${c.n}次壓縮：${c.before}個token → 摘要約${c.summary}${c.keptFrom <= c.after ? `；${turns(c.keptFrom, c.after)}原樣保留` : ""}`,
  turnsFine: (priced, omitted) =>
    `上下文是Pi依該回合最後一次回覆測量的值。輸入、快取和輸出是該回合所有回覆的總和：每次工具呼叫後的回覆，都會重新讀取整個上下文。${priced ? "費用是Pi記錄的金額。" : "Pi記錄的費用為0，透過訂閱使用模型時通常如此。"}${omitted ? `有${omitted}個較早的回合未顯示。` : ""}`,
  back: (title) => `返回對話：${title}`,
  title: "上下文",
  reading: "正在讀取Pi的工作階段…",
  unreadable: "無法讀取上下文明細。對話和歷史記錄都沒有變更。",
  showingPrevious: "無法讀取最新的明細；目前顯示上一份。",
  estimateAbout: (tokens) => `估計約${tokens}個token`,
  ofWindow: (measured, window) => `${measured} / ${window}個token`,
  windowUnknown: "個token · 視窗大小不明",
  measuresNext: "Pi會依下次回覆測量大小；在那之前，總量也是估計值。",
  roomBefore: (room, threshold) =>
    `距離壓縮還有${room}個token的空間（上限${threshold}）。`,
  overThreshold: (threshold) =>
    `用量已超過壓縮上限（${threshold}）；Pi會在下一回合結束後壓縮。`,
  autoOffShort: "自動壓縮已關閉。",
  noThresholdWithoutWindow: "不知道模型的上下文視窗大小，無法計算壓縮上限。",
  trailing: (tokens) => `上次測量後，又增加了約${tokens}個token。`,
  modelUnknown: "模型不明",
  windowMeta: (window) => `視窗${window ?? "大小不明"}`,
  settingsMeta: (reserve, keep) => ` · 預留${reserve} · 保留${keep}`,
  claudeBridge:
    "Pi的Claude橋接會轉送完整的Pi提示詞。Claude Code可以加入自己的系統提示詞，其大小不會記錄在工作階段檔案中。",
  composedOf: "上下文的組成",
  partsFine: (measured, over) =>
    `${measured ? "總量是Pi依最後一次回覆測量的值。" : "壓縮後，在Pi依下次回覆測量之前，總量也是估計值。"}各部分是Pi自己對工作階段檔案內容的估計（字元數 / 4）。${over ? `估計值比測量值多${over}個token。` : ""}`,
  nextHeading: "下次壓縮",
  compactions: "壓縮記錄",
  turns: "回合",
});
