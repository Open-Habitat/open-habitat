import { locale } from "../../../i18n";
import { antigravityText } from "../../antigravityConversation";

export default locale("zh-TW", antigravityText, {
  title: "Antigravity",
  signInSettings: "開啟Antigravity登入設定",
  runtime: "代理",
  start: "使用Antigravity開始",
  opening: "正在開啟Antigravity對話…",
  list: "Antigravity對話",
  back: "返回工作區",
  openAgain: "重新載入歷史記錄",
  working: "Antigravity正在工作",
  waiting: "Antigravity正在等待你授權",
  cancelling: "正在停止…",
  idle: "等待你的訊息",
  allowOnce: "允許一次",
  approval: "此權限僅適用於本次請求。",
  approvalUnavailable: "無法在此檢視中核准該請求。",
  model: "模型",
  thinking: "推理強度",
  tool: "工具",
  toolPending: "等待中",
  toolWorking: "正在執行",
  toolDone: "已完成",
  toolFailed: "失敗",
  historyLimited: "此處僅顯示部分Antigravity歷史記錄。",
  offline: "連線已斷開。請先重新載入歷史記錄，再傳送下一則訊息。",
  sendUnknown:
    "Habitat無法確認Antigravity是否收到了你的訊息。請先檢視歷史記錄，再決定是否重新傳送。",
  createUnknown:
    "Habitat無法確認對話是否已開啟。請先檢視工作區的Antigravity對話，再決定是否新增。",
  errors: {
    acp_missing:
      "伺服器上沒有Antigravity。請安裝Google的agy，在守護處理程序的OPEN_HABITAT_AGY中設定其絕對路徑，然後重啟守護處理程序。",
    acp_signed_out: "Antigravity未登入。",
    acp_session_missing: "Antigravity找不到此對話。系統沒有新對話來代替它。",
    acp_unavailable: "Antigravity未按預期回應。",
    acp_incompatible: "此版本的Antigravity不提供Habitat所需的對話歷史記錄。",
    acp_workspace: "無法開啟此對話的工作區。",
    acp_interrupted:
      "Antigravity的連線已斷開，或本回合已超時。你的訊息沒有重新傳送。",
    acp_cancelled: "本回合已停止。",
    acp_turn_limited: "Antigravity在本回合正常完成前就停止了。",
    acp_stale_view: "此檢視已過時。請先重新載入歷史記錄再繼續。",
    acp_stale_permission: "此權限請求已失效，或無法選擇該回應。",
    acp_busy:
      "Antigravity現在無法執行該操作。請等待本回合結束，或關閉另一個代理以騰出名額。",
    acp_attachments:
      "Antigravity僅接受其支援的圖片和文本檔案（總計不超過4 MB，每個文本檔案不超過128 KB）。",
    invalid_request:
      "請傳送普通訊息（不超過8 KB）。Antigravity對話中無法使用指令。",
    resource_not_found: "此Antigravity對話不可用。請檢查實驗功能的設定。",
  },
});
