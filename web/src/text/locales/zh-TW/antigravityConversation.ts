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
  working: "Antigravity工作中",
  waiting: "Antigravity正在等待你的許可",
  cancelling: "正在停止…",
  idle: "等待你的訊息",
  allowOnce: "允許一次",
  approval: "這項許可只適用於這次要求。",
  approvalUnavailable: "無法在這個畫面核准這項要求。",
  model: "模型",
  thinking: "推理強度",
  tool: "工具",
  toolPending: "等待中",
  toolWorking: "執行中",
  toolDone: "已完成",
  toolFailed: "失敗",
  historyLimited: "這裡只顯示部分Antigravity歷史記錄。",
  offline: "連線已中斷。請先重新載入歷史記錄，再傳送下一則訊息。",
  sendUnknown:
    "Habitat無法確認Antigravity是否收到你的訊息。重新傳送前，請先檢查歷史記錄。",
  createUnknown:
    "Habitat無法確認對話是否已開啟。開始另一個對話前，請先檢查工作區的Antigravity對話。",
  errors: {
    acp_missing:
      "伺服器上沒有Antigravity。請安裝Google的agy，將daemon的OPEN_HABITAT_AGY設為agy的絕對路徑，然後重新啟動daemon。",
    acp_signed_out: "Antigravity尚未登入。",
    acp_session_missing: "Antigravity找不到這個對話。系統沒有另外建立新對話。",
    capability_off:
      "伺服器規則已暫停Antigravity。進行中的回合可以完成，但無法開始新的回合。對話會保留。",
    acp_unavailable: "Antigravity的回應不如預期。",
    acp_incompatible: "這個版本的Antigravity不提供Habitat所需的對話歷史記錄。",
    acp_workspace: "無法開啟這個對話的工作區。",
    acp_interrupted:
      "Antigravity的連線已中斷，或本回合已逾時。你的訊息沒有重新傳送。",
    acp_cancelled: "本回合已停止。",
    acp_turn_limited: "Antigravity在本回合正常完成前就停止了。",
    acp_stale_view: "這個畫面的內容已過時。請先重新載入歷史記錄再繼續。",
    acp_stale_permission: "這項許可要求已失效，或無法選擇該回應。",
    acp_busy:
      "Antigravity目前無法執行這項操作。請等待本回合結束，或關閉另一個代理來騰出名額。",
    acp_attachments:
      "Antigravity只接受支援的圖片和文字檔（總計最多4 MB，每個文字檔最多128 KB）。",
    invalid_request:
      "請傳送一般訊息（最多8 KB）。Antigravity對話中無法使用指令。",
    resource_not_found: "無法使用這個Antigravity對話。請檢查實驗功能的設定。",
  },
});
