import { locale } from "../../../i18n";
import { contextViewText, type Moment } from "../../contextView";

const moment = (m: Moment) => (m.date ? `${m.date} ${m.time}` : m.time);
/** 各時刻共同的日期；都是今天時為""，日期不同時為undefined。 */
const sameDay = (ms: Moment[]) => {
  const dates = new Set(ms.map((m) => m.date ?? ""));
  return dates.size === 1 ? [...dates][0] : undefined;
};

export default locale("zh-TW", contextViewText, {
  label: "上下文的內容",
  lead: "上下文是代理每次回覆你的訊息時看到的全部內容。",
  percent: (n) => `${n}%`,
  ofWindow: (tokens, window) => `${tokens} / ${window}個token`,
  about: (tokens) => `約${tokens}`,
  tokensOnly: (tokens) => `${tokens}個token`,
  ofWindowShort: (window) => `/ ${window}個token`,
  tokenIs: "一個token約相當於四個字元的文本。",
  autoAbove: (threshold) =>
    `用量超過標線（${threshold}個token）時，代理會自行壓縮對話。`,
  autoOff: "自動壓縮已關閉，因此代理僅在收到要求時壓縮。",
  estimated: "在代理下次回覆之前，該數字是估算值。",
  compact: "立即壓縮…",
  compactDoes:
    "代理會為最早的訊息撰寫摘要，並釋放它們占用的空間。最新的訊息保持不變。",
  compactWhenWaiting: "代理等待訊息時可以壓縮。",
  nothingYet: (keep) =>
    `目前還沒有可壓縮的內容：代理始終原樣保留最新的${keep ? `約${keep}個` : ""}token。`,
  compacting: "代理正在壓縮對話…",
  compacted: (at) => `已於${moment(at)}壓縮。對話繼續後，可以再次要求壓縮。`,
  outcome: {
    done: (after) =>
      `已壓縮。在代理下次回覆之前，上下文大小約為${after}個token。`,
    already_compacted:
      "代理未進行壓縮：對話剛剛壓縮過。對話繼續後，可以再次要求壓縮。",
    nothing_to_compact: "代理未進行壓縮：目前還沒有可壓縮的內容。",
    turn_running: "代理正在工作，因此未進行壓縮。可以在它等待訊息時壓縮。",
    compacting: "代理已在壓縮對話。",
    cancelled: "壓縮已停止。對話沒有變化。",
    compaction_failed: "壓縮失敗。對話沒有變化；你可以重試。",
    unavailable: "未能啟動代理進行壓縮。對話沒有變化。",
    stopped: "未能啟動代理進行壓縮。對話沒有變化。",
    uncertain: "無法確認壓縮結果。重新讀取對話後，頁面會顯示實際情況。",
  },
  where: "空間占用情況",
  show: "顯示",
  all: "全部",
  filesOnly: (n) => `僅檔案 ${n}`,
  filesNote:
    "代理在此對話中讀取或變更過的檔案。代理通過指令碼寫入的檔案不會顯示為已變更。",
  seen: "代理能看到完整內容",
  tokens: "token數",
  seenNote: "代理每次回覆時都會逐字看到這些內容。",
  summaryOnly: "僅在摘要中",
  summaryNote: (at) =>
    `代理在${moment(at)}壓縮之前讀取了這些內容。它們不再占用空間，代理只知道摘要中寫下的部分。`,
  emptyFiles: "此分組中沒有檔案。",
  empty: "此分組中沒有內容。",
  sizesNote: "各行的大小是估算值，因此相加後與總量不完全一致。",
  omitted: (n) => `列表中省略了${n}行最小或最早的內容。`,
  talk: "訊息和代理的思考",
  talkMeta: (from) =>
    from
      ? `${moment(from)}以來你的訊息、代理的回覆和思考`
      : "你的訊息、代理的回覆和思考",
  system: "代理的指令和工具",
  systemMeta: "AGENTS.md、技能和工具說明；始終包含",
  summary: "先前訊息的摘要",
  summaryMeta: (at, before) =>
    `撰寫於${moment(at)}${before ? `；取代${moment(before)}之前的訊息` : ""}`,
  attachments: "圖片",
  attachmentsMeta: "訊息和輸出中附帶的圖片",
  workspace: "工作區",
  commandOutput: "指令輸出",
  toolOutput: "工具輸出",
  verbs: {
    read: "讀取",
    wrote: "寫入",
    edited: "編輯",
    ran: "執行",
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
  opensInEditor: (path) => `在編輯器中開啟${path}`,
  dialogTitle: "立即壓縮對話",
  summarizes: (from, through) =>
    `代理會為${moment(from)}至${moment(through)}的訊息撰寫摘要，之後它將不再看到這些訊息的內容。`,
  summarizesOld: "代理會為最早的訊息撰寫摘要，之後它將不再看到這些訊息的內容。",
  keeps: (from, keep, any) =>
    `${from ? `${moment(from)}及之後的訊息` : "最新的訊息"}保持不變，因為代理始終保留最新的${keep ? `約${keep}個` : ""}token。${any ? "其中還包括：" : ""}`,
  keptMore: (n) => `以及另外${n}項`,
  instruction: "摘要中必須保留什麼？（可選）",
  instructionHint: "例如：測試資料須準確無誤",
  after: (tokens) =>
    `壓縮後，上下文大小約為${tokens}個token。舊訊息仍可在對話中檢視。`,
  cancel: "取消",
  confirm: "壓縮",
});
