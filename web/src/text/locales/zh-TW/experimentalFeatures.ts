import { locale } from "../../../i18n";
import { experimentalFeaturesText } from "../../experimentalFeatures";

export default locale("zh-TW", experimentalFeaturesText, {
  features: {
    "server-resources": {
      name: "伺服器狀態",
      desc: "在工作停止之前，及早查看伺服器的記憶體、處理器、磁碟空間和負載。",
      where: "左側的「伺服器」項目，以及訊息欄旁的提示。",
      shows: "機器的讀數與附有原因的警告。缺少的讀數會顯示為缺少，而不是零。",
      needs:
        "需要你自行開啟這項實驗功能，而且伺服器必須允許使用。關閉後會停止取樣。",
      caption: "伺服器狀態",
    },
    "server-work": {
      name: "我的工作明細",
      desc: "查看自己的對話、工作程序和其他程序，以及一份其他使用的估算。",
      where: "在「伺服器狀態」與此實驗開啟時，位於伺服器頁面的圖表下方。",
      shows:
        "依對話與工作程序列出自己的工作：程式、程序編號、執行時間、記憶體、處理器與磁碟活動，以及一個「其他使用」合計。介面隨後提供。",
      needs:
        "需要你自行開啟這項實驗功能，而且伺服器必須允許使用。停止功能隨後提供；此檢視只會讀取。",
      caption: "我的工作",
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
        "使用該對話的模型和思考等級，並與原來的工作一起使用你自己的額度。只讀取檔案、不做修改；原代理看不到問題和回答。",
      caption: "旁路回答",
    },
    "agent-show": {
      name: "請代理程式顯示介面",
      desc: "請代理程式顯示瀏覽器或說明某個按鈕。",
      where: "在你自己的對話中。",
      shows: "回覆中會保留「顯示」按鈕。如果你正在看這段對話，也可以直接顯示。",
      needs: "不必開啟其他實驗功能。代理程式不會代你按按鈕。",
      caption: "顯示",
    },
  },
  picture: {
    waiting: "3個等待你回應",
    waitingWhy: "圖片壓縮、…",
    goThrough: "開啟下一個",
    composer: "傳訊息給代理…",
    iconRows: "圖示原型的設計方向",
    railIcons: "側邊欄圖示",
    pilot: "將pilot.16部署到測試伺服器",
    now: "剛剛",
    browser: "瀏覽器",
    browserWaits: "Netvisor正在等你",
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
