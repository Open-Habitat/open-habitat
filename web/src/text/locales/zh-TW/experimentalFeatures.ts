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
      where: "設定 › 伺服器。",
      shows: "金鑰以及允許使用金鑰的主機。儲存前請先測試連線。",
      needs:
        "需要管理員權限。關閉這項實驗功能會隱藏設定，但已儲存的金鑰仍然有效。",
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
    "reply-display-hint": {
      name: "告訴代理哪些回覆的結尾已顯示",
      desc: "你傳送訊息時，代理可以得知最近有幾則回覆的結尾曾在此分頁中顯示至少一秒。",
      where: "你的私人Pi對話，且代理正在等待你的訊息時。不適用於共用的對話。",
      shows:
        "這項提示能幫助代理先說明你可能還不知道的結果。曾經顯示不代表你已閱讀或核准任何內容。",
      needs:
        "提示會隨你的訊息傳送給模型供應商。透過Claude訂閱連線時不會使用。只是閱讀不會傳送提示，也不會讓代理開始工作。",
      caption: "隨下一則訊息傳送的提示",
    },
    "internal-sharing": {
      name: "伺服器內共用",
      desc: "與這台伺服器上選定的人共用檢視畫面或檔案，不必建立公開連結。",
      where: "在產出的分享選單中。對方可以從「產出 › 與你共用」開啟。",
      shows: "對方只看得到你分享的版本。你可以在同一個選單中撤銷存取權。",
      needs:
        "管理員必須允許內部共用。對方不必開啟這項實驗功能。關閉這項功能不會撤銷現有的共用。",
      caption: "選定的人",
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
    multiplayer: {
      name: "讓其他人加入對話",
      desc: "與這台伺服器的其他使用者一起和代理對話。代理在擁有者的工作區中工作，但回覆使用伺服器的模型和額度。",
      where: "在對話的人員列選擇「邀請」；受邀的人可以在「與你共用」中找到。",
      shows:
        "參與者的訊息會顯示自己的名字。代理回覆這些訊息時不使用工具，直到你讓它繼續，或授予對方完整存取權。",
      needs: "受邀的人必須曾經登入這台伺服器。",
      caption: "其他人也在",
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
    "conversation-handoff": {
      name: "對話交接",
      desc: "代理可以在同一工作區的新對話中準備下一階段的工作。要不要開啟由你決定。",
      where: "代理的提議會顯示在訊息輸入框上方。",
      shows: "切換前可以先閱讀開場訊息。先前的對話和資料仍然可以查看。",
      needs: "你個人對話中的代理會在啟動時收到相關指示。",
      caption: "在新對話中繼續",
    },
  },
  picture: {
    waiting: "3個等待你回應",
    waitingWhy: "圖片壓縮、…",
    goThrough: "開啟下一個",
    composer: "寫訊息給代理…",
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
  coming: "即將推出。此版本還沒有這項功能；功能準備好之後，你的選擇就會生效。",
});
