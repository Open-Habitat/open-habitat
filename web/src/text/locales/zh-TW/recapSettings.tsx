import { locale } from "../../../i18n";
import { recapSettingsText } from "../../recapSettings";

export default locale("zh-TW", recapSettingsText, {
  automatic: "自動生成進展摘要",
  on: "開啟",
  levels: {
    short: "簡短",
    standard: "標準",
    thorough: "詳盡",
    custom: "自定義",
    off: "關閉",
  },
  levelNotes: {
    short: "根據最近的訊息寫幾句話。",
    standard: "目前的進展摘要。",
    thorough: "讀取更多歷史記錄，生成更長的進展摘要。",
    custom: "你自己設定的數值。變更任一數值後，將不再使用預設級別。",
    off: "已關閉自動生成進展摘要。首頁上的對話描述來自進展摘要，因此不會再更新。你仍可從已有進展摘要的卡片上重新整理它。",
  },
  rows: {
    messages: {
      label: "讀取的訊息",
      note: "你最近的訊息和代理的回覆。不讀取工具輸出。",
      unit: "則訊息",
    },
    history_tokens: {
      label: "歷史記錄讀取上限",
      note: "達到上限時，會省略最早的訊息。",
      unit: "個token",
    },
    message_tokens: {
      label: "單則訊息讀取上限",
      note: "對於較長的訊息，讀取其開頭部分。",
      unit: "個token",
    },
    first_after_turns: {
      label: "首次生成的最早時機",
      note: "當對話達到這個數量的問答時。你主動要求的進展摘要會立即生成。",
      unit: "輪",
    },
    words: {
      label: "摘要長度",
      note: "用一句或幾句話說明已完成的工作。",
      unit: "個詞",
    },
    next_words: {
      label: "「下一步」行",
      note: "一個後續步驟或障礙。",
      unit: "個詞",
    },
    response_tokens: {
      label: "回覆上限",
      note: "模型的回覆會在此處截斷。",
      unit: "個token",
    },
  },
  sample:
    "影子長度的計算現已支援夏令時和冬令時：太陽高度根據當地時間經UTC換算得出，因此切換時區不再使影子偏移一小時。全部18項測試均已通過，README中也添加了赫爾辛基冬至的範例。此外，還在三個緯度上檢查了計算精度，結果與表中數值的誤差不到百分之一。更新變更記錄檔並提升版本號後，下一步就是釋出。",
  sampleNext:
    "釋出1.4版，更新變更記錄檔，並告知使用者夏令時處理方式的變化和新增範例。",
  intro:
    "回到對話時，用簡短的摘要說明目前的進展。摘要儲存在對話的歷史記錄中，但不會進入代理的記憶。",
  preview: "預覽",
  delay: "生成摘要前的靜默時間",
  delayDesc: "對話靜默達到此時長後，摘要卡片會自動顯示在對話上方。",
  scope: "範圍",
  level: "摘要範圍",
  reads: "讀取",
  readsMessages: (n) => <>最近{n}則訊息</>,
  readsTokens: (history, message) => (
    <>
      約{history}個token，單則訊息最多{message}個
    </>
  ),
  readsAfter: (turns) => <>最早在第{turns}輪之後</>,
  turn: (n) => `${n}`,
  writes: "寫入",
  writesWords: (n) => <>進展摘要最多{n}個詞</>,
  writesNext: (n) => <>「下一步」最多{n}個詞</>,
  writesTokens: (n) => <>回覆最多{n}個token</>,
  failed: "變更未儲存。請重試。",
  saving: "正在儲存…",
  loading: "正在載入設定…",
  readFailed: "無法讀取進展摘要設定。請重新載入頁面。",
  model: "模型",
  modelDesc: "Fable和Opus不用於背景工作。",
  conversationModel: "對話自身的模型",
  less: (label) => `${label}：減少`,
  more: (label) => `${label}：增加`,
  responseTooLow: (floor) =>
    `此上限可能會截斷進展摘要。請將其提高到至少${floor}個token。`,
});
