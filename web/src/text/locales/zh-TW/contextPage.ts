import { locale } from "../../../i18n";
import { contextPageText } from "../../contextPage";

/** 第`from`–`to`輪；`to`不大於`from`時只有一回合。 */
const turns = (from: number, to: number) =>
  to <= from ? `第${from}輪` : `第${from}–${to}輪`;

export default locale("zh-TW", contextPageText, {
  sections: {
    preamble: "Pi的基礎提示詞",
    tools: "工具列表",
    rules: "規則",
    docs: "Pi的文件",
    addendum: "附加指令",
    project_context: "AGENTS.md和專案指令",
    skills: "技能",
    cwd: "工作目錄",
    open_habitat: "Habitat的指令",
    prompt: "固定提示詞",
  },
  instructions: "指令和系統提示詞",
  replacedByClaude: "已由Claude Code自己的提示詞取代",
  noPrompt: "Pi未在此工作階段中記錄提示詞。",
  toolDescriptions: "工具說明",
  summary: "摘要",
  conversation: "對話",
  yourMessages: "你的訊息",
  replies: "回覆",
  thinking: "思考",
  toolCalls: "工具呼叫",
  extensionMessages: "擴充功能訊息",
  toolOutputs: "工具輸出",
  outputAtTurn: (name, turn) => `${name} · 第${turn}輪`,
  largestOutputs: "最大的輸出",
  attachments: "附件",
  attachmentsNote: "圖片按Pi的固定圖片估算值計算",
  unitemized: "未列明部分",
  gapClaude:
    "按字元數估算的結果只是近似值。如果Claude Code添加了自己的系統提示詞，工作階段檔案中也不會有記錄。",
  gapPi:
    "實測值與估算值之間的差額：按字元數估算的部分與模型實際的token切分並不完全一致。",
  percent: (n) => `${n}%`,
  part: "組成部分",
  tokens: "token數",
  share: "佔比",
  autoOff: "自動壓縮已關閉；Pi僅在收到要求時壓縮。",
  compactsAbove: (threshold) => `用量超過${threshold}個token時，Pi會進行壓縮。`,
  noWhenWithoutWindow: "不知道模型的視窗大小，無法計算何時壓縮。",
  alreadySummarized: "已納入摘要",
  compactsNext: "下次壓縮",
  kept: "保留",
  nextCompaction: (next) =>
    `屆時，${next.through >= next.from ? turns(next.from, next.through) : "對話開頭"}（約${next.tokens}個token）將由${next.updates ? "一份更新前次內容的摘要" : "一份摘要"}取代。${next.split !== undefined ? `第${next.split}輪會被拆分：開頭部分壓縮，其餘部分保留。` : `${turns(next.keptFrom, next.last)}保持原樣。`}`,
  nothingToCompact: "目前還沒有可壓縮的內容：Pi會原樣保留整個對話。",
  settingsUnread: "無法讀取Pi的壓縮設定，因此無法預測下次壓縮。",
  cutRule: (keep) =>
    `按Pi自己的截斷規則${keep ? `，從某一回合的開頭算起，保留最近約${keep}個token。` : "處理。"}已壓縮的回合仍留在工作階段檔案和對話中，但模型不再看到其原始內容。`,
  noCompactions: "此對話還沒有壓縮過。",
  compaction: (n) => `第${n}次壓縮`,
  intoSummary: (through) =>
    through >= 1 ? `${turns(1, through)}已納入摘要` : "沒有完整的回合",
  afterNextReply: (tokens) => `下次回覆時為${tokens}`,
  sizeFromNextReply: "大小將在下次回覆後得知",
  summarySize: (tokens) => `摘要約${tokens}個token`,
  summaryTruncated: "摘要已截斷；完整文本在工作階段檔案中。",
  readFiles: (n) => `已讀取${n}個`,
  modifiedFiles: (n) => `已修改${n}個`,
  time: "時間",
  request: "請求",
  context: "上下文",
  change: "變化",
  newInput: "新輸入",
  fromCache: "來自快取",
  output: "輸出",
  cost: "費用",
  compactionRow: (c) =>
    `第${c.n}次壓縮：${c.before}個token → 摘要約${c.summary}${c.keptFrom <= c.after ? `；${turns(c.keptFrom, c.after)}保持原樣` : ""}`,
  turnsFine: (priced, omitted) =>
    `上下文是Pi根據該輪最後一次回覆測得的值。輸入、快取和輸出是該輪所有回覆的合計：每次工具呼叫後的回覆都會重新讀取整個上下文。${priced ? "費用為Pi記錄的數值。" : "Pi記錄的費用為0，通過訂閱使用模型時通常如此。"}${omitted ? `有${omitted}個較早的回合未顯示。` : ""}`,
  back: (title) => `返回對話：${title}`,
  title: "上下文",
  reading: "正在讀取Pi的工作階段…",
  unreadable: "無法讀取上下文明細。對話及其歷史記錄沒有變化。",
  showingPrevious: "無法讀取最新明細；目前顯示的是上一次的明細。",
  estimateAbout: (tokens) => `估算約${tokens}個token`,
  ofWindow: (measured, window) => `${measured} / ${window}個token`,
  windowUnknown: "個token · 視窗大小未知",
  measuresNext: "Pi會根據下次回覆測量大小；在此之前，總量也是估算值。",
  roomBefore: (room, threshold) =>
    `距離壓縮還有${room}個token的空間（上限${threshold}）。`,
  overThreshold: (threshold) =>
    `用量已超過壓縮上限（${threshold}）；Pi會在下一回合結束後壓縮。`,
  autoOffShort: "自動壓縮已關閉。",
  noThresholdWithoutWindow: "不知道模型的視窗大小，無法計算壓縮上限。",
  trailing: (tokens) => `自上次測量以來，新增了約${tokens}個token。`,
  modelUnknown: "模型未知",
  windowMeta: (window) => `視窗${window ?? "大小未知"}`,
  settingsMeta: (reserve, keep) => ` · 預留${reserve} · 保留${keep}`,
  claudeBridge:
    "Pi的Claude橋接會轉發完整的Pi提示詞。Claude Code可能會新增自己的系統提示詞，其大小不會記錄在工作階段檔案中。",
  composedOf: "上下文的組成",
  partsFine: (measured, over) =>
    `${measured ? "總量是Pi根據最後一次回覆測得的值。" : "壓縮後，總量也是估算值，直到Pi根據下次回覆測量為止。"}各部分是Pi自己對工作階段檔案內容的估算（字元數 / 4）。${over ? `估算值比實測值多${over}個token。` : ""}`,
  nextHeading: "下次壓縮",
  compactions: "壓縮記錄",
  turns: "回合",
});
