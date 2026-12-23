import { locale } from "../../../i18n";
import { recapSettingsText } from "../../recapSettings";

export default locale("zh-TW", recapSettingsText, {
  automatic: "自動進展摘要",
  on: "開啟",
  levels: {
    short: "簡短",
    standard: "標準",
    thorough: "詳盡",
    custom: "自訂",
    off: "關閉",
  },
  levelNotes: {
    short: "根據最近的訊息寫幾句話。",
    standard: "目前的進展摘要。",
    thorough: "讀取更多歷史記錄，摘要也比較長。",
    custom: "你自己設定的數值。只要變更任何數值，就不再是現成的範圍。",
    off: "自動進展摘要已關閉。首頁的對話說明來自進展摘要，因此不會再更新。已有的進展摘要仍可從卡片上更新。",
  },
  rows: {
    messages: {
      label: "讀取的訊息",
      note: "你最近的訊息和代理的回覆。不會讀取工具的輸出。",
      unit: "則訊息",
    },
    history_tokens: {
      label: "最多讀取的歷史記錄",
      note: "達到上限時，會略過最舊的訊息。",
      unit: "個token",
    },
    message_tokens: {
      label: "單則訊息最多讀取",
      note: "訊息較長時，只讀取開頭。",
      unit: "個token",
    },
    first_after_turns: {
      label: "最早何時產生第一次摘要",
      note: "對話累積到這麼多次問答時。你主動要求的進展摘要會立即產生。",
      unit: "個回合",
    },
    words: {
      label: "摘要長度",
      note: "用一兩句或幾句話說明做了什麼。",
      unit: "字",
    },
    next_words: {
      label: "「下一步」列",
      note: "一個下一步或障礙。",
      unit: "字",
    },
    response_tokens: {
      label: "回覆上限",
      note: "模型的回覆到此長度就會截斷。",
      unit: "個token",
    },
  },
  sample:
    "影子長度的計算現在支援日光節約時間和標準時間：太陽高度會由當地時間經UTC換算，因此切換時區時，影子不會再偏移一小時。18項測試全部通過，README也新增了赫爾辛基冬至的範例。另外在三個緯度檢查過計算的準確度，結果與對照表的誤差都在百分之一以內。下一步是更新變更記錄、提高版本號碼，然後發布。",
  sampleNext:
    "發布1.4版、更新變更記錄，並告知使用者日光節約時間的處理方式有變，以及新增了哪些範例。",
  intro:
    "回到對話時，簡短說明目前進展到哪裡。摘要會儲存在對話的歷史記錄中，但不會進入代理的記憶。",
  preview: "預覽",
  delay: "產生摘要前的閒置時間",
  delayDesc: "對話閒置這麼久之後，摘要卡片會自動出現在對話上方。",
  scope: "範圍",
  level: "摘要範圍",
  reads: "讀取",
  readsMessages: (n) => <>最近{n}則訊息</>,
  readsTokens: (history, message) => (
    <>
      約{history}個token，單則訊息最多{message}個
    </>
  ),
  readsAfter: (turns) => <>最早在第{turns}回合之後</>,
  turn: (n) => `${n}`,
  writes: "寫出",
  writesWords: (n) => <>進展摘要最多{n}字</>,
  writesNext: (n) => <>「下一步」最多{n}字</>,
  writesTokens: (n) => <>回覆最多{n}個token</>,
  failed: "變更未儲存。請重試。",
  saving: "正在儲存…",
  loading: "正在載入設定…",
  readFailed: "無法讀取進展摘要的設定。請重新載入頁面。",
  model: "模型",
  modelDesc: "Fable和Opus不會用於背景工作。",
  conversationModel: "對話自己的模型",
  less: (label) => `${label}：減少`,
  more: (label) => `${label}：增加`,
  responseTooLow: (floor) =>
    `這個上限可能會截斷進展摘要。請提高到至少${floor}個token。`,
});
