import { locale } from "../../../i18n";
import { experimentalFeaturesText } from "../../experimentalFeatures";

export default locale("zh-TW", experimentalFeaturesText, {
  features: {
    "line-review": {
      name: "審查變更",
      desc: "針對已變更檔案中的各行留言，再用一則訊息把所有留言傳送給代理。",
      where: "在你自己對話的「變更」卡片中，有行號時就能使用。",
      shows: "變更和留言會顯示在對話旁邊。在手機上，審查畫面會佔滿整個螢幕。",
      needs: "代理正在等待你的訊息時，才能傳送留言。",
      caption: "審查",
    },
    "worktree-cleanup-rule": {
      name: "工作樹清理規則",
      desc: "查看工作樹的檢查日期，以及工作副本為何保留。",
      where: "設定 › 儲存空間，以及工作區頁面。檢查結果會顯示在首頁。",
      shows: "檢查日期、設為「保留」的例外，以及工作樹為何保留。",
      needs:
        "需要另外在「儲存空間」中啟用。這項實驗功能不會自動移除任何工作樹。",
      caption: "清理規則",
    },
    "taskfleet-owner-pi": {
      name: "私人Pi試用",
      desc: "在只有你能開啟的獨立對話中試用Pi。",
      where: "開放試用時，會出現在你的工作區頁面。",
      shows: "訊息和單次權限請求。無法邀請其他人。",
      needs: "你的伺服器必須支援這項試用。平常的Pi對話不受影響。",
      caption: "私人Pi試用",
    },
    "site-api-keys": {
      name: "網站API金鑰",
      desc: "讓網站的代理存取共用的API，但不讓它們看到金鑰。",
      where: "設定 › 伺服器管理 › 一般，以及設定 › 用量。",
      shows:
        "管理員看得到金鑰、允許的主機、每日上限和用量報告。每個人都看得到自己的用量和每日上限；達到上限時，對話中會顯示通知。",
      needs:
        "管理金鑰和上限需要管理員權限。關閉這項實驗功能會隱藏這些畫面，但已儲存的金鑰和上限仍然有效。",
      caption: "網站API金鑰",
    },
    "site-rules": {
      name: "規則設定頁面",
      desc: "查看Habitat允許所有人使用哪些功能，並逐項變更規則。",
      where: "設定 › 伺服器管理 › 規則。",
      shows: "目前生效的值及其來源。由設定檔指定的值無法在瀏覽器中變更。",
      needs:
        "需要管理員權限。關閉這項實驗功能會隱藏頁面，但已儲存的限制仍然有效。",
      caption: "規則",
    },
    "site-text": {
      name: "網站規則",
      desc: "寫一份文字，讓網站的所有人閱讀，並加入代理的指示。",
      where: "設定 › 初始設定，就在「代理指示」之前。",
      shows: "新使用者需要確認已閱讀。發布的文字也會顯示在「帳號」頁面。",
      needs:
        "需要管理員權限。關閉這項實驗功能會隱藏編輯器，但不會移除已發布的文字。",
      caption: "網站規則",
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
    "subscription-usage": {
      name: "訂閱用量",
      desc: "開始工作前，先看看你的Claude訂閱已使用多少。",
      where: "帳號選單，以及設定 › 用量。",
      shows: "用量上限、重設時間，以及照目前的速度，額度夠不夠用的估算。",
      needs: "需要你自己的Claude訂閱，並已登入Claude。",
      caption: "用量",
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
    "workspace-header-c2a": {
      name: "工作區頁首：圖塊和按鈕",
      desc: "工作區的圖示、名稱和提示音組成一個頁首，小型操作按鈕放在圖塊旁邊。",
      where: "工作區頁面頂端。在手機上，按鈕位於圖塊下方。",
      shows:
        "「新對話」有文字標籤。「新增工作樹」在桌面版保留標籤；在手機上，?模式會說明它的圖示。按鈕的提示會說明各項操作。",
      needs: "不需要其他實驗功能。關閉後會回到目前的頁首，不會變更工作區設定。",
      caption: "圖塊和操作",
    },
    "new-shell": {
      name: "新外殼",
      desc: "側邊欄旁的窄位置列，以及彙整等待事項、工作區和共用封存的工作區頁面。",
      where: "側邊欄旁的位置列和工作區頁面。",
      shows:
        "位置列中有工作區、成果、排程、瀏覽器、資源和搜尋。工作區頁面依日、週和月顯示等待中的對話、工作區和所有工作區的封存。",
      needs: "不需要其他實驗功能。開啟後立即顯示新外殼；關閉後沒有任何變化。",
      caption: "位置和工作區",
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
