import { locale } from "../../../i18n";
import { contextViewText, type Moment } from "../../contextView";

const moment = (m: Moment) => (m.date ? `${m.date} ${m.time}` : m.time);
/** The one date the moments share, "" for today, or undefined for several. */
const sameDay = (ms: Moment[]) => {
  const dates = new Set(ms.map((m) => m.date ?? ""));
  return dates.size === 1 ? [...dates][0] : undefined;
};

export default locale("zh-TW", contextViewText, {
  label: "上下文用在哪裡",
  lead: "上下文是代理每次回覆你的訊息時，所看到的全部內容。",
  percent: (n) => `${n}%`,
  ofWindow: (tokens, window) => `${tokens} / ${window}個token`,
  about: (tokens) => `約${tokens}`,
  tokensOnly: (tokens) => `${tokens}個token`,
  ofWindowShort: (window) => `/ ${window}個token`,
  tokenIs: "一個token大約是四個字元的文字。",
  autoAbove: (threshold) =>
    `用量超過標示線（${threshold}個token）時，代理會自行壓縮對話。`,
  autoOff: "自動壓縮已關閉，因此代理只在收到要求時壓縮。",
  estimated: "在代理下次回覆前，這個數字是估計值。",
  compact: "立即壓縮…",
  compactDoes:
    "代理會將最舊的訊息寫成摘要，釋出它們佔用的空間。最新的訊息維持不變。",
  compactWhenWaiting: "代理等待訊息時就可以壓縮。",
  nothingYet: (keep) =>
    `目前還沒有內容可以壓縮：代理一律會原樣保留最新的${keep ? `約${keep}個` : ""}token。`,
  compacting: "代理正在壓縮對話…",
  compacted: (at) => `已於${moment(at)}壓縮。對話繼續後，可以再次要求壓縮。`,
  outcome: {
    done: (after) => `已壓縮。在代理下次回覆前，上下文約為${after}個token。`,
    already_compacted:
      "代理沒有壓縮：對話剛剛才壓縮過。對話繼續後，可以再次要求。",
    nothing_to_compact: "代理沒有壓縮：目前還沒有內容可以壓縮。",
    turn_running: "代理正在工作，因此沒有壓縮。代理等待訊息時就可以壓縮。",
    compacting: "代理已經在壓縮對話。",
    cancelled: "壓縮已停止。對話沒有變更。",
    compaction_failed: "壓縮失敗。對話沒有變更；你可以重試。",
    unavailable: "無法啟動代理來壓縮。對話沒有變更。",
    stopped: "無法啟動代理來壓縮。對話沒有變更。",
    uncertain: "無法確認壓縮結果。重新讀取對話後，頁面就會顯示結果。",
  },
  where: "空間用在哪裡",
  show: "顯示",
  all: "全部",
  filesOnly: (n) => `只看檔案 ${n}`,
  filesNote:
    "代理在這個對話中讀取或變更過的檔案。代理用指令碼寫入的檔案不會顯示為已變更。",
  seen: "代理看得到全文",
  tokens: "token數",
  seenNote: "代理每次回覆時，都會逐字看到這些內容。",
  summaryOnly: "只在摘要中",
  summaryNote: (at) =>
    `代理在${moment(at)}壓縮前讀過這些內容。它們不再佔用空間，代理只知道寫進摘要的部分。`,
  emptyFiles: "這個群組沒有檔案。",
  empty: "這個群組沒有內容。",
  sizesNote: "各列的大小是估計值，因此加總後不會與總量完全相符。",
  omitted: (n) => `清單中省略了${n}列最小或最舊的內容。`,
  talk: "訊息和代理的思考過程",
  talkMeta: (from) =>
    from
      ? `${moment(from)}起你的訊息、代理的回覆和思考過程`
      : "你的訊息、代理的回覆和思考過程",
  system: "代理的指示和工具",
  systemMeta: "AGENTS.md、技能和工具說明；一律包含",
  summary: "先前訊息的摘要",
  summaryMeta: (at, before) =>
    `寫於${moment(at)}${before ? `；取代${moment(before)}之前的訊息` : ""}`,
  attachments: "圖片",
  attachmentsMeta: "訊息和輸出中附的圖片",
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
    `代理會將${moment(from)}到${moment(through)}的訊息寫成摘要，之後就看不到這些訊息的內容。`,
  summarizesOld: "代理會將最舊的訊息寫成摘要，之後就看不到這些訊息的內容。",
  keeps: (from, keep, any) =>
    `${from ? `${moment(from)}起的訊息` : "最新的訊息"}維持不變，因為代理一律會保留最新的${keep ? `約${keep}個` : ""}token。${any ? "其中還包括：" : ""}`,
  keptMore: (n) => `以及另外${n}項`,
  instruction: "摘要一定要保留什麼？（選填）",
  instructionHint: "例如：測試數字要完全正確",
  after: (tokens) =>
    `壓縮後，上下文約為${tokens}個token。舊訊息仍可在對話中閱讀。`,
  cancel: "取消",
  confirm: "壓縮",
});
