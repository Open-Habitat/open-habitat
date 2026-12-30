import { locale } from "../../../i18n";
import { experimentalFeaturesText } from "../../experimentalFeatures";

export default locale("zh-TW", experimentalFeaturesText, {
  features: {
    "workspace-subscriptions": {
      name: "工作區訂閱",
      desc: "選擇工作區對話所使用的 ChatGPT 訂閱。",
      where: "設定 › AI › 訂閱。",
      shows: "並排顯示工作區清單，訊息輸入欄旁會顯示目前的訂閱。",
      needs:
        "需要登入另一個 ChatGPT 帳號。關閉試用後，工作區的帳號分配仍會保留，但使用獨立帳號的工作區無法傳送新訊息。若要用個人帳號繼續，請先將工作區移回個人帳號，再關閉試用。",
      caption: "工作區訂閱",
    },
    "taskfleet-owner-pi": {
      name: "私人Pi試用",
      desc: "在只有你能開啟的獨立對話中試用Pi。",
      where: "開放試用時，會出現在你的工作區頁面。",
      shows: "訊息和單次權限請求。無法邀請其他人。",
      needs: "你的伺服器必須支援這項試用。平常的Pi對話不受影響。",
      caption: "私人Pi試用",
    },
    "antigravity-conversations": {
      name: "Antigravity對話",
      desc: "在你工作區的對話中試用Google的Antigravity代理。預設仍然是Pi。",
      where: "為新對話選擇模型的地方。",
      shows: "回覆、工具和權限請求。無法邀請其他人加入對話。",
      needs:
        "只能在你自己安裝的伺服器上，以你自己的帳號使用。請安裝Antigravity命令列工具並在該工具中登入，不是在Habitat中登入。關閉這項實驗功能會停止Antigravity對話。",
      caption: "Antigravity",
    },
    "microsoft-protected": {
      name: "受保護的Microsoft連線",
      desc: "登入Microsoft時不讓代理看到登入資訊，並由你決定代理可以做什麼。",
      where: "設定 › 代理可用的資料 › 受保護的Microsoft連線。",
      shows:
        "在這個版本中，代理可以尋找和下載SharePoint檔案、讀取郵件以及撰寫草稿，但無法寄出郵件。你可以分別允許每一項，一開始全部封鎖。",
      needs:
        "管理員必須已核准你的組織。你現有的Microsoft連線不會改變。關閉這項實驗功能會隱藏連線，但不會中斷連線。",
      caption: "代理可以做什麼",
    },
    "microsoft-folder-pin": {
      name: "伺服器上的Microsoft資料夾",
      desc: "每個Microsoft連線可以在伺服器上保留一個OneDrive或SharePoint資料夾。",
      where: "設定 › 代理可用的資料 › Microsoft帳號卡片。",
      shows:
        "選擇資料夾、查看需要多少空間，並追蹤複製進度。你可以停止同步，並保留伺服器上的副本。",
      needs:
        "需要Microsoft工作帳號的檔案存取權，伺服器也要有足夠空間。隱藏這項實驗功能不會停止已在同步的資料夾。",
      caption: "伺服器上的資料夾",
    },
    "schedule-continuation": {
      name: "在同一個對話中繼續執行排程",
      desc: "讓排程回到同一個對話繼續執行。",
      where: "排程頁面的「對話」設定。",
      shows: "依對話分組的執行記錄，以及可更正的早期訊息筆記。",
      needs: "每個排程需單獨選擇。已分享或封存的對話不會接收新的執行。",
      caption: "在同一個對話中繼續",
    },
    "side-answer": {
      name: "旁路回答",
      desc: "在工作進行時從旁邊問一個問題。回答顯示在訊息輸入框上方，不會打斷代理。",
      where:
        "代理工作時訊息輸入框上方的「在旁邊提問」按鈕，以及輸入框中的 /aside 指令。",
      shows:
        "在輸入框上方的卡片中顯示問題、等待和回答。可以把回答放入輸入框或關閉卡片；關閉的回答在傳送下一則訊息前可以重新開啟。",
      needs:
        "使用該對話的模型和思考等級，也會消耗你的額度。不會修改檔案。使用 Claude 訂閱時無法讀取檔案。",
      caption: "旁路回答",
    },
  },
  picture: {
    subscriptionName: "月亮花園方案",
    personalWorkspace: "個人筆記本",
    assignedWorkspace: "月亮花園",
    folder: "月球花園草圖",
    scheduleConversation: "溫室每週巡查",
    trialMessage: "數一下每包有多少顆種子。",
    trialAction: "讀取種子.csv",
    sideQuestion: "報告儲存在哪裡？",
    sideReply: "在 docs 資料夾裡。",
  },
  reload: "讀取已儲存的選擇",
  intro:
    "尚未完成，但已經可以試用的功能。這些功能日後可能會變更或移除。你的選擇會儲存在帳號中，並套用於你的所有裝置。",
  readError: "無法讀取你的選擇。請重新讀取已儲存的選擇。",
  off: "關閉",
  on: "開啟",
  writeError: "無法儲存你的選擇。請先讀取已儲存的選擇，再重試。",
  where: "在哪裡",
  shows: "顯示什麼",
  needs: "使用條件",
  pausedByRule:
    "管理員已在此伺服器上排除這項實驗功能，因此它已暫停。你的選擇會保留，重新允許後就會再次生效。",
  coming: "此版本暫不提供。",
});
