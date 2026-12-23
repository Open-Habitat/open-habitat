import { locale } from "../../../i18n";
import { experimentalFeaturesText } from "../../experimentalFeatures";

export default locale("zh-TW", experimentalFeaturesText, {
  features: {
    "line-review": {
      name: "審閱變更",
      desc: "對已變更檔案中的各行新增評論，並在一則訊息中將所有評論傳送給代理。",
      where: "在你自己的對話的「變更」卡片中，需有行號資訊。",
      shows: "變更和評論顯示在對話旁邊。在手機上，審閱檢視會佔滿整個螢幕。",
      needs: "代理等待你的訊息時，可以傳送評論。",
      caption: "審閱",
    },
    "worktree-cleanup-rule": {
      name: "工作樹清理規則",
      desc: "檢視工作樹的檢查日期，以及工作副本被保留的原因。",
      where: "設定 › 儲存空間，以及工作區頁面。檢查結果顯示在首頁。",
      shows: "檢查日期、「保留」例外，以及工作樹被保留的原因。",
      needs:
        "需在「儲存空間」中單獨啟用規則。此實驗功能不會自動移除任何工作樹。",
      caption: "清理規則",
    },
    "taskfleet-owner-pi": {
      name: "私人Pi試用",
      desc: "在只有你能開啟的單獨對話中試用Pi。",
      where: "試用可用時，在你自己的工作區頁面上。",
      shows: "訊息和一次性權限請求。無法邀請其他人。",
      needs: "伺服器必須支援此試用。你的普通Pi對話不受影響。",
      caption: "私人Pi試用",
    },
    "site-api-keys": {
      name: "伺服器API金鑰",
      desc: "讓伺服器上的代理存取共享API，而不向它們顯示金鑰。",
      where: "設定 › 伺服器。",
      shows: "金鑰及其允許存取的主機。儲存前請先測試連線。",
      needs:
        "需要管理員權限。關閉此實驗功能會隱藏設定，但已儲存的金鑰仍然有效。",
      caption: "伺服器API金鑰",
    },
    "site-rules": {
      name: "規則設定頁面",
      desc: "檢視Habitat向所有人開放的功能，並逐項修改規則。",
      where: "設定 › 伺服器管理 › 規則。",
      shows: "目前生效的值及其來源。配置檔案中指定的值無法在瀏覽器中變更。",
      needs:
        "需要管理員權限。關閉此實驗功能會隱藏頁面，但已儲存的限制仍然有效。",
      caption: "規則",
    },
    "site-text": {
      name: "伺服器規則",
      desc: "撰寫一份統一的文本，供伺服器上的所有人閱讀，並納入代理的指令。",
      where: "設定 › 初始設定，位於「代理指示」步驟之前。",
      shows: "新使用者需確認已閱讀該文本。已釋出的文本也會顯示在「帳號」頁面。",
      needs:
        "需要管理員權限。關閉此實驗功能會隱藏編輯器，但不會移除已釋出的文本。",
      caption: "伺服器規則",
    },
    "antigravity-conversations": {
      name: "Antigravity對話",
      desc: "在你工作區的對話中試用Google的Antigravity代理。Pi仍是預設選項。",
      where: "在為新對話選擇模型的位置。",
      shows: "回覆、工具和權限請求。無法邀請其他人加入對話。",
      needs:
        "僅限在你自己的安裝例項上使用你自己的帳號。請安裝Antigravity指令列工具並在其中登入，而不是在Habitat中登入。關閉此實驗功能會停止Antigravity對話。",
      caption: "Antigravity",
    },
    "subscription-usage": {
      name: "訂閱用量",
      desc: "開始工作前，檢視你的Claude訂閱已使用多少。",
      where: "帳號選單和設定 › 用量。",
      shows: "用量配額、重置時間，以及按目前速度額度是否夠用的估算。",
      needs: "需要你自己的Claude訂閱，並已登入Claude。",
      caption: "用量",
    },
    "reply-display-hint": {
      name: "告知代理哪些回覆的結尾已顯示",
      desc: "你傳送訊息時，代理可以得知最近有多少則回覆的結尾在此分頁中顯示了至少一秒。",
      where: "在你的私人Pi對話中，當代理等待你的訊息時。共享對話中不適用。",
      shows:
        "此提示有助於代理先說明你可能還不知道的結果。顯示過並不代表你已閱讀或核准任何內容。",
      needs:
        "提示會隨你的訊息一起傳送給模型供應商。通過Claude訂閱連線時不使用此提示。僅閱讀不會傳送提示，也不會啟動代理。",
      caption: "隨下一則訊息傳送的提示",
    },
    "internal-sharing": {
      name: "伺服器內共享",
      desc: "與此伺服器上指定的人共享檢視或檔案，無需建立公開連結。",
      where: "在產出的共享選單中。接收者可從產出 › 與你共享中開啟。",
      shows: "接收者只能看到你共享的版本。你可以在同一選單中撤回存取權限。",
      needs:
        "管理員必須允許內部共享。接收者無需開啟此實驗功能。關閉此功能不會撤回已有的共享。",
      caption: "指定的人",
    },
    "microsoft-folder-pin": {
      name: "伺服器上的Microsoft資料夾",
      desc: "每個Microsoft連線可在伺服器上保留一個OneDrive或SharePoint資料夾。",
      where: "設定 › 供代理使用的資料 › Microsoft帳號卡片。",
      shows:
        "選擇資料夾、檢視所需空間並跟蹤複製進度。你可以停止同步，並保留伺服器上的副本。",
      needs:
        "需要Microsoft工作帳號的檔案存取權限，且伺服器有足夠空間。隱藏此實驗功能不會停止正在同步的資料夾。",
      caption: "伺服器上的資料夾",
    },
    multiplayer: {
      name: "對話中的其他人",
      desc: "與此伺服器的其他使用者一起和代理對話。代理在擁有者的工作區中工作，但回覆使用伺服器的模型和額度。",
      where: "在對話的人員欄中選擇「邀請」；受邀者可在「與你共享」中找到。",
      shows:
        "參與者的訊息會以其姓名顯示。代理回覆這些訊息時不使用工具，除非你讓它繼續，或授予參與者完整存取權。",
      needs: "受邀者必須已登入過此伺服器。",
      caption: "其他人參與",
    },
    "workspace-header-c2a": {
      name: "工作區頁首：圖塊和按鈕",
      desc: "工作區的圖示、名稱和提示音組成統一的頁首。小型操作按鈕位於圖塊旁邊。",
      where: "在工作區頁面頂部。在手機上，按鈕位於圖塊下方。",
      shows:
        "「新對話」帶有可見的文字標籤。「新增工作樹」在桌面端保留文字標籤；在手機上，可通過?模式檢視其圖示的說明。按鈕的提示會說明各項操作。",
      needs: "不需要其他實驗功能。關閉後會恢復目前的頁首，不會變更工作區設定。",
      caption: "圖塊和操作",
    },
    "conversation-handoff": {
      name: "對話接續",
      desc: "代理可以在同一工作區的新對話中準備下一階段的工作。由你決定是否開啟。",
      where: "代理的提議顯示在訊息輸入框上方。",
      shows: "切換前可以先閱讀開場訊息。先前的對話及其資料仍可檢視。",
      needs: "你的個人對話中的代理會在啟動時收到相關指令。",
      caption: "在新對話中繼續",
    },
  },
  picture: {
    waiting: "3項等待你回應",
    waitingWhy: "圖片壓縮、…",
    goThrough: "開啟下一項",
    composer: "給代理寫訊息…",
    iconRows: "圖示原型的設計方向",
    railIcons: "側邊導航圖示",
    pilot: "將pilot.16部署到測試伺服器",
    now: "剛剛",
    browser: "瀏覽器",
    browserWaits: "Netvisor正在等你操作",
  },
  reload: "讀取已儲存的選擇",
  intro:
    "這些是你現在就可以試用的未完成功能，今後仍可能變更或移除。你的選擇儲存在帳號中，並應用於你的所有裝置。",
  readError: "無法讀取你的選擇。請重新讀取已儲存的選擇。",
  off: "關閉",
  on: "開啟",
  writeError: "無法儲存你的選擇。請先讀取已儲存的選擇，再重試。",
  where: "位置",
  shows: "顯示內容",
  needs: "使用條件",
  coming: "即將推出。此版本尚未顯示該功能；功能就緒後，你的選擇即會生效。",
});
